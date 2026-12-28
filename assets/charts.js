/* Small chart helpers shared by the dashboards on this site. No library, no tracking. */

if (!window.ready) document.head.append(Object.assign(document.createElement('script'), { src: '/assets/site.js?2' })); // the shared script did not arrive: ask again

export const $ = id => document.getElementById(id);
/** A data file. If it does not arrive it is asked for three times. */
export const json = async (url, left = 2) => {
  try {
    const r = await fetch(url);
    if (r.ok) return await r.json();
    throw new Error(r.status);
  } catch (e) {
    if (!left || !navigator.onLine) throw e;
    await new Promise(f => setTimeout(f, 500));
    return json(url, left - 1);
  }
};
export const MN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const month = m => `${MN[+m.slice(5) - 1]} ${m.slice(0, 4)}`;
export const pct = (x, d = 0) => (x * 100).toFixed(d) + '%';
export const int = n => Math.round(n).toLocaleString('en-GB');

export function el(tag, attrs = {}, ...kids) {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === 'text') e.textContent = v;
    else if (k === 'style') e.style.cssText = v;
    else e.setAttribute(k, v === true ? '' : v);
  }
  e.append(...kids.filter(k => k != null && k !== false));
  return e;
}

export function sv(tag, attrs = {}, text) {
  const e = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const k in attrs) if (attrs[k] != null) e.setAttribute(k, attrs[k]);
  if (text != null) e.textContent = text;
  return e;
}

/* The row of headline figures. --n is the longest one, so the stylesheet can make it fit. */
export function kpis(rows) {
  const box = $('kpis');
  box.style.setProperty('--n', Math.max(...rows.map(r => r[1].length)));
  box.replaceChildren(...rows.map(([a, b, c]) => el('div', {}, el('span', { text: a }), el('b', { text: b }), el('small', { text: c }))));
}

/* Money. Values are whole currency units. */
export function money(sym) {
  const sign = v => (v < 0 ? '−' : '');
  const full = v => sign(v) + sym + Math.round(Math.abs(v)).toLocaleString('en-GB');
  const exact = v => {
    const c = Math.round(Math.abs(v) * 100);
    return (c ? sign(v) : '') + sym + (c / 100).toLocaleString('en-GB', { minimumFractionDigits: 2 });
  };
  const short = v => {
    const a = Math.abs(v);
    if (a >= 1e9) return sign(v) + sym + (a / 1e9).toFixed(2) + 'B';
    if (a >= 1e6) return sign(v) + sym + (a / 1e6).toFixed(a >= 1e8 ? 0 : a >= 1e7 ? 1 : 2) + 'M';
    if (a >= 1e4) return sign(v) + sym + Math.round(a / 1e3) + 'k';
    return full(v);
  };
  const axis = v => {
    if (!v) return '0';
    const a = Math.abs(v),
      t = x => String(+x.toFixed(2));
    return sign(v) + sym + (a >= 1e9 ? t(a / 1e9) + 'B' : a >= 1e6 ? t(a / 1e6) + 'M' : a >= 1e3 ? t(a / 1e3) + 'k' : t(a));
  };
  return { full, exact, short, axis };
}

/* One tooltip for the page. It also opens on keyboard focus. */
const tip = el('div', { id: 'tip', hidden: true });
document.body.append(tip);
export const hide = () => {
  tip.hidden = true;
};
export function hover(node, head, lines = []) {
  const show = e => {
    tip.replaceChildren(el('b', { text: head }), ...lines.filter(Boolean).map(l => el('div', { text: l })));
    tip.hidden = false;
    const r = node.getBoundingClientRect();
    const x = e.clientX || r.left + r.width / 2,
      y = e.clientY || r.top;
    tip.style.left = Math.max(8, Math.min(innerWidth - tip.offsetWidth - 8, x + 14)) + 'px';
    tip.style.top = Math.max(8, y - tip.offsetHeight - 14) + 'px';
  };
  node.addEventListener('pointermove', show);
  node.addEventListener('pointerleave', hide);
  node.addEventListener('focus', show);
  node.addEventListener('blur', hide);
  return node;
}
document.addEventListener('scroll', hide, { passive: true });

export function ticks(hi, want = 4) {
  const raw = hi / want,
    mag = 10 ** Math.floor(Math.log10(raw || 1));
  const step = [1, 2, 2.5, 5, 10].map(x => x * mag).find(x => x >= raw);
  const out = [];
  for (let t = 0; t <= hi * 1.0001; t += step) out.push(t);
  return out;
}

/* A label under a column, kept inside the right edge. */
const below = (t, x, y, W) => sv('text', { x: Math.min(x, W - (t || '').length * 3.9), y, 'text-anchor': 'middle' }, t || '');

/* Columns, with an optional second value drawn as a line across each column.
   o: { v, mark, tick(i, every), label (its width), on(i), axis(v), tip(i), note: { i, text }, click(i) } */
