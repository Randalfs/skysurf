(window.JungleProps = window.JungleProps || []).push({ id: 'glow_butterflies', cat: 'float', size: 14, build: function (T, r) {
  var K = SkyPropKit, J = JungleKit, P = J.PAL, g = new T.Group(), bf = [];
  var N = 6, TWO_PI = 6.2831853;

  /* one wing side (s = +1 left / -1 right). Blades start at the body (origin) and grow outward along the wing.
     Returns { lit: [parts], glow: [parts], pivot: Group } worth of geometry for that side. */
  function wingSide(s, litUp, litLo, glowCol, L, W) {
    var thU = s > 0 ? -Math.PI / 2 + .35 : Math.PI / 2 - .35;  /* upper wing: swept up and out */
    var thL = s > 0 ? -Math.PI / 2 - .5 : Math.PI / 2 + .5;    /* lower wing: swept down and out */
    var dU = [-Math.sin(thU), Math.cos(thU)], dL = [-Math.sin(thL), Math.cos(thL)];
    var L2 = L * .72, W2 = W * .82;
    var lit = [], glow = [];
    /* dark, patterned base wings (lit) */
    lit.push(K.part(J.leaf(L, W, { shape: 'oval', segs: 4, fold: .18, droop: .12 }), litUp, { rot: [0, 0, thU], jitter: .14 }));
    lit.push(K.part(J.leaf(L2, W2, { shape: 'oval', segs: 4, fold: .18, droop: .12 }), litLo, { rot: [0, 0, thL], jitter: .14 }));
    /* glowing band across the outer upper wing */
    glow.push(K.part(J.leaf(L * .5, W * .42, { shape: 'oval', segs: 4, fold: .08, droop: .08 }), glowCol,
      { rot: [0, 0, thU], pos: [dU[0] * L * .4, dU[1] * L * .4, .12] }));
    /* eyespot on the upper wing: flattened glowing bead */
    glow.push(K.part(K.ico(.2, 0), glowCol, { pos: [dU[0] * L * .55, dU[1] * L * .55, .14], scale: [1, 1, .3] }));
    /* thin glowing vein along the lower wing */
    glow.push(K.part(J.leaf(L2 * .85, .06, { shape: 'blade', segs: 3, fold: 0, droop: .05 }), P.glowLime,
      { rot: [0, 0, thL], pos: [0, 0, .1] }));
    return { lit: lit, glow: glow };
  }

  for (var i = 0; i < N; i++) {
    var a = i / N * TWO_PI + r() * .5, rad = 4 + r() * 5, y0 = 6 + r() * 6;
    var warm = r() < .5;
    var litUp = warm ? [.22, .06, .28] : [.04, .22, .26];
    var litLo = warm ? [.12, .04, .2] : [.03, .14, .22];
    var glowCol = warm ? P.glowMagenta : P.glowCyan;
    var L = 2.8 + r() * .6, W = 2.0 + r() * .4;

    /* two pivots (left/right) so each wing flaps around the body */
    var sideL = wingSide(1, litUp, litLo, glowCol, L, W);
    var sideR = wingSide(-1, litUp, litLo, glowCol, L, W);

    var pl = new T.Group(), pr = new T.Group();
    pl.add(J.leafMesh(sideL.lit, r));
    pl.add(J.leafMesh(sideL.glow, r, true));
    pr.add(J.leafMesh(sideR.lit, r));
    pr.add(J.leafMesh(sideR.glow, r, true));

    /* body, head, antennae with glowing tips */
    var bodyCol = [.12, .05, .14];
    var bodyParts = [
      K.part(K.cyl(.22, .14, 3, 5), bodyCol, { jitter: .1 }),
      K.part(K.sphere(.26, 6, 4), bodyCol, { pos: [0, 1.7, 0], jitter: .1 }),
      K.part(K.cyl(.035, .02, 1.1, 4), bodyCol, { pos: [.28, 2.1, 0], rot: [0, 0, -.35] }),
      K.part(K.cyl(.035, .02, 1.1, 4), bodyCol, { pos: [-.28, 2.1, 0], rot: [0, 0, .35] })
    ];
    var tipParts = [
      K.part(K.sphere(.09, 4, 3), glowCol, { pos: [.47, 2.63, 0] }),
      K.part(K.sphere(.09, 4, 3), glowCol, { pos: [-.47, 2.63, 0] })
    ];

    var bg = new T.Group();
    bg.add(pl); bg.add(pr);
    bg.add(K.mesh(bodyParts, r));
    bg.add(K.mesh(tipParts, r, true));
    bg.position.set(Math.cos(a) * rad, y0, Math.sin(a) * rad);
    bg.rotation.y = -a + (r() - .5) * .6;
    bg.scale.setScalar(.85 + r() * .3);
    g.add(bg);

    bf.push({ bg: bg, pl: pl, pr: pr, y0: y0, sp: 7 + r() * 3, ph: r() * TWO_PI, bob: .3 + r() * .3 });
  }

  /* allocation-free flap + hover: wings swing in-plane around the body, opposite sides mirrored */
  g.userData.update = function (t) {
    for (var k = 0; k < bf.length; k++) {
      var b = bf[k], f = Math.sin(t * b.sp + b.ph);
      b.pl.rotation.z = f * .55;
      b.pr.rotation.z = -f * .55;
      b.bg.position.y = b.y0 + Math.sin(t * .9 + b.ph) * b.bob;
    }
  };
  return g;
} });
