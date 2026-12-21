/* CHRONO FRACTURE - detail layer 2 'The Works': floating clockwork islands on the LEFT side of the course only.
   Wraps the base 'chrono' theme (theme_chrono.js) and adds islands 4500-8500 units sideways (the -r side) and well below
   the descending course, so players look down on them. Recipes: great dial plaza, gear train, escapement tower,
   colonnade ring, broken aqueduct, spring-coil spire. Each island clears every course point by 2500 units plus its own
   footprint, and its top is capped 700 units under the lowest course point within reach, so nothing enters the flight
   space or sits between the camera and the track. Static parts are one InstancedMesh per (geometry, material) bucket;
   the gears and clock hands are two small dynamic InstancedMeshes. About 10 draw calls, no shadows, no textures, no
   asset loads, no per-frame allocations. Own PRNG (seed 7202). Geometry and materials are disposed on teardown. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'chrono') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('chrono l2', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var PI = Math.PI, TAU = PI * 2;
  var RAW = 1500, UNDER = 1100, TRACK_CLEAR = 2500, MARGIN = 120, REACH = 6000, CEIL_GAP = 700, CEIL_RAND = 1200;
  var MIN_S = 0.35, SEP = 3600, FLOOR_PAD = 100, FLOOR_DROP = 2500, LAT0 = 4500, LAT1 = 8500, LAT_STEP = 800, MAX_SIDE = 9500;
  /* palette (linear RGB, values above 1 are glow for bloom) */
  var BRASS = [0.95, 0.78, 0.42], BRASS2 = [0.78, 0.58, 0.28], MARBLE = [0.9, 0.86, 0.76], DARK = [0.35, 0.27, 0.16];
  var ROCK = [0.5, 0.42, 0.32], ROCK_DARK = [0.32, 0.26, 0.2], GLOW_AMBER = [2.0, 1.45, 0.65], GLOW_CYAN = [0.3, 1.5, 2.2];

  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  function build(ctx) {
    var T = ctx.THREE || window.THREE;
    if (!T || !ctx.path || ctx.path.length < 8 || typeof ctx.add !== 'function') return null;
    var PATH = ctx.path, PL = PATH.length, rnd = prng(7202), dead = false;
    var root = new T.Group(); ctx.add(root);
    var geos = [], mats = [], ims = [], G = {}, M = {};

    /* gear: 16 teeth, radius 1, thickness 0.14 facing +z, with a 0.3 hole */
    function gearGeometry() {
      var shape = new T.Shape(), N = 16, a, r, k, j;
      for (j = 0; j < N; j++) for (k = 0; k < 4; k++) {
        a = (j + k / 4) / N * TAU; r = (k % 2 === 0) ? 0.86 : 1.0;
        if (j === 0 && k === 0) shape.moveTo(Math.cos(a) * r, Math.sin(a) * r); else shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      shape.closePath();
      var hole = new T.Path(); hole.absarc(0, 0, 0.3, 0, TAU, true); shape.holes.push(hole);
      var g = new T.ExtrudeGeometry(shape, { depth: 0.14, bevelEnabled: false, curveSegments: 4 });
      g.translate(0, 0, -0.07);
      return g;
    }
    G.BOX = new T.BoxGeometry(1, 1, 1);
    G.CYL = new T.CylinderGeometry(1, 1, 1, 12);
    G.CONE = new T.ConeGeometry(1, 1, 8);
    G.TORUS = new T.TorusGeometry(1, 0.04, 5, 32);
    G.SPH = new T.SphereGeometry(1, 12, 8);
    G.GEAR = gearGeometry();
    for (var gk in G) geos.push(G[gk]);
    M.solid = new T.MeshLambertMaterial({ color: 0xffffff });
    M.glow = new T.MeshBasicMaterial({ color: 0xffffff, fog: false });
    mats.push(M.solid, M.glow);

    /* per-landmark frame: origin (OX,OY,OZ) = deck centre, scale S, yaw YAW */
    var S = 1, OX = 0, OY = 0, OZ = 0, YAW = 0, cY = 1, sY = 0;
    var eu = new T.Euler(), qu = new T.Quaternion(), pV = new T.Vector3(), sV = new T.Vector3(), mtx = new T.Matrix4(), tc = new T.Color();
    var AY = new T.Vector3(0, 1, 0), AZ = new T.Vector3(0, 0, 1);
    var qSpin = new T.Quaternion(), qTmp = new T.Quaternion(), pTmp = new T.Vector3(), sTmp = new T.Vector3();
    var buckets = {}, bucketList = [], gearD = [], handD = [], gearIM = null, handIM = null;

    /* put(geoKey, matKey, x,y,z, sx,sy,sz, rx,ry,rz, colour): recipe units in, scaled by S, yawed by YAW */
    function put(gk, mk, x, y, z, sx, sy, sz, rx, ry, rz, col) {
      var key = gk + '|' + mk, b = buckets[key];
      if (!b) { b = buckets[key] = { g: G[gk], m: M[mk], list: [] }; bucketList.push(b); }
      var lx = x * S, lz = z * S;
      pV.set(OX + lx * cY + lz * sY, OY + y * S, OZ - lx * sY + lz * cY);
      eu.set(rx, ry + YAW, rz, 'YXZ'); qu.setFromEuler(eu);
      sV.set(sx * S, sy * S, sz * S);
      mtx.compose(pV, qu, sV);
      b.list.push({ m: mtx.clone(), c: col });
    }
    /* gear centred at (gx, gy) in the landmark's vertical plane z = 0; it spins about its own normal */
    function addGear(gx, gy, R, speed, col) {
      var q0 = new T.Quaternion().setFromEuler(new T.Euler(0, YAW, 0, 'YXZ'));
      gearD.push({ x: OX + gx * S * cY, y: OY + gy * S, z: OZ - gx * S * sY, s: R * S, sp: speed, ph: rnd() * TAU, q0: q0, c: col });
    }
    /* clock hand: one end at the hub (OX, OY + y, OZ), rotating about the vertical axis */
    function addHand(len, th, wd, y, speed, col) {
      handD.push({ x: OX, y: OY + y * S, z: OZ, len: len * S, th: th * S, wd: wd * S, sp: speed, ph: rnd() * TAU, c: col });
    }

    /* island under every landmark */
    function island() {
      put('CYL', 'solid', 0, -80, 0, 1500, 160, 1500, 0, 0, 0, ROCK);
      put('CYL', 'solid', 0, 10, 0, 1380, 30, 1380, 0, 0, 0, MARBLE);
      put('CONE', 'solid', 0, -630, 0, 1100, 950, 1100, PI, 0, 0, ROCK_DARK);
      put('TORUS', 'solid', 0, 20, 0, 1440, 1440, 1440, PI / 2, 0, 0, BRASS);
    }

    /* 1. great dial plaza (RAW_H 260) */
    function recDial() {
      var k, a, x, z;
      put('TORUS', 'solid', 0, 40, 0, 1250, 1250, 1250, PI / 2, 0, 0, BRASS);
      for (k = 0; k < 12; k++) {
        a = k / 12 * TAU; x = Math.cos(a) * 1050; z = Math.sin(a) * 1050;
        if (k % 3 === 0) put('BOX', 'solid', x, 60, z, 360, 50, 110, 0, -a, 0, DARK);
        else put('BOX', 'solid', x, 60, z, 260, 40, 70, 0, -a, 0, BRASS2);
      }
      put('TORUS', 'glow', 0, 45, 0, 700, 700, 700, PI / 2, 0, 0, GLOW_CYAN);
      put('CYL', 'solid', 0, 60, 0, 110, 120, 110, 0, 0, 0, BRASS);
      addHand(950, 40, 60, 110, 0.05, BRASS);
      addHand(620, 40, 90, 80, 0.0042, BRASS2);
    }

    /* 2. gear train (RAW_H 1700): three meshing gears in one vertical plane on A-frame stands */
    function recGears() {
      var gx = [0, 1050, -130], gy = [800, 860, 1380], gr = [700, 420, 300], gs = [0.15, -0.25, -0.35], gc = [BRASS, BRASS2, BRASS], n, s, bx, ang, len;
      for (n = 0; n < 3; n++) {
        addGear(gx[n], gy[n], gr[n], gs[n], gc[n]);
        put('CYL', 'solid', gx[n], gy[n], 0, 50, 300, 50, PI / 2, 0, 0, DARK);
        for (s = -1; s <= 1; s += 2) {
          bx = gx[n] + s * 180;
          len = Math.sqrt((gx[n] - bx) * (gx[n] - bx) + gy[n] * gy[n]);
          ang = Math.atan2(gy[n], gx[n] - bx);
          put('BOX', 'solid', (bx + gx[n]) / 2, gy[n] / 2, 0, len, 80, 80, 0, 0, ang, DARK);
        }
      }
    }

    /* 3. escapement tower (RAW_H 2000) */
    function recTower() {
      var s, x, z, f;
      put('BOX', 'solid', 0, 600, 0, 500, 1200, 500, 0, 0, 0, BRASS2);
      put('BOX', 'solid', 0, 1225, 0, 640, 50, 640, 0, 0, 0, BRASS);
      put('BOX', 'solid', 0, 1460, 0, 560, 420, 560, 0, 0, 0, MARBLE);
      put('BOX', 'solid', 0, 1695, 0, 680, 50, 680, 0, 0, 0, BRASS);
      put('CONE', 'solid', 0, 1860, 0, 400, 280, 400, 0, 0, 0, BRASS);
      /* four glowing dials on the belfry faces, each with a brass ring */
      put('CYL', 'glow', 288, 1460, 0, 200, 16, 200, 0, 0, PI / 2, GLOW_AMBER);
      put('TORUS', 'solid', 296, 1460, 0, 230, 230, 230, 0, PI / 2, 0, BRASS);
      put('CYL', 'glow', -288, 1460, 0, 200, 16, 200, 0, 0, PI / 2, GLOW_AMBER);
      put('TORUS', 'solid', -296, 1460, 0, 230, 230, 230, 0, -PI / 2, 0, BRASS);
      put('CYL', 'glow', 0, 1460, 288, 200, 16, 200, PI / 2, 0, 0, GLOW_AMBER);
      put('TORUS', 'solid', 0, 1460, 296, 230, 230, 230, 0, 0, 0, BRASS);
      put('CYL', 'glow', 0, 1460, -288, 200, 16, 200, PI / 2, 0, 0, GLOW_AMBER);
      put('TORUS', 'solid', 0, 1460, -296, 230, 230, 230, 0, 0, 0, BRASS);
      /* four corner obelisks */
      for (s = -1; s <= 1; s += 2) for (f = -1; f <= 1; f += 2) {
        x = s * 900; z = f * 900;
        put('BOX', 'solid', x, 250, z, 120, 500, 120, 0, 0, 0, MARBLE);
        put('CONE', 'solid', x, 570, z, 90, 140, 90, 0, 0, 0, BRASS);
      }
    }

    /* 4. colonnade ring (RAW_H 1150) */
    function recColonnade() {
      var k, a, x, z;
      for (k = 0; k < 10; k++) {
        a = k / 10 * TAU; x = Math.cos(a) * 1100; z = Math.sin(a) * 1100;
        put('CYL', 'solid', x, 450, z, 90, 900, 90, 0, 0, 0, MARBLE);
        put('BOX', 'solid', x, 930, z, 220, 60, 220, 0, 0, 0, BRASS);
      }
      put('TORUS', 'solid', 0, 980, 0, 1100, 1100, 1100, PI / 2, 0, 0, BRASS);
      put('CYL', 'solid', 0, 150, 0, 200, 300, 200, 0, 0, 0, DARK);
      put('SPH', 'glow', 0, 480, 0, 150, 150, 150, 0, 0, 0, GLOW_CYAN);
    }

    /* 5. broken aqueduct (RAW_H 1100) */
    function recAqueduct() {
      var n, x;
      for (n = 0; n < 6; n++) {
        x = -1300 + n * 520;
        put('BOX', 'solid', x, 400, 0, 180, 800, 260, 0, 0, 0, MARBLE);
        if (n % 2 === 0) put('CONE', 'solid', x, 980, 0, 70, 120, 70, 0, 0, 0, BRASS);
      }
      for (n = 0; n < 4; n++) put('BOX', 'solid', -1040 + n * 520, 860, 0, 520, 120, 260, 0, 0, 0, BRASS2);
      put('BOX', 'solid', 880, 950, 0, 300, 120, 260, 0, 0, 0.3, MARBLE);
      put('BOX', 'solid', 1160, 1020, 0, 300, 120, 260, 0, 0, -0.4, MARBLE);
      put('BOX', 'glow', 1020, 985, 0, 40, 300, 40, 0, 0, 0.1, GLOW_CYAN);
    }

    /* 6. spring-coil spire (RAW_H 1900) */
    function recSpire() {
      var k, y, s;
      for (k = 0; k < 7; k++) {
        y = 150 + k * 230; s = 900 - k * (650 / 6);
        put('TORUS', 'solid', 0, y, 0, s, s, s, PI / 2, 0, 0, k % 2 === 0 ? BRASS : BRASS2);
      }
      put('CYL', 'solid', 0, 850, 0, 45, 1700, 45, 0, 0, 0, DARK);
      put('SPH', 'glow', 0, 1790, 0, 110, 110, 110, 0, 0, 0, GLOW_CYAN);
      put('BOX', 'solid', 380, 40, 0, 400, 80, 120, 0, 0, 0, DARK);
      put('BOX', 'solid', -380, 40, 0, 400, 80, 120, 0, 0, 0, DARK);
      put('BOX', 'solid', 0, 40, 380, 400, 80, 120, 0, PI / 2, 0, DARK);
      put('BOX', 'solid', 0, 40, -380, 400, 80, 120, 0, PI / 2, 0, DARK);
    }

    var RECIPES = [
      { H: 260, fn: recDial }, { H: 1700, fn: recGears }, { H: 2000, fn: recTower },
      { H: 1150, fn: recColonnade }, { H: 1100, fn: recAqueduct }, { H: 1900, fn: recSpire }
    ];

    /* nearest course point to (x,z), plus the lowest course point within reach */
    function scan(x, z, reach) {
      var best = 1e18, bi = 0, minY = 1e18, q, lim = reach * reach;
      for (q = 0; q < PL; q++) {
        var dx = x - PATH[q].p[0], dz = z - PATH[q].p[2], d = dx * dx + dz * dz;
        if (d < best) { best = d; bi = q; }
        if (d < lim && PATH[q].p[1] < minY) minY = PATH[q].p[1];
      }
      return { d: Math.sqrt(best), i: bi, minY: minY };
    }

    var floorY = Infinity, q;
    for (q = 0; q < PL; q++) if (PATH[q].p[1] < floorY) floorY = PATH[q].p[1];
    floorY -= FLOOR_DROP;

    /* phase 1: choose spots on the left side, one per landmark slot */
    var COUNT = clamp(Math.round(PL / 36), 8, 20), step = Math.max(1, Math.floor(PL / COUNT / 4));
    var LM = [], k, att, lat, pt, rl, rx, rz, cx, cz, sn, topY, avail, sc2, rec, spot, j, near;
    for (k = 0; k < COUNT; k++) {
      rec = RECIPES[k % 6];
      var idx0 = Math.floor((k + 0.25) / COUNT * PL);
      spot = null;
      for (att = 0; att < 8 && !spot; att++) {
        pt = PATH[(idx0 + att * step) % PL];
        rl = Math.sqrt(pt.r[0] * pt.r[0] + pt.r[2] * pt.r[2]) || 1;
        rx = pt.r[0] / rl; rz = pt.r[2] / rl;
        for (lat = LAT0; lat <= LAT1 && !spot; lat += LAT_STEP) {
          cx = pt.p[0] - rx * lat; cz = pt.p[2] - rz * lat;   /* minus r: left side only */
          sn = scan(cx, cz, REACH + RAW);
          if (sn.d < TRACK_CLEAR + RAW + MARGIN || sn.d > MAX_SIDE) continue;
          if (!(sn.minY < 1e17)) continue;
          near = false;
          for (j = 0; j < LM.length; j++) {
            var ddx = LM[j].x - cx, ddz = LM[j].z - cz;
            if (ddx * ddx + ddz * ddz < SEP * SEP) { near = true; break; }
          }
          if (near) continue;
          topY = sn.minY - CEIL_GAP - rnd() * CEIL_RAND;
          avail = topY - (floorY + FLOOR_PAD);
          sc2 = Math.min(1, avail / (rec.H + UNDER));
          if (!(sc2 >= MIN_S)) continue;
          spot = { x: cx, z: cz, S: sc2, deckY: topY - rec.H * sc2, rec: rec };
        }
      }
      if (spot) LM.push(spot);
    }

    /* self-check: re-scan every placed landmark and drop it if it no longer clears the track */
    LM = LM.filter(function (L) {
      var s2 = scan(L.x, L.z, REACH + RAW);
      return !(s2.d < TRACK_CLEAR + RAW * L.S + MARGIN || L.deckY + L.rec.H * L.S > s2.minY - CEIL_GAP);
    });

    /* phase 2: build the landmarks into the buckets */
    for (k = 0; k < LM.length; k++) {
      var L = LM[k];
      S = L.S; OX = L.x; OY = L.deckY; OZ = L.z;
      YAW = rnd() * TAU; cY = Math.cos(YAW); sY = Math.sin(YAW);
      island();
      L.rec.fn();
    }

    /* static buckets: one InstancedMesh per (geometry, material) */
    for (k = 0; k < bucketList.length; k++) {
      var b = bucketList[k], im, n, c;
      if (!b.list.length) continue;
      im = new T.InstancedMesh(b.g, b.m, b.list.length);
      for (n = 0; n < b.list.length; n++) {
        im.setMatrixAt(n, b.list[n].m);
        c = b.list[n].c; im.setColorAt(n, tc.setRGB(c[0], c[1], c[2]));
      }
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.computeBoundingSphere();
      im.castShadow = false; im.receiveShadow = false;
      im.matrixAutoUpdate = false; im.updateMatrix();
      root.add(im); ims.push(im);
    }

    /* dynamic parts: gears and clock hands, two small InstancedMeshes */
    if (gearD.length) {
      gearIM = new T.InstancedMesh(G.GEAR, M.solid, gearD.length);
      gearIM.instanceMatrix.setUsage(T.DynamicDrawUsage);
      for (k = 0; k < gearD.length; k++) { c = gearD[k].c; gearIM.setColorAt(k, tc.setRGB(c[0], c[1], c[2])); }
      if (gearIM.instanceColor) gearIM.instanceColor.needsUpdate = true;
      gearIM.frustumCulled = false; gearIM.castShadow = false; gearIM.receiveShadow = false;
      gearIM.matrixAutoUpdate = false; gearIM.updateMatrix();
      root.add(gearIM); ims.push(gearIM);
    }
    if (handD.length) {
      handIM = new T.InstancedMesh(G.BOX, M.solid, handD.length);
      handIM.instanceMatrix.setUsage(T.DynamicDrawUsage);
      for (k = 0; k < handD.length; k++) { c = handD[k].c; handIM.setColorAt(k, tc.setRGB(c[0], c[1], c[2])); }
      if (handIM.instanceColor) handIM.instanceColor.needsUpdate = true;
      handIM.frustumCulled = false; handIM.castShadow = false; handIM.receiveShadow = false;
      handIM.matrixAutoUpdate = false; handIM.updateMatrix();
      root.add(handIM); ims.push(handIM);
    }

    /* poses: gear = landmark yaw then spin about its own normal; hand = world angle, centre at hub + half length */
    function poseGears(t) {
      var n, d;
      for (n = 0; n < gearD.length; n++) {
        d = gearD[n];
        qSpin.setFromAxisAngle(AZ, d.ph + d.sp * t);
        qTmp.copy(d.q0).multiply(qSpin);
        pTmp.set(d.x, d.y, d.z); sTmp.set(d.s, d.s, d.s);
        mtx.compose(pTmp, qTmp, sTmp);
        gearIM.setMatrixAt(n, mtx);
      }
    }
    function poseHands(t) {
      var n, d, a, cs, sn2;
      for (n = 0; n < handD.length; n++) {
        d = handD[n];
        a = d.ph + d.sp * t; cs = Math.cos(a); sn2 = Math.sin(a);
        qTmp.setFromAxisAngle(AY, -a);
        pTmp.set(d.x + cs * d.len * 0.5, d.y, d.z + sn2 * d.len * 0.5);
        sTmp.set(d.len, d.th, d.wd);
        mtx.compose(pTmp, qTmp, sTmp);
        handIM.setMatrixAt(n, mtx);
      }
    }
    poseGears(0); poseHands(0);
    if (gearIM) gearIM.instanceMatrix.needsUpdate = true;
    if (handIM) handIM.instanceMatrix.needsUpdate = true;

    if (typeof ctx.addAnimated === 'function') {
      ctx.addAnimated(function (t) {
        if (dead) return;
        if (gearIM) { poseGears(t); gearIM.instanceMatrix.needsUpdate = true; }
        if (handIM) { poseHands(t); handIM.instanceMatrix.needsUpdate = true; }
      });
    }

    return function () {
      dead = true;
      try { if (root.parent) root.parent.remove(root); } catch (e) {}
      for (var a = 0; a < ims.length; a++) { try { ims[a].dispose(); } catch (e) {} }
      for (var g = 0; g < geos.length; g++) { try { geos[g].dispose(); } catch (e) {} }
      for (var m = 0; m < mats.length; m++) { try { mats[m].dispose(); } catch (e) {} }
      ims.length = 0; geos.length = 0; mats.length = 0; gearD.length = 0; handD.length = 0; bucketList.length = 0;
      gearIM = null; handIM = null;
    };
  }
})();
