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
  /* ---- tree builders: deterministic for a given rnd, cheap (< 5 ms), InstancedMesh-ready ---- */
  function _cl(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  /* orients triangle (a,b,c) so its face normal points away from cfn(centroid) (a point on the local axis) */
  function _triFix(P, I, a, b, c, cfn) {
    var pa = [P[a * 3], P[a * 3 + 1], P[a * 3 + 2]], pb = [P[b * 3], P[b * 3 + 1], P[b * 3 + 2]], pc = [P[c * 3], P[c * 3 + 1], P[c * 3 + 2]];
    var e1x = pb[0] - pa[0], e1y = pb[1] - pa[1], e1z = pb[2] - pa[2], e2x = pc[0] - pa[0], e2y = pc[1] - pa[1], e2z = pc[2] - pa[2];
    var nx = e1y * e2z - e1z * e2y, ny = e1z * e2x - e1x * e2z, nz = e1x * e2y - e1y * e2x;
    var cx = (pa[0] + pb[0] + pc[0]) / 3, cy = (pa[1] + pb[1] + pc[1]) / 3, cz = (pa[2] + pb[2] + pc[2]) / 3;
    var k = cfn([cx, cy, cz]);
    if (nx * (cx - k[0]) + ny * (cy - k[1]) + nz * (cz - k[2]) < 0) I.push(a, c, b); else I.push(a, b, c);
  }
  /* area-weighted smooth vertex normals for an indexed triangle list */
  function _smoothNormals(P, I) {
    var N = [], i, q, v;
    for (i = 0; i < P.length; i++) N.push(0);
    for (i = 0; i < I.length; i += 3) {
      var a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3;
      var e1x = P[b] - P[a], e1y = P[b + 1] - P[a + 1], e1z = P[b + 2] - P[a + 2], e2x = P[c] - P[a], e2y = P[c + 1] - P[a + 1], e2z = P[c + 2] - P[a + 2];
      var nx = e1y * e2z - e1z * e2y, ny = e1z * e2x - e1x * e2z, nz = e1x * e2y - e1y * e2x;
      for (q = 0; q < 3; q++) { v = I[i + q] * 3; N[v] += nx; N[v + 1] += ny; N[v + 2] += nz; }
    }
    for (i = 0; i < N.length; i += 3) {
      var l = Math.sqrt(N[i] * N[i] + N[i + 1] * N[i + 1] + N[i + 2] * N[i + 2]);
      if (l < 1e-12) { N[i] = 0; N[i + 1] = 1; N[i + 2] = 0; } else { N[i] /= l; N[i + 1] /= l; N[i + 2] /= l; }
    }
    return N;
  }
  /* treeTrunk(rnd): UNIT-size rainforest trunk, y 0..1, base radius ~0.06, 4-6 buttress fins at the base (gone by y~0.16),
     3-5 bare branches in the top quarter, mossy bark via vertex colours (0..1). Size convention: unit height, instance
     with scale (w, h, w) where w = trunk girth and h = tree height. Indexed: position + normal + color, ~300 verts. */
  J.treeTrunk = function (rnd) {
    rnd = rnd || Math.random;
    var P = [], I = [], C = [], S = 11, RINGS = 9, R0 = .06, TAU = 6.2831853, i, j, k, q;
    var bx = (rnd() - .5) * 2, bz = (rnd() - .5) * 2, ph = rnd() * TAU;
    function ax(y) { return bx * y * y * .05; }
    function az(y) { return bz * y * y * .05; }
    function axis(p) { return [ax(p[1]), p[1], az(p[1])]; }
    function vtx(x, y, z, r, g, b) { P.push(x, y, z); C.push(_cl(r), _cl(g), _cl(b)); return P.length / 3 - 1; }
    var cn = [], rows = [], bark = [.2, .13, .08], moss = [.16, .3, .1];
    for (j = 0; j < S; j++) cn.push(rnd());
    for (i = 0; i < RINGS; i++) {
      var y = i / (RINGS - 1), cx = ax(y), cz = az(y), rr = R0 * (1 - .28 * y), row = [];
      for (j = 0; j < S; j++) {
        var th = j / S * TAU, nr = rr * (1 + (cn[j] - .5) * .14 + .04 * Math.sin(y * 17 + j * .9) + (rnd() - .5) * .02);
        var m = Math.min(1, .9 * Math.max(0, Math.sin(y * 7 + j * 1.7 + ph)) * (cn[j] > .5 ? 1 : .4) * (1 - y * .3));
        var dk = (.8 + rnd() * .3) * (.85 + .15 * y);
        row.push(vtx(cx + Math.cos(th) * nr, y, cz + Math.sin(th) * nr,
          (bark[0] * (1 - m) + moss[0] * m) * dk, (bark[1] * (1 - m) + moss[1] * m) * dk, (bark[2] * (1 - m) + moss[2] * m) * dk));
      }
      rows.push(row);
    }
    for (i = 0; i < RINGS - 1; i++) for (j = 0; j < S; j++) {
      var a = rows[i][j], b = rows[i][(j + 1) % S], c = rows[i + 1][j], d = rows[i + 1][(j + 1) % S];
      _triFix(P, I, a, b, c, axis); _triFix(P, I, b, d, c, axis);
    }
    var topC = vtx(ax(1), 1, az(1), .18, .12, .08), botC = vtx(0, 0, 0, .15, .1, .07);
    var upCfn = function () { return [ax(1), 0, az(1)]; }, downCfn = function () { return [0, 1, 0]; };
    for (j = 0; j < S; j++) {
      _triFix(P, I, topC, rows[RINGS - 1][j], rows[RINGS - 1][(j + 1) % S], upCfn);
      _triFix(P, I, botC, rows[0][(j + 1) % S], rows[0][j], downCfn);
    }
    /* buttress fins: triangular prisms in the radial/vertical plane, flaring from the trunk to radius ~0.18 at y=0 */
    var nb = 4 + Math.floor(rnd() * 3), fx, fy, fz;
    for (k = 0; k < nb; k++) {
      var an = (k + (rnd() - .5) * .6) / nb * TAU, dx = Math.cos(an), dz = Math.sin(an), tx = -dz, tz = dx;
      var prof = [[.04, 0, .02], [.18, 0, .02], [.055, .16, .008]], F = [], Bk = [], fk = .85 + rnd() * .3;
      fy = .053; fx = ax(fy) + dx * .0917; fz = az(fy) + dz * .0917;
      for (q = 0; q < 3; q++) {
        var yy = prof[q][1], px = ax(yy) + dx * prof[q][0], pz = az(yy) + dz * prof[q][0], hw = prof[q][2];
        F.push(vtx(px + tx * hw, yy, pz + tz * hw, .24 * fk, .16 * fk, .1 * fk));
        Bk.push(vtx(px - tx * hw, yy, pz - tz * hw, .24 * fk, .16 * fk, .1 * fk));
      }
      var fcf = function () { return [fx, fy, fz]; };
      _triFix(P, I, F[0], F[1], F[2], fcf); _triFix(P, I, Bk[0], Bk[2], Bk[1], fcf);
      _triFix(P, I, F[0], F[1], Bk[1], fcf); _triFix(P, I, F[0], Bk[1], Bk[0], fcf);
      _triFix(P, I, F[1], F[2], Bk[2], fcf); _triFix(P, I, F[1], Bk[2], Bk[1], fcf);
      _triFix(P, I, F[2], F[0], Bk[0], fcf); _triFix(P, I, F[2], Bk[0], Bk[2], fcf);
    }
    /* bare branches in the top quarter: tapered tubes angling up and out, slight bend */
    var nbr = 3 + Math.floor(rnd() * 3), RR = 5, SB = 5;
    for (k = 0; k < nbr; k++) {
      var y0 = .75 + rnd() * .18, ang = rnd() * TAU, ox = Math.cos(ang), oz = Math.sin(ang);
      var el = .6 + rnd() * .6, ce = Math.cos(el), se = Math.sin(el);
      var D = [ox * ce, se, oz * ce], U = [-oz, 0, ox], V = [D[1] * U[2] - D[2] * U[1], D[2] * U[0] - D[0] * U[2], D[0] * U[1] - D[1] * U[0]];
      var L = .16 + rnd() * .14, bend = (rnd() - .5) * .05, rS = R0 * (1 - .28 * y0) * .8, bk = .85 + rnd() * .3;
      var s0 = [ax(y0) + ox * rS, y0, az(y0) + oz * rS];
      var brAx = (function (s0, D, L, U, bend) {
        return function (p) {
          var t = ((p[0] - s0[0]) * D[0] + (p[1] - s0[1]) * D[1] + (p[2] - s0[2]) * D[2]) / L;
          t = Math.max(0, Math.min(1, t));
          return [s0[0] + D[0] * L * t + U[0] * bend * t * t, s0[1] + D[1] * L * t + U[1] * bend * t * t, s0[2] + D[2] * L * t + U[2] * bend * t * t];
        };
      })(s0, D, L, U, bend);
      var brows = [];
      for (var bi = 0; bi <= RR; bi++) {
        var t = bi / RR, rad = .011 * (1 - .7 * t), cxp = s0[0] + D[0] * L * t + U[0] * bend * t * t, cyp = s0[1] + D[1] * L * t + U[1] * bend * t * t, czp = s0[2] + D[2] * L * t + U[2] * bend * t * t, brow = [];
        for (var bj = 0; bj < SB; bj++) {
          var th2 = bj / SB * TAU, cs = Math.cos(th2), sn = Math.sin(th2);
          brow.push(vtx(cxp + (U[0] * cs + V[0] * sn) * rad, cyp + (U[1] * cs + V[1] * sn) * rad, czp + (U[2] * cs + V[2] * sn) * rad, .2 * bk, .16 * bk, .09 * bk));
        }
        brows.push(brow);
      }
      for (bi = 0; bi < RR; bi++) for (bj = 0; bj < SB; bj++) {
        var ea = brows[bi][bj], eb = brows[bi][(bj + 1) % SB], ec = brows[bi + 1][bj], ed = brows[bi + 1][(bj + 1) % SB];
        _triFix(P, I, ea, eb, ec, brAx); _triFix(P, I, eb, ed, ec, brAx);
      }
      var tipP = brAx([s0[0] + D[0] * L + U[0] * bend, s0[1] + D[1] * L + U[1] * bend, s0[2] + D[2] * L + U[2] * bend]);
      var tipC = vtx(tipP[0], tipP[1], tipP[2], .2 * bk, .16 * bk, .09 * bk);
      var tipCfn = function () { return [tipP[0] - D[0] * .5, tipP[1] - D[1] * .5, tipP[2] - D[2] * .5]; };
      for (bj = 0; bj < SB; bj++) _triFix(P, I, tipC, brows[RR][bj], brows[RR][(bj + 1) % SB], tipCfn);
    }
    var N = _smoothNormals(P, I), g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(N, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(C, 3));
    g.setIndex(I); g.computeBoundingSphere();
    return g;
  };
  /* canopy(rnd): full crown of 6-9 overlapping leafClump lobes, UNIT size: roughly x,z in [-1,1], y in about [-0.6,0.6]
     (wider than tall). Size convention: instance with scale (s, s*0.6, s). Non-indexed: position + normal + color (0..1),
     ~2600 verts max. Underside darkened, sunlit top lighter, lobe-to-lobe hue/brightness jitter. */
  J.canopy = function (rnd) {
    rnd = rnd || Math.random;
    var pos = [], nor = [], col = [], TAU = 6.2831853, N = 6 + Math.floor(rnd() * 4), k, q;
    for (k = 0; k < N; k++) {
      var x = 0, y = .05, z = 0, sc = .5;
      if (k > 0) {
        var a = (k - 1) / (N - 1) * TAU + (rnd() - .5) * .5, rad = .4 + rnd() * .1;
        x = Math.cos(a) * rad; z = Math.sin(a) * rad; y = (rnd() - .5) * .36; sc = .34 + rnd() * .03;
      }
      var lobe = J.leafClump(12, rnd), yaw = rnd() * TAU, shade = .85 + rnd() * .3;
      var m = new T.Matrix4().makeTranslation(x, y, z).multiply(new T.Matrix4().makeRotationY(yaw)).multiply(new T.Matrix4().makeScale(sc, sc, sc));
      lobe.applyMatrix4(m);
      var LP = lobe.attributes.position.array, LN = lobe.attributes.normal.array, LC = lobe.attributes.color.array;
      for (q = 0; q < LP.length; q += 3) {
        var f = (.62 + .5 * (LN[q + 1] * .5 + .5)) * shade;   /* darker underside (normal.y < 0), lighter sunlit top */
        pos.push(LP[q], LP[q + 1], LP[q + 2]);
        nor.push(LN[q], LN[q + 1], LN[q + 2]);
        col.push(_cl(LC[q] * f), _cl(LC[q + 1] * f), _cl(LC[q + 2] * f));
      }
    }
    var g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    g.computeBoundingSphere();
    return g;
  };
  root.JungleKit = J;
  root.JungleProps = root.JungleProps || [];
})(typeof window !== 'undefined' ? window : globalThis);
