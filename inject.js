// Runs inside the page so it can see console.error, fetch and XHR. Sends events to bridge.js via postMessage.
(() => {
  if (window.__redlineInstalled) return;
  window.__redlineInstalled = true;

  const CHANNEL = '__redline__';
  const MAX_ARG_CHARS = 1500;
  const MAX_BODY_CHARS = 1500;
  const TEXT_TYPE = /json|text|xml|html|javascript|urlencoded/i;

  const describe = (value) => {
    if (value instanceof Error) return value.stack || `${value.name}: ${value.message}`;
    if (typeof value === 'string') return value;
    try {
      return JSON.stringify(value)?.slice(0, MAX_ARG_CHARS) ?? String(value);
    } catch {
      return String(value);
    }
  };

  const send = (entry) => {
    try {
      window.postMessage({ channel: CHANNEL, entry: { ...entry, time: Date.now(), url: location.href } }, '*');
    } catch {
      // never break the page
    }
  };

  const absolute = (url) => {
    try {
      return new URL(String(url), location.href).href;
    } catch {
      return String(url);
    }
  };

  const originalConsoleError = console.error.bind(console);
  console.error = (...args) => {
    originalConsoleError(...args);
    send({ kind: 'console.error', message: args.map(describe).join(' ') });
  };

  window.addEventListener(
    'error',
    (event) => {
      if (event.target && event.target !== window) {
        const src = event.target.src || event.target.href;
        if (src) send({ kind: 'resource', message: `failed to load <${event.target.tagName.toLowerCase()}> ${src}` });
        return;
      }
      send({ kind: 'error', message: `${event.message} (${event.filename}:${event.lineno}:${event.colno})\n${event.error?.stack ?? ''}` });
    },
    true,
  );

  window.addEventListener('unhandledrejection', (event) => send({ kind: 'rejection', message: describe(event.reason) }));

  const readBody = (response) => {
    const type = response.headers.get('content-type') || '';
    if (type && !TEXT_TYPE.test(type)) return Promise.resolve(`(${type}, not shown)`);
    return response.text().then((text) => text.slice(0, MAX_BODY_CHARS), () => '');
  };

  const originalFetch = window.fetch;
  window.fetch = function patchedFetch(...args) {
    const [input, init] = args;
    let target = '';
    let method = 'GET';
    try {
      target = absolute(typeof input === 'string' || input instanceof URL ? input : input.url);
      method = String(init?.method || (typeof input === 'object' && input?.method) || 'GET').toUpperCase();
    } catch {
      // keep defaults
    }
    const started = performance.now();

    return originalFetch.apply(this, args).then(
      (response) => {
        const entry = { kind: 'network', via: 'fetch', method, target, status: response.status, duration: Math.round(performance.now() - started) };
        if (response.status >= 400) {
          readBody(response.clone()).then((body) => send({ ...entry, body }));
        } else {
          send(entry);
        }
        return response;
      },
      (error) => {
        if (error?.name !== 'AbortError') {
          send({ kind: 'network', via: 'fetch', method, target, status: 0, duration: Math.round(performance.now() - started), error: describe(error) });
        }
        throw error;
      },
    );
  };

  const originalOpen = XMLHttpRequest.prototype.open;
  const originalSend = XMLHttpRequest.prototype.send;

  XMLHttpRequest.prototype.open = function patchedOpen(method, url, ...rest) {
    this.__elc = { method: String(method).toUpperCase(), target: absolute(url) };
    return originalOpen.call(this, method, url, ...rest);
  };

  XMLHttpRequest.prototype.send = function patchedSend(...args) {
    const meta = this.__elc;
    if (meta) {
      const started = performance.now();
      let aborted = false;
      this.addEventListener('abort', () => {
        aborted = true;
      });
      this.addEventListener('loadend', () => {
        if (aborted) return;
        const entry = { kind: 'network', via: 'xhr', method: meta.method, target: meta.target, status: this.status, duration: Math.round(performance.now() - started) };
        if (this.status >= 400 && (this.responseType === '' || this.responseType === 'text')) {
          entry.body = String(this.responseText || '').slice(0, MAX_BODY_CHARS);
        }
        if (this.status === 0) entry.error = 'no response (network error, blocked or CORS)';
        send(entry);
      });
    }
    return originalSend.apply(this, args);
  };
})();
