#!/usr/bin/env python3
"""Pretend riders for tools/test/cup.py: real rides with the game's real physics on the four race tracks, from good to clumsy. Written to shots/cup_rides.json.
  python3 tools/test/cup_rides.py [how many]"""
import sys
from game import *
RIDER = r"""(o) => { const g = __g, DT = 1/128, K = g.K, S = __test.MAP.start || {i:3,s:-1}, falls = __test.falls, cl = (x,a,b)=>Math.max(a,Math.min(b,x));
  const ramp = j => { let b = null; for (const r of __test.ramps) { const lat = r.o && r.o.lat || 0; if (j >= r.i0 && j <= r.i1 && Math.abs(lat) < 700 && (!b || r.i0 > b.i0)) b = r; } return b; };
  let seed = o.seed; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647 - .5; window.__freeze = true; g.restartRun(); falls.length = 0; for (const k in K) K[k] = false;
  const out = [], hist = []; let nz = 0, n = 0, done = 0; addEventListener('skysurf:finish', e => { done = e.detail.t; }, { once: true }); window.__race = {};
  for (; n < 125 * 128 && !done; n++) { const s = g.state(), p = g.pos, v = g.vel, h = Math.hypot(v.x, v.z) || 1; if (n % 12 === 0) out.push([Math.round(p.x), Math.round(p.y), Math.round(p.z), +s.yaw.toFixed(2), Math.round(h), s.curIdx]);
    const j = Math.min(__test.N - 2, s.curIdx + cl(Math.round(h * .42 / 170), 3, 9)), r = ramp(j), q = r ? __test.rampPt(j, r.s, o.height, r.o) : g.path[j].p; hist.push([q[0], q[2]]); const a = hist[Math.max(0, hist.length - 1 - Math.round(o.lag * 128))];
    if (n % 40 === 0) nz = rnd() * o.noise; const dx = a[0] - p.x, dz = a[1] - p.z, turn = (v.x * dz - v.z * dx) / (h * (Math.hypot(dx, dz) || 1)) + nz; K.KeyA = K.KeyD = false; g.setYaw(Math.atan2(-v.x, -v.z)); if (Math.abs(turn) > .012) K[turn > 0 ? 'KeyD' : 'KeyA'] = true; g.tick(DT); }
  for (const k in K) K[k] = false; window.__race = null; return { fin: done, falls: falls.length, start: [g.path[0].p, S.i], p: out }; }"""
if __name__ == '__main__':
    n = int(sys.argv[1]) if len(sys.argv) > 1 else 17; res = {}
    with sync_playwright() as p:
        lock = turn()
        for m in ('cup_1', 'cup_2', 'cup_3', 'cup_4'):
            with Game(p, map=m, rig=True, play=False, saved={'skysurf_q': 'low', 'skysurf_kidtut': '1', 'skysurf_lang': 'es'}) as g:
                g.js("__g.start();Rig.stop()"); R = [g.js(RIDER, dict(seed=100 + k, height=.3 + .02 * (k % 9), lag=.02 * k, noise=.05 * k)) for k in range(n)]
                path = g.js("({path:__g.path.map(q=>({p:q.p.map(Math.round),f:q.f,r:q.r,th:q.th})),fin:__g.state().FINISH0,ang:__g.ANG,W:__g.W})"); res[m] = {'rides': R, **path}
                print(m, 'seconds:', [round(r['fin'], 1) for r in R], 'falls:', [r['falls'] for r in R], g.errors, flush=True)
    json.dump(res, open(os.path.join(SHOTS, 'cup_rides.json'), 'w'))
