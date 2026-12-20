/* GLOWING CAVERN - arena layer: frames the whole course for any map. Final layer of the 'glowcave' pack. Wraps the
   base apply and every earlier glowcave layer (theme_glowcave.js, _l1 .. _l5), then adds (all computed from ctx.path on
   every apply, nothing per frame, every mesh tagged userData.arena = 1):
   - FLOOR: one matte stone plane under the entire course at (lowest path y - 2500), sized to the path's XZ bounding box
     + 40000 margin, so it stays under the cave ribbon and fades into fog at the edges. Simple colour, no textures.
   - WALLS: dark rock walls running alongside the course on both sides, 9000 lateral from the track centre (600 thick),
     from the floor up to 6000 above the local track height. A segment is kept only when BOTH its inner and outer face
     and the chord midpoints keep >= 7000 horizontal distance from EVERY path point, so walls never cross or hug the course.
     Merged into one mesh, DoubleSide.
   - CEILING: a dark stone ceiling 6000 above the highest path point, over the same footprint (cavern is enclosed).
     Facing down, DoubleSide, so it is visible from below with no sorting cost.
   Lookups use a uniform grid over path points (cell 7000) instead of a full scan per sample.
   Budget: 3 meshes, 3 draw calls added. Procedural geometry and materials are disposed on theme teardown. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'glowcave') base = list[i];
  if (!base || base.arenaWrapped) return;
  base.arenaWrapped = true;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('glowcave arena', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var WALL_L = 9000;       /* lateral distance of the wall inner face from the track centre */
  var WALL_T = 600;        /* wall thickness */
  var WALL_CLEAR = 7000;   /* minimum horizontal distance from any path point (inner and outer face) */
  var GRID = 7000;         /* grid cell size; equal to WALL_CLEAR so a 3x3 neighbourhood covers the check radius */
  var STEP = 3;            /* wall sampled every 3rd path frame */
  var FLOOR_DROP = 2500;   /* floor sits this far below the lowest path point */
  var CEIL_ABOVE = 6000;   /* ceiling sits this far above the highest path point */
  var WALL_ABOVE = 6000;   /* wall top above the local track height */
  var FLOOR_MARGIN = 40000;

  function build(ctx) {
    var T = ctx.THREE || window.THREE, path = ctx.path || [], NP = path.length;
    if (!T || NP < 8 || !ctx.add) return null;
    var PX = new Float64Array(NP), PY = new Float64Array(NP), PZ = new Float64Array(NP);
    var RX = new Float64Array(NP), RZ = new Float64Array(NP), LY = new Float64Array(NP);
    var minX = 1e30, maxX = -1e30, minY = 1e30, maxY = -1e30, minZ = 1e30, maxZ = -1e30, i, q;
    for (i = 0; i < NP; i++) {
      PX[i] = path[i].p[0]; PY[i] = path[i].p[1]; PZ[i] = path[i].p[2];
      RX[i] = path[i].r ? path[i].r[0] : 1; RZ[i] = path[i].r ? path[i].r[2] : 0;
      var rl = Math.hypot(RX[i], RZ[i]) || 1; RX[i] /= rl; RZ[i] /= rl;
      if (PX[i] < minX) minX = PX[i]; if (PX[i] > maxX) maxX = PX[i];
      if (PZ[i] < minZ) minZ = PZ[i]; if (PZ[i] > maxZ) maxZ = PZ[i];
      if (PY[i] < minY) minY = PY[i]; if (PY[i] > maxY) maxY = PY[i];
    }
    /* local track height (max over a window of path points) so walls rise just above the nearby course */
    for (i = 0; i < NP; i++) {
      var hi = -1e30, a = Math.max(0, i - 20), b = Math.min(NP - 1, i + 20);
      for (q = a; q <= b; q++) if (PY[q] > hi) hi = PY[q];
      LY[i] = hi;
    }

    /* uniform grid over ALL path points, for the clearance test */
    var grid = new Map();
    function gkey(ix, iz) { return (ix + 100000) * 200003 + (iz + 100000); }
    for (i = 0; i < NP; i++) {
      var gk = gkey(Math.floor(PX[i] / GRID), Math.floor(PZ[i] / GRID)), cell = grid.get(gk);
      if (!cell) grid.set(gk, cell = []);
      cell.push(i);
    }
    /* true when no path point lies within radius r (horizontal) of (x, z); r may exceed GRID, so scan enough cells */
    function okAt(x, z, r) {
      var ix = Math.floor(x / GRID), iz = Math.floor(z / GRID), k = Math.ceil(r / GRID), R2 = r * r;
      var da, db, cell, j, dx, dz;
      for (da = -k; da <= k; da++) for (db = -k; db <= k; db++) {
        cell = grid.get(gkey(ix + da, iz + db));
        if (!cell) continue;
        for (j = 0; j < cell.length; j++) {
          dx = x - PX[cell[j]]; dz = z - PZ[cell[j]];
          if (dx * dx + dz * dz < R2) return false;
        }
      }
      return true;
    }

    var FLOOR_Y = minY - FLOOR_DROP, CEIL_Y = maxY + CEIL_ABOVE;
    var objs = [], disp = [];
    function keep(o) { disp.push(o); return o; }
    function add(o) { o.userData.arena = 1; o.frustumCulled = false; objs.push(o); ctx.add(o); return o; }

    /* footprint of the whole course, with margin (used by floor and ceiling) */
    var FW = (maxX - minX) + FLOOR_MARGIN, FD = (maxZ - minZ) + FLOOR_MARGIN;
    var cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2;

    /* ---------- floor: matte stone under the whole course ---------- */
    var fgeo = keep(new T.PlaneGeometry(FW, FD));
    fgeo.rotateX(-Math.PI / 2);
    var fmat = keep(new T.MeshStandardMaterial({ color: 0x2c4440, roughness: 0.95, metalness: 0, envMapIntensity: 0.3 }));
    var floor = new T.Mesh(fgeo, fmat);
    floor.position.set(cx, FLOOR_Y, cz);
    add(floor);

    /* ---------- ceiling: dark stone over the whole course, facing down ---------- */
    var cgeo = keep(new T.PlaneGeometry(FW, FD));
    cgeo.rotateX(Math.PI / 2);
    var cmat = keep(new T.MeshStandardMaterial({ color: 0x172624, roughness: 1, metalness: 0, envMapIntensity: 0.2, side: T.DoubleSide }));
    var ceil = new T.Mesh(cgeo, cmat);
    ceil.position.set(cx, CEIL_Y, cz);
    add(ceil);

    /* ---------- walls: both sides, merged into one non-indexed mesh ---------- */
    var pos = [], nrm = [];
    function tri(a, b, c2, n) {
      pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c2[0], c2[1], c2[2]);
      nrm.push(n[0], n[1], n[2], n[0], n[1], n[2], n[0], n[1], n[2]);
    }
    function quad(a, b, c2, d, n) { tri(a, b, c2, n); tri(a, c2, d, n); }
    function pt(idx, sgn, off, y) { return [PX[idx] + RX[idx] * sgn * off, y, PZ[idx] + RZ[idx] * sgn * off]; }
    /* a wall chord between two samples is kept only if every point of its inner/outer faces is >= WALL_CLEAR from every
       path point. Conservative test: the inner-face chord midpoint m must have no path point within
       WALL_CLEAR + half the chord length + WALL_T, since every quad point lies within that distance of m. */
    function chordOk(i0, i1, sgn) {
      var a0 = pt(i0, sgn, WALL_L, 0), a1 = pt(i1, sgn, WALL_L, 0);
      var mx = (a0[0] + a1[0]) / 2, mz = (a0[2] + a1[2]) / 2;
      var half = Math.hypot(a1[0] - a0[0], a1[2] - a0[2]) / 2;
      return okAt(mx, mz, WALL_CLEAR + half + WALL_T);
    }
    var samples = [];
    for (i = 0; i < NP; i += STEP) samples.push(i);
    if (samples[samples.length - 1] !== NP - 1) samples.push(NP - 1);

    [-1, 1].forEach(function (sgn) {
      var run = [];
      var flush = function () {
        for (var r = 0; r + 1 < run.length; r++) {
          var i0 = run[r], i1 = run[r + 1];
          var t0 = LY[i0] + WALL_ABOVE, t1 = LY[i1] + WALL_ABOVE;
          var nIn = [-sgn * RX[i0], 0, -sgn * RZ[i0]], nOut = [sgn * RX[i0], 0, sgn * RZ[i0]], nUp = [0, 1, 0];
          var Lb = WALL_L, Ob = WALL_L + WALL_T;
          quad(pt(i0, sgn, Lb, FLOOR_Y), pt(i1, sgn, Lb, FLOOR_Y), pt(i1, sgn, Lb, t1), pt(i0, sgn, Lb, t0), nIn);
          quad(pt(i0, sgn, Ob, FLOOR_Y), pt(i1, sgn, Ob, FLOOR_Y), pt(i1, sgn, Ob, t1), pt(i0, sgn, Ob, t0), nOut);
          quad(pt(i0, sgn, Lb, t0), pt(i1, sgn, Lb, t1), pt(i1, sgn, Ob, t1), pt(i0, sgn, Ob, t0), nUp);
        }
        run = [];
      };
      var prev = -1;
      for (var s = 0; s < samples.length; s++) {
        var idx = samples[s], ok = true;
        if (prev >= 0) ok = chordOk(prev, idx, sgn);
        else ok = chordOk(idx, idx, sgn);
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
      var wmat = keep(new T.MeshStandardMaterial({ color: 0x27403c, roughness: 0.9, metalness: 0, envMapIntensity: 0.3, side: T.DoubleSide }));
      add(new T.Mesh(wg, wmat));
    }

    return function () {
      objs.forEach(function (o) { try { if (o.parent) o.parent.remove(o); } catch (e) {} });
      disp.forEach(function (o) { try { o.dispose(); } catch (e) {} });
      objs.length = 0; disp.length = 0;
    };
  }
})();
