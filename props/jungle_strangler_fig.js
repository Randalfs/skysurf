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
