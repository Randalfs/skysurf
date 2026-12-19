/* WINTER GAMES HALFPIPE, detail layer 3: atmosphere, light and motion.
   Wraps the base 'winterpipe' theme, so it must load after theme_winterpipe.js. Bright and readable: no rain, no
   darkening. Adds (all CC0-free procedural geometry, no packs):
   - distant snowy ridge silhouettes far beyond the valley, tinted to the horizon colour (aerial perspective)
   - soft light shafts leaning through the valley edges, 5200+ units out
   - low ground mist drifting slowly over the snow
   - a sun halo sprite that follows the sun direction
   - a flock of small birds circling well off the course
   - glinting snow sparkles that pulse in place
   Keep-out: nothing within 2500 units sideways of the course (everything sits at lateral 3300+ or 5200+), nothing
   above the course in the flight corridor (shafts stay 5200+ units out, mist sits on the valley floor, birds fly at lateral 9000+),
   y is relative to the nearest path point, no shadows, no extra Points system (the base already has the snowfall).
   Draw calls: 7 (silhouettes 1, shafts 1, mist 1, sparkles 1, birds 2, halo 1). */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'winterpipe') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('winterpipe l3', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var PI = Math.PI, HW = 16000, GDROP = 1600, GSIDE = 600;

  function call(ctx, name) {
    var a = Array.prototype.slice.call(arguments, 2);
    try { if (ctx && typeof ctx[name] === 'function') return ctx[name].apply(ctx, a); } catch (e) {}
  }
  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function cv(w, h) {
    try { var c = document.createElement('canvas'); c.width = w; c.height = h; var g = c.getContext('2d'); return g ? { c: c, g: g } : null; } catch (e) { return null; }
  }
  /* valley floor under the course (same rule as the base theme) */
  function gyAt(pt, lat) { return pt.p[1] - GDROP - GSIDE * Math.min(1, Math.abs(lat) / HW); }
  function fwdOf(pt) { return pt.f || [0, 0, -1]; }

  /* soft round glow, used for mist, sparkles and the sun halo */
  function glowTex(T, keep, stops) {
    var o = cv(128, 128); if (!o) return null;
    var g = o.g.createRadialGradient(64, 64, 0, 64, 64, 64), k;
    for (k = 0; k < stops.length; k++) g.addColorStop(stops[k][0], stops[k][1]);
    o.g.fillStyle = g; o.g.fillRect(0, 0, 128, 128);
    return keep(new T.CanvasTexture(o.c));
  }
  /* light shaft: vertical fade (bright at the top) times a horizontal soft edge */
  function shaftTex(T, keep) {
    var o = cv(64, 256); if (!o) return null;
    var g = o.g, v = g.createLinearGradient(0, 0, 0, 256), h;
    v.addColorStop(0, 'rgba(255,246,222,0.9)'); v.addColorStop(0.6, 'rgba(255,246,222,0.35)'); v.addColorStop(1, 'rgba(255,246,222,0)');
    g.fillStyle = v; g.fillRect(0, 0, 64, 256);
    g.globalCompositeOperation = 'destination-in';
    h = g.createLinearGradient(0, 0, 64, 0);
    h.addColorStop(0, 'rgba(0,0,0,0)'); h.addColorStop(0.5, 'rgba(0,0,0,1)'); h.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = h; g.fillRect(0, 0, 64, 256);
    return keep(new T.CanvasTexture(o.c));
  }

  function build(ctx) {
    var T = ctx.THREE || window.THREE, AR = ctx.path || [], cam0 = ctx.camera;
    if (!T || AR.length < 12) return null;
    var NP = AR.length, own = [], placed = [], dead = false, i, k, j;
    function keep(o) { own.push(o); return o; }
    function put(o) { o.castShadow = false; o.receiveShadow = false; call(ctx, 'add', o); placed.push(o); return o; }
    var dum = new T.Object3D(), dumB = new T.Object3D(), dumM = new T.Object3D(), dumS = new T.Object3D();
    dumB.rotation.order = 'YXZ'; dumM.rotation.order = 'XYZ'; dumS.rotation.order = 'YXZ';

    /* ---------- 1. distant ridge silhouettes, far beyond the valley, fogged into the horizon colour */
    var rnd = prng(5150), sp = [], sc = [];
    var hazeBase = [0.55, 0.69, 0.82], hazeTop = [0.96, 0.98, 1.0];
    for (var side = -1; side <= 1; side += 2) {
      for (k = 0; k < NP; k += 10) {
        var P = AR[k], f = fwdOf(P), rr = P.r;
        for (j = 0; j < 2; j++) {
          var lat = side * (27000 + rnd() * 2000), along = (j ? 1 : -1) * (600 + rnd() * 1600);
          var cx = P.p[0] + rr[0] * lat + f[0] * along, cz = P.p[2] + rr[2] * lat + f[2] * along;
          var base = P.p[1] - 3200, W = 2200 + rnd() * 1800, H = 2000 + rnd() * 2400;
          var b0 = [cx - f[0] * W, base, cz - f[2] * W], b1 = [cx + f[0] * W, base, cz + f[2] * W], ap = [cx, base + H, cz];
          sp.push(b0[0], b0[1], b0[2], b1[0], b1[1], b1[2], ap[0], ap[1], ap[2]);
          sc.push(hazeBase[0], hazeBase[1], hazeBase[2], hazeBase[0], hazeBase[1], hazeBase[2], hazeTop[0], hazeTop[1], hazeTop[2]);
        }
      }
    }
    if (sp.length) {
      var rg = keep(new T.BufferGeometry());
      rg.setAttribute('position', new T.Float32BufferAttribute(sp, 3));
      rg.setAttribute('color', new T.Float32BufferAttribute(sc, 3));
      var ridge = new T.Mesh(rg, keep(new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, fog: true })));
      ridge.frustumCulled = false; put(ridge);
    }

    /* ---------- 2. light shafts through the valley edges (5200+ units out, outside the corridor) */
    var shaftMat = keep(new T.MeshBasicMaterial({
      map: shaftTex(T, keep), color: 0xffffff, transparent: true, opacity: 0.22, depthWrite: false,
      blending: T.AdditiveBlending, side: T.DoubleSide, fog: false
    }));
    var SH = 14, shaftGeo = keep(new T.PlaneGeometry(1, 1));
    var shafts = new T.InstancedMesh(shaftGeo, shaftMat, SH);
    var shaftData = [];
    for (k = 0; k < SH; k++) {
      var sPt = AR[Math.floor(rnd() * NP * 0.95)], sf = fwdOf(sPt), sSide = k % 2 ? 1 : -1;
      var sLat = sSide * (5200 + rnd() * 1800), sGy = gyAt(sPt, sLat);
      shaftData.push({
        x: sPt.p[0] + sPt.r[0] * sLat, z: sPt.p[2] + sPt.r[2] * sLat, y: sGy + 1100,
        yaw: Math.atan2(sf[0], sf[2]), w: 1100 + rnd() * 900, h: 2200 + rnd() * 500, lean: (sSide > 0 ? 0.16 : -0.16)
      });
    }
    shafts.frustumCulled = false; put(shafts);

    /* ---------- 3. low ground mist, flat soft planes drifting slowly over the snow */
    var MI = 16, mistGeo = keep(new T.PlaneGeometry(1, 1));
    var mistMat = keep(new T.MeshBasicMaterial({
      map: glowTex(T, keep, [[0, 'rgba(250,252,255,0.8)'], [0.5, 'rgba(250,252,255,0.35)'], [1, 'rgba(250,252,255,0)']]),
      color: 0xffffff, transparent: true, opacity: 0.55, depthWrite: false, fog: false
    }));
    var mist = new T.InstancedMesh(mistGeo, mistMat, MI), mistData = [];
    for (k = 0; k < MI; k++) {
      var mPt = AR[Math.floor(rnd() * NP * 0.95)], mf = fwdOf(mPt), mSide = rnd() < 0.5 ? -1 : 1;
      var mS = 2600 + rnd() * 1800;
      var mLat = mSide * (2700 + mS / 2 + 200 + rnd() * 5500), mgy = gyAt(mPt, mLat);
      mistData.push({
        x: mPt.p[0] + mPt.r[0] * mLat, z: mPt.p[2] + mPt.r[2] * mLat, y: mgy + 60, rx: mPt.r[0], rz: mPt.r[2],
        s: mS, rot: rnd() * PI, ph: rnd() * 6.283
      });
    }
    mist.frustumCulled = false; put(mist);

    /* ---------- 4. glinting snow sparkles, billboarded, pulsing in place */
    var SPK = 160, spkGeo = keep(new T.PlaneGeometry(1, 1));
    var spkMat = keep(new T.MeshBasicMaterial({
      map: glowTex(T, keep, [[0, 'rgba(255,255,255,1)'], [0.2, 'rgba(255,255,255,0.9)'], [1, 'rgba(255,255,255,0)']]),
      color: 0xffffff, transparent: true, opacity: 0.9, depthWrite: false, blending: T.AdditiveBlending, fog: false
    }));
    var spark = new T.InstancedMesh(spkGeo, spkMat, SPK), sparkData = [];
    for (k = 0; k < SPK; k++) {
      var pPt = AR[Math.floor(rnd() * NP * 0.95)], pSide = rnd() < 0.5 ? -1 : 1;
      var pLat = pSide * (3300 + rnd() * 3200), pgy = gyAt(pPt, pLat);
      var sv = new T.Vector3(pPt.p[0] + pPt.r[0] * pLat, pgy + 20 + rnd() * 320, pPt.p[2] + pPt.r[2] * pLat);
      sparkData.push({ p: sv, s: 46 + rnd() * 60, f: 0.5 + rnd() * 1.4, ph: rnd() * 100 });
    }
    spark.frustumCulled = false; put(spark);

    /* ---------- 5. small flock circling well off the course (two wing meshes per frame: flap in opposite senses) */
    var NB = 24, wingL = keep(new T.BufferGeometry()), wingR = keep(new T.BufferGeometry());
    wingL.setAttribute('position', new T.Float32BufferAttribute([0, 0, 0, 2.6, 0, -0.5, 2.6, 0, 0.4], 3));
    wingR.setAttribute('position', new T.Float32BufferAttribute([0, 0, 0, -2.6, 0, -0.5, -2.6, 0, 0.4], 3));
    var birdMat = keep(new T.MeshBasicMaterial({ color: 0x2b3442, side: T.DoubleSide, fog: true }));
    var birdL = new T.InstancedMesh(wingL, birdMat, NB), birdR = new T.InstancedMesh(wingR, birdMat, NB), birds = [];
    for (k = 0; k < NB; k++) {
      var fl = Math.floor(k / 8), bq = Math.floor((fl + 0.5) * NP / 3), bPt = AR[Math.min(NP - 1, bq)], bf = fwdOf(bPt);
      var bSide = fl % 2 ? 1 : -1, bLat = bSide * 9600;
      birds.push({
        cx: bPt.p[0] + bPt.r[0] * bLat, cz: bPt.p[2] + bPt.r[2] * bLat, y: bPt.p[1] + 1300 + rnd() * 400,
        rx: bPt.r[0], rz: bPt.r[2], fx: bf[0], fz: bf[2], R: 280 + rnd() * 260, spd: 0.14 + rnd() * 0.08, ph: rnd() * 6.283
      });
    }
    birdL.frustumCulled = false; birdR.frustumCulled = false; put(birdL); put(birdR);

    /* ---------- 6. sun halo sprite, placed along the real sun direction, camera-relative */
    var haloMat = keep(new T.SpriteMaterial({
      map: glowTex(T, keep, [[0, 'rgba(255,252,240,1)'], [0.14, 'rgba(255,246,225,0.8)'], [0.42, 'rgba(255,236,200,0.2)'], [1, 'rgba(255,230,190,0)']]),
      color: 0xffffff, transparent: true, opacity: 0.35, depthWrite: false, depthTest: false, blending: T.AdditiveBlending, fog: false
    }));
    var halo = new T.Sprite(haloMat);
    halo.scale.setScalar(7000); halo.renderOrder = 999; halo.frustumCulled = false; put(halo);
    var sunDir = new T.Vector3(0.5, 0.45, -0.6).normalize(), tmpSun = new T.Vector3();

    /* ---------- per-frame motion: reuses the dummies and vectors above, no allocations */
    call(ctx, 'addAnimated', function (t) {
      if (dead) return;
      var cam = ctx.camera || cam0;
      if (!cam) return;
      var b, s, m, pulse;

      for (b = 0; b < NB; b++) {
        var B = birds[b], ang = t * B.spd + B.ph, cs = Math.cos(ang), sn = Math.sin(ang);
        var vx = -sn * B.rx + cs * B.fx, vz = -sn * B.rz + cs * B.fz, yaw = Math.atan2(vx, vz), flap = Math.sin(t * 9 + B.ph * 3) * 0.55;
        dumB.position.set(B.cx + B.rx * cs * B.R + B.fx * sn * B.R, B.y + Math.sin(t * 0.6 + B.ph) * 25, B.cz + B.rz * cs * B.R + B.fz * sn * B.R);
        dumB.rotation.set(0, yaw, flap); dumB.scale.setScalar(16); dumB.updateMatrix(); birdL.setMatrixAt(b, dumB.matrix);
        dumB.rotation.set(0, yaw, -flap); dumB.updateMatrix(); birdR.setMatrixAt(b, dumB.matrix);
      }
      birdL.instanceMatrix.needsUpdate = true; birdR.instanceMatrix.needsUpdate = true;

      for (s = 0; s < SPK; s++) {
        var SP = sparkData[s];
        pulse = Math.pow(Math.max(0, Math.sin(t * SP.f + SP.ph)), 8);
        dum.position.copy(SP.p); dum.quaternion.copy(cam.quaternion); dum.scale.setScalar(SP.s * (0.2 + pulse));
        dum.updateMatrix(); spark.setMatrixAt(s, dum.matrix);
      }
      spark.instanceMatrix.needsUpdate = true;

      for (m = 0; m < MI; m++) {
        var MD = mistData[m], drift = Math.sin(t * 0.05 + MD.ph) * 180;
        dumM.position.set(MD.x + MD.rx * drift, MD.y + Math.sin(t * 0.1 + MD.ph) * 12, MD.z + MD.rz * drift);
        dumM.rotation.set(-PI / 2, 0, MD.rot); dumM.scale.set(MD.s, MD.s, 1); dumM.updateMatrix(); mist.setMatrixAt(m, dumM.matrix);
      }
      mist.instanceMatrix.needsUpdate = true;

      for (s = 0; s < SH; s++) {
        var SD = shaftData[s];
        dumS.position.set(SD.x, SD.y + SD.h * 0.5, SD.z); dumS.rotation.set(0, SD.yaw, SD.lean);
        dumS.scale.set(SD.w, SD.h, 1); dumS.updateMatrix(); shafts.setMatrixAt(s, dumS.matrix);
      }
      shafts.instanceMatrix.needsUpdate = true;

      if (ctx.sun && ctx.sun.position && ctx.sun.target) {
        tmpSun.subVectors(ctx.sun.position, ctx.sun.target.position);
        if (tmpSun.lengthSq() > 1e-6) sunDir.copy(tmpSun.normalize());
      }
      halo.position.copy(cam.position).addScaledVector(sunDir, 18000);
    });

    return function () {
      dead = true;
      for (var p = 0; p < placed.length; p++) { try { if (placed[p].parent) placed[p].parent.remove(placed[p]); } catch (e) {} }
      placed.length = 0;
      for (var q = 0; q < own.length; q++) { try { if (own[q] && own[q].dispose) own[q].dispose(); } catch (e) {} }
      own.length = 0;
    };
  }
})();
