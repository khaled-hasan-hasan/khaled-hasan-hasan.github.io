// Writes a short report from a table, for someone who has data but no report to check.
// Two of its numbers are changed on purpose, so the checker has something to find.
//
//   draft(table)              { text: "- The file has 18,532 rows...", changed: ["9,402", "31%"] }
//   draft(table, "ar")        the same in Arabic

const count = (x) => Math.round(x).toLocaleString("en-US");
const amount = (x) => Math.abs(x) >= 1000 || Number.isInteger(x) ? count(x) : x.toFixed(Math.abs(x) >= 10 ? 1 : 2);
const share = (x) => `${x >= 10 ? Math.round(x) : Number(x.toFixed(1))}%`;
const ID = /(^|[\s_.-])(id|guid|uuid|key|code|number|no|phone|mobile|zip|postal|url|email|link|lat|lng|long|latitude|longitude|serial|index|row)s?$|Id$|ID$|رقم|كود|هاتف|موبايل|بريد/i;
const spaced = (c) => c.replace(/_+/g, " ").replace(/([a-z])([A-Z])/g, "$1 $2").trim();

/** Text columns that sort the rows into groups a person would talk about. */
function groups(t) {
  const out = [];
  t.cols.forEach((col, k) => {
    if (t.kinds[col] !== "text" || ID.test(col)) return;
    const n = new Map(); let full = 0, long = 0;
    for (const v of t.cells[k]) if (v !== null) { full++; if (v.length > 32) long++; n.set(v, (n.get(v) ?? 0) + 1); }
    if (n.size < 2 || n.size > 200 || full < 0.7 * t.n || long > 0.05 * full) return;
    const list = [...n].filter(([v]) => /\p{L}/u.test(v) && !/\d{3,}/.test(v)).sort((a, b) => b[1] - a[1]);
    if (list.length < 2 || list[0][1] < 5 || list[0][1] > 0.97 * t.n) return;
    out.push({ col, k, list, score: Math.abs(Math.log(n.size / 6)) + (list[0][1] > 0.85 * t.n ? 1 : 0) + k / 50 });
  });
  return out.sort((a, b) => a.score - b.score);
}
const MAIN = /sales|revenue|amount|value|total|income|profit|spend|cost|budget|price|units?\b|qty|quantity|مبيعات|إيراد|ايراد|مبلغ|قيمة|إجمالي|اجمالي|كمية|تكلفة|سعر/i;
/** Columns worth adding up, the ones about money or quantity first. */
const amounts = (t) => t.measures.filter((m) => m.addable && !m.label && !m.fraction && m.col.length > 2 && !ID.test(m.col)).sort((a, b) => MAIN.test(b.col) - MAIN.test(a.col)).map((m) => { let s = 0, n = 0; for (const v of m.data) if (!Number.isNaN(v)) { s += v; n++; } return { ...m, sum: s, n }; }).filter((m) => m.n > 0.5 * t.n && Math.abs(m.sum) >= 100).slice(0, 4);

const SAY = {
  en: { rows: (n) => `The file has ${n} rows.`, have: (n, c, v) => `${n} rows have ${c} ${v}.`, part: (p, c, v) => `${p} of the rows have ${c} ${v}.`, sum: (c, x) => `The ${/^total\b/i.test(c) ? "" : "total "}${c} is ${x}.`, avg: (c, x) => `The average ${c} is ${x}.`, sumOf: (c, v, x) => `The ${/^total\b/i.test(c) ? "" : "total "}${c} for ${v} is ${x}.` },
  ar: { rows: (n) => `عدد الصفوف في الملف: ${n}.`, have: (n, c, v) => `عدد الصفوف التي فيها ${c} هو ${v}: ${n}.`, part: (p, c, v) => `نسبة الصفوف التي فيها ${c} هو ${v}: ${p}.`, sum: (c, x) => `إجمالي ${c} هو ${x}.`, avg: (c, x) => `متوسط ${c} هو ${x}.`, sumOf: (c, v, x) => `إجمالي ${c} في ${v} هو ${x}.` },
};
/** The kind of slip people make: two digits change places. Without two different digits, the number is too high. */
function slip(x, whole) {
  if (whole) { const d = [...String(Math.abs(x))]; for (let i = d.length > 3 ? 1 : 0; i + 1 < d.length; i++) if (Math.abs(d[i] - d[i + 1]) > 1 && (i || d[i + 1] !== "0")) { [d[i], d[i + 1]] = [d[i + 1], d[i]]; return Math.sign(x) * Number(d.join("")); } }
  return whole ? Math.round(x * 1.3) + 1 : x * 1.17;
}

export function draft(t, lang = "en") {
  const say = SAY[lang], G = groups(t), M = amounts(t), lines = [], changed = [];
  const put = (f, x, show, wrong) => {
    const whole = show === count || Math.abs(x) >= 1000, y = wrong ? slip(whole ? Math.round(x) : x, whole) : x;
    const s = show(wrong && show === count && y > t.n ? Math.round(x * 0.83) : y);
    if (wrong) changed.push(s);
    lines.push(f(s));
  };
  put(say.rows, t.n, count);
  const [a, b, c] = G;
  if (a) { const [[v, n], [w, m]] = a.list; put((s) => say.have(s, spaced(a.col), v), n, count, true); if (m > 4) put((s) => say.have(s, spaced(a.col), w), m, count); }
  if (M[0]) put((s) => say.sum(spaced(M[0].col), s), M[0].sum, amount);
  if (M[0] && a) { const [v] = a.list[0]; let x = 0; M[0].data.forEach((y, i) => { if (t.cells[a.k][i] === v && !Number.isNaN(y)) x += y; }); if (Math.abs(x) >= 10) put((s) => say.sumOf(spaced(M[0].col), v, s), x, amount, !b); }
  if (b) { const [v, n] = b.list[0]; put((s) => say.part(s, spaced(b.col), v), 100 * n / t.n, share, true); }
  if (c) { const [v, n] = c.list[0]; put((s) => say.have(s, spaced(c.col), v), n, count, false); }
  if (M[1]) put((s) => say.avg(spaced(M[1].col), s), M[1].sum / M[1].n, amount, changed.length < 2);
  if (changed.length < 2 && M[0]) put((s) => say.avg(spaced(M[0].col), s), M[0].sum / M[0].n, amount, true);
  return { text: lines.map((l) => `- ${l}`).join("\n"), changed };
}
