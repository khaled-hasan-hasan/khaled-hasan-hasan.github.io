// What the page shows for a checked report. Needs no browser, so the example is written into the page when the site is built.

const count = (n) => n.toLocaleString('en-US');
const arabic = n => (n === 1 ? 'رقمًا واحدًا' : n === 2 ? 'رقمين' : n <= 10 ? `${n} أرقام` : `${n} رقمًا`); // after "ما يطابق"

export const TEXT = {
  en: {
    ok: 'matches the data',
    no: 'no match found',
    may: 'needs your eye',
    sum: (all, no, may) =>
      no
        ? all === 1 ? 'No match found for this number' : `No match found for ${no} of ${all} numbers`
        : may === all
          ? all === 1 ? 'I’m not sure about this number' : 'I’m not sure about these numbers'
          : 'No wrong numbers found',
    rest: (ok, may) => [ok && `${ok} ${ok === 1 ? 'matches' : 'match'}`, may && `${may} ${may === 1 ? 'needs' : 'need'} your eye`].filter(Boolean).join(', ') + '.',
    says: 'The data says',
    report: 'In the report',
    data: 'In the data',
    rows: 'Rows used',
    query: 'The query',
    none: x => `I found no query that gives ${x}`,
    noneWhy: 'Ask where this number came from. It may be a mistake, belong to another table, or need a longer calculation than I tried.',
    has: 'The closest thing the data does have:',
    guess: 'This is how I read the sentence. Check that it is what the writer meant.',
    unsure: x => `Not sure about ${x}`,
    several: (one, near) =>
      near
        ? one ? 'This query comes close. Check whether the writer rounded the number:' : 'These queries give this number or come close to it. Check which one the writer means, and whether the number is rounded:'
        : one ? 'This query gives this number, but the sentence does not make clear that this is what it means:' : 'These queries give this number, but the sentence does not make clear which one it means:',
    nearest: 'No query is a clear match. The closest one:',
    where: 'This filter is not in the sentence:',
    gap: d => `The difference is ${d}`,
    gapOne: 'These rows explain it:',
    gapMany: 'Any of these would explain it:',
    gapNone: 'No single group of rows, and no pair of groups, gives exactly this difference.',
    same: 'The two totals are the same.',
    // The checker itself
    go: 'Check the numbers',
    stop: 'Stop',
    stopped: 'Stopped.',
    words: 'Loading the word list, 2 MB, only this once.',
    reading: 'Reading the data.',
    start: 'Reading the report.',
    step: (i, n) => `Checking number ${count(i)} of ${count(n)}`,
    looking: 'Looking for the rows.',
    size: (rows, cols) => `${count(rows)} ${rows === 1 ? 'row' : 'rows'}, ${count(cols)} ${cols === 1 ? 'column' : 'columns'}`,
    pasted: 'Pasted table',
    ready: 'Ready. Paste your report, or press the button now. Without a report, the tool writes a short one from your file and gets two numbers wrong on purpose.',
    drafted: n => `There was no report, so the tool wrote this one from your file and got ${n === 1 ? 'one number' : 'two numbers'} wrong on purpose.`,
    small: 'This file is too small to write a report about. Paste your own report.',
    nothing: 'There are no numbers to check in this text',
    nothingWhy: 'Years and dates are left out.',
    against: (name, rows) => `Checked against <bdi>${name}</bdi>, ${count(rows)} ${rows === 1 ? 'row' : 'rows'}.`,
    receipt: 'Receipt',
    close: 'Close',
    broken: 'Something went wrong. Save the data as a .csv file and try again.',
  },
  ar: {
    ok: 'يطابق البيانات',
    no: 'لم أجد ما يطابقه',
    may: 'يحتاج إلى مراجعتك',
    sum: (all, no, may) =>
      no
        ? all === 1 ? 'لم أجد في البيانات ما يطابق هذا الرقم' : `لم أجد في البيانات ما يطابق ${arabic(no)} من ${all}`
        : may === all
          ? all === 1 ? 'لست متأكدًا من هذا الرقم' : 'لست متأكدًا من هذه الأرقام'
          : 'لم أجد أرقامًا خاطئة',
    rest: (ok, may) => [ok && `المطابق: ${ok}`, may && `يحتاج إلى مراجعتك: ${may}`].filter(Boolean).join('، ') + '.',
    says: 'البيانات تقول',
    report: 'في التقرير',
    data: 'في البيانات',
    rows: 'الصفوف المستخدمة',
    query: 'الاستعلام',
    none: x => `لم أجد استعلامًا يعطي ${x}`,
    noneWhy: 'اسأل من أين جاء هذا الرقم. قد يكون خطأ، أو من جدول آخر، أو يحتاج إلى حساب أطول مما جربته.',
    has: 'أقرب ما في البيانات إلى هذه الجملة:',
    guess: 'هكذا فهمت الجملة. تأكد أن هذا ما قصده الكاتب.',
    unsure: x => `لست متأكدًا من ${x}`,
    several: (one, near) =>
      near
        ? one ? 'هذا الاستعلام يعطي رقمًا قريبًا. تأكد هل قرّب الكاتب الرقم:' : 'هذه الاستعلامات تعطي الرقم نفسه أو رقمًا قريبًا منه. تأكد أيها المقصود، وهل الرقم مقرّب:'
        : one ? 'هذا الاستعلام يعطي الرقم نفسه، لكن الجملة لا توضح أنه المقصود:' : 'هذه الاستعلامات تعطي الرقم نفسه، والجملة لا توضح أيها المقصود:',
    nearest: 'لا يوجد استعلام مطابق بوضوح. والأقرب:',
    where: 'هذا الشرط غير مذكور في الجملة:',
    gap: d => `الفرق ${d}`,
    gapOne: 'هذه الصفوف تفسره:',
    gapMany: 'أي من هذه يفسره:',
    gapNone: 'لا توجد مجموعة واحدة من الصفوف، ولا مجموعتان معًا، تعطي هذا الفرق بالضبط.',
    same: 'الإجماليان متساويان.',
    go: 'راجع الأرقام',
    stop: 'إيقاف',
    stopped: 'توقفت المراجعة.',
    words: 'جارٍ تحميل قائمة الكلمات، 2 ميجابايت، لمرة واحدة فقط.',
    reading: 'جارٍ قراءة البيانات.',
    start: 'جارٍ قراءة التقرير.',
    step: (i, n) => `مراجعة الرقم ${count(i)} من ${count(n)}`,
    looking: 'جارٍ البحث عن الصفوف.',
    size: (rows, cols) => `عدد الصفوف: ${count(rows)}، وعدد الأعمدة: ${count(cols)}`,
    pasted: 'جدول ملصوق',
    ready: 'البيانات جاهزة. الصق تقريرك، أو اضغط الزر الآن. وإذا لم يكن عندك تقرير، فستكتب الأداة تقريرًا قصيرًا من ملفك وتضع فيه رقمين خاطئين عمدًا.',
    drafted: n => `لم تضع تقريرًا، فكتبت الأداة هذا التقرير من ملفك ووضعت فيه ${n === 1 ? 'رقمًا خاطئًا' : 'رقمين خاطئين'} عمدًا.`,
    small: 'هذا الملف أصغر من أن يُكتب عنه تقرير. الصق تقريرك أنت.',
    nothing: 'لا توجد أرقام لمراجعتها في هذا النص',
    nothingWhy: 'السنوات والتواريخ لا تُراجع.',
    against: (name, rows) => `تمت المراجعة على <bdi>${name}</bdi>، وعدد صفوفه ${count(rows)}.`,
    receipt: 'الإيصال',
    close: 'إغلاق',
    broken: 'حدث خطأ. احفظ البيانات في ملف CSV وحاول مرة أخرى.',
  },
};

