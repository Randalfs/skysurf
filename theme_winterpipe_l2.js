/* WINTER GAMES HALFPIPE, detail layer 2: dense mid-distance scenery and small environmental stories.
   Wraps the base 'winterpipe' theme, so it must load after theme_winterpipe.js. Uses only models already in
   nature/pack_winterpipe.js (CC0: Quaternius Ultimate Nature Pack snow variants, Kenney Racing Kit, Kenney City Kit).
   Everything sits 2700+ units (NatureKit scatter starts at 2900 so its 500-unit jitter stays beyond 2500) sideways of the course (never inside the 2500 keep-out), at ground level relative to
   the nearest path point, with no shadows. Draw calls: ground cover from NatureKit chunks (<= 18) plus one
   InstancedMesh per prop id used by the stories (<= 25). */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'winterpipe') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('winterpipe l2', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var PACK = 'winterpipe', HW = 16000, GDROP = 1600, GSIDE = 600, MINLAT = 2700, SCAT_MIN = 2900;

  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  /* same valley floor as the base theme: 1600 below the run, dropping towards the far edge of the ribbon */
  function gyAt(pt, lat) { return pt.p[1] - GDROP - GSIDE * Math.min(1, Math.abs(lat) / HW); }
  /* yaw that turns a model's +z front towards the course (side -1 left, +1 right) */
  function facing(pt, side) { return Math.atan2(-side * pt.r[0], -side * pt.r[2]); }
  /* keep-out guard: no lateral position closer than MINLAT to the course */
  function keepOut(s, lat) { return Math.abs(lat) < MINLAT ? s * MINLAT : lat; }

  function build(ctx) {
    var T = ctx.THREE || window.THREE, NK = window.NatureKit, AR = ctx.path || [], NP = AR.length;
    if (!NK || !T || NP < 30) return null;

    var rnd = prng(5521), live = true, cur = 0, own = [], ims = [], byId = {}, dm = new T.Object3D(), gc = null;
    /* one shared PBR material for every hand-placed prop (vertex colours come from the pack palette) */
    var mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.66, metalness: 0.0, envMapIntensity: 0.9 });
    own.push(mat);

    function groundY(x, z, pt) { return gyAt(pt, (x - pt.p[0]) * pt.r[0] + (z - pt.p[2]) * pt.r[2]); }

    /* anchor the next story / grove at a fraction of the run */
    function at(f) { cur = Math.max(0, Math.min(NP - 1, Math.round(f * (NP - 1)))); }

    /* queue one prop: side s, lateral distance L (+ dl further out), da path samples along the run, h target height */
    function item(id, s, L, dl, da, h, yaw) {
      var g = NK.geometry(PACK, id); if (!g) return;
      var pt = AR[Math.max(0, Math.min(NP - 1, cur + da))];
      var lat = keepOut(s, s * (L + dl));
      dm.position.set(pt.p[0] + pt.r[0] * lat, gyAt(pt, lat), pt.p[2] + pt.r[2] * lat);
      dm.rotation.set(0, facing(pt, s) + (yaw || 0), 0);
      dm.scale.setScalar(h / Math.max(0.01, g.userData.h));
      dm.updateMatrix();
      (byId[id] = byId[id] || []).push(dm.matrix.clone());
    }

    /* a loose clump of trees, bushes or rocks around the current anchor */
    function grove(s, L, n, ids, hMin, hMax, spreadL, spreadA) {
      for (var k = 0; k < n; k++) {
        item(ids[(rnd() * ids.length) | 0], s, L, rnd() * spreadL, Math.round((rnd() - 0.5) * spreadA), hMin + rnd() * (hMax - hMin), rnd() * 6.283);
      }
    }

    /* ---------- storytelling clusters (fixed points of interest along the run) ---------- */

    /* 1. groomer depot: barrier line, a pylon, boulders and a chopping stump by the snow-cat shed */
    at(0.12);
    item('barrier_white', -1, 3300, -150, 0, 70, 0);
    item('barrier_red', -1, 3300, 0, 0, 70, 0);
    item('barrier_white', -1, 3300, 150, 0, 70, 0);
    item('pylon', -1, 3300, 260, 0, 240, 0);
    item('rock_snow_1', -1, 3300, 420, 1, 160, 0.8);
    item('rock_snow_1', -1, 3300, 470, -1, 120, 2.1);
    item('stump_snow', -1, 3300, 330, 3, 120, 0.4);

    /* 2. spectator tailgate: a covered grandstand with a row of coloured flags and a boulder */
    at(0.30);
    item('grandstand', 1, 4300, 0, 0, 380, 0);
    item('flag_red', 1, 4300, 260, 0, 300, 0);
    item('flag_checkers', 1, 4300, 320, 0, 300, 0);
    item('flag_green', 1, 4300, 380, 0, 300, 0);
    item('flag_red', 1, 4300, 440, 0, 300, 0);
    item('rock_snow_3', 1, 4300, 560, 1, 90, 1.2);

    /* 3. pine grove at a banner gate: two team banners framing a stand of snowy pines */
    at(0.45);
    item('banner_red', -1, 5000, -40, 0, 520, 0);
    item('banner_green', -1, 5000, 140, 0, 520, 0);
    grove(-1, 5000, 5, ['pine_snow_3', 'common_snow_2'], 620, 780, 260, 4);

    /* 4. judges' booth: judges tower with light posts, a checker flag and a covered stand facing the run */
    at(0.62);
    item('judge_tower', 1, 6000, 0, 0, 640, 0);
    item('light_post', 1, 6000, 180, 0, 380, 0);
    item('light_post', 1, 6000, 180, 4, 380, 0);
    item('flag_checkers', 1, 6000, -180, 0, 260, 0);
    item('grandstand_covered', 1, 6000, 340, 0, 300, 0);

    /* 5. lift base: twin pylons, a birch and pine clump and a stump where the cables start */
    at(0.80);
    item('pylon', -1, 5600, 0, 0, 300, 0);
    item('pylon', -1, 5600, 0, 5, 300, 0);
    item('rock_snow_5', -1, 5600, 150, 1, 200, 0.5);
    item('stump_snow', -1, 5600, -120, 2, 110, 1.7);
    grove(-1, 5600, 3, ['pine_snow_5', 'birch_snow_1'], 560, 780, 150, 4);

    /* 6. light-post avenue along the outer edge: a row of five posts, one flag at the end */
    at(0.20);
    for (var lp = 0; lp < 5; lp++) item('light_post', 1, 6600, 0, lp * 3, 420, 0);
    item('flag_green', 1, 6600, 200, 1, 260, 0);

    /* 7. snowfield outcrop: a ring of boulders, the largest one at the centre */
    at(0.55);
    item('rock_snow_1', 1, 7000, 0, 0, 420, 0.3);
    item('rock_snow_1', 1, 7000, 120, 2, 300, 1.1);
    item('rock_snow_3', 1, 7000, -80, -2, 260, 2.4);
    item('rock_snow_5', 1, 7000, 60, 3, 220, 3.3);

    /* 8. groomer camp: a red barrier run, two flags, a stand and a stump seat */
    at(0.90);
    item('barrier_red', 1, 3500, 0, 0, 70, 0);
    item('barrier_red', 1, 3500, 0, 2, 70, 0);
    item('barrier_red', 1, 3500, 0, 4, 70, 0);
    item('grandstand', 1, 3500, 500, 0, 300, 0);
    item('flag_checkers', 1, 3500, 240, 1, 260, 0);
    item('flag_green', 1, 3500, 240, -2, 260, 0);
    item('stump_snow', 1, 3500, 80, 3, 100, 0.9);

    /* 9. mid-course pine strip and bush skirts close to the course edge */
    at(0.70);
    grove(1, 3000, 8, ['pine_snow_1', 'pine_snow_3'], 500, 800, 300, 10);
    grove(1, 2900, 14, ['bush_snow_1', 'bush_snow_2'], 60, 120, 250, 12);

    /* ---------- ground-cover fill: 12 scattered groves spread over the run, both sides ---------- */
    for (var k = 0; k < 12; k++) {
      at((k + 0.5) / 12 + (rnd() - 0.5) * 0.03);
      grove(k % 2 ? 1 : -1, 3000 + rnd() * 3800, 4, ['pine_snow_3', 'common_snow_2', 'birch_snow_1', 'pine_snow_1'], 480, 760, 220, 6);
    }

    /* ---------- one InstancedMesh per prop id (all stories and groves merged, so draw calls stay low) ---------- */
    Object.keys(byId).forEach(function (id) {
      var g = NK.geometry(PACK, id), arr = byId[id], im = new T.InstancedMesh(g, mat, arr.length), n;
      for (n = 0; n < arr.length; n++) im.setMatrixAt(n, arr[n]);
      im.instanceMatrix.needsUpdate = true;
      im.computeBoundingSphere();
      im.castShadow = false; im.receiveShadow = false;
      ims.push(im);
      ctx.add(im);
    });

    /* ---------- ground cover through NatureKit (instanced, chunk culled, wind sway in the shader) ---------- */
    gc = NK.scatter(ctx, { path: AR, seed: 8817, chunks: 2, far: 14000, items: [
      { pack: PACK, ids: ['bush_snow_1', 'bush_snow_2'], n: 260, h: [60, 140], lat: [SCAT_MIN, 6200], bias: 1.0, sway: 0.03, jitter: 0.1, spread: 500, y: groundY },
      { pack: PACK, ids: ['rock_snow_1', 'rock_snow_3', 'rock_snow_5'], n: 120, h: [70, 240], lat: [SCAT_MIN, 7000], bias: 1.0, sway: 0, spread: 500, tilt: 0.1, sink: 0.2, y: groundY },
      { pack: PACK, ids: ['pine_snow_1', 'pine_snow_5', 'birch_snow_1'], n: 150, h: [420, 820], lat: [SCAT_MIN, 7000], bias: 0.9, sway: 0.02, jitter: 0.12, spread: 500, tilt: 0.05, y: groundY },
      { pack: PACK, ids: ['stump_snow'], n: 30, h: [90, 150], lat: [SCAT_MIN, 5000], bias: 1.0, sway: 0, spread: 400, sink: 0.15, y: groundY }
    ] });

    /* the NatureKit update runs once per frame (wind time and chunk visibility); the live flag stops it after dispose */
    if (typeof ctx.addAnimated === 'function') {
      ctx.addAnimated(function (t) { if (live && gc) gc.update(ctx.camera, t); });
    }

    return function () {
      live = false;
      ims.forEach(function (im) { try { if (im.parent) im.parent.remove(im); im.dispose(); } catch (e) {} });
      ims.length = 0;
      try { if (gc) gc.dispose(); } catch (e) {}
      gc = null;
      own.forEach(function (o) { try { o.dispose(); } catch (e) {} });
      own.length = 0;
      byId = {};
    };
  }
})();
