/* SURF: SALT GARDEN - CS:GO-style surf map for skysurf. Load BEFORE game.js.
   Free-floating double-sided wedges (prisms) over a void: ride the inner face, transfer across the gap
   to the next wedge, drop onto lower wedges. Slide off the bottom edge and you fall into the void.
   Every checkpoint sits halfway up the inner face of a "left" prism and gives back 1200 speed: with less,
   people fell again at the same side step. */
(function () {
  'use strict';
  var N = 640, FIN = N - 10, W = 800, ANG = 50, DEG = Math.PI / 180;

  // ---- path: per-index descent (dy) and turn rate ----
  var DY = [], RT = [];
  for (var i = 0; i < N; i++) { DY.push(32); RT.push(0); }
  function setDy(a, b, v) { for (var j = a; j < b; j++) DY[j] = v; }
  function turn(a, b, deg) { var n = b - a; for (var j = a; j < b; j++) RT[j] += deg * DEG / n; }
  // drops (voids between wedges)
  setDy(62, 67, 100);    // S1: 500u drop
  setDy(100, 104, 52);   // S2: a little lower just before each side step, so that nobody lands on the bottom edge
  setDy(140, 144, 52);
  setDy(190, 196, 110);  // S3 entry: 660u drop
  setDy(300, 305, 90);   // S4 entry
  setDy(335, 341, 120);  // S4 first real drop (720u)
  setDy(371, 376, 110);
  setDy(406, 411, 110);
  setDy(520, 527, 130);  // S5: 910u drop to the landing wedge
  setDy(598, N, 0);      // flat run-out into the finish
  setDy(527, 598, 36);
  // curves (wall on the outside: left-side wedges turn right, +rate)
  turn(212, 292, 75);    // S3 long bend
  turn(425, 465, 25);    // S5 S-curve
  turn(470, 510, -25);
  function smooth(a, R) { return a.map(function (_, k) { var t = 0, w = 0; for (var b = k - R; b <= k + R; b++) { t += a[Math.max(0, Math.min(a.length - 1, b))]; w++; } return t / w; }); }
  var KAP = smooth(smooth(RT, 6), 6);

  function makePath(api) {
    var n = api.N, pts = [], th = 0, x = 0, y = 0, z = 0;
    for (var k = 0; k <= n; k++) {
      pts.push({ p: [x, y, z], th: th, f: [Math.sin(th), 0, -Math.cos(th)], r: [Math.cos(th), 0, Math.sin(th)] });
      if (k < n) {
        var kk = k < FIN - 6 ? KAP[k] : 0, tm = th + kk / 2;
        x += Math.sin(tm) * api.DS; z -= Math.cos(tm) * api.DS; th += kk;
        y -= DY[k];
      }
    }
    return pts;
  }

  // ---- wedges: [i0, i1, side, stageColour, opts] ----
  // side -1 = wedge left of the path, inner face rises from the path line toward -lat (default spawn face)
  // side +1 = wedge right of the path, inner face base at lat +gap, optionally lower (y)
  var P = [
    // S1 "First Face"
    [0, 62, -1, 0, {}],
    [67, 110, -1, 0, {}],
    // S2 "Side Step": transfer right, then back left
    [104, 150, 1, 1, { gap: 40, y: -60 }],
    [144, 190, -1, 1, {}],
    // S3 "Long Bend"
    [196, 300, -1, 2, {}],
    // S4 "Step Down": alternating short wedges, each lower
    [305, 335, 1, 3, { gap: 100, ang: 52 }],
    [341, 371, -1, 3, {}],
    [376, 406, 1, 3, { gap: 100, ang: 52 }],
    // S5 "Glide Home"
    [411, 520, -1, 4, {}],
    [527, 630, -1, 4, { w: 950, ang: 48 }]
  ];
  var CP = [{ i: 69, s: -1 }, { i: 146, s: -1 }, { i: 198, s: -1 }, { i: 343, s: -1 }, { i: 413, s: -1 }];

  function build(api) {
    for (var n = 0; n < P.length; n++) {
      var e = P[n], o = e[4], sg = e[2], w = o.w || W, a = o.ang || ANG, c = w * Math.cos(a * DEG);
      var b = sg > 0 ? (o.gap || 0) : 0, y = o.y || 0;
      api.addRamp(e[3], sg, e[0], e[1], { lat: b, y: y, w: w, ang: a, g: 0 });              // inner (surf) face
      api.addRamp(e[3], -sg, e[0], e[1], { lat: b + sg * 2 * c, y: y, w: w, ang: a, g: 0 }); // back face -> spine
    }
    for (var k = 0; k < CP.length; k++) api.checkpoints.push({ i: CP[k].i, s: CP[k].s, o: { lat: 0, y: 0, w: W, ang: ANG, g: 0, t: 0.5, v: 1200 } });
  }
  function sideAt(i) { for (var n = P.length - 1; n >= 0; n--) if (i >= P[n][0] && i < P[n][1]) return P[n][2]; return -1; }

  (window.SkyMaps = window.SkyMaps || []).push({
    id: 'surf_saltgarden', ownLook: true, name: 'SURF: SALT GARDEN', diff: 'Beginner', N: N, W: W, G: 0, ang: ANG, L: 14,
    pal: [0x3ec1ff, 0xff8a5c, 0x7be495, 0xffd23f, 0xb48cff],
    sky: { top: [.12, .36, .86], mid: [.55, .75, .98], bot: [.85, .80, .78] }, hemi: 1.1, sun: 2.2,
    makePath: makePath, build: build, start: { i: 3, s: -1 }, rings: [], sideAt: sideAt
  });
})();
