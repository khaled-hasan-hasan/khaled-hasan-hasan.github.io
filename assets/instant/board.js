// Draws a dashboard from one table and reacts to clicks. It needs only words.js, so a saved dashboard can carry both.
//
//   board(element, { t: shape(...), p: plan(...), name: 'sales.xlsx' }, 'en', { save, settings })
import { WORDS, feet } from './words.js';

const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]), G = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 0 });
const fixed = (a, d) => a.toLocaleString('en-GB', { minimumFractionDigits: d, maximumFractionDigits: d }), BEFORE = /^(?:US|CA|AU|HK|NZ|[CA])?\$$|^[€£¥₹₺₽₩₪₦฿]$/, CENTS = /^(?:USD|EUR|GBP|EGP|SAR|AED|QAR|MAD|INR|CAD|AUD|CHF|L\.?E|SR|Rs|ج\.?\s?م|جنيه(?: مصري)?|ر\.?\s?س|ريال(?: سعودي)?|درهم|د\.?\s?إ)\.?$/i;
const ICON = {
  full: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>', less: '<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>', prev: '<path d="M15 5l-7 7 7 7"/>', next: '<path d="M9 5l7 7-7 7"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', save: '<path d="M12 4v11M7 11l5 5 5-5M4 20h16"/>',
  find: '<circle cx="11" cy="11" r="6.500"/><path d="M16 16l5 5"/>', set: '<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.500"/><circle cx="8" cy="17" r="2.500"/>', flip: '<path d="M8 4v16M4 16l4 4 4-4M16 20V4M12 8l4-4 4 4"/>',
};
const icon = k => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>`, button = (act, body, more = '') => `<button type="button" data-do="${act}"${more}>${body}</button>`;
const STEPS = ['day', 'week', 'month', 'quarter', 'year'], MOST = { day: 45, week: 20, month: 60, quarter: 40, year: 1e9 };
export const START = { view: 'overview', m: null, step: null, from: null, to: null, f: {}, skip: [], only: null, more: false, set: false, change: 0, grid: 0, flip: {}, open: {}, focus: null, find: '', by: null, up: false, page: 0, wide: false, all: false };

/** Everything the dashboard can say about a table, as text and HTML. No page is needed here, so the first picture can be made in advance. */
export function engine({ t, p, name }, lang, opt = {}) {
  const T = WORDS[lang], ar = lang === 'ar', C = t.cols, n = t.n, comma = ar ? '، ' : ', ';
  const bdi = x => (ar ? `<bdi dir="${/[\u0600-\u06ff]/.test(x) ? 'rtl' : 'ltr'}" class="nw">${x}</bdi>` : /[−+]/.test(x) ? `<span class="nw">${x}</span>` : x), iso = x => (ar ? `\u2066${x}\u2069` : x), auto = x => `<bdi>${esc(x)}</bdi>`, quote = x => (ar ? `«${auto(x)}»` : `“${auto(x)}”`), say = x => ` aria-label="${esc(x)}" title="${esc(x)}"`;

  /* Names */
  const nameOf = x => (typeof x === 'string' ? x : x?.d !== undefined ? date(x.d) : x?.a !== undefined ? T.times(nameOf(x.a), nameOf(x.b)) : x?.key ? (x.key === 'value' && x.title ? x.title : T.names[x.key]) : T.column(x?.letter ?? '')), nm = k => nameOf(C[k].name);
  const title = m => (m.how === 'rows' ? T.rows : m.how === 'ratio' ? T.margin : m.how === 'mean' ? T.mean(nm(m.col)) : m.how === 'kinds' ? T.kinds(nm(m.col)) : m.how === 'last' ? T.last(nm(m.col)) : nm(m.col));
  const M = p.measures.map(m => ({ ...m, title: title(m), adds: ['sum', 'rows', 'last'].includes(m.how), zero: ['sum', 'rows', 'kinds'].includes(m.how), part: m.unit === '%' || m.points, whole: m.whole || m.how === 'rows' || m.how === 'kinds' })), byId = Object.fromEntries(M.map(m => [m.id, m]));

  /* Numbers */
  const pct = (x, d) => { const v = x * 100, k = d ?? (Math.abs(v) < 9.95 ? 1 : 0), a = Math.abs(v).toFixed(k); return iso((v < 0 && +a ? '−' : '') + a + '%'); };
  const unit = (body, m, v) => { const u = m.unit && m.unit !== '%' ? m.unit : '', minus = v < 0 && /[1-9]/.test(body) ? '−' : ''; return u && BEFORE.test(u) ? iso(minus + u + body) : iso(minus + body) + (u && !m.bare ? ` ${u}` : ''); };
  const small = (a, whole) => (a >= 1000 || (whole && (a % 1 === 0 || a >= 10)) ? G.format(a) : a >= 100 ? fixed(a, a % 1 >= 0.05 && a % 1 < 0.95 ? 1 : 0) : fixed(a, a % 1 ? 2 : 0));
  const short = (v, m = {}) => { if (v === null || Number.isNaN(v)) return '–'; if (m.unit === '%') return pct(v); if (m.points) return iso(fixed(v, 1).replace('-', '−') + '%'); const a = Math.abs(v); return unit(a >= 9.995e8 ? fixed(a / 1e9, 2) + 'B' : a >= 9.995e6 ? fixed(a / 1e6, 1) + 'M' : a >= 999500 ? fixed(a / 1e6, 2) + 'M' : a >= 99950 ? G.format(a / 1e3) + 'K' : a >= 9995 ? fixed(a / 1e3, 1) + 'K' : small(a, m.whole), m, v); };
  const full = (v, m = {}) => { if (v === null || Number.isNaN(v)) return '–'; if (m.unit === '%') return pct(v, 2); if (m.points) return iso(fixed(v, 2).replace('-', '−') + '%'); const a = Math.abs(v), r = +a.toFixed(4); return unit(a >= 1e15 ? a.toPrecision(6) : r.toLocaleString('en-GB', { minimumFractionDigits: Number.isInteger(r) ? 0 : 2, maximumFractionDigits: a >= 100 ? 2 : 4 }), m, v); };
  const int = v => G.format(v), bare = (v, m) => short(v, { ...m, bare: true });

  /* Dates. A slot is one bar on the timeline: a day, a week, a month, a quarter or a year. */
  const D = p.date >= 0 ? C[p.date] : null, noYear = !!D?.noYear, W0 = T.weekStart;
  const civil = d => { const x = new Date(d * 864e5); return [x.getUTCFullYear(), x.getUTCMonth(), x.getUTCDate()]; }, utc = (y, m, d) => Date.UTC(y, m, d) / 864e5;
  function date(d) { const [y, m, k] = civil(d); return `${k} ${T.months[m]}${noYear ? '' : ` ${y}`}`; }
  const slot = { day: d => d, week: d => Math.floor((d + W0) / 7), month: d => { const [y, m] = civil(d); return y * 12 + m; }, quarter: d => Math.floor(slot.month(d) / 3), year: d => civil(d)[0] };
  const begin = { day: k => k, week: k => k * 7 - W0, month: k => utc(Math.floor(k / 12), k % 12, 1), quarter: k => begin.month(k * 3), year: k => utc(k, 0, 1) };
  const slotName = (step, k, brief) => (step === 'day' ? date(k) : step === 'week' ? T.weekOf(date(begin.week(k))) : step === 'month' ? `${(brief ? T.months : T.full)[k % 12]}${noYear ? '' : ` ${Math.floor(k / 12)}`}` : step === 'quarter' ? T.q((k % 4) + 1, noYear ? null : Math.floor(k / 4)) : String(k));
  /** The name of a bar for a screen reader: it holds the words written under the bar in the same order. */
  const tag = (step, k) => (step === 'month' ? (ar ? `${noYear ? T.names.month + ' ' : ''}${(k % 12) + 1}` : T.months[k % 12]) + (noYear ? '' : `${ar ? '/' : ' '}${Math.floor(k / 12)}`) : step === 'quarter' && ar ? `${T.names.quarter} ${(k % 4) + 1}${noYear ? '' : `، ${Math.floor(k / 4)}`}` : slotName(step, k));
  /** A period in words. b is the first day after it. */
  const span = (a, b) => { for (const s of ['year', 'quarter', 'month', 'week', 'day']) { if (s === 'year' && noYear) continue; const k = slot[s](a); if (begin[s](k) === a && begin[s](k + 1) === b) return slotName(s, k); } const m = slot.month(a), z = slot.month(b - 1); return begin.month(m) === a && begin.month(z + 1) === b ? T.span(slotName('month', m, 1), slotName('month', z, 1)) : T.span(date(a), date(b - 1)); };
  let day = null, lo = Infinity, hi = -Infinity;
  if (D) { const odd = new Set(p.asks.find(a => a.k === 'odddate')?.at); day = new Int32Array(n).fill(-1e9); for (let i = 0; i < n; i++) if (!Number.isNaN(D.data[i]) && !odd.has(i)) { const d = (day[i] = Math.floor(D.data[i] + 1e-9)); if (d < lo) lo = d; if (d > hi) hi = d; } }
  const steps = D && hi > lo ? STEPS.slice(STEPS.indexOf(D.size ?? 'day')).filter(s => { if (noYear && s === 'year') return false; const k = slot[s](hi) - slot[s](lo) + 1; return k >= 2 && k <= 130; }) : [];
  const usual = steps.find(s => slot[s](hi) - slot[s](lo) + 1 <= MOST[s]) ?? steps.at(-1) ?? null, timed = !!usual;
  const line = {}, slots = s => (line[s] ??= (() => { const k0 = slot[s](lo), size = slot[s](hi) - k0 + 1, of = new Int32Array(hi - lo + 1), g = new Int32Array(n); for (let d = lo; d <= hi; d++) of[d - lo] = slot[s](d) - k0; for (let i = 0; i < n; i++) g[i] = day[i] < lo ? -1 : of[day[i] - lo]; const edge = s === 'day' ? 0 : 1 + 0.1 * (begin[s](1) - begin[s](0)), end = D.size ? begin[D.size](slot[D.size](hi) + 1) - 1 : hi, start = D.size ? begin[D.size](slot[D.size](lo)) : lo; return { g, k0, size, first: start - begin[s](k0) > edge ? 1 : 0, last: begin[s](k0 + size) - 1 - end > edge ? size - 2 : size - 1 }; })());

  /* Categories. An empty cell is a category of its own. */
  const cats = {}, cat = k => (cats[k] ??= (() => { const c = C[k], codes = c.codes ?? c.asCodes, K = (c.list ?? c.values).length; let g = codes, none = false; for (const x of codes) if (x < 0) { none = true; break; } if (none) g = Int32Array.from(codes, x => (x < 0 ? K : x)); return { g, size: none ? K + 1 : K, K }; })());
  const label = (k, x) => (x === cat(k).K ? T.blank : C[k].list ? C[k].list[x] : C[k].whole && !C[k].unit ? String(C[k].values[x]) : full(C[k].values[x], { unit: C[k].unit }));

  /* Rows that pass the filters. A chart ignores the filter on its own category, so the other bars stay visible. */
  let key = '', miss, which, memo = new Map();
  const skipped = s => { const out = new Set(); for (const i of s.skip) for (const r of notes[i].at) out.add(r); return out; };
  function use(s) {
    const k = JSON.stringify([s.f, s.skip, s.only]); if (k === key) return;
    key = k; memo = new Map(); miss = new Uint8Array(n); which = new Int16Array(n).fill(-1);
    for (const r of skipped(s)) miss[r] = 9;
    if (s.only !== null) { const own = new Set(notes[s.only].at); for (let i = 0; i < n; i++) if (!own.has(i)) miss[i] = 9; }
    for (const [d, list] of Object.entries(s.f)) { const { g, size } = cat(+d), has = new Uint8Array(size); for (const x of list) has[x] = 1; for (let i = 0; i < n; i++) if (!has[g[i]]) { miss[i]++; which[i] = +d; } }
  }
  const keepOnce = f => { let v; return () => (v ??= f()); }, keep = (k, f) => { let v = memo.get(k); if (v === undefined) memo.set(k, (v = f())); return v; };
  const rows = (dim, a, b) => keep(`r${dim}|${a}|${b}`, () => { const out = new Int32Array(n); let k = 0; for (let i = 0; i < n; i++) if ((miss[i] === 0 || (miss[i] === 1 && which[i] === dim)) && (a === null || (day[i] >= a && day[i] < b))) out[k++] = i; return out.subarray(0, k); });

  /** One measure over some rows, for each group in g. NaN where there is nothing to show. */
  function agg(m, idx, g, size, per) {
    const v = new Float64Array(size), k = new Float64Array(size);
    if (m.how === 'rows') { for (const i of idx) { const x = g ? g[i] : 0; if (x >= 0) { v[x]++; k[x]++; } } }
    else if (m.how === 'kinds') { const c = C[m.col].codes, K = C[m.col].list.length, seen = size * K <= 4e7 ? new Uint8Array(size * K) : new Set(), has = seen instanceof Set ? x => seen.has(x) || !seen.add(x) : x => seen[x] || !(seen[x] = 1); for (const i of idx) { const x = g ? g[i] : 0; if (x < 0 || c[i] < 0) continue; k[x]++; if (!has(x * K + c[i])) v[x]++; } }
    else if (m.how === 'ratio') { const a = C[m.top].data, b = C[m.low].data, w = new Float64Array(size); for (const i of idx) { const x = g ? g[i] : 0; if (x < 0) continue; if (!Number.isNaN(a[i])) v[x] += a[i]; if (!Number.isNaN(b[i])) { w[x] += b[i]; k[x]++; } } for (let x = 0; x < size; x++) if (w[x] > 0) v[x] /= w[x]; else k[x] = 0; }
    else {
      const d = C[m.col].data;
      if (m.how === 'last') { const top = new Float64Array(per ? size : 1).fill(-1e9); for (const i of idx) if (!Number.isNaN(d[i])) { const x = per ? g[i] : 0; if (x >= 0 && day[i] > top[x]) top[x] = day[i]; } for (const i of idx) { const x = g ? g[i] : 0; if (x < 0 || Number.isNaN(d[i]) || day[i] !== top[per ? x : 0]) continue; v[x] += d[i]; k[x]++; } }
      else for (const i of idx) { const x = g ? g[i] : 0; if (x >= 0 && !Number.isNaN(d[i])) { v[x] += d[i]; k[x]++; } }
      if (m.how === 'mean') for (let x = 0; x < size; x++) if (k[x]) v[x] /= k[x];
    }
    for (let x = 0; x < size; x++) if (!k[x]) v[x] = NaN;
    return v;
  }
  /** The date a latest value belongs to. */
  const lastDay = (m, idx) => { let top = -1e9; for (const i of idx) if (day[i] > top && !Number.isNaN(C[m.col].data[i])) top = day[i]; return D.size && D.size !== 'day' ? slotName(D.size, slot[D.size](top)) : date(top); };
  const total = (m, a, b) => keep(`t${m.id}|${a}|${b}`, () => { const v = agg(m, rows(null, a, b), null, 1)[0]; return Number.isNaN(v) && m.zero ? 0 : v; });
  const parts = (m, d, a, b) => keep(`d${m.id}|${d}|${a}|${b}`, () => agg(m, rows(d, a, b), cat(d).g, cat(d).size));
  const series = (m, step) => keep(`s${m.id}|${step}`, () => { const { g, size } = slots(step), v = agg(m, rows(null, null, null), g, size, true); return m.zero ? v.map(x => (Number.isNaN(x) ? 0 : x)) : v; });

  /* Periods to compare */
  const stepOf = s => (steps.includes(s.step) ? s.step : usual);
  const yearBack = d => { const [y, m, k] = civil(d); return utc(y - 1, m, k); };
  /** The same months a year before when the file has them, otherwise the period just before. */
  const earlier = (s, a, b) => {
    if (a === null || !timed) return null;
    const st = stepOf(s), first = begin[st](slots(st).k0 + slots(st).first), [, , k] = civil(a);
    if (k === 1 && civil(b)[2] === 1 && !noYear && yearBack(a) >= Math.min(first, begin.month(slot.month(lo) + (civil(lo)[2] > 4 ? 1 : 0)))) return { a: yearBack(a), b: yearBack(b), year: true };
    const len = slot[st](b - 1) - slot[st](a) + 1, k0 = slot[st](a) - len; return begin[st](k0) >= first ? { a: begin[st](k0), b: begin[st](slot[st](a)) } : null;
  };
  /** What to compare while every date is shown: the last 12 full months with the 12 before, or the last full slot with the one before. */
  const lately = s => {
    if (!timed) return null;
    const pick = (st, len) => { const x = slots(st), z = x.k0 + x.last + 1; return x.last - x.first + 1 >= 2 * len ? { a: begin[st](z - len), b: begin[st](z), was: { a: begin[st](z - 2 * len), b: begin[st](z - len) }, len, st } : null; };
    if (noYear) return pick(stepOf(s), 1);
    return (steps.includes('month') && pick('month', 12)) || (steps.includes('quarter') && !steps.includes('month') && pick('quarter', 4)) || pick(stepOf(s), 1);
  };
  const pair = s => { if (s.from !== null) { const w = earlier(s, s.from, s.to); return w && { a: s.from, b: s.to, was: w, len: 1 }; } return lately(s); };
  const pairName = q => (q.len > 1 ? [T.lastN(q.len, q.st), T.beforeN(q.len)] : [span(q.a, q.b), span(q.was.a, q.was.b)]);

  /* Small pieces */
  const times = q => `×${q < 99.95 ? q.toFixed(1) : q < 9999.5 ? G.format(q) : short(q)}`;
  const change = (a, b, m) => {
    if (b === null || Number.isNaN(a) || Number.isNaN(b)) return '';
    const d = a === b ? 0 : m.part ? (a - b) * (m.unit === '%' ? 100 : 1) : b > 0 ? (a / b - 1) * 100 : null; if (d === null) return '';
    const flat = Math.abs(d) < 0.05, x = m.part ? `${Math.abs(d).toFixed(1)} ${T.points}` : d > 999 ? times(a / b) : `${Math.abs(d).toFixed(Math.abs(d) < 9.95 ? 1 : 0)}%`;
    return `<span class="ch ${flat ? '' : (m.bad ? d < 0 : d > 0) ? 'up' : 'dn'}">${flat ? T.same : ar && m.part ? `${x} ${d > 0 ? '▲' : '▼'}` : bdi(`${d > 0 ? '▲' : '▼'} ${x}`)}</span>`;
  };
  const inside = s => { const x = slots(stepOf(s)), st = stepOf(s); return s.from === null ? [0, x.size - 1] : [Math.max(0, slot[st](s.from) - x.k0), Math.min(x.size - 1, slot[st](s.to - 1) - x.k0)]; };
  /** The bars of the chosen period that are complete. A month that the file or the period covers only in part is never "the highest". */
  const wholes = (s, m, st = stepOf(s)) => { const x = slots(st), v = series(m, st), [a, b] = inside(s), l = []; for (let i = Math.max(a, x.first); i <= Math.min(b, x.last); i++) if (!Number.isNaN(v[i]) && (s.from === null || (begin[st](x.k0 + i) >= s.from && begin[st](x.k0 + i + 1) <= s.to))) l.push(i); return l; };
  const ticks = (low, top, want = 4) => { const rough = (top - low) / want, mag = 10 ** Math.floor(Math.log10(rough || 1)), st = [1, 2, 2.5, 5, 10].map(x => x * mag).find(x => x >= rough * 0.999) ?? 1, out = []; for (let x = Math.ceil(low / st - 1e-9) * st; x <= top * (1 + 1e-9) + 1e-12; x += st) out.push(Math.abs(x) < st * 1e-6 ? 0 : x); return out; };
  const axis = (v, m) => { if (m.unit === '%') return `${+(v * 100).toFixed(1)}%`.replace('-', '−'); if (m.points) return `${+v.toFixed(1)}%`.replace('-', '−'); const a = Math.abs(v), b = a >= 1e9 ? +(a / 1e9).toFixed(2) + 'B' : a >= 1e6 ? +(a / 1e6).toFixed(2) + 'M' : a >= 1e4 ? +(a / 1e3).toFixed(1) + 'K' : a >= 1e3 ? G.format(a) : String(+a.toPrecision(3)); return (v < 0 ? '−' : '') + (m.unit && BEFORE.test(m.unit) ? m.unit : '') + b; };
  const pick = (k, name, first, list, v) => `<label>${name}<select autocomplete="off" data-set="${k}" data-v="${v ?? ''}">${first === null ? '' : `<option value="">${first}</option>`}${list.map(([x, y]) => `<option value="${x}"${String(x) === String(v) ? ' selected' : ''}>${esc(y)}</option>`).join('')}</select></label>`;
  const choose = (k, name, list, v, cls = '') => (list.length > 1 ? `<label class="pk${cls}"><span class="vh">${name}</span><select autocomplete="off" data-set="${k}" data-v="${v}">${list.map((y, x) => `<option value="${x}"${x === v ? ' selected' : ''}>${esc(y)}</option>`).join('')}</select></label>` : '');
  const card = (cls, head, sub, body, tool = '', named = false) => `<figure class="card ${cls}"><figcaption><div class="cap"><h3${named ? ' class="vh"' : ''}>${head}</h3>${tool}</div>${sub ? `<p>${sub}</p>` : ''}</figcaption>${body}</figure>`, empty = `<p class="empty">${T.nothing}</p>`;

  /* The bar at the top, filters and chips */
  const chosen = s => Object.keys(s.f).map(Number), looks = [], active = s => chosen(s).length + s.skip.length + (s.only === null ? 0 : 1);
  const period = s => (s.from === null ? (timed || (D && hi >= lo) ? T.span(D.size ? slotName(D.size === 'day' ? 'day' : D.size, slot[D.size](lo), 1) : date(lo), D.size ? slotName(D.size === 'day' ? 'day' : D.size, slot[D.size](hi), 1) : date(hi)) : '') : span(s.from, s.to));
  const top = s => `<header class="bi-top"><div class="bi-name"><h2>${auto(name)}</h2><span>${T.nRows(int(n))}${D && hi >= lo ? `${comma}${lo === hi ? date(lo) : period({ ...s, from: null })}` : ''}</span></div>
