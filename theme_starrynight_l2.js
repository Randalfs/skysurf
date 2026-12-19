/* INSIDE A VAN GOGH - detail layer 2: mid-distance set dressing and environmental storytelling.
   Wraps the base theme (theme_starrynight.js) and adds dense vignettes 2650-6600 units to the side of the course:
   a farmstead with a fenced yard and cottages, a cypress crossroads shrine, a sunflower lane, an orchard grid,
   a harvested wheat field with stumps, hedge rows, a cypress avenue, a ruined hut with a fallen roof reclaimed
   by flowers, a rock field, and a pair of tall trees. Ground cover is laid around each vignette.
   Models come from nature/pack_starrynight.js (already loaded by the base theme, CC0 Quaternius Nature and
   Kenney Fantasy Town parts). Drawn with NatureKit.geometry through InstancedMesh buckets, one draw call per
   model per track third (falls back to one per model if the count gets high). Standard PBR material with
   vertex colours, no shadows, nothing per-frame allocated, everything disposed when the theme changes. */
(function () {
  'use strict';
  var PACK = 'starrynight', PI = Math.PI, TAU = PI * 2, HW = 16000;
  var CLEAR2 = 2650 * 2650;   /* no set dressing closer than this (horizontal) to any track point */
  var FAR = 18000;            /* chunk hidden beyond this distance from the camera */
  var CAP = 56;               /* keep the layer under ~60 extra draw calls */
  var VIGNETTES = 26;

  /* tints multiply the pack vertex colours; kept warm and saturated so the painted look reads at speed */
  var TINT = {
    sun: 0xffc81f, wheat: 0xe8b84a, corn: 0xf2c640, grass: 0xa8c85a, cypress: 0x2f6b3c, olive: 0x8fb04a,
    bush: 0x6a9a44, rock: 0xb9a27a, stump: 0x7a5a3a, cottage: 0xf7ecc4, fence: 0xc9a46a, hedge: 0x7fa640,
    wall: 0xe9dcc0, roof: 0x3d5a9a, tree: 0x7fae52, ruin: 0xb8a078
  };

  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  function build(ctx) {
    var T = ctx.THREE || window.THREE, NK = window.NatureKit;
    if (!T || !NK || !window.NaturePacks || !NaturePacks[PACK]) return null;
    var AR = ctx.path, PL = AR ? AR.length : 0;
    if (PL < 8) return null;

    var rnd = prng(9177), recs = [], groups = [], mats = [], meshes = [], k, q, i;

    /* coarse list of track points for the clearance test (every 2nd point is plenty at this scale) */
    var SX = [], SZ = [];
    for (k = 0; k < PL; k += 2) { SX.push(AR[k].p[0]); SZ.push(AR[k].p[2]); }
    function clear(x, z) {
      for (var n = 0; n < SX.length; n++) { var dx = x - SX[n], dz = z - SZ[n]; if (dx * dx + dz * dz < CLEAR2) return false; }
      return true;
    }

    /* same floor the base theme draws (valley ribbon), evaluated at the anchor's path row */
    function floorY(x, z, idx, pt) {
      var lat = (x - pt.p[0]) * pt.r[0] + (z - pt.p[2]) * pt.r[2], fs = lat / HW;
      return pt.p[1] - 1600 - Math.min(600, Math.abs(fs) * 600) + (Math.sin(idx * 0.37 + fs * 5) + Math.sin(idx * 0.11 - fs * 9)) * 180;
    }

    var dm = new T.Object3D();
    function place(id, idx, x, y, z, h, yaw, tilt, tint, sink) {
      var g = NK.geometry(PACK, id);
      if (!g || !clear(x, z)) return;
      var sc = h / Math.max(0.01, g.userData.h), j = 0.9 + rnd() * 0.12, c = new T.Color(tint);
      dm.position.set(x, y - (sink || 0) * h, z);
      dm.rotation.set((tilt || 0) * (rnd() - 0.5), yaw, (tilt || 0) * (rnd() - 0.5));
      dm.scale.setScalar(sc); dm.updateMatrix();
      recs.push({ id: id, idx: idx, m: dm.matrix.clone(), r: c.r * j, g: c.g * j, b: c.b * j });
    }

    /* one vignette: an anchor on the course, a lateral offset 3000-6300 units out, a random yaw, then local placements */
    function vignette(fn) {
      var idx = Math.floor(rnd() * PL), pt = AR[idx], side = rnd() < 0.5 ? -1 : 1, lat0 = 3100 + rnd() * 3200;
      var cx = pt.p[0] + pt.r[0] * lat0 * side, cz = pt.p[2] + pt.r[2] * lat0 * side, rot = rnd() * TAU, cs = Math.cos(rot), sn = Math.sin(rot);
      var V = {
        /* local (u, v) in units, rotated by the vignette's yaw; y follows the valley floor */
        P: function (id, u, v, h, yaw, tint, o) {
          var x = cx + u * cs - v * sn, z = cz + u * sn + v * cs, y = floorY(x, z, idx, pt);
          place(id, idx, x, y, z, h, (yaw || 0) - rot, o && o.tilt, tint, o && o.sink);
        },
        S: function (ids, u0, v0, rad, n, h0, h1, tint, o) {
          for (var s = 0; s < n; s++) {
            var a = rnd() * TAU, d = Math.sqrt(rnd()) * rad;
            V.P(ids[(rnd() * ids.length) | 0], u0 + Math.cos(a) * d, v0 + Math.sin(a) * d, h0 + rnd() * (h1 - h0), rnd() * TAU, tint, o);
          }
        },
        L: function (id, u0, v0, u1, v1, n, jit, h0, h1, tint, o) {
          for (var s = 0; s < n; s++) {
            var t = n > 1 ? s / (n - 1) : 0, jx = (rnd() - 0.5) * jit, jz = (rnd() - 0.5) * jit;
            V.P(id, u0 + (u1 - u0) * t + jx, v0 + (v1 - v0) * t + jz, h0 + rnd() * (h1 - h0), Math.atan2(-(v1 - v0), u1 - u0), tint, o);
          }
        },
        R: function (id, u0, v0, rad, n, h0, h1, tint, o) {
          for (var s = 0; s < n; s++) {
            var a = s / n * TAU;   /* yaw turns the piece to follow the ring */
            V.P(id, u0 + Math.cos(a) * rad, v0 + Math.sin(a) * rad, h0 + rnd() * (h1 - h0), Math.atan2(-Math.cos(a), -Math.sin(a)), tint, o);
          }
        }
      };
      fn(V, rnd);
    }

    /* the vignettes: each one tells a small story. Heights are world units (model scaled uniformly) */
    var STORIES = [
      /* 1. farmstead: two cottages, a fenced yard with a gap for the gate, corn and a stack of wheat sheaves */
      function (V, r) {
        V.P('cottage-b', 0, 0, 400, 0.2, TINT.cottage);
        V.P('cottage-a', 250, -150, 340, -0.7, TINT.cottage);
        for (var i = 0; i < 10; i++) { if (i === 3) continue; var a = i / 10 * TAU; V.P('fence', Math.cos(a) * 340, Math.sin(a) * 340, 85, Math.atan2(-Math.cos(a), -Math.sin(a)), TINT.fence); }
        V.S(['Corn_1'], -230, 150, 90, 14, 160, 200, TINT.corn);
        V.R('Wheat', 250, 200, 110, 16, 120, 150, TINT.wheat);
        V.S(['TreeStump'], -120, -200, 60, 3, 60, 80, TINT.stump);
        V.S(['Grass'], 0, 0, 340, 12, 60, 100, TINT.grass);
      },
      /* 2. cypress crossroads shrine: three flame cypresses round a rock cairn and a ring of bushes */
      function (V, r) {
        V.P('PineTree_2', -230, -120, 820, 0, TINT.cypress);
        V.P('PineTree_3', 220, -140, 900, 0, TINT.cypress);
        V.P('PineTree_4', 0, 240, 760, 0, TINT.cypress);
        V.P('Rock_4', 0, 0, 150, 0.3, TINT.rock);
        V.P('Rock_1', 40, 30, 110, 1.1, TINT.rock);
        V.R('Bush_1', 0, 0, 320, 8, 120, 150, TINT.bush);
      },
      /* 3. sunflower lane: a long drift of flowers running out to a hedge, edged by two rows of fence */
      function (V, r) {
        V.L('Flowers', -480, -60, 480, 60, 60, 110, 90, 130, TINT.sun);
        V.L('Grass', -480, -60, 480, 60, 18, 180, 60, 100, TINT.grass);
        V.L('fence', -480, -150, 480, -90, 6, 40, 85, 85, TINT.fence, { sink: 0 });
        V.L('fence', -480, 150, 480, 90, 6, 40, 85, 85, TINT.fence, { sink: 0 });
        V.L('hedge', 480, -100, 520, 120, 3, 30, 45, 55, TINT.hedge);
      },
      /* 4. orchard: a 4 by 4 grid of olive trees, a bush under each row end, grass between */
      function (V, r) {
        for (var gx = -1; gx <= 2; gx++) for (var gz = -1; gz <= 2; gz++) {
          var ox = gx * 230 + 115, oz = gz * 230 + 115;
          V.P('CommonTree_4', ox, oz, 420 + r() * 100, r() * TAU, TINT.olive);
          V.P('Bush_1', ox + 70, oz - 40, 110 + r() * 40, r() * TAU, TINT.bush);
        }
        V.S(['Grass'], 0, 0, 380, 14, 70, 100, TINT.grass);
      },
      /* 5. harvested field: wheat stubble, a few stumps and rock piles at the field edge */
      function (V, r) {
        V.S(['Wheat'], 0, 0, 300, 60, 120, 160, TINT.wheat);
        V.S(['TreeStump'], -200, 120, 180, 6, 60, 80, TINT.stump);
        V.S(['Rock_1', 'Rock_4'], 220, -180, 120, 4, 90, 130, TINT.rock);
      },
      /* 6. hedge rows: three rows of clipped hedges running across the field, flowers in the gaps */
      function (V, r) {
        for (var row = -1; row <= 1; row++) V.L('hedge', -360, row * 150, 360, row * 150, 7, 20, 50, 60, TINT.hedge);
        V.S(['Flowers'], 0, 0, 340, 22, 90, 120, TINT.sun);
      },
      /* 7. cypress avenue: eight tall cypresses in a line with sunflowers underneath */
      function (V, r) {
        V.L('PineTree_3', -560, -40, 560, 40, 8, 40, 600, 780, TINT.cypress);
        V.L('Flowers', -560, -40, 560, 40, 26, 120, 80, 110, TINT.sun);
      },
      /* 8. ruined hut: four walls, the roof fallen askew in the corner, a stump and weeds growing through */
      function (V, r) {
        V.P('wall-wood-window-small', -150, -150, 280, 0, TINT.wall);
        V.P('wall-wood-window-small', 150, -150, 280, Math.PI / 2, TINT.wall);
        V.P('wall-window-round', 150, 150, 280, Math.PI, TINT.wall);
        V.P('wall-wood-window-small', -150, 150, 280, -Math.PI / 2, TINT.wall);
        V.P('roof-gable', 180, 170, 260, 0.9, TINT.roof, { tilt: 0.5, sink: 0.25 });
        V.P('TreeStump', -20, 0, 70, 0, TINT.stump);
        V.S(['Grass', 'Flowers'], 0, 0, 260, 26, 60, 110, TINT.grass);
      },
      /* 9. rock field: boulders strewn across a clearing */
      function (V, r) {
        V.S(['Rock_1', 'Rock_4'], 0, 0, 340, 24, 100, 210, TINT.rock);
        V.S(['Bush_1'], 0, 0, 340, 6, 100, 130, TINT.bush);
      },
      /* 10. the tall pair: two tree-high trees on a rise, bushes at their feet */
      function (V, r) {
        V.P('tree-high', -110, 0, 580, 0.4, TINT.tree);
        V.P('tree-high', 120, 60, 620, 1.3, TINT.tree);
        V.S(['Bush_1'], 0, 20, 240, 8, 110, 150, TINT.bush);
      },
      /* 11. village outskirts: a church set back from the lane, a cottage and fenced kitchen garden */
      function (V, r) {
        V.P('church', 0, 0, 880, 0.5, TINT.cottage);
        V.P('cottage-a', -320, 180, 360, 1.8, TINT.cottage);
        V.L('fence', -420, 360, -220, 360, 4, 30, 85, 85, TINT.fence);
        V.S(['Flowers', 'Grass'], -320, 180, 220, 28, 80, 110, TINT.sun);
      },
      /* 12. wheat strip with a single cypress marking the lane */
      function (V, r) {
        V.S(['Wheat'], 0, 0, 240, 36, 120, 150, TINT.wheat);
        V.P('PineTree_4', -280, 0, 860, 0, TINT.cypress);
      },
      /* 13. sunflower head field with a corn patch, bees' bushes */
      function (V, r) {
        V.S(['Flowers'], 0, 0, 380, 60, 110, 140, TINT.sun);
        V.S(['Corn_1'], 250, -220, 140, 12, 170, 210, TINT.corn);
        V.S(['Bush_1'], -120, 200, 160, 5, 110, 140, TINT.bush);
      },
      /* 14. stone bench under a bush and a scatter of grass: a quiet spot */
      function (V, r) {
        V.P('Rock_4', 0, 0, 140, 0.2, TINT.rock);
        V.P('Bush_1', 130, -60, 180, 0, TINT.bush);
        V.P('Bush_1', -140, 90, 150, 1.4, TINT.bush);
        V.S(['Grass'], 0, 0, 260, 22, 60, 100, TINT.grass);
      },
      /* 15. olive grove edge: a cluster of trees around a hedge enclosure */
      function (V, r) {
        V.R('hedge', 0, 0, 260, 10, 50, 60, TINT.hedge);
        V.S(['CommonTree_4', 'tree-high'], 0, 0, 420, 8, 420, 620, TINT.olive);
        V.S(['Grass', 'Flowers'], 0, 0, 380, 20, 60, 100, TINT.grass);
      }
    ];

    for (var v = 0; v < VIGNETTES; v++) vignette(STORIES[v % STORIES.length]);
    if (!recs.length) return null;

    /* buckets: one InstancedMesh per (model, track third). Falls back to one per model if the total is too high */
    function bucket(CH) {
      var map = {}, order = [], n;
      for (n = 0; n < recs.length; n++) {
        var rc = recs[n], ch = Math.min(CH - 1, Math.floor(rc.idx / PL * CH)), key = rc.id + '|' + ch;
        if (!map[key]) { map[key] = { id: rc.id, list: [] }; order.push(key); }
        map[key].list.push(rc);
      }
      return { map: map, order: order };
    }
    var B = bucket(3);
    if (B.order.length > CAP) B = bucket(1);

    var mat = new T.MeshStandardMaterial({ vertexColors: true, color: 0xffffff, roughness: 0.85, metalness: 0, envMapIntensity: 1.0 });
    mats.push(mat);
    var cc = new T.Color();
    for (var o = 0; o < B.order.length; o++) {
      var bk = B.map[B.order[o]], g = NK.geometry(PACK, bk.id);
      if (!g) continue;
      var list = bk.list, im = new T.InstancedMesh(g, mat, list.length), s;
      for (s = 0; s < list.length; s++) {
        im.setMatrixAt(s, list[s].m);
        cc.setRGB(list[s].r, list[s].g, list[s].b);
        im.setColorAt(s, cc);
      }
      im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.computeBoundingSphere(); im.castShadow = false; im.receiveShadow = false; im.matrixAutoUpdate = false; im.updateMatrix();
      ctx.add(im); meshes.push(im);
      groups.push({ m: im, c: im.boundingSphere.center, r: im.boundingSphere.radius });
    }
    recs = null;

    /* visibility: hide whole buckets beyond FAR, checked every 12 frames like NatureKit */
    var fr = 0;
    if (typeof ctx.addAnimated === 'function') ctx.addAnimated(function () {
      if ((fr++ % 12) !== 0 || !ctx.camera) return;
      var p = ctx.camera.position;
      for (var gi = 0; gi < groups.length; gi++) { var gp = groups[gi]; gp.m.visible = gp.c.distanceTo(p) - gp.r < FAR; }
    });

    return {
      draws: groups.length,
      dispose: function () {
        for (var a = 0; a < meshes.length; a++) { try { if (meshes[a].parent) meshes[a].parent.remove(meshes[a]); if (meshes[a].dispose) meshes[a].dispose(); } catch (e) {} }
        for (var b = 0; b < mats.length; b++) { try { mats[b].dispose(); } catch (e) {} }
        meshes.length = 0; mats.length = 0; groups.length = 0;
      }
    };
  }

  /* wrap the base theme: its apply runs first, then this layer; the returned disposer runs both */
  var list = window.ThemePack || [], base = null;
  for (var i = 0; i < list.length; i++) if (list[i].id === 'starrynight') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { var res = build(ctx); d2 = res ? res.dispose : null; } catch (e) { console.error('starrynight l2', e); }
    return function () { try { if (typeof d1 === 'function') d1(); } catch (e) {} try { if (typeof d2 === 'function') d2(); } catch (e) {} };
  };
})();
