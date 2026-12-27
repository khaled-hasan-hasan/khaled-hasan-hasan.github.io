import { $, el, kpis, pct, money, columns, bars, table, onResize, hide } from './charts.js';

const { full, short, axis } = money('$');
const fy = y => `${y - 1}-${String(y).slice(2)}`;
let D, cells;
const st = { type: 'overtime', year: 0, dept: -1 };
const wanted = t => st.type === 'all' || t === 0;
const over = (budget, spent) => (budget ? spent / budget - 1 : 0);
const word = v => (v < 0 ? 'under' : 'over');
// The gap between the two amounts as they are shown, so every line adds up.
const gapOf = (budget, spent) => Math.round(spent) - Math.round(budget);

/* pay is a flat list of [year, department, type, budget, spent], in cents */
function read() {
  const out = D.years.map(() => D.codes.map(() => [0, 0]));
  for (let i = 0; i < D.pay.length; i += 5) {
    if (!wanted(D.pay[i + 2])) continue;
    const c = out[D.pay[i]][D.pay[i + 1]];
    c[0] += D.pay[i + 3] / 100;
    c[1] += D.pay[i + 4] / 100;
  }
  return out;
}
const sum = row => (st.dept < 0 ? row : [row[st.dept]]).reduce((a, c) => [a[0] + c[0], a[1] + c[1]], [0, 0]);

function draw() {
  cells = read();
  const [budget, spent] = sum(cells[st.year]),
    gap = gapOf(budget, spent),
    who = st.dept < 0 ? 'All departments' : D.names[st.dept],
    what = st.type === 'all' ? 'Pay and benefits' : 'Overtime';
  kpis([
    ['Budget', full(budget), `${what}, ${fy(D.years[st.year])}`],
    ['Spent', full(spent), who],
    [gap < 0 ? 'Under budget' : 'Over budget', full(Math.abs(gap)), 'Spent minus the adopted budget'],
    [
      'As a share of budget',
      budget ? pct(Math.abs(over(budget, spent)), 1) : '–',
      budget ? `${word(gap)} the adopted budget` : 'No budget to compare with',
    ],
  ]);
  $('y-title').textContent = `${what}, ${st.dept < 0 ? 'all departments' : who}`;
  chart();

  const list = cells[st.year].map(([b, s], i) => ({ i, b, s, gap: gapOf(b, s) })).filter(d => d.b || d.s);
  const top = [...list].sort((a, b) => b.s - a.s).slice(0, 10);
  if (st.dept >= 0 && !top.some(d => d.i === st.dept)) top.push(list.find(d => d.i === st.dept) || { i: st.dept, b: 0, s: 0, gap: 0 });
  bars(
    $('c-dept'),
    top.map(d => ({
      name: D.names[d.i],
      v: d.s,
      mark: d.b,
      end: (d.gap < 0 ? '−' : '+') + short(Math.abs(d.gap)),
      key: d.i,
      on: st.dept === d.i,
      dim: st.dept >= 0 && st.dept !== d.i,
      tip: [`${full(d.s)} spent`, `${full(d.b)} budget`, `${full(Math.abs(d.gap))} ${word(d.gap)}`],
      click: () => {
        st.dept = st.dept === d.i ? -1 : d.i;
        $('f-dept').value = st.dept;
        draw();
        $('c-dept').querySelector(`[data-k="${d.i}"]`)?.focus({ preventScroll: true });
        hide();
      },
    })),
  );
  heat(top.map(d => d.i));
  table(
    $('t-dept'),
    ['Department', 'Budget', 'Spent', 'Gap', 'Share'],
    [...list]
      .sort((a, b) => b.gap - a.gap)
      .map(d => [
        D.names[d.i],
        full(d.b),
        full(d.s),
        full(d.gap),
        d.b
          ? pct(over(d.b, d.s), 1)
              .replace(/^-(?!0\.0%)/, '−')
              .replace('-', '')
          : '–',
      ]),
  );
}

function chart() {
  const v = cells.map(sum),
    [b, s] = v[st.year];
  columns($('c-year'), {
    v: v.map(x => x[1]),
    mark: v.map(x => x[0]),
    axis,
    on: i => i === st.year,
    tick: i => ($('c-year').clientWidth > 520 ? fy(D.years[i]) : i % 2 ? fy(D.years[i]).slice(2) : ''),
    tip: i => [fy(D.years[i]), [`${full(v[i][1])} spent`, `${full(v[i][0])} budget`, `${full(Math.abs(gapOf(...v[i])))} ${word(gapOf(...v[i]))}`]],
    note: b && Math.abs(s - b) > 0 ? { i: st.year, text: `${fy(D.years[st.year])}: ${pct(Math.abs(over(b, s)))} ${word(s - b)}` } : null,
    click: i => {
      st.year = i;
      $('f-year').value = i;
      draw();
    },
  });
}

/* How far each department was from its budget, year by year. */
function heat(ids) {
  const head = el(
    'tr',
    {},
    el('th', { text: 'Department', scope: 'col' }),
    ...D.years.map(y => el('th', { text: fy(y).slice(2), scope: 'col', 'aria-label': fy(y) })),
  );
  const body = el('tbody');
  for (const i of ids) {
    const row = el('tr', {}, el('th', { text: D.names[i], scope: 'row' }));
    D.years.forEach((y, k) => {
      const [b, s] = cells[k][i],
        o = over(b, s),
        cell = el('td', {
          text: b ? (Math.abs(o) < 0.005 ? '0%' : (o > 0 ? '+' : '−') + pct(Math.abs(o))) : '–',
          title: `${full(s)} spent, ${full(b)} budget`,
        });
      const strength = Math.round(8 + 52 * Math.min(1, Math.abs(o) / (st.type === 'all' ? 0.15 : 1.5)));
      if (b && Math.abs(o) >= 0.005) cell.style.background = `color-mix(in srgb, var(${o > 0 ? '--red' : '--blue'}) ${strength}%, var(--card))`;
      row.append(cell);
    });
    body.append(row);
  }
  $('c-heat').replaceChildren(el('thead', {}, head), body);
}

fetch('/data/budget.json')
  .then(r => {
    if (!r.ok) throw r.status;
    return r.json();
  })
  .then(j => {
    D = j;
    st.year = j.years.indexOf(2024);
    $('f-year').append(...j.years.map((y, i) => new Option(fy(y), i)));
    $('f-year').value = st.year;
    const byName = j.names.map((n, i) => [n, i]).sort((a, b) => a[0].localeCompare(b[0]));
    $('f-dept').append(new Option('All departments', -1), ...byName.map(([n, i]) => new Option(n, i)));
    $('f-type').addEventListener('click', e => {
      const v = e.target.dataset.v;
      if (!v) return;
      st.type = v;
      for (const b of $('f-type').children) b.setAttribute('aria-pressed', String(b.dataset.v === v));
      draw();
    });
    $('f-year').addEventListener('change', e => {
      st.year = +e.target.value;
      draw();
    });
    $('f-dept').addEventListener('change', e => {
      st.dept = +e.target.value;
      draw();
    });
    $('load').hidden = true;
    $('board').hidden = false;
    draw();
    onResize($('c-year'), () => {
      hide();
      chart();
    });
  })
  .catch(() => {
    $('load').textContent = 'The budget data did not load. Refresh the page to try again.';
  });
