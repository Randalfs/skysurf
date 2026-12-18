/* Liana loops: thick woody lianas looping and coiling down from a high anchor, sparse leaves, moss, glowing accents.
   cat 'hang' => origin at the top, the prop hangs down -Y. Uses only r() for randomness. */
(window.JungleProps = window.JungleProps || []).push({ id: 'liana_loops', cat: 'hang', size: 240, build: function (T, r) {
  var K = SkyPropKit, J = JungleKit, P = J.PAL, g = new T.Group();
  /* three strands: two long looping lianas and one shorter coil. q = phase, loops come from the trochoid
     x = dx*q - loop*sin(q), y = -c*q + loop*(cos(q)-1), so loop > dx and loop > c*... gives real loops in the vertical plane */
  var strands = [
    { x: -22, z: 0, c: 5.2, loop: 6.5, dx: 1.1, turns: 6, N: 56, rad: 2.4, ph: 0.0, col: P.bark },
    { x: 10, z: 12, c: 5.0, loop: 6.0, dx: -0.9, turns: 6, N: 56, rad: 1.9, ph: 1.7, col: P.barkWet },
    { x: 28, z: -8, c: 5.6, loop: 6.8, dx: 0.8, turns: 3.4, N: 40, rad: 2.1, ph: 3.1, col: P.root }
  ];
  var stemParts = [], knotParts = [], mossParts = [], leafParts = [], veinParts = [], podParts = [], spec = [];
  var mix = function (a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; };
  var strandPts = [];

  strands.forEach(function (s, si) {
    var th = s.turns * 2 * Math.PI, pts = [];
    for (var i = 0; i <= s.N; i++) {
      var t = i / s.N, q = th * t;
      pts.push([
        s.x + s.dx * q - s.loop * Math.sin(q + s.ph) + s.loop * Math.sin(s.ph),
        -s.c * q + s.loop * (Math.cos(q + s.ph) - Math.cos(s.ph)),
        s.z + 3 * Math.sin(0.7 * q + s.ph)
      ]);
    }
    strandPts.push(pts);
    /* stem: smooth tube through the points, lightly coloured per strand */
    var st = J.vine(pts, s.rad, { segs: s.N, radial: 4 });
    stemParts.push(K.part(st.stem, s.col, { jitter: .1 }));
    /* woody knot where the liana wraps the anchor branch */
    knotParts.push(K.part(K.cyl(s.rad * 1.5, s.rad * 1.8, s.rad * 3, 5), P.bark, { pos: [s.x, -s.rad * 1.2, s.z], jitter: .1 }));
    /* leaf placement: sparse, spaced along the loops, each one remembers its random orientation */
    var start = si === 2 ? 4 : 5, step = 9;
    for (var k = start; k < s.N - 2; k += step) {
      var p = pts[k], mixT = r(), gl = (spec.length % 4 === 0);
      spec.push({
        p: p, len: 16 + r() * 8, rz: Math.PI * (.55 + r() * .2), ry: r() * Math.PI * 2,
        c: mixT < .5 ? mix(P.leafDeep, P.leaf, mixT * 2) : mix(P.leaf, P.leafTeal, (mixT - .5) * 2),
        vein: gl ? (r() < .5 ? P.glowTeal : P.glowCyan) : null
      });
    }
    /* moss pads on the wood */
    [Math.floor(s.N * .25), Math.floor(s.N * .6)].forEach(function (mi) {
      var mp = pts[mi], mr = s.rad * (1.3 + r() * .5);
      mossParts.push(K.part(K.ico(mr, 0), r() < .5 ? P.moss : P.fern, { pos: [mp[0], mp[1], mp[2]], scale: [1, .45, 1], jitter: .15 }));
    });
  });

  /* build leaves and glowing veins from the same transforms */
  spec.forEach(function (sp) {
    var lf = J.leaf(sp.len, sp.len * .38, { shape: 'lance', segs: 5, fold: .3, droop: .9, curl: .2 });
    lf.rotateZ(sp.rz); lf.rotateY(sp.ry); lf.translate(sp.p[0], sp.p[1], sp.p[2]);
    leafParts.push(K.part(lf, sp.c, { jitter: .12 }));
    if (sp.vein) {
      var vn = J.leaf(sp.len * .9, sp.len * .05, { shape: 'blade', segs: 4, droop: .9, fold: 0 });
      vn.rotateZ(sp.rz); vn.rotateY(sp.ry); vn.translate(sp.p[0], sp.p[1], sp.p[2]);
      veinParts.push(K.part(vn, sp.vein, { jitter: .05 }));
    }
  });

  /* glowing spore pods hanging from a few loop crests */
  var podCols = [P.glowMagenta, P.glowLime, P.glowTeal];
  [[0, 14], [0, 40], [1, 20], [1, 44], [2, 18], [2, 30]].forEach(function (pi, n) {
    var pp = strandPts[pi[0]][pi[1]];
    podParts.push(K.part(K.ico(1.1, 0), podCols[n % 3], { pos: [pp[0], pp[1] - 1.5, pp[2]], scale: [.8, 1.25, .8] }));
  });

  g.add(J.leafMesh(leafParts, r));
  g.add(K.mesh(stemParts, r));
  g.add(K.mesh(knotParts, r));
  g.add(K.mesh(mossParts, r));
  g.add(J.leafMesh(veinParts, r, true));
  g.add(K.mesh(podParts, r, true));
  return g;
} });
