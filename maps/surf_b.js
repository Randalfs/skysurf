/* CINDER RELAY - CS:GO-style linear surf map (Tier 2-3). Load BEFORE game.js.
   How it is laid out, so that it stays playable:
   - Ridges in the middle and pairs of ramps left and right take turns. There is a way on for both sides, and it can be seen in time.
   - The track drops a little just before every new ramp, so it begins lower than the last one ends.
     Never let a ramp begin inside another one: riders who are low then pass under it.
   - After a big drop comes a wide, long ridge, because people land there with a lot of falling speed.
   - Thin relay gates on the side ramps help riders who have become slow. Above 1500 speed they do nothing.
   - A checkpoint puts the rider on the left face of a ridge, with enough speed for the next gap.
   The left ramp is always added first: the test riders of tools/test/ride.py follow the ramp that comes first. */
(function () {
  'use strict';
  var N = 700, FIN = N - 10, DS = 170, DEG = Math.PI / 180;
  var W = 760, ANG = 54;

  // ---- track line: how far it falls and how much it turns, per place ----
  var DY = [], RATE = [], i;
  for (i = 0; i < N; i++) { DY.push(32); RATE.push(0); }
  function slope(a, b, v) { for (var j = a; j < b; j++) DY[j] = v; }
  function down(i, extra) { for (var j = i - 4; j < i; j++) DY[j] += extra / 4; } // this much lower just before the ramp that begins at i
  function turn(a, b, deg) { // turns gently in, stays even, turns gently out
    var sum = 0, w = [], u, j;
    for (j = a; j < b; j++) { u = (j - a + 0.5) / (b - a); u = Math.min(1, u / 0.3, (1 - u) / 0.3); u = u * u * (3 - 2 * u); w.push(u); sum += u; }
    for (j = a; j < b; j++) RATE[j] += deg * DEG * w[j - a] / sum;
  }
  slope(0, 60, 34);
  slope(60, 67, 100);                                                               // void drop 1
  down(102, 100); down(128, 140); down(156, 140); down(184, 140);
  slope(200, 209, 100);                                                             // big drop
  slope(209, 316, 30); down(251, 140); turn(255, 311, -36);                         // twin rails
  slope(316, 440, 29); down(317, 180);                                              // weave
  down(341, 150); down(365, 150); down(389, 150); down(413, 150);
  slope(440, 449, 95);                                                              // void drop 3
  slope(449, 580, 32); turn(457, 574, 100);                                         // cinder bend
  slope(580, 588, 90);                                                              // final launch drop
  slope(588, FIN, 30);
  slope(FIN, N, 0);

  function makePath(api) {
    var pts = [], th = 0, x = 0, y = 0, z = 0;
    for (var i = 0; i <= api.N; i++) {
      pts.push({ p: [x, y, z], th: th, f: [Math.sin(th), 0, -Math.cos(th)], r: [Math.cos(th), 0, Math.sin(th)] });
      if (i < api.N) { var k = RATE[i] || 0, tm = th + k / 2; x += Math.sin(tm) * DS; z -= Math.cos(tm) * DS; th += k; y -= DY[i] || 0; }
    }
    return pts;
  }

  // ---- ramps: [from, to, inner, y, width, angle] ----
  // inner null: a ridge in the middle of the track. A number: two ridges, their inner lower edges this far left and right of the middle.
  // Keep inner and half a ridge's width under 700, or the test riders no longer see the ramp.
  var P = [
    [0, 60, null, -222, W, ANG],
    [67, 102, null, -370, 1090, 51],
    [102, 132, 560, -300, 760, 54],
    [128, 160, null, -290, 800, 54],
    [156, 188, 490, -290, 760, 54],
    [184, 200, null, -280, 800, 54],
    [209, 251, null, -360, 1090, 51],
    [251, 317, 685, -330, 820, 52],
    [317, 345, null, -310, 860, 53],
    [341, 369, 490, -310, 820, 53],
    [365, 393, null, -300, 800, 54],
    [389, 417, 490, -300, 820, 53],
    [413, 440, null, -290, 800, 54],
    [449, 580, null, -340, 980, 52],
    [588, FIN, null, -360, 1080, 50]
  ];
  // checkpoints: [place, ramp, speed]
  var CP = [[74, 1, 1600], [216, 6, 1600], [319, 8, 2000], [453, 13, 1800]];
  // big gates: [from, to, only below this speed]
  var BOOSTS = [[54, 60, 1700], [193, 200, 1900], [433, 440, 1700], [572, 580, 1800]].map(function (b) { return { i0: b[0], i1: b[1], lat: 0, half: 1400, add: [2800, 0], max: b[2] }; });
  // relay gates on the inner faces of the side ramps: [place, middle of that face]. Only one place long and as narrow as the face, so that they hide nothing.
  // _t is where game.js notes when it last said BOOST! - Infinity keeps it quiet, because fast riders get nothing from these.
  [[114, 785], [168, 715], [352, 735], [400, 735]].forEach(function (r) {
    [-1, 1].forEach(function (q) { BOOSTS.push({ i0: r[0], i1: r[0] + 1, lat: q * r[1], half: 290, add: [8400, 0], max: 1500, _t: Infinity }); });
  });

  function half(p) { return p[4] * Math.cos(p[5] * DEG); }
  function shape(p, lat) { return { lat: lat, y: p[3], w: p[4], ang: p[5], g: 0 }; }
  function leftFace(p) { return { s: 1, o: shape(p, -half(p)) }; } // of a ridge in the middle
  function build(api) {
    P.forEach(function (p, k) {
      var c = half(p);
      if (p[2] === null) { api.addRamp(k, 1, p[0], p[1], shape(p, -c)); api.addRamp(k, -1, p[0], p[1], shape(p, c)); }
      else [-1, 1].forEach(function (q) { api.addRamp(k, q, p[0], p[1], shape(p, q * p[2])); api.addRamp(k, -q, p[0], p[1], shape(p, q * (p[2] + 2 * c))); });
    });
    CP.forEach(function (c) { var f = leftFace(P[c[1]]); f.o.t = 0.55; f.o.v = c[2]; api.checkpoints.push({ i: c[0], s: f.s, o: f.o }); });
  }

  var start = leftFace(P[0]); start.i = 6; start.o.t = 0.6;
  window.SkyMaps = window.SkyMaps || [];
  window.SkyMaps.push({
    id: 'surf_cinder', ownLook: true, name: 'SURF: CINDER RELAY', diff: 'Medium',
    N: N, W: W, G: 0, ang: ANG, L: 14, seed: 4242, hemi: 0.9, sun: 1.8, killDepth: 1600,
    pal: [0xd98c4a, 0xc2553a, 0xe8c27a, 0x8a4b6b, 0xf26b38],
    sky: { top: [0.10, 0.08, 0.26], mid: [1.0, 0.52, 0.26], bot: [0.34, 0.12, 0.18] },
    makePath: makePath, build: build, start: start, rings: [],
    boosts: BOOSTS,
    sideAt: function () { return -1; }
  });
})();
