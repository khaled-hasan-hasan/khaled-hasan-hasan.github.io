// Compares two clean tables, the old report and the new one, and looks for the cause of a gap. No page is needed here.
//
//   const pairs = pairUp(old, fresh), { keys, fields } = choose(old, fresh, pairs);
//   const r = compare(old, fresh, { pairs, keys, fields, tolerance: 0.01 });
//   r.same, r.changed, r.onlyA, r.onlyB, r.totals, causes(r), where(r, field), lines(r)
import { same, title } from '../instant/cells.js';
import { WORD, monthly } from '../instant/plan.js';

const DAY = 864e5, SIZES = ['day', 'month', 'quarter', 'year'];
export const equal = (x, y, slack) => Math.abs(x - y) <= slack + 1e-9 * Math.max(1, Math.abs(x), Math.abs(y));
/** One form for the name of a column, so "UnitPrice" finds "unit price". */
const nameKey = n => (typeof n === 'string' ? title(n) : n?.key ? `@${n.key}` : `#${n?.letter ?? ''}`);
const sizeOf = c => c.size ?? (c.clock ? 'day' : (c.even ??= monthly(c.data) ?? 'day'));
/** The first day of the month, quarter or year that a day belongs to. */
export function floor(d, size) {
  if (size === 'day') return Math.floor(d + 1e-9);
  const t = new Date(d * DAY), y = t.getUTCFullYear(), m = t.getUTCMonth();
  return Date.UTC(y, size === 'year' ? 0 : size === 'quarter' ? m - (m % 3) : m, 1) / DAY;
}
/** Order numbers and codes are names, also when they hold only digits. */
const isCode = c => c.kind === 'number' && c.whole && WORD.id.test(title(c.name)) && !WORD.many.test(title(c.name)) && !WORD.sum.test(title(c.name));
/** 1, 2, 3 down the page says where a row stands, not what it is. */
function isIndex(c) {
  if (c.kind !== 'number' || !c.whole || c.lo > 1 || c.lo < 0 || c.data.length < 3) return false;
  let up = 0; for (let i = 1; i < c.data.length; i++) if (c.data[i] === c.data[i - 1] + 1) up++;
  return up >= 0.98 * (c.data.length - 1);
}
const bare = w => w.replace(/^0+(?=\d)/, '');

/* ---------------------------------------------------------------- one column from each report */

/** The values of a pair in both reports, as numbers or as places in one list of names. The old rows come first. */
export function values(a, b, pair) {
  if (pair.made) return pair.made;
  const x = a.cols[pair.a], y = b.cols[pair.b], real = [x, y].filter(c => c && c.kind !== 'empty'), kinds = new Set(real.map(c => (isCode(c) ? 'code' : c.kind)));
  const kind = kinds.size === 1 ? [...kinds][0] : 'text', n = a.n + b.n;
  if (kind === 'number') {
    // 23.5 under "Margin %" is the same as 23.5%
    const part = real.some(c => c.unit === '%'), data = new Float64Array(n).fill(NaN);
    [x, y].forEach((c, s) => { if (c?.kind !== 'number') return; const f = part && c.unit !== '%' && c.points ? 0.01 : 1; for (let i = 0; i < c.data.length; i++) data[i + s * a.n] = c.data[i] * f; });
    const t = real.map(c => title(c.name)).join(' '), unit = part ? '%' : (y?.unit || x?.unit || ''), points = !part && real.some(c => c.points); let top = 0, broken = false; for (const v of data) { const w = Math.abs(v); if (w > top) top = w; if (v % 1) broken = true; }
    return (pair.made = { kind, data, unit, points, whole: !broken, top, how: part || points || real.some(c => WORD.place.test(title(c.name))) || (WORD.mean.test(t) && !WORD.sum.test(t)) ? 'mean' : 'sum' });
  }
  const ids = new Int32Array(n), list = [null];
  if (kind === 'date') {
    // A daily report against a monthly one: the days go to their months. But a list where hardly any date is not the first of its month has a wrong date in it
    let size = real.reduce((s, c) => (SIZES.indexOf(sizeOf(c)) > SIZES.indexOf(s) ? sizeOf(c) : s), 'day'); const daily = size !== 'day' && real.every(c => !c.size) && real.find(c => sizeOf(c) !== size);
    if (daily) { let first = 0, all = 0; for (const v of daily.data) if (!Number.isNaN(v)) { all++; if (floor(v, size) === v) first++; } if (first > 0.8 * all) size = 'day'; }
    // A time of day counts only when both have it, and its seconds too
    const clock = size === 'day' && real.length === 2 && real.every(c => c.clock), fine = clock && real.every(c => c.data.some(v => Math.round(v * 86400) % 60)), at = new Map(), place = v => (fine ? Math.round(v * 86400) : clock ? Math.floor(v * 1440 + 1e-3) : floor(v, size)), part = fine ? 86400 : clock ? 1440 : 1;
    [x, y].forEach((c, s) => { if (c?.kind !== 'date') return; for (let i = 0; i < c.data.length; i++) { const v = c.data[i]; if (Number.isNaN(v)) continue; const d = place(v); let k = at.get(d); if (k === undefined) { at.set(d, (k = list.length)); list.push(d / part); } ids[i + s * a.n] = k; } });
    return (pair.made = { kind, ids, list, size, clock, fine, noYear: real.some(c => c.noYear) });
  }
  // Names: capitals, spaces and the forms of one Arabic letter don't count. 00123 is the same code as 123 when one report lost the zeros
  const zeros = kinds.size > 1 || kind === 'code', key = w => (zeros ? bare(same(w)) : same(w)), at = new Map(), other = new Map((pair.alias ?? []).map(([p, q]) => [key(p), q]));
  const put = w => { const t = key(w); let k = at.get(t); if (k === undefined) { at.set(t, (k = list.length)); list.push(w); } return k; };
  [x, y].forEach((c, s) => {
    const name = w => put(s === 0 ? (other.get(key(w)) ?? w) : w);
    if (c?.kind === 'text') { const to = new Int32Array(c.list.length); for (let i = 0; i < c.codes.length; i++) { const q = c.codes[i]; if (q >= 0) ids[i + s * a.n] = to[q] ||= name(c.list[q]); } }
    else if (c && c.kind !== 'empty') { const seen = new Map(), size = c.kind === 'date' ? sizeOf(c) : ''; for (let i = 0; i < c.data.length; i++) { const v = c.data[i]; if (Number.isNaN(v)) continue; let k = seen.get(v); if (k === undefined) seen.set(v, (k = name(size ? new Date(v * DAY).toISOString().slice(0, { day: 10, month: 7, quarter: 7, year: 4 }[size]) : String(+v.toPrecision(15))))); ids[i + s * a.n] = k; } }
  });
  return (pair.made = { kind: 'text', ids, list, code: kind === 'code' || (kinds.size > 1 && kinds.has('code')) });
}

