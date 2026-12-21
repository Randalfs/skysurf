/* ABYSSAL OVERGROWTH - detail layer 1: far skyline ring. Wraps the 'overgrowth' ThemePack apply (theme_overgrowth.js).
   Everything sits 13000+ units (horizontally, measured from the nearest course point to the footprint edge) away from
   the course, so nothing enters the flight space or sits between the camera and the track. Set pieces, in order:
   1. colossal fungi (14): teal-violet caps on tall stems, cyan/magenta glow rings under the caps.
   2. near seamount spires (up to 70): deformed, darkening towards the top, with glow specks around them.
   3. far seamount massifs (up to 50): lighter silhouettes further out.
   4. giant kelp towers (40): two crossed tapering ribbons per tower.
   5. glow specks: one Points object pulsing gently, cyan and magenta.
   6. distant light shafts (10): faint additive beams hanging towards the course.
   All materials use fog:false and colours pre-blended toward the fog colour. Placement uses a fixed LCG seed (9101),
   runs once per apply, and allocates nothing per frame. Roughly 8 draw calls. Teardown removes and disposes everything. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'overgrowth') base = list[i];
  if (!base || base.__ogL1 || typeof base.apply !== 'function') return;
  base.__ogL1 = 1;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('overgrowth l1', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var PI = Math.PI, TAU = 2 * Math.PI;
  var SEED = 9101, ZONE_MIN = 13000, ZONE_MAX = 22000, GAP = 300, RETRIES = 6, RETRY_STEP = 1200, LIFT_CAP = 12000;

  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function canvas(w, h) {
    try { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; } catch (e) { return null; }
  }
  /* writes a per-vertex grey (1 at the base, falling by k per unit height) into a 'color' attribute */
  function recolor(g, k, T) {
    var pa = g.attributes.position, n = pa.count, col = new Float32Array(n * 3), v, c;
    for (v = 0; v < n; v++) { c = 1 - k * pa.getY(v); col[v * 3] = c; col[v * 3 + 1] = c; col[v * 3 + 2] = c; }
    g.setAttribute('color', new T.BufferAttribute(col, 3));
  }

  function build(ctx) {
    var T = ctx.THREE || window.THREE, path = ctx.path;
    if (!T || !path || path.length < 8 || !ctx.add) return null;
    var NP = path.length, i, k, q;
    var PX = new Float64Array(NP), PY = new Float64Array(NP), PZ = new Float64Array(NP);
    var RX = new Float64Array(NP), RZ = new Float64Array(NP), minY = 1e18;
    for (i = 0; i < NP; i++) {
      PX[i] = path[i].p[0]; PY[i] = path[i].p[1]; PZ[i] = path[i].p[2];
      var rx = path[i].r ? path[i].r[0] : 1, rz = path[i].r ? path[i].r[2] : 0, rl = Math.sqrt(rx * rx + rz * rz) || 1;
      RX[i] = rx / rl; RZ[i] = rz / rl;
      if (PY[i] < minY) minY = PY[i];
    }
    var FLOOR_Y = minY - 2500, BASE_Y = FLOOR_Y - 200;
    var rnd = prng(SEED), dead = false;
    var F = (ctx.fog && ctx.fog.color) ? ctx.fog.color.clone() : new T.Color(0.05, 0.3, 0.3);
    var root = new T.Group();
    var geos = [], mats = [], texs = [], ims = [], objs = [], placed = [];
    var V = new T.Vector3(), S = new T.Vector3(), E = new T.Euler(), Q = new T.Quaternion(), M = new T.Matrix4();
    var ccA = new T.Color(0.25, 1.1, 0.9), ccB = new T.Color(1.2, 0.25, 0.9);

    function geo(g) { geos.push(g); return g; }
    function mat(o) { var m = new T.MeshBasicMaterial(o); mats.push(m); return m; }
    function slot(k, n) { return Math.min(NP - 1, Math.floor((k + rnd()) / n * NP)); }
    function scan(x, z) {
      var best = 1e18, bi = 0, dx, dz, d;
      for (q = 0; q < NP; q++) { dx = x - PX[q]; dz = z - PZ[q]; d = dx * dx + dz * dz; if (d < best) { best = d; bi = q; } }
      return { d: Math.sqrt(best), i: bi };
    }
    function clashes(x, z, R) {
      for (var n = 0; n < placed.length; n++) {
        var p = placed[n], dx = x - p.x, dz = z - p.z;
        if (Math.sqrt(dx * dx + dz * dz) < R + p.R + GAP) return true;
      }
      return false;
    }
    /* lateral placement from course point idx; retries push outward by RETRY_STEP. Zone rule re-checked on every try */
    function tryPlace(idx, side, lat0, R) {
      for (var t = 0; t <= RETRIES; t++) {
        var lat = lat0 + t * RETRY_STEP;
        var cx = PX[idx] + RX[idx] * side * lat, cz = PZ[idx] + RZ[idx] * side * lat;
        var s = scan(cx, cz);
        if (s.d - R < ZONE_MIN || s.d > ZONE_MAX) continue;
        if (clashes(cx, cz, R)) continue;
        placed.push({ x: cx, z: cz, R: R });
        return { x: cx, z: cz, i: s.i, d: s.d };
      }
      return null;
    }
    function inst(g, m, n) {
      var im = new T.InstancedMesh(g, m, n);
      im.castShadow = false; im.receiveShadow = false; im.frustumCulled = false;
      im.matrixAutoUpdate = false; im.updateMatrix();
      ims.push(im); objs.push(im); root.add(im);
      return im;
    }
    function setM(im, n, x, y, z, sx, sy, sz, yaw) {
      V.set(x, y, z); S.set(sx, sy, sz); E.set(0, yaw || 0, 0); Q.setFromEuler(E); M.compose(V, Q, S); im.setMatrixAt(n, M);
    }
    function done(im) { im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; }

    /* ---------- 1. colossal fungi ---------- */
    var fungi = [];
    for (k = 0; k < 14; k++) {
      var idx = slot(k, 14), side = (k % 2) ? 1 : -1, CR = 1500 + rnd() * 900, L = 14800 + rnd() * 1700;
      var p = tryPlace(idx, side, L + CR, CR);
      if (!p) continue;
      var capY = PY[p.i] + 0.40 * p.d + 1200 + rnd() * 1500;
      capY = Math.min(capY, PY[p.i] + LIFT_CAP - CR * 0.55);
      fungi.push({ x: p.x, z: p.z, CR: CR, capY: capY });
    }
    if (fungi.length) {
      var stemG = geo(new T.CylinderGeometry(0.5, 0.8, 1, 8, 1, true)); stemG.translate(0, 0.5, 0);
      var stemM = mat({ color: F.clone().multiplyScalar(0.62), side: T.DoubleSide, fog: false });
      var capG = geo(new T.SphereGeometry(1, 12, 6, 0, TAU, 0, PI / 2));
      var capM = mat({ color: F.clone().lerp(new T.Color(0x7a4dff), 0.35).multiplyScalar(0.8), side: T.DoubleSide, fog: false });
      var ringG = geo(new T.TorusGeometry(0.82, 0.05, 5, 20)); ringG.rotateX(PI / 2);
      var ringM = mat({ color: 0xffffff, transparent: true, opacity: 0.6, blending: T.AdditiveBlending, depthWrite: false, fog: false });
      var stemIM = inst(stemG, stemM, fungi.length), capIM = inst(capG, capM, fungi.length), ringIM = inst(ringG, ringM, fungi.length);
      for (k = 0; k < fungi.length; k++) {
        var fu = fungi[k];
        setM(stemIM, k, fu.x, BASE_Y, fu.z, fu.CR * 0.32, fu.capY - BASE_Y, fu.CR * 0.32, 0);
        setM(capIM, k, fu.x, fu.capY, fu.z, fu.CR, fu.CR * 0.55, fu.CR, 0);
        setM(ringIM, k, fu.x, fu.capY - 20, fu.z, fu.CR, fu.CR, fu.CR, 0);
        ringIM.setColorAt(k, (k % 2) ? ccB : ccA);
      }
      done(stemIM); done(capIM); done(ringIM);
    }

    /* ---------- 2. near seamount spires ---------- */
    var spires = [];
    for (k = 0; k < 70; k++) {
      idx = slot(k, 70); side = (k % 2) ? 1 : -1;
      var rad = 1300 + rnd() * 1000, RS = 1.3 * rad;
      p = tryPlace(idx, side, 13800 + rnd() * 2400 + RS, RS);
      if (!p) continue;
      var top = Math.min(PY[p.i] + 0.42 * p.d + rnd() * 2200, PY[p.i] + LIFT_CAP);
      spires.push({ x: p.x, z: p.z, rad: rad, base: BASE_Y, top: top, yaw: rnd() * TAU });
    }
    var spG = geo(new T.CylinderGeometry(0.3, 1, 1, 7, 5, true));
    spG.translate(0, 0.5, 0);
    (function deform() {
      var pa = spG.attributes.position, v, x, y, z, a, f;
      for (v = 0; v < pa.count; v++) {
        x = pa.getX(v); y = pa.getY(v); z = pa.getZ(v);
        a = Math.atan2(z, x);
        f = 1 + 0.18 * Math.sin(a * 3 + y * 7) + 0.10 * Math.sin(a * 5 - y * 11);
        pa.setXYZ(v, x * f, y, z * f);
      }
    })();
    recolor(spG, 0.45, T);
    var spM = mat({ color: F.clone(), vertexColors: true, side: T.DoubleSide, fog: false });
    var spIM = null;
    if (spires.length) {
      spIM = inst(spG, spM, spires.length);
      for (k = 0; k < spires.length; k++) {
        var sp = spires[k];
        setM(spIM, k, sp.x, sp.base, sp.z, sp.rad, sp.top - sp.base, sp.rad, sp.yaw);
      }
      done(spIM);
    }

    /* ---------- 3. far seamount massifs ---------- */
    var massifs = [];
    for (k = 0; k < 50; k++) {
      idx = slot(k, 50); side = (k % 2) ? 1 : -1;
      rad = 2200 + rnd() * 1600; RS = 1.3 * rad;
      p = tryPlace(idx, side, 18500 + rnd() * 2500, RS);
      if (!p) continue;
      top = Math.min(PY[p.i] + 0.47 * p.d + rnd() * 3000, PY[p.i] + LIFT_CAP);
      massifs.push({ x: p.x, z: p.z, rad: rad, top: top, yaw: rnd() * TAU });
    }
    if (massifs.length) {
      var maG = geo(spG.clone()); recolor(maG, 0.22, T);
      var maIM = inst(maG, spM, massifs.length);
      for (k = 0; k < massifs.length; k++) {
        var ma = massifs[k];
        setM(maIM, k, ma.x, BASE_Y, ma.z, ma.rad, ma.top - BASE_Y, ma.rad, ma.yaw);
      }
      done(maIM);
    }

    /* ---------- 4. giant kelp towers ---------- */
    var kelp = [];
    for (k = 0; k < 40; k++) {
      idx = slot(k, 40); side = (k % 2) ? 1 : -1;
      var w = 500 + rnd() * 400;
      p = tryPlace(idx, side, 13600 + rnd() * 3400 + w, w);
      if (!p) continue;
      kelp.push({ x: p.x, z: p.z, w: w, top: Math.min(PY[p.i] + 0.36 * p.d, PY[p.i] + LIFT_CAP), yaw: rnd() * TAU });
    }
    if (kelp.length) {
      var kpPos = [], kpIdx = [], rib, r, s2;
      for (rib = 0; rib < 2; rib++) for (r = 0; r <= 6; r++) {
        var t = r / 6, hw = 0.5 - 0.42 * t, sh = Math.sin(r * 0.9) * 0.25;
        for (s2 = -1; s2 <= 1; s2 += 2) {
          if (rib === 0) kpPos.push(sh + s2 * hw, t, 0); else kpPos.push(0, t, sh + s2 * hw);
        }
      }
      for (rib = 0; rib < 2; rib++) {
        var o = rib * 14;
        for (r = 0; r < 6; r++) {
          var ia = o + r * 2, ib = ia + 1, ic = o + (r + 1) * 2 + 1, id = o + (r + 1) * 2;
          kpIdx.push(ia, ib, ic, ia, ic, id);
        }
      }
      var kpG = new T.BufferGeometry();
      kpG.setAttribute('position', new T.Float32BufferAttribute(kpPos, 3));
      kpG.setIndex(kpIdx);
      geo(kpG);
      var kpM = mat({ color: F.clone().lerp(new T.Color(0x0b3b22), 0.5), side: T.DoubleSide, fog: false });
      var kpIM = inst(kpG, kpM, kelp.length);
      for (k = 0; k < kelp.length; k++) {
        var kp = kelp[k];
        setM(kpIM, k, kp.x, BASE_Y, kp.z, kp.w, kp.top - BASE_Y, kp.w, kp.yaw);
      }
      done(kpIM);
    }

    /* ---------- 6. distant light shafts (built before specks so the list order matches the brief) ---------- */
    var shafts = [];
    for (k = 0; k < 10; k++) {
      idx = slot(k, 10); side = (k % 2) ? 1 : -1;
      var sw = 1800 + rnd() * 1200;
      p = tryPlace(idx, side, 15000 + rnd() * 3500, sw / 2);
      if (!p) continue;
      var y0 = Math.min(PY[p.i] + 0.6 * p.d, PY[p.i] + LIFT_CAP), hgt = Math.min(14000, y0 - FLOOR_Y - 200);
      if (hgt < 3000) continue;
      shafts.push({ x: p.x, z: p.z, w: sw, y0: y0, h: hgt, yaw: Math.atan2(PX[p.i] - p.x, PZ[p.i] - p.z) });
    }

    /* ---------- 5. glow specks (on the near spires) ---------- */
    var specksMat = null, glowTex = null, shaftTex = null;
    var gc = canvas(64, 64), gctx = gc ? gc.getContext('2d') : null;
    if (gctx) {
      var gr = gctx.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      gctx.fillStyle = gr; gctx.fillRect(0, 0, 64, 64);
      glowTex = new T.CanvasTexture(gc); texs.push(glowTex);
    }
    if (spires.length && glowTex) {
      var NS = spires.length * 7, sPos = new Float32Array(NS * 3), sCol = new Float32Array(NS * 3), n = 0, j;
      for (k = 0; k < spires.length; k++) {
        var sq = spires[k];
        for (j = 0; j < 7; j++) {
          var a = rnd() * TAU, h = 0.35 + rnd() * 0.6, rr = sq.rad * (1 - 0.7 * h) * 1.08;
          sPos[n * 3] = sq.x + Math.cos(a) * rr;
          sPos[n * 3 + 1] = sq.base + h * (sq.top - sq.base);
          sPos[n * 3 + 2] = sq.z + Math.sin(a) * rr;
          if (rnd() < 0.7) { sCol[n * 3] = 0.3; sCol[n * 3 + 1] = 1.0; sCol[n * 3 + 2] = 0.85; }
          else { sCol[n * 3] = 1.0; sCol[n * 3 + 1] = 0.3; sCol[n * 3 + 2] = 0.85; }
          n++;
        }
      }
      var spG2 = geo(new T.BufferGeometry());
      spG2.setAttribute('position', new T.BufferAttribute(sPos, 3));
      spG2.setAttribute('color', new T.BufferAttribute(sCol, 3));
      specksMat = new T.PointsMaterial({ size: 520, sizeAttenuation: true, vertexColors: true, map: glowTex, transparent: true, opacity: 0.55, blending: T.AdditiveBlending, depthWrite: false, fog: false });
      mats.push(specksMat);
      var pts = new T.Points(spG2, specksMat);
      pts.frustumCulled = false; pts.matrixAutoUpdate = false; pts.updateMatrix();
      objs.push(pts); root.add(pts);
    }

    /* light shafts: 64x128 canvas, horizontal white ridge times a vertical fade at both ends */
    var shc = canvas(64, 128), shg = shc ? shc.getContext('2d') : null;
    if (shg && shafts.length) {
      var hg = shg.createLinearGradient(0, 0, 64, 0);
      hg.addColorStop(0, 'rgba(255,255,255,0)'); hg.addColorStop(0.5, 'rgba(255,255,255,1)'); hg.addColorStop(1, 'rgba(255,255,255,0)');
      shg.fillStyle = hg; shg.fillRect(0, 0, 64, 128);
      shg.globalCompositeOperation = 'destination-in';
      var vg = shg.createLinearGradient(0, 0, 0, 128);
      vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(0.5, 'rgba(0,0,0,1)'); vg.addColorStop(1, 'rgba(0,0,0,0)');
      shg.fillStyle = vg; shg.fillRect(0, 0, 64, 128);
      shaftTex = new T.CanvasTexture(shc); texs.push(shaftTex);
      var shG = geo(new T.PlaneGeometry(1, 1)); shG.translate(0, -0.5, 0);
      var shM = mat({ map: shaftTex, color: new T.Color(0.35, 1.0, 0.85), transparent: true, opacity: 0.10, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false });
      var shIM = inst(shG, shM, shafts.length);
      for (k = 0; k < shafts.length; k++) {
        var sh2 = shafts[k];
        setM(shIM, k, sh2.x, sh2.y0, sh2.z, sh2.w, sh2.h, 1, sh2.yaw);
      }
      done(shIM);
    }

    /* the one animation: a slow pulse on the glow specks, guarded by the dead flag */
    if (specksMat && typeof ctx.addAnimated === 'function') {
      ctx.addAnimated(function (t) { if (dead) return; specksMat.opacity = 0.45 + 0.15 * Math.sin(t * 0.8); });
    }

    ctx.add(root);

    return function () {
      if (dead) return;
      dead = true;
      try { if (root.parent) root.parent.remove(root); } catch (e) {}
      for (var a = 0; a < objs.length; a++) { try { root.remove(objs[a]); } catch (e) {} }
      for (var b = 0; b < ims.length; b++) { try { ims[b].dispose(); } catch (e) {} }
      for (var c = 0; c < geos.length; c++) { try { geos[c].dispose(); } catch (e) {} }
      for (var d = 0; d < mats.length; d++) { try { mats[d].dispose(); } catch (e) {} }
      for (var f = 0; f < texs.length; f++) { try { texs[f].dispose(); } catch (e) {} }
      objs.length = 0; ims.length = 0; geos.length = 0; mats.length = 0; texs.length = 0;
    };
  }
})();
