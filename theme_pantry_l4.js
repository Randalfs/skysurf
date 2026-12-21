/* DARK PANTRY - detail layer 4: ceiling features. Hanging kitchen things on long cords, high above the flight space:
   pendant lamps with warm bulbs, garlic braids, salami strings, dried herb bundles, copper pots and onion nets. Each
   hangs from a rafter stub (2400 x 300 x 260) just under the arena ceiling at maxY + 6000 on a thin cord.
   Wraps the base 'pantry' theme (theme_pantry.js), the same way theme_woodland_l1.js wraps 'woodland'.
   Zone: the ceiling, 4000-7600 sideways from the course. Every rafter clears every course point by 2500 plus its
   footprint, and each body's lowest point sits at least 3800 above every course point within 14000 horizontal units,
   so nothing can enter the flight space. Placement is deterministic (prng seed 7404), at most 34 items.
   Draw calls: 5 InstancedMesh in one THREE.Group (boxes, cylinders, cones, spheres, lamp bulbs with a flickering
   glow material). No shadows, no textures, no per-frame allocations. Teardown removes and disposes everything. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'pantry') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('pantry l4', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var PI2 = Math.PI * 2;
  var TRACK_CLEAR = 2500, RAFTER_R = Math.hypot(1200, 130), CLEAR_MIN = TRACK_CLEAR + RAFTER_R + 300;
  var REACH = 14000, MAX_D = 8300, LOW_GAP = 3800, CEIL_ABOVE = 6000, CORD_STOP = 300;
  var MAX_ITEMS = 34, SEP = 2600, LATS = [5200, 6800, 4400, 7600];
  var RAFTER_L = 2400, RAFTER_H = 300, RAFTER_W = 260, RAFTER_DROP = 152;

  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  function build(ctx) {
    var T = ctx.THREE || window.THREE, path = ctx.path, NP = path ? path.length : 0;
    if (!T || !path || NP < 8 || !ctx.add) return null;

    /* course arrays: positions, horizontal right and forward (normalised), highest course point */
    var PX = new Float64Array(NP), PY = new Float64Array(NP), PZ = new Float64Array(NP);
    var RX = new Float64Array(NP), RZ = new Float64Array(NP), FX = new Float64Array(NP), FZ = new Float64Array(NP);
    var maxY = -Infinity, i;
    for (i = 0; i < NP; i++) {
      var p = path[i].p, r = path[i].r, f = path[i].f, l;
      PX[i] = p[0]; PY[i] = p[1]; PZ[i] = p[2];
      if (PY[i] > maxY) maxY = PY[i];
      l = r ? Math.hypot(r[0], r[2]) : 0;
      if (l > 1e-9) { RX[i] = r[0] / l; RZ[i] = r[2] / l; } else { RX[i] = 1; RZ[i] = 0; }
      l = f ? Math.hypot(f[0], f[2]) : 0;
      if (l > 1e-9) { FX[i] = f[0] / l; FZ[i] = f[2] / l; } else { FX[i] = 0; FZ[i] = 1; }
    }
    var CEIL_Y = maxY + CEIL_ABOVE;

    /* nearest course point distance (all points) and highest course point within reach */
    function scan(x, z, reach) {
      var best = Infinity, hy = -Infinity, R2 = reach * reach, j, dx, dz, d2;
      for (j = 0; j < NP; j++) {
        dx = PX[j] - x; dz = PZ[j] - z; d2 = dx * dx + dz * dz;
        if (d2 < best) best = d2;
        if (d2 < R2 && PY[j] > hy) hy = PY[j];
      }
      return { d: Math.sqrt(best), highY: hy };
    }

    /* small matrix helpers (local units) */
    function V(x, y, z) { return new T.Vector3(x, y, z); }
    /* orthonormal frame [X, Y, Z] with Y = normalised direction (up-ish safe) */
    function frame(dx, dy, dz) {
      var len = Math.hypot(dx, dy, dz) || 1, hx, hh, xx, xy, xz, xl, zx, zy, zz, side;
      dx /= len; dy /= len; dz /= len;
      side = Math.abs(dy) < 0.9;
      hx = side ? 0 : 1; hh = side ? 1 : 0;
      xx = hh * dz; xy = -hx * dz; xz = hx * dy - hh * dx;
      xl = Math.hypot(xx, xy, xz) || 1; xx /= xl; xy /= xl; xz /= xl;
      zx = xy * dz - xz * dy; zy = xz * dx - xx * dz; zz = xx * dy - xy * dx;
      return [V(xx, xy, xz), V(dx, dy, dz), V(zx, zy, zz)];
    }
    /* cylinder or cone from base point A along dir, radius r, length L (unit geometry has base at y = 0) */
    function segM(ax, ay, az, dx, dy, dz, r, L) {
      var f = frame(dx, dy, dz), m = new T.Matrix4();
      m.makeBasis(f[0].multiplyScalar(r), f[1].multiplyScalar(L), f[2].multiplyScalar(r));
      m.setPosition(ax, ay, az);
      return m;
    }
    /* ellipsoid centred at c with half-sizes rx, ry, rz */
    function sphM(cx, cy, cz, rx, ry, rz) {
      var m = new T.Matrix4();
      m.makeBasis(V(rx, 0, 0), V(0, ry, 0), V(0, 0, rz));
      m.setPosition(cx, cy, cz);
      return m;
    }

    /* catalogue bodies: each returns [kind, localMatrix, colourHex] parts with local y = 0 at the lowest point */
    function lampParts() {
      return [
        ['cone', segM(0, 150, 0, 0, 1, 0, 420, 380), 0x5a5048],
        ['cyl', segM(0, 530, 0, 0, 1, 0, 70, 120), 0x8a8a90],
        ['bulb', sphM(0, 150, 0, 130, 130, 130), null]
      ];
    }
    function garlicParts() {
      var out = [['cyl', segM(0, 0, 0, 0, 1, 0, 30, 1400), 0x7a6a40]], j, y;
      for (j = 0; j < 7; j++) {
        y = 150 + j * (1000 / 6);
        out.push(['sph', sphM(j % 2 ? 110 : -110, y, 0, 150, 127.5, 150), j % 2 ? 0xe6d2b6 : 0xf0e8f0]);
      }
      return out;
    }
    function salamiParts() {
      var out = [['cyl', segM(-350, 800, 0, 1, 0, 0, 25, 700), 0x6a4c2a]], n, x, L, c;
      var LEN = [520, 600, 560, 640], COL = [0x8a3a26, 0xc4602c, 0x6a4c2a, 0x8a3a26];
      for (n = 0; n < 4; n++) {
        x = -300 + n * 200; L = LEN[n]; c = COL[n];
        out.push(['cyl', segM(x, 800, 0, 0, -1, 0, 100, L), c]);
        out.push(['sph', sphM(x, 800, 0, 100, 100, 100), c]);
        out.push(['sph', sphM(x, 800 - L, 0, 100, 100, 100), c]);
      }
      return out;
    }
    function herbParts() {
      var out = [['cone', segM(0, 0, 0, 0, 1, 0, 300, 900), 0x6a6a3a]], j, a, cx, cz;
      for (j = 0; j < 3; j++) {
        a = j / 3 * PI2 + 0.5; cx = Math.cos(a); cz = Math.sin(a);
        out.push(['cone', segM(cx * 60, 60, cz * 60, Math.sin(0.2) * cx, Math.cos(0.2), Math.sin(0.2) * cz, 180, 800), j === 1 ? 0x7a6a40 : 0x5a5a34]);
      }
      return out;
    }
    function potParts() {
      return [
        ['sph', sphM(0, 266, 0, 380, 266, 380), 0xb06a3a],
        ['cyl', segM(0, 500, 0, 0, 1, 0, 390, 40), 0x8a6a3c],
        ['cyl', segM(0, 520, 0, 0, 1, 0, 35, 580), 0x8a6a3c]
      ];
    }
    function onionParts() {
      var pts = [[-220, 190, -60], [0, 190, 120], [220, 190, -60], [-110, 460, 40], [110, 460, 40], [0, 700, 0]];
      var cols = [0xc89a60, 0xa88450, 0x8a6a3c, 0xc89a60, 0xa88450, 0xc89a60], out = [], j;
      for (j = 0; j < pts.length; j++) out.push(['sph', sphM(pts[j][0], pts[j][1], pts[j][2], 190, 190, 190), cols[j]]);
      return out;
    }
    var CAT = [
      { h: 650, parts: lampParts },
      { h: 1400, parts: garlicParts },
      { h: 900, parts: salamiParts },
      { h: 950, parts: herbParts },
      { h: 1100, parts: potParts },
      { h: 900, parts: onionParts }
    ];

    /* placement: anchors along the course, alternating sides, lamps on half of the slots */
    var items = [], k = 0, a, s, slot, kind, body, placed, t, lat, x, z, sc, bottomY;
    var STEP = Math.max(3, Math.round(NP / 36)), rnd = prng(7404);
    function farOk(px, cy, pz) {
      var j, dx, dy, dz, it;
      for (j = 0; j < items.length; j++) {
        it = items[j];
        dx = it.x - px; dy = it.cy - cy; dz = it.z - pz;
        if (dx * dx + dy * dy + dz * dz < SEP * SEP) return false;
      }
      return true;
    }
    for (a = 5; a <= NP - 6 && items.length < MAX_ITEMS; a += STEP, k++) {
      slot = k % 4;
      s = slot % 2 ? 1 : -1;
      kind = slot < 2 ? 0 : 1 + (Math.floor(k / 4) % 5);
      body = CAT[kind];
      placed = null;
      for (t = 0; t < 4 && !placed; t++) {
        lat = LATS[(slot + t) % 4];
        x = PX[a] + s * RX[a] * lat; z = PZ[a] + s * RZ[a] * lat;
        sc = scan(x, z, REACH);
        if (sc.d < CLEAR_MIN || sc.d > MAX_D) continue;
        bottomY = Math.max(sc.highY + LOW_GAP, CEIL_Y - 9000);
        if (bottomY + body.h > CEIL_Y - CORD_STOP) continue;
        if (!farOk(x, bottomY + body.h / 2, z)) continue;
        placed = { a: a, x: x, z: z, bottomY: bottomY, body: body, yaw: rnd() * PI2, cy: bottomY + body.h / 2 };
      }
      if (placed) items.push(placed);
    }
    /* re-verify every accepted item; NOTHING may sit over the course */
    items = items.filter(function (it) {
      var sc2 = scan(it.x, it.z, REACH);
      return sc2.d >= CLEAR_MIN && it.bottomY >= sc2.highY + LOW_GAP && it.bottomY + it.body.h <= CEIL_Y - CORD_STOP;
    });
    if (!items.length) return null;

    /* collect part matrices into one bucket per primitive kind */
    var buckets = { box: [], cyl: [], cone: [], sph: [], bulb: [] };
    function put(kd, m, hex) { buckets[kd].push({ m: m, c: hex }); }
    var B = new T.Matrix4(), W = new T.Matrix4(), it, q, parts, top, rm, fx, fz;
    for (i = 0; i < items.length; i++) {
      it = items[i];
      B.makeRotationY(it.yaw);
      B.setPosition(it.x, it.bottomY, it.z);
      parts = it.body.parts();
      for (q = 0; q < parts.length; q++) {
        W.multiplyMatrices(B, parts[q][1]);
        put(parts[q][0], W.clone(), parts[q][2]);
      }
      /* cord from the top of the body up to just under the ceiling */
      top = it.bottomY + it.body.h;
      put('cyl', segM(it.x, top, it.z, 0, 1, 0, 14, CEIL_Y - CORD_STOP - top), 0x7a6a40);
      /* rafter stub along the local forward direction, top face touching the ceiling */
      fx = FX[it.a]; fz = FZ[it.a];
      rm = new T.Matrix4();
      rm.makeBasis(V(fx * RAFTER_L, 0, fz * RAFTER_L), V(0, RAFTER_H, 0), V(-fz * RAFTER_W, 0, fx * RAFTER_W));
      rm.setPosition(it.x, CEIL_Y - RAFTER_DROP, it.z);
      put('box', rm, 0x3a2a1e);
    }

    /* one InstancedMesh per primitive kind, all in one group */
    var group = new T.Group(), meshes = [], dead = false;
    var gBox = new T.BoxGeometry(1, 1, 1);
    var gCyl = new T.CylinderGeometry(1, 1, 1, 8); gCyl.translate(0, 0.5, 0);
    var gCone = new T.ConeGeometry(1, 1, 10); gCone.translate(0, 0.5, 0);
    var gSph = new T.SphereGeometry(1, 10, 7);
    var mat = new T.MeshLambertMaterial({ color: 0xffffff });
    var glowMat = new T.MeshBasicMaterial({ color: new T.Color(1.0, 0.7, 0.36), toneMapped: false });
    var tmpC = new T.Color();
    function makeMesh(geo, material, arr, colored) {
      if (!arr.length) return;
      var im = new T.InstancedMesh(geo, material, arr.length), n;
      for (n = 0; n < arr.length; n++) {
        im.setMatrixAt(n, arr[n].m);
        if (colored) { tmpC.setHex(arr[n].c); im.setColorAt(n, tmpC); }
      }
      im.instanceMatrix.needsUpdate = true;
      if (colored && im.instanceColor) im.instanceColor.needsUpdate = true;
      im.computeBoundingSphere();
      im.castShadow = false; im.receiveShadow = false;
      group.add(im); meshes.push(im);
    }
    makeMesh(gBox, mat, buckets.box, true);
    makeMesh(gCyl, mat, buckets.cyl, true);
    makeMesh(gCone, mat, buckets.cone, true);
    makeMesh(gSph, mat, buckets.sph, true);
    makeMesh(gSph, glowMat, buckets.bulb, false);
    ctx.add(group);

    /* lamp bulbs flicker; no geometry moves and nothing is allocated per frame */
    if (typeof ctx.addAnimated === 'function') {
      ctx.addAnimated(function (t2) {
        if (dead) return;
        var f = 1 + 0.04 * Math.sin(t2 * 11.3) + 0.03 * Math.sin(t2 * 27.1 + 0.7);
        glowMat.color.setRGB(1.0 * f, 0.7 * f, 0.36 * f);
      });
    }

    return function () {
      dead = true;
      try { if (group.parent) group.parent.remove(group); } catch (e) {}
      for (var n = 0; n < meshes.length; n++) { try { meshes[n].dispose(); } catch (e) {} }
      try { gBox.dispose(); } catch (e) {}
      try { gCyl.dispose(); } catch (e) {}
      try { gCone.dispose(); } catch (e) {}
      try { gSph.dispose(); } catch (e) {}
      try { mat.dispose(); } catch (e) {}
      try { glowMat.dispose(); } catch (e) {}
      meshes.length = 0; items.length = 0; buckets = null;
    };
  }
})();
