/* FORTNITE - landmark layer 3 (right landmark belt): tall natural and fantasy landmarks on the valley floor, right side only.
   Wraps the base 'fortnite' theme (theme_fortnite.js) and adds 14 landmarks in the band 7000..11500 units sideways from
   the course: glowing crystal clusters, layered mesas with waterfalls, giant trees, rock arches, tethered balloons,
   spire stacks and giant flowers, cycled in that order twice. Every landmark clears every course point by its own
   footprint plus the band margin, sits on a flat floor at (lowest course point - 2500), and is scaled down so its top
   stays 700 units under the lowest course point within reach. All pieces go into six InstancedMeshes (five shapes plus
   one glow variant of the crystal cone), so the file adds about six draw calls. No shadows, no animation, no textures,
   no per-frame allocations. Teardown removes the group and disposes everything it created. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'fortnite') base = list[i];
  if (!base || typeof base.apply !== 'function' || base.__l3) return;
  base.__l3 = true;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('fortnite l3', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var PI = Math.PI, TAU = PI * 2, DEG = PI / 180;
  var BAND_LO = 7000, BAND_HI = 11500, LAT0 = 7600, LAT1 = 10400, LAT_STEP = 500, ATTEMPTS = 10, SIDE = 1;
  var CAP_GAP = 700, MIN_AVAIL = 900, FLOOR_DROP = 2500, SINK = 20, SEED = 5303, SLOTS = 14;
  var SHAPE_ORDER = ['CONE6', 'CONE6G', 'CYL', 'SPH', 'DODE', 'BOX'];

  /* palette from theme_fortnite.js: greens, teals, oranges, pinks, woods, lavender, stone, accents, navy, white */
  var C = {
    green: 0x2fd35a, greenL: 0x6af07a, teal: 0x1fbf9a, tealL: 0x66f0c0,
    orange: 0xff9a3a, orangeL: 0xffd23a, pink: 0xff5aa8, pinkL: 0xffa0d0,
    wood: 0x8a5230, wood2: 0x9a5a2e, lav: 0x9e80d9, lavD: 0x7352b3,
    stone: 0xc4cbe8, cap: 0x59e640, gold: 0xffc240, yellow: 0xffe14a,
    cyan: 0x2fd0ff, hot: 0xff3d8a, water: 0x2fb8ff, navy: 0x14084c, white: 0xffffff,
    crystal: [0x9e80d9, 0xb08cff, 0xff5aa8, 0x2fd0ff]
  };

  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function pick(rnd, arr) { return arr[Math.min(arr.length - 1, Math.floor(rnd() * arr.length))]; }
  function okPt(P0) {
    return !!(P0 && P0.p && P0.r && isFinite(P0.p[0]) && isFinite(P0.p[1]) && isFinite(P0.p[2]) && isFinite(P0.r[0]) && isFinite(P0.r[2]));
  }

  /* piece in landmark space. Shape scale semantics: CONE6 and CYL take radius in sx/sz and height in sy;
     SPH and DODE take radii in sx/sy/sz; BOX takes full sizes. y is the centre of the piece. */
  function Pc(shape, x, y, z, sx, sy, sz, col, o) {
    o = o || {};
    return { shape: shape, x: x, y: y, z: z, sx: sx, sy: sy, sz: sz == null ? sx : sz, col: col,
      yaw: o.yaw || 0, rx: o.rx || 0, rz: o.rz || 0, glow: !!o.glow };
  }

  /* five stones and five bushes around the foot of every landmark */
  function footer(rnd, Rs) {
    var out = [], k, a, r;
    for (k = 0; k < 5; k++) {
      a = k / 5 * TAU + rnd() * 0.6; r = 120 + rnd() * 140;
      out.push(Pc('DODE', Math.cos(a) * Rs * 0.55, r * 0.6, Math.sin(a) * Rs * 0.55, r, r * 0.8, null, pick(rnd, [C.lav, C.lavD]), { yaw: rnd() * TAU }));
    }
    for (k = 0; k < 5; k++) {
      a = k / 5 * TAU + 0.3 + rnd() * 0.6; r = 150 + rnd() * 50;
      out.push(Pc('SPH', Math.cos(a) * Rs * 0.85, r * 0.7, Math.sin(a) * Rs * 0.85, r, r * 0.8, r, pick(rnd, [C.green, C.greenL, C.teal, C.tealL])));
    }
    return out;
  }

  /* 1. crystal cluster: nine glowing shards and six lavender rocks */
  function rCrystal(rnd) {
    var out = [], k, a, r, h, th;
    out.push(Pc('CONE6', 0, 1700, 0, 380, 3400, null, pick(rnd, C.crystal), { glow: true }));
    for (k = 0; k < 8; k++) {
      a = k / 8 * TAU + rnd() * 0.3; r = 150 + rnd() * 150; h = 1200 + rnd() * 1400; th = (10 + rnd() * 20) * DEG;
      out.push(Pc('CONE6', Math.cos(a) * 500, h / 2 + 20, Math.sin(a) * 500, r, h, null, pick(rnd, C.crystal),
        { glow: true, rx: Math.sin(a) * th, rz: -Math.cos(a) * th }));
    }
    for (k = 0; k < 6; k++) {
      a = k / 6 * TAU + 0.26; r = 200 + rnd() * 150;
      out.push(Pc('DODE', Math.cos(a) * 560, r * 0.5, Math.sin(a) * 560, r, r, null, C.lavD, { yaw: rnd() * TAU }));
    }
    return out.concat(footer(rnd, 900));
  }

  /* 2. layered mesa: four stacked discs, grass cap, three pink trees, a waterfall and a splash pool */
  function rMesa(rnd) {
    var out = [], RR = [1300, 1150, 1000, 900], HH = [700, 650, 650, 500], CC = [C.orange, C.orangeL, C.orange, C.lav];
    var y = 0, k, a, tx, tz, top;
    for (k = 0; k < 4; k++) { out.push(Pc('CYL', 0, y + HH[k] / 2, 0, RR[k], HH[k], null, CC[k])); y += HH[k]; }
    out.push(Pc('CYL', 0, y + 50, 0, 920, 100, null, C.cap));
    top = y + 100;
    for (k = 0; k < 3; k++) {
      a = k / 3 * TAU + 0.4; tx = Math.cos(a) * 420; tz = Math.sin(a) * 420;
      out.push(Pc('CYL', tx, top + 110, tz, 55, 220, null, C.wood2));
      out.push(Pc('SPH', tx, top + 290, tz, 170, 150, 170, C.pink));
      out.push(Pc('SPH', tx + 30, top + 370, tz - 20, 120, 110, 120, C.pinkL));
    }
    out.push(Pc('BOX', 1305, 1250, 0, 40, 2500, 220, C.water));
    out.push(Pc('CYL', 1250, 20, 0, 350, 30, null, C.water));
    return out.concat(footer(rnd, 1500));
  }

  /* 3. giant tree: thick trunk, three leaning branches, six canopy blobs and five root lumps */
  function rTree(rnd) {
    var out = [], k, a, r, th = 40 * DEG;
    var pal = pick(rnd, [[C.orange, C.orangeL], [C.pink, C.pinkL], [C.teal, C.tealL]]);
    out.push(Pc('CYL', 0, 1100, 0, 260, 2200, null, C.wood));
    for (k = 0; k < 3; k++) {
      a = k / 3 * TAU + 0.5;
      out.push(Pc('CYL', Math.cos(a) * 300, 2250, Math.sin(a) * 300, 90, 900, null, C.wood, { rx: Math.sin(a) * th, rz: -Math.cos(a) * th }));
    }
    for (k = 0; k < 6; k++) {
      a = k / 6 * TAU + rnd() * 0.4; r = 600 + rnd() * 300;
      out.push(Pc('SPH', Math.cos(a) * 350, 2700 + (rnd() - 0.5) * 500, Math.sin(a) * 350, r, r, r, k % 2 ? pal[1] : pal[0]));
    }
    for (k = 0; k < 5; k++) {
      a = k / 5 * TAU + 0.3;
      out.push(Pc('DODE', Math.cos(a) * 330, 120, Math.sin(a) * 330, 250, 250, null, C.wood2));
    }
    return out.concat(footer(rnd, 1100));
  }

  /* 4. rock arch: two three-stone pillars, a stone lintel with a grass cap and three bushes on top */
  function rArch(rnd) {
    var out = [], k, j, xs = [-750, 750], ys = [500, 1100, 1700], rs = [450, 400, 350];
    for (k = 0; k < 2; k++) for (j = 0; j < 3; j++) out.push(Pc('DODE', xs[k], ys[j], 0, rs[j], rs[j], null, j % 2 ? C.lavD : C.lav, { yaw: j * 0.6 }));
    out.push(Pc('BOX', 0, 2250, 0, 2100, 380, 500, C.stone));
    out.push(Pc('BOX', 0, 2470, 0, 2000, 60, 460, C.cap));
    out.push(Pc('SPH', -600, 2580, 0, 180, 180, 180, C.green));
    out.push(Pc('SPH', 0, 2580, 0, 200, 180, 200, C.greenL));
    out.push(Pc('SPH', 600, 2580, 0, 180, 180, 180, C.green));
    return out.concat(footer(rnd, 1200));
  }

  /* 5. tethered balloons: gold crate with a band, a white tether and three balloons with navy knots */
  function rBalloons(rnd) {
    var out = [], k, a, bx, bz, by, cols = [C.hot, C.yellow, C.cyan];
    out.push(Pc('BOX', 0, 150, 0, 300, 300, 300, C.gold));
    out.push(Pc('BOX', 0, 180, 0, 310, 50, 310, C.yellow));
    out.push(Pc('BOX', 0, 1225, 0, 14, 2450, 14, C.white));
    for (k = 0; k < 3; k++) {
      a = k / 3 * TAU + 0.3 + rnd() * 0.2; bx = Math.cos(a) * 250; bz = Math.sin(a) * 250; by = 2900 + k * 100;
      out.push(Pc('SPH', bx, by, bz, 320, 400, 320, cols[k]));
      out.push(Pc('CONE6', bx, by - 460, bz, 60, 120, null, C.navy));
    }
    return out.concat(footer(rnd, 500));
  }

  /* 6. spire stack: five stacked stones with a flat stone cap and one tiny tree on top */
  function rSpire(rnd) {
    var out = [], RS = [600, 500, 420, 340, 260], cum = 0, k;
    for (k = 0; k < 5; k++) {
      out.push(Pc('DODE', 0, cum + RS[k] * 0.9, 0, RS[k], RS[k], null, k % 2 ? C.lav : C.orange));
      cum += RS[k] * 1.4;
    }
    out.push(Pc('BOX', 0, 3158, 0, 700, 120, 700, C.stone));
    out.push(Pc('CYL', 0, 3273, 0, 35, 110, null, C.wood));
    out.push(Pc('SPH', 0, 3400, 0, 110, 120, 110, C.green));
    return out.concat(footer(rnd, 700));
  }

  /* 7. flower giants: five tall flowers with petal rings, a yellow centre and two droopy leaves each */
  function rFlowers(rnd) {
    var out = [], k, j, a, b, rr, fx, fz, H, pc2, PET = [C.pink, C.white, C.cyan];
    for (k = 0; k < 5; k++) {
      a = k / 5 * TAU + rnd() * 0.5; rr = 300 + rnd() * 400; fx = Math.cos(a) * rr; fz = Math.sin(a) * rr;
      H = 1400 + rnd() * 800; pc2 = pick(rnd, PET);
      out.push(Pc('CYL', fx, H / 2, fz, 60, H, null, C.green));
      out.push(Pc('SPH', fx, H + 60, fz, 220, 220, 220, C.yellow));
      for (j = 0; j < 6; j++) {
        b = j / 6 * TAU + a;
        out.push(Pc('SPH', fx + Math.cos(b) * 260, H + 60, fz + Math.sin(b) * 260, 200, 80, 200, pc2));
      }
      for (j = 0; j < 2; j++) {
        b = a + j * PI;
        out.push(Pc('BOX', fx + Math.cos(b) * 300, H * 0.35, fz + Math.sin(b) * 300, 600, 40, 200, C.greenL, { yaw: -b, rz: -0.45 }));
      }
    }
    return out.concat(footer(rnd, 1000));
  }

  /* recipes in the order they are cycled (raw footprint radius in R) */
  var RECIPES = [
    { R: 900, make: rCrystal },
    { R: 1300, make: rMesa },
    { R: 1100, make: rTree },
    { R: 1200, make: rArch },
    { R: 500, make: rBalloons },
    { R: 700, make: rSpire },
    { R: 1000, make: rFlowers }
  ];

  /* footprint radius and height of an unscaled landmark, from its real pieces (never less than the stated R) */
  function measure(rec, pieces) {
    var R = rec.R, top = 0, i, p, hh, rad, tilt, ext, t;
    for (i = 0; i < pieces.length; i++) {
      p = pieces[i];
      hh = (p.shape === 'SPH' || p.shape === 'DODE') ? p.sy : p.sy * 0.5;
      rad = p.shape === 'BOX' ? 0.5 * Math.sqrt(p.sx * p.sx + p.sz * p.sz) : Math.max(p.sx, p.sz);
      tilt = Math.abs(Math.sin(p.rx)) + Math.abs(Math.sin(p.rz));
      ext = Math.sqrt(p.x * p.x + p.z * p.z) + rad + hh * tilt;
      if (ext > R) R = ext;
      t = p.y + hh + rad * tilt;
      if (t > top) top = t;
    }
    return { R: R, H: top };
  }

  function build(ctx) {
    var T = ctx.THREE || window.THREE, PATH = ctx.path, PL, q, i, k, n, key, shape, b, im, m;
    if (!T || !PATH || PATH.length < 8) return null;
    PL = PATH.length;

    var minY = Infinity;
    for (q = 0; q < PL; q++) if (okPt(PATH[q]) && PATH[q].p[1] < minY) minY = PATH[q].p[1];
    if (!isFinite(minY)) return null;
    var floorY = minY - FLOOR_DROP, rnd = prng(SEED), step = Math.max(1, Math.floor(PL / (SLOTS * 2)));

    /* nearest course point to (x,z), plus the lowest course point within reach (for the height cap) */
    function scan(x, z, reach) {
      var best = Infinity, bi = -1, mn = Infinity, P0, dx, dz, d;
      for (var j = 0; j < PL; j++) {
        P0 = PATH[j];
        if (!okPt(P0)) continue;
        dx = x - P0.p[0]; dz = z - P0.p[2]; d = Math.sqrt(dx * dx + dz * dz);
        if (d < best) { best = d; bi = j; }
        if (d < reach && P0.p[1] < mn) mn = P0.p[1];
      }
      return { d: best, i: bi, minY: mn };
    }
    /* accept a spot only if the footprint sits inside the band on the right side, with room for the landmark */
    function tryPlace(x, z, R, H) {
      var s = scan(x, z, BAND_HI + R + 3000), Pn, capY, avail;
      if (s.i < 0 || s.minY === Infinity) return null;
      if (s.d - R < BAND_LO || s.d + R > BAND_HI) return null;
      Pn = PATH[s.i];
      if ((x - Pn.p[0]) * Pn.r[0] + (z - Pn.p[2]) * Pn.r[2] <= 0) return null;
      capY = s.minY - CAP_GAP;
      avail = capY - floorY;
      if (avail < MIN_AVAIL) return null;
      return { S: Math.min(1, avail / H) };
    }

    var group = new T.Group();
    var eu = new T.Euler(), qu = new T.Quaternion(), ps = new T.Vector3(), sc = new T.Vector3(), mtx = new T.Matrix4(), col = new T.Color();
    var buckets = {};
    for (i = 0; i < SHAPE_ORDER.length; i++) buckets[SHAPE_ORDER[i]] = { mats: [], cols: [] };

    for (k = 0; k < SLOTS; k++) {
      var rec = RECIPES[k % RECIPES.length], pieces = rec.make(rnd), ms = measure(rec, pieces), placed = null, att;
      var idx0 = Math.floor((k + 0.5) / SLOTS * PL), lat0 = LAT0 + rnd() * (LAT1 - LAT0);
      for (att = 0; att < ATTEMPTS && !placed; att++) {
        var ii = (idx0 + att * step) % PL, Pt = PATH[ii];
        if (!okPt(Pt)) continue;
        var rl = Math.sqrt(Pt.r[0] * Pt.r[0] + Pt.r[2] * Pt.r[2]) || 1, lat = lat0 + att * LAT_STEP;
        var x = Pt.p[0] + Pt.r[0] / rl * lat * SIDE, z = Pt.p[2] + Pt.r[2] / rl * lat * SIDE;
        var hit = tryPlace(x, z, ms.R, ms.H);
        if (hit) placed = { x: x, z: z, S: hit.S };
      }
      if (!placed) continue;

      var yaw = rnd() * TAU, cY = Math.cos(yaw), sY = Math.sin(yaw), S = placed.S;
      for (i = 0; i < pieces.length; i++) {
        var p = pieces[i], px = p.x * S, pz = p.z * S;
        ps.set(placed.x + px * cY + pz * sY, floorY - SINK + p.y * S, placed.z - px * sY + pz * cY);
        sc.set(p.sx * S, p.sy * S, p.sz * S);
        eu.set(p.rx, yaw + p.yaw, p.rz, 'YXZ'); qu.setFromEuler(eu);
        mtx.compose(ps, qu, sc);
        key = p.shape + (p.glow ? 'G' : '');
        buckets[key].mats.push(mtx.clone());
        buckets[key].cols.push(p.col);
      }
    }

    /* one InstancedMesh per shape, sized exactly to its instance count */
    var geos = { CONE6: new T.ConeGeometry(1, 1, 6), CYL: new T.CylinderGeometry(1, 1, 1, 9), SPH: new T.SphereGeometry(1, 8, 6), DODE: new T.DodecahedronGeometry(1, 0), BOX: new T.BoxGeometry(1, 1, 1) };
    var matPlain = new T.MeshLambertMaterial({ color: 0xffffff, flatShading: true });
    var matGlow = new T.MeshLambertMaterial({ color: 0xffffff, flatShading: true, emissive: 0x5030a0, emissiveIntensity: 0.35 });
    var meshes = [];
    for (i = 0; i < SHAPE_ORDER.length; i++) {
      key = SHAPE_ORDER[i]; b = buckets[key];
      if (!b.mats.length) continue;
      shape = key === 'CONE6G' ? 'CONE6' : key;
      im = new T.InstancedMesh(geos[shape], key === 'CONE6G' ? matGlow : matPlain, b.mats.length);
      for (n = 0; n < b.mats.length; n++) {
        im.setMatrixAt(n, b.mats[n]);
        col.setHex(b.cols[n]);
        im.setColorAt(n, col);
      }
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.castShadow = false; im.receiveShadow = false;
      im.computeBoundingSphere();
      group.add(im); meshes.push(im);
    }
    ctx.add(group);

    return function () {
      try { if (group.parent) group.parent.remove(group); } catch (e) {}
      for (m = 0; m < meshes.length; m++) { try { meshes[m].dispose(); } catch (e) {} }
      for (var g in geos) { try { geos[g].dispose(); } catch (e) {} }
      try { matPlain.dispose(); matGlow.dispose(); } catch (e) {}
      meshes.length = 0;
    };
  }
})();
