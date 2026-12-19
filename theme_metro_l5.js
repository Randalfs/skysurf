/* NEON METROPOLIS - detail layer 5: cohesion, light and ground cover.
   Wraps the base 'metro' theme (theme_metro.js) and, when present, layers 1-3 (it only needs the base to be registered).
   - ramp: a richer procedural wet-asphalt surface (seamless 256px tile): albedo with pebble grain and puddle patches,
     a normal map from the same height field, and a roughness map (dry grit vs glossy puddles). The neon lane grid keeps the
     base positions (magenta every 64px, cyan every 64px, dashed centre stripe), so the base emissive map still lines up.
   - light: brighter, more saturated hyperreal night (sky lift, hemi and sun up, bloom a touch cleaner, lighter haze)
   - ground cover: dense junk-yard and loading-dock clusters (containers, cement bags, tyres, cones, crates, barrels,
     tanks, a water tower) with neon glow pools on the tarmac, plus a row of mid-rise frontages with shop shutters and
     neon signs facing the course. All built as clusters, not sparse scatter.
   Models come from nature/pack_metro.js and nature/pack_metro_l2.js through NatureKit.geometry (shared and cached, so
   they are never disposed here). Keep-out: every placed instance (footprint included) sits at least KEEP units (XZ)
   from the course, which is sampled every ~40 units, so nothing is within 2600 units laterally of the run. Everything
   sits on the ground plane under the run (path y - 2200) and stays below the flight band, so nothing hovers over the track.
   No shadows, no noClear, no per-frame allocation. Draw calls: one InstancedMesh per (model, path chunk), about 50 at most.
   Everything created here is disposed on teardown. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'metro') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d0 = orig.call(this, ctx), d5 = null;
    try { d5 = build(ctx); } catch (e) { console.error('metro l5', e); }
    return function () {
      try { if (typeof d0 === 'function') d0(); } catch (e) {}
      try { if (typeof d5 === 'function') d5(); } catch (e) {}
    };
  };

  var TAU = 2 * Math.PI, PI = Math.PI, DROP = 2200, KEEP = 2700, FAR = 26000, CH = 3, PACK = 'metro', PACK2 = 'metro_l2';

  function call(ctx, name) {
    var a = Array.prototype.slice.call(arguments, 2);
    try { if (ctx && typeof ctx[name] === 'function') return ctx[name].apply(ctx, a); } catch (e) {}
  }
  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function cv(w, h) {
    try { var c = document.createElement('canvas'); c.width = w; c.height = h; var g = c.getContext('2d'); return g ? { c: c, g: g } : null; } catch (e) { return null; }
  }

  /* wet asphalt: albedo, normal and roughness from one periodic height field (tiles seamlessly) */
  function rampMaps(rnd) {
    var n = 256, W = n, h = new Float32Array(n * n), rough = new Float32Array(n * n), wetA = new Float32Array(n * n), x, y, k;
    for (y = 0; y < n; y++) for (x = 0; x < n; x++) {
      k = y * n + x;
      var f1 = 0.5 * Math.sin(TAU * (2 * x + 3 * y) / n) + 0.35 * Math.cos(TAU * (5 * x - 2 * y) / n + 1.1) + 0.18 * Math.sin(TAU * (11 * x + 7 * y) / n + 0.3);
      var f2 = Math.sin(TAU * (x + 2 * y) / n) + Math.cos(TAU * (3 * x - y) / n + 2.0);      /* puddle field, -2..2 */
      var w = clamp((f2 - 1.1) * 2.2, 0, 1), gr = rnd() - 0.5;
      wetA[k] = w;
      h[k] = 0.5 + 0.05 * f1 + 0.07 * gr - 0.12 * w + (rnd() < 0.01 ? 0.12 : 0);      /* pebbles pop out of the grit */
      rough[k] = clamp((0.36 + 0.07 * f1 + 0.08 * gr) * (1 - w) + 0.07 * w, 0, 1);
    }
    var A = cv(W, W), N = cv(W, W), R = cv(W, W);
    if (!A || !N || !R) return null;
    var ia = A.g.createImageData(W, W), inn = N.g.createImageData(W, W), ir = R.g.createImageData(W, W);
    var da = ia.data, dn = inn.data, dr = ir.data;
    for (y = 0; y < n; y++) for (x = 0; x < n; x++) {
      k = y * n + x; var o = k * 4, w2 = wetA[k], hv = h[k];
      var lum = 26 + 14 * (hv - 0.5) * 4 + (rnd() - 0.5) * 6;                          /* dark violet grit */
      var r = lum * (1 - w2) + 10 * w2, g = (lum - 2) * (1 - w2) + 22 * w2, b = (lum + 18) * (1 - w2) + 40 * w2;
      r += 14 * w2 * 0.35; b += 10 * w2 * 0.35;                                         /* puddles pick up a little neon */
      da[o] = clamp(r, 0, 255); da[o + 1] = clamp(g, 0, 255); da[o + 2] = clamp(b, 0, 255); da[o + 3] = 255;
      dr[o] = dr[o + 1] = dr[o + 2] = clamp(rough[k], 0, 1) * 255; dr[o + 3] = 255;
      var xl = h[y * n + ((x - 1 + n) % n)], xr = h[y * n + ((x + 1) % n)];
      var yu = h[((y - 1 + n) % n) * n + x], yd = h[((y + 1) % n) * n + x];
      var nx = (xl - xr) * 3.0, ny = (yu - yd) * 3.0, nz = 1, l = Math.sqrt(nx * nx + ny * ny + nz * nz);
      dn[o] = ((nx / l) * 0.5 + 0.5) * 255; dn[o + 1] = ((ny / l) * 0.5 + 0.5) * 255; dn[o + 2] = ((nz / l) * 0.5 + 0.5) * 255; dn[o + 3] = 255;
    }
    A.g.putImageData(ia, 0, 0); N.g.putImageData(inn, 0, 0); R.g.putImageData(ir, 0, 0);
    /* neon lane grid on top, same positions as the base theme (so its emissive map still lines up) */
    var g2 = A.g, q;
    for (q = 0; q < 4; q++) {
      var yy = q * 64 + 32, xx = q * 64 + 32;
      g2.fillStyle = 'rgba(255,79,216,0.12)'; g2.fillRect(0, yy - 5, W, 10);
      g2.fillStyle = 'rgba(255,79,216,0.46)'; g2.fillRect(0, yy - 2, W, 4);
      g2.fillStyle = 'rgba(57,243,255,0.08)'; g2.fillRect(xx - 4, 0, 8, W);
      g2.fillStyle = 'rgba(57,243,255,0.26)'; g2.fillRect(xx - 1, 0, 2, W);
    }
    for (q = 0; q < 8; q++) { g2.fillStyle = 'rgba(230,250,255,0.5)'; g2.fillRect(124, q * 32 + 4, 8, 16); }
    return { albedo: A.c, normal: N.c, rough: R.c };
  }

  function build(ctx) {
    var T = ctx.THREE || window.THREE, NK = window.NatureKit, NP_ = window.NaturePacks || {}, AR = ctx.path || [], NP = AR.length;
    if (!T || !NK || !NP_[PACK] || NP < 12) return null;
    var rnd = prng(5511), own = [], meshes = [], buckets = {}, order = [], pools = [], groups = [], alive = true, fr = 0, i, j, c, k;
    function keep(o) { own.push(o); return o; }

    /* ---------- ramp: procedural wet asphalt with normal and roughness, neon grid kept in place */
    /* the base theme's emissive lane grid uses the ramp's UV repeat; the new albedo/normal/roughness maps must match it */
    var rm = ctx.rampMat, rampRef = rm && rm.emissiveMap && rm.emissiveMap.repeat ? rm.emissiveMap : (rm && rm.map && rm.map.repeat ? rm.map : null);
    var rt = rampMaps(prng(91));
    if (rt) call(ctx, 'setRampMaps', { map: rt.albedo, normalMap: rt.normal, roughnessMap: rt.rough, normalScale: [0.7, 0.7] });
    if (rm && rampRef) {
      [rm.map, rm.normalMap, rm.roughnessMap].forEach(function (t) {
        if (t && t.repeat && t !== rampRef) { t.repeat.copy(rampRef.repeat); t.offset.copy(rampRef.offset); t.needsUpdate = true; }
      });
    }
    if (rm) { try { rm.roughness = 1.0; rm.metalness = 0.2; rm.needsUpdate = true; } catch (e) {} }

    /* ---------- light: brighter, clearer hyperreal night with a cleaner bloom and less murk */
    call(ctx, 'setSky', [0.03, 0.022, 0.085], [0.25, 0.09, 0.34], [0.05, 0.15, 0.23], 1.2);
    call(ctx, 'setLights', { hemi: 1.7, sun: 1.25, sunColor: 0xffb8ee, hemiSky: 0x8c74ff, hemiGround: 0x1d6e86 });
    call(ctx, 'setTone', 1.08, 'aces');
    call(ctx, 'setPost', { bloom: 1.15, bloomThreshold: 0.7, saturation: 1.16, contrast: 1.06, exposure: 1.06, vignette: 0.3, lift: [0.03, 0.02, 0.05] });
    if (ctx.fog) { try { ctx.fog.near = 3200; } catch (e) {} }

    /* ---------- shared materials and the glow-pool texture */
    var matStd = keep(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.58, metalness: 0.22, envMapIntensity: 1.1, emissive: 0x1b1333, emissiveIntensity: 0.6 }));
    var matSign = keep(new T.MeshBasicMaterial({ vertexColors: true }));
    var poolCv = cv(128, 128), poolTex = null, matPool = null, poolGeo = keep(new T.PlaneGeometry(1, 1));
    if (poolCv) {
      var gr = poolCv.g.createRadialGradient(64, 64, 0, 64, 64, 64);
      gr.addColorStop(0, 'rgba(255,255,255,0.9)'); gr.addColorStop(0.45, 'rgba(255,255,255,0.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      poolCv.g.fillStyle = gr; poolCv.g.fillRect(0, 0, 128, 128);
      poolTex = keep(new T.CanvasTexture(poolCv.c));
      matPool = keep(new T.MeshBasicMaterial({ map: poolTex, transparent: true, depthWrite: false, blending: T.AdditiveBlending, opacity: 0.85, fog: true }));
    }

    /* ---------- course samples: every ~40 units along the polyline, so the keep-out is not just a check on path points */
    var S = [];
    for (k = 0; k < NP - 1; k++) {
      var a = AR[k].p, b = AR[k + 1].p, dx = b[0] - a[0], dz = b[2] - a[2], len = Math.sqrt(dx * dx + dz * dz), n = Math.max(1, Math.ceil(len / 40));
      for (j = 0; j < n; j++) S.push(a[0] + dx * j / n, a[2] + dz * j / n);
    }
    S.push(AR[NP - 1].p[0], AR[NP - 1].p[2]);
    var PXs = new Float64Array(NP), PZs = new Float64Array(NP);
    for (i = 0; i < NP; i++) { PXs[i] = AR[i].p[0]; PZs[i] = AR[i].p[2]; }

    /* true when a footprint of radius r around (x, z) keeps KEEP + r from every sampled course point */
    function clearOf(x, z, r) {
      var lim = KEEP + (r || 0), lim2 = lim * lim;
      for (var q = 0; q < S.length; q += 2) { var dx = S[q] - x, dz = S[q + 1] - z; if (dx * dx + dz * dz < lim2) return false; }
      return true;
    }
    /* nearest path point index (XZ) */
    function nearIdx(x, z) {
      var best = 0, bd = Infinity;
      for (var q = 0; q < NP; q++) { var dx = PXs[q] - x, dz = PZs[q] - z, d = dx * dx + dz * dz; if (d < bd) { bd = d; best = q; } }
      return best;
    }
    function chunkOf(idx) { return Math.min(CH - 1, Math.floor(idx / NP * CH)); }
    /* yaw that turns local +z towards the course from (x, z) */
    function yawToTrack(x, z, idx) { return Math.atan2(AR[idx].p[0] - x, AR[idx].p[2] - z); }
    function pick(list) { var tot = 0, q; for (q = 0; q < list.length; q++) tot += list[q][2]; var r = rnd() * tot; for (q = 0; q < list.length; q++) { r -= list[q][2]; if (r <= 0) return list[q]; } return list[list.length - 1]; }
    function gauss() { var u = rnd() || 1e-6, v = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * v); }

    /* queue one model instance; hgt is the target world height, tint the vertex colour multiplier */
    var dm = new T.Object3D(), cc = new T.Color();
    function put(pack, id, x, y, z, hgt, yaw, tint, idx) {
      var g = NK.geometry(pack, id); if (!g) return false;
      var sc = hgt / Math.max(0.01, g.userData.h);
      /* the whole footprint (not just the centre) must keep KEEP from the course; wide models such as containers need it */
      if (!clearOf(x, z, 0.71 * g.userData.w * sc)) return false;
      var key = pack + '|' + id + '|' + chunkOf(idx), bk = buckets[key];
      if (!bk) { bk = buckets[key] = { pack: pack, id: id, list: [] }; order.push(key); }
      dm.position.set(x, y, z); dm.rotation.set(0, yaw, 0); dm.scale.setScalar(sc); dm.updateMatrix();
      bk.list.push({ m: dm.matrix.clone(), c: tint });
      return true;
    }

    /* ---------- ground cover: junk yards and loading docks, clustered with a few glow pools */
    var YARD = [[PACK, 'metro_shipping_container_a', 3, 150, 210], [PACK, 'metro_cement', 4, 40, 60], [PACK2, 'l2_tire', 3, 60, 72],
                [PACK2, 'l2_cone', 2, 70, 90], [PACK, 'metro_detail_tank_large', 1, 260, 320], [PACK, 'metro_water_tower', 0.4, 480, 600]];
    var DOCK = [[PACK2, 'l2_crate', 4, 80, 100], [PACK2, 'l2_barrel', 4, 90, 110], [PACK, 'metro_cement', 3, 40, 60],
                [PACK2, 'l2_cone', 2, 70, 90], [PACK2, 'l2_tire', 2, 60, 72]];
    var POOL_COL = [[1.0, 0.3, 0.85], [0.25, 0.95, 1.0], [1.0, 0.6, 0.25]];
    for (c = 0; c < 56; c++) {
      var idx = (rnd() * NP) | 0, pt = AR[idx], side = rnd() < 0.5 ? -1 : 1, L = 3000 + Math.pow(rnd(), 1.1) * 3600;
      var cx = pt.p[0] + pt.r[0] * side * L, cz = pt.p[2] + pt.r[2] * side * L;
      if (!clearOf(cx, cz, 300)) continue;
      var yard = rnd() < 0.55, R = yard ? 260 + rnd() * 260 : 160 + rnd() * 140, N = yard ? 9 + ((rnd() * 6) | 0) : 6 + ((rnd() * 5) | 0);
      var list = yard ? YARD : DOCK, placedN = 0;
      for (j = 0; j < N; j++) {
        var x = cx + gauss() * R * 0.5, z = cz + gauss() * R * 0.5;
        var ni = nearIdx(x, z), it = pick(list), hh = it[3] + rnd() * (it[4] - it[3]), t = 0.85 + rnd() * 0.18;
        if (put(it[0], it[1], x, AR[ni].p[1] - DROP, z, hh, rnd() * TAU, [t, t * 0.98, Math.min(1, t * 1.05)], ni)) placedN++;
      }
      if (placedN >= 3 && rnd() < (yard ? 0.7 : 0.4) && matPool && clearOf(cx, cz, R * 1.3)) {
        pools.push({ x: cx, y: pt.p[1] - DROP + 6, z: cz, s: R * 2.6, c: POOL_COL[(rnd() * POOL_COL.length) | 0], idx: idx });
      }
    }

    /* ---------- mid-distance frontages: a row of mid-rise blocks along the course, shop shutters and neon signs in front */
    var BLOCKS = [[PACK, 'metro_lo_b', 3, 600, 900], [PACK, 'metro_lo_h', 3, 500, 800], [PACK, 'metro_h', 2, 350, 520]];
    var SIGNS = ['metro_sign_beer', 'metro_sign_food', 'metro_sign_open_chunky', 'metro_sign_club', 'metro_sign_gunshop'];
    var SIGN_COL = [[1.7, 0.5, 1.4], [1.7, 1.1, 0.45], [0.45, 1.5, 1.7], [1.6, 0.4, 1.2], [0.5, 1.6, 0.95]];
    for (c = 0; c < 14; c++) {
      var fi = (rnd() * NP) | 0, fp = AR[fi], fs = rnd() < 0.5 ? -1 : 1, FL = 3300 + rnd() * 2400;
      var fcx = fp.p[0] + fp.r[0] * fs * FL, fcz = fp.p[2] + fp.r[2] * fs * FL;
      if (!clearOf(fcx, fcz, 300)) continue;
      var rowYaw = -fp.th, ybase = fp.p[1] - DROP;
      for (k = 0; k < 5; k++) {
        var a2 = (k - 2) * 360 + (rnd() - 0.5) * 40;
        var bx = fcx + fp.f[0] * a2, bz = fcz + fp.f[2] * a2;
        if (!clearOf(bx, bz, 260)) continue;
        var bl = pick(BLOCKS), bhh = bl[3] + rnd() * (bl[4] - bl[3]);
        var bg = NK.geometry(bl[0], bl[1]), wallD = bg ? 0.5 * bg.userData.w * (bhh / bg.userData.h) : 120;   /* half-width: fronts sit on the wall, not in the air */
        put(bl[0], bl[1], bx, ybase, bz, bhh, rowYaw + (rnd() - 0.5) * 0.08, [0.9, 0.92, 1.0], fi);
        /* shop front: shutter at ground level on the course-facing wall, a sign above it, both turned to face the course */
        var sx = bx - fp.r[0] * fs * (wallD + 12), sz = bz - fp.r[2] * fs * (wallD + 12);
        var ni2 = nearIdx(sx, sz);
        put(PACK, 'metro_rollershutter', sx, AR[ni2].p[1] - DROP, sz, 90, yawToTrack(sx, sz, ni2), [0.9, 0.9, 1.0], ni2);
        if (rnd() < 0.6) {
          var sg = (rnd() * SIGNS.length) | 0, sxx = bx - fp.r[0] * fs * (wallD + 24), szz = bz - fp.r[2] * fs * (wallD + 24);
          var ni3 = nearIdx(sxx, szz);
          put(PACK, SIGNS[sg], sxx, AR[ni3].p[1] - DROP + 420 + rnd() * 120, szz, 200 + rnd() * 60, yawToTrack(sxx, szz, ni3), SIGN_COL[sg], ni3);
        }
      }
    }

    /* ---------- one InstancedMesh per (model, chunk); signs use the unlit material so they bloom */
    for (k = 0; k < order.length; k++) {
      var bk = buckets[order[k]], g = NK.geometry(bk.pack, bk.id), n = bk.list.length;
      if (!g || !n) continue;
      var isSign = /^metro_sign/.test(bk.id), im = new T.InstancedMesh(g, isSign ? matSign : matStd, n), q;
      for (q = 0; q < n; q++) {
        im.setMatrixAt(q, bk.list[q].m);
        var cl = bk.list[q].c; cc.setRGB(cl[0], cl[1], cl[2]); im.setColorAt(q, cc);
      }
      im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.computeBoundingSphere(); im.castShadow = false; im.receiveShadow = false; im.matrixAutoUpdate = false; im.updateMatrix();
      im.frustumCulled = true;
      call(ctx, 'add', im); meshes.push(im);
      groups.push({ m: im, c: im.boundingSphere.center, r: im.boundingSphere.radius });
    }

    /* ---------- glow pools: flat additive discs lying on the tarmac (one InstancedMesh) */
    if (pools.length && matPool) {
      var pim = new T.InstancedMesh(poolGeo, matPool, pools.length);
      for (k = 0; k < pools.length; k++) {
        var pl = pools[k];
        dm.position.set(pl.x, pl.y, pl.z); dm.rotation.set(-PI / 2, 0, 0); dm.scale.set(pl.s, pl.s, 1); dm.updateMatrix();
        pim.setMatrixAt(k, dm.matrix);
        cc.setRGB(pl.c[0], pl.c[1], pl.c[2]); pim.setColorAt(k, cc);
      }
      pim.instanceMatrix.needsUpdate = true; if (pim.instanceColor) pim.instanceColor.needsUpdate = true;
      pim.computeBoundingSphere(); pim.castShadow = false; pim.receiveShadow = false; pim.matrixAutoUpdate = false; pim.updateMatrix();
      call(ctx, 'add', pim); meshes.push(pim);
      groups.push({ m: pim, c: pim.boundingSphere.center, r: pim.boundingSphere.radius });
    }

    /* distance cull every 12 frames, like NatureKit (no per-frame allocation) */
    call(ctx, 'addAnimated', function () {
      if (!alive || (fr++ % 12) !== 0 || !ctx.camera) return;
      var p = ctx.camera.position;
      for (var gi = 0; gi < groups.length; gi++) { var gp = groups[gi]; gp.m.visible = gp.c.distanceTo(p) - gp.r < FAR; }
    });

    return function () {
      alive = false;
      meshes.forEach(function (im) { try { if (im.parent) im.parent.remove(im); im.dispose(); } catch (e) {} });
      meshes.length = 0; groups.length = 0;
      own.forEach(function (o) { try { if (o && o.dispose) o.dispose(); } catch (e) {} });
      own.length = 0;
      buckets = {}; order.length = 0; pools.length = 0;
      /* NatureKit geometries are shared and cached, so they are not disposed here */
    };
  }
})();
