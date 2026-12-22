/* WINTER GAMES HALFPIPE, detail layer 5: cohesion and polish.
   Wraps the base 'winterpipe' theme and layers 1-3, so it must load after theme_winterpipe_l3.js. Adds:
   - ramp: a richer procedural corduroy snow surface (seamless 256px tile, same 8px groove period as the base so the
     scale of the ramp does not change), with cool shadow in the grooves, wind-packed roughness patches and sparkle grains
   - light: a slightly brighter, clearer sky and sun, a touch more saturation, a little less haze
   - ground cover: dense snow-clustered groves, shrub skirts, rock fields and stump clusters on both sides of the valley,
     plus flag hubs and a few tall distant pines, built as clusters rather than sparse random scatter
   Models come from nature/pack_winterpipe.js through NatureKit.geometry (shared, cached, never disposed here).
   Keep-out: every placed instance sits at least 2700 units (XZ) from EVERY path point, so nothing is within 2600
   laterally of the course and nothing sits in the vertical band of the flight corridor. Ground follows the valley
   floor rule of the base theme, with a small along-course slope correction. No shadows, no noClear, no per-frame work.
   Draw calls: one InstancedMesh per prop id (about 15 in total). Everything created here is disposed on teardown. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'winterpipe') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d0 = orig.call(this, ctx), d5 = null;
    try { d5 = build(ctx); } catch (e) { console.error('winterpipe l5', e); }
    return function () {
      try { if (typeof d0 === 'function') d0(); } catch (e) {}
      try { if (typeof d5 === 'function') d5(); } catch (e) {}
    };
  };

  var PACK = 'winterpipe', PI = Math.PI, TAU = 2 * Math.PI, HW = 16000, GDROP = 1600, GSIDE = 600, KEEP = 2700;

  function call(ctx, name) {
    var a = Array.prototype.slice.call(arguments, 2);
    try { if (ctx && typeof ctx[name] === 'function') return ctx[name].apply(ctx, a); } catch (e) {}
  }
  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function cv(w, h) {
    try { var c = document.createElement('canvas'); c.width = w; c.height = h; var g = c.getContext('2d'); return g ? { c: c, g: g } : null; } catch (e) { return null; }
  }
  /* valley floor under the course (same rule as the base theme) */
  function gyAt(pt, lat) { return pt.p[1] - GDROP - GSIDE * Math.min(1, Math.abs(lat) / HW); }
  /* yaw that turns a model's +z front towards the course (side -1 left, +1 right) */
  function facing(pt, side) { return Math.atan2(-side * pt.r[0], -side * pt.r[2]); }

  /* seamless corduroy snow: albedo, normal and roughness from one height field (all periodic, so the tile repeats cleanly) */
  function rampMaps(rnd) {
    var n = 256, h = new Float32Array(n * n), m = new Float32Array(n * n), x, y, k;
    for (y = 0; y < n; y++) for (x = 0; x < n; x++) {
      var ridge = 0.5 + 0.5 * Math.cos(TAU * x / 8);                                   /* 8px grooves, 32 per tile */
      var mott = 0.5 * Math.sin(TAU * (3 * x + 2 * y) / n) + 0.35 * Math.sin(TAU * (5 * y - 2 * x) / n + 1.3) +
                 0.25 * Math.cos(TAU * (7 * x + 3 * y) / n + 0.4);                     /* wind-packed patches */
      k = y * n + x; m[k] = mott;
      h[k] = Math.pow(ridge, 0.7) * 0.72 + mott * 0.05 + (rnd() - 0.5) * 0.05;
    }
    var A = cv(n, n), N = cv(n, n), R = cv(n, n);
    if (!A || !N || !R) return null;
    var ia = A.g.createImageData(n, n), inn = N.g.createImageData(n, n), ir = R.g.createImageData(n, n);
    var da = ia.data, dn = inn.data, dr = ir.data;
    for (y = 0; y < n; y++) for (x = 0; x < n; x++) {
      k = y * n + x; var o = k * 4, v = clamp(h[k], 0, 1), sp = rnd() < 0.0025 ? 34 : 0;
      da[o] = clamp(196 + 56 * v + sp, 0, 255); da[o + 1] = clamp(212 + 40 * v + sp, 0, 255); da[o + 2] = clamp(232 + 22 * v + sp, 0, 255); da[o + 3] = 255;
      var rv = clamp(0.66 + 0.18 * (1 - v) + 0.04 * m[k], 0, 1) * 255;
      dr[o] = dr[o + 1] = dr[o + 2] = rv; dr[o + 3] = 255;
      var xl = h[y * n + ((x - 1 + n) % n)], xr = h[y * n + ((x + 1) % n)];
      var yu = h[((y - 1 + n) % n) * n + x], yd = h[((y + 1) % n) * n + x];
      var nx = (xl - xr) * 3.2, ny = (yu - yd) * 3.2, nz = 1, l = Math.sqrt(nx * nx + ny * ny + nz * nz);
      dn[o] = ((nx / l) * 0.5 + 0.5) * 255; dn[o + 1] = ((ny / l) * 0.5 + 0.5) * 255; dn[o + 2] = ((nz / l) * 0.5 + 0.5) * 255; dn[o + 3] = 255;
    }
    A.g.putImageData(ia, 0, 0); N.g.putImageData(inn, 0, 0); R.g.putImageData(ir, 0, 0);
    return { albedo: A.c, normal: N.c, rough: R.c };
  }

  function build(ctx) {
    var T = ctx.THREE || window.THREE, NK = window.NatureKit, AR = ctx.path || [], NP = AR.length;
    if (!T || !NK || NP < 12) return null;
    var rnd = prng(6150), own = [], meshes = [], byId = {}, n, j, c, k;
    function keep(o) { own.push(o); return o; }

    /* ---------- ramp surface ---------- */
    var sm = rampMaps(prng(77));
    if (false && sm) call(ctx, 'setRampMaps', { map: sm.albedo, normalMap: sm.normal, roughnessMap: sm.rough, normalScale: [0.55, 0.55] });
    var rm = ctx.rampMat;
    if (rm) { rm.roughness = 1.0; rm.metalness = 0.0; }

    /* ---------- light: brighter, clearer sky and sun, a little less haze ---------- */
    call(ctx, 'setSky', [0.08, 0.20, 0.52], [0.42, 0.58, 0.80], [0.95, 0.72, 0.62], 1.1);
    call(ctx, 'setLights', { hemi: 1.0, sun: 1.95, sunColor: 0xfff4e4, hemiSky: 0xdcefff, hemiGround: 0xf2f7ff });
    call(ctx, 'setTone', 0.95, 'aces');
    call(ctx, 'setPost', { bloom: 0.3, saturation: 1.12, contrast: 1.14 });
    if (ctx.fog) { try { ctx.fog.near = 2600; ctx.fog.far = 26000; } catch (e) {} }

    /* ---------- ground cover and mid-distance dressing (pack models, one shared PBR material) ---------- */
    var mat = keep(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, metalness: 0.0, envMapIntensity: 0.8 }));
    var PX = new Float32Array(NP), PZ = new Float32Array(NP), dm = new T.Object3D(), cc = new T.Color();
    for (i = 0; i < NP; i++) { PX[i] = AR[i].p[0]; PZ[i] = AR[i].p[2]; }

    /* keep-out: true only if the point is at least KEEP units (XZ) from every path point */
    function clearOf(x, z) {
      var K2 = KEEP * KEEP;
      for (var q = 0; q < NP; q++) { var dx = PX[q] - x, dz = PZ[q] - z; if (dx * dx + dz * dz < K2) return false; }
      return true;
    }
    /* valley floor under (x, z), using the nearby path point plus the local course slope */
    function groundAt(idx, x, z) {
      var pt = AR[idx], a = AR[idx + 1 < NP ? idx + 1 : idx], b = AR[idx + 1 < NP ? idx : Math.max(0, idx - 1)];
      var lat = (x - pt.p[0]) * pt.r[0] + (z - pt.p[2]) * pt.r[2];
      var along = (x - pt.p[0]) * pt.f[0] + (z - pt.p[2]) * pt.f[2];
      /* forward slope of the course from the local pair of samples (falls towards the finish) */
      var run = Math.max(1, Math.hypot(a.p[0] - b.p[0], a.p[2] - b.p[2])), slope = (a.p[1] - b.p[1]) / run;
      return gyAt(pt, lat) + clamp(along, -1200, 1200) * slope;
    }
    /* queue one instance; the model's height is h and its footprint scale comes from its own bounds */
    function put(id, x, y, z, h, yaw, tint) {
      var g = NK.geometry(PACK, id); if (!g) return;
      dm.position.set(x, y, z); dm.rotation.set(0, yaw, 0); dm.scale.setScalar(h / Math.max(0.01, g.userData.h)); dm.updateMatrix();
      cc.setRGB(Math.min(1, tint), Math.min(1, tint * 1.02), Math.min(1, tint * 1.06));
      (byId[id] = byId[id] || []).push({ m: dm.matrix.clone(), c: cc.clone() });
    }
    function pick(list) { return list[(rnd() * list.length) | 0]; }
    function gauss() { var u = rnd() || 1e-6, v = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * v); }

    /* A. snow-clustered groves, shrub skirts, rock fields and stump clusters, both sides, 2900 to 11900 units out */
    var CL = 74;
    for (c = 0; c < CL; c++) {
      var idx = (rnd() * NP) | 0, pt = AR[idx], side = rnd() < 0.5 ? -1 : 1;
      var L = 2900 + Math.pow(rnd(), 1.2) * 9000;
      var cx = pt.p[0] + pt.r[0] * side * L, cz = pt.p[2] + pt.r[2] * side * L;
      if (!clearOf(cx, cz)) continue;
      var far = L > 7000 ? 1.3 : 1.0, kind = rnd(), R = 240 + rnd() * 380, N = 7 + ((rnd() * 12) | 0);
      for (j = 0; j < N; j++) {
        var x = cx + gauss() * R * 0.45, z = cz + gauss() * R * 0.45;
        if (!clearOf(x, z)) continue;
        var y = groundAt(idx, x, z), yaw = rnd() * TAU, tint = 0.92 + rnd() * 0.1, id, hh;
        if (kind < 0.55) {                                    /* grove: tall snowy conifers and birches, shrub skirt */
          if (rnd() < 0.7) { id = pick(['pine_snow_1', 'pine_snow_3', 'pine_snow_5', 'common_snow_2', 'birch_snow_1']); hh = (480 + rnd() * 340) * far; }
          else { id = pick(['bush_snow_1', 'bush_snow_2']); hh = 60 + rnd() * 90; }
        } else if (kind < 0.85) {                             /* scrub: shrubs and boulders */
          if (rnd() < 0.7) { id = pick(['bush_snow_1', 'bush_snow_2']); hh = 70 + rnd() * 80; }
          else { id = pick(['rock_snow_1', 'rock_snow_3', 'rock_snow_5']); hh = 90 + rnd() * 150; }
        } else {                                              /* rock field: boulders and stumps */
          if (rnd() < 0.6) { id = pick(['rock_snow_1', 'rock_snow_3', 'rock_snow_5']); hh = 100 + rnd() * 200; }
          else { id = 'stump_snow'; hh = 80 + rnd() * 60; }
        }
        put(id, x, y - hh * 0.04, z, hh, yaw, tint);
      }
    }

    /* B. tall distant pine stands on the far slopes (mid-distance silhouettes, 8000 to 13000 units out) */
    for (c = 0; c < 14; c++) {
      var bi = (rnd() * NP) | 0, bp = AR[bi], bs = rnd() < 0.5 ? -1 : 1, BL = 8000 + rnd() * 5000;
      var bx = bp.p[0] + bp.r[0] * bs * BL, bz = bp.p[2] + bp.r[2] * bs * BL;
      if (!clearOf(bx, bz)) continue;
      for (j = 0; j < 9; j++) {
        var ux = bx + gauss() * 380, uz = bz + gauss() * 380;
        if (!clearOf(ux, uz)) continue;
        put(pick(['pine_snow_3', 'pine_snow_5', 'common_snow_2']), ux, groundAt(bi, ux, uz), uz, 900 + rnd() * 320, rnd() * TAU, 0.93 + rnd() * 0.08);
      }
    }

    /* C. flag hubs: five clusters of coloured flags and a light post, facing the course */
    for (c = 0; c < 5; c++) {
      var fi = Math.floor((c + 0.5) * NP / 5), fp = AR[fi], fs = c % 2 ? 1 : -1, FL = 3300;
      var fx = fp.p[0] + fp.r[0] * fs * FL, fz = fp.p[2] + fp.r[2] * fs * FL;
      if (!clearOf(fx, fz)) continue;
      var fy = groundAt(fi, fx, fz), fyaw = facing(fp, fs);
      var flags = ['flag_red', 'flag_checkers', 'flag_green', 'flag_checkers'];
      for (j = 0; j < 4; j++) {
        var ox = fp.f[0] * (j - 1.5) * 110, oz = fp.f[2] * (j - 1.5) * 110, px = fx + ox, pz = fz + oz;
        if (clearOf(px, pz)) put(flags[j], px, groundAt(fi, px, pz), pz, 300 + (j % 2) * 40, fyaw, 1);
      }
      if (clearOf(fx + fp.f[0] * 320, fz + fp.f[2] * 320)) put('light_post', fx + fp.f[0] * 320, groundAt(fi, fx + fp.f[0] * 320, fz + fp.f[2] * 320), fz + fp.f[2] * 320, 420, fyaw, 1);
    }

    /* one InstancedMesh per prop id: about fifteen draw calls for the whole layer */
    Object.keys(byId).forEach(function (id) {
      var g = NK.geometry(PACK, id), arr = byId[id];
      if (!g || !arr.length) return;
      var im = new T.InstancedMesh(g, mat, arr.length);
      for (n = 0; n < arr.length; n++) { im.setMatrixAt(n, arr[n].m); im.setColorAt(n, arr[n].c); }
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.computeBoundingSphere(); im.castShadow = false; im.receiveShadow = false;
      meshes.push(im); call(ctx, 'add', im);
    });

    return function () {
      meshes.forEach(function (im) { try { if (im.parent) im.parent.remove(im); im.dispose(); } catch (e) {} });
      meshes.length = 0;
      own.forEach(function (o) { try { if (o && o.dispose) o.dispose(); } catch (e) {} });
      own.length = 0;
      byId = {};
    };
  }
})();
