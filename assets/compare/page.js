// The page around the comparison: choose, drop or paste two reports, pass every press to the worker and show its answer.
const ar = document.documentElement.lang === 'ar', lang = ar ? 'ar' : 'en', $ = id => document.getElementById(id), SIDES = ['a', 'b'];
const T = ar
  ? {
      pasted: 'خلايا ملصوقة', reading: 'أقرأ الملف…', step: { a: 'أقرأ التقرير القديم…', b: 'أقرأ التقرير الجديد…', work: 'أقارن بينهما…' }, slow: 'الملفات كبيرة، وقد يأخذ ذلك دقيقة أو أكثر.', done: (h, a, b) => `${h}. قورن ${a} مع ${b}. لم يخرج شيء من جهازك.`, half: { a: 'قُرئ التقرير القديم. أضف الآن الجديد.', b: 'قُرئ التقرير الجديد. أضف الآن القديم.' }, example: 'هذا مثال. اختر تقريريك من فوق.', opening: 'أفتح المثال…', swapped: 'تبدّل القديم والجديد.', saving: 'أجهّز الملف…', saved: 'تم تنزيل الاختلافات.',
      three: 'اختر ملفين على الأكثر: القديم والجديد.', side: { a: 'التقرير القديم: ', b: 'التقرير الجديد: ' }, sheet: 'الورقة', auto: 'اختيار الأداة',
      old: 'هذا ملف Excel قديم بصيغة ‎.xls. افتحه في Excel واحفظه بصيغة ‎.xlsx، ثم جرّب مرة أخرى.', binary: 'هذا ملف بصيغة ‎.xlsb. احفظه من Excel بصيغة ‎.xlsx، ثم جرّب مرة أخرى.', pdf: 'هذا ملف PDF. الأداة تقرأ Excel و CSV فقط.', locked: 'هذا الملف محمي بكلمة سر. احفظ نسخة بدونها، ثم جرّب مرة أخرى.', web: 'هذا الملف صفحة ويب باسم ملف Excel. افتحه في Excel واحفظه بصيغة ‎.xlsx، ثم جرّب مرة أخرى.', unsaved: 'في هذا الملف معادلات بلا نتائج محفوظة. افتحه في Excel واحفظه، ثم جرّب مرة أخرى.', unknown: 'لم أتعرف على هذا الملف. الأداة تقرأ ‎.xlsx و ‎.csv و ‎.tsv.', damaged: 'لم أستطع قراءة هذا الملف. قد يكون جزء منه ناقصًا. افتحه في Excel واحفظ نسخة جديدة، ثم جرّب مرة أخرى.', empty: 'لم أجد جدولًا في هذا الملف. يلزم صف عناوين وتحته صفوف بيانات.', big: 'هذا الملف أكبر مما يتحمله المتصفح. جرّب جزءًا منه، أو اكتب لي.', few: 'الصق الجدول مع عناوينه: سطران على الأقل.', net: 'لم يُحمَّل المثال. تأكد من الإنترنت ثم جرّب مرة أخرى.', part: 'لم تُحمَّل أجزاء الصفحة كلها. أعد تحميلها وأنت متصل بالإنترنت.',
    }
  : {
      pasted: 'Pasted cells', reading: 'Reading your file…', step: { a: 'Reading the old report…', b: 'Reading the new report…', work: 'Comparing them…' }, slow: 'These are big files, so it can take a minute or more.', done: (h, a, b) => `${h}. Compared ${a} with ${b}. Nothing left your computer.`, half: { a: 'The old report is in. Now add the new one.', b: 'The new report is in. Now add the old one.' }, example: 'This is an example. Choose your own reports above.', opening: 'Opening the example…', swapped: 'Old and new have changed places.', saving: 'Writing the file…', saved: 'The differences are downloaded.',
      three: 'Choose two files at most: the old report and the new one.', side: { a: 'Old report: ', b: 'New report: ' }, sheet: 'Sheet', auto: 'The tool’s choice',
      old: 'This is an old Excel file (.xls). Open it in Excel, save it as .xlsx and try again.', binary: 'This is an .xlsb file. Save it from Excel as .xlsx and try again.', pdf: 'This is a PDF. The tool reads Excel and CSV files.', locked: 'This file has a password. Save a copy without one and try again.', web: 'This is a web page with the name of an Excel file. Open it in Excel, save it as .xlsx and try again.', unsaved: 'This file has formulas without saved results. Open it in Excel, save it and try again.', unknown: 'I don’t recognise this file. The tool reads .xlsx, .csv and .tsv.', damaged: 'I couldn’t read this file. Part of it may be missing. Open it in Excel, save a new copy and try again.', empty: 'I found no table in this file. It needs a row of headings with rows of data below it.', big: 'This file is too big for a browser. Try a part of it, or write to me.', few: 'Paste the table with its headings: at least two lines.', net: 'The example could not be loaded. Check your connection and try again.', part: 'Some parts of this page did not load. Open it again while you are online.',
    };
