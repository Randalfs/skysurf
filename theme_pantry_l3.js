/* DARK PANTRY - detail layer 3: THE SKYLINE. Perimeter pantry shelving on both sides of the indoor course, standing on the
   arena floor just in front of the arena walls (wall inner face 9000 lateral, theme_pantry_arena.js). Each unit is a
   2000 x 400 shelving bay, 1 to 7 shelves plus a top board (at most 8 boards in total), loaded with jars, tins, boxes and
   bottles; about one item in 14 is a glow jar that gives small warm points of light along the walls.
   Zone: the unit centre sits 8600 lateral from the track (back face 8800, front face 8400), every course point is at least
   7720 horizontal from the centre (6700 clear plus the 1020 footprint radius), and tops stay 700 under the lowest course
   point within 12000 horizontal reach. Up to 48 units are placed along the whole course, pairwise separated, and every
   unit is re-verified after placement. Fully static: no per-frame work, no lights, no shadows, no textures.
   Draw calls: 3 InstancedMeshes in one THREE.Group (solid boxes and solid cylinders share one MeshLambertMaterial with
   per-instance colours; glow jars use one MeshBasicMaterial). Everything is disposed on teardown. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'pantry') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('pantry l3', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var SEED = 7303, WALL_LAT = 8600, CLEAR = 6700, TOP_GAP = 700, REACH = 12000, FLOOR_DROP = 2500, FLOOR_LIFT = 2;
  var MAX_UNITS = 48, MAX_BOARDS = 8, MAX_H = 8200, MIN_H = 1500;
  var W = 2000, D = 400, POST_W = 110, POST_X = 945, BOARD_H = 60, BOARD_STEP = 900, BOARD_Y0 = 60, BACK_Z = -185, BACK_T = 30;
  var GOODS_X = [-660, -220, 220, 660], GLOW_ODDS = 1 / 14, EMPTY_ODDS = 1 / 8;
  var R = Math.hypot(1000, 200), SAFE_D = CLEAR + R, SEP = 2 * R + 150;
  var JAR_GLASS = [0x9aa89a, 0xc89a60, 0xc4602c, 0xe6d2b6], JAR_LID = [0x8a8a90, 0x5a5048];
  var TIN_COL = [0x8a8a90, 0xc4602c, 0xb09a6a], BOX_COL = [0xc89a60, 0x8a6a3c, 0xe6d2b6, 0xc4602c];
  var BOTTLE_COL = [0x3a4a34, 0x5a3a26];

  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function pick(rnd, arr) { return arr[Math.floor(rnd() * arr.length)]; }

  function build(ctx) {
    var T = ctx.THREE || window.THREE, path = ctx.path;
    if (!T || !path || path.length < 8 || !ctx.add) return null;
    var PL = path.length, PX = new Float64Array(PL), PY = new Float64Array(PL), PZ = new Float64Array(PL);
    var RX = new Float64Array(PL), RZ = new Float64Array(PL), minY = Infinity, k;
    for (k = 0; k < PL; k++) {
      var p = path[k].p, r = path[k].r, rx = r ? r[0] : 1, rz = r ? r[2] : 0, rl = Math.hypot(rx, rz);
      if (!(rl > 1e-9)) { rx = 1; rz = 0; rl = 1; }
      PX[k] = p[0]; PY[k] = p[1]; PZ[k] = p[2]; RX[k] = rx / rl; RZ[k] = rz / rl;
      if (p[1] < minY) minY = p[1];
    }
    var FLOOR_Y = minY - FLOOR_DROP, BASE_Y = FLOOR_Y + FLOOR_LIFT;

    /* nearest course point distance from (x,z), and the lowest course point within reach (Infinity if none) */
    function scan(x, z, reach) {
      var best = Infinity, lowY = Infinity, lim = reach * reach, q;
      for (q = 0; q < PL; q++) {
        var dx = x - PX[q], dz = z - PZ[q], d2 = dx * dx + dz * dz;
        if (d2 < best) best = d2;
        if (d2 < lim && PY[q] < lowY) lowY = PY[q];
      }
      return { d: Math.sqrt(best), lowY: lowY };
    }

    var units = [], rnd = prng(SEED), si, a, s, j;

    /* accept a unit anchored at path frame a on side s (-1 left, +1 right), or return null */
    function tryUnit(side, idx) {
      var cx = PX[idx] + side * RX[idx] * WALL_LAT, cz = PZ[idx] + side * RZ[idx] * WALL_LAT;
      var sc = scan(cx, cz, REACH);
      if (sc.d < SAFE_D) return null;
      var H = Math.min(sc.lowY - TOP_GAP - FLOOR_Y, MAX_H);
      if (!(H > 0)) return null;
      /* shelf count: tops at 120 + 900m, boards at 60 + 900k for k = 0..m (top board last), capped at MAX_BOARDS boards */
      var m = Math.min(MAX_BOARDS - 1, Math.floor((H - 120) / BOARD_STEP));
      var Hr = 120 + BOARD_STEP * m;
      if (Hr < MIN_H) return null;
      if (FLOOR_Y + Hr > sc.lowY - TOP_GAP) return null;
      for (j = 0; j < units.length; j++) {
        var dx = cx - units[j].x, dz = cz - units[j].z;
        if (dx * dx + dz * dz < SEP * SEP) return null;
      }
      /* local +z points from the wall toward the course; rotation.y = atan2(dx, dz) maps local z onto (dx, dz) */
      return { x: cx, z: cz, yaw: Math.atan2(-side * RX[idx], -side * RZ[idx]), H: Hr, m: m };
    }

    var STEP = Math.max(3, Math.round(PL / 40));
    for (si = 0; si < 2; si++) {
      s = si === 0 ? -1 : 1;
      for (a = si === 0 ? 4 : 4 + Math.floor(STEP / 2); a <= PL - 5 && units.length < MAX_UNITS; a += STEP) {
        var u = tryUnit(s, a);
        if (u) units.push(u);
      }
    }
    /* re-verify every accepted unit against the course before building anything */
    units = units.filter(function (un) {
      var sc = scan(un.x, un.z, REACH);
      return sc.d >= SAFE_D && FLOOR_Y + un.H <= sc.lowY - TOP_GAP;
    });
    if (!units.length) return null;

    var boxM = [], cylM = [], glowM = [], meshes = [];
    var U = new T.Matrix4(), LM = new T.Matrix4(), SM = new T.Matrix4(), WM = new T.Matrix4();
    /* one part: local translation * scale, premultiplied by the unit placement U (no scaling of the unit) */
    function part(out, x, y, z, sx, sy, sz, col) {
      LM.makeTranslation(x, y, z); SM.makeScale(sx, sy, sz); LM.multiply(SM);
      WM.multiplyMatrices(U, LM);
      out.push({ m: WM.clone(), c: col });
    }
    function jar(x, y, z, glow) {
      var r = 150 + rnd() * 40, h = 420 + rnd() * 220;
      if (glow) part(glowM, x, y, z, r, h, r, 0); else part(cylM, x, y, z, r, h, r, pick(rnd, JAR_GLASS));
      part(cylM, x, y + h, z, r * 0.85, 50, r * 0.85, pick(rnd, JAR_LID));
    }
    function tin(x, y, z) {
      var stack = rnd() < 0.5, h = stack ? 300 + rnd() * 60 : 300 + rnd() * 120;
      part(cylM, x, y, z, 170, h, 170, pick(rnd, TIN_COL));
      if (stack) part(cylM, x, y + h, z, 170, 300 + rnd() * 60, 170, pick(rnd, TIN_COL));
    }
    function bottle(x, y, z) {
      var c = pick(rnd, BOTTLE_COL);
      part(cylM, x, y, z, 100, 480, 100, c);
      part(cylM, x, y + 480, z, 40, 220, 40, c);
    }
    function box(x, y, z) {
      var h = 520 + rnd() * 180;
      part(boxM, x, y, z, 300, h, 180, pick(rnd, BOX_COL));
    }
    /* one goods slot on a board whose top surface is at y */
    function goods(x, y) {
      if (rnd() < EMPTY_ODDS) return;
      var gx = x + (rnd() * 2 - 1) * 60, gz = (rnd() * 2 - 1) * 8;
      if (rnd() < GLOW_ODDS) { jar(gx, y, gz, true); return; }
      var kind = Math.floor(rnd() * 4);
      if (kind === 0) jar(gx, y, gz, false);
      else if (kind === 1) tin(gx, y, gz);
      else if (kind === 2) box(gx, y, gz);
      else bottle(gx, y, gz);
    }

    for (k = 0; k < units.length; k++) {
      var un = units[k], b, g, by;
      U.makeRotationY(un.yaw); U.setPosition(un.x, BASE_Y, un.z);
      part(boxM, -POST_X, 0, 0, POST_W, un.H, D, 0x4a3626);
      part(boxM, POST_X, 0, 0, POST_W, un.H, D, 0x4a3626);
      part(boxM, 0, 0, BACK_Z, W, un.H, BACK_T, 0x3a2a1e);
      for (b = 0; b <= un.m; b++) {
        by = BOARD_Y0 + BOARD_STEP * b;
        part(boxM, 0, by, 0, W, BOARD_H, D, 0x6a5a48);
        if (b < un.m) for (g = 0; g < GOODS_X.length; g++) goods(GOODS_X[g], by + BOARD_H);
      }
    }

    var group = new T.Group();
    var geoBox = new T.BoxGeometry(1, 1, 1); geoBox.translate(0, 0.5, 0);
    var geoCyl = new T.CylinderGeometry(1, 1, 1, 10); geoCyl.translate(0, 0.5, 0);
    var matSolid = new T.MeshLambertMaterial({ color: 0xffffff });
    var matGlow = new T.MeshBasicMaterial({ color: new T.Color(0.95, 0.6, 0.26) });

    function addIM(geo, mat, lst, colored) {
      if (!lst.length) return;
      var im = new T.InstancedMesh(geo, mat, lst.length), col = new T.Color(), n;
      for (n = 0; n < lst.length; n++) {
        im.setMatrixAt(n, lst[n].m);
        if (colored) { col.setHex(lst[n].c); im.setColorAt(n, col); }
      }
      im.instanceMatrix.needsUpdate = true;
      if (colored && im.instanceColor) im.instanceColor.needsUpdate = true;
      im.computeBoundingSphere();
      im.castShadow = false; im.receiveShadow = false;
      group.add(im); meshes.push(im);
    }
    addIM(geoBox, matSolid, boxM, true);
    addIM(geoCyl, matSolid, cylM, true);
    addIM(geoCyl, matGlow, glowM, false);
    ctx.add(group);

    return function () {
      try { if (group.parent) group.parent.remove(group); } catch (e) {}
      for (var n = 0; n < meshes.length; n++) { try { meshes[n].dispose(); } catch (e) {} }
      try { geoBox.dispose(); } catch (e) {}
      try { geoCyl.dispose(); } catch (e) {}
      try { matSolid.dispose(); } catch (e) {}
      try { matGlow.dispose(); } catch (e) {}
      boxM.length = 0; cylM.length = 0; glowM.length = 0; meshes.length = 0; units.length = 0;
    };
  }
})();
