/* VALORANT - detail layer 4: high sky features far to the side of the course.
   Wraps the base 'valorant' theme (theme_valorant.js). The sky strip above the course is empty, so this layer adds
   three kinds of static set piece floating high and far out, on both sides of the track:
   A. halo gates: a glowing upright ring (radius 950, inner ring 560) around a dark hex core with six spokes,
   B. hex cloud shelves: three or four stacked flat hex slabs with a thin glow halo under the bottom slab,
   C. drone wings: nine drones in a V formation with glowing thrusters.
   Zone: horizontal distance 6500+ from every course point (6000 minimum plus the 1200 footprint), every part at least
   2600 units above the highest course point within 9000 units, and each piece at most 2400 tall and 1200 across.
   Nothing can sit between the camera and the track. Placement is deterministic (seed 8123), there is no per-frame work,
   no textures and no shadows. Five InstancedMesh draw calls, about 45k triangles at most (piece count is capped).
   The group is removed and every geometry, material and InstancedMesh created here is disposed on teardown. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'valorant') base = list[i];
  if (!base || base.__valL4) return;
  base.__valL4 = true;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('valorant l4', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var PI = Math.PI, TAU = PI * 2;
  var SEED = 8123, R = 1200, CLEAR = 6000, CLEAR_EDGE = 5300, GAP = 2600, JIT = 900, SCAN = 9000, SCAN2= SCAN * SCAN;
  var LATS = [6700, 7100], STEP = 11, MAX_PIECES = 64;
  /* linear RGB, same family as theme_valorant.js */
  var WH = [0.88, 0.94, 0.94], TL = [0.08, 0.50, 0.52], DK = [0.04, 0.10, 0.13], SL = [0.14, 0.22, 0.27];
  var CLOUD_B = [0.80, 0.95, 0.95], CLOUD_T = [0.50, 0.78, 0.80];
  /* HDR glow colours, they bloom */
  var GT = [0.5, 3.2, 3.0], GC = [3.0, 0.35, 0.7], GI = [0.25, 1.6, 1.5], GS = [0.3, 1.6, 1.6];
  var SLAB_R = [1100, 850, 600, 380];

  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  function build(ctx) {
    var T = ctx.THREE || window.THREE, PATH = ctx.path || [], PL = PATH.length;
    if (!T || PL < 20 || !ctx.add) return null;
    var rnd = prng(SEED);
    var o = new T.Object3D(), colC = new T.Color();
    var group = new T.Group(); group.matrixAutoUpdate = false;

    var solidMat = new T.MeshLambertMaterial({ color: 0xffffff, flatShading: true });
    var glowMat = new T.MeshBasicMaterial({ color: 0xffffff });
    var gHalo = new T.TorusGeometry(1, 0.03, 6, 48), gHex = new T.CylinderGeometry(1, 1, 1, 6);
    var gBox = new T.BoxGeometry(1, 1, 1), gOct = new T.OctahedronGeometry(1, 0);
    var B = { halo: [], hex: [], box: [], oct: [], gOct: [] }, ims = [];

    /* compose through one reused Object3D; returns a fresh matrix */
    function compose(x, y, z, rx, ry, rz, sx, sy, sz) {
      o.position.set(x, y, z); o.rotation.set(rx, ry, rz, 'YXZ'); o.scale.set(sx, sy, sz);
      o.updateMatrix(); return o.matrix.clone();
    }
    function mul(a, b) { return new T.Matrix4().multiplyMatrices(a, b); }
    function put(bucket, m, c) { bucket.push({ m: m, c: c }); }

    /* minimum horizontal distance to the course, and the highest course point within 9000 */
    function scan(x, z) {
      var best = 1e18, maxY = -1e18, near = false, q;
      for (q = 0; q < PL; q++) {
        var p = PATH[q].p, dx = x - p[0], dz = z - p[2], d = dx * dx + dz * dz;
        if (d < best) best = d;
        if (d < SCAN2 && p[1] > maxY) { maxY = p[1]; near = true; }
      }
      return { d: Math.sqrt(best), maxY: maxY, near: near };
    }
    /* unit horizontal forward vector of a path frame */
    function fwdOf(i) {
      var f = PATH[i].f, fx, fz, fl;
      if (f && typeof f[0] === 'number') { fx = f[0]; fz = f[2]; }
      else {
        var a = PATH[Math.max(0, i - 1)].p, b = PATH[Math.min(PL - 1, i + 1)].p;
        fx = b[0] - a[0]; fz = b[2] - a[2];
      }
      fl = Math.sqrt(fx * fx + fz * fz) || 1;
      return [fx / fl, fz / fl];
    }

    /* A. halo gate */
    function addGate(cx, hb, cz, gateIdx) {
      var tilt = (rnd() * 2 - 1) * 0.35, yaw = rnd() * TAU, cy = hb + 1200;
      var gM = compose(cx, cy, cz, tilt, yaw, 0, 1, 1, 1), ringCol = (gateIdx % 4 === 3) ? GC : GT, k6, a;
      put(B.halo, mul(gM, compose(0, 0, 0, 0, 0, 0, 950, 950, 950)), ringCol);
      put(B.halo, mul(gM, compose(0, 0, 0, 0, 0, 0, 560, 560, 560)), GI);
      for (k6 = 0; k6 < 6; k6++) {
        a = k6 * PI / 3;
        put(B.box, mul(gM, compose(Math.cos(a) * 310, Math.sin(a) * 310, 0, 0, 0, a, 620, 16, 16)), DK);
      }
      /* dark core, laid flat in the world, with a light plate on top and a teal plate below */
      var cyaw = rnd() * TAU;
      put(B.hex, compose(cx, cy, cz, 0, cyaw, 0, 300, 140, 300), SL);
      put(B.hex, compose(cx, cy + 85, cz, 0, cyaw, 0, 360, 30, 360), WH);
      put(B.hex, compose(cx, cy - 85, cz, 0, cyaw, 0, 360, 30, 360), TL);
    }

    /* B. hex cloud shelf with a glow halo under the bottom slab */
    function addShelf(cx, hb, cz) {
      var yaw = rnd() * TAU, n = 3 + (rnd() < 0.5 ? 1 : 0), j, r, ox, oz, L, f, maxL;
      put(B.halo, compose(cx, hb + 255, cz, PI / 2, 0, 0, 1000, 1000, 800), GS);
      for (j = 0; j < n; j++) {
        r = SLAB_R[j];
        ox = (rnd() * 2 - 1) * 160; oz = (rnd() * 2 - 1) * 160;
        /* keep the offset slab inside the 1200 footprint */
        L = Math.sqrt(ox * ox + oz * oz); maxL = R - r;
        if (L > maxL) { f = maxL / L; ox *= f; oz *= f; }
        put(B.hex, compose(cx + ox, hb + 300 + j * 150, cz + oz, 0, yaw + rnd() * 0.6, 0, r, 55, r * 0.8), j === 0 ? CLOUD_B : CLOUD_T);
      }
    }

    /* C. drone wing: lead drone at the front of a V, four pairs behind it, each with a glowing thruster */
    function addDrones(cx, hb, cz, fx, fz, rx, rz) {
      var yaw = Math.atan2(fx, fz), offs = [[0, 240]], i, u, v, x, y, z;
      for (i = 1; i <= 4; i++) { u = 200 * i; v = 240 - 120 * i; offs.push([u, v], [-u, v]); }
      for (i = 0; i < offs.length; i++) {
        u = offs[i][0]; v = offs[i][1];
        x = cx + rx * u + fx * v; z = cz + rz * u + fz * v; y = hb + 600 + rnd() * 800;
        put(B.oct, compose(x, y, z, 0, yaw, 0, 70, 26, 110), rnd() < 0.5 ? DK : SL);
        put(B.gOct, compose(x - fx * 80, y, z - fz * 80, 0, yaw, 0, 18, 18, 40), i === 0 ? GC : GT);
      }
    }

    /* placement: sample every 11th course point, try both sides at 6700 then 7100 */
    var found = [], i0, k = 0;
    for (i0 = 14; i0 <= PL - 10; i0 += STEP, k++) {
      var s = PATH[i0], side = (k % 2) ? -1 : 1, rx = s.r[0], rz = s.r[2], rl = Math.sqrt(rx * rx + rz * rz) || 1, c, hit = null;
      rx /= rl; rz /= rl;
      for (c = 0; c < 4 && !hit; c++) {
        var sd = c < 2 ? side : -side, L = LATS[c % 2];
        var cx = s.p[0] + rx * sd * L, cz = s.p[2] + rz * sd * L, sn = scan(cx, cz);
        if (sn.near && sn.d >= CLEAR && sn.d - R >= CLEAR_EDGE) {
          hit = { cx: cx, cz: cz, base: sn.maxY + GAP + rnd() * JIT, kind: k % 3, fi: i0 };
        }
      }
      if (hit) found.push(hit);
    }

    /* thin evenly along the course if there are too many; a stride that is a multiple of 3 would skip whole kinds */
    var stride = 1, pi, gateN = 0;
    if (found.length > MAX_PIECES) {
      stride = Math.ceil(found.length / MAX_PIECES);
      if (stride % 3 === 0) stride++;
    }
    for (pi = 0; pi < found.length; pi += stride) {
      var p = found[pi], fw = fwdOf(p.fi), fr = PATH[p.fi].r, frl = Math.sqrt(fr[0] * fr[0] + fr[2] * fr[2]) || 1;
      if (p.kind === 0) { addGate(p.cx, p.base, p.cz, gateN); gateN++; }
      else if (p.kind === 1) addShelf(p.cx, p.base, p.cz);
      else addDrones(p.cx, p.base, p.cz, fw[0], fw[1], fr[0] / frl, fr[2] / frl);
    }

    /* one InstancedMesh per (geometry, material) bucket */
    function flush(bucket, geo, mat) {
      if (!bucket.length) return;
      var im = new T.InstancedMesh(geo, mat, bucket.length), n, col;
      for (n = 0; n < bucket.length; n++) {
        im.setMatrixAt(n, bucket[n].m);
        col = bucket[n].c; colC.setRGB(col[0], col[1], col[2]); im.setColorAt(n, colC);
      }
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.computeBoundingSphere();
      im.castShadow = false; im.receiveShadow = false;
      im.matrixAutoUpdate = false;
      group.add(im); ims.push(im);
    }
    flush(B.halo, gHalo, glowMat);
    flush(B.hex, gHex, solidMat);
    flush(B.box, gBox, solidMat);
    flush(B.oct, gOct, solidMat);
    flush(B.gOct, gOct, glowMat);
    ctx.add(group);

    return function () {
      try { if (group.parent) group.parent.remove(group); } catch (e) {}
      var q;
      for (q = 0; q < ims.length; q++) { try { ims[q].dispose(); } catch (e) {} }
      try { gHalo.dispose(); gHex.dispose(); gBox.dispose(); gOct.dispose(); } catch (e) {}
      try { solidMat.dispose(); glowMat.dispose(); } catch (e) {}
      ims.length = 0;
    };
  }
})();
