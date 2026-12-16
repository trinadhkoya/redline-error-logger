import { buildHtml, buildMeta, fileStamp } from './export.js';

const tabId = Number(new URLSearchParams(location.search).get('tab'));
const $ = (id) => document.getElementById(id);
const loading = $('loading');
let frame;
let lastHtml = '';
let lastHost = 'page';

const setLoading = ({ title, text, failed = false }) => {
  loading.hidden = false;
  loading.classList.toggle('failed', failed);
  $('loadTitle').textContent = title;
  $('loadText').textContent = text;
};

const build = async () => {
  let pageUrl = '';
  let tabIsOpen = true;
  try {
    pageUrl = (await chrome.tabs.get(tabId)).url ?? '';
  } catch {
    tabIsOpen = false;
  }

  if (!tabIsOpen && lastHtml) {
    $('status').textContent = 'The original tab is closed, so this is a saved snapshot.';
    return;
  }

  const entries = await chrome.runtime.sendMessage({ type: 'get', tabId });
  const template = await (await fetch(chrome.runtime.getURL('report-template.html'))).text();
  const meta = buildMeta({ pageUrl });
  lastHost = meta.host;
  lastHtml = buildHtml({ entries, meta, template });
  $('status').textContent = `${entries.length} event${entries.length === 1 ? '' : 's'} from ${meta.host} · updated ${new Date().toLocaleTimeString()}`;
};

const show = async () => {
  try {
    await build();
    frame.contentWindow.postMessage(lastHtml, '*');
  } catch (error) {
    $('status').textContent = 'Something went wrong.';
    setLoading({ title: 'We could not build the report', text: `${error?.message ?? error}. Close this tab, open the Redline popup on your page and try Preview again.`, failed: true });
  }
};

// The listener is attached before the frame exists, so the frame's "ready" message can never be missed.
window.addEventListener('message', (event) => {
  if (!frame || event.source !== frame.contentWindow) return;
  if (event.data === 'ready') show();
  if (event.data === 'shown') loading.hidden = true;
});

frame = document.createElement('iframe');
frame.allow = 'clipboard-write';
frame.title = 'Redline report';
frame.src = 'sandbox.html';
$('stage').append(frame);

$('refresh').onclick = () => {
  setLoading({ title: 'Refreshing…', text: 'Reading the newest errors from your page.' });
  frame.src = `sandbox.html?${Date.now()}`;
};

$('download').onclick = () => {
  if (!lastHtml) return;
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([lastHtml], { type: 'text/html' }));
  a.download = `error-report-${lastHost}-${fileStamp()}.html`;
  a.click();
};
