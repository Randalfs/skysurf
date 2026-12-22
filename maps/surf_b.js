/* CINDER RELAY - CS:GO-style linear surf map (Tier 2-3). Load BEFORE game.js.
   Free-floating double-faced wedges (prisms) over a void, separated by drops and lateral transfers.
   Works with the current engine: every checkpoint/start sits on an X=0 prism whose face passes through
   the global spawnAt() point (lat ±W·cos(ang)·0.3, h W·sin(ang)·0.3), so respawns land on a ramp. */
(function () {
  'use strict';
  var N = 700, FIN = N - 10, DS = 170, DEG = Math.PI / 180;
  var W = 760, ANG = 54;
  // spawn point used by game.js spawnAt (G=0, t=.3)
  var SPL = W * Math.cos(ANG * DEG) * 0.3, SPH = W * Math.sin(ANG * DEG) * 0.3;
  function spineH(a) { return SPH + SPL * Math.tan(a * DEG) + 24; } // face passes just above the spawn point

  // ---- path: per-index drop (dy) and turn rate ----
  var DY = [], RATE = [];
  for (var i = 0; i < N; i++) { DY.push(34); RATE.push(0); }
  function setDy(a, b, v) { for (var j = a; j < b; j++) DY[j] = v; }
  function turn(a, b, totalDeg) { // smooth sin^2 rate window
    var sum = 0, w = [];
    for (var j = a; j < b; j++) { var s = Math.sin(Math.PI * (j - a + 0.5) / (b - a)); w.push(s * s); sum += s * s; }
    for (j = a; j < b; j++) RATE[j] += totalDeg * DEG * w[j - a] / sum;
  }
  setDy(60, 70, 110);    // void drop 1 (1100u)
  setDy(96, 100, 60); setDy(124, 130, 60); setDy(152, 158, 60); setDy(180, 186, 60); // drops across transfers
  setDy(200, 212, 120);  // big drop (1440u)
  turn(240, 292, -45);   // twin rails bend
  setDy(300, 316, 30); setDy(316, 420, 38); // weave: path itself steps down ~150u per wedge (keeps faces within kill depth)
  setDy(420, 430, 100);  // void drop 3
  setDy(430, 560, 40); turn(440, 550, 120); // cinder bend
  setDy(560, 568, 120);  // final launch drop
  setDy(568, FIN, 30);
  for (i = FIN; i < N; i++) { DY[i] = 0; RATE[i] = 0; }

  function makePath(api) {
    var pts = [], th = 0, x = 0, y = 0, z = 0;
    for (var i = 0; i <= api.N; i++) {
      pts.push({ p: [x, y, z], th: th, f: [Math.sin(th), 0, -Math.cos(th)], r: [Math.cos(th), 0, Math.sin(th)] });
      if (i < api.N) {
        var k = RATE[i] || 0, tm = th + k / 2;
        x += Math.sin(tm) * DS; z -= Math.cos(tm) * DS; th += k;
        y -= DY[i] || 0;
      }
    }
    return pts;
  }

  // prism: spine at lateral X, height H above path, two faces of slant w at angle a
  function prism(api, k, i0, i1, X, H, w, a) {
    var c = w * Math.cos(a * DEG), s = w * Math.sin(a * DEG);
    api.addRamp(k, 1, i0, i1, { lat: X - c, y: H - s, w: w, ang: a, g: 0 });
    api.addRamp(k, -1, i0, i1, { lat: X + c, y: H - s, w: w, ang: a, g: 0 });
  }

  // [i0, i1, X, Hoffset(null = spawn-safe), w, a]
  var P = [
    [0, 60, 0, null, 760, 54],          // R1 start ramp
    [70, 100, 0, null, 800, 54],        // landing after drop 1 (CP1)
    [96, 130, -600, 0, 760, 54],        // zig-zag transfers, 1200u lateral
    [124, 158, 600, 0, 760, 56],
    [152, 186, -600, 0, 760, 54],
    [180, 200, 600, 0, 760, 58],
    [212, 232, 0, null, 900, 52],       // big-drop landing (CP2)
    [228, 300, -700, 0, 700, 55],       // twin rails
    [228, 300, 700, 0, 700, 55],
    [300, 318, 0, null, 760, 54],       // weave entry (CP3)
    [316, 336, -500, 0, 700, 56],    // spire weave (step-down comes from path DY)
    [334, 354, 500, 0, 700, 56],
    [352, 372, -900, 0, 700, 58],
    [370, 390, 900, 0, 700, 58],
    [388, 408, -500, 0, 700, 56],
    [406, 420, 500, 0, 700, 56],
    [430, 560, 0, null, 800, 56],       // cinder bend (CP4)
    [568, FIN, 0, null, 1000, 50]       // wide landing to finish
  ];
  function hOf(p) {
    if (p[3] === null) return spineH(p[5]);
    return spineH(54) + p[3];
  }

  function build(api) {
    P.forEach(function (p, n) { prism(api, n, p[0], p[1], p[2], hOf(p), p[4], p[5]); });
    [74, 214, 302, 432].forEach(function (i) { api.checkpoints.push({ i: i, s: 1 }); });
  }

  function sideAt(i) {
    var best = null;
    for (var n = 0; n < P.length; n++) if (i >= P[n][0] && i < P[n][1]) best = P[n];
    return best ? (best[2] > 0 ? 1 : best[2] < 0 ? -1 : 0) : 0;
  }

  window.SkyMaps = window.SkyMaps || [];
  window.SkyMaps.push({
    id: 'surf_cinder', ownLook: true, name: 'SURF: CINDER RELAY', diff: 'Medium',
    N: N, W: W, G: 0, ang: ANG, L: 14, seed: 4242, hemi: 0.9, sun: 1.8, killDepth: 1600,
    pal: [0xd98c4a, 0xc2553a, 0xe8c27a, 0x8a4b6b, 0xf26b38],
    sky: { top: [0.10, 0.08, 0.26], mid: [1.0, 0.52, 0.26], bot: [0.34, 0.12, 0.18] },
    makePath: makePath, build: build,
    start: { i: 6, s: 1 }, rings: [],
    boosts: [{ i0: 54, i1: 61, half: 1400, add: [2800, 0], max: 1700 }, { i0: 194, i1: 201, half: 1400, add: [3000, 0], max: 1900 }, { i0: 552, i1: 560, half: 1400, add: [2800, 0], max: 1800 }], sideAt: sideAt
  });
})();
