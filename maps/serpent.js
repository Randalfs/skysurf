/* SERPENT DESCENT - custom SkySurf map. Load BEFORE game.js.
   A 0-26 launch pipe | B 26-252 progressive switchbacks (8 alternating outer-wall ramps, turns 60->110 deg, ramps narrow & steepen)
   C 252-382 camel humps (both walls, rising/falling path, amplitude grows) | D 382-480 tightening right spiral | E 480-510 run-out */
(function () {
  'use strict';
  var DS = 170, N = 520, FIN = N - 10, DEG = Math.PI / 180;
  var SB0 = 26, SB_LEN = [30, 34, 32, 30, 28, 26, 24, 22], SB_TURN = [60, 68, 76, 84, 92, 98, 104, 110];
  var HUMP0 = 252, HUMP1 = 382, SP0 = 382, SP1 = 480;
  var SB = [], b = SB0;
  for (var k = 0; k < SB_LEN.length; k++) { SB.push({ a: b, b: b + SB_LEN[k], t: SB_TURN[k] * (k % 2 ? -1 : 1) }); b += SB_LEN[k]; }
  // SB ends at 252
  var KAP = [];
  (function () {
    var raw = [], i, j;
    for (i = 0; i < N + 1; i++) raw.push(0);
    SB.forEach(function (s) { for (j = s.a; j < s.b; j++) raw[j] = s.t * DEG / (s.b - s.a); });
    for (i = HUMP0; i < HUMP1; i++) raw[i] = 0.012 * Math.sin((i - HUMP0) * 0.07) * Math.min(1, (i - HUMP0) / 10, (HUMP1 - i) / 10);
    for (i = SP0; i < SP1; i++) raw[i] = (0.034 + 0.022 * (i - SP0) / (SP1 - SP0)) * Math.min(1, (i - SP0) / 14);
    function sm(a, R) { return a.map(function (_, i) { var t = 0, w = 0; for (var q = i - R; q <= i + R; q++) { t += a[Math.max(0, Math.min(a.length - 1, q))]; w++; } return t / w; }); }
    KAP = sm(sm(raw, 5), 5);
  })();
  function win(i, a, bb, e) { return i < a || i > bb ? 0 : Math.min(1, (i - a) / e, (bb - i) / e); }
  function dyAt(i) {
    if (i >= FIN) return 0;
    var d = 34;
    if (i >= HUMP0 - 6 && i < HUMP1 + 6) d -= (46 + 30 * (i - HUMP0) / (HUMP1 - HUMP0)) * Math.sin((i - HUMP0) * 2 * Math.PI / 26) * win(i, HUMP0 - 6, HUMP1 + 6, 8);
    if (i >= SP0 + 6) d = 34 + 8 * Math.min(1, (i - SP0 - 6) / 10);
    if (i >= SP1 + 10) d = 38;
    return d;
  }
  function makePath() {
    var pts = [], th = 0, x = 0, y = 0, z = 0;
    for (var i = 0; i <= N; i++) {
      pts.push({ p: [x, y, z], th: th, f: [Math.sin(th), 0, -Math.cos(th)], r: [Math.cos(th), 0, Math.sin(th)] });
      if (i < N) {
        var kk = i < FIN - 6 ? KAP[i] : 0, tm = th + kk / 2;
        x += Math.sin(tm) * DS; z -= Math.cos(tm) * DS; th += kk; y -= dyAt(i);
      }
    }
    return pts;
  }
  // ramp piece table: side -1/1/0(both), range, options
  var PIECES = [];
  PIECES.push({ s: 0, a: 0, b: SB0 + 6, o: null });
  SB.forEach(function (s, k) {
    var f = k / (SB.length - 1);
    PIECES.push({ s: s.t > 0 ? -1 : 1, a: s.a - 4, b: Math.min(s.b + 4, HUMP0), o: { w: Math.round(1500 - 450 * f), ang: Math.round((50 + 6 * f) * 10) / 10, g: k > 4 ? 60 * (k - 4) : 0 } });
  });
  PIECES.push({ s: 0, a: HUMP0, b: HUMP1, o: { w: 1350, ang: 52, g: 0 } });
  PIECES.push({ s: -1, a: SP0, b: SP1 + 4, o: { w: 1500, ang: 50, g: 0 } });
  PIECES.push({ s: 1, a: SP0, b: SP1 + 4, o: { w: 900, ang: 55, g: 0 } });
  PIECES.push({ s: 0, a: SP1, b: FIN, o: { w: 1500, ang: 50, g: 0 } });
  function sideAt(i) {
    for (var q = 0; q < PIECES.length; q++) { var p = PIECES[q]; if (i >= p.a && i < p.b && p.s !== 0 && (q < 1 || PIECES[q].a <= i)) { if (i >= SB0 && i < HUMP0) { var kk = SB.findIndex(function (s) { return i < s.b; }); return kk < 0 ? 0 : (SB[kk].t > 0 ? -1 : 1); } if (i >= SP0 && i < SP1) return -1; } }
    return 0;
  }
  function build(api) {
    var k = 0;
    PIECES.forEach(function (p) {
      if (p.s === 0) { for (var i = p.a; i < p.b; i += 14) { var e = Math.min(i + 14, p.b); api.addRamp(k, -1, i, e, p.o || undefined); api.addRamp(k, 1, i, e, p.o || undefined); k++; } }
      else api.addRamp(k++, p.s, p.a, p.b, p.o);
    });
    // checkpoints on safe spots: switchback inflection points (both walls present), hump crests, spiral, run-out
    [{ i: 70, s: 1 }, { i: 140, s: 1 }, { i: 215, s: -1 }, { i: 290, s: -1 }, { i: 365, s: 1 }, { i: 430, s: -1 }, { i: 495, s: 1 }].forEach(function (c) { api.checkpoints.push(c); });
  }
  var RINGS = []; for (var r = 12; r < FIN - 6; r += 8) RINGS.push(r);
  window.SkyMaps = window.SkyMaps || [];
  window.SkyMaps.push({
    id: 'serpent', name: 'SERPENT DESCENT', diff: 'Hard',
    N: N, W: 1350, G: 0, ang: 50, L: 14, seed: 311, hemi: 0.95, sun: 1.9,
    pal: [0x2ee6a6, 0xffd23f, 0xff6b4a, 0x4aa3ff, 0xc65cff],
    sky: { top: [0.05, 0.16, 0.34], mid: [0.95, 0.62, 0.38], bot: [0.22, 0.1, 0.3] },
    makePath: makePath, build: build,
    start: { i: 3, s: -1 }, rings: RINGS, sideAt: sideAt
  });
  if (typeof module !== 'undefined') module.exports = { SB: SB, PIECES: PIECES, KAP: KAP, dyAt: dyAt, makePath: makePath, sideAt: sideAt };
})();
