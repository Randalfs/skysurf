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
