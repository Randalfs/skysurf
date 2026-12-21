/* SOLAR ANNIHILATION - layer 2: volcano range on the LEFT side of the course only.
   Band 7000..17500 horizontal from the track, on top of the arena floor (FLOOR_Y = lowest path y - 2500).
   Seeded placement (seed 9202), max 28 volcanoes, heights capped 700 under the lowest course point within 16000.
   Draw calls: 3 cone variants, crater glow, lava streams, ash plume, foothills (7 InstancedMeshes). */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'solar') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('solar l2', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var FR = 2300;          /* footprint radius of one volcano */
  var CELL = 4600;        /* placement grid cell */
  var MAX_VOLC = 28;
  var PI2 = Math.PI * 2;

  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  function build(ctx) {
    var T = ctx.THREE || window.THREE, path = ctx.path || [], NP = path.length;
    if (!T || NP < 8 || !ctx.add) return null;
    var dead = false;
    var rnd = prng(9202);
    var PX = new Float64Array(NP), PY = new Float64Array(NP), PZ = new Float64Array(NP);
    var RX = new Float64Array(NP), RZ = new Float64Array(NP);
    var minX = 1e30, maxX = -1e30, minY = 1e30, minZ = 1e30, maxZ = -1e30, i, j, k, s;
    for (i = 0; i < NP; i++) {
      PX[i] = path[i].p[0]; PY[i] = path[i].p[1]; PZ[i] = path[i].p[2];
      RX[i] = path[i].r ? path[i].r[0] : 1; RZ[i] = path[i].r ? path[i].r[2] : 0;
      var rl = Math.hypot(RX[i], RZ[i]) || 1; RX[i] /= rl; RZ[i] /= rl;
      if (PX[i] < minX) minX = PX[i]; if (PX[i] > maxX) maxX = PX[i];
      if (PZ[i] < minZ) minZ = PZ[i]; if (PZ[i] > maxZ) maxZ = PZ[i];
      if (PY[i] < minY) minY = PY[i];
    }
    var FLOOR_Y = minY - 2500;

    /* nearest course point (d, i) and the lowest course point within reach */
    function scan(x, z, reach) {
      var best = 1e30, bi = 0, lowY = Infinity, R2 = reach * reach, k2;
      for (k2 = 0; k2 < NP; k2++) {
        var dx = x - PX[k2], dz = z - PZ[k2], d2 = dx * dx + dz * dz;
        if (d2 < best) { best = d2; bi = k2; }
        if (d2 < R2 && PY[k2] < lowY) lowY = PY[k2];
      }
      return { d: Math.sqrt(best), i: bi, lowY: lowY };
    }

    /* ---------- placement ---------- */
    var vols = [];
    var gx0 = minX - 18000, gx1 = maxX + 18000, gz0 = minZ - 18000, gz1 = maxZ + 18000;
    var gx, gz;
    for (gx = gx0; gx < gx1 && vols.length < MAX_VOLC; gx += CELL) {
      for (gz = gz0; gz < gz1 && vols.length < MAX_VOLC; gz += CELL) {
        var jx = (rnd() * 2 - 1) * 500, jz = (rnd() * 2 - 1) * 500;
        var cx = gx + CELL / 2 + jx, cz = gz + CELL / 2 + jz;
        s = scan(cx, cz, 16000);
        if (s.d < 9300 || s.d > 15200) continue;
        var side = (cx - PX[s.i]) * RX[s.i] + (cz - PZ[s.i]) * RZ[s.i];
        if (side >= 0) continue;
        if (s.i === 0 || s.i === NP - 1) continue;
        var far = true;
        for (k = 0; k < vols.length; k++) {
          if (Math.hypot(cx - vols[k].x, cz - vols[k].z) < 4700) { far = false; break; }
        }
        if (!far) continue;
        var A = (s.lowY - 700) - FLOOR_Y;
        if (A < 900) continue;
        var Hc = Math.min(2600 + rnd() * 2600, A * 0.72);
        vols.push({ x: cx, z: cz, A: A, Hc: Hc });
      }
    }
    for (k = 0; k < vols.length; k++) {
      var v = vols[k];
      v.Rb = 1500 + rnd() * 400;
      v.yaw = rnd() * PI2;
      v.variant = Math.floor(rnd() * 3);
      v.PH = Math.min(0.35 * v.Hc, v.A - v.Hc);
    }

    var group = new T.Group();
    var geos = [], mats = [], insts = [];
    function keepG(g) { geos.push(g); return g; }
    function keepM(m) { mats.push(m); return m; }
    function mk(px, py, pz, rx, ry, rz, sx, sy, sz) {
      var m = new T.Matrix4();
      m.compose(new T.Vector3(px, py, pz), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz)), new T.Vector3(sx, sy, sz));
      return m;
    }
    function inst(geo, mat, list2) {
      if (!list2.length) return null;
      var m = new T.InstancedMesh(geo, mat, list2.length);
      for (var q = 0; q < list2.length; q++) m.setMatrixAt(q, list2[q]);
      m.instanceMatrix.needsUpdate = true;
      m.castShadow = false; m.receiveShadow = false; m.frustumCulled = false;
      group.add(m); insts.push(m);
      return m;
    }

    /* ---------- materials ---------- */
    var coneMat = keepM(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.25, flatShading: true, envMapIntensity: 0.6, emissive: 0x3a0d02, emissiveIntensity: 0.3, side: T.DoubleSide }));
    var footMat = keepM(new T.MeshStandardMaterial({ color: 0x1e0c08, roughness: 0.9, metalness: 0.1, flatShading: true, envMapIntensity: 0.3 }));
    var glowMat = keepM(new T.MeshBasicMaterial({ color: 0xffaa32 }));
    var streamMat = keepM(new T.MeshBasicMaterial({ color: 0xff5a10, side: T.DoubleSide }));
    var smokeMat = keepM(new T.MeshLambertMaterial({ color: 0x1c0b09, emissive: 0x401006, flatShading: true }));

    /* ---------- cone geometry: 3 jittered variants with a height-based colour ramp ---------- */
    var c1 = new T.Color(0x2a1812), c2 = new T.Color(0x0b0605), tmp = new T.Color();
    var coneGeo = [];
    for (var vv = 0; vv < 3; vv++) {
      var cg = keepG(new T.CylinderGeometry(0.22, 1, 1, 10, 4, true));
      cg.translate(0, 0.5, 0);
      var pa = cg.attributes.position, nV = pa.count, fac = {}, colA = new Float32Array(nV * 3);
      for (j = 0; j < nV; j++) {
        var x = pa.getX(j), y = pa.getY(j), z = pa.getZ(j);
        var key = Math.round(Math.atan2(z, x) * 1000) + ':' + Math.round(y * 1000);
        if (fac[key] === undefined) fac[key] = 0.94 + rnd() * 0.12;
        pa.setXYZ(j, x * fac[key], y, z * fac[key]);
        tmp.copy(c1).lerp(c2, Math.max(0, Math.min(1, y)));
        colA[j * 3] = tmp.r; colA[j * 3 + 1] = tmp.g; colA[j * 3 + 2] = tmp.b;
      }
      pa.needsUpdate = true;
      cg.setAttribute('color', new T.BufferAttribute(colA, 3));
      cg.computeVertexNormals();
      coneGeo.push(cg);
    }

    /* ---------- crater glow: one shared flat disc ---------- */
    var glowGeo = keepG(new T.CircleGeometry(1, 10));
    glowGeo.rotateX(-Math.PI / 2);

    /* ---------- lava streams: 4 strips down the unit cone flank, same matrix as the cone ---------- */
    var sp = [], sAng = [];
    for (k = 0; k < 4; k++) sAng.push(rnd() * PI2);
    sAng.forEach(function (a) {
      var ux = Math.cos(a), uz = Math.sin(a), tx = -uz, tz = ux, rows = [], r;
      for (r = 0; r <= 4; r++) {
        var f = r / 4, yy = 0.99 + (0.26 - 0.99) * f, rad = (0.23 + (0.80 - 0.23) * f) * 1.08, hw = 0.02 + (0.045 - 0.02) * f;
        rows.push([[ux * rad + tx * hw, yy, uz * rad + tz * hw], [ux * rad - tx * hw, yy, uz * rad - tz * hw]]);
      }
      for (r = 0; r < 4; r++) {
        var a0 = rows[r][0], b0 = rows[r][1], a1 = rows[r + 1][0], b1 = rows[r + 1][1];
        sp.push(a0[0], a0[1], a0[2], b0[0], b0[1], b0[2], a1[0], a1[1], a1[2]);
        sp.push(b0[0], b0[1], b0[2], b1[0], b1[1], b1[2], a1[0], a1[1], a1[2]);
      }
    });
    var streamGeo = keepG(new T.BufferGeometry());
    streamGeo.setAttribute('position', new T.Float32BufferAttribute(sp, 3));
    streamGeo.computeVertexNormals();

    /* ---------- ash plume and foothills: one shared icosahedron each ---------- */
    var plumeGeo = keepG(new T.IcosahedronGeometry(1, 0));
    var footGeo = keepG(new T.IcosahedronGeometry(1, 0));

    /* ---------- per-volcano instance matrices ---------- */
    var coneM = [[], [], []], streamM = [], glowM = [], plumeM = [], footM = [];
    for (k = 0; k < vols.length; k++) {
      v = vols[k];
      var cm = mk(v.x, FLOOR_Y - 60, v.z, 0, v.yaw, 0, v.Rb, v.Hc, v.Rb);
      coneM[v.variant].push(cm);
      streamM.push(cm);
      glowM.push(mk(v.x, FLOOR_Y - 60 + v.Hc * 0.97, v.z, 0, 0, 0, 0.2 * v.Rb, 1, 0.2 * v.Rb));

      if (v.PH >= 250) {
        for (j = 0; j < 4; j++) {
          var r2 = (0.12 + 0.05 * j) * v.Rb;
          var ry2 = 0.6 * r2;
          var py = Math.min(FLOOR_Y - 60 + v.Hc + v.PH * (j + 0.5) / 4, FLOOR_Y + v.A - ry2);
          var da = rnd() * PI2, dd = 0.04 * v.Rb * j;
          plumeM.push(mk(v.x + Math.cos(da) * dd, py, v.z + Math.sin(da) * dd,
            rnd() * PI2, rnd() * PI2, rnd() * PI2, r2, ry2, r2));
        }
      }

      for (j = 0; j < 5; j++) {
        var size = 250 + rnd() * 270;
        var hgt = size * (0.5 + rnd() * 0.3);
        var dist = v.Rb * 0.9 + rnd() * Math.max(0, FR - size - v.Rb * 0.9);
        var ang = rnd() * PI2;
        footM.push(mk(v.x + Math.cos(ang) * dist, FLOOR_Y + 0.15 * size, v.z + Math.sin(ang) * dist,
          rnd() * PI2, rnd() * PI2, rnd() * PI2, size, hgt, size));
      }
    }

    /* ---------- InstancedMeshes: 7 draw calls ---------- */
    for (vv = 0; vv < 3; vv++) inst(coneGeo[vv], coneMat, coneM[vv]);
    inst(glowGeo, glowMat, glowM);
    inst(streamGeo, streamMat, streamM);
    inst(plumeGeo, smokeMat, plumeM);
    inst(footGeo, footMat, footM);

    if (ctx.addAnimated) {
      ctx.addAnimated(function (t) {
        if (dead) return;
        var kk = 0.8 + 0.2 * Math.sin(t * 0.9);
        glowMat.color.setRGB(1.0 * kk, 0.67 * kk, 0.2 * kk);
      });
    }

    ctx.add(group);

    return function () {
      dead = true;
      try { if (group.parent) group.parent.remove(group); } catch (e) {}
      insts.forEach(function (m) { try { m.dispose(); } catch (e) {} });
      geos.forEach(function (g) { try { g.dispose(); } catch (e) {} });
      mats.forEach(function (m) { try { m.dispose(); } catch (e) {} });
      insts.length = 0; geos.length = 0; mats.length = 0;
    };
  }
})();
