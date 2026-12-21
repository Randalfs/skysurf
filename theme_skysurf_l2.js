/* SKYSURF - detail layer 2: CRYSTAL REEF AND SKY ARCHES.
   Wraps the base 'skysurf' theme (last entry in window.ThemePack) and adds glowing crystal crowns, stone sky arches and
   drifting stone rings on the RIGHT side of the course only, 4500-10000 units sideways, always below track level.
   Sites are placed with the same scan() rules as the rest of the pack: the nearest course point must be on the right
   side, at least 4500 units clear of every site edge, and every site top stays at least 700 units under the lowest
   course point within reach. Own seeded PRNG (seed 4202), so multiplayer clients build identical scenery.
   Everything is collected into six InstancedMesh buckets inside one Group (six draw calls), no shadows, no textures,
   no per-frame allocation. Teardown removes and disposes everything this layer created. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'skysurf') base = list[i];   /* NO break: there are two 'skysurf' entries, the last is the real one */
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('skysurf l2', e); }
    return function () { try { if (typeof d1 === 'function') d1(); } catch (e) {} try { if (typeof d2 === 'function') d2(); } catch (e) {} };
  };

  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  function build(ctx) {
    var T = ctx.THREE || window.THREE;
    if (!T || !ctx.path || ctx.path.length < 8) return null;
    var PATH = ctx.path, PL = PATH.length, rnd = prng(4202), LEN = 0, K, STEP, k, q, j;

    /* course length and site count */
    for (q = 1; q < PL; q++) {
      var ex = PATH[q].p[0] - PATH[q - 1].p[0], ey = PATH[q].p[1] - PATH[q - 1].p[1], ez = PATH[q].p[2] - PATH[q - 1].p[2];
      LEN += Math.sqrt(ex * ex + ey * ey + ez * ez);
    }
    K = Math.max(7, Math.min(16, Math.round(LEN / 7000)));
    STEP = Math.max(1, Math.floor(PL / K / 4));

    /* placement helper (shared rule, do not change) */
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

    /* palette (linear colour objects, built once) */
    var cRockA = new T.Color(0x4a3d78), cRockB = new T.Color(0x6e5a8c);
    var cArchA = new T.Color(0xa89cb8), cArchB = new T.Color(0x8a7aa0);
    var cFootA = new T.Color(0x9a8cb0), cFootB = new T.Color(0x7a6a98);
    var PUFF = [new T.Color(0xfff2e2), new T.Color(0xffd9d0), new T.Color(0xe6d2ff)];
    var CRYSTAL = [[1.6, 1.2, 2.6], [2.6, 1.5, 1.2], [2.6, 2.0, 1.0], [1.0, 1.9, 2.5]];

    var m4 = new T.Matrix4(), v3 = new T.Vector3(), s3 = new T.Vector3(), cl = new T.Color();
    var AX = new T.Vector3(1, 0, 0), AY = new T.Vector3(0, 1, 0);

    function newB() { return { m: [], c: [] }; }
    var B = { rock: newB(), crys: newB(), half: newB(), full: newB(), orb: newB(), puff: newB() };

    function mix(a, b) { var t = rnd(); return [a.r + (b.r - a.r) * t, a.g + (b.g - a.g) * t, a.b + (b.b - a.b) * t]; }
    function qYaw(th) { return new T.Quaternion().setFromAxisAngle(AY, th); }
    function crystalCol() { var p = CRYSTAL[Math.floor(rnd() * CRYSTAL.length)]; return [p[0] * 0.6, p[1] * 0.6, p[2] * 0.6]; }
    function put(bk, px, py, pz, qu, sx, sy, sz, col) {
      v3.set(px, py, pz); s3.set(sx, sy, sz);
      m4.compose(v3, qu, s3);
      bk.m.push(m4.toArray());
      bk.c.push(col);
    }

    /* site placement */
    var accepted = [];
    for (k = 0; k < K; k++) {
      var type = k % 3, R = 0, F = 0, TOP = 0, S = 0, pick = null, baseIdx, a, lat, x, z, s, ok, dd, ddx, ddz, offs = [0, 1, -1, 2, -2, 3], idx;
      if (type === 0) { R = 500 + rnd() * 300; F = 1.3 * R; TOP = 1150; }
      else if (type === 1) { S = 700 + rnd() * 400; F = 1.3 * S; TOP = 1.15 * S; }   /* 1.3 not 1.25: foot rocks reach 1.28 S */
      else { R = 500 + rnd() * 300; F = 1.2 * R; TOP = R; }

      baseIdx = Math.floor((k + 0.5) / K * (PL - 1));
      for (a = 0; a < 6 && !pick; a++) {
        idx = Math.max(0, Math.min(PL - 1, baseIdx + offs[a] * STEP));
        for (lat = 5800; lat <= 9000 && !pick; lat += 400) {
          x = PATH[idx].p[0] + PATH[idx].r[0] * lat;
          z = PATH[idx].p[2] + PATH[idx].r[2] * lat;
          s = scan(x, z, lat + 2500);
          if (s.side !== 1 || s.d - F < 4500 || s.d + F > 10000) continue;
          ok = true;
          for (dd = 0; dd < accepted.length; dd++) {
            ddx = x - accepted[dd].x; ddz = z - accepted[dd].z;
            if (Math.sqrt(ddx * ddx + ddz * ddz) < F + accepted[dd].F + 300) { ok = false; break; }
          }
          if (ok) pick = { x: x, z: z, s: s };
        }
      }
      if (!pick) continue;
      accepted.push({ x: pick.x, z: pick.z, F: F });

      var cx = pick.x, cz = pick.z, y0 = (pick.s.minY - 700) - TOP - rnd() * 500, yaw = rnd() * 2 * Math.PI, ca, rr, w, hh, lean, ux, uz, px, pz, j2, sa, sr, spr, pa, pr, th, dxA, dzA, fx, fz, tilt, ringQ, rad, rr2, ang, t01, qd, pc;

      if (type === 0) {
        /* crystal crown: base rock, 7-11 leaning crystals, 3 satellite rocks */
        put(B.rock, cx, y0 - 0.35 * R, cz, qYaw(yaw), R, 0.35 * R, R, mix(cRockA, cRockB));
        var nc = 7 + Math.floor(rnd() * 5);
        for (j = 0; j < nc; j++) {
          ca = rnd() * 2 * Math.PI;
          rr = Math.sqrt(rnd()) * 0.7 * R;
          w = 60 + rnd() * 80; hh = 250 + rnd() * 300; lean = rnd() * 0.25;
          ux = Math.cos(ca); uz = Math.sin(ca);
          /* lean outward: tilt axis is Y x u */
          var qTilt = new T.Quaternion().setFromAxisAngle(new T.Vector3(uz, 0, -ux), lean);
          var qc = qTilt.multiply(qYaw(rnd() * 2 * Math.PI));
          put(B.crys, cx + ux * rr, y0 + hh * 0.8, cz + uz * rr, qc, w, hh, w, crystalCol());
        }
        for (j2 = 0; j2 < 3; j2++) {
          sa = rnd() * 2 * Math.PI; sr = 60 + rnd() * 60;
          spr = Math.min(R * (1.1 + rnd() * 0.15), F - sr - 10);
          put(B.rock, cx + Math.cos(sa) * spr, y0 - 100 - rnd() * 300, cz + Math.sin(sa) * spr, qYaw(rnd() * 2 * Math.PI), sr, sr * 0.8, sr, mix(cRockA, cRockB));
        }
      } else if (type === 1) {
        /* sky arch: half ring whose opening faces the nearest course point, two foot rocks, one orb */
        dxA = PATH[pick.s.i].p[0] - cx; dzA = PATH[pick.s.i].p[2] - cz;
        th = Math.atan2(dxA, dzA);
        put(B.half, cx, y0, cz, qYaw(th), S, S, S, mix(cArchA, cArchB));
        fx = S * Math.cos(th); fz = -S * Math.sin(th);
        put(B.rock, cx + fx, y0 - 0.1 * S, cz + fz, qYaw(rnd() * 2 * Math.PI), 0.28 * S, 0.28 * S * 0.6, 0.28 * S, mix(cFootA, cFootB));
        put(B.rock, cx - fx, y0 - 0.1 * S, cz - fz, qYaw(rnd() * 2 * Math.PI), 0.28 * S, 0.28 * S * 0.6, 0.28 * S, mix(cFootA, cFootB));
        put(B.orb, cx, y0 + 0.55 * S, cz, qYaw(0), 0.07 * S, 0.07 * S, 0.07 * S, [1, 1, 1]);
      } else {
        /* drifting ring: tilted torus, one centre crystal, 12 debris rocks on a spiral */
        tilt = 0.5 + rnd() * 0.4;
        ringQ = qYaw(yaw).multiply(new T.Quaternion().setFromAxisAngle(AX, Math.PI / 2 - tilt));
        put(B.full, cx, y0, cz, ringQ, R, R, R, mix(cArchA, cArchB));
        put(B.crys, cx, y0 + 260 * 0.8, cz, qYaw(rnd() * 2 * Math.PI), 80, 260, 80, crystalCol());
        for (j = 0; j < 12; j++) {
          t01 = j / 11;
          rad = 25 + rnd() * 45;
          rr2 = Math.min(R * (0.3 + 0.85 * t01), F - rad - 5);
          ang = j * 2.4 + rnd() * 0.3;
          qd = new T.Quaternion().setFromEuler(new T.Euler(rnd() * 3, rnd() * 3, 0));
          put(B.rock, cx + Math.cos(ang) * rr2, y0 + R * (-0.8 + 1.1 * t01) + (rnd() - 0.5) * 40, cz + Math.sin(ang) * rr2, qd, rad, rad * 0.7, rad, mix(cRockA, cRockB));
        }
      }

      /* cloud puffs under every site, kept inside the footprint */
      for (j = 0; j < 3; j++) {
        pa = rnd() * 2 * Math.PI; pr = rnd() * 0.4 * F;
        pc = PUFF[Math.floor(rnd() * PUFF.length)];
        put(B.puff, cx + Math.cos(pa) * pr, y0 - F * (0.5 + 0.5 * rnd()), cz + Math.sin(pa) * pr, qYaw(rnd() * 2 * Math.PI), F * 0.6, F * 0.14, F * 0.45, [pc.r, pc.g, pc.b]);
      }
    }

    /* one InstancedMesh per bucket, all in one group */
    var group = new T.Group(), meshes = [], geos = [], mats = [], crystalMat = null;
    var specs = [
      { bk: B.rock, geo: new T.IcosahedronGeometry(1, 0), mat: new T.MeshLambertMaterial({ flatShading: true }) },
      { bk: B.crys, geo: new T.OctahedronGeometry(1, 0), mat: new T.MeshBasicMaterial({ color: 0xffffff }) },
      { bk: B.half, geo: new T.TorusGeometry(1, 0.11, 6, 14, Math.PI), mat: new T.MeshLambertMaterial({ flatShading: true }) },
      { bk: B.full, geo: new T.TorusGeometry(1, 0.07, 5, 20), mat: new T.MeshLambertMaterial({ flatShading: true }) },
      { bk: B.orb, geo: new T.IcosahedronGeometry(1, 0), mat: new T.MeshBasicMaterial({ color: 0xffffff }) },
      { bk: B.puff, geo: new T.IcosahedronGeometry(1, 1), mat: new T.MeshLambertMaterial({ color: 0xffffff }) }
    ];
    specs[4].mat.color.setRGB(2.6, 1.5, 0.7);
    crystalMat = specs[1].mat;

    for (k = 0; k < specs.length; k++) {
      var sp = specs[k], n = sp.bk.m.length;
      geos.push(sp.geo); mats.push(sp.mat);
      if (!n) continue;
      var im = new T.InstancedMesh(sp.geo, sp.mat, n);
      for (j = 0; j < n; j++) {
        m4.fromArray(sp.bk.m[j]);
        im.setMatrixAt(j, m4);
        var c = sp.bk.c[j];
        cl.setRGB(c[0], c[1], c[2]);
        im.setColorAt(j, cl);
      }
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.castShadow = false;
      im.receiveShadow = false;
      im.frustumCulled = false;
      im.matrixAutoUpdate = false;
      im.updateMatrix();
      group.add(im);
      meshes.push(im);
    }
    ctx.add(group);

    /* slow pulse on the crystals, no allocations per frame */
    if (typeof ctx.addAnimated === 'function') {
      ctx.addAnimated(function (t) { crystalMat.color.setScalar(0.85 + 0.15 * Math.sin(t * 0.8)); });
    }

    return function () {
      try { if (group.parent) group.parent.remove(group); } catch (e) {}
      for (var q2 = 0; q2 < meshes.length; q2++) { try { meshes[q2].dispose(); } catch (e) {} }
      for (var g2 = 0; g2 < geos.length; g2++) { try { geos[g2].dispose(); } catch (e) {} }
      for (var m2 = 0; m2 < mats.length; m2++) { try { mats[m2].dispose(); } catch (e) {} }
    };
  }
})();
