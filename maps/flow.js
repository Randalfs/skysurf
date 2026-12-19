/* FLOW CIRCUIT - skysurf custom map. Load BEFORE game.js.
   Built for feel first: one seamless V-channel (both walls, no seams, no gaps) that winds through
   long, wide banked bends and fast drops. Curvature is capped and heavily smoothed so the walls carry
   you round every turn; guide rings every 8 steps show where the track goes. */
(function () {
  'use strict';
  var DS = 170, N = 440, FIN = N - 10, DEG = Math.PI / 180;
  // [steps, total turn deg (+ right), slope]
  var PLAN = [
    [20, 0, 0.14],     // start
    [40, 90, 0.15],    // wide right
    [20, 0, 0.24],     // drop
    [60, -180, 0.15],  // long left sweeper
    [20, 0, 0.24],     // drop
    [40, 120, 0.16],   // right
    [30, -60, 0.16],   // flick left
    [70, 200, 0.15],   // big right spiral
    [20, 0, 0.26],     // drop
    [40, -150, 0.16],  // left
    [40, 90, 0.17],    // right
    [30, 0, 0.2]       // home straight
  ];
  var SEG = [], SL = [];
  PLAN.forEach(function (p) { for (var j = 0; j < p[0]; j++) { SEG.push(p[1] * DEG / p[0]); SL.push(p[2]); } });
  function smooth(a, R) { return a.map(function (_, i) { var t = 0, w = 0; for (var b = i - R; b <= i + R; b++) { var k = Math.max(0, Math.min(a.length - 1, b)); t += a[k]; w++; } return t / w; }); }
  var KAP = smooth(smooth(SEG, 8), 8), SLO = smooth(SL, 10);

  function makePath(api) {
    var n = api.N, fin = api.FINISH0, pts = [], th = 0, x = 0, y = 0, z = 0;
    for (var i = 0; i <= n; i++) {
      pts.push({ p: [x, y, z], th: th, f: [Math.sin(th), 0, -Math.cos(th)], r: [Math.cos(th), 0, Math.sin(th)] });
      if (i < n) {
        var k = i < fin - 6 ? (KAP[i] || 0) : 0, tm = th + k / 2;
        x += Math.sin(tm) * DS; z -= Math.cos(tm) * DS; th += k;
        if (i < fin) y -= DS * (SLO[i] || 0.15);
      }
    }
    return pts;
  }

  var RINGS = [], CPS = [];
  for (var r = 12; r < FIN - 6; r += 8) RINGS.push(r);
  [70, 140, 210, 280, 350].forEach(function (i) { CPS.push([i, -1]); });

  function build(api) {
    var B = 15, k = 0;
    for (var i0 = 0; i0 < api.FINISH0; i0 += B, k++) {     // colour bands, but one continuous surface (same width/angle, shared edges)
      var i1 = Math.min(i0 + B, api.FINISH0);
      api.addRamp(k, -1, i0, i1); api.addRamp(k, 1, i0, i1);
    }
    CPS.forEach(function (c) { api.checkpoints.push({ i: c[0], s: c[1] }); });
  }

  window.SkyMaps = window.SkyMaps || [];
  window.SkyMaps.push({
    id: 'flow', name: 'FLOW CIRCUIT', diff: 'Medium',
    N: N, W: 1350, G: 0, ang: 48, L: 15, seed: 88, hemi: 1.05, sun: 2.3,
    pal: [0x36c9ff, 0xff4f9a, 0xffc93c, 0x7b5cff, 0x2ee6a6],
    sky: { top: [0.08, 0.22, 0.6], mid: [1, 0.7, 0.5], bot: [0.3, 0.16, 0.42] },
    makePath: makePath, build: build,
    start: { i: 3, s: -1 }, rings: RINGS, sideAt: function () { return 0; }
  });
})();
