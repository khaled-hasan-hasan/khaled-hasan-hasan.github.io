import { $, el, kpis, month, MN, pct, int, money, columns, shares, bars, calendar, table, onResize, hide } from './charts.js';

const { full, exact, short, axis } = money('€');
const NAME = {
  'Online TA': 'Online travel sites',
  'Offline TA/TO': 'Travel agents, tour operators',
  Direct: 'Direct',
  Groups: 'Groups',
  Corporate: 'Companies',
  Aviation: 'Airlines',
  Complementary: 'Free stays',
  Undefined: 'Not recorded',
};
const BANDS = ['3 days or less', '4 to 7 days', '8 to 14 days', '15 to 30 days', '31 to 60 days', 'Over 60 days'];
const HOTELS = ['City hotel', 'Resort hotel'];
let D, N, A;
const st = { hotel: 1, by: 'arrival', from: 0, to: 0, ch: -1 };

const each = (flat, width, fn) => {
  for (let i = 0; i < flat.length; i += width) fn(flat, i);
};
const inHotel = h => st.hotel < 0 || h === st.hotel;
const inCh = c => st.ch < 0 || c === st.ch;
const inTime = m => m >= st.from && m <= st.to;

function months() {
  const arrival = Array(N).fill(0),
    night = Array(N).fill(0),
    nights = Array(N).fill(0),
    arrNights = Array(N).fill(0);
  each(D.fate, 7, (f, i) => {
    if (inHotel(f[i]) && inCh(f[i + 2]) && f[i + 3] === 0) {
      arrival[f[i + 1]] += f[i + 6] / 100;
      arrNights[f[i + 1]] += f[i + 5];
    }
  });
  each(D.night, 5, (f, i) => {
    if (inHotel(f[i]) && inCh(f[i + 2])) {
      night[f[i + 1]] += f[i + 4] / 100;
      nights[f[i + 1]] += f[i + 3];
    }
  });
  return { arrival, night, nights, arrNights };
}
const total = v => v.slice(st.from, st.to + 1).reduce((a, b) => a + b, 0);

function draw() {
  const M = months(),
    main = M[st.by],
    other = M[st.by === 'night' ? 'arrival' : 'night'];
  const rev = total(main),
    gap = rev - total(other),
    n = total(st.by === 'night' ? M.nights : M.arrNights);

  // What became of booked money, by channel
  const ch = D.channels.map(() => [0, 0, 0]);
  each(D.fate, 7, (f, i) => {
    if (inHotel(f[i]) && inTime(f[i + 1])) ch[f[i + 2]][f[i + 3]] += f[i + 6] / 100;
  });
  const pick = ch.filter((_, i) => inCh(i)),
    sum = k => pick.reduce((a, c) => a + c[k], 0);
  const booked = sum(0) + sum(1) + sum(2),
    lost = sum(1) + sum(2);

  const otherName = st.by === 'night' ? 'by arrival date' : 'by night slept';
  kpis([
    ['Revenue', full(rev), Math.abs(gap) < 0.5 ? `Same ${otherName}` : `${full(Math.abs(gap))} ${gap < 0 ? 'less' : 'more'} than ${otherName}`],
    ['Never arrived', full(lost), booked ? `${pct(lost / booked)} of ${short(booked)} booked` : ''],
    ['Average rate per night', n ? '€' + (rev / n).toFixed(2) : '–', 'Revenue divided by nights'],
    ['Nights slept', int(n), HOTELS[st.hotel] || 'Both hotels'],
  ]);

  chart(M);

  const names = D.channels.map(c => NAME[c]);
  shares(
    $('c-fate'),
    ch
      .map((c, i) => ({ i, c, t: c[0] + c[1] + c[2] }))
      .filter(x => x.t > 1000 && inCh(x.i))
      .sort((a, b) => b.t - a.t)
      .map(({ i, c, t }) => ({
        name: names[i],
        total: t,
        parts: c,
        end: pct(c[0] / t),
        tip: [`${full(t)} booked`, `${full(c[0])} stayed`, `${full(c[1])} cancelled`, `${full(c[2])} did not show up`],
      })),
    ['var(--blue)', 'var(--red)', 'var(--ink)'],
    short,
  );

  const nb = BANDS.map(() => [0, 0]);
  each(D.notice, 6, (f, i) => {
    if (inHotel(f[i]) && inTime(f[i + 1]) && inCh(f[i + 2])) {
      nb[f[i + 3]][0] += f[i + 4];
      nb[f[i + 3]][1] += f[i + 5] / 100;
    }
  });
  const nt = nb.reduce((a, b) => a + b[1], 0);
  bars(
    $('c-notice'),
    nb.map(([k, v], i) => ({
      name: BANDS[i],
      v,
      end: short(v),
      color: i < 2 ? 'var(--red)' : 'var(--grey)',
      tip: [`${full(v)} cancelled`, `${int(k)} bookings`, nt ? pct(v / nt) + ' of cancelled value' : ''],
    })),
  );

  calendars();
  table(
    $('t-month'),
    ['Month', 'By arrival date', 'By night slept', 'Gap'],
    D.months.slice(st.from, st.to + 1).map((m, k) => {
      const i = st.from + k;
      return [month(m).replace(' ', '\u00a0'), exact(M.arrival[i]), exact(M.night[i]), exact(M.arrival[i] - M.night[i])];
    }),
  );
}

