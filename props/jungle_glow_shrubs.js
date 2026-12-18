/* Understory shrub cluster: layered oval leaves in four overlapping bushes, mossy stems, glowing veins and berries. */
(window.JungleProps = window.JungleProps || []).push({ id: 'glow_shrubs', cat: 'ground', size: 120, build: function (T, r) {
  var K = SkyPropKit, J = JungleKit, P = J.PAL, g = new T.Group();
  var leafParts = [], veinParts = [], stemParts = [], berryParts = [], rootParts = [];
  var UP = new T.Vector3(0, 1, 0), dv = new T.Vector3(), q = new T.Quaternion(), qt = new T.Quaternion(), e = new T.Euler();
  function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function leafColor() {
    var t = r();
    if (t < .35) return mix(P.leafDeep, P.leaf, r());
    if (t < .75) return mix(P.leaf, P.leafLight, r());
    return mix(P.leafTeal, P.leaf, r());
  }
  /* orient a part so its +Y axis points along dir (x,y,z), then spin around its own axis */
  function orient(dx, dy, dz, spin) {
    dv.set(dx, dy, dz).normalize();
    q.setFromUnitVectors(UP, dv);
    qt.setFromAxisAngle(UP, spin);
    q.multiply(qt);
    e.setFromQuaternion(q);
    return [e.x, e.y, e.z];
  }
  var bushes = [[0, 0, 34, 0], [-30, 8, 26, 0], [28, 10, 25, 0], [6, -22, 22, 0]];
  var perBush = [27, 22, 20, 18];
  for (var b = 0; b < bushes.length; b++) {
    var cx = bushes[b][0], cz = bushes[b][1], rad = bushes[b][2], h = 38 + r() * 14;
    for (var i = 0; i < perBush[b]; i++) {
      var a = r() * 6.2832, out = Math.cos(a), outZ = Math.sin(a), L = 22 + r() * 16, W = L * (.48 + r() * .16);
      var dirX = out * (.8 + r() * .4), dirY = -.1 + r() * .9 - .15, dirZ = outZ * (.8 + r() * .4);
      var pos = [cx + out * rad * .55, h * (.35 + .5 * r()), cz + outZ * rad * .55];
      var leaf = J.leaf(L, W, { shape: 'oval', segs: 2, fold: .3 + r() * .2, droop: .4 + r() * .5, curl: (r() - .5) * .5 });
      leafParts.push(K.part(leaf, leafColor(), { pos: pos, rot: orient(dirX, dirY, dirZ, r() * 6.28), jitter: .12 }));
      /* about one leaf in three carries a glowing midrib vein laid just above its surface */
      if (r() < .33) {
        var vein = J.leaf(L * .85, W * .12, { shape: 'blade', segs: 2, fold: 0, droop: .4, curl: 0 });
        var vc = r() < .5 ? P.glowTeal : P.glowCyan;
        var off = [pos[0] + dirX * .6, pos[1] + dirY * .6, pos[2] + dirZ * .6];
        veinParts.push(K.part(vein, vc, { pos: off, rot: orient(dirX, dirY, dirZ, 0) }));
      }
    }
  }
  /* mossy stems and root flares at each bush base */
  for (b = 0; b < bushes.length; b++) {
    var sx = bushes[b][0], sz = bushes[b][1];
    stemParts.push(K.part(K.cyl(2.2, 3.4, 20, 6), r() < .5 ? P.bark : P.barkWet, { pos: [sx + (r() - .5) * 6, 10, sz + (r() - .5) * 6], rot: [(r() - .5) * .3, 0, (r() - .5) * .3], jitter: .1 }));
    rootParts.push(K.part(K.cone(10, 4, 6), P.root, { pos: [sx, 1.5, sz], jitter: .12 }));
  }
  /* glowing berries scattered over the outer surface of the bushes */
  for (i = 0; i < 18; i++) {
    b = Math.floor(r() * bushes.length);
    var ba = r() * 6.2832, bo = bushes[b][2] * (.55 + r() * .35);
    var bh = 22 + r() * 32, bsz = 2.4 + r() * 1.4;
    berryParts.push(K.part(K.ico(bsz, 0), r() < .6 ? P.glowMagenta : P.glowLime, { pos: [bushes[b][0] + Math.cos(ba) * bo, bh, bushes[b][1] + Math.sin(ba) * bo] }));
  }
  g.add(J.leafMesh(leafParts, r));
  g.add(J.leafMesh(veinParts, r, true));
  g.add(K.mesh(stemParts.concat(rootParts), r));
  g.add(K.mesh(berryParts, r, true));
  return g;
} });
