/* num2sql in the browser: from a number to the query that produced it.
   The same search, features, weights and verdicts as the Python package (js/check.mjs compares the two).
   Nothing is sent anywhere. */

let T, STOP, YES_NO, NO, NULLS, MODEL, RX;

const L = "\\p{L}\\p{N}_";
/** A Python pattern as a JavaScript one: \w and \b know every alphabet there. */
function rx(s, flags = "") {
  if (s.startsWith("(?i)")) { s = s.slice(4); flags += "i"; }
  s = s.replaceAll("(?P<", "(?<").replaceAll("[\\W_]", "[^\\p{L}\\p{N}]").replace(/\[(\^?)\\w/g, `[$1${L}`)
    .replaceAll("\\w", `[${L}]`).replaceAll("\\b", `(?:(?<=[${L}])(?![${L}])|(?<![${L}])(?=[${L}]))`).replaceAll('\\"', '"');
  return new RegExp(s, flags + "u");
}
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\/]/g, "\\$&");

/** Give the module its word lists (tables.json) and word vectors (words.bin). */
export function setup(tables, buffer) {
  T = tables;
  STOP = new Set(T.stop); YES_NO = new Set(T.yesNo); NO = new Set(T.no); NULLS = new Set(T.nulls);
  const head = new Uint32Array(buffer, 0, 3), [size, n, width] = head;
  const vocab = new TextDecoder().decode(new Uint8Array(buffer, 12, size)).replace(/\n+$/, "").split("\n");
  const scale = new Float32Array(buffer, 12 + size, n), raw = new Int8Array(buffer, 12 + size + 4 * n, n * width);
  MODEL = { width, raw, scale, ids: new Map(vocab.map((w, i) => [w, i])), kept: new Map() };
  const cues = Object.fromEntries(Object.entries(T.cues).map(([k, p]) => [k, rx(p)]));
  RX = {
    number: rx(T.number, "gi"), topK: rx(T.topK, "gi"), years: T.yearRanges.map(([p, k]) => [rx(p, "g"), k]),
    compare: T.compare.map(([p, side, closed]) => [rx(p, "g"), side, closed]), cues, up: rx(T.up), down: rx(T.down), above: rx(T.above),
    below: rx(T.below), between: rx(T.between), per: rx(T.per), missing: rx(T.missing), minus: rx(T.minus), negation: rx(T.negation), each: rx(T.each), led: Object.fromEntries(T.led.map((k) => [k, rx(T.cues[k], "g")])), eachAll: rx(T.each, "g"), trend: rx(T.trend), level: rx(T.level), grewTo: rx(T.grewTo),
    none: rx(" (no|none|zero|never|without|nobody|بدون|صفر|لا) "), units: Object.fromEntries(Object.entries(T.perUnits).map(([k, p]) => [k, rx(p)])),
    notAddable: rx(T.notAddable), id: rx(T.id), thing: rx(T.thing), code: rx(T.code), year: rx(T.year), fiscal: rx(T.fiscal, "gi"), yearMonth: rx(T.yearMonth, "g"), monthNumber: rx(T.monthNumber, "g"), may: rx(T.may, "g"), monthYear: rx(T.monthYear, "g"), yearName: rx(T.yearName), date: rx(T.date, "g"), pctName: rx(T.pctName, "i"), sentence: rx(T.sentence, "g"), abbreviation: rx(T.abbreviation),
    monthBefore: rx(`\\b(?:${T.month})\\.?(?:\\s|\\s?[-'’]\\s?)$`, "i"), monthAfter: rx(`^\\s(?:${T.month})\\b`, "i"),
    numbered: rx(T.numbered),
    leavesOut: rx(T.leavesOut),
    hedges: T.hedges.map(([k, ws]) => [k, new RegExp(`(?:^|\\s)(?:${ws.map(escape).join("|")})(?:\\sa|\\sthe)?$`, "u")]),
    range: /(?<!\d)(?:1[6-9]|20)\d\d(?!\d)/g,
  };
}

// ------------------------------------------------------------------ words

const DIGIT = {}; "٠١٢٣٤٥٦٧٨٩".split("").forEach((c, i) => (DIGIT[c] = i)); "۰۱۲۳۴۵۶۷۸۹".split("").forEach((c, i) => (DIGIT[c] = i));
Object.assign(DIGIT, { "٫": ".", "٬": ",", "٪": "%" });
const digits = (s) => s.replace(/[٠-٩۰-۹٫٬٪]/g, (c) => DIGIT[c]);

