/* MUSHROOM MOON - detail layer 2: floor garden. Wraps the base 'mushroommoon' theme (theme_mushroommoon.js) and
   dresses the bare void-grid floor that lies 2500 units under the course (FLOOR_Y = lowest path y - 2500).
   Adds, seen from above while flying: 70 teal/magenta glow pools with their crater rims (plus 40 empty craters),
   about 600 bioluminescent mushroom clumps (90 clumps of 5-8), 60 crystal shard clusters (about 300 cones),
   140 radiating glow veins merged into one mesh, and 500 low drifting spore motes.
   Zone (hard, checked against every path point with pathDist in XZ, no subsampling): every object's footprint
   radius R satisfies pathDist(centre) - R >= 3400 and pathDist(centre) + R <= 9000; every top is at most
   TOP_CAP = lowest path y - 800 (i.e. at most 1700 above the floor). Candidates that fail are skipped, never relaxed.
   Candidate tests are capped at 6000 per apply. Seeded LCG (seed 51202), no ctx.rnd, no shadows, no lights,
   no downloads; the only texture is a 64x64 radial sprite drawn on a canvas.
   Draw calls: 7 (pools, rims, stems, caps, crystals, veins, motes). Only one animated callback (pool pulse),
   which does nothing once torn down. Teardown removes the group and disposes every geometry, material,
   texture and InstancedMesh it created. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'mushroommoon') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('mushroommoon l2', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var PI = Math.PI, TWO_PI = PI * 2;
  var TRACK = 3400, ZONE_MAX = 9000;
  var FLOOR_DROP = 2500, TOP_GAP = 800, DECAL_LIFT = 25;
  var TEST_CAP = 6000, SEED = 51202;
  var POOL_N = 70, CRATER_N = 40, CLUMP_N = 90, SHARD_N = 60, VEIN_N = 140, MOTE_N = 500;
  var CLUMP_R = 1000, SHARD_R = 1050, MOTE_R = 60;
  var POOL_COLORS = [0x3fe6d0, 0xd060e0, 0x8a6cff];
  var CAP_COLORS = [0x58e8d4, 0xe070e0, 0x9a7cff, 0xb8f070];
  var MOTE_COLORS = [0x7dffe0, 0xff8be8, 0xb89bff, 0xc9ff7a];

  function prng(seed) {
    var s = seed >>> 0;
    return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  }

  function build(ctx) {
    var T = ctx.THREE || window.THREE, path = ctx.path, NP, i, j, k, n;
    if (!T || !path || path.length < 8 || !ctx.add) return null;
    NP = path.length;

    var rnd = prng(SEED);
    var px = new Float64Array(NP), pz = new Float64Array(NP), minY = Infinity;
    for (i = 0; i < NP; i++) {
      px[i] = path[i].p[0];
      pz[i] = path[i].p[2];
      if (path[i].p[1] < minY) minY = path[i].p[1];
    }
    var FLOOR_Y = minY - FLOOR_DROP, TOP_CAP = minY - TOP_GAP;
    var DECAL_Y = FLOOR_Y + DECAL_LIFT;
    var tests = 0;

    var group = new T.Group();
    var meshes = [], disp = [];
    var poolMat = null, dead = false;
    var m = new T.Matrix4(), v = new T.Vector3(), q = new T.Quaternion(), e = new T.Euler();
    var sc = new T.Vector3(), col = new T.Color();

    function track(o) { disp.push(o); return o; }
    function finishMesh(o) {
      o.castShadow = false;
      o.receiveShadow = false;
      o.frustumCulled = false;
      o.updateMatrix();
      o.matrixAutoUpdate = false;
      meshes.push(o);
      group.add(o);
      return o;
    }

    /* minimum XZ distance from (x, z) to EVERY path point */
    function pathDist(x, z) {
      var best = Infinity, j2, dx, dz, d;
      for (j2 = 0; j2 < NP; j2++) {
        dx = px[j2] - x; dz = pz[j2] - z; d = dx * dx + dz * dz;
        if (d < best) best = d;
      }
      return Math.sqrt(best);
    }
    /* one candidate: path point i, side +1/-1, lateral offset lat along the path's right vector */
    function candidate(idx, side, lat, R) {
      var P = path[idx], rx = P.r[0], rz = P.r[2], L = Math.sqrt(rx * rx + rz * rz);
      if (L < 1e-9) return null;
      rx /= L; rz /= L;
      var x = P.p[0] + rx * side * lat, z = P.p[2] + rz * side * lat;
      var d = pathDist(x, z);
      if (d - R < TRACK || d + R > ZONE_MAX) return null;
      return { x: x, z: z, d: d };
    }
    /* up to `tries` candidate tests for a footprint of radius R, spread along the whole course */
    function place(R, tries) {
      var lo = TRACK + R, hi = ZONE_MAX - R, c, t;
      if (hi < lo) return null;
      for (t = 0; t < tries && tests < TEST_CAP; t++) {
        tests++;
        c = candidate(Math.floor(rnd() * NP), rnd() < 0.5 ? -1 : 1, lo + rnd() * (hi - lo), R);
        if (c) return c;
      }
      return null;
    }

    /* ---------- glow pools and crater rims ---------- */
    var pools = [], rims = [];
    for (n = 0; n < POOL_N; n++) {
      var pr = 250 + rnd() * 500;
      var pc = place(pr * 1.2, 8);
      if (!pc) continue;
      pools.push({ x: pc.x, z: pc.z, r: pr });
      rims.push({ x: pc.x, z: pc.z, s: pr * 1.08, h: 60 + rnd() * 100 });
    }
    for (n = 0; n < CRATER_N; n++) {
      var crad = 500 + rnd() * 900;
      var cc = place(crad * 1.1, 8);
      if (!cc) continue;
      rims.push({ x: cc.x, z: cc.z, s: crad, h: 60 + rnd() * 100 });
    }

    if (pools.length) {
      var poolGeo = track(new T.CircleGeometry(1, 20));
      poolGeo.rotateX(-PI / 2);
      poolMat = track(new T.MeshBasicMaterial({
        color: 0xffffff, transparent: true, opacity: 0.55, blending: T.AdditiveBlending, depthWrite: false,
        fog: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2
      }));
      var poolIM = track(new T.InstancedMesh(poolGeo, poolMat, pools.length));
      for (k = 0; k < pools.length; k++) {
        var pl = pools[k];
        m.compose(v.set(pl.x, DECAL_Y, pl.z), q.identity(), sc.set(pl.r, 1, pl.r));
        poolIM.setMatrixAt(k, m);
        col.setHex(POOL_COLORS[k % POOL_COLORS.length]);
        poolIM.setColorAt(k, col);
      }
      poolIM.instanceMatrix.needsUpdate = true;
      poolIM.instanceColor.needsUpdate = true;
      finishMesh(poolIM);
    }

    if (rims.length) {
      var rimGeo = track(new T.TorusGeometry(1, 0.09, 5, 22));
      rimGeo.rotateX(-PI / 2);
      var rimMat = track(new T.MeshStandardMaterial({
        color: 0x231446, emissive: 0x0d0830, roughness: 1, metalness: 0, flatShading: true, fog: true
      }));
      var rimIM = track(new T.InstancedMesh(rimGeo, rimMat, rims.length));
      for (k = 0; k < rims.length; k++) {
        var rm = rims[k];
        /* tube thickness is 0.18 * scale.y, so this gives a rim 60-160 tall with its base on the floor */
        m.compose(v.set(rm.x, FLOOR_Y + rm.h * 0.5 + 10, rm.z), q.identity(), sc.set(rm.s, rm.h / 0.18, rm.s));
        rimIM.setMatrixAt(k, m);
      }
      rimIM.instanceMatrix.needsUpdate = true;
      finishMesh(rimIM);
    }

    /* ---------- mushroom clumps: stems and caps as two instanced meshes ---------- */
    var mushCap = CLUMP_N * 8;
    var stemGeo = track(new T.CylinderGeometry(0.35, 0.5, 1, 6));
    stemGeo.translate(0, 0.5, 0);
    var capGeo = track(new T.SphereGeometry(0.5, 10, 5, 0, TWO_PI, 0, PI / 2));
    var stemMat = track(new T.MeshStandardMaterial({ color: 0xcdbcf0, roughness: 0.8, metalness: 0, fog: true }));
    var capMat = track(new T.MeshBasicMaterial({ color: 0xffffff, fog: true }));
    var stemIM = track(new T.InstancedMesh(stemGeo, stemMat, mushCap));
    var capIM = track(new T.InstancedMesh(capGeo, capMat, mushCap));
    var mushN = 0;
    for (n = 0; n < CLUMP_N && mushN < mushCap; n++) {
      var cl = place(CLUMP_R, 8);
      if (!cl) continue;
      var nm = 5 + Math.floor(rnd() * 4);
      for (k = 0; k < nm && mushN < mushCap; k++) {
        var moff = Math.sqrt(rnd()) * 500, mang = rnd() * TWO_PI;
        var mx = cl.x + Math.cos(mang) * moff, mz = cl.z + Math.sin(mang) * moff;
        var mH = 250 + rnd() * 850, mW = mH * (0.6 + rnd() * 0.3);
        if (FLOOR_Y + mH + mW * 0.175 > TOP_CAP) continue;
        m.compose(v.set(mx, FLOOR_Y, mz), q.identity(), sc.set(mW * 0.18, mH, mW * 0.18));
        stemIM.setMatrixAt(mushN, m);
        m.compose(v.set(mx, FLOOR_Y + mH - mW * 0.05, mz), q.identity(), sc.set(mW, mW * 0.45, mW));
        capIM.setMatrixAt(mushN, m);
        col.setHex(CAP_COLORS[mushN % CAP_COLORS.length]);
        col.multiplyScalar(0.75);
        capIM.setColorAt(mushN, col);
        mushN++;
      }
    }
    stemIM.count = mushN;
    capIM.count = mushN;
    stemIM.instanceMatrix.needsUpdate = true;
    capIM.instanceMatrix.needsUpdate = true;
    capIM.instanceColor.needsUpdate = true;
    finishMesh(stemIM);
    finishMesh(capIM);

    /* ---------- crystal shard clusters ---------- */
    var shardCap = SHARD_N * 6;
    var shardGeo = track(new T.ConeGeometry(0.5, 1, 5));
    shardGeo.translate(0, 0.5, 0);
    var shardMat = track(new T.MeshStandardMaterial({
      color: 0x4a2aa8, emissive: 0x24106a, roughness: 0.3, metalness: 0.1, flatShading: true, fog: true
    }));
    var shardIM = track(new T.InstancedMesh(shardGeo, shardMat, shardCap));
    var shardN = 0;
    for (n = 0; n < SHARD_N && shardN < shardCap; n++) {
      var scl = place(SHARD_R, 8);
      if (!scl) continue;
      var nsh = 4 + Math.floor(rnd() * 3);
      for (k = 0; k < nsh && shardN < shardCap; k++) {
        var soff = Math.sqrt(rnd()) * 450, sang = rnd() * TWO_PI;
        var sH = 200 + rnd() * 1200, sW = sH * (0.14 + rnd() * 0.10);
        var tilt = rnd() * 0.3, tdir = rnd() * TWO_PI;
        if (FLOOR_Y + sH > TOP_CAP) continue;
        e.set(tilt * Math.cos(tdir), rnd() * TWO_PI, tilt * Math.sin(tdir));
        q.setFromEuler(e);
        m.compose(v.set(scl.x + Math.cos(sang) * soff, FLOOR_Y, scl.z + Math.sin(sang) * soff), q, sc.set(sW, sH, sW));
        shardIM.setMatrixAt(shardN, m);
        shardN++;
      }
    }
    shardIM.count = shardN;
    shardIM.instanceMatrix.needsUpdate = true;
    finishMesh(shardIM);

    /* ---------- glow veins: flat quads radiating from pool centres, merged into one mesh ---------- */
    var veinPos = [], veinN = 0, g;
    for (g = 0; pools.length && veinN < VEIN_N && g < 200 && tests < TEST_CAP; g++) {
      var vpool = pools[g % pools.length];
      var nV = 3 + Math.floor(rnd() * 3), vbase = rnd() * TWO_PI;
      for (k = 0; k < nV && veinN < VEIN_N && tests < TEST_CAP; k++) {
        tests++;
        var va = vbase + k * TWO_PI / nV + (rnd() - 0.5) * 0.4;
        var vlen = 700 + rnd() * 1900, vhw = 20 + rnd() * 15;
        var vc = Math.cos(va), vs = Math.sin(va);
        var vR = vhw + vlen / 8, vok = true;
        /* five samples along the centreline; the half sample spacing (vlen/8) is folded into vR */
        for (j = 0; j <= 4 && vok; j++) {
          var vd = pathDist(vpool.x + vc * vlen * j / 4, vpool.z + vs * vlen * j / 4);
          if (vd - vR < TRACK || vd + vR > ZONE_MAX) vok = false;
        }
        if (!vok) continue;
        var vcx = vpool.x + vc * vlen / 2, vcz = vpool.z + vs * vlen / 2, hl = vlen / 2;
        var c1x = vcx - vc * hl + vs * vhw, c1z = vcz - vs * hl - vc * vhw;
        var c2x = vcx + vc * hl + vs * vhw, c2z = vcz + vs * hl - vc * vhw;
        var c3x = vcx + vc * hl - vs * vhw, c3z = vcz + vs * hl + vc * vhw;
        var c4x = vcx - vc * hl - vs * vhw, c4z = vcz - vs * hl + vc * vhw;
        veinPos.push(c1x, DECAL_Y, c1z, c2x, DECAL_Y, c2z, c3x, DECAL_Y, c3z);
        veinPos.push(c1x, DECAL_Y, c1z, c3x, DECAL_Y, c3z, c4x, DECAL_Y, c4z);
        veinN++;
      }
    }
    if (veinN > 0) {
      var veinGeo = track(new T.BufferGeometry());
      veinGeo.setAttribute('position', new T.Float32BufferAttribute(veinPos, 3));
      var veinMat = track(new T.MeshBasicMaterial({
        color: 0x6dffe6, transparent: true, opacity: 0.5, blending: T.AdditiveBlending, depthWrite: false,
        side: T.DoubleSide, fog: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2
      }));
      finishMesh(new T.Mesh(veinGeo, veinMat));
    }

    /* ---------- low spore motes hovering over the floor garden ---------- */
    var moteN = 0, mpos = new Float32Array(MOTE_N * 3), mcol = new Float32Array(MOTE_N * 3);
    while (moteN < MOTE_N && tests < TEST_CAP) {
      var mp = place(MOTE_R, 1);
      if (!mp) continue;
      mpos[moteN * 3] = mp.x;
      mpos[moteN * 3 + 1] = FLOOR_Y + 150 + rnd() * 1400;
      mpos[moteN * 3 + 2] = mp.z;
      col.setHex(MOTE_COLORS[moteN % MOTE_COLORS.length]);
      mcol[moteN * 3] = col.r; mcol[moteN * 3 + 1] = col.g; mcol[moteN * 3 + 2] = col.b;
      moteN++;
    }
    if (moteN > 0) {
      var spriteTex = null;
      try {
        var cv = document.createElement('canvas');
        cv.width = 64; cv.height = 64;
        var cx2 = cv.getContext('2d');
        if (cx2) {
          var gr = cx2.createRadialGradient(32, 32, 0, 32, 32, 32);
          gr.addColorStop(0, 'rgba(255,255,255,1)');
          gr.addColorStop(0.35, 'rgba(255,255,255,0.6)');
          gr.addColorStop(1, 'rgba(255,255,255,0)');
          cx2.fillStyle = gr;
          cx2.fillRect(0, 0, 64, 64);
          spriteTex = track(new T.CanvasTexture(cv));
        }
      } catch (err) { spriteTex = null; }
      var moteGeo = track(new T.BufferGeometry());
      moteGeo.setAttribute('position', new T.BufferAttribute(mpos, 3));
      moteGeo.setAttribute('color', new T.BufferAttribute(mcol, 3));
      moteGeo.setDrawRange(0, moteN);
      var moteMat = track(new T.PointsMaterial({
        size: 140, sizeAttenuation: true, vertexColors: true, map: spriteTex, transparent: true,
        opacity: 0.8, blending: T.AdditiveBlending, depthWrite: false, fog: true
      }));
      finishMesh(new T.Points(moteGeo, moteMat));
    }

    /* pulse the pool glow; nothing allocated per frame */
    if (poolMat && ctx.addAnimated) {
      ctx.addAnimated(function (t) {
        if (dead) return;
        poolMat.opacity = 0.45 + 0.12 * Math.sin(t * 0.9);
      });
    }

    ctx.add(group);

    return function () {
      dead = true;
      try { if (group.parent) group.parent.remove(group); } catch (err) {}
      try { group.clear(); } catch (err) {}
      disp.forEach(function (o) { try { o.dispose(); } catch (err) {} });
      disp.length = 0;
      meshes.length = 0;
      pools.length = 0;
      rims.length = 0;
      veinPos.length = 0;
      poolMat = null;
    };
  }
})();
