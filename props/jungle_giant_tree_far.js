/* Giant distant jungle tree: very tall tapered trunk with bent segments, moss base, buttress roots,
   four layered canopy rings of real leaf shapes (JungleKit), glowing leaf veins, glowing fruit and bioluminescent vines. */
(window.JungleProps = window.JungleProps || []).push({ id: 'giant_tree_far', cat: 'far', size: 1000, build: function (T, r) {
  var K = SkyPropKit, J = JungleKit, P = J.PAL, g = new T.Group();
  var UP = new T.Vector3(0, 1, 0);

  /* roll (optional) around own growth axis, align +Y to dir, then move to pos. Geometry is baked, no per-part rotation needed */
  function place(geo, dir, pos, roll) {
    if (roll) geo.rotateY(roll);
    var d = new T.Vector3(dir[0], dir[1], dir[2]).normalize();
    geo.applyQuaternion(new T.Quaternion().setFromUnitVectors(UP, d));
    geo.translate(pos[0], pos[1], pos[2]);
    return geo;
  }

  var wood = [], roots = [], leaves = [], veins = [], fruit = [], vineDark = [], vineGlow = [];

  /* trunk: 4 bent, tapering segments (base radius 44 -> top radius 20), total height ~900 */
  var seg = 4, h = 900 / seg, cx = 0, cy = 0, cz = 0, dx = 0, dz = 0;
  for (var i = 0; i < seg; i++) {
    var rb = 44 - i * 8, rt = 44 - (i + 1) * 8;
    dx += (r() - .5) * .07; dz += (r() - .5) * .07;
    var nd = new T.Vector3(dx, 1, dz).normalize();
    var mid = [cx + nd.x * h / 2, cy + nd.y * h / 2, cz + nd.z * h / 2];
    wood.push(K.part(place(K.cyl(rt, rb, h, 8), [dx, 1, dz], mid), i < 1 ? P.moss : P.bark, { jitter: .12 }));
    cx += nd.x * h; cy += nd.y * h; cz += nd.z * h;
  }

  /* six buttress roots flaring out at the base */
  for (var k = 0; k < 6; k++) {
    var a = k / 6 * 6.283 + r() * .4;
    var rdir = [Math.cos(a) * .5, 1, Math.sin(a) * .5];
    roots.push(K.part(place(K.cone(58, 230, 5), rdir, [Math.cos(a) * 36, 100, Math.sin(a) * 36]), P.root, { jitter: .12 }));
  }

  /* canopy: four layered rings of big leaves, descending in size and radius toward the crown */
  var layers = [
    { y: 600, R: 300, n: 8, L: 300 },
    { y: 700, R: 260, n: 8, L: 280 },
    { y: 800, R: 220, n: 8, L: 250 },
    { y: 880, R: 170, n: 7, L: 220 }
  ];
  var cols = [P.leafDeep, P.leaf, P.leafLight, P.leafTeal, P.fern];
  layers.forEach(function (Ly, li) {
    for (var j = 0; j < Ly.n; j++) {
      var ang = j / Ly.n * 6.283 + r() * .5, rad = Ly.R * (.55 + r() * .45);
      var px = Math.cos(ang) * rad, pz = Math.sin(ang) * rad, py = Ly.y + (r() - .5) * 60;
      var L = Ly.L * (.85 + r() * .3), D = .8 + r() * .4, roll = r() * 6.283;
      var sh = j % 3 === 0 ? 'heart' : (j % 3 === 1 ? 'oval' : 'lance');
      var leaf = J.leaf(L, L * (.55 + r() * .25), {
        shape: sh, holes: sh === 'heart' ? 2 : 0, segs: 4, fold: .3, droop: D, curl: (r() - .5) * .5
      });
      var dir = [Math.cos(ang) * .8, .35 + r() * .5, Math.sin(ang) * .8];
      var pos = [px, py, pz];
      leaves.push(K.part(place(leaf, dir, pos, roll), cols[(j + li) % cols.length], { jitter: .13 }));

      /* glowing midrib vein laid just in front of the leaf surface */
      if (j % 4 === 0) {
        var vein = J.leaf(L, L * .04, { shape: 'blade', segs: 4, fold: 0, droop: D });
        vein.translate(0, 0, 4);
        veins.push(K.part(place(vein, dir, pos, roll), P.glowGold));
      }
      /* glowing fruit hanging under some leaf bases */
      if (j % 3 === 0) {
        fruit.push(K.part(K.ico(16, 0), j % 2 ? P.glowLime : P.glowMagenta, { pos: [px * .82, py - 40, pz * .82] }));
      }
    }
  });

  /* three hanging vines from the canopy, dark stem with a bioluminescent strand running alongside */
  for (var v = 0; v < 3; v++) {
    var va = v * 2.1 + r() * .3, x0 = Math.cos(va) * 200, z0 = Math.sin(va) * 200;
    var pts = [
      [x0, 640, z0],
      [x0 * .9 + (r() - .5) * 50, 520, z0 * .9],
      [x0 * .8 + (r() - .5) * 70, 380, z0 * .8 + 10],
      [x0 * .7, 220, z0 * .7 + (r() - .5) * 40],
      [x0 * .65, 60, z0 * .65]
    ];
    var stem = J.vine(pts, 4, { segs: 12, radial: 4 }).stem;
    vineDark.push(K.part(stem, P.fern, { jitter: .1 }));
    var strand = J.vine(pts.map(function (p) { return [p[0] + 3, p[1], p[2] + 3]; }), 2.2, { segs: 12, radial: 3 }).stem;
    vineGlow.push(K.part(strand, v % 2 ? P.glowCyan : P.glowTeal));
  }

  g.add(K.mesh(wood, r));
  g.add(K.mesh(roots, r));
  g.add(J.leafMesh(leaves, r));
  g.add(J.leafMesh(veins, r, true));
  g.add(K.mesh(fruit, r, true));
  g.add(J.leafMesh(vineDark, r));
  g.add(J.leafMesh(vineGlow, r, true));
  return g;
} });
