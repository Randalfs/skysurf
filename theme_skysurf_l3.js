/* SKYSURF - far layer 3: FAR MESAS AND CLOUD SHELF. Wraps the base 'skysurf' theme (theme_skysurf.js, the last entry
   with that id) and adds, in the far band 10500-19000 units sideways from every course point, big floating flat-topped
   mesas on both sides of the course plus a shelf of large cloud hummocks that follows the course downhill.
   Mesa tops are capped by the local course height (scan), hummocks sit 3200+ units under the local course, and every
   footprint clears every course point by 10500 units, so nothing enters the flight space. Fully static: no animation,
   no shadows, no textures, no ctx.addAnimated. Everything is baked into one THREE.Group with six InstancedMesh draw
   calls (cap, hanging rock, teeth, waterfall, beacon, cloud). Seeded PRNG (seed 4303), never Math.random or ctx.rnd,
   so multiplayer clients build identical scenery. Teardown removes the group and disposes everything it created. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'skysurf') base = list[i];   /* NO break: there are two 'skysurf' entries, the last is the real one */
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('skysurf l3', e); }
    return function () { try { if (typeof d1 === 'function') d1(); } catch (e) {} try { if (typeof d2 === 'function') d2(); } catch (e) {} };
  };

  var TAU = Math.PI * 2;
  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }

  function build(ctx) {
    var T = ctx.THREE || window.THREE, PATH = ctx.path, PL, rnd = prng(4303);
    if (!T || !PATH || PATH.length < 8 || !ctx.add) return null;
    PL = PATH.length;

    /* placement helper: nearest course point to (x,z), lowest course y within reach, plus nearest point's y */
    function scan(x, z, reach) { var best = 1e30, bi = 0, minY = 1e30, lim = reach * reach, q, dx, dz, d;
      for (q = 0; q < PL; q++) { dx = x - PATH[q].p[0]; dz = z - PATH[q].p[2]; d = dx * dx + dz * dz; if (d < best) { best = d; bi = q; } if (d < lim && PATH[q].p[1] < minY) minY = PATH[q].p[1]; }
      var n = PATH[bi]; return { d: Math.sqrt(best), i: bi, y: n.p[1], minY: minY }; }

    var LEN = 0, a0, a1, a2, i;
    for (i = 1; i < PL; i++) {
      a0 = PATH[i].p[0] - PATH[i - 1].p[0];
      a1 = PATH[i].p[1] - PATH[i - 1].p[1];
      a2 = PATH[i].p[2] - PATH[i - 1].p[2];
      LEN += Math.sqrt(a0 * a0 + a1 * a1 + a2 * a2);
    }
    var M = clamp(Math.round(LEN / 3200), 16, 44);
    var C = clamp(Math.round(LEN / 900), 60, 160);

    /* scratch objects, reused for every matrix */
    var _q = new T.Quaternion(), _ax = new T.Vector3(0, 1, 0), _v = new T.Vector3(), _sc = new T.Vector3();
    var _mm = new T.Matrix4(), _L = new T.Matrix4(), _m = new T.Matrix4();
    function trs(m, px, py, pz, yaw, sx, sy, sz) {
      _q.setFromAxisAngle(_ax, yaw);
      return m.compose(_v.set(px, py, pz), _q, _sc.set(sx, sy, sz));
    }
    /* element in mesa space: local transform composed with the current mesa transform (_mm) */
    function put(b, lx, ly, lz, sx, sy, sz, col) {
      trs(_L, lx, ly, lz, 0, sx, sy, sz);
      _m.multiplyMatrices(_mm, _L);
      b.m.push(new T.Matrix4().copy(_m));
      b.c.push(col || null);
    }
    function bucket() { return { m: [], c: [] }; }
    var capB = bucket(), hangB = bucket(), toothB = bucket(), waterB = bucket(), beaconB = bucket(), cloudB = bucket();

    var white = new T.Color(0xffffff);
    var mesas = [], k, k2, ti, j, dx, dz, ang, dd, tx, tz, at, placed, idx, side, lat, lat0, x, z, s, ok, chosen, PP, RV;
    var offs = [0, 800, 1600, -800];
    var R, F, TOP_H, y0, yaw, t, plateauCol, tier, tierCol, ta, td, nT, tt, hw, th, toothCol, ht, hangCol;

    /* ------------------------------------------------ far mesas */
    for (k = 0; k < M; k++) {
      side = (k % 2) ? 1 : -1;
      R = 1300 + rnd() * 1100;
      F = 1.1 * R;
      idx = Math.floor((k + 0.5) / M * (PL - 1));
      lat0 = 12500 + rnd() * 4000;
      PP = PATH[idx].p; RV = PATH[idx].r;
      chosen = null;
      for (ti = 0; ti < 4 && !chosen; ti++) {
        lat = lat0 + offs[ti];
        x = PP[0] + RV[0] * side * lat;
        z = PP[2] + RV[2] * side * lat;
        s = scan(x, z, lat + 2500);
        if (s.d - F < 10500 || s.d + F > 19000) continue;
        ok = true;
        for (k2 = 0; k2 < mesas.length; k2++) {
          dx = x - mesas[k2].x; dz = z - mesas[k2].z;
          if (Math.sqrt(dx * dx + dz * dz) < F + mesas[k2].F + 400) { ok = false; break; }
        }
        if (ok) chosen = { x: x, z: z, s: s };
      }
      if (!chosen) continue;
      s = chosen.s; x = chosen.x; z = chosen.z;
      mesas.push({ x: x, z: z, F: F });

      TOP_H = 0.3 * R + 520;
      var lowY = Math.min(s.minY, s.y);
      if (s.d - F < 14000) y0 = (lowY - 700) - TOP_H - rnd() * 600;
      else y0 = s.y + 900 - TOP_H - rnd() * 1500;
      yaw = rnd() * TAU;
      _mm = trs(_mm, x, y0, z, yaw, 1, 1, 1);

      /* plateau cap */
      t = 0.35 + rnd() * 0.3;
      plateauCol = new T.Color(0x5fae58).lerp(new T.Color(0xb48ca8), t);
      put(capB, 0, -R * 0.11, 0, R, R * 0.22, R, plateauCol);

      /* hanging rock (cone geometry is pre-flipped, base at y=0) */
      ht = rnd();
      hangCol = new T.Color().setRGB(0.36 + (0.72 - 0.36) * ht, 0.29 + (0.55 - 0.29) * ht, 0.5 + (0.66 - 0.5) * ht);
      th = 1.3 + rnd() * 0.9;
      put(hangB, 0, -R * 0.22, 0, R * 0.86, R * th, R * 0.86, hangCol);

      /* upper tier on every third mesa */
      tier = null;
      if (k % 3 === 0) {
        ta = rnd() * TAU; td = rnd() * 0.3 * R;
        tier = { x: Math.cos(ta) * td, z: Math.sin(ta) * td };
        tierCol = plateauCol.clone().lerp(white, 0.15);
        put(capB, tier.x, R * 0.15, tier.z, R * 0.5, R * 0.3, R * 0.5, tierCol);
      }

      /* 4-8 teeth on the main plateau, kept outside the upper tier */
      nT = 4 + Math.floor(rnd() * 5);
      for (tt = 0; tt < nT; tt++) {
        placed = false;
        for (at = 0; at < 4 && !placed; at++) {
          ang = rnd() * TAU; dd = rnd() * 0.75 * R;
          tx = Math.cos(ang) * dd; tz = Math.sin(ang) * dd;
          if (tier) { dx = tx - tier.x; dz = tz - tier.z; if (Math.sqrt(dx * dx + dz * dz) < 0.5 * R) continue; }
          placed = true;
        }
        if (!placed) continue;
        hw = 90 + rnd() * 90;
        th = 250 + rnd() * 250;
        toothCol = new T.Color(0x3f9c5a).lerp(new T.Color(0x4a3d78), rnd() * 0.6);
        put(toothB, tx, 0, tz, hw, th, hw, toothCol);
      }

      /* waterfall on every second mesa, hanging from the rim */
      if (k % 2 === 1) put(waterB, R * 0.99, -R * 0.75, 0, R * 0.1, R * 1.5, 14, null);

      /* beacon orb on every fourth mesa */
      if (k % 4 === 2) put(beaconB, R * 0.5, Math.min(TOP_H - 80, 420), 0, 70, 70, 70, null);
    }

    /* ------------------------------------------------ cloud shelf (hummocks follow the course downhill) */
    var hcols = [0xfff2e2, 0xffd9d0, 0xe6d2ff];
    var sx, sy, sz, Fh, hc, yc, col;
    for (j = 0; j < C; j++) {
      side = (j % 2) ? 1 : -1;
      idx = Math.floor((j + rnd()) / C * (PL - 1));
      sx = 1400 + rnd() * 1200;
      sy = 260 + rnd() * 160;
      sz = 1000 + rnd() * 900;
      Fh = Math.max(sx, sz);
      lat = 12500 + rnd() * 4500;
      PP = PATH[idx].p; RV = PATH[idx].r;
      x = PP[0] + RV[0] * side * lat;
      z = PP[2] + RV[2] * side * lat;
      s = scan(x, z, 1);
      yaw = rnd() * TAU;
      hc = hcols[Math.floor(rnd() * 3)];
      if (s.d - Fh < 10500 || s.d + Fh > 19000) continue;
      yc = s.y - 3200 - rnd() * 1500;
      col = new T.Color(hc).multiplyScalar(0.92);
      trs(_m, x, yc, z, yaw, sx, sy, sz);
      cloudB.m.push(new T.Matrix4().copy(_m));
      cloudB.c.push(col);
    }

    /* ------------------------------------------------ geometry and materials (all created here, all disposed) */
    var geoms = [], mats = [], meshes = [], group = new T.Group();

    var capG = new T.CylinderGeometry(1, 0.86, 1, 10);
    var hangG = new T.ConeGeometry(1, 1, 10, 1);
    hangG.applyMatrix4(new T.Matrix4().makeTranslation(0, -0.5, 0).multiply(new T.Matrix4().makeRotationX(Math.PI)));
    var toothG = new T.ConeGeometry(1, 1, 5, 1);
    toothG.translate(0, 0.5, 0);
    var waterG = new T.BoxGeometry(1, 1, 1);
    var beaconG = new T.IcosahedronGeometry(1, 0);
    var cloudG = new T.IcosahedronGeometry(1, 1);
    geoms.push(capG, hangG, toothG, waterG, beaconG, cloudG);

    var capMat = new T.MeshLambertMaterial({ flatShading: true });
    var coneMat = new T.MeshLambertMaterial({ flatShading: true });
    var cloudMat = new T.MeshLambertMaterial();
    var waterMat = new T.MeshBasicMaterial();
    waterMat.color.setRGB(0.9, 1.2, 1.5);
    var beaconMat = new T.MeshBasicMaterial();
    beaconMat.color.setRGB(2.6, 1.5, 0.7);
    mats.push(capMat, coneMat, cloudMat, waterMat, beaconMat);

    function emit(b, geom, mat, colored) {
      if (!b.m.length) return;
      var im = new T.InstancedMesh(geom, mat, b.m.length), q;
      for (q = 0; q < b.m.length; q++) {
        im.setMatrixAt(q, b.m[q]);
        if (colored && b.c[q]) im.setColorAt(q, b.c[q]);
      }
      im.instanceMatrix.needsUpdate = true;
      if (colored && im.instanceColor) im.instanceColor.needsUpdate = true;
      im.castShadow = false;
      im.receiveShadow = false;
      im.frustumCulled = false;
      im.matrixAutoUpdate = false;
      im.updateMatrix();
      group.add(im);
      meshes.push(im);
    }
    emit(capB, capG, capMat, true);
    emit(hangB, hangG, coneMat, true);
    emit(toothB, toothG, coneMat, true);
    emit(waterB, waterG, waterMat, false);
    emit(beaconB, beaconG, beaconMat, false);
    emit(cloudB, cloudG, cloudMat, true);

    ctx.add(group);

    return function () {
      try { if (group.parent) group.parent.remove(group); } catch (e) {}
      var a;
      for (a = 0; a < meshes.length; a++) { try { meshes[a].dispose(); } catch (e) {} }
      for (a = 0; a < geoms.length; a++) { try { geoms[a].dispose(); } catch (e) {} }
      for (a = 0; a < mats.length; a++) { try { mats[a].dispose(); } catch (e) {} }
    };
  }
})();
