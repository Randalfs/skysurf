(window.JungleProps = window.JungleProps || []).push({ id: 'monstera_cluster', cat: 'ground', size: 340, build: function (T, r) {
  var K = SkyPropKit, J = JungleKit, P = J.PAL, g = new T.Group();
  var leaves = [], stems = [], veins = [], glowFruit = [], wood = [];
  var bases = [P.leafDeep, P.leaf, P.leafLight, P.leafTeal];
  var veinCols = [P.glowTeal, P.glowCyan, P.glowLime];
  function mix(A, B, t) { return [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t]; }
  var N = 10 + Math.floor(r() * 4); /* 10..13 leaves in the clump */

  for (var i = 0; i < N; i++) {
    var a = (i / N) * 6.283 + (r() - .5) * .5;           /* spread around the clump */
    var sx = Math.sin(a), sz = Math.cos(a);
    var R = 45 + r() * 75, H = 170 + r() * 120;          /* petiole reach and height */
    var Lf = 125 + r() * 75, droop = .6 + r() * .4, tilt = .95 + r() * .45;
    var mid = [sx * R * .35, H * .5, sz * R * .35];      /* arching petiole: up, then out and over */
    var tip = [sx * R, H, sz * R];

    /* petiole tube, arching from the ground up to the leaf base */
    stems.push(K.part(J.vine([[0, 0, 0], mid, tip], 2.6 + r() * .6, { segs: 6, radial: 4 }).stem, mix(P.fern, P.moss, r()), { jitter: .1 }));

    /* place a leaf-local-frame geometry: tilt outward, spin around the clump, move to petiole tip */
    function place(geo) { geo.rotateX(tilt); geo.rotateY(a); geo.translate(tip[0], tip[1], tip[2]); return geo; }

    var lg = J.leaf(Lf, Lf * .85, { shape: 'heart', holes: 4, droop: droop, fold: .25 + r() * .15, curl: (r() - .5) * .5, segs: 8 });
    var c = mix(bases[Math.floor(r() * bases.length)], bases[Math.floor(r() * bases.length)], r());
    leaves.push(K.part(place(lg), c, { jitter: .12 }));

    /* glowing midrib: a thin strip laid just in front of the leaf, starting at the petiole join */
    if (r() < .85) {
      var vein = J.leaf(Lf * .9, 4.5, { shape: 'blade', segs: 5, fold: 0, droop: droop });
      vein.translate(0, 0, 2.5);
      veins.push(K.part(place(vein), veinCols[Math.floor(r() * veinCols.length)], { jitter: .05 }));
    }

    /* occasional glowing fruit/spore pod hanging under the petiole */
    if (i % 4 === 1) {
      glowFruit.push(K.part(K.ico(3 + r() * 1.5, 0), r() < .5 ? P.glowMagenta : P.glowGold, { pos: [sx * R * .55, H * .62, sz * R * .55] }));
    }
  }

  /* mossy stone at the base, with a few root buttresses */
  wood.push(K.part(K.rock(14, r, .4), mix(P.stoneDark, P.stone, r() * .4), { pos: [0, 4, 0], scale: [1.4, .6, 1.4], jitter: .12 }));
  for (var k = 0; k < 3; k++) {
    var ra = k / 3 * 6.283 + r() * .6;
    wood.push(K.part(K.cone(4 + r() * 2, 22 + r() * 10, 5), P.root, {
      pos: [Math.sin(ra) * 12, 9, Math.cos(ra) * 12], rot: [Math.cos(ra) * .6, 0, -Math.sin(ra) * .6], jitter: .1
    }));
  }

  g.add(J.leafMesh(leaves, r));                       /* layered foliage, sways in the wind */
  g.add(K.mesh(stems.concat(wood), r));               /* petioles and base wood/stone */
  if (veins.length) g.add(J.leafMesh(veins, r, true)); /* bioluminescent midribs */
  if (glowFruit.length) g.add(K.mesh(glowFruit, r, true));
  return g;
} });
