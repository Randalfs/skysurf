/* GALAXY CELESTIAL SKY RING - detail layer 3 for the 'galaxy' theme.
   Wraps the 'galaxy' ThemePack entry: the base apply (and any earlier layers) runs first, then this adds a ring of
   celestial bodies hanging HIGH in the sky, outside the course bounding box:
     BIG MOON, SMALL MOON        instanced spheres with vertex-coloured craters, no textures
     RINGED PLANET               sphere plus a tilted flat ring (instanced)
     SHATTERED MOON              squashed sphere plus 14 indigo shards on the course-facing side
     WHEEL STATION               torus wheel, 4 spokes, a hub, and 8 amber rim lights each
     SATELLITE SCATTER           260 small cyan/amber/blue octahedra high above the ring
   Clearance rules (checked in code, any body that fails is skipped):
     - Each body centre sits on the outside of the bounding-box rectangle, pushed straight out along that edge's
       normal by D, so its whole horizontal extent stays between 12000 and 20500 units outside the box. The track
       lies inside the box, so nothing here can sit between the camera and the track.
     - Each body's lowest point is at or above maxY + 2500, so every object is above the highest course point.
   Seven draw calls in total (one InstancedMesh per part). Opaque, fog receiving, no shadows, no additive blending,
   no per-frame work, no per-frame allocations, no external assets. Seeded PRNG (0x6A33), never Math.random.
   Geometry and materials are owned here and disposed on teardown; the group is removed from its parent.
   Classic script, Three.js r160 global THREE. Procedural only. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'galaxy') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('galaxy l3', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var PI = Math.PI, TAU = PI * 2, SEED = 0x6A33;
  var CLEAR_TOP = 2500, IN_MIN = 12000, OUT_MAX = 20500, SAT_COUNT = 260;
  var COL_BIG = 0x8fa0c8, COL_SMALL = 0xc9d0d8, COL_SHATTER = 0x3a4470;
  var COL_PLANET = [0x5c6a86, 0x7a5c9a], PAL_SAT = [0x6fd8ff, 0xeaf6ff, 0xffb347, 0x44aaff];

  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }

  function build(ctx) {
    var T = ctx.THREE || window.THREE, path = ctx.path || [];
    if (!T || path.length < 8) return null;
    var rnd = prng(SEED), made = [], group = new T.Group(), k, q, n = 0;

    /* ----- PRECOMPUTE: bounding box of every course point and the highest point ----- */
    var minX = 1e30, maxX = -1e30, minZ = 1e30, maxZ = -1e30, maxY = -1e30;
    for (k = 0; k < path.length; k++) {
      q = path[k] && path[k].p; if (!q) continue; n++;
      if (q[0] < minX) minX = q[0]; if (q[0] > maxX) maxX = q[0];
      if (q[2] < minZ) minZ = q[2]; if (q[2] > maxZ) maxZ = q[2];
      if (q[1] > maxY) maxY = q[1];
    }
    if (n < 8 || !isFinite(minX) || !isFinite(maxY)) return null;
    var W = maxX - minX, H = maxZ - minZ, P = 2 * (W + H);
    if (P <= 0) return null;
    var FLOOR_Y = maxY + CLEAR_TOP;                       /* no bottom may sit below this */
    var NB = clamp(Math.round(P / 22000), 6, 12);

    /* walk the rectangle perimeter by arc length u*P, then push straight out along that edge's normal by D */
    function perim(u, D) {
      var s = clamp(u, 0, 0.999999) * P, x, z, nx, nz;
      if (s < W) { x = minX + s; z = minZ; nx = 0; nz = -1; }
      else {
        s -= W;
        if (s < H) { x = maxX; z = minZ + s; nx = 1; nz = 0; }
        else {
          s -= H;
          if (s < W) { x = maxX - s; z = maxZ; nx = 0; nz = 1; }
          else { s -= W; x = minX; z = maxZ - s; nx = -1; nz = 0; }
        }
      }
      return { x: x + nx * D, z: z + nz * D, nx: nx, nz: nz };
    }
    /* horizontal distance from a point to the bounding rectangle (0 when inside) */
    function rectDist(x, z) {
      var dx = Math.max(minX - x, 0, x - maxX), dz = Math.max(minZ - z, 0, z - maxZ);
      return Math.sqrt(dx * dx + dz * dz);
    }
    /* whole horizontal extent of radius R must sit 12000..20500 units outside the rectangle */
    function bandOk(x, z, R) { var d = rectDist(x, z); return d >= IN_MIN + R && d <= OUT_MAX - R; }

    /* ----- PLAN: decide every body, shard and satellite (all PRNG draws happen here) ----- */
    var bodies = [], shards = [], sats = [];
    for (k = 0; k < NB; k++) {
      var u = (k + 0.2 + rnd() * 0.6) / NB, type = k % 6, s = 0, R, Rv;
      if (type === 0) { s = 2600 + rnd() * 1000; R = Rv = s; }                  /* big moon */
      else if (type === 3) { s = 1200 + rnd() * 700; R = Rv = s; }             /* small moon */
      else if (type === 2) { s = 1900 + rnd() * 300; R = Rv = 1.85 * s; }      /* ringed planet, R = ring outer */
      else if (type === 4) { s = 1500; R = Rv = 2700; }                         /* shattered moon */
      else { R = Rv = 1500; }                                                    /* wheel station */
      var D = 12000 + R + rnd() * (8500 - 2 * R);
      var pp = perim(u, D);
      var cy = maxY + CLEAR_TOP + Rv + rnd() * 5000;
      var b = { type: type, x: pp.x, y: cy, z: pp.z, s: s, R: R, Rv: Rv };
      if (type === 0) b.col = COL_BIG;
      else if (type === 3) b.col = COL_SMALL;
      else if (type === 4) b.col = COL_SHATTER;
      else if (type === 2) { b.ringZ = (rnd() * 2 - 1) * 0.4; b.col = COL_PLANET[rnd() < 0.5 ? 0 : 1]; }
      else { b.tx = 0.6 + rnd() * 0.8; b.ty = rnd() * TAU; }
      var bodyOk = bandOk(b.x, b.z, R) && (b.y - Rv >= FLOOR_Y);
      /* shattered moon: 14 shards in a half-disc on the course-facing side, within 2600 of the centre */
      if (type === 4) {
        var inward = Math.atan2(-pp.nz, -pp.nx), j, shardList = [];
        for (j = 0; j < 14; j++) {
          var th = inward + (rnd() - 0.5) * PI, rad = rnd() * 2600, sc = 120 + rnd() * 300;
          var sx = sc * (0.7 + rnd() * 0.6), sy = sc * (0.7 + rnd() * 0.6), sz = sc * (0.7 + rnd() * 0.6);
          var oy = (rnd() - 0.3) * 900, rx = rnd() * TAU, ry = rnd() * TAU, rz = rnd() * TAU;
          var shx = b.x + Math.cos(th) * rad, shz = b.z + Math.sin(th) * rad, shy = b.y + oy;
          var shMax = Math.max(sx, sy, sz);
          if (bodyOk && bandOk(shx, shz, shMax) && shy - shMax >= FLOOR_Y) {
            shardList.push({ x: shx, y: shy, z: shz, sx: sx, sy: sy, sz: sz, rx: rx, ry: ry, rz: rz });
          }
        }
        if (bodyOk) for (j = 0; j < shardList.length; j++) shards.push(shardList[j]);
      }
      if (bodyOk) bodies.push(b);
    }
    /* satellite scatter: perimeter placement at 12100..20400, always above the ring floor */
    for (k = 0; k < SAT_COUNT; k++) {
      var su = rnd(), sD = 12100 + rnd() * 8300, ss = 25 + rnd() * 45;
      var sp = perim(su, sD), sY = maxY + 2600 + rnd() * 11000, sCol = PAL_SAT[Math.floor(rnd() * PAL_SAT.length)];
      if (bandOk(sp.x, sp.z, ss) && sY - ss >= FLOOR_Y) sats.push({ x: sp.x, y: sY, z: sp.z, s: ss, col: sCol });
    }

    /* final assert: nothing may reach the flight space or fall under the floor, or it is dropped */
    var keep = [], bi;
    for (bi = 0; bi < bodies.length; bi++) {
      var bb = bodies[bi];
      if (bandOk(bb.x, bb.z, bb.R) && bb.y - bb.Rv >= FLOOR_Y) keep.push(bb);
    }
    bodies = keep;

    /* ----- COUNTS ----- */
    var sphereN = 0, ringN = 0, wheelN = 0, bIdx;
    for (bIdx = 0; bIdx < bodies.length; bIdx++) {
      var t = bodies[bIdx].type;
      if (t === 0 || t === 2 || t === 3 || t === 4) sphereN++;
      if (t === 2) ringN++;
      if (t === 1 || t === 5) wheelN++;
    }
    var lightN = wheelN * 8, spokeN = wheelN * 5, shardN = shards.length, satN = sats.length;

    /* ----- MATRIX HELPERS (one reused set) ----- */
    var M = new T.Matrix4(), V = new T.Vector3(), Sc = new T.Vector3(), Qa = new T.Quaternion(), Qb = new T.Quaternion();
    var Eu = new T.Euler(), C = new T.Color(), ZAX = new T.Vector3(0, 0, 1), L = new T.Vector3();
    function place(mesh, idx, x, y, z, quat, sx, sy, sz) {
      V.set(x, y, z); Sc.set(sx, sy, sz); M.compose(V, quat, Sc); mesh.setMatrixAt(idx, M);
    }
    function mkMat(params) { var m = new T.MeshLambertMaterial(params); made.push(m); return m; }
    function mkBasic(params) { var m = new T.MeshBasicMaterial(params); made.push(m); return m; }
    function mkInst(geo, mat, count) {
      made.push(geo);
      var m = new T.InstancedMesh(geo, mat, count);
      m.count = count; m.castShadow = false; m.receiveShadow = false;
      m.frustumCulled = false; m.matrixAutoUpdate = false;
      group.add(m); return m;
    }

    /* ----- 1. SPHERES: moons and planets (craters and banding through a vertex colour attribute) ----- */
    if (sphereN > 0) {
      var sGeo = new T.SphereGeometry(1, 20, 14), sPos = sGeo.attributes.position, sN = sPos.count;
      var sCol = new Float32Array(sN * 3), craters = [], ci, cc;
      for (ci = 0; ci < 6; ci++) {
        var cx = rnd() * 2 - 1, cyy = rnd() * 2 - 1, cz = rnd() * 2 - 1, cl = Math.sqrt(cx * cx + cyy * cyy + cz * cz) || 1;
        craters.push([cx / cl, cyy / cl, cz / cl]);
      }
      for (ci = 0; ci < sN; ci++) {
        var px = sPos.getX(ci), py = sPos.getY(ci), pz = sPos.getZ(ci);
        var v = 0.9 + 0.1 * Math.sin(py * 7 + 0.6 * Math.sin(px * 3 + pz * 2)) + (rnd() - 0.5) * 0.1;
        for (cc = 0; cc < craters.length; cc++) {
          if (px * craters[cc][0] + py * craters[cc][1] + pz * craters[cc][2] > 0.93) v *= 0.88;
        }
        v = clamp(v, 0.75, 1);
        sCol[ci * 3] = v; sCol[ci * 3 + 1] = v; sCol[ci * 3 + 2] = Math.min(1, v * 1.04);
      }
      sGeo.setAttribute('color', new T.Float32BufferAttribute(sCol, 3)); made.push(sGeo);
      var sMat = mkMat({ color: 0xffffff, vertexColors: true, fog: true });
      var sphereMesh = mkInst(sGeo, sMat, sphereN), si = 0;
      Qa.set(0, 0, 0, 1);
      for (bIdx = 0; bIdx < bodies.length; bIdx++) {
        var sb = bodies[bIdx];
        if (sb.type !== 0 && sb.type !== 2 && sb.type !== 3 && sb.type !== 4) continue;
        var isShatter = sb.type === 4;
        place(sphereMesh, si, sb.x, sb.y, sb.z, Qa, sb.s, isShatter ? sb.s * 0.8 : sb.s, sb.s);
        C.setHex(sb.col); sphereMesh.setColorAt(si, C);
        si++;
      }
      if (sphereMesh.instanceColor) sphereMesh.instanceColor.needsUpdate = true;
      sphereMesh.instanceMatrix.needsUpdate = true;
    }

    /* ----- 2. PLANET RINGS: flat tilted rings around the ringed planets ----- */
    if (ringN > 0) {
      var rGeo = new T.RingGeometry(1.3, 1.85, 48);
      var rMat = mkMat({ color: 0xc9b48a, side: T.DoubleSide, fog: true });
      var ringMesh = mkInst(rGeo, rMat, ringN), ri = 0;
      for (bIdx = 0; bIdx < bodies.length; bIdx++) {
        var rb = bodies[bIdx];
        if (rb.type !== 2) continue;
        Eu.set(PI / 2 + 0.35, 0, rb.ringZ); Qa.setFromEuler(Eu);
        place(ringMesh, ri, rb.x, rb.y, rb.z, Qa, rb.s, rb.s, rb.s);
        ri++;
      }
      ringMesh.instanceMatrix.needsUpdate = true;
    }

    /* ----- 3. SHARDS: faceted indigo rock around the shattered moon ----- */
    if (shardN > 0) {
      var shGeo = new T.DodecahedronGeometry(1, 0);
      var shMat = mkMat({ color: COL_SHATTER, flatShading: true, fog: true });
      var shardMesh = mkInst(shGeo, shMat, shardN), shi;
      for (shi = 0; shi < shardN; shi++) {
        var sh = shards[shi];
        Eu.set(sh.rx, sh.ry, sh.rz); Qa.setFromEuler(Eu);
        place(shardMesh, shi, sh.x, sh.y, sh.z, Qa, sh.sx, sh.sy, sh.sz);
      }
      shardMesh.instanceMatrix.needsUpdate = true;
    }

    /* ----- 4-7. WHEEL STATIONS: wheel, spokes and hub, rim lights ----- */
    if (wheelN > 0) {
      var wGeo = new T.TorusGeometry(1300, 110, 6, 28);
      var wMat = mkMat({ color: 0x9aa2ad, fog: true });
      var wheelMesh = mkInst(wGeo, wMat, wheelN);

      var bxGeo = new T.BoxGeometry(1, 1, 1);
      var bxMat = mkMat({ color: 0x5c6a86, fog: true });
      var spokeMesh = mkInst(bxGeo, bxMat, spokeN), spi = 0;

      var lGeo = new T.OctahedronGeometry(60, 0);
      var lMat = mkBasic({ color: 0xffb347, fog: true });
      var lightMesh = mkInst(lGeo, lMat, lightN), li = 0;

      var wi = 0, a, j2, lx, ly;
      for (bIdx = 0; bIdx < bodies.length; bIdx++) {
        var wb = bodies[bIdx];
        if (wb.type !== 1 && wb.type !== 5) continue;
        var tilt = new T.Quaternion().setFromEuler(new T.Euler(wb.tx, wb.ty, 0));
        /* wheel */
        place(wheelMesh, wi, wb.x, wb.y, wb.z, tilt, 1, 1, 1);
        /* four spokes through the centre, angles k*PI/4 */
        for (j2 = 0; j2 < 4; j2++) {
          a = j2 * PI / 4;
          Qa.setFromAxisAngle(ZAX, a); Qb.copy(tilt).multiply(Qa);
          place(spokeMesh, spi, wb.x, wb.y, wb.z, Qb, 2500, 70, 70); spi++;
        }
        /* hub */
        place(spokeMesh, spi, wb.x, wb.y, wb.z, tilt, 360, 360, 360); spi++;
        /* eight amber lights evenly around the rim */
        for (j2 = 0; j2 < 8; j2++) {
          a = j2 * PI / 4; lx = Math.cos(a) * 1300; ly = Math.sin(a) * 1300;
          L.set(lx, ly, 0).applyQuaternion(tilt);
          place(lightMesh, li, wb.x + L.x, wb.y + L.y, wb.z + L.z, tilt, 1, 1, 1); li++;
        }
        wi++;
      }
      wheelMesh.instanceMatrix.needsUpdate = true;
      spokeMesh.instanceMatrix.needsUpdate = true;
      lightMesh.instanceMatrix.needsUpdate = true;
    }

    /* ----- 8. SATELLITE SCATTER: small bright octahedra high above the ring ----- */
    if (satN > 0) {
      var stGeo = new T.OctahedronGeometry(1, 0);
      var stMat = mkBasic({ color: 0xffffff, fog: true });
      var satMesh = mkInst(stGeo, stMat, satN), sti;
      Qa.set(0, 0, 0, 1);
      for (sti = 0; sti < satN; sti++) {
        var se = sats[sti];
        place(satMesh, sti, se.x, se.y, se.z, Qa, se.s, se.s, se.s);
        C.setHex(se.col); satMesh.setColorAt(sti, C);
      }
      if (satMesh.instanceColor) satMesh.instanceColor.needsUpdate = true;
      satMesh.instanceMatrix.needsUpdate = true;
    }

    /* ----- ATTACH ----- */
    group.userData.celestial = 1;
    if (typeof ctx.add === 'function') ctx.add(group);
    else if (ctx.scene && ctx.scene.add) ctx.scene.add(group);
    else {
      made.forEach(function (o) { try { o.dispose(); } catch (e3) {} });
      return null;
    }
    return function () {
      try { if (group.parent) group.parent.remove(group); } catch (e2) {}
      made.forEach(function (o) { try { o.dispose(); } catch (e3) {} });
    };
  }
})();
