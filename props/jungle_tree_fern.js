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
