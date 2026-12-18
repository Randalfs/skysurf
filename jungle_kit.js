/* JungleKit: real leaf / frond / vine geometry for jungle props. Classic script, needs THREE + SkyPropKit.
   All generators return BufferGeometry with position+normal(+color via Kit.part colouring). Leaves are smooth-shaded
   and double-sided (use Kit.leafMesh / JungleKit.leafMesh, NOT Kit.mesh, for foliage).
   Leaf local frame: base at origin, blade grows along +Y, faces +Z (upper surface), width along X. */
(function (root) {
  var T = root.THREE, SK = root.SkyPropKit, J = {};
  var _lm = null, _lg = null;
  /* smooth, double-sided, slightly glossy foliage material reading vertex colours; wind sway in the vertex shader */
  J.uT = { value: 0 };
  J.leafMat = function () {
    if (_lm) return _lm;
    _lm = new T.MeshStandardMaterial({ vertexColors: true, roughness: .55, metalness: 0, side: T.DoubleSide });
    _lm.onBeforeCompile = function (s) {
      s.uniforms.uJT = J.uT;
      s.vertexShader = 'uniform float uJT;\n' + s.vertexShader.replace('#include <begin_vertex>',
        '#include <begin_vertex>\n{ vec4 wp = modelMatrix * vec4(transformed,1.0); float k = clamp(transformed.y*0.004,0.0,1.0)*color.g;\n' +
        ' transformed.x += sin(uJT*1.3 + wp.x*0.004 + wp.z*0.003)*k*6.0; transformed.z += cos(uJT*1.1 + wp.z*0.004)*k*4.0; }');
    };
    return _lm;
  };
  /* bioluminescent glow foliage (vein-lit leaves, glowing pods) */
  J.leafGlowMat = function () { return _lg || (_lg = new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, fog: true })); };
  /* leafMesh(parts, rnd, glow) — smooth normals, double sided */
  J.leafMesh = function (parts, rnd, glow) {
    var g = SK.merge(parts, rnd); g.computeVertexNormals();
    var m = new T.Mesh(g, glow ? J.leafGlowMat() : J.leafMat()); m.frustumCulled = true; return m;
  };

  /* leaf(len, width, o): a single leaf blade.
     o.shape: 'lance' (default) | 'heart' (monstera/taro) | 'oval' | 'blade' (long grass/palm leaflet) | 'round' (lily pad)
     o.segs: lengthwise segments (default 8), o.fold: V-fold along the midrib (0..0.6), o.droop: tip bend down (radians-ish, 0..1.5),
     o.curl: sideways twist (0..0.6), o.holes: monstera splits count (heart only, 0..6), o.cols: [base,tip] colours to lerp (optional) */
  J.leaf = function (len, width, o) {
    o = o || {}; var segs = o.segs || 8, sh = o.shape || 'lance', fold = o.fold == null ? .25 : o.fold, droop = o.droop == null ? .5 : o.droop, curl = o.curl || 0;
    var holes = sh === 'heart' ? (o.holes || 0) : 0;
    function wAt(t) { /* half-width profile 0..1 along blade */
      if (sh === 'heart') return Math.sin(Math.PI * Math.pow(t, .8)) * (t < .12 ? .7 + t * 2.5 : 1);
      if (sh === 'oval') return Math.sin(Math.PI * t);
      if (sh === 'round') return Math.sqrt(Math.max(0, 1 - Math.pow(2 * t - 1, 2)));
      if (sh === 'blade') return Math.min(1, t * 6) * (1 - Math.pow(t, 3)) * .9 + .02;
      return Math.sin(Math.PI * Math.pow(t, .7)) * (1 - t * .15);
    }
    var cols = 5, pos = [], nor = [], col = [], idx = [];
    var cA = o.cols ? o.cols[0] : null, cB = o.cols ? o.cols[1] : null;
    for (var i = 0; i <= segs; i++) {
      var t = i / segs, hw = wAt(t) * width * .5, bend = droop * t * t, y = Math.sin(bend) * 0 + len * t * Math.cos(bend * .5), z = -len * t * Math.sin(bend * .6);
      for (var j = 0; j < cols; j++) {
        var u = j / (cols - 1) * 2 - 1; /* -1..1 across */
        if (holes && Math.abs(u) > .55 && i > 1 && i < segs - 1 && (i % 2 === 0)) u *= .62; /* monstera splits: pinch edges in */
        var x = u * hw, zz = z + Math.abs(u) * hw * fold + Math.sin(u * 1.57) * hw * curl * t;
        pos.push(x, y, zz); nor.push(0, 0, 1);
        if (cA) { var k = t; col.push(cA[0] + (cB[0] - cA[0]) * k, cA[1] + (cB[1] - cA[1]) * k, cA[2] + (cB[2] - cA[2]) * k); }
      }
    }
    for (i = 0; i < segs; i++) for (j = 0; j < cols - 1; j++) { var a = i * cols + j, b = a + 1, c = a + cols, d = c + 1; idx.push(a, c, b, b, c, d); }
    var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
    g.setIndex(idx); g.computeVertexNormals(); return g;
  };
  /* frond(len, leaflets, leafletLen, o): palm/fern frond = curved rachis with paired leaflets, returned as ONE geometry.
     o.arch (0..1.2) how much it arches down, o.width leaflet width, o.droop leaflet droop */
  J.frond = function (len, leaflets, leafletLen, o) {
    o = o || {}; var arch = o.arch == null ? .7 : o.arch, w = o.width || leafletLen * .18, parts = [];
    var n = leaflets || 14, m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), s = new T.Vector3(1, 1, 1), p = new T.Vector3();
    var geos = [];
    for (var i = 0; i < n; i++) {
      var t = (i + 1) / (n + 1), ang = arch * t * 1.4, y = Math.sin(Math.PI / 2 - ang * .5) * len * t, z = -len * t * Math.sin(ang * .5), ll = leafletLen * (1 - Math.pow(t, 1.6) * .75);
      for (var sd = -1; sd <= 1; sd += 2) {
        var lg = J.leaf(ll, w * (1 - t * .4), { shape: 'blade', segs: 4, fold: .15, droop: o.droop == null ? .6 : o.droop });
        e.set(-ang * .6, 0, sd * (1.25 - t * .3)); q.setFromEuler(e); p.set(0, y, z); m.compose(p, q, s); lg.applyMatrix4(m); geos.push(lg.toNonIndexed());
      }
    }
    var rach = new T.CylinderGeometry(len * .008, len * .016, len, 4, 6); rach.translate(0, len / 2, 0);
    var P = rach.attributes.position; for (i = 0; i < P.count; i++) { var yy = P.getY(i), tt = yy / len, a2 = arch * tt * 1.4; P.setXYZ(i, P.getX(i), Math.sin(Math.PI / 2 - a2 * .5) * yy, P.getZ(i) - yy * Math.sin(a2 * .5)); }
    geos.push(rach.toNonIndexed());
    return J.mergeGeos(geos);
  };
  /* vine(points[[x,y,z]...], radius, o): smooth tube through points (Catmull-Rom), o.leaves: add small leaves every n units (returns {stem, leaves[]} geometries) */
  J.vine = function (pts, radius, o) {
    o = o || {}; var curve = new T.CatmullRomCurve3(pts.map(function (a) { return new T.Vector3(a[0], a[1], a[2]); }));
    var segs = o.segs || Math.max(8, pts.length * 4), tube = new T.TubeGeometry(curve, segs, radius, o.radial || 5, false);
    var leaves = [];
    if (o.leafEvery) {
      var L = curve.getLength(), n = Math.floor(L / o.leafEvery), rnd = o.rnd || Math.random;
      for (var i = 1; i < n; i++) {
        var t = i / n, P = curve.getPointAt(t), lg = J.leaf(o.leafLen || radius * 8, (o.leafLen || radius * 8) * .55, { shape: o.leafShape || 'heart', segs: 5, droop: .8 });
        lg.rotateZ((rnd() - .5) * 2.4); lg.rotateY(rnd() * 6.28); lg.translate(P.x, P.y, P.z); leaves.push(lg);
      }
    }
    return { stem: tube, leaves: leaves };
  };
  /* mergeGeos(list) -> non-indexed geometry with position+normal */
  J.mergeGeos = function (list) {
    var pos = [], nor = [];
    list.forEach(function (g) { g = g.index ? g.toNonIndexed() : g; if (!g.attributes.normal) g.computeVertexNormals(); var P = g.attributes.position.array, N = g.attributes.normal.array; for (var i = 0; i < P.length; i++) { pos.push(P[i]); nor.push(N[i]); } });
    var out = new T.BufferGeometry(); out.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); out.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); return out;
  };
  /* leafClump(n, rnd): a unit-radius ball of n folded leaves (4 tris each), base dark -> tip light vertex colours,
     normals pushed outward from the centre so the clump lights softly like real foliage. For InstancedMesh canopies. */
  J.leafClump = function (n, rnd) {
    n = n || 64; rnd = rnd || Math.random; var pos = [], nor = [], col = [], ga = Math.PI * (3 - Math.sqrt(5));
    var V = function (x, y, z) { return [x, y, z]; };
    for (var i = 0; i < n; i++) {
      var y = 1 - (i + .5) / n * 1.7, rr = Math.sqrt(Math.max(0, 1 - y * y)), th = i * ga;
      var d = [Math.cos(th) * rr, y, Math.sin(th) * rr], up = Math.abs(d[1]) > .95 ? [1, 0, 0] : [0, 1, 0];
      var sx = [d[1] * up[2] - d[2] * up[1], d[2] * up[0] - d[0] * up[2], d[0] * up[1] - d[1] * up[0]], sl = Math.hypot(sx[0], sx[1], sx[2]); sx = [sx[0] / sl, sx[1] / sl, sx[2] / sl];
      var r0 = .35 + rnd() * .3, L = .45 + rnd() * .35, W = L * (.42 + rnd() * .16), droop = .25 + rnd() * .35, tw = (rnd() - .5) * 1.2;
      var cs = Math.cos(tw), sn = Math.sin(tw), side = [sx[0] * cs + up[0] * sn * .3, sx[1] * cs + up[1] * sn * .3, sx[2] * cs + up[2] * sn * .3];
      var B = [d[0] * r0, d[1] * r0, d[2] * r0], Tp = [B[0] + d[0] * L, B[1] + d[1] * L - droop * L, B[2] + d[2] * L];
      var M = [(B[0] + Tp[0]) / 2, (B[1] + Tp[1]) / 2 + W * .18, (B[2] + Tp[2]) / 2];
      var Lf = [M[0] - side[0] * W * .5, M[1] - side[1] * W * .5 - W * .12, M[2] - side[2] * W * .5], Rt = [M[0] + side[0] * W * .5, M[1] + side[1] * W * .5 - W * .12, M[2] + side[2] * W * .5];
      var shade = .75 + rnd() * .5, cB = [.45 * shade, .5 * shade, .45 * shade], cT = [1.15 * shade, 1.15 * shade, 1.0 * shade], cM = [.85 * shade, .9 * shade, .8 * shade];
      [[B, Lf, M, cB, cM, cM], [Lf, Tp, M, cM, cT, cM], [B, M, Rt, cB, cM, cM], [M, Tp, Rt, cM, cT, cM]].forEach(function (t) {
        var ord = [0, 1, 2, 0, 2, 1]; /* both windings: front-side culling then lights both faces with the soft outward normal */
        for (var q = 0; q < 6; q++) { var k = ord[q], p = t[k], c = t[k + 3], l = Math.hypot(p[0], p[1] + .2, p[2]) || 1; pos.push(p[0], p[1], p[2]); nor.push(p[0] / l, (p[1] + .2) / l, p[2] / l); col.push(c[0], c[1], c[2]); }
      });
    }
    var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    g.computeBoundingSphere(); return g;
  };
  /* palette for the Abyssal Overgrowth jungle (linear-ish, HDR glow > 1 allowed on glow meshes) */
  J.PAL = { /* golden-hour Andean cloud forest (Apu Spirit Ruins). HDR glow > 1 only on glow meshes */
    leafDeep: [.05, .18, .07], leaf: [.12, .36, .1], leafLight: [.33, .58, .15], leafTeal: [.1, .34, .16], fern: [.12, .38, .14], moss: [.16, .32, .1],
    bark: [.2, .13, .08], barkWet: [.14, .1, .07], root: [.24, .16, .1], stone: [.42, .4, .36], stoneDark: [.26, .25, .23],
    glowTeal: [.3, 1.6, 1.4], glowCyan: [.4, 1.4, 1.6], glowMagenta: [1.6, .3, 1.0], glowLime: [.8, 1.6, .4], glowGold: [2.0, 1.4, .4],
    flowerPink: [.7, .1, .35], flowerOrange: [.9, .4, .1], flowerViolet: [.4, .2, .7]
  };
  root.JungleKit = J;
  root.JungleProps = root.JungleProps || [];
})(typeof window !== 'undefined' ? window : globalThis);
