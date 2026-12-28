// Reads single cells the way people write them: "1,234.50", "(1.234,5)", "£12", "١٢٫٥", "5-Mar-24", "مارس 2024".

const MARKS = /[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, EASTERN = /[\u0660-\u0669\u06f0-\u06f9\u066b\u066c]/;
/** Eastern Arabic digits as the usual ones, without invisible direction marks. */
export const latin = s => (EASTERN.test(s) ? s.replace(/[\u0660-\u0669]/g, d => d.charCodeAt(0) - 0x660).replace(/[\u06f0-\u06f9]/g, d => d.charCodeAt(0) - 0x6f0).replace(/\u066b/g, '.').replace(/\u066c/g, ',') : s).replace(MARKS, '');
/** One form for names that people write in several ways. */
const plain = s => latin(s).normalize('NFKC').toLowerCase().replace(/[\u064b-\u065f\u0640]/g, '').replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/\s+/g, ' ').trim();
// Big files repeat the same few words, so each one is worked out once
const known = new Map();
export const same = v => { const s = String(v); let t = known.get(s); if (t === undefined) { if (known.size > 3e5) known.clear(); known.set(s, (t = plain(s))); } return t; };

/* ---- numbers ---- */
const SIGN = '(?:(?:US|CA|AU|HK|NZ|C|A)?\\$|[€£¥₹₺₽₩₪₦฿]|(?:USD|EUR|GBP|EGP|SAR|AED|KWD|QAR|BHD|OMR|JOD|MAD|TND|INR|CAD|AUD|CHF|L\\.?E|SR|Rs)\\.?(?![a-z])|ج\\.?\\s?م\\.?|جنيه(?: مصري)?|ر\\.?\\s?س\\.?|ريال(?: سعودي)?|درهم|د\\.?\\s?إ\\.?|دينار|د\\.?\\s?ك\\.?)';
const MONEY = new RegExp(`^${SIGN}|${SIGN}$`, 'i'), EMPTY = /^(?:|n\/?a|#n\/a|nan|null|none|nil|-+|–|—|\.|\?|x|لا يوجد|غير متاح)$/i, HOLLOW = /^(?:|n\/?a|#n\/a|nan|null|-+|–|—)$/i;
export const blank = v => v === null || v === undefined || (typeof v === 'string' && EMPTY.test(v.trim()));
/** The same for a column of names, where "None" can be a name. */
export const hollow = v => v === null || v === undefined || (typeof v === 'string' && HOLLOW.test(v.trim()));
const FAST = /^-?\d+(?:\.\d+)?$/, DIGIT = /[\d\u0660-\u0669\u06f0-\u06f9]/;
/** A number, or NaN. With `comma` the comma marks the decimals: 1.234,50. `seen` collects the signs it meets. */
export function num(s, comma = false, seen = null) {
  if (typeof s === 'number') return s;
  if (typeof s !== 'string') return NaN;
  if (!comma && FAST.test(s)) return +s;
  if (!DIGIT.test(s)) return NaN;
  let t = latin(s).replace(/[\s\u00a0\u202f\u2009]+/g, ' ').trim(), minus = false, m;
  if (t.length > 40) return NaN;
  if ((m = /^\((.+)\)$/.exec(t))) [t, minus] = [m[1].trim(), true];
  if (/^[-−–]/.test(t)) [t, minus] = [t.slice(1).trim(), !minus]; else if (/^\+/.test(t)) t = t.slice(1).trim();
  if ((m = MONEY.exec(t))) { if (seen) seen[m[0].trim()] = (seen[m[0].trim()] ?? 0) + 1; t = t.replace(MONEY, '').trim(); if (/^[-−–]/.test(t)) [t, minus] = [t.slice(1).trim(), !minus]; }
  if (/[-−–]$/.test(t)) [t, minus] = [t.slice(0, -1).trim(), !minus];
  const percent = /[%٪]$/.test(t);
  if (percent) { t = t.slice(0, -1).trim(); if (seen) seen['%'] = (seen['%'] ?? 0) + 1; }
  if (comma) { if (!/^(?:\d{1,3}(?:[. ]\d{3})+|\d+)(?:,\d+)?$/.test(t)) return NaN; t = t.replace(/[. ]/g, '').replace(',', '.'); }
  else if (/[, ]/.test(t)) { if (!/^\d{1,3}(?:[, ]\d{2,3})*[, ]\d{3}(?:\.\d+)?$/.test(t)) return NaN; t = t.replace(/[, ]/g, ''); }
  if (!/^(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?$/i.test(t)) return NaN;
  const x = percent ? +(+t / 100).toPrecision(15) : +t;
  return minus ? -x : x;
}
/** Do these texts use a comma for the decimals? Above zero when they do, below zero when they use a dot, zero when nothing shows it. */
export function commas(list) {
  let yes = 0, no = 0;
  for (const s of list) { const t = latin(s); if (/\d,\d{1,2}(?:\D|$)/.test(t) || /\d\.\d{3}[.,]\d/.test(t) || /,\d{4,}$/.test(t)) yes++; else if (/\d\.\d{1,2}(?:\D|$)/.test(t) || /\d,\d{3}\.\d/.test(t)) no++; }
  return yes - no;
}

/* ---- months ---- */
const NAMES = [
  ['jan', 'january', 'يناير', 'كانون الثاني', 'جانفي'], ['feb', 'february', 'فبراير', 'شباط', 'فيفري'], ['mar', 'march', 'مارس', 'اذار'], ['apr', 'april', 'ابريل', 'نيسان', 'افريل'],
  ['may', 'مايو', 'ايار', 'ماي'], ['jun', 'june', 'يونيو', 'يونيه', 'حزيران', 'جوان'], ['jul', 'july', 'يوليو', 'يوليه', 'تموز', 'جويليه'], ['aug', 'august', 'اغسطس', 'اب', 'اوت'],
  ['sep', 'sept', 'september', 'سبتمبر', 'ايلول'], ['oct', 'october', 'اكتوبر', 'تشرين الاول'], ['nov', 'november', 'نوفمبر', 'تشرين الثاني'], ['dec', 'december', 'ديسمبر', 'كانون الاول']];
const MONTH = new Map(NAMES.flatMap((l, m) => l.map(n => [n, m])));
export const monthOf = w => MONTH.get(same(w).replace(/\.$/, '')) ?? -1;
const century = y => (y < 100 ? (y < 70 ? 2000 : 1900) + y : y);

/* ---- dates ---- */
const CLOCK = '(?:[T ,]+(\\d{1,2}):(\\d{2})(?::(\\d{2})(?:[.,]\\d+)?)?\\s*([ap]\\.?m\\.?|ص|م|صباح\\S*|مساء\\S*)?\\s*(?:Z|UTC|GMT|[+-]\\d{2}:?\\d{2})?)?$';
const ISO = new RegExp(`^(\\d{4})[-/.](\\d{1,2})[-/.](\\d{1,2})${CLOCK}`, 'i'), NUMERIC = new RegExp(`^(\\d{1,2})[-/.](\\d{1,2})[-/.](\\d{4}|\\d{2})${CLOCK}`, 'i');
const DAY_MONTH = new RegExp(`^(?:[^\\d\\s,،]+[,،]?\\s+)?(\\d{1,2})(?:st|nd|rd|th)?[-/. ]*([^\\d\\s\\-/.,،]{2,}(?: [^\\d\\s\\-/.,،]{2,})?)[-/.,، ]*(\\d{4}|\\d{2})${CLOCK}`, 'i');
const MONTH_DAY = new RegExp(`^(?:[a-z]+,?\\s+)?([a-z]{3,9})\\.?[ -](\\d{1,2})(?:st|nd|rd|th)?,? (\\d{4})${CLOCK}`, 'i'), COMPACT = /^((?:19|20)\d{2})(0[1-9]|1[0-2])(0[1-9]|[12]\d|3[01])$/;
/** The parts of a written date. When only the numbers are known, `a` and `b` still need an order. */
function parts(s) {
  const t = latin(s).replace(/\s+/g, ' ').trim(); let m, clock;
  if (t.length < 6 || t.length > 40 || !/\d/.test(t)) return null;
  const at = c => { if (c[0] === undefined) return 0; let h = +c[0]; const p = c[3] ? same(c[3]) : ''; if (/^(p|م$|مساء)/.test(p) && h < 12) h += 12; if (/^(a|ص)/.test(p) && h === 12) h = 0; return h < 24 && +c[1] < 60 ? (h * 3600 + +c[1] * 60 + +(c[2] ?? 0)) / 86400 : NaN; };
  if ((m = ISO.exec(t))) clock = m.slice(4), m = { y: +m[1], m: +m[2] - 1, d: +m[3] };
  else if ((m = NUMERIC.exec(t))) clock = m.slice(4), m = { y: century(+m[3]), a: +m[1], b: +m[2] };
  else if ((m = COMPACT.exec(t))) clock = [], m = { y: +m[1], m: +m[2] - 1, d: +m[3] };
  else if ((m = DAY_MONTH.exec(t)) && monthOf(m[2]) >= 0) clock = m.slice(4), m = { y: century(+m[3]), m: monthOf(m[2]), d: +m[1] };
  else if ((m = MONTH_DAY.exec(t)) && monthOf(m[1]) >= 0) clock = m.slice(4), m = { y: +m[3], m: monthOf(m[1]), d: +m[2] };
  else return null;
  m.t = at(clock); m.clock = clock[0] !== undefined;
  return m;
}
export const dayOf = (y, m, d) => { const t = new Date(0); t.setUTCFullYear(y, m, d); return t.getUTCMonth() === m && t.getUTCDate() === d ? Math.round(t.getTime() / 864e5) : NaN; };
/**
 * Dates written as text, a whole column at a time, because the order of day and month shows only in some rows.
 * Gives { days, clock, order, sure }. days holds NaN where there is no date.
 */
export function dates(list, monthFirst = false) {
  const seen = new Map(), days = new Float64Array(list.length).fill(NaN); let dmy = 0, mdy = 0, open = 0, clock = false;
  const all = list.map(s => { if (typeof s !== 'string') return null; let p = seen.get(s); if (p === undefined) { seen.set(s, (p = parts(s))); if (p?.a) p.a > 12 ? dmy++ : p.b > 12 ? mdy++ : open++; } return p; });
  const swap = dmy === mdy ? monthFirst : mdy > dmy;
  all.forEach((p, i) => { if (!p) return; const [d, m] = p.a ? (swap ? [p.b, p.a - 1] : [p.a, p.b - 1]) : [p.d, p.m]; days[i] = m < 12 && m >= 0 ? dayOf(p.y, m, d) + p.t : NaN; if (p.clock) clock = true; });
  return { days, clock, order: dmy + mdy + open ? (swap ? 'mdy' : 'dmy') : null, sure: dmy !== mdy };
}

/* ---- periods, as they stand in column names: "Jan-24", "Q1 2024", "2023", "Sales March", "الربع الأول" ---- */
const QUARTER = [['الربع الاول', 0], ['الربع الثاني', 1], ['الربع الثالث', 2], ['الربع الرابع', 3]];
/** { y, m, size, rest } or null. y is null when the text has no year. rest is what else it says. */
export function period(v) {
  if (v && typeof v === 'object') { const t = new Date(v.d * 864e5); return { y: t.getUTCFullYear(), m: t.getUTCMonth(), d: t.getUTCDate(), size: 'month', rest: '' }; }
  if (typeof v === 'number') return Number.isInteger(v) && v >= 1950 && v <= 2100 ? { y: v, m: 0, size: 'year', rest: '' } : null;
  if (typeof v !== 'string' || v.length > 60) return null;
  let t = same(v), y = null, m = -1, size = '', hit;
  if ((hit = /^((?:19|20)\d{2})[-/.](\d{1,2})[-/.](\d{1,2})(?:[t ]0?0:00(?::00)?)?$/.exec(t)) && !Number.isNaN(dayOf(+hit[1], +hit[2] - 1, +hit[3]))) return { y: +hit[1], m: +hit[2] - 1, d: +hit[3], size: 'month', rest: '' };
  for (const [w, k] of QUARTER) if (t.includes(w)) [t, m, size] = [t.replace(w, ' '), k * 3, 'quarter'];
  if (!size && (hit = /(?:^|[^a-z\d])q(?:tr|uarter)?\s*([1-4])(?!\d)|(?:^|\s)([1-4])q(?![a-z])/.exec(t))) { m = ((+(hit[1] ?? hit[2])) - 1) * 3; size = 'quarter'; t = t.replace(hit[0], ' '); }
  if ((hit = /(?:^|[^\d])((?:19|20)\d{2})[-/](0?[1-9]|1[0-2])(?!\d)/.exec(t)) && !size) return { y: +hit[1], m: +hit[2] - 1, size: 'month', rest: tidy(t.replace(hit[0], ' ')) };
  if ((hit = /(?:^|[^\d])(0?[1-9]|1[0-2])[-/]((?:19|20)\d{2})(?!\d)/.exec(t)) && !size) return { y: +hit[2], m: +hit[1] - 1, size: 'month', rest: tidy(t.replace(hit[0], ' ')) };
  if ((hit = /(?:^|[^\d])(?:fy\s*)?((?:19|20)\d{2})(?!\d)/.exec(t))) { y = +hit[1]; t = t.replace(hit[0], ' '); }
  if (!size) {
    const w = t.split(/[^a-z\u0600-\u06ff\d']+/).filter(Boolean);
    for (let i = 0; i < w.length && m < 0; i++) {
      const pair = i + 1 < w.length ? monthOf(`${w[i]} ${w[i + 1]}`) : -1, one = monthOf(w[i].replace(/'?\d{2}$/, ''));
      if (pair >= 0) [m] = [pair, w.splice(i, 2)]; else if (one >= 0) { const tail = /'?(\d{2})$/.exec(w[i]); if (tail && y === null) y = century(+tail[1]); m = one; w.splice(i, 1); if (y === null && /^'?\d{2}$/.test(w[i] ?? '')) y = century(+w.splice(i, 1)[0].replace("'", '')); }
    }
    if (m >= 0) [size, t] = ['month', w.join(' ')];
  } else if (y === null && (hit = /(?:^|[\s\-/'])(\d{2})(?:$|\s)/.exec(t))) { y = century(+hit[1]); t = t.replace(hit[0], ' '); }
  if (!size) { if (y === null) return null; [size, m] = ['year', 0]; }
  return { y, m, size, rest: tidy(t) };
}
const tidy = s => s.replace(/^[\s\-_/.,:()'|]+|[\s\-_/.,:()'|]+$/g, '').replace(/\s+/g, ' ');

/** The name of a column in one form: "UnitPrice", "unit_price" and "Unit price" are the same. */
export const title = n => (typeof n === 'string' ? same(n.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/[._]+/g, ' ')) : '');
/** Names of columns that hold an identifier, even when it is written with digits only. */
export const ID = /(?:^|[\s_#.-])(?:id|ids|no|nr|num|number|code|key|guid|uuid|ref|reference|sku|isbn|barcode|ean|phone|mobile|tel|telephone|fax|zip|zipcode|postal|postcode|account|acct|serial|index|idx|ssn|vin|iata|rank)(?:$|[\s_#.:-])|^(?:invoice|order|bill|receipt|ticket|po|document|doc|voucher|transaction|policy|case|booking|customer|client|employee|product|item|store|branch|supplier|vendor)$|(?:^|\s)(?:رقم|كود|رمز|مسلسل)|هاتف|موبايل|جوال|تليفون|^م$|^#$|^(?:ال)?(?:فاتوره|طلب|عميل|صنف|فرع|مورد)$/;
