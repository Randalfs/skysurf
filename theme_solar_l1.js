/* SOLAR ANNIHILATION - detail layer 1: LAVA FIELD.
   Wraps the base 'solar' theme (theme_solar.js) and scatters vent clusters on the flat obsidian floor, on both
   sides of the course, in the band 2600..6500 units from the nearest course point. Each cluster is a crust rim,
   a lava lake, a hot core, 2-3 spatter cones with glow caps, 5 rock boulders and 1-2 lava rivulets. Every piece sits
   within 700 units of the cluster centre, and every cluster centre is 3300..5800 from the course, so nothing comes
   closer than 2600 units sideways. Tops are at most FLOOR_Y + 450 (= lowest course point - 2050), so nothing rises
   into the flight space. Seven InstancedMesh draw calls in total, no shadows, no per-frame allocations, no textures
   or external assets. Geometry, materials and meshes are disposed on teardown. Seeded PRNG (9101) so every player
   sees the same field. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'solar') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('solar l1', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  function build(ctx) {
    var T = ctx.THREE || window.THREE, path = ctx.path || [], NP = path.length;
    if (!T || NP < 8 || !ctx.add) return null;

    var PX = new Float64Array(NP), PY = new Float64Array(NP), PZ = new Float64Array(NP);
    var minX = 1e30, maxX = -1e30, minY = 1e30, minZ = 1e30, maxZ = -1e30, i;
    for (i = 0; i < NP; i++) {
      var p = path[i].p || [0, 0, 0];
      PX[i] = p[0]; PY[i] = p[1]; PZ[i] = p[2];
      if (PX[i] < minX) minX = PX[i];
      if (PX[i] > maxX) maxX = PX[i];
      if (PZ[i] < minZ) minZ = PZ[i];
      if (PZ[i] > maxZ) maxZ = PZ[i];
      if (PY[i] < minY) minY = PY[i];
    }
    var FLOOR_Y = minY - 2500;
    var rnd = prng(9101);
    var TWO_PI = Math.PI * 2;
    var AXY = new T.Vector3(0, 1, 0);
    var dead = false;
    var group = new T.Group();
    var geos = [], mats = [], meshes = [];

    function nearest(x, z) {
      var best = 1e30, j;
      for (j = 0; j < NP; j++) {
        var dx = PX[j] - x, dz = PZ[j] - z, d = dx * dx + dz * dz;
        if (d < best) best = d;
      }
      return Math.sqrt(best);
    }
    function qY(a) { return new T.Quaternion().setFromAxisAngle(AXY, a); }

    /* shared flat disc: unit circle on the XZ plane, rim vertices jittered 0.75..1.0 (centre vertex 0 untouched) */
    var discG = new T.CircleGeometry(1, 14);
    discG.rotateX(-Math.PI / 2);
    (function () {
      var pos = discG.attributes.position, n = pos.count, arr = pos.array, fac = [], k, f;
      for (k = 0; k < n; k++) fac.push(0.75 + 0.25 * rnd());
      for (k = 1; k < n; k++) {
        f = (k === n - 1) ? fac[1] : fac[k];
        arr[k * 3] *= f;
        arr[k * 3 + 2] *= f;
      }
      pos.needsUpdate = true;
    })();
    geos.push(discG);

    var coneG = new T.CylinderGeometry(0.35, 1, 1, 6, 1, true);
    coneG.translate(0, 0.5, 0);
    geos.push(coneG);
    var icoG = new T.IcosahedronGeometry(1, 0);
    geos.push(icoG);
    var rivG = new T.PlaneGeometry(1, 1);
    rivG.rotateX(-Math.PI / 2);
    geos.push(rivG);

    var rockMat = new T.MeshStandardMaterial({ color: 0x1e0c08, roughness: 0.9, metalness: 0.1, flatShading: true, envMapIntensity: 0.3, side: T.DoubleSide });
    var crustMat = new T.MeshBasicMaterial({ color: 0x0a0403, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    var lavaMat = new T.MeshBasicMaterial({ color: 0xff5a10, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    var hotMat = new T.MeshBasicMaterial({ color: 0xffb040, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    var capMat = new T.MeshBasicMaterial({ color: 0xffaa32, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    mats.push(rockMat, crustMat, lavaMat, hotMat, capMat);

    var rimM = [], lakeM = [], coreM = [], coneM = [], capM = [], boulM = [], rivM = [];
    var M = T.Matrix4, V = T.Vector3;

    function discM(out, x, y, z, rad) {
      var yaw = rnd() * TWO_PI, s1 = 1 - 0.25 * rnd(), s2 = 1 - 0.25 * rnd();
      out.push(new M().compose(new V(x, y, z), qY(yaw), new V(rad * s1, 1, rad * s2)));
    }

    /* grid walk: 1600 cells, enlarged until cells * NP <= 12,000,000 */
    var cs = 1600, x0 = minX - 7000, z0 = minZ - 7000, cols, rows;
    for (;;) {
      cols = Math.ceil((maxX - minX + 14000) / cs);
      rows = Math.ceil((maxZ - minZ + 14000) / cs);
      if (cols * rows * NP <= 12000000) break;
      cs *= 1.1;
    }

    var MAX_C = 120, centers = [];
    var gx, gz;
    for (gx = 0; gx < cols && centers.length < MAX_C; gx++) {
      for (gz = 0; gz < rows && centers.length < MAX_C; gz++) {
        var cx = x0 + (gx + 0.5) * cs + (rnd() * 2 - 1) * 150;
        var cz = z0 + (gz + 0.5) * cs + (rnd() * 2 - 1) * 150;
        var dC = nearest(cx, cz);
        if (dC < 3300 || dC > 5800) continue;
        var clash = false, c;
        for (c = 0; c < centers.length; c++) {
          var ex = centers[c][0] - cx, ez = centers[c][1] - cz;
          if (ex * ex + ez * ez < 1500 * 1500) { clash = true; break; }
        }
        if (clash) continue;
        centers.push([cx, cz]);

        var R = 300 + 220 * rnd();
        var k, a, d, rad, h, px, pz, s, sMax, dist, sx, sy, sz, n;

        /* 1. crust rim, 2. lava lake, 3. hot core */
        discM(rimM, cx, FLOOR_Y + 15, cz, R * 1.18);
        discM(lakeM, cx, FLOOR_Y + 25, cz, R);
        a = rnd() * TWO_PI; d = rnd() * R * 0.2;
        discM(coreM, cx + Math.cos(a) * d, FLOOR_Y + 35, cz + Math.sin(a) * d, R * 0.5);

        /* 4. spatter cones on the lake edge, 5. glow caps */
        n = 2 + Math.floor(rnd() * 2);
        for (k = 0; k < n; k++) {
          a = rnd() * TWO_PI;
          rad = 90 + 60 * rnd();
          h = Math.min(460, 150 + 270 * rnd());
          d = R + 80 + 80 * rnd();
          if (d + rad > 700) d = 700 - rad;
          if (d < R + 40) continue;
          px = cx + Math.cos(a) * d;
          pz = cz + Math.sin(a) * d;
          coneM.push(new M().compose(new V(px, FLOOR_Y - 10, pz), qY(rnd() * TWO_PI), new V(rad, h, rad)));
          capM.push(new M().compose(new V(px, FLOOR_Y - 10 + h - 6, pz), qY(0), new V(0.33 * rad, 1, 0.33 * rad)));
        }

        /* 6. boulders, outside the lake and inside 700 - size of the centre */
        sMax = Math.min(160, (700 - R) / 2);
        for (k = 0; k < 5; k++) {
          s = 50 + (sMax - 50) * rnd();
          dist = (R + s) + rnd() * Math.max(0, (700 - s) - (R + s));
          a = rnd() * TWO_PI;
          sx = s; sz = s * (0.8 + 0.2 * rnd()); sy = s * (0.5 + 0.3 * rnd());
          var q = new T.Quaternion().setFromEuler(new T.Euler(rnd() * TWO_PI, rnd() * TWO_PI, rnd() * TWO_PI));
          boulM.push(new M().compose(new V(cx + Math.cos(a) * dist, FLOOR_Y + 0.3 * s, cz + Math.sin(a) * dist), q, new V(sx, sy, sz)));
        }

        /* 7. lava rivulets, centre within 200 of the cluster centre */
        n = 1 + Math.floor(rnd() * 2);
        for (k = 0; k < n; k++) {
          var wd = 50 + 60 * rnd(), ln = 500 + 350 * rnd();
          a = rnd() * TWO_PI; d = 200 * rnd();
          rivM.push(new M().compose(new V(cx + Math.cos(a) * d, FLOOR_Y + 20, cz + Math.sin(a) * d), qY(rnd() * TWO_PI), new V(wd, 1, ln)));
        }
      }
    }

    function mk(geo, mat, list) {
      if (!list.length) return;
      var m = new T.InstancedMesh(geo, mat, list.length), q;
      for (q = 0; q < list.length; q++) m.setMatrixAt(q, list[q]);
      m.castShadow = false;
      m.receiveShadow = false;
      m.frustumCulled = false;
      m.instanceMatrix.needsUpdate = true;
      group.add(m);
      meshes.push(m);
    }
    mk(discG, crustMat, rimM);
    mk(discG, lavaMat, lakeM);
    mk(discG, hotMat, coreM);
    mk(coneG, rockMat, coneM);
    mk(discG, capMat, capM);
    mk(icoG, rockMat, boulM);
    mk(rivG, lavaMat, rivM);

    if (ctx.addAnimated) ctx.addAnimated(function (t) {
      if (dead) return;
      var k2 = 0.85 + 0.15 * Math.sin(t * 1.3);
      lavaMat.color.setRGB(1.0 * k2, 0.35 * k2, 0.06 * k2);
    });

    ctx.add(group);

    return function () {
      if (dead) return;
      dead = true;
      if (group.parent) group.parent.remove(group);
      var a1, b1;
      for (a1 = 0; a1 < meshes.length; a1++) meshes[a1].dispose();
      for (b1 = 0; b1 < geos.length; b1++) geos[b1].dispose();
      for (b1 = 0; b1 < mats.length; b1++) mats[b1].dispose();
    };
  }
})();
