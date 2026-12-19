/* SKYHOLD KINGDOM - detail layer 3: atmosphere and motion, wrapped around the base theme.
   Adds: a moon disc with halo (follows the camera), far skyline silhouettes with flickering windows,
   a bird flock (one InstancedMesh), two slow blimps, two dust devils, two searchlights and one
   ember Points cloud. Nothing sits within 2500 units (XZ) of any track point, so the flight corridor stays clear.
   Only primitives and Lambert/Basic materials, no shadows, no pack file. Every animated object is driven
   through ctx.addAnimated with pre-allocated scratch objects. */
(function () {
  'use strict';
  var list = window.ThemePack || []; var base = null;
  for (var i = 0; i < list.length; i++) if (list[i].id === 'skyhold') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx); var d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('skyhold l3', e); }
    return function () { try { if (typeof d1 === 'function') d1(); } catch (e) {} try { if (typeof d2 === 'function') d2(); } catch (e) {} };
  };

  var PI = Math.PI;
  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function cv(w, h) {
    try { var c = document.createElement('canvas'); c.width = w; c.height = h; var g = c.getContext('2d'); return g ? { c: c, g: g } : null; } catch (e) { return null; }
  }
  /* soft radial sprite from [offset, css colour] stops */
  function radialCanvas(stops) {
    var o = cv(64, 64); if (!o) return null;
    var rg = o.g.createRadialGradient(32, 32, 0, 32, 32, 32), k;
    for (k = 0; k < stops.length; k++) rg.addColorStop(stops[k][0], stops[k][1]);
    o.g.fillStyle = rg; o.g.fillRect(0, 0, 64, 64);
    return o.c;
  }
  /* appends one axis-aligned box (8 corners, 12 triangles) to flat position / index arrays */
  function boxPush(P, I, x0, y0, z0, x1, y1, z1) {
    var b = P.length / 3;
    P.push(x0, y0, z0, x1, y0, z0, x1, y1, z0, x0, y1, z0, x0, y0, z1, x1, y0, z1, x1, y1, z1, x0, y1, z1);
    var f = [0, 2, 1, 0, 3, 2, 4, 5, 6, 4, 6, 7, 0, 1, 5, 0, 5, 4, 2, 3, 7, 2, 7, 6, 1, 2, 6, 1, 6, 5, 0, 4, 7, 0, 7, 3], j;
    for (j = 0; j < f.length; j++) I.push(b + f[j]);
  }

  function build(ctx) {
    var T = ctx.THREE || window.THREE, AR = ctx.path || [], M = AR.length;
    if (!T || M < 8) return null;
    var rnd = prng(7319), disposables = [], i, k, q, o;
    function keep(x) { disposables.push(x); return x; }
    function add(x) { ctx.add(x); return x; }
    var cp0 = { x: 0, y: 0, z: 0 };

    /* track samples in flat arrays for the clearance test */
    var PX = new Float64Array(M), PZ = new Float64Array(M);
    for (i = 0; i < M; i++) { PX[i] = AR[i].p[0]; PZ[i] = AR[i].p[2]; }
    function clear(x, z, rr) {
      var r2 = rr * rr;
      for (var n = 0; n < M; n++) { var dx = PX[n] - x, dz = PZ[n] - z; if (dx * dx + dz * dz < r2) return false; }
      return true;
    }
    /* a spot lat units to one side of a random track point; rr = clearance needed from every track point */
    function spot(lat0, lat1, rr, dy0, dy1) {
      for (var t = 0; t < 40; t++) {
        var pt = AR[(rnd() * M) | 0], side = rnd() < 0.5 ? -1 : 1, lat = side * (lat0 + rnd() * (lat1 - lat0));
        var x = pt.p[0] + pt.r[0] * lat, z = pt.p[2] + pt.r[2] * lat;
        if (clear(x, z, rr)) return { x: x, y: pt.p[1] + dy0 + rnd() * (dy1 - dy0), z: z, pt: pt };
      }
      return null;
    }
    /* ground spot: the base theme's valley ribbon sits at p.y - 1600 - 600*|lat|/16000 (+ up to 360 of wobble),
       so the base is sunk 400 below that, which keeps it buried whatever the wobble */
    function groundSpot(lat0, lat1, rr) {
      for (var t = 0; t < 40; t++) {
        var pt = AR[(rnd() * M) | 0], side = rnd() < 0.5 ? -1 : 1, lat = side * (lat0 + rnd() * (lat1 - lat0));
        var x = pt.p[0] + pt.r[0] * lat, z = pt.p[2] + pt.r[2] * lat;
        if (clear(x, z, rr)) return { x: x, y: pt.p[1] - 1600 - 600 * Math.min(1, Math.abs(lat) / 16000) - 400, z: z, pt: pt };
      }
      return null;
    }

    /* ---------- moon disc and halo, kept at a fixed sky direction relative to the camera */
    var mDir = [-0.42, 0.62, -0.66], mL = Math.sqrt(mDir[0] * mDir[0] + mDir[1] * mDir[1] + mDir[2] * mDir[2]);
    mDir = [mDir[0] / mL, mDir[1] / mL, mDir[2] / mL];
    var MD = 14000;
    var moonCore = add(new T.Mesh(keep(new T.CircleGeometry(700, 40)), keep(new T.MeshBasicMaterial({ color: 0xfff6dc, fog: false, transparent: true, opacity: 0.95, depthWrite: false }))));
    var haloC = radialCanvas([[0, 'rgba(255,250,225,0.9)'], [0.35, 'rgba(255,236,180,0.35)'], [1, 'rgba(255,220,150,0)']]);
    var moonHalo = null;
    if (haloC) {
      var haloTex = keep(new T.CanvasTexture(haloC));
      moonHalo = add(new T.Mesh(keep(new T.PlaneGeometry(5000, 5000)), keep(new T.MeshBasicMaterial({ map: haloTex, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false, opacity: 0.8 }))));
      moonHalo.frustumCulled = false;
    }
    moonCore.frustumCulled = false;

    /* ---------- far skyline silhouettes with flickering windows (one building mesh + one window InstancedMesh each) */
    var skyMat = keep(new T.MeshBasicMaterial({ color: 0x9bb6d6, side: T.DoubleSide, fog: true }));
    var winGeo = keep(new T.PlaneGeometry(34, 46));
    var winMat = keep(new T.MeshBasicMaterial({ color: 0xffffff, side: T.DoubleSide, fog: true }));
    var skylines = [], dummy = new T.Object3D(), tc = new T.Color();
    for (k = 0; k < 5; k++) {
      var sp = groundSpot(9000, 12500, 2600);
      if (!sp) continue;
      var P = [], I = [], W = [], x = -1700, nb = 9 + ((rnd() * 5) | 0), bi;
      for (bi = 0; bi < nb; bi++) {
        var bw = 200 + rnd() * 260, bh = 380 + rnd() * 1200 + (rnd() < 0.25 ? 500 : 0);
        boxPush(P, I, x, 0, -150, x + bw, bh, 150);
        var cols = Math.max(1, Math.floor(bw / 80)), rows = Math.max(1, Math.floor(bh / 120)), c, r;
        for (c = 0; c < cols; c++) for (r = 0; r < rows; r++) {
          if (rnd() < 0.4) {
            var wx = x + (c + 0.5) * (bw / cols), wy = (r + 0.5) * (bh / rows);
            W.push(wx, wy, 1, wx, wy, -1);
          }
        }
        x += bw + 20 + rnd() * 60;
      }
      var bg = new T.BufferGeometry();
      bg.setAttribute("position", new T.Float32BufferAttribute(P, 3));
      bg.setIndex(I);
      bg.computeBoundingSphere();
      keep(bg);
      var group = new T.Group();
      group.position.set(sp.x, sp.y, sp.z);
      group.rotation.y = PI / 2 - sp.pt.th;
      group.add(new T.Mesh(bg, skyMat));
      var nW = W.length / 6, wim = new T.InstancedMesh(winGeo, winMat, nW);
      wim.frustumCulled = false;
      for (q = 0; q < nW; q++) {
        var s = W[q * 6 + 2] > 0;
        dummy.position.set(W[q * 6], W[q * 6 + 1], s ? 160 : -160);
        dummy.rotation.set(0, s ? 0 : PI, 0); dummy.scale.set(1, 1, 1); dummy.updateMatrix();
        wim.setMatrixAt(q, dummy.matrix);
        tc.setRGB(1, 0.85, 0.5); wim.setColorAt(q, tc);
      }
      wim.instanceMatrix.needsUpdate = true;
      group.add(wim);
      add(group);
      skylines.push({ wim: wim, n: nW, ph: rnd() * 10 });
    }

    /* ---------- bird flock: one InstancedMesh, three loose flocks orbiting far to the side */
    var birdGeo = keep(new T.BufferGeometry());
    birdGeo.setAttribute("position", new T.Float32BufferAttribute([0, 0, -6, -11, 0, 2, 0, 0, 3, 0, 0, -6, 0, 0, 3, 11, 0, 2], 3));
    var birdMat = keep(new T.MeshBasicMaterial({ color: 0x2a2226, side: T.DoubleSide, fog: true }));
    var NB = 36, birds = new T.InstancedMesh(birdGeo, birdMat, NB);
    birds.frustumCulled = false;
    var bData = [];
    for (k = 0; k < 3; k++) {
      var fc = spot(3800, 6500, 3100, 1000, 2200);
      if (!fc) continue;
      for (q = 0; q < 12; q++) bData.push({ cx: fc.x, cy: fc.y, cz: fc.z, R: 180 + rnd() * 200, w: (0.12 + rnd() * 0.08) * (rnd() < 0.5 ? -1 : 1), a0: rnd() * PI * 2, ph: rnd() * 10 });
    }
    var nBird = Math.min(NB, bData.length);
    birds.count = nBird;
    /* park every bird at zero scale until the first frame places it (dummy still holds the last window's matrix here) */
    dummy.position.set(0, 0, 0); dummy.rotation.set(0, 0, 0); dummy.scale.setScalar(0); dummy.updateMatrix();
    for (k = 0; k < nBird; k++) { birds.setMatrixAt(k, dummy.matrix); }
    birds.instanceMatrix.needsUpdate = true;
    if (nBird) add(birds);

    /* ---------- blimps: cream envelope with a gondola, drifting slowly sideways, long axis along the course */
    var blimps = [], envMat = keep(new T.MeshLambertMaterial({ color: 0xf4e6c8, fog: true })), gonMat = keep(new T.MeshLambertMaterial({ color: 0x6b4b2e, fog: true }));
    var envGeo = keep(new T.SphereGeometry(1, 20, 12)), gonGeo = keep(new T.BoxGeometry(300, 90, 130));
    for (k = 0; k < 2; k++) {
      var bp = spot(5000, 8000, 4600, 1100, 2000);
      if (!bp) continue;
      var bg2 = new T.Group();
      var env = new T.Mesh(envGeo, envMat); env.scale.set(1100, 280, 280);
      var gon = new T.Mesh(gonGeo, gonMat); gon.position.set(0, -320, 0);
      bg2.add(env); bg2.add(gon);
      bg2.position.set(bp.x, bp.y, bp.z);
      bg2.rotation.y = PI / 2 - bp.pt.th;
      env.frustumCulled = gon.frustumCulled = false;
      add(bg2);
      blimps.push({ g: bg2, bx: bp.x, by: bp.y, bz: bp.z, rx: bp.pt.r[0], rz: bp.pt.r[2], ph: rnd() * 10 });
    }

    /* ---------- dust devils: tall tapering funnels that spin on the valley floor */
    var devils = [], devGeo = keep(new T.CylinderGeometry(30, 280, 1500, 14, 1, true)), devMat = keep(new T.MeshBasicMaterial({ color: 0xd9b77a, transparent: true, opacity: 0.28, depthWrite: false, side: T.DoubleSide, fog: true }));
    devGeo.translate(0, 750, 0);
    for (k = 0; k < 2; k++) {
      var dp = groundSpot(4200, 8500, 3000);
      if (!dp) continue;
      var dm = new T.Mesh(devGeo, devMat); dm.position.set(dp.x, dp.y, dp.z); dm.frustumCulled = false;
      add(dm); devils.push({ m: dm, ph: rnd() * 10 });
    }

    /* ---------- searchlights: slow sweeping beams from the valley floor, far to the side */
    var lights = [], beamGeo = keep(new T.CylinderGeometry(900, 40, 7000, 16, 1, true)), beamMat = keep(new T.MeshBasicMaterial({ color: 0xfff1c8, transparent: true, opacity: 0.1, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, fog: false }));
    beamGeo.translate(0, 3500, 0);
    for (k = 0; k < 2; k++) {
      var lp = groundSpot(6500, 7500, 2600);
      if (!lp) continue;
      var lm = new T.Mesh(beamGeo, beamMat); lm.position.set(lp.x, lp.y, lp.z); lm.frustumCulled = false;
      add(lm); lights.push({ m: lm, ph: rnd() * 10 });
    }

    /* ---------- embers: one Points object drifting up around the camera */
    var EN = 260, ER = 1400, ED = ER * 2, epos = new Float32Array(EN * 3), ecol = new Float32Array(EN * 3), ec = new T.Color();
    var eCols = [0xff9a3c, 0xffc46b, 0xff7a2a, 0xffe08a];
    var emberC = radialCanvas([[0, 'rgba(255,230,160,1)'], [0.3, 'rgba(255,130,50,0.7)'], [1, 'rgba(255,80,20,0)']]);
    if (emberC) {
      var eg = keep(new T.BufferGeometry()), erand = prng(2024);
      for (k = 0; k < EN; k++) {
        epos[k * 3] = (erand() - 0.5) * ED; epos[k * 3 + 1] = (erand() - 0.5) * ED; epos[k * 3 + 2] = (erand() - 0.5) * ED;
        ec.set(eCols[k % eCols.length]); ecol[k * 3] = ec.r; ecol[k * 3 + 1] = ec.g; ecol[k * 3 + 2] = ec.b;
      }
      eg.setAttribute('position', new T.BufferAttribute(epos, 3)); eg.setAttribute('color', new T.BufferAttribute(ecol, 3));
      var emat = keep(new T.PointsMaterial({ size: 16, map: keep(new T.CanvasTexture(emberC)), vertexColors: true, transparent: true, opacity: 0.9, depthWrite: false, blending: T.AdditiveBlending, sizeAttenuation: true, fog: false }));
      var ep = new T.Points(eg, emat); ep.frustumCulled = false; add(ep);
    }

    /* ---------- one per-frame driver: no allocations, all scratch values reused */
    ctx.addAnimated(function (t, dt) {
      dt = dt || 0.016;
      var cp = ctx.camera ? ctx.camera.position : cp0;

      /* moon */
      moonCore.position.set(cp.x + mDir[0] * MD, cp.y + mDir[1] * MD, cp.z + mDir[2] * MD);
      moonCore.lookAt(cp.x, cp.y, cp.z);
      if (moonHalo) { moonHalo.position.copy(moonCore.position); moonHalo.lookAt(cp.x, cp.y, cp.z); }

      /* window flicker: each window swings between dim and lit at its own slow rate */
      for (var s = 0; s < skylines.length; s++) {
        var sk = skylines[s], wim2 = sk.wim;
        for (var w = 0; w < sk.n; w++) {
          var v = 0.55 + 0.45 * Math.sin(t * (0.6 + (w % 7) * 0.13) + w * 2.1 + sk.ph);
          tc.setRGB(v, v * 0.85, v * 0.5); wim2.setColorAt(w, tc);
        }
        wim2.instanceColor.needsUpdate = true;
      }

      /* birds loop around their flock centre, wings flapping */
      for (var b = 0; b < nBird; b++) {
        var bd = bData[b], a = bd.a0 + bd.w * t;
        dummy.position.set(bd.cx + bd.R * Math.cos(a), bd.cy + Math.sin(t * 1.3 + bd.ph) * 40, bd.cz + bd.R * Math.sin(a));
        dummy.rotation.set(0, -a + (bd.w < 0 ? PI : 0), Math.sin(t * 7 + bd.ph) * 0.5);
        dummy.scale.setScalar(7); dummy.updateMatrix();
        birds.setMatrixAt(b, dummy.matrix);
      }
      birds.instanceMatrix.needsUpdate = true;

      /* blimps drift sideways */
      for (var z = 0; z < blimps.length; z++) {
        var bl = blimps[z], off = Math.sin(t * 0.03 + bl.ph) * 1200;
        bl.g.position.set(bl.bx + bl.rx * off, bl.by, bl.bz + bl.rz * off);
      }

      /* dust devils spin and sway a little */
      for (var d = 0; d < devils.length; d++) {
        devils[d].m.rotation.y += dt * 0.9;
        devils[d].m.rotation.z = Math.sin(t * 0.5 + devils[d].ph) * 0.08;
      }

      /* searchlights sweep */
      for (var l = 0; l < lights.length; l++) {
        lights[l].m.rotation.z = Math.sin(t * 0.21 + lights[l].ph) * 0.22;
        lights[l].m.rotation.x = Math.cos(t * 0.17 + lights[l].ph * 2) * 0.12;
      }

      /* embers rise and wrap around the camera */
      if (emberC) {
        for (var e = 0; e < EN; e++) {
          var o3 = e * 3;
          epos[o3] += Math.sin(t * 0.9 + e * 1.7) * 14 * dt;
          epos[o3 + 1] += (30 + (e % 7) * 6) * dt;
          epos[o3 + 2] += Math.cos(t * 0.7 + e * 0.9) * 14 * dt;
          epos[o3] = cp.x + ((epos[o3] - cp.x + ER) % ED + ED) % ED - ER;
          epos[o3 + 1] = cp.y + ((epos[o3 + 1] - cp.y + ER) % ED + ED) % ED - ER;
          epos[o3 + 2] = cp.z + ((epos[o3 + 2] - cp.z + ER) % ED + ED) % ED - ER;
        }
        eg.attributes.position.needsUpdate = true;
      }
    });

    return function () {
      for (var x2 = 0; x2 < disposables.length; x2++) { try { disposables[x2].dispose(); } catch (e) {} }
      disposables.length = 0;
    };
  }
})();