function split(text) {
  const s = String(text).normalize("NFKC").replace(/[\u0640\u064b-\u065f\u0670]/g, "").replaceAll("’", "'").replace(/(?<=[a-z])(?=[A-Z])|(?<=[A-Z])(?=[A-Z][a-z])/g, " ").replaceAll("_", " ");
  return (s.match(/[\p{L}\p{Nl}\p{No}]+(?:'[\p{L}\p{Nl}\p{No}]+)?|\p{Nd}+(?:\.\p{Nd}+)?/gu) || []).map((w) => w.toLowerCase().replace(/'s$/, ""));
}

const stems = new Map();
const isDigits = (w) => /^\p{Nd}+$/u.test(w);
function stem(w) {
  let got = stems.get(w);
  if (got === undefined) stems.set(w, (got = cut(w)));
  return got;
}
function cut(w) {
  if (isDigits(w) || w.length < 4) return w;
  if (w[0] >= "\u0600" && w[0] <= "\u06ff") {
    w = w.replace(/[إأآ]/g, "ا").replaceAll("ى", "ي").replaceAll("ة", "ه");
    for (const p of ["وال", "بال", "كال", "فال", "لل", "ال"]) if (w.startsWith(p) && w.length - p.length >= 3) return w.slice(p.length);
    return w;
  }
  for (const [a, b] of [["ies", "y"], ["sses", "ss"], ["ing", ""], ["ied", "y"], ["ed", ""], ["ly", ""], ["es", "e"], ["s", ""]])
    if (w.endsWith(a) && w.length - a.length >= 3 && !w.endsWith("ss")) { w = w.slice(0, w.length - a.length) + b; break; }
  return w.endsWith("e") && w.length > 4 ? w.slice(0, -1) : w;
}

const translated = new Map();
/** English words for an Arabic one. */
function english(w) {
  if (!(w[0] >= "\u0600" && w[0] <= "\u06ff")) return [];
  let got = translated.get(w);
  if (got) return got;
  const s = stem(w), shorter = [s];
  for (const p of "وفبلك") if (s.startsWith(p) && s.length > 3) shorter.push(stem(s.slice(1)));
  for (const x of [...shorter]) for (const e of ["نا", "ها", "هم", "ات", "ين", "ون", "ه", "ي", "ا"]) if (x.endsWith(e) && x.length - e.length >= 3) shorter.push(x.slice(0, -e.length));
  for (const x of [...shorter]) if (x.endsWith("ت") && x.length >= 4) shorter.push(x.slice(0, -1) + "ه"); // "ميزانيتها", its budget, is "ميزانية" and "ها"
  got = []; for (const x of shorter) if (T.arabic[x]) { got = T.arabic[x]; break; }
  translated.set(w, got);
  return got;
}
const meanings = (w) => [...new Set([stem(w), ...english(w).map(stem)])];
const meant = (w) => english(w)[0] ?? w;

function vector(w) {
  let got = MODEL.kept.get(w);
  if (got) return got;
  const plain = w.normalize("NFD").replace(/\p{Mn}/gu, ""), ids = [];
  got = new Float32Array(MODEL.width);
  for (let i = 0; i < plain.length;) {
    let j = plain.length, id;
    for (; j > i; j--) if ((id = MODEL.ids.get((i ? "##" : "") + plain.slice(i, j))) !== undefined) break;
    if (j === i) { ids.length = 0; break; }
    ids.push(id); i = j;
  }
  for (const id of ids) for (let k = 0; k < MODEL.width; k++) got[k] += MODEL.raw[id * MODEL.width + k] * MODEL.scale[id];
  MODEL.kept.set(w, got);
  return got;
}
const norm = (v) => { let s = 0; for (const x of v) s += x * x; return Math.sqrt(s); };
function phrase(words) {
  const out = new Float32Array(MODEL.width);
  for (const w of words) { const v = vector(w); for (let k = 0; k < out.length; k++) out[k] += v[k]; }
  return out;
}
const clip = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
/** Rare words say more than common ones. */
const weight = (w) => isDigits(w) ? 1 : STOP.has(w) ? 0.2 : clip(norm(vector(w)) / 1.5, 0.3, 2);

// ---------------------------------------------------------------- numbers

export class Num {
  constructor(text, value, unit, percent = false, currency = "", word = false) { Object.assign(this, { text, value, unit, percent, currency, word, hedge: "", start: 0, end: 0 }); }
  get roundUnit() {
    if (this.unit !== 1 || this.value === 0 || this.value !== Math.trunc(this.value)) return this.unit;
    let v = Math.abs(this.value), u = 1;
    while (v % 10 === 0) { v /= 10; u *= 10; }
    return u < Math.abs(this.value) ? u : u / 10;
  }
  /** Would an honest writer round x to these digits? */
  matches(x) { const e = 1e-9 * Math.max(1, Math.abs(x)); return x >= this.value - this.unit / 2 - e && x <= this.value + this.unit / 2 + e; }
  /** The same, allowing for "nearly half", "over 300" and round numbers. */
  roughly(x) {
    const off = x - this.value, ru = this.roundUnit, wide = Math.max(ru, this.unit), size = Math.abs(this.value);
    let near = ru > this.unit ? ru / 2 : 0;
    if (this.word && this.percent) near = 1.1 * this.unit;
    if (this.hedge === "about" || this.hedge === "nearly") near = Math.max(near, wide / 2, 0.03 * size);
    let ok = Math.abs(off) <= near * (1 + 1e-9);
    const far = Math.max(wide, 0.1 * size);
    if (this.hedge === "over") ok = off > 0 && off <= far;
    else if (this.hedge === "under") ok = off < 0 && off >= -far;
    else if (this.hedge === "nearly") ok ||= off < 0 && off >= -far;
    return ok && !this.matches(x);
  }
  fits(x) { return this.matches(x) || this.roughly(x); }
}

function wordValue(s) {
  let total = 0, part = 0;
  for (const w of s.toLowerCase().split(/[\s-]+/)) {
    if (w in T.units) part += T.units[w];
    else if (w in T.tens) part += T.tens[w];
    else if (w === "hundred") part = Math.max(part, 1) * 100;
    else if (w === "dozen") part = Math.max(part, 1) * 12;
    else if (w === "thousand") { total += Math.max(part, 1) * 1000; part = 0; }
    else if (w === "a") part = 0;
  }
  return total + part;
}

/** خمسة وعشرون is five and twenty. */
const arabicValue = (s) => s.split(/\s+/).reduce((sum, w) => sum + (T.arWords[w] || T.arWords[w.slice(1)] || 0), 0);

export function findNumbers(text) {
  const t = digits(text), out = [];
  for (const m of t.matchAll(RX.number)) {
    const g = m.groups;
    if (g.ord) continue;
    let n;
    if (g.num) {
      const raw = g.num.replace(/[,،]/g, ""), scale = T.scales[(g.scale || "").toLowerCase()] ?? 1, d = raw.includes(".") ? raw.split(".")[1].length : 0;
      n = new Num("", Number(raw) * scale * (g.sign ? -1 : 1), 10 ** -d * scale, !!(g.pct || g.lead), (g.cur || (!g.pct && !g.lead && g.aft) || "").trim());
    } else if (g.fscale) { const scale = T.scales[g.fscale.toLowerCase()]; n = new Num("", T.fractions[g.frac.toLowerCase()] / 100 * scale, scale / 10, false, "", true); } // half a million
    else if (g.frac) n = new Num("", T.fractions[g.frac.toLowerCase()], 5, true, "", true);
    else if (g.word) { const scale = T.scales[(g.wscale || "").toLowerCase()] ?? 1; n = new Num("", wordValue(g.word) * scale, scale, !!g.wpct, "", true); }
    else { const scale = T.scales[g.arscale || ""] ?? 1; n = new Num("", arabicValue(g.ar) * scale, scale, !!g.arpct, "", true); }
    n.start = m.index + m[0].length - m[0].trimStart().length; n.end = m.index + m[0].length;
    n.text = text.slice(n.start, n.end);
    const before = t.slice(0, n.start).toLowerCase().split(/\s+/).filter(Boolean).join(" ").slice(-24);
    n.hedge = RX.hedges.find(([, r]) => r.test(before))?.[0] ?? "";
    out.push(n);
  }
  return out;
}

export function parse(text) {
  const alone = { quarter: 25, third: 100 / 3, fifth: 20, tenth: 10 }[String(text).trim().toLowerCase()];
  if (alone) return new Num(String(text), alone, 5, true, "", true);
  const n = findNumbers(String(text))[0];
  if (!n) throw new Error(`no number in "${text}"`);
  return n;
}

export function show(x, percent = false) {
  if (!Number.isFinite(x)) return "nothing";
  const s = x === Math.trunc(x) && Math.abs(x) < 1e15 ? x.toLocaleString("en-US")
    : Math.abs(x) >= 1 ? x.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : String(Number(x.toPrecision(4)));
  return s + (percent ? "%" : "");
}

// ------------------------------------------------------------------ table

export const q = (name) => '"' + name.replaceAll('"', '""') + '"';
const lit = (v) => typeof v === "number" ? String(v) : "'" + String(v).replaceAll("'", "''") + "'";
const NUMERIC = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/, BLANK = new Set(["-", "–", "—", ".", "..", "*"]);
function numeric(s) {
  s = s.replaceAll("−", "-").replace(/^\((.*)\)$/, "-$1").replace(/[$€£¥,%\s]/g, "");
  return NUMERIC.test(s) ? Number(s) : NaN;
}

const MON = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
const LONG = Object.fromEntries("january february march april may june july august september october november december".split(" ").map((m, i) => [m, i + 1]));
/** A reader for one date format: text -> days since 1970, or NaN. */
function dateReader(format) {
  const keys = [], P = { Y: "(\\d{1,4})", y: "(\\d{1,2})", m: "(\\d{1,2})", d: "(\\d{1,2})", H: "(\\d{1,2})", M: "(\\d{1,2})", S: "(\\d{1,2})", b: "([a-z]{3})", B: "([a-z]+)" };
  const re = new RegExp("^" + format.replace(/%(\w)|[.\-/]/g, (all, k) => k ? (keys.push(k), P[k]) : "\\" + all).replace("T(", "T(") + "$", "i");
  return (s) => {
    const m = re.exec(s);
    if (!m) return NaN;
    const v = { m: 1, d: 1, H: 0, M: 0, S: 0 };
    keys.forEach((k, i) => (v[k] = k === "b" ? MON[m[i + 1].toLowerCase()] : k === "B" ? LONG[m[i + 1].toLowerCase()] : Number(m[i + 1])));
    const year = v.Y ?? (v.y < 69 ? 2000 + v.y : 1900 + v.y), month = v.b ?? v.B ?? v.m;
    if (!month || month > 12 || !v.d || v.H > 23 || v.M > 59 || v.S > 59) return NaN;
    const day = new Date(0); day.setUTCFullYear(year, month - 1, v.d);
    return day.getUTCMonth() === month - 1 ? Math.round(day.getTime() / 864e5) : NaN;
  };
}

/** Rows of a CSV, TSV or semicolon file. */
export function readCsv(text) {
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  const head = text.slice(0, 20000).replace(/"[^"]*"/g, "").split(/\r?\n/).filter(Boolean).slice(0, 20);
  let sep = ",", best = 0;
  for (const s of [",", ";", "\t", "|"]) {
    const per = head.map((l) => l.split(s).length - 1), least = Math.min(...(per.length > 1 ? per.slice(0, -1) : per));
    if (least > 0 && least * 2 + (per.every((x) => x === per[0]) ? 1 : 0) > best) { best = least * 2 + (per.every((x) => x === per[0]) ? 1 : 0); sep = s; }
  }
  const rows = []; let row = [], i = 0; const n = text.length, code = sep.charCodeAt(0);
  while (i < n) {
    let cell;
    if (text.charCodeAt(i) === 34) {
      let from = i + 1, parts = "";
      for (;;) {
        const j = text.indexOf('"', from);
        if (j < 0) { parts += text.slice(from); i = n; break; }
        if (text.charCodeAt(j + 1) === 34) { parts += text.slice(from, j + 1); from = j + 2; continue; }
        parts += text.slice(from, j); i = j + 1; break;
      }
      const s = i; while (i < n && text.charCodeAt(i) !== code && text.charCodeAt(i) !== 10 && text.charCodeAt(i) !== 13) i++;
      cell = parts + text.slice(s, i);
    } else {
      const s = i; while (i < n && text.charCodeAt(i) !== code && text.charCodeAt(i) !== 10 && text.charCodeAt(i) !== 13) i++;
      cell = text.slice(s, i);
    }
    row.push(cell);
    if (i < n && text.charCodeAt(i) === code) { i++; if (i === n) row.push(""); continue; }
    if (text.charCodeAt(i) === 13) i++;
    if (text.charCodeAt(i) === 10) i++;
    if (row.length > 1 || row[0].trim()) rows.push(row);
    row = [];
  }
  if (row.length > 1 || row[0]?.trim()) rows.push(row);
  return rows;
}

const MAX_VALUES = 50000;
const isYears = (v) => v.length && v[0] >= 1500 && v[v.length - 1] <= 2200;
const plain = (x) => String(x);

class Range {
  constructor(lo, hi, closed = true) { Object.assign(this, { lo, hi, closed }); }
  toString() {
    if (this.lo !== null && this.hi !== null) return `${plain(this.lo)} to ${plain(this.hi)}`;
    const up = this.hi === null;
    return (up ? (this.closed ? "at least " : "over ") : this.closed ? "at most " : "under ") + plain(up ? this.lo : this.hi);
  }
  has(x) {
    if (Number.isNaN(x)) return false;
    return (this.lo === null || (this.closed ? x >= this.lo : x > this.lo)) && (this.hi === null || (this.closed ? x <= this.hi : x < this.hi));
  }
}

/** One table, coded so that many filters can be tried quickly. rows[0] holds the column names. */
export class Table {
  constructor(rows, name = "data") {
    this.name = name.replace(/\.[^.]*$/, "").replace(new RegExp(`[^${L}]+`, "gu"), "_").replace(/^_+|_+$/g, "") || "data";
    const head = rows[0].map((h, i) => String(h ?? "").trim() || `column${i}`), used = new Set();
    this.cols = head.map((h) => { let x = h; for (let k = 1; used.has(x.toLowerCase()); k++) x = `${h}_${k}`; used.add(x.toLowerCase()); return x; });
    this.n = rows.length - 1; this.dims = []; this.measures = []; this.kinds = {}; this.cells = [];
    this.cols.forEach((c, k) => this.column(c, k, rows));
  }
  column(c, k, rows) {
    const n = this.n, text = new Array(n);
    let full = 0;
    for (let i = 0; i < n; i++) { const v = String(rows[i + 1][k] ?? "").trim(); text[i] = NULLS.has(v) ? null : v; if (text[i] !== null) full++; }
    // A sample says what the column could be. Only that is tested on every row.
    const step = Math.max(1, Math.floor(n / 500)); let few = []; for (let i = 0; i < n; i += step) if (text[i] !== null) few.push(text[i]);
    if (!few.length && full) few = text.filter((v) => v !== null); // almost empty: look at all it has
    const count = (xs, f) => xs.reduce((s, v) => s + (v !== null && f(v) ? 1 : 0), 0), isNum = (v) => BLANK.has(v) || !Number.isNaN(numeric(v)), zero = (v) => /^0[0-9]/.test(v);
    const number = few.length && count(few, isNum) >= 0.4 * few.length && count(few, zero) <= 0.1 * few.length;
    let read = null, best = 0;
    for (const f of T.dates) { const r = dateReader(f), k = count(few, (v) => !Number.isNaN(r(v))); if (k > best) { best = k; read = r; } }
    const nums = number && full ? count(text, isNum) : 0, zeros = nums ? count(text, zero) : 0;
    if (full && number && nums >= 0.98 * full && zeros < 0.05 * full) return this.numbers(c, Float64Array.from(text, (v) => v === null ? NaN : numeric(v)));
    if (full && read && best >= 0.9 * few.length) {
      const days = Float64Array.from(text, (v) => v === null ? NaN : read(v));
      if (days.reduce((s, d) => s + !Number.isNaN(d), 0) >= 0.98 * full) return this.dates(c, days);
    }
    this.text(c, text);
    if (full && number && nums >= 0.5 * full && zeros < 0.05 * full) {
      const x = Float64Array.from(text, (v) => v === null ? NaN : numeric(v)), u = distinct(x);
      const simple = text.every((v, i) => { if (v === null) return true; const s = v.replaceAll(",", ""), y = NUMERIC.test(s) ? Number(s) : NaN; return Object.is(x[i], y) || x[i] === y; });
      const strip = `regexp_replace(regexp_replace(replace(${q(c)}, '−', '-'), '^\\((.*)\\)$', '-\\1'), '[$€£¥,%\\s]', '', 'g')`;
      this.measure(c, x, u, `TRY_CAST(${simple ? `replace(${q(c)}, ',', '')` : strip} AS DOUBLE)`);
    }
  }
  numbers(c, x) {
    this.kinds[c] = "number"; this.cells.push(x);
    const u = distinct(x), n = this.n, whole = u.every((v) => v === Math.floor(v)), flag = u.length === 2 && u[0] === 0 && u[1] === 1;
    if (!flag) this.measure(c, x, u);
    const few = u.length <= Math.max(60, Math.min(400, 0.05 * n)) || (whole && numbered(c, u) && u.length < Math.min(0.98 * n, MAX_VALUES));
    const listed = whole && few && (!u.length || Math.max(-u[0], u[u.length - 1]) < 2 ** 53);
    if (listed) { const at = new Map([...u].map((v, i) => [v, i])); this.add(c, "", Int32Array.from(x, (v) => Number.isNaN(v) ? -1 : at.get(v)), [...u]); }
    if (u.length > 2 && u[0] === 0) this.add(c, "any", Int32Array.from(x, (v) => v > 0 ? 0 : listed ? -1 : v === 0 ? 1 : -1), listed ? ["> 0"] : ["> 0", "0"], x.reduce((s, v) => s + !Number.isNaN(v), 0));
    this.empty(c, (i) => Number.isNaN(x[i]));
  }
  measure(c, x, u, expr = "") {
    const whole = u.every((v) => v === Math.floor(v)), year = whole && isYears(u), key = whole && u.length === this.n && this.n > 60;
    this.measures.push({ col: c, data: x, integer: whole, addable: !(year || key || RX.notAddable.test(c)), label: (whole && numbered(c, u)) || (year && RX.year.test(c)), fraction: !whole && u[0] >= -1 && u[u.length - 1] <= 1, sql: expr || q(c) });
  }
  text(c, text) {
    this.kinds[c] = "text"; this.cells.push(text);
    const seen = new Map(), codes = new Int32Array(this.n);
    text.forEach((v, i) => { if (v === null) codes[i] = -1; else { let k = seen.get(v); if (k === undefined) seen.set(v, (k = seen.size)); codes[i] = k; } });
    if (seen.size <= MAX_VALUES) this.add(c, "", codes, [...seen.keys()]);
    this.empty(c, (i) => codes[i] < 0);
  }
  dates(c, days) {
    this.kinds[c] = "date"; this.cells.push(days);
    const n = this.n, year = new Float64Array(n), month = new Float64Array(n), lo = Date.UTC(1000, 0, 1) / 864e5, hi = Date.UTC(9999, 11, 31) / 864e5;
    const bad = (i) => !(days[i] >= lo && days[i] <= hi), D = new Date(0);
    for (let i = 0; i < n; i++) if (!bad(i)) { D.setTime(days[i] * 864e5); year[i] = D.getUTCFullYear(); month[i] = D.getUTCMonth(); }
    const p2 = (x) => String(x).padStart(2, "0");
    for (const [part, f, name] of [
      ["year", (i) => year[i], (v) => v], ["quarter", (i) => Math.floor(month[i] / 3) + 1, (v) => v], ["month", (i) => month[i] + 1, (v) => v],
      ["year-month", (i) => year[i] * 12 + month[i], (v) => `${Math.floor(v / 12)}-${p2((v % 12) + 1)}`], ["weekday", (i) => (((days[i] + 3) % 7) + 7) % 7 + 1, (v) => v],
      ["day", (i) => days[i], (v) => new Date(v * 864e5).toISOString().slice(0, 10)]]) {
      const x = new Float64Array(n); for (let i = 0; i < n; i++) x[i] = bad(i) ? NaN : f(i);
      const u = distinct(x);
      if ((part === "year-month" || part === "day") && u.length > 5000) continue;
      const at = new Map([...u].map((v, i) => [v, i]));
      this.add(c, part, Int32Array.from(x, (v) => Number.isNaN(v) ? -1 : at.get(v)), [...u].map(name));
    }
    this.empty(c, bad);
  }
  empty(c, missing) { const codes = new Int32Array(this.n); for (let i = 0; i < this.n; i++) codes[i] = missing(i) ? 0 : -1; this.add(c, "empty", codes, ["empty"], this.n); }
  add(col, part, codes, values, filled) {
    const counts = new Int32Array(values.length); let k = 0, most = 0;
    for (const c of codes) if (c >= 0) { counts[c]++; k++; }
    for (const c of counts) most = Math.max(most, c);
    if (values.length && most > 0 && most < this.n) this.dims.push({ col, part, codes, values, counts, n: values.length, filled: filled || k });
  }
  where(d, i) {
    let c = q(d.col); const v = d.values[i];
    if (d.part === "range") {
      c = this.kinds[d.col] === "date" ? `year(${c})` : this.measures.find((m) => m.col === d.col)?.sql ?? c;
      if (v.lo !== null && v.hi !== null) return `${c} BETWEEN ${plain(v.lo)} AND ${plain(v.hi)}`;
      return v.hi === null ? `${c} ${v.closed ? ">=" : ">"} ${plain(v.lo)}` : `${c} ${v.closed ? "<=" : "<"} ${plain(v.hi)}`;
    }
    return { any: `${c} ${i === 0 ? ">" : "="} 0`, empty: `${c} IS NULL`, "": `${c} = ${lit(v)}`, year: `year(${c}) = ${v}`, quarter: `quarter(${c}) = ${v}`, month: `month(${c}) = ${v}`,
      weekday: `isodow(${c}) = ${v}`, "year-month": `strftime(${c}, '%Y-%m') = ${lit(v)}`, day: `CAST(${c} AS DATE) = ${lit(v)}` }[d.part];
  }
  label(d, i) {
    const v = d.values[i];
    if (d.part === "any") return i === 0 ? "more than 0" : "0";
    if (d.part === "month") return T.months[v - 1];
    if (d.part === "weekday") return T.weekdays[v - 1];
    if (d.part === "quarter") return `Q${v}`;
    if (d.part === "year-month") return `${T.months[Number(v.slice(5)) - 1]} ${v.slice(0, 4)}`;
    return String(v);
  }
}

/** Whole numbers that name something: a customer number, or 12583 in a column called "Customer". */
const numbered = (name, u) => RX.id.test(name) || (RX.thing.test(name) && u.length > 0 && u[0] >= 1000 && u[u.length - 1] < Math.min(1e15, 10 ** String(u[0]).length));

function distinct(x) {
  const s = Float64Array.from(x.filter((v) => !Number.isNaN(v))).sort();
  let k = 0; for (let i = 0; i < s.length; i++) if (!i || s[i] !== s[i - 1]) s[k++] = s[i];
  return s.slice(0, k);
}

// ----------------------------------------------------------------- search

const [COUNT, PERCENT, SUM, AVG, MIN, MAX, MEDIAN, DISTINCT, SHARE, VALUE, GROWTH, CHANGE, RATIO, GAP, TOP] = Array.from({ length: 15 }, (_, i) => i);
const [ALL_ROWS, FILLED, OF_FIRST, OF_SECOND, OF_REST] = [0, 1, 2, 3, 4], [G_SUM, G_AVG, G_COUNT] = [0, 1, 2], LAST_YEAR = 4;
const COLS = ["agg", "measure", "d1", "v1", "d2", "v2", "d3", "v3", "base", "value", "rows"];

/** Candidate queries as columns, one place per query. */
class Pool {
  constructor(size = 1024) { this.n = 0; this.around = 0; this.room = size; for (const c of COLS) this[c] = c === "value" ? new Float64Array(size) : new Int32Array(size); }
  grow(more) {
    if (this.n + more <= this.room) return;
    this.room = Math.max(this.n + more, 2 * this.room);
    for (const c of COLS) { const x = new this[c].constructor(this.room); x.set(this[c].subarray(0, this.n)); this[c] = x; }
  }
  push(agg, value, rows, measure = -1, d1 = -1, v1 = -1, d2 = -1, v2 = -1, d3 = -1, v3 = -1, base = 0) {
    if (!Number.isFinite(value)) return;
    this.grow(1);
    const i = this.n++;
    this.agg[i] = agg; this.value[i] = value; this.rows[i] = rows; this.measure[i] = measure; this.d1[i] = d1; this.v1[i] = v1; this.d2[i] = d2; this.v2[i] = v2;
    this.d3[i] = d3; this.v3[i] = v3; this.base[i] = base;
  }
  at(agg, value, rows, measure, fs, base = 0) { const [a = [-1, -1], b = [-1, -1], c = [-1, -1]] = fs; this.push(agg, value, rows, measure, a[0], a[1], b[0], b[1], c[0], c[1], base); }
  copy(p, i) { this.push(p.agg[i], p.value[i], p.rows[i], p.measure[i], p.d1[i], p.v1[i], p.d2[i], p.v2[i], p.d3[i], p.v3[i], p.base[i]); }
  filters(i) { const out = []; for (const [d, v] of [[this.d1[i], this.v1[i]], [this.d2[i], this.v2[i]], [this.d3[i], this.v3[i]]]) if (d >= 0) out.push([d, v]); return out; }
  /** A result the way people write it: "refunds of $90" may be stored as -90, and "fell 5%" is a change of -5%. */
  seen(i, number, minus, way) { const a = this.agg[i], v = this.value[i], grew = a === GROWTH || a === CHANGE; return number < 0 ? v : grew && way ? way * v : minus || grew || a === GAP ? Math.abs(v) : v; }
}

/** The month, quarter or year that value ``v`` is compared with. */
const periodBefore = (d, v, base) => base >= LAST_YEAR ? d.values.indexOf(`${Number(d.values[v].slice(0, 4)) - 1}${d.values[v].slice(4)}`) : v - 1;

function* combos(n, k, from = 0, got = []) { if (got.length === k) { yield got; return; } for (let i = from; i < n; i++) yield* combos(n, k, i + 1, [...got, i]); }
const allRows = (n) => { const x = new Int32Array(n); for (let i = 0; i < n; i++) x[i] = i; return x; };
function rowsOf(d, v) { const out = new Int32Array(d.counts[v]); let k = 0; for (let i = 0; i < d.codes.length; i++) if (d.codes[i] === v) out[k++] = i; return out; }
/** Sum, mean and so on of the numbers in x at these rows. */
function summary(x, rows) {
  const v = []; let sum = 0; for (const r of rows) if (!Number.isNaN(x[r])) { v.push(x[r]); sum += x[r]; }
  const s = Float64Array.from(v).sort(), n = s.length;
  return { n, sum, lo: s[0], hi: s[n - 1], mid: n ? (s[(n - 1) >> 1] + s[n >> 1]) / 2 : NaN };
}

class Engine {
  constructor(table) {
    this.t = table; this.dims = table.dims; this.measures = table.measures; this.cols = table.cols;
    const words = split(table.name).map(stem), named = new Set([...this.cols, ...this.dims.filter((d) => d.part === "" && d.n <= 60).flatMap((d) => d.values.map(String))].flatMap(split).map(stem));
    this.noun = words.length === 1 && !named.has(words[0]) ? words[0] : "";
    this.names = new Map(); this.sums = new Map(); this.fulls = new Map(); this.kept = null;
    this.whole = this.measures.map((m) => { if (m.label) return 0; let s = 0, below = 0; for (const v of m.data) if (!Number.isNaN(v)) { s += v; if (v < 0) below -= v; } return below <= 0.2 * (s + below) ? s : 0; });
    /** rows in the order of each measure, so that every group comes out sorted */
    this.order = this.measures.map((m) => { const x = m.data, r = allRows(x.length).filter((i) => !Number.isNaN(x[i])); return r.sort((a, b) => x[a] - x[b]); });
  }
  extend(extra) {
    if (!extra.length) return this;
    const base = this.one(), e = Object.assign(Object.create(Engine.prototype), this);
    e.dims = [...this.dims, ...extra]; e.sums = new Map(this.sums); e.fulls = new Map(this.fulls);
    const p = new Pool(base.n + 256);
    for (const c of COLS) p[c].set(base[c].subarray(0, base.n)); p.n = base.n;
    for (let k = this.dims.length; k < e.dims.length; k++) e.filter(p, k);
    e.kept = p;
    return e;
  }
  one() {
    if (this.kept) return this.kept;
    const p = new Pool(4096), t = this.t;
    p.push(COUNT, t.n, t.n);
    this.measures.forEach((m, j) => {
      const s = summary(m.data, allRows(t.n));
      if (!s.n) return;
      if (!m.label) { p.push(SUM, s.sum, s.n, j); p.push(AVG, s.sum / s.n, s.n, j); p.push(MEDIAN, s.mid, s.n, j); }
      p.push(MIN, s.lo, s.n, j); p.push(MAX, s.hi, s.n, j);
    });
    for (const d of this.dims) {
      const c = this.cols.indexOf(d.col);
      if (["", "year", "year-month", "day"].includes(d.part) && d.n > 1 && !(d.n === t.n && d.part === "")) p.push(DISTINCT, d.n, d.filled, c);
      if (d.filled < t.n) p.push(COUNT, d.filled, d.filled, c);
    }
    const listed = new Set(this.dims.map((d) => d.col));
    for (const m of this.measures) if (m.label && !listed.has(m.col)) { const many = distinct(m.data).length, full = m.data.reduce((s, v) => s + !Number.isNaN(v), 0); if (many > 1 && many < full) p.push(DISTINCT, many, full, this.cols.indexOf(m.col)); }
    for (let k = 0; k < this.dims.length; k++) this.filter(p, k);
    return (this.kept = p);
  }
  filter(p, k) {
    const d = this.dims[k], n = this.t.n;
    for (let i = 0; i < d.n; i++) p.push(COUNT, d.counts[i], d.counts[i], -1, k, i);
    for (let i = 0; i < d.n; i++) p.push(PERCENT, (100 * d.counts[i]) / n, d.counts[i], -1, k, i);
    if (d.filled < n) for (let i = 0; i < d.n; i++) p.push(PERCENT, (100 * d.counts[i]) / d.filled, d.counts[i], -1, k, i, -1, -1, -1, -1, FILLED);
    this.measures.forEach((m, j) => { if (m.col !== d.col || d.part === "range") this.group(p, this.order[j], d.codes, d.n, j, (g) => [[k, g]]); });
  }
  total(k, j) {
    const key = k + ":" + j;
    if (!this.sums.has(key)) { const d = this.dims[k], x = this.measures[j].data, s = new Float64Array(d.n); for (let i = 0; i < x.length; i++) if (d.codes[i] >= 0 && !Number.isNaN(x[i])) s[d.codes[i]] += x[i]; this.sums.set(key, s); }
    return this.sums.get(key);
  }
  count(k, j) {
    const key = k + ":" + j;
    if (!this.fulls.has(key)) { const d = this.dims[k], x = this.measures[j].data, s = new Int32Array(d.n); for (let i = 0; i < x.length; i++) if (d.codes[i] >= 0 && !Number.isNaN(x[i])) s[d.codes[i]]++; this.fulls.set(key, s); }
    return this.fulls.get(key);
  }
  /** Every function of measure j for each group. ``order`` lists the rows by the size of the measure. */
  group(p, order, codes, n, j, at, second = null) {
    const m = this.measures[j], x = m.data, cnt = new Int32Array(n), total = new Float64Array(n);
    let inside = 0;
    for (const r of order) { const c = codes[r]; inside += x[r]; if (c >= 0) { cnt[c]++; total[c] += x[r]; } }
    const start = new Int32Array(n + 1); for (let g = 0; g < n; g++) start[g + 1] = start[g] + cnt[g];
    const v = new Float64Array(start[n]), next = start.slice(0, n);
    for (const r of order) { const c = codes[r]; if (c >= 0) v[next[c]++] = x[r]; }
    const each = (f) => { for (let g = 0; g < n; g++) if (cnt[g]) f(g); };
    each((g) => { if (cnt[g] === 1) p.at(VALUE, total[g], 1, j, at(g)); });
    for (const [agg, f] of [[SUM, (g) => total[g]], [AVG, (g) => total[g] / cnt[g]], [MIN, (g) => v[start[g]]], [MAX, (g) => v[start[g + 1] - 1]],
      [MEDIAN, (g) => (v[start[g] + ((cnt[g] - 1) >> 1)] + v[start[g] + (cnt[g] >> 1)]) / 2]])
      if (!m.label || agg === MIN || agg === MAX) each((g) => { if (cnt[g] > 1) p.at(agg, f(g), cnt[g], j, at(g)); });
    if (this.whole[j] > 0) {
      each((g) => p.at(SHARE, (100 * total[g]) / this.whole[j], cnt[g], j, at(g)));
      if (second !== null) {
        const across = this.total(second, j);
        if (inside > 0) each((g) => p.at(SHARE, (100 * total[g]) / inside, cnt[g], j, at(g), OF_FIRST));
        each((g) => { if (across[g] > 0) p.at(SHARE, (100 * total[g]) / across[g], cnt[g], j, at(g), OF_SECOND); });
      }
    }
  }
  two(first, measures, second) {
    const p = new Pool(65536), special = (d) => d.part === "range" || d.part === "any" || d.part === "empty";
    for (const [k, i] of first) {
      const d = this.dims[k];
      if (d.counts[i] < 2) continue;
      const rows = rowsOf(d, i), sorted = measures.map((j) => this.order[j].filter((r) => d.codes[r] === i));
      for (const k2 of second) {
        const e = this.dims[k2];
        if (k2 === k || (e.col === d.col && (!(e.part && d.part) || special(e) || special(d)))) continue;
        const cnt = new Int32Array(e.n); for (const r of rows) if (e.codes[r] >= 0) cnt[e.codes[r]]++;
        const g = []; for (let v = 0; v < e.n; v++) if (cnt[v] > 0 && cnt[v] < rows.length) g.push(v);
        if (!g.length) continue;
        for (const v of g) p.push(COUNT, cnt[v], cnt[v], -1, k, i, k2, v);
        for (const v of g) p.push(PERCENT, (100 * cnt[v]) / rows.length, cnt[v], -1, k, i, k2, v, -1, -1, OF_FIRST);
        for (const v of g) p.push(PERCENT, (100 * cnt[v]) / e.counts[v], cnt[v], -1, k, i, k2, v, -1, -1, OF_SECOND);
        for (const v of g) p.push(PERCENT, (100 * cnt[v]) / this.t.n, cnt[v], -1, k, i, k2, v);
        measures.forEach((j, w) => { const c = this.measures[j].col; if (c !== d.col && c !== e.col) this.group(p, sorted[w], e.codes, e.n, j, (v) => [[k, i], [k2, v]], k2); });
      }
    }
    return p;
  }
  /** Rows that meet two or three of the given filters, where every filter leaves something out. */
  /** One filter per column, except that "Q4 2011" is a year and a quarter. */
  apart(fs) { const ds = fs.map(([k]) => this.dims[k]); return ds.every((a, i) => ds.slice(i + 1).every((b) => a.col !== b.col || [a.part, b.part].sort().join() === "quarter,year")); }
  *named(first, sizes = [2, 3]) {
    const N = this.t.n;
    for (const n of sizes) for (const which of combos(first.length, n)) {
      const fs = which.map((w) => first[w]);
      if (!this.apart(fs)) continue;
      const rows = [], rest = new Array(n).fill(0), ds = fs.map(([k]) => this.dims[k].codes), vs = fs.map((f) => f[1]);
      for (let r = 0; r < N; r++) {
        let miss = 0, last = -1;
        for (let a = 0; a < n; a++) if (ds[a][r] !== vs[a]) { miss++; last = a; }
        if (!miss) rows.push(r); else if (miss === 1) rest[last]++;
      }
      if (rows.length && rest.every((x) => x > 0)) yield [fs, rows, rest.map((x) => x + rows.length)];
    }
  }
  three(first, measures) {
    const p = new Pool();
    for (const [fs, rows, rest] of this.named(byPair(first), [3])) {
      p.at(COUNT, rows.length, rows.length, -1, fs);
      const cols = new Set(fs.map(([k]) => this.dims[k].col)), ms = measures.filter((j) => !cols.has(this.measures[j].col));
      const got = new Map();
      for (const j of ms) {
        const m = this.measures[j], s = summary(m.data, rows); got.set(j, s);
        if (s.n === 1) p.at(VALUE, s.lo, 1, j, fs);
        else if (s.n) {
          if (!m.label) { p.at(SUM, s.sum, s.n, j, fs); p.at(AVG, s.sum / s.n, s.n, j, fs); p.at(MEDIAN, s.mid, s.n, j, fs); }
          p.at(MIN, s.lo, s.n, j, fs); p.at(MAX, s.hi, s.n, j, fs);
        }
      }
      for (let last = 0; last < 3; last++) {
        const order = [...fs.filter((_, n) => n !== last), fs[last]], [a, b] = order;
        p.at(PERCENT, (100 * rows.length) / rest[last], rows.length, -1, order, OF_REST);
        for (const j of ms) if (this.whole[j] > 0) {
          const x = this.measures[j].data, da = this.dims[a[0]].codes, db = this.dims[b[0]].codes; let s = 0;
          for (let r = 0; r < x.length; r++) if (da[r] === a[1] && db[r] === b[1] && !Number.isNaN(x[r])) s += x[r];
          if (s > 0) p.at(SHARE, (100 * got.get(j).sum) / s, rows.length, j, order, OF_REST);
        }
      }
    }
    return p;
  }
  isYear(k) { const d = this.dims[k]; return d.part === "" && this.t.kinds[d.col] === "number" && d.n > 1 && isYears(d.values); }
  compare(first, pairs, percent, gap, sign) {
    const p = new Pool(), js = [...new Set(pairs.flat())].sort((a, b) => a - b);
    const add = (total, count, rows, at, n) => {
      for (const [a, b] of pairs) {
        const ok = []; for (let g = 0; g < n; g++) if (count[a][g] > 0 && count[b][g] > 0 && total[b][g] !== 0) ok.push(g);
        for (const g of ok) p.at(RATIO, ((percent ? 100 : 1) * total[a][g]) / total[b][g], rows[g], a, at(g), b);
        if (gap) for (const g of ok) {
          const d = percent ? 100 * (total[a][g] / total[b][g] - 1) : total[a][g] - total[b][g];
          if (percent ? d !== 0 && (sign === 0 || Math.sign(d) === sign) : d > 0) p.at(GAP, d, rows[g], a, at(g), b);
        }
      }
    };
    const of = (rows) => { const total = {}, count = {}; for (const j of js) { const x = this.measures[j].data; let s = 0, c = 0; for (const r of rows) if (!Number.isNaN(x[r])) { s += x[r]; c++; } total[j] = [s]; count[j] = [c]; } return [total, count]; };
    add(...of(allRows(this.t.n)), [this.t.n], () => [], 1);
    this.dims.forEach((d, k) => { if (d.n > 1 && d.n <= 5000) add(Object.fromEntries(js.map((j) => [j, this.total(k, j)])), Object.fromEntries(js.map((j) => [j, this.count(k, j)])), d.counts, (g) => [[k, g]], d.n); });
    const periods = this.dims.map((_, k) => k).filter((k) => ["year", "quarter", "month", "year-month"].includes(this.dims[k].part) || this.isYear(k));
    for (const [k1, i] of first.slice(0, 4)) {
      if (this.dims[k1].counts[i] < 2) continue;
      const rows = rowsOf(this.dims[k1], i);
      for (const k of periods) {
        const d = this.dims[k];
        if (d.col === this.dims[k1].col) continue;
        const total = {}, count = {}, size = new Int32Array(d.n);
        for (const r of rows) if (d.codes[r] >= 0) size[d.codes[r]]++;
        for (const j of js) { const x = this.measures[j].data, s = (total[j] = new Float64Array(d.n)), c = (count[j] = new Int32Array(d.n)); for (const r of rows) if (d.codes[r] >= 0 && !Number.isNaN(x[r])) { s[d.codes[r]] += x[r]; c[d.codes[r]]++; } }
        add(total, count, size, k1 < k ? (g) => [[k1, i], [k, g]] : (g) => [[k, g], [k1, i]], d.n);
      }
    }
    for (const [fs, rows] of this.named(byPair(first))) add(...of(rows), [rows.length], () => fs, 1);
    return p;
  }
  per(first, measures, things, units) {
    const p = new Pool(), m = this.measures.length, sorted = byPair(first), dims = [...new Set([...things, ...units])];
    const spots = [[[], allRows(this.t.n)], ...sorted.map((f) => [[f], rowsOf(this.dims[f[0]], f[1])])];
    for (const [fs, rows] of this.named(sorted, [2])) spots.push([fs, rows]);
    for (const [fs, rows] of spots) {
      const cols = new Set(fs.map(([k]) => this.dims[k].col)), size = rows.length, many = new Map();
      for (const k of dims) if (!cols.has(this.dims[k].col)) { const seen = new Uint8Array(this.dims[k].n); let c = 0; for (const r of rows) { const v = this.dims[k].codes[r]; if (v >= 0 && !seen[v]) { seen[v] = 1; c++; } } many.set(k, c); }
      for (const u of units) if ((many.get(u) ?? 0) > 1) {
        p.at(RATIO, size / many.get(u), size, -1, fs, m + u);
        for (const k of things) if (k !== u && (many.get(k) ?? 0) > 1) p.at(RATIO, many.get(k) / many.get(u), size, m + k, fs, m + u);
        for (const j of measures) if (!cols.has(this.measures[j].col)) { const x = this.measures[j].data; let s = 0; for (const r of rows) if (!Number.isNaN(x[r])) s += x[r]; p.at(RATIO, s / many.get(u), size, j, fs, m + u); }
      }
    }
    return p;
  }
  top(k, share, measures, percent) {
    const p = new Pool();
    this.dims.forEach((d, i) => {
      const many = share ? Math.max(1, roundEven((d.n * k) / 100)) : k;
      if (d.part !== "" || many < 1 || many >= d.n) return;
      for (const j of [-1, ...measures]) {
        if (j >= 0 && this.measures[j].col === d.col) continue;
        const v = Float64Array.from(j < 0 ? d.counts : this.total(i, j)).sort(), whole = j < 0 ? this.t.n : this.whole[j];
        let best = 0, all = 0; for (let g = v.length - many; g < v.length; g++) best += v[g]; for (const x of v) all += x;
        if (!percent) p.push(TOP, best, many, j, -1, many, -1, -1, -1, -1, i);
        else if (whole > 0) {
          p.push(TOP, (100 * best) / whole, many, j, -1, many, -1, -1, -1, -1, i);
          if (d.filled < this.t.n && all > 0) p.push(TOP, (100 * best) / all, many, j, -1, many, -1, 1, -1, -1, i);
        }
      }
    });
    return p;
  }
  different(first, columns) {
    const p = new Pool(), which = this.dims.map((_, k) => k).filter((k) => { const d = this.dims[k]; return (d.part === "" || d.part === "year") && d.n > 1 && columns.includes(this.cols.indexOf(d.col)); });
    for (const [k, i] of first) {
      if (this.dims[k].counts[i] < 2) continue;
      const rows = rowsOf(this.dims[k], i);
      for (const k2 of which) {
        const e = this.dims[k2];
        if (k2 === k || e.col === this.dims[k].col) continue;
        const seen = new Uint8Array(e.n); let n = 0, full = 0;
        for (const r of rows) { const c = e.codes[r]; if (c >= 0) { full++; if (!seen[c]) { seen[c] = 1; n++; } } }
        if (n < rows.length) p.push(DISTINCT, n, full, this.cols.indexOf(e.col), k, i);
      }
    }
    return p;
  }
  growth(first, measures, percent) {
    const p = new Pool(), N = this.t.n;
    this.dims.forEach((d, k) => {
      if (!(this.isYear(k) || d.part === "year" || d.part === "year-month") || d.n < 2) return;
      const back = [[d.values.map((_, i) => i - 1), 0]];
      if (d.part === "year-month") { const at = new Map(d.values.map((v, i) => [v, i])); back.push([d.values.map((v) => at.get(`${Number(v.slice(0, 4)) - 1}${v.slice(4)}`) ?? -1), LAST_YEAR]); }
      for (const [k1, i] of [[-1, -1], ...first]) {
        if (k1 >= 0 && this.dims[k1].col === d.col) continue;
        const own = k1 >= 0 ? this.dims[k1].codes : null, cnt = new Float64Array(d.n);
        for (let r = 0; r < N; r++) if (d.codes[r] >= 0 && (!own || own[r] === i)) cnt[d.codes[r]]++;
        const series = [[-1, G_COUNT, cnt]];
        for (const j of measures) {
          const x = this.measures[j].data, s = new Float64Array(d.n), n = new Float64Array(d.n);
          for (let r = 0; r < N; r++) if (d.codes[r] >= 0 && (!own || own[r] === i) && !Number.isNaN(x[r])) { s[d.codes[r]] += x[r]; n[d.codes[r]]++; }
          series.push([j, G_SUM, s.map((v, g) => n[g] ? v : NaN)], [j, G_AVG, s.map((v, g) => v / (n[g] || NaN))]);
        }
        for (const [j, how, s] of series) for (const [prev, plus] of back) for (let g = 0; g < d.n; g++) {
          if (prev[g] < 0) continue;
          const v = percent ? 100 * (s[g] / s[prev[g]] - 1) : s[g] - s[prev[g]];
          if (Number.isFinite(v) && v !== 0) p.push(percent ? GROWTH : CHANGE, v, cnt[g], j, k, g, k1, i, -1, -1, how + plus);
        }
      }
    });
    return p;
  }
}
const byPair = (first) => [...first].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
const roundEven = (x) => { const r = Math.round(x); return Math.abs(x % 1) === 0.5 && r % 2 ? r - 1 : r; };

// --------------------------------------- what the words around a number point at

const low = (s) => String(s).trim().toLowerCase();

/** Column names, or the values of one column, ready to be compared with any sentence. */
class Phrases {
  constructor(texts) {
    this.n = texts.length; this.total = new Float32Array(this.n); this.vec = new Float32Array(this.n * MODEL.width); this.yesNo = new Uint8Array(this.n); this.index = new Map();
    texts.forEach((t, i) => {
      const words = split(String(t).slice(0, 400)).slice(0, 40), some = words.filter((w) => !STOP.has(w)), keep = some.length ? some : words, mine = new Map();
      this.yesNo[i] = YES_NO.has(low(t)) ? 1 : 0;
      for (const w of keep) mine.set(stem(w), weight(w));
      for (const [w, k] of mine) { this.total[i] += k; let at = this.index.get(w); if (!at) this.index.set(w, (at = [[], []])); at[0].push(i); at[1].push(k); }
      const v = phrase(keep), size = norm(v);
      if (size > 0) for (let k = 0; k < v.length; k++) this.vec[i * v.length + k] = v[k] / size;
    });
    this.sorted = [...this.index.keys()].filter((w) => w.length >= 4 && !isDigits(w)).sort();
  }
  /** Stems like s in these phrases: itself, one that only differs in its ending, or another word for the same thing. */
  find(s) {
    if (this.index.has(s)) return [[s, 1]];
    if (s.length > 3 && s.endsWith("ا") && this.index.has(s.slice(0, -1))) return [[s.slice(0, -1), 1]]; // "45 طلبا": the ending of a counted word
    const head = s.slice(0, 4), got = [], long = s.length >= 5 && !isDigits(s);
    let a = 0, b = this.sorted.length;
    while (a < b) { const m = (a + b) >> 1; if (this.sorted[m] < head) a = m + 1; else b = m; }
    for (; long && a < this.sorted.length && this.sorted[a].startsWith(head); a++) {
      const w = this.sorted[a], short = Math.min(s.length, w.length), most = Math.max(s.length, w.length);
      let same = 0; while (same < short && s[same] === w[same]) same++;
      if (same >= Math.max(4, short - 1) && most - same <= 4 && same >= 0.6 * most) got.push([w, 0.8]);
    }
    return got.length ? got.slice(0, 3) : (T.same[s] ?? []).filter((t) => this.index.has(t)).map((t) => [t, 0.6]);
  }
}

/** The years in a text, each with the words that name it. "2023-24" is one year with two names, and "FY24" is 2024. */
function years(text) {
  const out = new Map([...text.matchAll(RX.range)].map((m) => [Number(m[0]), new Set([m[0]])])), add = (y, ...names) => { if (!out.has(y)) out.set(y, new Set()); for (const w of names) out.get(y).add(w); };
  for (const [, a, b, short] of text.matchAll(RX.fiscal)) if (short) add(2000 + Number(short), short); else if (Number(b) === (Number(a) + 1) % 100) { add(Number(a), a, b); add(Number(a) + 1, a, b); }
  for (const [, short] of text.matchAll(RX.monthYear)) add(2000 + Number(short), short);
  return out;
}

class Context {
  constructor(sentence, start, end, before, noun) {
    sentence = digits(sentence); before = digits(before);
    const skip = new Set(STOP); if (noun) for (const w of split(sentence + " " + before)) if (stem(w) === noun) skip.add(w);
    const left = split(sentence.slice(0, start)), right = split(sentence.slice(end));
    this.tokens = [...left, ...right];
    const keep = this.tokens.map((w, i) => [w, i < left.length ? left.length - i : i - left.length + 1]).filter(([w]) => !skip.has(w)).slice(0, 63);
    const words = keep.map(([w]) => meant(w));
    this.stems = keep.map(([w]) => meanings(w));
    this.weights = Float32Array.from(words, weight); this.near = Float32Array.from(keep, ([, d]) => Math.exp(-d / 8));
    const far = split(before).filter((w) => !skip.has(w));
    this.far = [...new Set(far.flatMap(meanings))];
    this.windows = windows(words, [1, 2, 3, 4, 6, 9, 14]); this.farWindows = windows(far.slice(0, 200).map(meant), [2, 4, 8]);
    this.skip = skip; this.bare = this.tokens.map((w) => w.length > 4 && "وبفل".includes(w[0]) && w[1] >= "\u0600" ? w.slice(1) : w);
    this.text = ` ${[...this.tokens, "|", ...this.bare.filter((w, i) => w !== this.tokens[i])].join(" ")} `;
    this.numbers = new Set(this.tokens.map((w) => T.small[w] ?? w));
    this.months = new Set(this.tokens.map((w) => T.monthWords[w]).filter(Boolean)); this.days = new Set(this.tokens.map((w) => T.dayWords[w.replace(/s+$/, "")]).filter(Boolean));
    const d = sentence, rest = d.slice(0, start) + " ".repeat(end - start) + d.slice(end);
    this.monthNames = new Map(); // months written as numbers, "may" and "mar", each with the words that name it
    const name = (m, w) => this.monthNames.set(m, (this.monthNames.get(m) ?? new Set()).add(w));
    for (const m of rest.matchAll(RX.monthNumber)) name(Number(m[1]), m[1]);
    for (const m of rest.matchAll(RX.yearMonth)) name(Number(m[2] ?? m[3]), m[2] ?? m[3]);
    for (const m of rest.matchAll(RX.may)) { const w = (m[1] ?? m[2] ?? m[3]).toLowerCase(); name(w === "may" ? 5 : 3, w); }
    for (const m of this.monthNames.keys()) this.months.add(m);
    this.years = years(d);
    this.said = new Set([...(d.slice(0, start) + " " + d.slice(end)).matchAll(/(?<![\d.,])\d[\d,]*(?![\d.])/g)].map((m) => Number(m[0].replaceAll(",", ""))));
    for (const w of this.tokens) if (w in T.small) this.said.add(Number(T.small[w]));
    this.farYears = years(before);
    this.beside = ` ${[...left.slice(-3), "|", ...right.slice(0, 3), "|", ...left.slice(-3).filter((w) => w.length > 4 && "وبفل".includes(w[0])).map((w) => w.slice(1))].join(" ")} `;
    this.next = right.filter((w) => !skip.has(w)).slice(0, 2).map(meanings);
    // "45 employees" counts employees: the place of the word after the number. -1 without one, and when the rows are called that
    const after = right.find((w) => !STOP.has(w)), k = left.filter((w) => !skip.has(w)).length;
    this.counted = after && !skip.has(after) && k < 63 ? k : -1;
    this.missing = this.cue(RX.missing); this.minus = this.cue(RX.minus); this.negated = this.cue(RX.negation); this.kept = keep.map(([w]) => w);
    const lower = rest.toLowerCase();
    this.top = null;
    for (const m of rest.matchAll(RX.topK)) { const i = [1, 3, 5].find((i) => m[i]); this.top = [Number(T.small[m[i].toLowerCase()] ?? m[i]), !!m[i + 1]]; }
    this.yearRanges = []; const taken = new Set(), span = (m) => Array.from(m[0], (_, i) => m.index + i);
    for (const [r, kind] of RX.years) for (const m of lower.matchAll(r)) {
      const y = [Number(m[1]), Number(m[2])];
      if (span(m).some((i) => taken.has(i)) || (kind === "both" && y[1] < y[0])) continue;
      span(m).forEach((i) => taken.add(i));
      this.yearRanges.push({ both: () => new Range(y[0], y[1]), decade: () => new Range(y[0], y[0] + 9), from: () => new Range(y[0], null), after: () => new Range(y[0], null, false),
        before: () => new Range(null, y[0], false), to: () => new Range(null, y[0]) }[kind]());
    }
    this.edgeYears = new Set(this.yearRanges.flatMap((r) => [r.lo, r.hi]).filter((x) => x !== null));
    this.compares = [];
    for (const [r, side, closed] of RX.compare) for (const m of lower.matchAll(r)) {
      if (!/^[\d,]*\d(?:\.\d+)?$/.test(m[1])) continue;
      const x = Number(m[1].replaceAll(",", ""));
      if (!this.years.has(x) && !span(m).some((i) => taken.has(i))) this.compares.push(new Range(side === "lo" ? x : null, side === "hi" ? x : null, closed));
    }
  }
  cue(r) { return r.test(this.text); }
  /** The two words after each place with this pattern. After "highest" and "per" they say what is meant. */
  follow(r) {
    const out = [], seen = new Set();
    for (const words of [this.tokens, this.bare]) {
      const text = ` ${words.join(" ")} `;
      for (const m of text.matchAll(r)) {
        const k = text.slice(0, m.index + m[0].length).split(" ").length - 2, got = this.tokens.slice(k, k + 6).filter((w) => !this.skip.has(w)).slice(0, 2);
        if (got.length && !seen.has(got.join(" "))) { seen.add(got.join(" ")); out.push(got.map(meanings)); }
      }
    }
    return out;
  }
  /** The places of some words in the sentence, one bit each. */
  where(test) { const b = [0, 0]; this.kept.forEach((w, j) => { if (test(w)) b[j >> 5] |= 1 << (j & 31); }); return b; }
  get dates() {
    const each = (set, is) => new Map([...set].map((x) => [x, this.where((w) => is(w, x))]));
    return (this.seenDates ??= { year: new Map([...this.years].map(([y, names]) => [y, this.where((w) => names.has(w))])), month: each(this.months, (w, m) => T.monthWords[w] === m || !!this.monthNames.get(m)?.has(w)), day: each(this.days, (w, d) => T.dayWords[w.replace(/s+$/, "")] === d) });
  }
  score(p) {
    const lex = new Float32Array(p.n), near = new Float32Array(p.n), far = new Float32Array(p.n), used = [new Uint32Array(p.n), new Uint32Array(p.n)], best = new Map(), credit = new Map();
    this.stems.forEach((stems, j) => { for (const s of stems) { best.set(s, Math.max(best.get(s) ?? 0, this.near[j])); for (const [w] of p.find(s)) for (const i of p.index.get(w)[0]) used[j >> 5][i] |= 1 << (j & 31); } });
    for (const [s, k] of best) for (const [w, c] of p.find(s)) { const [a, b] = credit.get(w) ?? [0, 0]; credit.set(w, [Math.max(a, c), Math.max(b, c * k)]); }
    for (const [w, [a, b]] of credit) { const [ids, ks] = p.index.get(w); ids.forEach((i, n) => { lex[i] += ks[n] * a; near[i] += ks[n] * b; }); }
    for (const s of this.far) for (const [w, c] of p.find(s)) { const [ids, ks] = p.index.get(w); ids.forEach((i, n) => (far[i] += ks[n] * c)); }
    const sem = closest(p, this.windows), farsem = closest(p, this.farWindows);
    for (let i = 0; i < p.n; i++) { const t = Math.max(p.total[i], 1e-6); lex[i] /= t; near[i] /= t; far[i] = Math.min(far[i], p.total[i]) / t; }
    return { lex, near, sem, far, farsem, used, yesNo: p.yesNo, number: new Float32Array(p.n) };
  }
  values(t, d) {
    if (d.part === "" && t.kinds[d.col] === "text") return this.score((d.phrases ??= new Phrases(d.values)));
    const none = () => new Float32Array(d.n), out = { lex: none(), near: none(), sem: none(), far: none(), farsem: none(), used: [new Uint32Array(d.n), new Uint32Array(d.n)], yesNo: new Uint8Array(d.n), number: none() };
    const use = (i, ...bits) => { for (const b of bits) if (b) { out.used[0][i] |= b[0]; out.used[1][i] |= b[1]; } };
    if (d.part === "range") {
      const sure = this.yearRanges.includes(d.values[0]) ? 1 : 0, ends = [d.values[0].lo, d.values[0].hi].filter((x) => x !== null).map(String);
      use(0, this.where((w) => ends.includes(w)));
      out.lex.fill(sure); out.near.fill(sure / 2); out.number.fill(1 - sure); return out;
    }
    if (d.part === "any" || d.part === "empty") { out.yesNo.fill(d.part === "any" || this.missing ? 1 : 0); return out; }
    const simple = d.part === "" && !isYears(d.values), flag = simple && d.n === 2 && d.values[0] === 0 && d.values[1] === 1;
    const { year, month, day } = this.dates;
    d.values.forEach((v, i) => {
      let hit = 0;
      if (d.part === "month") { hit = this.months.has(v) ? 1 : 0; use(i, month.get(v)); }
      else if (d.part === "weekday") { hit = this.days.has(v) ? 1 : 0; use(i, day.get(v)); }
      else if (d.part === "quarter") {
        hit = new RegExp(` (q ?${v}|${T.quarters[v - 1].replace("|", " quarter|")}) `, "u").test(this.text) ? 1 : 0;
        if (hit) { const words = [`q${v}`, "q", String(v), "quarter", ...T.quarters[v - 1].replaceAll("|", " ").split(" ")]; use(i, this.where((w) => words.includes(w))); }
      } else if (d.part === "year" || (!simple && d.part === "")) { hit = this.years.has(v) ? (this.edgeYears.has(v) ? 0.6 : 1) : 0; out.far[i] = this.farYears.has(v) ? 1 : 0; use(i, year.get(v)); }
      else if (d.part === "year-month" || d.part === "day") {
        const y = Number(v.slice(0, 4)), m = Number(v.slice(5, 7));
        hit = this.months.has(m) && (this.years.has(y) || (!this.years.size && this.farYears.has(y))) ? 1 : 0;
        if (hit) use(i, month.get(m), year.get(y));
        if (d.part === "day") { const n = String(Number(v.slice(8))); hit *= this.numbers.has(n) ? 1 : 0.5; if (hit === 1) use(i, this.where((w) => (T.small[w] ?? w) === n)); }
      } else if (this.numbers.has(String(v))) { hit = 1; use(i, this.where((w) => (T.small[w] ?? w) === String(v))); }
      if (simple) { if (!flag) out.number[i] = hit; } else { out.lex[i] = hit; out.near[i] = hit / 2; }
    });
    out.yesNo.fill(flag ? 1 : 0);
    return out;
  }
}

function windows(words, sizes) {
  const W = MODEL.width, out = [], sums = [new Float64Array(W)];
  for (const w of words) { const v = vector(w), s = sums[sums.length - 1].slice(); for (let k = 0; k < W; k++) s[k] += v[k]; sums.push(s); }
  const add = (a, b) => { const v = new Float32Array(W); for (let k = 0; k < W; k++) v[k] = b[k] - a[k]; const n = Math.max(norm(v), 1e-9); for (let k = 0; k < W; k++) v[k] /= n; out.push(v); };
  for (const n of sizes) if (n < words.length) for (let i = 0; i + n <= words.length; i++) add(sums[i], sums[i + n]);
  if (words.length) add(sums[0], sums[words.length]);
  return out;
}
function closest(p, ws) {
  const W = MODEL.width, out = new Float32Array(p.n);
  if (ws.length) for (let i = 0, o = 0; i < p.n; i++, o += W) {
    let best = -Infinity;
    for (const w of ws) { let s = 0; for (let k = 0; k < W; k++) s += w[k] * p.vec[o + k]; if (s > best) best = s; }
    out[i] = clip((best - 0.35) / 0.65, 0, 1);
  }
  return out;
}

/** Filters for the comparisons in the sentence. */
function ranges(c, t, column) {
  const out = [];
  const add = (col, x, r) => {
    const codes = new Int32Array(t.n); let k = 0, full = 0;
    for (let i = 0; i < t.n; i++) { const v = x(i); if (!Number.isNaN(v)) full++; if (r.has(v)) k++; else codes[i] = -1; }
    if (k > 0 && k < t.n) out.push({ col, part: "range", codes, values: [r], counts: Int32Array.of(k), n: 1, filled: full });
  };
  if (c.yearRanges.length) for (const d of t.dims) if (d.part === "year" || (d.part === "" && t.kinds[d.col] === "number" && isYears(d.values))) for (const r of c.yearRanges) add(d.col, (i) => d.codes[i] >= 0 ? d.values[d.codes[i]] : NaN, r);
  for (const r of c.compares) for (const m of t.measures) if (column[t.cols.indexOf(m.col)] >= 0.4) add(m.col, (i) => m.data[i], r);
  return out.slice(0, 12);
}

class Evidence {
  constructor(engine, c) {
    const t = engine.t, names = (t.names ??= new Phrases(t.cols)), C = c.score(names), best = C.lex.map((x, i) => Math.max(x, C.sem[i]));
    const e = engine.extend(ranges(c, t, best));
    this.e = e; this.c = c; this.way = c.cue(RX.up) - c.cue(RX.down);
    this.off = [0]; for (const d of e.dims) this.off.push(this.off[this.off.length - 1] + d.n);
    const total = this.off[this.off.length - 1], known = t.dims.reduce((s, d) => s + d.n, 0);
    this.total = total;
    this.same = new Int32Array(total + 1); for (let i = 0; i < known; i++) this.same[i] = i;
    e.dims.slice(t.dims.length).forEach((d, i) => { const key = d.col + "\u0000" + d.values[0]; if (!e.names.has(key)) e.names.set(key, e.names.size); this.same[known + i] = known + e.names.get(key); });
    this.same[total] = -1;
    const V = (this.v = { used: [new Uint32Array(total + 1), new Uint32Array(total + 1)], yesNo: new Uint8Array(total + 1) });
    for (const k of ["lex", "near", "sem", "far", "farsem", "number"]) V[k] = new Float32Array(total + 1);
    this.no = new Uint8Array(total + 1); this.counts = new Int32Array(total + 1).fill(-1);
    e.dims.forEach((d, k) => {
      const g = c.values(t, d), o = this.off[k];
      for (const f of ["lex", "near", "sem", "far", "farsem", "number", "yesNo"]) V[f].set(g[f], o);
      V.used[0].set(g.used[0], o); V.used[1].set(g.used[1], o); this.counts.set(d.counts, o);
      d.values.forEach((v, i) => (this.no[o + i] = NO.has(low(v)) ? 1 : 0));
    });
    const pad = (x) => { const y = new Float32Array(names.n + 1); y.set(x); return y; }, padU = (x) => { const y = new Uint32Array(names.n + 1); y.set(x); return y; };
    this.col = { lex: pad(C.lex), near: pad(C.near), sem: pad(C.sem), far: pad(C.far), farsem: pad(C.farsem), used: C.used.map(padU) };
    const named = (places) => { // how well do two words, the first one above all, name each column?
      const out = new Float32Array(names.n + 1);
      for (const words of places) words.forEach((stems, n) => { for (const s of stems) for (const [w, k] of names.find(s)) { const [ids, ks] = names.index.get(w); ids.forEach((i, x) => (out[i] = Math.max(out[i], k * [1, 0.6][n] * Math.sqrt(ks[x] / Math.max(names.total[i], 1e-6))))); } });
      return out;
    };
    this.after = named([c.next]); // "17 states": the word after the number is often what was counted
    this.led = Object.fromEntries(Object.entries(RX.led).map(([k, r]) => [k, named(c.follow(r))])); // "highest salary", "average order value"
    this.each = named(c.follow(RX.eachAll)); // "cost per click"
    const at = new Map(t.cols.map((x, i) => [x, i]));
    this.none = names.n;
    this.dimCol = e.dims.map((d) => at.get(d.col)); this.meaCol = e.measures.map((m) => at.get(m.col));
    this.meaPct = e.measures.map((m) => m.fraction || RX.pctName.test(m.col)); this.meaOdd = e.measures.map((m) => !m.addable);
    const cents = e.measures.some((m) => m.addable && !m.integer && !m.fraction); this.meaWhole = e.measures.map((m) => cents && m.integer); // pieces, next to a column with real amounts
    this.logN = e.dims.map((d) => Math.log1p(d.n) / 5);
    this.said = pad(best);
    this.support = new Float64Array(total + 1); this.strength = new Float64Array(total + 1);
    e.dims.forEach((d, k) => {
      const col = best[this.dimCol[k]];
      for (let i = this.off[k]; i < this.off[k + 1]; i++) {
        this.support[i] = V.yesNo[i] ? col : Math.max(V.lex[i], V.sem[i], 0.6 * V.far[i], V.number[i] * col);
        this.strength[i] = this.support[i] + 0.3 * col + 0.3 * V.near[i];
      }
    });
  }
  /** A result the way this sentence would write it. "An average discount of 12.5%" is stored as 0.125. */
  seen(p, i, n) { const v = p.seen(i, n.value, this.c.minus, this.way); return n.percent && inHundredths(p.agg[i]) && this.e.measures[p.measure[i]].fraction ? 100 * v : v; }
  at(d, v) { return d >= 0 ? this.off[d] + v : this.total; }
  bestFilters(n, least = 0.45) {
    const s = this.strength, order = allRows(this.total).sort((a, b) => s[b] - s[a] || a - b), out = [], per = new Map();
    for (const i of order) {
      if (this.support[i] < least || out.length >= n) break;
      let a = 0, b = this.off.length - 1; while (a < b) { const m = (a + b + 1) >> 1; if (this.off[m] <= i) a = m; else b = m - 1; }
      per.set(a, (per.get(a) ?? 0) + 1);
      if (per.get(a) <= 8) out.push([a, i - this.off[a]]);
    }
    return out;
  }
}

// ---------------------------------------------------------------- ranking

const inHundredths = (a) => a === AVG || a === MIN || a === MAX || a === MEDIAN || a === VALUE;
const LED = { [SUM]: "total", [AVG]: "avg", [MIN]: "min", [MAX]: "max", [MEDIAN]: "median" };
const F = new Proxy({}, { get: (_, k) => T.features.indexOf(k) });
let fi = null;

/** What is counted or added up: one column, given twice, or the two of a ratio, a gap or a top. */
function counted(ev, p, i) {
  const a = p.agg[i], mea = p.measure[i], has = mea >= 0, m = ev.e.measures.length, none = ev.none, code = (x) => x < 0 ? none : x < m ? ev.meaCol[x] : ev.dimCol[x - m] ?? none;
  if (a === RATIO || a === GAP || a === TOP) { const under = code(a === TOP ? p.base[i] + m : p.base[i]); return [has ? code(mea) : under, under]; }
  const c = !has ? none : a === DISTINCT || a === COUNT ? mea : ev.meaCol[mea]; return [c, c];
}
/** Which words of the sentence does this query use? One bit for every word. */
function explained(ev, p, i) {
  const [mc, mc2] = counted(ev, p, i), [V0, V1] = ev.v.used, [C0, C1] = ev.col.used, a = p.agg[i]; let b0 = C0[mc] | C0[mc2], b1 = C1[mc] | C1[mc2];
  for (const [d, v] of [[p.d1[i], p.v1[i]], [p.d2[i], p.v2[i]], [p.d3[i], p.v3[i]]]) if (d >= 0) { const x = ev.at(d, v), col = ev.dimCol[d]; b0 |= V0[x] | C0[col]; b1 |= V1[x] | C1[col]; }
  if (a === GROWTH || a === CHANGE) { const k = ev.off[p.d1[i]] + periodBefore(ev.e.dims[p.d1[i]], p.v1[i], p.base[i]); b0 |= V0[k]; b1 |= V1[k]; } // "up 5% on June" names the month before as well
  return [b0, b1];
}

/** One line of numbers for every candidate, in the order of T.features. */
function features(ev, p, num) {
  const c = ev.c, V = ev.v, C = ev.col, n = p.n, w = T.features.length, X = new Float32Array(n * w), m = ev.e.measures.length, N = ev.total;
  fi ??= Object.fromEntries(T.features.map((f, i) => [f, i]));
  const vlex = V.lex.map((x, i) => V.yesNo[i] ? 0 : x), vnear = V.near.map((x, i) => V.yesNo[i] ? 0 : x), vsem = V.sem.map((x, i) => V.yesNo[i] ? 0 : x * (1 - V.lex[i]));
  const vfar = V.far.map((x, i) => V.yesNo[i] ? 0 : Math.max(x, 0.7 * V.farsem[i]) * (1 - V.lex[i])), csem = C.sem.map((x, i) => x * (1 - C.lex[i])), cfar = C.far.map((x, i) => Math.max(x, 0.7 * C.farsem[i]) * (1 - C.lex[i]));
  const cbest = ev.said, cue = Object.fromEntries(Object.entries(RX.cues).map(([k, r]) => [k, c.cue(r)])), digs = Math.min(6, Math.log10(Math.max(1, Math.abs(num.value) / num.unit)));
  const W = c.weights, sumW = W.reduce((a, b) => a + b, 0), WN = W.map((x, i) => x * c.near[i]), sumWN = WN.reduce((a, b) => a + b, 0), strong = [0, 0];
  for (let i = 0; i < N; i++) if (V.lex[i] >= 0.99 && !V.yesNo[i]) { strong[0] |= V.used[0][i]; strong[1] |= V.used[1][i]; }

  const level = RX.level.test(c.beside) && !RX.grewTo.test(c.beside), trend = num.percent && RX.trend.test(c.beside) && !level;
  const byAgg = { [PERCENT]: "a_percent", [SUM]: "a_sum", [AVG]: "a_avg", [MIN]: "a_min", [MAX]: "a_max", [MEDIAN]: "a_median", [DISTINCT]: "a_distinct", [SHARE]: "a_share", [VALUE]: "a_value", [RATIO]: "a_ratio", [GAP]: "a_gap", [TOP]: "a_top", [GROWTH]: "a_growth", [CHANGE]: "a_growth" };
  for (let i = 0; i < n; i++) {
    const o = i * w, set = (f, v) => (X[o + fi[f]] = v), a = p.agg[i], val = ev.seen(p, i, num), D = [p.d1[i], p.d2[i], p.d3[i]], at = [ev.at(D[0], p.v1[i]), ev.at(D[1], p.v2[i]), ev.at(D[2], p.v3[i])];
    let s = new Float64Array(14), said = false;
    for (let k = 0; k < 3; k++) {
      const d = D[k], x = at[k];
      if (d < 0) continue;
      const col = ev.dimCol[d];
      s[0] += vlex[x]; s[1] += vnear[x]; s[2] += vsem[x]; s[3] += vfar[x]; s[4] += C.lex[col]; s[5] += C.near[col]; s[6] += csem[col]; s[7] += cfar[col];
      s[8] += V.yesNo[x] * cbest[col]; s[9] += V.number[x] * cbest[col]; s[10] += c.negated ? 0 : ev.no[x]; s[11] += 1 - ev.support[x]; s[12] += ev.logN[d];
      if (ev.counts[x] > 1 && c.said.has(ev.counts[x])) said = true;
    }
    set("v_lex", s[0]); set("v_near", s[1]); set("v_sem", s[2]); set("v_far", s[3]); set("c_lex", s[4]); set("c_near", s[5]); set("c_sem", s[6]); set("c_far", s[7]);
    set("yn_col", s[8]); set("n_hit", s[9]); set("yn_no", s[10]); set("lonely", s[11]); set("family", s[12]);
    if (D[2] >= 0) set("three", 1); else if (D[1] >= 0) set("two", 1); else if (D[0] >= 0) set("one", 1);
    const mea = p.measure[i], has = mea >= 0, double = a === RATIO || a === GAP || a === TOP, dist = a === DISTINCT || (a === COUNT && has), single = has && !dist && !double, one = single ? mea : -1;
    const [mc, mc2] = counted(ev, p, i), [b0, b1] = explained(ev, p, i);
    set("m_lex", (C.lex[mc] + C.lex[mc2]) / 2); set("m_near", (C.near[mc] + C.near[mc2]) / 2); set("m_sem", (csem[mc] + csem[mc2]) / 2); set("m_far", (cfar[mc] + cfar[mc2]) / 2);
    if ((a === SUM || a === SHARE) && one >= 0 && ev.meaOdd[one]) set("odd", 1);
    if (has || double) set("m_lonely", 1 - (cbest[mc] + cbest[mc2]) / 2);
    set(dist ? "n_next" : "m_next", ev.after[mc]);
    if (LED[a]) set("cue_next", ev.led[LED[a]][mc]);
    if (a === RATIO) set("per_ok", clip(ev.each[mc2] - ev.each[mc], -1, 1));
    if (byAgg[a]) set(byAgg[a], 1);
    const part = a === PERCENT || a === SHARE, base = p.base[i], ratio = part || a === GROWTH || (double && num.percent), pctCol = one >= 0 && ev.meaPct[one];
    if (part && base) set(["", "b_filled", "b_first", "b_second", "b_rest"][base], 1);
    if (num.percent) set(ratio ? "pct_yes" : pctCol ? "pct_col" : "pct_bad", 1); else if (ratio) set("pct_none", 1);
    if (trend && a !== GROWTH && a !== CHANGE && a !== GAP && a !== RATIO) set("trend_no", 1);
    if (level && (a === GROWTH || a === CHANGE)) set("level_no", 1);
    if (cue.avg) set(a === AVG || a === RATIO ? "avg_yes" : "avg_no", 1);
    if (cue.median && a === MEDIAN) set("median_yes", 1);
    if (cue.distinct && a === DISTINCT) set("distinct_yes", 1);
    if (cue.max && a === MAX) set("max_yes", 1);
    if (cue.min && a === MIN) set("min_yes", 1);
    if (cue.total && (a === SUM || a === COUNT) && D[0] < 0) set("total_yes", 1);
    if (num.currency) set(single || (double && has && mea < m) ? "money" : "money_count", 1);
    if (num.currency && one >= 0 && ev.meaWhole[one]) set("money_odd", 1);
    const tight = num.matches(val), loose = !tight && num.roughly(val), abs = Math.abs(val), x = Math.abs(num.value), cut = !tight && !loose && abs >= x - 1e-9 && abs < x + num.unit - 1e-9;
    if (tight) { set("fits", 1); set("fits_digits", digs); if (num.unit >= 1 && Math.abs(val - Math.round(val)) > 1e-6) set("whole", 1); }
    if (loose) set("fits_round", 1);
    if (cut) set("cut", 1);
    if (!tight && !loose && !cut) { if (Math.abs(abs - x) <= 0.1 * x + num.unit) set("near_miss", 1); set("far_off", Math.min(3, Math.abs(Math.log10(Math.max(abs, 1e-9) / Math.max(x, 1e-9))))); }
    if (said && (D[1] >= 0 || a === PERCENT)) set("said", 1);
    if (p.rows[i] === 1) set("single", 1);
    set("rows", Math.log10(Math.max(p.rows[i], 1)) / 6);
    let cover = 0, coverNear = 0, missed = 0;
    for (let j = 0; j < W.length; j++) {
      const bit = 1 << (j & 31), hi = j >> 5;
      if ((hi ? b1 : b0) & bit) { cover += W[j]; coverNear += WN[j]; } else if (strong[hi] & bit) missed += WN[j];
    }
    set("cover", cover / Math.max(sumW, 1e-6)); set("cover_near", coverNear / Math.max(sumWN, 1e-6)); set("missed", missed);
  }
  return X;
}

/** Marks the n largest values, among those that pass. */
function mark(take, x, n, pass) {
  const ids = []; for (let i = 0; i < x.length; i++) if (!pass || pass[i]) ids.push(i);
  if (ids.length <= n) { for (const i of ids) take[i] = 1; return; }
  const s = Float64Array.from(ids, (i) => x[i]).sort(), edge = s[s.length - n];
  let room = n; for (const i of ids) if (x[i] > edge) { take[i] = 1; room--; }
  for (const i of ids) if (room > 0 && x[i] === edge) { take[i] = 1; room--; }
}

function pool(ev, num, keep = 1500, pairs = 40) {
  const e = ev.e, t = e.t, said = ev.said, up = (xs) => xs.sort((a, b) => b[0] - a[0] || a[1] - b[1]).map((x) => x[1]);
  const ms = up(e.measures.map((_, j) => [said[ev.meaCol[j]], j])).slice(0, 12), top = ev.bestFilters(pairs), sure = top.filter(([k, i]) => ev.support[ev.at(k, i)] >= 0.6).slice(0, 7);
  const blank = e.dims.map((d) => d.part === "empty" && !ev.c.missing);
  let small = e.dims.map((_, k) => k).filter((k) => e.dims[k].n <= 400 && !blank[k]);
  if (small.length * top.length * t.n > 4e8) {
    const size = small.map((k) => { let s = 0; for (let i = ev.off[k]; i < ev.off[k + 1]; i++) s = Math.max(s, ev.strength[i]); return s; });
    small = up(size.map((s, i) => [s, i])).slice(0, Math.max(10, Math.floor(4e8 / (top.length * t.n)))).map((i) => small[i]);
  }
  const second = [...new Set([...small, ...top.map(([k]) => k)])], parts = [e.one()];
  if (top.length && t.n > 1) {
    parts.push(e.two(top, ms, second));
    const count = t.cols.map((_, i) => Math.max(said[i], ev.after[i]));
    parts.push(e.different(top, up(count.map((x, i) => [x, i])).slice(0, 10).filter((i) => count[i] > 0.3)), e.three(sure, ms));
  }
  parts.push(...asked(ev, num, top, sure, ms));
  const out = new Pool(4096); let around = 0;
  for (const p of parts) {
    const n = p.n, words = new Float64Array(n), ok = new Uint8Array(n), fit = new Uint8Array(n), take = new Uint8Array(n);
    for (let i = 0; i < n; i++) {
      const a = p.agg[i];
      if (p.d1[i] >= 0 && blank[p.d1[i]] || p.d2[i] >= 0 && blank[p.d2[i]]) continue;
      if ((num.percent || num.currency) && (a === COUNT || a === DISTINCT || (num.currency && !num.percent && (a === PERCENT || a === SHARE || a === GROWTH)))) continue;
      if ((num.percent || num.currency) && a >= SUM && a <= VALUE && a !== DISTINCT && p.measure[i] >= 0 && e.measures[p.measure[i]].label) continue; // an order number is no money
      ok[i] = 1;
      const v = ev.seen(p, i, num), size = Math.abs(v), x = Math.abs(num.value);
      if (num.fits(v)) fit[i] = 1; else if (size > x / 2 && size < x * 2) around++;
      const i1 = ev.at(p.d1[i], p.v1[i]), i2 = ev.at(p.d2[i], p.v2[i]);
      words[i] = ev.strength[i1] + ev.strength[i2] - (p.d1[i] >= 0 && ev.support[i1] < 0.4 ? 0.5 : 0) - (p.d2[i] >= 0 && ev.support[i2] < 0.4 ? 0.5 : 0)
        + (p.measure[i] >= 0 && a !== DISTINCT && a !== COUNT && a < RATIO ? said[ev.meaCol[p.measure[i]]] - 0.4 : 0);
    }
    mark(take, words, keep, ok); mark(take, words, 2 * keep, fit);
    for (let i = 0; i < n; i++) if (take[i]) out.copy(p, i);
  }
  const p = unique(out); p.around = around;
  return p;
}

/** Calculations that are only tried when the words ask for them. */
function asked(ev, num, top, sure, ms) {
  const e = ev.e, c = ev.c, out = [];
  ms = ms.filter((j) => !e.measures[j].label);
  if (c.cue(RX.up) || c.cue(RX.down) || num.value < 0) out.push(e.growth(top.slice(0, 12), ms.slice(0, 6), num.percent));
  const adds = ms.filter((j) => e.measures[j].addable).slice(0, 6), above = c.cue(RX.above), below = c.cue(RX.below), per = c.cue(RX.per), gap = above || below || c.cue(RX.between), pairs = [];
  const read = (j) => Math.max(ev.said[ev.meaCol[j]], gap ? ev.col.far[ev.meaCol[j]] : 0); // "Overtime was 68% over", after a sentence about the budget
  for (const i of adds) for (const j of adds) if (i !== j && Math.max(read(i), read(j)) >= 0.4) pairs.push([i, j]);
  if (pairs.length && (gap || per || num.percent)) out.push(e.compare(sure, pairs, num.percent, gap, above === below ? 0 : above ? 1 : -1));
  const things = e.dims.map((_, k) => k).filter((k) => e.dims[k].part === "" && e.dims[k].n > 1 && ev.said[ev.dimCol[k]] >= 0.4).slice(0, 6);
  if (per && !num.percent) out.push(e.per(sure, adds, things, [...things, ...e.dims.map((_, k) => k).filter((k) => e.dims[k].part in RX.units && e.dims[k].n > 1 && c.cue(RX.units[e.dims[k].part]))]));
  if (c.top) out.push(e.top(c.top[0], c.top[1], ms.slice(0, 6), num.percent));
  return out;
}

function unique(p) {
  const out = new Pool(p.n || 1), seen = new Set();
  for (let i = 0; i < p.n; i++) {
    if (p.d2[i] >= 0 && p.d3[i] < 0 && p.agg[i] < GROWTH && (p.d1[i] > p.d2[i] || (p.d1[i] === p.d2[i] && p.v1[i] > p.v2[i]))) {
      [p.d1[i], p.d2[i]] = [p.d2[i], p.d1[i]]; [p.v1[i], p.v2[i]] = [p.v2[i], p.v1[i]];
      if (p.base[i] === OF_FIRST) p.base[i] = OF_SECOND; else if (p.base[i] === OF_SECOND) p.base[i] = OF_FIRST;
    }
    const key = `${p.agg[i]},${p.measure[i]},${p.d1[i]},${p.v1[i]},${p.d2[i]},${p.v2[i]},${p.d3[i]},${p.v3[i]},${p.base[i]}`;
    if (!seen.has(key)) { seen.add(key); out.copy(p, i); }
  }
  return out;
}

function softmax(s) { let m = -Infinity, t = 0; for (const x of s) if (x > m) m = x; const out = s.map((x) => Math.exp(x - m)); for (const x of out) t += x; return out.map((x) => x / t); }
function score(X, w, extra = null) {
  const f = T.features.length, n = X.length / f, g = extra ? T.more.length : 0, out = new Float64Array(n);
  for (let i = 0; i < n; i++) { let s = 0; for (let k = 0; k < f; k++) s += X[i * f + k] * w[k]; for (let k = 0; k < g; k++) s += extra[i * g + k] * w[f + k]; out[i] = s; }
  return out;
}

// ------------------------------------- numbers of one report explain each other

const GROUPS = { f: ["f1", "f2", "f3"], c: ["c1", "c2", "c3"], m: ["m"], a: ["a"], b: ["b"] };
function keys(p, ev) {
  const n = p.n, m = ev.e.measures.length, k = Object.fromEntries(["f1", "f2", "f3", "c1", "c2", "c3", "m", "a", "b"].map((x) => [x, new Int32Array(n)])); for (const x of ["h1", "h2", "h3"]) k[x] = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const a = p.agg[i];
    k.m[i] = p.measure[i] < m && a !== DISTINCT ? p.measure[i] : -1; k.a[i] = a; k.b[i] = a === PERCENT || a === SHARE ? p.base[i] : -1;
    [[p.d1[i], p.v1[i]], [p.d2[i], p.v2[i]], [p.d3[i], p.v3[i]]].forEach(([d, v], x) => { const at = ev.at(d, v), f = ev.same[at]; k["f" + (x + 1)][i] = f; k["c" + (x + 1)][i] = f >= 0 ? ev.dimCol[d] : -1; k["h" + (x + 1)][i] = f >= 0 ? 1 - ev.support[at] : 0; });
  }
  return k;
}
/** How much do the other numbers of the report favour each candidate? */
function others(ks, probs) {
  const top = {}, total = {}, own = ks.map(() => ({}));
  for (const [g, names] of Object.entries(GROUPS)) {
    top[g] = 1; for (const k of ks) for (const x of names) for (const v of k[x]) if (v + 1 > top[g]) top[g] = v + 1;
    total[g] = new Float64Array(top[g]);
    ks.forEach((k, r) => { const u = (own[r][g] = new Float64Array(top[g])); for (const x of names) k[x].forEach((v, i) => { if (v >= 0) u[v] += probs[r][i]; }); u.forEach((v, i) => (total[g][i] += v)); });
  }
  const many = Math.max(1, ks.length - 1);
  return ks.map((k, r) => {
    const rest = (g, i) => i < 0 ? 0 : Math.max(total[g][i] - own[r][g][i], 0), lg = (g, i) => Math.log1p(rest(g, i)), n = k.a.length, out = new Float64Array(n * 6);
    for (let i = 0; i < n; i++) {
      const o = i * 6;
      for (const x of "123") { out[o] += lg("f", k["f" + x][i]); out[o + 1] += lg("c", k["c" + x][i]); out[o + 2] += (k["h" + x][i] * rest("f", k["f" + x][i])) / many; }
      out[o + 3] = lg("m", k.m[i]); out[o + 4] = lg("a", k.a[i]); out[o + 5] = lg("b", k.b[i]);
    }
    return out;
  });
}

