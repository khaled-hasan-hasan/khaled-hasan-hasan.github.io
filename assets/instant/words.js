// Every word on the dashboard that the page draws from a visitor's file, in English and Arabic.

const EN = {
  months: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  full: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
  week: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'], weekFull: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'], weekStart: 3,
  names: { value: 'Value', month: 'Month', quarter: 'Quarter', year: 'Year', day: 'Day', sheet: 'Sheet', section: 'Section' }, column: l => `Column ${l}`, times: (a, b) => `${a} × ${b}`,
  rows: 'Rows', margin: 'Profit margin', mean: n => `Average ${n}`, kinds: n => `Count of ${n}`, last: n => `${n}, latest`, blank: '(blank)', others: n => `${n} others`,
  tabs: { overview: 'Overview', rows: 'All rows', file: 'Your file' }, nRows: n => (n === '1' ? '1 row' : `${n} rows`), full_on: 'Full screen', full_off: 'Leave full screen', set: 'Change what is shown', save: 'Save this dashboard',
  period: 'Period', all: 'All dates', last12: 'Last 12 months', last3: 'Last 3 months', any: 'All', more: 'More filters', reset: 'Clear all', remove: 'Remove', without: n => `Without ${n} rows`, only: n => `Only these ${n} rows`,
  steps: { day: 'Day', week: 'Week', month: 'Month', quarter: 'Quarter', year: 'Year' }, by: { day: n => `${n} by day`, week: n => `${n} by week`, month: n => `${n} by month`, quarter: n => `${n} by quarter`, year: n => `${n} by year` },
  per: { day: x => `${x} a day on average`, week: x => `${x} a week on average`, month: x => `${x} a month on average`, quarter: x => `${x} a quarter on average`, year: x => `${x} a year on average` },
  weekOf: d => `the week of ${d}`, q: (k, y) => (y === null ? `Q${k}` : `Q${k} ${y}`), span: (a, b) => `${a} to ${b}`, range: (a, b) => `${a} to ${b}`, share: p => `${p} of the total`, was: x => `from ${x}`, same: 'no change', points: 'points', isNew: 'new',
  high: (w, v) => `Highest: ${w}, ${v}.`, hint: 'Click a bar to look at it alone. Drag across bars to choose a period.', part: 'not complete', nothing: 'Nothing here with these filters.', avg: x => `Average ${x}`, keyNow: 'Chosen period', keyOut: 'Other dates', keyYear: 'A year before', keyBefore: 'Period before', keyAvg: 'Average', keyPart: 'Not complete',
  see: x => `Where ${x} comes from`, show: x => `Show ${x} in every chart`,
  half: (k, n, d, m) => (k === 1 ? `1 of ${n} brings half of the total or more.` : `The first ${k} of ${n} bring half of the total.`), topMean: (a, v) => `Highest: ${a}, ${v}.`, topOne: (a, p) => `${a} has ${p} of the total.`, moreBars: n => `Show more (${n})`, moreDims: n => (n === 1 ? 'Show one more category' : `Show ${n} more categories`), byDim: (m, d) => `${m} by ${d}`, latest: 'Latest', most: 'Highest', least: 'Lowest', flip: up => (up ? 'Lowest first' : 'Highest first'), add: 'Ctrl + click adds another one.',
  changed: 'What changed', changeSay: (m, d, up, a, b) => `${m}: ${d} ${up ? 'more' : 'less'} in ${a} than in ${b}.`, changeNone: 'There is no earlier period in the file to compare with.', changeSame: (a, b) => `The same in ${a} as in ${b}.`,
  grid: (a, b) => `${a} and ${b}`, gridSay: (m, a, v) => `Highest ${m}: ${a}, ${v}.`, hours: 'Weekday and hour', hourOf: h => `${h}:00 to ${h}:59`, years: 'Month by month', gridPick: 'What to compare',
  spread: n => `How ${n} spreads over the rows`, spreadSay: v => `The middle value is ${v}.`, spreadEnds: ['The first bar holds everything below it.', 'The last bar holds everything above it.', 'The first and last bars hold everything beyond them.'], between: (a, b) => `${a} to ${b}`, under: a => `below ${a}`, over: a => `${a} or more`,
  stand: 'What stands out', standNone: 'Choose fewer filters to see more here.',
  lastN: (k, s) => `the last ${k} full ${s}s`, beforeN: k => `the ${k} before`, sUp: (m, d, a, b, x, y) => `${m}: ${d} higher in ${a} than in ${b}, up from ${x} to ${y}.`, sDown: (m, d, a, b, x, y) => `${m}: ${d} lower in ${a} than in ${b}, down from ${x} to ${y}.`,
  sBest: (w, v, p) => `${w} is the highest: ${v}, ${p} above the average.`, sHalf: (k, n, d, m) => (k === 1 ? `One of ${n} in ${d} brings half of ${m} or more.` : `${k} of ${n} in ${d} bring half of ${m}.`), sTop: (a, p, m, b, q) => `${a} brings ${p} of ${m}. Next is ${b} with ${q}.`, sTopMean: (d, a, v, b, w) => `By ${d}, ${a} is highest at ${v} and ${b} lowest at ${w}.`,
  sGain: (a, d, b) => `Biggest rise against ${b}: ${a}, ${d}.`, sLoss: (a, d, b) => `Biggest fall against ${b}: ${a}, ${d}.`, sMinus: (n, t, d, m, a, v) => (n === 1 ? `1 of ${t} in ${d} is below zero in ${m}: ${a}, ${v}.` : `${n} of ${t} in ${d} are below zero in ${m}. The lowest is ${a}, ${v}.`), sDay: (a, b, x) => `${a} is the strongest day: ${x} times ${b}, the weakest.`,
  table: 'All rows', find: 'Search these rows', found: n => (n === '1' ? '1 row' : `${n} rows`), csv: 'Download as CSV', sort: x => `Sort by ${x}`, line: 'Row', page: (a, b) => `Page ${a} of ${b}`, prevP: 'Previous page', nextP: 'Next page',
  look: 'Worth a look', lookSay: 'These can change your totals.', lookNone: 'Nothing unusual found in this file.', read: 'How your file was read', readNone: 'It is one clean table, so it was read as it is.', cols: ['Column', 'Read as', 'Empty cells'], kindOf: { made: 'Worked out', date: 'Date', clock: 'Date and time', time: 'Time', id: 'Code', text: 'Text', percent: 'Percent', number: 'Number' }, showRows: 'Show the rows', leave: 'Leave them out', back: 'Count them again', inRow: l => `Row ${l}`, inRows: l => `Rows ${l}`, onSheet: s => ` on “${s}”`, andMore: n => ` and ${n} more`, toggle: 'Read them as month/day', toggle2: 'Read them as day/month', left: 'Left out now',
  settings: { main: 'Main number', how: 'Calculate', hows: { sum: 'Total', mean: 'Average', last: 'Latest' }, date: 'Date', noDate: 'No date', dims: 'Show by', unit: 'Currency or unit', sheet: 'Sheet', done: 'Done', most: 'Choose up to 6.' },
  notes: {
    repeat: (n, c, x) => [`${n === 1 ? '1 row repeats' : `${x.n} rows repeat`} an earlier row exactly.`, x.sum ? `They add ${x.sum}. If they were entered twice, leave them out.` : 'If they were entered twice, leave them out.'],
    textnum: (n, c, x) => [`${n === 1 ? '1 number' : `${x.n} numbers`} in ${c} ${n === 1 ? 'is' : 'are'} stored as text.`, `Excel’s SUM skips ${n === 1 ? 'it' : 'them'}. Here ${n === 1 ? 'it is' : 'they are'} counted: ${x.sum}.`],
    spell: (n, c, x) => [`${n === 1 ? '1 name' : `${x.n} names`} in ${c} ${n === 1 ? 'is' : 'are'} written in more than one way.`, `${x.show} ${n === 1 ? 'is' : 'are'} counted as one here.`],
    badtotal: (n, c, x) => [`The total in row ${x.row} says ${x.says}, but its rows add up to ${x.sum}.`, `The column is ${c}. The dashboard uses the rows.`],
    textdate: (n, c, x) => [`${n === 1 ? '1 date' : `${x.n} dates`} in ${c} ${n === 1 ? 'is' : 'are'} stored as text.`, 'Excel can’t sort or group them by month. Here they are read as dates.'],
    baddate: (n, c, x) => [`${n === 1 ? '1 cell' : `${x.n} cells`} in ${c} ${n === 1 ? 'is not a date' : 'are not dates'}: ${x.show}.`, 'They are in the totals but not on the timeline.'],
    unread: (n, c, x) => [`${n === 1 ? '1 cell' : `${x.n} cells`} in ${c} ${n === 1 ? 'is not a number' : 'are not numbers'}: ${x.show}.`, 'They count as empty here.'],
    error: (n, c, x) => [`${n === 1 ? '1 cell shows' : `${x.n} cells show`} a formula error: ${x.show}.`, 'They count as empty here.'],
    odddate: (n, c, x) => [`${n === 1 ? '1 date is' : `${x.n} dates are`} far away from all the others: ${x.show}.`, 'They are in the totals but not on the timeline.'],
    nodate: (n, c, x) => [`${n === 1 ? '1 row has' : `${x.n} rows have`} no ${c}.`, 'They are in the totals but not on the timeline.'],
    minus: (n, c, x) => [`${n === 1 ? '1 value' : `${x.n} values`} in ${c} ${n === 1 ? 'is' : 'are'} below zero: ${x.sum}.`, 'Returns or corrections? They are counted here.'],
    giant: (n, c, x) => [`One row alone is ${x.share} of ${c}: ${x.says}.`, 'It is worth checking where it came from.'],
    novalue: (n, c, x) => [`${n === 1 ? '1 row has' : `${x.n} rows have`} no ${c}.`, 'They count as rows, not as zero.'],
    noname: (n, c, x) => [`${n === 1 ? '1 row has' : `${x.n} rows have`} no ${c}.`, `They are shown as “(blank)”.`],
    hidden: (n, c, x) => [`${n === 1 ? '1 row is' : `${x.n} rows are`} hidden in Excel.`, `${n === 1 ? 'It is' : 'They are'} counted here with the others.`],
    unsaved: (n, c, x) => [`${n === 1 ? '1 formula has' : `${x.n} formulas have`} no saved result.`, `${n === 1 ? 'It counts' : 'They count'} as empty here. Open the file in Excel, save it and try again.`],
    order: (n, c, x) => [`Dates such as ${x.show} in ${c} can be read in two ways.`, x.mdy ? 'They are read as month/day here.' : 'They are read as day/month here.'],
  },
  did: {
    sheets: x => `Put ${x.n} sheets with the same columns together: ${x.show}.`, above: x => (x.n === 1 ? `Skipped the line above the table: ${x.title}.` : `Skipped ${x.n} lines above the table: ${x.title}…`), nohead: () => 'The first row holds data, not names, so the columns are named by their letter.', units: x => (x.n > 1 ? 'Skipped the second heading line.' : `Skipped the second heading line in row ${x.row}.`),
    heads: x => (x.rows ? `Left out the headings that are repeated in ${x.rows}.` : `Left out ${x.n} repeated headings.`), totals: x => (x.n === 1 ? `Left out the total in ${x.rows}, so nothing is counted twice.` : `Left out ${x.n} total lines, so nothing is counted twice${x.rows ? `: ${x.rows}` : ''}.`), wide: x => ({ day: `Turned ${x.n} day columns into rows.`, month: `Turned ${x.n} month columns into rows.`, quarter: `Turned ${x.n} quarter columns into rows.`, year: `Turned ${x.n} year columns into rows.` })[x.size],
    sumcol: x => `Left out the total column${x.n > 1 ? 's' : ''} ${x.cols}.`, unused: x => `Did not use ${x.cols}, because it is worked out from the other columns.`, noyear: () => 'The months have no year, so they are shown without one.', measures: x => `Kept ${x.show} apart instead of adding them up.`, sections: x => `Used ${x.n} lines between the rows as a category, such as ${x.title}.`,
    loose: x => (x.n === 1 ? `Skipped a line that is not part of the table: ${x.title}.` : `Skipped ${x.n} lines that are not part of the table: ${x.title}…`), beside: x => `There is another table from column ${x.at}. The bigger one is shown.`, below: x => `There is another table from row ${x.row} down. The first one is shown.`, filled: x => `Wrote the name in ${x.col} on the ${x.n} empty cells below it.`, hollow: x => (x.n === 1 ? `Skipped the empty column ${x.cols}.` : `Skipped ${x.n} empty columns.`), yearmonth: x => `Made one date from ${x.cols}.`, amount: x => `Worked out ${x.cols}, because the file has no amount.`,
  },
  receipt: { sum: (c, n) => `The total of ${c} over ${n} rows.`, mean: (c, n) => `The average of ${c} over ${n} rows.`, rows: n => `${n} rows.`, kinds: (c, n) => `How many different values ${c} has in ${n} rows.`, last: (c, d) => `The total of ${c} on the last date, ${d}. Adding the dates together would count the same things again.`, ratio: (a, b) => `${a} divided by ${b}.`, exact: 'Exact', rowsN: 'Rows', filters: 'Filters', none: 'none', formula: 'The same number in Excel', formulaSay: s => `Paste this into an empty cell of the sheet “${s}”.`, copy: 'Copy the formula', copied: 'Copied', skips: x => `Excel will show ${x}, because it skips the numbers that are stored as text.`, newer: 'It needs Excel 2021 or Excel 365.', close: 'Close' },
  made: 'Made with the free tool on smartdatavisions.online',
};

