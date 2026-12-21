/* SYNTHWAVE - detail layer 1: sixteen neon landmarks (8 ziggurat towers, 8 obelisk clusters) standing on the
   arena's neon grid floor, seen from far away across the course.
   Wraps the base 'synthwave' theme (theme_synthwave.js) and the arena layer (theme_synthwave_arena.js), which must
   load first. Everything is placed from ctx.path: landmarks sit in the ring 12500-16000 units sideways from the
   course (footprint included), every piece stands on the arena floor (FLOOR_Y = lowest course point - 2500),
   and tops are capped 700 units under the lowest course point within reach, so nothing enters the flight space
   or sits between the camera and the track. Spacing between landmarks is at least R1 + R2 + 600.
   Placement uses a fixed seed (5101) and never calls Math.random or ctx.rnd.
   Draw calls: 7 InstancedMesh (body boxes, magenta trims, cyan trims, obelisks, halo rings, octahedron
   crowns/tips, glow discs) in one THREE.Group, budget 12. No shadows, no per-frame work, no addAnimated.
   Teardown removes the group and disposes every geometry, material, instanced mesh and canvas texture it made. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'synthwave') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('synthwave l1', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var PI = Math.PI, TWO_PI = Math.PI * 2;
  var SEED = 5101, K = 16;
  var ZONE_IN = 12500, ZONE_OUT = 16000;     /* sideways ring for every landmark footprint */
  var CAP_BELOW = 700;                        /* tops stay this far under the lowest course point in reach */
  var REACH_PAD = 6000;                       /* extra reach used for the height cap */
  var MIN_AVAIL = 1200;                       /* slots with less room than this are skipped */
  var SPACING = 600;                          /* extra gap between landmark footprints */
  var FLOOR_DROP = 2500;                      /* arena floor sits this far below the lowest course point */
  var R_ZIG = 1300, R_OBE = 900;              /* footprint radii */
  var GLOW_LIFT = 15;

  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  function build(ctx) {
    var T = ctx.THREE || window.THREE;
    if (!T || !ctx.path || ctx.path.length < 8 || !ctx.add) return null;
    var PATH = ctx.path, PL = PATH.length;
    var rnd = prng(SEED);
    var minX = 1e30, maxX = -1e30, minY = 1e30, maxY = -1e30, minZ = 1e30, maxZ = -1e30, i, q, k, j, n;
    for (i = 0; i < PL; i++) {
      var p = PATH[i].p;
      if (p[0] < minX) minX = p[0]; if (p[0] > maxX) maxX = p[0];
      if (p[1] < minY) minY = p[1]; if (p[1] > maxY) maxY = p[1];
      if (p[2] < minZ) minZ = p[2]; if (p[2] > maxZ) maxZ = p[2];
    }
    var cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2;   /* bbox centre (kept for reference) */
    var FLOOR_Y = minY - FLOOR_DROP;

    /* ---------- helpers ---------- */
    function scan(x, z) {
      var best = 1e18, bi = 0, qq, dx, dz, d;
      for (qq = 0; qq < PL; qq++) {
        dx = x - PATH[qq].p[0]; dz = z - PATH[qq].p[2]; d = dx * dx + dz * dz;
        if (d < best) { best = d; bi = qq; }
      }
      return { d: Math.sqrt(best), i: bi };
    }
    function capY(x, z, reach) {
      var lim = reach * reach, m = 1e18, qq, dx, dz;
      for (qq = 0; qq < PL; qq++) {
        dx = x - PATH[qq].p[0]; dz = z - PATH[qq].p[2];
        if (dx * dx + dz * dz < lim && PATH[qq].p[1] < m) m = PATH[qq].p[1];
      }
      return m - CAP_BELOW;
    }

    /* ---------- resources (all disposed on teardown) ---------- */
    var group = new T.Group();
    var geos = [], mats = [], texs = [], meshes = [];
    function G(g) { geos.push(g); return g; }
    function M(m) { mats.push(m); return m; }

    var boxG = G(new T.BoxGeometry(1, 1, 1));
    var cylG = G(new T.CylinderGeometry(0.35, 1, 1, 4));
    var octG = G(new T.OctahedronGeometry(1));
    var torG = G(new T.TorusGeometry(1, 0.035, 6, 32));
    torG.rotateX(PI / 2);
    var discG = G(new T.CircleGeometry(1, 32));
    discG.rotateX(-PI / 2);

    var bodyM = M(new T.MeshStandardMaterial({ color: 0x1b0738, roughness: 0.6, metalness: 0.3, emissive: 0x2a0a4a, emissiveIntensity: 0.6 }));
    var magM = M(new T.MeshBasicMaterial({ color: new T.Color(2.6, 0.4, 1.9), toneMapped: false, fog: false }));
    var cyanM = M(new T.MeshBasicMaterial({ color: new T.Color(0.3, 2.2, 2.6), toneMapped: false, fog: false }));
    var yelM = M(new T.MeshBasicMaterial({ color: new T.Color(2.2, 1.2, 0.3), toneMapped: false, fog: false }));

    var glowTex = null;
    try {
      var c = document.createElement('canvas');
      c.width = 128; c.height = 128;
      var g2 = c.getContext('2d');
      if (g2) {
        var gr = g2.createRadialGradient(64, 64, 0, 64, 64, 64);
        gr.addColorStop(0, 'rgba(255,60,170,0.6)');
        gr.addColorStop(1, 'rgba(255,60,170,0)');
        g2.fillStyle = gr;
        g2.fillRect(0, 0, 128, 128);
        glowTex = new T.CanvasTexture(c);
        if (T.SRGBColorSpace) glowTex.colorSpace = T.SRGBColorSpace;
        texs.push(glowTex);
      }
    } catch (e) { glowTex = null; }
    var glowM = M(new T.MeshBasicMaterial({ map: glowTex, transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false }));

    /* ---------- matrix buckets: collected first, instanced after ---------- */
    var bodyL = [], magL = [], cyanL = [], obeL = [], ringL = [], octL = [], discL = [];
    var mtx = new T.Matrix4(), pos = new T.Vector3(), scl = new T.Vector3(), quat = new T.Quaternion(), eul = new T.Euler();
    function put(bucket, px, py, pz, sx, sy, sz, yaw) {
      pos.set(px, py, pz);
      eul.set(0, yaw || 0, 0);
      quat.setFromEuler(eul);
      scl.set(sx, sy, sz);
      mtx.compose(pos, quat, scl);
      bucket.push(mtx.toArray());
    }

    /* ---------- landmark emitters (x, z = centre, H = total height, R = footprint) ---------- */
    function emitZig(x, z, H, yaw) {
      var bh = 0.18 * H, w, tw, jj;
      for (jj = 0; jj < 5; jj++) {
        w = 900 * (1 - 0.17 * jj);
        put(bodyL, x, FLOOR_Y + (jj + 0.5) * bh, z, 2 * w, bh, 2 * w, yaw);
        tw = 2 * w + 40;
        put(jj % 2 === 0 ? magL : cyanL, x, FLOOR_Y + (jj + 1) * bh, z, tw, 40, tw, yaw);
      }
      var r = Math.min(200, 0.05 * H);
      put(octL, x, FLOOR_Y + 0.9 * H + r, z, r, r, r, yaw);
      put(discL, x, FLOOR_Y + GLOW_LIFT, z, R_ZIG, 1, R_ZIG, 0);
    }
    function emitObe(x, z, H, yaw) {
      var nn, a, rs = [520, 420, 320], rh = [0.45, 0.65, 0.85], rr;
      put(obeL, x, FLOOR_Y + 0.46 * H, z, 300, 0.92 * H, 300, yaw);
      for (nn = 0; nn < 4; nn++) {
        a = yaw + nn * PI / 2;
        put(obeL, x + Math.cos(a) * 650, FLOOR_Y + 0.25 * H, z + Math.sin(a) * 650, 150, 0.5 * H, 150, a);
      }
      for (nn = 0; nn < 3; nn++) put(ringL, x, FLOOR_Y + rh[nn] * H, z, rs[nn], rs[nn], rs[nn], 0);
      rr = Math.min(160, 0.04 * H);
      put(octL, x, FLOOR_Y + 0.92 * H + rr, z, rr, rr, rr, yaw);
      put(discL, x, FLOOR_Y + GLOW_LIFT, z, R_OBE, 1, R_OBE, 0);
    }

    /* ---------- placement ---------- */
    var placed = [];
    function findSpot(k, R) {
      var idx0 = Math.floor((k + 0.5) / K * PL);
      var sides = (k % 2) ? [1, -1] : [-1, 1];
      var step = Math.max(1, Math.floor(PL / K / 4));
      var att, si, lat, idx, pt, rv, rl, ux, uz, x, z, sn, cap, avail, ok, dx, dz, need;
      for (att = 0; att < 8; att++) {
        idx = (idx0 + att * step) % PL;
        pt = PATH[idx].p; rv = PATH[idx].r;
        if (!rv) continue;
        rl = Math.sqrt(rv[0] * rv[0] + rv[2] * rv[2]);
        if (rl < 1e-6) continue;
        ux = rv[0] / rl; uz = rv[2] / rl;
        for (si = 0; si < sides.length; si++) {
          for (lat = ZONE_IN + R; lat <= ZONE_OUT - R; lat += 250) {
            x = pt[0] + ux * sides[si] * lat;
            z = pt[2] + uz * sides[si] * lat;
            sn = scan(x, z);
            if (sn.d - R < ZONE_IN || sn.d + R > ZONE_OUT) continue;
            cap = capY(x, z, sn.d + R + REACH_PAD);
            avail = cap - FLOOR_Y;
            if (avail < MIN_AVAIL) continue;
            ok = true;
            for (q = 0; q < placed.length; q++) {
              dx = x - placed[q].x; dz = z - placed[q].z;
              need = R + placed[q].R + SPACING;
              if (dx * dx + dz * dz < need * need) { ok = false; break; }
            }
            if (!ok) continue;
            return { x: x, z: z, avail: avail };
          }
        }
      }
      return null;
    }

    for (k = 0; k < K; k++) {
      var isZig = (k % 2 === 0);
      var R = isZig ? R_ZIG : R_OBE;
      var hd = rnd();
      var yaw = rnd() * TWO_PI;
      var designH = isZig ? 2600 + hd * 3400 : 3800 + hd * 3600;
      var spot = findSpot(k, R);
      if (!spot) continue;
      var H = Math.min(designH, spot.avail);
      placed.push({ x: spot.x, z: spot.z, R: R });
      if (isZig) emitZig(spot.x, spot.z, H, yaw);
      else emitObe(spot.x, spot.z, H, yaw);
    }

    /* ---------- one InstancedMesh per bucket (exact counts) ---------- */
    function mk(geo, mat, bucket) {
      if (!bucket.length) return;
      var im = new T.InstancedMesh(geo, mat, bucket.length), m;
      for (m = 0; m < bucket.length; m++) {
        mtx.fromArray(bucket[m]);
        im.setMatrixAt(m, mtx);
      }
      im.instanceMatrix.needsUpdate = true;
      im.frustumCulled = false;
      im.castShadow = false;
      im.receiveShadow = false;
      im.matrixAutoUpdate = false;
      group.add(im);
      meshes.push(im);
    }
    mk(boxG, bodyM, bodyL);     /* ziggurat tiers */
    mk(boxG, magM, magL);       /* magenta trims (even tiers) */
    mk(boxG, cyanM, cyanL);     /* cyan trims (odd tiers) */
    mk(cylG, bodyM, obeL);      /* obelisks: central + four minor */
    mk(torG, cyanM, ringL);     /* halo rings */
    mk(octG, yelM, octL);       /* crowns and tips */
    mk(discG, glowM, discL);    /* glow discs */

    ctx.add(group);

    /* ---------- teardown ---------- */
    return function () {
      try { if (group.parent) group.parent.remove(group); } catch (e) {}
      for (j = 0; j < meshes.length; j++) { try { meshes[j].dispose(); } catch (e) {} }
      for (j = 0; j < geos.length; j++) { try { geos[j].dispose(); } catch (e) {} }
      for (j = 0; j < mats.length; j++) { try { mats[j].dispose(); } catch (e) {} }
      for (j = 0; j < texs.length; j++) { try { texs[j].dispose(); } catch (e) {} }
      meshes.length = 0; geos.length = 0; mats.length = 0; texs.length = 0;
      placed.length = 0;
      bodyL.length = 0; magL.length = 0; cyanL.length = 0; obeL.length = 0; ringL.length = 0; octL.length = 0; discL.length = 0;
    };
  }
})();
