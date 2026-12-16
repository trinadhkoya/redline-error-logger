// Errors that almost never point at a real bug. The report hides them by default and says how many it hid.
const RULES = [
  { label: 'missing favicon', test: (e) => e.kind === 'network' && /\/favicon\.ico$/.test(e.target || '') && e.status === 404 },
  { label: 'cache miss (browser noise)', test: (e) => /ERR_CACHE_MISS/.test(`${e.error || ''} ${e.message || ''}`) },
  { label: 'blocked by an ad blocker or extension', test: (e) => /ERR_BLOCKED_BY_CLIENT/.test(`${e.error || ''} ${e.message || ''}`) },
  { label: 'another extension', test: (e) => /chrome-extension:\/\//.test(`${e.target || ''} ${e.message || ''}`) },
  { label: 'harmless ResizeObserver warning', test: (e) => /ResizeObserver loop/.test(e.message || '') },
];

/** The reason an entry counts as noise, or undefined when it should be shown. */
export const noiseReason = (entry) => (entry.level === 'error' ? RULES.find((r) => r.test(entry))?.label : undefined);
