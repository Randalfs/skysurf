/* GRAND PRIX SKY - detail layer 3: atmosphere and motion. Wraps the base theme 'grandprix' (load after theme_grandprix.js).
   Adds: sun and moon discs that follow the camera, a hazy skyline ring far outside the course with window flicker and
   neon pulse, two bird flocks, two slow blimps, dust devils, two searchlights, and one Points object for embers,
   fireflies and dust motes.
   Placement rule: every object sits at least 2850 units (XZ) from every track point, or far out in the sky.
   Instanced where possible (about 15 draw calls), no shadows, Lambert/Basic materials, no per-frame allocation,
   everything disposed by the function the wrapper returns. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'grandprix') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('grandprix l3', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  function build(ctx) {
    var T = ctx.THREE || window.THREE, AR = ctx.path || [], PL = AR.length, cam = ctx.camera;
    if (!T || PL < 4 || !cam || !ctx.add || !ctx.addAnimated) return null;
    var CLEAR = 2850, TAU = Math.PI * 2, k, q;

    /* track footprint: flat arrays for fast distance checks */
    var PX = new Float64Array(PL), PY = new Float64Array(PL), PZ = new Float64Array(PL);
    var minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9, minZ = 1e9, maxZ = -1e9;
    for (k = 0; k < PL; k++) {
      q = AR[k].p; PX[k] = q[0]; PY[k] = q[1]; PZ[k] = q[2];
      minX = Math.min(minX, q[0]); maxX = Math.max(maxX, q[0]);
      minY = Math.min(minY, q[1]); maxY = Math.max(maxY, q[1]);
      minZ = Math.min(minZ, q[2]); maxZ = Math.max(maxZ, q[2]);
    }
    var CX = (minX + maxX) / 2, CZ = (minZ + maxZ) / 2, RB = 0;
    for (k = 0; k < PL; k++) RB = Math.max(RB, Math.hypot(PX[k] - CX, PZ[k] - CZ));

    function nearest(x, z) {
      var best = 1e18, bi = 0, j, dx, dz, s;
      for (j = 0; j < PL; j++) { dx = PX[j] - x; dz = PZ[j] - z; s = dx * dx + dz * dz; if (s < best) { best = s; bi = j; } }
      return bi;
    }
    function clear(x, z, m) {
      var j, dx, dz;
      for (j = 0; j < PL; j++) { dx = PX[j] - x; dz = PZ[j] - z; if (dx * dx + dz * dz < m * m) return false; }
      return true;
    }

    /* own deterministic generator, so the base theme's random sequence is untouched */
    var sd = 0x5e11;
    function R() { sd = (sd + 0x6d2b79f5) | 0; var t = Math.imul(sd ^ (sd >>> 15), 1 | sd); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
    function RR(a, b) { return a + (b - a) * R(); }

    /* random spot beside the course, at least m units (XZ) from every track point */
    function spot(m) {
      var n, kk, pt, r, side, L, x, z;
      for (n = 0; n < 60; n++) {
        kk = Math.floor(R() * PL); pt = AR[kk]; r = pt.r || [1, 0, 0];
        side = R() < 0.5 ? -1 : 1; L = RR(m, m + 9000) * side;
        x = pt.p[0] + r[0] * L; z = pt.p[2] + r[2] * L;
        if (clear(x, z, m)) return { x: x, z: z };
      }
      /* fallback: a ring outside the whole course, always clear */
      var a = R() * TAU, rad = RB + m + 500;
      return { x: CX + Math.sin(a) * rad, z: CZ + Math.cos(a) * rad };
    }

    /* resources */
    var objs = [], geos = [], mats = [], alive = true, dummy = new T.Object3D(), col = new T.Color();
    function G(g) { geos.push(g); return g; }
    function M(m) { mats.push(m); return m; }
    function add(o) { o.userData.noBatch = true; ctx.add(o); objs.push(o); return o; }

    /* ---------- sun and moon: sky discs that follow the camera, 40000 units out */
    var SUNDIR = new T.Vector3(0.5, 0.45, -0.6).normalize(), MOONDIR = new T.Vector3(-0.55, 0.42, 0.72).normalize(), SKYD = 40000;
    function disc(r, hex, op) {
      var m = M(new T.MeshBasicMaterial({ color: hex, transparent: true, opacity: op, fog: false, depthWrite: false, side: T.DoubleSide }));
      var mesh = new T.Mesh(G(new T.CircleGeometry(r, 40)), m); mesh.frustumCulled = false; return add(mesh);
    }
    var sunD = disc(1500, 0xfff1b8, 1), sunH = disc(4800, 0xffe7a0, 0.2), moonD = disc(1100, 0xe9eefc, 0.9);
    function placeSky() {
      var c = cam.position;
      sunD.position.copy(c).addScaledVector(SUNDIR, SKYD); sunD.lookAt(c);
      sunH.position.copy(c).addScaledVector(SUNDIR, SKYD + 200); sunH.lookAt(c);
      moonD.position.copy(c).addScaledVector(MOONDIR, SKYD); moonD.lookAt(c);
    }
    placeSky();

    /* ---------- skyline ring far outside the course (RB + 7000 from the centre, so >= 5700 from any building face) */
    var NB = 84, SKYR = RB + 7000, YB = maxY - 4000, bld = [];
    var BLD = [0x9fbbe0, 0x8aa6cf, 0xb3c8e4, 0x7f9bc4];
    var city = new T.InstancedMesh(G(new T.BoxGeometry(1, 1, 1)), M(new T.MeshBasicMaterial({ color: 0xffffff, fog: true })), NB);
    var b, a, sx, sz, w, d, h, x, z;
    for (b = 0; b < NB; b++) {
      a = (b + RR(-0.3, 0.3)) / NB * TAU; sx = Math.sin(a); sz = Math.cos(a);
      w = RR(1100, 2400); d = RR(900, 1800); h = RR(4000, 13000);
      x = CX + sx * SKYR; z = CZ + sz * SKYR;
      dummy.position.set(x, YB + h / 2, z); dummy.rotation.set(0, a, 0); dummy.scale.set(w, h, d); dummy.updateMatrix();
      city.setMatrixAt(b, dummy.matrix); city.setColorAt(b, col.setHex(BLD[b % BLD.length]));
      bld.push({ x: x, z: z, a: a, sx: sx, sz: sz, w: w, d: d, h: h, yb: YB });
    }
    city.instanceMatrix.needsUpdate = true; city.instanceColor.needsUpdate = true; city.frustumCulled = false; add(city);

    /* lit windows on the inner face of each building (flicker on a subset) */
    var WL = [], WCOL = [0xffe27a, 0xfff2b8, 0xffc35a, 0xcfeeff], flickIdx = [];
    bld.forEach(function (B) {
      var nc = Math.max(0, Math.floor((B.w - 300) / 230)), nr = Math.max(0, Math.floor((B.h - 800) / 420)), c, r;
      for (r = 0; r < nr; r++) for (c = 0; c < nc; c++) {
        if (R() < 0.35 || WL.length >= 5200) continue;
        var u = (c - (nc - 1) / 2) * 230, y = B.yb + 600 + r * 420 + 150;
        var W = { x: B.x - B.sx * (B.d / 2 + 3) + B.sz * u, y: y, z: B.z - B.sz * (B.d / 2 + 3) - B.sx * u, a: B.a, col: WCOL[Math.floor(R() * WCOL.length)], ph: R() * TAU, fq: RR(0.8, 2.6) };
        if (R() < 0.12) flickIdx.push(WL.length);
        WL.push(W);
      }
    });
    var wm = null, wBase = null;
    if (WL.length) {
      wm = new T.InstancedMesh(G(new T.BoxGeometry(1, 1, 1)), M(new T.MeshBasicMaterial({ color: 0xffffff, fog: true })), WL.length);
      WL.forEach(function (W, n) {
        dummy.position.set(W.x, W.y, W.z); dummy.rotation.set(0, W.a, 0); dummy.scale.set(90, 130, 6); dummy.updateMatrix();
        wm.setMatrixAt(n, dummy.matrix); wm.setColorAt(n, col.setHex(W.col));
      });
      wm.instanceMatrix.needsUpdate = true; wm.instanceColor.needsUpdate = true; wm.frustumCulled = false; add(wm);
      wBase = Float32Array.from(wm.instanceColor.array);
    }

    /* neon signs on the same faces, pulsing colour */
    var NEO = [0xff2bd6, 0x00fff0, 0xffd23f, 0x7cff6b, 0xff6a00, 0x9b6bff], NNEON = 7, nm = null, nBase = null, B2;
    nm = new T.InstancedMesh(G(new T.BoxGeometry(1, 1, 1)), M(new T.MeshBasicMaterial({ color: 0xffffff, fog: true })), NNEON);
    for (var n2 = 0; n2 < NNEON; n2++) {
      B2 = bld[Math.floor(R() * NB)]; var nu = RR(-0.3, 0.3) * B2.w;
      dummy.position.set(B2.x - B2.sx * (B2.d / 2 + 6) + B2.sz * nu, B2.yb + B2.h * RR(0.45, 0.8), B2.z - B2.sz * (B2.d / 2 + 6) - B2.sx * nu);
      dummy.rotation.set(0, B2.a, 0); dummy.scale.set(70, 520, 10); dummy.updateMatrix();
      nm.setMatrixAt(n2, dummy.matrix); nm.setColorAt(n2, col.setHex(NEO[n2 % NEO.length]));
    }
    nm.instanceMatrix.needsUpdate = true; nm.instanceColor.needsUpdate = true; nm.frustumCulled = false; add(nm);
    nBase = Float32Array.from(nm.instanceColor.array);

    /* ---------- two bird flocks orbiting far off-track (V-shaped instanced birds) */
    var bgeo = G(new T.BufferGeometry());
    bgeo.setAttribute('position', new T.Float32BufferAttribute([0, 0, -1, -1.2, 0.2, 0.6, 0, 0, 0.2, 0, 0, -1, 0, 0, 0.2, 1.2, 0.2, 0.6], 3));
    var bmat = M(new T.MeshBasicMaterial({ color: 0x242a33, side: T.DoubleSide, fog: true }));
    var flocks = [];
    [1, -1].forEach(function (s) {
      var sp = spot(6000), NBIRD = 26, im = new T.InstancedMesh(bgeo, bmat, NBIRD);
      var fl = { m: im, s: s, x: sp.x, z: sp.z, y: PY[nearest(sp.x, sp.z)] + RR(1000, 2200), n: NBIRD, a0: [], rad: [], w: [], bob: [] };
      for (var j = 0; j < NBIRD; j++) { fl.a0.push(R() * TAU); fl.rad.push(RR(650, 1100)); fl.w.push(RR(0.14, 0.22)); fl.bob.push(R() * TAU); }
      im.frustumCulled = false; add(im); flocks.push(fl);
    });

    /* ---------- two slow blimps orbiting far off-track */
    var bodyG = G(new T.SphereGeometry(1, 22, 14)), gonG = G(new T.BoxGeometry(1, 1, 1)), blimps = [];
    [[0xe10600, 1], [0x2f7bff, -1]].forEach(function (c) {
      var sp = spot(6200), g = new T.Group();
      var body = new T.Mesh(bodyG, M(new T.MeshLambertMaterial({ color: c[0] })));
      body.scale.set(760, 230, 230);
      var gon = new T.Mesh(gonG, M(new T.MeshLambertMaterial({ color: 0xf4f4f4 })));
      gon.position.set(0, -270, 0); gon.scale.set(220, 90, 90);
      body.userData.noBatch = true; gon.userData.noBatch = true;
      g.add(body); g.add(gon); add(g);
      blimps.push({ g: g, x: sp.x, z: sp.z, y: PY[nearest(sp.x, sp.z)] + RR(1200, 2000), s: c[1], a0: R() * TAU, rad: 2400, w: 0.035 });
    });

    /* ---------- dust devils (spinning funnels, slow drift of 150 units) */
    var dustG = G(new T.CylinderGeometry(60, 300, 1500, 14, 1, true));
    var dustM = M(new T.MeshBasicMaterial({ color: 0xd8b888, transparent: true, opacity: 0.3, side: T.DoubleSide, depthWrite: false }));
    var dust = new T.InstancedMesh(dustG, dustM, 3), dustP = [];
    for (var nd = 0; nd < 3; nd++) {
      var sd2 = spot(2900);
      dustP.push({ x: sd2.x, y: PY[nearest(sd2.x, sd2.z)] - 300 + 750, z: sd2.z, ph: R() * TAU });
    }
    dust.frustumCulled = false; add(dust);

    /* ---------- two searchlights from beyond the skyline ring, sweeping outward and up (never over the course) */
    var beamG = G(new T.CylinderGeometry(1, 0.05, 1, 14, 1, true));
    var beamM = M(new T.MeshBasicMaterial({ color: 0xfff3c4, transparent: true, opacity: 0.12, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }));
    var beams = new T.InstancedMesh(beamG, beamM, 2), beamP = [];
    for (var nb = 0; nb < 2; nb++) {
      a = R() * TAU;
      beamP.push({ bx: CX + Math.sin(a) * (RB + 3000), by: maxY - 2000, bz: CZ + Math.cos(a) * (RB + 3000), ya: a, ph: R() * TAU });
    }
    beams.frustumCulled = false; add(beams);

    /* ---------- one Points object: embers (rising), fireflies (hovering), dust motes (drifting) */
    var NP = 1400, PPOS = new Float32Array(NP * 3), PCOL = new Float32Array(NP * 3), PBAS = new Float32Array(NP * 3);
    var PPH = new Float32Array(NP), PSPD = new Float32Array(NP), PTYP = new Uint8Array(NP);
    var PALC = [[1.0, 0.6, 0.22], [0.82, 1.0, 0.35], [0.92, 0.84, 0.66]];
    for (var p = 0; p < NP; p++) {
      var typ = p < 520 ? 0 : (p < 940 ? 1 : 2), ps = spot(CLEAR + 40), yy = PY[nearest(ps.x, ps.z)];
      PTYP[p] = typ;
      PBAS[p * 3] = ps.x; PBAS[p * 3 + 1] = yy + RR(-2200, 1200); PBAS[p * 3 + 2] = ps.z;
      PPH[p] = R() * TAU; PSPD[p] = RR(0.02, 0.04);
      PCOL[p * 3] = PALC[typ][0]; PCOL[p * 3 + 1] = PALC[typ][1]; PCOL[p * 3 + 2] = PALC[typ][2];
    }
    PPOS.set(PBAS);
    var pgeo = G(new T.BufferGeometry());
    pgeo.setAttribute('position', new T.BufferAttribute(PPOS, 3));
    pgeo.setAttribute('color', new T.BufferAttribute(PCOL, 3));
    var pmat = M(new T.PointsMaterial({ size: 30, sizeAttenuation: true, vertexColors: true, transparent: true, opacity: 0.9, depthWrite: false }));
    var pts = new T.Points(pgeo, pmat); pts.frustumCulled = false; add(pts);

    function animParticles(t) {
      for (var p2 = 0; p2 < NP; p2++) {
        var j = p2 * 3, bx = PBAS[j], by = PBAS[j + 1], bz = PBAS[j + 2], f = PPH[p2], ty = PTYP[p2];
        if (ty === 0) {
          var fr = t * PSPD[p2] + f / TAU;
          PPOS[j] = bx + Math.sin(t * 0.6 + f) * 40;
          PPOS[j + 1] = by + 1800 * (fr - Math.floor(fr));
          PPOS[j + 2] = bz + Math.cos(t * 0.5 + f) * 40;
        } else if (ty === 1) {
          PPOS[j] = bx + Math.sin(t * 0.3 + f) * 180;
          PPOS[j + 1] = by + Math.sin(t * 0.7 + f * 2) * 110;
          PPOS[j + 2] = bz + Math.cos(t * 0.25 + f) * 180;
        } else {
          PPOS[j] = bx + Math.sin(t * 0.12 + f) * 200;
          PPOS[j + 1] = by + Math.sin(t * 0.4 + f) * 60;
          PPOS[j + 2] = bz + Math.cos(t * 0.1 + f) * 200;
        }
      }
      pgeo.attributes.position.needsUpdate = true;
    }

    /* ---------- per-frame animation: no allocation, reuses dummy and col */
    ctx.addAnimated(function (t) {
      if (!alive) return;
      placeSky();

      for (var fk = 0; fk < flocks.length; fk++) {
        var fl = flocks[fk];
        for (var j = 0; j < fl.n; j++) {
          var an = fl.a0[j] + fl.s * t * fl.w[j], rr = fl.rad[j];
          dummy.position.set(fl.x + Math.cos(an) * rr, fl.y + Math.sin(t * 0.9 + fl.bob[j]) * 70, fl.z + Math.sin(an) * rr);
          dummy.rotation.set(0, (fl.s > 0 ? Math.PI : 0) - an, 0);
          dummy.scale.set(80, 80 * (1 + 0.4 * Math.sin(t * 9 + fl.bob[j])), 80);
          dummy.updateMatrix(); fl.m.setMatrixAt(j, dummy.matrix);
        }
        fl.m.instanceMatrix.needsUpdate = true;
      }

      for (var bk = 0; bk < blimps.length; bk++) {
        var bl = blimps[bk];
        var an = bl.a0 + bl.s * t * bl.w;
        bl.g.position.set(bl.x + Math.cos(an) * bl.rad, bl.y, bl.z + Math.sin(an) * bl.rad);
        bl.g.rotation.set(0, -(Math.PI / 2 + an) + (bl.s > 0 ? 0 : Math.PI), 0);
      }

      for (var nd2 = 0; nd2 < dustP.length; nd2++) {
        var dp = dustP[nd2];
        dummy.position.set(dp.x + Math.sin(t * 0.05 + dp.ph) * 150, dp.y, dp.z + Math.cos(t * 0.04 + dp.ph) * 150);
        dummy.rotation.set(0, t * (0.8 + nd2 * 0.25) + dp.ph, 0); dummy.scale.set(1, 1, 1);
        dummy.updateMatrix(); dust.setMatrixAt(nd2, dummy.matrix);
      }
      dust.instanceMatrix.needsUpdate = true;

      var TH = 0.62, sT = Math.sin(TH), cT = Math.cos(TH);
      for (var nbm = 0; nbm < beamP.length; nbm++) {
        var bp = beamP[nbm], yaw = bp.ya + Math.sin(t * 0.09 + bp.ph) * 0.3;
        var ddx = sT * Math.sin(yaw), ddz = sT * Math.cos(yaw);
        dummy.position.set(bp.bx + ddx * 3600, bp.by + cT * 3600, bp.bz + ddz * 3600);
        dummy.rotation.set(TH, yaw, 0, 'YXZ'); dummy.scale.set(900, 7200, 900); dummy.updateMatrix();
        beams.setMatrixAt(nbm, dummy.matrix);
      }
      beams.instanceMatrix.needsUpdate = true;

      if (wm) {
        var wa = wm.instanceColor.array, fi, wi, lum;
        for (fi = 0; fi < flickIdx.length; fi++) {
          wi = flickIdx[fi]; lum = Math.sin(t * WL[wi].fq + WL[wi].ph) > -0.55 ? 1 : 0.12;
          wa[wi * 3] = wBase[wi * 3] * lum; wa[wi * 3 + 1] = wBase[wi * 3 + 1] * lum; wa[wi * 3 + 2] = wBase[wi * 3 + 2] * lum;
        }
        wm.instanceColor.needsUpdate = true;
      }
      var na = nm.instanceColor.array, ni, nl;
      for (ni = 0; ni < NNEON; ni++) {
        nl = 0.6 + 0.4 * Math.sin(t * (1.2 + ni * 0.31) + ni);
        na[ni * 3] = nBase[ni * 3] * nl; na[ni * 3 + 1] = nBase[ni * 3 + 1] * nl; na[ni * 3 + 2] = nBase[ni * 3 + 2] * nl;
      }
      nm.instanceColor.needsUpdate = true;

      animParticles(t);
    });

    return function () {
      alive = false;
      objs.forEach(function (o) {
        if (o.parent) o.parent.remove(o);
        if (typeof o.dispose === 'function') o.dispose();
      });
      geos.forEach(function (g) { g.dispose(); });
      mats.forEach(function (m) { m.dispose(); });
      objs.length = 0; geos.length = 0; mats.length = 0;
    };
  }
})();
