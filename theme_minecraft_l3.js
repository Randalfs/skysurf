/* MINECRAFT - detail layer 3: natural landmarks on floating plateaus in the empty middle distance.
   Wraps the base 'minecraft' theme (theme_minecraft.js) and adds up to 14 blocky set pieces, each on its own floating
   plateau: giant oak grove, spruce hill, waterfall mesa, lava peak, birch meadow, snowy ore peak, giant mushrooms.
   Placement: a 6400 world checkerboard, odd parity only (a sibling layer uses the even parity, so the two never
   overlap). A cell is kept when its centre lies 13300-17000 from the course. Every box stays inside a 3800 square
   around its cell, so every landmark keeps >= 10600 from the course. Each box then passes a safety filter: it is
   dropped when it comes within 10500 of the course, or when its top rises above the lowest course point within
   reach minus 700. Landmark tops sit at least 700 under the lowest course point within reach.
   Output: two InstancedMeshes (solid, glow) on one shared BoxGeometry with two materials. No shadows, no textures,
   no per-frame work. Randomness is seeded from cell indices (never Math.random), so every multiplayer client
   builds an identical scene. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'minecraft') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('minecraft l3', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var G = 6400, NEAR_MIN = 13300, NEAR_MAX = 17000, MAX_LANDMARKS = 14, SQ = 1900;
  var SAFE_D = 10500, REACH_EXTRA = 2500, LOW_GAP = 700, FIELD_EXTRA = 20000;

  var C = {
    grass: 0x6fbf3a, grassA: 0x66b334, grassB: 0x78c843, grassC: 0x5ea82f,
    dirt: 0x8a5a34,
    stone1: 0x7d8794, stone2: 0x6b7585, stone3: 0x8e96a3, stone4: 0x9aa7b8, stoneBase: 0x5a6270, dark: 0x4a505c,
    oakA: 0x3fb950, oakB: 0x3a8a22,
    spruceA: 0x1f8a5b, spruceB: 0x205632, darkBark: 0x5c3a1e, bark: 0x7a4a24,
    birchBark: 0xf2e6d0, birchLeaf: 0x9ee05a,
    snow: 0xf6f9ff, sand: 0xe0d096, water: 0x4282ee, waterL: 0x70b0fc,
    gold: 0xfad648, diamond: 0x60ece2,
    flowerR: 0xff4d6d, flowerY: 0xffd23a, tallGrass: 0x78c843,
    mushR: 0xb22624, mushB: 0x9a7352, mushW: 0xecece8,
    lava: 0xfc7c16, lavaC: 0xffe05a
  };

  function prng(seed) {
    var s = seed >>> 0;
    return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  }

  /* box entry in landmark space: x and z are centres, y is the bottom; e = [x, y, z, sx, sy, sz, hex, glow] */
  function B(E, x, y, z, sx, sy, sz, hex, g) { E.push([x, y, z, sx, sy, sz, hex, g ? 1 : 0]); }

  /* plateau under every landmark: top at local y 0 (the landmark base), the layers hang below */
  function plateau(E, rnd, topHex) {
    function off() { return (rnd() * 2 - 1) * 150; }
    B(E, 0, -200, 0, 3800, 200, 3800, topHex);
    B(E, off(), -500, off(), 3400, 300, 3400, C.dirt);
    B(E, off(), -1000, off(), 2800, 500, 2800, C.stone1);
    B(E, off(), -1500, off(), 2000, 500, 2000, C.stone2);
    B(E, off(), -2000, off(), 1200, 500, 1200, C.stone3);
    B(E, off(), -2400, off(), 600, 400, 600, C.stoneBase);
  }

  function spruce(E, x, y, z, snow) {
    B(E, x, y, z, 150, 600, 150, C.darkBark);
    B(E, x, y + 200, z, 700, 250, 700, C.spruceB);
    B(E, x, y + 450, z, 500, 250, 500, C.spruceA);
    B(E, x, y + 700, z, 300, 250, 300, C.spruceB);
    if (snow) B(E, x, y + 950, z, 320, 60, 320, C.snow);
    B(E, x, y + (snow ? 1010 : 950), z, 150, 150, 150, C.spruceA);
  }

  function oak(E, x, z, s, h) {
    B(E, x, 0, z, 300 * s, h, 300 * s, C.bark);
    B(E, x - 230 * s, 0, z, 200 * s, 150 * s, 200 * s, C.bark);
    B(E, x, 0, z + 230 * s, 200 * s, 150 * s, 200 * s, C.bark);
    B(E, x, h - 200 * s, z, 1400 * s, 600 * s, 1400 * s, C.oakA);
    B(E, x, h + 400 * s, z, 1000 * s, 400 * s, 1000 * s, C.oakB);
    var o = 600 * s, yl = h - 100 * s, lw = 700 * s, lh = 500 * s;
    B(E, x - o, yl, z - o, lw, lh, lw, C.oakB);
    B(E, x + o, yl, z - o, lw, lh, lw, C.oakB);
    B(E, x - o, yl, z + o, lw, lh, lw, C.oakB);
    B(E, x + o, yl, z + o, lw, lh, lw, C.oakB);
  }

  function birch(E, x, z) {
    B(E, x, 0, z, 200, 900, 200, C.birchBark);
    B(E, x, 700, z, 800, 500, 800, C.birchLeaf);
    B(E, x, 1200, z, 500, 300, 500, C.birchLeaf);
  }

  /* branch from a trunk centre, pointing (dx, dz) for length L at height y */
  function branch(E, x, z, dx, dz, L, y, hex) {
    B(E, x + dx * L / 2, y, z + dz * L / 2, dx ? L : 100, 100, dz ? L : 100, hex);
  }

  function redMush(E, x, z, H) {
    B(E, x, 0, z, 300, H, 300, C.mushW);
    B(E, x, H, z, 1300, 350, 1300, C.mushR);
    B(E, x, H + 350, z, 900, 150, 900, C.mushR);
    var sp = [[550, 550], [-550, 550], [550, -550], [-550, -550], [545, 0]], q;
    for (q = 0; q < sp.length; q++) B(E, x + sp[q][0], H + 350, z + sp[q][1], 200, 40, 200, C.mushW);
  }

  function brownMush(E, x, z) {
    B(E, x, 0, z, 250, 1200, 250, C.mushW);
    B(E, x, 1200, z, 1500, 200, 1500, C.mushB);
  }

  function smallMush(E, x, z, capHex) {
    B(E, x, 0, z, 100, 100, 100, C.mushW);
    B(E, x, 100, z, 250, 100, 250, capHex);
  }

  /* scatter n cubes of one size on the plateau, away from the pond zone (gen4) and from the trunks */
  function scatter(E, rnd, n, size, hexFn, avoid) {
    var placed = 0, t, x, z, j, ok;
    for (t = 0; t < 2000 && placed < n; t++) {
      x = (rnd() * 2 - 1) * (SQ - size);
      z = (rnd() * 2 - 1) * (SQ - size);
      if (x > -1000 - size && x < 300 + size && z > -200 - size && z < 900 + size) continue;
      ok = true;
      for (j = 0; j < avoid.length; j++) {
        if (Math.hypot(x - avoid[j][0], z - avoid[j][1]) < 300) { ok = false; break; }
      }
      if (!ok) continue;
      B(E, x, 0, z, size, size, size, hexFn());
      placed++;
    }
  }

  /* ---- landmark 0: giant oak grove ---- */
  function gen0(E, rnd) {
    oak(E, -450, 350, 1.0, 1500);
    oak(E, 550, -450, 0.8, 1200);
    oak(E, -300, -700, 0.65, 1000);
    oak(E, 650, 550, 0.55, 900);
    var ph = rnd() * Math.PI * 2, k, a, r;
    for (k = 0; k < 8; k++) {
      a = ph + k / 8 * Math.PI * 2;
      B(E, Math.cos(a) * 1300, 0, Math.sin(a) * 1300, 300, 200, 300, k % 2 ? C.oakA : C.oakB);
    }
    for (k = 0; k < 12; k++) {
      a = ph + (k + 0.5) / 12 * Math.PI * 2;
      r = k % 2 ? 1550 : 1000;
      B(E, Math.cos(a) * r, 0, Math.sin(a) * r, 100, 100, 100, k % 3 ? C.flowerY : C.flowerR);
    }
  }

  /* ---- landmark 1: spruce hill ---- */
  function gen1(E, rnd) {
    B(E, 0, 0, 0, 3200, 300, 3200, C.grass);
    B(E, 0, 300, 0, 2400, 300, 2400, C.grassB);
    B(E, 0, 600, 0, 1600, 300, 1600, C.grassA);
    spruce(E, -950, 300, -950, false);
    spruce(E, 950, 300, -950, false);
    spruce(E, -950, 300, 950, false);
    spruce(E, 950, 300, 950, false);
    spruce(E, -830, 600, 0, false);
    spruce(E, 830, 600, 0, true);
    spruce(E, 0, 600, -830, false);
    spruce(E, -250, 900, -150, true);
    spruce(E, 250, 900, -150, true);
    spruce(E, 0, 900, 250, true);
    B(E, -1300, 300, -250, 500, 500, 500, C.stone1);
    B(E, 1250, 300, 300, 400, 400, 400, C.stone4);
    B(E, -300, 300, 1250, 600, 600, 600, C.stone2);
  }

  /* ---- landmark 2: waterfall mesa ---- */
  function gen2(E) {
    var W = C.water, WL = C.waterL, S = C.sand, q;
    B(E, 0, 0, 0, 2600, 600, 2600, C.stone1);
    B(E, 0, 600, 0, 2200, 600, 2200, C.stone2);
    B(E, 0, 1200, 0, 1800, 500, 1800, C.stone3);
    B(E, 0, 1700, 0, 1800, 100, 1800, C.grass);
    B(E, 0, 1800, 0, 1200, 40, 1200, W);
    B(E, 0, 1800, -650, 1400, 60, 100, S);
    B(E, 0, 1800, 650, 1400, 60, 100, S);
    B(E, -650, 1800, 0, 100, 60, 1200, S);
    B(E, 650, 1800, 0, 100, 60, 1200, S);
    /* waterfall 1: stepped down the north faces to the plateau, then a strip to the east edge and a fall beyond it */
    B(E, 0, 1200, -950, 300, 600, 100, W);
    B(E, 0, 600, -1100, 300, 600, 200, W);
    B(E, 0, 0, -1300, 300, 600, 200, W);
    B(E, 900, 0, -1400, 1800, 40, 100, W);
    B(E, 1800, -2600, -1400, 100, 2400, 100, W);
    B(E, 1800, -2600, -1270, 100, 2400, 60, WL);
    /* waterfall 2: stepped down the east face of the mesa into a splash pool */
    B(E, 950, 1200, 0, 100, 600, 300, W);
    B(E, 1100, 600, 0, 200, 600, 300, W);
    B(E, 1300, 0, 0, 200, 600, 300, W);
    B(E, 1550, 0, 0, 400, 40, 400, W);
    /* four small trees on the cap */
    for (q = 0; q < 4; q++) {
      var tx = q & 1 ? 750 : -750, tz = q & 2 ? 750 : -750;
      B(E, tx, 1800, tz, 100, 200, 100, C.bark);
      B(E, tx, 2000, tz, 300, 200, 300, C.oakB);
    }
  }

  /* ---- landmark 3: lava peak (dark plateau) ---- */
  function gen3(E) {
    var j, hw, q;
    for (j = 0; j < 5; j++) {
      hw = 1600 - 240 * j;
      B(E, 0, 300 * j, 0, hw * 2, 300, hw * 2, j % 2 ? C.stone2 : C.dark);
    }
    /* top tier as a ring around a crater */
    B(E, 0, 1500, -350, 800, 300, 100, C.stone2);
    B(E, 0, 1500, 350, 800, 300, 100, C.stone2);
    B(E, -350, 1500, 0, 100, 300, 600, C.stone2);
    B(E, 350, 1500, 0, 100, 300, 600, C.stone2);
    B(E, 0, 1500, 0, 600, 60, 600, C.lava, true);
    B(E, 0, 1560, 0, 300, 40, 300, C.lavaC, true);
    /* two lava runnels stepping down two faces, one tier at a time */
    for (j = 0; j < 4; j++) {
      hw = 1600 - 240 * j;
      B(E, hw + 100, 300 * j, 0, 100, 300, 200, C.lava, true);
      B(E, 0, 300 * j, -(hw + 100), 200, 300, 100, C.lava, true);
    }
    /* lava fall over the plateau edge */
    B(E, 0, -1700, 1800, 200, 1500, 100, C.lava, true);
    /* charred dead trees on the plateau rim, branches pointing inwards */
    var tr = [[1750, -900, -1, 0], [1750, 700, -1, 0], [-1750, -900, 1, 0], [-1750, 700, 1, 0], [900, 1750, 0, -1]];
    for (q = 0; q < tr.length; q++) {
      var x = tr[q][0], z = tr[q][1], dx = tr[q][2], dz = tr[q][3];
      B(E, x, 0, z, 100, 500, 100, C.darkBark);
      branch(E, x, z, dx, dz, 300, 400, C.darkBark);
      branch(E, x, z, dx, dz, 200, 320, C.darkBark);
    }
  }

  /* ---- landmark 4: birch meadow ---- */
  function gen4(E, rnd) {
    var trees = [[600, -600], [-1000, -700], [1000, 500], [-1250, 800], [500, 1100], [-300, -1250], [1300, -1100]], k;
    for (k = 0; k < trees.length; k++) birch(E, trees[k][0], trees[k][1]);
    /* pond with a sand rim */
    B(E, -350, 0, 350, 1000, 40, 800, C.water);
    B(E, -350, 0, 800, 1100, 60, 100, C.sand);
    B(E, -350, 0, -100, 1100, 60, 100, C.sand);
    B(E, -900, 0, 350, 100, 60, 800, C.sand);
    B(E, 200, 0, 350, 100, 60, 800, C.sand);
    /* fallen birch log */
    B(E, -600, 0, 1350, 200, 200, 900, C.birchBark);
    scatter(E, rnd, 40, 100, function () { return rnd() < 0.5 ? C.flowerR : C.flowerY; }, trees);
    scatter(E, rnd, 6, 150, function () { return C.tallGrass; }, trees);
  }

  /* ---- landmark 5: snowy ore peak ---- */
  function gen5(E, rnd) {
    var cols = [C.grass, C.stone1, C.stone2, C.stone4, C.snow, C.snow], TX = [], TZ = [], i, W, ox, oz, t, k, hw, side, u, cy, x, z, hex;
    for (i = 0; i < 6; i++) {
      W = 3200 - 450 * i;
      ox = (rnd() * 2 - 1) * 150;
      oz = (rnd() * 2 - 1) * 150;
      TX.push(ox); TZ.push(oz);
      B(E, ox, 400 * i, oz, W, 400, W, cols[i]);
    }
    /* 14 ore specks, each protruding 40 from a tier face and sitting inside that tier's height band */
    for (k = 0; k < 14; k++) {
      t = k % 6;
      hw = (3200 - 450 * t) / 2;
      ox = TX[t]; oz = TZ[t];
      side = Math.floor(rnd() * 4);
      u = (rnd() * 2 - 1) * (hw - 60);
      cy = 400 * t + 60 + rnd() * 280;
      hex = k % 2 ? C.diamond : C.gold;
      if (side === 0) { x = ox + hw - 20; z = oz + u; }
      else if (side === 1) { x = ox - hw + 20; z = oz + u; }
      else if (side === 2) { x = ox + u; z = oz + hw - 20; }
      else { x = ox + u; z = oz - hw + 20; }
      B(E, x, cy - 60, z, 120, 120, 120, hex);
    }
    /* three spruces on the lowest tier, in the ring outside the second tier */
    spruce(E, 1480, 400, -1480, false);
    spruce(E, -1480, 400, 1480, false);
    spruce(E, -1480, 400, -1480, false);
    /* snow patches on the third tier */
    B(E, -950, 1200, -950, 400, 60, 400, C.snow);
    B(E, 950, 1200, -950, 400, 60, 400, C.snow);
    B(E, -950, 1200, 950, 400, 60, 400, C.snow);
  }

  /* ---- landmark 6: giant mushrooms (placed by rejection sampling so footprints never overlap) ---- */
  function gen6(E, rnd) {
    var placed = [], k, p;
    function spot(half) {
      var R = SQ - half, t, j, x, z, ok;
      for (t = 0; t < 80; t++) {
        x = (rnd() * 2 - 1) * R;
        z = (rnd() * 2 - 1) * R;
        ok = true;
        for (j = 0; j < placed.length; j++) {
          if (Math.abs(x - placed[j][0]) < half + placed[j][2] + 60 && Math.abs(z - placed[j][1]) < half + placed[j][2] + 60) { ok = false; break; }
        }
        if (ok) { placed.push([x, z, half]); return [x, z]; }
      }
      return null;
    }
    for (k = 0; k < 3; k++) { p = spot(650); if (p) redMush(E, p[0], p[1], 700 + rnd() * 300); }
    for (k = 0; k < 2; k++) { p = spot(750); if (p) brownMush(E, p[0], p[1]); }
    for (k = 0; k < 12; k++) { p = spot(125); if (p) smallMush(E, p[0], p[1], k % 2 ? C.mushB : C.mushR); }
  }

  var GEN = [gen0, gen1, gen2, gen3, gen4, gen5, gen6];

  function build(ctx) {
    var T = ctx.THREE || window.THREE, path = ctx.path;
    if (!T || !path || path.length < 8 || !ctx.add) return null;
    var NP = path.length, PX = new Float64Array(NP), PY = new Float64Array(NP), PZ = new Float64Array(NP);
    var minX = 1e30, maxX = -1e30, minZ = 1e30, maxZ = -1e30, i;
    for (i = 0; i < NP; i++) {
      PX[i] = path[i].p[0]; PY[i] = path[i].p[1]; PZ[i] = path[i].p[2];
      if (PX[i] < minX) minX = PX[i];
      if (PX[i] > maxX) maxX = PX[i];
      if (PZ[i] < minZ) minZ = PZ[i];
      if (PZ[i] > maxZ) maxZ = PZ[i];
    }

    /* nearest course point (every point, no subsampling) */
    function near(x, z) {
      var best = 1e30, bi = 0, q, dx, dz, d;
      for (q = 0; q < NP; q++) {
        dx = x - PX[q]; dz = z - PZ[q]; d = dx * dx + dz * dz;
        if (d < best) { best = d; bi = q; }
      }
      return { d: Math.sqrt(best), i: bi };
    }
    /* lowest course height among points closer than reach (every point, no subsampling) */
    function lowY(x, z, reach) {
      var lim = reach * reach, m = 1e30, q, dx, dz;
      for (q = 0; q < NP; q++) {
        dx = x - PX[q]; dz = z - PZ[q];
        if (dx * dx + dz * dz < lim && PY[q] < m) m = PY[q];
      }
      return m;
    }

    /* 1) cells on the odd checkerboard parity whose centre sits 13300-17000 from the course */
    var cells = [], ix, iz, cx, cz, nn;
    var ixA = Math.floor((minX - FIELD_EXTRA) / G), ixB = Math.floor((maxX + FIELD_EXTRA) / G);
    var izA = Math.floor((minZ - FIELD_EXTRA) / G), izB = Math.floor((maxZ + FIELD_EXTRA) / G);
    for (ix = ixA; ix <= ixB; ix++) for (iz = izA; iz <= izB; iz++) {
      if (((ix + iz) & 1) !== 1) continue;
      cx = (ix + 0.5) * G; cz = (iz + 0.5) * G;
      nn = near(cx, cz);
      if (nn.d < NEAR_MIN || nn.d > NEAR_MAX) continue;
      cells.push({ ix: ix, iz: iz, cx: cx, cz: cz, n: nn });
    }
    /* 2) along the course, keep at most 14 spread evenly */
    cells.sort(function (a, b) { return a.n.i - b.n.i; });
    var m = cells.length, picked = [], j;
    if (m > MAX_LANDMARKS) {
      for (j = 0; j < MAX_LANDMARKS; j++) picked.push(cells[Math.floor((j + 0.5) * m / MAX_LANDMARKS)]);
    } else {
      picked = cells;
    }

    /* 3) build each landmark: plateau + content, then place boxes in world space */
    var boxes = [], k, c, rnd, lo, capY, E, P, all, e, HT, Y0, t;
    for (k = 0; k < picked.length; k++) {
      c = picked[k];
      rnd = prng((Math.imul(c.ix, 73856093) ^ Math.imul(c.iz, 19349663) ^ 0x6c8e9cf5) >>> 0);
      lo = lowY(c.cx, c.cz, c.n.d + REACH_EXTRA);
      if (lo > 1e29) continue;
      capY = lo - LOW_GAP - rnd() * 500;
      t = k % 7;
      E = [];
      GEN[t](E, rnd);
      HT = 0;
      for (j = 0; j < E.length; j++) if (E[j][1] + E[j][4] > HT) HT = E[j][1] + E[j][4];
      if (HT <= 0) continue;
      Y0 = capY - HT;
      P = [];
      plateau(P, rnd, t === 3 ? C.dark : (t === 6 ? C.grassC : C.grass));
      all = P.concat(E);
      for (j = 0; j < all.length; j++) {
        e = all[j];
        /* every box must lie entirely inside the landmark's square */
        if (Math.abs(e[0]) + e[3] / 2 > SQ || Math.abs(e[2]) + e[5] / 2 > SQ) continue;
        boxes.push({ x: c.cx + e[0], y: Y0 + e[1] + e[4] / 2, z: c.cz + e[2], sx: e[3], sy: e[4], sz: e[5], hex: e[6], g: e[7] });
      }
    }

    /* 4) safety filter: distance from the course and height cap, box by box */
    var safe = [], nb, top, b;
    for (k = 0; k < boxes.length; k++) {
      b = boxes[k];
      nb = near(b.x, b.z);
      if (nb.d - 0.5 * Math.hypot(b.sx, b.sz) < SAFE_D) continue;
      top = b.y + b.sy / 2;
      if (top > lowY(b.x, b.z, nb.d + REACH_EXTRA) - LOW_GAP) continue;
      safe.push(b);
    }

    /* 5) two instanced meshes on one shared box geometry */
    var group = new T.Group();
    group.name = 'minecraft_l3';
    var geo = new T.BoxGeometry(1, 1, 1);
    var solidMat = new T.MeshLambertMaterial({ color: 0xffffff });
    var glowMat = new T.MeshBasicMaterial({ color: 0xffffff });
    var meshes = [], jr = prng(246813579), m4 = new T.Matrix4(), col = new T.Color();

    function makeMesh(glow, mat) {
      var sel = [], n, bx, im, r;
      for (n = 0; n < safe.length; n++) if (!!safe[n].g === glow) sel.push(safe[n]);
      if (!sel.length) return;
      im = new T.InstancedMesh(geo, mat, sel.length);
      for (n = 0; n < sel.length; n++) {
        bx = sel[n];
        m4.makeScale(bx.sx, bx.sy, bx.sz);
        m4.setPosition(bx.x, bx.y, bx.z);
        im.setMatrixAt(n, m4);
        col.setHex(bx.hex);
        if (!glow) { r = jr(); col.multiplyScalar(0.94 + 0.12 * r); }
        im.setColorAt(n, col);
      }
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.castShadow = false;
      im.receiveShadow = false;
      im.frustumCulled = false;
      group.add(im);
      meshes.push(im);
    }
    makeMesh(false, solidMat);
    makeMesh(true, glowMat);
    ctx.add(group);

    return function () {
      try { if (group.parent) group.parent.remove(group); } catch (e2) {}
      for (var q = 0; q < meshes.length; q++) { try { meshes[q].dispose(); } catch (e3) {} }
      try { geo.dispose(); } catch (e4) {}
      try { solidMat.dispose(); } catch (e5) {}
      try { glowMat.dispose(); } catch (e6) {}
    };
  }
})();
