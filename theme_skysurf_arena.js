/* SKYSURF - arena layer: frames the whole course for any map. Final layer of the 'skysurf' pack. Wraps the base
   apply (theme_skysurf.js) and then adds, all computed from ctx.path on every apply, nothing per frame, every mesh
   tagged userData.arena = 1. Skysurf is an open sky world, so there are no walls and no ceiling:
   - FLOOR: one matte violet cloud-sea plane under the entire course at (lowest path y - 2500), sized to the path's
     XZ bounding box + 40000 margin so it fades into fog at the edges. Plain colour, no textures.
   - HORIZON RIDGES: one closed ring of low distant ridges around the course. The ring radius is the largest
     distance from the bounding-box centre to any path point + 20000, so EVERY path point is >= 20000 horizontal
     distance from the ridge line. Ridge crests sit just above the highest path point (fogged out at range), and the
     ridge base is the floor, so the ring never blocks the track ahead and reads as the horizon limit.
   Budget: 2 meshes, 2 draw calls added. Geometry and materials are disposed on theme teardown. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'skysurf') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('skysurf arena', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var FLOOR_DROP = 2500;      /* floor sits this far below the lowest path point */
  var FLOOR_MARGIN = 40000;   /* extra footprint beyond the path bounding box */
  var RIDGE_CLEAR = 20000;    /* minimum horizontal distance from any path point to the ridge ring */
  var RIDGE_SEG = 120;        /* segments around the ring */
  var RIDGE_MIN = 1800;       /* minimum ridge height above the highest path point */
  var RIDGE_VAR = 2600;       /* extra random ridge height variation */

  function build(ctx) {
    var T = ctx.THREE || window.THREE, path = ctx.path || [], NP = path.length;
    if (!T || NP < 2 || !ctx.add) return null;
    var minX = 1e30, maxX = -1e30, minY = 1e30, maxY = -1e30, minZ = 1e30, maxZ = -1e30, i;
    for (i = 0; i < NP; i++) {
      var p = path[i].p;
      if (p[0] < minX) minX = p[0]; if (p[0] > maxX) maxX = p[0];
      if (p[1] < minY) minY = p[1]; if (p[1] > maxY) maxY = p[1];
      if (p[2] < minZ) minZ = p[2]; if (p[2] > maxZ) maxZ = p[2];
    }
    var cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2;
    var FLOOR_Y = minY - FLOOR_DROP;
    var FW = (maxX - minX) + FLOOR_MARGIN, FD = (maxZ - minZ) + FLOOR_MARGIN;

    /* largest horizontal distance from the ring centre to any path point */
    var maxD = 0;
    for (i = 0; i < NP; i++) {
      var dx = path[i].p[0] - cx, dz = path[i].p[2] - cz, d = Math.sqrt(dx * dx + dz * dz);
      if (d > maxD) maxD = d;
    }
    var R = maxD + RIDGE_CLEAR;

    var objs = [], disp = [];
    function add(o) { o.userData.arena = 1; o.frustumCulled = false; objs.push(o); ctx.add(o); return o; }
    function keep(o) { disp.push(o); return o; }

    /* ---------- floor: matte violet cloud-sea under the whole course ---------- */
    var fgeo = keep(new T.PlaneGeometry(FW, FD));
    fgeo.rotateX(-Math.PI / 2);
    var fmat = keep(new T.MeshStandardMaterial({ color: 0x8c7aa8, roughness: 1, metalness: 0, envMapIntensity: 0.3 }));
    var floor = new T.Mesh(fgeo, fmat);
    floor.position.set(cx, FLOOR_Y, cz);
    add(floor);

    /* ---------- horizon ridges: one closed ring, merged into one non-indexed mesh ---------- */
    var seed = 1337, rnd = function () { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    var phA = rnd() * 6.28, phB = rnd() * 6.28, phC = rnd() * 6.28;
    var crest = [], k, a;
    for (k = 0; k <= RIDGE_SEG; k++) {
      a = (k % RIDGE_SEG) / RIDGE_SEG * Math.PI * 2;
      var n = 0.5 + 0.3 * Math.sin(a * 3 + phA) + 0.2 * Math.sin(a * 7 + phB) + 0.1 * Math.sin(a * 13 + phC);
      n = Math.max(0, Math.min(1, n + (rnd() - 0.5) * 0.25));
      crest.push({ a: a, y: maxY + RIDGE_MIN + n * RIDGE_VAR });
    }
    var pos = [], col = [], nrm = [];
    var low = [0.36, 0.29, 0.5], high = [0.72, 0.55, 0.66];
    for (k = 0; k < RIDGE_SEG; k++) {
      var c0 = crest[k], c1 = crest[k + 1];
      var ca0 = Math.cos(c0.a), sa0 = Math.sin(c0.a), ca1 = Math.cos(c1.a), sa1 = Math.sin(c1.a);
      var x0 = cx + ca0 * R, z0 = cz + sa0 * R, x1 = cx + ca1 * R, z1 = cz + sa1 * R;
      var mid = (c0.a + c1.a) / 2, nx = Math.cos(mid), nz = Math.sin(mid), ny = 0.35;
      var nl = Math.sqrt(nx * nx + ny * ny + nz * nz); nx /= nl; ny /= nl; nz /= nl;
      /* two triangles per segment: foot0, foot1, crest1 / foot0, crest1, crest0 */
      var v = [
        [x0, FLOOR_Y, z0, low], [x1, FLOOR_Y, z1, low], [x1, c1.y, z1, high],
        [x0, FLOOR_Y, z0, low], [x1, c1.y, z1, high], [x0, c0.y, z0, high]
      ];
      for (var q = 0; q < 6; q++) {
        pos.push(v[q][0], v[q][1], v[q][2]);
        nrm.push(nx, ny, nz);
        col.push(v[q][3][0], v[q][3][1], v[q][3][2]);
      }
    }
    var rg = keep(new T.BufferGeometry());
    rg.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    rg.setAttribute('normal', new T.Float32BufferAttribute(nrm, 3));
    rg.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    var rmat = keep(new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, envMapIntensity: 0.2, side: T.DoubleSide }));
    add(new T.Mesh(rg, rmat));

    return function () {
      objs.forEach(function (o) { try { if (o.parent) o.parent.remove(o); } catch (e) {} });
      disp.forEach(function (o) { try { o.dispose(); } catch (e) {} });
      objs.length = 0; disp.length = 0;
    };
  }
})();
