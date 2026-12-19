// node tools/random_test.js : validates maps/random.js over 200 seeds
var fs = require('fs'), path = require('path'), vm = require('vm');
var store = {};
var sandbox = { window: {}, localStorage: { getItem: function (k) { return k in store ? store[k] : null; }, setItem: function (k, v) { store[k] = String(v); } }, console: console, Math: Object.create(Math), Date: Date };
sandbox.module = { exports: {} };
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'maps', 'random.js'), 'utf8'), sandbox);
var gen = sandbox.module.exports.generate, W = sandbox.window;
var fails = 0, assertN = 0;
function ok(c, m) { assertN++; if (!c) { fails++; if (fails < 40) console.log('FAIL', m); } }
if (!(W.SkyMaps && W.SkyMaps[0] && W.SkyMaps[0].id === 'random')) ok(false, 'registered map missing');
ok(W.RandomTrack && typeof W.RandomTrack.describe() === 'string' && store.skysurf_seed, 'RandomTrack/seed stored');
sandbox.Math.random = function () { throw new Error('Math.random used in generation'); };
var lens = ['short', 'medium', 'long'], diffs = ['medium', 'hard', 'expert'], DS = 170, summary = {};
for (var n = 0; n < 200; n++) {
  var seed = 'seed-' + n * 7919, lk = lens[n % 3], dk = diffs[Math.floor(n / 3) % 3], tag = seed + '/' + lk + '/' + dk;
  var map = gen(seed, lk, dk), I = map.info, N = map.N, FIN = N - 10;
  var path_ = map.makePath({ N: N, DS: DS, FINISH0: FIN });
  ok(path_.length === N + 1, tag + ' N+1 frames');
  var good = true;
  path_.forEach(function (q) { var v = q.p.concat(q.f, q.r, [q.th]); if (v.some(function (x) { return typeof x !== 'number' || !isFinite(x); })) good = false; });
  ok(good, tag + ' NaN'); if (!good) continue;
  // determinism
  var again = gen(seed, lk, dk);
  ok(JSON.stringify(again.makePath({ N: N, DS: DS, FINISH0: FIN })) === JSON.stringify(path_) && JSON.stringify(again.info.pieces) === JSON.stringify(I.pieces), tag + ' determinism');
  var gapAt = {}; I.gaps.forEach(function (g) { for (var i = g.a - 8; i < g.b + 8; i++) gapAt[i] = 1; });
  var maxTurn = 0, maxDTurn = 0, maxDSlope = 0, minDrop = 1e9;
  for (var i = 1; i < N; i++) {
    var t0 = path_[i].th - path_[i - 1].th, t1 = path_[i + 1].th - path_[i].th;
    maxTurn = Math.max(maxTurn, Math.abs(t1)); maxDTurn = Math.max(maxDTurn, Math.abs(t1 - t0));
    var d0 = path_[i - 1].p[1] - path_[i].p[1], d1 = path_[i].p[1] - path_[i + 1].p[1];
    if (i < FIN - 12 && !gapAt[i]) { maxDSlope = Math.max(maxDSlope, Math.abs(d1 - d0)); minDrop = Math.min(minDrop, d1); }
  }
  ok(maxTurn <= 0.055, tag + ' turn rate ' + maxTurn.toFixed(4));
  ok(maxDTurn <= 0.008, tag + ' turn-rate change ' + maxDTurn.toFixed(4));
  ok(maxDSlope <= 12, tag + ' slope change ' + maxDSlope.toFixed(2));
  ok(minDrop >= 22, tag + ' min drop ' + minDrop);
  // self-clearance: points far apart in index must be well apart in 3D
  var clear = true;
  for (var a = 0; a < N && clear; a += 2) for (var b = a + 25; b < N; b += 2) { var pa = path_[a].p, pb = path_[b].p; if (Math.hypot(pa[0] - pb[0], pa[2] - pb[2]) < 1600 && Math.abs(pa[1] - pb[1]) < 700) { clear = false; break; } }
  ok(clear, tag + ' track overlaps itself');
  // coverage via build()
  var calls = [], cps = [];
  map.build({ addRamp: function (k, s, a, b, o) { calls.push({ k: k, s: s, a: a, b: b, o: o || {} }); }, checkpoints: cps });
  var cov = new Array(FIN + 2).fill(0), covS = { '-1': new Array(FIN + 2).fill(0), '1': new Array(FIN + 2).fill(0) };
  calls.forEach(function (c) { ok(c.a >= 0 && c.b <= FIN && c.b > c.a && (c.s === 1 || c.s === -1), tag + ' piece range'); for (var i = c.a; i < c.b; i++) { cov[i] = 1; covS[c.s][i] = 1; } });
  var run = 0, maxRun = 0, gapRanges = [];
  for (i = 0; i < FIN; i++) { if (!cov[i]) { run++; if (run === 1) gapRanges.push([i, i]); gapRanges[gapRanges.length - 1][1] = i; } else run = 0; maxRun = Math.max(maxRun, run); }
  ok(maxRun <= 6, tag + ' gap length ' + maxRun);
  ok(gapRanges.length === I.gaps.length, tag + ' uncovered runs ' + gapRanges.length + ' vs gaps ' + I.gaps.length);
  I.gaps.forEach(function (g) {
    ok(g.b - g.a >= 4 && g.b - g.a <= 6, tag + ' gap size');
    var wide = calls.filter(function (c) { return c.a >= g.landA && c.a < g.landB; });
    ok(wide.length >= 2 && wide.every(function (c) { return c.o.w >= 1700; }), tag + ' wide landing');
    for (var i = g.a - 12; i < g.a; i++) ok(covS['-1'][i] && covS['1'][i], tag + ' approach both walls');
    for (i = g.landA; i < g.landA + 6; i++) ok(covS['-1'][i] && covS['1'][i], tag + ' landing both walls');
  });
  // transfers always have a continuous surface; sideAt sane
  for (i = 0; i < FIN; i++) { var sd = map.sideAt(i); ok(sd === -1 || sd === 0 || sd === 1, tag + ' sideAt'); if (sd) ok(covS[sd][i], tag + ' side ramp missing at ' + i); }
  ok(map.start && covS[map.start.s][map.start.i] && covS[-map.start.s][map.start.i], tag + ' start both walls');
  // checkpoints
  ok(cps.length >= Math.floor(FIN / 110) - 1 && cps.length >= 3, tag + ' cp count ' + cps.length);
  var prev = 0;
  cps.forEach(function (c, j) {
    ok(c.i >= 0 && c.i <= N && c.i < FIN - 10, tag + ' cp range');
    ok(c.i > prev && c.i - prev >= 50 && c.i - prev <= 110, tag + ' cp spacing ' + (c.i - prev));
    var okk = true; for (var d = -1; d <= 4; d++) if (!covS[c.s][c.i + d]) okk = false; ok(okk, tag + ' cp on missing ramp');
    prev = c.i;
  });
  ok(FIN - prev <= 140, tag + ' last cp far from finish');
  ok(map.rings.length > 10 && map.rings.every(function (r, j) { return r > 0 && r < FIN && (j === 0 || r > map.rings[j - 1]); }), tag + ' rings');
  ok(I.modules.length >= 4, tag + ' modules');
  var key = lk + '/' + dk; summary[key] = summary[key] || { n: 0, N: 0 }; summary[key].n++; summary[key].N += N;
}
// different seeds differ
ok(gen('a', 'medium', 'hard').N !== gen('b', 'medium', 'hard').N || gen('a', 'medium', 'hard').info.modules.map(function (m) { return m.name; }).join() !== gen('b', 'medium', 'hard').info.modules.map(function (m) { return m.name; }).join(), 'seeds differ');
Object.keys(summary).forEach(function (k) { console.log(k, 'avg N', Math.round(summary[k].N / summary[k].n), 'x' + summary[k].n); });
console.log(W.RandomTrack.describe());
console.log(assertN + ' assertions, ' + fails + ' failures'); process.exit(fails ? 1 : 0);
