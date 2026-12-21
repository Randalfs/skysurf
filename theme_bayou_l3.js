/* Moonlit Bayou - detail layer 3: mid-distance drowned ruins and wisp marshes on the RIGHT side of the course.
   Wraps the base 'bayou' theme (theme_bayou.js) the same way theme_woodland_l1.js wraps 'woodland'.
   Four set pieces cycle over 14 slots along the course: A drowned chapel, B mangrove root islet, C wisp marsh, D standing-stone ring.
   Every site sits 6800..11500 units from its nearest course point, on the positive (right) side only, clears every course point
   by 2500 plus its own footprint (bob included), and its top is capped 700 under the lowest course point within reach.
   Solids are unit primitives drawn as InstancedMesh (one per primitive, shared across all sites, instance colours), six draw
   calls; wisps and candles are one additive Points object, one more draw call. No shadows, no textures, no external assets,
   no per-frame allocations (the animated callback only writes uT). Deterministic: seeded LCG, seed 0xB1A3. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'bayou') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('bayou l3', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var PI = Math.PI, TAU = 2 * PI, SEED = 0xB1A3, NSLOT = 14;
  var TRACK_MIN = 6800, FAR_MAX = 11500, CLEAR = 2500, LAT_MIN = 7200, LAT_MAX = 11000, LAT_STEP = 500;
  var LOW_REACH = 3000, CEIL_GAP = 700, WATER_DROP = 1500, MIN_AVAIL = 250, SITE_GAP = 600;
  var SINK = 100, BOB_R = 60, BOB_Y = 40;
  var RF = [1000, 1150, 1500, 950];   /* footprint radius per variant (A chapel, B islet, C marsh, D ring), before the bob margin */
  var STONE = [0x3a434c, 0x5b6670, 0x2f3a40], MOUND = [0x16302a, 0x233c3d];
  var WOOD = 0x2a221c, MOSS = 0x3f6b62, REED = 0x3a5a4c, MOSSY = 0x3f5a4a;
  var TEAL = [0.35, 1.5, 1.2], PALE = [0.7, 1.0, 0.35], AMBER = [2.1, 1.15, 0.4];

  var VS = 'uniform float uT; attribute float ph; attribute vec3 col; attribute float sz; varying float vF; varying vec3 vC; void main(){ vec3 p = position; p.y += sin(uT*0.7+ph)*40.0; p.x += sin(uT*0.4+ph*1.7)*60.0; p.z += cos(uT*0.33+ph*2.3)*60.0; vec4 mv = modelViewMatrix*vec4(p,1.0); gl_Position = projectionMatrix*mv; vF = 0.7+0.3*sin(uT*2.2+ph*3.0); vC = col; gl_PointSize = clamp(sz*20000.0/-mv.z, 2.0, 30.0*sz); }';
  var FS = 'varying float vF; varying vec3 vC; void main(){ float r = length(gl_PointCoord-.5)*2.0; float a = pow(max(1.0-r,0.0),1.7); gl_FragColor = vec4(vC*vF*(a+pow(max(1.0-r*2.2,0.0),2.0)*1.5), a); }';

  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  function build(ctx) {
    var T = ctx.THREE || window.THREE, path = ctx.path || [], PL = path.length;
    if (!T || PL < 8) return null;
    var rnd = prng(SEED), k, q, rl, rx, rz, nrx = [], nrz = [], alive = true;
    for (k = 0; k < PL; k++) {
      rl = Math.sqrt(path[k].r[0] * path[k].r[0] + path[k].r[2] * path[k].r[2]) || 1;
      nrx.push(path[k].r[0] / rl); nrz.push(path[k].r[2] / rl);
    }

    function pick(arr) { return arr[Math.floor(rnd() * arr.length)]; }
    /* solid piece: kind, centre/base position, size, Euler tilt, colour, and its highest local y (for the ceiling) */
    function prm(kind, x, y, z, sx, sy, sz, rx2, ry, rz2, hex, top) { return { k: kind, x: x, y: y, z: z, sx: sx, sy: sy, sz: sz, rx: rx2 || 0, ry: ry || 0, rz: rz2 || 0, hex: hex, top: top }; }
    /* centred box: its top is the centre plus half height, plus the lean of the corners */
    function bxp(x, y, z, sx, sy, sz, rx2, ry, rz2, hex) {
      return prm('box', x, y, z, sx, sy, sz, rx2, ry, rz2, hex, y + sy * 0.5 + Math.abs(Math.sin(rz2 || 0)) * sx * 0.5 + Math.abs(Math.sin(rx2 || 0)) * sz * 0.5);
    }
    function lt(x, y, z, c, sz) { return { x: x, y: y, z: z, c: c, sz: sz }; }
    /* a layout is finished once its highest point (solids and wisps with their bob) is known */
    function finish(P, L, rf) {
      var top = -1e9, j;
      for (j = 0; j < P.length; j++) if (P[j].top > top) top = P[j].top;
      for (j = 0; j < L.length; j++) if (L[j].y + BOB_Y > top) top = L[j].y + BOB_Y;
      return { pieces: P, lights: L, rf: rf + BOB_R, rawTop: Math.max(top, 1) };
    }

    /* A. drowned chapel: broken ring of stone columns, arches across column pairs, a leaning bell tower, fallen blocks */
    function layoutA() {
      var P = [], L = [], n = 8 + Math.floor(rnd() * 5), R = 700, c = [], j, a, h, tl, rzT, sn, cx, cz, mid, rm, ch, hMin, bl, th, pairs = 0;
      var tx, tz, hb, ry0, rzB, capY, bb, rr, sy;
      for (j = 0; j < n; j++) {
        a = j / n * TAU + (rnd() - 0.5) * 0.12;
        sn = rnd() < 0.2;
        h = sn ? 250 + rnd() * 60 : 420 + rnd() * 180;
        tl = rnd() < 0.5 ? 0.1 + rnd() * 0.15 : 0;
        rzT = rnd() < 0.5 ? tl : -tl;
        cx = Math.cos(a) * R; cz = Math.sin(a) * R;
        P.push(bxp(cx, -SINK + h * 0.5, cz, 90, h, 90, 0, rnd() * TAU, rzT, pick(STONE)));
        c.push({ h: h, ok: !sn });
      }
      /* 3 to 4 arches spanning neighbouring tall column pairs; the arch plane is tangent to the ring */
      for (j = 0; j < n && pairs < 4; j++) {
        if (!c[j].ok || !c[(j + 1) % n].ok || rnd() < 0.5) continue;
        mid = (j + 0.5) / n * TAU; rm = R * Math.cos(PI / n); ch = R * Math.sin(PI / n);
        hMin = Math.min(c[j].h, c[(j + 1) % n].h); bl = -SINK + hMin - 110;
        th = Math.atan2(-Math.cos(mid), -Math.sin(mid));
        P.push(prm('tor', rm * Math.cos(mid), bl, rm * Math.sin(mid), ch, 150, ch * 0.5, 0, th, 0, pick(STONE), bl + 150));
        pairs++;
      }
      /* one leaning bell tower near the middle, with a pyramid cap sitting on its tilted top */
      tx = (rnd() - 0.5) * 160; tz = (rnd() - 0.5) * 160; hb = 460 + rnd() * 160; ry0 = rnd() * TAU; rzB = (rnd() < 0.5 ? 1 : -1) * 0.12;
      P.push(bxp(tx, -SINK + hb * 0.5, tz, 260, hb, 260, 0, ry0, rzB, STONE[1]));
      capY = -SINK + hb * 0.5 + hb * 0.5 * Math.cos(rzB);
      P.push(prm('cone4', tx - hb * 0.5 * Math.sin(rzB), capY, tz, 184, 160, 184, 0, ry0 + PI / 4, rzB, STONE[0], capY + 165));
      /* fallen blocks lying in the water around the base */
      for (j = 0; j < 5; j++) {
        a = rnd() * TAU; rr = 350 + rnd() * 500; sy = 60 + rnd() * 30;
        P.push(bxp(Math.cos(a) * rr, -SINK + sy * 0.5 - 10, Math.sin(a) * rr, 120 + rnd() * 80, sy, 100 + rnd() * 60, (rnd() - 0.5) * 0.2, rnd() * TAU, (rnd() - 0.5) * 0.2, pick(STONE)));
      }
      /* four amber votive candles at the foot of the ruins, teal and pale wisps drifting above the water */
      for (j = 0; j < 4; j++) { a = rnd() * TAU; rr = 300 + rnd() * 120; L.push(lt(Math.cos(a) * rr, 50 + rnd() * 15, Math.sin(a) * rr, AMBER, 0.6 + rnd() * 1.8)); }
      for (j = 0; j < 12; j++) { a = rnd() * TAU; rr = 150 + rnd() * 650; L.push(lt(Math.cos(a) * rr, 40 + rnd() * 160, Math.sin(a) * rr, rnd() < 0.7 ? TEAL : PALE, 0.6 + rnd() * 1.8)); }
      return finish(P, L, RF[0]);
    }

    /* B. mangrove root islet: squashed mound, arched stilt roots, one tapered dead trunk with hanging moss, wisps among the roots */
    function layoutB() {
      var P = [], L = [], Rm = 500 + rnd() * 300, mY = -0.15 * Rm, nR, nC, nW, j, a, rr, r, tx, tz, hT, tl, sL;
      P.push(prm('ico', 0, mY, 0, Rm, Rm * 0.3, Rm, 0, rnd() * TAU, 0, pick(MOUND), mY + Rm * 0.3));
      nR = 10 + Math.floor(rnd() * 7);
      for (j = 0; j < nR; j++) {
        a = j / nR * TAU + (rnd() - 0.5) * 0.3; rr = Rm * 0.85; r = 180 + rnd() * 240;
        P.push(prm('tor', Math.cos(a) * rr, -60, Math.sin(a) * rr, r, r * 0.8, r * 0.5, 0, rnd() * TAU, 0, WOOD, -60 + r * 0.8));
      }
      tx = (rnd() - 0.5) * 80; tz = (rnd() - 0.5) * 80; hT = 560 + rnd() * 120; tl = (rnd() - 0.5) * 0.1;
      P.push(prm('cyl', tx, -60, tz, 110, hT, 110, 0, rnd() * TAU, tl, WOOD, -60 + hT + Math.abs(Math.sin(tl)) * 110));
      /* moss curtains: thin cones flipped to hang from the canopy level at the top of the trunk */
      nC = 4 + Math.floor(rnd() * 3);
      for (j = 0; j < nC; j++) {
        a = rnd() * TAU; rr = 110 + rnd() * 90; sL = 200 + rnd() * 200;
        P.push(prm('cone5', tx + Math.cos(a) * rr, -60 + hT - 60, tz + Math.sin(a) * rr, 70, sL, 70, PI, rnd() * TAU, 0, MOSS, -60 + hT - 55));
      }
      nW = 18 + Math.floor(rnd() * 9);
      for (j = 0; j < nW; j++) { a = rnd() * TAU; rr = Rm * 0.85 + (rnd() - 0.5) * 300; L.push(lt(Math.cos(a) * rr, 60 + rnd() * 90, Math.sin(a) * rr, rnd() < 0.7 ? TEAL : PALE, 0.6 + rnd() * 1.8)); }
      return finish(P, L, RF[1]);
    }

    /* C. wisp marsh: clumps of reed tufts, half-sunk mossy stones, and many teal wisps hovering over the water */
    function layoutC() {
      var P = [], L = [], target = 60 + Math.floor(rnd() * 31), made = 0, ang, rho, ccx, ccz, m, j, ox, oz, sy, nS, r, nW;
      while (made < target) {
        ang = rnd() * TAU; rho = Math.sqrt(rnd()) * 1350; ccx = Math.cos(ang) * rho; ccz = Math.sin(ang) * rho;
        m = 5 + Math.floor(rnd() * 4);
        for (j = 0; j < m; j++) {
          ox = (rnd() - 0.5) * 60; oz = (rnd() - 0.5) * 60; sy = 150 + rnd() * 170;
          P.push(prm('cone5', ccx + ox, -30, ccz + oz, 10, sy, 10, (rnd() - 0.5) * 0.1, rnd() * TAU, (rnd() - 0.5) * 0.1, REED, -30 + sy + 5));
        }
        made += m;
      }
      nS = 6 + Math.floor(rnd() * 5);
      for (j = 0; j < nS; j++) {
        ang = rnd() * TAU; rho = Math.sqrt(rnd()) * 1150; r = 80 + rnd() * 80;
        P.push(prm('ico', Math.cos(ang) * rho, -r * 0.15, Math.sin(ang) * rho, r, r * 0.5, r * 0.9, 0, rnd() * TAU, 0, MOSSY, -r * 0.15 + r * 0.5));
      }
      nW = 26 + Math.floor(rnd() * 13);
      for (j = 0; j < nW; j++) { ang = rnd() * TAU; rho = Math.sqrt(rnd()) * 1350; L.push(lt(Math.cos(ang) * rho, 40 + rnd() * 160, Math.sin(ang) * rho, rnd() < 0.7 ? TEAL : PALE, 0.6 + rnd() * 1.8)); }
      return finish(P, L, RF[2]);
    }

    /* D. standing-stone ring: leaning monoliths on a ring, lintels across neighbours, a low altar with a teal flame and amber candles */
    function layoutD() {
      var P = [], L = [], n = 9 + Math.floor(rnd() * 3), R = 600, mono = [], a, sy, rzT, ry, x, z, j, nL, k, k2, mid, chord, rm, yTop, rl2;
      for (j = 0; j < n; j++) {
        a = j / n * TAU; sy = 380 + rnd() * 240; rzT = (rnd() < 0.5 ? 1 : -1) * (0.08 + rnd() * 0.08);
        ry = Math.atan2(-Math.cos(a), -Math.sin(a)) + (rnd() - 0.5) * 0.1;
        x = Math.cos(a) * R; z = Math.sin(a) * R;
        P.push(bxp(x, -SINK + sy * 0.5, z, 120, sy, 70, 0, ry, rzT, pick(STONE)));
        mono.push(sy);
      }
      nL = 2 + Math.floor(rnd() * 2);
      for (j = 0; j < nL; j++) {
        k = Math.floor(j * n / nL + rnd() * 1.5) % n; k2 = (k + 1) % n;
        mid = (k + 0.5) / n * TAU; chord = 2 * R * Math.sin(PI / n); rm = R * Math.cos(PI / n);
        yTop = -SINK + Math.min(mono[k], mono[k2]);
        P.push(bxp(rm * Math.cos(mid), yTop + 10, rm * Math.sin(mid), chord + 60, 60, 100, 0, Math.atan2(-Math.cos(mid), -Math.sin(mid)), 0, STONE[1]));
      }
      P.push(bxp(0, 20, 0, 260, 60, 160, 0, rnd() * TAU, 0, STONE[1]));
      L.push(lt(0, 75, 0, TEAL, 2.4));
      for (j = 0; j < 4; j++) { a = j / 4 * TAU + rnd() * 0.4; L.push(lt(Math.cos(a) * 170, 55 + rnd() * 15, Math.sin(a) * 170, AMBER, 0.6 + rnd() * 1.8)); }
      for (j = 0; j < 14; j++) { a = rnd() * TAU; rl2 = 300 + rnd() * 500; L.push(lt(Math.cos(a) * rl2, 40 + rnd() * 140, Math.sin(a) * rl2, rnd() < 0.6 ? PALE : TEAL, 0.6 + rnd() * 1.8)); }
      return finish(P, L, RF[3]);
    }

    var LAYOUTS = [layoutA, layoutB, layoutC, layoutD];

    /* nearest course point to (cx,cz), and the lowest course point within (nearest + LOW_REACH) of it */
    function scanTrack(cx, cz) {
      var best = 1e30, bi = 0, lowY = 1e30, lim, d, d2, dx, dz, q;
      for (q = 0; q < PL; q++) { dx = cx - path[q].p[0]; dz = cz - path[q].p[2]; d2 = dx * dx + dz * dz; if (d2 < best) { best = d2; bi = q; } }
      d = Math.sqrt(best); lim = (d + LOW_REACH) * (d + LOW_REACH);
      for (q = 0; q < PL; q++) {
        dx = cx - path[q].p[0]; dz = cz - path[q].p[2]; d2 = dx * dx + dz * dz;
        if (d2 < lim && path[q].p[1] < lowY) lowY = path[q].p[1];
      }
      return { d: d, i: bi, lowY: lowY };
    }

    /* placement: 14 slots along the course, each tried at 7200..11000 on the right side only */
    var sites = [], slot, idx, lay, pt, np, cx, cz, lat, sc, ok, s2, baseY, avail, placed, dd;
    for (slot = 0; slot < NSLOT; slot++) {
      idx = Math.min(PL - 1, Math.floor((slot + 0.5) / NSLOT * PL));
      lay = LAYOUTS[slot % 4]();
      pt = path[idx]; rx = nrx[idx]; rz = nrz[idx];
      placed = null;
      for (lat = LAT_MIN; lat <= LAT_MAX && !placed; lat += LAT_STEP) {
        cx = pt.p[0] + rx * lat; cz = pt.p[2] + rz * lat;
        sc = scanTrack(cx, cz);
        if (sc.d < TRACK_MIN || sc.d < CLEAR + lay.rf + 150 || sc.d > FAR_MAX) continue;
        np = path[sc.i];
        if ((cx - np.p[0]) * nrx[sc.i] + (cz - np.p[2]) * nrz[sc.i] <= 0) continue;
        ok = true;
        for (s2 = 0; s2 < sites.length; s2++) {
          dd = Math.sqrt((cx - sites[s2].cx) * (cx - sites[s2].cx) + (cz - sites[s2].cz) * (cz - sites[s2].cz));
          if (dd < lay.rf + sites[s2].rf + SITE_GAP) { ok = false; break; }
        }
        if (!ok) continue;
        baseY = np.p[1] - WATER_DROP;
        avail = (sc.lowY - CEIL_GAP) - baseY;
        if (avail < MIN_AVAIL) continue;
        placed = { cx: cx, cz: cz, baseY: baseY, S: Math.min(1, avail / lay.rawTop), rf: lay.rf, lay: lay, yaw: rnd() * TAU };
      }
      if (placed) sites.push(placed);
    }
    if (!sites.length) return null;

    /* collect instances per primitive, then build one InstancedMesh per primitive */
    var BUCKET = { box: [], cone5: [], cone4: [], cyl: [], tor: [], ico: [] };
    var LP = [], LPh = [], LC = [], LSz = [];
    var qSite = new T.Quaternion(), qObj = new T.Quaternion(), qq = new T.Quaternion(), eu = new T.Euler(), up = new T.Vector3(0, 1, 0);
    var pv = new T.Vector3(), sv = new T.Vector3(), mtx = new T.Matrix4();
    var si, j2, p, l, S, cs, sn2, lx, ly, lz;
    for (si = 0; si < sites.length; si++) {
      var st = sites[si];
      S = st.S; cs = Math.cos(st.yaw); sn2 = Math.sin(st.yaw);
      qSite.setFromAxisAngle(up, st.yaw);
      for (j2 = 0; j2 < st.lay.pieces.length; j2++) {
        p = st.lay.pieces[j2];
        lx = p.x * S; lz = p.z * S;
        pv.set(st.cx + lx * cs + lz * sn2, st.baseY + p.y * S, st.cz - lx * sn2 + lz * cs);
        eu.set(p.rx, p.ry, p.rz, 'YXZ'); qObj.setFromEuler(eu);
        qq.multiplyQuaternions(qSite, qObj);
        sv.set(p.sx * S, p.sy * S, p.sz * S);
        mtx.compose(pv, qq, sv);
        BUCKET[p.k].push({ m: mtx.clone(), c: p.hex });
      }
      for (j2 = 0; j2 < st.lay.lights.length; j2++) {
        l = st.lay.lights[j2];
        lx = l.x * S; lz = l.z * S;
        LP.push(st.cx + lx * cs + lz * sn2, st.baseY + l.y * S, st.cz - lx * sn2 + lz * cs);
        LC.push(l.c[0], l.c[1], l.c[2]);
        LPh.push(rnd() * 40); LSz.push(l.sz);
      }
    }

    var group = new T.Group(), geos = [], mats = [], meshes = [], col = new T.Color();
    function geoBase(g) { g.translate(0, 0.5, 0); return g; }
    var GEO = {
      box: new T.BoxGeometry(1, 1, 1),
      cone5: geoBase(new T.ConeGeometry(1, 1, 5, 1)),
      cone4: geoBase(new T.ConeGeometry(1, 1, 4, 1)),
      cyl: geoBase(new T.CylinderGeometry(0.45, 1, 1, 6, 1)),
      tor: new T.TorusGeometry(1, 0.12, 5, 10, PI),
      ico: new T.IcosahedronGeometry(1, 1)
    };
    var mSolid = new T.MeshLambertMaterial({ color: 0xffffff });
    var mFlat = new T.MeshLambertMaterial({ color: 0xffffff, flatShading: true });
    var kinds = ['box', 'cone5', 'cone4', 'cyl', 'tor', 'ico'], kk, list2, im, mat, ii;
    for (kk = 0; kk < kinds.length; kk++) {
      list2 = BUCKET[kinds[kk]];
      if (!list2.length) continue;
      geos.push(GEO[kinds[kk]]);
      mat = kinds[kk] === 'ico' ? mFlat : mSolid;
      im = new T.InstancedMesh(GEO[kinds[kk]], mat, list2.length);
      for (ii = 0; ii < list2.length; ii++) { im.setMatrixAt(ii, list2[ii].m); im.setColorAt(ii, col.setHex(list2[ii].c)); }
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.frustumCulled = false; im.castShadow = false; im.receiveShadow = false;
      group.add(im); meshes.push(im);
    }
    mats.push(mSolid, mFlat);

    /* wisps and candles: one additive Points object for every site */
    var wMat = null, pg = null, pts = null;
    if (LP.length) {
      pg = new T.BufferGeometry();
      pg.setAttribute('position', new T.Float32BufferAttribute(LP, 3));
      pg.setAttribute('ph', new T.Float32BufferAttribute(LPh, 1));
      pg.setAttribute('col', new T.Float32BufferAttribute(LC, 3));
      pg.setAttribute('sz', new T.Float32BufferAttribute(LSz, 1));
      wMat = new T.ShaderMaterial({ uniforms: { uT: { value: 0 } }, vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false });
      pts = new T.Points(pg, wMat); pts.frustumCulled = false;
      group.add(pts); geos.push(pg); mats.push(wMat);
    }

    ctx.add(group);
    if (typeof ctx.addAnimated === 'function') {
      ctx.addAnimated(function (t) {
        if (!alive || !wMat) return;
        wMat.uniforms.uT.value = t;
      });
    }

    return function () {
      alive = false;
      try { if (group.parent) group.parent.remove(group); } catch (e) {}
      for (ii = 0; ii < meshes.length; ii++) { try { meshes[ii].dispose(); } catch (e) {} }
      for (ii = 0; ii < geos.length; ii++) { try { geos[ii].dispose(); } catch (e) {} }
      for (ii = 0; ii < mats.length; ii++) { try { mats[ii].dispose(); } catch (e) {} }
      meshes.length = 0; geos.length = 0; mats.length = 0;
    };
  }
})();
