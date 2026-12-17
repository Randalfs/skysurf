/* ANDES PROP: spirit condor. Classic script, registers to window.AndesProps. */
(function () {
  var K = SkyPropKit;
  var DARK = [.2, .18, .17], DARK2 = [.13, .12, .11], WHITE = [.92, .9, .84], BEAK = [.78, .7, .5];
  var TEAL = [.3, 1.6, 1.4], GOLD = [2.0, 1.4, .4];

  /* one wing: fingered primaries plus a dark membrane. s = +1 left (x>0), -1 right (x<0).
     Built in local space at the shoulder pivot so it can flex as a whole. */
  function wing(T, r, s) {
    var lens = [300, 282, 252, 206, 150];
    var zs = [0, -10, -20, -30, -40];
    var pl = [], gl = [];
    pl.push(K.part(K.plane(260, 64), DARK2, { pos: [s * 130, -4, -18], rot: [-Math.PI / 2, 0, 0], jitter: .12 }));
    for (var i = 0; i < lens.length; i++) {
      var L = lens[i], z = zs[i];
      pl.push(K.part(K.box(L, 3.5, 13), DARK, { pos: [s * L / 2, -i * 1.2, z], rot: [0, 0, s * -0.03 * i], jitter: .1 }));
      gl.push(K.part(K.sphere(1, 4, 3), TEAL, { pos: [s * L, -i * 1.2, z], scale: 4 }));
    }
    return { lit: K.mesh(pl, r), glow: K.mesh(gl, r, true) };
  }

  (window.AndesProps = window.AndesProps || []).push({
    id: 'andes_condor', cat: 'sky', size: 700,
    build: function (T, r) {
      var root = new T.Group();

      /* body, head, beak, neck ruff and tail: one lit mesh */
      var body = [];
      body.push(K.part(K.sphere(1, 10, 8), DARK, { pos: [0, 0, 0], scale: [34, 30, 80], jitter: .1 }));
      body.push(K.part(K.sphere(1, 8, 6), DARK, { pos: [0, 14, 72], scale: 18, jitter: .1 }));
      body.push(K.part(K.cone(6, 26, 5), BEAK, { pos: [0, 10, 94], rot: [Math.PI / 2, 0, 0], jitter: .08 }));
      for (var i = 0; i < 14; i++) {
        var a = i / 14 * Math.PI * 2;
        body.push(K.part(K.cone(9, 26, 4), WHITE, {
          pos: [Math.cos(a) * 22, 6 + Math.sin(a) * 20, 56],
          rot: [0, 0, a - Math.PI / 2], jitter: .08
        }));
      }
      body.push(K.part(K.box(34, 4, 80), DARK2, { pos: [0, 0, -140], jitter: .1 }));
      body.push(K.part(K.box(26, 3, 60), DARK2, { pos: [-14, -2, -128], rot: [0, .2, 0], jitter: .1 }));
      body.push(K.part(K.box(26, 3, 60), DARK2, { pos: [14, -2, -128], rot: [0, -.2, 0], jitter: .1 }));
      root.add(K.mesh(body, r));

      /* eyes and the glowing spirit marks: glow mesh */
      var eyes = [];
      eyes.push(K.part(K.sphere(.8, 6, 4), GOLD, { pos: [-8, 20, 84], scale: 5 }));
      eyes.push(K.part(K.sphere(.8, 6, 4), GOLD, { pos: [8, 20, 84], scale: 5 }));
      root.add(K.mesh(eyes, r, true));

      /* wings: pivot at the shoulders so they can flex */
      var wl = wing(T, r, 1), wr = wing(T, r, -1);
      var pivL = new T.Group(), pivR = new T.Group();
      pivL.position.set(26, 12, 8); pivR.position.set(-26, 12, 8);
      pivL.add(wl.lit, wl.glow); pivR.add(wr.lit, wr.glow);
      root.add(pivL, pivR);

      /* faint teal sparkle trail behind the bird (additive points, allocation-free update) */
      var N = 60;
      var pos = new Float32Array(N * 3), col = new Float32Array(N * 3);
      for (var j = 0; j < N; j++) {
        var z = -150 - r() * 650;
        pos[j * 3] = (r() - .5) * 70;
        pos[j * 3 + 1] = (r() - .5) * 60;
        pos[j * 3 + 2] = z;
        var f = (.5 + .5 * r()) * (1 - (-z) / 820);
        col[j * 3] = TEAL[0] * f; col[j * 3 + 1] = TEAL[1] * f; col[j * 3 + 2] = TEAL[2] * f;
      }
      var tg = new T.BufferGeometry();
      tg.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      tg.setAttribute('color', new T.Float32BufferAttribute(col, 3));
      var tm = new T.PointsMaterial({
        size: 9, vertexColors: true, transparent: true, opacity: .55,
        blending: T.AdditiveBlending, depthWrite: false, sizeAttenuation: true
      });
      var trail = new T.Points(tg, tm);
      root.add(trail);

      /* slow wing flex and gentle bank/drift */
      root.userData.update = function (t) {
        var flex = Math.sin(t * .9) * .16;
        pivL.rotation.z = flex;
        pivR.rotation.z = -flex;
        root.rotation.z = Math.sin(t * .37) * .14;
        root.rotation.y = Math.sin(t * .37 + 1) * .06;
        root.position.y = Math.sin(t * .5) * 12;
        tm.opacity = .45 + .2 * Math.sin(t * 1.3);
      };
      return root;
    }
  });
})();
