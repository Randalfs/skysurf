(window.JungleProps = window.JungleProps || []).push({ id: 'canopy_hill', cat: 'far', size: 90, build: function (T, r) {
  var K = SkyPropKit, J = JungleKit, P = J.PAL, g = new T.Group();
  var leaves = [], glows = [], trunks = [], emergent = [], shapes = ['lance', 'oval', 'heart', 'round', 'blade'];
  var crownCols = [P.leafDeep, P.leaf, P.fern, P.leafTeal, P.moss, P.leafLight];

  function lerp(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function pick(arr) { return arr[Math.floor(r() * arr.length) % arr.length]; }

  /* one leafy crown: several leaves fanning out and drooping from a centre point */
  function crown(c, n, len, segs, out) {
    var base = pick(crownCols), tip = pick(crownCols);
    for (var i = 0; i < n; i++) {
      var a = i / n * 6.283 + r() * 0.6, tilt = 0.45 + r() * 0.8, L = len * (0.75 + r() * 0.5);
      var lg = J.leaf(L, L * (0.5 + r() * 0.3), { shape: pick(shapes), segs: segs, droop: 0.6 + r() * 0.7, fold: 0.25 + r() * 0.2, curl: r() * 0.3 });
      lg.rotateX(-tilt); lg.rotateY(a); lg.translate(c[0] + (r() - .5) * 2, c[1], c[2] + (r() - .5) * 2);
      out.push(K.part(lg, lerp(base, tip, r()), { jitter: 0.12 }));
    }
  }

  /* hill body: dark ellipsoidal mound, mostly hidden under the foliage */
  var hillRx = 62, hillRy = 24, hillRz = 42;
  var body = K.part(K.sphere(1, 8, 5), P.leafDeep, { pos: [0, 0, 0], scale: [hillRx, hillRy, hillRz], jitter: 0.1 });
  g.add(K.mesh([body], r));

  /* crowns scattered over the dome surface */
  for (var c = 0; c < 22; c++) {
    var th = r() * 6.283, ph = 0.15 + r() * 1.05, sc = 0.9;
    var cx = hillRx * Math.sin(ph) * Math.cos(th) * sc, cy = hillRy * Math.cos(ph) * sc + 2, cz = hillRz * Math.sin(ph) * Math.sin(th) * sc;
    crown([cx, cy, cz], 4, 13 + r() * 5, 2, leaves);
    /* some crowns carry glowing spores on the outer edge */
    if (r() < 0.45) {
      var gl = J.leaf(9, 1.4, { shape: 'blade', segs: 2, droop: 0.9 });
      gl.rotateX(-0.9); gl.rotateY(th); gl.translate(cx, cy + 3, cz);
      glows.push(K.part(gl, pick([P.glowTeal, P.glowCyan, P.glowLime, P.glowMagenta]), { jitter: 0.1 }));
    }
  }

  /* emergent trees poking out of the canopy */
  var roots = [[-20, 14, -6], [12, 18, 6], [30, 10, -16]];
  for (var t = 0; t < roots.length; t++) {
    var px = roots[t][0], py = roots[t][1], pz = roots[t][2], H = 34 + r() * 14, b = (r() - .5) * 0.35, segH = H / 3;
    /* buttress flare at the base */
    emergent.push(K.part(K.cone(5, 8, 5), P.root, { pos: [px, py - 1, pz], scale: [1.2, 0.5, 1.2], jitter: 0.12 }));
    for (var s = 0; s < 3; s++) {
      var sx = Math.sin(b) * segH, sy = Math.cos(b) * segH, rt = 1.9 - s * 0.45, rb = 2.5 - s * 0.45;
      trunks.push(K.part(K.cyl(rt, rb, segH, 6), P.bark, { pos: [px + sx * 0.5, py + sy * 0.5, pz], rot: [0, 0, -b], jitter: 0.12 }));
      px += sx; py += sy;
    }
    /* mossy top crown, bigger leaves */
    crown([px, py, pz], 5, 19 + r() * 4, 3, emergent);
    if (r() < 0.9) { var fl = J.leaf(4, 4, { shape: 'round', segs: 2 }); fl.translate(px, py + 2, pz); glows.push(K.part(fl, P.glowGold, { jitter: 0.05 })); }
  }

  g.add(J.leafMesh(leaves, r));
  g.add(K.mesh(trunks, r));
  g.add(J.leafMesh(emergent, r));
  var glow = J.leafMesh(glows, r, true);
  g.add(glow);
  glow.userData.update = function (t) { glow.scale.setScalar(1 + 0.04 * Math.sin(t * 1.3)); };
  return g;
} });
