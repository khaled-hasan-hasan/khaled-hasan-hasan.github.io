// Draws the dashboard as HTML text from the filters and the answers. No DOM here, so the same code
// writes the first picture into the page when the site is built, and redraws it in the browser.

import { WORDS } from './words.js';
import { MAP } from './map.js';
import { symbol, ground, nice } from './pics.js';
import { MONTHS, SIZES, PRICES, BINS } from './engine.js';

export const START = { view: 'overview', measure: 'net', from: 12, to: 23, country: null, group: null, who: null, size: null, price: null, week: null, hour: null, product: null, customer: null, with: 0, more: false, change: 'countries', focus: null, play: false, find: '', by: 'net', up: false, page: 0, item: null };
export const MEASURES = ['net', 'orders', 'average', 'buyers', 'cancelled', 'units'];
const FILTERS = ['country', 'group', 'who', 'size', 'price', 'week', 'hour', 'product', 'customer'], MORE = ['size', 'price', 'week', 'hour'];
const CUT = 24; // December 2011 holds nine days only
const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const set = v => v !== undefined && v !== null && v !== '';
const sum = a => a.reduce((x, y) => x + y, 0);
const G = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 0 });
const ICON = {
  link: '<path d="M9 15l6-6M10.500 6.500l2-2a4.500 4.500 0 0 1 6.500 6.500l-2 2M13.500 17.500l-2 2a4.500 4.500 0 0 1-6.500-6.500l2-2"/>', full: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>', less: '<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>',
  play: '<path d="M7 4.500v15l12-7.500z" fill="currentColor"/>', stop: '<path d="M7 5v14M17 5v14" stroke-width="4"/>', prev: '<path d="M15 5l-7 7 7 7"/>', next: '<path d="M9 5l7 7-7 7"/>', x: '<path d="M6 6l12 12M18 6L6 18"/>', save: '<path d="M12 4v11M7 11l5 5 5-5M4 20h16"/>', find: '<circle cx="11" cy="11" r="6.500"/><path d="M16 16l5 5"/>',
};
const icon = k => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true">${ICON[k]}</svg>`;

