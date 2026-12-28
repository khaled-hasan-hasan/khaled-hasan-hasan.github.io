"""Puts the Excel formulas from the receipts into the original workbooks, lets LibreOffice work them out,
and compares the results with what the dashboard showed.

    python formulas.py files shown

Needs openpyxl and LibreOffice. Version 24.2 has no UNIQUE and FILTER, so those formulas are counted here instead."""
import glob, json, os, re, subprocess, sys, tempfile
import openpyxl

folder, results = sys.argv[1:3]; work = tempfile.mkdtemp(); todo = {}
for path in sorted(glob.glob(f'{results}/*.xlsx.json')):
    shown = json.load(open(path, encoding='utf-8')); seen = {}
    for choice in shown['choices']:
        for f in choice['formulas']: seen.setdefault((f['sheet'], f['formula']), f)
    if seen: todo[shown['file']] = list(seen.values())

place, counted = {}, {}
os.makedirs(f'{work}/in')
for name, formulas in todo.items():
    book = openpyxl.load_workbook(f'{folder}/{name}', data_only=True)
    column = {sheet.title: sheet.max_column + 4 for sheet in book}  # to the right of the table
    for i, f in enumerate(formulas, 1):
        sheet = book[f['sheet']]; place[name, i] = (f['sheet'], i, column[f['sheet']])
        if 'UNIQUE' in f['formula']:
            cells = sheet[re.search(r'FILTER\(([A-Z]+\d+:[A-Z]+\d+)', f['formula'])[1]]
            counted[name, i] = len({str(row[0].value).lower() for row in cells if row[0].value not in (None, '')})
        else: sheet.cell(i, column[f['sheet']], f['formula'])
    book.save(f'{work}/in/{name}')
subprocess.run(['soffice', '--headless', '--convert-to', 'xlsx:Calc MS Excel 2007 XML', '--outdir', f'{work}/out', *glob.glob(f'{work}/in/*.xlsx')], check=True, capture_output=True)

same = different = 0
for name, formulas in todo.items():
    book = openpyxl.load_workbook(f'{work}/out/{name}', data_only=True)
    for i, f in enumerate(formulas, 1):
        sheet, row, column = place[name, i]; found = counted.get((name, i), book[sheet].cell(row, column).value); value = f['value']
        # Excel's SUM skips numbers stored as text. Then the receipt says what Excel will show.
        said = re.search(r'Excel will show (.+?), because', f['note'])
        if said: value = float(re.sub(r'[^\d.-]', '', said[1].replace('−', '-')))
        if value is None: ok = found is None or isinstance(found, str)  # an average of nothing is an error in Excel
        else: ok = not isinstance(found, str) and abs((found or 0) - value) <= max(0.0051 if said else 1e-6, abs(value) * 1e-9)
        same += ok; different += not ok
        if not ok: print('DIFFERENT', name, f['formula'], '| spreadsheet:', found, '| dashboard:', value)
print(f'{same + different:,} formulas in {len(todo)} workbooks, {different} different')
sys.exit(different > 0)
