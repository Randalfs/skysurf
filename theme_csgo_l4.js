/* CSGO - sky layer 4: distant peach-lit cloud banks and high cirrus streaks.
   Wraps the base 'csgo' theme (theme_csgo.js) and fills the far sky with static, world-placed geometry.
   Tier 1: cloud banks flanking the course 26000-32000 units sideways and well above it. Each bank is a streak of
   5-8 low-poly puffs (the same peach-lit icosahedron look as the base theme's clouds) laid along the travel direction.
   Tier 2: long thin cirrus streaks, 3-4 stretched puffs end to end, higher still and fainter.
   Zone rules: every centre is >= 26000 from every course point, every bank or streak is <= 3000 wide sideways, and
   every puff's bottom sits at least 4000 above the highest course point within reach, so nothing ever reaches the
   flight space. Puffs that break any rule are dropped.
   Two InstancedMesh objects (banks, cirrus) in one group, no shadows, no fog, no per-frame work, no addAnimated.
   The shared geometry and both materials are disposed on teardown. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'csgo') base = list[i];
  if (!base) return;
  if (base.__csgoL4) return;
  base.__csgoL4 = true;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('csgo l4', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var CLEAR = 26000, REACH_PAD = 6000, BASE_GAP = 4000;
  var BANK_TINTS = [0xffe0c4, 0xf6c8a8, 0xe8b0a0, 0xd8a8b0];

  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  function build(ctx) {
    if (!ctx.path || ctx.path.length < 8) return null;
    var T = ctx.THREE || window.THREE;
    if (!T) return null;
    var PATH = ctx.path, PL = PATH.length, rnd = prng(6404), k, j;
    var group = new T.Group(), ims = [], mats = [], geos = [];
    var eu = new T.Euler(), qu = new T.Quaternion(), sc = new T.Vector3(), ps = new T.Vector3(), mtx = new T.Matrix4(), col = new T.Color();
    var bankM = [], bankT = [], cirM = [];
    /* current frame basis (unit right r and unit forward f, horizontal) set by slot() */
    var rxF = 1, rzF = 0, fxF = 0, fzF = 1;

    /* nearest course point (horizontal distance) to (x,z) */
    function nearest(x, z) {
      var best = 1e18, bi = 0, q;
      for (q = 0; q < PL; q++) {
        var dx = x - PATH[q].p[0], dz = z - PATH[q].p[2], d = dx * dx + dz * dz;
        if (d < best) { best = d; bi = q; }
      }
      return { d: Math.sqrt(best), i: bi };
    }
    /* highest course point within reach (horizontal); reach is always >= the nearest distance, so one is found */
    function highY(x, z, reach) {
      var lim = reach * reach, top = -1e18, q;
      for (q = 0; q < PL; q++) {
        var dx = x - PATH[q].p[0], dz = z - PATH[q].p[2];
        if (dx * dx + dz * dz <= lim && PATH[q].p[1] > top) top = PATH[q].p[1];
      }
      return top;
    }
    /* unit right and forward vectors of path[idx] in x/z */
    function basis(idx) {
      var Q = PATH[idx], rx = Q.r[0], rz = Q.r[2], rl = Math.sqrt(rx * rx + rz * rz) || 1;
      var fx = Q.f[0], fz = Q.f[2], fl = Math.sqrt(fx * fx + fz * fz) || 1;
      rxF = rx / rl; rzF = rz / rl; fxF = fx / fl; fzF = fz / fl;
    }
    /* centre at lat sideways (side s = +1 right, -1 left) of path[idx], or null when it is too close to the course */
    function place(idx, lat, s) {
      var Q = PATH[idx], cx = Q.p[0] + rxF * s * lat, cz = Q.p[2] + rzF * s * lat;
      var nn = nearest(cx, cz);
      if (nn.d < CLEAR) return null;
      return { x: cx, z: cz, d: nn.d };
    }
    /* try the slot as given, then 3000 further out, then the other side */
    function slot(idx, lat, s) {
      basis(idx);
      return place(idx, lat, s) || place(idx, lat + 3000, s) || place(idx, lat, -s);
    }
    /* per-puff guard: clear of the course and bottom above the course ceiling */
    function clearOK(x, z, y, sy) {
      var nn = nearest(x, z);
      if (nn.d < CLEAR) return false;
      if (y - sy < highY(x, z, nn.d + REACH_PAD) + BASE_GAP) return false;
      return true;
    }
    function pushPuff(out, x, y, z, sx, sy, sz, theta) {
      eu.set(0, theta, 0, 'YXZ'); qu.setFromEuler(eu);
      ps.set(x, y, z); sc.set(sx, sy, sz); mtx.compose(ps, qu, sc);
      out.push(mtx.clone());
    }

    /* shared cloud geometry: the base theme's peach-lit vertex grading */
    var geo = new T.IcosahedronGeometry(1, 1), gp = geo.attributes.position, gcol = new Float32Array(gp.count * 3), v;
    for (v = 0; v < gp.count; v++) {
      var t = clamp(gp.getY(v) * 0.8 + 0.5, 0, 1);
      gcol[v * 3] = 0.82 + 0.18 * t; gcol[v * 3 + 1] = 0.66 + 0.30 * t; gcol[v * 3 + 2] = 0.60 + 0.34 * t;
    }
    geo.setAttribute('color', new T.BufferAttribute(gcol, 3)); geo.computeVertexNormals(); geos.push(geo);

    var bankMat = new T.MeshLambertMaterial({ color: 0xffffff, vertexColors: true, flatShading: true, fog: false });
    var cirMat = new T.MeshBasicMaterial({ color: 0xffe6d6, transparent: true, opacity: 0.55, fog: false, depthWrite: false });
    mats.push(bankMat, cirMat);

    /* ---- pass 1: collect matrices and tints ---- */

    /* tier 1: cloud banks */
    var n = clamp(Math.round(PL / 22), 10, 28);
    for (k = 0; k < n; k++) {
      var idx = Math.min(PL - 1, Math.floor((k + 0.5) / n * PL)), s = (k % 2) ? 1 : -1;
      var lat = CLEAR + rnd() * 6000;
      var c = slot(idx, lat, s);
      if (!c) continue;
      var fx = fxF, fz = fzF, rx = rxF, rz = rzF;
      var y0 = highY(c.x, c.z, c.d + REACH_PAD) + BASE_GAP + rnd() * 4000;
      var cnt = 5 + Math.floor(rnd() * 4), mid = (cnt - 1) / 2;
      for (j = 0; j < cnt; j++) {
        var off = (j - mid) * 1500 + (rnd() * 2 - 1) * 400;
        var lo = (rnd() * 2 - 1) * 500;
        var sx = 1800 + rnd() * 1200, sy = 300 + rnd() * 220, sz = 900 + rnd() * 600;
        var py = y0 + sy + rnd() * 300;
        var px = c.x + fx * off + rx * lo, pz = c.z + fz * off + rz * lo;
        var tint = BANK_TINTS[Math.floor(rnd() * BANK_TINTS.length)];
        if (!clearOK(px, pz, py, sy)) continue;
        pushPuff(bankM, px, py, pz, sx, sy, sz, Math.atan2(-fz, fx));
        bankT.push(tint);
      }
    }

    /* tier 2: cirrus streaks, higher and thinner, offset half a slot from the banks */
    var m = clamp(Math.round(PL / 40), 6, 16);
    for (k = 0; k < m; k++) {
      var cidx = Math.min(PL - 1, Math.floor((k + 1) / m * PL)), cs = (k % 2) ? 1 : -1;
      var clat = 28000 + rnd() * 4000;
      var cc = slot(cidx, clat, cs);
      if (!cc) continue;
      var cfx = fxF, cfz = fzF;
      var alt = highY(cc.x, cc.z, cc.d + REACH_PAD) + 10000 + rnd() * 5000;
      var gcnt = 3 + Math.floor(rnd() * 2), gmid = (gcnt - 1) / 2;
      for (j = 0; j < gcnt; j++) {
        var coff = (j - gmid) * 3200, yaw = (rnd() * 2 - 1) * 0.15;
        var csy = 50 + rnd() * 30, csz = 350 + rnd() * 250;
        var qx = cc.x + cfx * coff, qz = cc.z + cfz * coff;
        if (!clearOK(qx, qz, alt, csy)) continue;
        pushPuff(cirM, qx, alt, qz, 3000, csy, csz, Math.atan2(-cfz, cfx) + yaw);
      }
    }

    /* ---- pass 2: create the two instanced meshes with exact counts ---- */
    function makeMesh(items, mat, isBank) {
      if (!items.length) return null;
      var im = new T.InstancedMesh(geo, mat, items.length), q;
      for (q = 0; q < items.length; q++) {
        im.setMatrixAt(q, items[q]);
        if (isBank) { col.setHex(bankT[q]); im.setColorAt(q, col); }
      }
      im.instanceMatrix.needsUpdate = true;
      if (isBank && im.instanceColor) im.instanceColor.needsUpdate = true;
      im.computeBoundingSphere();
      im.castShadow = false; im.receiveShadow = false;
      im.matrixAutoUpdate = false; im.updateMatrix();
      ims.push(im); group.add(im);
      return im;
    }
    makeMesh(bankM, bankMat, true);
    var cirIm = makeMesh(cirM, cirMat, false);
    if (cirIm) cirIm.renderOrder = -1;

    ctx.add(group);

    return function () {
      try { if (group.parent) group.parent.remove(group); } catch (e) {}
      for (var q = 0; q < ims.length; q++) { try { ims[q].dispose(); } catch (e) {} }
      for (var g = 0; g < geos.length; g++) { try { geos[g].dispose(); } catch (e) {} }
      for (var b = 0; b < mats.length; b++) { try { mats[b].dispose(); } catch (e) {} }
      ims.length = 0; geos.length = 0; mats.length = 0;
      bankM.length = 0; bankT.length = 0; cirM.length = 0;
    };
  }
})();
