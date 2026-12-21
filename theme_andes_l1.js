/* ANDES DETAIL LAYER 1 - Apu Spirit Ruins: ten Inca ruin landmarks on the LEFT side of the course.
   Wraps the base 'andes' theme (theme_andes.js) and adds, per landmark, one stone set piece chosen from six recipes:
   andenes terraced hill, ushnu step pyramid, sun-gate wall, torreon round tower, colca storehouses, pillared plaza.
   Every landmark sits on a buried moss foundation mound. Gold and teal glows are HDR so bloom catches them.
   Clearance rules (players complained scenery blocked the track):
   - LEFT side only: sideOf(...) === -1 at the nearest course point.
   - Whole footprint between 2650 and 8200 horizontal units from the nearest course point:
     centre distance d >= 2500 + R + 150 and d + R <= 8200.
   - Base at the local course height minus 1750 (the terrain sits about 1500 below the course).
   - Ceiling = lowest course point within reach, minus 700. Scale S = min(1, avail / 900), so nothing rises above it.
   - Final safety net per piece: dropped if its centre is closer than 2500 + its reach to any course point, or if its top
     is above the ceiling. Reach is the half diagonal of its footprint; spheres (mound, glows) use their radius.
   - Landmarks are spaced at least R + otherR + 500 apart.
   Geometry: five InstancedMeshes shared by every landmark (box, cylinder, cone, blob, glow). Plain Mesh, Points,
   Sprite and Line are never used, so TrackClear.sweep() leaves the layer alone. No shadows, no textures, no animation,
   no per-frame work, no Math.random. Teardown removes and disposes everything this layer created. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'andes') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('andes l1', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var PI = Math.PI, K = 10, FAR = 8200, CLEAR = 2500, NEAR = 2650, EDGE = 150, DROP = 1750, CEIL_GAP = 700;
  var MIN_AVAIL = 400, TOP_H = 900, SPACING = 500, CEIL_REACH = 1500, MOUND = 0x34572a;
  var KB = 0, KC = 1, KK = 2, KBL = 3, KG = 4;
  var STONE = [0x6c7266, 0x5f6657, 0x787c6e, 0x566450, 0x686b60, 0x6f6d62];
  var MOSS = [0x2f7424, 0x52a032, 0x34572a];
  var THATCH = [0xd9a066, 0xa87a45];
  var GOLD = [2.0, 1.5, 0.3], TEAL = [0.3, 1.8, 1.5];

  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function pick(arr, rnd) { return arr[Math.floor(rnd() * arr.length)]; }
  /* piece constructors: x,y,z is the base centre (glows and mounds: the centre), sx/sy/sz the unscaled size */
  function box(x, y, z, w, h, d, c, ry) { return { k: KB, x: x, y: y, z: z, sx: w, sy: h, sz: d, ry: ry || 0, c: c }; }
  function cyl(x, y, z, r, h, c) { return { k: KC, x: x, y: y, z: z, sx: r, sy: h, sz: r, ry: 0, c: c }; }
  function cone(x, y, z, r, h, c) { return { k: KK, x: x, y: y, z: z, sx: r, sy: h, sz: r, ry: 0, c: c }; }
  function blob(x, y, z, sx, sy, sz, c) { return { k: KBL, x: x, y: y, z: z, sx: sx, sy: sy, sz: sz, ry: 0, c: c }; }
  function glow(x, y, z, r, c) { return { k: KG, x: x, y: y, z: z, sx: r, sy: r, sz: r, ry: 0, c: c }; }

  /* six recipes, local units before scaling; R is the unscaled footprint radius */
  var RECIPES = [
    /* 0. andenes terraced hill: seven stepped stone rings with moss caps, a small shrine and a gold flame on top */
    { R: 1500, make: function (rnd) {
      var out = [], t, r;
      for (t = 0; t <= 6; t++) {
        r = 1500 - t * 190;
        out.push(cyl(0, t * 110, 0, r, 110, pick(STONE, rnd)));
        out.push(cyl(0, t * 110 + 110, 0, r - 25, 14, pick(MOSS, rnd)));
      }
      out.push(box(0, 770, 0, 160, 100, 160, pick(STONE, rnd)));
      out.push(glow(0, 878, 0, 20, GOLD));
      return out;
    } },
    /* 1. ushnu step pyramid: five stone tiers, a front stair on each tier and a temple with a teal glow */
    { R: 1500, make: function (rnd) {
      var sides = [2100, 1700, 1300, 900, 560], out = [], t, s;
      for (t = 0; t < 5; t++) { s = sides[t]; out.push(box(0, t * 150, 0, s, 150, s, t % 2 ? 0x787c6e : 0x6c7266)); }
      for (t = 0; t < 5; t++) { s = sides[t]; out.push(box(0, t * 150, s / 2 + 60, 260, 150, 220, pick(STONE, rnd))); }
      out.push(box(-200, 750, -200, 60, 120, 60, pick(STONE, rnd)));
      out.push(box(200, 750, -200, 60, 120, 60, pick(STONE, rnd)));
      out.push(box(-200, 750, 200, 60, 120, 60, pick(STONE, rnd)));
      out.push(box(200, 750, 200, 60, 120, 60, pick(STONE, rnd)));
      out.push(box(0, 870, 0, 520, 28, 520, pick(STONE, rnd)));
      out.push(glow(0, 800, 0, 40, TEAL));
      return out;
    } },
    /* 2. sun-gate wall: nine wall segments with three gold-lit doorways, two end towers and a paved strip */
    { R: 1500, make: function (rnd) {
      var out = [], n, x;
      for (n = 0; n < 9; n++) {
        x = -1280 + n * 320;
        if (n === 2 || n === 4 || n === 6) {
          out.push(box(x, 430, 0, 340, 90, 200, pick(STONE, rnd)));
          out.push(glow(x, 200, 0, 55, GOLD));
          continue;
        }
        out.push(box(x, 0, 0, 320, 420 + rnd() * 100, 180, pick(STONE, rnd)));
      }
      out.push(cyl(-1290, 0, 0, 200, 700, pick(STONE, rnd)));
      out.push(cyl(1290, 0, 0, 200, 700, pick(STONE, rnd)));
      out.push(box(0, 0, 300, 2600, 20, 500, pick(STONE, rnd)));
      return out;
    } },
    /* 3. torreon round tower: a drum tower with a crown of merlons, a gold brazier and a curved outer wall */
    { R: 1350, make: function (rnd) {
      var out = [], k, a, th0 = PI / 2 + 55 * PI / 180, span = 250 * PI / 180;
      out.push(cyl(0, 0, 0, 420, 620, pick(STONE, rnd)));
      out.push(cyl(0, 620, 0, 460, 80, pick(STONE, rnd)));
      for (k = 0; k < 8; k++) {
        a = k / 8 * 2 * PI;
        out.push(box(Math.cos(a) * 430, 700, Math.sin(a) * 430, 110, 110, 110, pick(STONE, rnd), PI / 2 - a));
      }
      out.push(glow(0, 770, 0, 60, GOLD));
      for (k = 0; k < 14; k++) {
        a = th0 + k * span / 13;
        out.push(box(Math.cos(a) * 1200, 0, Math.sin(a) * 1200, 250, 220, 120, pick(STONE, rnd), -a - PI / 2));
      }
      return out;
    } },
    /* 4. colca storehouses: two rows of five round granaries with thatch roofs inside a low stone perimeter wall */
    { R: 1350, make: function (rnd) {
      var out = [], row, c, x, z;
      for (row = 0; row < 2; row++) {
        z = row ? 300 : -300;
        for (c = 0; c < 5; c++) {
          x = -960 + c * 480;
          out.push(cyl(x, 0, z, 190, 330, pick(STONE, rnd)));
          out.push(cone(x, 330, z, 235, 240, pick(THATCH, rnd)));
        }
      }
      out.push(box(0, 0, 650, 2500, 130, 90, pick(STONE, rnd)));
      out.push(box(0, 0, -650, 2500, 130, 90, pick(STONE, rnd)));
      out.push(box(1250, 0, 0, 90, 130, 1300, pick(STONE, rnd)));
      out.push(box(-1250, 0, 0, 90, 130, 1300, pick(STONE, rnd)));
      return out;
    } },
    /* 5. pillared plaza: a dark paved square with a four by four grid of broken pillars and a teal-lit central stela */
    { R: 1400, make: function (rnd) {
      var out = [], n, m, x, z;
      out.push(box(0, 0, 0, 1900, 24, 1900, 0x566450));
      for (n = 0; n < 4; n++) for (m = 0; m < 4; m++) {
        x = -630 + n * 420; z = -630 + m * 420;
        if (Math.abs(x) < 80 + 45 && Math.abs(z) < 60 + 45) continue;
        out.push(box(x, 24, z, 90, 200 + rnd() * 360, 90, pick(STONE, rnd)));
      }
      out.push(box(0, 24, 0, 160, 760, 120, pick(STONE, rnd)));
      out.push(glow(0, 800, 0, 45, TEAL));
      return out;
    } }
  ];

  /* footprint reach of a piece in unscaled units (spheres use their radius) */
  function reachOf(p) {
    if (p.k === KBL || p.k === KG) return Math.max(p.sx, p.sz);
    var fw = p.k === KB ? p.sx : 2 * p.sx, fd = p.k === KB ? p.sz : 2 * p.sz;
    return 0.5 * Math.sqrt(fw * fw + fd * fd);
  }

  function build(ctx) {
    if (!ctx.path || ctx.path.length < 8) return null;
    var T = ctx.THREE || window.THREE, PATH = ctx.path, PL = PATH.length;
    var group = new T.Group(), ims = [], geos = [], mats = [], k, j;
    ctx.add(group);

    function teardown() {
      try { if (group.parent) group.parent.remove(group); } catch (e) {}
      for (j = 0; j < ims.length; j++) { try { ims[j].dispose(); } catch (e) {} }
      for (j = 0; j < geos.length; j++) { try { geos[j].dispose(); } catch (e) {} }
      for (j = 0; j < mats.length; j++) { try { mats[j].dispose(); } catch (e) {} }
      ims.length = 0; geos.length = 0; mats.length = 0;
    }

    try {
      var rnd = prng(0xA11), PX = [], PY = [], PZ = [], NRX = [], NRZ = [], q, rl, r;
      for (q = 0; q < PL; q++) {
        PX[q] = PATH[q].p[0]; PY[q] = PATH[q].p[1]; PZ[q] = PATH[q].p[2];
        r = PATH[q].r; rl = Math.sqrt(r[0] * r[0] + r[2] * r[2]) || 1;
        NRX[q] = r[0] / rl; NRZ[q] = r[2] / rl;
      }

      /* nearest course point, and the lowest course point within reach (the nearest point always counts) */
      function scan(x, z, reach) {
        var best = 1e18, bi = 0, minY = 1e18, n, dx, dz, d, lim = reach * reach;
        for (n = 0; n < PL; n++) {
          dx = x - PX[n]; dz = z - PZ[n]; d = dx * dx + dz * dz;
          if (d < best) { best = d; bi = n; }
          if (d < lim && PY[n] < minY) minY = PY[n];
        }
        if (PY[bi] < minY) minY = PY[bi];
        return { d: Math.sqrt(best), i: bi, minY: minY };
      }
      /* -1 on the left of the course, +1 on the right, measured at course point i */
      function sideOf(x, z, i) { return ((x - PX[i]) * NRX[i] + (z - PZ[i]) * NRZ[i]) < 0 ? -1 : 1; }

      var buckets = [[], [], [], [], []], placed = [], M = new T.Matrix4(), P3 = new T.Vector3(), Q4 = new T.Quaternion(), S3 = new T.Vector3(), E = new T.Euler();

      function colourOf(c) {
        if (typeof c !== 'number') return c;
        var col = new T.Color(c), f = 0.85 + 0.25 * rnd();
        return [col.r * f, col.g * f, col.b * f];
      }

      for (k = 0; k < K; k++) {
        var rec = RECIPES[k % RECIPES.length], R = rec.R, local = rec.make(rnd), found = null, att, lat, pi, pt, cx, cz, sn, baseY, ceil, avail, ok, o, dx, dz;
        local.unshift(blob(0, -40, 0, R * 1.05, 320, R * 1.05, MOUND));

        var idx0 = Math.floor((k + 0.5) / K * PL), step = Math.max(1, Math.floor(PL / K / 5));
        for (att = 0; att < 10 && !found; att++) {
          pi = (idx0 + att * step) % PL; pt = PATH[pi];
          for (lat = NEAR + R; lat <= FAR - R && !found; lat += 300) {
            cx = pt.p[0] - NRX[pi] * lat; cz = pt.p[2] - NRZ[pi] * lat;
            sn = scan(cx, cz, CLEAR + R + CEIL_REACH);
            if (sn.d < NEAR + R || sn.d + R > FAR) continue;
            if (sideOf(cx, cz, sn.i) !== -1) continue;
            baseY = PY[sn.i] - DROP;
            ceil = sn.minY - CEIL_GAP;
            avail = ceil - baseY;
            if (avail < MIN_AVAIL) continue;
            ok = true;
            for (o = 0; o < placed.length; o++) {
              dx = cx - placed[o].x; dz = cz - placed[o].z;
              if (Math.sqrt(dx * dx + dz * dz) < R + placed[o].R + SPACING) { ok = false; break; }
            }
            if (!ok) continue;
            found = { x: cx, z: cz, i: sn.i, baseY: baseY, ceil: ceil, avail: avail };
          }
        }
        if (!found) continue;

        placed.push({ x: found.x, z: found.z, R: R });
        var S = Math.min(1, found.avail / TOP_H), yaw = Math.atan2(PX[found.i] - found.x, PZ[found.i] - found.z);
        var cY = Math.cos(yaw), sY = Math.sin(yaw), n;
        for (n = 0; n < local.length; n++) {
          var p = local[n], lx = p.x * S, lz = p.z * S;
          var wx = found.x + (lx * cY + lz * sY), wz = found.z + (-lx * sY + lz * cY), wy = found.baseY + p.y * S;
          /* final safety net: clear of every course point by 2500 plus reach, and under the ceiling */
          var reach = reachOf(p) * S;
          if (scan(wx, wz, 0).d < CLEAR + reach) continue;
          if (wy + p.sy * S > found.ceil) continue;
          S3.set(p.sx * S, p.sy * S, p.sz * S);
          P3.set(wx, wy, wz);
          E.set(0, yaw + p.ry, 0);
          Q4.setFromEuler(E);
          M.compose(P3, Q4, S3);
          buckets[p.k].push({ m: M.clone(), c: colourOf(p.c) });
        }
      }

      /* five shared instanced meshes, one per kind */
      var geoList = [
        new T.BoxGeometry(1, 1, 1),
        new T.CylinderGeometry(1, 1, 1, 10),
        new T.ConeGeometry(1, 1, 10),
        new T.IcosahedronGeometry(1, 1),
        new T.IcosahedronGeometry(1, 0)
      ];
      geoList[0].translate(0, 0.5, 0); geoList[1].translate(0, 0.5, 0); geoList[2].translate(0, 0.5, 0);
      var matList = [
        new T.MeshLambertMaterial({ color: 0xffffff, flatShading: true }),
        new T.MeshLambertMaterial({ color: 0xffffff, flatShading: true }),
        new T.MeshLambertMaterial({ color: 0xffffff, flatShading: true }),
        new T.MeshLambertMaterial({ color: 0xffffff, flatShading: true }),
        new T.MeshBasicMaterial({ color: 0xffffff, fog: false })
      ];
      for (j = 0; j < geoList.length; j++) { geos.push(geoList[j]); mats.push(matList[j]); }

      var tmp = new T.Color();
      for (k = 0; k < 5; k++) {
        var list2 = buckets[k];
        if (!list2.length) continue;
        var im = new T.InstancedMesh(geoList[k], matList[k], list2.length), c;
        for (j = 0; j < list2.length; j++) {
          im.setMatrixAt(j, list2[j].m);
          c = list2[j].c;
          tmp.setRGB(c[0], c[1], c[2]);
          im.setColorAt(j, tmp);
        }
        im.castShadow = false; im.receiveShadow = false; im.frustumCulled = false;
        im.instanceMatrix.needsUpdate = true;
        if (im.instanceColor) im.instanceColor.needsUpdate = true;
        group.add(im);
        ims.push(im);
      }
    } catch (e) {
      teardown();
      throw e;
    }

    return teardown;
  }
})();
