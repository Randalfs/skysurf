/* COASTAL CLIFFS - detail layer 5: cohesion and polish.
   Wraps the whole 'coast' chain (theme_coast.js and layers 1-3) and runs after it, so the settings here win:
   - light rig: a brighter, more saturated midday sky with a warmer sun and a cooler, readable hemisphere fill
   - ramp stone: new sun-bleached limestone albedo with bedding and grit, a fine normal map and a roughness map,
     all procedural canvases (ctx.setRampMaps owns and disposes them)
   - ground cover: about 120 tight clusters of mixed grass, flowers, shrubs and small rocks along the left clifftop
   - mid-distance set dressing: 9 tree groves (palms, pines, broadleaf) on the clifftop 7000-16000 units out, and
     22 reef clusters of rock on the open water to the right, 4500-11000 units out
   Nothing here is removed or hidden: the base scatter stays as it is.
   Track safety: every single item is at least 2600 units (horizontal) from every course point, checked against
   all ctx.path points, so folding courses stay clear. Heights are relative to the nearby path point.
   Models come from the base coast pack through NatureKit.geometry (shared and cached, so not disposed here).
   Draw calls: one InstancedMesh per (model, third of the course). 20 distinct models at most, so 60 at most.
   Items are placed on the cliff top profile at their own lateral offset (cliffTopAt), not the nominal height.
   No shadows, no per-frame work, no animation. Layer does nothing if the coast pack is not loaded. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null;
  for (var i = 0; i < list.length; i++) if (list[i].id === 'coast') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('coast l5', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var PI = Math.PI, TAU = Math.PI * 2, PACK = 'coast', SEA = 1500, CLEAR = 2600, CHUNKS = 3;

  /* same height functions as theme_coast.js: cliff top above the sea, sea surface below the path point */
  function cliffH(p) { return 1100 + 650 * (0.5 + 0.5 * Math.sin(p[2] * 0.00031 + p[0] * 0.00017 + 0.7)) + 180 * Math.sin(p[0] * 0.0011 + p[2] * 0.0007); }
  function seaY(pt) { return pt.p[1] - SEA; }
  function topY(pt) { return seaY(pt) + cliffH(pt.p); }

  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function cv(w, h) {
    try { var c = document.createElement('canvas'); c.width = w; c.height = h; var g = c.getContext('2d'); return g ? { c: c, g: g } : null; } catch (e) { return null; }
  }
  /* periodic value noise on an S x S grid with 'cells' lattice cells per side */
  function vnoise(S, cells, r) {
    var g = new Float32Array(cells * cells), out = new Float32Array(S * S), i, x, y;
    for (i = 0; i < g.length; i++) g[i] = r();
    for (y = 0; y < S; y++) for (x = 0; x < S; x++) {
      var fx = x / S * cells, fy = y / S * cells, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
      tx = tx * tx * (3 - 2 * tx); ty = ty * ty * (3 - 2 * ty);
      var a = g[(y0 % cells) * cells + (x0 % cells)], b = g[(y0 % cells) * cells + ((x0 + 1) % cells)];
      var c = g[((y0 + 1) % cells) * cells + (x0 % cells)], d = g[((y0 + 1) % cells) * cells + ((x0 + 1) % cells)];
      out[y * S + x] = (a + (b - a) * tx) * (1 - ty) + (c + (d - c) * tx) * ty;
    }
    return out;
  }
  /* three octaves of value noise, normalised to 0..1 */
  function fbm(S, r) {
    var a = vnoise(S, 4, r), b = vnoise(S, 9, r), c = vnoise(S, 22, r), o = new Float32Array(S * S), i;
    for (i = 0; i < o.length; i++) o[i] = clamp01(a[i] * 0.5 + b[i] * 0.32 + c[i] * 0.18);
    return o;
  }
  /* greyscale albedo: sun-bleached limestone with horizontal bedding, grit flecks and soft mottling */
  function stoneAlbedo(S, h, r) {
    var o = cv(S, S); if (!o) return null;
    var img = o.g.createImageData(S, S), d = img.data, x, y, i, v, g;
    for (y = 0; y < S; y++) for (x = 0; x < S; x++) {
      i = y * S + x;
      v = 0.86 + 0.11 * (h[i] - 0.5) + 0.03 * Math.sin(y / S * TAU * 11 + h[i] * 5);
      g = r();
      if (g < 0.012) v -= 0.14; else if (g > 0.988) v += 0.08;
      v = clamp01(v) * 255;
      d[i * 4] = v; d[i * 4 + 1] = v; d[i * 4 + 2] = v; d[i * 4 + 3] = 255;
    }
    o.g.putImageData(img, 0, 0);
    return o.c;
  }
  /* tangent-space normal map from a height field (wraps, so it tiles) */
  function stoneNormal(S, h, strength) {
    var o = cv(S, S); if (!o) return null;
    var img = o.g.createImageData(S, S), d = img.data, x, y, i;
    function H(xx, yy) { return h[((yy + S) % S) * S + ((xx + S) % S)]; }
    for (y = 0; y < S; y++) for (x = 0; x < S; x++) {
      var dx = (H(x + 1, y) - H(x - 1, y)) * strength, dy = (H(x, y + 1) - H(x, y - 1)) * strength;
      var l = Math.sqrt(dx * dx + dy * dy + 1); i = (y * S + x) * 4;
      d[i] = (-dx / l * 0.5 + 0.5) * 255; d[i + 1] = (-dy / l * 0.5 + 0.5) * 255; d[i + 2] = (1 / l * 0.5 + 0.5) * 255; d[i + 3] = 255;
    }
    o.g.putImageData(img, 0, 0);
    return o.c;
  }
  /* roughness map: greyscale, rougher in the grit and pits, smoother on the bedding (multiplies the material value) */
  function stoneRough(S, h, r) {
    var o = cv(S, S); if (!o) return null;
    var img = o.g.createImageData(S, S), d = img.data, x, y, i, v;
    for (y = 0; y < S; y++) for (x = 0; x < S; x++) {
      i = y * S + x;
      v = 0.8 + 0.2 * (h[i] - 0.5) * 2 + (r() < 0.02 ? 0.15 : 0);
      v = clamp01(v) * 255;
      d[i * 4] = v; d[i * 4 + 1] = v; d[i * 4 + 2] = v; d[i * 4 + 3] = 255;
    }
    o.g.putImageData(img, 0, 0);
    return o.c;
  }

  /* light rig: golden hour, same values as l11 (which runs last and is authoritative) */
  function light(ctx) {
    function call(name) { var a = Array.prototype.slice.call(arguments, 1); try { if (typeof ctx[name] === 'function') ctx[name].apply(ctx, a); } catch (e) {} }
    call('setSky', [0.17, 0.33, 0.62], [1.0, 0.75, 0.5], [0.93, 0.6, 0.42], 1.4);
    call('setLights', { hemi: 1.15, sun: 2.7, sunColor: 0xffc47e, hemiSky: 0xffdcb4, hemiGround: 0x2f5e74 });
    call('setPost', { bloom: 0.55, bloomThreshold: 0.8, saturation: 1.14, contrast: 1.1, exposure: 1.06, tint: [1.07, 1.0, 0.88], lift: [0.012, 0.006, 0.0], vignette: 0.32, rays: 0.95 });
    call('setTone', 1.04, 'aces');
  }
  /* ramp: new procedural stone maps. ctx.setRampMaps wraps canvases in textures it owns, and ctx.reset disposes them */
  function rampStone(ctx) {
    var S = 512, r = prng(8080), h = fbm(S, r), h2 = fbm(S, prng(9191));
    var alb = stoneAlbedo(S, h, prng(99)), nrm = stoneNormal(S, h2, 3.2), rgh = stoneRough(S, h, prng(123));
    if (!alb || !nrm || !rgh) return;
    if (typeof ctx.setRampMaps === 'function') ctx.setRampMaps({ map: alb, normalMap: nrm, roughnessMap: rgh, normalScale: [0.85, 0.85] });
    if (ctx.rampMat) { ctx.rampMat.roughness = 0.8; ctx.rampMat.metalness = 0.02; }
  }

  function build(ctx) {
    var T = ctx.THREE || window.THREE, AR = ctx.path || [], PL = AR.length, NK = window.NatureKit;
    if (PL < 40 || !T) return null;
    light(ctx);
    rampStone(ctx);
    if (!(NK && NK.geometry && window.NaturePacks && window.NaturePacks[PACK])) return null;

    var rnd = prng(5501), objs = [], mats = [];
    var leafMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0, side: T.DoubleSide, envMapIntensity: 0.9 });
    var rockMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0, envMapIntensity: 0.8 });
    mats.push(leafMat, rockMat);

    /* course clearance, measured against every path point (folding courses included) */
    var TX = new Float64Array(PL), TZ = new Float64Array(PL), q;
    for (q = 0; q < PL; q++) { TX[q] = AR[q].p[0]; TZ[q] = AR[q].p[2]; }
    function clearR(x, z, R) {
      var lim = (CLEAR + R) * (CLEAR + R);
      for (var j = 0; j < PL; j++) { var dx = TX[j] - x, dz = TZ[j] - z; if (dx * dx + dz * dz < lim) return false; }
      return true;
    }
    /* cliff top height above the sea at lateral offset lat (negative = left), same knots as the base cliff profile
       (-3100, -4600, -8800, -30000), so ground items sit on the real surface instead of the nominal height */
    function cliffTopAt(idx, lat) {
      var pt = AR[idx], jj = idx, H = cliffH(pt.p), n = Math.sin(jj * 0.37) * 0.5 + Math.sin(jj * 0.113 + 1.3) * 0.5;
      var a = -lat, kA = [3100, 4600, 8800, 30000];
      var kH = [H + 40 * n, H + 60 * Math.sin(jj * 0.05), H + 90 * Math.sin(jj * 0.021 + 2), H + 150 * Math.sin(jj * 0.013 + 0.7)];
      var v = kH[0], k, t;
      if (a > kA[0]) {
        v = kH[3];
        for (k = 0; k < 3; k++) if (a <= kA[k + 1]) { t = (a - kA[k]) / (kA[k + 1] - kA[k]); v = kH[k] + (kH[k + 1] - kH[k]) * t; break; }
      }
      return seaY(pt) + v;
    }

    /* instance buckets: model id -> per chunk list of { m: Matrix4, c: tint } */
    var B = {}, dm = new T.Object3D(), made = 0;
    function emit(id, idx, x, y, z, h, yaw) {
      var g = NK.geometry(PACK, id, null, ''); if (!g) return;
      var sc = h / Math.max(0.01, g.userData.h), ch = Math.min(CHUNKS - 1, Math.floor(idx / PL * CHUNKS));
      dm.position.set(x, y, z); dm.rotation.set((rnd() - 0.5) * 0.06, yaw, (rnd() - 0.5) * 0.06); dm.scale.setScalar(sc); dm.updateMatrix();
      var b = B[id] || (B[id] = []);
      (b[ch] = b[ch] || []).push({ m: dm.matrix.clone(), c: 0.92 + rnd() * 0.14 });
      made++;
    }
    function pick(table) {
      var tot = 0, k, r;
      for (k = 0; k < table.length; k++) tot += table[k][3];
      r = rnd() * tot;
      for (k = 0; k < table.length; k++) { r -= table[k][3]; if (r <= 0) return table[k]; }
      return table[table.length - 1];
    }
    /* clusters of mixed items. item = [id, hMin, hMax, weight, sinkFraction]. side -1 = left (cliff top), +1 = right (sea) */
    function clusters(o) {
      var c, t, n, k, idx, pt, lat, cx, cz, it, a, rr, x, z, h, y, found, g, half, L, rl2;
      for (c = 0; c < o.count; c++) {
        found = false;
        for (t = 0; t < 10 && !found; t++) {
          idx = Math.floor(rnd() * PL); pt = AR[idx];
          lat = o.side * (o.lat[0] + rnd() * (o.lat[1] - o.lat[0]));
          cx = pt.p[0] + pt.r[0] * lat; cz = pt.p[2] + pt.r[2] * lat;
          found = clearR(cx, cz, o.rad[1]);
        }
        if (!found) continue;
        n = o.n[0] + Math.floor(rnd() * (o.n[1] - o.n[0] + 1));
        for (k = 0; k < n; k++) {
          it = pick(o.items);
          a = rnd() * TAU; rr = o.rad[0] + (o.rad[1] - o.rad[0]) * Math.sqrt(rnd());
          x = cx + Math.cos(a) * rr; z = cz + Math.sin(a) * rr;
          h = it[1] + rnd() * (it[2] - it[1]);
          /* footprint: the full model width at this scale (not half) must also clear the course by CLEAR, since
             models are rotated at random and their corners can reach past the centre */
          g = NK.geometry(PACK, it[0], null, '');
          if (!g) continue;
          half = g.userData.w * h / Math.max(0.01, g.userData.h);
          if (!clearR(x, z, half)) continue;
          /* lateral offset of the item along the course frame, so the cliff top is read at that lateral */
          rl2 = pt.r[0] * pt.r[0] + pt.r[2] * pt.r[2] || 1;
          L = ((x - pt.p[0]) * pt.r[0] + (z - pt.p[2]) * pt.r[2]) / rl2;
          y = (o.side < 0 ? cliffTopAt(idx, L) - 6 : seaY(pt)) - it[4] * h;
          emit(it[0], idx, x, y, z, h, rnd() * TAU);
        }
      }
    }

    /* ground cover on the left clifftop, 4000-9000 out (clear of the cliff face band, which ends near 3500) */
    var GROUND = [
      ['qu_Grass_Short', 55, 110, 6, 0.03], ['nk_grass_leafsLarge', 60, 120, 4, 0.03], ['qu_Flowers', 55, 95, 3, 0.03],
      ['qu_Plant_1', 90, 150, 2, 0.05], ['nk_plant_bushLarge', 110, 170, 2, 0.06], ['qu_Bush_2', 130, 190, 1.2, 0.08],
      ['qu_Bush_1', 150, 220, 0.8, 0.08], ['qu_Rock_Moss_2', 60, 110, 1, 0.25], ['nk_rock_smallTopA', 70, 120, 1, 0.3],
      ['qu_Rock_1', 70, 120, 0.6, 0.25]
    ];
    clusters({ side: -1, count: 120, lat: [4000, 9000], rad: [260, 430], n: [9, 18], items: GROUND, y: function (pt) { return topY(pt) - 6; } });

    /* mid-distance tree groves on the clifftop, 7000-16000 out: palms, pines and broadleaf trees with understorey */
    var GROVE = [
      ['qu_CommonTree_3', 330, 480, 2, 0.02], ['qu_CommonTree_4', 300, 430, 2, 0.02], ['qu_PineTree_5', 340, 500, 2, 0.02],
      ['qu_PalmTree_2', 300, 420, 1.2, 0.02], ['qu_PalmTree_4', 320, 460, 1.2, 0.02],
      ['nk_plant_bushLarge', 120, 180, 3, 0.05], ['qu_Bush_1', 140, 210, 2, 0.05], ['qu_Rock_Moss_2', 90, 150, 0.8, 0.2]
    ];
    clusters({ side: -1, count: 9, lat: [7000, 16000], rad: [420, 640], n: [6, 10], items: GROVE, y: function (pt) { return topY(pt) - 6; } });

    /* reef clusters of rock on the open water to the right, 4500-11000 out, sunk into the sea */
    var REEF = [
      ['pk_rocks-a', 140, 260, 3, 0.3], ['qu_Rock_4', 110, 200, 2, 0.3], ['nk_rock_largeA', 120, 200, 2, 0.35],
      ['pk_rocks-b', 180, 300, 1, 0.3], ['nk_rock_tallB', 220, 380, 1, 0.25]
    ];
    clusters({ side: 1, count: 22, lat: [4500, 11000], rad: [380, 600], n: [3, 6], items: REEF, y: seaY });

    /* one InstancedMesh per (model, third of the course); each gets the shared leaf or rock material */
    Object.keys(B).forEach(function (id) {
      var g = NK.geometry(PACK, id, null, ''), bl = B[id];
      if (!g || !bl) return;
      var mat = /rock/i.test(id) ? rockMat : leafMat;
      for (var ch = 0; ch < CHUNKS; ch++) {
        var lst = bl[ch]; if (!lst || !lst.length) continue;
        var im = new T.InstancedMesh(g, mat, lst.length), j, col = new T.Color();
        for (j = 0; j < lst.length; j++) {
          im.setMatrixAt(j, lst[j].m);
          im.setColorAt(j, col.setRGB(lst[j].c, lst[j].c, lst[j].c));
        }
        im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
        im.computeBoundingSphere(); im.castShadow = false; im.receiveShadow = false; im.frustumCulled = true;
        ctx.add(im); objs.push(im);
      }
    });

    if (typeof console !== 'undefined' && console.info && made) console.info('coast l5: ' + made + ' props, ' + objs.length + ' draw calls');

    return function dispose() {
      objs.forEach(function (o) { if (o.parent) o.parent.remove(o); });
      objs.length = 0;
      mats.forEach(function (m) { try { m.dispose(); } catch (e) {} });
      mats.length = 0;
    };
  }
})();