/** The different values of a column, for finding its partner. */
function kindsOf(c) {
  if (c.seen) return c.seen;
  const out = new Set();
  if (c.kind === 'text') { const used = new Uint8Array(c.list.length); for (const k of c.codes) if (k >= 0) used[k] = 1; used.forEach((u, k) => { if (u) out.add(same(c.list[k])); }); }
  else if (c.kind === 'date') for (const v of c.data) { if (!Number.isNaN(v)) out.add(Math.floor(v + 1e-9)); }
  else if (c.kind === 'number') for (const v of c.data) if (!Number.isNaN(v)) out.add(String(+v.toPrecision(15)));
  return (c.seen = out);
}
/** How many of the values in one column are in the other one too, against the shorter list. */
function overlap(x, y) {
  let p = kindsOf(x), q = kindsOf(y);
  if (x.kind === 'date' && y.kind === 'date') { const size = SIZES[Math.max(SIZES.indexOf(sizeOf(x)), SIZES.indexOf(sizeOf(y)))]; if (size !== 'day') [p, q] = [p, q].map(s => new Set([...s].map(d => floor(d, size)))); }
  else if (x.kind !== y.kind || isCode(x)) [p, q] = [p, q].map(s => new Set([...s].map(w => bare(String(w)))));
  if (p.size > q.size) [p, q] = [q, p]; let both = 0; for (const w of p) if (q.has(w)) both++;
  return { both, share: p.size ? both / p.size : 0 };
}
/** 3/4 can be March or April. When the file doesn't say, the other report often does. */
function turnDates(from, to) {
  for (const c of from.cols) {
    if (c.kind !== 'date' || !c.order || c.order.sure) continue;
    const all = to.cols.filter(d => d.kind === 'date'), own = all.filter(d => nameKey(d.name) === nameKey(c.name)), near = own.length ? own : all, firm = near.filter(d => !d.order || d.order.sure), best = t => Math.max(0, ...(firm.length ? firm : near).map(d => overlap(t, d).share));
    const turn = Float64Array.from(c.data, v => { if (Number.isNaN(v)) return v; const t = new Date(Math.floor(v + 1e-9) * DAY), m = t.getUTCMonth() + 1, d = t.getUTCDate(); return d > 12 ? v : Date.UTC(t.getUTCFullYear(), d - 1, m) / DAY + (v - Math.floor(v + 1e-9)); }), next = { ...c, data: turn, seen: undefined, even: undefined }, lead = best(next) - best(c);
    if (Math.abs(lead) > 0.05 && firm.length) c.backed = true; // only a report that leaves no doubt can settle it
    if (lead > 0.05) Object.assign(c, { was: { data: c.data, order: c.order }, data: turn, seen: undefined, even: undefined, order: { ...c.order, as: c.order.as === 'mdy' ? 'dmy' : 'mdy' } });
  }
}

