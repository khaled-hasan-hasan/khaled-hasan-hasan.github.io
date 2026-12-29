// The dashboard in the page: listens to clicks, asks the worker, and redraws what changed.

import { view, START } from './view.js';
import { query } from './sql.js';

const root = document.getElementById('bi'), app = root.querySelector('.bi-app'), defs = root.querySelector('.bi-defs'), note = root.querySelector('.bi-note');
const lang = document.documentElement.lang === 'ar' ? 'ar' : 'en', home = root.dataset.home || null, here = import.meta.url;
const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
const setOf = v => v !== undefined && v !== null && v !== '';
let state = { ...START }, D, names, V, prev = null, timer = 0;
const have = new Set([...defs.querySelectorAll('symbol')].map(s => +s.id.slice(1)));

if (!window.ready) document.head.append(Object.assign(document.createElement('script'), { src: '/assets/site.js?2' })); // the shared script did not arrive: ask again
const open = box => (window.ready ? window.ready(box) : box.removeAttribute('data-wait'));

/* The first picture is already in the page. Its numbers come from a small file, the rest when it is wanted. A file that did not arrive is asked for three times. */
const get = (url, left = 2) => fetch(url).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); }).catch(async e => { if (!left || !navigator.onLine) throw e; await new Promise(f => setTimeout(f, 500)); return get(url, left - 1); });
const first = await get(new URL('./start.json', here));
names = first.names; D = { r: first.r, view: 'overview', at: { ...START } };
V = view(lang, names, { home, checks: first.checks });
for (const c of app.querySelectorAll('.cal-s')) c.scrollLeft = c.scrollWidth;

/* The worker, and one question at a time. A newer question replaces one that is still waiting. */
let worker, ready, busy = false, waiting = null, count = 0, hush = 0;
const calls = new Map();
const ask = (job, more = {}) => new Promise((yes, no) => { calls.set(++count, [yes, no]); worker.postMessage({ id: count, job, ...more }); });
async function hire() {
  if (typeof DecompressionStream === 'undefined') throw new Error('old');
  worker = new Worker(new URL('./worker.js', here), { type: 'module' });
  worker.addEventListener('message', ({ data }) => { if (data.share) return share(data.share); const [yes, no] = calls.get(data.id); calls.delete(data.id); data.error === undefined ? yes(data.ok) : no(new Error(data.error)); });
  const fail = new Promise((_, no) => worker.addEventListener('error', () => no(new Error('worker')), { once: true }));
  const { names: all } = await Promise.race([ask('open', { url: new URL('./shop.bin', here).href }), fail]);
  Object.assign(names, all);
  root.classList.add('live');
}
/** Starts the worker, a second time if its script did not arrive. */
const start = () => (ready ??= hire().catch(e => { worker?.terminate(); if (e.message !== 'worker' || !navigator.onLine) throw e; return hire(); }).catch(e => { ready = undefined; worker?.terminate(); throw e; }));
let part = ''; // how much of the file has arrived
const share = x => { part = ` ${Math.floor(x * 10) * 10}%`; if (note.textContent.startsWith(V.T.loading)) note.textContent = V.T.loading + part; };
/** The same for a visitor who waits for an answer: the note says what is going on. */
async function live() {
  if (root.classList.contains('live')) return;
  clearTimeout(hush); note.textContent = V.T.loading + part; note.hidden = false;
  try { await start(); note.hidden = true; } catch (e) { note.textContent = e.message === 'old' ? V.T.old : V.T.failed; throw e; }
}

/** Changes the state. Without a question for the worker it only redraws. */
async function go(change, { quiet = false } = {}) {
  state = { ...state, ...change };
  if (state.from > state.to) [state.from, state.to] = 'from' in change ? [state.from, state.from] : [state.to, state.to];
  if (quiet) { draw(busy); if ('measure' in change) save(); return; }
  draw(true);
  if (busy) { waiting = true; return; }
  busy = true;
  try {
    await live();
    do {
      waiting = false;
      const s = state, got = await ask('ask', { s });
      if (!waiting) { D = { ...D, table: null, item: null, people: null, steps: null, clean: null, ...got }; if (s.view === 'products' && state.item === null) state.item = got.item?.product ?? null; draw(); save(); }
    } while (waiting);
  } catch { state = { ...state, ...(D.at ?? {}) }; draw(); } finally { busy = false; }
}

