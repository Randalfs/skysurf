/* INSIDE A VAN GOGH - detail layer 7 (the painted LANDSCAPE), wrapped around the base theme 'starrynight'.
   Adds, all drawn as thick impasto brushwork (canvas textures made of short directional dashes that follow the slope):
   - rolling hills in deep green-blue, cobalt and ochre wheat, plus jagged violet-blue Alpilles-like mountains,
   - every hill and mountain wrapped in a dark-blue inverted-hull contour (the painter's outline stroke),
   - three sleepy villages on grassy mounds: ochre / cream / pale-blue houses with orange and slate roofs, lit yellow
     windows with concentric glow halos, and a tall church with a pointed spire, a lit clock and lancet windows,
     every building outlined in dark blue the same way.
   Nothing is placed within 2600 units sideways of ANY track point. No shadows, no per-frame allocation,
   everything is disposed when the theme is left. */
(function () {
  'use strict';
  var list = window.ThemePack || []; var base = null;
  for (var i = 0; i < list.length; i++) if (list[i].id === 'starrynight') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx); var d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('starrynight l7', e); }
    return function () { try { if (typeof d1 === 'function') d1(); } catch (e) {} try { if (typeof d2 === 'function') d2(); } catch (e) {} };
  };

  var PI = Math.PI, TAU = PI * 2;
  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function cv(w, h) {
    try { var c = document.createElement('canvas'); c.width = w; c.height = h; var g = c.getContext('2d'); return g ? { c: c, g: g } : null; } catch (e) { return null; }
  }

  /* ---------- impasto stroke texture: rows of curved dashes that follow the contour of the slope, a second set that
     climbs the slope, sparse accent strokes and dark-blue contour dashes. Wraps horizontally so it tiles. */
  function dash(g, x, y, a, L, w, curve, W) {
    var ex = x + Math.cos(a) * L, ey = y + Math.sin(a) * L, cx = x + Math.cos(a) * L * 0.5 - Math.sin(a) * curve, cy = y + Math.sin(a) * L * 0.5 + Math.cos(a) * curve;
    g.lineWidth = w;
    for (var o = -1; o <= 1; o++) {
      if (o === -1 && Math.min(x, ex) > 0) continue;
      if (o === 1 && Math.max(x, ex) < W) continue;
      g.beginPath(); g.moveTo(x + o * W, y); g.quadraticCurveTo(cx + o * W, cy, ex + o * W, ey); g.stroke();
    }
  }
  function paintTex(seed, pal, o) {
    var W = 512, H = 256, cn = cv(W, H); if (!cn) return null;
    var g = cn.g, rnd = prng(seed), x, y, k, a, L, col, n;
    g.fillStyle = pal.base; g.fillRect(0, 0, W, H); g.lineCap = 'round';
    /* contour rows */
    for (y = 2; y < H; y += o.row) {
      var band = y / H;
      for (x = -10; x < W; x += o.step * (0.7 + rnd() * 0.7)) {
        a = Math.sin(x * 0.016 + y * 0.045 + seed) * 0.5 + Math.sin(x * 0.041 - y * 0.02) * 0.25 + (band < 0.35 ? 0.35 : 0);
        L = o.len * (0.7 + rnd() * 0.8);
        col = rnd() < pal.acc ? pal.a[(rnd() * pal.a.length) | 0] : pal.c[Math.min(pal.c.length - 1, (((band * 0.55 + rnd() * 0.55) * pal.c.length) | 0))];
        g.strokeStyle = col; g.globalAlpha = 0.82 + rnd() * 0.18;
        dash(g, x, y + (rnd() - 0.5) * o.row * 0.8, a, L, o.w * (0.8 + rnd() * 0.6), (rnd() - 0.5) * 8, W);
      }
    }
    /* strokes climbing the slope */
    n = o.climb;
    for (k = 0; k < n; k++) {
      x = rnd() * W; y = rnd() * H; a = -PI / 2 + (rnd() - 0.5) * 0.9;
      g.strokeStyle = pal.c[(rnd() * pal.c.length) | 0]; g.globalAlpha = 0.75;
      dash(g, x, y, a, o.len * (0.6 + rnd() * 0.7), o.w * 0.9, (rnd() - 0.5) * 6, W);
    }
    /* bright accent dabs: the chrome-yellow / orange glints */
    for (k = 0; k < o.dabs; k++) {
      x = rnd() * W; y = rnd() * H * 0.7; a = (rnd() - 0.5) * 1.2;
      g.strokeStyle = pal.a[(rnd() * pal.a.length) | 0]; g.globalAlpha = 0.9;
      dash(g, x, y, a, 8 + rnd() * 12, o.w * 0.8, (rnd() - 0.5) * 4, W);
    }
    /* dark prussian-blue contour dashes */
    for (k = 0; k < o.dark; k++) {
      x = rnd() * W; y = rnd() * H; a = Math.sin(x * 0.016 + y * 0.045 + seed) * 0.5 + (rnd() - 0.5) * 0.6;
      g.strokeStyle = pal.dark; g.globalAlpha = 0.7;
      dash(g, x, y, a, 12 + rnd() * 18, 2 + rnd() * 1.5, (rnd() - 0.5) * 6, W);
    }
    g.globalAlpha = 1;
    var lg = g.createLinearGradient(0, 0, 0, H);   /* moon-lit crest, shaded foot */
    lg.addColorStop(0, 'rgba(255,232,150,0.20)'); lg.addColorStop(0.45, 'rgba(255,232,150,0)'); lg.addColorStop(1, 'rgba(8,16,60,0.34)');
    g.fillStyle = lg; g.fillRect(0, 0, W, H);
    return cn.c;
  }
  /* plaster / roof tile brushwork for the village walls (tinted by vertex colour) */
  function plasterTex() {
    var cn = cv(128, 128); if (!cn) return null;
    var g = cn.g, rnd = prng(991), k, x, y, a, v, L;
    g.fillStyle = 'rgb(232,232,232)'; g.fillRect(0, 0, 128, 128); g.lineCap = 'round';
    for (k = 0; k < 260; k++) {
      x = rnd() * 128; y = rnd() * 128; a = (rnd() < 0.5 ? 0 : PI / 2) + (rnd() - 0.5) * 0.5; L = 10 + rnd() * 16; v = 190 + ((rnd() * 66) | 0);
      g.strokeStyle = 'rgba(' + v + ',' + v + ',' + (v - 6) + ',0.8)'; g.lineWidth = 3 + rnd() * 4;
      for (var ox = -128; ox <= 128; ox += 128) for (var oy = -128; oy <= 128; oy += 128) {
        g.beginPath(); g.moveTo(x + ox, y + oy); g.lineTo(x + ox + Math.cos(a) * L, y + oy + Math.sin(a) * L); g.stroke();
      }
    }
    return cn.c;
  }
  function hullTex() {
    var cn = cv(256, 128); if (!cn) return null;
    var g = cn.g, rnd = prng(404), k, x, y, a; g.fillStyle = '#0b1744'; g.fillRect(0, 0, 256, 128); g.lineCap = 'round';
    for (k = 0; k < 420; k++) {
      x = rnd() * 256; y = rnd() * 128; a = (rnd() - 0.5) * 1.4;
      g.strokeStyle = rnd() < 0.5 ? '#16307a' : '#070e30'; g.lineWidth = 3 + rnd() * 3;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 16, y + Math.sin(a) * 16); g.stroke();
    }
    return cn.c;
  }
  var PALS = [
    { base: '#1d4a52', c: ['#0f3a4a', '#1d5a5c', '#2b6f5a', '#3d8a60', '#5aa56c'], a: ['#e9c63a', '#f0a830', '#9fd08a'], acc: 0.07, dark: '#0c1d55' },   /* deep green-blue hills */
    { base: '#1a2c6e', c: ['#16286a', '#24408f', '#2f55b0', '#4a72c8', '#6f94dc'], a: ['#f2d45a', '#8fd0d8', '#e9a23a'], acc: 0.06, dark: '#0a1448' },   /* cobalt hills */
    { base: '#b0852a', c: ['#8a6a24', '#c49a30', '#dcb23c', '#ecc84e', '#f4dc78'], a: ['#4f7f9a', '#3f6fb0', '#6a9a48', '#d8782a'], acc: 0.16, dark: '#1a2a60' }, /* wheat with complementary strokes */
    { base: '#2a2f78', c: ['#1c2468', '#2f3a8c', '#46509e', '#5c63b4', '#7a7ac4'], a: ['#e8c46a', '#8a6ab0', '#6fa0d8'], acc: 0.07, dark: '#0a0f40' },   /* violet-blue mountains */
    { base: '#2d6a4a', c: ['#1f5a3e', '#2f7a50', '#44965c', '#66b070', '#8cc47c'], a: ['#f0d048', '#e7a22a', '#2f55b0'], acc: 0.09, dark: '#0c2a50' }    /* mound grass */
  ];
  var OPT = [
    { row: 7, step: 15, len: 20, w: 5.5, climb: 700, dabs: 260, dark: 420 },
    { row: 7, step: 15, len: 20, w: 5.5, climb: 700, dabs: 220, dark: 420 },
    { row: 7, step: 14, len: 18, w: 5, climb: 800, dabs: 420, dark: 360 },
    { row: 6, step: 13, len: 22, w: 5.5, climb: 900, dabs: 300, dark: 520 },
    { row: 7, step: 14, len: 18, w: 5, climb: 700, dabs: 380, dark: 380 }
  ];

  /* ---------- dome geometries: rolling hill, jagged mountain, smooth mound */
  function domeGeo(T, kind, seed) {
    var g = new T.SphereGeometry(1, 30, 12, 0, TAU, 0, PI / 2), p = g.attributes.position, rnd = prng(seed), s1 = rnd() * TAU, s2 = rnd() * TAU, s3 = rnd() * TAU, n;
    for (n = 0; n < p.count; n++) {
      var x = p.getX(n), y = p.getY(n), z = p.getZ(n), th = Math.atan2(z, x), rad = Math.sqrt(x * x + z * z);
      if (kind === 'hill') {
        var bump = 1 + 0.16 * Math.sin(3 * th + s1) + 0.09 * Math.sin(5 * th + s2), wob = 1 + 0.07 * Math.sin(2 * th + s3);
        p.setXYZ(n, x * wob, y * bump, z * wob);
      } else if (kind === 'mount') {
        var r1 = 1 - Math.abs(Math.sin(2 * th + s1)), r2 = 1 - Math.abs(Math.sin(3 * th + s2)), r3 = 1 - Math.abs(Math.sin(7 * th + s3));
        var f = 0.32 + 0.42 * r1 + 0.26 * r2 + 0.12 * r3, prof = 1 - Math.pow(rad, 1.45);
        var wob2 = 1 + 0.12 * Math.sin(5 * th + s3);
        p.setXYZ(n, x * wob2, Math.max(0, prof) * f, z * wob2);
      }
    }
    g.computeVertexNormals();
    return g;
  }

  /* ---------- tiny convex solids for the village. Each returns {v:[[x,y,z]], f:[[a,b,c]]} in local space */
  function sBox(w, h, d, t) {
    var x = w / 2 + t, z = d / 2 + t, y0 = -t, y1 = h + t, v = [], ix, iy, iz;
    for (iz = 0; iz < 2; iz++) for (iy = 0; iy < 2; iy++) for (ix = 0; ix < 2; ix++) v.push([ix ? x : -x, iy ? y1 : y0, iz ? z : -z]);
    var q = function (a, b, c, e) { return [[a, b, c], [a, c, e]]; };
    var f = [].concat(q(0, 1, 3, 2), q(4, 5, 7, 6), q(0, 1, 5, 4), q(2, 3, 7, 6), q(0, 2, 6, 4), q(1, 3, 7, 5));
    return { v: v, f: f };
  }
  function sRoof(w, d, h, t) {
    var x = w / 2 + t, z = d / 2 + t, H = h + t * 2;
    return { v: [[-x, -t, -z], [x, -t, -z], [x, -t, z], [-x, -t, z], [0, H, -z], [0, H, z]],
      f: [[0, 3, 5], [0, 5, 4], [1, 4, 5], [1, 5, 2], [0, 4, 1], [3, 2, 5], [0, 1, 2], [0, 2, 3]] };
  }
  function sCone(r, h, n, t, rot) {
    var v = [], f = [], k; r += t;
    for (k = 0; k < n; k++) { var a = rot + k / n * TAU; v.push([Math.cos(a) * r, -t, Math.sin(a) * r]); }
    v.push([0, h + t * 2, 0]); v.push([0, -t, 0]);
    for (k = 0; k < n; k++) { f.push([k, (k + 1) % n, n]); f.push([k, (k + 1) % n, n + 1]); }
    return { v: v, f: f };
  }
  var LIGHT = (function () { var l = Math.sqrt(0.35 * 0.35 + 0.8 * 0.8 + 0.4 * 0.4); return [0.35 / l, 0.8 / l, 0.4 / l]; })();

  function build(ctx) {
    var T = ctx.THREE || window.THREE, AR = ctx.path || [], M = AR.length;
    if (!T || !ctx.scene || M < 8) return null;
    var rnd = prng(70707), alive = true, disposables = [], objs = [], anim = [], i, k, n;
    function keep(x) { disposables.push(x); return x; }
    function add(x) { x.userData.noBatch = 1; ctx.add(x); objs.push(x); return x; }

    var PX = new Float64Array(M), PZ = new Float64Array(M);
    for (i = 0; i < M; i++) { PX[i] = AR[i].p[0]; PZ[i] = AR[i].p[2]; }
    function clear(x, z, rr) {
      var r2 = rr * rr;
      for (var q = 0; q < M; q++) { var dx = PX[q] - x, dz = PZ[q] - z; if (dx * dx + dz * dz < r2) return false; }
      return true;
    }
    function spot(lat0, lat1, rr) {
      for (var t = 0; t < 50; t++) {
        var pt = AR[(rnd() * M) | 0], side = rnd() < 0.5 ? -1 : 1, lat = side * (lat0 + rnd() * (lat1 - lat0));
        var x = pt.p[0] + pt.r[0] * lat, z = pt.p[2] + pt.r[2] * lat;
        if (clear(x, z, rr)) return { x: x, y: pt.p[1], z: z, pt: pt, d: Math.abs(lat) };
      }
      return null;
    }

    /* ---------- textures */
    var texes = [], hullMap = null, plaster = null;
    function mkTex(canvas, rx) {
      if (!canvas) return null;
      var t = keep(new T.CanvasTexture(canvas)); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rx || 1, 1);
      t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; t.needsUpdate = true; return t;
    }
    for (k = 0; k < PALS.length; k++) texes.push(mkTex(paintTex(31 + k * 17, PALS[k], OPT[k]), k === 3 ? 2 : 3));
    hullMap = mkTex(hullTex(), 4);
    plaster = mkTex(plasterTex(), 1);

    /* ---------- hills and mountains: specs grouped by kind, each kind = 1 body draw + 1 contour draw */
    var KINDS = [
      { geo: 'hill', tex: 0, n: 16, lat: [4300, 9000], sx: [800, 1450], sy: [260, 560], base: -2250 },     /* green-blue rolling hills */
      { geo: 'hill', tex: 2, n: 16, lat: [4300, 8200], sx: [700, 1300], sy: [150, 360], base: -2200 },     /* ochre wheat swells */
      { geo: 'hill', tex: 1, n: 14, lat: [7500, 12500], sx: [1000, 1800], sy: [380, 800], base: -2300 },    /* cobalt far hills */
      { geo: 'mount', tex: 3, n: 11, lat: [10500, 15000], sx: [1800, 3100], sy: [2100, 3400], base: -2400 }, /* jagged violet mountains */
      { geo: 'smooth', tex: 4, n: 0, lat: [0, 0], sx: [0, 0], sy: [0, 0], base: 0 }                          /* village mounds */
    ];
    var specs = [[], [], [], [], []];
    var kd, sp, s;
    for (k = 0; k < 4; k++) {
      kd = KINDS[k];
      for (n = 0; n < kd.n; n++) {
        var sx = kd.sx[0] + rnd() * (kd.sx[1] - kd.sx[0]), sy = kd.sy[0] + rnd() * (kd.sy[1] - kd.sy[0]);
        sp = spot(kd.lat[0], kd.lat[1], 2600 + sx * 1.15); if (!sp) continue;
        specs[k].push({ x: sp.x, y: sp.y + kd.base, z: sp.z, sx: sx, sy: sy, sz: sx * (0.75 + rnd() * 0.5), yaw: rnd() * TAU, d: sp.d, seed: (rnd() * 1e6) | 0 });
      }
    }

    /* ---------- village layout: 3 mounds, each with a church and 9-11 houses */
    var vill = [], VR = 1050, VH = 340;
    for (k = 0; k < 3; k++) {
      var vs = spot(4900, 8200, 2600 + VR + 300); if (!vs) continue;
      var v = { x: vs.x, y: vs.y - 2050, z: vs.z, pt: vs.pt, d: vs.d };
      specs[4].push({ x: v.x, y: v.y, z: v.z, sx: VR, sy: VH, sz: VR, yaw: 0, d: vs.d, seed: 5 });
      vill.push(v);
    }

    /* build one geometry per distinct kind (hills share by seed variants: 3 variants per hill kind keep it varied) */
    var bodyMats = [];
    for (k = 0; k < 5; k++) {
      var tx = texes[KINDS[k].tex];
      var bm = keep(new T.MeshLambertMaterial({ color: 0xffffff, map: tx || null, emissive: tx ? 0xffffff : 0x203060, emissiveMap: tx || null, emissiveIntensity: 0.62 }));
      bodyMats.push(bm);
    }
    var hullMat = keep(new T.MeshBasicMaterial({ color: 0xffffff, map: hullMap || null, side: T.BackSide }));
    if (!hullMap) hullMat.color.setHex(0x0b1744);
    var dm = new T.Object3D(), colr = new T.Color();
    for (k = 0; k < 5; k++) {
      var arr = specs[k]; if (!arr.length) continue;
      var kdk = KINDS[k], VAR = k === 4 ? 1 : 3, groups = [];
      for (var vi = 0; vi < VAR; vi++) groups.push([]);
      for (n = 0; n < arr.length; n++) groups[n % VAR].push(arr[n]);
      for (vi = 0; vi < VAR; vi++) {
        var gr = groups[vi]; if (!gr.length) continue;
        var geo = keep(domeGeo(T, kdk.geo, 100 + k * 31 + vi * 7));
        var body = new T.InstancedMesh(geo, bodyMats[k], gr.length), hull = new T.InstancedMesh(geo, hullMat, gr.length);
        for (n = 0; n < gr.length; n++) {
          s = gr[n];
          dm.position.set(s.x, s.y, s.z); dm.rotation.set(0, s.yaw, 0); dm.scale.set(s.sx, s.sy, s.sz); dm.updateMatrix(); body.setMatrixAt(n, dm.matrix);
          var th = 12 + s.d * (k === 3 ? 0.0032 : 0.0048);   /* contour thickness grows with distance so it stays a steady line on screen */
          dm.position.set(s.x, s.y - th * 0.4, s.z); dm.scale.set(s.sx + th, s.sy + th * 1.3, s.sz + th); dm.updateMatrix(); hull.setMatrixAt(n, dm.matrix);
          var j = 0.9 + ((s.seed % 100) / 100) * 0.2; colr.setRGB(j, j, 1.0 - (j - 0.9) * 0.4); body.setColorAt(n, colr);
        }
        body.frustumCulled = false; hull.frustumCulled = false; hull.renderOrder = -1;
        add(body); add(hull);
      }
    }

    /* ---------- the villages: one merged coloured mesh (+ its outline hull), window quads, halos */
    var P = [], C = [], U = [], HP = [];           /* buildings: positions, colours, uvs ; hull positions */
    var WP = [], WC = [];                           /* window quads */
    var HAL = { p: [], s: [], c: [], k: [] };       /* halo points */
    var tc = new T.Color();
    function toWorld(F, x, y, z) { return [F.x + x * F.c + z * F.s, F.y + y, F.z - x * F.s + z * F.c]; }
    function emit(shape, F, ox, oy, oz, hex, outline) {
      var vs2 = shape.v, cen = [0, 0, 0], q, f, a, b, c2;
      for (q = 0; q < vs2.length; q++) { cen[0] += vs2[q][0]; cen[1] += vs2[q][1]; cen[2] += vs2[q][2]; }
      cen[0] /= vs2.length; cen[1] /= vs2.length; cen[2] /= vs2.length;
      tc.setHex(hex);
      for (q = 0; q < shape.f.length; q++) {
        f = shape.f[q]; a = vs2[f[0]]; b = vs2[f[1]]; c2 = vs2[f[2]];
        var e1 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], e2 = [c2[0] - a[0], c2[1] - a[1], c2[2] - a[2]];
        var nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0];
        var mx = (a[0] + b[0] + c2[0]) / 3 - cen[0], my = (a[1] + b[1] + c2[1]) / 3 - cen[1], mz = (a[2] + b[2] + c2[2]) / 3 - cen[2];
        if (nx * mx + ny * my + nz * mz < 0) { var tmp = b; b = c2; c2 = tmp; nx = -nx; ny = -ny; nz = -nz; }
        var nl = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1; nx /= nl; ny /= nl; nz /= nl;
        var wx = nx * F.c + nz * F.s, wz = -nx * F.s + nz * F.c;       /* normal rotated to world */
        var lit = Math.max(0, wx * LIGHT[0] + ny * LIGHT[1] + wz * LIGHT[2]);
        var kk = 0.42 + 0.58 * lit;
        var vv = [a, b, c2];
        for (var w = 0; w < 3; w++) {
          var pw = toWorld(F, vv[w][0] + ox, vv[w][1] + oy, vv[w][2] + oz);
          if (outline) { HP.push(pw[0], pw[1], pw[2]); continue; }
          P.push(pw[0], pw[1], pw[2]);
          C.push(tc.r * kk * (0.82 + 0.18 * lit), tc.g * kk * (0.88 + 0.12 * lit), tc.b * (0.62 + 0.38 * lit));
          U.push((vv[w][0] + vv[w][2] + ox + oz) / 170, (vv[w][1] + oy) / 170);
        }
      }
    }
    function part(shape, F, ox, oy, oz, hex, mkShape, tOut) {
      emit(shape, F, ox, oy, oz, hex, false);
      emit(mkShape(tOut), F, ox, oy, oz, 0, true);
    }
    function quad(F, cx, cy, cz, tx, tz, hw, hh, hex) {   /* vertical quad centred (cx,cy,cz), tangent (tx,0,tz) */
      var a = toWorld(F, cx - tx * hw, cy - hh, cz - tz * hw), b = toWorld(F, cx + tx * hw, cy - hh, cz + tz * hw),
        c2 = toWorld(F, cx + tx * hw, cy + hh, cz + tz * hw), d = toWorld(F, cx - tx * hw, cy + hh, cz - tz * hw);
      tc.setHex(hex);
      var pts = [a, b, c2, a, c2, d];
      for (var q = 0; q < 6; q++) { WP.push(pts[q][0], pts[q][1], pts[q][2]); WC.push(tc.r, tc.g, tc.b); }
    }
    /* a window on a wall: wall = 'z+', 'z-', 'x+', 'x-' ; hd = half wall distance; u = offset along wall */
    var LITS = [0xffd23c, 0xffbf2a, 0xfff0a0, 0xffc83a];
    function win(F, wall, hd, u, yc, ww, hh, lit) {
      var tx = (wall[0] === 'z') ? 1 : 0, tz = (wall[0] === 'z') ? 0 : 1, sg = wall[1] === '+' ? 1 : -1, nx = tz * sg, nz = tx * sg;
      var cx = nx * hd + tx * u, cz = nz * hd + tz * u;
      quad(F, cx + nx * 1.5, yc, cz + nz * 1.5, tx, tz, ww * 0.5 + 6, hh * 0.5 + 6, 0x0b1744);                 /* dark blue frame */
      var hex = lit ? LITS[(rnd() * LITS.length) | 0] : 0x24407a;
      quad(F, cx + nx * 3, yc, cz + nz * 3, tx, tz, ww * 0.5, hh * 0.5, hex);
      if (lit) {
        var wp = toWorld(F, cx + nx * 14, yc, cz + nz * 14);
        tc.setHex(hex); HAL.p.push(wp[0], wp[1], wp[2]); HAL.s.push(Math.max(ww, hh) * 3.6 + rnd() * 30); HAL.c.push(tc.r, tc.g, tc.b); HAL.k.push(rnd() * 10);
      }
    }
    var WALLS = [0xe0b84a, 0xd8cfae, 0x8fb0d0, 0xd69a48, 0xe8d58a, 0xb8c4d8, 0xcf8a52];
    var ROOFS = [0xc2501f, 0x2a468f, 0xd4682a, 0x1f3a7a, 0xa8402a];
    function house(F, r) {
      var w = 170 + r() * 90, d = 190 + r() * 120, h = 130 + r() * 70, rh = 80 + r() * 60, wallC = WALLS[(r() * WALLS.length) | 0], roofC = ROOFS[(r() * ROOFS.length) | 0];
      part(sBox(w, h, d, 0), F, 0, 0, 0, wallC, function (t) { return sBox(w, h, d, t); }, 11);
      part(sRoof(w + 20, d + 20, rh, 0), F, 0, h, 0, roofC, function (t) { return sRoof(w + 20, d + 20, rh, t); }, 11);
      var cx = (r() - 0.5) * w * 0.5;
      part(sBox(28, 80, 28, 0), F, cx, h + rh * 0.3, 0 + (r() - 0.5) * d * 0.4, 0x7a5a48, function (t) { return sBox(28, 80, 28, t); }, 8);
      var nf = Math.max(1, Math.floor(w / 80)), nsd = Math.max(1, Math.floor(d / 105)), q;
      for (q = 0; q < nf; q++) { var u = -w / 2 + (q + 0.5) * w / nf; if (q === 0 && nf > 1) { quad(F, u, 38, d / 2 + 3, 1, 0, 20, 38, 0x2a1a30); continue; } win(F, 'z+', d / 2, u, h * 0.58, 34, 50, r() < 0.82); }
      for (q = 0; q < nf; q++) win(F, 'z-', d / 2, -w / 2 + (q + 0.5) * w / nf, h * 0.58, 34, 50, r() < 0.7);
      for (q = 0; q < nsd; q++) { win(F, 'x+', w / 2, -d / 2 + (q + 0.5) * d / nsd, h * 0.58, 32, 48, r() < 0.7); win(F, 'x-', w / 2, -d / 2 + (q + 0.5) * d / nsd, h * 0.58, 32, 48, r() < 0.7); }
      if (nf === 1) win(F, 'z+', d / 2, 0, h * 0.58, 34, 50, true);
    }
    function church(F) {
      var nw = 270, nd = 470, nh = 300, tw = 200, th = 840;
      part(sBox(nw, nh, nd, 0), F, 0, 0, 0, 0xd2c6a2, function (t) { return sBox(nw, nh, nd, t); }, 12);
      part(sRoof(nw + 24, nd + 24, 150, 0), F, 0, nh, 0, 0xc2501f, function (t) { return sRoof(nw + 24, nd + 24, 150, t); }, 12);
      var tz = nd / 2 + 50;
      part(sBox(tw, th, tw, 0), F, 0, 0, tz, 0xc9bfa0, function (t) { return sBox(tw, th, tw, t); }, 12);
      part(sBox(tw + 36, 70, tw + 36, 0), F, 0, th - 70, tz, 0x4a5a92, function (t) { return sBox(tw + 36, 70, tw + 36, t); }, 12);
      part(sCone(tw * 0.5 * 1.42 + 26, 780, 4, 0, PI / 4), F, 0, th, tz, 0x24407a, function (t) { return sCone(tw * 0.5 * 1.42 + 26, 780, 4, t, PI / 4); }, 12);
      part(sBox(12, 80, 12, 0), F, 0, th + 760, tz, 0xe8b838, function (t) { return sBox(12, 80, 12, t); }, 6);   /* gilded finial */
      var o2 = tw / 2, q;
      quad(F, 0, 560, tz + o2 + 4, 1, 0, 52, 52, 0x0b1744); quad(F, 0, 560, tz + o2 + 6, 1, 0, 44, 44, 0xfff0b0);   /* clock */
      quad(F, 0, 560, tz + o2 + 7.5, 1, 0, 3, 36, 0x0b1744); quad(F, 12, 568, tz + o2 + 7.5, 1, 0, 20, 3, 0x0b1744);
      var cp = toWorld(F, 0, 560, tz + o2 + 20); HAL.p.push(cp[0], cp[1], cp[2]); HAL.s.push(320); HAL.c.push(1, 0.9, 0.5); HAL.k.push(1.3);
      var FT = { x: F.x + tz * F.s, y: F.y, z: F.z + tz * F.c, c: F.c, s: F.s };   /* frame centred on the tower */
      var WS = ['z+', 'z-', 'x+', 'x-'];
      for (q = 0; q < 4; q++) win(FT, WS[q], (tw + 36) / 2, 0, th - 36, 44, 52, q < 2);   /* belfry arches */
      for (q = 0; q < 2; q++) win(FT, q ? 'x+' : 'x-', tw / 2, 0, 400, 36, 120, true);
      win(FT, 'z+', tw / 2, 0, 290, 40, 130, true);
      quad(F, 0, 60, tz + o2 + 3, 1, 0, 34, 60, 0x2a1a30);                                   /* door */
      for (q = 0; q < 4; q++) { var zz = -nd / 2 + 70 + q * 110; win(F, 'x+', nw / 2, zz, 160, 40, 130, true); win(F, 'x-', nw / 2, zz, 160, 40, 130, true); }
    }
    var gr2 = prng(2024), hv;
    for (k = 0; k < vill.length; k++) {
      hv = vill[k];
      var dx = hv.pt.p[0] - hv.x, dz = hv.pt.p[2] - hv.z, faceYaw = Math.atan2(dx, dz);
      var ground = function (rr) { var q = 1 - (rr / VR) * (rr / VR); return hv.y + (q > 0 ? VH * Math.sqrt(q) : 0); };
      var placed = [], FC = { x: hv.x + Math.cos(0.5) * 20, y: ground(60) - 14, z: hv.z + 20, c: Math.cos(faceYaw), s: Math.sin(faceYaw) };
      church(FC); placed.push([0, 0, 360]);
      var nh = 9 + ((gr2() * 3) | 0), tries = 0;
      while (placed.length < nh + 1 && tries++ < 160) {
        var ra = 360 + gr2() * 520, an = gr2() * TAU, px = Math.cos(an) * ra, pz = Math.sin(an) * ra, ok = true;
        for (n = 0; n < placed.length; n++) { var ddx = placed[n][0] - px, ddz = placed[n][1] - pz, mr = placed[n][2] || 270; if (ddx * ddx + ddz * ddz < mr * mr) { ok = false; break; } }
        if (!ok) continue;
        var wx = hv.x + px, wz = hv.z + pz; if (!clear(wx, wz, 2700)) continue;
        var yaw = Math.atan2(-px, -pz) + (gr2() - 0.5) * 1.2;
        house({ x: wx, y: Math.min(ground(ra + 150), ground(Math.max(0, ra - 150))) - 8, z: wz, c: Math.cos(yaw), s: Math.sin(yaw) }, gr2);
        placed.push([px, pz, 270]);
      }
    }

    if (P.length) {
      var bGeo = keep(new T.BufferGeometry());
      bGeo.setAttribute('position', new T.Float32BufferAttribute(P, 3)); bGeo.setAttribute('color', new T.Float32BufferAttribute(C, 3)); bGeo.setAttribute('uv', new T.Float32BufferAttribute(U, 2));
      var bMat = keep(new T.MeshBasicMaterial({ vertexColors: true, map: plaster || null }));
      var bMesh = new T.Mesh(bGeo, bMat); bMesh.frustumCulled = false; add(bMesh);
      var oGeo = keep(new T.BufferGeometry()); oGeo.setAttribute('position', new T.Float32BufferAttribute(HP, 3));
      var oMat = keep(new T.MeshBasicMaterial({ color: 0x0c1848, side: T.BackSide }));
      var oMesh = new T.Mesh(oGeo, oMat); oMesh.frustumCulled = false; add(oMesh);
    }
    if (WP.length) {
      var wGeo = keep(new T.BufferGeometry()); wGeo.setAttribute('position', new T.Float32BufferAttribute(WP, 3)); wGeo.setAttribute('color', new T.Float32BufferAttribute(WC, 3));
      var wMat = keep(new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, fog: false }));
      var wMesh = new T.Mesh(wGeo, wMat); wMesh.frustumCulled = false; add(wMesh);
    }
    /* window halos: concentric rings like the glow around the stars, flickering gently */
    var hMat = null;
    if (HAL.p.length) {
      var hGeo = keep(new T.BufferGeometry());
      hGeo.setAttribute('position', new T.Float32BufferAttribute(HAL.p, 3)); hGeo.setAttribute('aSize', new T.Float32BufferAttribute(HAL.s, 1));
      hGeo.setAttribute('aCol', new T.Float32BufferAttribute(HAL.c, 3)); hGeo.setAttribute('aSeed', new T.Float32BufferAttribute(HAL.k, 1));
      hMat = keep(new T.ShaderMaterial({
        uniforms: { uT: { value: 0 } },
        vertexShader: [
          'attribute float aSize; attribute float aSeed; attribute vec3 aCol; uniform float uT; varying vec3 vCol; varying float vA;',
          'void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv;',
          '  vA = 0.82 + 0.18 * sin(uT * 1.9 + aSeed * 6.0); vCol = aCol;',
          '  gl_PointSize = min(90.0, aSize * 640.0 / max(1.0, -mv.z)); }'
        ].join('\n'),
        fragmentShader: [
          'varying vec3 vCol; varying float vA;',
          'void main(){ float d = length(gl_PointCoord - 0.5) * 2.0; if (d > 1.0) discard;',
          '  float core = exp(-d * d * 7.0);',
          '  float ring = (0.5 + 0.5 * cos(d * 18.0)) * smoothstep(1.0, 0.25, d) * 0.28;',
          '  float a = (core * 0.85 + ring) * vA; if (a < 0.012) discard;',
          '  gl_FragColor = vec4(vCol * (0.85 + core * 0.4), a); }'
        ].join('\n'),
        transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false
      }));
      var hPts = new T.Points(hGeo, hMat); hPts.frustumCulled = false; hPts.renderOrder = 6; add(hPts);
    }

    /* slow paint flow: the brush texture drifts along the contour lines, as if the hills were still being painted */
    anim.push(function (t) {
      for (var q = 0; q < texes.length; q++) if (texes[q]) texes[q].offset.x = (t * (0.0016 + q * 0.0004)) % 1;
      if (hMat) hMat.uniforms.uT.value = t;
    });
    if (ctx.addAnimated) ctx.addAnimated(function (t, dt) { if (!alive) return; for (var a = 0; a < anim.length; a++) anim[a](t, dt); });

    return function () {
      alive = false;
      for (var o = 0; o < objs.length; o++) {
        try { if (objs[o].parent) objs[o].parent.remove(objs[o]); } catch (e) {}
        try { if (typeof objs[o].dispose === 'function') objs[o].dispose(); } catch (e) {}
      }
      for (var q = 0; q < disposables.length; q++) { try { disposables[q].dispose(); } catch (e) {} }
      objs.length = 0; disposables.length = 0; anim.length = 0; texes.length = 0;
    };
  }
})();
