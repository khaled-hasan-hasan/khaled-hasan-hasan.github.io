// Reads Excel files (.xlsx) without any library. Browsers and Node.js can unzip by themselves.
//
//   const book = await openXlsx(arrayBuffer);   book.sheets  ->  ["Sales", "Notes"]
//   const rows = await book.rows(0);            the first row holds the column names

const utf8 = new TextDecoder(), le = (v, at, n) => n === 2 ? v.getUint16(at, true) : v.getUint32(at, true);

function unzip(buffer) {
  const v = new DataView(buffer), files = new Map();
  let end = buffer.byteLength - 22;
  while (end >= 0 && le(v, end, 4) !== 0x06054b50) end--;
  if (end < 0) throw new Error("This is not an .xlsx file. Save it as .xlsx or .csv and try again.");
  for (let k = le(v, end + 10, 2), at = le(v, end + 16, 4); k-- > 0; ) {
    if (le(v, at, 4) !== 0x02014b50) throw new Error("The Excel file is damaged. Open it, save it again and retry.");
    const name = le(v, at + 28, 2), from = le(v, at + 42, 4);
    files.set(utf8.decode(new Uint8Array(buffer, at + 46, name)).replace(/^\//, "").toLowerCase(), { packed: le(v, at + 10, 2), size: le(v, at + 20, 4), from });
    at += 46 + name + le(v, at + 30, 2) + le(v, at + 32, 2);
  }
  return async (name) => {
    const f = files.get(name.toLowerCase());
    if (!f) return "";
    const bytes = new Uint8Array(buffer, f.from + 30 + le(v, f.from + 26, 2) + le(v, f.from + 28, 2), f.size);
    if (!f.packed) return utf8.decode(bytes);
    return utf8.decode(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw"))).arrayBuffer());
  };
}

const NAMED = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
const plain = (s) => s.replace(/&(?:#x([\da-f]+)|#(\d+)|(\w+));/gi, (m, hex, dec, name) => hex ? String.fromCodePoint(parseInt(hex, 16)) : dec ? String.fromCodePoint(Number(dec)) : NAMED[name] ?? m).replace(/_x000D_/g, "");
const attr = (s, name) => { const m = new RegExp(`(?:^|\\s)${name}="([^"]*)"`).exec(s); return m ? plain(m[1]) : null; };
/** Every <name ...>...</name>, whatever prefix the file uses: [attributes, content]. */
function* tags(xml, name) { for (const m of xml.matchAll(new RegExp(`<(?:\\w+:)?${name}(?=[\\s/>])([^>]*?)(?:/>|>([\\s\\S]*?)</(?:\\w+:)?${name}>)`, "g"))) yield [m[1], m[2] ?? ""]; }
const words = (xml) => { let s = ""; for (const [, t] of tags(xml.replace(/<(?:\w+:)?rPh[\s\S]*?<\/(?:\w+:)?rPh>/g, ""), "t")) s += plain(t); return s; };
const column = (ref) => { let n = 0; for (const c of ref) { const k = c.charCodeAt(0) - 64; if (k < 1 || k > 26) break; n = n * 26 + k; } return n - 1; };

/** What a number format does to a number: "date", "percent" or nothing. */
function kind(id, code) {
  if ((id >= 14 && id <= 22) || (id >= 27 && id <= 36) || (id >= 50 && id <= 58)) return "date";
  if (id === 9 || id === 10) return "percent";
  const s = (code ?? "").replace(/"[^"]*"|\\.|\[[^\]]*\]|_.|\*./g, "").split(";")[0];
  return /general/i.test(s) ? "" : /[ymd]/i.test(s) ? "date" : s.includes("%") ? "percent" : "";
}

/** Days since 1899-12-30, the way Excel counts them, as "2024-03-31" or "2024-03-31 14:05:00". */
function date(x, old) {
  const t = new Date(Math.round((x + (old ? 1462 : 0) - 25569) * 86400) * 1000);
  if (Number.isNaN(t.getTime())) return String(x);
  const s = t.toISOString();
  return Number.isInteger(x) ? s.slice(0, 10) : s.slice(0, 19).replace("T", " ");
}

export async function openXlsx(buffer) {
  const read = unzip(buffer), book = await read("xl/workbook.xml");
  if (!book) throw new Error("There is no sheet in this file. Save it as .xlsx or .csv and try again.");
  const old = /<(?:\w+:)?workbookPr\b[^>]*date1904="(?:1|true)"/.test(book), target = new Map(), sheets = [];
  for (const [a] of tags(await read("xl/_rels/workbook.xml.rels"), "Relationship")) target.set(attr(a, "Id"), attr(a, "Target"));
  for (const [a] of tags(book, "sheet")) {
    const to = target.get(attr(a, "r:id") ?? attr(a, "\\w+:id"));
    if (to && attr(a, "state") !== "hidden" && attr(a, "state") !== "veryHidden" && !/chartsheet/i.test(to)) sheets.push({ name: attr(a, "name"), path: to.startsWith("/") ? to.slice(1) : `xl/${to}` });
  }
  let shared, kinds;
  return {
    sheets: sheets.map((s) => s.name),
    async rows(i = 0) {
      shared ??= [...tags(await read("xl/sharedStrings.xml"), "si")].map(([, s]) => words(s));
      if (!kinds) {
        const xml = await read("xl/styles.xml"), codes = new Map([...tags(xml, "numFmt")].map(([a]) => [Number(attr(a, "numFmtId")), attr(a, "formatCode")]));
        kinds = [...tags([...tags(xml, "cellXfs")][0]?.[1] ?? "", "xf")].map(([a]) => { const id = Number(attr(a, "numFmtId")); return kind(id, codes.get(id)); });
      }
      const xml = await read(sheets[i].path), out = [];
      for (const [, cells] of tags(xml.slice(Math.max(0, xml.search(/<(?:\w+:)?sheetData/))), "row")) {
        const row = []; let at = -1;
        for (const [a, inner] of tags(cells, "c")) {
          const ref = attr(a, "r"), type = attr(a, "t"), raw = plain([...tags(inner, "v")][0]?.[1] ?? "");
          at = ref ? column(ref) : at + 1;
          let v = raw;
          if (type === "s") v = shared[Number(raw)] ?? "";
          else if (type === "inlineStr") v = words(inner);
          else if (type === "b") v = raw === "1" ? "true" : "false";
          else if (type === "e") v = "";
          else if (type !== "str" && type !== "d" && raw !== "") {
            const x = Number(raw), k = kinds[Number(attr(a, "s") ?? 0)];
            v = k === "date" && x >= 1 ? date(x, old) : k === "percent" ? `${Number((x * 100).toPrecision(12))}%` : String(Number(x.toPrecision(15)));
          }
          row[at] = v;
        }
        for (let k = 0; k < row.length; k++) row[k] ??= "";
        out.push(row);
      }
      return trim(out);
    },
  };
}

/** Leaves out titles above the table, empty rows, and columns with nothing in them. */
function trim(rows) {
  const full = (r) => r.reduce((s, v) => s + (v !== "" ? 1 : 0), 0), width = Math.max(0, ...rows.slice(0, 200).map(full));
  const head = rows.findIndex((r) => full(r) >= Math.max(1, 0.6 * width)), body = head < 0 ? [] : rows.slice(head).filter(full);
  const wide = body.reduce((m, r) => Math.max(m, r.length), 0), used = Array.from({ length: wide }, (_, k) => body.some((r) => (r[k] ?? "") !== ""));
  return body.map((r) => used.flatMap((u, k) => u ? [r[k] ?? ""] : []));
}
