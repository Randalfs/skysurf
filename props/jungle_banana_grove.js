(window.JungleProps = window.JungleProps || []).push({ id: 'banana_grove', cat: 'ground', size: 300, build: function (T, r) {
  var K = SkyPropKit, J = JungleKit, P = J.PAL, g = new T.Group();
  var leafParts = [], glowParts = [], stemParts = [], rootParts = [];
  /* three plants: x, z, scale, phase */
  var PLANTS = [[-55, 10, 1.0, 0.9], [45, -25, 0.86, 1.6], [5, 60, 0.94, 2.4]];
  function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  /* one paddle blade: base at crown (lift), leans out by tilt, bends by droop (negative = tip sags outward/down) */
  function blade(len, wid, tilt, az, droop, lift, zoff, segs, shape) {
    var lg = J.leaf(len, wid, { shape: shape || 'oval', segs: segs || 6, fold: .35, droop: droop, curl: .15 });
    if (zoff) lg.translate(0, 0, zoff);
    lg.rotateX(tilt); lg.rotateY(az); lg.translate(0, lift, 0);
    return lg;
  }
  PLANTS.forEach(function (pl) {
    var px = pl[0], pz = pl[1], s = pl[2], ph = pl[3], H = 250 * s, k, q, i, b;
    /* pseudo-stem: four stacked, tapering, slightly offset leaf-sheath cylinders */
    for (k = 0; k < 4; k++) {
      var y0 = k * H / 4, sh = H / 4 * 1.08, rt = (13 - k * 1.6) * s, rb = rt + 1.2 * s, bx = Math.sin(ph + k * .8) * 5 * s;
      stemParts.push(K.part(K.cyl(rt, rb, sh, 7), k === 0 ? mix(P.barkWet, P.moss, .5) : mix(P.fern, P.leafLight, r() * .35),
        { pos: [px + bx, y0 + sh / 2, pz], rot: [0, 0, (r() - .5) * .08], jitter: .14 }));
    }
    /* buttress roots: flattened cones splaying out from the base */
    for (q = 0; q < 4; q++) {
      var ra = ph + q * 1.571 + .4, rg = K.cone(8.5 * s, 42 * s, 6);
      rg.scale(1, 1, .7); rg.rotateX(1.7); rg.rotateY(ra); rg.translate(Math.sin(ra) * 30 * s, 5 * s, Math.cos(ra) * 30 * s);
      rootParts.push(K.part(rg, mix(P.root, P.barkWet, r()), { pos: [px, 0, pz], jitter: .12 }));
    }
    /* huge paddle leaves: layered, drooping, colour-varied */
    for (i = 0; i < 7; i++) {
      var az = ph + i / 7 * 6.283 + (r() - .5) * .45, len = (190 + r() * 60) * s, wid = len * (.27 + r() * .07);
      var tilt = .42 + (i % 3) * .14 + r() * .18, droop = -(.8 + r() * .5), lift = H - 14 * s + r() * 6 * s;
      var c = r() < .4 ? mix(P.leafTeal, P.leaf, r()) : mix(P.leafDeep, P.leafLight, r() * .8);
      leafParts.push(K.part(blade(len, wid, tilt, az, droop, lift), c, { pos: [px, 0, pz], jitter: .12 }));
      /* bioluminescent midrib vein laid on the upper surface */
      if (i % 3 === 1) glowParts.push(K.part(blade(len * .92, wid * .07, tilt, az, droop, lift, 2.5 * s, 4, 'blade'), P.glowLime, { pos: [px, 0, pz] }));
    }
    /* young rolled spike leaf */
    leafParts.push(K.part(blade(120 * s, 22 * s, .12, ph + .7, -.3, H - 6 * s, 0, 5, 'oval'), P.leafLight, { pos: [px, 0, pz], jitter: .1 }));
    /* hanging purple bud: stalk from the crown, glowing magenta bracts */
    var ab = ph + 3.1, lx = Math.sin(ab) * 14 * s, lz = Math.cos(ab) * 14 * s;
    stemParts.push(K.part(K.cyl(2.4 * s, 1.5 * s, 50 * s, 5), [.2, .1, .28], { pos: [px + lx, H - 38 * s, pz + lz], jitter: .1 }));
    for (b = 0; b < 4; b++) {
      var br = J.leaf(44 * s, 20 * s, { shape: 'oval', segs: 3, fold: .5, droop: .2, curl: .2 });
      br.rotateX(Math.PI - .25); br.rotateY(ab + b * 1.571); br.translate(lx, H - 62 * s, lz);
      glowParts.push(K.part(br, mix(P.glowMagenta, [1.1, .25, 1, 1], r() * .5), { pos: [px, 0, pz], jitter: .1 }));
    }
  });
  g.add(J.leafMesh(leafParts, r));
  g.add(K.mesh(stemParts, r));
  g.add(K.mesh(rootParts, r));
  g.add(J.leafMesh(glowParts, r, true));
  return g;
} });
