// Asks the dashboard and SQL Server the same questions, with random filters, and compares every answer.
// The dashboard's own code (assets/dash/engine.js) runs here in Node.js, on the file the page downloads.
//
//   node compare.mjs ask 250 1 > ask.sql                 250 random filter choices, seed 1, as SQL
//   sqlcmd -d Shop -W -h -1 -s "|" -i ask.sql -o answers.txt
//   node compare.mjs check 250 1 answers.txt             asks the dashboard and compares
//
// Run 01_load.sql and 02_view.sql first. Hundreds of queries on the views take long, so copy the four
// views into tables with the same names in a second database and ask that one.

import { readFileSync, writeFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { open, stops, BINS } from '../../assets/dash/engine.js';
import { source, period, MEASURE } from '../../assets/dash/sql.js';

const [, , job, many, seed, file, result] = process.argv;
const bytes = gunzipSync(readFileSync(new URL('../../assets/dash/shop.bin', import.meta.url)));
const shop = open(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));
const names = { countries: shop.countries, products: shop.products, groupNames: shop.groupNames, custNo: shop.custNo };

// 1. Random filters, the same ones for the same seed
let x = +seed;
const random = () => (x = (x * 48271) % 2147483647) / 2147483647, int = n => Math.floor(random() * n), some = (share, value) => (random() < share ? value() : null);
for (let i = 0; i < 5; i++) random();
const states = Array.from({ length: +many }, () => {
  // Every tenth choice is the 13 last months, every tenth the 12 full ones. The rest is any period.
  const kind = random(), from = kind < 0.2 ? 12 : int(25), to = kind < 0.1 ? 24 : kind < 0.2 ? 23 : Math.min(24, from + (random() < 0.3 ? 0 : int(25 - from)));
  return {
    from, to,
    country: some(0.35, () => int(random() < 0.7 ? 8 : names.countries.length)), group: some(0.25, () => int(names.groupNames.length)),
    who: some(0.25, () => ['new', 'back', 'none'][int(3)]), size: some(0.2, () => int(6)), price: some(0.2, () => int(6)),
    week: some(0.15, () => int(7)), hour: some(0.15, () => 6 + int(15)),
    product: some(0.12, () => int(random() < 0.6 ? 200 : names.products.length)), customer: some(0.08, () => 1 + int(names.custNo.length - 1)),
    with: random() < 0.3 ? 1 + int(15) : 0, open: int(random() < 0.8 ? 300 : names.products.length),
  };
});

// 2. The questions. Every line of the answer starts with a letter, the number of the filter choice and a key.
const LAB = ['net', 'sold', 'gone', 'orders', 'buyers', 'units'];
const six = s => LAB.map(k => `ISNULL(${MEASURE[k](!!(s.with & 8))}, 0)`).join(', ');
const MONTH = "DATEDIFF(month, '20091201', s.SaleDate)", DAY = "DATEDIFF(day, '20091201', s.SaleDate)", HOUR = 'DATEDIFF(day, 0, s.SaleDate) % 7 * 24 + DATEPART(hour, s.InvoiceDate)';
const always = s => ({ ...s, from: undefined });                       // every month, not only the chosen ones
const and = (sql, more) => sql + (sql.includes('\nWHERE ') ? '\n  AND ' : '\nWHERE ') + more;
const by = (letter, i, key, from, columns) => `SELECT '${letter}', ${i}, ${key}, ${columns}\n${from}\nGROUP BY ${key};\n`;
const ORDERS = 'COUNT(DISTINCT CASE WHEN s.Amount > 0 THEN s.InvoiceNo END)';

