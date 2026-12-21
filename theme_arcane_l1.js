/* ARCANE SINGULARITY - detail layer 1: "Obsidian citadels", ten dark crystal landmark compounds on the void floor.
   Wraps the base 'arcane' theme (theme_arcane.js) the same way theme_woodland_l1.js wraps woodland: the base apply
   runs first, then this layer adds its group, and the returned teardown removes and disposes everything created here.
   Zone: LEFT side of the course, centre distance 10500..13500 units from the nearest course point, 1500+ units to the
   left of the course line, footprint radius <= 1300, so every part clears every course point by >= 9200 sideways.
   Heights: bases sit at floorY = minY - 2500 (minY = lowest course point), tops are capped at 1750 above floorY, which
   is 750 under the lowest course point (the TOP_CAP = minY - 700 rule, with margin). Landmarks are 3200+ apart.
   Recipes (cycled over 10 slots): crown, stepped ziggurat, broken monolith arc, twin obelisks, spike field, basalt cluster.
   Draw calls: one THREE.Group holding ~10 InstancedMesh buckets (geometry x material), never one mesh per piece.
   No shadows, no lights, no textures, no per-frame work, no Math.random (prng seed 4101). Geometries, materials,
   instanced meshes and the group are all disposed on teardown. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'arcane') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('arcane l1', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var PI = Math.PI, SEED = 4101, COUNT = 10, ZMIN = 10500, ZMAX = 13500, LEFT_MIN = 1500, SPACING = 3200;
  var RMAX = 1300, TOP_LIMIT = 1750, FLOOR_DROP = 2500, LATS = [11000, 11800, 12600, 13400];

  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  /* piece record: geometry key g, material key m, position x/y/z in landmark space (y up from floorY; gems use their centre),
     scale sx/sy/sz as absolute values, rot = list of [ax, ay, az, angle] applied in order, local to the landmark */
  function pc(g, m, x, y, z, sx, sy, sz, rot) {
    var t = 0, k;
    rot = rot || [];
    for (k = 0; k < rot.length; k++) t += Math.abs(rot[k][3]);
    return { g: g, m: m, x: x, y: y, z: z, sx: sx, sy: sy, sz: sz, rot: rot, tilt: t };
  }

  /* 1. crown: nine tilted spikes on a ring, gems at the tips, a tall glowing centre spike */
  function crown(rnd) {
    var out = [], k, a, h, ca, sa, tl = 0.25, tip;
    for (k = 0; k < 9; k++) {
      a = k / 9 * 2 * PI; ca = Math.cos(a); sa = Math.sin(a);
      h = 900 + 400 * rnd();
      tip = 900 + h * Math.sin(tl);
      out.push(pc('spike', 'obsA', ca * 900, 0, sa * 900, 150, h, 150, [[sa, 0, -ca, tl]]));
      out.push(pc('gem', 'glowC', ca * tip, h * Math.cos(tl), sa * tip, 40, 90, 40, []));
    }
    out.push(pc('spike', 'glowV', 0, 0, 0, 110, 1700, 110, []));
    return out;
  }

  /* 2. stepped ziggurat: four stacked hex prisms and a hovering glow gem */
  function ziggurat() {
    var radii = [1200, 900, 620, 380], out = [], k;
    for (k = 0; k < 4; k++) out.push(pc('hex', 'obsB', 0, k * 330, 0, radii[k], 330, radii[k], []));
    out.push(pc('gem', 'glowC', 0, 1500, 0, 130, 260, 130, []));
    return out;
  }

  /* 3. broken monolith arc: five leaning slabs on an arc, each with a thin glowing seam */
  function monolith() {
    var angs = [-70, -35, 0, 35, 70], hs = [900, 1500, 1700, 1300, 700], out = [], k, a, px, pz, lean, rot;
    for (k = 0; k < 5; k++) {
      a = angs[k] * PI / 180; px = 1000 * Math.sin(a); pz = 1000 * Math.cos(a);
      lean = 0.12 * (k % 2 ? 0.5 : 1);
      rot = [[0, 1, 0, a], [1, 0, 0, lean]];
      out.push(pc('slab', 'obsA', px, 0, pz, 260, hs[k], 120, rot));
      out.push(pc('slab', 'glowM', px, 0, pz, 30, hs[k] * 0.8, 130, rot));
    }
    return out;
  }

  /* 4. twin obelisks: two hex columns with spike caps, seven gems on an arch between them */
  function twin() {
    var out = [], k, x, y;
    for (k = -1; k <= 1; k += 2) {
      out.push(pc('hex', 'obsB', k * 600, 0, 0, 170, 1500, 170, []));
      out.push(pc('spike', 'obsB', k * 600, 1500, 0, 170, 240, 170, []));
    }
    for (k = 0; k < 7; k++) {
      x = -330 + 110 * k;
      y = 500 + 600 * (1 - (x * x) / (330 * 330));
      out.push(pc('gem', 'glowV', x, y, 0, 60, 140, 60, []));
    }
    return out;
  }

  /* 5. spike field: fourteen dark spikes and three glowing ones, scattered inside the footprint */
  function spikeField(rnd) {
    var out = [], k, glow, rad, h, tl, ph, maxR, r, a;
    for (k = 0; k < 17; k++) {
      glow = k >= 14;
      rad = glow ? 80 : 90 + 110 * rnd();
      h = glow ? 600 + 300 * rnd() : 400 + 1100 * rnd();
      tl = 0.3 * rnd(); ph = 2 * PI * rnd();
      maxR = 1250 - Math.max(rad, h * Math.sin(0.3));
      r = maxR * Math.sqrt(rnd()); a = 2 * PI * rnd();
      out.push(pc('spike', glow ? 'glowM' : 'obsA', r * Math.cos(a), 0, r * Math.sin(a), rad, h, rad, [[Math.cos(ph), 0, Math.sin(ph), tl]]));
    }
    return out;
  }

  /* 6. basalt cluster: twelve hex columns in a honeycomb (spacing 330), each with a glowing cap */
  function basalt(rnd) {
    var ax = [[0, 0], [1, 0], [0, 1], [-1, 1], [-1, 0], [0, -1], [1, -1], [2, 0], [1, 1], [0, 2], [-2, 0], [-1, -1]];
    var out = [], k, x, z, h;
    for (k = 0; k < ax.length; k++) {
      x = ax[k][0] * 330 + ax[k][1] * 165; z = ax[k][1] * 285.8;
      h = 500 + 1100 * rnd();
      out.push(pc('hex', 'obsB', x, 0, z, 180, h, 180, []));
      out.push(pc('hex', 'glowC', x, h, z, 150, 25, 150, []));
    }
    return out;
  }

  var RECIPES = [crown, ziggurat, monolith, twin, spikeField, basalt];

  function build(ctx) {
    var T = ctx.THREE || window.THREE;
    if (!T || !ctx.path || ctx.path.length < 8 || !ctx.add) return null;
    var PATH = ctx.path, PL = PATH.length, rnd = prng(SEED), k, q, r, u, minY = 1e18, floorY, i0;
    for (i0 = 0; i0 < PL; i0++) if (PATH[i0].p[1] < minY) minY = PATH[i0].p[1];
    floorY = minY - FLOOR_DROP;

    /* nearest course point to (x,z): horizontal distance and index */
    function scan(x, z) {
      var best = 1e18, bi = 0, q2, dx, dz, d;
      for (q2 = 0; q2 < PL; q2++) {
        dx = x - PATH[q2].p[0]; dz = z - PATH[q2].p[2]; d = dx * dx + dz * dz;
        if (d < best) { best = d; bi = q2; }
      }
      return { d: Math.sqrt(best), i: bi };
    }
    /* normalised XZ right vector of a course point */
    function unitR(P0) {
      var rl = Math.sqrt(P0.r[0] * P0.r[0] + P0.r[2] * P0.r[2]) || 1;
      return [P0.r[0] / rl, P0.r[2] / rl];
    }

    /* shared geometry, unit sized with base at y = 0 */
    var geos = [], mats = [], GEO = {}, MAT = {};
    var spikeG = new T.ConeGeometry(1, 1, 5); spikeG.translate(0, 0.5, 0);
    var hexG = new T.CylinderGeometry(1, 1, 1, 6); hexG.translate(0, 0.5, 0);
    var slabG = new T.BoxGeometry(1, 1, 1); slabG.translate(0, 0.5, 0);
    var gemG = new T.OctahedronGeometry(1, 0);
    GEO.spike = spikeG; GEO.hex = hexG; GEO.slab = slabG; GEO.gem = gemG;
    geos.push(spikeG, hexG, slabG, gemG);

    /* shared materials */
    var obsA = new T.MeshStandardMaterial({ color: 0x1a0f33, emissive: 0x2a0a60, emissiveIntensity: 0.6, roughness: 0.3, metalness: 0.4, flatShading: true });
    var obsB = new T.MeshStandardMaterial({ color: 0x3b2a66, emissive: 0x2a0a60, emissiveIntensity: 0.6, roughness: 0.3, metalness: 0.4, flatShading: true });
    var glowV = new T.MeshBasicMaterial({ color: new T.Color(1.1, 0.45, 2.0), fog: false, toneMapped: false });
    var glowC = new T.MeshBasicMaterial({ color: new T.Color(0.45, 1.6, 2.0), fog: false, toneMapped: false });
    var glowM = new T.MeshBasicMaterial({ color: new T.Color(1.9, 0.4, 1.45), fog: false, toneMapped: false });
    MAT.obsA = obsA; MAT.obsB = obsB; MAT.glowV = glowV; MAT.glowC = glowC; MAT.glowM = glowM;
    mats.push(obsA, obsB, glowV, glowC, glowM);

    /* scratch objects, reused for every piece */
    var ps = new T.Vector3(), sc = new T.Vector3(), axV = new T.Vector3(), qY = new T.Quaternion(), qS = new T.Quaternion(), qT = new T.Quaternion(), mtx = new T.Matrix4();
    var yAx = new T.Vector3(0, 1, 0);

    /* one bucket per geometry + material pair, shared across all landmarks */
    var buckets = {}, bucketList = [];
    function addInst(g, m) {
      var key = g + '|' + m;
      if (!buckets[key]) { buckets[key] = { g: g, m: m, arr: [] }; bucketList.push(buckets[key]); }
      buckets[key].arr.push(mtx.clone());
    }

    var accepted = [], group = new T.Group(), meshes = [];

    for (k = 0; k < COUNT; k++) {
      var pieces = RECIPES[k % RECIPES.length](rnd), topMax = 0, rawR = 0, S, R, spot = null;
      var idx0, step, att, j0, P0, rr2, lat, cx, cz, sn, Pj, jr, lateral, ok, yaw, li, pq, rt;

      /* footprint and top of the unscaled landmark */
      for (q = 0; q < pieces.length; q++) {
        pq = pieces[q];
        var hz = Math.sqrt(pq.x * pq.x + pq.z * pq.z) + Math.max(Math.max(pq.sx, pq.sz), pq.sy * Math.sin(pq.tilt));
        var tp = pq.y + (pq.g === 'gem' ? pq.sy / 2 : pq.sy);
        if (hz > rawR) rawR = hz;
        if (tp > topMax) topMax = tp;
      }
      /* scale the whole landmark down if its top would pass the ceiling (never needed with the current recipes) */
      S = Math.min(1, TOP_LIMIT / topMax);
      R = rawR * S;
      if (R > RMAX) continue;

      /* zone search: slide along the course from the slot's even position, try four lateral offsets on the left */
      idx0 = Math.floor((k + 0.5) / COUNT * PL);
      step = Math.max(1, Math.floor(PL / COUNT / 4));
      for (att = 0; att < 8 && !spot; att++) {
        j0 = (idx0 + att * step) % PL; P0 = PATH[j0]; rr2 = unitR(P0);
        for (li = 0; li < LATS.length && !spot; li++) {
          lat = LATS[li];
          cx = P0.p[0] - rr2[0] * lat; cz = P0.p[2] - rr2[1] * lat;
          sn = scan(cx, cz);
          if (sn.d < ZMIN || sn.d > ZMAX) continue;
          Pj = PATH[sn.i]; jr = unitR(Pj);
          lateral = (cx - Pj.p[0]) * jr[0] + (cz - Pj.p[2]) * jr[1];
          if (lateral > -LEFT_MIN) continue;
          ok = true;
          for (u = 0; u < accepted.length; u++) {
            var ex = cx - accepted[u].x, ez = cz - accepted[u].z;
            if (ex * ex + ez * ez < SPACING * SPACING) { ok = false; break; }
          }
          if (ok) spot = { x: cx, z: cz };
        }
      }
      if (!spot) continue;
      accepted.push(spot);

      /* compose every piece: landmark yaw is applied last, pieces are placed on floorY */
      yaw = rnd() * 2 * PI;
      qY.setFromAxisAngle(axV.set(0, 1, 0), yaw);
      for (q = 0; q < pieces.length; q++) {
        pq = pieces[q];
        qS.copy(qY);
        for (r = 0; r < pq.rot.length; r++) {
          rt = pq.rot[r];
          qT.setFromAxisAngle(axV.set(rt[0], rt[1], rt[2]).normalize(), rt[3]);
          qS.multiply(qT);
        }
        ps.set(pq.x * S, pq.y * S, pq.z * S).applyQuaternion(qY);
        ps.x += spot.x; ps.y += floorY; ps.z += spot.z;
        sc.set(pq.sx * S, pq.sy * S, pq.sz * S);
        mtx.compose(ps, qS, sc);
        addInst(pq.g, pq.m);
      }
    }

    /* one InstancedMesh per bucket, all in one group */
    for (i0 = 0; i0 < bucketList.length; i0++) {
      var bk = bucketList[i0], im = new T.InstancedMesh(GEO[bk.g], MAT[bk.m], bk.arr.length);
      for (r = 0; r < bk.arr.length; r++) im.setMatrixAt(r, bk.arr[r]);
      im.instanceMatrix.needsUpdate = true;
      im.castShadow = false; im.receiveShadow = false; im.frustumCulled = false;
      im.matrixAutoUpdate = false; im.userData.arena = 1;
      group.add(im); meshes.push(im);
    }
    group.userData.arena = 1;
    ctx.add(group);

    return function () {
      try { if (group.parent) group.parent.remove(group); } catch (e) {}
      for (var a = 0; a < meshes.length; a++) { try { meshes[a].dispose(); } catch (e) {} }
      for (var b = 0; b < geos.length; b++) { try { geos[b].dispose(); } catch (e) {} }
      for (var c = 0; c < mats.length; c++) { try { mats[c].dispose(); } catch (e) {} }
      meshes.length = 0; geos.length = 0; mats.length = 0; bucketList.length = 0; accepted.length = 0;
      buckets = {};
    };
  }
})();