// The most a browser opens without trouble: 150 MB of text, or 60 MB of Excel, which is packed
const MOST = 150e6, weight = f => f.size * (/\.xls\w?$/i.test(f.name) ? 2.5 : 1), root = $('bi'), app = root.querySelector('.bi-app'), tip = root.querySelector('.bi-tip'), said = $('in-say'), zone = $('in-zone'), cap = $('in-cap'), box = document.createElement('template');
let worker, turn = 0, now = null, busy = 0, reading = 0, asked = 0, tries = 0;
// `mine` is what the worker holds, for the case that it has to start again: { a: { file } | { text }, b: … }. `sent` has everything it was given, by message and side. `taken` also counts a file that is still being read.
const mine = { a: null, b: null }, taken = { a: false, b: false }, sent = new Map(), waiting = new Map(), wanted = { a: 0, b: 0 }, own = () => now?.example === false;

const tell = (text, bad = false) => { said.textContent = text; said.classList.toggle('bad', bad); };
function start() {
  worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
  worker.onmessage = ({ data: m }) => { const w = waiting.get(m.id); if (m.step) return void w?.step?.(m.step); waiting.delete(m.id); w?.ok(m); };
  worker.onerror = e => { e.preventDefault(); worker.terminate(); worker = null; const all = [...waiting.values()]; waiting.clear(); for (const w of all) w.ok({ error: e.message ? 'big' : 'part', detail: e.message, lost: true }); if (!e.message) dispatchEvent(new Event('error')); }; // the site script then says that a part is missing
}
const ask = (m, step) => new Promise(ok => { if (!worker) start(); waiting.set(++turn, { ok, step }); if (m.put) for (const s of SIDES) if (m.put[s]) { wanted[s] = turn; sent.set(`${turn}${s}`, m.put[s]); } worker.postMessage({ id: turn, lang, ...m }); });
const load = on => { busy += on ? 1 : -1; busy ? root.setAttribute('aria-busy', 'true') : root.removeAttribute('aria-busy'); };

if (!window.ready) document.head.append(Object.assign(document.createElement('script'), { src: '/assets/site.js?2' })); // the shared script did not arrive: ask again
const ready = (box, keep) => (window.ready ? window.ready(box, keep) : box.removeAttribute('data-wait'));
/** The bytes of a file on this site, or null. A file that did not arrive is asked for three times. As bytes: Chromium can't give a file that is still being preloaded as a blob. */
const bytes = async (url, left = 2) => { const b = await fetch(url).then(r => (r.ok ? r.arrayBuffer() : null)).catch(() => null); if (b || !left || !navigator.onLine) return b; await new Promise(f => setTimeout(f, 500)); return bytes(url, left - 1); };

