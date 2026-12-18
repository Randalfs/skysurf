(window.JungleProps = window.JungleProps || []).push({ id: 'giant_kapok', cat: 'tree', size: 34, build: function (T, r) {
  var K = SkyPropKit, J = JungleKit, P = J.PAL, g = new T.Group();
  var H = 30, leafParts = [], woodParts = [], glowParts = [];
  var cols = [P.leafDeep, P.leaf, P.leafLight, P.leafTeal, P.fern, P.moss];
  function pick() { return cols[Math.floor(r() * cols.length)]; }

  /* ---- tapered, slightly bent trunk: 4 stacked radial-7 segments ---- */
  var cx = 0, cz = 0, y = 0, segH = H * .205;
  for (var i = 0; i < 4; i++) {
    var bx = (r() - .5) * .14, bz = (r() - .5) * .14, rb = 1.9 - i * .16, rt = rb - .16;
    woodParts.push(K.part(K.cyl(rt, rb, segH, 7), P.bark, { pos: [cx, y + segH / 2, cz], rot: [bx, 0, bz], jitter: .1 }));
    cx += Math.sin(bz) * segH; cz += Math.sin(bx) * segH; y += segH;
  }
  var topX = cx, topY = y, topZ = cz;
  /* moss rings on the lower trunk */
  for (i = 0; i < 2; i++) woodParts.push(K.part(K.cyl(1.95, 1.95, .5, 7), P.moss, { pos: [0, 1.5 + i * 4.2, 0], jitter: .15 }));

  /* ---- buttress roots: flattened cones splaying out from the base ---- */
  for (i = 0; i < 8; i++) {
    var a = i / 8 * 6.2832 + r() * .3, rd = 5.2 + r() * .6, ry = Math.PI - a;
    woodParts.push(K.part(K.cone(1.6, 8, 6), P.root, { pos: [Math.cos(a) * rd, 1.6, Math.sin(a) * rd], rot: [0, ry, Math.PI / 2], scale: [1, 1, .45], jitter: .12 }));
  }

  /* ---- layered canopy: skirt, middle, crown of leaf blades (no boxes or spheres) ---- */
  function leafAt(x, yy, z, len, tilt, yaw) {
    var sh = ['lance', 'oval', 'heart'][Math.floor(r() * 3)];
    var lg = J.leaf(len, len * (sh === 'heart' ? .8 : .32), { shape: sh, segs: 4, fold: .25 + r() * .2, droop: .7 + r() * .6, curl: (r() - .5) * .5, holes: sh === 'heart' ? 2 : 0 });
    lg.rotateX(-tilt); lg.rotateY(yaw); lg.translate(x, yy, z);
    leafParts.push(K.part(lg, pick(), { jitter: .13 }));
    return { x: x, y: yy, z: z };
  }
  var cy = topY, lastPos = [];
  var layers = [
    { n: 12, rad: 4.5, dy: -3, len: 11, tilt: 1.2, tv: .3 },
    { n: 12, rad: 3.0, dy: -.5, len: 10, tilt: .8, tv: .4 },
    { n: 6, rad: 1.2, dy: 2.5, len: 7.5, tilt: .3, tv: .4 }
  ];
  layers.forEach(function (L, li) {
    for (var k = 0; k < L.n; k++) {
      var a2 = k / L.n * 6.2832 + r() * .35, rr = L.rad * (.8 + r() * .4);
      var p = leafAt(topX + Math.cos(a2) * rr, cy + L.dy + (r() - .5) * 1.2, topZ + Math.sin(a2) * rr, L.len * (.85 + r() * .3), L.tilt + (r() - .5) * L.tv, -(a2 + Math.PI / 2));
      if (li === 1 && k % 2 === 0) lastPos.push(p);
    }
  });

  /* glowing veins laid over some middle-layer leaves */
  for (i = 0; i < lastPos.length; i++) {
    var vp = lastPos[i], vg = J.leaf(7, .28, { shape: 'blade', segs: 2, fold: 0, droop: .4 });
    vg.rotateX(-.8); vg.rotateY(-Math.atan2(vp.z - topZ, vp.x - topX) - Math.PI / 2); vg.translate(vp.x, vp.y + .08, vp.z);
    glowParts.push(K.part(vg, i % 2 ? P.glowTeal : P.glowCyan));
  }
  /* glowing fruit hanging under the skirt */
  for (i = 0; i < 8; i++) {
    var fa = i / 8 * 6.2832 + r() * .4, fr = 10 + r() * 3;
    glowParts.push(K.part(K.ico(.4, 0), r() < .5 ? P.glowLime : P.glowGold, { pos: [topX + Math.cos(fa) * fr, cy - 5 - r() * 2, topZ + Math.sin(fa) * fr] }));
  }

  /* ---- hanging lianas: bent tubes from the canopy rim down to the ground ---- */
  for (i = 0; i < 5; i++) {
    var va = i / 5 * 6.2832 + r() * .5, vr = 7 + r() * 3.5, pts = [];
    for (var k2 = 0; k2 < 4; k2++) {
      var t = k2 / 3, ang = va + Math.sin(t * 3 + i) * .2, rad = vr * (1 + .12 * Math.sin(t * 5 + i));
      var yy = cy - 1 - t * (cy - 1.5);
      pts.push([topX + Math.cos(ang) * rad, yy, topZ + Math.sin(ang) * rad]);
    }
    var v = J.vine(pts, .13, { segs: 8, radial: 3, leafEvery: 6, leafLen: 1.6, leafShape: 'heart', rnd: r });
    woodParts.push(K.part(v.stem, P.root, { jitter: .08 }));
    v.leaves.forEach(function (lg) { leafParts.push(K.part(lg, pick(), { jitter: .12 })); });
    var end = pts[pts.length - 1];
    glowParts.push(K.part(K.ico(.18, 0), P.glowCyan, { pos: [end[0], end[1] - .2, end[2]] }));
  }

  g.add(K.mesh(woodParts, r));
  g.add(J.leafMesh(leafParts, r));
  g.add(J.leafMesh(glowParts, r, true));
  return g;
} });
