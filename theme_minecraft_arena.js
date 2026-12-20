/* MINECRAFT - arena layer: frames the whole course for any map. Wraps the 'minecraft' apply (theme_minecraft.js).
   Everything is computed from ctx.path on every apply; nothing per frame; every object has userData.arena = 1.
   - FLOOR: one grass-block checker plane under the entire track at (lowest path y - 2500), sized to the path's XZ
     bounding box + 40000 margin, with a 64px canvas texture (nearest filter, blocky, matte, fog-friendly).
   - HORIZON: this is an open outdoor theme, so no walls and no ceiling. Instead a band of blocky stone/pine
     mountains runs along both sides of the course, centred 22000+ units from the track centre. A ridge
     block is kept only when its centre is >= 21000 from EVERY path point, so nothing crowds the course.
     All ridge blocks are merged into one vertex-coloured mesh.
   Total: 2 draw calls added. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'minecraft') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('minecraft arena', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var RIDGE_L = 22000;      /* lateral distance of ridge centres from the track centre */
  var RIDGE_JIT = 1000;     /* extra random lateral distance */
  var RIDGE_CLEAR = 21000;  /* minimum distance from a ridge centre to ANY path point */
  var RIDGE_HALF = 1600;    /* half footprint of a base block */
  var RIDGE_TARGET = 48;    /* approximate ridge samples per side along the course */
  var FLOOR_DROP = 2500;    /* floor sits this far below the lowest path point */
  var FLOOR_MARGIN = 40000;
  var TILE = 4096;          /* world units per grass-block texture repeat */

  function hsh(a, b) { var h = (a * 374761393 + b * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }

  function grassCanvas() {
    try {
      var c = document.createElement('canvas'); c.width = 64; c.height = 64;
      var g = c.getContext('2d'); if (!g) return null;
      var greens = ['#6fbf3a', '#66b334', '#78c843', '#5ea82f'];
      for (var y = 0; y < 8; y++) for (var x = 0; x < 8; x++) {
        var h = hsh(x + 3, y + 7), col;
        if (h < 0.18) col = '#8a5a34';                    /* dirt patch */
        else if (h < 0.24) col = '#7a4f2d';
        else col = greens[Math.floor(hsh(x, y) * greens.length)];
        g.fillStyle = col; g.fillRect(x * 8, y * 8, 8, 8);
      }
      return c;
    } catch (e) { return null; }
  }

  function build(ctx) {
    var T = ctx.THREE || window.THREE, path = ctx.path || [], NP = path.length;
    if (!T || NP < 8 || !ctx.add) return null;
    var PX = new Float64Array(NP), PY = new Float64Array(NP), PZ = new Float64Array(NP);
    var RX = new Float64Array(NP), RZ = new Float64Array(NP);
    var minX = 1e30, maxX = -1e30, minY = 1e30, minZ = 1e30, maxZ = -1e30, i, q;
    for (i = 0; i < NP; i++) {
      PX[i] = path[i].p[0]; PY[i] = path[i].p[1]; PZ[i] = path[i].p[2];
      RX[i] = path[i].r ? path[i].r[0] : 1; RZ[i] = path[i].r ? path[i].r[2] : 0;
      var rl = Math.hypot(RX[i], RZ[i]) || 1; RX[i] /= rl; RZ[i] /= rl;
      if (PX[i] < minX) minX = PX[i]; if (PX[i] > maxX) maxX = PX[i];
      if (PZ[i] < minZ) minZ = PZ[i]; if (PZ[i] > maxZ) maxZ = PZ[i];
      if (PY[i] < minY) minY = PY[i];
    }
    var FLOOR_Y = minY - FLOOR_DROP;
    var objs = [], disp = [];
    function keep(o) { disp.push(o); return o; }
    /* noClear: TrackClear.sweep would otherwise treat the merged ridge mesh (one box spanning the whole course) as a
       course obstruction and slide or hide it; the ridges are already placed >= 7000 from every path point. */
    function add(o) { o.userData.arena = 1; o.userData.noClear = 1; o.frustumCulled = false; objs.push(o); ctx.add(o); return o; }

    /* ---------- floor: grass-block plane under the whole course ---------- */
    var FW = (maxX - minX) + FLOOR_MARGIN, FD = (maxZ - minZ) + FLOOR_MARGIN;
    var cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2;
    var tex = null;
    try {
      var cv = grassCanvas();
      if (cv) {
        tex = keep(new T.CanvasTexture(cv));
        if (T.SRGBColorSpace) tex.colorSpace = T.SRGBColorSpace;
        tex.wrapS = tex.wrapT = T.RepeatWrapping;
        tex.magFilter = T.NearestFilter; tex.minFilter = T.NearestFilter; tex.generateMipmaps = false;
        tex.repeat.set(FW / TILE, FD / TILE);
        tex.needsUpdate = true;
      }
    } catch (e) { tex = null; }
    var fmat = keep(new T.MeshLambertMaterial({ color: tex ? 0xffffff : 0x6fbf3a, map: tex }));
    var fgeo = keep(new T.PlaneGeometry(FW, FD));
    fgeo.rotateX(-Math.PI / 2);
    var floor = new T.Mesh(fgeo, fmat);
    floor.position.set(cx, FLOOR_Y, cz);
    add(floor);

    /* ---------- distant blocky ridges on both sides, merged into one vertex-coloured mesh ---------- */
    var pos = [], nrm = [], col = [];
    var PALETTE = [[0x6b, 0x75, 0x85], [0x7d, 0x87, 0x94], [0x5e, 0x6e, 0x5a], [0x4f, 0x7d, 0x3e], [0x8a, 0x6a, 0x4a]];
    function tri(a, b, c, n, rgb, shade) {
      /* enforce winding so the face normal matches n (keeps FrontSide correct) */
      var ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
      var cxp = uy * vz - uz * vy, cyp = uz * vx - ux * vz, czp = ux * vy - uy * vx;
      if (cxp * n[0] + cyp * n[1] + czp * n[2] < 0) { var t = b; b = c; c = t; }
      var r = rgb[0] * shade / 255, g = rgb[1] * shade / 255, bl = rgb[2] * shade / 255;
      pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
      nrm.push(n[0], n[1], n[2], n[0], n[1], n[2], n[0], n[1], n[2]);
      col.push(r, g, bl, r, g, bl, r, g, bl);
    }
    function quad(a, b, c, d, n, rgb, shade) { tri(a, b, c, n, rgb, shade); tri(a, c, d, n, rgb, shade); }
    function box(x0, x1, y0, y1, z0, z1, rgb) {
      quad([x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1], [1, 0, 0], rgb, 0.8);
      quad([x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [x0, y0, z0], [-1, 0, 0], rgb, 0.8);
      quad([x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [0, 1, 0], rgb, 1.0);
      quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], rgb, 0.9);
      quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], rgb, 0.9);
    }
    function farOk(x, z) {
      var R2 = RIDGE_CLEAR * RIDGE_CLEAR;
      for (var s = 0; s < NP; s++) { var dx = x - PX[s], dz = z - PZ[s]; if (dx * dx + dz * dz < R2) return false; }
      return true;
    }
    var step = Math.max(1, Math.floor(NP / RIDGE_TARGET)), boxes = 0;
    for (i = 0; i < NP; i += step) {
      [-1, 1].forEach(function (sgn, si) {
        var h1 = hsh(i, si + 11), h2 = hsh(i + 5, si + 23), h3 = hsh(i + 9, si + 31);
        var L = RIDGE_L + h1 * RIDGE_JIT;
        var x = PX[i] + RX[i] * sgn * L, z = PZ[i] + RZ[i] * sgn * L;
        if (!farOk(x, z)) return;
        var rgb = PALETTE[Math.floor(h2 * PALETTE.length)];
        var h = 3000 + h3 * 6000;
        box(x - RIDGE_HALF, x + RIDGE_HALF, FLOOR_Y, FLOOR_Y + h, z - RIDGE_HALF, z + RIDGE_HALF, rgb);
        /* stacked smaller block on top for a jagged silhouette */
        var hw = RIDGE_HALF * 0.55, h4 = h * (0.4 + h2 * 0.4);
        box(x - hw, x + hw, FLOOR_Y + h, FLOOR_Y + h + h4, z - hw, z + hw, PALETTE[(Math.floor(h2 * PALETTE.length) + 1) % PALETTE.length]);
        boxes++;
      });
    }

    if (boxes) {
      var rg = keep(new T.BufferGeometry());
      rg.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      rg.setAttribute('normal', new T.Float32BufferAttribute(nrm, 3));
      rg.setAttribute('color', new T.Float32BufferAttribute(col, 3));
      var rmat = keep(new T.MeshLambertMaterial({ vertexColors: true }));
      add(new T.Mesh(rg, rmat));
    }

    return function () {
      objs.forEach(function (o) { try { if (o.parent) o.parent.remove(o); } catch (e) {} });
      disp.forEach(function (o) { try { o.dispose(); } catch (e) {} });
      objs.length = 0; disp.length = 0;
    };
  }
})();
