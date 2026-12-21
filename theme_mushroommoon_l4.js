/* MUSHROOM MOON - sky layer 4: wraps the base 'mushroommoon' theme (theme_mushroommoon.js) and adds the alien moon's sky.
   A floating-islet archipelago (rock cones with turf, glowing mushrooms and hanging crystals), a tilted debris belt of
   rocks and glow shards hanging high above the distant ridge ring, and a far aurora curtain of five ribbons, plus a
   drift of high motes. Everything is world-anchored, parallaxes with the camera, sits far sideways from the course and
   never above the flight space: nothing goes below the sky floor SKY0 (taken from the arena frame maths).
   Zones (R0 = ridge radius, cx/cz = course bbox centre, SKY0 = sky floor):
     A  islets and belt: radius R0-1500 .. R0+3500, y SKY0 .. SKY0+9000, each islet/rock at least 15000 clear of the course.
     B  aurora: radius R0+11000 .. R0+13000, y SKY0+2000 .. SKY0+16000.
   Draw calls: 9 (islets 5, belt 2, aurora 1, motes 1). InstancedMesh for every repeat, no shadows, no lights,
   no per-frame allocations. Teardown removes the group and disposes every geometry, material, texture and instance mesh. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'mushroommoon') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('mushroommoon l4', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var PI = Math.PI, TAU = PI * 2, DEG = PI / 180, SEED = 51404;
  var ISLET_N = 26, MUSH_MAX = 4, RING_TILT = 6 * DEG, ROCK_N = 520, SHARD_N = 90, BELT_LIFT = 5000;
  var GAP_N = 3, AUR_N = 5, AUR_SEG = 48, MOTE_N = 300;
  var CAP_COLS = [0x58e8d4, 0xe070e0, 0x9a7cff];
  var CRYSTAL_COLS = [0x6dffe6, 0xd28bff];
  var AUR_COLS = [0x6dffe6, 0xb89bff, 0xff8be8, 0x7dffe0, 0xd28bff];
  var SHARD_COLS = [0x7dffe0, 0xff8be8, 0xb89bff];
  var MOTE_COLS = [0x7dffe0, 0xff8be8, 0xb89bff, 0xc9ff7a];

  function prng(seed) {
    var s = seed >>> 0;
    return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  }
  function clamp(v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); }

  function build(ctx) {
    if (!ctx || !ctx.path || ctx.path.length < 2 || typeof ctx.add !== 'function') return null;
    var T = ctx.THREE || window.THREE;
    if (!T) return null;
    var path = ctx.path, n = path.length, i, j, k, g, q, p;

    /* frame: same maths as theme_mushroommoon_arena.js */
    var minX = 1e30, maxX = -1e30, minY = 1e30, maxY = -1e30, minZ = 1e30, maxZ = -1e30;
    var px = new Float64Array(n), pz = new Float64Array(n);
    for (i = 0; i < n; i++) {
      p = path[i].p;
      px[i] = p[0]; pz[i] = p[2];
      if (p[0] < minX) minX = p[0];
      if (p[0] > maxX) maxX = p[0];
      if (p[1] < minY) minY = p[1];
      if (p[1] > maxY) maxY = p[1];
      if (p[2] < minZ) minZ = p[2];
      if (p[2] > maxZ) maxZ = p[2];
    }
    var FLOOR_Y = minY - 2500;
    var cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2;
    var halfW = (maxX - minX) / 2, halfD = (maxZ - minZ) / 2;
    var R0 = Math.max(20000, Math.hypot(halfW, halfD) + 20000);
    var rise = Math.max(1500, maxY - FLOOR_Y);
    var RIDGE_TOP = FLOOR_Y + rise * 1.2 + 2700;
    var SKY0 = Math.max(maxY + 3000, RIDGE_TOP + 1500);

    var rnd = prng(SEED);
    var dead = false, owned = [];
    var group = new T.Group();
    var V = new T.Vector3(), V2 = new T.Vector3(), S = new T.Vector3();
    var Q2 = new T.Quaternion(), E = new T.Euler(), M = new T.Matrix4();
    var C = new T.Color(), IDQ = new T.Quaternion();
    var auroraTex = null, auroraMat = null;

    function own(o) { owned.push(o); return o; }
    function fixed(mesh) {
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      mesh.frustumCulled = false;
      mesh.matrixAutoUpdate = false;
      mesh.updateMatrix();
      group.add(mesh);
      return mesh;
    }
    /* minimum XZ distance from (x,z) to EVERY path point */
    function pathDist(x, z) {
      var best = 1e30, dx, dz, d;
      for (var r = 0; r < n; r++) {
        dx = px[r] - x; dz = pz[r] - z;
        d = dx * dx + dz * dz;
        if (d < best) best = d;
      }
      return Math.sqrt(best);
    }
    /* zone A test on a bounding circle of radius ext around horizontal radius r, and a vertical band */
    function zoneA(r, ext, y0, y1) {
      return r - ext >= R0 - 1500 && r + ext <= R0 + 3500 && y0 >= SKY0 && y1 <= SKY0 + 9000;
    }
    function place(mesh, idx, x, y, z, sx, sy, sz, qu) {
      V.set(x, y, z); S.set(sx, sy, sz);
      M.compose(V, qu || IDQ, S);
      mesh.setMatrixAt(idx, M);
    }
    function setCol(mesh, idx, hex, mul) { C.setHex(hex); C.multiplyScalar(mul); mesh.setColorAt(idx, C); }
    function finishInst(mesh) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    }

    /* ---------- 1. floating islets: 5 draw calls ---------- */
    var islets = [], stems = [], caps = [], crystals = [];
    for (k = 0; k < ISLET_N; k++) {
      var ang = (k + 0.15 + rnd() * 0.7) / ISLET_N * TAU;
      var rf = 700 + rnd() * 1000;
      var fp = 1.3 * rf;                              /* footprint: rock tip-to-rim and mushroom caps fit inside */
      var rad = R0 - 1500 + fp + rnd() * (5000 - 2 * fp);
      var ty = Math.max(SKY0 + 1600 + rnd() * 5200, SKY0 + fp + 50);   /* top surface; rock tip stays above SKY0 */
      var ix = cx + Math.cos(ang) * rad, iz = cz + Math.sin(ang) * rad;
      if (pathDist(ix, iz) - fp < 15000) continue;
      if (!zoneA(rad, fp, ty - fp, ty)) continue;
      islets.push({ x: ix, z: iz, rf: rf, ty: ty });

      var m = 2 + Math.floor(rnd() * 3);             /* 2-4 mushrooms */
      for (j = 0; j < m; j++) {
        var ma = rnd() * TAU, mr = rnd() * 0.6 * rf;
        var mx = ix + Math.cos(ma) * mr, mz = iz + Math.sin(ma) * mr;
        var mh = rf * (0.6 + rnd() * 0.7), mw = mh * (0.7 + rnd() * 0.3);
        if (ty + mh + 0.225 * mw > SKY0 + 9000) continue;
        stems.push({ x: mx, y: ty, z: mz, sx: mw * 0.18, h: mh });
        caps.push({ x: mx, y: ty + mh, z: mz, w: mw, c: caps.length % 3 });
      }

      var cw = 200 + rnd() * 200, cl = 600 + rnd() * 600, cc = rnd() < 0.5 ? 0 : 1;
      var cBase = ty - fp + 200;                       /* crystal root sits just inside the rock tip */
      if (cBase - cl >= SKY0) crystals.push({ x: ix, y: cBase - cl / 2, z: iz, w: cw, l: cl, c: cc });
    }

    if (islets.length) {
      var rockGeo = own(new T.ConeGeometry(1, 1.3, 7, 1));
      rockGeo.translate(0, 0.65, 0);                  /* flat face on y = 0 */
      rockGeo.rotateX(PI);                            /* point down */
      var turfGeo = own(new T.CylinderGeometry(1, 1, 0.08, 7));
      var rockMat = own(new T.MeshStandardMaterial({ color: 0x231446, emissive: 0x0d0830, roughness: 1, flatShading: true }));
      var turfMat = own(new T.MeshStandardMaterial({ color: 0x2a6f8a, emissive: 0x0a2a30, flatShading: true }));

      var rockM = fixed(own(new T.InstancedMesh(rockGeo, rockMat, islets.length)));
      var turfM = fixed(own(new T.InstancedMesh(turfGeo, turfMat, islets.length)));
      for (i = 0; i < islets.length; i++) {
        var I = islets[i];
        place(rockM, i, I.x, I.ty, I.z, I.rf, I.rf, I.rf);
        place(turfM, i, I.x, I.ty, I.z, I.rf * 1.02, I.rf, I.rf * 1.02);
      }
      finishInst(rockM); finishInst(turfM);
    }

    if (stems.length) {
      var stemGeo = own(new T.CylinderGeometry(0.35, 0.5, 1, 6));
      stemGeo.translate(0, 0.5, 0);
      var stemMat = own(new T.MeshStandardMaterial({ color: 0xcdbcf0 }));
      var stemM = fixed(own(new T.InstancedMesh(stemGeo, stemMat, stems.length)));
      for (i = 0; i < stems.length; i++) {
        var st = stems[i];
        place(stemM, i, st.x, st.y, st.z, st.sx, st.h, st.sx);
      }
      finishInst(stemM);
    }

    if (caps.length) {
      var capGeo = own(new T.SphereGeometry(0.5, 10, 5, 0, TAU, 0, PI / 2));
      var capMat = own(new T.MeshBasicMaterial({ color: 0xffffff }));
      var capM = fixed(own(new T.InstancedMesh(capGeo, capMat, caps.length)));
      for (i = 0; i < caps.length; i++) {
        var cp = caps[i];
        place(capM, i, cp.x, cp.y, cp.z, cp.w, cp.w * 0.45, cp.w);
        setCol(capM, i, CAP_COLS[cp.c], 0.8);
      }
      finishInst(capM);
    }

    if (crystals.length) {
      var crysGeo = own(new T.ConeGeometry(0.5, 1, 5, 1));
      crysGeo.rotateX(PI);                            /* base up at the rock, apex hangs down */
      var crysMat = own(new T.MeshBasicMaterial({ color: 0xffffff }));
      var crysM = fixed(own(new T.InstancedMesh(crysGeo, crysMat, crystals.length)));
      for (i = 0; i < crystals.length; i++) {
        var cr = crystals[i];
        place(crysM, i, cr.x, cr.y, cr.z, cr.w, cr.l, cr.w);
        setCol(crysM, i, CRYSTAL_COLS[cr.c], 1);
      }
      finishInst(crysM);
    }

    /* ---------- 2. debris belt: 2 draw calls ---------- */
    var dX = px[n - 1] - px[0], dZ = pz[n - 1] - pz[0];
    var dl = Math.hypot(dX, dZ) || 1;
    var axis = new T.Vector3(-dZ / dl, 0, dX / dl);   /* horizontal, perpendicular to the course */
    var TILT = new T.Quaternion().setFromAxisAngle(axis, RING_TILT);
    var beltCY = SKY0 + BELT_LIFT;
    var ringR = R0 + 1000 + (rnd() - 0.5) * 1800;
    var gS = [], gW = [];
    for (g = 0; g < GAP_N; g++) { gS.push(rnd() * TAU); gW.push((20 + rnd() * 15) * DEG); }
    function inGap(a) {
      for (var h = 0; h < GAP_N; h++) {
        var d = ((a - gS[h]) % TAU + TAU) % TAU;
        if (d < gW[h]) return true;
      }
      return false;
    }
    /* one candidate point on the tilted ring; null when it fails a zone or clearance test (never relaxed) */
    function beltPoint(ext) {
      var a = rnd() * TAU;
      var lr = ringR + (rnd() - 0.5) * 400;
      if (inGap(a)) return null;
      V2.set(Math.cos(a) * lr, 0, Math.sin(a) * lr).applyQuaternion(TILT);
      var x = cx + V2.x, z = cz + V2.z;
      var y = clamp(beltCY + V2.y, SKY0 + 300, SKY0 + 8700);
      var r = Math.hypot(x - cx, z - cz);
      if (!zoneA(r, ext, y - ext, y + ext)) return null;
      if (pathDist(x, z) - ext < 15000) return null;
      return { x: x, y: y, z: z };
    }
    var belt = [], shards = [], tries = 0;
    while (belt.length < ROCK_N && tries < 8000) { tries++; var bp = beltPoint(260); if (bp) belt.push(bp); }
    tries = 0;
    while (shards.length < SHARD_N && tries < 4000) { tries++; var sp = beltPoint(130); if (sp) shards.push(sp); }

    var beltGeo = own(new T.IcosahedronGeometry(0.5, 0));
    if (belt.length) {
      var beltMat = own(new T.MeshStandardMaterial({ color: 0x3a2a70, emissive: 0x120a34, flatShading: true }));
      var beltM = fixed(own(new T.InstancedMesh(beltGeo, beltMat, belt.length)));
      for (i = 0; i < belt.length; i++) {
        var br = belt[i];
        E.set(rnd() * TAU, rnd() * TAU, rnd() * TAU);
        Q2.setFromEuler(E);
        place(beltM, i, br.x, br.y, br.z, 150 + rnd() * 370, 150 + rnd() * 370, 150 + rnd() * 370, Q2);
      }
      finishInst(beltM);
    }
    if (shards.length) {
      var shardMat = own(new T.MeshBasicMaterial({ color: 0xffffff }));
      var shardM = fixed(own(new T.InstancedMesh(beltGeo, shardMat, shards.length)));
      for (i = 0; i < shards.length; i++) {
        var sh = shards[i], s = 120 + rnd() * 140;
        E.set(rnd() * TAU, rnd() * TAU, rnd() * TAU);
        Q2.setFromEuler(E);
        place(shardM, i, sh.x, sh.y, sh.z, s, s, s, Q2);
        setCol(shardM, i, SHARD_COLS[i % 3], 1);
      }
      finishInst(shardM);
    }

    /* ---------- 3. aurora curtain: 1 draw call, zone B ---------- */
    var ap = [], aco = [], auv = [], aidx = [], vb = 0;
    for (k = 0; k < AUR_N; k++) {
      var a0 = (k / AUR_N) * TAU + (rnd() - 0.5) * 0.6;
      var width = (45 + rnd() * 25) * DEG;
      var Rb = R0 + 11450 + rnd() * 1100;              /* +-400 wobble keeps radius inside R0+11000..R0+13000 */
      var yb = SKY0 + 2000 + rnd() * 2000;
      var hgt = 9000 + rnd() * 3000;
      var ph = rnd() * TAU;
      var acol = new T.Color(AUR_COLS[k]);
      for (j = 0; j <= AUR_SEG; j++) {
        var tt = j / AUR_SEG, an = a0 + width * tt;
        var rr = Rb + 400 * Math.sin(tt * TAU * 1.5 + ph);
        var bx = cx + Math.cos(an) * rr, bz = cz + Math.sin(an) * rr;
        ap.push(bx, yb, bz, bx, yb + hgt, bz);
        auv.push(tt * 6, 0, tt * 6, 1);
        aco.push(acol.r, acol.g, acol.b, acol.r, acol.g, acol.b);
        if (j < AUR_SEG) {
          var v0 = vb + j * 2;
          aidx.push(v0, v0 + 2, v0 + 3, v0, v0 + 3, v0 + 1);
        }
      }
      vb += (AUR_SEG + 1) * 2;
    }
    var aurGeo = own(new T.BufferGeometry());
    aurGeo.setAttribute('position', new T.Float32BufferAttribute(ap, 3));
    aurGeo.setAttribute('uv', new T.Float32BufferAttribute(auv, 2));
    aurGeo.setAttribute('color', new T.Float32BufferAttribute(aco, 3));
    aurGeo.setIndex(aidx);

    /* streak texture, 128x256, black ground, vertical soft streaks times a vertical alpha ramp */
    var acan = document.createElement('canvas');
    acan.width = 128; acan.height = 256;
    var actx = acan.getContext('2d');
    var aimg = actx.createImageData(128, 256), adata = aimg.data;
    var streak = new Float32Array(128);
    for (k = 0; k < 40; k++) {
      var sx0 = rnd() * 128, sw = 1 + rnd() * 4, sb = 0.3 + rnd() * 0.7;
      for (j = 0; j < 128; j++) {
        var dd = Math.abs(j + 0.5 - sx0) / sw;
        if (dd < 1) { var sv = (1 - dd) * sb; if (sv > streak[j]) streak[j] = sv; }
      }
    }
    for (var yy = 0; yy < 256; yy++) {
      var uv = 1 - (yy + 0.5) / 256;                  /* canvas top is v = 1 */
      var ramp = uv < 0.25 ? uv / 0.25 : Math.max(0, (1 - uv) / 0.75);
      for (j = 0; j < 128; j++) {
        var lum = Math.round(255 * streak[j] * ramp), o = (yy * 128 + j) * 4;
        adata[o] = lum; adata[o + 1] = lum; adata[o + 2] = lum; adata[o + 3] = 255;
      }
    }
    actx.putImageData(aimg, 0, 0);
    auroraTex = own(new T.CanvasTexture(acan));
    auroraTex.wrapS = T.RepeatWrapping;
    if (T.SRGBColorSpace) auroraTex.colorSpace = T.SRGBColorSpace;

    auroraMat = own(new T.MeshBasicMaterial({
      map: auroraTex, vertexColors: true, transparent: true, opacity: 0.4,
      blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false
    }));
    var aurora = fixed(new T.Mesh(aurGeo, auroraMat));
    aurora.renderOrder = -2;

    /* ---------- 4. high motes: 1 draw call, zone A ---------- */
    var mpos = new Float32Array(MOTE_N * 3), mcol = new Float32Array(MOTE_N * 3);
    for (k = 0; k < MOTE_N; k++) {
      var ma2 = rnd() * TAU, mr2 = R0 - 1200 + rnd() * 4400;
      mpos[k * 3] = cx + Math.cos(ma2) * mr2;
      mpos[k * 3 + 1] = SKY0 + 300 + rnd() * 8200;
      mpos[k * 3 + 2] = cz + Math.sin(ma2) * mr2;
      C.setHex(MOTE_COLS[k % MOTE_COLS.length]);
      mcol[k * 3] = C.r; mcol[k * 3 + 1] = C.g; mcol[k * 3 + 2] = C.b;
    }
    var moteGeo = own(new T.BufferGeometry());
    moteGeo.setAttribute('position', new T.Float32BufferAttribute(mpos, 3));
    moteGeo.setAttribute('color', new T.Float32BufferAttribute(mcol, 3));

    var sprite = document.createElement('canvas');
    sprite.width = 64; sprite.height = 64;
    var sctx = sprite.getContext('2d');
    var sg = sctx.createRadialGradient(32, 32, 0, 32, 32, 32);
    sg.addColorStop(0, 'rgba(255,255,255,1)');
    sg.addColorStop(0.35, 'rgba(255,255,255,0.55)');
    sg.addColorStop(1, 'rgba(255,255,255,0)');
    sctx.fillStyle = sg;
    sctx.fillRect(0, 0, 64, 64);
    var spriteTex = own(new T.CanvasTexture(sprite));
    if (T.SRGBColorSpace) spriteTex.colorSpace = T.SRGBColorSpace;
    var moteMat = own(new T.PointsMaterial({
      size: 380, sizeAttenuation: true, vertexColors: true, map: spriteTex,
      transparent: true, opacity: 0.8, blending: T.AdditiveBlending, depthWrite: false
    }));
    fixed(new T.Points(moteGeo, moteMat));

    /* ---------- animation: allocation-free, aurora shimmer only ---------- */
    if (typeof ctx.addAnimated === 'function') {
      ctx.addAnimated(function (t) {
        if (dead) return;
        if (auroraTex) auroraTex.offset.x = (t * 0.004) % 1;
        if (auroraMat) auroraMat.opacity = 0.34 + 0.08 * Math.sin(t * 0.5);
      });
    }

    ctx.add(group);

    return function () {
      if (dead) return;
      dead = true;
      try { if (group.parent) group.parent.remove(group); } catch (e) {}
      try { group.clear(); } catch (e) {}
      for (var r = 0; r < owned.length; r++) {
        try { if (owned[r] && typeof owned[r].dispose === 'function') owned[r].dispose(); } catch (e) {}
      }
      owned.length = 0;
      islets.length = 0; stems.length = 0; caps.length = 0; crystals.length = 0;
      belt.length = 0; shards.length = 0; gS.length = 0; gW.length = 0;
      auroraTex = null; auroraMat = null;
    };
  }
})();
