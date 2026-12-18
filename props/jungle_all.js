/* bundle of props/jungle_*.js — built by bundle_jungle.sh */
;(function(){
(window.JungleProps = window.JungleProps || []).push({ id: 'bamboo_stand', cat: 'tree', size: 760, build: function (T, r) {
  var K = SkyPropKit, J = JungleKit, P = J.PAL, g = new T.Group();
  var wood = [], leaves = [], veins = [], pods = [];
  var NC = 11, SEG = 3, LEAVES = 3;
  for (var c = 0; c < NC; c++) {
    var a = r() * 6.283, d = 30 + r() * 120, bx = Math.cos(a) * d, bz = Math.sin(a) * d;
    var H = 560 + r() * 200, R0 = 12 + r() * 4;
    var lean = .08 + r() * .16, la = r() * 6.283, dx = Math.cos(la) * lean * H, dz = Math.sin(la) * lean * H;
    var pos = function (h) { var t = h / H, s = t * t; return [bx + dx * s, h, bz + dz * s]; };
    for (var k = 0; k < SEG; k++) {
      var h0 = H * k / SEG, h1 = H * (k + 1) / SEG, p0 = pos(h0), p1 = pos(h1), mid = pos((h0 + h1) / 2);
      var sx = (p1[0] - p0[0]) / (h1 - h0), sz = (p1[2] - p0[2]) / (h1 - h0);
      var rb = R0 * (1 - .22 * k / SEG), rt = R0 * (1 - .22 * (k + 1) / SEG);
      /* flared top per segment reads as a node swelling; alternate colour gives banding at each joint */
      var col = k % 2 ? [.14, .36, .15] : [.1, .28, .11];
      wood.push(K.part(K.cyl(rt * 1.12, rb, h1 - h0 + (k < SEG - 1 ? 2 : 0), 6), col, { pos: mid, rot: [sz, 0, -sx], jitter: .1 }));
    }
    var top = pos(H);
    for (var i = 0; i < LEAVES; i++) {
      var az = a + i * 2.1 + (r() - .5) * .6, L = 200 + r() * 80;
      var lg = J.leaf(L, L * .14, { shape: 'lance', segs: 4, fold: .35, droop: .75, curl: .15 });
      lg.rotateX(-(.35 + r() * .5)); lg.rotateY(az); lg.translate(top[0], top[1] - 20, top[2]);
      var mix = r();
      var lc = [P.leafDeep[0] + (P.leafLight[0] - P.leafDeep[0]) * mix, P.leafDeep[1] + (P.leafLight[1] - P.leafDeep[1]) * mix, P.leafDeep[2] + (P.leafLight[2] - P.leafDeep[2]) * mix];
      leaves.push(K.part(lg, lc, { jitter: .12 }));
      if (i === 0) {
        /* glowing midrib vein laid on the first leaf of each culm */
        var lv = J.leaf(L * .95, 4, { shape: 'blade', segs: 3, fold: 0, droop: .75 });
        lv.rotateX(-(.35 + r() * .2)); lv.rotateY(az); lv.translate(top[0], top[1] - 20, top[2]);
        veins.push(K.part(lv, r() < .5 ? P.glowTeal : P.glowLime, {}));
      }
    }
    /* glowing spore pod at the crown */
    pods.push(K.part(K.ico(5, 0), r() < .5 ? P.glowCyan : P.glowMagenta, { pos: [top[0], top[1] + 8, top[2]] }));
  }
  g.add(K.mesh(wood, r));
  g.add(J.leafMesh(leaves, r));
  g.add(J.leafMesh(veins, r, true));
  g.add(K.mesh(pods, r, true));
  return g;
} });
})();
;(function(){
(window.JungleProps = window.JungleProps || []).push({ id: 'banana_grove', cat: 'ground', size: 300, build: function (T, r) {
  var K = SkyPropKit, J = JungleKit, P = J.PAL, g = new T.Group();
  var leafParts = [], glowParts = [], stemParts = [], rootParts = [];
  /* three plants: x, z, scale, phase */
  var PLANTS = [[-55, 10, 1.0, 0.9], [45, -25, 0.86, 1.6], [5, 60, 0.94, 2.4]];
  function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  /* one paddle blade: base at crown (lift), leans out by tilt, bends by droop (negative = tip sags outward/down) */
  function blade(len, wid, tilt, az, droop, lift, zoff, segs, shape) {
    var lg = J.leaf(len, wid, { shape: shape || 'oval', segs: segs || 6, fold: .35, droop: droop, curl: .15 });
    if (zoff) lg.translate(0, 0, zoff);
    lg.rotateX(tilt); lg.rotateY(az); lg.translate(0, lift, 0);
    return lg;
  }
  PLANTS.forEach(function (pl) {
    var px = pl[0], pz = pl[1], s = pl[2], ph = pl[3], H = 250 * s, k, q, i, b;
    /* pseudo-stem: four stacked, tapering, slightly offset leaf-sheath cylinders */
    for (k = 0; k < 4; k++) {
      var y0 = k * H / 4, sh = H / 4 * 1.08, rt = (13 - k * 1.6) * s, rb = rt + 1.2 * s, bx = Math.sin(ph + k * .8) * 5 * s;
      stemParts.push(K.part(K.cyl(rt, rb, sh, 7), k === 0 ? mix(P.barkWet, P.moss, .5) : mix(P.fern, P.leafLight, r() * .35),
        { pos: [px + bx, y0 + sh / 2, pz], rot: [0, 0, (r() - .5) * .08], jitter: .14 }));
    }
    /* buttress roots: flattened cones splaying out from the base */
    for (q = 0; q < 4; q++) {
      var ra = ph + q * 1.571 + .4, rg = K.cone(8.5 * s, 42 * s, 6);
      rg.scale(1, 1, .7); rg.rotateX(1.7); rg.rotateY(ra); rg.translate(Math.sin(ra) * 30 * s, 5 * s, Math.cos(ra) * 30 * s);
      rootParts.push(K.part(rg, mix(P.root, P.barkWet, r()), { pos: [px, 0, pz], jitter: .12 }));
    }
    /* huge paddle leaves: layered, drooping, colour-varied */
    for (i = 0; i < 7; i++) {
      var az = ph + i / 7 * 6.283 + (r() - .5) * .45, len = (190 + r() * 60) * s, wid = len * (.27 + r() * .07);
      var tilt = .42 + (i % 3) * .14 + r() * .18, droop = -(.8 + r() * .5), lift = H - 14 * s + r() * 6 * s;
      var c = r() < .4 ? mix(P.leafTeal, P.leaf, r()) : mix(P.leafDeep, P.leafLight, r() * .8);
      leafParts.push(K.part(blade(len, wid, tilt, az, droop, lift), c, { pos: [px, 0, pz], jitter: .12 }));
      /* bioluminescent midrib vein laid on the upper surface */
      if (i % 3 === 1) glowParts.push(K.part(blade(len * .92, wid * .07, tilt, az, droop, lift, 2.5 * s, 4, 'blade'), P.glowLime, { pos: [px, 0, pz] }));
    }
    /* young rolled spike leaf */
    leafParts.push(K.part(blade(120 * s, 22 * s, .12, ph + .7, -.3, H - 6 * s, 0, 5, 'oval'), P.leafLight, { pos: [px, 0, pz], jitter: .1 }));
    /* hanging purple bud: stalk from the crown, glowing magenta bracts */
    var ab = ph + 3.1, lx = Math.sin(ab) * 14 * s, lz = Math.cos(ab) * 14 * s;
    stemParts.push(K.part(K.cyl(2.4 * s, 1.5 * s, 50 * s, 5), [.2, .1, .28], { pos: [px + lx, H - 38 * s, pz + lz], jitter: .1 }));
    for (b = 0; b < 4; b++) {
      var br = J.leaf(44 * s, 20 * s, { shape: 'oval', segs: 3, fold: .5, droop: .2, curl: .2 });
      br.rotateX(Math.PI - .25); br.rotateY(ab + b * 1.571); br.translate(lx, H - 62 * s, lz);
      glowParts.push(K.part(br, mix(P.glowMagenta, [1.1, .25, 1, 1], r() * .5), { pos: [px, 0, pz], jitter: .1 }));
    }
  });
  g.add(J.leafMesh(leafParts, r));
  g.add(K.mesh(stemParts, r));
  g.add(K.mesh(rootParts, r));
  g.add(J.leafMesh(glowParts, r, true));
  return g;
} });
})();
;(function(){
(window.JungleProps = window.JungleProps || []).push({ id: 'banyan', cat: 'tree', size: 46, build: function (T, r) {
  var K = SkyPropKit, J = JungleKit, P = J.PAL, g = new T.Group();
  function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function rr(a, b) { return a + (b - a) * r(); }
  var PI = Math.PI;

  var wood = [], roots = [], moss = [], leaves = [], veins = [], glow = [], stones = [];

  /* --- wide, tapered trunk: three stacked segments with small kinks --- */
  var tc = mix(P.bark, P.barkWet, .35);
  wood.push(K.part(K.cyl(5.4, 4.8, 12, 8), tc, { pos: [0, 6, 0], rot: [0, 0, .02], jitter: .12 }));
  wood.push(K.part(K.cyl(4.8, 4.1, 10, 8), mix(P.bark, P.root, .3), { pos: [.5, 16.5, .2], rot: [0, 0, -.04], jitter: .12 }));
  wood.push(K.part(K.cyl(4.1, 3.2, 8, 8), tc, { pos: [.2, 26, -.1], rot: [0, 0, .03], jitter: .12 }));

  /* --- buttress roots flaring out at the foot --- */
  for (var i = 0; i < 6; i++) {
    var th = i / 6 * 2 * PI + rr(-.2, .2), tilt = .55;
    roots.push(K.part(K.cone(2.2, 4.5, 6), P.root, { pos: [Math.cos(th) * 4.6, 2.2, Math.sin(th) * 4.6], rot: [tilt * Math.sin(th), 0, -tilt * Math.cos(th)], scale: [1, 1, .5], jitter: .12 }));
  }

  /* --- four main limbs reaching out from the crown --- */
  var limbs = [];
  for (i = 0; i < 4; i++) {
    var lt = i / 4 * 2 * PI + rr(0, .5), tl = .8;
    limbs.push(lt);
    wood.push(K.part(K.cyl(1.9, 1.0, 14, 6), mix(P.bark, P.barkWet, r() * .5), { pos: [Math.cos(lt) * 5, 29, Math.sin(lt) * 5], rot: [tl * Math.sin(lt), 0, -tl * Math.cos(lt)], jitter: .1 }));
  }

  /* --- aerial prop roots dropping from the canopy to the ground --- */
  var aerialStems = [];
  for (i = 0; i < 5; i++) {
    var at = i / 5 * 2 * PI + rr(-.3, .3), ar = rr(9, 13);
    var ax = Math.cos(at) * ar, az = Math.sin(at) * ar;
    var pts = [[ax, 26, az], [ax * 1.03 + rr(-.3, .3), 17, az * 1.03 + rr(-.3, .3)], [ax * 1.08, 8, az * 1.08 + rr(-.3, .3)], [ax * 1.1, 0, az * 1.1]];
    aerialStems.push(J.vine(pts, rr(.35, .5), { segs: 8, radial: 4 }).stem);
    roots.push(K.part(K.ico(.3, 0), P.glowLime, { pos: [ax * 1.1, .1, az * 1.1], scale: [1, .6, 1] }));
  }
  for (i = 0; i < aerialStems.length; i++) wood.push(K.part(aerialStems[i], P.barkWet, { jitter: .1 }));

  /* --- moss on the trunk and ground stones --- */
  for (i = 0; i < 6; i++) {
    var mt = r() * 2 * PI, my = rr(2, 20);
    moss.push(K.part(K.ico(1, 0), mix(P.moss, P.fern, r()), { pos: [Math.cos(mt) * 5.1, my, Math.sin(mt) * 5.1], scale: [2.2, 1, 1.8], rot: [0, mt, 0], jitter: .18 }));
  }
  stones.push(K.part(K.rock(.8, r, .4), P.stone, { pos: [-7.5, .2, -3.5], jitter: .12 }));
  stones.push(K.part(K.rock(.7, r, .4), P.stoneDark, { pos: [6.8, .15, 4.2], jitter: .12 }));

  /* --- broad layered canopy: lance / heart / oval / blade leaves in colour bands --- */
  var shapes = ['lance', 'heart', 'oval', 'blade'], cols = [P.leafDeep, P.leaf, P.leafLight, P.leafTeal];
  for (i = 0; i < 36; i++) {
    var ct = r() * 2 * PI, rad = rr(6, 17), cy = 27 + rr(0, 9) - rad * .1;
    var px = Math.cos(ct) * rad, pz = Math.sin(ct) * rad;
    var ca = rr(.5, 1.4), phi = Math.atan2(-Math.cos(ct), -Math.sin(ct));
    var shape = shapes[Math.floor(r() * 4)], L = rr(6, 10), W = L * (shape === 'blade' ? .2 : .45);
    var lg = J.leaf(L, W, { shape: shape, segs: 3, fold: .3, droop: .4 + r() * .4, curl: (r() - .5) * .4 });
    var lc = r() < .3 ? P.leafTeal : mix(P.leafDeep, cols[Math.floor(r() * 4)], .6);
    leaves.push(K.part(lg, lc, { pos: [px, cy, pz], rot: [-ca, phi, 0], jitter: .14 }));
    if (i % 6 === 0) {
      /* glowing midrib veins laid just above the blade */
      var vn = J.leaf(L * .85, .12, { shape: 'blade', segs: 3, fold: 0, droop: .4 + r() * .4 });
      veins.push(K.part(vn, P.glowTeal, { pos: [px + Math.cos(ct) * .25, cy, pz + Math.sin(ct) * .25], rot: [-ca, phi, 0] }));
    }
  }

  /* --- glowing fruit and spore tips in the crown --- */
  var fc = [P.glowMagenta, P.glowGold, P.glowCyan];
  for (i = 0; i < 6; i++) {
    var ft = r() * 2 * PI, fr = rr(7, 14);
    glow.push(K.part(K.ico(.35, 0), fc[i % 3], { pos: [Math.cos(ft) * fr, rr(28, 34), Math.sin(ft) * fr], scale: [1, 1.2, 1] }));
  }
  glow.push(K.part(K.ico(.4, 0), P.glowLime, { pos: [-2.5, 0.4, 3.2] }));
  glow.push(K.part(K.ico(.4, 0), P.glowTeal, { pos: [3.1, 0.4, -2.8] }));

  g.add(K.mesh(wood, r));
  g.add(K.mesh(roots, r));
  g.add(K.mesh(stones, r));
  g.add(K.mesh(moss, r));
  g.add(J.leafMesh(leaves, r));
  g.add(J.leafMesh(veins, r, true));
  var glowMesh = K.mesh(glow, r, true);
  glowMesh.userData.update = function (t) { glowMesh.scale.setScalar(1 + .04 * Math.sin(t * 1.5)); };
  g.add(glowMesh);
  return g;
} });
})();
;(function(){
(window.JungleProps = window.JungleProps || []).push({ id: 'beehive_fruit', cat: 'hang', size: 260, build: function (T, r) {
  var K = SkyPropKit, J = JungleKit, P = J.PAL, g = new T.Group();
  var lerp3 = function (a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; };
  var leafCols = [P.leafDeep, P.leaf, P.leafLight, P.leafTeal];
  function leafCol() { var t = r() * 3, i = Math.min(2, Math.floor(t)); return lerp3(leafCols[i], leafCols[i + 1], t - i); }
  var fruitCols = [P.glowMagenta, P.glowLime, P.glowGold, P.glowCyan];
  var wood = [], stems = [], leaves = [], veins = [], fruit = [];

  /* main hanging branch: anchor at origin (top), curls down and out */
  var pts = [[0, 0, 0], [16, -26, 6], [30, -58, 4], [24, -92, -6], [8, -118, -10]];
  var vine = J.vine(pts, 3.4, { segs: 18, radial: 6 });
  wood.push(K.part(vine.stem, P.barkWet, { jitter: .1 }));

  /* moss-covered side twig stubs */
  [[16, -26, 6, 1], [30, -58, 4, -1], [24, -92, -6, 1]].forEach(function (tw) {
    var sd = tw[3];
    stems.push(K.part(K.cyl(.7, 1.6, 20, 6), P.moss, { pos: [tw[0] + sd * 4, tw[1] - 3, tw[2]], rot: [0, 0, -sd * 2.2], jitter: .12 }));
  });

  /* big layered leaves hanging around the branch and the fruit clump */
  var spots = [[16, -26, 6], [30, -58, 4], [24, -92, -6], [8, -118, -10], [2, -40, 3], [20, -70, 0],
    [14, -104, -4], [-2, -18, 4], [34, -40, 8], [-4, -84, -6], [12, -130, -8], [26, -120, -2]];
  spots.forEach(function (p, i) {
    var kind = i % 3, len = 50 + r() * 25, w = len * (kind === 0 ? .5 : .42);
    var shape = kind === 0 ? 'heart' : (kind === 1 ? 'lance' : 'oval');
    var yaw = (i / spots.length) * 6.283 + r() * .5, tilt = .35 + r() * .5;
    var droop = .8 + r() * .5, curl = (r() - .5) * .6, pitch = Math.PI - tilt;
    var lg = J.leaf(len, w, { shape: shape, segs: 7, holes: kind === 0 ? 3 : 0, droop: droop, fold: .3, curl: curl });
    lg.rotateX(pitch); lg.rotateY(yaw); lg.translate(p[0], p[1], p[2]);
    leaves.push(K.part(lg, leafCol(), { jitter: .12 }));

    /* glowing midrib vein on two thirds of the leaves, same pose, lifted off the surface */
    if (i % 3 !== 2) {
      var vn = J.leaf(len * .95, w * .07, { shape: 'oval', segs: 4, droop: droop, fold: 0, curl: curl });
      vn.translate(0, 0, 1.4); vn.rotateX(pitch); vn.rotateY(yaw); vn.translate(p[0], p[1], p[2]);
      veins.push(K.part(vn, r() < .5 ? P.glowTeal : P.glowCyan, { jitter: .05 }));
    }
  });

  /* hanging clump of glowing fruit at the branch tip */
  var c = [8, -118, -10], N = 7;
  for (var i = 0; i < N; i++) {
    var a = i / N * 6.283 + r() * .4, rad = 6 + r() * 5;
    var fx = c[0] + Math.cos(a) * rad * .8, fz = c[2] + Math.sin(a) * rad * .8, fy = c[1] - 8 - r() * 22;
    var fr = 3.2 + r() * 2.2;
    fruit.push(K.part(K.ico(fr, 1), fruitCols[i % fruitCols.length], { pos: [fx, fy, fz], jitter: .06 }));
    /* short stem from the clump down to each fruit */
    var top = fy + fr, h = Math.max(2, c[1] - top);
    stems.push(K.part(K.cyl(.4, .5, h, 4), P.fern, { pos: [(c[0] + fx) / 2, (c[1] + top) / 2, (c[2] + fz) / 2], jitter: .1 }));
  }

  g.add(J.leafMesh(leaves, r));
  g.add(K.mesh(wood, r));
  g.add(K.mesh(stems, r));
  g.add(K.mesh(fruit, r, true));
  g.add(J.leafMesh(veins, r, true));
  return g;
} });
})();
;(function(){
(window.JungleProps = window.JungleProps || []).push({ id: 'bioluminescent_tree', cat: 'tree', size: 520, build: function (T, r) {
  var K = SkyPropKit, J = JungleKit, P = J.PAL, g = new T.Group();
  var wood = [], stems = [], leaves = [], crown = [], glow = [];
  var TOP = 440;
  function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  /* gentle S-bend of the trunk axis as a function of height */
  function bx(y) { return Math.sin(y * 0.0118) * 12; }

  /* trunk: 4 tapered, tilted segments following the bend */
  for (var s = 0; s < 4; s++) {
    var y0 = s * 110, mid = y0 + 55, rt = 24 - s * 3.2, rb = rt - 3.2;
    var tilt = -Math.atan((bx(y0 + 110) - bx(y0)) / 110);
    wood.push(K.part(K.cyl(rt, rb, 110, 7), s === 0 ? P.barkWet : P.bark, { pos: [bx(mid), mid, 0], rot: [0, 0, tilt], jitter: .1 }));
  }
  /* moss collar at the base */
  wood.push(K.part(K.cyl(26, 23, 26, 7), P.moss, { pos: [bx(13), 13, 0], jitter: .15 }));

  /* buttress roots: flattened cones splaying outward */
  for (var b = 0; b < 5; b++) {
    var ba = b / 5 * Math.PI * 2 + r() * .5;
    wood.push(K.part(K.cone(20 + r() * 6, 60 + r() * 20, 6), P.root, { pos: [Math.cos(ba) * 22, 14, Math.sin(ba) * 22], rot: [0, Math.PI - ba, Math.PI / 2 * 0.8], jitter: .12 }));
  }

  /* spiral glowing vein wrapping the trunk (3 turns) */
  var hp = [];
  for (var i = 0; i <= 36; i++) {
    var t = i / 36, y = 12 + t * (TOP - 30), ang = t * Math.PI * 6, rad = 24 - 0.029 * y + 1.6;
    hp.push(new T.Vector3(bx(y) + Math.cos(ang) * rad, y, Math.sin(ang) * rad));
  }
  glow.push(K.part(new T.TubeGeometry(new T.CatmullRomCurve3(hp), 36, 1.2, 3, false), P.glowCyan, { jitter: .1 }));

  /* 8 drooping willow strands with leaves and glowing tips */
  var NS = 8;
  for (var n = 0; n < NS; n++) {
    var a = n / NS * Math.PI * 2 + (r() - .5) * .4, pts = [], ox = bx(TOP), sy = TOP - 20 - r() * 20;
    for (var k = 0; k < 5; k++) {
      var rad2 = 34 + k * 20, yy = sy - k * 50 - (k === 0 ? 0 : r() * 8);
      pts.push(new T.Vector3(ox + Math.cos(a) * rad2, yy, Math.sin(a) * rad2));
    }
    var curve = new T.CatmullRomCurve3(pts);
    stems.push(K.part(new T.TubeGeometry(curve, 8, .8, 3, false), P.fern, { jitter: .1 }));
    for (var m = 0; m < 6; m++) {
      var tt = (m + .5) / 6, p = curve.getPointAt(tt), L = 100 - 40 * tt, w = L * .26;
      var lg = J.leaf(L, w, { shape: 'blade', segs: 3, fold: .3, droop: 1.0, curl: .25 });
      lg.rotateX(Math.PI * 0.8); lg.rotateY(a + (r() - .5) * 1.4); lg.translate(p.x, p.y, p.z);
      var cc = r() < .5 ? mix(P.leafDeep, P.leaf, r()) : mix(P.leaf, P.leafTeal, r());
      leaves.push(K.part(lg, cc, { jitter: .12 }));
    }
    /* glowing tip at the end of each strand */
    var tp = curve.getPointAt(1), tg = J.leaf(18, 8, { shape: 'oval', segs: 2, fold: .2, droop: .6 });
    tg.rotateX(Math.PI * 0.8); tg.rotateY(a); tg.translate(tp.x, tp.y - 6, tp.z);
    glow.push(K.part(tg, n % 2 ? P.glowTeal : P.glowLime, { jitter: .08 }));
  }

  /* broad lance leaves crowning the trunk */
  for (var c = 0; c < 6; c++) {
    var ca = c / 6 * Math.PI * 2 + r() * .5, cl = J.leaf(150 + r() * 40, 44, { shape: 'lance', segs: 4, fold: .3, droop: .4 });
    cl.rotateX(-0.7); cl.rotateY(ca); cl.translate(bx(TOP) + Math.cos(ca) * 18, TOP - 10, Math.sin(ca) * 18);
    crown.push(K.part(cl, mix(P.leafLight, P.leaf, r()), { jitter: .12 }));
  }

  g.add(K.mesh(wood, r));
  g.add(J.leafMesh(stems, r));
  g.add(J.leafMesh(leaves.concat(crown), r));
  g.add(J.leafMesh(glow, r, true));
  return g;
} });
})();
;(function(){
/* Heliconia / bird-of-paradise clump: long lance-shaped blades on pale petioles, several boat-shaped orange-magenta
   beak flowers on tall stalks with glowing tips, bioluminescent veins on some blades, buttress roots and a mossy stone. */
(window.JungleProps = window.JungleProps || []).push({ id: 'bird_of_paradise', cat: 'ground', size: 220, build: function (T, r) {
  var K = SkyPropKit, J = JungleKit, P = J.PAL, g = new T.Group();
  var leafParts = [], flowerParts = [], woodParts = [], glowParts = [], rootParts = [];
  var leafPick = [P.leaf, P.leafTeal, P.leafLight, P.fern, P.leafDeep];

  /* bake a local-frame geometry: tilt (lean) towards +Z, turn to azimuth az, then move to base (bx,by,bz) */
  function place(geo, lean, az, bx, by, bz) { geo.rotateX(lean); geo.rotateY(az); geo.translate(bx, by, bz); return geo; }
  /* unit direction of a tilted/turned local +Y axis */
  function dirOf(lean, az) { return [Math.sin(lean) * Math.sin(az), Math.cos(lean), Math.sin(lean) * Math.cos(az)]; }

  /* 1. buttress roots flaring out of the base */
  for (var k = 0; k < 4; k++) {
    var ka = k / 4 * 6.283 + (r() - .5) * .5, rc = K.cone(2.8 + r() * 1.2, 10 + r() * 4, 5);
    rc.translate(0, rc.parameters.height / 2, 0);
    rootParts.push(K.part(place(rc, .55 + r() * .25, ka, 0, 0, 0), P.root, { jitter: .1 }));
  }
  /* mossy stone at the foot of the clump */
  rootParts.push(K.part(K.rock(5, r, .3), P.stone, { pos: [2, 0, -3], scale: [1.3, .6, 1.1], jitter: .12 }));

  /* 2. long paddle-like blades, each on a pale petiole, arranged in a loose fan */
  var NL = 11;
  for (var i = 0; i < NL; i++) {
    var az = i / NL * 6.283 + (r() - .5) * .5, lean = .42 + r() * .45;
    var len = 118 + r() * 62, wid = len * (.2 + r() * .05), droop = .3 + r() * .45;
    var bx = (r() - .5) * 5, bz = (r() - .5) * 5, pl = len * .28;

    var pe = K.cyl(1.5, 2.4, pl, 5); pe.translate(0, pl / 2, 0);
    woodParts.push(K.part(place(pe, lean, az, bx, 0, bz), P.fern, { jitter: .1 }));

    var d = dirOf(lean, az), px = bx + d[0] * pl, py = d[1] * pl, pz = bz + d[2] * pl;
    var lg = J.leaf(len, wid, { shape: 'lance', segs: 8, fold: .3 + r() * .2, droop: droop, curl: r() * .25 });
    leafParts.push(K.part(place(lg, lean, az, px, py, pz), leafPick[Math.floor(r() * leafPick.length)], { jitter: .13 }));

    /* glowing vein laid on the midrib of every third blade (lifted slightly off the surface) */
    if (i % 3 === 0) {
      var vn = J.leaf(len, wid * .07, { shape: 'blade', segs: 4, fold: 0, droop: droop });
      vn.translate(0, 0, 1.5);
      glowParts.push(K.part(place(vn, lean, az, px, py, pz), P.glowCyan));
    }
  }

  /* 3. flower stalks with two boat-shaped beak bracts, glowing tip on each */
  var NF = 5;
  for (var f = 0; f < NF; f++) {
    var fa = f / NF * 6.283 + r() * .6, flean = .12 + r() * .22, h = 150 + r() * 50;
    var fbx = (r() - .5) * 4, fbz = (r() - .5) * 4;
    var sk = K.cyl(.9, 1.5, h, 5); sk.translate(0, h / 2, 0);
    woodParts.push(K.part(place(sk, flean, fa, fbx, 0, fbz), P.fern, { jitter: .08 }));

    var sd = dirOf(flean, fa), tx = fbx + sd[0] * h, ty = sd[1] * h, tz = fbz + sd[2] * h;
    var bA = J.leaf(40, 20, { shape: 'oval', segs: 4, fold: .75, droop: .25 });
    var bB = J.leaf(36, 18, { shape: 'oval', segs: 4, fold: .7, droop: .3 });
    var colA = P.flowerOrange, colB = [(P.flowerOrange[0] + P.flowerPink[0]) / 2, (P.flowerOrange[1] + P.flowerPink[1]) / 2, (P.flowerOrange[2] + P.flowerPink[2]) / 2];
    flowerParts.push(K.part(place(bA, flean + .15, fa, tx, ty, tz), colA, { jitter: .08 }));
    flowerParts.push(K.part(place(bB, flean + .05, fa + .9, tx, ty, tz), colB, { jitter: .08 }));

    /* glowing tips at the end of each bract, plus a spore glow at the stalk top */
    var dA = dirOf(flean + .15, fa), dB = dirOf(flean + .05, fa + .9);
    glowParts.push(K.part(K.ico(3.2, 0).translate(tx + dA[0] * 36, ty + dA[1] * 36, tz + dA[2] * 36), P.glowMagenta));
    glowParts.push(K.part(K.ico(2.6, 0).translate(tx + dB[0] * 32, ty + dB[1] * 32, tz + dB[2] * 32), P.glowLime));
    glowParts.push(K.part(K.ico(1.8, 0).translate(tx, ty, tz), P.glowGold));
  }

  g.add(J.leafMesh(leafParts, r));
  g.add(J.leafMesh(flowerParts, r));
  g.add(K.mesh(woodParts, r));
  g.add(K.mesh(rootParts, r));
  g.add(J.leafMesh(glowParts, r, true));
  return g;
} });
})();
;(function(){
(window.JungleProps = window.JungleProps || []).push({ id: 'bromeliad_rosettes', cat: 'ground', size: 120, build: function (T, r) {
  var K = SkyPropKit, J = JungleKit, P = J.PAL, g = new T.Group();
  var leafParts = [], veinParts = [], cupParts = [], poolParts = [], bractParts = [], tipParts = [], mossParts = [];
  var RED = [.72, .07, .12], RED2 = [.95, .2, .28], CUP = [.1, .07, .05];
  var centers = [[0, 0, 1.0], [135, 35, .78], [-120, 60, .7], [50, -125, .9], [-95, -105, .74]];

  /* place a rosette-local geometry: tilt the blade out/up, spin to azimuth, move to rosette centre */
  function place(geo, cx, cy, cz, az, tilt) { geo.rotateX(-tilt); geo.rotateY(az); geo.translate(cx, cy, cz); return geo; }

  centers.forEach(function (c, ci) {
    var cx = c[0], cz = c[1], s = c[2], a0 = r() * 6.283, base = 8 * s;

    /* tank cup: short tapered cylinder, dark bark/leaf base (24 tris) */
    cupParts.push(K.part(K.cyl(7 * s, 9 * s, 10 * s, 6), P.leafDeep, { pos: [cx, 5 * s, cz], jitter: .1 }));

    /* glowing water pool sitting in the cup (24 tris) */
    poolParts.push(K.part(K.cyl(5.5 * s, 5.5 * s, .6 * s, 6), r() < .5 ? P.glowCyan : P.glowTeal, { pos: [cx, 10.3 * s, cz] }));

    /* outer spiky leaves: stiff, reclined outward, V-folded (24 tris each) */
    for (var i = 0; i < 6; i++) {
      var az = a0 + i / 6 * 6.283 + (r() - .5) * .35, L = (80 + r() * 25) * s, W = L * (.12 + r() * .05);
      var tilt = .75 + r() * .35, droop = .25 + r() * .25;
      var lg = J.leaf(L, W, { shape: 'lance', segs: 3, fold: .35 + r() * .15, droop: droop, curl: (r() - .5) * .3 });
      leafParts.push(K.part(place(lg, cx, base, cz, az, tilt), r() < .6 ? P.leaf : P.leafTeal, { jitter: .12 }));
      /* glowing midrib vein on the first outer leaf of each rosette (24 tris) */
      if (i === 0) {
        var vg = J.leaf(L * .92, W * .12, { shape: 'blade', segs: 3, fold: .05, droop: droop, curl: 0 });
        vg.translate(0, 0, W * .05);
        veinParts.push(K.part(place(vg, cx, base, cz, az, tilt), r() < .5 ? P.glowTeal : P.glowLime, {}));
      }
    }

    /* inner upright leaves forming the cup, lighter green (24 tris each) */
    for (var j = 0; j < 4; j++) {
      var ia = a0 + j / 4 * 6.283 + .6, IL = (50 + r() * 12) * s, IW = IL * .13;
      var ilg = J.leaf(IL, IW, { shape: 'lance', segs: 3, fold: .4, droop: .15 + r() * .2, curl: (r() - .5) * .25 });
      leafParts.push(K.part(place(ilg, cx, base, cz, ia, .3 + r() * .15), P.leafLight, { jitter: .1 }));
    }

    /* red bracts in the centre, small and stiff (16 tris each) */
    for (var b = 0; b < 3; b++) {
      var ba = a0 + b / 3 * 6.283 + .2, BL = 22 * s, BW = BL * .45;
      var blg = J.leaf(BL, BW, { shape: 'lance', segs: 2, fold: .3, droop: .1, curl: 0 });
      bractParts.push(K.part(place(blg, cx, base + 2 * s, cz, ba, .2 + b * .08), b === 1 ? RED2 : RED, { jitter: .1 }));
    }

    /* glowing spore tip above the pool (8 tris) */
    tipParts.push(K.part(K.octa(1.6 * s), P.glowMagenta, { pos: [cx, 14 * s, cz] }));

    /* moss mound at the base, half-buried (20 tris) */
    mossParts.push(K.part(K.ico(10 * s, 0), P.moss, { pos: [cx + 12 * s * (r() - .5), 0, cz + 12 * s * (r() - .5)], scale: [1.3, .45, 1.1], jitter: .15 }));
  });

  g.add(J.leafMesh(leafParts, r));
  g.add(J.leafMesh(veinParts, r, true));
  g.add(K.mesh(cupParts, r));
  g.add(K.mesh(bractParts, r));
  g.add(K.mesh(mossParts, r));
  g.add(K.mesh(poolParts, r, true));
  g.add(K.mesh(tipParts, r, true));
  return g;
} });
})();
;(function(){
(window.JungleProps = window.JungleProps || []).push({ id: 'cecropia', cat: 'tree', size: 16, build: function (T, r) {
  var K = SkyPropKit, J = JungleKit, P = J.PAL, g = new T.Group();
  var UP = new T.Vector3(0, 1, 0), wood = [], leaves = [], glow = [];
  var PALE = [.56, .58, .48], PALE_DARK = [.36, .38, .32], NODE = [.2, .22, .17];

  function V(a) { return new T.Vector3(a[0], a[1], a[2]); }
  function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }

  /* tapered cylinder from point a (radius r0) to point b (radius r1), baked into wood parts */
  function limb(a, b, r0, r1, seg, col, jit) {
    var dir = new T.Vector3().subVectors(b, a), len = dir.length();
    dir.normalize();
    var geo = K.cyl(r1, r0, len, seg);
    geo.applyQuaternion(new T.Quaternion().setFromUnitVectors(UP, dir));
    geo.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
    wood.push(K.part(geo, col, { jitter: jit == null ? .08 : jit }));
  }

  /* bake the leaf transform: tilt out by elevation, spin around the crown, move to the tip */
  function place(geo, el, h, c) { geo.rotateX(-el); geo.rotateY(h); geo.translate(c.x, c.y, c.z); }

  /* palmate umbrella of radial lance leaves around centre c, with glowing midrib veins */
  function umbrella(c, n, s) {
    for (var k = 0; k < n; k++) {
      var h = k / n * 6.2832 + (r() - .5) * .35, el = .6 + r() * .4;
      var L = (2.5 + r() * 1.1) * s, W = L * (.26 + r() * .07), dr = .7 + r() * .5;
      var lf = J.leaf(L, W, { shape: 'lance', segs: 4, fold: .32, droop: dr, curl: (r() - .5) * .3 });
      var cc = r(), col = cc < .3 ? P.leafDeep : cc < .6 ? P.leaf : cc < .85 ? P.leafTeal : P.leafLight;
      place(lf, el, h, c);
      leaves.push(K.part(lf, col, { jitter: .12 }));
      if (k % 2 === 0) {
        var vn = J.leaf(L * .9, W * .05, { shape: 'blade', segs: 3, fold: 0, droop: dr });
        vn.translate(0, 0, L * .03);
        place(vn, el, h, c);
        glow.push(K.part(vn, r() < .5 ? P.glowTeal : P.glowCyan, {}));
      }
    }
    /* glowing spore tip at the heart of the umbrella */
    glow.push(K.part(K.octa(.14), P.glowLime, { pos: [c.x, c.y - .05, c.z] }));
  }

  /* trunk: thin, pale, slightly bent, with dark node rings */
  var tp = [V([0, 0, 0]), V([.25, 4, .1]), V([-.1, 8.2, -.15]), V([.2, 12, .1])], tr = [.34, .27, .22, .17];
  for (var i = 0; i < 3; i++) {
    limb(tp[i], tp[i + 1], tr[i], tr[i + 1], 7, PALE, .1);
    var dd = new T.Vector3().subVectors(tp[i + 1], tp[i]).normalize();
    var c0 = new T.Vector3().lerpVectors(tp[i], tp[i + 1], .15), rr = tr[i] * 1.14;
    limb(c0, c0.clone().addScaledVector(dd, .14), rr, rr, 7, NODE, .05);
  }

  /* buttress roots and moss at the base */
  for (var k = 0; k < 4; k++) {
    var ba = k * 1.5708 + r() * .5;
    var bd = new T.Vector3(Math.cos(ba) * .9, .35, Math.sin(ba) * .9).normalize();
    var bg = K.cone(.55, 1.5, 6);
    bg.applyQuaternion(new T.Quaternion().setFromUnitVectors(UP, bd));
    bg.translate(Math.cos(ba) * .3, .35, Math.sin(ba) * .3);
    wood.push(K.part(bg, P.root, { jitter: .12 }));
  }
  wood.push(K.part(K.cone(.42, .22, 7), P.moss, { pos: [.25, .1, .2], jitter: .15 }));
  wood.push(K.part(K.cone(.36, .2, 7), P.moss, { pos: [-.22, .1, -.18], jitter: .15 }));

  /* candelabra crown: four arms, each ending in an umbrella, plus a central top umbrella */
  var top = tp[3], arms = 4, ang0 = r() * 6.28;
  for (var a = 0; a < arms; a++) {
    var ang = ang0 + a * 1.5708 + (r() - .5) * .5;
    var dir = new T.Vector3(Math.cos(ang) * .75, .55, Math.sin(ang) * .75).normalize();
    var mid = top.clone().addScaledVector(dir, 2.0).add(new T.Vector3(0, .8, 0));
    var outd = new T.Vector3(Math.cos(ang), .25, Math.sin(ang)).normalize();
    var end = mid.clone().addScaledVector(outd, 2.1 + r() * .6).add(new T.Vector3(0, .3, 0));
    limb(top, mid, .2, .14, 6, PALE_DARK, .08);
    limb(mid, end, .14, .08, 5, PALE_DARK, .08);
    umbrella(end.clone().add(new T.Vector3(0, .2, 0)), 7, 1);
  }
  var cTop = top.clone().add(new T.Vector3(0, 1.1, 0));
  limb(top, cTop, .17, .09, 5, PALE_DARK, .08);
  umbrella(cTop.clone().add(new T.Vector3(0, .1, 0)), 7, .9);

  g.add(K.mesh(wood, r));
  g.add(J.leafMesh(leaves, r));
  g.add(J.leafMesh(glow, r, true));
  return g;
} });
})();
;(function(){
(window.JungleProps = window.JungleProps || []).push({ id: 'cycad', cat: 'ground', size: 130, build: function (T, r) {
  var K = SkyPropKit, J = JungleKit, P = J.PAL, g = new T.Group();
  var wood = [], crown = [], glowP = [];
  /* rotate geometry so its +Y axis leans outward at angle a (spin) and tilt t (lean), base stays at origin */
  function orient(geo, a, t) {
    var m = new T.Matrix4().makeRotationY(-a).multiply(new T.Matrix4().makeRotationZ(-t));
    geo.applyMatrix4(m); return geo;
  }
  function mix(a, b, k) { return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; }

  /* short scaly trunk: 4 stacked tapered segments with a gentle sideways wander */
  var H = 88, nSeg = 4, sh = H / nSeg, ox = 0;
  for (var i = 0; i < nSeg; i++) {
    var rb = 13 - i * .9, rt = 13 - (i + 1) * .9, cy = i * sh + sh / 2;
    ox = Math.sin(i * .9) * 3;
    wood.push(K.part(K.cyl(rt, rb, sh + .6, 7), mix(P.bark, P.barkWet, .3), { pos: [ox, cy, 0], rot: [0, 0, (i % 2 ? 1 : -1) * .06], jitter: .1 }));
    /* leaf-base scales: flattened octahedra in a staggered ring */
    for (var j = 0; j < 5; j++) {
      var a = j / 5 * 6.283 + i * .63 + r() * .2, yy = i * sh + 3 + (j % 2) * sh * .45 + r() * 3;
      wood.push(K.part(K.octa(1), mix(P.root, P.stone, .25 + r() * .2), { pos: [ox + Math.cos(a) * (rb + .2), yy, Math.sin(a) * (rb + .2)], rot: [0, -a, 0], scale: [1.5, 1.1, .45], jitter: .12 }));
    }
  }
  /* moss patches on the trunk base */
  for (var m2 = 0; m2 < 4; m2++) {
    var ma = m2 * 1.6 + .3;
    wood.push(K.part(K.octa(1), P.moss, { pos: [Math.cos(ma) * 12.5, 8 + m2 * 3, Math.sin(ma) * 12.5], rot: [0, -ma, 0], scale: [2.2, .5, .6], jitter: .15 }));
  }
  /* buttress roots: three leaning cones flaring out of the base */
  for (var b = 0; b < 3; b++) {
    var ba = b * 2.094 + .3, bg = K.cone(3.5, 14, 6);
    bg.translate(0, 7, 0); orient(bg, ba, 1.1);
    wood.push(K.part(bg, P.root, { pos: [Math.cos(ba) * 10, 0, Math.sin(ba) * 10], jitter: .1 }));
  }

  /* crown: four mature fronds plus one unfurling young frond */
  var topY = H + 1;
  for (var k = 0; k < 5; k++) {
    var fa = k / 5 * 6.283 + r() * .4, young = k === 4;
    var len = young ? 24 : 50 + r() * 10, leaflets = young ? 3 : 5, ll = len * .42;
    var fg = J.frond(len, leaflets, ll, { arch: young ? .3 : .7 + r() * .3, droop: .6 + r() * .3 });
    orient(fg, fa, young ? .25 : .75 + r() * .2);
    var col = young ? mix(P.leafLight, P.leafTeal, .4) : mix(k % 2 ? P.leaf : P.leafLight, P.fern, r() * .6);
    crown.push(K.part(fg, col, { pos: [0, topY, 0], jitter: .12 }));
  }

  /* bioluminescent cone in the middle of the crown */
  var cone = K.cone(3.2, 16, 6);
  glowP.push(K.part(cone, P.glowLime, { pos: [0, H + 7, 0] }));
  for (var c = 0; c < 6; c++) {
    var ca = c / 6 * 6.283 + .2, cyy = H + 4 + (c % 3) * 3.5;
    glowP.push(K.part(K.octa(1), P.glowGold, { pos: [Math.cos(ca) * 2.8, cyy, Math.sin(ca) * 2.8], rot: [0, -ca, 0], scale: [.9, .7, .35] }));
  }
  /* glowing spore tips at the frond bases */
  for (var s = 0; s < 3; s++) {
    var sa = s / 3 * 6.283 + 1;
    glowP.push(K.part(K.octa(1), P.glowCyan, { pos: [Math.cos(sa) * 5, topY + 2, Math.sin(sa) * 5], scale: 1.4 }));
  }

  var foliage = J.leafMesh(crown, r);
  var woodMesh = K.mesh(wood, r);
  var glow = J.leafMesh(glowP, r, true);
  glow.userData.update = function (t) { glow.scale.setScalar(1 + .035 * Math.sin(t * 1.6)); };
  g.add(foliage); g.add(woodMesh); g.add(glow);
  return g;
} });
})();
;(function(){
(window.JungleProps = window.JungleProps || []).push({ id: 'dead_snag', cat: 'tree', size: 620, build: function (T, r) {
  var K = SkyPropKit, J = JungleKit, P = J.PAL, g = new T.Group();
  var Y = new T.Vector3(0, 1, 0);
  function aimQ(d) { return new T.Quaternion().setFromUnitVectors(Y, d.clone().normalize()); }
  /* direction from horizontal angle a and elevation e */
  function dirOf(a, e) { return new T.Vector3(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)); }
  function mix(A, B, t) { return [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t]; }
  function pick(list) { return list[Math.floor(r() * list.length) % list.length]; }
  function green() { return mix(pick([P.leafDeep, P.leaf, P.leafTeal, P.fern, P.moss]), pick([P.leafLight, P.leafTeal, P.leaf]), r() * .6); }
  /* orient a leaf-like geometry (grows along +Y) along d, twist it randomly around d, then move base to p */
  function place(geo, p, d) {
    geo.applyQuaternion(aimQ(d));
    geo.applyQuaternion(new T.Quaternion().setFromAxisAngle(d.clone().normalize(), r() * 6.283));
    geo.translate(p.x, p.y, p.z); return geo;
  }
  /* tapered stub from base [x,y,z] along d; rTop/rBot are radii at the far/near end */
  function stub(base, d, len, rBot, rTop, seg, col) {
    var sg = K.cyl(rTop, rBot, len, seg); sg.applyQuaternion(aimQ(d));
    sg.translate(base[0] + d.x * len / 2, base[1] + d.y * len / 2, base[2] + d.z * len / 2);
    return K.part(sg, col, { jitter: .14 });
  }
  var wood = [], leaves = [], glowL = [], glowM = [];

  /* ---- trunk: 5 stacked tapered segments with a drunken lean ---- */
  var pts = [], cx = 0, cy = 0, cz = 0, acc = 0, N = 5, H = 560;
  for (var i = 0; i < N; i++) {
    pts.push([cx, cy, cz]);
    var h = H / N, rb = 40 - i * 4.5, rt = rb - 4.5;
    acc += (r() - .5) * .9;
    var d = new T.Vector3(Math.sin(acc) * .22, 1, Math.cos(acc) * .12).normalize();
    wood.push(stub([cx, cy, cz], d, h, rb, rt, 7, i % 2 ? P.bark : P.barkWet));
    cx += d.x * h; cy += d.y * h; cz += d.z * h;
  }
  pts.push([cx, cy, cz]);

  /* ---- broken top: jagged splintered spikes ---- */
  for (i = 0; i < 3; i++) {
    var sd = dirOf(i * 2.1 + r(), 1.05 + r() * .3);
    wood.push(stub(pts[N], sd, 50 + r() * 50, 9 - i * 2, 1, 6, P.root));
  }

  /* ---- snapped branches ---- */
  var tips = [];
  var brIdx = [1, 2, 3, 4];
  for (i = 0; i < brIdx.length; i++) {
    var k = brIdx[i], base = pts[k], a = i * 1.7 + r() * .6, bd = dirOf(a, .3 + r() * .35), L = 120 + r() * 60;
    wood.push(stub(base, bd, L, 13 - i * 1.5, 3, 6, pick([P.bark, P.barkWet, P.root])));
    var tip = [base[0] + bd.x * L, base[1] + bd.y * L, base[2] + bd.z * L];
    tips.push({ p: tip, d: bd, a: a });
  }

  /* ---- buttress roots: flattened cones splaying out at the base ---- */
  for (i = 0; i < 5; i++) {
    var ra = i / 5 * 6.283 + r() * .5, rdir = dirOf(ra, .06 + r() * .08);
    var cg = K.cone(24, 70, 6); cg.scale(1, 1, .5); cg.applyQuaternion(aimQ(rdir)); cg.translate(rdir.x * 35, rdir.y * 35, rdir.z * 35);
    wood.push(K.part(cg, P.root, { jitter: .12 }));
  }

  /* ---- moss patches hugging the trunk ---- */
  for (i = 0; i < 4; i++) {
    var mk = 1 + Math.floor(r() * (N - 1)), ma = r() * 6.283, mp = pts[mk];
    var mdir = dirOf(ma, .25);
    var mg = J.leaf(24, 18, { shape: 'round', segs: 3, fold: .1, droop: 0 });
    leaves.push(K.part(place(mg, new T.Vector3(mp[0] + Math.cos(ma) * 34, mp[1] + 10 * r(), mp[2] + Math.sin(ma) * 34), mdir), P.moss, { jitter: .12 }));
  }

  /* ---- epiphyte clumps along the branches ---- */
  for (i = 0; i < tips.length; i++) {
    for (var j = 0; j < 3; j++) {
      var t = .3 + j * .25 + r() * .08, bp = tips[i];
      var base2 = [pts[brIdx[i]][0] + bp.d.x * 120 * t, pts[brIdx[i]][1] + bp.d.y * 120 * t, pts[brIdx[i]][2] + bp.d.z * 120 * t];
      var ld = dirOf(bp.a + j * 1.3, .55 + r() * .5);
      var lg = J.leaf(42 + r() * 16, 20 + r() * 6, { shape: 'lance', segs: 4, fold: .3, droop: .7 + r() * .3 });
      leaves.push(K.part(place(lg, new T.Vector3(base2[0], base2[1], base2[2]), ld), green(), { jitter: .12 }));
    }
  }

  /* ---- bromeliad rosettes at two branch tips ---- */
  for (i = 0; i < 2; i++) {
    var rt2 = tips[i * 2 + 1];
    for (j = 0; j < 5; j++) {
      var bl = J.leaf(40, 11, { shape: 'blade', segs: 4, fold: .35, droop: .9 });
      leaves.push(K.part(place(bl, new T.Vector3(rt2.p[0], rt2.p[1], rt2.p[2]), dirOf(j / 5 * 6.283 + r() * .3, .55)), pick([P.leafLight, P.leafTeal]), { jitter: .1 }));
    }
    /* orchids on the rosette */
    for (j = 0; j < 2; j++) {
      var pet = J.leaf(12, 12, { shape: 'round', segs: 3, fold: 0, droop: 0 });
      glowM.push(K.part(place(pet, new T.Vector3(rt2.p[0], rt2.p[1] + 10 + j * 8, rt2.p[2]), dirOf(j * 3.1, .4)), pick([P.glowMagenta, P.glowGold]), { jitter: .1 }));
    }
  }

  /* ---- vines: one spiral wrapping the trunk, two draping from branch tips ---- */
  var sp = [];
  for (i = 0; i < 9; i++) { var st = i / 8, sa = st * 6.283 * 2.2; sp.push([Math.cos(sa) * 46, 60 + st * 420, Math.sin(sa) * 46]); }
  var v1 = J.vine(sp, 2.2, { segs: 12, radial: 4, leafEvery: 110, leafLen: 22, leafShape: 'heart', rnd: r });
  wood.push(K.part(v1.stem, P.fern, { jitter: .1 }));
  v1.leaves.forEach(function (lf) { leaves.push(K.part(lf, green(), { jitter: .12 })); });
  for (i = 0; i < 2; i++) {
    var tp2 = tips[i * 2], vp = [tp2.p, [tp2.p[0] + r() * 20, tp2.p[1] - 60, tp2.p[2] + r() * 20], [tp2.p[0] + r() * 40, tp2.p[1] - 130, tp2.p[2] + r() * 40]];
    var v2 = J.vine(vp, 1.8, { segs: 8, radial: 4, leafEvery: 45, leafLen: 18, leafShape: 'heart', rnd: r });
    wood.push(K.part(v2.stem, P.moss, { jitter: .1 }));
    v2.leaves.forEach(function (lf) { leaves.push(K.part(lf, green(), { jitter: .12 })); });
  }

  /* ---- bioluminescent accents: glowing leaf veins and fungus clusters at the base ---- */
  for (i = 0; i < 3; i++) {
    var vb = tips[i], vein = J.leaf(38, 2.5, { shape: 'blade', segs: 4, fold: 0, droop: .8 });
    glowL.push(K.part(place(vein, new T.Vector3(vb.p[0], vb.p[1], vb.p[2]), dirOf(vb.a + .2, .45)), P.glowTeal, { jitter: .05 }));
  }
  for (i = 0; i < 3; i++) {
    var fa = r() * 6.283, fx = Math.cos(fa) * 44, fz = Math.sin(fa) * 44;
    var stem = K.cyl(1, 1.4, 9, 5); stem.translate(fx, 4.5, fz);
    glowM.push(K.part(stem, P.glowLime, { jitter: .05 }));
    var cap = K.sphere(7 + r() * 3, 6, 3); cap.scale(1, .45, 1); cap.translate(fx, 10, fz);
    glowM.push(K.part(cap, P.glowCyan, { jitter: .08 }));
  }

  g.add(J.leafMesh(leaves, r));
  g.add(K.mesh(wood, r));
  g.add(J.leafMesh(glowL, r, true));
  g.add(K.mesh(glowM, r, true));
  return g;
} });
})();
;(function(){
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
})();
;(function(){
(window.JungleProps = window.JungleProps || []).push({ id: 'fallen_log', cat: 'ground', size: 90, build: function (T, r) {
  var K = SkyPropKit, J = JungleKit, P = J.PAL, g = new T.Group();
  var L = 200, R = 42, PI = Math.PI;
  var bark = [], moss = [], fungi = [], glowB = [], ferns = [], sprouts = [], glowLeaf = [], vineP = [];
  function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function rr(a, b) { return a + (b - a) * r(); }

  /* --- trunk: two tapered, slightly kinked segments lying along X --- */
  var bc = mix(P.bark, P.barkWet, .35);
  bark.push(K.part(K.cyl(R * .9, R, L * .52, 8), bc, { pos: [-L * .24, R, 0], rot: [0, 0, PI / 2 + .02], jitter: .12 }));
  bark.push(K.part(K.cyl(R, R * .93, L * .52, 8), mix(P.bark, P.root, .5), { pos: [L * .24, R, 0], rot: [0, 0, PI / 2 - .03], jitter: .12 }));
  /* rotten broken end: dark rim, hollow core, glowing spores inside */
  bark.push(K.part(K.cyl(R * .9, R * .9, 2.5, 8), mix(P.bark, P.root, .6), { pos: [L / 2 + 1, R, 0], rot: [0, 0, PI / 2], jitter: .1 }));
  bark.push(K.part(K.cyl(R * .7, R * .7, 3, 8), [.035, .024, .02], { pos: [L / 2 + 2.3, R, 0], rot: [0, 0, PI / 2] }));
  glowB.push(K.part(K.cyl(R * .5, R * .45, 1.6, 8), P.glowCyan, { pos: [L / 2 + 3.9, R, 0], rot: [0, 0, PI / 2] }));

  /* --- moss patches hugging the wood --- */
  for (var i = 0; i < 7; i++) {
    var th = r() * 2 * PI, x = rr(-L * .42, L * .42), rad = R * .93;
    moss.push(K.part(K.ico(1, 0), mix(P.moss, P.fern, r()), { pos: [x, R + Math.sin(th) * rad, Math.cos(th) * rad], scale: [rr(9, 15), rr(3, 4.5), rr(6, 10)], rot: [0, r() * PI, 0], jitter: .18 }));
  }
  /* glowing spores dotted over the moss */
  for (i = 0; i < 6; i++) {
    var th2 = r() * 2 * PI, x2 = rr(-L * .4, L * .4), rad2 = R * 1.04;
    glowB.push(K.part(K.ico(1, 0), r() < .5 ? P.glowTeal : P.glowLime, { pos: [x2, R + Math.sin(th2) * rad2, Math.cos(th2) * rad2], scale: rr(1.1, 1.8) }));
  }

  /* --- shelf fungi (bracket caps) with glowing gold gills on each side --- */
  for (i = 0; i < 6; i++) {
    var s = i % 2 ? 1 : -1, fx = rr(-L * .36, L * .36), fy = R + rr(-R * .35, R * .35), fr = rr(5.5, 8);
    var zc = s * (R * .92 + 2.5), q = s > 0 ? PI / 2 : -PI / 2;
    fungi.push(K.part(K.cyl(fr, fr * .7, 1.6, 9), mix(P.root, [.7, .55, .35], .6), { pos: [fx, fy, zc], rot: [q, 0, 0], jitter: .15 }));
    glowB.push(K.part(K.cyl(fr * .8, fr * .8, .3, 9), P.glowGold, { pos: [fx, fy, zc + s * 1.0], rot: [q, 0, 0] }));
  }

  /* --- hanging vine draped over the log front --- */
  var vpts = [[-L * .3, 2 * R + 4, -R * .3], [-L * .32, 2 * R * .7, R * .6], [-L * .35, R * .9, R + 6], [-L * .36, 22, R + 12], [-L * .37, 2, R + 14]];
  var vine = J.vine(vpts, 1.6, { segs: 14, radial: 4 });
  vineP.push(K.part(vine.stem, mix(P.leaf, P.leafDeep, .4), { jitter: .1 }));
  for (i = 1; i < 4; i++) {
    var vp = vpts[i];
    sprouts.push(K.part(J.leaf(18, 16, { shape: 'heart', segs: 4, holes: 2, droop: .8, fold: .2 }), mix(P.leaf, P.leafLight, r()), { pos: [vp[0], vp[1], vp[2]], rot: [.3, r() * PI, .4], jitter: .12 }));
  }

  /* --- two large fronds at the base --- */
  var fpos = [[-L * .22, 0, R + 14], [L * .18, 0, -R - 16]];
  for (i = 0; i < fpos.length; i++) {
    ferns.push(K.part(J.frond(62, 5, 20, { arch: .9, width: 5, droop: .7 }), mix(P.fern, P.leafLight, r() * .5), { pos: [fpos[i][0], 0, fpos[i][2]], rot: [0, r() * 2 * PI, 0], jitter: .12 }));
  }

  /* --- small fern blades and young sprouts at the base and on top --- */
  for (i = 0; i < 8; i++) {
    var bx = rr(-L * .45, L * .45), bz = (i % 2 ? 1 : -1) * rr(R + 8, R + 26), sg = bz > 0 ? 1 : -1;
    ferns.push(K.part(J.leaf(rr(26, 36), rr(7, 10), { shape: 'blade', segs: 3, fold: .3, droop: .9, curl: .2 }), mix(P.leaf, P.leafLight, r()), { pos: [bx, 0, bz], rot: [sg * .4, r() * .6, 0], jitter: .1 }));
  }
  for (i = 0; i < 8; i++) {
    var sx, sy, sz, srot;
    if (i < 4) { /* sprouts on top of the log */
      var tt = rr(-.5 * PI, .5 * PI);
      sx = rr(-L * .35, L * .35); sy = R + Math.sin(tt + PI / 2) * R * .9; sz = Math.cos(tt + PI / 2) * R * .9 * (i % 2 ? 1 : -1) * .5;
      srot = [i % 2 ? .3 : -.3, 0, 0];
    } else { /* sprouts at the base */
      sx = rr(-L * .4, L * .4); sy = 0; sz = (i % 2 ? 1 : -1) * rr(R + 4, R + 22);
      srot = [(i % 2 ? .5 : -.5), r() * PI, 0];
    }
    sprouts.push(K.part(J.leaf(rr(10, 14), rr(7, 9), { shape: 'oval', segs: 2, droop: .3 }), mix(P.leafLight, P.leafTeal, r()), { pos: [sx, sy, sz], rot: srot, jitter: .1 }));
  }
  /* bioluminescent leaf accents on a few sprouts */
  for (i = 0; i < 4; i++) {
    glowLeaf.push(K.part(J.leaf(14, 6, { shape: 'oval', segs: 2 }), i % 2 ? P.glowTeal : P.glowLime, { pos: [rr(-L * .3, L * .3), 0, (i % 2 ? 1 : -1) * (R + 12)], rot: [.3, r() * PI, 0] }));
  }

  /* --- glowing magenta fungus clusters on the forest floor --- */
  for (i = 0; i < 5; i++) {
    var cx = rr(-L * .4, L * .4), cz = (i % 2 ? 1 : -1) * rr(R + 4, R + 12), ch = rr(3, 6);
    glowB.push(K.part(K.cone(rr(3, 5), ch, 6), P.glowMagenta, { pos: [cx, ch / 2, cz] }));
  }

  g.add(K.mesh(bark, r));
  g.add(K.mesh(moss, r));
  g.add(K.mesh(fungi, r));
  g.add(K.mesh(vineP, r));
  g.add(J.leafMesh(ferns.concat(sprouts), r));
  g.add(K.mesh(glowB, r, true));
  g.add(J.leafMesh(glowLeaf, r, true));
  return g;
} });
})();
;(function(){
(window.JungleProps = window.JungleProps || []).push({ id: 'fern_bed', cat: 'ground', size: 200, build: function (T, r) {
  var K = SkyPropKit, J = JungleKit, P = J.PAL, g = new T.Group();
  var leafParts = [], stemParts = [], mossParts = [], veinParts = [], sporeParts = [];
  var leafCols = [P.leafDeep, P.leaf, P.leafLight, P.leafTeal, P.fern];
  /* place a frond-local geometry: lean outward, rotate to azimuth, move to clump base */
  function place(geo, cx, cz, az, tilt, y0) {
    geo.rotateX(-tilt); geo.rotateY(az); geo.translate(cx, y0, cz); return geo;
  }
  var n = 12 + Math.floor(r() * 7);
  for (var c = 0; c < n; c++) {
    var cx = (r() * 2 - 1) * 240, cz = (r() * 2 - 1) * 110, cr = .8 + r() * .4;
    var nf = 3 + Math.floor(r() * 2), a0 = r() * 6.283;
    /* short petiole stub at the clump base (16 tris) */
    stemParts.push(K.part(K.cyl(1.2, 2.2, 22, 4), P.root, { pos: [cx, 11, cz], rot: [0, a0, 0], jitter: .1 }));
    for (var f = 0; f < nf; f++) {
      var az = a0 + f / nf * 6.283 + (r() - .5) * .7, L = (70 + r() * 50) * cr, W = L * (.22 + r() * .08);
      var tilt = .7 + r() * .5, droop = .9 + r() * .5, y0 = 20 + r() * 4;
      var shape = r() < .3 ? 'lance' : 'blade';
      var lg = J.leaf(L, W, { shape: shape, segs: 3, fold: .3 + r() * .2, droop: droop, curl: r() * .3 });
      leafParts.push(K.part(place(lg, cx, cz, az, tilt, y0), leafCols[Math.floor(r() * leafCols.length)], { jitter: .12 }));
      /* glowing midrib vein on every third clump, first frond only */
      if (f === 0 && c % 3 === 0) {
        var vg = J.leaf(L * .9, W * .14, { shape: 'blade', segs: 3, fold: .05, droop: droop, curl: 0 });
        vg.translate(0, 0, W * .05);
        veinParts.push(K.part(place(vg, cx, cz, az, tilt, y0), P.glowTeal, {}));
      }
    }
    /* glowing spore dot on every fourth clump */
    if (c % 4 === 0) {
      var sr = 1.4 + r() * .6, sd = r() * 6.283, sl = 60 + r() * 30;
      sporeParts.push(K.part(K.octa(sr), r() < .5 ? P.glowCyan : P.glowMagenta, { pos: [cx + Math.cos(sd) * sl * .5, 30 + r() * 10, cz + Math.sin(sd) * sl * .5] }));
    }
  }
  /* moss mounds, half-buried in the ground (20 tris each) */
  var nm = 3 + Math.floor(r() * 3);
  for (var m = 0; m < nm; m++) {
    var mx = (r() * 2 - 1) * 230, mz = (r() * 2 - 1) * 100, mr = 14 + r() * 12;
    mossParts.push(K.part(K.ico(mr, 0), P.moss, { pos: [mx, 0, mz], rot: [0, r() * 6.283, 0], scale: [1.3, .45, 1.1], jitter: .15 }));
  }
  g.add(J.leafMesh(leafParts, r));
  g.add(K.mesh(stemParts, r));
  g.add(K.mesh(mossParts, r));
  if (veinParts.length) g.add(J.leafMesh(veinParts, r, true));
  if (sporeParts.length) g.add(K.mesh(sporeParts, r, true));
  return g;
} });
})();
;(function(){
(window.JungleProps = window.JungleProps || []).push({ id: 'fireflies', cat: 'float', size: 90, build: function (T, r) {
  var K = SkyPropKit, J = JungleKit, P = J.PAL, g = new T.Group();
  var N = 48, glowCols = [P.glowLime, P.glowCyan, P.glowGold, P.glowTeal, P.glowMagenta], fern = [], leafParts = [];
  /* low fern clump under the swarm so the cloud hangs over real foliage */
  for (var i = 0; i < 6; i++) {
    var a = i / 6 * 6.28 + r() * .5, L = 16 + r() * 10, lg = J.leaf(L, L * .2, { shape: 'blade', segs: 6, droop: .7 + r() * .4, fold: .2, cols: [P.fern, P.leafLight] });
    lg.rotateX(-.45 - r() * .3); lg.rotateY(a); lg.translate(Math.cos(a) * 9, 0, Math.sin(a) * 9);
    leafParts.push(K.part(lg, P.leaf, { jitter: .12 }));
  }
  g.add(J.leafMesh(leafParts, r));
  /* swarm: loose cloud, denser at the centre, each firefly its own glow mesh so it can drift */
  for (var n = 0; n < N; n++) {
    var th = r() * 6.2832, d = 6 + r() * r() * 40, x = Math.cos(th) * d, z = Math.sin(th) * d * .8, y = 14 + r() * r() * 60;
    var s = .32 + r() * .3, c = glowCols[Math.floor(r() * glowCols.length)], k = 1.1 + r() * .5;
    var col = [c[0] * k, c[1] * k, c[2] * k];
    var geo = K.merge([K.part(K.ico(s, 0), col, { jitter: .06 })], r);
    var m = new T.Mesh(geo, K.glowMat());
    m.position.set(x, y, z);
    m.userData.bx = x; m.userData.by = y; m.userData.bz = z;
    m.userData.ph = r() * 6.2832; m.userData.ph2 = r() * 6.2832; m.userData.sp = .3 + r() * .4;
    m.userData.update = (function (mm) { return function (t) {
      var u = mm.userData, w = t * u.sp;
      mm.position.x = u.bx + Math.sin(w + u.ph) * 4;
      mm.position.y = u.by + Math.sin(w * 1.3 + u.ph2) * 2.5;
      mm.position.z = u.bz + Math.cos(w * .8 + u.ph) * 4;
      mm.scale.setScalar(.8 + .2 * Math.sin(t * 1.7 + u.ph2));
    }; })(m);
    g.add(m);
  }
  return g;
} });
})();
;(function(){
(window.JungleProps = window.JungleProps || []).push({ id: 'floating_lily', cat: 'float', size: 300, build: function (T, r) {
  var K = SkyPropKit, J = JungleKit, P = J.PAL, g = new T.Group();
  var R = 110, depth = 150, PI = Math.PI;
  var body = [], moss = [], roots = [], pads = [], frond = [], glowLeaves = [], glowParts = [];

  /* island body: flat mossy top, tapering rocky underside */
  body.push(K.part(K.cyl(R, R * .94, R * .14, 12), P.stone, { pos: [0, -R * .07, 0], jitter: .1 }));
  body.push(K.part(K.cone(R * .94, depth, 10), P.stoneDark, { pos: [0, -R * .12 - depth / 2, 0], rot: [PI, 0, 0], jitter: .12 }));
  for (var u = 0; u < 3; u++) {
    var ua = r() * PI * 2, ud = R * (.2 + r() * .4), uy = -R * .3 - u * 32;
    body.push(K.part(K.rock(R * (.14 + r() * .08), r, .5), P.stone, { pos: [Math.cos(ua) * ud, uy, Math.sin(ua) * ud], jitter: .12 }));
  }

  /* moss clumps on the top surface, half sunk into the rock */
  for (var m = 0; m < 8; m++) {
    var ma = r() * PI * 2, md = Math.sqrt(r()) * R * .8;
    moss.push(K.part(K.ico(9, 0), r() < .5 ? P.moss : P.fern, { pos: [Math.cos(ma) * md, 1, Math.sin(ma) * md], scale: [1.4, .55, 1.2], jitter: .15 }));
  }

  /* dangling roots from the underside */
  for (var i = 0; i < 5; i++) {
    var a = r() * PI * 2, f = .05 + r() * .25;
    var y0 = -R * .12 - f * depth, rho = R * .94 * (1 - f) * .85;
    var x0 = Math.cos(a) * rho, z0 = Math.sin(a) * rho, L = 70 + r() * 60;
    var pts = [
      [x0, y0, z0],
      [x0 + Math.cos(a) * 6, y0 - L * .35, z0 + Math.sin(a) * 6],
      [x0 + Math.cos(a) * 12 + (r() - .5) * 10, y0 - L * .7, z0 + Math.sin(a) * 12 + (r() - .5) * 10],
      [x0 + Math.cos(a) * 16, y0 - L, z0 + Math.sin(a) * 16]
    ];
    var v = J.vine(pts, 2.2 + r() * 1.5, { segs: 10, radial: 4 });
    roots.push(K.part(v.stem, P.root, { jitter: .12 }));
    if (i < 2) glowParts.push(K.part(K.ico(2.4, 0), P.glowCyan, { pos: pts[3] }));
  }

  /* lily pads lying flat on the water-side of the moss */
  for (var p = 0; p < 6; p++) {
    var pa = r() * PI * 2, pd = Math.sqrt(r()) * R * .7, rad = 16 + r() * 14;
    var lg = J.leaf(rad * 2, rad * 2, { shape: 'round', segs: 6, fold: 0, droop: 0 });
    lg.translate(0, -rad, 0); lg.rotateX(-PI / 2); lg.rotateY(r() * PI * 2);
    lg.translate(Math.cos(pa) * pd, 3 + r() * 1.5, Math.sin(pa) * pd);
    pads.push(K.part(lg, r() < .5 ? P.leaf : P.leafLight, { jitter: .12 }));
  }

  /* one drooping fern frond hanging off the edge */
  var fa = r() * PI * 2;
  var fr = J.frond(64, 8, 22, { arch: .6 });
  frond.push(K.part(fr, P.fern, { pos: [Math.cos(fa) * R * .8, 2, Math.sin(fa) * R * .8], rot: [0, -fa, -.9], jitter: .12 }));

  /* glowing lily flower on a stalk */
  var fxa = r() * PI * 2, fd = R * .35, fx = Math.cos(fxa) * fd, fz = Math.sin(fxa) * fd;
  roots.push(K.part(K.cyl(.9, .7, 14, 4), P.leaf, { pos: [fx, 7, fz], jitter: .1 }));
  for (var k = 0; k < 5; k++) {
    var pl = J.leaf(18, 9, { shape: 'oval', segs: 5, fold: .35, droop: .1 });
    pl.rotateX(-.6); pl.rotateY(k / 5 * PI * 2 + r() * .3); pl.translate(fx, 15, fz);
    glowLeaves.push(K.part(pl, P.glowMagenta, { jitter: .1 }));
  }
  glowParts.push(K.part(K.ico(4, 0), P.glowGold, { pos: [fx, 15, fz] }));

  /* bioluminescent spores drifting over the pads */
  for (var s = 0; s < 8; s++) {
    var sa = r() * PI * 2, sd = Math.sqrt(r()) * R * .7;
    glowParts.push(K.part(K.ico(1.8, 0), r() < .5 ? P.glowLime : P.glowTeal, { pos: [Math.cos(sa) * sd, 6 + r() * 4, Math.sin(sa) * sd] }));
  }

  g.add(J.leafMesh(pads.concat(frond), r));
  g.add(K.mesh(body.concat(moss, roots), r));
  g.add(J.leafMesh(glowLeaves, r, true));
  g.add(K.mesh(glowParts, r, true));
  return g;
} });
})();
;(function(){
/* Floating mossy rock cluster: several moss-capped rock chunks, an underside with hanging roots,
   two small ferns, drooping lance leaves with glowing teal veins, and glowing crystals beneath. */
(window.JungleProps = window.JungleProps || []).push({ id: 'floating_rocks', cat: 'float', size: 60, build: function (T, r) {
  var K = SkyPropKit, J = JungleKit, P = J.PAL, g = new T.Group();
  var stone = [], moss = [], wood = [], foliage = [], veins = [], crystals = [];

  /* rock chunks: [centre, radius, squash] */
  var rocks = [
    { p: [0, 12, 0], R: 14, s: [1.25, .82, 1.1] },
    { p: [-13, 6, 5], R: 9, s: [1, .9, 1] },
    { p: [11, 8, -4], R: 8, s: [1, .85, 1.05] },
    { p: [3, 21, -6], R: 6, s: [1.1, .8, 1] }
  ];
  rocks.forEach(function (rk, i) {
    stone.push(K.part(K.rock(rk.R, r, .42), i % 2 ? P.stone : P.stoneDark, { pos: rk.p, scale: rk.s, jitter: .12 }));
    /* moss cap sitting on the top of each chunk */
    moss.push(K.part(K.ico(rk.R * .8, 1), i % 2 ? P.moss : P.fern, {
      pos: [rk.p[0] + (r() - .5) * 3, rk.p[1] + rk.R * .5 * rk.s[1], rk.p[2] + (r() - .5) * 3],
      scale: [1, .22, 1], jitter: .15
    }));
  });

  /* underside: inverted cone, apex pointing down */
  stone.push(K.part(K.cone(14, 18, 10), P.stoneDark, { pos: [0, -4, 0], rot: [Math.PI, 0, 0], jitter: .14 }));

  /* hanging roots, dark wood with slight bends */
  for (var i = 0; i < 5; i++) {
    var a = i / 5 * 6.2832 + r() * .5, rad = 7 + r() * 2;
    var sx = Math.cos(a) * rad, sz = Math.sin(a) * rad;
    var pts = [
      [sx, -2, sz],
      [sx * 1.15 + (r() - .5), -9, sz * 1.15 + .5],
      [sx * 1.3, -17, sz * 1.3 - .4],
      [sx * 1.2 + (r() - .5) * 2, -26 - r() * 3, sz * 1.2]
    ];
    var v = J.vine(pts, .45 + r() * .25, { segs: 10, radial: 4 });
    wood.push(K.part(v.stem, P.root, { jitter: .12 }));
  }

  /* two small ferns growing off the chunk sides */
  var f1 = J.frond(30, 7, 12.6, { arch: .9, width: 4.8, droop: .7 });
  foliage.push(K.part(f1, P.fern, { pos: [9, 3, 7], rot: [0, .6, -1.1], jitter: .14 }));
  var f2 = J.frond(26, 7, 11, { arch: 1.0, width: 4.2, droop: .8 });
  foliage.push(K.part(f2, P.leaf, { pos: [-10, 4, -5], rot: [0, 2.4, 1.0], jitter: .14 }));

  /* drooping lance leaves, each with a glowing teal midrib strip */
  function leafPair(len, w, pos, rot, col) {
    var lf = J.leaf(len, w, { shape: 'lance', segs: 6, droop: 1.3, fold: .3, curl: .2 });
    foliage.push(K.part(lf, col, { pos: pos, rot: rot, jitter: .12 }));
    var vein = J.leaf(len * .9, w * .12, { shape: 'blade', segs: 4, droop: 1.3, fold: 0 });
    veins.push(K.part(vein, P.glowTeal, { pos: [pos[0], pos[1], pos[2] + .3], rot: rot }));
  }
  leafPair(12, 5, [-18, 9, 3], [0, 0, 1.3], P.leaf);
  leafPair(11, 4.5, [16, 9, -4], [0, 0, -1.3], P.leafLight);
  leafPair(10, 4, [8, -2, 10], [.5, .3, -2.0], P.leafTeal);

  /* glowing crystals hanging under the underside */
  var glowCols = [P.glowCyan, P.glowMagenta, P.glowLime, P.glowTeal, P.glowGold];
  for (i = 0; i < 5; i++) {
    var ca = i / 5 * 6.2832 + r() * .4;
    crystals.push(K.part(K.octa(1), glowCols[i], {
      pos: [Math.cos(ca) * 6, -9, Math.sin(ca) * 6],
      rot: [Math.PI + (r() - .5) * .3, 0, (r() - .5) * .3],
      scale: [.45, 1.6 + r() * .9, .45]
    }));
  }

  g.add(K.mesh(stone, r));
  g.add(K.mesh(moss, r));
  g.add(K.mesh(wood, r));
  g.add(J.leafMesh(foliage, r));
  g.add(J.leafMesh(veins, r, true));
  var cm = K.mesh(crystals, r, true);
  cm.userData.update = function (t) { cm.position.y = Math.sin(t * .9) * .35; };
  g.add(cm);
  return g;
} });
})();
;(function(){
(window.JungleProps = window.JungleProps || []).push({ id: 'flower_vines', cat: 'hang', size: 150, build: function (T, r) {
  var K = SkyPropKit, J = JungleKit, P = J.PAL, g = new T.Group();
  var N = 6, W = 110, stems = [], leaves = [], flowers = [], nectar = [], veins = [];
  var leafCols = [P.leafDeep, P.leaf, P.leafLight, P.leafTeal, P.fern];
  var flowerCols = [P.flowerOrange, P.flowerPink, P.flowerPink, P.flowerOrange];
  function pickCol() {
    var a = leafCols[Math.floor(r() * leafCols.length)], b = leafCols[Math.floor(r() * leafCols.length)], k = r();
    return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  }
  for (var i = 0; i < N; i++) {
    /* origin is the top: strands hang from y=0 down to about -H */
    var x = -W / 2 + W * (i / (N - 1)) + (r() - .5) * 12, z = (r() - .5) * 16;
    var H = 95 + r() * 50, sw = (7 + r() * 9) * (r() < .5 ? -1 : 1);
    var pts = [
      [x, 3, z],
      [x + sw * .5, -H * .3, z + (r() - .5) * 10],
      [x - sw * .35, -H * .65, z + (r() - .5) * 10],
      [x + sw * .25, -H, z + (r() - .5) * 6]
    ];
    var curve = new T.CatmullRomCurve3(pts.map(function (a) { return new T.Vector3(a[0], a[1], a[2]); }));
    var L = curve.getLength();
    /* woody stem with heart leaves along it, plus a few trumpet flowers hanging off the strand */
    var v = J.vine(pts, 1.3 + r() * .5, { segs: 10, radial: 4, leafEvery: L / 4.5, leafLen: 16 + r() * 8, leafShape: 'heart', rnd: r });
    stems.push(K.part(v.stem, [.06, .15, .09], { jitter: .1 }));
    for (var j = 0; j < v.leaves.length; j++) leaves.push(K.part(v.leaves[j], pickCol(), { jitter: .12 }));
    /* trumpet flowers at 2 points along the strand, mouth pointing outward and down */
    for (var f = 0; f < 2; f++) {
      var t = .35 + f * .3 + r() * .08, P0 = curve.getPointAt(t), side = (f === 0 ? 1 : -1) * (r() < .5 ? 1 : -1);
      var fc = flowerCols[Math.floor(r() * flowerCols.length)];
      var tube = K.cyl(.35, 1.9, 4.6, 6);
      /* tip the trumpet outward and down; mouth faces away from the strand */
      flowers.push(K.part(tube, fc, { pos: [P0.x + side * 1.6, P0.y - 1.2, P0.z + .6], rot: [0, 0, side * (Math.PI / 2 - .45)], jitter: .1 }));
      nectar.push(K.part(K.octa(.9 + r() * .3), r() < .5 ? P.glowGold : P.glowMagenta, { pos: [P0.x + side * 3.3, P0.y - 2.1, P0.z + .6], scale: [1, .6, 1] }));
    }
    /* glowing spore-tip at the lower end, with a vein strip laid over the lowest leaf */
    var tip = curve.getPointAt(1);
    nectar.push(K.part(K.octa(1.8 + r() * .5), r() < .5 ? P.glowCyan : P.glowLime, { pos: [tip.x, tip.y - 2.5, tip.z], scale: [.7, 1.6, .7] }));
    var vein = J.leaf(12, 1.1, { shape: 'blade', segs: 3, fold: .05, droop: .4 });
    vein.rotateY(r() * 6.28); vein.translate(tip.x, tip.y - 1, tip.z);
    veins.push(K.part(vein, P.glowTeal, { }));
  }
  g.add(K.mesh(stems, r));
  g.add(J.leafMesh(leaves, r));
  g.add(K.mesh(flowers, r));
  var nm = J.leafMesh(nectar.concat(veins), r, true);
  nm.userData.update = function (t) { nm.scale.setScalar(1 + .04 * Math.sin(t * 1.4)); };
  g.add(nm);
  return g;
} });
})();
;(function(){
(window.JungleProps = window.JungleProps || []).push({ id: 'giant_kapok', cat: 'tree', size: 34, build: function (T, r) {
  var K = SkyPropKit, J = JungleKit, P = J.PAL, g = new T.Group();
  var H = 30, leafParts = [], woodParts = [], glowParts = [];
  var cols = [P.leafDeep, P.leaf, P.leafLight, P.leafTeal, P.fern, P.moss];
  function pick() { return cols[Math.floor(r() * cols.length)]; }

  /* ---- tapered, slightly bent trunk: 4 stacked radial-7 segments ---- */
  var cx = 0, cz = 0, y = 0, segH = H * .205;
  for (var i = 0; i < 4; i++) {
    var bx = (r() - .5) * .14, bz = (r() - .5) * .14, rb = 1.9 - i * .16, rt = rb - .16;
    woodParts.push(K.part(K.cyl(rt, rb, segH, 7), P.bark, { pos: [cx, y + segH / 2, cz], rot: [bx, 0, bz], jitter: .1 }));
    cx += Math.sin(bz) * segH; cz += Math.sin(bx) * segH; y += segH;
  }
  var topX = cx, topY = y, topZ = cz;
  /* moss rings on the lower trunk */
  for (i = 0; i < 2; i++) woodParts.push(K.part(K.cyl(1.95, 1.95, .5, 7), P.moss, { pos: [0, 1.5 + i * 4.2, 0], jitter: .15 }));

  /* ---- buttress roots: flattened cones splaying out from the base ---- */
  for (i = 0; i < 8; i++) {
    var a = i / 8 * 6.2832 + r() * .3, rd = 5.2 + r() * .6, ry = Math.PI - a;
    woodParts.push(K.part(K.cone(1.6, 8, 6), P.root, { pos: [Math.cos(a) * rd, 1.6, Math.sin(a) * rd], rot: [0, ry, Math.PI / 2], scale: [1, 1, .45], jitter: .12 }));
  }

  /* ---- layered canopy: skirt, middle, crown of leaf blades (no boxes or spheres) ---- */
  function leafAt(x, yy, z, len, tilt, yaw) {
    var sh = ['lance', 'oval', 'heart'][Math.floor(r() * 3)];
    var lg = J.leaf(len, len * (sh === 'heart' ? .8 : .32), { shape: sh, segs: 4, fold: .25 + r() * .2, droop: .7 + r() * .6, curl: (r() - .5) * .5, holes: sh === 'heart' ? 2 : 0 });
    lg.rotateX(-tilt); lg.rotateY(yaw); lg.translate(x, yy, z);
    leafParts.push(K.part(lg, pick(), { jitter: .13 }));
    return { x: x, y: yy, z: z };
  }
  var cy = topY, lastPos = [];
  var layers = [
    { n: 12, rad: 4.5, dy: -3, len: 11, tilt: 1.2, tv: .3 },
    { n: 12, rad: 3.0, dy: -.5, len: 10, tilt: .8, tv: .4 },
    { n: 6, rad: 1.2, dy: 2.5, len: 7.5, tilt: .3, tv: .4 }
  ];
  layers.forEach(function (L, li) {
    for (var k = 0; k < L.n; k++) {
      var a2 = k / L.n * 6.2832 + r() * .35, rr = L.rad * (.8 + r() * .4);
      var p = leafAt(topX + Math.cos(a2) * rr, cy + L.dy + (r() - .5) * 1.2, topZ + Math.sin(a2) * rr, L.len * (.85 + r() * .3), L.tilt + (r() - .5) * L.tv, -(a2 + Math.PI / 2));
      if (li === 1 && k % 2 === 0) lastPos.push(p);
    }
  });

  /* glowing veins laid over some middle-layer leaves */
  for (i = 0; i < lastPos.length; i++) {
    var vp = lastPos[i], vg = J.leaf(7, .28, { shape: 'blade', segs: 2, fold: 0, droop: .4 });
    vg.rotateX(-.8); vg.rotateY(-Math.atan2(vp.z - topZ, vp.x - topX) - Math.PI / 2); vg.translate(vp.x, vp.y + .08, vp.z);
    glowParts.push(K.part(vg, i % 2 ? P.glowTeal : P.glowCyan));
  }
  /* glowing fruit hanging under the skirt */
  for (i = 0; i < 8; i++) {
    var fa = i / 8 * 6.2832 + r() * .4, fr = 10 + r() * 3;
    glowParts.push(K.part(K.ico(.4, 0), r() < .5 ? P.glowLime : P.glowGold, { pos: [topX + Math.cos(fa) * fr, cy - 5 - r() * 2, topZ + Math.sin(fa) * fr] }));
  }

  /* ---- hanging lianas: bent tubes from the canopy rim down to the ground ---- */
  for (i = 0; i < 5; i++) {
    var va = i / 5 * 6.2832 + r() * .5, vr = 7 + r() * 3.5, pts = [];
    for (var k2 = 0; k2 < 4; k2++) {
      var t = k2 / 3, ang = va + Math.sin(t * 3 + i) * .2, rad = vr * (1 + .12 * Math.sin(t * 5 + i));
      var yy = cy - 1 - t * (cy - 1.5);
      pts.push([topX + Math.cos(ang) * rad, yy, topZ + Math.sin(ang) * rad]);
    }
    var v = J.vine(pts, .13, { segs: 8, radial: 3, leafEvery: 6, leafLen: 1.6, leafShape: 'heart', rnd: r });
    woodParts.push(K.part(v.stem, P.root, { jitter: .08 }));
    v.leaves.forEach(function (lg) { leafParts.push(K.part(lg, pick(), { jitter: .12 })); });
    var end = pts[pts.length - 1];
    glowParts.push(K.part(K.ico(.18, 0), P.glowCyan, { pos: [end[0], end[1] - .2, end[2]] }));
  }

  g.add(K.mesh(woodParts, r));
  g.add(J.leafMesh(leafParts, r));
  g.add(J.leafMesh(glowParts, r, true));
  return g;
} });
})();
;(function(){
(window.JungleProps = window.JungleProps || []).push({ id: 'giant_mushrooms', cat: 'ground', size: 260, build: function (T, r) {
  var K = SkyPropKit, J = JungleKit, P = J.PAL, g = new T.Group();
  var stems = [], caps = [], gills = [], spots = [], moss = [], leaves = [], veins = [], rocks = [];
  var n = 4 + Math.floor(r() * 3); /* 4-6 mushrooms */

  /* ribbed cap: cylinder with radial ribs baked into vertex radius */
  function ribbedCap(R, H) {
    var geo = K.cyl(R * .62, R, H, 12), Pos = geo.attributes.position;
    for (var v = 0; v < Pos.count; v++) {
      var x = Pos.getX(v), z = Pos.getZ(v), a = Math.atan2(z, x), k = 1 + .1 * Math.sin(a * 6);
      Pos.setX(v, x * k); Pos.setZ(v, z * k);
    }
    geo.computeVertexNormals();
    return geo;
  }

  for (var i = 0; i < n; i++) {
    var a = (i / n) * 6.283 + r() * .6, d = 18 + r() * 55, bx = Math.cos(a) * d, bz = Math.sin(a) * d;
    var h = 120 + r() * 110, capR = 34 + r() * 26, capH = 16 + r() * 8;
    var lean = (r() - .5) * .22, segN = 2, segH = h / segN, theta = 0, cx = bx, cy = 0;
    var stemCol = r() < .5 ? P.barkWet : P.stoneDark;

    /* bent stem: stacked tapered segments, each tilted a bit more */
    for (var s = 0; s < segN; s++) {
      theta += lean * (s + 1) * .5;
      var rt = 8 - s * 2.4, rb = 9 - s * 2.4, dx = -Math.sin(theta), dy = Math.cos(theta);
      var mx = cx + dx * segH * .5, my = cy + dy * segH * .5;
      stems.push(K.part(K.cyl(rt, rb, segH * 1.02, 8), stemCol, { pos: [mx, my, bz], rot: [0, 0, theta], jitter: .1 }));
      cx += dx * segH; cy += dy * segH;
    }

    /* glowing gills under the cap (thin disc) and the ribbed cap itself */
    gills.push(K.part(K.cyl(capR * .66, capR * .5, 2.5, 12), P.glowCyan, { pos: [cx, cy - capH * .35, bz], rot: [0, 0, theta] }));
    caps.push(K.part(ribbedCap(capR, capH), r() < .5 ? P.violet : P.flowerViolet, { pos: [cx, cy + capH * .5, bz], rot: [0, 0, theta], jitter: .14 }));
    /* bioluminescent spore spots on the cap top */
    for (var q = 0; q < 2; q++) {
      var sa = r() * 6.283, sr = capR * (.25 + r() * .3);
      spots.push(K.part(K.ico(2.2 + r() * 1.4, 0), r() < .5 ? P.glowTeal : P.glowMagenta, { pos: [cx + Math.cos(sa) * sr, cy + capH + 1.2, bz + Math.sin(sa) * sr] }));
    }

    /* moss clumps and blades hugging the base */
    for (var m = 0; m < 4; m++) {
      var ma = m / 4 * 6.283 + r() * .8, mlen = 30 + r() * 30;
      var lg = J.leaf(mlen, 14 + r() * 6, { shape: 'blade', segs: 3, fold: .3, droop: .9 + r() * .4 });
      moss.push(K.part(lg, r() < .5 ? P.moss : P.fern, { pos: [bx + Math.cos(ma) * 9, 0, bz + Math.sin(ma) * 9], rot: [(r() - .5) * .3, ma, .25], jitter: .12 }));
    }
    if (i < 2) rocks.push(K.part(K.rock(14, r, .4), P.stone, { pos: [bx, 0, bz], scale: [1.2, .45, 1.2], jitter: .1 }));
  }

  /* a few broad lance leaves lying at the base of the group, with glowing midrib veins */
  for (var L = 0; L < 4; L++) {
    var la = L / 4 * 6.283 + r() * .5, ll = 80 + r() * 40;
    var lf = J.leaf(ll, ll * .32, { shape: 'lance', segs: 5, fold: .3, droop: 1 + r() * .4, curl: .15 });
    lf.rotateY(la); lf.translate(Math.cos(la) * 10, 4, Math.sin(la) * 10);
    leaves.push(K.part(lf, r() < .5 ? P.leaf : P.leafLight, { jitter: .12 }));
    var vn = J.leaf(ll * .92, 3, { shape: 'blade', segs: 4, fold: 0, droop: 1 + r() * .4 });
    vn.rotateY(la); vn.translate(Math.cos(la) * 10, 4.5, Math.sin(la) * 10);
    veins.push(K.part(vn, P.glowTeal, {}));
  }

  g.add(K.mesh(stems, r));
  g.add(K.mesh(rocks, r));
  g.add(J.leafMesh(moss, r));
  g.add(J.leafMesh(leaves, r));
  g.add(K.mesh(caps, r));
  g.add(K.mesh(gills, r, true));
  g.add(K.mesh(spots, r, true));
  g.add(J.leafMesh(veins, r, true));
  return g;
} });
})();
;(function(){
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
})();
;(function(){
(window.JungleProps = window.JungleProps || []).push({ id: 'glow_butterflies', cat: 'float', size: 14, build: function (T, r) {
  var K = SkyPropKit, J = JungleKit, P = J.PAL, g = new T.Group(), bf = [];
  var N = 6, TWO_PI = 6.2831853;

  /* one wing side (s = +1 left / -1 right). Blades start at the body (origin) and grow outward along the wing.
     Returns { lit: [parts], glow: [parts], pivot: Group } worth of geometry for that side. */
  function wingSide(s, litUp, litLo, glowCol, L, W) {
    var thU = s > 0 ? -Math.PI / 2 + .35 : Math.PI / 2 - .35;  /* upper wing: swept up and out */
    var thL = s > 0 ? -Math.PI / 2 - .5 : Math.PI / 2 + .5;    /* lower wing: swept down and out */
    var dU = [-Math.sin(thU), Math.cos(thU)], dL = [-Math.sin(thL), Math.cos(thL)];
    var L2 = L * .72, W2 = W * .82;
    var lit = [], glow = [];
    /* dark, patterned base wings (lit) */
    lit.push(K.part(J.leaf(L, W, { shape: 'oval', segs: 4, fold: .18, droop: .12 }), litUp, { rot: [0, 0, thU], jitter: .14 }));
    lit.push(K.part(J.leaf(L2, W2, { shape: 'oval', segs: 4, fold: .18, droop: .12 }), litLo, { rot: [0, 0, thL], jitter: .14 }));
    /* glowing band across the outer upper wing */
    glow.push(K.part(J.leaf(L * .5, W * .42, { shape: 'oval', segs: 4, fold: .08, droop: .08 }), glowCol,
      { rot: [0, 0, thU], pos: [dU[0] * L * .4, dU[1] * L * .4, .12] }));
    /* eyespot on the upper wing: flattened glowing bead */
    glow.push(K.part(K.ico(.2, 0), glowCol, { pos: [dU[0] * L * .55, dU[1] * L * .55, .14], scale: [1, 1, .3] }));
    /* thin glowing vein along the lower wing */
    glow.push(K.part(J.leaf(L2 * .85, .06, { shape: 'blade', segs: 3, fold: 0, droop: .05 }), P.glowLime,
      { rot: [0, 0, thL], pos: [0, 0, .1] }));
    return { lit: lit, glow: glow };
  }

  for (var i = 0; i < N; i++) {
    var a = i / N * TWO_PI + r() * .5, rad = 4 + r() * 5, y0 = 6 + r() * 6;
    var warm = r() < .5;
    var litUp = warm ? [.22, .06, .28] : [.04, .22, .26];
    var litLo = warm ? [.12, .04, .2] : [.03, .14, .22];
    var glowCol = warm ? P.glowMagenta : P.glowCyan;
    var L = 2.8 + r() * .6, W = 2.0 + r() * .4;

    /* two pivots (left/right) so each wing flaps around the body */
    var sideL = wingSide(1, litUp, litLo, glowCol, L, W);
    var sideR = wingSide(-1, litUp, litLo, glowCol, L, W);

    var pl = new T.Group(), pr = new T.Group();
    pl.add(J.leafMesh(sideL.lit, r));
    pl.add(J.leafMesh(sideL.glow, r, true));
    pr.add(J.leafMesh(sideR.lit, r));
    pr.add(J.leafMesh(sideR.glow, r, true));

    /* body, head, antennae with glowing tips */
    var bodyCol = [.12, .05, .14];
    var bodyParts = [
      K.part(K.cyl(.22, .14, 3, 5), bodyCol, { jitter: .1 }),
      K.part(K.sphere(.26, 6, 4), bodyCol, { pos: [0, 1.7, 0], jitter: .1 }),
      K.part(K.cyl(.035, .02, 1.1, 4), bodyCol, { pos: [.28, 2.1, 0], rot: [0, 0, -.35] }),
      K.part(K.cyl(.035, .02, 1.1, 4), bodyCol, { pos: [-.28, 2.1, 0], rot: [0, 0, .35] })
    ];
    var tipParts = [
      K.part(K.sphere(.09, 4, 3), glowCol, { pos: [.47, 2.63, 0] }),
      K.part(K.sphere(.09, 4, 3), glowCol, { pos: [-.47, 2.63, 0] })
    ];

    var bg = new T.Group();
    bg.add(pl); bg.add(pr);
    bg.add(K.mesh(bodyParts, r));
    bg.add(K.mesh(tipParts, r, true));
    bg.position.set(Math.cos(a) * rad, y0, Math.sin(a) * rad);
    bg.rotation.y = -a + (r() - .5) * .6;
    bg.scale.setScalar(.85 + r() * .3);
    g.add(bg);

    bf.push({ bg: bg, pl: pl, pr: pr, y0: y0, sp: 7 + r() * 3, ph: r() * TWO_PI, bob: .3 + r() * .3 });
  }

  /* allocation-free flap + hover: wings swing in-plane around the body, opposite sides mirrored */
  g.userData.update = function (t) {
    for (var k = 0; k < bf.length; k++) {
      var b = bf[k], f = Math.sin(t * b.sp + b.ph);
      b.pl.rotation.z = f * .55;
      b.pr.rotation.z = -f * .55;
      b.bg.position.y = b.y0 + Math.sin(t * .9 + b.ph) * b.bob;
    }
  };
  return g;
} });
})();
;(function(){
(window.JungleProps = window.JungleProps || []).push({ id: 'glow_lanterns', cat: 'hang', size: 320, build: function (T, r) {
  var K = SkyPropKit, J = JungleKit, P = J.PAL, g = new T.Group();
  var leaves = [], stems = [], topLeaves = [], glowLeaves = [], pods = [], seedPods = [];
  var N = 4;
  for (var i = 0; i < N; i++) {
    var a = i / N * 6.28 + r() * .5, R = 14 + r() * 18, x0 = Math.cos(a) * R, z0 = Math.sin(a) * R, L = 250 + r() * 60;
    var pts = [
      [x0 * .2, 0, z0 * .2],
      [x0 * .8, -L * .3, z0 * .8],
      [x0 * 1.1 + (r() - .5) * 12, -L * .65, z0 * 1.1],
      [x0 * 1.3, -L, z0 * 1.3]
    ];
    var v = J.vine(pts, 1.1 + r() * .4, { segs: 14, radial: 5, leafEvery: 42, leafLen: 34, leafShape: 'lance', rnd: r });
    stems.push(K.part(v.stem, P.fern, { jitter: .1 }));
    for (var k = 0; k < v.leaves.length; k++) {
      leaves.push(K.part(v.leaves[k], r() < .5 ? P.leaf : P.leafTeal, { jitter: .12 }));
    }
    /* layered cluster of broad blades at the top of each stem */
    var tl = J.leaf(60 + r() * 30, 30 + r() * 8, { shape: 'lance', segs: 6, droop: .8, fold: .3 });
    tl.rotateX(-1.2 - r() * .4); tl.rotateY(a); tl.translate(0, 4, 0);
    topLeaves.push(K.part(tl, r() < .5 ? P.leafLight : P.leaf, { jitter: .1 }));
    /* thin glowing vein strip laid along the top leaf midrib */
    var gl = J.leaf(40, 3, { shape: 'blade', segs: 3, droop: .5 });
    gl.rotateX(-1.2); gl.rotateY(a); gl.translate(0, 4, 0);
    glowLeaves.push(K.part(gl, P.glowTeal, {}));
    /* bioluminescent seed pods: small one mid-stem, big one at the tip */
    seedPods.push(K.part(K.ico(6, 0), i % 2 ? P.glowMagenta : P.glowCyan, { pos: pts[1], scale: [.9, 1.4, .9] }));
    pods.push(K.part(K.ico(7, 1), i % 2 ? P.glowCyan : P.glowMagenta, { pos: [pts[3][0], pts[3][1] - 6, pts[3][2]], scale: [.8, 1.6, .8] }));
  }
  g.add(J.leafMesh(leaves, r));
  g.add(J.leafMesh(topLeaves, r));
  g.add(K.mesh(stems, r));
  g.add(J.leafMesh(glowLeaves, r, true));
  var podMesh = K.mesh(pods.concat(seedPods), r, true);
  podMesh.userData.update = function (t) { this.rotation.z = Math.sin(t * .7) * .03; };
  g.add(podMesh);
  return g;
} });
})();
;(function(){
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
})();
;(function(){
/* Spanish-moss style hanging strands from a short branch. Origin at branch top, hangs down -Y. */
(window.JungleProps = window.JungleProps || []).push({ id: 'hanging_moss', cat: 'hang', size: 260, build: function (T, r) {
  var K = SkyPropKit, J = JungleKit, P = J.PAL, g = new T.Group();
  function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function sc(c, s) { return [c[0] * s, c[1] * s, c[2] * s]; }
  /* place a leaf-frame geometry at (x,y,z) pointing along direction (dx,dy) */
  function aim(geo, x, y, z, dx, dy) { geo.rotateZ(Math.atan2(-dx, dy)); geo.translate(x, y, z); return geo; }

  var wood = [], strands = [], foliage = [], glow = [];

  /* short branch running along X, slightly tilted, with a knot and a stub */
  var bark = mix(P.bark, P.barkWet, .45);
  wood.push(K.part(K.cyl(5, 9, 150, 7), bark, { pos: [-20, -6, 0], rot: [0, 0, Math.PI / 2 + .08], jitter: .12 }));
  wood.push(K.part(K.cyl(3, 5, 60, 6), bark, { pos: [72, -14, 4], rot: [0.3, 0, Math.PI / 2 + .55], jitter: .12 }));
  wood.push(K.part(K.rock(7, r, .3), mix(P.root, P.stoneDark, .3), { pos: [-40, -7, 4], jitter: .1 }));

  /* branch leaves, drooping outward on both sides */
  for (var k = 0; k < 4; k++) {
    var lx = -70 + k * 40 + r() * 10, side = k % 2 ? 1 : -1;
    var lcol = mix(P.leaf, P.leafLight, r());
    var lg = J.leaf(42 + r() * 18, 16 + r() * 4, { shape: 'lance', segs: 5, droop: .8, fold: .3 });
    var lz = (r() - .5) * 6;
    foliage.push(K.part(aim(lg, lx, -8, lz, side * .6, -.8), lcol, { jitter: .12 }));
    /* glowing midrib vein laid on the leaf */
    var vein = J.leaf(40 + r() * 16, 1.6, { shape: 'lance', segs: 5, droop: .8, fold: 0 });
    glow.push(K.part(aim(vein, lx, -8, lz + .8, side * .6, -.8), sc(P.glowTeal, .55)));
  }

  /* hanging strands: thin tubes falling from the branch underside */
  var N = 14;
  for (var i = 0; i < N; i++) {
    var t = i / (N - 1);
    var x = -90 + t * 150 + (r() - .5) * 14, z = (r() - .5) * 16;
    var L = 150 + r() * 130, sway = (r() - .5) * 60;
    var pts = [
      [x, -10, z],
      [x + sway * .3, -L * .3, z + (r() - .5) * 10],
      [x + sway * .7, -L * .62, z + (r() - .5) * 14],
      [x + sway, -L * .85, z + (r() - .5) * 10],
      [x + sway * 1.1 + (r() - .5) * 10, -L, z + (r() - .5) * 6]
    ];
    var v = J.vine(pts, .7 + r() * .5, { segs: 10, radial: 4, rnd: r });
    var c = mix(mix(P.fern, P.moss, r() * .8), P.leafTeal, r() * .25);
    strands.push(K.part(v.stem, c, { jitter: .15 }));

    /* sparse moss tufts (short drooping blades) on every other strand */
    if (i % 2 === 0) {
      var tp = pts[2], tdx = (r() - .5) * .8;
      var tuft = J.leaf(22 + r() * 16, 6 + r() * 3, { shape: 'blade', segs: 3, droop: .9, fold: .2 });
      foliage.push(K.part(aim(tuft, tp[0], tp[1], tp[2], tdx, -1), mix(P.moss, P.leafLight, r() * .6), { jitter: .15 }));
    }
    /* faint teal spore tip at the end of some strands */
    if (i % 3 === 0) {
      glow.push(K.part(K.ico(2.2 + r() * 1.2, 0), sc(P.glowTeal, .5), { pos: [x + sway, -L, z] }));
    }
    /* faint lower glow threads on a few strands */
    if (i % 4 === 1) {
      var gl = J.vine(pts.slice(2), .35, { segs: 6, radial: 3 });
      glow.push(K.part(gl.stem, sc(P.glowCyan, .35)));
    }
  }

  g.add(K.mesh(wood, r));
  g.add(J.leafMesh(strands, r));
  g.add(J.leafMesh(foliage, r));
  g.add(J.leafMesh(glow, r, true));
  return g;
} });
})();
;(function(){
/* Hanging orchid branch: a bent bark limb with drooping orchid sprays (strap leaves), violet flowers with glowing centres,
   aerial roots and a few cyan bioluminescent tips. Origin at the top of the limb, everything hangs down -Y. */
(window.JungleProps = window.JungleProps || []).push({ id: 'hanging_orchids', cat: 'hang', size: 95, build: function (T, r) {
  var K = SkyPropKit, J = JungleKit, P = J.PAL, g = new T.Group();
  var woodParts = [], leafParts = [], flowerParts = [], glowParts = [], glowLeafParts = [];

  function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function leafColor() {
    var t = r();
    if (t < .3) return mix(P.leafDeep, P.leaf, r());
    if (t < .7) return mix(P.leaf, P.leafLight, r());
    return mix(P.leafTeal, P.leaf, r());
  }

  /* main limb: gently drooping, slightly zig-zagged so it reads as a real branch */
  var bp = [[-74, -4, 6], [-46, -10, -4], [-18, -6, 5], [10, -12, -3], [38, -8, 6], [66, -14, -2]];
  var limb = J.vine(bp, 4.4, { segs: 20, radial: 6 });
  woodParts.push(K.part(limb.stem, P.bark, { jitter: .1 }));

  /* aerial roots dangling from the limb, thin and slightly wavy */
  var rootAt = [1, 3, 5];
  for (var k = 0; k < rootAt.length; k++) {
    var rp = bp[rootAt[k]], dx = (r() - .5) * 4, dz = (r() - .5) * 4, RL = 34 + r() * 14;
    var rpts = [[rp[0], rp[1] - 2, rp[2]], [rp[0] + dx, rp[1] - RL * .4, rp[2] + dz], [rp[0] + dx * 1.5, rp[1] - RL, rp[2] + dz * 1.4]];
    var ro = J.vine(rpts, .8, { segs: 8, radial: 4 });
    woodParts.push(K.part(ro.stem, r() < .5 ? P.root : P.barkWet, { jitter: .12 }));
  }

  /* orchid sprays hanging from four points along the limb */
  var sprayAt = [1, 2, 3, 4];
  for (var s = 0; s < sprayAt.length; s++) {
    var a = bp[sprayAt[s]], dz2 = (r() - .5) * 10, dx2 = (r() - .5) * 8, L = 50 + r() * 26;
    var pts = [
      [a[0], a[1], a[2]],
      [a[0] + dx2 * .5, a[1] - L * .3, a[2] + dz2 * .4],
      [a[0] + dx2, a[1] - L * .66, a[2] + dz2 * .9],
      [a[0] + dx2 * 1.3, a[1] - L, a[2] + dz2 * 1.4]
    ];
    var spray = J.vine(pts, 1.0, { segs: 8, radial: 4, leafEvery: 12, leafLen: 14 + r() * 4, leafShape: 'lance', rnd: r });
    woodParts.push(K.part(spray.stem, P.barkWet, { jitter: .08 }));
    for (var li = 0; li < spray.leaves.length; li++) {
      leafParts.push(K.part(spray.leaves[li], leafColor(), { jitter: .12 }));
    }

    /* violet orchid flowers at the tip and mid-spray, each with a glowing centre */
    var fl = [pts[2], pts[3]];
    for (var f = 0; f < fl.length; f++) {
      var fx = fl[f][0] + (r() - .5) * 3, fy = fl[f][1] - 3, fz = fl[f][2] + 1.5, sc = .85 + r() * .3;
      for (var p = 0; p < 3; p++) {
        var petal = J.leaf(7 * sc, 6.2 * sc, { shape: 'round', segs: 3, fold: .35, droop: .1 });
        petal.rotateX(-.45); petal.rotateZ(p * 2.094 + r() * .3); petal.rotateY(r() * .4);
        petal.translate(fx, fy, fz);
        flowerParts.push(K.part(petal, mix(P.flowerViolet, P.flowerPink, r() * .35), { jitter: .1 }));
      }
      glowParts.push(K.part(K.ico(1.7 * sc, 0), P.glowMagenta, { pos: [fx, fy, fz + 1] }));
    }

    /* cyan bioluminescent tip at the very end of the spray */
    glowParts.push(K.part(K.ico(1.2, 0), r() < .5 ? P.glowCyan : P.glowTeal, { pos: [pts[3][0], pts[3][1] - 2, pts[3][2]] }));

    /* one glowing vein strip along the spray's lowest leaf */
    if (spray.leaves.length) {
      var vein = J.leaf(L * .4, 1.1, { shape: 'blade', segs: 3, fold: 0, droop: .3 });
      vein.translate(pts[2][0], pts[2][1] - 4, pts[2][2] + 1.2);
      glowLeafParts.push(K.part(vein, P.glowLime, {}));
    }
  }

  g.add(K.mesh(woodParts, r));
  g.add(J.leafMesh(leafParts, r));
  g.add(J.leafMesh(flowerParts, r));
  g.add(K.mesh(glowParts, r, true));
  g.add(J.leafMesh(glowLeafParts, r, true));
  return g;
} });
})();
;(function(){
(window.JungleProps = window.JungleProps || []).push({ id: 'jelly_plant', cat: 'float', size: 12, build: function (T, r) {
  var K = SkyPropKit, J = JungleKit, P = J.PAL, g = new T.Group();
  var leafParts = [], glowParts = [];
  var BY = 6.5, BR = 3.2, N = 7;
  /* translucent bell: upper hemisphere, dimmed glow so it reads as membrane */
  var bellCol = [P.glowCyan[0] * .5, P.glowCyan[1] * .5, P.glowCyan[2] * .5];
  glowParts.push(K.part(new T.SphereGeometry(BR, 12, 6, 0, Math.PI * 2, 0, Math.PI * .5), bellCol, { pos: [0, BY, 0], scale: [1, .8, 1] }));
  /* bioluminescent rim ring and inner core */
  glowParts.push(K.part(K.torus(BR, .13, 4, 18), P.glowTeal, { pos: [0, BY, 0], rot: [Math.PI / 2, 0, 0], jitter: .1 }));
  glowParts.push(K.part(K.ico(.8, 0), P.glowMagenta, { pos: [0, BY + .6, 0], jitter: .1 }));
  /* drooping leaf tendrils around the rim */
  for (var i = 0; i < N; i++) {
    var a = i / N * Math.PI * 2 + (r() - .5) * .3, ca = Math.cos(a), sa = Math.sin(a), rr = BR * (.92 + r() * .1);
    var tipY = .3 + r() * .6;
    var pts = [
      [ca * rr, BY - .1, sa * rr],
      [ca * (rr + .5), BY - 1.8, sa * (rr + .5)],
      [ca * (rr + .9) + sa * .3, BY - 3.8, sa * (rr + .9) - ca * .3],
      [ca * (rr + .6), BY - 4.6, sa * (rr + .6)],
      [ca * (rr + 1.3), tipY, sa * (rr + 1.3)]
    ];
    var v = J.vine(pts, .09, { segs: 12, radial: 3, leafEvery: 1.6, leafLen: 1.5, leafShape: 'oval', rnd: r });
    leafParts.push(K.part(v.stem, P.leafDeep, { jitter: .1 }));
    v.leaves.forEach(function (lg, k) { leafParts.push(K.part(lg, k % 2 ? P.leafLight : P.leafTeal, { jitter: .14 })); });
    /* glowing spore tip at each tendril end */
    glowParts.push(K.part(K.ico(.16, 0), (i % 3 === 0) ? P.glowLime : P.glowCyan, { pos: [ca * (rr + 1.3), tipY, sa * (rr + 1.3)] }));
  }
  /* frilled bell-rim fronds: short broad leaves hanging off the rim, offset between tendrils */
  for (var f = 0; f < 8; f++) {
    var fa = (f + .5) / 8 * Math.PI * 2 + (r() - .5) * .2, fl = 1.4 + r() * .6;
    var fr = J.leaf(fl, fl * .9, { shape: 'heart', segs: 5, droop: 1.1, fold: .35, curl: .2 });
    fr.rotateX(-.9 - r() * .3); fr.rotateY(fa); fr.translate(Math.cos(fa) * (BR - .2), BY - .2, Math.sin(fa) * (BR - .2));
    leafParts.push(K.part(fr, (f % 2) ? P.leafTeal : P.fern, { jitter: .12 }));
  }
  g.add(J.leafMesh(leafParts, r));
  /* slow pulse of the glowing bell: allocation-free, scales about the axis */
  var glow = K.mesh(glowParts, r, true);
  glow.userData.update = function (t) {
    var s = 1 + .04 * Math.sin(t * 1.7);
    glow.scale.set(s, 1 + .03 * Math.sin(t * 1.7 + .6), s);
  };
  g.add(glow);
  return g;
} });
})();
;(function(){
/* Liana loops: thick woody lianas looping and coiling down from a high anchor, sparse leaves, moss, glowing accents.
   cat 'hang' => origin at the top, the prop hangs down -Y. Uses only r() for randomness. */
(window.JungleProps = window.JungleProps || []).push({ id: 'liana_loops', cat: 'hang', size: 240, build: function (T, r) {
  var K = SkyPropKit, J = JungleKit, P = J.PAL, g = new T.Group();
  /* three strands: two long looping lianas and one shorter coil. q = phase, loops come from the trochoid
     x = dx*q - loop*sin(q), y = -c*q + loop*(cos(q)-1), so loop > dx and loop > c*... gives real loops in the vertical plane */
  var strands = [
    { x: -22, z: 0, c: 5.2, loop: 6.5, dx: 1.1, turns: 6, N: 56, rad: 2.4, ph: 0.0, col: P.bark },
    { x: 10, z: 12, c: 5.0, loop: 6.0, dx: -0.9, turns: 6, N: 56, rad: 1.9, ph: 1.7, col: P.barkWet },
    { x: 28, z: -8, c: 5.6, loop: 6.8, dx: 0.8, turns: 3.4, N: 40, rad: 2.1, ph: 3.1, col: P.root }
  ];
  var stemParts = [], knotParts = [], mossParts = [], leafParts = [], veinParts = [], podParts = [], spec = [];
  var mix = function (a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; };
  var strandPts = [];

  strands.forEach(function (s, si) {
    var th = s.turns * 2 * Math.PI, pts = [];
    for (var i = 0; i <= s.N; i++) {
      var t = i / s.N, q = th * t;
      pts.push([
        s.x + s.dx * q - s.loop * Math.sin(q + s.ph) + s.loop * Math.sin(s.ph),
        -s.c * q + s.loop * (Math.cos(q + s.ph) - Math.cos(s.ph)),
        s.z + 3 * Math.sin(0.7 * q + s.ph)
      ]);
    }
    strandPts.push(pts);
    /* stem: smooth tube through the points, lightly coloured per strand */
    var st = J.vine(pts, s.rad, { segs: s.N, radial: 4 });
    stemParts.push(K.part(st.stem, s.col, { jitter: .1 }));
    /* woody knot where the liana wraps the anchor branch */
    knotParts.push(K.part(K.cyl(s.rad * 1.5, s.rad * 1.8, s.rad * 3, 5), P.bark, { pos: [s.x, -s.rad * 1.2, s.z], jitter: .1 }));
    /* leaf placement: sparse, spaced along the loops, each one remembers its random orientation */
    var start = si === 2 ? 4 : 5, step = 9;
    for (var k = start; k < s.N - 2; k += step) {
      var p = pts[k], mixT = r(), gl = (spec.length % 4 === 0);
      spec.push({
        p: p, len: 16 + r() * 8, rz: Math.PI * (.55 + r() * .2), ry: r() * Math.PI * 2,
        c: mixT < .5 ? mix(P.leafDeep, P.leaf, mixT * 2) : mix(P.leaf, P.leafTeal, (mixT - .5) * 2),
        vein: gl ? (r() < .5 ? P.glowTeal : P.glowCyan) : null
      });
    }
    /* moss pads on the wood */
    [Math.floor(s.N * .25), Math.floor(s.N * .6)].forEach(function (mi) {
      var mp = pts[mi], mr = s.rad * (1.3 + r() * .5);
      mossParts.push(K.part(K.ico(mr, 0), r() < .5 ? P.moss : P.fern, { pos: [mp[0], mp[1], mp[2]], scale: [1, .45, 1], jitter: .15 }));
    });
  });

  /* build leaves and glowing veins from the same transforms */
  spec.forEach(function (sp) {
    var lf = J.leaf(sp.len, sp.len * .38, { shape: 'lance', segs: 5, fold: .3, droop: .9, curl: .2 });
    lf.rotateZ(sp.rz); lf.rotateY(sp.ry); lf.translate(sp.p[0], sp.p[1], sp.p[2]);
    leafParts.push(K.part(lf, sp.c, { jitter: .12 }));
    if (sp.vein) {
      var vn = J.leaf(sp.len * .9, sp.len * .05, { shape: 'blade', segs: 4, droop: .9, fold: 0 });
      vn.rotateZ(sp.rz); vn.rotateY(sp.ry); vn.translate(sp.p[0], sp.p[1], sp.p[2]);
      veinParts.push(K.part(vn, sp.vein, { jitter: .05 }));
    }
  });

  /* glowing spore pods hanging from a few loop crests */
  var podCols = [P.glowMagenta, P.glowLime, P.glowTeal];
  [[0, 14], [0, 40], [1, 20], [1, 44], [2, 18], [2, 30]].forEach(function (pi, n) {
    var pp = strandPts[pi[0]][pi[1]];
    podParts.push(K.part(K.ico(1.1, 0), podCols[n % 3], { pos: [pp[0], pp[1] - 1.5, pp[2]], scale: [.8, 1.25, .8] }));
  });

  g.add(J.leafMesh(leafParts, r));
  g.add(K.mesh(stemParts, r));
  g.add(K.mesh(knotParts, r));
  g.add(K.mesh(mossParts, r));
  g.add(J.leafMesh(veinParts, r, true));
  g.add(K.mesh(podParts, r, true));
  return g;
} });
})();
;(function(){
(window.JungleProps = window.JungleProps || []).push({ id: 'lotus_pond', cat: 'ground', size: 130, build: function (T, r) {
  var K = SkyPropKit, J = JungleKit, P = J.PAL, g = new T.Group();
  var R = 70, i, k, a, d, len, geo, h, sx, sz, sc, n, idx, outer, plen, pw, tilt, yaw, pg;
  var water = [], shelf = [], glowRing = [], stones = [], pads = [], stems = [], petals = [], centres = [], reeds = [], heads = [], spores = [];

  /* dark pond body + lighter shelf + bioluminescent rim */
  water.push(K.part(K.cyl(R, R, 2, 16), [.03, .09, .1], { pos: [0, -1, 0], jitter: .06 }));
  shelf.push(K.part(K.cyl(R * .8, R * .8, .6, 14), [.05, .18, .17], { pos: [0, .3, 0], jitter: .1 }));
  g.add(K.mesh(water.concat(shelf), r));
  glowRing.push(K.part(K.torus(R * .97, 1.0, 3, 24), P.glowCyan, { pos: [0, 1, 0], rot: [Math.PI / 2, 0, 0] }));
  g.add(K.mesh(glowRing, r, true));

  /* mossy rim stones */
  for (i = 0; i < 3; i++) {
    a = i / 3 * 6.283 + r() * .6;
    stones.push(K.part(K.rock(6 + r() * 4, r, .45), r() < .5 ? P.moss : P.stone, { pos: [Math.cos(a) * R * .96, 1.5, Math.sin(a) * R * .96], rot: [0, r() * 6.28, 0], scale: [1, .6 + r() * .3, 1], jitter: .12 }));
  }
  g.add(K.mesh(stones, r));

  /* round lily pads lying flat on the water (leaf blade rotated into the XZ plane) */
  for (i = 0; i < 6; i++) {
    a = r() * 6.283; d = Math.sqrt(r()) * R * .72; len = 20 + r() * 16;
    geo = J.leaf(len, len, { shape: 'round', segs: 8, fold: .12, droop: 0 });
    geo.translate(0, -len / 2, 0);
    pads.push(K.part(geo, r() < .6 ? P.leaf : (r() < .5 ? P.leafTeal : P.leafDeep), { pos: [Math.cos(a) * d, 1.2 + r() * .6, Math.sin(a) * d], rot: [-Math.PI / 2 + (r() - .5) * .3, 0, (r() - .5) * .3], jitter: .14 }));
  }
  g.add(J.leafMesh(pads, r));

  /* three lotus plants: stem, two petal rings (glowing), glowing seed centre */
  var spots = [[-22, 10, .9], [18, -16, 1], [4, 30, .8]];
  for (i = 0; i < 3; i++) {
    sx = spots[i][0]; sz = spots[i][1]; sc = spots[i][2]; h = (58 + r() * 22) * sc;
    stems.push(K.part(K.cyl(.9, 1.3, h, 5), P.leafLight, { pos: [sx, h / 2 + 1, sz], jitter: .1 }));
    for (k = 0; k < 9; k++) {
      outer = k < 5; n = outer ? 5 : 4; idx = outer ? k : k - 5;
      plen = (outer ? 34 : 24) * sc; pw = (outer ? 20 : 14) * sc;
      tilt = outer ? -.8 : -.28; yaw = idx / n * 6.283 + (outer ? 0 : .4) + r() * .2;
      pg = J.leaf(plen, pw, { shape: 'oval', segs: 4, fold: .35, droop: 0 });
      pg.rotateX(tilt); pg.rotateY(yaw);
      petals.push(K.part(pg, outer ? P.glowMagenta : P.glowGold, { pos: [sx, h + 1, sz], jitter: .1 }));
    }
    centres.push(K.part(K.ico(4, 0), P.glowLime, { pos: [sx, h + 3, sz] }));
  }
  g.add(K.mesh(stems, r));
  g.add(J.leafMesh(petals, r, true));
  g.add(K.mesh(centres, r, true));

  /* reeds and cattails around the rim */
  for (i = 0; i < 8; i++) {
    a = i / 8 * 6.283 + r() * .5; d = R * (.78 + r() * .18); len = 90 + r() * 45;
    geo = J.leaf(len, 5 + r() * 3, { shape: 'blade', segs: 5, fold: .2, droop: .35 + r() * .3 });
    geo.rotateX(-(.05 + r() * .12)); geo.rotateY(a);
    reeds.push(K.part(geo, r() < .5 ? P.fern : P.leafLight, { pos: [Math.cos(a) * d, .5, Math.sin(a) * d], jitter: .12 }));
    if (i % 3 === 0) heads.push(K.part(K.cyl(1.8, 1.8, 13, 6), P.root, { pos: [Math.cos(a) * d, .5 + len * .78, Math.sin(a) * d], jitter: .1 }));
  }
  g.add(J.leafMesh(reeds, r));
  g.add(K.mesh(heads, r));

  /* floating bioluminescent spores over the water */
  for (i = 0; i < 3; i++) {
    a = r() * 6.283; d = Math.sqrt(r()) * R * .55;
    spores.push(K.part(K.ico(2.2, 0), P.glowTeal, { pos: [Math.cos(a) * d, 20 + r() * 30, Math.sin(a) * d] }));
  }
  g.add(K.mesh(spores, r, true));

  return g;
} });
})();
;(function(){
(window.JungleProps = window.JungleProps || []).push({ id: 'mangrove', cat: 'tree', size: 14, build: function (T, r) {
  var K = SkyPropKit, J = JungleKit, P = J.PAL, g = new T.Group();
  var trunkParts = [], rootParts = [], tipParts = [], leafParts = [], veinParts = [], podParts = [];
  var LEAF_COLS = [P.leafDeep, P.leaf, P.leafLight, P.leafTeal];
  function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }

  /* twisted trunk: four offset, slightly leaning, tapering stacked segments */
  for (var j = 0; j < 4; j++) {
    var h = 2.2, cy = j * 2.0 + 1.1, rt = .4 - j * .06, rb = rt + .05;
    var bx = Math.sin(j * 1.3) * .2, bz = Math.cos(j * 1.1) * .16;
    trunkParts.push(K.part(K.cyl(rt, rb, h, 7), j < 2 ? P.bark : P.barkWet,
      { pos: [bx, cy, bz], rot: [(r() - .5) * .08, 0, (j % 2 ? 1 : -1) * .1], jitter: .12 }));
  }
  /* moss collar at the waterline */
  trunkParts.push(K.part(K.cyl(.44, .48, 1.0, 7), P.moss, { pos: [0, .5, 0], jitter: .16 }));

  /* arching stilt roots: six roots leaving the trunk, arching out and diving into the mud */
  var ROOTS = 6, tipPts = [];
  for (var i = 0; i < ROOTS; i++) {
    var a = i / ROOTS * 6.283 + (r() - .5) * .35, c = Math.cos(a), s = Math.sin(a), reach = 2.6 + r() * .8, rise = 1.6 + r() * .9;
    var pts = [
      [c * .3, .6, s * .3],
      [c * .9, rise * .8, s * .9],
      [c * reach * .55, rise, s * reach * .55],
      [c * reach * .85, rise * .45, s * reach * .85],
      [c * reach, .04, s * reach]
    ];
    var vine = J.vine(pts, .2, { segs: 8, radial: 4 });
    rootParts.push(K.part(vine.stem, P.root, { jitter: .12 }));
    tipPts.push([c * reach, .08, s * reach]);
  }
  /* glowing root tips: bioluminescent growth where roots meet the water */
  tipPts.forEach(function (p, k) {
    var col = k % 2 ? P.glowTeal : P.glowCyan;
    tipParts.push(K.part(K.ico(.17, 0), col, { pos: p }));
  });

  /* dense leathery oval crown: layered blades radiating from the top of the trunk */
  var CROWN = 26, base = [0, 8.6, 0];
  for (var n = 0; n < CROWN; n++) {
    var az = n / CROWN * 6.283 + r() * .45, L = 2.2 + r() * .9, W = L * (.42 + r() * .1);
    var pitch = -.2 + r() * .8, droop = .5 + r() * .6;
    var tilt = -(Math.PI / 2 - pitch), lift = base[1] + r() * .6, rad = r() * .35;
    var px = Math.sin(az) * rad, pz = Math.cos(az) * rad;
    var lg = J.leaf(L, W, { shape: 'oval', segs: 4, fold: .3, droop: droop, curl: (r() - .5) * .4 });
    lg.rotateX(tilt); lg.rotateY(az); lg.translate(px, lift, pz);
    leafParts.push(K.part(lg, mix(LEAF_COLS[Math.floor(r() * 4)], LEAF_COLS[Math.floor(r() * 4)], r()), { jitter: .12 }));

    /* glowing midrib vein on roughly a third of the leaves */
    if (n % 3 === 0) {
      var vn = J.leaf(L * .92, .12, { shape: 'blade', segs: 2, fold: 0, droop: droop });
      vn.translate(0, 0, .04); vn.rotateX(tilt); vn.rotateY(az); vn.translate(px, lift, pz);
      veinParts.push(K.part(vn, n % 2 ? P.glowTeal : P.glowLime, { jitter: .05 }));
    }
  }
  /* hanging glowing propagules under the crown */
  for (var q = 0; q < 6; q++) {
    var qa = q / 6 * 6.283 + r() * .5, qr = 2.0 + r() * .6;
    podParts.push(K.part(K.ico(.16, 0), q % 3 ? P.glowMagenta : P.glowCyan, { pos: [Math.sin(qa) * qr, 7.4 + r() * .4, Math.cos(qa) * qr] }));
  }

  g.add(K.mesh(trunkParts, r));
  g.add(K.mesh(rootParts, r));
  g.add(K.mesh(tipParts, r, true));
  g.add(J.leafMesh(leafParts, r));
  g.add(J.leafMesh(veinParts, r, true));
  g.add(K.mesh(podParts, r, true));
  return g;
} });
})();
;(function(){
(window.JungleProps = window.JungleProps || []).push({ id: 'monstera_cluster', cat: 'ground', size: 340, build: function (T, r) {
  var K = SkyPropKit, J = JungleKit, P = J.PAL, g = new T.Group();
  var leaves = [], stems = [], veins = [], glowFruit = [], wood = [];
  var bases = [P.leafDeep, P.leaf, P.leafLight, P.leafTeal];
  var veinCols = [P.glowTeal, P.glowCyan, P.glowLime];
  function mix(A, B, t) { return [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t]; }
  var N = 10 + Math.floor(r() * 4); /* 10..13 leaves in the clump */

  for (var i = 0; i < N; i++) {
    var a = (i / N) * 6.283 + (r() - .5) * .5;           /* spread around the clump */
    var sx = Math.sin(a), sz = Math.cos(a);
    var R = 45 + r() * 75, H = 170 + r() * 120;          /* petiole reach and height */
    var Lf = 125 + r() * 75, droop = .6 + r() * .4, tilt = .95 + r() * .45;
    var mid = [sx * R * .35, H * .5, sz * R * .35];      /* arching petiole: up, then out and over */
    var tip = [sx * R, H, sz * R];

    /* petiole tube, arching from the ground up to the leaf base */
    stems.push(K.part(J.vine([[0, 0, 0], mid, tip], 2.6 + r() * .6, { segs: 6, radial: 4 }).stem, mix(P.fern, P.moss, r()), { jitter: .1 }));

    /* place a leaf-local-frame geometry: tilt outward, spin around the clump, move to petiole tip */
    function place(geo) { geo.rotateX(tilt); geo.rotateY(a); geo.translate(tip[0], tip[1], tip[2]); return geo; }

    var lg = J.leaf(Lf, Lf * .85, { shape: 'heart', holes: 4, droop: droop, fold: .25 + r() * .15, curl: (r() - .5) * .5, segs: 8 });
    var c = mix(bases[Math.floor(r() * bases.length)], bases[Math.floor(r() * bases.length)], r());
    leaves.push(K.part(place(lg), c, { jitter: .12 }));

    /* glowing midrib: a thin strip laid just in front of the leaf, starting at the petiole join */
    if (r() < .85) {
      var vein = J.leaf(Lf * .9, 4.5, { shape: 'blade', segs: 5, fold: 0, droop: droop });
      vein.translate(0, 0, 2.5);
      veins.push(K.part(place(vein), veinCols[Math.floor(r() * veinCols.length)], { jitter: .05 }));
    }

    /* occasional glowing fruit/spore pod hanging under the petiole */
    if (i % 4 === 1) {
      glowFruit.push(K.part(K.ico(3 + r() * 1.5, 0), r() < .5 ? P.glowMagenta : P.glowGold, { pos: [sx * R * .55, H * .62, sz * R * .55] }));
    }
  }

  /* mossy stone at the base, with a few root buttresses */
  wood.push(K.part(K.rock(14, r, .4), mix(P.stoneDark, P.stone, r() * .4), { pos: [0, 4, 0], scale: [1.4, .6, 1.4], jitter: .12 }));
  for (var k = 0; k < 3; k++) {
    var ra = k / 3 * 6.283 + r() * .6;
    wood.push(K.part(K.cone(4 + r() * 2, 22 + r() * 10, 5), P.root, {
      pos: [Math.sin(ra) * 12, 9, Math.cos(ra) * 12], rot: [Math.cos(ra) * .6, 0, -Math.sin(ra) * .6], jitter: .1
    }));
  }

  g.add(J.leafMesh(leaves, r));                       /* layered foliage, sways in the wind */
  g.add(K.mesh(stems.concat(wood), r));               /* petioles and base wood/stone */
  if (veins.length) g.add(J.leafMesh(veins, r, true)); /* bioluminescent midribs */
  if (glowFruit.length) g.add(K.mesh(glowFruit, r, true));
  return g;
} });
})();
;(function(){
(window.JungleProps = window.JungleProps || []).push({ id: 'mossy_boulders', cat: 'ground', size: 90, build: function (T, r) {
  var K = SkyPropKit, J = JungleKit, P = J.PAL, g = new T.Group();
  var rocks = [], caps = [], fernParts = [], leafParts = [], stemParts = [], veinParts = [], specks = [];
  var leafCols = [P.leafDeep, P.leaf, P.leafLight, P.leafTeal, P.fern];
  function mix(A, B, t) { return [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t]; }
  /* place a leaf-local geometry (base at origin, +Y blade, +Z face): tilt out, spin to azimuth, move to point */
  function place(geo, x, y, z, az, tilt) { geo.rotateX(-tilt); geo.rotateY(az); geo.translate(x, y, z); return geo; }

  /* boulder pile: 4 rocks, largest at the back, each half-sunk into the floor */
  var spec = [
    { x: 0, z: -4, R: 24, sy: .72 },
    { x: -22, z: 8, R: 17, sy: .66 },
    { x: 18, z: 10, R: 14, sy: .7 },
    { x: 4, z: 22, R: 10, sy: .62 }
  ];
  spec.forEach(function (s, i) {
    var base = mix(P.stoneDark, P.stone, r() * .5);
    rocks.push(K.part(K.rock(s.R, r, .42), base, { pos: [s.x, s.R * .18, s.z], rot: [0, r() * 6.283, 0], scale: [1.15, s.sy, 1 + r() * .2], jitter: .12 }));
    /* moss cap on top of each rock, flattened */
    caps.push(K.part(K.ico(s.R * .62, 0), mix(P.moss, P.fern, r()), { pos: [s.x + (r() - .5) * 4, s.R * .55, s.z + (r() - .5) * 4], rot: [0, r() * 6.283, 0], scale: [1.2, .32, 1.1], jitter: .15 }));
  });

  /* fern fronds sprouting from the cracks at the base of the rocks */
  var cracks = [
    { x: -6, z: 4, az: .4, n: 5 }, { x: 10, z: 2, az: 2.1, n: 5 }, { x: -16, z: 15, az: 3.6, n: 4 }
  ];
  cracks.forEach(function (c) {
    var fr = J.frond(54 + r() * 16, c.n, 20 + r() * 6, { arch: .8 + r() * .3, droop: .8 + r() * .3 });
    fr.rotateY(c.az); fr.translate(c.x, 6, c.z);
    fernParts.push(K.part(fr, mix(P.fern, P.leafLight, r() * .5), { jitter: .1 }));
    /* a thin root stub under the frond */
    stemParts.push(K.part(K.cyl(1.1, 1.8, 14, 4), P.root, { pos: [c.x, 6, c.z], rot: [0, c.az, 0], jitter: .1 }));
  });

  /* small layered leaves poking out of the stone seams */
  var seamLeaves = 14;
  for (var i = 0; i < seamLeaves; i++) {
    var s = spec[i % spec.length], a = r() * 6.283, rad = s.R * (.55 + r() * .4);
    var lx = s.x + Math.cos(a) * rad, lz = s.z + Math.sin(a) * rad, ly = s.R * (.2 + r() * .35);
    var Ll = 22 + r() * 18, lg = J.leaf(Ll, Ll * (.6 + r() * .25), { shape: r() < .5 ? 'oval' : 'lance', segs: 4, fold: .3 + r() * .2, droop: .7 + r() * .6, curl: (r() - .5) * .4 });
    leafParts.push(K.part(place(lg, lx, ly, lz, a + (r() - .5) * .6, .7 + r() * .6), leafCols[Math.floor(r() * leafCols.length)], { jitter: .13 }));
  }

  /* glowing veins on a few leaves (thin strips over the midrib) */
  for (var v = 0; v < 4; v++) {
    var va = v / 4 * 6.283 + .3, vr = 22 + r() * 6;
    /* thin glowing strip on the ground-level leaf midrib */
    var vg = J.leaf(20, 2.2, { shape: 'blade', segs: 3, fold: 0, droop: .8 });
    var vs = spec[v % spec.length];
    veinParts.push(K.part(place(vg, vs.x + Math.cos(va) * vr, 6 + r() * 6, vs.z + Math.sin(va) * vr, va, .9), r() < .5 ? P.glowTeal : P.glowCyan, {}));
  }

  /* lichen speckles: tiny glowing octahedra on the rock faces */
  for (var k = 0; k < 12; k++) {
    var sp = spec[k % spec.length], sa = r() * 6.283, sy = sp.R * (.25 + r() * .4), sr = 1 + r() * .7;
    specks.push(K.part(K.octa(sr), r() < .6 ? P.glowLime : P.glowMagenta, { pos: [sp.x + Math.cos(sa) * sp.R * .9, sy, sp.z + Math.sin(sa) * sp.R * .9] }));
  }

  g.add(K.mesh(rocks, r));
  g.add(K.mesh(caps, r));
  g.add(K.mesh(stemParts, r));
  g.add(J.leafMesh(fernParts.concat(leafParts), r));
  g.add(J.leafMesh(veinParts, r, true));
  g.add(K.mesh(specks, r, true));
  return g;
} });
})();
;(function(){
(window.JungleProps = window.JungleProps || []).push({ id: 'orchid_rock', cat: 'ground', size: 220, build: function (T, r) {
  var K = SkyPropKit, J = JungleKit, P = J.PAL, g = new T.Group();
  var R = 80, CY = 60, PI2 = Math.PI * 2;
  var stone = [], moss = [], leaves = [], veins = [], petals = [], centres = [];
  /* ellipsoidal surface point for azimuth a, elevation E, outward push */
  function surf(a, E, push) {
    var k = 1 + (push || 0);
    return [Math.cos(a) * R * Math.cos(E) * k, CY + .7 * R * Math.sin(E) * k, Math.sin(a) * 1.1 * R * Math.cos(E) * k];
  }
  /* main outcrop plus two boulders at its foot */
  stone.push(K.part(K.rock(R, r, .35), P.stone, { pos: [0, CY, 0], scale: [1, .7, 1.1], jitter: .14 }));
  stone.push(K.part(K.rock(26, r, .4), P.stoneDark, { pos: [60, 18, 22], scale: [1, .8, 1], jitter: .14 }));
  stone.push(K.part(K.rock(18, r, .4), P.stoneDark, { pos: [-52, 12, -38], jitter: .14 }));
  /* moss cushions on the shoulders */
  for (var m = 0; m < 4; m++) {
    var ma = r() * PI2, mE = .3 + r() * .6, mp = surf(ma, mE, .04);
    moss.push(K.part(K.ico(16, 0), r() < .5 ? P.moss : P.fern, { pos: mp, scale: [1.2, .35, 1.1], rot: [0, ma, 0], jitter: .15 }));
  }
  /* orchid blade leaves: 6 cascading from the flank, 6 rising from the ground ring */
  for (var i = 0; i < 12; i++) {
    var a = i / 12 * PI2 + r() * .3, fromRock = i % 2 === 0;
    var base = fromRock ? surf(a, -.25 + r() * .35, .02) : [Math.cos(a) * (R + 14), 2 + r() * 4, Math.sin(a) * (R * 1.1 + 14)];
    var L = 100 + r() * 50, W = 14 + r() * 6, droop = .5 + r() * .3;
    var lg = J.leaf(L, W, { shape: 'lance', segs: 6, fold: .35, droop: droop, curl: .15 });
    var lean = (fromRock ? .35 : .25) + r() * .35, th = Math.PI - a;
    /* rot [0, th, lean] = Ry(th)*Rz(lean): leaf leans outward from the azimuth a */
    var col = r() < .3 ? P.leafLight : (r() < .5 ? P.leafTeal : P.leaf);
    leaves.push(K.part(lg, col, { pos: base, rot: [0, th, lean], jitter: .12 }));
    if (i % 2 === 0) {
      /* glowing vein laid on the midrib, 1.5 units above the fold */
      var vn = [Math.sin(th), 0, Math.cos(th)], vb = [base[0] + vn[0] * 1.5, base[1] + vn[1] * 1.5, base[2] + vn[2] * 1.5];
      var vg = J.leaf(L * .9, W * .12, { shape: 'blade', segs: 4, fold: 0, droop: droop, curl: 0 });
      veins.push(K.part(vg, r() < .5 ? P.glowTeal : P.glowCyan, { pos: vb, rot: [0, th, lean] }));
    }
  }
  /* 5-petal flowers scattered over the upper rock, each with a glowing centre */
  for (var f = 0; f < 9; f++) {
    var fa = r() * PI2, fE = -.1 + r() * .9, fp = surf(fa, fE, .1);
    var yaw = Math.PI / 2 - fa, tilt = -fE * .8, pc = r() < .5 ? P.flowerPink : P.flowerViolet;
    for (var k = 0; k < 5; k++) {
      var pet = J.leaf(12 + r() * 3, 8, { shape: 'oval', segs: 2, fold: .3, droop: .15 });
      petals.push(K.part(pet, r() < .3 ? P.flowerViolet : pc, { pos: fp, rot: [tilt, yaw, k * PI2 / 5 + r() * .3], jitter: .1 }));
    }
    var cg = [Math.cos(fa) * 1.5, 1, Math.sin(fa) * 1.5];
    centres.push(K.part(K.octa(3), f % 2 ? P.glowMagenta : P.glowLime, { pos: [fp[0] + cg[0], fp[1] + cg[1], fp[2] + cg[2]], scale: [1, 1, .6], rot: [tilt, yaw, 0] }));
  }
  g.add(K.mesh(stone, r));
  g.add(K.mesh(moss, r));
  g.add(J.leafMesh(leaves, r));
  g.add(J.leafMesh(petals, r));
  g.add(J.leafMesh(veins, r, true));
  g.add(K.mesh(centres, r, true));
  return g;
} });
})();
;(function(){
/* palm_cluster: three slender palms of different heights leaning outward, feathery layered fronds, glowing veins and pods */
(function () {
  (window.JungleProps = window.JungleProps || []).push({ id: 'palm_cluster', cat: 'tree', size: 9, build: function (T, r) {
    var K = SkyPropKit, J = JungleKit, P = J.PAL, g = new T.Group();
    var Y = new T.Vector3(0, 1, 0), X = new T.Vector3(1, 0, 0), ONE = new T.Vector3(1, 1, 1);
    var wood = [], leaves = [], glowV = [], glowP = [];
    function mix(a, b, k) { return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; }
    function mat(p, q) { return new T.Matrix4().compose(p, q, ONE); }
    function put(list, geo, m, col, jit) { geo.applyMatrix4(m); list.push(K.part(geo, col, { jitter: jit || 0 })); }
    /* open tube bent like J.frond's rachis: y = sin(PI/2 - a/2)*y, z sags outward by y*sin(a/2), a = arch*t*1.4 */
    function bentTube(len, arch, rTop, rBot) {
      var bend = function (t) { var a = arch * t * 1.4; return { y: Math.sin(Math.PI / 2 - a * .5) * len * t, z: -len * t * Math.sin(a * .5) }; };
      var geo = new T.CylinderGeometry(rTop, rBot, len, 4, 3, true); geo.translate(0, len / 2, 0);
      var Pa = geo.attributes.position;
      for (var i = 0; i < Pa.count; i++) { var b = bend(Pa.getY(i) / len); Pa.setXYZ(i, Pa.getX(i), b.y, Pa.getZ(i) + b.z); }
      geo.computeVertexNormals(); return { geo: geo, bend: bend };
    }
    function frond(Mf, len, arch) {
      var n = 5, rt = bentTube(len, arch, .012, .03);
      put(leaves, rt.geo, Mf, P.fern, .08);
      var vein = bentTube(len * 1.01, arch, .005, .012);
      put(glowV, vein.geo, Mf, P.glowTeal, 0);
      for (var i = 0; i < n; i++) {
        var t = (i + 1) / (n + 1), b = rt.bend(t);
        for (var sd = -1; sd <= 1; sd += 2) {
          var ll = len * .55 * (1 - .6 * t), lg = J.leaf(ll, ll * .2, { shape: 'blade', segs: 2, fold: .15, droop: .6 });
          var ml = mat(new T.Vector3(0, b.y, b.z), new T.Quaternion().setFromEuler(new T.Euler(-arch * t * 1.4 * .6, 0, sd * (1.25 - t * .3))));
          put(leaves, lg, new T.Matrix4().multiplyMatrices(Mf, ml), mix(P.leafDeep, P.leafLight, r() * .9), .12);
        }
      }
    }
    var palms = [
      { x: 0, z: 0, h: 9, lean: .08, az: r() * 6.28, glow: P.glowCyan },
      { x: -2.3, z: 1.2, h: 7, lean: .22, az: Math.atan2(-2.3, 1.2), glow: P.glowMagenta },
      { x: 2.1, z: -.9, h: 6, lean: .26, az: Math.atan2(2.1, -.9), glow: P.glowLime }
    ];
    palms.forEach(function (p) {
      var base = new T.Vector3(p.x, 0, p.z), D = new T.Vector3(Math.sin(p.lean) * Math.sin(p.az), Math.cos(p.lean), Math.sin(p.lean) * Math.cos(p.az));
      var segs = 5, hs = p.h / segs, qC = new T.Quaternion(), cur = base.clone();
      for (var i = 0; i < segs; i++) {
        D.x += (r() - .5) * .05; D.normalize();
        var top = .3 - i * .03, q = new T.Quaternion().setFromUnitVectors(Y, D);
        var c = cur.clone().addScaledVector(D, hs / 2);
        put(wood, new T.CylinderGeometry(top, top + .05, hs * 1.02, 7, 1, true), mat(c, q), mix(P.bark, P.barkWet, i / segs), .1);
        cur.addScaledVector(D, hs); qC.copy(q);
      }
      /* buttress roots: flattened cones splaying out at the base */
      for (var k = 0; k < 3; k++) {
        var ra = p.az + k * 2.094 + (r() - .5) * .4, out = new T.Vector3(Math.sin(ra), .25, Math.cos(ra)).normalize();
        var qr = new T.Quaternion().setFromUnitVectors(Y, out);
        put(wood, new T.ConeGeometry(.42, .9, 6), mat(base.clone().addScaledVector(out, .45), qr), mix(P.root, P.stone, r() * .5), .14);
      }
      /* feathery crown: three fronds per palm, spread around the trunk tip */
      for (var f = 0; f < 3; f++) {
        var fa = p.az + f * 2.094 + (r() - .5) * .7, tilt = (r() - .5) * .35;
        var qf = qC.clone().multiply(new T.Quaternion().setFromAxisAngle(Y, fa)).multiply(new T.Quaternion().setFromAxisAngle(X, tilt));
        frond(mat(cur, qf), 2.4 + r() * .6, .9 + r() * .3);
      }
      /* bioluminescent spore pods in the crown */
      for (var s = 0; s < 2; s++) {
        var po = cur.clone().add(new T.Vector3((r() - .5) * .5, -.1 - r() * .3, (r() - .5) * .5));
        put(glowP, new T.IcosahedronGeometry(.13, 0), mat(po, new T.Quaternion()), p.glow, .1);
      }
    });
    g.add(J.leafMesh(leaves, r));
    g.add(K.mesh(wood, r));
    g.add(J.leafMesh(glowV, r, true));
    g.add(K.mesh(glowP, r, true));
    return g;
  } });
})();
})();
;(function(){
(window.JungleProps = window.JungleProps || []).push({ id: 'palm_tall', cat: 'tree', size: 260, build: function (T, r) {
  var K = SkyPropKit, J = JungleKit, P = J.PAL, g = new T.Group();
  var Y = new T.Vector3(0, 1, 0), q = new T.Quaternion(), tmp = new T.Vector3();
  var TAU = Math.PI * 2;
  var wood = [], rings = [], frondParts = [], nuts = [], glowParts = [];
  var leafCols = [P.leafDeep, P.leaf, P.leafTeal, P.fern, P.leafLight];

  function lerp3(a, b, k) { return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; }
  function pick(list) { return list[Math.min(list.length - 1, Math.floor(r() * list.length))]; }
  /* rotate geometry so its +Y axis points along dir, then move its origin to 'at' */
  function orient(geo, dir, at) {
    q.setFromUnitVectors(Y, tmp.copy(dir).normalize()); geo.applyQuaternion(q); geo.translate(at.x, at.y, at.z); return geo;
  }

  /* ---- segmented, ringed, gently curved trunk: 6 open tapering segments ---- */
  var SEG = 6, SH = 32, cur = new T.Vector3(0, 0, 0), a0 = r() * TAU;
  for (var i = 0; i < SEG; i++) {
    var lean = .03 + i * .035, rb = 9.5 - i * .6, rt = rb - .6;
    var dir = new T.Vector3(Math.cos(a0) * Math.sin(lean), Math.cos(lean), Math.sin(a0) * Math.sin(lean)).normalize();
    var tg = new T.CylinderGeometry(rt, rb, SH, 7, 1, true);
    orient(tg, dir, cur.clone().addScaledVector(dir, SH / 2));
    var tcol = i < 2 ? lerp3(P.bark, P.moss, .35) : lerp3(P.bark, P.barkWet, r() * .7);
    wood.push(K.part(tg, tcol, { jitter: .15 }));
    cur.addScaledVector(dir, SH);
    /* leaf-scar ring at each joint, slightly proud of the trunk */
    var rg = new T.CylinderGeometry(rt * 1.14, rt * 1.14, 2.2, 7, 1, true);
    orient(rg, dir, cur.clone());
    rings.push(K.part(rg, lerp3(P.root, P.stone, .25), { jitter: .1 }));
  }
  var top = cur.clone();

  /* three buttress roots flaring into the soil */
  for (var b = 0; b < 3; b++) {
    var ba = b / 3 * TAU + r() * .5, bd = new T.Vector3(Math.cos(ba), -.6, Math.sin(ba));
    var bg = K.cone(10, 22, 5);
    orient(bg, bd, new T.Vector3(Math.cos(ba) * 8, 8, Math.sin(ba) * 8));
    wood.push(K.part(bg, lerp3(P.root, P.bark, .4), { jitter: .14 }));
  }

  /* ---- crown: 11 long arching fronds, each a curved rachis with paired J.leaf blades + terminal leaflet ---- */
  var NF = 11, PAIRS = 4;
  for (var f = 0; f < NF; f++) {
    var a = f / NF * TAU + (r() - .5) * .3, L = 115 + r() * 35, droop = .55 + r() * .25, upv = .12 + r() * .2;
    var fcol = pick(leafCols);
    var fp = function (t) { return new T.Vector3(L * t, L * (upv * t - droop * t * t), 0); };
    var geos = [], glows = [];
    /* rachis: 3 open tapered segments along the curve */
    for (var k = 0; k < 3; k++) {
      var p0 = fp(k / 3), p1 = fp((k + 1) / 3), seg = p1.clone().sub(p0), sl = seg.length();
      var rc = new T.CylinderGeometry(.4, .9, sl, 4, 1, true);
      orient(rc, seg, p0.clone().add(p1).multiplyScalar(.5));
      if (f % 4 === 0) glows.push(rc.clone());
      geos.push(rc);
    }
    /* paired leaflets swept forward along the rachis and drooping */
    for (var kk = 0; kk < PAIRS; kk++) {
      var t = .25 + kk * .18, tan = fp(t + .02).sub(fp(t)).normalize();
      var ll = (36 + r() * 10) * (1 - .45 * t);
      for (var sd = -1; sd <= 1; sd += 2) {
        var d = tan.clone().multiplyScalar(.6).addScaledVector(new T.Vector3(0, 0, sd), .75).add(new T.Vector3(0, -.35, 0));
        var lf = J.leaf(ll, ll * .2, { shape: 'blade', segs: 2, fold: .2, droop: .7 });
        orient(lf, d, fp(t));
        geos.push(lf);
      }
    }
    /* terminal leaflet along the tip */
    var tip = J.leaf(24 + r() * 6, 5, { shape: 'blade', segs: 2, fold: .2, droop: .9 });
    orient(tip, fp(1).sub(fp(.95)).normalize().add(new T.Vector3(0, -.2, 0)), fp(.97));
    geos.push(tip);

    /* place frond at crown: rotate about Y to its heading and lift to the top */
    var M = new T.Matrix4().makeRotationY(-a); M.setPosition(top.x, top.y, top.z);
    geos.forEach(function (geo, idx) {
      geo.applyMatrix4(M);
      var isRachis = idx < 3;
      frondParts.push(K.part(geo, isRachis ? lerp3(P.bark, P.fern, .3) : lerp3(fcol, pick(leafCols), .35), { jitter: .12 }));
    });
    glows.forEach(function (gg) { gg.applyMatrix4(M); glowParts.push(K.part(gg, P.glowLime, { jitter: .05 })); });
  }

  /* cluster of coconuts hanging beneath the crown */
  for (var c = 0; c < 5; c++) {
    var th = c / 5 * TAU + r() * .4, nr = 3.1 + r() * .6;
    nuts.push(K.part(K.ico(nr, 0), lerp3(P.root, P.leafTeal, .2), {
      pos: [top.x + Math.cos(th) * 3.5, top.y - 5 - r() * 2.5, top.z + Math.sin(th) * 3.5], jitter: .12
    }));
  }

  /* glowing flower spike rising from the crown */
  var sdir = new T.Vector3(.25, 1, .1).normalize();
  var spike = K.cone(1.6, 42, 5);
  orient(spike, sdir, top.clone().addScaledVector(sdir, 23));
  glowParts.push(K.part(spike, lerp3(P.glowMagenta, P.glowLime, .3)));
  for (var s = 0; s < 3; s++) {
    var sp = top.clone().addScaledVector(sdir, 12 + s * 12);
    glowParts.push(K.part(K.ico(1.8 + r() * .6, 0), s % 2 ? P.glowMagenta : P.glowCyan, { pos: [sp.x, sp.y, sp.z] }));
  }

  g.add(K.mesh(wood, r));
  g.add(K.mesh(rings, r));
  g.add(K.mesh(nuts, r));
  g.add(J.leafMesh(frondParts, r));
  g.add(K.mesh(glowParts, r, true));
  return g;
} });
})();
;(function(){
/* Carnivorous pitcher plant cluster: curved urn-shaped pitchers with hood lids, glowing nectar rims,
   wing ridges, blade leaves with glowing veins, buttress roots and a mossy stone base. */
(window.JungleProps = window.JungleProps || []).push({ id: 'pitcher_plants', cat: 'ground', size: 200, build: function (T, r) {
  var K = SkyPropKit, J = JungleKit, P = J.PAL, g = new T.Group();
  var body = [], lids = [], wings = [], blades = [], veins = [], glow = [], rockParts = [];

  function lerpC(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function M4() { return new T.Matrix4(); }
  function tr(x, y, z) { return M4().makeTranslation(x, y, z); }
  function rx(a) { return M4().makeRotationX(a); }
  function ry(a) { return M4().makeRotationY(a); }
  function rz(a) { return M4().makeRotationZ(a); }
  function mul(a, b) { return M4().multiplyMatrices(a, b); }
  function xf(geo, m) { geo.applyMatrix4(m); return geo; }

  var NP = 4;
  for (var i = 0; i < NP; i++) {
    var a = i / NP * 6.2832 + r() * .7, d = 26 + r() * 64;
    var px = Math.cos(a) * d, pz = Math.sin(a) * d;
    var H = 150 + r() * 90, R = H * .09, lean = (r() - .5) * .6, curl = (r() - .5) * .3;

    /* pitcher body: three tapered segments (base, belly, neck+mouth), bending a little more each step */
    var col = lerpC(P.leaf, r() < .5 ? P.leafTeal : P.leafLight, r() * .6);
    var segs = [[.42, .72, .36], [.72, .42, .34], [.42, .55, .3]];
    var cx = 0, cy = 0, ang = lean;
    for (var s = 0; s < 3; s++) {
      ang = lean + s * curl;
      var sg = segs[s], h = H * sg[2], dx = -Math.sin(ang), dy = Math.cos(ang);
      body.push(K.part(K.cyl(sg[1] * R, sg[0] * R, h, 7), col, { pos: [px + cx + dx * h / 2, cy + dy * h / 2, pz], rot: [0, 0, ang], jitter: .1 }));
      cx += dx * h; cy += dy * h;
    }
    var mx = px + cx, my = cy, mz = pz; /* mouth of the pitcher */

    /* hood lid leaning out over the mouth */
    var outA = -a - Math.PI / 2; /* yaw so the lean points away from the cluster centre */
    lids.push(K.part(xf(J.leaf(H * .2, R * 1.9, { shape: 'round', segs: 5, fold: .25, droop: 0 }), mul(tr(mx, my, mz), mul(ry(outA), rx(-1.1)))), P.leafLight, { jitter: .1 }));

    /* lip ridge (wing) running down the front of the belly */
    var wgeo = J.leaf(H * .34, R * .9, { shape: 'blade', segs: 5, fold: .3, droop: 0 });
    wgeo.translate(0, 0, R * .7);
    wings.push(K.part(xf(wgeo, mul(tr(px, 0, pz), rz(lean))), P.leafLight, { jitter: .1 }));

    /* glowing nectar rim around the mouth (lies horizontal, follows the final lean) and a glowing nectar bead */
    glow.push(K.part(xf(K.torus(R * .55, R * .1, 3, 10), mul(tr(mx, my, mz), mul(rz(ang), rx(Math.PI / 2)))), P.glowLime, {}));
    glow.push(K.part(xf(K.ico(R * .2, 0), tr(mx, my - R * .1, mz)), P.glowMagenta, {}));

    /* blade leaves rising from the base, with a glowing vein on the first one */
    var nb = 2 + (r() < .5 ? 1 : 0);
    for (var b = 0; b < nb; b++) {
      var ba = r() * 6.2832, L = H * (.42 + r() * .3), W = R * (2.2 + r() * 1.2), th = .45 + r() * .55;
      var bg = J.leaf(L, W, { shape: 'blade', segs: 6, fold: .35, droop: .8 });
      var bM = mul(tr(px, 0, pz), mul(ry(-ba - Math.PI / 2), rx(-th)));
      blades.push(K.part(xf(bg, bM), lerpC(P.leafDeep, P.leaf, r()), { jitter: .12 }));
      if (b === 0) {
        var vg = J.leaf(L * .92, W * .18, { shape: 'blade', segs: 6, fold: 0, droop: .8 });
        vg.translate(0, 0, 1.2);
        veins.push(K.part(xf(vg, bM), r() < .5 ? P.glowTeal : P.glowCyan, { jitter: .1 }));
      }
    }

    /* buttress roots: three low flared cones at the base */
    for (var k = 0; k < 3; k++) {
      var rk2 = a + k * 2.1 + r() * .4;
      body.push(K.part(K.cone(R * .5, R * 1.4, 4), P.root, { pos: [px + Math.cos(rk2) * R * .8, R * .5, pz + Math.sin(rk2) * R * .8], rot: [-Math.sin(rk2) * 1.2, 0, Math.cos(rk2) * 1.2], jitter: .12 }));
    }
  }

  /* mossy stone the cluster grows from */
  rockParts.push(K.part(K.rock(16, r, .45), lerpC(P.stoneDark, P.moss, .5), { pos: [0, 3, 0], scale: [1.4, .55, 1.4], jitter: .14 }));

  g.add(K.mesh(rockParts, r));
  g.add(K.mesh(body, r));
  g.add(J.leafMesh(lids.concat(wings, blades), r));
  g.add(J.leafMesh(veins, r, true));
  g.add(K.mesh(glow, r, true));
  return g;
} });
})();
;(function(){
(window.JungleProps = window.JungleProps || []).push({ id: 'reed_clump', cat: 'ground', size: 260, build: function (T, r) {
  var K = SkyPropKit, J = JungleKit, P = J.PAL, g = new T.Group();
  var TAU = 6.2832;
  function mix(c1, c2, t) { return [c1[0] + (c2[0] - c1[0]) * t, c1[1] + (c2[1] - c1[1]) * t, c1[2] + (c2[2] - c1[2]) * t]; }
  var stalks = [], blades = [], heads = [], glowParts = [], glowLeaves = [];
  var N = 9;
  for (var i = 0; i < N; i++) {
    var a = r() * TAU, rad = 6 + r() * 36, H = 190 + r() * 70, lean = .08 + r() * .12, sc = .85 + r() * .3;
    var bx = Math.cos(a) * rad, bz = Math.sin(a) * rad;
    var stalkCol = mix(P.fern, P.leafLight, r() * .6);
    /* tapered, slightly bent reed stalk: small X/Z tilt toward direction a */
    stalks.push(K.part(K.cyl(.9 * sc, .35 * sc, H, 5), stalkCol, { pos: [bx, H / 2, bz], rot: [lean * Math.sin(a), 0, -lean * Math.cos(a)], jitter: .1 }));
    /* umbrella head at the top of the stalk */
    var tx = bx + H / 2 * lean * Math.cos(a), ty = H, tz = bz + H / 2 * lean * Math.sin(a);
    var rays = 6 + (i % 2);
    for (var k = 0; k < rays; k++) {
      var ray = J.leaf(55 + r() * 30, 5 + r() * 2, { shape: 'blade', segs: 2, fold: .1, droop: .9 });
      ray.rotateX(-1 - r() * .3); ray.rotateY(k / rays * TAU + r() * .5); ray.translate(tx, ty, tz);
      heads.push(K.part(ray, mix(P.leafTeal, P.leafLight, r() * .5), { jitter: .12 }));
      if (k === 0) {
        /* bright vein-lit ray tip */
        var vein = J.leaf(50, 1.4, { shape: 'blade', segs: 2, fold: .05, droop: .9 });
        vein.rotateX(-1.2); vein.rotateY(r() * TAU); vein.translate(tx, ty, tz);
        glowLeaves.push(vein);
      }
    }
    /* glowing seed tip cluster */
    glowParts.push(K.part(K.ico(3.2 * sc, 0), r() < .5 ? P.glowLime : P.glowCyan, { pos: [tx, ty + 3, tz] }));
    glowParts.push(K.part(K.ico(2, 0), P.glowGold, { pos: [tx + 2, ty + 6, tz - 2] }));
    /* two long grass-like basal blades per stalk, leaning outward */
    for (var j = 0; j < 2; j++) {
      var ang = a + (r() - .5) * 1.2, bl = J.leaf(120 + r() * 60, 8 + r() * 3, { shape: 'blade', segs: 4, fold: .3, droop: .6 });
      bl.rotateX(-.25 - r() * .2); bl.rotateY(ang); bl.translate(bx + (r() - .5) * 8, 0, bz + (r() - .5) * 8);
      blades.push(K.part(bl, mix(P.leafDeep, P.leaf, r()), { jitter: .12 }));
    }
  }
  g.add(K.mesh(stalks, r));
  g.add(J.leafMesh(blades, r));
  g.add(J.leafMesh(heads, r));
  g.add(K.mesh(glowParts, r, true));
  g.add(J.leafMesh(glowLeaves.map(function (geo) { return K.part(geo, P.glowTeal); }), r, true));
  return g;
} });
})();
;(function(){
(window.JungleProps = window.JungleProps || []).push({ id: 'root_arch', cat: 'ground', size: 7, build: function (T, r) {
  var K = SkyPropKit, J = JungleKit, P = J.PAL, g = new T.Group();
  function lerpC(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function place(geo, p, tx, ry) { geo.rotateX(tx); geo.rotateY(ry); geo.translate(p.x, p.y, p.z); return geo; }

  /* main arch: one thick strangler root bridging over the gap */
  var mainPts = [];
  for (var i = 0; i <= 8; i++) {
    var a = i / 8 * Math.PI, jx = (r() - .5) * .35, jz = (r() - .5) * .4;
    mainPts.push([-3.6 * Math.cos(a) + jx, .3 + 6.0 * Math.sin(a), jz * .8]);
  }
  /* second root wraps around the first, twisting in z (strangling it) */
  var wrapPts = [];
  for (i = 0; i <= 9; i++) {
    a = i / 9 * Math.PI;
    wrapPts.push([-4.0 * Math.cos(a), .2 + 6.3 * Math.sin(a), .9 * Math.sin(a * 2.5) + (r() - .5) * .2]);
  }
  /* creeping ground root + two aerial roots dropping from the arch */
  var creepPts = [[-4.8, 0, 1.6], [-3.4, .12, 2.2], [-1.5, .1, 2.5], [.5, .22, 2.1], [2.2, .05, 1.9]];
  var aerialA = [[.8, 5.6, .6], [1.0, 3.6, .9], [.9, 1.6, 1.0], [1.0, 0, 1.0]];
  var aerialB = [[-1.8, 5.2, .9], [-1.5, 3.0, 1.1], [-1.8, 1.0, 1.1], [-1.6, 0, 1.2]];

  var woodParts = [];
  woodParts.push(K.part(J.vine(mainPts, .62, { segs: 24, radial: 5 }).stem, P.bark, { jitter: .1 }));
  woodParts.push(K.part(J.vine(wrapPts, .32, { segs: 24, radial: 5 }).stem, P.root, { jitter: .12 }));
  woodParts.push(K.part(J.vine(creepPts, .22, { segs: 10, radial: 5 }).stem, P.root, { jitter: .12 }));
  woodParts.push(K.part(J.vine(aerialA, .1, { segs: 8, radial: 4 }).stem, P.barkWet, { jitter: .1 }));
  woodParts.push(K.part(J.vine(aerialB, .09, { segs: 8, radial: 4 }).stem, P.barkWet, { jitter: .1 }));

  /* buttress roots flaring out at the two feet of the arch */
  woodParts.push(K.part(K.cone(.9, 1.7, 6), P.root, { pos: [-3.5, .8, 0], rot: [0, 0, -.5], scale: [1, 1, .4], jitter: .1 }));
  woodParts.push(K.part(K.cone(.9, 1.7, 6), P.root, { pos: [3.5, .8, 0], rot: [0, 0, .5], scale: [1, 1, .4], jitter: .1 }));
  /* stone at the base */
  var stoneParts = [
    K.part(K.rock(.5, r, .4), P.stone, { pos: [-3.9, .1, -.9], jitter: .12 }),
    K.part(K.rock(.4, r, .4), P.stoneDark, { pos: [4.1, .08, .8], jitter: .12 })
  ];

  /* moss blobs on the feet and crown */
  var mossParts = [
    K.part(K.rock(.55, r, .4), P.moss, { pos: [-2.8, .12, .6], scale: [1.4, .35, 1.1], jitter: .15 }),
    K.part(K.rock(.5, r, .4), P.moss, { pos: [2.9, .1, -.4], scale: [1.2, .3, 1.0], jitter: .15 })
  ];

  /* leaves spread along the arch (lerped deep to light, some teal) */
  var mainCurve = new T.CatmullRomCurve3(mainPts.map(function (q) { return new T.Vector3(q[0], q[1], q[2]); }));
  var leafParts = [], veinParts = [], shapes = ['lance', 'heart', 'blade', 'oval'];
  for (i = 0; i < 16; i++) {
    var t = .05 + i / 16 * .9, p = mainCurve.getPointAt(t), shape = shapes[Math.floor(r() * 4)];
    var L = 1.1 + r() * .9, W = L * (shape === 'blade' ? .22 : .42);
    var lg = J.leaf(L, W, { shape: shape, segs: 5, fold: .3, droop: .5 + r() * .5, curl: (r() - .5) * .5 });
    place(lg, p, -.55 - r() * .5, r() * 6.28);
    var col = r() < .3 ? P.leafTeal : lerpC(P.leafDeep, P.leafLight, r());
    leafParts.push(K.part(lg, col, { jitter: .12 }));
    if (i % 5 === 0) {
      /* glowing midrib vein on a few leaves */
      var vein = J.leaf(L * .85, .07, { shape: 'blade', segs: 3, fold: 0, droop: .5 });
      vein.translate(0, 0, .03);
      var pv = mainCurve.getPointAt(t);
      veinParts.push(K.part(place(vein, pv, -.55 - r() * .5, r() * 6.28), P.glowTeal));
    }
  }

  /* bioluminescent fungi on the arch and ground root */
  var glowParts = [], fungi = [[.2, 0], [.45, 0], [.7, 0], [.55, 1], [.3, 2]], caps = [P.glowMagenta, P.glowLime, P.glowCyan, P.glowGold, P.glowTeal];
  var creepCurve = new T.CatmullRomCurve3(creepPts.map(function (q) { return new T.Vector3(q[0], q[1], q[2]); }));
  for (i = 0; i < fungi.length; i++) {
    var src = fungi[i][1] === 0 ? mainCurve : creepCurve;
    var fp = src.getPointAt(fungi[i][0]);
    var sideZ = fungi[i][1] === 0 ? .6 : .25;
    var fx = fp.x, fy = fp.y + .1, fz = fp.z + sideZ;
    woodParts.push(K.part(K.cyl(.04, .06, .2, 5), P.root, { pos: [fx, fy - .1, fz] }));
    glowParts.push(K.part(K.sphere(.2, 6, 4), caps[i % caps.length], { pos: [fx, fy + .08, fz], scale: [1, .5, 1] }));
  }

  g.add(K.mesh(woodParts, r));
  g.add(K.mesh(stoneParts, r));
  g.add(K.mesh(mossParts, r));
  g.add(J.leafMesh(leafParts, r));
  g.add(J.leafMesh(veinParts, r, true));
  g.add(K.mesh(glowParts, r, true));
  return g;
} });
})();
;(function(){
/* Aerial root tendrils dangling from above: wiry woody roots with lance/heart leaves along them,
   V-folded blades, a few glowing vein strips, and glowing lime tips that pulse slowly. Origin at top, hangs down -Y. */
(window.JungleProps = window.JungleProps || []).push({ id: 'root_tendrils', cat: 'hang', size: 180, build: function (T, r) {
  var K = SkyPropKit, J = JungleKit, P = J.PAL, g = new T.Group();
  function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function sc(c, s) { return [c[0] * s, c[1] * s, c[2] * s]; }
  var leafCols = [P.leafDeep, P.leaf, P.leafLight, P.leafTeal, P.fern];
  function pickCol() {
    var a = leafCols[Math.floor(r() * leafCols.length)], b = leafCols[Math.floor(r() * leafCols.length)];
    return mix(a, b, r());
  }
  /* place a leaf-frame geometry at p, pointing along (dx,dy) in the XY plane, rotated about Y by yr */
  function place(geo, p, dx, dy, yr) {
    geo.rotateZ(Math.atan2(-dx, dy)); geo.rotateY(yr); geo.translate(p.x, p.y, p.z); return geo;
  }

  var woody = [], stems = [], leaves = [], veins = [], tips = [], spores = [];

  /* knot of root bark where the tendrils emerge from the canopy */
  woody.push(K.part(K.cyl(9, 5, 26, 7), mix(P.root, P.bark, .5), { pos: [0, -8, 0], jitter: .12 }));
  woody.push(K.part(K.cyl(4, 2, 40, 6), P.root, { pos: [-14, -10, 6], rot: [0.3, 0, .35], jitter: .12 }));
  woody.push(K.part(K.cyl(4, 2, 40, 6), P.root, { pos: [14, -10, -4], rot: [-0.3, 0, -.35], jitter: .12 }));

  var N = 6;
  for (var i = 0; i < N; i++) {
    var x = (i / (N - 1) - .5) * 120 + (r() - .5) * 14, z = (r() - .5) * 40;
    var L = 110 + r() * 70, sw = (r() - .5) * 50;
    var pts = [
      [x, -4, z],
      [x + sw * .4, -L * .3, z + (r() - .5) * 18],
      [x - sw * .3, -L * .62, z + (r() - .5) * 22],
      [x + sw * .8 + (r() - .5) * 10, -L, z + (r() - .5) * 10]
    ];
    var curve = new T.CatmullRomCurve3(pts.map(function (a) { return new T.Vector3(a[0], a[1], a[2]); }));
    /* woody tendril: thin tapered-looking tube (radius varies per tendril) */
    stems.push(K.part(new T.TubeGeometry(curve, 8, .9 + r() * .5, 3, false), mix(P.root, P.fern, r() * .5), { jitter: .12 }));

    /* leaves spiral along the tendril, alternating sides, drooping outward */
    var nL = 5 + Math.floor(r() * 2);
    for (var j = 0; j < nL; j++) {
      var u = .2 + .75 * (j + .3 + r() * .4) / nL;
      var p0 = curve.getPointAt(u), tan = curve.getTangentAt(u);
      var side = j % 2 ? 1 : -1;
      var dx = side * (.7 + r() * .3) + tan.x * .3, dy = -.6 - r() * .3 + tan.y * .2;
      var yr = (r() - .5) * 1.2;
      var len = 24 + r() * 14;
      var lg = J.leaf(len, len * .42, { shape: 'lance', segs: 4, fold: .35, droop: .9 });
      leaves.push(K.part(place(lg, p0, dx, dy, yr), pickCol(), { jitter: .12 }));
      /* glowing midrib vein laid on every third leaf */
      if (j === 0) {
        var vn = J.leaf(len * .9, 1.4, { shape: 'lance', segs: 4, fold: 0, droop: .9 });
        veins.push(K.part(place(vn, p0, dx, dy, yr), sc(P.glowTeal, .55)));
      }
    }

    /* glowing lime tip at the end, plus a faint spore bead above it */
    var tip = curve.getPointAt(1);
    tips.push(K.part(K.ico(3 + r() * 1.2, 0), P.glowLime, { pos: [tip.x, tip.y - 2, tip.z], scale: [1, 1.4, 1] }));
    var sp = curve.getPointAt(.86);
    spores.push(K.part(K.ico(1.2 + r() * .4, 0), sc(P.glowCyan, .5), { pos: [sp.x, sp.y, sp.z] }));
  }

  g.add(K.mesh(woody, r));
  g.add(K.mesh(stems, r));
  g.add(J.leafMesh(leaves, r));
  g.add(J.leafMesh(veins, r, true));
  g.add(K.mesh(spores, r, true));
  var tm = K.mesh(tips, r, true);
  tm.userData.update = function (t) { tm.scale.setScalar(1 + .06 * Math.sin(t * 2.1)); };
  g.add(tm);
  return g;
} });
})();
;(function(){
(window.JungleProps = window.JungleProps || []).push({ id: 'ruined_shrine', cat: 'ground', size: 260, build: function (T, r) {
  var K = SkyPropKit, J = JungleKit, P = J.PAL, g = new T.Group();
  var stone = [], wood = [], leaves = [], glowParts = [], glowLeaves = [];
  var shapes = ['lance', 'heart', 'oval'];
  function lerp(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function pickLeaf() { return lerp(r() < .3 ? P.leafTeal : P.leafDeep, P.leafLight, r() * .9); }
  /* leaf geometry sprouting from base, pointing outward at azimuth a and elevation up; lift offsets along the face normal */
  function leafGeo(base, a, up, len, wid, shape, lift) {
    var lg = J.leaf(len, wid, { shape: shape, segs: 6, fold: .3, droop: .5 + r() * .4, curl: (r() - .5) * .3 });
    lg.translate(0, 0, lift || 0);
    lg.rotateZ(-(Math.PI / 2 - up)); lg.rotateY(a); lg.translate(base[0], base[1], base[2]);
    return lg;
  }

  /* stepped base */
  stone.push(K.part(K.cyl(190, 200, 40, 8), P.stone, { pos: [0, 20, 0], rot: [0, .2, 0], jitter: .12 }));
  stone.push(K.part(K.cyl(150, 165, 40, 8), P.stoneDark, { pos: [0, 60, 0], rot: [0, .6, 0], jitter: .12 }));
  stone.push(K.part(K.cyl(115, 125, 36, 8), P.stone, { pos: [0, 98, 0], rot: [0, .1, 0], jitter: .12 }));
  stone.push(K.part(K.cyl(88, 90, 8, 8), P.stoneDark, { pos: [0, 120, 0], jitter: .1 }));

  /* central block with a chipped top */
  stone.push(K.part(K.box(110, 80, 110), P.stone, { pos: [0, 164, 0], jitter: .12 }));
  stone.push(K.part(K.box(54, 12, 44), P.stoneDark, { pos: [-22, 210, -16], rot: [0, .3, .12], jitter: .12 }));

  /* four pillars: two intact with capitals, two snapped with jagged tops */
  [[-75, -45, 1], [75, -45, 1], [-75, 45, 0], [75, 45, 0]].forEach(function (p) {
    if (p[2]) {
      stone.push(K.part(K.cyl(12, 14, 120, 6), P.stone, { pos: [p[0], 184, p[1]], jitter: .12 }));
      stone.push(K.part(K.box(30, 8, 30), P.stoneDark, { pos: [p[0], 248, p[1]], jitter: .1 }));
    } else {
      stone.push(K.part(K.cyl(12, 14, 50, 6), P.stone, { pos: [p[0], 149, p[1]], jitter: .12 }));
      stone.push(K.part(K.cone(12, 22, 6), P.stoneDark, { pos: [p[0] + 2, 185, p[1]], rot: [.3, 0, .2], jitter: .12 }));
    }
  });

  /* buttress roots spreading out from the base */
  for (var i = 0; i < 5; i++) {
    var a = i / 5 * 6.283 + r() * .4, rad = 175;
    wood.push(K.part(K.cone(14, 90, 6), P.root, { pos: [Math.cos(a) * rad, 10, -Math.sin(a) * rad], rot: [0, a, Math.PI / 2 - .15], jitter: .1 }));
  }
  /* mossy boulders at the foot */
  for (i = 0; i < 2; i++) {
    a = i * 3.1 + .7 + r() * .5;
    stone.push(K.part(K.rock(16, r, .5), P.stoneDark, { pos: [Math.cos(a) * 215, 6, -Math.sin(a) * 215], rot: [0, r() * 3, 0], jitter: .1 }));
  }

  /* vines swallowing the shrine */
  var vines = [
    [[-80, 250, -42], [-88, 200, -40], [-84, 150, -48], [-70, 110, -50], [-50, 60, -40], [-40, 10, -30]],
    [[70, 230, 50], [78, 190, 58], [64, 140, 62], [60, 90, 64], [58, 40, 60], [66, 6, 70]],
    [[-30, 225, -60], [0, 215, -64], [30, 222, -58], [50, 200, -52]]
  ];
  var fruitAt = [];
  vines.forEach(function (pts, vi) {
    var v = J.vine(pts, vi === 2 ? 2.8 : 3.5, { segs: 10, radial: 4, leafEvery: 50, leafLen: 26, leafShape: 'heart', rnd: r });
    wood.push(K.part(v.stem, P.root, { jitter: .1 }));
    v.leaves.forEach(function (l) { leaves.push(K.part(l, pickLeaf(), { jitter: .12 })); });
    if (vi < 2) fruitAt.push(pts[2]);
  });

  /* ruined crown: a fern frond on the platform */
  leaves.push(K.part(J.frond(120, 5, 34, { arch: .9 }), P.fern, { pos: [-10, 124, 70], jitter: .12 }));

  /* leaf ring hanging over the step edges, with glowing midrib veins on a few */
  for (i = 0; i < 9; i++) {
    a = i / 9 * 6.283 + r() * .35;
    var rd = 150 + r() * 40, base = [Math.cos(a) * rd, 70 + r() * 50, -Math.sin(a) * rd];
    var up = .2 + r() * .5, len = 80 + r() * 30, wid = 40 + r() * 16;
    leaves.push(K.part(leafGeo(base, a, up, len, wid, shapes[i % 3], 0), pickLeaf(), { jitter: .12 }));
    if (i % 4 === 0) glowLeaves.push(K.part(leafGeo(base, a, up, len * .8, 4, 'blade', 1.2), P.glowTeal));
  }

  /* glowing spore fruit on the vines */
  fruitAt.forEach(function (p) { glowParts.push(K.part(K.sphere(5, 6, 4), P.glowMagenta, { pos: p })); });

  /* glowing glyph band carved into the block front (z = 55 face) */
  for (var k = -3; k <= 3; k++) {
    glowParts.push(K.part(K.box(9, 9, 2), k % 2 ? P.glowCyan : P.glowTeal, { pos: [k * 16, 164, 56.5] }));
  }
  glowParts.push(K.part(K.box(112, 2.5, 2), P.glowTeal, { pos: [0, 140, 56.5] }));
  glowParts.push(K.part(K.box(112, 2.5, 2), P.glowTeal, { pos: [0, 190, 56.5] }));

  g.add(K.mesh(stone, r));
  g.add(K.mesh(wood, r));
  g.add(J.leafMesh(leaves, r));
  g.add(J.leafMesh(glowLeaves, r, true));
  g.add(K.mesh(glowParts, r, true));
  return g;
} });
})();
;(function(){
/* Drifting winged seed pods: helicopter seeds with leaf-blade wings, veins glowing, slow spin. */
(window.JungleProps = window.JungleProps || []).push({ id: 'seed_pods', cat: 'float', size: 3, build: function (T, r) {
  var K = SkyPropKit, J = JungleKit, P = J.PAL, g = new T.Group();
  var bodies = [], wings = [], glow = [];
  var n = 8;
  function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  for (var i = 0; i < n; i++) {
    var ang = i / n * 6.2832 + r() * .5, rad = .35 + r() * 1.0;
    var px = Math.cos(ang) * rad, pz = Math.sin(ang) * rad, py = 1.2 + r() * 1.4;
    var tilt = .2 + r() * .25, spin = (r() - .5) * .5;

    /* pod body: dark seed case with leaf-green colour variation */
    bodies.push(K.part(K.sphere(.22, 8, 6), mix(P.leafDeep, P.leaf, r()), { pos: [px, py, pz], scale: [.8, 1.25, .8], jitter: .1 }));
    /* short stalk above the pod */
    bodies.push(K.part(K.cyl(.015, .025, .25, 4), P.fern, { pos: [px, py + .4, pz], jitter: .08 }));
    /* glowing tip at the pod bottom */
    glow.push(K.part(K.sphere(.06, 6, 4), P.glowCyan, { pos: [px, py - .27, pz] }));

    for (var s = 0; s < 2; s++) {
      var a = ang + s * Math.PI + spin;
      /* wing: oval leaf blade, lying horizontal (rotateX maps blade Y to -Z, face to +Y), V-folded, lifted slightly */
      var lf = J.leaf(1.1 + r() * .25, .42, { shape: 'oval', segs: 4, fold: .35, droop: .2, curl: .1 });
      lf.rotateX(-Math.PI / 2 + tilt); lf.rotateY(a); lf.translate(px, py + .3, pz);
      wings.push(K.part(lf, mix(P.leafLight, P.leafTeal, r()), { jitter: .12 }));

      /* glowing midrib vein laid on the upper surface of the wing */
      var vf = J.leaf(1.0, .05, { shape: 'blade', segs: 3, fold: 0, droop: .2 });
      vf.translate(0, 0, .03);
      vf.rotateX(-Math.PI / 2 + tilt); vf.rotateY(a); vf.translate(px, py + .3, pz);
      glow.push(K.part(vf, r() < .5 ? P.glowLime : P.glowTeal));
    }
  }
  var wingMesh = J.leafMesh(wings, r);
  var bodyMesh = K.mesh(bodies, r);
  var glowMesh = J.leafMesh(glow, r, true);
  /* slow spin: every mesh rotates about the shared Y axis so the cluster turns as one */
  var spinFn = function (t) { this.rotation.y = t * .15; };
  wingMesh.userData.update = spinFn; bodyMesh.userData.update = spinFn; glowMesh.userData.update = spinFn;
  g.add(wingMesh); g.add(bodyMesh); g.add(glowMesh);
  return g;
} });
})();
;(function(){
/* Glowing spider web strung between hanging vines, cyan dew drops. Origin at top, hangs down -Y. */
(window.JungleProps = window.JungleProps || []).push({ id: 'spider_web_glow', cat: 'hang', size: 170, build: function (T, r) {
  var K = SkyPropKit, J = JungleKit, P = J.PAL, g = new T.Group();
  function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function sc(c, s) { return [c[0] * s, c[1] * s, c[2] * s]; }
  function pickCol() {
    var cols = [P.leafDeep, P.leaf, P.leafLight, P.leafTeal, P.fern];
    var a = cols[Math.floor(r() * cols.length)], b = cols[Math.floor(r() * cols.length)], k = r();
    return mix(a, b, k);
  }
  /* flat double-sided quad strip from a to b (XY plane, facing +Z), width w: one thread segment */
  function strip(a, b, w) {
    var dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, nx = -dy / L * w / 2, ny = dx / L * w / 2;
    var A = [a[0] + nx, a[1] + ny, a[2]], B = [a[0] - nx, a[1] - ny, a[2]], C = [b[0] + nx, b[1] + ny, b[2]], D = [b[0] - nx, b[1] - ny, b[2]];
    var pos = [].concat(A, B, C, C, B, D);
    var geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new T.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
    return geo;
  }

  /* ---- the web: hub, radial spokes, concentric rings ---- */
  var N = 16, RINGS = 7, hub = [0, -62, 0], frame = [];
  for (var j = 0; j < N; j++) {
    var th = j / N * Math.PI * 2;
    frame.push([Math.cos(th) * 72, -62 + Math.sin(th) * 62, (r() - .5) * 4]);
  }
  function at(j, k) { /* point on spoke j at ring k (k=1..RINGS), slight sag toward +Z */
    var f = k / (RINGS + 1), p = frame[(j + N) % N];
    return [hub[0] + (p[0] - hub[0]) * f, hub[1] + (p[1] - hub[1]) * f, p[2] * f + Math.sin(f * Math.PI) * 3];
  }
  var spokes = [], rings = [], drops = [];
  for (j = 0; j < N; j++) {
    spokes.push(strip(hub, frame[j], .5));
    for (var k = 1; k <= RINGS; k++) {
      rings.push(strip(at(j, k), at(j + 1, k), .35));
      if (k % 3 === 0 && r() < .5) {
        var dp = at(j, k);
        drops.push(K.part(K.ico(1.3 + r() * .5, 0), P.glowCyan, { pos: [dp[0], dp[1] - .6, dp[2] + .8], scale: [1, 1.3, 1] }));
      }
    }
  }
  var threads = [];
  for (j = 0; j < spokes.length; j++) threads.push(K.part(spokes[j], sc(P.glowCyan, .35)));
  for (j = 0; j < rings.length; j++) threads.push(K.part(rings[j], sc(P.glowTeal, .6)));
  /* frame ring (outer edge) as a brighter loop */
  for (j = 0; j < N; j++) threads.push(K.part(strip(frame[j], frame[(j + 1) % N], .6), sc(P.glowCyan, .8)));

  var webGlow = J.leafMesh(threads, r, true);
  var dewGlow = J.leafMesh(drops, r, true);
  var wg = new T.Group(); wg.add(webGlow); wg.add(dewGlow);
  wg.userData.update = function (t) { var s = 1 + .025 * Math.sin(t * 1.4); wg.scale.setScalar(s); };
  g.add(wg);

  /* ---- supporting hanging vines (dark, wet) ---- */
  var stems = [], leaves = [];
  var supports = [
    [[-84, 6, 0], [-88, -30, 2], [-80, -68, -1], [-72, -62, 0]],
    [[84, 6, 0], [88, -30, -2], [80, -68, 1], [72, -62, 0]],
    [[-8, 8, 0], [0, -4, 0], [8, 4, 0]]
  ];
  var stemCol = mix(P.bark, P.barkWet, .5);
  for (var s = 0; s < supports.length; s++) {
    var v = J.vine(supports[s], 1.1 + r() * .3, { segs: 8, radial: 4, rnd: r });
    stems.push(K.part(v.stem, stemCol, { jitter: .1 }));
  }
  /* hanging vines on the outside of the web with heart leaves */
  var hangers = [
    [[-128, 22, 4], [-134, -20, 6], [-126, -70, 4], [-132, -118, 2]],
    [[126, 22, -4], [132, -24, -6], [124, -74, -4], [130, -120, -2]],
    [[-38, 30, -10], [-44, -10, -8], [-34, -50, -12]]
  ];
  for (var h = 0; h < hangers.length; h++) {
    var hv = J.vine(hangers[h], 1.0 + r() * .3, { segs: 8, radial: 4, leafEvery: 24, leafLen: 18 + r() * 8, leafShape: 'heart', rnd: r });
    stems.push(K.part(hv.stem, stemCol, { jitter: .1 }));
    for (var q = 0; q < hv.leaves.length; q++) leaves.push(K.part(hv.leaves[q], pickCol(), { jitter: .12 }));
  }
  g.add(K.mesh(stems, r));
  g.add(J.leafMesh(leaves, r));
  return g;
} });
})();
;(function(){
(window.JungleProps = window.JungleProps || []).push({ id: 'spore_cloud', cat: 'float', size: 150, build: function (T, r) {
  var K = SkyPropKit, J = JungleKit, P = J.PAL, g = new T.Group();
  var CX = 0, CY = 78, CZ = 0;               /* centre of the dandelion seed head */
  var woodParts = [], bractParts = [], veinParts = [], strandParts = [], tipParts = [], sporeParts = [], glowParts = [];
  var glowCols = [P.glowTeal, P.glowCyan, P.glowMagenta, P.glowLime];

  /* tether: thin wet stalk hanging from the origin up to the seed head */
  var tether = J.vine([[0, 0, 0], [4, 22, 2], [-3, 48, -1], [CX, CY - 8, CZ]], 1.5, { segs: 10, radial: 5 });
  woodParts.push(K.part(tether.stem, P.barkWet, { jitter: .12 }));

  /* dark seed core with a bright inner glow */
  var core = K.ico(6.5, 1);
  woodParts.push(K.part(core, P.stoneDark, { pos: [CX, CY, CZ], jitter: .1 }));
  glowParts.push(K.part(K.ico(3.2, 0), P.glowCyan, { pos: [CX, CY + 1, CZ] }));

  /* calyx: eight leaves cupping the seed head from below, each with a glowing vein strip */
  for (var k = 0; k < 8; k++) {
    var a = k / 8 * Math.PI * 2 + r() * .3, L = 18 + r() * 8, W = L * (.42 + r() * .18);
    var lf = J.leaf(L, W, { shape: r() < .5 ? 'oval' : 'lance', segs: 6, fold: .3, droop: .4 + r() * .4, curl: .15 });
    var lean = -.7 - r() * .35;
    lf.rotateX(lean); lf.rotateY(a); lf.translate(CX, CY - 8, CZ);
    bractParts.push(K.part(lf, r() < .5 ? P.leaf : P.leafTeal, { jitter: .12 }));
    var vein = J.leaf(L * .85, W * .07, { shape: 'blade', segs: 4, fold: 0, droop: .4 });
    vein.translate(0, 0, .5); vein.rotateX(lean); vein.rotateY(a); vein.translate(CX, CY - 8, CZ);
    veinParts.push(K.part(vein, glowCols[k % 2]));
  }

  /* pappus: radial filaments, each with a tiny glowing spore tip */
  var NS = 16;
  for (var i = 0; i < NS; i++) {
    var ang = i / NS * Math.PI * 2 + r() * .15, tilt = .55 + r() * .45, len = 30 + r() * 14;
    var dx = -Math.sin(tilt) * Math.cos(ang), dy = Math.cos(tilt), dz = Math.sin(tilt) * Math.sin(ang);
    var st = K.cyl(.22, .05, len, 3); st.translate(0, len / 2, 0);
    strandParts.push(K.part(st, P.teal, { pos: [CX, CY, CZ], rot: [0, ang, -tilt], jitter: .05 }));
    var tipCol = glowCols[i % 4];
    glowParts.push(K.part(K.ico(1.1 + r() * .5, 0), tipCol, { pos: [CX + dx * len, CY + dy * len, CZ + dz * len] }));
  }

  /* drifting spores of different sizes around the seed head */
  var NP = 18;
  for (var j = 0; j < NP; j++) {
    var pa = j / NP * Math.PI * 2 + r() * .35, pr = 26 + r() * 34, py = CY + (r() - .5) * 46;
    var big = j % 6 === 0;
    var sz = big ? 6 + r() * 2.5 : 2 + r() * 4;
    var px = CX + Math.cos(pa) * pr, pz = CZ + Math.sin(pa) * pr;
    sporeParts.push(K.part(K.ico(sz, 0), r() < .5 ? P.leafTeal : P.stoneDark, { pos: [px, py, pz], rot: [r() * 3, r() * 3, 0], jitter: .15 }));
    if (j % 3 === 0) {
      glowParts.push(K.part(K.ico(sz * .42, 0), glowCols[(j + 1) % 4], { pos: [px, py, pz] }));
    }
  }

  /* build meshes */
  var coreM = K.mesh(woodParts, r);
  var bractM = J.leafMesh(bractParts, r);
  var veinM = J.leafMesh(veinParts, r, true);
  var strandM = K.mesh(strandParts, r);
  var sporeM = K.mesh(sporeParts, r);
  var glowM = K.mesh(glowParts, r, true);

  g.add(coreM); g.add(bractM); g.add(veinM); g.add(strandM); g.add(sporeM); g.add(glowM);

  /* slow bob of the glow layer and a lazy drift of the filaments; allocation-free */
  g.userData.update = function (t, dt) {
    glowM.position.y = Math.sin(t * .8) * 2.2;
    sporeM.position.y = Math.sin(t * .6 + 1.3) * 1.4;
    strandM.rotation.y = Math.sin(t * .25) * .06;
    veinM.position.y = glowM.position.y;
  };
  coreM.userData.update = g.userData.update;
  return g;
} });
})();
;(function(){
(window.JungleProps = window.JungleProps || []).push({ id: 'spore_puffballs', cat: 'ground', size: 90, build: function (T, r) {
  var K = SkyPropKit, J = JungleKit, P = J.PAL, g = new T.Group();
  var stalks = [], caps = [], flaps = [], glowParts = [], blades = [], rocks = [];
  var n = 6 + Math.floor(r() * 2);

  /* fungal puffballs: stalk, bulbous body, some split open with glowing spore clouds */
  for (var i = 0; i < n; i++) {
    var a = r() * 6.283, d = 14 + r() * 60, x = Math.cos(a) * d, z = Math.sin(a) * d;
    var s = .55 + r() * .85, h = 26 * s, cr = 12 * s, cy = h + cr * .55;
    stalks.push(K.part(K.cyl(cr * .18, cr * .3, h, 5), P.root, { pos: [x, h / 2, z], rot: [(r() - .5) * .12, 0, (r() - .5) * .12], jitter: .1 }));
    var body = [.42, .4, .3];
    if (r() < .35) body = [.5, .44, .36];
    caps.push(K.part(K.sphere(cr, 6, 4), body, { pos: [x, cy, z], scale: [1, .82, 1], jitter: .14 }));
    /* cracked open: ring of torn flaps around the top, glowing spores inside */
    if (r() < .55) {
      var nf = 5, ph = r() * 6.283;
      for (var k = 0; k < nf; k++) {
        var t = ph + k / nf * 6.283, fr = cr * .5, fh = cr * .62;
        flaps.push(K.part(K.cone(cr * .24, fh, 5), [.56, .5, .34], {
          pos: [x + Math.cos(t) * fr, cy + cr * .36, z + Math.sin(t) * fr],
          rot: [Math.sin(t) * .6, 0, -Math.cos(t) * .6], jitter: .12
        }));
      }
      var gc = r() < .5 ? P.glowCyan : P.glowLime;
      glowParts.push(K.part(K.ico(cr * .42, 0), gc, { pos: [x, cy + cr * .5, z], scale: [1, .5, 1] }));
      for (var q = 0; q < 3; q++) {
        var b = r() * 6.283, sp = cr * (.6 + r() * .5);
        glowParts.push(K.part(K.ico(cr * .09, 0), r() < .5 ? P.glowTeal : P.glowMagenta,
          { pos: [x + Math.cos(b) * sp * .6, cy + cr * (.5 + r() * .5), z + Math.sin(b) * sp * .6] }));
      }
    }
  }

  /* mossy stones at the base */
  for (var m = 0; m < 2; m++) {
    var ra = r() * 6.283, rd = 20 + r() * 50;
    rocks.push(K.part(K.rock(7 + r() * 5, r, .4), r() < .5 ? P.stoneDark : P.stone, {
      pos: [Math.cos(ra) * rd, 2, Math.sin(ra) * rd], scale: [1.2, .55, 1], rot: [0, r() * 3, 0], jitter: .12
    }));
  }

  /* grass blades and small leaves around the base, layered and colour-varied */
  var bc = [P.leafDeep, P.leaf, P.leafLight, P.fern, P.moss];
  for (var j = 0; j < 20; j++) {
    var ba = r() * 6.283, bd = 4 + r() * 60, L = 16 + r() * 26;
    var lf = J.leaf(L, 3 + r() * 3, { shape: 'blade', segs: 3, fold: .3, droop: .9 + r() * .5, curl: r() * .3 });
    lf.rotateX(-.15 - r() * .35); lf.rotateY(ba); lf.translate(Math.cos(ba) * bd, 0, Math.sin(ba) * bd);
    blades.push(K.part(lf, bc[Math.floor(r() * bc.length)], { jitter: .12 }));
  }

  g.add(K.mesh(stalks.concat(caps, rocks), r));
  if (flaps.length) g.add(K.mesh(flaps, r));
  g.add(J.leafMesh(blades, r));
  if (glowParts.length) {
    var glow = K.mesh(glowParts, r, true);
    g.add(glow);
    /* slow, allocation-free breathing pulse of the spore clouds */
    glow.userData.update = function (t) { glow.scale.setScalar(1 + .04 * Math.sin(t * 1.6)); };
  }
  return g;
} });
})();
;(function(){
/* Giant half-buried carved stone head with moss, a tree growing from its crown, glowing eyes and fruit. */
(window.JungleProps = window.JungleProps || []).push({ id: 'stone_head', cat: 'ground', size: 260, build: function (T, r) {
  var K = SkyPropKit, J = JungleKit, P = J.PAL, g = new T.Group();
  var TAU = Math.PI * 2;
  var stone = [], dark = [], moss = [], wood = [], leaves = [], vLeaves = [], veins = [], glowEyes = [], fruit = [];
  function rr(a, b) { return a + (b - a) * r(); }
  function mix(a, b) { var t = r(); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  var stoneCol = function () { return mix(P.stone, P.stoneDark); };

  /* ---- carved head: centre at ground level, so roughly half of it is sunk into the soil ---- */
  stone.push(K.part(K.sphere(60, 12, 8), stoneCol(), { pos: [0, 0, 0], scale: [.92, 1.02, .9], jitter: .1 }));
  stone.push(K.part(K.box(96, 40, 60), stoneCol(), { pos: [0, -30, 6], jitter: .1 }));              /* jaw block */
  stone.push(K.part(K.box(84, 12, 18), stoneCol(), { pos: [0, 26, 50], rot: [-.15, 0, 0], jitter: .1 })); /* brow ridge */
  stone.push(K.part(K.box(14, 34, 14), stoneCol(), { pos: [0, -2, 60], jitter: .1 }));              /* nose */
  stone.push(K.part(K.cyl(14, 14, 12, 7), stoneCol(), { pos: [-56, 4, 0], rot: [0, 0, Math.PI / 2], jitter: .1 })); /* ear discs */
  stone.push(K.part(K.cyl(14, 14, 12, 7), stoneCol(), { pos: [56, 4, 0], rot: [0, 0, Math.PI / 2], jitter: .1 }));
  stone.push(K.part(K.cyl(44, 52, 14, 8), stoneCol(), { pos: [0, 56, -2], jitter: .1 }));           /* stepped crown cap */
  /* sunk earth mound at the base */
  stone.push(K.part(K.sphere(80, 10, 5), mix(P.moss, P.root), { pos: [0, -4, 0], scale: [1.1, .22, 1.1], jitter: .12 }));

  /* dark sockets and mouth */
  var darkCol = [.03, .05, .04];
  dark.push(K.part(K.box(26, 16, 10), darkCol, { pos: [-22, 12, 51], jitter: .05 }));
  dark.push(K.part(K.box(26, 16, 10), darkCol, { pos: [22, 12, 51], jitter: .05 }));
  dark.push(K.part(K.box(40, 8, 10), darkCol, { pos: [0, -34, 54], jitter: .05 }));

  /* glowing eyes */
  glowEyes.push(K.part(K.octa(6), P.glowCyan, { pos: [-22, 12, 58], rot: [0, 0, .785], jitter: .05 }));
  glowEyes.push(K.part(K.octa(6), P.glowCyan, { pos: [22, 12, 58], rot: [0, 0, .785], jitter: .05 }));

  /* moss clumps on the head, crown and jaw */
  [[-26, 58, 24, 1.2], [34, 40, 34, 1], [4, 62, 18, 1.1], [-46, -6, 32, 1.2], [44, -18, 36, 1]].forEach(function (m) {
    moss.push(K.part(K.sphere(14, 6, 4), mix(P.moss, P.fern), { pos: [m[0], m[1], m[2]], scale: [m[3], .45, m[3]], rot: [rr(-.3, .3), rr(0, TAU), 0], jitter: .15 }));
  });

  /* ---- tree growing out of the crown: tapered, bent trunk segments with branches ---- */
  var barkCol = function () { return mix(P.bark, P.barkWet); };
  wood.push(K.part(K.cyl(10, 13, 64, 7), barkCol(), { pos: [0, 95, 0], rot: [.05, 0, .04], jitter: .1 }));
  wood.push(K.part(K.cyl(7, 10, 60, 7), barkCol(), { pos: [5, 150, -3], rot: [.18, 0, -.14], jitter: .1 }));
  wood.push(K.part(K.cyl(4.5, 7, 56, 7), barkCol(), { pos: [14, 204, -8], rot: [.28, .3, -.3], jitter: .1 }));
  wood.push(K.part(K.cyl(3, 4.5, 46, 6), P.bark, { pos: [-10, 165, 8], rot: [-.6, 0, .9], jitter: .1 }));
  wood.push(K.part(K.cyl(3, 4.5, 50, 6), P.bark, { pos: [22, 186, 6], rot: [.5, 0, -1.0], jitter: .1 }));
  wood.push(K.part(K.cyl(2.5, 4, 44, 6), P.bark, { pos: [-4, 236, -6], rot: [.3, 0, .9], jitter: .1 }));

  /* buttress roots spilling down the crown and face */
  wood.push(K.part(K.cone(12, 46, 5), P.root, { pos: [-30, 52, 26], rot: [0, 0, 1.0], jitter: .1 }));
  wood.push(K.part(K.cone(11, 42, 5), P.root, { pos: [28, 50, 24], rot: [0, 0, -.9], jitter: .1 }));
  wood.push(K.part(K.cone(10, 36, 5), P.root, { pos: [0, 48, -26], rot: [.9, 0, 0], jitter: .1 }));

  /* two vines wrapping down the face */
  var vineA = J.vine([[-14, 60, 40], [-30, 42, 56], [-28, 16, 62], [-38, -12, 56]], 2.2, { segs: 10, radial: 4 });
  var vineB = J.vine([[18, 62, 38], [32, 38, 52], [30, 10, 58], [40, -20, 46]], 2.0, { segs: 10, radial: 4 });
  wood.push(K.part(vineA.stem, P.barkWet, { jitter: .1 }));
  wood.push(K.part(vineB.stem, P.barkWet, { jitter: .1 }));

  /* moss on the trunk */
  moss.push(K.part(K.sphere(8, 5, 3), mix(P.moss, P.fern), { pos: [-8, 82, 6], scale: [1, .5, 1], jitter: .15 }));
  moss.push(K.part(K.sphere(8, 5, 3), mix(P.moss, P.fern), { pos: [10, 120, 4], scale: [1, .5, 1], jitter: .15 }));

  /* leaves on the vines */
  [[-30, 42, 56], [-28, 16, 62], [32, 38, 52], [30, 10, 58]].forEach(function (p) {
    var lg = J.leaf(26, 16, { shape: 'heart', segs: 4, droop: .8, fold: .25 });
    vLeaves.push(K.part(lg, mix(P.leafDeep, P.leafTeal), { pos: [p[0], p[1], p[2]], rot: [rr(-.5, .5), rr(0, TAU), rr(-.7, .7)], jitter: .12 }));
  });

  /* ---- canopy: layered, drooping, colour-varied leaves around the branch tips ---- */
  var centres = [[14, 210, -8, 34], [-6, 176, 8, 30], [24, 192, 6, 28], [-4, 246, -6, 30], [4, 150, 0, 22]];
  for (var i = 0; i < 26; i++) {
    var c = centres[i % centres.length], a = r() * TAU, d = Math.sqrt(r()) * c[3];
    var x = c[0] + Math.cos(a) * d, y = c[1] + rr(-12, 14), z = c[2] + Math.sin(a) * d;
    var len = rr(46, 70), shape = r() < .5 ? 'lance' : 'oval', droop = rr(.5, 1.2);
    var lg = J.leaf(len, len * rr(.32, .45), { shape: shape, segs: 4, droop: droop, fold: rr(.15, .35), curl: rr(0, .25) });
    var tilt = rr(-1.5, -.6), roll = rr(-.5, .5);
    lg.rotateX(tilt); lg.rotateY(a); lg.rotateZ(roll);           /* bake orientation: drape outward from the trunk */
    leaves.push(K.part(lg, mix(P.leafDeep, P.leafLight), { pos: [x, y, z], jitter: .12 }));
    if (i % 4 === 0) {                                             /* glowing vein strip laid on the midrib */
      var vein = J.leaf(len * .8, 2.2, { shape: 'blade', segs: 3, fold: 0, droop: droop });
      vein.translate(0, 0, 1.5); vein.rotateX(tilt); vein.rotateY(a); vein.rotateZ(roll);
      veins.push(K.part(vein, r() < .5 ? P.glowTeal : P.glowCyan, { pos: [x, y, z] }));
    }
  }

  /* glowing fruit hanging among the leaves */
  [[14, 190, -8, P.glowMagenta], [-6, 205, 10, P.glowLime], [28, 176, 4, P.glowMagenta]].forEach(function (f) {
    fruit.push(K.part(K.sphere(4.5, 6, 4), f[3], { pos: [f[0], f[1], f[2]], jitter: .05 }));
  });

  /* ---- assemble ---- */
  g.add(K.mesh(stone, r));
  g.add(K.mesh(dark, r));
  g.add(K.mesh(moss, r));
  g.add(K.mesh(wood, r));
  g.add(J.leafMesh(leaves, r));
  g.add(J.leafMesh(vLeaves, r));
  g.add(J.leafMesh(veins, r, true));
  g.add(K.mesh(fruit, r, true));
  var eyes = K.mesh(glowEyes, r, true);
  eyes.userData.update = function (t) {                      /* slow eye breathing, keeps the eyes anchored in place */
    var s = 1 + .06 * Math.sin(t * 2.2);
    eyes.scale.setScalar(s);
    eyes.position.set(0, -(s - 1) * 12, -(s - 1) * 52);
  };
  g.add(eyes);
  return g;
} });
})();
;(function(){
(window.JungleProps = window.JungleProps || []).push({ id: 'strangler_fig', cat: 'tree', size: 420, build: function (T, r) {
  var K = SkyPropKit, J = JungleKit, P = J.PAL, g = new T.Group();
  var Y = new T.Vector3(0, 1, 0), q = new T.Quaternion();
  var wood = [], leafParts = [], veinParts = [], figParts = [];
  var TOPY = 250, NS = 7, NSEG = 4, NL = 24, NF = 8, NV = 3;
  var leafCols = [P.leafDeep, P.leaf, P.leafTeal, P.fern, P.leafLight];

  function lerp3(a, b, k) { return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; }
  function pick(list) { return list[Math.min(list.length - 1, Math.floor(r() * list.length))]; }
  /* rotate geometry so its +Y axis points along dir, then move its origin to 'at' */
  function xf(geo, dir, at) { q.setFromUnitVectors(Y, dir.clone().normalize()); geo.applyQuaternion(q); geo.translate(at.x, at.y, at.z); return geo; }
  /* open-ended tapered tube between two points */
  function seg(p0, p1, ra, rb, col, jit) {
    var d = p1.clone().sub(p0), cg = new T.CylinderGeometry(rb, ra, d.length(), 6, 1, true);
    xf(cg, d, p0.clone().add(p1).multiplyScalar(.5)); wood.push(K.part(cg, col, { jitter: jit }));
  }
  /* point on strangler strand i at height fraction t: strands wind around an empty core and tighten upward */
  function strandPt(i, t) {
    var th = i / NS * Math.PI * 2 + t * 1.6 + Math.sin(i * 2.3 + t * 5) * .08;
    var R = 46 * (1 - t) + 15 * t + Math.sin(i * 1.7 + t * 9) * 2.5;
    return new T.Vector3(Math.cos(th) * R, t * TOPY, Math.sin(th) * R);
  }
  var top = new T.Vector3(0, TOPY, 0);

  /* ---- hollow lattice: 7 intertwined strangler strands, tapering, each bent in 4 segments ---- */
  for (var i = 0; i < NS; i++) {
    var sc = lerp3(P.root, P.moss, .25 + r() * .45);
    for (var k = 0; k < NSEG; k++) {
      var ra = 6.2 - k * .7;
      seg(strandPt(i, k / NSEG), strandPt(i, (k + 1) / NSEG), ra, ra - .7, sc, .16);
    }
    /* buttress flare at the soil */
    var base = strandPt(i, 0);
    var fl = K.cone(9, 16, 6);
    xf(fl, Y, new T.Vector3(base.x, 8, base.z));
    wood.push(K.part(fl, lerp3(P.root, P.bark, .4), { jitter: .14 }));
  }
  /* cross rungs that knit the strands together into a lattice */
  [.35, .7].forEach(function (t) {
    for (var j = 0; j < NS; j++) seg(strandPt(j, t), strandPt((j + 1) % NS, t), 2.6, 2.2, lerp3(P.root, P.moss, r() * .5), .12);
  });
  /* the decaying host trunk remnant visible inside the hollow */
  var host = new T.CylinderGeometry(7, 9, 190, 6, 1, true); host.translate(0, 95, 0);
  wood.push(K.part(host, P.barkWet, { jitter: .1 }));

  /* ---- crown branches out of the top of the lattice ---- */
  for (var b = 0; b < 6; b++) {
    var ba = b / 6 * Math.PI * 2 + .3;
    seg(top, new T.Vector3(Math.cos(ba) * 36, TOPY + 22 + r() * 14, Math.sin(ba) * 36), 3.2, 1.6, lerp3(P.bark, P.moss, .3), .1);
  }

  /* ---- dense leafy crown: 24 lance / oval blades, drooping, colour-varied, veins on every third ---- */
  for (var l = 0; l < NL; l++) {
    var a = l / NL * Math.PI * 2 + (r() - .5) * .3, rr = 26 + r() * 24;
    var bp = new T.Vector3(Math.cos(a) * rr, TOPY + 12 + r() * 26, Math.sin(a) * rr);
    var e = -.9 + r() * 1.3;
    var D = new T.Vector3(Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e));
    var Lf = 90 + r() * 60, Wf = Lf * (.26 + r() * .12), dp = .5 + r() * .5;
    var lf = J.leaf(Lf, Wf, { shape: r() < .3 ? 'oval' : 'lance', segs: 4, fold: .35, droop: dp, curl: (r() - .5) * .6 });
    q.setFromUnitVectors(Y, D.clone().normalize());
    lf.applyQuaternion(q); lf.translate(bp.x, bp.y, bp.z);
    leafParts.push(K.part(lf, lerp3(pick(leafCols), P.leafLight, r() * .25), { jitter: .12 }));
    /* bioluminescent midrib vein, laid just above the blade */
    if (l % 3 === 0) {
      var vn = J.leaf(Lf * .92, Wf * .12, { shape: 'blade', segs: 3, fold: 0, droop: dp });
      vn.translate(0, 0, 1.4); vn.applyQuaternion(q); vn.translate(bp.x, bp.y, bp.z);
      veinParts.push(K.part(vn, pick([P.glowTeal, P.glowCyan, P.glowLime]), {}));
    }
  }

  /* ---- aerial roots hanging from the crown to the soil ---- */
  for (var v = 0; v < NV; v++) {
    var va = v / NV * Math.PI * 2 + .7;
    var vine = J.vine([
      [Math.cos(va) * 34, TOPY - 10, Math.sin(va) * 34],
      [Math.cos(va) * 28, 150, Math.sin(va) * 28],
      [Math.cos(va) * 24, 4, Math.sin(va) * 24]
    ], 1.6, { radial: 4 });
    wood.push(K.part(vine.stem, lerp3(P.root, P.moss, .4), { jitter: .1 }));
  }

  /* ---- glowing figs hanging from the crown on short stalks ---- */
  for (var f = 0; f < NF; f++) {
    var fa = f / NF * Math.PI * 2 + r() * .5, fr = 30 + r() * 12;
    var fp = new T.Vector3(Math.cos(fa) * fr, TOPY - 14 - r() * 40, Math.sin(fa) * fr);
    seg(new T.Vector3(Math.cos(fa) * 18, TOPY - 2, Math.sin(fa) * 18), fp, 1.1, .8, P.root, 0);
    figParts.push(K.part(K.ico(3.4 + r() * 1.0, 0), pick([P.glowGold, P.glowMagenta, P.glowLime]), { pos: [fp.x, fp.y, fp.z], scale: [1, 1.25, 1], jitter: .1 }));
  }

  g.add(J.leafMesh(leafParts, r));
  if (veinParts.length) g.add(J.leafMesh(veinParts, r, true));
  g.add(K.mesh(wood, r));
  var figMesh = K.mesh(figParts, r, true);
  figMesh.userData.update = function (t) { figMesh.rotation.y = Math.sin(t * .4) * .04; };
  g.add(figMesh);
  return g;
} });
})();
;(function(){
/* Elephant-ear taro patch: 8-12 enormous heart leaves on tall stems, teal dew-glow rims, glowing veins and dew beads. */
(window.JungleProps = window.JungleProps || []).push({ id: 'taro_patch', cat: 'ground', size: 300, build: function (T, r) {
  var K = SkyPropKit, J = JungleKit, P = J.PAL, g = new T.Group();
  var leafP = [], rimP = [], veinP = [], stemP = [], beadP = [];
  var Y = new T.Vector3(0, 1, 0);
  function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  var N = 8 + Math.floor(r() * 5); /* 8..12 plants */
  for (var i = 0; i < N; i++) {
    var a = (i / N) * Math.PI * 2 + (r() - .5) * .5, R = 8 + r() * 40, H = 170 + r() * 70, lean = .08 + r() * .18;
    var bp = new T.Vector3(Math.sin(a) * R, 0, Math.cos(a) * R);
    var e = new T.Euler(Math.cos(a) * lean, 0, -Math.sin(a) * lean);
    var d = Y.clone().applyEuler(e);
    var top = bp.clone().addScaledVector(d, H);
    var center = bp.clone().addScaledVector(d, H / 2);
    /* tapered open-ended stem, 6 radial segments, mottled fern/leaf-deep colour */
    stemP.push(K.part(new T.CylinderGeometry(1.6, 3, H, 6, 1, true), mix(P.fern, P.leafDeep, r() * .5),
      { pos: [center.x, center.y, center.z], rot: [e.x, e.y, e.z], jitter: .1 }));

    /* leaf transform: tilt outward and down, then face away from the patch centre; attach at stem top */
    var L = 150 + r() * 60, droop = .8 + r() * .4, curl = (r() - .5) * .4, thX = -(1.0 + r() * .4), phi = a + Math.PI;
    var M = new T.Matrix4().makeTranslation(top.x, top.y, top.z)
      .multiply(new T.Matrix4().makeRotationY(phi))
      .multiply(new T.Matrix4().makeRotationX(thX));

    var lf = J.leaf(L, L * .86, { shape: 'heart', segs: 7, fold: .35, droop: droop, curl: curl });
    lf.applyMatrix4(M);
    leafP.push(K.part(lf, mix(P.leafDeep, P.leafLight, .25 + r() * .7), { jitter: .12 }));

    /* teal dew-glow rim: same silhouette, slightly larger and behind the leaf, so only its edge shows */
    var rim = J.leaf(L * 1.0, L * .86 * 1.06, { shape: 'heart', segs: 7, fold: .35, droop: droop, curl: curl });
    rim.translate(0, 0, -1.5); rim.applyMatrix4(M);
    rimP.push(K.part(rim, P.glowTeal));

    /* glowing midrib vein laid just above the blade surface */
    var vein = J.leaf(L, 3, { shape: 'blade', segs: 6, fold: 0, droop: droop, curl: 0 });
    vein.translate(0, 0, 1.2); vein.applyMatrix4(M);
    veinP.push(K.part(vein, P.glowCyan));

    /* one dew bead on the leaf */
    var t = .45 + r() * .3;
    var y = L * t * Math.cos(droop * t * t * .5), z = -L * t * Math.sin(droop * t * t * .6);
    var bead = new T.Vector3((r() - .5) * L * .25, y, z + 2.5).applyMatrix4(M);
    beadP.push(K.part(K.ico(1.3 + r() * .6, 0), P.glowTeal, { pos: [bead.x, bead.y, bead.z] }));
  }
  /* corm: squashed rock-like base at the ground */
  var corm = [K.part(K.ico(7, 0), P.root, { pos: [0, 3, 0], scale: [1, .45, 1], jitter: .15 })];

  g.add(J.leafMesh(leafP, r));
  g.add(J.leafMesh(rimP.concat(veinP, beadP), r, true));
  g.add(K.mesh(stemP.concat(corm), r));
  return g;
} });
})();
;(function(){
(window.JungleProps = window.JungleProps || []).push({ id: 'tree_fern', cat: 'ground', size: 520, build: function (T, r) {
  var K = SkyPropKit, J = JungleKit, P = J.PAL, g = new T.Group();
  var Y = new T.Vector3(0, 1, 0), q = new T.Quaternion();
  var wood = [], frondParts = [], fiddle = [], spores = [];
  var leafCols = [P.leafDeep, P.leaf, P.leafTeal, P.fern, P.leafLight];

  function lerp3(a, b, k) { return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; }
  function pick(list) { return list[Math.min(list.length - 1, Math.floor(r() * list.length))]; }
  /* rotate geometry so its +Y axis points along dir, then move it so its origin sits at 'at' */
  function orient(geo, dir, at) {
    q.setFromUnitVectors(Y, dir.clone().normalize()); geo.applyQuaternion(q); geo.translate(at.x, at.y, at.z); return geo;
  }

  /* ---- shaggy fibrous trunk: 5 stacked, slightly bent open cylinders, tapering ---- */
  var cur = new T.Vector3(0, 0, 0), SEG = 5, H = 80;
  for (var i = 0; i < SEG; i++) {
    var rb = 22 - i * 1.3, rt = 22 - (i + 1) * 1.3;
    var rx = (r() - .5) * .12, rz = (r() - .5) * .12;
    var dir = new T.Vector3(-Math.sin(rz), Math.cos(rz) * Math.cos(rx), Math.cos(rz) * Math.sin(rx)).normalize();
    var tg = new T.CylinderGeometry(rt, rb, H, 7, 1, true);
    orient(tg, dir, cur.clone().addScaledVector(dir, H / 2));
    var tcol = i < 2 ? lerp3(P.bark, P.moss, .45) : lerp3(P.bark, P.barkWet, r() * .7);
    wood.push(K.part(tg, tcol, { jitter: .15 }));
    cur.addScaledVector(dir, H);
  }
  var top = cur.clone();

  /* shaggy fibre strands hanging off the trunk */
  for (var s = 0; s < 14; s++) {
    var tt = .08 + r() * .85, ang = r() * Math.PI * 2, R = 22 - tt * 6.5 - 1;
    var sp = new T.Vector3(Math.cos(ang) * R, tt * 400, Math.sin(ang) * R);
    var sdir = new T.Vector3(Math.cos(ang), .5, Math.sin(ang));
    var cg = K.cone(2.6 + r() * 1.2, 36 + r() * 40, 4);
    orient(cg, sdir, sp.addScaledVector(sdir.clone().normalize(), 10));
    wood.push(K.part(cg, lerp3(P.root, P.moss, r() * .5), { jitter: .18 }));
  }
  /* four buttress roots flaring into the soil */
  for (var b = 0; b < 4; b++) {
    var ba = b / 4 * Math.PI * 2 + .4, bd = new T.Vector3(Math.cos(ba), -.5, Math.sin(ba));
    var bg = K.cone(16, 40, 6);
    orient(bg, bd, new T.Vector3(Math.cos(ba) * 12, 22, Math.sin(ba) * 12));
    wood.push(K.part(bg, lerp3(P.root, P.bark, .4), { jitter: .14 }));
  }

  /* ---- crown: 11 arching fronds built from J.leaf blades on a 3-piece curved rachis ---- */
  var NF = 11;
  for (var f = 0; f < NF; f++) {
    var a = f / NF * Math.PI * 2 + (r() - .5) * .35, L = 150 + r() * 60, drop = .4 + r() * .25, upv = .05 + r() * .3;
    var col = pick(leafCols), M = new T.Matrix4().makeRotationY(-a);
    M.setPosition(top.x, top.y, top.z);
    /* point on rachis in frond-local frame: x outward, y up, z sideways */
    var fp = function (t) { return new T.Vector3(L * t * .96, L * (upv * t - drop * t * t), 0); };
    for (var c = 0; c < 3; c++) {
      var p0 = fp(c / 3), p1 = fp((c + 1) / 3), seg = p1.clone().sub(p0);
      var rg = new T.CylinderGeometry(2.2 - c * .5, 2.6 - c * .5, seg.length(), 3, 1, true);
      orient(rg, seg, p0.clone().add(p1).multiplyScalar(.5));
      rg.applyMatrix4(M);
      frondParts.push(K.part(rg, lerp3(P.leafDeep, P.moss, .5), { jitter: .08 }));
    }
    var leaflet = function (t, sd) {
      var ll = L * .34 * (1 - .5 * t) * (sd === 0 ? .7 : 1);
      var lf = J.leaf(ll, ll * .2, { shape: 'blade', segs: 2, fold: .3, droop: .65, curl: .1 });
      var D = sd === 0 ? new T.Vector3(.8, -.3, 0) : new T.Vector3(.6, -.5, sd * .8);
      orient(lf, D, fp(t));
      lf.applyMatrix4(M);
      frondParts.push(K.part(lf, lerp3(pick(leafCols), col, r() * .5), { jitter: .12 }));
    };
    var pairs = [.2, .4, .6, .8];
    for (var pI = 0; pI < pairs.length; pI++) { leaflet(pairs[pI], -1); leaflet(pairs[pI], 1); }
    leaflet(.97, 0);
  }

  /* ---- uncurling fiddlehead tips at the crown, glowing lime ---- */
  for (var h = 0; h < 5; h++) {
    var hb = h / 5 * Math.PI * 2 + r(), hl = 30 + r() * 10;
    var fg = J.leaf(hl, hl * .4, { shape: 'oval', segs: 3, fold: .7, curl: 1.1, droop: -.4 });
    orient(fg, new T.Vector3(Math.cos(hb) * .5, 1, Math.sin(hb) * .5), new T.Vector3(top.x + Math.cos(hb) * 6, top.y + 14, top.z + Math.sin(hb) * 6));
    fiddle.push(K.part(fg, P.glowLime, { jitter: .06 }));
  }

  /* ---- bioluminescent spore beads on the trunk ---- */
  for (var k = 0; k < 6; k++) {
    var sa = r() * Math.PI * 2, sy = 120 + r() * 260;
    var sg = K.ico(2.2, 0);
    sg.translate(Math.cos(sa) * 21, sy, Math.sin(sa) * 21);
    spores.push(K.part(sg, P.glowCyan, { jitter: .05 }));
  }

  g.add(J.leafMesh(frondParts, r));
  g.add(K.mesh(wood, r));
  g.add(J.leafMesh(fiddle, r, true));
  g.add(K.mesh(spores, r, true));
  return g;
} });
})();
;(function(){
(window.JungleProps = window.JungleProps || []).push({ id: 'vine_curtain', cat: 'hang', size: 170, build: function (T, r) {
  var K = SkyPropKit, J = JungleKit, P = J.PAL, g = new T.Group();
  var N = 10, W = 120, leaves = [], stems = [], buds = [];
  var leafCols = [P.leafDeep, P.leaf, P.leafLight, P.leafTeal, P.fern];
  function pickCol() {
    var a = leafCols[Math.floor(r() * leafCols.length)], b = leafCols[Math.floor(r() * leafCols.length)], k = r();
    return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  }
  for (var i = 0; i < N; i++) {
    var x = -W / 2 + W * (i / (N - 1)) + (r() - .5) * 10, z = (r() - .5) * 14;
    var H = 130 + r() * 40, sw = (8 + r() * 10) * (r() < .5 ? -1 : 1);
    var pts = [
      [x, 2, z],
      [x + sw * .6, -H * .33, z + (r() - .5) * 10],
      [x - sw * .4, -H * .66, z + (r() - .5) * 10],
      [x + sw * .3, -H, z + (r() - .5) * 6]
    ];
    var curve = new T.CatmullRomCurve3(pts.map(function (a) { return new T.Vector3(a[0], a[1], a[2]); }));
    var L = curve.getLength();
    /* stem tube + heart leaves every L/5.5 (gives 4 leaves per liana) */
    var v = J.vine(pts, 1.5 + r() * .6, { segs: 8, radial: 4, leafEvery: L / 5.5, leafLen: 20 + r() * 10, leafShape: 'heart', rnd: r });
    stems.push(K.part(v.stem, [.05, .13, .08], { jitter: .1 }));
    for (var j = 0; j < v.leaves.length; j++) leaves.push(K.part(v.leaves[j], pickCol(), { jitter: .12 }));
    /* glowing bud at the tip */
    var tip = curve.getPointAt(1);
    buds.push(K.part(K.octa(2.6 + r() * .6), r() < .5 ? P.glowCyan : P.glowLime, { pos: [tip.x, tip.y - 3, tip.z], scale: [.8, 1.5, .8] }));
  }
  g.add(K.mesh(stems, r));
  g.add(J.leafMesh(leaves, r));
  var bm = J.leafMesh(buds, r, true);
  bm.userData.update = function (t) { bm.scale.setScalar(1 + .04 * Math.sin(t * 1.6)); };
  g.add(bm);
  return g;
} });
})();
