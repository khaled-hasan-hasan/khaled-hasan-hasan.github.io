// Turns the cells of a sheet into one clean table, and keeps a list of everything it saw or changed on the way.
//
//   const t = shape(await read(name, bytes), { file: name });
//   t.n, t.cols[k] -> { name, kind: 'number' | 'date' | 'text', data | codes + list, unit }, t.line[i] (row in Excel), t.notes
import { Day } from './read.js';
import { ID, blank, commas, dates, dayOf, hollow, latin, monthOf, num, period, same, title as plain } from './cells.js';

const full = v => v !== null && v !== undefined, letter = c => { let s = ''; for (c++; c > 0; c = Math.floor((c - 1) / 26)) s = String.fromCharCode(65 + ((c - 1) % 26)) + s; return s; };
const TOTAL = /^(?:(?:grand|sub|sub-|overall|net)?\s?totals?|sum|الاجمالي(?: العام| الكلي)?|اجمالي(?: عام| كلي)?|المجموع(?: الكلي| العام)?|مجموع)\s*:?$/, STARTS = /^(?:(?:grand |sub ?-?|overall )?totals?\b|اجمالي|الاجمالي|المجموع|مجموع)|\b(?:sub-?)?totals?\s*:?$/;
/** Does this sheet write 1.234,50? Found once for the whole sheet, because one cell can't tell. */
let decimal = false;
const val = v => { const x = num(v, decimal); return Number.isNaN(x) ? num(v, !decimal) : x; };
const isNumber = v => typeof v === 'number' || (typeof v === 'string' && !Number.isNaN(val(v)));
const isDate = v => v instanceof Day || (typeof v === 'string' && /\d/.test(v) && !Number.isNaN(dates([v]).days[0]));
const isLabel = v => typeof v === 'string' && !blank(v) && !isNumber(v) && !isDate(v);
/** Codes such as C490993, 84707A or INV-1001. */
const CODE = /^(?:[a-z\u0621-\u064a]{1,6}[-_/ ]?\d[\w/-]*|\d[\d/-]*[-_/]?[a-z]{1,3}\d*)$/i;
const LOOSE = /\s\s|[^\S ]|^\s|\s$/;
const text = v => { const s = v instanceof Day ? new Date(v.d * 864e5).toISOString().slice(0, 10) : String(v); return LOOSE.test(s) ? s.replace(/\s+/g, ' ').trim() : s; };

/** A month, quarter or year and nothing else. */
const onlyPeriod = v => { const p = period(v); return p && !p.rest ? p : null; };
/** The row that holds the column names, or -1 when the data starts at once. */
function findHead(rows) {
  let best = -1, top = -Infinity, seen = false; const widest = Math.max(...rows.slice(0, 200).map(r => r.filter(full).length));
  for (let h = 0; h < Math.min(60, rows.length - 1); h++) {
    const r = rows[h], below = rows.slice(h + 1, h + 41), use = [];
    for (const b of below) for (let c = 0; c < b.length; c++) if (full(b[c])) use[c] = (use[c] ?? 0) + 1;
    const cols = [], least = Math.min(3, below.length * 0.1); use.forEach((k, c) => { if (k >= least) cols.push(c); });
    const own = r.reduce((l, v, c) => (full(v) ? [...l, c] : l), []);
    if (!own.length || cols.length < Math.min(2, widest)) continue;
    // A month or a year is a name only above cells that are not months or years themselves, and a lone year only in the first line
    const under = c => below.map(b => b[c]).filter(full), often = (v, f) => v.length > 0 && v.filter(f).length >= 0.5 * v.length, years = own.filter(c => !isLabel(r[c]) && period(r[c])).length, first = !seen; if (own.length > 1) seen = true;
    const isName = c => { const p = period(r[c]); if (p && often(under(c), v => !isNumber(v) && onlyPeriod(v))) return false; return isLabel(r[c]) || (!!p && (years > 1 || first)); };
    const named = cols.filter(c => full(r[c])).length / cols.length, labels = own.filter(isName).length / own.length, unique = new Set(own.map(c => same(text(r[c])))).size / own.length;
    let turns = 0; for (const c of cols) { const v = under(c), k = v.filter(x => isNumber(x) || isDate(x) || onlyPeriod(x)).length; if (k >= 0.6 * v.length && full(r[c]) && isName(c) && !(period(r[c]) && isDate(v[0]))) turns++; }
    const score = named * 3 + labels * 2 + unique + (turns / cols.length) * 2.5 - h * 0.04 + (own.length > 1 ? 0.6 : 0);
    if (score > top) [best, top] = [h, score];
  }
  if (best < 0) return -1;
  // Headings that are repeated further down: take the first
  const line = r => r.map(v => (full(v) ? same(text(v)) : '')).join('|'); best = rows.findIndex(r => line(r) === line(rows[best]));
  // A first row of plain data: its numbers and dates look like the ones below
  const r = rows[best], below = rows.slice(best + 1, best + 41); let data = 0, all = 0;
  for (let c = 0; c < r.length; c++) { const v = below.map(b => b[c]).filter(full); if (!v.length || v.filter(x => isNumber(x) || isDate(x)).length < 0.6 * v.length) continue; all++; if (full(r[c]) && !isLabel(r[c]) && !(isDate(r[c]) && v.filter(isDate).length < 0.5 * v.length) && !(period(r[c]) && v.filter(period).length < 0.5 * v.length)) data++; }
  return all && data >= all * 0.6 ? -1 : best;
}

