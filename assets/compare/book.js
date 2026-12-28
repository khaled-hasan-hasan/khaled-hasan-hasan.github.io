// Writes a small Excel file: sheets of typed cells, a heading row that stays in view, and a filter on it.
//
//   await book([{ name, head: ['Country', { v: 'Sales', right: true }], rows: [['Egypt', { v: 12.5, f: '#,##0.00' }]], widths: [20, 12] }])

const xml = t => String(t).slice(0, 32000).replace(/[^\t\n\r\x20-\ud7ff\ue000-\ufffd\u{10000}-\u{10ffff}]/gu, '').replace(/_(?=x[\da-f]{4}_)/gi, '_x005F_').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]); // Excel reads _x0041_ as a letter
const letter = i => (i > 25 ? letter(Math.floor(i / 26) - 1) : '') + String.fromCharCode(65 + (i % 26)), TOP = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n', MAIN = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main', REL = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships', PACK = 'http://schemas.openxmlformats.org/package/2006', KIND = 'application/vnd.openxmlformats-officedocument.spreadsheetml';
const MOST = 1048576, TABLE = Int32Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xedb88320 ^ (n >>> 1) : n >>> 1; return n; });

/** One file inside the package. `parts` gives its text in pieces, so a long sheet never has to be one string. */
async function entry(name, parts) {
  const E = new TextEncoder(), small = typeof CompressionStream === 'function', cs = small ? new CompressionStream('deflate-raw') : new TransformStream(), out = new Response(cs.readable).arrayBuffer(), w = cs.writable.getWriter(); let crc = -1, size = 0;
  for (const p of parts) { const b = E.encode(p); size += b.length; for (let i = 0; i < b.length; i++) crc = TABLE[(crc ^ b[i]) & 255] ^ (crc >>> 8); await w.write(b); }
  await w.close(); return { name: E.encode(name), data: new Uint8Array(await out), crc: ~crc >>> 0, size, method: small ? 8 : 0 };
}
function zip(files) {
  const out = [], list = []; let at = 0; const put = b => { out.push(b); at += b.length; };
  const head = (f, size, sign, more) => { const b = new Uint8Array(size), d = new DataView(b.buffer), o = more ? 6 : 4; d.setUint32(0, sign, true); if (more) d.setUint16(4, 20, true); d.setUint16(o, 20, true); d.setUint16(o + 2, 0x800, true); d.setUint16(o + 4, f.method, true); d.setUint16(o + 6, 0, true); d.setUint16(o + 8, 0x21, true); d.setUint32(o + 10, f.crc, true); d.setUint32(o + 14, f.data.length, true); d.setUint32(o + 18, f.size, true); d.setUint16(o + 22, f.name.length, true); if (more) d.setUint32(42, f.at, true); return b; };
  for (const f of files) { f.at = at; put(head(f, 30, 0x04034b50)); put(f.name); put(f.data); }
  const start = at; for (const f of files) { put(head(f, 46, 0x02014b50, true)); put(f.name); list.push(f); }
  const end = new Uint8Array(22), d = new DataView(end.buffer); d.setUint32(0, 0x06054b50, true); d.setUint16(8, list.length, true); d.setUint16(10, list.length, true); d.setUint32(12, at - start, true); d.setUint32(16, start, true); put(end);
  return new Blob(out, { type: `${KIND}.sheet` });
}