/** Which column of the old report belongs to which column of the new one: by name first, then by what is in them. `hand` holds a person's own choice: { old: new }, or null for none. */
export function pairUp(a, b, hand = {}) {
  // What an earlier partner said about the dates is forgotten first
  for (const t of [a, b]) for (const c of t.cols) { delete c.backed; if (c.was) { Object.assign(c, c.was, { seen: undefined, even: undefined }); delete c.was; } }
  turnDates(a, b); turnDates(b, a);
  const keys = t => { const seen = new Map(); return t.cols.map(c => { const k = nameKey(c.name), n = seen.get(k) ?? 0; seen.set(k, n + 1); return n ? `${k} ${n + 1}` : k; }); };
  const A = keys(a), B = keys(b), pairs = [], used = new Set(), taken = new Set(), add = (x, y, by) => { pairs.push({ a: x, b: y, by }); taken.add(x); used.add(y); };
  for (const [x, y] of Object.entries(hand)) { if (y === null) taken.add(+x); else if (!used.has(+y)) add(+x, +y, 'hand'); }
  A.forEach((k, x) => { if (taken.has(x)) return; const y = B.findIndex((w, i) => w === k && !used.has(i)); if (y >= 0 && !(a.cols[x].kind === 'empty' && b.cols[y].kind === 'empty')) add(x, y, 'name'); });
  // Another name for the same column shows in its values
  const free = is => [a.cols.flatMap((c, k) => (!taken.has(k) && is(c) ? [k] : [])), b.cols.flatMap((c, k) => (!used.has(k) && is(c) ? [k] : []))];
  const best = ([x, y], score, least) => { const all = x.flatMap(i => y.map(j => [score(i, j), i, j])).filter(q => q[0] >= least).sort((p, q) => q[0] - p[0]); for (const [, i, j] of all) if (!taken.has(i) && !used.has(j)) add(i, j, 'values'); };
  const alike = (i, j) => { const o = overlap(a.cols[i], b.cols[j]); return o.both > 1 ? o.share : 0; };
  best(free(c => c.kind === 'date'), alike, 0.7); best(free(c => c.kind === 'text' || isCode(c)), alike, 0.7);
  const [x, y] = free(c => c.kind === 'number' && !isCode(c));
  if (x.length && y.length && x.length <= 30 && y.length <= 30) {
    const g = groups(a, b, pairs, choose(a, b, pairs).keys), both = []; for (let k = 0; k < g.size && both.length < 20000; k++) if (g.na[k] && g.nb[k]) both.push(k);
    if (both.length > 1) {
      const one = (t, i, s) => { const key = s ? g.key.subarray(a.n) : g.key, sum = new Float64Array(g.size), n = new Int32Array(g.size), d = t.cols[i].data; for (let r = 0; r < d.length; r++) if (!Number.isNaN(d[r])) { sum[key[r]] += d[r]; n[key[r]]++; } return both.map(k => (n[k] ? sum[k] : NaN)); };
      const P = new Map(x.map(i => [i, one(a, i, 0)])), Q = new Map(y.map(j => [j, one(b, j, 1)]));
      best([x, y], (i, j) => { const p = [], q = []; let eq = 0; P.get(i).forEach((v, k) => { const w = Q.get(j)[k]; if (Number.isNaN(v) || Number.isNaN(w)) return; p.push(v); q.push(w); if (equal(v, w, 0.01)) eq++; }); return p.length < 2 || new Set(p).size < 2 ? 0 : Math.max(eq / p.length, p.length > 4 && follow(p, q) > 0.98 ? 0.7 : 0); }, 0.6);
    }
  }
  return pairs.sort((p, q) => p.a - q.a);
}
/** How closely two lists of numbers move together, from -1 to 1. */
function follow(x, y) { const n = x.length, m = l => l.reduce((s, v) => s + v, 0) / n, p = m(x), q = m(y); let xy = 0, xx = 0, yy = 0; for (let i = 0; i < n; i++) { xy += (x[i] - p) * (y[i] - q); xx += (x[i] - p) ** 2; yy += (y[i] - q) ** 2; } return xx && yy ? xy / Math.sqrt(xx * yy) : 0; }

/* ---------------------------------------------------------------- which columns name a row */

