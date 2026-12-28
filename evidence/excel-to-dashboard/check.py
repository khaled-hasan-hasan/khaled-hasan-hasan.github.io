"""Works out every number the dashboard showed, again and in another way, from the original files.

    python check.py files shown              compares everything and writes the counts into files.csv
    python check.py files shown titanic      only the files with "titanic" in their name

Needs pandas and openpyxl. It shares no code with the dashboard, only its list of choices (shown/*.json)."""
import csv, datetime as dt, glob, hashlib, json, math, multiprocessing, os, re, sys, unicodedata, warnings
import openpyxl, pandas as pd

warnings.simplefilter('ignore')
WEEK = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']
NO_NAME = {'', 'na', 'n/a', '#n/a', 'nan', 'null', '-', '--', '–', '—'}
NO_NUMBER = NO_NAME | {'none', 'nil', '.', '?', 'x'}
MISSING = '(nothing)'


# Reading the original file

def same(name):
    """One spelling for "Cairo", "CAIRO " and "cairo", as in the dashboard."""
    if isinstance(name, float) and name.is_integer(): name = int(name)
    return ' '.join(unicodedata.normalize('NFKC', str(name)).lower().split())


def number(cell):
    if cell is None or isinstance(cell, bool): return math.nan
    if isinstance(cell, (int, float)): return float(cell)
    if not isinstance(cell, str) or cell.strip().lower() in NO_NUMBER: return math.nan
    text = cell.strip(); minus = text.startswith('(') and text.endswith(')')
    text = re.sub(r'[()$£, ]', '', text); percent = text.endswith('%')
    try: value = float(text.rstrip('%'))
    except ValueError: return math.nan
    return (-value if minus else value) / (100 if percent else 1)


def rows_of(name, sheet):
    """The rows of one Excel sheet. All the files have their headings in the first row, except one."""
    rows = [list(r) for r in openpyxl.load_workbook(name, data_only=True)[sheet].iter_rows(values_only=True)]
    if name.endswith('readxl-deaths.xlsx'):  # four lines of notes above the table, and more below it
        top = next(i for i, r in enumerate(rows) if r[0] == 'Name')
        return rows[top], [r for r in rows[top + 1:] if sum(x is not None for x in r) > 4]
    return rows[0], [r for r in rows[1:] if any(x not in (None, '') for x in r)]


def load(name, sheets):
    if name.endswith('.csv'):
        for encoding in ('utf-8-sig', 'cp1252'):
            try: d = pd.read_csv(name, dtype=str, keep_default_na=False, header=None, encoding=encoding); break
            except UnicodeDecodeError: pass
        head = list(d.iloc[0]); d = d.iloc[1:].reset_index(drop=True)
    else:
        parts = []
        for sheet in sheets:
            head, body = rows_of(name, sheet); part = pd.DataFrame(body, dtype=object); part['@sheet'] = sheet; parts.append(part)
        d = pd.concat(parts, ignore_index=True)
    d.attrs['head'] = head
    return d


