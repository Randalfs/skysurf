/* CHRONO FRACTURE - detail layer 1: far skyline ring of floating clockwork citadels.
   Wraps the base 'chrono' theme (theme_chrono.js) and adds a hazy ring of floating brass and marble citadels
   12000-16500 units out from the course, all around it, so the horizon is no longer empty fog.
   Five recipes cycle per citadel: clock tower, twin spires, gear citadel, stepped observatory, fractured tower.
   Each citadel floats on a rock base. Placement scans every course point: a centre must be at least 12000 + 1400
   (footprint) from every course point and 3000 from every other citadel. Footprints stay inside 1400 horizontally,
   and tops are capped at the nearest course point's height + 2500.
   Fully static: one InstancedMesh per (geometry, material) bucket, at most 8 draw calls, no shadows, no textures,
   no per-frame allocations. Own PRNG (seed 7101). Teardown removes and disposes everything it created. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'chrono') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('chrono l1', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var PI = Math.PI, FOOT = 1400, FAR = 12000, SEP = 3000, MIN_H = 2500, MAX_CIT = 90;
  var LATS = [13500, 15000, 16500], CAP_R = 13500, WHEEL_MAX = 1150, WIDTH_VAR = 0.1;
  var COL = {
    BRASS: [0.95, 0.78, 0.42], BRASS2: [0.78, 0.58, 0.28], MARBLE: [0.9, 0.86, 0.76], DARK: [0.35, 0.27, 0.16],
    ROCK: [0.5, 0.42, 0.32], ROCK_DARK: [0.32, 0.26, 0.2], GLOW_AMBER: [2.0, 1.45, 0.65], GLOW_CYAN: [0.3, 1.5, 2.2]
  };

  function prng(seed) { var s = (seed >>> 0) || 1; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  /* nearest course point to (x, z) in the horizontal plane */
  function scan(path, x, z) {
    var best = Infinity, bi = 0, k, p, dx, dz, d;
    for (k = 0; k < path.length; k++) {
      p = path[k].p; dx = p[0] - x; dz = p[2] - z; d = Math.sqrt(dx * dx + dz * dz);
      if (d < best) { best = d; bi = k; }
    }
    return { d: best, i: bi };
  }

  function build(ctx) {
    var T = ctx.THREE || window.THREE;
    var path = ctx.path;
    if (!T || !path || path.length < 8 || typeof ctx.add !== 'function') return null;
    var root = new T.Group();
    ctx.add(root);

    var rnd = prng(7101), k, i, q, s, li, a, ends, minY = Infinity;
    for (k = 0; k < path.length; k++) if (path[k].p[1] < minY) minY = path[k].p[1];
    var floorY = minY - 2500;

    var geos = [], mats = [], meshes = [], buckets = [];
    var solidMat = new T.MeshLambertMaterial({ color: 0xffffff });
    var glowMat = new T.MeshBasicMaterial({ color: 0xffffff });
    var BOX = new T.BoxGeometry(1, 1, 1), CYL = new T.CylinderGeometry(1, 1, 1, 12), CONE = new T.ConeGeometry(1, 1, 8);
    var TORUS = new T.TorusGeometry(1, 0.04, 5, 32), SPH = new T.SphereGeometry(1, 12, 8);
    geos.push(BOX, CYL, CONE, TORUS, SPH);
    mats.push(solidMat, glowMat);

    /* ---------------------------------------------------------- placement */
    var accepted = [];
    function tryAdd(cx, cz) {
      if (accepted.length >= MAX_CIT) return false;
      var sc = scan(path, cx, cz), dx, dz, ny, baseY, H, yaw, wv;
      if (sc.d < FAR + FOOT) return false;
      for (q = 0; q < accepted.length; q++) {
        dx = accepted[q].cx - cx; dz = accepted[q].cz - cz;
        if (dx * dx + dz * dz < SEP * SEP) return false;
      }
      ny = path[sc.i].p[1];
      baseY = Math.max(floorY, ny - 5000 - rnd() * 1500);
      H = 5500 + rnd() * 3500;
      H = Math.min(H, ny + 2500 - baseY);
      if (H < MIN_H) return false;
      yaw = Math.atan2(path[sc.i].p[0] - cx, path[sc.i].p[2] - cz);
      wv = 1 + (rnd() * 2 - 1) * WIDTH_VAR;
      accepted.push({ cx: cx, cz: cz, baseY: baseY, H: H, yaw: yaw, wv: wv });
      return true;
    }

    /* side candidates: every 20th frame, both sides, nearest lateral distance that passes */
    for (i = 0; i < path.length && accepted.length < MAX_CIT; i += 20) {
      for (s = -1; s <= 1; s += 2) {
        for (li = 0; li < LATS.length; li++) {
          if (tryAdd(path[i].p[0] + path[i].r[0] * s * LATS[li], path[i].p[2] + path[i].r[2] * s * LATS[li])) break;
        }
      }
    }
    /* end caps: a fan behind the start (-f) and beyond the finish (+f) */
    var P0, sg, ca, sa, dxd, dzd, ex;
    for (ends = 0; ends < 2; ends++) {
      P0 = ends ? path[path.length - 1] : path[0];
      sg = ends ? 1 : -1;
      for (ex = -75; ex <= 75; ex += 15) {
        a = ex * PI / 180; ca = Math.cos(a); sa = Math.sin(a);
        dxd = sg * P0.f[0] * ca + P0.r[0] * sa;
        dzd = sg * P0.f[2] * ca + P0.r[2] * sa;
        tryAdd(P0.p[0] + dxd * CAP_R, P0.p[2] + dzd * CAP_R);
      }
    }

    /* self-check: re-run the distance test on every accepted centre before any mesh is made */
    var final = [];
    for (q = 0; q < accepted.length; q++) {
      if (scan(path, accepted[q].cx, accepted[q].cz).d >= FAR + FOOT) final.push(accepted[q]);
    }

    /* ---------------------------------------------------------- primitive kit */
    var cur = null, UP = new T.Vector3(0, 1, 0), eul = new T.Euler(), quat = new T.Quaternion();
    var vp = new T.Vector3(), vs = new T.Vector3(), lm = new T.Matrix4(), cm = new T.Matrix4();
    var cq = new T.Quaternion(), cp = new T.Vector3(), one = new T.Vector3(1, 1, 1);

    function bucketFor(geo, mat) {
      var b, n;
      for (n = 0; n < buckets.length; n++) if (buckets[n].geo === geo && buckets[n].mat === mat) return buckets[n];
      b = { geo: geo, mat: mat, items: [] };
      buckets.push(b);
      return b;
    }
    /* local (x, y, z) in citadel space, scaled by the citadel's width factor on x and z, then placed in the world */
    function put(geo, mat, x, y, z, sx, sy, sz, rx, rz, col) {
      var w = cur.wv;
      vp.set(x * w, y, z * w);
      vs.set(sx * w, sy, sz * w);
      eul.set(rx, 0, rz, 'YXZ');
      quat.setFromEuler(eul);
      lm.compose(vp, quat, vs);
      bucketFor(geo, mat).items.push({ m: new T.Matrix4().multiplyMatrices(cm, lm), c: col });
    }
    function solid(geo, x, y, z, sx, sy, sz, col, rx, rz) { put(geo, solidMat, x, y, z, sx, sy, sz, rx || 0, rz || 0, col); }
    function glow(geo, x, y, z, sx, sy, sz, col, rx, rz) { put(geo, glowMat, x, y, z, sx, sy, sz, rx || 0, rz || 0, col); }

    /* every citadel starts with the floating rock base; the underside cone is skipped on the arena floor */
    function baseOf(c) {
      solid(CYL, 0, -150, 0, 1100, 300, 1100, COL.ROCK);
      if (c.baseY > floorY) solid(CONE, 0, -1000, 0, 850, 1400, 850, COL.ROCK_DARK, PI, 0);
    }

    var RECIPES = [
      /* 1. clock tower with a glowing amber dial */
      function (H) {
        solid(BOX, 0, 0.3 * H, 0, 700, 0.6 * H, 700, COL.BRASS2);
        solid(BOX, 0, 0.615 * H, 0, 880, 0.03 * H, 880, COL.BRASS);
        solid(BOX, 0, 0.73 * H, 0, 800, 0.2 * H, 800, COL.MARBLE);
        solid(BOX, 0, 0.845 * H, 0, 920, 0.03 * H, 920, COL.BRASS);
        solid(CONE, 0, 0.93 * H, 0, 560, 0.14 * H, 560, COL.BRASS);
        glow(CYL, 0, 0.73 * H, 410, 330, 20, 330, COL.GLOW_AMBER, PI / 2, 0);
        solid(TORUS, 0, 0.73 * H, 415, 380, 380, 380, COL.BRASS);
      },
      /* 2. twin spires joined by a bridge, cyan slits on the +z faces */
      function (H) {
        solid(BOX, -480, 0.5 * H, 0, 420, H, 420, COL.BRASS2);
        solid(BOX, 480, 0.4 * H, 0, 420, 0.8 * H, 420, COL.MARBLE);
        solid(CONE, -480, 1.05 * H, 0, 300, 0.1 * H, 300, COL.BRASS);
        solid(CONE, 480, 0.85 * H, 0, 300, 0.08 * H, 300, COL.BRASS);
        solid(BOX, 0, 0.5 * H, 0, 960, 0.03 * H, 200, COL.BRASS);
        glow(BOX, -480, 0.6 * H, 220, 60, 0.25 * H, 20, COL.GLOW_CYAN);
        glow(BOX, 480, 0.48 * H, 220, 60, 0.25 * H, 20, COL.GLOW_CYAN);
      },
      /* 3. gear citadel: a marble drum with a giant brass wheel; the wheel is scaled down so it stays in the footprint */
      function (H) {
        var kW = Math.min(1, WHEEL_MAX / (0.28 * H)), Rw = 0.28 * H * kW, ang, j;
        solid(CYL, 0, 0.175 * H, 0, 900, 0.35 * H, 900, COL.MARBLE);
        solid(BOX, 0, 0.365 * H, 0, 1300, 0.03 * H, 1300, COL.BRASS);
        solid(TORUS, 0, 0.65 * H, 0, Rw, Rw, Rw, COL.BRASS);
        for (j = 0; j < 4; j++) {
          ang = j * PI / 4;
          solid(BOX, 0, 0.65 * H, 0, 2 * Rw, 0.03 * H, 0.03 * H, COL.BRASS2, 0, ang);
        }
        solid(CYL, 0, 0.65 * H, 0, 0.05 * H * kW, 0.06 * H * kW, 0.05 * H * kW, COL.DARK, PI / 2, 0);
        glow(TORUS, 0, 0.65 * H, 0, 0.2 * H * kW, 0.2 * H * kW, 0.2 * H * kW, COL.GLOW_CYAN);
      },
      /* 4. stepped observatory: four tiers, a brass dome, a thin spire and an amber band */
      function (H) {
        var R = [1200, 950, 700, 450], C = [COL.MARBLE, COL.BRASS2, COL.MARBLE, COL.BRASS2], t;
        for (t = 0; t < 4; t++) solid(CYL, 0, (t + 0.5) * 0.2 * H, 0, R[t], 0.2 * H, R[t], C[t]);
        solid(SPH, 0, 0.8 * H, 0, 450, 450, 450, COL.BRASS);
        solid(CYL, 0, 0.9 * H, 0, 40, 0.2 * H, 40, COL.DARK);
        glow(CYL, 0, 0.5 * H, 0, 705, 20, 705, COL.GLOW_AMBER);
      },
      /* 5. fractured tower: a brass shaft with three frozen fragments and a cyan gap */
      function (H) {
        var fy = [0.64, 0.78, 0.92], fc = [COL.MARBLE, COL.BRASS, COL.MARBLE], j, dx, dz, rx, rz, lx = 0, lz = 0;
        solid(BOX, 0, 0.275 * H, 0, 650, 0.55 * H, 650, COL.BRASS2);
        glow(BOX, 0, 0.57 * H, 0, 300, 0.04 * H, 300, COL.GLOW_CYAN);
        for (j = 0; j < 3; j++) {
          dx = (rnd() * 2 - 1) * 250; dz = (rnd() * 2 - 1) * 250;
          rx = (rnd() * 2 - 1) * 0.35; rz = (rnd() * 2 - 1) * 0.35;
          solid(BOX, dx, fy[j] * H, dz, 600, 0.1 * H, 600, fc[j], rx, rz);
          lx = dx; lz = dz;
        }
        solid(CONE, lx, 1.01 * H, lz, 380, 0.08 * H, 380, COL.BRASS);
      }
    ];

    /* ---------------------------------------------------------- meshes */
    for (q = 0; q < final.length; q++) {
      cur = final[q];
      cp.set(cur.cx, cur.baseY, cur.cz);
      cq.setFromAxisAngle(UP, cur.yaw);
      cm.compose(cp, cq, one);
      baseOf(cur);
      RECIPES[q % RECIPES.length](cur.H);
    }

    var b, n, im, col = new T.Color(), c;
    for (q = 0; q < buckets.length; q++) {
      b = buckets[q];
      if (!b.items.length) continue;
      im = new T.InstancedMesh(b.geo, b.mat, b.items.length);
      for (n = 0; n < b.items.length; n++) {
        im.setMatrixAt(n, b.items[n].m);
        c = b.items[n].c;
        col.setRGB(c[0], c[1], c[2]);
        im.setColorAt(n, col);
      }
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.computeBoundingSphere();
      im.castShadow = false;
      im.receiveShadow = false;
      im.matrixAutoUpdate = false;
      im.updateMatrix();
      root.add(im);
      meshes.push(im);
    }

    return function () {
      try { if (root.parent) root.parent.remove(root); } catch (e) {}
      var m;
      for (m = 0; m < meshes.length; m++) { try { meshes[m].dispose(); } catch (e) {} }
      for (m = 0; m < geos.length; m++) { try { geos[m].dispose(); } catch (e) {} }
      for (m = 0; m < mats.length; m++) { try { mats[m].dispose(); } catch (e) {} }
    };
  }
})();
