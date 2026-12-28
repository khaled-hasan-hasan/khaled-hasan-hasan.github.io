// The report checker. All the work happens in worker.js, on the visitor's own computer.
import { ERRORS, TEXT, esc, gapHtml, mood, reportHtml, slipHtml, sumOf } from './view.js';

const $ = id => document.getElementById(id);
const ar = document.documentElement.lang === 'ar',
  T = TEXT[ar ? 'ar' : 'en'],
  EXAMPLE = { name: 'orders-abroad.csv', url: '/data/orders-abroad.csv' },
  NET = 'The tool did not load completely. Check the connection and try again.';
const report = $('report'),
  slip = $('slip'),
  text = $('text'),
  go = $('go'),
  say = $('say'),
  bar = $('bar'),
  sheet = $('sheet');
const first = { text: text.defaultValue, answers: JSON.parse($('first').textContent), report: report.innerHTML, sum: $('sum').innerHTML, note: $('note').innerHTML };
let answers = first.answers;

/* ---- the worker ---- */
let worker,
  loaded = null, // the data the worker holds
  loading = null, // the data on their way to it
  last = 0,
  known = false, // it has its list of words
  part = ''; // how much of the list has arrived
const waiting = new Map(),
  because = why => Object.assign(new Error(''), { [why]: true });
function ask(job, step) {
  if (!worker) {
    worker = new Worker(new URL('worker.js', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }) => {
      if (data.share) return share(data.share);
      const w = waiting.get(data.id);
      if (!w) return;
      if (data.step) return w.step?.(...data.step);
      waiting.delete(data.id);
      if (data.error === undefined) known = true;
      data.error === undefined ? w.ok(data.done) : w.no(new Error(data.error));
    };
    worker.onerror = e => stop(new Error(e.message ? '' : NET));
  }
  return new Promise((ok, no) => {
    waiting.set(++last, { ok, no, step });
    worker.postMessage({ id: last, ...job });
  });
}
/** What a visitor reads while the data are on their way. */
const reading = () => (known ? T.reading : T.words + part);
function share(x) {
  part = ` ${Math.floor(x * 10) * 10}%`;
  for (const out of [say, $('data-say'), $('gap-say')]) if (out.textContent.startsWith(T.words)) out.textContent = reading();
}
function stop(reason) {
  worker?.terminate();
  loading?.no(reason);
  worker = loaded = loading = null;
  const all = [...waiting.values()];
  waiting.clear();
  for (const w of all) w.no(reason);
}
const trouble = e => (e.message in ERRORS ? (ar ? ERRORS[e.message] : e.message) : e.message === T.small ? T.small : T.broken);
/** Runs a job and tells how it goes in `out`. Gives back whether it finished. */
async function tell(out, job) {
  out.classList.remove('warn');
  try {
    await job();
    out.textContent = '';
    return true;
  } catch (e) {
    if (e.replaced) return false; // a newer choice speaks for itself
    out.textContent = e.stopped ? T.stopped : trouble(e);
    out.classList.toggle('warn', !e.stopped);
    return false;
  }
}

/* ---- the data ---- */
let source = EXAMPLE,
  drafted = ''; // the report the tool wrote itself, when there was none
/** Puts the chosen data in the worker. Everything that needs them waits for the same reading. */
function load() {
  if (loaded === source) return Promise.resolve();
  if (loading?.source === source) return loading.done;
  const wanted = source,
    { name, url, file, pasted, sheet: number, key, before } = wanted,
    same = () => {
      if (source !== wanted) throw because('replaced');
    };
  const read = async () => {
    let body = file;
    if (url) {
      const r = await fetch(url).catch(() => {});
      if (!r?.ok) throw new Error(NET);
      body = new Blob([await r.arrayBuffer()]);
      same();
    }
    const d = await ask({ do: 'load', name, file: body, text: pasted, sheet: number, key });
    loaded = wanted;
    same();
    wanted.rows = d.rows;
    $('data-name').textContent = name;
    $('data-rows').textContent = T.size(d.rows, d.columns.length);
    if (number === undefined) {
      sheet.parentElement.hidden = d.sheets.length < 2;
      sheet.replaceChildren(...d.sheets.map((s, i) => new Option(s, i, false, i === d.sheet)));
    }
    if (wanted !== EXAMPLE && (text.value === first.text || text.value === drafted)) text.value = '';
  };
  const mine = { source: wanted };
  mine.done = new Promise((ok, no) => {
    mine.no = no; // the Stop button does not wait for a download
    read().then(ok, no);
  }).catch(e => {
    same();
    if (!e.stopped && before) source = before; // a file that can't be read leaves the data that were there
    throw e;
  });
  loading = mine;
  const over = () => loading === mine && (loading = null);
  mine.done.then(over, over);
  return mine.done;
}
/** The newest choice wins. A check that is running starts again with it. */
async function use(next) {
  const out = $('data-say');
  source = { key: ++last, ...next, before: source.before ?? source }; // another sheet of the same file keeps its key
  if (checking) stop(because('replaced'));
  out.textContent = reading();
  const mine = source;
  if ((await tell(out, load)) && source === mine) {
    delete source.before;
    if (!checking && !text.value.trim()) out.textContent = T.ready;
  }
}
/** Does a job with the chosen data, and does it again when other data are chosen in the meantime. */
async function withData(out, job) {
  for (;;) {
    const s = source;
    try {
      if (loaded !== s) out.textContent = reading();
      await load();
      const r = await job();
      if (s === source) return r;
    } catch (e) {
      if (!e.replaced) throw e;
    }
  }
}
$('file').addEventListener('change', e => {
  const [file] = e.target.files;
  if (file) use({ name: file.name, file });
  e.target.value = '';
});
let cells = ''; // the pasted cells that were read last
const paste = e => {
  const v = e.target.value;
  if (!v.trim() || v === cells) return;
  cells = v;
  use({ name: T.pasted, pasted: v });
};
$('paste').addEventListener('change', paste);
$('paste').addEventListener('input', e => /^insertFrom(Paste|Drop)$/.test(e.inputType) && paste(e));
sheet.addEventListener('change', () => use({ ...source, sheet: Number(sheet.value) }));
// A file can be dropped anywhere on the page. The browser would open it otherwise.
const drop = $('file').closest('.drop');
for (const [name, on] of [['dragover', true], ['dragleave', false], ['drop', false]])
  document.addEventListener(name, e => {
    if (!e.dataTransfer?.types.includes('Files')) return;
    e.preventDefault();
    drop.classList.toggle('over', on);
    const file = name === 'drop' && e.dataTransfer.files[0];
    if (!file) return;
    drop.scrollIntoView({ block: 'center' });
    use({ name: file.name, file });
  });

