(window.JungleProps = window.JungleProps || []).push({ id: 'glow_lanterns', cat: 'hang', size: 320, build: function (T, r) {
  var K = SkyPropKit, J = JungleKit, P = J.PAL, g = new T.Group();
  var leaves = [], stems = [], topLeaves = [], glowLeaves = [], pods = [], seedPods = [];
  var N = 4;
  for (var i = 0; i < N; i++) {
    var a = i / N * 6.28 + r() * .5, R = 14 + r() * 18, x0 = Math.cos(a) * R, z0 = Math.sin(a) * R, L = 250 + r() * 60;
    var pts = [
      [x0 * .2, 0, z0 * .2],
      [x0 * .8, -L * .3, z0 * .8],
      [x0 * 1.1 + (r() - .5) * 12, -L * .65, z0 * 1.1],
      [x0 * 1.3, -L, z0 * 1.3]
    ];
    var v = J.vine(pts, 1.1 + r() * .4, { segs: 14, radial: 5, leafEvery: 42, leafLen: 34, leafShape: 'lance', rnd: r });
    stems.push(K.part(v.stem, P.fern, { jitter: .1 }));
    for (var k = 0; k < v.leaves.length; k++) {
      leaves.push(K.part(v.leaves[k], r() < .5 ? P.leaf : P.leafTeal, { jitter: .12 }));
    }
    /* layered cluster of broad blades at the top of each stem */
    var tl = J.leaf(60 + r() * 30, 30 + r() * 8, { shape: 'lance', segs: 6, droop: .8, fold: .3 });
    tl.rotateX(-1.2 - r() * .4); tl.rotateY(a); tl.translate(0, 4, 0);
    topLeaves.push(K.part(tl, r() < .5 ? P.leafLight : P.leaf, { jitter: .1 }));
    /* thin glowing vein strip laid along the top leaf midrib */
    var gl = J.leaf(40, 3, { shape: 'blade', segs: 3, droop: .5 });
    gl.rotateX(-1.2); gl.rotateY(a); gl.translate(0, 4, 0);
    glowLeaves.push(K.part(gl, P.glowTeal, {}));
    /* bioluminescent seed pods: small one mid-stem, big one at the tip */
    seedPods.push(K.part(K.ico(6, 0), i % 2 ? P.glowMagenta : P.glowCyan, { pos: pts[1], scale: [.9, 1.4, .9] }));
    pods.push(K.part(K.ico(7, 1), i % 2 ? P.glowCyan : P.glowMagenta, { pos: [pts[3][0], pts[3][1] - 6, pts[3][2]], scale: [.8, 1.6, .8] }));
  }
  g.add(J.leafMesh(leaves, r));
  g.add(J.leafMesh(topLeaves, r));
  g.add(K.mesh(stems, r));
  g.add(J.leafMesh(glowLeaves, r, true));
  var podMesh = K.mesh(pods.concat(seedPods), r, true);
  podMesh.userData.update = function (t) { this.rotation.z = Math.sin(t * .7) * .03; };
  g.add(podMesh);
  return g;
} });
