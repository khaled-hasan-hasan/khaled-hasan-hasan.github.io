"""Does check.py notice a mistake? This changes results of the dashboard on purpose, a few in every file,
compares again and counts how many of the changes were caught.

    python break.py files shown"""
import csv, json, os, random, re, sys
from check import check

def another_digit(of, key): of[key] = re.sub(r'\d', lambda d: str((int(d[0]) + 1) % 10), of[key], count=1)


random.seed(1); folder, results = sys.argv[1:3]; here = os.path.dirname(os.path.abspath(__file__)); changed = caught = 0
for row in csv.DictReader(open(f'{here}/files.csv', encoding='utf-8')):
    shown = json.load(open(f'{results}/{row["file"]}.json', encoding='utf-8')); shown['choices'] = shown['choices'][:3]; n = 0
    for choice in shown['choices']:
        cards = [id for id, v in choice['totals'].items() if v is not None]
        bars = [pair for group in choice['groups'].values() for pairs in group.values() for pair in pairs]
        columns = [(id, i) for id, values in (choice['timeline'] or {'values': {}})['values'].items() for i, v in enumerate(values) if v is not None]
        cells = [c for c in choice['cells'] if re.search(r'\d', c['says']) and '%' not in c['says']]
        if cards: choice['totals'][random.choice(cards)] += 0.02; n += 1
        if bars: random.choice(bars)[1] -= 0.02; n += 1
        if columns: id, i = random.choice(columns); choice['timeline']['values'][id][i] += 0.02; n += 1
        if cells: another_digit(random.choice(cells), 'says'); n += 1
        # The small charts of the cards: one bar, one sentence with a number, one that names a day or a group, and one of the end cards
        drawn = [c for c in choice['small'] if c.get('bars')]; written = [c for c in choice['small'] if re.search(r'\d', c['says'])]; named = [c for c in choice['small'] if c not in written or c['kind'] == 'top']
        if drawn: c = random.choice(drawn); c['bars'][random.randrange(len(c['bars']))] += 1; n += 1
        one = random.choice(written) if written else None
        if one: another_digit(one, 'says'); n += 1
        if [c for c in named if c is not one]: c = random.choice([c for c in named if c is not one]); c['says'] = c['says'][:-1] + ('x' if c['says'][-1] != 'x' else 'y'); n += 1
        if choice['ends']: another_digit(random.choice(choice['ends']), 'number'); n += 1
    found = check(folder, shown).different
    changed += n; caught += found
    if found != n: print(row['file'], n, 'changed,', found, 'caught')
print(f'{changed} results changed on purpose, {caught} caught')
sys.exit(changed != caught)
