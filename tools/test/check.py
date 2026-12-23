#!/usr/bin/env python3
"""Does it still work? Opens the game at phone and computer size, rides a moment, and reports errors, missing files, loading time and speed.
  python3 tools/test/check.py [world] [map ...]        without anything: the world a new player sees, on the second map
Pictures go to shots/. Takes about 15 seconds a map."""
import sys
from game import *
world, maps = (sys.argv[1:2] or ['skysurf'])[0], sys.argv[2:] or ['sunset']
SPEED = """new Promise(ok=>{let n=0,t0=performance.now(),q=t0,mx=0;const f=t=>{mx=Math.max(mx,t-q);q=t;if(++n<150)requestAnimationFrame(f);else ok([Math.round(n/((performance.now()-t0)/1000)),Math.round(mx)])};requestAnimationFrame(f)})"""
bad = 0
with sync_playwright() as p:
    lock = turn(alone=True)
    for m in maps:
        for phone in (True, False):
            with Game(p, world, m, phone) as g:
                fps, longest = g.js(SPEED); pic = g.picture(f'check_{world}_{m.replace(":", "_")}_{"phone" if phone else "computer"}')
                build = g.js("document.querySelector('meta[name=build]').content"); bad += len(g.errors)
                print(f'{world} on {m}, {"phone" if phone else "computer"}: ready after {g.ready:.1f} s, {fps} frames per second, longest frame {longest} ms, build {build}, picture {pic}\n   errors: {"none" if not g.errors else ""}', flush=True)
                for e in g.errors: print('     ', e)
sys.exit(1 if bad else 0)
