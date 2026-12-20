/* COASTAL CLIFFS - arena layer: a floor and horizon limits that frame the whole course for any map.
   Wraps the 'coast' chain (theme_coast.js and layers 1-11) and runs after it. Everything is computed from ctx.path
   on every apply, so long, short, deep or flat maps all get bounds:
   - FLOOR: one large matte deep-sea plane under the whole course at (lowest path y - 2500), sized to the path
     bounding box plus a 66000 margin (33000 each side, past the outer ridge row). Colour only, fog-friendly, one draw call.
   - HORIZON LIMITS: this is an open outdoor theme, so instead of walls there are two distant rows of low-poly
     terrain ridges (headland bands) on both sides of the course, at 22000 and 31000 lateral from the centre line.
     Each ridge sample is dropped unless it is at least 20000 from every path point, so nothing sits near or
     across the racing line. Ridge tops rise above the highest path point, so the far edge reads as a horizon.
   - No ceiling: the theme is open sky.
   Draw calls added: 2 (floor plus one merged ridge geometry). No per-frame work, no transparency, no shadows.
   Every mesh has userData.arena = 1. Fog applies because the materials are standard materials with fog on. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null;
  for (var i = 0; i < list.length; i++) if (list[i].id === 'coast') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d0 = orig.call(this, ctx), d1 = null;
    try { d1 = build(ctx); } catch (e) { console.error('coast arena', e); }
    return function () {
      try { if (typeof d0 === 'function') d0(); } catch (e) {}
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
    };
  };

  var FLOOR_DROP = 2500;      /* floor sits this far below the lowest path point */
  var FLOOR_MARGIN = 66000;   /* extra size around the path bounding box: must cover the outer ridge row (31000 lateral) on both sides, so ridge bases never hang over the edge of the floor */
  var RIDGE_MIN = 20000;      /* horizon limits stay at least this far from every path point (XZ) */
  var ROWS = [                /* lateral distance from the centre line, and height multiplier */
    { L: 22000, hMul: 1.0 },
    { L: 31000, hMul: 1.6 }
  ];

  function hash(n) { var f = Math.sin(n * 127.1 + 311.7) * 43758.5453; return f - Math.floor(f); }

  function build(ctx) {
    var T = ctx.THREE || window.THREE, AR = ctx.path || [], PL = AR.length;
    if (!T || PL < 8 || !ctx.scene) return null;
    var add = function (o) { if (ctx.add) ctx.add(o); else ctx.scene.add(o); };

    /* path bounds, computed from this apply's path */
    var minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity, i, p;
    for (i = 0; i < PL; i++) {
      p = AR[i].p;
      if (p[0] < minX) minX = p[0]; if (p[0] > maxX) maxX = p[0];
      if (p[1] < minY) minY = p[1]; if (p[1] > maxY) maxY = p[1];
      if (p[2] < minZ) minZ = p[2]; if (p[2] > maxZ) maxZ = p[2];
    }
    var floorY = minY - FLOOR_DROP;
    var geos = [], mats = [], meshes = [];

    /* ---------- floor: one big matte plane under the whole course */
    var fGeo = new T.PlaneGeometry((maxX - minX) + FLOOR_MARGIN, (maxZ - minZ) + FLOOR_MARGIN);
    fGeo.rotateX(-Math.PI / 2);
    var fMat = new T.MeshStandardMaterial({ color: 0x0c4a6e, roughness: 1, metalness: 0, envMapIntensity: 0.3 });
    var floor = new T.Mesh(fGeo, fMat);
    floor.position.set((minX + maxX) / 2, floorY, (minZ + maxZ) / 2);
    floor.receiveShadow = false; floor.castShadow = false;
    floor.userData.arena = 1;
    geos.push(fGeo); mats.push(fMat); meshes.push(floor);
    add(floor);

    /* ---------- horizon limits: two merged rows of ridge strips on both sides, checked against every path point */
    var pos = [], ridgeTop = maxY + 2500;
    var STRIDE = Math.max(1, Math.floor(PL / 360));
    var ri, sd, k, j, s, n;
    for (ri = 0; ri < ROWS.length; ri++) {
      var L = ROWS[ri].L, hMul = ROWS[ri].hMul;
      for (sd = -1; sd <= 1; sd += 2) {
        var samples = [];
        for (i = 0; i < PL; i += STRIDE) {
          var q = AR[i], rx = q.r[0], rz = q.r[2], rl = Math.sqrt(rx * rx + rz * rz);
          if (rl < 1e-6) { samples.push(null); continue; }
          var x = q.p[0] + rx / rl * sd * L, z = q.p[2] + rz / rl * sd * L, ok = true;
          for (j = 0; j < PL; j++) {
            var dx = AR[j].p[0] - x, dz = AR[j].p[2] - z;
            if (dx * dx + dz * dz < RIDGE_MIN * RIDGE_MIN) { ok = false; break; }
          }
          if (!ok) { samples.push(null); continue; }
          k = samples.length;
          var top = ridgeTop + hMul * (2500 + 6000 * hash(k * 7.13 + ri * 3.7 + sd * 1.9));
          samples.push({ x: x, z: z, t: top });
        }
        for (s = 0; s + 1 < samples.length; s++) {
          var a = samples[s], b = samples[s + 1];
          if (!a || !b) continue;
          /* two triangles per strip: base to top, facing the course */
          pos.push(a.x, floorY, a.z,  b.x, floorY, b.z,  b.x, b.t, b.z);
          pos.push(a.x, floorY, a.z,  b.x, b.t, b.z,  a.x, a.t, a.z);
        }
      }
    }
    if (pos.length) {
      var rGeo = new T.BufferGeometry();
      rGeo.setAttribute('position', new T.BufferAttribute(new Float32Array(pos), 3));
      rGeo.computeVertexNormals();
      var rMat = new T.MeshStandardMaterial({ color: 0x5d8c9a, roughness: 0.95, metalness: 0, flatShading: true, side: T.DoubleSide, envMapIntensity: 0.4 });
      var ridges = new T.Mesh(rGeo, rMat);
      ridges.receiveShadow = false; ridges.castShadow = false;
      ridges.userData.arena = 1;
      geos.push(rGeo); mats.push(rMat); meshes.push(ridges);
      add(ridges);
    }

    return function () {
      for (var m = 0; m < meshes.length; m++) { try { if (meshes[m].parent) meshes[m].parent.remove(meshes[m]); } catch (e) {} }
      for (var g = 0; g < geos.length; g++) { try { geos[g].dispose(); } catch (e) {} }
      for (var q2 = 0; q2 < mats.length; q2++) { try { mats[q2].dispose(); } catch (e) {} }
    };
  }
})();