// ---------------------------------------------------------------- verdict

const SURE = 0.8, DOUBT = 0.25, SAID = 0.4, LUCK = 0.05, RIVAL = 0.1, HEARD = 0.3, PERIODS = new Set(["year", "quarter", "month", "year-month", "day", "weekday"]);
const close = (a, b) => a === b || Math.abs(a - b) <= 1e-12 * Math.max(Math.abs(a), Math.abs(b));

/** What to tell the reader. "taken" are queries that already explain another number of the same sentence. */
function judge(ev, p, X, s, n, taken = null) {
  const out = { name: "none", ranked: [], fits: 0, lucky: -1, chance: 0, plain: null };
  if (!p.n) return out;
  const prob = softmax(s), f = T.features.length, value = Float64Array.from({ length: p.n }, (_, i) => ev.seen(p, i, n)), fit = Array.from(value, (v) => n.fits(v)), x = (i, k) => X[i * f + fi[k]];
  out.ranked = ranking(ev, p, prob);
  if (taken) { const rest = out.ranked.filter(([j]) => !taken.has(sameRows(ev.e, p, j))); if (rest.length) out.ranked = rest; }
  for (let i = 0; i < p.n; i++) if (fit[i]) out.fits += prob[i];
  const place = new Map(out.ranked), highest = (pass) => { let b = -1; for (let i = 0; i < p.n; i++) if (pass(i) && (b < 0 || s[i] > s[b])) b = i; return b; };
  if (fit.some(Boolean)) { out.lucky = out.ranked.find(([j]) => fit[j])?.[0] ?? highest((i) => fit[i]); out.chance = byChance(p, n, value[out.lucky]); }
  const allowed = (i) => { // of a ratio both columns have to be named, nobody means the lowest without saying so, and order numbers have no average
    const a = p.agg[i], cue = { [MIN]: "min_yes", [MAX]: "max_yes", [MEDIAN]: "median_yes" }[a];
    return a === RATIO || a === GAP ? x(i, "m_lonely") <= 0.3 : (!cue || x(i, cue) > 0) && !((a in LED || a === SHARE) && ev.e.measures[p.measure[i]].label);
  };
  // "The data says 130 thousand" is no help to somebody who wrote 126 million: that is another number altogether.
  const want = Math.abs(n.value), near = (i) => !want || (Math.abs(value[i]) >= 0.1 * want && Math.abs(value[i]) <= 10 * want);
  const plain = (i) => !fit[i] && x(i, "lonely") <= 0.3 && (x(i, "v_lex") > 0.99 || x(i, "m_lex") >= 0.5 || x(i, "yn_col") >= 0.5 || x(i, "n_hit") > 0)
    && x(i, "yn_no") === 0 && !x(i, "pct_bad") && !x(i, "pct_none") && allowed(i), gone = new Set();
  let i; do { const first = highest((i) => plain(i) && !gone.has(i) && near(i)); i = first >= 0 ? first : highest((i) => plain(i) && !gone.has(i)); } while (i >= 0 && taken && taken.has(sameRows(ev.e, p, i)) && gone.add(i));
  let enough = i >= 0 ? prob[i] : 0;
  const turned = otherWay(ev, p, n, value, prob); if (turned >= 0) { i = turned; enough = Math.max(enough, prob[i]); }
  if (i >= 0) out.plain = [i, prob[i]];
  const [best, sure] = out.ranked[0], accident = out.lucky < 0 || out.chance >= LUCK, assume = (j) => assumed(ev, p, j).length > 0;
  if (fit[best] && sure >= SURE) out.name = assume(best) ? "unsure" : "found";
  else if (out.plain && accident && (out.fits < RIVAL || turned >= 0 || x(i, "cover") >= HEARD) && ((out.fits < DOUBT && enough >= 0.05) || (out.lucky >= 0 && assume(out.lucky) && (x(i, "cover") >= 0.8 || enough >= 0.37 * (place.get(out.lucky) ?? 0))))) {
    out.name = near(i) && (turned >= 0 || clear(ev, p, (k) => x(i, k), i, n)) ? "differs" : "none";
    out.ranked = [out.plain, ...out.ranked.filter(([j]) => j !== i)];
  } else if (out.fits >= 0.02 || !accident) { out.name = "unsure"; if (!place.has(out.lucky)) out.ranked.splice(1, 0, [out.lucky, prob[out.lucky]]); }
  return out;
}

