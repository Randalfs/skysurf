(window.JungleProps = window.JungleProps || []).push({ id: 'reed_clump', cat: 'ground', size: 260, build: function (T, r) {
  var K = SkyPropKit, J = JungleKit, P = J.PAL, g = new T.Group();
  var TAU = 6.2832;
  function mix(c1, c2, t) { return [c1[0] + (c2[0] - c1[0]) * t, c1[1] + (c2[1] - c1[1]) * t, c1[2] + (c2[2] - c1[2]) * t]; }
  var stalks = [], blades = [], heads = [], glowParts = [], glowLeaves = [];
  var N = 9;
  for (var i = 0; i < N; i++) {
    var a = r() * TAU, rad = 6 + r() * 36, H = 190 + r() * 70, lean = .08 + r() * .12, sc = .85 + r() * .3;
    var bx = Math.cos(a) * rad, bz = Math.sin(a) * rad;
    var stalkCol = mix(P.fern, P.leafLight, r() * .6);
    /* tapered, slightly bent reed stalk: small X/Z tilt toward direction a */
    stalks.push(K.part(K.cyl(.9 * sc, .35 * sc, H, 5), stalkCol, { pos: [bx, H / 2, bz], rot: [lean * Math.sin(a), 0, -lean * Math.cos(a)], jitter: .1 }));
    /* umbrella head at the top of the stalk */
    var tx = bx + H / 2 * lean * Math.cos(a), ty = H, tz = bz + H / 2 * lean * Math.sin(a);
    var rays = 6 + (i % 2);
    for (var k = 0; k < rays; k++) {
      var ray = J.leaf(55 + r() * 30, 5 + r() * 2, { shape: 'blade', segs: 2, fold: .1, droop: .9 });
      ray.rotateX(-1 - r() * .3); ray.rotateY(k / rays * TAU + r() * .5); ray.translate(tx, ty, tz);
      heads.push(K.part(ray, mix(P.leafTeal, P.leafLight, r() * .5), { jitter: .12 }));
      if (k === 0) {
        /* bright vein-lit ray tip */
        var vein = J.leaf(50, 1.4, { shape: 'blade', segs: 2, fold: .05, droop: .9 });
        vein.rotateX(-1.2); vein.rotateY(r() * TAU); vein.translate(tx, ty, tz);
        glowLeaves.push(vein);
      }
    }
    /* glowing seed tip cluster */
    glowParts.push(K.part(K.ico(3.2 * sc, 0), r() < .5 ? P.glowLime : P.glowCyan, { pos: [tx, ty + 3, tz] }));
    glowParts.push(K.part(K.ico(2, 0), P.glowGold, { pos: [tx + 2, ty + 6, tz - 2] }));
    /* two long grass-like basal blades per stalk, leaning outward */
    for (var j = 0; j < 2; j++) {
      var ang = a + (r() - .5) * 1.2, bl = J.leaf(120 + r() * 60, 8 + r() * 3, { shape: 'blade', segs: 4, fold: .3, droop: .6 });
      bl.rotateX(-.25 - r() * .2); bl.rotateY(ang); bl.translate(bx + (r() - .5) * 8, 0, bz + (r() - .5) * 8);
      blades.push(K.part(bl, mix(P.leafDeep, P.leaf, r()), { jitter: .12 }));
    }
  }
  g.add(K.mesh(stalks, r));
  g.add(J.leafMesh(blades, r));
  g.add(J.leafMesh(heads, r));
  g.add(K.mesh(glowParts, r, true));
  g.add(J.leafMesh(glowLeaves.map(function (geo) { return K.part(geo, P.glowTeal); }), r, true));
  return g;
} });
