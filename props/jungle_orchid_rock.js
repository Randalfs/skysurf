(window.JungleProps = window.JungleProps || []).push({ id: 'orchid_rock', cat: 'ground', size: 220, build: function (T, r) {
  var K = SkyPropKit, J = JungleKit, P = J.PAL, g = new T.Group();
  var R = 80, CY = 60, PI2 = Math.PI * 2;
  var stone = [], moss = [], leaves = [], veins = [], petals = [], centres = [];
  /* ellipsoidal surface point for azimuth a, elevation E, outward push */
  function surf(a, E, push) {
    var k = 1 + (push || 0);
    return [Math.cos(a) * R * Math.cos(E) * k, CY + .7 * R * Math.sin(E) * k, Math.sin(a) * 1.1 * R * Math.cos(E) * k];
  }
  /* main outcrop plus two boulders at its foot */
  stone.push(K.part(K.rock(R, r, .35), P.stone, { pos: [0, CY, 0], scale: [1, .7, 1.1], jitter: .14 }));
  stone.push(K.part(K.rock(26, r, .4), P.stoneDark, { pos: [60, 18, 22], scale: [1, .8, 1], jitter: .14 }));
  stone.push(K.part(K.rock(18, r, .4), P.stoneDark, { pos: [-52, 12, -38], jitter: .14 }));
  /* moss cushions on the shoulders */
  for (var m = 0; m < 4; m++) {
    var ma = r() * PI2, mE = .3 + r() * .6, mp = surf(ma, mE, .04);
    moss.push(K.part(K.ico(16, 0), r() < .5 ? P.moss : P.fern, { pos: mp, scale: [1.2, .35, 1.1], rot: [0, ma, 0], jitter: .15 }));
  }
  /* orchid blade leaves: 6 cascading from the flank, 6 rising from the ground ring */
  for (var i = 0; i < 12; i++) {
    var a = i / 12 * PI2 + r() * .3, fromRock = i % 2 === 0;
    var base = fromRock ? surf(a, -.25 + r() * .35, .02) : [Math.cos(a) * (R + 14), 2 + r() * 4, Math.sin(a) * (R * 1.1 + 14)];
    var L = 100 + r() * 50, W = 14 + r() * 6, droop = .5 + r() * .3;
    var lg = J.leaf(L, W, { shape: 'lance', segs: 6, fold: .35, droop: droop, curl: .15 });
    var lean = (fromRock ? .35 : .25) + r() * .35, th = Math.PI - a;
    /* rot [0, th, lean] = Ry(th)*Rz(lean): leaf leans outward from the azimuth a */
    var col = r() < .3 ? P.leafLight : (r() < .5 ? P.leafTeal : P.leaf);
    leaves.push(K.part(lg, col, { pos: base, rot: [0, th, lean], jitter: .12 }));
    if (i % 2 === 0) {
      /* glowing vein laid on the midrib, 1.5 units above the fold */
      var vn = [Math.sin(th), 0, Math.cos(th)], vb = [base[0] + vn[0] * 1.5, base[1] + vn[1] * 1.5, base[2] + vn[2] * 1.5];
      var vg = J.leaf(L * .9, W * .12, { shape: 'blade', segs: 4, fold: 0, droop: droop, curl: 0 });
      veins.push(K.part(vg, r() < .5 ? P.glowTeal : P.glowCyan, { pos: vb, rot: [0, th, lean] }));
    }
  }
  /* 5-petal flowers scattered over the upper rock, each with a glowing centre */
  for (var f = 0; f < 9; f++) {
    var fa = r() * PI2, fE = -.1 + r() * .9, fp = surf(fa, fE, .1);
    var yaw = Math.PI / 2 - fa, tilt = -fE * .8, pc = r() < .5 ? P.flowerPink : P.flowerViolet;
    for (var k = 0; k < 5; k++) {
      var pet = J.leaf(12 + r() * 3, 8, { shape: 'oval', segs: 2, fold: .3, droop: .15 });
      petals.push(K.part(pet, r() < .3 ? P.flowerViolet : pc, { pos: fp, rot: [tilt, yaw, k * PI2 / 5 + r() * .3], jitter: .1 }));
    }
    var cg = [Math.cos(fa) * 1.5, 1, Math.sin(fa) * 1.5];
    centres.push(K.part(K.octa(3), f % 2 ? P.glowMagenta : P.glowLime, { pos: [fp[0] + cg[0], fp[1] + cg[1], fp[2] + cg[2]], scale: [1, 1, .6], rot: [tilt, yaw, 0] }));
  }
  g.add(K.mesh(stone, r));
  g.add(K.mesh(moss, r));
  g.add(J.leafMesh(leaves, r));
  g.add(J.leafMesh(petals, r));
  g.add(J.leafMesh(veins, r, true));
  g.add(K.mesh(centres, r, true));
  return g;
} });