/** May the result of query j stand next to the wrong number? Only when the query takes in all that the sentence says and the
 *  data knows. "We lost 7,777 clients in March" is no question about the average revenue in March.
 *  A query has one value for a column and one amount. In "Cairo had 120 orders and Giza had 81", Cairo belongs to the other number. */
function clear(ev, p, x, j, n) {
  if (x("m_lonely") > 0.6 && !(x("money") && !x("money_odd"))) return false; // a column that nobody named, not even by a currency sign
  const V = ev.v, C = ev.col, k = ev.c.counted, known = (used) => used[k >> 5].some((b) => b & (1 << (k & 31)));
  if ((p.agg[j] === COUNT || p.agg[j] === DISTINCT) && k >= 0 && !known(V.used) && !known(C.used)) return false; // "45 employees", in a table of orders
  const used = explained(ev, p, j), mine = p.filters(j).map(([d]) => d), other = (i) => !mine.some((d) => i >= ev.off[d] && i < ev.off[d + 1]);
  return [0, 1].every((h) => {
    let said = 0;
    V.used[h].forEach((b, i) => { if (V.lex[i] >= 0.99 && !V.yesNo[i] && other(i)) said |= b; });
    if (p.measure[j] < 0) ev.e.measures.forEach((m, i) => { const c = ev.meaCol[i]; if (!m.label && C.lex[c] >= 0.5 && !(n.currency && ev.meaWhole[i])) said |= C.used[h][c]; }); // "goods worth £212,077" is not about pieces
    return !(said & ~used[h]);
  });
}

