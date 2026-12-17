/* Andes prop: Viracocha creator-god totem monolith (Tiwanaku gateway style). */
(function () {
  var K = SkyPropKit;
  var STONE = [.42, .4, .36], DARK = [.26, .25, .23], BLEACH = [.62, .58, .5];
  var MOSS = [.16, .32, .1], BMOSS = [.28, .5, .14], FERN = [.12, .38, .14];
  var GLOW = [.3, 1.6, 1.4], GOLD = [2.0, 1.4, .4];

  (window.AndesProps = window.AndesProps || []).push({
    id: 'andes_viracocha',
    cat: 'hero',
    size: 2000,
    build: function (T, r) {
      var P = K.part, lit = [], glow = [], i, a, side, x, z, y;

      /* stepped base plinth and terrace */
      lit.push(P(K.box(680, 120, 420), DARK, { pos: [0, 60, 0], jitter: .08 }));
      lit.push(P(K.box(600, 40, 360), STONE, { pos: [0, 140, 0], jitter: .08 }));

      /* monolith slab (front face at z=100) */
      lit.push(P(K.box(440, 1260, 200), STONE, { pos: [0, 790, 0], jitter: .1 }));

      /* Viracocha figure: head block, torso, sun-bleached relief */
      lit.push(P(K.box(180, 240, 40), BLEACH, { pos: [0, 1300, 120], jitter: .06 }));
      lit.push(P(K.box(200, 420, 40), STONE, { pos: [0, 880, 120], jitter: .08 }));

      /* staffs held in each hand, with carved tops */
      for (i = -1; i <= 1; i += 2) {
        lit.push(P(K.cyl(16, 16, 840, 6), DARK, { pos: [i * 170, 820, 130], jitter: .05 }));
        glow.push(P(K.octa(34), GLOW, { pos: [i * 170, 1260, 130] }));
      }

      /* stepped geometric headdress */
      lit.push(P(K.box(520, 110, 220), STONE, { pos: [0, 1475, 0], jitter: .08 }));
      lit.push(P(K.box(440, 100, 200), BLEACH, { pos: [0, 1580, 0], jitter: .08 }));
      lit.push(P(K.box(340, 90, 180), STONE, { pos: [0, 1665, 0], jitter: .08 }));
      lit.push(P(K.box(230, 80, 160), BLEACH, { pos: [0, 1740, 0], jitter: .06 }));

      /* rays fanning out from the headdress crown */
      for (i = 0; i < 5; i++) {
        a = (i - 2) * .42;
        lit.push(P(K.cone(20, 220, 4), BLEACH, {
          pos: [Math.sin(a) * 230, 1800 + Math.cos(a) * 230, 0],
          rot: [0, 0, -a], jitter: .1
        }));
      }

      /* glowing carved lines on the slab face */
      for (y = 330; y <= 1050; y += 240) {
        glow.push(P(K.box(400, 8, 6), GLOW, { pos: [0, y, 103] }));
      }
      for (i = 0; i < 5; i++) {
        side = (i % 2) ? 1 : -1;
        glow.push(P(K.box(10, 90, 6), GLOW, {
          pos: [side * 120, 600 + i * 100, 103],
          rot: [0, 0, side * .6]
        }));
      }

      /* glowing eyes and chest sun-disc */
      glow.push(P(K.box(44, 18, 10), GLOW, { pos: [-40, 1320, 144] }));
      glow.push(P(K.box(44, 18, 10), GLOW, { pos: [40, 1320, 144] }));
      glow.push(P(K.torus(90, 8, 4, 14), GOLD, { pos: [0, 1000, 126] }));

      /* mossy rocks at the base */
      for (i = 0; i < 6; i++) {
        side = (i % 2) ? 1 : -1;
        x = side * (250 + r() * 130);
        z = (r() - .5) * 380;
        lit.push(P(K.ico(70, 0), MOSS, {
          pos: [x, 30, z], scale: [1, .5, 1.1], jitter: .2
        }));
      }

      /* fern fronds growing around the base, leaning outward */
      for (i = 0; i < 10; i++) {
        side = (i % 2) ? 1 : -1;
        x = side * (300 + r() * 80);
        z = (r() - .5) * 400;
        lit.push(P(K.cone(44, 260, 4), (i % 3) ? FERN : BMOSS, {
          pos: [x, 130, z],
          rot: [0, 0, -side * (.35 + r() * .2)],
          jitter: .15
        }));
      }

      var g = new T.Group();
      g.add(K.mesh(lit, r));
      g.add(K.mesh(glow, r, true));
      return g;
    }
  });
})();
