/* DARK PANTRY - detail layer 1: floor landmarks on the LEFT side of the course. Wraps the base 'pantry' theme
   (theme_pantry.js) and adds giant kitchen objects standing on the arena floor (FLOOR_Y = lowest path y - 2500, as in
   theme_pantry_arena.js): a tin tower, a mason jar trio, a bottle cluster, a plate stack with a bowl of fruit, a
   turned pepper mill beside a tin shaker, and a copper kettle with two mugs. Placement is computed from ctx.path on
   every apply, using only the left side (minus the path right vector) and a 6400 outer limit. Each piece clears every
   course point by 2500 plus its footprint, sits at least 700 under the lowest course point within 5600 horizontal
   reach, and never enters the flight space. Pieces without a plinth get a flat spilled-flour disc; short pieces get a
   kitchen-counter plinth. Up to 26 pieces.
   Draw calls: 4 (one InstancedMesh each for box, cylinder, cone and sphere; one shared MeshLambertMaterial with per-
   instance colour). Fully static: no lights, no shadows, no textures, no ctx.addAnimated, no per-frame work.
   Teardown removes the group and disposes every InstancedMesh, geometry and the material. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'pantry') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('pantry l1', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var K_BOX = 0, K_CYL = 1, K_CONE = 2, K_SPH = 3;
  var FLOOR_DROP = 2500, STAND = 2, CLEAR = 2500, SAFE_BELOW = 700, REACH = 5600, OUTER = 6400;
  var MAX_PIECES = 26, SIDE = -1, LATS = [4300, 5100, 3700, 5800];
  var PI2 = Math.PI * 2;

  function prng(seed) {
    var s = seed >>> 0;
    return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  }
  function mk(k, c, p, s, r) { return { k: k, c: c, p: p, s: s, r: r }; }
  /* part helpers: (x, y, z) is the base centre of the part, sizes are radii and heights in piece-local units */
  function cyl(c, x, y, z, r, h) { return mk(K_CYL, c, [x, y, z], [r, h, r], [0, 0, 0]); }
  function cone(c, x, y, z, r, h, rz) { return mk(K_CONE, c, [x, y, z], [r, h, r], [0, 0, rz || 0]); }
  function sph(c, x, y, z, rx, ry, rz) { return mk(K_SPH, c, [x, y, z], [rx, ry, rz], [0, 0, 0]); }

  /* sample points on the unit shape of each kind, used to measure the true horizontal reach and height of a part */
  function samplesFor(k) {
    var out = [], a, ph, j, n = 16;
    if (k === K_BOX) {
      var xs = [-0.5, 0.5], zs = [-0.5, 0.5], ys = [0, 1], p, q, r;
      for (p = 0; p < 2; p++) for (q = 0; q < 2; q++) for (r = 0; r < 2; r++) out.push(xs[p], ys[r], zs[q]);
    } else if (k === K_SPH) {
      for (a = 0; a < n; a++) for (j = 0; j <= 8; j++) {
        var t = a / n * PI2; ph = j / 8 * Math.PI;
        out.push(Math.cos(t) * Math.sin(ph), Math.cos(ph), Math.sin(t) * Math.sin(ph));
      }
    } else {
      for (a = 0; a < n; a++) {
        var u = a / n * PI2;
        out.push(Math.cos(u), 0, Math.sin(u));
        if (k === K_CYL) out.push(Math.cos(u), 1, Math.sin(u));
      }
      if (k === K_CONE) out.push(0, 1, 0);
    }
    return out;
  }
  var SAMPLES = [samplesFor(K_BOX), samplesFor(K_CYL), samplesFor(K_CONE), samplesFor(K_SPH)];

  /* six set pieces, built only from unit primitives, all in piece-local units with y up from 0 */
  function catalogue() {
    var parts, i, a, x, z, h, c, j;

    /* 1. tin tower: four stacked tins, each with a paper-label band and a thin dark lid ring */
    parts = [];
    var offs = [[0, 0], [28, -18], [-22, 20], [16, 26]], rad = [340, 322, 308, 300];
    var tins = [0x8a8a90, 0x5a5048, 0x8a8a90, 0x5a5048], labs = [0x8a6a3c, 0xcfc3a4, 0x6a4c2a, 0x8a6a3c];
    for (i = 0; i < 4; i++) {
      var b = i * 500;
      parts.push(cyl(tins[i], offs[i][0], b, offs[i][1], rad[i], 500));
      parts.push(cyl(labs[i], offs[i][0], b + 150, offs[i][1], rad[i] + 8, 240));
      parts.push(cyl(0x4a3626, offs[i][0], b + 460, offs[i][1], rad[i] + 15, 40));
    }
    var tinTower = { parts: parts };

    /* 2. mason jar trio: glass, a contents band in the lower 60 percent, and a metal lid */
    parts = [];
    var J = [[0, -323, 800, 0xc89a60], [280, 162, 1000, 0xc4602c], [-280, 162, 700, 0xe6d2b6]];
    for (i = 0; i < 3; i++) {
      var jr = J[i];
      parts.push(cyl(0x9aa89a, jr[0], 0, jr[1], 255, jr[2]));
      parts.push(cyl(jr[3], jr[0], 0, jr[1], 262, jr[2] * 0.6));
      parts.push(cyl(0x8a8a90, jr[0], jr[2], jr[1], 230, 90));
    }
    var jars = { parts: parts };

    /* 3. bottle cluster: five bottles of different heights with cone shoulders, necks and corks */
    parts = [];
    var HS = [700, 900, 1100, 800, 1000];
    for (i = 0; i < 5; i++) {
      a = i / 5 * PI2; x = Math.cos(a) * 300; z = Math.sin(a) * 300; h = HS[i];
      c = (i % 2 === 0) ? 0x3a4a34 : 0x5a3a26;
      parts.push(cyl(c, x, 0, z, 150, h));
      parts.push(cone(c, x, h, z, 150, 220));
      parts.push(cyl(c, x, h + 100, z, 50, 300));
      parts.push(cyl(0x6a4c2a, x, h + 400, z, 55, 90));
    }
    var bottles = { parts: parts };

    /* 4. plate stack with a bowl of fruit: nine thin discs, a half-sphere bowl, five fruit */
    parts = [];
    for (i = 0; i < 9; i++) parts.push(cyl(i % 2 === 0 ? 0xe0d0c0 : 0xd0c0b0, 0, i * 57, 0, 520, 45));
    parts.push(sph(0xe6d2b6, 0, 501, 0, 380, 190, 380));
    for (j = 0; j < 5; j++) {
      a = j / 5 * PI2;
      parts.push(sph(j % 2 === 0 ? 0xc4602c : 0xc89a60, Math.cos(a) * 170, 671, Math.sin(a) * 170, 80, 80, 80));
    }
    var plates = { parts: parts };

    /* 5. pepper mill (turned baluster) beside a tin salt shaker with a dome top */
    parts = [];
    var mx = -220, wood = 0x6a4c2a, knob = 0x8a6a3c;
    parts.push(cyl(wood, mx, 0, 0, 200, 120));
    parts.push(cyl(wood, mx, 120, 0, 150, 100));
    parts.push(cyl(wood, mx, 200, 0, 120, 120));
    parts.push(sph(knob, mx, 520, 0, 260, 260, 260));
    parts.push(cyl(wood, mx, 700, 0, 120, 200));
    parts.push(sph(knob, mx, 1050, 0, 200, 200, 200));
    parts.push(cyl(wood, mx, 1200, 0, 110, 250));
    parts.push(cyl(wood, mx, 1400, 0, 100, 120));
    parts.push(sph(knob, mx, 1620, 0, 170, 170, 170));
    parts.push(cyl(wood, mx, 1750, 0, 90, 200));
    parts.push(sph(knob, mx, 2050, 0, 120, 120, 120));
    parts.push(cyl(wood, mx, 2080, 0, 60, 120));
    parts.push(cyl(0x8a8a90, 300, 0, 0, 240, 1100));
    parts.push(sph(0x5a5048, 300, 1100, 0, 240, 120, 240));
    var millShaker = { parts: parts };

    /* 6. kettle and mugs: squashed copper body, cone lid, knob, tilted spout, two cream mugs */
    parts = [];
    parts.push(sph(0xb06a3a, 0, 340, 0, 480, 340, 480));
    parts.push(cone(0x8a8a90, 0, 660, 0, 200, 170));
    parts.push(sph(0x5a5048, 0, 850, 0, 60, 60, 60));
    parts.push(cone(0xb06a3a, 460, 300, 0, 90, 300, -0.9));
    parts.push(cyl(0xe6d2b6, -450, 0, 420, 180, 320));
    parts.push(cyl(0xe6d2b6, 450, 0, 420, 180, 320));
    var kettle = { parts: parts };

    return [tinTower, jars, bottles, plates, millShaker, kettle];
  }

  function build(ctx) {
    var T = ctx.THREE || window.THREE, path = ctx.path;
    if (!T || !path || path.length < 8 || !ctx.add) return null;
    var NP = path.length, i, j, k, q, t, a;
    var PX = new Float64Array(NP), PY = new Float64Array(NP), PZ = new Float64Array(NP);
    var RX = new Float64Array(NP), RZ = new Float64Array(NP), minY = Infinity;
    for (i = 0; i < NP; i++) {
      PX[i] = path[i].p[0]; PY[i] = path[i].p[1]; PZ[i] = path[i].p[2];
      var rx = path[i].r ? path[i].r[0] : 1, rz = path[i].r ? path[i].r[2] : 0, hl = Math.hypot(rx, rz);
      if (!(hl > 0)) { rx = 1; rz = 0; hl = 1; }
      RX[i] = rx / hl; RZ[i] = rz / hl;
      if (PY[i] < minY) minY = PY[i];
    }
    var FLOOR_Y = minY - FLOOR_DROP, BASE = FLOOR_Y + STAND;

    /* nearest course point (horizontal) and the lowest course point within reach */
    function scan(x, z, reach) {
      var best = Infinity, bi = 0, low = Infinity, j2, dx, dz, d;
      for (j2 = 0; j2 < NP; j2++) {
        dx = x - PX[j2]; dz = z - PZ[j2]; d = Math.sqrt(dx * dx + dz * dz);
        if (d < best) { best = d; bi = j2; }
        if (d < reach && PY[j2] < low) low = PY[j2];
      }
      return { d: best, i: bi, lowY: low };
    }
    function sideOf(x, z, j2) {
      var v = (x - PX[j2]) * RX[j2] + (z - PZ[j2]) * RZ[j2];
      return v > 0 ? 1 : (v < 0 ? -1 : 0);
    }
    /* measures the part matrices, the true horizontal reach (rawR) and height (rawH) with the base at y = 0 */
    function prepare(tp) {
      var minPy = Infinity, maxPy = -Infinity, maxR = 0, p, m, sm, v, n2;
      for (p = 0; p < tp.parts.length; p++) {
        var pt = tp.parts[p];
        m = new T.Matrix4().compose(new T.Vector3(pt.p[0], pt.p[1], pt.p[2]),
          new T.Quaternion().setFromEuler(new T.Euler(pt.r[0], pt.r[1], pt.r[2])),
          new T.Vector3(pt.s[0], pt.s[1], pt.s[2]));
        pt.m = m;
        sm = SAMPLES[pt.k];
        for (n2 = 0; n2 < sm.length; n2 += 3) {
          v = new T.Vector3(sm[n2], sm[n2 + 1], sm[n2 + 2]).applyMatrix4(m);
          if (v.y < minPy) minPy = v.y;
          if (v.y > maxPy) maxPy = v.y;
          var rr = Math.sqrt(v.x * v.x + v.z * v.z);
          if (rr > maxR) maxR = rr;
        }
      }
      for (p = 0; p < tp.parts.length; p++) tp.parts[p].m.elements[13] -= minPy;
      tp.rawH = maxPy - minPy;
      tp.rawR = maxR;
      return tp;
    }
    /* one candidate placement; returns the accepted record or null */
    function tryPlace(tp, x, z, yaw, acc) {
      var sc = scan(x, z, REACH), avail, S, R0, hS, plinth, R, pw = 0, plH = 0, lift = 0, top, q2, dx, dz;
      if (!isFinite(sc.lowY)) return null;
      avail = sc.lowY - SAFE_BELOW - FLOOR_Y;
      if (avail < 900) return null;
      S = Math.min(avail * 0.9 / tp.rawH, 1000 / tp.rawR, 3.2);
      R0 = tp.rawR * S; hS = tp.rawH * S;
      plinth = hS < avail * 0.55;
      R = R0;
      if (plinth) { pw = R0 * 0.95; plH = Math.min(avail * 0.9 - hS - 60, 5000); lift = plH + 60; R = R0 * 1.35; }
      if (!(sc.d >= CLEAR + R + 150)) return null;
      if (!(sc.d + R <= OUTER)) return null;
      if (sideOf(x, z, sc.i) !== SIDE) return null;
      top = BASE + lift + hS;
      if (!(top <= sc.lowY - SAFE_BELOW)) return null;
      for (q2 = 0; q2 < acc.length; q2++) {
        dx = x - acc[q2].x; dz = z - acc[q2].z;
        if (Math.sqrt(dx * dx + dz * dz) < R + acc[q2].R + 300) return null;
      }
      return { tpl: tp, x: x, z: z, yaw: yaw, S: S, R: R, R0: R0, plinth: plinth, pw: pw, plH: plH, lift: lift, top: top };
    }

    var CAT = catalogue(), rnd = prng(7101);
    for (i = 0; i < CAT.length; i++) prepare(CAT[i]);
    var STEP = Math.max(4, Math.round(NP / 28));

    var acc = [], cnt = 0, tpl, yaw, start, lat, res;
    for (a = 6; a <= NP - 7 && acc.length < MAX_PIECES; a += STEP) {
      tpl = CAT[cnt % CAT.length];
      yaw = rnd() * PI2;
      start = cnt % LATS.length;
      res = null;
      for (t = 0; t < LATS.length && !res; t++) {
        lat = LATS[(start + t) % LATS.length];
        res = tryPlace(tpl, PX[a] + SIDE * RX[a] * lat, PZ[a] + SIDE * RZ[a] * lat, yaw, acc);
      }
      cnt++;
      if (res) acc.push(res);
    }

    /* re-verify every accepted piece against the final scan and drop any that fail */
    var keep = [];
    for (q = 0; q < acc.length; q++) {
      var sc2 = scan(acc[q].x, acc[q].z, REACH);
      if (isFinite(sc2.lowY) && sc2.d >= CLEAR + acc[q].R + 150 && acc[q].top <= sc2.lowY - SAFE_BELOW) keep.push(acc[q]);
    }
    if (!keep.length) return null;

    /* collect instance matrices and colours per primitive kind */
    var bm = [[], [], [], []], bc = [[], [], [], []];
    var UP = new T.Vector3(0, 1, 0), IDQ = new T.Quaternion();
    for (q = 0; q < keep.length; q++) {
      var pc = keep[q], tp2 = pc.tpl, S2 = pc.S;
      var Pm = new T.Matrix4().compose(new T.Vector3(pc.x, BASE + pc.lift, pc.z),
        new T.Quaternion().setFromAxisAngle(UP, pc.yaw), new T.Vector3(S2, S2, S2));
      for (j = 0; j < tp2.parts.length; j++) {
        var part = tp2.parts[j];
        bm[part.k].push(new T.Matrix4().multiplyMatrices(Pm, part.m));
        bc[part.k].push(part.c);
      }
      if (pc.plinth) {
        bm[K_BOX].push(new T.Matrix4().compose(new T.Vector3(pc.x, BASE, pc.z), IDQ,
          new T.Vector3(2 * pc.pw, pc.plH, 2 * pc.pw)));
        bc[K_BOX].push(0x4a3626);
        bm[K_BOX].push(new T.Matrix4().compose(new T.Vector3(pc.x, BASE + pc.plH, pc.z), IDQ,
          new T.Vector3(2 * pc.pw, 60, 2 * pc.pw)));
        bc[K_BOX].push(0x6a5a48);
      } else {
        bm[K_CYL].push(new T.Matrix4().compose(new T.Vector3(pc.x, BASE, pc.z), IDQ,
          new T.Vector3(pc.R0 * 0.95, 4, pc.R0 * 0.95)));
        bc[K_CYL].push(0xcfc3a4);
      }
    }

    /* unit geometries (base at y = 0), one shared material, one InstancedMesh per kind */
    var gb = new T.BoxGeometry(1, 1, 1); gb.translate(0, 0.5, 0);
    var gc = new T.CylinderGeometry(1, 1, 1, 12); gc.translate(0, 0.5, 0);
    var gk = new T.ConeGeometry(1, 1, 10); gk.translate(0, 0.5, 0);
    var gs = new T.SphereGeometry(1, 10, 7);
    var geos = [gb, gc, gk, gs];
    var mat = new T.MeshLambertMaterial({ color: 0xffffff });
    var group = new T.Group(), meshes = [], col = new T.Color();

    for (k = 0; k < 4; k++) {
      var n = bm[k].length;
      if (!n) continue;
      var im = new T.InstancedMesh(geos[k], mat, n);
      for (i = 0; i < n; i++) {
        im.setMatrixAt(i, bm[k][i]);
        im.setColorAt(i, col.setHex(bc[k][i]));
      }
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.computeBoundingSphere();
      im.castShadow = false;
      im.receiveShadow = false;
      group.add(im);
      meshes.push(im);
    }
    ctx.add(group);

    return function teardown() {
      try { if (group.parent) group.parent.remove(group); } catch (e) {}
      for (var m = 0; m < meshes.length; m++) { try { meshes[m].dispose(); } catch (e) {} }
      for (var g = 0; g < geos.length; g++) { try { geos[g].dispose(); } catch (e) {} }
      try { mat.dispose(); } catch (e) {}
      meshes.length = 0;
      for (var b2 = 0; b2 < 4; b2++) { bm[b2].length = 0; bc[b2].length = 0; }
      keep.length = 0; acc.length = 0;
    };
  }
})();
