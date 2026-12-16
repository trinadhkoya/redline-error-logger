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

/** One self-contained HTML file: open it in any browser. */
export const buildHtml = ({ entries, meta, template }) => {
  const json = JSON.stringify({ meta, entries: byTime(entries) })
    .replace(/</g, '\\u003c')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
  return template.replace('__DATA__', () => json);
};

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