const room = n => 1 << Math.max(4, Math.ceil(Math.log2(n * 1.6 + 1)));
/** One number for every combination of the columns in `list`, over the rows of both reports, in the order they first appear. */
function combine(list, n) {
  let key = null, size = 0;
  for (const { ids } of list) {
    const out = new Int32Array(n), first = new Int32Array(n), cap = room(n), slot = new Int32Array(cap).fill(-1); size = 0;
    for (let i = 0; i < n; i++) {
      const p = key ? key[i] : 0, q = ids[i]; let h = Math.imul(p ^ 0x5bd1e995, 0x9e3779b1) ^ Math.imul(q + 0x3c6ef372, 0x85ebca77); h = (h ^ (h >>> 15)) & (cap - 1);
      for (;;) { const s = slot[h]; if (s < 0) { slot[h] = size; first[size] = i; out[i] = size++; break; } const f = first[s]; if ((key ? key[f] : 0) === p && ids[f] === q) { out[i] = s; break; } h = (h + 1) & (cap - 1); }
    }
    key = out;
  }
  return { key, size };
}
/** How many different rows each report has when only the columns in `list` are looked at. Two hashes stand for the columns, so leaving one out is quick. */
function counter(V, n, nA) {
  const p = new Int32Array(n), q = new Int32Array(n), mix = (v, k, sign) => { const s = Math.imul(k + 1, 0x9e3779b1); for (let i = 0; i < n; i++) { let h = Math.imul(v.ids[i] ^ s, 0x85ebca77); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35); p[i] = (p[i] + sign * (h ^ (h >>> 16))) | 0; let g = Math.imul(v.ids[i] + s, 0x27d4eb2f); g = Math.imul(g ^ (g >>> 15), 0x165667b1); q[i] = (q[i] + sign * (g ^ (g >>> 14))) | 0; } };
  const now = new Set(), cap = room(n);
  return keys => {
    for (const k of [...now]) if (!keys.includes(k)) { mix(V[k], k, -1); now.delete(k); }
    for (const k of keys) if (!now.has(k)) { mix(V[k], k, 1); now.add(k); }
    const slot = new Int32Array(cap).fill(-1), side = new Uint8Array(cap); let a = 0, b = 0, both = 0;
    for (let i = 0; i < n; i++) { let h = (p[i] ^ (q[i] >>> 7)) & (cap - 1); for (;;) { const f = slot[h]; if (f < 0) { slot[h] = i; break; } if (p[f] === p[i] && q[f] === q[i]) break; h = (h + 1) & (cap - 1); } const s = i < nA ? 1 : 2; if (!(side[h] & s)) { s === 1 ? a++ : b++; if ((side[h] |= s) === 3) both++; } }
    return { a, b, both };
  };
}
/** How many of the names in one report are in the other one too, against the shorter list. */
function meeting(v, nA) {
  const seen = new Uint8Array(v.list.length), n = [0, 0, 0, 0]; for (let i = 0; i < v.ids.length; i++) seen[v.ids[i]] |= i < nA ? 1 : 2;
  for (let k = 1; k < seen.length; k++) n[seen[k]]++; const least = Math.min(n[1], n[2]) + n[3]; return least ? n[3] / least : 0;
}
/** A column of order numbers or codes, such as SO-1001. */
const isCoded = (v, name) => v.code || (v.kind === 'text' && WORD.id.test(title(name)) && v.list.slice(1, 200).filter(w => /\d/.test(w)).length >= 0.8 * Math.min(199, v.list.length - 1));
/** The fewest columns that tell the rows apart as well as all of them do. The others are compared, so a changed name shows as a change. */
export function choose(a, b, pairs) {
  const V = pairs.map(p => values(a, b, p)), n = a.n + b.n, A = p => a.cols[p.a], B = p => b.cols[p.b], hollow = pairs.map(p => A(p).kind === 'empty' || B(p).kind === 'empty'), index = pairs.map(p => isIndex(A(p)) || isIndex(B(p)));
  const meet = pairs.map((p, k) => (V[k].ids && !hollow[k] ? (p.alias ? 1 : meeting(V[k], a.n)) : 0)), can = V.flatMap((v, k) => (v.ids && !hollow[k] ? [k] : [])), good = can.filter(k => meet[k] >= 0.5 && !index[k]), some = can.filter(k => meet[k] >= 0.5);
  let keys = [], pool = good.length ? good : some.length ? some : can.filter(k => meet[k] > 0); const count = counter(V, n, a.n);
  if (pool.length) {
    const long = v => { const s = v.list.slice(1, 200); return v.kind === 'text' && s.reduce((t, w) => t + w.length, 0) / (s.length || 1) > 40; }, made = k => typeof B(pairs[k]).name !== 'string' && typeof A(pairs[k]).name !== 'string', coded = k => isCoded(V[k], B(pairs[k]).name), worth = k => (coded(k) ? 3 : 1) - (long(V[k]) ? 2 : 0) - (made(k) && !A(pairs[k]).letter && !B(pairs[k]).letter ? 0.5 : 0) - k * 0.01;
    // An order number that is there once in one report is the key, also when the other report holds some orders twice
    const all = count(pool), near = (c, p, q) => c.a >= p * all.a && c.b >= q * all.b, enough = (c, l) => near(c, 0.99, 0.99) || (l.some(coded) && (near(c, 1, 0.9) || near(c, 0.9, 1))); keys = [...pool];
    // The last order number stays, and so does a date that many rows share: in a short table another column can be enough by chance
    const shared = k => V[k].kind === 'date' && !pool.some(coded) && V[k].list.length - 1 <= 0.5 * Math.max(all.a, all.b);
    for (const k of [...pool].sort((x, y) => worth(x) - worth(y))) if (keys.length > 1 && !shared(k)) { const less = keys.filter(x => x !== k); if ((!coded(k) || less.some(coded)) && enough(count(less), less)) keys = less; }
    // Hardly any row meets another one: look for the columns that do bring the reports together
    const share = l => { const c = count(l), least = Math.min(c.a, c.b); return least > 1 ? c.both / least : 0; }, now = share(keys);
    if (pool.length > 1 && now < 0.5) { const [top, l] = [pool, ...pool.map(k => [k]), ...pool.map(k => pool.filter(x => x !== k))].map(l => [share(l), l]).reduce((x, y) => (y[0] > x[0] + 0.1 ? y : x)); if (top > now + 0.1) keys = l; }
  }
  // A price of a summary can't be checked against the average of its rows
  const c = keys.length ? count(keys) : { a: a.n, b: b.n }, deep = [a.n / (c.a || 1), b.n / (c.b || 1)], uneven = Math.max(...deep) > 1.5 * Math.min(...deep);
  const fields = pairs.flatMap((p, k) => (keys.includes(k) || index[k] || (typeof A(p).name !== 'string' && typeof B(p).name !== 'string' && V[k].ids) ? [] : V[k].kind === 'number' ? (V[k].how === 'mean' && uneven ? [] : [k]) : meet[k] >= 0.3 || hollow[k] ? [k] : []));
  return { keys: keys.sort((x, y) => x - y), fields };
}

/** The rows of both reports, put together by their key. Without a key, row 1 meets row 1. */
function groups(a, b, pairs, keys) {
  const n = a.n + b.n, V = keys.map(k => values(a, b, pairs[k])).filter(v => v.ids), { key, size } = V.length ? combine(V, n) : { key: Int32Array.from({ length: n }, (_, i) => (i < a.n ? i : i - a.n)), size: Math.max(a.n, b.n) };
  const na = new Int32Array(size), nb = new Int32Array(size), fa = new Int32Array(size).fill(-1), fb = new Int32Array(size).fill(-1);
  for (let i = 0; i < a.n; i++) if (!na[key[i]]++) fa[key[i]] = i;
  for (let i = 0; i < b.n; i++) { const k = key[a.n + i]; if (!nb[k]++) fb[k] = i; }
  return { key, size, na, nb, fa, fb };
}

/* ---------------------------------------------------------------- the comparison */

