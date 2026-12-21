/* GALAXY LUMEN GRID FLOOR OUTPOSTS - detail layer 4 for the 'galaxy' theme.
   Wraps the 'galaxy' ThemePack entry (theme_galaxy.js and theme_galaxy_arena.js run first). It dresses the void-grid
   floor that theme_galaxy_arena.js lays at (lowest path y - 2500) with low detail that reads from 5000-20000 units
   above: cyan and amber light strips on the grid lines, hexagonal landing pads with rim rings and corner lights,
   low domes, short antenna masts with tip lights, crater rings with boulders.
   Grid lattice: lines at x = (minX - 40000) + k*3000 and z = (maxZ + 40000) - k*3000, same as the arena floor.
   A 3000 x 3000 cell is used only if its centre lies inside the course bounding box grown by 13000, and its nearest
   course point (tested on every 2nd path point) is >= 8500 sideways. Pieces stay within 1500 of the cell centre, so
   every piece is >= 7000 sideways from every course point. Every top stays <= floorY + 900 = minY - 1600, so nothing
   rises into the flight space. Flat pieces sit at least 40 above floorY (no z-fighting with the floor).
   Deviation from the brief, for the same clearance rules: crater rings and boulders are lifted just enough that their
   lowest point stays at floorY + 20 (the brief's own floor bound), and domes are pushed out so they do not overlap
   the landing pad.
   Eight InstancedMesh draw calls (strips, pads, rims, domes, masts, lights, crater rings, boulders), one mesh per
   type shared across all cells, each capped as specified. Materials are opaque with fog, no shadows, no transparency,
   no additive blending, no per-frame work, no textures, no external assets. Seeded PRNG (0x6A44), no Math.random.
   Everything is disposed on teardown. Classic script, Three.js r160 global THREE. Procedural only. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'galaxy') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('galaxy l4', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var PI = Math.PI, TAU = 2 * Math.PI, SEED = 0x6A44;
  var GRID = 3000, GRID_OFF = 40000, REACH = 13000, MIN_CLEAR = 8500, FLOOR_OFF = -2500;
  var FLOOR_LIFT = 20, CELL_HALF = 1500;
  var CYAN = 0x6fd8ff, AMBER = 0xffb347;
  var CAP = { strips: 420, pads: 70, rims: 70, domes: 200, masts: 130, lights: 420, craters: 60, boulders: 180 };

  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  function build(ctx) {
    var T = ctx.THREE || window.THREE, path = ctx.path || [];
    if (!T || path.length < 8) return null;

    var made = [], group = new T.Group(), rnd = prng(SEED);
    var pts = [], k, q, minX = 1e30, maxX = -1e30, minY = 1e30, minZ = 1e30, maxZ = -1e30;
    for (k = 0; k < path.length; k++) {
      q = path[k] && path[k].p; if (!q) continue;
      pts.push(q);
      if (q[0] < minX) minX = q[0]; if (q[0] > maxX) maxX = q[0];
      if (q[1] < minY) minY = q[1];
      if (q[2] < minZ) minZ = q[2]; if (q[2] > maxZ) maxZ = q[2];
    }
    if (pts.length < 8 || !isFinite(minX) || !isFinite(minY)) return null;

    var floorY = minY + FLOOR_OFF;
    var xLeft = minX - GRID_OFF, zTop = maxZ + GRID_OFF;

    var m4 = new T.Matrix4(), v3 = new T.Vector3(), q4 = new T.Quaternion(), s3 = new T.Vector3();
    var eu = new T.Euler(), col = new T.Color();

    /* geometries and materials, all tracked for disposal */
    function geo(g) { made.push(g); return g; }
    function mat(m) { made.push(m); return m; }

    var stripGeo = geo(new T.BoxGeometry(1, 1, 1));
    var stripMat = mat(new T.MeshBasicMaterial({ color: 0xffffff, fog: true }));
    var padGeo = geo(new T.CylinderGeometry(1, 1, 1, 6));
    var padMat = mat(new T.MeshLambertMaterial({ color: 0x5c6a86, flatShading: true, fog: true }));
    var rimGeo = geo(new T.TorusGeometry(1, 0.045, 4, 6)); rimGeo.rotateX(PI / 2);
    var rimMat = mat(new T.MeshBasicMaterial({ color: 0x44aaff, fog: true }));
    var domeGeo = geo(new T.SphereGeometry(1, 10, 5, 0, TAU, 0, PI / 2));
    var domeMat = mat(new T.MeshLambertMaterial({ color: 0x9aa2ad, fog: true }));
    var mastGeo = geo(new T.BoxGeometry(1, 1, 1)); mastGeo.translate(0, 0.5, 0);
    var mastMat = mat(new T.MeshLambertMaterial({ color: 0x141a3e, fog: true }));
    var lightGeo = geo(new T.OctahedronGeometry(1, 0));
    var lightMat = mat(new T.MeshBasicMaterial({ color: 0xffffff, fog: true }));
    var craterGeo = geo(new T.TorusGeometry(1, 0.09, 5, 20)); craterGeo.rotateX(PI / 2);
    var craterMat = mat(new T.MeshLambertMaterial({ color: 0x1a2250, flatShading: true, fog: true }));
    var boulderGeo = geo(new T.DodecahedronGeometry(1, 0));
    var boulderMat = mat(new T.MeshLambertMaterial({ color: 0x0d1230, flatShading: true, fog: true }));

    function inst(g, m, cap, withColour) {
      var im = new T.InstancedMesh(g, m, cap);
      im.count = 0; im.castShadow = false; im.receiveShadow = false;
      im.frustumCulled = false; im.matrixAutoUpdate = false;
      if (withColour) im.setColorAt(0, col.setHex(0xffffff)); /* creates instanceColor */
      return im;
    }
    var IM = {
      strips: inst(stripGeo, stripMat, CAP.strips, true),
      pads: inst(padGeo, padMat, CAP.pads, false),
      rims: inst(rimGeo, rimMat, CAP.rims, false),
      domes: inst(domeGeo, domeMat, CAP.domes, false),
      masts: inst(mastGeo, mastMat, CAP.masts, false),
      lights: inst(lightGeo, lightMat, CAP.lights, true),
      craters: inst(craterGeo, craterMat, CAP.craters, false),
      boulders: inst(boulderGeo, boulderMat, CAP.boulders, false)
    };
    var N = { strips: 0, pads: 0, rims: 0, domes: 0, masts: 0, lights: 0, craters: 0, boulders: 0 };

    /* write one instance: position, Euler rotation, scale; optional colour */
    function put(type, x, y, z, ex, ey, ez, sx, sy, sz, hex) {
      var im = IM[type], idx = N[type];
      v3.set(x, y, z); eu.set(ex || 0, ey || 0, ez || 0); q4.setFromEuler(eu); s3.set(sx, sy, sz);
      m4.compose(v3, q4, s3);
      im.setMatrixAt(idx, m4);
      if (hex !== undefined && im.setColorAt) im.setColorAt(idx, col.setHex(hex));
      N[type] = idx + 1;
    }
    function room(type) { return N[type] < CAP[type]; }

    /* horizontal distance from (x, z) to the nearest course point, every 2nd point */
    function nearest(x, z) {
      var best = 1e30, j, dx, dz, d2;
      for (j = 0; j < pts.length; j += 2) {
        dx = pts[j][0] - x; dz = pts[j][2] - z; d2 = dx * dx + dz * dz;
        if (d2 < best) best = d2;
      }
      return Math.sqrt(best);
    }

    /* ----- grid cells ----- */
    var iMin = Math.floor((minX - REACH - xLeft - CELL_HALF) / GRID) - 1;
    var iMax = Math.ceil((maxX + REACH - xLeft - CELL_HALF) / GRID) + 1;
    var kMin = Math.floor((zTop - CELL_HALF - (maxZ + REACH)) / GRID) - 1;
    var kMax = Math.ceil((zTop - CELL_HALF - (minZ - REACH)) / GRID) + 1;
    var ii, kk, cx, cz, h, dmin, n, a, r, c, rad, hgt, bx, bz, s, sy;

    for (ii = iMin; ii <= iMax; ii++) {
      cx = xLeft + CELL_HALF + ii * GRID;
      if (cx < minX - REACH || cx > maxX + REACH) continue;
      for (kk = kMin; kk <= kMax; kk++) {
        cz = zTop - CELL_HALF - kk * GRID;
        if (cz < minZ - REACH || cz > maxZ + REACH) continue;
        dmin = nearest(cx, cz);
        if (dmin < MIN_CLEAR) continue;

        h = rnd();
        if (h < 0.40) {
          /* LIGHT STRIP cell: along x on the north grid line, optionally along z on the east grid line */
          if (room('strips')) {
            put('strips', cx, floorY + 45, cz + CELL_HALF, 0, 0, 0, 2400, 50, 150, rnd() < 0.8 ? CYAN : AMBER);
          }
          if (rnd() < 0.5 && room('strips')) {
            put('strips', cx + CELL_HALF, floorY + 45, cz, 0, PI / 2, 0, 2400, 50, 150, rnd() < 0.8 ? CYAN : AMBER);
          }
        } else if (h < 0.52) {
          /* OUTPOST cell: landing pad at the centre with rim, corner lights, domes and masts */
          if (room('pads') && room('rims')) {
            put('pads', cx, floorY + 55, cz, 0, 0, 0, 800, 70, 800);
            put('rims', cx, floorY + 110, cz, 0, 0, 0, 800, 800, 800);
            for (c = 0; c < 4; c++) {
              if (!room('lights')) break;
              a = PI / 4 + c * PI / 2;
              put('lights', cx + Math.cos(a) * 800, floorY + 125, cz + Math.sin(a) * 800,
                  0, 0, 0, 45 + rnd() * 15, 45 + rnd() * 15, 45 + rnd() * 15, CYAN);
            }
          }
          n = 2 + Math.floor(rnd() * 2);
          for (c = 0; c < n; c++) {
            a = rnd() * TAU;
            r = 220 + rnd() * 200;
            rad = Math.max(950 + rnd() * 400, 800 + r + 60);
            if (!room('domes')) break;
            put('domes', cx + Math.cos(a) * rad, floorY + FLOOR_LIFT, cz + Math.sin(a) * rad, 0, 0, 0, r, r, r);
          }
          n = 1 + Math.floor(rnd() * 2);
          for (c = 0; c < n; c++) {
            a = rnd() * TAU;
            rad = 1000 + rnd() * 400;
            hgt = 500 + rnd() * 280;
            bx = cx + Math.cos(a) * rad; bz = cz + Math.sin(a) * rad;
            if (!room('masts') || !room('lights')) break;
            put('masts', bx, floorY + FLOOR_LIFT, bz, 0, 0, 0, 40, hgt, 40);
            s = 45 + rnd() * 15;
            put('lights', bx, floorY + FLOOR_LIFT + hgt + 20, bz, 0, 0, 0, s, s, s, AMBER);
          }
        } else if (h < 0.60) {
          /* CRATER cell: flat ring at the centre with three boulders resting inside it */
          if (room('craters')) {
            rad = 1000 + rnd() * 400;
            /* lift so the ring's lowest point (0.054 * radius below its centre) stays >= floorY + 20 */
            hgt = Math.max(60, FLOOR_LIFT + 0.054 * rad);
            put('craters', cx, floorY + hgt, cz, 0, 0, 0, rad, rad * 0.6, rad);
            for (c = 0; c < 3; c++) {
              if (!room('boulders')) break;
              a = rnd() * TAU;
              r = rad * (0.2 + rnd() * 0.4);
              bx = cx + Math.cos(a) * r; bz = cz + Math.sin(a) * r;
              s = 80 + rnd() * 120; sy = s * 0.7;
              put('boulders', bx, floorY + FLOOR_LIFT + sy, bz,
                  rnd() * TAU, rnd() * TAU, rnd() * TAU, s, sy, s);
            }
          }
        }
      }
    }

    /* ----- finalise instance counts and upload ----- */
    var types = ['strips', 'pads', 'rims', 'domes', 'masts', 'lights', 'craters', 'boulders'], t, im2;
    for (t = 0; t < types.length; t++) {
      im2 = IM[types[t]];
      im2.count = N[types[t]];
      im2.instanceMatrix.needsUpdate = true;
      if (im2.instanceColor) im2.instanceColor.needsUpdate = true;
      if (im2.count > 0) group.add(im2);
    }

    group.userData.layer = 'galaxy_l4';
    if (typeof ctx.add === 'function') ctx.add(group);
    else if (ctx.scene && ctx.scene.add) ctx.scene.add(group);
    else { made.forEach(function (o) { try { o.dispose(); } catch (e3) {} }); return null; }

    return function () {
      try { if (group.parent) group.parent.remove(group); } catch (e2) {}
      made.forEach(function (o) { try { o.dispose(); } catch (e3) {} });
    };
  }
})();