/** One sheet as { names, body, line, notes }: the table without titles, totals and empty parts. `outline` holds names of columns that a sheet of the same form writes once per group. */
function clean(sheet, outline) {
  const { rows, at } = sheet, notes = [], note = (k, o) => notes.push({ k, ...o });
  if (rows.length < 2) return null;
  const said = []; for (const r of rows) { for (const v of r) if (typeof v === 'string' && /\d[.,]\d/.test(latin(v)) && !(Number.isNaN(num(v)) && Number.isNaN(num(v, true)))) said.push(v); if (said.length > 3000) break; }
  const way = commas(said); decimal = way > 0 || (way === 0 && sheet.sep === ';' && said.length > 2 && said.every(v => /\d\.\d{3}(?!\d)/.test(latin(v))));
  const h = findHead(rows); let start = h + 1, names = [], title = '', lead = '';
  const wide = rows.reduce((w, r) => Math.max(w, r.length), 0), used = Array.from({ length: wide }, () => 0);
  for (let i = Math.max(0, h); i < rows.length; i++) for (let c = 0; c < rows[i].length; c++) if (full(rows[i][c])) used[c]++;
  let cols = used.flatMap((k, c) => (k ? [c] : []));
  // Two tables next to each other: keep the bigger one
  const groups = []; for (const c of cols) if (groups.length && c === groups.at(-1).at(-1) + 1) groups.at(-1).push(c); else groups.push([c]);
  if (groups.length > 1 && h >= 0) {
    const size = g => g.reduce((s, c) => s + used[c], 0), main = groups.reduce((a, b) => (size(b) > size(a) ? b : a)), depth = g => Math.max(...g.map(c => used[c])), seen = new Set(main.map(c => same(text(rows[h][c] ?? ''))));
    const keep = groups.filter(g => g === main || (Math.abs(depth(g) - depth(main)) <= 0.2 * depth(main) && !g.some(c => full(rows[h][c]) && seen.has(same(text(rows[h][c])))) && !isLabel(rows[h + 1]?.[g[0]])));
    if (keep.length < groups.length) { const out = groups.filter(g => !keep.includes(g)); if (out.some(g => size(g) >= 6)) note('beside', { at: letter(out[0][0]) }); cols = keep.flat(); }
  }
  if (h >= 0) {
    names = rows[h].slice();
    // Names on two rows: "2024" over "Jan, Feb, Mar"
    const up = rows[h - 1], over1 = h > 0 ? cols.filter(c => full(up[c])) : [], years = over1.length > 0 && over1.every(c => { const y = period(up[c]), m = period(names[c]); return y?.size === 'year' && !y.rest && m && m.y === null; }), two = h > 0 && at[h - 1] === at[h] - 1 && (over1.length >= 2 || years), own = cols.map(c => (full(names[c]) ? same(text(names[c])) : '')), over = sheet.merged.filter(m => m[0] === at[h - 1] && m[3] > m[1] && m[1] >= cols[0]);
    if (two && (years || over.length > 1 || new Set(own).size < own.length)) {
      const first = cols.find(c => full(up[c]) && cols.some(d => d > c && !full(up[d]))) ?? Infinity; let last = null;
      for (const c of cols) { const cell = over.find(m => c >= m[1] && c <= m[3]); if (full(up[c])) last = up[c]; else if (over.length && !cell) last = null; if (last !== null && c >= Math.min(first, over[0]?.[1] ?? Infinity)) names[c] = full(names[c]) ? `${last instanceof Day ? text(last) : last} ${text(names[c])}` : last; }
    }
    const above = rows.slice(0, h - (two ? 1 : 0)).filter(r => r.some(full));
    if (above.length) { title = text(above.map(r => r.find(full))[0]); lead = above.flatMap(r => r.filter(full).map(text)).join(' | '); note('above', { n: above.length, title }); }
    // A second heading row, such as units
    const next = rows[h + 1], turned = cols.filter(c => { const v = rows.slice(h + 2, h + 30).map(r => r[c]).filter(full); return v.length && v.filter(x => isNumber(x) || isDate(x)).length >= 0.8 * v.length; });
    if (next && turned.length && rows.length > h + 3 && turned.every(c => !full(next[c]) || isLabel(next[c])) && turned.some(c => isLabel(next[c])) && cols.filter(c => full(next[c])).length >= 0.6 * cols.length) { start++; note('units', { row: at[h + 1] }); }
  } else note('nohead', {});
  let body = [], line = [];
  const repeats = [], tail = [], heads = [], head = h >= 0 ? cols.map(c => same(text(rows[h][c] ?? ''))).join('|') : null;
  const numeric = cols.filter(c => { const v = []; for (let i = start; i < rows.length && v.length < 60; i++) if (full(rows[i][c])) v.push(rows[i][c]); return v.length && v.filter(x => isNumber(x) || isDate(x)).length >= 0.7 * v.length; });
  const usual = cols.map(() => new Set()), first = cols[0]; let inner = 0;
  for (let i = start; i < rows.length; i++) { const own = cols.flatMap((c, k) => (full(rows[i][c]) ? [k] : [])); if (own.length < 2) continue; if (own[0] > 0) inner++; for (const k of own) if (isLabel(rows[i][cols[k]])) usual[k].add(same(text(rows[i][cols[k]]))); }
  const alone = (r, own) => own.length === 1 && isLabel(r[own[0]]) && !TOTAL.test(same(text(r[own[0]]))) && !usual[cols.indexOf(own[0])].has(same(text(r[own[0]]))) && !(own[0] !== first && inner > 2);
  // With two columns a lone name can also be a row without its number: headings come first, and never two in a row
  const lastFull = rows.findLastIndex(r => cols.filter(c => full(r[c])).length > 1);
  let pair = cols.length > 2; if (cols.length === 2) { const l = []; for (let i = start; i <= lastFull; i++) { const own = cols.filter(c => full(rows[i][c])); if (own.length) l.push(alone(rows[i], own) && own[0] === first ? 1 : 0); } pair = l[0] === 1 && l.filter(Boolean).length > 1 && !l.some((v, k) => v && l[k + 1]); }
  for (let i = start; i < rows.length; i++) {
    const r = rows[i], own = cols.filter(c => full(r[c]));
    if (!own.length) continue;
    if (head !== null && cols.map(c => same(text(r[c] ?? ''))).join('|') === head) { repeats.push(at[i]); continue; }
    // Another table further down
    if (at[i] - at[i - 1] > 1 && numeric.length > 1 && own.length > 1 && numeric.filter(c => isLabel(r[c])).length >= Math.max(2, 0.6 * numeric.length)) { note('below', { row: at[i] }); break; }
    if (alone(r, own) && (pair || (i > lastFull && at[i] - (line.at(-1) ?? 0) > 1))) { heads.push([body.length, text(r[own[0]]), at[i]]); continue; }
    body.push(cols.map(c => r[c] ?? null)); line.push(at[i]);
  }
  if (repeats.length) note('heads', { n: repeats.length, rows: repeats });
  // Lines with one text: group headings between the rows, or notes at the end
  const inside = heads.filter(([k]) => k < body.length); let section = null;
  if (inside.length > 1 && new Set(inside.map(x => x[0])).size > 1) { section = new Array(body.length).fill(null); inside.forEach(([k, t], j) => section.fill(t, k, inside[j + 1]?.[0] ?? body.length)); note('sections', { n: inside.length, title: inside[0][1] }); }
  else for (const x of inside) tail.push(x);
  for (const x of heads) if (x[0] >= body.length) tail.push(x); if (tail.length) note('loose', { n: tail.length, rows: tail.map(x => x[2]), title: tail[0][1] });
  names = cols.map((c, k) => (h >= 0 && full(names[c]) ? (names[c] instanceof Day || typeof names[c] === 'number' ? names[c] : text(names[c]).slice(0, 80)) : { letter: letter(c) }));
  if (section) { names.unshift({ key: 'section' }); body.forEach((r, i) => r.unshift(section[i])); cols.unshift(-1); }
  // Notes under the table that fill more than one cell
  const num1 = numeric.map(c => cols.indexOf(c)).filter(k => k >= 0), low = [];
  if (num1.length && body.length > 5) while (body.length > 1 && num1.some(k => isLabel(body.at(-1)[k])) && !num1.some(k => full(body.at(-1)[k]) && !isLabel(body.at(-1)[k]))) low.unshift([line.pop(), text(body.pop().find(full))]);
  if (low.length) { const had = notes.find(x => x.k === 'loose'); if (had) { had.rows = had.rows.concat(low.map(x => x[0])); had.n += low.length; } else note('loose', { n: low.length, rows: low.map(x => x[0]), title: low[0][1] }); }
  let sums; [body, line, sums] = totals(body, line, note, names);
  if (!body.length) return null;
  const ends = new Set(line.flatMap((l, i) => (i && sums.some(s => s > line[i - 1] && s < l) ? [i] : []))), gaps = new Set(line.flatMap((l, i) => (i && !ends.has(i) && l - line[i - 1] > 1 + sums.filter(s => s > line[i - 1] && s < l).length ? [i] : [])));
  const shown = k => (ends.size > 1 && [...ends].every(i => full(body[i][k]))) || (gaps.size > 1 && body.every((r, i) => full(r[k]) === (i === 0 || gaps.has(i) || ends.has(i))));
  fillDown(names, body, note, cols.map((c, k) => sheet.merged.some(m => m[1] === c && m[3] === c && m[2] > m[0]) || shown(k) || !!outline?.has(nameKey(names[k]))));
  const kept = new Set(line), mine = l => l.filter(([r, c]) => cols.includes(c) && kept.has(r)), errors = mine(sheet.errors), unsaved = mine(sheet.unsaved);
  if (errors.length) note('error', { n: errors.length, rows: [...new Set(errors.map(e => e[0]))], show: [...new Set(errors.map(e => e[2]))].slice(0, 3) });
  if (unsaved.length) note('unsaved', { n: unsaved.length, rows: [...new Set(unsaved.map(e => e[0]))] });
  return { names, body, line, notes, letters: cols.map(c => (c < 0 ? '' : letter(c))), money: cols.map(c => sheet.money[c]), percent: cols.map(c => sheet.percent[c] ?? 0), excel: sheet.excel, title, lead, comma: decimal, hidden: [sheet.hidden] };
}

