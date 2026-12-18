(window.JungleProps = window.JungleProps || []).push({ id: 'sample_monstera', cat: 'ground', size: 400, build: function (T, r) {
  var K = SkyPropKit, J = JungleKit, P = J.PAL, g = new T.Group(), leaves = [], stems = [];
  for (var i = 0; i < 9; i++) {
    var a = i / 9 * 6.28 + r() * .4, L = 160 + r() * 90, lg = J.leaf(L, L * .8, { shape: 'heart', holes: 4, droop: .9, fold: .2, segs: 9 });
    lg.rotateX(-.5 - r() * .4); lg.translate(0, 120 + r() * 80, 0); lg.rotateY(a);
    leaves.push(K.part(lg, r() < .5 ? P.leaf : P.leafLight, { jitter: .12 }));
    stems.push(K.part(K.cyl(3, 5, 150, 5), P.fern, { pos: [Math.sin(a) * 30, 70, Math.cos(a) * 30], rot: [Math.cos(a) * .4, 0, -Math.sin(a) * .4] }));
  }
  g.add(J.leafMesh(leaves, r)); g.add(K.mesh(stems, r)); return g; } });
