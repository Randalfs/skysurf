/* STORMSPIRE SKYLINE - thunder theme, detail layer 1: a far skyline of colossal dark storm-rock spires on both sides
   of the whole course, with glowing blue beacon crystals on bronze lightning rods on some of the tips.
   Wraps the base 'thunder' theme (theme_thunder.js) the same way theme_woodland_l1.js wraps 'woodland': the original
   apply runs first, then this layer is built, and the returned teardown calls both teardowns.
   Zone owned by this file: objects whose centre is 14500 to 17000 units (horizontal) from the nearest course point.
   Spires are placed sideways of every 14th course frame (both sides) and in a 5-spire fan beyond each end of the
   course. Every spot is accepted only if its nearest course point is inside the zone; spire bases sit 9000 units under
   the local course height (they dissolve in fog) and tops are at most 2500 above the nearest course point (rod spires
   are capped at +1900 so their caps stay under +2500). Nothing can enter the flight space: the closest object is
   14500 units from any course point, and the hard-rule check (scan.d - baseR >= 2500 + baseR + 1500) is kept.
   Draw calls: 5 (main spires, shoulder spires, bronze rods, beacon crystals, beacon halo Points). No shadows, no
   textures or assets downloaded (the halo is a canvas gradient drawn in code), no per-frame allocations: the animation
   callback only writes two material values. Geometry, materials, meshes and the canvas texture are disposed on
   teardown. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'thunder') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('thunder l1', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var PI = Math.PI;
  var ZONE_MIN = 14500, ZONE_MAX = 17000, LAT0 = 14800, LAT_RANGE = 1800, LAT_STEP = 600, FAN_LAT = 15500;
  var SIDE_STEP = 14, CLEAR = 2500, REACH_PAD = 1500;

  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  function build(ctx) {
    var T = ctx.THREE || window.THREE;
    if (!T || !ctx.add || !ctx.path) return null;
    var PATH = ctx.path, NP = PATH.length;
    if (NP < 8) return null;
    var rnd = prng(0x5713 + NP);
    var dead = false;

    /* nearest course point to (x, z): horizontal distance and index */
    function scan(x, z) {
      var best = 1e30, bi = 0, k, p, dx, dz, d;
      for (k = 0; k < NP; k++) {
        p = PATH[k].p; dx = p[0] - x; dz = p[2] - z; d = dx * dx + dz * dz;
        if (d < best) { best = d; bi = k; }
      }
      return { d: Math.sqrt(best), i: bi };
    }

    /* walk outward from anchor (ax, az) along unit (dx, dz) until the nearest course point is in the zone */
    function findSpot(ax, az, dx, dz, lat) {
      var k, x, z, s;
      for (k = 0; k < 5; k++) {
        x = ax + dx * lat; z = az + dz * lat;
        s = scan(x, z);
        if (s.d >= ZONE_MIN && s.d <= ZONE_MAX) return { x: x, z: z, s: s };
        lat += LAT_STEP;
      }
      return null;
    }

    /* 1. collect spots: both sides of every 14th frame, then the fans beyond each end */
    var spots = [], idx, side, pf, rx, rz, rl, k2, fx, fz, fl, bx, bz, sn, cs, sp;
    for (idx = 4; idx < NP - 4; idx += SIDE_STEP) {
      pf = PATH[idx];
      rx = pf.r[0]; rz = pf.r[2]; rl = Math.sqrt(rx * rx + rz * rz) || 1; rx /= rl; rz /= rl;
      for (side = -1; side <= 1; side += 2) {
        sp = findSpot(pf.p[0], pf.p[2], rx * side, rz * side, LAT0 + rnd() * LAT_RANGE);
        if (sp) spots.push(sp);
      }
    }
    var ends = [
      { p: PATH[0].p, f: PATH[0].f, back: true },
      { p: PATH[NP - 1].p, f: PATH[NP - 1].f, back: false }
    ];
    var e, ang;
    for (e = 0; e < 2; e++) {
      fx = ends[e].f[0]; fz = ends[e].f[2]; fl = Math.sqrt(fx * fx + fz * fz) || 1; fx /= fl; fz /= fl;
      if (ends[e].back) { fx = -fx; fz = -fz; }
      for (k2 = 0; k2 < 5; k2++) {
        ang = (-60 + k2 * 30) * PI / 180;
        cs = Math.cos(ang); sn = Math.sin(ang);
        bx = fx * cs - fz * sn; bz = fx * sn + fz * cs;
        sp = findSpot(ends[e].p[0], ends[e].p[2], bx, bz, FAN_LAT);
        if (sp) spots.push(sp);
      }
    }
    if (!spots.length) return null;

    /* 2. per-spot geometry data, with the hard-rule clearance check */
    var S = [], n, spot, baseR, nearY, topY, bottomY, H, rod, yaw, lean, zc = 0;
    for (n = 0; n < spots.length; n++) {
      spot = spots[n];
      baseR = 900 + rnd() * 1100;
      if (spot.s.d - baseR < CLEAR + baseR + REACH_PAD) continue;
      nearY = PATH[spot.s.i].p[1];
      rod = (n % 3) === 0;
      topY = nearY + (-600 + rnd() * 3100);
      if (rod && topY > nearY + 1900) topY = nearY + 1900;
      bottomY = nearY - 9000;
      H = topY - bottomY;
      S.push({
        x: spot.x, z: spot.z, R: baseR, H: H, bottom: bottomY, top: topY, rod: rod,
        sz: baseR * (0.7 + rnd() * 0.5), yaw: rnd() * 2 * PI,
        rx: (rnd() * 2 - 1) * 0.06, rz: (rnd() * 2 - 1) * 0.06,
        col: rnd(), sh: [
          { a: rnd() * 2 * PI, h: 0.55 + rnd() * 0.25 },
          { a: rnd() * 2 * PI, h: 0.55 + rnd() * 0.25 }
        ]
      });
      if (rod) zc++;
    }
    if (!S.length) return null;

    /* 3. shared geometry, materials, texture */
    var coneGeo = new T.ConeGeometry(1, 1, 6, 1);
    coneGeo.translate(0, 0.5, 0);
    var rodGeo = new T.CylinderGeometry(0.15, 1, 1, 4, 1);
    rodGeo.translate(0, 0.5, 0);
    var crystalGeo = new T.OctahedronGeometry(1, 0);
    var spireMat = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 1, metalness: 0, flatShading: true, emissive: 0x05080f, emissiveIntensity: 0.6 });
    var rodMat = new T.MeshStandardMaterial({ color: 0xd9b070, roughness: 0.45, metalness: 0.8 });
    var crystalMat = new T.MeshBasicMaterial({ color: 0x8fd0ff, fog: false });
    var canvasTex = null, haloMap = null, haloMat, pointsGeo = null;
    try {
      var cvs = document.createElement('canvas'); cvs.width = 64; cvs.height = 64;
      var g2 = cvs.getContext('2d');
      var gr = g2.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.35, 'rgba(255,255,255,0.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g2.fillStyle = gr; g2.fillRect(0, 0, 64, 64);
      canvasTex = new T.CanvasTexture(cvs); haloMap = canvasTex;
    } catch (e) { canvasTex = null; haloMap = null; }
    haloMat = new T.PointsMaterial({
      size: 1400, sizeAttenuation: true, map: haloMap, color: 0x6ab8ff, transparent: true, opacity: 0.5,
      blending: T.AdditiveBlending, depthWrite: false, fog: false
    });

    var C_ROCK_A = new T.Color(0x1b2640), C_ROCK_B = new T.Color(0x2a3348), tmpCol = new T.Color();
    var m4 = new T.Matrix4(), pv = new T.Vector3(), sv = new T.Vector3(), qv = new T.Quaternion(), ev = new T.Euler();

    var group = new T.Group();
    var meshes = [], geos = [], mats = [];
    geos.push(coneGeo, rodGeo, crystalGeo); mats.push(spireMat, rodMat, crystalMat, haloMat);

    function finish(im) {
      im.castShadow = false; im.receiveShadow = false; im.frustumCulled = false;
      im.matrixAutoUpdate = false; im.updateMatrix();
      group.add(im); meshes.push(im);
    }

    /* 4. main spires (InstancedMesh 1) */
    var nMain = S.length, mainIM = new T.InstancedMesh(coneGeo, spireMat, nMain), j, o;
    for (j = 0; j < nMain; j++) {
      o = S[j];
      pv.set(o.x, o.bottom, o.z);
      ev.set(o.rx, o.yaw, o.rz, 'YXZ'); qv.setFromEuler(ev);
      sv.set(o.R, o.H, o.sz);
      m4.compose(pv, qv, sv);
      mainIM.setMatrixAt(j, m4);
      tmpCol.copy(C_ROCK_A).lerp(C_ROCK_B, o.col);
      mainIM.setColorAt(j, tmpCol);
    }
    mainIM.instanceMatrix.needsUpdate = true;
    if (mainIM.instanceColor) mainIM.instanceColor.needsUpdate = true;
    finish(mainIM);

    /* 5. shoulder spires (InstancedMesh 2): two per main spire, 0.7 * baseR from its centre */
    var nSh = nMain * 2, shIM = new T.InstancedMesh(coneGeo, spireMat, nSh), q, sj, sh, off, sx2;
    for (j = 0, q = 0; j < nMain; j++) {
      o = S[j];
      for (sj = 0; sj < 2; sj++) {
        sh = o.sh[sj]; off = o.R * 0.7;
        pv.set(o.x + Math.cos(sh.a) * off, o.bottom, o.z + Math.sin(sh.a) * off);
        ev.set(0, sh.a, 0, 'YXZ'); qv.setFromEuler(ev);
        sv.set(o.R * 0.5, o.H * sh.h, o.R * 0.5);
        m4.compose(pv, qv, sv);
        shIM.setMatrixAt(q, m4);
        tmpCol.copy(C_ROCK_A).lerp(C_ROCK_B, (o.col + sj * 0.37) % 1);
        shIM.setColorAt(q, tmpCol);
        q++;
      }
    }
    shIM.instanceMatrix.needsUpdate = true;
    if (shIM.instanceColor) shIM.instanceColor.needsUpdate = true;
    finish(shIM);

    /* 6. bronze lightning rods (InstancedMesh 3) and their beacon crystals (InstancedMesh 4) on every 3rd spire */
    var rodIM = null, crIM = null, rodList = [], rj, rr;
    if (zc > 0) {
      rodIM = new T.InstancedMesh(rodGeo, rodMat, zc);
      crIM = new T.InstancedMesh(crystalGeo, crystalMat, zc);
      for (j = 0, rr = 0; j < nMain; j++) {
        o = S[j];
        if (!o.rod) continue;
        pv.set(o.x, o.top - 40, o.z);
        ev.set(0, 0, 0, 'YXZ'); qv.setFromEuler(ev);
        sv.set(70, 600, 70);
        m4.compose(pv, qv, sv);
        rodIM.setMatrixAt(rr, m4);
        pv.set(o.x, o.top + 560, o.z);
        sv.set(90, 220, 90);
        m4.compose(pv, qv, sv);
        crIM.setMatrixAt(rr, m4);
        rodList.push(o.x, o.top + 560, o.z);
        rr++;
      }
      rodIM.instanceMatrix.needsUpdate = true;
      crIM.instanceMatrix.needsUpdate = true;
      finish(rodIM);
      finish(crIM);

      /* 7. beacon halos: one Points object at the rod tops */
      pointsGeo = new T.BufferGeometry();
      pointsGeo.setAttribute('position', new T.Float32BufferAttribute(new Float32Array(rodList), 3));
      geos.push(pointsGeo);
      var halo = new T.Points(pointsGeo, haloMat);
      halo.castShadow = false; halo.receiveShadow = false; halo.frustumCulled = false;
      halo.matrixAutoUpdate = false; halo.updateMatrix();
      group.add(halo); meshes.push(halo);
    }

    ctx.add(group);

    /* 8. animation: halo breathing and crystal pulse; no allocations per frame */
    if (typeof ctx.addAnimated === 'function') ctx.addAnimated(function (t) {
      if (dead) return;
      var s = Math.sin((t || 0) * 1.7);
      haloMat.opacity = 0.35 + 0.2 * s;
      crystalMat.color.setRGB(0.45 + 0.15 * s, 0.75 + 0.1 * s, 1);
    });

    return function teardown() {
      dead = true;
      try { if (group.parent) group.parent.remove(group); } catch (e) {}
      var a2, b2;
      for (a2 = 0; a2 < meshes.length; a2++) { try { meshes[a2].dispose && meshes[a2].dispose(); } catch (e) {} }
      for (b2 = 0; b2 < geos.length; b2++) { try { geos[b2].dispose(); } catch (e) {} }
      for (b2 = 0; b2 < mats.length; b2++) { try { mats[b2].dispose(); } catch (e) {} }
      try { if (canvasTex) canvasTex.dispose(); } catch (e) {}
      meshes.length = 0; geos.length = 0; mats.length = 0; rodList.length = 0; S.length = 0; spots.length = 0;
    };
  }
})();
