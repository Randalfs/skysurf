/* DARK PANTRY - detail layer 2: floor landmarks on the RIGHT side of the course (dry goods and bakery set pieces).
   Wraps the base 'pantry' theme (theme_pantry.js) and stands six set pieces on the arena floor (FLOOR_Y = lowest path y - 2500,
   same as theme_pantry_arena.js): flour sack pile, crate pyramid, cereal-box dominoes, cheese wheel stack, sugar cube stack with
   a rolling pin, and a bread crock with baguettes. Pieces are placed from ctx.path on every apply, sideways to the right only,
   at most 26 of them; a short piece gets a crate plinth under it. Ten crumbs scatter round every piece without a plinth.
   Clearance: every piece clears every course point by 2500 units plus its footprint, and every top sits 700 units under the lowest
   course point within 5600 units horizontal. Zone: the floor to the right of the course, between the track clearance and 6400.
   Draw calls: at most four InstancedMesh (unit box, unit cylinder, unit cone, unit sphere), one shared MeshLambertMaterial with
   per-instance colours, one THREE.Group. Fully static: no shadows, no lights, no textures, no per-frame work.
   Teardown removes the group and disposes the meshes, geometries and material. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'pantry') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('pantry l2', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var SIDE = 1, STEP_MIN = 4, FLOOR_DROP = 2500, TRACK_CLEAR = 2500, GAP_LOW = 700, REACH = 5600, MAXD = 6400;
  var MAX_PIECES = 26, LIFT = 2, LAT_OFFS = [4300, 5100, 3700, 5800], SEED = 7202;
  var BOX = 0, CYL = 1, CONE = 2, SPH = 3;
  /* unit primitive bounds in unit space: [half x/z extent, min y, max y, half z extent] */
  var BB = [[0.5, 0, 1, 0.5], [1, 0, 1, 1], [1, 0, 1, 1], [1, -1, 1, 1]];
  /* palette from theme_pantry.js only */
  var WOOD_DARK = 0x4a3626, WOOD_MID = 0x6a4c2a, WOOD_A = 0x8a6a3c, WOOD_B = 0x6a5a48;
  var CREAM_A = 0xe6d2b6, CREAM_B = 0xe0d0c0, CREAM_C = 0xcfc3a4, CREAM_D = 0xb09a6a;
  var AMBER_A = 0xc89a60, AMBER_B = 0xa88450, RUST = 0xc4602c;
  var CRUMB = [0xa88450, 0x8a6a3c, 0xcfc3a4, 0x6a4c2a];

  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  function build(ctx) {
    var T = ctx.THREE || window.THREE, path = ctx.path;
    if (!T || !path || path.length < 8 || !ctx.add) return null;
    var PL = path.length, PX = new Float64Array(PL), PY = new Float64Array(PL), PZ = new Float64Array(PL);
    var RX = new Float64Array(PL), RZ = new Float64Array(PL), q, minY = Infinity;
    for (q = 0; q < PL; q++) {
      var pp = path[q].p, rr = path[q].r || [1, 0, 0], rl = Math.sqrt(rr[0] * rr[0] + rr[2] * rr[2]);
      PX[q] = pp[0]; PY[q] = pp[1]; PZ[q] = pp[2];
      RX[q] = rl > 1e-9 ? rr[0] / rl : 1; RZ[q] = rl > 1e-9 ? rr[2] / rl : 0;
      if (pp[1] < minY) minY = pp[1];
    }
    var FLOOR_Y = minY - FLOOR_DROP, BASE_Y = FLOOR_Y + LIFT;
    var rnd = prng(SEED), QI = new T.Quaternion(), ims = [], geos = [], mats = [], colCache = {};
    var group = new T.Group();
    var lists = [[], [], [], []];

    function qE(rx, ry, rz) { return new T.Quaternion().setFromEuler(new T.Euler(rx || 0, ry || 0, rz || 0, 'XYZ')); }
    function mkM(px, py, pz, qq, sx, sy, sz) {
      var m = new T.Matrix4();
      m.compose(new T.Vector3(px, py, pz), qq, new T.Vector3(sx, sy, sz));
      return m;
    }
    /* transform with no scale, used as a parent frame for parts */
    function fr(px, py, pz, rx, ry, rz) { return mkM(px, py, pz, qE(rx, ry, rz), 1, 1, 1); }
    /* one primitive in piece-local space; parent (optional) is a frame matrix */
    function part(L, k, parent, px, py, pz, qq, sx, sy, sz, col) {
      var lm = mkM(px, py, pz, qq, sx, sy, sz);
      L.push({ k: k, m: parent ? parent.clone().multiply(lm) : lm, c: col });
    }
    /* piece height and footprint radius measured from the transformed bounds of every primitive */
    function measure(L) {
      var H = 0, R = 0, n, sx, sy, sz, v = new T.Vector3(), bb, ys;
      for (n = 0; n < L.length; n++) {
        bb = BB[L[n].k]; ys = [bb[1], bb[2]];
        for (sx = -1; sx <= 1; sx += 2) for (sy = 0; sy < 2; sy++) for (sz = -1; sz <= 1; sz += 2) {
          v.set(sx * bb[0], ys[sy], sz * bb[3]).applyMatrix4(L[n].m);
          if (v.y > H) H = v.y;
          var rh = Math.sqrt(v.x * v.x + v.z * v.z);
          if (rh > R) R = rh;
        }
      }
      return { parts: L, H: H, R: R };
    }

    /* nearest course point to (x,z) plus the lowest course point within reach */
    function scan(x, z, reach) {
      var best = Infinity, bi = 0, low = Infinity, lim = reach * reach, j;
      for (j = 0; j < PL; j++) {
        var dx = x - PX[j], dz = z - PZ[j], d2 = dx * dx + dz * dz;
        if (d2 < best) { best = d2; bi = j; }
        if (d2 < lim && PY[j] < low) low = PY[j];
      }
      return { d: Math.sqrt(best), i: bi, lowY: low };
    }
    function sideOf(x, z, j) {
      var s = (x - PX[j]) * RX[j] + (z - PZ[j]) * RZ[j];
      return s > 0 ? 1 : (s < 0 ? -1 : 0);
    }
    /* lowest course point within reach; falls back to the global low when nothing is in reach */
    function ceilingOf(sc) { return isFinite(sc.lowY) ? sc.lowY : minY; }
    /* the clearance rules: sideways clearance, side, and top under the ceiling */
    function valid(x, z, R, top) {
      var sc = scan(x, z, REACH);
      return sc.d >= TRACK_CLEAR + R + 150 && sc.d + R <= MAXD && sideOf(x, z, sc.i) === SIDE && top <= ceilingOf(sc) - GAP_LOW;
    }

    /* ---- catalogue: six set pieces in piece-local units, base at y = 0, centred on x/z = 0 ---- */
    function pieceSacks() {
      var L = [], rows = [
        { y: 182, xs: [-280, 0, 280], zs: [0, 0, 0] },
        { y: 442, xs: [-140, 140], zs: [60, 60] },
        { y: 702, xs: [0], zs: [0] }
      ], r, n, col, yaw, x, y, z;
      for (r = 0; r < rows.length; r++) for (n = 0; n < rows[r].xs.length; n++) {
        x = rows[r].xs[n]; y = rows[r].y; z = rows[r].zs[n];
        col = (r + n) % 2 ? CREAM_D : CREAM_C;
        yaw = rnd() * 2 * Math.PI;
        part(L, SPH, null, x, y, z, qE(0, yaw, 0), 330, 181.5, 231, col);
        part(L, CONE, null, x, y + 150, z, qE((rnd() - 0.5) * 0.3, yaw, (rnd() - 0.5) * 0.3), 70, 140, 70, CREAM_D);
      }
      return measure(L);
    }
    function pieceCrates() {
      var L = [], CR = [WOOD_MID, WOOD_A, WOOD_B], rows = [
        { y: 0, xs: [-430, 0, 430] }, { y: 420, xs: [-215, 215] }, { y: 840, xs: [0] }
      ], r, n, yaw, f, topY = 840 + 420, offs = [[-90, -90], [90, -90], [-90, 90], [90, 90]];
      for (r = 0; r < rows.length; r++) for (n = 0; n < rows[r].xs.length; n++) {
        yaw = (rnd() - 0.5) * 0.2;
        part(L, BOX, fr(rows[r].xs[n], rows[r].y, 0, 0, yaw, 0), 0, 0, 0, QI, 420, 420, 420, CR[(r * 3 + n) % 3]);
      }
      for (f = 0; f < 4; f++) part(L, SPH, null, offs[f][0], topY + 40, offs[f][1], QI, 110, 110, 110, f % 2 ? AMBER_A : RUST);
      return measure(L);
    }
    function pieceDominoes() {
      var L = [], COLS = [RUST, AMBER_A, CREAM_A, WOOD_A, RUST], PANEL = [CREAM_A, WOOD_DARK, WOOD_DARK, CREAM_A, CREAM_A];
      var n, x, z, rz, f;
      for (n = 0; n < 5; n++) {
        x = (n - 2) * 340; z = -((n - 2) * (n - 2)) * 40;
        rz = n === 3 ? -0.3 : (n === 4 ? 0.3 : 0);
        f = fr(x, 0, z, 0, 0, rz);
        part(L, BOX, f, 0, 0, 0, QI, 300, 900, 90, COLS[n]);
        part(L, BOX, f, 0, 300, 52, QI, 220, 420, 14, PANEL[n]);
      }
      return measure(L);
    }
    function pieceCheese() {
      var L = [], RAD = [480, 420, 360], k3, r;
      for (k3 = 0; k3 < 3; k3++) {
        r = RAD[k3];
        part(L, CYL, null, 0, k3 * 300, 0, QI, r, 300, r, AMBER_A);
        part(L, CYL, null, 0, k3 * 300 + 125, 0, QI, r + 18, 50, r + 18, WOOD_A);
      }
      part(L, BOX, null, 540, 0, 0, qE(0, Math.PI / 4, 0), 250, 260, 250, AMBER_A);
      return measure(L);
    }
    function pieceSugar() {
      var L = [], l, rr, cc, yaw, ang = 0.611, pinFrame;
      for (l = 0; l < 2; l++) for (rr = 0; rr < 3; rr++) for (cc = 0; cc < 3; cc++) {
        if (l === 1 && ((rr === 0 && cc === 0) || (rr === 2 && cc === 1))) continue;
        yaw = (l === 0 && rr === 1 && cc === 2) ? 0.5 : 0;
        part(L, BOX, fr((cc - 1) * 270, l * 260, (rr - 1) * 270, 0, yaw, 0), 0, 0, 0, QI, 260, 260, 260, CREAM_A);
      }
      /* pin axis at 55 degrees from horizontal, rising toward +x; its centre rests near the top of the stack */
      pinFrame = fr(-545, -66, 0, 0, 0, -ang);
      part(L, CYL, pinFrame, 0, 0, 0, QI, 110, 1900, 110, CREAM_D);
      part(L, CYL, pinFrame, 0, -300, 0, QI, 60, 300, 60, WOOD_A);
      part(L, CYL, pinFrame, 0, 1900, 0, QI, 60, 300, 60, WOOD_A);
      return measure(L);
    }
    function pieceCrock() {
      var L = [], n, a, tilt, w, qq, f0;
      part(L, CYL, null, 0, 0, 0, QI, 420, 800, 420, CREAM_B);
      part(L, CYL, null, 0, 740, 0, QI, 436, 60, 436, WOOD_B);
      for (n = 0; n < 5; n++) {
        a = n / 5 * 2 * Math.PI + 0.3;
        tilt = 0.12 + rnd() * 0.13;
        /* axis perpendicular to the radial direction, so a positive tilt leans the top outward */
        w = new T.Vector3(Math.sin(a), 0, -Math.cos(a)).normalize();
        qq = new T.Quaternion().setFromAxisAngle(w, tilt);
        f0 = mkM(Math.cos(a) * 100, 200, Math.sin(a) * 100, qq, 1, 1, 1);
        part(L, CYL, f0, 0, 0, 0, QI, 80, 1300, 80, AMBER_A);
        part(L, SPH, f0, 0, 1300, 0, QI, 85, 85, 85, WOOD_A);
      }
      return measure(L);
    }
    var CAT = [pieceSacks(), pieceCrates(), pieceDominoes(), pieceCheese(), pieceSugar(), pieceCrock()];

    /* ---- placement: anchors every STEP path points, right side only, up to MAX_PIECES ---- */
    function tryAt(a, lat, piece, others) {
      var x = PX[a] + SIDE * RX[a] * lat, z = PZ[a] + SIDE * RZ[a] * lat;
      var sc = scan(x, z, REACH), avail = ceilingOf(sc) - GAP_LOW - FLOOR_Y;
      if (avail < 900) return null;
      var S = Math.min(avail * 0.9 / piece.H, 1000 / piece.R, 3.2);
      var h = piece.H * S, Rb = piece.R * S, plinth = h < avail * 0.55, Hp = 0, R, top, n;
      if (plinth) Hp = Math.min(avail * 0.9 - h, 5000);
      R = plinth ? Rb * 1.35 : Rb;
      top = BASE_Y + Hp + h;
      if (!valid(x, z, R, top)) return null;
      for (n = 0; n < others.length; n++) {
        var dx = x - others[n].x, dz = z - others[n].z;
        if (Math.sqrt(dx * dx + dz * dz) < R + others[n].R + 300) return null;
      }
      return { x: x, z: z, R: R, Rb: Rb, S: S, Hp: Hp, plinth: plinth, top: top, piece: piece, yaw: rnd() * 2 * Math.PI };
    }
    var acc = [], k = 0, STEP = Math.max(STEP_MIN, Math.round(PL / 28)), a, j, c, piece;
    for (a = 8; a <= PL - 7 && acc.length < MAX_PIECES; a += STEP, k++) {
      piece = CAT[k % CAT.length];
      c = null;
      for (j = 0; j < 4 && !c; j++) c = tryAt(a, LAT_OFFS[(k + j) % 4], piece, acc);
      if (c) acc.push(c);
    }
    /* re-verify every accepted piece before any geometry is made */
    var kept = [];
    for (i = 0; i < acc.length; i++) if (valid(acc[i].x, acc[i].z, acc[i].R, acc[i].top)) kept.push(acc[i]);
    if (!kept.length) return null;

    function colorOf(hex) {
      if (!colCache[hex]) colCache[hex] = new T.Color(hex);
      return colCache[hex];
    }
    function addBox(x, y, z, hw, h, col, slat) {
      var sh = h * 0.8, sy = y + h * 0.1, sw = 8;
      lists[BOX].push({ m: mkM(x, y, z, QI, 2 * hw, h, 2 * hw), c: col });
      lists[BOX].push({ m: mkM(x + hw, sy, z, QI, sw, sh, 1.8 * hw), c: slat });
      lists[BOX].push({ m: mkM(x - hw, sy, z, QI, sw, sh, 1.8 * hw), c: slat });
      lists[BOX].push({ m: mkM(x, sy, z + hw, QI, 1.8 * hw, sh, sw), c: slat });
      lists[BOX].push({ m: mkM(x, sy, z - hw, QI, 1.8 * hw, sh, sw), c: slat });
    }

    for (i = 0; i < kept.length; i++) {
      var o = kept[i], Pm = mkM(o.x, BASE_Y, o.z, qE(0, o.yaw, 0), o.S, o.S, o.S), pc = o.piece, n2, pt, cI, r2, ang2, dist;
      for (n2 = 0; n2 < pc.parts.length; n2++) {
        pt = pc.parts[n2];
        lists[pt.k].push({ m: Pm.clone().multiply(pt.m), c: pt.c });
      }
      if (o.plinth) {
        addBox(o.x, BASE_Y, o.z, o.Rb * 0.95, o.Hp * 0.55, WOOD_MID, WOOD_DARK);
        addBox(o.x, BASE_Y + o.Hp * 0.55, o.z, o.Rb * 0.85, o.Hp * 0.45, WOOD_DARK, WOOD_B);
      } else {
        for (cI = 0; cI < 10; cI++) {
          r2 = (30 + rnd() * 40) * o.S;
          ang2 = rnd() * 2 * Math.PI;
          dist = Math.sqrt(rnd()) * o.R * 0.95;
          lists[SPH].push({ m: mkM(o.x + Math.cos(ang2) * dist, BASE_Y + r2 * 0.6, o.z + Math.sin(ang2) * dist, QI, r2, r2 * 0.6, r2), c: CRUMB[(rnd() * CRUMB.length) | 0] });
        }
      }
    }

    /* ---- one InstancedMesh per primitive kind ---- */
    var mat = new T.MeshLambertMaterial({ color: 0xffffff });
    mats.push(mat);
    var geoBuilders = [
      function () { var g = new T.BoxGeometry(1, 1, 1); g.translate(0, 0.5, 0); return g; },
      function () { var g = new T.CylinderGeometry(1, 1, 1, 12); g.translate(0, 0.5, 0); return g; },
      function () { var g = new T.ConeGeometry(1, 1, 10); g.translate(0, 0.5, 0); return g; },
      function () { return new T.SphereGeometry(1, 10, 7); }
    ];
    var kd, cnt, geo, im, nn;
    for (kd = 0; kd < 4; kd++) {
      cnt = lists[kd].length;
      if (!cnt) continue;
      geo = geoBuilders[kd]();
      geos.push(geo);
      im = new T.InstancedMesh(geo, mat, cnt);
      for (nn = 0; nn < cnt; nn++) {
        im.setMatrixAt(nn, lists[kd][nn].m);
        im.setColorAt(nn, colorOf(lists[kd][nn].c));
      }
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.computeBoundingSphere();
      im.castShadow = false; im.receiveShadow = false;
      group.add(im);
      ims.push(im);
    }
    ctx.add(group);

    return function () {
      try { if (group.parent) group.parent.remove(group); } catch (e) {}
      for (var a2 = 0; a2 < ims.length; a2++) { try { ims[a2].dispose(); } catch (e) {} }
      for (var g2 = 0; g2 < geos.length; g2++) { try { geos[g2].dispose(); } catch (e) {} }
      for (var m2 = 0; m2 < mats.length; m2++) { try { mats[m2].dispose(); } catch (e) {} }
      ims.length = 0; geos.length = 0; mats.length = 0;
      lists = null; kept = null; acc = null; CAT = null;
    };
  }
})();
