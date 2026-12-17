/* prop_cathedral.js - floating cream-and-gold cathedral palace on a rocky island. Classic script, THREE r160. */
(function () {
  var K = SkyPropKit;
  var PI = Math.PI;

  /* low-poly gable roof prism; ridge runs along Z, slopes span X. Built already scaled by S. */
  function prism(T, S, w, h, d) {
    var hw = w * S / 2, hh = h * S, hd = d * S / 2;
    var a = [-hw, 0, -hd], b = [hw, 0, -hd], c = [hw, 0, hd], e = [-hw, 0, hd], rA = [0, hh, -hd], rB = [0, hh, hd];
    var tris = [a, e, rB, a, rB, rA, b, rA, rB, b, rB, c, c, rB, e, a, rA, b];
    var arr = [];
    tris.forEach(function (p) { arr.push(p[0], p[1], p[2]); });
    var g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(arr, 3));
    return g;
  }

  SkyProps.push({
    id: 'cathedral',
    cat: 'far',
    size: 4000,
    build: function (T, rnd) {
      var S = 2.2 * (0.95 + 0.1 * rnd());   /* world scale (base units -> world units), slight per-call variation */
      var H = 820;                           /* island underside depth: shifts everything so the bottom sits at y=0 */
      var CREAM = [1, .95, .86], GOLD = K.PAL.gold, GLOW = [1.9, 1.45, .75], LAMP = [1.8, 1.6, 1.1];
      function V(x, y, z) { return [x * S, (y + H) * S, z * S]; }
      function P(geo, col, pos, rot, jit) { return K.part(geo, col, { pos: pos, rot: rot || [0, 0, 0], jitter: jit || 0 }); }
      var parts = [], glow = [], rose = [];

      /* ---- rocky island ---- */
      var R = 1000;
      parts.push(P(K.cyl(R * S, R * .94 * S, R * .12 * S, 12), K.PAL.grass, V(0, -60, 0), null, .08));
      parts.push(P(K.cone(R * .94 * S, 700 * S, 10), K.PAL.stone, V(0, -470, 0), [PI, 0, 0], .12));
      var rubble = [[300, -600, -200, 260], [-420, -520, 250, 200], [150, -760, 380, 150]];
      rubble.forEach(function (q) {
        parts.push(P(K.ico(q[3] * S * (0.9 + 0.2 * rnd()), 0), K.PAL.stone,
          V(q[0] + (rnd() - .5) * 40, q[1], q[2]), [rnd() * PI, rnd() * PI, 0], .12));
      });

      /* ---- plaza ---- */
      parts.push(P(K.box(1000 * S, 40 * S, 1100 * S), CREAM, V(0, 20, 0), null, .03));

      /* ---- nave + transept + gable roofs ---- */
      parts.push(P(K.box(220 * S, 300 * S, 560 * S), CREAM, V(0, 190, 0), null, .03));
      parts.push(P(prism(T, S, 240, 170, 580), GOLD, V(0, 340, 0), null, .05));
      parts.push(P(K.box(560 * S, 220 * S, 150 * S), CREAM, V(0, 150, 0), null, .03));
      parts.push(P(prism(T, S, 150, 90, 560), GOLD, V(0, 260, 0), [0, PI / 2, 0], .05));

      /* ---- twin towers with belfries and spires ---- */
      for (var sx = -1; sx <= 1; sx += 2) {
        var sp = 320 + 160 * rnd();
        parts.push(P(K.box(100 * S, 420 * S, 100 * S), CREAM, V(sx * 160, 250, 200), null, .03));
        parts.push(P(K.box(84 * S, 110 * S, 84 * S), CREAM, V(sx * 160, 515, 200), null, .03));
        parts.push(P(K.cone(60 * S, sp * S, 4), GOLD, V(sx * 160, 570 + sp / 2, 200), [0, PI / 4, 0], .04));
        glow.push(P(K.octa(18 * S), LAMP, V(sx * 160, 570 + sp + 18, 200)));
      }

      /* ---- flying buttresses (quarter arcs) with piers and pinnacles ---- */
      var buttressZ = [-200, -60, 80];
      for (sx = -1; sx <= 1; sx += 2) {
        buttressZ.forEach(function (z) {
          var arcGeo = new T.TorusGeometry(160 * S, 12 * S, 3, 10, PI / 2);
          if (sx > 0) parts.push(P(arcGeo, GOLD, V(110, 120, z), null, .03));
          else parts.push(P(arcGeo, GOLD, V(-110, 120, z), [0, PI, 0], .03));
          parts.push(P(K.box(40 * S, 120 * S, 40 * S), CREAM, V(sx * 270, 100, z), null, .03));
          parts.push(P(K.cone(16 * S, 60 * S, 4), GOLD, V(sx * 270, 190, z), [0, PI / 4, 0], .05));
        });
      }

      /* ---- glowing windows (planes, 2 tris each) ---- */
      for (sx = -1; sx <= 1; sx += 2) {
        [-230, -150, -70, 10, 90].forEach(function (z) {
          glow.push(P(K.plane(26 * S, 60 * S), GLOW, V(sx * 111.5, 190, z), [0, sx * PI / 2, 0]));
        });
        glow.push(P(K.plane(30 * S, 70 * S), GLOW, V(sx * 60, 130, 281.5)));
        [-30, 30].forEach(function (z) {
          glow.push(P(K.plane(22 * S, 60 * S), GLOW, V(sx * 281.5, 150, z), [0, sx * PI / 2, 0]));
        });
        glow.push(P(K.plane(22 * S, 50 * S), GLOW, V(sx * 160, 200, 251.5)));
        glow.push(P(K.plane(22 * S, 50 * S), GLOW, V(sx * 160, 330, 251.5)));
        glow.push(P(K.plane(24 * S, 60 * S), GLOW, V(sx * 160, 515, 243.5)));
        glow.push(P(K.plane(22 * S, 50 * S), GLOW, V(sx * 211.5, 250, 200), [0, sx * PI / 2, 0]));
      }

      /* ---- rose window: separate mesh so it can slowly turn ---- */
      rose.push(P(new T.CircleGeometry(70 * S, 16), [1.8, 1.35, .7], [0, 0, -.5 * S]));
      rose.push(P(K.torus(70 * S, 7 * S, 3, 12), [1.6, 1.2, .5], [0, 0, 0]));
      for (var i = 0; i < 6; i++) {
        rose.push(P(K.box(140 * S, 6 * S, 4 * S), [1.6, 1.2, .5], [0, 0, 0], [0, 0, i * PI / 6]));
      }
      var roseMesh = K.mesh(rose, rnd, true);
      var rp = V(0, 215, 281);
      roseMesh.position.set(rp[0], rp[1], rp[2]);
      roseMesh.userData.update = function (t) { roseMesh.rotation.z = t * 0.04; };

      var group = new T.Group();
      group.add(K.mesh(parts, rnd));
      group.add(K.mesh(glow, rnd, true));
      group.add(roseMesh);
      return group;
    }
  });
})();
