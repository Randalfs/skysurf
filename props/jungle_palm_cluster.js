/* palm_cluster: three slender palms of different heights leaning outward, feathery layered fronds, glowing veins and pods */
(function () {
  (window.JungleProps = window.JungleProps || []).push({ id: 'palm_cluster', cat: 'tree', size: 9, build: function (T, r) {
    var K = SkyPropKit, J = JungleKit, P = J.PAL, g = new T.Group();
    var Y = new T.Vector3(0, 1, 0), X = new T.Vector3(1, 0, 0), ONE = new T.Vector3(1, 1, 1);
    var wood = [], leaves = [], glowV = [], glowP = [];
    function mix(a, b, k) { return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k]; }
    function mat(p, q) { return new T.Matrix4().compose(p, q, ONE); }
    function put(list, geo, m, col, jit) { geo.applyMatrix4(m); list.push(K.part(geo, col, { jitter: jit || 0 })); }
    /* open tube bent like J.frond's rachis: y = sin(PI/2 - a/2)*y, z sags outward by y*sin(a/2), a = arch*t*1.4 */
    function bentTube(len, arch, rTop, rBot) {
      var bend = function (t) { var a = arch * t * 1.4; return { y: Math.sin(Math.PI / 2 - a * .5) * len * t, z: -len * t * Math.sin(a * .5) }; };
      var geo = new T.CylinderGeometry(rTop, rBot, len, 4, 3, true); geo.translate(0, len / 2, 0);
      var Pa = geo.attributes.position;
      for (var i = 0; i < Pa.count; i++) { var b = bend(Pa.getY(i) / len); Pa.setXYZ(i, Pa.getX(i), b.y, Pa.getZ(i) + b.z); }
      geo.computeVertexNormals(); return { geo: geo, bend: bend };
    }
    function frond(Mf, len, arch) {
      var n = 5, rt = bentTube(len, arch, .012, .03);
      put(leaves, rt.geo, Mf, P.fern, .08);
      var vein = bentTube(len * 1.01, arch, .005, .012);
      put(glowV, vein.geo, Mf, P.glowTeal, 0);
      for (var i = 0; i < n; i++) {
        var t = (i + 1) / (n + 1), b = rt.bend(t);
        for (var sd = -1; sd <= 1; sd += 2) {
          var ll = len * .55 * (1 - .6 * t), lg = J.leaf(ll, ll * .2, { shape: 'blade', segs: 2, fold: .15, droop: .6 });
          var ml = mat(new T.Vector3(0, b.y, b.z), new T.Quaternion().setFromEuler(new T.Euler(-arch * t * 1.4 * .6, 0, sd * (1.25 - t * .3))));
          put(leaves, lg, new T.Matrix4().multiplyMatrices(Mf, ml), mix(P.leafDeep, P.leafLight, r() * .9), .12);
        }
      }
    }
    var palms = [
      { x: 0, z: 0, h: 9, lean: .08, az: r() * 6.28, glow: P.glowCyan },
      { x: -2.3, z: 1.2, h: 7, lean: .22, az: Math.atan2(-2.3, 1.2), glow: P.glowMagenta },
      { x: 2.1, z: -.9, h: 6, lean: .26, az: Math.atan2(2.1, -.9), glow: P.glowLime }
    ];
    palms.forEach(function (p) {
      var base = new T.Vector3(p.x, 0, p.z), D = new T.Vector3(Math.sin(p.lean) * Math.sin(p.az), Math.cos(p.lean), Math.sin(p.lean) * Math.cos(p.az));
      var segs = 5, hs = p.h / segs, qC = new T.Quaternion(), cur = base.clone();
      for (var i = 0; i < segs; i++) {
        D.x += (r() - .5) * .05; D.normalize();
        var top = .3 - i * .03, q = new T.Quaternion().setFromUnitVectors(Y, D);
        var c = cur.clone().addScaledVector(D, hs / 2);
        put(wood, new T.CylinderGeometry(top, top + .05, hs * 1.02, 7, 1, true), mat(c, q), mix(P.bark, P.barkWet, i / segs), .1);
        cur.addScaledVector(D, hs); qC.copy(q);
      }
      /* buttress roots: flattened cones splaying out at the base */
      for (var k = 0; k < 3; k++) {
        var ra = p.az + k * 2.094 + (r() - .5) * .4, out = new T.Vector3(Math.sin(ra), .25, Math.cos(ra)).normalize();
        var qr = new T.Quaternion().setFromUnitVectors(Y, out);
        put(wood, new T.ConeGeometry(.42, .9, 6), mat(base.clone().addScaledVector(out, .45), qr), mix(P.root, P.stone, r() * .5), .14);
      }
      /* feathery crown: three fronds per palm, spread around the trunk tip */
      for (var f = 0; f < 3; f++) {
        var fa = p.az + f * 2.094 + (r() - .5) * .7, tilt = (r() - .5) * .35;
        var qf = qC.clone().multiply(new T.Quaternion().setFromAxisAngle(Y, fa)).multiply(new T.Quaternion().setFromAxisAngle(X, tilt));
        frond(mat(cur, qf), 2.4 + r() * .6, .9 + r() * .3);
      }
      /* bioluminescent spore pods in the crown */
      for (var s = 0; s < 2; s++) {
        var po = cur.clone().add(new T.Vector3((r() - .5) * .5, -.1 - r() * .3, (r() - .5) * .5));
        put(glowP, new T.IcosahedronGeometry(.13, 0), mat(po, new T.Quaternion()), p.glow, .1);
      }
    });
    g.add(J.leafMesh(leaves, r));
    g.add(K.mesh(wood, r));
    g.add(J.leafMesh(glowV, r, true));
    g.add(K.mesh(glowP, r, true));
    return g;
  } });
})();