/** Counting in Arabic: one, two, 3 to 10, 11 to 99 and round hundreds each have their own form. */
const FORMS = { row: ['صف واحد', 'صفان', 'صفوف', 'صفًا', 'صف'], name: ['اسم واحد', 'اسمان', 'أسماء', 'اسمًا', 'اسم'], num: ['رقم واحد', 'رقمان', 'أرقام', 'رقمًا', 'رقم'], date: ['تاريخ واحد', 'تاريخان', 'تواريخ', 'تاريخًا', 'تاريخ'], cell: ['خلية واحدة', 'خليتان', 'خلايا', 'خلية', 'خلية'], value: ['قيمة واحدة', 'قيمتان', 'قيم', 'قيمة', 'قيمة'], sheet: ['ورقة واحدة', 'ورقتان', 'أوراق', 'ورقة', 'ورقة'], line: ['سطر واحد', 'سطران', 'أسطر', 'سطرًا', 'سطر'], day: ['يوم واحد', 'يومين', 'أيام', 'يومًا', 'يوم'], month: ['شهر واحد', 'شهرين', 'أشهر', 'شهرًا', 'شهر'], quarter: ['ربع سنة', 'ربعي سنة', 'أرباع سنة', 'ربع سنة', 'ربع سنة'], year: ['سنة واحدة', 'سنتين', 'سنوات', 'سنة', 'سنة'], column: ['عمود واحد', 'عمودان', 'أعمدة', 'عمودًا', 'عمود'] };
export const count = (n, what) => { const v = +String(n).replace(/\D/g, ''), r = v % 100, f = FORMS[what]; return v === 1 ? f[0] : v === 2 ? f[1] : `${v > 999 ? v.toLocaleString('en-GB') : v} ${r >= 3 && r <= 10 ? f[2] : r > 10 ? f[3] : f[4]}`; };

