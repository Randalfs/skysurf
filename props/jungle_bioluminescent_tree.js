(window.JungleProps = window.JungleProps || []).push({ id: 'bioluminescent_tree', cat: 'tree', size: 520, build: function (T, r) {
  var K = SkyPropKit, J = JungleKit, P = J.PAL, g = new T.Group();
  var wood = [], stems = [], leaves = [], crown = [], glow = [];
  var TOP = 440;
  function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  /* gentle S-bend of the trunk axis as a function of height */
  function bx(y) { return Math.sin(y * 0.0118) * 12; }

  /* trunk: 4 tapered, tilted segments following the bend */
  for (var s = 0; s < 4; s++) {
    var y0 = s * 110, mid = y0 + 55, rt = 24 - s * 3.2, rb = rt - 3.2;
    var tilt = -Math.atan((bx(y0 + 110) - bx(y0)) / 110);
    wood.push(K.part(K.cyl(rt, rb, 110, 7), s === 0 ? P.barkWet : P.bark, { pos: [bx(mid), mid, 0], rot: [0, 0, tilt], jitter: .1 }));
  }
  /* moss collar at the base */
  wood.push(K.part(K.cyl(26, 23, 26, 7), P.moss, { pos: [bx(13), 13, 0], jitter: .15 }));

  /* buttress roots: flattened cones splaying outward */
  for (var b = 0; b < 5; b++) {
    var ba = b / 5 * Math.PI * 2 + r() * .5;
    wood.push(K.part(K.cone(20 + r() * 6, 60 + r() * 20, 6), P.root, { pos: [Math.cos(ba) * 22, 14, Math.sin(ba) * 22], rot: [0, Math.PI - ba, Math.PI / 2 * 0.8], jitter: .12 }));
  }

  /* spiral glowing vein wrapping the trunk (3 turns) */
  var hp = [];
  for (var i = 0; i <= 36; i++) {
    var t = i / 36, y = 12 + t * (TOP - 30), ang = t * Math.PI * 6, rad = 24 - 0.029 * y + 1.6;
    hp.push(new T.Vector3(bx(y) + Math.cos(ang) * rad, y, Math.sin(ang) * rad));
  }
  glow.push(K.part(new T.TubeGeometry(new T.CatmullRomCurve3(hp), 36, 1.2, 3, false), P.glowCyan, { jitter: .1 }));

  /* 8 drooping willow strands with leaves and glowing tips */
  var NS = 8;
  for (var n = 0; n < NS; n++) {
    var a = n / NS * Math.PI * 2 + (r() - .5) * .4, pts = [], ox = bx(TOP), sy = TOP - 20 - r() * 20;
    for (var k = 0; k < 5; k++) {
      var rad2 = 34 + k * 20, yy = sy - k * 50 - (k === 0 ? 0 : r() * 8);
      pts.push(new T.Vector3(ox + Math.cos(a) * rad2, yy, Math.sin(a) * rad2));
    }
    var curve = new T.CatmullRomCurve3(pts);
    stems.push(K.part(new T.TubeGeometry(curve, 8, .8, 3, false), P.fern, { jitter: .1 }));
    for (var m = 0; m < 6; m++) {
      var tt = (m + .5) / 6, p = curve.getPointAt(tt), L = 100 - 40 * tt, w = L * .26;
      var lg = J.leaf(L, w, { shape: 'blade', segs: 3, fold: .3, droop: 1.0, curl: .25 });
      lg.rotateX(Math.PI * 0.8); lg.rotateY(a + (r() - .5) * 1.4); lg.translate(p.x, p.y, p.z);
      var cc = r() < .5 ? mix(P.leafDeep, P.leaf, r()) : mix(P.leaf, P.leafTeal, r());
      leaves.push(K.part(lg, cc, { jitter: .12 }));
    }
    /* glowing tip at the end of each strand */
    var tp = curve.getPointAt(1), tg = J.leaf(18, 8, { shape: 'oval', segs: 2, fold: .2, droop: .6 });
    tg.rotateX(Math.PI * 0.8); tg.rotateY(a); tg.translate(tp.x, tp.y - 6, tp.z);
    glow.push(K.part(tg, n % 2 ? P.glowTeal : P.glowLime, { jitter: .08 }));
  }

  /* broad lance leaves crowning the trunk */
  for (var c = 0; c < 6; c++) {
    var ca = c / 6 * Math.PI * 2 + r() * .5, cl = J.leaf(150 + r() * 40, 44, { shape: 'lance', segs: 4, fold: .3, droop: .4 });
    cl.rotateX(-0.7); cl.rotateY(ca); cl.translate(bx(TOP) + Math.cos(ca) * 18, TOP - 10, Math.sin(ca) * 18);
    crown.push(K.part(cl, mix(P.leafLight, P.leaf, r()), { jitter: .12 }));
  }

  g.add(K.mesh(wood, r));
  g.add(J.leafMesh(stems, r));
  g.add(J.leafMesh(leaves.concat(crown), r));
  g.add(J.leafMesh(glow, r, true));
  return g;
} });
