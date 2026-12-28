// Writes the files that the Power BI report reads, from the views in 07_powerbi.sql.
//
//   bcp "SELECT * FROM dbo.Pbi_Product ORDER BY ProductNo" queryout tables/product.tsv -c -C 65001   and so on
//   node files.mjs tables data
//
// The shop's file has no pictures. The drawings come from the words in the product names, like on the web dashboard.
//
// Data: Online Retail II by Daqing Chen, UCI Machine Learning Repository, 2019, CC BY 4.0,
// https://doi.org/10.24432/C5CG6D. Added here: product groups, drawings, and the reason why a row is not a sale.
import { readFileSync, writeFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';
import { picture, ground, nice } from '../../../assets/dash/pics.js';
import { MAP } from '../../../assets/dash/map.js';

const [from, to] = process.argv.slice(2);
const read = name => readFileSync(`${from}/${name}.tsv`, 'utf8').trimEnd().split('\n').map(line => line.split('\t'));
const cell = v => (/[",\n]/.test(v) ? `"${String(v).replaceAll('"', '""')}"` : v ?? '');
const csv = (head, rows) => [head, ...rows].map(row => row.map(cell).join(',')).join('\n') + '\n';
const write = (name, head, rows) => { writeFileSync(`${to}/${name}`, csv(head, rows)); console.log(name, rows.length, 'rows'); };

// A picture inside a DAX measure is a text address, so # and % have to be written as codes.
const address = s => s.replaceAll('%', '%25').replaceAll('#', '%23');
const drawing = name => address(picture(name, { id: 'a' }).replace(/^<svg[^>]*>|<\/svg>$/g, '').replaceAll('"', "'").replace(/\d*\.\d{3,}/g, n => String(+(+n).toFixed(2))));
/** The name for use inside a picture. Long names take two lines. */
const lines = name => {
  const safe = s => address(s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replace(/[^ -~]/g, c => `&#${c.codePointAt(0)};`));
  if (name.length <= 26) return safe(name);
  const words = name.split(' ');
  let first = words.shift();
  while (words.length && `${first} ${words[0]}`.length <= 26) first += ' ' + words.shift();
  return words.length ? `${safe(first)}<tspan x='0' dy='20'>${safe(words.join(' '))}</tspan>` : safe(first);
};

const COUNTRY = { EIRE: 'Ireland', RSA: 'South Africa', USA: 'United States', Korea: 'South Korea', Unspecified: 'Not given' };
const country = name => COUNTRY[name] ?? name;
const MONTHS = ['Dec', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov'];
const month = n => `${MONTHS[n % 12]} ${2009 + Math.floor((n + 11) / 12)}`;

// Products. A name that two codes share gets its code behind it, so every row has a name of its own.
const products = read('product'), used = {}, drawings = new Map(), label = {};
for (const [, code, name] of products) { const l = (name ? nice(name) : code).toLowerCase(); used[l] = (used[l] ?? 0) + 1; }
write('products.csv', ['Product No', 'Code', 'Product', 'Product Group', 'Drawing No', 'Ground', 'Name in Picture'], products.map(([no, code, name, group]) => {
  const own = name ? nice(name) : code, look = name || 'box', d = drawing(look);
  if (!drawings.has(d)) drawings.set(d, drawings.size + 1);
  label[no] = name && used[own.toLowerCase()] > 1 ? `${own} (${code})` : own;
  return [no, code, label[no], group, drawings.get(d), address(ground(look)), lines(own)];
}));
write('drawings.csv', ['Drawing No', 'Drawing'], [...drawings].map(([d, no]) => [no, d]));
write('countries.csv', ['Country No', 'Country', 'Dots'], read('country').map(([no, name]) => [no, country(name), MAP.by[name] ?? '']));
write('customers.csv', ['Customer No', 'Customer', 'Home Country', 'First Month No', 'First Month'], read('customer').map(([no, home, first]) =>
  [no, no === '0' ? 'No number' : no, home ? country(home) : 'No number', first === '' ? 99 : first, first === '' ? 'No order' : month(+first)]));
write('dates.csv', ['Date', 'Month No', 'Month No a Year Before', 'Month', 'Month Name', 'Place in Year', 'Period No', 'Period', 'Weekday No', 'Weekday'], read('date'));
write('together.csv', ['Product No', 'Other Product No', 'Other Product', 'Orders Together', 'Place'], read('together').map(([a, b, n, place]) => [a, b, label[b], n, place]));
write('checks.csv', ['No', 'Check', 'Expected', 'Format'], read('checks').map(r => [r[0], r[1], String(+r[2]), r[3]]));

// Every row of the file. It is large, so it is packed.
const sales = read('sales');
writeFileSync(`${to}/sales.csv.gz`, gzipSync(csv(['Invoice', 'Date', 'Hour No', 'Product No', 'Customer No', 'Country No', 'Months Since First', 'Kind No', 'Quantity', 'Amount'],
  sales.map(r => [...r.slice(0, 9), String(+r[9])])), { level: 9 }));
console.log('sales.csv.gz', sales.length, 'rows');
