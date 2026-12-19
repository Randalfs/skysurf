/* NEON METROPOLIS - detail layer 2: mid-distance set dressing.
   Wraps the base 'metro' theme (theme_metro.js). Small story clusters (camps, markets, pit crews, graves with lanterns,
   parked cars, fences, debris) sit on the ground 2650-6500 units sideways of the course.
   Models: nature/pack_metro_l2.js (CC0: Kenney Nature/Graveyard/Fantasy Town/Pirate/Car kits), drawn with THREE.InstancedMesh
   from NatureKit geometry, split into path chunks so the GPU frustum-culls them. No shadows, Lambert only.
   Placement: every instance is checked against the whole ctx.path polyline (interpolated every ~40 units), not one sample. */
(function () {
  'use strict';

  var list = window.ThemePack || [];
  var base = null;
  for (var i = 0; i < list.length; i++) if (list[i].id === 'metro') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx);
    var d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('metro l2', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var PACK = 'metro_l2', PAL_KEY = 'l2', CHUNKS = 4, LAT_MIN = 2650, LAT_MAX = 6000, FAR = 26000, GROUND_DROP = 2200;
  /* target world height per model (scale = target / model height) */
  var SIZE = {
    l2_tent: 220, l2_firebasket: 70, l2_lantern: 420, l2_gravecross: 170, l2_graveround: 110, l2_fence: 110,
    l2_sedan: 150, l2_suv: 170, l2_taxi: 150, l2_cart: 120, l2_barrel: 90, l2_crate: 80, l2_tire: 55, l2_cone: 70
  };
  /* night tints multiplied into the vertex colours (neutral base, so the neon hues come through) */
  var TINTS = [0xffffff, 0xd9d4e8, 0xff9be0, 0x8ff6ff, 0xffc978, 0x9a95b8, 0xb9ffd6, 0x6e6a8a];
  var PAL = { colorRed: 0xffffff, colorRedDark: 0xcfcfd8 };

  /* story recipes: [model, count, along, across, scale jitter]; offsets are in local track space (along = forward, across = right) */
  var STORIES = [
    { w: 3, parts: [['l2_tent', 2, 1, 1.2, 0.15], ['l2_firebasket', 1, 0, 0, 0.1], ['l2_lantern', 2, 0, 0, 0], ['l2_crate', 2, 1, 0, 0.2], ['l2_barrel', 2, 0, 0, 0.2]], spread: 260, aligned: false },
    { w: 3, parts: [['l2_cart', 2, 1, 1, 0.1], ['l2_barrel', 3, 1, 0, 0.2], ['l2_crate', 4, 1, 1, 0.25], ['l2_lantern', 2, 1, 0, 0]], spread: 320, aligned: false },
    { w: 2, parts: [['l2_tire', 4, 1, 0, 0.1], ['l2_cone', 3, 1, 1, 0.1], ['l2_suv', 1, 0, 1, 0], ['l2_lantern', 1, 0, 0, 0]], spread: 280, aligned: true },
    { w: 2, parts: [['l2_gravecross', 3, 1, 1, 0.1], ['l2_graveround', 3, 1, 1, 0.15], ['l2_fence', 4, 1, 1, 0], ['l2_lantern', 3, 1, 1, 0]], spread: 300, aligned: true },
    { w: 3, parts: [['l2_sedan', 3, 1, 0, 0.05], ['l2_taxi', 1, 1, 0, 0], ['l2_suv', 1, 1, 0, 0], ['l2_cone', 2, 0, 1, 0.1], ['l2_tire', 2, 0, 1, 0.1]], spread: 340, aligned: true },
    { w: 1, parts: [['l2_crate', 5, 1, 1, 0.3], ['l2_barrel', 4, 1, 1, 0.2], ['l2_tire', 3, 1, 1, 0.2], ['l2_cone', 2, 1, 1, 0.1]], spread: 380, aligned: false }
  ];

  function build(ctx) {
    var T = ctx.THREE || window.THREE, NK = window.NatureKit, P = ctx.path;
    if (!T || !NK || !window.NaturePacks || !window.NaturePacks[PACK] || !P || P.length < 8) return null;
    var rnd = ctx.rnd || Math.random, k, j;

    /* ---- course polyline, sampled every ~40 units (flat x,z pairs) */
    var S = [];
    for (k = 0; k < P.length - 1; k++) {
      var a = P[k].p, b = P[k + 1].p, dx = b[0] - a[0], dz = b[2] - a[2], len = Math.sqrt(dx * dx + dz * dz), n = Math.max(1, Math.ceil(len / 40));
      for (j = 0; j < n; j++) { S.push(a[0] + dx * j / n, a[2] + dz * j / n); }
    }
    S.push(P[P.length - 1].p[0], P[P.length - 1].p[2]);

    /* squared distance to the course, or -1 once it is below lim2 (early out) */
    function nearSq(x, z, lim2) {
      var m = Infinity;
      for (var q = 0; q < S.length; q += 2) {
        var ex = S[q] - x, ez = S[q + 1] - z, d = ex * ex + ez * ez;
        if (d < lim2) return -1;
        if (d < m) m = d;
      }
      return m;
    }
    /* nearest path point index (by x,z) for chunking and ground height */
    function nearestIdx(x, z) {
      var best = 0, bd = Infinity;
      for (var q = 0; q < P.length; q++) {
        var ex = P[q].p[0] - x, ez = P[q].p[2] - z, d = ex * ex + ez * ez;
        if (d < bd) { bd = d; best = q; }
      }
      return best;
    }

    /* ---- place clusters */
    var PL = P.length, items = [], clusters = 0, tries = 0, MAXC = 34;
    var LMIN2 = LAT_MIN * LAT_MIN, LMAX2 = LAT_MAX * LAT_MAX;
    while (clusters < MAXC && tries < 900) {
      tries++;
      var pi = Math.floor(rnd() * PL) % PL, pt = P[pi], side = rnd() < 0.5 ? -1 : 1;
      var lat = (LAT_MIN + 150 + rnd() * (LAT_MAX - LAT_MIN - 300)) * side;
      var cx = pt.p[0] + pt.r[0] * lat, cz = pt.p[2] + pt.r[2] * lat;
      /* whole cluster footprint must clear the course; the per-item test below is the real guard */
      if (nearSq(cx, cz, LMIN2 + 400 * 400) < 0) continue;
      var st = STORIES[Math.floor(rnd() * STORIES.length)], base_yaw = st.aligned ? pt.th : rnd() * 6.283;
      var fx = Math.sin(base_yaw), fz = -Math.cos(base_yaw), rx = Math.cos(base_yaw), rz = Math.sin(base_yaw);
      var placed = [];
      for (k = 0; k < st.parts.length; k++) {
        var rec = st.parts[k];
        for (j = 0; j < rec[1]; j++) {
          var ox = (rnd() - 0.5) * st.spread * rec[2], oz = (rnd() - 0.5) * st.spread * rec[3];
          if (rec[2] === 0 && rec[3] === 0) { ox = (rnd() - 0.5) * 60; oz = (rnd() - 0.5) * 60; }
          var ix = cx + fx * ox + rx * oz, iz = cz + fz * ox + rz * oz;
          var d2 = nearSq(ix, iz, LMIN2);
          if (d2 < 0 || d2 > LMAX2) continue;
          var ni = nearestIdx(ix, iz), yaw = st.aligned ? -pt.th + (rnd() - 0.5) * 0.12 : rnd() * 6.283; /* game convention: rotation.y = -th puts local -z along the track forward */
          placed.push({ id: rec[0], x: ix, z: iz, y: P[ni].p[1] - GROUND_DROP, yaw: yaw, sc: (SIZE[rec[0]] || 100) * (1 + (rnd() - 0.5) * 2 * rec[4]), ni: ni,
            tint: TINTS[Math.floor(rnd() * TINTS.length)] });
        }
      }
      if (placed.length >= 3) { for (k = 0; k < placed.length; k++) items.push(placed[k]); clusters++; }
    }
    if (!items.length) return null;

    /* ---- group into (model, chunk) buckets and build one InstancedMesh per bucket */
    var buckets = {}, order = [];
    for (k = 0; k < items.length; k++) {
      var it = items[k], ch = Math.min(CHUNKS - 1, Math.floor(it.ni / PL * CHUNKS)), key = it.id + '|' + ch;
      if (!buckets[key]) { buckets[key] = { id: it.id, list: [] }; order.push(key); }
      buckets[key].list.push(it);
    }
    var groups = [], made = [], dm = new T.Object3D(), cc = new T.Color();
    for (k = 0; k < order.length; k++) {
      var bk = buckets[order[k]], g = NK.geometry(PACK, bk.id, PAL, PAL_KEY);
      if (!g) continue;
      var mat = new T.MeshLambertMaterial({ vertexColors: true, color: 0xffffff });
      made.push(mat);
      var im = new T.InstancedMesh(g, mat, bk.list.length);
      for (j = 0; j < bk.list.length; j++) {
        var q = bk.list[j], h = g.userData.h || 1, s = q.sc / Math.max(0.01, h);
        dm.position.set(q.x, q.y, q.z); dm.rotation.set(0, q.yaw, 0); dm.scale.setScalar(s); dm.updateMatrix();
        im.setMatrixAt(j, dm.matrix.clone());
        im.setColorAt(j, cc.setHex(q.tint));
      }
      im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.computeBoundingSphere(); im.castShadow = false; im.receiveShadow = false; im.matrixAutoUpdate = false; im.updateMatrix();
      ctx.add(im);
      groups.push({ m: im, c: im.boundingSphere.center, r: im.boundingSphere.radius });
    }

    /* ---- distance cull, every 12 frames like NatureKit (no per-frame allocation) */
    var frame = 0;
    var cull = function (t) {
      if ((frame++ % 12) !== 0 || !ctx.camera) return;
      var p = ctx.camera.position;
      for (var gi = 0; gi < groups.length; gi++) { var gp = groups[gi]; gp.m.visible = gp.c.distanceTo(p) - gp.r < FAR; }
    };
    try { ctx.addAnimated(cull); } catch (e) {}

    return function () {
      for (var gi = 0; gi < groups.length; gi++) { var gp = groups[gi]; if (gp.m.parent) gp.m.parent.remove(gp.m); gp.m.dispose(); }
      groups.length = 0;
      for (var mi = 0; mi < made.length; mi++) made[mi].dispose();
      made.length = 0;
      /* geometries come from NatureKit's shared cache, so they are not disposed here */
    };
  }
})();
