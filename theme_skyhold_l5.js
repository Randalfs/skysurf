/* SKYHOLD KINGDOM - detail layer 5 (cohesion and polish pass), wraps the skyhold stack after layers 1-3.
   Ramp: procedural cobble colour, normal and roughness maps (ctx.setRampMaps), matched to the warm stone palette.
   Light: brighter golden-hour sky, lifted hemisphere and sun, a little more saturation, fog pushed back so the far scenery reads.
   Ground cover: about 4000 grass tufts (one merged three-blade geometry) and about 800 flower dots in 42 meadow patches,
   2800-5400 units to the side of the course, sorted into 8 course zones so the far ones can be hidden.
   Mid-distance set dressing: two walled courts with corner towers and a keep (7000-9800 out), three orchard blocks with a
   farmstead each (4600-7200 out), and 24 low hills (3600-8800 out).
   Track safety: every instance is tested against all course points (grid index) at 2600 units horizontally plus its own
   footprint radius. Ground items sit on the valley ribbon about 1600 below the course, so nothing hovers over the run.
   Lambert and Standard materials only, no shadows, no per-frame allocations, nothing marked noClear.
   Disposes what it creates; NatureKit geometry is cached and shared, so it is not disposed here. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'skyhold') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('skyhold l5', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var PI = Math.PI, TAU = PI * 2, PACK = 'skyhold', PACK2 = 'skyhold_l2', HW = 16000, TRACK = 2600, GRID = 1000, ZONES = 8;
  var GRASS = [0x6fae4a, 0x8cc65a, 0x5f9c3f, 0x9fcf6a, 0xb9d46c, 0x7dbb4f];
  var FLOWERS = [0xff8fb8, 0xffe066, 0xffffff, 0xb08cff, 0xff9d4d];
  var HILLS = [0x5e9b43, 0x78b14f, 0x4c8a3a, 0x8fbf5a, 0x6aa04a];

  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function hash2(x, y, s) { var v = Math.sin(x * 12.9898 + y * 78.233 + s * 37.719) * 43758.5453; return v - Math.floor(v); }
  function call(ctx, name) {
    var a = Array.prototype.slice.call(arguments, 2);
    try { if (ctx && typeof ctx[name] === 'function') return ctx[name].apply(ctx, a); } catch (e) {}
  }
  function cvs(w, h) {
    try { var c = document.createElement('canvas'); c.width = w; c.height = h; var g = c.getContext('2d'); return g ? { c: c, g: g } : null; } catch (e) { return null; }
  }
  function allMats(hex, over) {
    var MATS = ['colormap', 'bricks', 'stonesPainted', 'stones', 'tree', 'Wood', 'Green', 'White', 'Black', 'DarkGreen', 'Cyan', 'Yellow', 'Rock'], o = {}, k;
    for (k = 0; k < MATS.length; k++) o[MATS[k]] = hex;
    if (over) for (k in over) o[k] = over[k];
    return o;
  }
  var PAL = {
    l5_stone: allMats('#e6d2a6', { Black: '#4e5261', Cyan: '#a6dcf2', Rock: '#b3a68a', Wood: '#7a5a3a' }),
    l5_roof: allMats('#b5503a', { White: '#f4ecd8', Yellow: '#e7b13c', Wood: '#7a4a2c' })
  };
  /* model piece in a court or orchard frame: lx/lz across and forward, ly up; W/D/H in world units (W null = uniform by H) */
  function piece(pk, id, pal, lx, ly, lz, W, H, D, yaw) {
    return { pk: pk, id: id, palette: pal ? PAL[pal] : null, palKey: pal || null, lx: lx, ly: ly, lz: lz, W: W, H: H, D: D, yaw: yaw || 0 };
  }

  /* procedural ramp set: 256px cobble (bevelled stones, 3px mortar, staggered rows), normal from height, roughness */
  function rampTextures() {
    var N = 256, S = 64, R = 32, MORT = 3, K = 2.5, i, x, y, p;
    var h = new Float32Array(N * N), tone = new Float32Array(32), srn = new Float32Array(32);
    for (i = 0; i < 32; i++) { tone[i] = hash2(i, 1.7, 2) * 2 - 1; srn[i] = hash2(i, 4.3, 5); }
    var mapD = new Uint8ClampedArray(N * N * 4), rouD = new Uint8ClampedArray(N * N * 4), nrmD = new Uint8ClampedArray(N * N * 4);
    for (y = 0; y < N; y++) {
      var row = (y / R) | 0, ly = y % R;
      for (x = 0; x < N; x++) {
        var off = (row & 1) ? S / 2 : 0, xx = (x + off) % N, col = (xx / S) | 0, lx = xx % S, sid = row * 4 + col;
        var d = Math.min(Math.min(lx, S - 1 - lx), Math.min(ly, R - 1 - ly)), n = hash2(x, y, 11), mortar = d < MORT;
        var bev = mortar ? 0 : Math.min(1, (d - MORT) / 6);
        p = y * N + x;
        h[p] = (mortar ? 0 : (0.45 + 0.55 * bev) * (0.92 + 0.08 * srn[sid])) + (n - 0.5) * 0.02;
        var v = mortar ? 112 + (n - 0.5) * 26 : 196 + tone[sid] * 20 + (n - 0.5) * 22 - (bev < 0.5 ? 8 : 0);
        if (!mortar && hash2(x, y, 12) > 0.994) v -= 48;
        mapD[p * 4] = v; mapD[p * 4 + 1] = v * 0.98; mapD[p * 4 + 2] = v * 0.94; mapD[p * 4 + 3] = 255;
        var rg = (mortar ? 0.95 : 0.5 + 0.3 * hash2(x, y, 13)) * 255;
        rouD[p * 4] = rg; rouD[p * 4 + 1] = rg; rouD[p * 4 + 2] = rg; rouD[p * 4 + 3] = 255;
      }
    }
    for (y = 0; y < N; y++) for (x = 0; x < N; x++) {
      p = y * N + x;
      var dx = h[y * N + (x + 1) % N] - h[y * N + (x + N - 1) % N], dy = h[((y + 1) % N) * N + x] - h[((y + N - 1) % N) * N + x];
      var nx = -dx * K, ny = dy * K, nz = 1, L = Math.sqrt(nx * nx + ny * ny + nz * nz);
      nrmD[p * 4] = (nx / L * 0.5 + 0.5) * 255; nrmD[p * 4 + 1] = (ny / L * 0.5 + 0.5) * 255; nrmD[p * 4 + 2] = (nz / L * 0.5 + 0.5) * 255; nrmD[p * 4 + 3] = 255;
    }
    function toCanvas(data) {
      var o = cvs(N, N); if (!o) return null;
      var img = o.g.createImageData(N, N); img.data.set(data); o.g.putImageData(img, 0, 0); return o.c;
    }
    var map = toCanvas(mapD), normal = toCanvas(nrmD), rough = toCanvas(rouD);
    return (map && normal && rough) ? { map: map, normal: normal, rough: rough } : null;
  }

  /* tuft: three thin blades, unit height, base at y=0, vertex colour darkens toward the root (instance colour tints it) */
  function tuftGeometry(T) {
    var pos = [], col = [], idx = [], b, a, ax, az, sx, sz, lean, base;
    for (b = 0; b < 3; b++) {
      a = b * 2.1 + 0.3; ax = Math.cos(a); az = Math.sin(a); sx = -az; sz = ax;
      lean = 0.22 + 0.12 * (b % 2); base = pos.length / 3;
      pos.push(-sx * 0.05, 0, -sz * 0.05, sx * 0.05, 0, sz * 0.05, ax * lean, 1, az * lean);
      col.push(0.42, 0.42, 0.42, 0.42, 0.42, 0.42, 1, 1, 1);
      idx.push(base, base + 1, base + 2);
    }
    var g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    return g;
  }

  /* nearest course point through a 1000-unit grid: returns { d, i } and stops as soon as the ring bound is passed */
  function buildIndex(AR) {
    var PL = AR.length, cells = new Map(), q;
    function key(cx, cz) { return (cx + 100000) * 200003 + (cz + 100000); }
    for (q = 0; q < PL; q++) {
      var k = key(Math.floor(AR[q].p[0] / GRID), Math.floor(AR[q].p[2] / GRID)), a = cells.get(k);
      if (!a) cells.set(k, a = []);
      a.push(q);
    }
    return function nearest(x, z) {
      var cx = Math.floor(x / GRID), cz = Math.floor(z / GRID), best = Infinity, bi = 0, r, i, j, m;
      for (r = 0; r < 80; r++) {
        for (i = -r; i <= r; i++) for (j = -r; j <= r; j++) {
          if (r && Math.abs(i) !== r && Math.abs(j) !== r) continue;
          var cell = cells.get(key(cx + i, cz + j)); if (!cell) continue;
          for (m = 0; m < cell.length; m++) {
            var q2 = cell[m], dx = AR[q2].p[0] - x, dz = AR[q2].p[2] - z, dd = dx * dx + dz * dz;
            if (dd < best) { best = dd; bi = q2; }
          }
        }
        var reach = r * GRID;
        if (best < Infinity && reach * reach >= best) break;
      }
      return { d: Math.sqrt(best), i: bi };
    };
  }

  function build(ctx) {
    var T = ctx.THREE || window.THREE, AR = ctx.path || [], PL = AR.length;
    if (!T || PL < 8 || !window.NatureKit || !window.NaturePacks || !window.NaturePacks[PACK]) return null;
    var rnd = prng(5505), disposables = [], meshes = [], groups = [], alive = true, fr = 0, k, n, z;
    var nearest = buildIndex(AR), lastRow = Math.floor((PL - 1) / 3) * 3;
    var rm = ctx.rampMat, rmPrev = rm ? { nm: rm.normalMap, rough: rm.roughnessMap, ns: rm.normalScale ? rm.normalScale.clone() : null } : null;
    var dm = new T.Object3D(), cc = new T.Color();

    /* ---------- look: brighter golden hour, more saturated, fog pushed back */
    call(ctx, 'setSky', [0.12, 0.30, 0.72], [0.52, 0.66, 0.88], [0.98, 0.70, 0.44], 1.2);
    call(ctx, 'setEnv', 1.0);
    call(ctx, 'setLights', { hemi: 0.95, sun: 1.8, sunColor: 0xffe2b5, hemiSky: 0xcfeaff, hemiGround: 0x9ccf6a });
    call(ctx, 'setTone', 0.96, 'aces');
    call(ctx, 'setPost', { saturation: 1.22, contrast: 1.14, bloom: 0.4, bloomThreshold: 0.86, vignette: 0.32 });
    if (ctx.fog) { ctx.fog.near = 2200; ctx.fog.far = 24000; }

    /* ---------- ramp: procedural cobble colour, normal and roughness */
    var rt = rampTextures();
    if (rt) call(ctx, 'setRampMaps', { map: rt.map, normalMap: rt.normal, roughnessMap: rt.rough, normalScale: [0.8, 0.8] });

    /* ---------- valley ribbon height, same formula as theme_skyhold.js, so ground items stand on the drawn floor */
    function ribAt(P, fq, s) { return P.p[1] - 1600 - Math.abs(s) * 600 + (Math.sin(fq * 0.37 + s * 5) + Math.sin(fq * 0.11 - s * 9)) * 180; }
    function rowGround(fq, x, z) {
      var P = AR[fq], fs = clamp(((x - P.p[0]) * P.r[0] + (z - P.p[2]) * P.r[2]) / HW, -1, 1);
      var g = Math.min(0.75, -1 + Math.floor((fs + 1) * 4) / 4), t = clamp((fs - g) * 4, 0, 1);
      return lerp(ribAt(P, fq, g), ribAt(P, fq, g + 0.25), t);
    }
    function groundY(x, z, i) {
      var a = Math.floor(i / 3) * 3, b = Math.min(a + 3, lastRow), t = b > a ? clamp((i - a) / (b - a), 0, 1) : 0;
      return lerp(rowGround(a, x, z), rowGround(b, x, z), t) - 8;
    }
    /* course heading at index i as a rotation: local +z runs along the course, local +x across it */
    function headingRot(i) {
      var a = AR[Math.max(0, i - 2)], b = AR[Math.min(PL - 1, i + 2)], dx = b.p[0] - a.p[0], dz = b.p[2] - a.p[2];
      return (dx || dz) ? Math.atan2(dx, dz) : 0;
    }
    /* random spot lat0..lat1 units to one side of the course, clear by TRACK + rr from every course point */
    function pickSpot(lat0, lat1, rr, tries) {
      for (var t = 0; t < tries; t++) {
        var pi = (rnd() * PL) | 0, P = AR[pi], rl = Math.hypot(P.r[0], P.r[2]) || 1, side = rnd() < 0.5 ? -1 : 1, L = lat0 + rnd() * (lat1 - lat0);
        var x = P.p[0] + P.r[0] / rl * side * L, zz = P.p[2] + P.r[2] / rl * side * L, nr = nearest(x, zz);
        if (nr.d >= TRACK + rr) return { x: x, z: zz, i: nr.i };
      }
      return null;
    }
    function zoneOf(i) { return Math.min(ZONES - 1, Math.floor(i / PL * ZONES)); }

    /* ---------- draw helper: one InstancedMesh, registered for distance culling */
    function finish(im, far, mesh) {
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.computeBoundingSphere();
      im.castShadow = false; im.receiveShadow = false;
      im.matrixAutoUpdate = false; im.updateMatrix();
      call(ctx, 'add', im);
      meshes.push(im);
      groups.push({ m: im, c: im.boundingSphere.center, r: im.boundingSphere.radius, far: far });
    }

    /* ---------- geometry and materials this layer owns */
    var tuftGeo = tuftGeometry(T), flowGeo = new T.SphereGeometry(1, 6, 4), hillGeo = new T.SphereGeometry(1, 16, 8);
    var grassMat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
    var flowMat = new T.MeshLambertMaterial({ color: 0xffffff });
    var hillMat = new T.MeshLambertMaterial({ color: 0xffffff });
    var packMat = new T.MeshLambertMaterial({ vertexColors: true, color: 0xffffff });
    disposables.push(tuftGeo, flowGeo, hillGeo, grassMat, flowMat, hillMat, packMat);

    /* ---------- meadow ground cover: patches of tufts with flower dots, sorted by course zone */
    var zoneTuft = [], zoneFlow = [];
    for (z = 0; z < ZONES; z++) { zoneTuft.push([]); zoneFlow.push([]); }
    function addGround(x, zc) {
      var nr = nearest(x, zc);
      if (nr.d < TRACK + 40) return;
      var zi = zoneOf(nr.i), y = groundY(x, zc, nr.i), h = 55 + rnd() * 70;
      zoneTuft[zi].push([x, y - 4, zc, rnd() * TAU, h * (0.8 + rnd() * 0.5), h, GRASS[(rnd() * GRASS.length) | 0]]);
      if (rnd() < 0.2) zoneFlow[zi].push([x + (rnd() - 0.5) * 40, y + h * 0.85 + rnd() * 20, zc + (rnd() - 0.5) * 40, 4 + rnd() * 3, FLOWERS[(rnd() * FLOWERS.length) | 0]]);
    }
    var PATCHES = 42, a2, d2, nT;
    for (k = 0; k < PATCHES; k++) {
      var sp = pickSpot(2800, 5400, 520, 14);
      if (!sp) continue;
      var PR = 380 + rnd() * 340;
      nT = 70 + ((rnd() * 70) | 0);
      for (n = 0; n < nT; n++) {
        a2 = rnd() * TAU; d2 = Math.sqrt(rnd()) * PR;
        addGround(sp.x + Math.cos(a2) * d2, sp.z + Math.sin(a2) * d2);
      }
    }
    for (z = 0; z < ZONES; z++) {
      var tf = zoneTuft[z];
      if (tf.length) {
        var tim = new T.InstancedMesh(tuftGeo, grassMat, tf.length);
        for (n = 0; n < tf.length; n++) {
          var t0 = tf[n];
          dm.position.set(t0[0], t0[1], t0[2]); dm.rotation.set((rnd() - 0.5) * 0.15, t0[3], (rnd() - 0.5) * 0.15);
          dm.scale.set(t0[4], t0[5], t0[4]); dm.updateMatrix();
          tim.setMatrixAt(n, dm.matrix); tim.setColorAt(n, cc.setHex(t0[6]));
        }
        finish(tim, 9000);
      }
      var ff = zoneFlow[z];
      if (ff.length) {
        var fim = new T.InstancedMesh(flowGeo, flowMat, ff.length);
        for (n = 0; n < ff.length; n++) {
          var f0 = ff[n];
          dm.position.set(f0[0], f0[1], f0[2]); dm.rotation.set(0, 0, 0); dm.scale.setScalar(f0[3]); dm.updateMatrix();
          fim.setMatrixAt(n, dm.matrix); fim.setColorAt(n, cc.setHex(f0[4]));
        }
        finish(fim, 8000);
      }
    }

    /* ---------- low hills on the meadow floor, one instanced mesh */
    var hills = [];
    for (k = 0; k < 24; k++) {
      var R = 420 + rnd() * 480, hs = pickSpot(3600, 8800, R + 120, 20);
      if (!hs) continue;
      var ht = 0.3 + rnd() * 0.12;
      hills.push([hs.x, groundY(hs.x, hs.z, hs.i) - R * ht * 0.35, hs.z, R, ht, HILLS[(rnd() * HILLS.length) | 0], rnd() * TAU]);
    }
    if (hills.length) {
      var him = new T.InstancedMesh(hillGeo, hillMat, hills.length);
      for (n = 0; n < hills.length; n++) {
        var hh = hills[n];
        dm.position.set(hh[0], hh[1], hh[2]); dm.rotation.set(0, hh[6], 0); dm.scale.set(hh[3], hh[3] * hh[4], hh[3]); dm.updateMatrix();
        him.setMatrixAt(n, dm.matrix); him.setColorAt(n, cc.setHex(hh[5]));
      }
      finish(him, 14000);
    }

    /* ---------- kingdom pieces: buckets per (pack, model, palette), one InstancedMesh each */
    var BK = {};
    function addPiece(p, x, y, zc, yaw) {
      var g = window.NatureKit.geometry(p.pk, p.id, p.palette, p.palKey);
      if (!g) return;
      var hh2 = Math.max(0.01, g.userData.h), ww = Math.max(0.01, g.userData.w), sx, sy, sz;
      if (p.W) { sx = p.W / ww; sz = (p.D || p.W) / ww; sy = p.H / hh2; } else { sx = sy = sz = p.H / hh2; }
      var key = p.pk + '|' + p.id + '|' + (p.palKey || '');
      var b = BK[key] || (BK[key] = { pk: p.pk, id: p.id, palette: p.palette, palKey: p.palKey, items: [] });
      b.items.push([x, y, zc, yaw, sx, sy, sz, 0.9 + rnd() * 0.1]);
    }
    /* place a local piece list around (cx,cz), rotated by rot; each piece sits on the valley floor */
    function placeLocal(pieces, cx, cz, rot) {
      var c = Math.cos(rot), s = Math.sin(rot);
      for (var j = 0; j < pieces.length; j++) {
        var p = pieces[j], x = cx + p.lx * c + p.lz * s, zc = cz - p.lx * s + p.lz * c;
        var nr = nearest(x, zc), y = groundY(x, zc, nr.i) + p.ly;
        addPiece(p, x, y, zc, rot + p.yaw);
      }
    }
    /* walled court: eight battlement lengths with a gate gap, four corner towers, a keep and four trees inside */
    function courtPieces() {
      var out = [], R = 1300, s, a, tx, tz;
      for (s = 1; s < 8; s++) {
        a = s / 8 * TAU;
        out.push(piece(PACK, 'battlement', 'l5_stone', Math.cos(a) * R, 0, Math.sin(a) * R, 1000, 300, 240, Math.atan2(-Math.cos(a), -Math.sin(a))));
      }
      for (s = 0; s < 4; s++) {
        a = PI / 4 + s * PI / 2; tx = Math.cos(a) * R; tz = Math.sin(a) * R;
        out.push(piece(PACK, 'tower-square-base', 'l5_stone', tx, 0, tz, 560, 700, 560, 0));
        out.push(piece(PACK, 'tower-square-top-roof-high', 'l5_roof', tx, 700, tz, 600, 420, 600, PI / 4));
      }
      out.push(piece(PACK, 'tower-square-mid-windows', 'l5_stone', 0, 0, 0, 700, 1300, 700, 0));
      out.push(piece(PACK, 'tower-slant-roof', 'l5_roof', 0, 1300, 0, 780, 800, 780, 0));
      for (s = 0; s < 4; s++) {
        a = s * PI / 2 + PI / 4;
        out.push(piece(PACK, s % 2 ? 'tree-high' : 'tree-high-round', null, Math.cos(a) * 620, 0, Math.sin(a) * 620, null, 820 + s * 30, null, rnd() * TAU));
      }
      return out;
    }
    /* orchard block: 4 x 5 trees in rows along the course, with a small farmstead at one corner */
    function orchardPieces() {
      var out = [], r2, c2;
      for (r2 = 0; r2 < 5; r2++) for (c2 = 0; c2 < 4; c2++) {
        out.push(piece(PACK, ((r2 + c2) & 1) ? 'BirchTree_1' : 'CommonTree_1', null,
          (c2 - 1.5) * 300 + (rnd() - 0.5) * 60, 0, (r2 - 2) * 300 + (rnd() - 0.5) * 60, null, 430 + rnd() * 140, null, rnd() * TAU));
      }
      out.push(piece(PACK2, 'l2_hay_bale', null, -820, 0, -740, null, 90, null, rnd() * TAU));
      out.push(piece(PACK2, 'l2_hay_bale', null, -770, 0, -690, null, 95, null, rnd() * TAU));
      out.push(piece(PACK2, 'l2_cart', null, 830, 0, 760, null, 250, null, 0.6));
      out.push(piece(PACK2, 'l2_barrels', null, 800, 0, -700, null, 130, null, 0));
      out.push(piece(PACK2, 'l2_barrels', null, 860, 0, -640, null, 120, null, 1.3));
      return out;
    }

    for (k = 0; k < 2; k++) {
      var cs = pickSpot(7000, 9800, 1850, 40);
      if (cs) placeLocal(courtPieces(), cs.x, cs.z, rnd() * TAU);
    }
    for (k = 0; k < 3; k++) {
      /* 1500: the cart at (830, 760) from the orchard centre reaches about 1435 out, so the spot must be clear by that much */
      var os = pickSpot(4600, 7200, 1500, 40);
      if (os) placeLocal(orchardPieces(), os.x, os.z, headingRot(os.i));
    }
    Object.keys(BK).forEach(function (key) {
      var b = BK[key], g = window.NatureKit.geometry(b.pk, b.id, b.palette, b.palKey), cnt = b.items.length;
      if (!g || !cnt) return;
      var im = new T.InstancedMesh(g, packMat, cnt), q;
      for (q = 0; q < cnt; q++) {
        var it = b.items[q];
        dm.position.set(it[0], it[1], it[2]); dm.rotation.set(0, it[3], 0); dm.scale.set(it[4], it[5], it[6]); dm.updateMatrix();
        im.setMatrixAt(q, dm.matrix); im.setColorAt(q, cc.setRGB(it[7], it[7], it[7]));
      }
      finish(im, 16000);
    });

    /* ---------- distance culling every 12 frames, no allocations */
    call(ctx, 'addAnimated', function () {
      if (!alive || !ctx.camera || (fr++ % 12) !== 0) return;
      var p = ctx.camera.position;
      for (var gi = 0; gi < groups.length; gi++) {
        var G = groups[gi];
        G.m.visible = G.c.distanceTo(p) - G.r < G.far;
      }
    });

    return function dispose() {
      alive = false;
      for (var a = 0; a < meshes.length; a++) {
        var m = meshes[a];
        try { if (m.parent) m.parent.remove(m); m.dispose(); } catch (e) {}
      }
      for (var d = 0; d < disposables.length; d++) { try { disposables[d].dispose(); } catch (e) {} }
      meshes.length = 0; groups.length = 0; disposables.length = 0;
      if (rm && rmPrev) {
        rm.normalMap = rmPrev.nm; rm.roughnessMap = rmPrev.rough;
        if (rmPrev.ns) rm.normalScale.copy(rmPrev.ns);
        rm.needsUpdate = true;
      }
    };
  }
})();