/* ---- the report ---- */
let box,
  opened = 0;
function choose(i, open) {
  const html = slipHtml(answers[i], ar);
  for (const b of report.querySelectorAll('[data-a]')) b.setAttribute('aria-pressed', b.dataset.a === String(i));
  slip.innerHTML = html;
  if (!open || !matchMedia('(max-width: 900px)').matches) return;
  if (!box) {
    box = document.createElement('dialog');
    box.id = 'rc';
    box.setAttribute('aria-label', T.receipt);
    box.addEventListener('click', e => ((e.target === box && performance.now() - opened > 500) || e.target.closest('.x')) && box.close());
    document.body.append(box);
  }
  box.innerHTML = `<div class="rc"><button type="button" class="x" aria-label="${T.close}">×</button>${html}</div>`;
  if (box.open) return;
  opened = performance.now();
  box.showModal();
}
const worst = () => Math.max(0, ['no', 'may', 'ok'].reduce((i, m) => (i < 0 ? answers.findIndex(a => mood(a) === m) : i), -1));
report.addEventListener('click', e => {
  const b = e.target.closest('[data-a]');
  if (b) choose(Number(b.dataset.a), true);
});

function show(html, sum, note, own) {
  report.innerHTML = html;
  $('sum').innerHTML = sum;
  $('note').innerHTML = note;
  $('again').hidden = !own;
  $('about').hidden = source !== EXAMPLE;
  slip.hidden = !answers.length;
  if (answers.length) choose(worst(), false);
  $('sum').focus({ preventScroll: true });
  $('try').scrollIntoView();
}

let checking = false;
go.addEventListener('click', async () => {
  if (checking) return stop(because('stopped'));
  checking = true;
  go.textContent = T.stop;
  await tell(say, async () => {
    let wrong, r;
    await withData(say, async () => {
      $('data-say').textContent = '';
      wrong = 0;
      if (!text.value.trim()) {
        const d = await ask({ do: 'draft', lang: ar ? 'ar' : 'en' });
        if (!d.changed.length) throw new Error(T.small);
        text.value = drafted = d.text;
        wrong = d.changed.length;
      }
      say.textContent = T.start;
      bar.hidden = false;
      bar.value = 0;
      r = await ask({ do: 'check', text: text.value }, (i, n) => {
        say.textContent = T.step(i + 1, n);
        bar.value = i / n;
      });
    });
    answers = r.answers;
    const [sum, rest] = sumOf(answers, ar);
    show(reportHtml(r, ar), esc(answers.length ? sum : T.nothing), `${wrong ? `${T.drafted(wrong)} ` : ''}${esc(answers.length ? rest : T.nothingWhy)} ${T.against(esc(source.name), source.rows)}`, true);
  });
  checking = false;
  bar.hidden = true;
  go.textContent = T.go;
});
$('again').addEventListener('click', () => {
  answers = first.answers;
  source = EXAMPLE;
  if (checking) stop(because('stopped'));
  text.value = first.text;
  cells = '';
  $('data-name').textContent = EXAMPLE.name;
  $('data-rows').textContent = $('data-rows').dataset.first;
  $('data-say').textContent = '';
  sheet.parentElement.hidden = true;
  show(first.report, first.sum, first.note, false);
});

/* ---- two totals ---- */
let totals = 0;
$('gap').addEventListener('submit', async e => {
  e.preventDefault();
  const out = $('gap-say'),
    mine = ++totals,
    [a, b] = ['a', 'b'].map(k => e.target.elements[k].value.trim());
  out.textContent = T.looking;
  await tell(out, async () => {
    const r = await withData(out, () => {
      out.textContent = T.looking;
      return ask({ do: 'gap', a, b });
    });
    if (mine !== totals) throw because('replaced');
    $('gap-out').innerHTML = gapHtml(r, ar);
  });
});

/* The words come ahead, as soon as a visitor turns to the tool. */
for (const box of [$('own'), $('gap')])
  for (const type of ['pointerenter', 'focusin', 'touchstart']) box.addEventListener(type, () => worker || navigator.connection?.saveData || ask({ do: 'words' }).catch(() => {}), { once: true, passive: true });
const kept = () => paste({ target: $('paste') }); // cells that are in the box without an event: the browser puts them back after a reload or a return
kept();
addEventListener('pageshow', () => setTimeout(kept));
if (window.ready) window.ready($('main'));
else {
  $('main').removeAttribute('data-wait');
  document.head.append(Object.assign(document.createElement('script'), { src: '/assets/site.js?2' })); // the shared script did not arrive: ask again
}
