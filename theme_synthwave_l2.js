/* SYNTHWAVE - detail layer 2: retro megastructures standing on the arena neon grid floor.
   Wraps the base 'synthwave' theme (theme_synthwave.js) and sits on the same floor as theme_synthwave_arena.js.
   About 18 landmarks in a ring 16200-19400 units from the course: wireframe geodesic domes, concentric neon arch
   gates (retro sunrise motif) and lattice radio masts with pulsing yellow beacons, each over a cyan glow disc.
   Zone rule: a landmark of footprint radius R (glow disc included) sits wholly inside 16200-19400 measured from the
   nearest course point, so nothing enters the flight space or sits between the camera and the track.
   Height cap: every top sits at least 700 units under the lowest course point within reach.
   Spacing: centres stay at least R1 + R2 + 600 apart. Floor is minY - 2500 (same as the arena).
   Draw calls: 8 InstancedMesh (dome body, dome wire, magenta arches, cyan arches, mast wire, mast core, beacons,
   glow discs) in one group, budget 12. No shadows, no per-frame allocations, one small canvas glow gradient.
   Geometries, materials, canvas textures and meshes are disposed on teardown. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'synthwave') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('synthwave l2', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var ZONE_IN = 16200, ZONE_OUT = 19400, TRACK_GAP = 600, FLOOR_DROP = 2500;
  var K = 18, SEED = 5202;
  var R_DOME = 1400, R_ARCH = 1350, R_MAST = 500;

  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  function build(ctx) {
    var T = ctx.THREE || window.THREE, PATH = ctx.path || [], PL = PATH.length;
    if (!T || !ctx.path || PL < 8 || !ctx.add) return null;
    var rnd = prng(SEED);
    var minX = 1e30, maxX = -1e30, minY = 1e30, maxY = -1e30, minZ = 1e30, maxZ = -1e30, i, q;
    for (i = 0; i < PL; i++) {
      var pp = PATH[i].p;
      if (pp[0] < minX) minX = pp[0]; if (pp[0] > maxX) maxX = pp[0];
      if (pp[1] < minY) minY = pp[1]; if (pp[1] > maxY) maxY = pp[1];
      if (pp[2] < minZ) minZ = pp[2]; if (pp[2] > maxZ) maxZ = pp[2];
    }
    var FLOOR_Y = minY - FLOOR_DROP;
    var dead = false;

    var group = new T.Group();
    var geos = [], mats = [], texs = [], meshes = [];
    function keepG(o) { geos.push(o); return o; }
    function keepM(o) { mats.push(o); return o; }
    function keepT(o) { texs.push(o); return o; }

    /* nearest course point (squared distance, sqrt'd) */
    function scan(x, z) {
      var best = 1e18, bi = 0, dx, dz, d;
      for (q = 0; q < PL; q++) {
        dx = x - PATH[q].p[0]; dz = z - PATH[q].p[2]; d = dx * dx + dz * dz;
        if (d < best) { best = d; bi = q; }
      }
      return { d: Math.sqrt(best), i: bi };
    }
    /* lowest course point within reach, minus the 700 unit clearance */
    function capY(x, z, reach) {
      var lim = reach * reach, m = 1e18, dx, dz;
      for (q = 0; q < PL; q++) {
        dx = x - PATH[q].p[0]; dz = z - PATH[q].p[2];
        if (dx * dx + dz * dz < lim && PATH[q].p[1] < m) m = PATH[q].p[1];
      }
      return m - 700;
    }

    /* ---------- materials (palette from theme_synthwave.js) ---------- */
    var bodyMat = keepM(new T.MeshStandardMaterial({ color: 0x1b0738, roughness: 0.6, metalness: 0.3, emissive: 0x2a0a4a, emissiveIntensity: 0.6, flatShading: true }));
    var magMat = keepM(new T.MeshBasicMaterial({ color: new T.Color(2.6, 0.4, 1.9), toneMapped: false, fog: false }));
    var cyanMat = keepM(new T.MeshBasicMaterial({ color: new T.Color(0.3, 2.2, 2.6), toneMapped: false, fog: false }));
    var cyanWireMat = keepM(new T.MeshBasicMaterial({ color: new T.Color(0.3, 2.2, 2.6), toneMapped: false, fog: false, wireframe: true }));
    var magWireMat = keepM(new T.MeshBasicMaterial({ color: new T.Color(2.6, 0.4, 1.9), toneMapped: false, fog: false, wireframe: true }));
    var yellowMat = keepM(new T.MeshBasicMaterial({ color: new T.Color(2.2, 1.2, 0.3), toneMapped: false, fog: false }));

    /* soft cyan radial glow for the disc under each landmark */
    var glowTex = null;
    try {
      var cv = document.createElement('canvas'); cv.width = 128; cv.height = 128;
      var cg = cv.getContext('2d');
      if (cg) {
        var grd = cg.createRadialGradient(64, 64, 0, 64, 64, 64);
        grd.addColorStop(0, 'rgba(32,240,255,0.5)');
        grd.addColorStop(1, 'rgba(32,240,255,0)');
        cg.fillStyle = grd; cg.fillRect(0, 0, 128, 128);
        glowTex = keepT(new T.CanvasTexture(cv));
        glowTex.colorSpace = T.SRGBColorSpace;
      }
    } catch (e) { glowTex = null; }
    var glowMat = keepM(new T.MeshBasicMaterial({ color: glowTex ? 0xffffff : 0x0a3340, map: glowTex, transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false }));

    /* ---------- geometry (unit size, scaled per instance) ---------- */
    var gDome = keepG(new T.IcosahedronGeometry(1, 1));
    var gArch = keepG(new T.TorusGeometry(1, 0.05, 8, 48, Math.PI));
    var gMastWire = keepG(new T.CylinderGeometry(0.15, 1, 1, 4, 8, true));
    var gMastCore = keepG(new T.CylinderGeometry(0.1, 0.8, 1, 4));
    var gBeacon = keepG(new T.OctahedronGeometry(1));
    var gGlow = keepG(new T.CircleGeometry(1, 32));
    gGlow.rotateX(-Math.PI / 2);

    /* instance matrices collected as plain arrays, one bucket per draw call */
    var B = { domeBody: [], domeWire: [], arcM: [], arcC: [], mastWire: [], mastCore: [], beacon: [], glow: [] };
    var vPos = new T.Vector3(), vScl = new T.Vector3(), qRot = new T.Quaternion(), eRot = new T.Euler(), mTmp = new T.Matrix4();
    function put(bucket, px, py, pz, sx, sy, sz, yaw) {
      vPos.set(px, py, pz); vScl.set(sx, sy, sz);
      eRot.set(0, yaw || 0, 0); qRot.setFromEuler(eRot);
      mTmp.compose(vPos, qRot, vScl);
      bucket.push(mTmp.toArray());
    }

    /* ---------- placement ---------- */
    var placed = [];
    var slot, att, si, idx, side, P, Rv, rl, nx, nz, lat, x, z, sn, cap, avail, R, type, ok, j, dx, dz;
    var idx0, step, sides, pick, hy, s, H, rr, yaw, pa;
    for (slot = 0; slot < K; slot++) {
      type = slot % 3;
      R = type === 0 ? R_DOME : (type === 1 ? R_ARCH : R_MAST);
      idx0 = Math.floor((slot + 0.5) / K * PL);
      sides = (slot % 2) ? [-1, 1] : [1, -1];
      step = Math.max(1, Math.floor(PL / K / 4));
      pick = null;
      for (att = 0; att < 8 && !pick; att++) {
        idx = (idx0 + att * step) % PL;
        P = PATH[idx].p; Rv = PATH[idx].r;
        rl = Math.sqrt(Rv[0] * Rv[0] + Rv[2] * Rv[2]);
        if (rl < 1e-6) continue;
        nx = Rv[0] / rl; nz = Rv[2] / rl;
        for (si = 0; si < 2 && !pick; si++) {
          side = sides[si];
          for (lat = ZONE_IN + R; lat <= ZONE_OUT - R && !pick; lat += 200) {
            x = P[0] + nx * side * lat; z = P[2] + nz * side * lat;
            sn = scan(x, z);
            if (sn.d - R < ZONE_IN || sn.d + R > ZONE_OUT) continue;
            cap = capY(x, z, sn.d + R + 6000);
            avail = cap - FLOOR_Y;
            if (avail < 1200) continue;
            ok = true;
            for (j = 0; j < placed.length; j++) {
              dx = x - placed[j].x; dz = z - placed[j].z;
              if (Math.sqrt(dx * dx + dz * dz) < R + placed[j].R + TRACK_GAP) { ok = false; break; }
            }
            if (!ok) continue;
            pick = { x: x, z: z, R: R, type: type, avail: avail, ci: sn.i };
          }
        }
      }
      if (!pick) continue;
      placed.push(pick);
      x = pick.x; z = pick.z; avail = pick.avail;

      if (type === 0) {
        /* geodesic dome: dark body plus a 1% larger cyan wireframe */
        hy = Math.min(1380, avail * 0.95);
        put(B.domeBody, x, FLOOR_Y, z, 1380, hy, 1380, 0);
        put(B.domeWire, x, FLOOR_Y, z, 1393.8, hy * 1.01, 1393.8, 0);
      } else if (type === 1) {
        /* concentric neon arch gates facing the course */
        s = Math.min(1280, avail / 1.06);
        pa = PATH[pick.ci].p;
        yaw = Math.atan2(pa[0] - x, pa[2] - z);
        put(B.arcM, x, FLOOR_Y, z, s, s, s, yaw);
        put(B.arcC, x, FLOOR_Y, z, 0.78 * s, 0.78 * s, 0.78 * s, yaw);
        put(B.arcM, x, FLOOR_Y, z, 0.56 * s, 0.56 * s, 0.56 * s, yaw);
      } else {
        /* lattice radio mast with a yellow beacon on top */
        H = Math.min(avail, 5000 + rnd() * 4000);
        rr = Math.min(150, 0.03 * H);
        put(B.mastWire, x, FLOOR_Y + 0.47 * H, z, 450, 0.94 * H, 450, 0);
        put(B.mastCore, x, FLOOR_Y + 0.47 * H, z, 450, 0.94 * H, 450, 0);
        put(B.beacon, x, FLOOR_Y + 0.94 * H + rr, z, rr, rr, rr, 0);
      }
      /* flat glow disc under every landmark */
      put(B.glow, x, FLOOR_Y + 15, z, R, 1, R, 0);
    }

    /* ---------- one InstancedMesh per bucket (empty buckets are skipped) ---------- */
    var beaconMesh = null;
    function makeMesh(geo, mat, arr) {
      if (!arr.length) return null;
      var im = new T.InstancedMesh(geo, mat, arr.length);
      for (var n = 0; n < arr.length; n++) { mTmp.fromArray(arr[n]); im.setMatrixAt(n, mTmp); }
      im.instanceMatrix.needsUpdate = true;
      im.frustumCulled = false;
      im.castShadow = false; im.receiveShadow = false;
      im.matrixAutoUpdate = false;
      group.add(im); meshes.push(im);
      return im;
    }
    makeMesh(gDome, bodyMat, B.domeBody);
    makeMesh(gDome, cyanWireMat, B.domeWire);
    makeMesh(gArch, magMat, B.arcM);
    makeMesh(gArch, cyanMat, B.arcC);
    makeMesh(gMastWire, magWireMat, B.mastWire);
    makeMesh(gMastCore, bodyMat, B.mastCore);
    beaconMesh = makeMesh(gBeacon, yellowMat, B.beacon);
    makeMesh(gGlow, glowMat, B.glow);
    ctx.add(group);

    /* beacons pulse; the callback allocates nothing */
    if (beaconMesh) {
      ctx.addAnimated(function (t) {
        if (dead) return;
        var k = 0.6 + 0.4 * Math.sin((t || 0) * 2);
        yellowMat.color.setRGB(2.2 * k, 1.2 * k, 0.3 * k);
      });
    }

    return function () {
      if (dead) return;
      dead = true;
      try { if (group.parent) group.parent.remove(group); } catch (e) {}
      var a;
      for (a = 0; a < meshes.length; a++) { try { meshes[a].dispose(); } catch (e) {} }
      for (a = 0; a < geos.length; a++) { try { geos[a].dispose(); } catch (e) {} }
      for (a = 0; a < mats.length; a++) { try { mats[a].dispose(); } catch (e) {} }
      for (a = 0; a < texs.length; a++) { try { texs[a].dispose(); } catch (e) {} }
      meshes.length = 0; geos.length = 0; mats.length = 0; texs.length = 0; placed.length = 0;
      B.domeBody.length = 0; B.domeWire.length = 0; B.arcM.length = 0; B.arcC.length = 0;
      B.mastWire.length = 0; B.mastCore.length = 0; B.beacon.length = 0; B.glow.length = 0;
    };
  }
})();