/** "Sales fell 31%" when they grew 31%: that is the mistake, whatever else went up or down. */
function otherWay(ev, p, n, value, prob) {
  if (!ev.way) return -1;
  let top = 0, best = -1; for (let i = 0; i < p.n; i++) if (prob[i] > top) top = prob[i];
  const said = (d, v) => ev.support[ev.off[d] + v] >= SAID, timed = ev.e.dims.some((d, k) => PERIODS.has(d.part) && d.values.some((_, v) => said(k, v)));
  for (let i = 0; i < p.n; i++) if ((p.agg[i] === GROWTH || p.agg[i] === CHANGE) && prob[i] >= 0.1 * top && !(best >= 0 && prob[best] >= prob[i]) && n.fits(-value[i])) {
    const [[d, v], ...rest] = p.filters(i); // the sentence names one of the two periods, or none at all, and every other filter
    if ((!timed || said(d, v) || said(d, periodBefore(ev.e.dims[d], v, p.base[i]))) && rest.every((f) => said(...f))) best = i;
  }
  return best;
}

/** The best queries. Queries that do the same thing to the same rows count as one answer, told in the shortest way. */
function ranking(ev, p, prob) {
  const first = new Map(), short = new Map(), sums = new Map(), many = ev.e.t.n < 200000 ? 60 : 20;
  for (const i of allRows(p.n).sort((a, b) => prob[b] - prob[a] || a - b).slice(0, many)) {
    const k = sameRows(ev.e, p, i); if (!first.has(k)) first.set(k, i);
    const j = first.get(k), best = p.filters(short.get(j) ?? j), mine = p.filters(i); sums.set(j, (sums.get(j) ?? 0) + prob[i]);
    if (mine.length < best.length && mine.every((a) => best.some((b) => a[0] === b[0] && a[1] === b[1]))) short.set(j, i);
  }
  const total = new Map([...sums].map(([j, x]) => [short.get(j) ?? j, x]));
  for (const j of [...total.keys()]) { const k = simpler(ev, p, j, total); if (k !== null) { total.set(k, total.get(k) + total.get(j)); total.delete(j); } }
  return [...total].sort((a, b) => b[1] - a[1]);
}
function simpler(ev, p, j, rest) {
  if (p.d1[j] < 0 || p.agg[j] === PERCENT || p.agg[j] === SHARE || p.agg[j] >= VALUE) return null;
  const mine = p.filters(j), silent = (f) => ev.v.lex[ev.at(...f)] < 0.5, is = (a, b) => a[0] === b[0] && a[1] === b[1];
  for (const k of rest.keys()) if (k !== j && p.agg[k] === p.agg[j] && p.measure[k] === p.measure[j] && close(p.value[k], p.value[j])) {
    const theirs = p.filters(k);
    if (theirs.length < mine.length && theirs.every((a) => mine.some((b) => is(a, b))) && mine.filter((a) => !theirs.some((b) => is(a, b))).every(silent)) return k;
  }
  return null;
}
const assumed = (ev, p, j) => p.agg[j] === GROWTH || p.agg[j] === CHANGE ? [] : p.filters(j).map((f, i) => [f, i]).filter(([f]) => ev.support[ev.at(...f)] < SAID).map(([, i]) => i);
function byChance(p, n, value) { const x = Math.abs(n.value); return x ? (p.around * Math.max(n.unit, 2 * Math.abs(Math.abs(value) - x))) / (1.5 * x) : Infinity; }

