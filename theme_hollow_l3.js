/* HAUNTED HOLLOW - layer 3: atmosphere and motion. Wraps the 'hollow' ThemePack entry from theme_hollow.js.
   Adds (all far off-track, see SAFE):
   - fireflies, rising embers and drifting dust as Points (2 draw calls, one Points per kind group)
   - pulsing lighthouse-style beacons (1 Points)
   - distant gothic skyline silhouettes, static (1 InstancedMesh)
   - a flock of bats orbiting far off-track (1 InstancedMesh, animated)
   - a slow blimp drifting far off-track (1 mesh)
   - two sweeping searchlight beams angled away from the course (2 meshes)
   Placement rule: every object is at least SAFE (2700) units horizontally from EVERY ctx.path point, so nothing sits
   sideways of the course or in the flight space above it. No shadows, Basic/Lambert materials only, no per-frame
   allocation (vectors, matrices and typed arrays are reused). Everything is disposed by the returned function. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'hollow') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('hollow l3', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function canvas(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  /* soft radial glow used as the Points sprite */
  function blob(rgb, soft) {
    var c = canvas(128, 128), g = c.getContext('2d'), rg = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    rg.addColorStop(0, 'rgba(' + rgb + ',1)'); rg.addColorStop(soft, 'rgba(' + rgb + ',0.4)'); rg.addColorStop(1, 'rgba(' + rgb + ',0)');
    g.fillStyle = rg; g.fillRect(0, 0, 128, 128);
    return c;
  }
  /* distant gothic skyline: rolling ridge, a few spires and towers, faded out at the bottom */
  function silhouette(seed) {
    var c = canvas(1024, 256), g = c.getContext('2d'), r = prng(seed), x, s, ridge = 112 + r() * 30;
    g.fillStyle = 'rgb(30,26,50)'; g.beginPath(); g.moveTo(0, 256);
    for (x = 0; x <= 1024; x += 8) g.lineTo(x, ridge + Math.sin(x * 0.011 + seed) * 16 + Math.sin(x * 0.037 + seed * 2) * 7 + (r() - 0.5) * 5);
    g.lineTo(1024, 256); g.closePath(); g.fill();
    for (s = 0; s < 8; s++) {
      var sx = 40 + r() * 944, sw = 14 + r() * 20, sh = 40 + r() * 80, top = ridge - sh;
      g.fillRect(sx - sw / 2, top + sh * 0.35, sw, 256 - top);
      g.beginPath(); g.moveTo(sx - sw / 2, top + sh * 0.35); g.lineTo(sx + sw / 2, top + sh * 0.35); g.lineTo(sx, top - sh * 0.25); g.closePath(); g.fill();
    }
    var fade = g.createLinearGradient(0, 150, 0, 256);
    fade.addColorStop(0, 'rgba(0,0,0,0)'); fade.addColorStop(1, 'rgba(0,0,0,1)');
    g.globalCompositeOperation = 'destination-out'; g.fillStyle = fade; g.fillRect(0, 150, 1024, 106); g.globalCompositeOperation = 'source-over';
    return c;
  }

  function build(ctx) {
    var T = window.THREE, PI = Math.PI, P = ctx.path || [], PL = P.length;
    if (!T || PL < 8) return null;
    var SAFE = 2700, rnd = prng(4242), alive = true, disp = [], meshes = [], k, q, b, s;
    function keep(o) { disp.push(o); return o; }
    function tex(c) { var t = keep(new T.Texture(c)); t.needsUpdate = true; if (T.SRGBColorSpace) t.colorSpace = T.SRGBColorSpace; return t; }
    function add(o) { ctx.add(o); meshes.push(o); return o; }
    var PX = new Float64Array(PL), PZ = new Float64Array(PL), dummy = new T.Object3D(), UP = new T.Vector3(0, 1, 0), vT = new T.Vector3();
    for (q = 0; q < PL; q++) { PX[q] = P[q].p[0]; PZ[q] = P[q].p[2]; }

    /* true when (x,z) is at least m units horizontally from every course point */
    function clearOf(x, z, m) {
      var m2 = m * m;
      for (var j = 0; j < PL; j++) { var dx = PX[j] - x, dz = PZ[j] - z; if (dx * dx + dz * dz < m2) return false; }
      return true;
    }
    /* a point lo..hi units sideways of a random course point, clear of the whole course by SAFE + extra */
    function spot(lo, hi, extra) {
      for (var tries = 0; tries < 120; tries++) {
        var pt = P[Math.floor(rnd() * PL)], side = rnd() < 0.5 ? -1 : 1, lat = (lo + rnd() * (hi - lo)) * side;
        var x = pt.p[0] + pt.r[0] * lat, z = pt.p[2] + pt.r[2] * lat;
        if (clearOf(x, z, SAFE + (extra || 0))) return { x: x, y: pt.p[1], z: z, ox: pt.r[0] * side, oz: pt.r[2] * side };
      }
      return null;
    }

    /* ---------- fireflies, embers and dust: clustered in safe pockets, one Points object */
    var cl = [], NF = 200, NE = 300, NP = NF + NE, RISE = 1400;
    for (k = 0; k < 6; k++) { s = spot(3500, 8000, 1600); if (s) cl.push(s); }
    if (!cl.length) return null;
    var bp = new Float32Array(NP * 3), pos = new Float32Array(NP * 3), col = new Float32Array(NP * 3), cb = new Float32Array(NP * 3);
    var ph = new Float32Array(NP), ry = new Float32Array(NP), rs = new Float32Array(NP), kd = new Uint8Array(NP);
    for (q = 0; q < NP; q++) {
      var c = cl[Math.floor(rnd() * cl.length)], a = rnd() * PI * 2, rr = Math.sqrt(rnd()) * 1300;
      kd[q] = q < NF ? 0 : (rnd() < 0.5 ? 1 : 2);
      b = q * 3; bp[b] = c.x + Math.cos(a) * rr; bp[b + 2] = c.z + Math.sin(a) * rr; ph[q] = rnd() * PI * 2;
      if (kd[q] === 0) { bp[b + 1] = c.y - 150 + rnd() * 600; cb[b] = 0.7; cb[b + 1] = 1.0; cb[b + 2] = 0.45; }
      else {
        bp[b + 1] = c.y - 200; ry[q] = rnd() * RISE;
        if (kd[q] === 1) { rs[q] = 60 + rnd() * 80; cb[b] = 1.0; cb[b + 1] = 0.55; cb[b + 2] = 0.2; }
        else { rs[q] = 12 + rnd() * 18; cb[b] = 0.6; cb[b + 1] = 0.62; cb[b + 2] = 0.6; }
      }
    }
    pos.set(bp); col.set(cb);
    var pA = new T.BufferAttribute(pos, 3), cA = new T.BufferAttribute(col, 3), pG = keep(new T.BufferGeometry());
    pA.setUsage(T.DynamicDrawUsage); cA.setUsage(T.DynamicDrawUsage);
    pG.setAttribute('position', pA); pG.setAttribute('color', cA);
    var pM = keep(new T.PointsMaterial({ size: 70, map: tex(blob('255,255,255', 0.25)), vertexColors: true, transparent: true, opacity: 0.85, blending: T.AdditiveBlending, depthWrite: false, sizeAttenuation: true, fog: true }));
    var parts = add(new T.Points(pG, pM)); parts.frustumCulled = false;

    /* ---------- searchlights: two towers far out, beams tilted away from the course, sweeping slowly */
    var HH = 9000, sinT = Math.sin(0.5), cosT = Math.cos(0.5), SW = 0.22, beams = [], towers = [];
    for (k = 0; k < 2; k++) {
      var tw = spot(5000, 7000, 0);
      if (!tw) continue;
      var ok = true, e, fr;
      for (e = -1; e <= 1; e += 2) for (fr = 0; fr < 3; fr++) {
        var f = [0.4, 0.7, 1][fr], az = e * SW, ca = Math.cos(az), sa = Math.sin(az);
        var hx = (tw.ox * ca - tw.oz * sa) * sinT, hz = (tw.ox * sa + tw.oz * ca) * sinT;
        if (!clearOf(tw.x + hx * HH * f, tw.z + hz * HH * f, SAFE)) ok = false;
      }
      if (!ok) continue;
      var bm = { x: tw.x, y: tw.y - 300, z: tw.z, ox: tw.ox, oz: tw.oz, ph: rnd() * PI * 2 };
      beams.push(bm); towers.push({ x: tw.x, y: tw.y + 900, z: tw.z, rgb: [0.6, 1, 0.8] });
    }
    var beamGeo = keep(new T.ConeGeometry(1, 1, 20, 1, true));
    var beamMat = keep(new T.MeshBasicMaterial({ color: new T.Color(0.75, 1, 0.9), transparent: true, opacity: 0.07, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false }));
    for (k = 0; k < beams.length; k++) {
      var bmesh = add(new T.Mesh(beamGeo, beamMat)); bmesh.frustumCulled = false; bmesh.scale.set(1000, HH, 1000); beams[k].mesh = bmesh;
    }

    /* ---------- beacons: pulsing lights on the searchlight towers and a few far pillars */
    for (k = 0; k < 4; k++) { s = spot(4000, 9000, 0); if (s) towers.push({ x: s.x, y: s.y + 700 + rnd() * 800, z: s.z, rgb: k % 2 ? [0.85, 0.6, 1] : [0.55, 1, 0.65] }); }
    var nb = towers.length, bpos = new Float32Array(nb * 3), bcol = new Float32Array(nb * 3), bcb = new Float32Array(nb * 3), bph = new Float32Array(nb);
    for (k = 0; k < nb; k++) {
      var tt = towers[k]; bpos[k * 3] = tt.x; bpos[k * 3 + 1] = tt.y; bpos[k * 3 + 2] = tt.z;
      bcb[k * 3] = tt.rgb[0]; bcb[k * 3 + 1] = tt.rgb[1]; bcb[k * 3 + 2] = tt.rgb[2]; bph[k] = rnd() * PI * 2;
    }
    var beacons = null;
    if (nb) {
      var bPA = new T.BufferAttribute(bpos, 3), bCA = new T.BufferAttribute(bcol, 3), bG = keep(new T.BufferGeometry());
      bCA.setUsage(T.DynamicDrawUsage);
      bG.setAttribute('position', bPA); bG.setAttribute('color', bCA);
      var bM = keep(new T.PointsMaterial({ size: 460, map: tex(blob('255,255,255', 0.2)), vertexColors: true, transparent: true, blending: T.AdditiveBlending, depthWrite: false, sizeAttenuation: true, fog: true }));
      beacons = add(new T.Points(bG, bM)); beacons.frustumCulled = false;
    }

    /* ---------- distant skyline silhouettes: static instances, 9000-15000 units out, facing the course */
    var sil = [];
    for (k = 0; k < 7; k++) {
      var s2 = spot(9000, 15000, 0); if (!s2) continue;
      var nx = -s2.ox, nz = -s2.oz, W = 9000 + rnd() * 4000, H = 3000 + rnd() * 1500, tx = nz, tz = -nx;
      if (!clearOf(s2.x + tx * W * 0.5, s2.z + tz * W * 0.5, SAFE) || !clearOf(s2.x - tx * W * 0.5, s2.z - tz * W * 0.5, SAFE)) continue;
      sil.push({ x: s2.x, y: s2.y - 1100 + H * 0.5, z: s2.z, th: Math.atan2(nx, nz), W: W, H: H });
    }
    if (sil.length) {
      var sG = keep(new T.PlaneGeometry(1, 1));
      var sM = keep(new T.MeshBasicMaterial({ map: tex(silhouette(21)), transparent: true, depthWrite: false, side: T.DoubleSide, fog: true }));
      var sI = add(new T.InstancedMesh(sG, sM, sil.length)); sI.frustumCulled = false;
      for (k = 0; k < sil.length; k++) {
        var sp = sil[k];
        dummy.position.set(sp.x, sp.y, sp.z); dummy.rotation.set(0, sp.th, 0); dummy.scale.set(k % 2 ? -sp.W : sp.W, sp.H, 1);
        dummy.updateMatrix(); sI.setMatrixAt(k, dummy.matrix);
      }
      sI.instanceMatrix.needsUpdate = true;
    }

    /* ---------- bats: three flocks orbiting far off-track, one InstancedMesh */
    var flocks = [], FB = 14;
    for (k = 0; k < 3; k++) { s = spot(4500, 8000, 1300); if (s) flocks.push({ x: s.x, y: s.y + 600 + rnd() * 500, z: s.z }); }
    var NBT = flocks.length * FB, bF = new Uint8Array(NBT), bR = new Float32Array(NBT), bA = new Float32Array(NBT);
    var bSp = new Float32Array(NBT), bYo = new Float32Array(NBT), bPh = new Float32Array(NBT), bats = null;
    for (k = 0; k < NBT; k++) {
      bF[k] = Math.floor(k / FB); bR[k] = 500 + rnd() * 400; bA[k] = rnd() * PI * 2;
      bSp[k] = (rnd() < 0.5 ? -1 : 1) * (0.35 + rnd() * 0.25); bYo[k] = (rnd() - 0.5) * 260; bPh[k] = rnd() * PI * 2;
    }
    if (NBT) {
      var batG = keep(new T.BufferGeometry());
      batG.setAttribute('position', new T.Float32BufferAttribute([-1, 0.5, 0, 0, 0, 0, 0, -0.3, 0, 1, 0.5, 0, 0, 0, 0, 0, -0.3, 0], 3));
      var batM = keep(new T.MeshBasicMaterial({ color: 0x1b1428, side: T.DoubleSide, fog: true }));
      bats = add(new T.InstancedMesh(batG, batM, NBT)); bats.frustumCulled = false;
    }

    /* ---------- blimp: slow orbit far off-track */
    var bs0 = spot(6500, 7000, 2900), blimp = null, blimpC = null;
    if (bs0) {
      var blG = keep(new T.SphereGeometry(1, 24, 14));
      var blM = keep(new T.MeshLambertMaterial({ color: 0x2e2848, emissive: 0x1d3328, emissiveIntensity: 0.6, fog: true }));
      blimp = add(new T.Mesh(blG, blM)); blimp.scale.set(1400, 380, 380); blimp.frustumCulled = false;
      blimpC = { x: bs0.x, y: bs0.y + 1200, z: bs0.z, ph: rnd() * PI * 2 };
    }

    /* ---------- per-frame motion: all state lives in typed arrays and reused objects */
    function update(t) {
      var q2, bb, x, y, z, fr2, br;
      for (q2 = 0; q2 < NP; q2++) {
        bb = q2 * 3;
        if (kd[q2] === 0) {
          x = bp[bb] + Math.sin(t * 0.3 + ph[q2]) * 90;
          y = bp[bb + 1] + Math.sin(t * 0.5 + ph[q2] * 1.7) * 50;
          z = bp[bb + 2] + Math.cos(t * 0.27 + ph[q2]) * 90;
          br = 0.25 + 0.75 * Math.pow(0.5 + 0.5 * Math.sin(t * 1.9 + ph[q2] * 3), 3);
        } else {
          fr2 = ((ry[q2] + t * rs[q2]) % RISE) / RISE;
          x = bp[bb] + Math.sin(t * 0.5 + ph[q2]) * 40;
          y = bp[bb + 1] + fr2 * RISE;
          z = bp[bb + 2] + Math.cos(t * 0.4 + ph[q2]) * 40;
          br = Math.min(1, fr2 * 5) * Math.min(1, (1 - fr2) * 3) * (kd[q2] === 1 ? 1 : 0.5);
        }
        pos[bb] = x; pos[bb + 1] = y; pos[bb + 2] = z;
        col[bb] = cb[bb] * br; col[bb + 1] = cb[bb + 1] * br; col[bb + 2] = cb[bb + 2] * br;
      }
      pA.needsUpdate = true; cA.needsUpdate = true;

      if (beacons) {
        for (q2 = 0; q2 < nb; q2++) {
          bb = q2 * 3; br = 0.1 + 0.9 * Math.pow(Math.max(0, Math.sin(t * 0.9 + bph[q2])), 6);
          bcol[bb] = bcb[bb] * br; bcol[bb + 1] = bcb[bb + 1] * br; bcol[bb + 2] = bcb[bb + 2] * br;
        }
        bCA.needsUpdate = true;
      }

      for (q2 = 0; q2 < beams.length; q2++) {
        var B = beams[q2], az2 = SW * Math.sin(t * 0.17 + B.ph), ca2 = Math.cos(az2), sa2 = Math.sin(az2);
        var dx2 = (B.ox * ca2 - B.oz * sa2) * sinT, dz2 = (B.ox * sa2 + B.oz * ca2) * sinT, dy2 = cosT;
        B.mesh.position.set(B.x + dx2 * HH * 0.5, B.y + dy2 * HH * 0.5, B.z + dz2 * HH * 0.5);
        vT.set(-dx2, -dy2, -dz2);
        B.mesh.quaternion.setFromUnitVectors(UP, vT);
      }

      if (bats) {
        for (q2 = 0; q2 < NBT; q2++) {
          var fc = flocks[bF[q2]], a2 = bA[q2] + t * bSp[q2];
          dummy.position.set(fc.x + Math.cos(a2) * bR[q2], fc.y + bYo[q2] + Math.sin(t * 1.1 + bPh[q2]) * 60, fc.z + Math.sin(a2) * bR[q2]);
          dummy.rotation.set(0, -a2, 0);
          var flap = 0.7 + 0.3 * Math.sin(t * 9 + bPh[q2]);
          dummy.scale.set(130, 130 * flap, 130);
          dummy.updateMatrix(); bats.setMatrixAt(q2, dummy.matrix);
        }
        bats.instanceMatrix.needsUpdate = true;
      }

      if (blimp) {
        var ba = t * 0.02 + blimpC.ph, cx2 = blimpC.x + Math.cos(ba) * 1500, cz2 = blimpC.z + Math.sin(ba) * 1500;
        blimp.position.set(cx2, blimpC.y + Math.sin(t * 0.2) * 40, cz2);
        blimp.rotation.set(0, Math.atan2(-Math.cos(ba), -Math.sin(ba)), 0);
      }
    }

    ctx.addAnimated(function (t) { if (alive) update(t); });

    return function () {
      alive = false;
      meshes.forEach(function (m) { try { if (m.parent) m.parent.remove(m); } catch (e) {} });
      meshes.length = 0;
      disp.forEach(function (o) { try { o.dispose(); } catch (e) {} });
      disp.length = 0;
    };
  }
})();