export function compare(a, b, { pairs, keys, fields, tolerance = 0.01 }) {
  const g = groups(a, b, pairs, keys), n = a.n + b.n, K = g.size, N = fields.length, marks = new Uint8Array(K * N);
  const F = fields.map((k, j) => {
    const v = values(a, b, pairs[k]), f = { pair: k, kind: v.kind, v };
    if (v.kind === 'number') {
      // In a column of shares and rates a gap of 0.01 is a whole point, so there it is a hundredth of that
      const slack = v.unit === '%' || v.top <= 1 ? tolerance / 100 : tolerance, u = [new Float64Array(K), new Float64Array(K)], have = [new Int32Array(K), new Int32Array(K)]; let zero = 0;
      for (let i = 0; i < n; i++) { const x = v.data[i]; if (Number.isNaN(x)) continue; const s = i < a.n ? 0 : 1, q = g.key[i]; u[s][q] += x; have[s][q]++; }
      for (const s of [0, 1]) for (let i = 0; i < K; i++) if (!have[s][i]) u[s][i] = NaN; else if (v.how === 'mean') u[s][i] /= have[s][i];
      for (let i = 0; i < K; i++) { if (!g.na[i] || !g.nb[i]) continue; const x = u[0][i], y = u[1][i], p = Number.isNaN(x), q = Number.isNaN(y); if (p && q) continue; if (p || q ? Math.abs(p ? y : x) > slack : !equal(x, y, slack)) marks[i * N + j] = 1; else if (p || q) zero++; }
      return { ...f, how: v.how, unit: v.unit, points: v.points, whole: v.whole, a: u[0], b: u[1], slack, zero };
    }
    // A name. Several rows with one key can hold several names
    const x = new Int32Array(K), y = new Int32Array(K), many = new Map(), set = (s, k, id) => many.get(s + k) ?? new Set([id]), alike = (p, q) => p.size === q.size && [...p].every(w => q.has(w));
    for (let i = 0; i < n; i++) { const k = g.key[i], id = v.ids[i], old = i < a.n, at = old ? x : y; if (old ? g.fa[k] === i : g.fb[k] === i - a.n) at[k] = id; else if (at[k] !== id) { const m = (old ? 'a' : 'b') + k; if (!many.has(m)) many.set(m, new Set([at[k]])); many.get(m).add(id); } }
    for (let i = 0; i < K; i++) if (g.na[i] && g.nb[i] && (many.size && (many.has('a' + i) || many.has('b' + i)) ? !alike(set('a', i, x[i]), set('b', i, y[i])) : x[i] !== y[i])) marks[i * N + j] = 1;
    return { ...f, a: x, b: y, many };
  });
  const nums = F.filter(f => f.kind === 'number'), words = F.filter(f => f.kind !== 'number'), rows = { same: [], changed: [], onlyA: [], onlyB: [] }, empty = { a: 0, b: 0 };
  // A month without sales is a zero in one report and no row in the other. But an order without an amount is still an order
  const summary = keys.some(k => typeof a.cols[pairs[k].a].name !== 'string' || typeof b.cols[pairs[k].b].name !== 'string') || !keys.some(k => isCoded(values(a, b, pairs[k]), b.cols[pairs[k].b].name));
  for (let i = 0; i < K; i++) {
    let to = 'same';
    if (!g.nb[i] || !g.na[i]) { const s = g.na[i] ? 'a' : 'b'; to = s === 'a' ? 'onlyA' : 'onlyB'; if (summary && nums.length && nums.every(f => !(Math.abs(f[s][i]) > f.slack)) && words.every(f => !f[s][i])) { empty[s]++; to = 'same'; } }
    else for (let j = 0; j < N; j++) if (marks[i * N + j]) { to = 'changed'; break; }
    rows[to].push(i);
  }
  const totals = F.map((f, j) => {
    if (f.kind !== 'number') return null; const t = [0, 0], c = [0, 0], d = f.v.data; for (let i = 0; i < n; i++) if (!Number.isNaN(d[i])) { const s = i < a.n ? 0 : 1; t[s] += d[i]; c[s]++; }
    if (f.how === 'mean') t.forEach((x, s) => { t[s] = c[s] ? x / c[s] : NaN; });
    const [x, y] = t.map((v, s) => (c[s] ? v : NaN)), gap = y - x, clean = !rows.onlyA.length && !rows.onlyB.length && !rows.changed.some(i => marks[i * N + j]); return { a: x, b: y, gap, ok: Number.isNaN(gap) ? Number.isNaN(x) && Number.isNaN(y) : equal(x, y, f.slack) || clean };
  });
  const more = l => { let s = 0; for (const k of l) if (k > 1) s += k - 1; return s; };
  return { a, b, pairs, keys, fields: F, groups: g, marks, rows, same: rows.same.length, changed: rows.changed.length, onlyA: rows.onlyA.length, onlyB: rows.onlyB.length, all: K, totals, tolerance, extraA: more(g.na), extraB: more(g.nb), empty };
}
const zero = x => (Number.isNaN(x) ? 0 : x);
/** The gap of one row in one number: what the new report has more than the old one. */
export const gapOf = (r, j, k) => zero(r.fields[j].b[k]) - zero(r.fields[j].a[k]);
const idOf = (r, v, k) => { const { fa, fb } = r.groups; return v.ids[fa[k] >= 0 ? fa[k] : r.a.n + fb[k]]; };
/** Many days are easier to read as months. Gives { list, to }: `to` is the place of every day in the shorter list. */
function shorter(v) {
  if (v.short !== undefined) return v.short; v.short = null; if (v.kind !== 'date' || v.size !== 'day' || v.list.length <= 32) return null;
  let lo = Infinity, hi = -Infinity; for (const d of v.list) if (d !== null) { if (d < lo) lo = d; if (d > hi) hi = d; } if (hi - lo <= 45) return null;
  const at = new Map(), list = [null], to = Int32Array.from(v.list, d => { if (d === null) return 0; const m = floor(d, 'month'); let k = at.get(m); if (k === undefined) { at.set(m, (k = list.length)); list.push(m); } return k; }); return (v.short = { list, to });
}