/** Changes the page only where the new text is different, so a list stays open and a bar grows from its old length. */
function morph(a, b) {
  if (a.nodeType !== b.nodeType || a.nodeName !== b.nodeName) return void a.replaceWith(b);
  if (a.nodeType === 3) { if (a.data !== b.data) a.data = b.data; return; }
  for (const { name, value } of [...b.attributes]) if (a.getAttribute(name) !== value) a.setAttribute(name, value);
  for (const { name } of [...a.attributes]) if (!b.hasAttribute(name)) a.removeAttribute(name);
  let x = a.firstChild, y = b.firstChild;
  while (y) { const ny = y.nextSibling, nx = x?.nextSibling ?? null; if (x) morph(x, y); else a.append(y); x = nx; y = ny; }
  while (x) { const nx = x.nextSibling; x.remove(); x = nx; }
}
/** Shows an answer of the worker. A field keeps what is being typed in it. */
function draw(m) {
  if (m.html === undefined) return; now = m; tip.hidden = true;
  for (const s of SIDES) { mine[s] = (!m.example && sent.get(m[s]?.at)) || null; if (mine[s]) mine[s].monthFirst = m[s].monthFirst; } // a turned date stays turned when the worker has to start again
  for (const k of sent.keys()) if (parseInt(k) <= m.id && k !== m.a?.at && k !== m.b?.at) sent.delete(k);
  box.innerHTML = `<div class="bi-app">${m.html}</div>`; morph(app, box.content.firstChild);
  for (const s of app.querySelectorAll('select[data-v]')) s.value = s.dataset.v;
  for (const c of app.querySelectorAll('input')) if (c.type === 'checkbox') c.checked = c.hasAttribute('checked'); else if (c !== document.activeElement) c.value = c.getAttribute('value') ?? '';
  for (const s of SIDES) {
    const x = m.example ? null : m[s], list = $(`s-${s}`), field = list.closest('label'); $(`n-${s}`).textContent = x ? x.file : ''; $(`z-${s}`).classList.toggle('in', !!x); field.hidden = !(x?.sheets.length > 1);
    if (x) { list.replaceChildren(new Option(T.auto, ''), ...x.sheets.map(q => new Option(q.name, q.i))); list.value = x.pick ?? ''; }
  }
  $('cm-swap').hidden = m.example || !m.both; $('cm-ex').hidden = m.example; cap.hidden = !m.example; document.body.dataset.file = m.example ? 'example' : 'own'; document.body.dataset.ready = String(+(document.body.dataset.ready ?? 0) + 1);
}
const show = () => { root.scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' }); app.querySelector('h2')?.focus({ preventScroll: true }); };
const wrong = (m, side) => { tell(`${side ? T.side[side] : ''}${T[m.error] ?? T.damaged}`, true); if (m.detail) console.info(m.detail); };

/** After the worker ran out of memory: the reports that were on the page go into a new one. */
async function revive() { const put = Object.fromEntries(SIDES.flatMap(s => (mine[s] ? [[s, mine[s]]] : []))), m = own() ? await ask({ put, keep: now.keep }) : null; if (m?.stale) return; if (m?.html !== undefined) return draw(m); now = null; return first(true); }

/** Opens one report or both. `put` is { a: { file } | { text, name }, b: … }, with `from` and `pick` for another sheet of a report that is here. */
async function open(put) {
  const files = SIDES.map(s => put[s]?.file).filter(Boolean); if (files.some(f => weight(f) > MOST)) return tell(T.big, true);
  const slow = files.reduce((s, f) => s + weight(f), 0) > 2e7; for (const s of SIDES) if (put[s]) { put[s].monthFirst ??= navigator.language === 'en-US'; taken[s] = true; }
  asked++; tries++; reading++; tell(slow ? `${T.reading} ${T.slow}` : T.reading); zone.classList.add('busy'); load(true);
  const at = turn + 1, m = await ask({ put }, s => { if (slow && SIDES.every(q => !put[q] || wanted[q] === at)) tell(`${T.step[s]} ${T.slow}`); }), newest = SIDES.every(s => !put[s] || wanted[s] === at); load(false); if (!--reading) zone.classList.remove('busy');
  if (m.stale) return;
  if (m.html !== undefined) { draw(m); ready(root, false); }
  for (const s of SIDES) if (put[s] && wanted[s] === at) taken[s] = !!mine[s];
  if (newest) { if (m.html === undefined || m.bad) wrong(m.bad ?? m, (m.bad ?? m).side); else { tell(m.both ? T.done(m.head, m.a.name, m.b.name) : T.half[m.a ? 'a' : 'b']); show(); } }
  if (m.lost) await revive(); else if (!now) first(true); // the first file could not be read: the example comes alive after all
}
/** A press or a choice in the result. */
async function act(what, v) { load(true); const m = await ask({ do: what, v, ver: now?.ver }); load(false); if (m.error) wrong(m); if (m.lost) await revive(); else draw(m); }

/* Which of two files is the old one: its name says so, or the date in the name, or the day it was written */
function order(x, y) {
  const w = f => { const n = f.name.toLowerCase(); return /(^|[^a-z])(old|before|previous|prev|last|v1)([^a-z]|$)|قديم|سابق|قبل/.test(n) ? -1 : /(^|[^a-z])(new|after|current|now|latest|v2)([^a-z]|$)|جديد|حالي|بعد/.test(n) ? 1 : 0; }, d = f => f.name.replace(/\D+/g, ' ').trim(), same = x.name.replace(/\d+/g, '#') === y.name.replace(/\d+/g, '#');
  const c = w(x) - w(y) || (same ? d(x).localeCompare(d(y), 'en', { numeric: true }) : 0) || x.lastModified - y.lastModified; return c > 0 ? [y, x] : [x, y];
}
/** Files for a place, or for the page as a whole: then the first empty place takes them. */
function files(list, side) {
  const l = [...list]; if (!l.length) return; if (l.length > 2) return tell(T.three, true); if (l.some(f => !f.size)) return tell(T.empty, true);
  if (l.length === 2) { const [a, b] = order(...l); return open({ a: { file: a }, b: { file: b } }); }
  open({ [side ?? (taken.a ? 'b' : 'a')]: { file: l[0] } });
}
const paste = (text, side) => (/[\t\n]/.test(text.trim()) ? open({ [side ?? (taken.a ? 'b' : 'a')]: { text, name: T.pasted } }) : tell(T.few, true));

for (const s of SIDES) {
  $(`f-${s}`).addEventListener('change', e => { files(e.target.files, s); e.target.value = ''; });
  $(`t-${s}`).addEventListener('paste', e => { e.preventDefault(); paste(e.clipboardData.getData('text/plain'), s); });
  $(`t-${s}`).addEventListener('input', e => { const v = e.target.value; if (/\n/.test(v.trim())) { e.target.value = ''; paste(v, s); } });
  $(`s-${s}`).addEventListener('change', e => mine[s] && open({ [s]: { ...mine[s], from: now[s].at, pick: e.target.value === '' ? undefined : +e.target.value } }));
}
document.addEventListener('paste', e => { if (e.target.closest?.('input, textarea')) return; const f = e.clipboardData.files, text = e.clipboardData.getData('text/plain'); if (f.length && !text) files(f); else if (/[\t\n]/.test(text.trim())) paste(text); });
const holds = e => e.dataTransfer?.types.includes('Files'), over = e => e.target.closest?.('.drop')?.dataset.side; let depth = 0;
const mark = s => { for (const k of SIDES) $(`z-${k}`).classList.toggle('over', s === k); };
addEventListener('dragenter', e => { if (holds(e)) { depth++; document.body.classList.add('dropping'); } });
addEventListener('dragleave', e => { if (holds(e) && --depth <= 0) { depth = 0; document.body.classList.remove('dropping'); mark(); } });
addEventListener('dragover', e => { if (holds(e)) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; mark(over(e)); } });
addEventListener('drop', e => { if (!holds(e)) return; e.preventDefault(); depth = 0; document.body.classList.remove('dropping'); mark(); files(e.dataTransfer.files, over(e)); });
$('cm-swap').addEventListener('click', async () => { load(true); const m = await ask({ swap: true }); load(false); if (m.error) wrong(m); if (m.lost) return revive(); if (m.html !== undefined) { draw(m); tell(T.swapped); } });
$('cm-ex').addEventListener('click', () => first(false));