/** What the worker can say went wrong, and the same in Arabic. */
export const ERRORS = {
  'The word list did not load. Check the connection and try again.': 'لم تُحمّل قائمة الكلمات. تأكد من الاتصال وحاول مرة أخرى.',
  'The tool did not load completely. Check the connection and try again.': 'لم تُحمّل الأداة كاملة. تأكد من الاتصال وحاول مرة أخرى.',
  'There are no rows under the column names.': 'لا توجد صفوف تحت أسماء الأعمدة.',
  'This file has more than 300,000 rows. The Python version has no such limit.': 'في هذا الملف أكثر من 300,000 صف. نسخة Python ليس فيها هذا الحد.',
  'This is an old .xls file. Open it in Excel, save it as .xlsx or .csv, and try again.': 'هذا ملف Excel بالصيغة القديمة. افتحه في Excel واحفظه بصيغة xlsx أو csv ثم حاول مرة أخرى.',
  'This is not an .xlsx file. Save it as .xlsx or .csv and try again.': 'هذا ليس ملف xlsx. احفظه بصيغة xlsx أو csv وحاول مرة أخرى.',
  'The Excel file is damaged. Open it, save it again and retry.': 'ملف Excel تالف. افتحه واحفظه من جديد ثم حاول مرة أخرى.',
  'There is no sheet in this file. Save it as .xlsx or .csv and try again.': 'لا توجد ورقة في هذا الملف. احفظه بصيغة xlsx أو csv وحاول مرة أخرى.',
};