<nav class="bi-tabs"${say(T.tabs.overview).replace(/ title.*/, '')}>${['overview', 'rows', 'file'].map(v => button(`view:${v}`, `${T.tabs[v]}${v === 'file' && looks.length ? ` <i>${looks.length}</i>` : ''}`, s.view === v ? ' aria-current="true"' : '')).join('')}</nav>
<div class="bi-act">${opt.fixed ? '' : button('set', icon('set'), `${say(T.set)} aria-expanded="${s.set}"`) + button('save', icon('save'), say(T.save))}${button('full', icon(s.wide ? 'less' : 'full'), say(s.wide ? T.full_off : T.full_on))}</div></header>`;
  const periods = () => { if (!timed) return []; const out = [], m0 = slot.month(lo), z = slots(steps.includes('month') ? 'month' : usual), y0 = civil(lo)[0], y1 = civil(hi)[0]; if (steps.includes('month')) { const e = z.k0 + z.last + 1; if (e - m0 > 13) out.push([begin.month(e - 12), begin.month(e), T.last12]); if (e - m0 > 4) out.push([begin.month(e - 3), begin.month(e), T.last3]); } if (y1 > y0 && y1 - y0 < 40 && !noYear) for (let y = y1; y >= y0; y--) out.push([utc(y, 0, 1), utc(y + 1, 0, 1), String(y)]); return out.map(([a, b, x]) => [`${a}:${b}`, x]); };
  const options = d => keep(`o${d}`, () => { const { g, size } = cat(d), k = new Float64Array(size); for (const x of g) k[x]++; let l = Array.from({ length: size }, (_, x) => x).filter(x => k[x]); if (l.length > 1000) l = l.sort((a, b) => k[b] - k[a]).slice(0, 1000); return l.map(x => [x, label(d, x)]).sort((a, b) => (C[d].values ? a[0] - b[0] : a[1].localeCompare(b[1], lang, { numeric: true }))); });
  const filters = s => {
    const now = s.from === null ? '' : `${s.from}:${s.to}`, list = periods(); if (now && !list.some(x => x[0] === now)) list.unshift([now, span(s.from, s.to)]);
    const one = d => { const v = s.f[d], l = options(d); return pick(`f${d}`, esc(nm(d)), T.any, v?.length > 1 ? [['many', v.map(x => label(d, x)).join(comma)], ...l] : v && !l.some(x => x[0] === v[0]) ? [[v[0], label(d, v[0])], ...l] : l, v ? (v.length > 1 ? 'many' : v[0]) : ''); }, first = p.dims.slice(0, timed ? 4 : 5), rest = p.dims.slice(first.length, 12), used = rest.filter(d => s.f[d]).length;
    if (!timed && !p.dims.length) return '';
    return `<div class="bi-f">${timed ? pick('period', T.period, T.all, list, now) : ''}${first.map(one).join('')}${rest.length ? button('more', `${T.more}${used ? ` <i>${used}</i>` : ''}`, ` class="mo-b" aria-expanded="${s.more}"`) : ''}</div>${rest.length ? `<div class="bi-f more"${s.more ? '' : ' hidden'}>${rest.map(one).join('')}</div>` : ''}`;
  };
  const chips = s => { const l = [...(s.from === null ? [] : [['period', span(s.from, s.to)]]), ...chosen(s).flatMap(d => s.f[d].map(x => [`f${d}:${x}`, `${nm(d)}: ${label(d, x)}`])), ...s.skip.map(i => [`skip:${i}`, T.without(int(notes[i].at.length))]), ...(s.only === null ? [] : [['only', T.only(int(notes[s.only].at.length))]])]; return `<div class="bi-chips"${l.length ? '' : ' hidden'}>${l.map(([k, x]) => button(`clear:${k}`, `${auto(x)} ${icon('x')}`, ` title="${T.remove}"`)).join('')}${l.length > 1 ? button('reset', T.reset, ' class="plain"') : ''}</div>`; };

  /* The small charts of the cards. Every number gets a question of its own and keeps it whatever the filters say: when was it highest, which group leads,
     which weekday, which hour, how do its values spread. The mark in full colour is the one the sentence under it names. */
  const weekly = timed && !D.size && hi - lo >= 27, onWeek = weekly ? Int32Array.from(day, x => (x < lo ? -1 : (x + W0) % 7)) : null, sample = Int32Array.from({ length: Math.ceil(n / Math.ceil(n / 1e5)) }, (_, i) => i * Math.ceil(n / 1e5)), COUNT = { id: 'rows', how: 'rows', adds: true, zero: true };
  /** The bars of a histogram, from all rows of the file: they stay where they are when a filter changes. */
  const frames = {}, frame = c => (frames[c] ??= (() => {
    const o = C[c].data.filter(z => !Number.isNaN(z)).sort(), q = f => o[Math.min(o.length - 1, Math.floor(f * o.length))]; let a = q(0.02), b = q(0.98); if (a === b || (C[c].whole && o[o.length - 1] - o[0] < 12)) [a, b] = [o[0], o[o.length - 1]]; if (o.length < 20 || a === b) return null;
    const w = C[c].whole && b - a < 12 ? 1 : wide(C[c], b - a), one = !!C[c].whole && w === 1, k0 = Math.floor(a / w + 1e-9); return { w, one, k0, size: Math.max(1, (one ? Math.floor(b + 1e-9) + 1 : Math.ceil(b / w - 1e-9)) - k0), lo: o[0], hi: o[o.length - 1], m: { unit: C[c].unit, points: C[c].points, whole: C[c].whole } };
  })());
  const yesNo = c => { const seen = new Set(); for (const z of C[c].data) if (!Number.isNaN(z) && seen.add(z).size > 2) return false; return true; };
  const ASK = keepOnce(() => {
    // Which question suits a number is decided once, on all rows or, in a very long file, on every so many of them
    const used = new Set(), whole = (m, g, size) => [...agg(m, sample, g, size)].filter(x => !Number.isNaN(x)).sort((a, b) => b - a), few = M.length < 4;
    // The cards for the highest and the lowest group, or for the latest, highest and lowest month, have asked that already
    const taken = few && !timed ? p.dims.find(d => cat(d).size > 2) : undefined, sums = m => m.how === 'sum' || m.how === 'rows';
    /** 2: this category has a clear first group, 1: it has none, 0: it is of no use for this number. */
    const tells = (m, d) => { if (d === m.col || cat(d).size < 2) return 0; const v = whole(m, cat(d).g, cat(d).size), all = v.reduce((a, x) => a + x, 0); return v.length < 2 ? 0 : v[0] === v[1] || (m.adds && all > 0 && v[0] / all < 0.01) ? 1 : 2; };
    const differ = v => v.length > 1 && v.at(-1) >= 0 && v[0] >= 1.1 * v.at(-1);
    const first = (m, k) => {
      if (k === 'top') { const d = p.dims.find(d => d !== taken && !used.has(`top${d}`) && tells(m, d) === 2); return d === undefined ? null : { k, d }; }
      if (k === 'spread') return m.col !== undefined && (m.how === 'mean' || m.how === 'sum') && !yesNo(m.col) && frame(m.col) ? { k } : null;
      if (k === 'days') return weekly && sums(m) && differ(whole(m, onWeek, 7)) ? { k } : null;
      if (k === 'hours') return p.clock && sums(m) ? { k } : null;
      return timed && differ(whole(m, slots(usual).g, slots(usual).size)) ? { k } : null;
    };
    const wish = { rows: ['hours', 'days', 'top', 'when'], sum: ['top', 'days', 'hours', 'spread', 'when'], mean: ['spread', 'top', 'when'], ratio: ['top', 'when'], kinds: ['top', 'when'], last: ['when', 'top'] };
    return M.map((m, j) => {
      const list = j ? wish[m.how] : !few && timed ? ['when', ...wish[m.how]] : few && !timed ? ['spread', 'top'] : ['top', 'days', 'spread', 'when'], pick = l => { for (const k of l) { const x = first(m, k); if (x) return x; } return null; };
      const any = () => { const l = p.dims.map(d => [d, tells(m, d)]).filter(x => x[1]); return l.length ? { k: 'top', d: (l.find(x => x[1] === 2) ?? l[0])[0] } : timed ? { k: 'when' } : null; };
      const x = pick(list.filter(k => !used.has(k))) ?? pick(list.filter(k => k === 'top' && used.has(k))) ?? pick(list.filter(k => k !== 'top' && used.has(k))) ?? any(); if (x) used.add(x.k).add(x.k + (x.d ?? '')); return x;
    });
  });
  /** Sums and averages of the same numbers can differ in their last bit. */
  const equal = (a, b) => Math.abs(a - b) <= 1e-9 * Math.max(Math.abs(a), Math.abs(b));
  /** What the small chart of a card shows, as numbers. */
  const tiny = (s, j) => {
    const m = M[j], { k, d } = ASK()[j] ?? {}, count = () => total(COUNT, s.from, s.to);
    if (k === 'when') {
      const st = stepOf(s), v = [...series(m, st)], [a, b] = inside(s), some = wholes(s, m), all = wholes({ ...s, from: null }, m), top = Math.max(...some.map(i => v[i]));
      return { k, st, v, a, b, some, hot: some.length > 1 && some.some(i => v[i]) ? some.filter(i => equal(v[i], top)) : [], avg: m.adds || m.how === 'kinds' ? all.reduce((q, i) => q + v[i], 0) / all.length : total(m, null, null) };
    }
    if (k === 'top') { const own = parts(m, d, s.from, s.to); return { k, d, l: ranked(s, m, d).filter(r => !Number.isNaN(own[r[0]])) }; }
    if (k === 'days' || k === 'hours') return { k, n: count(), v: [...keep(`${k}${m.id}|${s.from}|${s.to}`, () => agg(m, rows(null, s.from, s.to), k === 'days' ? onWeek : p.clock, k === 'days' ? 7 : 24))].map(x => x || 0) };
    if (k === 'spread') return keep(`f${m.col}|${s.from}|${s.to}`, () => {
      const f = frame(m.col), l = []; for (const i of rows(null, s.from, s.to)) if (!Number.isNaN(C[m.col].data[i])) l.push(C[m.col].data[i]); const o = Float64Array.from(l).sort(), bins = new Float64Array(f.size); for (const z of o) bins[Math.max(0, Math.min(f.size - 1, Math.floor(z / f.w + 1e-9) - f.k0))]++;
      const top = Math.max(...bins), often = f.one && f.size <= 12 && f.lo >= f.k0 && f.hi < f.k0 + f.size && bins.filter(q => q === top).length === 1; return { k, ...f, bins, n: o.length, often, mid: o.length ? (o[(o.length - 1) >> 1] + o[o.length >> 1]) / 2 : NaN };
    });
    return null;
  };
  const plain = x => x.replace(/\.$/, ''), edge = (st, k) => { const w = st === 'week' ? date(begin.week(k)) : slotName(st, k, 1), y = /^(.*?)،? (\d{4})$/.exec(w); return y ? `${y[1]}<i> ${y[2]}</i>` : w; }, ends = (a, b) => `<div class="k-x"><span>${a}</span> <span>${b}</span></div>`;
  /** A share in words, also when it is almost nothing or almost everything. */
  const portion = (x, w = bdi) => (x > 0 && x < 0.0005 ? T.lessThan(w(pct(0.001))) : x < 1 - 1e-9 && x >= 0.9995 ? T.moreThan(w(pct(0.999, 1))) : w(x < 1 - 1e-9 && x >= 0.995 ? pct(x, 1) : pct(x)));
  /** One value next to the average: "86% above the average month". */
  const against = (v, avg, m, st) => {
    const d = m.part ? (v - avg) * (m.unit === '%' ? 100 : 1) : avg > 0 ? (v / avg - 1) * 100 : NaN, a = Math.abs(d), w = m.adds || m.how === 'kinds' ? st : ''; if (Number.isNaN(d)) return ''; if (!m.part && v <= 0) return v < 0 ? T.minus : w ? T.nil(w) : '';
    return a < 0.05 ? T.usual(w) : !m.part && d >= 200 ? T.timesAvg(bdi(v / avg < 9.95 ? (v / avg).toFixed(1) : G.format(v / avg)), w) : (d > 0 ? T.above : T.below)(bdi(m.part ? `${a.toFixed(1)} ${T.points}` : `${a.toFixed(a < 9.95 ? 1 : 0)}%`), w);
  };
  /** Bars from one line, also when some are below zero. `mark` holds a second value for each bar, drawn as a line across it. */
  const bars = (v, cls, each, mark = []) => {
    const ok = [...v, ...mark].filter(q => !Number.isNaN(q)), top = Math.max(0, ...ok), low = Math.min(0, ...ok), h = q => (Math.abs(q) / (top - low || 1)) * 100, z = h(low);
    const bar = q => (q ? `<i${q < 0 ? ' class="m"' : ''} style="height:${h(q) < 99.95 ? `max(2px,${h(q).toFixed(1)}%)` : '100%'}${low < 0 ? `;bottom:${(q < 0 ? z - h(q) : z).toFixed(1)}%` : ''}"></i>` : '<i style="height:0"></i>'), line = q => (q === undefined || Number.isNaN(q) ? '' : `<u style="bottom:${(q < 0 ? z - h(q) : z + h(q)).toFixed(1)}%"></u>`);
    return `<div class="k-b ${cls}${low < 0 ? ' ng' : ''}${v.length > 26 ? ' thin' : ''}"${low < 0 ? ` style="--z:${z.toFixed(1)}%"` : ''}>${v.map((q, i) => each(i, bar(q) + line(mark[i]))).join('')}</div>`;
  };
  /** What to say when there is nothing to draw: no rows, no time in them, or only zeros. */
  const why = (s, m, hours) => (hours && m.how === 'rows' && total(COUNT, s.from, s.to) ? T.noHour : Number.isNaN(agg(m, rows(null, s.from, s.to), null, 1)[0]) ? T.nothing : T.zeros);
  const DRAW = {
    when: (x, m, j, s) => {
      const { k0, first, last, size } = slots(x.st), name = i => slotName(x.st, k0 + i), says = v => bdi(esc(short(v, m))), one = x.some.length === 1 ? x.some[0] : -1;
      return [bars(x.v, 'wn', (i, body) => `<button type="button" tabindex="-1" data-do="slot:${i}" data-tip="w${j}-${i}" aria-label="${esc(`${name(i)}: ${short(x.v[i], m)}`)}" class="${i >= x.a && i <= x.b ? 'in' : ''}${x.hot.length < x.some.length && x.hot.includes(i) ? ' hot' : ''}${i < first || i > last ? ' part' : ''}">${body}</button>`) + ends(edge(x.st, k0), edge(x.st, k0 + size - 1)),
        one >= 0 ? (x.v[one] ? against(x.v[one], x.avg, m, x.st) || `${name(one)}: ${says(x.v[one])}` : why(s, m)) : !x.hot.length ? (x.a === x.b && x.v[x.a] ? cap(`${name(x.a)}: ${T.part}`) : why(s, m)) : x.hot.length === 1 ? T.high(name(x.hot[0]), says(x.v[x.hot[0]])) : x.hot.length === x.some.length ? T.sameIn(x.some.length, x.st, says(x.v[x.hot[0]])) : T.highIn(x.hot.length, x.some.length, x.st, says(x.v[x.hot[0]]))];
    },
    top: (x, m, j, s) => {
      const on = s.f[x.d] ?? [], l = x.l.slice(0, 3), all = x.l.reduce((a, r) => a + r[1], 0), hi = Math.max(1e-12, ...l.map(r => r[1])), who = r => auto(label(x.d, r[0])), says = v => bdi(esc(short(v, m))), part = m.adds && shares(x.l, all);
      const own = on.length ? x.l.filter(r => on.includes(r[0])) : x.l; if (own.length && !own.some(r => l.includes(r))) l[2] = own[0]; // the sentence is about the chosen groups when there are any
      const v = own.map(r => r[1]), level = v.filter(q => equal(q, v[0])).length, low = v.at(-1), odd = v.filter(q => equal(q, low)).length > 1 || v.length > 40;
      const say = !v.length ? '' : v.length === 1 && !(part && x.l.length > 1) ? `${who(own[0])}${comma}${says(v[0])}` : v.length > 1 && level === v.length ? T.allSame(says(v[0])) : level > 1 ? T.tied(level, says(v[0])) : part ? T.topOne(who(own[0]), portion(v[0] / all)) : odd ? T.highIs(who(own[0]), says(v[0])) : T.lowIs(who(own.at(-1)), says(low));
      return [`<div class="k-r" dir="${ar ? 'rtl' : 'ltr'}">${l.map(r => `<button type="button" tabindex="-1" data-do="f${x.d}:${r[0]}" data-tip="t${j}-${r[0]}" aria-pressed="${on.includes(r[0])}"><i style="width:${((Math.max(0, r[1]) / hi) * 100).toFixed(1)}%"></i><span dir="auto">${esc(label(x.d, r[0]))}</span> <b>${bdi(esc(bare(r[1], m)))}</b></button>`).join('')}</div>`, say ? T.inDim(auto(nm(x.d)), say) : m.how === 'last' && !Number.isNaN(total(m, s.from, s.to)) ? T.seen(lastDay(m, rows(null, s.from, s.to))) : T.nothing];
    },
    days: (x, m, j, s) => {
      const top = Math.max(...x.v), at = x.v.flatMap((q, i) => (equal(q, top) ? [i] : [])), W = T.weekFull, none = x.v.filter(q => !q).length === 1 && x.n > 99 ? W[x.v.indexOf(0)] : '';
      return [bars(x.v, 'wk', (i, body) => `<i data-tip="d${j}-${i}"${at.length < 3 && at.includes(i) && top > 0 ? ' class="hot"' : ''}>${body}</i>`) + `<div class="k-x wd">${T.day1.map(d => `<span>${d}</span>`).join('')}</div>`, !x.v.some(q => q) ? why(s, m) : at.length === 1 ? T.busy(W[at[0]], none) : at.length === 2 ? T.both(W[at[0]], W[at[1]]) : T.even];
    },
    hours: (x, m, j, s) => {
      const [a, b] = HOURS, top = Math.max(...x.v), at = x.v.flatMap((q, i) => (equal(q, top) ? [i] : [])), any = x.v.some(q => q);
      return [bars(x.v.slice(a, b + 1), 'wh', (i, body) => `<i data-tip="h${j}-${a + i}"${at.length === 1 && a + i === at[0] && any ? ' class="hot"' : ''}>${body}</i>`) + ends(`${a}:00`, `${b}:00`), !any ? why(s, m, true) : at.length === 1 ? T.rush(at[0]) : T.evenHour];
    },
    spread: (x, m, j) => {
      const top = Math.max(...x.bins), at = !x.n ? -1 : x.often ? x.bins.indexOf(top) : Math.max(0, Math.min(x.size - 1, Math.floor(x.mid / x.w + 1e-9) - x.k0)), f = q => esc(axis(+(q * x.w).toPrecision(12), x.m));
      return [bars([...x.bins], 'hs', (i, body) => `<i data-tip="p${j}-${i}"${i === at ? ' class="hot"' : ''}>${body}</i>`) + ends(f(x.k0), f(x.k0 + x.size - (x.one ? 1 : 0))), !x.n ? T.nothing : x.n < 4 ? T.nRows(int(x.n)) : x.often ? T.often(bdi(esc(short(x.k0 + at, x.m))), portion(top / x.n)) : T.halfLess(bdi(esc(short(x.mid, x.m))))];
    },
  };
  /** The hours that occur in the file, so that the bars stay where they are when a filter changes. */
  const HOURS = (() => { let a = 23, b = 0; for (const h of p.clock ?? []) if (h >= 0) { if (h < a) a = h; if (h > b) b = h; } return a > b ? [0, 23] : [a, b]; })();

  /* Overview */
  const cards = s => {
    const was = earlier(s, s.from, s.to);
    const more = M.length < 4 ? extras(s, byId[s.m]).slice(0, 4 - M.length) : [];
    return `<div class="bi-k n${M.length + more.length}">${M.map((m, j) => {
      const v = total(m, s.from, s.to), w = was ? total(m, was.a, was.b) : null, st = timed ? stepOf(s) : null, line = timed ? series(m, st) : null; let sub = '';
      if (was) sub = Number.isNaN(w) || Number.isNaN(v) ? '' : `${change(v, w, m)} <span>${T.was(bdi(esc(short(w, m))))}</span>`;
      else if (timed && s.from === null) { const x = slots(st), part = [...line.subarray(x.first, x.last + 1)].filter(q => !Number.isNaN(q)); sub = part.length > 1 ? `<span>${(m.adds && m.how !== 'last') || m.how === 'kinds' ? T.per[st](bdi(esc(short(part.reduce((a, b) => a + b, 0) / part.length, m)))) : T.range(bdi(esc(short(Math.min(...part), m))), bdi(esc(short(Math.max(...part), m))))}</span>` : ''; }
      else if (m.how === 'sum' && v) { const k = rows(null, s.from, s.to).reduce((q, i) => q + !Number.isNaN(C[m.col].data[i]), 0); if (k > 1) sub = `<span>${T.avg(bdi(esc(short(v / k, m))))}</span>`; }
      const x = tiny(s, j), [body, say] = x ? DRAW[x.k](x, m, j, s) : ['', T.nCols(C.filter(c => !c.made).length)];
      return `<div class="k${m.id === s.m ? ' on' : ''}">${button(`m:${m.id}`, esc(m.title), ` class="k-t" aria-pressed="${m.id === s.m}" title="${esc(T.show(m.title))}"`)}${button(`n:${m.id}`, bdi(esc(short(v, m))), ` class="k-n" aria-label="${esc(`${short(v, m)}. ${short(v, m) === full(v, m) ? '' : `${full(v, m)}. `}${T.see(m.title)}`)}"`)}<p>${sub}</p><div class="k-g" dir="ltr" data-do="m:${m.id}">${body}</div><p class="k-s">${plain(say)}</p></div>`;
    }).join('')}${more.map(x => `<div class="k ex">${button(x.act, x.head, ' class="k-t"')}<b class="k-n">${bdi(esc(short(x.v, x.m)))}</b><p>${x.sub}</p><div class="k-g"${x.ltr ? ' dir="ltr"' : ''} data-do="${x.act}">${x.body}</div><p class="k-s">${plain(x.say)}</p></div>`).join('')}</div>`;
  };
  /** With few numbers in the file there is room for more about the main one: the last 12 months next to the 12 before, the latest, highest and lowest month,
      or the first and the last group when there is no timeline. */
  const extras = (s, m) => {
    const says = v => bdi(esc(short(v, m))), tick = x => `<u></u>${x}`, size = (v, mark, top, key) => { const w = q => ((Math.max(0, q) / (top || 1)) * 100).toFixed(1); return `<div class="k-v"><i style="width:${w(v)}%"></i>${mark === null || !(mark >= 0) ? '' : `<u style="inset-inline-start:${w(mark)}%"></u>`}</div>${key ? `<div class="k-x"><span>${key}</span></div>` : ''}`; };
    if (!timed) {
      const d = p.dims.find(k => !s.f[k] && cat(k).size > 2), own = ASK()[M.indexOf(m)]; if (d === undefined || (own?.k === 'top' && own.d === d)) return []; const l = ranked(s, m, d); if (l.length < 3 || equal(l[0][1], l.at(-1)[1])) return [];
      const all = l.reduce((a, r) => a + r[1], 0), part = m.adds && shares(l, all), avg = part ? null : total(m, s.from, s.to);
      return [[T.most, l[0]], [T.least, l.at(-1)]].map(([h, r]) => ({ act: `f${d}:${r[0]}`, head: h, v: r[1], m, sub: auto(label(d, r[0])), body: size(r[1], avg, part ? all : l[0][1], part ? '' : tick(T.avg(says(avg)))), say: part ? cap(T.share(portion(r[1] / all))) : against(r[1], avg, m, '') }));
    }
    const st = stepOf(s), x = slots(st), v = series(m, st), l = wholes(s, m), out = [], q = recent(s, m);
    if (q) {
      const now = total(m, q.a, q.b), then = total(m, q.was.a, q.was.b);
      if (!Number.isNaN(now - then)) out.push({ act: `period:${q.a}:${q.b}`, head: cap(T.lastN(q.len, q.st)), v: now, m, sub: `${change(now, then, m)} <span>${T.was(says(then))}</span>`, ltr: true, say: T.yearOn(q.more.length, q.len, q.st), body: bars(q.now, 'yr', (i, body) => `<i data-tip="y${i}" class="in${q.more.includes(i) ? ' hot' : ''}">${body}</i>`, q.then) + ends(edge(q.st, q.k), edge(q.st, q.k + q.len - 1)) });
    }
    if (l.length < 4) return out;
    const top = l.reduce((i, j) => (v[j] > v[i] ? j : i)), low = l.reduce((i, j) => (v[j] < v[i] ? j : i)), z = l.at(-1), y = l.at(-2); if (equal(v[top], v[low])) return out;
    const avg = m.adds || m.how === 'kinds' ? l.reduce((q, i) => q + v[i], 0) / l.length : total(m, s.from, s.to), name = i => slotName(st, x.k0 + i), like = i => l.filter(j => equal(v[j], v[i])).length - 1, above = l.filter(i => v[i] > v[z] && !equal(v[i], v[z])).length;
    const one = (head, i, mark, key, say, sub = '') => ({ act: `slot:${i}`, head, v: v[i], m, sub: `${sub ? `${sub} ` : ''}<span>${cap(name(i))}</span>`, body: size(v[i], mark, v[top], tick(key)), say }), mean = T.avg(says(avg)), place = above ? (above === l.length - 1 ? T.worst(l.length, st) : T.higher(above, l.length, st)) : like(z) ? T.higher(0, l.length, st) : T.best(l.length, st), end = (i, or) => (like(i) ? T.also(like(i), st) : against(v[i], avg, m, st) || or);
    out.push(one(T.latest, z, v[y], `${cap(st === 'week' ? date(begin.week(x.k0 + y)) : name(y))}: ${says(v[y])}`, place, change(v[z], v[y], m)));
    if (top !== z) out.push(one(T.most, top, avg, mean, end(top, T.best(l.length, st)))); if (low !== z) out.push(one(T.least, low, avg, mean, end(low, T.worst(l.length, st))));
    return out;
  };
  /** The last 12 full months (or 4 quarters) and the same months a year before. */
  const recent = (s, m) => { const q = s.from === null ? lately(s) : null; if (!(q?.len > 1)) return null; const x = slots(q.st), v = series(m, q.st), k = slot[q.st](q.a), now = [...v.slice(k - x.k0, k - x.k0 + q.len)], then = [...v.slice(k - x.k0 - q.len, k - x.k0)]; return { ...q, k, now, then, more: now.flatMap((a, i) => (a > then[i] && !equal(a, then[i]) ? [i] : [])) }; };

  const chart = (s, m) => {
    const st = stepOf(s), x = slots(st), v = series(m, st), [a, b] = inside(s), was = s.from === null ? null : earlier(s, s.from, s.to), ok = [...v].filter(q => !Number.isNaN(q)), whole = wholes(s, m);
    const back = i => { if (!was || i < a || i > b) return NaN; const j = was.year ? slot[st](yearBack(begin[st](x.k0 + i))) - x.k0 : i - (b - a + 1); return j >= 0 ? v[j] : NaN; };
    const top = Math.max(0, ...ok) * 1.1 || (Math.min(...ok, 0) < 0 ? 0 : 1), low = Math.min(0, ...ok) * 1.12, h = q => (((q - low) / (top - low)) * 100).toFixed(2), some = ok.some(q => q !== 0), high = whole.length ? whole.reduce((i, j) => (v[j] > v[i] ? j : i)) : a, avg = whole.length > 2 ? (m.adds || m.how === 'kinds' ? whole.reduce((q, i) => q + v[i], 0) / whole.length : total(m, s.from, s.to)) : NaN, foot = feet(st, x.k0, x.size, i => civil(begin[st](x.k0 + i)), lang, noYear), name = i => slotName(st, x.k0 + i), partial = i => i < x.first || i > x.last;
    const tool = steps.length > 1 ? `<div class="seg" role="group">${steps.map(q => button(`step:${q}`, T.steps[q], ` aria-pressed="${q === st}"`)).join('')}</div>` : '';
    return card('c-time', T.by[st](esc(m.title)), `${some && whole.length > 1 ? T.high(name(high), bdi(esc(short(v[high], m)))) : some ? '' : T.nothing} <span class="bi-hint">${T.hint}</span>`, `<div class="cols tc${low < 0 ? ' neg' : ''}" dir="ltr" role="group" aria-label="${esc(T.by[st](m.title))}" style="--n:${x.size}"><div class="plot">${(some ? ticks(low / 1.12, top / 1.1) : []).map(q => `<i class="g${q === 0 ? ' z' : ''}" style="bottom:${h(q)}%"><b>${esc(axis(q, m))}</b></i>`).join('')}${Number.isNaN(avg) ? '' : `<i class="avg" style="bottom:${h(avg)}%"></i>`}</div>