/** A short mark for a set of rows. */
function hash(n, test) { let a = 2166136261, b = 5381, k = 0; for (let i = 0; i < n; i++) if (test(i)) { a = Math.imul(a ^ i, 16777619); b = (Math.imul(b, 33) + i) | 0; k++; } return `${k}.${a}.${b}`; }
function sameRows(e, p, i) {
  const a = p.agg[i], base = p.base[i], m = p.measure[i], fs = p.filters(i), D = fs.map(([d]) => e.dims[d].codes), V = fs.map((f) => f[1]), n = e.t.n, all = (from) => (r) => { for (let k = from; k < D.length; k++) if (D[k][r] !== V[k]) return false; return true; };
  if (a === GROWTH || a === CHANGE) return `${a},${base},${m},${fs[0]},` + hash(n, all(1));
  if (a === TOP) return `${a},${base},${m},${p.v1[i]},${p.v2[i]}`;
  if (a === RATIO || a === GAP) return `${a},${base},${m},` + hash(n, all(0));
  if (a === COUNT && m >= 0) return `filled ${m}`;
  const x = m >= 0 && a !== DISTINCT ? e.measures[m].data : null, on = all(0);
  let whole = "";
  if (a === PERCENT || a === SHARE) whole = { [ALL_ROWS]: () => "all", [FILLED]: () => hash(n, (r) => D[0][r] >= 0), [OF_FIRST]: () => hash(n, (r) => D[0][r] === V[0]), [OF_SECOND]: () => hash(n, (r) => D[1][r] === V[1]), [OF_REST]: () => hash(n, (r) => D[0][r] === V[0] && D[1][r] === V[1]) }[base]();
  return `${a === VALUE ? SUM : a},${m},` + hash(n, (r) => on(r) && !(x && Number.isNaN(x[r]))) + whole;
}

