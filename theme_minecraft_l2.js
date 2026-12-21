/* MINECRAFT - detail layer 2: built landmarks on floating grass plateaus in the empty mid distance.
   Wraps the base 'minecraft' theme (theme_minecraft.js) and adds up to 14 blocky set pieces: castle, village,
   lighthouse, step pyramid, windmill, great gate, farm. Each sits on a floating plateau (grass, dirt, stone steps).
   Placement: a world checkerboard (G = 6400) with only the even cells used. A cell is kept only when its centre is
   13300..17000 from the course, so every landmark box (footprint radius <= 2700) clears the track by >= 10500.
   Tops are capped 700..1200 under the lowest course point within reach. A safety filter re-checks every box.
   Two InstancedMeshes (solid + glow) share one BoxGeometry: 2 draw calls, 2 materials, 1 geometry, <= 2300 instances.
   Randomness is a seeded LCG per cell, never Math.random or ctx.rnd. No shadows, no per-frame code, no textures. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'minecraft') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('minecraft l2', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var G = 6400, EDGE = 20000, ZMIN = 13300, ZMAX = 17000, HALF = 1900;
  var SAFE_D = 10500, REACH_Y = 2500, SAFE_Y = 700, CAP_GAP = 700, CAP_JIT = 500;
  var MAX_LM = 14, MAX_INST = 2300, MAX_BOXES = 160, SEED = 0x51ed27;

  var C = {
    GRASS: 0x6fbf3a, DIRT: 0x8a5a34, STONE: 0x6b7585, STONE2: 0x7d8794, STONE4: 0x9aa7b8, COBBLE: 0x5a6270,
    OAK: 0xa8804a, DARK: 0x7a4a24, DARK2: 0x5c3a1e, SAND: 0xe0d096, SAND2: 0xc8b680, TERRA: 0xb5622e,
    RED: 0xb22624, WHITE: 0xecece8, GLASS: 0x84b2f6, WATER: 0x4282ee, WHEAT: 0xd8b23a, FARM: 0x6a4428,
    CROP: 0x4fbf5a, WIN: 0xffd27a, LANT: 0xfff0a0
  };

  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  /* local box: x/z are the centre, y0 is the bottom, sizes are full sizes; g = 1 for glow boxes */
  function bx(L, x, y0, z, sx, sy, sz, hex) { L.push({ x: x, y0: y0, z: z, sx: sx, sy: sy, sz: sz, hex: hex, g: 0 }); }
  function gw(L, x, y0, z, sx, sy, sz, hex) { L.push({ x: x, y0: y0, z: z, sx: sx, sy: sy, sz: sz, hex: hex, g: 1 }); }

  /* ---------- landmark recipes (local space: centre 0,0; y0 = 0 is the plateau surface) ---------- */

  /* 1. CASTLE: square curtain wall, four towers with crenellations, central keep with a stepped red roof, flag */
  function castle() {
    var L = [], t, tx, tz, dx, dz, sg;
    bx(L, 0, 0, -1300, 2800, 600, 200, C.COBBLE);
    bx(L, 0, 0, 1300, 2800, 600, 200, C.COBBLE);
    bx(L, -1300, 0, 0, 200, 600, 2800, C.COBBLE);
    bx(L, 1300, 0, 0, 200, 600, 2800, C.COBBLE);
    for (t = 0; t < 4; t++) {
      tx = (t & 1) ? 1300 : -1300; tz = (t & 2) ? 1300 : -1300;
      bx(L, tx, 0, tz, 600, 1400, 600, C.STONE);
      for (dx = -200; dx <= 200; dx += 400) for (dz = -200; dz <= 200; dz += 400) bx(L, tx + dx, 1400, tz + dz, 200, 200, 200, C.STONE2);
      sg = tz > 0 ? 1 : -1;
      gw(L, tx, 1000, tz + sg * 320, 150, 200, 40, C.WIN);
    }
    bx(L, 0, 0, 0, 1200, 1600, 1200, C.STONE4);
    bx(L, 0, 1600, 0, 1400, 200, 1400, C.RED);
    bx(L, 0, 1800, 0, 1000, 200, 1000, C.RED);
    bx(L, 0, 2000, 0, 600, 200, 600, C.RED);
    bx(L, 0, 2200, 0, 100, 400, 100, C.DARK2);
    bx(L, 250, 2350, 0, 400, 250, 60, C.RED);
    bx(L, 0, 0, 1300, 400, 450, 220, C.DARK2);
    gw(L, 0, 800, 620, 150, 200, 40, C.WIN);
    gw(L, 0, 800, -620, 150, 200, 40, C.WIN);
    gw(L, 620, 800, 0, 40, 200, 150, C.WIN);
    gw(L, -620, 800, 0, 40, 200, 150, C.WIN);
    return L;
  }

  /* 2. VILLAGE: five houses in a ring, a sand path to each, a well in the middle and a bell tower */
  function village() {
    var L = [], k, a, hx, hz, dx, dz, sg, t, bxp, bzp, ts = [0.3, 0.5, 0.7];
    for (k = 0; k < 5; k++) {
      a = k / 5 * 2 * Math.PI;
      hx = Math.round(Math.cos(a) * 900); hz = Math.round(Math.sin(a) * 900);
      bx(L, hx, 0, hz, 700, 100, 600, C.COBBLE);
      bx(L, hx, 100, hz, 700, 400, 600, C.OAK);
      bx(L, hx, 500, hz, 800, 150, 700, C.DARK);
      bx(L, hx, 650, hz, 500, 150, 700, C.DARK);
      dx = -hx; dz = -hz;
      if (Math.abs(dx) >= Math.abs(dz)) {
        sg = dx > 0 ? 1 : -1;
        bx(L, hx + sg * 370, 100, hz, 40, 250, 150, C.DARK2);
        gw(L, hx - sg * 370, 230, hz, 40, 200, 150, C.WIN);
      } else {
        sg = dz > 0 ? 1 : -1;
        bx(L, hx, 100, hz + sg * 320, 150, 250, 40, C.DARK2);
        gw(L, hx, 230, hz - sg * 320, 150, 200, 40, C.WIN);
      }
      for (t = 0; t < ts.length; t++) bx(L, hx * ts[t], 0, hz * ts[t], 200, 20, 200, C.SAND);
    }
    bx(L, 0, 0, -170, 400, 120, 60, C.COBBLE);
    bx(L, 0, 0, 170, 400, 120, 60, C.COBBLE);
    bx(L, -170, 0, 0, 60, 120, 400, C.COBBLE);
    bx(L, 170, 0, 0, 60, 120, 400, C.COBBLE);
    bx(L, 0, 40, 0, 200, 40, 200, C.WATER);
    bx(L, -170, 0, -170, 100, 300, 100, C.DARK2);
    bx(L, 170, 0, -170, 100, 300, 100, C.DARK2);
    bx(L, 0, 300, 0, 440, 60, 440, C.OAK);
    bxp = Math.round(Math.cos(Math.PI / 5) * 1400); bzp = Math.round(Math.sin(Math.PI / 5) * 1400);
    bx(L, bxp, 0, bzp, 400, 1100, 400, C.STONE4);
    gw(L, bxp, 700, bzp + 220, 150, 200, 40, C.WIN);
    bx(L, bxp, 1100, bzp, 480, 120, 480, C.OAK);
    bx(L, bxp, 1220, bzp, 300, 100, 300, C.OAK);
    return L;
  }

  /* 3. LIGHTHOUSE: three alternating stacked shafts, balcony, glass lantern with glow core, red cap, keeper house */
  function lighthouse() {
    var L = [];
    bx(L, 0, 0, 0, 800, 700, 800, C.WHITE);
    bx(L, 0, 700, 0, 700, 700, 700, C.RED);
    bx(L, 0, 1400, 0, 600, 700, 600, C.WHITE);
    bx(L, 0, 2100, 0, 1100, 100, 1100, C.OAK);
    bx(L, 0, 2200, 0, 500, 400, 500, C.GLASS);
    gw(L, 0, 2250, 0, 300, 300, 300, C.LANT);
    bx(L, 0, 2600, 0, 600, 150, 600, C.RED);
    bx(L, 0, 2750, 0, 300, 150, 300, C.RED);
    bx(L, -800, 0, 0, 700, 400, 600, C.OAK);
    bx(L, -800, 400, 0, 800, 120, 700, C.DARK);
    bx(L, -800, 0, 320, 150, 250, 40, C.DARK2);
    gw(L, -430, 150, 0, 40, 150, 150, C.WIN);
    return L;
  }

  /* 4. STEP PYRAMID: eight sand tiers, terracotta capstone with a glow cube, four corner obelisks, dark entrance */
  function pyramid() {
    var L = [], i, w, sx, sz;
    for (i = 0; i < 8; i++) { w = 3600 - 400 * i; bx(L, 0, i * 200, 0, w, 200, w, (i & 1) ? C.SAND2 : C.SAND); }
    bx(L, 0, 1600, 0, 400, 200, 400, C.TERRA);
    gw(L, 0, 1800, 0, 150, 150, 150, C.WIN);
    for (sx = -1; sx <= 1; sx += 2) for (sz = -1; sz <= 1; sz += 2) {
      bx(L, sx * 1650, 200, sz * 1650, 300, 900, 300, C.SAND);
      bx(L, sx * 1650, 800, sz * 1650, 320, 150, 320, C.TERRA);
    }
    bx(L, 0, 0, -1790, 400, 400, 220, C.DARK2);
    return L;
  }

  /* 5. WINDMILL: cobble base, plank tower, two-slab roof, static crossed sails with white panels, two wheat fields */
  function windmill() {
    var L = [], fx, px, pz, k;
    bx(L, 0, 0, 0, 900, 700, 900, C.COBBLE);
    bx(L, 0, 700, 0, 700, 1200, 700, C.OAK);
    bx(L, 0, 1900, 0, 900, 150, 900, C.DARK);
    bx(L, 0, 2050, 0, 600, 150, 600, C.DARK);
    gw(L, 352, 900, 0, 40, 200, 150, C.WIN);
    gw(L, -352, 900, 0, 40, 200, 150, C.WIN);
    bx(L, 0, 1400, 380, 2400, 200, 100, C.DARK);
    bx(L, 0, 300, 380, 200, 2400, 100, C.DARK);
    bx(L, 700, 1325, 380, 900, 350, 60, C.WHITE);
    bx(L, -700, 1325, 380, 900, 350, 60, C.WHITE);
    bx(L, 250, 1750, 380, 350, 900, 60, C.WHITE);
    bx(L, -250, 350, 380, 350, 900, 60, C.WHITE);
    for (k = 0; k < 2; k++) {
      fx = k ? 1200 : -1200;
      bx(L, fx, 0, 0, 900, 40, 900, C.WHEAT);
      for (px = -500; px <= 500; px += 500) for (pz = -500; pz <= 500; pz += 500) {
        if (px === 0 && pz === 0) continue;
        bx(L, fx + px, 0, pz, 100, 200, 100, C.DARK2);
      }
    }
    return L;
  }

  /* 6. GREAT GATE: two stone pillars, a cobble lintel with corbels and crenellations, hanging lanterns, stairs, walls */
  function gate() {
    var L = [], s, x, k;
    bx(L, -700, 0, 0, 600, 2000, 600, C.STONE);
    bx(L, 700, 0, 0, 600, 2000, 600, C.STONE);
    bx(L, 0, 2000, 0, 2600, 400, 600, C.COBBLE);
    for (s = -1; s <= 1; s += 2) {
      bx(L, s * 1150, 1800, 0, 300, 200, 600, C.COBBLE);
      bx(L, s * 1200, 1600, 0, 200, 200, 600, C.COBBLE);
    }
    for (x = -800; x <= 800; x += 400) bx(L, x, 2400, 0, 200, 200, 200, C.COBBLE);
    for (x = -250; x <= 250; x += 250) gw(L, x, 1850, 0, 150, 150, 150, C.LANT);
    bx(L, 0, 0, 500, 800, 100, 200, C.STONE2);
    bx(L, 0, 0, 300, 800, 200, 200, C.STONE2);
    bx(L, 0, 0, 100, 800, 300, 200, C.STONE2);
    for (s = -1; s <= 1; s += 2) for (var zs = -1; zs <= 1; zs += 2) bx(L, s * 1200, 0, zs * 1050, 200, 500, 1500, C.COBBLE);
    return L;
  }

  /* 7. FARM: six field patches (wheat, farmland, crop) with water channels, a red barn with trim, silo, hay and fences */
  function farm() {
    var L = [], cols = [-1000, 0, 1000], rows = [-500, 500], FC = [C.WHEAT, C.FARM, C.CROP], r, c, k, x;
    for (r = 0; r < 2; r++) for (c = 0; c < 3; c++) bx(L, cols[c], 0, rows[r], 900, 40, 900, FC[(r * 3 + c) % 3]);
    bx(L, -500, 0, 0, 100, 20, 2000, C.WATER);
    bx(L, 500, 0, 0, 100, 20, 2000, C.WATER);
    bx(L, 0, 0, 0, 2900, 20, 100, C.WATER);
    bx(L, 0, 0, -1450, 1000, 600, 800, C.RED);
    bx(L, 0, 150, -1040, 1000, 60, 40, C.WHITE);
    bx(L, 0, 450, -1040, 1000, 60, 40, C.WHITE);
    bx(L, 0, 150, -1860, 1000, 60, 40, C.WHITE);
    bx(L, 0, 450, -1860, 1000, 60, 40, C.WHITE);
    bx(L, 0, 600, -1450, 1100, 100, 880, C.DARK);
    bx(L, 0, 700, -1450, 800, 100, 700, C.DARK);
    bx(L, 800, 0, -1450, 400, 850, 400, C.WHITE);
    bx(L, 800, 850, -1450, 440, 100, 440, C.RED);
    for (k = 0; k < 6; k++) bx(L, (k & 1) ? -800 : -1000, 0, -1150 - Math.floor(k / 2) * 200, 200, 200, 200, C.WHEAT);
    for (x = -1350; x <= 1350; x += 300) bx(L, x, 0, 1050, 100, 200, 100, C.DARK2);
    for (x = -900; x <= 900; x += 300) bx(L, 1550, 0, x, 100, 200, 100, C.DARK2);
    return L;
  }

  var TYPES = [castle, village, lighthouse, pyramid, windmill, gate, farm];

  /* plateau under every landmark: six stacked slabs, tops at the landmark's base (local y = 0), offsets kept inside the square */
  function plateau(rnd) {
    var L = [], specs = [
      [3800, 200, 0, C.GRASS], [3400, 300, -200, C.DIRT], [2800, 500, -500, C.STONE2],
      [2000, 500, -1000, C.STONE], [1200, 500, -1500, C.STONE], [600, 400, -2000, C.COBBLE]
    ], s, sp, lim, ox, oz;
    for (s = 0; s < specs.length; s++) {
      sp = specs[s];
      lim = Math.max(0, Math.min(150, HALF - sp[0] * 0.5));
      ox = (rnd() * 2 - 1) * lim; oz = (rnd() * 2 - 1) * lim;
      bx(L, ox, sp[2] - sp[1], oz, sp[0], sp[1], sp[0], sp[3]);
    }
    return L;
  }

  function build(ctx) {
    var T = ctx.THREE || window.THREE, path = ctx.path;
    if (!T || !path || path.length < 8 || !ctx.add) return null;
    var NP = path.length, PX = new Float64Array(NP), PY = new Float64Array(NP), PZ = new Float64Array(NP);
    var minX = 1e30, maxX = -1e30, minZ = 1e30, maxZ = -1e30, i, q, ix, iz, j, s, k;

    for (i = 0; i < NP; i++) {
      PX[i] = path[i].p[0]; PY[i] = path[i].p[1]; PZ[i] = path[i].p[2];
      if (PX[i] < minX) minX = PX[i];
      if (PX[i] > maxX) maxX = PX[i];
      if (PZ[i] < minZ) minZ = PZ[i];
      if (PZ[i] > maxZ) maxZ = PZ[i];
    }

    /* nearest course point (distance and index) over every path point */
    function near(x, z) {
      var best = 1e30, bi = 0, dx, dz, d;
      for (q = 0; q < NP; q++) {
        dx = x - PX[q]; dz = z - PZ[q]; d = dx * dx + dz * dz;
        if (d < best) { best = d; bi = q; }
      }
      return { d: Math.sqrt(best), i: bi };
    }
    /* lowest course height among points whose horizontal distance to (x,z) is below reach */
    function lowY(x, z, reach) {
      var m = Infinity, lim = reach * reach, dx, dz;
      for (q = 0; q < NP; q++) {
        dx = x - PX[q]; dz = z - PZ[q];
        if (dx * dx + dz * dz < lim && PY[q] < m) m = PY[q];
      }
      return m;
    }
    /* safety filter: box centre (x,y,z) with full sizes must clear the course and stay under the ceiling */
    function safe(x, y, z, sx, sy, sz) {
      var n = near(x, z);
      if (n.d - 0.5 * Math.sqrt(sx * sx + sz * sz) < SAFE_D) return false;
      if (y + sy * 0.5 > lowY(x, z, n.d + REACH_Y) - SAFE_Y) return false;
      return true;
    }

    /* zone: only even cells of the world checkerboard, kept when 13300..17000 from the course */
    var cells = [];
    for (ix = Math.floor((minX - EDGE) / G); ix <= Math.floor((maxX + EDGE) / G); ix++) {
      for (iz = Math.floor((minZ - EDGE) / G); iz <= Math.floor((maxZ + EDGE) / G); iz++) {
        if (((ix + iz) & 1) !== 0) continue;
        var cx = (ix + 0.5) * G, cz = (iz + 0.5) * G, n = near(cx, cz);
        if (n.d < ZMIN || n.d > ZMAX) continue;
        cells.push({ ix: ix, iz: iz, cx: cx, cz: cz, d: n.d, i: n.i });
      }
    }
    cells.sort(function (a, b) { return a.i - b.i; });
    var sel = cells;
    if (cells.length > MAX_LM) {
      sel = [];
      for (j = 0; j < MAX_LM; j++) sel.push(cells[Math.floor((j + 0.5) * cells.length / MAX_LM)]);
    }

    var solids = [], glows = [], total = 0;
    for (j = 0; j < sel.length; j++) {
      var c = sel[j], rnd = prng(((c.ix * 73856093) ^ (c.iz * 19349663) ^ SEED) >>> 0);
      var lb = TYPES[j % TYPES.length](), top = -1e30, capY, Y0, all, accepted = [], b, wx, wz, wy;
      for (s = 0; s < lb.length; s++) if (lb[s].y0 + lb[s].sy > top) top = lb[s].y0 + lb[s].sy;
      /* ceiling: the highest point of the landmark sits under the lowest course point in reach */
      capY = lowY(c.cx, c.cz, c.d + REACH_Y) - CAP_GAP - rnd() * CAP_JIT;
      Y0 = capY - top;
      all = lb.concat(plateau(rnd));
      if (all.length > MAX_BOXES) continue;
      for (s = 0; s < all.length; s++) {
        b = all[s];
        if (Math.abs(b.x) + b.sx * 0.5 > HALF || Math.abs(b.z) + b.sz * 0.5 > HALF) continue;
        wx = c.cx + b.x; wz = c.cz + b.z; wy = Y0 + b.y0 + b.sy * 0.5;
        if (!safe(wx, wy, wz, b.sx, b.sy, b.sz)) continue;
        accepted.push({ x: wx, y: wy, z: wz, sx: b.sx, sy: b.sy, sz: b.sz, hex: b.hex, g: b.g });
      }
      if (total + accepted.length > MAX_INST) break;
      total += accepted.length;
      for (s = 0; s < accepted.length; s++) (accepted[s].g ? glows : solids).push(accepted[s]);
    }

    /* two instanced meshes sharing one unit box, grouped and added to the scene */
    var geo = new T.BoxGeometry(1, 1, 1);
    var solidMat = new T.MeshLambertMaterial({ color: 0xffffff });
    var glowMat = new T.MeshBasicMaterial({ color: 0xffffff });
    var group = new T.Group();
    group.name = 'minecraft_l2';
    var mtx = new T.Matrix4(), col = new T.Color(), jr = prng(4242), sm = null, gm = null, sIn, gIn;

    if (solids.length) {
      sm = new T.InstancedMesh(geo, solidMat, solids.length);
      for (k = 0; k < solids.length; k++) {
        sIn = solids[k];
        mtx.makeScale(sIn.sx, sIn.sy, sIn.sz);
        mtx.setPosition(sIn.x, sIn.y, sIn.z);
        sm.setMatrixAt(k, mtx);
        col.setHex(sIn.hex);
        col.multiplyScalar(1 + (jr() * 2 - 1) * 0.05);
        sm.setColorAt(k, col);
      }
      sm.instanceMatrix.needsUpdate = true;
      sm.instanceColor.needsUpdate = true;
      sm.castShadow = false; sm.receiveShadow = false; sm.frustumCulled = false;
      group.add(sm);
    }
    if (glows.length) {
      gm = new T.InstancedMesh(geo, glowMat, glows.length);
      for (k = 0; k < glows.length; k++) {
        gIn = glows[k];
        mtx.makeScale(gIn.sx, gIn.sy, gIn.sz);
        mtx.setPosition(gIn.x, gIn.y, gIn.z);
        gm.setMatrixAt(k, mtx);
        col.setHex(gIn.hex);
        gm.setColorAt(k, col);
      }
      gm.instanceMatrix.needsUpdate = true;
      gm.instanceColor.needsUpdate = true;
      gm.castShadow = false; gm.receiveShadow = false; gm.frustumCulled = false;
      group.add(gm);
    }
    ctx.add(group);

    return function () {
      try { if (group.parent) group.parent.remove(group); } catch (e) {}
      try { geo.dispose(); } catch (e) {}
      try { solidMat.dispose(); } catch (e) {}
      try { glowMat.dispose(); } catch (e) {}
      try { if (sm) sm.dispose(); } catch (e) {}
      try { if (gm) gm.dispose(); } catch (e) {}
    };
  }
})();