const AR = {
  months: ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'],
  full: ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'],
  week: ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'], weekFull: ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'], weekStart: 4,
  names: { value: 'القيمة', month: 'الشهر', quarter: 'ربع السنة', year: 'السنة', day: 'اليوم', sheet: 'الورقة', section: 'القسم' }, column: l => `العمود ${l}`, times: (a, b) => `${a} × ${b}`,
  rows: 'الصفوف', margin: 'هامش الربح', mean: n => `متوسط ${n}`, kinds: n => `عدد ${n}`, last: n => `${n}، آخر قيمة`, blank: '(فارغ)', others: n => `${n} غيرها`,
  tabs: { overview: 'نظرة عامة', rows: 'كل الصفوف', file: 'ملفك' }, nRows: n => count(n, 'row'), full_on: 'ملء الشاشة', full_off: 'إنهاء ملء الشاشة', set: 'تغيير ما يظهر', save: 'حفظ الداشبورد',
  period: 'الفترة', all: 'كل التواريخ', last12: 'آخر 12 شهرًا', last3: 'آخر 3 أشهر', any: 'الكل', more: 'فلاتر أخرى', reset: 'مسح الكل', remove: 'إزالة', without: n => `بدون ${count(n, 'row')}`, only: n => `هذه الصفوف فقط: ${n}`,
  steps: { day: 'يوم', week: 'أسبوع', month: 'شهر', quarter: 'ربع سنة', year: 'سنة' }, by: { day: n => `${n} حسب اليوم`, week: n => `${n} حسب الأسبوع`, month: n => `${n} حسب الشهر`, quarter: n => `${n} حسب ربع السنة`, year: n => `${n} حسب السنة` },
  per: { day: x => `${x} في اليوم في المتوسط`, week: x => `${x} في الأسبوع في المتوسط`, month: x => `${x} في الشهر في المتوسط`, quarter: x => `${x} في ربع السنة في المتوسط`, year: x => `${x} في السنة في المتوسط` },
  weekOf: d => `أسبوع ${d}`, q: (k, y) => (y === null ? `الربع ${k}` : `الربع ${k}، ${y}`), span: (a, b) => `من ${a} إلى ${b}`, range: (a, b) => `من ${a} إلى ${b}`, share: p => `${p} من الإجمالي`, was: x => `كان ${x}`, same: 'بلا تغيير', points: 'نقطة', isNew: 'جديد',
  high: (w, v) => `الأعلى: ${w}، ${v}.`, hint: 'اضغط على عمود لتراه وحده. اسحب على الأعمدة لتختار فترة.', part: 'غير مكتمل', nothing: 'لا توجد بيانات مع هذه الفلاتر.', avg: x => `المتوسط ${x}`, keyNow: 'الفترة المختارة', keyOut: 'تواريخ أخرى', keyYear: 'قبلها بسنة', keyBefore: 'الفترة السابقة', keyAvg: 'المتوسط', keyPart: 'غير مكتمل',
  see: x => `من أين جاء ${x}`, show: x => `اعرض ${x} في كل الرسوم`,
  half: (k, n) => (k === 1 ? `واحد من ${n} يحقق نصف الإجمالي أو أكثر.` : `أول ${k} من ${n} تحقق نصف الإجمالي.`), topMean: (a, v) => `الأعلى: ${a}، ${v}.`, topOne: (a, p) => `${a} له ${p} من الإجمالي.`, moreBars: n => `عرض المزيد (${n})`, moreDims: n => (n === 1 ? 'عرض تصنيف آخر' : n === 2 ? 'عرض تصنيفين آخرين' : `عرض ${n} تصنيفات أخرى`), byDim: (m, d) => `${m} حسب ${d}`, latest: 'الأحدث', most: 'الأعلى', least: 'الأقل', flip: up => (up ? 'الأقل أولًا' : 'الأعلى أولًا'), add: 'اضغط مع Ctrl لتضيف اختيارًا آخر.',
  changed: 'ما الذي تغيّر', changeSay: (m, d, up, a, b) => `${m}: ${up ? 'زيادة' : 'نقص'} ${d} في ${a} عن ${b}.`, changeNone: 'لا توجد فترة سابقة في الملف للمقارنة.', changeSame: (a, b) => `${a} مثل ${b}.`,
  grid: (a, b) => `${a} مع ${b}`, gridSay: (m, a, v) => `الأعلى في ${m}: ${a}، ${v}.`, hours: 'اليوم والساعة', hourOf: h => `${h}:00 إلى ${h}:59`, years: 'شهرًا بشهر', gridPick: 'ماذا تقارن',
  spread: n => `توزيع ${n} على الصفوف`, spreadSay: v => `القيمة الوسطى ${v}.`, spreadEnds: ['أول عمود يجمع كل ما هو أقل.', 'آخر عمود يجمع كل ما هو أكبر.', 'أول عمود وآخر عمود يجمعان كل ما بعدهما.'], between: (a, b) => `من ${a} إلى ${b}`, under: a => `أقل من ${a}`, over: a => `${a} أو أكثر`,
  stand: 'أبرز ما في الأرقام', standNone: 'قلّل الفلاتر ليظهر هنا المزيد.',
  lastN: (k, s) => (s === 'quarter' ? `آخر ${k} أرباع سنة كاملة` : `آخر ${k} شهرًا كاملًا`), beforeN: (k) => `الـ ${k} السابقة`, sUp: (m, d, a, b, x, y) => `${m}: أعلى بنسبة ${d} في ${a} عن ${b}، من ${x} إلى ${y}.`, sDown: (m, d, a, b, x, y) => `${m}: أقل بنسبة ${d} في ${a} عن ${b}، من ${x} إلى ${y}.`,
  sBest: (w, v, p) => `${w} هو الأعلى: ${v}، أي ${p} فوق المتوسط.`, sHalf: (k, n, d, m) => (k === 1 ? `واحد من ${n} في ${d} يحقق نصف ${m} أو أكثر.` : `${k} من ${n} في ${d} تحقق نصف ${m}.`), sTop: (a, p, m, b, q) => `${a} يحقق ${p} من ${m}. يليه ${b} بنسبة ${q}.`, sTopMean: (d, a, v, b, w) => `حسب ${d}: الأعلى ${a} بقيمة ${v}، والأقل ${b} بقيمة ${w}.`,
  sGain: (a, d, b) => `أكبر زيادة عن ${b}: ${a}، ${d}.`, sLoss: (a, d, b) => `أكبر نقص عن ${b}: ${a}، ${d}.`, sMinus: (n, t, d, m, a, v) => (n === 1 ? `1 من ${t} في ${d} تحت الصفر في ${m}: ${a}، ${v}.` : `${n} من ${t} في ${d} تحت الصفر في ${m}. الأقل ${a}، ${v}.`), sDay: (a, b, x) => `${a} أقوى يوم: ${x} ضعف ${b}، وهو الأضعف.`,
  table: 'كل الصفوف', find: 'ابحث في هذه الصفوف', found: n => count(n, 'row'), csv: 'تنزيل CSV', sort: x => `ترتيب حسب ${x}`, line: 'الصف', page: (a, b) => `صفحة ${a} من ${b}`, prevP: 'الصفحة السابقة', nextP: 'الصفحة التالية',
  look: 'يستحق المراجعة', lookSay: 'هذه الأشياء قد تغيّر إجمالياتك.', lookNone: 'لا يوجد شيء غير معتاد في هذا الملف.', read: 'كيف قرأت الأداة ملفك', readNone: 'الملف جدول واحد مرتب، فقُرئ كما هو.', cols: ['العمود', 'قُرئ على أنه', 'خلايا فارغة'], kindOf: { made: 'رقم محسوب', date: 'تاريخ', clock: 'تاريخ ووقت', time: 'وقت', id: 'كود', text: 'نص', percent: 'نسبة', number: 'رقم' }, showRows: 'عرض الصفوف', leave: 'استبعادها', back: 'إعادة حسابها', inRow: l => `الصف ${l}`, inRows: l => `الصفوف ${l}`, onSheet: s => ` في ورقة «${s}»`, andMore: n => ` و${n} غيرها`, toggle: 'اقرأها شهر/يوم', toggle2: 'اقرأها يوم/شهر', left: 'مستبعدة الآن',
  settings: { main: 'الرقم الأساسي', how: 'الحساب', hows: { sum: 'الإجمالي', mean: 'المتوسط', last: 'آخر قيمة' }, date: 'التاريخ', noDate: 'بلا تاريخ', dims: 'العرض حسب', unit: 'العملة أو الوحدة', sheet: 'الورقة', done: 'تم', most: 'اختر حتى 6.' },
  notes: {
    repeat: (n, c, x) => [`${n === 1 ? 'صف واحد يكرر صفًا سابقًا' : `${count(n, 'row')} نسخة مكررة من صفوف سابقة`} بالحرف.`, x.sum ? `قيمتها ${x.sum}. لو أُدخلت مرتين بالخطأ، استبعدها.` : 'لو أُدخلت مرتين بالخطأ، استبعدها.'],
    textnum: (n, c, x) => [`في ${c}: ${count(n, 'num')} بصيغة نص.`, `دالة SUM في Excel تتجاهلها. هنا محسوبة: ${x.sum}.`],
    spell: (n, c, x) => [`في ${c}: ${count(n, 'name')} بأكثر من طريقة كتابة.`, `مثل ${x.show}. محسوبة هنا كاسم واحد.`],
    badtotal: (n, c, x) => [`الإجمالي في الصف ${x.row} مكتوب ${x.says}، لكن مجموع صفوفه ${x.sum}.`, `العمود هو ${c}. الداشبورد يحسب من الصفوف.`],
    textdate: (n, c, x) => [`في ${c}: ${count(n, 'date')} بصيغة نص.`, 'لا يستطيع Excel ترتيبها أو تجميعها بالشهر. هنا مقروءة كتواريخ.'],
    baddate: (n, c, x) => [`في ${c}: ${count(n, 'cell')} بلا تاريخ مفهوم: ${x.show}.`, 'محسوبة في الإجمالي، لكنها ليست على خط الزمن.'],
    unread: (n, c, x) => [`في ${c}: ${count(n, 'cell')} بلا رقم مفهوم: ${x.show}.`, 'محسوبة هنا كخلايا فارغة.'],
    error: (n, c, x) => [`خطأ معادلة في ${count(n, 'cell').replace('خليتان', 'خليتين')}: ${x.show}.`, 'محسوبة هنا كخلايا فارغة.'],
    odddate: (n, c, x) => [`تواريخ بعيدة عن كل التواريخ الأخرى (${x.n}): ${x.show}.`, 'محسوبة في الإجمالي، لكنها ليست على خط الزمن.'],
    nodate: (n, c) => [`${count(n, 'row')} بلا ${c}.`, 'محسوبة في الإجمالي، لكنها ليست على خط الزمن.'],
    minus: (n, c, x) => [`${count(n, 'value')} تحت الصفر في ${c}: ${x.sum}.`, 'مرتجعات أم تصحيحات؟ هي محسوبة هنا.'],
    giant: (n, c, x) => [`صف واحد وحده ${x.share} من ${c}: ${x.says}.`, 'يستحق أن تراجع مصدره.'],
    novalue: (n, c) => [`${count(n, 'row')} بلا ${c}.`, 'محسوبة كصفوف، وليس كصفر.'],
    noname: (n, c) => [`${count(n, 'row')} بلا ${c}.`, 'تظهر باسم «(فارغ)».'],
    hidden: (n, c, x) => [n === 1 ? 'صف واحد مخفي في Excel.' : `صفوف مخفية في Excel: ${x.n}.`, `${n === 1 ? 'محسوب' : 'محسوبة'} هنا مع الباقي.`],
    unsaved: (n, c, x) => [n === 1 ? 'معادلة واحدة بلا نتيجة محفوظة.' : `معادلات بلا نتيجة محفوظة: ${x.n}.`, 'محسوبة هنا كخلايا فارغة. افتح الملف في Excel واحفظه ثم جرّب مرة أخرى.'],
    order: (n, c, x) => [`تواريخ مثل ${x.show} في ${c} لها قراءتان.`, x.mdy ? 'مقروءة هنا شهر/يوم.' : 'مقروءة هنا يوم/شهر.'],
  },
  did: {
    sheets: x => `جُمعت الأوراق التي لها نفس الأعمدة (${x.n}): ${x.show}.`, above: x => (x.n === 1 ? `تُرك السطر الذي فوق الجدول: ${x.title}.` : `لم تُحسب الأسطر التي فوق الجدول (${x.n}): ${x.title}…`), nohead: () => 'أول صف فيه بيانات وليس أسماء، فسُميت الأعمدة بحروفها.', units: x => (x.n > 1 ? 'تُرك سطر العناوين الثاني.' : `تُرك سطر العناوين الثاني في الصف ${x.row}.`),
    heads: x => (x.rows ? `استُبعدت العناوين المكررة في ${x.rows}.` : `استُبعدت العناوين المكررة: ${x.n}.`), totals: x => (x.n === 1 ? `استُبعد الإجمالي في ${x.rows} حتى لا يُحسب شيء مرتين.` : `استُبعدت أسطر الإجمالي (${x.n}) حتى لا يُحسب شيء مرتين${x.rows ? `: ${x.rows}` : ''}.`), wide: x => `تحولت أعمدة ${count(x.n, x.size)} إلى صفوف.`,
    sumcol: x => (x.n > 1 ? `استُبعدت أعمدة الإجمالي ${x.cols}.` : `استُبعد عمود الإجمالي ${x.cols}.`), unused: x => `لم يُستخدم ${x.cols} لأنه محسوب من الأعمدة الأخرى.`, noyear: () => 'الشهور مكتوبة بلا سنة، فتظهر بلا سنة.', measures: x => `بقيت ${x.show} منفصلة ولم تُجمع معًا.`, sections: x => `استُخدمت الأسطر التي بين الصفوف (${x.n}) كتصنيف، مثل ${x.title}.`,
    loose: x => (x.n === 1 ? `تُرك سطر ليس من الجدول: ${x.title}.` : `لم تُحسب أسطر ليست من الجدول (${x.n}): ${x.title}…`), beside: x => `يوجد جدول آخر من العمود ${x.at}. المعروض هو الأكبر.`, below: x => `يوجد جدول آخر من الصف ${x.row}. المعروض هو الأول.`, filled: x => `كُتب الاسم في ${x.col} على الخلايا الفارغة تحته (${x.n}).`, hollow: x => (x.n === 1 ? `تُرك العمود الفارغ ${x.cols}.` : `لم تُحسب الأعمدة الفارغة (${x.n}).`), yearmonth: x => `أصبح ${x.cols} تاريخًا واحدًا.`, amount: x => `حُسب ${x.cols} لأن الملف لا يحتوي على القيمة.`,
  },
  receipt: { sum: (c, n) => `إجمالي ${c}. الصفوف: ${n}.`, mean: (c, n) => `متوسط ${c}. الصفوف: ${n}.`, rows: n => `الصفوف: ${n}.`, kinds: (c, n) => `عدد القيم المختلفة في ${c}. الصفوف: ${n}.`, last: (c, d) => `إجمالي ${c} في آخر تاريخ، ${d}. جمع التواريخ معًا يحسب الشيء نفسه أكثر من مرة.`, ratio: (a, b) => `${a} مقسومًا على ${b}.`, exact: 'بالضبط', rowsN: 'الصفوف', filters: 'الفلاتر', none: 'بلا فلاتر', formula: 'نفس الرقم في Excel', formulaSay: s => `الصق هذه المعادلة في خلية فارغة في ورقة «${s}».`, copy: 'نسخ المعادلة', copied: 'تم النسخ', skips: x => `سيعرض Excel ${x} لأنه يتجاهل الأرقام المحفوظة كنص.`, newer: 'تحتاج المعادلة Excel 2021 أو Excel 365.', close: 'إغلاق' },
  made: 'صُنعت بالأداة المجانية على smartdatavisions.online',
};

