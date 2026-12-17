/* andes_inti_statue: colossal seated stone statue of Inti, the Inca sun god.
   Blocky carved head with a radiating sun-ray crown, mossy shoulders, hanging vines,
   glowing gold eyes and a glowing gold sun disc on the chest (glow mesh).
   Origin y=0 at the base of the plinth, face +Z. */
(function () {
  var K = SkyPropKit;
  (window.AndesProps = window.AndesProps || []).push({
    id: 'andes_inti_statue', cat: 'hero', size: 2400,
    build: function (T, r) {
      var STONE = [.42, .4, .36];
      var DARK = [.26, .25, .23];
      var BLEACH = [.62, .58, .5];
      var GOLD_STONE = [.78, .6, .28];
      var MOSS = [.16, .32, .1];
      var BMOSS = [.28, .5, .14];
      var FERN = [.12, .38, .14];
      var GOLD_GLOW = [2.0, 1.4, .4];
      var lit = [], glow = [];

      /* stepped plinth (two tiers) */
      lit.push(K.part(K.box(1000, 120, 800), DARK, { pos: [0, 60, 0], jitter: .06 }));
      lit.push(K.part(K.box(860, 80, 680), STONE, { pos: [0, 160, 0], jitter: .06 }));

      /* seated body: lap, torso, shoulders, neck, head */
      lit.push(K.part(K.box(560, 300, 420), STONE, { pos: [0, 350, 0], jitter: .05 }));
      lit.push(K.part(K.box(460, 420, 320), BLEACH, { pos: [0, 710, 0], jitter: .05 }));
      lit.push(K.part(K.box(600, 150, 360), STONE, { pos: [0, 900, 0], jitter: .05 }));
      lit.push(K.part(K.box(180, 100, 170), DARK, { pos: [0, 1010, 0], jitter: .04 }));
      lit.push(K.part(K.box(280, 300, 260), BLEACH, { pos: [0, 1160, 0], jitter: .04 }));
      /* carved brow ridge over the eyes */
      lit.push(K.part(K.box(300, 30, 40), DARK, { pos: [0, 1230, 140], jitter: .04 }));

      /* arms resting on the knees, hands in front */
      [-1, 1].forEach(function (s) {
        lit.push(K.part(K.box(150, 500, 150), STONE, { pos: [s * 340, 700, 60], jitter: .05 }));
        lit.push(K.part(K.box(130, 60, 130), BLEACH, { pos: [s * 170, 420, 250], jitter: .05 }));
        /* thighs and shins of the seated legs */
        lit.push(K.part(K.box(230, 180, 420), STONE, { pos: [s * 150, 290, 110], jitter: .05 }));
        lit.push(K.part(K.box(230, 120, 200), DARK, { pos: [s * 150, 180, 300], jitter: .05 }));
      });

      /* radiating sun-ray crown above the head, fanned across the top */
      var N = 9, CX = 0, CY = 1310;
      for (var i = 0; i < N; i++) {
        var a = (i / (N - 1) - .5) * Math.PI * .9;
        var h = 240 + (i === (N - 1) / 2 ? 90 : 0) + r() * 30;
        var d = [Math.sin(a), Math.cos(a)];
        lit.push(K.part(K.cone(34, h, 4), GOLD_STONE,
          { pos: [CX + d[0] * (150 + h / 2), CY + d[1] * (150 + h / 2), 0], rot: [0, 0, -a], jitter: .08 }));
      }

      /* mossy shoulders and knees */
      [[-210, 990, 40, 72], [210, 985, 30, 70], [-300, 930, -60, 60], [300, 925, -50, 62],
       [-120, 255, 250, 48], [120, 255, 250, 48]].forEach(function (m) {
        lit.push(K.part(K.ico(m[3] * (.92 + r() * .16), 0), r() < .5 ? MOSS : BMOSS,
          { pos: [m[0], m[1], m[2]], rot: [r() * 3, r() * 3, r() * 3], jitter: .12 }));
      });

      /* hanging vines draped over the shoulders and down the back */
      [[-300, -175], [-190, -180], [200, -178], [315, -170]].forEach(function (v, k) {
        var len = 420 + r() * 120;
        lit.push(K.part(K.cyl(7, 5, len, 5), FERN, {
          pos: [v[0], 900 - len / 2 + 40 * (k % 2), v[1]],
          rot: [(r() - .5) * .1, 0, (r() - .5) * .15], jitter: .1
        }));
      });

      /* grass tufts on the plinth steps */
      for (var g = 0; g < 10; g++) {
        var onTop = g % 2 === 0;
        var gx = (r() - .5) * (onTop ? 620 : 900), gz = (r() - .5) * (onTop ? 400 : 700);
        var gy = onTop ? 200 : 120;
        lit.push(K.part(K.cone(12 + r() * 6, 50 + r() * 40, 5), BMOSS,
          { pos: [gx, gy + 20, gz], rot: [(r() - .5) * .3, r() * 3, (r() - .5) * .3], jitter: .15 }));
      }

      /* glowing gold eyes on the face */
      [-1, 1].forEach(function (s) {
        glow.push(K.part(K.box(70, 40, 12), GOLD_GLOW, { pos: [s * 70, 1180, 131] }));
      });

      /* glowing sun disc on the chest, with a ring and short rays */
      glow.push(K.part(K.cyl(110, 110, 10, 12), GOLD_GLOW, { pos: [0, 740, 166], rot: [Math.PI / 2, 0, 0] }));
      glow.push(K.part(K.torus(130, 8, 4, 12), GOLD_GLOW, { pos: [0, 740, 170] }));
      for (var q = 0; q < 8; q++) {
        var ang = q * Math.PI / 4;
        glow.push(K.part(K.box(14, 56, 6), GOLD_GLOW, {
          pos: [Math.cos(ang) * 170, 740 + Math.sin(ang) * 170, 166], rot: [0, 0, ang - Math.PI / 2]
        }));
      }

      var g2 = new T.Group();
      g2.add(K.mesh(lit, r));
      g2.add(K.mesh(glow, r, true));
      return g2;
    }
  });
})();
