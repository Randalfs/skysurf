(window.JungleProps = window.JungleProps || []).push({ id: 'giant_mushrooms', cat: 'ground', size: 260, build: function (T, r) {
  var K = SkyPropKit, J = JungleKit, P = J.PAL, g = new T.Group();
  var stems = [], caps = [], gills = [], spots = [], moss = [], leaves = [], veins = [], rocks = [];
  var n = 4 + Math.floor(r() * 3); /* 4-6 mushrooms */

  /* ribbed cap: cylinder with radial ribs baked into vertex radius */
  function ribbedCap(R, H) {
    var geo = K.cyl(R * .62, R, H, 12), Pos = geo.attributes.position;
    for (var v = 0; v < Pos.count; v++) {
      var x = Pos.getX(v), z = Pos.getZ(v), a = Math.atan2(z, x), k = 1 + .1 * Math.sin(a * 6);
      Pos.setX(v, x * k); Pos.setZ(v, z * k);
    }
    geo.computeVertexNormals();
    return geo;
  }

  for (var i = 0; i < n; i++) {
    var a = (i / n) * 6.283 + r() * .6, d = 18 + r() * 55, bx = Math.cos(a) * d, bz = Math.sin(a) * d;
    var h = 120 + r() * 110, capR = 34 + r() * 26, capH = 16 + r() * 8;
    var lean = (r() - .5) * .22, segN = 2, segH = h / segN, theta = 0, cx = bx, cy = 0;
    var stemCol = r() < .5 ? P.barkWet : P.stoneDark;

    /* bent stem: stacked tapered segments, each tilted a bit more */
    for (var s = 0; s < segN; s++) {
      theta += lean * (s + 1) * .5;
      var rt = 8 - s * 2.4, rb = 9 - s * 2.4, dx = -Math.sin(theta), dy = Math.cos(theta);
      var mx = cx + dx * segH * .5, my = cy + dy * segH * .5;
      stems.push(K.part(K.cyl(rt, rb, segH * 1.02, 8), stemCol, { pos: [mx, my, bz], rot: [0, 0, theta], jitter: .1 }));
      cx += dx * segH; cy += dy * segH;
    }

    /* glowing gills under the cap (thin disc) and the ribbed cap itself */
    gills.push(K.part(K.cyl(capR * .66, capR * .5, 2.5, 12), P.glowCyan, { pos: [cx, cy - capH * .35, bz], rot: [0, 0, theta] }));
    caps.push(K.part(ribbedCap(capR, capH), r() < .5 ? P.violet : P.flowerViolet, { pos: [cx, cy + capH * .5, bz], rot: [0, 0, theta], jitter: .14 }));
    /* bioluminescent spore spots on the cap top */
    for (var q = 0; q < 2; q++) {
      var sa = r() * 6.283, sr = capR * (.25 + r() * .3);
      spots.push(K.part(K.ico(2.2 + r() * 1.4, 0), r() < .5 ? P.glowTeal : P.glowMagenta, { pos: [cx + Math.cos(sa) * sr, cy + capH + 1.2, bz + Math.sin(sa) * sr] }));
    }

    /* moss clumps and blades hugging the base */
    for (var m = 0; m < 4; m++) {
      var ma = m / 4 * 6.283 + r() * .8, mlen = 30 + r() * 30;
      var lg = J.leaf(mlen, 14 + r() * 6, { shape: 'blade', segs: 3, fold: .3, droop: .9 + r() * .4 });
      moss.push(K.part(lg, r() < .5 ? P.moss : P.fern, { pos: [bx + Math.cos(ma) * 9, 0, bz + Math.sin(ma) * 9], rot: [(r() - .5) * .3, ma, .25], jitter: .12 }));
    }
    if (i < 2) rocks.push(K.part(K.rock(14, r, .4), P.stone, { pos: [bx, 0, bz], scale: [1.2, .45, 1.2], jitter: .1 }));
  }

  /* a few broad lance leaves lying at the base of the group, with glowing midrib veins */
  for (var L = 0; L < 4; L++) {
    var la = L / 4 * 6.283 + r() * .5, ll = 80 + r() * 40;
    var lf = J.leaf(ll, ll * .32, { shape: 'lance', segs: 5, fold: .3, droop: 1 + r() * .4, curl: .15 });
    lf.rotateY(la); lf.translate(Math.cos(la) * 10, 4, Math.sin(la) * 10);
    leaves.push(K.part(lf, r() < .5 ? P.leaf : P.leafLight, { jitter: .12 }));
    var vn = J.leaf(ll * .92, 3, { shape: 'blade', segs: 4, fold: 0, droop: 1 + r() * .4 });
    vn.rotateY(la); vn.translate(Math.cos(la) * 10, 4.5, Math.sin(la) * 10);
    veins.push(K.part(vn, P.glowTeal, {}));
  }

  g.add(K.mesh(stems, r));
  g.add(K.mesh(rocks, r));
  g.add(J.leafMesh(moss, r));
  g.add(J.leafMesh(leaves, r));
  g.add(K.mesh(caps, r));
  g.add(K.mesh(gills, r, true));
  g.add(K.mesh(spots, r, true));
  g.add(J.leafMesh(veins, r, true));
  return g;
} });
