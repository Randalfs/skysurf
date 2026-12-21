/* ABYSSAL OVERGROWTH - layer 3: mid-distance leviathan bones and vent islands on the RIGHT side of the course,
   plus right-side seabed vents and glow patches. Wraps the 'overgrowth' ThemePack apply (theme_overgrowth.js is the
   base; this file must load after it). Everything is computed from ctx.path on each apply, nothing per frame except
   one colour pulse on the vent mouths.
   Rules: every island centre is >= 3600 horizontally from every course point, its footprint (R = 950) stays within
   6900 of the course, sits on the right side only, and its top is capped 700 under the lowest course point in reach.
   Floor features sit >= 2700 from the course and never rise above FLOOR_Y + 400.
   Draw calls: 11 island buckets + 2 seabed buckets = 13 InstancedMesh objects, no shadows. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'overgrowth') base = list[i];
  if (!base || base.__ogL3 || typeof base.apply !== 'function') return;
  base.__ogL3 = 1;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('overgrowth l3', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  function prng(seed) {
    var s = seed >>> 0;
    return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  }

  function build(ctx) {
    var T = ctx.THREE || window.THREE, path = ctx.path, NP = path ? path.length : 0;
    if (!T || !path || NP < 8 || !ctx.add) return null;

    var R = 950, HF = 1150, m = R / 1000, PI = Math.PI, TWO = 2 * Math.PI;
    var PX = new Float64Array(NP), PY = new Float64Array(NP), PZ = new Float64Array(NP);
    var RX = new Float64Array(NP), RZ = new Float64Array(NP);
    var minY = 1e30, i, j, k, n, z;
    for (i = 0; i < NP; i++) {
      PX[i] = path[i].p[0]; PY[i] = path[i].p[1]; PZ[i] = path[i].p[2];
      var rr = path[i].r || [1, 0, 0];
      var rl = Math.hypot(rr[0], rr[2]) || 1;
      RX[i] = rr[0] / rl; RZ[i] = rr[2] / rl;
      if (PY[i] < minY) minY = PY[i];
    }
    var FLOOR_Y = minY - 2500;
    var rnd = prng(9303);
    var dead = false, group = new T.Group(), meshes = [], disp = [];
    function keepG(o) { disp.push(o); return o; }

    /* nearest course point and (optionally) lowest course point within 'reach' */
    function scan(x, y0, reach) {
      var best = 1e30, bi = 0, lo = 1e30, r2 = reach * reach;
      for (var s = 0; s < NP; s++) {
        var dx = x - PX[s], dz = y0 - PZ[s], d2 = dx * dx + dz * dz;
        if (d2 < best) { best = d2; bi = s; }
        if (d2 < r2 && PY[s] < lo) lo = PY[s];
      }
      return { d: Math.sqrt(best), i: bi, minY: lo };
    }
    function rightOf(x, z, idx) { return (x - PX[idx]) * RX[idx] + (z - PZ[idx]) * RZ[idx] > 0; }

    /* scratch objects, reused everywhere */
    var _P = new T.Vector3(), _S = new T.Vector3(), _Q = new T.Quaternion(), _E = new T.Euler();
    var _L = new T.Matrix4(), _W = new T.Matrix4(), _TI = new T.Matrix4(), _TMP = new T.Matrix4(), _C = new T.Color();
    /* builds the local matrix into _L; mul = 1 for world units, m for the 1000-unit set-piece scale */
    function loc(mul, px, py, pz, rx, ry, rz, sx, sy, sz) {
      _P.set(px * mul, py * mul, pz * mul); _E.set(rx, ry, rz); _Q.setFromEuler(_E); _S.set(sx * mul, sy * mul, sz * mul);
      return _L.compose(_P, _Q, _S);
    }
    function place(b, c0, c1, c2) { _W.multiplyMatrices(_TI, _L); b.put(_W, c0, c1, c2); }

    /* one InstancedMesh per bucket */
    function Bucket(geo, mat, useColor) { this.geo = geo; this.mat = mat; this.col = !!useColor; this.m = []; this.c = []; this.n = 0; }
    Bucket.prototype.put = function (M, r, g, b) {
      var e = M.elements;
      for (var q = 0; q < 16; q++) this.m.push(e[q]);
      if (this.col) this.c.push(r === undefined ? 1 : r, g === undefined ? 1 : g, b === undefined ? 1 : b);
      this.n++;
    };
    Bucket.prototype.flush = function () {
      if (!this.n) return;
      var im = new T.InstancedMesh(this.geo, this.mat, this.n);
      for (var q = 0; q < this.n; q++) {
        _TMP.fromArray(this.m, q * 16);
        im.setMatrixAt(q, _TMP);
        if (this.col) { _C.setRGB(this.c[q * 3], this.c[q * 3 + 1], this.c[q * 3 + 2]); im.setColorAt(q, _C); }
      }
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.castShadow = false; im.receiveShadow = false; im.frustumCulled = false;
      im.matrixAutoUpdate = false; im.updateMatrix();
      group.add(im); meshes.push(im);
    };

    /* ---------- materials ---------- */
    var rockMat = keepG(new T.MeshStandardMaterial({ color: 0x24484a, roughness: 0.85, metalness: 0.02 }));
    var capMat = keepG(new T.MeshLambertMaterial({ color: 0x2a7a46, emissive: 0x0a4030, emissiveIntensity: 0.6 }));
    var tendMat = keepG(new T.MeshLambertMaterial({ color: 0x0e4a36, emissive: 0x1ec8a4, emissiveIntensity: 0.35 }));
    var bulbMat = keepG(new T.MeshBasicMaterial({ color: 0xffffff }));
    var boneMat = keepG(new T.MeshLambertMaterial({ color: 0x9fbfb2, emissive: 0x1ec8a4, emissiveIntensity: 0.12 }));
    var darkMat = keepG(new T.MeshStandardMaterial({ color: 0x1a2c38, roughness: 0.92, side: T.DoubleSide }));
    var mouthBase = new T.Color(2.4, 0.5, 1.8);
    var mouthMat = keepG(new T.MeshBasicMaterial({ color: new T.Color(2.4, 0.5, 1.8), side: T.DoubleSide }));
    var shellMat = keepG(new T.MeshLambertMaterial({ color: 0x4a3a8a, emissive: 0x7a4dff, emissiveIntensity: 0.25, side: T.DoubleSide }));
    var moundMat = keepG(new T.MeshStandardMaterial({ color: 0x1a2c38, roughness: 0.92 }));
    var glowMat = keepG(new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }));

    /* ---------- geometries ---------- */
    var rockG = keepG(new T.CylinderGeometry(1, 0.12, 1, 10, 3, false));
    (function () {
      var pa = rockG.attributes.position;
      for (var v = 0; v < pa.count; v++) {
        var x = pa.getX(v), y = pa.getY(v), zz = pa.getZ(v), t = 0.5 - y, ang = Math.atan2(zz, x);
        var nn = 1 + (Math.sin(ang * 3 + t * 5) * 0.14 + Math.sin(ang * 7 + t * 9) * 0.08) * (0.4 + t);
        pa.setXYZ(v, x * nn, y * (1 + t * 0.4 * Math.sin(x * 2)), zz * nn);
      }
    })();
    rockG.translate(0, -0.5, 0); rockG.computeVertexNormals();
    var capG = keepG(new T.CylinderGeometry(1, 1, 1, 14, 1, false)); capG.translate(0, -0.5, 0);
    var tendG = keepG(new T.ConeGeometry(1, 1, 5)); tendG.rotateX(PI); tendG.translate(0, -0.5, 0);
    var bulbG = keepG(new T.IcosahedronGeometry(1, 0));
    var spineG = keepG(new T.CylinderGeometry(1, 1, 1, 8)); spineG.rotateX(PI / 2);
    var ribG = keepG(new T.TorusGeometry(1, 0.07, 5, 12, PI));
    var skullG = keepG(new T.IcosahedronGeometry(1, 1));
    var chimG = keepG(new T.CylinderGeometry(0.55, 1, 1, 8, 1, true)); chimG.translate(0, 0.5, 0);
    var mouthG = keepG(new T.CircleGeometry(1, 12)); mouthG.rotateX(-PI / 2);
    var shellG = keepG(new T.SphereGeometry(1, 14, 8, 0, TWO, 0, PI / 2));
    var archG = keepG(new T.TorusGeometry(1, 0.2, 6, 14, PI));
    var moundG = keepG(new T.ConeGeometry(1, 1, 7)); moundG.translate(0, 0.5, 0);
    var glowG = keepG(new T.CircleGeometry(1, 16)); glowG.rotateX(-PI / 2);

    /* ---------- buckets ---------- */
    var rockB = new Bucket(rockG, rockMat), capB = new Bucket(capG, capMat), tendB = new Bucket(tendG, tendMat);
    var bulbB = new Bucket(bulbG, bulbMat, true), spineB = new Bucket(spineG, boneMat), ribB = new Bucket(ribG, boneMat);
    var skullB = new Bucket(skullG, boneMat), chimB = new Bucket(chimG, darkMat), mouthB = new Bucket(mouthG, mouthMat);
    var shellB = new Bucket(shellG, shellMat), archB = new Bucket(archG, darkMat), moundB = new Bucket(moundG, moundMat);
    var glowB = new Bucket(glowG, glowMat, true);

    /* ---------- island placement (right side only) ---------- */
    var islands = [];
    function tryAt(x, z) {
      var s0 = scan(x, z, 0);
      if (s0.d < 3600 || s0.d + R > 6900) return null;
      var reach = Math.max(s0.d + 600, 2500 + R + 1500);
      var s = scan(x, z, reach);
      if (s.d < 3600 || s.d + R > 6900) return null;
      if (!rightOf(x, z, s.i)) return null;
      for (var u = 0; u < islands.length; u++) {
        var ox = islands[u].x - x, oz = islands[u].z - z;
        if (Math.sqrt(ox * ox + oz * oz) < 2 * R + 800) return null;
      }
      return { x: x, z: z, capY: s.minY - 700 };
    }
    for (k = 0; k < 9; k++) {
      var idx0 = Math.floor((k + 0.5) / 9 * NP), step = Math.max(1, Math.floor(NP / 36)), found = null;
      for (var att = 0; att < 8 && !found; att++) {
        var idx = (idx0 + att * step) % NP;
        for (var lat = 3900; lat <= 5700 && !found; lat += 300) {
          found = tryAt(PX[idx] + RX[idx] * lat, PZ[idx] + RZ[idx] * lat);
        }
      }
      if (found) {
        found.k = k;
        found.plateau = found.capY - HF - rnd() * 500;
        found.yaw = rnd() * TWO;
        found.rockH = R * (1 + 0.4 * rnd());
        found.rockYaw = rnd() * TWO;
        found.capYaw = rnd() * TWO;
        islands.push(found);
      }
    }

    /* ---------- island bodies and set pieces ---------- */
    for (n = 0; n < islands.length; n++) {
      var I = islands[n];
      _P.set(I.x, I.plateau, I.z); _E.set(0, I.yaw, 0); _Q.setFromEuler(_E); _S.set(1, 1, 1); _TI.compose(_P, _Q, _S);

      loc(1, 0, -20, 0, 0, I.rockYaw, 0, 0.9 * R, I.rockH, 0.9 * R); place(rockB);
      loc(1, 0, 4, 0, 0, I.capYaw, 0, 0.95 * R, 30, 0.95 * R); place(capB);
      for (j = 0; j < 5; j++) {
        var ta = rnd() * TWO, trad = R * (0.3 + 0.3 * rnd()), tl = 500 + 400 * rnd();
        loc(1, Math.cos(ta) * trad, -0.5 * I.rockH, Math.sin(ta) * trad, 0, 0, 0, 40, tl, 40); place(tendB);
      }
      for (j = 0; j < 6; j++) {
        var ca = rnd() * TWO, cd = R * (0.15 + 0.6 * rnd()), bs = 14 + 16 * rnd();
        loc(1, Math.cos(ca) * cd, 4 + 0.6 * bs, Math.sin(ca) * cd, 0, 0, 0, bs, bs, bs);
        if (rnd() < 0.4) place(bulbB, 2.4, 0.5, 1.8); else place(bulbB, 0.5, 2.2, 1.8);
      }

      switch (I.k % 4) {
        case 0: /* A: leviathan ribcage */
          loc(m, 0, 160, 0, 0, 0, 0, 55, 55, 1300); place(spineB);
          for (j = 0; j < 7; j++) {
            var hr = 420 - 30 * Math.abs(j - 3);
            loc(m, 0, 150, -480 + 160 * j, 0, 0, 0, hr, hr, hr); place(ribB);
          }
          loc(m, 0, 200, -700, 0, 0, 0, 200, 170, 200); place(skullB);
          for (j = 0; j < 6; j++) { loc(m, 0, 230, -500 + 200 * j, 0, 0, 0, 22, 22, 22); place(bulbB, 0.5, 2.2, 1.8); }
          break;
        case 1: /* B: vent chimneys */
          loc(m, 0, 0, 0, 0, 0, 0, 200, 1000, 200); place(chimB);
          loc(m, 0, 995, 0, 0, 0, 0, 100, 1, 100); place(mouthB);
          for (j = 0; j < 8; j++) {
            var ba = j * PI / 4;
            loc(m, Math.cos(ba) * 230, 10, Math.sin(ba) * 230, 0, 0, 0, 25, 25, 25); place(bulbB, 2.4, 0.5, 1.8);
          }
          for (j = 0; j < 4; j++) {
            var ka = j * PI / 2, kr = 120 + 40 * rnd(), kh = 450 + 350 * rnd();
            var kx = Math.cos(ka) * 480, kz = Math.sin(ka) * 480;
            loc(m, kx, 0, kz, 0, 0, 0, kr, kh, kr); place(chimB);
            loc(m, kx, kh - 5, kz, 0, 0, 0, 0.5 * kr, 1, 0.5 * kr); place(mouthB);
          }
          break;
        case 2: /* C: giant clam */
          loc(m, 0, 300, 0, PI, 0, 0, 620, 300, 480); place(shellB);
          loc(m, 0, 676, -182, -0.9, 0, 0, 620, 300, 480); place(shellB);
          loc(m, 0, 330, 0, 0, 0, 0, 170, 170, 170); place(bulbB, 0.5, 2.2, 1.8);
          break;
        default: /* D: rock arch */
          loc(m, -520, 0, 0, 0, 0, 0, 170, 500, 170); place(chimB);
          loc(m, 520, 0, 0, 0, 0, 0, 170, 500, 170); place(chimB);
          loc(m, 0, 450, 0, 0, 0, 0, 520, 520, 520); place(archB);
          for (j = 0; j < 5; j++) {
            var th = (60 + 15 * j) * PI / 180, ax = Math.cos(th) * 520, ay = 450 + Math.sin(th) * 520, al = 150 + 150 * rnd();
            loc(m, ax, ay, 0, 0, 0, 0, 40, al, 40); place(tendB);
            loc(m, ax, ay - al, 0, 0, 0, 0, 28, 28, 28); place(bulbB, 0.5, 2.2, 1.8);
          }
          break;
      }
    }

    /* ---------- right seabed detail ---------- */
    var eligible = [];
    for (i = 0; i < NP; i++) if (PY[i] - FLOOR_Y <= 9000) eligible.push(i);
    function floorSpot(size) {
      if (!eligible.length) return null;
      var idx = eligible[Math.floor(rnd() * eligible.length) % eligible.length];
      var lat = 3300 + 2900 * rnd();
      var x = PX[idx] + RX[idx] * lat, zc = PZ[idx] + RZ[idx] * lat;
      var s = scan(x, zc, 0);
      if (s.d - size < 2700 || s.d + size > 6800) return null;
      if (!rightOf(x, zc, s.i)) return null;
      return { x: x, z: zc };
    }
    var moundCount = 0, sp, sz;
    for (k = 0; k < 900 && moundCount < 60; k++) {
      sz = 250 + 400 * rnd();
      sp = floorSpot(sz);
      if (!sp) continue;
      _P.set(sp.x, FLOOR_Y, sp.z); _Q.set(0, 0, 0, 1); _S.set(sz, 0.6 * sz, sz);
      moundB.put(_W.compose(_P, _Q, _S));
      moundCount++;
    }
    var glowCount = 0, gs, gp;
    for (k = 0; k < 1000 && glowCount < 80; k++) {
      gs = 150 + 350 * rnd();
      gp = floorSpot(gs);
      if (!gp) continue;
      _P.set(gp.x, FLOOR_Y + 15, gp.z); _Q.set(0, 0, 0, 1); _S.set(gs, 1, gs);
      _W.compose(_P, _Q, _S);
      if (rnd() < 0.75) glowB.put(_W, 0.9, 0.2, 0.7); else glowB.put(_W, 0.2, 0.9, 0.75);
      glowCount++;
    }

    /* ---------- flush: one InstancedMesh per bucket ---------- */
    [rockB, capB, tendB, bulbB, spineB, ribB, skullB, chimB, mouthB, shellB, archB, moundB, glowB].forEach(function (b) { b.flush(); });

    /* ---------- vent mouth pulse (only per-frame work, no allocations) ---------- */
    if (typeof ctx.addAnimated === 'function') {
      ctx.addAnimated(function (t) {
        if (dead) return;
        mouthMat.color.copy(mouthBase).multiplyScalar(0.8 + 0.3 * Math.sin(t * 1.7));
      });
    }

    ctx.add(group);

    return function () {
      dead = true;
      try { if (group.parent) group.parent.remove(group); } catch (e) {}
      for (var q = 0; q < meshes.length; q++) {
        try { group.remove(meshes[q]); } catch (e) {}
        try { meshes[q].dispose(); } catch (e) {}
      }
      for (q = 0; q < disp.length; q++) { try { disp[q].dispose(); } catch (e) {} }
      meshes.length = 0; disp.length = 0;
    };
  }
})();
