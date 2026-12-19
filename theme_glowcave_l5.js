/* GLOWING CAVERN - detail layer 5: cohesion and polish. Wraps the base 'glowcave' theme (theme_glowcave.js) and
   the earlier layers, and adds:
   - look: a brighter, more readable cavern (teal-to-cream sky, stronger sun and hemi light, slightly lifted exposure)
   - ramp: a new procedural PBR surface of polished warm flagstones with teal crystal inlay seams (albedo, normal derived
     from a height canvas, roughness, emissive seams), set through ctx.setRampMaps / ctx.setRampFx
   - ground cover: about 70 tight clusters, 2800-6400 units sideways of the course, each a crystal shard group with pebbles,
     moss domes, a few light pools and drifting motes. Clusters fill the empty mid-band between the layer 2 scatter and the
     far walls, so the floor reads as a place rather than a plain surface.
   - boulder fields: 12 small fields of pack rocks (NatureKit 'rockTallA', 'rockTallB', 'stoneTallG', 'cliffBlockCave')
     with pebble rings, set well out from the track.
   Track safety: every item is checked against a spatial grid of ALL path points (nothing within CLR units xz of any
   track point, the item's own footprint added), sits on the floor ribbon (1600 under the nearest point, sinking toward
   the far edges), and nothing hangs over the course.
   Budget: 1 shard InstancedMesh, 1 moss, 1 pebble, 1 pool, 4 rock models (InstancedMesh), 1 motes Points = about 9 draw calls.
   Procedural geometry and materials are disposed on theme change; NatureKit geometry is cached and shared (not disposed here).
   Note: index.html must load this file after theme_glowcave_l3.js (not done here). */
