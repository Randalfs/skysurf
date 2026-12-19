/* TEMPERATE WOODLAND - detail layer 2: dense mid-distance undergrowth and small environmental stories.
   Wraps the base 'woodland' theme (theme_woodland.js) and adds, 2800-6800 units sideways from the course:
   picnic clearings, a fairy ring round a stump, a fallen giant with ferns, a stone cairn, stump fields, fern
   hollows, wildflower meadows, a sapling grove, a rock garden, a mushroom log colony, bush tangles, stream-bank
   boulders, a birch ring, a deadfall hollow and mossy boulders. Every item reuses geometry from the base
   woodland pack (nature/pack_woodland.js) through NatureKit.geometry, so no new pack is needed.
   Placement rules: every item, canopy included, is at least 2500 units (horizontal) from every course point, sits on
   the valley floor under its own spot (course descends thousands of units), keeps clear of the stream band,
   and never sits above the track. No shadows, no textures, no per-frame allocations.
   Draw calls: one InstancedMesh per (model, path third), 18 models x 3 chunks = at most 54. */
(function () {
  'use strict';
  var list = window.ThemePack || []; var base = null; for (var i = 0; i < list.length; i++) if (list[i].id === 'woodland') base = list[i];
  if (!base) return; var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx); var d2= null;
    try { d2 = build(ctx); } catch (e) { console.error('woodland l2', e); }
    return function () { try { if (typeof d1 === 'function') d1(); } catch (e) {} try { if (typeof d2 === 'function') d2(); } catch (e) {} };
  };

  var PI = Math.PI, PACK = 'woodland', PAL_KEY = 'woodland', HW = 16000, CHUNKS = 3;
  var LAT0 = 2800, LAT1 = 6800, TRACK_CLEAR = 2500, CULL = 16000, STREAM_BAND = 330;
  var PALETTE = { Mushooms_MAT: 0xd23b2c, Mushroom_Top: 0xd23b2c, Mushroom_Bottom: 0xf1e7d6, Green: 0x4f9a3c, DarkGreen: 0x2f6b2a, Wood: 0x6b4a2e, White: 0xe9e4d6, Black: 0x262626 };

  /* target world heights per model [min, max] */
  var HR = {
    wl_flowers: [50, 110], wl_flowerY: [50, 110], wl_flowerP: [50, 110], wl_grass: [40, 90], wl_grassL: [50, 110],
    wl_plant1: [80, 160], wl_fly: [40, 100], wl_bolete: [40, 90], wl_mushR: [30, 70], wl_bush1: [110, 200], wl_bushL: [130, 220],
    wl_log: [70, 140], wl_mosslog: [60, 120], wl_stump: [60, 140], wl_rockK: [80, 170], wl_rockmoss: [110, 240],
    wl_birch2: [520, 780], wl_common2: [600, 900]
  };
  var IDS = Object.keys(HR);
  var SINK = { wl_rockK: 0.3, wl_rockmoss: 0.3, wl_stump: 0.12, wl_log: 0.1, wl_mosslog: 0.1 };

  /* story recipes: each is a small scene. items: [modelId, count, radius, heightMul, ringFlag]
     ring items are spaced evenly around the centre at the given radius (fairy rings, birch rings) */
  var RECIPES = [
    { n: 4, items: [['wl_log', 2, 180, 1], ['wl_stump', 1, 90, 0.7], ['wl_flowers', 8, 220, 1], ['wl_flowerY', 6, 220, 1], ['wl_mushR', 2, 150, 0.8]] },          /* picnic clearing */
    { n: 4, items: [['wl_stump', 1, 0, 1.1], ['wl_fly', 10, 170, 1, 1], ['wl_bolete', 3, 260, 1], ['wl_mushR', 4, 120, 0.7], ['wl_grass', 10, 230, 1]] },        /* fairy ring */
    { n: 3, items: [['wl_mosslog', 3, 260, 1], ['wl_stump', 2, 340, 1.3], ['wl_plant1', 10, 480, 1], ['wl_bush1', 4, 420, 1], ['wl_mushR', 6, 300, 0.9]] },   /* fallen giant */
    { n: 3, items: [['wl_rockK', 4, 90, 1], ['wl_rockmoss', 3, 140, 0.8], ['wl_flowerP', 8, 200, 1], ['wl_grassL', 6, 200, 1]] },                              /* stone cairn */
    { n: 3, items: [['wl_stump', 9, 560, 0.8], ['wl_grass', 14, 600, 1], ['wl_flowerY', 10, 600, 1], ['wl_flowerP', 6, 600, 1]] },                             /* stump field */
    { n: 4, items: [['wl_plant1', 16, 500, 1.1], ['wl_bushL', 5, 440, 1], ['wl_mosslog', 2, 360, 1], ['wl_rockmoss', 3, 380, 0.7]] },                          /* fern hollow */
    { n: 4, items: [['wl_flowers', 22, 900, 1], ['wl_flowerY', 20, 900, 1], ['wl_flowerP', 18, 900, 1], ['wl_grassL', 18, 900, 1]] },                          /* wildflower meadow */
    { n: 4, items: [['wl_flowerP', 26, 800, 1], ['wl_grass', 20, 800, 1], ['wl_flowerY', 14, 800, 1]] },                                                         /* poppy-and-grass meadow */
    { n: 4, items: [['wl_birch2', 7, 650, 1], ['wl_common2', 3, 600, 1], ['wl_bush1', 6, 600, 1], ['wl_grass', 10, 650, 1]] },                                  /* sapling grove */
    { n: 3, items: [['wl_rockmoss', 7, 560, 1], ['wl_rockK', 5, 520, 1.1], ['wl_bush1', 4, 500, 1]] },                                                         /* rock garden */
    { n: 4, items: [['wl_mosslog', 2, 120, 1], ['wl_mushR', 14, 220, 1], ['wl_bolete', 4, 240, 1]] },                                                          /* mushroom log colony */
    { n: 4, items: [['wl_bushL', 6, 420, 1], ['wl_bush1', 8, 420, 1], ['wl_plant1', 10, 380, 1]] },                                                           /* bush tangle */
    { n: 4, stream: true, items: [['wl_rockK', 6, 380, 0.8], ['wl_rockmoss', 4, 320, 0.7], ['wl_plant1', 10, 360, 1], ['wl_grassL', 10, 360, 1]] },           /* stream-bank boulders */
    { n: 2, items: [['wl_birch2', 10, 800, 1, 1], ['wl_grass', 12, 850, 1]] },                                                                                 /* birch ring */
    { n: 3, items: [['wl_stump', 3, 300, 1.4], ['wl_log', 3, 300, 1], ['wl_mosslog', 2, 260, 1], ['wl_fly', 5, 300, 1]] },                                     /* deadfall hollow */
    { n: 4, items: [['wl_rockmoss', 8, 380, 1.2], ['wl_grass', 10, 380, 1]] }                                                                                  /* mossy boulders */
  ];

  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  /* true horizontal reach of a model from its origin, cached on the geometry */
  function reach(g) {
    if (g.__reach == null) { var p = g.attributes.position, m = 0, i; for (i = 0; i < p.count; i++) { var x = p.getX(i), z = p.getZ(i), d = x * x + z * z; if (d > m) m = d; } g.__reach = Math.sqrt(m); }
    return g.__reach;
  }
  /* the valley floor ribbon height used by the base theme (theme_woodland.js floorY) */
  function floorY(P, fs, j) { return P.p[1] - 1600 - Math.abs(fs) * 600 + j; }
  function floorJ(fq, fs) { return (Math.sin(fq * 0.37 + fs * 5) + Math.sin(fq * 0.11 - fs * 9)) * 120; }

  function build(ctx) {
    var NK = window.NatureKit, NP = window.NaturePacks, T = ctx.THREE || window.THREE;
    if (!NK || !NP || !NP[PACK] || !T || !NK.geometry) return null;
    var AR = ctx.path || [], PL = AR.length;
    if (PL < 8) return null;
    var rnd = prng(8812), disp = [], meshes = [], groups = [], fr = 0, dm = new T.Object3D(), cc = new T.Color();

    /* all path points as flat arrays for the clearance test */
    var px = new Float32Array(PL), pz = new Float32Array(PL), k;
    for (k = 0; k < PL; k++) { px[k] = AR[k].p[0]; pz[k] = AR[k].p[2]; }
    /* nearest course row to (x,z) and the horizontal distance to it */
    function nearest(x, z) {
      var best = 1e18, bi = 0;
      for (var q = 0; q < PL; q++) { var dx = px[q] - x, dz = pz[q] - z, d = dx * dx + dz * dz; if (d < best) { best = d; bi = q; } }
      return { i: bi, d: Math.sqrt(best) };
    }
    /* ground under (x,z): the base ribbon formula on the nearest sampled row */
    /* the drawn floor is linear between sampled rows 3 apart, so blend the two rows that bracket q */
    function rowGround(x, z, fq) {
      var P0 = AR[fq];
      var rl = Math.sqrt(P0.r[0] * P0.r[0] + P0.r[2] * P0.r[2]) || 1;
      var fs = Math.max(-1, Math.min(1, ((x - P0.p[0]) * P0.r[0] + (z - P0.p[2]) * P0.r[2]) / rl / HW));
      return P0.p[1] - 1600 - Math.abs(fs) * 600 + (Math.sin(fq * 0.37 + fs * 5) + Math.sin(fq * 0.11 - fs * 9)) * 120;
    }
    function groundAt(x, z, q) {
      var last = 3 * Math.floor((PL - 1) / 3), a = Math.min(last, 3 * Math.floor(q / 3)), b = a + 3, t;
      if (b > last) return rowGround(x, z, a);
      t = Math.max(0, Math.min(1, (q - a) / 3));
      return rowGround(x, z, a) * (1 - t) + rowGround(x, z, b) * t;
    }
    /* half-width / world height ratio per model, so each item's canopy is checked against the track too */
    var WH = {};
    IDS.forEach(function (id) { var g = NK.geometry(PACK, id, PALETTE, PAL_KEY); WH[id] = g ? reach(g) / g.userData.h : 1; });

    /* per model, per third: list of { m: Matrix4, c: jitter } */
    var buckets = {};
    var made = 0, tries = 0;
    function place(id, x, y, z, h, yaw, fsI, idx) {
      var g = NK.geometry(PACK, id, PALETTE, PAL_KEY); if (!g || g.userData.tex) return;
      var sc = h / Math.max(0.01, g.userData.h);
      dm.position.set(x, y, z); dm.rotation.set(0, yaw, 0); dm.scale.setScalar(sc); dm.updateMatrix();
      var ch = Math.min(CHUNKS - 1, Math.floor(idx / PL * CHUNKS));
      var b = buckets[id] = buckets[id] || [];
      (b[ch] = b[ch] || []).push({ m: dm.matrix.clone(), c: 1 - rnd() * 0.12 });
      made++;
    }

    /* the stream band the base theme draws on the positive side of the course */
    function streamLat(idx) { return 5200 + 700 * Math.sin(idx * 0.031); }

    RECIPES.forEach(function (rec) {
      for (var n = 0; n < rec.n; n++) {
        var placed = false;
        for (var attempt = 0; attempt < 6 && !placed; attempt++) {
          tries++;
          var idx = Math.floor(rnd() * PL), pt = AR[idx], lat, side, sL = streamLat(idx);
          if (rec.stream) lat = sL + 480;
          else { side = rnd() < 0.5 ? -1 : 1; lat = (LAT0 + rnd() * (LAT1 - LAT0)) * side; }
          var cx = pt.p[0] + pt.r[0] * lat, cz = pt.p[2] + pt.r[2] * lat;
          if (nearest(cx, cz).d < TRACK_CLEAR) continue;
          /* place the whole scene; items that break a rule are skipped individually */
          rec.items.forEach(function (it) {
            var id = it[0], count = it[1], rad = it[2], hm = it[3] || 1, ring = !!it[4];
            if (!HR[id]) return;
            for (var c = 0; c < count; c++) {
              var ox, oz;
              if (ring) { var a = (c / count) * 2 * PI; ox = Math.cos(a) * rad * (0.9 + rnd() * 0.2); oz = Math.sin(a) * rad * (0.9 + rnd() * 0.2); }
              else { var a2 = rnd() * 2 * PI, d2 = Math.sqrt(rnd()) * rad; ox = Math.cos(a2) * d2; oz = Math.sin(a2) * d2; }
              /* lateral offset of this item from the anchor, along the course's right vector */
              var x = cx + ox, z = cz + oz;
              var hr = HR[id], h = (hr[0] + rnd() * (hr[1] - hr[0])) * hm;
              /* 2500 clear of the track measured from the item's canopy edge, not just its centre */
              var crad = WH[id] * h, nr = nearest(x, z);
              if (nr.d < TRACK_CLEAR + crad) continue;
              var qp = AR[nr.i], latI = (x - qp.p[0]) * qp.r[0] + (z - qp.p[2]) * qp.r[2];
              if (latI > 0 && Math.abs(latI - streamLat(nr.i)) < STREAM_BAND) continue;     /* keep out of the stream */
              if (Math.abs(latI) > LAT1 + 400) continue;
              var y = groundAt(x, z, nr.i) - (SINK[id] || 0) * h;
              place(id, x, y, z, h, rnd() * 2 * PI, 0, nr.i);
            }
          });
          placed = true;
        }
      }
    });

    /* one InstancedMesh per (model, third); a single shared material for the whole layer */
    var mat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0, side: T.DoubleSide, envMapIntensity: 0.8 });
    disp.push(mat);
    IDS.forEach(function (id) {
      var g = NK.geometry(PACK, id, PALETTE, PAL_KEY), bl = buckets[id];
      if (!g || !bl) return;
      for (var ch = 0; ch < CHUNKS; ch++) {
        var list = bl[ch]; if (!list || !list.length) continue;
        var im = new T.InstancedMesh(g, mat, list.length), j;
        for (j = 0; j < list.length; j++) { im.setMatrixAt(j, list[j].m); im.setColorAt(j, cc.setRGB(list[j].c, list[j].c, list[j].c)); }
        im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
        im.castShadow = false; im.receiveShadow = false; im.matrixAutoUpdate = false; im.frustumCulled = true;
        im.computeBoundingSphere(); im.updateMatrix();
        ctx.add(im); meshes.push(im);
        groups.push({ m: im, c: im.boundingSphere.center, r: im.boundingSphere.radius });
      }
    });

    /* cheap distance cull, every 12 frames: hide chunks beyond CULL so far-off thirds cost nothing */
    ctx.addAnimated(function () {
      if ((fr++ % 12) !== 0 || !ctx.camera) return;
      var p = ctx.camera.position;
      for (var q = 0; q < groups.length; q++) { var gp = groups[q]; gp.m.visible = gp.c.distanceTo(p) - gp.r < CULL; }
    });

    if (typeof console !== 'undefined' && made) console.info('woodland l2: ' + made + ' props, ' + meshes.length + ' draw calls');

    return function dispose() {
      meshes.forEach(function (m) { if (m.parent) m.parent.remove(m); try { m.dispose(); } catch (e) {} });
      disp.forEach(function (o) { try { o.dispose(); } catch (e) {} });
      meshes.length = 0; groups.length = 0; disp.length = 0;
    };
  }
})();
