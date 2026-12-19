/* NEON METROPOLIS - detail layer 3: atmosphere + motion.
   Wraps the base theme (theme_metro.js) and adds, with no new model packs:
   - a moon disc with halo (follows the camera, fixed direction, fog off)
   - 14 distant skyline panels (silhouettes) with lit windows that flicker in one Points object
   - 3 slow sweeping searchlights (additive open cones)
   - 2 blimps and 3 bird flocks orbiting far off-track (birds are one InstancedMesh)
   - one Points object of rain and rising embers
   Placement rule: every object sits >= MIN_SIDE units (XZ) from every ctx.path point, so nothing enters the
   flight space above the run. Heights follow the nearest path point (the course descends).
   Animation: one addAnimated callback; Points shaders read a shared time uniform; matrices and vectors are
   preallocated, so there is no per-frame allocation. */
(function () {
  'use strict';
  var list = window.ThemePack || [];
  var base = null;
  for (var i = 0; i < list.length; i++) if (list[i].id === 'metro') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx);
    var d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('metro l3', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var MIN_SIDE = 2600; /* clearance from every track point (XZ), a bit above the 2500 rule */

  function build(ctx) {
    var T = ctx.THREE || window.THREE, P = ctx.path, PL = P ? P.length : 0;
    if (!T || PL < 8 || !ctx.scene) return null;

    var disp = [], objs = [], alive = true, seed = 4242, k;
    function keep(o) { disp.push(o); return o; }
    function add(o) { ctx.add(o); objs.push(o); return o; }
    function R() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
    function rr(a, b) { return a + (b - a) * R(); }

    /* track points as flat arrays for fast nearest lookups (init only) */
    var PX = new Float64Array(PL), PY = new Float64Array(PL), PZ = new Float64Array(PL);
    for (k = 0; k < PL; k++) { PX[k] = P[k].p[0]; PY[k] = P[k].p[1]; PZ[k] = P[k].p[2]; }

    /* nearest track point in XZ: returns the distance and leaves the index in nIdx */
    var nIdx = 0;
    function nearest(x, z) {
      var best = 1e30, bi = 0, j;
      for (j = 0; j < PL; j++) {
        var dx = PX[j] - x, dz = PZ[j] - z, d = dx * dx + dz * dz;
        if (d < best) { best = d; bi = j; }
      }
      nIdx = bi;
      return Math.sqrt(best);
    }
    /* random spot at radius [minD, maxD] around a random track point; rejects anything closer than minD to the run */
    function sample(minD, maxD) {
      for (var t = 0; t < 60; t++) {
        var pi = (R() * PL) | 0, a = R() * Math.PI * 2, r = rr(minD, maxD);
        var x = PX[pi] + Math.cos(a) * r, z = PZ[pi] + Math.sin(a) * r;
        if (nearest(x, z) >= minD) return { x: x, z: z, y: PY[nIdx], i: nIdx };
      }
      return null;
    }

    var uT = { value: 0 };

    /* ---------- moon + halo, fixed direction in the sky (fog off) */
    var D = new T.Vector3(0.55, 0.5, 0.25).normalize();
    var discGeo = keep(new T.CircleGeometry(1, 48));
    var moonMat = keep(new T.MeshBasicMaterial({ color: 0xfff1d6, fog: false, depthWrite: false, side: T.DoubleSide, transparent: true }));
    var haloMat = keep(new T.MeshBasicMaterial({ color: 0xff9ae6, fog: false, depthWrite: false, side: T.DoubleSide, transparent: true, opacity: 0.22, blending: T.AdditiveBlending }));
    var moon = add(new T.Mesh(discGeo, moonMat)), halo = add(new T.Mesh(discGeo, haloMat));
    moon.scale.setScalar(900); halo.scale.setScalar(2600);
    moon.frustumCulled = halo.frustumCulled = false; moon.renderOrder = halo.renderOrder = -5;

    /* ---------- skyline silhouettes with flickering windows */
    var PANELS = 14, panels = [], wins = [], panelGeo = keep(new T.PlaneGeometry(1, 1));
    panelGeo.translate(0, 0.5, 0); /* base sits on the panel's y */
    var WARM = [1.0, 0.78, 0.42], CYAN = [0.45, 0.95, 1.0], MAG = [1.0, 0.32, 0.86];
    for (k = 0; k < PANELS * 4 && panels.length < PANELS; k++) {
      var sp = sample(7000, 13000);
      if (!sp) continue;
      var pIdx = panels.length;
      var yaw = Math.atan2(PX[sp.i] - sp.x, PZ[sp.i] - sp.z);
      var pw = rr(4500, 8000), ph = rr(2200, 4600), baseY = sp.y - rr(2400, 3200);
      /* building layout in panel space: u 0..1 left to right, t = height fraction */
      var CW = 1024, CH = 256, cv = document.createElement('canvas');
      cv.width = CW; cv.height = CH;
      var g = cv.getContext('2d'), bl = [], bx = 0;
      while (bx < 1) {
        var bw = rr(0.03, 0.11), tall = R() < 0.25 ? rr(0.7, 1.0) : rr(0.25, 0.7);
        bl.push({ a: bx, b: Math.min(1, bx + bw), t: tall });
        bx += bw * rr(0.8, 1.1);
      }
      g.fillStyle = '#0b0a1d';
      for (var bi = 0; bi < bl.length; bi++) {
        var bb = bl[bi], px0 = bb.a * CW, px1 = bb.b * CW, top = CH * (1 - bb.t);
        g.fillRect(px0, top, px1 - px0, CH - top);
        if (bb.t > 0.85) g.fillRect((px0 + px1) * 0.5 - 1, top - 22, 2, 22);
        for (var wx = px0 + 6; wx < px1 - 8; wx += 12) {
          for (var wy = top + 8; wy < CH - 14; wy += 14) {
            if (R() > 0.27) continue;
            var c = R() < 0.55 ? WARM : (R() < 0.6 ? CYAN : MAG);
            wins.push((wx + 3) / CW, (wy + 4) / CH, c[0], c[1], c[2], pIdx);
          }
        }
      }
      var tex = keep(new T.CanvasTexture(cv)); tex.anisotropy = 4;
      var pmat = keep(new T.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.5, side: T.DoubleSide }));
      var mesh = new T.Mesh(panelGeo, pmat);
      mesh.position.set(sp.x, baseY, sp.z); mesh.rotation.y = yaw; mesh.scale.set(pw, ph, 1);
      mesh.frustumCulled = false;
      add(mesh);
      panels.push({ cx: sp.x, cy: baseY, cz: sp.z, yaw: yaw, pw: pw, ph: ph });
    }
    /* window lights: one Points over all panels, converted to world space once at build time */
    var wn = wins.length / 6;
    if (wn > 0) {
      var winPos = new Float32Array(wn * 3), winCol = new Float32Array(wn * 3);
      for (k = 0; k < wn; k++) {
        var u = wins[k * 6], v = wins[k * 6 + 1], pn = panels[wins[k * 6 + 5]];
        var lx = (u - 0.5) * pn.pw, ly = (1 - v) * pn.ph;
        var cdy = Math.cos(pn.yaw), sdy = Math.sin(pn.yaw), o = k * 3;
        /* local x runs along (cos yaw, 0, -sin yaw); push 6 units toward the panel face to avoid z-fighting */
        winPos[o] = pn.cx + lx * cdy + sdy * 6;
        winPos[o + 1] = pn.cy + ly;
        winPos[o + 2] = pn.cz - lx * sdy + cdy * 6;
        winCol[o] = wins[k * 6 + 2]; winCol[o + 1] = wins[k * 6 + 3]; winCol[o + 2] = wins[k * 6 + 4];
      }
      var winGeo = keep(new T.BufferGeometry());
      winGeo.setAttribute('position', new T.BufferAttribute(winPos, 3));
      winGeo.setAttribute('color', new T.BufferAttribute(winCol, 3));
      var winMat = keep(new T.PointsMaterial({ size: 70, sizeAttenuation: true, vertexColors: true, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: true }));
      winMat.onBeforeCompile = function (s) {
        s.uniforms.uT = uT;
        s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <color_vertex>',
          '#include <color_vertex>\n float hs = fract(sin(dot(position, vec3(12.9898, 78.233, 37.719))) * 43758.5453);\n' +
          ' float blink = step(0.2, fract(hs * 31.7 + uT * (0.04 + hs * 0.09)));\n' +
          ' float glw = 0.8 + 0.2 * sin(uT * 0.9 + hs * 60.0);\n vColor *= blink * glw * 1.7;\n');
      };
      winMat.customProgramCacheKey = function () { return 'l3_windows'; };
      var winPts = new T.Points(winGeo, winMat); winPts.frustumCulled = false;
      add(winPts);
    }

    /* ---------- searchlights: pivot groups sweep slowly, beams are additive open cones */
    var lights = [], beamGeo = keep(new T.CylinderGeometry(700, 30, 9000, 16, 1, true));
    for (k = 0; k < 3; k++) {
      var sl = sample(7000, 11000);
      if (!sl) continue;
      var pivot = new T.Group(); pivot.position.set(sl.x, sl.y - 1800, sl.z);
      var beamMat = keep(new T.MeshBasicMaterial({ color: k === 1 ? 0xff4fd8 : 0x39f3ff, transparent: true, opacity: 0.1, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, fog: false }));
      var beam = new T.Mesh(beamGeo, beamMat); beam.position.y = 4500; beam.frustumCulled = false;
      pivot.add(beam); add(pivot);
      lights.push({ g: pivot, ph: R() * 6.28, sp: rr(0.08, 0.16), yaw: R() * 6.28 });
    }

    /* ---------- flyers far off-track: two blimps (orbits) and bird flocks */
    var blimps = [];
    for (k = 0; k < 2; k++) {
      var bc = sample(9000, 12000);
      if (!bc) continue;
      var grp = new T.Group();
      var bodyMat = keep(new T.MeshLambertMaterial({ color: 0x2a2440, emissive: 0x39f3ff, emissiveIntensity: 0.35 }));
      var body = new T.Mesh(keep(new T.SphereGeometry(1, 16, 10)), bodyMat); body.scale.set(260, 90, 90);
      var stripeMat = keep(new T.MeshBasicMaterial({ color: 0xff4fd8 }));
      var stripe = new T.Mesh(keep(new T.BoxGeometry(420, 8, 12)), stripeMat); stripe.position.set(0, -60, 0);
      grp.add(body); grp.add(stripe);
      grp.position.set(bc.x, bc.y + 1800, bc.z);
      add(grp);
      blimps.push({ g: grp, cx: bc.x, cy: bc.y + 1800, cz: bc.z, R: rr(900, 1400), sp: rr(0.05, 0.09) * (k ? 1 : -1), ph: R() * 6.28 });
    }

    var BIRDS_PER = 8, birdGeo = keep(new T.BufferGeometry());
    birdGeo.setAttribute('position', new T.BufferAttribute(new Float32Array([
      0, 0, -0.5, -1, 0, 0.6, 0, 0, 0.5,
      0, 0, -0.5, 0, 0, 0.5, 1, 0, 0.6
    ]), 3));
    var birdMat = keep(new T.MeshBasicMaterial({ color: 0x0d0b1e, side: T.DoubleSide, fog: false }));
    var flocks = [], birdOff = [];
    for (k = 0; k < 3; k++) {
      var fc = sample(6500, 10000);
      if (!fc) continue;
      flocks.push({ x: fc.x, y: fc.y + rr(1500, 2600), z: fc.z, R: rr(700, 1200), sp: rr(0.25, 0.4), ph: R() * 6.28, from: birdOff.length });
      for (var bj = 0; bj < BIRDS_PER; bj++) birdOff.push({ a: R() * 6.28, f: rr(0.8, 1.2), dy: rr(-60, 60) });
    }
    var birdIM = null, bm = new T.Matrix4(), bp = new T.Matrix4(), bs = new T.Matrix4().makeScale(40, 40, 40), btmp = new T.Matrix4();
    if (birdOff.length) {
      birdIM = new T.InstancedMesh(birdGeo, birdMat, birdOff.length);
      birdIM.frustumCulled = false;
      birdIM.instanceMatrix.setUsage(T.DynamicDrawUsage);
      add(birdIM); keep(birdIM);
    }

    /* ---------- rain + rising embers: one Points, scattered in clear space beside the run */
    var PART = 2000, pPos = new Float32Array(PART * 3), pCol = new Float32Array(PART * 3), made = 0;
    for (k = 0; k < PART; k++) {
      var sp2 = sample(MIN_SIDE, 8000);
      if (!sp2) continue;
      var o2 = made * 3;
      pPos[o2] = sp2.x; pPos[o2 + 1] = sp2.y + rr(-500, 1400); pPos[o2 + 2] = sp2.z;
      var hue = R();
      if (hue < 0.6) { pCol[o2] = 0.55; pCol[o2 + 1] = 0.85; pCol[o2 + 2] = 1.0; }      /* rain: cool cyan */
      else if (hue < 0.85) { pCol[o2] = 1.0; pCol[o2 + 1] = 0.5; pCol[o2 + 2] = 0.2; }  /* embers: orange */
      else { pCol[o2] = 1.0; pCol[o2 + 1] = 0.35; pCol[o2 + 2] = 0.9; }                 /* dust: magenta */
      made++;
    }
    if (made > 0) {
      var partGeo = keep(new T.BufferGeometry());
      partGeo.setAttribute('position', new T.BufferAttribute(pPos.subarray(0, made * 3), 3));
      partGeo.setAttribute('color', new T.BufferAttribute(pCol.subarray(0, made * 3), 3));
      var partMat = keep(new T.PointsMaterial({ size: 12, sizeAttenuation: true, vertexColors: true, transparent: true, opacity: 0.85, depthWrite: false, blending: T.AdditiveBlending, fog: true }));
      partMat.onBeforeCompile = function (s) {
        s.uniforms.uT = uT;
        s.vertexShader = 'uniform float uT;\n' + s.vertexShader.replace('#include <begin_vertex>',
          '#include <begin_vertex>\n float hp = fract(sin(dot(position.xz, vec2(12.9898, 78.233))) * 43758.5453);\n' +
          ' float isRain = step(color.r, 0.7);\n' +
          ' float travel = mod(uT * mix(120.0, 900.0, isRain) + hp * 1500.0, 1500.0);\n' +
          ' transformed.y += mix(-750.0 + travel, 750.0 - travel, isRain);\n' +
          ' transformed.x += sin(uT * 0.6 + position.z * 0.01 + hp * 6.0) * 30.0 * (1.0 - isRain);\n');
      };
      partMat.customProgramCacheKey = function () { return 'l3_particles'; };
      var parts = new T.Points(partGeo, partMat); parts.frustumCulled = false;
      add(parts);
    }

    /* ---------- per-frame motion: one callback, reuses matrices */
    var camPos = ctx.camera ? ctx.camera.position : null;
    ctx.addAnimated(function (t) {
      if (!alive) return;
      uT.value = t;
      if (camPos) {
        moon.position.set(camPos.x + D.x * 24000, camPos.y + D.y * 24000, camPos.z + D.z * 24000);
        halo.position.copy(moon.position);
        moon.lookAt(camPos); halo.lookAt(camPos);
      }
      var li, bi2;
      for (li = 0; li < lights.length; li++) {
        var L = lights[li];
        L.g.rotation.set(Math.sin(t * L.sp + L.ph) * 0.22, L.yaw, Math.cos(t * L.sp * 0.7 + L.ph) * 0.22);
      }
      for (li = 0; li < blimps.length; li++) {
        var B = blimps[li], a = t * B.sp + B.ph;
        B.g.position.set(B.cx + Math.cos(a) * B.R, B.cy + Math.sin(a * 2.0) * 40, B.cz + Math.sin(a) * B.R);
        /* body is long along local x; face the orbit tangent (reversed when the orbit runs backwards) */
        B.g.rotation.y = -a - Math.PI / 2 + (B.sp < 0 ? Math.PI : 0);
      }
      if (birdIM) {
        for (var fi = 0; fi < flocks.length; fi++) {
          var F = flocks[fi];
          for (var j = 0; j < BIRDS_PER; j++) {
            bi2 = F.from + j;
            var o3 = birdOff[bi2], ang = t * F.sp * o3.f + o3.a + F.ph;
            /* heading = orbit tangent; local nose points along -z */
            bm.makeRotationY(Math.PI - ang);
            bp.makeTranslation(F.x + Math.cos(ang) * F.R, F.y + o3.dy + Math.sin(t * 2.2 + o3.a) * 30, F.z + Math.sin(ang) * F.R);
            btmp.multiplyMatrices(bp, bm);
            btmp.multiply(bs);
            birdIM.setMatrixAt(bi2, btmp);
          }
        }
        birdIM.instanceMatrix.needsUpdate = true;
      }
    });

    return function () {
      alive = false;
      for (var q = 0; q < objs.length; q++) { var o4 = objs[q]; if (o4.parent) o4.parent.remove(o4); }
      objs.length = 0;
      for (var n = 0; n < disp.length; n++) { try { disp[n].dispose(); } catch (e) {} }
      disp.length = 0;
    };
  }
})();
