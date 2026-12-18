(window.JungleProps = window.JungleProps || []).push({ id: 'lotus_pond', cat: 'ground', size: 130, build: function (T, r) {
  var K = SkyPropKit, J = JungleKit, P = J.PAL, g = new T.Group();
  var R = 70, i, k, a, d, len, geo, h, sx, sz, sc, n, idx, outer, plen, pw, tilt, yaw, pg;
  var water = [], shelf = [], glowRing = [], stones = [], pads = [], stems = [], petals = [], centres = [], reeds = [], heads = [], spores = [];

  /* dark pond body + lighter shelf + bioluminescent rim */
  water.push(K.part(K.cyl(R, R, 2, 16), [.03, .09, .1], { pos: [0, -1, 0], jitter: .06 }));
  shelf.push(K.part(K.cyl(R * .8, R * .8, .6, 14), [.05, .18, .17], { pos: [0, .3, 0], jitter: .1 }));
  g.add(K.mesh(water.concat(shelf), r));
  glowRing.push(K.part(K.torus(R * .97, 1.0, 3, 24), P.glowCyan, { pos: [0, 1, 0], rot: [Math.PI / 2, 0, 0] }));
  g.add(K.mesh(glowRing, r, true));

  /* mossy rim stones */
  for (i = 0; i < 3; i++) {
    a = i / 3 * 6.283 + r() * .6;
    stones.push(K.part(K.rock(6 + r() * 4, r, .45), r() < .5 ? P.moss : P.stone, { pos: [Math.cos(a) * R * .96, 1.5, Math.sin(a) * R * .96], rot: [0, r() * 6.28, 0], scale: [1, .6 + r() * .3, 1], jitter: .12 }));
  }
  g.add(K.mesh(stones, r));

  /* round lily pads lying flat on the water (leaf blade rotated into the XZ plane) */
  for (i = 0; i < 6; i++) {
    a = r() * 6.283; d = Math.sqrt(r()) * R * .72; len = 20 + r() * 16;
    geo = J.leaf(len, len, { shape: 'round', segs: 8, fold: .12, droop: 0 });
    geo.translate(0, -len / 2, 0);
    pads.push(K.part(geo, r() < .6 ? P.leaf : (r() < .5 ? P.leafTeal : P.leafDeep), { pos: [Math.cos(a) * d, 1.2 + r() * .6, Math.sin(a) * d], rot: [-Math.PI / 2 + (r() - .5) * .3, 0, (r() - .5) * .3], jitter: .14 }));
  }
  g.add(J.leafMesh(pads, r));

  /* three lotus plants: stem, two petal rings (glowing), glowing seed centre */
  var spots = [[-22, 10, .9], [18, -16, 1], [4, 30, .8]];
  for (i = 0; i < 3; i++) {
    sx = spots[i][0]; sz = spots[i][1]; sc = spots[i][2]; h = (58 + r() * 22) * sc;
    stems.push(K.part(K.cyl(.9, 1.3, h, 5), P.leafLight, { pos: [sx, h / 2 + 1, sz], jitter: .1 }));
    for (k = 0; k < 9; k++) {
      outer = k < 5; n = outer ? 5 : 4; idx = outer ? k : k - 5;
      plen = (outer ? 34 : 24) * sc; pw = (outer ? 20 : 14) * sc;
      tilt = outer ? -.8 : -.28; yaw = idx / n * 6.283 + (outer ? 0 : .4) + r() * .2;
      pg = J.leaf(plen, pw, { shape: 'oval', segs: 4, fold: .35, droop: 0 });
      pg.rotateX(tilt); pg.rotateY(yaw);
      petals.push(K.part(pg, outer ? P.glowMagenta : P.glowGold, { pos: [sx, h + 1, sz], jitter: .1 }));
    }
    centres.push(K.part(K.ico(4, 0), P.glowLime, { pos: [sx, h + 3, sz] }));
  }
  g.add(K.mesh(stems, r));
  g.add(J.leafMesh(petals, r, true));
  g.add(K.mesh(centres, r, true));

  /* reeds and cattails around the rim */
  for (i = 0; i < 8; i++) {
    a = i / 8 * 6.283 + r() * .5; d = R * (.78 + r() * .18); len = 90 + r() * 45;
    geo = J.leaf(len, 5 + r() * 3, { shape: 'blade', segs: 5, fold: .2, droop: .35 + r() * .3 });
    geo.rotateX(-(.05 + r() * .12)); geo.rotateY(a);
    reeds.push(K.part(geo, r() < .5 ? P.fern : P.leafLight, { pos: [Math.cos(a) * d, .5, Math.sin(a) * d], jitter: .12 }));
    if (i % 3 === 0) heads.push(K.part(K.cyl(1.8, 1.8, 13, 6), P.root, { pos: [Math.cos(a) * d, .5 + len * .78, Math.sin(a) * d], jitter: .1 }));
  }
  g.add(J.leafMesh(reeds, r));
  g.add(K.mesh(heads, r));

  /* floating bioluminescent spores over the water */
  for (i = 0; i < 3; i++) {
    a = r() * 6.283; d = Math.sqrt(r()) * R * .55;
    spores.push(K.part(K.ico(2.2, 0), P.glowTeal, { pos: [Math.cos(a) * d, 20 + r() * 30, Math.sin(a) * d] }));
  }
  g.add(K.mesh(spores, r, true));

  return g;
} });
