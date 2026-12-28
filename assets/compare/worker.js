// Holds both reports and every choice, and answers each press with the finished page text, so the page never freezes. It makes no requests.
import { read, csv } from '../instant/read.js';
import { shape } from '../instant/shape.js';
import { pairUp, choose, compare } from './diff.js';
import { view, half, sheets } from './view.js';
import { book } from './book.js';

const SAID = ['old', 'locked', 'web', 'pdf', 'binary', 'unknown', 'damaged', 'empty', 'unsaved'], FULL = /memory|allocation|string length|array length|array buffer/i, SIDES = ['a', 'b'];
const fresh = tol => ({ hand: {}, alias: {}, keys: null, fields: null, known: [], tol: tol ?? 0.01 });
let side = { a: null, b: null }, want = fresh(), state = {}, r = null, V = null, lang = 'en', example = true, ver = 0;
const newest = { a: 0, b: 0 }, heads = x => (x ? JSON.stringify(x.t.cols.map(c => c.name)) : ''), id = p => `${p.a}:${p.b}`;

/** Compares the two reports with the choices made so far. */
function work() {
  const { a: { t: a }, b: { t: b } } = side, pairs = pairUp(a, b, want.hand), ids = pairs.map(id);
  for (const p of pairs) if (want.alias[id(p)]?.length) { p.alias = want.alias[id(p)]; p.made = undefined; }
  let { keys, fields } = choose(a, b, pairs);
  if (want.keys) {
    // A column that has just found its partner stands where the tool would put it
    const now = [...keys, ...fields], mine = ids.flatMap((x, k) => (want.keys.includes(x) ? [k] : [])); fields = ids.flatMap((x, k) => (!mine.includes(k) && (want.fields.includes(x) || (!want.known.includes(x) && now.includes(k))) ? [k] : [])); keys = mine;
  }
  r = compare(a, b, { pairs, keys, fields, tolerance: want.tol }); V = view(r, { a: side.a.name, b: side.b.name }, lang);
  // The number and the column chosen before, if they are still compared
  const { number, split, ...rest } = state, f = r.fields.findIndex(q => ids[q.pair] === number && q.how === 'sum'), g = ids.indexOf(split); state = { ...rest, ...(f >= 0 ? { field: f } : {}), ...(g >= 0 ? { by: g } : {}) };
}
/** What stays chosen when the comparison is made again: the names of the columns, because their places can change. */
const held = () => ({ set: state.set, number: r && state.field != null ? id(r.pairs[r.fields[state.field].pair]) : state.number, split: r && state.by != null ? id(r.pairs[state.by]) : state.split });
/** The cells of one report. Those of a long one are read again when they are needed, because two of them would fill the memory. */
const cells = async src => (src.text !== undefined ? [{ ...csv(src.text), name: src.name }] : read(src.file.name, await src.file.arrayBuffer())), LONG = 1e6;
function make(src, list, pick, monthFirst, at) {
  const file = src.name ?? src.file.name, t = shape(list, { pick, file: src.text === undefined ? file : '', monthFirst }), sheet = pick !== undefined && t.sheets.length > 1 ? t.sheets.find(s => s.i === pick) : null;
  return { at, src, list: list.reduce((n, s) => n + s.rows.length * (s.rows[s.rows.length >> 1]?.length ?? 0), 0) < LONG ? list : null, file, pick, monthFirst, t, name: sheet ? `${file}, ${sheet.name}` : file };
}
/** `from` names a report that is already here, when only its sheet changes. If it is gone, its file is read again. */
async function load({ from, pick, ...src }, before, at) { const x = from && SIDES.map(s => before[s]).find(x => x?.at === from); return x ? make(x.src, x.list ?? (await cells(x.src)), pick, x.monthFirst, at) : make(src, await cells(src), pick, src.monthFirst, at); }

