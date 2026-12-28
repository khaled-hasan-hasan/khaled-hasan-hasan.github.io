"""Does check.py notice a mistake? This changes what the tool found on purpose, in every pair one thing at a time,
compares again and counts how many of the changes were caught.

    python break.py pairs"""
import copy, random, sys
from check import check, pairs

r = random.Random(1); done = {}
for file, truth, found in pairs(sys.argv[1]):
    if check(truth, found)[4]: sys.exit(f'{file} {truth["files"][1]} is wrong already: run check.py first')

    def spoil(what, change):
        spoilt = copy.deepcopy(found); change(spoilt); n = done.setdefault(what, [0, 0]); n[0] += 1; caught = bool(check(truth, spoilt)[4]); n[1] += caught
        if not caught: print(f'{file} {truth["files"][1]}: {what}, and nobody noticed')

    # The tool overlooks something
    for kind in ('changed', 'gone', 'added', 'twice'):
        if found[kind]: spoil(f'{kind}: one left out', lambda x: x[kind].pop(r.randrange(len(x[kind]))))
    # The tool reports something that is not there
    line = r.randint(2, truth['rows'][0] + 1); column = r.choice(found['compared']); marked = {(l, c) for l, c in found['changed']}
    if (line, column) not in marked: spoil('changed: one too many', lambda x: x['changed'].append([line, column]))
    for kind in ('gone', 'added', 'twice'):
        if line not in found[kind]: spoil(f'{kind}: one too many', lambda x: x[kind].append(line))
    # A wrong total
    if found['totals']: name = r.choice(sorted(found['totals'])); spoil('total: 0.01 too high', lambda x: x['totals'][name].update(new=x['totals'][name]['new'] + 0.01))
for what, (n, caught) in done.items(): print(f'{what}: {n:,} times, {caught:,} caught')
total, caught = map(sum, zip(*done.values())); print(f'{total:,} results changed on purpose, {caught:,} caught'); sys.exit(total != caught)