export async function book(sheets, { rtl = false } = {}) {
  const formats = [], style = f => { let k = formats.indexOf(f); if (k < 0) k = formats.push(f) - 1; return k + 3; }, all = [];
  const cell = (v, at, bold) => {
    if (v === null || v === undefined || v === '') return ''; const f = typeof v === 'object' ? v.f : null, x = typeof v === 'object' ? v.v : v, s = f ? ` s="${style(f)}"` : bold ? ` s="${v.right ? 2 : 1}"` : ''; // a heading stands above its numbers
    return typeof x === 'number' ? (Number.isFinite(x) ? `<c r="${at}"${s}><v>${+x.toPrecision(15)}</v></c>` : '') : `<c r="${at}"${s} t="inlineStr"><is><t xml:space="preserve">${xml(x)}</t></is></c>`;
  };
  function *text(s, n) {
    const cols = Math.max(1, s.widths.length); s.part = 1;
    yield `${TOP}<worksheet xmlns="${MAIN}"><sheetViews><sheetView workbookViewId="0"${rtl ? ' rightToLeft="1"' : ''}${n ? '' : ' tabSelected="1"'}>${s.head ? '<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft"/>' : ''}</sheetView></sheetViews><sheetFormatPr defaultRowHeight="15"/><cols>${s.widths.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>`;
    let r = 0, buf = []; const line = (row, bold) => { r++; return `<row r="${r}">${row.map((v, i) => cell(v, letter(i) + r, bold)).join('')}</row>`; };
    if (s.head) yield line(s.head, true);
    if (s.next) buf.push(line(s.next));
    s.next = null; for (;;) { const { value, done } = s.it.next(); if (done) break; if (r >= MOST) { s.next = value; break; } buf.push(line(value.bold ?? value, !!value.bold)); if (buf.length === 2000) { yield buf.join(''); buf = []; } }
    s.last = `$A$1:$${letter(cols - 1)}$${r}`; yield `${buf.join('')}</sheetData>${s.head ? `<autoFilter ref="${s.last.replaceAll('$', '')}"/>` : ''}</worksheet>`;
  }
  const files = []; for (const s of sheets) { const it = s.rows[Symbol.iterator](); let next = null, part = 1; do { const x = { ...s, it, next, name: part > 1 ? `${s.name} ${part}` : s.name }; all.push(x); files.push(await entry(`xl/worksheets/sheet${all.length}.xml`, text(x, all.length - 1))); next = x.next; part++; } while (next); }
  const rels = l => `${TOP}<Relationships xmlns="${PACK}/relationships">${l.map(([t, to], i) => `<Relationship Id="rId${i + 1}" Type="${REL}/${t}" Target="${to}"/>`).join('')}</Relationships>`, n = all.map((_, i) => i + 1);
  const rest = {
    '[Content_Types].xml': `${TOP}<Types xmlns="${PACK}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${KIND}.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${KIND}.styles+xml"/>${n.map(i => `<Override PartName="/xl/worksheets/sheet${i}.xml" ContentType="${KIND}.worksheet+xml"/>`).join('')}</Types>`,
    '_rels/.rels': rels([['officeDocument', 'xl/workbook.xml']]),
    'xl/workbook.xml': `${TOP}<workbook xmlns="${MAIN}" xmlns:r="${REL}"><sheets>${all.map((s, i) => `<sheet name="${xml(s.name.replace(/[\\/?*[\]:]/g, ' ').slice(0, 31))}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets>${all.some(s => s.head) ? `<definedNames>${all.map((s, i) => (s.head ? `<definedName name="_xlnm._FilterDatabase" localSheetId="${i}" hidden="1">'${xml(s.name.replace(/[\\/?*[\]:]/g, ' ').slice(0, 31).replace(/'/g, "''"))}'!${s.last}</definedName>` : '')).join('')}</definedNames>` : ''}</workbook>`,
    'xl/_rels/workbook.xml.rels': rels([...n.map(i => ['worksheet', `worksheets/sheet${i}.xml`]), ['styles', 'styles.xml']]),
    'xl/styles.xml': `${TOP}<styleSheet xmlns="${MAIN}">${formats.length ? `<numFmts count="${formats.length}">${formats.map((f, i) => `<numFmt numFmtId="${164 + i}" formatCode="${xml(f)}"/>`).join('')}</numFmts>` : ''}<fonts count="2"><font><sz val="11"/><name val="Calibri"/><family val="2"/></font><font><b/><sz val="11"/><name val="Calibri"/><family val="2"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="${formats.length + 3}"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/><xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1" applyAlignment="1"><alignment horizontal="right"/></xf>${formats.map((_, i) => `<xf numFmtId="${164 + i}" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1" applyAlignment="1"><alignment horizontal="right"/></xf>`).join('')}</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`,
  };
  const others = []; for (const [k, v] of Object.entries(rest)) others.push(await entry(k, [v]));
  return zip([others[0], others[1], others[2], others[3], others[4], ...files]);
}
