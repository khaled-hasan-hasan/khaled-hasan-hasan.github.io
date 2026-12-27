// The report checker. All the work happens in worker.js, on the visitor's own computer.
import { ERRORS, TEXT, esc, gapHtml, mood, reportHtml, slipHtml, sumOf } from './view.js';

const $ = id => document.getElementById(id);
const ar = document.documentElement.lang === 'ar',
  T = TEXT[ar ? 'ar' : 'en'],
  EXAMPLE = { name: 'orders-abroad.csv', url: '/data/orders-abroad.csv' };
const report = $('report'),
  slip = $('slip'),
  text = $('text'),
  go = $('go'),
  say = $('say'),
  bar = $('bar'),
  sheet = $('sheet');
const first = { text: text.value, answers: JSON.parse($('first').textContent), report: report.innerHTML, sum: $('sum').innerHTML, note: $('note').innerHTML };
let answers = first.answers;

/* ---- the worker ---- */
let worker,
  loaded = null, // what the worker holds now
  last = 0;
const waiting = new Map();
function ask(job, step) {
  if (!worker) {
    worker = new Worker(new URL('worker.js', import.meta.url), { type: 'module' });
    worker.onmessage = ({ data }) => {
      const w = waiting.get(data.id);
      if (!w) return;
      if (data.step) return w.step?.(...data.step);
      waiting.delete(data.id);
      data.error === undefined ? w.ok(data.done) : w.no(new Error(data.error));
    };
    worker.onerror = () => stop(new Error(''));
  }
  return new Promise((ok, no) => {
    waiting.set(++last, { ok, no, step });
    worker.postMessage({ id: last, ...job });
  });
}
function stop(reason) {
  worker?.terminate();
  worker = loaded = null;
  const all = [...waiting.values()];
  waiting.clear();
  for (const w of all) w.no(reason);
}
const trouble = e => (e.message in ERRORS ? (ar ? ERRORS[e.message] : e.message) : e.message === T.small ? T.small : T.broken);

/* ---- one thing at a time ---- */
let busy = false;
async function work(out, job) {
  if (busy) return;
  busy = true;
  out.classList.remove('warn');
  go.textContent = T.stop;
  try {
    await job();
    out.textContent = '';
  } catch (e) {
    out.textContent = e.stopped ? T.stopped : trouble(e);
    out.classList.toggle('warn', !e.stopped);
  }
  busy = false;
  bar.hidden = true;
  go.textContent = T.go;
}

/* ---- the data ---- */
let source = EXAMPLE;
async function load(out) {
  if (loaded === source) return;
  out.textContent = worker ? T.reading : T.words;
  const { name, url, file, pasted, sheet: number } = source,
    wanted = source;
  let body = file;
  if (url) {
    const r = await fetch(url);
    if (!r.ok) throw new Error('');
    body = await r.blob();
  }
  const d = await ask({ do: 'load', name, file: body, text: pasted, sheet: number });
  loaded = wanted;
  Object.assign(wanted, { rows: d.rows });
  $('data-name').textContent = name;
  $('data-rows').textContent = T.size(d.rows, d.columns.length);
  if (number === undefined) {
    sheet.parentElement.hidden = d.sheets.length < 2;
    sheet.replaceChildren(...d.sheets.map((s, i) => new Option(s, i, false, i === d.sheet)));
  }
}
let drafted = ''; // the report the tool wrote itself, when there was none
async function use(next) {
  if (busy) return;
  source = next;
  if (text.value === first.text || text.value === drafted) text.value = '';
  say.textContent = '';
  const out = $('data-say');
  await work(out, () => load(out));
  if (loaded === next && !text.value.trim()) out.textContent = T.ready;
}
$('file').addEventListener('change', e => {
  const [file] = e.target.files;
  if (file) use({ name: file.name, file });
  e.target.value = '';
});
$('paste').addEventListener('change', e => e.target.value.trim() && use({ name: T.pasted, pasted: e.target.value }));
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
let box;
function choose(i, open) {
  const html = slipHtml(answers[i], ar);
  for (const b of report.querySelectorAll('[data-a]')) b.setAttribute('aria-pressed', b.dataset.a === String(i));
  slip.innerHTML = html;
  if (!open || !matchMedia('(max-width: 900px)').matches) return;
  if (!box) {
    box = document.createElement('dialog');
    box.id = 'rc';
    box.setAttribute('aria-label', T.receipt);
    box.addEventListener('click', e => (e.target === box || e.target.closest('.x')) && box.close());
    document.body.append(box);
  }
  box.innerHTML = `<div class="rc"><button type="button" class="x" aria-label="${T.close}">×</button>${html}</div>`;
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

go.addEventListener('click', () => {
  if (busy) return stop(Object.assign(new Error(''), { stopped: true }));
  work(say, async () => {
    await load(say);
    $('data-say').textContent = '';
    let wrong = 0;
    if (!text.value.trim()) {
      const d = await ask({ do: 'draft', lang: ar ? 'ar' : 'en' });
      if (!d.changed.length) throw new Error(T.small);
      text.value = drafted = d.text;
      wrong = d.changed.length;
    }
    say.textContent = T.start;
    bar.hidden = false;
    bar.value = 0;
    const r = await ask({ do: 'check', text: text.value }, (i, n) => {
      say.textContent = T.step(i + 1, n);
      bar.value = i / n;
    });
    answers = r.answers;
    const [sum, rest] = sumOf(answers, ar);
    show(reportHtml(r, ar), esc(answers.length ? sum : T.nothing), `${wrong ? `${T.drafted(wrong)} ` : ''}${esc(answers.length ? rest : T.nothingWhy)} ${T.against(esc(source.name), source.rows)}`, true);
  });
});
$('again').addEventListener('click', () => {
  answers = first.answers;
  source = EXAMPLE;
  text.value = first.text;
  $('data-name').textContent = EXAMPLE.name;
  $('data-rows').textContent = $('data-rows').dataset.first;
  sheet.parentElement.hidden = true;
  show(first.report, first.sum, first.note, false);
});

/* ---- two totals ---- */
$('gap').addEventListener('submit', e => {
  e.preventDefault();
  const [a, b] = ['a', 'b'].map(k => e.target.elements[k].value.trim());
  work($('gap-say'), async () => {
    await load($('gap-say'));
    $('gap-say').textContent = T.looking;
    $('gap-out').innerHTML = gapHtml(await ask({ do: 'gap', a, b }), ar);
  });
});