${Array.from({ length: x.size }, (_, i) => { const q = v[i], z = back(i), inn = i >= a && i <= b, none = Number.isNaN(q), said = `${bare(q, m)} ${tag(st, x.k0 + i)}${m.unit && m.unit !== '%' && !none && !BEFORE.test(m.unit) ? `, ${m.unit}` : ''}${partial(i) ? `, ${T.part}` : ''}${Number.isNaN(z) ? '' : `. ${was.year ? T.keyYear : T.keyBefore}: ${short(z, m)}`}`; return `<button type="button" class="col${inn ? ' in' : ''}${partial(i) ? ' part' : ''}${s.focus === i ? ' now' : ''}${i === high && some && whole.length > 1 ? ' peak' : ''}" data-do="slot:${i}" data-tip="s${i}" tabindex="${i === (s.focus ?? a) ? 0 : -1}" aria-label="${esc(said)}" aria-pressed="${s.from !== null && a === i && b === i}"><span class="bar">${none ? '' : `<i style="bottom:${h(Math.min(0, q))}%;height:${(Math.abs(q) / (top - low) * 100).toFixed(2)}%"${q < 0 ? ' class="m"' : ''}></i>`}${none ? '' : `<b style="bottom:${h(Math.max(0, q))}%">${esc(bare(q, m))}</b>`}${Number.isNaN(z) ? '' : `<u style="bottom:${h(z)}%"></u>`}</span> ${foot(i)}</button>`; }).join('')}</div>
<div class="key">${s.from === null ? '' : `<span><i style="--c:var(--blue)"></i>${T.keyNow}</span><span><i class="off"></i>${T.keyOut}</span>`}${was ? `<span><i class="ln"></i>${was.year ? T.keyYear : T.keyBefore}</span>` : ''}${Number.isNaN(avg) ? '' : `<span><i class="da"></i>${T.avg(bdi(esc(short(avg, m))))}</span>`}${x.first || x.last < x.size - 1 ? `<span><i class="pt"></i>${T.keyPart}</span>` : ''}</div>`, tool);
  };

  const mini = (s, m) => {
    const st = stepOf(s), x = slots(st), v = series(m, st), [a, b] = inside(s), ok = [...v].filter(q => !Number.isNaN(q)); if (!ok.some(q => q)) return '';
    const top = Math.max(0, ...ok), low = Math.min(0, ...ok), h = q => ((q / (top - low || 1)) * 100).toFixed(1), z = ok.length ? +h(-low) : 0, i = v.reduce((q, y, k) => (k >= x.first && k <= x.last && !Number.isNaN(y) && (q < 0 || y > v[q]) ? k : q), -1);
    return card('c-mini', T.by[st](esc(m.title)), i < 0 ? '' : T.high(slotName(st, x.k0 + i), bdi(esc(short(v[i], m)))), `<div class="mb" dir="ltr">${[...v].map((q, k) => `<i data-tip="s${k}"${k >= a && k <= b ? ' class="in"' : ''}>${Number.isNaN(q) ? '' : `<u${q < 0 ? ' class="m"' : ''} style="bottom:${q < 0 ? (z + +h(q)).toFixed(1) : z}%;height:${h(Math.abs(q))}%"></u>`}</i>`).join('')}</div><div class="mx" dir="ltr"><span>${esc(slotName(st, x.k0, 1))}</span><span>${esc(slotName(st, x.k0 + x.size - 1, 1))}</span></div>`);
  };

  /** The groups of a category from high to low, with the earlier period next to them. */
  const ranked = (s, m, d) => { const was = earlier(s, s.from, s.to), v = parts(m, d, s.from, s.to), w = was ? parts(m, d, was.a, was.b) : null, l = []; for (let x = 0; x < v.length; x++) if (!Number.isNaN(v[x]) || s.f[d]?.includes(x)) l.push([x, Number.isNaN(v[x]) && m.zero ? 0 : v[x], w ? (Number.isNaN(w[x]) && m.zero ? 0 : w[x]) : null]); const at = q => (Number.isNaN(q) ? -Infinity : q); return l.sort((a, b) => (at(a[1]) === at(b[1]) ? a[0] - b[0] : at(b[1]) - at(a[1]))); };
  /** Parts of a whole can be shown as shares when nothing important is below zero. */
  const shares = (l, all) => all > 0 && l.reduce((a, r) => a - Math.min(0, r[1] || 0), 0) <= 0.01 * all;
  const halves = (l, all) => { let sum = 0, k = 0; for (const r of l) { sum += r[1] || 0; k++; if (sum >= all / 2) break; } return k; };
  const rank = (s, m, d, big) => {
    const l = ranked(s, m, d), up = !!s.flip[d], show = s.open[d] ?? (big ? 12 : 8), all = l.reduce((a, r) => a + (r[1] || 0), 0), part = m.adds && shares(l, all); let list = up ? [...l].reverse() : l; const more = Math.max(0, l.length - show), on = s.f[d] ?? [];
    list = list.slice(0, show); for (const x of on) if (!list.some(r => r[0] === x)) { const r = l.find(q => q[0] === x); if (r) list[list.length - 1] = r; }
    const top = Math.max(0, ...list.flatMap(r => [r[1] || 0, r[2] || 0])), low = Math.min(0, ...list.flatMap(r => [r[1] || 0, r[2] || 0])), w = q => ((q / (top - low || 1)) * 100).toFixed(1), z = w(-low), k = part ? halves(l, all) : 0;
    const sub = !l.length || Number.isNaN(l[0][1]) ? '' : part ? (k > 1 && l.length > 7 && k <= 0.4 * l.length ? T.half(k, int(l.length), esc(nm(d)), esc(m.title)) : T.topOne(auto(label(d, l[0][0])), bdi(pct(l[0][1] / all)))) : T.topMean(auto(label(d, l[0][0])), bdi(esc(short(l[0][1], m))));
    return card('c-rank', T.byDim(esc(m.title), esc(nm(d))), sub, l.length ? `<div class="rk">${list.map(r => button(`f${d}:${r[0]}`, `<span dir="auto">${esc(label(d, r[0]))}</span><i><u style="margin-inline-start:${r[1] < 0 ? w(r[1] - low) : z}%;width:${w(Math.abs(r[1] || 0))}%"${r[1] < 0 ? ' class="m"' : ''}></u>${r[2] ? `<s style="inset-inline-start:${w(r[2] - low)}%"></s>` : ''}</i><b>${bdi(esc(bare(r[1], m)))}</b>${r[2] === null ? `<span class="ch">${part && !Number.isNaN(r[1]) ? bdi(pct(r[1] / all)) : ''}</span>` : change(r[1], r[2], m) || `<span class="ch">${r[2] === 0 && r[1] > 0 ? T.isNew : ''}</span>`}`, ` data-tip="c${d}-${r[0]}" aria-pressed="${on.includes(r[0])}"${on.length && !on.includes(r[0]) ? ' class="dim"' : ''}`)).join('')}</div>${more ? button(`open:${d}`, T.moreBars(int(more)), ' class="tool more"') : ''}` : empty, l.length > 2 ? button(`flip:${d}`, icon('flip'), ` class="ib"${say(T.flip(!up))}`) : '');
  };

  const drift = (s, m) => {
    const q = pair(s), dims = p.dims.slice(0, 6), d = dims[s.change] ?? dims[0]; if (!q || d === undefined) return '';
    const [A, B] = pairName(q), now = total(m, q.a, q.b), then = total(m, q.was.a, q.was.b), v = parts(m, d, q.a, q.b), w = parts(m, d, q.was.a, q.was.b), l = [];
    for (let x = 0; x < v.length; x++) { if (!m.adds && m.how !== 'kinds' && (Number.isNaN(v[x]) || Number.isNaN(w[x]))) continue; const a = Number.isNaN(v[x]) ? 0 : v[x], b = Number.isNaN(w[x]) ? 0 : w[x]; if (a !== b) l.push([x, a - b, a, b]); }
    if (Number.isNaN(now - then)) l.length = 0; l.sort((a, b) => b[1] - a[1]); const list = l.length > 10 ? [...l.filter(r => r[1] > 0).slice(0, 5), ...l.filter(r => r[1] < 0).slice(-5)] : l; if (list.length && list[0][1] < 0) list.reverse(); const top = Math.max(1e-12, ...list.map(r => Math.abs(r[1]))), diff = now - then, tool = choose('change', T.changed, dims.map(nm), Math.min(s.change, dims.length - 1));
    return card('c-change', T.changed, Number.isNaN(diff) ? T.nothing : Math.abs(diff) < 1e-9 ? T.changeSame(A, B) : T.changeSay(esc(m.title), bdi(esc(m.part ? `${Math.abs(diff * (m.unit === '%' ? 100 : 1)).toFixed(1)} ${T.points}` : short(Math.abs(diff), m))), diff > 0, A, B), list.length ? `<div class="dv">${list.map(r => button(`f${d}:${r[0]}`, `<span dir="auto">${esc(label(d, r[0]))}</span><i class="${r[1] > 0 ? 'p' : 'n'}${m.bad ? ' bad' : ''}"><u style="width:${((Math.abs(r[1]) / top) * 50).toFixed(1)}%"></u></i><b>${bdi(esc((r[1] > 0 ? '+' : '') + (m.part ? `${(r[1] * (m.unit === '%' ? 100 : 1)).toFixed(1).replace('-', '−')}` : bare(r[1], m))))}</b>`, ` title="${esc(T.range(full(r[3], m), full(r[2], m)))}" aria-pressed="${!!s.f[d]?.includes(r[0])}"`)).join('')}</div>` : empty, tool);
  };

  /* A table of colours: weekday and hour, year and month, or two categories */
  const grids = (() => { const l = [], d = p.dims.filter(k => cat(k).size <= 400); if (p.clock) l.push(['hours']); if (d.length > 1) { l.push(['two', d[0], d[1]]); if (d.length > 2) l.push(['two', d[0], d[2]], ['two', d[1], d[2]]); } if (timed && !noYear && steps.includes('month') && slot.month(hi) - slot.month(lo) >= 17) l.push(['years']); if (timed && !D.size && hi - lo >= 27 && d.length) l.push(['days', d[0]]); return l; })();
  const gridName = g => (g[0] === 'hours' ? T.hours : g[0] === 'years' ? T.years : g[0] === 'days' ? T.grid(nm(g[1]), T.names.day) : T.grid(nm(g[1]), nm(g[2])));
  const grid = (s, m) => {
    const k = Math.min(s.grid, grids.length - 1), g = grids[k]; if (!g) return '';
    let R, K, idx = rows(null, s.from, s.to), key1, key2, acts = null, sizeR, sizeK;
    const best = (d, most) => { const l = ranked(s, m, d).filter(r => !s.f[d] || s.f[d].includes(r[0])).slice(0, most).map(r => r[0]); return C[d].values || C[d].months ? l.sort((a, b) => a - b) : l; };
    if (g[0] === 'hours') { sizeR = 7; sizeK = 24; key1 = i => (day[i] < lo ? -1 : (day[i] + W0) % 7); key2 = i => p.clock[i]; R = T.weekFull.map((x, i) => [i, x]); }
    else if (g[0] === 'years') { const y0 = civil(lo)[0], months = slots('month'); idx = rows(null, null, null); sizeR = civil(hi)[0] - y0 + 1; sizeK = 12; key1 = i => (months.g[i] < 0 ? -1 : Math.floor((months.g[i] + months.k0) / 12) - y0); key2 = i => (months.g[i] + months.k0) % 12; R = Array.from({ length: sizeR }, (_, i) => [i, String(y0 + i)]); K = T.months.map((x, i) => [i, ar ? String(i + 1) : x]); acts = (r, c) => `slotm:${(y0 + r) * 12 + c}`; }
    else if (g[0] === 'days') { const a = cat(g[1]); sizeR = a.size; sizeK = 7; key1 = i => a.g[i]; key2 = i => (day[i] < lo ? -1 : (day[i] + W0) % 7); R = best(g[1], 8).map(x => [x, label(g[1], x)]); K = T.week.map((x, i) => [i, x]); acts = r => `f${g[1]}:${r}`; }
    else { const a = cat(g[1]), b = cat(g[2]); sizeR = a.size; sizeK = b.size; key1 = i => a.g[i]; key2 = i => b.g[i]; R = best(g[1], 8).map(x => [x, label(g[1], x)]); K = best(g[2], ar ? 6 : 7).map(x => [x, label(g[2], x)]); acts = (r, c) => `two:${g[1]}:${r}:${g[2]}:${c}`; }
    const v = keep(`g${m.id}|${k}|${s.from}|${s.to}`, () => { const both = new Int32Array(n).fill(-1); for (const i of idx) { const a = key1(i), b = key2(i); if (a >= 0 && b >= 0) both[i] = a * sizeK + b; } return agg(m, idx, both, sizeR * sizeK); }), val = (r, c) => v[r * sizeK + c];
    if (g[0] === 'hours') { let a = 23, b = 0; for (let r = 0; r < 7; r++) for (let c = 0; c < 24; c++) if (!Number.isNaN(val(r, c))) { a = Math.min(a, c); b = Math.max(b, c); } K = Array.from({ length: Math.max(1, b - a + 1) }, (_, i) => [a + i, String(a + i)]); }
    let top = -Infinity, low = Infinity, at = null; for (const [r] of R) for (const [c] of K) { const q = val(r, c); if (!Number.isNaN(q)) { if (q > top) { top = q; at = [r, c]; } low = Math.min(low, q); } }
    const base = m.adds || m.how === 'kinds' ? Math.min(0, low) : low - (top - low) * 0.15, tone = q => Math.round(5 + 60 * Math.max(0, (q - base) / (top - base || 1)) ** 0.8), said = (r, c) => (g[0] === 'hours' ? [T.weekFull[r], T.hourOf(c)] : g[0] === 'years' ? [T.full[c], String(R.find(x => x[0] === r)[1])] : [R.find(x => x[0] === r)[1], g[0] === 'days' ? T.weekFull[c] : K.find(x => x[0] === c)[1]]), tool = choose('grid', T.gridPick, grids.map(gridName), k, ' ttl'), hours = g[0] === 'hours', named = grids.length > 1;
    if (!at) return card('c-grid', esc(gridName(g)), '', empty, tool, named);
    const [x, y] = said(...at), sub = T.gridSay(esc(m.title), hours || g[0] !== 'years' ? `${auto(x)}${comma}${auto(y)}` : `${x} ${y}`, bdi(esc(short(top, m))));
    return card('c-grid', esc(gridName(g)), sub, `<div class="gr${hours ? ' hrs' : g[0] === 'years' ? ' yrs' : ''}" tabindex="0" role="region" aria-label="${esc(gridName(g))}"><table class="coh" dir="${hours || g[0] === 'years' ? 'ltr' : ar ? 'rtl' : 'ltr'}"><thead><tr><td></td>${K.map(c => `<th scope="col"><span dir="auto">${esc(c[1])}</span></th>`).join('')}</tr></thead><tbody>${R.map(r => `<tr><th scope="row" dir="auto">${esc(hours ? T.week[r[0]] : r[1])}</th>${K.map(c => { const q = val(r[0], c[0]), body = hours ? '' : bdi(esc(bare(q, m))); return Number.isNaN(q) ? '<td class="no"></td>' : `<td data-tip="g${r[0]}-${c[0]}" style="--v:${tone(q)}%">${acts ? button(acts(r[0], c[0]), body, ` aria-label="${esc(`${said(r[0], c[0]).join(', ')}: ${short(q, m)}`)}"`) : `<span class="vh">${esc(short(q, m))}</span>`}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div>`, tool, named);
  };
  const gridTip = (s, m, r, c) => { const g = grids[Math.min(s.grid, grids.length - 1)], k = Math.min(s.grid, grids.length - 1), v = memo.get(`g${m.id}|${k}|${s.from}|${s.to}`), size = g[0] === 'hours' ? 24 : g[0] === 'years' ? 12 : g[0] === 'days' ? 7 : cat(g[2]).size, a = g[0] === 'hours' ? T.weekFull[r] : g[0] === 'years' ? `${T.full[c]} ${civil(lo)[0] + r}` : label(g[1], r), b = g[0] === 'hours' ? T.hourOf(c) : g[0] === 'years' ? '' : g[0] === 'days' ? T.weekFull[c] : label(g[2], c); return [b ? `${a}${comma}${b}` : a, `${m.title}: ${full(v?.[r * size + c], m)}`]; };

  /** How the single rows spread. The ends hold everything beyond the middle 96%. */
  /** How wide the bars of a histogram are. Whole numbers get bars of 1, 2 or 5 and not of 2.5. */
  const wide = (x, all) => { const w = ticks(0, all, 14)[1] || 1; return x.whole && w % 1 ? (w < 1 ? 1 : w * 2) : w; };
  const spreadOf = (s, c = byId[s.m].col !== undefined && C[byId[s.m].col].data ? byId[s.m].col : (p.sums[0] ?? p.means[0])) => c === undefined || c < 0 ? null : keep(`p${c}|${s.from}|${s.to}`, () => {
    const x = C[c], v = []; for (const i of rows(null, s.from, s.to)) if (!Number.isNaN(x.data[i])) v.push(x.data[i]); if (v.length < 20) return null;
    const o = Float64Array.from(v).sort(), q = f => o[Math.min(o.length - 1, Math.floor(f * o.length))]; let a = q(0.02), b = q(0.98); if (a === b) [a, b] = [o[0], o[o.length - 1]]; if (a === b) return null;
    const w = wide(x, b - a);
    const one = x.whole && w === 1, k0 = Math.floor(a / w + 1e-9), k1 = Math.max(k0 + 1, one ? Math.floor(b + 1e-9) + 1 : Math.ceil(b / w - 1e-9)), bins = new Float64Array(k1 - k0); for (const z of v) bins[Math.max(0, Math.min(bins.length - 1, Math.floor(z / w + 1e-9) - k0))]++;
    return { c, w, k0, bins, one, mid: (o[(o.length - 1) >> 1] + o[o.length >> 1]) / 2, lo: o[0], hi: o[o.length - 1], m: { unit: x.unit, points: x.points, whole: x.whole } };
  });
  const binName = (x, i) => { const f = q => short(+(q * x.w).toPrecision(12), x.m); return i === 0 && x.lo < x.k0 * x.w ? T.under(f(x.k0 + 1)) : i === x.bins.length - 1 && x.hi >= (x.k0 + x.bins.length) * x.w ? T.over(f(x.k0 + i)) : x.one ? f(x.k0 + i) : T.between(f(x.k0 + i), x.m.whole ? short((x.k0 + i + 1) * x.w - 1, x.m) : f(x.k0 + i + 1)); };
  const spread = s => { const x = spreadOf(s); if (!x) return ''; const top = Math.max(...x.bins), under = x.lo < x.k0 * x.w, over = x.hi >= (x.k0 + x.bins.length) * x.w; return card('c-spread', T.spread(esc(nm(x.c))), `${T.spreadSay(bdi(esc(short(x.mid, x.m))))}${under || over ? ` ${T.spreadEnds[under && over ? 2 : +over]}` : ''}`, `<div class="hi" dir="ltr" role="img" aria-label="${esc(T.spreadSay(short(x.mid, x.m)))}">${[...x.bins].map((b, i) => `<i data-tip="b${i}"><u style="height:${((b / top) * 100).toFixed(1)}%"></u></i>`).join('')}</div><div class="hx" dir="ltr">${Array.from({ length: x.bins.length + 1 }, (_, i) => i).filter(i => i % Math.ceil(x.bins.length / 6) === 0).map(i => `<span${i === x.bins.length ? ' class="z"' : ''} style="left:${((i / x.bins.length) * 100).toFixed(1)}%">${esc(axis(+((x.k0 + i) * x.w).toPrecision(12), x.m))}</span>`).join('')}</div>`); };

  /* Sentences */
  const cap = x => x.charAt(0).toUpperCase() + x.slice(1), strong = x => `<b>${x}</b>`, val = (v, m) => strong(bdi(esc(short(v, m)))), who = (d, x) => strong(auto(label(d, x)));
  const facts = (s, m) => {
    const out = [], q = pair(s), st = timed ? stepOf(s) : null, inc = m.adds && m.how !== 'last';
    if (q) { const a = total(m, q.a, q.b), b = total(m, q.was.a, q.was.b), [A, B] = pairName(q), d = m.part ? Math.abs(a - b) * (m.unit === '%' ? 100 : 1) : b > 0 ? Math.abs(a / b - 1) * 100 : 0; if (d >= 0.5 && !Number.isNaN(d)) out.push((a > b ? T.sUp : T.sDown)(esc(m.title), strong(bdi(m.part ? `${d.toFixed(1)} ${T.points}` : d > 999 ? times(a / b) : `${d.toFixed(d < 9.95 ? 1 : 0)}%`)), A, B, bdi(esc(short(b, m))), val(a, m))); }
    if (timed && (inc || m.how === 'kinds')) { const x = slots(st), v = series(m, st), l = wholes(s, m); if (l.length > 3) { const top = l.reduce((i, j) => (v[j] > v[i] ? j : i)), avg = l.reduce((k, i) => k + v[i], 0) / l.length; if (avg > 0 && v[top] > avg * 1.1) out.push(T.sBest(strong(cap(slotName(st, x.k0 + top))), val(v[top], m), strong(bdi(v[top] / avg > 10 ? times(Math.round(v[top] / avg)).replace('.0', '') : pct(v[top] / avg - 1, 0))))); } }
    const lose = M.find(x => x.lose) ?? m; let minus = null;
    for (const d of p.dims.slice(0, 5)) {
      if (s.f[d]) continue; const l = ranked(s, m, d), all = l.reduce((a, r) => a + r[1], 0);
      if (!minus && lose.how === 'sum') { const z = lose === m ? l : ranked(s, lose, d), neg = z.filter(r => r[1] < -1e-9), size = z.reduce((a, r) => a + Math.abs(r[1]), 0); if (neg.reduce((a, r) => a - r[1], 0) > 0.003 * size && neg.length < 0.5 * z.length && z.length > 2) minus = T.sMinus(neg.length, int(z.length), quote(nm(d)), esc(lose.title), who(d, neg.at(-1)[0]), val(neg.at(-1)[1], lose)); }
      if (l.length < 2 || out.length > 4) continue;
      if (m.adds && shares(l, all)) { const k = halves(l, all); if (k > 1 && l.length > 7 && k <= 0.35 * l.length) out.push(T.sHalf(k, int(l.length), quote(nm(d)), esc(m.title))); else if (l[0][1] / all > Math.max(0.12, 1.4 / l.length)) out.push(T.sTop(who(d, l[0][0]), strong(bdi(pct(l[0][1] / all, 0))), esc(m.title), auto(label(d, l[1][0])), bdi(pct(l[1][1] / all, 0)))); }
      else if (!m.adds && l.length < 40) out.push(T.sTopMean(quote(nm(d)), who(d, l[0][0]), val(l[0][1], m), auto(label(d, l.at(-1)[0])), bdi(esc(short(l.at(-1)[1], m)))));
    }
    // Without categories, the other numbers have something to say
    if (q && out.length < 4 && p.dims.length < 2) for (const o of M) { if (o === m || o.how === 'rows' || out.length > 4) continue; const a = total(o, q.a, q.b), b = total(o, q.was.a, q.was.b), [A, B] = pairName(q), d = o.part ? Math.abs(a - b) * (o.unit === '%' ? 100 : 1) : b > 0 ? Math.abs(a / b - 1) * 100 : 0; if (d >= 0.5) out.push((a > b ? T.sUp : T.sDown)(esc(o.title), strong(bdi(o.part ? `${d.toFixed(1)} ${T.points}` : `${d.toFixed(d < 9.95 ? 1 : 0)}%`)), A, B, bdi(esc(short(b, o))), val(a, o))); }
    if (minus) out.splice(Math.min(2, out.length), 0, minus);
    if (q && inc && p.dims.length) { const d = p.dims.find(k => !s.f[k] && cat(k).size > 2); if (d !== undefined) { const v = parts(m, d, q.a, q.b), w = parts(m, d, q.was.a, q.was.b), l = Array.from(v, (x, i) => [i, (Number.isNaN(x) ? 0 : x) - (Number.isNaN(w[i]) ? 0 : w[i])]).sort((a, b) => b[1] - a[1]), B = pairName(q)[1]; if (l[0]?.[1] > 0) out.push(T.sGain(who(d, l[0][0]), strong(bdi(esc(`+${short(l[0][1], m)}`))), B)); if (l.at(-1)?.[1] < 0) out.push(T.sLoss(who(d, l.at(-1)[0]), val(l.at(-1)[1], m), B)); } }
    if (timed && !D.size && inc) { const a = s.from ?? lo, b = s.to ?? hi + 1; if (b - a >= 28) { const k = new Float64Array(7), g = Int32Array.from(day, x => (x < lo ? -1 : (x + W0) % 7)), v = agg(m, rows(null, s.from, s.to), g, 7); for (let d = a; d < b; d++) k[(d + W0) % 7]++; const w = [...v].map((x, i) => (Number.isNaN(x) ? 0 : x / k[i])), top = w.indexOf(Math.max(...w)), some = w.filter(x => x > 0), low = w.indexOf(Math.min(...some)); if (some.length > 4 && w[low] > 0 && w[top] / w[low] >= 1.3) out.push(T.sDay(strong(T.weekFull[top]), T.weekFull[low], bdi((w[top] / w[low]).toFixed(1)))); } }
    return card('c-say', T.stand, '', out.length ? `<ol class="say">${out.slice(0, 7).map(x => `<li>${x}</li>`).join('')}</ol>${looks.length ? button('view:file', `${T.look} <i>${looks.length}</i>`, ' class="tool wide"') : ''}` : `<p class="empty">${T.standNone}</p>`);
  };
  const overview = s => {
    const m = byId[s.m], most = p.dims.slice(0, 6), some = s.all || most.length < 6 ? most : most.slice(0, 4), l = [], side = [facts(s, m)];
    some.forEach((d, i) => l.push([i < 2 ? i : i + 3, rank(s, m, d, !timed && i === 0)]));
    const c = timed && most.length ? drift(s, m) : '', g = grids.length ? grid(s, m) : ''; if (c) l.push([2.1, c]); if (g) l.push([2.2, g]);
    const list = l.sort((a, b) => a[0] - b[0]).map(x => x[1]); let main = timed ? chart(s, m) : list.shift(), wide = '';
    if (timed && most.length < 2) list.push(...M.filter(x => x !== m && x.how !== 'rows').slice(0, 4).map(x => mini(s, x)).filter(Boolean));
    if (!timed) { const h = spread(s); if (h && main && some.length > 1 && cat(some[0]).size < 6) main = `<div class="mn">${main}${list.shift()}</div>`; if (h) (main ? side.push(h) : (main = h)); } else if (list.length % 2 && list.length < 7) { const h = spread(s); if (h) list.push(h); }
    if (most.length > some.length) wide = button('all', T.moreDims(most.length - some.length), ' class="tool all"');
    return `${cards(s)}<div class="bi-main">${main ?? ''}<div class="sd">${side.join('')}</div></div>${list.length ? `<div class="bi-two">${list.join('')}</div>` : ''}${wide}`;
  };

  /* All rows */
  const same = x => String(x).normalize('NFKC').toLowerCase().replace(/[\u064b-\u065f\u0640]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/\s+/g, ' ').trim();
  const places = C.map(c => { if (c.kind !== 'number' || c.whole) return 0; let d = 0, top = 0; const step = Math.max(1, Math.floor(n / 3000)); for (let i = 0; i < n; i += step) { const a = Math.abs(c.data[i]); if (Number.isNaN(a)) continue; if (d < 4) d = Math.max(d, String(+a.toFixed(4)).split('.')[1]?.length ?? 0); top = Math.max(top, a); } return (BEFORE.test(c.unit) || CENTS.test(c.unit)) && (top >= 1 || d === 1) ? (d ? 2 : 0) : d; });
  const shown = C.flatMap((c, k) => (c.kind === 'empty' ? [] : [k])).slice(0, 40), cell = (k, i) => { const c = C[k]; if (c.kind === 'text') return c.codes[i] < 0 ? '' : c.list[c.codes[i]]; const v = c.data[i]; if (Number.isNaN(v)) return ''; if (c.kind === 'number') return c.unit === '%' ? full(v, { unit: '%' }) : c.points ? full(v, { points: true }) : ['id', 'code', 'index', 'place'].includes(p.role[k]) ? iso(String(v)) : unit(fixed(Math.abs(v), places[k]), { unit: c.unit, bare: true }, v); return c.size ? slotName(c.size, slot[c.size](v), 1) : `${date(v)}${c.clock ? ` ${new Date(Math.round((v - Math.floor(v)) * 86400) * 1e3).toISOString().slice(11, 16)}` : ''}`; };
  const found = s => keep(`f${s.from}|${s.to}|${s.find}|${s.by}|${s.up}`, () => {
    let idx = rows(null, s.from, s.to); const q = same(s.find);
    if (q) { const tests = shown.map(k => { const c = C[k]; if (c.kind === 'text') { const hit = c.list.map(w => same(w).includes(q)); return i => c.codes[i] >= 0 && hit[c.codes[i]]; } const x = q.replace(/,/g, ''); return c.kind === 'number' && /^-?[\d.]+$/.test(x) ? i => String(c.data[i]).startsWith(x) : c.kind === 'date' ? i => !Number.isNaN(c.data[i]) && same(cell(k, i)).includes(q) : () => false; }); idx = idx.filter(i => tests.some(f => f(i))); }
    if (s.by !== null) { const c = C[s.by], v = c.kind === 'text' ? (() => { const o = c.list.map((w, x) => [w, x]).sort((a, b) => a[0].localeCompare(b[0], lang, { numeric: true })), r = new Int32Array(c.list.length); o.forEach((x, i) => { r[x[1]] = i; }); return i => (c.codes[i] < 0 ? NaN : r[c.codes[i]]); })() : i => c.data[i], f = s.up ? 1 : -1; idx = Array.from(idx).sort((a, b) => { const x = v(a), y = v(b); return Number.isNaN(x) ? (Number.isNaN(y) ? a - b : 1) : Number.isNaN(y) ? -1 : (x - y) * f || a - b; }); }
    return idx;
  });
  const table = s => {
    const idx = found(s), size = 25, pages = Math.max(1, Math.ceil(idx.length / size)), page = Math.min(s.page, pages - 1), th = k => `<th scope="col"${C[k].kind === 'number' ? ' class="r"' : ''}${s.by === k ? ` aria-sort="${s.up ? 'ascending' : 'descending'}"` : ''}>${button(`sort:${k}`, `${auto(nm(k))}${s.by === k ? (s.up ? ' ↑' : ' ↓') : ''}`, ` title="${esc(T.sort(nm(k)))}"`)}</th>`;
    return `<section class="card c-table"><div class="tb-h"><h3>${T.table}</h3><label class="find">${icon('find')}<input type="search" data-find value="${esc(s.find)}" placeholder="${esc(T.find)}" aria-label="${esc(T.find)}" autocomplete="off" spellcheck="false"></label>${button('csv', `${icon('save')}<span>${T.csv}</span>`, ' class="tool"')}</div>
<div class="tb-s" tabindex="0" role="region" aria-label="${esc(T.table)}"><table class="tb rowsof"><thead><tr><th scope="col" class="ln">${T.line}</th>${shown.map(th).join('')}</tr></thead><tbody>${Array.from(idx.slice(page * size, (page + 1) * size), i => `<tr><td class="ln">${t.leaf ? `<small>${auto(t.leaves[t.leaf[i]])}</small> ` : ''}${t.line[i]}</td>${shown.map(k => `<td${C[k].kind === 'number' ? ' class="r"' : ''}>${C[k].kind === 'text' ? auto(cell(k, i)) : bdi(esc(cell(k, i)))}</td>`).join('')}</tr>`).join('')}</tbody></table>${idx.length ? '' : empty}</div>
<div class="tb-f"><span>${T.found(int(idx.length))}</span>${button('page:-1', icon('prev'), `${say(T.prevP)}${page ? '' : ' disabled'}`)}<span>${T.page(int(page + 1), int(pages))}</span>${button('page:1', icon('next'), `${say(T.nextP)}${page < pages - 1 ? '' : ' disabled'}`)}</div></section>`;
  };
  const csv = s => { const q = x => (/[",\n\r]/.test(x) ? `"${x.replace(/"/g, '""')}"` : x), raw = (k, i) => { const c = C[k]; if (c.kind === 'text') return c.codes[i] < 0 ? '' : c.list[c.codes[i]]; const v = c.data[i]; return Number.isNaN(v) ? '' : c.kind === 'number' ? String(v) : new Date(Math.round(v * 86400) * 1e3).toISOString().slice(0, c.clock ? 19 : 10).replace('T', ' '); }; return '\ufeff' + [shown.map(k => q(nm(k))).join(','), ...Array.from(found(s), i => shown.map(k => q(raw(k, i))).join(','))].join('\r\n') + '\r\n'; };

  /* The file: what to look at, and how it was read */
  const order = C.findIndex((c, k) => c.order && !c.order.sure && k === p.date), notes = [...t.notes.map(x => ({ ...x })), ...p.asks, ...(order >= 0 ? [{ k: 'order', col: order, show: [C[order].order.show], mdy: C[order].order.as === 'mdy' }] : [])];
  const RANK = ['unsaved', 'badtotal', 'repeat', 'hidden', 'textnum', 'giant', 'order', 'unread', 'baddate', 'odddate', 'error', 'spell', 'textdate', 'minus', 'novalue', 'nodate', 'noname'];
  notes.forEach((x, i) => { if (T.notes[x.k]) looks.push(i); }); looks.sort((a, b) => RANK.indexOf(notes[a].k) - RANK.indexOf(notes[b].k));
  const where = (l, leaf, all = l.length) => { const some = l.slice(0, 6), more = all - some.length; return (all === 1 ? T.inRow : T.inRows)(some.join(comma)) + (leaf !== undefined && t.leaves.length > 1 ? T.onSheet(auto(t.leaves[leaf])) : '') + (more > 0 ? T.andMore(int(more)) : ''); };
  const lineOf = x => { if (!x.at) return x.rows ? where(x.rows, x.leaf) : ''; const seen = new Set(x.at.map(i => (t.leaf ? t.leaf[i] * 4194304 : 0) + t.line[i])), leaf = t.leaf ? t.leaf[x.at[0]] : undefined; return where([...seen].filter(v => leaf === undefined || Math.floor(v / 4194304) === leaf).map(v => v % 4194304), leaf, seen.size); };
  const sumOf = (at, k) => { let v = 0; for (const i of at) if (!Number.isNaN(C[k].data[i])) v += C[k].data[i]; return v; };
  const look = (s, i) => {
    const x = notes[i], k = x.k === 'badtotal' ? C.findIndex(c => c.name === x.col) : x.col, m = { unit: C[k]?.unit, points: C[k]?.points }, main = M.find(q => q.how === 'sum'), f = v => bdi(esc(full(v, m)));
    const y = { ...x, n: int(x.n ?? 1), says: x.says === undefined ? '' : f(x.says), sum: x.k === 'repeat' ? (main ? bdi(esc(full(sumOf(x.at, main.col), main))) : '') : x.sum === undefined ? '' : f(x.sum), share: x.share ? bdi(pct(x.share)) : '', show: x.k === 'spell' ? x.show[0].slice(0, 3).map(quote).join(ar ? ' و' : ' and ') : (x.show ?? []).map(v => (typeof v === 'number' ? date(v) : quote(v))).join(comma) };
    const [h, d] = T.notes[x.k](x.n ?? 1, quote(x.k === 'badtotal' ? nameOf(x.col) : k >= 0 ? nm(k) : ''), y), off = s.skip.includes(i), can = x.at && x.at.length < n && !['textdate', 'spell'].includes(x.k);
    return `<li${off ? ' class="off"' : ''}><h4>${h}</h4><p>${d}</p>${x.at || x.rows ? `<p class="at">${lineOf(x)}</p>` : ''}<div class="row2">${x.at ? button(`only:${i}`, T.showRows, ' class="mo-b"') : ''}${can && ['repeat', 'hidden', 'giant', 'minus', 'odddate', 'nodate', 'novalue', 'noname'].includes(x.k) ? button(`skip:${i}`, off ? T.back : T.leave, ` class="mo-b" aria-pressed="${off}"`) : ''}${x.k === 'order' && !opt.fixed ? button('order', x.mdy ? T.toggle2 : T.toggle, ' class="mo-b"') : ''}${off ? `<span class="st">${T.left}</span>` : ''}</div></li>`;
  };
  const did = x => { const y = { ...x, rows: x.rows ? (l => (ar ? l : l.charAt(0).toLowerCase() + l.slice(1)))(where(x.rows, x.leaf)) : '', title: x.title ? quote(x.title.slice(0, 60)) : '', show: (x.show ?? []).slice(0, 4).map(q => quote(nameOf(q))).join(comma) + (x.show?.length > 4 ? T.andMore(x.show.length - 4) : ''), cols: (x.cols ?? []).slice(0, 4).map(q => quote(nameOf(q))).join(comma), col: x.col === undefined ? '' : quote(nameOf(x.col)) }; return T.did[x.k](y); };
  /** What was done on several sheets is said once. */
  const read = (() => { const out = []; for (const x of notes) { if (!T.did[x.k]) continue; const o = x.leaf === undefined ? null : out.find(y => y.k === x.k && y.leaf !== undefined && y.size === x.size); if (!o) out.push({ ...x }); else { o.n = (o.n ?? 1) + (x.n ?? 1); if (o.cols && x.cols) o.cols = [...o.cols, ...x.cols.filter(c => !o.cols.includes(c))]; if (o.leaf !== x.leaf) o.rows = undefined; } } for (const x of out) if (x.k === 'sumcol') x.n = x.cols.length; return out; })();
  const columns = () => keep('columns', () => `<table class="tb cl"><thead><tr>${T.cols.map((x, i) => `<th scope="col"${i > 1 ? ' class="r"' : ''}>${x}</th>`).join('')}</tr></thead><tbody>${shown.map(k => {
    const c = C[k], r = p.role[k], S = T.kindOf, was = c.made ? S.made : c.size ? T.steps[c.size] : c.kind === 'date' ? (c.clock ? S.clock : S.date) : r === 'clock' ? S.time : ['id', 'code', 'index', 'key'].includes(r) ? S.id : c.kind === 'text' ? S.text : c.unit === '%' || c.points ? S.percent : c.unit ? `${S.number} (${bdi(esc(c.unit))})` : S.number;
    let gaps = 0; for (const x of c.codes && c.kind === 'text' ? c.codes : c.data) if (c.kind === 'text' ? x < 0 : Number.isNaN(x)) gaps++;
    return `<tr><th scope="row">${auto(nm(k))}</th><td>${was}</td><td class="r">${int(gaps)}</td></tr>`;
  }).join('')}</tbody></table>`);
  const file = s => { return `<div class="bi-two file"><section class="card"><h3>${T.look}</h3><p class="sub">${looks.length ? T.lookSay : T.lookNone}</p>${looks.length ? `<ol class="look">${looks.map(i => look(s, i)).join('')}</ol>` : ''}</section><section class="card"><h3>${T.read}</h3>${read.length ? `<ul class="did">${read.map(x => `<li>${did(x)}</li>`).join('')}</ul>` : `<p class="sub">${T.readNone}</p>`}${columns()}</section></div>`; };

  /* What to show, chosen by hand */
  const settings = s => { const S = T.settings, first = M[0], nums = C.flatMap((c, k) => (c.kind === 'number' && !['constant', 'place'].includes(p.role[k]) ? [[k, nm(k)]] : [])), can = C.flatMap((c, k) => (p.dims.includes(k) || p.own.includes(k) || (c.kind === 'text' && !['constant', 'id', 'clock'].includes(p.role[k])) || (c.kind === 'number' && (p.role[k] === 'code' || (c.whole && (c.values?.length ?? 99) <= 40))) ? [k] : [])).filter((k, i) => i < 24 || p.dims.includes(k) || p.own.includes(k)); return `<form class="bi-set"${s.set ? '' : ' hidden'}>${pick('main', S.main, null, [[-1, T.rows], ...nums], first.how === 'rows' ? -1 : first.col)}${first.how === 'rows' || first.how === 'kinds' ? '' : pick('how', S.how, null, ['sum', 'mean', ...(D ? ['last'] : [])].map(h => [h, S.hows[h]]), first.how)}${p.dates.length ? pick('date', S.date, null, [...p.dates.map(k => [k, nm(k)]), [-1, S.noDate]], p.date) : ''}${first.col !== undefined && first.unit !== '%' && !first.points ? `<label>${S.unit}<input data-unit="${first.col}" value="${esc(first.unit)}" maxlength="8" size="6" autocomplete="off"></label>` : ''}${t.sheets.length > 1 ? pick('sheet', S.sheet, null, [...(t.from.length > 1 ? [['', t.from.map(i => t.sheets.find(q => q.i === i)?.name).join(comma)]] : []), ...t.sheets.map(q => [q.i, `${q.name} (${int(q.rows)})`])], t.from.length > 1 ? '' : t.from[0]) : ''}${can.length ? `<fieldset><legend>${S.dims} <small>${S.most}</small></legend>${can.map(k => `<label class="tick"><input type="checkbox" data-dim="${k}"${p.dims.slice(0, 6).includes(k) ? ' checked' : ''}> ${auto(nm(k))}</label>`).join('')}</fieldset>` : ''}${button('set', S.done, ' class="mo-b"')}</form>`; };

  /* Where a number comes from, and the same number as an Excel formula */
  function formula(s, m) {
    const has = (k, ...cols) => t.notes.some(x => k.includes(x.k) && (!cols.length || cols.includes(x.col))), a = t.line.reduce((x, y) => Math.min(x, y), Infinity), b = t.line.reduce((x, y) => Math.max(x, y), 0), R = l => `${l}${a}:${l}${b}`;
    // Only for a plain table: nothing left out between the rows, nothing turned, filled in or joined
    if (t.leaf || has(['wide', 'measures', 'sheets', 'yearmonth', 'filled', 'error']) || t.notes.some(x => ['totals', 'heads', 'sections', 'loose'].includes(x.k) && (x.rows ?? [0]).some(r => !r || (r > a && r < b))) || s.skip.length || s.only !== null || m.how === 'last' || m.how === 'ratio') return null;
    const made = C[m.col]?.made; if (made) { const [x, y] = made.map(k => C[k].letter); return m.how === 'sum' && !chosen(s).length && s.from === null && x && y && !has(['textnum'], ...made) ? `=SUMPRODUCT(${R(x)}, ${R(y)})` : null; }
    const c = m.how === 'rows' ? C.find(x => x.letter && x.filled === n) : C[m.col], cond = []; if (!c?.letter || (m.how === 'mean' && has(['textnum'], m.col))) return null;
    for (const d of chosen(s)) { const x = C[d], v = s.f[d]; if (!x.letter || v.length > 1 || x.untidy || has(['spell'], d)) return null; const w = v[0] === cat(d).K ? '"="' : x.list ? `"${x.list[v[0]].replace(/([*?~])/g, '~$1').replace(/"/g, '""')}"` : x.values[v[0]]; if (w.length > 250 || (x.list && /^[<>=]/.test(x.list[v[0]] ?? ''))) return null; cond.push(`${R(x.letter)}, ${w}`); }
    if (s.from !== null) { if (!D.letter || D.size || D.written || !t.excel || has(['baddate'], p.date)) return null; const f = d => { const [y, q, k] = civil(d); return `DATE(${y},${q + 1},${k})`; }; cond.push(`${R(D.letter)}, ">="&${f(s.from)}`, `${R(D.letter)}, "<"&${f(s.to)}`); }
    if (m.how === 'kinds') return cond.length || c.untidy || has(['spell'], m.col) ? null : `=ROWS(UNIQUE(FILTER(${R(c.letter)}, ${R(c.letter)}<>"")))`;
    if (m.how === 'rows') return cond.length ? `=COUNTIFS(${cond.join(', ')})` : `=COUNTA(${R(c.letter)})`;
    const f = m.how === 'mean' ? 'AVERAGE' : 'SUM'; return cond.length ? `=${f}IFS(${R(c.letter)}, ${cond.join(', ')})` : `=${f}(${R(c.letter)})`;
  }
  const receipt = (s, id) => {
    const m = byId[id], v = total(m, s.from, s.to), idx = rows(null, s.from, s.to), R = T.receipt, k = int(idx.length), f = formula(s, m), c = m.col === undefined ? '' : quote(nm(m.col)), typed = t.notes.find(x => x.k === 'textnum' && x.col === m.col), list = [...(s.from === null ? [] : [span(s.from, s.to)]), ...chosen(s).map(d => `${nm(d)}: ${s.f[d].map(x => label(d, x)).join(comma)}`), ...s.skip.map(i => T.without(int(notes[i].at.length)))];
    let seen = 0; if (typed && m.how === 'sum') { const has = new Set(typed.at); for (const i of idx) if (has.has(i)) seen += C[m.col].data[i]; }
    return { title: m.title, say: m.how === 'rows' ? R.rows(k) : m.how === 'ratio' ? R.ratio(quote(nm(m.top)), quote(nm(m.low))) : m.how === 'last' ? !idx.length ? T.nothing : R.last(c, lastDay(m, idx)) : R[m.how](c, k), big: short(v, m), rows: [[R.exact, full(v, m)], [R.rowsN, k], [R.filters, list.length ? list.join('\n') : R.none]], formula: f, sheet: t.sheets.find(q => q.i === t.from[0])?.name ?? '', skips: f && seen ? R.skips(bdi(esc(full(v - seen, m)))) : f && m.how === 'kinds' ? R.newer : '' };
  };

  const tip = (s, key) => {
    const m = byId[s.m], [, k, x] = /^([a-z])(.*)$/.exec(key);
    if (k === 's') { const st = stepOf(s), z = slots(st), i = +x, v = series(m, st); return [cap(slotName(st, z.k0 + i)), `${m.title}: ${full(v[i], m)}`, i < z.first || i > z.last ? T.part : '', ...M.filter(q => q !== m).slice(0, 3).map(q => `${q.title}: ${short(series(q, st)[i], q)}`)]; }
    if (k === 'c') { const [d, c] = x.split('-').map(Number), was = earlier(s, s.from, s.to); return [label(d, c), ...M.slice(0, 4).map(q => `${q.title}: ${full(parts(q, d, s.from, s.to)[c], q)}`), was ? `${span(was.a, was.b)}: ${full(parts(m, d, was.a, was.b)[c], m)}` : '']; }
    if (k === 'g') return gridTip(s, m, ...x.split('-').map(Number));
    if (k === 'b') { const q = spreadOf(s); return [binName(q, +x), T.nRows(int(q.bins[+x]))]; }
    if (k === 'y') { const m = byId[s.m], q = recent(s, m), i = +x; return [cap(slotName(q.st, q.k + i)), `${m.title}: ${full(q.now[i], m)}`, `${T.keyYear}: ${full(q.then[i], m)}`]; }
    if ('wtdhp'.includes(k)) { // the small charts of the cards
      const [j, i] = x.split('-').map(Number), o = M[j], y = tiny(s, j), line = v => `${o.title}: ${full(v, o)}`, part = v => (!o.adds || !(v.reduce((a, q) => a + Math.min(0, q), 0) >= 0) ? null : v.reduce((a, q) => a + q, 0)), share = (q, all) => (all > 0 ? cap(T.share(portion(q / all, x => x))) : '');
      if (k === 'w') { const z = slots(y.st); return [cap(slotName(y.st, z.k0 + i)), line(y.v[i]), i < z.first || i > z.last ? T.part : '']; }
      if (k === 't') { const q = y.l.find(r => r[0] === i)?.[1]; return [label(y.d, i), line(q), share(q, part(y.l.map(r => r[1])))]; }
      if (k === 'p') return [binName(y, i), T.nRows(int(y.bins[i]))];
      return [k === 'd' ? T.weekFull[i] : T.hourOf(i), line(y.v[i]), share(y.v[i], part(y.v))];
    }
    return null;
  };
  const first = { ...START, m: M[0].id };
  const html = s => { use(s); return `${top(s)}${opt.fixed ? '' : settings(s)}${s.view === 'file' ? '' : filters(s)}${chips(s)}<div class="bi-body">${s.view === 'rows' ? table(s) : s.view === 'file' ? file(s) : overview(s)}</div>`; };
  return { T, first, html, heading: nm, tip: (s, k) => { use(s); return tip(s, k); }, receipt: (s, id) => { use(s); return receipt(s, id); }, csv: s => { use(s); return csv(s); }, timed, stepOf, slots, begin, slot, notes, looks, total: (s, id) => { use(s); return total(byId[id], s.from, s.to); }, parts: (s, id, d) => { use(s); return parts(byId[id], d, s.from, s.to); }, series: (s, id, st) => { use(s); return series(byId[id], st); }, formula: (s, id) => { use(s); return formula(s, byId[id]); }, tiny: s => { use(s); return M.map((_, j) => tiny(s, j)); }, M };
}

