(window.JungleProps = window.JungleProps || []).push({ id: 'banyan', cat: 'tree', size: 46, build: function (T, r) {
  var K = SkyPropKit, J = JungleKit, P = J.PAL, g = new T.Group();
  function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function rr(a, b) { return a + (b - a) * r(); }
  var PI = Math.PI;

  var wood = [], roots = [], moss = [], leaves = [], veins = [], glow = [], stones = [];

  /* --- wide, tapered trunk: three stacked segments with small kinks --- */
  var tc = mix(P.bark, P.barkWet, .35);
  wood.push(K.part(K.cyl(5.4, 4.8, 12, 8), tc, { pos: [0, 6, 0], rot: [0, 0, .02], jitter: .12 }));
  wood.push(K.part(K.cyl(4.8, 4.1, 10, 8), mix(P.bark, P.root, .3), { pos: [.5, 16.5, .2], rot: [0, 0, -.04], jitter: .12 }));
  wood.push(K.part(K.cyl(4.1, 3.2, 8, 8), tc, { pos: [.2, 26, -.1], rot: [0, 0, .03], jitter: .12 }));

  /* --- buttress roots flaring out at the foot --- */
  for (var i = 0; i < 6; i++) {
    var th = i / 6 * 2 * PI + rr(-.2, .2), tilt = .55;
    roots.push(K.part(K.cone(2.2, 4.5, 6), P.root, { pos: [Math.cos(th) * 4.6, 2.2, Math.sin(th) * 4.6], rot: [tilt * Math.sin(th), 0, -tilt * Math.cos(th)], scale: [1, 1, .5], jitter: .12 }));
  }

  /* --- four main limbs reaching out from the crown --- */
  var limbs = [];
  for (i = 0; i < 4; i++) {
    var lt = i / 4 * 2 * PI + rr(0, .5), tl = .8;
    limbs.push(lt);
    wood.push(K.part(K.cyl(1.9, 1.0, 14, 6), mix(P.bark, P.barkWet, r() * .5), { pos: [Math.cos(lt) * 5, 29, Math.sin(lt) * 5], rot: [tl * Math.sin(lt), 0, -tl * Math.cos(lt)], jitter: .1 }));
  }

  /* --- aerial prop roots dropping from the canopy to the ground --- */
  var aerialStems = [];
  for (i = 0; i < 5; i++) {
    var at = i / 5 * 2 * PI + rr(-.3, .3), ar = rr(9, 13);
    var ax = Math.cos(at) * ar, az = Math.sin(at) * ar;
    var pts = [[ax, 26, az], [ax * 1.03 + rr(-.3, .3), 17, az * 1.03 + rr(-.3, .3)], [ax * 1.08, 8, az * 1.08 + rr(-.3, .3)], [ax * 1.1, 0, az * 1.1]];
    aerialStems.push(J.vine(pts, rr(.35, .5), { segs: 8, radial: 4 }).stem);
    roots.push(K.part(K.ico(.3, 0), P.glowLime, { pos: [ax * 1.1, .1, az * 1.1], scale: [1, .6, 1] }));
  }
  for (i = 0; i < aerialStems.length; i++) wood.push(K.part(aerialStems[i], P.barkWet, { jitter: .1 }));

  /* --- moss on the trunk and ground stones --- */
  for (i = 0; i < 6; i++) {
    var mt = r() * 2 * PI, my = rr(2, 20);
    moss.push(K.part(K.ico(1, 0), mix(P.moss, P.fern, r()), { pos: [Math.cos(mt) * 5.1, my, Math.sin(mt) * 5.1], scale: [2.2, 1, 1.8], rot: [0, mt, 0], jitter: .18 }));
  }
  stones.push(K.part(K.rock(.8, r, .4), P.stone, { pos: [-7.5, .2, -3.5], jitter: .12 }));
  stones.push(K.part(K.rock(.7, r, .4), P.stoneDark, { pos: [6.8, .15, 4.2], jitter: .12 }));

  /* --- broad layered canopy: lance / heart / oval / blade leaves in colour bands --- */
  var shapes = ['lance', 'heart', 'oval', 'blade'], cols = [P.leafDeep, P.leaf, P.leafLight, P.leafTeal];
  for (i = 0; i < 36; i++) {
    var ct = r() * 2 * PI, rad = rr(6, 17), cy = 27 + rr(0, 9) - rad * .1;
    var px = Math.cos(ct) * rad, pz = Math.sin(ct) * rad;
    var ca = rr(.5, 1.4), phi = Math.atan2(-Math.cos(ct), -Math.sin(ct));
    var shape = shapes[Math.floor(r() * 4)], L = rr(6, 10), W = L * (shape === 'blade' ? .2 : .45);
    var lg = J.leaf(L, W, { shape: shape, segs: 3, fold: .3, droop: .4 + r() * .4, curl: (r() - .5) * .4 });
    var lc = r() < .3 ? P.leafTeal : mix(P.leafDeep, cols[Math.floor(r() * 4)], .6);
    leaves.push(K.part(lg, lc, { pos: [px, cy, pz], rot: [-ca, phi, 0], jitter: .14 }));
    if (i % 6 === 0) {
      /* glowing midrib veins laid just above the blade */
      var vn = J.leaf(L * .85, .12, { shape: 'blade', segs: 3, fold: 0, droop: .4 + r() * .4 });
      veins.push(K.part(vn, P.glowTeal, { pos: [px + Math.cos(ct) * .25, cy, pz + Math.sin(ct) * .25], rot: [-ca, phi, 0] }));
    }
  }

  /* --- glowing fruit and spore tips in the crown --- */
  var fc = [P.glowMagenta, P.glowGold, P.glowCyan];
  for (i = 0; i < 6; i++) {
    var ft = r() * 2 * PI, fr = rr(7, 14);
    glow.push(K.part(K.ico(.35, 0), fc[i % 3], { pos: [Math.cos(ft) * fr, rr(28, 34), Math.sin(ft) * fr], scale: [1, 1.2, 1] }));
  }
  glow.push(K.part(K.ico(.4, 0), P.glowLime, { pos: [-2.5, 0.4, 3.2] }));
  glow.push(K.part(K.ico(.4, 0), P.glowTeal, { pos: [3.1, 0.4, -2.8] }));

  g.add(K.mesh(wood, r));
  g.add(K.mesh(roots, r));
  g.add(K.mesh(stones, r));
  g.add(K.mesh(moss, r));
  g.add(J.leafMesh(leaves, r));
  g.add(J.leafMesh(veins, r, true));
  var glowMesh = K.mesh(glow, r, true);
  glowMesh.userData.update = function (t) { glowMesh.scale.setScalar(1 + .04 * Math.sin(t * 1.5)); };
  g.add(glowMesh);
  return g;
} });
