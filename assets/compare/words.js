// Every word that the result of a comparison can say, in English and Arabic.
import { WORDS as TABLE, count } from '../instant/words.js';

const and = (l, w = 'and') => (l.length < 2 ? l.join('') : `${l.slice(0, -1).join(', ')} ${w} ${l.at(-1)}`), many = n => +String(n).replace(/\D/g, '') !== 1;

const EN = {
  ...TABLE.en, and,
  head: n => (many(n) ? `${n} rows do not match` : '1 row does not match'), headOk: 'Every row matches', files: (a, b) => `${a} and ${b}`, oldR: 'Old report', newR: 'New report',
  by: l => `Rows are matched by ${and(l)}.`, noKey: 'No column names the rows, so the first row is compared with the first row, and so on.', vals: l => `Compared: ${l.join(', ')}.`, noVals: 'Nothing else is compared.', leftOut: l => `Not compared: ${l.join(', ')}.`, extra: (a, b) => `Some rows have the same key (${[a && `${a} more in the old report`, b && `${b} more in the new one`].filter(Boolean).join(', ')}), so their numbers are added together.`,
  colsA: l => `Only the old report has ${l}.`, colsB: l => `Only the new report has ${l}.`, more: n => `${n} more`,
  tab: { same: 'The same', changed: 'Different', onlyA: 'Only in the old report', onlyB: 'Only in the new report' }, short: { same: 'The same', changed: 'Different', onlyA: 'Only old', onlyB: 'Only new' }, of: p => `${p} of all rows`,
  totals: 'Totals', col: { number: 'Number', old: 'Old', fresh: 'New', gap: 'Gap', what: 'Column', row: 'Row' }, rowsN: 'Rows', equal: 'Same', mean: n => `${n}, average`, look: n => `Show where the gap in ${n} is`,
  where: n => `Where the gap in ${n} is`, split: 'Split the gap by', all: x => `All of it is in ${x}.`, most: (p, x) => `${p} of the differences are in ${x}.`, some: (p, l) => `${p} of the differences are in ${and(l)}.`, wide: n => `The differences are spread over ${n}.`, noWhere: n => `${n} is the same everywhere.`, others: n => `${n} others`, tip: [a => `Old: ${a}`, b => `New: ${b}`, g => `Gap: ${g}`],
  causes: 'What stands out', twinB: 'Treat them as one',
  cause: {
    period: x => `The ${x.end ? `${x.old ? 'old' : 'new'} report goes on until ${x.far}, the ${x.old ? 'new' : 'old'} one stops at ${x.other}` : `${x.old ? 'old' : 'new'} report starts on ${x.far}, the ${x.old ? 'new' : 'old'} one on ${x.other}`}. That leaves ${many(x.n) ? `${x.n} rows` : '1 row'} without a partner.`,
    apart: x => `The two reports cover different dates: ${x.a} and ${x.b}. So the rows are matched without the date.`,
    names: x => (x.a && x.b ? `Only the old report has ${x.a} in ${x.col}. Only the new one has ${x.b}.` : `Only the ${x.a ? 'old' : 'new'} report has ${x.a || x.b} in ${x.col}.`), twin: (a, b, num) => `${a} and ${b} look like the same thing${num ? ': their numbers are the same' : ''}.`,
    filter: x => (x.whole ? `Every row ${x.blank ? `without a ${x.col}` : `with ${x.val} in ${x.col}`} is missing from the ${x.old ? 'new' : 'old'} report (${many(x.n) ? `${x.n} rows` : '1 row'}). ${x.blank ? 'A join can drop them.' : 'A filter can be the reason.'}` : `${x.n} of the ${x.of} rows that are only in the ${x.old ? 'old' : 'new'} report have ${x.blank ? `no ${x.col}` : `${x.val} in ${x.col}`}.`),
    twice: x => `${many(x.n) ? `${x.n} rows are` : '1 row is'} in the ${x.old ? 'old' : 'new'} report more than once. That changes ${x.field} by ${x.gap}.${x.val ? ` All of them have ${x.val} in ${x.col}, so a lookup table may hold it twice.` : ''}`,
    sign: x => `In ${many(x.n) ? `${x.n} rows` : '1 row'} ${x.field} has the opposite sign: plus in one report, minus in the other.`,
    factor: x => (x.neat ? `${x.field} is ${x.by} times ${x.up ? 'bigger' : 'smaller'} in the new report. One of them may be in ${['100', '10'].includes(x.by) ? 'percent' : 'thousands or millions'}.` : `${x.field} in the new report is ${x.by} times the old one in ${x.n} of ${x.of} rows. That looks like a tax, a discount or an exchange rate.`),
    round: x => `${x.field} is rounded to whole numbers in the ${x.old ? 'old' : 'new'} report.`,
    part: x => `${x.n === x.of ? `All ${x.of}` : `${x.n} of the ${x.of}`} rows with a different value have ${x.blank ? `no ${x.col}` : `${x.val} in ${x.col}`}.`,
    moved: x => `${x.field} adds up to the same in both reports, but ${x.n} rows differ. Something moved from one row to another.`,
    zero: x => `${many(x.n) ? `${x.n} cells are` : '1 cell is'} 0 in one report and empty in the other. They count as the same.`, zeros: x => `${many(x.n) ? `${x.n} rows are` : '1 row is'} in one report only and ${many(x.n) ? 'hold' : 'holds'} nothing but zeros. That counts as the same.`,
  },
  read: 'How the files were read', readNone: 'It is one clean table, so it was read as it is.', order: { mdy: 'They are read as month/day.', dmy: 'They are read as day/month.' }, turned: 'The other report shows that this is right.', turn: { mdy: 'Read them as day/month', dmy: 'Read them as month/day' }, nCols: n => (many(n) ? `${n} columns` : '1 column'),
  title: { same: 'Rows that agree', changed: 'Rows with a different value', onlyA: 'Rows only in the old report', onlyB: 'Rows only in the new report' }, none: 'No rows here.', times: n => `${n} rows added together`, inOld: 'old', inNew: 'new', blankC: 'empty',
  save: 'Download the differences', set: 'Change what is compared', keys: 'Match rows by', fields: 'Compare', tol: 'Ignore gaps up to', same2: 'The same column with another name', noPair: 'no partner', done: 'Done', one: (a, b) => `${a} = ${b}`,
  noPairs: 'The two reports share no columns', noPairsSay: 'Neither the names nor the values are alike. Choose here which column of the old report belongs to which column of the new one.', noRows: 'No row of the old report meets a row of the new one', noRowsSay: 'Choose other columns to match the rows by.',
  result: 'Result', csv: { old: n => `${n}, old`, fresh: n => `${n}, new`, gap: n => `${n}, gap`, oldRow: 'Row in the old file', newRow: 'Row in the new file' }, xl: { sum: 'Summary', rows: 'Differences', count: 'Count', order: 'Their order' },
  half: { a: 'Now add the new report', b: 'Now add the old report' }, comma: ', ', nRows: (n, k) => (k === 1 ? '1 row' : `${n} rows`), twoSay: n => `This file has ${n} sheets with tables. Are the two reports in the same file?`, two: 'Compare two of its sheets',
};

