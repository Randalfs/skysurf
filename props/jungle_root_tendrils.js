/* Aerial root tendrils dangling from above: wiry woody roots with lance/heart leaves along them,
   V-folded blades, a few glowing vein strips, and glowing lime tips that pulse slowly. Origin at top, hangs down -Y. */
(window.JungleProps = window.JungleProps || []).push({ id: 'root_tendrils', cat: 'hang', size: 180, build: function (T, r) {
  var K = SkyPropKit, J = JungleKit, P = J.PAL, g = new T.Group();
  function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function sc(c, s) { return [c[0] * s, c[1] * s, c[2] * s]; }
  var leafCols = [P.leafDeep, P.leaf, P.leafLight, P.leafTeal, P.fern];
  function pickCol() {
    var a = leafCols[Math.floor(r() * leafCols.length)], b = leafCols[Math.floor(r() * leafCols.length)];
    return mix(a, b, r());
  }
  /* place a leaf-frame geometry at p, pointing along (dx,dy) in the XY plane, rotated about Y by yr */
  function place(geo, p, dx, dy, yr) {
    geo.rotateZ(Math.atan2(-dx, dy)); geo.rotateY(yr); geo.translate(p.x, p.y, p.z); return geo;
  }

  var woody = [], stems = [], leaves = [], veins = [], tips = [], spores = [];

  /* knot of root bark where the tendrils emerge from the canopy */
  woody.push(K.part(K.cyl(9, 5, 26, 7), mix(P.root, P.bark, .5), { pos: [0, -8, 0], jitter: .12 }));
  woody.push(K.part(K.cyl(4, 2, 40, 6), P.root, { pos: [-14, -10, 6], rot: [0.3, 0, .35], jitter: .12 }));
  woody.push(K.part(K.cyl(4, 2, 40, 6), P.root, { pos: [14, -10, -4], rot: [-0.3, 0, -.35], jitter: .12 }));

  var N = 6;
  for (var i = 0; i < N; i++) {
    var x = (i / (N - 1) - .5) * 120 + (r() - .5) * 14, z = (r() - .5) * 40;
    var L = 110 + r() * 70, sw = (r() - .5) * 50;
    var pts = [
      [x, -4, z],
      [x + sw * .4, -L * .3, z + (r() - .5) * 18],
      [x - sw * .3, -L * .62, z + (r() - .5) * 22],
      [x + sw * .8 + (r() - .5) * 10, -L, z + (r() - .5) * 10]
    ];
    var curve = new T.CatmullRomCurve3(pts.map(function (a) { return new T.Vector3(a[0], a[1], a[2]); }));
    /* woody tendril: thin tapered-looking tube (radius varies per tendril) */
    stems.push(K.part(new T.TubeGeometry(curve, 8, .9 + r() * .5, 3, false), mix(P.root, P.fern, r() * .5), { jitter: .12 }));

    /* leaves spiral along the tendril, alternating sides, drooping outward */
    var nL = 5 + Math.floor(r() * 2);
    for (var j = 0; j < nL; j++) {
      var u = .2 + .75 * (j + .3 + r() * .4) / nL;
      var p0 = curve.getPointAt(u), tan = curve.getTangentAt(u);
      var side = j % 2 ? 1 : -1;
      var dx = side * (.7 + r() * .3) + tan.x * .3, dy = -.6 - r() * .3 + tan.y * .2;
      var yr = (r() - .5) * 1.2;
      var len = 24 + r() * 14;
      var lg = J.leaf(len, len * .42, { shape: 'lance', segs: 4, fold: .35, droop: .9 });
      leaves.push(K.part(place(lg, p0, dx, dy, yr), pickCol(), { jitter: .12 }));
      /* glowing midrib vein laid on every third leaf */
      if (j === 0) {
        var vn = J.leaf(len * .9, 1.4, { shape: 'lance', segs: 4, fold: 0, droop: .9 });
        veins.push(K.part(place(vn, p0, dx, dy, yr), sc(P.glowTeal, .55)));
      }
    }

    /* glowing lime tip at the end, plus a faint spore bead above it */
    var tip = curve.getPointAt(1);
    tips.push(K.part(K.ico(3 + r() * 1.2, 0), P.glowLime, { pos: [tip.x, tip.y - 2, tip.z], scale: [1, 1.4, 1] }));
    var sp = curve.getPointAt(.86);
    spores.push(K.part(K.ico(1.2 + r() * .4, 0), sc(P.glowCyan, .5), { pos: [sp.x, sp.y, sp.z] }));
  }

  g.add(K.mesh(woody, r));
  g.add(K.mesh(stems, r));
  g.add(J.leafMesh(leaves, r));
  g.add(J.leafMesh(veins, r, true));
  g.add(K.mesh(spores, r, true));
  var tm = K.mesh(tips, r, true);
  tm.userData.update = function (t) { tm.scale.setScalar(1 + .06 * Math.sin(t * 2.1)); };
  g.add(tm);
  return g;
} });
