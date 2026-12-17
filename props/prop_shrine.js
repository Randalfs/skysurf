/* prop_shrine: floating island with a row of three vermilion torii gates leading
   to a small shrine, glowing paper lanterns and a stone fox statue pair.
   Origin y=0 at the bottom tip of the island rock, face +Z. */
(function () {
  var K = SkyPropKit;
  SkyProps.push({
    id: 'shrine', cat: 'island', size: 800,
    build: function (T, r) {
      var P = K.PAL;
      var VERM = [1, .38, .38];
      var VERM_DARK = [.84, .26, .3];
      var CREAM = [1, .93, .84];
      var LANTERN = [1.7, 1.2, .55];
      var lit = [], glow = [];

      /* island: top surface sits at Y0, rock tip reaches y=0 */
      var R = 340 + r() * 40;
      var depth = 280 + r() * 40;
      var Y0 = R * .12 + depth;
      var base = K.islandBase(R, depth, r, P.grass, P.stone);
      base.forEach(function (p) { p.pos[1] += Y0; lit.push(p); });

      /* a couple of rocks on the top */
      lit.push(K.part(K.rock(20 + r() * 8, r, .3), P.stone, { pos: [-120, Y0 + 6, 40], rot: [0, r() * 3, 0], jitter: .1 }));
      lit.push(K.part(K.rock(14 + r() * 6, r, .3), P.stone, { pos: [130, Y0 + 4, -60], rot: [0, r() * 3, 0], jitter: .1 }));

      /* torii gate: pillars, kasagi (top beam), nuki (lower beam), all in the XY plane */
      function torii(z, s) {
        var W = 110 * s, H = 190 * s;
        var c = VERM, cd = VERM_DARK;
        [-1, 1].forEach(function (side) {
          lit.push(K.part(K.cyl(6 * s, 8 * s, H, 6), c, { pos: [side * W / 2, Y0 + H / 2, z], jitter: .05 }));
        });
        lit.push(K.part(K.box(W + 64 * s, 14 * s, 24 * s), cd, { pos: [0, Y0 + H, z], jitter: .05 }));
        lit.push(K.part(K.box(W + 90 * s, 9 * s, 26 * s), c, { pos: [0, Y0 + H + 12 * s, z], jitter: .05 }));
        lit.push(K.part(K.box(W + 16 * s, 10 * s, 14 * s), cd, { pos: [0, Y0 + H * .76, z], jitter: .05 }));
        /* hanging lantern from the nuki beam */
        glow.push(K.part(K.sphere(9 * s, 6, 4), LANTERN, { pos: [0, Y0 + H * .6, z], scale: [1, 1.3, 1] }));
      }
      var gates = [[-190, 1.0], [-120, .92], [-50, .84]];
      gates.forEach(function (g) { torii(g[0], g[1] * (.97 + r() * .06)); });

      /* shrine on the back half of the island */
      var sz = 110;
      lit.push(K.part(K.box(150, 14, 130), P.stone, { pos: [0, Y0 + 7, sz], jitter: .06 }));
      lit.push(K.part(K.box(96, 56, 74), CREAM, { pos: [0, Y0 + 14 + 28, sz], jitter: .04 }));
      /* two-tier pagoda roof */
      lit.push(K.part(K.cone(92, 46, 4), P.deepViolet, { pos: [0, Y0 + 70 + 23, sz], rot: [0, Math.PI / 4, 0], jitter: .05 }));
      lit.push(K.part(K.cone(64, 34, 4), P.violet, { pos: [0, Y0 + 116 + 17, sz], rot: [0, Math.PI / 4, 0], jitter: .05 }));
      /* glowing door */
      glow.push(K.part(K.box(30, 40, 2), LANTERN, { pos: [0, Y0 + 34, sz + 37.5] }));

      /* shrine eave lanterns with short hanging strings */
      [-1, 1].forEach(function (sx) {
        [-1, 1].forEach(function (sg) {
          var x = sx * 76, z = sz + sg * 58, y = Y0 + 58;
          lit.push(K.part(K.box(1.5, 12, 1.5), P.dark, { pos: [x, y + 6, z] }));
          glow.push(K.part(K.sphere(8 + r() * 1.5, 6, 4), LANTERN, { pos: [x, y - 6, z], scale: [1, 1.3, 1] }));
        });
      });

      /* stone fox pair flanking the shrine door, facing +Z */
      [-1, 1].forEach(function (side) {
        var fx = side * 52, fz = sz + 56;
        var S = P.stone;
        lit.push(K.part(K.box(16, 22, 24), S, { pos: [fx, Y0 + 14 + 11, fz], jitter: .05 }));
        lit.push(K.part(K.octa(10), S, { pos: [fx, Y0 + 14 + 32, fz + 12], scale: [1, 1.1, .9], jitter: .05 }));
        lit.push(K.part(K.cone(3.5, 10, 3), S, { pos: [fx - 4, Y0 + 14 + 44, fz + 10], jitter: .05 }));
        lit.push(K.part(K.cone(3.5, 10, 3), S, { pos: [fx + 4, Y0 + 14 + 44, fz + 10], jitter: .05 }));
        lit.push(K.part(K.box(8, 8, 18), S, { pos: [fx + side * 4, Y0 + 14 + 8, fz - 16], jitter: .05 }));
      });

      var g = new T.Group();
      g.add(K.mesh(lit, r, false));
      g.add(K.mesh(glow, r, true));
      return g;
    }
  });
})();
