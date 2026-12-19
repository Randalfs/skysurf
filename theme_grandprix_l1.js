/* GRAND PRIX SKY - detail layer 1: eleven hero landmarks seen from far away.
   Wraps the base 'grandprix' theme (theme_grandprix.js) and adds set pieces built by stacking CC0 models from
   nature/pack_grandprix.js (Kenney Racing Kit + Kenney Car Kit), drawn through NatureKit.geometry.
   Landmarks: floodlit gate, grandstand stadium, colossal race car on a pit plinth, tyre pyramid, floodlight ring,
   sponsor skyline, crashed grandstand, pit island plaza, flag plaza, tent village, cone pillars.
   Each landmark sits 4000-12000 units sideways from the course and clears every track point by 2500 units plus its
   own footprint (checked against all ctx.path points). Bases sit 1650 units under the run and tops are scaled to stay
   at least 250 units below the nearby run, so nothing enters the flight space. One InstancedMesh per (model, palette,
   landmark), about 30 draw calls in total. No shadows, no per-frame allocations, geometry is shared (not owned). */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'grandprix') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('grandprix l1', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var PI = Math.PI, PACK = 'grandprix', TRACK_CLEAR = 2500, MARGIN = 100, LAT0 = 4000, LAT1 = 12000, LAT_STEP = 800, CULL = 20000;
  var BASE_DROP = 1650, TOP_MAX = 1400;
  /* palettes map material names of the pack to colours; 'lamp' is unlit so lamps and lit windows read through the haze */
  var PAL = {
    blue: { red: '#2f7bff', grey: '#f4f4f4', colormap: '#222222' },
    teal: { red: '#1fb7a6', grey: '#eafaf7' },
    lamp: { glass: '#ffe49a', grey: '#fff3c9' }
  };
  var GLOW = { lamp: 1 };

  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  /* P(model id, palette key, x, y, z, width, height, yaw, tilt-z, depth): x/z in landmark space, y up, y is the base of the piece */
  function P(id, pal, x, y, z, W, H, yaw, rz, D) { return { id: id, pal: pal || '', x: x, y: y || 0, z: z || 0, W: W, H: H, yaw: yaw || 0, rz: rz || 0, D: D || W, rx: 0 }; }
  function ring(n, rad, fn) { var out = [], k; for (k = 0; k < n; k++) { var a = k / n * 2 * PI, r2 = rad * (0.9 + 0.1 * ((k * 37) % 5) / 4); out.push(fn(Math.cos(a) * r2, Math.sin(a) * r2, k, a)); } return out; }
  function scatterIn(r, n, rad, fn) { var out = [], k; for (k = 0; k < n; k++) { var a = r() * 2 * PI, d = Math.sqrt(r()) * rad; out.push(fn(Math.cos(a) * d, Math.sin(a) * d, k)); } return out; }

  /* eleven landmark recipes; each returns pieces in landmark space (footprint centre at 0,0) */
  var LANDMARKS = [
    /* 1. floodlit gate: two tall light towers with flag tops and a billboard lintel across the course */
    function (r) {
      var out = [];
      [-1150, 1150].forEach(function (x) {
        out.push(P('gp_light', 'lamp', x, 0, 0, 220, 1250));
        out.push(P('gp_flag_checks', '', x, 1250, 0, 260, 520));
      });
      out.push(P('gp_billboard', '', 0, 1000, 0, 2300, 380, 0, 0, 180));
      return out;
    },
    /* 2. grandstand stadium: three stepped tiers facing the course, a covered roof, a row of pennants */
    function (r) {
      var out = [], t, k;
      for (t = 0; t < 3; t++) out.push(P('gp_grandstand', '', 0, t * 420, -450 - t * 380, 2800, 420, 0, 0, 500));
      out.push(P('gp_grandstand_cov', '', 0, 1260, -1000, 2800, 300, 0, 0, 900));
      for (k = 0; k < 14; k++) out.push(P('gp_flag_small', '', -1300 + k * 200, 0, 150, 130, 300));
      return out;
    },
    /* 3. colossal race car on a pit-building plinth, checkered flags on the four corners */
    function (r) {
      return [
        P('gp_pits', '', 0, 0, 0, 2200, 700, 0, 0, 2000),
        P('gp_car_red', '', 0, 700, 0, 1800, 530, 0, 0, 1800),
        P('gp_flag_checks', '', -1050, 700, -900, 200, 900, 0, 0, 200),
        P('gp_flag_checks', '', 1050, 700, -900, 200, 900, 0, 0, 200),
        P('gp_flag_checks', '', -1050, 700, 900, 200, 900, 0, 0, 200),
        P('gp_flag_checks', '', 1050, 700, 900, 200, 900, 0, 0, 200)
      ];
    },
    /* 4. tyre pyramid: four levels of tyres stacked on a ring of barrier walls */
    function (r) {
      var out = [], lv;
      var rows = [[-630, -210, 210, 630], [-420, 0, 420], [-210, 210], [0]];
      for (lv = 0; lv < rows.length; lv++) rows[lv].forEach(function (x) { out.push(P('gp_tyre', '', x, lv * 420, 0, 420, 420, r() * 6.28)); });
      ring(18, 1150, function (x, z, k, a) { out.push(P('gp_barrier_wall', '', x, 0, z, 600, 140, -a, 0, 60)); });
      return out;
    },
    /* 5. floodlight ring: eight light towers around a pavilion tent, the stadium that never sleeps */
    function (r) {
      var out = ring(8, 1700, function (x, z) { return P('gp_light', 'lamp', x, 0, z, 200, 1300); });
      out.push(P('gp_tent', '', 0, 0, 0, 1000, 560));
      return out;
    },
    /* 6. sponsor skyline: five pit-block towers of two or three storeys, billboards on the roofs */
    function (r) {
      var out = [], k, j, n, x, z;
      for (k = 0; k < 5; k++) {
        n = 2 + (k % 2); x = (k - 2) * 760 + (r() - 0.5) * 120; z = (r() - 0.5) * 200;
        for (j = 0; j < n; j++) out.push(P('gp_pits', '', x, j * 440, z, 620 - j * 90, 440, r() * 6.28, 0, 520));
        out.push(P('gp_billboard', '', x, n * 440, z, 560, 300, (r() - 0.5) * 0.4, 0, 60));
      }
      return out;
    },
    /* 7. crashed grandstand: a tilted stand, a covered stand sliding off, a field of barrier and tyre debris */
    function (r) {
      var out = [
        P('gp_grandstand', '', 0, 0, 0, 2000, 900, 0.3, 0.32, 500),
        P('gp_grandstand_cov', '', -900, 0, 400, 1600, 1000, 1.2, 0.5, 700)
      ];
      scatterIn(r, 30, 1500, function (x, z) { out.push(P('gp_barrier_wall', '', x, 0, z, 300 + r() * 200, 120, r() * 6.28, 0, 60)); });
      scatterIn(r, 20, 1500, function (x, z) { out.push(P('gp_tyre', '', x, 0, z, 240, 240, r() * 6.28)); });
      return out;
    },
    /* 8. pit island plaza: a floating pit island with tents around its rim and tall green flags */
    function (r) {
      var out = [P('gp_island_pit', 'blue', 0, 0, 0, 3600, 620, 0, 0, 3000)];
      ring(6, 1000, function (x, z, k, a) { out.push(P('gp_tent', '', x, 620, z, 800, 420, -a)); });
      ring(8, 1700, function (x, z) { out.push(P('gp_flag_green', '', x, 620, z, 180, 900)); });
      return out;
    },
    /* 9. flag plaza: eight alternating checkered and green flag masts around a tall pylon */
    function (r) {
      var out = ring(8, 900, function (x, z, k) { return P(k % 2 ? 'gp_flag_checks' : 'gp_flag_green', '', x, 0, z, 220, 1150); });
      out.push(P('gp_pylon', '', 0, 0, 0, 420, 1300));
      return out;
    },
    /* 10. tent village: a ring of pavilions inside a fence of barrier walls */
    function (r) {
      var out = ring(7, 1400, function (x, z, k, a) { return P('gp_tent', '', x, 0, z, 1100, 580, -a); });
      ring(24, 1950, function (x, z, k, a) { out.push(P('gp_barrier_wall', '', x, 0, z, 300, 150, -a)); });
      return out;
    },
    /* 11. cone pillars: two colossal traffic cones with race banners standing behind them */
    function (r) {
      return [
        P('gp_cone', '', -900, 0, 0, 800, 1000),
        P('gp_cone', '', 900, 0, 0, 800, 1000),
        P('gp_banner', '', -1500, 0, 400, 380, 1200),
        P('gp_banner', '', 1500, 0, 400, 380, 1200)
      ];
    }
  ];

  function build(ctx) {
    if (!window.NatureKit || !window.NaturePacks || !window.NaturePacks[PACK] || !ctx.path || ctx.path.length < 8) return null;
    var T = ctx.THREE || window.THREE, PATH = ctx.path, PL = PATH.length, COUNT = LANDMARKS.length;
    var rnd = prng(7171), ims = [], mats = [], lands = [], fr = 0;
    var eu = new T.Euler(), qu = new T.Quaternion(), sc = new T.Vector3(), ps = new T.Vector3(), mtx = new T.Matrix4();

    /* nearest course point to (x,z): gives the clearance and the local course height */
    function nearest(x, z) {
      var best = 1e18, bi = 0, q;
      for (q = 0; q < PL; q++) { var dx = x - PATH[q].p[0], dz = z - PATH[q].p[2], d = dx * dx + dz * dz; if (d < best) { best = d; bi = q; } }
      return { d: Math.sqrt(best), i: bi };
    }

    for (var k = 0; k < COUNT; k++) {
      var pieces = LANDMARKS[k](rnd), rawR = 0, rawTop = 1, pi, spot = null, S;
      for (pi = 0; pi < pieces.length; pi++) {
        var pc = pieces[pi], rr = Math.sqrt(pc.x * pc.x + pc.z * pc.z) + Math.max(pc.W, pc.D) * 0.5, top = pc.y + pc.H;
        if (rr > rawR) rawR = rr;
        if (top > rawTop) rawTop = top;
      }
      /* shrink the whole landmark if it would rise into the flight space; keeps the top below the run */
      S = Math.min(1, TOP_MAX / rawTop);
      var R = rawR * S;

      /* place on the course at an even spacing along its length; try both sides and push outward until the track is clear */
      var idx0 = Math.floor((k + 0.5) / COUNT * PL), pt0 = PATH[idx0], rx = pt0.r[0], rz = pt0.r[2], rl = Math.sqrt(rx * rx + rz * rz) || 1;
      rx /= rl; rz /= rl;
      var sides = (k % 2) ? [1, -1] : [-1, 1], si, lat;
      for (si = 0; si < 2 && !spot; si++) {
        for (lat = LAT0; lat <= LAT1 && !spot; lat += LAT_STEP) {
          var cx = pt0.p[0] + rx * sides[si] * lat, cz = pt0.p[2] + rz * sides[si] * lat, nr = nearest(cx, cz);
          if (nr.d >= TRACK_CLEAR + R + MARGIN) spot = { x: cx, z: cz, y: PATH[nr.i].p[1] - BASE_DROP };
        }
      }
      if (!spot) continue;

      var yawL = rnd() * 2 * PI, cY = Math.cos(yawL), sY = Math.sin(yawL), buckets = {}, order = [];
      for (pi = 0; pi < pieces.length; pi++) {
        var p = pieces[pi], g = window.NatureKit.geometry(PACK, p.id, PAL[p.pal], p.pal || undefined);
        if (!g) continue;
        var px = p.x * S, pz = p.z * S, lx = px * cY + pz * sY, lz = -px * sY + pz * cY;
        ps.set(spot.x + lx, spot.y + p.y * S, spot.z + lz);
        sc.set(p.W * S / g.userData.w, p.H * S / g.userData.h, p.D * S / g.userData.w);
        eu.set(p.rx, yawL + p.yaw, p.rz, 'YXZ'); qu.setFromEuler(eu);
        mtx.compose(ps, qu, sc);
        var key = p.id + '|' + p.pal;
        if (!buckets[key]) { buckets[key] = { id: p.id, pal: p.pal, g: g, mats: [] }; order.push(key); }
        buckets[key].mats.push(mtx.clone());
      }

      var lm = { x: spot.x, y: spot.y, z: spot.z, R: R, ims: [] };
      for (var b = 0; b < order.length; b++) {
        var bk = buckets[order[b]], glow = !!GLOW[bk.pal], m;
        if (glow) m = new T.MeshBasicMaterial({ vertexColors: true, color: 0xffffff });
        else m = new T.MeshLambertMaterial({ vertexColors: true, color: 0xffffff });
        var im = new T.InstancedMesh(bk.g, m, bk.mats.length), n;
        for (n = 0; n < bk.mats.length; n++) im.setMatrixAt(n, bk.mats[n]);
        im.instanceMatrix.needsUpdate = true;
        im.computeBoundingSphere();
        im.castShadow = false; im.receiveShadow = false;
        im.matrixAutoUpdate = false; im.updateMatrix();
        ctx.add(im);
        ims.push(im); mats.push(m); lm.ims.push(im);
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
      for (var a = 0; a < ims.length; a++) { try { if (ims[a].parent) ims[a].parent.remove(ims[a]); ims[a].dispose(); } catch (e) {} }
      for (var b = 0; b < mats.length; b++) { try { mats[b].dispose(); } catch (e) {} }
      ims.length = 0; mats.length = 0; lands.length = 0;
    };
  }
})();