export function columns(svg, o) {
  const W = svg.clientWidth,
    H = svg.clientHeight,
    N = o.v.length;
  if (!W || !N) return;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`); // on paper the drawing shrinks as a whole
  const L = 56,
    T = 30,
    B = H - 28;
  const hi = Math.max(1, ...o.v, ...(o.mark || []));
  const y = v => B - ((B - T) * Math.max(0, v)) / hi;
  const g = (W - L - (W < 500 ? 8 : 0)) / N,
    w = Math.min(44, g * (o.mark ? 0.62 : 0.7));
  svg.replaceChildren();
  for (const t of ticks(hi)) {
    svg.append(
      sv('line', { x1: L, x2: W, y1: y(t), y2: y(t), stroke: 'var(--line)' }),
      sv('text', { x: L - 10, y: y(t) + 5, 'text-anchor': 'end' }, o.axis(t)),
    );
  }
  const every = Math.ceil((o.label || 34) / g);
  o.v.forEach((v, i) => {
    const x = L + g * i + (g - w) / 2,
      on = !o.on || o.on(i);
    if (v > 0) svg.append(sv('rect', { x, y: y(v), width: w, height: B - y(v), fill: o.fill ? o.fill(i) : 'var(--blue)', opacity: on ? 1 : 0.25 }));
    if (o.mark && o.mark[i] > 0) {
      const m = y(o.mark[i]);
      svg.append(
        sv('line', { x1: x - g * 0.14, x2: x + w + g * 0.14, y1: m, y2: m, stroke: 'var(--ink)', 'stroke-width': 2.5, opacity: on ? 1 : 0.3 }),
      );
    }
    svg.append(below(o.tick(i, every), x + w / 2, H - 8, W));
    const [head, lines] = o.tip(i);
    const hit = sv('rect', {
      x: L + g * i,
      y: 0,
      width: g,
      height: B,
      fill: 'transparent',
      tabindex: 0,
      role: o.click ? 'button' : 'img',
      'aria-label': [head, ...lines].join('. '),
    });
    if (o.click) {
      const go = () => {
        o.click(i);
        svg.querySelectorAll('rect[tabindex]')[i].focus({ preventScroll: true });
        hide();
      };
      hit.style.cursor = 'pointer';
      hit.addEventListener('click', go);
      hit.addEventListener('keydown', e => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          go();
        }
      });
    }
    svg.append(hover(hit, head, lines));
  });
  if (o.note && o.note.i >= 0) {
    // Keep the label inside the chart and lift it above every column it would cover.
    const i = o.note.i,
      cx = L + g * i + g / 2,
      label = sv('text', { class: 'note' }, o.note.text);
    svg.append(label);
    let wide = label.getComputedTextLength();
    if (wide > W) {
      label.style.fontSize = `${Math.floor((150 * W) / wide) / 10}px`;
      wide = W;
    }
    const a = Math.max(0, Math.min(W - wide, cx > W * 0.6 ? cx + 4 - wide : cx - 4)),
      b = a + wide;
    const peak = k => Math.min(y(o.v[k]), o.mark ? y(o.mark[k]) : B);
    let low = B;
    for (let k = 0; k < N; k++) if (L + g * (k + 1) > a && L + g * k < b) low = Math.min(low, peak(k));
    const base = Math.max(16, low - 14);
    if (peak(i) - base > 24) svg.append(sv('path', { d: `M${cx} ${peak(i) - 6}V${base + 7}`, stroke: 'var(--red)', 'stroke-width': 2 }));
    label.setAttribute('x', a);
    label.setAttribute('y', base);
  }
}

/* Bars above and below a zero line: red is too high, blue is too low.
   o: { v, tick(i, every), on(i), fmt(v), tip(i) } */
export function gaps(svg, o) {
  const W = svg.clientWidth,
    H = svg.clientHeight,
    N = o.v.length;
  if (!W || !N) return;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`); // on paper the drawing shrinks as a whole
  const L = 56,
    T = 24,
    B = H - 46,
    hi = Math.max(1, ...o.v.map(Math.abs));
  const up = Math.max(0, ...o.v),
    down = Math.max(0, ...o.v.map(v => -v)),
    zero = T + ((B - T) * up) / (up + down || 1);
  const k = (B - T) / (up + down || 1),
    g = (W - L - (W < 500 ? 8 : 0)) / N,
    w = Math.min(44, g * 0.62),
    every = Math.ceil(34 / g);
  svg.replaceChildren(sv('text', { x: L - 10, y: zero + 5, 'text-anchor': 'end' }, '0'));
  o.v.forEach((v, i) => {
    const x = L + g * i + (g - w) / 2,
      h = Math.abs(v) * k,
      on = !o.on || o.on(i);
    svg.append(
      sv('rect', { x, y: v > 0 ? zero - h : zero, width: w, height: h, fill: v > 0 ? 'var(--red)' : 'var(--blue)', opacity: on ? 1 : 0.25 }),
    );
    if (Math.abs(v) >= hi * 0.2 && g > 52)
      svg.append(sv('text', { x: x + w / 2, y: v > 0 ? zero - h - 7 : zero + h + 17, 'text-anchor': 'middle', class: 'val' }, o.fmt(v)));
    svg.append(below(o.tick(i, every), x + w / 2, H - 6, W));
    const [head, lines] = o.tip(i);
    svg.append(
      hover(
        sv('rect', {
          x: L + g * i,
          y: 0,
          width: g,
          height: H - 24,
          fill: 'transparent',
          tabindex: 0,
          role: 'img',
          'aria-label': [head, ...lines].join('. '),
        }),
        head,
        lines,
      ),
    );
  });
  svg.append(sv('line', { x1: L, x2: W, y1: zero, y2: zero, stroke: 'var(--ink)', 'stroke-width': 1.5 }));
}

