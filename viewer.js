import { buildHtml, buildMeta, fileStamp } from './export.js';

const tabId = Number(new URLSearchParams(location.search).get('tab'));
const frame = document.getElementById('frame');
const status = document.getElementById('status');
let lastHtml = '';
let lastHost = 'page';

const show = async () => {
  let pageUrl = '';
  let tabIsOpen = true;
  try {
    pageUrl = (await chrome.tabs.get(tabId)).url ?? '';
  } catch {
    tabIsOpen = false;
  }

  if (!tabIsOpen && lastHtml) {
    status.textContent = 'The original tab is closed, so this is the saved snapshot.';
  } else {
    const entries = await chrome.runtime.sendMessage({ type: 'get', tabId });
    const template = await (await fetch(chrome.runtime.getURL('report-template.html'))).text();
    const meta = buildMeta({ pageUrl });
    lastHost = meta.host;
    lastHtml = buildHtml({ entries, meta, template });
    status.textContent = `${entries.length} events from ${meta.host}, read at ${new Date().toLocaleTimeString()}`;
  }

  frame.contentWindow.postMessage(lastHtml, '*');
};

// Writing a report into the frame clears its listeners, so a refresh reloads the frame, and the load event sends the report again.
frame.addEventListener('load', show);

document.getElementById('refresh').onclick = () => {
  frame.src = `sandbox.html?${Date.now()}`;
};

document.getElementById('download').onclick = () => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([lastHtml], { type: 'text/html' }));
  a.download = `error-report-${lastHost}-${fileStamp()}.html`;
  a.click();
};
