/* SKYSURF - valorant detail layer 3: UNDERCROFT HEX-COLUMN FIELDS.
   Wraps the base 'valorant' theme (theme_valorant.js) and fills the space BELOW and BESIDE the track with clusters of
   hexagonal tech columns rising out of the depths: pale tops, glowing rims, a beacon on each centre column, catwalks
   between neighbouring columns and, every fourth cluster, a wide landing pad far below.
   Zone: horizontal distance 4300 and beyond from every course point, on both sides of the course. Every cluster centre
   sits at least 5200 from every course point, and the footprint radius is 900, so every column axis clears the course
   by 4300 or more (rule: 2500 + footprint). Every top is capped 1000 under the lowest course point within 6700
   horizontal (the 5800 reach plus the cluster footprint), so nothing can enter the flight space or sit between the
   camera and the track. Deterministic prng (seed 3371).
   Five InstancedMeshes (five draw calls): solid hex (columns, roots, caps, pads), glow rims (column and pad rims),
   solid walkway boxes, glow walkway strips and glow beacons. The cluster count is capped at 75 so the total stays near
   90k triangles on long courses (the placement stride only grows past 9 when the course has more than 75 slots).
   No shadows, no per-frame work, no textures, no external assets. Geometry and materials are owned here and disposed
   on teardown. Nothing is tagged userData.noClear, so the TrackClear sweep can still hide anything too close. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'valorant') base = list[i];
  if (!base || base.__valL3) return;
  base.__valL3 = true;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('valorant l3', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var CLUSTER_R = 900, CLEAR = 4300, REACH_CAP = 6700, GAP = 1000, SEED = 3371;
  var STEP = 9, MAX_CLUSTERS = 75;
  var LATS = [5200, 5800, 6400];
  var COL_H = 2200, CAP_H = 60, RIM_H = 26, PAD_R = 700, PAD_H = 90, PAD_DROP = 1500, PAD_RIM_R = 715, PAD_RIM_H = 20;
  var PI = Math.PI;
  /* linear RGB palette, same as theme_valorant.js */
  var WH = [0.88, 0.94, 0.94], TL = [0.08, 0.50, 0.52], DK = [0.04, 0.10, 0.13], SL = [0.14, 0.22, 0.27], CR = [0.80, 0.07, 0.18];
  /* HDR glow colours, they bloom */
  var GT = [0.5, 3.2, 3.0], GC = [3.0, 0.35, 0.7], GT_F = [0.2, 1.3, 1.2];

  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  function build(ctx) {
    var T = ctx.THREE || window.THREE, PATH = ctx.path || [], PL = PATH.length;
    if (!T || PL < 20 || !ctx.add) return null;

    var rnd = prng(SEED), i, k;
    var PX = new Float64Array(PL), PY = new Float64Array(PL), PZ = new Float64Array(PL);
    for (i = 0; i < PL; i++) { PX[i] = PATH[i].p[0]; PY[i] = PATH[i].p[1]; PZ[i] = PATH[i].p[2]; }
    var stride = Math.max(STEP, Math.ceil((PL - 18) / MAX_CLUSTERS));

    var group = new T.Group();
    group.matrixAutoUpdate = false;
    var hexG = new T.CylinderGeometry(1, 1, 1, 6); hexG.translate(0, -0.5, 0);
    var rimG = new T.CylinderGeometry(1, 1, 1, 6, 1, true); rimG.translate(0, -0.5, 0);
    var boxG = new T.BoxGeometry(1, 1, 1);
    var octG = new T.OctahedronGeometry(1, 0);
    var solidMat = new T.MeshLambertMaterial({ color: 0xffffff, flatShading: true });
    var glowMat = new T.MeshBasicMaterial({ color: 0xffffff });
    var ims = [];

    var solid = bucket(), rims = bucket(), boxes = bucket(), strips = bucket(), beacons = bucket();
    var eu = new T.Euler(), qu = new T.Quaternion(), ps = new T.Vector3(), sc = new T.Vector3();
    var mtx = new T.Matrix4(), tmpC = new T.Color();

    function bucket() { return { mats: [], cols: [] }; }

    /* nearest course point distance (horizontal) and lowest course height within reach */
    function scan(x, z, reach) {
      var best = 1e18, minY = 1e18, lim = reach * reach, q;
      for (q = 0; q < PL; q++) {
        var dx = x - PX[q], dz = z - PZ[q], d = dx * dx + dz * dz;
        if (d < best) best = d;
        if (d < lim && PY[q] < minY) minY = PY[q];
      }
      return { d: Math.sqrt(best), minY: minY };
    }

    /* one instance: (x,y,z) is the top-centre of the hex (the hex hangs down from y), yaw about the vertical axis */
    function emit(b, x, y, z, sx, sy, sz, yaw, c) {
      eu.set(0, yaw, 0, 'YXZ'); qu.setFromEuler(eu);
      ps.set(x, y, z); sc.set(sx, sy, sz);
      mtx.compose(ps, qu, sc);
      b.mats.push(mtx.clone()); b.cols.push(c);
    }

    function buildCluster(spot, kk) {
      var capY = spot.capY, cx = spot.x, cz = spot.z, n = 7 + Math.floor(rnd() * 5), cols = [], c, a, b, j;
      for (c = 0; c < n; c++) {
        var rad = 160 + rnd() * 260, x = cx, z = cz, drop = 0, ang, off, maxOff;
        if (c > 0) {
          maxOff = Math.min(740, CLUSTER_R - rad);
          off = (0.35 + 0.65 * rnd()) * maxOff;
          ang = (c - 1) / (n - 1) * 2 * PI + (rnd() - 0.5) * 0.5;
          x = cx + Math.cos(ang) * off; z = cz + Math.sin(ang) * off;
          drop = rnd() * 900;
        }
        var tip = capY - drop, top = tip - CAP_H, yaw = Math.floor(rnd() * 12) * PI / 6;
        cols.push({ x: x, z: z, rad: rad, tip: tip });
        /* body (solid hex) on the cap base, root (solid hex) below it, cap on top */
        emit(solid, x, top, z, rad, COL_H, rad, yaw, rnd() < 0.5 ? SL : DK);
        emit(solid, x, top - COL_H, z, rad * 0.8, COL_H, rad * 0.8, yaw, DK);
        var rc = rnd();
        emit(solid, x, tip, z, rad * 1.06, CAP_H, rad * 1.06, yaw, rc < 0.1 ? CR : (rc < 0.55 ? WH : TL));
        /* glow rims: one under the cap lip, a fainter one far below on half the columns */
        emit(rims, x, top - 40, z, rad * 1.09, RIM_H, rad * 1.09, yaw, rnd() < 1 / 7 ? GC : GT);
        if (rnd() < 0.5) emit(rims, x, top - 1100, z, rad * 1.2, RIM_H, rad * 1.2, yaw, GT_F);
        if (c === 0) emit(beacons, x, tip - 110, z, 50, 110, 50, 0, rnd() < 0.5 ? GC : GT);
      }

      /* two catwalks from the centre column to random neighbours, edge to edge, with a glow strip underneath */
      a = cols[0];
      for (j = 0; j < 2 && n > 1; j++) {
        b = cols[1 + Math.floor(rnd() * (n - 1))];
        var dx = b.x - a.x, dz = b.z - a.z, dist = Math.sqrt(dx * dx + dz * dz);
        if (dist < 300) continue;
        var ux = dx / dist, uz = dz / dist, len = dist - 0.9 * (a.rad + b.rad);
        if (len < 200) continue;
        var mx = (a.x + ux * 0.9 * a.rad + b.x - ux * 0.9 * b.rad) / 2, mz = (a.z + uz * 0.9 * a.rad + b.z - uz * 0.9 * b.rad) / 2;
        var wy = Math.min(a.tip, b.tip) - 100;
        emit(boxes, mx, wy, mz, 60, 30, len, Math.atan2(ux, uz), WH);
        emit(strips, mx, wy - 21, mz, 20, 12, len, Math.atan2(ux, uz), GT);
      }

      /* every fourth cluster: a wide landing pad far below the capped tops */
      if (kk % 4 === 0) {
        emit(solid, cx, capY - PAD_DROP, cz, PAD_R, PAD_H, PAD_R, 0, SL);
        emit(rims, cx, capY - PAD_DROP, cz, PAD_RIM_R, PAD_RIM_H, PAD_RIM_R, 0, GT);
      }
    }

    /* cluster placement: walk the course, try the side of this slot first, then the other side, lateral 5200/5800/6400 */
    for (i = 10, k = 0; i <= PL - 8; i += stride, k++) {
      var s = PATH[i], side = (k % 2) ? 1 : -1, spot = null, sd, li;
      var rx = s.r[0], rz = s.r[2], rl = Math.sqrt(rx * rx + rz * rz) || 1;
      rx /= rl; rz /= rl;
      for (sd = 0; sd < 2 && !spot; sd++) {
        var sgn = sd === 0 ? side : -side;
        for (li = 0; li < LATS.length && !spot; li++) {
          var cx = s.p[0] + rx * sgn * LATS[li], cz = s.p[2] + rz * sgn * LATS[li];
          var sn = scan(cx, cz, REACH_CAP);
          if (sn.d >= CLEAR + CLUSTER_R && sn.minY < 1e17) spot = { x: cx, z: cz, capY: sn.minY - GAP };
        }
      }
      if (spot) buildCluster(spot, k);
    }

    function finish(b, geo, mat) {
      if (!b.mats.length) return;
      var im = new T.InstancedMesh(geo, mat, b.mats.length), n, c;
      for (n = 0; n < b.mats.length; n++) {
        im.setMatrixAt(n, b.mats[n]);
        c = b.cols[n]; tmpC.setRGB(c[0], c[1], c[2]);
        im.setColorAt(n, tmpC);
      }
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.computeBoundingSphere();
      im.castShadow = false; im.receiveShadow = false;
      im.matrixAutoUpdate = false;
      group.add(im); ims.push(im);
    }
    finish(solid, hexG, solidMat);
    finish(rims, rimG, glowMat);
    finish(boxes, boxG, solidMat);
    finish(strips, boxG, glowMat);
    finish(beacons, octG, glowMat);

    ctx.add(group);

    return function () {
      try { if (group.parent) group.parent.remove(group); } catch (e) {}
      for (var q = 0; q < ims.length; q++) { try { ims[q].dispose(); } catch (e) {} }
      try { hexG.dispose(); rimG.dispose(); boxG.dispose(); octG.dispose(); } catch (e) {}
      try { solidMat.dispose(); glowMat.dispose(); } catch (e) {}
      ims.length = 0;
    };
  }
})();
