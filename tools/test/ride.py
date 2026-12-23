#!/usr/bin/env python3
"""Can a map be ridden to the end? Six automatic riders, each keeping to another height on the ramps, play it with the game's real physics.
  python3 tools/test/ride.py map [map ...]       e.g.  ride.py surf_cinder      or  ride.py random:12
They are simple riders: a person can do better in places. Where ALL of them fall, look closely."""
import sys
from collections import Counter
from game import *
RIDERS = [(.25, 700), (.35, 900), (.45, 900), (.55, 900), (.65, 1100), (.8, 900)]
with sync_playwright() as p:
    lock = turn()
    for m in sys.argv[1:] or ['sunset']:
        with Game(p, 'skysurf', m, rig=True, size=(480, 270)) as g:
            where, done = Counter(), 0
            print(f'{m}: checkpoints at', g.js('__g.checkpoints.map(c=>c.i)'), 'finish at', g.js('__g.state().FINISH0'))
            for h, v in RIDERS:
                r = g.js('o=>Rig.ride(o)', {'height': h, 'speed': v}); done += r['finished']; where.update({q // 10 * 10 for q in r['falls']})
                print(f'   height {h:.2f}: {"FINISHED in %.1f s" % r["seconds"] if r["finished"] else "gave up at %d of %d" % (r["furthest"], r["end"])}, {len(r["falls"])} falls {r["falls"]}, top speed {r["top"]}, average {r["average"]}', flush=True)
            print(f'   {done} of {len(RIDERS)} reached the end. Places where they fell (riders): ' + (', '.join(f'{k}-{k + 9} ({n})' for k, n in sorted(where.items())) or 'none'), '| errors:', g.errors or 'none', flush=True)
