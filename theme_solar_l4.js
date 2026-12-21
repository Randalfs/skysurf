/* SOLAR - detail layer 4: far skyline and shattered moon.
   Wraps the base 'solar' theme (theme_solar.js) and adds a ring of huge jagged mountain silhouettes 24000-37200 units
   from the course, a few of them erupting (glowing crater, lava streams, ash plume), and one shattered moon with a
   glowing core opposite the sun. Every part clears every course point by at least 24000 units horizontally, so
   nothing enters the flight space or sits between the camera and the track. All materials use fog: false with
   hand-picked hazy colours. Seeded PRNG (seed 9404), so every player sees the same scene. About 10 draw calls,
   no shadows, no per-frame allocations, no textures or external assets. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'solar') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('solar l4', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var PI = Math.PI;
  var SEED = 9404;
  var PEAK_MIN_D = 27200, PEAK_MAX_D = 34000, REACH = 3200, PEAK_CAP = 260, ERUPT_CAP = 6;
  var GRID = 5200, GRID_PAIRS = 12000000, GRID_PAD = 38000, JIT = 900;
  var MOON_OFF = 30000, MOON_LIFT = 11000, MOON_R = 3000, MOON_MIN_D = 31000, FRAG_CLAMP = 6300, FRAG_N = 46;
  var SUN_X = -0.640, SUN_Z = 0.768;

  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  function build(ctx) {
    var T = ctx.THREE || window.THREE, path = ctx.path || [], NP = path.length;
    if (!T || NP < 8 || !ctx.add) return null;

    var PX = new Float64Array(NP), PY = new Float64Array(NP), PZ = new Float64Array(NP);
    var minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
    var i, j, k, m, pp;
    for (i = 0; i < NP; i++) {
      pp = path[i].p;
      PX[i] = pp[0]; PY[i] = pp[1]; PZ[i] = pp[2];
      if (pp[0] < minX) minX = pp[0];
      if (pp[0] > maxX) maxX = pp[0];
      if (pp[1] < minY) minY = pp[1];
      if (pp[1] > maxY) maxY = pp[1];
      if (pp[2] < minZ) minZ = pp[2];
      if (pp[2] > maxZ) maxZ = pp[2];
    }
    var cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2, RB = 0;
    for (i = 0; i < NP; i++) {
      var rr = Math.sqrt((PX[i] - cx) * (PX[i] - cx) + (PZ[i] - cz) * (PZ[i] - cz));
      if (rr > RB) RB = rr;
    }
    var FLOOR_Y = minY - 2500;

    var rng = prng(SEED), dead = false;
    function nearest(x, z) {
      var best = Infinity, n, dx, dz, q;
      for (n = 0; n < NP; n++) { dx = PX[n] - x; dz = PZ[n] - z; q = dx * dx + dz * dz; if (q < best) best = q; }
      return Math.sqrt(best);
    }

    var group = new T.Group();
    var geos = [], mats = [], meshes = [];
    function keepG(g) { geos.push(g); return g; }
    function keepM(mt) { mats.push(mt); return mt; }
    function instanced(geo, mat, mlist, parent) {
      if (!mlist.length) return null;
      var im = new T.InstancedMesh(geo, mat, mlist.length), n;
      for (n = 0; n < mlist.length; n++) im.setMatrixAt(n, mlist[n]);
      im.instanceMatrix.needsUpdate = true;
      im.castShadow = false; im.receiveShadow = false; im.frustumCulled = false;
      meshes.push(im); (parent || group).add(im);
      return im;
    }
    var UP = new T.Vector3(0, 1, 0), Q = new T.Quaternion(), V = new T.Vector3(), SC = new T.Vector3(), EU = new T.Euler();
    function matYaw(x, y, z, yaw, sx, sy, sz) { Q.setFromAxisAngle(UP, yaw); V.set(x, y, z); SC.set(sx, sy, sz); return new T.Matrix4().compose(V, Q, SC); }
    function matEuler(x, y, z, ax, ay, az, sx, sy, sz) { EU.set(ax, ay, az); Q.setFromEuler(EU); V.set(x, y, z); SC.set(sx, sy, sz); return new T.Matrix4().compose(V, Q, SC); }

    /* peak cone: unit cone (base y=0, tip y=1), jittered per vertex (shared by duplicate seam vertices),
       vertex colour from haze at the base to dark summit at the tip. M = largest horizontal reach after jitter */
    var PEAK_TOP = new T.Color(0x3c1208), PEAK_BASE = new T.Color(0x9a2c0c);
    function makePeakGeo() {
      var g = keepG(new T.ConeGeometry(1, 1, 7, 3, true));
      g.translate(0, 0.5, 0);
      var pos = g.attributes.position, n = pos.count, fac = {}, cols = new Float32Array(n * 3), tc = new T.Color();
      var a, f, x, y, z, key, t, q, M = 0;
      for (a = 0; a < n; a++) {
        x = pos.getX(a); y = pos.getY(a); z = pos.getZ(a);
        if (y < 0.999) {
          key = x.toFixed(4) + '_' + y.toFixed(4) + '_' + z.toFixed(4);
          f = fac[key];
          if (!f) { f = { s: 0.8 + rng() * 0.35, dy: (rng() * 2 - 1) * 0.04 }; fac[key] = f; }
          x *= f.s; z *= f.s; y += f.dy;
        }
        pos.setXYZ(a, x, y, z);
        t = Math.min(1, Math.max(0, y));
        tc.copy(PEAK_BASE).lerp(PEAK_TOP, t);
        cols[a * 3] = tc.r; cols[a * 3 + 1] = tc.g; cols[a * 3 + 2] = tc.b;
        q = Math.sqrt(x * x + z * z);
        if (q > M) M = q;
      }
      g.setAttribute('color', new T.BufferAttribute(cols, 3));
      return { g: g, M: M };
    }

    /* lava streams: three thin tapered strips down the unit cone flank (radius = 1 - y, pushed out by 1.2) */
    function makeStreamGeo() {
      var pos = [], idx = [], s, th, ct, st, tx, tz, base, r0, r1, y0, y1, w0, w1;
      for (s = 0; s < 3; s++) {
        th = rng() * 2 * PI; ct = Math.cos(th); st = Math.sin(th); tx = -st; tz = ct;
        r0 = 0.10 * 1.2; y0 = 0.90; r1 = 0.62 * 1.2; y1 = 0.38; w0 = 0.012; w1 = 0.035;
        base = pos.length / 3;
        pos.push(r0 * ct + tx * w0, y0, r0 * st + tz * w0,
                 r0 * ct - tx * w0, y0, r0 * st - tz * w0,
                 r1 * ct - tx * w1, y1, r1 * st - tz * w1,
                 r1 * ct + tx * w1, y1, r1 * st + tz * w1);
        idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
      }
      var g = keepG(new T.BufferGeometry());
      g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      g.setIndex(idx);
      return g;
    }

    var VAR = [makePeakGeo(), makePeakGeo(), makePeakGeo()];
    var peakMat = keepM(new T.MeshBasicMaterial({ vertexColors: true, fog: false, side: T.DoubleSide }));
    var glowMat = keepM(new T.MeshBasicMaterial({ color: 0xffaa32, fog: false }));
    var streamMat = keepM(new T.MeshBasicMaterial({ color: 0xff5a10, fog: false, side: T.DoubleSide }));
    var plumeMat = keepM(new T.MeshBasicMaterial({ color: 0x4a1508, fog: false }));
    var glowGeo = keepG(new T.CircleGeometry(1, 10));
    glowGeo.rotateX(-PI / 2);
    var streamGeo = makeStreamGeo();
    var plumeGeo = keepG(new T.IcosahedronGeometry(1, 0));

    /* ---------- (A) mountain ring: candidate cells in the 27200..34000 band, shuffled, capped ---------- */
    var cand = [], x0 = minX - GRID_PAD, z0 = minZ - GRID_PAD;
    var spanX = (maxX - minX) + 2 * GRID_PAD, spanZ = (maxZ - minZ) + 2 * GRID_PAD;
    var cell = GRID, nx = Math.ceil(spanX / cell), nz = Math.ceil(spanZ / cell);
    if (nx * nz * NP > GRID_PAIRS) {
      cell = cell * Math.sqrt(nx * nz * NP / GRID_PAIRS);
      nx = Math.ceil(spanX / cell); nz = Math.ceil(spanZ / cell);
    }
    var gx, gz, px, pz, dd;
    for (gx = 0; gx < nx; gx++) for (gz = 0; gz < nz; gz++) {
      px = x0 + (gx + 0.5) * cell + (rng() * 2 - 1) * JIT;
      pz = z0 + (gz + 0.5) * cell + (rng() * 2 - 1) * JIT;
      dd = nearest(px, pz);
      if (dd >= PEAK_MIN_D && dd <= PEAK_MAX_D) cand.push({ x: px, z: pz });
    }
    for (i = cand.length - 1; i > 0; i--) {
      j = Math.floor(rng() * (i + 1));
      m = cand[i]; cand[i] = cand[j]; cand[j] = m;
    }
    if (cand.length > PEAK_CAP) cand.length = PEAK_CAP;

    var wa = rng() * 2 * PI, WX = Math.cos(wa), WZ = Math.sin(wa);
    var peakBuckets = [[], [], []], shoulderMats = [], craterMats = [], streamMats = [], plumeMats = [];
    var eruptCount = 0, c, v, rad, radZ, h, yaw, pm, sOff, sAng, sRad, sH, br, drift;
    for (i = 0; i < cand.length; i++) {
      c = cand[i];
      v = Math.min(2, Math.floor(rng() * 3));
      rad = Math.min(2200 + rng() * 1000, REACH / VAR[v].M);
      radZ = rad * (0.8 + rng() * 0.2);
      h = 7000 + rng() * 8000;
      yaw = rng() * 2 * PI;
      pm = matYaw(c.x, FLOOR_Y - 2000, c.z, yaw, rad, h + 2000, radZ);
      peakBuckets[v].push(pm);

      /* shoulder: smaller peak next to it; offset + reach stays <= 3200 */
      sOff = 800 + rng() * 400; sAng = rng() * 2 * PI;
      sRad = Math.min(1400 + rng() * 600, (REACH - sOff) / VAR[0].M);
      sH = h * (0.5 + rng() * 0.2);
      shoulderMats.push(matYaw(c.x + Math.cos(sAng) * sOff, FLOOR_Y - 2000, c.z + Math.sin(sAng) * sOff,
                               rng() * 2 * PI, sRad, sH + 2000, sRad));

      /* every 9th accepted peak erupts (at most 6) */
      if (i % 9 === 8 && eruptCount < ERUPT_CAP) {
        eruptCount++;
        craterMats.push(matYaw(c.x, FLOOR_Y + h * 0.93, c.z, 0, 0.16 * rad, 1, 0.16 * radZ));
        streamMats.push(pm.clone());
        for (k = 0; k < 8; k++) {
          br = 500 + 230 * k;
          drift = Math.min(260 * k, REACH - br);
          plumeMats.push(matEuler(c.x + WX * drift, FLOOR_Y + h + 700 * k + 400, c.z + WZ * drift,
                                  rng() * 2 * PI, rng() * 2 * PI, rng() * 2 * PI, br, br * 0.6, br));
        }
      }
    }

    for (k = 0; k < 3; k++) instanced(VAR[k].g, peakMat, peakBuckets[k], group);
    instanced(VAR[0].g, peakMat, shoulderMats, group);
    instanced(glowGeo, glowMat, craterMats, group);
    instanced(streamGeo, streamMat, streamMats, group);
    instanced(plumeGeo, plumeMat, plumeMats, group);

    /* ---------- (B) shattered moon, opposite the sun ---------- */
    var moonGroup = null;
    var mxp = cx + SUN_X * (RB + MOON_OFF), mzp = cz + SUN_Z * (RB + MOON_OFF), myp = maxY + MOON_LIFT;
    if (nearest(mxp, mzp) >= MOON_MIN_D) {
      moonGroup = new T.Group();
      moonGroup.position.set(mxp, myp, mzp);
      group.add(moonGroup);

      var B = new T.Vector3(0.6, 0.2, -0.77).normalize();
      var shellGeo = keepG(new T.IcosahedronGeometry(1, 2));
      var sp = shellGeo.attributes.position, sfac = {};
      var ux, uy, uz, ul, nx0, ny0, nz0, rOut, skey;
      for (i = 0; i < sp.count; i++) {
        ux = sp.getX(i); uy = sp.getY(i); uz = sp.getZ(i);
        ul = Math.sqrt(ux * ux + uy * uy + uz * uz);
        nx0 = ux / ul; ny0 = uy / ul; nz0 = uz / ul;
        if (nx0 * B.x + ny0 * B.y + nz0 * B.z > 0.72) {
          rOut = 0.66;
        } else {
          skey = nx0.toFixed(4) + '_' + ny0.toFixed(4) + '_' + nz0.toFixed(4);
          if (sfac[skey] === undefined) sfac[skey] = 0.96 + rng() * 0.08;
          rOut = sfac[skey];
        }
        sp.setXYZ(i, nx0 * rOut, ny0 * rOut, nz0 * rOut);
      }
      shellGeo.computeVertexNormals();

      var moonMat = keepM(new T.MeshLambertMaterial({ color: 0x5a2414, emissive: 0x2a0a04, flatShading: true, fog: false }));
      var shell = new T.Mesh(shellGeo, moonMat);
      shell.scale.setScalar(MOON_R);
      shell.castShadow = false; shell.receiveShadow = false; shell.frustumCulled = false;
      moonGroup.add(shell);

      var coreGeo = keepG(new T.IcosahedronGeometry(1, 1));
      var coreMat = keepM(new T.MeshBasicMaterial({ color: 0xff6a14, fog: false }));
      var core = new T.Mesh(coreGeo, coreMat);
      core.scale.setScalar(MOON_R * 0.8);
      core.castShadow = false; core.receiveShadow = false; core.frustumCulled = false;
      moonGroup.add(core);

      var fragGeo = keepG(new T.IcosahedronGeometry(1, 0));
      var frags = [], u, dist, offR, lx, ly, lz, hr, fs;
      for (k = 0; k < FRAG_N; k++) {
        u = rng();
        dist = MOON_R * (1.1 + 1.2 * u);
        offR = MOON_R * 0.5 * (0.3 + u);
        lx = B.x * dist + (rng() * 2 - 1) * offR;
        ly = B.y * dist + (rng() * 2 - 1) * offR;
        lz = B.z * dist + (rng() * 2 - 1) * offR;
        hr = Math.sqrt(lx * lx + lz * lz);
        if (hr > FRAG_CLAMP) { lx *= FRAG_CLAMP / hr; lz *= FRAG_CLAMP / hr; }
        fs = (60 + rng() * 360) * (1 - 0.6 * u);
        frags.push(matEuler(lx, ly, lz, rng() * 2 * PI, rng() * 2 * PI, rng() * 2 * PI,
                            fs * (0.7 + rng() * 0.6), fs * (0.7 + rng() * 0.6), fs * (0.7 + rng() * 0.6)));
      }
      instanced(fragGeo, moonMat, frags, moonGroup);
    }

    /* slow moon spin and a pulsing crater glow; no allocations inside */
    if (ctx.addAnimated && moonGroup) {
      ctx.addAnimated(function (t) {
        if (dead || !moonGroup) return;
        moonGroup.rotation.y = t * 0.008;
        var kk = 0.8 + 0.2 * Math.sin(t * 0.7);
        glowMat.color.setRGB(1.0 * kk, 0.67 * kk, 0.2 * kk);
      });
    }

    ctx.add(group);

    return function () {
      dead = true;
      if (group.parent) group.parent.remove(group);
      for (m = 0; m < meshes.length; m++) { if (meshes[m].dispose) meshes[m].dispose(); }
      for (m = 0; m < geos.length; m++) geos[m].dispose();
      for (m = 0; m < mats.length; m++) mats[m].dispose();
    };
  }
})();
