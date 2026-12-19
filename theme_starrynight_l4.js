/* INSIDE A VAN GOGH - detail layer 4: three hero landmarks in the mid and far distance, wrapped around the base theme 'starrynight'.
   Each one tells a short story and is modelled from procedural parts (no pack assets, no textures from outside):
     0 The Yellow House: ochre two-storey house with a terracotta gable roof, blue shutters, a picket fence, a sunflower
       border and a flame cypress on each side. Its lit windows share one pane texture (warm and cool glass).
     1 Monastery on the Rock: a lumpy cliff plateau with a cloister arcade, a chapel with a rose window, a blue-roofed
       bell tower with a gold finial, a stair cut up the rock face and a lantern at the top.
     2 Night Café Terrace: a yellow facade with a seven-column colonnade, striped awning, hanging lanterns, a paved
       terrace with tables and parasols, and two tall cypresses framing the square.
   Each landmark centre sits 4200-12000 units sideways of the course, and its footprint radius (RAD) clears every course
   point by at least 2600 units, so nothing enters the flight corridor. Each landmark is three meshes (painted body with
   vertex colour, glass with a shared pane texture, glowing lamps), about 9 draw calls in total. Nothing casts shadows,
   nothing is allocated per frame, and every geometry, material and texture is disposed on teardown. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null;
  for (var i = 0; i < list.length; i++) if (list[i].id === 'starrynight') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('starrynight l4', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var PI = Math.PI, HW = 16000, LAT0 = 4200, LAT1 = 12000, CLEAR = 2600;
  /* horizontal footprint radius of each landmark (house, monastery with stair, cafe with cypresses) */
  var RAD = [700, 1200, 820];
  /* where along the course each landmark sits (fraction of the course length) */
  var FRAC = [0.18, 0.5, 0.82];
  var CYP_PTS = [[0, 0], [55, 20], [100, 160], [128, 360], [128, 640], [92, 880], [48, 1040], [0, 1100]];

  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function cv(w, h) {
    try { var c = document.createElement('canvas'); c.width = w; c.height = h; var g = c.getContext('2d'); return g ? { c: c, g: g } : null; } catch (e) { return null; }
  }

  /* 2x2 window panes: warm lit glass in three quadrants, one cool unlit pane; dark mullions between them */
  function winCanvas() {
    var o = cv(256, 256); if (!o) return null;
    var g = o.g, ix, iy, x, y, gr, warm;
    g.fillStyle = '#24283f'; g.fillRect(0, 0, 256, 256);
    for (iy = 0; iy < 2; iy++) for (ix = 0; ix < 2; ix++) {
      x = 14 + ix * 118; y = 14 + iy * 118;
      warm = !(ix === 0 && iy === 1);
      gr = g.createLinearGradient(0, y, 0, y + 110);
      if (warm) { gr.addColorStop(0, '#fff6c2'); gr.addColorStop(0.55, '#ffd458'); gr.addColorStop(1, '#f0a53a'); }
      else { gr.addColorStop(0, '#6f94d2'); gr.addColorStop(1, '#2c4a8a'); }
      g.fillStyle = gr; g.fillRect(x, y, 110, 110);
    }
    return o.c;
  }

  function build(ctx) {
    var T = ctx.THREE || window.THREE, path = ctx.path || [], PL = path.length;
    if (!T || PL < 8 || typeof ctx.add !== 'function') return null;

    var rnd = prng(40961), alive = true, geos = [], mats = [], texs = [], groups = [], animList = [];
    function G(g) { geos.push(g); return g; }
    function MX(x, y, z, o) {
      var q = new T.Quaternion(), s = (o && o.s) || [1, 1, 1];
      if (o && o.rot) q.setFromEuler(new T.Euler(o.rot[0], o.rot[1], o.rot[2]));
      return new T.Matrix4().compose(new T.Vector3(x, y, z), q, new T.Vector3(s[0], s[1], s[2]));
    }
    /* a part is {g: geometry, m: local matrix, c: paint colour}; parts are baked into one buffer per list */
    function P(L, g, c, x, y, z, o) { L.push({ g: g, m: MX(x, y, z, o), c: c }); }

    /* shared unit primitives, scaled per instance */
    var uBox = G(new T.BoxGeometry(1, 1, 1)), uCyl = G(new T.CylinderGeometry(1, 1, 1, 14, 1)),
        uCone = G(new T.ConeGeometry(1, 1, 14, 1)), uSph = G(new T.SphereGeometry(1, 14, 10)), uPl = G(new T.PlaneGeometry(1, 1));
    var cypGeo = G(new T.LatheGeometry(CYP_PTS.map(function (q) { return new T.Vector2(q[0], q[1]); }), 12));

    function BX(L, w, h, d, x, y, z, c, ry, rx) { P(L, uBox, c, x, y, z, { s: [w, h, d], rot: [rx || 0, ry || 0, 0] }); }
    function CY(L, r, h, x, y, z, c) { P(L, uCyl, c, x, y, z, { s: [r, h, r] }); }
    function CO(L, r, h, x, y, z, c) { P(L, uCone, c, x, y, z, { s: [r, h, r] }); }
    function SP(L, r, x, y, z, c) { P(L, uSph, c, x, y, z, { s: [r, r, r] }); }
    /* glass pane facing +Z by default; ry = PI/2 faces +X, -PI/2 faces -X, PI faces -Z */
    function WIN(L, w, h, x, y, z, ry) { P(L, uPl, 0xffffff, x, y, z, { s: [w, h, 1], rot: [0, ry || 0, 0] }); }

    /* gable roof: ridge runs along X at z = cz, eaves at z = cz +- (D/2 + oh), gable ends at x = cx +- W/2 */
    function TR(L, tris, c, ref) {
      var pos = [], nor = [], t, A, B, C, ux, uy, uz, vx, vy, vz, nx, ny, nz, dd, l, tmp;
      for (t = 0; t < tris.length; t++) {
        A = tris[t][0]; B = tris[t][1]; C = tris[t][2];
        ux = B[0] - A[0]; uy = B[1] - A[1]; uz = B[2] - A[2];
        vx = C[0] - A[0]; vy = C[1] - A[1]; vz = C[2] - A[2];
        nx = uy * vz - uz * vy; ny = uz * vx - ux * vz; nz = ux * vy - uy * vx;
        dd = nx * ((A[0] + B[0] + C[0]) / 3 - ref[0]) + ny * ((A[1] + B[1] + C[1]) / 3 - ref[1]) + nz * ((A[2] + B[2] + C[2]) / 3 - ref[2]);
        if (dd < 0) { tmp = B; B = C; C = tmp; nx = -nx; ny = -ny; nz = -nz; }
        l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1; nx /= l; ny /= l; nz /= l;
        pos.push(A[0], A[1], A[2], B[0], B[1], B[2], C[0], C[1], C[2]);
        nor.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
      }
      var g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      g.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
      P(L, G(g), c, 0, 0, 0);
    }
    function GABLE(L, cx, cz, W, D, y0, y1, c, oh) {
      var x0 = cx - W / 2, x1 = cx + W / 2, zf = cz + D / 2 + oh, zb = cz - D / 2 - oh, zr = cz;
      TR(L, [
        [[x0, y0, zf], [x1, y0, zf], [x1, y1, zr]], [[x0, y0, zf], [x1, y1, zr], [x0, y1, zr]],
        [[x0, y0, zb], [x1, y0, zb], [x1, y1, zr]], [[x0, y0, zb], [x1, y1, zr], [x0, y1, zr]],
        [[x1, y0, zf], [x1, y0, zb], [x1, y1, zr]], [[x0, y0, zf], [x0, y1, zr], [x0, y0, zb]]
      ], c, [cx, y0 + (y1 - y0) * 0.2, cz]);
    }

    /* bake a part list into one geometry: positions, normals, uv (zero when a part has none), per-triangle colour variation */
    function bake(L, jit) {
      var pos = [], nor = [], uv = [], col = [], tmp = new T.Color(), f = 1, k, n, p, g, Pa, Na, Ua, tint;
      for (p = 0; p < L.length; p++) {
        var src = L[p].g;
        g = src.index ? src.toNonIndexed() : src.clone();
        g.applyMatrix4(L[p].m);
        Pa = g.attributes.position.array; Na = g.attributes.normal.array; Ua = g.attributes.uv ? g.attributes.uv.array : null;
        n = Pa.length / 3; tmp.set(L[p].c); tint = 1 + (rnd() - 0.5) * jit;
        for (k = 0; k < n; k++) {
          if (k % 3 === 0) f = tint * (1 + (rnd() - 0.5) * jit * 0.5);
          pos.push(Pa[k * 3], Pa[k * 3 + 1], Pa[k * 3 + 2]);
          nor.push(Na[k * 3], Na[k * 3 + 1], Na[k * 3 + 2]);
          uv.push(Ua ? Ua[k * 2] : 0, Ua ? Ua[k * 2 + 1] : 0);
          col.push(Math.min(1, tmp.r * f), Math.min(1, tmp.g * f), Math.min(1, tmp.b * f));
        }
        g.dispose();
      }
      var out = G(new T.BufferGeometry());
      out.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      out.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
      out.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
      out.setAttribute('color', new T.Float32BufferAttribute(col, 3));
      return out;
    }

    /* shared materials: painted stone and wood (vertex colour), lit glass (pane texture as emissive), lamps */
    var paint = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0.02 });
    var wc = winCanvas(), winTex = null;
    if (wc) { winTex = new T.CanvasTexture(wc); winTex.colorSpace = T.SRGBColorSpace; winTex.anisotropy = 4; texs.push(winTex); }
    var glassMat = new T.MeshStandardMaterial({ color: 0xffffff, map: winTex, emissive: 0xffffff, emissiveMap: winTex, emissiveIntensity: 1.25, roughness: 0.35, metalness: 0 });
    var glowMat = new T.MeshStandardMaterial({ color: 0xffdd77, emissive: 0xffb830, emissiveIntensity: 1.6, roughness: 0.4, metalness: 0 });
    mats.push(paint, glassMat, glowMat);
    function mesh(L, jit, mat) { var m = new T.Mesh(bake(L, jit), mat); m.castShadow = false; m.receiveShadow = false; return m; }

    /* ---------- 0: The Yellow House ---------- */
    function houseBuild(L, GL, LM) {
      var W = 780, D = 520, zF = D / 2, k, x;
      BX(L, W + 40, 60, D + 40, 0, 30, 0, 0x7d6a4c);                 /* stone plinth */
      BX(L, W, 480, D, 0, 300, 0, 0xe2b04a);                         /* ochre walls, 60..540 */
      BX(L, W + 14, 16, D + 14, 0, 300, 0, 0xf2d27e);                /* string course */
      BX(L, W + 36, 26, D + 36, 0, 553, 0, 0xf4dc8a);                /* cornice */
      GABLE(L, 0, 0, W + 60, D, 566, 796, 0x9c4a2e, 40);             /* terracotta roof */
      BX(L, W + 70, 18, 24, 0, 802, 0, 0x6a2f1c);                    /* ridge cap */
      BX(L, 78, 240, 78, 240, 690, -110, 0x8a4a33);                  /* chimney */
      BX(L, 96, 16, 96, 240, 822, -110, 0x5a3026);
      /* front door, lintel, path and sconces */
      BX(L, 112, 214, 10, 0, 167, zF + 4, 0x2b3f7a);
      BX(L, 136, 16, 18, 0, 282, zF + 8, 0xf4dc8a);
      BX(L, 120, 3, 230, 0, 1.5, zF + 115, 0xb8985e);
      SP(LM, 14, -96, 300, zF + 16, 0xffffff); SP(LM, 14, 96, 300, zF + 16, 0xffffff);
      /* front windows with sills and blue shutters: two rows, one above the door */
      [[-250, 205, 128], [250, 205, 128], [-250, 420, 120], [0, 420, 120], [250, 420, 120]].forEach(function (q) {
        WIN(GL, 96, q[2], q[0], q[1], zF + 5);
        BX(L, 116, 12, 16, q[0], q[1] - q[2] / 2 - 6, zF + 8, 0xf6e09a);
        BX(L, 30, q[2] + 6, 10, q[0] - 63, q[1], zF + 6, 0x2f5fae);
        BX(L, 30, q[2] + 6, 10, q[0] + 63, q[1], zF + 6, 0x2f5fae);
      });
      /* side windows, two per floor per side */
      [-1, 1].forEach(function (sd) {
        [-120, 120].forEach(function (z) {
          WIN(GL, 96, 128, sd * (W / 2 + 5), 205, z, sd * PI / 2);
          WIN(GL, 96, 120, sd * (W / 2 + 5), 420, z, sd * PI / 2);
        });
      });
      /* back windows */
      [-200, 200].forEach(function (xx) { WIN(GL, 96, 128, xx, 205, -zF - 5, PI); WIN(GL, 96, 120, xx, 420, -zF - 5, PI); });
      /* picket fence, sunflower border in front of it, garden path */
      for (x = -360; x <= 360; x += 60) BX(L, 8, 70, 8, x, 35, zF + 230, 0xefe3c4);
      BX(L, 730, 6, 6, 0, 52, zF + 230, 0xefe3c4);
      BX(L, 730, 6, 6, 0, 24, zF + 230, 0xefe3c4);
      for (k = 0; k < 7; k++) {
        x = -330 + k * 110;
        CY(L, 4, 130, x, 65, zF + 275, 0x4d7a2d);
        P(L, uSph, 0xf2b01e, x, 140, zF + 275, { s: [34, 34, 10] });
        P(L, uSph, 0x5a3a12, x, 140, zF + 281, { s: [15, 15, 6] });
      }
      /* flame cypresses framing the house */
      P(L, cypGeo, 0x2c5a3a, W / 2 + 170, 0, -40);
      P(L, cypGeo, 0x34663f, -(W / 2 + 170), 0, -40, { s: [0.9, 0.95, 0.9] });
    }

    /* ---------- 1: Monastery on the Rock ---------- */
    function monasteryBuild(L, GL, LM) {
      var rp = [[1150, 0], [1130, 110], [1060, 330], [960, 560], [860, 740], [770, 860], [700, 880], [0, 880]], k, x, y, z, r, an, fc;
      function surfY(rr) {
        if (rr >= 1150) return 0;
        for (var j = 0; j < 6; j++) {
          var a = rp[j], b = rp[j + 1];
          if (rr <= a[0] && rr >= b[0]) return a[1] + (b[1] - a[1]) * (a[0] - rr) / (a[0] - b[0]);
        }
        return 880;
      }
      /* lumpy cliff: the lathe profile wobbles radially below the plateau; the top ring stays flat */
      var rockGeo = new T.LatheGeometry(rp.map(function (q) { return new T.Vector2(q[0], q[1]); }), 22), rpos = rockGeo.attributes.position;
      for (k = 0; k < rpos.count; k++) {
        x = rpos.getX(k); y = rpos.getY(k); z = rpos.getZ(k); r = Math.hypot(x, z);
        if (r > 1 && y < 870) {
          an = Math.atan2(z, x);
          fc = 1 + 0.05 * Math.sin(an * 5 + y * 0.01) + 0.03 * Math.sin(an * 11 - y * 0.02);
          rpos.setXYZ(k, x * fc, y, z * fc);
        }
      }
      rockGeo.computeVertexNormals(); G(rockGeo);
      P(L, rockGeo, 0x8e6f4c, 0, 0, 0);
      CY(L, 698, 8, 0, 884, 0, 0x7f8c3c);                               /* grass on top */

      /* cloister: long cream hall with a seven-arch arcade on its front */
      BX(L, 520, 210, 130, -120, 985, -140, 0xe9dfbf);
      BX(L, 548, 18, 156, -120, 1100, -140, 0xf4ead0);
      for (k = 0; k < 7; k++) WIN(GL, 40, 120, -120 + (k - 3) * 66, 950, -70);
      for (k = 0; k < 8; k++) BX(L, 14, 190, 14, -120 + (k - 3.5) * 66, 985, -72, 0xf4ead0);

      /* chapel with a gable roof and a rose window */
      BX(L, 190, 260, 230, -330, 1010, 140, 0xd8c9a0);
      GABLE(L, -330, 140, 190, 230, 1140, 1290, 0x6b3d2a, 22);
      WIN(GL, 90, 90, -330, 1045, 260);
      BX(L, 60, 90, 8, -330, 925, 259, 0x3a2a24);

      /* bell tower: shaft with two bands, belfry with four glass sides, blue cone roof, gold finial */
      var bx = 250, bz = 120, rr = 107;
      CY(L, 95, 560, bx, 1160, bz, 0xe6dcc0);
      CY(L, 107, 22, bx, 1000, bz, 0xb9a27a);
      CY(L, 107, 22, bx, 1320, bz, 0xb9a27a);
      CY(L, 102, 120, bx, 1500, bz, 0xefe6cc);
      WIN(GL, 60, 80, bx, 1500, bz + rr); WIN(GL, 60, 80, bx, 1500, bz - rr, PI);
      WIN(GL, 60, 80, bx - rr, 1500, bz, -PI / 2); WIN(GL, 60, 80, bx + rr, 1500, bz, PI / 2);
      CO(L, 124, 280, bx, 1700, bz, 0x2f4f9e);
      CY(L, 3, 44, bx, 1862, bz, 0x2a2a2a);
      SP(LM, 14, bx, 1888, bz, 0xffffff);

      /* stair cut up the front of the rock, zigzagging onto the plateau; a lantern waits at the top */
      for (k = 0; k < 20; k++) {
        var t = k / 19, sz = 1100 - t * 450, sx = -200 + (k % 2 ? 34 : -34);
        BX(L, 130, 22, 34, sx, surfY(Math.hypot(sx, sz)) + 6, sz, 0xd9c08c);
      }
      CY(L, 4, 80, -200, 920, 610, 0x3a2a22);
      SP(LM, 16, -200, 975, 610, 0xffffff);

      /* three cypresses on the plateau edge */
      P(L, cypGeo, 0x2c5a3a, -520, 880, -20, { s: [0.5, 0.5, 0.5] });
      P(L, cypGeo, 0x2f5f3c, -430, 880, -230, { s: [0.42, 0.42, 0.42] });
      P(L, cypGeo, 0x2f5f3c, 430, 880, 60, { s: [0.4, 0.4, 0.4] });
    }

    /* ---------- 2: Night Café Terrace ---------- */
    function cafeBuild(L, GL, LM) {
      var BW = 900, BD = 300, BY0 = 22, BH = 380, BZ = -120, FZ = BZ + BD / 2, k, x, i;
      BX(L, 1000, 22, 560, 0, 11, 160, 0xcfae72);                      /* paved terrace */
      BX(L, 1000, 23, 6, 0, 11.5, 300, 0x9c7c4c);
      BX(L, 1000, 23, 6, 0, 11.5, 420, 0x9c7c4c);
      BX(L, BW, BH, BD, 0, BY0 + BH / 2, BZ, 0xe9b94e);               /* ochre facade */
      BX(L, BW + 6, 14, BD + 6, 0, 200, BZ, 0xf1cf7a);                /* string course */
      BX(L, BW + 30, 26, BD + 26, 0, 415, BZ, 0xf6e3a0);              /* cornice */
      var gx = [-300, -180, -60, 60, 180, 300];
      gx.forEach(function (gxi) {
        WIN(GL, 80, 180, gxi, 180, FZ + 5);
        WIN(GL, 80, 120, gxi, 300, FZ + 5);
        BX(L, 90, 10, 14, gxi, 236, FZ + 8, 0xf6e09a);
      });
      /* colonnade: seven cream columns with bases and capitals */
      for (k = 0; k < 7; k++) {
        x = -360 + k * 120;
        CY(L, 18, 300, x, 172, 44, 0xf6ecd0);
        BX(L, 46, 14, 46, x, 329, 44, 0xf6ecd0);
        BX(L, 46, 12, 46, x, 28, 44, 0xf6ecd0);
      }
      /* striped awning, alternating red and cream, tilted down toward the terrace */
      for (i = 0; i < 7; i++) BX(L, 118, 8, 124, -360 + i * 120, 333, 110, i % 2 ? 0xf1e3b0 : 0xb0412e, 0, 0.25);
      /* hanging lanterns under the awning */
      [-240, -120, 0, 120, 240].forEach(function (lx) {
        CY(L, 1.5, 30, lx, 312, 165, 0x111111);
        SP(LM, 14, lx, 290, 165, 0xffffff);
      });
      /* terrace: five tables with two chairs each, parasols on the outer two */
      [-360, -180, 0, 180, 360].forEach(function (tx) {
        CY(L, 6, 52, tx, 48, 250, 0x2b2b2b);
        CY(L, 56, 8, tx, 78, 250, 0xf4efe0);
        BX(L, 40, 50, 40, tx - 44, 47, 250, 0x3f6a4e);
        BX(L, 40, 50, 40, tx + 44, 47, 250, 0x3f6a4e);
      });
      [-360, 360].forEach(function (px) {
        CY(L, 4, 230, px, 137, 250, 0x3a2a22);
        CO(L, 130, 62, px, 283, 250, px < 0 ? 0xc2452c : 0xe1b03a);
      });
      /* shrubs at the terrace corners, two tall cypresses framing the square */
      P(L, uSph, 0x4f7a34, -470, 70, 280, { s: [60, 50, 60] });
      P(L, uSph, 0x4f7a34, 470, 70, 280, { s: [60, 50, 60] });
      P(L, cypGeo, 0x2c5a3a, -660, 0, 40, { s: [1.1, 1.1, 1.1] });
      P(L, cypGeo, 0x2c5a3a, 660, 0, 40, { s: [1.1, 1.1, 1.1] });
    }

    var builders = [houseBuild, monasteryBuild, cafeBuild];

    /* nearest course point to (x,z), horizontal distance */
    function nearest(x, z) {
      var best = 1e30, bi = 0;
      for (var q = 0; q < PL; q++) {
        var p = path[q].p, dx = x - p[0], dz = z - p[2], d = dx * dx + dz * dz;
        if (d < best) { best = d; bi = q; }
      }
      return { d: Math.sqrt(best), i: bi };
    }

    for (var s = 0; s < builders.length; s++) {
      var spot = null;
      for (var tr = 0; tr < 120 && !spot; tr++) {
        var idx = Math.min(PL - 1, Math.max(0, Math.floor((FRAC[s] + (rnd() - 0.5) * 0.2) * PL)));
        var pt = path[idx], rl = Math.hypot(pt.r[0], pt.r[2]) || 1, rx = pt.r[0] / rl, rz = pt.r[2] / rl;
        var side = rnd() < 0.5 ? -1 : 1, lat = side * (LAT0 + rnd() * (LAT1 - LAT0));
        var cx = pt.p[0] + rx * lat, cz = pt.p[2] + rz * lat;
        var nb = nearest(cx, cz);
        if (nb.d - RAD[s] < CLEAR) continue;
        /* same floor height as the base painted floor: the sampled frame fq (every 3rd point) and its wave term, so the landmark sits on it */
        var fq = Math.min(Math.round(nb.i / 3) * 3, Math.floor((PL - 1) / 3) * 3), ref = path[fq];
        var latRef = (cx - ref.p[0]) * ref.r[0] + (cz - ref.p[2]) * ref.r[2];
        var fsR = Math.max(-1, Math.min(1, latRef / HW));
        var jjR = (Math.sin(fq * 0.37 + fsR * 5) + Math.sin(fq * 0.11 - fsR * 9)) * 180;
        var gy = ref.p[1] - 1600 - Math.abs(fsR) * 600 + jjR - 30;
        /* local +Z (the front of each landmark) points from the landmark toward the track */
        spot = { x: cx, y: gy, z: cz, yaw: Math.atan2(-rx * side, -rz * side) };
      }
      if (!spot) continue;
      var grp = new T.Group();
      grp.position.set(spot.x, spot.y, spot.z);
      grp.rotation.y = spot.yaw;
      var PAINT = [], GLS = [], GLW = [];
      builders[s](PAINT, GLS, GLW);
      if (PAINT.length) grp.add(mesh(PAINT, 0.1, paint));
      if (GLS.length) grp.add(mesh(GLS, 0, glassMat));
      if (GLW.length) grp.add(mesh(GLW, 0, glowMat));
      groups.push(grp);
      ctx.add(grp);
    }
    if (!groups.length) return null;

    /* glass and lamps breathe gently; one callback, silent once the theme is disposed */
    if (typeof ctx.addAnimated === 'function') {
      ctx.addAnimated(function (t) {
        if (!alive) return;
        glassMat.emissiveIntensity = 1.2 + 0.08 * Math.sin(t * 1.3) + 0.04 * Math.sin(t * 3.7);
        glowMat.emissiveIntensity = 1.5 + 0.25 * Math.sin(t * 2.1);
      });
    }

    return function () {
      alive = false;
      groups.forEach(function (g) { if (g.parent) g.parent.remove(g); });
      geos.forEach(function (g) { try { g.dispose(); } catch (e) {} });
      mats.forEach(function (m) { try { m.dispose(); } catch (e) {} });
      texs.forEach(function (t) { try { t.dispose(); } catch (e) {} });
      groups.length = 0; geos.length = 0; mats.length = 0; texs.length = 0;
    };
  }
})();
