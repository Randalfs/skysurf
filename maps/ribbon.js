/* RIBBON RUN - custom SkySurf map (Expert). Load BEFORE game.js.
   A 0-60 halfpipe warm-up | B 60-230 ribbon: banked ramps, side flips every 10 idx (constant transfers)
   C 244-404 double helix (right 230deg then left 230deg, side dominance rolls over) | D 420-540 slalom, gutter transfers
   E 556-690 boost-ring speed straight | finish 690-700. Every transfer overlaps >=5 idx so gaps are short. */
(function () {
  'use strict';
  var DS = 170, N = 700, FIN = N - 10, DEG = Math.PI / 180;
  function env(i, a, b, e) { if (i < a || i > b) return 0; return Math.min(1, (i - a) / e, (b - i) / e); }
  var KR = [], SL = [];
  for (var i = 0; i < N; i++) {
    var k = 0, s = 0.15;
    k += 0.030 * Math.sin(2 * Math.PI * (i - 60) / 70) * env(i, 60, 230, 12);          // ribbon S-curves
    k += 0.050 * env(i, 252, 322, 10) - 0.050 * env(i, 332, 402, 10);                   // double helix
    k += 0.042 * Math.sin(2 * Math.PI * (i - 420) / 56) * env(i, 420, 540, 12);         // slalom
    if (i >= 244 && i < 404) s = 0.17; else if (i >= 556) s = 0.20; else if (i >= 420 && i < 540) s = 0.16;
    KR.push(k); SL.push(s);
  }
  function smooth(a, R) { return a.map(function (_, i) { var t = 0, w = 0; for (var b = i - R; b <= i + R; b++) { t += a[Math.max(0, Math.min(a.length - 1, b))]; w++; } return t / w; }); }
  KR = smooth(smooth(KR, 6), 6); SL = smooth(SL, 8);

  function makePath(api) {
    var n = api.N, fin = api.FINISH0, pts = [], th = 0, x = 0, y = 0, z = 0;
    for (var i = 0; i <= n; i++) {
      pts.push({ p: [x, y, z], th: th, f: [Math.sin(th), 0, -Math.cos(th)], r: [Math.cos(th), 0, Math.sin(th)] });
      if (i < n) {
        var k = i < fin - 6 ? (KR[i] || 0) : 0, tm = th + k / 2;
        x += Math.sin(tm) * DS; z -= Math.cos(tm) * DS; th += k;
        if (i < fin) y -= DS * (SL[i] || 0.15);
      }
    }
    return pts;
  }

  // ---- piece list: {s (-1/+1, 0 = both walls), a, b (cover idx a..b), o (ramp opts), sec}
  var P = [];
  function both(a, b, len, o, sec) { for (var i = a; i < b; i += len) P.push({ s: 0, a: i, b: Math.min(i + len, b), o: o, sec: sec }); }
  function alt(a, b, len, ov, o, sec, first) { var s = first || -1; for (var i = a; i < b; i += len, s = -s) P.push({ s: s, a: i, b: Math.min(i + len + ov, b), i0: i, o: o, sec: sec }); }
  both(0, 60, 15, { w: 1300, ang: 50, g: 0 }, 'A');
  alt(60, 230, 10, 5, { w: 1150, ang: 55, g: 0 }, 'B', -1);
  both(230, 244, 14, { w: 1250, ang: 52, g: 0 }, 'T');
  (function () {   // helix: pieces of 10 per pair, dominance shifts L->R then R->L
    var HO = { w: 1100, ang: 52, g: 0 }, i0 = 244;
    for (var h = 0; h < 2; h++) for (var q = 0; q < 8; q++) {
      var first = Math.round(7 - 4 * q / 7), second = 10 - first;
      var lenL = h ? second : first, lenR = h ? first : second;
      P.push({ s: -1, a: i0, b: i0 + lenL + 5, i0: i0, o: HO, sec: 'C' }); i0 += lenL;
      P.push({ s: 1, a: i0, b: i0 + lenR + 5, i0: i0, o: HO, sec: 'C' }); i0 += lenR;
    }
    P[P.length - 1].b = Math.min(P[P.length - 1].b, 404);
  })();
  both(404, 420, 16, { w: 1250, ang: 52, g: 0 }, 'T');
  alt(420, 540, 14, 6, { w: 1200, ang: 54, g: 200 }, 'D', 1);
  both(540, 556, 16, { w: 1300, ang: 50, g: 0 }, 'T');
  both(556, FIN, 14, { w: 1400, ang: 50, g: 0 }, 'E');
  P.forEach(function (p) { if (p.b > FIN) p.b = FIN; if (p.i0 == null) p.i0 = p.a; });

  function sideAt(i) {
    for (var j = 0; j < P.length; j++) if (P[j].s && i >= P[j].i0 && i < P[j].i0 + (P[j].b - P[j].a) - (P[j].b - P[j].a > 0 ? 0 : 0) && i < P[j].i0 + 1e9) { var nxt = P[j + 1]; if (!nxt || i < nxt.i0) return P[j].s; }
    return 0;
  }
  var RINGS = []; for (var r = 562; r < FIN - 4; r += 4) RINGS.push(r);
  // checkpoints: target idx -> start of nearest piece, at its first 3rd (ramp definitely exists on that side)
  var TARGETS = [70, 150, 230, 320, 400, 480, 560, 630], CPS = [];
  TARGETS.forEach(function (t) {
    var best = null;
    P.forEach(function (p) { if (p.a + 2 <= t + 6 && p.a >= t - 10 && (!best || Math.abs(p.a - t) < Math.abs(best.a - t))) best = p; });
    if (!best) best = P.filter(function (p) { return p.a <= t; }).pop();
    CPS.push({ i: best.a + 3, s: best.s || -1 });
  });

  function build(api) {
    P.forEach(function (p, k) { api.addRamp(k, p.s || -1, p.a, p.b, p.o); if (!p.s) api.addRamp(k, 1, p.a, p.b, p.o); });
    CPS.forEach(function (c) { api.checkpoints.push({ i: c.i, s: c.s }); });
  }

  window.SkyMaps = window.SkyMaps || [];
  window.SkyMaps.push({
    id: 'ribbon', name: 'RIBBON RUN', diff: 'Expert',
    N: N, W: 1150, G: 0, ang: 54, L: 10, seed: 314, hemi: 0.9, sun: 2.0,
    pal: [0xff3d81, 0x35e0ff, 0xffd23f, 0x8a5cff, 0x3dffa0],
    sky: { top: [0.05, 0.08, 0.35], mid: [0.95, 0.45, 0.6], bot: [0.2, 0.1, 0.4] },
    makePath: makePath, build: build,
    start: { i: 3, s: -1 }, rings: RINGS, sideAt: sideAt
  });
  if (typeof module !== 'undefined') module.exports = { P: P, CPS: CPS, sideAt: sideAt };
})();
