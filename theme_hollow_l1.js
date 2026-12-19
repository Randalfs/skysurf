/* HAUNTED HOLLOW - detail layer 1: ten hero landmarks seen from far away.
   Wraps the base 'hollow' theme (theme_hollow.js) and adds set pieces built by stacking CC0 models from
   nature/pack_hollow.js (Kenney Graveyard Kit + Asset Quest mushrooms), drawn through NatureKit.geometry.
   Each landmark sits 4000-12000 units sideways from the course and clears every track point by 2500 units
   plus its own footprint (checked against all ctx.path points). One InstancedMesh per (model, landmark), so the
   whole layer is about 38 draw calls. No shadows, no per-frame allocations, geometry is shared (not owned). */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'hollow') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('hollow l1', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var PI = Math.PI, PACK = 'hollow', TRACK_CLEAR = 2500, MARGIN = 100, LAT0 = 4000, LAT1 = 12000, LAT_STEP = 800, CULL = 26000;
  var PAL = {
    hl_stone: { colormap: '#b4b1cf' }, hl_stone2: { colormap: '#8c89a8' }, hl_iron: { colormap: '#2f3140' }, hl_wood: { colormap: '#6b5a4e' },
    hl_lant: { colormap: '#ffe39a' }, hl_fire: { colormap: '#ffb347' }, hl_pump: { colormap: '#ff9a3c' },
    hl_fun: { Mushooms_MAT: '#c98cff' }, hl_fun2: { Mushooms_MAT: '#7fe9d0' }, hl_fun3: { Mushooms_MAT: '#ffd1f0' }
  };
  /* palettes that should read as light sources: unlit (Basic) so windows and braziers glow through the fog */
  var GLOW = { hl_lant: 1, hl_fire: 1, hl_pump: 1 };

  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  /* P(model id, palette key, x, y, z, width, height, yaw, tilt-z, depth): positions are in landmark space, y up,
     y is the base of the model; width/height/depth are world units (the model is scaled to them) */
  function P(id, pal, x, y, z, W, H, yaw, rz, D) { return { id: id, pal: pal, x: x, y: y || 0, z: z || 0, W: W, H: H, yaw: yaw || 0, rz: rz || 0, D: D || W, rx: 0 }; }
  function ring(r, n, rad, fn) { var out = [], k; for (k = 0; k < n; k++) { var a = (k + r() * 0.3) / n * 2 * PI, d = rad * (0.75 + r() * 0.25); out.push(fn(Math.cos(a) * d, Math.sin(a) * d, k, a)); } return out; }
  function scatterIn(r, n, rad, fn) { var out = [], k; for (k = 0; k < n; k++) { var a = r() * 2 * PI, d = Math.sqrt(r()) * rad; out.push(fn(Math.cos(a) * d, Math.sin(a) * d, k)); } return out; }

  /* ten landmark recipes; each returns pieces in landmark space (centre of footprint at 0,0) */
  var LANDMARKS = [
    /* 1. gothic cathedral: nave, twin spired towers, crosses, buttress columns */
    function (r) {
      var out = [
        P('g_crypt-large', 'hl_stone', 0, 0, 0, 1800, 1500),
        P('g_crypt-small', 'hl_stone', -1000, 0, 0, 700, 3000),
        P('g_crypt-small', 'hl_stone', 1000, 0, 0, 700, 3000),
        P('g_pillar-obelisk', 'hl_stone2', -1000, 3000, 0, 320, 1200),
        P('g_pillar-obelisk', 'hl_stone2', 1000, 3000, 0, 320, 1200),
        P('g_cross', 'hl_stone2', -1000, 4200, 0, 260, 480),
        P('g_cross', 'hl_stone2', 1000, 4200, 0, 260, 480)
      ];
      [-300, 300].forEach(function (x) { [-900, 900].forEach(function (z) { out.push(P('g_column-large', 'hl_stone2', x, 0, z, 260, 1300)); }); });
      return out;
    },
    /* 2. skyscraper cluster: seven crypt towers, braziers on the roofs, lanterns as lit windows */
    function (r) {
      var out = [], k, j;
      for (k = 0; k < 7; k++) {
        var a = r() * 2 * PI, d = 300 + r() * 900, x = Math.cos(a) * d, z = Math.sin(a) * d, W = 450 + r() * 350, H = 1200 + r() * 1800;
        out.push(P('g_crypt-small', 'hl_stone', x, 0, z, W, H));
        out.push(P('g_fire-basket', 'hl_fire', x, H, z, W * 0.8, 160));
        for (j = 0; j < 9; j++) {
          var wy = 200 + r() * (H - 300), wx = x + (r() - 0.5) * W * 0.7, side = j % 2 ? 1 : -1;
          out.push(P('g_lantern-glass', 'hl_lant', wx, wy, z + side * (W * 0.5 + 25), 60, 90, 0, 0, 40));
        }
      }
      return out;
    },
    /* 3. grandstand: six stepped tiers facing the course, iron rails, a crowd of carved pumpkins */
    function (r) {
      var out = [], t, k;
      for (t = 0; t < 6; t++) {
        var z = -600 - t * 420, y = t * 320;
        out.push(P('g_crypt-a', 'hl_stone2', 0, y, z, 2600, 320, 0, 0, 400));
        out.push(P('g_iron-fence', 'hl_iron', 0, y + 320, z + 200, 2500, 260, 0, 0, 60));
        for (k = 0; k < 26; k++) out.push(P('g_pumpkin', 'hl_pump', -1200 + k * 100 + r() * 40, y + 320, z + 60 + r() * 120, 120, 120));
      }
      return out;
    },
    /* 4. crashed structures: fallen column, toppled crypt, leaning tower, felled pine, rubble field */
    function (r) {
      var out = [
        P('g_column-large', 'hl_stone2', 300, 180, 0, 360, 2200, 0.3, PI / 2),
        P('g_crypt-large', 'hl_stone', -700, 0, 500, 1800, 1200, 0.6, 0.35),
        P('g_crypt-small', 'hl_stone', 600, 0, -400, 800, 1600, 1.2, 0.2),
        P('g_pine-fall-crooked', 'hl_wood', -1500, 300, -600, 1300, 2200, 0.4, PI / 2)
      ];
      scatterIn(r, 25, 1500, function (x, z) { out.push(P('g_gravestone-broken', 'hl_stone', x, 0, z, 500, 350, r() * 6.28)); });
      return out;
    },
    /* 5. colossal cross on a crypt plinth, four obelisks at the corners, braziers at the base */
    function (r) {
      var out = [
        P('g_crypt-large', 'hl_stone', 0, 0, 0, 3200, 900, 0, 0, 2400),
        P('g_cross', 'hl_stone2', 0, 900, 0, 2700, 4200, 0, 0, 900)
      ];
      [-1500, 1500].forEach(function (x) { [-1500, 1500].forEach(function (z) { out.push(P('g_pillar-obelisk', 'hl_stone2', x, 0, z, 300, 1500)); }); });
      [-1400, 1400].forEach(function (x) { [-400, 400].forEach(function (z) { out.push(P('g_fire-basket', 'hl_fire', x, 900, z, 500, 220)); }); });
      return out;
    },
    /* 6. megacap mushroom grove: violet, teal and pink giants standing in the mist */
    function (r) {
      var out = [];
      scatterIn(r, 5, 1500, function (x, z) { out.push(P('m_Fly_Agaric_Group_1', 'hl_fun', x, 0, z, 1800, 1800)); });
      scatterIn(r, 4, 1500, function (x, z) { out.push(P('m_Bay_Bolete_Group_1', 'hl_fun2', x, 0, z, 1600, 1500)); });
      scatterIn(r, 3, 1400, function (x, z) { out.push(P('m_Amethyst_Deceiver_Group_1', 'hl_fun3', x, 0, z, 1300, 2400)); });
      return out;
    },
    /* 7. iron gate: two crypt pillars, a long iron lintel and braziers on the pillar tops */
    function (r) {
      return [
        P('g_crypt-small', 'hl_stone', -1000, 0, 0, 600, 1800),
        P('g_crypt-small', 'hl_stone', 1000, 0, 0, 600, 1800),
        P('g_iron-fence', 'hl_iron', 0, 1500, 0, 2000, 500, 0, 0, 200),
        P('g_fire-basket', 'hl_fire', -1000, 1800, 0, 500, 220),
        P('g_fire-basket', 'hl_fire', 1000, 1800, 0, 500, 220)
      ];
    },
    /* 8. ruined keep: broken crypt blocks of random height, standing columns, rubble at the base */
    function (r) {
      var out = [], k;
      for (k = 0; k < 7; k++) {
        var x = (k - 3) * 700 + (r() - 0.5) * 200, z = (r() - 0.5) * 300, H = 500 + r() * 1600, W = 600 + r() * 300;
        out.push(P(r() < 0.5 ? 'g_crypt-large' : 'g_crypt-small', 'hl_stone2', x, 0, z, W, H));
      }
      scatterIn(r, 8, 1200, function (x, z) { out.push(P('g_column-large', 'hl_stone', x, 0, z, 260, 900 + r() * 1100)); });
      scatterIn(r, 14, 1400, function (x, z) { out.push(P('g_gravestone-broken', 'hl_stone2', x, 0, z, 500, 350, r() * 6.28)); });
      return out;
    },
    /* 9. ent circle: nine giant pines in a ring, an obelisk in the middle, a lantern ring at its foot */
    function (r) {
      var out = ring(r, 9, 1800, function (x, z, k) {
        return k % 2 ? P('g_pine-crooked', 'hl_wood', x, 0, z, 1500, 3000) : P('g_pine', 'hl_wood', x, 0, z, 1700, 3400);
      });
      out.push(P('g_pillar-obelisk', 'hl_stone2', 0, 0, 0, 380, 2600));
      ring(r, 24, 900, function (x, z) { out.push(P('g_lantern-glass', 'hl_lant', x, 150, z, 110, 180, 0, 0, 110)); return null; });
      return out;
    },
    /* 10. beacon spire: a tall standing column on a crypt plinth, a brazier crown and a lantern ring */
    function (r) {
      var out = [
        P('g_crypt-large', 'hl_stone', 0, 0, 0, 1400, 500),
        P('g_column-large', 'hl_stone2', 0, 0, 0, 520, 4200),
        P('g_fire-basket', 'hl_fire', 0, 4200, 0, 1000, 350)
      ];
      ring(r, 12, 800, function (x, z) { out.push(P('g_lantern-glass', 'hl_lant', x, 500, z, 110, 180, 0, 0, 110)); return null; });
      return out;
    }
  ];

  function build(ctx) {
    if (!window.NatureKit || !window.NaturePacks || !window.NaturePacks.hollow || !ctx.path || ctx.path.length < 8) return null;
    var T = ctx.THREE || window.THREE, PATH = ctx.path, PL = PATH.length, COUNT = LANDMARKS.length;
    var rnd = prng(4242), ims = [], mats = [], lands = [], fr = 0;
    var eu = new T.Euler(), qu = new T.Quaternion(), sc = new T.Vector3(), ps = new T.Vector3(), mtx = new T.Matrix4();

    /* nearest course point to (x,z): gives both the clearance and the local course height */
    function nearest(x, z) {
      var best = 1e18, bi = 0, q;
      for (q = 0; q < PL; q++) { var dx = x - PATH[q].p[0], dz = z - PATH[q].p[2], d = dx * dx + dz * dz; if (d < best) { best = d; bi = q; } }
      return { d: Math.sqrt(best), i: bi };
    }

    for (var k = 0; k < COUNT; k++) {
      var pieces = LANDMARKS[k](rnd), R = 0, pi, spot = null;
      for (pi = 0; pi < pieces.length; pi++) {
        var pc = pieces[pi], rr = Math.sqrt(pc.x * pc.x + pc.z * pc.z) + (pc.rz ? Math.max(pc.H, pc.W, pc.D) : Math.max(pc.W, pc.D) * 0.5);
        if (rr > R) R = rr;
      }
      /* place on the course at an even spacing along its length; try both sides and push outward until the track is clear */
      var idx0 = Math.floor((k + 0.5) / COUNT * PL), pt0 = PATH[idx0], rx = pt0.r[0], rz = pt0.r[2], rl = Math.sqrt(rx * rx + rz * rz) || 1;
      rx /= rl; rz /= rl;
      var sides = (k % 2) ? [1, -1] : [-1, 1], si, lat;
      for (si = 0; si < 2 && !spot; si++) {
        for (lat = LAT0; lat <= LAT1 && !spot; lat += LAT_STEP) {
          var cx = pt0.p[0] + rx * sides[si] * lat, cz = pt0.p[2] + rz * sides[si] * lat, nr = nearest(cx, cz);
          if (nr.d >= TRACK_CLEAR + R + MARGIN) spot = { x: cx, z: cz, y: PATH[nr.i].p[1] - 1100 };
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
        else m = new T.MeshLambertMaterial({ vertexColors: true, color: 0xc4c8da });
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
