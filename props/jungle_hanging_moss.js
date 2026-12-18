/* Spanish-moss style hanging strands from a short branch. Origin at branch top, hangs down -Y. */
(window.JungleProps = window.JungleProps || []).push({ id: 'hanging_moss', cat: 'hang', size: 260, build: function (T, r) {
  var K = SkyPropKit, J = JungleKit, P = J.PAL, g = new T.Group();
  function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function sc(c, s) { return [c[0] * s, c[1] * s, c[2] * s]; }
  /* place a leaf-frame geometry at (x,y,z) pointing along direction (dx,dy) */
  function aim(geo, x, y, z, dx, dy) { geo.rotateZ(Math.atan2(-dx, dy)); geo.translate(x, y, z); return geo; }

  var wood = [], strands = [], foliage = [], glow = [];

  /* short branch running along X, slightly tilted, with a knot and a stub */
  var bark = mix(P.bark, P.barkWet, .45);
  wood.push(K.part(K.cyl(5, 9, 150, 7), bark, { pos: [-20, -6, 0], rot: [0, 0, Math.PI / 2 + .08], jitter: .12 }));
  wood.push(K.part(K.cyl(3, 5, 60, 6), bark, { pos: [72, -14, 4], rot: [0.3, 0, Math.PI / 2 + .55], jitter: .12 }));
  wood.push(K.part(K.rock(7, r, .3), mix(P.root, P.stoneDark, .3), { pos: [-40, -7, 4], jitter: .1 }));

  /* branch leaves, drooping outward on both sides */
  for (var k = 0; k < 4; k++) {
    var lx = -70 + k * 40 + r() * 10, side = k % 2 ? 1 : -1;
    var lcol = mix(P.leaf, P.leafLight, r());
    var lg = J.leaf(42 + r() * 18, 16 + r() * 4, { shape: 'lance', segs: 5, droop: .8, fold: .3 });
    var lz = (r() - .5) * 6;
    foliage.push(K.part(aim(lg, lx, -8, lz, side * .6, -.8), lcol, { jitter: .12 }));
    /* glowing midrib vein laid on the leaf */
    var vein = J.leaf(40 + r() * 16, 1.6, { shape: 'lance', segs: 5, droop: .8, fold: 0 });
    glow.push(K.part(aim(vein, lx, -8, lz + .8, side * .6, -.8), sc(P.glowTeal, .55)));
  }

  /* hanging strands: thin tubes falling from the branch underside */
  var N = 14;
  for (var i = 0; i < N; i++) {
    var t = i / (N - 1);
    var x = -90 + t * 150 + (r() - .5) * 14, z = (r() - .5) * 16;
    var L = 150 + r() * 130, sway = (r() - .5) * 60;
    var pts = [
      [x, -10, z],
      [x + sway * .3, -L * .3, z + (r() - .5) * 10],
      [x + sway * .7, -L * .62, z + (r() - .5) * 14],
      [x + sway, -L * .85, z + (r() - .5) * 10],
      [x + sway * 1.1 + (r() - .5) * 10, -L, z + (r() - .5) * 6]
    ];
    var v = J.vine(pts, .7 + r() * .5, { segs: 10, radial: 4, rnd: r });
    var c = mix(mix(P.fern, P.moss, r() * .8), P.leafTeal, r() * .25);
    strands.push(K.part(v.stem, c, { jitter: .15 }));

    /* sparse moss tufts (short drooping blades) on every other strand */
    if (i % 2 === 0) {
      var tp = pts[2], tdx = (r() - .5) * .8;
      var tuft = J.leaf(22 + r() * 16, 6 + r() * 3, { shape: 'blade', segs: 3, droop: .9, fold: .2 });
      foliage.push(K.part(aim(tuft, tp[0], tp[1], tp[2], tdx, -1), mix(P.moss, P.leafLight, r() * .6), { jitter: .15 }));
    }
    /* faint teal spore tip at the end of some strands */
    if (i % 3 === 0) {
      glow.push(K.part(K.ico(2.2 + r() * 1.2, 0), sc(P.glowTeal, .5), { pos: [x + sway, -L, z] }));
    }
    /* faint lower glow threads on a few strands */
    if (i % 4 === 1) {
      var gl = J.vine(pts.slice(2), .35, { segs: 6, radial: 3 });
      glow.push(K.part(gl.stem, sc(P.glowCyan, .35)));
    }
  }

  g.add(K.mesh(wood, r));
  g.add(J.leafMesh(strands, r));
  g.add(J.leafMesh(foliage, r));
  g.add(J.leafMesh(glow, r, true));
  return g;
} });
