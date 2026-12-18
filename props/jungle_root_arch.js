(window.JungleProps = window.JungleProps || []).push({ id: 'root_arch', cat: 'ground', size: 7, build: function (T, r) {
  var K = SkyPropKit, J = JungleKit, P = J.PAL, g = new T.Group();
  function lerpC(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function place(geo, p, tx, ry) { geo.rotateX(tx); geo.rotateY(ry); geo.translate(p.x, p.y, p.z); return geo; }

  /* main arch: one thick strangler root bridging over the gap */
  var mainPts = [];
  for (var i = 0; i <= 8; i++) {
    var a = i / 8 * Math.PI, jx = (r() - .5) * .35, jz = (r() - .5) * .4;
    mainPts.push([-3.6 * Math.cos(a) + jx, .3 + 6.0 * Math.sin(a), jz * .8]);
  }
  /* second root wraps around the first, twisting in z (strangling it) */
  var wrapPts = [];
  for (i = 0; i <= 9; i++) {
    a = i / 9 * Math.PI;
    wrapPts.push([-4.0 * Math.cos(a), .2 + 6.3 * Math.sin(a), .9 * Math.sin(a * 2.5) + (r() - .5) * .2]);
  }
  /* creeping ground root + two aerial roots dropping from the arch */
  var creepPts = [[-4.8, 0, 1.6], [-3.4, .12, 2.2], [-1.5, .1, 2.5], [.5, .22, 2.1], [2.2, .05, 1.9]];
  var aerialA = [[.8, 5.6, .6], [1.0, 3.6, .9], [.9, 1.6, 1.0], [1.0, 0, 1.0]];
  var aerialB = [[-1.8, 5.2, .9], [-1.5, 3.0, 1.1], [-1.8, 1.0, 1.1], [-1.6, 0, 1.2]];

  var woodParts = [];
  woodParts.push(K.part(J.vine(mainPts, .62, { segs: 24, radial: 5 }).stem, P.bark, { jitter: .1 }));
  woodParts.push(K.part(J.vine(wrapPts, .32, { segs: 24, radial: 5 }).stem, P.root, { jitter: .12 }));
  woodParts.push(K.part(J.vine(creepPts, .22, { segs: 10, radial: 5 }).stem, P.root, { jitter: .12 }));
  woodParts.push(K.part(J.vine(aerialA, .1, { segs: 8, radial: 4 }).stem, P.barkWet, { jitter: .1 }));
  woodParts.push(K.part(J.vine(aerialB, .09, { segs: 8, radial: 4 }).stem, P.barkWet, { jitter: .1 }));

  /* buttress roots flaring out at the two feet of the arch */
  woodParts.push(K.part(K.cone(.9, 1.7, 6), P.root, { pos: [-3.5, .8, 0], rot: [0, 0, -.5], scale: [1, 1, .4], jitter: .1 }));
  woodParts.push(K.part(K.cone(.9, 1.7, 6), P.root, { pos: [3.5, .8, 0], rot: [0, 0, .5], scale: [1, 1, .4], jitter: .1 }));
  /* stone at the base */
  var stoneParts = [
    K.part(K.rock(.5, r, .4), P.stone, { pos: [-3.9, .1, -.9], jitter: .12 }),
    K.part(K.rock(.4, r, .4), P.stoneDark, { pos: [4.1, .08, .8], jitter: .12 })
  ];

  /* moss blobs on the feet and crown */
  var mossParts = [
    K.part(K.rock(.55, r, .4), P.moss, { pos: [-2.8, .12, .6], scale: [1.4, .35, 1.1], jitter: .15 }),
    K.part(K.rock(.5, r, .4), P.moss, { pos: [2.9, .1, -.4], scale: [1.2, .3, 1.0], jitter: .15 })
  ];

  /* leaves spread along the arch (lerped deep to light, some teal) */
  var mainCurve = new T.CatmullRomCurve3(mainPts.map(function (q) { return new T.Vector3(q[0], q[1], q[2]); }));
  var leafParts = [], veinParts = [], shapes = ['lance', 'heart', 'blade', 'oval'];
  for (i = 0; i < 16; i++) {
    var t = .05 + i / 16 * .9, p = mainCurve.getPointAt(t), shape = shapes[Math.floor(r() * 4)];
    var L = 1.1 + r() * .9, W = L * (shape === 'blade' ? .22 : .42);
    var lg = J.leaf(L, W, { shape: shape, segs: 5, fold: .3, droop: .5 + r() * .5, curl: (r() - .5) * .5 });
    place(lg, p, -.55 - r() * .5, r() * 6.28);
    var col = r() < .3 ? P.leafTeal : lerpC(P.leafDeep, P.leafLight, r());
    leafParts.push(K.part(lg, col, { jitter: .12 }));
    if (i % 5 === 0) {
      /* glowing midrib vein on a few leaves */
      var vein = J.leaf(L * .85, .07, { shape: 'blade', segs: 3, fold: 0, droop: .5 });
      vein.translate(0, 0, .03);
      var pv = mainCurve.getPointAt(t);
      veinParts.push(K.part(place(vein, pv, -.55 - r() * .5, r() * 6.28), P.glowTeal));
    }
  }

  /* bioluminescent fungi on the arch and ground root */
  var glowParts = [], fungi = [[.2, 0], [.45, 0], [.7, 0], [.55, 1], [.3, 2]], caps = [P.glowMagenta, P.glowLime, P.glowCyan, P.glowGold, P.glowTeal];
  var creepCurve = new T.CatmullRomCurve3(creepPts.map(function (q) { return new T.Vector3(q[0], q[1], q[2]); }));
  for (i = 0; i < fungi.length; i++) {
    var src = fungi[i][1] === 0 ? mainCurve : creepCurve;
    var fp = src.getPointAt(fungi[i][0]);
    var sideZ = fungi[i][1] === 0 ? .6 : .25;
    var fx = fp.x, fy = fp.y + .1, fz = fp.z + sideZ;
    woodParts.push(K.part(K.cyl(.04, .06, .2, 5), P.root, { pos: [fx, fy - .1, fz] }));
    glowParts.push(K.part(K.sphere(.2, 6, 4), caps[i % caps.length], { pos: [fx, fy + .08, fz], scale: [1, .5, 1] }));
  }

  g.add(K.mesh(woodParts, r));
  g.add(K.mesh(stoneParts, r));
  g.add(K.mesh(mossParts, r));
  g.add(J.leafMesh(leafParts, r));
  g.add(J.leafMesh(veinParts, r, true));
  g.add(K.mesh(glowParts, r, true));
  return g;
} });
