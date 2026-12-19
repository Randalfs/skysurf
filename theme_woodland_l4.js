/* TEMPERATE WOODLAND - detail layer 4: three modelled hero landmarks in the mid and far distance.
   Wraps the 'woodland' chain (theme_woodland.js, _l1, _l2, _l3). Every landmark is built here from procedural
   geometry (no pack assets), so each has its own silhouette and a small story:
     1. Hollow Chapel (mid distance): a ruined stone chapel with ragged walls, lit lancet windows, a rose window,
        a bell tower with a belfry and a spire, and a sapling growing up through the nave.
     2. Lantern Oak (mid-far): a giant hollow oak with root flares, a carved doorway with a lamp, limbs and canopy
        clumps, and a lit treehouse on a branch with a rope ladder down to the ground.
     3. Falls Cliff (far): a stratified cliff with a notch waterfall, a footbridge over the notch, a plunge pool,
        mist, and a pair of stone lanterns on the pool edge.
   Track safety: each footprint centre is at least 2600 + its own radius (horizontal) from EVERY course point, so no
   vertex of any landmark sits within 2600 units of the course, and nothing hovers over the track. Bases use the base
   theme's valley floor formula with a sunk plinth, so no gaps show over uneven ground. Nothing is marked noClear.
   Materials are shared (MeshStandard with procedural canvas maps); each landmark is a handful of merged meshes.
   Animation: waterfall streak scroll, mist drift, and a distance cull every 15 frames. Everything is disposed on teardown. */
