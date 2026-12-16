import { MAX_MESSAGE_CHARS, redactSecrets, withoutQuery } from './redact.js';

const MAX_ENTRIES_PER_TAB = 1500;
const keyFor = (tabId) => `tab:${tabId}`;
const ERROR_KINDS = new Set(['console.error', 'error', 'rejection', 'resource']);

const levelOf = (entry) => {
  if (entry.kind === 'navigation') return 'info';
  if (ERROR_KINDS.has(entry.kind)) return 'error';
  return entry.status >= 400 || entry.status === 0 || entry.error ? 'error' : 'ok';
};

const clean = (value, max = MAX_MESSAGE_CHARS) => (value == null ? undefined : redactSecrets(value).slice(0, max));

// Keeps the newest entries, and drops successful requests before it drops any error.
const trim = (entries) => {
  let extra = entries.length - MAX_ENTRIES_PER_TAB;
  if (extra <= 0) return entries;
  const kept = entries.filter((e) => (extra > 0 && e.level === 'ok' ? (extra--, false) : true));
  return kept.slice(-MAX_ENTRIES_PER_TAB);
};

// One write at a time, so two events at once do not overwrite each other.
let queue = Promise.resolve();

const addEntry = ({ tabId, entry }) => {
  queue = queue
    .then(async () => {
      const { paused, captureBodies } = await chrome.storage.local.get({ paused: false, captureBodies: true });
      if (paused) return;
      const key = keyFor(tabId);
      const stored = (await chrome.storage.session.get(key))[key] ?? [];
      stored.push({
        time: new Date(entry.time ?? Date.now()).toISOString(),
        kind: entry.kind,
        level: levelOf(entry),
        url: clean(entry.url, 500) ?? '',
        message: clean(entry.message),
        target: clean(withoutQuery(entry.target ?? ''), 500) || undefined,
        method: entry.method,
        status: entry.status,
        duration: entry.duration,
        via: entry.via,
        error: clean(entry.error, 500),
        body: captureBodies ? clean(entry.body, 1500) : undefined,
      });
      const trimmed = trim(stored);
      await chrome.storage.session.set({ [key]: trimmed });
      const errorCount = trimmed.filter((e) => e.level === 'error').length;
      await chrome.action.setBadgeBackgroundColor({ tabId, color: '#d93025' });
      await chrome.action.setBadgeText({ tabId, text: errorCount ? String(errorCount) : '' });
    })
    .catch(() => {});
};

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'entry' && sender.tab?.id !== undefined) {
    addEntry({ tabId: sender.tab.id, entry: message.entry });
  }
  if (message.type === 'get') {
    chrome.storage.session.get(keyFor(message.tabId)).then((r) => sendResponse(r[keyFor(message.tabId)] ?? []));
    return true;
  }
  if (message.type === 'clear') {
    chrome.storage.session.remove(keyFor(message.tabId)).then(() => {
      chrome.action.setBadgeText({ tabId: message.tabId, text: '' });
      sendResponse(true);
    });
    return true;
  }
  return false;
});

// Page moves (including single-page-app route changes) become divider lines in the timeline.
chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
  if (changeInfo.url) addEntry({ tabId, entry: { kind: 'navigation', message: changeInfo.url } });
});

// Requests the page script cannot see (images, scripts, fonts, iframes). fetch and XHR are recorded by inject.js,
// which can also read the response body.
const startTimes = new Map();

chrome.webRequest.onBeforeRequest.addListener(
  (d) => {
    if (d.type !== 'xmlhttprequest') startTimes.set(d.requestId, d.timeStamp);
  },
  { urls: ['<all_urls>'] },
);

const durationOf = (d) => {
  const start = startTimes.get(d.requestId);
  startTimes.delete(d.requestId);
  return start ? Math.round(d.timeStamp - start) : undefined;
};

chrome.webRequest.onCompleted.addListener(
  (d) => {
    if (d.tabId >= 0 && d.type !== 'xmlhttprequest' && d.statusCode >= 400) {
      addEntry({
        tabId: d.tabId,
        entry: { kind: 'network', via: d.type, method: d.method, target: d.url, status: d.statusCode, duration: durationOf(d), url: d.initiator },
      });
    } else {
      startTimes.delete(d.requestId);
    }
  },
  { urls: ['<all_urls>'] },
);

chrome.webRequest.onErrorOccurred.addListener(
  (d) => {
    // Cancelled requests (navigation, aborted loads) are normal, not errors.
    if (d.tabId >= 0 && d.type !== 'xmlhttprequest' && d.error !== 'net::ERR_ABORTED') {
      addEntry({
        tabId: d.tabId,
        entry: { kind: 'network', via: d.type, method: d.method, target: d.url, status: 0, duration: durationOf(d), error: d.error, url: d.initiator },
      });
    } else {
      startTimes.delete(d.requestId);
    }
  },
  { urls: ['<all_urls>'] },
);

chrome.tabs.onRemoved.addListener((tabId) => chrome.storage.session.remove(keyFor(tabId)));
