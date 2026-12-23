/* NOCTURNE VOID - CS:GO-style surf map (Tier 4, staged-linear, neon). Load BEFORE game.js.
   Free-floating double-sided wedges (prisms) over a black void: steep faces, blind drops, a 180 deg hairpin,
   a ladder of sideways transfers, a long launch, triple needles and a fall line.
   How it is laid out, so that it stays playable:
   - The main line changes sides from prism to prism: the right face of a prism on the left, then the left face of one on the right.
     That face is always added first: the test riders of tools/test/ride.py follow the face that comes first.
   - The track drops inside the gap between two prisms, so the next one begins lower than the last one ends.
     Never let a prism begin inside the riding line: riders who are low then hit its front or pass under it.
   - After a big drop comes a wide prism, long enough to land on even at 3500 speed.
   - A checkpoint puts the rider on the main face with enough speed for the next gap. */
(function () {
  'use strict';
  var DS = 170, N = 760, FIN = N - 10, DEG = Math.PI / 180;
  var W = 650, ANG = 58;

  // ---- track line: [from, to, fall per place, turn over the whole stretch in degrees] ----
  var SEGS = [
    [0, 50, 30, 0], [50, 56, 100, 0], [56, 104, 30, 0], [104, 111, 95, 0],        // S1 Cut
    [111, 120, 22, 0], [120, 222, 22, 180], [222, 232, 22, 0], [232, 238, 85, 0], // S2 Hairpin
    [238, 262, 30, 0], [262, 264, 135, 0], [264, 286, 30, 0], [286, 288, 135, 0], // S3 Ladder
    [288, 310, 30, 0], [310, 312, 135, 0], [312, 334, 30, 0], [334, 336, 135, 0],
    [336, 358, 30, 0], [358, 365, 85, 0],
    [365, 412, 44, 0], [412, 420, 82, 0], [420, 458, 30, 0], [458, 463, 90, 0],   // S4 Launch
    [463, 488, 30, 0], [488, 490, 95, 0], [490, 530, 30, 0], [530, 535, 120, 0],  // S5 Needles
    [535, 561, 30, 0], [561, 568, 100, 0],
    [568, 614, 48, 0], [614, 622, 88, 0], [622, 632, 34, 0], [632, 702, 34, -60], // S6 Fall Line
    [702, FIN, 34, 0]
  ];
  var DY = [], RATE = [];
  for (var i = 0; i < N; i++) { DY.push(0); RATE.push(0); }
  SEGS.forEach(function (s) {
    var j, u, sum = 0;
    for (j = s[0]; j < s[1]; j++) {
      DY[j] = s[2];
      if (s[3]) { u = (j - s[0] + 0.5) / (s[1] - s[0]); u = Math.min(1, u / 0.25, (1 - u) / 0.25); RATE[j] = u * u * (3 - 2 * u); sum += RATE[j]; } // an even bend with soft ends
    }
    if (s[3]) for (j = s[0]; j < s[1]; j++) RATE[j] *= s[3] * DEG / sum; // the total turn is exact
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

  // ---- prisms: [from, to, side, edge, y, width of a face, angle, colour] ----
  // side 1: the prism stands on the right and its left face is the main one. -1: the other way round.
  // edge: from the middle of the track to the lower edge of the main face. Below 0: the face begins beyond the middle.
  // Keep the edge under 700, or the test riders no longer see the prism.
  var P = [
    [0, 50, -1, 0, 0, W, ANG, 0],                                                 // S1
    [56, 104, 1, -60, -60, 780, 58, 0],
    [111, 232, -1, -160, -60, 960, 54, 1],                                        // S2
    [238, 262, -1, 0, 0, 760, 56, 2],                                            // S3
    [264, 286, 1, 0, 0, 760, 56, 2],
    [288, 310, -1, 0, 0, 760, 56, 2],
    [312, 334, 1, 0, 0, 760, 56, 2],
    [336, 358, -1, 0, 0, 760, 56, 2],
    [365, 412, 1, 0, 0, 700, 58, 3],                                              // S4
    [420, 458, 1, -654.5, -480, 1040, 51, 3],                                     // the landing: one wide prism in the middle
    [463, 488, -1, -60, -60, 700, 58, 4],                                         // S5
    [490, 530, 1, -100, -150, 560, 62, 4],                                        // the three needles, the middle one first
    [490, 530, -1, 440, -150, 560, 62, 4],
    [490, 530, 1, 640, -150, 560, 62, 4],
    [535, 561, 1, -200, -250, W, 60, 4],
    [568, 614, 1, 0, 0, 700, 58, 5],                                              // S6
    [622, FIN, 1, -340, -436, 1200, 52, 5]
  ];
  // checkpoints: [place, prism, speed]
  var CP = [[113, 2, 1500], [240, 3, 1800], [367, 8, 1500], [465, 10, 1700], [570, 15, 1000]];

  function faces(p) { // the main face first
    var c = p[5] * Math.cos(p[6] * DEG), q = p[2];
    return [[q, q * p[3]], [-q, q * (p[3] + 2 * c)]].map(function (f) { return { s: f[0], o: { lat: f[1], y: p[4], w: p[5], ang: p[6], g: 0 } }; });
  }
  function onMain(k, v) { var f = faces(P[k])[0]; f.o.t = 0.5; f.o.v = v; return f; }
  function build(api) {
    P.forEach(function (p) { faces(p).forEach(function (f) { api.addRamp(p[7], f.s, p[0], Math.min(p[1], api.FINISH0), f.o); }); });
    CP.forEach(function (c) { var f = onMain(c[1], c[2]); api.checkpoints.push({ i: c[0], s: f.s, o: f.o }); });
  }
  function sideAt(i) {
    for (var j = 0; j < P.length; j++) if (i >= P[j][0] && i < P[j][1]) return P[j][2];
    return 0;
  }

  var stage6 = onMain(CP[4][1], CP[4][2]);
  var start = onMain(0, 500); start.i = 3; // halfway up the first ramp: from lower down people slid off again and again
  window.SkyMaps = window.SkyMaps || [];
  window.SkyMaps.push({
    id: 'surf_nocturne', ownLook: true, name: 'SURF: NOCTURNE VOID', diff: 'Expert',
    N: N, W: W, G: 0, ang: ANG, L: 16, seed: 413, hemi: 0.5, sun: 0.8, killDepth: 1400,
    pal: [0x00f0ff, 0xff2bd6, 0xb6ff00, 0xff8a00, 0x7a5cff, 0xff2b4a],
    sky: { top: [0.01, 0, 0.06], mid: [0.18, 0.02, 0.30], bot: [0, 0, 0.02] },
    makePath: makePath, build: build,
    start: start, rings: [],
    boosts: [{ i0: 404, i1: 412, half: 1300, add: [2600, 0], max: 1800 }],
    tele: [{ i: 558, to: { i: CP[4][0], s: stage6.s, o: stage6.o, v: CP[4][2] }, name: 'STAGE 6 · FALL LINE' }], sideAt: sideAt
  });
})();
