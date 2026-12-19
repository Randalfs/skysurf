/* SKYFALL DROPS - custom SkySurf map. Load BEFORE game.js.
   Short and intense: steep drops, then air gaps of growing length (3,4,5,6,7 steps) onto wide landing ramps.
   Sections (path index):
   intro 0-30 | S1 steep 30-70, GAP1 70-73, land 73-100 | S2 steep 100-130, GAP2 130-134, land 134-165
   S3 steep 165-190, GAP3 190-195, land 195-225 | NEEDLE narrow channel 225-260, GAP4 260-266, land 266-300
   S5 steep 300-322, GAP5 322-329, land 329-360 | runout 360-380. Checkpoints on landings: 82, 150, 212, 280, 345 */
(function () {
  'use strict';
  var GAPS = [[70, 73], [130, 134], [190, 195], [260, 266], [322, 329]];
  var STEEP = [[30, 70], [100, 130], [165, 190], [300, 322]];
  var NEEDLE = [225, 260];
  function inR(i, r) { return i >= r[0] && i < r[1]; }
  function gapDist(i) { var d = 99; for (var k = 0; k < GAPS.length; k++) d = Math.min(d, i < GAPS[k][0] ? GAPS[k][0] - i : i >= GAPS[k][1] ? i - GAPS[k][1] : 0); return d; }
  function rate(i) { // gentle, smooth turning; dead straight around every gap
    var f = Math.min(1, Math.max(0, (gapDist(i) - 3) / 6)), st = Math.min(1, i / 20);
    return f * st * (.022 * Math.sin(i * .045) + .010 * Math.sin(i * .11 + 1));
  }
  function dyAt(i) {
    if (i >= 370) return 0;
    for (var k = 0; k < GAPS.length; k++) if (inR(i, GAPS[k])) return 120 + 10 * k; // fall through the gap
    for (var s = 0; s < STEEP.length; s++) if (inR(i, STEEP[s])) return 72;
    if (inR(i, NEEDLE)) return 46;
    return 38;
  }
  function makePath(api) {
    var N = api.N, DS = api.DS, x = 0, y = 0, z = 0, th = 0, out = [];
    for (var i = 0; i <= N; i++) {
      var f = [Math.sin(th), 0, -Math.cos(th)], r = [Math.cos(th), 0, Math.sin(th)];
      out.push({ p: [x, y, z], th: th, f: f, r: r });
      x += f[0] * api.DS; z += f[2] * api.DS; y -= dyAt(i); th += rate(i);
    }
    return out;
  }
  var CP = [{ i: 82, s: -1 }, { i: 150, s: 1 }, { i: 212, s: -1 }, { i: 280, s: 1 }, { i: 345, s: -1 }];
  var RINGS = [];
  for (var q = 8; q < 366; q += 8) { var skip = false; for (var g = 0; g < GAPS.length; g++) if (q >= GAPS[g][0] - 3 && q < GAPS[g][1]) skip = true; if (!skip) RINGS.push(q); }
  GAPS.forEach(function (g) { RINGS.push(g[0] - 2, g[0] + 1); RINGS.sort(function (a, b) { return a - b; }); });
  function sideAt() { return 0; }
  function build(api) {
    var k = 0;
    function both(a, b, len, o) { for (var i = a; i < b; i += len) { var e = Math.min(i + len, b); api.addRamp(k, -1, i, e, o); api.addRamp(k, 1, i, e, o); k++; } }
    var land = { w: 1800, ang: 50, g: 0 }, steep = { w: 1350, ang: 56, g: 0 }, needle = { w: 760, ang: 58, g: 0 };
    both(0, 30, 15);
    both(30, 70, 14, steep); both(73, 100, 9, land);
    both(100, 130, 14, steep); both(134, 165, 10, land);
    both(165, 190, 13, steep); both(195, 225, 10, land);
    both(225, 260, 12, needle); both(266, 300, 11, land);
    both(300, 322, 11, steep); both(329, 360, 11, land);
    both(360, 370, 10);
    CP.forEach(function (c) { api.checkpoints.push({ i: c.i, s: c.s }); });
  }
  (window.SkyMaps = window.SkyMaps || []).push({
    id: 'skyfall', name: 'SKYFALL DROPS', diff: 'Hard', N: 380, W: 1300, G: 0, ang: 50, L: 14, seed: 31, hemi: 1.0, sun: 2.0,
    pal: [0x4fc3ff, 0xffffff, 0xff7ad9, 0xffd54f, 0x7cffcb],
    sky: { top: [.05, .2, .55], mid: [.65, .82, 1], bot: [.9, .85, 1] },
    makePath: makePath, build: build, start: { i: 3, s: -1 }, rings: RINGS, sideAt: sideAt
  });
  if (typeof module !== 'undefined') module.exports = { CP: CP, rate: rate, dyAt: dyAt };
})();
