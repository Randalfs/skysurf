#!/usr/bin/env python3
"""Pictures of a world as the player sees it, always from the same places, so before and after can be compared.
  python3 tools/test/look.py WORLD [map:place:view ...]       e.g.  look.py bayou sunset:80:ride random:200:side
  place = how far along the track (0 to about 600); view = ride, wall, side, left, high, under, start, end.   Saves shots/look_WORLD*.jpg"""
import sys
from game import *
world, views = sys.argv[1], sys.argv[2:] or ['sunset:80:ride', 'sunset:80:side', 'sunset:260:left', 'sunset:420:high']
by, made, bad = {}, [], 0
for v in views: m, i, k = v.rsplit(':', 2); by.setdefault(m, []).append((int(i), k))
with sync_playwright() as p:
    lock = turn()
    for m, places in by.items():
        with Game(p, world, m, rig=True) as g:
            n = g.js('__g.path.length')
            for i, k in places:
                i = min(i, n - 12); r = g.js('([i,v])=>Rig.look(i,v)', [i, k]); made.append(g.save(f'look_{world}_{m.replace(":", "_")}_{i}_{k}', r['picture'])); print(f'{m} at {i}, {k}: {r["calls"]} drawing steps, {r["triangles"]} triangles', flush=True)
            bad += len(g.errors); print(f'{world} on {m}, errors:', g.errors or 'none')
print('all together:', sheet(made, f'look_{world}') or made)
sys.exit(1 if bad else 0)