export const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const ltr = s => `<bdi dir="${/[ء-ي]/.test(s) ? 'rtl' : 'ltr'}">${esc(s)}</bdi>`; // "1.49 مليون" is read from the right
const iso = s => `\u2068${s}\u2069`;
const latin = s => s.replace(/[٠-٩۰-۹٫٬٪]/g, c => ({ '٫': '.', '٬': ',', '٪': '%' })[c] ?? String(c.charCodeAt(0) & 15));

/** Verdict of the engine -> what it means here. */
export const mood = a => ({ found: 'ok', unsure: 'may', differs: 'no', none: 'no' })[a.verdict];

/** The whole value, with the currency of the report: 182076.6 -> "£182,076.60". */
export function full(value, percent, text = '') {
  const v = Math.abs(value),
    whole = Math.abs(v - Math.round(v)) < 1e-9,
    d = whole ? 0 : v >= 1 ? 2 : Math.min(6, 2 - Math.floor(Math.log10(v || 1)));
  const s = v.toLocaleString('en-US', { minimumFractionDigits: percent && whole ? 0 : Math.min(d, 2), maximumFractionDigits: d });
  return (value < 0 ? '−' : '') + (percent ? '' : (/[£$€¥₹]/.exec(text)?.[0] ?? '')) + s + (percent ? '%' : '');
}

/** The data's value the way the report writes its number: "£212,077" and 182076.6 give "£182,077". */
export function like(a, x) {
  const text = latin(a.number),
    core = /\d[\d,]*(?:\.\d+)?/.exec(text)?.[0],
    signed = x.kind === 'growth' || x.kind === 'change';
  if (!core) return full(x.value, x.percent, text);
  const written = Number(core.replaceAll(',', '')),
    scale = written ? Math.abs(a.value) / written : 1,
    digits = core.split('.')[1]?.length ?? 0;
  let s = core;
  for (let d = digits; s === core && d < digits + 3; d++) s = (Math.abs(x.value) / scale).toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
  s = text.replace(core, s);
  if (signed) return (x.value < 0 ? '−' : '+') + s.replace(/^[-−+]/, '');
  return a.value < 0 && x.value > 0 ? s.replace(/^[-−]/, '') : s;
}

/** Is the data's value the number in the report, as far as the report writes it out? */
function same(a, x) {
  const core = /\d[\d,]*(?:\.\d+)?/.exec(latin(a.number))?.[0],
    written = Number(core?.replaceAll(',', '')),
    scale = written ? Math.abs(a.value) / written : 1;
  return Math.abs(Math.abs(x.value) / scale - written) <= 0.5000001 / 10 ** (core?.split('.')[1]?.length ?? 0);
}

/** A query in words. */
export const say = (x, ar) => (ar ? x.arabic : x.kind === 'count' ? x.says.replace(/^(All rows|Rows)/, 'Number of rows') : x.says);

/** One number in the text. A wrong one has the right one next to it. */
function mark(a, i, T, ar) {
  const m = mood(a),
    fix = a.verdict === 'differs' ? ` <ins>${ltr(like(a, a.best))}</ins>` : '',
    number = `<button type="button" class="n${m === 'ok' ? '' : ' ' + m}" data-a="${i}" aria-label="${esc(a.number)}, ${T[m]}">${ltr(a.number)}</button>`;
  return `<span class="nw">${number}${fix}</span>`;
}

/** A table reads the way of its first letter, and so do the cells that hold only a number. */
const way = rows => {
  const c = /\p{L}/u.exec(rows.flatMap(r => r.cells).join(' '))?.[0];
  return c ? ` dir="${/[\u0590-\u08ff]/.test(c) ? 'rtl' : 'ltr'}"` : '';
};

