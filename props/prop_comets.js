/* prop_comets.js - three slow shooting stars: faceted gold-white heads with long tapered
   trails fading gold -> rose -> violet, plus a few sparkle points. Classic script. */
(function () {
  var K = SkyPropKit;
  SkyProps.push({
    id: 'comets', cat: 'sky', size: 900,
    build: function (T, r) {
      var DX = 1, DY = -0.35, DL = Math.sqrt(DX * DX + DY * DY);
      var dx = DX / DL, dy = DY / DL;               /* travel direction (unit, xy plane) */
      var ang = Math.atan2(dy, dx);                 /* euler z that aligns +X with travel */
      var SEGS = 10, LEN = 520, SPAN = 260;         /* trail segments, trail length, drift loop span */
      var SPEED = 18;                               /* drift units per second */

      /* head positions and scales, loosely fanned so the three read as separate comets */
      var comets = [
        { x: -60, y: 40, z: 0, s: 1.0 },
        { x: 70, y: -30, z: -45, s: 0.8 },
        { x: -190, y: -70, z: 35, s: 0.9 }
      ];

      /* trail colour ramp (vertex colours, >1 is allowed for glow): gold-white -> rose -> violet */
      var STOPS = [[2.0, 1.85, 1.45], [1.25, 0.62, 0.72], [0.66, 0.5, 0.96]];
      function trailCol(t) {
        var a, b, u;
        if (t < 0.45) { a = STOPS[0]; b = STOPS[1]; u = t / 0.45; }
        else { a = STOPS[1]; b = STOPS[2]; u = (t - 0.45) / 0.55; }
        var k = 1 - 0.7 * t;                        /* fade intensity toward the tail */
        return [(a[0] + (b[0] - a[0]) * u) * k, (a[1] + (b[1] - a[1]) * u) * k, (a[2] + (b[2] - a[2]) * u) * k];
      }

      var parts = [];
      var sparkPos = [], sparkCol = [];

      comets.forEach(function (c) {
        /* faceted head: low-detail icosahedron, jitter gives per-facet gold/white variation */
        var hr = 16 * c.s * (0.92 + r() * 0.16);
        parts.push(K.part(K.ico(hr, 1), [1.9, 1.8, 1.4], { pos: [c.x, c.y, c.z], jitter: 0.18 }));

        /* stacked tapered glow strips behind the head, along the travel direction */
        var a = ang + (r() - 0.5) * 0.03;           /* tiny per-comet angle variation */
        var ca = Math.cos(a), sa = Math.sin(a);
        var seg = LEN / SEGS * 1.15;                /* slight overlap so strips join */
        for (var i = 0; i < SEGS; i++) {
          var t = (i + 0.5) / SEGS;
          var s = (i + 0.5) * LEN / SEGS;
          var w = (15 * (1 - t) + 2) * c.s;         /* taper width toward the tail */
          var px = c.x - ca * s, py = c.y - sa * s;
          parts.push(K.part(K.box(seg, w, w * 0.5), trailCol(t),
            { pos: [px, py, c.z], rot: [0, 0, a], jitter: 0.06 }));
        }

        /* sparkles scattered in a soft cloud around this comet */
        var n = 20;
        for (var j = 0; j < n; j++) {
          var ss = r() * LEN * 1.1, off = (r() - 0.5) * 70 * c.s;
          var sx = c.x - ca * ss - sa * off, sy = c.y - sa * ss + ca * off, sz = c.z + (r() - 0.5) * 80;
          sparkPos.push(sx, sy, sz);
          var gold = r() < 0.6;
          var k = 0.9 + r() * 0.6;
          if (gold) sparkCol.push(1.8 * k, 1.6 * k, 1.2 * k);
          else sparkCol.push(1.2 * k, 0.8 * k, 1.1 * k);
        }
      });

      var drift = new T.Group();
      drift.add(K.mesh(parts, r, true));

      var sg = new T.BufferGeometry();
      sg.setAttribute('position', new T.Float32BufferAttribute(sparkPos, 3));
      sg.setAttribute('color', new T.Float32BufferAttribute(sparkCol, 3));
      var sm = new T.PointsMaterial({
        size: 9, sizeAttenuation: true, vertexColors: true, transparent: true, opacity: 0.9,
        depthWrite: false, blending: T.AdditiveBlending
      });
      drift.add(new T.Points(sg, sm));

      /* slow drift along the trail direction, looping over SPAN units */
      var root = new T.Group();
      root.add(drift);
      root.userData.update = function (t) {
        var u = ((t * SPEED) % SPAN) - SPAN / 2;
        drift.position.set(dx * u, dy * u, 0);
      };
      return root;
    }
  });
})();
