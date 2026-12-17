/* prop: archipelago - loose cluster of tiny hazy violet floating islands, each with a mini house, tree and trailing rock chunks */
(function () {
  var K = SkyPropKit;
  var C = {
    top: [.74, .64, .92],
    rock: [.6, .52, .8],
    tree: [.48, .56, .84],
    wall: [.96, .9, .98],
    roof: [.52, .38, .72],
    chunk: [.5, .42, .7],
    win: [1.7, 1.3, .7]
  };
  function P(geo, col, pos, rot, scale, jit) {
    return K.part(geo, col, { pos: pos, rot: rot || [0, 0, 0], scale: scale || [1, 1, 1], jitter: jit || 0 });
  }
  SkyProps.push({
    id: 'archipelago',
    cat: 'far',
    size: 3000,
    build: function (T, r) {
      var g = new T.Group();
      var lit = [], glow = [];
      var N = 8 + Math.floor(r() * 5);
      for (var i = 0; i < N; i++) {
        var R = 130 + r() * 240;
        var depth = R * (0.9 + r() * 0.6);
        var x = (r() - .5) * 2600, z = (r() - .5) * 1800;
        var yc = depth + 60 + r() * 2000; /* height of the island's top surface */

        /* top slab and tapering rocky underside */
        lit.push(P(K.cyl(R, R * .9, R * .14, 6), C.top, [x, yc - R * .07, z], null, null, .08));
        lit.push(P(K.cone(R * .9, depth, 5), C.rock, [x, yc - R * .14 - depth / 2, z], [Math.PI, 0, 0], null, .12));

        /* hanging rock chunks trailing beneath the edge */
        var nChunks = 1;
        for (var c = 0; c < nChunks; c++) {
          var a = r() * Math.PI * 2, d = R * (.5 + r() * .3);
          var cy = yc - R * .14 - depth * (.35 + .4 * r());
          var cs = R * (.06 + r() * .06);
          lit.push(P(K.octa(cs), C.chunk, [x + Math.cos(a) * d, cy, z + Math.sin(a) * d], [r() * 3, r() * 3, 0], [1, 1.6, 1], .1));
        }

        /* mini tree on the top */
        var tx = x + (r() - .5) * R * .8, tz = z + (r() - .5) * R * .8;
        var th = R * (.35 + r() * .2);
        lit.push(P(K.cone(R * .14, th, 4), C.tree, [tx, yc + th / 2, tz], null, null, .06));

        /* mini house with a glowing window */
        var W = R * .28, hh = R * .3;
        var hx = x - R * .25 + r() * R * .1, hz = z + (r() - .5) * R * .3;
        lit.push(P(K.box(W, hh, W), C.wall, [hx, yc + hh / 2, hz], null, null, .05));
        lit.push(P(K.cone(W * .75, R * .22, 4), C.roof, [hx, yc + hh + R * .11, hz], [0, Math.PI / 4, 0], null, .05));
        glow.push(P(K.box(W * .3, hh * .3, .02), C.win, [hx, yc + hh * .55, hz + W / 2 + .01]));
      }

      var litMesh = K.mesh(lit, r);
      var glowMesh = K.mesh(glow, r, true);
      g.add(litMesh);
      g.add(glowMesh);

      /* gentle bob of the whole cluster, no allocations */
      var ph = r() * Math.PI * 2;
      g.userData.update = function (t) {
        var s = Math.sin(t * .4 + ph) * 6;
        litMesh.position.y = s;
        glowMesh.position.y = s;
      };
      return g;
    }
  });
})();
