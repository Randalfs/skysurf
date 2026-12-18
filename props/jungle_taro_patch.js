/* Elephant-ear taro patch: 8-12 enormous heart leaves on tall stems, teal dew-glow rims, glowing veins and dew beads. */
(window.JungleProps = window.JungleProps || []).push({ id: 'taro_patch', cat: 'ground', size: 300, build: function (T, r) {
  var K = SkyPropKit, J = JungleKit, P = J.PAL, g = new T.Group();
  var leafP = [], rimP = [], veinP = [], stemP = [], beadP = [];
  var Y = new T.Vector3(0, 1, 0);
  function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  var N = 8 + Math.floor(r() * 5); /* 8..12 plants */
  for (var i = 0; i < N; i++) {
    var a = (i / N) * Math.PI * 2 + (r() - .5) * .5, R = 8 + r() * 40, H = 170 + r() * 70, lean = .08 + r() * .18;
    var bp = new T.Vector3(Math.sin(a) * R, 0, Math.cos(a) * R);
    var e = new T.Euler(Math.cos(a) * lean, 0, -Math.sin(a) * lean);
    var d = Y.clone().applyEuler(e);
    var top = bp.clone().addScaledVector(d, H);
    var center = bp.clone().addScaledVector(d, H / 2);
    /* tapered open-ended stem, 6 radial segments, mottled fern/leaf-deep colour */
    stemP.push(K.part(new T.CylinderGeometry(1.6, 3, H, 6, 1, true), mix(P.fern, P.leafDeep, r() * .5),
      { pos: [center.x, center.y, center.z], rot: [e.x, e.y, e.z], jitter: .1 }));

    /* leaf transform: tilt outward and down, then face away from the patch centre; attach at stem top */
    var L = 150 + r() * 60, droop = .8 + r() * .4, curl = (r() - .5) * .4, thX = -(1.0 + r() * .4), phi = a + Math.PI;
    var M = new T.Matrix4().makeTranslation(top.x, top.y, top.z)
      .multiply(new T.Matrix4().makeRotationY(phi))
      .multiply(new T.Matrix4().makeRotationX(thX));

    var lf = J.leaf(L, L * .86, { shape: 'heart', segs: 7, fold: .35, droop: droop, curl: curl });
    lf.applyMatrix4(M);
    leafP.push(K.part(lf, mix(P.leafDeep, P.leafLight, .25 + r() * .7), { jitter: .12 }));

    /* teal dew-glow rim: same silhouette, slightly larger and behind the leaf, so only its edge shows */
    var rim = J.leaf(L * 1.0, L * .86 * 1.06, { shape: 'heart', segs: 7, fold: .35, droop: droop, curl: curl });
    rim.translate(0, 0, -1.5); rim.applyMatrix4(M);
    rimP.push(K.part(rim, P.glowTeal));

    /* glowing midrib vein laid just above the blade surface */
    var vein = J.leaf(L, 3, { shape: 'blade', segs: 6, fold: 0, droop: droop, curl: 0 });
    vein.translate(0, 0, 1.2); vein.applyMatrix4(M);
    veinP.push(K.part(vein, P.glowCyan));

    /* one dew bead on the leaf */
    var t = .45 + r() * .3;
    var y = L * t * Math.cos(droop * t * t * .5), z = -L * t * Math.sin(droop * t * t * .6);
    var bead = new T.Vector3((r() - .5) * L * .25, y, z + 2.5).applyMatrix4(M);
    beadP.push(K.part(K.ico(1.3 + r() * .6, 0), P.glowTeal, { pos: [bead.x, bead.y, bead.z] }));
  }
  /* corm: squashed rock-like base at the ground */
  var corm = [K.part(K.ico(7, 0), P.root, { pos: [0, 3, 0], scale: [1, .45, 1], jitter: .15 })];

  g.add(J.leafMesh(leafP, r));
  g.add(J.leafMesh(rimP.concat(veinP, beadP), r, true));
  g.add(K.mesh(stemP.concat(corm), r));
  return g;
} });
