/* FORTNITE - background layer L2: left landmark belt.
   Wraps the base 'fortnite' theme (theme_fortnite.js) and adds 14 tall built landmarks standing on the valley floor
   on the LEFT side of the course only, in the band d = 7000..11500 from the nearest course point. Seven recipes
   (watchtower, windmill, water tower, lighthouse, plank fort, barn and silo, radio mast), each cycled twice, with
   bushes and gold crates round every foot. Every piece is one of four unit primitives (box, cylinder, cone, sphere)
   drawn through four shared InstancedMeshes with per-instance colour, so the file uses 4 draw calls in total.
   Placement: every landmark clears every course point by BAND_LO plus its own footprint, is verified to lie on the
   left of its nearest course point, and is scaled down uniformly so its top stays 700 units under the lowest course
   point within reach. Nothing is animated, no shadows, no textures, no per-frame allocations. Classic script,
   Three.js r160. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'fortnite') base = list[i];
  if (!base || typeof base.apply !== 'function' || base.__l2) return;
  base.__l2 = true;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('fortnite l2', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var PI = Math.PI, TAU = PI * 2;
  var BAND_LO = 7000, BAND_HI = 11500, SIDE = -1, CEIL_GAP = 700, FLOOR_SINK = 20, MIN_AVAIL = 900;
  var SLOTS = 14, ATTEMPTS = 10, LAT0 = 7600, LAT1 = 10400, LAT_PUSH = 500, SEED = 5202;
  var SHAPES = ['BOX', 'CYL', 'CONE', 'SPH'];

  /* palette from the fortnite base theme */
  var WOOD = [0x8a5230, 0x9a5a2e, 0xb06a34];
  var GREEN_PAIRS = [[0x2fd35a, 0x6af07a], [0x1fbf9a, 0x66f0c0]];
  var PINK = 0xff3d8a, YEL = 0xffe14a, CYAN = 0x2fd0ff, GOLD = 0xffc240, NAVY = 0x14084c;
  var WHITE = 0xffffff, STONE = 0xc4cbe8, STONE_D = 0x9aa4d8, ORANGE = 0xff9a3a, ORANGE_Y = 0xffd23a;

  function prng(seed) {
    var s = seed >>> 0;
    return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  }
  function isFin(v) { return typeof v === 'number' && isFinite(v); }

  /* ---------- piece helpers: centre y, sizes are full extents (SPH: radius per axis, CYL/CONE: radius in sx and sz) ---------- */
  function piece(shape, x, y, z, sx, sy, sz, col, yaw, tilt) {
    return { shape: shape, x: x, y: y, z: z, sx: sx, sy: sy, sz: sz, col: col, yaw: yaw || 0, tilt: tilt || 0 };
  }
  function B(x, y, z, sx, sy, sz, col, yaw, tilt) { return piece('BOX', x, y, z, sx, sy, sz, col, yaw, tilt); }
  function Cy(x, y, z, r, h, col, yaw, tilt) { return piece('CYL', x, y, z, r, h, r, col, yaw, tilt); }
  function Co(x, y, z, r, h, col, yaw, tilt) { return piece('CONE', x, y, z, r, h, r, col, yaw, tilt); }
  function Sp(x, y, z, r, col) { return piece('SPH', x, y, z, r, r, r, col, 0, 0); }
  /* squashed bush sitting on the base: centre height is 0.7 r so its bottom touches the floor */
  function Sq(x, z, r, col, yaw) { return piece('SPH', x, r * 0.7, z, r, r * 0.7, r, col, yaw, 0); }

  /* horizontal radius and upward half height of a piece about its own centre, tilt-aware */
  function ext(p) {
    var hx, hy, hz, c = Math.abs(Math.cos(p.tilt)), s = Math.abs(Math.sin(p.tilt));
    if (p.shape === 'BOX') { hx = p.sx * 0.5; hy = p.sy * 0.5; hz = p.sz * 0.5; }
    else if (p.shape === 'SPH') { hx = p.sx; hy = p.sy; hz = p.sz; }
    else { hx = p.sx; hy = p.sy * 0.5; hz = p.sz; }
    var xh = hx * c + hy * s, zh = hz;
    return { r: Math.sqrt(xh * xh + zh * zh), up: hx * s + hy * c };
  }
  /* footprint radius R (largest horizontal extent from the landmark centre) and top height of an unscaled landmark */
  function footprint(pieces) {
    var R = 0, top = 0, k, e, d;
    for (k = 0; k < pieces.length; k++) {
      e = ext(pieces[k]);
      d = Math.sqrt(pieces[k].x * pieces[k].x + pieces[k].z * pieces[k].z) + e.r;
      if (d > R) R = d;
      if (pieces[k].y + e.up > top) top = pieces[k].y + e.up;
    }
    return { R: R, top: top };
  }

  /* ---------- seven landmark recipes, landmark space: base at y 0, centred on x,z 0 ---------- */

  /* 1. wooden watchtower */
  function rWatch() {
    var o = [], k, x, z, y;
    var legs = [[-420, -420], [420, -420], [-420, 420], [420, 420]];
    for (k = 0; k < legs.length; k++) {
      x = legs[k][0]; z = legs[k][1];
      o.push(B(x, 1450, z, 120, 2900, 120, WOOD[2], 0, x > 0 ? 0.05 : -0.05));
    }
    for (k = 0; k < 2; k++) {
      y = k === 0 ? 900 : 2000;
      o.push(B(0, y, -420, 860, 60, 60, WOOD[1]), B(0, y, 420, 860, 60, 60, WOOD[1]));
      o.push(B(-420, y, 0, 60, 60, 860, WOOD[1]), B(420, y, 0, 60, 60, 860, WOOD[1]));
    }
    o.push(B(0, 2950, 0, 1100, 120, 1100, WOOD[1]));
    o.push(B(0, 3050, -540, 1100, 80, 30, WOOD[2]), B(0, 3050, 540, 1100, 80, 30, WOOD[2]));
    o.push(B(-540, 3050, 0, 30, 80, 1100, WOOD[2]), B(540, 3050, 0, 30, 80, 1100, WOOD[2]));
    o.push(Co(0, 3310, 0, 800, 600, PINK));
    o.push(B(0, 3810, 0, 40, 400, 40, STONE));
    o.push(B(190, 3900, 0, 340, 200, 20, YEL));
    return o;
  }

  /* 2. windmill: tapered white body, orange roof, four blades in a plus shape on the front */
  function rWindmill() {
    var o = [];
    o.push(Cy(0, 1200, 0, 420, 2400, WHITE));
    o.push(Cy(0, 100, 0, 470, 200, STONE));
    o.push(Co(0, 2700, 0, 480, 600, ORANGE));
    o.push(B(0, 200, 440, 180, 400, 30, WOOD[0]));
    o.push(B(0, 2300, 480, 90, 1300, 30, ORANGE_Y, 0, 0));
    o.push(B(0, 2300, 480, 90, 1300, 30, ORANGE_Y, 0, PI / 2));
    o.push(B(0, 2300, 500, 90, 1300, 30, ORANGE_Y, 0, 0));
    o.push(B(0, 2300, 500, 90, 1300, 30, ORANGE_Y, 0, PI / 2));
    o.push(Sp(0, 2300, 520, 120, YEL));
    return o;
  }

  /* 3. water tower: four tall legs, cyan tank with a navy band and a yellow cap */
  function rWater() {
    var o = [], x, z;
    for (x = -300; x <= 300; x += 600) for (z = -300; z <= 300; z += 600) o.push(B(x, 1000, z, 120, 2000, 120, STONE_D));
    o.push(B(0, 700, -300, 720, 60, 60, STONE_D), B(0, 700, 300, 720, 60, 60, STONE_D));
    o.push(B(-300, 700, 0, 60, 60, 720, STONE_D), B(300, 700, 0, 60, 60, 720, STONE_D));
    o.push(Cy(0, 2400, 0, 600, 800, CYAN));
    o.push(Cy(0, 2400, 0, 610, 80, NAVY));
    o.push(Co(0, 2950, 0, 640, 300, YEL));
    return o;
  }

  /* 4. lighthouse: four stacked drums alternating white and pink, navy gallery, yellow lamp, navy cap */
  function rLight() {
    var o = [], radii = [480, 420, 360, 300], k;
    for (k = 0; k < 4; k++) o.push(Cy(0, 450 + 900 * k, 0, radii[k], 900, k % 2 ? PINK : WHITE));
    o.push(Cy(0, 3630, 0, 420, 60, NAVY));
    o.push(Sp(0, 3860, 0, 200, YEL));
    o.push(Co(0, 4235, 0, 300, 350, NAVY));
    return o;
  }

  /* 5. plank fort: three storeys of thin wall boxes, one wall missing per storey, two diagonal ramps outside */
  function rFort() {
    var o = [], s, w, base, wallY, col, k;
    var walls = [
      { x: 0, z: -770, sx: 1600, sz: 60 }, { x: 0, z: 770, sx: 1600, sz: 60 },
      { x: -770, z: 0, sx: 60, sz: 1600 }, { x: 770, z: 0, sx: 60, sz: 1600 }
    ];
    for (s = 0; s < 3; s++) {
      base = 900 * s;
      o.push(B(0, base + 25, 0, 1600, 50, 1600, s === 0 ? STONE : WOOD[2]));
      wallY = base + 450;
      for (w = 0; w < 4; w++) {
        if (w === s % 4) continue;
        col = s === 0 ? STONE : (w % 2 ? WOOD[1] : WOOD[2]);
        o.push(B(walls[w].x, wallY, walls[w].z, walls[w].sx, 800, walls[w].sz, col));
      }
    }
    o.push(B(0, 2675, 0, 1600, 50, 1600, WOOD[1]));
    o.push(B(-1400, 450, 0, 1400, 60, 500, WOOD[2], 0, 0.68));
    o.push(B(1400, 1350, 0, 1400, 60, 500, WOOD[2], 0, -0.68));
    return o;
  }

  /* 6. barn and silo: pink barn with a navy gable roof, cyan-domed silo and three hay bales */
  function rBarn() {
    var o = [];
    o.push(B(-200, 400, 0, 1500, 800, 1000, PINK));
    o.push(B(-575, 1017, 0, 866, 60, 1100, NAVY, 0, 0.5236), B(175, 1017, 0, 866, 60, 1100, NAVY, 0, -0.5236));
    o.push(B(-200, 250, 505, 300, 500, 20, WHITE));
    o.push(Cy(900, 850, 0, 320, 1700, STONE));
    o.push(Sp(900, 1700, 0, 320, CYAN));
    o.push(Cy(-1000, 160, 700, 160, 400, ORANGE_Y, 0, PI / 2));
    o.push(Cy(-1000, 160, -700, 160, 400, ORANGE_Y, 0, PI / 2));
    o.push(Cy(-820, 160, 700, 160, 400, ORANGE_Y, 0, PI / 2));
    return o;
  }

  /* 7. radio mast: tall thin white mast, five alternating cross arms, three navy guy wires, a gold hut and a beacon */
  function rMast() {
    var o = [], hs = [800, 1500, 2200, 2900, 3600], ls = [900, 780, 660, 540, 420], k, a;
    o.push(B(0, 2300, 0, 80, 4600, 80, STONE));
    for (k = 0; k < 5; k++) o.push(B(0, hs[k], 0, ls[k], 60, 60, k % 2 ? PINK : WHITE, k % 2 ? PI / 2 : 0, 0));
    for (k = 0; k < 3; k++) {
      a = k * TAU / 3 + 0.3;
      o.push(B(900 * Math.cos(a), 1500, 900 * Math.sin(a), 3500, 20, 20, NAVY, -a, -Math.atan2(3000, 1800)));
    }
    o.push(B(350, 175, 350, 500, 350, 500, GOLD));
    o.push(Sp(0, 4710, 0, 110, PINK));
    return o;
  }

  var RECIPES = [rWatch, rWindmill, rWater, rLight, rFort, rBarn, rMast];

  /* common foot dressing: six round bushes and four gold crates inside the footprint */
  function decorate(o, rnd) {
    var j, a, r, sr, pair, col;
    for (j = 0; j < 6; j++) {
      a = j / 6 * TAU + rnd() * 0.5;
      r = 1000 + rnd() * 200;
      sr = 150 + rnd() * 110;
      pair = GREEN_PAIRS[Math.floor(rnd() * GREEN_PAIRS.length)];
      col = rnd() < 0.5 ? pair[0] : pair[1];
      o.push(Sq(Math.cos(a) * r, Math.sin(a) * r, sr, col, a));
    }
    for (j = 0; j < 4; j++) {
      a = j * PI / 2 + 0.4 + rnd() * 0.3;
      o.push(B(Math.cos(a) * 600, 100, Math.sin(a) * 600, 200, 200, 200, GOLD, a, 0));
    }
    return o;
  }

  function build(ctx) {
    var T = ctx.THREE || window.THREE, PATH = ctx.path;
    if (!T || !PATH || PATH.length < 8) return null;
    var PL = PATH.length, n, k, a;

    /* finite course points only; FI keeps the index into PATH */
    var FX = [], FY = [], FZ = [], FI = [], minY = Infinity;
    for (n = 0; n < PL; n++) {
      var P0 = PATH[n];
      if (!P0 || !P0.p || !isFin(P0.p[0]) || !isFin(P0.p[1]) || !isFin(P0.p[2])) continue;
      FX.push(P0.p[0]); FY.push(P0.p[1]); FZ.push(P0.p[2]); FI.push(n);
      if (P0.p[1] < minY) minY = P0.p[1];
    }
    if (FI.length < 8) return null;
    var FN = FI.length, floorY = minY - 2500;

    /* nearest course point to (x,z), plus the lowest course point within reach (for the ceiling) */
    function scan(x, z, reach) {
      var best = Infinity, bi = -1, lowY = Infinity, lim = reach * reach, q;
      for (q = 0; q < FN; q++) {
        var dx = x - FX[q], dz = z - FZ[q], d2 = dx * dx + dz * dz;
        if (d2 < best) { best = d2; bi = FI[q]; }
        if (d2 < lim && FY[q] < lowY) lowY = FY[q];
      }
      if (bi < 0) return null;
      return { d: Math.sqrt(best), i: bi, minY: lowY };
    }

    var rnd = prng(SEED);
    var group = new T.Group();
    var eu = new T.Euler(), qP = new T.Quaternion(), qL = new T.Quaternion(), qT = new T.Quaternion();
    var pos = new T.Vector3(), scl = new T.Vector3(), mtx = new T.Matrix4(), col = new T.Color();
    var yAxis = new T.Vector3(0, 1, 0);
    var buckets = { BOX: [], CYL: [], CONE: [], SPH: [] };

    for (k = 0; k < SLOTS; k++) {
      var pieces = RECIPES[k % RECIPES.length]();
      decorate(pieces, rnd);
      var fp = footprint(pieces);
      var i0 = Math.min(PL - 1, Math.floor((k + 0.5) / SLOTS * PL));
      var step = Math.max(1, Math.floor(PL / (SLOTS * 4)));
      var latBase = LAT0 + rnd() * (LAT1 - LAT0);
      var spot = null;

      for (a = 0; a < ATTEMPTS && !spot; a++) {
        var idx = (i0 + a * step) % PL, Pq = PATH[idx];
        if (!Pq || !Pq.p || !Pq.r || !isFin(Pq.p[0]) || !isFin(Pq.p[2]) || !isFin(Pq.r[0]) || !isFin(Pq.r[2])) continue;
        var rx = Pq.r[0], rz = Pq.r[2], rl = Math.sqrt(rx * rx + rz * rz);
        if (!(rl > 1e-6)) continue;
        rx /= rl; rz /= rl;
        var lat = latBase + (a % 4) * LAT_PUSH;
        var x = Pq.p[0] + rx * SIDE * lat, z = Pq.p[2] + rz * SIDE * lat;

        var sn = scan(x, z, BAND_HI + fp.R + 3000);
        if (!sn) continue;
        /* placement test on the true nearest distance, with the unscaled footprint (conservative) */
        if (sn.d - fp.R < BAND_LO || sn.d + fp.R > BAND_HI) continue;
        /* must be on the left of the nearest course point */
        var Pn = PATH[sn.i];
        if (!Pn.r || !isFin(Pn.r[0]) || !isFin(Pn.r[2])) continue;
        if (((x - Pn.p[0]) * Pn.r[0] + (z - Pn.p[2]) * Pn.r[2]) >= 0) continue;

        /* height cap: top must stay CEIL_GAP under the lowest course point within reach */
        var capY = sn.minY - CEIL_GAP, avail = capY - floorY;
        if (!(avail >= MIN_AVAIL)) continue;
        var S = Math.min(1, avail / fp.top);
        spot = { x: x, z: z, S: S, yaw: rnd() * TAU };
      }
      if (!spot) continue;

      /* emit every piece of this landmark into the shared buckets */
      var cY = Math.cos(spot.yaw), sY = Math.sin(spot.yaw), q;
      qL.setFromAxisAngle(yAxis, spot.yaw);
      for (q = 0; q < pieces.length; q++) {
        var p = pieces[q];
        var px = p.x * spot.S, py = p.y * spot.S, pz = p.z * spot.S;
        var lx = px * cY + pz * sY, lz = -px * sY + pz * cY;
        pos.set(spot.x + lx, floorY - FLOOR_SINK + py, spot.z + lz);
        eu.set(0, p.yaw, p.tilt, 'YXZ');
        qP.setFromEuler(eu);
        qT.multiplyQuaternions(qL, qP);
        scl.set(p.sx * spot.S, p.sy * spot.S, p.sz * spot.S);
        mtx.compose(pos, qT, scl);
        buckets[p.shape].push({ m: mtx.clone(), c: p.col });
      }
    }

    /* four shared unit primitives, one InstancedMesh each, one white material with per-instance colour */
    var geos = {
      BOX: new T.BoxGeometry(1, 1, 1),
      CYL: new T.CylinderGeometry(1, 1, 1, 10),
      CONE: new T.ConeGeometry(1, 1, 8),
      SPH: new T.SphereGeometry(1, 8, 6)
    };
    var mat = new T.MeshLambertMaterial({ color: 0xffffff, flatShading: true });
    var meshes = [];
    for (k = 0; k < SHAPES.length; k++) {
      var arr = buckets[SHAPES[k]], im, m;
      if (!arr.length) continue;
      im = new T.InstancedMesh(geos[SHAPES[k]], mat, arr.length);
      for (m = 0; m < arr.length; m++) {
        im.setMatrixAt(m, arr[m].m);
        col.setHex(arr[m].c);
        im.setColorAt(m, col);
      }
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.computeBoundingSphere();
      im.castShadow = false;
      im.receiveShadow = false;
      group.add(im);
      meshes.push(im);
    }
    ctx.add(group);

    return function () {
      try { if (group.parent) group.parent.remove(group); } catch (e) {}
      for (var s = 0; s < meshes.length; s++) { try { meshes[s].dispose(); } catch (e) {} }
      for (var g in geos) { if (geos.hasOwnProperty(g)) { try { geos[g].dispose(); } catch (e) {} } }
      try { mat.dispose(); } catch (e) {}
      meshes.length = 0;
    };
  }
})();
