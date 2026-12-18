(window.JungleProps = window.JungleProps || []).push({ id: 'mangrove', cat: 'tree', size: 14, build: function (T, r) {
  var K = SkyPropKit, J = JungleKit, P = J.PAL, g = new T.Group();
  var trunkParts = [], rootParts = [], tipParts = [], leafParts = [], veinParts = [], podParts = [];
  var LEAF_COLS = [P.leafDeep, P.leaf, P.leafLight, P.leafTeal];
  function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }

  /* twisted trunk: four offset, slightly leaning, tapering stacked segments */
  for (var j = 0; j < 4; j++) {
    var h = 2.2, cy = j * 2.0 + 1.1, rt = .4 - j * .06, rb = rt + .05;
    var bx = Math.sin(j * 1.3) * .2, bz = Math.cos(j * 1.1) * .16;
    trunkParts.push(K.part(K.cyl(rt, rb, h, 7), j < 2 ? P.bark : P.barkWet,
      { pos: [bx, cy, bz], rot: [(r() - .5) * .08, 0, (j % 2 ? 1 : -1) * .1], jitter: .12 }));
  }
  /* moss collar at the waterline */
  trunkParts.push(K.part(K.cyl(.44, .48, 1.0, 7), P.moss, { pos: [0, .5, 0], jitter: .16 }));

  /* arching stilt roots: six roots leaving the trunk, arching out and diving into the mud */
  var ROOTS = 6, tipPts = [];
  for (var i = 0; i < ROOTS; i++) {
    var a = i / ROOTS * 6.283 + (r() - .5) * .35, c = Math.cos(a), s = Math.sin(a), reach = 2.6 + r() * .8, rise = 1.6 + r() * .9;
    var pts = [
      [c * .3, .6, s * .3],
      [c * .9, rise * .8, s * .9],
      [c * reach * .55, rise, s * reach * .55],
      [c * reach * .85, rise * .45, s * reach * .85],
      [c * reach, .04, s * reach]
    ];
    var vine = J.vine(pts, .2, { segs: 8, radial: 4 });
    rootParts.push(K.part(vine.stem, P.root, { jitter: .12 }));
    tipPts.push([c * reach, .08, s * reach]);
  }
  /* glowing root tips: bioluminescent growth where roots meet the water */
  tipPts.forEach(function (p, k) {
    var col = k % 2 ? P.glowTeal : P.glowCyan;
    tipParts.push(K.part(K.ico(.17, 0), col, { pos: p }));
  });

  /* dense leathery oval crown: layered blades radiating from the top of the trunk */
  var CROWN = 26, base = [0, 8.6, 0];
  for (var n = 0; n < CROWN; n++) {
    var az = n / CROWN * 6.283 + r() * .45, L = 2.2 + r() * .9, W = L * (.42 + r() * .1);
    var pitch = -.2 + r() * .8, droop = .5 + r() * .6;
    var tilt = -(Math.PI / 2 - pitch), lift = base[1] + r() * .6, rad = r() * .35;
    var px = Math.sin(az) * rad, pz = Math.cos(az) * rad;
    var lg = J.leaf(L, W, { shape: 'oval', segs: 4, fold: .3, droop: droop, curl: (r() - .5) * .4 });
    lg.rotateX(tilt); lg.rotateY(az); lg.translate(px, lift, pz);
    leafParts.push(K.part(lg, mix(LEAF_COLS[Math.floor(r() * 4)], LEAF_COLS[Math.floor(r() * 4)], r()), { jitter: .12 }));

    /* glowing midrib vein on roughly a third of the leaves */
    if (n % 3 === 0) {
      var vn = J.leaf(L * .92, .12, { shape: 'blade', segs: 2, fold: 0, droop: droop });
      vn.translate(0, 0, .04); vn.rotateX(tilt); vn.rotateY(az); vn.translate(px, lift, pz);
      veinParts.push(K.part(vn, n % 2 ? P.glowTeal : P.glowLime, { jitter: .05 }));
    }
  }
  /* hanging glowing propagules under the crown */
  for (var q = 0; q < 6; q++) {
    var qa = q / 6 * 6.283 + r() * .5, qr = 2.0 + r() * .6;
    podParts.push(K.part(K.ico(.16, 0), q % 3 ? P.glowMagenta : P.glowCyan, { pos: [Math.sin(qa) * qr, 7.4 + r() * .4, Math.cos(qa) * qr] }));
  }

  g.add(K.mesh(trunkParts, r));
  g.add(K.mesh(rootParts, r));
  g.add(K.mesh(tipParts, r, true));
  g.add(J.leafMesh(leafParts, r));
  g.add(J.leafMesh(veinParts, r, true));
  g.add(K.mesh(podParts, r, true));
  return g;
} });
