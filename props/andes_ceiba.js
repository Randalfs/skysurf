(function(){
  window.AndesProps = window.AndesProps || [];
  window.AndesProps.push({
    id: 'andes_ceiba', cat: 'island', size: 1500,
    build: function (T, r) {
      var K = SkyPropKit, P = K.PAL;
      var H = 950, bark = [.2, .13, .08], stone = [.42, .4, .36], moss = [.16, .32, .1];
      var lit = [], glow = [], canopyParts = [];
      function j(a, b) { return a + (b - a) * r(); }
      var up = new T.Vector3(0, 1, 0);
      function aim(d) {
        var q = new T.Quaternion().setFromUnitVectors(up, d.clone().normalize());
        var e = new T.Euler().setFromQuaternion(q);
        return [e.x, e.y, e.z];
      }

      /* main trunk, tapering */
      lit.push(K.part(K.cyl(44, 70, H, 8), bark, { pos: [0, H / 2, 0], jitter: .15 }));

      /* six buttress roots: wide base on the ground, tip climbing into the trunk */
      for (var i = 0; i < 6; i++) {
        var a = i * Math.PI / 3 + j(-.25, .25);
        var base = new T.Vector3(Math.cos(a) * j(180, 220), 0, Math.sin(a) * j(180, 220));
        var tip = new T.Vector3(Math.cos(a) * j(50, 70), j(120, 170), Math.sin(a) * j(50, 70));
        var dir = tip.clone().sub(base);
        var mid = base.clone().add(tip).multiplyScalar(.5);
        lit.push(K.part(K.cone(j(55, 75), dir.length(), 8), bark, { pos: [mid.x, mid.y, mid.z], rot: aim(dir), jitter: .15 }));
      }

      /* old stone block gripped by the roots, with moss cap */
      lit.push(K.part(K.box(300, 200, 240), stone, { pos: [230, 100, 0], rot: [0, .12, 0], jitter: .12 }));
      lit.push(K.part(K.box(310, 36, 250), moss, { pos: [230, 206, 0], rot: [0, .12, 0], jitter: .2 }));

      /* bromeliads: rosettes of leaves clinging to the trunk */
      function bromel(y, b) {
        var rad = 70 - 26 * (y / H) + 4;
        var cx = Math.cos(b) * rad, cz = Math.sin(b) * rad;
        for (var k = 0; k < 6; k++) {
          var lb = b + (k - 2.5) * .5 + j(-.1, .1);
          var d = new T.Vector3(Math.cos(lb) * .6, .8, Math.sin(lb) * .6);
          var h = j(34, 44);
          var c = d.clone().normalize().multiplyScalar(h / 2);
          lit.push(K.part(K.cone(10, h, 6), [.12, .42, .14], { pos: [cx + c.x, y + c.y, cz + c.z], rot: aim(d), jitter: .12 }));
        }
        var fl = new T.Vector3(Math.cos(b) * .6, .8, Math.sin(b) * .6).normalize().multiplyScalar(40);
        glow.push(K.part(K.octa(5), [1.8, .8, .2], { pos: [cx + fl.x, y + fl.y, cz + fl.z], jitter: .05 }));
      }
      bromel(300, .7);
      bromel(560, 2.9);

      /* glowing carvings on the trunk and the block (spiritual marks) */
      [520, 640, 760].forEach(function (y, idx) {
        glow.push(K.part(K.octa(14), [.3, 1.6, 1.4], { pos: [0, y, 72 - 26 * (y / H) + 6], scale: [1, 1.4, .6], jitter: .05 }));
      });
      glow.push(K.part(K.cyl(45, 45, 4, 10), [.3, 1.6, 1.4], { pos: [230, 110, 121], rot: [Math.PI / 2, 0, 0] }));
      glow.push(K.part(K.torus(48, 3, 5, 12), [2.0, 1.4, .4], { pos: [230, 110, 122] }));

      /* layered umbrella canopy, relative to pivot at trunk top */
      var greens = [[.35, .6, .16], [.12, .38, .14], [.28, .5, .14], [.06, .2, .08], [.16, .32, .1]];
      var layers = [{ n: 6, R: 170, y: 110 }, { n: 7, R: 290, y: 40 }, { n: 7, R: 380, y: -20 }];
      layers.forEach(function (L, l) {
        for (var k = 0; k < L.n; k++) {
          var ang = k / L.n * Math.PI * 2 + j(-.2, .2) + l * .4;
          var rad = L.R * j(.85, 1.05);
          var cr = j(95, 130);
          canopyParts.push(K.part(K.ico(1, 0), greens[(k + l) % 5], {
            pos: [Math.cos(ang) * rad, L.y + j(-20, 20), Math.sin(ang) * rad],
            rot: [0, j(0, 6.28), 0], scale: [cr * 1.25, cr * .6, cr * 1.25], jitter: .14
          }));
        }
      });
      canopyParts.push(K.part(K.ico(1, 0), greens[1], { pos: [0, 150, 0], rot: [0, .5, 0], scale: [180, 80, 180], jitter: .12 }));

      /* hanging vines from the canopy edge */
      for (var v = 0; v < 9; v++) {
        var va = v / 9 * Math.PI * 2 + j(-.3, .3);
        var vr = j(300, 380), len = j(160, 300);
        canopyParts.push(K.part(K.cyl(1.2, 1.8, len, 4), [.16, .32, .1], {
          pos: [Math.cos(va) * vr, -10 - len / 2, Math.sin(va) * vr], jitter: .2
        }));
      }

      var group = new T.Group();
      var litMesh = K.mesh(lit, r);
      var glowMesh = K.mesh(glow, r, true);
      var canopy = K.mesh(canopyParts, r);
      canopy.position.set(0, H, 0);
      group.add(litMesh, glowMesh, canopy);
      group.userData.update = function (t) {
        canopy.rotation.z = Math.sin(t * .6) * .025;
        canopy.rotation.x = Math.sin(t * .45 + 1) * .015;
      };
      return group;
    }
  });
})();
