"""Makes damaged copies of real public files and writes down every change. The tool has to find exactly these.

    ../excel-to-dashboard/get.sh                         downloads the 41 public files
    python damage.py ../excel-to-dashboard/files pairs   25 pairs for each file: pairs/<file>/01-old.csv, 01-new.xlsx, 01.json
    node compare.mjs pairs                               what the tool finds: pairs/<file>/01.found.json
    python check.py pairs                                puts both lists side by side and writes files.csv
    python break.py pairs                                does check.py notice when a result is wrong?

Every row gets a number of its own, as in a list of orders. The new report is written the way another program
would do it: other dates, other number formats, other headings and another order of rows and columns, sometimes
with a title above the table and a total below it. None of that is a difference, so the tool must not report it.

Needs pandas and openpyxl."""
import csv, datetime as dt, json, math, multiprocessing, os, random, re, sys
import openpyxl, pandas as pd

PAIRS, MOST_ROWS = 25, 3000
EMPTY = {'', 'na', 'n/a', '#n/a', 'nan', 'null', 'none', '-', '--', '–', '—'}
fold = lambda x: '' if x is None or str(x).strip().lower() in EMPTY else ' '.join(str(x).lower().split())


# Reading a public file: only its first sheet, with headings in the first row (one file has notes above its table)

def load(path):
    if path.endswith('.csv'):
        for encoding in ('utf-8-sig', 'cp1252'):
            try: table = pd.read_csv(path, dtype=str, keep_default_na=False, encoding=encoding); break
            except UnicodeDecodeError: pass
    else:
        notes = 4 if 'readxl-deaths' in path else 0
        table = pd.read_excel(path, header=notes, dtype=object, engine='openpyxl'); table = table[table.notna().sum(axis=1) > (4 if notes else 0)]
    names = [str(c) for c in table.columns]
    return names, [[None if fold(x) == '' or x != x else x for x in row] for row in table.itertuples(index=False, name=None)]


def kind(cells):
    """What a column holds. A number with a zero in front is a code."""
    full = [c for c in cells if c is not None]
    if not full: return 'empty'
    if all(isinstance(c, dt.datetime) or (isinstance(c, str) and re.fullmatch(r'\d{4}-\d{2}-\d{2}', c)) for c in full): return 'date'
    if all(isinstance(c, (int, float)) or (isinstance(c, str) and re.fullmatch(r'-?(0|[1-9]\d*)(\.\d+)?', c)) for c in full): return 'number'
    return 'text'


def typed(cell, kind):
    if cell is None: return None
    if kind == 'number': return int(cell) if str(cell).lstrip('-').isdigit() else float(cell)
    if kind == 'date': return cell.to_pydatetime() if isinstance(cell, pd.Timestamp) else cell if isinstance(cell, dt.datetime) else dt.datetime.fromisoformat(cell)
    return cell.isoformat(' ') if isinstance(cell, dt.datetime) else str(cell)


# Damage

