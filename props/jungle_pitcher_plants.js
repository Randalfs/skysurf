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
