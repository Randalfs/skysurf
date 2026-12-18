/* Drifting winged seed pods: helicopter seeds with leaf-blade wings, veins glowing, slow spin. */
(window.JungleProps = window.JungleProps || []).push({ id: 'seed_pods', cat: 'float', size: 3, build: function (T, r) {
  var K = SkyPropKit, J = JungleKit, P = J.PAL, g = new T.Group();
  var bodies = [], wings = [], glow = [];
  var n = 8;
  function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  for (var i = 0; i < n; i++) {
    var ang = i / n * 6.2832 + r() * .5, rad = .35 + r() * 1.0;
    var px = Math.cos(ang) * rad, pz = Math.sin(ang) * rad, py = 1.2 + r() * 1.4;
    var tilt = .2 + r() * .25, spin = (r() - .5) * .5;

    /* pod body: dark seed case with leaf-green colour variation */
    bodies.push(K.part(K.sphere(.22, 8, 6), mix(P.leafDeep, P.leaf, r()), { pos: [px, py, pz], scale: [.8, 1.25, .8], jitter: .1 }));
    /* short stalk above the pod */
    bodies.push(K.part(K.cyl(.015, .025, .25, 4), P.fern, { pos: [px, py + .4, pz], jitter: .08 }));
    /* glowing tip at the pod bottom */
    glow.push(K.part(K.sphere(.06, 6, 4), P.glowCyan, { pos: [px, py - .27, pz] }));

    for (var s = 0; s < 2; s++) {
      var a = ang + s * Math.PI + spin;
      /* wing: oval leaf blade, lying horizontal (rotateX maps blade Y to -Z, face to +Y), V-folded, lifted slightly */
      var lf = J.leaf(1.1 + r() * .25, .42, { shape: 'oval', segs: 4, fold: .35, droop: .2, curl: .1 });
      lf.rotateX(-Math.PI / 2 + tilt); lf.rotateY(a); lf.translate(px, py + .3, pz);
      wings.push(K.part(lf, mix(P.leafLight, P.leafTeal, r()), { jitter: .12 }));

      /* glowing midrib vein laid on the upper surface of the wing */
      var vf = J.leaf(1.0, .05, { shape: 'blade', segs: 3, fold: 0, droop: .2 });
      vf.translate(0, 0, .03);
      vf.rotateX(-Math.PI / 2 + tilt); vf.rotateY(a); vf.translate(px, py + .3, pz);
      glow.push(K.part(vf, r() < .5 ? P.glowLime : P.glowTeal));
    }
  }
  var wingMesh = J.leafMesh(wings, r);
  var bodyMesh = K.mesh(bodies, r);
  var glowMesh = J.leafMesh(glow, r, true);
  /* slow spin: every mesh rotates about the shared Y axis so the cluster turns as one */
  var spinFn = function (t) { this.rotation.y = t * .15; };
  wingMesh.userData.update = spinFn; bodyMesh.userData.update = spinFn; glowMesh.userData.update = spinFn;
  g.add(wingMesh); g.add(bodyMesh); g.add(glowMesh);
  return g;
} });
