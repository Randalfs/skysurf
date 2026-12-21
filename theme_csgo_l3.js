/* CSGO THEME - detail layer 3: far skyline of sandstone desert-town districts.
   Wraps the base 'csgo' theme (theme_csgo.js) and adds two rings of distant set pieces:
   - SIDE DISTRICTS: 8 to 20 large floating sandstone towns, one slab each, placed 16000-21000 units sideways from the
     course, at least 7000 apart. Each sits below course level: its top is capped 700 units under the lowest course
     point within reach, and if the slab would fall under the arena floor it is pinned to the floor and scaled down.
   - FINISH ARC: up to 5 grounded towns on the arena floor (floorY = lowest course y - 2500) beyond the last point,
     fanned out by -70..70 degrees, each scaled to fit under the floor-level cap.
   Every district: a concrete slab, 16 to 22 flat-roofed blocks with parapets, lit windows (capped at 60 per district),
   domed halls, slim towers and one hero piece (apartment slab, water tower or radio mast).
   Geometry: 4 shared unit geometries and 2 materials, one InstancedMesh per bucket (5 draw calls, budget 40).
   Per-instance colour, fog left on, no shadows, no per-frame work. Teardown removes and disposes everything.
   Every piece is checked against the course (nearest point 2500 clear of its bounding radius) and against the cap. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'csgo') base = list[i];
  if (!base) return;
  if (base.__csgoL3) return;
  base.__csgoL3 = true;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('csgo l3', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var PI = Math.PI, HALF_PI = Math.PI / 2, TWO_PI = Math.PI * 2;
  var HT = 2700, FLOOR_DROP = 2500, CAP_GAP = 700, SAFE = 2500, TRACK_D = 12800;
  var WALLS = [0xc9ac7c, 0xb8956a, 0xd8c098, 0xbfa27a], CONC = [0xb8b0a2, 0x9a9488];
  var SLAB = 0x8f8678, UNDER = 0x6a645c, DOMES = [0xd8c098, 0x7fa39a], DOOR = 0x24211f;
  var RED = 0xc4392a, OFFW = 0xe6e2d6, WATER = 0x8e9ba6, LAMP_C = 0xffb860;

  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  /* linear blend of two 0xRRGGBB colours */
  function mix(a, b, t) {
    var out = 0, sh, ca, cb;
    for (sh = 0; sh <= 16; sh += 8) { ca = (a >> sh) & 255; cb = (b >> sh) & 255; out |= (Math.round(ca + (cb - ca) * t) & 255) << sh; }
    return out;
  }
  /* rotate a building-frame offset (ox, oz) by yaw th about the y axis */
  function rot2(ox, oz, th) { var c = Math.cos(th), s = Math.sin(th); return { x: ox * c + oz * s, z: -ox * s + oz * c }; }

  function build(ctx) {
    if (!ctx.path || ctx.path.length < 8) return null;
    var T = ctx.THREE || window.THREE, PATH = ctx.path, PL = PATH.length;
    var rnd = prng(6303), globalMinY = Infinity, floorY, q, k, t, j, a, idx, s, spot, cap, slabTop, S, n;
    for (q = 0; q < PL; q++) if (PATH[q].p[1] < globalMinY) globalMinY = PATH[q].p[1];
    floorY = globalMinY - FLOOR_DROP;

    /* scratch objects, created once */
    var eu = new T.Euler(), qu = new T.Quaternion(), sc = new T.Vector3(), ps = new T.Vector3(), mtx = new T.Matrix4(), M = new T.Matrix4(), col = new T.Color();

    /* shared geometry and materials; the four unit geometries are owned here and disposed on teardown */
    var gBox = new T.BoxGeometry(1, 1, 1); gBox.translate(0, 0.5, 0);
    var gCyl = new T.CylinderGeometry(1, 1, 1, 16); gCyl.translate(0, 0.5, 0);
    var gDome = new T.SphereGeometry(1, 10, 5, 0, PI * 2, 0, HALF_PI);
    var gTaper = new T.CylinderGeometry(1, 0.2, 1, 16); gTaper.translate(0, -0.5, 0);
    var MAT = new T.MeshLambertMaterial({ color: 0xffffff, flatShading: true });
    var LAMP = new T.MeshBasicMaterial({ color: LAMP_C });
    var geoOf = { box: gBox, cyl: gCyl, dome: gDome, taper: gTaper, lamp: gBox };
    var matOf = { box: MAT, cyl: MAT, dome: MAT, taper: MAT, lamp: LAMP };
    var KINDS = ['box', 'cyl', 'dome', 'taper', 'lamp'];
    var bucket = { box: [], cyl: [], dome: [], taper: [], lamp: [] };
    var meshes = [], group = new T.Group();

    /* course helpers: plain loops over every path point, horizontal distance only */
    function nearest(x, z) {
      var best = 1e18, bi = 0, p, dx, dz, d;
      for (p = 0; p < PL; p++) { dx = x - PATH[p].p[0]; dz = z - PATH[p].p[2]; d = dx * dx + dz * dz; if (d < best) { best = d; bi = p; } }
      return { d: Math.sqrt(best), i: bi };
    }
    function lowY(x, z, reach) {
      var lim = reach * reach, m = 1e18, p, dx, dz;
      for (p = 0; p < PL; p++) { dx = x - PATH[p].p[0]; dz = z - PATH[p].p[2]; if (dx * dx + dz * dz < lim && PATH[p].p[1] < m) m = PATH[p].p[1]; }
      return m === 1e18 ? globalMinY : m;
    }
    var placed = [];
    function farFrom(x, z, dist) {
      var lim = dist * dist, p, dx, dz;
      for (p = 0; p < placed.length; p++) { dx = x - placed[p].x; dz = z - placed[p].z; if (dx * dx + dz * dz < lim) return false; }
      return true;
    }

    /* district being emitted: world origin x/z, slab top y, scale, yaw, cap, plus side flag and index */
    var cur = null;
    /* one piece in district-local coordinates (base point bx,by,bz, unit size sx,sy,sz); dropped if unsafe */
    function piece(kind, bx, by, bz, sx, sy, sz, yaw, colour) {
      var Sc = cur.S, yD = cur.yD, cs = Math.cos(yD), sn = Math.sin(yD);
      var cyo = kind === 'taper' ? -0.5 * sy : 0.5 * sy;
      var topL = kind === 'taper' ? by : by + sy;
      var isBox = kind === 'box' || kind === 'lamp';
      var rad = Sc * Math.sqrt(sx * sx + sy * sy + sz * sz) * (isBox ? 0.5 : 1);
      var wx = cur.x + Sc * (bx * cs + bz * sn), wz = cur.z + Sc * (-bx * sn + bz * cs), wy = cur.y + Sc * by;
      if (rad >= 6000) return;
      if (nearest(wx, wz).d - rad < SAFE) return;
      if (cur.y + Sc * topL > cur.cap + 1) return;
      ps.set(wx, wy, wz);
      eu.set(0, yD + yaw, 0, 'YXZ'); qu.setFromEuler(eu);
      sc.set(Sc * sx, Sc * sy, Sc * sz);
      mtx.compose(ps, qu, sc);
      bucket[kind].push({ m: mtx.toArray(), c: colour });
      void cyo;
    }
    /* window lamps on the +z and +x faces of a block, kept at 35 percent, capped at 60 per district */
    function lampsFor(bx, bz, w, h, d, th, cnt) {
      var x0, z0, y0, r;
      for (x0 = -w / 2 + 80; x0 <= w / 2 - 40; x0 += 160) for (y0 = 200; y0 + 80 <= h - 100; y0 += 220) {
        if (cnt.n >= 60) return;
        if (rnd() < 0.35) { r = rot2(x0, d / 2 + 5, th); piece('lamp', bx + r.x, y0, bz + r.z, 60, 80, 10, th, 0xffffff); cnt.n++; }
      }
      for (z0 = -d / 2 + 80; z0 <= d / 2 - 40; z0 += 160) for (y0 = 200; y0 + 80 <= h - 100; y0 += 220) {
        if (cnt.n >= 60) return;
        if (rnd() < 0.35) { r = rot2(w / 2 + 5, z0, th); piece('lamp', bx + r.x, y0, bz + r.z, 10, 80, 60, th, 0xffffff); cnt.n++; }
      }
    }
    function emitDistrict(sp) {
      var nB, b, r, ang, bx, bz, w, d, h, th, wall, lc = { n: 0 }, hk, hx, hz, hr, ha, h2, tt, sxs, szs, s4, dr, dx, dz;
      cur = sp;
      /* base slab and, for side districts, the underside taper */
      piece('cyl', 0, -200, 0, 3000, 200, 3000, 0, SLAB);
      if (sp.side) piece('taper', 0, -200, 0, 2850, 1400, 2850, 0, UNDER);
      /* 16 to 22 flat-roofed blocks */
      nB = 16 + Math.floor(rnd() * 7);
      for (b = 0; b < nB; b++) {
        r = 2500 * Math.sqrt(rnd()); ang = rnd() * TWO_PI; bx = r * Math.cos(ang); bz = r * Math.sin(ang);
        w = 350 + rnd() * 450; d = 350 + rnd() * 450; h = 400 + rnd() * 1100;
        th = rnd() < 0.5 ? 0 : HALF_PI; wall = WALLS[Math.floor(rnd() * WALLS.length)];
        piece('box', bx, 0, bz, w, h, d, th, wall);
        piece('box', bx, h, bz, w + 40, 40, d + 40, th, mix(wall, 0x000000, 0.18));
        if (b % 3 === 2) piece('box', bx, h + 40, bz, w * 0.6, h * 0.6, d * 0.6, th, mix(wall, 0xffffff, 0.15));
        dr = rot2(0, d / 2 + 5, th);
        piece('box', bx + dr.x, 0, bz + dr.z, 80, 150, 10, th, DOOR);
        lampsFor(bx, bz, w, h, d, th, lc);
      }
      /* two domed halls */
      for (h2 = 0; h2 < 2; h2++) {
        r = 1200 + rnd() * 800; ang = rnd() * TWO_PI; hx = r * Math.cos(ang); hz = r * Math.sin(ang);
        piece('box', hx, 0, hz, 600, 500, 600, rnd() * TWO_PI, 0xd8c098);
        piece('dome', hx, 500, hz, 300, 300, 300, 0, DOMES[h2 % 2]);
      }
      /* two slim towers with a dome cap and a signal band */
      for (tt = 0; tt < 2; tt++) {
        r = 1800 + rnd() * 500; ang = rnd() * TWO_PI; hx = r * Math.cos(ang); hz = r * Math.sin(ang);
        piece('box', hx, 0, hz, 160, 2200, 160, rnd() * TWO_PI, WALLS[Math.floor(rnd() * WALLS.length)]);
        piece('dome', hx, 2200, hz, 120, 120, 120, 0, DOMES[1]);
        piece('box', hx, 1700, hz, 200, 40, 200, 0, RED);
      }
      /* one hero piece per district, cycling by district index */
      ang = rnd() * TWO_PI; hr = 800 * Math.sqrt(rnd()); hx = hr * Math.cos(ang); hz = hr * Math.sin(ang);
      hk = sp.index % 3;
      if (hk === 0) {
        th = rnd() < 0.5 ? 0 : HALF_PI;
        piece('box', hx, 0, hz, 700, 2600, 500, th, CONC[0]);
        lampsFor(hx, hz, 700, 2600, 500, th, lc);
      } else if (hk === 1) {
        for (sxs = -1; sxs <= 1; sxs += 2) for (szs = -1; szs <= 1; szs += 2) piece('box', hx + sxs * 200, 0, hz + szs * 200, 40, 1500, 40, 0, CONC[1]);
        piece('cyl', hx, 1500, hz, 320, 500, 320, 0, WATER);
        piece('dome', hx, 2000, hz, 320, 100, 320, 0, WATER);
      } else {
        for (s4 = 0; s4 < 4; s4++) piece('cyl', hx, s4 * 650, hz, 30, 650, 30, 0, s4 % 2 === 0 ? RED : OFFW);
        piece('lamp', hx, 2600, hz, 50, 50, 50, 0, 0xffffff);
      }
      void dx; void dz;
    }

    /* PLACEMENT A: side districts, spread along the course */
    function trySide(p0i, sd) {
      var P0 = PATH[p0i], rl = Math.sqrt(P0.r[0] * P0.r[0] + P0.r[2] * P0.r[2]) || 1, rx = P0.r[0] / rl, rz = P0.r[2] / rl, lat, cx, cz, nd;
      for (lat = 16000; lat <= 20000; lat += 1000) {
        cx = P0.p[0] + rx * sd * lat; cz = P0.p[2] + rz * sd * lat;
        nd = nearest(cx, cz);
        if (nd.d < 16000 || nd.d > 21000) continue;
        if (!farFrom(cx, cz, 7000)) continue;
        return { x: cx, z: cz, D: nd.d };
      }
      return null;
    }
    n = Math.max(8, Math.min(20, Math.round(PL / 30)));
    for (k = 0; k < n; k++) {
      idx = Math.min(PL - 1, Math.floor((k + 0.5) / n * PL));
      s = (k % 2) ? 1 : -1;
      spot = trySide(idx, s) || trySide(idx, -s);
      for (t = 1; !spot && t <= 4; t++) {
        j = Math.min(PL - 1, idx + 9 * t);
        spot = trySide(j, s) || trySide(j, -s);
      }
      if (!spot) continue;
      /* height rule: nothing above the cap, which is 700 under the lowest course point within reach */
      cap = lowY(spot.x, spot.z, spot.D + 4000) - CAP_GAP;
      slabTop = cap - HT; S = 1;
      if (slabTop < floorY) {
        if (cap - floorY < 400) continue;
        slabTop = floorY; S = Math.min(1, (cap - floorY) / HT);
      }
      placed.push({ x: spot.x, z: spot.z });
      emitDistrict({ x: spot.x, y: slabTop, z: spot.z, S: S, cap: cap, yD: rnd() * TWO_PI, side: true, index: placed.length - 1 });
    }

    /* PLACEMENT B: grounded finish arc on the arena floor, fanned out beyond the last course point */
    var last = PATH[PL - 1], fl = Math.sqrt(last.f[0] * last.f[0] + last.f[2] * last.f[2]) || 1;
    var fx = last.f[0] / fl, fz = last.f[2] / fl, ARC = [-70, -35, 0, 35, 70], capA = globalMinY - CAP_GAP, SA = Math.min(1, (capA - floorY) / HT);
    for (a = 0; a < ARC.length; a++) {
      var ang2 = ARC[a] * PI / 180, ca = Math.cos(ang2), sa = Math.sin(ang2);
      var ddx = fx * ca + fz * sa, ddz = -fx * sa + fz * ca;
      var acx = last.p[0] + ddx * 16500, acz = last.p[2] + ddz * 16500;
      var nda = nearest(acx, acz);
      if (nda.d - 3200 * SA < TRACK_D) continue;
      if (!farFrom(acx, acz, 5000)) continue;
      placed.push({ x: acx, z: acz });
      emitDistrict({ x: acx, y: floorY, z: acz, S: SA, cap: capA, yD: rnd() * TWO_PI, side: false, index: placed.length - 1 });
    }

    /* one InstancedMesh per non-empty bucket, exact counts */
    for (k = 0; k < KINDS.length; k++) {
      var kind = KINDS[k], arr = bucket[kind], im, jj;
      if (!arr.length) continue;
      im = new T.InstancedMesh(geoOf[kind], matOf[kind], arr.length);
      for (jj = 0; jj < arr.length; jj++) {
        M.fromArray(arr[jj].m); im.setMatrixAt(jj, M);
        col.setHex(arr[jj].c); im.setColorAt(jj, col);
      }
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.castShadow = false; im.receiveShadow = false;
      im.computeBoundingSphere();
      im.matrixAutoUpdate = false;
      group.add(im); meshes.push(im);
    }
    ctx.add(group);

    return function teardown() {
      try { if (group.parent) group.parent.remove(group); } catch (e) {}
      for (var m = 0; m < meshes.length; m++) { try { meshes[m].dispose(); } catch (e) {} }
      try { gBox.dispose(); gCyl.dispose(); gDome.dispose(); gTaper.dispose(); } catch (e) {}
      try { MAT.dispose(); LAMP.dispose(); } catch (e) {}
      meshes.length = 0; placed.length = 0;
      for (var kk = 0; kk < KINDS.length; kk++) bucket[KINDS[kk]].length = 0;
    };
  }
})();
