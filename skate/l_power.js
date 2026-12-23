/* SKATE CITY - steel lattice towers, wooden street poles, street lamps, telegraph poles and the cables between them */
SkateCity.layer('power', function (ctx, river) {
  'use strict';
  var K = SkateKit.make(ctx, river), R = K.rnd, PI = Math.PI, L = K.lite; K.seed(2665);
  var STEEL = '#8b9296', DARK = '#2b2d2c', WOOD = '#57483a', GREY = '#7d8284', TOWERS = [], STREET = [], TELE = [], count = {};

  /* ---- helpers */
  var half = function (y) { return y <= 1080 ? 150 - 111 * y / 1080 : 39; }; /* half width of the lattice legs at height y */
  var face = function (ax, s, a, y) { var w = half(y); return ax === 'x' ? [s * w, y, a * w] : [a * w, y, s * w]; };
  var gnd = function (F, x, z) { var w = F.world(x, 0, z); return river.at(w[0], w[2]).h - F.y; }; /* ground height at a local point, relative to the frame */
  var lean = function (y, H, dx) { return dx * (y + 20) / (H + 20); }; /* where a leaning pole is at height y */

  /* a wooden pole with crossarms; returns the world points of its insulators */
  function wood(F, H, dx, arms) {
    var pins = [];
    F.tube([0, -20, 0], [dx, H, 0], 8, 'ply', { r1: 6, tint: WOOD, seg: 6 });
    arms.forEach(function (h) { var x = lean(h, H, dx); F.beam([x, h, -55], [x, h, 55], 9, 'ply', { tint: '#4f4234' });
      [-1, 1].forEach(function (s) { F.tube([x, h, s * 50], [x, h + 18, s * 50], 4, 'plate', { tint: '#66716e', seg: 4 }); pins.push(F.world(x, h + 18, s * 50)); }); });
    return pins;
  }

  /* ---- 1. steel lattice towers on the right bank, about every 3600 units */
  function tower(F) {
    var T = { F: F, ins: [], top: F.world(0, 1660, 0) }, faces = L ? [['z', 1], ['z', -1]] : [['x', 1], ['x', -1], ['z', 1], ['z', -1]], i, j;
    /* legs: 300 apart at the ground, 78 apart at 1080, straight up to 1560, then closed to a point at 1660 */
    [-1, 1].forEach(function (sx) { [-1, 1].forEach(function (sz) {
      F.beam([sx * 150, -F.drop, sz * 150], [sx * 39, 1080, sz * 39], 16, 'plate', { tint: STEEL });
      F.beam([sx * 39, 1080, sz * 39], [sx * 39, 1560, sz * 39], 9, 'plate', { tint: STEEL });
      F.beam([sx * 39, 1560, sz * 39], [0, 1660, 0], 7, 'plate', { tint: STEEL });
    }); });
    /* the four faces between the legs: see-through lattice, one picture per 260 units of height */
    faces.forEach(function (f) { var ax = f[0], s = f[1];
      [[0, 1080], [1080, 1560]].forEach(function (g) { F.quad(face(ax, s, -1, g[0]), face(ax, s, 1, g[0]), face(ax, s, 1, g[1]), face(ax, s, -1, g[1]), 'lattice', { cut: true, repY: (g[1] - g[0]) / 260, tint: STEEL }); });
      F.quad(face(ax, s, -1, 1560), face(ax, s, 1, 1560), [0, 1660, 0], [0, 1660, 0], 'lattice', { cut: true, repY: 100 / 260, tint: STEEL });
      if (!L) [520, 1000].forEach(function (y) { F.beam(face(ax, s, -1, y), face(ax, s, 1, y), 6, 'plate', { tint: STEEL }); });
    });
    /* three pairs of cross-arms, across the cables (along local z), each with a string insulator */
    [[1130, 270], [1300, 230], [1460, 190]].forEach(function (a) { var h = a[0], reach = a[1];
      [-1, 1].forEach(function (s) { var tip = [0, h + 8, s * reach];
        F.beam([0, h + 30, s * 39], tip, 9, 'plate', { tint: STEEL }); F.beam([0, h - 30, s * 39], tip, 9, 'plate', { tint: STEEL }); F.beam([0, h - 120, s * 39], tip, 7, 'plate', { tint: STEEL });
        F.tube([0, h + 6, s * reach], [0, h - 44, s * reach], 4, 'plate', { tint: DARK, seg: 4 }); T.ins.push(F.world(0, h - 44, s * reach)); }); });
    /* small concrete feet, poured down to the ground */
    [-1, 1].forEach(function (sx) { [-1, 1].forEach(function (sz) { var x = sx * 150, z = sz * 150; F.box(x, -F.drop, z, 90, gnd(F, x, z) + 25 + F.drop, 90, 'conc', { tint: '#9a958c' }); }); });
    return T;
  }
  var tStep = 3600 / 170;
  for (var i = -40; i < river.n + 90;) { var F = K.place(i, 1, K.D1 + 640, 400, 400, 1650); if (F) TOWERS.push(tower(F)); i += tStep * (.95 + .1 * K.rnd()); }
  /* cables: every insulator to the same one on the next tower, plus an earth wire between the tops */
  for (i = 1; i < TOWERS.length; i++) { var A = TOWERS[i - 1], B = TOWERS[i], j; if (Math.hypot(B.F.x - A.F.x, B.F.z - A.F.z) >= 6500) continue;
    for (j = 0; j < A.ins.length; j++) K.wire(A.ins[j], B.ins[j], 100 + R() * 40); K.wire(A.top, B.top, 100 + R() * 40); }
  count.towers = TOWERS.length;

  /* ---- 2. wooden street poles on the right bank, with transformers, loose cables and cable coils */
  var pStep = 1500 / 170;
  for (i = -40; i < river.n + 90;) { var S = K.spot(i, 1, K.D1 + 630);
    if (S && !(L && R() < .5)) { var n = STREET.length, pins = wood(S, 470, 8, [440, 395]);
      if (n % 3 === 0) { var tx = lean(318, 470, 8) + 26; S.tube([tx, 300, 0], [tx, 342, 0], 15, 'plate', { tint: GREY, seg: L ? 6 : 8, cap: true }); S.beam([lean(318, 470, 8), 318, 0], [tx - 15, 318, 0], 5, 'plate', { tint: DARK }); }
      var k = R(); if (k < .12) { var cx = 70 + R() * 40, cz = -90 - R() * 40; S.cyl(cx, gnd(S, cx, cz), cz, 40, 40, 26, 'plate', { tint: DARK, seg: 8, cap: true }); }
      else if (k < .22) { var xo = lean(440, 470, 8); S.tube([xo, 440, 50], [xo + 30, 110, 95], 2.5, 'plate', { tint: DARK, seg: 4 }); }
      STREET.push({ F: S, pins: pins }); }
    i += pStep * (.9 + .2 * K.rnd()); }
  /* ---- 4. telegraph poles on the left bank, railway side */
  for (i = -40; i < river.n + 90;) { var T2 = K.spot(i, -1, K.D1 + 640); if (T2 && !(L && R() < .5)) TELE.push({ F: T2, pins: wood(T2, 300, 0, [280]) }); i += (1700 / 170) * (.9 + .2 * K.rnd()); }
  /* two cables between neighbours (wood) */
  function span(list) { for (var k = 1; k < list.length; k++) { var A = list[k - 1], B = list[k], j; if (Math.hypot(B.F.x - A.F.x, B.F.z - A.F.z) > 2400) continue; for (j = 0; j < A.pins.length; j++) K.wire(A.pins[j], B.pins[j], 25 + R() * 15); } }
  span(STREET); span(TELE);

  /* ---- 3. street lamps on the kerb side of the right-bank road: steel pole, curved arm over the road, flat head. Lamps are off (daytime) */
  var lStep = 1050 / 170;
  for (i = -40; i < river.n + 90;) { var Lp = K.spot(i, 1, K.D1 + 145);
    if (Lp && !(L && R() < .5)) { Lp.cyl(0, -20, 0, 6, 4, 370, 'plate', { tint: STEEL, seg: L ? 5 : 8, cap: 1 });
      Lp.beam([0, 340, -4], [0, 352, -30], 5, 'plate', { tint: STEEL }); Lp.beam([0, 352, -30], [0, 356, -62], 5, 'plate', { tint: STEEL }); Lp.beam([0, 356, -62], [0, 350, -95], 5, 'plate', { tint: STEEL });
      Lp.box(0, 340, -95, 46, 8, 17, 'plate', { tint: '#9ca2a4' }); count.lamps = (count.lamps || 0) + 1; }
    i += lStep * (.95 + .1 * K.rnd()); }
  (window.__skateCount = window.__skateCount || {}).power = count;
});
