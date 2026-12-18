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
