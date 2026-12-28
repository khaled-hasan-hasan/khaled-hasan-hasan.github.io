// The University of California published the same shop data twice, in 2015 and in 2019. Is anything different?
//
//   https://archive.ics.uci.edu/static/public/352/online+retail.zip       Online Retail.xlsx, 541,909 rows
//   https://archive.ics.uci.edu/static/public/502/online+retail+ii.zip    online_retail_II.xlsx, 541,910 rows on its second sheet
//
//   node versions.mjs "Online Retail.xlsx" online_retail_II.xlsx      what the tool says
//   python versions.py "Online Retail.xlsx" online_retail_II.xlsx     the same question to pandas
import { readFileSync } from 'node:fs';
import { read } from '../../assets/instant/read.js';
import { shape } from '../../assets/instant/shape.js';
import { pairUp, choose, compare, row } from '../../assets/compare/diff.js';

const open = async (path, pick) => { const b = readFileSync(path); return shape(await read(path, b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)), { pick }); };
const old = await open(process.argv[2]), fresh = await open(process.argv[3], 1), pairs = pairUp(old, fresh), r = compare(old, fresh, { pairs, ...choose(old, fresh, pairs) });
const name = k => old.cols[pairs[k].a].name, list = kind => r.rows[kind].map(k => row(r, k));

console.log(`${old.n.toLocaleString('en-GB')} rows in the old file, ${fresh.n.toLocaleString('en-GB')} in the new one, matched by ${r.keys.map(name).join(', ')}`);
console.log(`${r.changed} changed, ${r.onlyA} only in the old file, ${r.onlyB} only in the new file`);
for (const x of list('onlyB')) console.log(`row ${x.rb.toLocaleString('en-GB')} of the new file: ${JSON.stringify(x.key)}`, x.cells.map((c, j) => `${name(r.fields[j].pair)} ${c.b}`).join(', '));
