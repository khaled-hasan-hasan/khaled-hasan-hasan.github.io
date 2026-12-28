// What does the dashboard say? This opens every file the way the page does, makes random choices
// (categories, periods, leaving repeated rows out) and writes down all the numbers it then shows,
// and the sentences under the small charts of its cards.
// check.py works the same numbers out again without any of this code.
//
//   ./get.sh                          downloads the public files into files/
//   node show.mjs files shown         writes shown/<file>.json, 20 choices for each file
//   node show.mjs files shown 20 0 4  only the first of four parts, to run them at the same time
//   python check.py files shown       compares, and writes files.csv
//   python formulas.py files shown    tries the Excel formulas from the receipts in the original workbooks
//
// Needs Node 22.7 or newer.
import { mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { read } from '../../assets/instant/read.js';
import { shape } from '../../assets/instant/shape.js';
import { plan } from '../../assets/instant/plan.js';
import { engine } from '../../assets/instant/board.js';

const [from, to, choices = 20, part = 0, parts = 1] = process.argv.slice(2);
const iso = day => new Date(Math.round(day * 864e5)).toISOString().slice(0, 10);

/** The same name always gives the same random choices, so anyone gets the same numbers. */
function random(name) {
  let seed = [...name].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 2147483647, 7);
  return () => (seed = (seed * 48271) % 2147483647) / 2147483647;
}

