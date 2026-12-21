/* ROCKET LEAGUE - detail layer 4: sky features only.
   Wraps the base 'rocketleague' theme (theme_rocketleague.js) and fills the empty night sky above the stadium with a
   holographic hex forcefield (blue and orange hex shards on a dome with glowing outlines), halo rings, static drifting
   airships with running lights, a star field and a few distant sky beams. Nothing lives at or below the highest course
   point + 3000 (SKY0), and every object (except single-pixel stars) sits 12000+R sideways from every course point, so
   the sky never enters the flight space or sits between the camera and the track.
   Seven draw calls in total. No shadows, no per-frame allocations; the one animation callback only writes opacities. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'rocketleague') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) { var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('rocketleague l4', e); }
    return function () { try { if (typeof d1 === 'function') d1(); } catch (e) {} try { if (typeof d2 === 'function') d2(); } catch (e) {} }; };

  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function norm3(v) { var l = Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }
  function cross3(a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }

  var BLUE = 0x2ab4ff, ORANGE = 0xff7a1a, WHITE = 0xffffff;
  var HEX_R = 900, HEX_SP = 1600, MIN_TRACK = 12000;
  /* ten hex offsets on the lattice (units of HEX_SP), adjacent to each other: one cluster is ten hexes */
  var HEX_OFF = [[0, 0], [1, 0], [0.5, 0.866], [-0.5, 0.866], [-1, 0], [-0.5, -0.866], [0.5, -0.866], [1.5, 0.866], [-1.5, 0.866], [0, 1.732]];

  function build(ctx) {
    var T = ctx.THREE || window.THREE;
    if (!T || !ctx.path || ctx.path.length < 8 || !ctx.add) return null;
    var PATH = ctx.path, PL = PATH.length, q, k, t, a;
    var PX = new Float64Array(PL), PY = new Float64Array(PL), PZ = new Float64Array(PL);
    var RX = new Float64Array(PL), RZ = new Float64Array(PL);
    var globalMaxY = -1e18, minX = 1e18, maxX = -1e18, minZ = 1e18, maxZ = -1e18;
    for (q = 0; q < PL; q++) {
      var P = PATH[q].p, Rr = PATH[q].r;
      PX[q] = P[0]; PY[q] = P[1]; PZ[q] = P[2];
      if (P[1] > globalMaxY) globalMaxY = P[1];
      if (P[0] < minX) minX = P[0]; if (P[0] > maxX) maxX = P[0];
      if (P[2] < minZ) minZ = P[2]; if (P[2] > maxZ) maxZ = P[2];
      var rx = Rr ? Rr[0] : 1, rz = Rr ? Rr[2] : 0, rl = Math.sqrt(rx * rx + rz * rz);
      if (rl < 1e-6) { rx = 1; rz = 0; rl = 1; }
      RX[q] = rx / rl; RZ[q] = rz / rl;
    }
    var cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2, SKY0 = globalMaxY + 3000;
    var DX = cx, DY = globalMaxY, DZ = cz;   /* dome centre the hex clusters face */
    var rnd = prng(9404);

    /* minimum horizontal distance from (x,z) to any course point */
    function clear(x, z) {
      var best = 1e18, q2, dx, dz, d;
      for (q2 = 0; q2 < PL; q2++) { dx = x - PX[q2]; dz = z - PZ[q2]; d = dx * dx + dz * dz; if (d < best) best = d; }
      return Math.sqrt(best);
    }
    /* 20 random candidates on either side of the course; fn(x,z) returns a truthy piece or null */
    function pick(R, minC, fn) {
      for (var tr = 0; tr < 20; tr++) {
        var idx = Math.min(PL - 1, Math.floor(rnd() * PL)), side = rnd() < 0.5 ? -1 : 1;
        var lat = minC + rnd() * 10000;
        var x = PX[idx] + RX[idx] * side * lat, z = PZ[idx] + RZ[idx] * side * lat;
        var c = clear(x, z);
        if (c < minC || c > 30000 - R) continue;
        var o = fn(x, z);
        if (o) return o;
      }
      return null;
    }

    var group = new T.Group();
    var geos = [], mats = [], meshes = [];
    var M = new T.Matrix4(), V = new T.Vector3(), Qd = new T.Quaternion(), S = new T.Vector3(), E = new T.Euler();
    var ZA = new T.Vector3(0, 0, 1), YA = new T.Vector3(0, 1, 0);
    var shardMat = null, lightMat = null;

    function col(hex, b) { var c = new T.Color(hex); c.multiplyScalar(b); return c; }

    /* ---- 1 + 2. hex forcefield: six clusters of ten hexes on a dome, plus merged outlines ---- */
    var hexes = [];   /* { x,y,z, u,v,n, c (Color), b } */
    var clusterColours = [BLUE, BLUE, ORANGE, BLUE, BLUE, ORANGE];
    function buildCluster(x, y, z, colHex) {
      var nrm = norm3([DX - x, DY - y, DZ - z]);
      var u = norm3(cross3([0, 1, 0], nrm));
      var v = cross3(nrm, u);
      var sl = Math.sqrt(Math.max(0, 1 - nrm[1] * nrm[1]));
      var out = [], kk;
      for (kk = 0; kk < HEX_OFF.length; kk++) {
        var lu = HEX_OFF[kk][0] * HEX_SP, lv = HEX_OFF[kk][1] * HEX_SP;
        var hx = x + u[0] * lu + v[0] * lv, hy = y + u[1] * lu + v[1] * lv, hz = z + u[2] * lu + v[2] * lv;
        if (hy - HEX_R * sl < SKY0) return null;
        if (clear(hx, hz) < MIN_TRACK + HEX_R) return null;
        out.push({ x: hx, y: hy, z: hz, u: u, v: v, n: nrm, c: colHex, b: 0.5 + rnd() * 0.5 });
      }
      return out;
    }
    for (k = 0; k < 6; k++) {
      var cl = pick(3500, MIN_TRACK + 3500, function (x, z) {
        var y = SKY0 + 3500 + rnd() * 5000;
        return buildCluster(x, y, z, clusterColours[k]);
      });
      if (cl) for (t = 0; t < cl.length; t++) hexes.push(cl[t]);
    }
    if (hexes.length) {
      var shardGeo = new T.CircleGeometry(1, 6);
      shardMat = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.22, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: true });
      geos.push(shardGeo); mats.push(shardMat);
      var shards = new T.InstancedMesh(shardGeo, shardMat, hexes.length);
      var lineArr = new Float32Array(hexes.length * 6 * 2 * 3), lineCol = new Float32Array(hexes.length * 6 * 2 * 3);
      var uu = new T.Vector3(), vv = new T.Vector3(), nn = new T.Vector3();
      for (var h = 0; h < hexes.length; h++) {
        var hx2 = hexes[h];
        uu.set(hx2.u[0] * HEX_R, hx2.u[1] * HEX_R, hx2.u[2] * HEX_R);
        vv.set(hx2.v[0] * HEX_R, hx2.v[1] * HEX_R, hx2.v[2] * HEX_R);
        nn.set(hx2.n[0], hx2.n[1], hx2.n[2]);
        M.makeBasis(uu, vv, nn);
        M.setPosition(hx2.x, hx2.y, hx2.z);
        shards.setMatrixAt(h, M);
        shards.setColorAt(h, col(hx2.c, hx2.b));
        /* the six edges of this hex, in the same frame as the shard */
        var cc = col(hx2.c, hx2.b), e;
        for (e = 0; e < 6; e++) {
          for (var end = 0; end < 2; end++) {
            var th = (e + end) * Math.PI / 3, ca = Math.cos(th) * HEX_R, sa = Math.sin(th) * HEX_R;
            var o = (h * 6 + e) * 6 + end * 3;
            lineArr[o] = hx2.x + hx2.u[0] * ca + hx2.v[0] * sa;
            lineArr[o + 1] = hx2.y + hx2.u[1] * ca + hx2.v[1] * sa;
            lineArr[o + 2] = hx2.z + hx2.u[2] * ca + hx2.v[2] * sa;
            lineCol[o] = cc.r; lineCol[o + 1] = cc.g; lineCol[o + 2] = cc.b;
          }
        }
      }
      shards.instanceMatrix.needsUpdate = true;
      if (shards.instanceColor) shards.instanceColor.needsUpdate = true;
      shards.frustumCulled = false; shards.castShadow = false; shards.receiveShadow = false;
      group.add(shards); meshes.push(shards);

      var lineGeo = new T.BufferGeometry();
      lineGeo.setAttribute('position', new T.BufferAttribute(lineArr, 3));
      lineGeo.setAttribute('color', new T.BufferAttribute(lineCol, 3));
      var lineMat = new T.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.6, blending: T.AdditiveBlending, depthWrite: false, fog: true });
      var lines = new T.LineSegments(lineGeo, lineMat);
      lines.frustumCulled = false;
      geos.push(lineGeo); mats.push(lineMat);
      group.add(lines); meshes.push(lines);
    }

    /* ---- 3. halo rings: five tilted tori, the lowest point of each sits above SKY0 ---- */
    var rings = [];
    for (k = 0; k < 5; k++) {
      var RR = 2500 + rnd() * 1500, tilt = rnd() * 0.5, ph = rnd() * 2 * Math.PI;
      var nrmR = [Math.sin(tilt) * Math.cos(ph), Math.cos(tilt), Math.sin(tilt) * Math.sin(ph)];
      var rg = pick(RR, MIN_TRACK + RR, function (x, z) {
        var y = SKY0 + RR * Math.sin(tilt) + RR * 0.02 + 300 + rnd() * 4000;
        return { x: x, y: y, z: z };
      });
      if (rg) rings.push({ x: rg.x, y: rg.y, z: rg.z, R: RR, n: nrmR, c: (k % 3 === 2) ? ORANGE : BLUE });
    }
    if (rings.length) {
      var ringGeo = new T.TorusGeometry(1, 0.01, 6, 64);
      var ringMat = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7, fog: true });
      geos.push(ringGeo); mats.push(ringMat);
      var ringMesh = new T.InstancedMesh(ringGeo, ringMat, rings.length);
      var ZN = new T.Vector3();
      for (var r = 0; r < rings.length; r++) {
        var rg2 = rings[r];
        Qd.setFromUnitVectors(ZA, ZN.set(rg2.n[0], rg2.n[1], rg2.n[2]));
        M.compose(V.set(rg2.x, rg2.y, rg2.z), Qd, S.set(rg2.R, rg2.R, rg2.R));
        ringMesh.setMatrixAt(r, M);
        ringMesh.setColorAt(r, col(rg2.c, 0.7));
      }
      ringMesh.instanceMatrix.needsUpdate = true;
      if (ringMesh.instanceColor) ringMesh.instanceColor.needsUpdate = true;
      ringMesh.frustumCulled = false; ringMesh.castShadow = false; ringMesh.receiveShadow = false;
      group.add(ringMesh); meshes.push(ringMesh);
    }

    /* ---- 4. airships: fourteen static ellipsoid hulls with running lights ---- */
    var ships = [];
    for (k = 0; k < 14; k++) {
      var sh = pick(700, MIN_TRACK + 700, function (x, z) {
        return { x: x, y: SKY0 + 220 + rnd() * 6000, z: z, yaw: rnd() * 2 * Math.PI };
      });
      if (sh) ships.push(sh);
    }
    if (ships.length) {
      var airGeo = new T.SphereGeometry(1, 10, 8);
      var airMat = new T.MeshStandardMaterial({ color: 0x0c1238, metalness: 0.6, roughness: 0.4 });
      geos.push(airGeo); mats.push(airMat);
      var airMesh = new T.InstancedMesh(airGeo, airMat, ships.length);
      var lightPos = new Float32Array(ships.length * 3 * 3), lightCol = new Float32Array(ships.length * 3 * 3);
      var cNose = new T.Color(0xddeeff), cTail = new T.Color(0xff7a1a), cBelly = new T.Color(0x2ab4ff);
      for (var s = 0; s < ships.length; s++) {
        var sp = ships[s], cy = Math.cos(sp.yaw), sy = Math.sin(sp.yaw);
        Qd.setFromAxisAngle(YA, sp.yaw);
        M.compose(V.set(sp.x, sp.y, sp.z), Qd, S.set(700, 220, 220));
        airMesh.setMatrixAt(s, M);
        /* nose (+x local), tail (-x local), belly (-y local), rotated by the yaw */
        var lp = [
          [sp.x + 700 * cy, sp.y, sp.z - 700 * sy, cNose],
          [sp.x - 700 * cy, sp.y, sp.z + 700 * sy, cTail],
          [sp.x, sp.y - 220, sp.z, cBelly]
        ];
        for (var l = 0; l < 3; l++) {
          var io = (s * 3 + l) * 3;
          lightPos[io] = lp[l][0]; lightPos[io + 1] = lp[l][1]; lightPos[io + 2] = lp[l][2];
          lightCol[io] = lp[l][3].r; lightCol[io + 1] = lp[l][3].g; lightCol[io + 2] = lp[l][3].b;
        }
      }
      airMesh.instanceMatrix.needsUpdate = true;
      airMesh.frustumCulled = false; airMesh.castShadow = false; airMesh.receiveShadow = false;
      group.add(airMesh); meshes.push(airMesh);

      var lightGeo = new T.BufferGeometry();
      lightGeo.setAttribute('position', new T.BufferAttribute(lightPos, 3));
      lightGeo.setAttribute('color', new T.BufferAttribute(lightCol, 3));
      lightMat = new T.PointsMaterial({ size: 180, vertexColors: true, blending: T.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.9, fog: false });
      var lightPts = new T.Points(lightGeo, lightMat);
      lightPts.frustumCulled = false;
      geos.push(lightGeo); mats.push(lightMat);
      group.add(lightPts); meshes.push(lightPts);
    }

    /* ---- 5. stars: 900 points on the upper sky dome, elevation above 25 degrees only ---- */
    var STAR_N = 900, starPos = new Float32Array(STAR_N * 3), starCol = new Float32Array(STAR_N * 3);
    for (var si = 0; si < STAR_N; si++) {
      var th = rnd() * 2 * Math.PI, el = (25 + rnd() * 65) * Math.PI / 180, rr = 45000 * Math.cos(el);
      starPos[si * 3] = cx + rr * Math.cos(th);
      starPos[si * 3 + 1] = globalMaxY + 45000 * Math.sin(el);
      starPos[si * 3 + 2] = cz + rr * Math.sin(th);
      var pick2 = rnd(), sc = new T.Color(pick2 < 0.7 ? WHITE : pick2 < 0.92 ? 0xbfe6ff : 0xffd9b0);
      var bright = 0.55 + rnd() * 0.45;
      starCol[si * 3] = sc.r * bright; starCol[si * 3 + 1] = sc.g * bright; starCol[si * 3 + 2] = sc.b * bright;
    }
    var starGeo = new T.BufferGeometry();
    starGeo.setAttribute('position', new T.BufferAttribute(starPos, 3));
    starGeo.setAttribute('color', new T.BufferAttribute(starCol, 3));
    var starMat = new T.PointsMaterial({ size: 3, sizeAttenuation: false, vertexColors: true, transparent: true, opacity: 0.8, depthWrite: false, fog: false });
    var stars = new T.Points(starGeo, starMat);
    stars.frustumCulled = false;
    geos.push(starGeo); mats.push(starMat);
    group.add(stars); meshes.push(stars);

    /* ---- 6. distant sky beams: tall faint shafts standing in the sky, base above SKY0 ---- */
    var beams = [];
    for (k = 0; k < 10; k++) {
      var bm = pick(2300, 16000, function (x, z) {
        return { x: x, y: SKY0 + 300 + rnd() * 4000, z: z, tx: 0, tz: 0, c: [BLUE, WHITE, ORANGE][Math.floor(rnd() * 3)] };
      });
      if (bm) {
        a = rnd() * 0.25; var ph2 = rnd() * 2 * Math.PI;
        bm.tx = a * Math.cos(ph2); bm.tz = a * Math.sin(ph2);
        beams.push(bm);
      }
    }
    if (beams.length) {
      var beamGeo = new T.CylinderGeometry(0.2, 1, 1, 12, 1, true);
      beamGeo.translate(0, 0.5, 0);
      var beamMat = new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.12, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: true });
      geos.push(beamGeo); mats.push(beamMat);
      var beamMesh = new T.InstancedMesh(beamGeo, beamMat, beams.length);
      for (var bi = 0; bi < beams.length; bi++) {
        var bb = beams[bi];
        E.set(bb.tx, 0, bb.tz, 'XYZ'); Qd.setFromEuler(E);
        M.compose(V.set(bb.x, bb.y, bb.z), Qd, S.set(500, 7000, 500));
        beamMesh.setMatrixAt(bi, M);
        beamMesh.setColorAt(bi, col(bb.c, 0.35));
      }
      beamMesh.instanceMatrix.needsUpdate = true;
      if (beamMesh.instanceColor) beamMesh.instanceColor.needsUpdate = true;
      beamMesh.frustumCulled = false; beamMesh.castShadow = false; beamMesh.receiveShadow = false;
      group.add(beamMesh); meshes.push(beamMesh);
    }

    if (!group.children.length) return null;
    ctx.add(group);

    /* ---- one animation callback: only writes numbers to existing materials ---- */
    if (typeof ctx.addAnimated === 'function') {
      ctx.addAnimated(function (time) {
        if (shardMat) shardMat.opacity = 0.18 + 0.06 * Math.sin(time * 0.6);
        if (lightMat) lightMat.opacity = 0.6 + 0.3 * Math.sin(time * 3.1);
      });
    }

    return function () {
      try { if (group.parent) group.parent.remove(group); } catch (e) {}
      for (var m = 0; m < meshes.length; m++) { try { meshes[m].dispose(); } catch (e) {} }
      for (var g = 0; g < geos.length; g++) { try { geos[g].dispose(); } catch (e) {} }
      for (var mt = 0; mt < mats.length; mt++) { try { mats[mt].dispose(); } catch (e) {} }
      meshes.length = 0; geos.length = 0; mats.length = 0; hexes.length = 0; rings.length = 0; ships.length = 0; beams.length = 0;
      shardMat = null; lightMat = null;
    };
  }
})();