/* One bar per row, split into parts that add up to 100%.
   rows: { name, total, parts: [value, ...], tip } */
export function shares(box, rows, colors, fmt) {
  box.replaceChildren(
    ...rows.map(r => {
      const bar = el(
        'i',
        { class: 'split' },
        ...r.parts.map((p, i) => el('u', { style: `width:${r.total ? (p / r.total) * 100 : 0}%;background:${colors[i]}` })),
      );
      return hover(el('div', { tabindex: 0 }, el('span', { text: r.name }), bar, el('b', { text: r.end ?? fmt(r.total) })), r.name, r.tip);
    }),
  );
}

/* Ranked bars. A row can carry a second value, drawn as a line, and a click. */
export function bars(box, rows, color = 'var(--blue)') {
  const hi = Math.max(1, ...rows.flatMap(r => [r.v, r.mark || 0]));
  box.replaceChildren(
    ...rows.map(r => {
      const n = el(
        r.click ? 'button' : 'div',
        {
          type: r.click && 'button',
          tabindex: r.click ? null : 0,
          class: r.dim ? 'dim' : null,
          'aria-pressed': r.click ? String(!!r.on) : null,
          'data-k': r.key,
        },
        el('span', { text: r.name }),
        el(
          'i',
          {},
          el('u', { style: `width:${(Math.max(0, r.v) / hi) * 100}%;background:${r.color || color}` }),
          r.mark != null && el('s', { style: `inset-inline-start:${(r.mark / hi) * 100}%` }),
        ),
        el('b', { text: r.end }),
      );
      if (r.click)
        n.addEventListener('click', () => {
          hide();
          r.click();
        });
      return hover(n, r.name, r.tip);
    }),
  );
}

/* A year calendar: one square per day, one column per week. */
export function calendar(svg, { start, v, hi, unit }) {
  const day0 = new Date(start + 'T00:00:00Z'),
    lead = (day0.getUTCDay() + 6) % 7;
  const weeks = Math.ceil((v.length + lead) / 7),
    L = 38,
    T = 22;
  const W = Math.max(svg.parentNode.clientWidth, L + weeks * 9),
    c = (W - L) / weeks;
  svg.setAttribute('width', W);
  svg.setAttribute('height', T + c * 7 + 2);
  svg.setAttribute('viewBox', `0 0 ${W} ${T + c * 7 + 2}`);
  svg.replaceChildren(
    ...[
      ['Mon', 0],
      ['Wed', 2],
      ['Fri', 4],
      ['Sun', 6],
    ].map(([t, r]) => sv('text', { x: 0, y: T + c * r + c * 0.8 }, t)),
  );
  let last = '';
  v.forEach((n, i) => {
    const d = new Date(+day0 + i * 864e5),
      k = i + lead,
      x = L + Math.floor(k / 7) * c,
      y = T + (k % 7) * c;
    const m = `${MN[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
    if (m !== last && d.getUTCDate() <= 7 && k % 7 === 0) {
      if (d.getUTCMonth() % 2 === 0) svg.append(sv('text', { x, y: 12 }, d.getUTCMonth() === 0 || !last ? m : MN[d.getUTCMonth()]));
      last = m;
    }
    const p = Math.round(4 + 96 * Math.min(1, n / hi) ** 2.2);
    const r = sv('rect', { x: x + 0.75, y: y + 0.75, width: c - 1.5, height: c - 1.5, fill: `color-mix(in oklab, var(--blue) ${p}%, var(--card))` });
    svg.append(
      hover(r, `${n} ${unit}`, [d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })]),
    );
  });
}

/* Table view of a chart, for screen readers and for copying. */
export function table(node, head, rows) {
  node.replaceChildren(
    el('thead', {}, el('tr', {}, ...head.map((h, i) => el('th', { text: h, class: i ? 'r' : null, scope: 'col' })))),
    el('tbody', {}, ...rows.map(r => el('tr', {}, ...r.map((c, i) => el('td', { text: c, class: i ? 'r' : null }))))),
  );
}

/* Redraw when the page is resized, without redrawing twice in one frame. */
export function onResize(node, draw) {
  let w = 0;
  new ResizeObserver(() => {
    if (node.clientWidth !== w) {
      w = node.clientWidth;
      draw();
    }
  }).observe(node);
}