(function () {
  'use strict';
  var list = window.ThemePack || []; var base = null;
  for (var i = 0; i < list.length; i++) if (list[i].id === 'glowcave') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx); var d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('glowcave l5', e); }
    return function () { try { if (typeof d1 === 'function') d1(); } catch (e) {} try { if (typeof d2 === 'function') d2(); } catch (e) {} };
  };

  var PACK = 'glowcave', PI = Math.PI, TAU = PI * 2, DROP = 1600, HW = 16000, CLR = 2640, CELL = 2700;
  var TEAL = [0.55, 1, 0.92], ICE = [0.9, 1, 1], AMBER = [1, 0.8, 0.5], VIOLET = [0.86, 0.72, 1];
  var STONE = [0.92, 0.9, 0.86], STONE2 = [0.72, 0.8, 0.78], MOSS = [0.72, 1, 0.84], MOSS2 = [0.95, 1, 0.8];
  var SHARD_TINTS = [TEAL, ICE, AMBER, VIOLET];

  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function call(ctx, name) {
    var a = Array.prototype.slice.call(arguments, 2);
    try { if (ctx && typeof ctx[name] === 'function') return ctx[name].apply(ctx, a); } catch (e) {}
  }
  function setProp(o, k, v) { try { if (o) o[k] = v; } catch (e) {} }
  function cv(w, h) {
    try { var c = document.createElement('canvas'); c.width = w; c.height = h; var g = c.getContext('2d'); return g ? { c: c, g: g } : null; } catch (e) { return null; }
  }
  function grey(v) { v = Math.max(0, Math.min(255, Math.round(v))); return 'rgb(' + v + ',' + v + ',' + v + ')'; }
  function rgbStr(r, g, b) { return 'rgb(' + Math.round(Math.max(0, Math.min(255, r))) + ',' + Math.round(Math.max(0, Math.min(255, g))) + ',' + Math.round(Math.max(0, Math.min(255, b))) + ')'; }

  /* same floor rule as the base theme: the ground sits DROP under the run and sinks a little toward the far edges */
  function groundY(pt, L) { return pt.p[1] - DROP - Math.min(1, Math.abs(L) / HW) * 600; }

  /* uniform grid over ALL course points: clear(x, z, need) is true when no track point is closer than need (xz) */
  function makeClear(AR) {
    var map = new Map(), i;
    function key(ix, iz) { return ix * 100003 + iz; }
    for (i = 0; i < AR.length; i++) {
      var p = AR[i].p, k = key(Math.floor(p[0] / CELL), Math.floor(p[2] / CELL)), a = map.get(k);
      if (!a) map.set(k, a = []);
      a.push(p[0], p[2]);
    }
    return function (x, z, need) {
      var r = Math.max(1, Math.ceil(need / CELL)), ix = Math.floor(x / CELL), iz = Math.floor(z / CELL), n2 = need * need, a, b, j, arr, dx, dz;
      for (a = -r; a <= r; a++) for (b = -r; b <= r; b++) {
        arr = map.get(key(ix + a, iz + b)); if (!arr) continue;
        for (j = 0; j < arr.length; j += 2) { dx = arr[j] - x; dz = arr[j + 1] - z; if (dx * dx + dz * dz < n2) return false; }
      }
      return true;
    };
  }

  /* procedural canvases -------------------------------------------------------------------- */
  /* polished warm flagstones in brick rows, grout as a groove, teal crystal seams in some joints */
  function rampCanvases(rnd) {
    var S = 512, A = cv(S, S), H = cv(S, S), R = cv(S, S), E = cv(S, S), N = cv(S, S);
    if (!A || !H || !R || !E || !N) return null;
    A.g.fillStyle = '#4a423b'; A.g.fillRect(0, 0, S, S);
    H.g.fillStyle = grey(40); H.g.fillRect(0, 0, S, S);
    R.g.fillStyle = grey(225); R.g.fillRect(0, 0, S, S);
    E.g.fillStyle = '#000'; E.g.fillRect(0, 0, S, S);
    var g = 3, row, x, w, fx, fy, fw, fh, t, teal, n, k, c;
    for (row = 0; row < 4; row++) {
      var y0 = row * 128; x = -rnd() * 120;
      while (x < S) {
        w = 96 + rnd() * 96;
        fx = Math.max(0, x) + g; fy = y0 + g; fw = Math.min(S, x + w) - g - fx; fh = 128 - 2 * g;
        if (fw > 8) {
          t = 0.9 + rnd() * 0.16; teal = rnd() < 0.12;
          c = teal ? [120 * t, 168 * t, 158 * t] : [206 * t, 192 * t, 170 * t];
          A.g.fillStyle = rgbStr(c[0], c[1], c[2]); A.g.fillRect(fx, fy, fw, fh);
          for (k = 0; k < 40; k++) {
            A.g.fillStyle = rnd() < 0.5 ? 'rgba(255,250,240,0.12)' : 'rgba(40,30,25,0.12)';
            A.g.fillRect(fx + rnd() * fw, fy + rnd() * fh, 1 + rnd() * 2, 1 + rnd() * 2);
          }
          H.g.fillStyle = grey(150 + rnd() * 40); H.g.fillRect(fx, fy, fw, fh);
          H.g.fillStyle = grey(196); H.g.fillRect(fx, fy, fw, 2); H.g.fillRect(fx, fy, 2, fh);
          H.g.fillStyle = grey(108); H.g.fillRect(fx, fy + fh - 2, fw, 2); H.g.fillRect(fx + fw - 2, fy, 2, fh);
          R.g.fillStyle = grey(70 + rnd() * 60); R.g.fillRect(fx, fy, fw, fh);
          if (teal || rnd() < 0.22) {
            E.g.fillStyle = 'rgba(80,255,230,0.9)'; E.g.fillRect(fx + 5, fy + fh - 3, fw - 10, 2);
            E.g.fillStyle = 'rgba(140,255,240,0.7)';
            for (k = 0; k < 2; k++) E.g.fillRect(fx + 8 + rnd() * (fw - 16), fy + 6 + rnd() * (fh - 12), 3, 3);
          }
        }
        x += w;
      }
    }
    /* normal from the height canvas (central differences, wrapping) */
    var hd = H.g.getImageData(0, 0, S, S).data, nd = N.g.createImageData(S, S), o = nd.data, px, py, hl, hr, hu, hdn, nx, ny, nz, len, st = 2.4;
    for (py = 0; py < S; py++) for (px = 0; px < S; px++) {
      hl = hd[(py * S + ((px + S - 1) % S)) * 4] / 255; hr = hd[(py * S + ((px + 1) % S)) * 4] / 255;
      hu = hd[(((py + S - 1) % S) * S + px) * 4] / 255; hdn = hd[(((py + 1) % S) * S + px) * 4] / 255;
      nx = (hl - hr) * st; ny = (hu - hdn) * st; nz = 1; len = Math.sqrt(nx * nx + ny * ny + nz * nz);
      o[(py * S + px) * 4] = ((nx / len) * 0.5 + 0.5) * 255; o[(py * S + px) * 4 + 1] = ((ny / len) * 0.5 + 0.5) * 255;
      o[(py * S + px) * 4 + 2] = ((nz / len) * 0.5 + 0.5) * 255; o[(py * S + px) * 4 + 3] = 255;
    }
    N.g.putImageData(nd, 0, 0);
    return { A: A.c, N: N.c, R: R.c, E: E.c };
  }
  /* radial glow (white centre, soft falloff) used for motes and light pools */
  function radialCanvas(s, stops) {
    var o = cv(s, s); if (!o) return null;
    var rg = o.g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
    for (var i = 0; i < stops.length; i++) rg.addColorStop(stops[i][0], stops[i][1]);
    o.g.fillStyle = rg; o.g.fillRect(0, 0, s, s);
    return o.c;
  }

  function build(ctx) {
    var T = ctx.THREE || window.THREE, AR = ctx.path || [], NK = window.NatureKit;
    if (!T || AR.length < 8) return null;
    var rnd = prng(5151), disposables = [], mats = [], root = new T.Group(), i, j, k, s;
    function keep(o) { disposables.push(o); return o; }
    var clear = makeClear(AR), cc = new T.Color();

    /* ---------- look: brighter, readable cavern. Teal-to-cream sky, stronger light, lifted exposure */
    call(ctx, 'setSky', [0.26, 0.48, 0.50], [0.55, 0.76, 0.72], [0.46, 0.60, 0.52], 1.35);
    call(ctx, 'setEnv', 1.4);
    call(ctx, 'setLights', { hemi: 1.45, sun: 1.6, sunColor: 0xfff0d2, hemiSky: 0xd6fff2, hemiGround: 0x4f7f70 });
    call(ctx, 'setTone', 1.16, 'aces');
    call(ctx, 'setPost', { bloom: 0.5, bloomThreshold: 0.8, saturation: 1.18, contrast: 1.06, vignette: 0.08 });
    setProp(ctx.fog, 'near', 3400);

    /* ---------- ramp: procedural PBR flagstones with teal crystal seams */
    var rm = ctx.rampMat, prevEm = rm ? rm.emissiveMap : null, prevEI = rm ? rm.emissiveIntensity : 0;
    var rc = rampCanvases(rnd);
    if (rc) {
      call(ctx, 'setRampMaps', { map: rc.A, normalMap: rc.N, roughnessMap: rc.R, normalScale: [0.85, 0.85] });
      if (rm) {
        var eT = keep(new T.CanvasTexture(rc.E)); eT.colorSpace = T.SRGBColorSpace;
        eT.wrapS = eT.wrapT = T.RepeatWrapping; eT.anisotropy = 4;
        try { rm.emissiveMap = eT; if (rm.emissive) rm.emissive.setHex(0xffffff); rm.emissiveIntensity = 1.1; rm.needsUpdate = true; } catch (e) {}
      }
    }
    call(ctx, 'setRampFx', { macro: 0.35, wear: 0.25, detail: 0.55, scale: 1.0, wet: 0, dust: 0.04, clearcoat: 0.5, clearcoatRoughness: 0.25, sheen: 0 });

    /* ---------- shared materials and geometry (procedural) */
    var shardG = keep(new T.CylinderGeometry(0.05, 0.42, 1, 5, 1, false)); shardG.translate(0, 0.5, 0);
    var mossG = keep(new T.SphereGeometry(1, 10, 6, 0, TAU, 0, PI / 2));
    var pebG = keep(new T.IcosahedronGeometry(1, 0));
    var poolG = keep(new T.CircleGeometry(1, 28)); poolG.rotateX(-PI / 2);
    var shardM = keep(new T.MeshPhysicalMaterial({ roughness: 0.16, metalness: 0, clearcoat: 0.9, clearcoatRoughness: 0.08, emissive: 0x2fd8c4, emissiveIntensity: 0.32 }));
    var mossM = keep(new T.MeshStandardMaterial({ roughness: 0.72, metalness: 0, emissive: 0x1a8a6a, emissiveIntensity: 0.25 }));
    var pebM = keep(new T.MeshStandardMaterial({ roughness: 0.9, metalness: 0, envMapIntensity: 1.0 }));
    var poolTex = keep(new T.CanvasTexture(radialCanvas(128, [[0, 'rgba(160,255,240,0.95)'], [0.5, 'rgba(70,230,210,0.45)'], [0.86, 'rgba(150,255,235,0.55)'], [1, 'rgba(0,0,0,0)']])));
    poolTex.colorSpace = T.SRGBColorSpace;
    var poolM = keep(new T.MeshBasicMaterial({ map: poolTex, color: 0xffffff, transparent: true, opacity: 0.5, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }));
    var rockM = keep(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0, envMapIntensity: 1.0 }));
    mats.push(shardM, mossM, pebM, poolM, rockM);

    /* ---------- placement helpers */
    function siteAt(lo, hi, need) {
      for (var t = 0; t < 14; t++) {
        var pt = AR[Math.floor(rnd() * AR.length)], side = rnd() < 0.5 ? -1 : 1, L = side * (lo + rnd() * (hi - lo));
        var x = pt.p[0] + pt.r[0] * L, z = pt.p[2] + pt.r[2] * L;
        if (clear(x, z, need)) return { x: x, z: z, pt: pt, L: L, gy: groundY(pt, L) };
      }
      return null;
    }
    /* instance lists: [x, y, z, rx, ry, rz, sx, sy, sz, r, g, b] */
    var L_shard = [], L_moss = [], L_peb = [], L_pool = [], L_motes = [];
    var rockLists = { rockTallA: [], rockTallB: [], stoneTallG: [], cliffBlockCave: [] };
    var rockH = { rockTallA: [520, 820], rockTallB: [480, 760], stoneTallG: [600, 900], cliffBlockCave: [360, 560] };
    function tryPlace(x, z, need) { return clear(x, z, need); }

    /* ---------- ground-cover clusters: crystal shards, pebbles, moss, light pools and motes */
    var NC = 70;
    for (i = 0; i < NC; i++) {
      var A0 = siteAt(2800, 6400, 2900); if (!A0) continue;
      var cx = A0.x, cz = A0.z, gy = A0.gy;
      var nSh = 5 + Math.floor(rnd() * 6), nSh2;
      for (k = 0; k < nSh; k++) {
        var ra = Math.sqrt(rnd()) * 150, an = rnd() * TAU, x = cx + Math.cos(an) * ra, z = cz + Math.sin(an) * ra;
        if (!tryPlace(x, z, CLR + 40)) continue;
        var h = 60 + rnd() * 170, w = h * (0.2 + rnd() * 0.12), tint = SHARD_TINTS[Math.floor(rnd() * SHARD_TINTS.length)];
        L_shard.push([x, gy - 4, z, (rnd() - 0.5) * 0.35, rnd() * TAU, (rnd() - 0.5) * 0.35, w, h, w, tint[0], tint[1], tint[2]]);
      }
      nSh2 = 4 + Math.floor(rnd() * 5);
      for (k = 0; k < nSh2; k++) {
        ra = Math.sqrt(rnd()) * 180; an = rnd() * TAU; x = cx + Math.cos(an) * ra; z = cz + Math.sin(an) * ra;
        if (!tryPlace(x, z, CLR + 40)) continue;
        var pw = 14 + rnd() * 36, sh = pw * (0.5 + rnd() * 0.2);
        L_peb.push([x, gy + sh * 0.3, z, rnd() * 0.5, rnd() * TAU, rnd() * 0.5, pw, sh, pw * (0.8 + rnd() * 0.4), 0.86, 0.84, 0.8]);
      }
      var nMoss = 2 + Math.floor(rnd() * 3);
      for (k = 0; k < nMoss; k++) {
        ra = Math.sqrt(rnd()) * 120; an = rnd() * TAU; x = cx + Math.cos(an) * ra; z = cz + Math.sin(an) * ra;
        if (!tryPlace(x, z, CLR + 60)) continue;
        var mw = 40 + rnd() * 60, mt = rnd() < 0.5 ? MOSS : MOSS2;
        L_moss.push([x, gy - 2, z, 0, rnd() * TAU, 0, mw, mw * 0.42, mw, mt[0], mt[1], mt[2]]);
      }
      if (i % 3 === 0) {
        var pr = 180 + rnd() * 140, pa = rnd() * TAU, px = cx + Math.cos(pa) * 60, pz = cz + Math.sin(pa) * 60;
        if (tryPlace(px, pz, CLR + pr)) L_pool.push([px, gy + 12, pz, 0, rnd() * TAU, 0, pr, 1, pr, TEAL[0], TEAL[1], TEAL[2]]);
      }
      for (k = 0; k < 4; k++) {
        ra = Math.sqrt(rnd()) * 200; an = rnd() * TAU; x = cx + Math.cos(an) * ra; z = cz + Math.sin(an) * ra;
        if (!tryPlace(x, z, CLR + 20)) continue;
        var mc = rnd() < 0.5 ? TEAL : AMBER;
        L_motes.push(x, gy + 60 + rnd() * 200, z, mc[0], mc[1], mc[2]);
      }
    }

    /* ---------- boulder fields: pack rocks with a pebble ring, set well out from the track */
    var NF = 12, rockIds = ['rockTallA', 'rockTallB', 'stoneTallG', 'cliffBlockCave'];
    for (i = 0; i < NF; i++) {
      var F = siteAt(3000, 6800, 3200); if (!F) continue;
      var nRock = 3 + Math.floor(rnd() * 3);
      for (k = 0; k < nRock; k++) {
        var id = rockIds[Math.floor(rnd() * rockIds.length)], hr = rockH[id], H = hr[0] + rnd() * (hr[1] - hr[0]);
        var rr = 40 + rnd() * 260, ra2 = rnd() * TAU, rx2 = F.x + Math.cos(ra2) * rr, rz2 = F.z + Math.sin(ra2) * rr;
        /* footprint: pack rock radius is ~0.52H (tall rocks) and ~0.71H (cliff block), so reserve 0.75H */
        if (!tryPlace(rx2, rz2, CLR + H * 0.75)) continue;
        var rt = rnd() < 0.5 ? STONE : STONE2;
        rockLists[id].push([rx2, F.gy - H * 0.1, rz2, 0, rnd() * TAU, 0, H, H, H, rt[0], rt[1], rt[2]]);
      }
      for (k = 0; k < 6; k++) {
        var pa2 = rnd() * TAU, pr2 = 320 + rnd() * 120, qx = F.x + Math.cos(pa2) * pr2, qz = F.z + Math.sin(pa2) * pr2, pw2 = 20 + rnd() * 30;
        if (tryPlace(qx, qz, CLR + 40)) L_peb.push([qx, F.gy + pw2 * 0.15, qz, rnd() * 0.4, rnd() * TAU, rnd() * 0.4, pw2, pw2 * 0.6, pw2 * 0.9, 0.84, 0.86, 0.84]);
      }
    }

    /* ---------- build instanced meshes (one draw call each) */
    var m4 = new T.Matrix4(), pos = new T.Vector3(), quat = new T.Quaternion(), eul = new T.Euler(), scl = new T.Vector3();
    function inst(geo, mat, lst, disp) {
      if (!lst.length) return null;
      var im = new T.InstancedMesh(geo, mat, lst.length), n;
      for (n = 0; n < lst.length; n++) {
        var a = lst[n];
        pos.set(a[0], a[1], a[2]); eul.set(a[3], a[4], a[5], 'YXZ'); quat.setFromEuler(eul); scl.set(a[6], a[7], a[8]);
        m4.compose(pos, quat, scl); im.setMatrixAt(n, m4); im.setColorAt(n, cc.setRGB(a[9], a[10], a[11]));
      }
      im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.computeBoundingSphere(); im.castShadow = false; im.receiveShadow = false;
      root.add(im); disposables.push(im);
      return im;
    }
    /* pack rocks: uniform scale so the model stands at its listed height; geometry is NatureKit-cached (not owned) */
    var rockMeshes = [];
    if (NK && NK.geometry && window.NaturePacks && window.NaturePacks[PACK]) {
      Object.keys(rockLists).forEach(function (id) {
        var lst = rockLists[id]; if (!lst.length) return;
        var g = NK.geometry(PACK, id); if (!g || !g.attributes || !g.attributes.color || !g.userData || !g.userData.h) return;
        var scaled = lst.map(function (a) { var sc = a[6] / g.userData.h; return [a[0], a[1], a[2], a[3], a[4], a[5], sc, sc, sc, a[9], a[10], a[11]]; });
        var im = inst(g, rockM, scaled); if (im) rockMeshes.push(im);
      });
    }
    inst(shardG, shardM, L_shard);
    inst(mossG, mossM, L_moss);
    inst(pebG, pebM, L_peb);
    var poolIM = inst(poolG, poolM, L_pool);

    /* motes: one Points system, warm and teal, breathing opacity (no per-frame allocation) */
    var nM = L_motes.length / 6, motesM = null, motesG = null, motesPts = null;
    if (nM > 0) {
      var mp = new Float32Array(nM * 3), mcol = new Float32Array(nM * 3);
      for (k = 0; k < nM; k++) {
        mp[k * 3] = L_motes[k * 6]; mp[k * 3 + 1] = L_motes[k * 6 + 1]; mp[k * 3 + 2] = L_motes[k * 6 + 2];
        mcol[k * 3] = L_motes[k * 6 + 3]; mcol[k * 3 + 1] = L_motes[k * 6 + 4]; mcol[k * 3 + 2] = L_motes[k * 6 + 5];
      }
      motesG = keep(new T.BufferGeometry());
      motesG.setAttribute('position', new T.BufferAttribute(mp, 3));
      motesG.setAttribute('color', new T.BufferAttribute(mcol, 3));
      var motesTex = keep(new T.CanvasTexture(radialCanvas(64, [[0, 'rgba(255,255,255,1)'], [0.35, 'rgba(255,255,255,0.45)'], [1, 'rgba(255,255,255,0)']])));
      motesM = keep(new T.PointsMaterial({ map: motesTex, vertexColors: true, size: 56, transparent: true, opacity: 0.6, depthWrite: false, blending: T.AdditiveBlending, sizeAttenuation: true, fog: false }));
      mats.push(motesM);
      motesPts = new T.Points(motesG, motesM); motesPts.frustumCulled = false;
      root.add(motesPts);
    }

    ctx.add(root);

    /* ---------- motion: slow pool and crystal breathing */
    if (typeof ctx.addAnimated === 'function') ctx.addAnimated(function (t) {
      if (poolIM) poolM.opacity = 0.46 + 0.08 * Math.sin(t * 0.8);
      shardM.emissiveIntensity = 0.3 + 0.06 * Math.sin(t * 1.3);
      if (motesM) motesM.opacity = 0.5 + 0.18 * Math.sin(t * 1.7);
    });

    return function () {
      try { if (root.parent) root.parent.remove(root); } catch (e) {}
      if (rm) { try { rm.emissiveMap = prevEm; rm.emissiveIntensity = prevEI; rm.needsUpdate = true; } catch (e) {} }
      disposables.forEach(function (o) { try { o.dispose(); } catch (e) {} });
      disposables.length = 0; mats.length = 0;
    };
  }
})();
