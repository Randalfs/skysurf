/* TEMPERATE WOODLAND - detail layer 1: ten hero landmarks seen from far away.
   Wraps the base 'woodland' theme (theme_woodland.js) and adds set pieces built from the models already in
   nature/pack_woodland.js (Quaternius Ultimate Nature Pack, Kenney Nature Kit, AssetQuest mushrooms), drawn through
   NatureKit.geometry with the same palette and cache key as the base theme, so no new pack file is needed.
   Landmarks: ancient oak grove, birch avenue, giant fairy ring, standing stones, hollow stump tower, pine grove on a
   boulder ring, wildflower amphitheatre, willow pond, hedge labyrinth, rock arch.
   Each landmark sits 4000-12000 units sideways from the course and clears every course point by 2500 units plus its
   own footprint. Bases sit on the base theme's valley floor (same formula, same jitter) and tops are capped 700 units
   under the lowest course point within reach, so nothing enters the flight space. One InstancedMesh per (model, tint)
   bucket per landmark, plus one pond disc, about 35 draw calls in total. No shadows, no per-frame allocations.
   Geometry is shared through NatureKit (not owned here); materials, the pond geometry and the meshes are disposed on
   teardown. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'woodland') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('woodland l1', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var PI = Math.PI, PACK = 'woodland', PAL_KEY = 'woodland', POND = '__pond';
  var TRACK_CLEAR = 2500, MARGIN = 120, LAT0 = 4000, LAT1 = 12000, LAT_STEP = 800, CULL = 26000;
  var HW = 16000, FLOOR_DROP = 1600, FLOOR_RISE = 600, SINK = 30, CEIL_GAP = 700, CEIL_REACH = 1500;
  var POND_LIFT = 40;
  /* same palette as theme_woodland.js so the cached geometry is shared with the base theme */
  var PAL = { Mushooms_MAT: 0xd23b2c, Mushroom_Top: 0xd23b2c, Mushroom_Bottom: 0xf1e7d6, Green: 0x4f9a3c, DarkGreen: 0x2f6b2a, Wood: 0x6b4a2e, White: 0xe9e4d6, Black: 0x262626 };
  /* material tints multiply the vertex colours; W leaves the model colours alone */
  var TINT = { W: 0xffffff, GOLD: 0xffd27a, BRIGHT: 0xd6ffb0 };

  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  /* true horizontal reach of a model from its origin, cached on the geometry */
  function modelReach(g) {
    if (g.__reach == null) { var p = g.attributes.position, m = 0, i; for (i = 0; i < p.count; i++) { var x = p.getX(i), z = p.getZ(i), d = x * x + z * z; if (d > m) m = d; } g.__reach = Math.sqrt(m); }
    return g.__reach;
  }
  /* P(model id, tint key, x, y, z, H, opts): x/z in landmark space, y is the base of the piece, H is the target height */
  function P(id, tint, x, y, z, H, o) {
    o = o || {};
    return { id: id, tint: tint || 'W', x: x, y: y || 0, z: z || 0, H: H, sx: o.sx || 1, sz: o.sz || o.sx || 1, yaw: o.yaw || 0, rz: o.rz || 0, rx: o.rx || 0 };
  }
  /* ring(n, rad, fn): fn(x, z, k, angle) returns a piece; the pieces come back as an array */
  function ring(n, rad, fn) { var out = [], k, a; for (k = 0; k < n; k++) { a = k / n * 2 * PI; out.push(fn(Math.cos(a) * rad, Math.sin(a) * rad, k, a)); } return out; }

  /* ten landmark recipes, each in landmark space (footprint centre at 0,0, y up from the base) */
  var LANDMARKS = [
    /* 1. ancient oak grove: a great oak with a ring of golden oaks and an undergrowth of bushes */
    function () {
      var out = [P('wl_common2', 'W', 0, 0, 0, 1000)];
      out = out.concat(ring(6, 950, function (x, z, k, a) { return P('wl_common1', 'GOLD', x, 0, z, 760, { yaw: -a }); }));
      out = out.concat(ring(12, 1500, function (x, z) { return P('wl_bush1', 'BRIGHT', x, 0, z, 200); }));
      return out;
    },
    /* 2. birch avenue: two rows of tall birches leading to a pair of gateway birches, lined with bushes */
    function () {
      var out = [], z, s;
      for (z = -2; z <= 2; z++) for (s = -1; s <= 1; s += 2) out.push(P('wl_birch2', 'W', s * 520, 0, z * 340, 1000 + (z & 1 ? -80 : 60)));
      out.push(P('wl_birch1', 'W', 0, 0, -800, 950), P('wl_birch1', 'W', 0, 0, 800, 950));
      for (z = -4; z <= 4; z++) for (s = -1; s <= 1; s += 2) out.push(P('wl_bushL', 'BRIGHT', s * 420, 0, z * 170, 110));
      return out;
    },
    /* 3. giant fairy ring: a bolete in the middle, ten fly agarics, a ring of small mushrooms and a grass carpet */
    function () {
      var out = [P('wl_bolete', 'W', 0, 0, 0, 380)];
      out = out.concat(ring(10, 900, function (x, z, k, a) { return P('wl_fly', 'W', x, 0, z, 520, { yaw: -a }); }));
      out = out.concat(ring(16, 1500, function (x, z, k) { return P('wl_mushR', 'W', x, 0, z, 180 + (k % 3) * 40); }));
      out = out.concat(ring(20, 1750, function (x, z) { return P('wl_grassL', 'BRIGHT', x, 0, z, 110); }));
      return out;
    },
    /* 4. standing stones: twelve tall mossy stones with six lintels and a flower ring */
    function () {
      var out = [], k, a;
      for (k = 0; k < 12; k++) { a = k / 12 * 2 * PI; out.push(P('wl_rockmoss', 'W', Math.cos(a) * 1300, 0, Math.sin(a) * 1300, 900, { yaw: -a })); }
      for (k = 0; k < 12; k += 2) {
        a = (k + 0.5) / 12 * 2 * PI;
        out.push(P('wl_rockK', 'W', Math.cos(a) * 1256, 880, Math.sin(a) * 1256, 150, { yaw: -a - PI / 2, sx: 1.1 }));
      }
      out = out.concat(ring(24, 1500, function (x, z) { return P('wl_flowers', 'W', x, 0, z, 90); }));
      return out;
    },
    /* 5. hollow stump tower: a giant stump with three tiers of crossed mossy logs, mushroom clusters at its foot */
    function () {
      var out = [P('wl_stump', 'W', 0, 0, 0, 600, { sx: 1.2 })], t;
      for (t = 0; t < 3; t++) {
        out.push(P('wl_mosslog', 'W', 0, 600 + t * 170, 0, 200, { yaw: t * 0.7 }));
        out.push(P('wl_mosslog', 'W', 0, 600 + t * 170, 0, 200, { yaw: t * 0.7 + PI / 2, sx: 0.8 }));
      }
      out = out.concat(ring(8, 900, function (x, z, k) { return P('wl_mushR', 'W', x, 0, z, 150 + (k % 2) * 60); }));
      out = out.concat(ring(12, 1100, function (x, z) { return P('wl_grass', 'W', x, 0, z, 70); }));
      return out;
    },
    /* 6. pine grove on a boulder ring: a tall pine at the centre, four pines around it, boulders round the edge */
    function () {
      var out = [P('wl_pine1', 'W', 0, 0, 0, 1000)];
      out = out.concat(ring(4, 380, function (x, z, k, a) { return P('wl_pine3', 'W', x, 0, z, 900, { yaw: -a }); }));
      out = out.concat(ring(9, 600, function (x, z, k, a) { return P('wl_rockmoss', 'W', x, 0, z, 240, { yaw: -a }); }));
      return out;
    },
    /* 7. wildflower amphitheatre: three rings of giant flowers in yellow and purple, grass on the outer rim */
    function () {
      var out = ring(16, 700, function (x, z) { return P('wl_flowerY', 'W', x, 0, z, 420); });
      out = out.concat(ring(22, 1000, function (x, z) { return P('wl_flowerP', 'W', x, 0, z, 420); }));
      out = out.concat(ring(26, 1300, function (x, z) { return P('wl_flowerY', 'W', x, 0, z, 420); }));
      out = out.concat(ring(30, 1650, function (x, z) { return P('wl_grassL', 'BRIGHT', x, 0, z, 140); }));
      return out;
    },
    /* 8. willow pond: a round pond ringed by nine willows, bushes and ferns */
    function () {
      var out = [P(POND, 'W', 0, POND_LIFT, 0, 950)];
      out = out.concat(ring(9, 1300, function (x, z, k, a) { return P('wl_willow1', 'W', x, 0, z, 1000, { yaw: -a }); }));
      out = out.concat(ring(14, 1000, function (x, z) { return P('wl_bushL', 'BRIGHT', x, 0, z, 120); }));
      out = out.concat(ring(10, 1150, function (x, z) { return P('wl_plant1', 'BRIGHT', x, 0, z, 130); }));
      return out;
    },
    /* 9. hedge labyrinth: a square hedge of bushes with two inner walls and birch towers at the corners */
    function () {
      var out = [], t;
      for (t = -1500; t <= 1500; t += 300) { out.push(P('wl_bush1', 'BRIGHT', t, 0, -1500, 260)); out.push(P('wl_bush1', 'BRIGHT', t, 0, 1500, 260)); }
      for (t = -1200; t <= 1200; t += 300) { out.push(P('wl_bush1', 'BRIGHT', -1500, 0, t, 260)); out.push(P('wl_bush1', 'BRIGHT', 1500, 0, t, 260)); }
      for (t = -1200; t <= 1200; t += 300) if (t !== 0) { out.push(P('wl_bush1', 'BRIGHT', -600, 0, t, 260)); out.push(P('wl_bush1', 'BRIGHT', 600, 0, t, 260)); }
      out.push(P('wl_birch2', 'W', -1500, 0, -1500, 900), P('wl_birch2', 'W', 1500, 0, -1500, 900), P('wl_birch2', 'W', -1500, 0, 1500, 900), P('wl_birch2', 'W', 1500, 0, 1500, 900));
      return out;
    },
    /* 10. rock arch: two mossy pillars with a slab across the top, bushes on the slab and flowers around the foot */
    function () {
      var out = [
        P('wl_rockmoss', 'W', -520, 0, 0, 1000),
        P('wl_rockmoss', 'W', 520, 0, 0, 1000),
        P('wl_rockK', 'W', 0, 960, 0, 200, { sx: 1.25 }),
        P('wl_bush1', 'BRIGHT', -200, 1160, 0, 180),
        P('wl_bush1', 'BRIGHT', 200, 1160, 0, 180)
      ];
      out = out.concat(ring(10, 800, function (x, z) { return P('wl_flowers', 'W', x, 0, z, 80); }));
      return out;
    }
  ];

  function build(ctx) {
    if (!window.NatureKit || !window.NaturePacks || !window.NaturePacks[PACK] || !ctx.path || ctx.path.length < 8) return null;
    var T = ctx.THREE || window.THREE, PATH = ctx.path, PL = PATH.length, COUNT = LANDMARKS.length, NK = window.NatureKit;
    var rnd = prng(8282), ims = [], mats = [], lands = [], fr = 0, pondGeo = null, pondMat = null;
    var eu = new T.Euler(), qu = new T.Quaternion(), sc = new T.Vector3(), ps = new T.Vector3(), mtx = new T.Matrix4();

    /* one lambert material per tint for the whole build, shared by every landmark bucket and disposed once */
    var tintMats = {};
    function tintMat(key) {
      if (!tintMats[key]) { tintMats[key] = new T.MeshLambertMaterial({ vertexColors: true, color: TINT[key] != null ? TINT[key] : 0xffffff }); mats.push(tintMats[key]); }
      return tintMats[key];
    }

    /* nearest course point to (x,z), plus the lowest course point within reach: used for clearance and the ceiling */
    function scan(x, z, reach) {
      var best = 1e18, bi = 0, minY = 1e18, q, lim = reach * reach;
      for (q = 0; q < PL; q++) {
        var dx = x - PATH[q].p[0], dz = z - PATH[q].p[2], d = dx * dx + dz * dz;
        if (d < best) { best = d; bi = q; }
        if (d < lim && PATH[q].p[1] < minY) minY = PATH[q].p[1];
      }
      return { d: Math.sqrt(best), i: bi, minY: minY };
    }
    /* valley floor height under (x,z), using the base theme's floor formula (same sample grid and jitter) */
    /* floor height on one sampled row's own frame (the floor mesh is drawn between rows, so blend the two rows that bracket i) */
    function rowFloor(x, z, fq) {
      var P0 = PATH[fq];
      var rx = P0.r[0], rz = P0.r[2], rl = Math.sqrt(rx * rx + rz * rz) || 1;
      var lat = ((x - P0.p[0]) * rx + (z - P0.p[2]) * rz) / rl, fs = Math.max(-1, Math.min(1, lat / HW));
      var j = (Math.sin(fq * 0.37 + fs * 5) + Math.sin(fq * 0.11 - fs * 9)) * 120;
      return P0.p[1] - FLOOR_DROP - Math.abs(fs) * FLOOR_RISE + j;
    }
    function groundAt(x, z, i) {
      var last = 3 * Math.floor((PL - 1) / 3), a = Math.min(last, 3 * Math.floor(i / 3)), b = a + 3, t;
      if (b > last) return rowFloor(x, z, a) - SINK;
      t = Math.max(0, Math.min(1, (i - a) / 3));
      return rowFloor(x, z, a) * (1 - t) + rowFloor(x, z, b) * t - SINK;
    }
    /* does a footprint of radius rad at (x,z) touch the stream ribbon the base theme draws 5200 (+-700) to the positive side */
    function touchesStream(x, z, i, rad) {
      var Q = PATH[i], rx = Q.r[0], rz = Q.r[2], rl = Math.sqrt(rx * rx + rz * rz) || 1;
      var c = ((x - Q.p[0]) * rx + (z - Q.p[2]) * rz) / rl, sL = 5200 + 700 * Math.sin(i * 0.031);
      return c + rad > sL - 330 && c - rad < sL + 330;
    }

    for (var k = 0; k < COUNT; k++) {
      var pieces = LANDMARKS[k](rnd), rawR = 0, rawTop = 1, pi, spot = null, S = 1, si, lat, valid = 0;
      /* footprint and height of the unscaled landmark, using each model's real proportions */
      for (pi = 0; pi < pieces.length; pi++) {
        var pc = pieces[pi], rr, top;
        if (pc.id === POND) { rr = Math.sqrt(pc.x * pc.x + pc.z * pc.z) + pc.H; if (rr > rawR) rawR = rr; valid++; continue; }
        var gg = NK.geometry(PACK, pc.id, PAL, PAL_KEY);
        if (!gg) continue;
        valid++;
        var half = modelReach(gg) / gg.userData.h * pc.H * Math.max(pc.sx, pc.sz);   /* true foliage reach, not half the width */
        rr = Math.sqrt(pc.x * pc.x + pc.z * pc.z) + half; top = pc.y + pc.H;
        if (rr > rawR) rawR = rr;
        if (top > rawTop) rawTop = top;
      }
      if (!valid) continue;

      /* spread the landmarks along the whole course; try both sides and push outward until the track is clear */
      var idx0 = Math.floor((k + 0.5) / COUNT * PL), att, step = Math.max(1, Math.floor(PL / COUNT / 4)), pt0, rx, rz, rl;
      var sides = (k % 2) ? [1, -1] : [-1, 1];
      /* first try the even slot on the course; if the course bends back on itself there, slide along it */
      for (att = 0; att < 8 && !spot; att++) {
        pt0 = PATH[(idx0 + att * step) % PL];
        rx = pt0.r[0]; rz = pt0.r[2]; rl = Math.sqrt(rx * rx + rz * rz) || 1; rx /= rl; rz /= rl;
        for (si = 0; si < 2 && !spot; si++) {
          for (lat = LAT0; lat <= LAT1 && !spot; lat += LAT_STEP) {
            var cx = pt0.p[0] + rx * sides[si] * lat, cz = pt0.p[2] + rz * sides[si] * lat;
            var sn = scan(cx, cz, TRACK_CLEAR + rawR + CEIL_REACH);
            if (sn.d < TRACK_CLEAR + rawR + MARGIN) continue;
            if (touchesStream(cx, cz, sn.i, rawR)) continue;
            var baseY = groundAt(cx, cz, sn.i), avail = (sn.minY - CEIL_GAP) - baseY;
            if (avail < 300) continue;
            S = Math.min(1, avail / rawTop);
            spot = { x: cx, z: cz, y: baseY, R: rawR * S };
          }
        }
      }
      if (!spot) continue;

      var yawL = rnd() * 2 * PI, cY = Math.cos(yawL), sY = Math.sin(yawL), buckets = {}, order = [], lm = { x: spot.x, y: spot.y, z: spot.z, R: spot.R, ims: [] };
      for (pi = 0; pi < pieces.length; pi++) {
        var p = pieces[pi], px = p.x * S, pz = p.z * S, lx = px * cY + pz * sY, lz = -px * sY + pz * cY;
        if (p.id === POND) {
          if (!pondGeo) { pondGeo = new T.CircleGeometry(1, 36); pondMat = new T.MeshStandardMaterial({ color: 0x3f8fbf, roughness: 0.08, metalness: 0, envMapIntensity: 1.2 }); }
          var pm = new T.Mesh(pondGeo, pondMat);
          pm.rotation.set(-PI / 2, 0, 0); pm.scale.setScalar(p.H * S); pm.position.set(spot.x + lx, spot.y + p.y * S, spot.z + lz);
          pm.castShadow = false; pm.receiveShadow = false; pm.frustumCulled = false;
          ctx.add(pm); lm.ims.push(pm);
          continue;
        }
        var g = NK.geometry(PACK, p.id, PAL, PAL_KEY);
        if (!g) continue;
        var s = p.H * S / g.userData.h;
        ps.set(spot.x + lx, spot.y + p.y * S, spot.z + lz);
        sc.set(s * p.sx, s, s * p.sz);
        eu.set(p.rx, yawL + p.yaw, p.rz, 'YXZ'); qu.setFromEuler(eu);
        mtx.compose(ps, qu, sc);
        var key = p.id + '|' + p.tint;
        if (!buckets[key]) { buckets[key] = { g: g, tint: p.tint, mats: [] }; order.push(key); }
        buckets[key].mats.push(mtx.clone());
      }

      for (var b = 0; b < order.length; b++) {
        var bk = buckets[order[b]], m = tintMat(bk.tint), n;
        var im = new T.InstancedMesh(bk.g, m, bk.mats.length);
        for (n = 0; n < bk.mats.length; n++) im.setMatrixAt(n, bk.mats[n]);
        im.instanceMatrix.needsUpdate = true;
        im.computeBoundingSphere();
        im.castShadow = false; im.receiveShadow = false;
        im.matrixAutoUpdate = false; im.updateMatrix();
        ctx.add(im);
        ims.push(im); lm.ims.push(im);
      }
      lands.push(lm);
    }

    /* distance cull every 15 frames: beyond the fog the whole landmark is hidden */
    ctx.addAnimated(function () {
      if ((fr++ % 15) !== 0 || !ctx.camera) return;
      var cp = ctx.camera.position, a, c;
      for (a = 0; a < lands.length; a++) {
        var L = lands[a], dx = cp.x - L.x, dy = cp.y - L.y, dz = cp.z - L.z, vis = Math.sqrt(dx * dx + dy * dy + dz * dz) - L.R < CULL;
        for (c = 0; c < L.ims.length; c++) L.ims[c].visible = vis;
      }
    });

    return function () {
      for (var a = 0; a < lands.length; a++) for (var c = 0; c < lands[a].ims.length; c++) {
        var o = lands[a].ims[c]; try { if (o.parent) o.parent.remove(o); } catch (e) {}
      }
      for (var q = 0; q < ims.length; q++) { try { ims[q].dispose(); } catch (e) {} }
      for (var b = 0; b < mats.length; b++) { try { mats[b].dispose(); } catch (e) {} }
      try { if (pondGeo) pondGeo.dispose(); } catch (e) {}
      try { if (pondMat) pondMat.dispose(); } catch (e) {}
      ims.length = 0; mats.length = 0; lands.length = 0; pondGeo = pondMat = null;
    };
  }
})();
