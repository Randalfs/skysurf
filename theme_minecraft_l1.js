/* MINECRAFT - far skyline ring (detail layer 1). Wraps the 'minecraft' theme (theme_minecraft.js) and adds a 360-degree
   ring of huge stepped block massifs far outside everything else. Every block sits at least 27000 units from every
   course point (ZONE, enforced by a safety filter). Each massif is 4-6 stacked tiers (grass base, stone middle,
   snow or grey top; 15% sandstone mesas with a flat top) plus 1-2 shoulder peaks. The outer back ring is taller and
   hazier. Tops are capped 700 units under the lowest course point within reach, so nothing rises into the flight space.
   All blocks are axis-aligned boxes in ONE InstancedMesh (one draw call, one geometry, one material, no shadows).
   fog:false on the material, so the atmospheric haze is baked into the instance colours. Layout is seeded (never
   Math.random, never ctx.rnd), so every multiplayer client builds the same ring. No per-frame code; teardown removes
   and disposes everything. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'minecraft') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('minecraft l1', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  /* scales brightness under the theme's strong sun: the material colour multiplies every instance colour */
  var TUNE = 0x8c8c8c;
  /* fog / sky colour that the haze mixes distant blocks toward (fog is off for this material) */
  var SKY = [0x99, 0xc9, 0xff];
  var ZONE = 27000;          /* nothing in this layer may be closer than this to any course point */
  var FRONT_RAYS = 72, BACK_RAYS = 36;
  var RAY_START = 15000, RAY_STEP = 1000, RAY_EXTRA = 50000;
  var BOTTOM_DROP = 500;     /* block bottoms sit this far under the floor */
  var FLOOR_DROP = 2500;     /* floor sits this far below the lowest course point (same as the arena layer) */
  var CEIL_GAP = 700;        /* tops stay this far under the lowest course point within reach */
  var REACH = 60000;         /* course points within this distance of a massif count as "within reach" */
  var MIN_H = 1500;          /* skip a massif whose capped height would be shorter than this */
  var SEED = 7741;
  var GREENS = [0x4f7d3e, 0x5e6e5a];
  var STONES = [0x6b7585, 0x7d8794, 0x8e96a3];
  var SNOW = 0xf6f9ff, GREY_TOP = 0x9aa7b8;
  var MESA = [0xe0d096, 0xc8b680, 0xb5622e];

  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function clamp8(v) { return v < 0 ? 0 : (v > 255 ? 255 : Math.round(v)); }

  function build(ctx) {
    var T = ctx.THREE || window.THREE, path = ctx.path;
    if (!T || !path || path.length < 8 || !ctx.add) return null;
    var NP = path.length, PX = new Float64Array(NP), PY = new Float64Array(NP), PZ = new Float64Array(NP);
    var minX = 1e30, maxX = -1e30, minY = 1e30, minZ = 1e30, maxZ = -1e30, i;
    for (i = 0; i < NP; i++) {
      PX[i] = path[i].p[0]; PY[i] = path[i].p[1]; PZ[i] = path[i].p[2];
      if (PX[i] < minX) minX = PX[i]; if (PX[i] > maxX) maxX = PX[i];
      if (PZ[i] < minZ) minZ = PZ[i]; if (PZ[i] > maxZ) maxZ = PZ[i];
      if (PY[i] < minY) minY = PY[i];
    }
    var FLOOR_Y = minY - FLOOR_DROP, BOTTOM = FLOOR_Y - BOTTOM_DROP;
    var CX = (minX + maxX) / 2, CZ = (minZ + maxZ) / 2;
    var HALF_DIAG = Math.hypot(maxX - minX, maxZ - minZ) / 2;
    var rnd = prng(SEED), boxes = [];

    /* nearest course point (horizontal distance and index), scanning every point */
    function near(x, z) {
      var best = 1e30, bi = 0, q, dx, dz, d;
      for (q = 0; q < NP; q++) { dx = x - PX[q]; dz = z - PZ[q]; d = dx * dx + dz * dz; if (d < best) { best = d; bi = q; } }
      return { d: Math.sqrt(best), i: bi };
    }
    /* lowest course height among points within reach of (x,z); falls back to the global lowest point */
    function lowWithin(x, z, reach) {
      var lim = reach * reach, m = 1e30, q, dx, dz;
      for (q = 0; q < NP; q++) { dx = x - PX[q]; dz = z - PZ[q]; if (dx * dx + dz * dz < lim && PY[q] < m) m = PY[q]; }
      return m === 1e30 ? minY : m;
    }
    /* per-box brightness jitter (+-4%), then haze toward the sky colour by t */
    function shade(hex, t) {
      var k = 1 + (rnd() * 2 - 1) * 0.04;
      var r = clamp8(((hex >> 16) & 255) * k), g = clamp8(((hex >> 8) & 255) * k), b = clamp8((hex & 255) * k);
      r = clamp8(r + (SKY[0] - r) * t); g = clamp8(g + (SKY[1] - g) * t); b = clamp8(b + (SKY[2] - b) * t);
      return (r << 16) | (g << 8) | b;
    }
    function tierHex(j, n, green, snow) {
      if (j === 0) return green;
      if (j === n - 1) return snow ? SNOW : GREY_TOP;
      return STONES[Math.min(j - 1, 2)];
    }
    function tierHaze(j, n, back) {
      var t;
      if (j === 0) t = 0.80;
      else if (j === n - 1) t = 0.50;
      else t = [0.68, 0.62, 0.56][Math.min(j - 1, 2)];
      if (back) t += 0.12;
      return Math.min(t, 0.92);
    }
    /* one tier: a box from the common bottom up to its own top (boxes nest), offset sideways by up to 0.12 of w0 */
    function addBox(cx, cz, ox, oz, hw, bottom, top, hex, t) {
      var h = top - bottom;
      boxes.push([cx + ox, bottom + h / 2, cz + oz, 2 * hw, h, 2 * hw, shade(hex, t)]);
    }

    /* one massif centred at c (c.x, c.z, c.n = nearest path index), footprint w0, radius R */
    function massif(c, w0, R, back) {
      var mesa = rnd() < 0.15, n = mesa ? 3 : 4 + Math.floor(rnd() * 3), j, low, peak, top, H, snow, green;
      low = lowWithin(c.x, c.z, REACH + R);
      peak = PY[c.n] + (back ? 6000 + rnd() * 8000 : 2500 + rnd() * 6500);
      top = Math.min(peak, low - CEIL_GAP);
      H = top - BOTTOM;
      if (H < MIN_H) return;
      snow = top > PY[c.n] + 5000;
      green = GREENS[rnd() < 0.5 ? 0 : 1];
      for (j = 0; j < n; j++) {
        var tTop, hw, ox, oz, hex;
        if (mesa) tTop = BOTTOM + H * (j + 1) / n;
        else tTop = j === 0 ? BOTTOM + 0.45 * H : BOTTOM + 0.45 * H + j * 0.55 * H / (n - 1);
        hw = mesa ? w0 * (1 - j * 0.06) : w0 * (1 - j * 0.17 + (rnd() - 0.5) * 0.06);
        ox = (rnd() * 2 - 1) * 0.12 * w0; oz = (rnd() * 2 - 1) * 0.12 * w0;
        hex = mesa ? MESA[j] : tierHex(j, n, green, snow);
        addBox(c.x, c.z, ox, oz, hw, BOTTOM, tTop, hex, tierHaze(j, n, back));
      }
      if (mesa) return;
      /* 1-2 shoulder peaks: 2-tier mini massifs at 60% of the height, 0.8 of w0 sideways, still inside R */
      var ns = 1 + Math.floor(rnd() * 2), s, sa, sx, sz, mt, mSnow, m0, m1;
      for (s = 0; s < ns; s++) {
        sa = rnd() * 2 * Math.PI;
        sx = c.x + Math.cos(sa) * 0.8 * w0; sz = c.z + Math.sin(sa) * 0.8 * w0;
        mt = BOTTOM + 0.6 * H;
        mSnow = mt > PY[c.n] + 5000;
        m0 = BOTTOM + 0.45 * (mt - BOTTOM); m1 = mt;
        addBox(sx, sz, (rnd() * 2 - 1) * 0.12 * w0, (rnd() * 2 - 1) * 0.12 * w0, 0.4 * w0, BOTTOM, m0,
          tierHex(0, 2, green, mSnow), tierHaze(0, 2, back));
        addBox(sx, sz, (rnd() * 2 - 1) * 0.12 * w0, (rnd() * 2 - 1) * 0.12 * w0, 0.25 * w0, BOTTOM, m1,
          tierHex(1, 2, green, mSnow), tierHaze(1, 2, back));
      }
    }

    /* march outward from the track centre along a ray until a point is far enough from the course */
    function cast(a, need) {
      var dx = Math.cos(a), dz = Math.sin(a), r, x, z, s, lim = HALF_DIAG + RAY_EXTRA;
      for (r = RAY_START; r <= lim; r += RAY_STEP) {
        x = CX + dx * r; z = CZ + dz * r;
        s = near(x, z);
        if (s.d >= need) return { x: x, z: z, n: s.i };
      }
      return null;
    }
    function ringOf(count, back) {
      var k, a, w0, R, c;
      for (k = 0; k < count; k++) {
        a = (k + 0.5 * rnd()) / count * 2 * Math.PI;
        w0 = 3200 + rnd() * 2200;
        R = w0 * 1.65;
        c = cast(a, back ? 33000 + R : ZONE + R + 500);
        if (c) massif(c, w0, R, back);
      }
    }
    ringOf(FRONT_RAYS, false);
    ringOf(BACK_RAYS, true);

    /* safety filter: drop any block that comes within the zone of a course point */
    var kept = [], b;
    for (i = 0; i < boxes.length; i++) {
      b = boxes[i];
      if (near(b[0], b[2]).d - 0.5 * Math.hypot(b[3], b[5]) >= ZONE) kept.push(b);
    }
    boxes = null;
    if (!kept.length) return null;

    var geo = new T.BoxGeometry(1, 1, 1);
    var mat = new T.MeshLambertMaterial({ color: TUNE, fog: false });
    var mesh = new T.InstancedMesh(geo, mat, kept.length);
    var M = new T.Matrix4(), C = new T.Color();
    for (i = 0; i < kept.length; i++) {
      b = kept[i];
      M.makeScale(b[3], b[4], b[5]);
      M.setPosition(b[0], b[1], b[2]);
      mesh.setMatrixAt(i, M);
      C.setHex(b[6]);
      mesh.setColorAt(i, C);
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.castShadow = false; mesh.receiveShadow = false; mesh.frustumCulled = false;
    var group = new T.Group();
    group.name = 'minecraft_l1';
    group.add(mesh);
    ctx.add(group);

    return function () {
      try { if (group.parent) group.parent.remove(group); } catch (e) {}
      try { geo.dispose(); } catch (e) {}
      try { mat.dispose(); } catch (e) {}
      try { mesh.dispose(); } catch (e) {}
    };
  }
})();
