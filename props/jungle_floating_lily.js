(window.JungleProps = window.JungleProps || []).push({ id: 'floating_lily', cat: 'float', size: 300, build: function (T, r) {
  var K = SkyPropKit, J = JungleKit, P = J.PAL, g = new T.Group();
  var R = 110, depth = 150, PI = Math.PI;
  var body = [], moss = [], roots = [], pads = [], frond = [], glowLeaves = [], glowParts = [];

  /* island body: flat mossy top, tapering rocky underside */
  body.push(K.part(K.cyl(R, R * .94, R * .14, 12), P.stone, { pos: [0, -R * .07, 0], jitter: .1 }));
  body.push(K.part(K.cone(R * .94, depth, 10), P.stoneDark, { pos: [0, -R * .12 - depth / 2, 0], rot: [PI, 0, 0], jitter: .12 }));
  for (var u = 0; u < 3; u++) {
    var ua = r() * PI * 2, ud = R * (.2 + r() * .4), uy = -R * .3 - u * 32;
    body.push(K.part(K.rock(R * (.14 + r() * .08), r, .5), P.stone, { pos: [Math.cos(ua) * ud, uy, Math.sin(ua) * ud], jitter: .12 }));
  }

  /* moss clumps on the top surface, half sunk into the rock */
  for (var m = 0; m < 8; m++) {
    var ma = r() * PI * 2, md = Math.sqrt(r()) * R * .8;
    moss.push(K.part(K.ico(9, 0), r() < .5 ? P.moss : P.fern, { pos: [Math.cos(ma) * md, 1, Math.sin(ma) * md], scale: [1.4, .55, 1.2], jitter: .15 }));
  }

  /* dangling roots from the underside */
  for (var i = 0; i < 5; i++) {
    var a = r() * PI * 2, f = .05 + r() * .25;
    var y0 = -R * .12 - f * depth, rho = R * .94 * (1 - f) * .85;
    var x0 = Math.cos(a) * rho, z0 = Math.sin(a) * rho, L = 70 + r() * 60;
    var pts = [
      [x0, y0, z0],
      [x0 + Math.cos(a) * 6, y0 - L * .35, z0 + Math.sin(a) * 6],
      [x0 + Math.cos(a) * 12 + (r() - .5) * 10, y0 - L * .7, z0 + Math.sin(a) * 12 + (r() - .5) * 10],
      [x0 + Math.cos(a) * 16, y0 - L, z0 + Math.sin(a) * 16]
    ];
    var v = J.vine(pts, 2.2 + r() * 1.5, { segs: 10, radial: 4 });
    roots.push(K.part(v.stem, P.root, { jitter: .12 }));
    if (i < 2) glowParts.push(K.part(K.ico(2.4, 0), P.glowCyan, { pos: pts[3] }));
  }

  /* lily pads lying flat on the water-side of the moss */
  for (var p = 0; p < 6; p++) {
    var pa = r() * PI * 2, pd = Math.sqrt(r()) * R * .7, rad = 16 + r() * 14;
    var lg = J.leaf(rad * 2, rad * 2, { shape: 'round', segs: 6, fold: 0, droop: 0 });
    lg.translate(0, -rad, 0); lg.rotateX(-PI / 2); lg.rotateY(r() * PI * 2);
    lg.translate(Math.cos(pa) * pd, 3 + r() * 1.5, Math.sin(pa) * pd);
    pads.push(K.part(lg, r() < .5 ? P.leaf : P.leafLight, { jitter: .12 }));
  }

  /* one drooping fern frond hanging off the edge */
  var fa = r() * PI * 2;
  var fr = J.frond(64, 8, 22, { arch: .6 });
  frond.push(K.part(fr, P.fern, { pos: [Math.cos(fa) * R * .8, 2, Math.sin(fa) * R * .8], rot: [0, -fa, -.9], jitter: .12 }));

  /* glowing lily flower on a stalk */
  var fxa = r() * PI * 2, fd = R * .35, fx = Math.cos(fxa) * fd, fz = Math.sin(fxa) * fd;
  roots.push(K.part(K.cyl(.9, .7, 14, 4), P.leaf, { pos: [fx, 7, fz], jitter: .1 }));
  for (var k = 0; k < 5; k++) {
    var pl = J.leaf(18, 9, { shape: 'oval', segs: 5, fold: .35, droop: .1 });
    pl.rotateX(-.6); pl.rotateY(k / 5 * PI * 2 + r() * .3); pl.translate(fx, 15, fz);
    glowLeaves.push(K.part(pl, P.glowMagenta, { jitter: .1 }));
  }
  glowParts.push(K.part(K.ico(4, 0), P.glowGold, { pos: [fx, 15, fz] }));

  /* bioluminescent spores drifting over the pads */
  for (var s = 0; s < 8; s++) {
    var sa = r() * PI * 2, sd = Math.sqrt(r()) * R * .7;
    glowParts.push(K.part(K.ico(1.8, 0), r() < .5 ? P.glowLime : P.glowTeal, { pos: [Math.cos(sa) * sd, 6 + r() * 4, Math.sin(sa) * sd] }));
  }

  g.add(J.leafMesh(pads.concat(frond), r));
  g.add(K.mesh(body.concat(moss, roots), r));
  g.add(J.leafMesh(glowLeaves, r, true));
  g.add(K.mesh(glowParts, r, true));
  return g;
} });
