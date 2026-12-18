/* GRAND CIRCUIT - skysurf custom map. Load BEFORE game.js:  <script src="maps/circuit.js"></script>
   A descending racetrack: banked outside-ramp turns, S-bends, two spiral helices (right 380deg, left 270deg),
   a split into two parallel V-lanes (left = parkour gaps, right = clean) that re-merge, a hairpin, boost-ring straights,
   a 3-index jump and a stepping-pad finale. Same physics as every other map. */
(function () {
  'use strict';
  var DS = 170;
  var N = 477, FIN = N - 10;                     // 467
  var DEG = Math.PI / 180;
  function sm(u) { u = Math.max(0, Math.min(1, u)); return u * u * (3 - 2 * u); }

  // ---- course plan: [steps, total turn in degrees (+ = right)] ----
  var PLAN = [
    [14, 0],      //   0 start pipe
    [30, 120],    //  14 wide banked right (outside = left ramp)
    [14, -80],    //  44 S-bend 1 (left)
    [14, 80],     //  58 S-bend 2 (right)
    [14, 0],      //  72 P1 straight (rings)
    [80, 380],    //  86 HELIX 1 (right, spiral down)
    [14, 0],      // 166 P2 straight (rings)
    [20, 0],      // 180 split: diverge
    [40, -30],    // 200 split: parallel lanes (gentle left)
    [20, 0],      // 240 split: merge
    [14, 0],      // 260 P3 straight (rings)
    [30, -180],   // 274 HAIRPIN (left)
    [19, 0],      // 304 P4 straight (rings) + 3-index jump
    [56, -270],   // 323 HELIX 2 (left)
    [14, 0],      // 379 P5 straight (rings)
    [13, 70],     // 393 esse 1 (right)
    [13, -70],    // 406 esse 2 (left)
    [48, 0]       // 419 final straight: rings + stepping pads
  ];
  var HX1 = [86, 166], HX2 = [323, 379];
  function slopeAt(i) { return (i >= HX1[0] && i < HX1[1]) || (i >= HX2[0] && i < HX2[1]) ? 0.19 : 0.17; }

  function makePath(api) {
    var n = api.N, fin = api.FINISH0, kap = new Array(n).fill(0), c = 0, i, j;
    PLAN.forEach(function (s) { for (j = 0; j < s[0] && c < n; j++, c++) kap[c] = s[1] * DEG / s[0]; });
    var R = 3, sk = kap.map(function (_, a) { var t = 0, w = 0; for (var b = a - R; b <= a + R; b++) if (b >= 0 && b < n) { t += kap[b]; w++; } return t / (2 * R + 1); });
    for (i = fin - 4; i < n; i++) sk[i] = 0;
    var pts = [], th = 0, x = 0, y = 0, z = 0;
    for (i = 0; i <= n; i++) {
      pts.push({ p: [x, y, z], th: th, f: [Math.sin(th), 0, -Math.cos(th)], r: [Math.cos(th), 0, Math.sin(th)] });
      if (i < n) {
        var tm = th + sk[i] / 2;
        x += Math.sin(tm) * DS; z -= Math.cos(tm) * DS;
        th += sk[i];
        if (i < fin) y -= DS * slopeAt(i);
      }
    }
    return pts;
  }

  // ---- ramp layout: [colour, side, i0, i1, option] (side -1 left, +1 right) ----
  var X = 700, LANE0 = 180, LANE1 = 260;          // split zone
  var D0 = 180, D1 = 200, M0 = 240, M1 = 260;
  function laneX(i) { return i <= D1 ? X * sm((i - D0) / (D1 - D0)) : i < M0 ? X : X * sm(1 - (i - M0) / (M1 - M0)); }
  var RAMPS = [
    [0, 1, 0, 14], [0, -1, 0, 48],
    [1, 1, 40, 62], [2, -1, 54, 86],
    [3, 1, 68, 88],
    [4, -1, 86, 172, { w: 1300 }], [4, -1, 172, 180],
    [5, 1, 162, 180],
    // 180-260: split strips (built separately)
    [5, -1, 260, 278], [5, 1, 260, 274],
    [6, 1, 274, 308, { w: 1200 }],
    [7, -1, 304, 318], [7, 1, 308, 318],
    // 3-index jump 318 -> 321
    [8, -1, 321, 325], [8, 1, 321, 379, { w: 1300 }],
    [9, 1, 379, 397], [9, -1, 375, 393],
    [10, -1, 393, 410], [10, 1, 402, 422],
    [11, 1, 422, 440], [11, -1, 419, 440],
    // stepping pads (2-index gaps)
    [12, 1, 442, 447, { w: 800 }], [12, -1, 442, 447, { w: 800 }],
    [13, 1, 449, 454, { w: 800 }], [13, -1, 449, 454, { w: 800 }],
    [14, 1, 456, FIN], [14, -1, 456, FIN]
  ];
  var RINGS = [77, 82, 170, 176, 264, 270, 309, 313, 316, 383, 389, 423, 429, 435];
  var CPS = [[78, -1], [174, -1], [266, -1], [311, -1], [386, -1]];
  var GAPS_LEFT = [[214, 216], [226, 228]];        // parkour lane gaps (left lane only)

  function build(api) {
    var THREE = api.THREE, path = api.path, palette = api.palette, rampPt = api.rampPt, addTri = api.addTri;
    RAMPS.forEach(function (r) { api.addRamp(r[0], r[1], r[2], r[3], r[4]); });

    // ---- custom variable-width / variable-offset strip (split lanes) ----
    function strip(k, s, i0, i1, oFn) {
      var base = palette[k % palette.length], cin = base.clone().multiplyScalar(0.7), cout = base.clone().multiplyScalar(1.15);
      var rc = base.clone().lerp(new THREE.Color(1, 1, 1), 0.55);
      var P = [], C = [], RP = [], RC = [], SP = [];
      function push(arr, car, a, b, c, d, ca, cb, cc, cd) {
        [[a, ca], [b, cb], [c, cc], [a, ca], [c, cc], [d, cd]].forEach(function (e) { arr.push(e[0][0], e[0][1], e[0][2]); if (car) car.push(e[1].r, e[1].g, e[1].b); });
      }
      function row(i, o) {
        var inn = rampPt(i, s, 0, o), out = rampPt(i, s, 1, o), f = path[i].f;
        var cx = out[0] - inn[0], cy = out[1] - inn[1], cz = out[2] - inn[2], cl = Math.hypot(cx, cy, cz); cx /= cl; cy /= cl; cz /= cl;
        var nx = f[1] * cz - f[2] * cy, ny = f[2] * cx - f[0] * cz, nz = f[0] * cy - f[1] * cx; if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
        var nl = Math.hypot(nx, ny, nz); nx /= nl; ny /= nl; nz /= nl;
        return { i: inn, o: out, bi: [inn[0] - nx * 90, inn[1] - ny * 90, inn[2] - nz * 90], bo: [out[0] - nx * 90, out[1] - ny * 90, out[2] - nz * 90] };
      }
      for (var i = i0; i < i1; i++) {
        var oa = oFn(i), ob = oFn(i + 1);
        var a = rampPt(i, s, 0, oa), b = rampPt(i, s, 1, oa), c = rampPt(i + 1, s, 1, ob), d = rampPt(i + 1, s, 0, ob);
        push(P, C, a, b, c, d, cin, cout, cout, cin);
        addTri(a, b, c); addTri(a, c, d);
        var e = 0.03;
        [[0, e], [1 - e, 1]].forEach(function (tt) {
          var q = function (ii, t, o) { var v = rampPt(ii, s, t, o); return [v[0], v[1] + 3, v[2]]; };
          push(RP, RC, q(i, tt[0], oa), q(i, tt[1], oa), q(i + 1, tt[1], ob), q(i + 1, tt[0], ob), rc, rc, rc, rc);
        });
        var r0 = row(i, oa), r1 = row(i + 1, ob);
        push(SP, null, r0.bi, r0.bo, r1.bo, r1.bi); push(SP, null, r0.o, r1.o, r1.bo, r0.bo); push(SP, null, r0.i, r0.bi, r1.bi, r1.i);
        if (i === i0) push(SP, null, r0.i, r0.o, r0.bo, r0.bi);
        if (i === i1 - 1) push(SP, null, r1.i, r1.o, r1.bo, r1.bi);
      }
      function mesh(pos, col, mat) {
        var g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
        if (col) g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
        g.computeVertexNormals();
        var m = new THREE.Mesh(g, mat); api.scene.add(m); return m;
      }
      var ms = mesh(P, C, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.05, side: THREE.DoubleSide })); ms.castShadow = ms.receiveShadow = true;
      mesh(RP, RC, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }));
      var sl = mesh(SP, null, new THREE.MeshStandardMaterial({ color: 0x3b2a73, roughness: 0.75, metalness: 0.15, side: THREE.DoubleSide })); sl.castShadow = sl.receiveShadow = true;
    }
    function ranges(a, b, gaps) { // [a,b) minus gaps
      var out = [], cur = a;
      (gaps || []).forEach(function (g) { if (g[0] > cur) out.push([cur, g[0]]); cur = g[1]; });
      if (cur < b) out.push([cur, b]); return out;
    }
    var wInner = function (x) { return Math.min(700, 1.478 * x); };
    var okInner = function (i) { return wInner(laneX(i)) >= 80; };
    var i0in = LANE0, i1in = LANE1; while (!okInner(i0in)) i0in++; while (!okInner(i1in)) i1in--;
    [-1, 1].forEach(function (side) {            // side -1 = left lane, +1 = right lane
      var gaps = side < 0 ? GAPS_LEFT : [];
      var outerS = side, innerS = -side;         // left lane: outer ramp rises left (s=-1), inner rises right (s=+1)
      ranges(LANE0, LANE1, gaps).forEach(function (rg) {
        strip(side < 0 ? 5 : 6, outerS, rg[0], rg[1], function (i) { return { lat: side * laneX(i) }; });
      });
      ranges(i0in, i1in, gaps).forEach(function (rg) {
        strip(side < 0 ? 5 : 6, innerS, rg[0], rg[1], function (i) { var x = laneX(i); return { lat: side * x, w: wInner(x) }; });
      });
    });
    CPS.forEach(function (c) { api.checkpoints.push({ i: c[0], s: c[1] }); });
  }

  function sideAt(i) {
    if (i >= LANE0 && i < LANE1) return 0;
    var l = false, r = false;
    RAMPS.forEach(function (q) { if (i >= q[2] && i < q[3]) { if (q[1] < 0) l = true; else r = true; } });
    return l && r ? 0 : l ? -1 : r ? 1 : 0;
  }

  window.SkyMaps = window.SkyMaps || [];
  window.SkyMaps.push({
    id: 'circuit', name: 'GRAND CIRCUIT', diff: 'Medium',
    N: N, W: 1100, G: 0, ang: 50, L: 12, seed: 314, hemi: 1.0, sun: 2.1,
    pal: [0xff5a36, 0xffd23f, 0x2ec4b6, 0xf4f1de, 0x5c6bff],
    sky: { top: [0.06, 0.16, 0.45], mid: [0.98, 0.62, 0.36], bot: [0.22, 0.1, 0.3] },
    makePath: makePath, build: build,
    start: { i: 3, s: -1 }, rings: RINGS, sideAt: sideAt,
    _test: { PLAN: PLAN, RAMPS: RAMPS, GAPS_LEFT: GAPS_LEFT, laneX: laneX, CPS: CPS, DS: DS }
  });
})();