class File:
    """One file, with its columns read as names, numbers or dates."""

    def __init__(self, folder, shown):
        self.d = d = load(f'{folder}/{shown["file"]}', shown['sheets']); self.shown = shown
        self.twice = d.astype(str).duplicated()
        self.day = self.days(shown['date']) if shown['date'] else pd.Series(pd.NaT, index=d.index)
        self.day[[line - 2 for line in shown['offTimeline']]] = pd.NaT
        self.hour = pd.to_datetime(self.cells(shown['time']['letter']), format='%H:%M').dt.hour if shown['time'] else self.day.dt.hour
        self.group = {str(c['key']): self.names(c) for c in shown['categories']}

    def cells(self, letter):
        return self.d.iloc[:, sum((ord(c) - 64) * 26 ** i for i, c in enumerate(reversed(letter))) - 1]

    def names(self, column):
        cells = self.d['@sheet'] if isinstance(column['name'], dict) else self.cells(column['letter'])
        empty = lambda x: x is None or x != x or (isinstance(x, str) and x.strip().lower() in NO_NAME)
        return cells.map(lambda x: MISSING if empty(x) else same(x))

    def numbers(self, column):
        if column.get('product'):  # the dashboard multiplied two columns, such as quantity and price
            a, b = column['product']; return self.cells(a).map(number) * self.cells(b).map(number)
        return self.cells(column['letter']).map(number).astype(float)

    def days(self, column):
        if not column['letter']:  # one column holds the month and another the year
            head = [same(x) for x in self.d.attrs['head']]; month, year = (self.d.iloc[:, head.index(x)] for x in ('month', 'year'))
            return pd.to_datetime(month.str[:3] + ' ' + year, format='%b %Y')
        cells = self.cells(column['letter'])
        if column['size'] == 'year': return pd.to_datetime(cells.map(number).map(lambda y: None if y != y else f'{int(y)}-01-01'))
        if cells.map(lambda x: isinstance(x, dt.datetime)).any():
            return pd.to_datetime(cells.map(lambda x: x if isinstance(x, dt.datetime) else pd.to_datetime(x) if isinstance(x, str) and x.strip() else None))
        return pd.to_datetime(cells.where(cells.str.strip() != ''), format='mixed')

    def rows(self, choice, but=(), period=True):
        """The rows that are left after the choices, except those on the columns in `but`."""
        keep = pd.Series(True, index=self.d.index)
        for key, names in choice['filters'].items():
            if key not in but: keep &= self.group[key].isin([MISSING if x is None else same(x) for x in names])
        if period and choice['from']: keep &= (self.day >= choice['from']) & (self.day < choice['to'])
        if choice['withoutRepeats']: keep &= ~self.twice
        return keep

    def work_out(self, measure, keep, by=None, last_of_each=False):
        """The measure for the rows in `keep`: one value for each group in `by`, or for all of them together."""
        by = pd.Series(0, index=self.d.index) if by is None else by; by = by[keep].dropna(); how = measure['how']
        if how == 'rows': return by.groupby(by).size().astype(float)
        if how == 'ratio':
            top, low = (self.numbers(measure[x])[by.index].groupby(by).sum() for x in ('top', 'low')); return (top / low)[low > 0]
        if how == 'kinds':
            names = self.names(measure['column'])[by.index]; return names[names != MISSING].groupby(by).nunique().astype(float)
        values = self.numbers(measure['column'])[by.index].dropna()
        if how == 'last':  # a stock or a balance: only its last date counts
            day = self.day.dt.floor('D')[values.index].dropna(); last = day.groupby(by).transform('max') if last_of_each else day.max(); values = values[day[day == last].index]
        groups = values.groupby(by); return groups.mean() if how == 'mean' else groups.sum()


# Comparing

class Count:
    def __init__(self): self.same = self.different = 0; self.notes = []

    def compare(self, dashboard, pandas, allowed=0, *where):
        empty = lambda x: x is None or x != x
        if (empty(dashboard) and empty(pandas)) or (not empty(dashboard) and not empty(pandas) and abs(dashboard - pandas) <= max(allowed, 1e-6, abs(pandas) * 1e-13)): self.same += 1
        else:
            self.different += 1
            if self.different <= 10: self.notes.append(' '.join(map(str, ('  DIFFERENT', *where, '| dashboard:', dashboard, '| pandas:', pandas))))


