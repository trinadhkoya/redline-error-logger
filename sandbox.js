// This page is sandboxed (see "sandbox" in manifest.json), which is what lets the report's own script run.
// viewer.js sends it the finished report, and it shows that report.
window.addEventListener('message', (event) => {
  if (typeof event.data !== 'string') return;
  document.open();
  document.write(event.data);
  document.close();
});
