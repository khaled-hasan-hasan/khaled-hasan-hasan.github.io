// The page around the dashboard: choose, drop or paste, show it, change the choices, save it.
import { board } from './board.js';
import { plan } from './plan.js';

const ar = document.documentElement.lang === 'ar', lang = ar ? 'ar' : 'en', $ = id => document.getElementById(id);
const T = ar
  ? {
      pasted: 'خلايا ملصوقة', files: n => `${n} ملفات`, reading: 'أقرأ الملف…', slow: 'أقرأ الملف… الملف كبير، وقد يأخذ نصف دقيقة.', done: n => `الداشبورد جاهزة: ${n}. لم يخرج شيء من جهازك.`, example: 'هذا مثال. اختر ملفك من فوق.',
      old: 'هذا ملف Excel قديم بصيغة ‎.xls. افتحه في Excel واحفظه بصيغة ‎.xlsx، ثم جرّب مرة أخرى.', binary: 'هذا ملف بصيغة ‎.xlsb. احفظه من Excel بصيغة ‎.xlsx، ثم جرّب مرة أخرى.', pdf: 'هذا ملف PDF. الأداة تقرأ Excel و CSV فقط.', locked: 'هذا الملف محمي بكلمة سر. احفظ نسخة بدونها، ثم جرّب مرة أخرى.', web: 'هذا الملف صفحة ويب باسم ملف Excel. افتحه في Excel واحفظه بصيغة ‎.xlsx، ثم جرّب مرة أخرى.', unsaved: 'في هذا الملف معادلات بلا نتائج محفوظة. افتحه في Excel واحفظه، ثم جرّب مرة أخرى.', unknown: 'لم أتعرف على هذا الملف. الأداة تقرأ ‎.xlsx و ‎.csv و ‎.tsv.', damaged: 'لم أستطع قراءة هذا الملف. قد يكون ناقصًا أو تالفًا. افتحه في Excel واحفظ نسخة جديدة، ثم جرّب.', empty: 'لم أجد جدولًا في هذا الملف. يحتاج إلى صف عناوين وتحته صفوف بيانات.', big: 'هذا الملف أكبر من أن يفتحه المتصفح. جرّب جزءًا منه، أو راسلني.', opening: 'أفتح المثال…', net: 'لم يُفتح المثال. تأكد من الاتصال بالإنترنت.', part: 'جزء من الأداة لم يُحمَّل. تأكد من الاتصال بالإنترنت ثم جرّب مرة أخرى.', few: 'الصق جدولًا فيه عناوين وصفوف.',
      saveH: 'حفظ الداشبورد', saveP: ['ملف واحد يفتح في أي متصفح، بدون إنترنت، بنفس الفلاتر التي اخترتها.', 'فيه كل صفوف ملفك. من يفتحه يستطيع أن يقرأها.'], save: 'حفظ كصفحة ويب', saving: 'أجهّز الملف…', print: 'طباعة أو حفظ PDF', close: 'إغلاق', failed: 'لم يُحفظ الملف. افتح الصفحة مرة أخرى وأنت متصل بالإنترنت.', large: n => `ملفك فيه ${n} صف، والصفحة المحفوظة ستكون ثقيلة.`,
      made: (d, n) => `صُنعت في ${d} من ${n} بالأداة المجانية على <a href="https://smartdatavisions.online/ar/excel-to-dashboard/">smartdatavisions.online</a>`,
    }
  : {
      pasted: 'Pasted cells', files: n => `${n} files`, reading: 'Reading your file…', slow: 'Reading your file… It is a big one, so this can take half a minute.', done: n => `Your dashboard is ready: ${n}. Nothing left your computer.`, example: 'This is an example. Choose your own file above.',
      old: 'This is an old Excel file (.xls). Open it in Excel, save it as .xlsx and try again.', binary: 'This is an .xlsb file. Save it from Excel as .xlsx and try again.', pdf: 'This is a PDF. The tool reads Excel and CSV files.', locked: 'This file has a password. Save a copy without one and try again.', web: 'This is a web page with the name of an Excel file. Open it in Excel, save it as .xlsx and try again.', unsaved: 'This file has formulas without saved results. Open it in Excel, save it and try again.', unknown: 'I don’t recognise this file. The tool reads .xlsx, .csv and .tsv.', damaged: 'I couldn’t read this file. Part of it may be missing. Open it in Excel, save a new copy and try again.', empty: 'I found no table in this file. It needs a row of headings with rows of data below it.', big: 'This file is too big for a browser. Try a part of it, or write to me.', opening: 'Opening the example…', net: 'The example didn’t open. Check your internet connection.', part: 'Part of the tool didn’t load. Check your internet connection and try again.', few: 'Paste a table with headings and rows.',
      saveH: 'Save this dashboard', saveP: ['One file that opens in any browser, without the internet, with the filters you chose.', 'It holds every row of your file. Anyone who opens it can read them.'], save: 'Save as a web page', saving: 'Writing the file…', print: 'Print or save as PDF', close: 'Close', failed: 'The file could not be written. Open this page again while you are online.', large: n => `Your file has ${n} rows, so the saved page will be heavy.`,
      made: (d, n) => `Made on ${d} from ${n} with the free tool on <a href="https://smartdatavisions.online/excel-to-dashboard/">smartdatavisions.online</a>`,
    };
