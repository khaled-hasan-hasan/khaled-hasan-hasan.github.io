// What does the tool find in every pair of damage.py? It opens both files with the same code as the page.
//
//   node compare.mjs pairs        writes pairs/<file>/01.found.json
//   node compare.mjs pairs 0 4    only the first of four parts, to run them at the same time
//
// Needs Node 22.7 or newer.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { read } from '../../assets/instant/read.js';
import { shape } from '../../assets/instant/shape.js';
import { pairUp, choose, compare, row } from '../../assets/compare/diff.js';

const [folder, part = 0, parts = 1] = process.argv.slice(2);
const open = async path => { const b = readFileSync(path); return shape(await read(path.split('/').pop(), b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)), { file: path }); };

for (const file of readdirSync(folder).sort().filter((_, i) => i % parts === +part)) for (const f of readdirSync(`${folder}/${file}`).filter(f => /^\d+\.json$/.test(f)).sort()) {
  const { files, columns } = JSON.parse(readFileSync(`${folder}/${file}/${f}`)), [old, fresh] = await Promise.all(files.map(x => open(`${folder}/${file}/${x}`)));
  const pairs = pairUp(old, fresh), r = compare(old, fresh, { pairs, ...choose(old, fresh, pairs) });

  // The old file has its columns in the order of `columns`, so the letter says which one it is
  const name = k => columns[[...old.cols[pairs[k].a].letter].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0) - 1];
  const lines = (kind, side) => r.rows[kind].map(k => row(r, k)[side]), found = { rows: [old.n, fresh.n], key: r.keys.map(name), changed: [], gone: lines('onlyA', 'ra'), added: lines('onlyB', 'rb'), twice: [], totals: {} };
  for (const k of r.rows.changed) { const x = row(r, k); x.cells.forEach((c, j) => { if (c.off) found.changed.push([x.ra, name(r.fields[j].pair)]); }); }
  r.groups.nb.forEach((n, k) => { if (n > 1) found.twice.push(row(r, k).ra); });
  r.fields.forEach((q, j) => { if (q.kind === 'number') found.totals[name(q.pair)] = { how: q.how, old: r.totals[j].a, new: r.totals[j].b }; });
  found.compared = r.fields.map(q => name(q.pair));
  writeFileSync(`${folder}/${file}/${f.replace('.json', '.found.json')}`, JSON.stringify(found));
}
