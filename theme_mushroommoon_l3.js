/* MUSHROOM MOON - landmark layer L3: ten large bioluminescent set pieces seen from mid distance.
   Wraps the base 'mushroommoon' theme (and its arena layer) and adds procedural set pieces standing on the floor far
   to the sides of the course. Pieces are built from six shared unit primitives (cyl, cap, cone, tor, ico, box), one
   InstancedMesh per (primitive, solid/glow) bucket. No NatureKit, no assets, no lights, no shadows.
   Landmarks (recipe number in brackets; k = 8 and 9 reuse recipes 1 and 2 with a new random yaw):
     k0 [1] elder mushroom: 600 x 3600 stem, 3600 cap, flat gill ring, ring of 8 small mushrooms
     k1 [2] crystal crown: 4400 central spire, 9 crystals leaning outward, glow orb on top, flat glow ring
     k2 [3] spore arch: two leaning stems with domes, vertical glow hoop, 5 hanging glow spores
     k3 [4] stone circle: 12 standing stones, 6 lintels, central glow orb and flat glow ring
     k4 [5] shelf tower: 4000 stem with three stacked domes and glow rims
     k5 [6] shattered moonlet: half-sunk 3000 orb, 7 debris orbs, tilted glow ring, 4 crystal cones
     k6 [7] beacon spire: 260 x 4000 column, three flat glow rings, glow orb on top, 6 buttress cones
     k7 [8] twin-cap grove: 5 mushrooms (H 2400-4200), pale stems, three glow spores under each cap
   Zone (hard numbers, tested for every candidate with the true path distance, no subsampling):
     pathDist(centre) - R >= 11000 and pathDist(centre) + R <= 18500, where R is the scaled footprint radius;
     hypot(centre - bbox centre) + R <= ridge radius - 3000; centres at least 5000 apart;
     base at FLOOR_Y - 20; top <= lowest course point within reach - 700 (scaled down when needed, never up).
     Recipe tops are <= 4400 raw, so every top stays <= FLOOR_Y + 4500.
   Slots: idx0 = floor((k + 0.5) / 10 * PL), sides alternate, 8 slide attempts along the course, lateral steps of 500.
   Draw calls: at most 12 (6 geometries x solid/glow). No per-frame allocations. Glow breathes via one shared material.
   Teardown removes the group, disposes the group's InstancedMeshes, the six unit geometries and both materials. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'mushroommoon') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('mushroommoon l3', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var PI = Math.PI, TAU = PI * 2, SEED = 51303, COUNT = 10;
  var TRACK_MIN = 11000, TRACK_MAX = 18500, LAT_STEP = 500, SEP = 5000;
  var FLOOR_DROP = 2500, BASE_DROP = 20, CEIL_GAP = 700, RAW_TOP_MAX = 4400;
  var RIDGE_MIN = 20000, RIDGE_GAP = 3000, MIN_AVAIL = 300;
  /* palette: solid rock, stems, caps, crystals; glow colours */
  var ROCK = 0x231446, STEM = 0x3a2a70, PALE = 0xcdbcf0, CAP_A = 0x5a2ea8, CAP_B = 0x2a6f8a, CAP_C = 0x7a2a8c;
  var CRYS_A = 0x3a2088, CRYS_B = 0x4a2aa8;
  var G_TEAL = 0x6dffe6, G_TEAL2 = 0x7dffe0, G_PINK = 0xff8be8, G_VIOLET = 0xd28bff, G_LAV = 0xb89bff, G_LIME = 0xc9ff7a;

  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  /* one piece. g: unit geometry key; x,z: landmark space; y: base (centre for tor and ico); W: width (diameter);
     H: height (ignored by tor and ico). opts: sz (box depth), yaw, rx, rz, flat (ring lying flat), lean + dir (tilt outward
     along direction dir, in radians). Returns the piece with its horizontal reach wr and its top height above the base. */
  function pc(g, glow, x, y, z, W, H, col, o) {
    o = o || {};
    var rx = o.rx || 0, rz = o.rz || 0, yaw = o.yaw || 0, sx = W, sy, sz = W, top, wr, ny;
    if (o.flat) rx = PI / 2;
    if (o.lean) { rx = o.lean; yaw = PI / 2 - o.dir; }
    if (g === 'cap') { sy = 2 * H; top = y + H; wr = W / 2; }
    else if (g === 'cyl' || g === 'cone') { sy = H; top = y + H; wr = W / 2; }
    else if (g === 'box') { sy = H; sz = o.sz || W; top = y + H; wr = Math.sqrt(sx * sx + sz * sz) / 2; }
    else if (g === 'ico') { sy = W; sz = W; top = y + W / 2; wr = W / 2; }
    else {
      /* tor: outer diameter W (the tube adds 10 percent to the unit ring), vertical extent from the ring tilt */
      sx = W / 1.1; sy = sx; sz = sx;
      ny = Math.sin(rx);
      top = y + (W / 2) * Math.sqrt(Math.max(0, 1 - ny * ny)) + 0.05 * W;
      wr = W * 0.55;
    }
    if (o.lean) wr += H * Math.sin(o.lean);
    return { g: g, glow: !!glow, x: x, y: y, z: z, sx: sx, sy: sy, sz: sz, rx: rx, rz: rz, yaw: yaw, col: col, top: top, wr: wr };
  }

  /* a mushroom: pale stem plus dome cap, optional ring of three glow spores hanging under the cap */
  function mushroom(x, z, H, capW, capCol, glowCol) {
    var capH = 0.36 * capW, stemW = 0.17 * capW, stemH = H - capH, out = [], t, a;
    out.push(pc('cyl', false, x, 0, z, stemW, stemH, PALE));
    out.push(pc('cap', false, x, stemH, z, capW, capH, capCol));
    if (glowCol != null) {
      for (t = 0; t < 3; t++) {
        a = t * TAU / 3 + 0.5;
        out.push(pc('ico', true, x + Math.cos(a) * capW * 0.3, stemH - 150, z + Math.sin(a) * capW * 0.3, 160, 0, glowCol));
      }
    }
    return out;
  }

  /* ten recipes (each returns piece objects in landmark space, footprint centred on 0,0, y up from the base) */
  var LANDMARKS = [
    /* 1. elder mushroom */
    function (rnd) {
      var out = [
        pc('cyl', false, 0, 0, 0, 600, 3600, STEM),
        pc('cap', false, 0, 3050, 0, 3600, 1300, CAP_A),
        pc('tor', true, 0, 3050, 0, 3400, 0, G_TEAL, { flat: true })
      ];
      var k, a;
      for (k = 0; k < 8; k++) {
        a = k / 8 * TAU;
        out = out.concat(mushroom(Math.cos(a) * 1500, Math.sin(a) * 1500, 1100 + rnd() * 800, 900 + rnd() * 500, CAP_C, null));
      }
      return out;
    },
    /* 2. crystal crown */
    function (rnd) {
      var out = [
        pc('cone', false, 0, 0, 0, 700, 4400, CRYS_A),
        pc('ico', true, 0, 4230, 0, 320, 0, G_TEAL),
        pc('tor', true, 0, 60, 0, 3000, 0, G_PINK, { flat: true })
      ];
      var k, a;
      for (k = 0; k < 9; k++) {
        a = k / 9 * TAU;
        out.push(pc('cone', false, Math.cos(a) * 1300, 0, Math.sin(a) * 1300, 450, 2400 + rnd() * 1400,
          (k % 2) ? CRYS_B : CRYS_A, { lean: 0.3, dir: a }));
      }
      return out;
    },
    /* 3. spore arch */
    function (rnd) {
      var tx = 1400 - 2600 * Math.sin(0.15), ty = 2600 * Math.cos(0.15);
      var out = [
        pc('cyl', false, 1400, 0, 0, 380, 2600, PALE, { lean: 0.15, dir: PI }),
        pc('cyl', false, -1400, 0, 0, 380, 2600, PALE, { lean: 0.15, dir: 0 }),
        pc('cap', false, tx, ty, 0, 1200, 600, CAP_B),
        pc('cap', false, -tx, ty, 0, 1200, 600, CAP_B),
        pc('tor', true, 0, 2500, 0, 2900, 0, G_LAV)
      ];
      var k;
      for (k = 0; k < 5; k++) {
        out.push(pc('ico', true, -800 + k * 400, 1500 + rnd() * 800, (rnd() - 0.5) * 200, 220, 0, (k % 2) ? G_VIOLET : G_TEAL2));
      }
      return out;
    },
    /* 4. stone circle */
    function () {
      var out = [], k, a;
      for (k = 0; k < 12; k++) {
        a = k / 12 * TAU;
        out.push(pc('box', false, Math.cos(a) * 1600, 0, Math.sin(a) * 1600, 320, 1700, ROCK, { sz: 220, yaw: PI / 2 - a }));
      }
      for (k = 0; k < 12; k += 2) {
        a = (k + 0.5) / 12 * TAU;
        out.push(pc('box', false, Math.cos(a) * 1600, 1700, Math.sin(a) * 1600, 900, 180, ROCK, { sz: 240, yaw: -a - PI / 2 }));
      }
      out.push(pc('ico', true, 0, 2300, 0, 500, 0, G_TEAL2));
      out.push(pc('tor', true, 0, 2300, 0, 1200, 0, G_VIOLET, { flat: true }));
      return out;
    },
    /* 5. shelf tower */
    function () {
      var out = [pc('cyl', false, 0, 0, 0, 700, 4000, STEM)];
      var tiers = [[3600, 1400, CAP_A], [2600, 2600, CAP_B], [1700, 3700, CAP_C]], t, W, Y;
      for (t = 0; t < tiers.length; t++) {
        W = tiers[t][0]; Y = tiers[t][1];
        out.push(pc('cap', false, 0, Y, 0, W, 0.3 * W, tiers[t][2]));
        out.push(pc('tor', true, 0, Y - 30, 0, W * 1.02, 0, G_LIME, { flat: true }));
      }
      return out;
    },
    /* 6. shattered moonlet */
    function (rnd) {
      var out = [pc('ico', false, 0, 300, 0, 3000, 0, CRYS_A)];
      var k, a, r, W;
      for (k = 0; k < 7; k++) {
        a = k / 7 * TAU + rnd() * 0.4;
        r = 1600 + rnd() * 400;
        W = 300 + rnd() * 500;
        out.push(pc('ico', false, Math.cos(a) * r, W * 0.35, Math.sin(a) * r, W, 0, ROCK));
      }
      out.push(pc('tor', true, 0, 900, 0, 3400, 0, G_TEAL, { rx: 0.5, rz: 0.3 }));
      for (k = 0; k < 4; k++) {
        a = k / 4 * TAU + rnd() * 0.5;
        out.push(pc('cone', false, Math.cos(a) * 400, 1500, Math.sin(a) * 400, 300, 1200, CRYS_B, { lean: 0.2, dir: a }));
      }
      return out;
    },
    /* 7. beacon spire */
    function () {
      var out = [
        pc('cyl', false, 0, 0, 0, 260, 4000, PALE),
        pc('tor', true, 0, 1500, 0, 1200, 0, G_TEAL, { flat: true }),
        pc('tor', true, 0, 2500, 0, 900, 0, G_PINK, { flat: true }),
        pc('tor', true, 0, 3400, 0, 600, 0, G_LIME, { flat: true }),
        pc('ico', true, 0, 4150, 0, 420, 0, G_TEAL2)
      ];
      var k, a;
      for (k = 0; k < 6; k++) {
        a = k / 6 * TAU;
        out.push(pc('cone', false, Math.cos(a) * 500, 0, Math.sin(a) * 500, 350, 1300, CRYS_A));
      }
      return out;
    },
    /* 8. twin-cap grove */
    function (rnd) {
      var caps = [CAP_A, CAP_B, CAP_C, CAP_A, CAP_B], glows = [G_TEAL, G_PINK, G_LIME, G_TEAL, G_PINK];
      var out = [], k, a, x, z;
      for (k = 0; k < 5; k++) {
        if (k === 0) { x = 0; z = 0; }
        else { a = (k - 1) / 4 * TAU + PI / 4; x = Math.cos(a) * 1200; z = Math.sin(a) * 1200; }
        out = out.concat(mushroom(x, z, 2400 + rnd() * 1800, 1500 + rnd() * 1100, caps[k], glows[k]));
      }
      return out;
    }
  ];

  function build(ctx) {
    var T = ctx.THREE || window.THREE, path = ctx.path;
    if (!T || !path || path.length < 8 || !ctx.add) return null;
    var PL = path.length, PX = [], PY = [], PZ = [], RX = [], RZ = [], i, j, k, a2;
    var minX = 1e30, maxX = -1e30, minY = 1e30, minZ = 1e30, maxZ = -1e30;
    for (i = 0; i < PL; i++) {
      var p = path[i].p, r = path[i].r, rl = Math.sqrt(r[0] * r[0] + r[2] * r[2]) || 1;
      PX.push(p[0]); PY.push(p[1]); PZ.push(p[2]);
      RX.push(r[0] / rl); RZ.push(r[2] / rl);
      if (p[0] < minX) minX = p[0];
      if (p[0] > maxX) maxX = p[0];
      if (p[1] < minY) minY = p[1];
      if (p[2] < minZ) minZ = p[2];
      if (p[2] > maxZ) maxZ = p[2];
    }
    var FLOOR_Y = minY - FLOOR_DROP, BASE_Y = FLOOR_Y - BASE_DROP;
    var cxB = (minX + maxX) / 2, czB = (minZ + maxZ) / 2;
    var halfW = (maxX - minX) / 2, halfD = (maxZ - minZ) / 2;
    var R0 = Math.max(RIDGE_MIN, Math.hypot(halfW, halfD) + RIDGE_MIN);

    var rnd = prng(SEED), geoArr = [], ims = [], placed = [], buckets = {}, order = [], dead = false;
    var mtx = new T.Matrix4(), qu = new T.Quaternion(), eu = new T.Euler(), sc = new T.Vector3(), ps = new T.Vector3(), tc = new T.Color();

    function track(g) { geoArr.push(g); return g; }
    var GEO = {
      cyl: track(new T.CylinderGeometry(0.5, 0.5, 1, 8).translate(0, 0.5, 0)),
      cap: track(new T.SphereGeometry(0.5, 14, 6, 0, TAU, 0, PI / 2)),
      cone: track(new T.ConeGeometry(0.5, 1, 5).translate(0, 0.5, 0)),
      tor: track(new T.TorusGeometry(0.5, 0.05, 6, 24)),
      ico: track(new T.IcosahedronGeometry(0.5, 0)),
      box: track(new T.BoxGeometry(1, 1, 1).translate(0, 0.5, 0))
    };
    var SOLID = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.75, metalness: 0, flatShading: true, emissive: 0x0d0830 });
    var GLOW = new T.MeshBasicMaterial({ color: 0xffffff });

    var group = new T.Group();
    group.matrixAutoUpdate = false;
    group.frustumCulled = false;
    ctx.add(group);

    /* search for a slot: nearest course distance, lowest course point within reach, ridge ring and spacing tests */
    function findSpot(k, rawR, rawTop) {
      var idx0 = Math.floor((k + 0.5) / COUNT * PL), step = Math.max(1, Math.floor(PL / COUNT / 4));
      var sides = (k % 2) ? [1, -1] : [-1, 1];
      var reach = TRACK_MAX + rawR, lim = reach * reach;
      var att, si, lat, idx, ax, az, ox, oz, x, z, q, dx, dz, d, best, my, avail, S, R, dist, pj, ok;
      for (att = 0; att < 8; att++) {
        idx = (idx0 + att * step) % PL;
        ax = RX[idx]; az = RZ[idx]; ox = PX[idx]; oz = PZ[idx];
        for (si = 0; si < 2; si++) {
          for (lat = TRACK_MIN; lat <= TRACK_MAX; lat += LAT_STEP) {
            x = ox + ax * sides[si] * lat;
            z = oz + az * sides[si] * lat;
            best = 1e30; my = 1e30;
            for (q = 0; q < PL; q++) {
              dx = x - PX[q]; dz = z - PZ[q]; d = dx * dx + dz * dz;
              if (d < best) best = d;
              if (d < lim && PY[q] < my) my = PY[q];
            }
            if (my > 1e29) my = minY;
            dist = Math.sqrt(best);
            avail = (my - CEIL_GAP) - BASE_Y;
            if (avail < MIN_AVAIL) continue;
            S = Math.min(1, avail / rawTop);
            R = rawR * S;
            if (dist - R < TRACK_MIN || dist + R > TRACK_MAX) continue;
            if (Math.hypot(x - cxB, z - czB) + R > R0 - RIDGE_GAP) continue;
            ok = true;
            for (pj = 0; pj < placed.length; pj++) {
              if (Math.hypot(x - placed[pj].x, z - placed[pj].z) < SEP) { ok = false; break; }
            }
            if (ok) return { x: x, z: z, S: S, R: R };
          }
        }
      }
      return null;
    }

    for (k = 0; k < COUNT; k++) {
      var recipe = LANDMARKS[k % LANDMARKS.length], pieces = recipe(rnd), yawL = rnd() * TAU;
      var rawR = 0, rawTop = 0, pi, pp, rr;
      for (pi = 0; pi < pieces.length; pi++) {
        pp = pieces[pi];
        rr = Math.sqrt(pp.x * pp.x + pp.z * pp.z) + pp.wr;
        if (rr > rawR) rawR = rr;
        if (pp.top > rawTop) rawTop = pp.top;
      }
      if (rawTop > RAW_TOP_MAX) { console.error('mushroommoon l3 recipe too tall', k, rawTop); continue; }
      var spot = findSpot(k, rawR, rawTop);
      if (!spot) continue;
      placed.push(spot);
      var S = spot.S, cY = Math.cos(yawL), sY = Math.sin(yawL);
      for (pi = 0; pi < pieces.length; pi++) {
        var P = pieces[pi], lx = P.x * S, lz = P.z * S;
        ps.set(spot.x + lx * cY + lz * sY, BASE_Y + P.y * S, spot.z - lx * sY + lz * cY);
        eu.set(P.rx, yawL + P.yaw, P.rz, 'YXZ');
        qu.setFromEuler(eu);
        sc.set(P.sx * S, P.sy * S, P.sz * S);
        mtx.compose(ps, qu, sc);
        var key = P.g + (P.glow ? '|G' : '|S');
        if (!buckets[key]) { buckets[key] = { g: P.g, glow: P.glow, items: [] }; order.push(key); }
        buckets[key].items.push({ m: mtx.clone(), c: P.col });
      }
    }

    /* one InstancedMesh per bucket, per-instance colour */
    for (j = 0; j < order.length; j++) {
      var b = buckets[order[j]], n = b.items.length, im = new T.InstancedMesh(GEO[b.g], b.glow ? GLOW : SOLID, n), t2;
      for (t2 = 0; t2 < n; t2++) {
        im.setMatrixAt(t2, b.items[t2].m);
        im.setColorAt(t2, tc.setHex(b.items[t2].c));
      }
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.castShadow = false;
      im.receiveShadow = false;
      im.frustumCulled = false;
      im.matrixAutoUpdate = false;
      im.updateMatrix();
      group.add(im);
      ims.push(im);
    }

    /* the only animation: the glow breathes in brightness, shared by every glow bucket */
    if (typeof ctx.addAnimated === 'function') {
      ctx.addAnimated(function (t) {
        if (dead) return;
        GLOW.color.setScalar(0.82 + 0.18 * Math.sin(t * 0.8));
      });
    }

    return function () {
      dead = true;
      try { if (group.parent) group.parent.remove(group); } catch (e) {}
      for (a2 = 0; a2 < ims.length; a2++) { try { ims[a2].dispose(); } catch (e) {} }
      for (a2 = 0; a2 < geoArr.length; a2++) { try { geoArr[a2].dispose(); } catch (e) {} }
      try { SOLID.dispose(); } catch (e) {}
      try { GLOW.dispose(); } catch (e) {}
      ims.length = 0; geoArr.length = 0; placed.length = 0; order.length = 0; buckets = {};
    };
  }
})();
