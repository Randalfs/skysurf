/* MUSHROOM MOON - detail layer 1: far skyline behind the existing ridge ring. Wraps the base 'mushroommoon' theme
   (theme_mushroommoon.js) and adds, far outside the course, a second jagged back range, colossal glowing mushrooms,
   crystal spire clusters with glowing tips, and drifting horizon motes. Everything is built from ctx.path on every apply.
   Zone: every vertex sits between R0+5000 and R0+10000 from the course centre (R0 = max(20000, half-diagonal + 20000)),
   bases at FLOOR_Y - 200 (FLOOR_Y = lowest path y - 2500). Each instance is skipped unless its XZ distance to every
   course point is at least 2500 + its footprint radius + 20000. Tops within reach (XZ distance under 40000 to any course
   point) are capped 700 units under the lowest course point, so nothing rises into the flight space.
   Draw calls: 7 in total (back range 1, mushroom stems 1, caps 1, gill bands 1, spires 1, spire tips 1, motes 1).
   No shadows, no lights, no textures beyond one 64x64 canvas gradient, no per-frame allocations. Materials, geometries,
   textures and instanced meshes are disposed on teardown. Local seeded PRNG (seed 51101), ctx.rnd is never used. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'mushroommoon') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('mushroommoon l1', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var FLOOR_DROP = 2500;      /* floor sits this far below the lowest course point */
  var ZONE_IN = 5000, ZONE_OUT = 10000;  /* zone offsets from R0 */
  var TRACK_CLEAR = 2500;     /* clearance from every course point, plus footprint */
  var HORIZON_MIN = 20000;    /* extra clearance from every course point */
  var CAP_UNDER = 700;        /* tops within reach stay this far under the lowest course point */
  var REACH = 40000;          /* XZ distance under which the top cap applies */
  var BACK_SEGS = 120;
  var N_MUSH = 30, N_CLUSTER = 14, N_MOTE = 420;
  var MOTE_FOOT = 260;

  function build(ctx) {
    var T = ctx.THREE || window.THREE, path = ctx.path || [], NP = path.length;
    if (!path || NP < 2 || !ctx.add || !T) return null;

    var minX = 1e30, maxX = -1e30, minY = 1e30, maxY = -1e30, minZ = 1e30, maxZ = -1e30, i, j;
    var px = [], pz = [];
    for (i = 0; i < NP; i++) {
      var p = path[i].p;
      if (p[0] < minX) minX = p[0]; if (p[0] > maxX) maxX = p[0];
      if (p[1] < minY) minY = p[1]; if (p[1] > maxY) maxY = p[1];
      if (p[2] < minZ) minZ = p[2]; if (p[2] > maxZ) maxZ = p[2];
      px.push(p[0]); pz.push(p[2]);
    }
    var cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2;
    var halfW = (maxX - minX) / 2, halfD = (maxZ - minZ) / 2;
    var FLOOR_Y = minY - FLOOR_DROP;
    var R0 = Math.max(20000, Math.hypot(halfW, halfD) + 20000);
    var rise = Math.max(1500, maxY - FLOOR_Y);
    var ridgeH = rise * 1.2 + 2700;   /* height of the existing ridge ring above the floor */
    var BASE_Y = FLOOR_Y - 200;
    var CAP_Y = minY - CAP_UNDER;     /* highest allowed top within reach */

    var seed = 51101;
    function rnd() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }

    /* minimum XZ distance to EVERY course point, no subsampling */
    function pathDist(x, z) {
      var m = 1e30;
      for (var k = 0; k < NP; k++) {
        var dx = px[k] - x, dz = pz[k] - z, d = dx * dx + dz * dz;
        if (d < m) m = d;
      }
      return Math.sqrt(m);
    }

    var group = new T.Group();
    var objs = [], disp = [];
    var dead = false;
    function keep(o) { disp.push(o); return o; }
    function mk(o) { o.castShadow = false; o.receiveShadow = false; o.frustumCulled = false; o.matrixAutoUpdate = false; group.add(o); objs.push(o); return o; }

    var M = new T.Matrix4(), V = new T.Vector3(), V2 = new T.Vector3(), S = new T.Vector3(), S2 = new T.Vector3();
    var Q = new T.Quaternion(), E = new T.Euler(), C = new T.Color();
    var ID = new T.Quaternion();

    /* ---------- 1. back range: second jagged ring, one merged mesh ---------- */
    var ring = [];
    for (i = 0; i <= BACK_SEGS; i++) {
      var a = i / BACK_SEGS * Math.PI * 2;
      var ca = Math.cos(a), sa = Math.sin(a);
      var R = R0 + 8600 + rnd() * 800;
      var H = ridgeH * (1.5 + rnd() * 0.9);
      var tx = cx + ca * (R + 500), tz = cz + sa * (R + 500);
      var ty = BASE_Y + H;
      if (ty > CAP_Y && pathDist(tx, tz) < REACH) ty = CAP_Y;
      ring.push({
        b: [cx + ca * R, BASE_Y, cz + sa * R],
        t: [tx, ty, tz]
      });
    }
    var rpos = [];
    for (i = 0; i < BACK_SEGS; i++) {
      var A = ring[i], B = ring[i + 1];
      rpos.push(
        A.b[0], A.b[1], A.b[2], A.t[0], A.t[1], A.t[2], B.b[0], B.b[1], B.b[2],
        A.t[0], A.t[1], A.t[2], B.t[0], B.t[1], B.t[2], B.b[0], B.b[1], B.b[2]
      );
    }
    var rgeo = keep(new T.BufferGeometry());
    rgeo.setAttribute('position', new T.Float32BufferAttribute(rpos, 3));
    rgeo.computeVertexNormals();
    var rmat = keep(new T.MeshStandardMaterial({
      color: 0x160c30, emissive: 0x080420, roughness: 1, metalness: 0, flatShading: true, side: T.DoubleSide
    }));
    mk(new T.Mesh(rgeo, rmat));

    /* ---------- 2. colossal mushrooms: stem, cap, gill band (3 draw calls) ---------- */
    var mx = [], mz = [], mH = [], mW = [];
    for (var k = 0; k < N_MUSH; k++) {
      var ang = (k + 0.2 + rnd() * 0.6) / N_MUSH * Math.PI * 2;
      var rr = R0 + 5600 + rnd() * 1800;
      var mxp = cx + Math.cos(ang) * rr, mzp = cz + Math.sin(ang) * rr;
      var mh = ridgeH * (1.25 + rnd() * 0.75);
      var dEdge = Math.min(rr - (R0 + ZONE_IN), (R0 + ZONE_OUT) - rr);   /* room to the zone edges */
      var mw = Math.min(Math.max(mh * (0.5 + rnd() * 0.3), 1500), 2 * dEdge);
      if (mw <= 0) continue;
      var mpd = pathDist(mxp, mzp);
      if (mpd < TRACK_CLEAR + mw / 2 + HORIZON_MIN) continue;
      if (mpd < REACH) mh = Math.min(mh, CAP_Y - 0.15 * mw - BASE_Y);   /* cap top stays under the track */
      if (mh <= 0) continue;
      mx.push(mxp); mz.push(mzp); mH.push(mh); mW.push(mw);
    }
    var nM = mx.length;
    if (nM > 0) {
      var stemGeo = keep(new T.CylinderGeometry(0.35, 0.5, 1, 8));
      stemGeo.translate(0, 0.5, 0);
      var stemMat = keep(new T.MeshStandardMaterial({ color: 0x3a2a70, emissive: 0x120a34, roughness: 0.9, metalness: 0, flatShading: true }));
      var stem = keep(mk(new T.InstancedMesh(stemGeo, stemMat, nM)));

      var capGeo = keep(new T.SphereGeometry(0.5, 14, 6, 0, Math.PI * 2, 0, Math.PI / 2));
      var capMat = keep(new T.MeshStandardMaterial({ color: 0xffffff, emissive: 0x1a0c44, roughness: 0.8, metalness: 0 }));
      var cap = keep(mk(new T.InstancedMesh(capGeo, capMat, nM)));

      var gillGeo = keep(new T.CylinderGeometry(0.5, 0.46, 0.05, 20, 1, true));
      var gillMat = keep(new T.MeshBasicMaterial({ color: 0xffffff, side: T.DoubleSide }));
      var gill = keep(mk(new T.InstancedMesh(gillGeo, gillMat, nM)));

      var capCols = [0x5a2ea8, 0x2a6f8a, 0x7a2a8c];
      var gillCols = [0x6dffe6, 0xff8be8, 0xb89bff];
      for (i = 0; i < nM; i++) {
        var W = mW[i], HH = mH[i];
        var capY = BASE_Y + HH - W * 0.06;
        V.set(mx[i], BASE_Y, mz[i]); S.set(W * 0.16, HH, W * 0.16); Q.copy(ID);
        M.compose(V, Q, S); stem.setMatrixAt(i, M);
        V.set(mx[i], capY, mz[i]); S.set(W, W * 0.42, W);
        M.compose(V, Q, S); cap.setMatrixAt(i, M);
        cap.setColorAt(i, C.setHex(capCols[i % 3]));
        V.set(mx[i], capY - W * 0.025, mz[i]); S.set(W * 0.98, W, W * 0.98);
        M.compose(V, Q, S); gill.setMatrixAt(i, M);
        gill.setColorAt(i, C.setHex(gillCols[i % 3]));
      }
      stem.instanceMatrix.needsUpdate = true;
      cap.instanceMatrix.needsUpdate = true;
      gill.instanceMatrix.needsUpdate = true;
      cap.instanceColor.needsUpdate = true;
      gill.instanceColor.needsUpdate = true;
    }

    /* ---------- 3. crystal spires: body and glow tips (2 draw calls) ---------- */
    var sx = [], sz = [], sH = [], sW = [], sQ = [];
    var clusterStep = Math.PI * 2 / N_CLUSTER;
    for (var c = 0; c < N_CLUSTER; c++) {
      var cang = (c + 0.5 + (rnd() - 0.5) * 0.3) * clusterStep;
      var crad = R0 + 5400 + rnd() * 2600;
      var ccx = cx + Math.cos(cang) * crad, ccz = cz + Math.sin(cang) * crad;
      var nS = 3 + Math.floor(rnd() * 3);
      for (j = 0; j < nS; j++) {
        var a2 = rnd() * Math.PI * 2, dd = Math.sqrt(rnd()) * 700;
        var x = ccx + Math.cos(a2) * dd, z = ccz + Math.sin(a2) * dd;
        var sh = ridgeH * (0.8 + rnd() * 0.8);
        var wr = 0.10 + rnd() * 0.08;
        var lx = (rnd() * 2 - 1) * 0.18, lz = (rnd() * 2 - 1) * 0.18;
        var fr = 0.5 * sh * wr + 0.26 * sh;          /* upper bound of horizontal footprint */
        var lo = R0 + ZONE_IN + fr, hi = R0 + ZONE_OUT - fr;
        if (lo > hi) continue;
        var sr = Math.hypot(x - cx, z - cz);
        if (sr > 0) {
          var rc = Math.min(Math.max(sr, lo), hi) / sr;
          x = cx + (x - cx) * rc; z = cz + (z - cz) * rc;
        }
        var spd = pathDist(x, z);
        if (spd < TRACK_CLEAR + fr + HORIZON_MIN) continue;
        if (spd < REACH) sh = Math.min(sh, CAP_Y - BASE_Y);
        if (sh <= 0) continue;
        sx.push(x); sz.push(z); sH.push(sh); sW.push(sh * wr);
        sQ.push(lx, lz);
      }
    }
    var nSp = sx.length;
    if (nSp > 0) {
      var coneGeo = keep(new T.ConeGeometry(0.5, 1, 5));
      coneGeo.translate(0, 0.5, 0);
      var spireMat = keep(new T.MeshStandardMaterial({ color: 0x3a2088, emissive: 0x1a0c50, roughness: 0.35, metalness: 0, flatShading: true }));
      var spires = keep(mk(new T.InstancedMesh(coneGeo, spireMat, nSp)));
      var tipGeo = keep(new T.ConeGeometry(0.5, 1, 5));
      tipGeo.translate(0, 0.5, 0);
      var tipMat = keep(new T.MeshBasicMaterial({ color: 0xffffff }));
      var tips = keep(mk(new T.InstancedMesh(tipGeo, tipMat, nSp)));
      var tipCols = [0x7dffe0, 0xd28bff];
      for (i = 0; i < nSp; i++) {
        var h = sH[i], w = sW[i];
        E.set(sQ[i * 2], 0, sQ[i * 2 + 1], 'XYZ');
        Q.setFromEuler(E);
        V.set(sx[i], BASE_Y, sz[i]); S.set(w, h, w);
        M.compose(V, Q, S); spires.setMatrixAt(i, M);
        /* glow tip: same lean, sits on the top 22 percent of the spire */
        V2.set(0, 0.78 * h, 0).applyQuaternion(Q).add(V);
        S2.set(w * 0.22, h * 0.22, w * 0.22);
        M.compose(V2, Q, S2); tips.setMatrixAt(i, M);
        tips.setColorAt(i, C.setHex(tipCols[i % 2]));
      }
      spires.instanceMatrix.needsUpdate = true;
      tips.instanceMatrix.needsUpdate = true;
      tips.instanceColor.needsUpdate = true;
    }

    /* ---------- 4. horizon motes (1 draw call) ---------- */
    var mpos = [], mcol = [];
    var moteCols = [0x7dffe0, 0xff8be8, 0xb89bff, 0xc9ff7a];
    var nMote = 0;
    for (k = 0; k < N_MOTE; k++) {
      var ma = rnd() * Math.PI * 2;
      var mr = R0 + 5200 + rnd() * 3800;
      var my = FLOOR_Y + ridgeH * (0.9 + rnd() * 1.3);
      var mxx = cx + Math.cos(ma) * mr, mzz = cz + Math.sin(ma) * mr;
      var mdist = pathDist(mxx, mzz);
      if (mdist < TRACK_CLEAR + MOTE_FOOT + HORIZON_MIN) continue;
      if (mdist < REACH && my > CAP_Y) my = CAP_Y;
      mpos.push(mxx, my, mzz);
      C.setHex(moteCols[nMote % moteCols.length]);
      mcol.push(C.r, C.g, C.b);
      nMote++;
    }
    var moteTex = null;
    try {
      var cv = document.createElement('canvas'); cv.width = 64; cv.height = 64;
      var g2 = cv.getContext('2d');
      if (g2) {
        var gr = g2.createRadialGradient(32, 32, 0, 32, 32, 32);
        gr.addColorStop(0, 'rgba(255,255,255,1)');
        gr.addColorStop(0.35, 'rgba(255,255,255,0.55)');
        gr.addColorStop(1, 'rgba(255,255,255,0)');
        g2.fillStyle = gr; g2.fillRect(0, 0, 64, 64);
        moteTex = keep(new T.CanvasTexture(cv));
      }
    } catch (err) { moteTex = null; }
    if (nMote > 0) {
      var mgeo = keep(new T.BufferGeometry());
      mgeo.setAttribute('position', new T.Float32BufferAttribute(mpos, 3));
      mgeo.setAttribute('color', new T.Float32BufferAttribute(mcol, 3));
      var pmat = keep(new T.PointsMaterial({
        size: 520, sizeAttenuation: true, vertexColors: true, map: moteTex,
        transparent: true, opacity: 0.8, blending: T.AdditiveBlending, depthWrite: false
      }));
      mk(new T.Points(mgeo, pmat));
    }

    ctx.add(group);

    /* gill glow breathes slowly; one callback, no allocations, inert after teardown */
    var gillRef = (nM > 0) ? gillMat : null;
    if (gillRef && typeof ctx.addAnimated === 'function') {
      ctx.addAnimated(function (t) {
        if (dead || !gillRef) return;
        gillRef.color.setScalar(0.8 + 0.2 * Math.sin(t * 0.7));
      });
    }

    return function () {
      dead = true;
      try { if (group.parent) group.parent.remove(group); } catch (e) {}
      disp.forEach(function (o) { try { o.dispose(); } catch (e) {} });
      objs.length = 0; disp.length = 0;
      mx.length = mz.length = mH.length = mW.length = 0;
      sx.length = sz.length = sH.length = sW.length = sQ.length = 0;
      mpos.length = mcol.length = 0;
      ring.length = 0;
    };
  }
})();
