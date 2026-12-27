import { $, el, kpis, month, MN, pct, int, money, columns, gaps, bars, table, onResize, hide } from './charts.js';

const { full, exact, short, axis } = money('£');
let D, N, facts;
const st = { from: 0, to: 0, country: -1, by: 'net' };
const inCountry = c => st.country < 0 || c === st.country;
const inTime = m => m >= st.from && m <= st.to;
const each = (flat, width, fn) => {
  for (let i = 0; i < flat.length; i += width) fn(flat, i);
};

/* Facts arrive as [month, country, [step to the next product, sold pence, cancelled pence, ...]] */
function unpack(list) {
  return list.map(([m, c, a]) => {
    const n = a.length / 3,
      product = new Int32Array(n),
      sold = new Float64Array(n),
      back = new Float64Array(n);
    let p = 0;
    for (let i = 0; i < n; i++) {
      p += a[i * 3];
      product[i] = p;
      sold[i] = a[i * 3 + 1] / 100;
      back[i] = a[i * 3 + 2] / 100;
    }
    return { m, c, product, sold, back };
  });
}

function months() {
  const out = Array.from({ length: N }, () => ({ sold: 0, back: 0, orders: 0, plain: 0 }));
  for (const f of facts)
    if (inCountry(f.c))
      for (let i = 0; i < f.product.length; i++) {
        out[f.m].sold += f.sold[i];
        out[f.m].back += f.back[i];
      }
  each(D.orders, 3, (a, i) => {
    if (inCountry(a[i + 1])) out[a[i]].orders += a[i + 2];
  });
  each(D.plain, 3, (a, i) => {
    if (inCountry(a[i + 1])) out[a[i]].plain += a[i + 2];
  });
  return out;
}

function buyers(from, to) {
  const seen = new Set();
  each(D.cust, 4, (a, i) => {
    if (a[i + 3] > 0 && a[i + 2] >= from && a[i + 2] <= to && inCountry(a[i + 1])) seen.add(a[i]);
  });
  return seen.size;
}

function draw() {
  const M = months(),
    t = { sold: 0, back: 0, orders: 0, plain: 0 };
  for (let i = st.from; i <= st.to; i++) for (const k in t) t[k] += M[i][k];
  const net = t.sold - t.back,
    gap = t.plain - net;

  kpis([
    [
      'Net sales',
      full(net),
      Math.abs(gap) < 0.5 ? 'A plain sum gives the same' : `A plain sum is ${full(Math.abs(gap))} too ${gap > 0 ? 'high' : 'low'}`,
    ],
    ['Orders', int(t.orders), 'With at least one sale'],
    ['Net sales per order', t.orders ? '£' + (net / t.orders).toFixed(0) : '–', 'Net sales divided by orders'],
    ['Cancelled', t.sold ? pct(t.back / t.sold, 1) : '–', `${full(t.back)} of ${short(t.sold)} sold`],
    ['Known customers', int(buyers(st.from, st.to)), 'With a customer number'],
  ]);

  chart(M);

  const byCountry = D.countries.map(() => 0),
    byProduct = new Map();
  for (const f of facts)
    if (inTime(f.m))
      for (let i = 0; i < f.product.length; i++) {
        byCountry[f.c] += f.sold[i] - f.back[i];
        if (inCountry(f.c)) byProduct.set(f.product[i], (byProduct.get(f.product[i]) || 0) + (st.by === 'net' ? f.sold[i] - f.back[i] : f.back[i]));
      }
  const all = byCountry.reduce((a, b) => a + b, 0);
  bars(
    $('c-country'),
    byCountry
      .map((v, i) => ({ v, i }))
      .sort((a, b) => (a.i === 9) - (b.i === 9) || b.v - a.v)
      .map(({ v, i }) => ({
        name: D.countries[i],
        v,
        end: short(v),
        key: i,
        on: st.country === i,
        dim: st.country >= 0 && st.country !== i,
        tip: [full(v), all ? pct(v / all, 1) + ' of net sales' : ''],
        click: () => {
          st.country = st.country === i ? -1 : i;
          $('f-country').value = st.country;
          draw();
          $('c-country').querySelector(`[data-k="${i}"]`).focus({ preventScroll: true });
          hide();
        },
      })),
  );

  const top = [...byProduct]
    .filter(p => p[1] > 0)
    .sort((a, b) => b[1] - a[1] || a[0] - b[0])
    .slice(0, 10);
  $('p-title').textContent = st.by === 'net' ? 'Best sellers' : 'Most cancelled products';
  if (top.length)
    bars(
      $('c-product'),
      top.map(([p, v]) => ({ name: D.products[p], v, end: short(v), tip: [full(v) + (st.by === 'net' ? ' net sales' : ' cancelled')] })),
      st.by === 'net' ? 'var(--blue)' : 'var(--red)',
    );
  else $('c-product').replaceChildren(el('p', { text: 'Nothing to show for this selection.' }));

  cohorts();
  table(
    $('t-month'),
    ['Month', 'Sold', 'Cancelled', 'Net sales', 'Plain sum', 'Orders'],
    M.slice(st.from, st.to + 1).map((x, i) => [
      month(D.months[st.from + i]).replace(' ', '\u00a0'),
      exact(x.sold),
      exact(x.back),
      exact(x.sold - x.back),
      exact(x.plain),
      int(x.orders),
    ]),
  );
}

