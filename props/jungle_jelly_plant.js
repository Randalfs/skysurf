(window.JungleProps = window.JungleProps || []).push({ id: 'jelly_plant', cat: 'float', size: 12, build: function (T, r) {
  var K = SkyPropKit, J = JungleKit, P = J.PAL, g = new T.Group();
  var leafParts = [], glowParts = [];
  var BY = 6.5, BR = 3.2, N = 7;
  /* translucent bell: upper hemisphere, dimmed glow so it reads as membrane */
  var bellCol = [P.glowCyan[0] * .5, P.glowCyan[1] * .5, P.glowCyan[2] * .5];
  glowParts.push(K.part(new T.SphereGeometry(BR, 12, 6, 0, Math.PI * 2, 0, Math.PI * .5), bellCol, { pos: [0, BY, 0], scale: [1, .8, 1] }));
  /* bioluminescent rim ring and inner core */
  glowParts.push(K.part(K.torus(BR, .13, 4, 18), P.glowTeal, { pos: [0, BY, 0], rot: [Math.PI / 2, 0, 0], jitter: .1 }));
  glowParts.push(K.part(K.ico(.8, 0), P.glowMagenta, { pos: [0, BY + .6, 0], jitter: .1 }));
  /* drooping leaf tendrils around the rim */
  for (var i = 0; i < N; i++) {
    var a = i / N * Math.PI * 2 + (r() - .5) * .3, ca = Math.cos(a), sa = Math.sin(a), rr = BR * (.92 + r() * .1);
    var tipY = .3 + r() * .6;
    var pts = [
      [ca * rr, BY - .1, sa * rr],
      [ca * (rr + .5), BY - 1.8, sa * (rr + .5)],
      [ca * (rr + .9) + sa * .3, BY - 3.8, sa * (rr + .9) - ca * .3],
      [ca * (rr + .6), BY - 4.6, sa * (rr + .6)],
      [ca * (rr + 1.3), tipY, sa * (rr + 1.3)]
    ];
    var v = J.vine(pts, .09, { segs: 12, radial: 3, leafEvery: 1.6, leafLen: 1.5, leafShape: 'oval', rnd: r });
    leafParts.push(K.part(v.stem, P.leafDeep, { jitter: .1 }));
    v.leaves.forEach(function (lg, k) { leafParts.push(K.part(lg, k % 2 ? P.leafLight : P.leafTeal, { jitter: .14 })); });
    /* glowing spore tip at each tendril end */
    glowParts.push(K.part(K.ico(.16, 0), (i % 3 === 0) ? P.glowLime : P.glowCyan, { pos: [ca * (rr + 1.3), tipY, sa * (rr + 1.3)] }));
  }
  /* frilled bell-rim fronds: short broad leaves hanging off the rim, offset between tendrils */
  for (var f = 0; f < 8; f++) {
    var fa = (f + .5) / 8 * Math.PI * 2 + (r() - .5) * .2, fl = 1.4 + r() * .6;
    var fr = J.leaf(fl, fl * .9, { shape: 'heart', segs: 5, droop: 1.1, fold: .35, curl: .2 });
    fr.rotateX(-.9 - r() * .3); fr.rotateY(fa); fr.translate(Math.cos(fa) * (BR - .2), BY - .2, Math.sin(fa) * (BR - .2));
    leafParts.push(K.part(fr, (f % 2) ? P.leafTeal : P.fern, { jitter: .12 }));
  }
  g.add(J.leafMesh(leafParts, r));
  /* slow pulse of the glowing bell: allocation-free, scales about the axis */
  var glow = K.mesh(glowParts, r, true);
  glow.userData.update = function (t) {
    var s = 1 + .04 * Math.sin(t * 1.7);
    glow.scale.set(s, 1 + .03 * Math.sin(t * 1.7 + .6), s);
  };
  g.add(glow);
  return g;
} });