/* Redraw: build the new page, then change only what differs, so bars can move and the focus stays. */
const box = el('template');
function morph(a, b) {
  if (a.nodeType !== b.nodeType || a.nodeName !== b.nodeName) return void a.replaceWith(b);
  if (a.nodeType === 3) { if (a.data !== b.data) a.data = b.data; return; }
  for (const { name, value } of [...b.attributes]) if (a.getAttribute(name) !== value) a.setAttribute(name, value);
  for (const { name } of [...a.attributes]) if (!b.hasAttribute(name)) a.removeAttribute(name);
  let x = a.firstChild, y = b.firstChild;
  while (y) { const ny = y.nextSibling, nx = x?.nextSibling ?? null; if (x) morph(x, y); else a.append(y); x = nx; y = ny; }
  while (x) { const nx = x.nextSibling; x.remove(); x = nx; }
}
function draw(wait = false) {
  // The numbers on the page belong to the last answer, the controls to the newest choice
  const shown = wait ? { ...state, view: D.view } : state;
  box.innerHTML = `<div class="bi-app">${V.page(shown.view === 'overview' || D[{ products: 'table', customers: 'people', checks: 'steps' }[shown.view]] ? shown : { ...shown, view: D.view }, D)}</div>`;
  const fresh = V.pictures(have);
  if (fresh) defs.append(...new DOMParser().parseFromString(`<svg xmlns="http://www.w3.org/2000/svg">${fresh}</svg>`, 'image/svg+xml').documentElement.children);
  morph(app, box.content.firstChild);
  for (const s of app.querySelectorAll('select[data-v]')) if (s.value !== s.dataset.v) s.value = s.dataset.v;
  for (const c of app.querySelectorAll('input[data-c]')) c.checked = c.dataset.c === '1';
  root.classList.toggle('wait', wait);
  if (!wait) D.view = shown.view;
}

