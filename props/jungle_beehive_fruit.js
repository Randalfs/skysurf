(window.JungleProps = window.JungleProps || []).push({ id: 'beehive_fruit', cat: 'hang', size: 260, build: function (T, r) {
  var K = SkyPropKit, J = JungleKit, P = J.PAL, g = new T.Group();
  var lerp3 = function (a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; };
  var leafCols = [P.leafDeep, P.leaf, P.leafLight, P.leafTeal];
  function leafCol() { var t = r() * 3, i = Math.min(2, Math.floor(t)); return lerp3(leafCols[i], leafCols[i + 1], t - i); }
  var fruitCols = [P.glowMagenta, P.glowLime, P.glowGold, P.glowCyan];
  var wood = [], stems = [], leaves = [], veins = [], fruit = [];

  /* main hanging branch: anchor at origin (top), curls down and out */
  var pts = [[0, 0, 0], [16, -26, 6], [30, -58, 4], [24, -92, -6], [8, -118, -10]];
  var vine = J.vine(pts, 3.4, { segs: 18, radial: 6 });
  wood.push(K.part(vine.stem, P.barkWet, { jitter: .1 }));

  /* moss-covered side twig stubs */
  [[16, -26, 6, 1], [30, -58, 4, -1], [24, -92, -6, 1]].forEach(function (tw) {
    var sd = tw[3];
    stems.push(K.part(K.cyl(.7, 1.6, 20, 6), P.moss, { pos: [tw[0] + sd * 4, tw[1] - 3, tw[2]], rot: [0, 0, -sd * 2.2], jitter: .12 }));
  });

  /* big layered leaves hanging around the branch and the fruit clump */
  var spots = [[16, -26, 6], [30, -58, 4], [24, -92, -6], [8, -118, -10], [2, -40, 3], [20, -70, 0],
    [14, -104, -4], [-2, -18, 4], [34, -40, 8], [-4, -84, -6], [12, -130, -8], [26, -120, -2]];
  spots.forEach(function (p, i) {
    var kind = i % 3, len = 50 + r() * 25, w = len * (kind === 0 ? .5 : .42);
    var shape = kind === 0 ? 'heart' : (kind === 1 ? 'lance' : 'oval');
    var yaw = (i / spots.length) * 6.283 + r() * .5, tilt = .35 + r() * .5;
    var droop = .8 + r() * .5, curl = (r() - .5) * .6, pitch = Math.PI - tilt;
    var lg = J.leaf(len, w, { shape: shape, segs: 7, holes: kind === 0 ? 3 : 0, droop: droop, fold: .3, curl: curl });
    lg.rotateX(pitch); lg.rotateY(yaw); lg.translate(p[0], p[1], p[2]);
    leaves.push(K.part(lg, leafCol(), { jitter: .12 }));

    /* glowing midrib vein on two thirds of the leaves, same pose, lifted off the surface */
    if (i % 3 !== 2) {
      var vn = J.leaf(len * .95, w * .07, { shape: 'oval', segs: 4, droop: droop, fold: 0, curl: curl });
      vn.translate(0, 0, 1.4); vn.rotateX(pitch); vn.rotateY(yaw); vn.translate(p[0], p[1], p[2]);
      veins.push(K.part(vn, r() < .5 ? P.glowTeal : P.glowCyan, { jitter: .05 }));
    }
  });

  /* hanging clump of glowing fruit at the branch tip */
  var c = [8, -118, -10], N = 7;
  for (var i = 0; i < N; i++) {
    var a = i / N * 6.283 + r() * .4, rad = 6 + r() * 5;
    var fx = c[0] + Math.cos(a) * rad * .8, fz = c[2] + Math.sin(a) * rad * .8, fy = c[1] - 8 - r() * 22;
    var fr = 3.2 + r() * 2.2;
    fruit.push(K.part(K.ico(fr, 1), fruitCols[i % fruitCols.length], { pos: [fx, fy, fz], jitter: .06 }));
    /* short stem from the clump down to each fruit */
    var top = fy + fr, h = Math.max(2, c[1] - top);
    stems.push(K.part(K.cyl(.4, .5, h, 4), P.fern, { pos: [(c[0] + fx) / 2, (c[1] + top) / 2, (c[2] + fz) / 2], jitter: .1 }));
  }

  g.add(J.leafMesh(leaves, r));
  g.add(K.mesh(wood, r));
  g.add(K.mesh(stems, r));
  g.add(K.mesh(fruit, r, true));
  g.add(J.leafMesh(veins, r, true));
  return g;
} });
