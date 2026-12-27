/* Receipts: every highlighted number opens the query and the two results behind it.
   The SQL, Python and data files open in the same window, so they can be read on a phone. */
{
  const ar = document.documentElement.lang === 'ar';
  const T = ar
    ? {
        sql: 'SQL Server 2025',
        py: 'Python',
        gap: 'الفرق',
        src: 'المصدر',
        pub: 'المنشور رسميًا',
        doc: 'المستند الرسمي',
        all: 'كل الأرقام واستعلاماتها',
        close: 'إغلاق',
        save: 'تنزيل',
      }
    : {
        sql: 'SQL Server 2025',
        py: 'Python, separately',
        gap: 'Gap',
        src: 'Source',
        pub: 'Published by the city',
        doc: 'Official document',
        all: 'All numbers and their queries',
        close: 'Close',
        save: 'Download',
      };
  let data, box;
  const el = (tag, text, cls) => {
    const e = document.createElement(tag);
    if (text != null) e.textContent = text;
    if (cls) e.className = cls;
    return e;
  };
  const link = (text, href) => {
    const a = el('a', text);
    a.href = href;
    return a;
  };

  const shut = () => {
    const b = el('button', '×', 'x');
    b.type = 'button';
    b.setAttribute('aria-label', T.close);
    b.addEventListener('click', () => box.close());
    return b;
  };
  function show(paper, cls) {
    if (!box) {
      box = el('dialog');
      box.id = 'rc';
      box.addEventListener('click', e => {
        if (e.target === box) box.close();
      });
    }
    box.className = cls;
    box.setAttribute('aria-labelledby', 'rc-h');
    box.replaceChildren(paper);
    (document.fullscreenElement ?? document.body).append(box);
    box.showModal();
  }

  function receipt(id) {
    const r = data.numbers[id],
      c = data.cases[r.case];
    const paper = el('div', null, 'rc'),
      lines = el('dl'),
      src = el('p');
    for (const [k, v, ok] of [...(r.pub ? [[T.pub, r.pub.v]] : []), [T.sql, r.sql], [T.py, r.py], [T.gap, r.gap, true]]) {
      const d = el('div'),
        b = el('dd', v);
      if (ok) b.className = 'ok';
      b.dir = 'ltr';
      d.append(el('dt', k), b);
      lines.append(d);
    }
    const h = el('h2', (ar && r.ar) || r.title),
      big = el('span', r.show, 'big'),
      q = el('pre', r.q);
    h.id = 'rc-h';
    big.dir = 'ltr';
    q.dir = 'ltr';
    src.append(T.src + ': ', link(c.source, c.url));
    const more = el('p');
    more.append(link(T.all, '/evidence/#' + id));
    paper.append(shut(), h, big, lines, q);
    if (r.pub) {
      const doc = el('p');
      doc.append(T.doc + ': ', link(r.pub.label, r.pub.url));
      paper.append(doc);
    }
    paper.append(src, more);
    show(paper, '');
  }

  /* The AI section: the receipt is already in the page. */
  function slip(t) {
    const paper = el('div', null, 'rc');
    paper.append(shut(), t.content.cloneNode(true));
    paper.querySelector('h2').id = 'rc-h';
    show(paper, '');
  }

  /* A number on the live dashboard: the page sends the query that gives it. */
  function live({ title, sub, show: big, rows, code, copy, text, link: [name, href] }) {
    const paper = el('div', null, 'rc'),
      lines = el('dl'),
      h = el('h2', title),
      n = el('span', big, 'big'),
      q = el('pre', code),
      b = el('button', copy[0], 'copy'),
      more = el('p');
    for (const [k, v] of rows) {
      const d = el('div'),
        x = el('dd', v);
      x.dir = 'ltr';
      d.append(el('dt', k), x);
      lines.append(d);
    }
    h.id = 'rc-h';
    n.dir = q.dir = 'ltr';
    b.type = 'button';
    b.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(code);
        b.textContent = copy[1];
      } catch {
        getSelection().selectAllChildren(q);
      }
    });
    more.append(link(name, href));
    paper.append(shut(), h, el('p', sub), n, lines, el('p', text, 'why'), b, q, more);
    show(paper, 'live');
  }
  document.addEventListener('receipt', e => live(e.detail));

  async function file(a) {
    const text = await fetch(a.href).then(r => {
      if (!r.ok) throw r.status;
      return r.text();
    });
    const name = a.pathname.split('/').pop(),
      paper = el('div', null, 'fv'),
      bar = el('div', null, 'bar'),
      h = el('h2', name),
      save = link(T.save, a.href),
      code = el('pre', text);
    h.id = 'rc-h';
    save.download = name;
    code.tabIndex = 0;
    code.setAttribute('role', 'region');
    code.setAttribute('aria-labelledby', 'rc-h');
    bar.append(h, save, shut());
    paper.append(bar, code);
    show(paper, 'wide');
  }

  document.addEventListener('click', async e => {
    const a = e.target.closest?.('a[href]');
    if (!a || a.download || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const code = a.origin === location.origin && /^\/evidence\/.+\.(sql|py|sh|csv)$/.test(a.pathname),
      ready = a.dataset.slip && document.getElementById(a.dataset.slip);
    if (!code && !a.dataset.r && !ready) return;
    e.preventDefault();
    if (ready) return slip(ready);
    try {
      if (code) return await file(a);
      data ??= await fetch('/data/receipts.json').then(r => {
        if (!r.ok) throw r.status;
        return r.json();
      });
      receipt(a.dataset.r);
    } catch {
      location.href = a.href;
    }
  });
}

