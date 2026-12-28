/* Runs f when the whole page has been read, also if this file came late. */
function whole(f) {
  let done = false;
  const go = () => done || ((done = true), f());
  if (document.readyState === 'complete') return go();
  document.addEventListener('DOMContentLoaded', go);
  addEventListener('load', go);
}

/* Light or dark. The device decides, until the visitor presses the button in the menu.
   Pressing back to what the device wants forgets the choice, so the page follows the device again. */
{
  const root = document.documentElement,
    device = matchMedia('(prefers-color-scheme: dark)');
  let mine = null;
  const dark = () => (mine ? mine === 'dark' : device.matches);
  const show = () => {
    if (mine) root.dataset.theme = mine;
    else delete root.dataset.theme;
    const say = root.lang === 'ar' ? (dark() ? 'الوضع الفاتح' : 'الوضع الداكن') : dark() ? 'Light theme' : 'Dark theme';
    for (const b of document.querySelectorAll('.theme')) {
      b.title = say;
      b.setAttribute('aria-label', say);
    }
  };
  // A browser can refuse to keep anything. Then the choice lasts as long as the page.
  const read = () => {
    try {
      const kept = localStorage.getItem('theme');
      mine = kept === 'light' || kept === 'dark' ? kept : null;
    } catch {}
    show();
  };
  read();
  whole(show);
  document.addEventListener('click', e => {
    if (!e.target.closest?.('.theme')) return;
    const next = !dark();
    mine = next === device.matches ? null : next ? 'dark' : 'light';
    try {
      if (mine) localStorage.setItem('theme', mine);
      else localStorage.removeItem('theme');
    } catch {}
    show();
  });
  device.addEventListener?.('change', show);
  addEventListener('storage', read);
  addEventListener('pageshow', e => e.persisted && read());
}