def check(folder, shown):
    f = File(folder, shown); n = Count(); measures = {m['id']: m for m in shown['measures']}
    n.compare(shown['rows'], len(f.d), 0, 'rows')
    if n.different: return n
    nothing = lambda m: math.nan if m['how'] in ('mean', 'ratio') else 0.0  # with no rows left, a sum is zero and an average is empty
    for choice in shown['choices']:
        left = f.rows(choice); said = {k: choice[k] for k in ('filters', 'from', 'to', 'withoutRepeats')}
        for id, m in measures.items():
            found = f.work_out(m, left)
            n.compare(choice['totals'][id], found.iloc[0] if len(found) else nothing(m), 0, id, 'in total', said)
        for key, by_measure in choice['groups'].items():
            keep = f.rows(choice, but=(key,))
            for id, pairs in by_measure.items():
                found = f.work_out(measures[id], keep, f.group[key]).dropna().to_dict(); mine = {MISSING if name is None else same(name): v for name, v in pairs}
                for name in found.keys() | mine.keys(): n.compare(mine.get(name), found.get(name, 0.0 if mine.get(name) == 0 else None), 0, id, 'for', name, said)
        if choice['timeline']:
            slots = choice['timeline']['slots']; edges = [pd.Timestamp(a) for a, _ in slots] + [pd.Timestamp(slots[-1][1])]
            slot = pd.Series(pd.cut(f.day, edges, right=False, labels=False), index=f.d.index); keep = f.rows(choice, period=False)
            for id, values in choice['timeline']['values'].items():
                found = f.work_out(measures[id], keep, slot, last_of_each=True)
                for i, v in enumerate(values): n.compare(v, found.get(i, nothing(measures[id])), 0, id, 'from', slots[i][0], said)
        for cell in choice['cells']:  # as written on the screen, so rounded
            m = measures[cell['measure']]; text = re.sub(r'[^\d.e-]', '', cell['says'].replace('−', '-')); percent = '%' in cell['says']
            if cell.get('both'):
                keep = f.rows(choice, but=cell['both'])
                for key, name in cell['both'].items(): keep &= f.group[key] == (MISSING if name is None else same(name))
            elif cell.get('month'): keep = f.rows(choice, period=False) & (f.day >= cell['month'][0]) & (f.day < cell['month'][1])
            else:
                first, second = cell['where'].rsplit(', ', 1); keep = left & f.day.notna()
                if cell['weekday'] == 'hour': keep &= (f.day.dt.dayofweek == WEEK.index(first.lower())) & (f.hour == int(re.match(r'\d+', second)[0]))
                else:
                    key = next(str(c['key']) for c in shown['categories'] if cell['weekday'].startswith(str(c['name'])))
                    keep &= (f.day.dt.dayofweek == WEEK.index(second.lower())) & (f.group[key] == (MISSING if first == '(blank)' else same(first)))
            found = f.work_out(m, keep); found = found.iloc[0] if len(found) else nothing(m)
            n.compare(float(text) / (100 if percent and abs(found) <= 1.5 else 1) if text else None, found, max(0.0051 if not percent else 0.000051 if abs(found) <= 1.5 else 0.0051, abs(found) * 1e-6 if found == found else 0), cell['measure'], cell['where'], said)
    return n


def one(job):
    """Checks one file. Returns what was found, so that several files can be checked at the same time."""
    folder, results, row = job
    with open(f'{results}/{row["file"]}.json', encoding='utf-8') as t: shown = json.load(t)
    with open(f'{folder}/{row["file"]}', 'rb') as t: known = hashlib.sha256(t.read()).hexdigest() == row['sha256']
    n = check(folder, shown); return shown['rows'], n.same, n.different, n.notes + ([] if known else ['  this is not the version of the file I used'])


if __name__ == '__main__':
    folder, results, *only = sys.argv[1:]; here = os.path.dirname(os.path.abspath(__file__)); numbers = different = 0
    with open(f'{here}/files.csv', newline='', encoding='utf-8') as t: listed = list(csv.DictReader(t))
    chosen = [row for row in listed if not only or any(x in row['file'] for x in only)]
    with multiprocessing.Pool() as pool:
        for row, (rows, same_, wrong, notes) in zip(chosen, pool.imap(one, [(folder, results, row) for row in chosen])):
            row.update(rows=rows, numbers=same_ + wrong, different=wrong); numbers += same_ + wrong; different += wrong
            print(f'{row["file"]}: {same_ + wrong:,} numbers, {wrong} different', *notes, sep='\n', flush=True)
    if not only:
        with open(f'{here}/files.csv', 'w', newline='', encoding='utf-8') as t:
            w = csv.DictWriter(t, listed[0].keys(), lineterminator='\n'); w.writeheader(); w.writerows(listed)
    print(f'\n{numbers:,} numbers compared, {different} different')
    sys.exit(different > 0)
