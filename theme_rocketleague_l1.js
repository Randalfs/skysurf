/* ROCKET LEAGUE - detail layer 1: far neon skyline ring.
   Wraps the base 'rocketleague' theme (theme_rocketleague.js) and adds a night-city / mega-stadium skyline standing on
   the arena floor far out on both sides of the course. Set pieces: towers with team-coloured window bands and rooftop
   beacons, stadium bowls with glowing rim rings, antenna spires, and floor glow avenues between neighbouring towers.
   Every object centre sits 14500 to 19000 units (plus its own footprint) from every course point, and nothing rises
   above the lowest course point within reach minus 700. Seven draw calls, no shadows, no per-frame allocations. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'rocketleague') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('rocketleague l1', e); }
    return function () { try { if (typeof d1 === 'function') d1(); } catch (e) {} try { if (typeof d2 === 'function') d2(); } catch (e) {} };
  };

  var PI = Math.PI, TAU = 2 * Math.PI;
  var CLEAR = 14500, ZONE_MAX = 19000, REACH_PAD = 8000, CEIL_GAP = 700, FLOOR_DEPTH = 2500, ABS_CAP = 6000;
  var TOWER_MAX = 140, STAD_MAX = 8, BAND_MAX = 600, STRIP_MAX = 120, SPIRE_MAX = 30;
  var MIN_AVAIL = 500, TOWER_TOP_GAP = 60, SPIRE_MIN = 150;

  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  function build(ctx) {
    var T = ctx.THREE || window.THREE, path = ctx.path;
    if (!T || !path || path.length < 8 || !ctx.add) return null;
    var PL = path.length, rnd = prng(9101), i, j, k, m, a, side;
    var PX = new Float64Array(PL), PY = new Float64Array(PL), PZ = new Float64Array(PL);
    var RX = new Float64Array(PL), RZ = new Float64Array(PL), globalMinY = 1e18;
    for (i = 0; i < PL; i++) {
      var q = path[i], r0 = q.r ? q.r[0] : 1, r2 = q.r ? q.r[2] : 0, rl = Math.sqrt(r0 * r0 + r2 * r2);
      PX[i] = q.p[0]; PY[i] = q.p[1]; PZ[i] = q.p[2];
      if (rl > 1e-9) { RX[i] = r0 / rl; RZ[i] = r2 / rl; } else { RX[i] = 1; RZ[i] = 0; }
      if (q.p[1] < globalMinY) globalMinY = q.p[1];
    }
    var FLOOR_Y = globalMinY - FLOOR_DEPTH;

    /* d = nearest course point to (x,z); low = lowest course point within horizontal reach (globalMinY if none) */
    function scan(x, z, reach) {
      var best = 1e18, low = 1e18, lim = reach * reach, p, dx, dz, d2;
      for (p = 0; p < PL; p++) {
        dx = x - PX[p]; dz = z - PZ[p]; d2 = dx * dx + dz * dz;
        if (d2 < best) best = d2;
        if (d2 <= lim && PY[p] < low) low = PY[p];
      }
      return { d: Math.sqrt(best), low: low < 1e17 ? low : globalMinY };
    }

    /* placement: candidates on both sides, every object checked for clearance, cap and spacing */
    var acc = [], towers = [], stads = [], bands = [], strips = [], spires = [];
    var step = Math.max(1, Math.floor(PL / 70)), lastOf = [null, null];
    var lat, x, z, isStad, R, sx, sz, s0, s1, avail, capH, h, ok, dxa, dza, n, yk, bh, blue, yaw, col, tw, st;
    for (i = 0; i < PL; i += step) {
      for (side = -1; side <= 1; side += 2) {
        lat = CLEAR + rnd() * 4500;
        x = PX[i] + RX[i] * side * lat; z = PZ[i] + RZ[i] * side * lat;
        isStad = stads.length < STAD_MAX && rnd() < 0.1;
        if (isStad) { R = 1800 + rnd() * 800; sx = R; sz = R; }
        else {
          if (towers.length >= TOWER_MAX) continue;
          sx = 500 + rnd() * 600; sz = 500 + rnd() * 600; R = 0.5 * Math.sqrt(sx * sx + sz * sz);
        }
        s0 = scan(x, z, 0);
        if (s0.d < CLEAR + R || s0.d > ZONE_MAX) continue;
        s1 = scan(x, z, s0.d + REACH_PAD);
        avail = s1.low - CEIL_GAP - FLOOR_Y;
        if (avail < MIN_AVAIL) continue;
        capH = Math.min(ABS_CAP, avail);
        ok = true;
        for (a = 0; a < acc.length; a++) {
          dxa = x - acc[a].x; dza = z - acc[a].z;
          if (Math.sqrt(dxa * dxa + dza * dza) < 1.2 * (R + acc[a].R)) { ok = false; break; }
        }
        if (!ok) continue;
        if (isStad) {
          h = Math.min(capH - TOWER_TOP_GAP, 900 + rnd() * 500);
          if (h < 300) continue;
          acc.push({ x: x, z: z, R: R });
          stads.push({ x: x, z: z, R: R, h: h, blue: rnd() < 0.5 });
          continue;
        }
        h = Math.min(capH - TOWER_TOP_GAP, 1800 + rnd() * 4200);
        if (h < 300) continue;
        acc.push({ x: x, z: z, R: R });
        yaw = rnd() * TAU; blue = rnd() < 0.6;
        col = new T.Color(0x0a0f2c).lerp(new T.Color(0x1a2460), rnd());
        tw = { x: x, z: z, sx: sx, sz: sz, R: R, h: h, capH: capH, yaw: yaw, blue: blue, side: side, col: col };
        towers.push(tw);
        n = 3 + Math.floor(rnd() * 3); bh = 30 + rnd() * 20;
        for (k = 0; k < n; k++) {
          yk = h * (k + 1) / (n + 1);
          if (yk + bh > h - 20 || bands.length >= BAND_MAX) continue;
          bands.push({ x: x, y: yk, z: z, yaw: yaw, sx: sx * 1.02, sz: sz * 1.02, bh: bh, blue: blue });
        }
      }
    }

    /* floor glow avenues: strip between each pair of neighbouring same-side towers, every sample clear of the course */
    function tryStrip(a1, b1) {
      var mx = (a1.x + b1.x) / 2, mz = (a1.z + b1.z) / 2, dx = b1.x - a1.x, dz = b1.z - a1.z;
      var cl = Math.sqrt(dx * dx + dz * dz), L, ux, uz, tt, px, pz, s;
      if (cl < 1) return;
      L = Math.min(3500, Math.max(1500, cl)); ux = dx / cl; uz = dz / cl;
      for (tt = 0; tt <= 4; tt++) {
        px = mx + ux * L * (tt / 4 - 0.5); pz = mz + uz * L * (tt / 4 - 0.5);
        s = scan(px, pz, 0);
        if (s.d < CLEAR + 40 || (tt === 2 && s.d > ZONE_MAX)) return;
      }
      strips.push({ x: mx, z: mz, L: L, yaw: Math.atan2(ux, uz), blue: rnd() < 0.6 });
    }
    var lastSide = [null, null];
    for (j = 0; j < towers.length; j++) {
      var si = towers[j].side < 0 ? 0 : 1, prev = lastSide[si];
      lastSide[si] = towers[j];
      if (prev && strips.length < STRIP_MAX) tryStrip(prev, towers[j]);
    }

    /* antenna spires on the tallest towers that have room under the cap */
    var cands = towers.filter(function (t2) { return t2.capH - t2.h >= SPIRE_MIN + 10; });
    cands.sort(function (p1, p2) { return p2.h - p1.h; });
    for (j = 0; j < Math.min(SPIRE_MAX, cands.length); j++) {
      var sh = Math.min(300 + rnd() * 400, cands[j].capH - cands[j].h - 10);
      spires.push({ x: cands[j].x, y: cands[j].h, z: cands[j].z, sh: sh });
    }

    /* build the meshes: one InstancedMesh per set piece, one Points for beacons */
    var group = new T.Group(), disp = [], alive = true, mat, mat2, geo, im, ring, pmat;
    var _q = new T.Quaternion(), _p = new T.Vector3(), _s = new T.Vector3(), _m = new T.Matrix4(), UP = new T.Vector3(0, 1, 0);
    var BLUE_DIM = new T.Color(0x2ab4ff).multiplyScalar(0.8), ORANGE_DIM = new T.Color(0xff7a1a).multiplyScalar(0.8);
    var BLUE_FULL = new T.Color(0x2ab4ff), ORANGE_FULL = new T.Color(0xff7a1a);
    var BLUE_FLOOR = new T.Color(0x1b3f8a), ORANGE_FLOOR = new T.Color(0x8a3a10);
    function track(o) { disp.push(o); return o; }
    function put(obj, idx, px, py, pz, ry, scx, scy, scz) {
      _q.setFromAxisAngle(UP, ry); _p.set(px, py, pz); _s.set(scx, scy, scz); _m.compose(_p, _q, _s); obj.setMatrixAt(idx, _m);
    }
    function mkIM(g, mt, count) {
      var o = track(new T.InstancedMesh(g, mt, count));
      o.frustumCulled = false; o.castShadow = false; o.receiveShadow = false; group.add(o); return o;
    }
    function done(o) { o.instanceMatrix.needsUpdate = true; if (o.instanceColor) o.instanceColor.needsUpdate = true; }
    function boxGeo() { return track(new T.BoxGeometry(1, 1, 1).translate(0, 0.5, 0)); }

    /* 1. towers */
    if (towers.length) {
      mat = track(new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5, metalness: 0.6 }));
      im = mkIM(boxGeo(), mat, towers.length);
      for (m = 0; m < towers.length; m++) {
        tw = towers[m];
        put(im, m, tw.x, FLOOR_Y, tw.z, tw.yaw, tw.sx, tw.h, tw.sz);
        im.setColorAt(m, tw.col);
      }
      done(im);
    }

    /* 2. window bands */
    if (bands.length) {
      mat = track(new T.MeshBasicMaterial({ color: 0xffffff }));
      im = mkIM(boxGeo(), mat, bands.length);
      for (m = 0; m < bands.length; m++) {
        var bd = bands[m];
        put(im, m, bd.x, FLOOR_Y + bd.y, bd.z, bd.yaw, bd.sx, bd.bh, bd.sz);
        im.setColorAt(m, bd.blue ? BLUE_DIM : ORANGE_DIM);
      }
      done(im);
    }

    /* 3. stadium bowls with glowing rim rings */
    if (stads.length) {
      mat = track(new T.MeshStandardMaterial({ color: 0x141a40, roughness: 0.9, metalness: 0.1, side: T.DoubleSide }));
      geo = track(new T.CylinderGeometry(1, 0.8, 1, 24, 1, true).translate(0, 0.5, 0));
      im = mkIM(geo, mat, stads.length);
      mat2 = track(new T.MeshBasicMaterial({ color: 0xffffff }));
      geo = track(new T.TorusGeometry(1, 0.012, 6, 48).rotateX(PI / 2));
      ring = mkIM(geo, mat2, stads.length);
      for (m = 0; m < stads.length; m++) {
        st = stads[m];
        put(im, m, st.x, FLOOR_Y, st.z, 0, st.R, st.h, st.R);
        put(ring, m, st.x, FLOOR_Y + st.h, st.z, 0, st.R, st.R, st.R);
        ring.setColorAt(m, st.blue ? BLUE_FULL : ORANGE_FULL);
      }
      done(im); done(ring);
    }

    /* 4. rooftop beacons: one point per tower, 40 above the roof (always under the cap), pulsed by one callback */
    if (towers.length) {
      var bpos = new Float32Array(towers.length * 3), bcol = new Float32Array(towers.length * 3);
      for (m = 0; m < towers.length; m++) {
        tw = towers[m];
        bpos[m * 3] = tw.x; bpos[m * 3 + 1] = FLOOR_Y + tw.h + 40; bpos[m * 3 + 2] = tw.z;
        bcol.set(tw.blue ? [0.7, 0.92, 1.0] : [1.0, 0.55, 0.2], m * 3);
      }
      geo = track(new T.BufferGeometry());
      geo.setAttribute('position', new T.BufferAttribute(bpos, 3));
      geo.setAttribute('color', new T.BufferAttribute(bcol, 3));
      pmat = track(new T.PointsMaterial({ size: 220, vertexColors: true, transparent: true, opacity: 0.8, depthWrite: false, blending: T.AdditiveBlending, sizeAttenuation: true, fog: false }));
      var pts = new T.Points(geo, pmat);
      pts.frustumCulled = false;
      group.add(pts);
      if (typeof ctx.addAnimated === 'function') {
        ctx.addAnimated(function (tm) { if (!alive) return; pmat.opacity = 0.65 + 0.15 * Math.sin((+tm || 0) * 1.7); });
      }
    }

    /* 5. antenna spires */
    if (spires.length) {
      mat = track(new T.MeshStandardMaterial({ color: 0x1a2460, roughness: 0.5, metalness: 0.6 }));
      geo = track(new T.CylinderGeometry(0.15, 1, 1, 6).translate(0, 0.5, 0));
      im = mkIM(geo, mat, spires.length);
      for (m = 0; m < spires.length; m++) {
        var sp = spires[m];
        put(im, m, sp.x, FLOOR_Y + sp.y, sp.z, 0, 40, sp.sh, 40);
      }
      done(im);
    }

    /* 6. floor glow avenues, flat on the floor plane 6 units up, polygon offset to avoid z-fighting */
    if (strips.length) {
      mat = track(new T.MeshBasicMaterial({ color: 0xffffff, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
      geo = track(new T.PlaneGeometry(1, 1).rotateX(-PI / 2));
      im = mkIM(geo, mat, strips.length);
      for (m = 0; m < strips.length; m++) {
        var sg = strips[m];
        put(im, m, sg.x, FLOOR_Y + 6, sg.z, sg.yaw, 80, 1, sg.L);
        im.setColorAt(m, sg.blue ? BLUE_FLOOR : ORANGE_FLOOR);
      }
      done(im);
    }

    ctx.add(group);

    return function () {
      alive = false;
      try { if (group.parent) group.parent.remove(group); } catch (e) {}
      for (var z2 = 0; z2 < disp.length; z2++) { try { disp[z2].dispose(); } catch (e) {} }
      disp.length = 0; acc.length = 0; towers.length = 0; stads.length = 0; bands.length = 0; strips.length = 0; spires.length = 0;
    };
  }
})();
