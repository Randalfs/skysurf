/* HAUNTED HOLLOW - detail layer 5: cohesion and polish.
   Wraps the 'hollow' ThemePack entry (base + layers 1-3 run first, this layer is applied on top and disposed with it).
   - Ramp: a new procedural flagstone set (colour, normal and roughness canvases generated in JS, no image files):
     four-by-four slabs with bevelled edges, dark joints, moss in the grooves, tileable noise for grain.
   - Look: brighter moonlit sky and fog, lifted hemisphere light, readable tone curve, lighter post grade.
   - Dense ground cover and mid-distance vignettes: plots of headstones, a mausoleum with obelisks, a glowing
     mushroom shrine, a lantern avenue, pumpkin patches, a wreck, a fenced crypt and a debris field. Clusters are
     placed 2900-5600 units sideways of the course and every single instance is checked against ALL course points
     with its own footprint added to the 2600-unit clearance. Everything sits on the ground below the course.
   Rendering: one InstancedMesh per model id (vertex colour base, per-instance tint), Lambert, no shadows,
   no per-frame work. Geometry from NatureKit is shared and never disposed here; materials and textures are. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'hollow') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('hollow l5', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var PI_2 = Math.PI / 2, TAU = Math.PI * 2, PACK = 'hollow', PACK2 = 'hollow_l2';
  var MIN_SIDE = 2600, LAT_LO = 2900, LAT_HI = 5600, DROP = 1100, CLUSTERS = 44, TRIES = 900;
  var FUNGI = ['#c98cff', '#7fe9d0', '#ffd1f0', '#9aa0c8', '#b58cff'];
  var FUNGI_ID = ['m_Fly_Agaric_Group_1', 'm_Bay_Bolete_Group_1', 'm_Amethyst_Deceiver_Group_1', 'm_Inky_Cap_Group_1'];
  var STONE = ['#a9a6c4', '#9e9cba', '#b4b1cf', '#8f8caa'];

  function call(ctx, name) {
    var a = Array.prototype.slice.call(arguments, 2);
    try { if (ctx && typeof ctx[name] === 'function') return ctx[name].apply(ctx, a); } catch (e) {}
  }
  function setProp(o, k, v) { try { if (o) o[k] = v; } catch (e) {} }
  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function pick(r, arr) { return arr[Math.floor(r() * arr.length) % arr.length]; }
  function packOf(id) { return (id.charAt(0) === 'k' || id.charAt(0) === 'c') ? PACK2 : PACK; }
  function canvas2(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

  /* ---------- procedural ramp: tileable value noise, flagstones with joints, moss and a derived normal map */
  function noiseGrid(r, n) { var a = new Float32Array(n * n), k; for (k = 0; k < a.length; k++) a[k] = r(); return a; }
  function noiseAt(a, n, u, v) {
    var x = u * n, y = v * n, x0 = Math.floor(x) % n, y0 = Math.floor(y) % n, x1 = (x0 + 1) % n, y1 = (y0 + 1) % n;
    var fx = x - Math.floor(x), fy = y - Math.floor(y);
    fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
    return (a[y0 * n + x0] * (1 - fx) + a[y0 * n + x1] * fx) * (1 - fy) + (a[y1 * n + x0] * (1 - fx) + a[y1 * n + x1] * fx) * fy;
  }
  function rampTextures(T) {
    var N = 256, TS = 64, J = 3, r = prng(909), g1 = noiseGrid(r, 4), g2 = noiseGrid(r, 8), g3 = noiseGrid(r, 16);
    var tone = [], k;
    for (k = 0; k < 16; k++) tone.push(0.92 + r() * 0.16);
    var H = new Float32Array(N * N), M = new Float32Array(N * N), B = new Float32Array(N * N), R = new Float32Array(N * N);
    var x, y;
    for (y = 0; y < N; y++) for (x = 0; x < N; x++) {
      var u = x / N, v = y / N, idx = y * N + x;
      var n = 0.55 * noiseAt(g1, 4, u, v) + 0.3 * noiseAt(g2, 8, u, v) + 0.15 * noiseAt(g3, 16, u, v);
      var dx = x % TS, dy = y % TS, edge = Math.min(dx, dy, TS - 1 - dx, TS - 1 - dy), groove = edge < J;
      var tid = Math.floor(y / TS) * 4 + Math.floor(x / TS), t = tone[tid];
      /* slab height: flat top with a 6px bevel down to the joint, a little noise on top */
      var bevel = groove ? 0 : Math.min(1, (edge - J) / 6);
      H[idx] = bevel * (0.85 + 0.15 * n);
      var moss = groove ? Math.min(1, 0.55 + (n - 0.4) * 1.2) : Math.max(0, Math.min(1, (n - 0.58) * 2.2)) * 0.6;
      M[idx] = moss;
      /* violet-grey stone, joints darker, grain from the noise */
      B[idx] = (0.40 + 0.08 * (t - 1) + (n - 0.5) * 0.14) * (groove ? 0.55 : 1);
      R[idx] = 0.55 + 0.3 * n;
    }
    var cc = canvas2(N, N), cg = cc.getContext('2d'), ci = cg.createImageData(N, N), cd = ci.data;
    var nc = canvas2(N, N), ng = nc.getContext('2d'), ni = ng.createImageData(N, N), nd = ni.data;
    var rc = canvas2(N, N), rg = rc.getContext('2d'), ri = rg.createImageData(N, N), rd = ri.data;
    var S = 4.5;
    for (y = 0; y < N; y++) for (x = 0; x < N; x++) {
      var p = (y * N + x), q = p * 4, b = B[p], m = M[p];
      /* stone is slightly cool, moss is a damp green that gets darker with depth */
      var sr = b * 0.96, sg = b * 1.0, sb = b * 1.1;
      var mr = 0.20 * (0.8 + 0.4 * b), mg = 0.40 * (0.8 + 0.4 * b), mb = 0.23 * (0.8 + 0.4 * b);
      cd[q] = (sr + (mr - sr) * m) * 255; cd[q + 1] = (sg + (mg - sg) * m) * 255; cd[q + 2] = (sb + (mb - sb) * m) * 255; cd[q + 3] = 255;
      var rough = R[p] + (0.92 - R[p]) * m; rd[q] = rd[q + 1] = rd[q + 2] = rough * 255; rd[q + 3] = 255;
      var hl = H[y * N + ((x - 1 + N) % N)], hr = H[y * N + ((x + 1) % N)], hu = H[((y - 1 + N) % N) * N + x], hd = H[((y + 1) % N) * N + x];
      var nx = (hl - hr) * S, ny = (hu - hd) * S, nz = 1, len = Math.sqrt(nx * nx + ny * ny + nz * nz);
      nd[q] = (nx / len * 0.5 + 0.5) * 255; nd[q + 1] = (ny / len * 0.5 + 0.5) * 255; nd[q + 2] = (nz / len * 0.5 + 0.5) * 255; nd[q + 3] = 255;
    }
    cg.putImageData(ci, 0, 0); ng.putImageData(ni, 0, 0); rg.putImageData(ri, 0, 0);
    function mk(c, srgb) { var t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4; if (srgb && T.SRGBColorSpace) t.colorSpace = T.SRGBColorSpace; t.needsUpdate = true; return t; }
    return { map: mk(cc, true), normalMap: mk(nc, false), roughnessMap: mk(rc, false) };
  }

  /* ---------- set-dressing vignettes. Each returns items in cluster space (x forward/back, z sideways, y unused):
     { id, x, z, yaw, h (world height), tint }. Heights are world units; place() scales each model to its h. */
  function it(id, x, z, yaw, h, tint) { return { id: id, x: x, z: z, yaw: yaw || 0, h: h, tint: tint }; }
  var KINDS = [
    /* headstone plot: 3x3 grid at 620 spacing (stones are ~500 wide, so 340 made them interpenetrate), crypt set behind */
    function (r) {
      var out = [], i, j, ids = ['g_gravestone-round', 'g_gravestone-cross-large', 'g_gravestone-broken', 'g_gravestone-decorative'];
      for (i = -1; i <= 1; i++) for (j = -1; j <= 1; j++) {
        if (r() < 0.2) continue;
        out.push(it(pick(r, ids), i * 620 + (r() - 0.5) * 60, j * 620 + (r() - 0.5) * 60, (r() - 0.5) * 0.5, 520 + r() * 240, pick(r, STONE)));
      }
      out.push(it('g_crypt-small', 0, -1700, 0, 1000 + r() * 200, '#9a97b8'));
      return out;
    },
    /* mausoleum: large crypt (about 1390 x 1800 half-extents at this height), obelisks outside its corners,
       lanterns flanking its sides, two small crypts beyond the ends. Positions keep every model clear of the crypt. */
    function (r) {
      var out = [it('g_crypt-large', 0, 0, 0, 1500, '#a6a3c8')], sx, sz;
      for (sx = -1; sx <= 1; sx += 2) for (sz = -1; sz <= 1; sz += 2) out.push(it('g_pillar-obelisk', sx * 1700, sz * 1450, 0, 1500, '#9a97b8'));
      out.push(it('g_lantern-glass', -1520, 0, 0, 420, '#ffe39a'), it('g_lantern-glass', 1520, 0, 0, 420, '#ffe39a'));
      out.push(it('g_crypt-small', 0, -2650, 0, 1000, '#9a97b8'), it('g_crypt-small', 0, 2650, 0, 1000, '#9a97b8'));
      return out;
    },
    /* glowing mushroom shrine: giant caps in a ring (caps are 1.1-1.7k wide, so the ring is wide enough for them not to overlap), a rock at the centre */
    function (r) {
      var out = [it('k_rocks', 0, 0, r() * TAU, 260, '#7a7a8a')], n = 8, k, a;
      for (k = 0; k < n; k++) {
        a = (k + r() * 0.4) / n * TAU;
        out.push(it(pick(r, FUNGI_ID), Math.cos(a) * (1800 + r() * 200), Math.sin(a) * (1800 + r() * 200), r() * TAU, 1100 + r() * 600, pick(r, FUNGI)));
      }
      return out;
    },
    /* lantern avenue: a row of glass lanterns with benches set along the avenue on either side */
    function (r) {
      var out = [], k;
      for (k = -3; k <= 3; k++) out.push(it('g_lantern-glass', k * 680, (k % 2 ? 110 : -110), 0, 420, '#ffe39a'));
      out.push(it('k_bench', 0, 300, 0, 230, '#6b5a4e'), it('k_bench', 0, -300, 0, 230, '#6b5a4e'));
      return out;
    },
    /* pumpkin patch: scattered pumpkins with a few tall carved ones */
    function (r) {
      var out = [], k, a, d;
      for (k = 0; k < 14; k++) { a = r() * TAU; d = Math.sqrt(r()) * 900; out.push(it('g_pumpkin', Math.cos(a) * d, Math.sin(a) * d, r() * TAU, 200 + r() * 100, '#ff9a3c')); }
      for (k = 0; k < 3; k++) { a = r() * TAU; d = 300 + r() * 500; out.push(it('g_pumpkin-tall-carved', Math.cos(a) * d, Math.sin(a) * d, r() * TAU, 480, '#ffb35a')); }
      return out;
    },
    /* wreck: dark debris, tyres and a splintered trunk */
    function (r) {
      var out = [], k, a, d;
      out.push(it('c_debris-bumper', 0, 0, r() * TAU, 180, '#3a3a40'), it('c_debris-door', 240, -120, 1.1, 230, '#4a5a6a'));
      for (k = 0; k < 4; k++) { a = r() * TAU; d = 150 + r() * 350; out.push(it('c_debris-tire', Math.cos(a) * d, Math.sin(a) * d, r() * TAU, 120, '#222226')); }
      out.push(it('k_trunk-long', 150, 240, 0.2, 160, '#6b5a4e'), it('k_debris', -280, -40, 0.8, 200, '#5a5060'));
      return out;
    },
    /* fenced crypt: broken iron fence in a ring around a small crypt */
    function (r) {
      var out = [it('g_crypt-small', 0, 0, 0, 1000, '#9a97b8')], k, a, ids = ['k_fence-damaged', 'k_fence-gate'];
      for (k = 0; k < 8; k++) {
        a = k / 8 * TAU;
        if (k === 3 || k === 7) continue;
        /* yaw that turns the fence's long (x) axis onto the ring tangent (-sin a, cos a) in rotation.y convention */
        out.push(it(k === 0 ? 'k_fence-gate' : pick(r, ids), Math.cos(a) * 1100, Math.sin(a) * 1100, -a - PI_2, 520, '#3a3d4c'));
      }
      return out;
    },
    /* debris field: rocks, wood and small fungi pushed around the ground */
    function (r) {
      var out = [], k, a, d;
      for (k = 0; k < 22; k++) {
        a = r() * TAU; d = Math.sqrt(r()) * 1500;
        out.push(it(pick(r, ['k_rocks', 'k_debris-wood', 'k_debris']), Math.cos(a) * d, Math.sin(a) * d, r() * TAU, 120 + r() * 180, '#7a7a8a'));
      }
      out.push(it('m_Inky_Cap_Group_1', 300, 200, 0, 700, '#9aa0c8'), it('m_Fly_Agaric_Group_1', -320, -260, 0, 900, '#c98cff'));
      return out;
    }
  ];

  /* ground cover, dense: scattered around each cluster, heights [min, max] in world units */
  var COVER = [
    ['k_rocks', 120, 260, '#7a7a8a'], ['k_debris-wood', 120, 220, '#5a4a3e'], ['k_debris', 120, 240, '#5a5060'],
    ['m_Fly_Agaric_Group_1', 350, 700, '#c98cff'], ['m_Bay_Bolete_Group_1', 300, 600, '#7fe9d0'], ['m_Inky_Cap_Group_1', 300, 600, '#9aa0c8'],
    ['g_pumpkin', 160, 240, '#ff9a3c'], ['k_candle-multiple', 110, 180, '#fff0c0'], ['g_gravestone-broken', 300, 420, '#9e9cba']
  ];

  function build(ctx) {
    var T = ctx.THREE || window.THREE, NK = window.NatureKit, NP = window.NaturePacks;
    if (!T || !NK || !NP || !NP.hollow || !NP.hollow_l2 || !ctx.path || ctx.path.length < 4) return null;
    var path = ctx.path, PL = path.length, j;

    /* ---------- look: brighter moonlit sky, lifted hemisphere, readable tone curve */
    call(ctx, 'setSky', [0.035, 0.05, 0.12], [0.24, 0.28, 0.40], [0.20, 0.38, 0.33], 0.9);
    call(ctx, 'setEnv', 1.25);
    call(ctx, 'setLights', { hemi: 2.0, sun: 1.5, sunColor: 0xe2ecff, hemiSky: 0xa9b6ff, hemiGround: 0x3a6a50 });
    call(ctx, 'setTone', 1.12, 'aces');
    call(ctx, 'setPost', { bloom: 0.6, bloomThreshold: 0.85, saturation: 1.12, contrast: 1.06, exposure: 1.1, tint: [0.98, 1.02, 1.0], lift: [0.02, 0.03, 0.035], vignette: 0.4, grain: 0.02, aberration: 0.0015, distortion: 0.006, speedBlur: 0.2, rays: 0.2 });
    setProp(ctx.fog, 'near', 2500); setProp(ctx.fog, 'far', 30000);

    /* ---------- ramp: procedural flagstones with normal and roughness maps (previous maps restored on dispose) */
    var disp = [], meshes = [], rm = ctx.rampMat, prev = null;
    if (rm) {
      prev = { map: rm.map, normalMap: rm.normalMap, roughnessMap: rm.roughnessMap, ns: rm.normalScale ? rm.normalScale.clone() : null, rough: rm.roughness, metal: rm.metalness };
      var RT = rampTextures(T);
      disp.push(RT.map, RT.normalMap, RT.roughnessMap);
      call(ctx, 'setRampMaps', { map: RT.map, normalMap: RT.normalMap, roughnessMap: RT.roughnessMap, normalScale: [0.9, 0.9] });
      setProp(rm, 'roughness', 1); setProp(rm, 'metalness', 0.04);
    }

    /* ---------- course geometry: flat arrays, unit right vector per point */
    var PX = new Float64Array(PL), PY = new Float64Array(PL), PZ = new Float64Array(PL), RX = new Float64Array(PL), RZ = new Float64Array(PL);
    for (j = 0; j < PL; j++) {
      var q = path[j], rv = q.r || [1, 0, 0], rl = Math.sqrt(rv[0] * rv[0] + rv[2] * rv[2]) || 1;
      PX[j] = q.p[0]; PY[j] = q.p[1]; PZ[j] = q.p[2]; RX[j] = rv[0] / rl; RZ[j] = rv[2] / rl;
    }
    var MIN2 = MIN_SIDE * MIN_SIDE;
    /* index of the nearest course point, or -1 when any course point lies inside minR (default MIN_SIDE) */
    function clearIdx(x, z, minR) {
      var lim2 = minR ? minR * minR : MIN2, best = Infinity, bi = -1;
      for (var k = 0; k < PL; k++) {
        var dx = PX[k] - x, dz = PZ[k] - z, d = dx * dx + dz * dz;
        if (d < lim2) return -1;
        if (d < best) { best = d; bi = k; }
      }
      return bi;
    }
    var hm = function (x, z) { var f = Math.sin(x * 0.00731 + z * 0.00413) * 43758.5453; f -= Math.floor(f); return (f - 0.5) * 400; };

    /* ---------- placement: every instance is checked against all course points with its own footprint added */
    var rnd = prng(5151), recs = [], made = 0, t;
    function place(item, cx, cz, a) {
      var c = Math.cos(a), s = Math.sin(a), lx = item.x, lz = item.z;
      var wx = cx + c * lx - s * lz, wz = cz + s * lx + c * lz;
      var pk = packOf(item.id), g = NK.geometry(pk, item.id);
      if (!g || (g.userData && g.userData.tex)) return false;
      var gh = (g.userData && g.userData.h) || 1, gw = (g.userData && g.userData.w) || gh, sc = item.h / gh;
      var fp = 0.5 * Math.max(item.h, gw * sc);
      var ni = clearIdx(wx, wz, MIN_SIDE + fp);
      if (ni < 0) return false;
      /* a position rotated by +a needs the model turned by -a in three.js yaw (rotation.y) convention */
      recs.push({ id: item.id, pk: pk, sc: sc, x: wx, y: PY[ni] - DROP + hm(wx, wz), z: wz, yaw: -a + item.yaw, tint: item.tint });
      return true;
    }

    for (t = 0; t < TRIES && made < CLUSTERS; t++) {
      var pi = Math.floor(rnd() * PL) % PL, side = rnd() < 0.5 ? -1 : 1, lat = LAT_LO + rnd() * (LAT_HI - LAT_LO);
      var cx = PX[pi] + RX[pi] * lat * side, cz = PZ[pi] + RZ[pi] * lat * side;
      if (clearIdx(cx, cz) < 0) continue;
      var kind = KINDS[Math.floor(rnd() * KINDS.length) % KINDS.length], items = kind(rnd), a = rnd() * TAU, n;
      for (n = 0; n < items.length; n++) place(items[n], cx, cz, a);
      /* dense ground cover, most clusters get it */
      if (rnd() < 0.8) {
        for (n = 0; n < 24; n++) {
          var cv = COVER[Math.floor(rnd() * COVER.length) % COVER.length], rr = 250 + Math.sqrt(rnd()) * 1500, th = rnd() * TAU;
          place({ id: cv[0], x: Math.cos(th) * rr, z: Math.sin(th) * rr, yaw: rnd() * TAU, h: cv[1] + rnd() * (cv[2] - cv[1]), tint: cv[3] }, cx, cz, 0);
        }
      }
      made++;
    }

    /* ---------- one InstancedMesh per model id, a single shared Lambert material */
    var byId = {}, order = [];
    for (j = 0; j < recs.length; j++) {
      var rc = recs[j];
      if (!byId[rc.id]) { byId[rc.id] = []; order.push(rc.id); }
      byId[rc.id].push(rc);
    }
    var mat = new T.MeshLambertMaterial({ vertexColors: true }), dummy = new T.Object3D(), colCache = {};
    disp.push(mat);
    order.forEach(function (id) {
      var arr = byId[id], pk = arr[0].pk, geo = NK.geometry(pk, id);
      if (!geo) return;
      var im = new T.InstancedMesh(geo, mat, arr.length), n2;
      for (n2 = 0; n2 < arr.length; n2++) {
        var e = arr[n2];
        dummy.position.set(e.x, e.y, e.z); dummy.rotation.set(0, e.yaw, 0); dummy.scale.setScalar(e.sc); dummy.updateMatrix();
        im.setMatrixAt(n2, dummy.matrix);
        im.setColorAt(n2, colCache[e.tint] || (colCache[e.tint] = new T.Color(e.tint)));
      }
      im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.computeBoundingSphere(); im.castShadow = false; im.receiveShadow = false; im.frustumCulled = false;
      im.matrixAutoUpdate = false; im.updateMatrix();
      ctx.add(im); meshes.push(im);
    });

    return function () {
      for (var a = 0; a < meshes.length; a++) { try { if (meshes[a].parent) meshes[a].parent.remove(meshes[a]); meshes[a].dispose(); } catch (e) {} }
      meshes.length = 0;
      for (var b = 0; b < disp.length; b++) { try { disp[b].dispose(); } catch (e) {} }
      disp.length = 0;
      if (rm && prev) {
        try {
          rm.map = prev.map; rm.normalMap = prev.normalMap; rm.roughnessMap = prev.roughnessMap;
          if (prev.ns && rm.normalScale) rm.normalScale.copy(prev.ns);
          rm.roughness = prev.rough; rm.metalness = prev.metal; rm.needsUpdate = true;
        } catch (e) {}
      }
    };
  }

})();