/* ---------------------------------------------------------------- in the page */

const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
function morph(a, b) {
  if (a.nodeType !== b.nodeType || a.nodeName !== b.nodeName) return void a.replaceWith(b);
  if (a.nodeType === 3) { if (a.data !== b.data) a.data = b.data; return; }
  for (const { name, value } of [...b.attributes]) if (a.getAttribute(name) !== value) a.setAttribute(name, value);
  for (const { name } of [...a.attributes]) if (!b.hasAttribute(name)) a.removeAttribute(name);
  let x = a.firstChild, y = b.firstChild;
  while (y) { const ny = y.nextSibling, nx = x?.nextSibling ?? null; if (x) morph(x, y); else a.append(y); x = nx; y = ny; }
  while (x) { const nx = x.nextSibling; x.remove(); x = nx; }
}

/** Puts the dashboard into an element. Gives back { state, set, stop }. */
export function board(root, data, lang, hooks = {}) {
  const V = engine(data, lang, hooks), T = V.T, stop = new AbortController(), on = (e, k, f, o = {}) => e.addEventListener(k, f, { signal: stop.signal, ...o });
  let state = { ...V.first, ...hooks.state }, app = root.querySelector('.bi-app'), tip = root.querySelector('.bi-tip');
  if (!app) root.append((app = el('div', 'bi-app'))); if (!tip) { root.append((tip = el('div', 'bi-tip'))); tip.hidden = true; }
  const box = el('template'), hide = () => { tip.hidden = true; };
  function draw() { box.innerHTML = `<div class="bi-app">${V.html(state)}</div>`; morph(app, box.content.firstChild); for (const s of app.querySelectorAll('select[data-v]')) if (s.value !== s.dataset.v) s.value = s.dataset.v; }
  const set = change => { state = { ...state, ...change }; draw(); }, up = () => { if (root.getBoundingClientRect().top < 0) root.scrollIntoView(); };
  const filter = (d, x, add) => { const now = state.f[d] ?? [], f = { ...state.f }, next = now.includes(x) ? (add ? now.filter(y => y !== x) : now.length > 1 ? [x] : []) : add ? [...now, x] : [x]; if (next.length) f[d] = next; else delete f[d]; set({ f, page: 0 }); };
  const slotDays = i => { const st = V.stepOf(state), k = V.slots(st).k0 + i; return [V.begin[st](k), V.begin[st](k + 1)]; };
  let before = null;
  const act = {
    view: v => { set({ view: v, set: false, page: 0 }); up(); }, m: v => set({ m: v }), step: v => set({ step: v, focus: null }), more: () => set({ more: !state.more }), all: () => set({ all: true }), set: () => set({ set: !state.set }), reset: () => set({ f: {}, from: null, to: null, skip: [], only: null, page: 0, focus: null }),
    slot: v => { const [a, b] = slotDays(+v); if (state.from === a && state.to === b) set({ from: before?.[0] ?? null, to: before?.[1] ?? null, page: 0 }); else { if (state.from === null || state.to - state.from > b - a) before = [state.from, state.to]; set({ from: a, to: b, page: 0 }); } },
    period: v => { const [a, b] = v.split(':').map(Number); set({ from: a, to: b, page: 0 }); },
    slotm: v => { const a = V.begin.month(+v), b = V.begin.month(+v + 1); set(state.from === a && state.to === b ? { from: null, to: null } : { from: a, to: b }); },
    two: v => { const [d, x, e, y] = v.split(':').map(Number), both = state.f[d]?.length === 1 && state.f[d][0] === x && state.f[e]?.length === 1 && state.f[e][0] === y, f = { ...state.f }; if (both) { delete f[d]; delete f[e]; } else { f[d] = [x]; f[e] = [y]; } set({ f, page: 0 }); },
    clear: v => { const [k, x] = v.split(':'); if (k === 'period') set({ from: null, to: null, page: 0 }); else if (k === 'skip') act.skip(x); else if (k === 'only') set({ only: null, page: 0 }); else filter(+k.slice(1), +x, true); },
    flip: d => set({ flip: { ...state.flip, [d]: !state.flip[d] } }), open: d => set({ open: { ...state.open, [d]: (state.open[d] ?? 8) + 12 } }), sort: k => set({ by: +k, up: state.by === +k ? !state.up : false, page: 0 }), page: v => { set({ page: Math.max(0, state.page + +v) }); },
    only: i => { set({ only: +i, view: 'rows', f: {}, from: null, to: null, skip: state.skip.filter(x => x !== +i), find: '', page: 0 }); up(); }, skip: i => set({ skip: state.skip.includes(+i) ? state.skip.filter(x => x !== +i) : [...state.skip, +i], page: 0 }), order: () => hooks.settings?.({ monthFirst: !V.notes.find(x => x.k === 'order').mdy }),
    csv: () => { const a = el('a'); a.href = URL.createObjectURL(new Blob([V.csv(state)], { type: 'text/csv;charset=utf-8' })); a.download = `${data.name.replace(/\.[^.]*$/, '')}-rows.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1e4); },
    save: () => hooks.save?.({ ...state, set: false, focus: null, wide: false }), full: async () => { try { document.fullscreenElement ? await document.exitFullscreen() : await root.requestFullscreen(); } catch { root.classList.toggle('big'); set({ wide: root.classList.contains('big') }); } },
    n: id => receipt(V.receipt(state, id)),
  };
  function receipt(r) {
    const d = el('dialog'), paper = el('div', 'rc'), x = el('button', 'x', '×'), h = el('h2', '', r.title), big = el('span', 'big', r.big), dl = el('dl'), line = html => { const q = el('p'); q.innerHTML = html; return q; };
    d.id = 'rc'; d.className = 'live'; h.id = 'rc-h'; d.setAttribute('aria-labelledby', 'rc-h'); big.dir = /[\u0600-\u06ff]/.test(big.textContent) ? 'rtl' : 'ltr'; x.type = 'button'; x.setAttribute('aria-label', T.receipt.close); h.dir = 'auto';
    for (const [k, v] of r.rows) { const q = el('div'), y = el('dd', '', v); y.dir = 'auto'; q.append(el('dt', '', k), y); dl.append(q); }
    paper.append(x, h, line(r.say), big, dl);
    if (r.formula) { const pre = el('pre', '', r.formula), b = el('button', 'copy', T.receipt.copy); pre.dir = 'ltr'; b.type = 'button'; b.addEventListener('click', async () => { try { await navigator.clipboard.writeText(r.formula); b.textContent = T.receipt.copied; } catch { getSelection().selectAllChildren(pre); } }); paper.append(el('h3', '', T.receipt.formula), pre, line(T.receipt.formulaSay(`<bdi>${esc(r.sheet)}</bdi>`)), ...(r.skips ? [line(r.skips)] : []), b); }
    d.append(paper); x.addEventListener('click', () => d.close()); const opened = performance.now(); d.addEventListener('click', e => { if (e.target === d && performance.now() - opened > 500) d.close(); }); d.addEventListener('close', () => d.remove()); (document.fullscreenElement ?? document.body).append(d); d.showModal();
  }

  /* Clicks, choices and typing */
  let from = null, dragged = false, typing = 0, byKey = false, touch = false;
  on(app, 'click', e => { const b = e.target.closest('[data-do]'); if (!b || b.disabled || dragged) return void (dragged = false); const [k, v] = b.dataset.do.split(/:(.*)/); if (!(touch && b.matches('.k-g'))) hide(); /^f\d+$/.test(k) ? filter(+k.slice(1), +v, e.ctrlKey || e.metaKey || e.shiftKey) : act[k]?.(v); });
  on(app, 'submit', e => e.preventDefault());
  on(app, 'change', e => {
    const x = e.target, k = x.dataset.set, v = x.value;
    if (x.dataset.dim !== undefined) { const l = [...app.querySelectorAll('[data-dim]:checked')].map(q => +q.dataset.dim); if (l.length > 6) { x.checked = false; return; } return hooks.settings?.({ dims: l }); }
    if (x.dataset.unit !== undefined) return hooks.settings?.({ unit: [+x.dataset.unit, v.trim()] });
    if (!k) return;
    if (k === 'period') { const [a, b] = v ? v.split(':').map(Number) : [null, null]; set({ from: a, to: b, page: 0 }); }
    else if (/^f\d+$/.test(k)) { if (v === 'many') return; const f = { ...state.f }; if (v === '') delete f[k.slice(1)]; else f[k.slice(1)] = [+v]; set({ f, page: 0 }); }
    else if (k === 'change' || k === 'grid') set({ [k]: +v });
    else hooks.settings?.(k === 'main' ? { main: +v, how: null } : k === 'how' ? { how: v } : k === 'date' ? { date: +v } : { sheet: v === '' ? null : +v });
  });
  on(app, 'input', e => { if ('find' in e.target.dataset) { clearTimeout(typing); const v = e.target.value; typing = setTimeout(() => set({ find: v, page: 0 }), 180); } });

  /* The timeline: hover names a bar, a drag chooses a period, arrow keys move */
  const col = e => { const c = e.target.closest?.('.tc .col'); return c ? +c.dataset.do.slice(5) : null; }, cols = () => [...app.querySelectorAll('.tc .col')], paint = (a, b) => cols().forEach((c, i) => c.classList.toggle('sel', i >= Math.min(a, b) && i <= Math.max(a, b)));
  const mark = i => { if (state.focus === i) return; state = { ...state, focus: i }; cols().forEach((c, k) => { c.classList.toggle('now', k === i); }); };
  on(app, 'pointerover', e => { const i = col(e); if (e.pointerType !== 'mouse' || i === null) return; if (from !== null && e.buttons & 1) paint(from, i); else mark(i); });
  on(app, 'pointerout', e => { if (e.pointerType === 'mouse' && from === null && state.focus !== null && !e.relatedTarget?.closest?.('.tc')) mark(null); });
  on(app, 'pointerdown', e => { dragged = false; touch = e.pointerType !== 'mouse'; hide(); if (e.pointerType === 'mouse' && e.button === 0) from = col(e); });
  on(window, 'pointerup', e => { if (from === null) return; const a = from, b = col(e) ?? a; from = null; cols().forEach(c => c.classList.remove('sel')); if (a !== b) { dragged = true; setTimeout(() => { dragged = false; }); set({ from: slotDays(Math.min(a, b))[0], to: slotDays(Math.max(a, b))[1], page: 0, focus: null }); } });
  on(app, 'dragstart', e => e.preventDefault());
  on(app, 'keydown', e => { const c = e.target.closest('.tc .col'); if (!c) return; const all = cols(), i = all.indexOf(c), to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: all.length - 1 }[e.key]; if (to === undefined || !all[to]) return; e.preventDefault(); mark(to); all.forEach((x, k) => { x.tabIndex = k === to ? 0 : -1; }); all[to].focus({ preventScroll: true }); });

  /* Tooltips */
  function show(e) {
    const x = e.target.closest?.('[data-tip]'); if (!x) return hide(); const key = x.dataset.tip, l = V.tip(state, key); if (!l) return hide();
    byKey = e.type === 'focusin'; tip.replaceChildren(el('b', '', l[0]), ...l.slice(1).filter(Boolean).map(y => el('span', '', y))); for (const s of tip.children) s.dir = 'auto'; tip.hidden = false; place(x, e.clientX, e.clientY);
  }
  function place(x, a, b) {
    const r = x.getBoundingClientRect(); a ||= r.left + r.width / 2; b ||= r.top; tip.style.left = `${Math.max(8, Math.min(innerWidth - tip.offsetWidth - 8, a + 16))}px`; tip.style.top = `${b - tip.offsetHeight - 16 < 8 ? b + 20 : b - tip.offsetHeight - 16}px`;
  }
  on(app, 'pointermove', e => { if (e.pointerType === 'mouse' && from === null) show(e); }); on(app, 'pointerleave', e => { if (e.pointerType === 'mouse') hide(); }); on(app, 'pointerup', e => { if (e.pointerType !== 'mouse' && !e.target.closest('[data-do]:not(.k-g)')) show(e); });
  on(app, 'focusin', e => { if (e.target.matches('[data-tip]:focus-visible')) show(e); }); on(app, 'focusout', () => { if (byKey) hide(); });
  // Moving with the keyboard can scroll the page: then the words go along with the bar. With the mouse they go away.
  on(document, 'scroll', () => { const x = document.activeElement, r = byKey && x?.dataset.tip && app.contains(x) ? x.getBoundingClientRect() : null; if (!(r && r.bottom > 0 && r.top < innerHeight)) return hide(); tip.hidden = false; place(x); }, { passive: true, capture: true });
  on(document, 'fullscreenchange', () => set({ wide: document.fullscreenElement === root }));
  draw();
  return { get state() { return { ...state }; }, set, engine: V, stop: () => stop.abort() };
}