// The most a browser opens without trouble: 150 MB of text, or 60 MB of Excel, which is packed
const MOST = 150e6, root = $('bi'), said = $('in-say'), zone = $('in-zone'), cap = $('in-cap'), full = n => n.toLocaleString('en-GB'), esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
let worker, turn = 0, now = null, view = null;
const waiting = new Map();

function tell(text, bad = false) { said.textContent = text; said.classList.toggle('bad', bad); }
function start() {
  worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
  worker.onmessage = ({ data: m }) => { const w = waiting.get(m.id); if (!w || m.step) return; waiting.delete(m.id); m.error ? w.no(m) : w.ok(m); };
  worker.onerror = e => { e.preventDefault(); worker.terminate(); worker = null; const all = [...waiting.values()]; waiting.clear(); for (const w of all) w.no({ error: e.message ? 'big' : 'part', detail: e.message }); };
}
const ask = m => new Promise((ok, no) => { if (!worker) start(); waiting.set(++turn, { ok, no }); worker.postMessage({ id: turn, monthFirst: navigator.language === 'en-US', ...m }); });

if (!window.ready) document.head.append(Object.assign(document.createElement('script'), { src: '/assets/site.js?2' })); // the shared script did not arrive: ask again
const ready = (box, keep) => (window.ready ? window.ready(box, keep) : box.removeAttribute('data-wait'));
/** The bytes of a file on this site, or null. A file that did not arrive is asked for three times. As bytes: Chromium can't give a file that is still being preloaded as a blob. */
const bytes = async (url, left = 2) => { const b = await fetch(url).then(r => (r.ok ? r.arrayBuffer() : null)).catch(() => null); if (b || !left || !navigator.onLine) return b; await new Promise(f => setTimeout(f, 500)); return bytes(url, left - 1); };

/** Draws what the worker found. `keep` holds the choices of the dashboard that was there. */
function draw(keep) {
  view?.stop();
  const s = { ...keep }; if (s.m === undefined || !now.p.measures.some(m => m.id === s.m)) delete s.m;
  view = board(root, { t: now.t, p: now.p, name: now.name }, lang, { save, settings, state: s });
}
async function open(source, { example = '', quiet = false, slow = false, mine = ++open.count } = {}) {
  if (!quiet) { tell(example ? T.opening : slow ? T.slow : T.reading); busy(true); }
  try {
    const r = await ask(source); if (mine !== open.count) return;
    // The next file with the same columns keeps the choices made for this one
    const alike = now && !example && now.want && JSON.stringify(now.t.cols.map(c => c.name)) === JSON.stringify(r.t.cols.map(c => c.name)), want = alike ? now.want : {};
    now = { key: mine, t: r.t, p: alike ? plan(r.t, want) : r.p, name: source.name, want, example }; draw(); ready(root, !!example);
    if (!quiet) { tell(example ? T.example : T.done(source.name)); $('dash').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth' }); root.querySelector('h2')?.setAttribute('tabindex', '-1'); root.querySelector('h2')?.focus({ preventScroll: true }); }
    cap.hidden = !example; if (example) cap.lastElementChild.textContent = example;
    document.body.dataset.file = example ? 'example' : 'own'; document.body.dataset.ready = String(mine); import('./save.js').then(m => m.ready()).then(() => Promise.all(['400 16px "Plex Mono"', '600 16px "Plex Mono"', '400 16px Alexandria'].map(f => document.fonts.load(f, 'a1ع')))).catch(() => {});
  } catch (e) { if (mine === open.count && (!quiet || root.querySelector('.held'))) { tell(T[e.error] ?? T.damaged, true); if (e.detail) console.info(e.detail); } }
  finally { if (mine === open.count) { busy(false); if (!view && !example) wake(); } } // the first file could not be read: the example comes alive after all
}
open.count = 0;
function busy(on) { zone.classList.toggle('busy', on); on ? root.setAttribute('aria-busy', 'true') : root.removeAttribute('aria-busy'); }

const files = list => { const l = [...list].filter(f => f.size); if (!list.length) return; if (!l.length) return tell(T.empty, true); const size = l.reduce((s, f) => s + f.size * (/\.xls\w?$/i.test(f.name) ? 2.5 : 1), 0); if (size > MOST) return tell(T.big, true); return open({ files: l, name: l.length > 1 ? T.files(l.length) : l[0].name }, { slow: size > 2e7 }); };
const paste = text => (/[\t\n]/.test(text.trim()) ? open({ text, name: T.pasted }) : tell(T.few, true));

/** A choice in the settings. A new sheet or a new order of day and month needs the worker, the rest is worked out here. */
async function settings(x) {
  const state = view.state;
  if ('sheet' in x || 'monthFirst' in x) {
    if ('sheet' in x) { now.pick = x.sheet ?? undefined; now.want = {}; } else now.monthFirst = x.monthFirst;
    // The answer belongs to the file on the page. If the next file has arrived in the meantime, it is not wanted any more.
    const mine = ++settings.count, own = now.key, r = await ask({ pick: now.pick, monthFirst: now.monthFirst ?? navigator.language === 'en-US', want: now.want }).catch(e => { tell(T[e.error] ?? T.damaged, true); return null; });
    if (r && mine === settings.count && own === now.key) { now = { ...now, t: r.t, p: r.p }; draw('sheet' in x ? { set: true, view: state.view } : { view: state.view }); }
    return;
  }
  if (x.unit) now.t.cols[x.unit[0]].unit = x.unit[1];
  for (const k of ['main', 'how', 'date', 'dims']) if (k in x) now.want[k] = x[k] ?? undefined;
  now.p = plan(now.t, now.want);
  draw({ ...state, ...('main' in x || 'how' in x ? { m: now.p.measures[0].id } : {}), ...('date' in x ? { from: null, to: null, step: null } : {}) });
}

settings.count = 0;

/* Saving */
function save(state) {
  const box = document.createElement('dialog'); box.id = 'rc'; box.className = 'live'; box.setAttribute('aria-labelledby', 'sv-h');
  box.innerHTML = `<div class="rc"><button type="button" class="x" aria-label="${T.close}">×</button><h2 id="sv-h">${T.saveH}</h2>${T.saveP.map(p => `<p class="why">${p}</p>`).join('')}${now.t.n > 100000 ? `<p class="why">${T.large(full(now.t.n))}</p>` : ''}<p class="sv"><button type="button" class="copy">${T.save}</button> <button type="button" class="copy">${T.print}</button></p><p class="bad" role="status"></p></div>`;
  const [write, print] = box.querySelectorAll('.copy'), note = box.querySelector('[role=status]');
  box.querySelector('.x').addEventListener('click', () => box.close()); const opened = performance.now(); box.addEventListener('click', e => { if (e.target === box && performance.now() - opened > 500) box.close(); }); box.addEventListener('close', () => box.remove());
  print.addEventListener('click', () => { box.close(); requestAnimationFrame(() => window.print()); });
  write.addEventListener('click', async () => {
    write.disabled = true; write.textContent = T.saving;
    try {
      const day = new Date().toLocaleDateString(ar ? 'ar-EG-u-nu-latn' : 'en-GB', { day: 'numeric', month: 'long', year: 'numeric' }), text = await (await import('./save.js')).file(now, lang, state, T.made(day, `<bdi>${esc(now.name)}</bdi>`)), a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([text], { type: 'text/html' })); a.download = `${now.name.replace(/\.[^.]*$/, '')} dashboard.html`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 3e4); box.close();
    } catch (e) { console.info(e); note.textContent = T.failed; write.disabled = false; write.textContent = T.save; }
  });
  (document.fullscreenElement ?? document.body).append(box); box.showModal();
}

