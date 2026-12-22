/* NOCTURNE VOID - CS:GO-style surf map (Tier 4, staged-linear, neon). Load BEFORE game.js.
   Free-floating double-sided wedges (prisms) over a black void: steep narrow faces, blind drops,
   a 180 deg hairpin, a ladder of lateral transfers, a long launch gap, triple needles and a fall line.
   Works on the CURRENT engine: no teleports/boosters needed. Stage starts use "canonical" prisms
   (global W/ang, spine at X = +-W*cos(ang), H = W*sin(ang)) so the stock spawnAt() lands you on the face. */
(function () {
  'use strict';
  var DS = 170, N = 760, FIN = N - 10, DEG = Math.PI / 180;
  var W = 650, ANG = 58, CC = W * Math.cos(ANG * DEG), SS = W * Math.sin(ANG * DEG);

  // path: [i0, i1, dy per idx, total turn deg over the range]
  var SEGS = [
    [0, 50, 30, 0], [50, 56, 120, 0], [56, 104, 30, 0], [104, 112, 100, 0],          // S1 Cut
    [112, 128, 28, 0], [128, 218, 28, 180], [218, 232, 28, 0], [232, 240, 110, 0],   // S2 Hairpin
    [240, 256, 30, 0], [256, 259, 85, 0], [259, 275, 30, 0], [275, 278, 85, 0],      // S3 Ladder
    [278, 294, 30, 0], [294, 297, 85, 0], [297, 313, 30, 0], [313, 316, 85, 0],
    [316, 332, 30, 0], [332, 342, 100, 0],
    [342, 392, 44, 0], [392, 400, 90, 0], [400, 440, 30, 0], [440, 448, 100, 0],     // S4 Launch
    [448, 470, 30, 0], [470, 474, 80, 0], [474, 520, 30, 0], [520, 525, 120, 0],     // S5 Needles
    [525, 552, 30, 0], [552, 560, 100, 0],
    [560, 612, 48, 0], [612, 622, 140, 0], [622, 630, 34, 0], [630, 700, 34, -60],   // S6 Fall Line
    [700, FIN, 34, 0]
  ];
  var DY = [], RATE = [];
  for (var i = 0; i < N; i++) { DY.push(0); RATE.push(0); }
  SEGS.forEach(function (s) {
    for (var j = s[0]; j < s[1]; j++) {
      DY[j] = s[2];
      if (s[3]) { var u = (j - s[0] + 0.5) / (s[1] - s[0]); RATE[j] = s[3] * DEG / (s[1] - s[0]) * 2 * Math.sin(Math.PI * u) * (Math.PI / 4); }
    }
  });
  // sin window integrates to 2/pi * len; scale so the total turn is exact
  SEGS.forEach(function (s) {
    if (!s[3]) return; var t = 0, j; for (j = s[0]; j < s[1]; j++) t += RATE[j];
    for (j = s[0]; j < s[1]; j++) RATE[j] *= (s[3] * DEG) / t;
  });

  function makePath(api) {
    var n = api.N, fin = api.FINISH0, pts = [], th = 0, x = 0, y = 0, z = 0;
    for (var i = 0; i <= n; i++) {
      pts.push({ p: [x, y, z], th: th, f: [Math.sin(th), 0, -Math.cos(th)], r: [Math.cos(th), 0, Math.sin(th)] });
      if (i < n) {
        var k = i < fin ? RATE[i] : 0, tm = th + k / 2;
        x += Math.sin(tm) * DS; z -= Math.cos(tm) * DS; th += k;
        if (i < fin) y -= DY[i];
      }
    }
    return pts;
  }

  // prisms: [i0, i1, X spine lat, w, ang, palette k]; spine height H = w*sin(ang) (bottom edge at path level)
  var P = [
    [0, 50, -CC, W, ANG, 0], [56, 104, 400, 650, 60, 0],                                   // S1
    [112, 232, -CC, W, ANG, 1],                                                            // S2
    [240, 256, -CC, W, ANG, 2], [259, 275, 650, 600, 62, 2], [278, 294, -650, 600, 62, 2],  // S3
    [297, 313, 650, 600, 62, 2], [316, 332, -650, 600, 62, 2],
    [342, 392, CC, W, ANG, 3], [400, 440, 0, 900, 52, 3],                                  // S4
    [448, 470, -CC, W, ANG, 4], [474, 520, -800, 500, 64, 4], [474, 520, 0, 500, 64, 4],    // S5
    [474, 520, 800, 500, 64, 4], [525, 552, 0, 650, 60, 4],
    [560, 612, CC, W, ANG, 5], [622, FIN, 0, 750, 56, 5]                                   // S6
  ];
  var CPS = [[114, -1], [242, -1], [344, 1], [450, -1], [562, 1]];

  function prism(api, k, i0, i1, X, w, a) {
    var c = w * Math.cos(a * DEG), s = w * Math.sin(a * DEG), H = s;
    api.addRamp(k, 1, i0, i1, { lat: X - c, y: H - s, w: w, ang: a, g: 0 });
    api.addRamp(k, -1, i0, i1, { lat: X + c, y: H - s, w: w, ang: a, g: 0 });
  }
  function build(api) {
    P.forEach(function (p) { prism(api, p[5], p[0], Math.min(p[1], api.FINISH0), p[2], p[3], p[4]); });
    CPS.forEach(function (c) { api.checkpoints.push({ i: c[0], s: c[1] }); });
  }
  function sideAt(i) {
    for (var j = 0; j < P.length; j++) if (i >= P[j][0] && i < P[j][1]) return P[j][2] > 1 ? 1 : P[j][2] < -1 ? -1 : 0;
    return 0;
  }

  window.SkyMaps = window.SkyMaps || [];
  window.SkyMaps.push({
    id: 'surf_nocturne', ownLook: true, name: 'SURF: NOCTURNE VOID', diff: 'Expert',
    N: N, W: W, G: 0, ang: ANG, L: 16, seed: 413, hemi: 0.5, sun: 0.8, killDepth: 1400,
    pal: [0x00f0ff, 0xff2bd6, 0xb6ff00, 0xff8a00, 0x7a5cff, 0xff2b4a],
    sky: { top: [0.01, 0, 0.06], mid: [0.18, 0.02, 0.30], bot: [0, 0, 0.02] },
    makePath: makePath, build: build,
    start: { i: 3, s: -1 }, rings: [],
    boosts: [{ i0: 384, i1: 392, half: 1300, add: [2600, 0], max: 1800 }],
    tele: [{ i: 549, to: { i: 562, s: 1 }, name: 'STAGE 6 · FALL LINE' }], sideAt: sideAt
  });
})();
