/* SKYHOLD KINGDOM - detail layer 1: eight hero landmarks seen from far away.
   Wraps the base 'skyhold' theme (theme_skyhold.js) and adds set pieces built by stacking CC0 models from
   nature/pack_skyhold.js (Kenney Castle Kit, Fantasy Town Kit, Retro Fantasy Kit, Quaternius Nature), drawn
   through NatureKit.geometry. Each landmark sits 4000-12000 units sideways from the course, and its footprint
   clears every track point by 2500 units (checked against all ctx.path points, horizontal distance).
   One InstancedMesh per (model, palette, landmark), about 40 draw calls in total. No shadows, no per-frame
   allocations, no textures. Geometry is shared through NatureKit's cache (not owned here). */
(function () {
  var list = window.ThemePack || []; var base = null; for (var i = 0; i < list.length; i++) if (list[i].id === 'skyhold') base = list[i];
  if (!base) return; var orig = base.apply;
  base.apply = function (ctx) { var d1 = orig.call(this, ctx); var d2 = null; try { d2 = build(ctx); } catch (e) { console.error('skyhold l1', e); }
    return function () { try { if (typeof d1 === 'function') d1(); } catch (e) {} try { if (typeof d2 === 'function') d2(); } catch (e) {} }; };

  var PI = Math.PI, PACK = 'skyhold', TRACK_CLEAR = 2500, MARGIN = 150, LAT0 = 4000, LAT1 = 12000, LAT_STEP = 400, CULL = 20000;
  var MATS = ['colormap', 'bricks', 'stonesPainted', 'stones', 'tree', 'Wood', 'Green', 'White', 'Black', 'DarkGreen', 'Cyan', 'Yellow', 'Rock'];
  /* every pack material gets one colour; 'over' overrides a few named materials (windows, roofs, moss) */
  function allMats(hex, over) { var o = {}, k; for (k = 0; k < MATS.length; k++) o[MATS[k]] = hex; if (over) for (k in over) o[k] = over[k]; return o; }
  var PAL = {
    hw_stone: allMats('#e3cfa4', { Black: '#4a4d5c', Cyan: '#9fd8f0', Rock: '#a89a80', Wood: '#7a5a3a' }),
    hw_roof: allMats('#b5503a', { White: '#f4ecd8', Yellow: '#e7b13c', Wood: '#7a4a2c' }),
    hw_flag: allMats('#d8413a', { White: '#f4ecd8', Yellow: '#f2c14e', Wood: '#6b4a2b' }),
    hw_red: allMats('#c93a3a', { White: '#f4ecd8', Yellow: '#f2c14e' }),
    hw_grn: allMats('#3f8a4a', { White: '#f4ecd8', Yellow: '#f2c14e' }),
    hw_green: allMats('#4f9a4c', { Wood: '#6b4a2b', Rock: '#5f6b4f' }),
    hw_rock: allMats('#9a9284', { Green: '#5f7a4a', DarkGreen: '#4a6238' }),
    hw_stall: allMats('#d9b26a', { Green: '#2f7a4a', White: '#f4ecd8' }),
    hw_mill: allMats('#e8dcc0', { Wood: '#7a4f2c', White: '#f4ecd8' }),
    hw_lamp: allMats('#ffd77a', { Black: '#ffb347', Wood: '#ffcf70' })
  };
  /* palettes that read as light sources: unlit (Basic) so the lamps glow through the haze */
  var GLOW = { hw_lamp: 1 };

  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  /* P(model id, palette key, x, y, z, width, height, yaw, rz, depth): positions are in landmark space, y up,
     y is the base of the model; width/height/depth are world units (the model is scaled to them) */
  function P(id, pal, x, y, z, W, H, yaw, rz, D) { return { id: id, pal: pal, x: x, y: y || 0, z: z || 0, W: W, H: H, yaw: yaw || 0, rz: rz || 0, D: D || W, rx: 0 }; }
  function scatterIn(r, n, rad, fn) { var out = [], k; for (k = 0; k < n; k++) { var a = r() * 2 * PI, d = Math.sqrt(r()) * rad; out.push(fn(Math.cos(a) * d, Math.sin(a) * d, k)); } return out; }

  /* eight landmark recipes; each returns pieces in landmark space (footprint centred on 0,0) */
  var LANDMARKS = [
    /* 1. grand keep: stacked windowed blocks, four corner turrets, a slant spire and a tall banner, lit windows */
    function (r) {
      var out = [
        P('tower-square-base', 'hw_stone', 0, 0, 0, 1500, 1300),
        P('tower-square-mid-windows', 'hw_stone', 0, 1300, 0, 1400, 1300),
        P('tower-square-mid-windows', 'hw_stone', 0, 2600, 0, 1400, 1300),
        P('tower-square-top-roof-high', 'hw_roof', 0, 3900, 0, 1400, 700),
        P('tower-slant-roof', 'hw_roof', 0, 4600, 0, 1000, 1200),
        P('flag-banner-long', 'hw_flag', 0, 5800, 0, 320, 1100)
      ];
      [-1, 1].forEach(function (sx) { [-1, 1].forEach(function (sz) {
        out.push(P('tower-square-mid-windows', 'hw_stone', sx * 800, 0, sz * 800, 380, 3900));
        out.push(P('tower-hexagon-roof', 'hw_roof', sx * 800, 3900, sz * 800, 440, 700));
      }); });
      [-400, -200, 0, 200, 400].forEach(function (x) {
        out.push(P('lantern', 'hw_lamp', x, 1700, 705, 70, 130, 0, 0, 50));
        out.push(P('lantern', 'hw_lamp', x, 3100, 705, 70, 130, 0, 0, 50));
      });
      return out;
    },
    /* 2. spire city: seven tall towers with hexagon caps and a ring of lit windows on each */
    function (r) {
      var out = [], k, j;
      for (k = 0; k < 7; k++) {
        var a = k / 7 * 2 * PI + r() * 0.4, d = 300 + r() * 500, x = Math.cos(a) * d, z = Math.sin(a) * d;
        var W = 420 + r() * 260, H = 2200 + r() * 2600;
        out.push(P('tower-square-mid-windows', 'hw_stone', x, 0, z, W, H));
        out.push(P('tower-hexagon-roof', 'hw_roof', x, H, z, W * 1.05, H * 0.12));
        for (j = 0; j < 6; j++) {
          var ang = j * (2 * PI / 6) + a, wy = 300 + r() * (H - 500);
          out.push(P('lantern', 'hw_lamp', x + Math.cos(ang) * (W * 0.5 + 20), wy, z + Math.sin(ang) * (W * 0.5 + 20), 70, 110, 0, 0, 50));
        }
      }
      return out;
    },
    /* 3. grandstand: six stepped tiers of stone with rows of banners as a crowd, stalls at both ends */
    function (r) {
      var out = [], t, k;
      for (t = 0; t < 6; t++) {
        var z = -700 - t * 420, y = t * 320;
        out.push(P('tower-base', 'hw_stone', 0, y, z, 2600, 320, 0, 0, 400));
        for (k = 0; k < 14; k++) {
          var red = (k % 2) === 1;
          out.push(P(red ? 'banner-red' : 'banner-green', red ? 'hw_red' : 'hw_grn', -1200 + k * 185 + r() * 30, y + 320, z + 120, 90, 360, 0, 0, 40));
        }
      }
      out.push(P('stall-green', 'hw_stall', -1700, 0, 0, 500, 550, 0, 0, 500));
      out.push(P('stall-green', 'hw_stall', 1700, 0, 0, 500, 550, PI, 0, 500));
      return out;
    },
    /* 4. crashed structures: a toppled spire, a leaning tower, a broken keep, a fallen banner and rubble */
    function (r) {
      var out = [
        P('tower-slant-roof', 'hw_roof', 300, 450, 0, 900, 2000, 0.3, PI / 2, 900),
        P('tower-square-mid-windows', 'hw_stone', -900, 0, 400, 900, 2400, 0.6, 0.35, 900),
        P('tower-square-base', 'hw_stone', 700, 0, -500, 1200, 900, 1.2, 0, 1200),
        P('tower-square-mid-windows', 'hw_stone', 700, 900, -500, 1000, 700, 1.2, 0, 1000),
        P('flag-banner-long', 'hw_flag', -1700, 0, -1000, 320, 1300, 0.2, PI / 2, 320)
      ];
      scatterIn(r, 26, 1700, function (x, z) { out.push(P('battlement', 'hw_stone', x, 0, z, 320 + r() * 200, 160 + r() * 120, r() * 6.28)); });
      scatterIn(r, 10, 1200, function (x, z) { out.push(P('tower-base', 'hw_rock', x, 0, z, 500, 260, r() * 6.28)); });
      return out;
    },
    /* 5. colossal windmill on a stone plinth, flanked by two giant trees */
    function (r) {
      return [
        P('tower-base', 'hw_stone', 0, 0, 0, 2100, 450, 0, 0, 2100),
        P('windmill', 'hw_mill', 0, 450, 0, 4200, 4200, 0, 0, 4200),
        P('tree-high-round', 'hw_green', -2200, 0, 0, 1400, 3600, 0.4, 0, 1400),
        P('tree-high', 'hw_green', 2200, 0, 0, 1400, 3800, 1.1, 0, 1400)
      ];
    },
    /* 6. ent circle: eight giant trees in a ring, a great tree at the centre, sixteen lamps standing at its foot */
    function (r) {
      var out = [], k, a;
      for (k = 0; k < 8; k++) {
        a = k / 8 * 2 * PI;
        out.push(P(k % 2 ? 'tree-high' : 'tree-high-round', 'hw_green', Math.cos(a) * 1900, 0, Math.sin(a) * 1900, 1400, 3600 + r() * 800, r() * 6.28, 0, 1400));
      }
      out.push(P('tree-large', 'hw_green', 0, 0, 0, 1500, 2600));
      for (k = 0; k < 16; k++) { a = k / 16 * 2 * PI; out.push(P('lantern', 'hw_lamp', Math.cos(a) * 900, 0, Math.sin(a) * 900, 110, 260, 0, 0, 110)); }
      return out;
    },
    /* 7. cathedral: a long stone nave, a tall central spire, twin windowed towers with lit windows */
    function (r) {
      var out = [
        P('tower-base', 'hw_stone', 0, 0, 0, 2400, 900, 0, 0, 1200),
        P('tower-slant-roof', 'hw_roof', 0, 900, 0, 900, 3000, 0, 0, 900),
        P('flag-banner-long', 'hw_flag', 0, 3900, 0, 300, 900)
      ];
      [-900, 900].forEach(function (tx) {
        out.push(P('tower-square-mid-windows', 'hw_stone', tx, 0, -300, 520, 3000, 0, 0, 520));
        out.push(P('tower-hexagon-roof', 'hw_roof', tx, 3000, -300, 600, 900, 0, 0, 600));
        [800, 1500, 2200, 2800].forEach(function (y) { out.push(P('lantern', 'hw_lamp', tx, y, -20, 70, 130, 0, 0, 50)); });
      });
      return out;
    },
    /* 8. sky fortress: two giant rocks with a castle keep, flag tower and two turrets on the summit */
    function (r) {
      return [
        P('Rock_1', 'hw_rock', -900, 0, 0, 3600, 1400, 0.3, 0, 3000),
        P('Rock_4', 'hw_rock', 900, 0, 200, 4200, 1100, 1.1, 0, 3000),
        P('tower-square-base', 'hw_stone', 0, 1200, 0, 1200, 1100),
        P('tower-square-mid-windows', 'hw_stone', 0, 2300, 0, 1200, 1100),
        P('tower-square-top-roof-high', 'hw_roof', 0, 3400, 0, 1200, 600),
        P('tower-slant-roof', 'hw_roof', 0, 4000, 0, 800, 1000),
        P('flag-banner-long', 'hw_flag', 0, 5000, 0, 260, 1000),
        P('tower-square-mid-windows', 'hw_stone', -1000, 1100, 0, 420, 1300),
        P('tower-square-mid-windows', 'hw_stone', 1000, 1100, 0, 420, 1300),
        P('lantern', 'hw_lamp', -1000, 2500, 0, 70, 130, 0, 0, 50),
        P('lantern', 'hw_lamp', 1000, 2500, 0, 70, 130, 0, 0, 50)
      ];
    }
  ];

  function build(ctx) {
    if (!window.NatureKit || !window.NaturePacks || !window.NaturePacks[PACK] || !ctx.path || ctx.path.length < 8) return null;
    var T = ctx.THREE || window.THREE, PATH = ctx.path, PL = PATH.length, COUNT = LANDMARKS.length;
    var rnd = prng(7373), ims = [], mats = [], lands = [], fr = 0;
    var eu = new T.Euler(), qu = new T.Quaternion(), sc = new T.Vector3(), ps = new T.Vector3(), mtx = new T.Matrix4();

    /* nearest course point to (x,z) in the ground plane: gives both the clearance and the local course height */
    function nearest(x, z) {
      var best = 1e18, bi = 0, q;
      for (q = 0; q < PL; q++) { var dx = x - PATH[q].p[0], dz = z - PATH[q].p[2], d = dx * dx + dz * dz; if (d < best) { best = d; bi = q; } }
      return { d: Math.sqrt(best), i: bi };
    }

    for (var k = 0; k < COUNT; k++) {
      var pieces = LANDMARKS[k](rnd), R = 0, pi, spot = null;
      for (pi = 0; pi < pieces.length; pi++) {
        var pc = pieces[pi], rr = Math.sqrt(pc.x * pc.x + pc.z * pc.z) + Math.max(pc.W, pc.D) * 0.5;
        if (rr > R) R = rr;
      }
      /* place on the course at even spacing along its length; try both sides and push outward until the track is clear */
      var idx0 = Math.floor((k + 0.5) / COUNT * PL), pt0 = PATH[idx0], rx = pt0.r[0], rz = pt0.r[2], rl = Math.sqrt(rx * rx + rz * rz) || 1;
      rx /= rl; rz /= rl;
      var sides = (k % 2) ? [1, -1] : [-1, 1], si, lat;
      for (si = 0; si < 2 && !spot; si++) {
        for (lat = LAT0; lat <= LAT1 && !spot; lat += LAT_STEP) {
          var cx = pt0.p[0] + rx * sides[si] * lat, cz = pt0.p[2] + rz * sides[si] * lat, nr = nearest(cx, cz);
          if (nr.d >= TRACK_CLEAR + R + MARGIN) {
            /* the ground ribbon sits 1600-2200 below the course out here; the base is buried just under it */
            var f = Math.min(1, lat / 16000);
            spot = { x: cx, z: cz, y: PATH[nr.i].p[1] - 1600 - 600 * f - 400 };
          }
        }
      }
      if (!spot) continue;

      var yawL = rnd() * 2 * PI, cY = Math.cos(yawL), sY = Math.sin(yawL), buckets = {}, order = [];
      for (pi = 0; pi < pieces.length; pi++) {
        var p = pieces[pi], g = window.NatureKit.geometry(PACK, p.id, PAL[p.pal], p.pal);
        if (!g) continue;
        var lx = p.x * cY + p.z * sY, lz = -p.x * sY + p.z * cY;
        ps.set(spot.x + lx, spot.y + p.y, spot.z + lz);
        sc.set(p.W / g.userData.w, p.H / g.userData.h, p.D / g.userData.w);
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