// ----------------------------------------------------- SQL, and a plain sentence

const NAMES = { [SUM]: "sum", [AVG]: "avg", [MIN]: "min", [MAX]: "max", [MEDIAN]: "median" }, SAY = { [SUM]: "Total", [AVG]: "Average", [MIN]: "Lowest", [MAX]: "Highest", [MEDIAN]: "Median" };
const where = (conds) => conds.length ? ` WHERE ${conds.join(" AND ")}` : "";
function different(d) { const c = q(d.col); return { year: [`year(${c})`, "years"], "year-month": [`strftime(${c}, '%Y-%m')`, "months"], day: [`CAST(${c} AS DATE)`, "days"], quarter: [`quarter(${c})`, "quarters"], month: [`month(${c})`, "months of the year"] }[d.part] ?? [c, `different values of ${d.col}`]; }
function side(e, code) {
  if (code < 0) return ["count(*)", "rows"];
  if (code < e.measures.length) return [`sum(${e.measures[code].sql})`, `total ${e.measures[code].col}`];
  const [x, words] = different(e.dims[code - e.measures.length]);
  return [`count(DISTINCT ${x})`, words];
}

const sideOf = (e, code) => code < 0 ? ["rows"] : code < e.measures.length ? ["total", e.measures[code].col] : ["distinct", e.dims[code - e.measures.length].col, e.dims[code - e.measures.length].part];

const AR_MONTHS = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"], AR_DAYS = ["الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت", "الأحد"];
/** The plain sentence of a query in Arabic. Names of columns and values stay as they are in the data. */
export function sayArabic(x) {
  const { parts: p, column: c, kind } = x, iso = (s) => `\u2068${s}\u2069`; // keeps English names in order inside Arabic text
  const month = (v) => `${AR_MONTHS[Number(v.slice(5)) - 1]} ${v.slice(0, 4)}`, period = ([part, v]) => part === "year-month" ? month(v) : part === "quarter" ? `الربع ${v}` : part === "month" ? AR_MONTHS[v - 1] : part === "weekday" ? AR_DAYS[v - 1] : iso(v);
  const value = (v) => { v = String(v); const m = /^(\w+) (\d{4})$/.exec(v), k = T.months.indexOf(m ? m[1] : v), d = T.weekdays.indexOf(v); return k >= 0 ? AR_MONTHS[k] + (m ? ` ${m[2]}` : "") : d >= 0 ? AR_DAYS[d] : v === "empty" ? "فارغ" : v === "more than 0" ? "أكبر من 0" : iso(v); };
  const is = (fs) => fs.map(([col, v]) => `${iso(col)}: ${value(v)}`).join("، و"), rows = (fs) => fs.length ? ` في صفوف ${is(fs)}` : "", sum = (s) => s[0] === "rows" ? "عدد الصفوف" : s[0] === "total" ? `إجمالي ${iso(s[1])}` : { year: "عدد السنوات", "year-month": "عدد الشهور", day: "عدد الأيام" }[s[2]] ?? `عدد القيم المختلفة في ${iso(s[1])}`;
  if (kind === "count") return c ? `عدد الصفوف التي فيها ${iso(c)}` : p.filters.length ? `عدد صفوف ${is(p.filters)}` : "عدد كل الصفوف";
  if (kind === "distinct") return `عدد القيم المختلفة في ${iso(c)}${rows(p.filters)}`;
  if (kind === "percent" || kind === "share") return `${kind === "percent" ? "نسبة صفوف" : `نصيب صفوف`} ${is(p.only ?? p.filters)}${kind === "share" ? ` من إجمالي ${iso(c)}` : ""}${p.among.length ? ` من بين صفوف ${is(p.among)}` : p.known ? ` من الصفوف التي فيها ${iso(p.known)}` : kind === "percent" ? " من كل الصفوف" : ""}`;
  if (kind === "growth" || kind === "change") return `التغير في ${c ? `${p.average ? "متوسط" : "إجمالي"} ${iso(c)}` : "عدد الصفوف"} من ${period(p.from)} إلى ${period(p.to)}${rows(p.filters)}`;
  if (kind === "ratio") return x.percent ? `${sum(p.over)} كنسبة من ${sum(p.under)}${rows(p.filters)}` : `${sum(p.over)} على ${sum(p.under)}${rows(p.filters)}`;
  if (kind === "gap") return x.percent ? `${sum(p.over)} مقارنة بـ${sum(p.under)}${rows(p.filters)}` : `${sum(p.over)} ناقص ${sum(p.under)}${rows(p.filters)}`;
  if (kind === "top") return `أكبر ${p.many} في ${iso(p.by)}: ${x.percent ? "نصيبها من " : ""}${c ? `إجمالي ${iso(c)}` : "عدد الصفوف"}`;
  if (kind === "copies") return "الصفوف المكررة: كل نسخة زائدة";
  return `${{ sum: "إجمالي", avg: "متوسط", min: "أقل قيمة في", max: "أعلى قيمة في", median: "وسيط", value: "قيمة" }[kind]} ${iso(c)}${rows(p.filters)}`;
}

function build(e, p, i, percent = false) {
  let value = p.value[i];
  const t = e.t, a = p.agg[i], m = p.measure[i], base = p.base[i], pick = p.filters(i), conds = pick.map(([d, v]) => t.where(e.dims[d], v)), names = pick.map(([d, v]) => [e.dims[d].col, t.label(e.dims[d], v)]);
  const is = names.map(([c, v]) => `${c} is ${v}`), src = `FROM ${q(t.name)}`, W = where(conds), said = is.length ? ` where ${is.join(" and ")}` : "", big = (s) => s[0].toUpperCase() + s.slice(1);
  let rows = `SELECT * ${src}${W}`, col = "", sql, says, kind;
  const parts = { filters: names, only: null, among: [] };
  if (a === COUNT) {
    kind = "count";
    if (m >= 0) { col = e.cols[m]; sql = `SELECT count(${q(col)}) ${src}${W}`; says = `Rows where ${col} is filled in`; }
    else { sql = `SELECT count(*) ${src}${W}`; says = said ? `Rows${said}` : "All rows"; }
  } else if (a === DISTINCT) {
    kind = "distinct"; col = e.cols[m];
    const d = e.dims.find((d) => d.col === col && (d.n === value && !conds.length || conds.length && (d.part === "" || d.part === "year"))) ?? { col, part: "" };
    sql = `SELECT count(DISTINCT ${different(d)[0]}) ${src}${W}`; says = `Different values of ${col}${said}`;
  } else if (a === PERCENT || a === SHARE) {
    kind = a === PERCENT ? "percent" : "share"; percent = true;
    const c = a === SHARE ? e.measures[m].sql : ""; col = a === SHARE ? e.measures[m].col : "";
    const what = a === SHARE ? `Share of total ${col}` : "Share of rows"; let part, outer = "", among = "", tail = said;
    if (base === OF_FIRST || base === OF_SECOND || base === OF_REST) {
      const h = { [OF_FIRST]: 1, [OF_SECOND]: 0, [OF_REST]: 2 }[base], rest = pick.map((_, k) => k).filter((k) => k !== h);
      parts.only = [names[h]]; parts.among = rest.map((k) => names[k]);
      part = conds[h]; outer = where(rest.map((k) => conds[k])); tail = ` where ${is[h]}`; among = `, among rows where ${rest.map((k) => is[k]).join(" and ")}`;
    } else if (base === FILLED) { const k = e.dims[pick[0][0]].col; part = conds[0]; parts.known = k; among = `, among rows where ${k} is filled in`; outer = ` WHERE ${q(k)} IS NOT NULL`; }
    else part = conds.join(" AND ");
    sql = `SELECT 100.0 * sum(CASE WHEN ${part} THEN ${c || 1} ELSE 0 END) / ${c ? `sum(${c})` : "count(*)"} ${src}${outer}`; says = `${what}${tail}${among}`;
  } else if (a === GROWTH || a === CHANGE) {
    kind = a === GROWTH ? "growth" : "change"; percent = a === GROWTH;
    const [d, v] = pick[0], dim = e.dims[d], how = base % LAST_YEAR, prev = periodBefore(dim, v, base);
    col = how !== G_COUNT ? e.measures[m].col : "";
    const fn = { [G_AVG]: "avg", [G_COUNT]: "count" }[how] ?? "sum", x = col ? e.measures[m].sql : "1", [now, was] = [v, prev].map((k) => `${fn}(CASE WHEN ${t.where(dim, k)} THEN ${x} END)`);
    sql = (percent ? `SELECT 100.0 * ${now} / ${was} - 100 ${src}` : `SELECT ${now} - ${was} ${src}`) + where(conds.slice(1));
    says = `Change in ${col ? `${how === G_AVG ? "average" : "total"} ${col}` : "the number of rows"} from ${t.label(dim, prev)} to ${t.label(dim, v)}` + (is.length > 1 ? ` where ${is[1]}` : "");
    Object.assign(parts, { average: how === G_AVG, from: [dim.part, dim.values[prev]], to: [dim.part, dim.values[v]], filters: names.slice(1) });
    rows = `SELECT * ${src}${where([`(${t.where(dim, v)} OR ${t.where(dim, prev)})`, ...conds.slice(1)])}`;
  } else if (a === RATIO || a === GAP) {
    kind = a === RATIO ? "ratio" : "gap";
    const [x, over] = side(e, m), [y, under] = side(e, base); Object.assign(parts, { over: sideOf(e, m), under: sideOf(e, base) }); col = m >= 0 && m < e.measures.length ? e.measures[m].col : "";
    if (a === RATIO) { sql = `SELECT ${percent ? "100.0" : "1.0"} * ${x} / ${y} ${src}${W}`; says = percent ? `${big(over)} as a share of ${under}${said}` : `${big(over)} divided by ${under}${said}`; }
    else { sql = percent ? `SELECT 100.0 * ${x} / ${y} - 100 ${src}${W}` : `SELECT ${x} - ${y} ${src}${W}`; says = percent ? `${big(over)} compared with ${under}${said}` : `${big(over)} minus ${under}${said}`; }
  } else if (a === TOP) {
    kind = "top"; const d = e.dims[base], many = p.v1[i], filled = p.v2[i] === 1, [x, what] = m >= 0 ? [`sum(${e.measures[m].sql})`, `total ${e.measures[m].col}`] : ["count(*)", "rows"], full = `WHERE ${q(d.col)} IS NOT NULL`;
    col = m >= 0 ? e.measures[m].col : ""; Object.assign(parts, { many, by: d.col, known: filled ? d.col : null });
    const best = `(SELECT ${q(d.col)}, ${x} AS v ${src} ${full} GROUP BY ${q(d.col)} ORDER BY v DESC NULLS LAST LIMIT ${many}) AS best`;
    sql = percent ? `SELECT 100.0 * sum(v) / (SELECT ${x} ${src}${filled ? " " + full : ""}) FROM ${best}` : `SELECT sum(v) FROM ${best}`;
    says = `The ${many.toLocaleString("en-US")} largest values of ${d.col}: ` + (percent ? `their share of ${what}` : what) + (filled ? `, among rows where ${d.col} is filled in` : "");
    rows = `SELECT * ${src} WHERE ${q(d.col)} IN (SELECT ${q(d.col)} FROM ${best})`;
  } else {
    const c = e.measures[m].sql; col = e.measures[m].col; kind = a === VALUE ? "value" : NAMES[a];
    const part = percent && inHundredths(a) && e.measures[m].fraction, hundred = part ? "100 * " : ""; if (part) value *= 100; // stored as 0.125, written as 12.5%
    if (a === VALUE) { sql = `SELECT ${hundred}${c} ${src}${where([...conds, `${c} IS NOT NULL`])}`; says = `${col}${said}`; }
    else { sql = `SELECT ${hundred}${NAMES[a]}(${c}) ${src}${W}`; says = `${SAY[a]} ${col}${said}`; }
    if (a === MIN || a === MAX) rows = `SELECT * ${src}${W} ORDER BY ${c}${a === MAX ? " DESC" : ""} NULLS LAST LIMIT 1`;
  }
  return { sql, says, value, rows: p.rows[i], rowsSql: rows, kind, column: col, filters: names, parts, percent: percent && ([PERCENT, SHARE, GROWTH, RATIO, GAP, TOP].includes(a) || (inHundredths(a) && e.measures[m].fraction)), probability: 0, fits: false, assumes: [] };
}

