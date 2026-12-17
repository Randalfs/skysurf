(function () {
  var K = window.SkyPropKit;
  var GOLD = [.95, .7, .2], GOLD_GLOW = [2.0, 1.4, .4], STONE = [.42, .4, .36], TEAL_GLOW = [.3, 1.6, 1.4];
  var STONES = 8, MOTES = 110, RING_R = 260, SUN_R = 120;

  (window.AndesProps = window.AndesProps || []).push({
    id: 'andes_sundisc',
    cat: 'sky',
    size: 600,
    build: function (T, r) {
      var root = new T.Group();
      var body = new T.Group();
      root.add(body);

      /* golden sun disc (Inti) facing +Z, with radiating rays */
      var litParts = [K.part(K.cyl(SUN_R, SUN_R, 14, 24), GOLD, { rot: [Math.PI / 2, 0, 0], jitter: .06 })];
      for (var i = 0; i < 12; i++) {
        var ra = i / 12 * Math.PI * 2 + (r() - .5) * .1;
        var len = 66 + r() * 22;
        litParts.push(K.part(K.cone(20, len, 4), GOLD, {
          pos: [Math.cos(ra) * (SUN_R + 52), Math.sin(ra) * (SUN_R + 52), 0],
          rot: [0, 0, ra - Math.PI / 2], jitter: .08
        }));
      }
      body.add(K.mesh(litParts, r));

      /* glowing sun face and teal halo ring */
      var glowParts = [
        K.part(K.cyl(SUN_R - 12, SUN_R - 12, 2, 24), GOLD_GLOW, { rot: [Math.PI / 2, 0, 0], pos: [0, 0, 8], jitter: .05 }),
        K.part(K.torus(RING_R * .58, 6, 4, 24), TEAL_GLOW, { jitter: .1 })
      ];
      var glow = K.mesh(glowParts, r, true);
      body.add(glow);

      /* ring of rotating rune stones with glowing glyphs */
      var ring = new T.Group();
      var stoneParts = [], runeParts = [];
      for (var s = 0; s < STONES; s++) {
        var a = s / STONES * Math.PI * 2 + (r() - .5) * .15;
        var rr = RING_R + (r() - .5) * 12;
        var phi = a - Math.PI / 2;
        var cx = Math.cos(a) * rr, cy = Math.sin(a) * rr;
        stoneParts.push(K.part(K.box(34 + r() * 8, 64 + r() * 12, 16), STONE, {
          pos: [cx, cy, 0], rot: [0, 0, phi], jitter: .15
        }));
        for (var j = 0; j < 3; j++) {
          var dy = (j - 1) * 20;
          /* rotate local (0, dy) by phi, then offset to the stone's ring position */
          var gx = cx - Math.sin(phi) * dy, gy = cy + Math.cos(phi) * dy;
          runeParts.push(K.part(K.box(8 + r() * 10, 4, 1), TEAL_GLOW, {
            pos: [gx, gy, 8.5], rot: [0, 0, phi], jitter: .1
          }));
        }
      }
      ring.add(K.mesh(stoneParts, r));
      ring.add(K.mesh(runeParts, r, true));
      body.add(ring);

      /* tiny orbiting motes */
      var pos = new Float32Array(MOTES * 3), col = new Float32Array(MOTES * 3);
      for (var m = 0; m < MOTES; m++) {
        var ang = r() * Math.PI * 2, rad = 180 + r() * 190;
        pos[m * 3] = Math.cos(ang) * rad;
        pos[m * 3 + 1] = Math.sin(ang) * rad;
        pos[m * 3 + 2] = (r() - .5) * 160;
        var k = .8 + .4 * r();
        if (r() < .5) { col[m * 3] = .5 * k; col[m * 3 + 1] = 1.6 * k; col[m * 3 + 2] = 1.4 * k; }
        else { col[m * 3] = 1.8 * k; col[m * 3 + 1] = 1.3 * k; col[m * 3 + 2] = .5 * k; }
      }
      var mg = new T.BufferGeometry();
      mg.setAttribute('position', new T.BufferAttribute(pos, 3));
      mg.setAttribute('color', new T.BufferAttribute(col, 3));
      var mm = new T.PointsMaterial({
        size: 9, sizeAttenuation: true, vertexColors: true, transparent: true,
        blending: T.AdditiveBlending, depthWrite: false
      });
      var motes = new T.Points(mg, mm);
      body.add(motes);

      root.userData.update = function (t, dt) {
        body.position.y = Math.sin(t * .8) * 10;
        body.rotation.y = Math.sin(t * .3) * .12;
        ring.rotation.z = t * .25;
        motes.rotation.z = -t * .4;
        glow.scale.setScalar(1 + .03 * Math.sin(t * 1.7));
      };
      return root;
    }
  });
})();
