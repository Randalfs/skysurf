/* SKATE CITY - palm trees, fences, weeds */
SkateCity.layer('green', function (ctx, river) {
  'use strict';
  var K = SkateKit.make(ctx, river), R = K.rnd, PI = Math.PI, L = K.lite; K.seed(1925);
  var TINT = ['#ffffff', '#f4f0dc', '#e9efd8', '#fff6e2'], TRUNK = ['#8b7f70', '#7d7062', '#96897a'], ct = 0;

  /* a tall fan palm at local x, z (y = ground). h = trunk height, r = crown radius. The crown is one painted picture (skate_src/crown.py) on three crossed sheets */
  function palm(F, x, z, h, r) {
    var bend = 15 + R() * 60, dir = R() * PI * 2, bx = Math.cos(dir) * bend, bz = Math.sin(dir) * bend, seg = L ? 3 : 5, p = null, w = r * 2.3, tint = K.pick(TINT), bark = K.pick(TRUNK), a0 = R() * PI, k;
    for (k = 0; k <= seg; k++) { var t = k / seg, q = [x + bx * t * t, h * t - (k ? 0 : 15), z + bz * t * t]; if (p) F.tube(p, q, k === 1 ? 14 : 9.5 - k * .5, 'ply', { seg: L ? 5 : 6, r1: 9 - k * .5, tint: bark }); p = q; }
    for (k = 0; k < (L ? 2 : 3); k++) F.cut('leaf', p[0], p[1] - r * 1.35, p[2], w, w, { ry: a0 + k * PI / (L ? 2 : 3), tint: tint });
    ct++;
  }
  var size = function () { return 118 + R() * 34; };

  /* ---- a row of palms along the far side of the road, right bank, the way they line a boulevard */
  K.along(1, K.D1 + 600, L ? 1500 : 760, function (F, i) { if (R() < .16) return; var s = K.spot(i, 1, K.D1 + 600); if (s) palm(s, (R() - .5) * 30, (R() - .5) * 60, 620 + R() * 420, size()); }, { jitter: 120 });
  /* ---- groups of 2 to 4 on the left bank, beyond the railway */
  K.along(-1, K.D1 + 655, L ? 4200 : 1900, function (F, i) { var n = 2 + Math.floor(R() * 3); for (var q = 0; q < n; q++) { var s = K.spot(i + (q - n / 2) * (1.2 + R()), -1, K.D1 + 655 + (R() - .5) * 60); if (s) palm(s, (R() - .5) * 40, (R() - .5) * 40, 560 + R() * 480, size()); } }, { jitter: 700 });
  /* ---- very tall ones between and behind the buildings, showing over the roofs */
  for (var k = 0; k < (L ? 26 : 90); k++) { var i = -55 + R() * (river.n + 150), side = R() < .5 ? -1 : 1, s = K.spot(i, side, K.D1 + 1250 + R() * 2300); if (!s || !K.free(s.x, s.z, 0, 90, 90)) continue; for (var c = 1 + Math.floor(R() * 3); c > 0; c--) palm(s, (R() - .5) * 150, (R() - .5) * 150, 760 + R() * 520, size()); }
  /* ---- chain-link fence along the top of both walls, in stretches with gaps cut by skaters */
  [-1, 1].forEach(function (side) { var at = -58, e = river.n + 98; while (at < e) { var len = 15 + R() * 45, to = Math.min(e, at + len); K.ribbon('fence', side, K.D1 + 35, 120, { cut: true, unit: 240, tint: '#a5a7a6', from: at, to: to }); at = to + 1.5 + R() * 4; } });
  /* ---- a few panels leaning over, where the fence has come down */
  [-1, 1].forEach(function (side) { for (var k = 0; k < 3; k++) { var s = K.spot(-40 + R() * (river.n + 80), side, K.D1 + 35); if (!s) continue; s.cut('fence', 0, 0, 0, 240, 120, { tilt: .45 + R() * .25, tint: '#a5a7a6' }); } });
  /* ---- dry weeds: fence foot, railway bed, wall foot, yards */
  function weeds(side, D, step, chance) { K.along(side, D, step, function (F, i) { if (R() > chance) return; var n = L ? 1 : 1 + Math.floor(R() * 3); for (var q = 0; q < n; q++) { var s = K.spot(i + (R() - .5) * 2, side, D + (R() - .5) * 30); if (!s) continue; var w = 40 + R() * 70, h = 35 + R() * 55; s.cut('weeds', 0, -4, 0, w, h, { ry: 0, tint: '#b0a77f' }); if (!L || R() < .5) s.cut('weeds', 0, -4, 0, w, h, { ry: PI / 2, tint: '#b0a77f' }); } }, { jitter: 200 }); }
  [-1, 1].forEach(function (side) { weeds(side, K.D1 + 50, 600, .35); });
  weeds(-1, K.D1 + 130, 700, .3); weeds(-1, K.D1 + 640, 700, .3);
  [-1, 1].forEach(function (side) { weeds(side, K.D0 + 70, 900, .3); });
  for (k = 0; k < (L ? 15 : 35); k++) { var i2 = -55 + R() * (river.n + 150), side2 = R() < .5 ? -1 : 1, s2 = K.spot(i2, side2, K.D1 + 700 + R() * 900); if (!s2 || !K.free(s2.x, s2.z, 0, 70, 70)) continue; s2.cut('weeds', 0, -4, 0, 60 + R() * 60, 40 + R() * 50, { ry: R() * PI, tint: '#b0a77f' }); }
  (window.__skateCount = window.__skateCount || {}).green = { palms: ct };
});