/* Home page: add one dollar to the report and watch the comparison catch it. */
{
  const b = document.getElementById('break');
  if (b) {
    const say = document.getElementById('break-say'),
      calm = [...say.childNodes];
    b.addEventListener('click', () => {
      const broken = b.dataset.state !== 'bad';
      b.dataset.state = broken ? 'bad' : '';
      b.textContent = broken ? b.dataset.off : b.dataset.on;
      for (const id of ['c-air', 'c-total']) {
        const row = document.querySelector(`#ledger [data-i=${id}]`),
          mine = row.querySelector('.mine .n'),
          gap = row.querySelector('.gapc span');
        const v = +row.querySelector('.pubv').textContent.replace(/\D/g, '') + (broken ? 1 : 0);
        mine.textContent = '$' + v.toLocaleString('en-GB');
        row.classList.toggle('bad', broken);
        gap.className = broken ? 'fail' : 'pass';
        gap.firstElementChild.textContent = broken ? '$1' : '$0';
      }
      say.replaceChildren(...(broken ? [b.dataset.bad] : calm));
    });
  }
}

/* The menu marks the part of the page you are reading. Pressing the name goes back to the top. */
{
  const here = location.pathname,
    row = document.querySelector('.top .links'),
    links = [...document.querySelectorAll('.top a')].filter(a => a.hash && a.pathname === here),
    parts = links.map(a => document.getElementById(a.hash.slice(1)));
  let now;
  const mark = () => {
    let on = null,
      best = -Infinity;
    parts.forEach((p, i) => {
      const y = p ? p.getBoundingClientRect().top : Infinity;
      if (y <= innerHeight * 0.4 && y > best) [on, best] = [links[i], y];
    });
    if (on === now) return;
    now?.removeAttribute('aria-current');
    now = on;
    if (!on) return;
    on.setAttribute('aria-current', 'true');
    if (row.contains(on)) {
      const a = on.getBoundingClientRect(),
        b = row.getBoundingClientRect();
      row.scrollBy({ left: a.left + a.width / 2 - b.left - b.width / 2, behavior: 'smooth' });
    }
  };
  if (links.length) {
    addEventListener('scroll', mark, { passive: true });
    addEventListener('resize', mark);
    mark();
  }
  document.querySelector('.top .me')?.addEventListener('click', e => {
    if (e.currentTarget.pathname !== here || e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    scrollTo({ top: 0 });
    history.replaceState(null, '', here);
  });
}

/* Evidence page: open the number that the link points at. */
{
  const show = () => {
    const d = document.getElementById(location.hash.slice(1));
    if (d?.tagName === 'DETAILS') d.open = true;
  };
  addEventListener('hashchange', show);
  show();
}

/* Tables that scroll sideways can be reached with the keyboard. */
{
  const reach = new ResizeObserver(list => {
    for (const { target } of list) {
      const t = target.closest('.scroll');
      t.scrollWidth > t.clientWidth + 1 ? t.setAttribute('tabindex', 0) : t.removeAttribute('tabindex');
    }
  });
  for (const t of document.querySelectorAll('.scroll, .scroll > table')) reach.observe(t);
}

/* Contact form: it writes the email, the visitor sends it. */
{
  const ask = document.getElementById('ask');
  if (ask) {
    const ar = document.documentElement.lang === 'ar',
      mail = 'khaled@smartdatavisions.online';
    const T = ar
      ? {
          gmail: `اضغط إرسال في صفحة Gmail. إذا لم تُفتح، اكتب إلى ${mail}.`,
          app: `اضغط إرسال في برنامج البريد. إذا لم يُفتح شيء، اكتب إلى ${mail}.`,
          copied: 'تم نسخ العنوان',
          no: 'حدد العنوان لنسخه',
        }
      : {
          gmail: `Press Send in the Gmail tab. If no tab opened, write to ${mail}.`,
          app: `Press Send in your email app. If nothing opened, write to ${mail}.`,
          copied: 'Address copied',
          no: 'Select the address to copy it',
        };
    const say = t => {
      document.getElementById('sent').textContent = t;
    };
    const pick = v => {
      const o = [...ask.need.options].find(o => o.dataset.k === v);
      if (o) o.selected = true;
    };
    pick(new URLSearchParams(location.search).get('need'));
    for (const a of document.querySelectorAll('[data-need]')) a.addEventListener('click', () => pick(a.dataset.need));
    ask.addEventListener('submit', e => {
      e.preventDefault();
      const f = k => ask.elements[k].value.trim();
      for (const k of ['name', 'msg'])
        if (!f(k)) {
          ask.elements[k].value = '';
          ask.reportValidity();
          return;
        }
      const q = encodeURIComponent,
        su = q(`${f('need')} - ${f('name')}`),
        body = q(`${f('msg')}\n\n${f('name')}`.replace(/\r?\n/g, '\r\n'));
      if (e.submitter?.dataset.via === 'app') {
        location.href = `mailto:${mail}?subject=${su}&body=${body}`;
        say(T.app);
      } else {
        window.open(`https://mail.google.com/mail/?view=cm&fs=1&to=${mail}&su=${su}&body=${body}`, '_blank', 'noopener');
        say(T.gmail);
      }
    });
    const copy = document.getElementById('copy');
    copy.addEventListener('click', async () => {
      let ok = true;
      try {
        await navigator.clipboard.writeText(mail);
      } catch {
        ok = false;
      }
      copy.textContent = ok ? T.copied : T.no;
    });
  }
}