/** Leaves out rows that add up the rows above them. */
function totals(body, line, note, names) {
  const wide = body[0]?.length ?? 0, x = body.map(r => r.map(v => (isNumber(v) ? val(v) : NaN))), run = new Float64Array(wide), all = new Float64Array(wide), out = [], subs = new Float64Array(wide); let since = 0;
  const close = (a, b) => Math.abs(a - b) <= Math.max(0.011, Math.abs(b) * 1e-6);
  // A total that is close to the sum of its rows but not equal to it
  const check = (r, i, nums, sure) => { if (sure || all.some((v, c) => nums.includes(c) && x.slice(0, i).some(y => !Number.isNaN(y[c])))) for (const c of nums) { const sums = [run[c], all[c], ...(out.length > 1 ? [subs[c]] : [])], near = sums.reduce((a, b) => (Math.abs(b - x[i][c]) < Math.abs(a - x[i][c]) ? b : a)), d = Math.abs(near - x[i][c]), whole = x.slice(0, i + 1).every(y => Number.isNaN(y[c]) || Number.isInteger(y[c])); if ((sure || i > 2) && !close(x[i][c], near) && (sure || d <= 0.1 * Math.abs(near)) && (whole || (d > 1 && d > 0.001 * Math.abs(near)))) wrong.push({ row: line[i], col: names[c], says: x[i][c], sum: +near.toFixed(6) }); } }, wrong = [];
  let group = new Set(); // the names since the last total
  const about = t => { const w = t.replace(/^(?:(?:grand |sub ?-?|overall )?totals?|اجمالي|الاجمالي|المجموع|مجموع)(?: of| for)?\s*:?\s*|\s*[-:]?\s*\b(?:sub-?)?totals?\s*:?$/g, ''); return w !== t && group.has(w); };
  const keep = body.filter((r, i) => {
    const labels = r.filter(v => typeof v === 'string' && Number.isNaN(val(v)) && !blank(v)).map(same), names1 = labels.some(about), nums = x[i].flatMap((v, c) => (Number.isNaN(v) || v === 0 ? [] : [c]));
    const adds = since > 1 || out.length || names1 ? nums.filter(c => close(x[i][c], run[c]) || close(x[i][c], all[c]) || (out.length > 1 && close(x[i][c], subs[c]))).length : 0;
    const says = labels.some(t => TOTAL.test(t)), begins = labels.some(t => STARTS.test(t)), last = i >= body.length - 2;
    if ((says && r.some(isNumber) && (adds || labels.length === 1)) || (names1 && r.some(isNumber)) || (begins && adds) || (!labels.length && last && adds && adds >= nums.length * 0.5 && since > 2 && r.filter(full).length < wide)) { out.push(line[i]); check(r, i, nums, names1); group = new Set(); for (const c of nums) subs[c] += x[i][c]; run.fill(0); since = 0; return false; }
    for (let c = 0; c < wide; c++) if (!Number.isNaN(x[i][c])) { run[c] += x[i][c]; all[c] += x[i][c]; }
    for (const t of labels) group.add(t); since++; return true;
  });
  if (out.length) { const gone = new Set(out); line = line.filter(r => !gone.has(r)); note('totals', { n: out.length, rows: out }); }
  for (const w of wrong) note('badtotal', w);
  return [keep, line, out];
}