function chart(M = months()) {
  const main = M[st.by],
    other = M[st.by === 'night' ? 'arrival' : 'night'];
  // Point at the month where the two reports disagree most, among full months.
  let worst = -1;
  for (let i = Math.max(1, st.from); i <= Math.min(A - 1, st.to); i++) {
    const g = k => Math.abs(M.arrival[k] - M.night[k]) / Math.max(1, M.night[k]);
    if (M.night[i] > 20000 && (worst < 0 || g(i) > g(worst))) worst = i;
  }
  const d = worst < 0 ? 0 : M.arrival[worst] - M.night[worst];
  columns($('c-month'), {
    v: main,
    mark: other,
    axis,
    on: i => inTime(i),
    label: 52,
    tick: (i, every) => {
      const m = +D.months[i].slice(5);
      return every <= 1
        ? m === 1
          ? `Jan ${D.months[i].slice(2, 4)}`
          : MN[m - 1]
        : i % Math.max(3, every) === 0
          ? `${MN[m - 1]} ${D.months[i].slice(2, 4)}`
          : '';
    },
    tip: i => [
      month(D.months[i]),
      [`${exact(M.arrival[i])} by arrival date`, `${exact(M.night[i])} by night slept`, `Gap ${exact(Math.abs(M.arrival[i] - M.night[i]))}`],
    ],
    note: Math.abs(d) > 1000 ? { i: worst, text: `${month(D.months[worst])}: ${full(Math.abs(d))} apart` } : null,
  });
}

function calendars() {
  const box = $('c-days'),
    show = st.hotel < 0 ? [0, 1] : [st.hotel];
  box.replaceChildren(
    ...show.map(h => {
      const v = D.rooms[h].slice(0, 793),
        hi = Math.max(...v),
        s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      s.setAttribute('role', 'img');
      s.setAttribute('aria-label', `${HOTELS[h]}: rooms occupied each night, at most ${hi}`);
      const wrap = el('div', { class: 'scroll', tabindex: 0 }, s);
      const fig = el('div', {}, el('p', { class: 's', text: `${HOTELS[h]}. The fullest night had ${hi} rooms occupied.` }), wrap);
      requestAnimationFrame(() => calendar(s, { start: D.start, v, hi, unit: 'rooms occupied' }));
      return fig;
    }),
  );
}

function press(group, value) {
  for (const b of $(group).children) b.setAttribute('aria-pressed', String(b.dataset.v === value));
}

fetch('/data/hotel.json')
  .then(r => {
    if (!r.ok) throw r.status;
    return r.json();
  })
  .then(j => {
    D = j;
    N = j.months.length;
    A = j.arrivals;
    st.to = N - 1;
    for (const id of ['f-from', 'f-to']) $(id).append(...j.months.map((m, i) => new Option(month(m), i)));
    $('f-to').value = N - 1;
    $('f-ch').append(new Option('All channels', -1), ...j.channels.slice(0, 5).map((c, i) => new Option(NAME[c], i)));
    $('f-hotel').addEventListener('click', e => {
      const v = e.target.dataset.v;
      if (v == null) return;
      st.hotel = +v;
      press('f-hotel', v);
      draw();
    });
    $('f-by').addEventListener('click', e => {
      const v = e.target.dataset.v;
      if (v == null) return;
      st.by = v;
      press('f-by', v);
      draw();
    });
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
    $('f-ch').addEventListener('change', e => {
      st.ch = +e.target.value;
      draw();
    });
    $('load').hidden = true;
    $('board').hidden = false;
    draw();
    onResize($('c-month'), () => {
      hide();
      chart();
      calendars();
    });
  })
  .catch(() => {
    $('load').textContent = 'The booking data did not load. Refresh the page to try again.';
  });