/* Presses in the result */
async function save(b) {
  const word = b.querySelector('span'), was = word.textContent; b.disabled = true; word.textContent = T.saving; const m = await ask({ save: true }); b.disabled = false; word.textContent = was;
  if (m.stale) return; if (!m.blob) return wrong(m); const a = document.createElement('a'); a.href = URL.createObjectURL(m.blob); a.download = 'report-differences.xlsx'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 3e4); tell(T.saved);
}
app.addEventListener('click', async e => {
  const b = e.target.closest('[data-do]'); if (!b || b.disabled) return; const [k, v] = b.dataset.do.split(/:(.*)/), rows = () => { const t = $('cm-rows'); if (t && t.getBoundingClientRect().top > innerHeight - 120) t.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
  if (k === 'csv') return save(b);
  if (k === 'two') { const s = now.a ? 'a' : 'b', [x, y] = now[s].sheets; return open({ a: { ...mine[s], from: now[s].at, pick: x.i }, b: { ...mine[s], from: now[s].at, pick: y.i } }); }
  await act(k, k === 'join' ? JSON.parse(b.dataset.join) : v); if ((k === 'tab' && b.closest('.k, .c-why')) || k === 'only') rows(); if (k === 'set' && now.keep.state.set) app.querySelector('.bi-set input')?.focus({ preventScroll: true });
});
app.addEventListener('submit', e => e.preventDefault());
app.addEventListener('change', e => { const x = e.target, d = x.dataset; if (d.key !== undefined) act('key', [+d.key, x.checked]); else if (d.field !== undefined) act('use', [+d.field, x.checked]); else if (d.pair !== undefined) act('pair', [+d.pair, x.value === '' ? null : +x.value]); else if (d.tol !== undefined) act('tol', x.value); else if (d.set === 'by') act('by', x.value); });
let typing = 0; app.addEventListener('input', e => { if ('find' in e.target.dataset) { clearTimeout(typing); const v = e.target.value; typing = setTimeout(() => act('find', v), 180); } });

/* The words beside a bar, and arrow keys along the timeline */
const bars = () => [...app.querySelectorAll('.tc button')];
app.addEventListener('keydown', e => { const c = e.target.closest('.tc button'); if (!c) return; const all = bars(), i = all.indexOf(c), to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: all.length - 1 }[e.key]; if (to === undefined || !all[to]) return; e.preventDefault(); all.forEach((x, k) => { x.tabIndex = k === to ? 0 : -1; }); all[to].focus({ preventScroll: true }); });
let byKey = false;
function place(x, a, b) { const q = x.getBoundingClientRect(); a ||= q.left + q.width / 2; b ||= q.top; tip.style.left = `${Math.max(8, Math.min(innerWidth - tip.offsetWidth - 8, a + 16))}px`; tip.style.top = `${b - tip.offsetHeight - 16 < 8 ? b + 20 : b - tip.offsetHeight - 16}px`; }
function hint(e) { const x = e.target.closest?.('[data-tip]'); if (!x) return void (tip.hidden = true); byKey = e.type === 'focusin'; tip.replaceChildren(...x.dataset.tip.split('\n').map((l, i) => { const s = document.createElement(i ? 'span' : 'b'); s.dir = 'auto'; s.textContent = l; return s; })); tip.hidden = false; place(x, e.clientX, e.clientY); }
app.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') hint(e); }); app.addEventListener('pointerleave', () => { tip.hidden = true; }); app.addEventListener('pointerdown', () => { byKey = false; tip.hidden = true; });
app.addEventListener('focusin', e => { if (e.target.matches('[data-tip]:focus-visible')) hint(e); }); app.addEventListener('focusout', () => { if (byKey) tip.hidden = true; });
document.addEventListener('scroll', () => { const x = document.activeElement, q = byKey && x?.dataset.tip && app.contains(x) ? x.getBoundingClientRect() : null; tip.hidden = !(q && q.bottom > 0 && q.top < innerHeight); if (!tip.hidden) place(x); }, { passive: true, capture: true });

/* The example is already drawn in the page, so it only has to come alive */
async function first(quiet) {
  const at = ++tries, urls = [root.dataset.a, root.dataset.b], late = () => at !== tries || (quiet && (asked || own())); if (!quiet) { tell(T.opening); load(true); } else asked = 0;
  const got = await Promise.all(urls.map(u => bytes(u))); if (!quiet) load(false);
  if (late()) return; if (got.some(b => !b)) { if (!quiet || root.querySelector('.held')) tell(T.net, true); return; }
  const [a, b] = got.map((x, i) => new File([x], decodeURIComponent(urls[i].split('/').pop()))); taken.a = taken.b = false; const m = await ask({ put: { a: { file: a }, b: { file: b } }, example: true }); if (m.stale || late()) return; if (m.html === undefined || m.bad) return wrong(m.bad ?? m);
  draw(m); ready(root); if (!quiet) { tell(T.example); show(); }
}
start(); first(true); ready(zone);