/** A group name written once, above empty cells: write it on every row. Only from the first name inwards, as in an outline. */
function fillDown(names, body, note, known) {
  if (body.length < 4) return;
  let before = null; // which rows had a name of their own in the column before
  for (let c = 0; c < Math.min(5, names.length - 1); c++) {
    const v = body.map(r => r[c]), have = v.filter(full);
    if (before === null && have.length && have.every((x, i) => isNumber(x) && (!i || val(x) === val(have[i - 1]) + 1 || val(x) === 1))) continue; // a running number
    if (!full(v[0]) || !have.every(x => isLabel(x) || (typeof x === 'string' && x.length > 0 && Number.isNaN(val(x))))) break;
    const other = new Set(have.map(same)).size >= 0.7 * have.length && !have.some(t => t.length > 60), sure = known[c] && have.length < v.length;
    if (have.length < 2 || have.length === v.length || (!sure && (have.length > 0.7 * v.length || !other)) || (before && before.some((k, i) => k && !full(v[i])))) break;
    before = v.map(full); let last = null, n = 0; for (const r of body) { if (full(r[c])) last = r[c]; else { r[c] = last; n++; } }
    note('filled', { n, col: names[c] });
  }
}

/** What a sheet of months is about, when only its title or its name says so. */
const SUBJECT = /\b(?:net sales|sales|revenue|units|quantity|costs?|expenses|profit|visits|orders|budget|production|output|attendance|hours|stock|inventory)\b|المبيعات|مبيعات|الإيرادات|إيرادات|المصروفات|مصروفات|التكاليف|تكاليف|الأرباح|أرباح|الزيارات|زيارات|الطلبات|طلبات|الإنتاج|إنتاج|الحضور|المخزون|مخزون/i;

/** Months, quarters or years that stand next to each other become rows. */
function long(t, hint, monthFirst) {
  // Whole dates as text in the headings share one order of day and month
  const date = dates(t.names.map(n => (typeof n === 'string' ? n : null)), monthFirst), whole = date.days.filter(d => !Number.isNaN(d)).length > 2;
  const p = t.names.map((n, c) => (n && typeof n === 'object' && !(n instanceof Day) ? null : whole && !Number.isNaN(date.days[c]) ? period(new Day(date.days[c])) : period(n)));
  const good = p.map((x, c) => { if (!x || TOTAL.test(x.rest) || STARTS.test(x.rest)) return false; let k = 0, a = 0; for (const r of t.body) { if (!full(r[c])) continue; a++; if (isNumber(r[c]) || blank(r[c])) k++; } return a > 0 ? k >= 0.9 * a : true; });
  const sizes = {}; p.forEach((x, c) => { if (good[c]) sizes[x.size] = (sizes[x.size] ?? 0) + 1; });
  const size = ['month', 'quarter', 'year'].find(s => (sizes[s] ?? 0) >= 3) ?? (sizes.year === 2 && t.names.length <= 6 ? 'year' : null);
  if (!size) return t;
  const cols = p.flatMap((x, c) => (good[c] && x.size === size ? [c] : [])), days = size === 'month' && cols.every(c => p[c].d !== undefined) && new Set(cols.map(c => `${p[c].y}-${p[c].m}`)).size < cols.length;
  if (cols.length < 3 && !(size === 'year')) return t;
  const year = p.some((x, c) => cols.includes(c) && x.y !== null), told = year ? null : +(/(?:^|\D)((?:19|20)\d{2})(?!\d)/.exec(latin(`${t.lead ?? ''} | ${hint}`).replace(/\d{1,2}[-/.]\d{1,2}[-/.]\d{2,4}|\d{4}[-/.]\d{1,2}[-/.]\d{1,2}|(?<!\d)\d{1,2} [^\d\s|]+ \d{4}/g, ' '))?.[1] ?? 0) || null;
  const rests = [...new Set(cols.map(c => p[c].rest))], rest = t.names.flatMap((_, c) => (cols.includes(c) ? [] : [c])), notes = t.notes;
  // Columns that only add up the months would count twice
  const adds = [], other = [];
  for (const c of rest) {
    const v = t.body.map(r => r[c]).filter(full); if (!v.length || v.filter(isNumber).length < 0.9 * v.length) continue;
    const n = t.names[c], says = typeof n === 'string' && (TOTAL.test(same(n)) || STARTS.test(same(n)) || TOTAL.test(period(n)?.rest ?? '')), hits = t.body.filter(r => isNumber(r[c]) && Math.abs(cols.reduce((s, k) => s + (isNumber(r[k]) ? val(r[k]) : 0), 0) - val(r[c])) <= Math.max(0.011, Math.abs(val(r[c])) * 1e-6)).length;
    if (says || hits >= 0.9 * v.length) adds.push(c); else if (!v.every(x => Number.isInteger(val(x))) || new Set(v).size < 0.9 * v.length) other.push(c);
  }
  const keep = rest.filter(c => !adds.includes(c) && !other.includes(c)), body = [], line = []; let lastYear = null, before = -1; const when = new Map();
  for (const c of cols) { let y = p[c].y ?? told; if (y === null && lastYear !== null) y = lastYear; if (p[c].y === null && told === null && before > p[c].m && rests.length === 1) y = (lastYear ?? 2000) + 1; if (y !== null) lastYear = y; before = p[c].m; when.set(c, dayOf(y ?? 2000, p[c].m, days ? p[c].d : 1)); }
  const steps = [...new Set(cols.map(c => when.get(c)))];
  t.body.forEach((r, i) => { for (const w of steps) { const v = rests.map(x => { const c = cols.find(k => when.get(k) === w && p[k].rest === x); return c === undefined ? null : r[c]; }); if (!v.some(x => full(x) && !blank(x))) continue; body.push([...keep.map(c => r[c]), new Day(w), ...v]); line.push(t.line[i]); } });
  if (!body.length) return t;
  notes.push({ k: 'wide', n: cols.length, size: days ? 'day' : size }); if (adds.length) notes.push({ k: 'sumcol', n: adds.length, cols: adds.map(c => t.names[c]) }); if (other.length) notes.push({ k: 'unused', cols: other.map(c => t.names[c]) });
  if (!year && !told) notes.push({ k: 'noyear' });
  const short = SUBJECT.exec(`${t.title} ${hint}`)?.[0] ?? '', label = x => (x ? x.replace(/^./, a => a.toUpperCase()) : { key: 'value', title: short });
  if (whole && date.order) t = { ...t, order: { as: date.order, sure: date.sure, show: text(t.names[cols[0]]) } };
  return { ...t, names: [...keep.map(c => t.names[c]), { key: days ? 'day' : size }, ...rests.map(label)], body, line, notes, size: days ? 'day' : size, noYear: !year && !told, letters: [...keep.map(c => t.letters[c]), '', ...rests.map(() => '')], money: [...keep.map(c => t.money[c]), undefined, ...rests.map(x => t.money[cols.find(c => p[c].rest === x)])], percent: [...keep.map(c => t.percent[c]), 0, ...rests.map(x => t.percent[cols.find(c => p[c].rest === x)] * steps.length)] };
}

