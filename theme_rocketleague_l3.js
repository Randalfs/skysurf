/* ROCKET LEAGUE - detail layer 3: mid landmarks, RIGHT side of the course only.
   Wraps the base 'rocketleague' theme (theme_rocketleague.js) and adds 'training grounds': seven glowing practice
   pitches painted on the arena floor, each with generic rectangular goal frames, four floodlight masts with lamp
   heads and glow points, a low spectator berm on the far side and dashed service lanes between neighbouring pitches.
   Placement: every pitch footprint (radius 1500) lies between 9000 and 13500 horizontal units from every course point
   and strictly on the right of its nearest course point. Standing parts are scaled by S so their tops stay under
   700 units below the lowest course point within reach. Every berm corner and service dash is checked individually
   and dropped if it fails. Nothing is ever placed on the left side, and nothing enters the flight space.
   Roughly 8 draw calls (one InstancedMesh per part type, one Points). No shadows, no per-frame allocations,
   deterministic placement (prng seed 9303). Teardown removes and disposes everything it created. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'rocketleague') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('rocketleague l3', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var DMIN = 9000, DMAX = 13500, R = 1500, CULL = 26000, SEED = 9303;
  var PITCH_N = 7, LAT0 = 10500, LAT1 = 12000, LAT_STEP = 500, CLEAR_GAP = 2 * 1500 + 400;
  var BLUE = 0x2ab4ff, ORANGE = 0xff7a1a, WHITE = 0xdfe6ff, GLOW = 0x4cc8ff, LAMP = 0xcfe4ff, MUL = 0.7;

  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  /* column-major instance matrix: local x -> A * sx, local y -> up * sy, local z -> B * sz, then translation.
     A and B are horizontal unit vectors. A negative determinant would mirror the instance, so B is flipped to avoid it. */
  function mtx(out, ax, az, bx, bz, px, py, pz, sx, sy, sz) {
    if (ax * bz - az * bx < 0) { bx = -bx; bz = -bz; }
    out.push(ax * sx, 0, az * sx, 0, 0, sy, 0, 0, bx * sz, 0, bz * sz, 0, px, py, pz, 1);
  }

  function build(ctx) {
    var T = ctx.THREE || window.THREE, path = ctx.path || [], NP = path.length;
    if (!T || NP < 8 || !ctx.add) return null;
    var rnd = prng(SEED);
    var PX = new Float64Array(NP), PY = new Float64Array(NP), PZ = new Float64Array(NP);
    var RX = new Float64Array(NP), RZ = new Float64Array(NP), FX = new Float64Array(NP), FZ = new Float64Array(NP);
    var globalMinY = Infinity, j, k;
    for (j = 0; j < NP; j++) {
      PX[j] = path[j].p[0]; PY[j] = path[j].p[1]; PZ[j] = path[j].p[2];
      if (PY[j] < globalMinY) globalMinY = PY[j];
      var r = path[j].r || [1, 0, 0], rl = Math.hypot(r[0], r[2]) || 1;
      RX[j] = r[0] / rl; RZ[j] = r[2] / rl;
      var f = path[j].f || null, fl = f ? Math.hypot(f[0], f[2]) : 0;
      if (fl > 1e-6) { FX[j] = f[0] / fl; FZ[j] = f[2] / fl; }
      else { FX[j] = -RZ[j]; FZ[j] = RX[j]; }
    }
    var FLOOR_Y = globalMinY - 2500;

    /* nearest course point (horizontal) */
    function scan(x, z) {
      var best = Infinity, bi = 0, q, dx, dz, d2;
      for (q = 0; q < NP; q++) { dx = x - PX[q]; dz = z - PZ[q]; d2 = dx * dx + dz * dz; if (d2 < best) { best = d2; bi = q; } }
      return { d: Math.sqrt(best), i: bi };
    }
    function sideOf(x, z, q) { return (x - PX[q]) * RX[q] + (z - PZ[q]) * RZ[q]; }
    /* lowest course y among points within horizontal reach of (x, z) */
    function lowY(x, z, reach) {
      var low = Infinity, q, dx, dz;
      for (q = 0; q < NP; q++) { dx = x - PX[q]; dz = z - PZ[q]; if (dx * dx + dz * dz <= reach * reach && PY[q] < low) low = PY[q]; }
      return low === Infinity ? globalMinY : low;
    }
    function okPt(x, z) { var s = scan(x, z); return s.d >= DMIN && s.d <= DMAX && sideOf(x, z, s.i) > 0; }

    /* ---------- pitch placement: 7 slots spread along the course, right side only ---------- */
    var pit = [];
    var stepI = Math.floor(NP / 28);
    for (k = 0; k < PITCH_N; k++) {
      var idx0 = Math.floor((k + 0.5) / PITCH_N * NP), found = null;
      for (var sl = 0; sl <= 6 && !found; sl++) {
        var idx = idx0 + sl * stepI;
        if (idx >= NP) break;
        for (var lat = LAT0; lat <= LAT1 && !found; lat += LAT_STEP) {
          var x = PX[idx] + RX[idx] * lat, z = PZ[idx] + RZ[idx] * lat;
          var sc = scan(x, z);
          if (sc.d < DMIN + R || sc.d + R > DMAX) continue;
          if (sideOf(x, z, sc.i) <= 0) continue;
          var clash = false, q;
          for (q = 0; q < pit.length; q++) if (Math.hypot(pit[q].x - x, pit[q].z - z) < CLEAR_GAP) { clash = true; break; }
          if (clash) continue;
          found = { x: x, z: z, j: sc.i, d: sc.d };
        }
      }
      if (found) pit.push(found);
    }
    if (!pit.length) return null;

    /* pitch frames: long axis along the forward vector of the nearest course point, right vector kept on the right */
    for (k = 0; k < pit.length; k++) {
      var P = pit[k], jj = P.j;
      P.fx = FX[jj]; P.fz = FZ[jj]; P.rx = RX[jj]; P.rz = RZ[jj];
      if (P.fx * P.rz - P.fz * P.rx < 0) { P.fx = -P.fx; P.fz = -P.fz; }
      P.cap = lowY(P.x, P.z, P.d + 8000) - 700;
      var avail = P.cap - FLOOR_Y;
      P.standing = avail >= 400;
      P.S = P.standing ? Math.min(1, avail / 2600) : 0;
    }

    /* ---------- geometry and materials (all created here, all disposed on teardown) ---------- */
    var stripGeo = new T.PlaneGeometry(1, 1); stripGeo.rotateX(-Math.PI / 2);
    var ringGeo = new T.TorusGeometry(1, 0.03, 4, 40); ringGeo.rotateX(Math.PI / 2);
    var boxGeo = new T.BoxGeometry(1, 1, 1);
    var cylGeo = new T.CylinderGeometry(1, 1, 1, 8);
    var stripMat = new T.MeshBasicMaterial({ color: 0xffffff, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 });
    var slabMat = new T.MeshStandardMaterial({ color: 0x101a4a, roughness: 0.5, metalness: 0.4 });
    var goalMat = new T.MeshBasicMaterial({ color: 0xffffff });
    var mastMat = new T.MeshStandardMaterial({ color: 0x0c1238 });
    var headMat = new T.MeshBasicMaterial({ color: 0xcfe4ff });
    var bermMat = new T.MeshStandardMaterial({ color: 0x141a40 });
    var ptMat = new T.PointsMaterial({ size: 260, vertexColors: true, blending: T.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.7 });
    var geos = [stripGeo, ringGeo, boxGeo, cylGeo], mats = [stripMat, slabMat, goalMat, mastMat, headMat, bermMat, ptMat];

    function bucket() { return { m: [], c: [] }; }
    var BK = { strip: bucket(), ring: bucket(), slab: bucket(), goal: bucket(), mast: bucket(), head: bucket(), berm: bucket() };
    var ptPos = [], ptCol = [];

    /* place an instance at pitch-local (u along forward, v along right, h up) */
    function piece(bk, P, u, v, h, sx, sy, sz, hex, mul) {
      var cx = P.x + P.fx * u + P.rx * v, cz = P.z + P.fz * u + P.rz * v;
      mtx(bk.m, P.fx, P.fz, P.rx, P.rz, cx, FLOOR_Y + h, cz, sx, sy, sz);
      var c = new T.Color(hex);
      if (mul && mul !== 1) c.multiplyScalar(mul);
      bk.c.push(c);
    }
    /* flat glowing strip on the floor: sx along forward, sz across */
    function strip(P, u, v, sx, sz, hex, h) {
      piece(BK.strip, P, u, v, h === undefined ? 6 : h, sx, 1, sz, hex, MUL);
    }
    function nearPitch(x, z, gap) {
      for (var q = 0; q < pit.length; q++) if (Math.hypot(pit[q].x - x, pit[q].z - z) < gap) return true;
      return false;
    }

    /* ---------- build every pitch ---------- */
    for (k = 0; k < pit.length; k++) {
      P = pit[k];
      var S = P.S, s, s2;
      /* floor markings: outer rectangle, goal boxes, halfway line, centre circle */
      for (s = -1; s <= 1; s += 2) {
        var col = s < 0 ? BLUE : ORANGE;
        strip(P, s * 1200, 0, 30, 1600, col);
        strip(P, s * 600, -800, 1200, 30, col);
        strip(P, s * 600, 800, 1200, 30, col);
        strip(P, s * 900, 0, 30, 800, col);
        strip(P, s * 1050, -400, 300, 30, col);
        strip(P, s * 1050, 400, 300, 30, col);
      }
      strip(P, 0, 0, 30, 1600, WHITE);
      piece(BK.ring, P, 0, 0, 6, 300, 300, 300, WHITE, MUL);

      if (P.standing && S > 0) {
        piece(BK.slab, P, 0, 0, -3, 2400, 10, 1600, 0xffffff, 1);
        /* goal frames at each short end */
        for (s = -1; s <= 1; s += 2) {
          var gc = s < 0 ? BLUE : ORANGE;
          for (s2 = -1; s2 <= 1; s2 += 2) piece(BK.goal, P, s * 1200, s2 * 350, 200 * S, 40, 400 * S, 40, gc, 0.9);
          piece(BK.goal, P, s * 1200, 0, 380 * S, 40, 40 * S, 700, gc, 0.9);
        }
        /* floodlight masts at the four corners, with lamp heads and glow points */
        var lampC = new T.Color(LAMP);
        for (s = -1; s <= 1; s += 2) for (s2 = -1; s2 <= 1; s2 += 2) {
          var mu = s * 1150, mv = s2 * 750;
          piece(BK.mast, P, mu, mv, 1100 * S, 35, 2200 * S, 35, 0xffffff, 1);
          piece(BK.head, P, mu, mv, 2260 * S, 260 * S, 120 * S, 60 * S, 0xffffff, 1);
          ptPos.push(P.x + P.fx * mu + P.rx * mv, FLOOR_Y + 2260 * S, P.z + P.fz * mu + P.rz * mv);
          ptCol.push(lampC.r, lampC.g, lampC.b);
        }
        /* spectator berm on the far side (away from the track), only if every corner is in band */
        var bOk = true, cu, cv, wx, wz;
        for (cu = -1100; cu <= 1100 && bOk; cu += 2200) for (cv = 900; cv <= 1200 && bOk; cv += 300) {
          wx = P.x + P.fx * cu + P.rx * cv; wz = P.z + P.fz * cu + P.rz * cv;
          if (!okPt(wx, wz)) bOk = false;
        }
        if (bOk) {
          piece(BK.berm, P, 0, 1050, 150 * S, 2200, 300 * S, 300, 0xffffff, 1);
          strip(P, 0, 1050, 2200, 60, GLOW, 300 * S + 3);
        }
      }
    }

    /* ---------- dashed service lanes between neighbouring pitches ---------- */
    for (k = 0; k + 1 < pit.length; k++) {
      var A = pit[k], B = pit[k + 1];
      var dx = B.x - A.x, dz = B.z - A.z, dl = Math.hypot(dx, dz);
      if (dl < 1) continue;
      var ax = dx / dl, az = dz / dl, bx = -az, bz = ax, t;
      for (t = 0; t < 10; t++) {
        if (rnd() < 0.1) continue;
        var fr = (t + 0.5) / 10, qx = A.x + dx * fr, qz = A.z + dz * fr;
        if (nearPitch(qx, qz, 1700)) continue;
        if (!okPt(qx, qz)) continue;
        if (!okPt(qx + ax * 200 + bx * 30, qz + az * 200 + bz * 30)) continue;
        if (!okPt(qx + ax * 200 - bx * 30, qz + az * 200 - bz * 30)) continue;
        if (!okPt(qx - ax * 200 + bx * 30, qz - az * 200 + bz * 30)) continue;
        if (!okPt(qx - ax * 200 - bx * 30, qz - az * 200 - bz * 30)) continue;
        mtx(BK.strip.m, ax, az, bx, bz, qx, FLOOR_Y + 6, qz, 400, 1, 60);
        BK.strip.c.push(new T.Color(GLOW).multiplyScalar(MUL));
      }
    }

    /* ---------- meshes: one InstancedMesh per part type ---------- */
    var group = new T.Group(), ims = [], pts = null;
    function mk(bk, mat, geo) {
      var n = bk.c.length;
      if (!n) return null;
      var im = new T.InstancedMesh(geo, mat, n);
      im.instanceMatrix.array.set(bk.m);
      im.instanceMatrix.needsUpdate = true;
      for (var q = 0; q < n; q++) im.setColorAt(q, bk.c[q]);
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.frustumCulled = false; im.castShadow = false; im.receiveShadow = false;
      group.add(im); ims.push(im);
      return im;
    }
    mk(BK.strip, stripMat, stripGeo);
    mk(BK.ring, stripMat, ringGeo);
    mk(BK.slab, slabMat, boxGeo);
    mk(BK.goal, goalMat, boxGeo);
    mk(BK.mast, mastMat, cylGeo);
    mk(BK.head, headMat, boxGeo);
    mk(BK.berm, bermMat, boxGeo);
    if (ptPos.length) {
      var pg = new T.BufferGeometry();
      pg.setAttribute('position', new T.Float32BufferAttribute(ptPos, 3));
      pg.setAttribute('color', new T.Float32BufferAttribute(ptCol, 3));
      pts = new T.Points(pg, ptMat);
      pts.frustumCulled = false;
      group.add(pts);
      geos.push(pg);
    }
    ctx.add(group);

    /* distance cull every 15 frames: hide the whole group when the camera is far from every pitch centre */
    var frame = 0, cen = [];
    for (k = 0; k < pit.length; k++) cen.push(pit[k].x, FLOOR_Y, pit[k].z);
    if (ctx.addAnimated) ctx.addAnimated(function () {
      if ((frame++ % 15) !== 0) return;
      var cam = ctx.camera;
      if (!cam || !cam.position) return;
      var cp = cam.position, best = Infinity, q, ddx, ddy, ddz, dd;
      for (q = 0; q < cen.length; q += 3) {
        ddx = cp.x - cen[q]; ddy = cp.y - cen[q + 1]; ddz = cp.z - cen[q + 2];
        dd = ddx * ddx + ddy * ddy + ddz * ddz;
        if (dd < best) best = dd;
      }
      group.visible = best <= CULL * CULL;
    });

    return function () {
      try { if (group.parent) group.parent.remove(group); } catch (e) {}
      try { group.clear(); } catch (e) {}
      for (var a = 0; a < ims.length; a++) { try { ims[a].dispose(); } catch (e) {} }
      for (var b = 0; b < geos.length; b++) { try { geos[b].dispose(); } catch (e) {} }
      for (var c = 0; c < mats.length; c++) { try { mats[c].dispose(); } catch (e) {} }
      ims.length = 0; geos.length = 0; mats.length = 0; ptPos.length = 0; ptCol.length = 0;
      pts = null;
    };
  }
})();
