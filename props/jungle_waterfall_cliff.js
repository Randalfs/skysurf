(window.JungleProps = window.JungleProps || []).push({ id: 'waterfall_cliff', cat: 'far', size: 120, build: function (T, r) {
  var K = SkyPropKit, J = JungleKit, P = J.PAL, g = new T.Group();
  var stone = [], ledges = [], leafParts = [], veinParts = [], glowParts = [], mistParts = [], vineStems = [], vineLeaves = [];
  var leafCols = [P.leafDeep, P.leaf, P.leafLight, P.leafTeal, P.fern, P.moss];
  function pick() { return leafCols[Math.floor(r() * leafCols.length)]; }
  function mix(A, B, t) { return [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t]; }
  /* leaf-local geometry (base at origin, +Y blade, +Z face): rotate, spin, move into place */
  function place(geo, x, y, z, az, tilt) { geo.rotateX(tilt); geo.rotateY(az); geo.translate(x, y, z); return geo; }

  /* ---- cliff body: a big dark wall with two shoulders and a broken top ridge ---- */
  stone.push(K.part(K.rock(60, r, .3), P.stoneDark, { pos: [0, 30, 0], scale: [1.35, 1.05, .55], jitter: .1 }));
  stone.push(K.part(K.rock(36, r, .35), P.stone, { pos: [-46, 18, 6], scale: [1, 1.1, .6], jitter: .12 }));
  stone.push(K.part(K.rock(30, r, .35), P.stone, { pos: [42, 14, 4], scale: [1, 1, .6], jitter: .12 }));
  stone.push(K.part(K.rock(18, r, .3), P.stoneDark, { pos: [-14, 80, -4], scale: [1.2, .8, .9], jitter: .1 }));

  /* moss-covered ledges across the face */
  var ledgeSpec = [[-30, 58, 34], [22, 44, 36], [-12, 24, 35], [34, 74, 30]];
  ledgeSpec.forEach(function (s) {
    ledges.push(K.part(K.ico(9, 0), mix(P.moss, P.fern, r()), { pos: [s[0], s[1], s[2]], scale: [2.4, .35, .8], jitter: .15 }));
  });

  /* ---- waterfall: pale teal glowing strip with a bright core, lip and plunge pool ---- */
  var wx = -6;
  glowParts.push(K.part(K.box(4.5, 74, 1.2), [.42, 1.2, 1.2], { pos: [wx, 50, 33] }));
  glowParts.push(K.part(K.box(1.4, 74, 1.4), [.8, 1.6, 1.5], { pos: [wx + .5, 50, 33.5] }));
  glowParts.push(K.part(K.box(2.2, 58, .6), [.5, 1.3, 1.35], { pos: [wx + 8, 46, 33] }));
  ledges.push(K.part(K.box(10, 2.5, 5), P.stone, { pos: [wx, 87, 31], jitter: .1 }));
  glowParts.push(K.part(K.cyl(12, 13, .8, 10), [.2, .75, .72], { pos: [wx, 1, 36] }));

  /* plunge-pool mist: flattened low-poly puffs hugging the base */
  for (var i = 0; i < 7; i++) {
    mistParts.push(K.part(K.ico(8 + r() * 5, 0), [.36, .85, .84], { pos: [wx + (r() - .5) * 44, 4 + r() * 5, 34 + r() * 10], scale: [2.2, .45, 1], rot: [0, r() * 6.28, 0] }));
  }

  /* ---- layered jungle canopy draping over the top ridge and the face ---- */
  var sh = ['lance', 'oval', 'heart'];
  for (i = 0; i < 26; i++) {
    var x = -70 + r() * 140, y = 84 + r() * 16, z = -10 + r() * 30;
    var len = 14 + r() * 10, shape = sh[Math.floor(r() * 3)];
    var lg = J.leaf(len, len * (shape === 'heart' ? .8 : .34), { shape: shape, segs: 3, fold: .25 + r() * .2, droop: .8 + r() * .5, curl: (r() - .5) * .5, holes: shape === 'heart' ? 2 : 0 });
    var geo = place(lg, x, y, z, r() * 6.28, 1.6 + r() * .7);
    leafParts.push(K.part(geo, pick(), { jitter: .13 }));
    if (i % 4 === 0) {
      var vg = J.leaf(len * .75, .25, { shape: 'blade', segs: 2, fold: 0, droop: .3 });
      veinParts.push(K.part(place(vg, x, y + .1, z, r() * 6.28, 1.6), r() < .5 ? P.glowTeal : P.glowCyan));
    }
  }
  /* lower canopy fringe over the ledges */
  for (i = 0; i < 6; i++) {
    var lx = ledgeSpec[i % ledgeSpec.length][0] + (r() - .5) * 12, ly = ledgeSpec[i % ledgeSpec.length][1] + 4, lz = ledgeSpec[i % ledgeSpec.length][2] + 2;
    var fl = J.leaf(12, 4, { shape: 'blade', segs: 3, fold: .2, droop: 1 + r() * .4 });
    leafParts.push(K.part(place(fl, lx, ly, lz, r() * 6.28, 1.9), mix(P.leaf, P.leafLight, r()), { jitter: .12 }));
  }

  /* ---- hanging vines down the cliff face with small leaves ---- */
  for (i = 0; i < 3; i++) {
    var vx = [-40, 8, 40][i] + (r() - .5) * 6, pts = [[vx, 92, 26], [vx + (r() - .5) * 4, 62, 34], [vx + (r() - .5) * 6, 30, 36], [vx + (r() - .5) * 4, 8, 37]];
    var vine = J.vine(pts, .3, { segs: 6, radial: 3, leafEvery: 12, leafLen: 5, leafShape: 'heart', rnd: r });
    vineStems.push(K.part(vine.stem, P.leaf, { jitter: .1 }));
    vine.leaves.forEach(function (lf) { vineLeaves.push(K.part(lf, pick(), { jitter: .12 })); });
  }

  /* ---- assemble ---- */
  g.add(K.mesh(stone, r));
  g.add(K.mesh(ledges, r));
  g.add(J.leafMesh(leafParts, r));
  g.add(K.mesh(vineStems, r));
  g.add(J.leafMesh(vineLeaves, r));
  g.add(J.leafMesh(veinParts, r, true));
  g.add(K.mesh(glowParts, r, true));
  g.add(K.mesh(mistParts, r, true));
  return g;
} });
