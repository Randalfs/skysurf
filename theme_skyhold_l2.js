/* SKYHOLD KINGDOM - detail layer 2: mid-distance set dressing.
   Small story vignettes (market stalls, siege camp, graveyard with lanterns, sheep pen, debris field, wagon yard)
   plus ground cover, placed on the valley floor 2600-6000 units to the side of the course.
   Models: nature/pack_skyhold_l2.js (Kenney Castle, Fantasy Town, Retro Fantasy and Graveyard kits, all CC0)
   and a few props from nature/pack_skyhold.js. Drawn with NatureKit.geometry through InstancedMesh buckets
   (one draw call per model per track half). No shadows, Lambert only, nothing per-frame allocated. */
(function () {
  'use strict';
  var PACK2 = 'skyhold_l2', BASE = 'skyhold', PI = Math.PI, TAU = PI * 2;
  var CLEAR = 2600;          /* no set dressing closer than this (horizontal) to any track point */
  var HW = 16000;            /* half width of the valley ribbon drawn by theme_skyhold.js */
  var FAR = 16000;           /* chunk hidden beyond this distance from the camera */
  var CLUSTERS = 36;

  /* world height range per model id (units); ids prefixed l2_ come from PACK2, the rest from BASE */
  var HT = {
    'l2_cart': [230, 280], 'l2_cart_high': [250, 300], 'l2_stall_red': [290, 340], 'l2_stall_bench': [120, 150],
    'l2_stall_stool': [110, 130], 'l2_barrels': [120, 150], 'l2_crate': [60, 80], 'l2_crate_ropes': [90, 110],
    'l2_pulley_crate': [140, 170], 'l2_fence': [120, 140], 'l2_fence_broken': [120, 140], 'l2_hedge': [80, 110],
    'l2_catapult': [380, 430], 'l2_ballista': [300, 340], 'l2_ram_wreck': [200, 240], 'l2_rock_wide': [110, 150],
    'l2_gravestone': [100, 130], 'l2_grave_cross': [170, 200], 'l2_fire_basket': [150, 190], 'l2_hay_bale': [80, 100],
    'l2_urn': [80, 100], 'l2_debris': [60, 90], 'l2_lantern_glass': [150, 180],
    'lantern': [300, 340], 'Flowers': [60, 90], 'Bush_1': [110, 150]
  };

  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }

  /* ---- story vignettes: each returns [id, u, v] in a local frame (u right, v forward), units */
  var KINDS = [
    function market(r) { return [
      ['l2_stall_red', 0, 0], ['l2_stall_red', 270, 50], ['l2_stall_bench', -170, 120], ['l2_stall_stool', -110, 200],
      ['l2_barrels', 150, -170], ['l2_crate', 120, -90], ['l2_crate_ropes', 200, -60], ['l2_hay_bale', -250, -120],
      ['lantern', 120, 150], ['lantern', -60, -160]]; },
    function siegeCamp(r) { return [
      ['l2_catapult', 0, 0], ['l2_ballista', 270, -120], ['l2_ram_wreck', -240, 170], ['l2_barrels', 80, 220],
      ['l2_crate', -90, -200], ['l2_fire_basket', 150, 120], ['l2_hay_bale', -310, -40], ['l2_debris', 60, -260]]; },
    function graveyard(r) {
      var out = [], k, a;
      for (k = 0; k < 8; k++) { a = k / 8 * TAU + (r() - 0.5) * 0.3; out.push(['l2_gravestone', Math.cos(a) * 380, Math.sin(a) * 380]); }
      out.push(['l2_grave_cross', 0, 0], ['l2_grave_cross', 120, 40], ['l2_lantern_glass', -90, 60],
        ['l2_lantern_glass', 40, -120], ['l2_fire_basket', 200, -150], ['Bush_1', -200, -120]);
      return out; },
    function sheepPen(r) {
      var out = [], k, a, id;
      for (k = 0; k < 8; k++) {
        a = k / 8 * TAU; id = (k === 2 || k === 6) ? 'l2_fence_broken' : 'l2_fence';
        out.push([id, Math.cos(a) * 340, Math.sin(a) * 340]);
      }
      out.push(['l2_hay_bale', -60, 40], ['l2_hay_bale', 40, -70], ['l2_hay_bale', 90, 90], ['l2_urn', -120, -30], ['l2_cart', -220, -200]);
      return out; },
    function debris(r) {
      var ids = ['l2_debris', 'l2_rock_wide', 'l2_ram_wreck', 'l2_fence_broken', 'l2_crate', 'l2_rock_wide'], out = [], k, a, d;
      for (k = 0; k < 9; k++) { a = r() * TAU; d = 120 + r() * 300; out.push([ids[(r() * ids.length) | 0], Math.cos(a) * d, Math.sin(a) * d]); }
      return out; },
    function wagonYard(r) { return [
      ['l2_cart_high', 0, 0], ['l2_pulley_crate', 200, 50], ['l2_crate_ropes', -150, 90], ['l2_barrels', -100, -160],
      ['l2_barrels', 180, -170], ['l2_cart', 300, -20], ['l2_hedge', -260, -210]]; }
  ];

  /* all track points as flat arrays, brute-force nearest (called only at build time) */
  function nearestTo(TX, TZ, PL, x, z) {
    var best = 1e30, bi = 0, q, dx, dz, d;
    for (q = 0; q < PL; q++) { dx = TX[q] - x; dz = TZ[q] - z; d = dx * dx + dz * dz; if (d < best) { best = d; bi = q; } }
    return { i: bi, d: Math.sqrt(best) };
  }

  /* valley ribbon height under (x,z) for ribbon row fq (rows every 3 path points), as theme_skyhold.js builds it */
  function rowGround(AR, fq, x, z) {
    var P = AR[fq], dx = x - P.p[0], dz = z - P.p[2];
    var fs = clamp((dx * P.r[0] + dz * P.r[2]) / HW, -1, 1);
    /* the mesh only has vertices on a 0.25 fs grid and is linear between them: evaluate it the same way */
    var g = Math.min(0.75, -1 + Math.floor((fs + 1) * 4) / 4), t = clamp((fs - g) * 4, 0, 1);
    return lerp(ribAt(P, fq, g), ribAt(P, fq, g + 0.25), t);
  }
  function ribAt(P, fq, s) {
    return P.p[1] - 1600 - Math.abs(s) * 600 + (Math.sin(fq * 0.37 + s * 5) + Math.sin(fq * 0.11 - s * 9)) * 180;
  }
  function groundAt(AR, PL, x, z, idx) {
    var a = Math.floor(idx / 3) * 3, last = Math.floor((PL - 1) / 3) * 3, b = Math.min(a + 3, last), t = b > a ? (idx - a) / (b - a) : 0;
    return lerp(rowGround(AR, a, x, z), rowGround(AR, b, x, z), clamp(t, 0, 1));
  }

  function build(ctx) {
    var T = ctx.THREE || window.THREE, AR = ctx.path, PL, i, k, q;
    if (!window.NatureKit || !window.NaturePacks || !NaturePacks[PACK2] || !AR || AR.length < 8) return null;
    PL = AR.length;
    var rnd = prng(7077), TX = new Float64Array(PL), TZ = new Float64Array(PL), disposables = [], meshes = [], groups = [], alive = true;
    var buckets = {}, dm = new T.Object3D(), cc = new T.Color(), fr = 0;
    for (q = 0; q < PL; q++) { TX[q] = AR[q].p[0]; TZ[q] = AR[q].p[2]; }

    /* item placement: keep every item at least CLEAR from every track point, sit it on the ribbon */
    function addItem(id, x, z, hd, cs) {
      var nr = nearestTo(TX, TZ, PL, x, z);
      if (nr.d < CLEAR) return;
      var ht = HT[id]; if (!ht) return;
      var pk = id.indexOf('l2_') === 0 ? PACK2 : BASE;
      var g = NatureKit.geometry(pk, id); if (!g) return;
      var h = ht[0] + rnd() * (ht[1] - ht[0]), sc = h / Math.max(0.01, g.userData.h);
      var y = groundAt(AR, PL, x, z, nr.i) - 8;
      var key = pk + '|' + id + '|' + (nr.i < PL / 2 ? 0 : 1);
      var b = buckets[key] || (buckets[key] = { pk: pk, id: id, items: [] });
      b.items.push({ x: x, y: y, z: z, ry: hd + (rnd() - 0.5) * 0.7, sc: sc, tint: 0.86 + rnd() * 0.14 });
    }

    /* clusters: pick a spot 2800-5200 units to the side of the course, then scatter its vignette */
    for (k = 0; k < CLUSTERS; k++) {
      var cx = 0, cz = 0, found = false, tries, idx, P, side, L, nr;
      for (tries = 0; tries < 12 && !found; tries++) {
        idx = (rnd() * PL) | 0; P = AR[idx]; side = rnd() < 0.5 ? -1 : 1; L = 2800 + rnd() * 2400;
        cx = P.p[0] + P.r[0] * side * L; cz = P.p[2] + P.r[2] * side * L;
        nr = nearestTo(TX, TZ, PL, cx, cz);
        if (nr.d >= 2800 && nr.d <= 6000) found = true;
      }
      if (!found) continue;
      var hd = rnd() * TAU, ch = Math.cos(hd), sh = Math.sin(hd), kind = KINDS[k % KINDS.length](rnd), n, j;
      for (j = 0; j < kind.length; j++) {
        var it = kind[j], jx = (rnd() - 0.5) * 30, jz = (rnd() - 0.5) * 30;
        var ux = it[1] + jx, vz = it[2] + jz;
        addItem(it[0], cx + ux * ch + vz * sh, cz - ux * sh + vz * ch, hd, 1);
      }
      /* ground cover around the vignette */
      for (n = 0; n < 8; n++) { var a = rnd() * TAU, d = 60 + rnd() * 420; addItem('Flowers', cx + Math.cos(a) * d, cz + Math.sin(a) * d, rnd() * TAU, 1); }
      for (n = 0; n < 4; n++) { var a2 = rnd() * TAU, d2 = 80 + rnd() * 380; addItem('Bush_1', cx + Math.cos(a2) * d2, cz + Math.sin(a2) * d2, rnd() * TAU, 1); }
    }

    /* one shared Lambert material (vertex colours from the packs, instance tint for variety) */
    var mat = new T.MeshLambertMaterial({ vertexColors: true, color: 0xffffff });
    disposables.push(mat);
    Object.keys(buckets).forEach(function (key) {
      var b = buckets[key], g = NatureKit.geometry(b.pk, b.id), n = b.items.length;
      if (!g || !n) return;
      var im = new T.InstancedMesh(g, mat, n), it, ii;
      for (ii = 0; ii < n; ii++) {
        it = b.items[ii];
        dm.position.set(it.x, it.y, it.z); dm.rotation.set(0, it.ry, 0); dm.scale.setScalar(it.sc); dm.updateMatrix();
        im.setMatrixAt(ii, dm.matrix);
        im.setColorAt(ii, cc.setRGB(it.tint, it.tint, it.tint));
      }
      im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.computeBoundingSphere(); im.castShadow = false; im.receiveShadow = false; im.matrixAutoUpdate = false; im.updateMatrix();
      call(ctx, 'add', im);
      meshes.push(im);
      groups.push({ m: im, c: im.boundingSphere.center, r: im.boundingSphere.radius });
    });

    /* hide far chunks every 12 frames (no allocations: distanceTo reuses its own maths) */
    call(ctx, 'addAnimated', function () {
      if (!alive || !ctx.camera) return;
      if ((fr++ % 12) !== 0) return;
      var p = ctx.camera.position;
      for (var gi = 0; gi < groups.length; gi++) { var gp = groups[gi]; gp.m.visible = gp.c.distanceTo(p) - gp.r < FAR; }
    });

    return function dispose() {
      alive = false;
      for (var a = 0; a < meshes.length; a++) { var m = meshes[a]; if (m.parent) m.parent.remove(m); m.dispose(); }
      meshes.length = 0; groups.length = 0;
      for (var d = 0; d < disposables.length; d++) { try { disposables[d].dispose(); } catch (e) {} }
      disposables.length = 0;
    };
  }

  function call(ctx, name) {
    var a = Array.prototype.slice.call(arguments, 2);
    try { if (ctx && typeof ctx[name] === 'function') return ctx[name].apply(ctx, a); } catch (e) {}
  }

  var list = window.ThemePack || []; var base = null;
  for (var i = 0; i < list.length; i++) if (list[i].id === 'skyhold') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx); var d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('skyhold l2', e); }
    return function () { try { if (typeof d1 === 'function') d1(); } catch (e) {} try { if (typeof d2 === 'function') d2(); } catch (e) {} };
  };
})();
