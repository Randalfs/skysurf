/* HAUNTED HOLLOW - arena layer: frames the whole course for any map. Wraps the last 'hollow' apply (after layers 1-5).
   Outdoor open valley, so no walls and no ceiling. Everything is computed from ctx.path on every apply,
   nothing per frame, every mesh has userData.arena = 1, fog-receiving, no shadows.
   - FLOOR: one dark mossy ground plane under the whole course at (lowest path y - 2500), sized to the path's XZ
     bounding box + 40000 margin. Canvas texture (speckled moss and grave dirt), repeated, matte.
   - HORIZON: two low-poly ridge bands running alongside the course at 21000 lateral from the track centre. Each
     ridge segment is kept only when all of its base points are >= 20000 horizontal distance from EVERY path point,
     so the ridges never crowd the course. Peaks are deterministic per index, so they look the same on every apply.
   - Total: 2 draw calls added (floor + merged ridge mesh). */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'hollow') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('hollow arena', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var RIDGE_L = 21000;     /* lateral distance of the ridge base from the track centre */
  var RIDGE_CLEAR = 20000; /* minimum horizontal distance from any path point */
  var RIDGE_BASE = 3500;   /* ridge base height above the floor level */
  var STEP = 6;            /* sample every 6th path frame for the ridge line */
  var FLOOR_DROP = 2500;   /* floor sits this far below the lowest path point */
  var FLOOR_MARGIN = 40000;

  function hash(n) { var f = Math.sin(n * 12.9898 + 78.233) * 43758.5453; return f - Math.floor(f); }
  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  function build(ctx) {
    var T = ctx.THREE || window.THREE, path = ctx.path || [], NP = path.length;
    if (!T || NP < 8 || !ctx.add) return null;
    var PX = new Float64Array(NP), PY = new Float64Array(NP), PZ = new Float64Array(NP);
    var RX = new Float64Array(NP), RZ = new Float64Array(NP);
    var minX = 1e30, maxX = -1e30, minY = 1e30, minZ = 1e30, maxZ = -1e30, i, q;
    for (i = 0; i < NP; i++) {
      PX[i] = path[i].p[0]; PY[i] = path[i].p[1]; PZ[i] = path[i].p[2];
      if (path[i].r) { RX[i] = path[i].r[0]; RZ[i] = path[i].r[2]; }
      else {
        /* no stored right vector: derive a perpendicular from the local tangent */
        var a = Math.max(0, i - 1), b = Math.min(NP - 1, i + 1);
        RX[i] = -(PZ[b] - PZ[a]); RZ[i] = (PX[b] - PX[a]);
      }
      var rl = Math.hypot(RX[i], RZ[i]) || 1; RX[i] /= rl; RZ[i] /= rl;
      if (PX[i] < minX) minX = PX[i]; if (PX[i] > maxX) maxX = PX[i];
      if (PZ[i] < minZ) minZ = PZ[i]; if (PZ[i] > maxZ) maxZ = PZ[i];
      if (PY[i] < minY) minY = PY[i];
    }
    var FLOOR_Y = minY - FLOOR_DROP;
    var objs = [], disp = [];
    function keep(o) { disp.push(o); return o; }
    function add(o) { o.userData.arena = 1; o.frustumCulled = false; objs.push(o); ctx.add(o); return o; }

    /* ---------- floor: mossy graveyard ground under the whole course ---------- */
    var FW = (maxX - minX) + FLOOR_MARGIN, FD = (maxZ - minZ) + FLOOR_MARGIN;
    var cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2;
    var tex = null;
    try {
      var c = document.createElement('canvas'); c.width = 256; c.height = 256;
      var g = c.getContext('2d');
      if (g) {
        var r = prng(4242), k;
        g.fillStyle = '#3a463f'; g.fillRect(0, 0, 256, 256);
        for (k = 0; k < 60; k++) {
          var px = r() * 256, py = r() * 256, pr = 14 + r() * 40, pg = g.createRadialGradient(px, py, 0, px, py, pr);
          pg.addColorStop(0, r() < 0.5 ? 'rgba(30,40,34,0.35)' : 'rgba(92,118,96,0.25)'); pg.addColorStop(1, 'rgba(0,0,0,0)');
          g.fillStyle = pg; g.fillRect(px - pr, py - pr, pr * 2, pr * 2);
        }
        for (k = 0; k < 900; k++) {
          g.fillStyle = r() < 0.6 ? 'rgba(20,28,24,0.45)' : 'rgba(150,170,140,0.22)';
          g.fillRect(r() * 256, r() * 256, 1 + r() * 2, 1 + r() * 2);
        }
        tex = keep(new T.CanvasTexture(c));
        tex.colorSpace = T.SRGBColorSpace; tex.wrapS = tex.wrapT = T.RepeatWrapping;
        tex.repeat.set(FW / 3000, FD / 3000); tex.anisotropy = 4;
      }
    } catch (e) { tex = null; }
    var fmat = keep(new T.MeshStandardMaterial({ color: tex ? 0xffffff : 0x33413c, map: tex, roughness: 0.95, metalness: 0, envMapIntensity: 0.2 }));
    var fgeo = keep(new T.PlaneGeometry(FW, FD));
    fgeo.rotateX(-Math.PI / 2);
    var floor = new T.Mesh(fgeo, fmat);
    floor.position.set(cx, FLOOR_Y, cz);
    add(floor);

    /* ---------- horizon: low-poly ridge bands on both sides, merged into one mesh ---------- */
    var samples = [];
    for (i = 0; i < NP; i += STEP) samples.push(i);
    if (samples[samples.length - 1] !== NP - 1) samples.push(NP - 1);
    var R2 = RIDGE_CLEAR * RIDGE_CLEAR;
    function okAt(x, z) {
      for (var s = 0; s < NP; s++) { var dx = x - PX[s], dz = z - PZ[s]; if (dx * dx + dz * dz < R2) return false; }
      return true;
    }
    function lat(sgn, idx, off, y) { return [PX[idx] + RX[idx] * sgn * off, y, PZ[idx] + RZ[idx] * sgn * off]; }
    var pos = [];
    function tri(a, b, c2) { pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c2[0], c2[1], c2[2]); }
    [-1, 1].forEach(function (sgn) {
      for (var s = 0; s + 1 < samples.length; s++) {
        var i0 = samples[s], i1 = samples[s + 1], im = (i0 + i1) >> 1;
        var b0 = lat(sgn, i0, RIDGE_L, FLOOR_Y), b1 = lat(sgn, i1, RIDGE_L, FLOOR_Y), bm = lat(sgn, im, RIDGE_L, FLOOR_Y);
        if (!okAt(b0[0], b0[2]) || !okAt(b1[0], b1[2]) || !okAt(bm[0], bm[2])) continue;
        var t0 = FLOOR_Y + RIDGE_BASE + hash(i0 * 0.37 + sgn) * 7000;
        var t1 = FLOOR_Y + RIDGE_BASE + hash(i1 * 0.37 + sgn) * 7000;
        var tm = FLOOR_Y + RIDGE_BASE + 2000 + hash(im * 0.91 + 3 + sgn) * 9000;
        var A = b0, B = b1, C = lat(sgn, i1, RIDGE_L, t1), D = lat(sgn, im, RIDGE_L, tm), E = lat(sgn, i0, RIDGE_L, t0);
        /* fan from A over the ridge polygon A-B-C-D-E */
        tri(A, B, C); tri(A, C, D); tri(A, D, E);
      }
    });

    if (pos.length) {
      var hg = keep(new T.BufferGeometry());
      hg.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      hg.computeVertexNormals();
      var hmat = keep(new T.MeshStandardMaterial({ color: 0x242b3a, roughness: 1, metalness: 0, envMapIntensity: 0.3, flatShading: true, side: T.DoubleSide }));
      add(new T.Mesh(hg, hmat));
    }

    return function () {
      objs.forEach(function (o) { try { if (o.parent) o.parent.remove(o); } catch (e) {} });
      disp.forEach(function (o) { try { o.dispose(); } catch (e) {} });
      objs.length = 0; disp.length = 0;
    };
  }
})();
