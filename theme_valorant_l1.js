/* SKYSURF - valorant detail layer 1: LEFT WALL DRESSING (side = -1, along minus the path right vector).
   Wraps the base 'valorant' theme (theme_valorant.js) and adds buttresses, light strips, a crimson band, pylon caps
   with beacons, light rails, wall panels with frame lights, and ledges with crates, all on the left wall only.
   Zone: lateral 7400..8700 from the course centre on side -1, vertical band from (local path y - 2200) to
   (local path y + 2200). Every slot is kept only if its horizontal distance to EVERY path point is >= 7000, so
   nothing enters the flight space. Rails and panels are checked the same way. Deterministic prng (seed 9311).
   Solid boxes, pylon caps, glow boxes and beacons go into four InstancedMeshes (4 draw calls), no shadows, no
   per-frame work, no textures. Geometry and materials are owned here and disposed on teardown. Nothing is tagged
   userData.noClear, so the TrackClear sweep can still hide anything that gets too close. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'valorant') base = list[i];
  if (!base || base.__valL1) return;
  base.__valL1 = true;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('valorant l1', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var SIDE = -1, LAT = 8250, SEED = 9311;
  var CLEAR_SLOT = 7000, CLEAR_PIECE = 5000, STEP = 7;
  var RAIL_LAT = 8010;   /* LAT - 240 */
  /* linear RGB palette, same as theme_valorant.js */
  var WH = [0.88, 0.94, 0.94], TL = [0.08, 0.50, 0.52], DK = [0.04, 0.10, 0.13], SL = [0.14, 0.22, 0.27], CR = [0.80, 0.07, 0.18];
  /* HDR glow colours, they bloom */
  var GT = [0.5, 3.2, 3.0], GC = [3.0, 0.35, 0.7], GT_HALF = [0.25, 1.6, 1.5];

  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  function build(ctx) {
    var T = ctx.THREE || window.THREE, PATH = ctx.path || [], PL = PATH.length;
    if (!T || PL < 20 || !ctx.add) return null;

    var rnd = prng(SEED), dummy = new T.Object3D(), tmpC = new T.Color(), i, j;
    var px = new Float64Array(PL), pz = new Float64Array(PL);
    for (i = 0; i < PL; i++) { px[i] = PATH[i].p[0]; pz[i] = PATH[i].p[2]; }

    /* minimum squared horizontal distance from (x,z) to every path point */
    function minD2(x, z) {
      var m = 1e30, dx, dz, d, q;
      for (q = 0; q < PL; q++) { dx = px[q] - x; dz = pz[q] - z; d = dx * dx + dz * dz; if (d < m) m = d; }
      return m;
    }
    function clearOK(x, z, dist) { return minD2(x, z) >= dist * dist; }
    /* point on the left wall at lateral offset lat from the frame, along the frame's right vector */
    function wallX(s, lat) { return s.p[0] + s.r[0] * SIDE * lat; }
    function wallZ(s, lat) { return s.p[2] + s.r[2] * SIDE * lat; }

    var solidL = [], glowL = [], cylL = [], octL = [];

    /* put one instance: list receives { m: matrix, c: colour }. look = [tx,ty,tz] orients +Z at a target */
    function put(out, x, y, z, sx, sy, sz, yaw, c, look) {
      dummy.position.set(x, y, z);
      if (look) dummy.lookAt(look[0], look[1], look[2]);
      else dummy.rotation.set(0, yaw, 0);
      dummy.scale.set(sx, sy, sz);
      dummy.updateMatrix();
      out.push({ m: new T.Matrix4().copy(dummy.matrix), c: c });
    }

    /* light rail between two consecutive slots, skipped unless every sample clears the course */
    function rail(A, B, off, col) {
      var ya = A.y + off, yb = B.y + off;
      var ax = wallX(A.s, RAIL_LAT), az = wallZ(A.s, RAIL_LAT);
      var bx = wallX(B.s, RAIL_LAT), bz = wallZ(B.s, RAIL_LAT);
      var q, t;
      for (q = 0; q <= 4; q++) {
        t = q / 4;
        if (!clearOK(ax + (bx - ax) * t, az + (bz - az) * t, CLEAR_PIECE)) return;
      }
      var dx = bx - ax, dy = yb - ya, dz = bz - az, L = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (L < 1) return;
      put(glowL, (ax + bx) / 2, (ya + yb) / 2, (az + bz) / 2, 26, 26, L, 0, col, [bx, yb, bz]);
    }

    var prev = null, k, s, x, y, z, yaw, cur;
    for (i = 8, k = 0; i <= PL - 6; i += STEP, k++) {
      s = PATH[i];
      x = wallX(s, LAT); z = wallZ(s, LAT); y = s.p[1];
      if (minD2(x, z) < CLEAR_SLOT * CLEAR_SLOT) { prev = null; continue; }
      yaw = Math.atan2(s.r[0], s.r[2]);
      cur = { k: k, s: s, y: y };

      /* 1. buttress */
      put(solidL, x, y - 300, z, 520, 3600, 420, yaw, (k % 5 === 0) ? WH : ((k % 2) ? DK : SL));
      /* 2. buttress light strip, on the face toward the track */
      put(glowL, wallX(s, LAT - 235), y - 300, wallZ(s, LAT - 235), 40, 3300, 40, yaw, (k % 4 === 0) ? GC : GT);
      /* 3. crimson band */
      put(solidL, x, y + 500, z, 560, 110, 460, yaw, CR);

      /* 4 and 5. pylon cap with beacon, every 3rd slot */
      if (k % 3 === 0) {
        put(cylL, x, y + 1750, z, 300, 500, 300, yaw, (k % 6 === 0) ? WH : TL);
        put(octL, x, y + 2000, z, 90, 200, 90, yaw, (k % 9 === 0) ? GC : GT);
      }

      /* 6. light rails to the previous slot, only when consecutive */
      if (prev && prev.k === k - 1) {
        rail(prev, cur, 900, GT);
        rail(prev, cur, -1500, GT_HALF);
      }

      /* 7 and 8. wall panel halfway along the track to the next slot, with a frame light under it */
      if (k % 2 === 0) {
        var pcx = wallX(s, 8650) + s.f[0] * 595, pcz = wallZ(s, 8650) + s.f[2] * 595;
        var pcy = y + (rnd() * 2 - 1) * 900;
        var roll = rnd(), pc = (roll < 1 / 6) ? CR : ((rnd() < 0.5) ? SL : DK);
        if (clearOK(pcx, pcz, CLEAR_PIECE)) {
          put(solidL, pcx, pcy, pcz, 900, 1300, 40, yaw, pc);
          put(glowL, wallX(s, 8620) + s.f[0] * 595, pcy - 650, wallZ(s, 8620) + s.f[2] * 595, 900, 24, 24, yaw, GT);
        }
      }

      /* 9. ledge with three crates, every 5th slot */
      if (k % 5 === 0) {
        var lx = wallX(s, LAT), lz = wallZ(s, LAT);
        if (clearOK(lx, lz, CLEAR_PIECE)) {
          put(solidL, lx, y - 1300, lz, 1100, 90, 700, yaw, WH);
          for (j = 0; j < 3; j++) {
            var sz = 180 + rnd() * 80, ox = (rnd() * 2 - 1) * 300, ol = (rnd() * 2 - 1) * 100;
            var cx = wallX(s, LAT + ol) + s.f[0] * ox, cz = wallZ(s, LAT + ol) + s.f[2] * ox;
            put(solidL, cx, y - 1255 + sz / 2, cz, sz, sz, sz, yaw, (j === 0) ? TL : ((j === 1) ? CR : SL));
          }
        }
      }

      prev = cur;
    }

    if (!solidL.length && !glowL.length && !cylL.length && !octL.length) return null;

    /* ---------- build the instanced meshes ---------- */
    var group = new T.Group();
    group.matrixAutoUpdate = false;
    var solidMat = new T.MeshLambertMaterial({ color: 0xffffff });
    var glowMat = new T.MeshBasicMaterial({ color: 0xffffff });
    var boxGeo = new T.BoxGeometry(1, 1, 1);
    var cylGeo = new T.CylinderGeometry(1, 1, 1, 6);
    var octGeo = new T.OctahedronGeometry(1, 0);
    var meshes = [];

    function fill(geo, mat, L) {
      if (!L.length) return;
      var im = new T.InstancedMesh(geo, mat, L.length), n;
      for (n = 0; n < L.length; n++) {
        im.setMatrixAt(n, L[n].m);
        tmpC.setRGB(L[n].c[0], L[n].c[1], L[n].c[2]);
        im.setColorAt(n, tmpC);
      }
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.computeBoundingSphere();
      im.castShadow = false;
      im.receiveShadow = false;
      im.matrixAutoUpdate = false;
      group.add(im);
      meshes.push(im);
    }
    fill(boxGeo, solidMat, solidL);
    fill(cylGeo, solidMat, cylL);
    fill(boxGeo, glowMat, glowL);
    fill(octGeo, glowMat, octL);

    ctx.add(group);

    return function teardown() {
      try { if (group.parent) group.parent.remove(group); } catch (e) {}
      for (var a = 0; a < meshes.length; a++) { try { meshes[a].dispose(); } catch (e) {} }
      try { boxGeo.dispose(); } catch (e) {}
      try { cylGeo.dispose(); } catch (e) {}
      try { octGeo.dispose(); } catch (e) {}
      try { solidMat.dispose(); } catch (e) {}
      try { glowMat.dispose(); } catch (e) {}
      meshes.length = 0;
    };
  }
})();