const AND = l => l.join(' و'), rows = n => count(n, 'row');
const AR = {
  ...TABLE.ar, and: AND,
  head: n => `الصفوف التي لا تتطابق: ${n}`, headOk: 'كل الصفوف متطابقة', files: (a, b) => `${a} و${b}`, oldR: 'التقرير القديم', newR: 'التقرير الجديد',
  by: l => `الصفوف مطابَقة حسب ${AND(l)}.`, noKey: 'لا يوجد عمود يميّز الصفوف، فيُقارن الصف الأول بالصف الأول، وهكذا.', vals: l => `المقارنة في: ${l.join('، ')}.`, noVals: 'لا توجد أعمدة أخرى للمقارنة.', leftOut: l => `خارج المقارنة: ${l.join('، ')}.`, extra: (a, b) => `بعض الصفوف لها المفتاح نفسه (${[a && `زيادة في القديم: ${a}`, b && `زيادة في الجديد: ${b}`].filter(Boolean).join('، ')})، فجُمعت أرقامها معًا.`,
  colsA: l => `في القديم فقط: ${l}.`, colsB: l => `في الجديد فقط: ${l}.`, more: n => `${n} غيرها`,
  tab: { same: 'متطابقة', changed: 'مختلفة', onlyA: 'في التقرير القديم فقط', onlyB: 'في التقرير الجديد فقط' }, short: { same: 'متطابقة', changed: 'مختلفة', onlyA: 'القديم فقط', onlyB: 'الجديد فقط' }, of: p => `${p} من كل الصفوف`,
  totals: 'الإجماليات', col: { number: 'الرقم', old: 'القديم', fresh: 'الجديد', gap: 'الفرق', what: 'العمود', row: 'الصف' }, rowsN: 'الصفوف', equal: 'متساوٍ', mean: n => `متوسط ${n}`, look: n => `أين الفرق في ${n}`,
  where: n => `أين الفرق في ${n}`, split: 'تقسيم الفرق حسب', all: x => `كله في ${x}.`, most: (p, x) => `${p} من الاختلافات في ${x}.`, some: (p, l) => `${p} من الاختلافات في ${AND(l)}.`, wide: n => `الاختلافات موزعة على ${n}.`, noWhere: n => `${n}: لا فرق في أي مكان.`, others: n => `${n} غيرها`, tip: [a => `القديم: ${a}`, b => `الجديد: ${b}`, g => `الفرق: ${g}`],
  causes: 'ما يلفت النظر', twinB: 'اعتبرهما اسمًا واحدًا',
  cause: {
    period: x => (x.end ? `${x.old ? 'القديم' : 'الجديد'} يستمر حتى ${x.far}، و${x.old ? 'الجديد' : 'القديم'} يتوقف عند ${x.other}.` : `${x.old ? 'القديم' : 'الجديد'} يبدأ من ${x.far}، و${x.old ? 'الجديد' : 'القديم'} يبدأ من ${x.other}.`) + ` الصفوف التي لا مقابل لها بسبب ذلك: ${x.n}.`,
    apart: x => `كل تقرير يغطي تواريخ مختلفة: ${x.a}، ثم ${x.b}. لذلك طُوبقت الصفوف بدون التاريخ.`,
    names: x => (x.a && x.b ? `في ${x.col}: القديم وحده فيه ${x.a}، والجديد وحده فيه ${x.b}.` : `في ${x.col}: ${x.a ? 'القديم' : 'الجديد'} وحده فيه ${x.a || x.b}.`), twin: (a, b, num) => `يبدو أن ${a} و${b} شيء واحد${num ? '، لأن أرقامهما متساوية' : ''}.`,
    filter: x => (x.whole ? `كل الصفوف التي ${x.blank ? `ليس فيها ${x.col}` : `فيها ${x.val} في ${x.col}`} غير موجودة في التقرير ${x.old ? 'الجديد' : 'القديم'} (${x.n}). ${x.blank ? 'قد يسقطها ربط الجداول.' : 'قد يكون السبب فلترًا.'}` : `من الصفوف الموجودة في ${x.old ? 'القديم' : 'الجديد'} فقط وعددها ${x.of}، هناك ${x.n} ${x.blank ? `بلا ${x.col}` : `فيها ${x.val} في ${x.col}`}.`),
    twice: x => `صفوف مكررة في التقرير ${x.old ? 'القديم' : 'الجديد'}: ${x.n}. هذا يغيّر ${x.field} بمقدار ${x.gap}.${x.val ? ` كلها فيها ${x.val} في ${x.col}، فقد يكون مكررًا في جدول مرتبط.` : ''}`,
    sign: x => `إشارة ${x.field} معكوسة: موجبة في تقرير وسالبة في الآخر. عدد الصفوف: ${x.n}.`,
    factor: x => (x.neat ? `${x.field} في التقرير الجديد ${x.up ? 'أكبر' : 'أصغر'} ${x.by} مرة. قد يكون أحدهما ${['100', '10'].includes(x.by) ? 'نسبة مئوية' : 'بالآلاف أو بالملايين'}.` : `${x.field} في التقرير الجديد يساوي القديم مضروبًا في ${x.by}، في ${x.n} من ${x.of} من الصفوف. يبدو هذا ضريبة أو خصمًا أو سعر صرف.`),
    round: x => `${x.field} مقرّب إلى أرقام صحيحة في التقرير ${x.old ? 'القديم' : 'الجديد'}.`,
    part: x => `${x.n === x.of ? `كل الصفوف المختلفة وعددها ${x.of}` : `من الصفوف المختلفة وعددها ${x.of}، هناك ${x.n}`} ${x.blank ? `بلا ${x.col}` : `فيها ${x.val} في ${x.col}`}.`,
    moved: x => `إجمالي ${x.field} متساوٍ في التقريرين، لكن هناك ${x.n} من الصفوف المختلفة. شيء ما انتقل من صف إلى آخر.`,
    zero: x => `خلايا قيمتها 0 في تقرير وفارغة في الآخر: ${x.n}. تُحسب متساوية.`, zeros: x => `صفوف في تقرير واحد فقط وليس فيها إلا أصفار: ${x.n}. تُحسب متطابقة.`,
  },
  read: 'كيف قرأت الأداة الملفين', readNone: 'الملف جدول واحد مرتب، فقُرئ كما هو.', order: { mdy: 'مقروءة شهر/يوم.', dmy: 'مقروءة يوم/شهر.' }, turned: 'التقرير الآخر يؤكد هذه القراءة.', turn: { mdy: 'اقرأها يوم/شهر', dmy: 'اقرأها شهر/يوم' }, nCols: n => count(n, 'column'),
  title: { same: 'الصفوف المتطابقة', changed: 'الصفوف التي فيها قيمة مختلفة', onlyA: 'صفوف في التقرير القديم فقط', onlyB: 'صفوف في التقرير الجديد فقط' }, none: 'لا توجد صفوف هنا.', times: n => `مجموع ${n} من الصفوف`, inOld: 'القديم', inNew: 'الجديد', blankC: 'فارغ',
  save: 'تنزيل الاختلافات', set: 'تغيير ما يُقارن', keys: 'مطابقة الصفوف حسب', fields: 'المقارنة في', tol: 'تجاهل الفروق حتى', same2: 'العمود نفسه باسم آخر', noPair: 'بلا مقابل', done: 'تم', one: (a, b) => `${a} = ${b}`,
  noPairs: 'لا توجد أعمدة مشتركة بين التقريرين', noPairsSay: 'لا الأسماء متشابهة ولا القيم. اختر هنا أي عمود في القديم يقابل أي عمود في الجديد.', noRows: 'لا يوجد صف في القديم يقابل صفًا في الجديد', noRowsSay: 'اختر أعمدة أخرى لمطابقة الصفوف.',
  result: 'النتيجة', csv: { old: n => `${n}، القديم`, fresh: n => `${n}، الجديد`, gap: n => `${n}، الفرق`, oldRow: 'رقم الصف في الملف القديم', newRow: 'رقم الصف في الملف الجديد' }, xl: { sum: 'ملخص', rows: 'الاختلافات', count: 'العدد', order: 'الترتيب' },
  half: { a: 'أضف الآن التقرير الجديد', b: 'أضف الآن التقرير القديم' }, comma: '، ', nRows: (n, k) => rows(k), twoSay: n => `في هذا الملف ${n === '2' ? 'ورقتان فيهما جداول' : `${n} أوراق فيها جداول`}. هل التقريران في الملف نفسه؟`, two: 'قارن بين ورقتين منه',
};

export const WORDS = { en: EN, ar: AR };
