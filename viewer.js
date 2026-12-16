import { buildHtml, buildMeta, buildReportData, fileStamp, loadStandaloneTemplate } from './export.js';

const tabId = Number(new URLSearchParams(location.search).get('tab'));
const $ = (id) => document.getElementById(id);
const loading = $('loading');
let lastEntries;
let lastMeta;

const setLoading = ({ title, text, failed = false }) => {
  loading.hidden = false;
  loading.classList.toggle('failed', failed);
  $('loadTitle').textContent = title;
  $('loadText').textContent = text;
};

const readEntries = async () => {
  let pageUrl = '';
  let tabIsOpen = true;
  try {
    pageUrl = (await chrome.tabs.get(tabId)).url ?? '';
  } catch {
    tabIsOpen = false;
  }

  if (!tabIsOpen && lastEntries) {
    $('status').textContent = 'The original tab is closed, so this is a saved snapshot.';
    return;
  }

  lastEntries = await chrome.runtime.sendMessage({ type: 'get', tabId });
  lastMeta = buildMeta({ pageUrl });
  $('status').textContent = `${lastEntries.length} event${lastEntries.length === 1 ? '' : 's'} from ${lastMeta.host} · updated ${new Date().toLocaleTimeString()}`;
};

// The report is drawn straight into this page: markup from the template, data as inert JSON, and report.js as a normal script file.
const draw = async () => {
  const html = await (await fetch(chrome.runtime.getURL('report-template.html'))).text();
  const markup = new DOMParser().parseFromString(html, 'text/html').querySelector('.wrap').outerHTML;
  const mount = $('report');
  mount.innerHTML = markup;

  const data = document.createElement('script');
  data.type = 'application/json';
  data.id = 'data';
  data.textContent = buildReportData({ entries: lastEntries, meta: lastMeta });
  mount.append(data);

  await new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = `report.js?${Date.now()}`;
    script.onload = resolve;
    script.onerror = () => reject(new Error('report.js did not load'));
    mount.append(script);
  });
};

const show = async () => {
  try {
    await readEntries();
    await draw();
    loading.hidden = true;
  } catch (error) {
    $('status').textContent = 'Something went wrong.';
    setLoading({ title: 'We could not build the report', text: `${error?.message ?? error}. Close this tab, open the Redline popup on your page and try Preview again.`, failed: true });
  }
};

$('refresh').onclick = () => {
  setLoading({ title: 'Refreshing…', text: 'Reading the newest errors from your page.' });
  show();
};

$('download').onclick = async () => {
  if (!lastEntries) return;
  const template = await loadStandaloneTemplate();
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([buildHtml({ entries: lastEntries, meta: lastMeta, template })], { type: 'text/html' }));
  a.download = `error-report-${lastMeta.host}-${fileStamp()}.html`;
  a.click();
};

show();
