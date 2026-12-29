// Turns a comparison into the text of the page. It runs in the worker, and once with node, so the example is there before any script runs.
import { feet, tops } from '../instant/words.js';
import { WORDS } from './words.js';
import { values, where, causes, sift, pick, row, gapOf, lines } from './diff.js';

const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]), G = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 0 }), DAY = 864e5, PAGE = 20;
const BEFORE = /^(?:US|CA|AU|HK|NZ|[CA])?\$$|^[€£¥₹₺₽₩₪₦฿]$/, ICON = { prev: '<path d="M15 5l-7 7 7 7"/>', next: '<path d="M9 5l7 7-7 7"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', save: '<path d="M12 4v11M7 11l5 5 5-5M4 20h16"/>', find: '<circle cx="11" cy="11" r="6.500"/><path d="M16 16l5 5"/>', set: '<path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.500"/><circle cx="8" cy="17" r="2.500"/>', ok: '<path d="M5 13l4 4L19 7"/>' };
/** Round numbers for the lines behind the bars. */
const ticks = (lo, hi) => { const rough = (hi - lo) / 3, mag = 10 ** Math.floor(Math.log10(rough || 1)), st = [1, 2, 2.5, 5, 10].map(x => x * mag).find(x => x >= rough * 0.999), out = []; for (let k = Math.ceil(lo / st - 1e-9); k * st <= hi * (1 + 1e-9); k++) out.push(k * st); return out; };
const tidy = (x, f) => { const a = Math.abs(f.unit === '%' ? x * 100 : x), b = a >= 1e9 ? `${+(a / 1e9).toFixed(2)}B` : a >= 1e6 ? `${+(a / 1e6).toFixed(2)}M` : a >= 1e4 ? `${+(a / 1e3).toFixed(1)}K` : a >= 1e3 ? G.format(a) : String(+a.toPrecision(3)); return `${x < 0 ? '−' : ''}${BEFORE.test(f.unit) ? f.unit : ''}${b}${f.unit === '%' ? '%' : ''}`; };
const icon = k => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>`, button = (act, body, more = '') => `<button type="button" data-do="${act}"${more}>${body}</button>`;
export const START = { field: null, by: null, tab: null, only: null, sort: null, up: false, page: 0, find: '', set: false }, TABS = ['changed', 'onlyA', 'onlyB', 'same'];

/** The words and numbers both the page and the download need. */
function speak(lang) {
  const T = WORDS[lang], ar = lang === 'ar', auto = x => `<bdi>${esc(x)}</bdi>`, quote = x => (ar ? `«${auto(x)}»` : `“${auto(x)}”`), arabic = x => /[\u0600-\u06ff]/.test(x), signed = x => x.replace(/[−+]\d[\d.,]*/g, '\u2066$&\u2069'), iso = x => (!ar ? x : arabic(x) ? signed(x) : `\u2066${x}\u2069`), bdi = x => (ar ? `<bdi dir="${arabic(x) ? 'rtl' : 'ltr'}" class="nw">${arabic(x) ? signed(x) : x}</bdi>` : `<span class="nw">${x}</span>`), int = v => G.format(v);
  const civil = d => { const t = new Date(Math.floor(d + 1e-9) * DAY); return [t.getUTCFullYear(), t.getUTCMonth(), t.getUTCDate()]; };
  const nameOf = x => (typeof x === 'string' ? x : x?.d !== undefined ? date(x.d) : x?.a !== undefined ? T.times(nameOf(x.a), nameOf(x.b)) : x?.key ? (x.key === 'value' && x.title ? x.title : T.names[x.key]) : T.column(x?.letter ?? ''));
  /** A date in words, as fine as the reports have it. */
  function date(d, { size = 'day', clock, fine, noYear } = {}, long = false) {
    const [y, m, k] = civil(d), end = noYear ? '' : ` ${y}`; if (size === 'year') return String(y); if (size === 'quarter') return T.q(Math.floor(m / 3) + 1, noYear ? null : y); if (size === 'month') return `${(long ? T.full : T.months)[m]}${end}`;
    const t = Math.round((d - Math.floor(d + 1e-9)) * 86400), two = x => String(Math.floor(x)).padStart(2, '0'); return `${k} ${T.months[m]}${end}${clock ? `, ${two(t / 3600)}:${two((t / 60) % 60)}${fine ? `:${two(t % 60)}` : ''}` : ''}`;
  }
  const say = (v, x, long) => (x === null || x === undefined ? T.blank : v.kind === 'date' ? date(x, v, long) : String(x));
  /** A number as exact as the reports write it. `sign` puts a plus before what is more. */
  const num = (x, f = {}, sign = false) => {
    if (x === null || x === undefined || Number.isNaN(x)) return '–'; const part = f.unit === '%', a = Math.abs(part ? x * 100 : x), whole = f.whole && a % 1 === 0, body = a >= 1e15 ? a.toPrecision(6) : a.toLocaleString('en-GB', { minimumFractionDigits: whole ? 0 : 2, maximumFractionDigits: whole ? 0 : a && a < 1 ? 4 : 2 });
    const u = part || f.points ? '' : f.unit ?? '', s = /[1-9]/.test(body) ? (x < 0 ? '−' : sign ? '+' : '') : ''; return `${s}${BEFORE.test(u) ? u : ''}${body}${part || f.points ? '%' : u && !BEFORE.test(u) ? ` ${u}` : ''}`;
  };
  const pct = x => { const v = x * 100, k = v >= 99.95 || v === 0 ? 0 : v < 9.95 || v > 99 ? 1 : 0; return `${k ? (v > 99 ? Math.floor(v * 10) / 10 : v).toFixed(1) : Math.round(v)}%`; };
  return { T, ar, auto, quote, bdi, iso, int, nameOf, civil, date, say, num, pct };
}
const pairName = (L, r, k) => { const p = r.pairs[k], x = r.a.cols[p.a]?.name, y = r.b.cols[p.b]?.name; return L.nameOf(typeof y === 'string' ? y : typeof x === 'string' ? x : y?.title ? y : x ?? y); };

/** What was done to read one file, as sentences. */
function told(L, t, side, fixed) {
  const { T, ar, auto, quote, bdi, int, nameOf, date, num } = L;
  const line = (l, leaf, all = l.length) => { const some = l.slice(0, 6), more = all - some.length; return (all === 1 ? T.inRow : T.inRows)(some.join(ar ? '، ' : ', ')) + (leaf !== undefined && t.leaves.length > 1 ? T.onSheet(auto(t.leaves[leaf])) : '') + (more > 0 ? T.andMore(int(more)) : ''); }, comma = ar ? '، ' : ', ', list = (l, most = 4) => l.slice(0, most).map(q => quote(nameOf(q))).join(comma) + (l.length > most ? T.andMore(int(l.length - most)) : '');
  const merged = []; for (const x of t.notes) { if (!T.did[x.k] || x.k === 'amount') continue; const o = x.leaf === undefined ? null : merged.find(y => y.k === x.k && y.leaf !== undefined && y.size === x.size); if (!o) merged.push({ ...x }); else { o.n = (o.n ?? 1) + (x.n ?? 1); if (o.cols && x.cols) o.cols = [...o.cols, ...x.cols.filter(c => !o.cols.includes(c))]; if (o.leaf !== x.leaf) o.rows = undefined; } } for (const x of merged) if (x.k === 'sumcol') x.n = x.cols.length;
  const out = merged.map(x => T.did[x.k]({ ...x, rows: x.rows ? (l => (ar ? l : l.charAt(0).toLowerCase() + l.slice(1)))(line(x.rows, x.leaf)) : '', title: x.title ? quote(x.title.slice(0, 60)) : '', show: list(x.show ?? []), cols: list(x.cols ?? []), col: x.col === undefined ? '' : quote(nameOf(x.col)) }));
  for (const x of t.notes) if (['badtotal', 'unread', 'error', 'unsaved', 'textnum', 'hidden', 'baddate'].includes(x.k)) { const c = x.k === 'badtotal' ? t.cols.find(q => q.name === x.col) : t.cols[x.col]; out.push(T.notes[x.k](x.n ?? 1, quote(nameOf(x.k === 'badtotal' ? x.col : c?.name ?? '')), { ...x, n: int(x.n ?? 1), says: x.says === undefined ? '' : bdi(esc(num(x.says, c))), sum: x.sum === undefined ? '' : bdi(esc(num(x.sum, c))), show: (x.show ?? []).map(v => quote(typeof v === 'number' ? date(v) : v)).join(comma) })[0]); }
  t.cols.forEach((c, k) => { if (c.kind === 'date' && c.order && !c.order.sure) out.push(`${T.notes.order(1, quote(nameOf(c.name)), { show: quote(c.order.show), mdy: c.order.as === 'mdy' })[0]} ${T.order[c.order.as]} ${c.backed ? T.turned : fixed ? '' : button(`turn:${side}:${k}`, T.turn[c.order.as], ' class="lnk"')}`); });
  return out;
}
const reading = (L, list) => `<section class="card c-read"><h3>${L.T.read}</h3>${list.map(([l, h]) => `${h ? `<h4>${h}</h4>` : ''}${l.length ? `<ul class="did">${l.map(x => `<li>${x}</li>`).join('')}</ul>` : `<p class="sub">${L.T.readNone}</p>`}`).join('')}</section>`;

/** Everything the page can say about the comparison `r`. `names` holds the names of the two files. */
export function view(r, names, lang, opt = {}) {
  const L = speak(lang), { T, ar, auto, quote, bdi, iso, int, nameOf, civil, date, say, num, pct } = L, F = r.fields, N = F.length, col = k => pairName(L, r, k), strong = k => `<b>${auto(col(k))}</b>`, V = k => values(r.a, r.b, r.pairs[k]), marked = F.map((_, j) => r.rows.changed.some(i => r.marks[i * N + j]));
  const kept = {}, keep = (k, make) => (kept[k] ??= make()), bad = r.changed + r.onlyA + r.onlyB, met = r.same + r.changed > 0 || !r.all, W = j => keep(`w${j}`, () => where(r, j)), why = keep('why', () => causes(r));
  const sums = F.flatMap((f, j) => (f.kind === 'number' && f.how === 'sum' ? [j] : [])), main = sums.find(j => !r.totals[j].ok) ?? sums.find(j => W(j).length) ?? sums[0] ?? null;
  const first = { ...START, tab: r.changed ? 'changed' : r.onlyA ? 'onlyA' : r.onlyB ? 'onlyB' : 'same' }, small = (l, most, f) => [...l.slice(0, most).map(f), ...(l.length > most ? [T.more(int(l.length - most))] : [])];

  /* What was compared, and how to change it */
  const own = (t, side) => t.cols.flatMap((c, k) => (c.kind === 'empty' || (typeof c.name !== 'string' && !c.letter && c.name?.key !== 'value') || r.pairs.some(p => p[side] === k) ? [] : [k]));
  const lone = { a: own(r.a, 'a'), b: own(r.b, 'b') }, left = r.pairs.flatMap((p, k) => (r.keys.includes(k) || F.some(f => f.pair === k) || (typeof r.a.cols[p.a].name !== 'string' && typeof r.b.cols[p.b].name !== 'string') ? [] : [k]));
  const bar = () => `<div class="bi-f cm-by"><p>${r.keys.length ? T.by(r.keys.map(strong)) : T.noKey} ${N ? T.vals(small(F, 6, f => strong(f.pair))) : T.noVals}${r.extraA || r.extraB ? ` ${T.extra(r.extraA && bdi(int(r.extraA)), r.extraB && bdi(int(r.extraB)))}` : ''}${left.length ? ` ${T.leftOut(small(left, 4, k => auto(col(k))))}` : ''}${lone.a.length ? ` ${T.colsA(T.and(small(lone.a, 4, k => auto(nameOf(r.a.cols[k].name)))))}` : ''}${lone.b.length ? ` ${T.colsB(T.and(small(lone.b, 4, k => auto(nameOf(r.b.cols[k].name)))))}` : ''}</p></div>`;
  const tick = (kind, k, on) => `<label class="tick"><input type="checkbox" data-${kind}="${k}"${on ? ' checked' : ''} autocomplete="off"> ${auto(col(k))}</label>`;
  const settings = s => {
    const free = r.pairs.map((_, k) => k), hand = r.a.cols.flatMap((c, k) => { const p = r.pairs.find(q => q.a === k); return c.kind === 'empty' || (!p && !lone.a.includes(k)) || p?.by === 'name' || (!p && !lone.b.length) ? [] : [[k, p]]; }).slice(0, 40), alias = r.pairs.flatMap((p, k) => (p.alias ?? []).map((q, i) => [k, i, q]));
    return `<form class="bi-set cm-set"${s.set ? '' : ' hidden'}><fieldset><legend>${T.keys}</legend>${free.filter(k => V(k).ids).map(k => tick('key', k, r.keys.includes(k))).join('')}</fieldset><fieldset><legend>${T.fields}</legend>${free.filter(k => !r.keys.includes(k)).map(k => tick('field', k, F.some(f => f.pair === k))).join('')}</fieldset>${hand.length ? `<fieldset class="cm-p"><legend>${T.same2}</legend>${hand.map(([k, p]) => `<label>${auto(nameOf(r.a.cols[k].name))}<select data-pair="${k}" data-v="${p ? p.b : ''}" autocomplete="off"><option value=""${p ? '' : ' selected'}>${T.noPair}</option>${r.b.cols.map((c, j) => (lone.b.includes(j) || p?.b === j ? `<option value="${j}"${p?.b === j ? ' selected' : ''}>${esc(nameOf(c.name))}</option>` : '')).join('')}</select></label>`).join('')}</fieldset>` : ''}${alias.length ? `<fieldset class="bi-chips">${alias.map(([k, i, q]) => button(`split:${k}:${i}`, `${T.one(auto(q[0]), auto(q[1]))} ${icon('x')}`, ` title="${T.remove}"`)).join('')}</fieldset>` : ''}<label>${T.tol}<input data-tol value="${r.tolerance}" inputmode="decimal" size="7" autocomplete="off"></label>${button('set', T.done, ' class="mo-b"')}</form>`;
  };

  /* The four kinds of rows, the totals, and where the gap is */
  const cards = s => `<div class="bi-k n4">${['same', ...TABS.slice(0, 3)].map(t => `<div class="k${s.tab === t ? ' on' : ''}${t !== 'same' && r[t] ? ' off' : ''}">${button(`tab:${t}`, T.tab[t], ` class="k-t" aria-pressed="${s.tab === t}"`)}<b class="k-n">${bdi(int(r[t]))}</b><p><span>${r.all ? T.of(bdi(pct(r[t] / r.all))) : ''}</span></p></div>`).join('')}</div>`;
  const cell = (f, x) => bdi(esc(num(x, f))), called = f => (f.how === 'mean' ? T.mean(auto(col(f.pair))) : auto(col(f.pair)));
  const totals = j => {
    const same = `<span class="cm-ok">${icon('ok')}${T.equal}</span>`, line = (head, x, y, g, on) => `<tr${on ? ' class="on"' : ''}><th scope="row">${head}</th><td class="r">${x}</td><td class="r">${y}</td><td class="r">${g}</td></tr>`;
    return `<section class="card c-tot"><h3>${T.totals}</h3><table class="tb"><thead><tr><th scope="col">${T.col.number}</th><th scope="col" class="r">${T.col.old}</th><th scope="col" class="r">${T.col.fresh}</th><th scope="col" class="r">${T.col.gap}</th></tr></thead><tbody>${line(T.rowsN, bdi(int(r.a.n)), bdi(int(r.b.n)), r.a.n === r.b.n ? same : `<b class="dn">${bdi(num(r.b.n - r.a.n, { whole: true }, true))}</b>`)}${F.map((f, i) => { if (f.kind !== 'number') return ''; const t = r.totals[i], can = sums.length > 1 && sums.includes(i); return line(can ? button(`field:${f.pair}`, called(f), ` aria-pressed="${i === j}" title="${esc(T.look(col(f.pair)))}"`) : called(f), cell(f, t.a), cell(f, t.b), t.ok ? same : `<b class="dn">${bdi(esc(num(Number.isNaN(t.gap) ? NaN : t.gap, f, true)))}</b>`, can && i === j); }).join('')}</tbody></table></section>`;
  };
  const partName = (w, x, long = true) => (x.name === null ? T.blank : w.kind === 'date' ? date(x.name, w, long) : String(x.name));
  const gapCard = (s, j) => {
    if (j === null || !met) return ''; const f = F[j], l = W(j), w = l.find(x => x.pair === s.by) ?? l[0], name = auto(col(f.pair)); if (!w) return bad ? '' : `<section class="card c-gap"><h3>${T.where(name)}</h3><p class="sub">${T.noWhere(name)}</p></section>`;
    const p = w.list, at = x => auto(partName(w, x)), share = n => p.slice(0, n).reduce((a, x) => a + Math.abs(x.gap), 0) / w.all, text = p.length === 1 ? T.all(at(p[0])) : share(1) >= 0.5 ? T.most(bdi(pct(share(1))), at(p[0])) : w.need <= 3 ? T.some(bdi(pct(share(w.need))), p.slice(0, w.need).map(at)) : T.wide(bdi(int(p.length)));
    const tool = l.length > 1 ? `<label class="pk"><span class="vh">${T.split}</span><select data-set="by" data-v="${w.pair}" autocomplete="off">${l.map(x => `<option value="${x.pair}"${x === w ? ' selected' : ''}>${esc(col(x.pair))}</option>`).join('')}</select></label>` : '';
    return `<section class="card c-gap"><div class="cap"><h3>${T.where(name)}</h3>${tool}</div><p class="sub">${text}</p>${timeline(s, f, w) ?? ranking(s, f, w)}</section>`;
  };
  const tip = (f, w, x, o) => { const [a, b] = o(x.id); return esc([partName(w, x), ...[num(a, f), num(b, f), num(x.gap, f, true)].map((q, i) => T.tip[i](iso(q)))].join('\n')); }, chosen = (s, w, id) => s.only?.pair === w.pair && s.only.id === id;
  /** What each report has in one part, for the words beside the pointer. */
  const levels = (f, w) => keep(`l${f.pair}|${w.pair}`, () => { const v = V(w.pair), m = new Map(), n = r.a.n + r.b.n, to = v.short?.to; for (let i = 0; i < n; i++) { const x = f.v.data[i]; if (Number.isNaN(x)) continue; const id = to ? to[v.ids[i]] : v.ids[i]; let q = m.get(id); if (!q) m.set(id, (q = [0, 0])); q[i < r.a.n ? 0 : 1] += x; } return id => m.get(id) ?? [NaN, NaN]; });
  const ranking = (s, f, w) => {
    const most = 10, list = w.list.slice(0, w.list.length === most + 1 ? most + 1 : most), rest = w.list.slice(list.length), top = Math.abs(list[0].gap), at = levels(f, w), wide = x => ((Math.abs(x) / top) * 50).toFixed(1), left = rest.reduce((a, x) => a + x.gap, 0);
    const inner = (n, g) => `<span dir="auto">${n}</span><i class="${g > 0 ? 'p' : 'n'}"><u style="width:${Math.min(50, +wide(g))}%"></u></i><b>${bdi(esc(num(g, f, true)))}</b>`;
    return `<div class="dv">${list.map(x => button(`only:${w.pair}:${x.id}`, inner(esc(partName(w, x)), x.gap), ` data-tip="${tip(f, w, x, at)}" aria-pressed="${chosen(s, w, x.id)}"`)).join('')}${rest.length ? `<div class="rest">${inner(T.others(int(rest.length)), left)}</div>` : ''}</div>`;
  };
  /** A gap that has dates stands in the order of time. */
  const timeline = (s, f, w) => {
    if (w.kind !== 'date' || w.clock) return null; const v = V(w.pair), list = (v.short?.list ?? v.list).filter(x => x !== null), step = { day: 1, month: 1, quarter: 3, year: 12 }[w.size], slot = d => (w.size === 'day' ? d : Math.floor((new Date(d * DAY).getUTCFullYear() * 12 + new Date(d * DAY).getUTCMonth()) / step)), begin = k => (w.size === 'day' ? k : Date.UTC(0, 0, 1) / DAY && Date.UTC(Math.floor((k * step) / 12), (k * step) % 12, 1) / DAY);
    let lo = Infinity, hi = -Infinity; for (const d of list) { const k = slot(d); if (k < lo) lo = k; if (k > hi) hi = k; } const n = hi - lo + 1; if (n < 3 || n > 72 || w.list.some(x => x.name === null)) return null;
    const by = new Map(w.list.map(x => [slot(x.name), x])), g = [...by.values()].map(x => x.gap), up = Math.max(0, ...g), dn = Math.max(0, ...g.map(x => -x)), whole = (up + dn) * 1.16, zero = ((dn ? dn + 0.1 * (up + dn) : 0) / whole) * 100, h = x => (Math.abs(x) / whole) * 100, at = levels(f, w), start = Math.min(...by.keys()), axis = by.size > 4 ? ticks(-dn, up).filter(q => q) : [], foot = feet(w.size, lo, n, i => civil(begin(lo + i)), ar ? 'ar' : 'en', w.noYear), short = x => { const a = Math.abs(f.unit === '%' ? x * 100 : x), t = a >= 999500 ? `${(a / 1e6).toFixed(a >= 9.95e6 ? 1 : 2)}M` : a >= 9995 ? `${Math.round(a / 1e3)}K` : null; return t ? `${x < 0 ? '−' : '+'}${BEFORE.test(f.unit) ? f.unit : ''}${t}` : num(x, { ...f, unit: BEFORE.test(f.unit) || f.unit === '%' ? f.unit : '' }, true); };
    const most = tops(Array.from({ length: n }, (_, i) => by.get(lo + i)?.gap ?? 0), w.list.slice(0, n <= 14 ? 4 : 2).map(x => [slot(x.name) - lo, short(x.gap)]));
    return `<div class="cols tc cm-tl${axis.length ? '' : ' no'}" dir="ltr" role="group" aria-label="${esc(T.where(col(f.pair)))}" style="--n:${n}"><div class="plot"><i class="g z" style="bottom:${zero.toFixed(2)}%">${axis.length ? '<b>0</b>' : ''}</i>${axis.map(q => `<i class="g" style="bottom:${(zero + (q / whole) * 100).toFixed(2)}%"><b>${esc(tidy(q, f))}</b></i>`).join('')}</div>${Array.from({ length: n }, (_, i) => {
      const k = lo + i, d = begin(k), x = by.get(k), [y, m] = civil(d), name = date(d, w); if (!x) return `<span class="col none"><span class="bar"></span>${foot(i)}</span>`;
      // The name of a bar starts with the words that stand on it and under it
      const brief = short(x.gap), full = num(x.gap, f, true), said = `${brief} ${ar && (w.size === 'month' || w.size === 'quarter') ? `${w.size === 'month' ? m + 1 : m / 3 + 1}${w.noYear ? '' : ` ${y}`}، ` : ''}${name}${brief === full ? '' : `: ${full}`}`;
      return button(`only:${w.pair}:${x.id}`, `<span class="bar"><i style="${x.gap > 0 ? `bottom:${zero.toFixed(2)}%` : `bottom:${(zero - h(x.gap)).toFixed(2)}%`};height:${h(x.gap).toFixed(2)}%"${x.gap < 0 ? ' class="m"' : ''}></i>${most.get(i) ? `<b class="${most.get(i).trim()}" style="${x.gap < 0 && up ? `top:${(100 - zero + h(x.gap)).toFixed(2)}%` : `bottom:${(zero + (x.gap > 0 ? h(x.gap) : 0)).toFixed(2)}%`}">${esc(short(x.gap))}</b>` : ''}</span> ${foot(i)}`, ` class="col in" tabindex="${k === start ? 0 : -1}" data-tip="${tip(f, w, x, at)}" aria-pressed="${chosen(s, w, x.id)}" aria-label="${esc(said)}"`);
    }).join('')}</div>`;
  };

  /* The cause, in sentences */
  const reasons = (s, j) => {
    const list = why.flatMap(x => {
      const k = x.pair, side = x.side === 'a' || x.side === undefined, c = x.own !== undefined ? quote(nameOf((x.side === 'a' ? r.a : r.b).cols[x.own].name)) : k !== undefined ? quote(col(k)) : '', f = x.field === undefined ? null : F[x.field], v = x.names ? { kind: x.kind, size: x.size, clock: x.clock, noYear: x.noYear } : null, val = v && T.and(x.names.map(n => (n === null ? T.blank : quote(say(v, n, true)))), 'or'), blank = v && x.names.length === 1 && x.names[0] === null, d = q => bdi(esc(date(q, x, true))), base = { ...x, n: int(x.n ?? 0), of: int(x.of ?? 0), old: side, col: c, val, blank, field: f && quote(col(f.pair)) };
      const go = (t, more = '') => button(`tab:${t}`, T.showRows, ` class="mo-b"${more}`);
      if (x.k === 'period') return [[T.cause.period({ ...base, far: d(x.far), other: d(x.other) }), go(side ? 'onlyA' : 'onlyB')]];
      if (x.k === 'apart') return [[T.cause.apart({ a: bdi(esc(T.span(date(x.a[0], x), date(x.a[1], x)))), b: bdi(esc(T.span(date(x.b[0], x), date(x.b[1], x)))) }), '']];
      if (x.k === 'names') { const twin = new Set(x.alike.flatMap(q => q.names)), a = x.a.filter(n => !twin.has(n)), b = x.b.filter(n => !twin.has(n)), l = q => T.and(small(q, 4, n => quote(n))); return [...x.alike.slice(0, 8).map(q => [T.cause.twin(quote(q.names[0]), quote(q.names[1]), q.numbers), button('join', T.twinB, ` class="mo-b" data-join="${esc(JSON.stringify([k, ...q.names]))}"`)]), ...(a.length || b.length ? [[T.cause.names({ a: l(a), b: l(b), col: c }), a.length ? go('onlyA') : go('onlyB')]] : [])]; }
      if (x.k === 'filter') return [[T.cause.filter(base), go(side ? 'onlyA' : 'onlyB')]];
      if (x.k === 'twice') { const q = x.like; return [[T.cause.twice({ ...base, gap: bdi(esc(num(x.gap, f))), val: q && q.names[0] !== null && q.names.length === 1 && q.n === q.of ? quote(say(q, q.names[0], true)) : '', col: q ? quote(q.own !== undefined ? nameOf((x.side === 'a' ? r.a : r.b).cols[q.own].name) : col(q.pair)) : '' }), go('changed')]]; }
      if (x.k === 'factor') { const up = x.by > 1, n = x.neat ? (up ? x.by : 1 / x.by) : x.by; return [[T.cause.factor({ ...base, up, by: x.neat ? int(Math.round(n)) : bdi(+n.toPrecision(4)) }), go('changed')]]; }
      // The chart beside it says the same
      if (x.k === 'part') { const w = j === null ? null : W(j)[0]; if (w && w.pair === k && w.list.length <= 2 && x.names.length === 1) return []; return [[T.cause.part(base), button(`only:${k}:${x.ids[0]}`, T.showRows, ' class="mo-b"')]]; }
      if (x.k === 'zeros') return [[T.cause.zeros({ n: int(x.a + x.b) }), '']];
      return [[T.cause[x.k](base), ['sign', 'round'].includes(x.k) ? go('changed') : '']];
    });
    return list.length ? `<section class="card c-why"><h3>${T.causes}</h3><ul class="say">${list.map(([t, b]) => `<li>${t}${b ? `<div class="row2">${b}</div>` : ''}</li>`).join('')}</ul></section>` : '';
  };

  const read = () => reading(L, [['a', T.oldR], ['b', T.newR]].map(([q, h]) => [keep(`r${q}`, () => told(L, r[q], q, opt.fixed)), h]));

  /* The rows */
  const count = (s, tab) => (s.only || s.find ? keep(`n${JSON.stringify([tab, s.only, s.find])}`, () => sift(r, tab, s.only, s.find).length) : r[tab]);
  const cap = x => x.charAt(0).toUpperCase() + x.slice(1), table = (s, j) => {
    const tab = s.tab, field = j ?? Math.max(0, F.findIndex(f => f.kind === 'number')), list = keep(`p${JSON.stringify([tab, field, s.sort, s.up, s.only, s.find])}`, () => pick(r, { tab, field, by: s.sort === 'g' ? r.keys.length + 1 : s.sort, up: s.up, only: s.only, find: s.find })), pages = Math.max(1, Math.ceil(list.length / PAGE)), page = Math.min(s.page, pages - 1), K = r.keys.map(k => V(k)), changed = tab === 'changed', several = changed && marked.filter(Boolean).length > 1, one = changed && !several ? marked.indexOf(true) : -1;
    const by = s.sort ?? (tab === 'same' ? null : 'g'), head = (k, x, r2 = '') => `<th scope="col"${r2 ? ' class="r"' : ''} aria-sort="${by === k ? (s.up ? 'ascending' : 'descending') : 'none'}">${button(`sort:${k === 'g' ? k : r.keys[k]}`, `${x}${by === k ? `<span aria-hidden="true">${s.up ? '↑' : '↓'}</span>` : ''}`)}</th>`, plain = (x, r2 = '') => `<th scope="col"${r2 ? ' class="r"' : ''}>${x}</th>`, shown = F.slice(0, 12);
    const val = (f, x) => (x === undefined ? '' : x === null ? `<span class="mt">${f.kind === 'number' ? T.blankC : T.blank}</span>` : Array.isArray(x) ? x.slice(0, 3).map(w => auto(say(f.v, w))).join(ar ? '، ' : ', ') + (x.length > 3 ? T.andMore(int(x.length - 3)) : '') : f.kind === 'number' ? cell(f, x) : auto(say(f.v, x)));
    const lines = list.slice(page * PAGE, (page + 1) * PAGE).map(k => {
      const w = row(r, k), at = [[w.ra, w.la, r.a], [w.rb, w.lb, r.b]].filter(q => q[0] !== null).map(([n, leaf, t]) => (leaf !== null && t.leaves.length > 1 ? `${auto(leaf)} ` : '') + int(n)).join(' <span>/</span> '), times = [[w.na, T.inOld], [w.nb, T.inNew]].filter(q => q[0] > 1).map(([n, t]) => `${T.times(int(n))} (${t})`).join(ar ? '، ' : ', '), off = changed ? w.cells.flatMap((c, i) => (c.off ? [i] : [])) : [], span = changed && off.length > 1 ? ` rowspan="${off.length}"` : '', key = `<td class="ln"${span}>${at}</td>${w.key.map((x, i) => `<td${span}${K[i].kind === 'date' ? ' class="nw"' : ''}>${x === null ? `<span class="mt">${T.blank}</span>` : auto(say(K[i], x))}${i === 0 && times ? `<small>${times}</small>` : ''}</td>`).join('')}`;
      if (!changed) return `<tr>${key}${shown.map((f, i) => { const c = w.cells[i]; return `<td${f.kind === 'number' ? ' class="r"' : ''}>${val(f, tab === 'onlyB' || (tab === 'same' && c.a === undefined) ? c.b : c.a)}</td>`; }).join('')}</tr>`;
      return off.map((i, q) => { const f = F[i], c = w.cells[i], g = f.kind === 'number' ? ' class="r"' : ''; return `<tr${off.length > 1 && q < off.length - 1 ? ' class="on2"' : ''}>${q ? '' : key}${several ? `<td>${auto(col(f.pair))}</td>` : ''}<td${g}>${val(f, c.a)}</td><td${g}>${val(f, c.b)}</td><td class="r">${f.kind === 'number' ? `<b class="dn">${bdi(esc(num(gapOf(r, i, k), f, true)))}</b>` : ''}</td></tr>`; }).join('');
    });
    const num1 = one < 0 ? '' : F[one].kind === 'number' ? 'r' : '', only = s.only && (() => { const v = V(s.only.pair), l = v.short?.list ?? v.list; return `${col(s.only.pair)}: ${l[s.only.id] === null || l[s.only.id] === undefined ? T.blank : say({ ...v, size: v.short ? 'month' : v.size, clock: v.clock && !v.short }, l[s.only.id], true)}`; })();
    const heads = [`${T.col.row}${changed && r.a.n && r.b.n ? ` <small>${T.inOld} / ${T.inNew}</small>` : ''}`].map(x => `<th scope="col" class="ln">${x}</th>`).join('') + r.keys.map((k, i) => head(i, auto(col(k)))).join('') + (changed ? `${several ? plain(T.col.what) : ''}${plain(one < 0 ? T.col.old : cap(T.csv.old(auto(col(F[one].pair)))), num1)}${plain(one < 0 ? T.col.fresh : cap(T.csv.fresh(auto(col(F[one].pair)))), num1)}${j === null ? plain(T.col.gap, 'r') : head('g', T.col.gap, 'r')}` : shown.map((f, i) => (i === j ? head('g', auto(col(f.pair)), 'r') : plain(auto(col(f.pair)), f.kind === 'number' ? 'r' : ''))).join(''));
    return `<section class="card c-table" id="cm-rows"><div class="tb-h"><h3>${T.title[tab]}</h3><div class="seg" role="group">${TABS.map(t => button(`tab:${t}`, `${T.short[t]} <span>${bdi(int(count(s, t)))}</span>`, ` aria-pressed="${t === tab}"`)).join('')}</div>${r.keys.length ? `<label class="find">${icon('find')}<input type="search" data-find value="${esc(s.find)}" placeholder="${esc(T.find)}" aria-label="${esc(T.find)}" autocomplete="off" spellcheck="false"></label>` : ''}</div>${only ? `<div class="bi-chips">${button('all', `${auto(only)} ${icon('x')}`, ` title="${T.remove}"`)}</div>` : ''}${lines.length ? `<div class="tb-s" tabindex="0" role="group" aria-label="${T.title[tab]}"><table class="tb rowsof${changed && F.some(f => f.kind === 'number') ? ' chg' : ''}"><thead><tr>${heads}</tr></thead><tbody>${lines.join('')}</tbody></table></div>` : `<p class="empty">${T.none}</p>`}${pages > 1 ? `<div class="tb-f"><span>${T.page(int(page + 1), int(pages))}</span>${button('page:-1', icon('prev'), ` aria-label="${T.prevP}"${page ? '' : ' disabled'}`)}${button('page:1', icon('next'), ` aria-label="${T.nextP}"${page < pages - 1 ? '' : ' disabled'}`)}</div>` : ''}</section>`;
  };

  const top = (h, more = '') => `<div class="bi-top"><div class="bi-name"><h2 tabindex="-1">${h}</h2><span>${T.files(auto(names.a), auto(names.b))}</span></div><div class="bi-act">${more}${button('set', `${icon('set')}<span>${T.set}</span>`, ' class="wd"')}</div></div>`;
  function html(s) {
    if (!r.pairs.length) return `${top(T.noPairs)}${settings({ ...s, set: true })}<div class="bi-body"><section class="card"><p>${T.noPairsSay}</p></section>${read()}</div>`;
    const j = s.field ?? main, head = met ? (bad ? T.head(int(bad)) : T.headOk) : T.noRows, gap = gapCard(s, j), text = reasons(s, j);
    return `${top(head, bad ? button('csv', `${icon('save')}<span>${T.save}</span>`, ' class="wd"') : '')}${bar()}${settings(s)}<div class="bi-body">${met ? '' : `<div class="bi-warn"><p>${T.noRowsSay}</p>${button('set', T.set)}</div>`}${cards(s)}<div class="cm-two${gap ? '' : ' one'}"><div class="cm-l">${totals(j)}${text}${gap ? read() : ''}</div>${gap || read()}</div>${table(s, j)}</div>`;
  }
  return { T, first, html, count, head: () => (met ? (bad ? T.head(int(bad)) : T.headOk) : T.noRows), main };
}

/** One report is there, the other one is not. */
export function half(t, side, name, lang) {
  const L = speak(lang), { T, auto, bdi, int } = L, l = t.cols.filter(c => c.kind !== 'empty'), two = t.sheets.length > 1;
  return `<div class="bi-top"><div class="bi-name"><h2 tabindex="-1">${T.half[side]}</h2><span>${auto(name)}: ${T.nRows(bdi(int(t.n)), t.n)}${T.comma}${T.nCols(int(l.length))}</span></div></div><div class="bi-body">${two ? `<div class="bi-warn cm-note"><p>${T.twoSay(int(t.sheets.length))}</p>${button('two', T.two)}</div>` : ''}${reading(L, [[told(L, t, side)]])}</div>`;
}

/** The whole result as sheets of an Excel file. */
export function sheets(r, names, lang) {
  const L = speak(lang), { T, nameOf, date, say } = L, D = T.xl, col = k => pairName(L, r, k), K = r.keys.map(k => values(r.a, r.b, r.pairs[k])), F = r.fields, quoted = u => `"${u.replace(/"/g, '""')}"`;
  const form = f => { const n = f.whole ? '#,##0' : '#,##0.00', u = f.unit; return u === '%' ? '0.00%' : f.points ? `${n}"%"` : u ? (BEFORE.test(u) ? `${quoted(u)}${n}` : `${n}${quoted(` ${u}`)}`) : n; };
  const day = (v, d) => (d === null || d === undefined ? null : v.noYear || v.size === 'quarter' ? date(d, v) : v.size === 'year' ? { v: +date(d, v), f: '0' } : { v: d + 25569, f: v.size === 'month' ? 'mmm yyyy' : v.clock ? `yyyy-mm-dd hh:mm${v.fine ? ':ss' : ''}` : 'yyyy-mm-dd' });
  const one = (v, x) => (x === null || x === undefined ? null : v.kind === 'date' ? day(v, x) : String(x)), cell = (f, x) => (x === null || x === undefined || Number.isNaN(x) ? null : f.kind === 'number' ? { v: x, f: form(f) } : Array.isArray(x) ? x.slice(0, 20).map(w => (w === null ? T.blank : say(f.v, w))).join('; ') + (x.length > 20 ? T.andMore(L.int(x.length - 20)) : '') : one(f.v, x)), int = v => ({ v, f: '#,##0' });
  function *rows() { for (const w of lines(r)) yield [T.tab[w.tab], ...w.key.map((x, i) => one(K[i], x)), ...w.cells.flatMap((c, j) => { const f = F[j]; return [cell(f, c.a), cell(f, c.b), ...(f.kind === 'number' ? [w.tab === 'changed' ? cell(f, +gapOf(r, j, w.k).toPrecision(12)) : null] : [])]; }), ...[w.ra, w.rb].map(x => (x ? { v: x, f: '0' } : null))]; }
  const R = v => ({ v, right: true }), number = v => v.kind === 'date' && !v.noYear && v.size !== 'quarter';
  const total = [[T.oldR, names.a], [T.newR, names.b], [T.keys, r.keys.map(col).join(', ') || D.order], [T.tol, { v: r.tolerance, f: 'General' }], [], { bold: [T.rowsN, R(D.count)] }, ...['same', ...TABS.slice(0, 3)].map(t => [T.tab[t], int(r[t])]), [], { bold: [T.totals, ...[T.col.old, T.col.fresh, T.col.gap].map(R)] }, [T.rowsN, int(r.a.n), int(r.b.n), int(r.b.n - r.a.n)], ...F.flatMap((f, j) => (f.kind === 'number' ? [[f.how === 'mean' ? T.mean(col(f.pair)) : col(f.pair), cell(f, r.totals[j].a), cell(f, r.totals[j].b), cell(f, Number.isNaN(r.totals[j].gap) ? null : +r.totals[j].gap.toPrecision(12))]] : []))];
  const head = [T.result, ...r.keys.map((k, i) => (number(K[i]) ? R(col(k)) : col(k))), ...F.flatMap(f => { const n = col(f.pair), l = [T.csv.old(n), T.csv.fresh(n), ...(f.kind === 'number' ? [T.csv.gap(n)] : [])]; return f.kind === 'number' || number(f.v) ? l.map(R) : l; }), R(T.csv.oldRow), R(T.csv.newRow)], wide = h => Math.max(11, Math.min(40, (h.v ?? h).length + 5));
  return [{ name: D.sum, rows: total, widths: [36, 24, 24, 18] }, { name: D.rows, head, rows: rows(), widths: [22, ...K.map((v, i) => (v.kind === 'date' ? 18 : Math.max(20, wide(head[i + 1])))), ...head.slice(1 + K.length).map(wide)] }];
}
