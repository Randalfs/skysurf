/* FORTNITE detail layer 4: far skyline ring.
   Wraps the base 'fortnite' theme (theme_fortnite.js) and adds a ring of chunky low-poly mountain ranges, mesas,
   foothill domes, round tree blobs and a few emissive lakes standing on the valley floor, 12500..18500 units from the
   course, on both sides and wrapping the start and finish ends. This is the visible skyline behind the scene fog.
   Every object clears every course point by at least 2500 units plus its own footprint, and tops are capped 700 units
   under the lowest course point within reach, so nothing enters the flight space or sits between camera and track.
   Seven InstancedMesh draw calls in total (peaks, snow caps, shoulders, mesas, foothills, trees, lakes), one white
   Lambert material with per-instance colour, one lake material, no shadows, no animation, no per-frame work.
   Everything is deterministic (PRNG seed 5404) and is disposed on teardown. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'fortnite') base = list[i];
  if (!base || typeof base.apply !== 'function' || base.__l4) return;
  base.__l4 = true;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('fortnite l4', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var PI = Math.PI, TAU = 2 * Math.PI;
  var BAND_LO = 12500, BAND_HI = 18500, REACH_PAD = 8000, FLOOR_DROP = 2500, CAP_GAP = 700, SINK = 60;
  var MIN_AVAIL = 1200, FOOT_MIN_AVAIL = 300, LAKE_MIN_AVAIL = 40;
  /* footprint factors: peaks use 1.5 x radius (shoulders included), mesas 1.25 x (the trapezoid's wide base) */
  var PEAK_K = 1.5, MESA_K = 1.25, PEAK_MAX = 110, SPACING = 2200, TREE_MAX = 300, SEED = 5404;
  var LAV = [0x9e80d9, 0x7352b3, 0xb08cff], GRN = [0x2fd35a, 0x1fbf9a, 0x5a9a78], WARM = [0xff9a3a, 0xffd23a];
  var MESA_COL = [0xff9a3a, 0x9e80d9], GRASS = 0x59e640, BAND = 0xffd23a, WHITE = 0xffffff, PINK = 0xff5aa8;
  var FOOT_COL = [0x2fd35a, 0x6af07a, 0x1fbf9a];
  var TREE_PAIRS = [[0x2fd35a, 0x6af07a], [0x1fbf9a, 0x66f0c0], [0xff9a3a, 0xffd23a], [0xff5aa8, 0xffa0d0]];
  var LAKE_COL = 0x2fb8ff, LAKE_EMI = 0x1a6fb0, LAKE_H = 80;

  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function fin3(v) { return !!v && v.length >= 3 && isFinite(v[0]) && isFinite(v[1]) && isFinite(v[2]); }
  function pick(arr, r) { return arr[Math.min(arr.length - 1, Math.floor(r * arr.length))]; }

  function build(ctx) {
    var T = ctx.THREE || window.THREE, RAW = ctx.path;
    if (!T || !RAW || RAW.length < 8) return null;
    var PATH = [], q, k, j, t;
    for (q = 0; q < RAW.length; q++) {
      var pt = RAW[q];
      if (pt && fin3(pt.p) && fin3(pt.r) && fin3(pt.f)) PATH.push(pt);
    }
    var PL = PATH.length;
    if (PL < 8) return null;

    var minAll = 1e18, len = 0;
    for (q = 0; q < PL; q++) if (PATH[q].p[1] < minAll) minAll = PATH[q].p[1];
    for (q = 1; q < PL; q++) len += segLen(q - 1, q);
    var floorY = minAll - FLOOR_DROP;
    var rnd = prng(SEED);

    var group = new T.Group();
    ctx.add(group);
    var ims = [], geos = [], mats = [];
    var Y = new T.Vector3(0, 1, 0), ps = new T.Vector3(), sc = new T.Vector3(), qu = new T.Quaternion(), mtx = new T.Matrix4(), col = new T.Color();

    var coneGeo = new T.ConeGeometry(1, 1, 7, 1); coneGeo.translate(0, 0.5, 0);
    var cylGeo = new T.CylinderGeometry(1, 1.15, 1, 9, 1); cylGeo.translate(0, 0.5, 0);
    var domeGeo = new T.SphereGeometry(1, 8, 5);
    var treeGeo = new T.SphereGeometry(1, 6, 4);
    var lakeGeo = new T.CylinderGeometry(1, 1, 1, 18, 1); lakeGeo.translate(0, 0.5, 0);
    geos.push(coneGeo, cylGeo, domeGeo, treeGeo, lakeGeo);
    var matWhite = new T.MeshLambertMaterial({ color: WHITE, flatShading: true });
    var matLake = new T.MeshLambertMaterial({ color: LAKE_COL, emissive: LAKE_EMI, emissiveIntensity: 0.35, flatShading: true });
    mats.push(matWhite, matLake);

    var peakL = [], snowL = [], shoulL = [], mesaL = [], footL = [], treeL = [], lakeL = [];
    var acc = [], peakRec = [], lakeRec = [], nAcc = 0, greenN = 0;

    function segLen(a, b) {
      var pa = PATH[a].p, pb = PATH[b].p, dx = pb[0] - pa[0], dy = pb[1] - pa[1], dz = pb[2] - pa[2];
      return Math.sqrt(dx * dx + dy * dy + dz * dz);
    }
    /* unit XZ right vector of course point j */
    function courseDir(j2) {
      var r = PATH[j2].r, l = Math.sqrt(r[0] * r[0] + r[2] * r[2]) || 1;
      return [r[0] / l, r[2] / l];
    }
    /* which side of the course (+1 / -1) a point lies on, relative to course point j2 */
    function sideOf(x, z, j2) {
      var r = PATH[j2].r;
      return ((x - PATH[j2].p[0]) * r[0] + (z - PATH[j2].p[2]) * r[2]) >= 0 ? 1 : -1;
    }
    /* nearest course point to (x,z), plus the lowest course point within reach: used for clearance and the ceiling */
    function scan(x, z, reach) {
      var best = 1e18, bi = 0, minY = 1e18, lim = reach * reach, n2;
      for (n2 = 0; n2 < PL; n2++) {
        var dx = x - PATH[n2].p[0], dz = z - PATH[n2].p[2], d = dx * dx + dz * dz;
        if (d < best) { best = d; bi = n2; }
        if (d < lim && PATH[n2].p[1] < minY) minY = PATH[n2].p[1];
      }
      if (minY > 1e17) minY = minAll;
      return { d: Math.sqrt(best), i: bi, minY: minY };
    }
    /* placement test and height cap. rad = wanted radius, k = footprint factor, Hw = wanted top height above floorY.
       Returns the accepted (possibly shrunk) object or null. Shrinking never breaks the band test, so one pass is enough. */
    function place(x, z, rad, k, Hw, minAvail) {
      var R = rad * k, s = scan(x, z, BAND_HI + R + REACH_PAD);
      if (s.d - R < BAND_LO || s.d + R > BAND_HI) return null;
      var avail = (s.minY - CAP_GAP) - floorY;
      if (!(avail >= minAvail)) return null;
      var H = Math.min(Hw, avail), f = H / Hw;
      return { x: x, z: z, rad: rad * f, H: H, R: R * f, avail: avail, pi: s.i };
    }
    function clashes(x, z, R, scale) {
      for (var a = 0; a < acc.length; a++) {
        var dx = x - acc[a].x, dz = z - acc[a].z;
        if (Math.sqrt(dx * dx + dz * dz) < scale * (R + acc[a].R)) return true;
      }
      return false;
    }
    /* one instance: base position, yaw about Y, scale, optional colour */
    function pushInst(L, x, y, z, yaw, sx, sy, sz, hex) {
      ps.set(x, y, z); qu.setFromAxisAngle(Y, yaw); sc.set(sx, sy, sz);
      mtx.compose(ps, qu, sc);
      L.push({ m: mtx.clone(), c: hex });
    }
    function tryTree(x, y, z, tr, parentTop) {
      if (treeL.length >= TREE_MAX || y + tr > parentTop) return;
      var pr = pick(TREE_PAIRS, rnd());
      pushInst(treeL, x, y, z, 0, tr, tr, tr, pr[rnd() < 0.5 ? 0 : 1]);
    }

    /* a peak, or every fifth accepted slot a mesa, at (x,z) if the placement test passes */
    function trySlot(x, z) {
      if (nAcc >= PEAK_MAX) return;
      var mesa = (nAcc % 5 === 4), rad, Hw, pl, yaw, sx, sz, hex, isGreen = false, capHex = WHITE, u, j2, ang, tr;
      if (mesa) { rad = 1500 + rnd() * 700; Hw = 2200 + rnd() * 2000; }
      else { rad = 1400 + rnd() * 1000; Hw = 3500 + rnd() * 5500; }
      pl = place(x, z, rad, mesa ? MESA_K : PEAK_K, Hw, MIN_AVAIL);
      if (!pl || clashes(pl.x, pl.z, pl.R, 0.8)) return;
      acc.push({ x: pl.x, z: pl.z, R: pl.R });
      nAcc++;
      yaw = rnd() * TAU;

      if (mesa) {
        hex = pick(MESA_COL, rnd());
        pushInst(mesaL, pl.x, floorY - SINK, pl.z, yaw, pl.rad, pl.H + SINK, pl.rad, hex);                       /* body */
        pushInst(mesaL, pl.x, floorY + pl.H - 120, pl.z, 0, pl.rad * 1.02, 120, pl.rad * 1.02, GRASS);          /* grass cap */
        pushInst(mesaL, pl.x, floorY + pl.H * 0.55, pl.z, 0, pl.rad * 1.05, 160, pl.rad * 1.05, BAND);          /* band */
        return;
      }

      sx = 0.85 + rnd() * 0.3; sz = 0.85 + rnd() * 0.3;
      u = rnd();
      if (u < 0.5) hex = pick(LAV, rnd());
      else if (u < 0.8) { hex = pick(GRN, rnd()); isGreen = true; }
      else hex = pick(WARM, rnd());
      pushInst(peakL, pl.x, floorY - SINK, pl.z, yaw, pl.rad * sx, pl.H + SINK, pl.rad * sz, hex);

      /* snow cap on the top 30 percent, sitting 4 percent wider than the cone at that height; every third green peak gets pink */
      if (isGreen) { greenN++; if (greenN % 3 === 0) capHex = PINK; }
      if (pl.H > 3000) pushInst(snowL, pl.x, floorY + pl.H * 0.7, pl.z, yaw, pl.rad * 0.312 * sx, pl.H * 0.3, pl.rad * 0.312 * sz, capHex);

      /* two darker shoulder cones at 0.6 radius, so the peak reads as a range */
      for (j2 = 0; j2 < 2; j2++) {
        ang = rnd() * TAU;
        col.setHex(hex).multiplyScalar(0.7);
        pushInst(shoulL, pl.x + Math.cos(ang) * pl.rad * 0.6, floorY - SINK, pl.z + Math.sin(ang) * pl.rad * 0.6,
          rnd() * TAU, pl.rad * 0.55, pl.H * 0.5 + SINK, pl.rad * 0.55, col.getHex());
      }

      /* one tree blob on the floor at the peak base, inside the footprint */
      tr = Math.min(220 + rnd() * 200, pl.rad * 0.5);
      ang = rnd() * TAU;
      if (tr >= 150) tryTree(pl.x + Math.cos(ang) * pl.rad * 0.9, floorY + tr * 0.5, pl.z + Math.sin(ang) * pl.rad * 0.9, tr, floorY + pl.avail);

      peakRec.push({ pi: pl.pi, side: sideOf(pl.x, pl.z, pl.pi) });
    }

    /* 1. end caps: ten candidates on a half circle behind the start and beyond the finish */
    var ends = [[0, -1], [PL - 1, 1]], e, P0, fx, fz, fl, bx, bz, dx2, dz2, lat, tt, kk;
    for (e = 0; e < ends.length; e++) {
      P0 = PATH[ends[e][0]];
      fx = P0.f[0]; fz = P0.f[2]; fl = Math.sqrt(fx * fx + fz * fz);
      if (!(fl > 1e-6)) continue;
      bx = fx / fl * ends[e][1]; bz = fz / fl * ends[e][1];
      for (kk = 0; kk < 10; kk++) {
        tt = -PI / 2 + (kk + 0.5) / 10 * PI;
        dx2 = Math.cos(tt) * bx - Math.sin(tt) * bz; dz2 = Math.sin(tt) * bx + Math.cos(tt) * bz;
        lat = 13500 + rnd() * 4000;
        trySlot(P0.p[0] + dx2 * lat, P0.p[2] + dz2 * lat);
      }
    }

    /* 2. side candidates: one step every SPACING units of course length, both sides at each step */
    var cands = [], accL = SPACING, sd, rd, lt;
    for (q = 0; q < PL; q++) {
      if (q > 0) accL += segLen(q - 1, q);
      if (accL >= SPACING) { accL = 0; cands.push(q); }
    }
    for (k = 0; k < cands.length && nAcc < PEAK_MAX; k++) {
      q = cands[k];
      rd = courseDir(q);
      for (sd = 1; sd >= -1; sd -= 2) {
        lt = 13500 + rnd() * 4000;
        trySlot(PATH[q].p[0] + rd[0] * sd * lt, PATH[q].p[2] + rd[1] * sd * lt);
      }
    }

    /* 3. foothill domes: two per accepted peak, placed halfway to the neighbouring slots on the same side */
    var half = 0.5 * PL * SPACING / Math.max(SPACING, len), pr, sg, qq, fxp, fzp, pf, rF, yawF, a2, off, tr2, tc;
    for (k = 0; k < peakRec.length; k++) {
      pr = peakRec[k];
      for (sg = -1; sg <= 1; sg += 2) {
        qq = Math.max(0, Math.min(PL - 1, Math.round(pr.pi + sg * half * (0.7 + 0.6 * rnd()))));
        rd = courseDir(qq);
        lt = 13500 + rnd() * 4000;
        fxp = PATH[qq].p[0] + rd[0] * pr.side * lt; fzp = PATH[qq].p[2] + rd[1] * pr.side * lt;
        rF = 700 + rnd() * 700; yawF = rnd() * TAU;
        pf = place(fxp, fzp, rF, 1, 0.45 * rF, FOOT_MIN_AVAIL);
        if (!pf) continue;
        pushInst(footL, pf.x, floorY, pf.z, yawF, pf.rad, pf.H, pf.rad, pick(FOOT_COL, rnd()));
        /* trees on the dome top, kept inside the dome footprint and under the parent's ceiling */
        for (t = 0; t < 3; t++) {
          tr2 = Math.min(220 + rnd() * 200, pf.rad * 0.4);
          if (tr2 < 150 || pf.rad - tr2 <= 0) continue;
          a2 = rnd() * TAU; off = rnd() * (pf.rad - tr2) * 0.8; tc = floorY + pf.H * 0.8 - tr2 * 0.3;
          tryTree(pf.x + Math.cos(a2) * off, tc, pf.z + Math.sin(a2) * off, tr2, floorY + pf.avail);
        }
      }
    }

    /* 4. lakes: eight flat emissive pools at lat 15000..16500, clear of peaks, mesas and each other */
    var lakes = 0, la, lx, lz, lr, lk, near, o2;
    for (la = 0; la < 200 && lakes < 8; la++) {
      qq = Math.min(PL - 1, Math.floor(rnd() * PL));
      rd = courseDir(qq);
      sd = (la % 2) ? 1 : -1;
      lt = 15000 + rnd() * 1500;
      lx = PATH[qq].p[0] + rd[0] * sd * lt; lz = PATH[qq].p[2] + rd[1] * sd * lt;
      lr = 1200 + rnd() * 800;
      lk = place(lx, lz, lr, 1, LAKE_H, LAKE_MIN_AVAIL);
      if (!lk) continue;
      near = false;
      for (o2 = 0; o2 < acc.length && !near; o2++) {
        var ax = lk.x - acc[o2].x, az = lk.z - acc[o2].z;
        if (Math.sqrt(ax * ax + az * az) < lr + 2600) near = true;
      }
      for (o2 = 0; o2 < lakeRec.length && !near; o2++) {
        var bxl = lk.x - lakeRec[o2].x, bzl = lk.z - lakeRec[o2].z;
        if (Math.sqrt(bxl * bxl + bzl * bzl) < lk.rad + lakeRec[o2].rad + 400) near = true;
      }
      if (near) continue;
      pushInst(lakeL, lk.x, floorY - SINK, lk.z, 0, lk.rad, LAKE_H, lk.rad, null);
      lakeRec.push({ x: lk.x, z: lk.z, rad: lk.rad });
      lakes++;
    }

    /* seven draw calls: one InstancedMesh per shape bucket */
    function emit(geo, mat, L) {
      if (!L.length) return;
      var im = new T.InstancedMesh(geo, mat, L.length), n;
      for (n = 0; n < L.length; n++) {
        im.setMatrixAt(n, L[n].m);
        if (L[n].c != null) im.setColorAt(n, col.setHex(L[n].c));
      }
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.computeBoundingSphere();
      im.castShadow = false; im.receiveShadow = false;
      group.add(im); ims.push(im);
    }
    emit(coneGeo, matWhite, peakL);
    emit(coneGeo, matWhite, snowL);
    emit(coneGeo, matWhite, shoulL);
    emit(cylGeo, matWhite, mesaL);
    emit(domeGeo, matWhite, footL);
    emit(treeGeo, matWhite, treeL);
    emit(lakeGeo, matLake, lakeL);

    return function () {
      try { if (group.parent) group.parent.remove(group); } catch (e) {}
      for (var a = 0; a < ims.length; a++) { try { ims[a].dispose(); } catch (e) {} }
      for (var b = 0; b < geos.length; b++) { try { geos[b].dispose(); } catch (e) {} }
      for (var c = 0; c < mats.length; c++) { try { mats[c].dispose(); } catch (e) {} }
      ims.length = 0; geos.length = 0; mats.length = 0;
    };
  }
})();
