/* CSGO L2 - floating port and construction yards for the 'csgo' theme.
   Wraps the 'csgo' ThemePack entry (base apply runs first). Adds up to 14 concrete slab platforms on the RIGHT
   side of the course, 8500-11000 units sideways, each carrying one of four recipes in rotation:
   A container port with a gantry crane, B tower crane over a half-built concrete frame, C comms bunker with a
   lattice mast and dishes, D pylon line with a fuel depot. Every yard sits BELOW course level: nothing rises above
   the cap (lowest course point within reach minus 700), and the whole yard is uniformly scaled down, floored at
   the arena floor plane (lowest path y minus 2500), when it would not fit.
   Two passes: all pieces go into five buckets (box, cyl, dish, taper, lamp), then one InstancedMesh per non-empty
   bucket, so 5 draw calls. Four shared unit geometries, two materials, per-instance colour, no shadows, no
   per-frame work. Procedural only, seeded PRNG (seed 6202), no textures, no external assets.
   Classic script, Three.js r160 global THREE. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'csgo') base = list[i];
  if (!base) return;
  if (base.__csgoL2) return;
  base.__csgoL2 = true;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('csgo l2', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var PI = Math.PI, TAU = PI * 2, SEED = 6202;
  var LATS = [8500, 9000, 9500, 10000, 10500];
  var D_MIN = 8500, D_MAX = 11000, YARD_GAP = 4200, REACH_PAD = 4000, CAP_GAP = 700, SAFE = 2500;
  var YARD_R = 1700, SLAB_H = 120, TAPER_R = 1600, TAPER_H = 800, RIM_R = 1500;
  var HTOT = [1500, 2400, 2300, 1500];
  var CONTAINER = [0xb23a2a, 0x2f5d8c, 0xd08a2c, 0x3f6b4a, 0xcfc8c0];
  var YELLOW = 0xd08a2c, STEEL_A = 0x8c9096, STEEL_B = 0x6a6e74, CONC_A = 0xb8b0a2, CONC_B = 0x9a9488;
  var CONC_D = 0x7a736a, UNDER = 0x6a645c, OFFWHITE = 0xe6e2d6, DARK = 0x24211f, RED = 0xc4392a;
  var SLAB_C = 0x9a9488, HUT = 0xc9ac7c, TANK_B = 0x8e9ba6;
  /* lamp bucket uses MeshBasic 0xffc070; instance colour multiplies it. White gives amber, 0xc44c60 gives signal red */
  var LAMP_AMBER = 0xffffff, LAMP_RED = 0xc44c60;

  /* same LCG as theme_woodland_l1.js */
  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  function build(ctx) {
    var T = ctx.THREE || window.THREE, P = ctx.path;
    if (!T || !P || P.length < 8 || typeof ctx.add !== 'function') return null;
    var N = P.length, j, k, m, q, rnd = prng(SEED), globalMinY = Infinity;
    for (j = 0; j < N; j++) if (P[j].p[1] < globalMinY) globalMinY = P[j].p[1];
    var floorY = globalMinY - 2500;

    /* nearest course point (horizontal distance) */
    function nearest(x, z) {
      var best = Infinity, bi = 0, qq, dx, dz, d;
      for (qq = 0; qq < N; qq++) { dx = x - P[qq].p[0]; dz = z - P[qq].p[2]; d = Math.sqrt(dx * dx + dz * dz); if (d < best) { best = d; bi = qq; } }
      return { d: best, i: bi };
    }
    /* lowest course y among points within reach (horizontal) */
    function lowY(x, z, reach) {
      var low = Infinity, qq, dx, dz;
      for (qq = 0; qq < N; qq++) { dx = x - P[qq].p[0]; dz = z - P[qq].p[2]; if (Math.sqrt(dx * dx + dz * dz) <= reach && P[qq].p[1] < low) low = P[qq].p[1]; }
      return low;
    }

    /* scratch objects, created once */
    var vP = new T.Vector3(), vS = new T.Vector3(), vY = new T.Vector3(0, 1, 0);
    var qA = new T.Quaternion(), qY = new T.Quaternion(), eA = new T.Euler();
    var mL = new T.Matrix4(), mY = new T.Matrix4(), mW = new T.Matrix4(), col = new T.Color();

    var buckets = { box: [], cyl: [], dish: [], taper: [], lamp: [] };

    /* ---- PLACEMENT: n yards on the right, each with its cap and scale decided ---- */
    var n = Math.max(5, Math.min(14, Math.round(N / 40)));
    var yards = [];
    for (k = 0; k < n; k++) {
      var idx0 = Math.max(2, Math.floor(k / n * N)), found = null, rt, li;
      for (rt = 0; rt <= 6 && !found; rt++) {
        var qp = P[Math.min(N - 1, idx0 + rt * 7)];
        var rl = Math.sqrt(qp.r[0] * qp.r[0] + qp.r[2] * qp.r[2]) || 1;
        var ux = qp.r[0] / rl, uz = qp.r[2] / rl;
        for (li = 0; li < LATS.length && !found; li++) {
          var cx = qp.p[0] + ux * LATS[li], cz = qp.p[2] + uz * LATS[li], nr = nearest(cx, cz);
          if (nr.d < D_MIN || nr.d > D_MAX) continue;
          var qq2 = P[nr.i];
          if ((cx - qq2.p[0]) * qq2.r[0] + (cz - qq2.p[2]) * qq2.r[2] <= 0) continue;
          var clear = true;
          for (m = 0; m < yards.length; m++) {
            var ddx = cx - yards[m].x, ddz = cz - yards[m].z;
            if (Math.sqrt(ddx * ddx + ddz * ddz) < YARD_GAP) { clear = false; break; }
          }
          if (clear) found = { x: cx, z: cz, D: nr.d };
        }
      }
      if (!found) continue;

      /* HEIGHT RULE */
      var cap = lowY(found.x, found.z, found.D + REACH_PAD) - CAP_GAP;
      var rec = k % 4, Htot = HTOT[rec], top = cap - Htot, S = 1;
      if (top < floorY) {
        if (cap - floorY < 400) continue;
        S = Math.min(1, (cap - floorY) / Htot);
        top = floorY;
      }
      found.cap = cap; found.top = top; found.S = S; found.rec = rec;
      found.yaw = rnd() * TAU;
      yards.push(found);
    }

    /* emit one piece into its bucket after the safety self-check */
    function emit(Y, bk, colour, ml, lx, lz, ly, ltop, rad) {
      var c = Math.cos(Y.yaw), s = Math.sin(Y.yaw);
      var wx = Y.x + Y.S * (lx * c + lz * s), wz = Y.z + Y.S * (-lx * s + lz * c);
      if (nearest(wx, wz).d - rad * Y.S < SAFE) return;
      if (Y.top + Y.S * ltop > Y.cap + 1e-6) return;
      buckets[bk].push({ m: mW.multiplyMatrices(Y.M, ml).clone(), c: colour });
    }
    function localMat(px, py, pz, rx, ry, rz, sx, sy, sz) {
      vP.set(px, py, pz); eA.set(rx, ry, rz, 'YXZ'); qA.setFromEuler(eA); vS.set(sx, sy, sz);
      return mL.compose(vP, qA, vS);
    }

    /* yard-local helpers: origin at the slab top centre, y up, sizes in unscaled units */
    function makeYard(f) {
      var Y = { x: f.x, z: f.z, yaw: f.yaw, S: f.S, top: f.top, cap: f.cap, M: null };
      qY.setFromAxisAngle(vY, Y.yaw);
      vP.set(Y.x, Y.top, Y.z); vS.set(Y.S, Y.S, Y.S);
      Y.M = new T.Matrix4().compose(vP, qY, vS);
      /* box: base bottom-centre at (x, y, z), yawed about its base */
      Y.box = function (x, y, z, sx, sy, sz, c, yaw, lamp) {
        emit(Y, lamp ? 'lamp' : 'box', c, localMat(x, y, z, 0, yaw || 0, 0, sx, sy, sz), x, z, y + sy / 2, y + sy,
          Math.sqrt(sx * sx + sy * sy + sz * sz) / 2);
      };
      /* upright cylinder: base centre at (x, y, z) */
      Y.cyl = function (x, y, z, r, h, c) {
        emit(Y, 'cyl', c, localMat(x, y, z, 0, 0, 0, r, h, r), x, z, y + h / 2, y + h, Math.sqrt(r * r + h * h / 4));
      };
      /* dish: wide end up, base point at (x, y, z), tilted about x */
      Y.dish = function (x, y, z, r, depth, tilt, c) {
        var ct = Math.cos(tilt), st = Math.sin(tilt);
        emit(Y, 'dish', c, localMat(x, y, z, tilt, 0, 0, r, depth, r), x, z + depth * st / 2, y + depth * ct / 2,
          y + depth * ct + r * st, r + depth);
      };
      /* underside taper hanging from y, spanning [y - h, y] */
      Y.taper = function (x, y, z, r, h, c) {
        emit(Y, 'taper', c, localMat(x, y, z, 0, 0, 0, r, h, r), x, z, y - h / 2, y, Math.sqrt(r * r + h * h / 4));
      };
      /* cylinder lying on its side along x, centred at (x, y, z) */
      Y.side = function (x, y, z, r, len, c) {
        emit(Y, 'cyl', c, localMat(x + len / 2, y, z, 0, 0, PI / 2, r, len, r), x, z, y, y + r,
          Math.sqrt(len * len / 4 + r * r));
      };
      return Y;
    }

    function slab(Y) {
      Y.cyl(0, -SLAB_H, 0, YARD_R, SLAB_H, SLAB_C);
      Y.taper(0, -SLAB_H, 0, TAPER_R, TAPER_H, UNDER);
    }
    function rim(Y) {
      for (var r = 0; r < 6; r++) {
        var a = r * PI / 3, x = Math.cos(a) * RIM_R, z = Math.sin(a) * RIM_R;
        Y.box(x, 0, z, 16, 300, 16, STEEL_A, 0, false);
        Y.box(x, 300, z, 40, 40, 40, LAMP_AMBER, 0, true);
      }
    }

    /* A. container port, 5 stacks, gantry crane */
    function recipeA(Y) {
      var s, l, levels, rot, cont;
      for (s = 0; s < 5; s++) {
        rot = (s % 2 === 0) ? PI / 2 : 0;
        levels = 2 + Math.floor(rnd() * 3);
        for (l = 0; l < levels; l++) {
          cont = CONTAINER[Math.floor(rnd() * CONTAINER.length)];
          Y.box((s - 2) * 600, l * 260, 0, 1200, 260, 240, cont, rot, false);
        }
      }
      [-900, 900].forEach(function (x) { [-420, 420].forEach(function (z) { Y.box(x, 0, z, 60, 1300, 60, YELLOW, 0, false); }); });
      Y.box(0, 1240, 0, 2200, 120, 160, YELLOW, 0, false);
      Y.box(0, 1160, 0, 200, 80, 200, STEEL_B, 0, false);
      Y.box(700, 1360, 0, 180, 120, 180, OFFWHITE, 0, false);
      [-1000, -600, -200, 200, 600, 1000].forEach(function (x) { Y.box(x, 1210, 0, 50, 30, 30, LAMP_AMBER, 0, true); });
    }

    /* B. tower crane over a four-floor concrete frame */
    function recipeB(Y) {
      [0, 300, 600, 900].forEach(function (y) { Y.box(0, y, 0, 1000, 40, 700, CONC_A, 0, false); });
      [-450, -150, 150, 450].forEach(function (x) { [-300, 0, 300].forEach(function (z) { Y.box(x, 0, z, 50, 900, 50, CONC_B, 0, false); }); });
      Y.box(-900, 0, 0, 90, 2200, 90, YELLOW, 0, false);
      Y.box(-50, 2200, 0, 1700, 60, 60, YELLOW, 0, false);
      Y.box(-1150, 2200, 0, 500, 60, 60, YELLOW, 0, false);
      Y.box(-1300, 2060, 0, 200, 160, 160, CONC_D, 0, false);
      Y.box(-900, 2200, 0, 60, 200, 60, YELLOW, 0, false);
      Y.box(-50, 1500, 0, 8, 700, 8, DARK, 0, false);
      Y.box(-900, 2360, 0, 40, 40, 40, LAMP_RED, 0, true);
    }

    /* C. comms station with lattice mast, dishes and fence */
    function recipeC(Y) {
      var i, a, p;
      Y.box(0, 0, 0, 700, 240, 500, CONC_A, 0, false);
      Y.box(0, 240, 0, 760, 40, 560, CONC_B, 0, false);
      Y.box(0, 120, 256, 400, 30, 12, DARK, 0, false);
      [-60, 60].forEach(function (dx) { [-60, 60].forEach(function (dz) { Y.box(300 + dx, 0, dz, 20, 2200, 20, STEEL_A, 0, false); }); });
      for (i = 0; i < 6; i++) Y.box(300, 300 + i * 280, 0, 140, 14, 140, i % 2 === 0 ? RED : OFFWHITE, 0, false);
      Y.box(300, 2200, 0, 40, 40, 40, LAMP_RED, 0, true);
      [[-200, -150], [-200, 150], [-40, 0]].forEach(function (pt) {
        Y.box(pt[0], 280, pt[1], 16, 300, 16, STEEL_A, 0, false);
        Y.dish(pt[0], 580, pt[1], 220, 90, PI / 3, OFFWHITE);
      });
      Y.dish(370, 1400, 0, 90, 40, PI / 3, OFFWHITE);
      Y.dish(370, 1700, 0, 90, 40, PI / 3, OFFWHITE);
      for (i = 0; i < 16; i++) { a = i * TAU / 16; p = [Math.cos(a) * 1300, Math.sin(a) * 1300]; Y.box(p[0], 0, p[1], 12, 140, 12, STEEL_B, 0, false); }
    }

    /* D. pylon line with fuel depot */
    function recipeD(Y) {
      [-1100, 0, 1100].forEach(function (x) {
        Y.box(x, 0, 0, 140, 800, 140, STEEL_A, 0, false);
        Y.box(x, 800, 0, 80, 600, 80, STEEL_A, 0, false);
        Y.box(x, 1050, 0, 700, 24, 24, STEEL_A, 0, false);
        Y.box(x, 1300, 0, 700, 24, 24, STEEL_A, 0, false);
        Y.box(x, 1400, 0, 16, 100, 16, STEEL_A, 0, false);
      });
      [-550, 550].forEach(function (x) {
        Y.box(x, 1040, 0, 1100, 6, 6, DARK, 0, false);
        Y.box(x, 1290, 0, 1100, 6, 6, DARK, 0, false);
      });
      [[-450, -320], [-450, 320], [450, -320], [450, 320]].forEach(function (pt, t) {
        Y.box(pt[0] - 200, 0, pt[1], 80, 110, 320, STEEL_B, 0, false);
        Y.box(pt[0] + 200, 0, pt[1], 80, 110, 320, STEEL_B, 0, false);
        Y.side(pt[0], 240, pt[1], 130, 600, t % 2 ? TANK_B : OFFWHITE);
      });
      Y.box(0, 0, 330, 260, 200, 260, HUT, 0, false);
    }

    /* ---- BUILD every accepted yard into the buckets ---- */
    var RECIPES = [recipeA, recipeB, recipeC, recipeD];
    for (k = 0; k < yards.length; k++) {
      var Y = makeYard(yards[k]);
      slab(Y);
      RECIPES[yards[k].rec](Y);
      rim(Y);
    }

    /* ---- PASS TWO: five instanced draw calls ---- */
    var group = new T.Group();
    var geos = [
      new T.BoxGeometry(1, 1, 1),
      new T.CylinderGeometry(1, 1, 1, 12),
      new T.CylinderGeometry(1, 0.15, 1, 12),
      new T.CylinderGeometry(1, 0.2, 1, 12)
    ];
    geos[0].translate(0, 0.5, 0);
    geos[1].translate(0, 0.5, 0);
    geos[2].translate(0, 0.5, 0);
    geos[3].translate(0, -0.5, 0);
    var MAT = new T.MeshLambertMaterial({ color: 0xffffff });
    var LAMP = new T.MeshBasicMaterial({ color: 0xffc070 });
    var order = [
      { key: 'box', geo: geos[0], mat: MAT },
      { key: 'cyl', geo: geos[1], mat: MAT },
      { key: 'dish', geo: geos[2], mat: MAT },
      { key: 'taper', geo: geos[3], mat: MAT },
      { key: 'lamp', geo: geos[0], mat: LAMP }
    ];
    var ims = [];
    order.forEach(function (o) {
      var arr = buckets[o.key], im, qi;
      if (!arr.length) return;
      im = new T.InstancedMesh(o.geo, o.mat, arr.length);
      for (qi = 0; qi < arr.length; qi++) {
        im.setMatrixAt(qi, arr[qi].m);
        im.setColorAt(qi, col.setHex(arr[qi].c));
      }
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.computeBoundingSphere();
      im.castShadow = false;
      im.receiveShadow = false;
      im.matrixAutoUpdate = false;
      group.add(im);
      ims.push(im);
    });
    ctx.add(group);

    return function () {
      try { if (group.parent) group.parent.remove(group); } catch (e) {}
      ims.forEach(function (im) { try { im.dispose(); } catch (e) {} });
      geos.forEach(function (g) { try { g.dispose(); } catch (e) {} });
      try { MAT.dispose(); } catch (e) {}
      try { LAMP.dispose(); } catch (e) {}
      for (var key in buckets) if (buckets.hasOwnProperty(key)) buckets[key].length = 0;
      yards.length = 0;
      ims.length = 0;
    };
  }
})();