/** The small charts of the headline cards: orders by weekday, orders by value and the middle one, customers old and new, the items sold most, and the running total next to the year before. */
function cards(s, i) {
  const every = !!(s.with & 8), rows = source(s, names), WEEK = 'DATEDIFF(day, 0, s.SaleDate) % 7', back = s.from >= 12, days = stops(s), last = days[days.length - 1], first = Math.round((Date.UTC(2009, 11 + s.from, 1) - Date.UTC(2009, 11, 1)) / 864e5);
  const o = `WITH o AS (SELECT s.InvoiceNo, SUM(CASE WHEN s.Amount > 0 THEN s.Amount ELSE 0 END) AS Value\n${rows}\nGROUP BY s.InvoiceNo${every ? '' : ' HAVING MAX(s.Amount) > 0'})\n`, band = `CASE ${BINS.slice(1, -1).map((x, b) => `WHEN Value <= ${x / 1e3} THEN ${b}`).join(' ')} ELSE ${BINS.length - 2} END`;
  const buyers = sql => and(sql, `s.CustomerID IS NOT NULL${every ? '' : ' AND s.Amount > 0'}`), items = every ? 's.Quantity' : 'CASE WHEN s.Amount <> 0 THEN s.Quantity ELSE 0 END';
  const run = `WITH a AS (SELECT ${DAY} AS n, SUM(s.Amount) AS v\n${rows}\nGROUP BY ${DAY}),
b AS (SELECT ${DAY} + 365 AS n, SUM(s.Amount) AS v\n${back ? source(s, names, { yearBack: true }) : rows + (rows.includes('\nWHERE ') ? ' AND 1 = 0' : ' WHERE 1 = 0')}\nGROUP BY ${DAY}),
r AS (SELECT d.value AS n, SUM(ISNULL(a.v, 0)) OVER (ORDER BY d.value) AS now, SUM(ISNULL(b.v, 0)) OVER (ORDER BY d.value) AS was
      FROM GENERATE_SERIES(${first}, ${last}) AS d LEFT JOIN a ON a.n = d.value LEFT JOIN b ON b.n = d.value)\n`;
  return by('week', i, WEEK, source({ ...s, week: null }, names), MEASURE.orders(every))
    + `${o}SELECT 'value', ${i}, ${band}, COUNT(*) FROM o GROUP BY ${band};\n`
    + `${o}SELECT DISTINCT 'middle', ${i}, 0, PERCENTILE_CONT(0.5) WITHIN GROUP (ORDER BY Value) OVER () FROM o;\n`
    + `WITH c AS (SELECT s.CustomerID, COUNT(DISTINCT s.InvoiceNo) AS Orders\n${buyers(rows)}\nGROUP BY s.CustomerID)
SELECT 'known', ${i}, 0, COUNT(CASE WHEN x.FirstMonth < '${period(s.from, s.to)[0]}' THEN 1 END), COUNT(CASE WHEN c.Orders = 1 THEN 1 END) FROM c LEFT JOIN dbo.FirstOrder AS x ON x.CustomerID = c.CustomerID;\n`
    + (back ? `SELECT 'stayed', ${i}, 0, COUNT(*) FROM (SELECT s.CustomerID\n${buyers(rows)}\nINTERSECT SELECT s.CustomerID\n${buyers(source(s, names, { yearBack: true }))}) AS x;\n` : '')
    + `SELECT TOP 3 'most', ${i}, ROW_NUMBER() OVER (ORDER BY SUM(${items}) DESC) - 1, SUM(${items}), s.StockCode\n${rows}\nGROUP BY s.StockCode HAVING SUM(${items}) > 0 ORDER BY SUM(${items}) DESC;\n`
    + `${run}SELECT 'run', ${i}, n, now, was FROM r WHERE n IN (${days.join(', ')});\n`
    + (back ? `${run}, z AS (SELECT MAX(r.n) AS n FROM r CROSS JOIN (SELECT SIGN(now - was) AS side FROM r WHERE n = ${last}) AS e WHERE SIGN(r.now - r.was) <> e.side)
SELECT 'since', ${i}, 0, ISNULL((SELECT MAX(z.n) + 1 FROM z JOIN r ON r.n <= z.n AND r.now <> r.was), -1);\n`
      : `${run}SELECT 'half', ${i}, 0, ISNULL(MIN(n), -1) FROM r WHERE now >= (SELECT now / 2 FROM r WHERE n = ${last} AND now > 0);\n`);
}