def damage(rows, kinds, r):
    """Changes a copy of the rows. Gives the copy, where each row came from, and what was done."""
    new, origin, changed = [row[:] for row in rows], list(range(len(rows))), set()
    # A column with another value in every row can name the rows, so it stays as it is
    open_to = [c for c, k in enumerate(kinds) if k != 'empty' and len({fold(row[c]) for row in rows}) < len(rows)]
    top = {c: max((abs(row[c]) for row in rows if row[c] is not None), default=0) for c, k in enumerate(kinds) if k == 'number'}
    for _ in range(r.choice([0, 1, 3, 10, 40]) if open_to else 0):
        i, c = r.randrange(len(new)), r.choice(open_to); old = new[i][c]
        if (i, c) in changed: continue
        if kinds[c] == 'number':
            step = max(0.05, round(abs(old or 0) * r.uniform(0.01, 0.5), 2)) if top[c] > 1 else 0.05
            value = None if old is not None and abs(old) > 0.02 and r.random() < 0.1 else round((old or 0) + r.choice([-1, 1]) * (max(1, round(step)) if isinstance(old, int) else step), 6)
        elif kinds[c] == 'date': value = (old or dt.datetime(2020, 1, 1)) + dt.timedelta(days=r.choice([-40, -1, 1, 7, 365]))
        else: value = r.choice(rows)[c]
        if fold(value) != fold(old): new[i][c] = value; changed.add((i, c))
    gone = set(r.sample(range(len(rows)), r.randint(1, max(1, len(rows) // 20)))) if len(rows) > 3 and r.random() < 0.4 else set()
    keep = [i for i in range(len(rows)) if i not in gone]; new, origin = [new[i] for i in keep], keep
    twice = r.sample(range(len(new)), r.randint(1, max(1, len(new) // 20))) if r.random() < 0.3 else []
    added = [[f'N-{n:05d}', *r.choice(rows)[1:]] for n in range(r.randint(1, 5))] if r.random() < 0.4 else []
    new += [new[i][:] for i in twice] + added; origin += [origin[i] for i in twice] + [None] * len(added)
    if r.random() < 0.7: order = r.sample(range(len(new)), len(new)); new, origin = [new[i] for i in order], [origin[i] for i in order]
    return new, origin, {(i, c) for i, c in changed if i not in gone}, gone


# Writing a report

DATES = ['%Y-%m-%d', '%d/%m/%Y', '%m/%d/%Y', '%d %b %Y', '%b %d, %Y', '%d.%m.%Y']
HEADINGS = [str, str.upper, str.lower, lambda h: h.replace(' ', '_'), lambda h: h + ' ']
PLAIN = re.compile(r'\b(id|number|no|code|zip|year|sku)\b', re.I)  # nobody writes the year 2,014


def number(x, style, two):
    """1234.5 as '1234.5', '1,234.50', '£1,234.50' or '(£1,234.50)', and with a decimal comma as '1234,5' or '1.234,50'."""
    if x is None: return ''
    text = repr(abs(x)) if style in ('plain', 'comma') or not two else f'{abs(x):,}' if isinstance(x, int) else f'{abs(x):,.2f}'
    if style in ('comma', 'comma and dots'): text = text.translate(str.maketrans(',.', '.,'))
    if style == 'pounds': text = '£' + text
    return f'({text})' if x < 0 and style == 'pounds' else '-' + text if x < 0 else text


def write(path, names, kinds, rows, r, plain):
    """Writes the rows as one program would. Gives the line in the file of every row."""
    columns = list(range(len(names))); heading, date, text = str, '%Y-%m-%d', str
    if not plain:
        r.shuffle(columns); heading, date = r.choice(HEADINGS), r.choice(DATES)
        text = r.choice([str, str, str.upper, lambda t: t + '  '])
    clocks = [c for c in columns if kinds[c] == 'date' and any(row[c] and row[c].time() != dt.time() for row in rows)]
    separator = ',' if plain else r.choice([',', ',', ';', '\t'])
    # A program writes all the numbers of a file in one style. Two decimals only where the column has no more than that
    style = 'plain' if plain else r.choice(['plain', 'thousands', 'pounds', *(['comma', 'comma and dots'] * 2 if separator == ';' else [])])
    two = {c for c in columns if kinds[c] == 'number' and all(row[c] is None or abs(row[c] - round(row[c], 2)) < 1e-9 for row in rows)}
    style_of = {c: style if not PLAIN.search(names[c].replace('_', ' ')) else 'comma' if style.startswith('comma') else 'plain' for c in columns}
    title = [['Report'], []] if not plain and r.random() < 0.3 else []; total = not plain and r.random() < 0.3 and [c for c in columns if kinds[c] == 'number']
    excel = path.endswith('.xlsx'); lines = title + [[heading(names[c]) for c in columns]]

    def cell(x, c):
        if x is None: return None if excel else ''
        if kinds[c] == 'number': return x if excel else number(x, style_of[c], c in two)
        if kinds[c] == 'date': return x if excel else x.strftime('%Y-%m-%d %H:%M:%S' if c in clocks else date)
        return x if c == 0 else text(x)
    lines += [[cell(row[c], c) for c in columns] for row in rows]
    if total:
        end = [None if excel else ''] * len(columns); end[next(i for i, c in enumerate(columns) if kinds[c] == 'text')] = 'Total'
        for i, c in enumerate(columns):
            if kinds[c] == 'number': s = sum(row[c] or 0 for row in rows); end[i] = cell(s if isinstance(s, int) else round(s, 6), c)
        lines.append(end)
    if excel:
        book = openpyxl.Workbook(); sheet = book.active
        for line in lines: sheet.append(line)
        book.save(path)
    else:
        with open(path, 'w', newline='', encoding='utf-8') as f: csv.writer(f, delimiter=separator).writerows(lines)
    return [len(title) + 2 + i for i in range(len(rows))]


def pairs_of(job):
    source, out = job; name = os.path.basename(source); names, cells = load(source); os.makedirs(f'{out}/{name}', exist_ok=True)
    kinds = ['text', *(kind([row[c] for row in cells]) for c in range(len(names)))]
    rows = [[f'R-{i + 1:05d}', *(typed(x, k) for x, k in zip(row, kinds[1:]))] for i, row in enumerate(cells)]; names = ['Row number', *names]
    for n in range(1, PAIRS + 1):
        r = random.Random(f'{name} {n}')  # the same damage for everyone who runs this
        old = rows if len(rows) <= MOST_ROWS else [rows[i] for i in sorted(r.sample(range(len(rows)), MOST_ROWS))]
        new, origin, changed, gone = damage(old, kinds, r); files = [f'{n:02d}-old.csv', f'{n:02d}-new.{r.choice(["csv", "csv", "xlsx"])}']
        at = write(f'{out}/{name}/{files[0]}', names, kinds, old, r, True); to = write(f'{out}/{name}/{files[1]}', names, kinds, new, r, False)
        numbers = [c for c, k in enumerate(kinds) if k == 'number']; copies = {}
        for row, i in zip(new, origin): copies.setdefault(i, []).append(row)
        copies.pop(None, None); twice = [i for i, l in copies.items() if len(l) > 1]
        # Added up, a row that is there twice changes its numbers too. The tool lets a difference of 0.01 pass as rounding, or of 0.0001 when no number is above 1
        slack = {c: 0.01 if max((abs(row[c]) for table in (old, new) for row in table if row[c] is not None), default=0) > 1 else 0.0001 for c in numbers}
        doubled = [[at[i], names[c]] for i in twice for c in numbers if abs(math.fsum(row[c] or 0 for row in copies[i]) - (old[i][c] or 0)) > slack[c] + 1e-9]
        totals = {names[c]: [[math.fsum(x), len(x)] for x in ([row[c] for row in table if row[c] is not None] for table in (old, new))] for c in numbers}
        truth = {'files': files, 'rows': [len(old), len(new)], 'columns': names, 'changed': sorted([at[i], names[c]] for i, c in changed), 'gone': sorted(at[i] for i in gone),
                 'added': sorted(to[i] for i, o in enumerate(origin) if o is None), 'twice': sorted(at[i] for i in twice), 'doubled': sorted(doubled), 'totals': totals}
        json.dump(truth, open(f'{out}/{name}/{n:02d}.json', 'w', encoding='utf-8'), ensure_ascii=False)
    return name, len(rows), kinds


if __name__ == '__main__':
    folder, out = sys.argv[1:3]; jobs = [(f'{folder}/{f}', out) for f in sorted(os.listdir(folder)) if f.endswith(('.csv', '.xlsx'))]
    with multiprocessing.Pool() as pool:
        for name, rows, kinds in pool.imap(pairs_of, jobs): print(f'{name}: {rows} rows,', ', '.join(f'{kinds.count(k)} {k}' for k in ('text', 'number', 'date', 'empty') if k in kinds))
