/* Compares two table exports in the browser. The files a visitor adds are never sent anywhere. */
const Compare = {
  parse(text) {
    text = text.replace(/^\uFEFF/, '');
    const m = /^sep=(.)\r?\n/i.exec(text);
    if (m) text = text.slice(m[0].length);
    const first = text.split(/\r?\n/).find(l => l.trim()) || '',
      count = d => {
        let n = 0,
          q = false;
        for (const c of first) {
          if (c === '"') q = !q;
          else if (c === d && !q) n++;
        }
        return n;
      };
    const d = m ? m[1] : ['\t', ';', ',', '|'].map(x => [count(x), x]).sort((a, b) => b[0] - a[0])[0][1];
    const rows = [];
    let r = [],
      f = '',
      q = false;
    for (let i = 0; i < text.length; i++) {
      const c = text[i];
      if (q) {
        if (c === '"') {
          if (text[i + 1] === '"') {
            f += '"';
            i++;
          } else q = false;
        } else f += c;
      } else if (c === '"' && f === '') q = true;
      else if (c === d) {
        r.push(f);
        f = '';
      } else if (c === '\n' || c === '\r') {
        if (c === '\r' && text[i + 1] === '\n') i++;
        r.push(f);
        rows.push(r);
        r = [];
        f = '';
      } else f += c;
    }
    if (f !== '' || r.length) {
      r.push(f);
      rows.push(r);
    }
    const body = rows.filter(x => x.some(v => v.trim()));
    if (!body.length) return { cols: [], rows: [] };
    const seen = {},
      cols = body[0].map((h, i) => {
        h = h.trim() || `Column ${i + 1}`;
        seen[h] = (seen[h] || 0) + 1;
        return seen[h] > 1 ? `${h} (${seen[h]})` : h;
      });
    return { cols, rows: body.slice(1).map(x => cols.map((_, i) => (x[i] ?? '').trim())) };
  },
  num(v, dec = '.') {
    let s = String(v).trim();
    if (!s) return null;
    s = s
      .replace(/[\u0660-\u0669]/g, c => c.charCodeAt(0) - 0x660)
      .replace(/\u066B/g, dec)
      .replace(/[\u066C\s\u00A0\u202F'’]/g, '')
      .replace(/[\u2212\u2013]/g, '-');
    let neg = false,
      p = false;
    if (/^\(.*\)$/.test(s)) {
      neg = true;
      s = s.slice(1, -1);
    }
    s = s.replace(/^([-+]?)(?:[$€£¥]|USD|EUR|GBP|EGP|SAR|AED)|(?:[$€£¥]|USD|EUR|GBP|EGP|SAR|AED)$/gi, '$1');
    if (s.startsWith('(') && s.endsWith(')')) {
      neg = true;
      s = s.slice(1, -1);
    }
    if (s.endsWith('%')) {
      p = true;
      s = s.slice(0, -1);
    }
    const t = dec === ',' ? '.' : ',';
    const re = dec === ',' ? /^[-+]?(\d+|\d{1,3}(\.\d{3})+)?(,\d+)?(e[-+]?\d+)?$/i : /^[-+]?(\d+|\d{1,3}(,\d{2,3})*,\d{3})?(\.\d+)?(e[-+]?\d+)?$/i;
    if (!/\d/.test(s) || !re.test(s)) return null;
    s = s.split(t).join('').replace(',', '.');
    const n = Number(s);
    return Number.isFinite(n) ? (neg ? -n : n) / (p ? 100 : 1) : null;
  },
  isNum(t, c, dec) {
    let n = 0,
      bad = 0;
    for (const r of t.rows) {
      if (r[c] === '') continue;
      Compare.num(r[c], dec) === null ? bad++ : n++;
    }
    return n > 0 && bad <= n * 0.02;
  },
  looksId(t, c) {
    return /(^|[\s_-])(id|no|number|code|key|year|month|date|zip|phone)$/i.test(t.cols[c]) || /(Id|ID|No|Code|Key)$/.test(t.cols[c]);
  },
  run(A, B, keys, vals, tol, dec) {
    const side = t => {
      const ki = keys.map(k => t.cols.indexOf(k)),
        vi = vals.map(v => t.cols.indexOf(v)),
        m = new Map();
      let dup = 0,
        bad = 0;
      const tot = vals.map(() => 0);
      for (const r of t.rows) {
        const kv = ki.map(i => r[i]),
          id = JSON.stringify(kv.map(x => x.toLowerCase().replace(/\s+/g, ' ')));
        let e = m.get(id);
        if (e) {
          dup++;
          e.n++;
        } else m.set(id, (e = { k: kv, n: 1, v: vals.map(() => null) }));
        vi.forEach((i, j) => {
          const x = Compare.num(r[i], dec);
          if (x === null) {
            if (r[i] !== '') bad++;
            return;
          }
          e.v[j] = (e.v[j] ?? 0) + x;
          tot[j] += x;
        });
      }
      return { m, dup, bad, tot };
    };
    const a = side(A),
      b = side(B),
      onlyA = [],
      onlyB = [],
      diff = [];
    let same = 0;
    const eq = (x, y) => (x === null) === (y === null) && (x === null || Math.abs(x - y) <= tol + 1e-9 * Math.max(1, Math.abs(x), Math.abs(y)));
    for (const [id, e] of a.m) {
      const f = b.m.get(id);
      if (!f) onlyA.push(e);
      else if (e.v.every((x, j) => eq(x, f.v[j]))) same++;
      else diff.push({ k: e.k, a: e.v, b: f.v, na: e.n, nb: f.n });
    }
    for (const [id, f] of b.m) if (!a.m.has(id)) onlyB.push(f);
    const gap = d => Math.max(...d.a.map((x, j) => Math.abs((x ?? 0) - (d.b[j] ?? 0))));
    diff.sort((x, y) => gap(y) - gap(x));
    return {
      same,
      onlyA,
      onlyB,
      diff,
      dupA: a.dup,
      dupB: b.dup,
      badA: a.bad,
      badB: b.bad,
      totA: a.tot,
      totB: b.tot,
      rowsA: A.rows.length,
      rowsB: B.rows.length,
      ok: vals.map((_, j) => eq(a.tot[j], b.tot[j])),
    };
  },
  csv(R, keys, vals) {
    const q = v => {
        v = v == null ? '' : String(v);
        if (/^[=+\-@\t]/.test(v) && !/^-?\d+(\.\d+)?(e[-+]?\d+)?$/i.test(v)) v = "'" + v;
        return /[",\r\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
      },
      rd = x => (x == null ? '' : +x.toFixed(6));
    const L = [['Result', ...keys, ...vals.flatMap(v => [v + ' old', v + ' new', v + ' gap'])]];
    for (const d of R.diff)
      L.push(['Different value', ...d.k, ...vals.flatMap((_, j) => [rd(d.a[j]), rd(d.b[j]), rd((d.b[j] ?? 0) - (d.a[j] ?? 0))])]);
    for (const e of R.onlyA) L.push(['Only in old', ...e.k, ...vals.flatMap((_, j) => [rd(e.v[j]), '', ''])]);
    for (const e of R.onlyB) L.push(['Only in new', ...e.k, ...vals.flatMap((_, j) => ['', rd(e.v[j]), ''])]);
    return '\uFEFF' + L.map(r => r.map(q).join(',')).join('\r\n');
  },
};
if (typeof module !== 'undefined') module.exports = Compare;
if (typeof document !== 'undefined') {
  const $ = i => document.getElementById(i),
    el = (t, x, c) => {
      const e = document.createElement(t);
      if (x != null) e.textContent = x;
      if (c) e.className = c;
      return e;
    },
    n0 = x => x.toLocaleString('en-GB').replace('-', '−'),
    fmt = (x, d = 0) =>
      x == null
        ? 'blank'
        : x
            .toLocaleString('en-GB', { minimumFractionDigits: d, maximumFractionDigits: 2 })
            .replace(/^-(?=0(\.0+)?$)/, '')
            .replace('-', '−'),
    pl = (n, s) => `${n0(n)} ${s}${n === 1 ? '' : 's'}`;
  const T = { a: null, b: null },
    from = { a: '', b: '' };
  let sample = false;
  /* Opens with a real example: a UK shop's sales by country, before and after clean-up. */
  async function example() {
    const get = f =>
        fetch(f).then(r => {
          if (!r.ok) throw r.status;
          return r.text();
        }),
      [a, b] = await Promise.all([get('/data/example-plain-sum.csv'), get('/data/example-checked.csv')]);
    if (T.a || T.b) return;
    T.a = Compare.parse(a);
    T.b = Compare.parse(b);
    from.a = 'Example, plain sum';
    from.b = 'Example, checked sales';
    sample = true;
    setup();
  }
  const picked = id => [...$(id).querySelectorAll('input:checked')].map(i => i.value);
  function note() {
    for (const s of ['a', 'b'])
      $('n-' + s).textContent = T[s] ? `${from[s]}: ${pl(T[s].rows.length, 'row')}, ${pl(T[s].cols.length, 'column')}` : 'No file yet';
  }
  function setup() {
    note();
    if (!T.a || !T.b) {
      $('keys').lastElementChild.replaceChildren();
      $('vals').lastElementChild.replaceChildren();
      $('out').replaceChildren(el('p', `Now add the ${T.a ? 'new' : 'old'} report.`));
      return;
    }
    const dec = $('dec').value,
      cols = T.a.cols.filter(c => T.b.cols.includes(c)),
      isV = c => {
        const i = T.a.cols.indexOf(c),
          j = T.b.cols.indexOf(c);
        return Compare.isNum(T.a, i, dec) && Compare.isNum(T.b, j, dec);
      };
    const nums = cols.filter(isV),
      val = nums.filter(c => !Compare.looksId(T.a, T.a.cols.indexOf(c))),
      key = cols.filter(c => !val.includes(c));
    const fill = (id, list, on) =>
      $(id).lastElementChild.replaceChildren(
        ...list.map(c => {
          const l = el('label', null, 'chip'),
            i = el('input');
          i.type = 'checkbox';
          i.value = c;
          i.checked = on.includes(c);
          l.append(i, el('span', c));
          return l;
        }),
      );
    fill('keys', cols, key);
    fill('vals', nums, val);
    go();
  }
  function table(head, rows) {
    const w = el('div', null, 'scroll'),
      t = el('table'),
      h = el('tr');
    head.forEach(([x, r]) => h.append(el('th', x, r ? 'r' : '')));
    const th = el('thead');
    th.append(h);
    const b = el('tbody');
    for (const r of rows) {
      const tr = el('tr');
      r.forEach((c, i) => tr.append(el('td', Array.isArray(c) ? c[0] : c, (head[i][1] ? 'r' : '') + (Array.isArray(c) && c[1] ? ' gap' : ''))));
      b.append(tr);
    }
    t.append(th, b);
    w.append(t);
    w.tabIndex = 0;
    return w;
  }
  function go() {
    const o = $('out');
    if (!T.a || !T.b) return;
    const vals = picked('vals'),
      keys = picked('keys').filter(k => !vals.includes(k)),
      dec = $('dec').value,
      tol = Math.max(0, +$('tol').value || 0);
    o.replaceChildren();
    const common = T.a.cols.filter(c => T.b.cols.includes(c));
    if (!common.length) {
      o.append(
        el('h2', 'The two files share no column names'),
        el('p', 'Give the matching columns the same heading in both files, then load them again.'),
      );
      return;
    }
    if (!keys.length || !vals.length) {
      o.append(
        el('h2', !keys.length ? 'Pick at least one column to match rows by' : 'Pick at least one number to compare'),
        el('p', !keys.length ? 'Use the columns that name a row, such as month and region.' : 'Only columns with numbers in both files are listed.'),
      );
      return;
    }
    const R = Compare.run(T.a, T.b, keys, vals, tol, dec),
      dg = vals.map((_, j) =>
        [R.totA[j], R.totB[j], ...R.diff.flatMap(d => [d.a[j], d.b[j]])].some(x => x != null && Math.abs(x - Math.round(x)) > 1e-6) ? 2 : 0,
      ),
      bad = R.diff.length + R.onlyA.length + R.onlyB.length;
    o.append(
      el('h2', bad ? `${pl(bad, 'row')} ${bad === 1 ? 'does' : 'do'} not match` : 'Every row matches'),
      el(
        'p',
        `${pl(R.same, 'row')} ${R.same === 1 ? 'agrees' : 'agree'}. ${pl(R.diff.length, 'row')} with a different value, ${n0(R.onlyA.length)} only in the old report, ${n0(R.onlyB.length)} only in the new one.`,
      ),
    );
    if (sample)
      o.append(
        el(
          'p',
          'This is a real example: sales by country at a UK online shop, before and after clean-up. Add your own files above to replace it.',
          's',
        ),
      );
    const w = [];
    if (R.dupA || R.dupB)
      w.push(
        `Some rows share the same key (${n0(R.dupA)} extra in old, ${n0(R.dupB)} in new). Their numbers were added together. If that is not what you want, add another column to match by.`,
      );
    if (R.badA || R.badB)
      w.push(
        `${pl(R.badA + R.badB, 'cell')} could not be read as a number and ${R.badA + R.badB === 1 ? 'was' : 'were'} left out. Check the decimals setting.`,
      );
    const miss = [
      ...T.a.cols.filter(c => !common.includes(c)).map(c => c + ' (old only)'),
      ...T.b.cols.filter(c => !common.includes(c)).map(c => c + ' (new only)'),
    ];
    if (miss.length) w.push('Columns found in one file only: ' + miss.join(', ') + '.');
    for (const x of w) o.append(el('p', x, 'warn'));
    o.append(
      el('h3', 'Totals'),
      table(
        [['Number'], ['Old', 1], ['New', 1], ['Gap', 1]],
        [
          ['Rows', n0(R.rowsA), n0(R.rowsB), [n0(R.rowsB - R.rowsA), R.rowsA !== R.rowsB]],
          ...vals.map((v, j) => [v, fmt(R.totA[j], dg[j]), fmt(R.totB[j], dg[j]), [fmt(R.totB[j] - R.totA[j], dg[j]), !R.ok[j]]]),
        ],
      ),
    );
    const cap = (a, f) => {
        if (a.length > f) o.append(el('p', `Showing the first ${f} of ${n0(a.length)}. The download has all of them.`, 's'));
      },
      eq = (x, y) => (x === null) === (y === null) && Math.abs((x ?? 0) - (y ?? 0)) <= tol + 1e-9 * Math.max(1, Math.abs(x ?? 0));
    if (R.diff.length) {
      o.append(
        el('h3', 'Rows with a different value'),
        table(
          [
            ...keys.map(k => [k]),
            ...vals.flatMap(v => [
              [v + ' old', 1],
              [v + ' new', 1],
              ['Gap', 1],
            ]),
          ],
          R.diff
            .slice(0, 100)
            .map(d => [
              ...d.k,
              ...vals.flatMap((_, j) => [fmt(d.a[j], dg[j]), fmt(d.b[j], dg[j]), [fmt((d.b[j] ?? 0) - (d.a[j] ?? 0), dg[j]), !eq(d.a[j], d.b[j])]]),
            ]),
        ),
      );
      cap(R.diff, 100);
    }
    for (const [t, a] of [
      ['Rows only in the old report', R.onlyA],
      ['Rows only in the new report', R.onlyB],
    ])
      if (a.length) {
        o.append(
          el('h3', t),
          table(
            [...keys.map(k => [k]), ...vals.map(v => [v, 1])],
            a.slice(0, 100).map(e => [...e.k, ...e.v.map((x, j) => fmt(x, dg[j]))]),
          ),
        );
        cap(a, 100);
      }
    if (bad) {
      const b = el('button', 'Download the differences', 'btn');
      b.type = 'button';
      b.style.marginTop = '24px';
      b.addEventListener('click', () => {
        const u = URL.createObjectURL(new Blob([Compare.csv(R, keys, vals)], { type: 'text/csv' })),
          l = el('a');
        l.href = u;
        l.download = 'report-differences.csv';
        l.click();
        setTimeout(() => URL.revokeObjectURL(u), 2000);
      });
      o.append(b);
    }
  }
  function load(s, text, name) {
    const t = Compare.parse(text);
    if (!t.cols.length || !t.rows.length) {
      $('n-' + s).textContent = `${name} has no rows under its heading line.`;
      return;
    }
    if (sample) {
      sample = false;
      T.a = T.b = null;
    }
    T[s] = t;
    from[s] = name;
    setup();
  }
  async function file(s, f) {
    if (!f) return;
    if (/\.xls[xmb]?$/i.test(f.name)) {
      $('n-' + s).textContent = 'This is an Excel file. Save it as CSV first, or paste the cells below.';
      return;
    }
    const buf = await f.arrayBuffer(),
      u = new Uint8Array(buf),
      enc = u[0] === 255 && u[1] === 254 ? 'utf-16le' : u[0] === 254 && u[1] === 255 ? 'utf-16be' : 'utf-8';
    let t;
    try {
      t = new TextDecoder(enc, { fatal: true }).decode(buf);
    } catch {
      t = new TextDecoder('windows-1252').decode(buf);
    }
    load(s, t, f.name);
  }
  for (const s of ['a', 'b']) {
    $('i-' + s).addEventListener('change', e => {
      file(s, e.target.files[0]);
      e.target.value = '';
    });
    $('t-' + s).addEventListener('input', e => {
      if (e.target.value.trim()) load(s, e.target.value, 'Pasted cells');
    });
    const z = $('z-' + s);
    z.addEventListener('dragover', e => {
      e.preventDefault();
      z.classList.add('over');
    });
    z.addEventListener('dragleave', () => z.classList.remove('over'));
    z.addEventListener('drop', e => {
      e.preventDefault();
      z.classList.remove('over');
      file(s, e.dataTransfer.files[0]);
    });
  }
  $('dec').addEventListener('change', setup);
  for (const i of ['keys', 'vals', 'tol']) $(i).addEventListener('input', go);
  setup();
  example().catch(() => {});
  window.ready(document.querySelector('[data-wait]'));
}
