/* ABYSSAL OVERGROWTH - detail layer 4: high water column.
   Wraps the base 'overgrowth' theme (theme_overgrowth.js) and adds giant sea-creature silhouettes far above and
   far to the side of the course: leviathans (whales), ray squadrons, colossal jellyfish, fish schools and surface
   light pools. Everything lives above the arena wall tops, 7300+ units sideways from every course point, with
   vertical bands measured from the highest course point nearby. Five draw calls in total. Fog is off on every
   material and colours are pre-blended toward the haze. Placement is deterministic (seed 9404), no textures are
   downloaded, and no per-frame allocations happen. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'overgrowth') base = list[i];
  if (!base || base.__ogL4 || typeof base.apply !== 'function') return;
  base.__ogL4 = 1;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('overgrowth l4', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var PI = Math.PI;

  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  /* max horizontal radius, vertical min and max of a geometry (in its own space) */
  function geoStats(g) {
    var a = g.attributes.position.array, R = 0, minY = 1e9, maxY = -1e9, j, r;
    for (j = 0; j < a.length; j += 3) {
      r = Math.sqrt(a[j] * a[j] + a[j + 2] * a[j + 2]);
      if (r > R) R = r;
      if (a[j + 1] < minY) minY = a[j + 1];
      if (a[j + 1] > maxY) maxY = a[j + 1];
    }
    return { R: R, minY: minY, maxY: maxY };
  }
  /* merge {g, m} parts into one non-indexed geometry with recomputed normals; the parts are disposed */
  function mergeGeos(T, parts) {
    var P = [], k, j, p, g, a;
    for (k = 0; k < parts.length; k++) {
      p = parts[k];
      g = p.g.index ? p.g.toNonIndexed() : p.g;
      g.applyMatrix4(p.m);
      a = g.attributes.position.array;
      for (j = 0; j < a.length; j++) P.push(a[j]);
      if (g !== p.g) g.dispose();
      p.g.dispose();
    }
    var o = new T.BufferGeometry();
    o.setAttribute('position', new T.Float32BufferAttribute(P, 3));
    o.computeVertexNormals();
    return o;
  }
  function M4(T, x, y, z, sx, sy, sz, rx, ry, rz) {
    var m = new T.Matrix4();
    m.compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx || 0, ry || 0, rz || 0)), new T.Vector3(sx, sy, sz));
    return m;
  }
  function makeCanvas(w, h) {
    try { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; } catch (e) { return null; }
  }

  /* the 6 ray members in squadron space: x lateral, y height, z along the heading */
  var SQ_OFF = [[0, 0, 0], [500, -40, -450], [-500, -40, -450], [1000, -80, -900], [-1000, -80, -900], [0, -60, -1300]];
  /* jellyfish colours (cycled), halved for additive blending */
  var JCOLS = [[0.3, 1.6, 1.4], [1.5, 0.4, 1.3], [0.6, 1.0, 1.8]];

  function build(ctx) {
    var T = ctx.THREE || window.THREE;
    if (!T || !ctx.path || ctx.path.length < 8 || typeof ctx.add !== 'function') return null;

    var path = ctx.path, NP = path.length, q;
    var PX = new Float64Array(NP), PY = new Float64Array(NP), PZ = new Float64Array(NP);
    var RX = new Float64Array(NP), RZ = new Float64Array(NP), FX = new Float64Array(NP), FZ = new Float64Array(NP);
    for (q = 0; q < NP; q++) {
      var fr = path[q], rr = fr.r || [1, 0, 0], ff = fr.f || [0, 0, 1];
      var rl = Math.sqrt(rr[0] * rr[0] + rr[2] * rr[2]) || 1, fl = Math.sqrt(ff[0] * ff[0] + ff[2] * ff[2]) || 1;
      PX[q] = fr.p[0]; PY[q] = fr.p[1]; PZ[q] = fr.p[2];
      RX[q] = rr[0] / rl; RZ[q] = rr[2] / rl; FX[q] = ff[0] / fl; FZ[q] = ff[2] / fl;
    }

    var rng = prng(9404);
    var F = (ctx.fog && ctx.fog.color) ? ctx.fog.color.clone() : new T.Color(0.05, 0.3, 0.3);
    var dead = false, grp = new T.Group();
    var geos = [], mats = [], texs = [], meshes = [], placed = [];
    var levIM = null, rIM = null, jIM = null, fishPts = null, poolIM = null;
    var nLev = 0, nSq = 0, nRay = 0, nJel = 0, nPool = 0;
    var levBX, levBY, levBZ, levYaw, levS, levPh;
    var rBX, rBY, rBZ, rYaw, rSq, sqPh, sqBob;
    var jBX, jBY, jBZ, jYaw, jPh;
    var ps = new T.Vector3(), qu = new T.Quaternion(), eu = new T.Euler(), sc = new T.Vector3(), mtx = new T.Matrix4();

    function teardown() {
      dead = true;
      var m, o;
      for (m = 0; m < meshes.length; m++) {
        try { if (meshes[m].parent) meshes[m].parent.remove(meshes[m]); } catch (e) {}
        try { meshes[m].dispose(); } catch (e) {}
      }
      try { if (grp.parent) grp.parent.remove(grp); } catch (e) {}
      for (o = 0; o < geos.length; o++) { try { geos[o].dispose(); } catch (e) {} }
      for (o = 0; o < mats.length; o++) { try { mats[o].dispose(); } catch (e) {} }
      for (o = 0; o < texs.length; o++) { try { texs[o].dispose(); } catch (e) {} }
      meshes.length = 0; geos.length = 0; mats.length = 0; texs.length = 0;
    }

    function finish(m) {
      m.castShadow = false; m.receiveShadow = false; m.frustumCulled = false;
      m.matrixAutoUpdate = false; m.updateMatrix();
      grp.add(m); meshes.push(m);
    }
    function canvasTex(c) {
      if (!c) return null;
      var t = new T.Texture(c); t.needsUpdate = true; texs.push(t); return t;
    }

    /* nearest course point to (x,z), plus the highest course point within 14000 (the band reference) */
    function scan(x, z) {
      var best = 1e18, bi = 0, hi = -1e18, j, dx, dz, d2;
      for (j = 0; j < NP; j++) {
        dx = x - PX[j]; dz = z - PZ[j]; d2 = dx * dx + dz * dz;
        if (d2 < best) { best = d2; bi = j; }
      }
      for (j = 0; j < NP; j++) {
        dx = x - PX[j]; dz = z - PZ[j];
        if (dx * dx + dz * dz < 196e6 && PY[j] > hi) hi = PY[j];
      }
      if (hi < -1e17) hi = PY[bi];
      return { d: Math.sqrt(best), i: bi, hi: hi, hx: FX[bi], hz: FZ[bi] };
    }
    function clearOf(x, z, R) {
      for (var j = 0; j < placed.length; j++) {
        var p = placed[j], dx = x - p.x, dz = z - p.z;
        if (Math.sqrt(dx * dx + dz * dz) < R + p.R + 500) return false;
      }
      return true;
    }
    /* place n objects of footprint R: lateral 7300+ from every course point, band from the local highest point */
    function placeType(n, R, ti, yBase, yRand, lowOff, highOff) {
      var out = [], k, tr, idx, idx0, side, L, cx, cz, cy, sn, ok;
      var shift = Math.max(1, Math.floor(NP / (n * 6)));
      for (k = 0; k < n; k++) {
        side = ((k + ti) % 2) ? 1 : -1;
        idx0 = Math.floor((k + rng()) / n * NP) % NP;
        ok = false;
        for (tr = 0; tr < 7 && !ok; tr++) {
          idx = (idx0 + tr * shift) % NP;
          L = 7300 + R + 200 + rng() * (4500 - 2 * R);
          if (L + R > 12000) L = 12000 - R;
          cx = PX[idx] + RX[idx] * side * L; cz = PZ[idx] + RZ[idx] * side * L;
          sn = scan(cx, cz);
          if (sn.d - R < 7300 || sn.d + R > 12200) continue;
          if (!clearOf(cx, cz, R)) continue;
          cy = sn.hi + yBase + rng() * yRand;
          if (cy + lowOff < sn.hi + 4300 || cy + highOff > sn.hi + 9000) continue;
          ok = true;
          out.push({ x: cx, y: cy, z: cz, R: R, yaw: Math.atan2(sn.hx, sn.hz) });
          placed.push({ x: cx, z: cz, R: R });
        }
      }
      return out;
    }

    try {
      /* ---- geometry: leviathan (nose toward +z) */
      var levGeo = mergeGeos(T, [
        { g: new T.SphereGeometry(1, 12, 8), m: M4(T, 0, 0, 0, 300, 260, 1300) },
        { g: new T.ConeGeometry(1, 1, 8), m: M4(T, 0, 0, -1500, 150, 700, 150, -PI / 2, 0, 0) },
        { g: new T.SphereGeometry(1, 8, 6), m: M4(T, -200, 0, -1850, 260, 30, 140) },
        { g: new T.SphereGeometry(1, 8, 6), m: M4(T, 200, 0, -1850, 260, 30, 140) },
        { g: new T.SphereGeometry(1, 8, 6), m: M4(T, -330, -120, 350, 90, 20, 330, 0, 0, 0.5) },
        { g: new T.SphereGeometry(1, 8, 6), m: M4(T, 330, -120, 350, 90, 20, 330, 0, 0, -0.5) }
      ]);
      geos.push(levGeo);
      var lvS = geoStats(levGeo);

      /* ---- geometry: ray (flat diamond, nose +z) */
      var NOSE = [0, 0, 300], LT = [-520, 40, -60], RT = [520, 40, -60], TB = [0, 0, -260], HUMP = [0, 60, 20];
      var rayTris = [[NOSE, LT, HUMP], [NOSE, HUMP, RT], [LT, TB, HUMP], [HUMP, TB, RT], [[-15, 0, -260], [15, 0, -260], [0, 0, -700]]];
      var rayPos = [], ti2, vi;
      for (ti2 = 0; ti2 < rayTris.length; ti2++) for (vi = 0; vi < 3; vi++) rayPos.push(rayTris[ti2][vi][0], rayTris[ti2][vi][1], rayTris[ti2][vi][2]);
      var rayGeo = new T.BufferGeometry();
      rayGeo.setAttribute('position', new T.Float32BufferAttribute(rayPos, 3));
      rayGeo.computeVertexNormals();
      geos.push(rayGeo);
      var rayS = geoStats(rayGeo), rayR = 0, mo;
      for (mo = 0; mo < SQ_OFF.length; mo++) {
        var og = Math.sqrt(SQ_OFF[mo][0] * SQ_OFF[mo][0] + SQ_OFF[mo][2] * SQ_OFF[mo][2]);
        if (og > rayR) rayR = og;
      }
      rayR = Math.max(1500, rayR + rayS.R);

      /* ---- geometry: colossal jellyfish (bell from the base theme's 'jg' profile, 10 tentacles) */
      var jgPts = [], jq, ja;
      for (jq = 0; jq <= 8; jq++) { ja = jq / 8 * PI / 2; jgPts.push(new T.Vector2(Math.sin(ja) * (1 + 0.1 * Math.sin(ja * 6)), Math.cos(ja) * 0.7)); }
      jgPts.push(new T.Vector2(0.9, -0.02));
      var jParts = [{ g: new T.LatheGeometry(jgPts, 20), m: M4(T, 0, 0, 0, 650, 650, 650) }];
      var tr = prng(4404), tk, ta, tRad;
      for (tk = 0; tk < 10; tk++) {
        ta = tk / 10 * PI * 2; tRad = 150 + tr() * 370;
        jParts.push({ g: new T.CylinderGeometry(25, 8, 1500, 5, 1, true), m: M4(T, Math.cos(ta) * tRad, -750, Math.sin(ta) * tRad, 1, 1, 1) });
      }
      var jellyGeo = mergeGeos(T, jParts);
      geos.push(jellyGeo);
      var jS = geoStats(jellyGeo);

      /* ---- placement: each type gets its own start side, and everything shares one clearance list */
      var levPl = placeType(6, Math.max(1950, lvS.R), 0, 5000, 2500, lvS.minY - 150, lvS.maxY + 150);
      var rayPl = placeType(4, rayR, 1, 4800, 1700, rayS.minY - 160, rayS.maxY + 80);
      var jelPl = placeType(8, Math.max(800, jS.R), 2, 5950, 900, jS.minY - 120, jS.maxY + 120);
      var fishPl = placeType(10, 950, 3, 4850, 2200, -250, 250);
      var poolPl = placeType(8, 1800, 4, 8850, 100, 0, 0);

      /* ---- leviathans: one InstancedMesh */
      nLev = levPl.length;
      if (nLev) {
        var levMat = new T.MeshLambertMaterial({ color: F.clone().lerp(new T.Color(0x24484a), 0.5), emissive: F.clone().multiplyScalar(0.35), fog: false });
        mats.push(levMat);
        levBX = new Float64Array(nLev); levBY = new Float64Array(nLev); levBZ = new Float64Array(nLev);
        levYaw = new Float64Array(nLev); levS = new Float64Array(nLev); levPh = new Float64Array(nLev);
        for (i = 0; i < nLev; i++) {
          levBX[i] = levPl[i].x; levBY[i] = levPl[i].y; levBZ[i] = levPl[i].z; levYaw[i] = levPl[i].yaw;
          levS[i] = 0.8 + rng() * 0.2; levPh[i] = rng() * 2 * PI;
        }
        levIM = new T.InstancedMesh(levGeo, levMat, nLev);
        finish(levIM);
      }

      /* ---- ray squadrons: 4 x 6 in one InstancedMesh */
      nSq = rayPl.length; nRay = nSq * 6;
      if (nRay) {
        var rayMat = new T.MeshLambertMaterial({ color: F.clone().lerp(new T.Color(0x1d8a56), 0.25).multiplyScalar(0.9), emissive: F.clone().multiplyScalar(0.3), side: T.DoubleSide, fog: false });
        mats.push(rayMat);
        rBX = new Float64Array(nRay); rBY = new Float64Array(nRay); rBZ = new Float64Array(nRay);
        rYaw = new Float64Array(nRay); rSq = new Int32Array(nRay);
        sqPh = new Float64Array(nSq); sqBob = new Float64Array(nSq);
        var sq, h, cs, sn2, lx, ly, lz, idxR;
        for (sq = 0; sq < nSq; sq++) {
          h = rayPl[sq].yaw; cs = Math.cos(h); sn2 = Math.sin(h); sqPh[sq] = rng() * 2 * PI;
          for (mo = 0; mo < 6; mo++) {
            lx = SQ_OFF[mo][0]; ly = SQ_OFF[mo][1]; lz = SQ_OFF[mo][2];
            idxR = sq * 6 + mo;
            rBX[idxR] = rayPl[sq].x + lx * cs + lz * sn2;
            rBY[idxR] = rayPl[sq].y + ly;
            rBZ[idxR] = rayPl[sq].z - lx * sn2 + lz * cs;
            rYaw[idxR] = h; rSq[idxR] = sq;
          }
        }
        rIM = new T.InstancedMesh(rayGeo, rayMat, nRay);
        finish(rIM);
      }

      /* ---- colossal jellyfish: 8 bells, additive, per-instance colour */
      nJel = jelPl.length;
      if (nJel) {
        var jellyMat = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false });
        mats.push(jellyMat);
        jBX = new Float64Array(nJel); jBY = new Float64Array(nJel); jBZ = new Float64Array(nJel);
        jYaw = new Float64Array(nJel); jPh = new Float64Array(nJel);
        jIM = new T.InstancedMesh(jellyGeo, jellyMat, nJel);
        for (i = 0; i < nJel; i++) {
          jBX[i] = jelPl[i].x; jBY[i] = jelPl[i].y; jBZ[i] = jelPl[i].z;
          jYaw[i] = rng() * 2 * PI; jPh[i] = rng() * 2 * PI;
          var jc = JCOLS[i % 3];
          jIM.setColorAt(i, new T.Color(jc[0] * 0.5, jc[1] * 0.5, jc[2] * 0.5));
        }
        if (jIM.instanceColor) jIM.instanceColor.needsUpdate = true;
        finish(jIM);
      }

      /* ---- fish schools: one Points object, 10 x 110 points in ellipsoids (500 across, 250 up, 900 along) */
      var nFish = fishPl.length;
      if (nFish) {
        var PER = 110, fpos = new Float32Array(nFish * PER * 3), fp = 0, sIdx, pIdx;
        for (sIdx = 0; sIdx < nFish; sIdx++) {
          var fs = fishPl[sIdx], fch = Math.cos(fs.yaw), fsh = Math.sin(fs.yaw);
          for (pIdx = 0; pIdx < PER; pIdx++) {
            var fr2 = Math.pow(rng(), 1.5), cosP = 2 * rng() - 1, sinP = Math.sqrt(Math.max(0, 1 - cosP * cosP)), th = rng() * 2 * PI;
            var flx = fr2 * sinP * Math.cos(th) * 500, fly = fr2 * cosP * 250, flz = fr2 * sinP * Math.sin(th) * 900;
            fpos[fp++] = fs.x + flx * fch + flz * fsh;
            fpos[fp++] = fs.y + fly;
            fpos[fp++] = fs.z - flx * fsh + flz * fch;
          }
        }
        var fishGeo = new T.BufferGeometry();
        fishGeo.setAttribute('position', new T.Float32BufferAttribute(fpos, 3));
        geos.push(fishGeo);
        var fo = makeCanvas(32, 32), fishTex = null;
        if (fo) {
          var fg = fo.getContext('2d');
          if (fg) {
            var fgr = fg.createRadialGradient(16, 16, 0, 16, 16, 16);
            fgr.addColorStop(0, 'rgba(255,255,255,1)'); fgr.addColorStop(0.4, 'rgba(255,255,255,0.45)'); fgr.addColorStop(1, 'rgba(255,255,255,0)');
            fg.fillStyle = fgr; fg.fillRect(0, 0, 32, 32);
            fishTex = canvasTex(fo);
          }
        }
        var fishMat = new T.PointsMaterial({ size: 90, sizeAttenuation: true, color: new T.Color(0.55, 0.95, 0.9), map: fishTex, transparent: true, opacity: 0.7, blending: T.AdditiveBlending, depthWrite: false, fog: false });
        mats.push(fishMat);
        fishPts = new T.Points(fishGeo, fishMat);
        finish(fishPts);
      }

      /* ---- surface light pools: one InstancedMesh of flat discs */
      nPool = poolPl.length;
      if (nPool) {
        var poolGeo = new T.CircleGeometry(1, 24);
        poolGeo.rotateX(-PI / 2);
        geos.push(poolGeo);
        var po = makeCanvas(128, 128), poolTex = null;
        if (po) {
          var pg = po.getContext('2d');
          if (pg) {
            var pgr = pg.createRadialGradient(64, 64, 0, 64, 64, 64);
            pgr.addColorStop(0, 'rgba(255,255,255,1)'); pgr.addColorStop(0.35, 'rgba(255,255,255,0.45)'); pgr.addColorStop(1, 'rgba(255,255,255,0)');
            pg.fillStyle = pgr; pg.fillRect(0, 0, 128, 128);
            var bl;
            for (bl = 0; bl < 6; bl++) {
              var bx = 20 + rng() * 88, by = 20 + rng() * 88, br = 10 + rng() * 18;
              var bgr = pg.createRadialGradient(bx, by, 0, bx, by, br);
              bgr.addColorStop(0, 'rgba(255,255,255,0.9)'); bgr.addColorStop(1, 'rgba(255,255,255,0)');
              pg.fillStyle = bgr; pg.fillRect(bx - br, by - br, br * 2, br * 2);
            }
            poolTex = canvasTex(po);
          }
        }
        var poolMat = new T.MeshBasicMaterial({ map: poolTex, color: new T.Color(0.35, 1.0, 0.85), transparent: true, opacity: 0.12, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false });
        mats.push(poolMat);
        poolIM = new T.InstancedMesh(poolGeo, poolMat, nPool);
        var pI;
        qu.identity(); sc.set(1800, 1800, 1800);
        for (pI = 0; pI < nPool; pI++) {
          ps.set(poolPl[pI].x, poolPl[pI].y, poolPl[pI].z);
          mtx.compose(ps, qu, sc);
          poolIM.setMatrixAt(pI, mtx);
        }
        poolIM.instanceMatrix.needsUpdate = true;
        finish(poolIM);
      }

      /* ---- per-frame motion: writes instance matrices only, reuses ps/qu/eu/sc/mtx */
      function updateAll(t) {
        var j2, y, yaw, sqi;
        if (levIM) {
          for (j2 = 0; j2 < nLev; j2++) {
            y = levBY[j2] + Math.sin(t * 0.25 + levPh[j2]) * 150;
            yaw = levYaw[j2] + Math.sin(t * 0.2 + levPh[j2] * 1.7) * 0.08;
            ps.set(levBX[j2], y, levBZ[j2]); eu.set(0, yaw, 0); qu.setFromEuler(eu);
            sc.set(levS[j2], levS[j2], levS[j2]); mtx.compose(ps, qu, sc); levIM.setMatrixAt(j2, mtx);
          }
          levIM.instanceMatrix.needsUpdate = true;
        }
        if (rIM) {
          for (sqi = 0; sqi < nSq; sqi++) sqBob[sqi] = Math.sin(t * 0.3 + sqPh[sqi]) * 80;
          for (j2 = 0; j2 < nRay; j2++) {
            ps.set(rBX[j2], rBY[j2] + sqBob[rSq[j2]], rBZ[j2]); eu.set(0, rYaw[j2], 0); qu.setFromEuler(eu);
            sc.set(1, 1, 1); mtx.compose(ps, qu, sc); rIM.setMatrixAt(j2, mtx);
          }
          rIM.instanceMatrix.needsUpdate = true;
        }
        if (jIM) {
          for (j2 = 0; j2 < nJel; j2++) {
            y = jBY[j2] + Math.sin(t * 0.35 + jPh[j2]) * 120;
            ps.set(jBX[j2], y, jBZ[j2]); eu.set(0, jYaw[j2], 0); qu.setFromEuler(eu);
            sc.set(1, 1, 1); mtx.compose(ps, qu, sc); jIM.setMatrixAt(j2, mtx);
          }
          jIM.instanceMatrix.needsUpdate = true;
        }
      }
      updateAll(0);

      ctx.add(grp);
      if (typeof ctx.addAnimated === 'function') {
        ctx.addAnimated(function (t) { if (dead) return; updateAll(t); });
      }
      return teardown;
    } catch (e) {
      console.error('overgrowth l4 build', e);
      teardown();
      return null;
    }
  }
})();
