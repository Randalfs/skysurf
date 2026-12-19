/* FRACTURE - skysurf custom map. Load BEFORE game.js.
   A broken track: A pipe 0-60 | B steep narrow 60deg alternating 60-130 | C staggered offset pipe segments 130-200
   D wide shallow ramps 200-250 | E the SPLIT (two lanes side by side) 250-320 | F steep alternating, offset 320-380
   G long final drop 380-440 | finish 440-450. Curvature is smoothed; every gap is a short overlap-bridged hop. */
(function () {
  'use strict';
  var DS = 170, N = 450, FIN = N - 10, DEG = Math.PI / 180;
  // [steps, total turn deg (+ right), slope]
  var PLAN = [
    [30, 0, 0.14], [30, 40, 0.15],      // A
    [40, -70, 0.18], [30, 60, 0.18],    // B
    [40, -50, 0.16], [30, 50, 0.16],    // C
    [50, 70, 0.14],                     // D
    [70, -110, 0.16],                   // E
    [60, 80, 0.19],                     // F
    [60, -40, 0.30]                     // G drop
  ];
  var SEG = [], SL = [];
  PLAN.forEach(function (p) { for (var j = 0; j < p[0]; j++) { SEG.push(p[1] * DEG / p[0]); SL.push(p[2]); } });
  while (SEG.length < N) { SEG.push(0); SL.push(0.2); }
  function smooth(a, R) { return a.map(function (_, i) { var t = 0, w = 0; for (var b = i - R; b <= i + R; b++) { var k = Math.max(0, Math.min(a.length - 1, b)); t += a[k]; w++; } return t / w; }); }
  var KAP = smooth(smooth(SEG, 8), 8), SLO = smooth(SL, 6);

  function makePath(api) {
    var n = api.N, fin = api.FINISH0, pts = [], th = 0, x = 0, y = 0, z = 0;
    for (var i = 0; i <= n; i++) {
      pts.push({ p: [x, y, z], th: th, f: [Math.sin(th), 0, -Math.cos(th)], r: [Math.cos(th), 0, Math.sin(th)] });
      if (i < n) {
        var k = i < fin - 6 ? (KAP[i] || 0) : 0, tm = th + k / 2;
        x += Math.sin(tm) * DS; z -= Math.cos(tm) * DS; th += k;
        if (i < fin) y -= DS * (SLO[i] || 0.2);
      }
    }
    return pts;
  }

  // ramp list: { s: -1|1, a, b, o } (built in order; colour index = order)
  var R = [];
  function add(s, a, b, o) { R.push({ s: s, a: a, b: b, o: o }); }
  function both(a, b, len, o) { for (var i = a; i < b; i += len) { var e = Math.min(i + len, b); add(-1, i, e, o); add(1, i, e, o); } }
  var STEEP = { w: 1500, ang: 60, g: 0 };
  both(0, 60, 12);                                              // A
  for (var j = 0, i0 = 60; i0 < 130; j++, i0 += 12) add(j % 2 ? 1 : -1, i0, Math.min(i0 + 17, 132), STEEP); // B
  for (j = 0, i0 = 130; i0 < 200; j++, i0 += 10) {              // C staggered pipe: whole pipe shifts sideways each piece
    var off = (j % 2 ? 1 : -1) * 330, e = Math.min(i0 + 13, 202), o = { w: 1300, ang: 50, g: 0, lat: off };
    add(-1, i0, e, o); add(1, i0, e, o);
  }
  both(200, 250, 10, { w: 1900, ang: 47, g: 0 });                // D wide shallow (overlap to E start)
  for (i0 = 250; i0 < 320; i0 += 14) {                          // E split
    var e2 = Math.min(i0 + 14, 320);
    add(-1, i0, e2, { w: 1100, ang: 50, g: 0 });
    add(1, i0, e2, { w: 900, ang: 50, g: 0 });                 // inner right lane
    add(1, i0, e2, { w: 1300, ang: 58, g: 1000 });             // outer right lane, steeper
  }
  both(320, 326, 6);
  for (j = 0, i0 = 326; i0 < 380; j++, i0 += 12) {              // F steep alternating, staggered outward
    add(j % 2 ? 1 : -1, i0, Math.min(i0 + 16, 382), { w: 1500, ang: 60, g: 0, lat: (j % 2 ? 1 : -1) * 220 });
  }
  both(380, FIN, 12, { w: 1800, ang: 50, g: 0 });               // G drop

  function covers(r, i) { return i >= r.a && i < r.b; }
  function sideAt(i) {
    var l = false, rr = false;
    R.forEach(function (r) { if (covers(r, i)) { if (r.s < 0) l = true; else rr = true; } });
    return l && rr ? 0 : l ? -1 : rr ? 1 : 0;
  }
  var RINGS = []; for (var r = 12; r < FIN - 6; r += 8) RINGS.push(r);

  function build(api) {
    R.forEach(function (r, k) { api.addRamp(k, r.s, r.a, r.b, r.o); });
    // checkpoints on safe spots: need a ramp on that side covering i..i+4 without a lateral offset
    [72, 150, 225, 300, 372, 420].forEach(function (t) {
      for (var i = t; i < t + 14; i++) {
        var sd = sideAt(i);
        if (sideAt(i + 3) === sd && sideAt(i - 1) === sd || (sd === 0 && sideAt(i + 3) === 0)) { api.checkpoints.push({ i: i, s: sd || -1 }); return; }
      }
      api.checkpoints.push({ i: t, s: -1 });
    });
  }

  window.SkyMaps = window.SkyMaps || [];
  window.SkyMaps.push({
    id: 'fracture', name: 'FRACTURE', diff: 'Hard',
    N: N, W: 1300, G: 0, ang: 50, L: 12, seed: 61, hemi: 0.9, sun: 1.9,
    pal: [0xff4d4d, 0xffa62b, 0x2ee6c8, 0x4d7bff, 0xd95cff],
    sky: { top: [0.05, 0.08, 0.25], mid: [0.9, 0.45, 0.4], bot: [0.22, 0.1, 0.3] },
    makePath: makePath, build: build,
    start: { i: 3, s: -1 }, rings: RINGS, sideAt: sideAt
  });
})();
