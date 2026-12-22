/* WINTER GAMES HALFPIPE - bright alpine winter-games venue: groomed corduroy snow ramps, spectator grandstands,
   coloured flags and banner gates, a judges tower, ski-lift pylons with gondola cables, snow-covered pines and
   mountains under a crisp blue sky, light falling snow. No real brand marks, no rain, no dark mood.
   Built only from CC0 assets: Quaternius Ultimate Nature Pack (snow variants), Kenney Racing Kit, Kenney City Kit
   (Commercial). Models live in nature/pack_winterpipe.js, drawn through NatureKit (instanced, chunk culled).
   Rules: nothing is placed within 2500 units sideways of the course, nothing sits in the flight space above it,
   scenery is positioned relative to the nearest path point (the course descends), no shadows. */
(function () {
  'use strict';
  var PACK = 'winterpipe', PI = Math.PI, HW = 16000, GDROP = 1600, GSIDE = 600, MINLAT = 3000;

  function call(ctx, name) {
    var a = Array.prototype.slice.call(arguments, 2);
    try { if (ctx && typeof ctx[name] === 'function') return ctx[name].apply(ctx, a); } catch (e) {}
  }
  function setProp(o, k, v) { try { if (o) o[k] = v; } catch (e) {} }
  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function cv(w, h) {
    try { var c = document.createElement('canvas'); c.width = w; c.height = h; var g = c.getContext('2d'); return g ? { c: c, g: g } : null; } catch (e) { return null; }
  }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  /* clearance against EVERY path point (folded courses bring far-apart points close in plan view) */
  var KEEP_XZ = 2600, KEEP_SCATTER = 2800;
  function clearAllXZ(AR, x, z, d) {
    var d2 = d * d;
    for (var q = 0; q < AR.length; q++) { var dx = AR[q].p[0] - x, dz = AR[q].p[2] - z; if (dx * dx + dz * dz < d2) return false; }
    return true;
  }
  /* NatureKit.scatter hands its instanced meshes to ctx.add: zero the scale of every instance that lands too close to the course */
  function filterInstances(AR, im) {
    var m = new window.THREE.Matrix4(), e, i, bad = 0;
    for (i = 0; i < im.count; i++) {
      im.getMatrixAt(i, m); e = m.elements;
      if (!clearAllXZ(AR, e[12], e[14], KEEP_SCATTER)) {
        e[0] = e[1] = e[2] = e[4] = e[5] = e[6] = e[8] = e[9] = e[10] = 0;
        im.setMatrixAt(i, m); bad++;
      }
    }
    if (bad) { im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); }
  }
  function scatterCtx(ctx, AR) {
    return { add: function (im) { if (im && im.isInstancedMesh) filterInstances(AR, im); return ctx.add(im); } };
  }

  /* lateral offset of a world point from a path sample (path r is a unit vector) */
  function latOf(x, z, pt) { return (x - pt.p[0]) * pt.r[0] + (z - pt.p[2]) * pt.r[2]; }
  /* valley floor height under the course: 1600 below the run, dropping towards the far edge of the ribbon */
  function gyAt(pt, lat) { return pt.p[1] - GDROP - GSIDE * Math.min(1, Math.abs(lat) / HW); }
  /* yaw that turns a model's +z front towards the course (side = -1 left, +1 right) */
  function facing(pt, side) { return Math.atan2(-side * pt.r[0], -side * pt.r[2]); }

  /* competition halfpipe edge lines: red and blue painted bands running lengthwise near both rims.
     The ramp UV runs u = across the width (0 = one rim, 1 = the other), v = along the course, so the bands are
     columns of the texture. Mirrored about the centre: outer red, inner blue, on each side. */
  var PAINT_RED = [224, 40, 46], PAINT_BLUE = [21, 102, 214];
  var PAINT_BANDS = [
    { a: 6, b: 14, c: PAINT_RED },
    { a: 17, b: 25, c: PAINT_BLUE },
    { a: 230, b: 238, c: PAINT_BLUE },
    { a: 241, b: 249, c: PAINT_RED }
  ];
  /* coverage of the paint on texel column x (1 inside a band, 0.5 on its feathered edge) */
  function paintAt(x) {
    for (var b = 0; b < PAINT_BANDS.length; b++) {
      var p = PAINT_BANDS[b];
      if (x >= p.a && x <= p.b) return { c: p.c, f: 1 };
      if (x === p.a - 1 || x === p.b + 1) return { c: p.c, f: 0.5 };
    }
    return null;
  }

  /* groomed corduroy: vertical grooves (height field), turned into an albedo, a normal map and a roughness map */
  function snowMaps() {
    var n = 256, rnd = prng(4242), h = new Float32Array(n * n), x, y, i;
    for (y = 0; y < n; y++) for (x = 0; x < n; x++) {
      var ridge = 0.5 + 0.5 * Math.cos(2 * PI * x / 8);
      h[y * n + x] = ridge * 0.8 + (rnd() - 0.5) * 0.12;
    }
    var A = cv(n, n), R = cv(n, n), N = cv(n, n);
    if (!A || !R || !N) return null;
    var ia = A.g.createImageData(n, n), ir = R.g.createImageData(n, n), inn = N.g.createImageData(n, n);
    var da = ia.data, dr = ir.data, dn = inn.data, sp;
    var paintCol = new Array(n), px;
    for (px = 0; px < n; px++) paintCol[px] = paintAt(px);
    for (i = 0; i < n * n; i++) {
      var v = h[i], k = i * 4;
      sp = rnd() < 0.004 ? 255 : 0;
      var br = 226 + v * 22 + sp, bg = 236 + v * 14 + sp, bb = 248 + v * 7, rg = 150 + (1 - v) * 60, pc = paintCol[i % n];
      if (pc) {
        /* painted lines: slightly glossier than the snow, with a little brush variation and the groove shading kept */
        var f = pc.f, sh = (0.88 + 0.12 * v) * (0.96 + 0.08 * rnd());
        br = br * (1 - f) + pc.c[0] * sh * f; bg = bg * (1 - f) + pc.c[1] * sh * f; bb = bb * (1 - f) + pc.c[2] * sh * f;
        rg = rg * (1 - f) + 110 * f;
      }
      da[k] = clamp(br, 0, 255); da[k + 1] = clamp(bg, 0, 255); da[k + 2] = clamp(bb, 0, 255); da[k + 3] = 255;
      dr[k] = dr[k + 1] = dr[k + 2] = clamp(rg, 0, 255); dr[k + 3] = 255;
    }
    for (y = 0; y < n; y++) for (x = 0; x < n; x++) {
      var xl = h[y * n + ((x - 1 + n) % n)], xr = h[y * n + ((x + 1) % n)];
      var yu = h[((y - 1 + n) % n) * n + x], yd = h[((y + 1) % n) * n + x];
      var nx = (xl - xr) * 2.2, ny = (yu - yd) * 2.2, nz = 1, l = Math.sqrt(nx * nx + ny * ny + nz * nz), kk = (y * n + x) * 4;
      dn[kk] = ((nx / l) * 0.5 + 0.5) * 255; dn[kk + 1] = ((ny / l) * 0.5 + 0.5) * 255; dn[kk + 2] = ((nz / l) * 0.5 + 0.5) * 255; dn[kk + 3] = 255;
    }
    A.g.putImageData(ia, 0, 0); R.g.putImageData(ir, 0, 0); N.g.putImageData(inn, 0, 0);
    return { albedo: A.c, rough: R.c, normal: N.c };
  }
  /* soft round snowflake sprite */
  function flakeCanvas() {
    var o = cv(64, 64); if (!o) return null;
    var rg = o.g.createRadialGradient(32, 32, 0, 32, 32, 32);
    rg.addColorStop(0, 'rgba(255,255,255,1)'); rg.addColorStop(0.45, 'rgba(255,255,255,0.8)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
    o.g.fillStyle = rg; o.g.fillRect(0, 0, 64, 64);
    return o.c;
  }

  /* merged puffy clouds, one draw call each (white, crisp) */
  function puffGeometry(T, rnd, parts) {
    var base = new T.SphereGeometry(1, 9, 6), bp = base.attributes.position.array, bi = base.index.array;
    var nv = bp.length / 3, pos = new Float32Array(parts * nv * 3), idx = new Uint32Array(parts * bi.length), k, j, vo = 0, io = 0;
    for (k = 0; k < parts; k++) {
      var cx = (rnd() - 0.5) * 2.4, cy = (rnd() - 0.5) * 0.6 + (k ? 0.1 : 0), cz = (rnd() - 0.5) * 1.2, s = 0.55 + rnd() * 0.55;
      for (j = 0; j < nv; j++) { pos[vo++] = bp[j * 3] * s + cx; pos[vo++] = bp[j * 3 + 1] * s * 0.85 + cy; pos[vo++] = bp[j * 3 + 2] * s + cz; }
      for (j = 0; j < bi.length; j++) idx[io++] = bi[j] + k * nv;
    }
    base.dispose();
    var g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(pos, 3));
    g.setIndex(new T.BufferAttribute(idx, 1));
    g.computeVertexNormals();
    return g;
  }

  /* low-poly snowy peaks ringing the valley (one merged geometry, vertex coloured: rock, forest, snowline) */
  function mountainGeometry(T, rnd, AR) {
    var P = [], C = [], S = 8, NP = AR.length;
    var rock = [0.33, 0.40, 0.52], dark = [0.20, 0.30, 0.36], snow = [0.97, 0.98, 1.0];
    function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
    function tri(a, b, c, ca, cb, cc) { P.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]); C.push(ca[0], ca[1], ca[2], cb[0], cb[1], cb[2], cc[0], cc[1], cc[2]); }
    for (var k = 0; k < 70; k++) {
      var pt = AR[(rnd() * NP) | 0], side = rnd() < 0.5 ? -1 : 1, lat = side * (15000 + rnd() * 11000);
      var cx = pt.p[0] + pt.r[0] * lat, cz = pt.p[2] + pt.r[2] * lat, base = pt.p[1] - 2600;
      var R = 2600 + rnd() * 2400, H = 2600 + rnd() * 2600;
      if (!clearAllXZ(AR, cx, cz, KEEP_XZ + R * 1.2)) continue;
      var r0 = [], r1 = [], s, ang, j0, j1;
      for (s = 0; s < S; s++) {
        ang = s / S * PI * 2; j0 = 0.85 + 0.3 * rnd(); j1 = 0.8 + 0.25 * rnd();
        r0.push([cx + Math.cos(ang) * R * j0, base, cz + Math.sin(ang) * R * j0]);
        r1.push([cx + Math.cos(ang) * R * 0.55 * j1, base + H * 0.55, cz + Math.sin(ang) * R * 0.55 * j1]);
      }
      var apex = [cx, base + H * (1 + 0.1 * rnd()), cz];
      var c0 = mix(dark, rock, rnd() * 0.5), c1 = mix(rock, snow, 0.45 + rnd() * 0.3);
      for (s = 0; s < S; s++) {
        var s2 = (s + 1) % S;
        tri(r0[s], r1[s2], r0[s2], c0, c1, c0);
        tri(r0[s], r1[s], r1[s2], c0, c1, c1);
        tri(r1[s], apex, r1[s2], c1, snow, c1);
      }
    }
    var g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(C, 3));
    g.computeVertexNormals();
    return g;
  }

  function themeWinterpipe(ctx) {
    var T = ctx.THREE || window.THREE, rnd = ctx.rnd || Math.random, AR = ctx.path || [];
    var own = [], nat = [], placed = [], hiddenClouds = [], i, k;
    function keep(o) { own.push(o); return o; }
    function put(o) { call(ctx, 'add', o); placed.push(o); return o; }

    /* ---------- look: crisp winter-games sky, bright sun, soft snow bounce */
    call(ctx, 'setSky', [0.08, 0.20, 0.52], [0.42, 0.58, 0.80], [0.95, 0.72, 0.62], 1.1);
    call(ctx, 'setEnv', 1.0);
    call(ctx, 'setLights', { hemi: 0.95, sun: 1.9, sunColor: 0xfff3e0, hemiSky: 0xd6ecff, hemiGround: 0xeef3fa });
    call(ctx, 'setTone', 0.95, 'aces');
    call(ctx, 'setPost', { bloom: 0.26, bloomThreshold: 0.9, saturation: 1.08, contrast: 1.14, exposure: 0.95, tint: [0.98, 1.0, 1.03], lift: [0, 0, 0.01], vignette: 0.28, grain: 0, aberration: 0, scanlines: 0, speedBlur: 0.25, rays: 0.3 });
    call(ctx, 'setGodRays', 0.3, [1.0, 0.96, 0.86]);
    call(ctx, 'recolorRamps', [0xf4f8ff, 0xe6f0fb, 0xdbe9f7], 0.95, 1.05);
    call(ctx, 'rimColor', 0xbfe6ff);
    call(ctx, 'streakColor', 0xffffff);
    call(ctx, 'setHud', { font: '"Trebuchet MS",Verdana,sans-serif', accent: '#7fd8ff', accent2: '#ffffff', text: '#f4fbff' });
    setProp(ctx.fog, 'near', 3000); setProp(ctx.fog, 'far', 32000);
    if (ctx.islands) ctx.islands.visible = false;   /* the winter valley replaces the stock floating islands */

    /* ---------- ramp: groomed corduroy snow (PBR with sheen for the soft snow look) */
    var rm = ctx.rampMat, sm = snowMaps();
    if (sm) {
      call(ctx, 'setRampMaps', { map: sm.albedo, normalMap: sm.normal, roughnessMap: sm.rough, normalScale: [0.6, 0.6] });
    }
    setProp(rm, 'roughness', 1.0); setProp(rm, 'metalness', 0.0); setProp(rm, 'envMapIntensity', 1.2);
    call(ctx, 'setRampFx', { macro: 0.18, wear: 0.08, detail: 0.35, scale: 1.0, wet: 0, dust: 0, clearcoat: 0.2, clearcoatRoughness: 0.4, sheen: 0.5, sheenColor: [0.9, 0.95, 1.0] });
    var sl = ctx.slabMat; if (sl) { try { sl.color.setHex(0xdfe9f5); sl.roughness = 0.8; sl.metalness = 0; } catch (e) {} }

    /* ---------- clouds: a few bright cumulus puffs */
    var cloudMat = keep(new T.MeshLambertMaterial({ color: 0xffffff, emissive: 0xf2f7ff, emissiveIntensity: 0.12, fog: true }));
    var cloudGeo = [keep(puffGeometry(T, rnd, 4)), keep(puffGeometry(T, rnd, 5)), keep(puffGeometry(T, rnd, 6))];
    call(ctx, 'replaceClouds', function (THREE_, r) {
      var m = new THREE_.Mesh(cloudGeo[(r() * cloudGeo.length) | 0], cloudMat), s = 260 + r() * 340;
      m.scale.set(s * 1.6, s, s * 1.1); m.rotation.y = r() * PI * 2; m.frustumCulled = false;
      return m;
    });

    var cgs = (ctx.clouds && ctx.clouds.children) || [];
    for (k = 0; k < cgs.length; k++) {
      if (!clearAllXZ(AR, cgs[k].position.x, cgs[k].position.z, 3800)) { cgs[k].visible = false; hiddenClouds.push(cgs[k]); }
    }

    if (AR.length > 4) {
      var NP = AR.length, PK = 'winterpipe';
      /* standard PBR material for hand-placed models (vertex colours come from the pack palette) */
      var modelMat = keep(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.0, envMapIntensity: 0.9 }));
      function place(id, x, y, z, h, ry) {
        var g = NatureKit.geometry(PACK, id); if (!g) return null;
        var m = new T.Mesh(g, modelMat); m.position.set(x, y, z); m.rotation.y = ry; m.scale.setScalar(h / Math.max(0.01, g.userData.h));
        return put(m);
      }

      /* valley floor ribbon: snow field 1600 below the course, falling away towards the far edge (matches gyAt) */
      var fp = [], fc = [], fi = [], nr = 0, HWS = HW, fq, fs;
      for (fq = 0; fq < NP; fq += 3) {
        var P = AR[fq];
        for (fs = -1; fs <= 1.0001; fs += 0.25) {
          fp.push(P.p[0] + P.r[0] * fs * HWS, P.p[1] - GDROP - GSIDE * Math.abs(fs), P.p[2] + P.r[2] * fs * HWS);
          var sh = 0.95 + 0.05 * Math.sin(fq * 0.5 + fs * 7); fc.push(0.9 * sh, 0.94 * sh, 0.99 * sh);
        }
        nr++;
      }
      for (var a = 0; a < nr - 1; a++) for (var b = 0; b < 8; b++) { var i0 = a * 9 + b, i1 = i0 + 9; fi.push(i0, i1, i0 + 1, i1, i1 + 1, i0 + 1); }
      var fg = keep(new T.BufferGeometry());
      fg.setAttribute('position', new T.Float32BufferAttribute(fp, 3)); fg.setAttribute('color', new T.Float32BufferAttribute(fc, 3)); fg.setIndex(fi); fg.computeVertexNormals();
      var floorMat = keep(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }));
      var floorMesh = new T.Mesh(fg, floorMat); put(floorMesh);

      /* mountains ringing the valley, far beyond the flight corridor */
      var mg = keep(mountainGeometry(T, rnd, AR));
      var mtn = new T.Mesh(mg, keep(new T.MeshLambertMaterial({ vertexColors: true, flatShading: true })));
      mtn.frustumCulled = false; put(mtn);

      /* scenery through NatureKit: snowy pines and birches, snow bushes and rocks, flags, banners, light posts */
      var groundY = function (x, z, pt) { return gyAt(pt, latOf(x, z, pt)); };
      nat.push(NatureKit.scatter(scatterCtx(ctx, AR), { path: AR, seed: 7301, chunks: 2, far: 22000, items: [
        { pack: PACK, ids: ['pine_snow_1', 'pine_snow_3', 'pine_snow_5', 'common_snow_2', 'birch_snow_1'], n: 170, h: [560, 980], lat: [MINLAT, 6200], bias: 1.0, sway: 0.02, jitter: 0.12, spread: 400, tilt: 0.06, y: groundY },
        { pack: PACK, ids: ['bush_snow_1', 'bush_snow_2'], n: 110, h: [80, 150], lat: [MINLAT, 4600], bias: 1.0, sway: 0.03, jitter: 0.1, spread: 300, y: groundY },
        { pack: PACK, ids: ['rock_snow_1', 'rock_snow_3', 'rock_snow_5', 'stump_snow'], n: 80, h: [120, 380], lat: [MINLAT, 7500], bias: 1.1, sway: 0, spread: 400, tilt: 0.1, sink: 0.15, y: groundY },
        { pack: PACK, ids: ['banner_red', 'banner_green'], n: 26, h: [560, 700], lat: [3100, 3600], bias: 1.0, sway: 0.05, spread: 120, y: groundY },
        { pack: PACK, ids: ['light_post'], n: 34, h: [480, 560], lat: [3000, 4200], bias: 1.0, sway: 0.01, spread: 200, y: groundY },
        { pack: PACK, ids: ['flag_checkers', 'flag_green', 'flag_red'], n: 70, h: [340, 460], lat: [3050, 3150], bias: 1.0, sway: 0.06, spread: 60, y: groundY }
      ] }));

      /* spectator grandstands along both sides, facing the course */
      for (k = 0; k < 6; k++) {
        var gi = Math.floor((k + 0.5) * (NP - 30) / 6), gpt = AR[gi], gside = (k % 2) ? 1 : -1, glat = gside * 3700;
        var gx = gpt.p[0] + gpt.r[0] * glat, gz = gpt.p[2] + gpt.r[2] * glat;
        if (clearAllXZ(AR, gx, gz, 3300)) place(k % 3 === 0 ? 'grandstand_covered' : 'grandstand', gx, gyAt(gpt, glat), gz, 460, facing(gpt, gside));
      }
      /* judges towers, one near the start and one near the finish */
      var jt = [[Math.floor(NP * 0.22), -1], [NP - 40, 1]];
      for (k = 0; k < jt.length; k++) {
        var jpt = AR[jt[k][0]], jside = jt[k][1], jlat = jside * 3900;
        if (clearAllXZ(AR, jpt.p[0] + jpt.r[0] * jlat, jpt.p[2] + jpt.r[2] * jlat, 3300)) place('judge_tower', jpt.p[0] + jpt.r[0] * jlat, gyAt(jpt, jlat), jpt.p[2] + jpt.r[2] * jlat, 760, facing(jpt, jside));
      }

      /* ski lift: pylons on both sides, sagging cables between them, a gondola car hanging at mid span */
      var LAT = 4300, TOP = 900, cableMat = keep(new T.LineBasicMaterial({ color: 0x1d2630 }));
      var towerMat = keep(new T.MeshStandardMaterial({ color: 0xc9d3dd, roughness: 0.5, metalness: 0.4, envMapIntensity: 0.9 }));
      var towerGeo = keep(new T.BoxGeometry(18, 1, 18));
      var carMat = keep(new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5, metalness: 0.05, envMapIntensity: 0.8 }));
      var carGeo = keep(new T.BoxGeometry(70, 90, 70));
      var cablePts = [], cars = [], carCols = [0xe53935, 0xfdd835, 0x1e88e5, 0x43a047];
      var towers = [], dmy = new T.Object3D(), cc = new T.Color();
      for (var sd = -1; sd <= 1; sd += 2) {
        var tw = [];
        for (k = 0; k < 6; k++) {
          var ti = Math.floor((k + 0.5) * (NP - 30) / 6), tpt = AR[ti], tlat = sd * LAT;
          var tx = tpt.p[0] + tpt.r[0] * tlat, tz = tpt.p[2] + tpt.r[2] * tlat, ty = gyAt(tpt, tlat);
          if (clearAllXZ(AR, tx, tz, KEEP_SCATTER)) towers.push([tx, ty, tz]);
          tw.push([tx, ty + TOP * 0.95, tz, clearAllXZ(AR, tx, tz, KEEP_SCATTER)]);
        }
        for (k = 0; k + 1 < tw.length; k++) {
          var A = tw[k], B = tw[k + 1], SEG = 8, ok2 = A[3] && B[3], sp = [], carP = [];
          for (i = 0; i <= SEG; i++) {
            var t = i / SEG, cx2 = A[0] + (B[0] - A[0]) * t, cz2 = A[2] + (B[2] - A[2]) * t, cy2 = A[1] + (B[1] - A[1]) * t - 220 * Math.sin(PI * t);
            sp.push([cx2, cy2, cz2]);
            if (!clearAllXZ(AR, cx2, cz2, KEEP_SCATTER)) ok2 = false;
          }
          /* two gondola cars per span, hanging below the cable */
          for (i = 0; i < 2; i++) {
            var tt = i ? 0.7 : 0.3, gx2 = A[0] + (B[0] - A[0]) * tt, gz2 = A[2] + (B[2] - A[2]) * tt;
            carP.push([gx2, A[1] + (B[1] - A[1]) * tt - 220 * Math.sin(PI * tt) - 150, gz2]);
            if (!clearAllXZ(AR, gx2, gz2, KEEP_SCATTER)) ok2 = false;
          }
          if (!ok2) continue;
          for (i = 1; i <= SEG; i++) cablePts.push(sp[i - 1][0], sp[i - 1][1], sp[i - 1][2], sp[i][0], sp[i][1], sp[i][2]);
          for (i = 0; i < carP.length; i++) cars.push(carP[i]);
        }
      }
      if (towers.length) {
        var tim = new T.InstancedMesh(towerGeo, towerMat, towers.length);
        for (i = 0; i < towers.length; i++) {
          dmy.position.set(towers[i][0], towers[i][1] + TOP / 2, towers[i][2]); dmy.rotation.set(0, 0, 0); dmy.scale.set(1, TOP, 1); dmy.updateMatrix();
          tim.setMatrixAt(i, dmy.matrix);
        }
        tim.instanceMatrix.needsUpdate = true; tim.computeBoundingSphere(); tim.castShadow = false; tim.receiveShadow = false; put(tim);
      }
      if (cablePts.length) {
        var cg = keep(new T.BufferGeometry()); cg.setAttribute('position', new T.Float32BufferAttribute(cablePts, 3));
        put(new T.LineSegments(cg, cableMat));
      }
      if (cars.length) {
        var cim = new T.InstancedMesh(carGeo, carMat, cars.length);
        for (i = 0; i < cars.length; i++) {
          dmy.position.set(cars[i][0], cars[i][1], cars[i][2]); dmy.rotation.set(0, 0, 0); dmy.scale.set(1, 1, 1); dmy.updateMatrix();
          cim.setMatrixAt(i, dmy.matrix); cc.setHex(carCols[i % carCols.length]); cim.setColorAt(i, cc);
        }
        cim.instanceMatrix.needsUpdate = true; if (cim.instanceColor) cim.instanceColor.needsUpdate = true; cim.computeBoundingSphere();
        cim.castShadow = false; cim.receiveShadow = false; put(cim);
      }
    }

    /* ---------- light falling snow around the player (camera-relative, wraps; light, not heavy) */
    var flakeTex = flakeCanvas();
    if (flakeTex) {
      var ft = keep(new T.CanvasTexture(flakeTex)), n = 260, R = 1800, D = 2 * R;
      var pos = new Float32Array(n * 3), prand = prng(9191);
      for (i = 0; i < n; i++) { pos[i * 3] = (prand() - 0.5) * D; pos[i * 3 + 1] = (prand() - 0.5) * D; pos[i * 3 + 2] = (prand() - 0.5) * D; }
      var pg = keep(new T.BufferGeometry());
      pg.setAttribute('position', new T.BufferAttribute(pos, 3));
      var pm = keep(new T.PointsMaterial({ size: 24, map: ft, color: 0xffffff, transparent: true, opacity: 0.75, depthWrite: false, sizeAttenuation: true, fog: false }));
      var pts = new T.Points(pg, pm); pts.frustumCulled = false; put(pts);
      var origin = { x: 0, y: 0, z: 0 };
      call(ctx, 'addAnimated', function (t, dt) {
        var cp = ctx.camera ? ctx.camera.position : origin, step = dt || 0.016;
        for (var j = 0; j < n; j++) {
          var q = j * 3;
          pos[q] += Math.sin(t * 0.5 + j) * 12 * step;
          pos[q + 1] -= (45 + (j % 5) * 9) * step;
          pos[q + 2] += Math.cos(t * 0.4 + j * 1.3) * 12 * step;
          pos[q] = cp.x + ((pos[q] - cp.x + R) % D + D) % D - R;
          pos[q + 1] = cp.y + ((pos[q + 1] - cp.y + R) % D + D) % D - R;
          pos[q + 2] = cp.z + ((pos[q + 2] - cp.z + R) % D + D) % D - R;
        }
        pg.attributes.position.needsUpdate = true;
      });
    }

    /* animated scenery (NatureKit sway + chunk visibility) */
    if (nat.length) call(ctx, 'addAnimated', function (t) { for (var ni = 0; ni < nat.length; ni++) nat[ni].update(ctx.camera, t); });

    return function () {
      for (var a = 0; a < nat.length; a++) { try { nat[a].dispose(); } catch (e) {} }
      nat.length = 0;
      for (var p = 0; p < placed.length; p++) { try { if (placed[p].parent) placed[p].parent.remove(placed[p]); } catch (e) {} }
      placed.length = 0;
      for (var h = 0; h < hiddenClouds.length; h++) { try { hiddenClouds[h].visible = true; } catch (e) {} }
      hiddenClouds.length = 0;
      for (var q = 0; q < own.length; q++) { try { own[q].dispose(); } catch (e) {} }
      own.length = 0;
    };
  }

  (window.ThemePack = window.ThemePack || []).push({ id: 'winterpipe', name: 'Winter Games Halfpipe', apply: themeWinterpipe });
})();
