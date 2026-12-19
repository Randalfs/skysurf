/* DUST WASTELAND - detail layer 3: atmosphere and motion. Wraps the base theme (ThemePack id 'wasteland').
   Procedural only, no pack file: a moon disc, distant skyline silhouettes, birds / bats / drones / blimps / dust devils
   flying off the run, one ember Points object over camp fires, flickering ruined-tower windows, a neon pulse and two
   slow searchlights. Every object sits at least 2600 units sideways (XZ) from every track point, so nothing hangs over the run.
   About 23 draw calls, no shadows, Lambert / Basic materials, no per-frame allocation. */
(function () {
  'use strict';
  var list = window.ThemePack || [];
  var base = null;
  for (var i = 0; i < list.length; i++) if (list[i].id === 'wasteland') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx);
    var d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('wasteland l3', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var TAU = Math.PI * 2, PI = Math.PI, MARGIN = 2600, GROUND = 2400;

  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function fract(v) { return v - Math.floor(v); }
  function cv(w, h) {
    try { var c = document.createElement('canvas'); c.width = w; c.height = h; var g = c.getContext('2d'); return g ? { c: c, g: g } : null; } catch (e) { return null; }
  }

  /* ---- canvas painters (white or coloured, alpha where the sprite is empty) ---- */
  function glowDraw(g, w, h) {
    var rg = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    rg.addColorStop(0, 'rgba(255,236,190,1)'); rg.addColorStop(0.3, 'rgba(255,150,70,0.6)'); rg.addColorStop(1, 'rgba(255,100,40,0)');
    g.fillStyle = rg; g.fillRect(0, 0, w, h);
  }
  function moonDraw(g, w, h) {
    var halo = g.createRadialGradient(128, 128, 96, 128, 128, 128);
    halo.addColorStop(0, 'rgba(255,230,190,0.45)'); halo.addColorStop(1, 'rgba(255,230,190,0)');
    g.fillStyle = halo; g.fillRect(0, 0, w, h);
    g.fillStyle = '#fff1dc'; g.beginPath(); g.arc(128, 128, 100, 0, TAU); g.fill();
    var r = prng(818), k;
    g.fillStyle = 'rgba(190,150,115,0.32)';
    for (k = 0; k < 9; k++) { var a = r() * TAU, d = r() * 62; g.beginPath(); g.arc(128 + Math.cos(a) * d, 128 + Math.sin(a) * d, 6 + r() * 14, 0, TAU); g.fill(); }
  }
  function skylineDraw(g, w, h) {
    var r = prng(404), x = 0;
    g.fillStyle = '#ffffff';
    while (x < w) {
      var bw = 14 + r() * 44, bh = 50 + r() * 150;
      if (r() < 0.12) bh = 200 + r() * 40;
      g.fillRect(x, h - bh, bw, bh);
      if (r() < 0.3) g.fillRect(x + bw * 0.3, h - bh - 30 - r() * 40, 7, 70);
      if (r() < 0.15) g.fillRect(x + bw / 2, h - bh - 60, 2, 60);
      x += bw + r() * 6;
    }
  }
  function streakDraw(g, w, h) {
    var r = prng(55), n;
    for (n = 0; n < 16; n++) {
      var x = r() * w;
      g.strokeStyle = 'rgba(255,225,180,' + (0.22 + r() * 0.4).toFixed(2) + ')';
      g.lineWidth = 4 + r() * 10;
      g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + 60, h * 0.33, x - 60, h * 0.66, x + 20, h); g.stroke();
    }
  }
  function neonDraw(g, w, h) {
    g.font = 'bold 96px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.shadowColor = '#ff5a1f'; g.shadowBlur = 28; g.fillStyle = '#ffb070';
    g.fillText('GAS & AMMO', w / 2, h / 2);
  }

  function build(ctx) {
    var T = THREE, path = ctx.path, PL = path ? path.length : 0;
    if (!T || PL < 4 || !ctx.add || !ctx.addAnimated) return null;
    var rnd = prng(7707), alive = true, anims = [], objs = [], k, q;
    var made = { geo: [], mat: [], tex: [] };
    var dummy = new T.Object3D(), tc = new T.Color();
    var PX = new Float32Array(PL), PZ = new Float32Array(PL);
    for (q = 0; q < PL; q++) { PX[q] = path[q].p[0]; PZ[q] = path[q].p[2]; }

    /* course direction (start to finish, flattened) */
    var c0 = path[0].p, c1 = path[PL - 1].p, cdx = c1[0] - c0[0], cdz = c1[2] - c0[2];
    var cl = Math.sqrt(cdx * cdx + cdz * cdz) || 1; cdx /= cl; cdz /= cl;

    /* ---- placement: XZ distance from EVERY track point, never the sampled one only ---- */
    function clearance(x, z) {
      var m = 1e18;
      for (var j = 0; j < PL; j++) { var dx = PX[j] - x, dz = PZ[j] - z, d = dx * dx + dz * dz; if (d < m) m = d; }
      return Math.sqrt(m);
    }
    function spot(lo, hi, o) {
      o = o || {};
      var pad = o.pad || 0;
      for (var n = 0; n < 80; n++) {
        var idx = Math.floor(rnd() * PL), pt = path[idx], side = rnd() < 0.5 ? -1 : 1, lat = lo + rnd() * (hi - lo);
        var x = pt.p[0] + pt.r[0] * lat * side, z = pt.p[2] + pt.r[2] * lat * side;
        if (clearance(x, z) < MARGIN + pad) continue;
        if (o.ext) {
          if (clearance(x + o.ex * o.ext, z + o.ez * o.ext) < MARGIN) continue;
          if (clearance(x - o.ex * o.ext, z - o.ez * o.ext) < MARGIN) continue;
        }
        return { x: x, z: z, y: pt.p[1] };
      }
      return null;
    }
    function add(o) { ctx.add(o); objs.push(o); return o; }
    function geo(g) { made.geo.push(g); return g; }
    function mat(m) { made.mat.push(m); return m; }
    function canvasTex(w, h, draw, clamp) {
      var o = cv(w, h); if (!o) return null; draw(o.g, w, h);
      var t = new T.CanvasTexture(o.c);
      t.wrapS = t.wrapT = clamp ? T.ClampToEdgeWrapping : T.RepeatWrapping;
      if (T.SRGBColorSpace) t.colorSpace = T.SRGBColorSpace;
      t.anisotropy = 4; t.needsUpdate = true; made.tex.push(t); return t;
    }
    function triGeo(v) { var g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(new Float32Array(v), 3)); return geo(g); }

    var boxGeo = geo(new T.BoxGeometry(1, 1, 1));
    var planeGeo = geo(new T.PlaneGeometry(1, 1));

    /* ================= SKY: moon disc, distant skyline ================= */
    var moonTex = canvasTex(256, 256, moonDraw, true);
    if (moonTex) {
      var moonMat = mat(new T.MeshBasicMaterial({ map: moonTex, transparent: true, depthWrite: false, fog: false, side: T.DoubleSide }));
      var moon = add(new T.Mesh(planeGeo, moonMat));
      moon.scale.set(2600, 2600, 1); moon.frustumCulled = false; moon.renderOrder = -3;
      var moonDir = new T.Vector3(-cdx * 0.4 + cdz * 0.6, 0.38, -cdz * 0.4 - cdx * 0.6).normalize();
      anims.push(function () {
        if (!ctx.camera) return;
        moon.position.copy(ctx.camera.position).addScaledVector(moonDir, 23000); moon.lookAt(ctx.camera.position);
      });
    }

    var skyTex = canvasTex(1024, 256, skylineDraw, true);
    if (skyTex) {
      var skyMat = mat(new T.MeshBasicMaterial({ map: skyTex, color: 0x3b1d0f, transparent: true, depthWrite: false, fog: true, side: T.DoubleSide }));
      var ry = Math.atan2(-cdz, cdx); /* plane long side runs along the course */
      for (k = 0; k < 3; k++) {
        var sp = spot(11000, 15000, { ext: 13500, ex: cdx, ez: cdz });
        if (!sp) continue;
        var sk = add(new T.Mesh(planeGeo, skyMat));
        sk.scale.set(27000, 4200, 1); sk.position.set(sp.x, sp.y - GROUND + 1600, sp.z); sk.rotation.y = ry;
        sk.frustumCulled = false; sk.renderOrder = -4;
      }
    }

    /* ================= FLYERS: birds, bats, drones (instanced flocks) ================= */
    function flock(g, m, count, groups, scale, lat, rad, yRange, spd, bob) {
      var im = new T.InstancedMesh(g, m, count); im.frustumCulled = false;
      if (im.instanceMatrix.setUsage && T.DynamicDrawUsage) im.instanceMatrix.setUsage(T.DynamicDrawUsage);
      var centers = [], P = new Float32Array(count * 5), gi, i2, w;
      for (gi = 0; gi < groups; gi++) {
        var s = spot(lat[0], lat[1], { pad: rad[1] + 60 });
        centers.push(s ? { x: s.x, y: s.y, z: s.z } : { x: 1e6, y: 0, z: 1e6 });
      }
      for (i2 = 0; i2 < count; i2++) {
        w = spd[0] + rnd() * (spd[1] - spd[0]); if (rnd() < 0.5) w = -w;
        P[i2 * 5] = rnd() * TAU; P[i2 * 5 + 1] = rad[0] + rnd() * (rad[1] - rad[0]); P[i2 * 5 + 2] = w;
        P[i2 * 5 + 3] = rnd() * TAU; P[i2 * 5 + 4] = yRange[0] + rnd() * (yRange[1] - yRange[0]);
      }
      anims.push(function (t) {
        for (var n = 0; n < count; n++) {
          var o = n * 5, c = centers[n % groups], a = P[o] + t * P[o + 2], r = P[o + 1];
          dummy.position.set(c.x + Math.cos(a) * r, c.y + P[o + 4] + Math.sin(t * 0.7 + P[o + 3]) * bob, c.z + Math.sin(a) * r);
          dummy.rotation.set(0, P[o + 2] > 0 ? -a : PI - a, 0.35 * Math.sin(t * 6 + P[o + 3]));
          dummy.scale.setScalar(scale); dummy.updateMatrix(); im.setMatrixAt(n, dummy.matrix);
        }
        im.instanceMatrix.needsUpdate = true;
      });
      return add(im);
    }
    var birdGeo = triGeo([0, 0, 1.4, -1.4, 0.15, -0.8, 0, 0, -0.3, 0, 0, 1.4, 0, 0, -0.3, 1.4, 0.15, -0.8]);
    var batGeo = triGeo([0, 0, 1, -2.2, 0, -0.2, -1.2, 0, -0.9, 0, 0, 1, -1.2, 0, -0.9, 0, 0, -0.5, 0, 0, 1, 0, 0, -0.5, 1.2, 0, -0.9, 0, 0, 1, 1.2, 0, -0.9, 2.2, 0, -0.2]);
    var birdMat = mat(new T.MeshBasicMaterial({ color: 0x1a0c07, side: T.DoubleSide, fog: true }));
    var batMat = mat(new T.MeshBasicMaterial({ color: 0x0e0605, side: T.DoubleSide, fog: true }));
    var droneGeo = geo(new T.BoxGeometry(160, 30, 160));
    var droneMat = mat(new T.MeshLambertMaterial({ color: 0x2a2320 }));
    flock(birdGeo, birdMat, 36, 2, 80, [3600, 6500], [350, 900], [450, 1000], [0.4, 0.9], 40);
    flock(batGeo, batMat, 20, 2, 80, [4200, 7000], [200, 500], [600, 1300], [0.9, 1.6], 25);
    flock(droneGeo, droneMat, 8, 2, 1, [3800, 6500], [150, 420], [500, 900], [0.25, 0.5], 30);

    /* ================= BLIMPS: slow circles far off the run ================= */
    var blimpMat = mat(new T.MeshLambertMaterial({ color: 0x5b4a3a }));
    var gondMat = mat(new T.MeshLambertMaterial({ color: 0x2e2620 }));
    var bodyGeo = geo(new T.SphereGeometry(1, 22, 14));
    for (k = 0; k < 2; k++) {
      var bs = spot(7000, 9500, { pad: 1000 });
      if (!bs) continue;
      var grp = new T.Group();
      var body = new T.Mesh(bodyGeo, blimpMat); body.scale.set(820, 250, 250);
      var gond = new T.Mesh(boxGeo, gondMat); gond.position.set(60, -250, 0); gond.scale.set(260, 110, 120);
      var fin = new T.Mesh(boxGeo, gondMat); fin.position.set(-790, 60, 0); fin.scale.set(140, 260, 30);
      grp.add(body, gond, fin);
      add(grp);
      (function (g2, c, ph) {
        anims.push(function (t) {
          var a = ph + t * 0.025;
          g2.position.set(c.x + Math.cos(a) * 400, c.y + 1300 + Math.sin(t * 0.3 + ph) * 25, c.z + Math.sin(a) * 400);
          g2.rotation.set(0, -(a + PI / 2), Math.sin(t * 0.5 + ph) * 0.03);
        });
      })(grp, bs, rnd() * TAU);
    }

    /* ================= DUST DEVILS: tall spiralling columns on the far ground ================= */
    var devGeo = geo(new T.CylinderGeometry(70, 420, 2400, 18, 1, true));
    devGeo.translate(0, 1200, 0);
    var streakTex = canvasTex(256, 256, streakDraw, false);
    if (streakTex) {
      var devMat = mat(new T.MeshBasicMaterial({ map: streakTex, color: 0xd9a070, transparent: true, opacity: 0.42, depthWrite: false, side: T.DoubleSide, fog: true }));
      for (k = 0; k < 3; k++) {
        var ds = spot(4000, 8000, { pad: 500 });
        if (!ds) continue;
        var dev = add(new T.Mesh(devGeo, devMat));
        dev.position.set(ds.x, ds.y - GROUND, ds.z); dev.frustumCulled = false;
        (function (m, x0, ph) {
          anims.push(function (t) { m.position.x = x0 + Math.sin(t * 0.07 + ph) * 160; m.rotation.y = t * 0.5 + ph; });
        })(dev, ds.x, rnd() * TAU);
      }
      anims.push(function (t) { streakTex.offset.x = fract(t * 0.15); });
    }

    /* ================= RUINED TOWERS: instanced boxes, lit windows, neon, searchlights ================= */
    var towers = [];
    for (k = 0; k < 10; k++) {
      var tsp = spot(3000, 8000, { pad: 120 });
      if (!tsp) continue;
      towers.push({ x: tsp.x, z: tsp.z, gy: tsp.y - GROUND, w: 70 + rnd() * 60, d: 70 + rnd() * 60, h: 420 + rnd() * 400, ry: rnd() * TAU });
    }
    if (towers.length) {
      var tMat = mat(new T.MeshLambertMaterial({ color: 0x4d3121 }));
      var tIm = new T.InstancedMesh(boxGeo, tMat, towers.length); tIm.frustumCulled = false;
      towers.forEach(function (tw, n) {
        dummy.position.set(tw.x, tw.gy + tw.h / 2, tw.z); dummy.rotation.set(0, tw.ry, 0); dummy.scale.set(tw.w, tw.h, tw.d);
        dummy.updateMatrix(); tIm.setMatrixAt(n, dummy.matrix);
      });
      tIm.instanceMatrix.needsUpdate = true; add(tIm);

      /* windows: two faces per tower, instanced quads with per-instance colour flicker */
      var wins = [];
      towers.forEach(function (tw) {
        [1, -1].forEach(function (face) {
          var cols = Math.max(1, Math.floor(tw.w / 36)), rows = Math.max(2, Math.floor(tw.h / 80));
          var cs = Math.cos(tw.ry), sn = Math.sin(tw.ry), c2, r2;
          for (c2 = 0; c2 < cols; c2++) for (r2 = 0; r2 < rows; r2++) {
            var lx = -tw.w / 2 + (c2 + 0.5) * tw.w / cols, ly = -tw.h / 2 + (r2 + 0.5) * tw.h / rows, lz = face * (tw.d / 2 + 1);
            wins.push({ x: tw.x + lx * cs + lz * sn, y: tw.gy + tw.h / 2 + ly, z: tw.z - lx * sn + lz * cs, ry: tw.ry + (face > 0 ? 0 : PI) });
          }
        });
      });
      if (wins.length) {
        var wMat = mat(new T.MeshBasicMaterial({ color: 0xffffff, fog: false, side: T.DoubleSide }));
        var wIm = new T.InstancedMesh(planeGeo, wMat, wins.length); wIm.frustumCulled = false;
        wins.forEach(function (w2, n) {
          dummy.position.set(w2.x, w2.y, w2.z); dummy.rotation.set(0, w2.ry, 0); dummy.scale.set(13, 18, 1);
          dummy.updateMatrix(); wIm.setMatrixAt(n, dummy.matrix);
          wIm.setColorAt(n, tc.setRGB(0.04, 0.025, 0.012));
        });
        wIm.instanceMatrix.needsUpdate = true; wIm.instanceColor.needsUpdate = true; add(wIm);
        var wCount = wins.length;
        anims.push(function (t) {
          var kk = Math.floor(t * 0.4), n;
          for (n = 0; n < wCount; n++) {
            var hh = fract(Math.sin(n * 12.9898 + kk * 78.233) * 43758.5453);
            var on = hh > 0.3 ? 0.55 + 0.45 * Math.sin(t * 0.9 + n * 1.3) : 0.04;
            if (hh > 0.96) on = 1;
            wIm.setColorAt(n, tc.setRGB(on, on * 0.66, on * 0.3));
          }
          wIm.instanceColor.needsUpdate = true;
        });
      }

      /* neon pulse on two tower faces */
      var neonTex = canvasTex(768, 192, neonDraw, true);
      if (neonTex) {
        [0, 3].forEach(function (ti, n) {
          var tw = towers[ti]; if (!tw) return;
          var cs = Math.cos(tw.ry), sn = Math.sin(tw.ry), lz = tw.d / 2 + 2, ly = -tw.h / 2 + tw.h * 0.66;
          var nm = mat(new T.MeshBasicMaterial({ map: neonTex, transparent: true, depthWrite: false, fog: false }));
          var sign = add(new T.Mesh(planeGeo, nm));
          sign.position.set(tw.x + lz * sn, tw.gy + tw.h / 2 + ly, tw.z + lz * cs);
          sign.rotation.y = tw.ry; sign.scale.set(200, 50, 1); sign.frustumCulled = false;
          var ph = n * 2.1;
          anims.push(function (t) { nm.opacity = 0.5 + 0.5 * (0.5 + 0.5 * Math.sin(t * 1.4 + ph)); });
        });
      }

      /* two slow searchlights: tilt stays under 0.16 rad, so the beam never reaches the run */
      var beamGeo = geo(new T.CylinderGeometry(30, 1300, 9000, 14, 1, true));
      beamGeo.translate(0, 4500, 0);
      var beamMat = mat(new T.MeshBasicMaterial({ color: 0xfff0cc, transparent: true, opacity: 0.1, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false }));
      [1, 4].forEach(function (ti, n) {
        var tw = towers[ti]; if (!tw) return;
        var pivot = new T.Group();
        pivot.position.set(tw.x, tw.gy + tw.h + 10, tw.z);
        pivot.add(new T.Mesh(beamGeo, beamMat));
        add(pivot);
        var ph2 = n * 3.3 + rnd();
        anims.push(function (t) { pivot.rotation.set(0.16 * Math.sin(t * 0.13 + ph2), 0, 0.16 * Math.cos(t * 0.09 + ph2)); });
      });
    }

    /* ================= EMBERS: one Points object rising off camp fires (lateral, not over the run) ================= */
    var anch = [];
    for (k = 0; k < 6; k++) {
      var fs = spot(2900, 3600, {});
      if (fs) anch.push({ x: fs.x, y: fs.y - GROUND + 40, z: fs.z });
    }
    if (anch.length) {
      var E = 240, A = anch.length;
      var pos = new Float32Array(E * 3), col = new Float32Array(E * 3), bc = new Float32Array(E * 3);
      var ph3 = new Float32Array(E), ox = new Float32Array(E), oz = new Float32Array(E);
      var pal = [[1, 0.6, 0.2], [1, 0.82, 0.4], [1, 0.42, 0.12]];
      for (q = 0; q < E; q++) {
        ph3[q] = rnd(); ox[q] = (rnd() - 0.5) * 280; oz[q] = (rnd() - 0.5) * 280;
        var pc = pal[q % 3]; bc[q * 3] = pc[0]; bc[q * 3 + 1] = pc[1]; bc[q * 3 + 2] = pc[2];
      }
      var eg = geo(new T.BufferGeometry());
      var posAttr = new T.BufferAttribute(pos, 3), colAttr = new T.BufferAttribute(col, 3);
      if (posAttr.setUsage && T.DynamicDrawUsage) { posAttr.setUsage(T.DynamicDrawUsage); colAttr.setUsage(T.DynamicDrawUsage); }
      eg.setAttribute('position', posAttr); eg.setAttribute('color', colAttr);
      var emberTex = canvasTex(64, 64, glowDraw, true);
      var em = mat(new T.PointsMaterial({ size: 26, map: emberTex, vertexColors: true, transparent: true, opacity: 0.95, depthWrite: false, blending: T.AdditiveBlending, sizeAttenuation: true, fog: false }));
      var pts = new T.Points(eg, em); pts.frustumCulled = false;
      add(pts);
      anims.push(function (t) {
        for (var n = 0; n < E; n++) {
          var a = anch[n % A], s = fract(t * 0.06 + ph3[n]), sw = Math.sin(t * 0.8 + n * 1.7) * 40 * s;
          pos[n * 3] = a.x + ox[n] + sw;
          pos[n * 3 + 1] = a.y + s * 1100;
          pos[n * 3 + 2] = a.z + oz[n] + Math.cos(t * 0.6 + n * 0.7) * 40 * s;
          var f = (1 - s) * Math.min(1, s * 8);
          col[n * 3] = bc[n * 3] * f; col[n * 3 + 1] = bc[n * 3 + 1] * f; col[n * 3 + 2] = bc[n * 3 + 2] * f;
        }
        posAttr.needsUpdate = true; colAttr.needsUpdate = true;
      });
    }

    /* one shared animation hook: runs every registered callback, does nothing after dispose */
    ctx.addAnimated(function (t) {
      if (!alive) return;
      for (var n = 0; n < anims.length; n++) anims[n](t);
    });

    return function () {
      alive = false;
      anims.length = 0;
      objs.forEach(function (o) { if (o.parent) o.parent.remove(o); if (o.isInstancedMesh && o.dispose) o.dispose(); });
      objs.length = 0;
      made.geo.forEach(function (g) { try { g.dispose(); } catch (e) {} });
      made.mat.forEach(function (m) { try { m.dispose(); } catch (e) {} });
      made.tex.forEach(function (t) { try { t.dispose(); } catch (e) {} });
      made.geo.length = 0; made.mat.length = 0; made.tex.length = 0;
    };
  }
})();