function questions(s, i) {
  let q = `SELECT 'total', ${i}, 0, ${six(s)}\n${source(s, names)};\n`;
  if (s.from >= 12) q += `SELECT 'before', ${i}, 0, ${six(s)}\n${source(s, names, { yearBack: true })};\n`;
  if (i % 4 === 0) { // the lists of groups, countries and hours leave out their own choice, as the page does
    q += by('month', i, MONTH, source(always(s), names), six(s));
    q += by('group', i, 'g.ProductGroup', source({ ...s, group: null }, names, { always: ['group'] }), six(s));
    q += by('country', i, 's.Country', source({ ...s, country: null }, names), six(s));
    if (s.from >= 12) {
      q += by('groupBefore', i, 'g.ProductGroup', source({ ...s, group: null }, names, { always: ['group'], yearBack: true }), six(s));
      q += by('countryBefore', i, 's.Country', source({ ...s, country: null }, names, { yearBack: true }), six(s));
    }
    q += by('hour', i, HOUR, source({ ...s, week: null, hour: null }, names), six(s));
  }
  if (i % 4 === 1) { // the cards, and the way from the plain sum of the file to the checked total
    q += cards(s, i);
    const all = { ...s, with: 7 };
    q += by('kind', i, 's.Kind', source(all, names), 'COUNT(*), SUM(s.Amount)');
    q += `SELECT 'invoices', ${i}, 0, COUNT(DISTINCT s.InvoiceNo), COUNT(DISTINCT CASE WHEN s.Kind = 'Product' AND s.Amount > 0 THEN s.InvoiceNo END)\n${source(all, names)};\n`;
    q += by('plain', i, MONTH, source(always(all), names), "SUM(s.Amount), SUM(CASE WHEN s.Kind = 'Product' THEN s.Amount ELSE 0 END)");
  }
  if (i % 4 === 2) { // the customers page
    const all = { ...s, who: null }, known = f => and(f, 's.CustomerID IS NOT NULL'); // coming back is asked of every kind of order
    q += `WITH c AS (SELECT s.CustomerID, SUM(s.Amount) AS Sales, ${ORDERS} AS Orders
${known(source(s, names))}
GROUP BY s.CustomerID),
r AS (SELECT *, ROW_NUMBER() OVER (ORDER BY Sales DESC, CustomerID) AS n, COUNT(*) OVER () AS k FROM c WHERE Orders > 0)
SELECT 'often', ${i}, CASE WHEN Orders < 3 THEN Orders WHEN Orders < 6 THEN 3 WHEN Orders < 11 THEN 4 ELSE 5 END, COUNT(*), SUM(Sales), SUM(CASE WHEN n <= ROUND(k * 0.1, 0) THEN Sales ELSE 0 END)
FROM r GROUP BY CASE WHEN Orders < 3 THEN Orders WHEN Orders < 6 THEN 3 WHEN Orders < 11 THEN 4 ELSE 5 END;\n`;
    if (s.from >= 12) q += `WITH now AS (SELECT s.CustomerID, ${ORDERS} AS Orders\n${known(source(all, names))}\nGROUP BY s.CustomerID),
old AS (SELECT s.CustomerID, SUM(s.Amount) AS Sales, ${ORDERS} AS Orders\n${known(source(s, names, { yearBack: true }))}\nGROUP BY s.CustomerID)
SELECT 'quiet', ${i}, 0, COUNT(*), COUNT(CASE WHEN ISNULL(now.Orders, 0) = 0 THEN 1 END), ISNULL(SUM(CASE WHEN ISNULL(now.Orders, 0) = 0 THEN old.Sales END), 0)
FROM old LEFT JOIN now ON now.CustomerID = old.CustomerID WHERE old.Orders > 0;\n`;
    q += `WITH b AS (SELECT DISTINCT s.CustomerID, ${MONTH} AS m\n${known(and(source(always(all), names), 's.Amount > 0'))}),
f AS (SELECT CustomerID, MIN(m) AS m FROM b GROUP BY CustomerID)
SELECT 'stay', ${i}, f.m * 100 + b.m - f.m, COUNT(*) FROM b JOIN f ON f.CustomerID = b.CustomerID GROUP BY f.m * 100 + b.m - f.m;\n`;
  }
  if (i % 4 === 3) { // one product
    const p = { ...s, product: null, group: null }, me = `s.StockCode = '${names.products[s.open][0]}'`;
    q += by('itemMonth', i, MONTH, and(source(always(p), names), me), 'SUM(s.Amount), SUM(CASE WHEN s.Amount <> 0 THEN s.Quantity ELSE 0 END)');
    q += by('itemCountry', i, 's.Country', and(source(p, names), me), 'SUM(s.Amount)');
    q += by('itemPrice', i, 's.UnitPrice', and(and(source(p, names), me), 's.Amount > 0'), 'SUM(s.Quantity)');
    q += `WITH r AS (SELECT s.InvoiceNo, s.StockCode\n${and(source(p, names), 's.Amount > 0')}),
o AS (SELECT DISTINCT InvoiceNo FROM r WHERE StockCode = '${names.products[s.open][0]}')
SELECT TOP 60 'pair', ${i}, r.StockCode, COUNT(DISTINCT r.InvoiceNo) FROM r JOIN o ON o.InvoiceNo = r.InvoiceNo GROUP BY r.StockCode
ORDER BY COUNT(DISTINCT r.InvoiceNo) DESC, CASE WHEN r.StockCode = '${names.products[s.open][0]}' THEN 0 ELSE 1 END;\n`;
  }
  if (i % 10 === 0) {
    q += by('product', i, 's.StockCode', source(s, names), six(s));
    if (s.from >= 12) q += by('productBefore', i, 's.StockCode', source(s, names, { yearBack: true }), six(s));
    q += by('day', i, DAY, source(always(s), names), six(s));
  }
  if (i % 10 === 5) q += `WITH p AS (SELECT ${MONTH} AS m, s.StockCode, SUM(s.Amount) AS Sales\n${source(always(s), names)}\nGROUP BY ${MONTH}, s.StockCode),
r AS (SELECT *, ROW_NUMBER() OVER (PARTITION BY m ORDER BY Sales DESC) AS n FROM p WHERE Sales > 0)
SELECT 'best', ${i}, m * 10 + n - 1, Sales, StockCode FROM r WHERE n <= 4;\n`;
  return q;
}
if (job === 'ask') {
  process.stdout.write('SET NOCOUNT ON; SET ANSI_WARNINGS OFF;\n' + states.map(questions).join(''));
  process.exitCode = 0;
}