const tick = (i, every) => {
  const m = +D.months[i].slice(5),
    y = D.months[i].slice(2, 4);
  return i % every ? '' : m === 1 || i === 0 ? `${MN[m - 1]} ${y}` : MN[m - 1];
};

function chart(M = months()) {
  const net = M.map(x => x.sold - x.back),
    gap = M.map((x, i) => x.plain - net[i]);
  let worst = st.from;
  for (let i = st.from; i <= st.to; i++) if (Math.abs(gap[i]) > Math.abs(gap[worst])) worst = i;
  columns($('c-month'), {
    v: net,
    mark: M.map(x => x.plain),
    axis,
    on: inTime,
    tick,
    tip: i => [
      month(D.months[i]) + (i === N - 1 ? ', 9 days only' : ''),
      [`${exact(net[i])} net sales`, `${exact(M[i].plain)} by a plain sum`, `Gap ${exact(Math.abs(gap[i]))}`, `${int(M[i].orders)} orders`],
    ],
    note:
      Math.abs(gap[worst]) > 500
        ? { i: worst, text: `${month(D.months[worst])}: plain sum ${full(Math.abs(gap[worst]))} too ${gap[worst] > 0 ? 'high' : 'low'}` }
        : null,
  });
  gaps($('c-gap'), {
    v: gap,
    on: inTime,
    tick,
    fmt: v => (v > 0 ? '+' : '') + short(v),
    tip: i => [month(D.months[i]), [`Plain sum ${exact(Math.abs(gap[i]))} too ${gap[i] > 0 ? 'high' : 'low'}`]],
  });
}

/* Customers grouped by the month of their first order, and how many came back later. */
function cohorts() {
  const first = new Map(),
    seen = new Map();
  each(D.cust, 4, (a, i) => {
    if (!(a[i + 3] > 0) || !inCountry(a[i + 1])) return;
    const u = a[i],
      m = a[i + 2];
    if (!first.has(u) || m < first.get(u)) first.set(u, m);
    if (!seen.has(u)) seen.set(u, new Set());
    seen.get(u).add(m);
  });
  const G = Array.from({ length: N }, () => Array(N).fill(0));
  for (const [u, f] of first) for (const m of seen.get(u)) G[f][m - f]++;
  const head = el('tr', {}, el('th', { text: 'First order', scope: 'col' }), el('th', { text: 'Customers', scope: 'col' }));
  for (let i = 1; i < N; i++) head.append(el('th', { text: i === 1 ? '1 month' : i, scope: 'col' }));
  const body = el('tbody');
  for (let f = 0; f < N - 1; f++) {
    if (!G[f][0]) continue;
    const row = el('tr', {}, el('th', { text: month(D.months[f]), scope: 'row' }), el('td', { text: int(G[f][0]) }));
    for (let j = 1; j < N; j++) {
      const cell = el('td');
      if (f + j < N) {
        const x = G[f][j] / G[f][0],
          p = Math.round(6 + 50 * Math.min(1, x / 0.5));
        cell.textContent = pct(x);
        cell.style.background = `color-mix(in srgb, var(--blue) ${p}%, var(--card))`;
        cell.title = `${G[f][j]} of ${G[f][0]} customers` + (f + j === N - 1 ? ', 9 days only' : '');
      }
      row.append(cell);
    }
    body.append(row);
  }
  $('c-cohort').replaceChildren(el('thead', {}, head), body);
}

fetch('/data/retail.json')
  .then(r => {
    if (!r.ok) throw r.status;
    return r.json();
  })
  .then(j => {
    D = j;
    N = j.months.length;
    st.to = N - 1;
    facts = unpack(j.facts);
    for (const id of ['f-from', 'f-to']) $(id).append(...j.months.map((m, i) => new Option(month(m), i)));
    $('f-to').value = N - 1;
    $('f-country').append(new Option('All countries', -1), ...j.countries.map((c, i) => new Option(c, i)));
    $('f-from').addEventListener('change', e => {
      st.from = +e.target.value;
      if (st.to < st.from) $('f-to').value = st.to = st.from;
      draw();
    });
    $('f-to').addEventListener('change', e => {
      st.to = +e.target.value;
      if (st.from > st.to) $('f-from').value = st.from = st.to;
      draw();
    });
    $('f-country').addEventListener('change', e => {
      st.country = +e.target.value;
      draw();
    });
    $('f-reset').addEventListener('click', () => {
      Object.assign(st, { from: 0, to: N - 1, country: -1 });
      $('f-from').value = 0;
      $('f-to').value = N - 1;
      $('f-country').value = -1;
      draw();
    });
    $('f-by').addEventListener('click', e => {
      const v = e.target.dataset.v;
      if (!v) return;
      st.by = v;
      for (const b of $('f-by').children) b.setAttribute('aria-pressed', String(b.dataset.v === v));
      draw();
    });
    $('load').hidden = true;
    $('board').hidden = false;
    draw();
    onResize($('c-month'), () => {
      hide();
      chart();
    });
  })
  .catch(() => {
    $('load').textContent = 'The sales data did not load. Refresh the page to try again.';
  });
