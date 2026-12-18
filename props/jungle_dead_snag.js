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
