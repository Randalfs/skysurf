/* ABYSSAL OVERGROWTH - arena layer: frames the whole course for any map. Wraps the 'overgrowth' ThemePack apply
   (theme_overgrowth.js is the base; this file must load after it).
   Adds (all computed from ctx.path on every apply, nothing per frame, userData.arena = 1):
   - FLOOR: one dark seabed plane under the entire track at (lowest path y - 2500), sized to the path's XZ bounding
     box + 40000 margin, with a 2x2 canvas texture (murky sediment, matte, fog-friendly).
   - WALLS: dark rock cliff bands running alongside the course on both sides at 9000 lateral from the track centre,
     from the floor up to a little above the local track height. A sample is kept only when its horizontal distance
     to EVERY path point is >= 7000, so walls never cross or hug the course. Merged into one mesh.
   - No ceiling (abyss is an open water column). Total: 2 draw calls added. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'overgrowth') base = list[i];
  if (!base || base.arenaWrapped || typeof base.apply !== 'function') return;
  base.arenaWrapped = true;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('overgrowth arena', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var WALL_L = 9000;     /* lateral distance of the wall inner face from the track centre */
  var WALL_T = 600;      /* wall thickness */
  var WALL_CLEAR = 7000; /* minimum horizontal distance from any path point */
  var STEP = 3;          /* sample every 3rd path frame for the wall line */
  var FLOOR_DROP = 2500; /* floor sits this far below the lowest path point */
  var WALL_ABOVE = 3500; /* wall top above the local track height */
  var FLOOR_MARGIN = 40000;

  function build(ctx) {
    var T = ctx.THREE || window.THREE, path = ctx.path || [], NP = path.length;
    if (!T || NP < 8 || !ctx.add) return null;
    var PX = new Float64Array(NP), PY = new Float64Array(NP), PZ = new Float64Array(NP);
    var RX = new Float64Array(NP), RZ = new Float64Array(NP), LY = new Float64Array(NP);
    var minX = 1e30, maxX = -1e30, minY = 1e30, minZ = 1e30, maxZ = -1e30, i, q;
    for (i = 0; i < NP; i++) {
      PX[i] = path[i].p[0]; PY[i] = path[i].p[1]; PZ[i] = path[i].p[2];
      RX[i] = path[i].r ? path[i].r[0] : 1; RZ[i] = path[i].r ? path[i].r[2] : 0;
      var rl = Math.hypot(RX[i], RZ[i]) || 1; RX[i] /= rl; RZ[i] /= rl;
      if (PX[i] < minX) minX = PX[i]; if (PX[i] > maxX) maxX = PX[i];
      if (PZ[i] < minZ) minZ = PZ[i]; if (PZ[i] > maxZ) maxZ = PZ[i];
      if (PY[i] < minY) minY = PY[i];
    }
    /* local track height (max over a window of path points) so walls rise just above the nearby course */
    for (i = 0; i < NP; i++) {
      var hi = -1e30, a = Math.max(0, i - 20), b = Math.min(NP - 1, i + 20);
      for (q = a; q <= b; q++) if (PY[q] > hi) hi = PY[q];
      LY[i] = hi;
    }
    var FLOOR_Y = minY - FLOOR_DROP;
    var objs = [], disp = [];
    function keep(o) { disp.push(o); return o; }
    function add(o) { o.userData.arena = 1; o.frustumCulled = false; objs.push(o); ctx.add(o); return o; }

    /* ---------- floor: dark seabed plane under the whole course ---------- */
    var FW = (maxX - minX) + FLOOR_MARGIN, FD = (maxZ - minZ) + FLOOR_MARGIN;
    var cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2;
    var tex = null;
    try {
      var c = document.createElement('canvas'); c.width = 256; c.height = 256;
      var g = c.getContext('2d');
      if (g) {
        g.fillStyle = '#15302f'; g.fillRect(0, 0, 256, 256);
        g.fillStyle = '#1d4140'; g.fillRect(0, 0, 128, 128); g.fillRect(128, 128, 128, 128);
        g.fillStyle = 'rgba(70,160,140,0.12)';
        for (var s = 0; s < 60; s++) g.fillRect((s * 37) % 256, (s * 91) % 256, 3, 3);
        tex = keep(new T.CanvasTexture(c));
        tex.colorSpace = T.SRGBColorSpace; tex.wrapS = tex.wrapT = T.RepeatWrapping;
        tex.repeat.set(FW / 2800, FD / 2800); tex.anisotropy = 4;
      }
    } catch (e) { tex = null; }
    var fmat = keep(new T.MeshStandardMaterial({ color: tex ? 0xffffff : 0x1d4140, map: tex, roughness: 0.9, metalness: 0, envMapIntensity: 0.25 }));
    var fgeo = keep(new T.PlaneGeometry(FW, FD));
    fgeo.rotateX(-Math.PI / 2);
    var floor = new T.Mesh(fgeo, fmat);
    floor.position.set(cx, FLOOR_Y, cz);
    add(floor);

    /* ---------- walls: both sides, merged into one non-indexed mesh ---------- */
    var pos = [], nrm = [];
    /* the stored normal is taken from the winding so it always agrees with the face (DoubleSide lighting stays correct) */
    function tri(a, b, c2) {
      var ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
      var vx = c2[0] - a[0], vy = c2[1] - a[1], vz = c2[2] - a[2];
      var nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      var nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
      pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c2[0], c2[1], c2[2]);
      nrm.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
    }
    function quad(a, b, c2, d) { tri(a, b, c2); tri(a, c2, d); }
    function okAt(x, z) {
      var R2 = WALL_CLEAR * WALL_CLEAR;
      for (var s = 0; s < NP; s++) { var dx = x - PX[s], dz = z - PZ[s]; if (dx * dx + dz * dz < R2) return false; }
      return true;
    }
    function side(sgn, idx) {
      var off = WALL_L;
      return [PX[idx] + RX[idx] * sgn * off, PZ[idx] + RZ[idx] * sgn * off];
    }
    function pt(idx, sgn, off, y) { return [PX[idx] + RX[idx] * sgn * off, y, PZ[idx] + RZ[idx] * sgn * off]; }
    var samples = [];
    for (i = 0; i < NP; i += STEP) samples.push(i);
    if (samples[samples.length - 1] !== NP - 1) samples.push(NP - 1);

    [-1, 1].forEach(function (sgn) {
      var run = [];
      var flush = function () {
        for (var r = 0; r + 1 < run.length; r++) {
          var i0 = run[r], i1 = run[r + 1];
          var t0 = LY[i0] + WALL_ABOVE, t1 = LY[i1] + WALL_ABOVE;
          var Lb = WALL_L, Ob = WALL_L + WALL_T;
          quad(pt(i0, sgn, Lb, FLOOR_Y), pt(i1, sgn, Lb, FLOOR_Y), pt(i1, sgn, Lb, t1), pt(i0, sgn, Lb, t0));
          quad(pt(i0, sgn, Ob, FLOOR_Y), pt(i1, sgn, Ob, FLOOR_Y), pt(i1, sgn, Ob, t1), pt(i0, sgn, Ob, t0));
          quad(pt(i0, sgn, Lb, t0), pt(i1, sgn, Lb, t1), pt(i1, sgn, Ob, t1), pt(i0, sgn, Ob, t0));
        }
        run = [];
      };
      var prev = -1;
      for (var s2 = 0; s2 < samples.length; s2++) {
        var idx = samples[s2], ok = true;
        var w = side(sgn, idx);
        if (!okAt(w[0], w[1])) ok = false;
        if (ok && prev >= 0) {
          /* the straight chord between two accepted samples must also keep its distance (test its true midpoint) */
          var pw = side(sgn, prev);
          if (!okAt((pw[0] + w[0]) / 2, (pw[1] + w[1]) / 2)) ok = false;
        }
        if (ok) {
          if (prev < 0) run = [idx]; else run.push(idx);
          prev = idx;
        } else {
          flush(); prev = -1;
        }
      }
      flush();
    });

    if (pos.length) {
      var wg = keep(new T.BufferGeometry());
      wg.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      wg.setAttribute('normal', new T.Float32BufferAttribute(nrm, 3));
      var wmat = keep(new T.MeshStandardMaterial({ color: 0x1a2c38, roughness: 0.92, metalness: 0, envMapIntensity: 0.3, side: T.DoubleSide }));
      add(new T.Mesh(wg, wmat));
    }

    return function () {
      objs.forEach(function (o) { try { if (o.parent) o.parent.remove(o); } catch (e) {} });
      disp.forEach(function (o) { try { o.dispose(); } catch (e) {} });
      objs.length = 0; disp.length = 0;
    };
  }
})();
