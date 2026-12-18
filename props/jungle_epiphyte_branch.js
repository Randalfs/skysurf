(window.JungleProps = window.JungleProps || []).push({ id: 'epiphyte_branch', cat: 'hang', size: 40, build: function (T, r) {
  var K = SkyPropKit, J = JungleKit, P = J.PAL, g = new T.Group();
  var UP = new T.Vector3(0, 1, 0), wood = [], leaves = [], glow = [], veins = [];
  function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function leafCol() { var t = r(); return t < .35 ? mix(P.leafDeep, P.leaf, r()) : t < .7 ? mix(P.leaf, P.leafLight, r()) : mix(P.leafTeal, P.leafLight, r() * .6); }
  /* bake a +Y-pointing blade so it points along (dx,dy,dz), then move it to (x,y,z) */
  function orient(geo, dx, dy, dz, x, y, z) {
    var d = new T.Vector3(dx, dy, dz).normalize();
    geo.applyQuaternion(new T.Quaternion().setFromUnitVectors(UP, d));
    geo.translate(x, y, z); return geo;
  }

  /* horizontal mossy branch along X, centred at y=-4, top surface near y=-1 */
  for (var k = 0; k < 3; k++) {
    wood.push(K.part(K.cyl(2.6, 3.1, 22, 7), mix(P.bark, P.barkWet, r()), {
      pos: [-21 + k * 21, -4 + Math.sin(k * 1.3) * .5, Math.cos(k) * .5],
      rot: [0, 0, Math.PI / 2 + (r() - .5) * .12], jitter: .1 }));
  }
  /* buttress roots hanging from the underside */
  [-14, -4, 6, 15].forEach(function (x) {
    wood.push(K.part(K.cone(1.1, 8, 6), mix(P.root, P.bark, r()), { pos: [x, -10.5, (r() - .5) * .6], rot: [Math.PI, 0, 0], scale: [1, 1, .6], jitter: .12 }));
  });
  /* moss cushions on the top surface */
  [-16, -2, 13].forEach(function (x) {
    wood.push(K.part(K.rock(2.2, r, .3), P.moss, { pos: [x, -1.4, (r() - .5) * 1.6], scale: [1.5, .55, 1.2], jitter: .14 }));
  });

  /* three ferns hanging off the branch sides: [anchorX, anchorY, anchorZ, dirX, dirZ] */
  var ferns = [[-17, -2.2, 2.6, .2, .98], [-3, -2, -2.8, -.3, -.95], [12, -2.2, 2.4, .9, .43]];
  ferns.forEach(function (f) {
    var len = 14 + r() * 3, dx = f[3], dz = f[4];
    function fpt(t) { return [f[0] + dx * len * t, f[1] - len * .9 * t * t, f[2] + dz * len * t]; }
    var pts = []; for (var i = 0; i <= 5; i++) pts.push(fpt(i / 5));
    var rach = J.vine(pts, .15, { segs: 8, radial: 3 }).stem;
    leaves.push(K.part(rach, P.fern, { jitter: .08 }));
    veins.push(K.part(J.vine(pts, .06, { segs: 8, radial: 3 }).stem, P.glowCyan));
    for (var j = 0; j < 5; j++) {
      var t = (j + 1) / 6, p = fpt(t);
      for (var s = -1; s <= 1; s += 2) {
        var L = len * .3 * (1 - .55 * t), geo = J.leaf(L, L * .34, { shape: 'blade', segs: 3, fold: .2, droop: .5 });
        orient(geo, -dz * s * .75 + dx * .25, -.65, dx * s * .75 + dz * .25, p[0], p[1], p[2]);
        leaves.push(K.part(geo, leafCol(), { jitter: .12 }));
      }
    }
    var tip = fpt(1);
    glow.push(K.part(K.ico(.14, 0), P.glowCyan, { pos: tip }));
  });

  /* bromeliad rosettes sitting on the top surface */
  [[-9, 1.0], [2, -1.0], [19, .6]].forEach(function (b) {
    var cx = b[0], cz = b[1], cy = -.6;
    for (var i = 0; i < 7; i++) {
      var a = i / 7 * 6.283 + r() * .3, geo = J.leaf(8 + r() * 2, 3.2, { shape: 'lance', segs: 2, fold: .35, droop: .2 });
      orient(geo, Math.cos(a), -.35 + r() * .1, Math.sin(a), cx, cy, cz);
      leaves.push(K.part(geo, mix(P.leaf, P.leafTeal, r()), { jitter: .1 }));
    }
    glow.push(K.part(K.ico(.4, 0), P.glowMagenta, { pos: [cx, cy + .2, cz] }));
  });

  /* hanging roots / vines from the underside; the first one carries a few heart leaves */
  [[-12, -6.6, .8], [0, -6.6, -.6], [9, -6.8, .5]].forEach(function (v, i) {
    var pts = [[v[0], v[1], v[2]], [v[0] + .6, v[1] - 5, v[2] + .8], [v[0] - .4, v[1] - 11, v[2] + .3], [v[0] + .8, v[1] - 16 - r() * 3, v[2] - .4]];
    var o = J.vine(pts, .13, i === 0 ? { segs: 10, radial: 3, leafEvery: 3.5, leafLen: 3.6, leafShape: 'heart', rnd: r } : { segs: 8, radial: 3 });
    wood.push(K.part(o.stem, mix(P.root, P.bark, r()), { jitter: .1 }));
    o.leaves.forEach(function (lg) { leaves.push(K.part(lg, leafCol(), { jitter: .1 })); });
    glow.push(K.part(K.ico(.16, 0), P.glowTeal, { pos: [pts[3][0], pts[3][1] - .3, pts[3][2]] }));
  });

  /* bioluminescent fruit on the branch top */
  [[-19, -.2, 1.6, P.glowLime], [-7, -.4, -1.2, P.glowMagenta], [5, -.2, -1.5, P.glowLime], [16, -.2, 1.9, P.glowMagenta]].forEach(function (f) {
    glow.push(K.part(K.ico(.28, 0), f[3], { pos: [f[0], f[1], f[2]] }));
  });

  g.add(K.mesh(wood, r));
  g.add(J.leafMesh(leaves, r));
  g.add(K.mesh(glow, r, true));
  g.add(J.leafMesh(veins, r, true));
  return g;
} });
