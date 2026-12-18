(window.JungleProps = window.JungleProps || []).push({ id: 'fern_bed', cat: 'ground', size: 200, build: function (T, r) {
  var K = SkyPropKit, J = JungleKit, P = J.PAL, g = new T.Group();
  var leafParts = [], stemParts = [], mossParts = [], veinParts = [], sporeParts = [];
  var leafCols = [P.leafDeep, P.leaf, P.leafLight, P.leafTeal, P.fern];
  /* place a frond-local geometry: lean outward, rotate to azimuth, move to clump base */
  function place(geo, cx, cz, az, tilt, y0) {
    geo.rotateX(-tilt); geo.rotateY(az); geo.translate(cx, y0, cz); return geo;
  }
  var n = 12 + Math.floor(r() * 7);
  for (var c = 0; c < n; c++) {
    var cx = (r() * 2 - 1) * 240, cz = (r() * 2 - 1) * 110, cr = .8 + r() * .4;
    var nf = 3 + Math.floor(r() * 2), a0 = r() * 6.283;
    /* short petiole stub at the clump base (16 tris) */
    stemParts.push(K.part(K.cyl(1.2, 2.2, 22, 4), P.root, { pos: [cx, 11, cz], rot: [0, a0, 0], jitter: .1 }));
    for (var f = 0; f < nf; f++) {
      var az = a0 + f / nf * 6.283 + (r() - .5) * .7, L = (70 + r() * 50) * cr, W = L * (.22 + r() * .08);
      var tilt = .7 + r() * .5, droop = .9 + r() * .5, y0 = 20 + r() * 4;
      var shape = r() < .3 ? 'lance' : 'blade';
      var lg = J.leaf(L, W, { shape: shape, segs: 3, fold: .3 + r() * .2, droop: droop, curl: r() * .3 });
      leafParts.push(K.part(place(lg, cx, cz, az, tilt, y0), leafCols[Math.floor(r() * leafCols.length)], { jitter: .12 }));
      /* glowing midrib vein on every third clump, first frond only */
      if (f === 0 && c % 3 === 0) {
        var vg = J.leaf(L * .9, W * .14, { shape: 'blade', segs: 3, fold: .05, droop: droop, curl: 0 });
        vg.translate(0, 0, W * .05);
        veinParts.push(K.part(place(vg, cx, cz, az, tilt, y0), P.glowTeal, {}));
      }
    }
    /* glowing spore dot on every fourth clump */
    if (c % 4 === 0) {
      var sr = 1.4 + r() * .6, sd = r() * 6.283, sl = 60 + r() * 30;
      sporeParts.push(K.part(K.octa(sr), r() < .5 ? P.glowCyan : P.glowMagenta, { pos: [cx + Math.cos(sd) * sl * .5, 30 + r() * 10, cz + Math.sin(sd) * sl * .5] }));
    }
  }
  /* moss mounds, half-buried in the ground (20 tris each) */
  var nm = 3 + Math.floor(r() * 3);
  for (var m = 0; m < nm; m++) {
    var mx = (r() * 2 - 1) * 230, mz = (r() * 2 - 1) * 100, mr = 14 + r() * 12;
    mossParts.push(K.part(K.ico(mr, 0), P.moss, { pos: [mx, 0, mz], rot: [0, r() * 6.283, 0], scale: [1.3, .45, 1.1], jitter: .15 }));
  }
  g.add(J.leafMesh(leafParts, r));
  g.add(K.mesh(stemParts, r));
  g.add(K.mesh(mossParts, r));
  if (veinParts.length) g.add(J.leafMesh(veinParts, r, true));
  if (sporeParts.length) g.add(K.mesh(sporeParts, r, true));
  return g;
} });
