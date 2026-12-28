// Unpacks the data file and answers questions, away from the page so that scrolling never waits.

import { open } from './engine.js';

let shop, key = '', last;
const FILTERS = ['from', 'to', 'country', 'group', 'who', 'size', 'price', 'week', 'hour', 'product', 'customer', 'with'];
const look = s => { const k = JSON.stringify(FILTERS.map(f => s[f] ?? null)); if (k !== key) { last = shop.look(s); key = k; } return last; };

const jobs = {
  async open({ url }) {
    const r = await fetch(url), all = Number(r.headers.get('content-length')); let got = 0;
    if (!r.ok) throw new Error(r.status);
    const count = new TransformStream({ transform(part, to) { got += part.length; if (all) postMessage({ share: got / all }); to.enqueue(part); } });
    shop = open(await new Response(r.body.pipeThrough(count).pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
    return { names: { countries: shop.countries, products: shop.products, groupNames: shop.groupNames, custNo: Array.from(shop.custNo) } };
  },
  ask({ s }) {
    const out = {};
    if (s.with) { out.clean = look({ ...s, with: 0 }).now; }
    out.r = look(s);
    if (s.view === 'products') { out.table = shop.table({ find: s.find, by: s.by, up: s.up, page: s.page, size: 12 }); out.item = shop.item(s.item ?? s.product ?? out.table.rows[0]?.[0] ?? 0, s); }
    if (s.view === 'customers') out.people = shop.people(s);
    if (s.view === 'checks') out.steps = shop.steps(s);
    return out;
  },
  csv({ s }) {
    look(s);
    const cell = v => (/[",\n]/.test(v) ? `"${String(v).replace(/"/g, '""')}"` : v), pounds = v => (v / 1000).toFixed(2);
    const rows = shop.table({ find: s.find, by: s.by, up: s.up, size: 1e9 }).rows.map(([p, net, was, orders, units, gone]) => [shop.products[p][0], cell(shop.products[p][1]), shop.groupNames[shop.groups[p]], pounds(net), pounds(was), orders, units, pounds(gone)].map(cell).join(','));
    return { text: '\ufeff' + ['Code,Product,Group,Sales GBP,Sales a year before GBP,Orders,Items,Cancelled GBP', ...rows].join('\r\n') + '\r\n' };
  },
};

addEventListener('message', async ({ data }) => {
  try {
    postMessage({ id: data.id, ok: await jobs[data.job](data) });
  } catch (e) {
    postMessage({ id: data.id, error: String(e?.message ?? e) });
  }
});
