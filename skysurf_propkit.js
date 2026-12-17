/* SkyPropKit: helpers for scenery props. Classic script, needs global THREE. */
(function (root) {
  var T = root.THREE, Kit = {};
  var _m = null, _g = null;
  Kit.PAL = { peach: [1, .72, .6], rose: [1, .56, .64], violet: [.54, .44, .82], deepViolet: [.24, .16, .43], gold: [1, .82, .48], cream: [1, .95, .86], teal: [.5, .84, .82], grass: [.61, .82, .54], stone: [.78, .7, .72], dark: [.2, .15, .28], white: [1, 1, 1] };
  /* shared lit material that reads the 'color' vertex attribute */
  Kit.mat = function () { return _m || (_m = new T.MeshStandardMaterial({ vertexColors: true, roughness: .75, metalness: .05, flatShading: true })); };
  /* unlit glowing material (colour * intensity) for lamps, windows, crystals */
  Kit.glowMat = function () { return _g || (_g = new T.MeshBasicMaterial({ vertexColors: true, fog: true })); };
  /* part(geo, color[r,g,b], {pos:[x,y,z], rot:[x,y,z], scale:[x,y,z]|n}) -> descriptor */
  Kit.part = function (geo, color, o) { o = o || {}; return { geo: geo, color: color || [1, 1, 1], pos: o.pos || [0, 0, 0], rot: o.rot || [0, 0, 0], scale: o.scale == null ? [1, 1, 1] : (typeof o.scale === 'number' ? [o.scale, o.scale, o.scale] : o.scale), jitter: o.jitter || 0 }; };
  /* merge(parts, rnd) -> BufferGeometry (non-indexed, position+normal+color). jitter adds per-vertex colour variation */
  Kit.merge = function (parts, rnd) {
    rnd = rnd || Math.random;
    var pos = [], nor = [], col = [], m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), v = new T.Vector3(), nv = new T.Vector3(), nm = new T.Matrix3(), s = new T.Vector3(), p = new T.Vector3();
    parts.forEach(function (pt) {
      var g = pt.geo.index ? pt.geo.toNonIndexed() : pt.geo; if (!g.attributes.normal) g.computeVertexNormals();
      e.set(pt.rot[0], pt.rot[1], pt.rot[2]); q.setFromEuler(e); p.set(pt.pos[0], pt.pos[1], pt.pos[2]); s.set(pt.scale[0], pt.scale[1], pt.scale[2]); m.compose(p, q, s); nm.getNormalMatrix(m);
      var P = g.attributes.position, N = g.attributes.normal, base = pt.color, jit = pt.jitter, k, tri = [0, 0, 0];
      for (var i = 0; i < P.count; i++) {
        v.fromBufferAttribute(P, i).applyMatrix4(m); nv.fromBufferAttribute(N, i).applyMatrix3(nm).normalize();
        pos.push(v.x, v.y, v.z); nor.push(nv.x, nv.y, nv.z);
        if (i % 3 === 0) { k = 1 + (rnd() - .5) * 2 * jit; }
        var shade = .78 + .22 * Math.max(0, nv.y); /* cheap baked sky-light so undersides read darker */
        col.push(Math.min(2, base[0] * k * shade), Math.min(2, base[1] * k * shade), Math.min(2, base[2] * k * shade));
      }
    });
    var out = new T.BufferGeometry();
    out.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); out.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); out.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    out.computeBoundingSphere(); return out;
  };
  /* mesh(parts, rnd, glow) -> Mesh */
  Kit.mesh = function (parts, rnd, glow) { var mm = new T.Mesh(Kit.merge(parts, rnd), glow ? Kit.glowMat() : Kit.mat()); mm.frustumCulled = true; return mm; };
  /* small geometry shortcuts with low segment counts */
  Kit.box = function (w, h, d) { return new T.BoxGeometry(w, h, d); };
  Kit.cyl = function (rt, rb, h, seg) { return new T.CylinderGeometry(rt, rb, h, seg || 8); };
  Kit.cone = function (r, h, seg) { return new T.ConeGeometry(r, h, seg || 8); };
  Kit.sphere = function (r, ws, hs) { return new T.SphereGeometry(r, ws || 8, hs || 6); };
  Kit.ico = function (r, d) { return new T.IcosahedronGeometry(r, d || 0); };
  Kit.octa = function (r) { return new T.OctahedronGeometry(r, 0); };
  Kit.torus = function (r, t, rs, ts) { return new T.TorusGeometry(r, t, rs || 6, ts || 16); };
  Kit.plane = function (w, h) { return new T.PlaneGeometry(w, h); };
  /* rock-like blob: icosahedron with seeded vertex noise */
  Kit.rock = function (r, rnd, rough) { var g = new T.IcosahedronGeometry(r, 1), P = g.attributes.position; for (var i = 0; i < P.count; i++) { var k = 1 + (rnd() - .5) * (rough == null ? .35 : rough); P.setXYZ(i, P.getX(i) * k, P.getY(i) * k, P.getZ(i) * k); } g.computeVertexNormals(); return g; };
  /* floating-island base: flat-ish top, tapering rocky underside. returns parts[] (top at y=0) */
  Kit.islandBase = function (R, depth, rnd, topCol, rockCol) {
    var top = Kit.cyl(R, R * .94, R * .12, 12), under = Kit.cone(R * .94, depth, 10);
    return [Kit.part(top, topCol || Kit.PAL.grass, { pos: [0, -R * .06, 0], jitter: .08 }), Kit.part(under, rockCol || Kit.PAL.stone, { pos: [0, -R * .12 - depth / 2, 0], rot: [Math.PI, 0, 0], jitter: .12 })];
  };
  /* mulberry32 seeded rng */
  Kit.rng = function (seed) { var a = seed >>> 0; return function () { a |= 0; a = a + 0x6D2B79F5 | 0; var t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
  root.SkyPropKit = Kit;
  root.SkyProps = root.SkyProps || [];
})(typeof window !== 'undefined' ? window : globalThis);
