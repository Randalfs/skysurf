/* GRAND CHESSBOARD - detail layer 8: atmosphere & lighting. Wraps 'chess' (load after theme_chess_l3.js).
   Ivory-to-slate sky, warm dramatic-but-bright sun, IBL/tone/post tuning, volumetric light shafts, floating dust
   motes, distant ivory/ebony pawns drifting in slow orbits, and a soft checkered cloud-mist layer low over the floor.
   Track safety: everything sits >= 3600 units (XZ) from EVERY path point; mist is below path y-600. Fully disposed. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'chess') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('chess l8', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var PAWN = [[0, 0], [0.95, 0], [1.0, 0.12], [0.9, 0.3], [0.55, 0.45], [0.38, 0.9], [0.3, 1.3], [0.62, 1.4], [0.62, 1.5], [0.3, 1.62], [0.42, 1.95], [0.4, 2.2], [0.22, 2.45], [0, 2.5]];
  var PAWN_H = 2.5;

  function build(ctx) {
    var T = ctx.THREE || window.THREE, path = ctx.path || [], NP = path.length;
    if (!T || NP < 8) return null;
    var PI = Math.PI, TAU = PI * 2, up = new T.Vector3(0, 1, 0), rnd = ctx.rnd || Math.random, k;
    var PX = new Float64Array(NP), PY = new Float64Array(NP), PZ = new Float64Array(NP);
    for (i = 0; i < NP; i++) { PX[i] = path[i].p[0]; PY[i] = path[i].p[1]; PZ[i] = path[i].p[2]; }
    var objs = [], disp = [], live = true;
    function keep(o) { disp.push(o); return o; }
    function add(o) { objs.push(o); ctx.add(o); return o; }
    function clearOf(x, z, R) {
      var R2 = R * R;
      for (var s = 0; s < NP; s++) { var dx = x - PX[s], dz = z - PZ[s]; if (dx * dx + dz * dz < R2) return false; }
      return true;
    }
    function nearest(x, z) {
      var best = 0, bd = 1e30;
      for (var s = 0; s < NP; s++) { var dx = x - PX[s], dz = z - PZ[s], d = dx * dx + dz * dz; if (d < bd) { bd = d; best = s; } }
      return best;
    }
    function pickSpot(minR, maxR, R) {
      for (var tr = 0; tr < 80; tr++) {
        var pi = (rnd() * NP) | 0, a = rnd() * TAU, d = minR + rnd() * (maxR - minR);
        var x = PX[pi] + Math.cos(a) * d, z = PZ[pi] + Math.sin(a) * d;
        if (clearOf(x, z, R)) return { x: x, z: z };
      }
      return null;
    }
    function canvasTex(draw, w, h) {
      try {
        var c = document.createElement('canvas'); c.width = w; c.height = h;
        var g = c.getContext('2d'); if (!g) return null;
        draw(g, w, h);
        var tx = keep(new T.CanvasTexture(c)); tx.colorSpace = T.SRGBColorSpace; return tx;
      } catch (e) { return null; }
    }

    /* ---------- look: ivory horizon rising into slate blue, warm low-ish sun, rich IBL ---------- */
    ctx.setSky([0.30, 0.42, 0.66], [0.80, 0.84, 0.90], [0.98, 0.95, 0.88], 1.25);
    ctx.setLights({ hemi: 0.95, sun: 2.35, sunColor: 0xffe8c4, hemiSky: 0xcfdcf2, hemiGround: 0xd9ccb2 });
    ctx.setEnv(1.35);
    ctx.setTone(1.08, 'aces');
    ctx.setPost({ bloom: 0.3, bloomThreshold: 0.88, saturation: 1.08, contrast: 1.12, exposure: 1.08, vignette: 0.14, rays: 0.42 });
    ctx.setGodRays(0.42, [1, 0.9, 0.72]);
    if (ctx.fog) { ctx.fog.near = 3500; ctx.fog.far = 30000; }

    /* ---------- textures ---------- */
    var moteTex = canvasTex(function (g, w, h) {
      var gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      gr.addColorStop(0, 'rgba(255,252,240,1)'); gr.addColorStop(0.3, 'rgba(255,244,214,0.55)'); gr.addColorStop(1, 'rgba(255,236,190,0)');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
    }, 64, 64);
    var shaftTex = canvasTex(function (g, w, h) {
      var im = g.createImageData(w, h), d = im.data;
      for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
        var u = Math.max(0, 1 - Math.abs(x / (w - 1) - 0.5) * 2), v = Math.sin(PI * y / (h - 1));
        var streak = 0.75 + 0.25 * Math.sin(x * 0.9) * Math.sin(x * 0.31 + 1.3);
        var f = Math.pow(u, 1.8) * Math.pow(Math.max(v, 0), 0.8) * streak, o = (y * w + x) * 4;
        d[o] = 255 * f; d[o + 1] = 232 * f; d[o + 2] = 178 * f; d[o + 3] = 255;
      }
      g.putImageData(im, 0, 0);
    }, 64, 256);
    var mistTex = canvasTex(function (g, w, h) {
      var n = 8, cw = w / n, x, y;
      for (y = 0; y < n; y++) for (x = 0; x < n; x++) {
        g.fillStyle = ((x + y) & 1) ? 'rgba(236,240,250,0.95)' : 'rgba(255,252,244,0.95)';
        g.fillRect(x * cw, y * cw, cw, cw);
      }
      /* soften: radial alpha mask so the patch fades to nothing at its rim */
      g.globalCompositeOperation = 'destination-in';
      var gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      gr.addColorStop(0, 'rgba(0,0,0,0.85)'); gr.addColorStop(0.55, 'rgba(0,0,0,0.5)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.globalCompositeOperation = 'source-over';
    }, 128, 128);

    /* ---------- 1. light shafts: tall additive planes, slow sway ---------- */
    var shaftGeo = keep(new T.PlaneGeometry(1000, 5200));
    var shaftMat = keep(new T.MeshBasicMaterial({ map: shaftTex, color: 0xffffff, transparent: true, opacity: 0.3, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: true }));
    var shafts = [];
    for (k = 0; k < 7; k++) {
      var sh = pickSpot(4000, 9000, 3800); if (!sh) continue;
      shafts.push({ x: sh.x, y: PY[nearest(sh.x, sh.z)] + 200, z: sh.z, yaw: rnd() * TAU, ph: rnd() * TAU, sc: 0.8 + rnd() * 0.7 });
    }
    var NSH = shafts.length, shaftIM = null;
    if (NSH && shaftTex) {
      shaftIM = add(new T.InstancedMesh(shaftGeo, shaftMat, NSH));
      shaftIM.frustumCulled = false;
      var sp = new T.Vector3(), sq = new T.Quaternion(), ss = new T.Vector3(), sm = new T.Matrix4(), eu = new T.Euler();
      var shaftsSet = function (t) {
        if (!live) return;
        for (var n = 0; n < NSH; n++) {
          var b = shafts[n];
          sp.set(b.x, b.y, b.z);
          eu.set(0.22, b.yaw + 0.06 * Math.sin(t * 0.15 + b.ph), 0.05 * Math.sin(t * 0.2 + b.ph));
          sq.setFromEuler(eu);
          ss.set(b.sc * (1 + 0.08 * Math.sin(t * 0.35 + b.ph)), 1, 1);
          sm.compose(sp, sq, ss);
          shaftIM.setMatrixAt(n, sm);
        }
        shaftIM.instanceMatrix.needsUpdate = true;
      };
      shaftsSet(0);
      ctx.addAnimated(shaftsSet);
    }

    /* ---------- 2. dust motes drifting in the light ---------- */
    var NM = 260, mBase = new Float32Array(NM * 3), mPos = new Float32Array(NM * 3), mPh = new Float32Array(NM), made = 0;
    var cl = [];
    for (k = 0; k < 8; k++) { var c0 = pickSpot(3800, 9000, 3800); if (c0) cl.push({ x: c0.x, y: PY[nearest(c0.x, c0.z)] + 300, z: c0.z }); }
    for (k = 0; k < NM * 6 && made < NM && cl.length; k++) {
      var cc = cl[(rnd() * cl.length) | 0], rr = rnd() * 1400, aa = rnd() * TAU;
      var px = cc.x + Math.cos(aa) * rr, pz = cc.z + Math.sin(aa) * rr, py = cc.y + (rnd() - 0.3) * 2200;
      if (!clearOf(px, pz, 3600)) continue;
      mBase[made * 3] = px; mBase[made * 3 + 1] = py; mBase[made * 3 + 2] = pz; mPh[made] = rnd() * TAU; made++;
    }
    for (k = made; k < NM; k++) mBase[k * 3 + 1] = -1e6;
    mPos.set(mBase);
    if (made && moteTex) {
      var mGeo = keep(new T.BufferGeometry());
      mGeo.setAttribute('position', new T.BufferAttribute(mPos, 3));
      var mMat = keep(new T.PointsMaterial({ map: moteTex, color: 0xfff1d0, size: 70, sizeAttenuation: true, transparent: true, opacity: 0.8, depthWrite: false, blending: T.AdditiveBlending }));
      var pts = new T.Points(mGeo, mMat); pts.frustumCulled = false; add(pts);
      ctx.addAnimated(function (t) {
        if (!live) return;
        for (var n = 0; n < made; n++) {
          var o = n * 3, ph = mPh[n];
          mPos[o] = mBase[o] + Math.sin(t * 0.22 + ph) * 220 + t * 0;
          mPos[o + 1] = mBase[o + 1] + Math.sin(t * 0.31 + ph * 1.7) * 160;
          mPos[o + 2] = mBase[o + 2] + Math.cos(t * 0.19 + ph * 0.8) * 220;
        }
        mGeo.attributes.position.needsUpdate = true;
      });
    }

    /* ---------- 3. distant drifting pawns in slow orbits (ivory and ebony, glossy) ---------- */
    var pawnGeo = keep(new T.LatheGeometry(PAWN.map(function (p) { return new T.Vector2(p[0], p[1]); }), 24));
    var ivMat = keep(new T.MeshStandardMaterial({ color: 0xf3ead8, roughness: 0.32, metalness: 0.05 }));
    var ebMat = keep(new T.MeshStandardMaterial({ color: 0x24262e, roughness: 0.22, metalness: 0.2 }));
    var pawns = [], PERSIDE = 9;
    for (k = 0; k < PERSIDE * 2; k++) {
      var fc = pickSpot(7000, 14000, 5500); if (!fc) continue;
      pawns.push({ cx: fc.x, cz: fc.z, cy: PY[nearest(fc.x, fc.z)] + 800 + rnd() * 2200, R: 500 + rnd() * 700, a0: rnd() * TAU, w: (rnd() < 0.5 ? -1 : 1) * (0.05 + rnd() * 0.06), ph: rnd() * TAU, s: 160 + rnd() * 120, white: k & 1, tilt: (rnd() - 0.5) * 0.5 });
    }
    var pIv = pawns.filter(function (p) { return p.white; }), pEb = pawns.filter(function (p) { return !p.white; });
    function pawnSet(arr, mat) {
      if (!arr.length) return;
      var im = add(new T.InstancedMesh(pawnGeo, mat, arr.length)); im.frustumCulled = false;
      var P = new T.Vector3(), Q = new T.Quaternion(), S = new T.Vector3(), M = new T.Matrix4(), E = new T.Euler();
      var f = function (t) {
        if (!live) return;
        for (var n = 0; n < arr.length; n++) {
          var p = arr[n], a = p.a0 + p.w * t;
          P.set(p.cx + Math.cos(a) * p.R, p.cy + Math.sin(t * 0.4 + p.ph) * 120, p.cz + Math.sin(a) * p.R);
          E.set(p.tilt + 0.15 * Math.sin(t * 0.3 + p.ph), t * 0.25 + p.ph, 0.15 * Math.cos(t * 0.27 + p.ph));
          Q.setFromEuler(E); S.set(p.s, p.s, p.s);
          M.compose(P, Q, S); im.setMatrixAt(n, M);
        }
        im.instanceMatrix.needsUpdate = true;
      };
      f(0); ctx.addAnimated(f);
    }
    pawnSet(pIv, ivMat); pawnSet(pEb, ebMat);

    /* ---------- 4. checkered mist patches hovering just above the floor, far off to the sides ---------- */
    if (mistTex) {
      var mistGeo = keep(new T.PlaneGeometry(1, 1)); mistGeo.rotateX(-PI / 2);
      var mistMat = keep(new T.MeshBasicMaterial({ map: mistTex, transparent: true, opacity: 0.5, depthWrite: false, fog: true, side: T.DoubleSide }));
      var mist = [];
      for (k = 0; k < 18; k++) {
        var msz = 4000 + rnd() * 4500, ms = pickSpot(5000, 18000, msz * 0.7072 + 3300); if (!ms) continue;
        mist.push({ x: ms.x, y: PY[nearest(ms.x, ms.z)] - 1900, z: ms.z, s: msz, yaw: rnd() * TAU, ph: rnd() * TAU });
      }
      if (mist.length) {
        var mistIM = add(new T.InstancedMesh(mistGeo, mistMat, mist.length)); mistIM.frustumCulled = false;
        var mp = new T.Vector3(), mq = new T.Quaternion(), msc = new T.Vector3(), mm = new T.Matrix4();
        var mistSet = function (t) {
          if (!live) return;
          for (var n = 0; n < mist.length; n++) {
            var b = mist[n];
            mp.set(b.x + Math.sin(t * 0.05 + b.ph) * 500, b.y, b.z + Math.cos(t * 0.04 + b.ph) * 500);
            mq.setFromAxisAngle(up, b.yaw + t * 0.01); msc.set(b.s, 1, b.s);
            mm.compose(mp, mq, msc); mistIM.setMatrixAt(n, mm);
          }
          mistIM.instanceMatrix.needsUpdate = true;
        };
        mistSet(0); ctx.addAnimated(mistSet);
      }
    }

    return function () {
      live = false;
      objs.forEach(function (o) {
        if (o.parent) o.parent.remove(o);
        if (typeof o.dispose === 'function') { try { o.dispose(); } catch (e) {} }
      });
      objs.length = 0;
      disp.forEach(function (o) { try { o.dispose(); } catch (e) {} });
      disp.length = 0;
    };
  }
})();
