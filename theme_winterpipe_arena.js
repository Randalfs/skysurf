/* WINTER GAMES HALFPIPE, arena layer: frames the whole course for any map. Wraps the last 'winterpipe' apply
   (theme_winterpipe_l5.js), so it must load after that file. Everything is computed from ctx.path on every apply.
   This is an outdoor open venue, so there are no walls and no ceiling. Adds:
   - FLOOR: one snow plane under the entire course at (lowest path y - 2500), sized to the path's XZ bounding box
     plus a 40000 margin on every side. Matte canvas snow texture, repeating, fog-friendly.
   - HORIZON: one continuous ring of jagged snowy mountain ridges, a single merged mesh, placed at least 22000 units
     from every path point (ring radius = bounding-box half-diagonal + 22000). Tinted to fade into the fog.
   Nothing is per frame. userData.arena = 1 on everything. Draw calls added: 2. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'winterpipe') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d0 = orig.call(this, ctx), d6 = null;
    try { d6 = build(ctx); } catch (e) { console.error('winterpipe arena', e); }
    return function () {
      try { if (typeof d0 === 'function') d0(); } catch (e) {}
      try { if (typeof d6 === 'function') d6(); } catch (e) {}
    };
  };

  var FLOOR_DROP = 2500;    /* floor sits this far below the lowest path point */
  var FLOOR_MARGIN = 40000; /* margin added to the path bounding box on every side */
  var HORIZON = 22000;      /* minimum distance from the course to the ridge ring */
  var TILE = 6000;          /* world size of one snow texture tile */
  var SEG = 128;            /* segments around the ridge ring */

  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  /* matte snow albedo: per-pixel value noise with a faint cool tint, repeated over the floor */
  function snowTexture(T) {
    var c = document.createElement('canvas'); c.width = 256; c.height = 256;
    var g = c.getContext('2d'); if (!g) return null;
    var img = g.createImageData(256, 256), d = img.data, rnd = prng(4242), k, o, v;
    for (k = 0; k < 256 * 256; k++) {
      o = k * 4; v = rnd();
      d[o] = 222 + 26 * v; d[o + 1] = 233 + 20 * v; d[o + 2] = 246 + 9 * v; d[o + 3] = 255;
    }
    g.putImageData(img, 0, 0);
    var tx = new T.CanvasTexture(c);
    tx.wrapS = tx.wrapT = T.RepeatWrapping;
    if (T.SRGBColorSpace) tx.colorSpace = T.SRGBColorSpace;
    tx.anisotropy = 4;
    tx.needsUpdate = true;
    return tx;
  }

  /* one merged ring of jagged ridges around (cx, cz), three rows per segment: base, shoulder, peak */
  function ridgeRing(T, cx, cz, R, floorY) {
    var rnd = prng(9091), i, r, th, h = [], w = [];
    for (i = 0; i < SEG; i++) {
      th = (i / SEG) * 2 * Math.PI;
      h[i] = clampUnit(0.5 + 0.5 * (0.5 * Math.sin(3 * th) + 0.3 * Math.sin(7 * th + 1.3) + 0.2 * Math.sin(13 * th + 2.1)) + (rnd() - 0.5) * 0.35);
      w[i] = th;
    }
    var pos = [], col = [], idx = [];
    var RING_H = 8000, rowCol = [[0.36, 0.46, 0.60], [0.66, 0.75, 0.86], [0.96, 0.98, 1.0]];
    for (r = 0; r < 3; r++) {
      for (i = 0; i < SEG; i++) {
        th = w[i];
        var pk = h[i];
        var rad = R + (r === 0 ? 0 : r === 1 ? 1800 * pk : 500 * pk);
        var y = floorY + (r === 0 ? 0 : r === 1 ? RING_H * (0.45 + 0.2 * pk) : RING_H * (0.8 + 0.5 * pk));
        pos.push(cx + rad * Math.cos(th), y, cz + rad * Math.sin(th));
        var cc = rowCol[r];
        col.push(cc[0], cc[1], cc[2]);
      }
    }
    for (r = 0; r < 2; r++) {
      for (i = 0; i < SEG; i++) {
        var a0 = r * SEG + i, b0 = r * SEG + ((i + 1) % SEG);
        var a1 = (r + 1) * SEG + i, b1 = (r + 1) * SEG + ((i + 1) % SEG);
        idx.push(a0, a1, b1, a0, b1, b0);
      }
    }
    var geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    geo.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
  }
  function clampUnit(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }

  function build(ctx) {
    var T = ctx.THREE || window.THREE, path = ctx.path || [], NP = path.length;
    if (!T || NP < 8 || !ctx.add) return null;
    var i, p, minX = 1e30, maxX = -1e30, minY = 1e30, minZ = 1e30, maxZ = -1e30;
    for (i = 0; i < NP; i++) {
      p = path[i].p;
      if (p[0] < minX) minX = p[0]; if (p[0] > maxX) maxX = p[0];
      if (p[2] < minZ) minZ = p[2]; if (p[2] > maxZ) maxZ = p[2];
      if (p[1] < minY) minY = p[1];
    }
    var cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2;
    var W = maxX - minX, D = maxZ - minZ;
    var floorY = minY - FLOOR_DROP;
    var own = [], objs = [];

    /* FLOOR */
    var sx = W + 2 * FLOOR_MARGIN, sz = D + 2 * FLOOR_MARGIN;
    var tex = snowTexture(T);
    var fmat = new T.MeshLambertMaterial({ color: 0xffffff, map: tex || null });
    if (tex) tex.repeat.set(sx / TILE, sz / TILE);
    var fgeo = new T.PlaneGeometry(sx, sz);
    var floor = new T.Mesh(fgeo, fmat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(cx, floorY, cz);
    floor.receiveShadow = false; floor.castShadow = false;
    floor.userData.arena = 1; fmat.userData.arena = 1;
    own.push(floor, fgeo, fmat); if (tex) own.push(tex);
    objs.push(floor);

    /* HORIZON: ring at least HORIZON away from every path point (bounding box half-diagonal + HORIZON) */
    var R = Math.sqrt((W / 2) * (W / 2) + (D / 2) * (D / 2)) + HORIZON;
    var rgeo = ridgeRing(T, cx, cz, R, floorY);
    var rmat = new T.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: T.DoubleSide });
    var ridge = new T.Mesh(rgeo, rmat);
    ridge.frustumCulled = true;
    ridge.userData.arena = 1; rmat.userData.arena = 1;
    own.push(ridge, rgeo, rmat);
    objs.push(ridge);

    objs.forEach(function (o) { call(ctx, 'add', o); });

    return function () {
      objs.forEach(function (o) { try { if (o.parent) o.parent.remove(o); } catch (e) {} });
      own.forEach(function (o) { try { if (o && o.dispose) o.dispose(); } catch (e) {} });
      own.length = 0; objs.length = 0;
    };
  }

  function call(ctx, name) {
    var a = Array.prototype.slice.call(arguments, 2);
    try { if (ctx && typeof ctx[name] === 'function') return ctx[name].apply(ctx, a); } catch (e) {}
  }
})();
