/* TEMPERATE WOODLAND - detail layer 5: cohesion and polish. Wraps the 'woodland' theme (ThemePack id 'woodland').
   Adds, on top of the base theme and layers 1-3 (it runs last, so its look settings win):
   - a brighter, readable look: higher sky and sun, a warmer sunlight, slightly lifted haze;
   - a richer course surface: procedural tileable albedo, normal and roughness maps (mottled soil, leaf litter,
     sunlit flecks) fed through ctx.setRampMaps, with the ramp roughness driven by the roughness map;
   - dense ground cover: about 140 clustered patches of grass, wildflowers, fern and mushroom rings on the valley floor,
     2950-6600 units sideways of the run;
   - mid-distance vignettes: boulder fields, a birch glade, a pine knoll, an old clearing with stumps, a log pile,
     a flower bank, a fern hollow and a willow bank on the stream side;
   - ~90 soft moss and meadow decals lying on the floor, merged into one mesh.
   Track safety: every item and decal is placed only where its nearest distance to EVERY course point is at least
   2600 units plus its own canopy radius, so nothing enters the flight space or hangs over the run. Items on the
   stream band are skipped. Nothing is marked noClear. Geometry from NatureKit is shared and never disposed here;
   the materials, textures, decal geometry and meshes owned by this layer are disposed on teardown.
   Draw calls: at most 2 chunks x 21 models + 1 decal mesh, under 60. No shadows, no per-frame allocations. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'woodland') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = themeL5(ctx); } catch (e) { console.error('woodland l5', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var PI = Math.PI, TAU = 2 * PI, PACK = 'woodland', PAL_KEY = 'woodland';
  var HW = 16000, CHUNKS = 2, CLR = 2600, CULL = 22000, GROUND_SINK = 40, STREAM_HALF = 330, DECAL_LIFT = 40;
  var CLUSTER_TRIES = 140, DECAL_COUNT = 90;
  /* same palette as theme_woodland.js, so NatureKit returns the shared cached geometry */
  var PALETTE = { Mushooms_MAT: 0xd23b2c, Mushroom_Top: 0xd23b2c, Mushroom_Bottom: 0xf1e7d6, Green: 0x4f9a3c, DarkGreen: 0x2f6b2a, Wood: 0x6b4a2e, White: 0xe9e4d6, Black: 0x262626 };
  /* world height ranges [min, max] for each model used here */
  var HR = {
    wl_grass: [40, 90], wl_grassL: [50, 110], wl_flowers: [50, 110], wl_flowerY: [55, 115], wl_flowerP: [55, 115],
    wl_plant1: [80, 160], wl_bushL: [120, 200], wl_bush1: [130, 210], wl_mushR: [30, 70], wl_fly: [45, 95], wl_bolete: [50, 110],
    wl_log: [60, 120], wl_mosslog: [60, 120], wl_stump: [70, 150], wl_rockmoss: [120, 300], wl_rockK: [90, 170],
    wl_birch1: [600, 850], wl_birch2: [620, 880], wl_pine1: [800, 1000], wl_pine3: [820, 1000], wl_willow1: [820, 1000]
  };
  var IDS = Object.keys(HR);
  /* ground cover patches: each entry is [modelId, count, radius, heightMul, ring] */
  var GROUND = [
    { w: 5, items: [['wl_grass', 12, 520, 1, 0], ['wl_grassL', 10, 520, 1, 0], ['wl_flowers', 4, 420, 1, 0]] },
    { w: 3, items: [['wl_flowers', 8, 420, 1, 0], ['wl_flowerY', 7, 420, 1, 0], ['wl_flowerP', 7, 420, 1, 0], ['wl_grassL', 6, 450, 1, 0]] },
    { w: 2, items: [['wl_plant1', 8, 420, 1, 0], ['wl_bushL', 3, 380, 1, 0], ['wl_grass', 8, 400, 1, 0]] },
    { w: 1, items: [['wl_mushR', 10, 260, 1, 0], ['wl_fly', 3, 260, 1, 0], ['wl_bolete', 2, 240, 1, 0], ['wl_grass', 6, 260, 1, 0]] },
    { w: 1, items: [['wl_bush1', 3, 380, 1, 0], ['wl_bushL', 4, 400, 1, 0], ['wl_plant1', 5, 380, 1, 0]] }
  ];
  /* mid-distance vignettes: centre sits 3600-6600 sideways (stream: on the stream bank); items in the spec are placed around it */
  var VIGNETTES = [
    { n: 5, items: [['wl_rockmoss', 6, 340, 1, 0], ['wl_rockK', 4, 300, 1, 0], ['wl_plant1', 12, 420, 1, 0], ['wl_mushR', 8, 300, 1, 0], ['wl_grassL', 12, 380, 1, 0]] },
    { n: 6, items: [['wl_birch1', 2, 600, 1, 1], ['wl_birch2', 3, 700, 1, 1], ['wl_bushL', 7, 560, 1, 0], ['wl_flowers', 10, 560, 1, 0], ['wl_grass', 14, 640, 1, 0]] },
    { n: 5, items: [['wl_pine1', 2, 520, 1, 0], ['wl_pine3', 3, 600, 1, 1], ['wl_rockmoss', 3, 300, 1, 0], ['wl_plant1', 6, 380, 1, 0]] },
    { n: 5, items: [['wl_stump', 6, 700, 1, 1], ['wl_mosslog', 3, 420, 1, 0], ['wl_mushR', 14, 380, 1, 0], ['wl_fly', 6, 420, 1, 0], ['wl_bolete', 3, 380, 1, 0]] },
    { n: 4, items: [['wl_log', 4, 240, 1, 0], ['wl_mosslog', 4, 280, 1, 0], ['wl_stump', 2, 340, 1.2, 0], ['wl_mushR', 6, 300, 1, 0]] },
    { n: 4, items: [['wl_flowerY', 14, 640, 1, 0], ['wl_flowerP', 14, 640, 1, 0], ['wl_flowers', 14, 640, 1, 0], ['wl_grass', 14, 640, 1, 0]] },
    { n: 4, items: [['wl_plant1', 14, 460, 1, 0], ['wl_bushL', 4, 420, 1, 0], ['wl_grassL', 12, 440, 1, 0], ['wl_mushR', 6, 480, 1, 0]] },
    { n: 4, stream: true, items: [['wl_willow1', 5, 520, 1, 1], ['wl_bushL', 6, 380, 1, 0], ['wl_plant1', 8, 360, 1, 0], ['wl_grassL', 8, 380, 1, 0]] }
  ];

  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function cv(w, h) {
    try { var c = document.createElement('canvas'); c.width = w; c.height = h; var g = c.getContext('2d'); return g ? { c: c, g: g } : null; } catch (e) { return null; }
  }
  function setProp(o, k, v) { try { if (o) o[k] = v; } catch (e) {} }
  function call(ctx, name) {
    var a = Array.prototype.slice.call(arguments, 2);
    try { if (ctx && typeof ctx[name] === 'function') return ctx[name].apply(ctx, a); } catch (e) {}
  }
  function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }

  /* periodic value noise: every lattice cell wraps at 'per', so textures tile seamlessly */
  function hash2(ix, iy, per) {
    ix = ((ix % per) + per) % per; iy = ((iy % per) + per) % per;
    var h = Math.sin(ix * 127.1 + iy * 311.7) * 43758.5453; return h - Math.floor(h);
  }
  function vnoise(x, y, per) {
    var ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
    var ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
    var a = hash2(ix, iy, per), b = hash2(ix + 1, iy, per), c = hash2(ix, iy + 1, per), d = hash2(ix + 1, iy + 1, per);
    var top = a + (b - a) * ux, bot = c + (d - c) * ux;
    return top + (bot - top) * uy;
  }
  /* u, v in [0,1) on a tile whose base frequency is f0 lattice cells; each octave doubles the frequency */
  function fbm(u, v, f0, oct) {
    var s = 0, amp = 0.5, f = f0, tot = 0, o;
    for (o = 0; o < oct; o++) { s += amp * vnoise(u * f, v * f, f); tot += amp; amp *= 0.5; f *= 2; }
    return s / tot;
  }

  /* course surface: tileable forest-floor albedo (mottled moss, soil, pale sunlit flecks), normal and roughness maps */
  function rampMaps() {
    var S = 256, A = cv(S, S), N = cv(S, S), R = cv(S, S);
    if (!A || !N || !R) return null;
    var ai = A.g.createImageData(S, S), ad = ai.data, H = new Float32Array(S * S), x, y, p;
    var rnd = prng(6161);
    for (y = 0; y < S; y++) for (x = 0; x < S; x++) {
      var u = x / S, v = y / S;
      var base = fbm(u, v, 4, 4), mid = fbm(u + 0.31, v + 0.17, 12, 3), grain = hash2(x, y, S);
      var h = 0.55 * base + 0.3 * mid + 0.15 * grain;
      var L = 0.66 + 0.30 * (h - 0.5) + 0.05 * (grain - 0.5);
      var dark = clamp01((0.42 - base) * 3);            /* bare soil in the low patches */
      L *= 1 - 0.18 * dark;
      p = (y * S + x) * 4;
      ad[p] = clamp01(L * 1.0) * 255; ad[p + 1] = clamp01(L * 0.97) * 255; ad[p + 2] = clamp01(L * 0.86 * (1 - 0.05 * dark)) * 255; ad[p + 3] = 255;
      H[y * S + x] = h;
    }
    A.g.putImageData(ai, 0, 0);
    /* leaf litter: brown and amber scraps plus a few pale flecks where light reaches the floor, drawn wrapped */
    var pal = ['rgba(120,84,44,0.55)', 'rgba(170,118,52,0.5)', 'rgba(70,52,34,0.5)', 'rgba(225,214,170,0.35)', 'rgba(96,120,52,0.45)'];
    var k, ox, oy;
    for (k = 0; k < 240; k++) {
      var sx = rnd() * S, sy = rnd() * S, rx = 1.5 + rnd() * 3.2, ry = rx * (0.45 + rnd() * 0.3), ang = rnd() * PI;
      A.g.fillStyle = pal[(rnd() * pal.length) | 0];
      for (ox = -S; ox <= S; ox += S) for (oy = -S; oy <= S; oy += S) {
        A.g.beginPath(); A.g.ellipse(sx + ox, sy + oy, rx, ry, ang, 0, TAU); A.g.fill();
      }
    }
    /* normal map from the height field (wrapped Sobel) */
    var ni = N.g.createImageData(S, S), nd = ni.data, sxStr = 3.2;
    for (y = 0; y < S; y++) for (x = 0; x < S; x++) {
      var hl = H[y * S + (x - 1 + S) % S], hr = H[y * S + (x + 1) % S], hu = H[((y - 1 + S) % S) * S + x], hd = H[((y + 1) % S) * S + x];
      var dx = (hr - hl) * sxStr, dy = (hd - hu) * sxStr, len = Math.sqrt(dx * dx + dy * dy + 1) || 1;
      p = (y * S + x) * 4;
      nd[p] = (-dx / len * 0.5 + 0.5) * 255; nd[p + 1] = (-dy / len * 0.5 + 0.5) * 255; nd[p + 2] = (1 / len * 0.5 + 0.5) * 255; nd[p + 3] = 255;
    }
    N.g.putImageData(ni, 0, 0);
    /* roughness: wet dark soil is smoother, mossy and leafy patches are rougher; stored in all channels, green is read */
    var ri = R.g.createImageData(S, S), rd = ri.data;
    for (y = 0; y < S; y++) for (x = 0; x < S; x++) {
      var rv = 0.6 + 0.3 * fbm(x / S + 0.5, y / S + 0.2, 8, 3) + 0.06 * (hash2(x, y, S) - 0.5);
      rv = clamp01(rv); p = (y * S + x) * 4;
      rd[p] = rd[p + 1] = rd[p + 2] = rv * 255; rd[p + 3] = 255;
    }
    R.g.putImageData(ri, 0, 0);
    return { a: A.c, n: N.c, r: R.c };
  }

  /* soft round moss and meadow decal: a radial falloff with a little noise in the edge */
  function decalCanvas() {
    var S = 128, o = cv(S, S); if (!o) return null;
    var img = o.g.createImageData(S, S), d = img.data, x, y;
    for (y = 0; y < S; y++) for (x = 0; x < S; x++) {
      var u = (x + 0.5) / S * 2 - 1, v = (y + 0.5) / S * 2 - 1, r = Math.sqrt(u * u + v * v);
      var n = 0.6 * vnoise(x / S * 8, y / S * 8, 8) + 0.4 * vnoise(x / S * 16, y / S * 16, 16);
      var a = r < 1 ? Math.pow(1 - r, 1.3) * (0.5 + 0.7 * n) : 0;
      var p = (y * S + x) * 4;
      d[p] = 255; d[p + 1] = 255; d[p + 2] = 255; d[p + 3] = clamp01(a) * 255;
    }
    o.g.putImageData(img, 0, 0);
    return o.c;
  }

  function themeL5(ctx) {
    var T = ctx.THREE || window.THREE, AR = ctx.path || [];
    var disp = [], meshes = [], groups = [], fr = 0, prevRamp = null, rampTex = [];
    if (!T || AR.length <= 8 || !window.NatureKit || !window.NaturePacks || !window.NaturePacks[PACK]) return function () {};

    /* ---------- look: brighter late-morning sun, lifted sky and haze, readable and warm */
    call(ctx, 'setSky', [0.40, 0.66, 0.97], [0.80, 0.90, 0.99], [0.80, 0.92, 0.80], 1.25);
    call(ctx, 'setEnv', 1.05);
    call(ctx, 'setLights', { hemi: 1.35, sun: 1.9, sunColor: 0xfff4dc, hemiSky: 0xe2f3ff, hemiGround: 0x7aa34e });
    call(ctx, 'setTone', 1.08, 'aces');
    call(ctx, 'setPost', { bloom: 0.26, bloomThreshold: 0.9, saturation: 1.16, contrast: 1.05, exposure: 1.08, tint: [1.02, 1.0, 0.96], vignette: 0.1 });
    call(ctx, 'setGodRays', 0.4, [1.0, 0.96, 0.8]);
    setProp(ctx.fog, 'near', 4000); setProp(ctx.fog, 'far', 30000);

    /* ---------- course surface: procedural tileable maps matched to the woodland floor */
    var rm = ctx.rampMat;
    if (rm) {
      prevRamp = { map: rm.map, normalMap: rm.normalMap, roughnessMap: rm.roughnessMap, roughness: rm.roughness,
        nx: rm.normalScale ? rm.normalScale.x : 1, ny: rm.normalScale ? rm.normalScale.y : 1 };
      var maps = rampMaps();
      if (maps) {
        var tA = new T.CanvasTexture(maps.a); tA.colorSpace = T.SRGBColorSpace; tA.anisotropy = 4;
        var tN = new T.CanvasTexture(maps.n), tR = new T.CanvasTexture(maps.r);
        rampTex.push(tA, tN, tR);
        call(ctx, 'setRampMaps', { map: tA, normalMap: tN, roughnessMap: tR, normalScale: [0.8, 0.8] });
      }
      setProp(rm, 'roughness', 1.0); setProp(rm, 'metalness', 0.0); setProp(rm, 'envMapIntensity', 1.0);
      call(ctx, 'setRampFx', { macro: 0.35, wear: 0.22, detail: 0.5, scale: 1.0, dust: 0.06, clearcoat: 0.12, clearcoatRoughness: 0.3 });
    }

    /* ---------- placement helpers: flat path points for speed, all of them used for clearance */
    var PL = AR.length, px = new Float32Array(PL), pz = new Float32Array(PL), k;
    for (k = 0; k < PL; k++) { px[k] = AR[k].p[0]; pz[k] = AR[k].p[2]; }
    function nearest(x, z) {
      var best = 1e18, bi = 0, q, dx, dz, d;
      for (q = 0; q < PL; q++) { dx = px[q] - x; dz = pz[q] - z; d = dx * dx + dz * dz; if (d < best) { best = d; bi = q; } }
      return { i: bi, d: Math.sqrt(best) };
    }
    /* valley floor height on one sampled row's frame (same formula as theme_woodland.js) */
    function rowGround(x, z, fq) {
      var P0 = AR[fq], rl = Math.sqrt(P0.r[0] * P0.r[0] + P0.r[2] * P0.r[2]) || 1;
      var fs = Math.max(-1, Math.min(1, ((x - P0.p[0]) * P0.r[0] + (z - P0.p[2]) * P0.r[2]) / rl / HW));
      return P0.p[1] - 1600 - Math.abs(fs) * 600 + (Math.sin(fq * 0.37 + fs * 5) + Math.sin(fq * 0.11 - fs * 9)) * 120;
    }
    /* the drawn floor is linear between sampled rows 3 apart, so blend the two rows that bracket index q */
    function groundAt(x, z, q) {
      var last = 3 * Math.floor((PL - 1) / 3), a = Math.min(last, 3 * Math.floor(q / 3)), b = a + 3, t;
      if (b > last) return rowGround(x, z, a);
      t = Math.max(0, Math.min(1, (q - a) / 3));
      return rowGround(x, z, a) * (1 - t) + rowGround(x, z, b) * t;
    }
    /* does a footprint of radius rad at (x,z) touch the stream ribbon (5200 +- 700 on the positive side, +- 330 wide)? */
    function streamBlocks(x, z, i, rad) {
      var Q = AR[i], rl = Math.sqrt(Q.r[0] * Q.r[0] + Q.r[2] * Q.r[2]) || 1;
      var c = ((x - Q.p[0]) * Q.r[0] + (z - Q.p[2]) * Q.r[2]) / rl, sL = 5200 + 700 * Math.sin(i * 0.031);
      return c + rad > sL - STREAM_HALF && c - rad < sL + STREAM_HALF;
    }

    /* per model: geometry from NatureKit (shared cache, never disposed here) and its true horizontal reach per unit height */
    var NK = window.NatureKit, NP = window.NaturePacks, OK = {}, RATIO = {};
    if (!NK || !NP || !NP[PACK] || !NK.geometry) return function () {};
    IDS.forEach(function (id) {
      var g = NK.geometry(PACK, id, PALETTE, PAL_KEY);
      if (!g || g.userData.tex) return;
      var pos = g.attributes.position, m = 0, q;
      if (g.__reach == null) { for (q = 0; q < pos.count; q++) { var x = pos.getX(q), z = pos.getZ(q), d = x * x + z * z; if (d > m) m = d; } g.__reach = Math.sqrt(m); }
      OK[id] = g; RATIO[id] = g.__reach / Math.max(0.01, g.userData.h);
    });

    var rnd = prng(5501), dm = new T.Object3D(), cc = new T.Color(), buckets = {};
    /* place one model at (x,z) with target height h if its whole canopy clears the course and the stream */
    function tryItem(id, x, z, h, yaw, sinkF) {
      var g = OK[id]; if (!g) return false;
      var crad = RATIO[id] * h, nr = nearest(x, z);
      if (nr.d < CLR + crad) return false;
      if (streamBlocks(x, z, nr.i, crad)) return false;
      var y = groundAt(x, z, nr.i) - GROUND_SINK - (sinkF || 0) * h;
      dm.position.set(x, y, z); dm.rotation.set(0, yaw, 0); dm.scale.setScalar(h / Math.max(0.01, g.userData.h)); dm.updateMatrix();
      var ch = Math.min(CHUNKS - 1, Math.floor(nr.i / PL * CHUNKS));
      var b = buckets[id] || (buckets[id] = { g: g, chunks: [] });
      (b.chunks[ch] = b.chunks[ch] || []).push({ m: dm.matrix.clone(), c: 1 - rnd() * 0.12 });
      return true;
    }
    /* a cluster: each spec [id, count, radius, heightMul, ring] scatters its models around (cx,cz) */
    function cluster(cx, cz, items) {
      items.forEach(function (s) {
        var id = s[0], cnt = s[1], rad = s[2], hm = s[3] || 1, ring = !!s[4], c, a, d, lo, hi;
        if (!HR[id]) return;
        lo = HR[id][0]; hi = HR[id][1];
        for (c = 0; c < cnt; c++) {
          a = rnd() * TAU;
          d = ring ? rad * (0.85 + 0.15 * rnd()) : rad * Math.sqrt(rnd());
          tryItem(id, cx + Math.cos(a) * d, cz + Math.sin(a) * d, (lo + rnd() * (hi - lo)) * hm, rnd() * TAU, 0);
        }
      });
    }
    function pickGround() {
      var total = 0, t, r;
      for (t = 0; t < GROUND.length; t++) total += GROUND[t].w;
      r = rnd() * total;
      for (t = 0; t < GROUND.length; t++) { r -= GROUND[t].w; if (r < 0) return GROUND[t]; }
      return GROUND[0];
    }

    /* ---------- dense ground cover: patches of grass, flowers, ferns and mushroom rings across the valley floor */
    var ci;
    for (ci = 0; ci < CLUSTER_TRIES; ci++) {
      var pidx = Math.floor(rnd() * PL), pt = AR[pidx], side = rnd() < 0.5 ? -1 : 1, glat = (2950 + rnd() * 3650) * side;
      var gx = pt.p[0] + pt.r[0] * glat, gz = pt.p[2] + pt.r[2] * glat;
      if (nearest(gx, gz).d < CLR + 200) continue;
      cluster(gx, gz, pickGround().items);
    }

    /* ---------- mid-distance vignettes: small set-pieces that give the forest some structure */
    VIGNETTES.forEach(function (v) {
      var n, att;
      for (n = 0; n < v.n; n++) {
        for (att = 0; att < 6; att++) {
          var idx = Math.floor(rnd() * PL), pt = AR[idx], lat, sL = 5200 + 700 * Math.sin(idx * 0.031);
          if (v.stream) lat = sL + 900;
          else lat = (3600 + rnd() * 3000) * (rnd() < 0.5 ? -1 : 1);
          var cx = pt.p[0] + pt.r[0] * lat, cz = pt.p[2] + pt.r[2] * lat;
          if (nearest(cx, cz).d < CLR + 300) continue;
          cluster(cx, cz, v.items);
          break;
        }
      }
    });

    /* one InstancedMesh per (model, path half), with per-instance tint jitter; the layer's only models */
    var mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0, envMapIntensity: 0.7 });
    disp.push(mat);
    Object.keys(buckets).forEach(function (id) {
      var bk = buckets[id];
      bk.chunks.forEach(function (lst) {
        if (!lst || !lst.length) return;
        var im = new T.InstancedMesh(bk.g, mat, lst.length), j;
        for (j = 0; j < lst.length; j++) { im.setMatrixAt(j, lst[j].m); im.setColorAt(j, cc.setRGB(lst[j].c, lst[j].c, lst[j].c)); }
        im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
        im.castShadow = false; im.receiveShadow = false; im.matrixAutoUpdate = false;
        im.computeBoundingSphere(); im.updateMatrix();
        ctx.add(im); meshes.push(im);
        groups.push({ m: im, c: im.boundingSphere.center, r: im.boundingSphere.radius });
      });
    });

    /* ---------- moss and meadow decals on the floor: one merged mesh, flat, offset above the floor */
    var decalCv = decalCanvas();
    if (decalCv) {
      var dtex = new T.CanvasTexture(decalCv); dtex.colorSpace = T.SRGBColorSpace; disp.push(dtex);
      var dpos = [], duv = [], dcol = [], dnor = [], didx = [], made = 0, dtry;
      var meadow = [[0.62, 0.84, 0.40], [0.50, 0.74, 0.34], [0.80, 0.84, 0.44], [0.40, 0.62, 0.30]];
      for (dtry = 0; dtry < DECAL_COUNT * 6 && made < DECAL_COUNT; dtry++) {
        var di = Math.floor(rnd() * PL), dpt = AR[di], dlat = (2900 + rnd() * 3600) * (rnd() < 0.5 ? -1 : 1);
        var dcx = dpt.p[0] + dpt.r[0] * dlat, dcz = dpt.p[2] + dpt.r[2] * dlat;
        var S = 380 + rnd() * 420, dn = nearest(dcx, dcz);
        if (dn.d < CLR + 1.45 * S) continue;        /* the quad lies inside a disc of 1.42 S around its centre */
        if (streamBlocks(dcx, dcz, dn.i, 1.42 * S)) continue;
        var ang = rnd() * TAU, ca = Math.cos(ang), sa = Math.sin(ang), base0 = dpos.length / 3, corner, c4 = meadow[(rnd() * meadow.length) | 0], vary = 0.9 + 0.2 * rnd();
        var cu = [[-1, -1, 0, 0], [1, -1, 1, 0], [1, 1, 1, 1], [-1, 1, 0, 1]];
        for (corner = 0; corner < 4; corner++) {
          var cu0 = cu[corner], wx = dcx + S * (cu0[0] * ca - cu0[1] * sa), wz = dcz + S * (cu0[0] * sa + cu0[1] * ca);
          dpos.push(wx, groundAt(wx, wz, dn.i) + DECAL_LIFT, wz);
          duv.push(cu0[2], cu0[3]);
          dcol.push(c4[0] * vary, c4[1] * vary, c4[2] * vary);
          dnor.push(0, 1, 0);
        }
        /* corner order is counter-clockwise seen from below, so wind the triangles the other way: normal points up (+y),
           otherwise FrontSide culls the decal from above and nothing shows */
        didx.push(base0, base0 + 2, base0 + 1, base0, base0 + 3, base0 + 2);
        made++;
      }
      if (made) {
        var dg = new T.BufferGeometry();
        dg.setAttribute('position', new T.Float32BufferAttribute(dpos, 3));
        dg.setAttribute('uv', new T.Float32BufferAttribute(duv, 2));
        dg.setAttribute('color', new T.Float32BufferAttribute(dcol, 3));
        dg.setAttribute('normal', new T.Float32BufferAttribute(dnor, 3));
        dg.setIndex(didx);
        disp.push(dg);
        var dmat = new T.MeshLambertMaterial({ map: dtex, vertexColors: true, transparent: true, opacity: 0.9, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
        disp.push(dmat);
        var dmesh = new T.Mesh(dg, dmat);
        dmesh.castShadow = false; dmesh.receiveShadow = false; dmesh.frustumCulled = false;
        ctx.add(dmesh); meshes.push(dmesh);
      }
    }

    /* distance cull every 12 frames: whole chunks beyond CULL are hidden */
    ctx.addAnimated(function () {
      if ((fr++ % 12) !== 0 || !ctx.camera) return;
      var p = ctx.camera.position, q;
      for (q = 0; q < groups.length; q++) { var gp = groups[q]; gp.m.visible = gp.c.distanceTo(p) - gp.r < CULL; }
    });

    return function dispose() {
      meshes.splice(0).forEach(function (m) { if (m.parent) m.parent.remove(m); try { if (m.dispose) m.dispose(); } catch (e) {} });
      groups.length = 0;
      disp.splice(0).forEach(function (o) { try { if (o && o.dispose) o.dispose(); } catch (e) {} });
      rampTex.splice(0).forEach(function (t) { try { t.dispose(); } catch (e) {} });
      if (rm && prevRamp) {
        rm.map = prevRamp.map; rm.normalMap = prevRamp.normalMap; rm.roughnessMap = prevRamp.roughnessMap; rm.roughness = prevRamp.roughness;
        if (rm.normalScale) rm.normalScale.set(prevRamp.nx, prevRamp.ny);
        rm.needsUpdate = true;
      }
    };
  }
})();
