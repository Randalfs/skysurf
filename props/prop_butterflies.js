/* Prop: drifting swarm of big pastel butterflies (sky cat).
   14 butterflies, 2 wing meshes each (28 sub-meshes total), body + head merged into the right wing mesh.
   Wings are flat two-lobed polygons with a lighter inner shape; they flap via rotation.z with per-butterfly phase. */
(function () {
  var K = SkyPropKit;
  var BODY = [0.24, 0.16, 0.43]; /* deepViolet */
  var SETS = [
    { outer: K.PAL.rose,   inner: [1, .8, .82] },
    { outer: K.PAL.gold,   inner: [1, .95, .86] },
    { outer: K.PAL.violet, inner: [.82, .74, 1] },
    { outer: K.PAL.teal,   inner: [.82, 1, .96] }
  ];
  /* outer lobed wing outline (right wing, unit span, pivot at body axis) */
  var OUTER = [[0.06, 0.03], [0.36, 0.36], [0.62, 0.5], [0.92, 0.38], [0.84, 0.02], [0.46, -0.22], [0.1, -0.08]];
  /* lighter inner shape sitting in front of the outer wing */
  var INNER = [[0.14, 0.06], [0.4, 0.27], [0.58, 0.3], [0.66, 0.14], [0.44, -0.06], [0.18, -0.04]];

  /* fan-triangulated flat polygon, double-sided (both windings), non-indexed, position only */
  function flat(T, pts, S, side, z) {
    var p = [], i, a = pts[0], b, c;
    function v(q) { p.push(side * q[0] * S, q[1] * S, z); }
    for (i = 1; i < pts.length - 1; i++) {
      b = pts[i]; c = pts[i + 1];
      v(a); v(b); v(c);
      v(a); v(c); v(b);
    }
    var g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
    return g;
  }

  /* one wing mesh: side = +1 right, -1 left; the right wing also carries the slim body and head */
  function wingMesh(T, S, set, side, rnd, withBody) {
    var parts = [
      K.part(flat(T, OUTER, S, side, 0), set.outer, { jitter: .06 }),
      K.part(flat(T, INNER, S, side, S * .03), set.inner, { jitter: .05 })
    ];
    if (withBody) {
      parts.push(K.part(K.cyl(.05 * S, .05 * S, 1.9 * S, 5), BODY, { rot: [Math.PI / 2, 0, 0], jitter: .05 }));
      parts.push(K.part(K.octa(.11 * S), K.PAL.gold, { pos: [0, 0, .95 * S], jitter: .05 }));
    }
    return K.mesh(parts, rnd);
  }

  SkyProps.push({
    id: 'butterflies',
    cat: 'sky',
    size: 400,
    build: function (T, r) {
      var root = new T.Group();
      var rigs = [];
      var N = 14, i;
      for (i = 0; i < N; i++) {
        var S = 58 + r() * 32;                       /* half-span scale */
        var set = SETS[Math.floor(r() * SETS.length)];
        var bf = new T.Group();
        var wl = wingMesh(T, S, set, -1, r, false);  /* left wing */
        var wr = wingMesh(T, S, set, 1, r, true);    /* right wing + body */
        bf.add(wl); bf.add(wr);
        /* loose cloud: uniform in an ellipsoid */
        var bx = (r() * 2 - 1) * 170, by = (r() * 2 - 1) * 110, bz = (r() * 2 - 1) * 55;
        bf.position.set(bx, by, bz);
        bf.rotation.set((r() - .5) * .4, (r() - .5) * .6, (r() - .5) * .3);
        rigs.push({
          g: bf, wl: wl, wr: wr,
          bx: bx, by: by, bz: bz, ry: bf.rotation.y,
          ph: r() * Math.PI * 2,
          fq: 5.5 + r() * 2.5,                       /* flap speed, rad/s */
          amp: .45 + r() * .25,                      /* flap amplitude, rad */
          sf: .25 + r() * .25                        /* drift speed */
        });
        root.add(bf);
      }
      root.userData.update = function (t, dt) {
        for (var k = 0; k < rigs.length; k++) {
          var q = rigs[k];
          var a = q.amp * Math.sin(t * q.fq + q.ph);
          q.wl.rotation.z = -a;                      /* left tip rises when angle is negative */
          q.wr.rotation.z = a;                       /* right tip rises when angle is positive */
          q.g.position.x = q.bx + Math.sin(t * q.sf + q.ph) * 14;
          q.g.position.y = q.by + Math.sin(t * q.sf * 1.7 + q.ph * 1.3) * 10 + Math.abs(a) * 4;
          q.g.position.z = q.bz + Math.cos(t * q.sf * .8 + q.ph) * 8;
          q.g.rotation.y = q.ry + Math.sin(t * .3 + q.ph) * .15;
        }
      };
      return root;
    }
  });
})();