/* Choosing, dropping and pasting */
$('in-file').addEventListener('change', e => { files(e.target.files); e.target.value = ''; });
$('in-paste').addEventListener('paste', e => { e.preventDefault(); paste(e.clipboardData.getData('text/plain')); });
$('in-paste').addEventListener('input', e => { const v = e.target.value; if (/\n/.test(v.trim())) { e.target.value = ''; paste(v); } });
document.addEventListener('paste', e => { if (e.target.closest?.('input, textarea')) return; const f = e.clipboardData.files, text = e.clipboardData.getData('text/plain'); if (f.length && !text) files(f); else if (/[\t\n]/.test(text.trim())) paste(text); });
const holds = e => e.dataTransfer?.types.includes('Files'); let depth = 0;
addEventListener('dragenter', e => { if (holds(e)) { depth++; document.body.classList.add('dropping'); } });
addEventListener('dragleave', e => { if (holds(e) && --depth <= 0) { depth = 0; document.body.classList.remove('dropping'); } });
addEventListener('dragover', e => { if (holds(e)) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; } });
addEventListener('drop', e => { if (!holds(e)) return; e.preventDefault(); depth = 0; document.body.classList.remove('dropping'); files(e.dataTransfer.files); });

/* Examples: the first one is already drawn in the page, so it only has to come alive. The newest choice wins, also while one is on its way. */
async function example(url, say, quiet) {
  const mine = ++open.count, name = decodeURIComponent(url.split('/').pop()); if (!quiet) tell(T.opening);
  const file = await bytes(url);
  if (mine !== open.count) return;
  if (file) return open({ files: [new File([file], name)], name }, { example: say, quiet, mine });
  busy(false); if (!quiet || root.querySelector('.held')) tell(T.net, true);
}
for (const b of document.querySelectorAll('[data-example]')) b.addEventListener('click', () => example(b.dataset.example, b.dataset.cap));
function wake() { if (!view) example(root.dataset.first, cap.lastElementChild.textContent, true); }
start(); wake();
for (const box of document.querySelectorAll('[data-wait]')) if (box !== root) ready(box);