/* The address of a view, so it can be shared. */
const ym = m => { const n = 2009 * 12 + 11 + m; return `${Math.floor(n / 12)}-${String((n % 12) + 1).padStart(2, '0')}`; }, my = t => { const [y, m] = t.split('-').map(Number); return y * 12 + m - 1 - (2009 * 12 + 11); };
function address() {
  const q = new URLSearchParams(), s = state;
  if (s.view !== START.view) q.set('view', s.view);
  if (s.measure !== START.measure) q.set('measure', s.measure);
  if (s.from !== START.from || s.to !== START.to) { q.set('from', ym(s.from)); q.set('to', ym(s.to)); }
  if (setOf(s.country)) q.set('country', names.countries[s.country]);
  if (setOf(s.group)) q.set('group', names.groupNames[s.group]);
  if (setOf(s.product)) q.set('product', names.products[s.product][0]);
  if (setOf(s.customer)) q.set('customer', names.custNo[s.customer]);
  for (const k of ['who', 'size', 'price', 'week', 'hour']) if (setOf(s[k])) q.set(k, s[k]);
  if (s.with) q.set('with', s.with);
  return q.toString();
}
const save = () => { if (!home) history.replaceState(null, '', address() ? '#' + address() : location.pathname + location.search); };
function read(hash) {
  const q = new URLSearchParams(hash.replace(/^#/, '')), s = {}, num = (k, n) => { const v = q.get(k); if (v !== null && /^\d+$/.test(v) && +v < n) s[k] = +v; };
  if (['overview', 'products', 'customers', 'checks'].includes(q.get('view'))) s.view = q.get('view');
  if (['net', 'orders', 'average', 'buyers', 'cancelled', 'units'].includes(q.get('measure'))) s.measure = q.get('measure');
  for (const k of ['from', 'to']) if (/^\d{4}-\d{2}$/.test(q.get(k) ?? '')) s[k] = Math.max(0, Math.min(24, my(q.get(k))));
  if (['new', 'back', 'none'].includes(q.get('who'))) s.who = q.get('who');
  num('size', 6); num('price', 6); num('week', 7); num('hour', 24); num('with', 16);
  const at = (k, list, f = x => x) => { const i = q.has(k) ? list.findIndex(x => String(f(x)) === q.get(k)) : -1; if (i >= 0) s[k] = i; };
  at('country', names.countries); at('group', names.groupNames); at('product', names.products, x => x[0]); at('customer', names.custNo ?? []);
  return s;
}

/* What each button does */
const stop = () => { clearInterval(timer); timer = 0; };
const up = () => { if (root.getBoundingClientRect().top < 0) root.scrollIntoView(); };
const filter = (k, v) => go({ [k]: state[k] === v ? null : v, page: 0, focus: null });
const act = {
  go: v => { stop(); go({ view: v, focus: null, play: false }).then(up); },
  measure: v => go({ measure: v }, { quiet: true }),
  span: v => { const [a, b] = v.split('-').map(Number); go({ from: a, to: b, focus: null, page: 0 }); },
  month: v => { const m = +v, one = state.from === m && state.to === m; if (one && prev) go({ ...prev, focus: null, page: 0 }); else { if (state.from !== state.to) prev = { from: state.from, to: state.to }; go({ from: m, to: m, focus: null, page: 0 }); } },
  country: v => filter('country', +v), group: v => filter('group', +v), product: v => filter('product', +v), customer: v => go({ customer: +v, view: 'overview', focus: null, page: 0 }).then(up),
  week: v => filter('week', +v),
  cell: v => { const [w, h] = v.split('-').map(Number), off = state.week === w && state.hour === h; go({ week: off ? null : w, hour: off ? null : h, page: 0 }); },
  item: v => go({ item: +v }).then(() => { const c = app.querySelector('.c-item'), y = c?.getBoundingClientRect().top; if (y > innerHeight - 240 || y < 0) c.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }), change: v => go({ change: v }, { quiet: true }), more: () => go({ more: !state.more }, { quiet: true }),
  clear: k => go({ [k]: null, page: 0 }), reset: () => go({ country: null, group: null, who: null, size: null, price: null, week: null, hour: null, product: null, customer: null, page: 0 }),
  with: v => go({ with: +v }), sort: k => go({ by: k, up: state.by === k ? !state.up : k === 'name', page: 0 }), page: v => go({ page: state.page + +v }),
  step: v => { stop(); const m = state.focus ?? (state.from === state.to ? state.from : +v > 0 ? state.from - 1 : state.to + 1); go({ focus: Math.max(0, Math.min(24, m + +v)), play: false }, { quiet: true }); },
  play: () => {
    if (timer) { stop(); return go({ play: false, focus: null }, { quiet: true }); }
    let m = 0;
    go({ play: true, focus: 0 }, { quiet: true });
    timer = setInterval(() => { if (++m > 24) { stop(); go({ play: false, focus: null }, { quiet: true }); } else go({ focus: m }, { quiet: true }); }, 900);
  },
  sql: k => {
    const x = V.receipt(k, state, D), link = '/evidence/retail-sales/02_view.sql', T = V.T.sql;
    document.dispatchEvent(new CustomEvent('receipt', { detail: { title: x.title, sub: x.sub, show: x.show, rows: [[T.here, x.exact], [T.rowsN, x.rows]], code: query(state, k, names), copy: [T.copy, T.copied], text: T.back, link: [T.views, link] } }));
  },
  link: async b => {
    const url = `${location.origin}${home ?? location.pathname}${address() ? '#' + address() : ''}`; let ok = true;
    try { await navigator.clipboard.writeText(url); } catch { ok = false; }
    say(ok ? V.T.copied : V.T.nocopy); void b;
  },
  full: async () => { try { document.fullscreenElement ? await document.exitFullscreen() : await root.requestFullscreen(); } catch { root.classList.toggle('big'); go({ wide: root.classList.contains('big') }, { quiet: true }); } },
  csv: async () => { await live(); const { text } = await ask('csv', { s: state }), a = el('a'); a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' })); a.download = 'gift-shop-products.csv'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4); },
};
/** What is chosen now. The tests read it. */
export const now = () => ({ ...state });
const say = t => { note.textContent = t; note.hidden = false; clearTimeout(hush); hush = setTimeout(() => { note.hidden = true; }, 2600); };
document.addEventListener('fullscreenchange', () => go({ wide: document.fullscreenElement === root }, { quiet: true }));

app.addEventListener('click', e => {
  const b = e.target.closest('[data-do]');
  if (!b || b.disabled || dragged) return void (dragged = false);
  const [k, v] = b.dataset.do.split(/:(.*)/);
  if (!(touch && b.matches('.k-g'))) hide();
  act[k](v ?? b);
});
app.addEventListener('change', e => {
  const t = e.target, k = t.dataset.set;
  if (k) { const v = t.value === '' ? null : k === 'who' ? t.value : +t.value; go({ [k]: v, focus: null, page: 0 }); }
  if (t.dataset.mistake) go({ with: state.with ^ +t.dataset.mistake });
});
let typing = 0;
app.addEventListener('input', e => { if ('find' in e.target.dataset) { clearTimeout(typing); const v = e.target.value; typing = setTimeout(() => go({ find: v, page: 0, item: null }), 180); } });
if (home) app.addEventListener('click', e => { const a = e.target.closest('a[data-open], .bi-tabs a[href*="#"]'); if (a && address()) { const own = new URLSearchParams(a.hash.slice(1)), q = new URLSearchParams(address()); for (const [k, v] of own) q.set(k, v); a.href = `${home}#${q}`; } });

/* Months: hover shows that month's best seller, a drag chooses a period, arrow keys move. */
let from = null, dragged = false;
const col = e => { const c = e.target.closest?.('.c-months .col'); return c ? +c.dataset.do.slice(6) : null; };
const paint = (a, b) => app.querySelectorAll('.c-months .col').forEach((c, m) => c.classList.toggle('sel', m >= Math.min(a, b) && m <= Math.max(a, b)));
app.addEventListener('pointerover', e => {
  const m = col(e);
  if (e.pointerType !== 'mouse' || timer || m === null) return;
  if (from !== null && e.buttons & 1) { paint(from, m); return; }
  if (state.focus !== m) go({ focus: m }, { quiet: true });
});
app.addEventListener('pointerout', e => { if (e.pointerType === 'mouse' && !timer && from === null && state.focus !== null && e.target.closest?.('.cols') && !e.relatedTarget?.closest?.('.cols, .c-best')) go({ focus: null }, { quiet: true }); });
app.addEventListener('pointerdown', e => { dragged = false; if (e.pointerType === 'mouse' && e.button === 0) from = col(e); });
addEventListener('pointerup', e => {
  if (from === null) return;
  const a = from, b = col(e) ?? a; from = null; app.querySelectorAll('.col.sel').forEach(c => c.classList.remove('sel'));
  if (a !== b) { dragged = true; setTimeout(() => { dragged = false; }); go({ from: Math.min(a, b), to: Math.max(a, b), focus: null, page: 0 }); }
});
app.addEventListener('dragstart', e => e.preventDefault());
app.addEventListener('keydown', e => {
  const c = e.target.closest('.col'); if (!c) return;
  const all = [...c.parentNode.querySelectorAll('.col')], i = all.indexOf(c), to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: all.length - 1 }[e.key];
  if (to === undefined || !all[to]) return;
  e.preventDefault(); all[to].focus({ preventScroll: true });
});
app.addEventListener('focusin', e => { const m = col(e); if (m !== null && !timer && e.target.matches(':focus-visible') && state.focus !== m) go({ focus: m }, { quiet: true }); });
app.addEventListener('focusout', e => { if (state.focus !== null && !timer && e.target.closest('.c-months .cols') && !e.relatedTarget?.closest('.c-months, .c-best')) go({ focus: null }, { quiet: true }); });

/* Tooltips */
const tip = el('div', 'bi-tip'); tip.hidden = true; root.append(tip);
const hide = () => { tip.hidden = true; };
let byKey = false, touch = false;
function show(e) {
  const t = e.target.closest?.('[data-tip], [data-tips] > i'); if (!t || !D) return hide();
  let key = t.dataset.tip;
  if (!key) { if (t.classList.contains('gap')) return hide(); key = t.parentNode.dataset.tips + ([...t.parentNode.children].indexOf(t) - 1); }
  const x = V.tip(key, state, D); if (!x) return hide();
  byKey = e.type === 'focusin';
  if (tip.dataset.k !== key || tip.hidden) { tip.dataset.k = key; tip.replaceChildren(el('b', '', x[0]), ...x.slice(1).filter(Boolean).map(l => el('span', '', l))); for (const s of tip.children) s.dir = 'auto'; tip.hidden = false; }
  place(t, e.clientX, e.clientY);
}
function place(t, x, y) {
  const r = t.getBoundingClientRect(), a = x || r.left + r.width / 2, b = y || r.top;
  tip.style.left = Math.max(8, Math.min(innerWidth - tip.offsetWidth - 8, a + 16)) + 'px';
  tip.style.top = (b - tip.offsetHeight - 16 < 8 ? b + 20 : b - tip.offsetHeight - 16) + 'px';
}
app.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') show(e); }); app.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') hide(); }); app.addEventListener('pointerdown', e => { touch = e.pointerType !== 'mouse'; hide(); });
app.addEventListener('pointerup', e => { if (touch && !e.target.closest('[data-do]:not(.k-g)')) show(e); });
app.addEventListener('focusin', e => { if (e.target.matches('[data-tip]:focus-visible')) show(e); }); app.addEventListener('focusout', () => { if (byKey) hide(); });
// Moving with the keyboard can scroll the page: then the words go along with the bar. With the mouse they go away.
document.addEventListener('scroll', () => { const x = document.activeElement, r = byKey && x?.dataset.tip && app.contains(x) ? x.getBoundingClientRect() : null; if (!(r && r.bottom > 0 && r.top < innerHeight)) return hide(); tip.hidden = false; place(x); }, { passive: true, capture: true });

