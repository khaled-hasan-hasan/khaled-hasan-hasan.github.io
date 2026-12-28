"""Puts the changes that damage.py made beside the ones the tool found.

    python check.py pairs            all the files, and writes files.csv
    python check.py pairs titanic    only the files with "titanic" in their name"""
import csv, json, os, sys


def check(truth, found):
    """How many differences there are to find, how many were found, how many are reported but not there, and how many totals were checked."""
    how = {column: t['how'] for column, t in found['totals'].items()}; twice = set(truth['twice']); notes = []
    # A row that is there twice counts twice in a sum, but it leaves an average as it is
    added_up = lambda line, column: line in twice and how.get(column) == 'sum'
    changed = {(l, c) for l, c in truth['changed'] if not added_up(l, c)}; doubled = {(l, c) for l, c in truth['doubled'] if added_up(l, c)}; marked = {(l, c) for l, c in found['changed']}
    lists = [('changed', changed, marked - doubled), *((k, set(truth[k]), set(found[k])) for k in ('gone', 'added', 'twice'))]
    made, right, extra = (sum(map(len, sets)) for sets in zip(*((a, a & b, b - a) for _, a, b in lists)))
    for k, a, b in lists:
        if a != b: notes.append(f'{k}: not found {sorted(a - b)[:3]}, not there {sorted(b - a)[:3]}')
    if doubled - marked: extra += len(doubled - marked); notes.append(f'twice, but the sum looks unchanged: {sorted(doubled - marked)[:3]}')
    if truth['rows'] != found['rows']: extra += 1; notes.append(f'rows: {truth["rows"]} in the files, {found["rows"]} read')
    totals = 0
    for column, t in found['totals'].items():
        for (total, count), shown in zip(truth['totals'][column], (t['old'], t['new'])):
            expected = total if t['how'] == 'sum' else total / count; totals += 1
            if shown is None or abs(expected - shown) > 1e-13 * abs(expected) + 1e-6: extra += 1; notes.append(f'total of {column}: {expected} in the file, {shown} on the page')
    return made, right, extra, totals, notes


def pairs(folder, only=''):
    """All the pairs with what was done to them and what the tool found."""
    for file in sorted(f for f in os.listdir(folder) if only in f):
        for f in sorted(os.listdir(f'{folder}/{file}')):
            if f[:-5].isdigit(): yield file, *(json.load(open(f'{folder}/{file}/{x}', encoding='utf-8')) for x in (f, f.replace('.json', '.found.json')))


if __name__ == '__main__':
    only = sys.argv[2] if len(sys.argv) > 2 else ''; table = {}
    for file, truth, found in pairs(sys.argv[1], only):
        made, right, extra, totals, notes = check(truth, found)
        table[file] = [a + b for a, b in zip(table.get(file, [0] * 6), (1, sum(truth['rows']), made, right, extra, totals))]
        if notes: print(f'{file}, {truth["files"][1]}, matched by {", ".join(found["key"])}\n   ' + '\n   '.join(notes[:4]))
    if not only:
        with open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'files.csv'), 'w', newline='', encoding='utf-8') as f:
            csv.writer(f, lineterminator='\n').writerows([['file', 'pairs', 'rows', 'differences_made', 'found', 'not_there', 'totals_checked'], *([file, *row] for file, row in table.items())])
    count, rows, made, right, extra, totals = map(sum, zip(*table.values()))
    print(f'{count:,} pairs from {len(table)} files, {rows:,} rows: {made:,} differences made, {right:,} found, {extra:,} reported that are not there, {totals:,} totals checked')
    sys.exit(right != made or extra > 0)
