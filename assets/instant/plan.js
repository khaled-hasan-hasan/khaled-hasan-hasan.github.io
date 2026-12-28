// Decides what a dashboard should show: which numbers are added up and which are averaged, the date, and the categories.
//
//   const p = plan(shape(...));   p.measures, p.date, p.dims, p.table (names of the columns), p.asks (things worth a look)
import { ID, title } from './cells.js';

export const WORD = {
  id: ID,
  many: /number of|\bno\.? of|\bcount|عدد/, // "Number of visits" is a number, not an identifier
  place: /(?:^|[\s_])(?:lat|lon|lng|long|latitude|longitude)(?:$|[\s_])|خط الطول|خط العرض/,
  mean: /price|\brate\b|_rate|ratio|\bavg\b|average|\bmean\b|median|percent|\bpct\b|%|٪|\bscore\b|rating|\bage\b|temp|speed|height|width|length|depth|thickness|duration|minutes|\bper\b|per ?cap|\bindex\b|\bgpa\b|grade|satisfaction|\blead time\b|unit cost|سعر|نسبه|معدل|متوسط|تقييم|\bعمر\b|العمر|درجه|حراره|سرعه|مده|\b(?:wind|humidity|pressure|altitude|elevation|elev)\b|[_ ](?:mm|cm|m|g|kg|c|f|ms|sec|min)$/,
  last: /population|\bpop\b|balance|\bstock\b|inventory|on hand|headcount|\bheads\b|employees|staff|subscribers|members|مخزون|رصيد|سكان|عدد الموظفين/, // counted at a moment: adding the months together means nothing
  sum: /\btotal|\bsum\b|\bext\b|extended|line amount|اجمالي|مجموع/,
  part: /\btax\b|\bvat\b|discount|shipping|freight|\btips?\b|\bfees?\b|tolls|\bgross\b|cogs|cost of|returns?\b|refund|target|budget|plan\b|ضريبه|خصم|شحن|مرتجع|مستهدف/,
};
const MAIN = [[/(?:^|[\s_])(?:net )?(?:sales|revenues?|turnover|umsatz|ventas|chiffre)(?:$|[\s_(])|مبيعات|ايراد/, 10], [/\btotal|\bext\b|extended|amount|betrag|montant|importe|اجمالي|مبلغ/, 9], [/value|قيمه/, 8.5], [/profit|income|\bnet\b|ربح|دخل|صافي/, 7.5], [/spen[dt]|costs?\b|salary|salaries|paid|payment|expense|charges?\b|\bfare\b|مصروف|تكلفه|راتب|مرتب|مدفوع|سداد/, 6.5], [/\bcount|number of|visits|orders|calls|clicks|sessions|views|passengers|population|customers|deaths|عدد|زيارات|طلبات/, 6], [/qty|quantity|units|pieces|\bpcs\b|volume|tonnes|hours|كميه|قطع|ساعات/, 5.5]];
const CATEGORY = /product|item|customer|client|region|country|city|state|area|category|segment|department|branch|store|shop|channel|sales ?rep|salesman|agent|employee|supplier|vendor|brand|status|type|payment|team|project|account|manager|name|منتج|صنف|عميل|منطقه|مدينه|محافظه|دوله|فئه|قسم|فرع|متجر|قناه|مندوب|موظف|مورد|ماركه|حاله|نوع|طريقه|فريق|مشروع|اسم/;
/** More of these is not good news. */
const BAD = /cost|cogs|expense|spen[dt]|return|refund|cancel|complain|defect|delay|\blate\b|error|accident|damage|death|absen|churn|discount|debt|overdue|waste|\btax|تكلف|مصروف|مرتجع|شكو|تاخير|غياب|خصم|تالف|هالك|وفيات/;
const DATE = [[/order|invoice|sale|sold|transaction|purchase|visit|posting|طلب|فاتوره|بيع|شراء|زياره|حركه/, 3], [/^date$|^day$|^month$|^التاريخ$|^تاريخ$|^datum$|^fecha$|^ds$/, 4], [/date|day|month|time|تاريخ|يوم|شهر/, 1], [/birth|dob|expir|due|updated|modified|deliver|ship|hire|join|end|ميلاد|انتهاء|استحقاق|تعديل|تسليم|تعيين/, -3]];

const nameOf = c => title(c.name);

/** Figures about each column that the choices need. */
function look(c, n) {
  if (c.kind === 'number') {
    let s = 0, q = 0, k = 0, up = 0, neg = 0, zero = 0, last = NaN; const seen = new Set();
    for (const v of c.data) { if (Number.isNaN(v)) continue; k++; s += v; q += v * v; if (v < 0) neg++; if (v === 0) zero++; if (v === last + 1) up++; last = v; if (seen.size <= 50000) seen.add(v); }
    const mean = s / k, sd = Math.sqrt(Math.max(0, q / k - mean * mean)); return { k, sum: s, mean, cv: mean ? sd / Math.abs(mean) : 9, neg, zero, distinct: seen.size, steps: k > 2 && up >= 0.98 * (k - 1) };
  }
  if (c.kind === 'text') { let k = 0, len = 0; const seen = new Uint8Array(c.list.length); for (const x of c.codes) if (x >= 0) { k++; seen[x] = 1; } let d = 0; for (const x of seen) d += x; const some = c.list.slice(0, 500); for (const w of some) len += w.length; return { k, distinct: d, len: len / (some.length || 1) }; }
  if (c.kind === 'date') { let lo = Infinity, hi = -Infinity, k = 0; for (const d of c.data) if (!Number.isNaN(d)) { k++; if (d < lo) lo = d; if (d > hi) hi = d; } return { k, lo, hi }; }
  return { k: 0 };
}

/** How many different pairs two code columns make. */
function pairs(a, b) { const s = new Set(); for (let i = 0; i < a.length; i++) if (a[i] >= 0 && b[i] >= 0) s.add(a[i] * 4194304 + b[i]); return s.size; }
const codesOf = c => { if (c.codes) return c.codes; if (c.asCodes) return c.asCodes; const l = [...new Set([...c.data].filter(v => !Number.isNaN(v)))].sort((a, b) => a - b), at = new Map(l.map((v, i) => [v, i])); c.values = l; return (c.asCodes = Int32Array.from(c.data, v => (Number.isNaN(v) ? -1 : at.get(v)))); };
const monthCodes = d => Int32Array.from(d, v => { if (Number.isNaN(v)) return -1; const t = new Date(v * 864e5); return t.getUTCFullYear() * 12 + t.getUTCMonth(); });

/** Dates that all stand on the first day of a month, or all on the last one, are months and not days. */
export function monthly(d) {
  const seen = new Set(d); seen.delete(NaN); if (seen.size < 3) return undefined; let first = 0, last = 0, january = 0, all = 0;
  for (const v of seen) { if (Number.isNaN(v)) continue; const t = new Date(v * 864e5), n = new Date((v + 1) * 864e5); all++; if (t.getUTCDate() === 1) { first++; if (t.getUTCMonth() === 0) january++; } if (n.getUTCDate() === 1) last++; }
  return january === all ? 'year' : first === all || last === all ? 'month' : undefined;
}

/** A quantity and a unit price without an amount: the amount is worked out for every row. */
function amount(t) {
  if (t.cols.some(c => c.made)) return;
  const N = t.cols.map(nameOf), nums = t.cols.flatMap((c, k) => (c.kind === 'number' && N[k] ? [k] : [])), q = nums.filter(k => /^(?:order |sold )?(?:qty|quantity|units|pieces|pcs|hours)(?: sold| ordered)?$|^(?:ال)?كميه(?: المباعه)?$|^عدد (?:القطع|الوحدات|الساعات)$/.test(N[k])), u = nums.filter(k => /^(?:unit |sales? |selling |hourly |list )?(?:price|rate)(?: each| per unit)?$|^price ?each$|^(?:ال)?سعر(?: الوحده| البيع| القطعه)?$/.test(N[k]));
  if (q.length !== 1 || u.length !== 1 || nums.some(k => k !== q[0] && k !== u[0] && /total|amount|sales|revenue|turnover|value|subtotal|\bext\b|extended|\bnet\b|gross|income|اجمالي|مبلغ|قيمه|مبيعات|ايراد|صافي/.test(N[k]))) return;
  const a = t.cols[q[0]], b = t.cols[u[0]], data = Float64Array.from(a.data, (x, i) => { const v = x * b.data[i]; return Math.abs(v) < 1e13 ? Math.round(v * 1e6) / 1e6 : v; }), name = { a: a.name, b: b.name }; let filled = 0, lo = Infinity, hi = -Infinity; for (const v of data) if (!Number.isNaN(v)) { filled++; if (v < lo) lo = v; if (v > hi) hi = v; }
  if (!filled) return;
  t.cols.push({ name, letter: '', kind: 'number', filled, data, unit: b.unit || '', points: false, whole: false, lo, hi, made: [q[0], u[0]] }); t.notes.push({ k: 'amount', cols: [name] });
}

/** `want` holds what a person chose in the settings: { main, how, date, dims }. */
export function plan(t, want = {}) {
  for (const c of t.cols) if (c.kind === 'date' && !c.size && !c.clock) c.size = monthly(c.data);
  amount(t);
  const C = t.cols, L = C.map(c => look(c, t.n)), N = C.map(nameOf), role = [], dated = C.some((c, k) => c.kind === 'date' && L[k].hi > L[k].lo);
  C.forEach((c, k) => {
    const l = L[k], n = N[k];
    if (c.kind === 'number') {
      const id = WORD.id.test(n) && !WORD.many.test(n) && !WORD.sum.test(n) && c.whole, unique = l.distinct >= 0.95 * l.k && l.k > 10;
      if (l.distinct < 2 && t.n > 2) role[k] = 'constant';
      else if (WORD.place.test(n) && c.lo >= -181 && c.hi <= 361) role[k] = 'place';
      else if ((c.whole && unique && l.steps) || (typeof c.name !== 'string' && c.name.letter && l.steps)) role[k] = 'index';
      else if (id) role[k] = unique || l.distinct > 0.5 * l.k ? 'id' : 'code';
      else if (c.whole && c.lo === 0 && c.hi === 1 && l.k > 20) role[k] = 'flag';
      else if (c.unit === '%' || c.points || (WORD.mean.test(n) && !WORD.sum.test(n))) role[k] = 'mean';
      else if (MAIN.some(([e]) => e.test(n)) || c.unit || typeof c.name !== 'string') role[k] = 'sum';
      else role[k] = (l.k > 30 && l.cv < 0.35 && !l.neg) || (c.whole && l.distinct <= 10 && l.k > 60) || (!dated && l.k > 60) ? 'mean' : 'sum'; // an unknown name
    } else if (c.kind === 'text') {
      const clock = c.list.slice(0, 200).every(w => /^\d{1,2}:\d{2}/.test(w)) && c.list.length > 2;
      const key = ID.test(n) && c.list.slice(0, 200).filter(w => /\d/.test(w)).length >= 0.8 * Math.min(200, c.list.length); // order numbers and stock codes
      role[k] = l.distinct < 2 ? 'constant' : key ? 'key' : clock ? 'clock' : l.distinct > 0.5 * l.k && l.k > 12 ? 'free' : l.len > 48 ? 'free' : 'dim';
      if (['free', 'key'].includes(role[k]) && l.distinct === t.n) role[k] = 'id';
    } else role[k] = c.kind;
  });

  /* The date */
  const dates = C.flatMap((c, k) => (c.kind === 'date' && L[k].hi > L[k].lo && L[k].k >= 0.3 * t.n ? [k] : [])), dateScore = k => DATE.reduce((s, [e, w]) => s + (e.test(N[k]) ? w : 0), 0) + (L[k].k / t.n) * 3 - (C[k].size === 'year' ? 4 : 0) - k * 0.01 + (C[k].name?.key ? 2 : 0);
  const date = want.date !== undefined ? want.date : dates.length ? dates.reduce((a, b) => (dateScore(b) > dateScore(a) ? b : a)) : -1;

  /* The numbers */
  // A price or a temperature written down at fixed times: the same number of rows for nearly every date
  const regular = () => { if (date < 0) return false; const by = new Map(), how = new Map(); for (const d of C[date].data) by.set(d, (by.get(d) ?? 0) + 1); for (const v of by.values()) how.set(v, (how.get(v) ?? 0) + 1); return by.size > 5 && Math.max(...how.values()) >= 0.75 * by.size; };
  const weight = k => { const n = N[k]; let s = 0; for (const [e, w] of MAIN) if (e.test(n)) { s = w; break; } if (!s) s = C[k].made ? 9 : C[k].name?.key === 'value' ? 8 : 4; return s + (C[k].unit && C[k].unit !== '%' ? 1.5 : 0) - (WORD.part.test(n) ? 4 : 0) + (L[k].k / t.n) - k * 0.001; };
  const sums = role.flatMap((r, k) => (r === 'sum' ? [k] : [])).sort((a, b) => weight(b) - weight(a)), means = role.flatMap((r, k) => (r === 'mean' || r === 'flag' ? [k] : [])).sort((a, b) => weight(b) - weight(a));
  const unit = [...sums, ...means].map(k => C[k].unit).find(u => u && u !== '%') ?? '';
  const many = date >= 0 && new Set(C[date].data).size > 1;
  const make = (k, how) => { if (how === 'sum' && !want.how && many && WORD.last.test(N[k])) how = 'last'; return { id: `${how}${k}`, col: k, how, unit: role[k] === 'flag' && how === 'mean' ? '%' : C[k].unit || '', points: !!C[k].points, whole: C[k].whole && how !== 'mean', bad: BAD.test(N[k]) || undefined, lose: (how === 'sum' && /profit|ربح/.test(N[k])) || undefined }; };
  const measures = [], add = m => { if (!measures.some(x => x.id === m.id)) measures.push(m); };
  if (want.main !== undefined && want.main !== null) add(want.main === -1 ? { id: 'rows', how: 'rows' } : C[want.main].kind === 'text' ? { id: `kinds${want.main}`, col: want.main, how: 'kinds' } : make(want.main, ['mean', 'sum', 'last'].includes(want.how) ? want.how : ['mean', 'flag'].includes(role[want.main]) ? 'mean' : 'sum'));
  else if (sums.length) add(make(sums[0], 'sum'));
  // Averages of a file with nothing to add up come after the number of rows
  if (!sums.length && !measures.length) { if (means.length && (t.n < 40 || regular())) add(make(means[0], 'mean')); add({ id: 'rows', how: 'rows' }); }
  const first = measures[0], profit = sums.find(k => /profit|ربح/.test(N[k])), sales = sums.find(k => /(?:^|\s)(?:net )?(?:sales|revenue)|مبيعات|ايراد/.test(N[k]) && !WORD.part.test(N[k])) ?? sums.find(k => /\btotal|amount|مبلغ|اجمالي/.test(N[k]) && k !== profit);
  for (const k of sums.slice(0, 3)) add(make(k, 'sum'));
  if (profit !== undefined && sales !== undefined && profit !== sales && L[sales].sum > 0 && Math.abs(L[profit].sum) <= L[sales].sum) { add(make(profit, 'sum')); add({ id: 'margin', how: 'ratio', top: profit, low: sales, unit: '%' }); }
  // The rows of a table that was turned on its side are not something to count
  if (!measures.length || !t.notes.some(x => ['wide', 'measures'].includes(x.k))) add({ id: 'rows', how: 'rows' });

  /* The categories */
  const day = date >= 0 ? monthCodes(C[date].data) : null, months = day ? new Set(day).size - (day.includes(-1) ? 1 : 0) : 0;
  const few = role.flatMap((r, k) => ((r === 'code' && L[k].distinct <= 300) || r === 'flag' || ((r === 'mean' || r === 'sum') && !C[k].unit && !/price|cost|سعر|تكلفه/.test(N[k]) && C[k].whole && L[k].distinct <= 10 && L[k].distinct >= 2 && !MAIN.some(([e]) => e.test(N[k])) && t.n >= 30) ? [k] : []));
  const fromDate = k => day && months > 3 && (C[k].months || pairs(day, codesOf(C[k])) <= months * 1.02) && L[k].distinct <= months;
  const dimScore = k => { const l = L[k], d = l.distinct; return (CATEGORY.test(N[k]) ? 3 : 0) + (d >= 3 && d <= 40 ? 3 : d === 2 ? 0.5 : d <= 200 ? 2 : 1) + (l.k / t.n) * 2 - (role[k] !== 'dim' ? 4 : 0) - (WORD.id.test(N[k]) ? 2.5 : 0) + (C[k].name?.key ? 1 : 0) - k * 0.02; };
  let pool = [...role.flatMap((r, k) => (r === 'dim' && L[k].k >= 0.25 * t.n && !fromDate(k) ? [k] : [])), ...few.filter(k => !fromDate(k))].sort((a, b) => dimScore(b) - dimScore(a));
  // Stock codes and store numbers help only when there is no name for the same thing
  if (pool.length < 3) pool.push(...role.flatMap((r, k) => (r === 'key' && L[k].distinct <= 0.5 * L[k].k && !/invoice|order|bill|receipt|ticket|transaction|booking|voucher|doc|فاتوره|طلب/.test(N[k]) && !fromDate(k) ? [k] : [])));
  // Names that each belong to one row are still worth a ranking when the file is a short list
  if (pool.length < 2 && t.n <= 5000) pool.push(...role.flatMap((r, k) => ((r === 'free' || r === 'id') && C[k].kind === 'text' && L[k].len <= 48 && !/^[\w-]*\d[\w-]*$/.test(C[k].list[0] ?? '') ? [k] : [])).slice(0, 1));
  const dims = []; for (const k of pool) { if (dims.length >= 12) break; if (dims.some(j => { const p = pairs(codesOf(C[j]), codesOf(C[k])); return p <= 1.05 * Math.min(L[j].distinct, L[k].distinct) && p <= 1.05 * Math.max(L[j].distinct, L[k].distinct) && Math.min(L[j].distinct, L[k].distinct) > 2; })) continue; dims.push(k); }
  const own = [...dims]; // the tool's own choice, so that the settings can bring it back
  if (want.dims) { const w = want.dims.filter(k => C[k]); w.forEach(k => codesOf(C[k])); dims.splice(0, dims.length, ...w); }
  // How many different customers, orders or products
  const who = role.flatMap((r, k) => (C[k].kind === 'text' && ['dim', 'free', 'key'].includes(r) && L[k].distinct > 12 && L[k].distinct < 0.9 * t.n && /customer|client|company|order|invoice|(?<!sub-?)product|item|store|shop|sku|patient|student|employee|name|عميل|شركه|طلب|فاتوره|منتج|صنف|متجر|مريض|طالب|موظف|اسم/.test(N[k]) ? [k] : [])).sort((a, b) => L[b].distinct - L[a].distinct)[0];
  if (who !== undefined) add({ id: `kinds${who}`, col: who, how: 'kinds' });
  for (const k of means.slice(0, 2)) if (measures.length < 6) add(make(k, 'mean'));
  for (const k of sums.slice(3)) if (measures.length < 6) add(make(k, 'sum'));
  measures.splice(measures.length > 6 ? 6 : measures.length);
  if (!measures.includes(first)) measures.unshift(first);

  /* Hours, from the date itself or from a column with times */
  let clock = null; const times = role.indexOf('clock');
  if (date >= 0 && C[date].clock) clock = Int8Array.from(C[date].data, v => (Number.isNaN(v) ? -1 : Math.floor((v - Math.floor(v)) * 24 + 1e-6)));
  else if (date >= 0 && times >= 0 && !C[date].size) { const l = C[times].list.map(w => { const m = /^(\d{1,2}):(\d{2})(?::\d{2})?\s*([ap])?/i.exec(w); let h = m ? +m[1] : -1; if (m?.[3]) h = (h % 12) + (/p/i.test(m[3]) ? 12 : 0); return h < 24 ? h : -1; }); clock = Int8Array.from(C[times].codes, x => (x < 0 ? -1 : l[x])); }
  if (clock && new Set(clock).size < 4) clock = null;
  return { measures, date, dates, dims, own, clock, unit, role, sums, means, asks: asks(t, C, L, role, first, date) };
}

/** Things in the data that a person should look at before trusting a total. */
function asks(t, C, L, role, first, date) {
  const out = [];
  if (date >= 0) {
    const d = C[date].data, s = Float64Array.from([...d].filter(v => !Number.isNaN(v))).sort(), q = p => s[Math.floor(p * (s.length - 1))], span = Math.max(366, (q(0.95) - q(0.05)) * 1.5), rows = [];
    if (s.length > 20) for (let i = 0; i < t.n; i++) if (d[i] < q(0.05) - span || d[i] > q(0.95) + span) rows.push(i);
    if (rows.length && rows.length <= 0.02 * t.n + 1) out.push({ k: 'odddate', n: rows.length, at: rows, col: date, show: rows.slice(0, 2).map(i => d[i]) });
    const none = []; for (let i = 0; i < t.n; i++) if (Number.isNaN(d[i])) none.push(i); if (none.length) out.push({ k: 'nodate', n: none.length, at: none, col: date });
  }
  if (first?.how === 'sum') {
    const c = C[first.col], l = L[first.col], neg = [], none = []; let top = -1;
    for (let i = 0; i < t.n; i++) { const v = c.data[i]; if (Number.isNaN(v)) none.push(i); else { if (v < 0) neg.push(i); if (top < 0 || Math.abs(v) > Math.abs(c.data[top])) top = i; } }
    if (neg.length && neg.length < 0.3 * l.k) out.push({ k: 'minus', n: neg.length, at: neg, col: first.col, sum: neg.reduce((s, i) => s + c.data[i], 0) });
    if (l.k >= 40 && l.sum > 0 && Math.abs(c.data[top]) > Math.max(0.1 * l.sum, 20 * Math.abs(l.mean))) out.push({ k: 'giant', n: 1, at: [top], col: first.col, says: c.data[top], share: Math.abs(c.data[top]) / l.sum });
    if (none.length) out.push({ k: 'novalue', n: none.length, at: none, col: first.col });
  }
  C.forEach((c, k) => { if (role[k] !== 'dim' || L[k].k === t.n || L[k].k < 0.8 * t.n) return; const at = []; for (let i = 0; i < t.n; i++) if (c.codes[i] < 0) at.push(i); out.push({ k: 'noname', n: at.length, at, col: k }); });
  return out;
}