/** A profit and loss sheet has its measures in the rows. Revenue, cost and profit must not be added up, so each gets its own column. */
const KINDS = [/revenue|sales|turnover|income|ايراد|مبيعات|دخل/, /cost|cogs|expense|spend|تكلف|تكاليف|مصروف|مصاريف/, /profit|margin|ebit|\bnet\b|gross|\bloss|balance|ربح|ارباح|هامش|صافي|خساره|رصيد/, /units|quantity|\bqty\b|orders|customers|visits|sessions|headcount|كميه|عدد|طلبات|زيارات/, /rate|%|٪|average|\bavg\b|\bper\b|ratio|price|نسبه|معدل|متوسط|سعر/, /budget|target|plan\b|forecast|ميزاني|مستهدف|مخطط|موازن/, /actual|فعلي/];
function pivot(t) {
  const v = t.names.length - 1, w = v - 1; if (t.names[v]?.key !== 'value' || w < 1) return t;
  const c = t.names.findIndex((_, k) => { if (k >= w) return false; const l = [...new Set(t.body.map(r => (full(r[k]) ? same(text(r[k])) : '')))]; if (l.length < 2 || l.length > 60) return false; const hit = l.map(x => KINDS.findIndex(e => e.test(x))); return new Set(hit.filter(x => x >= 0)).size > 1 && hit.filter(x => x >= 0).length >= 0.5 * l.length; });
  if (c < 0) return t;
  const labels = [], at = new Map(), rest = t.names.flatMap((_, k) => (k === c || k >= w ? [] : [k])), rows = new Map(), line = [];
  for (const r of t.body) { const l = full(r[c]) ? same(text(r[c])) : ''; if (!at.has(l)) { at.set(l, labels.length); labels.push(full(r[c]) ? text(r[c]) : { key: 'value' }); } }
  let twice = false;
  t.body.forEach((r, i) => { const key = [...rest.map(k => (full(r[k]) ? text(r[k]) : '')), r[w].d].join('|'), k = rest.length + 1 + at.get(full(r[c]) ? same(text(r[c])) : ''); let o = rows.get(key); if (!o) { rows.set(key, (o = [...rest.map(x => r[x]), r[w], ...labels.map(() => null)])); line.push(t.line[i]); } if (full(o[k])) twice = true; o[k] = r[v]; });
  if (twice) return t;
  t.notes.push({ k: 'measures', n: labels.length, show: labels.slice(0, 4) });
  const all = [...rest, w];
  return { ...t, names: [...all.map(k => t.names[k]), ...labels], body: [...rows.values()], line, letters: [...all.map(k => t.letters[k]), ...labels.map(() => '')], money: [...all.map(k => t.money[k]), ...labels.map(() => t.money[v])], percent: [...all.map(k => t.percent[k]), ...labels.map(() => 0)] };
}

/* ---------------------------------------------------------------- columns */

