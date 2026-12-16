// This page is sandboxed (see "sandbox" in manifest.json), which is what lets the report's own script run.
// It tells viewer.js when it is ready, then shows the finished report that viewer.js sends back.
window.addEventListener('message', (event) => {
  if (typeof event.data !== 'string') return;
  document.open();
  document.write(event.data);
  document.close();
  parent.postMessage('shown', '*');
});

parent.postMessage('ready', '*');