// ----------------------------------------------------------------- reports

const BULLET = /^(?:[-•*+·▪●–]|\d{1,2}[.)])\s+/, tidy = (s) => s.trim().split(/\s+/).join(" ");

/** What a line is for the reader: { what: "empty" | "row" | "heading" | "item" | "text", text, cells }, without Markdown signs. */
function lineOf(line) {
  line = line.replace(/[*_`]{1,3}(?=\S)|(?<=\S)[*_`]{1,3}/g, "");
  const s = line.trim(), text = tidy(s);
  if (!s) return { what: "empty", text };
  // A table row in Markdown, or with tabs in between when it was copied from Excel, Word or a web page.
  if (s.startsWith("|") && s.split("|").length > 3) return { what: "row", text, cells: s.replace(/^\|+|\|+$/g, "").split("|").map(tidy) };
  if (s.includes("\t") && !BULLET.test(s)) return { what: "row", text, cells: line.replace(/^[ \r\n]+|[ \r\n]+$/g, "").split("\t").map(tidy) };
  if (/^#{1,6}\s/.test(text)) return { what: "heading", text: text.replace(/^[# ]+/, "") };
  return BULLET.test(text) ? { what: "item", text: text.replace(BULLET, "") } : { what: "text", text };
}

/** [sentence, what was read before it, where the table cell starts in it or 0, its place] for running text, bullet lists and tables. */
export function passages(text) {
  const out = []; let title = "", head = "", prev = "", first = "", columns = null;
  text.split(/\r\n|\r|\n/).forEach((raw, line) => {
    const { what, text: s, cells } = lineOf(raw);
    if (what === "empty") { prev = first = ""; columns = null; return; }
    if (what === "row") {
      if (!columns) {
        columns = cells;
        if (s.startsWith("|") || !cells.slice(1).some((c) => claims(c).length)) return;
        columns = cells.map(() => ""); // "Orders <tab> 1,942": figures without column names
      }
      if (!ruler(cells)) for (let k = 1; k < Math.min(columns.length, cells.length); k++) {
        const front = columns[k] ? `${columns[0]} ${cells[0]}, ${columns[k]}: ` : `${cells[0]}: `;
        out.push([front + cells[k], `${title} . ${head}`, front.length, { line, cell: k, start: -front.length }]);
      }
      return;
    }
    columns = null;
    if (what === "heading") { if (!title) { title = s; head = ""; } else head = s; prev = first = ""; return; }
    const parts = []; let from = 0;
    for (const part of s.split(RX.sentence)) { if (parts.length && RX.abbreviation.test(parts[parts.length - 1])) parts[parts.length - 1] += " " + part; else if (part) parts.push(part); }
    for (const x of parts) { const start = Math.max(0, s.indexOf(x, from)); from = start + x.length; out.push([x, [...new Set([title, head, first, prev].filter(Boolean))].join(" . "), 0, { line, start }]); first ||= x; prev = x; }
  });
  return out;
}

/** The lines of a report with the place of every number that check() answers, in the same order: for marking them in the text. */
export function layout(text) {
  const out = text.split(/\r\n|\r|\n/).map((x) => ({ ...lineOf(x), marks: [] })); let answer = 0;
  for (const [sentence, , cell, at] of passages(text)) for (const n of claims(sentence, cell)) out[at.line].marks.push({ answer: answer++, cell: at.cell ?? 0, start: at.start + n.start, end: at.start + n.end });
  return out.filter((l) => l.what !== "row" || !ruler(l.cells));
}
/** The line of dashes under the column names of a Markdown table. */
const ruler = (cells) => cells.every((c) => /^:?-+:?$/.test(c));

/** The numbers of a sentence that say something about the data: not years, dates or list numbers. In a table row only those from ``cell`` on. */
export function claims(sentence, cell = 0) {
  const t = digits(sentence), dates = [...t.matchAll(RX.date)].map((m) => [m.index, m.index + m[0].length]), months = new Set([...t.matchAll(RX.monthNumber)].map((m) => m.index + m[0].length));
  return findNumbers(sentence).filter((n) => {
    if (n.start < cell || dates.some(([a, b]) => a < n.end && n.start < b)) return false;
    const simple = n.unit === 1 && !n.percent && !n.currency, before = digits(sentence.slice(0, n.start)), after = digits(sentence.slice(n.end));
    if (simple && /^(?:1[6-9]|20)\d\d$/.test(digits(n.text)) && (!cell || RX.yearName.test(before))) return false;
    if (simple && n.value < 100 && /(?<!\d)(?:1[6-9]|20)\d\d\s?[-–—/]\s?$|(?<![\p{L}\p{N}_])[Ff][Yy]\s?['’]?$/u.test(before)) return false; // 2023-24, FY24
    if (simple && (RX.code.test(before) || (RX.thing.test(before) && /^\d{4,}$/.test(digits(n.text))))) return false; // "customer 14646"
    if (n.word && n.value === 1 && !n.percent) return false;
    if (!n.percent && /\d[/:]\d/.test(digits(sentence.slice(Math.max(0, n.start - 2), n.end + 2)))) return false;
    if (simple && (RX.numbered.test(before) || months.has(n.end))) return false;
    return !(simple && n.value <= 31 && (RX.monthBefore.test(before) || RX.monthAfter.test(after)));
  });
}

export class Checker {
  constructor(table) { this.table = table; this.engine = new Engine(table); }

  look(sentence, n, before) { const ev = new Evidence(this.engine, new Context(sentence, n.start, n.end, before, this.engine.noun)), p = pool(ev, n); return { sentence, n, ev, p, X: features(ev, p, n) }; }

  answer({ sentence, n, ev, p }, v) {
    const query = ([j, probability]) => { const x = build(ev.e, p, j, n.percent); x.probability = probability; x.fits = n.fits(ev.seen(p, j, n)); x.assumes = assumed(ev, p, j).map((i) => `${x.filters[i][0]} is ${x.filters[i][1]}`); return x; };
    const queries = v.ranked.slice(0, 5).map(query);
    return { number: n, sentence, verdict: v.name, fits: v.fits, chance: v.chance, queries, best: queries[0] ?? null, plain: v.plain ? query(v.plain) : null };
  }

  /** Which query produced this number? */
  find(text, number = null, before = "") { const [s, n] = locate(text, number), x = this.look(s, n, before); return this.answer(x, judge(x.ev, x.p, x.X, score(x.X, T.weights.alone), x.n)); }

  /** Every number in a text. ``step`` is told how many are done. */
  check(text, step) { return this.many(passages(text).flatMap(([s, before, cell]) => claims(s, cell).map((n) => [s, n, before])), step); }

  many(todo, step = () => {}) {
    const seen = todo.map(([s, n, before], i) => { step(i, todo.length); const x = this.look(s, n, before); x.k = keys(x.p, x.ev); return x; });
    let scores = seen.map((x) => score(x.X, T.weights.alone));
    if (seen.length > 1) { const extra = others(seen.map((x) => x.k), scores.map(softmax)); scores = seen.map((x, i) => score(x.X, T.weights.together, extra[i])); }
    const verdicts = seen.map((x, i) => judge(x.ev, x.p, x.X, scores[i], x.n)), taken = new Map(), rows = (x, i) => sameRows(x.ev.e, x.p, i);
    // "753 people, 160 of them engineers": the data's number of engineers is no correction for the 753.
    seen.forEach((x, i) => { if (verdicts[i].name === "found") taken.set(x.sentence, (taken.get(x.sentence) ?? new Set()).add(rows(x, verdicts[i].ranked[0][0]))); });
    return seen.map((x, i) => { const v = verdicts[i], used = taken.get(x.sentence); return this.answer(x, used && v.name !== "found" && v.plain && used.has(rows(x, v.plain[0])) ? judge(x.ev, x.p, x.X, scores[i], x.n, used) : v); });
  }

  /** Two totals should be equal and are not. Which rows make up the difference? */
  gap(a, b, column = null, top = 5) {
    const x = parse(a), y = parse(b), diff = Math.abs(x.value - y.value), unit = Math.min((x.unit + y.unit) / 2, 0.1 * diff), e = this.engine, t = this.table;
    // Two whole numbers may be rounded amounts, but a number of rows or pieces is exact.
    const counts = e.measures.map((m) => m.data.every((v) => Number.isNaN(v) || v === Math.floor(v))), slack = (j) => (x.unit === 1 && y.unit === 1 && (j < 0 || counts[j]) ? 0 : unit) + 1e-9 * Math.max(1, diff), fits = (v, j) => Math.abs(Math.abs(v) - diff) <= slack(j);
    const of = (p, i) => p.agg[i] === COUNT ? -1 : p.measure[i], out = [], odd = (d, v) => RX.leavesOut.test(t.label(d, v)) ? 1.5 : 0;
    const total = (j) => { let s = t.n; if (j >= 0) { s = 0; for (const v of e.measures[j].data) if (!Number.isNaN(v)) s += v; } return Math.min(Math.abs(s - x.value), Math.abs(s - y.value)) <= slack(j) + 1e-9 * Math.abs(s); };
    let only = e.measures.map((_, j) => j).filter((j) => !column || e.measures[j].col === column), rows = !column;
    if (rows && [...only, -1].some(total)) { only = only.filter(total); rows = total(-1); } // one of the two is the total of a whole column: that column is meant
    const wanted = (p, i, single) => (p.agg[i] === SUM && only.includes(p.measure[i])) || (p.agg[i] === COUNT && p.measure[i] < 0 && rows) || (single && p.agg[i] === VALUE && only.includes(p.measure[i]));
    let p = e.one();
    for (let i = 0; i < p.n && out.length < 4000; i++) if (p.d1[i] >= 0 && wanted(p, i, true) && fits(p.value[i], of(p, i))) { const d = e.dims[p.d1[i]]; out.push([odd(d, p.v1[i]) - Math.log1p(d.n) / 3 - (["", "any", "empty"].includes(d.part) ? 0 : 0.7), build(e, p, i)]); }
    // Postage or tax may be part of one total and not of the other.
    for (let i = 0; i < p.n && !column; i++) if (p.agg[i] === SUM && p.d1[i] < 0 && fits(p.value[i], p.measure[i]) && !e.measures[p.measure[i]].label) out.push([3, build(e, p, i)]);
    for (const j of [...(rows ? [-1] : []), ...only]) { const c = this.copies(j); if (c && c.value && fits(c.value, j)) out.push([2.5, c]); }
    const few = e.dims.map((_, k) => k).filter((k) => e.dims[k].n <= 60), first = few.filter((k) => ["", "year", "any"].includes(e.dims[k].part)).flatMap((k) => e.dims[k].values.map((_, i) => [k, i]));
    if (!out.length && first.length <= 400) {
      p = e.two(first, only.slice(0, 6), few);
      for (let i = 0; i < p.n && out.length < 4000; i++) if (p.d1[i] < p.d2[i] && wanted(p, i, false) && fits(p.value[i], of(p, i))) { const [d, f] = [e.dims[p.d1[i]], e.dims[p.d2[i]]]; out.push([odd(d, p.v1[i]) + odd(f, p.v2[i]) - Math.log1p(d.n * f.n) / 3 - 1, build(e, p, i)]); }
    }
    out.sort((a, b) => b[0] - a[0]);
    const chance = softmax(out.slice(0, 200).map((x) => x[0]));
    return out.slice(0, top).map(([, x], i) => Object.assign(x, { probability: chance[i], fits: true }));
  }
  copies(j) {
    const t = this.table;
    if (!this.twice) { const seen = new Set(); this.twice = []; for (let i = 0; i < t.n; i++) { const k = t.cells.map((c) => c[i]).join("\u0001"); if (seen.has(k)) this.twice.push(i); else seen.add(k); } }
    if (!this.twice.length) return null;
    const c = j >= 0 ? `sum(${this.engine.measures[j].sql})` : "count(*)", from = `FROM (SELECT *, row_number() OVER (PARTITION BY ${t.cols.map(q).join(", ")}) AS copy FROM ${q(t.name)}) WHERE copy > 1`;
    const value = j < 0 ? this.twice.length : summary(this.engine.measures[j].data, this.twice).sum;
    return { sql: `SELECT ${c} ${from}`, says: "Rows that are repeated: every extra copy", value, rows: this.twice.length, rowsSql: `SELECT * ${from}`, kind: "copies", column: "", filters: [], parts: { filters: [], among: [] }, percent: false, probability: 0, fits: true, assumes: [] };
  }
}

function locate(text, number) {
  const found = findNumbers(text);
  if (number === null) {
    const left = claims(text).length ? claims(text) : found;
    if (left.length !== 1) throw new Error(`say which number you mean. Numbers in the text: ${left.map((n) => n.text).join(", ") || "none"}`);
    return [text, left[0]];
  }
  const n = number instanceof Num ? number : parse(number);
  const same = found.find((m) => m.text === n.text || (m.value === n.value && m.percent === n.percent)) ?? found.find((m) => m.value === n.value);
  if (same) return [text, same];
  n.start = n.end = text.length;
  return [text, n];
}