mkdirSync(to, { recursive: true });
const files = readdirSync(from).filter(f => /\.(xlsx|csv)$/.test(f)).sort().filter((_, i) => i % parts === +part);
for (const name of files) {
  const bytes = readFileSync(`${from}/${name}`), buffer = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
  const table = shape(await read(name, buffer), { file: name }), made = plan(table), board = engine({ t: table, p: made, name }, 'en');
  const next = random(name), one = n => Math.floor(next() * n);

  const column = k => {
    if (k === undefined || k < 0) return null;
    const c = table.cols[k];
    return { letter: c.letter, name: c.name, product: c.made?.map(x => table.cols[x].letter), unit: c.unit, size: c.size ?? null, clock: !!c.clock };
  };
  const labels = d => table.cols[d].list ?? table.cols[d].values, label = (d, x) => (x === labels(d).length ? null : labels(d)[x]);
  const steps = ['day', 'week', 'month', 'quarter', 'year'].filter(s => board.timed && (board.html(board.first).includes(`data-do="step:${s}"`) || board.stepOf(board.first) === s));

  const out = {
    file: name, rows: table.n, sheets: table.from.map(i => table.sheets.find(s => s.i === i).name),
    measures: board.M.map(m => ({ id: m.id, how: m.how, column: column(m.col), top: column(m.top), low: column(m.low) })),
    main: board.first.m, steps, categories: made.dims.map(d => ({ key: d, ...column(d), title: board.heading(d) })), date: column(made.date),
    time: made.clock && !table.cols[made.date].clock ? column(made.role.indexOf('clock')) : null, // the hour is in a column of its own
    // Lines with a date far away from all the others: the page names them and keeps them off the timeline
    offTimeline: (made.asks.find(a => a.k === 'odddate')?.at ?? []).map(i => table.line[i]),
    choices: [],
  };

  for (let n = 0; n < +choices; n++) {
    const s = { ...board.first, f: {} };
    if (n && made.dims.length) for (let i = 0; i < 1 + (next() < 0.5); i++) {
      const d = made.dims[one(made.dims.length)], size = labels(d).length;
      s.f[d] = [...new Set(next() < 0.4 ? [one(size), one(size)] : [one(size)])];
    }
    if (n && board.timed && next() < 0.6) {
      const step = steps[one(steps.length)], x = board.slots(step), a = one(x.size), b = a + one(x.size - a);
      s.from = board.begin[step](x.k0 + a); s.to = board.begin[step](x.k0 + b + 1);
    }
    const repeats = board.looks.find(i => board.notes[i].k === 'repeat');
    if (n && repeats !== undefined && next() < 0.3) s.skip = [repeats];
    s.step = steps.length ? steps[one(steps.length)] : null;

    const shown = {
      filters: Object.fromEntries(Object.entries(s.f).map(([d, l]) => [d, l.map(x => label(+d, x))])),
      from: s.from === null ? null : iso(s.from), to: s.to === null ? null : iso(s.to), withoutRepeats: s.skip.length > 0,
      totals: {}, groups: {}, timeline: null, cells: [], formulas: [],
    };
    for (const m of board.M) {
      const value = board.total(s, m.id), receipt = board.receipt(s, m.id);
      shown.totals[m.id] = value;
      if (receipt.formula && receipt.sheet) shown.formulas.push({ formula: receipt.formula, sheet: receipt.sheet, note: receipt.skips.replace(/<[^>]+>/g, ''), value: Number.isNaN(value) ? null : value });
    }
    for (const d of made.dims) {
      shown.groups[d] = {};
      for (const m of board.M) shown.groups[d][m.id] = Array.from(board.parts(s, m.id, d), (v, x) => [label(d, x), v]).filter(x => !Number.isNaN(x[1]));
    }
    if (s.step) {
      const x = board.slots(s.step), edge = i => iso(board.begin[s.step](x.k0 + i));
      shown.timeline = { step: s.step, slots: Array.from({ length: x.size }, (_, i) => [edge(i), edge(i + 1)]), values: Object.fromEntries(board.M.map(m => [m.id, Array.from(board.series(s, m.id, s.step), v => (Number.isNaN(v) ? null : v))])) };
    }
    // The cards: the bars of their small charts, and the sentence under each one as a visitor reads it
    const page = board.html(s), words = h => h.replace(/<[^>]+>/g, '').replace(/&#?\w+;/g, x => ({ '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'" })[x]).trim();
    const cards = [...page.slice(page.indexOf('<div class="bi-k')).matchAll(/data-do="f?([^:"]*)[^"]*" class="k-t"[^>]*>(.*?)<\/button>.*?class="k-n"[^>]*>(.*?)<\/(?:button|b)><p>(.*?)<\/p>.*?<p class="k-s">(.*?)<\/p>/g)].map(x => x.slice(1).map(words));
    shown.small = board.tiny(s).map((x, j) => ({
      measure: board.M[j].id, kind: x?.k ?? null, says: cards[j][4],
      ...(x?.k === 'top' && { category: String(x.d) }), ...((x?.k === 'days' || x?.k === 'hours') && { bars: x.v }),
      ...(x?.k === 'spread' && { start: x.k0 * x.w, width: x.w, bars: [...x.bins] }),
    }));
    shown.ends = cards.slice(board.M.length).map(([from, head, number, under, says]) => ({ ...(/^\d/.test(from) && { category: from }), head, number, under, says }));
    // The tables of colours, read from the words a visitor sees when pointing at a cell
    const seen = new Set();
    for (let grid = 0; grid < 7; grid++) {
      const m = board.M[one(board.M.length)], z = { ...s, grid, m: m.id }, html = board.html(z), at = html.indexOf('c-grid');
      const title = at < 0 ? null : /<h3[^>]*>([^<]*)/.exec(html.slice(at))?.[1];
      if (!title || seen.has(title)) break;
      seen.add(title);
      for (const [, cell, act = ''] of html.slice(at).matchAll(/data-tip="(g\d+-\d+)"[^>]*>(?:<button[^>]*data-do="([^"]*)")?/g)) {
        const [where, says] = board.tip(z, cell), two = /^two:(\d+):(\d+):(\d+):(\d+)$/.exec(act), month = /^slotm:(\d+)$/.exec(act);
        const c = { measure: m.id, where, says: says.slice(m.title.length + 2) };
        if (two) c.both = { [two[1]]: label(+two[1], +two[2]), [two[3]]: label(+two[3], +two[4]) };
        if (month) c.month = [iso(board.begin.month(+month[1])), iso(board.begin.month(+month[1] + 1))];
        if (!two && !month) c.weekday = /class="[^"]*\bhrs\b/.test(html.slice(at)) ? 'hour' : title;
        shown.cells.push(c);
      }
    }
    out.choices.push(shown);
  }
  writeFileSync(`${to}/${name}.json`, JSON.stringify(out));
  console.log(name, table.n, 'rows');
}
