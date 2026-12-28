// Writes the SQL Server query behind any number on the dashboard, with the filters the reader has chosen.
// The views it uses are in /evidence/retail-sales/02_view.sql.

import { SIZES, PRICES } from './engine.js';

const DAY = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const set = v => v !== undefined && v !== null && v !== '';
const quote = t => `'${String(t).replace(/'/g, "''")}'`;
const date = m => `${2009 + Math.floor((m + 11) / 12)}${String(((m + 11) % 12) + 1).padStart(2, '0')}01`;
/** First day, and the first day that is no longer in. The file stops on 9 December 2011. */
export const period = (from, to, yearBack = false) => {
  const d = yearBack ? 12 : 0;
  return [date(from - d), to === 24 ? (d ? '20101210' : '20111210') : date(to - d + 1)];
};

/** names: { countries, products, groupNames, custNo } from the head of the data file. */
export function source(s, names, { yearBack = false, always = [] } = {}) {
  const w = s.with | 0, joins = [], where = [];
  const need = new Set(always);
  let kinds = ['Product'];
  if (w & 1) kinds.push('In both sheets');
  if (w & 2) kinds.push('Repeated row');
  if (w & 4) kinds.push('Postage', 'Amazon fee', 'Other');
  const table = (w & 7) === 0 ? 'dbo.ProductSales' : 'dbo.ShopRows';
  if (s.from !== undefined) { const [a, b] = period(s.from, s.to, yearBack); where.push(`s.SaleDate >= '${a}' AND s.SaleDate < '${b}'`); }
  if (table === 'dbo.ShopRows' && kinds.length < 6) where.push(`s.Kind IN (${kinds.map(quote).join(', ')})`);
  if (set(s.country)) where.push(`s.Country = ${quote(names.countries[s.country])}`);
  if (set(s.group)) { need.add('group'); where.push(`g.ProductGroup = ${quote(names.groupNames[s.group])}`); }
  if (set(s.product)) where.push(`s.StockCode = ${quote(names.products[s.product][0])}`);
  if (set(s.customer)) where.push(`s.CustomerID = ${names.custNo[s.customer]}`);
  if (s.who === 'none') where.push('s.CustomerID IS NULL');
  if (s.who === 'new' || s.who === 'back') {
    need.add('first');
    where.push(s.who === 'new' ? 'f.FirstMonth = DATETRUNC(month, s.SaleDate)' : 's.CustomerID IS NOT NULL\n  AND (f.FirstMonth IS NULL OR f.FirstMonth <> DATETRUNC(month, s.SaleDate))');
  }
  if (set(s.size)) { need.add('order'); where.push(`o.OrderValue > ${SIZES[s.size] / 1000}${SIZES[s.size + 1] < Infinity ? ` AND o.OrderValue <= ${SIZES[s.size + 1] / 1000}` : ''}`); }
  if (set(s.price)) where.push(`s.UnitPrice > ${PRICES[s.price] / 1000}${PRICES[s.price + 1] < Infinity ? ` AND s.UnitPrice <= ${PRICES[s.price + 1] / 1000}` : ''}`);
  if (set(s.week)) where.push(`DATEDIFF(day, 0, s.SaleDate) % 7 = ${s.week} /* ${DAY[s.week]} */`);
  if (set(s.hour)) where.push(`DATEPART(hour, s.InvoiceDate) = ${s.hour}`);
  if (need.has('group')) joins.push('JOIN dbo.ProductGroup AS g ON g.StockCode = s.StockCode');
  if (need.has('first')) joins.push('LEFT JOIN dbo.FirstOrder AS f ON f.CustomerID = s.CustomerID');
  if (need.has('order')) joins.push('JOIN dbo.OrderValue AS o ON o.InvoiceNo = s.InvoiceNo');
  return `FROM ${table} AS s${joins.map(j => '\n' + j).join('')}${where.length ? '\nWHERE ' + where.join('\n  AND ') : ''}`;
}

/** What each headline figure asks for. every: cancelled invoices count as orders too. */
export const MEASURE = {
  net: () => 'SUM(s.Amount)',
  sold: () => 'SUM(CASE WHEN s.Amount > 0 THEN s.Amount END)',
  gone: () => '-SUM(CASE WHEN s.Amount < 0 THEN s.Amount END)',
  orders: every => (every ? 'COUNT(DISTINCT s.InvoiceNo)' : 'COUNT(DISTINCT CASE WHEN s.Amount > 0\n                           THEN s.InvoiceNo END)'),
  buyers: every => (every ? 'COUNT(DISTINCT s.CustomerID)' : 'COUNT(DISTINCT CASE WHEN s.Amount > 0\n                           THEN s.CustomerID END)'),
  units: every => (every ? 'SUM(s.Quantity)' : 'SUM(CASE WHEN s.Amount <> 0 THEN s.Quantity END)'),
};
MEASURE.average = every => `${MEASURE.net(every)}\n     / NULLIF(${MEASURE.orders(every)}, 0)`;
MEASURE.cancelled = every => `${MEASURE.gone(every)}\n     / ${MEASURE.sold(every)}`;

export const query = (s, what, names) => `SELECT ${MEASURE[what](!!((s.with | 0) & 8))}\n${source(s, names)};`;
