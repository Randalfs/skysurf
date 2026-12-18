(window.JungleProps = window.JungleProps || []).push({ id: 'fallen_log', cat: 'ground', size: 90, build: function (T, r) {
  var K = SkyPropKit, J = JungleKit, P = J.PAL, g = new T.Group();
  var L = 200, R = 42, PI = Math.PI;
  var bark = [], moss = [], fungi = [], glowB = [], ferns = [], sprouts = [], glowLeaf = [], vineP = [];
  function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function rr(a, b) { return a + (b - a) * r(); }

  /* --- trunk: two tapered, slightly kinked segments lying along X --- */
  var bc = mix(P.bark, P.barkWet, .35);
  bark.push(K.part(K.cyl(R * .9, R, L * .52, 8), bc, { pos: [-L * .24, R, 0], rot: [0, 0, PI / 2 + .02], jitter: .12 }));
  bark.push(K.part(K.cyl(R, R * .93, L * .52, 8), mix(P.bark, P.root, .5), { pos: [L * .24, R, 0], rot: [0, 0, PI / 2 - .03], jitter: .12 }));
  /* rotten broken end: dark rim, hollow core, glowing spores inside */
  bark.push(K.part(K.cyl(R * .9, R * .9, 2.5, 8), mix(P.bark, P.root, .6), { pos: [L / 2 + 1, R, 0], rot: [0, 0, PI / 2], jitter: .1 }));
  bark.push(K.part(K.cyl(R * .7, R * .7, 3, 8), [.035, .024, .02], { pos: [L / 2 + 2.3, R, 0], rot: [0, 0, PI / 2] }));
  glowB.push(K.part(K.cyl(R * .5, R * .45, 1.6, 8), P.glowCyan, { pos: [L / 2 + 3.9, R, 0], rot: [0, 0, PI / 2] }));

  /* --- moss patches hugging the wood --- */
  for (var i = 0; i < 7; i++) {
    var th = r() * 2 * PI, x = rr(-L * .42, L * .42), rad = R * .93;
    moss.push(K.part(K.ico(1, 0), mix(P.moss, P.fern, r()), { pos: [x, R + Math.sin(th) * rad, Math.cos(th) * rad], scale: [rr(9, 15), rr(3, 4.5), rr(6, 10)], rot: [0, r() * PI, 0], jitter: .18 }));
  }
  /* glowing spores dotted over the moss */
  for (i = 0; i < 6; i++) {
    var th2 = r() * 2 * PI, x2 = rr(-L * .4, L * .4), rad2 = R * 1.04;
    glowB.push(K.part(K.ico(1, 0), r() < .5 ? P.glowTeal : P.glowLime, { pos: [x2, R + Math.sin(th2) * rad2, Math.cos(th2) * rad2], scale: rr(1.1, 1.8) }));
  }

  /* --- shelf fungi (bracket caps) with glowing gold gills on each side --- */
  for (i = 0; i < 6; i++) {
    var s = i % 2 ? 1 : -1, fx = rr(-L * .36, L * .36), fy = R + rr(-R * .35, R * .35), fr = rr(5.5, 8);
    var zc = s * (R * .92 + 2.5), q = s > 0 ? PI / 2 : -PI / 2;
    fungi.push(K.part(K.cyl(fr, fr * .7, 1.6, 9), mix(P.root, [.7, .55, .35], .6), { pos: [fx, fy, zc], rot: [q, 0, 0], jitter: .15 }));
    glowB.push(K.part(K.cyl(fr * .8, fr * .8, .3, 9), P.glowGold, { pos: [fx, fy, zc + s * 1.0], rot: [q, 0, 0] }));
  }

  /* --- hanging vine draped over the log front --- */
  var vpts = [[-L * .3, 2 * R + 4, -R * .3], [-L * .32, 2 * R * .7, R * .6], [-L * .35, R * .9, R + 6], [-L * .36, 22, R + 12], [-L * .37, 2, R + 14]];
  var vine = J.vine(vpts, 1.6, { segs: 14, radial: 4 });
  vineP.push(K.part(vine.stem, mix(P.leaf, P.leafDeep, .4), { jitter: .1 }));
  for (i = 1; i < 4; i++) {
    var vp = vpts[i];
    sprouts.push(K.part(J.leaf(18, 16, { shape: 'heart', segs: 4, holes: 2, droop: .8, fold: .2 }), mix(P.leaf, P.leafLight, r()), { pos: [vp[0], vp[1], vp[2]], rot: [.3, r() * PI, .4], jitter: .12 }));
  }

  /* --- two large fronds at the base --- */
  var fpos = [[-L * .22, 0, R + 14], [L * .18, 0, -R - 16]];
  for (i = 0; i < fpos.length; i++) {
    ferns.push(K.part(J.frond(62, 5, 20, { arch: .9, width: 5, droop: .7 }), mix(P.fern, P.leafLight, r() * .5), { pos: [fpos[i][0], 0, fpos[i][2]], rot: [0, r() * 2 * PI, 0], jitter: .12 }));
  }

  /* --- small fern blades and young sprouts at the base and on top --- */
  for (i = 0; i < 8; i++) {
    var bx = rr(-L * .45, L * .45), bz = (i % 2 ? 1 : -1) * rr(R + 8, R + 26), sg = bz > 0 ? 1 : -1;
    ferns.push(K.part(J.leaf(rr(26, 36), rr(7, 10), { shape: 'blade', segs: 3, fold: .3, droop: .9, curl: .2 }), mix(P.leaf, P.leafLight, r()), { pos: [bx, 0, bz], rot: [sg * .4, r() * .6, 0], jitter: .1 }));
  }
  for (i = 0; i < 8; i++) {
    var sx, sy, sz, srot;
    if (i < 4) { /* sprouts on top of the log */
      var tt = rr(-.5 * PI, .5 * PI);
      sx = rr(-L * .35, L * .35); sy = R + Math.sin(tt + PI / 2) * R * .9; sz = Math.cos(tt + PI / 2) * R * .9 * (i % 2 ? 1 : -1) * .5;
      srot = [i % 2 ? .3 : -.3, 0, 0];
    } else { /* sprouts at the base */
      sx = rr(-L * .4, L * .4); sy = 0; sz = (i % 2 ? 1 : -1) * rr(R + 4, R + 22);
      srot = [(i % 2 ? .5 : -.5), r() * PI, 0];
    }
    sprouts.push(K.part(J.leaf(rr(10, 14), rr(7, 9), { shape: 'oval', segs: 2, droop: .3 }), mix(P.leafLight, P.leafTeal, r()), { pos: [sx, sy, sz], rot: srot, jitter: .1 }));
  }
  /* bioluminescent leaf accents on a few sprouts */
  for (i = 0; i < 4; i++) {
    glowLeaf.push(K.part(J.leaf(14, 6, { shape: 'oval', segs: 2 }), i % 2 ? P.glowTeal : P.glowLime, { pos: [rr(-L * .3, L * .3), 0, (i % 2 ? 1 : -1) * (R + 12)], rot: [.3, r() * PI, 0] }));
  }

  /* --- glowing magenta fungus clusters on the forest floor --- */
  for (i = 0; i < 5; i++) {
    var cx = rr(-L * .4, L * .4), cz = (i % 2 ? 1 : -1) * rr(R + 4, R + 12), ch = rr(3, 6);
    glowB.push(K.part(K.cone(rr(3, 5), ch, 6), P.glowMagenta, { pos: [cx, ch / 2, cz] }));
  }

  g.add(K.mesh(bark, r));
  g.add(K.mesh(moss, r));
  g.add(K.mesh(fungi, r));
  g.add(K.mesh(vineP, r));
  g.add(J.leafMesh(ferns.concat(sprouts), r));
  g.add(K.mesh(glowB, r, true));
  g.add(J.leafMesh(glowLeaf, r, true));
  return g;
} });
