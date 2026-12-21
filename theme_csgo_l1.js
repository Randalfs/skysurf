/* CSGO YARDS - detail layer 1 for the 'csgo' theme: floating industrial yards on the LEFT of the course.
   Wraps the base 'csgo' ThemePack entry (theme_csgo.js). The base apply (and the arena layer) runs first, then this
   adds 5 to 14 concrete slab platforms, each carrying one industrial set piece (factory, silo farm, tank yard,
   warehouses with a water tower). Yards sit 8500 to 11000 sideways from the nearest course point, on the left of
   travel only, at least 4200 apart, and are built BELOW course level: every yard top is capped 700 units under the
   lowest course point within 4000 units of its centre, so nothing enters the flight space.
   Layout is seeded (PRNG seed 6101), never Math.random and never ctx.rnd, so every client builds the same scene.
   Two passes: pieces are first pushed into per-bucket matrix lists, then one InstancedMesh per non-empty bucket
   (box, cyl, cone, taper, lampBox), so 5 draw calls in total, no shadows, no per-frame work, no textures.
   Teardown removes the group, disposes the instanced meshes, the four unit geometries and the two materials. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'csgo') base = list[i];
  if (!base) return;
  if (base.__csgoL1) return;
  base.__csgoL1 = true;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('csgo l1', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var PI = Math.PI, TAU = PI * 2, SEED = 6101;
  var N_MIN = 5, N_MAX = 14, SPACING = 40;
  var LATS = [8500, 9000, 9500, 10000, 10500];
  var IDX_STEP = 7, IDX_RETRY = 6;
  var D_MIN = 8500, D_MAX = 11000, D_OUTER = 12300, YARD_RADIUS_MAX = 1800, YARD_GAP = 4200;
  var TRACK_CLEAR = 2500, CAP_GAP = 700, CAP_REACH = 4000, MIN_SLAB = 400, FLOOR_DROP = 2500;
  var R_SLAB = 1700, H_SLAB = 120, R_UNDER = 1600, H_UNDER = 800, R_LAMP = 1500;
  var KINDS = [2200, 1700, 900, 1200]; /* raw total heights: factory, silo farm, tank yard, warehouses */

  /* palette from theme_csgo.js */
  var CONC = 0xb8b0a2, CONC2 = 0x9a9488, DARK_CONC = 0x7a736a, UNDER = 0x6a645c, STEEL = 0x8c9096, TANK = 0x8e9ba6,
      RUST = 0x6c4a3a, RED = 0xc4392a, OFFW = 0xe6e2d6, SAND = 0xc9ac7c, SAND2 = 0xb8956a, DOOR = 0x24211f, WOOD = 0x9c7646;

  function prng(seed) {
    var s = seed >>> 0;
    return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  }

  function build(ctx) {
    var T = ctx.THREE || window.THREE, P = ctx.path || [];
    if (!T || !P || P.length < 8) return null;
    var len = P.length, j, k, t, li, pp;

    var globalMinY = Infinity;
    for (j = 0; j < len; j++) { pp = P[j] && P[j].p; if (pp && pp[1] < globalMinY) globalMinY = pp[1]; }
    if (!isFinite(globalMinY)) return null;
    var floorY = globalMinY - FLOOR_DROP;

    /* nearest course point, horizontal distance only */
    function nearest(x, z) {
      var best = Infinity, bi = -1, q, dx, dz, d;
      for (var m = 0; m < len; m++) {
        q = P[m] && P[m].p; if (!q) continue;
        dx = x - q[0]; dz = z - q[2]; d = dx * dx + dz * dz;
        if (d < best) { best = d; bi = m; }
      }
      return { d: Math.sqrt(best), i: bi };
    }
    /* lowest course point within reach, horizontal distance only */
    function lowY(x, z, reach) {
      var low = Infinity, r2 = reach * reach, q, dx, dz;
      for (var m = 0; m < len; m++) {
        q = P[m] && P[m].p; if (!q) continue;
        dx = x - q[0]; dz = z - q[2];
        if (dx * dx + dz * dz <= r2 && q[1] < low) low = q[1];
      }
      return low;
    }

    /* ---------- placement ---------- */
    var rnd = prng(SEED);
    var n = Math.min(N_MAX, Math.max(N_MIN, Math.round(len / SPACING)));
    var placed = [], yards = [];
    for (k = 0; k < n; k++) {
      var base0 = Math.min(len - 1, Math.floor((k + 0.5) / n * len));
      var hit = null;
      for (t = 0; t <= IDX_RETRY && !hit; t++) {
        var idx = Math.min(len - 1, base0 + IDX_STEP * t);
        var fr = P[idx];
        if (!fr || !fr.p || !fr.r) continue;
        var rl = Math.sqrt(fr.r[0] * fr.r[0] + fr.r[2] * fr.r[2]);
        if (!(rl > 1e-6)) continue;
        var ux = fr.r[0] / rl, uz = fr.r[2] / rl;
        for (li = 0; li < LATS.length && !hit; li++) {
          /* side s = -1 (LEFT of travel) */
          var cx = fr.p[0] - ux * LATS[li], cz = fr.p[2] - uz * LATS[li];
          var nr = nearest(cx, cz);
          if (nr.i < 0 || nr.d < D_MIN || nr.d > D_MAX || nr.d + YARD_RADIUS_MAX > D_OUTER) continue;
          var q = P[nr.i];
          if (!q || !q.p || !q.r) continue;
          if ((cx - q.p[0]) * q.r[0] + (cz - q.p[2]) * q.r[2] >= 0) continue;
          var ok = true;
          for (j = 0; j < placed.length; j++) {
            var ddx = cx - placed[j].x, ddz = cz - placed[j].z;
            if (ddx * ddx + ddz * ddz < YARD_GAP * YARD_GAP) { ok = false; break; }
          }
          if (!ok) continue;
          hit = { cx: cx, cz: cz, D: nr.d };
        }
      }
      if (!hit) continue;

      /* height rule: nothing above cap */
      var cap = lowY(hit.cx, hit.cz, hit.D + CAP_REACH) - CAP_GAP;
      if (!isFinite(cap)) continue;
      var kind = k % 4, Htot = KINDS[kind];
      var slabTop = cap - Htot, S = 1;
      if (slabTop < floorY) {
        if (cap - floorY < MIN_SLAB) continue;
        slabTop = floorY;
        S = Math.min(1, (cap - floorY) / Htot);
      }
      var yaw = rnd() * TAU;
      yards.push({ cx: hit.cx, cz: hit.cz, slabTop: slabTop, S: S, yaw: yaw, cap: cap, kind: kind });
      placed.push({ x: hit.cx, z: hit.cz });
    }
    if (!yards.length) return null;

    /* ---------- pass 1: push every piece into per-bucket matrix lists ---------- */
    var _pos = new T.Vector3(), _scl = new T.Vector3(), _axY = new T.Vector3(0, 1, 0), _axZ = new T.Vector3(0, 0, 1);
    var _qY = new T.Quaternion(), _qT = new T.Quaternion(), _quat = new T.Quaternion(), _mat = new T.Matrix4();
    var BUCKETS = { box: [], cyl: [], cone: [], taper: [], lampBox: [] };

    /* bucket: box | cyl | cone | taper | lampBox. w,d are FULL widths (diameters for round buckets), h is height.
       (lx, ly, lz) is the piece's base point in yard-local units (y up from the slab top, unscaled).
       tilt is an optional roll about the piece's own z axis before the yard yaw. */
    function emit(yd, bucket, lx, ly, lz, w, h, d, hex, tilt) {
      var S = yd.S, yaw = yd.yaw, cs = Math.cos(yaw), sn = Math.sin(yaw);
      var rx = lx * cs + lz * sn, rz = -lx * sn + lz * cs;
      var cyOff = bucket === 'taper' ? -h / 2 : h / 2;
      var wx = yd.cx + S * rx, wz = yd.cz + S * rz;
      var topL = bucket === 'taper' ? ly
        : (tilt ? ly + (w / 2) * Math.abs(Math.sin(tilt)) + h * Math.cos(tilt) : ly + h);
      /* SAFETY SELF-CHECK: height cap and track clearance */
      if (yd.slabTop + S * topL > yd.cap + 0.5) return;
      var rad = S * 0.5 * Math.sqrt(w * w + h * h + d * d);
      if (nearest(wx, wz).d - rad < TRACK_CLEAR) return;

      _pos.set(wx, yd.slabTop + S * ly, wz);
      _qY.setFromAxisAngle(_axY, yaw);
      if (tilt) { _qT.setFromAxisAngle(_axZ, tilt); _quat.copy(_qY).multiply(_qT); }
      else _quat.copy(_qY);
      if (bucket === 'box' || bucket === 'lampBox') _scl.set(S * w, S * h, S * d);
      else _scl.set(S * w / 2, S * h, S * d / 2);
      _mat.compose(_pos, _quat, _scl);
      BUCKETS[bucket].push({ m: _mat.clone(), hex: hex });
    }
    function B(yd, x, y, z, w, h, d, c, tilt) { emit(yd, 'box', x, y, z, w, h, d, c, tilt || 0); }
    function Cy(yd, x, y, z, r, h, c) { emit(yd, 'cyl', x, y, z, 2 * r, h, 2 * r, c, 0); }
    function Cn(yd, x, y, z, r, h, c) { emit(yd, 'cone', x, y, z, 2 * r, h, 2 * r, c, 0); }
    function Tp(yd, x, y, z, r, h, c) { emit(yd, 'taper', x, y, z, 2 * r, h, 2 * r, c, 0); }
    function L(yd, x, y, z, w, h, d) { emit(yd, 'lampBox', x, y, z, w, h, d, 0xffffff, 0); }

    /* every yard: slab, underside taper, six lamp posts around the rim */
    function yardCommon(yd) {
      Cy(yd, 0, -H_SLAB, 0, R_SLAB, H_SLAB, CONC2);
      Tp(yd, 0, -H_SLAB, 0, R_UNDER, H_UNDER, UNDER);
      for (var a = 0; a < 6; a++) {
        var ang = a * TAU / 6, px = Math.cos(ang) * R_LAMP, pz = Math.sin(ang) * R_LAMP;
        B(yd, px, 0, pz, 16, 300, 16, STEEL);
        L(yd, px, 300, pz, 40, 40, 40);
      }
    }

    /* A. Factory, Htot 2200 */
    function recipeFactory(yd) {
      B(yd, 0, 0, 0, 1400, 500, 800, CONC);
      [-250, 0, 250].forEach(function (z) { B(yd, 0, 500, z, 1400, 90, 180, DARK_CONC); });
      B(yd, 900, 0, 0, 500, 300, 500, CONC2);
      B(yd, 0, 0, 406, 220, 260, 12, DOOR);
      [-450, -150].forEach(function (x) {
        Cy(yd, x, 0, -520, 80, 1900, CONC2);
        Cy(yd, x, 1900, -520, 84, 100, RED);
        Cy(yd, x, 2000, -520, 84, 100, OFFW);
        Cy(yd, x, 2100, -520, 84, 100, RED);
      });
      [-600, -480, -360, -240, 240, 360, 480, 600].forEach(function (x) { L(yd, x, 380, 404, 60, 50, 8); });
    }

    /* B. Silo farm, Htot 1700 */
    function recipeSilos(yd) {
      var c = 0;
      [-260, 260].forEach(function (x) {
        [-520, 0, 520].forEach(function (z) {
          var col = (c++ % 2) ? TANK : OFFW;
          Cy(yd, x, 0, z, 220, 1100, col);
          Cn(yd, x, 1100, z, 220, 160, col);
        });
      });
      B(yd, 0, 1280, 0, 1500, 40, 80, STEEL);
      B(yd, 620, 0, -520, 260, 1700, 260, CONC2);
      B(yd, 430, 1380, -520, 900, 40, 60, STEEL, 25 * PI / 180);
    }

    /* C. Tank yard, Htot 900 */
    function recipeTanks(yd) {
      Cy(yd, -700, 0, -520, 420, 380, OFFW); Cn(yd, -700, 380, -520, 420, 60, OFFW);
      Cy(yd, -700, 0, 0, 420, 380, TANK);    Cn(yd, -700, 380, 0, 420, 60, TANK);
      Cy(yd, -700, 0, 520, 420, 380, RUST);  Cn(yd, -700, 380, 520, 420, 60, RUST);
      Cy(yd, 200, 0, -300, 140, 800, OFFW);  Cn(yd, 200, 800, -300, 140, 100, OFFW);
      Cy(yd, 200, 0, 300, 140, 800, TANK);   Cn(yd, 200, 800, 300, 140, 100, TANK);
      [200, 260, 320].forEach(function (y) { B(yd, 700, y, 0, 1800, 40, 40, STEEL); });
      [-100, 220, 540, 860, 1180, 1500].forEach(function (x) { B(yd, x, 0, 0, 30, 200, 30, STEEL); });
      B(yd, 1150, 0, -600, 300, 220, 300, SAND);
    }

    /* D. Warehouses and water tower, Htot 1200 */
    function recipeWarehouses(yd) {
      [[-620, CONC], [0, SAND], [620, CONC2]].forEach(function (wh) {
        var zc = wh[0];
        B(yd, 0, 0, zc, 1300, 320, 420, wh[1]);
        B(yd, 0, 0, zc + 216, 200, 220, 12, DOOR);
        B(yd, 0, 320, zc, 1340, 40, 460, DARK_CONC);
      });
      [[940, -60], [940, 60], [1060, -60], [1060, 60]].forEach(function (lg) { B(yd, lg[0], 0, lg[1], 30, 800, 30, STEEL); });
      Cy(yd, 1000, 800, 0, 200, 300, TANK);
      Cn(yd, 1000, 1100, 0, 210, 100, RUST);
      [-200, 300].forEach(function (z) {
        for (var s = 0; s < 5; s++) B(yd, -900, s * 100, z, 100, 100, 100, WOOD);
      });
    }

    /* ---------- pass 1 driver ---------- */
    yards.forEach(function (yd) {
      yardCommon(yd);
      if (yd.kind === 0) recipeFactory(yd);
      else if (yd.kind === 1) recipeSilos(yd);
      else if (yd.kind === 2) recipeTanks(yd);
      else recipeWarehouses(yd);
    });

    /* ---------- pass 2: one InstancedMesh per non-empty bucket ---------- */
    var gBox = new T.BoxGeometry(1, 1, 1); gBox.translate(0, 0.5, 0);
    var gCyl = new T.CylinderGeometry(1, 1, 1, 12); gCyl.translate(0, 0.5, 0);
    var gCone = new T.CylinderGeometry(0.12, 1, 1, 12); gCone.translate(0, 0.5, 0);
    var gTaper = new T.CylinderGeometry(1, 0.2, 1, 12); gTaper.translate(0, -0.5, 0);
    var MAT = new T.MeshLambertMaterial({ color: 0xffffff });
    var LAMP = new T.MeshBasicMaterial({ color: 0xffc070 });
    var geos = [gBox, gCyl, gCone, gTaper], mats = [MAT, LAMP];

    var group = new T.Group(), ims = [], col = new T.Color();
    var spec = [
      ['box', gBox, MAT], ['cyl', gCyl, MAT], ['cone', gCone, MAT],
      ['taper', gTaper, MAT], ['lampBox', gBox, LAMP]
    ];
    spec.forEach(function (s) {
      var arr = BUCKETS[s[0]];
      if (!arr.length) return;
      var im = new T.InstancedMesh(s[1], s[2], arr.length), q;
      for (q = 0; q < arr.length; q++) {
        im.setMatrixAt(q, arr[q].m);
        im.setColorAt(q, col.setHex(arr[q].hex));
      }
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.castShadow = false;
      im.receiveShadow = false;
      im.computeBoundingSphere();
      im.matrixAutoUpdate = false;
      group.add(im);
      ims.push(im);
    });

    function disposeAll() {
      ims.forEach(function (m) { try { m.dispose(); } catch (e) {} });
      geos.forEach(function (g) { try { g.dispose(); } catch (e) {} });
      mats.forEach(function (m) { try { m.dispose(); } catch (e) {} });
      for (var key in BUCKETS) BUCKETS[key].length = 0;
      yards.length = 0; placed.length = 0;
    }

    if (!ims.length || typeof ctx.add !== 'function') { disposeAll(); return null; }
    ctx.add(group);

    return function () {
      try { if (group.parent) group.parent.remove(group); } catch (e) {}
      disposeAll();
    };
  }
})();
