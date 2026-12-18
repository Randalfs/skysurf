/* Giant half-buried carved stone head with moss, a tree growing from its crown, glowing eyes and fruit. */
(window.JungleProps = window.JungleProps || []).push({ id: 'stone_head', cat: 'ground', size: 260, build: function (T, r) {
  var K = SkyPropKit, J = JungleKit, P = J.PAL, g = new T.Group();
  var TAU = Math.PI * 2;
  var stone = [], dark = [], moss = [], wood = [], leaves = [], vLeaves = [], veins = [], glowEyes = [], fruit = [];
  function rr(a, b) { return a + (b - a) * r(); }
  function mix(a, b) { var t = r(); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  var stoneCol = function () { return mix(P.stone, P.stoneDark); };

  /* ---- carved head: centre at ground level, so roughly half of it is sunk into the soil ---- */
  stone.push(K.part(K.sphere(60, 12, 8), stoneCol(), { pos: [0, 0, 0], scale: [.92, 1.02, .9], jitter: .1 }));
  stone.push(K.part(K.box(96, 40, 60), stoneCol(), { pos: [0, -30, 6], jitter: .1 }));              /* jaw block */
  stone.push(K.part(K.box(84, 12, 18), stoneCol(), { pos: [0, 26, 50], rot: [-.15, 0, 0], jitter: .1 })); /* brow ridge */
  stone.push(K.part(K.box(14, 34, 14), stoneCol(), { pos: [0, -2, 60], jitter: .1 }));              /* nose */
  stone.push(K.part(K.cyl(14, 14, 12, 7), stoneCol(), { pos: [-56, 4, 0], rot: [0, 0, Math.PI / 2], jitter: .1 })); /* ear discs */
  stone.push(K.part(K.cyl(14, 14, 12, 7), stoneCol(), { pos: [56, 4, 0], rot: [0, 0, Math.PI / 2], jitter: .1 }));
  stone.push(K.part(K.cyl(44, 52, 14, 8), stoneCol(), { pos: [0, 56, -2], jitter: .1 }));           /* stepped crown cap */
  /* sunk earth mound at the base */
  stone.push(K.part(K.sphere(80, 10, 5), mix(P.moss, P.root), { pos: [0, -4, 0], scale: [1.1, .22, 1.1], jitter: .12 }));

  /* dark sockets and mouth */
  var darkCol = [.03, .05, .04];
  dark.push(K.part(K.box(26, 16, 10), darkCol, { pos: [-22, 12, 51], jitter: .05 }));
  dark.push(K.part(K.box(26, 16, 10), darkCol, { pos: [22, 12, 51], jitter: .05 }));
  dark.push(K.part(K.box(40, 8, 10), darkCol, { pos: [0, -34, 54], jitter: .05 }));

  /* glowing eyes */
  glowEyes.push(K.part(K.octa(6), P.glowCyan, { pos: [-22, 12, 58], rot: [0, 0, .785], jitter: .05 }));
  glowEyes.push(K.part(K.octa(6), P.glowCyan, { pos: [22, 12, 58], rot: [0, 0, .785], jitter: .05 }));

  /* moss clumps on the head, crown and jaw */
  [[-26, 58, 24, 1.2], [34, 40, 34, 1], [4, 62, 18, 1.1], [-46, -6, 32, 1.2], [44, -18, 36, 1]].forEach(function (m) {
    moss.push(K.part(K.sphere(14, 6, 4), mix(P.moss, P.fern), { pos: [m[0], m[1], m[2]], scale: [m[3], .45, m[3]], rot: [rr(-.3, .3), rr(0, TAU), 0], jitter: .15 }));
  });

  /* ---- tree growing out of the crown: tapered, bent trunk segments with branches ---- */
  var barkCol = function () { return mix(P.bark, P.barkWet); };
  wood.push(K.part(K.cyl(10, 13, 64, 7), barkCol(), { pos: [0, 95, 0], rot: [.05, 0, .04], jitter: .1 }));
  wood.push(K.part(K.cyl(7, 10, 60, 7), barkCol(), { pos: [5, 150, -3], rot: [.18, 0, -.14], jitter: .1 }));
  wood.push(K.part(K.cyl(4.5, 7, 56, 7), barkCol(), { pos: [14, 204, -8], rot: [.28, .3, -.3], jitter: .1 }));
  wood.push(K.part(K.cyl(3, 4.5, 46, 6), P.bark, { pos: [-10, 165, 8], rot: [-.6, 0, .9], jitter: .1 }));
  wood.push(K.part(K.cyl(3, 4.5, 50, 6), P.bark, { pos: [22, 186, 6], rot: [.5, 0, -1.0], jitter: .1 }));
  wood.push(K.part(K.cyl(2.5, 4, 44, 6), P.bark, { pos: [-4, 236, -6], rot: [.3, 0, .9], jitter: .1 }));

  /* buttress roots spilling down the crown and face */
  wood.push(K.part(K.cone(12, 46, 5), P.root, { pos: [-30, 52, 26], rot: [0, 0, 1.0], jitter: .1 }));
  wood.push(K.part(K.cone(11, 42, 5), P.root, { pos: [28, 50, 24], rot: [0, 0, -.9], jitter: .1 }));
  wood.push(K.part(K.cone(10, 36, 5), P.root, { pos: [0, 48, -26], rot: [.9, 0, 0], jitter: .1 }));

  /* two vines wrapping down the face */
  var vineA = J.vine([[-14, 60, 40], [-30, 42, 56], [-28, 16, 62], [-38, -12, 56]], 2.2, { segs: 10, radial: 4 });
  var vineB = J.vine([[18, 62, 38], [32, 38, 52], [30, 10, 58], [40, -20, 46]], 2.0, { segs: 10, radial: 4 });
  wood.push(K.part(vineA.stem, P.barkWet, { jitter: .1 }));
  wood.push(K.part(vineB.stem, P.barkWet, { jitter: .1 }));

  /* moss on the trunk */
  moss.push(K.part(K.sphere(8, 5, 3), mix(P.moss, P.fern), { pos: [-8, 82, 6], scale: [1, .5, 1], jitter: .15 }));
  moss.push(K.part(K.sphere(8, 5, 3), mix(P.moss, P.fern), { pos: [10, 120, 4], scale: [1, .5, 1], jitter: .15 }));

  /* leaves on the vines */
  [[-30, 42, 56], [-28, 16, 62], [32, 38, 52], [30, 10, 58]].forEach(function (p) {
    var lg = J.leaf(26, 16, { shape: 'heart', segs: 4, droop: .8, fold: .25 });
    vLeaves.push(K.part(lg, mix(P.leafDeep, P.leafTeal), { pos: [p[0], p[1], p[2]], rot: [rr(-.5, .5), rr(0, TAU), rr(-.7, .7)], jitter: .12 }));
  });

  /* ---- canopy: layered, drooping, colour-varied leaves around the branch tips ---- */
  var centres = [[14, 210, -8, 34], [-6, 176, 8, 30], [24, 192, 6, 28], [-4, 246, -6, 30], [4, 150, 0, 22]];
  for (var i = 0; i < 26; i++) {
    var c = centres[i % centres.length], a = r() * TAU, d = Math.sqrt(r()) * c[3];
    var x = c[0] + Math.cos(a) * d, y = c[1] + rr(-12, 14), z = c[2] + Math.sin(a) * d;
    var len = rr(46, 70), shape = r() < .5 ? 'lance' : 'oval', droop = rr(.5, 1.2);
    var lg = J.leaf(len, len * rr(.32, .45), { shape: shape, segs: 4, droop: droop, fold: rr(.15, .35), curl: rr(0, .25) });
    var tilt = rr(-1.5, -.6), roll = rr(-.5, .5);
    lg.rotateX(tilt); lg.rotateY(a); lg.rotateZ(roll);           /* bake orientation: drape outward from the trunk */
    leaves.push(K.part(lg, mix(P.leafDeep, P.leafLight), { pos: [x, y, z], jitter: .12 }));
    if (i % 4 === 0) {                                             /* glowing vein strip laid on the midrib */
      var vein = J.leaf(len * .8, 2.2, { shape: 'blade', segs: 3, fold: 0, droop: droop });
      vein.translate(0, 0, 1.5); vein.rotateX(tilt); vein.rotateY(a); vein.rotateZ(roll);
      veins.push(K.part(vein, r() < .5 ? P.glowTeal : P.glowCyan, { pos: [x, y, z] }));
    }
  }

  /* glowing fruit hanging among the leaves */
  [[14, 190, -8, P.glowMagenta], [-6, 205, 10, P.glowLime], [28, 176, 4, P.glowMagenta]].forEach(function (f) {
    fruit.push(K.part(K.sphere(4.5, 6, 4), f[3], { pos: [f[0], f[1], f[2]], jitter: .05 }));
  });

  /* ---- assemble ---- */
  g.add(K.mesh(stone, r));
  g.add(K.mesh(dark, r));
  g.add(K.mesh(moss, r));
  g.add(K.mesh(wood, r));
  g.add(J.leafMesh(leaves, r));
  g.add(J.leafMesh(vLeaves, r));
  g.add(J.leafMesh(veins, r, true));
  g.add(K.mesh(fruit, r, true));
  var eyes = K.mesh(glowEyes, r, true);
  eyes.userData.update = function (t) {                      /* slow eye breathing, keeps the eyes anchored in place */
    var s = 1 + .06 * Math.sin(t * 2.2);
    eyes.scale.setScalar(s);
    eyes.position.set(0, -(s - 1) * 12, -(s - 1) * 52);
  };
  g.add(eyes);
  return g;
} });
