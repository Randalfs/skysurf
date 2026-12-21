/* CHRONO FRACTURE - detail layer 4: camera-locked sky dome features.
   Wraps the base 'chrono' theme (theme_chrono.js) and adds large, faint sky art at radius 40000 that is parented to one
   Group which is moved to the camera every frame, so it behaves like a skybox: it is never reached and never enters the
   flight space. Content: three ghost clock dials (ring and tick instances, animated hands), two armillary arches, a
   gear constellation point cloud and a gear-tooth horizon silhouette in two normal-blended bands.
   16 draw calls in total, no shadows, no textures, no asset loads, no per-frame allocations. Teardown removes the dome and
   disposes every geometry, material and instanced mesh created here. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'chrono') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('chrono l4', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var TAU = Math.PI * 2, RD = 40000, SEED = 7404, GEAR_R = 39500, HORIZON_BOTTOM = -0.12;

  /* prng(seed): same generator as theme_woodland_l1.js */
  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  /* dome direction for azimuth az, elevation el, radius r; writes into out[0..2] */
  function dirPt(az, el, r, out) {
    var ce = Math.cos(el);
    out[0] = Math.sin(az) * ce * r; out[1] = Math.sin(el) * r; out[2] = Math.cos(az) * ce * r;
    return out;
  }

  function build(ctx) {
    var T = ctx.THREE || window.THREE;
    if (!T || !ctx.camera || typeof ctx.add !== 'function' || typeof ctx.addAnimated !== 'function') return null;

    var dead = false, rnd = prng(SEED), made = [], i, j, k, a, d;
    var dome = new T.Group();
    ctx.add(dome);

    /* every material: fog off, transparent, no depth write, depth test on, double sided */
    function M(Cls, p) {
      var o = { fog: false, transparent: true, depthWrite: false, depthTest: true, side: T.DoubleSide }, key;
      for (key in p) o[key] = p[key];
      var m = new Cls(o); made.push(m); return m;
    }
    /* every mesh/points: never culled, drawn early, no shadows */
    function tag(o) { o.frustumCulled = false; o.renderOrder = -20; o.castShadow = false; o.receiveShadow = false; return o; }
    function G(g) { made.push(g); return g; }

    var dialMat = M(T.MeshBasicMaterial, { color: new T.Color().setRGB(0.40, 0.29, 0.12), blending: T.AdditiveBlending, opacity: 0.8 });
    var cyanMat = M(T.MeshBasicMaterial, { color: new T.Color().setRGB(0.12, 0.33, 0.42), blending: T.AdditiveBlending, opacity: 0.8 });
    /* arches are normal blended: their legs meet the horizon, which is below the 0.14 rad additive floor */
    var archMat = M(T.MeshBasicMaterial, { color: new T.Color().setRGB(0.36, 0.26, 0.11), blending: T.NormalBlending, opacity: 0.7 });
    var archCyanMat = M(T.MeshBasicMaterial, { color: new T.Color().setRGB(0.10, 0.28, 0.36), blending: T.NormalBlending, opacity: 0.7 });
    var pointsMat = M(T.PointsMaterial, { size: 2.5, sizeAttenuation: false, vertexColors: true, blending: T.AdditiveBlending, opacity: 0.7 });
    var horizonMat = M(T.MeshBasicMaterial, { vertexColors: true, blending: T.NormalBlending });

    var RING_OUT = G(new T.RingGeometry(0.955, 1, 72));
    var RING_IN = G(new T.RingGeometry(0.60, 0.615, 72));
    var PLANE = G(new T.PlaneGeometry(1, 1));
    var ARCH = G(new T.TorusGeometry(1, 0.0028, 4, 128, Math.PI));

    /* ---------- A. ghost clock dials ---------- */
    /* el of the third dial is 0.36 (spec 0.33) so its ring's lower edge stays above the 0.14 rad additive floor */
    var DIALS = [
      { az: 0.6, el: 0.42, r: 7000, mat: dialMat, dir: 1 },
      { az: 2.7, el: 0.62, r: 5200, mat: cyanMat, dir: -1 },
      { az: 4.6, el: 0.36, r: 8500, mat: dialMat, dir: 1 }
    ];
    var pos3 = [0, 0, 0], origin = new T.Vector3(0, 0, 0), up = new T.Vector3(0, 1, 0);
    var lookM = new T.Matrix4(), dtmp = new T.Matrix4(), dtmp2 = new T.Matrix4();
    var phMin = [], phHr = [], pivMin = [], pivHr = [];
    for (d = 0; d < DIALS.length; d++) {
      var D = DIALS[d];
      D.g = new T.Group();
      dirPt(D.az, D.el, RD, pos3);
      D.g.position.set(pos3[0], pos3[1], pos3[2]);
      lookM.lookAt(origin, D.g.position, up);
      D.g.quaternion.setFromRotationMatrix(lookM);
      D.g.updateMatrix();
      dome.add(D.g);
      phMin.push(rnd() * TAU); phHr.push(rnd() * TAU);
      var pm = new T.Group(), ph = new T.Group();
      D.g.add(pm); D.g.add(ph);
      pivMin.push(pm); pivHr.push(ph);
      var mm = new T.Mesh(PLANE, D.mat); mm.scale.set(0.022 * D.r, 0.78 * D.r, 1); mm.position.set(0, 0.39 * D.r, 0); pm.add(mm);
      var hm = new T.Mesh(PLANE, D.mat); hm.scale.set(0.035 * D.r, 0.5 * D.r, 1); hm.position.set(0, 0.25 * D.r, 0); ph.add(hm);
      tag(mm); tag(hm); made.push(mm, hm);
    }

    /* instanced rings: one InstancedMesh per (ring, material) so each dial keeps its own colour */
    function ringIM(geo, mat, list) {
      var im = new T.InstancedMesh(geo, mat, list.length), s = new T.Matrix4(), m = new T.Matrix4(), q;
      for (q = 0; q < list.length; q++) {
        s.makeScale(list[q].r, list[q].r, 1);
        m.multiplyMatrices(list[q].g.matrix, s);
        im.setMatrixAt(q, m);
      }
      im.instanceMatrix.needsUpdate = true;
      tag(im); dome.add(im); made.push(im);
      return im;
    }
    var dialList = [DIALS[0], DIALS[2]], cyanList = [DIALS[1]];
    ringIM(RING_OUT, dialMat, dialList);
    ringIM(RING_IN, dialMat, dialList);
    ringIM(RING_OUT, cyanMat, cyanList);
    ringIM(RING_IN, cyanMat, cyanList);

    /* hour ticks for all three dials: 12 per dial, every third one longer and wider */
    var ticks = new T.InstancedMesh(PLANE, dialMat, 36);
    var tPos = new T.Vector3(), tQuat = new T.Quaternion(), tScale = new T.Vector3(), tLocal = new T.Matrix4(), tAxis = new T.Vector3(0, 0, 1);
    var idx = 0;
    for (d = 0; d < DIALS.length; d++) {
      var DT = DIALS[d];
      DT.g.updateMatrix();
      for (k = 0; k < 12; k++) {
        a = k / 12 * TAU;
        var long = k % 3 === 0;
        tPos.set(Math.sin(a) * 0.86 * DT.r, Math.cos(a) * 0.86 * DT.r, 0);
        tQuat.setFromAxisAngle(tAxis, -a);
        tScale.set(long ? 0.04 * DT.r : 0.022 * DT.r, long ? 0.2 * DT.r : 0.15 * DT.r, 1);
        tLocal.compose(tPos, tQuat, tScale);
        dtmp.multiplyMatrices(DT.g.matrix, tLocal);
        ticks.setMatrixAt(idx++, dtmp);
      }
    }
    ticks.instanceMatrix.needsUpdate = true;
    tag(ticks); dome.add(ticks); made.push(ticks);

    /* ---------- B. armillary arches (merged into one geometry per colour) ---------- */
    var ARCH_SPEC = [[0.3, 0.25], [1.4, -0.4], [2.5, 0.1]];   /* [yaw, tilt] */
    var ARCH_NI = ARCH.toNonIndexed(); made.push(ARCH_NI);
    function archGeo(scale) {
      var arr = [], src = ARCH_NI.attributes.position, v = new T.Vector3(), s, n, R, S, Mx;
      for (s = 0; s < ARCH_SPEC.length; s++) {
        R = new T.Matrix4().makeRotationFromEuler(new T.Euler(ARCH_SPEC[s][1], ARCH_SPEC[s][0], 0, 'YXZ'));
        S = new T.Matrix4().makeScale(scale, scale, scale);
        Mx = new T.Matrix4().multiplyMatrices(R, S);
        for (n = 0; n < src.count; n++) { v.fromBufferAttribute(src, n).applyMatrix4(Mx); arr.push(v.x, v.y, v.z); }
      }
      var g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(arr, 3));
      return G(g);
    }
    var archA = tag(new T.Mesh(archGeo(39000), archMat));
    var archB = tag(new T.Mesh(archGeo(38400), archCyanMat));
    dome.add(archA); dome.add(archB); made.push(archA, archB);

    /* ---------- C. gear constellations (one Points draw call) ---------- */
    var NPTS = 600, gpos = new Float32Array(NPTS * 3), gcol = new Float32Array(NPTS * 3), pi = 0, tmp3 = [0, 0, 0];
    function addPt(az, el) {
      var amber = rnd() < 0.65;
      dirPt(az, el, GEAR_R, tmp3);
      gpos[pi * 3] = tmp3[0]; gpos[pi * 3 + 1] = tmp3[1]; gpos[pi * 3 + 2] = tmp3[2];
      /* amber (0.9,0.7,0.35) and cyan (0.4,0.85,1.0) scaled down so every additive channel stays <= 0.45 */
      if (amber) { gcol[pi * 3] = 0.45; gcol[pi * 3 + 1] = 0.35; gcol[pi * 3 + 2] = 0.175; }
      else { gcol[pi * 3] = 0.18; gcol[pi * 3 + 1] = 0.3825; gcol[pi * 3 + 2] = 0.45; }
      pi++;
    }
    for (var g8 = 0; g8 < 8; g8++) {
      var gaz = rnd() * TAU, gel = 0.3 + rnd() * 0.9, grho = 0.06 + rnd() * 0.06, cosE = Math.cos(gel), s2, f;
      for (k = 0; k < 24; k++) { a = k / 24 * TAU; addPt(gaz + Math.cos(a) * grho / cosE, gel + Math.sin(a) * grho); }
      for (k = 0; k < 8; k++) { a = k / 8 * TAU; addPt(gaz + Math.cos(a) * grho * 0.5 / cosE, gel + Math.sin(a) * grho * 0.5); }
      for (s2 = 0; s2 < 6; s2++) {
        a = s2 / 6 * TAU;
        for (f = 0; f < 2; f++) {
          var fr = f === 0 ? 0.62 : 0.9;
          addPt(gaz + Math.cos(a) * grho * fr / cosE, gel + Math.sin(a) * grho * fr);
        }
      }
    }
    while (pi < NPTS) addPt(rnd() * TAU, 0.16 + rnd() * (1.45 - 0.16));
    var gGeo = new T.BufferGeometry();
    gGeo.setAttribute('position', new T.BufferAttribute(gpos, 3));
    gGeo.setAttribute('color', new T.BufferAttribute(gcol, 3));
    G(gGeo);
    var stars = tag(new T.Points(gGeo, pointsMat));
    dome.add(stars); made.push(stars);

    /* ---------- D. gear-tooth horizon silhouette (two normal-blended bands) ---------- */
    function band(r, rgb, topAlpha, topFn) {
      var p = [], c = [], j2, az0, az1, te, A = [0, 0, 0], Tp0 = [0, 0, 0], B = [0, 0, 0], Tp1 = [0, 0, 0];
      function vtx(vec, alpha) { p.push(vec[0], vec[1], vec[2]); c.push(rgb[0], rgb[1], rgb[2], alpha); }
      for (j2 = 0; j2 < 360; j2++) {
        az0 = j2 / 360 * TAU; az1 = (j2 + 1) / 360 * TAU;
        te = Math.min(0.075, topFn(az0, j2));
        dirPt(az0, HORIZON_BOTTOM, r, A); dirPt(az0, te, r, Tp0);
        dirPt(az1, HORIZON_BOTTOM, r, B); dirPt(az1, te, r, Tp1);
        vtx(A, 0); vtx(Tp0, topAlpha); vtx(B, 0);
        vtx(B, 0); vtx(Tp0, topAlpha); vtx(Tp1, topAlpha);
      }
      var bg = new T.BufferGeometry();
      bg.setAttribute('position', new T.Float32BufferAttribute(p, 3));
      bg.setAttribute('color', new T.Float32BufferAttribute(c, 4));
      return G(bg);
    }
    var farGeo = band(39800, [0.44, 0.33, 0.20], 0.5, function (az, j2) {
      return 0.020 + 0.014 * Math.sin(3 * az + 1) + 0.010 * Math.sin(7 * az) + (j2 % 6 < 3 ? 0.012 : 0) + (j2 % 23 === 0 ? 0.030 : 0);
    });
    var nearGeo = band(39600, [0.30, 0.22, 0.14], 0.55, function (az, j2) {
      return 0.006 + 0.010 * Math.sin(5 * az + 2) + (j2 % 8 < 4 ? 0.008 : 0) + (j2 % 31 === 0 ? 0.022 : 0);
    });
    var farMesh = tag(new T.Mesh(farGeo, horizonMat));
    var nearMesh = tag(new T.Mesh(nearGeo, horizonMat));
    dome.add(farMesh); dome.add(nearMesh); made.push(farMesh, nearMesh);

    /* ---------- animation: follow the camera, turn the hands (no allocation) ---------- */
    ctx.addAnimated(function (t) {
      if (dead) return;
      dome.position.copy(ctx.camera.position);
      for (var h = 0; h < 3; h++) {
        pivMin[h].rotation.z = phMin[h] - t * 0.02 * DIALS[h].dir;
        pivHr[h].rotation.z = phHr[h] - t * 0.0017 * DIALS[h].dir;
      }
    });

    return function () {
      dead = true;
      try { if (dome.parent) dome.parent.remove(dome); } catch (e) {}
      for (var q = 0; q < made.length; q++) {
        try { if (made[q] && typeof made[q].dispose === 'function') made[q].dispose(); } catch (e) {}
      }
    };
  }
})();
