(window.JungleProps = window.JungleProps || []).push({ id: 'flower_vines', cat: 'hang', size: 150, build: function (T, r) {
  var K = SkyPropKit, J = JungleKit, P = J.PAL, g = new T.Group();
  var N = 6, W = 110, stems = [], leaves = [], flowers = [], nectar = [], veins = [];
  var leafCols = [P.leafDeep, P.leaf, P.leafLight, P.leafTeal, P.fern];
  var flowerCols = [P.flowerOrange, P.flowerPink, P.flowerPink, P.flowerOrange];
  function pickCol() {
    var a = leafCols[Math.floor(r() * leafCols.length)], b = leafCols[Math.floor(r() * leafCols.length)], k = r();
    return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  }
  for (var i = 0; i < N; i++) {
    /* origin is the top: strands hang from y=0 down to about -H */
    var x = -W / 2 + W * (i / (N - 1)) + (r() - .5) * 12, z = (r() - .5) * 16;
    var H = 95 + r() * 50, sw = (7 + r() * 9) * (r() < .5 ? -1 : 1);
    var pts = [
      [x, 3, z],
      [x + sw * .5, -H * .3, z + (r() - .5) * 10],
      [x - sw * .35, -H * .65, z + (r() - .5) * 10],
      [x + sw * .25, -H, z + (r() - .5) * 6]
    ];
    var curve = new T.CatmullRomCurve3(pts.map(function (a) { return new T.Vector3(a[0], a[1], a[2]); }));
    var L = curve.getLength();
    /* woody stem with heart leaves along it, plus a few trumpet flowers hanging off the strand */
    var v = J.vine(pts, 1.3 + r() * .5, { segs: 10, radial: 4, leafEvery: L / 4.5, leafLen: 16 + r() * 8, leafShape: 'heart', rnd: r });
    stems.push(K.part(v.stem, [.06, .15, .09], { jitter: .1 }));
    for (var j = 0; j < v.leaves.length; j++) leaves.push(K.part(v.leaves[j], pickCol(), { jitter: .12 }));
    /* trumpet flowers at 2 points along the strand, mouth pointing outward and down */
    for (var f = 0; f < 2; f++) {
      var t = .35 + f * .3 + r() * .08, P0 = curve.getPointAt(t), side = (f === 0 ? 1 : -1) * (r() < .5 ? 1 : -1);
      var fc = flowerCols[Math.floor(r() * flowerCols.length)];
      var tube = K.cyl(.35, 1.9, 4.6, 6);
      /* tip the trumpet outward and down; mouth faces away from the strand */
      flowers.push(K.part(tube, fc, { pos: [P0.x + side * 1.6, P0.y - 1.2, P0.z + .6], rot: [0, 0, side * (Math.PI / 2 - .45)], jitter: .1 }));
      nectar.push(K.part(K.octa(.9 + r() * .3), r() < .5 ? P.glowGold : P.glowMagenta, { pos: [P0.x + side * 3.3, P0.y - 2.1, P0.z + .6], scale: [1, .6, 1] }));
    }
    /* glowing spore-tip at the lower end, with a vein strip laid over the lowest leaf */
    var tip = curve.getPointAt(1);
    nectar.push(K.part(K.octa(1.8 + r() * .5), r() < .5 ? P.glowCyan : P.glowLime, { pos: [tip.x, tip.y - 2.5, tip.z], scale: [.7, 1.6, .7] }));
    var vein = J.leaf(12, 1.1, { shape: 'blade', segs: 3, fold: .05, droop: .4 });
    vein.rotateY(r() * 6.28); vein.translate(tip.x, tip.y - 1, tip.z);
    veins.push(K.part(vein, P.glowTeal, { }));
  }
  g.add(K.mesh(stems, r));
  g.add(J.leafMesh(leaves, r));
  g.add(K.mesh(flowers, r));
  var nm = J.leafMesh(nectar.concat(veins), r, true);
  nm.userData.update = function (t) { nm.scale.setScalar(1 + .04 * Math.sin(t * 1.4)); };
  g.add(nm);
  return g;
} });
