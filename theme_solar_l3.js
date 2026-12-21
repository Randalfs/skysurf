/* SOLAR ANNIHILATION - detail layer 3: obsidian monuments on the RIGHT side of the course.
   Wraps the 'solar' ThemePack entry (theme_solar.js) and runs after it on every apply. Everything is computed from
   ctx.path each time, with its own seeded PRNG (9303) so every player sees the same scene.
   Landmarks stand on the obsidian floor (FLOOR_Y = lowest path y - 2500) only in the band 7000..17500 sideways from
   the nearest course point, on the right-hand side of the course. Three kinds, cycled by count:
   - SHARD CROWN: a glowing lava pool with a ring of 9..14 obsidian shards leaning outward.
   - BASALT MESA: 26..38 hex basalt columns, tallest in the middle, three lava falls on the rim with pools below.
   - RING ARCH: 2 or 3 obsidian half rings sharing a centre, with a captive ember orb over a lava pool.
   Each landmark also gets six basalt boulders. Up to 28 landmarks.
   Heights are capped 700 under the lowest course point within 16000 units, so nothing enters the flight space.
   Eight InstancedMeshes in total, no shadows, no per-frame allocations, no textures or external assets. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'solar') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('solar l3', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var PI = Math.PI, TWO_PI = 2 * Math.PI, DEG = Math.PI / 180;
  var FR = 2300;            /* footprint radius of every landmark */
  var CELL = 4600, JIT = 500;
  var SPOT_MIN = 9300, SPOT_MAX = 15200, SCAN_REACH = 16000;
  var SPACING = 4700, MAX_LANDMARKS = 28;
  var CEIL_GAP = 700, MIN_H = 900;
  var SEED = 9303;

  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  function build(ctx) {
    var T = ctx.THREE || window.THREE, path = ctx.path || [], NP = path.length;
    if (!T || NP < 8 || !ctx.add) return null;

    var PX = new Float64Array(NP), PY = new Float64Array(NP), PZ = new Float64Array(NP);
    var RX = new Float64Array(NP), RZ = new Float64Array(NP);
    var minX = 1e30, maxX = -1e30, minZ = 1e30, maxZ = -1e30, minY = 1e30, i;
    for (i = 0; i < NP; i++) {
      PX[i] = path[i].p[0]; PY[i] = path[i].p[1]; PZ[i] = path[i].p[2];
      var r = path[i].r || [1, 0, 0];
      var rl = Math.sqrt(r[0] * r[0] + r[2] * r[2]) || 1;
      RX[i] = r[0] / rl; RZ[i] = r[2] / rl;
      if (PX[i] < minX) minX = PX[i]; if (PX[i] > maxX) maxX = PX[i];
      if (PZ[i] < minZ) minZ = PZ[i]; if (PZ[i] > maxZ) maxZ = PZ[i];
      if (PY[i] < minY) minY = PY[i];
    }
    var FLOOR_Y = minY - 2500;

    var dead = false, rnd = prng(SEED);
    var group = new T.Group();
    var geoms = [], mats = [], ims = [];

    /* shared unit geometries, one each */
    var shardGeo = new T.ConeGeometry(1, 1, 5, 1).translate(0, 0.5, 0);
    var columnGeo = new T.CylinderGeometry(1, 1, 1, 6, 1).translate(0, 0.5, 0);
    var archGeo = new T.TorusGeometry(1, 0.09, 5, 14, PI);
    var discGeo = new T.CircleGeometry(1, 12).rotateX(-PI / 2);
    var fallGeo = new T.PlaneGeometry(1, 1).translate(0, 0.5, 0);
    var orbGeo = new T.IcosahedronGeometry(1, 1);
    var rockGeo = new T.IcosahedronGeometry(1, 0);
    geoms.push(shardGeo, columnGeo, archGeo, discGeo, fallGeo, orbGeo, rockGeo);

    /* materials: obsidian and basalt are lit, lava and hot are self-lit */
    var obsidianMat = new T.MeshStandardMaterial({ color: 0x140a07, roughness: 0.35, metalness: 0.5, flatShading: true, envMapIntensity: 1.0, emissive: 0x601400, emissiveIntensity: 0.25 });
    var basaltMat = new T.MeshStandardMaterial({ color: 0x1e0c08, roughness: 0.9, metalness: 0.1, flatShading: true, envMapIntensity: 0.3 });
    var lavaMat = new T.MeshBasicMaterial({ color: 0xff5a10, side: T.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    var hotMat = new T.MeshBasicMaterial({ color: 0xffb040, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 });
    mats.push(obsidianMat, basaltMat, lavaMat, hotMat);

    /* scratch objects reused for every matrix (compose copies values, so this is safe) */
    var vY = new T.Vector3(0, 1, 0), vDir = new T.Vector3();
    var pTmp = new T.Vector3(), sTmp = new T.Vector3();
    var qTmp = new T.Quaternion(), qId = new T.Quaternion(), eTmp = new T.Euler();

    /* matrices collected per bucket, one InstancedMesh each at the end */
    var B = { shard: [], column: [], arch: [], pool: [], hot: [], fall: [], orb: [], rock: [] };
    function put(bucket, x, y, z, q, sx, sy, sz) {
      pTmp.set(x, y, z); sTmp.set(sx, sy, sz);
      var m = new T.Matrix4(); m.compose(pTmp, q, sTmp); B[bucket].push(m);
    }
    function yawQ(a) { qTmp.setFromAxisAngle(vY, a); return qTmp; }

    /* nearest course point to (x,z), plus the lowest course point within reach */
    function scan(x, z, reach) {
      var best = 1e30, bi = 0, lowY = Infinity, lim = reach * reach, q;
      for (q = 0; q < NP; q++) {
        var dx = x - PX[q], dz = z - PZ[q], d2 = dx * dx + dz * dz;
        if (d2 < best) { best = d2; bi = q; }
        if (d2 < lim && PY[q] < lowY) lowY = PY[q];
      }
      return { d: Math.sqrt(best), i: bi, lowY: lowY };
    }

    /* SHARD CROWN: lava pool in the middle, ring of outward-leaning obsidian shards around it */
    function crown(cx, cz, H) {
      put('pool', cx, FLOOR_Y + 25, cz, qId, 700, 700, 700);
      put('hot', cx, FLOOR_Y + 35, cz, qId, 380, 380, 380);
      var n = 9 + Math.floor(rnd() * 6), k;
      for (k = 0; k < n; k++) {
        var a = k / n * TWO_PI + (rnd() - 0.5) * 0.25;
        var br = 180 + rnd() * 140, lean = 0.12 + rnd() * 0.18;
        var h = H * (0.5 + 0.5 * rnd());
        /* keep the tip and the rim of the tilted base under the cap: rim + tip <= H + 40 above the shard base */
        h = Math.min(h, (H + 40 - br * Math.sin(lean)) / Math.cos(lean));
        vDir.set(Math.cos(a) * Math.sin(lean), Math.cos(lean), Math.sin(a) * Math.sin(lean));
        qTmp.setFromUnitVectors(vY, vDir);
        put('shard', cx + Math.cos(a) * 800, FLOOR_Y - 40, cz + Math.sin(a) * 800, qTmp, br, h, br);
      }
    }

    /* BASALT MESA: hex columns packed in a circle, three lava falls on the rim with pools below */
    function mesa(cx, cz, H) {
      var n = 26 + Math.floor(rnd() * 13), k;
      for (k = 0; k < n; k++) {
        var cr = 220 + rnd() * 160, a = rnd() * TWO_PI, d = (1500 - cr) * Math.sqrt(rnd());
        var ch = H * (1.0 - 0.6 * d / 1500) * (0.8 + 0.2 * rnd());
        put('column', cx + Math.cos(a) * d, FLOOR_Y - 40, cz + Math.sin(a) * d, yawQ(rnd() * TWO_PI), cr, ch, cr);
      }
      var a0 = rnd() * TWO_PI, j;
      for (j = 0; j < 3; j++) {
        var fa = a0 + j * TWO_PI / 3 + (rnd() - 0.5) * 0.4, fw = 140 + rnd() * 80;
        /* fall plane faces outward: its +Z normal turned to the outward direction (cos fa, sin fa) */
        put('fall', cx + Math.cos(fa) * 1560, FLOOR_Y + 10, cz + Math.sin(fa) * 1560, yawQ(PI / 2 - fa), fw, 0.55 * H, 1);
        put('pool', cx + Math.cos(fa) * 1750, FLOOR_Y + 25, cz + Math.sin(fa) * 1750, qId, 300, 300, 300);
      }
    }

    /* RING ARCH: 2 or 3 nested obsidian half rings sharing a centre, with a captive ember over a pool */
    function arches(cx, cz, H) {
      var n = 2 + Math.floor(rnd() * 2), k, yaw = rnd() * TWO_PI, base = Math.min(1600, H / 1.09);
      var fac = [1.0, 0.82, 0.66];
      for (k = 0; k < n; k++) {
        if (k > 0) yaw += (50 + rnd() * 20) * DEG;
        var ra = base * fac[k];
        /* top = FLOOR_Y - 30 + ra * 1.09 <= FLOOR_Y + H, since ra <= H / 1.09 */
        put('arch', cx, FLOOR_Y - 30, cz, yawQ(yaw), ra, ra, ra);
      }
      var er = 200 + rnd() * 60;
      put('orb', cx, FLOOR_Y + 0.38 * H, cz, qId, er, er, er);
      put('pool', cx, FLOOR_Y + 25, cz, qId, 600, 600, 600);
    }

    /* six basalt boulders around the footprint, inside the 2300 radius */
    function boulders(cx, cz) {
      var j;
      for (j = 0; j < 6; j++) {
        var size = 150 + rnd() * 270, dist = 1700 + rnd() * (600 - size), a = rnd() * TWO_PI;
        var ys = size * (0.5 + 0.3 * rnd());
        eTmp.set(rnd() * PI, rnd() * TWO_PI, rnd() * PI);
        qTmp.setFromEuler(eTmp);
        put('rock', cx + Math.cos(a) * dist, FLOOR_Y + 0.2 * size, cz + Math.sin(a) * dist, qTmp, size, ys, size);
      }
    }

    /* placement: walk the grid, accept spots in the right-hand band that clear the course */
    var acc = [], done = false;
    var gx, gz;
    for (gx = minX - 18000; gx < maxX + 18000 && !done; gx += CELL) {
      for (gz = minZ - 18000; gz < maxZ + 18000 && !done; gz += CELL) {
        var cx = gx + CELL / 2 + (rnd() * 2 - 1) * JIT;
        var cz = gz + CELL / 2 + (rnd() * 2 - 1) * JIT;
        var s = scan(cx, cz, SCAN_REACH);
        if (s.d < SPOT_MIN || s.d > SPOT_MAX) continue;
        var side = (cx - PX[s.i]) * RX[s.i] + (cz - PZ[s.i]) * RZ[s.i];
        if (side <= 0) continue;
        if (s.i === 0 || s.i === NP - 1) continue;
        var tooClose = false, q;
        for (q = 0; q < acc.length; q++) {
          var ex = cx - acc[q].x, ez = cz - acc[q].z;
          if (ex * ex + ez * ez < SPACING * SPACING) { tooClose = true; break; }
        }
        if (tooClose) continue;
        /* height cap: total height above the floor, under the lowest course point within reach */
        var A = (s.lowY - CEIL_GAP) - FLOOR_Y;
        if (A < MIN_H) continue;

        var type = acc.length % 3, H;
        if (type === 0) H = Math.min(1800 + rnd() * 2000, A);
        else if (type === 1) H = Math.min(1400 + rnd() * 1600, A);
        else H = Math.min(1800 + rnd() * 1400, A);

        acc.push({ x: cx, z: cz });
        if (type === 0) crown(cx, cz, H);
        else if (type === 1) mesa(cx, cz, H);
        else arches(cx, cz, H);
        boulders(cx, cz);

        if (acc.length >= MAX_LANDMARKS) done = true;
      }
    }

    /* one InstancedMesh per bucket, skipped when empty */
    function flush(arr, geo, mat) {
      if (!arr.length) return;
      var im = new T.InstancedMesh(geo, mat, arr.length), n;
      for (n = 0; n < arr.length; n++) im.setMatrixAt(n, arr[n]);
      im.instanceMatrix.needsUpdate = true;
      im.castShadow = false; im.receiveShadow = false; im.frustumCulled = false;
      group.add(im); ims.push(im);
    }
    flush(B.shard, shardGeo, obsidianMat);
    flush(B.column, columnGeo, basaltMat);
    flush(B.arch, archGeo, obsidianMat);
    flush(B.pool, discGeo, lavaMat);
    flush(B.hot, discGeo, hotMat);
    flush(B.fall, fallGeo, lavaMat);
    flush(B.orb, orbGeo, hotMat);
    flush(B.rock, rockGeo, basaltMat);

    ctx.add(group);

    /* the ember glow breathes slowly; no allocations per frame */
    if (ctx.addAnimated) ctx.addAnimated(function (t) {
      if (dead) return;
      var k = 0.82 + 0.18 * Math.sin(t * 1.1);
      hotMat.color.setRGB(1.0 * k, 0.69 * k, 0.25 * k);
    });

    return function () {
      dead = true;
      try { if (group.parent) group.parent.remove(group); } catch (e) {}
      var a;
      for (a = 0; a < ims.length; a++) { try { ims[a].dispose(); } catch (e) {} }
      for (a = 0; a < geoms.length; a++) { try { geoms[a].dispose(); } catch (e) {} }
      for (a = 0; a < mats.length; a++) { try { mats[a].dispose(); } catch (e) {} }
      ims.length = 0; geoms.length = 0; mats.length = 0;
    };
  }
})();
