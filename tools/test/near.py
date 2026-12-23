#!/usr/bin/env python3
"""Is any scenery in the player's way? Lists pieces that cross the riding line and pieces closer to it than 2600 units.
  python3 tools/test/near.py WORLD [map ...]       maps can be random:SEED.   Without maps: sunset, flow and random:3
A piece that crosses must go. The older worlds have a few pieces at 2400 to 2600, that is known; new ones stay outside 2600."""
import sys
from game import *
world, maps, crossing = sys.argv[1], sys.argv[2:] or ['sunset', 'flow', 'random:3'], 0
with sync_playwright() as p:
    lock = turn()
    for m in maps:
        with Game(p, world, m, rig=True, size=(480, 270), saved={'skysurf_batch': '0'}) as g:  # batch 0: scenery keeps its own names
            g.js('Rig.step(16.7,30)'); C, N = g.js('Rig.crossing()'), g.js('Rig.near(2600)'); crossing += len(C)
            print(f'{world} on {m}: {len(C)} pieces cross the track, {len(N)} come closer than 2600 | errors: {g.errors or "none"}', flush=True)
            for c in C[:12]: print(f'   CROSSES at {c["first"]} ({c["times"]} times): {c["name"][:90]}')
            for c in N[:8]: print(f'   {c["min"]} away at {c["spots"][0]["i"]}, {len(c["spots"])} spots: {c["name"][:90]}')
sys.exit(1 if crossing else 0)
