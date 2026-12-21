/* CHRONO FRACTURE - detail layer 3: 'The Observatory'.
   Wraps the base 'chrono' theme (theme_chrono.js) and adds floating islands with time-measuring monuments
   (giant hourglass, pendulum gantry, orrery, sundial court, dome observatory, frozen time bubble) on the RIGHT side
   of the course only, 4500-8500 units sideways and well below it, so players look down on them.
   Each island clears every course point by 2500 units plus its own footprint, and its top sits 700 units under the
   lowest course point within reach, so nothing enters the flight space. Static parts are instanced per (geometry,
   material) bucket; the swinging pendulum and the orbiting planets are two small dynamic InstancedMeshes driven by one
   addAnimated callback with shared scratch objects. About 14 draw calls in total. No shadows, no textures, no asset
   loads. Geometry and materials are disposed on teardown. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'chrono') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('chrono l3', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var PI = Math.PI, TAU = PI * 2, SEED = 7303;
  var RAW = 1500, RAW_H = [1700, 1800, 1500, 1000, 1500, 1750], REACH = 6000, TRACK_CLEAR = 2500, MARGIN = 120;
  var LAT0 = 4500, LAT1 = 8500, LAT_STEP = 800, SPACING = 3600, MAX_D = 9500;
  var CEIL_GAP = 700, UNDER = 1100, FLOOR_CLR = 100, S_MIN = 0.35;
  var BRASS = [0.95, 0.78, 0.42], BRASS2 = [0.78, 0.58, 0.28], MARBLE = [0.9, 0.86, 0.76], DARK = [0.35, 0.27, 0.16];
  var ROCK = [0.5, 0.42, 0.32], ROCK_DARK = [0.32, 0.26, 0.2], GLOW_AMBER = [2.0, 1.45, 0.65], GLOW_CYAN = [0.3, 1.5, 2.2];
  var WHITE = [1, 1, 1];
  var ORB_TILT = [0.2, -0.35, 0.3], ORB_R = [600, 900, 1250], ORB_RAD = [90, 140, 110], ORB_RATE = [0.25, 0.14, 0.08];
  var ORB_COL = [MARBLE, BRASS2, DARK], ORB_RING_COL = [BRASS, BRASS2, BRASS];

  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  function build(ctx) {
    var T = ctx.THREE || window.THREE;
    if (!T || !ctx.path || ctx.path.length < 8 || typeof ctx.add !== 'function') return null;
    var PATH = ctx.path, PL = PATH.length, COUNT = Math.max(8, Math.min(20, Math.round(PL / 36)));
    var rnd = prng(SEED), dead = false, root = new T.Group();
    ctx.add(root);

    /* unit primitives and shared materials, all created here and disposed on teardown */
    var GEO = {
      BOX: new T.BoxGeometry(1, 1, 1), CYL: new T.CylinderGeometry(1, 1, 1, 12), CONE: new T.ConeGeometry(1, 1, 10),
      TORUS: new T.TorusGeometry(1, 0.04, 5, 32), SPH: new T.SphereGeometry(1, 14, 10)
    };
    var GEO_LIST = [GEO.BOX, GEO.CYL, GEO.CONE, GEO.TORUS, GEO.SPH];
    var MAT = {
      solid: new T.MeshLambertMaterial({ color: 0xffffff }),
      glow: new T.MeshBasicMaterial({ color: 0xffffff, fog: false }),
      glass: new T.MeshStandardMaterial({ color: 0xbfeaf2, emissive: 0x1a7f98, emissiveIntensity: 0.9, roughness: 0.04, metalness: 0.2, transparent: true, opacity: 0.42, depthWrite: false })
    };
    var MAT_LIST = [MAT.solid, MAT.glow, MAT.glass];

    var _p = new T.Vector3(), _sc = new T.Vector3(), _v = new T.Vector3(), _q = new T.Quaternion(), _idq = new T.Quaternion();
    var _e = new T.Euler(), _m = new T.Matrix4(), _w = new T.Matrix4();
    var UPV = new T.Vector3(0, 1, 0), ONE = new T.Vector3(1, 1, 1), POS = new T.Vector3(), yawQ = new T.Quaternion();

    var buckets = [], meshes = [], dyn = [], dynRod = [], dynSph = [], rodMesh = null, sphMesh = null, cur = null;

    function teardown() {
      dead = true;
      try { if (root.parent) root.parent.remove(root); } catch (e) {}
      for (var m = 0; m < meshes.length; m++) { try { meshes[m].dispose(); } catch (e) {} }
      for (var g = 0; g < GEO_LIST.length; g++) { try { GEO_LIST[g].dispose(); } catch (e) {} }
      for (var n = 0; n < MAT_LIST.length; n++) { try { MAT_LIST[n].dispose(); } catch (e) {} }
      meshes.length = 0; buckets.length = 0; dyn.length = 0; dynRod.length = 0; dynSph.length = 0;
      rodMesh = null; sphMesh = null;
    }

    try {
      /* nearest course point to (x,z), plus the lowest course point within reach: used for clearance and the ceiling */
      function scan(x, z, reach) {
        var best = 1e18, bi = 0, minY = 1e18, q, lim = reach * reach;
        for (q = 0; q < PL; q++) {
          var dx = x - PATH[q].p[0], dz = z - PATH[q].p[2], d = dx * dx + dz * dz;
          if (d < best) { best = d; bi = q; }
          if (d < lim && PATH[q].p[1] < minY) minY = PATH[q].p[1];
        }
        return { d: Math.sqrt(best), i: bi, minY: minY };
      }
      function near(x, z, list) {
        for (var j = 0; j < list.length; j++) {
          var dx = x - list[j].x, dz = z - list[j].z;
          if (dx * dx + dz * dz < SPACING * SPACING) return true;
        }
        return false;
      }
      function bucket(geo, mat) {
        for (var b = 0; b < buckets.length; b++) if (buckets[b].geo === geo && buckets[b].mat === mat) return buckets[b];
        var nb = { geo: geo, mat: mat, items: [] }; buckets.push(nb); return nb;
      }
      /* one static part, given in landmark-local coordinates (origin = deck centre, scaled by the landmark's S) */
      function put(geo, mat, x, y, z, sx, sy, sz, rx, ry, rz, col) {
        var S = cur.S;
        _e.set(rx || 0, ry || 0, rz || 0, 'YXZ'); _q.setFromEuler(_e);
        _p.set(x * S, y * S, z * S); _sc.set(sx * S, sy * S, sz * S);
        _m.compose(_p, _q, _sc); _w.multiplyMatrices(cur.M, _m);
        bucket(geo, mat).items.push({ m: _w.clone(), c: col });
      }
      function pushDyn(list, col) { list.push({ m: new T.Matrix4(), c: col }); return list.length - 1; }
      function ringQ(th) { return new T.Quaternion().setFromEuler(new T.Euler(th, 0, 0, 'YXZ')); }

      function makeMesh(geo, mat, items, isDyn) {
        var im = new T.InstancedMesh(geo, mat, items.length), n, col = new T.Color();
        if (isDyn) { im.instanceMatrix.setUsage(T.DynamicDrawUsage); im.frustumCulled = false; }
        for (n = 0; n < items.length; n++) {
          im.setMatrixAt(n, items[n].m);
          col.setRGB(items[n].c[0], items[n].c[1], items[n].c[2]);
          im.setColorAt(n, col);
        }
        im.instanceMatrix.needsUpdate = true;
        if (im.instanceColor) im.instanceColor.needsUpdate = true;
        im.computeBoundingSphere();
        im.castShadow = false; im.receiveShadow = false;
        im.matrixAutoUpdate = false; im.updateMatrix();
        root.add(im); meshes.push(im);
        return im;
      }

      /* ---- island base, shared by every recipe ---- */
      function island() {
        put(GEO.CYL, MAT.solid, 0, -80, 0, 1500, 160, 1500, 0, 0, 0, ROCK);
        put(GEO.CYL, MAT.solid, 0, 10, 0, 1380, 30, 1380, 0, 0, 0, MARBLE);
        put(GEO.CONE, MAT.solid, 0, -630, 0, 1100, 950, 1100, PI, 0, 0, ROCK_DARK);
        put(GEO.TORUS, MAT.solid, 0, 20, 0, 1440, 1440, 1440, PI / 2, 0, 0, BRASS);
      }

      /* ---- recipe 0: giant hourglass ---- */
      function hourglass() {
        var sx, sz;
        put(GEO.CYL, MAT.solid, 0, 35, 0, 620, 70, 620, 0, 0, 0, BRASS);
        put(GEO.CONE, MAT.glass, 0, 430, 0, 520, 720, 520, 0, 0, 0, WHITE);
        put(GEO.CONE, MAT.glass, 0, 1150, 0, 520, 720, 520, PI, 0, 0, WHITE);
        put(GEO.CYL, MAT.solid, 0, 1545, 0, 620, 70, 620, 0, 0, 0, BRASS);
        for (sx = -1; sx <= 1; sx += 2) for (sz = -1; sz <= 1; sz += 2) {
          put(GEO.CYL, MAT.solid, sx * 480, 790, sz * 480, 35, 1480, 35, 0, 0, 0, BRASS2);
        }
        put(GEO.CYL, MAT.glow, 0, 790, 0, 22, 700, 22, 0, 0, 0, GLOW_AMBER);
        put(GEO.CONE, MAT.glow, 0, 170, 0, 260, 200, 260, 0, 0, 0, GLOW_AMBER);
        put(GEO.SPH, MAT.solid, 0, 1650, 0, 90, 90, 90, 0, 0, 0, BRASS);
      }

      /* ---- recipe 1: pendulum gantry (dynamic pendulum) ---- */
      function gantry() {
        var ph = 0.28, s = Math.sin(ph), c = Math.cos(ph), fz, sg;
        for (fz = -350; fz <= 350; fz += 700) for (sg = -1; sg <= 1; sg += 2) {
          put(GEO.BOX, MAT.solid, sg * 875 * s, 1680 - 875 * c, fz, 90, 1750, 90, 0, 0, sg * ph, DARK);
        }
        put(GEO.BOX, MAT.solid, 0, 1680, 0, 120, 120, 800, 0, 0, 0, BRASS);
        put(GEO.TORUS, MAT.glow, 0, 30, 0, 420, 420, 420, PI / 2, 0, 0, GLOW_CYAN);
        dyn.push({ kind: 0, lm: cur, ph: rnd() * TAU, rodI: pushDyn(dynRod, BRASS2), sphI: pushDyn(dynSph, BRASS) });
      }

      /* ---- recipe 2: orrery (three tilted rings, dynamic planets) ---- */
      function orrery() {
        var k;
        put(GEO.CYL, MAT.solid, 0, 300, 0, 160, 600, 160, 0, 0, 0, DARK);
        put(GEO.SPH, MAT.glow, 0, 800, 0, 220, 220, 220, 0, 0, 0, GLOW_AMBER);
        for (k = 0; k < 3; k++) {
          put(GEO.TORUS, MAT.solid, 0, 800, 0, ORB_R[k], ORB_R[k], ORB_R[k], PI / 2 + ORB_TILT[k], 0, 0, ORB_RING_COL[k]);
          dyn.push({ kind: 1, lm: cur, cy: 800, R: ORB_R[k], rad: ORB_RAD[k], a0: rnd() * TAU, rate: ORB_RATE[k],
            Q: ringQ(PI / 2 + ORB_TILT[k]), sphI: pushDyn(dynSph, ORB_COL[k]) });
        }
      }

      /* ---- recipe 3: sundial court ---- */
      function sundial() {
        var gl = 0.75, ux = -Math.sin(gl), uy = Math.cos(gl), k, a, x, z;
        put(GEO.BOX, MAT.solid, ux * 650, uy * 650, 0, 60, 1300, 300, 0, 0, gl, BRASS);
        for (k = 0; k < 12; k++) {
          a = k * TAU / 12; x = Math.cos(a) * 1050; z = Math.sin(a) * 1050;
          put(GEO.BOX, MAT.solid, x, 140, z, 90, 280, 90, 0, 0, 0, MARBLE);
          put(GEO.CONE, MAT.solid, x, 335, z, 70, 110, 70, 0, 0, 0, BRASS);
        }
        put(GEO.TORUS, MAT.solid, 0, 40, 0, 1200, 1200, 1200, PI / 2, 0, 0, BRASS2);
        put(GEO.BOX, MAT.glow, 450, 36, 0, 900, 14, 60, 0, 0, 0, GLOW_AMBER);
      }

      /* ---- recipe 4: dome observatory ---- */
      function dome() {
        var phi = 0.7, rr = 710, sp = Math.sin(phi), cp = Math.cos(phi), tl = 0.8;
        put(GEO.CYL, MAT.solid, 0, 260, 0, 700, 520, 700, 0, 0, 0, MARBLE);
        put(GEO.CYL, MAT.solid, 0, 545, 0, 740, 50, 740, 0, 0, 0, BRASS);
        put(GEO.SPH, MAT.solid, 0, 570, 0, 700, 700, 700, 0, 0, 0, BRASS);
        put(GEO.BOX, MAT.glow, 0, 1265, 0, 90, 20, 1250, 0, 0, 0, GLOW_CYAN);
        put(GEO.BOX, MAT.glow, 0, 570 + rr * cp, rr * sp, 90, 600, 20, phi + PI / 2, 0, 0, GLOW_CYAN);
        put(GEO.BOX, MAT.glow, 0, 570 + rr * cp, -rr * sp, 90, 600, 20, -(phi + PI / 2), 0, 0, GLOW_CYAN);
        put(GEO.CYL, MAT.solid, 0, 570 + 450 * Math.cos(tl), 450 * Math.sin(tl), 90, 900, 90, tl, 0, 0, DARK);
        put(GEO.BOX, MAT.solid, 0, 30, 960, 300, 60, 500, 0, 0, 0, DARK);
      }

      /* ---- recipe 5: frozen time bubble ---- */
      function bubble() {
        var k, a, rr, h;
        put(GEO.SPH, MAT.glass, 0, 950, 0, 800, 800, 800, 0, 0, 0, WHITE);
        put(GEO.SPH, MAT.glow, 0, 950, 0, 110, 110, 110, 0, 0, 0, GLOW_CYAN);
        put(GEO.TORUS, MAT.solid, 0, 950, 0, 300, 300, 300, 0.4, 0, 0, BRASS);
        for (k = 0; k < 5; k++) {
          a = rnd() * TAU; rr = 550 * Math.sqrt(rnd());
          put(GEO.BOX, MAT.solid, Math.cos(a) * rr, 950 + (rnd() - 0.5) * 500, Math.sin(a) * rr, 160, 420, 160,
            rnd() * TAU, rnd() * TAU, rnd() * TAU, k % 2 ? BRASS2 : MARBLE);
        }
        for (k = 0; k < 6; k++) {
          a = k * TAU / 6; h = 200 + rnd() * 300;
          put(GEO.CYL, MAT.solid, Math.cos(a) * 900, h / 2, Math.sin(a) * 900, 90, h, 90, 0, 0, 0, MARBLE);
        }
        put(GEO.TORUS, MAT.glow, 0, 30, 0, 820, 820, 820, PI / 2, 0, 0, GLOW_CYAN);
      }

      var RECIPES = [hourglass, gantry, orrery, sundial, dome, bubble];

      /* ---- pass 1: placement ---- */
      var minPathY = Infinity, q, floorY, spots = [], kept = [];
      for (q = 0; q < PL; q++) if (PATH[q].p[1] < minPathY) minPathY = PATH[q].p[1];
      floorY = minPathY - 2500;
      var step = Math.max(1, Math.floor(PL / COUNT / 4));
      var k, att, lat, cx, cz, sn, pt, rx, rz, rl, idx0, rec, RH, topY, avail, S, spot;
      for (k = 0; k < COUNT; k++) {
        rec = k % 6; RH = RAW_H[rec];
        idx0 = Math.floor((k + 0.75) / COUNT * PL);
        spot = null;
        for (att = 0; att < 8 && !spot; att++) {
          pt = PATH[(idx0 + att * step) % PL];
          rl = Math.sqrt(pt.r[0] * pt.r[0] + pt.r[2] * pt.r[2]) || 1; rx = pt.r[0] / rl; rz = pt.r[2] / rl;
          for (lat = LAT0; lat <= LAT1 && !spot; lat += LAT_STEP) {
            cx = pt.p[0] + rx * lat; cz = pt.p[2] + rz * lat;
            sn = scan(cx, cz, REACH + RAW);
            if (sn.minY > 1e15 || sn.d < TRACK_CLEAR + RAW + MARGIN || sn.d > MAX_D) continue;
            if (near(cx, cz, spots)) continue;
            topY = sn.minY - CEIL_GAP - rnd() * 1200;
            avail = topY - (floorY + FLOOR_CLR);
            S = Math.min(1, avail / (RH + UNDER));
            if (S < S_MIN) continue;
            spot = { x: cx, z: cz, S: S, deckY: topY - RH * S, yaw: 0, rec: rec };
          }
        }
        if (spot) { spot.yaw = rnd() * TAU; spots.push(spot); }
      }

      /* ---- self-check: re-scan every placed landmark and drop any that breaks the clearance rules ---- */
      for (k = 0; k < spots.length; k++) {
        spot = spots[k];
        sn = scan(spot.x, spot.z, REACH + RAW);
        if (sn.minY > 1e15 || sn.d < TRACK_CLEAR + RAW * spot.S + MARGIN) continue;
        if (spot.deckY + RAW_H[spot.rec] * spot.S > sn.minY - CEIL_GAP) continue;
        kept.push(spot);
      }

      /* ---- pass 2: geometry for the surviving landmarks ---- */
      for (k = 0; k < kept.length; k++) {
        spot = kept[k];
        cur = { S: spot.S, M: new T.Matrix4() };
        POS.set(spot.x, spot.deckY, spot.z); yawQ.setFromAxisAngle(UPV, spot.yaw);
        cur.M.compose(POS, yawQ, ONE);
        island();
        RECIPES[spot.rec]();
      }

      /* ---- meshes: one InstancedMesh per static bucket, two dynamic meshes ---- */
      for (k = 0; k < buckets.length; k++) {
        if (buckets[k].items.length) makeMesh(buckets[k].geo, buckets[k].mat, buckets[k].items, false);
      }
      if (dynRod.length) rodMesh = makeMesh(GEO.BOX, MAT.solid, dynRod, true);
      if (dynSph.length) sphMesh = makeMesh(GEO.SPH, MAT.solid, dynSph, true);

      /* ---- animation: pendulum swing and orrery orbits, one callback, no allocations ---- */
      function update(t) {
        var d, D, L, Sc, ang, sn2, cs, a;
        for (d = 0; d < dyn.length; d++) {
          D = dyn[d]; L = D.lm; Sc = L.S;
          if (D.kind === 0) {
            ang = 0.5 * Math.sin(t * 1.05 + D.ph); sn2 = Math.sin(ang); cs = Math.cos(ang);
            _e.set(0, 0, ang, 'YXZ'); _q.setFromEuler(_e);
            _p.set(600 * sn2 * Sc, (1680 - 600 * cs) * Sc, 0); _sc.set(40 * Sc, 1200 * Sc, 40 * Sc);
            _m.compose(_p, _q, _sc); _w.multiplyMatrices(L.M, _m); rodMesh.setMatrixAt(D.rodI, _w);
            _p.set(1250 * sn2 * Sc, (1680 - 1250 * cs) * Sc, 0); _sc.setScalar(180 * Sc);
            _m.compose(_p, _idq, _sc); _w.multiplyMatrices(L.M, _m); sphMesh.setMatrixAt(D.sphI, _w);
          } else {
            a = D.a0 + D.rate * t;
            _v.set(Math.cos(a) * D.R, Math.sin(a) * D.R, 0).applyQuaternion(D.Q);
            _p.set(_v.x * Sc, (D.cy + _v.y) * Sc, _v.z * Sc); _sc.setScalar(D.rad * Sc);
            _m.compose(_p, _idq, _sc); _w.multiplyMatrices(L.M, _m); sphMesh.setMatrixAt(D.sphI, _w);
          }
        }
        if (rodMesh) rodMesh.instanceMatrix.needsUpdate = true;
        if (sphMesh) sphMesh.instanceMatrix.needsUpdate = true;
      }
      if (dyn.length) {
        update(0);
        if (typeof ctx.addAnimated === 'function') ctx.addAnimated(function (t) { if (dead) return; update(t); });
      }
    } catch (err) {
      teardown();
      throw err;
    }

    return teardown;
  }
})();