/** The gap of a number, split by the values of every other column, as two pivot tables side by side would show it. The column where the gap is most out of proportion comes first. */
export function where(r, j) {
  const f = r.fields[j]; if (f?.kind !== 'number' || f.how !== 'sum') return [];
  const n = r.a.n + r.b.n, d = f.v.data, out = [];
  r.pairs.forEach((p, k) => {
    const v = values(r.a, r.b, p); if (!v.ids) return;
    const s = shorter(v), list = s?.list ?? v.list, old = new Float64Array(list.length), gap = new Float64Array(list.length), base = new Float64Array(list.length); let all = 0, whole = 0;
    for (let i = 0; i < n; i++) { const x = d[i]; if (Number.isNaN(x)) continue; let id = v.ids[i]; if (s) id = s.to[id]; if (i < r.a.n) { gap[id] -= x; old[id] += Math.abs(x); } else { gap[id] += x; base[id] += Math.abs(x); } }
    for (let i = 0; i < base.length; i++) if (old[i] > base[i]) base[i] = old[i];
    const kinds = base.reduce((n, x, i) => n + (x || gap[i] ? 1 : 0), 0); if (kinds < 2) return;
    const parts = [...gap].map((x, i) => ({ id: i, name: list[i], gap: x })).filter(x => Math.abs(x.gap) > f.slack / 10).sort((x, y) => Math.abs(y.gap) - Math.abs(x.gap)); if (!parts.length) return;
    for (const x of parts) all += Math.abs(x.gap); for (const x of base) whole += x;
    let need = 0, s2 = 0; while (s2 < 0.8 * all) s2 += Math.abs(parts[need++].gap);
    const odd = parts.reduce((t, x) => t + Math.abs(Math.abs(x.gap) / all - base[x.id] / whole), 0) / 2;
    out.push({ pair: k, kind: v.kind, size: s ? 'month' : v.size, clock: v.clock && !s, noYear: v.noYear, kinds, list: parts, need, top: Math.abs(parts[0].gap) / all, all, score: odd * (1 - 0.12 * Math.log2(Math.max(1, need))) - (kinds > 200 ? 0.1 : 0) });
  });
  return out.sort((x, y) => y.score - x.score);
}

/* ---------------------------------------------------------------- the cause */

/** What the rows in `set` have in common and the others don't: one or a few values of one column. */
function trait(r, set, side) {
  const { na, nb, fa, fb } = r.groups, inside = i => (side === 'a' ? na[i] : side === 'b' ? nb[i] : na[i] && nb[i]); let all = 0; for (let i = 0; i < r.all; i++) if (inside(i)) all++;
  if (set.length < 2 || set.length > 0.9 * all) return null;
  const t = side === 'b' ? r.b : r.a, own = side ? t.cols.flatMap((c, k) => (['text', 'date'].includes(c.kind) || isCode(c)) && !r.pairs.some(p => (side === 'a' ? p.a : p.b) === k) ? [{ own: k, pair: side === 'a' ? { a: k, b: -1 } : { a: -1, b: k } }] : []) : [];
  let best = null;
  for (const q of [...r.pairs.map((pair, k) => ({ k, pair })), ...own]) {
    const v = values(r.a, r.b, q.pair); if (!v.ids) continue; const s = shorter(v), list = s?.list ?? v.list, total = new Int32Array(list.length), hit = new Int32Array(list.length);
    const id = i => { const x = v.ids[side === 'b' ? r.a.n + fb[i] : fa[i]]; return s ? s.to[x] : x; };
    for (let i = 0; i < r.all; i++) if (inside(i)) total[id(i)]++; for (const i of set) hit[id(i)]++;
    const full = [...hit.keys()].filter(x => hit[x] > 1 && hit[x] >= 0.95 * total[x]).sort((x, y) => hit[y] - hit[x]), cover = full.reduce((n, x) => n + hit[x], 0) / set.length, one = hit.reduce((m, x, i) => (x > hit[m] ? i : m), 0), share = hit[one] / set.length;
    const say = full.length && full.length <= 3 && cover >= 0.8 ? { ids: full, whole: true, n: Math.round(cover * set.length), score: 1.2 * cover - 0.05 * full.length } : share >= 0.9 && total[one] <= 0.5 * all ? { ids: [one], whole: hit[one] >= 0.95 * total[one], n: hit[one], score: share - total[one] / all / 2 } : null;
    if (say && (!best || say.score > best.score + 0.01)) best = { ...say, of: set.length, own: q.own, pair: q.k, side, kind: v.kind, size: s ? 'month' : v.size, clock: v.clock && !s, noYear: v.noYear, names: say.ids.map(x => list[x]) };
  }
  return best;
}

/** Names that stand for the same thing in the two reports: their numbers are the same, or one is written into the other. */
function twins(r, k, x, y) {
  if (x.length > 60 || y.length > 60 || !r.keys.includes(k)) return []; const v = values(r.a, r.b, r.pairs[k]), rest = r.keys.filter(q => q !== k).map(q => values(r.a, r.b, r.pairs[q])), nums = r.fields.filter(f => f.kind === 'number'), X = new Set(x), Y = new Set(y), A = new Map(), B = new Map();
  for (const [set, only, to, s] of [[X, r.rows.onlyA, A, 'a'], [Y, r.rows.onlyB, B, 'b']]) for (const i of only) { const id = idOf(r, v, i); if (!set.has(id)) continue; if (!to.has(id)) to.set(id, new Map()); to.get(id).set(rest.map(q => idOf(r, q, i)).join(), nums.map(f => zero(f[s][i]))); }
  const word = w => same(w).replace(/[^\p{L}\p{N}]+/gu, ' ').trim(), all = [];
  for (const p of x) for (const q of y) {
    const m = A.get(p), o = B.get(q), s = word(v.list[p]), t = word(v.list[q]); let meet = 0, eq = 0; if (m && o) for (const [key, l] of m) { const w = o.get(key); if (!w) continue; meet++; if (l.some(z => z) && l.every((z, i) => equal(z, w[i], nums[i].slack))) eq++; }
    const alike = s === t || (Math.min(s.length, t.length) > 3 && (` ${s} `.includes(` ${t} `) || ` ${t} `.includes(` ${s} `))), score = (m && o ? eq / Math.max(m.size, o.size) : 0) + (alike ? 0.6 : 0); if (score >= 0.6) all.push({ a: p, b: q, score, numbers: eq > 0 });
  }
  const out = []; for (const z of all.sort((p, q) => q.score - p.score)) if (!out.some(q => q.a === z.a || q.b === z.b) && !all.some(q => q !== z && (q.a === z.a || q.b === z.b) && q.score > z.score - 0.1)) out.push(z);
  return out.map(z => ({ ...z, names: [v.list[z.a], v.list[z.b]] }));
}

