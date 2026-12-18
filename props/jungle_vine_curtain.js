(window.JungleProps = window.JungleProps || []).push({ id: 'vine_curtain', cat: 'hang', size: 170, build: function (T, r) {
  var K = SkyPropKit, J = JungleKit, P = J.PAL, g = new T.Group();
  var N = 10, W = 120, leaves = [], stems = [], buds = [];
  var leafCols = [P.leafDeep, P.leaf, P.leafLight, P.leafTeal, P.fern];
  function pickCol() {
    var a = leafCols[Math.floor(r() * leafCols.length)], b = leafCols[Math.floor(r() * leafCols.length)], k = r();
    return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  }
  for (var i = 0; i < N; i++) {
    var x = -W / 2 + W * (i / (N - 1)) + (r() - .5) * 10, z = (r() - .5) * 14;
    var H = 130 + r() * 40, sw = (8 + r() * 10) * (r() < .5 ? -1 : 1);
    var pts = [
      [x, 2, z],
      [x + sw * .6, -H * .33, z + (r() - .5) * 10],
      [x - sw * .4, -H * .66, z + (r() - .5) * 10],
      [x + sw * .3, -H, z + (r() - .5) * 6]
    ];
    var curve = new T.CatmullRomCurve3(pts.map(function (a) { return new T.Vector3(a[0], a[1], a[2]); }));
    var L = curve.getLength();
    /* stem tube + heart leaves every L/5.5 (gives 4 leaves per liana) */
    var v = J.vine(pts, 1.5 + r() * .6, { segs: 8, radial: 4, leafEvery: L / 5.5, leafLen: 20 + r() * 10, leafShape: 'heart', rnd: r });
    stems.push(K.part(v.stem, [.05, .13, .08], { jitter: .1 }));
    for (var j = 0; j < v.leaves.length; j++) leaves.push(K.part(v.leaves[j], pickCol(), { jitter: .12 }));
    /* glowing bud at the tip */
    var tip = curve.getPointAt(1);
    buds.push(K.part(K.octa(2.6 + r() * .6), r() < .5 ? P.glowCyan : P.glowLime, { pos: [tip.x, tip.y - 3, tip.z], scale: [.8, 1.5, .8] }));
  }
  g.add(K.mesh(stems, r));
  g.add(J.leafMesh(leaves, r));
  var bm = J.leafMesh(buds, r, true);
  bm.userData.update = function (t) { bm.scale.setScalar(1 + .04 * Math.sin(t * 1.6)); };
  g.add(bm);
  return g;
} });
