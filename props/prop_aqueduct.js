/* Prop: broken Roman-style sky aqueduct. Arches run along X, face +Z. Right end is broken:
   last arch missing, stub pier, ragged channel end with a glowing teal spill, drifting stone blocks. */
(function () {
  var K = SkyPropKit;
  SkyProps.push({
    id: 'aqueduct', cat: 'far', size: 3000,
    build: function (T, r) {
      var P = K.PAL;
      var N = 7;          // arches
      var S = 420;        // pier spacing
      var PW = 80;        // pier width (X)
      var DEP = 90;       // pier depth (Z)
      var TOP = 1900;     // arch springing height
      var AR = 170;       // arch radius (centre line)
      var TUBE = 34;      // arch tube radius
      var STONE = [.8, .7, .72];
      var CREAM = P.cream;
      var TEAL = [.55, 1.45, 1.4];   // glow > 1 for bloom-ish brightness
      var parts = [], glow = [], debris = [];
      var g = new T.Group();

      function box() { return K.box(1, 1, 1); }

      /* piers, plinths and capitals */
      for (var i = 0; i <= N; i++) {
        var x = (i - N / 2) * S;
        var h = (i === 7) ? 1150 : TOP;       // pier 7 is a broken stub
        parts.push(K.part(box(), STONE, { pos: [x, h / 2, 0], scale: [PW, h, DEP], jitter: .08 }));
        parts.push(K.part(box(), P.stone, { pos: [x, 30, 0], scale: [PW + 40, 60, DEP + 30], jitter: .05 }));
        parts.push(K.part(box(), CREAM, {
          pos: [x, h + 22, 0],
          rot: [0, 0, i === 7 ? .18 : 0],
          scale: [PW + 30, 44, DEP + 30],
          jitter: .04
        }));
      }

      /* half-round arches between piers; the last one (outermost right) is gone */
      for (var j = 0; j < N - 1; j++) {
        var xc = (j - (N - 1) / 2) * S;
        var arch = new T.TorusGeometry(AR, TUBE, 4, 10, Math.PI); // arc = upper half
        parts.push(K.part(arch, STONE, { pos: [xc, TOP, 0], jitter: .1 }));
      }

      /* water channel: stone trough, glowing water, ragged broken end */
      var x0 = -1470, xEnd = 1090;
      var xm = (x0 + xEnd) / 2, xl = xEnd - x0;
      parts.push(K.part(box(), STONE, { pos: [xm, 2112, 0], scale: [xl, 40, 84], jitter: .05 }));
      parts.push(K.part(box(), STONE, { pos: [1122, 2098, 0], rot: [0, 0, -.35], scale: [64, 36, 84], jitter: .06 }));
      glow.push(K.part(box(), TEAL, { pos: [xm, 2138, 0], scale: [xl - 10, 16, 52], jitter: .04 }));

      /* spill falling off the broken end: thin glowing streaks of varying length */
      var lens = [1500, 1900, 1250];
      for (var k = 0; k < 3; k++) {
        var L = lens[k];
        glow.push(K.part(box(), TEAL, { pos: [1098 + k * 16, 2130 - L / 2, 0], scale: [10, L, 10], jitter: .05 }));
      }

      /* drifting debris from the collapsed arch and crown */
      for (var d = 0; d < 9; d++) {
        var s = 34 + r() * 52;
        debris.push(K.part(box(), (d % 3 === 0) ? P.peach : STONE, {
          pos: [1150 + r() * 420, 1450 + r() * 750, (r() - .5) * 320],
          rot: [r() * 3, r() * 3, r() * 3],
          scale: [s * (.9 + r() * .6), s * (.7 + r() * .5), s * (.9 + r() * .6)],
          jitter: .1
        }));
      }

      var main = K.mesh(parts, r);
      var water = K.mesh(glow, r, true);
      var rubble = K.mesh(debris, r);
      rubble.userData.update = function (t) {
        rubble.position.y = Math.sin(t * .5) * 14;
        rubble.rotation.y = Math.sin(t * .21) * .04;
      };

      g.add(main);
      g.add(water);
      g.add(rubble);
      return g;
    }
  });
})();