/** Known causes of a gap, when the rows show one. The strongest ones come first. */
export function causes(r) {
  const out = [], { na, nb } = r.groups, N = r.fields.length, near = (x, y) => Math.abs(x - y) <= 0.005 + 1e-6 * Math.max(Math.abs(x), Math.abs(y)), told = { onlyA: new Set(), onlyB: new Set() };
  // One report goes on after the other one ends, or starts earlier
  r.pairs.forEach((p, k) => {
    const v = values(r.a, r.b, p), key = r.keys.includes(k); if (v.kind !== 'date' || (!key && r.fields.some(f => f.pair === k))) return; const lim = [[Infinity, -Infinity], [Infinity, -Infinity]];
    for (let i = 0; i < v.ids.length; i++) { const d = v.list[v.ids[i]]; if (d === null) continue; const l = lim[i < r.a.n ? 0 : 1]; if (d < l[0]) l[0] = d; if (d > l[1]) l[1] = d; }
    if (lim.some(l => l[0] > l[1])) return; const at = { pair: k, size: v.size, clock: v.clock, noYear: v.noYear };
    if (!key) { if (lim[0][1] < lim[1][0] || lim[1][1] < lim[0][0]) out.push({ k: 'apart', ...at, a: lim[0], b: lim[1] }); return; }
    for (const end of [1, 0]) {
      const [x, y] = [lim[0][end], lim[1][end]]; if (x === y) continue; const more = end ? x > y : x < y, only = more ? 'onlyA' : 'onlyB', [far, other] = more ? [x, y] : [y, x];
      const set = r.rows[only].filter(i => { const d = v.list[idOf(r, v, i)]; return d !== null && (end ? d > other : d < other); }); for (const i of set) told[only].add(i); if (set.length) out.push({ k: 'period', end, side: more ? 'a' : 'b', ...at, far, other, n: set.length, of: r[only] });
    }
  });
  const nums = r.fields.flatMap((f, j) => (f.kind === 'number' ? [j] : [])), sums = nums.filter(j => r.fields[j].how === 'sum');
  // Names that only one of the reports knows
  r.keys.forEach(k => {
    const v = values(r.a, r.b, r.pairs[k]); if (v.kind !== 'text') return; const seen = new Uint8Array(v.list.length); for (let i = 0; i < v.ids.length; i++) seen[v.ids[i]] |= i < r.a.n ? 1 : 2;
    const x = [], y = []; for (let i = 1; i < v.list.length; i++) if (seen[i] === 1) x.push(i); else if (seen[i] === 2) y.push(i); if ((!x.length && !y.length) || x.length + y.length > Math.max(12, 0.2 * v.list.length) || r.keys.length === 1 && v.code) return;
    const rows = (only, l) => { const s = new Set(l), set = r.rows[only].filter(i => s.has(idOf(r, v, i))); for (const i of set) told[only].add(i); return set.length; }, n = rows('onlyA', x) + rows('onlyB', y); if (n) out.push({ k: 'names', pair: k, a: x.map(i => v.list[i]), b: y.map(i => v.list[i]), n, alike: twins(r, k, x, y) });
  });
  // The missing rows have something in common: a filter, or an empty cell that a join drops
  for (const [only, side] of [['onlyA', 'a'], ['onlyB', 'b']]) { const left = r.rows[only].filter(i => !told[only].has(i)); if (left.length < 0.2 * r[only]) continue; const t = trait(r, left, side); if (t) out.push({ k: 'filter', ...t }); }
  // A row that is there twice counts twice
  for (const [side, more, less] of [['b', nb, na], ['a', na, nb]]) {
    const set = r.rows.changed.filter(i => more[i] > less[i] && sums.length && sums.every(j => { const x = r.fields[j][side][i], y = r.fields[j][side === 'b' ? 'a' : 'b'][i]; return (Number.isNaN(x) && Number.isNaN(y)) || near(x / more[i], y / less[i]); }));
    if (set.length) { const j = sums.find(q => !r.totals[q].ok) ?? sums[0]; let gap = 0; for (const i of set) gap += Math.abs(gapOf(r, j, i)); out.push({ k: 'twice', side, n: set.length, field: j, gap, like: trait(r, set, side) }); }
  }
  for (const j of nums) {
    const f = r.fields[j], rows = r.rows.changed.filter(i => r.marks[i * N + j] && f.a[i] && f.b[i] && !Number.isNaN(f.a[i] + f.b[i])); if (!rows.length) continue;
    const flip = rows.filter(i => near(f.a[i], -f.b[i])); if (flip.length) out.push({ k: 'sign', field: j, n: flip.length, of: rows.length });
    // The same factor in every row: thousands, percent, a tax or an exchange rate
    if (rows.length > 2 && flip.length < rows.length / 2) {
      const q = rows.map(i => f.b[i] / f.a[i]).sort((x, y) => x - y), m = q[q.length >> 1], fit = rows.filter(i => Math.abs(f.b[i] - f.a[i] * m) <= 0.006 + 1e-4 * Math.abs(f.b[i])).length;
      if (fit >= 0.9 * rows.length && Math.abs(m - 1) > 0.002) { const neat = [1e6, 1e3, 100, 10, 0.1, 0.01, 1e-3, 1e-6].find(x => Math.abs(m / x - 1) < 1e-3); out.push({ k: 'factor', field: j, by: neat ?? m, neat: !!neat, n: fit, of: rows.length }); }
      else for (const [side, from] of [['b', 'a'], ['a', 'b']]) if (rows.every(i => Number.isInteger(f[side][i]) && Math.abs(f[side][i] - f[from][i]) <= 0.5 + 1e-9) && rows.some(i => !Number.isInteger(f[from][i]))) { out.push({ k: 'round', field: j, side, n: rows.length }); break; }
    }
  }
  // The rows that changed have something in common, and none of the causes above says so
  if (r.changed > 1 && !out.some(x => ['twice', 'sign', 'factor', 'round'].includes(x.k))) { const t = trait(r, r.rows.changed, null); if (t) out.push({ k: 'part', ...t }); }
  for (const j of sums) if (r.totals[j].ok && r.changed + r.onlyA + r.onlyB > 1) { const f = r.fields[j]; let n = 0; for (const t of ['changed', 'onlyA', 'onlyB']) for (const i of r.rows[t]) if (Math.abs(gapOf(r, j, i)) > f.slack) n++; if (n > 1) out.push({ k: 'moved', field: j, n }); }
  const blank = r.fields.reduce((s, f) => s + (f.zero ?? 0), 0); if (blank) out.push({ k: 'zero', n: blank }); if (r.empty.a || r.empty.b) out.push({ k: 'zeros', a: r.empty.a, b: r.empty.b });
  return out;
}

