/* GLOWING CAVERN - detail layer 3: atmosphere, light and motion. Wraps the base theme 'glowcave' (theme_glowcave.js).
   Adds, without touching lighting, tone or post:
   - distant rock spires far out on both sides, in a tint close to the fog so they fade into the cave haze (aerial perspective)
   - four skylight light shafts (additive, slow opacity breathing), each with a soft light pool on the floor and a glow disc at the opening
   - a flock of 30 small bird silhouettes circling three skylight shafts, one InstancedMesh, updated in place
   - one Points system: warm and teal dust drifting inside the shafts plus sparkles over the floor; the drift is done on the CPU
     into a preallocated buffer (no per-frame allocations)
   Layout: everything sits at least 2500 units sideways of the course (shaft and flock centres at least 3700 out), nothing hangs
   over the flight corridor, heights are relative to the nearby path point. No shadows, no rain, no darkening.
   Budget: 5 draw calls, no pack of its own. */
(function () {
  'use strict';
  var PI = Math.PI, DROP = 1600, HW = 16000;

  var list = window.ThemePack || []; var base = null;
  for (var i = 0; i < list.length; i++) if (list[i].id === 'glowcave') base = list[i];
  if (!base) return; var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx); var d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('glowcave l3', e); }
    return function () { try { if (typeof d1 === 'function') d1(); } catch (e) {} try { if (typeof d2 === 'function') d2(); } catch (e) {} };
  };

  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  /* same floor rule as the base theme: the ground sits DROP under the run and sinks a little toward the far edges */
  function groundY(pt, L) { return pt.p[1] - DROP - Math.min(1, Math.abs(L) / HW) * 600; }

  /* uniform grid over the course points: is (x,z) at least `need` units (xz) from every track point? */
  function makeClear(AR) {
    var C = 2700, map = new Map(), i;
    function key(ix, iz) { return ix * 100003 + iz; }
    for (i = 0; i < AR.length; i++) {
      var p = AR[i].p, k = key(Math.floor(p[0] / C), Math.floor(p[2] / C)), a = map.get(k);
      if (!a) map.set(k, a = []);
      a.push(p[0], p[2]);
    }
    return function (x, z, need) {
      var r = Math.ceil(need / C), ix = Math.floor(x / C), iz = Math.floor(z / C), n2 = need * need, a, b, j, arr, dx, dz;
      for (a = -r; a <= r; a++) for (b = -r; b <= r; b++) {
        arr = map.get(key(ix + a, iz + b)); if (!arr) continue;
        for (j = 0; j < arr.length; j += 2) { dx = arr[j] - x; dz = arr[j + 1] - z; if (dx * dx + dz * dz < n2) return false; }
      }
      return true;
    };
  }
  /* random site on one side of the course at lateral distance in [lo,hi]; returns null if no clear spot in 12 tries */
  function site(AR, rnd, clear, lo, hi, need) {
    for (var t = 0; t < 12; t++) {
      var pt = AR[Math.floor(rnd() * AR.length)], side = rnd() < 0.5 ? -1 : 1, L = side * (lo + rnd() * (hi - lo));
      var x = pt.p[0] + pt.r[0] * L, z = pt.p[2] + pt.r[2] * L;
      if (clear(x, z, need)) return { x: x, z: z, pt: pt, L: L, y: groundY(pt, L) };
    }
    return null;
  }
  function glowCanvas() {
    try {
      var c = document.createElement('canvas'); c.width = 64; c.height = 64; var g = c.getContext('2d'); if (!g) return null;
      var rg = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      rg.addColorStop(0, 'rgba(255,255,255,1)'); rg.addColorStop(0.35, 'rgba(255,255,255,0.45)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = rg; g.fillRect(0, 0, 64, 64);
      return c;
    } catch (e) { return null; }
  }

  function build(ctx) {
    var T = ctx.THREE || window.THREE, AR = ctx.path || [], disposables = [], root = new T.Group(), rnd = prng(4242), i, j, k, s;
    if (AR.length <= 4) return null;
    function keep(o) { disposables.push(o); return o; }
    var clear = makeClear(AR);

    /* one shared matrix helper: a = [x, y, z, rx, ry, rz, sx, sy, sz], Euler order YXZ (heading first, then pitch, then roll) */
    var Mx = new T.Matrix4(), Pv = new T.Vector3(), Qv = new T.Quaternion(), Sv = new T.Vector3(), Ev = new T.Euler();
    function setInst(im, idx, a) {
      Pv.set(a[0], a[1], a[2]); Ev.set(a[3] || 0, a[4] || 0, a[5] || 0, 'YXZ'); Qv.setFromEuler(Ev); Sv.set(a[6], a[7], a[8]);
      Mx.compose(Pv, Qv, Sv); im.setMatrixAt(idx, Mx);
    }
    function instMesh(geo, mat, list) {
      var im = keep(new T.InstancedMesh(geo, mat, Math.max(1, list.length)));
      for (var q = 0; q < list.length; q++) setInst(im, q, list[q]);
      im.count = list.length;
      im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); im.castShadow = false; im.receiveShadow = false;
      root.add(im);
      return im;
    }

    /* ---------- 1. distant spires: a fog-tinted silhouette band on both sides, far beyond the wall rock */
    var spG = keep(new T.CylinderGeometry(0.12, 1, 1, 7, 4, false)); spG.translate(0, 0.5, 0);
    var spM = keep(new T.MeshBasicMaterial({ color: 0x557f7b, fog: true }));
    var spL = [], h, w;
    for (i = 0; i < 60; i++) {
      s = site(AR, rnd, clear, 11000, 15500, 11000); if (!s) continue;
      h = 1200 + rnd() * 2000; w = h * 0.3;
      spL.push([s.x, s.y, s.z, 0, rnd() * PI * 2, 0, w, h, w]);
    }
    if (spL.length) instMesh(spG, spM, spL);

    /* ---------- 2. skylight shafts: four soft columns of light down to the floor, with a light pool and an opening glow */
    var shG = keep(new T.CylinderGeometry(0.3, 1, 1, 20, 1, true)); shG.translate(0, 0.5, 0);
    var shM = keep(new T.MeshBasicMaterial({ color: 0xfff0c8, transparent: true, opacity: 0.08, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }));
    var shafts = [];
    for (i = 0; i < 4; i++) {
      s = site(AR, rnd, clear, 3700, 8000, 3700); if (!s) continue;
      var top = s.pt.p[1] + 4200;
      shafts.push({ x: s.x, z: s.z, g: s.y, top: top, H: top - s.y });
    }
    var shList = [], discList = [];
    for (k = 0; k < shafts.length; k++) {
      var sh = shafts[k];
      shList.push([sh.x, sh.g, sh.z, 0, rnd() * PI * 2, 0.05, 1000, sh.H, 1000]);
      discList.push([sh.x, sh.top - 40, sh.z, PI / 2, 0, 0, 1400, 1400, 1400]);   /* opening glow, facing down */
      discList.push([sh.x, sh.g + 14, sh.z, -PI / 2, 0, 0, 2200, 2200, 2200]);    /* light pool on the floor, facing up */
    }
    if (shList.length) instMesh(shG, shM, shList);
    var glowC = glowCanvas(), glowT = glowC ? keep(new T.CanvasTexture(glowC)) : null;
    var plG = keep(new T.PlaneGeometry(1, 1));
    var glowM = keep(new T.MeshBasicMaterial({ map: glowT, color: 0xfff0c8, transparent: true, opacity: 0.45, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }));
    if (discList.length) instMesh(plG, glowM, discList);

    /* ---------- 3. bird flocks: three circles of ten silhouettes high above the floor, well clear of the course */
    var bG = keep(new T.BufferGeometry());
    bG.setAttribute('position', new T.Float32BufferAttribute([
      46, 0, 0, -42, 0, 35, -18, 0, 0,
      46, 0, 0, -18, 0, 0, -42, 0, -35
    ], 3));
    var bM = keep(new T.MeshBasicMaterial({ color: 0x5a7d78, side: T.DoubleSide, fog: true }));
    var birds = [], flocks = 0;
    for (k = 0; k < 3; k++) {
      s = site(AR, rnd, clear, 4000, 7500, 4000); if (!s) continue;
      flocks++;
      for (j = 0; j < 10; j++) {
        birds.push({ cx: s.x, cz: s.z, cy: s.pt.p[1] + 3500, r: 400 + rnd() * 120, ph: rnd() * PI * 2, sp: 0.35 + rnd() * 0.3, dir: rnd() < 0.5 ? -1 : 1, bob: rnd() * 6 });
      }
    }
    var birdIM = null, birdRow = [0, 0, 0, 0, 0, 0, 1, 1, 1];
    if (birds.length) {
      birdIM = keep(new T.InstancedMesh(bG, bM, birds.length));
      birdIM.frustumCulled = false;
      root.add(birdIM);
      updateBirds(0);   /* place every bird before the first frame */
    }
    function updateBirds(t) {
      for (var b = 0; b < birds.length; b++) {
        var bd = birds[b], a = bd.ph + bd.sp * t * bd.dir;
        birdRow[0] = bd.cx + Math.cos(a) * bd.r;
        birdRow[1] = bd.cy + Math.sin(t * 0.7 + bd.ph) * 120 + bd.bob;
        birdRow[2] = bd.cz + Math.sin(a) * bd.r;
        birdRow[3] = 0.25 * Math.sin(t * 9 + bd.ph) * bd.dir;   /* wing bank */
        birdRow[4] = Math.atan2(-Math.cos(a) * bd.dir, -Math.sin(a) * bd.dir);   /* nose follows the circle */
        birdRow[5] = 0;
        setInst(birdIM, b, birdRow);
      }
      birdIM.instanceMatrix.needsUpdate = true;
    }

    /* ---------- 4. one Points system: dust inside the shafts, sparkles over the floor */
    var nSh = 35 * shafts.length, nGr = 200, NP = nSh + nGr, k2 = 0, P0 = new Float32Array(NP * 3), P = new Float32Array(NP * 3), Cc = new Float32Array(NP * 3), q, f, rr, an, col = [[1, 0.8, 0.5], [0.5, 1, 0.9], [1, 1, 1]];
    for (k = 0; k < shafts.length; k++) {
      var sx = shafts[k];
      for (j = 0; j < 35; j++) {
        f = rnd(); rr = (1000 - 700 * f) * 0.85 * Math.sqrt(rnd()); an = rnd() * PI * 2;
        q = k2 * 3; P0[q] = sx.x + Math.cos(an) * rr; P0[q + 1] = sx.g + f * sx.H; P0[q + 2] = sx.z + Math.sin(an) * rr;
        var cdust = col[(k2 * 7) % 3]; Cc[q] = cdust[0]; Cc[q + 1] = cdust[1]; Cc[q + 2] = cdust[2];
        k2++;
      }
    }
    for (j = 0; j < nGr; j++) {
      s = site(AR, rnd, clear, 2700, 8000, 2700); if (!s) continue;
      q = k2 * 3; P0[q] = s.x; P0[q + 1] = s.y + 40 + rnd() * 420; P0[q + 2] = s.z;
      var cg = col[(k2 * 5) % 3]; Cc[q] = cg[0]; Cc[q + 1] = cg[1]; Cc[q + 2] = cg[2];
      k2++;
    }
    var nPts = k2, pts = null, pAttr = null, ptsM = null;
    if (nPts > 0 && glowT) {
      P.set(P0);
      var pG = keep(new T.BufferGeometry());
      pAttr = new T.BufferAttribute(P, 3); pAttr.setUsage(T.DynamicDrawUsage);
      pG.setAttribute('position', pAttr);
      pG.setAttribute('color', new T.BufferAttribute(Cc, 3));
      pG.setDrawRange(0, nPts);
      ptsM = keep(new T.PointsMaterial({ map: glowT, vertexColors: true, size: 70, transparent: true, opacity: 0.7, depthWrite: false, blending: T.AdditiveBlending, sizeAttenuation: true, fog: false }));
      pts = new T.Points(pG, ptsM); pts.frustumCulled = false;
      root.add(pts);
    }

    ctx.add(root);

    /* ---------- motion: slow breathing shafts, bird circles, drifting dust; all in place, no allocations per frame */
    if (ctx.addAnimated) ctx.addAnimated(function (t) {
      shM.opacity = 0.075 + 0.02 * Math.sin(t * 0.4) + 0.008 * Math.sin(t * 0.93 + 1.3);
      glowM.opacity = 0.45 + 0.08 * Math.sin(t * 0.6);
      if (ptsM) ptsM.opacity = 0.6 + 0.2 * Math.sin(t * 2.1);
      if (pAttr) {
        for (var n = 0; n < nPts; n++) {
          var o = n * 3;
          P[o] = P0[o] + Math.sin(t * 0.3 + n) * 30;
          P[o + 1] = P0[o + 1] + Math.sin(t * 0.45 + n * 1.7) * (n < nSh ? 25 : 12);
          P[o + 2] = P0[o + 2] + Math.cos(t * 0.25 + n * 1.1) * 30;
        }
        pAttr.needsUpdate = true;
      }
      if (birdIM) updateBirds(t);
    });

    return function () {
      for (var z = 0; z < disposables.length; z++) { try { disposables[z].dispose(); } catch (e) {} }
      disposables.length = 0;
    };
  }
})();
