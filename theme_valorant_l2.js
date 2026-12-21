/* SKYSURF - valorant detail layer 2: right wall dressing. Wraps the base 'valorant' theme (theme_valorant.js) and
   adds, on the RIGHT wall only (side +1, along the path right vector), a honeycomb of hex tiles with glowing hex rims,
   vent rings with glowing cross bars, vertical conduits with glow collars, balconies with a glow rail and equipment
   blocks, and rows of slit lights.
   ZONE: lateral 7400..8700 from the path frame (side +1), vertical band (local path y - 2200) .. (local path y + 2200).
   Every slot keeps the whole cluster >= 7000 horizontal from EVERY path point (checked per piece, not only at the
   anchor), so nothing enters the flight space or sits between the camera and the track. Pieces are placed on slots
   taken every 8 path frames from index 11 to PL - 6; a slot is skipped when its anchor (lateral 8300) is < 7000 from any
   course point. Deterministic prng (seed 5527), no Math.random.
   Six InstancedMeshes in total (solid hex, glow hex rim, solid vent ring, solid pipe, solid box, glow box), one
   THREE.Group, no shadows, no textures, no per-frame work, no userData.noClear (TrackClear may still hide anything).
   Teardown removes the group and disposes every geometry, material and InstancedMesh created here. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'valorant') base = list[i];
  if (!base || base.__valL2) return;
  base.__valL2 = true;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('valorant l2', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var SIDE = 1, SEED = 5527;
  var SAFE = 7000, SAFE2 = SAFE * SAFE;
  var LAT_MIN = 7400, LAT_MAX = 8700, BAND = 2200;
  var ANCHOR = 8300, FIRST = 11, STEP = 8, TAIL = 6;
  var WH = [0.88, 0.94, 0.94], TL = [0.08, 0.50, 0.52], DK = [0.04, 0.10, 0.13], SL = [0.14, 0.22, 0.27], CR = [0.80, 0.07, 0.18];
  var GT = [0.5, 3.2, 3.0], GC = [3.0, 0.35, 0.7], SLIT = [1.6, 2.2, 2.1];
  var OFF = [[0, 0], [0, 660], [0, -660], [572, 330], [572, -330], [-572, 330], [-572, -330], [0, 1320]];
  var SLITA = [-330, -110, 110, 330];

  function build(ctx) {
    var T = ctx.THREE || window.THREE, PATH = ctx.path || [], PL = PATH.length;
    if (!T || PL < 20 || !ctx.add) return null;
    var i, q, j, a, PX = [], PZ = [];
    for (q = 0; q < PL; q++) { PX.push(PATH[q].p[0]); PZ.push(PATH[q].p[2]); }

    var seed = SEED >>> 0;
    function rnd() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }

    /* true when (x,z) is at least SAFE horizontally from every course point */
    function clearOK(x, z) {
      for (var c = 0; c < PL; c++) { var dx = PX[c] - x, dz = PZ[c] - z; if (dx * dx + dz * dz < SAFE2) return false; }
      return true;
    }

    /* geometry (created once, disposed on teardown) and materials */
    var hexTile = new T.CylinderGeometry(1, 1, 1, 6); hexTile.rotateX(Math.PI / 2);
    var hexRing = new T.TorusGeometry(1, 0.035, 4, 6);
    var ventRing = new T.TorusGeometry(1, 0.06, 6, 24);
    var boxG = new T.BoxGeometry(1, 1, 1);
    var pipeG = new T.CylinderGeometry(1, 1, 1, 6);
    var solidMat = new T.MeshLambertMaterial({ color: 0xffffff, flatShading: true });
    var glowMat = new T.MeshBasicMaterial({ color: 0xffffff });

    /* collected instance records, 10 numbers each: x,y,z,yaw,sx,sy,sz,r,g,b */
    function bucket(geo, mat) { return { geo: geo, mat: mat, items: [] }; }
    var bHex = bucket(hexTile, solidMat), bRing = bucket(hexRing, glowMat), bVent = bucket(ventRing, solidMat);
    var bPipe = bucket(pipeG, solidMat), bBox = bucket(boxG, solidMat), bGlow = bucket(boxG, glowMat);

    var S = null;
    /* place one piece at (L lateral, A along track, H height) of the current slot; ext = [hL, hA, hH] bounding half sizes */
    function put(bk, L, A, H, ext, sc, c) {
      var s = S, wx = s.x0 + s.r0 * L + s.f0 * A, wz = s.z0 + s.r2 * L + s.f2 * A, wy = s.y0 + H;
      if (L - ext[0] < LAT_MIN || L + ext[0] > LAT_MAX) return;
      if (wy - ext[2] < s.y0 - BAND || wy + ext[2] > s.y0 + BAND) return;
      if (!clearOK(wx, wz)) return;
      bk.items.push(wx, wy, wz, s.yaw, sc[0], sc[1], sc[2], c[0], c[1], c[2]);
    }
    function pickTile() {
      var u = rnd();
      if (u < 1 / 12) return CR;
      if (u < 1 / 12 + 1 / 8) return WH;
      if (u < 1 / 12 + 1 / 8 + 1 / 5) return TL;
      return rnd() < 0.6 ? SL : DK;
    }
    function pickEquip() {
      var u = rnd();
      return u < 0.4 ? TL : (u < 0.8 ? SL : CR);
    }

    /* ---------- slots along the course ---------- */
    var kept = 0;
    for (i = FIRST; i <= PL - TAIL; i += STEP) {
      var sp = PATH[i], r0 = sp.r[0], r2 = sp.r[2], rl = Math.sqrt(r0 * r0 + r2 * r2) || 1;
      r0 /= rl; r2 /= rl;
      var ax = sp.p[0] + r0 * SIDE * ANCHOR, az = sp.p[2] + r2 * SIDE * ANCHOR, minD2 = 1e30;
      for (q = 0; q < PL; q++) {
        var ddx = PX[q] - ax, ddz = PZ[q] - az, d2 = ddx * ddx + ddz * ddz;
        if (d2 < minD2) minD2 = d2;
      }
      if (minD2 < SAFE2) continue;
      var k = kept++;
      S = { x0: sp.p[0], y0: sp.p[1], z0: sp.p[2], r0: r0, r2: r2, f0: sp.f[0], f2: sp.f[2], yaw: Math.atan2(r0, r2) };

      /* honeycomb cluster: 5 to 8 of the 8 offsets, shifted by -700..+500 in height; every 4th slot swaps the centre tile for a vent */
      var idx = [0, 1, 2, 3, 4, 5, 6, 7], m, tmp;
      for (j = 7; j > 0; j--) { m = Math.floor(rnd() * (j + 1)); tmp = idx[j]; idx[j] = idx[m]; idx[m] = tmp; }
      var n = 5 + Math.floor(rnd() * 4), shift = -700 + rnd() * 1200, vent = (k % 4 === 0);
      for (j = 0; j < n; j++) {
        var o = OFF[idx[j]];
        if (vent && o[0] === 0 && o[1] === 0) continue;
        var H = o[1] + shift, L = 8580 - rnd() * 90;
        put(bHex, L, o[0], H, [35, 380, 380], [380, 380, 70], pickTile());
        if (rnd() < 1 / 3) put(bRing, L - 50, o[0], H, [14, 390, 390], [390, 390, 390], rnd() < 0.2 ? GC : GT);
      }
      if (vent) {
        put(bVent, 8520, 0, 200, [40, 657, 657], [620, 620, 620], WH);
        put(bHex, 8500, 0, 200, [15, 600, 600], [600, 600, 30], DK);
        put(bGlow, 8500, 0, 200, [11, 575, 11], [1150, 22, 22], GT);
        put(bGlow, 8500, 0, 200, [11, 11, 575], [22, 1150, 22], GT);
      }

      /* conduits: two vertical pipes at A = +-640, each with one glow collar at a random height */
      var pc = (k % 3 === 0) ? TL : DK, sg;
      for (sg = -1; sg <= 1; sg += 2) {
        put(bPipe, 8640, sg * 640, 0, [45, 45, 2100], [45, 4200, 45], pc);
        put(bGlow, 8640, sg * 640, -1500 + rnd() * 3000, [55, 55, 15], [110, 30, 110], GT);
      }

      /* balcony every 3rd slot: deck, two brackets, glow rail with three posts, one or two equipment blocks */
      if (k % 3 === 0) {
        put(bBox, 8240, 0, -1500, [380, 600, 40], [1200, 80, 760], WH);
        put(bBox, 8370, -450, -1790, [250, 40, 250], [80, 500, 500], SL);
        put(bBox, 8370, 450, -1790, [250, 40, 250], [80, 500, 500], SL);
        put(bGlow, 7870, 0, -1340, [10, 600, 10], [1200, 20, 20], (k % 9 === 0) ? GC : GT);
        put(bBox, 7870, -500, -1400, [10, 10, 70], [20, 140, 20], DK);
        put(bBox, 7870, 0, -1400, [10, 10, 70], [20, 140, 20], DK);
        put(bBox, 7870, 500, -1400, [10, 10, 70], [20, 140, 20], DK);
        var nb = 1 + Math.floor(rnd() * 2), e;
        for (e = 0; e < nb; e++) {
          var bw = 200 + rnd() * 120, bh = 160 + rnd() * 140, bd = 180 + rnd() * 80;
          var bL = 8240 + (rnd() - 0.5) * 120, bA = (e ? 250 : -250) + (rnd() - 0.5) * 100;
          put(bBox, bL, bA, -1460 + bh / 2, [bd / 2, bw / 2, bh / 2], [bw, bh, bd], pickEquip());
        }
      }

      /* slit lights every 2nd slot: a row of four small glow windows at one random height */
      if (k % 2 === 0) {
        var sh = 1500 + rnd() * 500, w;
        for (w = 0; w < 4; w++) put(bGlow, 8660, SLITA[w], sh, [10, 75, 18], [150, 36, 20], SLIT);
      }
    }

    /* ---------- build the instanced meshes (one per bucket, six draw calls) ---------- */
    var group = new T.Group();
    group.matrixAutoUpdate = false;
    var dummy = new T.Object3D(), tc = new T.Color(), ims = [];
    function fill(bk) {
      var it = bk.items, cnt = it.length / 10, u, o, im;
      if (!cnt) return;
      im = new T.InstancedMesh(bk.geo, bk.mat, cnt);
      for (u = 0; u < cnt; u++) {
        o = u * 10;
        dummy.position.set(it[o], it[o + 1], it[o + 2]);
        dummy.rotation.set(0, it[o + 3], 0);
        dummy.scale.set(it[o + 4], it[o + 5], it[o + 6]);
        dummy.updateMatrix();
        im.setMatrixAt(u, dummy.matrix);
        tc.setRGB(it[o + 7], it[o + 8], it[o + 9]);
        im.setColorAt(u, tc);
      }
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.computeBoundingSphere();
      im.castShadow = false; im.receiveShadow = false;
      im.matrixAutoUpdate = false;
      group.add(im); ims.push(im);
      bk.items = null;
    }
    fill(bHex); fill(bRing); fill(bVent); fill(bPipe); fill(bBox); fill(bGlow);
    ctx.add(group);

    return function () {
      try { if (group.parent) group.parent.remove(group); } catch (e) {}
      for (var u = 0; u < ims.length; u++) { try { ims[u].dispose(); } catch (e) {} }
      var gs = [hexTile, hexRing, ventRing, pipeG, boxG];
      for (var g = 0; g < gs.length; g++) { try { gs[g].dispose(); } catch (e) {} }
      try { solidMat.dispose(); } catch (e) {}
      try { glowMat.dispose(); } catch (e) {}
      ims.length = 0;
    };
  }
})();