// 3. The same questions to the dashboard
if (job === 'check') {
  const sql = {};
  for (const line of readFileSync(file, 'utf8').split('\n')) {
    const [letter, i, key, ...v] = line.trim().split('|');
    if (!v.length) { if (line.trim()) throw new Error('Unexpected line: ' + line); continue; }
    ((sql[letter] ??= {})[i] ??= {})[key.trim().toUpperCase()] = v.map(t => (/^-?[\d.]+(E[-+]\d+)?$/i.test(t) ? Number(t) : t));
  }
  let same = 0, different = 0;
  const equal = (what, i, dashboard, server) => {
    if (dashboard === server || Math.abs(dashboard - server) < 0.0006) return same++;
    if (++different < 30) console.log('DIFFERENT', what, 'dashboard', dashboard, 'SQL Server', server, JSON.stringify(states[i]));
  };
  const ask = (letter, i) => sql[letter]?.[i] ?? {}, none = [0, 0, 0, 0, 0, 0];
  const list = t => [t.net / 1e3, t.sold / 1e3, t.gone / 1e3, t.orders, t.buyers, t.units];
  states.forEach((s, i) => {
    const r = shop.look(s);
    list(r.now).forEach((v, k) => equal('total ' + LAB[k], i, v, ask('total', i)[0][k]));
    if (r.was) list(r.was).forEach((v, k) => equal('year before ' + LAB[k], i, v, ask('before', i)[0][k]));
    if (i % 4 === 0) {
      for (let m = 0; m < 25; m++) LAB.forEach((k, j) => equal(`month ${m} ${k}`, i, r.months[k][m] / (j < 3 ? 1e3 : 1), (ask('month', i)[m] ?? none)[j]));
      for (const [g, v, was] of r.groups) { const n = names.groupNames[g]; equal('group ' + n, i, v / 1e3, (ask('group', i)[n.toUpperCase()] ?? none)[0]); if (r.was) equal('group, year before ' + n, i, was / 1e3, (ask('groupBefore', i)[n.toUpperCase()] ?? none)[0]); }
      const left = new Set(Object.entries(ask('country', i)).filter(([, v]) => v[0]).map(([k]) => k));
      for (const [k, v, was, orders, buyers] of r.countries) { const c = names.countries[k].toUpperCase(), g = ask('country', i)[c] ?? none; left.delete(c); equal('country ' + c, i, v / 1e3, g[0]); if (r.was) equal('country, year before ' + c, i, was / 1e3, (ask('countryBefore', i)[c] ?? none)[0]); equal('country orders ' + c, i, orders, g[3]); equal('country customers ' + c, i, buyers, g[4]); }
      equal('countries the dashboard left out', i, left.size, 0);
      for (let h = 0; h < 168; h++) { const g = ask('hour', i)[h] ?? none; if (g[0] || r.heat.net[h] || g[3] || r.heat.orders[h]) { equal('hour sales', i, r.heat.net[h] / 1e3, g[0]); equal('hour orders', i, r.heat.orders[h], g[3]); } }
    }
    if (i % 4 === 1) {
      const c = r.cards, one = (letter, k = 0) => ask(letter, i)[k] ?? none, code = p => names.products[p][0].toUpperCase();
      for (let w = 0; w < 7; w++) equal('orders by weekday', i, r.weeks[w], one('week', w)[0]);
      c.bins.forEach((n, b) => equal('orders by value', i, n, one('value', b)[0])); equal('the middle order', i, (c.middle ?? 0) / 1e3, one('middle')[0]);
      equal('customers from before the period', i, c.known, one('known')[0]); equal('customers with one order', i, c.once, one('known')[1]); if (r.was) equal('customers of the year before who came back', i, c.stayed, one('stayed')[0]);
      for (let k = 0; k < 3; k++) { equal('items sold most', i, c.most[k]?.[1] ?? 0, one('most', k)[0]); if (c.most[k] && k < 2 && c.most.filter(m => m[1] === c.most[k][1]).length === 1) equal('name of the item sold most', i, code(c.most[k][0]), String(one('most', k)[1]).trim().toUpperCase()); }
      c.pace.days.forEach((d, k) => { equal('sales up to a day', i, c.pace.now[k] / 1e3, one('run', d)[0]); if (r.was) equal('sales up to a day, year before', i, c.pace.was[k] / 1e3, one('run', d)[1]); });
      if (r.was) equal('day since when ahead or behind', i, c.pace.since, one('since')[0]); else equal('day with half of the sales', i, c.pace.half ?? -1, one('half')[0]);
      const t = shop.steps(s), g = k => ask('kind', i)[k] ?? none;
      const other = { net: 'PRODUCT', both: 'IN BOTH SHEETS', repeat: 'REPEATED ROW', post: 'POSTAGE', amazon: 'AMAZON FEE', other: 'OTHER' };
      for (const [k, name] of Object.entries(other)) { equal('rows ' + name, i, t.rows[k], g(name)[0]); equal('value ' + name, i, t.sum[k] / 1e3, g(name)[1]); }
      equal('invoices', i, t.invoices, ask('invoices', i)[0][0]); equal('orders', i, t.orders, ask('invoices', i)[0][1]);
      for (let m = 0; m < 25; m++) { const p = ask('plain', i)[m] ?? none; equal(`plain sum of month ${m}`, i, t.months.plain[m] / 1e3, p[0]); equal(`checked sum of month ${m}`, i, t.months.net[m] / 1e3, p[1]); }
    }
    if (i % 4 === 2) {
      const p = shop.people(s), o = ask('often', i); let count = 0, total = 0, top = 0;
      for (let k = 0; k < 5; k++) { const g = o[k + 1] ?? none; equal('customers by orders', i, p.often[k], g[0]); equal('sales by orders', i, p.oftenNet[k] / 1e3, g[1]); count += g[0]; total += g[1]; top += g[2]; }
      equal('customers', i, p.count, count); equal('sales to them', i, p.total / 1e3, total); if (total && p.tenth) equal('share of the top tenth', i, p.top * 1e3, (top / total) * 1e3);
      if (s.from >= 12) { const q = ask('quiet', i)[0]; equal('customers of the year before', i, p.before, q[0]); equal('customers who stopped', i, p.quietCount, q[1]); equal('what they had bought', i, p.quietNet / 1e3, q[2]); }
      for (let f = 0; f < 25; f++) for (let m = 0; f + m < 25; m++) equal('customers who came back', i, p.cohorts.stay[f][m], (ask('stay', i)[f * 100 + m] ?? none)[0]);
    }
    if (i % 4 === 3) {
      const t = shop.item(s.open, s), pairs = ask('pair', i), code = p => names.products[p][0].toUpperCase();
      for (let m = 0; m < 25; m++) { const g = ask('itemMonth', i)[m] ?? none; equal('product, month sales', i, t.months.net[m] / 1e3, g[0]); equal('product, month items', i, t.months.units[m], g[1]); }
      const places = Object.entries(ask('itemCountry', i)).filter(([, v]) => v[0] > 0).sort((a, b) => b[1][0] - a[1][0]).slice(0, 5);
      equal('product, countries', i, t.where.length, places.length); t.where.forEach(([, v], k) => equal('product, country sales', i, v / 1e3, places[k][1][0]));
      const prices = Object.entries(ask('itemPrice', i)).map(([k, v]) => [+k, v[0]]).sort((a, b) => a[0] - b[0]);
      equal('product, prices', i, t.prices.length, prices.length); t.prices.forEach(([v, n], k) => { equal('product, price', i, v / 1e3, prices[k][0]); equal('product, items at a price', i, n, prices[k][1]); });
      equal('orders with the product', i, t.orders, (pairs[code(s.open)] ?? none)[0]);
      const rest = Object.entries(pairs).filter(([k, v]) => k !== code(s.open) && v[0] > 1).map(([, v]) => v[0]).sort((a, b) => b - a).slice(0, 6);
      equal('bought together', i, t.pairs.length, rest.length); t.pairs.forEach(([p, n], k) => { equal('bought together, orders', i, n, rest[k]); if (pairs[code(p)]) equal('bought together, product', i, n, pairs[code(p)][0]); });
    }
    if (i % 10 === 0) {
      const left = new Set(Object.entries(ask('product', i)).filter(([, v]) => v[0]).map(([k]) => k));
      for (const [p, net, was, orders, units, gone, ordersBefore] of shop.rank()) { const c = names.products[p][0].toUpperCase(), g = ask('product', i)[c] ?? none; left.delete(c); equal('product ' + c, i, net / 1e3, g[0]); equal('product items ' + c, i, units, g[5]); if (r.was) { const b = ask('productBefore', i)[c] ?? none; equal('product, year before ' + c, i, was / 1e3, b[0]); if (!(s.with & 8)) equal('product orders, year before ' + c, i, ordersBefore, b[3]); } if (!(s.with & 8)) equal('product orders ' + c, i, orders, g[3]); equal('product cancelled ' + c, i, gone / 1e3, g[2]); }
      equal('products the dashboard left out', i, left.size, 0);
      for (let d = 0; d < 739; d++) { const g = ask('day', i)[d] ?? none; if (g[0] || r.days.net[d] || g[3]) { equal('day sales', i, r.days.net[d] / 1e3, g[0]); equal('day orders', i, r.days.orders[d], g[3]); } }
    }
    if (i % 10 === 5) r.best.forEach((four, m) => { for (let k = 0; k < 4; k++) { const g = ask('best', i)[m * 10 + k]; equal('best sellers of a month', i, (four[k]?.[1] ?? 0) / 1e3, g?.[0] ?? 0); if (g && four.filter(f => f[1] === four[k][1]).length === 1 && k < 3) equal('name of the best seller', i, names.products[four[k][0]][0].toUpperCase(), String(g[1]).trim().toUpperCase()); } });
  });
  console.log(`${many} filter choices, seed ${seed}: ${same + different} answers compared, ${different} different.`);
  if (result) writeFileSync(result, JSON.stringify({ choices: +many, seed: +seed, answers: same + different, different }));
  process.exitCode = different ? 1 : 0;
}