/* This file is read before the page is drawn, so the page answers from its first second.

   A part that needs a script of its own has the attribute data-wait until that script calls ready().
   What a visitor does there in the meantime is kept, and done as soon as the part can do it. */
{
  let kept = [];
  const was = new Map(), // the newest value of each field
    waiting = e => e.target.closest?.('[data-wait]');
  const keep = (e, el, again) => {
    e.stopPropagation();
    kept = kept.filter(k => k.el !== el || k.type !== e.type);
    kept.push({ el, type: e.type, again });
    el.classList.add('held');
  };
  const field = e => {
    const f = e.target;
    if (!waiting(e)) return;
    was.set(f, [f.value, f.checked]);
    keep(e, f, () => {
      if (f.type !== 'file') [f.value, f.checked] = was.get(f);
      f.dispatchEvent(new Event(e.type, { bubbles: true }));
    });
  };
  // A file can be dropped anywhere on a page that takes files. The browser would leave the page and open it.
  const files = e => {
    const box = document.querySelector('[data-wait]:has([type=file])'),
      to = e.target;
    if (!box || !e.dataTransfer?.types.includes('Files')) return;
    e.preventDefault();
    if (e.type === 'dragover') return e.stopPropagation();
    const dataTransfer = new DataTransfer();
    for (const f of e.dataTransfer.files) dataTransfer.items.add(f);
    keep(e, box.contains(to) ? to : box, () => to.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer })));
  };
  const early = {
    click(e) {
      const b = waiting(e) && e.target.closest('button, [data-do]');
      if (!b || (b.form && b.type === 'submit')) return;
      e.preventDefault();
      keep(e, b, () => b.click());
    },
    submit(e) {
      if (!waiting(e)) return;
      e.preventDefault();
      keep(e, e.target, () => e.target.requestSubmit(e.submitter));
    },
    input: field,
    change: field,
    dragover: files,
    drop: files,
  };
  for (const type in early) document.addEventListener(type, early[type], true);

  // again: false forgets the presses, when the part now shows something else
  window.ready = (box, again = true) => {
    box.removeAttribute('data-wait');
    const now = kept.filter(k => box.contains(k.el));
    kept = kept.filter(k => !now.includes(k));
    for (const { el } of now) el.classList.remove('held');
    if (again) for (const k of now) k.again();
  };

  /* A script that did not arrive leaves buttons that do nothing. A page nobody has touched yet loads itself again, once. Otherwise it says so. */
  let touched = false,
    going = false;
  for (const type of ['pointerdown', 'keydown', 'wheel', 'touchmove']) addEventListener(type, () => (touched = true), { capture: true, passive: true, once: true });
  const late = () => {
    if (going || document.getElementById('late')) return;
    const visit = performance.getEntriesByType('navigation')[0];
    if (!touched && visit && visit.type !== 'reload') {
      going = true;
      return location.reload();
    }
    if (!document.body) return addEventListener('DOMContentLoaded', late);
    const ar = document.documentElement.lang === 'ar',
      p = document.createElement('p'),
      b = document.createElement('button');
    p.id = 'late';
    p.setAttribute('role', 'alert');
    b.type = 'button';
    b.textContent = ar ? 'أعد تحميل الصفحة' : 'Reload the page';
    b.addEventListener('click', () => location.reload());
    p.append(ar ? 'جزء من الصفحة لم يُحمَّل. ' : 'Part of this page did not load. ', b);
    document.body.append(p);
  };
  // It arrived, but something it needs did not. Browser extensions and virus scanners put scripts of their own into pages, and their errors are not ours.
  const lost = e => {
    const from = e.filename || (e.error ?? e.reason)?.stack || '';
    if (document.querySelector('[data-wait]') && e.message !== 'Script error.' && (!from || from.includes('/assets/'))) late();
  };
  const missing = e => {
    const x = e.target;
    if (x === window) return lost(e);
    if (x.localName === 'script') return x.src.startsWith(location.origin) && late();
    if (x.localName !== 'img' || 'again' in x.dataset) return;
    x.dataset.again = ''; // a picture is asked for once more
    x.src += '?2';
  };
  addEventListener('error', missing, true);
  addEventListener('unhandledrejection', lost);

  /* A style sheet that did not arrive is asked for once more, before the page is drawn. */
  for (const old of document.querySelectorAll('link[rel=stylesheet][href^="/"]')) {
    let rules = 0;
    try {
      rules = old.sheet.cssRules.length;
    } catch {} // the line broke
    if (rules) continue;
    const link = old.cloneNode();
    link.href += '?2';
    link.setAttribute('blocking', 'render');
    old.after(link);
  }
}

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
  let data,
    box,
    opened = 0;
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
        // The second press of a double click lands beside the window that the first one opened
        if (e.target === box && performance.now() - opened > 500) box.close();
      });
    }
    box.className = cls;
    box.setAttribute('aria-labelledby', 'rc-h');
    box.replaceChildren(paper);
    if (box.open) box.close();
    opened = performance.now();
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
    if (e.detail > 1) return; // the second press of a double click: the first one opens the window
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
  let calm;
  document.addEventListener('click', e => {
    const b = e.target.closest?.('#break');
    if (!b) return;
    const say = document.getElementById('break-say'),
      broken = b.dataset.state !== 'bad';
    calm ??= [...say.childNodes];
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

/* The menu marks the part of the page you are reading. Pressing the name goes back to the top. */
whole(() => {
  const here = location.pathname,
    row = document.querySelector('.top .links'),
    links = [...document.querySelectorAll('.top a')].filter(a => a.hash && a.pathname === here),
    parts = [...document.querySelectorAll('main > section')];
  let now;
  const mark = () => {
    const part = parts.findLast(p => p.getBoundingClientRect().top <= innerHeight * 0.4);
    const on = links.find(a => part?.id && a.hash === '#' + part.id); // a part without a link in the menu marks nothing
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
  if (!links.length) return;
  addEventListener('scroll', mark, { passive: true });
  addEventListener('resize', mark);
  mark();
});
document.addEventListener('click', e => {
  const me = e.target.closest?.('.top .me');
  if (!me || me.pathname !== location.pathname || e.ctrlKey || e.metaKey || e.shiftKey) return;
  e.preventDefault();
  scrollTo({ top: 0 });
  history.replaceState(null, '', me.pathname);
});

/* Evidence page: open the number that the link points at. */
{
  const show = () => {
    const d = document.getElementById(location.hash.slice(1));
    if (d?.tagName === 'DETAILS') d.open = true;
  };
  addEventListener('hashchange', show);
  whole(show);
}

/* Tables that scroll sideways can be reached with the keyboard. */
whole(() => {
  const reach = new ResizeObserver(list => {
    for (const { target } of list) {
      const t = target.closest('.scroll');
      t.scrollWidth > t.clientWidth + 1 ? t.setAttribute('tabindex', 0) : t.removeAttribute('tabindex');
    }
  });
  for (const t of document.querySelectorAll('.scroll, .scroll > table')) reach.observe(t);
});

/* Contact form: it writes the email, the visitor sends it. */
{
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
  let need = new URLSearchParams(location.search).get('need');
  const pick = () => {
    const o = need && document.querySelector(`#ask option[data-k="${CSS.escape(need)}"]`);
    if (o) o.selected = true;
  };
  whole(pick);
  document.addEventListener('click', async e => {
    const to = e.target.closest?.('[data-need], #copy');
    if (!to) return;
    if (to.id !== 'copy') {
      need = to.dataset.need;
      return pick();
    }
    let ok = true;
    try {
      await navigator.clipboard.writeText(mail);
    } catch {
      ok = false;
    }
    to.textContent = ok ? T.copied : T.no;
  });
  document.addEventListener('submit', e => {
    const ask = e.target;
    if (ask.id !== 'ask') return;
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
      body = q(`${f('msg')}\n\n${f('name')}`.replace(/\r?\n/g, '\r\n')),
      app = e.submitter?.dataset.via === 'app';
    if (app) location.href = `mailto:${mail}?subject=${su}&body=${body}`;
    else window.open(`https://mail.google.com/mail/?view=cm&fs=1&to=${mail}&su=${su}&body=${body}`, '_blank', 'noopener');
    document.getElementById('sent').textContent = app ? T.app : T.gmail;
  });
}
