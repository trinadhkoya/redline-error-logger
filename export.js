import { noiseReason } from './noise.js';

const AUTHOR = 'Trinadh Koya <trinadhkoya9@gmail.com>';

const toolName = () => {
  const { version } = chrome.runtime.getManifest();
  return `Redline v${version} by ${AUTHOR}`;
};

const pad = (n, w = 2) => String(n).padStart(w, '0');
const clock = (iso) => {
  const d = new Date(iso);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}.${pad(d.getMilliseconds(), 3)}`;
};

// Response text is read a moment after the response, so events can arrive slightly out of order.
const byTime = (list) => [...list].sort((a, b) => Date.parse(a.time) - Date.parse(b.time));

export const buildMeta = ({ pageUrl }) => {
  let host = 'page';
  try {
    host = new URL(pageUrl).hostname || 'page';
  } catch {
    // keep default
  }
  return { host, pageUrl, generatedAt: new Date().toISOString(), tool: toolName(), userAgent: navigator.userAgent };
};

const markNoise = (entries) => byTime(entries).map((e) => ({ ...e, noise: noiseReason(e) }));

const clip = (text, max) => (text.length > max ? `${text.slice(0, max)}…` : text);
const firstLine = (text) => String(text || '').split('\n').find((l) => l.trim()) || '';

/** A Markdown bug report (works in Jira, GitLab and GitHub), without the known noise. */
export const buildMarkdown = ({ entries, meta }) => {
  const shown = entries.filter((e) => !e.noise);
  const errors = shown.filter((e) => e.level === 'error');
  const failed = errors.filter((e) => e.kind === 'network');
  const crashes = errors.filter((e) => e.kind !== 'network');
  const t0 = shown.length ? Date.parse(shown[0].time) : 0;
  const at = (e) => `+${((Date.parse(e.time) - t0) / 1000).toFixed(1)}s`;
  const out = [
    `### Bug report: ${meta.host}`,
    '',
    `- **Page:** ${meta.pageUrl}`,
    `- **Captured:** ${meta.generatedAt}`,
    `- **Browser:** ${meta.userAgent}`,
    `- **Summary:** ${errors.length} problem(s): ${failed.length} failed request(s), ${crashes.length} console error(s) or crash(es)`,
  ];

  if (failed.length) {
    out.push('', '#### Failed requests', '', '| When | Request | Result | Took |', '| --- | --- | --- | --- |');
    failed.slice(0, 20).forEach((e) => {
      out.push(`| ${at(e)} | \`${e.method} ${clip(e.target, 140)}\` | ${e.status === 0 ? 'no response' : e.status} | ${e.duration != null ? `${e.duration} ms` : ''} |`);
    });
    failed.filter((e) => e.body).slice(0, 3).forEach((e) => {
      out.push('', `Response of \`${e.method} ${clip(e.target, 100)}\`:`, '```', clip(e.body, 600), '```');
    });
  }

  if (crashes.length) {
    out.push('', '#### Console errors and crashes', '');
    crashes.slice(0, 10).forEach((e) => {
      out.push(`- \`${at(e)}\` **${e.kind}**: ${clip(firstLine(e.message), 200)}`);
    });
    crashes.filter((e) => String(e.message).includes('\n')).slice(0, 2).forEach((e) => {
      out.push('', '```', clip(String(e.message), 700), '```');
    });
  }

  if (!errors.length) out.push('', 'No problems were recorded.');
  return `${out.join('\n')}\n`;
};

/** Mark noise, then build the bug report. Used by the popup button. */
export const buildBugReport = ({ entries, meta }) => buildMarkdown({ entries: markNoise(entries), meta });

/** The report's data, as a JSON string that is safe to put inside a <script> block. */
export const buildReportData = ({ entries, meta }) => {
  const marked = markNoise(entries);
  return JSON.stringify({ meta, entries: marked, bugReport: buildMarkdown({ entries: marked, meta }) })
    .replace(/</g, '\\u003c')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
};

/** Puts the stylesheet and script inside the template, so the report is one file that works anywhere. */
export const inlineTemplate = ({ html, css, js }) => html.replace('/*__CSS__*/', () => css).replace('/*__JS__*/', () => js);

const readOwnFile = async (name) => (await fetch(chrome.runtime.getURL(name))).text();

/** The template with its style and script inlined, ready for buildHtml. */
export const loadStandaloneTemplate = async () => {
  const [html, css, js] = await Promise.all(['report-template.html', 'report.css', 'report.js'].map(readOwnFile));
  return inlineTemplate({ html, css, js });
};

/** One self-contained HTML file: open it in any browser. */
export const buildHtml = ({ entries, meta, template }) => template.replace('__DATA__', () => buildReportData({ entries, meta }));

/** Plain text, for pasting into a chat or a ticket. */
export const buildText = ({ entries: unsorted, meta }) => {
  const entries = byTime(unsorted);
  const errors = entries.filter((e) => e.level === 'error').length;
  const t0 = entries.length ? Date.parse(entries[0].time) : 0;
  const lines = [
    `Error log: ${meta.host}`,
    `Page: ${meta.pageUrl}`,
    `Captured: ${meta.generatedAt}  |  ${errors} problem(s), ${entries.length} event(s)`,
    '='.repeat(78),
  ];

  entries.forEach((e) => {
    const stamp = `${clock(e.time)}  +${((Date.parse(e.time) - t0) / 1000).toFixed(1)}s`.padEnd(20);
    if (e.kind === 'navigation') {
      lines.push('', `${stamp}PAGE     ${e.message}`);
    } else if (e.kind === 'network') {
      const mark = e.level === 'error' ? 'X' : ' ';
      const result = e.status === 0 ? 'FAILED' : e.status;
      lines.push(`${stamp}${mark} NETWORK ${e.method} ${e.target} -> ${result}${e.duration != null ? ` (${e.duration} ms)` : ''}`);
      if (e.error) lines.push(`${' '.repeat(20)}  problem: ${e.error}`);
      if (e.body) lines.push(`${' '.repeat(20)}  response: ${e.body.replace(/\s+/g, ' ').slice(0, 600)}`);
    } else {
      lines.push(`${stamp}X ${e.kind.toUpperCase()}`);
      lines.push(...String(e.message).split('\n').map((l) => `${' '.repeat(22)}${l}`));
    }
  });
  return `${lines.join('\n')}\n`;
};

export const fileStamp = () => new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
