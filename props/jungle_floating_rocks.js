/* Floating mossy rock cluster: several moss-capped rock chunks, an underside with hanging roots,
   two small ferns, drooping lance leaves with glowing teal veins, and glowing crystals beneath. */
(window.JungleProps = window.JungleProps || []).push({ id: 'floating_rocks', cat: 'float', size: 60, build: function (T, r) {
  var K = SkyPropKit, J = JungleKit, P = J.PAL, g = new T.Group();
  var stone = [], moss = [], wood = [], foliage = [], veins = [], crystals = [];

  /* rock chunks: [centre, radius, squash] */
  var rocks = [
    { p: [0, 12, 0], R: 14, s: [1.25, .82, 1.1] },
    { p: [-13, 6, 5], R: 9, s: [1, .9, 1] },
    { p: [11, 8, -4], R: 8, s: [1, .85, 1.05] },
    { p: [3, 21, -6], R: 6, s: [1.1, .8, 1] }
  ];
  rocks.forEach(function (rk, i) {
    stone.push(K.part(K.rock(rk.R, r, .42), i % 2 ? P.stone : P.stoneDark, { pos: rk.p, scale: rk.s, jitter: .12 }));
    /* moss cap sitting on the top of each chunk */
    moss.push(K.part(K.ico(rk.R * .8, 1), i % 2 ? P.moss : P.fern, {
      pos: [rk.p[0] + (r() - .5) * 3, rk.p[1] + rk.R * .5 * rk.s[1], rk.p[2] + (r() - .5) * 3],
      scale: [1, .22, 1], jitter: .15
    }));
  });

  /* underside: inverted cone, apex pointing down */
  stone.push(K.part(K.cone(14, 18, 10), P.stoneDark, { pos: [0, -4, 0], rot: [Math.PI, 0, 0], jitter: .14 }));

  /* hanging roots, dark wood with slight bends */
  for (var i = 0; i < 5; i++) {
    var a = i / 5 * 6.2832 + r() * .5, rad = 7 + r() * 2;
    var sx = Math.cos(a) * rad, sz = Math.sin(a) * rad;
    var pts = [
      [sx, -2, sz],
      [sx * 1.15 + (r() - .5), -9, sz * 1.15 + .5],
      [sx * 1.3, -17, sz * 1.3 - .4],
      [sx * 1.2 + (r() - .5) * 2, -26 - r() * 3, sz * 1.2]
    ];
    var v = J.vine(pts, .45 + r() * .25, { segs: 10, radial: 4 });
    wood.push(K.part(v.stem, P.root, { jitter: .12 }));
  }

  /* two small ferns growing off the chunk sides */
  var f1 = J.frond(30, 7, 12.6, { arch: .9, width: 4.8, droop: .7 });
  foliage.push(K.part(f1, P.fern, { pos: [9, 3, 7], rot: [0, .6, -1.1], jitter: .14 }));
  var f2 = J.frond(26, 7, 11, { arch: 1.0, width: 4.2, droop: .8 });
  foliage.push(K.part(f2, P.leaf, { pos: [-10, 4, -5], rot: [0, 2.4, 1.0], jitter: .14 }));

  /* drooping lance leaves, each with a glowing teal midrib strip */
  function leafPair(len, w, pos, rot, col) {
    var lf = J.leaf(len, w, { shape: 'lance', segs: 6, droop: 1.3, fold: .3, curl: .2 });
    foliage.push(K.part(lf, col, { pos: pos, rot: rot, jitter: .12 }));
    var vein = J.leaf(len * .9, w * .12, { shape: 'blade', segs: 4, droop: 1.3, fold: 0 });
    veins.push(K.part(vein, P.glowTeal, { pos: [pos[0], pos[1], pos[2] + .3], rot: rot }));
  }
  leafPair(12, 5, [-18, 9, 3], [0, 0, 1.3], P.leaf);
  leafPair(11, 4.5, [16, 9, -4], [0, 0, -1.3], P.leafLight);
  leafPair(10, 4, [8, -2, 10], [.5, .3, -2.0], P.leafTeal);

  /* glowing crystals hanging under the underside */
  var glowCols = [P.glowCyan, P.glowMagenta, P.glowLime, P.glowTeal, P.glowGold];
  for (i = 0; i < 5; i++) {
    var ca = i / 5 * 6.2832 + r() * .4;
    crystals.push(K.part(K.octa(1), glowCols[i], {
      pos: [Math.cos(ca) * 6, -9, Math.sin(ca) * 6],
      rot: [Math.PI + (r() - .5) * .3, 0, (r() - .5) * .3],
      scale: [.45, 1.6 + r() * .9, .45]
    }));
  }

  g.add(K.mesh(stone, r));
  g.add(K.mesh(moss, r));
  g.add(K.mesh(wood, r));
  g.add(J.leafMesh(foliage, r));
  g.add(J.leafMesh(veins, r, true));
  var cm = K.mesh(crystals, r, true);
  cm.userData.update = function (t) { cm.position.y = Math.sin(t * .9) * .35; };
  g.add(cm);
  return g;
} });
