(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'skysurf') base = list[i];   /* NO break: there are two 'skysurf' entries, the last is the real one */
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('skysurf l4', e); }
    return function () { try { if (typeof d1 === 'function') d1(); } catch (e) {} try { if (typeof d2 === 'function') d2(); } catch (e) {} };
  };

  function prng(seed) {
    var s = seed >>> 0;
    return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  }

  function build(ctx) {
    var T = ctx.THREE || window.THREE;
    var PATH = ctx.path;
    if (!PATH || PATH.length < 8 || !T) return null;

    var PL = PATH.length, rnd = prng(4404);
    var q, i, j, k, f, b, dx, dy, dz, LEN = 0;
    var alive = true;
    var disp = [];
    var root = new T.Group();

    function clamp(v, a, c) { return v < a ? a : (v > c ? c : v); }
    function ok(s, F) { return s.d - F >= 7000 && s.d + F <= 16000; }

    /* PLACEMENT HELPER (exact) */
    function scan(x, z) { var best = 1e30, bi = 0, maxY = -1e30, lim = 9000 * 9000, q, dx, dz, d;
      for (q = 0; q < PL; q++) { dx = x - PATH[q].p[0]; dz = z - PATH[q].p[2]; d = dx * dx + dz * dz; if (d < best) { best = d; bi = q; } if (d < lim && PATH[q].p[1] > maxY) maxY = PATH[q].p[1]; }
      var ny = PATH[bi].p[1]; return { d: Math.sqrt(best), i: bi, top: maxY > ny ? maxY : ny }; }

    function at(anchor, side, lat) {
      var a = PATH[anchor];
      var x = a.p[0] + a.r[0] * side * lat, z = a.p[2] + a.r[2] * side * lat;
      return { x: x, z: z, s: scan(x, z) };
    }

    /* shared transform helpers (reused objects) */
    var M4 = new T.Matrix4(), PV = new T.Vector3(), SV = new T.Vector3(), QT = new T.Quaternion(), EU = new T.Euler(), CL = new T.Color();
    function mat(px, py, pz, yaw, sx, sy, sz) {
      PV.set(px, py, pz); EU.set(0, yaw, 0); QT.setFromEuler(EU); SV.set(sx, sy, sz);
      return M4.compose(PV, QT, SV);
    }

    for (q = 1; q < PL; q++) {
      dx = PATH[q].p[0] - PATH[q - 1].p[0];
      dy = PATH[q].p[1] - PATH[q - 1].p[1];
      dz = PATH[q].p[2] - PATH[q - 1].p[2];
      LEN += Math.sqrt(dx * dx + dy * dy + dz * dz);
    }

    /* ---- A. HIGH CLOUD BANKS (1 draw call) ---- */
    var CLOUD_C = [0xfff2e2, 0xffd9d0, 0xe6d2ff];
    var cloudPuffs = [];
    var NC = clamp(Math.round(LEN / 1500), 40, 110);
    for (j = 0; j < NC; j++) {
      var side = (j % 2 === 0) ? 1 : -1;
      var anc = clamp(Math.floor((j + rnd()) / NC * (PL - 1)), 0, PL - 1);
      var lat = 8500 + rnd() * 6000;
      var P = at(anc, side, lat);
      var cy = P.s.top + 2500 + 400 + rnd() * 3500;
      var cc = CLOUD_C[Math.floor(rnd() * 3)];
      var clump = [];
      for (k = 0; k < 3; k++) {
        var hx = 900 + rnd() * 900, hy = 220 + rnd() * 160, hz = 700 + rnd() * 600;
        var px = P.x + (rnd() * 2 - 1) * 900, py = cy + (rnd() * 2 - 1) * 120, pz = P.z + (rnd() * 2 - 1) * 600;
        var yaw = rnd() * Math.PI * 2;
        if (py - hy < P.s.top + 2500) py = P.s.top + 2500 + hy;
        clump.push({ x: px, y: py, z: pz, yaw: yaw, hx: hx, hy: hy, hz: hz, c: cc });
      }
      if (ok(P.s, 2700)) for (k = 0; k < 3; k++) cloudPuffs.push(clump[k]);
    }
    if (cloudPuffs.length) {
      var cGeo = new T.IcosahedronGeometry(1, 1);
      var cMat = new T.MeshLambertMaterial();
      var cMesh = new T.InstancedMesh(cGeo, cMat, cloudPuffs.length);
      for (i = 0; i < cloudPuffs.length; i++) {
        var pc = cloudPuffs[i];
        cMesh.setMatrixAt(i, mat(pc.x, pc.y, pc.z, pc.yaw, pc.hx, pc.hy, pc.hz));
        cMesh.setColorAt(i, CL.setHex(pc.c));
      }
      cMesh.instanceMatrix.needsUpdate = true;
      if (cMesh.instanceColor) cMesh.instanceColor.needsUpdate = true;
      cMesh.castShadow = false; cMesh.receiveShadow = false; cMesh.frustumCulled = false;
      cMesh.matrixAutoUpdate = false; cMesh.updateMatrix();
      root.add(cMesh);
      disp.push(cGeo, cMat, cMesh);
    }

    /* ---- B. BIRD FLOCKS (5 draw calls) ---- */
    var birdGeo = new T.BufferGeometry();
    birdGeo.setAttribute('position', new T.BufferAttribute(new Float32Array([
      0, 0, 0.25, -0.5, 0, -0.2, 0, 0, 0.02,
      0, 0, 0.25, 0, 0, 0.02, 0.5, 0, -0.2
    ]), 3));
    birdGeo.setAttribute('normal', new T.BufferAttribute(new Float32Array([
      0, 1, 0, 0, 1, 0, 0, 1, 0,
      0, 1, 0, 0, 1, 0, 0, 1, 0
    ]), 3));
    var birdMat = new T.MeshBasicMaterial({ color: 0x3a2d5c, side: T.DoubleSide });
    disp.push(birdGeo, birdMat);

    var flocks = [], flockSpeed = [];
    for (f = 0; f < 5; f++) {
      var fside = (f % 2 === 0) ? -1 : 1;
      var fanc = clamp(Math.floor((f + 0.5) / 5 * (PL - 1)), 0, PL - 1);
      var flat = 9000 + rnd() * 3000;
      var CR = 600 + rnd() * 600;
      var FP = at(fanc, fside, flat);
      var fcy = FP.s.top + 2500 + 300 + rnd() * 1500;
      var spd = 0.04 + rnd() * 0.04;
      if (!(ok(FP.s, CR + 100) && fcy - 80 >= FP.s.top + 2500)) continue;
      var fm = new T.InstancedMesh(birdGeo, birdMat, 14);
      for (k = 0; k < 14; k++) {
        var ang = k / 14 * Math.PI * 2 + rnd() * 0.3;
        var R = CR + (rnd() * 2 - 1) * 150;
        var by = (rnd() * 2 - 1) * 80;
        var bsc = 60 + rnd() * 30;
        fm.setMatrixAt(k, mat(Math.cos(ang) * R, by, Math.sin(ang) * R, -ang, bsc, bsc, bsc));
      }
      fm.instanceMatrix.needsUpdate = true;
      fm.position.set(FP.x, fcy, FP.z);
      fm.castShadow = false; fm.receiveShadow = false; fm.frustumCulled = false;
      root.add(fm);
      flocks.push(fm);
      flockSpeed.push(spd);
      disp.push(fm);
    }
    var NF = flocks.length;

    /* ---- C. BALLOONS (3 draw calls) ---- */
    var BAL_C = [0xff7ab0, 0xffb35c, 0xfff2e2, 0xe6d2ff];
    var balGroup = new T.Group();
    root.add(balGroup);
    var NB = clamp(Math.round(LEN / 12000), 6, 10);
    var bl = [];
    for (b = 0; b < NB; b++) {
      var bside = (b % 2 === 0) ? 1 : -1;
      var banc = clamp(Math.floor((b + 0.5) / NB * (PL - 1)), 0, PL - 1);
      var blat = 7800 + rnd() * 3500;
      var BP = at(banc, bside, blat);
      var bottom = BP.s.top + 2500 + 60 + rnd() * 2000;
      var bcol = BAL_C[Math.floor(rnd() * BAL_C.length)];
      if (ok(BP.s, 300) && bottom - 60 >= BP.s.top + 2500) bl.push({ x: BP.x, z: BP.z, y: bottom, c: bcol });
    }
    if (bl.length) {
      var nBal = bl.length;
      var envGeo = new T.IcosahedronGeometry(1, 1);
      var envMat = new T.MeshLambertMaterial();
      var envMesh = new T.InstancedMesh(envGeo, envMat, nBal);
      var basGeo = new T.BoxGeometry(1, 1, 1);
      var basMat = new T.MeshLambertMaterial({ color: 0x6a4a3c, flatShading: true });
      var basMesh = new T.InstancedMesh(basGeo, basMat, nBal);
      var burGeo = new T.IcosahedronGeometry(1, 0);
      var burMat = new T.MeshBasicMaterial({ color: 0xffffff });
      burMat.color.setRGB(2.6, 1.5, 0.7);
      var burMesh = new T.InstancedMesh(burGeo, burMat, nBal);
      for (i = 0; i < nBal; i++) {
        var bb = bl[i];
        envMesh.setMatrixAt(i, mat(bb.x, bb.y + 520, bb.z, 0, 260, 330, 260));
        envMesh.setColorAt(i, CL.setHex(bb.c));
        basMesh.setMatrixAt(i, mat(bb.x, bb.y + 30, bb.z, 0, 70, 60, 70));
        burMesh.setMatrixAt(i, mat(bb.x, bb.y + 150, bb.z, 0, 28, 28, 28));
      }
      var bMeshes = [envMesh, basMesh, burMesh];
      for (i = 0; i < bMeshes.length; i++) {
        var bm = bMeshes[i];
        bm.instanceMatrix.needsUpdate = true;
        if (bm.instanceColor) bm.instanceColor.needsUpdate = true;
        bm.castShadow = false; bm.receiveShadow = false; bm.frustumCulled = false;
        balGroup.add(bm);
      }
      disp.push(envGeo, envMat, envMesh, basGeo, basMat, basMesh, burGeo, burMat, burMesh);
    }

    /* ---- D. CELESTIAL (4 draw calls), camera-following ---- */
    var cel = new T.Group();
    cel.userData.noClear = true;
    cel.userData.noBatch = true;
    root.add(cel);
    var MR = 30000;
    function dirPos(x, y, z) { var l = Math.sqrt(x * x + y * y + z * z); return [x / l * MR, y / l * MR, z / l * MR]; }
    function celMat(opts) {
      opts.transparent = true; opts.fog = false; opts.depthWrite = false;
      return new T.MeshBasicMaterial(opts);
    }

    var moonP = dirPos(-0.62, 0.42, -0.66);
    var moonGeo = new T.SphereGeometry(2300, 20, 12);
    var moonMat = celMat({ color: 0xffe6d8, opacity: 0.55 });
    var moon = new T.Mesh(moonGeo, moonMat);
    moon.position.set(moonP[0], moonP[1], moonP[2]);
    moon.frustumCulled = false;
    cel.add(moon);

    var ringGeo = new T.RingGeometry(3100, 4300, 48);
    var ringMat = celMat({ color: 0xffc9a8, opacity: 0.35, side: T.DoubleSide });
    var ring = new T.Mesh(ringGeo, ringMat);
    ring.position.set(moonP[0], moonP[1], moonP[2]);
    ring.rotation.x = 1.25;
    ring.rotation.z = 0.35;
    ring.frustumCulled = false;
    cel.add(ring);

    var smP = dirPos(-0.2, 0.62, 0.76);
    var smGeo = new T.SphereGeometry(800, 14, 10);
    var smMat = celMat({ color: 0xe6d2ff, opacity: 0.6 });
    var smMoon = new T.Mesh(smGeo, smMat);
    smMoon.position.set(smP[0], smP[1], smP[2]);
    smMoon.frustumCulled = false;
    cel.add(smMoon);

    var sunL = Math.sqrt(0.5 * 0.5 + 0.45 * 0.45 + 0.6 * 0.6);
    var sux = 0.5 / sunL, suy = 0.45 / sunL, suz = -0.6 / sunL;
    var starArr = new Float32Array(140 * 3), ns = 0, guard = 0;
    while (ns < 140 && guard < 20000) {
      guard++;
      var sx = rnd() * 2 - 1, sy = rnd() * 2 - 1, sz = rnd() * 2 - 1;
      var sl = Math.sqrt(sx * sx + sy * sy + sz * sz);
      if (sl < 0.0001) continue;
      sx /= sl; sy /= sl; sz /= sl;
      if (sy < 0.64) continue;
      if (sx * sux + sy * suy + sz * suz > 0.94) continue;
      starArr[ns * 3] = sx * MR; starArr[ns * 3 + 1] = sy * MR; starArr[ns * 3 + 2] = sz * MR;
      ns++;
    }
    var starGeo = new T.BufferGeometry();
    starGeo.setAttribute('position', new T.BufferAttribute(starArr.subarray(0, ns * 3), 3));
    var starMat = new T.PointsMaterial({ color: 0xfff2e2, size: 2.2, sizeAttenuation: false, opacity: 0.8, transparent: true, fog: false, depthWrite: false });
    var stars = new T.Points(starGeo, starMat);
    stars.frustumCulled = false;
    cel.add(stars);

    disp.push(moonGeo, moonMat, ringGeo, ringMat, smGeo, smMat, starGeo, starMat);

    ctx.add(root);

    /* single animation callback: zero allocations */
    ctx.addAnimated(function (t, dt) {
      if (!alive) return;
      if (ctx.camera) cel.position.copy(ctx.camera.position);
      for (var f2 = 0; f2 < NF; f2++) flocks[f2].rotation.y = t * flockSpeed[f2];
      balGroup.position.y = Math.sin(t * 0.25) * 60;
    });

    return function () {
      alive = false;
      try { if (root.parent) root.parent.remove(root); } catch (e) {}
      for (var d = 0; d < disp.length; d++) { try { disp[d].dispose(); } catch (e) {} }
    };
  }
})();
