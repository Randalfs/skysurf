/* TRIPLE GAUNTLET - custom SkySurf map. Load BEFORE game.js.
   Sections (path index): A halfpipe 0-96 | B tall narrow 62deg alt ramps 98-170 | C wide 46.5deg alt ramps (gutter) 184-258
   D1 pipe with voids 270-300, D2 lateral-gutter transfers 300-338 | E corkscrew spiral 348-426 (side dominance shifts)
   F big launch gap 452->458 onto wide landing ramps | G speed tunnel w/ boost rings 484-640 | finish 640-650 */
(function () {
  var SEC = { A: [0, 96], B: [98, 170], C: [184, 258], D1: [270, 300], D2: [300, 338], E: [348, 426], F0: [428, 452], GAP: [452, 458], F1: [458, 482], G: [482, 640] };
  var FLAT = [[0, 4]]; // no turning at start
  function sm(i, a, b, e) { e = e || 5; if (i < a || i > b) return 0; return Math.min(1, (i - a) / e, (b - i) / e); }
  function rate(i) {
    var r = 0;
    r += .020 * Math.sin((i - 4) * .09) * sm(i, 4, 96);
    r += -.026 * Math.sin((i - 98) * .10) * sm(i, 98, 172);
    r += .030 * Math.sin((i - 184) * .08 + 1) * sm(i, 172, 262);
    r += -.022 * Math.cos((i - 262) * .10) * sm(i, 262, 340);
    r += .046 * sm(i, 340, 428, 8);
    r += .020 * Math.sin((i - 484) * .07) * sm(i, 482, 640);
    return r;
  }
  function dyAt(i) {
    if (i >= 640) return 0;
    if (i >= 452 && i < 458) return 150;       // big gap drop (900 total)
    if ((i >= 278 && i < 280) || (i >= 288 && i < 290)) return 60; // small voids
    if (i >= 298 && i < 302) return 90;
    if (i >= 482) return 44;                   // tunnel: steeper
    return 34;
  }
  function makePath(api) {
    var N = api.N, DS = api.DS, x = 0, y = 0, z = 0, th = 0, out = [];
    for (var i = 0; i <= N; i++) {
      var f = [Math.sin(th), 0, -Math.cos(th)], r = [Math.cos(th), 0, Math.sin(th)];
      out.push({ p: [x, y, z], th: th, f: f, r: r });
      x += f[0] * DS; z += f[2] * DS; y -= dyAt(i); th += rate(i);
    }
    return out;
  }
  var CP = [{ i: 90, s: -1 }, { i: 178, s: 1 }, { i: 262, s: -1 }, { i: 346, s: 1 }, { i: 432, s: -1 }, { i: 500, s: 1 }];
  var RINGS = []; for (var q = 488; q < 640; q += 4) RINGS.push(q);
  function sideAt(i) {
    if (i < 98 || (i >= 172 && i < 184) || (i >= 258 && i < 270) || (i >= 428 && i < 640)) return 0;
    if (i >= 184 && i < 258) return Math.floor((i - 184) / 11) % 2 ? 1 : -1;
    if (i >= 270 && i < 300) return 0;
    var k;
    if (i < 172) { k = Math.floor((i - 98) / 12); return k % 2 ? 1 : -1; }
    if (i >= 300 && i < 340) { k = Math.floor((i - 300) / 10); return k % 2 ? 1 : -1; }
    if (i >= 348 && i < 428) { var p = SPIRAL(); for (var j = 0; j < p.length; j++) if (i >= p[j].i0 && i < p[j].i0 + p[j].len) return p[j].s; }
    return 0;
  }
  function SPIRAL() { // alternating pieces; left dominant -> balanced -> right dominant
    var lens = [[-1, 12], [1, 6], [-1, 10], [1, 6], [-1, 8], [1, 8], [-1, 6], [1, 10], [-1, 4], [1, 10]], i0 = 348, out = [];
    for (var j = 0; j < lens.length; j++) { out.push({ s: lens[j][0], len: lens[j][1], i0: i0 }); i0 += lens[j][1]; }
    return out;
  }
  var DEF = {}; // default geometry (matches map-level W/G/ang)
  function build(api) {
    var k = 0, add = function (s, a, b, o) { api.addRamp(k++, s, a, b, o); };
    var both = function (a, b, len, o) { for (var i = a; i < b; i += len) { var e = Math.min(i + len, b); api.addRamp(k, -1, i, e, o); api.addRamp(k, 1, i, e, o); k++; } };
    // A halfpipe + intro of B (default ramps up to 98)
    both(0, 98, 14);
    // B tall narrow 62deg alternating
    var Bo = { w: 1500, ang: 62, g: 0 };
    for (var j = 0, i0 = 98; i0 < 172; j++, i0 += 12) add(j % 2 ? 1 : -1, i0, Math.min(i0 + 12 + 5, 172), Bo);
    // transition default
    both(172, 184, 12);
    // C low-ish wide 46.5deg alternating with small gutter
    var Co = { w: 1400, ang: 46.5, g: 110 };
    for (j = 0, i0 = 184; i0 < 258; j++, i0 += 11) add(j % 2 ? 1 : -1, i0, Math.min(i0 + 11 + 5, 258), Co);
    both(258, 270, 12); // transition (cp at 262)
    // D1 halfpipe with voids: pieces of 8, 2-index void
    for (i0 = 270; i0 + 8 <= 300; i0 += 10) { api.addRamp(k, -1, i0, i0 + 8); api.addRamp(k, 1, i0, i0 + 8); k++; }
    // D2 lateral-gutter transfers
    var Do = { w: 1300, ang: 50, g: 250 };
    for (j = 0, i0 = 302; i0 < 338; j++, i0 += 10) add(j % 2 ? 1 : -1, i0, Math.min(i0 + 10 + 4, 338), Do);
    both(338, 348, 10); // transition (cp at 346)
    // E corkscrew spiral: side dominance rolls over
    var sp = SPIRAL();
    for (j = 0; j < sp.length; j++) add(sp[j].s, sp[j].i0, Math.min(sp[j].i0 + sp[j].len + 4, 428), { w: 1100, ang: 50 + (j % 3) * 2, g: 0 });
    // F: default pipe to the lip, void, wide landing ramps
    both(428, 452, 12);
    both(458, 482, 12, { w: 1800, ang: 50, g: 0 });
    // G speed tunnel
    both(482, 640, 14);
    for (var c = 0; c < CP.length; c++) api.checkpoints.push({ i: CP[c].i, s: CP[c].s });
  }
  (window.SkyMaps = window.SkyMaps || []).push({
    id: 'gauntlet', name: 'TRIPLE GAUNTLET', diff: 'Expert', N: 650, W: 1100, G: 0, ang: 50, L: 14,
    pal: [0xff5a36, 0xffc233, 0x1de9b6, 0x2979ff, 0xe040fb],
    sky: { top: [.04, .1, .3], mid: [.98, .5, .28], bot: [.28, .1, .34] }, hemi: .85, sun: 1.7,
    makePath: makePath, build: build, start: { i: 3, s: -1 }, rings: RINGS, sideAt: sideAt
  });
  if (typeof module !== 'undefined') module.exports = { CP: CP, SEC: SEC, rate: rate, dyAt: dyAt };
})();