/* On a home page the rows load ahead when the page has nothing else to do, and at the first touch at the latest.
   The page of the shop needs them at once, because its address can name a view. */
if (home) {
  const wake = () => start().catch(() => {}), { saveData, effectiveType = '4g' } = navigator.connection ?? {};
  for (const t of ['pointerenter', 'focusin', 'touchstart']) root.addEventListener(t, wake, { once: true, passive: true });
  const soon = () => (window.requestIdleCallback ?? (f => setTimeout(f, 300)))(wake);
  if (!saveData && effectiveType === '4g') document.readyState === 'complete' ? soon() : addEventListener('load', soon);
  open(root);
} else {
  // A link to a view, in the text of the page or typed in the address: open it and bring the dashboard into sight
  const jump = async hash => { stop(); root.tabIndex = -1; root.focus({ preventScroll: true }); root.scrollIntoView(); await live(); go({ ...START, ...read(hash) }); };
  addEventListener('hashchange', () => { if (location.hash.includes('=')) jump(location.hash); });
  document.addEventListener('click', e => { const a = e.target.closest?.('a[href^="#"]'); if (!a?.hash.includes('=') || root.contains(a) || e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); jump(a.hash); });
  const named = location.hash.includes('=');
  if (!named) open(root);
  await live();
  if (named) { go(read(location.hash)); open(root); }
}
