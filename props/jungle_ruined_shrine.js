(window.JungleProps = window.JungleProps || []).push({ id: 'ruined_shrine', cat: 'ground', size: 260, build: function (T, r) {
  var K = SkyPropKit, J = JungleKit, P = J.PAL, g = new T.Group();
  var stone = [], wood = [], leaves = [], glowParts = [], glowLeaves = [];
  var shapes = ['lance', 'heart', 'oval'];
  function lerp(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function pickLeaf() { return lerp(r() < .3 ? P.leafTeal : P.leafDeep, P.leafLight, r() * .9); }
  /* leaf geometry sprouting from base, pointing outward at azimuth a and elevation up; lift offsets along the face normal */
  function leafGeo(base, a, up, len, wid, shape, lift) {
    var lg = J.leaf(len, wid, { shape: shape, segs: 6, fold: .3, droop: .5 + r() * .4, curl: (r() - .5) * .3 });
    lg.translate(0, 0, lift || 0);
    lg.rotateZ(-(Math.PI / 2 - up)); lg.rotateY(a); lg.translate(base[0], base[1], base[2]);
    return lg;
  }

  /* stepped base */
  stone.push(K.part(K.cyl(190, 200, 40, 8), P.stone, { pos: [0, 20, 0], rot: [0, .2, 0], jitter: .12 }));
  stone.push(K.part(K.cyl(150, 165, 40, 8), P.stoneDark, { pos: [0, 60, 0], rot: [0, .6, 0], jitter: .12 }));
  stone.push(K.part(K.cyl(115, 125, 36, 8), P.stone, { pos: [0, 98, 0], rot: [0, .1, 0], jitter: .12 }));
  stone.push(K.part(K.cyl(88, 90, 8, 8), P.stoneDark, { pos: [0, 120, 0], jitter: .1 }));

  /* central block with a chipped top */
  stone.push(K.part(K.box(110, 80, 110), P.stone, { pos: [0, 164, 0], jitter: .12 }));
  stone.push(K.part(K.box(54, 12, 44), P.stoneDark, { pos: [-22, 210, -16], rot: [0, .3, .12], jitter: .12 }));

  /* four pillars: two intact with capitals, two snapped with jagged tops */
  [[-75, -45, 1], [75, -45, 1], [-75, 45, 0], [75, 45, 0]].forEach(function (p) {
    if (p[2]) {
      stone.push(K.part(K.cyl(12, 14, 120, 6), P.stone, { pos: [p[0], 184, p[1]], jitter: .12 }));
      stone.push(K.part(K.box(30, 8, 30), P.stoneDark, { pos: [p[0], 248, p[1]], jitter: .1 }));
    } else {
      stone.push(K.part(K.cyl(12, 14, 50, 6), P.stone, { pos: [p[0], 149, p[1]], jitter: .12 }));
      stone.push(K.part(K.cone(12, 22, 6), P.stoneDark, { pos: [p[0] + 2, 185, p[1]], rot: [.3, 0, .2], jitter: .12 }));
    }
  });

  /* buttress roots spreading out from the base */
  for (var i = 0; i < 5; i++) {
    var a = i / 5 * 6.283 + r() * .4, rad = 175;
    wood.push(K.part(K.cone(14, 90, 6), P.root, { pos: [Math.cos(a) * rad, 10, -Math.sin(a) * rad], rot: [0, a, Math.PI / 2 - .15], jitter: .1 }));
  }
  /* mossy boulders at the foot */
  for (i = 0; i < 2; i++) {
    a = i * 3.1 + .7 + r() * .5;
    stone.push(K.part(K.rock(16, r, .5), P.stoneDark, { pos: [Math.cos(a) * 215, 6, -Math.sin(a) * 215], rot: [0, r() * 3, 0], jitter: .1 }));
  }

  /* vines swallowing the shrine */
  var vines = [
    [[-80, 250, -42], [-88, 200, -40], [-84, 150, -48], [-70, 110, -50], [-50, 60, -40], [-40, 10, -30]],
    [[70, 230, 50], [78, 190, 58], [64, 140, 62], [60, 90, 64], [58, 40, 60], [66, 6, 70]],
    [[-30, 225, -60], [0, 215, -64], [30, 222, -58], [50, 200, -52]]
  ];
  var fruitAt = [];
  vines.forEach(function (pts, vi) {
    var v = J.vine(pts, vi === 2 ? 2.8 : 3.5, { segs: 10, radial: 4, leafEvery: 50, leafLen: 26, leafShape: 'heart', rnd: r });
    wood.push(K.part(v.stem, P.root, { jitter: .1 }));
    v.leaves.forEach(function (l) { leaves.push(K.part(l, pickLeaf(), { jitter: .12 })); });
    if (vi < 2) fruitAt.push(pts[2]);
  });

  /* ruined crown: a fern frond on the platform */
  leaves.push(K.part(J.frond(120, 5, 34, { arch: .9 }), P.fern, { pos: [-10, 124, 70], jitter: .12 }));

  /* leaf ring hanging over the step edges, with glowing midrib veins on a few */
  for (i = 0; i < 9; i++) {
    a = i / 9 * 6.283 + r() * .35;
    var rd = 150 + r() * 40, base = [Math.cos(a) * rd, 70 + r() * 50, -Math.sin(a) * rd];
    var up = .2 + r() * .5, len = 80 + r() * 30, wid = 40 + r() * 16;
    leaves.push(K.part(leafGeo(base, a, up, len, wid, shapes[i % 3], 0), pickLeaf(), { jitter: .12 }));
    if (i % 4 === 0) glowLeaves.push(K.part(leafGeo(base, a, up, len * .8, 4, 'blade', 1.2), P.glowTeal));
  }

  /* glowing spore fruit on the vines */
  fruitAt.forEach(function (p) { glowParts.push(K.part(K.sphere(5, 6, 4), P.glowMagenta, { pos: p })); });

  /* glowing glyph band carved into the block front (z = 55 face) */
  for (var k = -3; k <= 3; k++) {
    glowParts.push(K.part(K.box(9, 9, 2), k % 2 ? P.glowCyan : P.glowTeal, { pos: [k * 16, 164, 56.5] }));
  }
  glowParts.push(K.part(K.box(112, 2.5, 2), P.glowTeal, { pos: [0, 140, 56.5] }));
  glowParts.push(K.part(K.box(112, 2.5, 2), P.glowTeal, { pos: [0, 190, 56.5] }));

  g.add(K.mesh(stone, r));
  g.add(K.mesh(wood, r));
  g.add(J.leafMesh(leaves, r));
  g.add(J.leafMesh(glowLeaves, r, true));
  g.add(K.mesh(glowParts, r, true));
  return g;
} });
