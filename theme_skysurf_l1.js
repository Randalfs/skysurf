/* SKYSURF - detail layer 1: HANGING GARDENS.
   Wraps the base 'skysurf' theme (theme_skysurf.js) and adds large floating garden islands on the LEFT side of the
   course only. Each island is an inverted grassy cone with trees, a hero piece (giant tree, stone shrine or lake with
   waterfall), orbiting rocks, glowing lanterns and a cloud skirt. Islands sit 4500+ units sideways from every course
   point and always below the track (tops at least 700 units under the lowest course point within reach).
   Ten InstancedMesh buckets in one group, no shadows, no textures, seeded PRNG (seed 4101) so multiplayer clients
   build identical scenery. Teardown removes and disposes everything this file created. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'skysurf') base = list[i];   /* NO break: there are two 'skysurf' entries, the last is the real one */
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('skysurf l1', e); }
    return function () { try { if (typeof d1 === 'function') d1(); } catch (e) {} try { if (typeof d2 === 'function') d2(); } catch (e) {} };
  };

  var PI = Math.PI, TAU = Math.PI * 2;
  var TOP_H = 720, LAT0 = 5800, LAT1 = 9000, LAT_STEP = 400, CLEAR = 4500, GAP = 300, DEPTH_GAP = 700;

  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }

  function build(ctx) {
    var T = ctx.THREE || window.THREE;
    var PATH = ctx.path;
    if (!T || !PATH || PATH.length < 8) return null;
    var PL = PATH.length, LEN = 0, i, j, k, a, t, q;
    for (i = 1; i < PL; i++) {
      var ex = PATH[i].p[0] - PATH[i - 1].p[0], ey = PATH[i].p[1] - PATH[i - 1].p[1], ez = PATH[i].p[2] - PATH[i - 1].p[2];
      LEN += Math.sqrt(ex * ex + ey * ey + ez * ez);
    }
    var K = clamp(Math.round(LEN / 8000), 6, 14);
    var rnd = prng(4101);

    /* nearest course point to (x,z), its side relative to the course, and the lowest course point within reach */
    function scan(x, z, reach) {
      var best = 1e30, bi = 0, minY = 1e30, lim = reach * reach, qq, dx, dz, d;
      for (qq = 0; qq < PL; qq++) {
        dx = x - PATH[qq].p[0]; dz = z - PATH[qq].p[2]; d = dx * dx + dz * dz;
        if (d < best) { best = d; bi = qq; }
        if (d < lim && PATH[qq].p[1] < minY) minY = PATH[qq].p[1];
      }
      var n = PATH[bi];
      return { d: Math.sqrt(best), i: bi, y: n.p[1], minY: minY, side: ((x - n.p[0]) * n.r[0] + (z - n.p[2]) * n.r[2]) < 0 ? -1 : 1 };
    }

    /* colour helpers (build time only) */
    var tmpC = new T.Color();
    function col(hex) { tmpC.setHex(hex); return [tmpC.r, tmpC.g, tmpC.b]; }
    function mixc(A, Bc, s) { return [lerp(A[0], Bc[0], s), lerp(A[1], Bc[1], s), lerp(A[2], Bc[2], s)]; }
    function shadec(c, m) { return [c[0] * m, c[1] * m, c[2] * m]; }

    /* one reused set of transform objects */
    var pos = new T.Vector3(), scl = new T.Vector3(), eul = new T.Euler(), qua = new T.Quaternion();
    var loc = new T.Matrix4(), isl = new T.Matrix4(), tmp = new T.Matrix4();
    function comp(px, py, pz, rx, ry, rz, sx, sy, sz) {
      pos.set(px, py, pz); eul.set(rx, ry, rz); qua.setFromEuler(eul); scl.set(sx, sy, sz);
      return loc.compose(pos, qua, scl);
    }

    /* geometry and materials, all owned here and disposed on teardown */
    var geos = [], mats = [];
    function geo(g) { geos.push(g); return g; }
    function mat(m) { mats.push(m); return m; }
    var gCone = geo(new T.ConeGeometry(1, 1, 9, 1));
    gCone.rotateX(PI); gCone.translate(0, -0.5, 0);
    var gColl = geo(new T.CylinderGeometry(1, 0.92, 1, 9));
    var gTrunk = geo(new T.CylinderGeometry(0.6, 1, 1, 5));
    gTrunk.translate(0, 0.5, 0);
    var gFol = geo(new T.ConeGeometry(1, 1, 6, 1));
    gFol.translate(0, 0.5, 0);
    var gIco0 = geo(new T.IcosahedronGeometry(1, 0));
    var gBox = geo(new T.BoxGeometry(1, 1, 1));
    var gDisc = geo(new T.CylinderGeometry(1, 1, 1, 14));
    var gFall = geo(new T.BoxGeometry(1, 1, 1));
    var gOrb = geo(new T.IcosahedronGeometry(1, 0));
    var gPuff = geo(new T.IcosahedronGeometry(1, 1));

    var matFlat = mat(new T.MeshLambertMaterial({ flatShading: true }));
    var matSmooth = mat(new T.MeshLambertMaterial());
    var matWater = mat(new T.MeshBasicMaterial()); matWater.color.setRGB(1.3, 1.7, 2.0);
    var matGlow = mat(new T.MeshBasicMaterial()); matGlow.color.setRGB(2.6, 1.5, 0.7);

    function bucket(g, m, colored) { return { geo: g, mat: m, mx: [], cl: [], colored: colored }; }
    var B = {
      body: bucket(gCone, matFlat, true),
      coll: bucket(gColl, matFlat, true),
      trunk: bucket(gTrunk, matFlat, true),
      fol: bucket(gFol, matFlat, true),
      ico: bucket(gIco0, matFlat, true),
      box: bucket(gBox, matFlat, true),
      disc: bucket(gDisc, matFlat, true),
      fall: bucket(gFall, matWater, false),
      orb: bucket(gOrb, matGlow, false),
      puff: bucket(gPuff, matSmooth, true)
    };
    function put(b, local) {
      tmp.multiplyMatrices(isl, local);
      var e = tmp.elements, z;
      for (z = 0; z < 16; z++) b.mx.push(e[z]);
    }
    function paint(b, c) { b.cl.push(c[0], c[1], c[2]); }

    /* ---- placement ---- */
    var isls = [];
    for (k = 0; k < K; k++) {
      var R = 900 + rnd() * 600, F = 1.35 * R;
      var idx = Math.floor((k + 0.5) / K * (PL - 1));
      var step = Math.max(1, Math.floor(PL / K / 4));
      var anchors = [idx, idx + step, idx - step, idx + 2 * step, idx - 2 * step, idx + 3 * step];
      var found = null;
      for (a = 0; a < 6 && !found; a++) {
        var ai = clamp(anchors[a], 0, PL - 1), n = PATH[ai];
        for (var lat = LAT0; lat <= LAT1 && !found; lat += LAT_STEP) {
          var x = n.p[0] - n.r[0] * lat, z = n.p[2] - n.r[2] * lat;
          /* reach includes the footprint so minY covers every course point near any part of the island */
          var s = scan(x, z, lat + 2500 + F);
          if (s.side !== -1 || s.d - F < CLEAR || s.d + F > 10000) continue;
          var ok = true;
          for (j = 0; j < isls.length; j++) {
            var ddx = x - isls[j].x, ddz = z - isls[j].z;
            if (Math.sqrt(ddx * ddx + ddz * ddz) < F + isls[j].F + GAP) { ok = false; break; }
          }
          if (ok) found = { x: x, z: z, s: s };
        }
      }
      if (!found) continue;

      var y0 = (found.s.minY - DEPTH_GAP) - TOP_H - rnd() * 500;
      var yaw = rnd() * TAU;
      isl.copy(comp(found.x, y0, found.z, 0, yaw, 0, 1, 1, 1));
      isls.push({ x: found.x, z: found.z, F: F });

      /* body: inverted cone */
      var H = R * (1.3 + rnd() * 0.7);
      put(B.body, comp(0, 0, 0, 0, 0, 0, R, H, R));
      paint(B.body, shadec(mixc(col(0x7a5a3a), col(0x9a8a90), rnd()), 0.85));

      /* grass collar */
      put(B.coll, comp(0, -R * 0.05, 0, 0, 0, 0, R * 1.04, R * 0.12, R * 1.04));
      paint(B.coll, mixc(col(0x5fae58), col(0x93dc6a), rnd()));

      /* trees inside 0.8R */
      var nt = 10 + Math.floor(rnd() * 7), tr;
      var FOLC = [0x3fa860, 0x74d65e, 0x3fae68];
      for (tr = 0; tr < nt; tr++) {
        var ang = rnd() * TAU, rad = Math.sqrt(rnd()) * 0.8 * R;
        var tx = Math.cos(ang) * rad, tz = Math.sin(ang) * rad;
        var h = 220 + rnd() * 200;
        put(B.trunk, comp(tx, 0, tz, 0, 0, 0, h * 0.07, h * 0.34, h * 0.07));
        paint(B.trunk, col(0x6a4a3c));
        put(B.fol, comp(tx, h * 0.2, tz, 0, rnd() * 3, 0, h * 0.3, h * 0.8, h * 0.3));
        paint(B.fol, col(FOLC[Math.floor(rnd() * 3)]));
      }

      /* hero piece by k % 3 */
      var hero = k % 3;
      if (hero === 0) {
        /* giant tree: canopy top kept at or under 710 so the island stays inside its height cap */
        put(B.trunk, comp(0, 0, 0, 0, 0, 0, 40, 380, 40));
        paint(B.trunk, col(0x6a4a3c));
        var blobs = [[0, 400, 0, 230, 0x74d65e], [60, 520, -40, 190, 0x3fae68], [-50, 560, 30, 150, 0x95e86c]];
        for (t = 0; t < blobs.length; t++) {
          var bl = blobs[t];
          put(B.ico, comp(bl[0], bl[1], bl[2], 0, 0, 0, bl[3], bl[3], bl[3]));
          paint(B.ico, col(bl[4]));
        }
      } else if (hero === 1) {
        /* stone shrine with a glowing orb */
        var px4, pz4;
        for (px4 = -170; px4 <= 170; px4 += 340) for (pz4 = -170; pz4 <= 170; pz4 += 340) {
          put(B.box, comp(px4, 150, pz4, 0, 0, 0, 50, 300, 50));
          paint(B.box, col(0xa89cb8));
        }
        put(B.box, comp(0, 325, 0, 0, 0, 0, 480, 50, 480));
        paint(B.box, col(0x8a7aa0));
        put(B.orb, comp(0, 190, 0, 0, 0, 0, 45, 45, 45));
      } else {
        /* lake with waterfall off the rim */
        put(B.disc, comp(0, R * 0.03, 0, 0, 0, 0, R * 0.45, 6, R * 0.45));
        paint(B.disc, col(0x6fd0e8));
        put(B.fall, comp(R * 0.98, -R * 0.9, 0, 0, PI / 2, 0, R * 0.12, R * 1.8, 12));
      }

      /* orbiting rocks, kept inside the 1.35R footprint */
      var ns = 3 + Math.floor(rnd() * 3), sr;
      for (sr = 0; sr < ns; sr++) {
        var sa = rnd() * TAU, so = R * (1.1 + rnd() * 0.05), sRad = R * (0.08 + rnd() * 0.10);
        var sy = -R * (0.2 + rnd() * 1.0);
        put(B.ico, comp(Math.cos(sa) * so, sy, Math.sin(sa) * so, rnd() * PI, rnd() * TAU, 0, sRad, sRad * 0.7, sRad));
        paint(B.ico, shadec(mixc(col(0x7a5a3a), col(0x9a8a90), rnd()), 0.85));
      }

      /* lanterns hovering over the island */
      var nl = 6 + Math.floor(rnd() * 5), lr;
      for (lr = 0; lr < nl; lr++) {
        var la = rnd() * TAU, lrad = Math.sqrt(rnd()) * 0.9 * R;
        var ly = 60 + rnd() * 240, ls = 14 + rnd() * 8;
        put(B.orb, comp(Math.cos(la) * lrad, ly, Math.sin(la) * lrad, 0, 0, 0, ls, ls, ls));
      }

      /* cloud skirt under the island */
      var nc = 3 + Math.floor(rnd() * 2), cr;
      var CLC = [0xfff2e2, 0xffd9d0, 0xe6d2ff];
      for (cr = 0; cr < nc; cr++) {
        var ca = rnd() * TAU, crad = R * (0.5 + rnd() * 0.1);
        var cy = -R * (0.5 + rnd() * 0.6);
        put(B.puff, comp(Math.cos(ca) * crad, cy, Math.sin(ca) * crad, 0, rnd() * PI, 0, R * 0.7, R * 0.16, R * 0.5));
        paint(B.puff, col(CLC[Math.floor(rnd() * 3)]));
      }
    }

    if (!isls.length) {
      var u;
      for (u = 0; u < geos.length; u++) { try { geos[u].dispose(); } catch (e) {} }
      for (u = 0; u < mats.length; u++) { try { mats[u].dispose(); } catch (e) {} }
      return null;
    }

    /* ---- one InstancedMesh per bucket ---- */
    var group = new T.Group(), meshes = [], lantern = null;
    var keys = ['body', 'coll', 'trunk', 'fol', 'ico', 'box', 'disc', 'fall', 'orb', 'puff'];
    for (q = 0; q < keys.length; q++) {
      var bk = B[keys[q]], n2 = bk.mx.length / 16;
      if (!n2) continue;
      var im = new T.InstancedMesh(bk.geo, bk.mat, n2);
      im.instanceMatrix.array.set(bk.mx);
      im.instanceMatrix.needsUpdate = true;
      if (bk.colored) {
        for (j = 0; j < n2; j++) { tmpC.setRGB(bk.cl[j * 3], bk.cl[j * 3 + 1], bk.cl[j * 3 + 2]); im.setColorAt(j, tmpC); }
        im.instanceColor.needsUpdate = true;
      }
      im.castShadow = false;
      im.receiveShadow = false;
      im.frustumCulled = false;
      im.matrixAutoUpdate = false;
      im.updateMatrix();
      group.add(im);
      meshes.push(im);
      if (keys[q] === 'orb') lantern = im;
    }
    if (typeof ctx.add === 'function') ctx.add(group);

    /* lantern bob: no allocations per frame */
    if (lantern && typeof ctx.addAnimated === 'function') {
      ctx.addAnimated(function (t) {
        lantern.position.y = Math.sin(t * 0.6) * 25;
        lantern.updateMatrix();
      });
    }

    return function () {
      try { if (group.parent) group.parent.remove(group); } catch (e) {}
      var w;
      for (w = 0; w < meshes.length; w++) { try { meshes[w].dispose(); } catch (e) {} }
      for (w = 0; w < geos.length; w++) { try { geos[w].dispose(); } catch (e) {} }
      for (w = 0; w < mats.length; w++) { try { mats[w].dispose(); } catch (e) {} }
    };
  }
})();
