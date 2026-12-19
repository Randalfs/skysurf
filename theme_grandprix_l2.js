/* GRAND PRIX SKY - detail layer 2: mid-distance set dressing.
   Wraps the base theme (theme_grandprix.js). Small story clusters sit on floating ground discs
   2950-5700 units sideways of the course: pit camps, tent markets, parked cars, paddock fences,
   a lantern graveyard, debris fields, a grandstand corner and tree groves, with dense ground cover.
   Every prop centre is checked against ALL track points (>= 2650 horizontal), so nothing sits on or over the flight line.
   Models come from the existing grandprix pack and the Kenney nature pack. Instanced: one InstancedMesh per model. */
(function () {
  'use strict';
  var list = window.ThemePack || [];
  var base = null;
  for (var i = 0; i < list.length; i++) if (list[i].id === 'grandprix') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx);
    var d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('grandprix l2', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var PK = 'grandprix', KN = 'kenney_nature';
  var CLEAR = 2650;                      /* min horizontal distance from any track point, per prop */
  var CENTER_CLEAR = 2900;               /* min distance for a cluster centre */
  var SIDE_MIN = 2950, SIDE_MAX = 5700;  /* cluster centre lateral offset */
  var DISC_R = 330, PROP_R = 320;
  var DEPTHS = [-1100, -1400, -1750];
  var CLUSTERS = 120;

  /* kind -> [pack, model id, size]; size is a world width {w} or a world height {h} */
  var KIND = {
    tent: [PK, 'gp_tent', { w: 300 }], pits: [PK, 'gp_pits', { w: 330 }], car: [PK, 'gp_car_red', { w: 190 }],
    tyre: [PK, 'gp_tyre', { w: 90 }], cone: [PK, 'gp_cone', { h: 100 }], flagC: [PK, 'gp_flag_checks', { h: 260 }],
    flagS: [PK, 'gp_flag_small', { h: 150 }], banner: [PK, 'gp_banner', { h: 300 }], wall: [PK, 'gp_barrier_wall', { w: 110 }],
    redbar: [PK, 'gp_barrier_red', { w: 90 }], pylon: [PK, 'gp_pylon', { h: 150 }], stand: [PK, 'gp_grandstand', { w: 620 }],
    light: [PK, 'gp_light', { h: 240 }],
    rockT: [KN, 'rock_tallB', { w: 120 }], rockS: [KN, 'rock_smallA', { w: 50 }], rockL: [KN, 'rock_largeA', { w: 160 }],
    stump: [KN, 'stump_old', { h: 120 }], log: [KN, 'log_large', { w: 200 }],
    treeD: [KN, 'tree_default', { h: 380 }], treeO: [KN, 'tree_oak', { h: 330 }], palm: [KN, 'tree_palmTall', { h: 420 }],
    bushD: [KN, 'plant_bushDetailed', { w: 150 }], bush: [KN, 'plant_bush', { w: 110 }],
    grassL: [KN, 'grass_large', { w: 85 }], grassS: [KN, 'grass_leafs', { w: 60 }],
    flowR: [KN, 'flower_redA', { w: 45 }], flowY: [KN, 'flower_yellowA', { w: 45 }], flowP: [KN, 'flower_purpleA', { w: 45 }],
    mushR: [KN, 'mushroom_redGroup', { w: 55 }], mushT: [KN, 'mushroom_tanGroup', { w: 55 }]
  };

  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  function build(ctx) {
    var NK = window.NatureKit, NP = window.NaturePacks, T = ctx.THREE || window.THREE, path = ctx.path;
    if (!NK || !NP || !T || !path || path.length < 4 || !NP[PK]) return null;
    var PL = path.length, px = new Float64Array(PL), pz = new Float64Array(PL), j;
    for (j = 0; j < PL; j++) { px[j] = path[j].p[0]; pz[j] = path[j].p[2]; }

    var R = prng(9021), dummy = new T.Object3D(), col = new T.Color();
    var bins = {}, geo = {}, discs = [], meshes = [], mats = [], geos = [];

    /* geometry + scale for a kind, cached; NK geometries are shared, so they are not disposed here */
    function kindInfo(k) {
      if (geo[k] !== undefined) return geo[k];
      var d = KIND[k], g = d && NK.geometry(d[0], d[1]);
      if (!g || !g.userData || !g.userData.w || !g.userData.h) return (geo[k] = null);
      var s = d[2].w ? d[2].w / g.userData.w : d[2].h / g.userData.h;
      g.computeBoundingBox();
      var bb = g.boundingBox, longZ = (bb.max.z - bb.min.z) > (bb.max.x - bb.min.x);
      return (geo[k] = { g: g, s: s, longZ: longZ });
    }

    /* horizontal distance from (x,z) to every track point must be at least `need` */
    function clearOK(x, z, need) {
      var r2 = need * need;
      for (var q = 0; q < PL; q++) { var dx = x - px[q], dz = z - pz[q]; if (dx * dx + dz * dz < r2) return false; }
      return true;
    }

    /* place one prop in a cluster's local frame: u along the track, v across it.
       yaw: 'r' random, 'f' along the track, 'x' across it, 'j' along it with jitter */
    function add(cl, k, u, v, yaw, sc) {
      if (u * u + v * v > PROP_R * PROP_R) return;
      var info = kindInfo(k); if (!info) return;
      var x = cl.x + cl.fx * u + cl.rx * v, z = cl.z + cl.fz * u + cl.rz * v;
      if (!clearOK(x, z, CLEAR)) return;
      var th;
      if (yaw === 'r' || !yaw) th = R() * 6.2832;
      else {
        var dx = yaw === 'x' ? cl.rx : cl.fx, dz = yaw === 'x' ? cl.rz : cl.fz;
        th = info.longZ ? Math.atan2(dx, dz) : Math.atan2(-dz, dx);
        if (yaw === 'j') th += (R() - 0.5) * 0.4;
      }
      var b = bins[k] || (bins[k] = []);
      b.push(x, cl.y - 3, z, th, info.s * (sc || 1) * (0.9 + R() * 0.2), 0.86 + R() * 0.14);
    }
    /* random scatter inside a disc of radius rmax */
    function scatter(cl, k, n, rmax, yaw, sc) {
      for (var q = 0; q < n; q++) {
        var r = Math.sqrt(R()) * rmax, a = R() * 6.2832;
        add(cl, k, Math.cos(a) * r, Math.sin(a) * r, yaw, sc);
      }
    }

    /* story clusters: each one is a small scene on the ground disc */
    var STORIES = [
      function pitCamp(cl) {
        add(cl, 'tent', -40, -60, 'j');
        add(cl, 'car', 70, -80, 'f'); add(cl, 'car', 70, 70, 'f');
        add(cl, 'pits', -40, 120, 'f');
        add(cl, 'tyre', -150, -110, 'r'); add(cl, 'tyre', -140, -140, 'r'); add(cl, 'tyre', -160, -80, 'r');
        add(cl, 'cone', 150, -150, 'r'); add(cl, 'cone', -200, -60, 'r'); add(cl, 'cone', -210, 80, 'r'); add(cl, 'cone', 160, 160, 'r');
        add(cl, 'flagC', -220, -190, 'r');
      },
      function marketRow(cl) {
        add(cl, 'tent', -230, -60, 'f'); add(cl, 'tent', 0, -60, 'f'); add(cl, 'tent', 230, -60, 'f');
        add(cl, 'banner', -230, 120, 'r'); add(cl, 'banner', 230, 120, 'r');
        add(cl, 'flagS', 0, 110, 'r'); add(cl, 'flagS', -110, 130, 'r'); add(cl, 'flagS', 110, 130, 'r');
        add(cl, 'tyre', -60, -170, 'r'); add(cl, 'tyre', 60, -175, 'r');
        add(cl, 'cone', -250, -150, 'r'); add(cl, 'cone', 240, -140, 'r');
      },
      function parkedCars(cl) {
        add(cl, 'car', -110, -70, 'j'); add(cl, 'car', -110, 70, 'j');
        add(cl, 'car', 60, -70, 'j'); add(cl, 'car', 60, 70, 'j');
        add(cl, 'tyre', -200, -70, 'r'); add(cl, 'tyre', 150, 70, 'r'); add(cl, 'tyre', 130, -90, 'r');
        add(cl, 'cone', -40, 150, 'r'); add(cl, 'cone', 40, -150, 'r');
        add(cl, 'flagS', 0, 0, 'r');
      },
      function paddockFence(cl) {
        add(cl, 'wall', -165, -190, 'f'); add(cl, 'wall', -55, -190, 'f'); add(cl, 'wall', 55, -190, 'f'); add(cl, 'wall', 165, -190, 'f');
        add(cl, 'pylon', -215, -190, 'r'); add(cl, 'pylon', 215, -190, 'r');
        add(cl, 'tent', 0, 90, 'f'); add(cl, 'car', 0, 140, 'j');
        add(cl, 'cone', -60, 150, 'r'); add(cl, 'cone', 60, 150, 'r');
      },
      function lanternGraves(cl) {
        var gu = [-150, 0, 150], gv = [-100, 20], p, q;
        for (p = 0; p < gu.length; p++) for (q = 0; q < gv.length; q++)
          add(cl, 'rockT', gu[p] + (R() - 0.5) * 70, gv[q] + (R() - 0.5) * 60, 'r', 0.8 + R() * 0.4);
        add(cl, 'light', -170, -170, 'r'); add(cl, 'light', 170, -170, 'r'); add(cl, 'light', 0, -230, 'r');
        scatter(cl, 'flowR', 6, 200, 'r'); scatter(cl, 'flowY', 6, 200, 'r'); scatter(cl, 'flowP', 6, 200, 'r');
        scatter(cl, 'bush', 4, 220, 'r'); scatter(cl, 'rockS', 6, 230, 'r');
        add(cl, 'treeO', -260, 160, 'r');
      },
      function debrisField(cl) {
        scatter(cl, 'log', 3, 230, 'r'); scatter(cl, 'stump', 2, 230, 'r');
        scatter(cl, 'tyre', 6, 250, 'r'); scatter(cl, 'cone', 5, 250, 'r');
        scatter(cl, 'rockS', 8, 260, 'r'); scatter(cl, 'rockL', 2, 260, 'r');
        scatter(cl, 'redbar', 2, 240, 'f');
      },
      function standCorner(cl) {
        add(cl, 'stand', 0, -110, 'f');
        add(cl, 'flagC', -240, 150, 'r'); add(cl, 'flagC', 240, 150, 'r');
        add(cl, 'banner', -120, 180, 'f'); add(cl, 'banner', 120, 180, 'f');
        add(cl, 'cone', -200, -230, 'r'); add(cl, 'cone', -100, -230, 'r'); add(cl, 'cone', 0, -230, 'r');
        add(cl, 'cone', 100, -230, 'r'); add(cl, 'cone', 200, -230, 'r');
        add(cl, 'flagS', 0, 160, 'r');
      },
      function treeGrove(cl) {
        scatter(cl, 'treeD', 4, 290, 'r'); scatter(cl, 'treeO', 2, 290, 'r');
        scatter(cl, 'palm', 3, 300, 'r');
        scatter(cl, 'mushR', 6, 200, 'r'); scatter(cl, 'mushT', 4, 200, 'r');
        scatter(cl, 'bushD', 5, 280, 'r');
      }
    ];

    /* ground cover that goes on every disc */
    function groundCover(cl) {
      scatter(cl, 'grassL', 16, 300, 'r'); scatter(cl, 'grassS', 12, 300, 'r');
      scatter(cl, 'bush', 4, 280, 'r');
      scatter(cl, 'flowR', 4, 300, 'r'); scatter(cl, 'flowY', 4, 300, 'r'); scatter(cl, 'flowP', 4, 300, 'r');
      scatter(cl, 'mushT', 2, 260, 'r'); scatter(cl, 'rockS', 3, 300, 'r');
    }

    /* one cluster: pick a track point, put the centre sideways, then fill the disc */
    for (var c = 0; c < CLUSTERS; c++) {
      var idx = Math.floor(R() * PL), side = R() < 0.5 ? -1 : 1, lat = SIDE_MIN + R() * (SIDE_MAX - SIDE_MIN);
      var a = path[Math.max(0, idx - 1)].p, b = path[Math.min(PL - 1, idx + 1)].p;
      var dx = b[0] - a[0], dz = b[2] - a[2], len = Math.sqrt(dx * dx + dz * dz) || 1;
      var fx = dx / len, fz = dz / len, rx = -fz, rz = fx, P = path[idx].p;
      var cx = P[0] + rx * lat * side, cz = P[2] + rz * lat * side;
      if (!clearOK(cx, cz, CENTER_CLEAR)) continue;
      var cl = { x: cx, z: cz, y: P[1] + DEPTHS[Math.floor(R() * DEPTHS.length)] + (R() - 0.5) * 300, fx: fx, fz: fz, rx: rx, rz: rz };
      discs.push({ x: cx, y: cl.y, z: cz, th: R() * 6.2832, c: 0.85 + R() * 0.15 });
      STORIES[Math.floor(R() * STORIES.length)](cl);
      groundCover(cl);
    }

    /* one InstancedMesh per model */
    Object.keys(bins).forEach(function (k) {
      var info = kindInfo(k), arr = bins[k], n = arr.length / 6, i, o;
      if (!info || !n) return;
      var hasCol = !!info.g.attributes.color;
      var mat = new T.MeshLambertMaterial({ vertexColors: hasCol, color: hasCol ? 0xffffff : 0xbbbbbb });
      var im = new T.InstancedMesh(info.g, mat, n);
      for (i = 0; i < n; i++) {
        o = i * 6;
        dummy.position.set(arr[o], arr[o + 1], arr[o + 2]);
        dummy.rotation.set(0, arr[o + 3], 0);
        dummy.scale.setScalar(arr[o + 4]);
        dummy.updateMatrix();
        im.setMatrixAt(i, dummy.matrix);
        im.setColorAt(i, col.setRGB(arr[o + 5], arr[o + 5], arr[o + 5]));
      }
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.computeBoundingSphere(); im.castShadow = false; im.receiveShadow = false;
      ctx.add(im); meshes.push(im); mats.push(mat);
    });

    /* floating ground discs under the clusters (top face at y = 0 in local space) */
    if (discs.length) {
      var dg = new T.CylinderGeometry(DISC_R, DISC_R + 30, 40, 14);
      dg.translate(0, -20, 0);
      var dmat = new T.MeshLambertMaterial({ color: 0x6fae4f });
      var dim = new T.InstancedMesh(dg, dmat, discs.length), k2;
      for (k2 = 0; k2 < discs.length; k2++) {
        var dsc = discs[k2];
        dummy.position.set(dsc.x, dsc.y, dsc.z);
        dummy.rotation.set(0, dsc.th, 0);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        dim.setMatrixAt(k2, dummy.matrix);
        dim.setColorAt(k2, col.setRGB(dsc.c, dsc.c, dsc.c));
      }
      dim.instanceMatrix.needsUpdate = true;
      if (dim.instanceColor) dim.instanceColor.needsUpdate = true;
      dim.computeBoundingSphere(); dim.castShadow = false; dim.receiveShadow = false;
      ctx.add(dim); meshes.push(dim); mats.push(dmat); geos.push(dg);
    }

    return function () {
      meshes.forEach(function (m) {
        try { if (m.parent) m.parent.remove(m); if (typeof m.dispose === 'function') m.dispose(); } catch (e) {}
      });
      mats.forEach(function (m) { try { m.dispose(); } catch (e) {} });
      geos.forEach(function (g) { try { g.dispose(); } catch (e) {} });
      meshes.length = 0; mats.length = 0; geos.length = 0;
    };
  }
})();