function column(name, cells, t, k, { monthFirst }) {
  const n = cells.length, c = { name, letter: t.letters[k] }, notes = []; let numbers = 0, days = 0, texts = 0, empty = 0;
  for (const v of cells) if (!full(v)) empty++; else if (typeof v === 'number') numbers++; else if (v instanceof Day) days++; else if (blank(v)) empty++; else texts++;
  const have = n - empty, hold = i => cells[i] === null || cells[i] === undefined || blank(cells[i]);
  if (!have) return { ...c, kind: 'empty', filled: 0, notes };
  c.filled = have;
  const words = []; if (texts) for (let i = 0; i < n; i++) if (typeof cells[i] === 'string' && !hold(i)) words.push(i);
  const title = typeof name === 'string' ? same(name) : '';
  if (texts) {
    const sample = words.length > 400 ? words.filter((_, j) => j % Math.ceil(words.length / 400) === 0) : words, way = commas(sample.map(i => cells[i])), comma = way ? way > 0 : !!t.comma, zero = sample.filter(i => /^0\d+$/.test(latin(cells[i]).trim())).length;
    const asNumber = sample.filter(i => !Number.isNaN(num(cells[i], comma))).length / sample.length, code = zero > 0.05 * sample.length;
    const stamp = /date|day|تاريخ|يوم/.test(title) && sample.every(i => /^(19|20)\d{6}$/.test(cells[i].trim()));
    if (!code && !stamp && !days && (numbers + asNumber * texts) >= 0.85 * have && (numbers || asNumber >= 0.85)) {
      const seen = {}, x = new Float64Array(n).fill(NaN), wrong = [], typed = [];
      for (let i = 0; i < n; i++) { if (typeof cells[i] === 'number') x[i] = cells[i]; else if (!hold(i)) { const v = num(cells[i], comma, seen); if (Number.isNaN(v)) wrong.push(i); else { x[i] = v; typed.push(i); } } }
      // Order numbers with a few letters among them are names, not amounts
      const codes = wrong.filter(i => CODE.test(text(cells[i]))).length, names = wrong.length && x.every(v => Number.isNaN(v) || Number.isInteger(v)) && (ID.test(plain(name)) || (codes >= 0.6 * wrong.length && new Set(wrong.map(i => cells[i])).size > 2));
      if (names) return { ...group({ ...c, filled: have }, cells.map((v, i) => (hold(i) ? null : text(v))), notes), notes };
      if (t.excel && typed.length && numbers) notes.push({ k: 'textnum', n: typed.length, at: typed, sum: typed.reduce((s, i) => s + x[i], 0) });
      if (wrong.length) notes.push({ k: 'unread', n: wrong.length, at: wrong, show: [...new Set(wrong.map(i => text(cells[i])))].slice(0, 3) });
      return number(c, x, { ...seen }, t, k, notes, title);
    }
    if (days + texts >= 0.85 * have) {
      const r = dates(cells.map(v => (typeof v === 'string' ? v : null)), monthFirst); let good = 0; for (const i of words) if (!Number.isNaN(r.days[i])) good++;
      if (days + good >= 0.85 * have) {
        const d = Float64Array.from(cells, (v, i) => (v instanceof Day ? v.d : r.days[i])), wrong = words.filter(i => Number.isNaN(d[i]));
        if (wrong.length) notes.push({ k: 'baddate', n: wrong.length, at: wrong, show: [...new Set(wrong.map(i => text(cells[i])))].slice(0, 3) });
        if (good) c.written = true; // Excel can't compare a date that is text
        if (t.excel && days && good) notes.push({ k: 'textdate', n: good, at: words.filter(i => !Number.isNaN(d[i])) });
        if (r.order) c.order = { as: r.order, sure: r.sure, show: text(cells[words.find(i => /^\D*\d{1,2}[-/.]\d{1,2}[-/.]/.test(latin(cells[i])))] ?? '') };
        return { ...c, kind: 'date', data: d, clock: r.clock || d.some(x => !Number.isNaN(x) && Math.abs(x % 1) > 1e-6), notes };
      }
    }
    // "Jan 2024", "Q1 2024" or "FY2024" on every row
    if (texts === have) {
      const seen = new Map(), k = { month: 0, quarter: 0, year: 0 }; for (const i of words) { let q = seen.get(cells[i]); if (q === undefined) { q = period(cells[i]); if (q && (q.y === null || q.rest)) q = null; seen.set(cells[i], q); } if (q) k[q.size]++; }
      const size = Object.keys(k).find(s => k[s] >= 0.85 * have && k[s] === k.month + k.quarter + k.year);
      if (size) { const d = Float64Array.from(cells, v => { const q = seen.get(v); return q ? dayOf(q.y, q.m, 1) : NaN; }), wrong = words.filter(i => Number.isNaN(d[i])); if (wrong.length) notes.push({ k: 'baddate', n: wrong.length, at: wrong, show: [...new Set(wrong.map(i => text(cells[i])))].slice(0, 3) }); return { ...c, kind: 'date', size, data: d, clock: false, notes }; }
    }
  } else if (days >= 0.85 * have) {
    const d = Float64Array.from(cells, v => (v instanceof Day ? v.d : NaN)), wrong = cells.flatMap((v, i) => (typeof v === 'number' ? [i] : []));
    if (wrong.length) notes.push({ k: 'baddate', n: wrong.length, at: wrong, show: [...new Set(wrong.map(i => text(cells[i])))].slice(0, 3) });
    return { ...c, kind: 'date', data: d, clock: d.some(x => !Number.isNaN(x) && Math.abs(x % 1) > 1e-6), notes };
  } else if (numbers === have) return number(c, Float64Array.from(cells, v => (typeof v === 'number' ? v : NaN)), {}, t, k, notes, title);
  if (cells.some(v => typeof v === 'string' && hollow(v))) c.untidy = true;
  return { ...group({ ...c, filled: cells.reduce((k, v) => k + !hollow(v), 0) }, cells.map(v => (hollow(v) ? null : String(v instanceof Day ? text(v) : v))), notes), notes };
}

