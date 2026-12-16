import { buildBugReport, buildHtml, buildMeta, buildText, fileStamp } from './export.js';

const $ = (id) => document.getElementById(id);
let tab;
let entries = [];

const load = async () => {
  [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  entries = await chrome.runtime.sendMessage({ type: 'get', tabId: tab.id });
  const errors = entries.filter((e) => e.level === 'error').length;
  const requests = entries.filter((e) => e.kind === 'network').length;
  $('count').textContent = `${errors} problem${errors === 1 ? '' : 's'} found`;
  $('sub').textContent = `${requests} request${requests === 1 ? '' : 's'} and ${entries.length} events recorded on this tab`;
};

const download = ({ content, type, name }) => {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([content], { type }));
  a.download = name;
  a.click();
};

const meta = () => buildMeta({ pageUrl: tab.url ?? '' });

$('preview').onclick = async () => {
  await chrome.tabs.create({ url: chrome.runtime.getURL(`viewer.html?tab=${tab.id}`) });
  window.close();
};

$('report').onclick = async () => {
  const template = await (await fetch(chrome.runtime.getURL('report-template.html'))).text();
  const m = meta();
  download({ content: buildHtml({ entries, meta: m, template }), type: 'text/html', name: `error-report-${m.host}-${fileStamp()}.html` });
};

$('text').onclick = () => {
  const m = meta();
  download({ content: buildText({ entries, meta: m }), type: 'text/plain', name: `error-log-${m.host}-${fileStamp()}.txt` });
};

$('copy').onclick = () => navigator.clipboard.writeText(buildText({ entries, meta: meta() }));

$('bug').onclick = async () => {
  await navigator.clipboard.writeText(buildBugReport({ entries, meta: meta() }));
  $('bug').textContent = 'Copied';
  setTimeout(() => { $('bug').textContent = 'Copy bug report (Markdown)'; }, 1200);
};

$('clear').onclick = async () => {
  await chrome.runtime.sendMessage({ type: 'clear', tabId: tab.id });
  load();
};

const initSettings = async () => {
  const settings = await chrome.storage.local.get({ paused: false, captureBodies: true });
  $('paused').checked = settings.paused;
  $('bodies').checked = settings.captureBodies;
  $('paused').onchange = (e) => chrome.storage.local.set({ paused: e.target.checked });
  $('bodies').onchange = (e) => chrome.storage.local.set({ captureBodies: e.target.checked });
};

load();
initSettings();
