/* SKYSURF - valorant arena layer: frames the whole course for any map. Final layer on top of the 'valorant' theme
   (theme_valorant.js). Wraps the base apply, then adds, all computed from ctx.path on every apply, nothing per frame,
   every mesh tagged userData.arena = 1. Handful of meshes (4 draw calls).
   - FLOOR: matte dark-teal grid plane under the entire course at (lowest path y - 2500), sized to the path's XZ bounding
     box + 40000 margin. Repeating canvas texture, fog-friendly.
   - WALLS: a low-detail slate wall on BOTH sides of the track, following the path at 9000 lateral distance from each
     path frame (along the frame's right vector), from the floor up to well above the highest path point. A wall
     sample is only kept if its distance to ALL path points is >= 7000, so walls never cross or hug the track.
     A thin glowing teal line runs along each wall foot as a limit marker.
   - HORIZON RIDGES: one closed ring of low distant ridges. Radius = largest horizontal distance from the bounding-box
     centre to any path point + 20000, so every path point is >= 20000 from the ridge line.
   - CEILING: none (valorant is an open-air course; a ceiling would block the view of the track ahead).
   Geometry and materials are disposed on theme teardown. */
(function () {
  'use strict';
  var BASE_ID = 'valorant';
  var FLOOR_DROP = 2500;      /* floor sits this far below the lowest path point */
  var FLOOR_MARGIN = 40000;   /* extra footprint beyond the path bounding box */
  var GRID_WORLD = 4000;      /* world size of one floor grid tile */
  var WALL_OFF = 9000;        /* lateral distance of walls from the track centre */
  var WALL_CLEAR = 7000;      /* minimum distance from any wall point to ANY path point */
  var WALL_STEP = 4;          /* sample every Nth path frame for walls */
  var WALL_TOP = 6000;        /* wall top above the highest path point */
  var STRIP_W = 60;           /* half-width of the glowing limit line along the wall foot */
  var STRIP_LIFT = 4;         /* limit line lift above the floor, avoids z-fighting */
  var RIDGE_CLEAR = 20000;    /* minimum horizontal distance from any path point to the ridge ring */
  var RIDGE_SEG = 120;        /* segments around the ring */
  var RIDGE_MIN = 1800;       /* minimum ridge height above the highest path point */
  var RIDGE_VAR = 2600;       /* extra random ridge height variation */

  function build(ctx) {
    var T = ctx.THREE || window.THREE, path = ctx.path || [], NP = path.length, i, j;
    if (!T || NP < 2 || !ctx.add) return null;

    /* ---------- bounds from the whole path ---------- */
    var minX = 1e30, maxX = -1e30, minY = 1e30, maxY = -1e30, minZ = 1e30, maxZ = -1e30;
    for (i = 0; i < NP; i++) {
      var p = path[i].p;
      if (p[0] < minX) minX = p[0]; if (p[0] > maxX) maxX = p[0];
      if (p[1] < minY) minY = p[1]; if (p[1] > maxY) maxY = p[1];
      if (p[2] < minZ) minZ = p[2]; if (p[2] > maxZ) maxZ = p[2];
    }
    var cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2;
    var FLOOR_Y = minY - FLOOR_DROP;
    var FW = (maxX - minX) + FLOOR_MARGIN, FD = (maxZ - minZ) + FLOOR_MARGIN;
    var WALL_TOP_Y = maxY + WALL_TOP;

    var objs = [], disp = [];
    /* noClear: TrackClear.sweep() would otherwise treat these big boxes as backdrop panels and slide/sink them.
       noBatch: keep them out of StaticBatch merging. */
    function add(o) { o.userData.arena = 1; o.userData.noClear = 1; o.userData.noBatch = 1; o.frustumCulled = false; objs.push(o); ctx.add(o); return o; }
    function keep(o) { disp.push(o); return o; }

    /* ---------- floor: matte dark-teal grid under the whole course ---------- */
    var cv = document.createElement('canvas'); cv.width = 256; cv.height = 256;
    var g = cv.getContext('2d');
    g.fillStyle = '#0a1d23'; g.fillRect(0, 0, 256, 256);
    g.strokeStyle = 'rgba(30,200,187,0.35)'; g.lineWidth = 3;
    g.strokeRect(0, 0, 256, 256);
    g.fillStyle = 'rgba(30,200,187,0.08)'; g.fillRect(0, 0, 128, 128); g.fillRect(128, 128, 128, 128);
    var gtex = keep(new T.CanvasTexture(cv));
    gtex.wrapS = gtex.wrapT = T.RepeatWrapping;
    gtex.repeat.set(FW / GRID_WORLD, FD / GRID_WORLD);
    try { gtex.colorSpace = T.SRGBColorSpace; } catch (e) {}
    var fgeo = keep(new T.PlaneGeometry(FW, FD));
    fgeo.rotateX(-Math.PI / 2);
    var fmat = keep(new T.MeshStandardMaterial({ map: gtex, color: 0xffffff, roughness: 1, metalness: 0, envMapIntensity: 0.3 }));
    var floor = new T.Mesh(fgeo, fmat);
    floor.position.set(cx, FLOOR_Y, cz);
    add(floor);

    /* ---------- walls: both sides, 9000 lateral, must stay >= 7000 from every path point ---------- */
    var CLEAR2 = WALL_CLEAR * WALL_CLEAR;
    function clearOK(x, y, z) {
      for (var k = 0; k < NP; k++) {
        var q = path[k].p, dx = q[0] - x, dy = q[1] - y, dz = q[2] - z;
        if (dx * dx + dy * dy + dz * dz < CLEAR2) return false;
      }
      return true;
    }
    var wPos = [], wCol = [], wNrm = [], sPos = [], sCol = [];
    var BOT = [0.02, 0.06, 0.07], TOPC = [0.08, 0.18, 0.21], GLOW = [0.2, 2.2, 2.1];
    for (var side = -1; side <= 1; side += 2) {
      var prev = null;
      for (i = 0; i < NP; i += WALL_STEP) {
        var s = path[i], rx = s.r[0], rz = s.r[2], L = Math.sqrt(rx * rx + rz * rz);
        if (L < 1e-6) { prev = null; continue; }
        var ux = rx / L * side, uz = rz / L * side;
        var wx = s.p[0] + ux * WALL_OFF, wy = s.p[1], wz = s.p[2] + uz * WALL_OFF;
        if (!clearOK(wx, wy, wz)) { prev = null; continue; }
        var cur = { x: wx, y: wy, z: wz, ix: s.p[0] + ux * (WALL_OFF - STRIP_W), iz: s.p[2] + uz * (WALL_OFF - STRIP_W), ox: s.p[0] + ux * (WALL_OFF + STRIP_W), oz: s.p[2] + uz * (WALL_OFF + STRIP_W) };
        /* the straight segment between two kept samples must also stay >= WALL_CLEAR from the track (checked at its midpoint) */
        if (prev && !clearOK((prev.x + cur.x) / 2, (prev.y + cur.y) / 2, (prev.z + cur.z) / 2)) { prev = null; }
        if (prev) {
          /* wall face: floor to top, normal points inward toward the track */
          var nx = -ux, nz = -uz;
          var A = [prev.x, FLOOR_Y, prev.z], B = [cur.x, FLOOR_Y, cur.z], C = [cur.x, WALL_TOP_Y, cur.z], D = [prev.x, WALL_TOP_Y, prev.z];
          var cA = BOT, cB = BOT, cC = TOPC, cD = TOPC;
          var tris = [[A, B, C, cA, cB, cC], [A, C, D, cA, cC, cD]];
          for (var t = 0; t < 2; t++) for (var v = 0; v < 3; v++) {
            var P = tris[t][v], Cc = tris[t][3 + v];
            wPos.push(P[0], P[1], P[2]); wCol.push(Cc[0], Cc[1], Cc[2]); wNrm.push(nx, 0, nz);
          }
          /* glowing limit line on the floor along the wall foot */
          var SA = [prev.ix, FLOOR_Y + STRIP_LIFT, prev.iz], SB = [cur.ix, FLOOR_Y + STRIP_LIFT, cur.iz];
          var SC = [cur.ox, FLOOR_Y + STRIP_LIFT, cur.oz], SD = [prev.ox, FLOOR_Y + STRIP_LIFT, prev.oz];
          var stris = [[SA, SB, SC], [SA, SC, SD]];
          for (t = 0; t < 2; t++) for (v = 0; v < 3; v++) {
            var SP = stris[t][v];
            sPos.push(SP[0], SP[1], SP[2]); sCol.push(GLOW[0], GLOW[1], GLOW[2]);
          }
        }
        prev = cur;
      }
    }
    if (wPos.length) {
      var wg = keep(new T.BufferGeometry());
      wg.setAttribute('position', new T.Float32BufferAttribute(wPos, 3));
      wg.setAttribute('normal', new T.Float32BufferAttribute(wNrm, 3));
      wg.setAttribute('color', new T.Float32BufferAttribute(wCol, 3));
      var wmat = keep(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0.15, envMapIntensity: 0.25, side: T.DoubleSide }));
      add(new T.Mesh(wg, wmat));
    }
    if (sPos.length) {
      var sg = keep(new T.BufferGeometry());
      sg.setAttribute('position', new T.Float32BufferAttribute(sPos, 3));
      sg.setAttribute('color', new T.Float32BufferAttribute(sCol, 3));
      var smat = keep(new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }));
      add(new T.Mesh(sg, smat));
    }

    /* ---------- horizon ridges: one closed ring beyond every path point + 20000 ---------- */
    var maxD = 0;
    for (i = 0; i < NP; i++) {
      var dx = path[i].p[0] - cx, dz = path[i].p[2] - cz, d = Math.sqrt(dx * dx + dz * dz);
      if (d > maxD) maxD = d;
    }
    var R = maxD + RIDGE_CLEAR;
    var seed = 4242, rnd = function () { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    var phA = rnd() * 6.28, phB = rnd() * 6.28, phC = rnd() * 6.28;
    var crest = [], k, a;
    for (k = 0; k <= RIDGE_SEG; k++) {
      a = (k % RIDGE_SEG) / RIDGE_SEG * Math.PI * 2;
      var n = 0.5 + 0.3 * Math.sin(a * 3 + phA) + 0.2 * Math.sin(a * 7 + phB) + 0.1 * Math.sin(a * 13 + phC);
      n = Math.max(0, Math.min(1, n + (rnd() - 0.5) * 0.25));
      crest.push({ a: a, y: maxY + RIDGE_MIN + n * RIDGE_VAR });
    }
    var rPos = [], rCol = [], rNrm = [];
    var low = [0.02, 0.07, 0.08], high = [0.05, 0.16, 0.18];
    for (k = 0; k < RIDGE_SEG; k++) {
      var c0 = crest[k], c1 = crest[k + 1];
      var x0 = cx + Math.cos(c0.a) * R, z0 = cz + Math.sin(c0.a) * R, x1 = cx + Math.cos(c1.a) * R, z1 = cz + Math.sin(c1.a) * R;
      var mid = (c0.a + c1.a) / 2, nx2 = -Math.cos(mid), nz2 = -Math.sin(mid), ny2 = 0.35;
      var nl = Math.sqrt(nx2 * nx2 + ny2 * ny2 + nz2 * nz2); nx2 /= nl; ny2 /= nl; nz2 /= nl;
      var rv = [
        [x0, FLOOR_Y, z0, low], [x1, FLOOR_Y, z1, low], [x1, c1.y, z1, high],
        [x0, FLOOR_Y, z0, low], [x1, c1.y, z1, high], [x0, c0.y, z0, high]
      ];
      for (var q = 0; q < 6; q++) {
        rPos.push(rv[q][0], rv[q][1], rv[q][2]); rNrm.push(nx2, ny2, nz2);
        rCol.push(rv[q][3][0], rv[q][3][1], rv[q][3][2]);
      }
    }
    var rg = keep(new T.BufferGeometry());
    rg.setAttribute('position', new T.Float32BufferAttribute(rPos, 3));
    rg.setAttribute('normal', new T.Float32BufferAttribute(rNrm, 3));
    rg.setAttribute('color', new T.Float32BufferAttribute(rCol, 3));
    var rmat = keep(new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, envMapIntensity: 0.2, side: T.DoubleSide }));
    add(new T.Mesh(rg, rmat));

    return function () {
      objs.forEach(function (o) { try { if (o.parent) o.parent.remove(o); } catch (e) {} });
      disp.forEach(function (o) { try { o.dispose(); } catch (e) {} });
      objs.length = 0; disp.length = 0;
    };
  }

  /* ---------- wrap the valorant apply ---------- */
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === BASE_ID) base = list[i];
  if (!base || base.__arenaWrapped) return;
  base.__arenaWrapped = true;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('valorant arena', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };
})();
