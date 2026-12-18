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
