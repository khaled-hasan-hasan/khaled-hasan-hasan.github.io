// Runs num2sql away from the page, so the page stays quick. Nothing here sends data anywhere.
//
//   const w = new Worker("worker.js", { type: "module" });
//   w.postMessage({ id: 0, do: "words" });                         the word list ahead of the data, if you like
//   w.postMessage({ id: 1, do: "load", name: "sales.csv", file });     a File, a Blob or text
//   w.postMessage({ id: 2, do: "check", text: "We sold 1,204 orders in Cairo." });
//   w.postMessage({ id: 3, do: "draft", lang: "en" });                a short report about the table, with two wrong numbers
//   w.onmessage = ({ data }) => data.id, data.done or data.step or data.error; data.share while the word list is on its way
import { Checker, Table, layout, parse, readCsv, sayArabic, setup } from "./num2sql.js";
import { draft } from "./draft.js";
import { openXlsx } from "./xlsx.js";

const get = async (name, how, step) => {
  const r = await fetch(new URL(name, import.meta.url)); if (!r.ok) throw new Error("The word list did not load. Check the connection and try again."); if (!step || !r.body) return r[how]();
  const all = Number(r.headers.get("content-length")); let got = 0;
  return new Response(r.body.pipeThrough(new TransformStream({ transform(part, to) { got += part.length; if (all) step(got / all); to.enqueue(part); } })))[how]();
};
let ready, checker, book;
const words = () => (ready ??= Promise.all([get("tables.json", "json"), get("words.bin", "arrayBuffer", (share) => postMessage({ share }))]).then(([t, b]) => setup(t, b)).catch((e) => { ready = null; throw e; }));

/** Text in UTF-8, UTF-16 or one of the two old Windows encodings, Arabic or Western. */
function decode(bytes) {
  if ((bytes[0] === 0xff && bytes[1] === 0xfe) || (bytes[0] === 0xfe && bytes[1] === 0xff)) return new TextDecoder(bytes[0] === 0xff ? "utf-16le" : "utf-16be").decode(bytes);
  try { return new TextDecoder("utf-8", { fatal: true }).decode(bytes); } catch { /* an older encoding */ }
  let high = 0, inRuns = 0, run = 0;
  for (const b of bytes) if (b >= 0xc0) { high++; run++; } else { if (run >= 3) inRuns += run; run = 0; }
  return new TextDecoder(2 * (inRuns + (run >= 3 ? run : 0)) > high ? "windows-1256" : "windows-1252").decode(bytes);
}

const slim = (x) => x && { kind: x.kind, sql: x.sql, says: x.says, arabic: sayArabic(x), value: x.value, rows: x.rows, percent: x.percent, probability: x.probability, fits: x.fits, assumes: x.filters.filter(([c, v]) => x.assumes.includes(`${c} is ${v}`)) };
function use(rows, name) {
  if (rows.length < 2 || !rows[0].length) throw new Error("There are no rows under the column names.");
  if (rows.length > 300001) throw new Error("This file has more than 300,000 rows. The Python version has no such limit.");
  checker = new Checker(new Table(rows, name));
  return { name, rows: checker.table.n, columns: checker.table.cols, sheets: book?.sheets ?? [] };
}

const jobs = {
  async load({ name, file, text, sheet, key }) {
    await words();
    if (sheet !== undefined && book && book.key === key) return use(await book.rows(sheet), name);
    book = null;
    const bytes = text === undefined ? new Uint8Array(await file.arrayBuffer()) : null;
    if (bytes?.[0] === 0x50 && bytes[1] === 0x4b) {
      book = Object.assign(await openXlsx(bytes.buffer), { key });
      if (sheet !== undefined) return { ...use(await book.rows(sheet), name), sheet };
      let best = 0, rows = []; // the first sheet is often a cover, so take the one with the most cells
      for (let i = 0; i < Math.min(20, book.sheets.length); i++) { const r = await book.rows(i); if (r.length > 1 && r.length * r[0].length > rows.length * (rows[0]?.length ?? 0)) { best = i; rows = r; } }
      return { ...use(rows, name), sheet: best };
    }
    if (bytes?.[0] === 0xd0 && bytes[1] === 0xcf) throw new Error("This is an old .xls file. Open it in Excel, save it as .xlsx or .csv, and try again.");
    return use(readCsv(text ?? decode(bytes)), name);
  },
  async check({ text }, step) {
    const answers = checker.check(text, step);
    return { lines: layout(text), answers: answers.map((a) => ({ number: a.number.text, value: a.number.value, percent: a.number.percent, verdict: a.verdict, best: slim(a.best), plain: a.verdict === "none" ? slim(a.plain) : null, others: a.queries.slice(1, 4).map(slim) })) };
  },
  async words() { await words(); },
  async draft({ lang }) { return draft(checker.table, lang); },
  async gap({ a, b }) { return { text: a, difference: Math.abs(parse(a).value - parse(b).value), found: checker.gap(a, b).map(slim) }; },
};

let queue = Promise.resolve();
onmessage = ({ data }) => {
  queue = queue.then(async () => {
    try { postMessage({ id: data.id, done: await jobs[data.do](data, (i, n) => postMessage({ id: data.id, step: [i, n] })) }); } catch (e) { postMessage({ id: data.id, error: String(e.message ?? e) }); }
  });
};
