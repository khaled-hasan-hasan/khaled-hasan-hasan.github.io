"""Works out every number the dashboard showed, and every sentence on its cards, again and in another way from the original files.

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
SHARE = {'': 1, 'K': 1e3, 'M': 1e6, 'B': 1e9, '%': 0.01}
NUMBER = r'([−-]?)[$£€]?(\d[\d,]*(?:\.\d+)?)([KMB%]?)'
GAP = {'day': 1, 'week': 2, 'month': 5, 'quarter': 11, 'year': 38}  # an end of the timeline with so many days missing is not a complete week, month …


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


    def timeline(self, step):
        """Every month, or quarter, from the first date to the last: its first day and the first day after it."""
        return [(x.start_time, x.end_time.ceil('D')) for x in pd.period_range(self.day.min(), self.day.max(), freq=step[0].upper())]

    def complete(self, step, slots):
        """The places on the timeline without the first or the last one when the file covers only a part of it."""
        size, first, last = self.shown['date']['size'], self.day.min().floor('D'), self.day.max().floor('D'); out = list(range(len(slots)))
        if size in ('month', 'quarter', 'year'): first, last = first.to_period(size[0].upper()).start_time, last.to_period(size[0].upper()).end_time.floor('D')
        if (pd.Timestamp(slots[-1][1]) - last).days - 1 >= GAP[step]: out.pop()
        if (first - pd.Timestamp(slots[0][0])).days >= GAP[step]: out.pop(0)
        return out


# The sentences under the small charts of the cards. A sentence is given as its words, with {} in place of each number, and then the numbers

def reads(sentence, words, *values):
    """Does the sentence say this? Its numbers are rounded, so each may be off by half of its last digit."""
    found = re.fullmatch(re.escape(words).replace(r'\{\}', NUMBER), sentence)
    if not found: return False
    for (minus, digits, unit), value in zip(zip(*[iter(found.groups())] * 3), values):
        size = SHARE[unit]; said = float(digits.replace(',', '')) * size * (-1 if minus else 1)
        if abs(said - value) > 0.5001 * size / 10 ** len(digits.partition('.')[2]) + abs(value) * 1e-9: return False
    return True


def called(step, start):
    d = pd.Timestamp(start); day = f'{d.day} {d:%b} {d.year}'
    return {'day': day, 'week': f'the week of {day}', 'month': f'{d:%B} {d.year}', 'quarter': f'Q{(d.month + 2) // 3} {d.year}', 'year': str(d.year)}[step]


def alike(a, b): return abs(a - b) <= 1e-9 * max(abs(a), abs(b))
def adds(m): return m['how'] in ('sum', 'rows', 'last')
def counts(m): return adds(m) or m['how'] == 'kinds'  # such a number belongs to one month: "the average month"
def from_zero(m): return m['how'] in ('sum', 'rows', 'kinds')  # with no rows these are zero; an average or a latest value is empty
def percent(m): return m['how'] == 'ratio' or (m.get('column') or {}).get('unit') == '%'


def part_of_all(share):
    if 0 < share < 0.0005: return ('less than 0.1%',)
    return ('more than 99.9%',) if 0.9995 <= share < 1 - 1e-9 else ('{}', share)


def beside(m, value, average, step):
    """A value next to the average, such as "86% above the average month"."""
    average_ = f'the average {step}' if step and counts(m) else 'the average'
    if percent(m): gap = (value - average) * 100; return (f'The same as {average_}',) if abs(gap) < 0.05 else (f'{{}} points {"above" if gap > 0 else "below"} {average_}', abs(gap))
    if average <= 0: return None
    if value <= 0: return ('Below zero',) if value < 0 else (f'Nothing in that {step}',) if counts(m) and step else None
    gap = value / average - 1
    if abs(gap) < 0.0005: return (f'The same as {average_}',)
    return (f'{{}} times {average_}', value / average) if gap >= 2 else (f'{{}} {"above" if gap > 0 else "below"} {average_}', abs(gap))


def grew(m, now, before, *more):
    """The change with its arrow, such as "▲ 34%", and the words after it."""
    after = more[0]; more = more[1:]; gap = (now - before) * 100 if percent(m) else (now / before - 1) * 100 if before > 0 else None
    if now == before: gap = 0
    if gap is None: return (after, *more)
    if abs(gap) < 0.05: return (f'no change {after}', *more)
    arrow = '▲' if gap > 0 else '▼'; size, shown = ('{} points', abs(gap)) if percent(m) else ('×{}', now / before) if gap > 999 else ('{}', abs(gap) / 100)
    return (f'{arrow} {size} {after}', shown, *more)


def highest_in_time(m, choice, slots, step, complete, values, average):
    """The complete bars of the chosen period, and what there is to say about them."""
    mine = [i for i in complete if values[i] is not None and (not choice['from'] or (slots[i][0] >= choice['from'] and slots[i][1] <= choice['to']))]
    if len(mine) == 1: value = values[mine[0]]; return value and (beside(m, value, average, step) or (f'{called(step, slots[mine[0]][0])}: {{}}', value))
    if not any(values[i] for i in mine):
        cut = [i for i in range(len(slots)) if choice['from'] and slots[i][0] < choice['to'] and slots[i][1] > choice['from']]
        name = called(step, slots[cut[0]][0]) if len(cut) == 1 and values[cut[0]] else ''; return name and (f'{name[0].upper()}{name[1:]}: not complete',)
    top = max(values[i] for i in mine); best = [i for i in mine if alike(values[i], top)]
    if len(best) == 1: return f'Highest: {called(step, slots[best[0]][0])}, {{}}', top
    return (f'The same in all {len(mine)} {step}s: {{}}', top) if len(best) == len(mine) else (f'Highest in {len(best)} of {len(mine)} {step}s: {{}}', top)


def leading(m, title, groups, chosen, name):
    """The first of the groups with its share, or the last one when they are not parts of a whole."""
    order = sorted(groups.items(), key=lambda x: -x[1]); mine = [x for x in order if x[0] in chosen] if chosen else order; whole = sum(groups.values())
    if not mine: return None
    (first, top), (last, low) = mine[0], mine[-1]; part = adds(m) and whole > 0 and -sum(min(0, v) for v in groups.values()) <= 0.01 * whole; level = sum(alike(v, top) for _, v in mine)
    if len(mine) == 1 and not (part and len(order) > 1): return f'{title}: {name(first)}, {{}}', top
    if level == len(mine) > 1: return f'{title}: the same for each, {{}}', top
    if level > 1: return f'{title}: {level} share first place with {{}} each', top
    if part: words, *share = part_of_all(top / whole); return f'{title}: {name(first)} has {words} of the total', *share
    if len(mine) > 40 or sum(alike(v, low) for _, v in mine) > 1: return f'{title}: highest is {name(first)}, {{}}', top
    return f'{title}: lowest is {name(last)}, {{}}', low


def busiest(bars, names, rows):
    top = max(bars); best = [names[i] for i, v in enumerate(bars) if alike(v, top)]; quiet = [names[i] for i, v in enumerate(bars) if not v]
    if not any(bars): return None
    if len(best) > 2: return ('No day stands out',)
    return (f'Most on {" and ".join(best)}{f", none on {quiet[0]}" if len(best) == 1 and len(quiet) == 1 and rows > 99 else ""}',)


# Comparing

class Count:
    def __init__(self): self.same = self.different = self.sentences = 0; self.notes = []

    def says(self, sentence, expected, *where):
        """Counts a sentence as one, and every number in it as one."""
        self.sentences += 1; right = bool(expected) and reads(sentence, *expected)
        if right: self.same += len(expected) - 1
        else:
            self.different += 1
            if self.different <= 10: self.notes.append(' '.join(map(str, ('  DIFFERENT', *where, '| dashboard:', sentence, '| pandas:', expected))))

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
    nothing = lambda m: 0.0 if from_zero(m) else math.nan
    for choice in shown['choices']:
        left = f.rows(choice); said = {k: choice[k] for k in ('filters', 'from', 'to', 'withoutRepeats')}
        for id, m in measures.items():
            found = f.work_out(m, left)
            n.compare(choice['totals'][id], found.iloc[0] if len(found) else nothing(m), 0, id, 'in total', said)
        for key, by_measure in choice['groups'].items():
            keep = f.rows(choice, but=(key,))
            for id, pairs in by_measure.items():
                found = f.work_out(measures[id], keep, f.group[key]).dropna().to_dict(); mine = {MISSING if name is None else same(name): v for name, v in pairs}
                for name in found.keys() | mine.keys(): n.compare(mine.get(name), found.get(name, 0.0 if mine.get(name) == 0 and from_zero(measures[id]) else None), 0, id, 'for', name, said)
        timeline = {}
        if choice['timeline']:
            slots = choice['timeline']['slots']; edges = [pd.Timestamp(a) for a, _ in slots] + [pd.Timestamp(slots[-1][1])]
            slot = pd.Series(pd.cut(f.day, edges, right=False, labels=False), index=f.d.index); keep = f.rows(choice, period=False)
            for id, values in choice['timeline']['values'].items():
                found = timeline[id] = f.work_out(measures[id], keep, slot, last_of_each=True)
                for i, v in enumerate(values): n.compare(v, found.get(i, nothing(measures[id])), 0, id, 'from', slots[i][0], said)
        check_cards(f, n, choice, left, measures, timeline)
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


def check_cards(f, n, choice, left, measures, timeline):
    """The small chart of every card: its bars, and the sentence under it."""
    said = {k: choice[k] for k in ('filters', 'from', 'to', 'withoutRepeats')}; no_period = f.rows(choice, period=False); unit = lambda m: (m.get('column') or {}).get('unit') or ''
    title = {str(c['key']): c['title'] for c in f.shown['categories']}; chosen = {key: [MISSING if x is None else same(x) for x in names] for key, names in choice['filters'].items()}
    step, slots = (choice['timeline']['step'], choice['timeline']['slots']) if timeline else (None, []); complete = f.complete(step, slots) if timeline else []
    def groups(m, key): return {a: float(b) for a, b in f.work_out(m, f.rows(choice, but=(key,)), f.group[key]).dropna().items()}
    def name(key): spelled = {MISSING if x is None else same(x): '(blank)' if x is None else str(x) for x, _ in choice['groups'][key]['rows' if 'rows' in choice['groups'][key] else f.shown['main']]}; return lambda x: spelled.get(x, x)
    def total(m, keep): found = f.work_out(m, keep); return float(found.iloc[0]) if len(found) else None
    def line(m): found = timeline[m['id']]; return [float(found[i]) if i in found.index and found[i] == found[i] else 0.0 if from_zero(m) else None for i in range(len(slots))]
    for card in choice['small']:
        m = measures[card['measure']]; kind = card['kind']; sentence = card['says'].replace(f' {unit(m)}', '') if len(unit(m)) > 1 else card['says']
        if kind == 'when':
            values = line(m); whole = [values[i] for i in complete if values[i] is not None]
            expected = highest_in_time(m, choice, slots, step, complete, values, sum(whole) / max(1, len(whole)) if counts(m) else total(m, no_period))
        elif kind == 'top': key = card['category']; expected = leading(m, title[key], groups(m, key), chosen.get(key), name(key))
        elif kind in ('days', 'hours'):
            found = f.work_out(m, left, f.day.dt.dayofweek if kind == 'days' else f.hour); bars = [float(found.get(i, 0)) for i in range(7 if kind == 'days' else 24)]
            for i, (a, b) in enumerate(zip(card['bars'], bars)): n.compare(a, b, 0, m['id'], kind, i, said)
            best = [i for i, v in enumerate(bars) if alike(v, max(bars))]
            expected = busiest(bars, [x.capitalize() for x in WEEK], left.sum()) if kind == 'days' else not any(bars) and (('These rows have no time',) if m['how'] == 'rows' and left.any() else None) or any(bars) and ((f'Most from {best[0]}:00 to {best[0]}:59',) if len(best) == 1 else ('No hour stands out',))
        elif kind == 'spread':
            every = f.numbers(m['column']).dropna(); values = every[left[every.index]]; last = len(card['bars']) - 1
            bars = ((values / card['width'] + 1e-9).map(math.floor) - round(card['start'] / card['width'])).clip(0, last).value_counts().to_dict()
            for i, count in enumerate(card['bars']): n.compare(count, bars.get(i, 0), 0, m['id'], 'bar', i, said)
            often = [i for i, k in bars.items() if k == max(bars.values())]; each = card['width'] == 1 and last < 12 and (every % 1 == 0).all() and every.min() >= card['start'] and every.max() <= card['start'] + last
            expected = None if not len(values) else (f'{len(values)} row{"s" if len(values) > 1 else ""}',) if len(values) < 4 else (lambda share: (f'Most often {{}}: {share[0]} of the values', card['start'] + often[0], *share[1:]))(part_of_all(bars[often[0]] / len(values))) if each and len(often) == 1 else ('Half of the values are {} or less', values.median())
        else: expected = (f'{len(f.d.columns) - ("@sheet" in f.d.columns and len(f.shown["sheets"]) == 1)} columns',)
        some = total(m, left) is not None; empty = 'Nothing here with these filters' if not some else f"Last value: {called(f.shown['date']['size'] or 'day', f.day[left & f.numbers(m['column']).notna()].max())}" if m['how'] == 'last' and kind == 'top' else 'Only zeros with these filters'
        n.says(sentence, expected or (empty,), m['id'], kind, said)
    # The cards for the latest, the highest and the lowest
    m = measures[f.shown['main']]; free = 4 - len(measures)
    if free < 1: return
    clean = lambda x: x.replace(f' {unit(m)}', '') if len(unit(m)) > 1 else x
    if timeline:
        values = line(m); mine = [i for i in complete if values[i] is not None and (not choice['from'] or (slots[i][0] >= choice['from'] and slots[i][1] <= choice['to']))]; v = [values[i] for i in mine]; expected = []
        # The last 12 full months next to the 12 before, or the last 4 quarters when the file has no months
        long, many = ('month', 12) if 'month' in f.shown['steps'] else ('quarter', 4); times = f.timeline(long) if long in f.shown['steps'] else []; full = f.complete(long, times) if times else []
        if not choice['from'] and len(full) >= 2 * many:
            each = [total(m, no_period & (f.day >= times[i][0]) & (f.day < times[i][1])) for i in full[-2 * many:]]; each = [0.0 if x is None and from_zero(m) else x for x in each]; then, now = each[:many], each[many:]
            up = sum(a is not None and b is not None and a > b and not alike(a, b) for a, b in zip(now, then)); span = lambda i, j: total(m, no_period & (f.day >= times[full[i]][0]) & (f.day < times[full[j]][1])); a, b = (span(-many, -1), span(-2 * many, -many - 1))
            a, b = (0.0 if x is None and from_zero(m) else x for x in (a, b))
            if a is not None and b is not None: expected.append((f'The last {many} full {long}s', a, grew(m, a, b, 'from {}', b), (f'All {many} {long}s were higher than a year before',) if up == many else (f'{up} of {many} {long}s {"was" if up == 1 else "were"} higher than a year before',) if up else (f'No {long} was higher than a year before',)))
        if len(mine) > 3 and not alike(max(v), min(v)):
            average = sum(v) / len(v) if counts(m) else total(m, left); higher = sum(x > v[-1] and not alike(x, v[-1]) for x in v); level = lambda x: sum(alike(x, y) for y in v) - 1; one_of = f'{len(v)} {step}s'
            place = (f'The lowest of {one_of}',) if higher == len(v) - 1 else (f'{higher} of {one_of} {"was" if higher == 1 else "were"} higher',) if higher else (f'None of {one_of} was higher',) if level(v[-1]) else (f'The highest of {one_of}',)
            def when(i): name = called(step, slots[mine[i]][0]); return name[0].upper() + name[1:]
            def end(x, other): return (f'The same in {level(x)} other {step}{"" if level(x) == 1 else "s"}',) if level(x) else beside(m, x, average, step) or (f'The {other} of {one_of}',)
            expected.append(('Latest', v[-1], grew(m, v[-1], v[-2], when(-1)), place)); top, low = v.index(max(v)), v.index(min(v))
            if top < len(v) - 1: expected.append(('Highest', v[top], (when(top),), end(v[top], 'highest')))
            if low < len(v) - 1: expected.append(('Lowest', v[low], (when(low),), end(v[low], 'lowest')))
        n.compare(len(choice['ends']), min(free, len(expected)), 0, 'end cards', said)
        for card, (head, value, under, words) in zip(choice['ends'], expected):
            n.says(card['head'], (head,), said); n.says(clean(card['number']), ('{}', value), head, said); n.says(clean(card['under']), under, head, 'under', said); n.says(card['says'], words, head, said)
    else:
        for card in choice['ends']:
            key = card['category']; found = groups(m, key); order = sorted(found.items(), key=lambda x: -x[1]); which = max if card['head'] == 'Highest' else min; value = which(found.values()); whole = sum(found.values())
            part = adds(m) and whole > 0 and -sum(min(0, x) for x in found.values()) <= 0.01 * whole; words, *share = part_of_all(value / whole) if part else ('',)
            n.says(clean(card['number']), ('{}', value), card['head'], said); n.compare(found.get(MISSING if card['under'] == '(blank)' else same(card['under'])), value, abs(value) * 1e-9, card['head'], 'where', said)
            n.says(card['says'], (f'{words[0].upper()}{words[1:]} of the total', *share) if part else beside(m, value, total(m, left), ''), card['head'], said)


def one(job):
    """Checks one file. Returns what was found, so that several files can be checked at the same time."""
    folder, results, row = job
    with open(f'{results}/{row["file"]}.json', encoding='utf-8') as t: shown = json.load(t)
    with open(f'{folder}/{row["file"]}', 'rb') as t: known = hashlib.sha256(t.read()).hexdigest() == row['sha256']
    n = check(folder, shown); return shown['rows'], n.same, n.different, n.sentences, n.notes + ([] if known else ['  this is not the version of the file I used'])


if __name__ == '__main__':
    folder, results, *only = sys.argv[1:]; here = os.path.dirname(os.path.abspath(__file__)); numbers = different = 0
    with open(f'{here}/files.csv', newline='', encoding='utf-8') as t: listed = list(csv.DictReader(t)); sentences = 0
    chosen = [row for row in listed if not only or any(x in row['file'] for x in only)]
    with multiprocessing.Pool() as pool:
        for row, (rows, same_, wrong, texts, notes) in zip(chosen, pool.imap(one, [(folder, results, row) for row in chosen])):
            row.update(rows=rows, numbers=same_ + wrong, sentences=texts, different=wrong); numbers += same_ + wrong; sentences += texts; different += wrong
            print(f'{row["file"]}: {same_ + wrong:,} numbers and {texts:,} sentences, {wrong} different', *notes, sep='\n', flush=True)
    if not only:
        with open(f'{here}/files.csv', 'w', newline='', encoding='utf-8') as t:
            w = csv.DictWriter(t, ['file', 'source', 'sha256', 'rows', 'numbers', 'sentences', 'different'], lineterminator='\n'); w.writeheader(); w.writerows(listed)
    print(f'\n{numbers:,} numbers and {sentences:,} sentences compared, {different} different')
    sys.exit(different > 0)