(function () {
  'use strict';
  var PI = Math.PI, TAU = PI * 2;

  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function sstep(a, b, v) { var t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
  function fract(v) { return v - Math.floor(v); }
  function hsh(x, y, z) { return fract(Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453); }
  function lerpN(a, b, t) { return a + (b - a) * t; }
  function vnoise(x, y, z) {
    var xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
    var xf = x - xi, yf = y - yi, zf = z - zi;
    var u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf), w = zf * zf * (3 - 2 * zf);
    var c00 = lerpN(hsh(xi, yi, zi), hsh(xi + 1, yi, zi), u), c10 = lerpN(hsh(xi, yi + 1, zi), hsh(xi + 1, yi + 1, zi), u);
    var c01 = lerpN(hsh(xi, yi, zi + 1), hsh(xi + 1, yi, zi + 1), u), c11 = lerpN(hsh(xi, yi + 1, zi + 1), hsh(xi + 1, yi + 1, zi + 1), u);
    return lerpN(lerpN(c00, c10, v), lerpN(c01, c11, v), w);
  }
  function fbm(x, y, z) { return 0.55 * vnoise(x, y, z) + 0.3 * vnoise(x * 2.03, y * 2.03, z * 2.03) + 0.15 * vnoise(x * 4.1, y * 4.1, z * 4.1); }

  function cv(w, h) {
    try { var c = document.createElement('canvas'); c.width = w; c.height = h; var g = c.getContext('2d'); return g ? { c: c, g: g } : null; } catch (e) { return null; }
  }
  /* ashlar masonry: staggered blocks with speckle, one tile per 450 world units (planar UV) */
  function stoneCanvas() {
    var o = cv(512, 512); if (!o) return null;
    var g = o.g, rnd = prng(31), r, x, w, v, k, rh = 64;
    g.fillStyle = 'rgb(120,116,110)'; g.fillRect(0, 0, 512, 512);
    for (r = 0; r < 8; r++) {
      x = -rnd() * 150;
      while (x < 512) {
        w = 92 + rnd() * 120; v = 170 + (rnd() * 60 | 0);
        g.fillStyle = 'rgb(' + v + ',' + (v - 5) + ',' + (v - 14) + ')';
        g.fillRect(x + 2, r * rh + 2, w - 4, rh - 4);
        for (k = 0; k < 26; k++) {
          g.fillStyle = rnd() < 0.5 ? 'rgba(60,55,46,0.22)' : 'rgba(255,255,248,0.22)';
          g.fillRect(x + 4 + rnd() * (w - 8), r * rh + 4 + rnd() * (rh - 8), 1 + rnd() * 3, 1 + rnd() * 2);
        }
        x += w;
      }
    }
    return o.c;
  }
  /* rough cliff rock: blotches, grain and wet streaks, no blocks */
  function rockCanvas() {
    var o = cv(512, 512); if (!o) return null;
    var g = o.g, rnd = prng(57), i, x, y, rr;
    g.fillStyle = 'rgb(150,146,138)'; g.fillRect(0, 0, 512, 512);
    for (i = 0; i < 260; i++) {
      x = rnd() * 512; y = rnd() * 512; rr = 10 + rnd() * 60;
      g.fillStyle = rnd() < 0.5 ? 'rgba(70,66,60,0.16)' : 'rgba(230,226,216,0.14)';
      g.beginPath(); g.ellipse(x, y, rr, rr * (0.4 + rnd() * 0.6), rnd() * PI, 0, TAU); g.fill();
    }
    for (i = 0; i < 2600; i++) {
      g.fillStyle = rnd() < 0.5 ? 'rgba(40,38,34,0.25)' : 'rgba(255,255,250,0.18)';
      g.fillRect(rnd() * 512, rnd() * 512, 1 + rnd() * 2, 1 + rnd() * 2);
    }
    for (i = 0; i < 90; i++) { x = rnd() * 512; g.fillStyle = 'rgba(40,50,46,0.08)'; g.fillRect(x, rnd() * 200, 2 + rnd() * 5, 120 + rnd() * 260); }
    return o.c;
  }
  /* bark: dark and pale vertical fissures on a brown base (lathe UV: u around, v up the trunk) */
  function barkCanvas() {
    var o = cv(256, 512); if (!o) return null;
    var g = o.g, rnd = prng(777), i, x, y, w, h;
    g.fillStyle = 'rgb(150,140,128)'; g.fillRect(0, 0, 256, 512);
    for (i = 0; i < 900; i++) {
      x = rnd() * 256; y = rnd() * 512; w = 1 + rnd() * 5; h = 20 + rnd() * 140;
      g.fillStyle = rnd() < 0.5 ? 'rgba(60,45,35,' + (0.25 + rnd() * 0.35).toFixed(3) + ')' : 'rgba(215,205,190,' + (0.15 + rnd() * 0.25).toFixed(3) + ')';
      g.fillRect(x, y, w, h);
    }
    for (i = 0; i < 120; i++) {
      x = rnd() * 256; y = rnd() * 512;
      g.fillStyle = 'rgba(40,30,24,0.35)'; g.beginPath(); g.ellipse(x, y, 4 + rnd() * 8, 1.5 + rnd() * 2, 0, 0, TAU); g.fill();
    }
    return o.c;
  }
  /* falling-water streaks: vertical alpha strokes, scrolled in animation */
  function streakCanvas() {
    var o = cv(64, 256); if (!o) return null;
    var g = o.g, rnd = prng(88), i;
    g.clearRect(0, 0, 64, 256);
    for (i = 0; i < 70; i++) { g.fillStyle = 'rgba(255,255,255,' + (0.25 + rnd() * 0.55).toFixed(3) + ')'; g.fillRect(rnd() * 64, rnd() * 256, 1 + rnd() * 2.5, 40 + rnd() * 120); }
    return o.c;
  }
  /* soft round sprite for mist */
  function mistCanvas() {
    var o = cv(64, 64); if (!o) return null;
    var rg = o.g.createRadialGradient(32, 32, 0, 32, 32, 32);
    rg.addColorStop(0, 'rgba(255,255,255,0.9)'); rg.addColorStop(0.45, 'rgba(255,255,255,0.35)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
    o.g.fillStyle = rg; o.g.fillRect(0, 0, 64, 64);
    return o.c;
  }

  function themeL4(ctx) {
    var T = ctx.THREE || window.THREE, AR = ctx.path || [];
    if (!T || AR.length <= 4) return function () {};
    var rnd = prng(4411), keepList = [], lands = [], anims = [], alive = true, tt = 0, fr = 0;
    function keep(o) { keepList.push(o); return o; }
    function tex(canvas, rx, ry, srgb) {
      if (!canvas) return null;
      var t = new T.CanvasTexture(canvas);
      t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rx, ry);
      if (srgb) t.colorSpace = T.SRGBColorSpace;
      t.anisotropy = 4; t.needsUpdate = true; return t;
    }
    function mtx(x, y, z, rx, ry, rz, sx, sy, sz) {
      var m = new T.Matrix4();
      m.compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx || 0, ry || 0, rz || 0)),
        new T.Vector3(sx == null ? 1 : sx, sy == null ? 1 : sy, sz == null ? 1 : sz));
      return m;
    }
    /* merge accumulator: one per material per landmark. Triangles get planar UVs when opt.planar is set */
    function Acc(mat) { this.mat = mat; this.P = []; this.N = []; this.U = []; this.C = []; }
    Acc.prototype.add = function (geo, m, col, o) {
      o = o || {};
      var g = geo.index ? geo.toNonIndexed() : geo;
      if (m) g.applyMatrix4(m);
      var pa = g.attributes.position.array, na = g.attributes.normal ? g.attributes.normal.array : null;
      var ua = g.attributes.uv ? g.attributes.uv.array : null, ca = g.attributes.color ? g.attributes.color.array : null;
      var cnt = pa.length / 3, t, k, idx, q, x, y, z, u, v, r, gg, b, mm, L, ax, a, bb, c;
      var s = o.planar || 0, mot = o.mot || 0, cr = col[0], cgc = col[1], cbc = col[2];
      var e1x, e1y, e1z, e2x, e2y, e2z, fx, fy, fz, afx, afy, afz;
      for (t = 0; t < cnt; t += 3) {
        a = t * 3; bb = a + 3; c = a + 6;
        e1x = pa[bb] - pa[a]; e1y = pa[bb + 1] - pa[a + 1]; e1z = pa[bb + 2] - pa[a + 2];
        e2x = pa[c] - pa[a]; e2y = pa[c + 1] - pa[a + 1]; e2z = pa[c + 2] - pa[a + 2];
        fx = e1y * e2z - e1z * e2y; fy = e1z * e2x - e1x * e2z; fz = e1x * e2y - e1y * e2x;
        L = Math.sqrt(fx * fx + fy * fy + fz * fz) || 1; fx /= L; fy /= L; fz /= L;
        afx = Math.abs(fx); afy = Math.abs(fy); afz = Math.abs(fz);
        ax = (afy >= afx && afy >= afz) ? 1 : (afx >= afz ? 0 : 2);
        for (k = 0; k < 3; k++) {
          idx = t + k; q = idx * 3;
          x = pa[q]; y = pa[q + 1]; z = pa[q + 2];
          this.P.push(x, y, z);
          if (na) this.N.push(na[q], na[q + 1], na[q + 2]); else this.N.push(fx, fy, fz);
          if (s) {
            if (ax === 0) { u = z * s; v = y * s; } else if (ax === 1) { u = x * s; v = z * s; } else { u = x * s; v = y * s; }
          } else if (ua) { u = ua[idx * 2]; v = ua[idx * 2 + 1]; } else { u = 0; v = 0; }
          this.U.push(u, v);
          if (ca) { r = ca[q] * cr; gg = ca[q + 1] * cgc; b = ca[q + 2] * cbc; } else { r = cr; gg = cgc; b = cbc; }
          if (mot) { mm = 0.84 + 0.32 * fbm(x * mot, y * mot, z * mot); r *= mm; gg *= mm; b *= mm; }
          this.C.push(r, gg, b);
        }
      }
    };
    Acc.prototype.build = function () {
      var g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(this.P, 3));
      g.setAttribute('normal', new T.Float32BufferAttribute(this.N, 3));
      g.setAttribute('uv', new T.Float32BufferAttribute(this.U, 2));
      g.setAttribute('color', new T.Float32BufferAttribute(this.C, 3));
      g.computeBoundingSphere();
      return g;
    };
    function put(acc, geo, x, y, z, rx, ry, rz, sx, sy, sz, col, opt) { acc.add(geo, mtx(x, y, z, rx, ry, rz, sx, sy, sz), col || [1, 1, 1], opt); }
    /* tapered limb from a to b (cylinder aligned to the segment) */
    function limb(acc, a, b, r0, r1, seg) {
      var d = new T.Vector3().subVectors(b, a), len = d.length();
      var g = new T.CylinderGeometry(r1, r0, len, seg || 7, 1);
      var q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.clone().normalize());
      var m = new T.Matrix4().compose(new T.Vector3().addVectors(a, b).multiplyScalar(0.5), q, new T.Vector3(1, 1, 1));
      acc.add(g, m, [1, 1, 1], { mot: 1 / 200 });
    }
    /* lumpy blob (foliage clump, ivy patch): icosphere with fbm displacement and sphere-like normals */
    function blob(detail, seed) {
      var g = new T.IcosahedronGeometry(1, detail), p = g.attributes.position, n = p.count, nrm = new Float32Array(n * 3), i;
      var x, y, z, l, kk;
      for (i = 0; i < n; i++) {
        x = p.getX(i); y = p.getY(i); z = p.getZ(i); l = Math.sqrt(x * x + y * y + z * z) || 1;
        kk = 1 + 0.2 * (fbm(x * 1.6 + seed, y * 1.6, z * 1.6) - 0.5) + 0.05 * (vnoise(x * 6 + seed, y * 6, z * 6) - 0.5);
        p.setXYZ(i, x * kk, y * kk, z * kk);
        nrm[i * 3] = x / l; nrm[i * 3 + 1] = y / l; nrm[i * 3 + 2] = z / l;
      }
      g.setAttribute('normal', new T.BufferAttribute(nrm, 3));
      return g;
    }
    function clump(acc, x, y, z, r, sx, sy, sz, col, detail) {
      put(acc, blob(detail || 2, rnd() * 10), x, y, z, rnd() * 0.5, rnd() * TAU, rnd() * 0.4, r * sx, r * sy, r * sz, col, { mot: 1 / 180 });
    }
    var GRN = [[0.36, 0.62, 0.22], [0.27, 0.5, 0.2], [0.5, 0.7, 0.3], [0.22, 0.42, 0.18], [0.62, 0.64, 0.26]];
    function grn() { return GRN[Math.floor(rnd() * GRN.length)]; }
    function tint3(r, g, b) { var v = 0.9 + rnd() * 0.14; return [r * v, g * v, b * v]; }

    /* ---------- shared materials and textures (created once per apply, all disposed on teardown) */
    var texStone = keep(tex(stoneCanvas(), 1, 1, true)), texRock = keep(tex(rockCanvas(), 1, 1, true));
    var texBark = keep(tex(barkCanvas(), 3, 3, true)), texStreak = keep(tex(streakCanvas(), 1, 4, true));
    var texMist = keep(tex(mistCanvas(), 1, 1, true));
    var M = {
      stone: keep(new T.MeshStandardMaterial({ map: texStone, vertexColors: true, roughness: 0.9, metalness: 0 })),
      rock: keep(new T.MeshStandardMaterial({ map: texRock, vertexColors: true, roughness: 0.96, metalness: 0 })),
      wood: keep(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0 })),
      bark: keep(new T.MeshStandardMaterial({ map: texBark, vertexColors: true, roughness: 0.94, metalness: 0 })),
      leaf: keep(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0, envMapIntensity: 0.9 })),
      glow: keep(new T.MeshBasicMaterial({ color: 0xffc070 })),
      water: keep(new T.MeshStandardMaterial({ color: 0x2b7fa3, roughness: 0.04, metalness: 0, transparent: true, opacity: 0.92, envMapIntensity: 1.3 })),
      fall: keep(new T.MeshBasicMaterial({ map: texStreak, color: 0xe6f7ff, transparent: true, opacity: 0.8, depthWrite: false, side: T.DoubleSide })),
      foam: keep(new T.MeshBasicMaterial({ color: 0xf2fbff, transparent: true, opacity: 0.35, depthWrite: false, blending: T.AdditiveBlending })),
      mist: keep(new T.PointsMaterial({ map: texMist, color: 0xf0fbff, size: 460, transparent: true, opacity: 0.3, depthWrite: false, blending: T.AdditiveBlending, sizeAttenuation: true }))
    };

    /* ---------- 1. Hollow Chapel */
    function buildChapel(acc) {
      var S = acc('stone', M.stone), RF = acc('roof', M.wood), GL = acc('glow', M.glow), IV = acc('ivy', M.leaf), WD = acc('timber', M.wood);
      var SO = { planar: 1 / 450, mot: 1 / 260 }, W = 900, L = 1400, WH = 520, TN = 60, HX = W / 2 + TN / 2;
      var WIN = [-400, 0, 400], TW = 300, TH = 1250, TX = -560, TZ = -720;
      function tint() { var v = 0.9 + rnd() * 0.14; return [v, v * 0.98, v * 0.93]; }
      /* a lancet opening: stone surround, lit or dark recess, optional pointed hood */
      function opening(x, y, z, th, lit, w, h, cap) {
        put(S, new T.BoxGeometry(w + 30, h + 30, 18), x, y, z, 0, th, 0, 1, 1, 1, tint(), SO);
        if (lit) put(GL, new T.BoxGeometry(w, h, 22), x, y, z, 0, th, 0);
        else put(S, new T.BoxGeometry(w, h, 22), x, y, z, 0, th, 0, 1, 1, 1, [0.1, 0.09, 0.08], SO);
        if (cap) { var hc = w * 0.75; put(S, new T.ConeGeometry((w + 30) * 0.5, hc, 4, 1), x, y + (h + 30) / 2 + hc / 2 - 2, z, 0, th + PI / 4, 0, 1, 1, 1, tint(), SO); }
      }
      /* plinth: nave and tower share one terrace, so no gap shows over uneven ground */
      put(S, new T.BoxGeometry(W + 160, 460, L + 160), 0, -170, 0, 0, 0, 0, 1, 1, 1, [0.92, 0.9, 0.86], SO);
      put(S, new T.BoxGeometry(340, 460, 340), TX, -170, TZ, 0, 0, 0, 1, 1, 1, [0.92, 0.9, 0.86], SO);
      /* side walls: ragged tops, gaps only away from the windows */
      [-1, 1].forEach(function (sd) {
        for (var z0 = -L / 2; z0 < L / 2; z0 += 120) {
          var zc = z0 + 60, near = WIN.some(function (wz) { return Math.abs(zc - wz) < 130; });
          if (!near && rnd() < 0.12) continue;
          var h = clamp(WH + (rnd() - 0.55) * 300, 150, 640);
          if (near) h = Math.max(h, 480);
          put(S, new T.BoxGeometry(TN, h, 122), sd * 450, h / 2, zc, 0, 0, 0, 1, 1, 1, tint(), SO);
        }
        WIN.forEach(function (wz) { opening(sd * (HX + 9), 280, wz, sd * PI / 2, rnd() < 0.6, 110, 260, true); });
      });
      /* back wall: ragged, partly fallen */
      for (var x0 = -450; x0 < 450; x0 += 120) {
        if (rnd() < 0.2) continue;
        var hb = clamp(WH + (rnd() - 0.6) * 260, 120, 600);
        put(S, new T.BoxGeometry(122, hb, TN), x0 + 60, hb / 2, -L / 2, 0, 0, 0, 1, 1, 1, tint(), SO);
      }
      /* front gable: a ragged shape extruded with a bevel, so the silhouette reads from far away */
      var sh = new T.Shape(), gi, gx, gh;
      sh.moveTo(-450, -20); sh.lineTo(450, -20);
      for (gi = 0; gi <= 18; gi++) {
        gx = 450 - gi * 50;
        gh = 500 + 280 * (1 - Math.abs(gx) / 450) + (rnd() - 0.5) * 60;
        if (gi > 0 && gi < 18 && rnd() < 0.15) gh -= 170;
        sh.lineTo(gx, gh);
      }
      sh.lineTo(-450, -20);
      put(S, new T.ExtrudeGeometry(sh, { depth: 60, bevelEnabled: true, bevelThickness: 6, bevelSize: 6, bevelSegments: 2, curveSegments: 1 }), 0, 0, 672, 0, 0, 0, 1, 1, 1, tint(), SO);
      /* doorway with a pointed hood, and a rose window (lit or dark) */
      put(S, new T.BoxGeometry(190, 290, 16), 0, 145, 744, 0, 0, 0, 1, 1, 1, tint(), SO);
      put(S, new T.ConeGeometry(110, 90, 4, 1), 0, 335, 744, 0, PI / 4, 0, 1, 1, 1, tint(), SO);
      put(S, new T.BoxGeometry(150, 250, 10), 0, 125, 752, 0, 0, 0, 1, 1, 1, [0.09, 0.07, 0.06], SO);
      put(S, new T.TorusGeometry(115, 16, 8, 28), 0, 470, 748, 0, 0, 0, 1, 1, 1, tint(), SO);
      if (rnd() < 0.6) put(GL, new T.CircleGeometry(100, 28), 0, 470, 744);
      else put(S, new T.CircleGeometry(100, 28), 0, 470, 744, 0, 0, 0, 1, 1, 1, [0.1, 0.09, 0.08], SO);
      /* interior: a sapling growing up through the nave, and the rafters that survive */
      put(WD, new T.CylinderGeometry(15, 26, 900, 6), 0, 450, 0, 0, 0, 0, 1, 1, 1, [0.5, 0.36, 0.24], { mot: 1 / 120 });
      clump(IV, 0, 1000, 0, 190, 1, 0.8, 1, grn());
      clump(IV, -120, 900, 90, 150, 1, 0.8, 1, grn());
      clump(IV, 110, 1080, -80, 160, 1, 0.8, 1, grn());
      var TH_R = Math.atan2(260, 450), RLEN = Math.sqrt(450 * 450 + 260 * 260);
      for (var zr = -640; zr <= 640; zr += 160) {
        if (rnd() < 0.4) continue;
        [-1, 1].forEach(function (sd) { put(RF, new T.BoxGeometry(RLEN, 26, 22), sd * 225, 650, zr, 0, 0, -sd * TH_R, 1, 1, 1, [0.4, 0.3, 0.2], { mot: 1 / 200 }); });
      }
      put(RF, new T.BoxGeometry(22, 24, L - 40), 0, 778, 0, 0, 0, 0, 1, 1, 1, [0.36, 0.3, 0.24]);
      /* bell tower behind the nave: quoins, belfry openings, cornice, pointed spire with a cross */
      put(S, new T.BoxGeometry(TW, TH, TW), TX, TH / 2, TZ, 0, 0, 0, 1, 1, 1, tint(), SO);
      for (var qy = 20, qi = 0; qy < TH - 40; qy += 110, qi++) {
        var qw = qi % 2 ? 80 : 56;
        [-1, 1].forEach(function (sx) {
          [-1, 1].forEach(function (sz) { put(S, new T.BoxGeometry(qw, 100, qw), TX + sx * (TW / 2 - 10), qy + 50, TZ + sz * (TW / 2 - 10), 0, 0, 0, 1, 1, 1, tint(), SO); });
        });
      }
      [[0, 1], [0, -1], [1, 0], [-1, 0]].forEach(function (n) {
        var fx = TX + n[0] * (TW / 2 + 9), fz = TZ + n[1] * (TW / 2 + 9);
        opening(fx, 1090, fz, Math.atan2(n[0], n[1]), rnd() < 0.7, 120, 200, true);
      });
      put(S, new T.BoxGeometry(340, 44, 340), TX, TH + 22, TZ, 0, 0, 0, 1, 1, 1, tint(), SO);
      put(RF, new T.ConeGeometry(240, 640, 4, 1), TX, TH + 44 + 320, TZ, 0, PI / 4, 0, 1, 1, 1, [0.36, 0.34, 0.32]);
      put(RF, new T.BoxGeometry(14, 150, 14), TX, TH + 44 + 640 + 75, TZ, 0, 0, 0, 1, 1, 1, [0.72, 0.6, 0.36]);
      put(RF, new T.BoxGeometry(90, 14, 14), TX, TH + 44 + 640 + 40, TZ, 0, 0, 0, 1, 1, 1, [0.72, 0.6, 0.36]);
      /* churchyard: headstones and a tall cross on the lawn in front */
      for (var gi2 = 0; gi2 < 14; gi2++) {
        var gx2 = -520 + rnd() * 1040, gz2 = 820 + rnd() * 380, gh2 = 150 + rnd() * 60, gy = (rnd() - 0.5) * 0.2;
        put(S, new T.BoxGeometry(84, gh2, 20), gx2, -200 + gh2 / 2, gz2, 0, gy, 0, 1, 1, 1, tint(), SO);
        put(S, new T.CylinderGeometry(42, 42, 20, 10), gx2, -200 + gh2, gz2, PI / 2, gy, 0, 1, 1, 1, tint(), SO);
      }
      put(S, new T.BoxGeometry(44, 300, 30), 0, -200 + 150, 1000, 0, 0, 0, 1, 1, 1, tint(), SO);
      put(S, new T.BoxGeometry(170, 40, 30), 0, -200 + 250, 1000, 0, 0, 0, 1, 1, 1, tint(), SO);
      /* ivy: clumps climbing the side walls, the gable and the tower */
      for (var iv = 0; iv < 170; iv++) {
        var pick = rnd(), ix, iy, iz, ith = 0, nz2;
        if (pick < 0.5) { var isd = rnd() < 0.5 ? -1 : 1; ix = isd * 484; iy = rnd() * 330 - 40; iz = (rnd() - 0.5) * 1280; ith = isd * PI / 2; }
        else if (pick < 0.75) { ix = (rnd() - 0.5) * 760; iy = rnd() * 340 - 30; iz = 748; }
        else { var tf = Math.floor(rnd() * 4), tn = [[0, 1], [0, -1], [1, 0], [-1, 0]][tf]; ix = TX + tn[0] * (TW / 2 + 6) + (rnd() - 0.5) * 220 * (tn[1] ? 1 : 0); iz = TZ + tn[1] * (TW / 2 + 6) + (rnd() - 0.5) * 220 * (tn[0] ? 1 : 0); iy = rnd() * 900 + 60; ith = Math.atan2(tn[0], tn[1]); }
        nz2 = grn();
        put(IV, blob(1, rnd() * 10), ix, iy, iz, 0, ith, 0, 30 + rnd() * 40, 40 + rnd() * 70, 8 + rnd() * 8, [nz2[0] * 0.85, nz2[1] * 0.85, nz2[2] * 0.85], { mot: 1 / 120 });
      }
    }

    /* ---------- 2. Lantern Oak: giant hollow oak with a treehouse */
    function buildTree(acc) {
      var BK = acc('bark', M.bark), LF = acc('leaf', M.leaf), WD = acc('wood', M.wood), GL = acc('glow', M.glow);
      var i, k, k2, x, y, z, s, yy, rr;
      var rootA = [];
      for (k = 0; k < 6; k++) rootA.push(k * TAU / 6 + (rnd() - 0.5) * 0.6);
      /* trunk: lathe profile with a root flare at the base, then displaced with bark lumps and buttress roots */
      var pts = [];
      for (s = 0; s <= 56; s++) {
        yy = -200 + s * 1760 / 56;
        rr = 165 + 150 * Math.exp(-(yy + 200) / 140) - 0.035 * Math.max(0, yy);
        rr *= 1 - 0.55 * sstep(1300, 1560, yy);
        pts.push(new T.Vector2(Math.max(rr, 30), yy));
      }
      pts.push(new T.Vector2(0.001, 1600));
      var lg = new T.LatheGeometry(pts, 30), lp = lg.attributes.position;
      for (i = 0; i < lp.count; i++) {
        x = lp.getX(i); y = lp.getY(i); z = lp.getZ(i);
        var rad = Math.sqrt(x * x + z * z), ang = Math.atan2(z, x), rw = 0;
        for (k = 0; k < 6; k++) rw += Math.pow(Math.max(0, Math.cos(ang - rootA[k])), 18);
        var lift = Math.exp(-(y + 200) / 150);
        var kk = 1 + 0.06 * (fbm(x * 0.006, y * 0.004, z * 0.006) - 0.5) + 0.025 * Math.sin(ang * 13 + y * 0.003);
        var nr = rad * kk + 150 * Math.min(1, rw) * lift;
        lp.setXYZ(i, Math.cos(ang) * nr, y, Math.sin(ang) * nr);
      }
      lg.computeVertexNormals();
      put(BK, lg, 0, 0, 0, 0, 0, 0, 1, 1, 1, [0.92, 0.86, 0.8], { mot: 1 / 220 });
      /* carved doorway on the course side (+z): frame, dark interior and a lamp */
      put(WD, new T.BoxGeometry(200, 380, 30), 0, 190, 215, 0, 0, 0, 1, 1, 1, [0.08, 0.06, 0.05]);
      put(WD, new T.BoxGeometry(36, 400, 50), -118, 200, 232, 0, 0, 0, 1, 1, 1, [0.46, 0.32, 0.2], { mot: 1 / 150 });
      put(WD, new T.BoxGeometry(36, 400, 50), 118, 200, 232, 0, 0, 0, 1, 1, 1, [0.46, 0.32, 0.2], { mot: 1 / 150 });
      put(WD, new T.BoxGeometry(272, 36, 50), 0, 400, 232, 0, 0, 0, 1, 1, 1, [0.46, 0.32, 0.2], { mot: 1 / 150 });
      put(GL, new T.BoxGeometry(110, 120, 10), 0, 150, 236);
      put(GL, new T.SphereGeometry(26, 10, 8), 0, 470, 255);
      put(WD, new T.BoxGeometry(4, 70, 4), 0, 520, 250, 0, 0, 0, 1, 1, 1, [0.2, 0.16, 0.12]);
      /* limbs: nine main limbs with two sub-limbs each, tips carry canopy clumps */
      var PX = 450, PY = 1120, tips = [];
      limb(BK, new T.Vector3(0, 1060, 0), new T.Vector3(PX, PY, 0), 52, 24);
      for (k = 0; k < 9; k++) {
        var a = k * 2.399 + rnd() * 0.35, h0 = 760 + rnd() * 420, ln = 560 + rnd() * 420, lift2 = 140 + rnd() * 240;
        var A0 = new T.Vector3(Math.cos(a) * 110, h0, Math.sin(a) * 110), A1 = new T.Vector3(Math.cos(a) * ln, h0 + lift2, Math.sin(a) * ln);
        limb(BK, A0, A1, 66, 22, 7); tips.push(A1);
        for (k2 = 0; k2 < 2; k2++) {
          var P0 = A0.clone().lerp(A1, 0.55 + k2 * 0.2), a2 = a + (k2 ? 0.9 : -0.9) + (rnd() - 0.5) * 0.4, l2 = 300 + rnd() * 260;
          var A2 = new T.Vector3(P0.x + Math.cos(a2) * l2, P0.y + 140 + rnd() * 180, P0.z + Math.sin(a2) * l2);
          limb(BK, P0, A2, 30, 10, 6); tips.push(A2);
        }
      }
      tips.forEach(function (p, idx) {
        var R = idx % 3 === 0 ? 290 : 200;
        clump(LF, p.x, p.y + 40, p.z, R * (0.9 + rnd() * 0.25), 1.1, 0.78, 1.05, grn());
        if (rnd() < 0.6) clump(LF, p.x + (rnd() - 0.5) * 160, p.y + 10, p.z + (rnd() - 0.5) * 160, R * 0.7, 1, 0.8, 1, grn());
        if (idx % 4 === 1) put(GL, new T.SphereGeometry(18, 8, 6), p.x, p.y - 40, p.z);
      });
      for (k = 0; k < 12; k++) {
        var ca = rnd() * TAU, rc = 120 + rnd() * 160;
        clump(LF, Math.cos(ca) * rc, 1380 + rnd() * 200, Math.sin(ca) * rc, 220 + rnd() * 60, 1.1, 0.8, 1, grn());
      }
      clump(LF, 0, 1560, 0, 200, 1, 0.8, 1, grn());
      /* treehouse on the east limb: planked deck, braces, cabin with pitched roof, lit windows, chimney */
      var DK = [0.6, 0.45, 0.28];
      for (var pz = -190; pz <= 190; pz += 46) put(WD, new T.BoxGeometry(560, 16, 42), PX, PY, pz, 0, 0, 0, 1, 1, 1, tint3(DK[0], DK[1], DK[2]), { mot: 1 / 200 });
      limb(WD, new T.Vector3(120, 980, 0), new T.Vector3(250, PY - 12, 170), 14, 8);
      limb(WD, new T.Vector3(120, 980, 0), new T.Vector3(250, PY - 12, -170), 14, 8);
      put(WD, new T.BoxGeometry(300, 230, 250), PX, PY + 8 + 115, 0, 0, 0, 0, 1, 1, 1, [0.66, 0.5, 0.34], { mot: 1 / 180 });
      var rsh = new T.Shape();
      rsh.moveTo(-190, 0); rsh.lineTo(190, 0); rsh.lineTo(0, 150); rsh.closePath();
      put(WD, new T.ExtrudeGeometry(rsh, { depth: 300, bevelEnabled: false }), PX, PY + 8 + 230, -150, 0, 0, 0, 1, 1, 1, [0.36, 0.27, 0.2]);
      put(WD, new T.BoxGeometry(44, 170, 44), PX + 100, PY + 8 + 250, -60, 0, 0, 0, 1, 1, 1, [0.5, 0.48, 0.45]);
      put(WD, new T.BoxGeometry(74, 150, 8), PX, PY + 8 + 75, 126, 0, 0, 0, 1, 1, 1, [0.1, 0.07, 0.05]);
      put(GL, new T.BoxGeometry(70, 90, 8), PX - 75, PY + 8 + 150, 126);
      put(GL, new T.BoxGeometry(8, 90, 80), PX + 151, PY + 8 + 150, 0);
      put(GL, new T.BoxGeometry(8, 90, 80), PX - 151, PY + 8 + 150, 0);
      put(GL, new T.SphereGeometry(16, 8, 6), PX + 60, PY + 8 + 170, 150);
      /* rope ladder from the platform edge to the ground */
      var LX = 735;
      put(WD, new T.BoxGeometry(6, 1300, 6), LX, 470, -40, 0, 0, 0, 1, 1, 1, [0.5, 0.4, 0.28]);
      put(WD, new T.BoxGeometry(6, 1300, 6), LX, 470, 40, 0, 0, 0, 1, 1, 1, [0.5, 0.4, 0.28]);
      for (var ry2 = -150; ry2 <= 1100; ry2 += 60) put(WD, new T.BoxGeometry(6, 6, 90), LX, ry2, 0, 0, 0, 0, 1, 1, 1, [0.5, 0.4, 0.28]);
    }

    /* ---------- 3. Falls Cliff: stratified rock with a notch waterfall, footbridge and plunge pool */
    function buildCliff(acc, grp) {
      var CW = 2200, CH = 2000, CD = 600;
      var rockA = acc('rock', M.rock), stoneA = acc('stone', M.stone), woodA = acc('wood', M.wood), glowA = acc('glow', M.glow);
      function fDisp(x, y) {
        var u = x / CW, bul = 200 * (1 - 4 * u * u), lay = Math.floor((y + 400) / 170);
        return bul + (hsh(lay, 3.1, 7.7) - 0.5) * 130 + (fbm(x / 320, y / 150, 1.7) - 0.45) * 170;
      }
      function frontZ(x, y) { return CD / 2 + fDisp(x, y); }
      /* rock block: front face pushed out by the strata, top notched for the falls, coloured per layer */
      var cg = new T.BoxGeometry(CW, CH + 400, CD, 48, 40, 8);
      cg.translate(0, (CH - 400) / 2, 0);
      var P = cg.attributes.position, n = P.count, C = new Float32Array(n * 3), i;
      var PAL = [[0.56, 0.53, 0.48], [0.67, 0.63, 0.56], [0.49, 0.5, 0.49], [0.62, 0.53, 0.43], [0.74, 0.72, 0.66]];
      for (i = 0; i < n; i++) {
        var x = P.getX(i), y0 = P.getY(i), z = P.getZ(i), w = clamp((z + CD / 2) / CD, 0, 1);
        var y = y0;
        z += fDisp(x, y0) * w;
        if (y0 > CH - 1) y = y0 - 380 * Math.exp(-(x * x) / (170 * 170));
        P.setXYZ(i, x, y, z);
        var lay = Math.floor((y0 + 400) / 170), pc = PAL[Math.floor(hsh(lay, 9.1, 2.3) * PAL.length)];
        var m = 0.86 + 0.28 * fbm(x / 140, y0 / 90, z / 140);
        var moss = sstep(160, 0, y0) * (fbm(x / 220, 3.3, z / 220) > 0.45 ? 1 : 0.35);
        var wet = (Math.abs(x) < 260 && y0 > CH - 700) ? 0.78 : 1;
        if (Math.abs(x) < 150 && y0 > 200 && y0 < CH - 40) wet *= 0.86;
        C[i * 3] = (pc[0] * (1 - moss) + 0.36 * moss) * m * wet;
        C[i * 3 + 1] = (pc[1] * (1 - moss) + 0.47 * moss) * m * wet;
        C[i * 3 + 2] = (pc[2] * (1 - moss) + 0.22 * moss) * m * wet;
      }
      P.needsUpdate = true;
      cg.setAttribute('color', new T.BufferAttribute(C, 3));
      cg.computeVertexNormals();
      rockA.add(cg, null, [1, 1, 1], { planar: 1 / 600 });

      /* waterfall: a ribbon hugging the rock face from the notch to the pool */
      var yTop = CH - 400, yBot = 10, Hf = yTop - yBot, yc = (yTop + yBot) / 2;
      var fg = new T.PlaneGeometry(180, Hf, 2, 36), fp = fg.attributes.position;
      for (i = 0; i < fp.count; i++) { var lx = fp.getX(i), wy = fp.getY(i) + yc; fp.setXYZ(i, lx, wy, frontZ(lx, wy) + 18); }
      fp.needsUpdate = true; fg.computeBoundingSphere();
      var fall = new T.Mesh(keep(fg), M.fall); fall.frustumCulled = false; grp.add(fall);

      /* plunge pool, foam ring and mist */
      var pg = new T.CircleGeometry(700, 40); pg.rotateX(-PI / 2);
      var pool = new T.Mesh(keep(pg), M.water); pool.position.set(0, 0, 1000); pool.receiveShadow = false; grp.add(pool);
      var rg = new T.RingGeometry(150, 330, 36); rg.rotateX(-PI / 2);
      var foam = new T.Mesh(keep(rg), M.foam); foam.position.set(0, 6, frontZ(0, 0) + 160); grp.add(foam);
      var NMIST = 90, mp = new Float32Array(NMIST * 3), mr = prng(606), f0 = frontZ(0, 0);
      for (i = 0; i < NMIST; i++) { mp[i * 3] = (mr() - 0.5) * 1200; mp[i * 3 + 1] = mr() * 260; mp[i * 3 + 2] = f0 + 150 + mr() * 400; }
      var mg = new T.BufferGeometry(); mg.setAttribute('position', new T.BufferAttribute(mp, 3));
      var mist = new T.Points(keep(mg), M.mist); mist.frustumCulled = false; grp.add(mist);

      /* wooden footbridge spanning the notch */
      for (var bx = -440; bx <= 440; bx += 55) put(woodA, new T.BoxGeometry(48, 14, 130), bx, CH + 6, 0, 0, 0, 0, 1, 1, 1, [0.6, 0.44, 0.26], { mot: 1 / 200 });
      [-60, 60].forEach(function (sz) {
        put(woodA, new T.BoxGeometry(900, 12, 12), 0, CH + 80, sz, 0, 0, 0, 1, 1, 1, [0.5, 0.36, 0.22]);
        [-440, 440].forEach(function (px) { put(woodA, new T.BoxGeometry(12, 80, 12), px, CH + 46, sz, 0, 0, 0, 1, 1, 1, [0.5, 0.36, 0.22]); });
      });
      /* two stone lanterns on the pool edge, lit */
      function lantern(x, z) {
        put(stoneA, new T.BoxGeometry(120, 50, 120), x, -175, z, 0, 0, 0, 1, 1, 1, [0.8, 0.8, 0.78]);
        put(stoneA, new T.CylinderGeometry(26, 36, 190, 8), x, -55, z, 0, 0, 0, 1, 1, 1, [0.8, 0.8, 0.78]);
        put(stoneA, new T.BoxGeometry(120, 25, 120), x, 52, z, 0, 0, 0, 1, 1, 1, [0.8, 0.8, 0.78]);
        put(glowA, new T.BoxGeometry(70, 80, 70), x, 105, z);
        put(stoneA, new T.ConeGeometry(78, 90, 4, 1), x, 190, z, 0, PI / 4, 0, 1, 1, 1, [0.52, 0.5, 0.47]);
      }
      lantern(-850, 800); lantern(850, 800);

      /* pool, foam and mist are not in the merged meshes, so report their reach: the pool reaches 1000 + 700 */
      return { reach: 1700, anim: function (t) { texStreak.offset.y = -t * 0.9; M.mist.opacity = 0.26 + 0.07 * Math.sin(t * 0.8); } };
    }

    /* ---------- placement: rejection sampling against EVERY course point */
    function nearest(x, z) {
      var best = 1e18, bi = 0, q, dx, dz, d;
      for (q = 0; q < AR.length; q++) { dx = x - AR[q].p[0]; dz = z - AR[q].p[2]; d = dx * dx + dz * dz; if (d < best) { best = d; bi = q; } }
      return { d: Math.sqrt(best), i: bi };
    }
    function findSpot(lo, hi, R, frac, side0) {
      /* try the wanted lateral band first, then widen it (never past the floor ribbon's 15500) */
      for (var t = 0; t < 240; t++) {
        var widen = 1 + Math.floor(t / 80) * 0.25;
        var fi = clamp(Math.round((frac + (rnd() - 0.5) * 0.25) * (AR.length - 1)), 0, AR.length - 1);
        var Q = AR[fi], sd = side0 || (rnd() < 0.5 ? -1 : 1), Lt = lo + (Math.min(hi * widen, 15500) - lo) * rnd();
        var rl = Math.sqrt(Q.r[0] * Q.r[0] + Q.r[2] * Q.r[2]) || 1, ux = Q.r[0] / rl, uz = Q.r[2] / rl;
        var x = Q.p[0] + ux * Lt * sd, z = Q.p[2] + uz * Lt * sd;
        if (nearest(x, z).d < 2600 + R) continue;
        var nn = nearest(x, z), N2 = AR[nn.i];
        var rl2 = Math.sqrt(N2.r[0] * N2.r[0] + N2.r[2] * N2.r[2]) || 1;
        var lat = ((x - N2.p[0]) * N2.r[0] + (z - N2.p[2]) * N2.r[2]) / rl2;
        /* same floor formula as theme_woodland.js (including its wave term), so the origin sits on the drawn valley floor */
        var fsN = Math.max(-1, Math.min(1, lat / 16000));
        var wob = (Math.sin(nn.i * 0.37 + fsN * 5) + Math.sin(nn.i * 0.11 - fsN * 9)) * 120;
        return { x: x, y: N2.p[1] - 1600 - 600 * Math.abs(fsN) + wob, z: z, th: Math.atan2(-sd * ux, -sd * uz) };
      }
      return null;
    }
    /* the landmark's true horizontal reach is measured from its built vertices (group-local, so rotation-invariant).
       A landmark is kept only if the nearest course point is at least 2600 beyond that reach: by the triangle
       inequality every vertex then clears the whole course by 2600. Otherwise it is dropped before it reaches the scene. */
    var LCLR = 2600;
    function landmark(spot, R, build) {
      var grp = new T.Group(), B = {};
      grp.position.set(spot.x, spot.y, spot.z); grp.rotation.y = spot.th;
      function acc(key, mat) { return B[key] || (B[key] = new Acc(mat)); }
      var res = build(acc, grp), r2 = 0, reach, keys = Object.keys(B), q;
      if (res && res.reach) r2 = res.reach * res.reach;
      keys.forEach(function (k) {
        var P = B[k].P;
        for (q = 0; q < P.length; q += 3) { var d2 = P[q] * P[q] + P[q + 2] * P[q + 2]; if (d2 > r2) r2 = d2; }
      });
      reach = Math.sqrt(r2);
      if (nearest(spot.x, spot.z).d - reach < LCLR) { console.warn('woodland l4: landmark dropped, too close to course'); return null; }
      keys.forEach(function (k) {
        var a = B[k]; if (!a.P.length) return;
        grp.add(new T.Mesh(keep(a.build()), a.mat));
      });
      ctx.add(grp);
      lands.push({ g: grp, R: reach });
      if (res && res.anim) anims.push(res.anim);
      return grp;
    }

    var sChapel = findSpot(8000, 9500, 1400, 0.22, -1);
    var sTree = findSpot(10500, 12500, 1800, 0.55, 1);
    var sCliff = findSpot(13200, 14800, 1800, 0.8, -1);
    if (sChapel) landmark(sChapel, 1250, function (acc) { buildChapel(acc); });
    if (sTree) landmark(sTree, 1300, function (acc) { buildTree(acc); });
    if (sCliff) landmark(sCliff, 1750, function (acc, grp) { return buildCliff(acc, grp); });

    /* animation: waterfall and mist, plus a distance cull every 15 frames (beyond the fog nothing is drawn) */
    ctx.addAnimated(function (t, dt) {
      if (!alive) return;
      tt += Math.min(0.05, dt || 0.016);
      for (var a = 0; a < anims.length; a++) anims[a](tt);
      if ((fr++ % 15) === 0 && ctx.camera) {
        var cp = ctx.camera.position;
        for (var l = 0; l < lands.length; l++) {
          var p = lands[l].g.position, dx = cp.x - p.x, dy = cp.y - p.y, dz = cp.z - p.z;
          lands[l].g.visible = Math.sqrt(dx * dx + dy * dy + dz * dz) - lands[l].R < 24000;
        }
      }
    });

    return function dispose() {
      alive = false;
      lands.splice(0).forEach(function (o) { if (o.g.parent) o.g.parent.remove(o.g); });
      anims.length = 0;
      keepList.splice(0).forEach(function (o) { try { if (o && o.dispose) o.dispose(); } catch (e) {} });
    };
  }

  window.ThemePack = window.ThemePack || [];
  var list = window.ThemePack, base = null;
  for (var i = 0; i < list.length; i++) if (list[i].id === 'woodland') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx);
    var d2 = null;
    try { d2 = themeL4(ctx); } catch (e) { console.error('woodland l4', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };
})();
