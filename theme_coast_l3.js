/* COASTAL CLIFFS - detail layer 3: atmosphere, light and motion.
   Wraps the base 'coast' theme (theme_coast.js) and adds, without touching lighting or post:
   - distant silhouettes: two far skyline sheets (21000 left, 25000 right) that fade into the horizon fog (aerial perspective)
   - distant islets on the open water (12000 to 24000 right of the course), drawn from pack_coast.js models
   - four soft light shafts in the air far left, additive, slow opacity breathing
   - one Points system: sea glints on the water (right side) and warm dust motes over the left clifftop, twinkle and
     drift done in the vertex shader so there is no per-frame CPU work per point
   - a flock of 28 swallow-like birds in two loops, one InstancedMesh, updated in place
   Layout: everything sits at least 2500 units sideways of the course (the nearest is 4000), nothing hangs over the
   flight corridor, and heights are relative to the nearby path point. No shadows, no rain, no darkening.
   Budget: about 7 draw calls. No pack of its own; the islets reuse models already in nature/pack_coast.js. */
(function () {
  var list = window.ThemePack || []; var base = null;
  for (var i = 0; i < list.length; i++) if (list[i].id === 'coast') base = list[i];
  if (!base) return; var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx); var d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('coast l3', e); }
    return function () { try { if (typeof d1 === 'function') d1(); } catch (e) {} try { if (typeof d2 === 'function') d2(); } catch (e) {} };
  };

  var PI = Math.PI, TAU = Math.PI * 2, PACK = 'coast', SEA = 1500, STEP = 4;
  function hash(n) { var f = Math.sin(n * 127.1 + 311.7) * 43758.5453; return f - Math.floor(f); }
  function cv(w, h) {
    try { var c = document.createElement('canvas'); c.width = w; c.height = h; var g = c.getContext('2d'); return g ? { c: c, g: g } : null; } catch (e) { return null; }
  }

  /* soft round dot for the Points system (alpha falls off from the centre) */
  function dotCanvas() {
    var o = cv(32, 32); if (!o) return null;
    var img = o.g.createImageData(32, 32), d = img.data, x, y, k;
    for (y = 0; y < 32; y++) for (x = 0; x < 32; x++) {
      var dx = (x + 0.5) / 16 - 1, dy = (y + 0.5) / 16 - 1, r = Math.sqrt(dx * dx + dy * dy);
      var a = Math.max(0, 1 - r); a = a * a; k = (y * 32 + x) * 4;
      d[k] = 255; d[k + 1] = 255; d[k + 2] = 255; d[k + 3] = Math.round(a * 255);
    }
    o.g.putImageData(img, 0, 0);
    return o.c;
  }
  /* light shaft texture: bright core, soft sides, faded top and bottom */
  function shaftCanvas() {
    var o = cv(32, 256); if (!o) return null;
    var img = o.g.createImageData(32, 256), d = img.data, x, y, k;
    for (y = 0; y < 256; y++) for (x = 0; x < 32; x++) {
      var u = (x + 0.5) / 32 * 2 - 1, v = (y + 0.5) / 256;
      var a = Math.max(0, 1 - Math.abs(u)); a = a * a * Math.pow(Math.sin(v * PI), 0.8);
      k = (y * 32 + x) * 4;
      d[k] = 255; d[k + 1] = 246; d[k + 2] = 220; d[k + 3] = Math.round(a * 255);
    }
    o.g.putImageData(img, 0, 0);
    return o.c;
  }
  /* a small swallow: four triangles, one merged geometry */
  function birdGeometry(T) {
    var v = new Float32Array([
      0, 0, -6, -9, 0.3, -1.5, 0, 0, 2.5,
      0, 0, 2.5, -9, 0.3, -1.5, -3, 0, 4,
      0, 0, -6, 0, 0, 2.5, 9, 0.3, -1.5,
      0, 0, 2.5, 3, 0, 4, 9, 0.3, -1.5
    ]);
    var g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(v, 3)); g.computeVertexNormals();
    return g;
  }

  function build(ctx) {
    var T = ctx.THREE || window.THREE, AR = ctx.path || [], PL = AR.length;
    var rnd = ctx.rnd || Math.random, NK = window.NatureKit, packOK = !!(NK && window.NaturePacks && window.NaturePacks[PACK]);
    if (PL < 8 || !T) return null;
    var disposables = [], mats = [], uT = { value: 0 }, anim = [], i, j, k;
    function keep(o) { disposables.push(o); return o; }
    function seaY(pt) { return pt.p[1] - SEA; }
    function rowsOf() {
      var rows = [], ri;
      for (ri = 0; ri < PL; ri += STEP) rows.push(ri);
      if (rows[rows.length - 1] !== PL - 1) rows.push(PL - 1);
      return rows;
    }
    var rows = rowsOf(), R = rows.length;
    /* course clearance (see theme_coast.js): nothing closer than 2500 to any path point, so folding courses stay clear */
    var TX = new Float64Array(PL), TZ = new Float64Array(PL);
    for (k = 0; k < PL; k++) { TX[k] = AR[k].p[0]; TZ[k] = AR[k].p[2]; }
    function clearOfCourse(x, z, Rr) {
      var lim = (Rr + 2500) * (Rr + 2500);
      for (var q = 0; q < PL; q++) { var dx = TX[q] - x, dz = TZ[q] - z; if (dx * dx + dz * dz < lim) return false; }
      return true;
    }

    /* ---------- distant silhouettes: two skyline sheets, fogged into the horizon colour */
    var sp = [], si = [];
    [-21000, 25000].forEach(function (L0, s) {
      var start = sp.length / 3;
      for (j = 0; j < R; j++) {
        var P = AR[rows[j]], g = seaY(P);
        var H = 900 + 900 * (0.5 + 0.5 * Math.sin(j * 0.21 + s * 2.0)) + 500 * hash(rows[j] * 0.37 + s * 11.0);
        sp.push(P.p[0] + P.r[0] * L0, g - 400, P.p[2] + P.r[2] * L0);
        sp.push(P.p[0] + P.r[0] * L0, g + H, P.p[2] + P.r[2] * L0);
      }
      for (j = 0; j < R - 1; j++) { var a = start + j * 2; si.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
    });
    var ridgeGeo = keep(new T.BufferGeometry());
    ridgeGeo.setAttribute('position', new T.Float32BufferAttribute(sp, 3));
    ridgeGeo.setIndex(si);
    var ridgeMat = keep(new T.MeshBasicMaterial({ color: 0x7fa9c4, side: T.DoubleSide, fog: true })); mats.push(ridgeMat);
    var ridge = new T.Mesh(ridgeGeo, ridgeMat); ridge.frustumCulled = false; ridge.userData.noClear = 1;
    ctx.add(ridge);

    /* ---------- distant islets on the open water, right of the course (positive lateral only) */
    var ISL = ['pk_rocks-a', 'pk_rocks-b', 'nk_rock_tallB'];
    if (packOK) {
      var islPal = { _defaultMat: 0xb8ae98, Rock: 0xb8ae98, colormap: 0xb8ae98 };
      var islMat = keep(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0, envMapIntensity: 0.8 })); mats.push(islMat);
      ISL.forEach(function (id, n) {
        var geo = NK.geometry(PACK, id, islPal, 'l3islet'); if (!geo) return;
        var cnt = 4 + (n === 2 ? 2 : 0), im = new T.InstancedMesh(geo, islMat, cnt), dm = new T.Object3D(), q;
        for (q = 0; q < cnt; q++) {
          var pt, lat, x, z, tries = 0;
          do {
            pt = AR[Math.floor(rnd() * PL)]; lat = 12000 + rnd() * 12000;
            x = pt.p[0] + pt.r[0] * lat; z = pt.p[2] + pt.r[2] * lat;
          } while (!clearOfCourse(x, z, 340) && ++tries < 40);   /* islets are at most ~340 wide */
          var clr = clearOfCourse(x, z, 340);   /* no clear spot in 40 tries: hide this islet (zero scale) rather than put it on the course */
          var hgt = 260 + rnd() * 340, sc = hgt / Math.max(0.01, geo.userData.h);
          dm.position.set(x, seaY(pt) - 0.2 * hgt, z); dm.rotation.set(0, rnd() * TAU, 0); dm.scale.setScalar(clr ? sc : 0); dm.updateMatrix();
          im.setMatrixAt(q, dm.matrix);
        }
        im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); im.castShadow = false; im.receiveShadow = false; im.frustumCulled = false;
        ctx.add(im);
      });
    }

    /* ---------- light shafts: four soft additive sheets in the air far left, slowly breathing */
    var shaftTex = keep(new T.CanvasTexture(shaftCanvas())); shaftTex.colorSpace = T.SRGBColorSpace; shaftTex.needsUpdate = true;
    var shaftMat = keep(new T.MeshBasicMaterial({ map: shaftTex, color: 0xffffff, transparent: true, opacity: 0.07, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false })); mats.push(shaftMat);
    var shaftGeo = keep(new T.PlaneGeometry(1, 1));
    var SH = 4, shafts = new T.InstancedMesh(shaftGeo, shaftMat, SH), mBasis = new T.Matrix4(), qn = new T.Quaternion(), vp = new T.Vector3(), vs = new T.Vector3();
    for (k = 0; k < SH; k++) {
      var pS = AR[Math.floor((k + 0.5) / SH * PL)] || AR[0];
      var lS = -9000 - k * 1800, sS = 2600 + rnd() * 900, tS = 0;
      /* push each shaft further out until its footprint (about 1800 each side) clears the course */
      while (tS++ < 40 && !clearOfCourse(pS.p[0] + pS.r[0] * lS, pS.p[2] + pS.r[2] * lS, 1800)) lS -= 500;
      var X = new T.Vector3(pS.f[0], pS.f[1], pS.f[2]), Z = new T.Vector3(pS.r[0], pS.r[1], pS.r[2]), Y = new T.Vector3().crossVectors(Z, X).normalize();
      mBasis.makeBasis(X, Y, Z); qn.setFromRotationMatrix(mBasis);
      vp.set(pS.p[0] + pS.r[0] * lS, seaY(pS) + 1500 + rnd() * 600, pS.p[2] + pS.r[2] * lS);
      vs.set(sS, sS * 1.15, 1);
      mBasis.compose(vp, qn, vs);
      shafts.setMatrixAt(k, mBasis);
    }
    shafts.instanceMatrix.needsUpdate = true; shafts.computeBoundingSphere(); shafts.frustumCulled = false; shafts.castShadow = false;
    ctx.add(shafts);

    /* ---------- one Points system: sea glints on the water (right) and dust motes over the left clifftop */
    var NS = 600, ND = 220, NP = NS + ND;
    var pp = new Float32Array(NP * 3), psz = new Float32Array(NP), pph = new Float32Array(NP), pdr = new Float32Array(NP * 3);
    for (k = 0; k < NP; k++) {
      var sea = k < NS, pq = AR[Math.floor(rnd() * PL)], x2, y2, z2, lat2;
      if (sea) {
        lat2 = 4000 + rnd() * 18000;
        x2 = pq.p[0] + pq.r[0] * lat2; z2 = pq.p[2] + pq.r[2] * lat2; y2 = seaY(pq) + 3;
        psz[k] = 55 + rnd() * 60;
        pdr[k * 3] = 0; pdr[k * 3 + 1] = 0; pdr[k * 3 + 2] = 0;
      } else {
        lat2 = -(6000 + rnd() * 8000);
        x2 = pq.p[0] + pq.r[0] * lat2; z2 = pq.p[2] + pq.r[2] * lat2; y2 = seaY(pq) + 1950 + rnd() * 600;
        psz[k] = 70 + rnd() * 50;
        pdr[k * 3] = (rnd() - 0.5) * 120; pdr[k * 3 + 1] = (rnd() - 0.5) * 60; pdr[k * 3 + 2] = (rnd() - 0.5) * 120;
      }
      pp[k * 3] = x2; pp[k * 3 + 1] = y2; pp[k * 3 + 2] = z2;
      pph[k] = rnd() * TAU;
    }
    var pgeo = keep(new T.BufferGeometry());
    pgeo.setAttribute('position', new T.BufferAttribute(pp, 3));
    pgeo.setAttribute('aSz', new T.BufferAttribute(psz, 1));
    pgeo.setAttribute('aPh', new T.BufferAttribute(pph, 1));
    pgeo.setAttribute('aDr', new T.BufferAttribute(pdr, 3));
    var dotTex = keep(new T.CanvasTexture(dotCanvas())); dotTex.needsUpdate = true;
    var pmat = keep(new T.PointsMaterial({ color: 0xffffff, map: dotTex, transparent: true, opacity: 0.95, depthWrite: false, blending: T.AdditiveBlending, sizeAttenuation: true, size: 1 }));
    pmat.onBeforeCompile = function (s) {
      s.uniforms.uT = uT;
      s.vertexShader = 'uniform float uT;\nattribute float aSz;\nattribute float aPh;\nattribute vec3 aDr;\n' + s.vertexShader
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n transformed += aDr * sin(uT * 0.35 + aPh);')
        .replace('gl_PointSize = size;', 'gl_PointSize = aSz * (0.3 + 0.7 * pow(max(0.0, sin(uT * 2.4 + aPh)), 6.0));');
    };
    pmat.customProgramCacheKey = function () { return 'coast_l3_points'; };
    mats.push(pmat);
    var pts = new T.Points(pgeo, pmat); pts.frustumCulled = false; pts.userData.noClear = 1;
    ctx.add(pts);

    /* ---------- birds: two loops of swallows, one instanced draw call, positions written in place each frame */
    var BN = 28, bGeo = keep(birdGeometry(T));
    var bMat = keep(new T.MeshBasicMaterial({ color: 0x3b4350, side: T.DoubleSide, fog: true })); mats.push(bMat);
    var birds = new T.InstancedMesh(bGeo, bMat, BN), bAnch = [], bDummy = new T.Object3D();
    for (k = 0; k < BN; k++) {
      var fp = AR[Math.floor((k < BN / 2 ? 0.3 : 0.6) * PL)] || AR[0], side2 = k < BN / 2 ? -1 : 1, bl, bx, bz, btries = 0;
      do {
        bl = (7000 + rnd() * 2000) * side2; bx = fp.p[0] + fp.r[0] * bl; bz = fp.p[2] + fp.r[2] * bl;
      } while (!clearOfCourse(bx, bz, 680) && ++btries < 40);   /* loop radius is at most 680 */
      bAnch.push({ x: bx, y: seaY(fp) + 2100 + rnd() * 700, z: bz, R: 380 + rnd() * 300, ph: rnd() * TAU, sp: 0.2 + rnd() * 0.12, s: 4.2 + rnd() * 1.0, fl: 9 + rnd() * 5 });
    }
    birds.frustumCulled = false; birds.castShadow = false; ctx.add(birds);
    function birdsUpdate(t) {
      for (var q = 0; q < BN; q++) {
        var A = bAnch[q], a2 = t * A.sp + A.ph;
        bDummy.position.set(A.x + Math.cos(a2) * A.R, A.y + Math.sin(t * 0.7 + A.ph) * 25, A.z + Math.sin(a2) * A.R);
        bDummy.rotation.set(0, PI - a2, 0);
        var flap = 0.7 + 0.6 * Math.abs(Math.sin(t * A.fl + A.ph));
        bDummy.scale.set(A.s, A.s * flap, A.s);
        bDummy.updateMatrix(); birds.setMatrixAt(q, bDummy.matrix);
      }
      birds.instanceMatrix.needsUpdate = true;
    }

    /* ---------- animation: shader uniform for the points, shaft breathing, bird loops */
    ctx.addAnimated(function (t) {
      uT.value = t;
      shaftMat.opacity = 0.06 + 0.025 * Math.sin(t * 0.3);
      birdsUpdate(t);
    });

    return function () {
      for (var q = 0; q < mats.length; q++) { try { mats[q].dispose(); } catch (e) {} }
      mats.length = 0;
      for (var d = 0; d < disposables.length; d++) { try { disposables[d].dispose(); } catch (e) {} }
      disposables.length = 0;
      anim.length = 0;
    };
  }
})();
