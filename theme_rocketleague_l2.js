/* ROCKET LEAGUE - detail layer 2: the boost depot, mid-distance landmarks on the LEFT of the course only.
   Wraps the base 'rocketleague' theme (theme_rocketleague.js) and adds eight landmarks cycling through four recipes:
   boost pad plaza, boost pillar cluster, giant ball on a pedestal, hex dome; plus flat glow strips that radiate away
   from the track. Every landmark centre sits 9000-13000 units from the nearest course point (footprint included) on
   the minus-right side only, and its top is capped 700 units under the lowest course point within reach. Built as
   shared InstancedMeshes, one per geometry/material bucket (about ten draw calls), no shadows, no per-frame
   allocations, deterministic placement from a fixed seed. Teardown removes and disposes everything created here. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'rocketleague') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('rocketleague l2', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var PI = Math.PI, TWO_PI = 2 * PI;
  var SEED = 9202, NSLOT = 8, LAT_STEP = 500, D_MIN = 9000, D_MAX = 13000, D_CAP = 13500;
  var R_MAX = 1500, CLEAR_GAP = 400, CEIL_GAP = 700, CEIL_REACH = 8000, H_MAX = 3200, MIN_AVAIL = 400;
  var FLOOR_DROP = 2500, STRIP_W = 60, STRIP_Y = 6, STRIP_ATT = 0.4, ATTEMPTS = 7, TUBE = 1.05;
  /* how far up a unit geometry reaches, as a multiple of its vertical scale (unit cylinders and ball are 1 and 2 tall) */
  var TOPK = { cylDark: 1, cylGlow: 1, hexDark: 1, discDark: 0, discGlow: 0, torusGlow: 0, ball: 2, dome: 1, ringTilt: 1 };
  var BUCKETS = ['cylDark', 'cylGlow', 'hexDark', 'discDark', 'discGlow', 'torusGlow', 'ball', 'dome', 'ringTilt', 'strip'];

  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  /* one landmark part in landmark space: bucket name, centre x/y/z, horizontal and vertical scale, optional glow key and tilt */
  function pt(b, x, y, z, s, sy, c, rx) {
    return { b: b, x: x, y: y, z: z, sx: s, sy: sy, c: c || null, rx: rx || 0,
      ext: Math.sqrt(x * x + z * z) + s * TUBE, top: y + sy * TOPK[b] };
  }

  /* four recipes, cycled over the eight slots. Glow parts carry a colour key: 'O' orange, 'B' blue */
  var RECIPES = [
    /* A. boost pad plaza: a glowing orange disc, three rings and six pylons with orange caps around the rim */
    function () {
      var out = [pt('discGlow', 0, 8, 0, 1200, 1200, 'O'), pt('torusGlow', 0, 20, 0, 1300, 1300, 'O'),
        pt('torusGlow', 0, 22, 0, 1000, 1000, 'B'), pt('torusGlow', 0, 24, 0, 600, 600, 'O')], k, a, x, z;
      for (k = 0; k < 6; k++) {
        a = k / 6 * TWO_PI; x = Math.cos(a) * 1200; z = Math.sin(a) * 1200;
        out.push(pt('cylDark', x, 0, z, 60, 500));
        out.push(pt('cylGlow', x, 500, z, 75, 40, 'O'));
      }
      return out;
    },
    /* B. boost pillar cluster: seven glowing orange pillars on a dark hex base, the tallest in the centre */
    function (rnd) {
      var out = [pt('hexDark', 0, 0, 0, 900, 120), pt('cylGlow', 0, 120, 0, 140, 3000, 'O')], k, a;
      for (k = 0; k < 6; k++) {
        a = k / 6 * TWO_PI + 0.3;
        out.push(pt('cylGlow', Math.cos(a) * 500, 120, Math.sin(a) * 500, 90 + rnd() * 40, 1200 + rnd() * 800, 'O'));
      }
      return out;
    },
    /* C. giant ball on a pedestal: a dark hex pedestal, a pale faceted ball and one tilted blue ring */
    function () {
      return [pt('hexDark', 0, 0, 0, 700, 500), pt('ball', 0, 500, 0, 800, 800),
        pt('ringTilt', 0, 1300, 0, 1100, 1100, null, 1.0)];
    },
    /* D. hex dome: a dark disc under a wireframe half-sphere, with a blue glow ring at its foot */
    function () {
      return [pt('discDark', 0, 4, 0, 1300, 1300), pt('dome', 0, 0, 0, 1300, 1300),
        pt('torusGlow', 0, 12, 0, 1300, 1300, 'B')];
    }
  ];

  function build(ctx) {
    var T = ctx.THREE || window.THREE, PATH = ctx.path;
    if (!T || !PATH || PATH.length < 8 || !ctx.add) return null;
    var PL = PATH.length, PX = new Float64Array(PL), PY = new Float64Array(PL), PZ = new Float64Array(PL);
    var RX = new Float64Array(PL), RZ = new Float64Array(PL), q, globalMinY = 1e30;
    for (q = 0; q < PL; q++) {
      var P0 = PATH[q].p, R0 = PATH[q].r, rl;
      PX[q] = P0[0]; PY[q] = P0[1]; PZ[q] = P0[2];
      if (P0[1] < globalMinY) globalMinY = P0[1];
      rl = Math.sqrt(R0[0] * R0[0] + R0[2] * R0[2]) || 1;
      RX[q] = R0[0] / rl; RZ[q] = R0[2] / rl;
    }
    var FLOOR_Y = globalMinY - FLOOR_DROP;
    var rnd = prng(SEED), step = Math.max(1, Math.floor(PL / 32));
    var alive = true, group = new T.Group();

    /* shared materials, one set per build; instance colours carry the blue and orange glows at 0.8 for bloom */
    var dark = new T.MeshStandardMaterial({ color: 0x0c1238, roughness: 0.45, metalness: 0.6 });
    var glow = new T.MeshBasicMaterial({ color: 0xffffff });
    var ballM = new T.MeshStandardMaterial({ color: 0xdfe6ff, metalness: 0.4, roughness: 0.25, flatShading: true });
    var domeM = new T.MeshBasicMaterial({ color: new T.Color(0x2ab4ff).multiplyScalar(0.6), wireframe: true });
    var ringM = new T.MeshBasicMaterial({ color: new T.Color(0x2ab4ff).multiplyScalar(0.8) });
    var stripM = new T.MeshBasicMaterial({ color: 0xffffff, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    var MATS = { cylDark: dark, cylGlow: glow, hexDark: dark, discDark: dark, discGlow: glow, torusGlow: glow,
      ball: ballM, dome: domeM, ringTilt: ringM, strip: stripM };
    var ALL_MATS = [dark, glow, ballM, domeM, ringM, stripM];
    var COL = { B: new T.Color(0x2ab4ff).multiplyScalar(0.8), O: new T.Color(0xff7a1a).multiplyScalar(0.8),
      DB: new T.Color(0x1b3f8a), DO: new T.Color(0x8a3a10) };

    /* unit geometries, each with its base at y = 0 (the ball is lifted so its base sits at 0 too) */
    function cyl() { var g = new T.CylinderGeometry(1, 1, 1, 24, 1, false); g.translate(0, 0.5, 0); return g; }
    function hex() { var g = new T.CylinderGeometry(1, 1, 1, 6, 1, false); g.translate(0, 0.5, 0); return g; }
    function disc() { return new T.CircleGeometry(1, 32).rotateX(-PI / 2); }
    function torusFlat() { return new T.TorusGeometry(1, 0.02, 6, 48).rotateX(PI / 2); }
    function ringGeo() { return new T.TorusGeometry(1, 0.025, 6, 48); }
    function ballGeo() { return new T.IcosahedronGeometry(1, 2).translate(0, 1, 0); }
    function domeGeo() { return new T.SphereGeometry(1, 12, 6, 0, TWO_PI, 0, PI / 2); }
    function stripGeo() { return new T.PlaneGeometry(1, 1).rotateX(-PI / 2); }
    var GEO = { cylDark: cyl, cylGlow: cyl, hexDark: hex, discDark: disc, discGlow: disc, torusGlow: torusFlat,
      ball: ballGeo, dome: domeGeo, ringTilt: ringGeo, strip: stripGeo };

    /* nearest course point to (x,z); lowest course point within reach; signed side of the right vector at point i */
    function nearest(x, z) {
      var best = 1e30, bi = 0, q, dx, dz, d;
      for (q = 0; q < PL; q++) { dx = x - PX[q]; dz = z - PZ[q]; d = dx * dx + dz * dz; if (d < best) { best = d; bi = q; } }
      return { d: Math.sqrt(best), i: bi };
    }
    function lowY(x, z, reach) {
      var lim = reach * reach, m = 1e30, q, dx, dz;
      for (q = 0; q < PL; q++) { dx = x - PX[q]; dz = z - PZ[q]; if (dx * dx + dz * dz <= lim && PY[q] < m) m = PY[q]; }
      return m < 1e29 ? m : globalMinY;
    }
    function sideOf(x, z, i) { return (x - PX[i]) * RX[i] + (z - PZ[i]) * RZ[i]; }
    function tooClose(x, z, R, others) {
      for (var n = 0; n < others.length; n++) {
        var o = others[n], dx = x - o.x, dz = z - o.z;
        if (Math.sqrt(dx * dx + dz * dz) < R + o.R + CLEAR_GAP) return true;
      }
      return false;
    }

    var buckets = {}, placed = [];
    var pos = new T.Vector3(), vs = new T.Vector3(), eu = new T.Euler(), qu = new T.Quaternion(), mtx = new T.Matrix4();
    function pushInst(name, x, y, z, rx, ry, sx, sy, sz, c) {
      var b = buckets[name];
      if (!b) b = buckets[name] = { mats: [], cols: [] };
      pos.set(x, y, z); eu.set(rx, ry, 0, 'YXZ'); qu.setFromEuler(eu); vs.set(sx, sy, sz);
      mtx.compose(pos, qu, vs);
      b.mats.push(mtx.clone());
      if (c) b.cols.push(COL[c]);
    }

    for (var k = 0; k < NSLOT; k++) {
      var parts = RECIPES[k % 4](rnd), R = 0, T0 = 0, pi, spot = null, att, lat, idx, x, z, nr, cap, avail;
      for (pi = 0; pi < parts.length; pi++) {
        if (parts[pi].ext > R) R = parts[pi].ext;
        if (parts[pi].top > T0) T0 = parts[pi].top;
      }
      if (R > R_MAX || T0 <= 0) continue;

      /* slide along the course in slots; for each slot step the lateral offset outward from 9000+R on the left side */
      for (att = 0; att < ATTEMPTS && !spot; att++) {
        idx = (Math.floor((k + 0.5) / NSLOT * PL) + att * step) % PL;
        for (lat = D_MIN + R; lat <= D_MAX && !spot; lat += LAT_STEP) {
          x = PX[idx] - RX[idx] * lat; z = PZ[idx] - RZ[idx] * lat;
          nr = nearest(x, z);
          if (nr.d < D_MIN + R || nr.d + R > D_CAP) continue;
          if (sideOf(x, z, nr.i) >= 0) continue;
          if (tooClose(x, z, R, placed)) continue;
          cap = Math.min(lowY(x, z, nr.d + CEIL_REACH) - CEIL_GAP, FLOOR_Y + H_MAX);
          avail = cap - FLOOR_Y;
          if (avail < MIN_AVAIL) continue;
          spot = { x: x, z: z, i: nr.i, d: nr.d, R: R, S: Math.min(1, avail / T0) };
        }
      }
      if (!spot) continue;
      placed.push(spot);

      /* place every part: rotate the landmark by a random yaw, scale uniformly by S, sit the base on the floor */
      var yawL = rnd() * TWO_PI, cy = Math.cos(yawL), sn = Math.sin(yawL), p, px, py, pz;
      for (pi = 0; pi < parts.length; pi++) {
        p = parts[pi];
        px = p.x * spot.S; py = p.y * spot.S; pz = p.z * spot.S;
        pushInst(p.b, spot.x + px * cy + pz * sn, FLOOR_Y + py, spot.z - px * sn + pz * cy,
          p.rx, yawL, p.sx * spot.S, p.sy * spot.S, p.sx * spot.S, p.c);
      }

      /* up to three flat glow strips radiating away from the track, each end kept between 9000 and 13500 */
      var dx0 = spot.x - PX[spot.i], dz0 = spot.z - PZ[spot.i], dl = Math.sqrt(dx0 * dx0 + dz0 * dz0) || 1;
      dx0 /= dl; dz0 /= dl;
      var stripCol = (k % 2) ? 'DO' : 'DB', ang, a, ca, sa, ux, uz, L, ok, ex, ez, mx, mz;
      for (ang = 0; ang < 3; ang++) {
        a = ang === 0 ? 0 : (ang === 1 ? STRIP_ATT : -STRIP_ATT);
        ca = Math.cos(a); sa = Math.sin(a);
        ux = dx0 * ca - dz0 * sa; uz = dx0 * sa + dz0 * ca;
        L = 1500 + rnd() * 1000; ok = false;
        while (L >= 800 && !ok) {
          ex = spot.x + ux * L; ez = spot.z + uz * L;
          mx = spot.x + ux * L * 0.5; mz = spot.z + uz * L * 0.5;
          ok = nearest(ex, ez).d >= D_MIN && nearest(ex, ez).d <= D_CAP && nearest(mx, mz).d >= D_MIN;
          if (!ok) L -= 200;
        }
        if (!ok) continue;
        pushInst('strip', spot.x + ux * L * 0.5, FLOOR_Y + STRIP_Y, spot.z + uz * L * 0.5,
          0, Math.atan2(ux, uz), STRIP_W, 1, L, stripCol);
      }
    }

    /* one InstancedMesh per bucket, every matrix collected first so each is created once */
    var ims = [], geos = [], bi, name, bk, geo, im, j;
    for (bi = 0; bi < BUCKETS.length; bi++) {
      name = BUCKETS[bi]; bk = buckets[name];
      if (!bk || !bk.mats.length) continue;
      geo = GEO[name]();
      im = new T.InstancedMesh(geo, MATS[name], bk.mats.length);
      for (j = 0; j < bk.mats.length; j++) {
        im.setMatrixAt(j, bk.mats[j]);
        if (bk.cols.length === bk.mats.length) im.setColorAt(j, bk.cols[j]);
      }
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.computeBoundingSphere();
      im.frustumCulled = false;
      im.castShadow = false; im.receiveShadow = false;
      group.add(im); ims.push(im); geos.push(geo);
    }
    ctx.add(group);

    /* the tilted boost ring breathes gently; only numbers are written, no new objects */
    ctx.addAnimated(function (t) {
      if (!alive) return;
      var kk = 0.85 + 0.15 * Math.sin((t || 0) * 1.7);
      ringM.color.setRGB(COL.B.r * kk, COL.B.g * kk, COL.B.b * kk);
    });

    return function () {
      alive = false;
      try { if (group.parent) group.parent.remove(group); } catch (e) {}
      try { group.clear(); } catch (e) {}
      for (var a = 0; a < ims.length; a++) { try { ims[a].dispose(); } catch (e) {} }
      for (a = 0; a < geos.length; a++) { try { geos[a].dispose(); } catch (e) {} }
      for (a = 0; a < ALL_MATS.length; a++) { try { ALL_MATS[a].dispose(); } catch (e) {} }
      ims.length = 0; geos.length = 0; placed.length = 0;
      for (var key in buckets) if (Object.prototype.hasOwnProperty.call(buckets, key)) delete buckets[key];
    };
  }
})();
