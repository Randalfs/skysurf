/* Andes prop: clump of giant ferns, broad leaves, grass, heliconia and orchids. */
(function () {
  var K = SkyPropKit;
  (window.AndesProps = window.AndesProps || []).push({
    id: 'andes_ferns', cat: 'island', size: 420,
    build: function (T, r) {
      var PAL_FERN = [.12, .38, .14], PAL_DEEP = [.06, .2, .08], PAL_LEAF = [.35, .6, .16];
      var PAL_GRASS = [.28, .5, .14], PAL_MOSS = [.16, .32, .1];
      var MAG = [.7, .1, .35], ORA = [.9, .4, .1], VIO = [.4, .2, .7], GOLD = [.95, .7, .2];

      function rr(a, b) { return a + (b - a) * r(); }

      /* flat double-sided blade in local space: spine along +X (outward), droops by bend, base at origin */
      function blade(L, W, bend, S) {
        var Lp = [], Rp = [], pos = [];
        for (var i = 0; i <= S; i++) {
          var t = i / S;
          var x = L * 0.9 * Math.pow(t, 1.15);
          var y = L * (0.75 * t - bend * t * t);
          var w = W * (1 - t * 0.85) * Math.min(1, t * 4 + 0.25);
          Lp.push([x, y, -w]); Rp.push([x, y, w]);
        }
        function v(a) { pos.push(a[0], a[1], a[2]); }
        for (var j = 0; j < S; j++) {
          var a = Lp[j], b = Rp[j], c = Lp[j + 1], d = Rp[j + 1];
          v(a); v(c); v(b); v(b); v(c); v(d);   /* front */
          v(b); v(c); v(a); v(d); v(c); v(b);   /* back */
        }
        var g = new T.BufferGeometry();
        g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
        return g;
      }

      var root = new T.Group();
      var fernA = [], fernB = [], leaves = [], grass = [], flowers = [], mound = [];
      var sway = [];

      /* low mossy mound at the base */
      mound.push(K.part(K.ico(70, 0), PAL_MOSS, { pos: [0, 8, 0], scale: [1.5, .42, 1.2], jitter: .12 }));
      root.add(K.mesh(mound, r));

      /* giant ferns: arching fronds around the clump */
      for (var i = 0; i < 12; i++) {
        var fa = i / 12 * Math.PI * 2 + rr(-.2, .2);
        var fg = blade(rr(150, 250), rr(16, 26), rr(.35, .6), 4);
        var fc = i % 3 === 0 ? PAL_DEEP : PAL_FERN;
        (i % 2 ? fernA : fernB).push(K.part(fg, fc, { pos: [0, rr(0, 14), 0], rot: [0, fa, 0], jitter: .25 }));
      }

      /* broad tropical leaves */
      for (var l = 0; l < 6; l++) {
        leaves.push(K.part(blade(rr(90, 130), rr(30, 40), .12, 5), PAL_LEAF,
          { pos: [0, rr(20, 60), 0], rot: [0, l / 6 * Math.PI * 2 + rr(-.3, .3), 0], jitter: .2 }));
      }

      /* tall grass blades */
      for (var g2 = 0; g2 < 22; g2++) {
        grass.push(K.part(blade(rr(50, 120), rr(4, 7), .5, 2), PAL_GRASS,
          { pos: [rr(-70, 70), 0, rr(-70, 70)], rot: [0, rr(0, 6.28), 0], jitter: .2 }));
      }

      /* heliconia: three stacked bracts per stalk */
      var cols = [ORA, MAG, ORA];
      for (var h = 0; h < 3; h++) {
        var hx = rr(-50, 50), hz = rr(-50, 50);
        for (var k = 0; k < 3; k++) {
          flowers.push(K.part(K.cone(rr(7, 9), rr(40, 50), 6), cols[(h + k) % 3],
            { pos: [hx + (k - 1) * 8, 70 + k * 38, hz], rot: [0, 0, (k - 1) * .35], jitter: .12 }));
        }
      }

      /* orchids: three flat petals and a gold centre */
      var oc = [MAG, VIO, ORA, VIO, MAG, ORA];
      for (var o = 0; o < 6; o++) {
        var cx = rr(-110, 110), cy = rr(50, 180), cz = rr(-90, 90);
        for (var p = 0; p < 3; p++) {
          var pa = p * 2.094 + rr(-.2, .2);
          flowers.push(K.part(K.octa(10), oc[o],
            { pos: [cx + Math.cos(pa) * 8, cy, cz + Math.sin(pa) * 8], rot: [0, pa, 0], scale: [1.3, .22, .8], jitter: .1 }));
        }
        flowers.push(K.part(K.ico(4, 0), GOLD, { pos: [cx, cy + 1, cz] }));
      }

      var groups = [fernA, fernB, leaves, grass, flowers];
      for (var gi = 0; gi < groups.length; gi++) {
        var m = K.mesh(groups[gi], r);
        root.add(m);
        sway.push(m);
      }

      /* allocation-free sway about the base */
      root.userData.update = function (t, dt) {
        for (var s = 0; s < sway.length; s++) {
          var sm = sway[s];
          sm.rotation.z = Math.sin(t * 1.3 + s * 1.7) * 0.05;
          sm.rotation.x = Math.cos(t * 0.9 + s * 2.3) * 0.035;
        }
      };
      return root;
    }
  });
})();
