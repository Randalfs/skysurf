(window.JungleProps = window.JungleProps || []).push({ id: 'spore_puffballs', cat: 'ground', size: 90, build: function (T, r) {
  var K = SkyPropKit, J = JungleKit, P = J.PAL, g = new T.Group();
  var stalks = [], caps = [], flaps = [], glowParts = [], blades = [], rocks = [];
  var n = 6 + Math.floor(r() * 2);

  /* fungal puffballs: stalk, bulbous body, some split open with glowing spore clouds */
  for (var i = 0; i < n; i++) {
    var a = r() * 6.283, d = 14 + r() * 60, x = Math.cos(a) * d, z = Math.sin(a) * d;
    var s = .55 + r() * .85, h = 26 * s, cr = 12 * s, cy = h + cr * .55;
    stalks.push(K.part(K.cyl(cr * .18, cr * .3, h, 5), P.root, { pos: [x, h / 2, z], rot: [(r() - .5) * .12, 0, (r() - .5) * .12], jitter: .1 }));
    var body = [.42, .4, .3];
    if (r() < .35) body = [.5, .44, .36];
    caps.push(K.part(K.sphere(cr, 6, 4), body, { pos: [x, cy, z], scale: [1, .82, 1], jitter: .14 }));
    /* cracked open: ring of torn flaps around the top, glowing spores inside */
    if (r() < .55) {
      var nf = 5, ph = r() * 6.283;
      for (var k = 0; k < nf; k++) {
        var t = ph + k / nf * 6.283, fr = cr * .5, fh = cr * .62;
        flaps.push(K.part(K.cone(cr * .24, fh, 5), [.56, .5, .34], {
          pos: [x + Math.cos(t) * fr, cy + cr * .36, z + Math.sin(t) * fr],
          rot: [Math.sin(t) * .6, 0, -Math.cos(t) * .6], jitter: .12
        }));
      }
      var gc = r() < .5 ? P.glowCyan : P.glowLime;
      glowParts.push(K.part(K.ico(cr * .42, 0), gc, { pos: [x, cy + cr * .5, z], scale: [1, .5, 1] }));
      for (var q = 0; q < 3; q++) {
        var b = r() * 6.283, sp = cr * (.6 + r() * .5);
        glowParts.push(K.part(K.ico(cr * .09, 0), r() < .5 ? P.glowTeal : P.glowMagenta,
          { pos: [x + Math.cos(b) * sp * .6, cy + cr * (.5 + r() * .5), z + Math.sin(b) * sp * .6] }));
      }
    }
  }

  /* mossy stones at the base */
  for (var m = 0; m < 2; m++) {
    var ra = r() * 6.283, rd = 20 + r() * 50;
    rocks.push(K.part(K.rock(7 + r() * 5, r, .4), r() < .5 ? P.stoneDark : P.stone, {
      pos: [Math.cos(ra) * rd, 2, Math.sin(ra) * rd], scale: [1.2, .55, 1], rot: [0, r() * 3, 0], jitter: .12
    }));
  }

  /* grass blades and small leaves around the base, layered and colour-varied */
  var bc = [P.leafDeep, P.leaf, P.leafLight, P.fern, P.moss];
  for (var j = 0; j < 20; j++) {
    var ba = r() * 6.283, bd = 4 + r() * 60, L = 16 + r() * 26;
    var lf = J.leaf(L, 3 + r() * 3, { shape: 'blade', segs: 3, fold: .3, droop: .9 + r() * .5, curl: r() * .3 });
    lf.rotateX(-.15 - r() * .35); lf.rotateY(ba); lf.translate(Math.cos(ba) * bd, 0, Math.sin(ba) * bd);
    blades.push(K.part(lf, bc[Math.floor(r() * bc.length)], { jitter: .12 }));
  }

  g.add(K.mesh(stalks.concat(caps, rocks), r));
  if (flaps.length) g.add(K.mesh(flaps, r));
  g.add(J.leafMesh(blades, r));
  if (glowParts.length) {
    var glow = K.mesh(glowParts, r, true);
    g.add(glow);
    /* slow, allocation-free breathing pulse of the spore clouds */
    glow.userData.update = function (t) { glow.scale.setScalar(1 + .04 * Math.sin(t * 1.6)); };
  }
  return g;
} });
