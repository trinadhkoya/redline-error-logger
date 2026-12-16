// Isolated-world relay: page postMessage -> extension background.
const CHANNEL = '__redline__';

window.addEventListener('message', (event) => {
  if (event.source !== window || event.data?.channel !== CHANNEL) return;
  try {
    chrome.runtime.sendMessage({ type: 'entry', entry: event.data.entry });
  } catch {
    // extension was reloaded; the page keeps working
  }
});
