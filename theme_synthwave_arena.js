/* SYNTHWAVE GRID - arena layer: frames the whole course for any map. Wraps the 'synthwave' apply
   (theme_synthwave.js is the base; this file must load after it). Everything is computed from ctx.path on
   every apply, nothing runs per frame, every object gets userData.arena = 1.
   - FLOOR: one dark violet plane with a magenta/cyan neon grid (canvas texture, repeating) under the entire
     course at (lowest path y - 2500), sized to the path's XZ bounding box + 40000 margin. Matte, fog-friendly.
   - HORIZON: a closed low-poly ridge band (one merged mesh) around the course at a radius of
     (half bbox diagonal + 22000) from the bbox centre, so every path point is >= 22000 from it. Open synthwave
     sky has no walls and no ceiling, so the ridges are the far limit. Fog-friendly, no transparency.
   Total: 2 meshes added (2 draw calls). */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'synthwave') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('synthwave arena', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var FLOOR_DROP = 2500;  /* floor sits this far below the lowest path point */
  var FLOOR_MARGIN = 40000;
  var RIDGE_CLEAR = 22000; /* minimum distance from any path point to the horizon ridges */
  var RIDGE_SEG = 160;     /* ridge profile segments around the course */

  function build(ctx) {
    var T = ctx.THREE || window.THREE, path = ctx.path || [], NP = path.length;
    if (!T || NP < 8 || !ctx.add) return null;
    var minX = 1e30, maxX = -1e30, minY = 1e30, maxY = -1e30, minZ = 1e30, maxZ = -1e30, i;
    for (i = 0; i < NP; i++) {
      var p = path[i].p;
      if (p[0] < minX) minX = p[0]; if (p[0] > maxX) maxX = p[0];
      if (p[2] < minZ) minZ = p[2]; if (p[2] > maxZ) maxZ = p[2];
      if (p[1] < minY) minY = p[1]; if (p[1] > maxY) maxY = p[1];
    }
    var FLOOR_Y = minY - FLOOR_DROP;
    var cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2;
    var FW = (maxX - minX) + FLOOR_MARGIN, FD = (maxZ - minZ) + FLOOR_MARGIN;
    var halfDiag = Math.sqrt((maxX - minX) * (maxX - minX) + (maxZ - minZ) * (maxZ - minZ)) / 2;

    var objs = [], disp = [];
    function keep(o) { disp.push(o); return o; }
    function add(o) { o.userData.arena = 1; o.frustumCulled = false; objs.push(o); ctx.add(o); return o; }

    /* ---------- floor: dark violet plane with a neon grid ---------- */
    var tex = null;
    try {
      var c = document.createElement('canvas'); c.width = 256; c.height = 256;
      var g = c.getContext('2d');
      if (g) {
        g.fillStyle = '#120428'; g.fillRect(0, 0, 256, 256);
        g.fillStyle = 'rgba(255,47,176,0.85)';
        g.fillRect(0, 0, 3, 256); g.fillRect(253, 0, 3, 256);
        g.fillRect(0, 0, 256, 3); g.fillRect(0, 253, 256, 3);
        g.fillStyle = 'rgba(32,240,255,0.35)';
        g.fillRect(126, 0, 2, 256); g.fillRect(0, 126, 256, 2);
        tex = keep(new T.CanvasTexture(c));
        tex.colorSpace = T.SRGBColorSpace; tex.wrapS = tex.wrapT = T.RepeatWrapping;
        tex.repeat.set(FW / 2800, FD / 2800); tex.anisotropy = 4;
      }
    } catch (e) { tex = null; }
    var fmat = keep(new T.MeshStandardMaterial({ color: tex ? 0xffffff : 0x1a0633, map: tex, roughness: 0.8, metalness: 0.1, envMapIntensity: 0.4 }));
    var fgeo = keep(new T.PlaneGeometry(FW, FD));
    fgeo.rotateX(-Math.PI / 2);
    var floor = new T.Mesh(fgeo, fmat);
    floor.position.set(cx, FLOOR_Y, cz);
    add(floor);

    /* ---------- horizon ridges: one closed jagged band, merged into one mesh ---------- */
    var RR = halfDiag + RIDGE_CLEAR; /* every path point is <= halfDiag from the centre, so >= RIDGE_CLEAR away */
    var topBase = Math.max(maxY, minY) + 3000;
    var seed = 4242, pos = [], nrm = [];
    function rnd() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }
    var hs = [], ang = [], N = RIDGE_SEG, k;
    for (k = 0; k <= N; k++) {
      var a = (k % N) / N * Math.PI * 2;
      ang.push(a);
      hs.push(topBase + rnd() * 3500 + (k % 2 ? 1 : 0) * rnd() * 2000);
    }
    /* closed profile: the seam vertex must equal hs[0] before smoothing so the wrap-around is continuous */
    hs[N] = hs[0];
    /* smooth the profile a little so it reads as ridges, not spikes */
    for (k = 1; k < N; k++) hs[k] = (hs[k - 1] + hs[k] * 2 + hs[k + 1]) / 4;
    hs[N] = hs[0];
    function vx(a, r) { return cx + Math.cos(a) * r; }
    function vz(a, r) { return cz + Math.sin(a) * r; }
    for (k = 0; k < N; k++) {
      var a0 = ang[k], a1 = ang[k + 1];
      var b0 = [vx(a0, RR), FLOOR_Y, vz(a0, RR)], b1 = [vx(a1, RR), FLOOR_Y, vz(a1, RR)];
      var t0 = [vx(a0, RR), hs[k], vz(a0, RR)], t1 = [vx(a1, RR), hs[k + 1], vz(a1, RR)];
      var n = [-Math.cos((a0 + a1) / 2), 0.25, -Math.sin((a0 + a1) / 2)];
      var nl = Math.sqrt(n[0] * n[0] + n[1] * n[1] + n[2] * n[2]); n = [n[0] / nl, n[1] / nl, n[2] / nl];
      /* winding chosen so the geometric normal points outward, matching the supplied normals */
      pos.push(b0[0], b0[1], b0[2], t1[0], t1[1], t1[2], b1[0], b1[1], b1[2]);
      pos.push(b0[0], b0[1], b0[2], t0[0], t0[1], t0[2], t1[0], t1[1], t1[2]);
      for (var v = 0; v < 6; v++) nrm.push(n[0], n[1], n[2]);
    }
    var rg = keep(new T.BufferGeometry());
    rg.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    rg.setAttribute('normal', new T.Float32BufferAttribute(nrm, 3));
    var rmat = keep(new T.MeshStandardMaterial({ color: 0x1b0738, roughness: 0.95, metalness: 0.0, emissive: 0x2a0a4a, emissiveIntensity: 0.6, envMapIntensity: 0.2, side: T.DoubleSide }));
    add(new T.Mesh(rg, rmat));

    return function () {
      objs.forEach(function (o) { try { if (o.parent) o.parent.remove(o); } catch (e) {} });
      disp.forEach(function (o) { try { o.dispose(); } catch (e) {} });
      objs.length = 0; disp.length = 0;
    };
  }
})();