export const WORDS = { en: EN, ar: AR };

/** The least room for the bars when a chart is as wide as the classes a to e say in instant.css. */
const ROOM = [225, 350, 510, 685, 850];
const EVERY = { day: [1, 2, 7, 14, 28], week: [1, 2, 4, 8, 13, 26], month: [1, 2, 3, 6, 12, 24], quarter: [1, 2, 4, 8, 12, 24], year: [1, 2, 5, 10, 20, 50] };
/** The words under the bars of a chart over time: a name for each bar and, on a second line, the year or month that starts there. The classes a to e say at which widths of the chart there is room for a word, so that no two of them touch. `k0` is the number of the first bar and from(i) the year, month and day on which bar i starts. */
export function feet(step, k0, n, from, lang, noYear) {
  const { months } = WORDS[lang], ar = lang === 'ar', days = step === 'day' || step === 'week', at = Array.from({ length: n }, (_, i) => from(i)), name = ([y, m, d]) => (days ? d : step === 'month' ? (ar ? m + 1 : months[m]) : step === 'quarter' ? `${ar ? '' : 'Q'}${m / 3 + 1}` : y);
  const wide = { month: ar ? 20 : 27.4, quarter: ar ? 16 : 22, year: 36 }[step] ?? 20, size = s => s.length * (ar && /^\D+$/.test(s) ? 11.6 : ar && days ? 9.4 : 8.500), cls = at.map(() => ['', '']);
  // A second line only where something new starts. The first bar gets one too, if the next one leaves it room
  const turns = step === 'year' || (noYear && !days) ? [] : at.flatMap(([y, m, d], i) => { const real = days ? (i ? at[i - 1][1] !== m : d === 1) : step === 'month' ? m === 0 : m < 3; return real || !i ? [{ i, real, key: days ? y * 12 + m : y, text: days ? `${months[m]}${noYear || (i && m) ? '' : ` ${y}`}` : String(y) }] : []; }); for (const x of turns) x.end = x.i > 0 && ((x.i + 0.5) * ROOM[0]) / n + size(x.text) / 2 > ROOM[0] + 8;
  ROOM.forEach((room, q) => {
    const one = room / n, e = EVERY[step].find(x => x * one >= wide) ?? EVERY[step].at(-1); at.forEach((_, i) => { if ((step === 'day' ? i : k0 + i) % e === 0) cls[i][0] += ` ${'abcde'[q]}`; });
    const box = ({ i, text, end }) => { const w = size(text), mid = (i + 0.5) * one; return i === 0 && days ? [0, w] : end ? [(i + 1) * one - w, (i + 1) * one] : [mid - w / 2, mid + w / 2]; }, free = l => l.every((t, j) => !j || box(t)[0] - box(l[j - 1])[1] >= 6), some = x => turns.filter(t => t.real && t.key % x === 0);
    let l = some((days ? EVERY.month : EVERY.year).find(x => free(some(x))) ?? 1e9); if (turns.length && l[0] !== turns[0] && free([turns[0], ...l])) l = [turns[0], ...l]; for (const x of l) cls[x.i][1] += ` ${'abcde'[q]}`;
  });
  const second = new Map(turns.map(t => [t.i, t])); return i => `<span class="mo${cls[i][0]}">${name(at[i])}</span>${cls[i][1] ? ` <span class="yr${i === 0 && days ? ' f' : second.get(i).end ? ' z' : ''}${cls[i][1]}">${second.get(i).text}</span>` : ''}`;
}
/** The numbers that stand on the bars, for `list` from the most important on: [place, text]. A number is left out at the widths where it would touch another one or cover a bar that is longer than its own. `v` has the value of every bar. Gives the classes for each place. */
export function tops(v, list) {
  const n = v.length, bars = list.map(([i, text]) => { const w = text.length * 9.6 + 10, mid = ((i + 0.5) * ROOM[0]) / n; return { i, w, side: mid + w / 2 > ROOM[0] + 6 ? 'r' : mid < w / 2 ? 'l' : '', cls: '' }; });
  ROOM.forEach((room, q) => {
    const one = room / n, half = Math.min(one * 0.37, 21) - 3, set = []; bars.forEach((x, k) => {
      const from = x.side === 'r' ? (x.i + 1) * one - x.w : x.side === 'l' ? x.i * one : (x.i + 0.5) * one - x.w / 2, meets = (a, b) => a < from + x.w + 3 && b > from - 3;
      if (set.some(([a, b]) => meets(a, b)) || (k && v.some((y, j) => (v[x.i] < 0 ? y < v[x.i] : y > v[x.i]) && meets((j + 0.5) * one - half, (j + 0.5) * one + half)))) return;
      set.push([from, from + x.w]); x.cls += ` ${'abcde'[q]}`;
    });
  });
  return new Map(bars.map(x => [x.i, x.cls && x.side + x.cls]));
}
