/* Hanging orchid branch: a bent bark limb with drooping orchid sprays (strap leaves), violet flowers with glowing centres,
   aerial roots and a few cyan bioluminescent tips. Origin at the top of the limb, everything hangs down -Y. */
(window.JungleProps = window.JungleProps || []).push({ id: 'hanging_orchids', cat: 'hang', size: 95, build: function (T, r) {
  var K = SkyPropKit, J = JungleKit, P = J.PAL, g = new T.Group();
  var woodParts = [], leafParts = [], flowerParts = [], glowParts = [], glowLeafParts = [];

  function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function leafColor() {
    var t = r();
    if (t < .3) return mix(P.leafDeep, P.leaf, r());
    if (t < .7) return mix(P.leaf, P.leafLight, r());
    return mix(P.leafTeal, P.leaf, r());
  }

  /* main limb: gently drooping, slightly zig-zagged so it reads as a real branch */
  var bp = [[-74, -4, 6], [-46, -10, -4], [-18, -6, 5], [10, -12, -3], [38, -8, 6], [66, -14, -2]];
  var limb = J.vine(bp, 4.4, { segs: 20, radial: 6 });
  woodParts.push(K.part(limb.stem, P.bark, { jitter: .1 }));

  /* aerial roots dangling from the limb, thin and slightly wavy */
  var rootAt = [1, 3, 5];
  for (var k = 0; k < rootAt.length; k++) {
    var rp = bp[rootAt[k]], dx = (r() - .5) * 4, dz = (r() - .5) * 4, RL = 34 + r() * 14;
    var rpts = [[rp[0], rp[1] - 2, rp[2]], [rp[0] + dx, rp[1] - RL * .4, rp[2] + dz], [rp[0] + dx * 1.5, rp[1] - RL, rp[2] + dz * 1.4]];
    var ro = J.vine(rpts, .8, { segs: 8, radial: 4 });
    woodParts.push(K.part(ro.stem, r() < .5 ? P.root : P.barkWet, { jitter: .12 }));
  }

  /* orchid sprays hanging from four points along the limb */
  var sprayAt = [1, 2, 3, 4];
  for (var s = 0; s < sprayAt.length; s++) {
    var a = bp[sprayAt[s]], dz2 = (r() - .5) * 10, dx2 = (r() - .5) * 8, L = 50 + r() * 26;
    var pts = [
      [a[0], a[1], a[2]],
      [a[0] + dx2 * .5, a[1] - L * .3, a[2] + dz2 * .4],
      [a[0] + dx2, a[1] - L * .66, a[2] + dz2 * .9],
      [a[0] + dx2 * 1.3, a[1] - L, a[2] + dz2 * 1.4]
    ];
    var spray = J.vine(pts, 1.0, { segs: 8, radial: 4, leafEvery: 12, leafLen: 14 + r() * 4, leafShape: 'lance', rnd: r });
    woodParts.push(K.part(spray.stem, P.barkWet, { jitter: .08 }));
    for (var li = 0; li < spray.leaves.length; li++) {
      leafParts.push(K.part(spray.leaves[li], leafColor(), { jitter: .12 }));
    }

    /* violet orchid flowers at the tip and mid-spray, each with a glowing centre */
    var fl = [pts[2], pts[3]];
    for (var f = 0; f < fl.length; f++) {
      var fx = fl[f][0] + (r() - .5) * 3, fy = fl[f][1] - 3, fz = fl[f][2] + 1.5, sc = .85 + r() * .3;
      for (var p = 0; p < 3; p++) {
        var petal = J.leaf(7 * sc, 6.2 * sc, { shape: 'round', segs: 3, fold: .35, droop: .1 });
        petal.rotateX(-.45); petal.rotateZ(p * 2.094 + r() * .3); petal.rotateY(r() * .4);
        petal.translate(fx, fy, fz);
        flowerParts.push(K.part(petal, mix(P.flowerViolet, P.flowerPink, r() * .35), { jitter: .1 }));
      }
      glowParts.push(K.part(K.ico(1.7 * sc, 0), P.glowMagenta, { pos: [fx, fy, fz + 1] }));
    }

    /* cyan bioluminescent tip at the very end of the spray */
    glowParts.push(K.part(K.ico(1.2, 0), r() < .5 ? P.glowCyan : P.glowTeal, { pos: [pts[3][0], pts[3][1] - 2, pts[3][2]] }));

    /* one glowing vein strip along the spray's lowest leaf */
    if (spray.leaves.length) {
      var vein = J.leaf(L * .4, 1.1, { shape: 'blade', segs: 3, fold: 0, droop: .3 });
      vein.translate(pts[2][0], pts[2][1] - 4, pts[2][2] + 1.2);
      glowLeafParts.push(K.part(vein, P.glowLime, {}));
    }
  }

  g.add(K.mesh(woodParts, r));
  g.add(J.leafMesh(leafParts, r));
  g.add(J.leafMesh(flowerParts, r));
  g.add(K.mesh(glowParts, r, true));
  g.add(J.leafMesh(glowLeafParts, r, true));
  return g;
} });
