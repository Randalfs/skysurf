/* THUNDER - sky layer 4 'STORM SHELF' for the 'thunder' theme (Thunder God).
   Wraps the base 'thunder' theme (theme_thunder.js) and adds huge dark anvil thunderclouds hanging high and well off
   to the sides of the course. Each cloud is a flat-bottomed shelf of storm puffs (same material as the base theme's
   storm puffs) with a soft electric-blue belly glow underneath that flickers like sheet lightning, and about every
   second cloud hangs a short jagged bolt.
   Zone: cloud centre 9500-11000 units sideways from the nearest course point (edge at least 8000 clear), and the
   cloud's lowest point at least 3500 units above the highest course point within 14000. Nothing is at or below track
   altitude and nothing is over the course. Placement is computed from ctx.path on every apply, with a fixed seed.
   Up to 30 clouds. Draw calls: 1 puff InstancedMesh + 3 glow InstancedMeshes (one per flicker group) + 1 bolt
   LineSegments = 5. No shadows, no textures, no external assets, no per-frame allocations. Geometry and materials
   are disposed on teardown. Classic script, Three.js r160 global THREE, ES5 style. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'thunder') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('thunder l4', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var SHELF_R = 1500;          /* horizontal footprint radius of one whole cloud */
  var RISE = 3500;             /* cloud lowest point sits this far above the highest course point within REACH */
  var REACH = 14000;
  var PLACE_MIN = 9500, PLACE_MAX = 11000;
  var MAX_CLOUDS = 30, IDX_STEP = 30, IDX_START = 10;
  var PUFF_COL = 0x2a3348, PUFF_EMI = 0x0a1020;
  var GLOW_COL = 0x6ab8ff, FLASH_COL = 0xdfeaff;
  var GLOW_Y = 420, GLOW_R = 1100;   /* belly glow sits 420 under the cloud centre base, radius 1100 */
  var BOLT_SEG = 6, BOLT_AMP = 90;

  function prng(seed) {
    var s = seed >>> 0;
    return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  }

  function build(ctx) {
    var T = ctx.THREE || window.THREE, path = ctx.path || [], NP = path.length;
    if (!T || NP < 8 || !ctx.add) return null;

    var rnd = prng(0x5e7a4c), dead = false, i, j, k, g;

    /* nearest course point and highest course point within reach, both horizontal */
    function scan(x, z, reach) {
      var best = Infinity, bi = 0, a, dx, dz, d, maxY = -Infinity;
      for (a = 0; a < NP; a++) {
        dx = path[a].p[0] - x; dz = path[a].p[2] - z;
        d = Math.sqrt(dx * dx + dz * dz);
        if (d < best) { best = d; bi = a; }
      }
      for (a = 0; a < NP; a++) {
        dx = path[a].p[0] - x; dz = path[a].p[2] - z;
        d = Math.sqrt(dx * dx + dz * dz);
        if (d < reach && path[a].p[1] > maxY) maxY = path[a].p[1];
      }
      if (maxY === -Infinity) maxY = path[bi].p[1];
      return { d: best, i: bi, maxY: maxY };
    }

    /* placement: alternate sides along the course, first accepted lateral offset wins */
    var clouds = [], side = -1, idx, count = 0;
    for (idx = IDX_START; idx < NP - 5 && count < MAX_CLOUDS; idx += IDX_STEP, side = -side) {
      var fr = path[idx], rx = fr.r[0], rz = fr.r[2], rl = Math.sqrt(rx * rx + rz * rz), hit = null, lat;
      if (rl < 1e-6) continue;
      rx /= rl; rz /= rl;
      for (lat = 10000; lat <= 10900; lat += 300) {
        var cx = fr.p[0] + rx * side * lat, cz = fr.p[2] + rz * side * lat, s = scan(cx, cz, REACH);
        if (s.d >= PLACE_MIN && s.d <= PLACE_MAX) { hit = { x: cx, z: cz, s: s }; break; }
      }
      if (!hit) continue;
      clouds.push({
        x: hit.x, z: hit.z,
        by: hit.s.maxY + RISE + rnd() * 1500,      /* cloud lowest point (bolt tip / flat base) */
        yaw: rnd() * Math.PI * 2,
        bolt: (clouds.length % 2 === 0)
      });
      count++;
    }
    if (!clouds.length) return null;

    /* collect puff instances and glow/bolt membership */
    var puffs = [], glowsBy = [[], [], []], bolts = [];
    for (k = 0; k < clouds.length; k++) {
      var c = clouds[k], cY = Math.cos(c.yaw), sY = Math.sin(c.yaw), cyc = c.by + 900;
      puffs.push({ x: c.x, y: cyc, z: c.z, sx: 1300, sy: 480, sz: 950, yaw: c.yaw });
      for (j = 0; j < 6; j++) {
        var psx = 450 + rnd() * 300, psy = 260 + rnd() * 120, psz = 400 + rnd() * 250;
        var mx = Math.max(psx, psz), rOff = rnd() * Math.min(800, 1470 - mx), ang = rnd() * Math.PI * 2;
        var ox = Math.cos(ang) * rOff, oz = Math.sin(ang) * rOff, oy = -100 + rnd() * 300;
        puffs.push({
          x: c.x + ox * cY + oz * sY, y: cyc + oy, z: c.z - ox * sY + oz * cY,
          sx: psx, sy: psy, sz: psz, yaw: c.yaw
        });
      }
      glowsBy[k % 3].push(k);
      if (c.bolt) bolts.push(k);
    }

    var group = new T.Group();
    var m4 = new T.Matrix4(), pos = new T.Vector3(), scl = new T.Vector3();
    var qua = new T.Quaternion(), eul = new T.Euler();

    function finishMesh(mesh, order) {
      mesh.castShadow = false; mesh.receiveShadow = false; mesh.frustumCulled = false;
      mesh.matrixAutoUpdate = false; mesh.updateMatrix();
      if (mesh.instanceMatrix) mesh.instanceMatrix.needsUpdate = true;
      if (order) mesh.renderOrder = order;
      group.add(mesh);
    }

    /* 1. storm puffs: one InstancedMesh for every puff of every cloud */
    var puffGeo = new T.IcosahedronGeometry(1, 1);
    var puffMat = new T.MeshStandardMaterial({
      color: PUFF_COL, roughness: 1, metalness: 0, emissive: PUFF_EMI, emissiveIntensity: 0.6
    });
    var puffMesh = new T.InstancedMesh(puffGeo, puffMat, puffs.length);
    for (i = 0; i < puffs.length; i++) {
      var P = puffs[i];
      pos.set(P.x, P.y, P.z); scl.set(P.sx, P.sy, P.sz);
      eul.set(0, P.yaw, 0); qua.setFromEuler(eul);
      m4.compose(pos, qua, scl);
      puffMesh.setMatrixAt(i, m4);
    }
    finishMesh(puffMesh, 0);

    /* 2-4. belly glows: three InstancedMeshes, each with its own material so the flickers are independent */
    var glowGeo = new T.CircleGeometry(1, 24);
    glowGeo.rotateX(Math.PI / 2);                  /* faces down */
    var glowMats = [], glowMeshes = [];
    for (g = 0; g < 3; g++) {
      glowMats[g] = new T.MeshBasicMaterial({
        color: GLOW_COL, transparent: true, opacity: 0, blending: T.AdditiveBlending,
        depthWrite: false, fog: false, side: T.DoubleSide
      });
      if (!glowsBy[g].length) continue;
      var gm = new T.InstancedMesh(glowGeo, glowMats[g], glowsBy[g].length);
      for (i = 0; i < glowsBy[g].length; i++) {
        var gc = clouds[glowsBy[g][i]];
        pos.set(gc.x, gc.by + GLOW_Y, gc.z); scl.set(GLOW_R, GLOW_R, GLOW_R); qua.set(0, 0, 0, 1);
        m4.compose(pos, qua, scl);
        gm.setMatrixAt(i, m4);
      }
      finishMesh(gm, 2);
      glowMeshes.push(gm);
    }

    /* 5. hanging bolts: one LineSegments, world-space zigzags from the belly down to the cloud's lowest point */
    var boltGeo = null, boltMat = null, boltLine = null;
    if (bolts.length) {
      var bp = [], b, v;
      for (b = 0; b < bolts.length; b++) {
        var bc = clouds[bolts[b]], vx = [], vy = [], vz = [];
        for (j = 0; j <= BOLT_SEG; j++) {
          var t01 = j / BOLT_SEG;
          if (j === 0 || j === BOLT_SEG) { vx.push(0); vz.push(0); }
          else {
            vx.push((j % 2 ? 1 : -1) * (BOLT_AMP * 0.5 + rnd() * BOLT_AMP * 0.5));
            vz.push((rnd() * 2 - 1) * 40);
          }
          vy.push(bc.by + GLOW_Y - GLOW_Y * t01);
        }
        for (v = 0; v < BOLT_SEG; v++) {
          bp.push(bc.x + vx[v], vy[v], bc.z + vz[v]);
          bp.push(bc.x + vx[v + 1], vy[v + 1], bc.z + vz[v + 1]);
        }
      }
      boltGeo = new T.BufferGeometry();
      boltGeo.setAttribute('position', new T.Float32BufferAttribute(bp, 3));
      boltMat = new T.LineBasicMaterial({
        color: FLASH_COL, transparent: true, opacity: 0, blending: T.AdditiveBlending,
        depthWrite: false, fog: false
      });
      boltLine = new T.LineSegments(boltGeo, boltMat);
      boltLine.castShadow = false; boltLine.receiveShadow = false; boltLine.frustumCulled = false;
      boltLine.matrixAutoUpdate = false; boltLine.updateMatrix(); boltLine.renderOrder = 2;
      group.add(boltLine);
    }

    ctx.add(group);

    /* flicker: each glow group has a level that decays and jumps back to 1 on its own schedule */
    var L = new Float32Array(3), N = new Float32Array(3);
    for (g = 0; g < 3; g++) N[g] = 0.8 + g * 1.1;
    ctx.addAnimated(function (t, dt) {
      if (dead) return;
      dt = dt || 0.016;
      var gg, ps, decay = Math.exp(-dt * 5);
      for (gg = 0; gg < 3; gg++) {
        L[gg] *= decay;
        if (t > N[gg]) {
          L[gg] = 1;
          ps = (Math.sin(t * 12.9898 + gg * 78.233) * 43758.5453) % 1;
          if (ps < 0) ps += 1;
          N[gg] = t + 1.5 + ps * 5;
        }
        glowMats[gg].opacity = 0.06 + 0.5 * L[gg];
      }
      if (boltMat) boltMat.opacity = L[0] > 0.6 ? 0.9 : 0;
    });

    return function () {
      dead = true;
      try { if (group.parent) group.parent.remove(group); } catch (e) {}
      try { group.clear(); } catch (e) {}
      try { puffMesh.dispose(); } catch (e) {}
      for (var q = 0; q < glowMeshes.length; q++) { try { glowMeshes[q].dispose(); } catch (e) {} }
      try { puffGeo.dispose(); } catch (e) {}
      try { glowGeo.dispose(); } catch (e) {}
      try { if (boltGeo) boltGeo.dispose(); } catch (e) {}
      try { puffMat.dispose(); } catch (e) {}
      for (var m = 0; m < 3; m++) { try { glowMats[m].dispose(); } catch (e) {} }
      try { if (boltMat) boltMat.dispose(); } catch (e) {}
      glowMeshes.length = 0; glowMats.length = 0; puffs.length = 0; clouds.length = 0; bolts.length = 0;
      puffMesh = null; boltLine = null; boltGeo = null; boltMat = null;
    };
  }
})();
