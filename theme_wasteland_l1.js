/* DUST WASTELAND - detail layer 1: ten hero landmarks seen from far away.
   Wraps the base 'wasteland' theme (theme_wasteland.js) and adds set pieces built by stacking CC0 models from
   nature/pack_wasteland.js (Kenney Survival Kit, Kenney City Kit Industrial, Quaternius Ultimate Nature Pack),
   drawn through NatureKit.geometry. No new pack file is needed.
   Landmarks: ruined cathedral, skyline with lit tower, container grandstand with crowd, colossal statue,
   colossal dead tree, wind farm, crashed industrial site, fortress wall, sandstone mesa, container tower.
   Each landmark sits 4000-12000 units sideways from the course and clears every track point by 2500 units plus its
   own footprint (checked against all ctx.path points). Bases sit 2400 units under the run and tops are scaled to stay
   at least 600 units below the nearby run, so nothing enters the flight space. One InstancedMesh per (model, palette,
   landmark), about 40 draw calls in total. No shadows, no per-frame allocations. Geometry is shared through NatureKit
   (not owned here); the materials created here are disposed on teardown. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'wasteland') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('wasteland l1', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var PI = Math.PI, PACK = 'wasteland', TRACK_CLEAR = 2500, MARGIN = 100, LAT0 = 4000, LAT1 = 12000, LAT_STEP = 800, CULL = 26000;
  var BASE_DROP = 2400, TOP_MAX = 1800, DUST = 0xffd6b0;
  /* palettes map the pack's single 'colormap' material to colours; 'lamp' is unlit so lit towers glow through the haze */
  var PAL = {
    steel: { colormap: '#7a7068' },
    rust: { colormap: '#8c4b2a' },
    dark: { colormap: '#4a3c33' },
    sand: { colormap: '#c99662' },
    canvas: { colormap: '#c9a673' },
    bone: { colormap: '#d9c4a2' },
    lamp: { colormap: '#ffd98a' }
  };
  var GLOW = { lamp: 1 };

  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  /* P(model id, palette key, x, y, z, height, opts): x/z in landmark space, y is the base of the piece, height in world units */
  function P(id, pal, x, y, z, H, o) {
    o = o || {};
    return { id: id, pal: pal || '', x: x, y: y || 0, z: z || 0, H: H, sx: o.sx || 1, sz: o.sz || o.sx || 1, yaw: o.yaw || 0, rz: o.rz || 0, rx: o.rx || 0 };
  }
  function ring(n, rad, fn) { var out = [], k; for (k = 0; k < n; k++) { var a = k / n * 2 * PI; out.push(fn(Math.cos(a) * rad, Math.sin(a) * rad, k, a)); } return out; }
  function scatterIn(r, n, rad, fn) { var out = [], k; for (k = 0; k < n; k++) { var a = r() * 2 * PI, d = Math.sqrt(r()) * rad; out.push(fn(Math.cos(a) * d, Math.sin(a) * d, k)); } return out; }

  /* ten landmark recipes; each returns pieces in landmark space (footprint centre at 0,0, y up from the base) */
  var LANDMARKS = [
    /* 1. ruined cathedral: a broad nave, a crossing tower, two flanking spires with lamp-lit tips */
    function () {
      return [
        P('wl_building_k', 'steel', 0, 0, 0, 700, { sx: 2.2, sz: 1.6 }),
        P('wl_building_h', 'dark', 0, 700, 0, 420, { sx: 1.1 }),
        P('wl_chimney_medium', 'steel', -700, 0, -500, 1650),
        P('wl_chimney_medium', 'steel', 700, 0, -500, 1650),
        P('wl_chimney_large', 'dark', 0, 1120, 0, 600, { sx: 0.7 }),
        P('wl_chimney_medium', 'lamp', -700, 1650, -500, 160, { sx: 1.5 }),
        P('wl_chimney_medium', 'lamp', 700, 1650, -500, 160, { sx: 1.5 })
      ];
    },
    /* 2. skyline: four towers of different heights, setbacks on the tallest, one tower lit from inside */
    function () {
      return [
        P('wl_building_h', 'steel', -900, 0, 0, 1300, { sx: 0.9 }),
        P('wl_building_h', 'dark', -900, 1300, 0, 420, { sx: 0.55 }),
        P('wl_building_k', 'rust', -200, 0, 300, 1000),
        P('wl_building_h', 'sand', 500, 0, -200, 1450, { sx: 0.8 }),
        P('wl_building_k', 'lamp', 1100, 0, 200, 800, { sx: 1.1 }),
        P('wl_chimney_medium', 'lamp', 500, 1450, -200, 160, { sx: 1.3 }),
        P('wl_chimney_medium', 'lamp', -900, 1720, 0, 80, { sx: 1.2 })
      ];
    },
    /* 3. container grandstand: three stepped tiers of containers facing the course, a canopy of tents, a crowd of barrels */
    function (r) {
      var out = [], t, k;
      for (t = 0; t < 3; t++) for (k = -3; k <= 2; k++) out.push(P('wl_container_a', 'steel', k * 700 + 350, t * 300, -t * 350, 300));
      for (k = -1; k <= 1; k++) out.push(P('wl_tent_half', 'bone', k * 900, 900, -300, 500, { sx: 1.4 }));
      scatterIn(r, 24, 1100, function (x, z, n) { out.push(P('wl_barrel', 'rust', x, 0, 450 + (n % 3) * 120, 130)); });
      return out;
    },
    /* 4. colossal statue: a sandstone plinth, a water-tower torso, a rock head and two tilted arms */
    function () {
      return [
        P('wl_tank_large', 'sand', 0, 0, 0, 400, { sx: 1.6 }),
        P('wl_water_tower', 'steel', 0, 400, 0, 1100),
        P('wl_rock_b', 'sand', 0, 1500, 0, 330, { sx: 1.2 }),
        P('wl_chimney_medium', 'rust', -120, 900, 0, 1100, { rz: 1.25 }),
        P('wl_chimney_medium', 'rust', 120, 900, 0, 1100, { rz: -1.25 }),
        P('wl_rock_flat', 'sand', 0, 0, 0, 200, { sx: 1.2 })
      ];
    },
    /* 5. colossal dead tree: a giant withered trunk on a root stump, a broken limb, a ring of boulders */
    function () {
      var out = [
        P('wl_stump', 'dark', 0, 0, 0, 500, { sx: 2.2 }),
        P('wl_common_dead', 'dark', 0, 350, 0, 1900),
        P('wl_birch_dead', 'dark', -150, 1200, 0, 800, { rz: 1.1 }),
        P('wl_willow_dead2', 'dark', 200, 1000, 0, 600, { rz: -0.9 })
      ];
      ring(6, 700, function (x, z) { out.push(P('wl_rock_q1', 'steel', x, 0, z, 300)); });
      return out;
    },
    /* 6. wind farm: five windmills on tank plinths in a ring around a central water tower */
    function () {
      var out = ring(5, 1400, function (x, z, k, a) { return P('wl_windmill', 'steel', x, 0, z, 1400, { yaw: -a }); });
      ring(5, 1400, function (x, z) { out.push(P('wl_tank_large', 'rust', x, 0, z, 260)); });
      out.push(P('wl_water_tower', 'sand', 0, 0, 0, 1500));
      return out;
    },
    /* 7. crashed industrial site: a fallen tank, a leaning stack, scattered containers and a half-buried block */
    function () {
      return [
        P('wl_rock_flat', 'dark', 0, 0, 0, 200, { sx: 2.5 }),
        P('wl_tank_large', 'rust', 0, 200, 0, 800, { rz: 0.35 }),
        P('wl_chimney_large', 'steel', -600, 200, 300, 1500, { rz: 0.45 }),
        P('wl_container_a', 'steel', 600, 200, -400, 300, { yaw: 0.6 }),
        P('wl_container_a', 'steel', 400, 200, 350, 300, { yaw: 1.5, rz: 0.2 }),
        P('wl_building_h', 'sand', 800, 0, 200, 500, { rz: 0.3 })
      ];
    },
    /* 8. fortress: a ring of sixteen metal walls with six watchtowers and a gatehouse at the centre */
    function () {
      var out = ring(16, 1800, function (x, z, k, a) { return P('wl_metal_wall', 'steel', x, 0, z, 450, { sx: 1.5, yaw: -a - PI / 2 }); });
      ring(6, 1800, function (x, z) { out.push(P('wl_chimney_large', 'dark', x, 0, z, 900, { sx: 1.4 })); });
      out.push(P('wl_building_k', 'rust', 0, 0, 0, 700, { sx: 2.0 }));
      return out;
    },
    /* 9. sandstone mesa: stacked rock tiers, a flat cap with a dead tree, boulders ringing the base */
    function () {
      var out = [
        P('wl_rock_sand_c', 'sand', 0, 0, 0, 700, { sx: 3.0 }),
        P('wl_rock_sand_c', 'sand', 0, 600, 0, 500, { sx: 2.2 }),
        P('wl_rock_flat', 'canvas', 0, 1100, 0, 150, { sx: 2.2 }),
        P('wl_birch_dead', 'dark', 200, 1250, -100, 700)
      ];
      ring(8, 2400, function (x, z, k, a) { out.push(P('wl_rock_b', 'sand', x, 0, z, 350, { sx: 1.5, yaw: -a })); });
      return out;
    },
    /* 10. container tower: four stacks of five containers and a bridge container across the top */
    function () {
      var out = [], stacks = [[-900, -500], [900, -500], [-900, 500], [900, 500]], si, lv;
      for (si = 0; si < stacks.length; si++) {
        for (lv = 0; lv < 5; lv++) {
          if (lv % 2) out.push(P('wl_container_b', 'rust', stacks[si][0], lv * 330, stacks[si][1], 330));
          else out.push(P('wl_container_a', 'steel', stacks[si][0], lv * 330, stacks[si][1], 330));
        }
      }
      out.push(P('wl_container_b', 'dark', 0, 1650, 0, 330, { sx: 3, sz: 1 }));
      return out;
    }
  ];

  function build(ctx) {
    if (!window.NatureKit || !window.NaturePacks || !window.NaturePacks[PACK] || !ctx.path || ctx.path.length < 8) return null;
    var T = ctx.THREE || window.THREE, PATH = ctx.path, PL = PATH.length, COUNT = LANDMARKS.length;
    var rnd = prng(8181), ims = [], mats = [], lands = [], fr = 0;
    var eu = new T.Euler(), qu = new T.Quaternion(), sc = new T.Vector3(), ps = new T.Vector3(), mtx = new T.Matrix4();

    /* nearest course point to (x,z): gives the clearance and the local course height */
    function nearest(x, z) {
      var best = 1e18, bi = 0, q;
      for (q = 0; q < PL; q++) { var dx = x - PATH[q].p[0], dz = z - PATH[q].p[2], d = dx * dx + dz * dz; if (d < best) { best = d; bi = q; } }
      return { d: Math.sqrt(best), i: bi };
    }

    for (var k = 0; k < COUNT; k++) {
      var pieces = LANDMARKS[k](rnd), rawR = 0, rawTop = 1, pi, spot = null, S;
      /* footprint and height of the unscaled landmark, using each model's real proportions */
      for (pi = 0; pi < pieces.length; pi++) {
        var pc = pieces[pi], gg = window.NatureKit.geometry(PACK, pc.id, PAL[pc.pal], pc.pal || undefined);
        if (!gg) continue;
        var asp = gg.userData.w / gg.userData.h, half = pc.H * asp * Math.max(pc.sx, pc.sz) * 0.5 + pc.H * Math.abs(Math.sin(pc.rz)) * 0.5;
        var rr = Math.sqrt(pc.x * pc.x + pc.z * pc.z) + half, top = pc.y + pc.H;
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
        var px = p.x * S, pz = p.z * S, lx = px * cY + pz * sY, lz = -px * sY + pz * cY, s = p.H * S / g.userData.h;
        ps.set(spot.x + lx, spot.y + p.y * S, spot.z + lz);
        sc.set(s * p.sx, s, s * p.sz);
        eu.set(p.rx, yawL + p.yaw, p.rz, 'YXZ'); qu.setFromEuler(eu);
        mtx.compose(ps, qu, sc);
        var key = p.id + '|' + p.pal;
        if (!buckets[key]) { buckets[key] = { g: g, pal: p.pal, mats: [] }; order.push(key); }
        buckets[key].mats.push(mtx.clone());
      }

      var lm = { x: spot.x, y: spot.y, z: spot.z, R: R, ims: [] };
      for (var b = 0; b < order.length; b++) {
        var bk = buckets[order[b]], glow = !!GLOW[bk.pal], m, n;
        if (glow) m = new T.MeshBasicMaterial({ vertexColors: true, color: 0xffffff });
        else m = new T.MeshLambertMaterial({ vertexColors: true, color: DUST });
        var im = new T.InstancedMesh(bk.g, m, bk.mats.length);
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
