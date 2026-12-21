/* ANDES - detail layer 2: ten low natural / sacred landmarks on the RIGHT side of the course (Apu Spirit Ruins).
   Wraps the base 'andes' theme (theme_andes.js, plus the arena layer) and adds, on the right only: a ring of standing stones,
   a waterfall mesa with a pool, a sacred ceiba tree, a sacred lagoon with reeds, a rune boulder field and a chakana stepped cross.
   Palette and style match theme_andes.js: mossy Inca stone, leaf greens, bark, teal and gold HDR glow (so bloom catches it).
   Clearance rules (the players complained that scenery blocked the track):
   - each landmark sits on the RIGHT side only (sideOf === +1 at its nearest course point), and its centre is at least
     2500 + R + 150 units from every course point, with the whole footprint within 8200 units of the course;
   - its base sits 1750 units under the nearest course point, and it is scaled down uniformly so that its top stays
     700 units under the lowest course point within reach (a landmark that cannot fit at least 400 units is skipped);
   - a final per-piece check drops any piece whose centre is closer than 2500 + its own reach, or whose top is above the ceiling.
   Everything is static: built synchronously, InstancedMesh only (six draw calls in total), no shadows, no textures,
   no animation, no per-frame allocations, no franchise assets. Teardown removes the group and disposes every
   InstancedMesh, geometry and material it created. Layout is deterministic from the seed 0xB22. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'andes') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('andes l2', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var PI = Math.PI, TWO_PI = PI * 2;
  var K = 10, SEED = 0xB22;
  var CLEAR = 2500, LAT_EXTRA = 150, FAR = 8200, GAP_TOP = 700, DEPTH = 1750, SCALE_H = 900, MIN_AVAIL = 400;
  var CEIL_REACH = 1500, SPACING = 500, LAT_STEP = 300;
  var BOX = 0, CYL = 1, CONE = 2, BLOB = 3, GLOW = 4, WATER = 5;

  /* palette from theme_andes.js (stone, moss and leaf greens, bark, lagoon water) */
  var STONE = [0x6c7266, 0x5f6657, 0x787c6e, 0x566450, 0x686b60, 0x6f6d62];
  var MOSS = [0x2f7424, 0x52a032, 0x34572a, 0x1d3818];
  var BARK = 0x5e4129, LAGOON = 0x2f8f8a, PALE = 0xbfeee6;
  var GOLD = [2.0, 1.5, 0.3], TEAL = [0.3, 1.8, 1.5];   /* HDR on purpose: bloom catches them */

  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function pick(rnd, arr) { return arr[Math.floor(rnd() * arr.length)]; }
  /* yaw that turns a piece's local z axis radially, so its broad face points at the landmark centre */
  function facing(a) { return PI / 2 - a; }
  /* piece: k kind, (x,y,z) landmark-local, a/b/c sizes (BOX and WATER: width, height, depth; CYL and CONE: radius, height;
     BLOB: radii x, y, z; GLOW: radius), col a hex (palette variance applied) or an HDR [r,g,b] array, o: yaw, tx, tz, nv */
  function pc(k, x, y, z, a, b, c, col, o) {
    o = o || {};
    return { k: k, x: x, y: y, z: z, a: a, b: b, c: c, col: col, yaw: o.yaw || 0, tx: o.tx || 0, tz: o.tz || 0, nv: !!o.nv || Array.isArray(col) };
  }
  function mound(R) { return pc(BLOB, 0, -40, 0, R * 1.05, 320, R * 1.05, 0x34572a); }

  /* ---------- landmark recipes (local units before S) ---------- */
  function makeStones(rnd) {
    var out = [], n, a, c, s, h, r = 1100;
    for (n = 0; n < 12; n++) {
      a = n / 12 * TWO_PI; c = Math.cos(a); s = Math.sin(a); h = 520 + rnd() * 240;
      out.push(pc(BOX, c * r, 0, s * r, 120, h, 90, pick(rnd, STONE), { yaw: facing(a), tz: (rnd() - 0.5) * 0.12 }));
      if (n % 2 === 0) out.push(pc(GLOW, c * (r - 45), h - 60, s * (r - 45), 30, 30, 30, TEAL));
    }
    out.push(pc(CYL, 0, 0, 0, 260, 90, 260, pick(rnd, STONE)));
    out.push(pc(GLOW, 0, 220, 0, 80, 80, 80, GOLD));
    return out;
  }

  function makeMesa(rnd) {
    var out = [], k, a, c, s, r, d = 300;
    out.push(pc(CYL, 0, 0, 0, 1200, 520, 1200, 0x5f6657));
    out.push(pc(CYL, 0, 520, 0, 900, 260, 900, 0x787c6e));
    out.push(pc(CYL, 0, 780, 0, 880, 14, 880, 0x34572a));
    out.push(pc(WATER, -200, 0, 1215, 170, 780, 30, PALE, { nv: true }));
    out.push(pc(WATER, 0, 0, 1215, 170, 780, 30, PALE, { nv: true }));
    out.push(pc(WATER, 200, 0, 1215, 170, 780, 30, PALE, { nv: true }));
    out.push(pc(CYL, 0, 4, 1215, 280, 12, 280, LAGOON, { nv: true }));
    for (k = 0; k < 6; k++) {
      a = k / 6 * TWO_PI + (rnd() - 0.5) * 0.4; r = 120 + rnd() * 80; c = Math.cos(a); s = Math.sin(a);
      out.push(pc(BLOB, c * d, r * 0.5, 1215 + s * d, r, r * 0.7, r, pick(rnd, STONE)));
    }
    return out;
  }

  function makeCeiba(rnd) {
    var out = [], k, a, c, s, rad;
    out.push(pc(CYL, 0, 0, 0, 160, 540, 160, BARK));
    for (k = 0; k < 6; k++) {
      a = k / 6 * TWO_PI; c = Math.cos(a); s = Math.sin(a);
      out.push(pc(BOX, c * 230, 0, s * 230, 60, 300, 420, BARK, { yaw: facing(a), tx: 0.35 }));
    }
    out.push(pc(BLOB, 0, 680, 0, 520, 130, 520, pick(rnd, MOSS)));
    for (k = 0; k < 6; k++) {
      a = k / 6 * TWO_PI + rnd() * 0.3; c = Math.cos(a); s = Math.sin(a); rad = 420 + rnd() * 200;
      out.push(pc(BLOB, c * 480, 620 + rnd() * 120, s * 480, rad, 130, rad, pick(rnd, MOSS)));
    }
    for (k = 0; k < 6; k++) {
      a = k / 6 * TWO_PI;
      out.push(pc(GLOW, Math.cos(a) * 520, 470, Math.sin(a) * 520, 22, 22, 22, GOLD));
    }
    for (k = 0; k < 10; k++) {
      a = k / 10 * TWO_PI;
      out.push(pc(BLOB, Math.cos(a) * 950, 60, Math.sin(a) * 950, 110, 110, 110, pick(rnd, MOSS)));
    }
    return out;
  }

  function makeLagoon(rnd) {
    var out = [], k, a, c, s, r, h;
    out.push(pc(CYL, 0, 0, 0, 1200, 10, 1200, LAGOON, { nv: true }));
    for (k = 0; k < 40; k++) {
      a = k / 40 * TWO_PI + rnd() * 0.05; c = Math.cos(a); s = Math.sin(a); r = 1220 + rnd() * 80; h = 160 + rnd() * 100;
      out.push(pc(CONE, c * r, 0, s * r, 28, h, 28, pick(rnd, MOSS)));
    }
    out.push(pc(CYL, 0, 0, 0, 200, 60, 200, pick(rnd, STONE)));
    out.push(pc(BOX, 0, 60, 0, 80, 420, 60, pick(rnd, STONE)));
    out.push(pc(GLOW, 0, 520, 0, 36, 36, 36, GOLD));
    out.push(pc(BOX, 0, 0, 1100, 160, 30, 160, pick(rnd, STONE)));
    out.push(pc(BOX, 0, 0, 700, 160, 30, 160, pick(rnd, STONE)));
    out.push(pc(BOX, 0, 0, 300, 160, 30, 160, pick(rnd, STONE)));
    for (k = 0; k < 4; k++) {
      a = k * PI / 2 + 0.3; c = Math.cos(a); s = Math.sin(a);
      out.push(pc(BLOB, c * 1200, 60, s * 1200, 150, 100, 150, pick(rnd, STONE)));
    }
    return out;
  }

  function makeRunes(rnd) {
    var out = [], n, m, f, a, c, s, r, d, h, col;
    for (n = 0; n < 9; n++) {
      r = 180 + rnd() * 240; d = Math.sqrt(rnd()) * (1250 - r); a = rnd() * TWO_PI; c = Math.cos(a); s = Math.sin(a);
      col = n < 3 ? pick(rnd, MOSS) : pick(rnd, STONE);
      out.push(pc(BLOB, c * d, r * 0.4, s * d, r, r * 0.7, r, col));
    }
    for (m = 0; m < 3; m++) {
      a = m * TWO_PI / 3 + 0.3; c = Math.cos(a); s = Math.sin(a); h = 600 + rnd() * 220;
      out.push(pc(BOX, c * 400, 0, s * 400, 150, h, 110, pick(rnd, STONE), { yaw: facing(a) }));
      for (f = 0; f < 3; f++) {
        out.push(pc(GLOW, c * 345, h * [0.35, 0.55, 0.75][f], s * 345, 26, 26, 26, TEAL));
      }
    }
    return out;
  }

  function makeChakana(rnd) {
    var out = [];
    out.push(pc(BOX, 0, 0, 0, 2600, 90, 860, pick(rnd, STONE)));
    out.push(pc(BOX, 0, 0, 0, 860, 90, 2600, pick(rnd, STONE)));
    out.push(pc(BOX, 0, 90, 0, 1900, 90, 620, 0x787c6e));
    out.push(pc(BOX, 0, 90, 0, 620, 90, 1900, 0x787c6e));
    out.push(pc(BOX, 0, 180, 0, 1200, 90, 400, 0x34572a));
    out.push(pc(BOX, 0, 180, 0, 400, 90, 1200, 0x34572a));
    out.push(pc(CYL, 0, 270, 0, 220, 60, 220, pick(rnd, STONE)));
    out.push(pc(GLOW, 0, 430, 0, 90, 90, 90, GOLD));
    out.push(pc(GLOW, 1200, 130, 0, 30, 30, 30, TEAL));
    out.push(pc(GLOW, -1200, 130, 0, 30, 30, 30, TEAL));
    out.push(pc(GLOW, 0, 130, 1200, 30, 30, 30, TEAL));
    out.push(pc(GLOW, 0, 130, -1200, 30, 30, 30, TEAL));
    return out;
  }

  var RECIPES = [
    { R: 1300, make: makeStones },
    { R: 1500, make: makeMesa },
    { R: 1100, make: makeCeiba },
    { R: 1350, make: makeLagoon },
    { R: 1400, make: makeRunes },
    { R: 1450, make: makeChakana }
  ];

  /* blob geometry: icosahedron with each unique vertex pushed in or out by 0.85..1.15 once, so shared corners stay closed */
  function blobGeometry(T, rnd) {
    var g = new T.IcosahedronGeometry(1, 1), p = g.attributes.position, map = {}, k, x, y, z, f, key;
    for (k = 0; k < p.count; k++) {
      x = p.getX(k); y = p.getY(k); z = p.getZ(k);
      key = x.toFixed(4) + '|' + y.toFixed(4) + '|' + z.toFixed(4);
      if (map[key] === undefined) map[key] = 0.85 + rnd() * 0.3;
      f = map[key];
      p.setXYZ(k, x * f, y * f, z * f);
    }
    p.needsUpdate = true;
    g.computeVertexNormals();
    return g;
  }

  function build(ctx) {
    if (!ctx.path || ctx.path.length < 8) return null;
    var T = ctx.THREE || window.THREE, path = ctx.path, PL = path.length, k, i, j, n;
    var group = new T.Group(); ctx.add(group);
    var rnd = prng(SEED), ims = [], NR = [], placed = [], bucket = [[], [], [], [], [], []];

    /* normalised right vector per course point */
    for (i = 0; i < PL; i++) {
      var r0 = path[i].r || [1, 0, 0], rl = Math.sqrt(r0[0] * r0[0] + r0[2] * r0[2]) || 1;
      NR.push([r0[0] / rl, r0[2] / rl]);
    }

    /* nearest course point to (x,z), plus the lowest course point within reach (1e18 if none) */
    function scan(x, z, reach) {
      var best = 1e30, bi = 0, minY = 1e18, lim = reach * reach, q, dx, dz, d;
      for (q = 0; q < PL; q++) {
        dx = x - path[q].p[0]; dz = z - path[q].p[2]; d = dx * dx + dz * dz;
        if (d < best) { best = d; bi = q; }
        if (d < lim && path[q].p[1] < minY) minY = path[q].p[1];
      }
      return { d: Math.sqrt(best), i: bi, minY: minY };
    }
    /* +1 on the right of the course at point i, -1 on the left */
    function sideOf(x, z, q) {
      return ((x - path[q].p[0]) * NR[q][0] + (z - path[q].p[2]) * NR[q][1]) > 0 ? 1 : -1;
    }

    var solidMat = new T.MeshLambertMaterial({ color: 0xffffff, flatShading: true });
    var glowMat = new T.MeshBasicMaterial({ color: 0xffffff, fog: false });
    var waterMat = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7, depthWrite: false });
    var boxGeo = new T.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
    var cylGeo = new T.CylinderGeometry(1, 1, 1, 10).translate(0, 0.5, 0);
    var coneGeo = new T.ConeGeometry(1, 1, 6).translate(0, 0.5, 0);
    var blobGeo = blobGeometry(T, rnd);
    var glowGeo = new T.IcosahedronGeometry(1, 0);
    var waterGeo = new T.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
    var geos = [boxGeo, cylGeo, coneGeo, blobGeo, glowGeo, waterGeo];
    var mats = [solidMat, solidMat, solidMat, solidMat, glowMat, waterMat];

    for (k = 0; k < K; k++) {
      var rec = RECIPES[k % 6], R = rec.R, spot = null, att, lat, pt, pi, nr, cx, cz, sn, ceil, baseY, avail, ok, idx0, step;
      idx0 = Math.floor((k + 0.5) / K * PL);
      step = Math.max(1, Math.floor(PL / K / 5));
      for (att = 0; att < 10 && !spot; att++) {
        pi = (idx0 + att * step) % PL; pt = path[pi]; nr = NR[pi];
        for (lat = CLEAR + LAT_EXTRA + R; lat <= FAR - R && !spot; lat += LAT_STEP) {
          cx = pt.p[0] + nr[0] * lat; cz = pt.p[2] + nr[1] * lat;
          sn = scan(cx, cz, CLEAR + R + CEIL_REACH);
          if (sn.d < CLEAR + LAT_EXTRA + R || sn.d + R > FAR) continue;
          if (sideOf(cx, cz, sn.i) !== 1) continue;
          /* ceiling: lowest course point within reach minus the gap; if nothing is in reach, the nearest point is the conservative bound */
          ceil = (sn.minY < 1e17 ? sn.minY : path[sn.i].p[1]) - GAP_TOP;
          baseY = path[sn.i].p[1] - DEPTH;
          avail = ceil - baseY;
          if (avail < MIN_AVAIL) continue;
          ok = true;
          for (j = 0; j < placed.length; j++) {
            if (Math.hypot(cx - placed[j].x, cz - placed[j].z) < R + placed[j].R + SPACING) { ok = false; break; }
          }
          if (!ok) continue;
          spot = {
            x: cx, z: cz, R: R, baseY: baseY, ceil: ceil, S: Math.min(1, avail / SCALE_H),
            yaw: Math.atan2(path[sn.i].p[0] - cx, path[sn.i].p[2] - cz)
          };
        }
      }
      if (!spot) continue;
      placed.push({ x: spot.x, z: spot.z, R: R });

      var pieces = [mound(R)].concat(rec.make(rnd));
      var S = spot.S, cY = Math.cos(spot.yaw), sY = Math.sin(spot.yaw);
      for (n = 0; n < pieces.length; n++) {
        var p = pieces[n], lx = p.x * S, lz = p.z * S;
        var wx = spot.x + lx * cY + lz * sY, wz = spot.z - lx * sY + lz * cY, wy = spot.baseY + p.y * S;
        var sx, sy, sz, reach, top;
        if (p.k === BOX || p.k === WATER || p.k === BLOB) { sx = p.a * S; sy = p.b * S; sz = p.c * S; }
        else if (p.k === CYL || p.k === CONE) { sx = p.a * S; sy = p.b * S; sz = sx; }
        else { sx = sy = sz = p.a * S; }
        if (p.k === BOX || p.k === WATER) {
          reach = Math.sqrt(sx * sx + sz * sz) / 2 + sy * (Math.abs(Math.sin(p.tx)) + Math.abs(Math.sin(p.tz)));
          top = wy + sy;
        } else if (p.k === BLOB) {
          reach = Math.max(sx, sz) * 1.15; top = wy + sy * 1.15;
        } else {
          reach = sx; top = wy + sy * (p.k === GLOW ? 1.15 : 1);
        }
        /* final safety net: drop any piece that would enter the band or rise above the ceiling */
        if (top > spot.ceil) continue;
        if (scan(wx, wz, 0).d < CLEAR + reach) continue;

        var col;
        if (Array.isArray(p.col)) col = new T.Color(p.col[0], p.col[1], p.col[2]);
        else { col = new T.Color(p.col); if (!p.nv) col.multiplyScalar(0.85 + rnd() * 0.25); }
        var eu = new T.Euler(p.tx, spot.yaw + p.yaw, p.tz, 'YXZ');
        var qu = new T.Quaternion().setFromEuler(eu);
        var mtx = new T.Matrix4().compose(new T.Vector3(wx, wy, wz), qu, new T.Vector3(sx, sy, sz));
        bucket[p.k].push({ m: mtx, c: col });
      }
    }

    /* six InstancedMeshes in total, one per kind */
    for (k = 0; k < 6; k++) {
      var list = bucket[k];
      if (!list.length) continue;
      var im = new T.InstancedMesh(geos[k], mats[k], list.length);
      for (n = 0; n < list.length; n++) { im.setMatrixAt(n, list[n].m); im.setColorAt(n, list[n].c); }
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.castShadow = false; im.receiveShadow = false; im.frustumCulled = false;
      group.add(im); ims.push(im);
    }

    return function () {
      try { if (group.parent) group.parent.remove(group); } catch (e) {}
      for (var a = 0; a < ims.length; a++) { try { ims[a].dispose(); } catch (e) {} }
      for (var b = 0; b < geos.length; b++) { try { geos[b].dispose(); } catch (e) {} }
      try { solidMat.dispose(); } catch (e) {}
      try { glowMat.dispose(); } catch (e) {}
      try { waterMat.dispose(); } catch (e) {}
      ims.length = 0;
    };
  }
})();
