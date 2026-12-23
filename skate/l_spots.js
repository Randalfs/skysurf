/* SKATE CITY - do-it-yourself skate spots on the channel floor, steel ladder rungs in the wall */
SkateCity.layer('spots', function (ctx, river) {
  'use strict';
  var K = SkateKit.make(ctx, river), R = K.rnd, PI = Math.PI, L = K.lite; K.seed(2591);
  var SL = river.SL, SLP = Math.sqrt(1 + SL * SL), D0 = K.D0, IDX = 170, NORM = [0, 1, SL];
  var ART = ['art1', 'art2', 'art3', 'art4', 'art5', 'art6'], CONC = ['#9b968a', '#a7a196', '#8f8b82', '#b3ad9f'], CHALK = '#d8d2c2';
  var OBST = ['pad', 'rail', 'steps', 'box', 'barrier'], CLUT = ['pallets', 'barrels', 'tyres', 'cart', 'cone'];
  var LEN = { pad: 260, rail: 200, steps: 280, box: 200, barrier: 120, pallets: 110, barrels: 70, tyres: 60, cart: 100, cone: 60 };

  /* a point on the wall, `off` units out of the surface (z towards the track is +, the wall is y = -SL * z) */
  function onWall(x, z, off) { return [x, -SL * z + off / SLP, z + off * SL / SLP]; }
  /* a flat piece with its front turned to `out`: corners a, b, c, d go round the front (reversed when needed) */
  function quadOut(F, a, b, c, d, mat, o, out) {
    var u = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], v = [d[0] - b[0], d[1] - b[1], d[2] - b[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    if (n[0] * out[0] + n[1] * out[1] + n[2] * out[2] < 0) F.quad(d, c, b, a, mat, o); else F.quad(a, b, c, d, mat, o);
  }
  /* a closed solid from its flat faces: every face turns away from the centre c */
  function faces(F, list, mat, o, c) { list.forEach(function (q) { var m = [0, 0, 0]; q.forEach(function (p) { m[0] += p[0] / 4; m[1] += p[1] / 4; m[2] += p[2] / 4; }); quadOut(F, q[0], q[1], q[2], q[3], mat, o, [m[0] - c[0], m[1] - c[1], m[2] - c[2]]); }); }

  /* ---- steel ladder rungs set into the wall, climbing from the foot */
  function ladder(i, side, D) {
    var F = K.spot(i, side, D); if (!F) return; var k, y, z;
    for (k = 0; k < 6; k++) { y = 26 + 46 * k; z = -y / SL; F.beam(onWall(-26, z, 4), onWall(26, z, 4), 3.5, 'plate', { tint: '#6e7476' }); }
  }

  /* ---- quarter pipe against the foot of the wall: a curve of flat strips, painted sides, steel coping along the top */
  function quarterPipe(i, side, w) {
    var F = K.spot(i, side, 2740); if (!F) return; var H = 100 + R() * 50, N = L ? 5 : 8 + Math.floor(R() * 2), c = K.pick(['#7d6b52', '#6a6258', '#8e7a58']), paint = K.pick(['#3d5a6c', '#7a3e2e', '#4d5450']), P = [], k, sx;
    for (k = 0; k <= N; k++) { var a = PI + PI / 2 * k / N; P.push([H + H * Math.cos(a), H + H * Math.sin(a)]); } /* [distance from the wall, height] */
    quadOut(F, [-w / 2, -40, H], [w / 2, -40, H], [w / 2, 0, H], [-w / 2, 0, H], 'conc', { tint: paint }, [0, 0, 1]); /* skirt down to the floor at the front */
    for (k = 0; k < N; k++) quadOut(F, [-w / 2, P[k + 1][1], P[k + 1][0]], [w / 2, P[k + 1][1], P[k + 1][0]], [w / 2, P[k][1], P[k][0]], [-w / 2, P[k][1], P[k][0]], 'ply', { tint: c }, [0, 1, 1]); /* the curve */
    for (sx = -1; sx <= 1; sx += 2) for (k = 0; k < N; k += 2) { var k2 = Math.min(N, k + 2), yb = -40, q1 = [sx * w / 2, P[k][1], P[k][0]], q2 = [sx * w / 2, P[k2][1], P[k2][0]]; if (k2 === N) q2 = [sx * w / 2, -40, H]; quadOut(F, [sx * w / 2, yb, 0], q1, q2, q2, 'ply', { tint: paint }, [sx, 0, 0]); } /* painted sides */
    F.tube([-w / 2, H, 0], [w / 2, H, 0], 3, 'plate', { seg: 6, tint: '#a9afb0' }); /* steel coping */
  }

  /* ---- bank-to-ledge: a manual pad with two concrete ledges, steel edges and black wax on the edges */
  function pad(F) {
    var c = K.pick(CONC); F.box(0, -30, 0, 260, 40, 110, 'conc', { tint: c });
    [-30, 28].forEach(function (z) {
      F.box(0, 10, z, 220, 20, 20, 'conc', { tint: CHALK });
      F.tube([-110, 30.5, z + 10], [110, 30.5, z + 10], 1.6, 'plate', { seg: 6, tint: '#a5abad' });
      quadOut(F, [-90, 30.2, z + 6], [-50, 30.2, z + 6], [-50, 30.2, z + 9], [-90, 30.2, z + 9], 'flat', { tint: '#121212' }, [0, 1, 0]);
    });
  }

  /* ---- flat rail: a tube 200 long, 16 high, on three legs */
  function rail(F) {
    F.tube([-100, 16, 0], [100, 16, 0], 1.6, 'plate', { seg: 6, tint: '#a0a6a8' });
    [-100, 0, 100].forEach(function (x) { F.beam([x, -20, 0], [x, 16, 0], 4, 'rust', { tint: '#6b5244' }); });
  }

  /* ---- five concrete steps with a kinked handrail */
  function steps(F) {
    var c = K.pick(CONC), k, zr = 50;
    for (k = 0; k < 5; k++) F.box(-140 + 28 + 56 * k, -25, 0, 56, 14 * (k + 1) + 25, 110, 'conc', { tint: c });
    F.tube([-130, 48, zr], [-10, 80, zr], 1.5, 'plate', { seg: 6, tint: '#9da3a4' });
    F.tube([-10, 80, zr], [130, 96, zr], 1.5, 'plate', { seg: 6, tint: '#9da3a4' });
    [[-130, 14, 48], [-10, 42, 80], [130, 70, 96]].forEach(function (p) { F.beam([p[0], p[1], zr], [p[0], p[2], zr], 3.5, 'plate', { tint: '#8d9394' }); });
  }

  /* ---- fun box: flat top 200 x 120, sloped sides, painted plywood */
  function funbox(F) {
    var a = 100, b = 60, A = a + 40, B = b + 40, c = [0, 12, 0];
    var bot = [[-A, -30, -B], [A, -30, -B], [A, -30, B], [-A, -30, B]], top = [[-a, 24, -b], [a, 24, -b], [a, 24, b], [-a, 24, b]];
    faces(F, [[bot[0], bot[1], top[1], top[0]], [bot[1], bot[2], top[2], top[1]], [bot[2], bot[3], top[3], top[2]], [bot[3], bot[0], top[0], top[3]]], 'ply', { tint: '#56646b' }, c);
    faces(F, [top], 'ply', { tint: '#7b6d55' }, c);
  }

  /* ---- road barrier: concrete, 120 long, 32 high, wide foot and narrow top, sometimes graffiti */
  function barrier(F) {
    var o = { tint: K.pick(['#a29c91', '#8d897f', '#b5ad9b']) }, x0 = -60, x1 = 60, zf = function (y) { return 24 - (y + 20) * 15 / 52; };
    quadOut(F, [x0, -20, 24], [x1, -20, 24], [x1, 32, 9], [x0, 32, 9], 'conc', o, [0, 1, 1]);
    quadOut(F, [x0, -20, -24], [x1, -20, -24], [x1, 32, -9], [x0, 32, -9], 'conc', o, [0, 1, -1]);
    quadOut(F, [x0, 32, -9], [x1, 32, -9], [x1, 32, 9], [x0, 32, 9], 'conc', o, [0, 1, 0]);
    quadOut(F, [x1, -20, -24], [x1, -20, 24], [x1, 32, 9], [x1, 32, -9], 'conc', o, [1, 0, 0]);
    quadOut(F, [x0, -20, 24], [x0, -20, -24], [x0, 32, -9], [x0, 32, 9], 'conc', o, [-1, 0, 0]);
    if (R() < .35) quadOut(F, [-40, 2, zf(2) + 1.5], [40, 2, zf(2) + 1.5], [40, 26, zf(26) + 1.5], [-40, 26, zf(26) + 1.5], K.pick(ART), { cut: true }, [0, 1, 1]);
  }

  /* ---- stacked pallets, plywood */
  function pallets(F) {
    var c = K.pick(['#7a6548', '#67563c', '#8b7755']), n = 1 + Math.floor(R() * 3), k;
    for (k = 0; k < n; k++) F.box((R() - .5) * 8, k ? 18 + 18 * (k - 1) : -20, 0, 120, k ? 14 : 34, 100, 'ply', { tint: c }); /* bottom pallet sunk into the floor, the others stacked */
  }

  /* ---- oil barrels, rusted, one blue band */
  function barrels(F) {
    var n = 1 + Math.floor(R() * 2), k, x, z;
    for (k = 0; k < n; k++) { x = (k - (n - 1) / 2) * 70; z = (R() - .5) * 12; F.cyl(x, -20, z, 29, 29, 106, 'rust', { tint: '#5b4537', seg: 6, cap: 1 }); F.cyl(x, 56, z, 30, 30, 14, 'plate', { tint: '#3f5b6b', seg: 6 }); }
  }

  /* ---- old tyres: short dark tubes */
  function tyres(F) {
    var n = 1 + Math.floor(R() * 2), k, x, z = (R() - .5) * 10;
    for (k = 0; k < n; k++) { x = (k - (n - 1) / 2) * 64; F.tube([x, -20, z], [x, 22, z], 30, 'roof', { seg: 6, tint: '#24221f' }); }
  }

  /* ---- shopping cart on its side, thin steel beams */
  function cart(F) {
    var c = '#8a9397', y = 4;
    F.beam([-50, y, -30], [50, y, -30], 3, 'plate', { tint: c }); F.beam([-50, y, 30], [50, y, 30], 3, 'plate', { tint: c });
    F.beam([-50, y, -30], [-50, y, 30], 3, 'plate', { tint: c }); F.beam([50, y, -30], [50, y, 30], 3, 'plate', { tint: c });
    F.beam([50, y, 0], [88, y + 4, 0], 3, 'plate', { tint: c });
  }

  /* ---- traffic cone tipped over, faded orange */
  function cone(F) { F.tube([0, 8, 0], [50, 8, 0], 14, 'flat', { seg: 6, r1: 3, tint: '#c46f2c' }); }

  var BUILD = { pad: pad, rail: rail, steps: steps, box: funbox, barrier: barrier, pallets: pallets, barrels: barrels, tyres: tyres, cart: cart, cone: cone };
  /* ---- one do-it-yourself spot: quarter pipe at the wall foot at one end, obstacles in a line on the track side, clutter pushed to the wall */
  function spot(i0, side) {
    var len = 1200 + R() * 600, half = len / 2, qp = R() < .7, w = 380 + R() * 240, n = L ? 3 + Math.floor(R() * 2) : 4 + Math.floor(R() * 4);
    var xmin = -half + 120, xmax = half - (qp ? w + 60 : 60), xo = xmin, xc = xmin, cnt = 0, tries, t, lane, l, x, F;
    if (qp) quarterPipe(i0 + (half - w / 2 - 20) / IDX, side, w);
    for (tries = 0; cnt < n && tries < 40; tries++) {
      t = R() < .6 ? K.pick(OBST) : K.pick(CLUT); lane = OBST.indexOf(t) >= 0 ? 0 : 1; l = LEN[t];
      if (lane === 0) { if (xo + l > xmax) continue; x = xo + l / 2; xo += l + 30 + R() * 90; }
      else { if (xc + l > xmax) continue; x = xc + l / 2; xc += l + 30 + R() * 90; }
      F = K.spot(i0 + x / IDX, side, lane === 0 ? 2600 : 2690); if (!F) continue; cnt++; BUILD[t](F);
    }
  }

  [-1, 1].forEach(function (side) {
    var i, n = river.n;
    /* ladders about every 6000 units */
    for (i = -30 + R() * 35; i < n + 30; i += 35.3 * (.7 + R() * .6)) ladder(i, side, D0 + 100 + R() * 400);
    /* skate spots about every 5000 units */
    for (i = -20 + R() * 29; i < n + 30; i += 29.4 * (.7 + R() * .6)) { if (L && R() < .5) continue; spot(i, side); }
  });
});