const act = {
  tab: v => { state = { ...state, tab: v, page: 0, sort: null, up: false }; }, field: v => { const i = r.fields.findIndex(f => f.pair === +v); if (i >= 0) state = { ...state, field: i, by: null, only: null, page: 0 }; }, by: v => { state = { ...state, by: +v, only: null, page: 0 }; },
  only: v => { const [pair, k] = v.split(':').map(Number), same = state.only?.pair === pair && state.only.id === k; state = { ...state, only: same ? null : { pair, id: k }, page: 0 }; if (!same) toRows(); }, all: () => { state = { ...state, only: null, page: 0 }; },
  sort: v => { const k = v === 'g' ? 'g' : r.keys.indexOf(+v), now = state.sort ?? ((state.tab ?? V.first.tab) === 'same' ? null : 'g'); state = { ...state, sort: k, up: now === k ? !state.up : k !== 'g', page: 0 }; if (k < 0) state.sort = null; }, page: v => { state = { ...state, page: Math.max(0, (state.page ?? 0) + +v) }; }, find: v => { state = { ...state, find: v, page: 0 }; }, set: () => { state = { ...state, set: !state.set }; },
  key: ([k, on]) => choice(k, on, true), use: ([k, on]) => choice(k, on, false), tol: v => { const x = Math.abs(parseFloat(String(v).replace(',', '.'))); if (Number.isFinite(x)) want.tol = x; again(); },
  pair: ([a, b]) => { for (const k of Object.keys(want.hand)) if (want.hand[k] === b) delete want.hand[k]; want.hand[a] = b; ver++; again(); },
  join: ([k, x, y]) => { (want.alias[id(r.pairs[k])] ??= []).push([x, y]); again(); }, split: v => { const [k, i] = v.split(':').map(Number); want.alias[id(r.pairs[k])]?.splice(i, 1); again(); },
  // When the dates of both reports can be read two ways, both turn together
  turn: async v => {
    const [s, k] = v.split(':'), o = s === 'a' ? 'b' : 'a', p = r?.pairs.find(q => q[s] === +k);
    for (const [t, c] of [[s, side[s].t.cols[+k]], [o, p && side[o].t.cols[p[o]]]]) if (c?.kind === 'date' && c.order && !c.order.sure) { const x = side[t]; side[t] = make(x.src, x.list ?? (await cells(x.src)), x.pick, c.order.as !== 'mdy', x.at); }
    ver++; again();
  },
};
const again = () => { state = held(); r = null; };
/** A press on a part of the gap shows its rows: in the list where most of them are. */
function toRows() { const s = { ...V.first, ...state }; if (V.count(s, s.tab)) return; const t = ['changed', 'onlyA', 'onlyB', 'same'].find(x => V.count(s, x)); if (t) state = { ...state, tab: t }; }
function choice(k, on, key) {
  const K = new Set(r.keys), F = new Set(r.fields.map(f => f.pair)); if (key) { on ? (K.add(k), F.delete(k)) : (K.delete(k), F.add(k)); } else on ? F.add(k) : F.delete(k);
  const name = l => [...l].map(x => id(r.pairs[x])); want = { ...want, keys: name(K), fields: name(F), known: r.pairs.map(id) }; again();
}

async function handle(m) {
  if (m.lang) lang = m.lang;
  if (m.save) return !r ? { stale: true } : { blob: await book(sheets(r, { a: side.a.name, b: side.b.name }, lang), { rtl: lang === 'ar' }) };
  if (m.do === 'find') { await new Promise(ok => setTimeout(ok)); if (m.id !== typed) return { stale: true }; } // more has been typed since
  let error = null; const step = s => postMessage({ id: m.id, step: s });
  if (m.put) {
    const clear = m.example || example, next = clear ? { a: null, b: null } : { ...side }, before = { a: heads(side.a), b: heads(side.b) }; let got = 0;
    for (const s of SIDES) {
      if (!m.put[s] || newest[s] !== m.id) continue;
      try { step(s); next[s] = await load(m.put[s], side, `${m.id}${s}`); got++; } catch (e) { error ??= { side: s, ...said(e) }; }
    }
    if (!got) return error ? { error: error.error, side: error.side, detail: error.detail } : { stale: true };
    // The next export with the same columns keeps the choices made for this one
    const alike = !clear && SIDES.every(s => !before[s] || before[s] === heads(next[s])); state = alike ? { ...held(), set: false } : {}; side = next; example = !!m.example; if (!alike) want = fresh(clear ? undefined : want.tol); r = null; ver++;
  } else if (m.swap) { const turn = x => x?.split(':').reverse().join(':'), h = held(); side = { a: side.b, b: side.a }; want = { ...want, hand: Object.fromEntries(Object.entries(want.hand).filter(([, y]) => y !== null).map(([x, y]) => [y, +x])), alias: Object.fromEntries(Object.entries(want.alias).map(([k, l]) => [turn(k), l.map(q => [q[1], q[0]])])), keys: want.keys?.map(turn) ?? null, fields: want.fields?.map(turn) ?? null, known: want.known.map(turn) }; state = { number: turn(h.number), split: turn(h.split) }; r = null; ver++; }
  else if (m.do && m.ver === ver) { if (!r && side.a && side.b) work(); await act[m.do]?.(m.v); } // a press on a result that is not there any more changes nothing
  if (!side.a && !side.b) return { lost: true }; // a new worker after a crash holds nothing yet
  if (m.keep) ({ want, state } = m.keep);
  const both = side.a && side.b, one = side.a ? 'a' : 'b'; if (both && !r) { if (m.put) step('work'); work(); } if (!both) r = V = null;
  const about = x => x && { at: x.at, name: x.name, file: x.file, pick: x.pick, monthFirst: x.monthFirst, sheets: x.t.sheets.map(s => ({ i: s.i, name: s.name })), rows: x.t.n };
  return { html: both ? V.html({ ...V.first, ...clean(state) }) : half(side[one].t, one, side[one].name, lang), head: both ? V.head() : '', both: !!both, example, ver, a: about(side.a), b: about(side.b), keep: { want, state }, bad: error };
}
const clean = s => Object.fromEntries(Object.entries(s).filter(([, v]) => v !== undefined));
const said = e => ({ error: SAID.includes(e.message) ? e.message : FULL.test(e?.message) ? 'big' : 'damaged', detail: String(e?.stack ?? e) });

// One message after another. While a file is being read, a newer one for the same place makes it unnecessary.
let last = Promise.resolve(), typed = 0;
onmessage = ({ data: m }) => { if (m.do === 'find') typed = m.id; for (const s of SIDES) if (m.put?.[s]) newest[s] = m.id; last = last.then(async () => { try { postMessage({ id: m.id, ...(await handle(m)) }); } catch (e) { postMessage({ id: m.id, ...said(e) }); } }); };