function number(c, x, signs, t, k, notes, title) {
  const have = x.filter(v => !Number.isNaN(v)), whole = have.every(v => Number.isInteger(v)); let lo = Infinity, hi = -Infinity; for (const v of have) { if (v < lo) lo = v; if (v > hi) hi = v; }
  // 202403 or 20240305 are months and days
  if (whole && /date|day|month|period|تاريخ|يوم|شهر|فتره/.test(title)) {
    const cut = lo >= 19000101 && hi <= 21001231 ? 8 : lo >= 190001 && hi <= 210012 ? 6 : 0, d = cut && Float64Array.from(x, v => (Number.isNaN(v) ? NaN : cut === 8 ? dayOf(Math.floor(v / 1e4), Math.floor(v / 100) % 100 - 1, v % 100) : dayOf(Math.floor(v / 100), v % 100 - 1, 1)));
    if (d && d.filter(v => !Number.isNaN(v)).length >= 0.98 * have.length) return { ...c, kind: 'date', data: d, clock: false, size: cut === 6 ? 'month' : undefined, notes };
  }
  if (whole && lo >= 1900 && hi <= 2100 && (/year|\byr\b|سنه|عام/.test(title) || title === 'fy')) return { ...c, kind: 'date', size: 'year', data: Float64Array.from(x, v => (Number.isNaN(v) ? NaN : dayOf(v, 0, 1))), clock: false, notes };
  const sign = Object.entries(signs).filter(([s]) => s !== '%').sort((a, b) => b[1] - a[1])[0]?.[0], percent = t.percent[k] >= 0.5 * have.length || (signs['%'] ?? 0) >= 0.5 * have.length;
  const said = /\(([^)]*)\)/.exec(typeof c.name === 'string' ? c.name : '')?.[1] ?? '', named = /[$€£¥₹]/.exec(typeof c.name === 'string' ? c.name : '')?.[0] ?? (/^(usd|eur|gbp|egp|sar|aed|kwd|qar|جنيه|ريال|درهم|دينار|دولار|يورو|ج\.م|ر\.س)$/i.test(said.trim()) ? said.trim() : /(?:^|[\s_])(USD|EUR|GBP|EGP|SAR|AED|KWD|QAR|BHD|OMR|JOD)(?:$|[\s_])/.exec(typeof c.name === 'string' ? c.name : '')?.[1]);
  return { ...c, kind: 'number', data: x, whole, lo, hi, unit: percent ? '%' : t.money[k] ?? sign ?? named ?? '', points: !percent && /(?:^|[^\d\s])\s*[%٪]|percent|\bpct\b/.test(title) && hi > 1.5, notes };
}

/** Text as numbers with a list. Spellings that differ only in capitals or spaces become one name. A dot marks a space that can't be seen. */
function group(c, words, notes) {
  const at = new Map(), list = [], forms = [], codes = new Int32Array(words.length), counts = [];
  words.forEach((w, i) => { if (w === null) return void (codes[i] = -1); let k = at.get(w); if (k === undefined) { at.set(w, (k = list.length)); list.push(w); counts.push(0); } codes[i] = k; counts[k]++; });
  // Excel compares the cells as they are, spaces and all
  if (list.some(w => text(w) !== w)) c.untidy = true;
  const by = new Map(), to = new Int32Array(list.length); let changed = false;
  if (list.length <= 60000) list.forEach((w, k) => { const s = same(w), o = by.get(s); if (o === undefined) by.set(s, [k]); else { o.push(k); changed = true; } });
  if (!changed) return { ...c, kind: 'text', codes, list: list.map(text), months: list.length > 1 && list.length <= 12 && list.every(w => monthOf(w) >= 0) };
  const names = [], seen = [], rows = []; for (const l of by.values()) { const top = l.reduce((a, b) => (counts[b] > counts[a] ? b : a)); if (l.length > 1) forms.push(l.map(k => list[k].replace(/^\s+|\s+$|\s{2,}/g, s => '·'.repeat(s.length)))); for (const k of l) { to[k] = names.length; if (k !== top) seen[k] = 1; } names.push(text(list[top])); }
  for (let i = 0; i < codes.length; i++) if (codes[i] >= 0) { if (seen[codes[i]]) rows.push(i); codes[i] = to[codes[i]]; }
  notes.push({ k: 'spell', n: forms.length, at: rows, show: forms.slice(0, 3) });
  return { ...c, kind: 'text', codes, list: names, months: names.length > 1 && names.length <= 12 && names.every(w => monthOf(w) >= 0) };
}

/* ---------------------------------------------------------------- the whole file */

const nameKey = n => (typeof n === 'string' ? same(n) : n instanceof Day ? text(n) : typeof n === 'number' ? String(n) : n.key ? `@${n.key}` : `#${n.letter}`);
/** Everything in the file, or the sheet number `pick`. Sheets with the same columns are put together. */
export function shape(sheets, { pick, file = '', monthFirst = false } = {}) {
  const alike = (a, b) => { let k = 0; for (const x of a) if (b.has(x)) k++; return k / Math.max(a.size, b.size) >= 0.8 && k >= 2; }, keysOf = t => new Set(t.names.map(nameKey));
  const raw = sheets.map(s => clean(s)), forms = raw.map(t => t && keysOf(t)), filled = raw.map(t => new Set(t?.notes.filter(x => x.k === 'filled').map(x => nameKey(x.col))));
  const parts = sheets.map((s, i) => {
    let t = raw[i]; if (!t) return t;
    // Names written once in one sheet are written once in the others of the same form too
    const outline = new Set(raw.flatMap((o, j) => (o && j !== i && filled[j].size && alike(forms[i], forms[j]) ? [...filled[j]] : [])));
    if (t.names.some((n, k) => outline.has(nameKey(n)) && !filled[i].has(nameKey(n)) && t.body.some(r => !full(r[k])))) t = clean(s, outline);
    return { ...pivot(long(t, `${s.name} ${file}`, monthFirst)), i, sheet: s.name };
  });
  const usable = parts.filter(Boolean); if (!usable.length) throw new Error(sheets.some(s => s.unsaved.length > 3) ? 'unsaved' : 'empty');
  const keys = usable.map(keysOf), size = t => t.body.length * t.names.length;
  const sets = []; usable.forEach((t, i) => { const g = sets.find(l => alike(keys[l[0]], keys[i])); g ? g.push(i) : sets.push([i]); });
  const chosen = pick === undefined ? sets.reduce((a, b) => (b.reduce((s, i) => s + size(usable[i]), 0) > a.reduce((s, i) => s + size(usable[i]), 0) ? b : a)) : [usable.findIndex(t => t.i === pick)];
  if (chosen[0] < 0) throw new Error('empty');
  const list = chosen.map(i => usable[i]), main = list.reduce((a, b) => (size(b) > size(a) ? b : a)), t = join(list, main);
  return table(t, { monthFirst, sheets: parts.map((p, i) => ({ i, name: sheets[i].name, rows: p?.body.length ?? 0 })).filter(s => s.rows), from: list.map(x => x.i) });
}

