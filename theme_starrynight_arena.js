/* INSIDE A VAN GOGH - arena layer, wrapped around the base theme 'starrynight' (runs after the last starrynight layer).
   Frames the whole course for any map, computed from ctx.path on every apply (nothing per frame, userData.arena = 1):
   - FLOOR: one painted ground plane under the entire track at (lowest path y - 2500), sized to the path's XZ bounding
     box + 40000 margin. Matte canvas texture of ultramarine brush dabs with a few ochre flecks (repeating, fog-friendly).
   - HORIZON: no indoor walls or ceiling (open night sky). Instead one merged ring of jagged distant ridges (painted
     hills / treeline band) around the course at a radius of at least 20000 from any path point, so the far edge of the
     world reads as a limit and fades into the fog. The ring is a single mesh, never crosses the course.
   Total: 2 draw calls added. Textures and geometry are owned and disposed on exit. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'starrynight') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('starrynight arena', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var FLOOR_DROP = 2500;    /* floor sits this far below the lowest path point */
  var FLOOR_MARGIN = 40000; /* extra floor extent beyond the path bounding box, total */
  var HORIZON_MIN = 20000;  /* ridge ring is at least this far from every path point */
  var RIDGE_SEG = 120;      /* segments around the horizon ring */

  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  function floorTexture(T, keep) {
    try {
      var c = document.createElement('canvas'); c.width = 256; c.height = 256;
      var g = c.getContext('2d'); if (!g) return null;
      var rnd = prng(777), k;
      g.fillStyle = '#1d3f94'; g.fillRect(0, 0, 256, 256);
      for (k = 0; k < 140; k++) {   /* short thick brush dabs, wrapped so the tile repeats seamlessly */
        var x = rnd() * 256, y = rnd() * 256, a = (rnd() - 0.5) * 1.2 + (k % 2 ? 0 : Math.PI / 2), L = 14 + rnd() * 26;
        var col = rnd() < 0.14 ? 'rgba(242,194,26,0.55)' : (rnd() < 0.5 ? 'rgba(47,100,200,0.5)' : 'rgba(15,31,77,0.5)');
        g.strokeStyle = col; g.lineWidth = 4 + rnd() * 5; g.lineCap = 'round';
        for (var dx = -256; dx <= 256; dx += 256) for (var dy = -256; dy <= 256; dy += 256) {
          g.beginPath(); g.moveTo(x + dx, y + dy); g.lineTo(x + dx + Math.cos(a) * L, y + dy + Math.sin(a) * L); g.stroke();
        }
      }
      var tex = new T.CanvasTexture(c);
      tex.colorSpace = T.SRGBColorSpace; tex.wrapS = tex.wrapT = T.RepeatWrapping; tex.anisotropy = 4;
      keep(tex);
      return tex;
    } catch (e) { return null; }
  }

  function build(ctx) {
    var T = ctx.THREE || window.THREE, path = ctx.path || [], NP = path.length;
    if (!T || NP < 2 || !ctx.add) return null;

    var minX = 1e30, maxX = -1e30, minY = 1e30, minZ = 1e30, maxZ = -1e30, i;
    var PX = new Float64Array(NP), PZ = new Float64Array(NP);
    for (i = 0; i < NP; i++) {
      var p = path[i].p;
      PX[i] = p[0]; PZ[i] = p[2];
      if (p[0] < minX) minX = p[0]; if (p[0] > maxX) maxX = p[0];
      if (p[2] < minZ) minZ = p[2]; if (p[2] > maxZ) maxZ = p[2];
      if (p[1] < minY) minY = p[1];
    }
    var FLOOR_Y = minY - FLOOR_DROP;
    var cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2;
    var halfW = (maxX - minX) / 2, halfD = (maxZ - minZ) / 2;

    var objs = [], disp = [];
    function keep(o) { disp.push(o); return o; }
    function add(o) { o.userData.arena = 1; o.frustumCulled = false; objs.push(o); ctx.add(o); return o; }

    /* ---------- floor ---------- */
    var FW = (maxX - minX) + FLOOR_MARGIN, FD = (maxZ - minZ) + FLOOR_MARGIN;
    var tex = floorTexture(T, keep);
    if (tex) tex.repeat.set(FW / 3000, FD / 3000);
    var fmat = keep(new T.MeshStandardMaterial({ color: tex ? 0xffffff : 0x1d3f94, map: tex, roughness: 0.95, metalness: 0, envMapIntensity: 0.25 }));
    var fgeo = keep(new T.PlaneGeometry(FW, FD));
    fgeo.rotateX(-Math.PI / 2);
    var floor = new T.Mesh(fgeo, fmat);
    floor.position.set(cx, FLOOR_Y, cz);
    add(floor);

    /* ---------- horizon ridge ring: one merged jagged band, far outside the course ---------- */
    /* radius = half-diagonal of the floor plane (+ a little for the polygon sag), so the ring clears the floor corners
       and stays >= HORIZON_MIN from every path point (floor half-diagonal >= path half-diagonal + HORIZON_MIN) */
    var R = Math.sqrt((halfW + FLOOR_MARGIN / 2) * (halfW + FLOOR_MARGIN / 2) + (halfD + FLOOR_MARGIN / 2) * (halfD + FLOOR_MARGIN / 2)) + 200;
    var rnd = prng(20260), pos = [], nrm = [];
    var raw = new Float64Array(RIDGE_SEG), hs = new Float64Array(RIDGE_SEG + 1), j;
    for (j = 0; j < RIDGE_SEG; j++) raw[j] = 4000 + rnd() * 5000;
    for (j = 0; j < RIDGE_SEG; j++) {   /* smooth the random heights (from the raw copy) so the silhouette reads as hills */
      hs[j] = (raw[j] + raw[(j + 1) % RIDGE_SEG] + raw[(j + RIDGE_SEG - 1) % RIDGE_SEG]) / 3;
    }
    hs[RIDGE_SEG] = hs[0];
    for (j = 0; j < RIDGE_SEG; j++) {
      var a0 = j / RIDGE_SEG * Math.PI * 2, a1 = (j + 1) / RIDGE_SEG * Math.PI * 2;
      var x0 = cx + Math.cos(a0) * R, z0 = cz + Math.sin(a0) * R, x1 = cx + Math.cos(a1) * R, z1 = cz + Math.sin(a1) * R;
      var yb = FLOOR_Y - 500, t0 = FLOOR_Y + hs[j], t1 = FLOOR_Y + hs[j + 1];
      /* inward-facing normal for this quad, so the band reads from the course side */
      var nx = -Math.cos((a0 + a1) / 2), nz = -Math.sin((a0 + a1) / 2);
      var v = [[x0, yb, z0], [x1, yb, z1], [x1, t1, z1], [x0, t0, z0]];
      [[0, 1, 2], [0, 2, 3]].forEach(function (tri) {
        tri.forEach(function (k) { pos.push(v[k][0], v[k][1], v[k][2]); nrm.push(nx, 0, nz); });
      });
    }
    if (pos.length) {
      var rg = keep(new T.BufferGeometry());
      rg.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      rg.setAttribute('normal', new T.Float32BufferAttribute(nrm, 3));
      var rmat = keep(new T.MeshStandardMaterial({ color: 0x2a4f9e, roughness: 1.0, metalness: 0, envMapIntensity: 0.2, side: T.DoubleSide }));
      add(new T.Mesh(rg, rmat));
    }

    return function () {
      objs.forEach(function (o) { try { if (o.parent) o.parent.remove(o); } catch (e) {} });
      disp.forEach(function (o) { try { o.dispose(); } catch (e) {} });
      objs.length = 0; disp.length = 0;
    };
  }
})();
