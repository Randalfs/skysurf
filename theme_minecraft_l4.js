/* MINECRAFT - detail layer 4: high sky features seen from far away.
   Wraps the base 'minecraft' theme (theme_minecraft.js) and adds three kinds of block sky features in one InstancedMesh:
   CLOUD BANKS (stepped block slabs), SKY ISLANDS (grass/dirt/stone block islands with a pond, trees, a waterfall and
   hanging boulders) and two-block RAINBOWS (seven colour bands in a 4600 wide arch, each with a small cloud at its feet).
   Every feature sits 19000-26000 sideways from the course (plan distance to the nearest course point 21000-23000) and
   high above it: base altitude is at least 4500 over the highest course point within reach. A safety filter drops any
   box that leaves the plan zone 17500-26500 or dips under the vertical rule, so nothing enters the flight space.
   Randomness uses a fixed-seed LCG, so every multiplayer client builds the same sky.
   One InstancedMesh, one geometry, one material, one group. No shadows, no textures, no per-frame code. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'minecraft') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('minecraft l4', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  /* scales brightness under the theme's strong sun: the material colour multiplies every per-instance colour */
  var TUNE = 0xb4b4b4;
  var FOG = 0x99c9ff;
  var SLOTS = 36, LAT0 = 19000, LAT1 = 26000, LAT_STEP = 250;
  var ZONE_LO = 17500, ZONE_HI = 26500, NEAR_LO = 21000, NEAR_HI = 23000, SEP = 5200;
  var SQ = 2400, VGAP = 4500, REACH_ADD = 6000, SEED = 4417;
  var BANDS = [0xff4d4d, 0xff9a3c, 0xffe14d, 0x5fd35f, 0x4da6ff, 0x5f6bff, 0xb06bff];

  function prng(seed) {
    var s = seed >>> 0;
    return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  }

  /* mixes each sRGB byte of hex toward the fog colour by t */
  function haze(hex, t) {
    var out = 0, sh, c, f, v;
    for (sh = 16; sh >= 0; sh -= 8) {
      c = (hex >> sh) & 255;
      f = (FOG >> sh) & 255;
      v = Math.round(c + (f - c) * t);
      out = out * 256 + v;
    }
    return out;
  }

  function build(ctx) {
    var T = ctx.THREE || window.THREE, path = ctx.path, NP, PX, PY, PZ, RX, RZ, i;
    if (!T || !path || !ctx.add) return null;
    NP = path.length;
    if (NP < 8) return null;
    PX = new Float64Array(NP); PY = new Float64Array(NP); PZ = new Float64Array(NP);
    RX = new Float64Array(NP); RZ = new Float64Array(NP);
    for (i = 0; i < NP; i++) {
      var pt = path[i], rx = pt.r ? pt.r[0] : 1, rz = pt.r ? pt.r[2] : 0, h = Math.hypot(rx, rz);
      PX[i] = pt.p[0]; PY[i] = pt.p[1]; PZ[i] = pt.p[2];
      if (h > 1e-9) { RX[i] = rx / h; RZ[i] = rz / h; } else { RX[i] = 1; RZ[i] = 0; }
    }

    /* nearest course point (horizontal) */
    function near(x, z) {
      var best = Infinity, bi = 0, j, dx, dz, d;
      for (j = 0; j < NP; j++) {
        dx = PX[j] - x; dz = PZ[j] - z; d = dx * dx + dz * dz;
        if (d < best) { best = d; bi = j; }
      }
      return { d: Math.sqrt(best), i: bi };
    }
    /* highest course point within horizontal reach of (x, z) */
    function highY(x, z, reach) {
      var hi = -Infinity, j, dx, dz, r2 = reach * reach;
      for (j = 0; j < NP; j++) {
        dx = PX[j] - x; dz = PZ[j] - z;
        if (dx * dx + dz * dz < r2 && PY[j] > hi) hi = PY[j];
      }
      return hi;
    }

    var rnd = prng(SEED);
    var boxes = [];
    var centres = [];

    function push(cx, cy, cz, sx, sy, sz, hex) { boxes.push([cx, cy, cz, sx, sy, sz, hex]); }
    /* keeps a box's centre so its whole footprint stays inside the feature's +-SQ square */
    function clampOff(v, s) { var lim = SQ - s / 2; return v < -lim ? -lim : (v > lim ? lim : v); }
    /* one box at feature centre (fx, fz) plus offset (ox, oz), absolute height cy */
    function piece(fx, fz, cy, ox, oz, sx, sy, sz, hex) {
      push(fx + clampOff(ox, sx), cy, fz + clampOff(oz, sz), sx, sy, sz, hex);
    }
    function dims(longX, l, w) { return longX ? [l, w] : [w, l]; }

    /* A) cloud bank: shaded stepped slabs, a lighter middle layer and white puffs on top */
    function cloudBank(fx, fz, baseY) {
      var longX = rnd() < 0.5, nb = 2 + Math.floor(rnd() * 2), nm = 2 + Math.floor(rnd() * 2), np = 1 + Math.floor(rnd() * 3);
      var L = 2600 + rnd() * 2000, W = 1600 + rnd() * 1600, j, s, along, across, pl, pw;
      var cBot = haze(0xd4e2f6, 0.25), cMid = haze(0xeef4ff, 0.15);
      if (nb + nm + np < 6) np = 6 - nb - nm;
      for (j = 0; j < nb; j++) {
        s = dims(longX, L, W);
        along = (j - (nb - 1) / 2) * L * 0.35 + (rnd() - 0.5) * 300;
        across = (rnd() - 0.5) * 400;
        piece(fx, fz, baseY + 225, longX ? along : across, longX ? across : along, s[0], 450, s[1], cBot);
      }
      for (j = 0; j < nm; j++) {
        s = dims(longX, L * 0.7, W * 0.7);
        along = (j - (nm - 1) / 2) * L * 0.7 * 0.35 + (rnd() - 0.5) * 200;
        across = (rnd() - 0.5) * 200;
        piece(fx, fz, baseY + 650, longX ? along : across, longX ? across : along, s[0], 400, s[1], cMid);
      }
      for (j = 0; j < np; j++) {
        pl = 900 + rnd() * 700; pw = 900 + rnd() * 500;
        piece(fx, fz, baseY + 1050, (rnd() - 0.5) * 800, (rnd() - 0.5) * 800, pl, 400, pw, 0xffffff);
      }
    }

    /* small cloud used at the feet of a rainbow: three white slabs, the bottom one 1200 wide */
    function smallCloud(fx, fz, baseY, ox, oz) {
      var longX = rnd() < 0.5, s;
      s = dims(longX, 1200, 800);
      piece(fx, fz, baseY + 150, ox, oz, s[0], 300, s[1], haze(0xd4e2f6, 0.25));
      s = dims(longX, 900, 600);
      piece(fx, fz, baseY + 430, ox + (rnd() - 0.5) * 100, oz + (rnd() - 0.5) * 100, s[0], 260, s[1], 0xffffff);
      s = dims(longX, 600, 450);
      piece(fx, fz, baseY + 690, ox + (rnd() - 0.5) * 100, oz + (rnd() - 0.5) * 100, s[0], 260, s[1], 0xffffff);
    }

    /* B) sky island: block grass top, dirt, hanging stone steps, pond, waterfall, trees and boulders */
    function skyIsland(fx, fz, baseY) {
      var cGrass = haze(0x6fbf3a, 0.35), cStep = haze(0x78c843, 0.35), cDirt = haze(0x8a5a34, 0.35);
      var cStoneA = haze(0x7d8794, 0.35), cStoneB = haze(0x6b7585, 0.35), cWater = haze(0x4282ee, 0.35);
      var cLight = haze(0x70b0fc, 0.35), cBark = haze(0x7a4a24, 0.35);
      var cLeafA = haze(0x3fb950, 0.35), cLeafB = haze(0x3a8a22, 0.35);
      var steps = [2000, 1400, 800, 400], stepY = [3450, 2950, 2450, 1950];
      var trees = [[-1000, -950], [-950, 850], [900, -950]], nt = 2 + Math.floor(rnd() * 2), t, n, bx, bz, bs, gap, leaf;
      /* grass top at baseY + 4200 (slab 4000..4200), dirt 3700..4000 */
      piece(fx, fz, baseY + 4100, 0, 0, 3000, 200, 3000, cGrass);
      piece(fx, fz, baseY + 4300, 0, 0, 1600, 200, 1600, cStep);
      piece(fx, fz, baseY + 3850, 0, 0, 2600, 300, 2600, cDirt);
      for (n = 0; n < steps.length; n++) piece(fx, fz, baseY + stepY[n], 0, 0, steps[n], 500, steps[n], n % 2 ? cStoneB : cStoneA);
      /* pond at the grass edge, waterfall dropping from it (top 4220, bottom 720), and a lighter streak beside it */
      piece(fx, fz, baseY + 4220, 1150, 0, 700, 40, 700, cWater);
      piece(fx, fz, baseY + 2470, 1150, 0, 250, 3500, 100, cWater);
      piece(fx, fz, baseY + 2470, 1360, 0, 100, 3500, 60, cLight);
      for (t = 0; t < nt; t++) {
        leaf = t % 2 ? cLeafB : cLeafA;
        piece(fx, fz, baseY + 4600, trees[t][0], trees[t][1], 250, 800, 250, cBark);
        piece(fx, fz, baseY + 5250, trees[t][0], trees[t][1], 1000, 500, 1000, leaf);
        piece(fx, fz, baseY + 5650, trees[t][0], trees[t][1], 600, 300, 600, leaf);
      }
      /* three detached boulders hanging 300-700 below the underside (underside at baseY + 1700) */
      var bouldersAt = [[-600, -300], [300, 600], [700, -700]];
      for (n = 0; n < 3; n++) {
        bs = 300 + rnd() * 200; gap = 300 + rnd() * 400;
        bx = bouldersAt[n][0]; bz = bouldersAt[n][1];
        piece(fx, fz, baseY + 1700 - gap - bs / 2, bx, bz, bs, bs, bs, n % 2 ? cStoneA : cStoneB);
      }
    }

    /* C) rainbow: seven colour bands of blocks in a 4600 wide arch, spanning across the course direction */
    function rainbow(fx, fz, baseY, ni) {
      var dx = PX[ni] - fx, dz = PZ[ni] - fz, spanX = Math.abs(dx) <= Math.abs(dz);
      var s, t, b, rb, off, y, col, sx, sz, sgn;
      for (s = 0; s < 15; s++) {
        t = Math.PI * (s + 0.5) / 15;
        for (b = 0; b < 7; b++) {
          rb = 2300 - b * 130;
          off = Math.cos(t) * rb;
          y = baseY + 200 + Math.sin(t) * rb;
          col = haze(BANDS[b], 0.4);
          if (spanX) piece(fx, fz, y, off, 0, 340, 130, 200, col);
          else piece(fx, fz, y, 0, off, 200, 130, 340, col);
        }
      }
      /* small cloud at each foot, pulled inside the square */
      for (sgn = -1; sgn <= 1; sgn += 2) {
        if (spanX) smallCloud(fx, fz, baseY, sgn * 1600, 0);
        else smallCloud(fx, fz, baseY, 0, sgn * 1600);
      }
    }

    /* placement: 36 slots, one per stretch of course, each marched outward until it reaches the 21000-23000 band */
    function tooClose(x, z) {
      var c, dx, dz;
      for (c = 0; c < centres.length; c++) {
        dx = centres[c][0] - x; dz = centres[c][1] - z;
        if (Math.sqrt(dx * dx + dz * dz) < SEP) return true;
      }
      return false;
    }
    var k, i0, side0, tries, sd, lat, x, z, n, placed, baseY, sideWay;
    for (k = 0; k < SLOTS; k++) {
      i0 = Math.floor((k + 0.5) / SLOTS * NP);
      side0 = (k % 2) ? 1 : -1;
      placed = null;
      for (tries = 0; tries < 2 && !placed; tries++) {
        sd = tries === 0 ? side0 : -side0;
        for (lat = LAT0; lat <= LAT1 && !placed; lat += LAT_STEP) {
          x = PX[i0] + sd * RX[i0] * lat;
          z = PZ[i0] + sd * RZ[i0] * lat;
          n = near(x, z);
          if (n.d < NEAR_LO || n.d > NEAR_HI) continue;
          if (tooClose(x, z)) continue;
          placed = { x: x, z: z, n: n };
        }
      }
      if (!placed) continue;
      centres.push([placed.x, placed.z]);
      baseY = highY(placed.x, placed.z, placed.n.d + REACH_ADD) + VGAP + rnd() * 3500;
      sideWay = placed.n.i;
      if (k === 9 || k === 27) rainbow(placed.x, placed.z, baseY, sideWay);
      else if (k % 3 === 2) skyIsland(placed.x, placed.z, baseY);
      else cloudBank(placed.x, placed.z, baseY);
    }

    /* safety filter: plan-view zone and vertical rule for every box, dropping any that fail */
    var kept = [], b2, nn, half, bottom;
    for (i = 0; i < boxes.length; i++) {
      b2 = boxes[i];
      nn = near(b2[0], b2[2]);
      half = 0.5 * Math.hypot(b2[3], b2[5]);
      if (nn.d - half < ZONE_LO || nn.d + half > ZONE_HI) continue;
      bottom = b2[1] - b2[4] / 2;
      if (bottom < highY(b2[0], b2[2], nn.d + REACH_ADD) + VGAP) continue;
      kept.push(b2);
    }
    if (kept.length === 0) return null;

    /* one instanced mesh for everything */
    var geo = new T.BoxGeometry(1, 1, 1);
    var mat = new T.MeshLambertMaterial({ color: TUNE, fog: false });
    var mesh = new T.InstancedMesh(geo, mat, kept.length);
    var M = new T.Matrix4(), C = new T.Color(), b;
    for (i = 0; i < kept.length; i++) {
      b = kept[i];
      M.makeScale(b[3], b[4], b[5]);
      M.setPosition(b[0], b[1], b[2]);
      mesh.setMatrixAt(i, M);
      C.setHex(b[6]);
      mesh.setColorAt(i, C);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.castShadow = false;
    mesh.receiveShadow = false;
    mesh.frustumCulled = false;

    var group = new T.Group();
    group.name = 'minecraft_l4';
    group.add(mesh);
    ctx.add(group);

    return function () {
      if (group.parent) group.parent.remove(group);
      geo.dispose();
      mat.dispose();
      if (typeof mesh.dispose === 'function') mesh.dispose();
    };
  }
})();