function join(list, main) {
  if (list.length === 1) return { ...main, leaf: null, leaves: [main.sheet] };
  const keys = main.names.map(nameKey), body = [], line = [], leaf = [], notes = list.flatMap((t, s) => t.notes.map(x => ({ ...x, sheet: t.sheet, leaf: s })));
  list.forEach((t, s) => { const at = keys.map(k => t.names.findIndex(n => nameKey(n) === k)); t.body.forEach((r, i) => { body.push(at.map(c => (c < 0 ? null : r[c]))); line.push(t.line[i]); leaf.push(s); }); });
  notes.unshift({ k: 'sheets', n: list.length, show: list.map(t => t.sheet) });
  const p = list.map(t => period(t.sheet)), dated = p.every(x => x && !x.rest) && new Set(p.map(x => `${x.y}-${x.m}`)).size === p.length && !main.names.some((n, c) => n?.key || body.slice(0, 50).filter(r => isDate(r[c])).length > 25);
  const extra = dated ? { key: p[0].size } : { key: 'sheet' }, cell = s => (dated ? new Day(dayOf(p[s].y ?? 2000, p[s].m, 1)) : list[s].sheet);
  return { ...main, names: [extra, ...main.names], body: body.map((r, i) => [cell(leaf[i]), ...r]), line, leaf, leaves: list.map(t => t.sheet), hidden: list.map(t => t.hidden[0]), notes, letters: ['', ...main.letters], money: [undefined, ...main.money], percent: [0, ...main.percent], ...(dated ? { size: p[0].size, noYear: p.every(x => x.y === null) } : {}) };
}

function table(t, o) {
  const n = t.body.length, seen = new Map(), notes = t.notes.slice(), names = t.names.map(x => (x instanceof Day ? text(x) : typeof x === 'number' ? String(x) : x));
  let cols = names.map((name, k) => { if (typeof name === 'string') { const s = same(name), c = seen.get(s) ?? 0; seen.set(s, c + 1); if (c) name = `${name} ${c + 1}`; } const c = column(name, t.body.map(r => r[k]), t, k, o); for (const x of c.notes) notes.push({ ...x, col: k }); delete c.notes; if (name?.key && t.size && c.kind === 'date') { c.size = t.size; c.noYear = !!t.noYear; if (t.order) c.order = t.order; } return c; });
  const lost = cols.filter(c => c.kind === 'empty'); if (lost.length) notes.push({ k: 'hollow', n: lost.length, cols: lost.map(c => c.name) });
  // A year and a month in two columns make one date
  const y = cols.findIndex(c => c.kind === 'date' && c.size === 'year'), m = cols.findIndex(c => c.months || (c.kind === 'number' && c.whole && c.lo >= 1 && c.hi <= 12 && typeof c.name === 'string' && /month|شهر/.test(same(c.name))));
  if (y >= 0 && m >= 0 && !cols.some(c => c.kind === 'date' && c.size !== 'year')) {
    const month = cols[m].months ? cols[m].list.map(monthOf) : null, year = cols[y], d = cols.findIndex(c => c.kind === 'number' && c.whole && c.lo >= 1 && c.hi <= 31 && typeof c.name === 'string' && /^(?:day|day of month|dom|dayofmonth|اليوم|يوم)$/.test(same(c.name)));
    const data = Float64Array.from(year.data, (v, i) => { const k = month ? month[cols[m].codes[i]] : cols[m].data[i] - 1, q = d < 0 ? 1 : cols[d].data[i]; return Number.isNaN(v) || k === undefined || Number.isNaN(k) || Number.isNaN(q) ? NaN : dayOf(new Date(v * 864e5).getUTCFullYear(), k, q); });
    cols.push({ name: { key: d < 0 ? 'month' : 'day' }, letter: '', kind: 'date', size: d < 0 ? 'month' : undefined, data, clock: false, filled: data.filter(d => !Number.isNaN(d)).length }); notes.push({ k: 'yearmonth', cols: [cols[y].name, cols[m].name, ...(d < 0 ? [] : [cols[d].name])] });
  }
  const out = { n, cols, line: Int32Array.from(t.line), leaf: t.leaf && Uint16Array.from(t.leaf), leaves: t.leaves, notes, sheets: o.sheets, from: o.from, excel: t.excel };
  const again = repeats(out, t); if (again.length) notes.push({ k: 'repeat', n: again.length, at: again });
  const hidden = t.hidden.map(l => new Set(l)), at = []; if (hidden.some(s => s.size)) t.line.forEach((l, i) => { if (hidden[t.leaf ? t.leaf[i] : 0].has(l)) at.push(i); });
  if (at.length && at.length < n) notes.push({ k: 'hidden', n: new Set(at.map(i => `${t.leaf?.[i]}|${t.line[i]}`)).size, at });
  return out;
}

/** Rows that say exactly what an earlier row says. */
function repeats(t, raw) {
  const cols = t.cols.filter(c => c.kind !== 'empty' && c.name?.key !== 'sheet'); if (cols.length < 3 || t.n < 3) return [];
  if (cols.some(c => c.kind === 'text' && c.list.length === t.n)) return [];
  const seen = new Set(), out = [];
  raw.body.forEach((r, i) => { let k = ''; for (const v of r) k += v === null || v === undefined ? '|' : typeof v === 'string' ? `|"${v}` : v instanceof Day ? `|d${v.d}` : `|${v}`; if (seen.has(k)) out.push(i); else seen.add(k); });
  return out.length <= 0.5 * t.n ? out : [];
}
