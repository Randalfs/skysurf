/* ANDES DETAIL LAYER 3 - far skyline for theme 'andes' (Apu Spirit Ruins, golden-hour Andean cloud forest).
   Wraps the base 'andes' apply (theme_andes.js) and adds, on both sides of the whole course:
   - hazy forested foothills (mounds) and a row of snow-capped Andean peaks,
   - a second tier of giant Apu peaks behind them, each with a snow cap,
   - distant beacon fires on every third peak (HDR gold and teal, so bloom catches them like far temple fires),
   - low mist banks in the valleys between the foothills.
   ZONE RULE: this layer owns only what is FARTHER than 11300 horizontal units from the course. For every object,
   (distance from its centre to the nearest of ALL course points) - (its horizontal radius) >= 11300. Anything that
   fails the check is dropped. Nothing is within 11300 of any course point, so peaks may rise above the course height
   without ever sitting between the camera and the racing line. Heights always use the LOCAL course height (the nearest
   path point), never a global min or max.
   STATIC ONLY: 6 InstancedMeshes (about 40 draw calls budget), no shadows, no textures, no per-frame work, no
   addAnimated. fog:false everywhere; the scene fog colour is baked into the instance colours with haze().
   Only InstancedMesh is used (never plain Mesh, Points, Sprite or Line) so TrackClear.sweep() leaves it alone.
   Teardown removes the group and disposes every InstancedMesh, geometry and material created here. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'andes') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('andes l3', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var PI2 = Math.PI * 2, CLEAR = 11300;
  var FOOT_GREENS = [0x1d3818, 0x2f7424, 0x34572a, 0x22401c];
  var ROCKS = [0x5f6657, 0x566450, 0x4a4f2c, 0x18301a];

  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function kq(v) { return Math.round(v * 1000); }

  function build(ctx) {
    var T = ctx.THREE || window.THREE, path = ctx.path, PL, rnd = prng(0xC33);
    if (!path || path.length < 8) return null;
    PL = path.length;

    var group = new T.Group();
    ctx.add(group);
    var dummy = new T.Object3D(), fogC = new T.Color(0.5, 0.62, 0.46);
    var meshes = [], geos = [], mats = [];

    /* bake the scene fog into a colour: the object is drawn with fog:false, so it keeps its far-distance look */
    function haze(hex, k) { return new T.Color(hex).lerp(new T.Color(0.5, 0.62, 0.46), k); }

    /* nearest course point to (x, z): horizontal distance and index */
    function scan(x, z) {
      var best = 1e30, bi = 0, j, p, dx, dz, d2;
      for (j = 0; j < PL; j++) {
        p = path[j].p; dx = p[0] - x; dz = p[2] - z; d2 = dx * dx + dz * dz;
        if (d2 < best) { best = d2; bi = j; }
      }
      return { d: Math.sqrt(best), i: bi };
    }

    /* horizontal right vector of a path frame, normalised */
    function frameRight(j) {
      var r = path[j].r || [1, 0, 0], l = Math.sqrt(r[0] * r[0] + r[2] * r[2]);
      if (!l) return { x: 1, z: 0 };
      return { x: r[0] / l, z: r[2] / l };
    }

    /* PEAK geometry: unit cone, base at y=0, tip at y=1; the rim is jittered once (position-keyed so seams stay closed) */
    function peakGeometry() {
      var g = new T.ConeGeometry(1, 1, 7, 3), j, x, y, z, key, f, pos = g.attributes.position, cache = {};
      g.translate(0, 0.5, 0);
      for (j = 0; j < pos.count; j++) {
        x = pos.getX(j); y = pos.getY(j); z = pos.getZ(j);
        if (y > 0.99) continue;
        key = kq(x) + '|' + kq(y) + '|' + kq(z);
        if (!(key in cache)) cache[key] = 0.82 + rnd() * 0.36;
        f = cache[key];
        pos.setXYZ(j, x * f, y, z * f);
      }
      pos.needsUpdate = true;
      g.computeVertexNormals();
      return g;
    }

    /* MOUND geometry: unit icosphere with vertices jittered by 0.88..1.12 (position-keyed) */
    function moundGeometry() {
      var g = new T.IcosahedronGeometry(1, 1), j, x, y, z, key, f, pos = g.attributes.position, cache = {};
      for (j = 0; j < pos.count; j++) {
        x = pos.getX(j); y = pos.getY(j); z = pos.getZ(j);
        key = kq(x) + '|' + kq(y) + '|' + kq(z);
        if (!(key in cache)) cache[key] = 0.88 + rnd() * 0.24;
        f = cache[key];
        pos.setXYZ(j, x * f, y * f, z * f);
      }
      pos.needsUpdate = true;
      g.computeVertexNormals();
      return g;
    }

    function lambert() { return new T.MeshLambertMaterial({ color: 0xffffff, flatShading: true, fog: false }); }

    /* instance records collected first, meshes created once with exact counts */
    var mounds = [], peaks = [], snow = [], giants = [], beacons = [], mists = [];
    function rec(x, y, z, sx, sy, sz, yaw, col) { return { x: x, y: y, z: z, sx: sx, sy: sy, sz: sz, yaw: yaw, col: col }; }
    function tooClose(x, z, dist) {
      var q, dx, dz;
      for (q = 0; q < peaks.length; q++) {
        dx = peaks[q].x - x; dz = peaks[q].z - z;
        if (dx * dx + dz * dz < dist * dist) return true;
      }
      return false;
    }

    /* 1. FOOTHILLS (mounds): hazy forested hills 13200..15800 sideways */
    var stepA = Math.max(3, Math.round(PL / 90)), j, side, rep, p, fr, lat, x, z, sn, rr, ly, yaw, col, k;
    for (j = 0; j < PL; j += stepA) {
      p = path[j].p; fr = frameRight(j);
      for (side = -1; side <= 1; side += 2) for (rep = 0; rep < 2; rep++) {
        lat = 13200 + rnd() * 2600;
        x = p[0] + side * fr.x * lat; z = p[2] + side * fr.z * lat;
        sn = scan(x, z);
        rr = 1500 + rnd() * 1300;
        if (sn.d - rr < CLEAR || sn.d > 19000) continue;
        ly = path[sn.i].p[1];
        yaw = rnd() * PI2;
        col = haze(FOOT_GREENS[Math.floor(rnd() * FOOT_GREENS.length)], 0.45 + rnd() * 0.15);
        mounds.push(rec(x, ly - 1700, z, rr, 900 + rnd() * 900, rr * (0.8 + rnd() * 0.4), yaw, col));
      }
    }

    /* 2. PEAKS: snow-capable rock peaks 15000..17500 sideways, spaced at least 2600 apart */
    var stepB = Math.max(4, Math.round(PL / 55)), baseY, topY, h, pk, cap;
    for (j = 0; j < PL; j += stepB) {
      p = path[j].p; fr = frameRight(j);
      for (side = -1; side <= 1; side += 2) {
        lat = 15000 + rnd() * 2500;
        x = p[0] + side * fr.x * lat; z = p[2] + side * fr.z * lat;
        rr = 2200 + rnd() * 1000;
        sn = scan(x, z);
        if (sn.d - rr < CLEAR || sn.d > 20000) continue;
        if (tooClose(x, z, 2600)) continue;
        ly = path[sn.i].p[1];
        baseY = ly - 2400;
        topY = ly + 1800 + rnd() * 3400;
        h = topY - baseY;
        yaw = rnd() * PI2;
        col = haze(ROCKS[Math.floor(rnd() * ROCKS.length)], 0.55 + rnd() * 0.1);
        peaks.push({ x: x, z: z, baseY: baseY, h: h, rr: rr, yaw: yaw, i: sn.i, topY: topY, ly: ly, col: col });
      }
    }
    for (k = 0; k < peaks.length; k++) {
      pk = peaks[k];
      /* the peak body itself */
      pk.rec = rec(pk.x, pk.baseY, pk.z, pk.rr, pk.h, pk.rr, pk.yaw, pk.col);
      /* 3. SNOW CAP on peaks that rise well above the local course height */
      if (pk.topY - pk.ly > 3000) {
        cap = haze(0xf4ecd0, 0.25);
        cap.r *= 1.05;
        snow.push(rec(pk.x, pk.baseY + pk.h * 0.70, pk.z, pk.rr * 0.30 * 1.05, pk.h * 0.30 * 1.02, pk.rr * 0.30 * 1.05, pk.yaw, cap));
      }
    }

    /* 4. GIANT APU PEAKS: second tier behind the peaks, each with a snow cap in the top 34 percent */
    var stepC = Math.max(8, Math.round(PL / 22)), gr, gTop, gBase, gh, gc;
    for (j = 0; j < PL; j += stepC) {
      p = path[j].p; fr = frameRight(j);
      for (side = -1; side <= 1; side += 2) {
        lat = 21000 + rnd() * 4000;
        x = p[0] + side * fr.x * lat; z = p[2] + side * fr.z * lat;
        rr = 4500 + rnd() * 1800;
        sn = scan(x, z);
        if (sn.d - rr < 14000) continue;
        ly = path[sn.i].p[1];
        gBase = ly - 3000;
        gTop = ly + 6000 + rnd() * 3800;
        gh = gTop - gBase;
        yaw = rnd() * PI2;
        gc = haze(0x566450, 0.74 + rnd() * 0.08);
        giants.push(rec(x, gBase, z, rr, gh, rr, yaw, gc));
        cap = haze(0xf4ecd0, 0.45);
        cap.r *= 1.05;
        snow.push(rec(x, gBase + gh * 0.66, z, rr * 0.34 * 1.05, gh * 0.34 * 1.02, rr * 0.34 * 1.05, yaw, cap));
      }
    }

    /* 5. BEACON FIRES: on every third peak, 45 percent up, on the side facing the course; HDR gold and teal */
    var bi, bdx, bdz, bdl, alt = 0, bcol;
    for (k = 0; k < peaks.length; k += 3) {
      pk = peaks[k];
      p = path[pk.i].p;
      bdx = p[0] - pk.x; bdz = p[2] - pk.z;
      bdl = Math.sqrt(bdx * bdx + bdz * bdz) || 1;
      bdx /= bdl; bdz /= bdl;
      bcol = alt ? new T.Color(0.3, 1.8, 1.5) : new T.Color(2.0, 1.5, 0.3);
      alt ^= 1;
      beacons.push(rec(pk.x + bdx * pk.rr * 0.58, pk.baseY + pk.h * 0.45, pk.z + bdz * pk.rr * 0.58, 70, 70, 70, 0, bcol));
    }

    /* 6. MIST BANKS: pale translucent haze in the valleys between the foothills */
    for (j = 0; j < PL; j += stepA) {
      p = path[j].p; fr = frameRight(j);
      for (side = -1; side <= 1; side += 2) {
        lat = 12800 + rnd() * 1500;
        x = p[0] + side * fr.x * lat; z = p[2] + side * fr.z * lat;
        rr = 1100 + rnd() * 300;
        sn = scan(x, z);
        if (sn.d - rr < CLEAR) continue;
        ly = path[sn.i].p[1];
        mists.push(rec(x, ly - 900 + rnd() * 500, z, rr, 170, rr * 0.75, rnd() * PI2, null));
      }
    }

    /* ---------- meshes: exactly one InstancedMesh per bucket ---------- */
    function makeMesh(geo, mat, recs, renderOrder) {
      var m, r, q;
      if (!recs.length) return;
      m = new T.InstancedMesh(geo, mat, recs.length);
      for (q = 0; q < recs.length; q++) {
        r = recs[q];
        dummy.position.set(r.x, r.y, r.z);
        dummy.rotation.set(0, r.yaw, 0);
        dummy.scale.set(r.sx, r.sy, r.sz);
        dummy.updateMatrix();
        m.setMatrixAt(q, dummy.matrix);
        if (r.col) m.setColorAt(q, r.col);
      }
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
      m.castShadow = false; m.receiveShadow = false; m.frustumCulled = false;
      if (renderOrder) m.renderOrder = renderOrder;
      group.add(m); meshes.push(m);
    }

    /* 1 mounds */
    var moundGeo = moundGeometry(), moundMat = lambert();
    geos.push(moundGeo); mats.push(moundMat);
    makeMesh(moundGeo, moundMat, mounds, 0);

    /* shared peak geometry and material for peaks, snow caps and giants */
    var peakGeo = peakGeometry(), peakMat = lambert();
    geos.push(peakGeo); mats.push(peakMat);

    /* 2 peaks */
    var peakRecs = [];
    for (k = 0; k < peaks.length; k++) peakRecs.push(peaks[k].rec);
    makeMesh(peakGeo, peakMat, peakRecs, 0);

    /* 3 snow caps (own body, and giants' caps also go in here) */
    makeMesh(peakGeo, peakMat, snow, 0);

    /* 4 giant Apu peaks */
    makeMesh(peakGeo, peakMat, giants, 0);

    /* 5 beacon fires */
    var beaconGeo = new T.IcosahedronGeometry(1, 0), beaconMat = new T.MeshBasicMaterial({ color: 0xffffff, fog: false });
    geos.push(beaconGeo); mats.push(beaconMat);
    makeMesh(beaconGeo, beaconMat, beacons, 0);

    /* 6 mist banks */
    var mistGeo = new T.IcosahedronGeometry(1, 1), mistMat = new T.MeshBasicMaterial({
      color: new T.Color(0.80, 0.88, 0.72), transparent: true, opacity: 0.22, depthWrite: false, fog: false
    });
    geos.push(mistGeo); mats.push(mistMat);
    makeMesh(mistGeo, mistMat, mists, 2);

    return function () {
      if (group.parent) group.parent.remove(group);
      meshes.forEach(function (m) { try { m.dispose(); } catch (e) {} });
      geos.forEach(function (g) { try { g.dispose(); } catch (e) {} });
      mats.forEach(function (m) { try { m.dispose(); } catch (e) {} });
      meshes.length = 0; geos.length = 0; mats.length = 0;
    };
  }
})();