/* ---------------------------------------------------------------- the rows, for the page and for a file */

/** The rows of one kind that belong to one part of the gap, `only: { pair, id }`, and hold the words in `find`. */
export function sift(r, tab, only = null, find = '') {
  let l = r.rows[tab];
  if (only) { const v = values(r.a, r.b, r.pairs[only.pair]), s = shorter(v), own = new Set(); v.ids.forEach((id, i) => { if ((s ? s.to[id] : id) === only.id) own.add(r.groups.key[i]); }); l = l.filter(i => own.has(i)); }
  const words = latinWords(find);
  if (words.length) {
    // Which names and days hold each word is worked out once, for every list and every kind of row
    const V = r.keys.map(k => { const v = values(r.a, r.b, r.pairs[k]); if (v.find !== find) { v.text ??= v.list.map(w => (w === null ? '' : v.kind === 'text' ? same(w) : dayText(w))); v.on = words.map(w => Uint8Array.from(v.text, t => (t.includes(w) ? 1 : 0))); v.find = find; } return v; });
    l = l.filter(i => { const at = V.map(v => idOf(r, v, i)); return words.every((_, j) => V.some((v, q) => v.on[j][at[q]])); });
  }
  return l;
}
/** The same rows in the order the page asks for. */
export function pick(r, { tab, field = 0, by = null, up = false, only = null, find = '' }) {
  const l = sift(r, tab, only, find), N = r.fields.length, side = tab === 'onlyB' ? 'b' : 'a', first = tab === 'onlyB' ? r.groups.fb : r.groups.fa, at = i => (first[i] < 0 ? 1e9 + r.groups.fb[i] : first[i]);
  if (by !== null && by < r.keys.length) { const v = values(r.a, r.b, r.pairs[r.keys[by]]), order = v.kind === 'date' ? v.list : v.list.map(w => (w === null ? null : same(w))), C = new Intl.Collator(undefined, { numeric: true }), turn = up ? 1 : -1; return l.slice().sort((x, y) => { const p = order[idOf(r, v, x)], q = order[idOf(r, v, y)]; return p === q ? at(x) - at(y) : p === null ? 1 : q === null ? -1 : turn * (typeof p === 'number' ? p - q : C.compare(p, q)); }); }
  const f = r.fields[field]; if (by === null && (tab === 'same' || f?.kind !== 'number')) return l;
  const size = f.kind !== 'number' ? i => (r.marks[i * N + field] ? 1 : 0) : tab === 'changed' ? i => Math.abs(gapOf(r, field, i)) : i => Math.abs(zero(f[side][i]));
  return l.slice().sort((x, y) => (up ? size(x) - size(y) : size(y) - size(x)) || at(x) - at(y));
}
const latinWords = s => same(s ?? '').split(' ').filter(Boolean), MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];
const dayText = d => { const t = new Date(d * DAY); return `${t.toISOString().slice(0, 10)} ${t.getUTCDate()} ${MONTHS[t.getUTCMonth()]} ${t.getUTCFullYear()} ${t.getUTCDate()}/${t.getUTCMonth() + 1}/${t.getUTCFullYear()}`; };

/** One row as the page shows it: its key, where it stands in both files, and its values. */
export function row(r, k) {
  const { na, nb, fa, fb } = r.groups, N = r.fields.length, line = (t, i) => (i < 0 ? null : t.line[i]), leaf = (t, i) => (i < 0 || !t.leaf ? null : t.leaves[t.leaf[i]]);
  return {
    key: r.keys.map(q => { const v = values(r.a, r.b, r.pairs[q]); return v.list[idOf(r, v, k)]; }), na: na[k], nb: nb[k], ra: line(r.a, fa[k]), rb: line(r.b, fb[k]), la: leaf(r.a, fa[k]), lb: leaf(r.b, fb[k]),
    cells: r.fields.map((f, j) => { const some = s => { if (f.kind === 'number') return Number.isNaN(f[s][k]) ? null : f[s][k]; const m = f.many.get(s + k); return m ? [...m].map(i => f.v.list[i]) : f.v.list[f[s][k]]; }; return { a: na[k] ? some('a') : undefined, b: nb[k] ? some('b') : undefined, off: !!r.marks[k * N + j] }; }),
  };
}

/** Every row that doesn't match, with the changed ones first and the largest gap on top. Each line is { tab, ...row }. */
export function *lines(r) {
  const field = Math.max(0, r.fields.findIndex(f => f.kind === 'number'));
  for (const tab of ['changed', 'onlyA', 'onlyB']) for (const k of pick(r, { tab, field })) yield { tab, k, ...row(r, k) };
}
