/* COASTAL CLIFFS - detail layer 2: dense mid-distance props and small environmental stories.
   Wraps the base 'coast' theme (theme_coast.js) and adds, 2700-7000 units sideways from the course:
   on the left cliff top a lookout camp (tents, campfire, fence ring, signpost), a cannon battery with crates,
   a wildflower meadow, a rock garden of boulders and sand, a palm grove and a beacon with a flag; on the open
   sea to the right a shipwreck with a gently bobbing hull, a lobster-buoy field of barrels and crates, a sandbar
   reef and a rowboat mooring. Models come from nature/pack_coast_l2.js (CC0 Kenney Nature and Pirate kits) and
   from the base coast pack (nature/pack_coast.js) through NatureKit.geometry. If the layer pack is not loaded
   the layer quietly does nothing.
   Placement rules: every item is at least 2600 units (horizontal) from every course point, sits on the cliff top
   or on the sea relative to the nearby path point (the course descends thousands of units), never sits above
   the track, and stays out of the cliff face band (cliff top items start at 3200 sideways).
   No shadows, no textures, no per-frame allocations. Draw calls: one InstancedMesh per (model, half of the
   course), about 27 models x 2 halves at most, plus one bobbing wreck mesh. */
(function () {
  'use strict';
  var list = window.ThemePack || []; var base = null; for (var i = 0; i < list.length; i++) if (list[i].id === 'coast') base = list[i];
  if (!base) return; var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx); var d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('coast l2', e); }
    return function () { try { if (typeof d1 === 'function') d1(); } catch (e) {} try { if (typeof d2 === 'function') d2(); } catch (e) {} };
  };

  var PI = Math.PI, TAU = Math.PI * 2, PACK = 'coast', PACK2 = 'coast_l2', CHUNKS = 2;
  var SEA = 1500, LAT0 = 2700, LAT1 = 7000, PLATEAU = 3200, TRACK_CLEAR = 2600, CULL = 14000;

  /* models that live in the layer pack; everything else comes from the base coast pack */
  var NEW = {};
  ['nk_tent', 'nk_campfire', 'nk_sign', 'nk_logstack', 'nk_stump', 'nk_flowerY', 'nk_flowerR', 'nk_rockS', 'nk_rockTop', 'nk_stoneS',
    'nk_plantFlat', 'nk_palmS', 'pk_mast', 'pk_chest', 'pk_cratebottles', 'pk_wreck', 'pk_cannon', 'pk_flag', 'pk_fence', 'pk_paddle',
    'pk_rocksand', 'pk_palm', 'pk_bottle'].forEach(function (id) { NEW[id] = 1; });

  /* target world heights per model [min, max] */
  var HR = {
    nk_tent: [150, 200], nk_campfire: [60, 90], nk_sign: [160, 220], nk_logstack: [90, 130], nk_stump: [70, 120],
    nk_flowerY: [50, 100], nk_flowerR: [50, 100], nk_plantFlat: [50, 90], nk_rockS: [80, 150], nk_rockTop: [90, 160],
    nk_stoneS: [70, 130], nk_palmS: [520, 760], pk_mast: [620, 800], pk_chest: [45, 65], pk_cratebottles: [70, 100],
    pk_wreck: [380, 500], pk_cannon: [80, 120], pk_flag: [220, 280], pk_fence: [70, 100], pk_paddle: [100, 140],
    pk_rocksand: [120, 240], pk_palm: [480, 650], pk_bottle: [40, 60], pk_barrel: [45, 65], pk_crate: [60, 80],
    'pk_boat-row-small': [110, 150], 'pk_boat-row-large': [150, 200]
  };
  /* how far each model is pushed into the ground or water, as a fraction of its height */
  var SINK = {
    nk_rockS: 0.3, nk_rockTop: 0.25, nk_stoneS: 0.2, nk_stump: 0.1, pk_rocksand: 0.3, pk_wreck: 0.3, pk_barrel: 0.15,
    pk_crate: 0.15, 'pk_boat-row-small': 0.05, 'pk_boat-row-large': 0.05, pk_cratebottles: 0.05, pk_mast: 0.02, pk_chest: 0.03, pk_fence: 0.03
  };

  /* story scenes. side -1 = left cliff top, +1 = open sea on the right; lo/hi = sideways magnitude of the anchor.
     items: [modelId, count, radius, ring, single]
       ring:   items are spaced evenly round the anchor at the radius (camp fence, tent pair)
       single: the model is drawn once as its own mesh and bobs on the water (the wreck) */
  var RECIPES = [
    { side: -1, lo: 3400, hi: 5600, n: 3, items: [['nk_tent', 2, 170, 1, 0], ['nk_campfire', 1, 0, 0, 0], ['nk_logstack', 2, 230, 0, 0], ['nk_stump', 1, 300, 0, 0], ['pk_chest', 1, 110, 0, 0], ['nk_sign', 1, 320, 0, 0], ['pk_fence', 6, 330, 1, 0]] },   /* lookout camp */
    { side: -1, lo: 3300, hi: 4300, n: 2, items: [['pk_cannon', 2, 120, 1, 0], ['pk_cratebottles', 2, 180, 0, 0], ['pk_bottle', 4, 150, 0, 0], ['pk_barrel', 2, 160, 0, 0]] },           /* cannon battery */
    { side: -1, lo: 3300, hi: 6800, n: 4, items: [['nk_flowerY', 20, 420, 0, 0], ['nk_flowerR', 16, 420, 0, 0], ['nk_plantFlat', 14, 460, 0, 0]] },                                           /* wildflower meadow */
    { side: -1, lo: 4000, hi: 6800, n: 3, items: [['nk_rockS', 6, 320, 0, 0], ['nk_rockTop', 4, 340, 0, 0], ['nk_stoneS', 8, 380, 0, 0], ['pk_rocksand', 3, 260, 0, 0]] },                    /* rock garden */
    { side: -1, lo: 4500, hi: 6800, n: 2, items: [['nk_palmS', 3, 420, 0, 0], ['pk_palm', 2, 380, 0, 0]] },                                                                                     /* palm grove */
    { side: -1, lo: 3200, hi: 3900, n: 2, items: [['pk_mast', 1, 0, 0, 0], ['pk_flag', 1, 70, 0, 0], ['pk_rocksand', 2, 200, 0, 0], ['pk_paddle', 1, 140, 0, 0]] },                          /* beacon */
    { side: 1, lo: 4200, hi: 6800, n: 2, items: [['pk_wreck', 1, 0, 0, 1], ['pk_rocksand', 2, 260, 0, 0], ['pk_barrel', 3, 360, 0, 0]] },                                                    /* shipwreck */
    { side: 1, lo: 2800, hi: 5000, n: 3, items: [['pk_barrel', 6, 420, 0, 0], ['pk_crate', 4, 420, 0, 0]] },                                                                                   /* lobster buoy field */
    { side: 1, lo: 2800, hi: 4000, n: 2, items: [['pk_rocksand', 6, 380, 0, 0], ['nk_rockS', 3, 300, 0, 0]] },                                                                                 /* sandbar reef */
    { side: 1, lo: 3000, hi: 5000, n: 2, items: [['pk_boat-row-small', 4, 520, 0, 0], ['pk_boat-row-large', 2, 520, 0, 0]] }                                                                  /* rowboat mooring */
  ];

  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  /* the cliff top and sea heights used by the base theme (theme_coast.js cliffH / seaY / topY) */
  function cliffH(p) { return 1100 + 650 * (0.5 + 0.5 * Math.sin(p[2] * 0.00031 + p[0] * 0.00017 + 0.7)) + 180 * Math.sin(p[0] * 0.0011 + p[2] * 0.0007); }
  function seaY(pt) { return pt.p[1] - SEA; }
  function topY(pt) { return seaY(pt) + cliffH(pt.p); }

  function build(ctx) {
    var NK = window.NatureKit, NP = window.NaturePacks, T = ctx.THREE || window.THREE;
    if (!NK || !NP || !NP[PACK2] || !NK.geometry || !T) return null;
    var AR = ctx.path || [], PL = AR.length;
    if (PL < 8) return null;
    var rnd = prng(4417), disp = [], meshes = [], groups = [], bobbers = [], fr = 0, dm = new T.Object3D(), cc = new T.Color();
    var made = 0, k;

    /* all path points as flat arrays for the clearance test */
    var px = new Float32Array(PL), pz = new Float32Array(PL);
    for (k = 0; k < PL; k++) { px[k] = AR[k].p[0]; pz[k] = AR[k].p[2]; }
    function clearOfTrack(x, z) {
      var lim = TRACK_CLEAR * TRACK_CLEAR;
      for (var q = 0; q < PL; q++) { var dx = px[q] - x, dz = pz[q] - z; if (dx * dx + dz * dz < lim) return false; }
      return true;
    }
    function geo(id) { return NK.geometry(NEW[id] ? PACK2 : PACK, id, null, ''); }

    var mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0, side: T.DoubleSide, envMapIntensity: 0.9 });
    disp.push(mat);

    /* per model, per half of the course: list of { m: Matrix4, c: tint } */
    var buckets = {};
    function put(id, x, y, z, h, yaw, idx, single) {
      var g = geo(id); if (!g) return;
      var sc = h / Math.max(0.01, g.userData.h), tilt = 0.04;
      if (single) {
        var one = new T.Mesh(g, mat);
        one.position.set(x, y, z); one.rotation.set(0, yaw, 0); one.scale.setScalar(sc);
        one.frustumCulled = false; one.castShadow = false; one.receiveShadow = false;
        ctx.add(one); meshes.push(one);
        bobbers.push({ m: one, y0: y, ph: rnd() * TAU });
        made++;
        return;
      }
      dm.position.set(x, y, z); dm.rotation.set((rnd() - 0.5) * tilt, yaw, (rnd() - 0.5) * tilt); dm.scale.setScalar(sc); dm.updateMatrix();
      var ch = Math.min(CHUNKS - 1, Math.floor(idx / PL * CHUNKS));
      var b = buckets[id] = buckets[id] || [];
      (b[ch] = b[ch] || []).push({ m: dm.matrix.clone(), c: 1 - rnd() * 0.1 });
      made++;
    }

    RECIPES.forEach(function (rec) {
      for (var n = 0; n < rec.n; n++) {
        var placed = false;
        for (var attempt = 0; attempt < 6 && !placed; attempt++) {
          var idx = Math.floor(rnd() * PL), pt = AR[idx], r = pt.r;
          var latS = rec.side * (rec.lo + rnd() * (rec.hi - rec.lo));
          var cx = pt.p[0] + r[0] * latS, cz = pt.p[2] + r[2] * latS;
          if (!clearOfTrack(cx, cz)) continue;
          /* place the whole scene; items that break a rule are skipped one by one */
          rec.items.forEach(function (it) {
            var id = it[0], count = it[1], rad = it[2], ring = !!it[3], single = !!it[4];
            if (!HR[id]) return;
            for (var c = 0; c < count; c++) {
              var ox, oz;
              if (ring) { var a = (c / count) * TAU; ox = Math.cos(a) * rad * (0.9 + rnd() * 0.2); oz = Math.sin(a) * rad * (0.9 + rnd() * 0.2); }
              else { var a2 = rnd() * TAU, d2 = Math.sqrt(rnd()) * rad; ox = Math.cos(a2) * d2; oz = Math.sin(a2) * d2; }
              var x = cx + ox, z = cz + oz;
              /* sideways position of this item along the course's right vector */
              var latI = latS + ox * r[0] + oz * r[2], mag = Math.abs(latI);
              if ((latI < 0 ? -1 : 1) !== rec.side) continue;
              if (mag < LAT0 || mag > LAT1) continue;
              if (rec.side < 0 && mag < PLATEAU) continue;          /* keep off the cliff face */
              if (!clearOfTrack(x, z)) continue;
              var hr = HR[id], h = hr[0] + rnd() * (hr[1] - hr[0]);
              var y = (rec.side < 0 ? topY(pt) - 6 : seaY(pt)) - (SINK[id] || 0) * h;
              put(id, x, y, z, h, rnd() * TAU, idx, single);
            }
          });
          placed = true;
        }
      }
    });

    /* one InstancedMesh per (model, half of the course); the whole layer shares one material */
    Object.keys(buckets).forEach(function (id) {
      var g = geo(id), bl = buckets[id];
      if (!g || !bl) return;
      for (var ch = 0; ch < CHUNKS; ch++) {
        var lst = bl[ch]; if (!lst || !lst.length) continue;
        var im = new T.InstancedMesh(g, mat, lst.length), j;
        for (j = 0; j < lst.length; j++) { im.setMatrixAt(j, lst[j].m); im.setColorAt(j, cc.setRGB(lst[j].c, lst[j].c, lst[j].c)); }
        im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
        im.castShadow = false; im.receiveShadow = false; im.matrixAutoUpdate = false; im.frustumCulled = true;
        im.computeBoundingSphere(); im.updateMatrix();
        ctx.add(im); meshes.push(im);
        groups.push({ m: im, c: im.boundingSphere.center, r: im.boundingSphere.radius });
      }
    });

    /* animation: the wreck and the bobbing hull rock gently on the swell; distance cull every 12 frames */
    if (ctx.addAnimated) ctx.addAnimated(function (t) {
      for (var q = 0; q < bobbers.length; q++) {
        var b = bobbers[q];
        b.m.position.y = b.y0 + Math.sin(t * 0.9 + b.ph) * 5;
        b.m.rotation.z = Math.sin(t * 0.7 + b.ph) * 0.025;
        b.m.rotation.x = Math.sin(t * 0.55 + b.ph * 1.3) * 0.02;
      }
      if ((fr++ % 12) !== 0 || !ctx.camera) return;
      var p = ctx.camera.position;
      for (var g2 = 0; g2 < groups.length; g2++) { var gp = groups[g2]; gp.m.visible = gp.c.distanceTo(p) - gp.r < CULL; }
    });

    if (typeof console !== 'undefined' && made) console.info('coast l2: ' + made + ' props, ' + (meshes.length) + ' draw calls');

    return function dispose() {
      meshes.forEach(function (m) { if (m.parent) m.parent.remove(m); try { if (m.isInstancedMesh) m.dispose(); } catch (e) {} });
      disp.forEach(function (o) { try { o.dispose(); } catch (e) {} });
      meshes.length = 0; groups.length = 0; disp.length = 0; bobbers.length = 0;
    };
  }
})();
