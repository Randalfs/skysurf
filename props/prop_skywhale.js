/* prop_skywhale: gentle giant flying whale with a small village on its back. Classic script. */
(function () {
  var K = SkyPropKit;
  SkyProps.push({
    id: 'skywhale',
    cat: 'sky',
    size: 900,
    build: function (T, r) {
      var S = 900, P = K.PAL;
      var sc = 0.92 + r() * 0.16;            /* overall size jitter */
      var rx = 0.3 * S, ry = 0.36 * S, rz = 0.66 * S; /* body half-axes */
      var y0 = ry * 0.9;                      /* height of the back at the village */

      /* top surface of the back mound at (x,z) */
      function mt(x, z) {
        var a = x / (0.2 * S), b = z / (0.22 * S);
        return y0 + 0.08 * S * Math.sqrt(Math.max(0, 1 - a * a - b * b));
      }

      /* ---- lit body parts (body, belly, back village) ---- */
      var L = [];
      L.push(K.part(K.sphere(1, 12, 8), P.violet, { scale: [rx, ry, rz], jitter: .05 }));
      L.push(K.part(K.sphere(1, 10, 6), P.cream, { pos: [0, -ry * .42, rz * .02], scale: [rx * .9, ry * .72, rz * .9], jitter: .04 }));
      L.push(K.part(K.sphere(1, 8, 5), P.grass, { pos: [0, y0, 0], scale: [0.2 * S, 0.08 * S, 0.22 * S], jitter: .06 }));

      /* three little houses */
      var spots = [[-0.09, 0.03], [0.02, -0.07], [0.1, 0.05]];
      var G = []; /* glowing parts */
      for (var i = 0; i < spots.length; i++) {
        var sx = spots[i][0] * S * (0.95 + 0.1 * r());
        var sz = spots[i][1] * S * (0.95 + 0.1 * r());
        var w = 0.065 * S * (0.9 + 0.2 * r());
        var h = 0.05 * S * (0.9 + 0.4 * r());
        var hy = mt(sx, sz) - 0.01 * S;
        L.push(K.part(K.box(w, h, w), P.cream, { pos: [sx, hy + h / 2, sz], jitter: .03 }));
        L.push(K.part(K.cone(w * 0.72, w * 0.7, 4), (i % 2 ? P.rose : P.peach), { pos: [sx, hy + h + w * 0.35, sz], rot: [0, Math.PI / 4, 0], jitter: .05 }));
        G.push(K.part(K.box(0.016 * S, 0.016 * S, 0.004 * S), [1.4, 1.15, .67], { pos: [sx, hy + h * 0.5, sz + w / 2 + 0.002 * S] }));
      }

      /* small tree */
      var tx = -0.05 * S, tz = 0.12 * S;
      var ty = mt(tx, tz) - 0.01 * S;
      L.push(K.part(K.cyl(0.008 * S, 0.012 * S, 0.07 * S, 6), [0.6, 0.42, 0.46], { pos: [tx, ty + 0.035 * S, tz] }));
      L.push(K.part(K.ico(0.05 * S, 0), P.teal, { pos: [tx, ty + 0.1 * S, tz], jitter: .08 }));

      /* two lantern posts with glowing lanterns */
      var lanterns = [[-0.13, 0.0], [0.14, 0.08]];
      for (var j = 0; j < lanterns.length; j++) {
        var lx = lanterns[j][0] * S, lz = lanterns[j][1] * S;
        var lb = mt(lx, lz);
        L.push(K.part(K.cyl(0.004 * S, 0.005 * S, 0.07 * S, 5), P.deepViolet, { pos: [lx, lb + 0.035 * S, lz] }));
        G.push(K.part(K.octa(0.022 * S), [1.5, 1.2, .7], { pos: [lx, lb + 0.09 * S, lz] }));
      }

      /* eyes (dark with a small highlight) */
      for (var s = -1; s <= 1; s += 2) {
        G.push(K.part(K.ico(0.035 * S, 0), P.dark, { pos: [s * rx * 0.62, ry * 0.22, rz * 0.74] }));
        G.push(K.part(K.ico(0.012 * S, 0), [1.6, 1.6, 1.6], { pos: [s * rx * 0.62 + s * 0.012 * S, ry * 0.22 + 0.014 * S, rz * 0.74 + 0.02 * S] }));
      }

      var bodyMesh = K.mesh(L, r);
      var glowMesh = K.mesh(G, r, true);

      /* ---- tail: pivot at the rear of the body, flukes flap up and down ---- */
      var tailParts = [
        K.part(K.cyl(0.085 * S, 0.05 * S, 0.3 * S, 8), P.violet, { rot: [Math.PI / 2, 0, 0], pos: [0, 0, -0.15 * S], jitter: .04 }),
        K.part(K.box(0.24 * S, 0.035 * S, 0.14 * S), P.deepViolet, { pos: [0.12 * S, 0, -0.36 * S], rot: [0, 0.4, 0], jitter: .04 }),
        K.part(K.box(0.24 * S, 0.035 * S, 0.14 * S), P.deepViolet, { pos: [-0.12 * S, 0, -0.36 * S], rot: [0, -0.4, 0], jitter: .04 })
      ];
      var tailMesh = K.mesh(tailParts, r);
      var tailPivot = new T.Group();
      tailPivot.position.set(0, 0, -0.9 * rz);
      tailPivot.add(tailMesh);
      tailPivot.userData.update = function (t) {
        tailPivot.rotation.x = 0.18 * Math.sin(t * 1.1);
      };

      /* ---- flippers: pivot at each side, slow flap ---- */
      function makeFlipper(side) {
        var mesh = K.mesh([K.part(K.sphere(1, 6, 4), P.violet, { pos: [side * 0.14 * S, 0, 0], scale: [0.14 * S, 0.025 * S, 0.1 * S], jitter: .04 })], r);
        var pv = new T.Group();
        pv.position.set(side * 0.75 * rx, -0.12 * ry, 0.2 * rz);
        pv.add(mesh);
        pv.userData.update = function (t) {
          pv.rotation.z = side * 0.3 * Math.sin(t * 1.3);
        };
        return pv;
      }
      var flipL = makeFlipper(-1), flipR = makeFlipper(1);

      /* ---- gold dots along the flanks (Points, no triangle cost) ---- */
      var N = 70, pos = new Float32Array(N * 3), col = new Float32Array(N * 3);
      for (var k = 0; k < N; k++) {
        var u = (r() < 0.5 ? 0 : Math.PI) + (r() - 0.5) * 1.2;
        var v = (r() - 0.5) * 1.7;                /* position along the body */
        var f = Math.sqrt(Math.max(0, 1 - (v * 0.85) * (v * 0.85)));
        pos[k * 3] = rx * 1.03 * f * Math.cos(u);
        pos[k * 3 + 1] = ry * 1.03 * f * Math.sin(u) * 0.8 + ry * 0.05;
        pos[k * 3 + 2] = rz * 0.85 * v;
        var g = 0.8 + r() * 0.2;
        col[k * 3] = 1 * g; col[k * 3 + 1] = .82 * g; col[k * 3 + 2] = .48 * g;
      }
      var ptGeo = new T.BufferGeometry();
      ptGeo.setAttribute('position', new T.BufferAttribute(pos, 3));
      ptGeo.setAttribute('color', new T.BufferAttribute(col, 3));
      var ptMat = new T.PointsMaterial({ size: 26, sizeAttenuation: true, vertexColors: true, transparent: true, opacity: .85, blending: T.AdditiveBlending, depthWrite: false });
      var pts = new T.Points(ptGeo, ptMat);
      var twPhase = r() * 6.28;
      pts.userData.update = function (t) {
        ptMat.opacity = 0.6 + 0.3 * Math.sin(t * 2.3 + twPhase);
      };

      /* ---- assemble: hull bobs gently, everything hangs off it ---- */
      var root = new T.Group();
      var hull = new T.Group();
      root.add(hull);
      hull.add(bodyMesh, glowMesh, tailPivot, flipL, flipR, pts);
      hull.userData.update = function (t) {
        hull.position.y = 0.012 * S * Math.sin(t * 0.7);
      };
      root.scale.setScalar(sc);
      return root;
    }
  });
})();
