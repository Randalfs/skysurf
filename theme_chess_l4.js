/* GRAND CHESSBOARD - detail layer 4: the marble collection. Wraps the base 'chess' theme (load after theme_chess.js and
   its layers). Adds a full Staunton set modelled by hand (lathe bodies, crenellated rook, mitred bishop with a slit,
   crowned queen, cross-topped king, and a knight whose horse head is an extruded, tapered, bevelled silhouette welded
   into one smooth mesh), in polished ivory and ebony marble with procedural veining (tileable domain-warped ridge noise),
   gold-leaf trim, two huge floating boards frozen in a dramatic mid-game position (a kingside attack and a king-hunt
   endgame), and four colossal statues on stepped plinths standing on the floor. All instanced (about 25 draw calls).
   Safety: every footprint is tested against every track point AND every track segment (2750+ units), existing instanced
   scenery and boards are avoided, boards float 1000 below the course and statues stand on the floor, so nothing is near
   the flight space. Nothing is marked noClear. Everything is disposed by the returned function. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'chess') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('chess l4', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var FLOOR_OFF = -2300, BOARD_DY = -1000, SQ = 1000, BH = 4000, CLR = 3000;

  /* ---------- tileable value noise for marble ---------- */
  var PERM = (function () {
    var a = new Int32Array(1024), q, r = 12345, t, j;
    for (q = 0; q < 1024; q++) a[q] = q;
    for (q = 1023; q > 0; q--) { r = (r * 1103515245 + 12345) & 0x7fffffff; j = r % (q + 1); t = a[q]; a[q] = a[j]; a[j] = t; }
    return a;
  })();
  function hash(ix, iy, s) { return PERM[(PERM[(ix + s * 53) & 1023] + iy + s * 17) & 1023] / 1023; }
  function vnoise(x, y, per, s) {
    var x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
    fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
    var xa = ((x0 % per) + per) % per, xb = (xa + 1) % per, ya = ((y0 % per) + per) % per, yb = (ya + 1) % per;
    var a = hash(xa, ya, s), b = hash(xb, ya, s), c = hash(xa, yb, s), d = hash(xb, yb, s);
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  }
  function fbm(u, v, f0, oct, s) {
    var sum = 0, amp = 0.5, tot = 0, f = f0;
    for (var o = 0; o < oct; o++) { sum += amp * vnoise(u * f, v * f, f, s + o * 17); tot += amp; amp *= 0.5; f *= 2; }
    return sum / tot;
  }
  function mix(a, b, t) { return a + (b - a) * t; }
  function marbleCanvas(kind, size) {
    var c = document.createElement('canvas'); c.width = size; c.height = size;
    var g = c.getContext('2d'); if (!g) return null;
    var im = g.createImageData(size, size), d = im.data, x, y, ivory = kind === 'ivory';
    for (y = 0; y < size; y++) for (x = 0; x < size; x++) {
      var u = x / size, v = y / size;
      var qx = fbm(u, v, 2, 3, 1), qy = fbm(u, v, 2, 3, 5);
      var cloud = fbm(u, v, 3, 4, 11);
      var n1 = fbm(u + 0.55 * (qx - 0.5), v + 0.55 * (qy - 0.5), 3, 4, 21);
      var n2 = fbm(u + 0.8 * (qy - 0.5), v + 0.8 * (qx - 0.5), 5, 3, 33);
      var v1 = Math.pow(1 - Math.abs(2 * n1 - 1), ivory ? 14 : 22), v2 = Math.pow(1 - Math.abs(2 * n2 - 1), ivory ? 30 : 36);
      var grain = (hash(x, y, 77) - 0.5) * (ivory ? 6 : 5);
      var r, gg, b, o = (y * size + x) * 4;
      if (ivory) {
        r = mix(244, 218, cloud * 1.4 - 0.2); gg = mix(238, 210, cloud * 1.4 - 0.2); b = mix(224, 192, cloud * 1.4 - 0.2);
        var s1 = Math.min(1, v1 * 0.85), s2 = Math.min(1, v2 * 0.7);
        r = mix(r, 128, s1) ; gg = mix(gg, 112, s1); b = mix(b, 98, s1);
        r = mix(r, 176, s2); gg = mix(gg, 150, s2); b = mix(b, 112, s2);
      } else {
        r = mix(20, 46, cloud); gg = mix(20, 44, cloud); b = mix(22, 48, cloud);
        var e1 = Math.min(1, v1 * 0.8), e2 = Math.min(1, v2 * 0.75);
        r = mix(r, 208, e1); gg = mix(gg, 200, e1); b = mix(b, 184, e1);
        r = mix(r, 196, e2); gg = mix(gg, 148, e2); b = mix(b, 62, e2);
      }
      d[o] = r + grain; d[o + 1] = gg + grain; d[o + 2] = b + grain; d[o + 3] = 255;
    }
    g.putImageData(im, 0, 0);
    return c;
  }

  function build(ctx) {
    var T = ctx.THREE || window.THREE, path = ctx.path || [], NP = path.length;
    if (!T || NP < 8 || !ctx.add) return null;
    var PI = Math.PI, TAU = PI * 2, up = new T.Vector3(0, 1, 0), rnd = ctx.rnd || Math.random, k, j;
    var PX = new Float64Array(NP), PY = new Float64Array(NP), PZ = new Float64Array(NP);
    for (i = 0; i < NP; i++) { PX[i] = path[i].p[0]; PY[i] = path[i].p[1]; PZ[i] = path[i].p[2]; }
    var objs = [], disp = [];
    function keep(o) { disp.push(o); return o; }
    function add(o) { objs.push(o); ctx.add(o); return o; }

    /* ---------- placement safety: distance to every track point and every segment ---------- */
    function clearOf(x, z, R) {
      var R2 = R * R, s;
      for (s = 0; s < NP; s++) {
        var dx = x - PX[s], dz = z - PZ[s];
        if (dx * dx + dz * dz < R2) return false;
        if (s) {
          var ax = PX[s - 1], az = PZ[s - 1], ex = PX[s] - ax, ez = PZ[s] - az, L = ex * ex + ez * ez;
          if (L > 1) {
            var t = ((x - ax) * ex + (z - az) * ez) / L; if (t < 0) t = 0; else if (t > 1) t = 1;
            var qx = ax + ex * t - x, qz = az + ez * t - z;
            if (qx * qx + qz * qz < R2) return false;
          }
        }
      }
      return true;
    }
    function nearest(x, z) {
      var best = 0, bd = 1e30;
      for (var s = 0; s < NP; s++) { var dx = x - PX[s], dz = z - PZ[s], dd = dx * dx + dz * dz; if (dd < bd) { bd = dd; best = s; } }
      return best;
    }
    /* existing scenery: base boards, tagged landmarks, and every instanced piece already in the scene */
    var avoidBox = [], avoidCirc = [], avoidPts = [];
    if (ctx.scene) ctx.scene.children.forEach(function (c) {
      if (c.isInstancedMesh && c.instanceMatrix) {
        var a = c.instanceMatrix.array, cnt = Math.min(c.count, 6000);
        for (var q = 0; q < cnt; q++) {
          var o = q * 16, sc = Math.sqrt(a[o] * a[o] + a[o + 1] * a[o + 1] + a[o + 2] * a[o + 2]);
          avoidPts.push(a[o + 12], a[o + 14], 300 + Math.min(sc, 3000) * 0.5);
        }
      } else if (c.isMesh && c.geometry) {
        if (c.userData && c.userData.chessL1) {
          c.geometry.computeBoundingSphere(); var bs = c.geometry.boundingSphere;
          if (bs) avoidCirc.push([bs.center.x, bs.center.z, bs.radius]);
        } else if (c.geometry.type === 'BoxGeometry' && c.geometry.parameters && c.geometry.parameters.width === 5600) {
          avoidBox.push([c.position.x, c.position.z, 2800]);
        }
      }
    });
    var mine = [];   /* my own footprints: [x, z, halfWidth] */
    function freeOfOthers(x, z, half) {
      var q, r = half * 1.42;
      for (q = 0; q < avoidBox.length; q++) { var b = avoidBox[q]; if (Math.abs(b[0] - x) < b[2] + half + 300 && Math.abs(b[1] - z) < b[2] + half + 300) return false; }
      for (q = 0; q < avoidCirc.length; q++) { var cc = avoidCirc[q], dx = cc[0] - x, dz = cc[1] - z, rr = cc[2] + r; if (dx * dx + dz * dz < rr * rr) return false; }
      for (q = 0; q < avoidPts.length; q += 3) { if (Math.abs(avoidPts[q] - x) < half + avoidPts[q + 2] && Math.abs(avoidPts[q + 1] - z) < half + avoidPts[q + 2]) return false; }
      for (q = 0; q < mine.length; q++) { var m = mine[q]; if (Math.abs(m[0] - x) < m[2] + half + 600 && Math.abs(m[1] - z) < m[2] + half + 600) return false; }
      return true;
    }
    function footprintClear(x, z, half) {
      var a, b, st = half / 2;
      st = half * 1.45 / 3; for (a = -3; a <= 3; a++) for (b = -3; b <= 3; b++) if (!clearOf(x + a * st, z + b * st, CLR)) return false;
      return true;
    }
    function findSpot(minD, maxD, half, extra) {
      for (var tr = 0; tr < 500; tr++) {
        var pi = (rnd() * NP) | 0, a = rnd() * TAU, d = minD + rnd() * (maxD - minD);
        var x = PX[pi] + Math.cos(a) * d, z = PZ[pi] + Math.sin(a) * d;
        if (extra && !extra(x, z)) continue;
        if (!footprintClear(x, z, half) || !freeOfOthers(x, z, half)) continue;
        return { x: x, z: z };
      }
      return null;
    }

    /* ---------- geometry helpers: weld, merge, profiles ---------- */
    function weld(g, uvf) {
      var pos = g.attributes.position, n = pos.count, map = {}, np = [], nu = [], idx = [], q;
      for (q = 0; q < n; q++) {
        var x = pos.getX(q), y = pos.getY(q), z = pos.getZ(q), key = Math.round(x * 2000) + '_' + Math.round(y * 2000) + '_' + Math.round(z * 2000);
        var id = map[key];
        if (id === undefined) { id = np.length / 3; map[key] = id; np.push(x, y, z); var uv = uvf(x, y, z); nu.push(uv[0], uv[1]); }
        idx.push(id);
      }
      var o = new T.BufferGeometry();
      o.setAttribute('position', new T.Float32BufferAttribute(np, 3));
      o.setAttribute('uv', new T.Float32BufferAttribute(nu, 2));
      o.setIndex(idx); o.computeVertexNormals(); g.dispose();
      return o;
    }
    function merge(items) {
      var P = [], N = [], U = [], I = [], off = 0, q, r;
      for (q = 0; q < items.length; q++) {
        var it = items[q], g = it.g.index ? it.g.clone() : it.g.clone();
        if (it.m) g.applyMatrix4(it.m);
        var p = g.attributes.position, nn = g.attributes.normal, uu = g.attributes.uv, ix = g.index;
        for (r = 0; r < p.count; r++) { P.push(p.getX(r), p.getY(r), p.getZ(r)); N.push(nn.getX(r), nn.getY(r), nn.getZ(r)); U.push(uu.getX(r), uu.getY(r)); }
        for (r = 0; r < ix.count; r++) I.push(ix.getX(r) + off);
        off += p.count; g.dispose(); it.g.dispose();
      }
      var o = new T.BufferGeometry();
      o.setAttribute('position', new T.Float32BufferAttribute(P, 3));
      o.setAttribute('normal', new T.Float32BufferAttribute(N, 3));
      o.setAttribute('uv', new T.Float32BufferAttribute(U, 2));
      o.setIndex(I);
      return keep(o);
    }
    var tmpQ = new T.Quaternion(), tmpE = new T.Euler(), one = new T.Vector3(1, 1, 1);
    function mat(x, y, z, rx, ry, rz, sx, sy, sz) {
      tmpE.set(rx || 0, ry || 0, rz || 0); tmpQ.setFromEuler(tmpE);
      return new T.Matrix4().compose(new T.Vector3(x || 0, y || 0, z || 0), tmpQ, new T.Vector3(sx || 1, sy || 1, sz || 1));
    }
    function lathe(pts, seg) { return new T.LatheGeometry(pts.map(function (p) { return new T.Vector2(p[0], p[1]); }), seg || 56); }
    function spline(pts, n) {
      var c = new T.SplineCurve(pts.map(function (p) { return new T.Vector2(p[0], p[1]); }));
      return c.getPoints(n).map(function (p) { return [Math.max(0, p.x), p.y]; });
    }
    function arc(cx, cy, rx, ry, a0, a1, n) {
      var o = [];
      for (var q = 0; q <= n; q++) { var a = (a0 + (a1 - a0) * q / n) * PI / 180; o.push([Math.max(0, cx + rx * Math.cos(a)), cy + ry * Math.sin(a)]); }
      return o;
    }
    function cat() { var o = []; for (var q = 0; q < arguments.length; q++) o = o.concat(arguments[q]); return o; }
    function ring(r, y, tube) { var g = new T.TorusGeometry(r, tube, 10, 56); g.rotateX(PI / 2); return { g: g, m: mat(0, y, 0) }; }
    function ball(r, x, y, z) { return { g: new T.SphereGeometry(r, 20, 14), m: mat(x, y, z) }; }
    function box(w, h, d, x, y, z, rx, ry, rz) { return { g: new T.BoxGeometry(w, h, d), m: mat(x, y, z, rx, ry, rz) }; }
    var BASE = [[0, 0], [0.41, 0], [0.43, 0.012], [0.43, 0.04], [0.405, 0.06], [0.385, 0.072]];
    function skirt() { return [ring(0.425, 0.045, 0.011)]; }

    /* ---------- the six Staunton pieces: {body, trim}, unit scale, base radius 0.43, king 1.38 tall ---------- */
    var geos = {};
    function pawn() {
      var prof = cat(BASE, spline([[0.385, 0.072], [0.3, 0.11], [0.2, 0.19], [0.14, 0.27], [0.115, 0.34]], 14).slice(1),
        [[0.2, 0.35], [0.215, 0.365], [0.2, 0.38], [0.12, 0.395]], arc(0, 0.5, 0.14, 0.14, -55, 90, 18));
      return { body: keep(lathe(prof)), trim: merge(skirt().concat([ring(0.208, 0.365, 0.009)])) };
    }
    function rook() {
      var prof = cat(BASE, spline([[0.385, 0.072], [0.3, 0.12], [0.25, 0.22], [0.225, 0.4], [0.235, 0.52]], 16).slice(1),
        [[0.3, 0.56], [0.332, 0.585], [0.335, 0.6], [0.335, 0.72], [0.30, 0.72], [0.30, 0.67], [0, 0.67]]);
      var parts = [{ g: lathe(prof), m: null }], q;
      for (q = 0; q < 7; q++) { var a = q / 7 * TAU; parts.push(box(0.17, 0.1, 0.075, Math.cos(a) * 0.318, 0.77, Math.sin(a) * 0.318, 0, -a, 0)); }
      return { body: merge(parts), trim: merge(skirt().concat([ring(0.337, 0.59, 0.011), ring(0.337, 0.715, 0.011), ring(0.232, 0.5, 0.008)])) };
    }
    function bishop() {
      var prof = cat(BASE, spline([[0.385, 0.072], [0.28, 0.12], [0.2, 0.23], [0.14, 0.38], [0.115, 0.5]], 16).slice(1),
        [[0.2, 0.51], [0.215, 0.525], [0.2, 0.54], [0.125, 0.56]], arc(0, 0.76, 0.155, 0.2, -62, 90, 24));
      return { body: keep(lathe(prof)), trim: merge(skirt().concat([ring(0.208, 0.525, 0.009), ball(0.036, 0, 0.995, 0), box(0.014, 0.17, 0.034, 0.138, 0.8, 0, 0, 0, 0.62)])) };
    }
    function queen() {
      var prof = cat(BASE, spline([[0.385, 0.072], [0.29, 0.13], [0.2, 0.27], [0.14, 0.5], [0.115, 0.68]], 18).slice(1),
        [[0.21, 0.69], [0.225, 0.705], [0.21, 0.72], [0.13, 0.735]], spline([[0.13, 0.735], [0.15, 0.8], [0.2, 0.88], [0.25, 0.96]], 12).slice(1),
        [[0.26, 0.975], [0.245, 0.99], [0.2, 0.985], [0.1, 0.955], [0, 0.945]]);
      var parts = [{ g: lathe(prof), m: null }], q;
      for (q = 0; q < 10; q++) { var a = q / 10 * TAU; parts.push(ball(0.04, Math.cos(a) * 0.235, 1.0, Math.sin(a) * 0.235)); }
      return { body: merge(parts), trim: merge(skirt().concat([ring(0.222, 0.705, 0.009), ring(0.14, 0.74, 0.008), ball(0.062, 0, 1.0, 0)])) };
    }
    function king() {
      var prof = cat(BASE, spline([[0.385, 0.072], [0.3, 0.13], [0.21, 0.28], [0.15, 0.55], [0.125, 0.78]], 18).slice(1),
        [[0.22, 0.79], [0.235, 0.805], [0.22, 0.82], [0.14, 0.835]], spline([[0.14, 0.835], [0.17, 0.9], [0.215, 0.98], [0.245, 1.05]], 12).slice(1),
        [[0.255, 1.065], [0.24, 1.08], [0.2, 1.075]], arc(0, 1.075, 0.2, 0.13, 0, 90, 14));
      return { body: keep(lathe(prof)), trim: merge(skirt().concat([ring(0.232, 0.805, 0.009), ring(0.15, 0.845, 0.008), ring(0.25, 1.07, 0.01), box(0.05, 0.24, 0.05, 0, 1.31, 0), box(0.17, 0.05, 0.05, 0, 1.34, 0)])) };
    }
    function knight() {
      var key = [[-0.24, 0.22], [-0.27, 0.34], [-0.29, 0.48], [-0.26, 0.62], [-0.2, 0.76], [-0.12, 0.86], [-0.095, 0.97], [-0.035, 0.89], [0.04, 0.88],
        [0.11, 0.83], [0.19, 0.74], [0.265, 0.62], [0.315, 0.53], [0.325, 0.465], [0.285, 0.425], [0.2, 0.455], [0.125, 0.47], [0.085, 0.4], [0.12, 0.32], [0.2, 0.27], [0.25, 0.22]];
      var pts3 = key.map(function (p) { return new T.Vector3(p[0], p[1], 0); });
      var cr = new T.CatmullRomCurve3(pts3, true, 'catmullrom', 0.35).getPoints(160);
      var sh = new T.Shape(cr.map(function (p) { return new T.Vector2(p.x, p.y); }));
      var ex = new T.ExtrudeGeometry(sh, { depth: 0.2, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.05, bevelSegments: 6, steps: 3, curveSegments: 4 });
      ex.translate(0, 0, -0.1);
      var pa = ex.attributes.position, q;
      function sstep(a, b, x) { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); }
      for (q = 0; q < pa.count; q++) {
        var x = pa.getX(q), y = pa.getY(q), z = pa.getZ(q);
        var w = 1 - 0.46 * sstep(0.02, 0.33, x);           /* muzzle narrows */
        w *= 1 - 0.55 * sstep(0.84, 0.97, y);              /* ears thin */
        w *= 1 + 0.25 * Math.exp(-Math.pow((y - 0.56) / 0.18, 2)) * (x < 0.15 ? 1 : 0.3);   /* thick cheek and neck */
        pa.setZ(q, z * w);
      }
      var head = weld(ex, function (x, y, z) { return [x * 1.1 + z * 0.8 + 0.5, y]; });
      var prof = cat(BASE, spline([[0.385, 0.072], [0.31, 0.12], [0.275, 0.2], [0.27, 0.26]], 10).slice(1), [[0.29, 0.27], [0.29, 0.285], [0, 0.285]]);
      var eyeZ = 0.105;
      return { body: merge([{ g: lathe(prof), m: null }, { g: head, m: null }]), trim: merge(skirt().concat([ring(0.28, 0.27, 0.009),
        ball(0.026, 0.14, 0.7, eyeZ), ball(0.026, 0.14, 0.7, -eyeZ), ball(0.024, -0.2, 0.78, 0.05), ball(0.024, -0.23, 0.68, 0.06), ball(0.024, -0.26, 0.56, 0.06), ball(0.024, -0.27, 0.44, 0.06)])) };
    }
    var KINDS = { p: pawn, r: rook, b: bishop, q: queen, k: king, n: knight };
    Object.keys(KINDS).forEach(function (kk) { geos[kk] = KINDS[kk](); });

    /* ---------- materials and marble textures ---------- */
    var cI = marbleCanvas('ivory', 256), cE = marbleCanvas('ebony', 256);
    function tex(c, repeat) {
      if (!c) return null;
      var t = keep(new T.CanvasTexture(c)); t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8;
      t.wrapS = t.wrapT = T.RepeatWrapping; return t;
    }
    var tI = tex(cI), tE = tex(cE);
    var ivory = keep(new T.MeshPhysicalMaterial({ color: 0xffffff, map: tI, roughness: 0.2, metalness: 0, clearcoat: 0.85, clearcoatRoughness: 0.05, envMapIntensity: 1.2 }));
    var ebony = keep(new T.MeshPhysicalMaterial({ color: 0xffffff, map: tE, roughness: 0.16, metalness: 0.05, clearcoat: 0.95, clearcoatRoughness: 0.04, envMapIntensity: 1.4 }));
    var gold = keep(new T.MeshStandardMaterial({ color: 0xe0b040, roughness: 0.26, metalness: 0.9, emissive: 0x3d2808, envMapIntensity: 1.5 }));

    /* board top: 8x8 squares cut from the same marbles (random crops so no two squares match) */
    var boardTex = null;
    if (cI && cE) {
      try {
        var bc = document.createElement('canvas'); bc.width = bc.height = 1024;
        var bg = bc.getContext('2d');
        for (var row = 0; row < 8; row++) for (var col = 0; col < 8; col++) {
          var dark = ((col + (7 - row)) & 1) === 0, src = dark ? cE : cI, cs = 110 + ((rnd() * 50) | 0);
          bg.drawImage(src, (rnd() * (256 - cs)) | 0, (rnd() * (256 - cs)) | 0, cs, cs, col * 128, row * 128, 128, 128);
        }
        bg.strokeStyle = 'rgba(214,170,70,0.55)'; bg.lineWidth = 2;
        for (var gl = 0; gl <= 8; gl++) { bg.beginPath(); bg.moveTo(gl * 128, 0); bg.lineTo(gl * 128, 1024); bg.moveTo(0, gl * 128); bg.lineTo(1024, gl * 128); bg.stroke(); }
        boardTex = keep(new T.CanvasTexture(bc)); boardTex.colorSpace = T.SRGBColorSpace; boardTex.anisotropy = 8;
      } catch (e) { boardTex = null; }
    }
    var boardMat = keep(new T.MeshPhysicalMaterial({ color: 0xffffff, map: boardTex, roughness: 0.12, metalness: 0, clearcoat: 0.9, clearcoatRoughness: 0.05, envMapIntensity: 1.3 }));

    /* ---------- board and plinth geometry (unit instanced) ---------- */
    var topGeo = keep(new T.PlaneGeometry(BH * 2, BH * 2)); topGeo.rotateX(-PI / 2); topGeo.translate(0, 2, 0);
    var HB = BH + 400, stoneParts = [
      box(HB * 2, 60, 400, 0, 30, -BH - 200), box(HB * 2, 60, 400, 0, 30, BH + 200), box(400, 60, BH * 2, -BH - 200, 30, 0), box(400, 60, BH * 2, BH + 200, 30, 0),
      box(HB * 2, 240, HB * 2, 0, -120, 0), box(BH * 2, 160, BH * 2, 0, -320, 0), box(BH * 1.6, 120, BH * 1.6, 0, -460, 0)];
    var pyr = new T.CylinderGeometry(3000 * 1.4142, 900 * 1.4142, 700, 4, 1); pyr.rotateY(PI / 4); stoneParts.push({ g: pyr, m: mat(0, -870, 0) });
    var boardStone = merge(stoneParts);
    var goldParts = [box(BH * 2 + 70, 70, 56, 0, 36, -BH - 4), box(BH * 2 + 70, 70, 56, 0, 36, BH + 4), box(56, 70, BH * 2 + 70, -BH - 4, 36, 0), box(56, 70, BH * 2 + 70, BH + 4, 36, 0),
      box(HB * 2 + 30, 30, HB * 2 + 30, 0, -250, 0), box(BH * 1.6 + 30, 24, BH * 1.6 + 30, 0, -404, 0)];
    var cs4 = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
    cs4.forEach(function (c4) { var cg = new T.CylinderGeometry(150, 190, 120, 12); goldParts.push({ g: cg, m: mat(c4[0] * (HB - 60), 90, c4[1] * (HB - 60)) }); goldParts.push(ball(120, c4[0] * (HB - 60), 200, c4[1] * (HB - 60))); });
    var boardGold = merge(goldParts);
    var plStone = merge([{ g: new T.CylinderGeometry(1.0, 1.15, 0.5, 8), m: mat(0, -0.05, 0, 0, PI / 8, 0) }, { g: new T.CylinderGeometry(0.86, 0.96, 0.14, 8), m: mat(0, 0.27, 0, 0, PI / 8, 0) }, { g: new T.CylinderGeometry(0.74, 0.8, 0.12, 8), m: mat(0, 0.4, 0, 0, PI / 8, 0) }]);
    var plGold = merge([{ g: new T.CylinderGeometry(0.97, 0.97, 0.03, 8), m: mat(0, 0.2, 0, 0, PI / 8, 0) }, { g: new T.CylinderGeometry(0.87, 0.87, 0.026, 8), m: mat(0, 0.35, 0, 0, PI / 8, 0) }, { g: new T.CylinderGeometry(0.75, 0.75, 0.022, 8), m: mat(0, 0.465, 0, 0, PI / 8, 0) }]);
    var PL_TOP = 0.47;

    /* ---------- instance bookkeeping ---------- */
    var bodyList = {}, trimList = {}, boardInst = [], plInst = [];
    function putPiece(t, colour, x, y, z, yaw, U, lie) {
      var q = new T.Quaternion().setFromAxisAngle(up, yaw);
      if (lie) q.multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), PI / 2));
      var m = new T.Matrix4().compose(new T.Vector3(x, y + (lie ? 0.43 * U : 0), z), q, new T.Vector3(U, U, U));
      (bodyList[t + colour] || (bodyList[t + colour] = [])).push(m);
      (trimList[t] || (trimList[t] = [])).push(m);
    }
    function sqXZ(fileIdx, rank) { return [-3500 + fileIdx * SQ, 3500 - (rank - 1) * SQ]; }
    function setup(bx, bz, by, yaw, white, black) {
      var cy = Math.cos(yaw), sy = Math.sin(yaw);
      function go(def, colour) {
        def.split(' ').forEach(function (tok) {
          var t = tok.charAt(0).toLowerCase(), f = tok.charCodeAt(1) - 97, r = +tok.charAt(2), p = sqXZ(f, r);
          var lx = p[0], lz = p[1], wx = bx + lx * cy + lz * sy, wz = bz - lx * sy + lz * cy;
          var face = (colour === 'w' ? PI / 2 : -PI / 2) + yaw + (t === 'n' ? (hash(f, r, 3) - 0.5) * 0.5 : 0);
          if (t === 'b') face += 0.3 * (hash(f, r, 9) - 0.5);
          putPiece(t, colour, wx, by, wz, t === 'k' || t === 'q' || t === 'p' || t === 'r' ? hash(f, r, 5) * TAU : face, 950, false);
        });
      }
      go(white, 'w'); go(black, 'b');
    }
    var POS_A = ['kg1 qh5 rf1 bc4 ng5 pa2 pb2 pe4 pf2 pg2 ph2', 'kg8 qd7 rf8 ra8 bb7 nf6 pa7 pb6 pe6 pf7 pg7 ph7'];
    var POS_B = ['kg1 qd5 ra1 bf4 ne5 pf2 pg2 ph2', 'kb8 qe7 rd8 rh8 bb7 nc6 pa7 pb6 pc7'];

    /* boards: two huge floating boards well off the course */
    var boardSpots = [], minSep = 14000;
    for (k = 0; k < 2; k++) {
      var sp = findSpot(7000, 15500, HB, function (x, z) {
        for (var q = 0; q < boardSpots.length; q++) { var dx = x - boardSpots[q].x, dz = z - boardSpots[q].z; if (dx * dx + dz * dz < minSep * minSep) return false; }
        return true;
      });
      if (!sp) continue;
      var ni = nearest(sp.x, sp.z), by = PY[ni] + BOARD_DY, yaw = rnd() * TAU;
      sp.y = by; sp.yaw = yaw; boardSpots.push(sp); mine.push([sp.x, sp.z, HB]);
      boardInst.push(new T.Matrix4().compose(new T.Vector3(sp.x, by, sp.z), new T.Quaternion().setFromAxisAngle(up, yaw), one));
      var pos = k === 0 ? POS_A : POS_B;
      setup(sp.x, sp.z, by, yaw, pos[0], pos[1]);
    }

    /* colossal statues on stepped plinths, on the floor, turned toward the course */
    var STAT = [['n', 'w', 2700], ['k', 'b', 2500], ['q', 'w', 2400], ['b', 'b', 2600]];
    for (k = 0; k < STAT.length; k++) {
      var R = STAT[k][2] * 0.62, ss = findSpot(4800, 13500, R + 100);
      if (!ss) continue;
      var ni2 = nearest(ss.x, ss.z), fy = PY[ni2] + FLOOR_OFF, U = STAT[k][2], pyaw = Math.atan2(-(PZ[ni2] - ss.z), PX[ni2] - ss.x) + (rnd() - 0.5) * 0.5;
      mine.push([ss.x, ss.z, R + 100]);
      plInst.push(new T.Matrix4().compose(new T.Vector3(ss.x, fy + 300, ss.z), new T.Quaternion(), new T.Vector3(R, R, R)));
      putPiece(STAT[k][0], STAT[k][1], ss.x, fy + 300 + PL_TOP * R, ss.z, pyaw, U, false);
    }

    /* ---------- build instanced meshes ---------- */
    var tint = new T.Color();
    function inst(geo, m, list, tintRange) {
      var im = new T.InstancedMesh(geo, m, list.length);
      for (var q = 0; q < list.length; q++) {
        im.setMatrixAt(q, list[q]);
        if (tintRange) { var v = 1 - tintRange * hash(q, list.length, 41); tint.setRGB(v, v * 0.99, v * 0.96); im.setColorAt(q, tint); }
      }
      im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.frustumCulled = false; im.castShadow = false; im.receiveShadow = false;
      return add(im);
    }
    if (boardInst.length) { inst(topGeo, boardMat, boardInst); inst(boardStone, ebony, boardInst); inst(boardGold, gold, boardInst); }
    if (plInst.length) { inst(plStone, ebony, plInst); inst(plGold, gold, plInst); }
    Object.keys(bodyList).forEach(function (kc) { inst(geos[kc.charAt(0)].body, kc.charAt(1) === 'w' ? ivory : ebony, bodyList[kc], 0.1); });
    Object.keys(trimList).forEach(function (t) { inst(geos[t].trim, gold, trimList[t]); });

    return function () {
      objs.forEach(function (o) {
        if (o.parent) o.parent.remove(o);
        if (typeof o.dispose === 'function') { try { o.dispose(); } catch (e) {} }
      });
      objs.length = 0;
      disp.forEach(function (o) { try { o.dispose(); } catch (e) {} });
      disp.length = 0;
    };
  }
})();
