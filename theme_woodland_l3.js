/* TEMPERATE WOODLAND - layer 3: atmosphere, light and motion. Wraps the 'woodland' theme.
   Adds: merged light-shaft planes through the canopy, two tiers of pale distant ridges (aerial perspective),
   a glinting stream strip, a small flock of birds (InstancedMesh), and one Points system of drifting leaves.
   Everything sits at least 2800 units sideways of the course centre line and below the course (y relative to
   the nearby path point). No shadows, no rain, no darkening. Roughly 8 draw calls, no per-frame allocations. */
(function () {
  'use strict';
  var PI = Math.PI;

  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function cv(w, h) {
    try { var c = document.createElement('canvas'); c.width = w; c.height = h; var g = c.getContext('2d'); return g ? { c: c, g: g } : null; } catch (e) { return null; }
  }

  /* soft vertical light shaft: bright at the top, fading out toward the floor and the edges */
  function shaftCanvas() {
    var o = cv(64, 256); if (!o) return null;
    var g = o.g, x, y, a, img = g.createImageData(64, 256), d = img.data;
    for (y = 0; y < 256; y++) for (x = 0; x < 64; x++) {
      var u = (x + 0.5) / 64 * 2 - 1, v = 1 - (y + 0.5) / 256;
      a = Math.exp(-u * u * 3.2) * Math.pow(Math.max(0, v), 1.4) * (0.55 + 0.45 * Math.max(0, v));
      var p = (y * 64 + x) * 4; d[p] = 255; d[p + 1] = 246; d[p + 2] = 214; d[p + 3] = Math.min(255, a * 255) | 0;
    }
    g.putImageData(img, 0, 0);
    return o.c;
  }
  /* small leaf sprite with a midrib, tinted per vertex */
  function leafCanvas() {
    var o = cv(64, 64); if (!o) return null;
    var g = o.g;
    g.clearRect(0, 0, 64, 64);
    g.fillStyle = 'rgba(255,255,255,1)';
    g.beginPath(); g.ellipse(32, 32, 26, 13, PI / 4, 0, PI * 2); g.fill();
    g.strokeStyle = 'rgba(40,40,40,0.35)'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(10, 54); g.lineTo(54, 10); g.stroke();
    return o.c;
  }
  /* bird: a flat V of two thin wings in the XY plane, nose along +Z */
  function birdGeometry(T) {
    var p = new Float32Array([
      0, 0, 0.0, -1.0, 0.55, 0.0, -0.8, 0.5, 0.0,
      0, 0, 0.0, -0.8, 0.5, 0.0, -0.45, 0.0, 0.0,
      0, 0, 0.0, 1.0, 0.55, 0.0, 0.8, 0.5, 0.0,
      0, 0, 0.0, 0.8, 0.5, 0.0, 0.45, 0.0, 0.0,
      0, 0, 0.0, 0.0, -0.1, 0.9, 0.0, 0.0, 0.0
    ]);
    var g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(p, 3));
    g.computeVertexNormals();
    return g;
  }

  function themeL3(ctx) {
    var T = ctx.THREE || window.THREE, AR = ctx.path || [];
    var disposables = [], added = [], alive = true, tt = 0, k, i;
    function keep(o) { disposables.push(o); return o; }
    function place(o) { ctx.add(o); added.push(o); return o; }
    if (AR.length <= 4 || !T) return function () {};

    var minY = 1e9;
    for (i = 0; i < AR.length; i += 3) minY = Math.min(minY, AR[i].p[1]);
    function floorAt(P) { return P.p[1] - 1600; }   /* forest floor under a path point (matches woodland base) */
    function pick(r, lo, hi) { return lo + (hi - lo) * r(); }
    /* horizontal distance from (x,z) to the nearest point of the WHOLE course, so loops in the course are covered too */
    var CLR = 2600;
    function dCourse(x, z) { var best = 1e18, q, dx, dz, d; for (q = 0; q < AR.length; q++) { dx = x - AR[q].p[0]; dz = z - AR[q].p[2]; d = dx * dx + dz * dz; if (d < best) best = d; } return Math.sqrt(best); }

    /* ---------- 1. light shafts through the canopy: one merged mesh of vertical sun columns */
    var shaftMat = keep(new T.MeshBasicMaterial({ map: keep(new T.CanvasTexture(shaftCanvas())), color: 0xfff3d0, transparent: true, opacity: 0.12, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false }));
    var sp = [], su = [], si = [], sr = prng(5151), SN = 16;
    for (k = 0; k < SN; k++) {
      var sq, side, lat, W, H, slant, cx, cz, ok = false, att;
      for (att = 0; att < 6 && !ok; att++) {
        sq = AR[Math.floor(sr() * AR.length)]; side = sr() < 0.5 ? -1 : 1;
        lat = side * pick(sr, 3000, 5600); W = pick(sr, 260, 420); H = pick(sr, 900, 1250); slant = H * 0.22;
        cx = sq.p[0] + sq.r[0] * lat; cz = sq.p[2] + sq.r[2] * lat;
        ok = dCourse(cx, cz) > CLR + W * 0.5;
      }
      if (!ok) continue;
      var base = (sq.p[1] - 1600 - Math.abs(lat) / 16000 * 600) - 40;
      /* columns lie in the plane spanned by the track direction and up, so they face the course; narrow at the floor */
      var fx = sq.f[0] * W * 0.5, fz = sq.f[2] * W * 0.5, vi = sp.length / 3;
      var sh = H * 0.12 * (sr() < 0.5 ? -1 : 1);             /* small tilt so the shafts are not perfectly vertical */
      sp.push(cx - fx + sh, base + H, cz - fz);             /* top left */
      sp.push(cx + fx + sh, base + H, cz + fz);             /* top right */
      sp.push(cx + fx * 0.6, base, cz + fz * 0.6);          /* bottom right */
      sp.push(cx - fx * 0.6, base, cz - fz * 0.6);          /* bottom left */
      su.push(0, 1, 1, 1, 1, 0, 0, 0);
      si.push(vi, vi + 3, vi + 2, vi, vi + 2, vi + 1);
    }
    var sg = keep(new T.BufferGeometry());
    sg.setAttribute('position', new T.Float32BufferAttribute(sp, 3));
    sg.setAttribute('uv', new T.Float32BufferAttribute(su, 2));
    sg.setIndex(si);
    var shafts = place(new T.Mesh(sg, shaftMat));
    shafts.frustumCulled = false; shafts.castShadow = false; shafts.receiveShadow = false;

    /* ---------- 2. distant pale ridges on both sides: two tiers, heavily fogged for aerial perspective */
    var ridgeTiers = [
      { lat: 23000, base: -700, hMin: 1900, hMax: 3300, color: 0xb9d0d4, seed: 8181, step: 10 },
      { lat: 17500, base: -500, hMin: 1100, hMax: 2100, color: 0x7fa39a, seed: 8282, step: 12 }
    ];
    var ridgeMeshes = [];
    ridgeTiers.forEach(function (tier) {
      var rr = prng(tier.seed), rp = [], ri = [];
      for (var s = -1; s <= 1; s += 2) {
        /* one jagged ridge strip per side: each sample adds a bottom vertex and a ridge-top vertex */
        var v0 = rp.length / 3, m = 0, vOk = [];
        for (var qi = 0; qi < AR.length; qi += tier.step) {
          var Q = AR[qi], ph = Math.sin(qi * 0.021 + s) * 0.5 + Math.sin(qi * 0.0047 * (s + 3)) * 0.5;
          var hgt = tier.hMin + (tier.hMax - tier.hMin) * (0.5 + 0.5 * ph) * (0.7 + 0.3 * rr());
          var L = tier.lat * (0.92 + 0.16 * (0.5 + 0.5 * Math.sin(qi * 0.013)));
          var bx = Q.p[0] + Q.r[0] * L * s, bz = Q.p[2] + Q.r[2] * L * s, fy = floorAt(Q);
          rp.push(bx, fy + tier.base, bz);                 /* bottom */
          rp.push(bx, fy + hgt, bz);                       /* ridge top */
          vOk.push(dCourse(bx, bz) > CLR + 150);           /* ridge samples must clear the whole course */
          m++;
        }
        for (var j = 0; j < m - 1; j++) {
          var b0 = v0 + j * 2, t0 = b0 + 1, b1 = b0 + 2, t1 = b0 + 3;
          if (vOk[j] && vOk[j + 1]) ri.push(b0, t0, b1, t0, t1, b1);
        }
      }
      var rg = keep(new T.BufferGeometry());
      rg.setAttribute('position', new T.Float32BufferAttribute(rp, 3));
      rg.setIndex(ri);
      var rm = keep(new T.MeshBasicMaterial({ color: tier.color, fog: true, side: T.DoubleSide, depthWrite: true }));
      var ridge = place(new T.Mesh(rg, rm));
      ridge.frustumCulled = false; ridge.castShadow = false; ridge.receiveShadow = false;
      ridgeMeshes.push(ridge);
    });

    /* ---------- 3. glinting stream: a narrow additive strip just above the water */
    var glP = [], glI = [], gValid = [], gln = 0, glMat = keep(new T.MeshBasicMaterial({ color: 0xfffbe6, transparent: true, opacity: 0.2, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: true }));
    for (var gq = 0; gq < AR.length; gq += 4) {
      var G = AR[gq], lat2 = 5200 + 700 * Math.sin(gq * 0.031);
      for (var gs = -1; gs <= 1; gs += 2) {
        var off = lat2 + gs * 120, fsw = off / 16000;
        var jw = (Math.sin(gq * 0.37 + fsw * 5) + Math.sin(gq * 0.11 - fsw * 9)) * 120;
        var gy = G.p[1] - 1600 - Math.abs(fsw) * 600 + jw + 30;
        glP.push(G.p[0] + G.r[0] * off, gy, G.p[2] + G.r[2] * off);
      }
      gValid.push(dCourse(G.p[0] + G.r[0] * lat2, G.p[2] + G.r[2] * lat2) > CLR + 150);
      gln++;
    }
    /* a quad is drawn only when both of its samples lie clear of the whole course */
    for (var ga = 0; ga < gln - 1; ga++) { if (!gValid[ga] || !gValid[ga + 1]) continue; var g0 = ga * 2; glI.push(g0, g0 + 2, g0 + 1, g0 + 1, g0 + 2, g0 + 3); }
    var glg = keep(new T.BufferGeometry());
    glg.setAttribute('position', new T.Float32BufferAttribute(glP, 3));
    glg.setIndex(glI);
    var glint = place(new T.Mesh(glg, glMat));
    glint.frustumCulled = false; glint.castShadow = false; glint.receiveShadow = false;

    /* ---------- 4. birds: three small flocks orbiting well below the course, one InstancedMesh */
    var FLOCKS = 3, PER = 9, NB = FLOCKS * PER, br = prng(6363);
    var birdMat = keep(new T.MeshBasicMaterial({ color: 0x2b2f2a, side: T.DoubleSide, fog: true }));
    var birds = new T.InstancedMesh(keep(birdGeometry(T)), birdMat, NB);
    birds.instanceMatrix.setUsage(T.DynamicDrawUsage);
    birds.frustumCulled = false; birds.castShadow = false; birds.receiveShadow = false;
    var flockC = [], flockSide = [], flockOK = [];
    for (k = 0; k < FLOCKS; k++) {
      var fq = AR[Math.floor((k + 0.5) / FLOCKS * AR.length)], fs2 = k % 2 ? -1 : 1, fl = 3600 + br() * 1200;
      var fcx = fq.p[0] + fq.r[0] * fl * fs2, fcz = fq.p[2] + fq.r[2] * fl * fs2;
      for (var fa = 0; fa < 4 && dCourse(fcx, fcz) < 3200; fa++) { fl += 900; fcx = fq.p[0] + fq.r[0] * fl * fs2; fcz = fq.p[2] + fq.r[2] * fl * fs2; }
      flockOK.push(dCourse(fcx, fcz) >= 3200);   /* a flock whose orbit would reach the course stays hidden */
      flockC.push([fcx, floorAt(fq) + 1000 + br() * 200, fcz]);
      flockSide.push({ rad: 260 + br() * 240, spd: 0.22 + br() * 0.12, ph: br() * PI * 2 });
    }
    var dummy = new T.Object3D(), birdT = new Float32Array(NB * 2);
    for (i = 0; i < NB; i++) birdT[i * 2] = br() * PI * 2, birdT[i * 2 + 1] = br();
    place(birds);
    function updateBirds(t) {
      for (var f = 0; f < FLOCKS; f++) {
        var c = flockC[f], fp = flockSide[f];
        for (var b = 0; b < PER; b++) {
          var id = f * PER + b, a = birdT[id * 2] + t * fp.spd, rad = fp.rad * (0.85 + 0.3 * birdT[id * 2 + 1]);
          var ca = Math.cos(a), sa = Math.sin(a);
          dummy.position.set(c[0] + ca * rad, c[1] + Math.sin(a * 2 + b) * 30, c[2] + sa * rad);
          dummy.rotation.set(0, -a + PI / 2, Math.sin(t * 2.2 + id) * 0.12);
          var flap = 0.6 + 0.4 * Math.abs(Math.sin(t * 6 + id * 1.7));
          var sz = flockOK[f] ? 38 : 0;
          dummy.scale.set(sz, sz * flap, sz);
          dummy.updateMatrix();
          birds.setMatrixAt(id, dummy.matrix);
        }
      }
      birds.instanceMatrix.needsUpdate = true;
    }

    /* ---------- 5. drifting leaves: the single Points system in this layer */
    var NL = 200, lr = prng(7373), lp = new Float32Array(NL * 3), lc = new Float32Array(NL * 3);
    var lanch = new Float32Array(NL * 6);   /* per leaf: anchor x, z, top y, bottom y, phase, speed */
    var palette = [[0.62, 0.80, 0.30], [0.50, 0.72, 0.26], [0.86, 0.74, 0.30], [0.36, 0.62, 0.24]];
    for (k = 0; k < NL; k++) {
      var lq, ll, ax, az, la;
      for (la = 0; la < 40; la++) {
        lq = AR[Math.floor(lr() * AR.length)]; ll = (lr() < 0.5 ? -1 : 1) * pick(lr, 2900, 5800);
        ax = lq.p[0] + lq.r[0] * ll; az = lq.p[2] + lq.r[2] * ll;
        if (dCourse(ax, az) > CLR + 150) break;
      }
      var yb = floorAt(lq) + 200, yt = floorAt(lq) + 1100 + lr() * 200;
      lanch[k * 6] = ax; lanch[k * 6 + 1] = az; lanch[k * 6 + 2] = yt; lanch[k * 6 + 3] = yb; lanch[k * 6 + 4] = lr() * PI * 2; lanch[k * 6 + 5] = 40 + lr() * 35;
      lp[k * 3] = ax; lp[k * 3 + 1] = yt - lr() * (yt - yb); lp[k * 3 + 2] = az;
      var pc = palette[Math.floor(lr() * palette.length)];
      lc[k * 3] = pc[0]; lc[k * 3 + 1] = pc[1]; lc[k * 3 + 2] = pc[2];
    }
    var lg = keep(new T.BufferGeometry());
    var lpos = new T.BufferAttribute(lp, 3);
    lg.setAttribute('position', lpos);
    lg.setAttribute('color', new T.BufferAttribute(lc, 3));
    var leafTex = keep(new T.CanvasTexture(leafCanvas()));
    var leafMat = keep(new T.PointsMaterial({ map: leafTex, size: 46, sizeAttenuation: true, vertexColors: true, transparent: true, alphaTest: 0.25, depthWrite: false, fog: true }));
    var leaves = place(new T.Points(lg, leafMat));
    leaves.frustumCulled = false; leaves.castShadow = false; leaves.receiveShadow = false;

    /* ---------- animation: one callback, no allocations per frame */
    ctx.addAnimated(function (t, dt) {
      if (!alive) return;
      dt = Math.min(0.05, dt || 0.016); tt += dt;
      shaftMat.opacity = 0.11 + 0.035 * Math.sin(tt * 0.4) + 0.02 * Math.sin(tt * 1.1 + 2.0);
      glMat.opacity = 0.16 + 0.12 * Math.max(0, Math.sin(tt * 1.7)) * Math.max(0, Math.sin(tt * 0.53 + 1.0));
      updateBirds(tt);
      for (var n = 0; n < NL; n++) {
        var o = n * 6, y = lp[n * 3 + 1] - lanch[o + 5] * dt;
        if (y < lanch[o + 3]) y += lanch[o + 2] - lanch[o + 3];
        lp[n * 3 + 1] = y;
        lp[n * 3] = lanch[o] + Math.sin(tt * 0.7 + lanch[o + 4]) * 70;
        lp[n * 3 + 2] = lanch[o + 1] + Math.cos(tt * 0.5 + lanch[o + 4]) * 45;
      }
      lpos.needsUpdate = true;
    });

    return function dispose() {
      alive = false;
      added.splice(0).forEach(function (o) { if (o.parent) o.parent.remove(o); });
      disposables.splice(0).forEach(function (o) { try { if (o && o.dispose) o.dispose(); } catch (e) {} });
      ridgeMeshes.length = 0;
    };
  }

  var list = window.ThemePack || [];
  var base = null;
  for (var i = 0; i < list.length; i++) if (list[i].id === 'woodland') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx);
    var d2 = null;
    try { d2 = themeL3(ctx); } catch (e) { console.error('woodland l3', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };
})();
