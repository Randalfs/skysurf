/* CRYSTAL ASTEROID ARCHIPELAGO, RIGHT FLANK - detail layer L2 for the 'galaxy' theme (Galactic Odyssey).
   Wraps the 'galaxy' ThemePack entry: the base apply (theme_galaxy.js and any earlier layers) runs first, then this
   adds a chain of floating rock islands far out on the RIGHT side of the course, below track level. Each island has
   a rock cap, a dark underside, cyan and amber crystal outcrops, a small dome outpost with a ring of lights, and six
   satellite boulders. It fills the gap between the stage scenery and the horizon spires.
   Placement uses ctx.path only (right vector r, normalised here). Anchors every 36 path points from index 38, lateral
   reach 13000..19000 (step 1500). Accepted only if the footprint (radius 2400) is >= 12000 from every course point,
   on the right side (s >= 3000), and >= 6500 from every other accepted island. Max 14 islands.
   Vertical: island top (local 2600 * S) sits 700..2200 under the lowest course point within 20000 horizontal units,
   and the island bottom stays >= 1500 above the floor plane (lowest path y - 2500). No piece leaves local radius 2400
   or local y 0..2600, so nothing enters the flight space or sits between the camera and the track.
   Seven InstancedMesh draw calls in total, shared geometry and materials, no shadows, no transparency, no additive
   blending, no textures, no external assets, no per-frame work (no ctx.addAnimated). Deterministic PRNG (seed 0x6A22),
   never Math.random. Everything created is listed in 'made' and disposed on teardown.
   Classic script, Three.js r160 global THREE. Procedural only. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'galaxy') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('galaxy l2', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var PI = Math.PI, TAU = 2 * Math.PI, SEED = 0x6A22;
  var FOOT = 2400, ISL_H = 2600, FLAT_TOP = 1500, MAX_ISL = 14;
  var ANCHOR0 = 38, ANCHOR_STEP = 36, ANCHOR_TAIL = 20;
  var LAT_MIN = 13000, LAT_RANGE = 3000, LAT_MAX = 19000, LAT_STEP = 1500;
  var DMIN = 12000, SIDE_MIN = 3000, SPACING = 6500, REACH = 20000;
  var CAP_CLEAR = 700, CAP_JITTER = 1500, FLOOR_CLEAR = 1500, FLOOR_OFF = 2500;
  var K_CAP = 1, K_CRYS = 5, K_AMB = 2, K_SAT = 6, K_LIGHT = 4;

  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  /* Placement: returns [{cx, cz, baseY, S, yaw}], deterministic for a given path. */
  function placeIslands(path, rnd) {
    var PL = path.length, X = [], Y = [], Z = [], RX = [], RZ = [], ok = [], out = [];
    var minY = Infinity, k, a, lat, found, res, topY, S, floorY, j;
    for (k = 0; k < PL; k++) {
      var pt = path[k];
      ok[k] = !!(pt && pt.p);
      if (!ok[k]) continue;
      X[k] = pt.p[0]; Y[k] = pt.p[1]; Z[k] = pt.p[2];
      if (Y[k] < minY) minY = Y[k];
      var rx = pt.r ? pt.r[0] : 0, rz = pt.r ? pt.r[2] : 0, rl = Math.sqrt(rx * rx + rz * rz);
      RX[k] = rl > 1e-6 ? rx / rl : 0; RZ[k] = rl > 1e-6 ? rz / rl : 0;
    }
    if (!isFinite(minY)) return out;
    floorY = minY - FLOOR_OFF;

    /* test a candidate centre: nearest course point, lowest course point in reach, right side check */
    function test(cx, cz) {
      var d2min = Infinity, capMin = Infinity, R2 = REACH * REACH, kk, dx, dz, d2;
      j = -1;
      for (kk = 0; kk < PL; kk++) {
        if (!ok[kk]) continue;
        dx = X[kk] - cx; dz = Z[kk] - cz; d2 = dx * dx + dz * dz;
        if (d2 < d2min) { d2min = d2; j = kk; }
        if (d2 <= R2 && Y[kk] < capMin) capMin = Y[kk];
      }
      if (j < 0 || !isFinite(capMin) || d2min < DMIN * DMIN) return null;
      var s = (cx - X[j]) * RX[j] + (cz - Z[j]) * RZ[j];
      if (s < SIDE_MIN) return null;
      return { cx: cx, cz: cz, capMin: capMin };
    }
    function spaced(c) {
      for (var n = 0; n < out.length; n++) {
        var dx = c.cx - out[n].cx, dz = c.cz - out[n].cz;
        if (dx * dx + dz * dz < SPACING * SPACING) return false;
      }
      return true;
    }

    for (a = ANCHOR0; a < PL - ANCHOR_TAIL && out.length < MAX_ISL; a += ANCHOR_STEP) {
      if (!ok[a] || (RX[a] === 0 && RZ[a] === 0)) continue;
      lat = LAT_MIN + rnd() * LAT_RANGE; found = null;
      while (lat <= LAT_MAX && !found) {
        res = test(X[a] + RX[a] * lat, Z[a] + RZ[a] * lat);
        if (res && spaced(res)) found = res;
        lat += LAT_STEP;
      }
      if (!found) continue;
      /* vertical: island top sits well under the course, bottom stays above the floor */
      topY = found.capMin - CAP_CLEAR - rnd() * CAP_JITTER;
      S = 0.7 + rnd() * 0.3;
      if (topY - ISL_H * S < floorY + FLOOR_CLEAR) S = Math.min(S, (topY - (floorY + FLOOR_CLEAR)) / ISL_H);
      if (S < 0.5) continue;
      out.push({ cx: found.cx, cz: found.cz, baseY: topY - ISL_H * S, S: S, yaw: rnd() * TAU });
    }
    return out;
  }

  function build(ctx) {
    var T = ctx.THREE || window.THREE, path = ctx.path || [];
    if (!T || path.length < 8) return null;
    var rnd = prng(SEED), made = [], group = new T.Group();
    var isl = placeIslands(path, rnd), K = isl.length;

    function teardown() {
      try { if (group.parent) group.parent.remove(group); } catch (e) {}
      made.forEach(function (o) { try { if (o && typeof o.dispose === 'function') o.dispose(); } catch (e) {} });
    }
    if (!K) return teardown;

    function keep(o) { made.push(o); return o; }
    function mat(M, opt) { opt.fog = true; return keep(new M(opt)); }

    var mRock = mat(T.MeshLambertMaterial, { color: 0x1a2250, flatShading: true });
    var mRockDark = mat(T.MeshLambertMaterial, { color: 0x0d1230, flatShading: true });
    var mCyan = mat(T.MeshLambertMaterial, { color: 0x6fd8ff, emissive: 0x1f6f9a, flatShading: true });
    var mAmber = mat(T.MeshLambertMaterial, { color: 0xffb347, emissive: 0x7a4a10, flatShading: true });
    var mMetal = mat(T.MeshLambertMaterial, { color: 0x9aa2ad });
    var mLight = mat(T.MeshBasicMaterial, { color: 0x6fd8ff });

    /* ROCK CAP geometry: icosphere with per-position displacement (same rounded position -> same offset, no cracks) */
    var capGeo = keep(new T.IcosahedronGeometry(1, 2));
    var pos = capGeo.attributes.position, dispMap = {}, vi, x, y, z, d, key;
    for (vi = 0; vi < pos.count; vi++) {
      x = pos.getX(vi); y = pos.getY(vi); z = pos.getZ(vi);
      key = Math.round(x * 1000) + ',' + Math.round(y * 1000) + ',' + Math.round(z * 1000);
      d = dispMap[key];
      if (d === undefined) { d = 0.85 + rnd() * 0.3; dispMap[key] = d; }
      pos.setXYZ(vi, x * d, y * d, z * d); /* unit sphere: scaling the position is displacement along the normal */
    }
    pos.needsUpdate = true;
    capGeo.computeVertexNormals();

    var underGeo = keep(new T.ConeGeometry(1500, 1250, 7));
    underGeo.rotateX(PI);
    var crysGeo = keep(new T.ConeGeometry(110, 800, 5));
    var domeGeo = keep(new T.SphereGeometry(300, 10, 6, 0, TAU, 0, PI / 2));
    var lightGeo = keep(new T.OctahedronGeometry(55, 0));

    function inst(geo, m, max) {
      var im = keep(new T.InstancedMesh(geo, m, max));
      im.castShadow = false; im.receiveShadow = false; im.frustumCulled = false; im.matrixAutoUpdate = false;
      im.count = 0; group.add(im); return im;
    }
    var capIM = inst(capGeo, mRock, K * K_CAP);
    var underIM = inst(underGeo, mRockDark, K * K_CAP);
    var cyanIM = inst(crysGeo, mCyan, K * K_CRYS);
    var ambIM = inst(crysGeo, mAmber, K * K_AMB);
    var domeIM = inst(domeGeo, mMetal, K);
    var satIM = inst(capGeo, mRock, K * K_SAT);
    var lightIM = inst(lightGeo, mLight, K * K_LIGHT);

    /* reused math objects; matrices are built once at build time, nothing per frame */
    var M = new T.Matrix4(), IM = new T.Matrix4(), LM = new T.Matrix4();
    var P3 = new T.Vector3(), S3 = new T.Vector3(), Q = new T.Quaternion(), EU = new T.Euler();
    var ISLE = null;

    function setIsland(I) {
      ISLE = I;
      EU.set(0, I.yaw, 0); Q.setFromEuler(EU);
      P3.set(I.cx, I.baseY, I.cz); S3.set(I.S, I.S, I.S);
      IM.compose(P3, Q, S3);
    }
    function put(im, idx, lx, ly, lz, rx, ry, rz, sx, sy, sz) {
      EU.set(rx, ry, rz); Q.setFromEuler(EU);
      P3.set(lx, ly, lz); S3.set(sx, sy, sz);
      LM.compose(P3, Q, S3);
      M.multiplyMatrices(IM, LM);
      im.setMatrixAt(idx, M);
    }
    function tilt(amp, dir) { return [Math.sin(dir) * amp, 0, Math.cos(dir) * amp]; }

    var n, c, q, s, r, th, t, ang, dx, dz, hs, sc, sz, rad, rot;
    for (n = 0; n < K; n++) {
      setIsland(isl[n]);

      /* 1 rock cap, 2 underside */
      put(capIM, n, 0, 1300, 0, 0, 0, 0, 1700, 420, 1700);
      put(underIM, n, 0, 650, 0, 0, 0, 0, 1, 1, 1);

      /* 3 cyan crystals: radius 300..1100, bases on the flat top, tilt up to 0.3 rad, height scale 0.6..1.25 */
      for (c = 0; c < K_CRYS; c++) {
        r = 300 + rnd() * 800; th = rnd() * TAU; hs = 0.6 + rnd() * 0.65;
        t = tilt(rnd() * 0.3, rnd() * TAU);
        put(cyanIM, n * K_CRYS + c, Math.cos(th) * r, FLAT_TOP + 400 * hs, Math.sin(th) * r, t[0], th, t[2], 1, hs, 1);
      }

      /* 4 amber crystals: radius 400..1200, scale 0.5..0.9 */
      for (c = 0; c < K_AMB; c++) {
        r = 400 + rnd() * 800; th = rnd() * TAU; sc = 0.5 + rnd() * 0.4;
        t = tilt(rnd() * 0.3, rnd() * TAU);
        put(ambIM, n * K_AMB + c, Math.cos(th) * r, FLAT_TOP + 400 * sc, Math.sin(th) * r, t[0], th, t[2], sc, sc, sc);
      }

      /* 5 dome outpost: hemisphere at radius 0..500 */
      r = rnd() * 500; th = rnd() * TAU; dx = Math.cos(th) * r; dz = Math.sin(th) * r;
      put(domeIM, n, dx, 1480, dz, 0, 0, 0, 1, 1, 1);

      /* 7 outpost lights: ring of radius 380 around the dome */
      ang = rnd() * TAU;
      for (q = 0; q < K_LIGHT; q++) {
        t = ang + q * PI / 2;
        put(lightIM, n * K_LIGHT + q, dx + Math.cos(t) * 380, 1560, dz + Math.sin(t) * 380, 0, 0, 0, 1, 1, 1);
      }

      /* 6 satellite boulders: radius 1800..(2400 - 1.15 * scale), local y 500..1900 */
      for (s = 0; s < K_SAT; s++) {
        sz = 120 + rnd() * 200;
        rad = 1800 + rnd() * Math.max(0, FOOT - 1.15 * sz - 1800);
        th = rnd() * TAU;
        rot = [rnd() * TAU, rnd() * TAU, rnd() * TAU];
        put(satIM, n * K_SAT + s, Math.cos(th) * rad, 500 + rnd() * 1400, Math.sin(th) * rad,
          rot[0], rot[1], rot[2], sz, sz * 0.7, sz);
      }
    }

    capIM.count = K * K_CAP; underIM.count = K * K_CAP;
    cyanIM.count = K * K_CRYS; ambIM.count = K * K_AMB;
    domeIM.count = K; satIM.count = K * K_SAT; lightIM.count = K * K_LIGHT;
    [capIM, underIM, cyanIM, ambIM, domeIM, satIM, lightIM].forEach(function (im) { im.instanceMatrix.needsUpdate = true; });

    if (typeof ctx.add === 'function') ctx.add(group); else ctx.scene.add(group);
    return teardown;
  }
})();
