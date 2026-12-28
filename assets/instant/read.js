// Opens Excel and CSV files in the browser, without a library and without sending them anywhere.
//
//   const sheets = await read('sales.xlsx', arrayBuffer);
//   sheets[0]  ->  { name, rows, at, money, percent, merged, errors, hidden, unsaved, excel }
//
// rows holds every filled row as an array: a number, a text, a Day or null. at holds the row numbers Excel shows.

/** A date cell: days since 1970, with the time as a fraction. */
export class Day {
  constructor(d) { this.d = d; }
}

export async function read(name, buffer) {
  const b = new Uint8Array(buffer);
  if (b[0] === 0x50 && b[1] === 0x4b) return excel(buffer);
  if (b[0] === 0xd0 && b[1] === 0xcf) throw new Error(holds(b, 'EncryptedPackage') ? 'locked' : 'old');
  if (b[0] === 0x25 && b[1] === 0x50 && b[2] === 0x44) throw new Error('pdf');
  const text = decode(b);
  // A web page with the name of an Excel file, as some systems export it
  if (/^\s*<(?:!doctype|\?xml|html|head|meta|style|table|div)/i.test(text)) throw new Error('web');
  if (/^\s*[[{]/.test(text) && isJson(text)) throw new Error('unknown');
  const sheet = csv(text);
  if (sheet.rows.some(r => r.some(v => v && v.includes('\0')))) throw new Error('unknown');
  return [{ ...sheet, name: name.replace(/\.[^.]*$/, '') }];
}

const isJson = s => { try { return typeof JSON.parse(s) === 'object'; } catch { return false; } };
/** Does the file hold this word in the two-byte letters that Office uses for the names of its parts? */
function holds(b, word) {
  for (let i = b.indexOf(word.charCodeAt(0)); i >= 0; i = b.indexOf(word.charCodeAt(0), i + 1)) { let k = 1; while (k < word.length && b[i + 2 * k] === word.charCodeAt(k) && b[i + 2 * k - 1] === 0) k++; if (k === word.length) return true; }
  return false;
}

/* ---------------------------------------------------------------- CSV */

/** Text in UTF-8, UTF-16 or one of the two old Windows encodings, Arabic or Western. */
export function decode(bytes) {
  if ((bytes[0] === 0xff && bytes[1] === 0xfe) || (bytes[0] === 0xfe && bytes[1] === 0xff)) return new TextDecoder(bytes[0] === 0xff ? 'utf-16le' : 'utf-16be').decode(bytes);
  try { return new TextDecoder('utf-8', { fatal: true }).decode(bytes); } catch { /* an older encoding */ }
  // Accents stand inside Latin words, Arabic letters stand next to each other
  let latin = 0, arabic = 0, from = -1; const letter = b => (b | 32) >= 97 && (b | 32) <= 122;
  for (let i = 0; i <= bytes.length; i++) {
    if (bytes[i] >= 0xc0) { if (from < 0) from = i; continue; }
    if (from >= 0) { if (letter(bytes[from - 1] ?? 0) || letter(bytes[i] ?? 0)) latin += i - from; else if (i - from > 1) arabic += i - from; from = -1; }
  }
  return new TextDecoder(arabic > latin ? 'windows-1256' : 'windows-1252').decode(bytes);
}

/** A CSV, TSV or semicolon file, or cells pasted from Excel. */
export function csv(text) {
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
  const told = /^sep=(.)\r?\n/i.exec(text); // a line some exports put first for Excel
  if (told) text = text.slice(told[0].length);
  const head = text.slice(0, 40000).replace(/"[^"]*"/g, '').split(/\r\n|\n|\r/).filter(Boolean).slice(0, 25);
  let sep = told?.[1] ?? ',', best = 0;
  if (!told) for (const s of [',', ';', '\t', '|']) {
    const per = head.slice(0, head.length > 1 ? -1 : 1).map(l => l.split(s).length - 1), most = mode(per.filter(Boolean)), score = most * per.filter(x => x === most).length;
    if (score > best) [sep, best] = [s, score];
  }
  const rows = [], at = [], n = text.length, code = sep.charCodeAt(0);
  let row = [], i = 0, line = told ? 2 : 1;
  const end = () => { if (row.some(v => v !== null)) { rows.push(row); at.push(line); } row = []; line++; };
  while (i < n) {
    let cell;
    if (text.charCodeAt(i) === 34) {
      let from = i + 1, parts = '';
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
    row.push(cell.trim() === '' ? null : cell);
    if (i < n && text.charCodeAt(i) === code) { i++; if (i === n) row.push(null); continue; }
    if (text.charCodeAt(i) === 13) i++;
    if (text.charCodeAt(i) === 10 && text.charCodeAt(i - 1) === 13) i++; else if (text.charCodeAt(i) === 10) i++;
    end();
  }
  if (row.length) end();
  return { rows, at, money: {}, percent: {}, merged: [], errors: [], hidden: [], unsaved: [], excel: false, sep };
}
const mode = l => { const c = new Map(); let best = 0, most = 0; for (const x of l) { const k = (c.get(x) ?? 0) + 1; c.set(x, k); if (k > most) [best, most] = [x, k]; } return best; };

/* ---------------------------------------------------------------- Excel */

const utf8 = new TextDecoder(), two = (v, at) => v.getUint16(at, true), four = (v, at) => v.getUint32(at, true);

function unzip(buffer) {
  const v = new DataView(buffer), files = new Map();
  let end = buffer.byteLength - 22;
  while (end >= 0 && four(v, end) !== 0x06054b50) end--;
  if (end < 0) throw new Error('damaged');
  for (let k = two(v, end + 10), at = four(v, end + 16); k-- > 0; ) {
    if (four(v, at) !== 0x02014b50) throw new Error('damaged');
    const name = two(v, at + 28);
    files.set(utf8.decode(new Uint8Array(buffer, at + 46, name)).replace(/^\//, '').toLowerCase(), { packed: two(v, at + 10), size: four(v, at + 20), from: four(v, at + 42) });
    at += 46 + name + two(v, at + 30) + two(v, at + 32);
  }
  const text = async name => {
    const f = files.get(name.toLowerCase());
    if (!f) return '';
    const bytes = new Uint8Array(buffer, f.from + 30 + two(v, f.from + 26) + two(v, f.from + 28), f.size);
    return f.packed ? utf8.decode(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer()) : utf8.decode(bytes);
  };
  return { text, has: name => files.has(name) };
}

const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const plain = s => (s.includes('&') ? s.replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi, (m, hex, dec, name) => (hex ? String.fromCodePoint(parseInt(hex, 16)) : dec ? String.fromCodePoint(+dec) : NAMED[name] ?? m)) : s).replace(/_x000D_/g, '');
const attr = (s, name) => { const m = new RegExp(`(?:^|\\s)${name}="([^"]*)"`).exec(s); return m ? plain(m[1]) : null; };
/** Every <name ...>...</name>, whatever prefix the file uses: [attributes, content]. */
function* tags(xml, name) { for (const m of xml.matchAll(new RegExp(`<(?:\\w+:)?${name}(?=[\\s/>])([^>]*?)(?:/>|>([\\s\\S]*?)</(?:\\w+:)?${name}>)`, 'g'))) yield [m[1], m[2] ?? '']; }
const words = xml => { let s = ''; for (const [, t] of tags(xml.replace(/<(?:\w+:)?rPh[\s\S]*?<\/(?:\w+:)?rPh>/g, ''), 't')) s += plain(t); return s; };
const column = ref => { let n = 0; for (let i = 0; i < ref.length; i++) { const k = ref.charCodeAt(i) - 64; if (k < 1 || k > 26) break; n = n * 26 + k; } return n - 1; };

/** What a number format says about its number: a date, a percentage, a currency. */
function format(id, code) {
  if (code === undefined) return { date: (id >= 14 && id <= 22) || (id >= 27 && id <= 36) || (id >= 50 && id <= 58), time: (id >= 18 && id <= 21) || (id >= 45 && id <= 47), percent: id === 9 || id === 10 };
  const first = code.split(';')[0], bare = first.replace(/"[^"]*"|\\.|\[[^\]]*\]|_.|\*./g, '');
  if (/general/i.test(bare)) return {};
  const clock = /h/i.test(bare) || /\[(h+|m+|s+)\]/i.test(first), day = /[yd]/i.test(bare) || (/m/i.test(bare) && !clock && !/[0#]/.test(bare));
  if (day || clock) return { date: day, time: clock && !day };
  const sign = /\[\$([^\]-]+)(?:-[^\]]*)?\]/.exec(first)?.[1] ?? /"\s*([^"\d]{1,8}?)\s*"/.exec(first)?.[1] ?? /(?:^|[^[\\])([$€£¥₹])/.exec(first)?.[1] ?? /\\([$€£¥₹])/.exec(first)?.[1];
  return { percent: bare.includes('%'), money: sign && !/^[\s().,:/-]+$/.test(sign) && !bare.includes('%') ? sign.trim() : undefined };
}

async function excel(buffer) {
  const zip = unzip(buffer), links = async path => [...tags(await zip.text(path), 'Relationship')].map(([a]) => ({ id: attr(a, 'Id'), to: attr(a, 'Target') ?? '', type: (attr(a, 'Type') ?? '').split('/').pop() }));
  const from = (base, to) => (to.startsWith('/') ? to.slice(1) : base + to), main = from('', (await links('_rels/.rels')).find(x => x.type === 'officeDocument')?.to ?? 'xl/workbook.xml'), folder = main.replace(/[^/]*$/, ''), book = main.endsWith('.bin') ? '' : await zip.text(main);
  if (!/<(?:\w+:)?workbook\b/.test(book)) throw new Error(main.endsWith('.bin') || zip.has('xl/workbook.bin') ? 'binary' : 'unknown');
  const old = /<(?:\w+:)?workbookPr\b[^>]*date1904="(?:1|true)"/.test(book), target = new Map(), list = [];
  const own = await links(`${folder}_rels/${main.slice(folder.length)}.rels`), part = (type, usual) => from(folder, own.find(x => x.type === type)?.to ?? usual);
  for (const x of own) target.set(x.id, x.to);
  for (const [a] of tags(book, 'sheet')) {
    const to = target.get(attr(a, 'r:id') ?? attr(a, '\\w+:id')), state = attr(a, 'state');
    if (to && state !== 'hidden' && state !== 'veryHidden' && !/chartsheet/i.test(to)) list.push({ name: attr(a, 'name'), path: from(folder, to) });
  }
  const shared = [...tags(await zip.text(part('sharedStrings', 'sharedStrings.xml')), 'si')].map(([, s]) => words(s));
  const styles = await zip.text(part('styles', 'styles.xml')), codes = new Map([...tags(styles, 'numFmt')].map(([a]) => [+attr(a, 'numFmtId'), attr(a, 'formatCode')]));
  const kinds = [...tags([...tags(styles, 'cellXfs')][0]?.[1] ?? '', 'xf')].map(([a]) => { const id = +attr(a, 'numFmtId'); return format(id, codes.get(id)); });
  const out = [];
  for (const { name, path } of list) out.push({ name, ...grid(await zip.text(path), shared, kinds, old) });
  return out;
}

/** One sheet. Reads the tags from left to right, so big sheets take one pass. */
function grid(xml, shared, kinds, old) {
  const rows = [], at = [], errors = [], hidden = [], unsaved = [], money = {}, percent = {}, merged = [], tag = /<(\/?)(?:\w+:)?(row|c|v|f|is|t|sheetData)(?=[\s/>])([^>]*)>/g;
  const count = (o, c, k) => { (o[c] ??= {})[k] = (o[c][k] ?? 0) + 1; };
  let row = null, line = 0, col = -1, type = '', style = 0, text = '', inline = '', inString = false, worked = false, m;
  tag.lastIndex = Math.max(0, xml.search(/<(?:\w+:)?sheetData/));
  const close = () => {
    let v = null;
    if (type === 's') v = shared[+text] ?? null;
    else if (type === 'inlineStr') v = inline;
    else if (type === 'b') v = text === '1' ? 'TRUE' : 'FALSE';
    else if (type === 'e') errors.push([line, col, plain(text)]);
    else if (type === 'str') v = plain(text);
    else if (type === 'd') { const t = Date.parse(text.length > 10 ? text.replace(/Z?$/, 'Z') : text); v = Number.isNaN(t) ? text : new Day(t / 864e5); }
    else if (text !== '') {
      const x = Number(text), f = kinds[style] ?? {};
      if (Number.isNaN(x)) v = plain(text);
      else if (f.date && x >= 1) v = new Day(x + (old ? 1462 : 0) - 25569);
      else if ((f.time || f.date) && x >= 0 && x < 1) { const s = Math.round(x * 1440); v = `${String(Math.floor(s / 60) % 24).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`; }
      else { v = x === Math.trunc(x) ? x : +x.toPrecision(15); if (f.percent) count(percent, col, 'n'); if (f.money) count(money, col, f.money); }
    }
    if (v !== null && (typeof v !== 'string' || v.trim() !== '')) row[col] = v; else if (worked && type === '' && text === '') unsaved.push([line, col]); // a formula that was never worked out
  };
  while ((m = tag.exec(xml))) {
    const [, shut, name, a] = m, self = a.endsWith('/');
    if (name === 'c') {
      if (shut) { close(); continue; }
      const ref = /(?:^|\s)r="([A-Z]+)/.exec(a);
      col = ref ? column(ref[1]) : col + 1;
      type = /(?:^|\s)t="(\w+)"/.exec(a)?.[1] ?? ''; style = +(/(?:^|\s)s="(\d+)"/.exec(a)?.[1] ?? 0); text = inline = ''; worked = false;
      if (self) type = '';
    } else if (name === 'v') { if (!shut && !self) { const end = xml.indexOf('<', tag.lastIndex); text = xml.slice(tag.lastIndex, end); tag.lastIndex = end; } }
    else if (name === 'f') { if (!shut) worked = true; }
    else if (name === 'is') inString = !shut && !self;
    else if (name === 't') { if (!shut && !self && inString) { const end = xml.indexOf('<', tag.lastIndex); inline += plain(xml.slice(tag.lastIndex, end)); tag.lastIndex = end; } }
    else if (name === 'row') {
      if (!shut) { const r = /(?:^|\s)r="(\d+)"/.exec(a); line = r ? +r[1] : line + 1; row = []; col = -1; if (/(?:^|\s)hidden="(?:1|true)"/.test(a)) hidden.push(line); }
      if ((shut || self) && row?.length) { for (let k = 0; k < row.length; k++) row[k] ??= null; rows.push(row); at.push(line); row = null; }
    } else if (shut) break;
  }
  for (const [a] of tags(xml.slice(tag.lastIndex || 0), 'mergeCell')) { const r = /^([A-Z]+)(\d+):([A-Z]+)(\d+)$/.exec(attr(a, 'ref') ?? ''); if (r) merged.push([+r[2], column(r[1]), +r[4], column(r[3])]); }
  const most = o => Object.fromEntries(Object.entries(o).map(([c, k]) => [c, Object.entries(k).sort((a, b) => b[1] - a[1])[0]]));
  return { rows, at, money: Object.fromEntries(Object.entries(most(money)).map(([c, k]) => [c, k[0]])), percent: Object.fromEntries(Object.entries(most(percent)).map(([c, k]) => [c, k[1]])), merged, errors, hidden, unsaved, excel: true };
}