export function view(lang, names, opt = {}) {
  const T = WORDS[lang], ar = lang === 'ar', and = ar ? '، ' : ', ', used = new Map();
  const bdi = t => (ar ? `<bdi dir="ltr">${t}</bdi>` : t);
  const sign = v => (v < 0 ? '−' : '');
  // Money arrives in thousandths of a pound
  const full = v => sign(Math.round(v / 1e3)) + '£' + G.format(Math.abs(Math.round(v / 1e3)));
  const short = v => { const a = Math.abs(v) / 1e3; return sign(v) + '£' + (a >= 9.995e6 ? (a / 1e6).toFixed(1) + 'M' : a >= 999500 ? (a / 1e6).toFixed(2) + 'M' : a >= 99950 ? G.format(a / 1e3) + 'K' : a >= 9995 ? (a / 1e3).toFixed(1) + 'K' : G.format(a)); };
  const pence = v => '£' + (Math.abs(v) / 1e3).toLocaleString('en-GB', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const int = v => (Math.round(v) < 0 ? '−' : '') + G.format(Math.abs(Math.round(v)));
  const pct = (x, d) => { const v = x * 100, k = d ?? (Math.abs(v) < 9.95 ? 1 : 0); return (v < 0 && v.toFixed(k) !== (0).toFixed(k) && v.toFixed(k) !== '-' + (0).toFixed(k) ? '−' : '') + (Math.abs(v) >= 1000 ? G.format(Math.abs(v)) : Math.abs(v).toFixed(k)) + '%'; };
  const tidy = v => { const a = Math.abs(v); return a >= 1e6 ? (a / 1e6).toFixed(2) + 'M' : a >= 99950 ? G.format(a / 1e3) + 'K' : G.format(a); };
  const year = m => 2009 + Math.floor((m + 11) / 12), mi = m => (m + 11) % 12;
  const month = m => `${T.full[mi(m)]} ${year(m)}`, mon = m => `${T.months[mi(m)]} ${year(m)}`;
  const foot = m => `<span class="mo">${ar ? mi(m) + 1 : T.months[mi(m)]}</span>${mi(m) === 0 || m === 0 ? ` <span class="yr">${year(m)}</span>` : ''}`;
  const tag = m => (ar ? `${mi(m) + 1} ${year(m)}، ${T.full[mi(m)]}` : mon(m)); // the name of a bar starts with the words under it
  const spanOf = s => (s.from === s.to ? month(s.from) : ar ? `من ${month(s.from)} إلى ${month(s.to)}` : `${mon(s.from)} to ${mon(s.to)}`);
  const day = (d, long) => { const x = new Date(Date.UTC(2009, 11, 1 + d)); return `${long ? T.weekdays[(x.getUTCDay() + 6) % 7] + ' ' : ''}${x.getUTCDate()} ${long ? T.full[x.getUTCMonth()] : T.months[x.getUTCMonth()]} ${x.getUTCFullYear()}`; };
  const land = k => T.countryNames[names.countries[k]] ?? names.countries[k];
  const pile = g => T.groupNames?.[g] ?? names.groupNames[g];
  const label = p => { const [code, name] = names.products[p] ?? ['', '']; return name ? nice(name) : code; };
  const product = p => (ar ? `<bdi dir="ltr">${esc(label(p))}</bdi>` : esc(label(p)));
  const raw = p => names.products[p]?.[1] || 'BOX';
  const pic = (p, cls = '') => { used.set(p, raw(p)); return `<svg class="pic ${cls}" style="background:${ground(raw(p))}" aria-hidden="true"><use href="#p${p}"/></svg>`; };
  const button = (act, body, more = '') => `<button type="button" data-do="${act}"${more}>${body}</button>`;
  const say = t => ` aria-label="${esc(t)}" title="${esc(t)}"`;

  /* The measures */
  const FORM = {
    net: { series: r => r.months.net, now: t => t.net, show: short, exact: full },
    orders: { series: r => r.months.orders, now: t => t.orders, show: tidy, exact: int },
    average: { series: r => r.months.net.map((v, m) => (r.months.orders[m] ? v / r.months.orders[m] : 0)), now: t => (t.orders ? t.net / t.orders : null), of: 'orders', show: v => full(v), exact: pence },
    buyers: { series: r => r.months.buyers, now: t => t.buyers, show: tidy, exact: int },
    cancelled: { series: r => r.months.gone.map((v, m) => (r.months.sold[m] ? v / r.months.sold[m] : 0)), now: t => (t.sold ? t.gone / t.sold : null), of: 'sold', show: v => pct(v, 1), exact: v => pct(v, 1), points: true },
    units: { series: r => r.months.units, now: t => t.units, show: tidy, exact: int },
  };
  /** An average or a share of nothing is a dash, not a zero. */
  const told = (k, v, how = 'show') => (v === null ? '–' : FORM[k][how](v));
  const monthly = (k, r) => { const f = FORM[k], v = f.series(r); return f.of ? v.map((x, m) => (r.months[f.of][m] ? x : null)) : v; };
  /** The change against a year before, as a small mark with an arrow. More cancellations are never good news. */
  const change = (a, b, { points = false, bad = false } = {}) => {
    if (a === null || b === null) return '';
    const d = points ? (a - b) * 100 : b > 0 ? (a / b - 1) * 100 : null;
    if (d === null) return '';
    const flat = Math.abs(d) < 0.05, good = bad ? d < 0 : d > 0, t = points ? `${Math.abs(d).toFixed(1)} ${T.points}` : d > 999 ? `×${a / b < 99.95 ? (a / b).toFixed(1) : G.format(a / b)}` : `${Math.abs(d).toFixed(Math.abs(d) < 9.95 ? 1 : 0)}%`;
    return `<span class="ch ${flat ? '' : good ? 'up' : 'dn'}">${flat ? T.same : ar && points ? `${t} ${d > 0 ? '▲' : '▼'}` : bdi(`${d > 0 ? '▲' : '▼'} ${t}`)}</span>`;
  };
  const active = s => FILTERS.filter(k => set(s[k]));
  const chip = (s, k) => ({ country: () => land(s.country), group: () => pile(s.group), who: () => T[s.who], size: () => `${T.size}: ${band(SIZES, s.size)}`, price: () => `${T.price}: ${band(PRICES, s.price)}`, week: () => T.weekdays[s.week], hour: () => T.hourOf(s.hour), product: () => label(s.product), customer: () => `${T.customer} ${names.custNo?.[s.customer] ?? ''}` })[k]();
  const band = (list, i) => { const a = list[i] / 1e3, b = list[i + 1] / 1e3, f = x => '£' + (x % 1 ? x.toFixed(2) : G.format(x)); return i === 0 ? T.upTo(f(b)) : b === Infinity ? T.over(f(a)) : T.range(f(a), f(b)); };
  /** The filters as a sentence, for the receipt and the file name. */
  const words = s => [spanOf(s), ...active(s).map(k => chip(s, k))].join(and);

  /* Top bar and filters */
  const top = s => `<header class="bi-top"><div class="bi-name"><h2>${T.name}</h2><span>${T.about}</span></div>
<nav class="bi-tabs" aria-label="${T.name}">${Object.entries(T.tabs).map(([k, t]) => (opt.home ? (k === 'overview' ? `<a href="${opt.home}" aria-current="true">${t}</a>` : `<a href="${opt.home}#view=${k}">${t}</a>`) : button(`go:${k}`, t, s.view === k ? ' aria-current="true"' : ''))).join('')}</nav>
<div class="bi-act"><span>${T.through}</span><div class="seg raw" role="group" aria-label="${T.raw}">${button('with:0', T.checked, ` aria-pressed="${!s.with}"`)}${button('with:15', T.asis, ` aria-pressed="${s.with === 15}"`)}</div>${button('link', icon('link'), say(T.link))}${button('full', icon(s.wide ? 'less' : 'full'), say(s.wide ? T.full_off : T.full_on))}</div></header>`;
  const pick = (k, t, first, list, v) => `<label>${t}<select autocomplete="off" data-set="${k}" data-v="${v ?? ''}">${first ? `<option value="">${first}</option>` : ''}${list.map(([x, n]) => `<option value="${x}"${x === v ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select></label>`;
  const filters = s => {
    const ms = Array.from({ length: MONTHS }, (_, m) => [m, mon(m)]), on = (a, b) => ` aria-pressed="${s.from === a && s.to === b}"`, n = MORE.filter(k => set(s[k])).length, chips = active(s);
    const lands = names.countries.map((_, k) => [k, land(k)]).sort((a, b) => (a[0] === 0 ? -1 : b[0] === 0 ? 1 : a[1].localeCompare(b[1], lang)));
    return `<div class="bi-f">${pick('from', T.from, '', ms, s.from)}${pick('to', T.to, '', ms, s.to)}
<div class="seg pre">${button('span:12-23', T.last12, on(12, 23))}${button('span:0-11', T.before12, on(0, 11))}${button('span:0-24', T.all, on(0, 24))}</div>
${pick('country', T.country, T.allCountries, lands, s.country)}${pick('group', T.group, T.allGroups, names.groupNames.map((_, g) => [g, pile(g)]), s.group)}${pick('who', T.who, T.allWho, ['new', 'back', 'none'].map(k => [k, k === 'none' ? T.noNumber : T[k]]), s.who)}
${button('more', `${T.more}${n ? ` <i>${n}</i>` : ''}`, ` class="mo-b" aria-expanded="${s.more}"`)}</div>
<div class="bi-f more"${s.more ? '' : ' hidden'}>${pick('size', T.size, T.any, SIZES.slice(0, -1).map((_, i) => [i, band(SIZES, i)]), s.size)}${pick('price', T.price, T.any, PRICES.slice(0, -1).map((_, i) => [i, band(PRICES, i)]), s.price)}${pick('week', T.week, T.any, T.weekdays.map((d, i) => [i, d]), s.week)}${pick('hour', T.hour, T.any, Array.from({ length: 15 }, (_, i) => [i + 6, T.hourOf(i + 6)]), s.hour)}</div>
<div class="bi-chips"${chips.length ? '' : ' hidden'}>${chips.map(k => button(`clear:${k}`, `${['product', 'customer'].includes(k) ? bdi(esc(chip(s, k))) : esc(chip(s, k))} ${icon('x')}`, ` title="${T.remove}"`)).join('')}${button('reset', T.reset, ' class="plain"')}</div>`;
  };
  const warning = (s, D) => {
    if (!s.with) return '';
    const d = D.clean ? D.r.now.net - D.clean.net : 0, more = D.clean ? D.r.now.orders - D.clean.orders : 0;
    return `<div class="bi-warn" role="status"><p>${Math.abs(d) >= 500 ? T.warn((d > 0 ? T.tooHigh : T.tooLow)(bdi(full(Math.abs(d))))) : more > 0 ? T.warnOrders(int(more)) : T.warnSame}</p>${button('with:0', T.fix)}</div>`;
  };

  /* Overview */
  /** The months of one product, in the table. December 2011 has nine days only, so it would look like a fall and is left out. */
  const line = (all, s) => {
    const v = all.slice(0, CUT), n = v.length, hi = Math.max(...v, 1e-9), lo = Math.min(0, ...v), y = x => (27 - ((x - lo) / (hi - lo || 1)) * 24).toFixed(1), x = i => ((i / (n - 1)) * 100).toFixed(1), at = (a, b) => v.slice(a, b + 1).map((q, i) => `${i ? 'L' : 'M'}${x(a + i)} ${y(q)}`).join('');
    return `<svg class="sp" viewBox="0 0 100 30" preserveAspectRatio="none" aria-hidden="true"><path class="a" d="${at(0, n - 1)}"/>${s.from < CUT ? `<path class="b" d="${s.from === s.to ? `M${Math.max(0, x(s.from) - 1)} ${y(v[s.from])}h2` : at(s.from, s.to)}"/>` : ''}</svg>`;
  };
  /* Each headline card has a small chart that answers a question of its own: since when sales are ahead, on which day orders come in, what an order is worth,
     who buys, when most was cancelled, what sells most. The mark in full colour is the one the sentence under it names. */
  const date = (d, withYear) => { const x = new Date(Date.UTC(2009, 11, 1 + d)); return `${x.getUTCDate()} ${T.full[x.getUTCMonth()]}${withYear ? ` ${x.getUTCFullYear()}` : ''}`; };
  const ends = (a, b) => `<div class="k-x"><span>${a}</span> <span>${b}</span></div>`, end = m => `${T.months[mi(m)]}<i> ${year(m)}</i>`, tall = (v, hi) => (v > 0 ? `height:max(2px,${((v / hi) * 100).toFixed(1)}%)` : 'height:0');
  const brief = v => (v >= 9950 ? G.format(v / 1e3) + 'K' : v >= 1000 ? (v / 1e3).toFixed(1) + 'K' : G.format(v));
  const bin = b => { const f = x => '£' + (x >= 1e6 ? x / 1e6 + 'K' : x / 1e3); return b === 0 ? T.upTo(f(BINS[1])) : BINS[b + 1] === Infinity ? T.over(f(BINS[b])) : T.range(f(BINS[b]), f(BINS[b + 1])); };
  const shares = (s, r) => { const { known, once } = r.cards, n = r.now.buyers; return s.from === 0 ? [[T.again, n - once, 'var(--blue)'], [T.once, once, 'var(--off)']] : [[T.known, known, 'var(--blue)'], [T.fresh, n - known, 'var(--green)']]; };
  const CHART = {
    net: (s, r) => {
      const { days, now, was, since, half } = r.cards.pace, n = days.length, v = was ? now.map((q, j) => q - was[j]) : now, last = v[n - 1], top = Math.max(0, ...v), low = Math.min(0, ...v), y = q => (((top - q) / (top - low || 1)) * 44).toFixed(1), at = [[0, 0]];
      v.forEach((q, j) => { const [a, p] = at[at.length - 1], b = ((j + 1) / n) * 100; if (p * q < 0) at.push([a + ((b - a) * p) / (p - q), 0]); at.push([b, q]); }); // where it crosses the line it is exactly nothing
      const area = (cls, f) => `<path class="${cls}" d="M0 ${y(0)}${at.map(([x, q]) => `L${x.toFixed(1)} ${y(f(q, 0))}`).join('')}L100 ${y(0)}Z"/>`, one = s.from === s.to;
      const text = !r.now.orders && !r.now.net ? T.closed : !was ? (half === null ? T.closed : T.halfBy(date(half, s.to - s.from > 11))) : Math.abs(last) < 500 ? T.level : (last > 0 ? T.ahead : T.behind)(since < 0 ? '' : date(since, s.to - s.from > 11));
      return [`<div class="k-p"><svg viewBox="0 0 100 44" preserveAspectRatio="none" aria-hidden="true">${was ? area('up', Math.max) + area('dn', Math.min) : area('on', q => q)}<path class="z" d="M0 ${y(0)}H100"/></svg><div class="hv">${days.map((_, j) => `<i data-tip="s${j}"></i>`).join('')}</div></div>${one ? ends(`1 ${T.months[mi(s.from)]}`, `${date(days[n - 1]).split(' ')[0]} ${T.months[mi(s.from)]}`) : ends(end(s.from), end(s.to))}`, text, 'gp'];
    },
    orders: (s, r) => {
      const v = r.weeks, all = sum(v), hi = Math.max(1, ...v), top = v.map((q, w) => w).filter(w => v[w] === hi), D = T.weekdays, none = v.filter(q => !q).length === 1 && all > 99 ? D[v.indexOf(0)] : '';
      return [`<div class="k-b">${v.map((q, w) => `<button type="button" tabindex="-1" data-do="week:${w}" data-tip="o${w}" aria-pressed="${s.week === w}" aria-label="${esc(`${D[w]}: ${int(q)} ${T.m.orders}`)}"${top.length < 3 && top.includes(w) ? ' class="hot"' : ''}><i style="${tall(q, hi)}"></i></button>`).join('')}</div><div class="k-x wd">${T.day1.map(d => `<span>${d}</span>`).join('')}</div>`,
        !all ? T.closed : all === 1 ? T.oneDay(D[top[0]]) : top.length === 1 ? T.busy(D[top[0]], none) : top.length === 2 ? T.bothDays(D[top[0]], D[top[1]]) : T.noDay, 'wk'];
    },
    average: (s, r) => {
      const { bins, middle } = r.cards, n = sum(bins), hi = Math.max(1, ...bins), at = middle === null ? -1 : BINS.findIndex((x, b) => middle <= BINS[b + 1]);
      return [`<div class="k-b">${bins.map((q, b) => `<i data-tip="a${b}"${b === at ? ' class="hot"' : ''}><i style="${tall(q, hi)}"></i></i>`).join('')}</div><div class="k-x tk">${[[1, '£10'], [4, '£100'], [7, '£1K'], [10, '£10K']].map(([b, t]) => `<span style="left:${((b / bins.length) * 100).toFixed(1)}%">${t}</span>`).join('')}</div>`, n > 2 ? T.middle(bdi(middle < 9995 ? pence(middle) : full(middle))) : n ? T.few(n) : T.closed, 'hs'];
    },
    buyers: (s, r) => {
      const n = r.now.buyers, list = shares(s, r), gone = r.was ? r.was.buyers - r.cards.stayed : 0;
      return [`<div class="k-s2" dir="${T.dir}">${list.map(([, q, c], k) => (q ? `<i data-tip="b${k}" style="flex:${q};background:${c}"></i>` : '')).join('') || '<i></i>'}</div><div class="k-l" dir="${T.dir}">${list.map(([t, q, c], k) => `<span data-tip="b${k}"><i style="--c:${c}"></i><b>${int(q)}</b> ${t}</span>`).join('')}</div>`,
        s.who === 'none' ? T.noFollow.charAt(0).toUpperCase() + T.noFollow.slice(1) : set(s.customer) && n ? (r.cards.stayed ? T.wasToo : r.cards.known ? T.wasOnce : T.isFresh) : r.was?.buyers && !set(s.who) ? T.lost(int(gone)) : !n ? T.noOne : n === r.cards.once ? T.noMore : T.more1(bdi(pct((n - r.cards.once) / n, 0))), 'sg'];
    },
    cancelled: (s, r) => {
      const v = monthly('cancelled', r), a = Math.min(s.from, Math.max(0, s.to - 11)), z = Math.max(s.to, Math.min(CUT - 1, a + 11)), ms = Array.from({ length: z - a + 1 }, (_, i) => a + i), hi = Math.max(1e-9, ...ms.map(m => v[m] ?? 0)), one = s.from === s.to, by = one ? (s.from ? s.from - 1 : 1) : null;
      const mine = ms.filter(m => m >= s.from && m <= s.to && (m !== CUT || one)), most = Math.max(0, ...mine.map(m => v[m] ?? 0)), top = mine.filter(m => most && v[m] === most), lone = mine.reduce((x, m) => (r.months.gone[m] > r.months.gone[x] ? m : x), mine[0]);
      return [`<div class="k-b">${ms.map(m => `<button type="button" tabindex="-1" data-do="month:${m}" data-tip="x${m}" aria-pressed="${one && s.from === m}" aria-label="${esc(`${mon(m)}: ${told('cancelled', v[m])}`)}" class="${m >= s.from && m <= s.to ? 'in' : ''}${top.includes(m) ? ' hot' : ''}${m === CUT ? ' part' : ''}"><i style="${tall(v[m] ?? 0, hi)}"></i></button>`).join('')}</div>${ends(end(a), end(z))}`,
        !r.now.rows ? T.closed : one ? (s.from ? T.monthBefore : T.monthAfter)(v[by] === null ? '' : bdi(pct(v[by], 1))) : top.length > 1 ? T.worstOf(bdi(pct(most, 1)), top.length) : top.length ? T.worst(mon(top[0]), bdi(pct(most, 1))) : r.months.gone[lone] > 0 ? T.goneIn(mon(lone), bdi(full(r.months.gone[lone]))) : T.noneBack.replace(/\.$/, ''), 'mc'];
    },
    units: (s, r) => {
      const l = r.cards.most, per = r.now.units / (r.now.orders || 1);
      return [`<div class="k-t3">${l.map(([p, n]) => `<button type="button" tabindex="-1" data-do="product:${p}" data-tip="u${p}" aria-pressed="${s.product === p}" aria-label="${esc(`${label(p)}: ${[...new Set([brief(n), int(n)])].join('. ')}`)}">${pic(p)}<b>${brief(n)}</b></button>`).join('')}</div>`, !l.length ? T.closed : set(s.product) ? T.perOrder(bdi(per >= 9.95 ? tidy(per) : String(+per.toFixed(1)))) : l[1]?.[1] === l[0][1] ? T.topTie : T.topItem(product(l[0][0])), 'it'];
    },
  };
  const kpis = (s, r) => `<div class="bi-k">${MEASURES.map(k => {
    const f = FORM[k], a = f.now(r.now), b = r.was && f.now(r.was), [chart, text, cls] = CHART[k](s, r);
    return `<div class="k${s.measure === k ? ' on' : ''}"><button type="button" class="k-t" data-do="measure:${k}" aria-pressed="${s.measure === k}" title="${esc(T.show(T.m[k]))}">${T.m[k]}</button>
<button type="button" class="k-n" data-do="sql:${k}" aria-label="${esc([...new Set([told(k, a), told(k, a, 'exact')]), T.see(T.m[k])].join('. '))}">${bdi(told(k, a))}</button>
<p>${r.was ? `${change(a, b, { points: f.points, bad: k === 'cancelled' })} <span>${b === null ? T.noneWas : T.was(bdi(f.show(b)))}</span>` : `<span>${T.noYear}</span>`}</p>
<div class="k-g ${cls}" dir="ltr" data-do="measure:${k}">${chart}</div><p class="k-s">${text}</p></div>`;
  }).join('')}</div>`;

  const steps = (hi, want = 4) => { const rough = hi / want, mag = 10 ** Math.floor(Math.log10(rough || 1)), st = [1, 2, 2.5, 5, 10].map(x => x * mag).find(x => x >= rough) ?? 1, out = []; for (let t = st; t <= hi * 1.001; t += st) out.push(t); return out; };
  const axis = (k, v) => (k === 'cancelled' ? pct(v, v * 100 % 1 ? 1 : 0) : k === 'net' || k === 'average' ? '£' + (v >= 1e9 ? +(v / 1e9).toFixed(2) + 'M' : v >= 1e6 ? +(v / 1e6).toFixed(1) + 'K' : +(v / 1e3).toFixed(1)) : v >= 1e6 ? +(v / 1e6).toFixed(2) + 'M' : v >= 1e3 ? +(v / 1e3).toFixed(1) + 'K' : String(+v.toFixed(1)));
  const months = (s, r) => {
    const f = FORM[s.measure], real = monthly(s.measure, r), v = real.map(x => Math.max(0, x)), inside = m => m >= s.from && m <= s.to, whole = v.map((_, m) => m).filter(m => inside(m) && m !== CUT), hi = Math.max(...v, 1e-9) * 1.09, h = x => ((x / hi) * 100).toFixed(2) + '%';
    const peak = whole.length ? whole.reduce((a, b) => (v[b] > v[a] ? b : a)) : s.from, avg = whole.length > 1 ? sum(whole.map(m => v[m])) / whole.length : 0, focus = s.focus, some = v.some(x => x > 0), bad = s.measure === 'cancelled';
    const say = v[peak] > 0 ? (s.from === s.to ? T.one : bad ? T.highest : T.best)(month(peak), bdi(f.show(v[peak]))) : bad && [peak, ...whole].some(m => r.months.sold[m]) ? T.noneBack : T.nothing;
    return `<figure class="card c-months"><figcaption><h3>${T.by[s.measure]}</h3><p>${say} <span class="bi-hint">${T.hint}</span></p></figcaption>
<div class="cols" dir="ltr" role="group" aria-label="${esc(T.by[s.measure])}"><div class="plot">${(some ? steps(hi / 1.09) : []).map(t => `<i class="g" style="bottom:${h(t)}"><b>${axis(s.measure, t)}</b></i>`).join('')}${avg ? `<i class="avg" style="bottom:${h(avg)}"><b dir="auto">${T.avg(bdi(f.show(avg)))}</b></i>` : ''}</div>
${v.map((x, m) => {
      const back = inside(m) && m >= 12 && m !== CUT ? v[m - 12] : 0, top = r.best[m][0], said = `${told(s.measure, real[m] === null ? null : x)} ${tag(m)}${m === CUT ? and + T.part : ''}${back ? `. ${T.keyWas}: ${f.show(back)}` : ''}${top ? `. ${T.seller}: ${label(top[0])}` : ''}`;
      return `<button type="button" class="col${inside(m) ? ' in' : ''}${m === CUT ? ' part' : ''}${focus === m ? ' now' : ''}${m === peak && some && focus === null ? ' peak' : ''}" data-do="month:${m}" data-tip="m${m}" tabindex="${m === (focus ?? s.from) ? 0 : -1}" aria-label="${esc(said)}" aria-pressed="${s.from === m && s.to === m}"><span class="bar"><i style="height:${h(x)}"><b>${told(s.measure, real[m] === null ? null : x)}</b></i>${back ? `<u style="bottom:${h(back)}"></u>` : ''}</span> ${top ? pic(top[0], 'th') : '<svg class="pic th none" aria-hidden="true"></svg>'}${foot(m)}</button>`;
    }).join('')}</div>
<div class="key"><span><i style="--c:var(--blue)"></i>${T.keyNow}</span>${s.from === 0 && s.to === 24 ? '' : `<span><i class="off"></i>${T.keyOut}</span>`}${s.to >= 12 && s.to >= s.from && whole.some(m => m >= 12) ? `<span><i class="ln"></i>${T.keyWas}</span>` : ''}${avg ? `<span><i class="da"></i>${T.keyAvg}</span>` : ''}</div></figure>`;
  };

  const tile = (p, big, m) => `<div class="shot${big ? '' : ' small'}" style="background:${ground(raw(p))}">${pic(p)}${m ? `<b>${m}</b>` : ''}</div>`;
  const seller = (s, r) => {
    const m = s.focus ?? (s.from === s.to ? s.from : null), one = m !== null, list = one ? r.best[m] : r.top.map(x => [x[0], x[1]]).filter(x => x[1] > 0), all = r.whole ?? { net: r.now.net, months: r.months.net, best: r.best }, total = one ? all.months[m] : all.net, title = s.product === null ? T.seller : T.chosenOne;
    const nav = `<div class="play">${button('step:-1', icon('prev'), say(T.prev))}${button('play', `${icon(s.play ? 'stop' : 'play')}<span>${s.play ? T.stop : T.play}</span>`, ' class="go"')}${button('step:1', icon('next'), say(T.nextM))}</div>`;
    if (!list.length) return `<figure class="card c-best"><figcaption><h3>${title}</h3><p>${one ? month(m) : spanOf(s)}</p></figcaption><p class="empty">${T.nothing}</p>${nav}</figure>`;
    const [p, v] = list[0], wins = all.best.filter(b => b[0]?.[0] === p).length;
    let shots = tile(p, true, one ? month(m) : '');
    if (!one && s.to - s.from === 1) { const pair = [s.from, s.to].filter(x => r.best[x][0]), win = pair.length > 1 && r.best[pair[1]][0][1] > r.best[pair[0]][0][1] ? pair[1] : pair[0]; shots = `<div class="duel">${pair.map(x => `<div class="${x === win ? 'win' : ''}">${tile(r.best[x][0][0], true, mon(x))}<span>${bdi(short(r.best[x][0][1]))}</span></div>`).join('')}</div>`; }
    return `<figure class="card c-best"><figcaption><h3>${title}</h3><p>${one ? month(m) : spanOf(s)}</p></figcaption>${shots}
<h4>${product(p)}</h4><dl><div><dt>${T.m.net}</dt><dd>${bdi(full(v))}</dd></div><div><dt>${T.share}</dt><dd>${bdi(pct(total > 0 ? v / total : 0))}</dd></div></dl>${wins ? `<p class="wins">${T.times(wins)}</p>` : ''}
<ol class="then" aria-label="${T.next}">${list.slice(1, 4).map(([q, x]) => `<li>${button(`product:${q}`, `${pic(q)}<span>${product(q)}</span><b>${bdi(short(x))}</b>`)}</li>`).join('')}</ol>${nav}</figure>`;
  };

  /** Bars that filter the page. A thin line marks the year before. */
  const bars = (rows, { act, on, name, colour = 'var(--blue)', fmt = short }) => {
    const hi = Math.max(1, ...rows.flatMap(r => [r[1], r[2] || 0]));
    return `<div class="rk">${rows.map(r => button(`${act}:${r[0]}`, `<span>${name(r[0])}</span><i><u style="width:${Math.max(0, (r[1] / hi) * 100).toFixed(1)}%;background:${colour}"></u>${r[2] > 0 ? `<s style="inset-inline-start:${((r[2] / hi) * 100).toFixed(1)}%"></s>` : ''}</i><b>${bdi(fmt(r[1]))}</b>${r[2] === undefined ? '' : change(r[1], r[2]) || `<span class="ch">${r[1] > 0 && r[2] === 0 ? T.isNew : ''}</span>`}`, ` aria-pressed="${on === r[0]}"${set(on) && on !== r[0] ? ' class="dim"' : ''}`)).join('')}</div>`;
  };
  const groups = (s, r) => { const rows = r.groups.filter(g => g[1] || g[2] || s.group === g[0]).map(g => (r.was ? g : g.slice(0, 2))).sort((a, b) => b[1] - a[1]); return `<figure class="card c-groups"><figcaption><h3>${T.groups}</h3><p>${T.groupsNote}</p></figcaption>${rows.length ? bars(rows, { act: 'group', on: s.group, name: pile }) : `<p class="empty">${T.nothing}</p>`}${r.was && rows.length ? `<div class="key"><span><i class="ln v"></i>${T.keyWasLine}</span></div>` : ''}</figure>`; };

  const part = x => (x > 0 && x < 0.0005 ? '<0.1%' : pct(x));
  const CLASS = [0.0025, 0.01, 0.02, 0.1], rank = x => (x <= 0 ? 0 : 1 + CLASS.filter(c => x >= c).length);
  const map = (s, r) => {
    const total = sum(r.countries.map(c => Math.max(0, c[1]))) || 1, mine = set(s.country), by = Object.fromEntries(r.countries.map(c => [names.countries[c[0]], c])), uk = by['United Kingdom']?.[1] ?? 0, others = r.countries.filter(c => c[1] > 0 && names.countries[c[0]] !== 'United Kingdom').length;
    const shape = (n, d) => { const c = by[n], k = names.countries.indexOf(n); return `<path class="l${rank((c?.[1] ?? 0) / total)}${s.country === k ? ' on' : ''}" d="${d}" data-do="country:${k}" data-tip="c${k}"/>`; };
    const list = r.countries.filter(c => c[1] > 0 || s.country === c[0]), at = list.findIndex(c => c[0] === s.country), rows = at > 8 ? [...list.slice(0, 8), list[at]] : list.slice(0, 9);
    // 99.97% is not all of it while another country is on the list
    const home = bdi(others && uk / total >= 0.995 ? pct(Math.min(uk / total, 0.999), 1) : pct(uk / total)), say = !list.some(c => c[1] > 0) ? T.nothing : mine ? T.mapSay1(land(s.country), bdi(esc(part(Math.max(0, by[names.countries[s.country]]?.[1] ?? 0) / total)))) : !(uk > 0) && others === 1 ? T.mapOnly(land(list.find(c => c[1] > 0)[0])) : T.mapSay(home, others);
    return `<figure class="card c-map"><figcaption><h3>${T.map}</h3><p>${say}</p></figcaption>
<div class="geo"><div><svg class="map" viewBox="${MAP.box}" role="img" aria-label="${esc(T.map)}"><path class="land" d="${MAP.land}"/>${Object.entries(MAP.by).map(([n, d]) => shape(n, d)).join('')}</svg>
<div class="scale"><span>${T.shareKey}</span>${['&lt;0.25%', '0.25–1%', '1–2%', '2–10%', '&gt;10%'].map((t, i) => `<i class="l${i + 1}">${bdi(t)}</i>`).join('')}</div></div>
<div class="lands">${rows.map(c => button(`country:${c[0]}`, `<i class="l${rank(c[1] / total)}"></i><span>${land(c[0])}</span><b>${bdi(short(c[1]))}</b>${r.was ? change(c[1], c[2]) || `<span class="ch">${c[1] > 0 && c[2] === 0 ? T.isNew : ''}</span>` : ''}`, ` data-tip="c${c[0]}" aria-pressed="${s.country === c[0]}"${mine && s.country !== c[0] ? ' class="dim"' : ''}`)).join('')}${list.length > rows.length ? `<p>${T.moreC(list.length - rows.length)}</p>` : rows.length ? '' : `<p>${T.nothing}</p>`}</div></div></figure>`;
  };

  const drift = (s, r) => {
    // One country has nothing to say country by country, so the chart moves on to the next way to look at it
    const alone = { countries: set(s.country), groups: set(s.group) || set(s.product), products: set(s.product) }, kinds = alone[s.change] ? Object.keys(alone).find(k => !alone[k]) ?? s.change : s.change, mine = k => x => !set(s[k]) || s[k] === x[0], d = r.was ? r.now.net - r.was.net : 0;
    let body = `<p class="empty">${T.changeNo}</p>`;
    if (r.was) {
      const rows = kinds === 'products' ? [...r.movers.up.slice(0, 5).map(x => [x[0], x[1], x[2], x[3]]), ...r.movers.down.slice(0, 5).reverse().map(x => [x[0], x[1], x[2], x[3]])] : (kinds === 'groups' ? r.groups.filter(mine('group')) : r.countries.filter(mine('country'))).map(x => [x[0], x[1] - x[2], x[1], x[2]]).filter(x => x[1]).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1])).slice(0, 10).sort((a, b) => b[1] - a[1]);
      const hi = Math.max(1, ...rows.map(x => Math.abs(x[1]))), act = { countries: 'country', groups: 'group', products: 'product' }[kinds], name = { countries: land, groups: pile, products: product }[kinds];
      body = !rows.length ? `<p class="empty">${T.nothing}</p>` : `<div class="dv${kinds === 'products' ? ' wp' : ''}">${rows.map(x => button(`${act}:${x[0]}`, `${kinds === 'products' ? pic(x[0]) : ''}<span>${name(x[0])}</span><i class="${x[1] > 0 ? 'p' : 'n'}"><u style="width:${((Math.abs(x[1]) / hi) * 50).toFixed(1)}%"></u></i><b>${bdi((x[1] > 0 ? '+' : '') + short(x[1]))}</b>`, ` title="${esc(`${full(x[3])} → ${full(x[2])}`)}"`)).join('')}</div>`;
    }
    return `<figure class="card c-change"><figcaption><h3>${T.change}</h3><p>${r.was && Math.round(d) ? T.changeSay(bdi(full(Math.abs(d))), d >= 0) : spanOf(s)}</p><div class="seg" role="group" aria-label="${esc(T.change)}">${Object.entries(T.changeSeg).map(([k, t]) => button(`change:${k}`, t, ` aria-pressed="${kinds === k}"${alone[k] && kinds !== k ? ' disabled' : ''}`)).join('')}</div></figcaption>${body}</figure>`;
  };

  const shade = (v, hi, pow = 0.75) => (v > 0 ? Math.round(6 + 94 * Math.min(1, v / hi) ** pow) : 0);
  const heat = (s, r) => {
    const o = r.heat.orders, hi = Math.max(1, ...o), any = set(s.week) || set(s.hour), one = set(s.week) && set(s.hour), mine = i => (!set(s.week) || s.week === Math.floor(i / 24)) && (!set(s.hour) || s.hour === i % 24);
    const peak = o.reduce((a, v, i) => (mine(i) && (a < 0 || v > o[a]) ? i : a), -1), say = o[peak] > 0 ? (one ? T.heatOne : T.heatSay)(T.weekdays[Math.floor(peak / 24)], T.hourOf(peak % 24), int(o[peak])) : T.nothing, hs = Array.from({ length: 15 }, (_, i) => i + 6);
    return `<figure class="card c-heat"><figcaption><h3>${T.heat}</h3><p>${say}</p></figcaption>
<div class="ht" dir="ltr"><span></span>${hs.map(h => `<span class="hh">${h}</span>`).join('')}${T.days.map((d, w) => `<span class="hd">${d}</span>${hs.map(h => { const i = w * 24 + h, v = o[i]; return `<button type="button" tabindex="-1" data-do="cell:${w}-${h}" data-tip="h${i}" style="--v:${shade(v, hi)}%"${one && mine(i) ? ' class="on"' : any && !mine(i) ? ' class="off"' : ''} aria-label="${esc(`${T.weekdays[w]}${and}${T.hourOf(h)}: ${int(v)} ${T.m.orders}`)}"></button>`; }).join('')}`).join('')}</div></figure>`;
  };
  const calendar = (s, r) => {
    const v = r.days.net, sorted = v.filter(x => x > 0).sort((a, b) => a - b), hi = sorted[Math.floor(sorted.length * 0.98)] || 1, top = v.indexOf(Math.max(...v)), first = Date.UTC(2009, 11, 1);
    // 1 December 2009 was a Tuesday, so the first column starts one square down
    const m0 = d => { const x = new Date(first + d * 864e5); return (x.getUTCFullYear() - 2009) * 12 + x.getUTCMonth() - 11; }, marks = Array.from({ length: MONTHS }, (_, m) => [m, Math.floor(((Date.UTC(2009, 11 + m, 1) - first) / 864e5 + 1 + 6) / 7)]);
    return `<figure class="card c-cal"><figcaption><h3>${T.calendar}</h3><p>${sorted.length ? T.calSay(day(top, true), bdi(short(v[top]))) : T.nothing}</p></figcaption>
<div class="cal-s" tabindex="0" role="region" aria-label="${esc(T.calendar)}"><div class="cal" dir="ltr"><div class="cal-m">${marks.slice(0, -1).map(([m, w]) => `<span style="grid-column:${w + 1}">${mi(m) === 0 || m === 0 ? `<b>${year(m)}</b>` : ''}${ar ? mi(m) + 1 : T.months[mi(m)]}</span>`).join('')}</div><div class="cal-d">${[0, 2, 4, 6].map(d => `<span style="grid-row:${d + 1}">${T.days[d]}</span>`).join('')}</div>
<div class="cal-g" data-tips="d" role="img" aria-label="${esc(sorted.length ? T.calSay(day(top, true), short(v[top])) : T.nothing)}"><i class="gap"></i>${v.map((x, d) => { const m = m0(d); return `<i style="--v:${shade(x, hi, 0.9)}%"${m >= s.from && m <= s.to ? '' : ' class="off"'}></i>`; }).join('')}</div></div></div>
<div class="scale ramp"><span>${T.less}</span>${[0, 15, 35, 60, 100].map(x => `<i style="--v:${x}%"></i>`).join('')}<span>${T.most}</span></div></figure>`;
  };

  /* Products */
  const mover = (title, list, none) => `<figure class="card c-mv"><figcaption><h3>${title}</h3><p>${T.since}</p></figcaption>${list?.length ? `<ol class="mv">${list.slice(0, 6).map(([p, d, a, b]) => `<li>${button(`item:${p}`, `${pic(p)}<span>${product(p)}</span><b class="${d > 0 ? 'up' : 'dn'}">${bdi((d > 0 ? '+' : '') + short(d))}</b>`, ` title="${esc(`${full(b)} → ${full(a)}`)}"`)}</li>`).join('')}</ol>` : `<p class="empty">${list ? none : T.changeNo}</p>`}</figure>`;
  const table = (s, D) => {
    const t = D.table; if (!t) return '';
    const C = T.cols, th = (k, x) => `<th scope="col" class="${k === 'name' ? '' : 'r'}"${t.by === k ? ` aria-sort="${t.up ? 'ascending' : 'descending'}"` : ''}>${button(`sort:${k}`, `${x}${t.by === k ? (t.up ? ' ↑' : ' ↓') : ''}`, ` title="${esc(T.sort(x))}"`)}</th>`, pages = Math.max(1, Math.ceil(t.count / t.size));
    return `<section class="card c-table"><div class="tb-h"><h3>${T.table}</h3><label class="find">${icon('find')}<input type="search" data-find value="${esc(s.find)}" placeholder="${esc(T.find)}" aria-label="${esc(T.find)}" autocomplete="off" spellcheck="false"></label>${button('csv', `${icon('save')}<span>${T.csv}</span>`, ' class="tool"')}</div>
<div class="tb-s"><table class="tb"><thead><tr>${th('name', C.name)}<th scope="col" class="ln">${C.line}</th>${th('net', C.net)}${D.r.was ? th('change', C.change) : ''}${th('orders', C.orders)}${th('units', C.units)}${th('gone', C.gone)}</tr></thead><tbody>${t.rows.map(([p, net, was, o, u, gone, , v]) => `<tr${s.item === p ? ' class="on"' : ''}><th scope="row">${button(`item:${p}`, `${pic(p)}<span>${product(p)}<small>${bdi(esc(names.products[p][0]))}</small></span>`)}</th><td class="ln" data-tip="l${p}">${line(v, s)}</td><td class="r">${bdi(full(net))}</td>${D.r.was ? `<td class="r">${was > 0 ? change(net, was) : net > 0 ? `<span class="ch">${T.isNew}</span>` : ''}</td>` : ''}<td class="r">${int(o)}</td><td class="r">${bdi(int(u))}</td><td class="r">${bdi(pct(net + gone > 0 ? gone / (net + gone) : 0, 1))}</td></tr>`).join('')}</tbody></table>${t.rows.length ? '' : `<p class="empty">${T.nothing}</p>`}</div>
<div class="tb-f"><span>${T.found(G.format(t.count))}</span>${button('page:-1', icon('prev'), `${say(T.prevP)}${t.page ? '' : ' disabled'}`)}<span>${T.page(t.page + 1, G.format(pages))}</span>${button('page:1', icon('next'), `${say(T.nextP)}${t.page < pages - 1 ? '' : ' disabled'}`)}</div></section>`;
  };
  const item = (s, D) => {
    const x = D.item; if (!x) return `<aside class="card c-item"><p class="empty">${T.pick}</p></aside>`;
    const p = x.product, v = x.months.net.map(n => Math.max(0, n)), hi = Math.max(...v), peak = v.indexOf(hi), usual = [...x.prices].sort((a, b) => b[1] - a[1])[0];
    return `<aside class="card c-item" aria-live="polite">${tile(p, true)}<h3>${product(p)}</h3><p class="code">${T.code} ${bdi(esc(names.products[p][0]))}</p>
<dl><div><dt>${T.m.net}</dt><dd>${bdi(full(x.row[1]))}</dd></div><div><dt>${T.m.orders}</dt><dd>${int(x.row[3])}</dd></div><div><dt>${T.price1}</dt><dd>${usual ? bdi(pence(usual[0])) : '–'}</dd></div><div><dt>${T.first}</dt><dd>${x.first >= 0 ? day(x.first) : '–'}</dd></div></dl>
${hi > 0 ? `<div class="mini" dir="ltr" role="img" aria-label="${esc(`${T.bestM}: ${month(peak)}${and}${full(hi)}`)}">${v.map((n, m) => `<i class="${m >= s.from && m <= s.to ? 'in' : ''}" style="height:${((n / hi) * 100).toFixed(1)}%"></i>`).join('')}</div><p class="code">${T.bestM}: ${month(peak)}${and}${bdi(short(hi))}</p>` : `<p class="empty">${T.nothing}</p>`}
${x.where.length ? `<h4>${T.out}</h4><p>${x.where.slice(0, 3).map(([k, n]) => `${land(k)} ${bdi(short(n))}`).join(and)}</p>` : ''}
${x.pairs.length ? `<h4>${T.pairs}</h4><ol class="then">${x.pairs.slice(0, 5).map(([q, n]) => `<li>${button(`item:${q}`, `${pic(q)}<span>${product(q)}<small>${T.pairOf(int(n), int(x.orders))}</small></span>`)}</li>`).join('')}</ol>` : ''}${button(s.product === p ? 'clear:product' : `product:${p}`, s.product === p ? T.unfilter : T.filterIt, ' class="tool wide"')}</aside>`;
  };

  /* Customers */
  const people = (s, D) => {
    const x = D.people; if (!x) return '';
    const card = (t, n, p) => `<div class="k"><span class="k-t">${t}</span><b class="k-n">${n}</b><p><span>${p}</span></p></div>`, w = D.r.months.who, all = w[0].map((_, m) => Math.max(0, w[0][m]) + Math.max(0, w[1][m]) + Math.max(0, w[2][m])), hi = Math.max(...all, 1) * 1.05;
    const span = Array.from({ length: s.to - s.from + 1 }, (_, i) => s.from + i), part = k => sum(span.map(m => w[k][m])), total = part(0) + part(1) + part(2), H = v => ((Math.max(0, v) / hi) * 100).toFixed(2) + '%';
    const who = (r, last) => `<tr><th scope="row">${button(`customer:${r[0]}`, bdi(r[1]), ` title="${esc(T.show(T.customer + ' ' + r[1]))}"`)}</th><td>${land(r[2])}</td><td class="r">${bdi(full(last ? r[4] : r[3]))}</td><td class="r">${int(last ? r[6] : r[5])}</td><td class="r">${day(last ? r[8] : r[7])}</td></tr>`;
    const list = (title, sub, rows, last) => `<section class="card"><h3>${title}</h3><p class="sub">${sub}</p>${rows.length ? `<div class="tb-s"><table class="tb"><thead><tr><th scope="col">${T.cust}</th><th scope="col">${T.country}</th><th scope="col" class="r">${last ? T.wasNet : T.m.net}</th><th scope="col" class="r">${T.m.orders}</th><th scope="col" class="r">${T.lastO}</th></tr></thead><tbody>${rows.map(r => who(r, last)).join('')}</tbody></table></div>` : `<p class="empty">${T.nobody}</p>`}</section>`;
    const c = x.cohorts, alone = s.who === 'none' ? T.noFollow : T.nobodyWas, most = Math.max(...x.often, 1), oh = Math.max(...x.oftenNet, 1), ot = sum(x.oftenNet) || 1;
    return `<div class="bi-k four">${card(T.pBuy, int(x.count), spanOf(s))}${x.before ? card(T.pKept, bdi(pct(x.kept / x.before, 0)), T.pKeptSay(int(x.kept), int(x.before))) : card(T.pKept, '–', x.back ? alone : T.noYear)}${x.tenth ? card(T.pTop, bdi(pct(x.top, 0)), T.pTopSay(int(x.tenth))) : card(T.pTop, '–', s.who === 'none' ? alone : T.tooFew)}${x.before ? card(T.pQuiet, int(x.quietCount), T.pQuietSay(bdi(short(x.quietNet)))) : card(T.pQuiet, '–', x.back ? alone : T.noYear)}</div>
<figure class="card"><figcaption><h3>${T.whoChart}</h3><p>${set(s.who) || !(total > 0) ? '' : T.whoSay(bdi(pct(part(1) / total, 0)))}</p><div class="key"><span><i style="--c:var(--blue)"></i>${T.k_back}</span><span><i style="--c:var(--green)"></i>${T.k_new}</span><span><i style="--c:var(--grey)"></i>${T.k_none}</span></div></figcaption>
<div class="cols stack" dir="ltr" role="group" aria-label="${esc(T.whoChart)}"><div class="plot">${steps(hi / 1.05).map(t => `<i class="g" style="bottom:${H(t)}"><b>${axis('net', t)}</b></i>`).join('')}</div>${all.map((v, m) => `<button type="button" class="col${m >= s.from && m <= s.to ? ' in' : ''}" data-do="month:${m}" data-tip="w${m}" tabindex="${m === s.from ? 0 : -1}" aria-label="${esc(`${tag(m)}. ${T.k_back}: ${full(w[1][m])}. ${T.k_new}: ${full(w[0][m])}. ${T.k_none}: ${full(w[2][m])}`)}"><span class="bar"><i style="height:${H(w[2][m])};background:var(--grey)"></i><i style="height:${H(w[0][m])};background:var(--green)"></i><i style="height:${H(w[1][m])};background:var(--blue)"></i></span>${foot(m)}</button>`).join('')}</div></figure>
<figure class="card"><figcaption><h3>${T.cohort}</h3><p>${T.cohortSay}</p></figcaption><div class="tb-s" tabindex="0" role="region" aria-label="${esc(T.cohort)}"><table class="coh"><thead><tr><th scope="col">${T.month}</th><th scope="col">${T.cSize}</th>${Array.from({ length: 24 }, (_, i) => `<th scope="col"><span aria-label="${esc(T.cAfter(i + 1))}">${i + 1}</span></th>`).join('')}</tr></thead><tbody>${c.size.slice(0, 24).map((n, f) => `<tr><th scope="row">${mon(f)}</th><td class="r">${int(n)}</td>${Array.from({ length: 24 }, (_, i) => { const q = i + 1, v = n ? c.stay[f][q] / n : 0; return f + q > 24 ? '<td class="no"></td>' : `<td data-tip="k${f}-${q}" style="--v:${Math.round(v * 200)}%"${v > 0.36 ? ` class="hd${v > 0.4 ? ' hl' : ''}"` : ''}>${n ? Math.round(v * 100) : ''}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div><p class="sub">${set(s.who) ? `${T.cohortAll} ` : ''}${T.cohortNote}</p></figure>
<div class="bi-two"><figure class="card"><figcaption><h3>${T.often}</h3><p>${x.count ? T.oftenSay(bdi(pct(x.once / x.count, 0)), bdi(pct(x.oftenNet[0] / ot, 0))) : ''}</p><div class="key"${x.count ? '' : ' hidden'}><span><i style="--c:var(--green)"></i>${T.ofCustomers}</span><span><i style="--c:var(--blue)"></i>${T.ofSales}</span></div></figcaption>${x.count ? `<div class="of">${T.oftenK.map((t, i) => `<div><span>${t}</span><i><u style="width:${((x.often[i] / (x.count || 1)) * 100).toFixed(1)}%;background:var(--green)"></u><b>${bdi(pct(x.often[i] / (x.count || 1), 0))}</b></i><i><u style="width:${((Math.max(0, x.oftenNet[i]) / ot) * 100).toFixed(1)}%;background:var(--blue)"></u><b>${bdi(pct(x.oftenNet[i] / ot, 0))}</b></i></div>`).join('')}</div>` : `<p class="empty">${T.nobody}</p>`}</figure>
${list(T.bestC, spanOf(s), x.best, false)}</div>${x.back ? list(T.quietC, x.quietCount ? T.quietSay(int(x.quietCount), bdi(full(x.quietNet))) : '', x.quiet, true) : ''}`;
  };

  /* Checks */
  const audit = (s, D) => {
    const x = D.steps; if (!x) return '';
    const S = x.sum, order = ['plain', 'both', 'repeat', 'post', 'amazon', 'other', 'net'], hi = Math.max(1, S.plain, S.net, S.plain - S.both - S.repeat - S.post, S.net), w = v => Math.max(0, (v / hi) * 100).toFixed(2);
    let at = S.plain;
    const rows = order.map(k => { const v = S[k], end = k === 'plain' || k === 'net', a = end ? 0 : Math.min(at, at - v), b = end ? v : Math.max(at, at - v); if (!end) at -= v; return `<div class="${end ? 'end' : ''}"><span>${T.st[k]}<small>${T.inRows(int(x.rows[k]))}</small></span><i dir="ltr"><u style="left:${w(a)}%;width:${Math.max(0.15, w(b) - w(a))}%" class="${end ? 'e' : v > 0 ? 'm' : 'p'}"></u></i><b>${bdi(end ? full(v) : (v > 0 ? '−' : '+') + full(Math.abs(v)))}</b></div>`; }).join('');
    const gap = x.months.plain.map((v, m) => v - x.months.net[m]), over = Math.max(0, ...gap), under = Math.max(0, ...gap.map(v => -v)), all = over + under || 1, worst = gap.reduce((b, v, m) => (Math.abs(v) > Math.abs(gap[b]) ? m : b), 0), size = [S.both, S.repeat, S.post + S.amazon + S.other], rn = [x.rows.both, x.rows.repeat, x.rows.post + x.rows.amazon + x.rows.other];
    return `<div class="bi-two"><section class="card c-mis"><h3>${T.mistakes}</h3><p class="sub">${T.mistakesSay}</p>${T.mk.map((t, i) => `<label class="sw"><input type="checkbox" role="switch" data-mistake="${1 << i}"${s.with & (1 << i) ? ' checked' : ''} data-c="${s.with & (1 << i) ? 1 : 0}"><i></i><span>${t}<small>${i < 3 ? T.inRows(int(rn[i])) : T.inOrders(int(x.invoices - x.orders))}</small></span><b>${i < 3 ? bdi((size[i] > 0 ? '+' : '') + full(size[i])) : ''}</b></label>`).join('')}</section>
<figure class="card"><figcaption><h3>${T.steps}</h3><p>${words({ ...s, with: 0 })}</p></figcaption><div class="wf">${rows}</div></figure></div>
<figure class="card"><figcaption><h3>${T.off}</h3><p>${Math.abs(gap[worst]) >= 500 ? T.offSay(month(worst), bdi((gap[worst] > 0 ? '+' : '') + full(gap[worst]))) : T.offNone}</p><div class="key"><span><i style="--c:var(--red)"></i>${T.high}</span><span><i style="--c:var(--blue)"></i>${T.low}</span></div></figcaption><div class="cols gap" dir="ltr" style="--z:${((over / all) * 100).toFixed(1)}%" role="group" aria-label="${esc(T.off)}">${gap.map((v, m) => `<button type="button" class="col${m >= s.from && m <= s.to ? ' in' : ''}" data-do="month:${m}" data-tip="g${m}" tabindex="${m === s.from ? 0 : -1}" aria-label="${esc(`${tag(m)}: ${full(v)}`)}"><span class="bar"><i class="${v > 0 ? 'h' : 'l'}" style="height:${((Math.abs(v) / all) * 100).toFixed(2)}%"></i></span>${foot(m)}</button>`).join('')}</div></figure>
${opt.checks ? `<section class="card"><h3>${T.tests}</h3><p class="sub">${T.testsSay}</p><div class="tb-s" tabindex="0" role="region" aria-label="${esc(T.tests)}"><table class="tb ck" role="table"><thead role="rowgroup"><tr role="row"><th scope="col" role="columnheader">${T.tabs.checks}</th><th scope="col" role="columnheader" class="r">${T.expected}</th><th scope="col" role="columnheader" class="r">${T.got}</th><td role="cell"></td></tr></thead><tbody role="rowgroup">${opt.checks.rows.map(r => `<tr role="row"><th scope="row" role="rowheader">${ar ? r.ar : esc(r.en)}</th><td role="cell" class="r">${bdi(r.a)}</td><td role="cell" class="r">${bdi(r.b)}</td><td role="cell"><span class="pass">${T.pass}</span></td></tr>`).join('')}</tbody></table></div>${opt.checks.versus ? `<p class="sub">${T.versus(G.format(opt.checks.versus.states), G.format(opt.checks.versus.answers))}</p>` : ''}</section>` : ''}`;
  };

  const body = (s, D) => {
    const r = D.r;
    if (s.view === 'products') return `<div class="bi-two">${mover(T.up, r.movers?.up, T.noUp)}${mover(T.down, r.movers?.down, T.noDown)}</div><div class="bi-side">${table(s, D)}${item(s, D)}</div>`;
    if (s.view === 'customers') return people(s, D);
    if (s.view === 'checks') return audit(s, D);
    return `${kpis(s, r)}<div class="bi-main">${months(s, r)}${seller(s, r)}</div>${opt.home ? '' : `<div class="bi-duo">${groups(s, r)}${map(s, r)}</div><div class="bi-two">${drift(s, r)}${heat(s, r)}</div>${calendar(s, r)}`}`;
  };
  const page = (s, D) => `${top(s)}${filters(s)}<div class="bi-body" id="bi-body">${warning(s, D)}${body(s, D)}</div>${opt.home ? `<p class="bi-more-l"><a class="btn" href="${opt.home}" data-open>${T.open}</a></p>` : ''}`;

  /** What a tooltip says: [title, line, line…]. In Arabic an amount keeps its own direction, so the minus and the £ stay in front of it. */
  const tip = (key, s, D) => { const l = lines(key, s, D); return ar && l ? l.map(x => x && x.replace(/[<>]?[−+]?(?:£\d(?:[\d.,]*\d)?[KMB]?|\d(?:[\d.,]*\d)?%)/g, '\u2066$&\u2069')) : l; };
  const lines = (key, s, D) => {
    const k = key[0], n = +key.slice(1), r = D.r;
    if (k === 'm') { const f = FORM[s.measure], v = monthly(s.measure, r), b = r.best[n][0]; return [month(n), `${T.m[s.measure]}: ${told(s.measure, v[n], 'exact')}`, n === CUT ? T.part : n >= 12 && v[n - 12] > 0 ? `${T.keyWasLine}: ${f.exact(v[n - 12])}` : '', b && `${T.seller}: ${label(b[0])}${and}${short(b[1])}`]; }
    if (k === 'c') { const c = r.countries.find(x => x[0] === n), total = sum(r.countries.map(x => Math.max(0, x[1]))) || 1; return c ? [land(n), `${T.m.net}: ${full(c[1])} (${part(c[1] / total)})`, `${T.m.orders}: ${int(c[3])}`, r.was && c[2] ? `${T.keyWasLine}: ${full(c[2])}` : ''] : [land(n), T.closed]; }
    if (k === 'h') return [`${T.weekdays[Math.floor(n / 24)]}${and}${T.hourOf(n % 24)}`, `${T.m.orders}: ${int(r.heat.orders[n])}`, `${T.m.net}: ${full(r.heat.net[n])}`];
    if (k === 'd') return [day(n, true), r.days.orders[n] || r.days.net[n] ? `${T.m.net}: ${full(r.days.net[n])}` : T.closed, r.days.orders[n] ? `${T.m.orders}: ${int(r.days.orders[n])}` : ''];
    if (k === 'w') { const w = r.months.who; return [month(n), `${T.k_back}: ${full(w[1][n])}`, `${T.k_new}: ${full(w[0][n])}`, `${T.k_none}: ${full(w[2][n])}`]; }
    if (k === 'k') { const [f, q] = key.slice(1).split('-').map(Number), c = D.people.cohorts; return [mon(f), T.cAfter(q), `${int(c.stay[f][q])} / ${int(c.size[f])} = ${pct(c.size[f] ? c.stay[f][q] / c.size[f] : 0, 0)}`]; }
    if (k === 'l') { const x = D.table?.rows.find(q => q[0] === n), v = x && x[x.length - 1].slice(0, CUT), m = x && v.indexOf(Math.max(...v)); return x && v[m] > 0 && [label(n), `${T.bestM}: ${month(m)}${and}${full(v[m])}`]; }
    // The small charts of the cards
    if (k === 's') { const { days, now, was } = r.cards.pace, d = was && now[n] - was[n]; return [day(days[n], true), `${T.soFar}: ${full(now[n])}`, was && `${T.keyWasLine}: ${full(was[n])}`, was && (Math.abs(d) < 500 ? T.same : (d > 0 ? T.aheadBy : T.behindBy)(full(Math.abs(d))))]; }
    if (k === 'o') return [T.weekdays[n], `${T.m.orders}: ${int(r.weeks[n])} (${part(r.weeks[n] / (sum(r.weeks) || 1))})`, s.week === n ? '' : T.toFilter];
    if (k === 'a') return [bin(n), `${T.m.orders}: ${int(r.cards.bins[n])} (${part(r.cards.bins[n] / (sum(r.cards.bins) || 1))})`];
    if (k === 'b') { const [t, q] = shares(s, r)[n]; return [`${int(q)} ${t}`, `${part(q / (r.now.buyers || 1))} ${T.ofCustomers}`]; }
    if (k === 'x') { const { gone, sold } = r.months; return [month(n), `${T.m.cancelled}: ${told('cancelled', sold[n] ? gone[n] / sold[n] : null)}`, sold[n] ? T.ofSold(full(gone[n]), full(sold[n])) : '', n === CUT ? T.part : '', s.from === n && s.to === n ? '' : T.toFilter]; }
    if (k === 'u') { const x = r.cards.most.find(q => q[0] === n); return x && [label(n), `${T.m.units}: ${int(x[1])}`, s.product === n ? '' : T.toFilter]; }
    if (k === 'g') { const x = D.steps.months; return [month(n), `${T.st.plain}: ${full(x.plain[n])}`, `${T.st.net}: ${full(x.net[n])}`]; }
    return null;
  };
  /** The big number of a card with its exact value, for the receipt. */
  const receipt = (k, s, D) => {
    const v = FORM[k].now(D.r.now), exact = v === null ? '–' : k === 'net' ? sign(v) + pence(v) : k === 'cancelled' ? (v * 100).toFixed(4) + '%' : k === 'average' ? '£' + (v / 1e3).toFixed(4) : FORM[k].exact(v);
    return { title: T.m[k], sub: words(s), show: told(k, v), exact, rows: int(D.r.now.rows) };
  };
  /** Drawings used so far, as symbols. */
  const pictures = (have = new Set()) => [...used].filter(([p]) => !have.has(p)).map(([p, n]) => { have.add(p); return symbol(n, 'p' + p); }).join('');
  return { T, page, tip, receipt, pictures, words, label, land, pile, month, spanOf };
}
