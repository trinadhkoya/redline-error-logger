(() => {
  const { meta, entries: raw, bugReport } = JSON.parse(document.getElementById('data').textContent);
  const entries = raw.map((e) => ({ ...e, ms: Date.parse(e.time) }));
  const t0 = entries.length ? entries[0].ms : 0;
  const SLOW_MS = 1000;
  const $ = (id) => document.getElementById(id);
  const el = (tag, cls, text) => { const n = document.createElement(tag); if (cls) n.className = cls; if (text !== undefined && text !== null) n.textContent = text; return n; };
  const pad = (n, w = 2) => String(n).padStart(w, '0');
  const clock = (ms) => { const d = new Date(ms); return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}.${pad(d.getMilliseconds(), 3)}`; };
  const rel = (ms) => `+${((ms - t0) / 1000).toFixed(1)}s`;
  const KIND = { 'console.error': 'console.error', error: 'uncaught error', rejection: 'unhandled promise', resource: 'failed to load' };
  const isNetwork = (e) => e.kind === 'network';
  const isConsole = (e) => e.kind !== 'network' && e.kind !== 'navigation';
  const isSlow = (e) => isNetwork(e) && e.duration >= SLOW_MS;
  const shortUrl = (u) => { try { const x = new URL(u); return x.host + x.pathname; } catch { return u || ''; } };
  const firstLine = (s) => String(s || '').split('\n').find((l) => l.trim()) || '';
  const statusText = (e) => (e.status === 0 ? 'FAILED' : String(e.status));
  const shellQuote = (s) => `'${String(s).replace(/'/g, `'\\''`)}'`;
  const maxDuration = Math.max(1, ...entries.filter(isNetwork).map((e) => e.duration || 0));

  const copyText = async (text) => {
    try { await navigator.clipboard.writeText(text); return; } catch { /* fall back below */ }
    const t = el('textarea'); t.value = text; document.body.append(t); t.select(); document.execCommand('copy'); t.remove();
  };
  const flash = (button, text) => { const old = button.textContent; button.textContent = text; setTimeout(() => { button.textContent = old; }, 1200); };

  const describe = (e) => {
    if (isNetwork(e)) {
      return { badge: e.method || 'GET', title: shortUrl(e.target), pill: statusText(e), meta: e.duration != null ? `${e.duration} ms` : '',
        key: `net|${e.method}|${e.target}|${e.status}`,
        fields: [['Request', `${e.method || 'GET'} ${e.target}`], ['Result', e.status === 0 ? 'no response' : `HTTP ${e.status}`], ['Time taken', e.duration != null ? `${e.duration} ms${isSlow(e) ? ' (slow)' : ''}` : ''], ['Sent by', e.via], ['Problem', e.error], ['Hidden as noise', e.noise], ['On page', e.url]],
        body: e.body, bodyLabel: 'Response body' };
    }
    return { badge: KIND[e.kind] || e.kind, title: firstLine(e.message).slice(0, 220), pill: '', meta: '',
      key: `${e.kind}|${firstLine(e.message)}`, fields: [['Hidden as noise', e.noise], ['On page', e.url]], body: e.message, bodyLabel: e.kind === 'console.error' || e.kind === 'error' ? 'Message and stack' : 'Details' };
  };

  const state = { filter: 'all', q: '', group: true, open: false, hideNoise: true, hidden: new Set() };
  $('title').textContent = `Error report: ${meta.host}`;
  $('sub').textContent = `${meta.pageUrl}  ·  captured ${new Date(meta.generatedAt).toLocaleString()}`;
  $('foot').textContent = `Made with ${meta.tool}. ${meta.userAgent}`;
  document.title = `Error report: ${meta.host}`;

  const isHidden = (e) => (state.hideNoise && e.noise) || state.hidden.has(describe(e).key);
  const active = () => entries.filter((e) => e.kind === 'navigation' || !isHidden(e));

  const renderSummary = () => {
    const list = active().filter((e) => e.kind !== 'navigation');
    const errors = list.filter((e) => e.level === 'error');
    const net = list.filter(isNetwork);
    const netBad = errors.filter(isNetwork);
    const slowest = net.filter((e) => e.duration != null).sort((a, b) => b.duration - a.duration)[0];
    const span = entries.length > 1 ? (entries[entries.length - 1].ms - t0) / 1000 : 0;
    $('cards').textContent = '';
    [[errors.length, 'problems in total', errors.length > 0], [netBad.length, `failed requests (of ${net.length})`, netBad.length > 0],
      [errors.filter(isConsole).length, 'console errors and crashes', errors.some(isConsole)],
      [slowest ? `${slowest.duration} ms` : '–', 'slowest request', false, slowest ? `${slowest.method} ${shortUrl(slowest.target)}` : ''],
      [`${span.toFixed(1)}s`, 'time covered', false]].forEach(([n, label, bad, small]) => {
      const c = el('div', `stat${bad ? ' bad' : ''}`); c.append(el('b', '', n), el('span', '', label)); if (small) c.append(el('small', '', small)); $('cards').append(c);
    });
    const tally = new Map();
    errors.forEach((e) => { const d = describe(e); const t = tally.get(d.key) || { n: 0, text: isNetwork(e) ? `${e.method} ${shortUrl(e.target)} → ${statusText(e)}` : `${KIND[e.kind] || e.kind}: ${d.title}` }; t.n += 1; tally.set(d.key, t); });
    const top = [...tally.values()].filter((t) => t.n > 1).sort((a, b) => b.n - a.n).slice(0, 6);
    $('offenderList').textContent = '';
    $('offenders').hidden = !top.length;
    top.forEach((t) => { const r = el('div', 'offender'); r.append(el('span', 'n', `${t.n}×`), el('span', 't', t.text)); $('offenderList').append(r); });

    const healthy = $('healthy');
    if (!list.length) { healthy.hidden = false; healthy.textContent = 'Nothing recorded yet'; healthy.append(el('span', '', 'Use the page for a bit, then press Refresh in the preview bar (or download a new report).')); }
    else if (!errors.length) { healthy.hidden = false; healthy.textContent = 'No problems found'; healthy.append(el('span', '', `Redline watched ${net.length} request${net.length === 1 ? '' : 's'} and saw no errors, crashes or failed calls.`)); }
    else healthy.hidden = true;

    const noiseCount = entries.filter((e) => e.noise).length;
    const handHidden = state.hidden.size;
    const bits = [];
    if (state.hideNoise && noiseCount) bits.push(`${noiseCount} known noise item${noiseCount === 1 ? '' : 's'} (${[...new Set(entries.filter((e) => e.noise).map((e) => e.noise))].join(', ')})`);
    if (handHidden) bits.push(`${handHidden} kind${handHidden === 1 ? '' : 's'} you hid`);
    const note = $('hiddenNote'); note.hidden = !bits.length; note.textContent = bits.length ? `Hidden: ${bits.join('; ')}. ` : '';
    if (handHidden) { const b = el('button', '', 'Show the ones I hid'); b.onclick = () => { state.hidden.clear(); render(); }; note.append(b); }
  };

  const visible = () => {
    const q = state.q.trim().toLowerCase();
    return active().filter((e) => {
      if (e.kind === 'navigation') return state.filter === 'all' || state.filter === 'network';
      if (state.filter === 'error' && e.level !== 'error') return false;
      if (state.filter === 'network' && !isNetwork(e)) return false;
      if (state.filter === 'console' && !isConsole(e)) return false;
      if (state.filter === 'slow' && !isSlow(e)) return false;
      if (!q) return true;
      return JSON.stringify([e.target, e.status, e.message, e.method, e.body, e.error]).toLowerCase().includes(q);
    });
  };

  const rowFor = ({ e, d, count, lastMs }) => {
    const slow = e.level === 'ok' && isSlow(e);
    const li = el('li', `row ${slow ? 'warn' : e.level}`);
    const when = el('div', 'when', clock(e.ms)); when.append(el('small', '', rel(e.ms)));
    const card = el('details', 'card'); card.open = state.open;
    const sum = el('summary');
    sum.append(el('span', 'badge kind', d.badge));
    if (d.pill) sum.append(el('span', `pill ${slow ? 'warn' : e.level}`, d.pill));
    sum.append(el('span', 'title', d.title));
    if (isNetwork(e) && e.duration != null) {
      const bar = el('span', 'bar'); const fill = el('i', slow ? 'slow' : (e.level === 'error' ? 'bad' : ''));
      fill.style.width = `${Math.max(4, Math.round((e.duration / maxDuration) * 100))}%`; bar.append(fill); sum.append(bar);
    }
    if (slow) sum.append(el('span', 'slowtag', 'SLOW'));
    if (d.meta) sum.append(el('span', 'meta', d.meta));
    if (count > 1) sum.append(el('span', 'count', `×${count}`), el('span', 'meta', `until ${clock(lastMs)}`));
    const det = el('div', 'detail'); const dl = el('dl');
    d.fields.filter(([, v]) => v).forEach(([k, v]) => dl.append(el('dt', '', k), el('dd', '', v)));
    det.append(dl);
    if (d.body) { det.append(el('div', 'meta', d.bodyLabel)); det.append(el('pre', '', d.body)); }
    else if (isNetwork(e) && e.level === 'error') det.append(el('div', 'meta', 'No response body was captured for this request.'));
    const actions = el('div', 'actions');
    if (isNetwork(e) && e.target) {
      const curl = el('button', '', 'Copy as cURL');
      curl.title = 'Method and address only. Headers and body are not recorded.';
      curl.onclick = async () => { await copyText(`curl -i -X ${e.method || 'GET'} ${shellQuote(e.target)}`); flash(curl, 'Copied'); };
      actions.append(curl);
    }
    const hide = el('button', '', 'Hide this kind');
    hide.onclick = () => { state.hidden.add(d.key); render(); };
    actions.append(hide);
    det.append(actions);
    card.append(sum, det); li.append(when, el('div', 'dot'), card);
    return li;
  };

  const navRow = (e) => { const li = el('li', 'row nav info'); const when = el('div', 'when', clock(e.ms)); when.append(el('small', '', rel(e.ms))); const line = el('div', 'navline'); line.append(el('b', '', 'Page'), document.createTextNode(e.message)); li.append(when, el('div', 'dot'), line); return li; };

  const render = () => {
    renderSummary();
    const list = $('timeline'); list.textContent = '';
    const groups = [];
    visible().forEach((e) => {
      if (e.kind === 'navigation') { groups.push({ nav: e }); return; }
      const d = describe(e); const last = groups[groups.length - 1];
      if (state.group && last && last.d && last.d.key === d.key && last.e.level === 'error') { last.count += 1; last.lastMs = e.ms; return; }
      groups.push({ e, d, count: 1, lastMs: e.ms });
    });
    groups.forEach((g) => list.append(g.nav ? navRow(g.nav) : rowFor(g)));
    if (!groups.length) list.append(el('li', 'empty', entries.length ? 'Nothing matches this filter.' : 'No events were recorded.'));
  };

  $('toolbar').addEventListener('click', (ev) => {
    const b = ev.target.closest('button'); if (!b) return;
    if (b.dataset.f) { state.filter = b.dataset.f; document.querySelectorAll('[data-f]').forEach((x) => x.classList.toggle('on', x === b)); render(); }
    if (b.id === 'toggle') { state.open = !state.open; b.textContent = state.open ? 'Collapse all' : 'Expand all'; document.querySelectorAll('details.card').forEach((x) => { x.open = state.open; }); }
    if (b.id === 'bug') { copyText(bugReport).then(() => flash(b, 'Copied')); }
  });
  $('q').addEventListener('input', (ev) => { state.q = ev.target.value; render(); });
  $('group').addEventListener('change', (ev) => { state.group = ev.target.checked; render(); });
  $('noise').addEventListener('change', (ev) => { state.hideNoise = ev.target.checked; render(); });
  render();
})();
