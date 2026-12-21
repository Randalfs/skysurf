/* FORTNITE - valley floor layer 1 (band d = 3000..6500 from the course, both sides).
   Low cartoon vegetation and ground detail on the bare grass floor: round trees in clumps, cone pines, bushes,
   lavender boulders, ponds with boulder and bush rims, field quilts and flower dots inside the quilts and around ponds.
   Wraps the base 'fortnite' theme (theme_fortnite.js) and adds one THREE.Group of nine InstancedMesh draw calls.
   Every object clears the course by BAND_LO plus its own footprint, and its top stays under the lowest course point
   within reach minus 700 and under 1200 above the floor, so nothing enters the flight space. No shadows, no
   animation, no textures, no per-frame work. The teardown removes the group and disposes every geometry, material
   and InstancedMesh created here. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'fortnite') base = list[i];
  if (!base || typeof base.apply !== 'function' || base.__l1) return;
  base.__l1 = true;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('fortnite l1', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var TAU = Math.PI * 2;
  var BAND_LO = 3000, BAND_HI = 6500, FLOOR_OFF = 2500, CAP_GAP = 700, MAX_TOP = 1200, SINK = 20, SEED = 5101;
  /* palette from theme_fortnite.js: dark/light canopy pairs, trunks, lavender rock, crate/quilt colours, flowers */
  var TREE_PAIRS = [[0x2fd35a, 0x6af07a], [0x1fbf9a, 0x66f0c0], [0xff9a3a, 0xffd23a], [0xff5aa8, 0xffa0d0]];
  var TRUNKS = [0x8a5230, 0x9a5a2e, 0xb06a34];
  var TEAL = [0x1fbf9a, 0x66f0c0];
  var BUSHES = [0x2fd35a, 0x6af07a, 0xff5aa8, 0xffa0d0];
  var ROCKS = [0x9e80d9, 0x7352b3, 0xc4cbe8];
  var QUILTS = [0xffd23a, 0xff9a3a, 0x6af07a, 0xffa0d0];
  var FLOWERS = [0xffe14a, 0xff3d8a, 0xffffff, 0x2fd0ff];
  var POND_COL = 0x2fb8ff, POND_EMI = 0x1a6fb0;
  var KINDS = ['trunk', 'lower', 'upper', 'cone', 'bush', 'rock', 'pond', 'quilt', 'flower'];

  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function pick(arr, r) { return arr[Math.floor(r() * arr.length)]; }
  /* largest height factor (<= 1) that keeps a total height Htot inside the room avail and the 1200 cap */
  function fitK(Htot, avail) { return Math.min(1, avail / Htot, MAX_TOP / Htot); }

  function build(ctx) {
    var T = ctx.THREE || window.THREE, RAW = ctx.path;
    if (!T || !RAW || RAW.length < 8) return null;
    var pts = [], q, PL, floorY = 1e18, n, k, c, t, tries, l;
    for (q = 0; q < RAW.length; q++) {
      var Pt = RAW[q];
      if (Pt && Pt.p && Pt.r && isFinite(Pt.p[0]) && isFinite(Pt.p[1]) && isFinite(Pt.p[2]) && isFinite(Pt.r[0]) && isFinite(Pt.r[2])) pts.push(Pt);
    }
    PL = pts.length;
    if (PL < 8) return null;
    for (q = 0; q < PL; q++) if (pts[q].p[1] < floorY) floorY = pts[q].p[1];
    floorY -= FLOOR_OFF;

    var rnd = prng(SEED), group = new T.Group(), geos = [], mats = [], ims = [], REC = {}, quilts = [], ponds = [];
    for (k = 0; k < KINDS.length; k++) REC[KINDS[k]] = [];

    /* nearest course point to (x,z), and the lowest course point within reach */
    function scan(x, z, reach) {
      var best = 1e18, minY = 1e18, bi = 0, lim = reach * reach, n2, dx, dz, d, Qp;
      for (n2 = 0; n2 < PL; n2++) {
        Qp = pts[n2]; dx = x - Qp.p[0]; dz = z - Qp.p[2]; d = dx * dx + dz * dz;
        if (d < best) { best = d; bi = n2; }
        if (d < lim && Qp.p[1] < minY) minY = Qp.p[1];
      }
      return { d: Math.sqrt(best), i: bi, minY: minY };
    }
    /* room above the floor at (x,z) for a footprint of radius R, or null when the band or the height test fails */
    function probe(x, z, R) {
      var s = scan(x, z, BAND_HI + R + 3000);
      if (!(s.d - R >= BAND_LO && s.d + R <= BAND_HI)) return null;
      var avail = (s.minY - CAP_GAP) - floorY;
      return avail >= 300 ? avail : null;
    }
    /* point on the course's right-hand side (side = +1) or left (side = -1), lat units out from path index idx */
    function offsetFrom(idx, side, lat) {
      var Qp = pts[idx], rx = Qp.r[0], rz = Qp.r[2], rl = Math.sqrt(rx * rx + rz * rz) || 1, f = side * lat / rl;
      return { x: Qp.p[0] + rx * f, z: Qp.p[2] + rz * f };
    }
    /* test one exact position */
    function tryAt(x, z, R) {
      var av = probe(x, z, R);
      return av === null ? null : { x: x, z: z, av: av };
    }
    /* random course index (uniform along the whole course), random side, lat in [lo, hi]; a few tries */
    function spot(lo, hi, R, n3) {
      for (var t2 = 0; t2 < n3; t2++) {
        var o = offsetFrom(Math.floor(rnd() * PL), rnd() < 0.5 ? -1 : 1, lo + rnd() * (hi - lo));
        var s2 = tryAt(o.x, o.z, R);
        if (s2) return s2;
      }
      return null;
    }
    /* record: [x, y, z, sx, sy, sz, yaw, colour or null] */
    function put(kind, x, y, z, sx, sy, sz, yaw, col) { REC[kind].push([x, y, z, sx, sy, sz, yaw, col]); }

    var base0 = floorY - SINK, cen, cnt, pair, ang, rad, x, z, h, hh, fr, av, sp, rb, rr, qw, qd, qr, qa, pr, ph, a, rbr, rad2;

    /* 1. round trees: 90 clumps of 4..7 trees within 450 units, every tree tested on its own */
    for (c = 0; c < 90; c++) {
      cen = offsetFrom(Math.floor(rnd() * PL), rnd() < 0.5 ? -1 : 1, 3600 + rnd() * 2300);
      cnt = 4 + Math.floor(rnd() * 4);
      pair = pick(TREE_PAIRS, rnd);
      for (t = 0; t < cnt; t++) {
        for (tries = 0; tries < 3; tries++) {
          ang = rnd() * TAU; rad = Math.sqrt(rnd()) * 450;
          x = cen.x + Math.cos(ang) * rad; z = cen.z + Math.sin(ang) * rad;
          h = 500 + rnd() * 600;
          av = probe(x, z, h * 0.4);
          if (av === null) continue;
          hh = h * fitK(h * 1.12, av);
          put('trunk', x, base0, z, hh * 0.16, hh * 0.55, hh * 0.16, 0, pick(TRUNKS, rnd));
          put('lower', x, base0 + hh * 0.62, z, hh * 0.36, hh * 0.30, hh * 0.36, 0, pair[0]);
          put('upper', x + hh * 0.1, base0 + hh * 0.9, z, hh * 0.26, hh * 0.22, hh * 0.26, 0, pair[1]);
          break;
        }
      }
    }

    /* 2. cone pines: 220 single pines, three stacked teal cones each on a trunk */
    for (n = 0; n < 220; n++) {
      h = 600 + rnd() * 600;
      sp = spot(3000, 6500, h * 0.4, 3);
      if (!sp) continue;
      hh = h * fitK(h * 1.18, sp.av);
      put('trunk', sp.x, base0, sp.z, hh * 0.16, hh * 0.55, hh * 0.16, 0, pick(TRUNKS, rnd));
      for (l = 0; l < 3; l++) {
        rr = hh * (0.38 - l * 0.09);
        put('cone', sp.x, base0 + hh * (0.45 + l * 0.22), sp.z, rr, hh * 0.36, rr, 0, TEAL[l % 2]);
      }
    }

    /* 3. bushes: squashed spheres sitting on the floor */
    for (n = 0; n < 400; n++) {
      rb = 90 + rnd() * 130;
      sp = spot(3000, 6500, rb, 3);
      if (!sp) continue;
      put('bush', sp.x, floorY + rb * 0.25, sp.z, rb, rb * 0.7, rb, 0, pick(BUSHES, rnd));
    }

    /* 4. lavender boulders with random yaw */
    for (n = 0; n < 260; n++) {
      rr = 120 + rnd() * 260;
      sp = spot(3000, 6500, rr, 3);
      if (!sp) continue;
      put('rock', sp.x, floorY + rr * 0.32, sp.z, rr, rr * 0.8, rr, rnd() * TAU, pick(ROCKS, rnd));
    }

    /* 5. ponds: 26 discs sunk 4 below the floor, top 20 above it, each with 8 boulders and 6 bushes on its rim */
    for (n = 0; n < 26; n++) {
      pr = 500 + rnd() * 400;
      sp = spot(3000, 6500, pr + 250, 4);
      if (!sp) continue;
      ponds.push({ x: sp.x, z: sp.z, r: pr });
      put('pond', sp.x, floorY + 8, sp.z, pr, 24, pr, 0, null);
      ph = rnd() * TAU;
      for (k = 0; k < 8; k++) {
        a = ph + k / 8 * TAU + (rnd() - 0.5) * 0.3; rad2 = pr + 40 + rnd() * 120; rbr = 120 + rnd() * 140;
        var rimB = tryAt(sp.x + Math.cos(a) * rad2, sp.z + Math.sin(a) * rad2, rbr);
        if (rimB) put('rock', rimB.x, floorY + rbr * 0.32, rimB.z, rbr, rbr * 0.8, rbr, rnd() * TAU, pick(ROCKS, rnd));
      }
      for (k = 0; k < 6; k++) {
        a = ph + (k + 0.5) / 6 * TAU + (rnd() - 0.5) * 0.3; rad2 = pr + 200 + rnd() * 120; rb = 90 + rnd() * 70;
        var rimL = tryAt(sp.x + Math.cos(a) * rad2, sp.z + Math.sin(a) * rad2, rb);
        if (rimL) put('bush', rimL.x, floorY + rb * 0.25, rimL.z, rb, rb * 0.7, rb, 0, pick(BUSHES, rnd));
      }
    }

    /* 6. field quilts: flat coloured boxes, top 26 above the floor, half diagonal as footprint */
    for (n = 0; n < 40; n++) {
      qw = 500 + rnd() * 400; qd = 500 + rnd() * 400; qr = Math.sqrt(qw * qw + qd * qd) / 2; qa = rnd() * TAU;
      sp = spot(3000, 6500, qr, 4);
      if (!sp) continue;
      put('quilt', sp.x, floorY + 11, sp.z, qw, 30, qd, qa, pick(QUILTS, rnd));
      quilts.push({ x: sp.x, z: sp.z, w: qw, d: qd, a: qa });
    }

    /* 7. flower dots: resting on the floor, mostly inside the quilts, the rest around the ponds */
    for (n = 0; n < 500; n++) {
      fr = 35 + rnd() * 25;
      var fx, fz, useQ = quilts.length > 0 && (rnd() < 0.7 || ponds.length === 0);
      if (useQ) {
        var Qd = quilts[Math.floor(rnd() * quilts.length)];
        var u = (rnd() - 0.5) * Qd.w * 0.9, v = (rnd() - 0.5) * Qd.d * 0.9, ca = Math.cos(Qd.a), sa = Math.sin(Qd.a);
        fx = Qd.x + u * ca + v * sa; fz = Qd.z - u * sa + v * ca;
      } else if (ponds.length > 0) {
        var Pd = ponds[Math.floor(rnd() * ponds.length)], an = rnd() * TAU, dd = Pd.r + 80 + rnd() * 320;
        fx = Pd.x + Math.cos(an) * dd; fz = Pd.z + Math.sin(an) * dd;
      } else continue;
      if (!tryAt(fx, fz, 60)) continue;
      put('flower', fx, floorY + fr * 0.6, fz, fr, fr, fr, 0, pick(FLOWERS, rnd));
    }

    /* geometry and materials: one unit geometry per shape, one white lambert shared by all instance-coloured meshes */
    function G(geo) { geos.push(geo); return geo; }
    var trunkGeo = G(new T.CylinderGeometry(0.5, 0.8, 1, 6)); trunkGeo.translate(0, 0.5, 0);
    var canopyGeo = G(new T.SphereGeometry(1, 7, 5));
    var coneGeo = G(new T.ConeGeometry(1, 1.6, 7));
    var bushGeo = G(new T.SphereGeometry(1, 6, 4));
    var rockGeo = G(new T.DodecahedronGeometry(1, 0));
    var pondGeo = G(new T.CylinderGeometry(1, 1, 1, 20));
    var quiltGeo = G(new T.BoxGeometry(1, 1, 1));
    var flowerGeo = G(new T.SphereGeometry(1, 5, 3));
    var mWhite = new T.MeshLambertMaterial({ color: 0xffffff, flatShading: true });
    var mPond = new T.MeshLambertMaterial({ color: POND_COL, emissive: POND_EMI, emissiveIntensity: 0.35, flatShading: true });
    mats.push(mWhite, mPond);

    var scPos = new T.Vector3(), scScl = new T.Vector3(), scQ = new T.Quaternion(), scM = new T.Matrix4(), scCol = new T.Color(), AXIS = new T.Vector3(0, 1, 0);
    /* one InstancedMesh per shape: matrices and colours filled from the records, count = records (0 skips) */
    function commit(kind, geo, mat) {
      var recs = REC[kind], j, rec;
      if (!recs.length) return;
      var im = new T.InstancedMesh(geo, mat, recs.length);
      for (j = 0; j < recs.length; j++) {
        rec = recs[j];
        scPos.set(rec[0], rec[1], rec[2]);
        scQ.setFromAxisAngle(AXIS, rec[6]);
        scScl.set(rec[3], rec[4], rec[5]);
        scM.compose(scPos, scQ, scScl);
        im.setMatrixAt(j, scM);
        if (rec[7] !== null) im.setColorAt(j, scCol.setHex(rec[7]));
      }
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.computeBoundingSphere();
      im.castShadow = false; im.receiveShadow = false;
      group.add(im); ims.push(im);
    }
    commit('trunk', trunkGeo, mWhite);
    commit('lower', canopyGeo, mWhite);
    commit('upper', canopyGeo, mWhite);
    commit('cone', coneGeo, mWhite);
    commit('bush', bushGeo, mWhite);
    commit('rock', rockGeo, mWhite);
    commit('pond', pondGeo, mPond);
    commit('quilt', quiltGeo, mWhite);
    commit('flower', flowerGeo, mWhite);

    ctx.add(group);

    return function () {
      try { if (group.parent) group.parent.remove(group); } catch (e) {}
      var a2;
      for (a2 = 0; a2 < ims.length; a2++) { try { ims[a2].dispose(); } catch (e) {} }
      for (a2 = 0; a2 < geos.length; a2++) { try { geos[a2].dispose(); } catch (e) {} }
      for (a2 = 0; a2 < mats.length; a2++) { try { mats[a2].dispose(); } catch (e) {} }
      ims.length = 0; geos.length = 0; mats.length = 0;
    };
  }
})();
