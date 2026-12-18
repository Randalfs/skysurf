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