/** The text with every number marked. */
export function reportHtml({ lines, answers }, ar) {
  const T = TEXT[ar ? 'ar' : 'en'],
    out = [];
  let open = '';
  const into = (tag, dir = '') => {
    if (open === tag) return;
    if (open) out.push(open === 'table' ? '</tbody></table></div>' : `</${open}>`);
    if (tag) out.push(tag === 'table' ? `<div class="scroll"><table${dir}><tbody>` : `<${tag}>`);
    open = tag;
  };
  const words = (text, marks) => {
    let s = '',
      at = 0;
    for (const m of marks) {
      s += esc(text.slice(at, m.start)) + mark(answers[m.answer], m.answer, T, ar);
      at = m.end;
    }
    return s + esc(text.slice(at));
  };
  for (const [n, l] of lines.entries()) {
    if (l.what === 'row') {
      const end = lines.findIndex((o, k) => k > n && o.what !== 'row');
      into('table', way(lines.slice(n, end < 0 ? undefined : end)));
      out.push('<tr>' + l.cells.map((c, k) => `<td><bdi>${words(c, l.marks.filter(m => m.cell === k))}</bdi></td>`).join('') + '</tr>');
    } else if (l.what === 'item') {
      into('ul');
      out.push(`<li dir="auto">${words(l.text, l.marks)}</li>`);
    } else {
      into('');
      if (l.what !== 'empty') out.push(l.what === 'heading' ? `<h3 dir="auto">${words(l.text, l.marks)}</h3>` : `<p dir="auto">${words(l.text, l.marks)}</p>`);
    }
  }
  into('');
  return out.join('\n');
}

const line = (k, v) => `<div><dt>${k}</dt><dd dir="ltr">${v}</dd></div>`;
const sql = s => `<pre dir="ltr">${esc(s)}</pre>`;

/** The receipt of one number. */
export function slipHtml(a, ar) {
  const T = TEXT[ar ? 'ar' : 'en'],
    x = a.best,
    m = mood(a),
    number = ltr(a.number);
  const box = q => `<div class="or"><h4>${esc(say(q, ar))}</h4><b>${ltr(full(q.value, q.percent, a.number))}</b>${sql(q.sql)}</div>`;
  if (a.verdict === 'none') return `<h3>${T.none(number)}</h3><p class="why">${T.noneWhy}</p>${a.plain ? `<p class="why">${T.has}</p>${box(a.plain)}` : ''}`;
  if (a.verdict === 'unsure') {
    const fits = [x, ...a.others].filter(q => q.fits).slice(0, 3);
    const list = fits.length ? fits : [x],
      near = !fits.every(q => same(a, q)); // 161 fits a report that says 160, but it is not the same number
    return `<h3>${T.unsure(number)}</h3><p class="why">${fits.length ? T.several(fits.length === 1, near) : T.nearest}</p>${list.map(box).join('')}`;
  }
  const extra = x.assumes.map(([c, v]) => (ar ? `${iso(c)}: ${iso(v)}` : `${c} is ${v}`));
  return `<h3>${esc(say(x, ar))}</h3><span class="big">${ltr(full(x.value, x.percent, a.number))}</span>
<dl>${line(T.report, `<span class="${m === 'no' ? 'bad' : 'ok'}">${esc(a.number)}</span>`)}${line(T.data, esc(full(x.value, x.percent, a.number)))}${line(T.rows, count(x.rows))}</dl>${
    extra.length ? `<p class="why">${T.where} ${esc(extra.join(ar ? '، ' : ', '))}</p>` : ''
  }${m === 'no' ? `<p class="why">${T.guess}</p>` : ''}${sql(x.sql)}`;
}

/** "No match found for 2 of 12 numbers", and how the others did. */
export function sumOf(answers, ar) {
  const T = TEXT[ar ? 'ar' : 'en'],
    n = k => answers.filter(a => mood(a) === k).length;
  return [T.sum(answers.length, n('no'), n('may')), T.rest(n('ok'), n('may'))];
}

/** Which rows explain the difference between two totals. */
export function gapHtml({ difference, found, text }, ar) {
  const T = TEXT[ar ? 'ar' : 'en'];
  if (!difference) return `<h3>${T.same}</h3>`;
  const head = `<h3>${T.gap(ltr(full(difference, false, text)))}</h3>`;
  if (!found.length) return `${head}<p>${T.gapNone}</p>`;
  return `${head}<p>${found.length === 1 ? T.gapOne : T.gapMany}</p>${found
    .slice(0, 3)
    .map(x => `<div class="or"><h4>${esc(say(x, ar))}</h4><b>${ltr(full(x.value, false, text))}</b><span class="s">${T.rows}: ${count(x.rows)}</span>${sql(x.sql)}</div>`)
    .join('')}`;
}
