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
