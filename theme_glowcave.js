/* GLOWING CAVERN - a huge, brightly lit underground cavern. Warm emissive plank ramps, teal and amber bioluminescent
   crystals, stalagmites and stalactites, an underground lake, mine carts, lanterns on posts, mushrooms and two skylight
   shafts with god rays. Built only from CC0 assets: Kenney Nature Kit (rocks, cliffs, mushrooms, bushes), Quaternius Ultimate
   Nature Pack (rocks), Asset Quest Mushroom Pack (glowing mushrooms), Kenney Survival Kit (barrels, planks, signposts).
   Models live in nature/pack_glowcave.js and are drawn through NatureKit.geometry; crystals, stalactites, lanterns, carts,
   lake and skylights are procedural. Layout rule: nothing within ~2600 units (xz) of ANY track point; scenery stands on a
   floor ribbon that runs 1600 below the course. No shadows; instancing everywhere; everything disposed on theme change. */
(function () {
  'use strict';
  var PACK = 'glowcave', PI = Math.PI, HW = 16000, DROP = 1600, CLR = 2600, CRYSTAL_H = 1.6;

  function call(ctx, name) {
    var a = Array.prototype.slice.call(arguments, 2);
    try { if (ctx && typeof ctx[name] === 'function') return ctx[name].apply(ctx, a); } catch (e) {}
  }
  function setProp(o, k, v) { try { if (o) o[k] = v; } catch (e) {} }
  function setHex(o, h) { try { if (o && o.color) o.color.setHex(h); } catch (e) {} }
  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function cv(w, h) {
    try { var c = document.createElement('canvas'); c.width = w; c.height = h; var g = c.getContext('2d'); return g ? { c: c, g: g, w: w, h: h } : null; } catch (e) { return null; }
  }
  function grey(v) { v = Math.max(0, Math.min(255, v | 0)); return 'rgb(' + v + ',' + v + ',' + v + ')'; }

  /* floor below the course: the ground sits DROP under the run and sinks a little toward the far edges */
  function groundY(pt, L) { return pt.p[1] - DROP - Math.min(1, Math.abs(L) / HW) * 600; }
  function latOf(pt, x, z) { return (x - pt.p[0]) * pt.r[0] + (z - pt.p[2]) * pt.r[2]; }

  /* spatial check: is (x,z) at least `need` units (xz) from every track point? uniform grid, 2700 cells */
  function makeClear(AR) {
    var C = 2700, map = new Map(), i;
    function key(ix, iz) { return ix * 100003 + iz; }
    for (i = 0; i < AR.length; i++) {
      var p = AR[i].p, k = key(Math.floor(p[0] / C), Math.floor(p[2] / C)), a = map.get(k);
      if (!a) map.set(k, a = []);
      a.push(p[0], p[2]);
    }
    return function (x, z, need) {
      var r = Math.ceil(need / C), ix = Math.floor(x / C), iz = Math.floor(z / C), n2 = need * need, a, b, j, arr, dx, dz;
      for (a = -r; a <= r; a++) for (b = -r; b <= r; b++) {
        arr = map.get(key(ix + a, iz + b)); if (!arr) continue;
        for (j = 0; j < arr.length; j += 2) { dx = arr[j] - x; dz = arr[j + 1] - z; if (dx * dx + dz * dz < n2) return false; }
      }
      return true;
    };
  }
  /* random site on one side of the course; lateral distance drawn from [lo,hi] but never below `need` */
  function site(AR, rnd, clear, lo, hi, need, bias) {
    lo = Math.max(lo, need); if (hi <= lo) hi = lo + 1;
    for (var t = 0; t < 10; t++) {
      var pt = AR[Math.floor(rnd() * AR.length)], side = rnd() < 0.5 ? -1 : 1, L = side * (lo + Math.pow(rnd(), bias || 1) * (hi - lo));
      var x = pt.p[0] + pt.r[0] * L, z = pt.p[2] + pt.r[2] * L;
      if (clear(x, z, need)) return { x: x, z: z, pt: pt, L: L };
    }
    return null;
  }

  /* ---- ramp textures: four glued wooden boards with dark joints; warm glowing seams go in the emissive map */
  function normalFrom(src, k) {
    var w = src.w, h = src.h, o = cv(w, h);
    if (!o) return src;
    try {
      var d = src.g.getImageData(0, 0, w, h).data, out = o.g.createImageData(w, h), od = out.data;
      for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
        var l = d[(y * w + (x + w - 1) % w) * 4], r = d[(y * w + (x + 1) % w) * 4];
        var u = d[(((y + h - 1) % h) * w + x) * 4], dn = d[(((y + 1) % h) * w + x) * 4];
        var nx = (l - r) / 255 * k, ny = (u - dn) / 255 * k, il = 1 / Math.sqrt(nx * nx + ny * ny + 1), i = (y * w + x) * 4;
        od[i] = (nx * il * 0.5 + 0.5) * 255; od[i + 1] = (ny * il * 0.5 + 0.5) * 255; od[i + 2] = (il * 0.5 + 0.5) * 255; od[i + 3] = 255;
      }
      o.g.putImageData(out, 0, 0);
    } catch (e) {}
    return o;
  }
  function plankSet() {
    var W = 256, H = 512, A = cv(W, H), Hh = cv(W, H), R = cv(W, H), E = cv(W, H);
    if (!A || !Hh || !R || !E) return null;
    var rnd = prng(777), i, k, v, x0, bw = 64, jy, s;
    A.g.fillStyle = '#c4c0b8'; A.g.fillRect(0, 0, W, H);
    Hh.g.fillStyle = grey(128); Hh.g.fillRect(0, 0, W, H);
    R.g.fillStyle = grey(150); R.g.fillRect(0, 0, W, H);
    E.g.fillStyle = '#000'; E.g.fillRect(0, 0, W, H);
    for (i = 0; i < 4; i++) {
      x0 = i * bw; v = 178 + (rnd() * 56 | 0);
      A.g.fillStyle = 'rgb(' + v + ',' + (v - 6) + ',' + (v - 16) + ')'; A.g.fillRect(x0 + 1, 0, bw - 2, H);
      Hh.g.fillStyle = grey(150 + (rnd() * 20 | 0)); Hh.g.fillRect(x0 + 4, 0, bw - 8, H);
      for (k = 0; k < 9; k++) {   /* grain */
        s = x0 + 4 + rnd() * (bw - 8);
        A.g.strokeStyle = 'rgba(90,60,30,' + (0.05 + rnd() * 0.08).toFixed(3) + ')'; A.g.lineWidth = 1 + rnd() * 2;
        A.g.beginPath(); A.g.moveTo(s, 0); A.g.lineTo(s + (rnd() - 0.5) * 6, H); A.g.stroke();
      }
      for (jy = rnd() * 96; jy < H; jy += 128 + rnd() * 48) {   /* staggered board joints */
        A.g.fillStyle = '#4a3a2c'; A.g.fillRect(x0, jy, bw, 3);
        Hh.g.fillStyle = grey(60); Hh.g.fillRect(x0, jy - 1, bw, 4);
        R.g.fillStyle = grey(205); R.g.fillRect(x0, jy, bw, 3);
        E.g.fillStyle = 'rgba(255,140,40,0.55)'; E.g.fillRect(x0, jy - 1, bw, 5);
      }
    }
    /* the seams between boards: dark joint, dim glow halo, hot bright core in the emissive map */
    for (i = 0; i <= 4; i++) {
      x0 = i * bw - 1;
      A.g.fillStyle = '#342820'; A.g.fillRect(x0, 0, 3, H);
      Hh.g.fillStyle = grey(40); Hh.g.fillRect(x0 - 1, 0, 5, H);
      R.g.fillStyle = grey(215); R.g.fillRect(x0, 0, 3, H);
      E.g.fillStyle = 'rgba(255,120,30,0.38)'; E.g.fillRect(x0 - 4, 0, 11, H);
      E.g.fillStyle = 'rgba(255,214,130,1)'; E.g.fillRect(x0 + 1, 0, 2, H);
    }
    return { A: A.c, N: normalFrom(Hh, 3.0).c, R: R.c, E: E.c };
  }
  function glowCanvas() {
    var o = cv(64, 64); if (!o) return null;
    var rg = o.g.createRadialGradient(32, 32, 0, 32, 32, 32);
    rg.addColorStop(0, 'rgba(255,255,255,1)'); rg.addColorStop(0.35, 'rgba(255,255,255,0.45)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
    o.g.fillStyle = rg; o.g.fillRect(0, 0, 64, 64);
    return o.c;
  }

  /* merges non-indexed copies of several geometries, each placed with its own matrix (setup-time only) */
  function mergeGeo(T, parts) {
    var list = [], nv = 0, i, k;
    for (i = 0; i < parts.length; i++) {
      var gg = parts[i].g.clone(); gg.applyMatrix4(parts[i].m);
      if (gg.index) gg = gg.toNonIndexed();
      list.push(gg); nv += gg.attributes.position.count;
    }
    var pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), off = 0;
    for (i = 0; i < list.length; i++) {
      var pa = list[i].attributes.position.array, na = list[i].attributes.normal.array;
      for (k = 0; k < pa.length; k++) { pos[off * 3 + k] = pa[k]; nor[off * 3 + k] = na[k]; }
      off += list[i].attributes.position.count;
      list[i].dispose();
    }
    var out = new T.BufferGeometry();
    out.setAttribute('position', new T.BufferAttribute(pos, 3));
    out.setAttribute('normal', new T.BufferAttribute(nor, 3));
    return out;
  }
  function matrix(T, x, y, z, rx, ry, rz, sx, sy, sz) {
    return new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx || 0, ry || 0, rz || 0)), new T.Vector3(sx, sy, sz));
  }
  /* unit stalagmite: base radius 1 at y=0, tip 0.12 at y=1, lumpy outline so repeats do not look stamped */
  function stalGeo(T, seed) {
    var g = new T.CylinderGeometry(0.12, 1, 1, 8, 6, false), p = g.attributes.position, r = prng(seed), i, x, y, z, f, key, v, keys = [], memo = {};
    g.translate(0, 0.5, 0);
    for (i = 0; i < p.count; i++) {
      x = p.getX(i); y = p.getY(i); z = p.getZ(i);
      /* duplicated seam vertices (same position) share one random draw, so the lumps stay welded */
      key = Math.round(x * 1e4) + ',' + Math.round(y * 1e4) + ',' + Math.round(z * 1e4);
      if (!memo[key]) memo[key] = [r(), r(), r()];
      v = memo[key]; keys.push(key);
      f = 1 + (v[0] - 0.5) * 0.35 * (1 - y * 0.5);
      p.setXYZ(i, x * f + (v[1] - 0.5) * 0.08 * (1 - y), y, z * f + (v[2] - 0.5) * 0.08 * (1 - y));
    }
    g.computeVertexNormals();
    /* average normals across coincident seam vertices so the shading does not split along the seam */
    var nrm = g.attributes.normal, acc = {}, a, len;
    for (i = 0; i < nrm.count; i++) {
      a = acc[keys[i]] || (acc[keys[i]] = [0, 0, 0]);
      a[0] += nrm.getX(i); a[1] += nrm.getY(i); a[2] += nrm.getZ(i);
    }
    for (i = 0; i < nrm.count; i++) {
      a = acc[keys[i]]; len = Math.sqrt(a[0] * a[0] + a[1] * a[1] + a[2] * a[2]) || 1;
      nrm.setXYZ(i, a[0] / len, a[1] / len, a[2] / len);
    }
    return g;
  }
  /* mine cart, built directly in world units (about 250 x 380 units), wheels on the sides */
  function cartGeo(T) {
    return mergeGeo(T, [
      { g: new T.BoxGeometry(1, 1, 1), m: matrix(T, 0, 120, 0, 0, 0, 0, 250, 120, 360) },
      { g: new T.BoxGeometry(1, 1, 1), m: matrix(T, 0, 190, 0, 0, 0, 0, 272, 22, 384) },
      { g: new T.CylinderGeometry(1, 1, 1, 12), m: matrix(T, 125, 55, 130, 0, 0, PI / 2, 55, 14, 55) },
      { g: new T.CylinderGeometry(1, 1, 1, 12), m: matrix(T, -125, 55, 130, 0, 0, PI / 2, 55, 14, 55) },
      { g: new T.CylinderGeometry(1, 1, 1, 12), m: matrix(T, 125, 55, -130, 0, 0, PI / 2, 55, 14, 55) },
      { g: new T.CylinderGeometry(1, 1, 1, 12), m: matrix(T, -125, 55, -130, 0, 0, PI / 2, 55, 14, 55) }
    ]);
  }
  /* unit crystal: hex prism 0..1 plus pointed cap to 1.6 (radius 1); instances set width and height */
  function crystalGeo(T) {
    return mergeGeo(T, [
      { g: new T.CylinderGeometry(1, 1, 1, 6, 1), m: matrix(T, 0, 0.5, 0) },
      { g: new T.ConeGeometry(1, 0.6, 6, 1), m: matrix(T, 0, 1.3, 0) }
    ]);
  }

  function themeGlowcave(ctx) {
    var T = ctx.THREE || window.THREE, rnd = ctx.rnd || Math.random, AR = ctx.path || [], disposables = [], k, i;
    function keep(o) { disposables.push(o); return o; }
    var NK = window.NatureKit, packOK = !!(NK && window.NaturePacks && window.NaturePacks[PACK]);
    var rm = ctx.rampMat, root = new T.Group(), clear = null, lanternPos = [], cgPos = [], cgCol = [];

    /* ---------- look: bright cavern, lit by skylight shafts; cool teal air, warm stone */
    call(ctx, 'setSky', [0.20, 0.36, 0.42], [0.42, 0.60, 0.60], [0.36, 0.48, 0.44], 1.2);
    call(ctx, 'setEnv', 1.3);
    call(ctx, 'setLights', { hemi: 1.25, sun: 1.45, sunColor: 0xffe6bf, hemiSky: 0xbfeee4, hemiGround: 0x3e6c62 });
    call(ctx, 'setTone', 1.1, 'aces');
    call(ctx, 'setPost', { bloom: 0.55, bloomThreshold: 0.82, saturation: 1.12, contrast: 1.05, exposure: 1.1, tint: [1.0, 1.0, 0.98], lift: [0.01, 0.012, 0.012], vignette: 0.12, grain: 0, aberration: 0, scanlines: 0, speedBlur: 0.25, rays: 0.45 });
    call(ctx, 'setGodRays', 0.45, [1.0, 0.9, 0.7]);
    call(ctx, 'setPixelation', 1);
    call(ctx, 'setHud', { font: '"Trebuchet MS","Segoe UI","Helvetica Neue",sans-serif', accent: '#ffb347', accent2: '#5ff3e0', text: '#fff6e8' });
    call(ctx, 'streakColor', 0xffe6b0);
    call(ctx, 'rimColor', 0xffb347);
    call(ctx, 'recolorRamps', [0xd9a46c, 0xc08a58, 0xe8b985], 0.95, 1.2);
    setProp(ctx.fog, 'near', 3000); setProp(ctx.fog, 'far', 36000);
    if (ctx.islands) ctx.islands.visible = false;     /* stock islands do not fit the cavern */
    if (ctx.clouds) ctx.clouds.visible = false;       /* no clouds underground */

    /* ramp: glowing plank boards (PBR: albedo, normal from height, roughness, warm emissive seams) */
    var planks = rm ? plankSet() : null, eT = null;
    if (planks && rm) {
      var mapT = keep(new T.CanvasTexture(planks.A)); mapT.colorSpace = T.SRGBColorSpace;
      var nT = keep(new T.CanvasTexture(planks.N)), rT = keep(new T.CanvasTexture(planks.R));
      eT = keep(new T.CanvasTexture(planks.E)); eT.colorSpace = T.SRGBColorSpace;
      call(ctx, 'setRampMaps', { map: mapT, normalMap: nT, roughnessMap: rT, normalScale: [0.9, 0.9] });
      eT.wrapS = eT.wrapT = T.RepeatWrapping; eT.anisotropy = 4;
      eT.repeat.copy(mapT.repeat); eT.offset.copy(mapT.offset);
      try { rm.emissiveMap = eT; if (rm.emissive) rm.emissive.setHex(0xffffff); rm.emissiveIntensity = 1.5; rm.needsUpdate = true; } catch (e) {}
    }
    setProp(rm, 'roughness', 0.5); setProp(rm, 'metalness', 0.05); setProp(rm, 'envMapIntensity', 1.3);
    call(ctx, 'setRampFx', { macro: 0.3, wear: 0.2, detail: 0.5, scale: 1.0, wet: 0, dust: 0.05, clearcoat: 0.6, clearcoatRoughness: 0.2, sheen: 0 });
    var sl = ctx.slabMat; if (sl) { setHex(sl, 0x3d4a48); setProp(sl, 'roughness', 0.7); setProp(sl, 'metalness', 0.1); }

    /* ---------- materials (PBR, shared by every instance of a kind) */
    var matRock = keep(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0.0, envMapIntensity: 1.0 }));
    var matMush = keep(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, emissive: 0x1ad8c4, emissiveIntensity: 0.28 }));
    var matProp = keep(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.0 }));
    var matStone = keep(new T.MeshStandardMaterial({ color: 0xbcc9c2, roughness: 0.9, metalness: 0.0 }));
    var matCT = keep(new T.MeshPhysicalMaterial({ color: 0x6ff5e6, roughness: 0.12, metalness: 0.0, clearcoat: 1, clearcoatRoughness: 0.05, emissive: 0x14c8b6, emissiveIntensity: 0.9 }));
    var matCA = keep(new T.MeshPhysicalMaterial({ color: 0xffc773, roughness: 0.12, metalness: 0.0, clearcoat: 1, clearcoatRoughness: 0.05, emissive: 0xff8c1a, emissiveIntensity: 0.8 }));
    var matLamp = keep(new T.MeshStandardMaterial({ color: 0xffe2a8, emissive: 0xffa844, emissiveIntensity: 2.8, roughness: 0.4 }));
    var matPost = keep(new T.MeshStandardMaterial({ color: 0x3a3f44, roughness: 0.6, metalness: 0.7 }));
    var matCart = keep(new T.MeshStandardMaterial({ color: 0x9b6b3f, roughness: 0.75, metalness: 0.1 }));
    var matWater = keep(new T.MeshStandardMaterial({ color: 0x1d7d8a, roughness: 0.04, metalness: 0.2, transparent: true, opacity: 0.9, envMapIntensity: 2.2 }));
    var matFloor = keep(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0.0 }));
    var matBeam = keep(new T.MeshBasicMaterial({ color: 0xfff0c8, transparent: true, opacity: 0.07, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }));
    var matSky = keep(new T.MeshBasicMaterial({ color: 0xfff6dc, side: T.DoubleSide }));
    var matTorus = keep(new T.MeshStandardMaterial({ color: 0x5b6c66, roughness: 0.9, metalness: 0.0 }));

    /* unit geometries for procedural kinds */
    var gStalA = keep(stalGeo(T, 11)), gStalB = keep(stalGeo(T, 29)), gCrystal = keep(crystalGeo(T)), gPost = keep(new T.CylinderGeometry(1, 1.25, 1, 8, 1)), gBox = keep(new T.BoxGeometry(1, 1, 1));
    var gCart = keep(cartGeo(T));
    gPost.translate(0, 0.5, 0);

    /* ---------- instance bins: one InstancedMesh per geometry kind, flushed once at the end */
    var bins = {}, binList = [];
    function bin(key, g, m) { var b = bins[key]; if (!b) { b = bins[key] = { g: g, m: m, a: [] }; binList.push(b); } return b; }
    function put(b, x, y, z, rx, ry, rz, sx, sy, sz, jit) { b.a.push(x, y, z, rx || 0, ry || 0, rz || 0, sx, sy, sz, jit == null ? 1 : jit); }

    /* merged foliage/rock/prop models from the glowcave pack, scattered on the course sides */
    function scatterModel(key, ids, n, o) {
      for (var j = 0; j < n; j++) {
        var id = ids[Math.floor(rnd() * ids.length)], g = NK.geometry(PACK, id);
        if (!g) continue;
        var hgt = o.h[0] + rnd() * (o.h[1] - o.h[0]), need = o.base + o.k * hgt;
        var s = site(AR, rnd, clear, o.lat[0], o.lat[1], need, o.bias || 1);
        if (!s) continue;
        var sc = hgt / Math.max(0.0001, g.userData.h), y = groundY(s.pt, s.L) - (o.sink || 0) * hgt, tl = o.tilt || 0;
        put(bin(key + id, g, o.mat), s.x, y, s.z, (rnd() - 0.5) * tl, rnd() * PI * 2, (rnd() - 0.5) * tl, sc, sc, sc, 1 - rnd() * (o.jit || 0));
      }
    }
    /* one pack model at a given spot (points of interest); `hgt` is its world height */
    function scatterSpot(id, p, hgt, mat) {
      var g = packOK ? NK.geometry(PACK, id) : null;
      if (!g) return;
      var sc = hgt / Math.max(0.0001, g.userData.h);
      put(bin(id + ':', g, mat), p.x, p.y, p.z, 0, rnd() * PI * 2, 0, sc, sc, sc, 0.9 + rnd() * 0.1);
    }
    /* point at angle `ang` and distance `rad` from a site, with its ground height */
  function atPoint(s, ang, rad) {
    var x = s.x + Math.cos(ang) * rad, z = s.z + Math.sin(ang) * rad;
    return { x: x, z: z, y: groundY(s.pt, latOf(s.pt, x, z)) };
  }
  /* crystal clusters: a handful of hex crystals around a site, tinted teal or amber; returns positions for glow */
    function crystalCluster(cx, cz, pt, L0, count, rad) {
      var c = count, j, a, r, x, z, Lx, h, w, y, rx, rz, ry, teal, ccol;
      for (j = 0; j < c; j++) {
        a = rnd() * PI * 2; r = 20 + rnd() * rad;
        x = cx + Math.cos(a) * r; z = cz + Math.sin(a) * r;
        Lx = latOf(pt, x, z); y = groundY(pt, Lx);
        h = 140 + rnd() * 260; w = 14 + h * 0.12;
        rx = (rnd() - 0.5) * 0.5; rz = (rnd() - 0.5) * 0.5; ry = rnd() * PI * 2;
        teal = rnd() < 0.55;
        put(bin(teal ? 'crT' : 'crA', gCrystal, teal ? matCT : matCA), x, y - 0.05 * h, z, rx, ry, rz, w, h / CRYSTAL_H, w, 0.85 + rnd() * 0.15);
        cgPos.push(x, y + h * 0.7, z);
        ccol = teal ? 0x5ff0e0 : 0xffb050; var ccC = new T.Color(ccol); cgCol.push(ccC.r, ccC.g, ccC.b);
      }
    }

    if (AR.length > 4) {
      clear = makeClear(AR);

      /* ---------- cave floor: a ribbon 1600 below the course, so the scenery stands on ground */
      var fp = [], fc = [], fi = [], nr = 0, fcol = new T.Color(0x4f6f69), step = 3, q, fs, P, L, sh, a2, b2;
      /* the ribbon runs out past HW to the fog distance, and its outer edge fades into the fog colour (no hard edge) */
      var fsList = [-2.25, -1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1, 2.25], NC = fsList.length, fogC = (ctx.fog && ctx.fog.color) || fcol;
      for (q = 0; q < AR.length; q += step) {
        P = AR[q];
        for (var fk = 0; fk < NC; fk++) {
          fs = fsList[fk]; L = fs * HW;
          fp.push(P.p[0] + P.r[0] * L, groundY(P, L), P.p[2] + P.r[2] * L);
          sh = 0.82 + 0.18 * Math.sin(q * 0.5 + fs * 7);
          if (Math.abs(fs) > 1) fc.push(fogC.r, fogC.g, fogC.b);
          else fc.push(fcol.r * sh, fcol.g * sh, fcol.b * sh);
        }
        nr++;
      }
      for (a2 = 0; a2 < nr - 1; a2++) for (b2 = 0; b2 < NC - 1; b2++) { var i0 = a2 * NC + b2, i1 = i0 + NC; fi.push(i0, i1, i0 + 1, i1, i1 + 1, i0 + 1); }
      var fg = keep(new T.BufferGeometry());
      fg.setAttribute('position', new T.Float32BufferAttribute(fp, 3)); fg.setAttribute('color', new T.Float32BufferAttribute(fc, 3)); fg.setIndex(fi); fg.computeVertexNormals();
      var floorMesh = keep(new T.Mesh(fg, matFloor)); floorMesh.userData.noClear = 1;
      ctx.add(floorMesh);

      if (packOK) {
        /* cavern walls: tall rock massifs far out on both sides */
        scatterModel('wall:', ['rockTallA', 'rockTallB', 'stoneTallG', 'cliffCave', 'cliffLarge', 'cliffBlockCave', 'qRockMoss4', 'qRock4'], 90,
          { mat: matRock, h: [1400, 3400], lat: [6000, 14000], base: CLR, k: 0.5, sink: 0.08, tilt: 0.1, jit: 0.2 });
        /* rocks and boulders along the cave floor */
        scatterModel('rock:', ['rockLargeA', 'rockLargeC', 'qRockMoss1', 'qRock4', 'rockA', 'rockB', 'stoneTallG'], 90,
          { mat: matRock, h: [70, 260], lat: [2700, 5200], base: CLR, k: 0.5, sink: 0.15, tilt: 0.2, jit: 0.2 });
        /* mushroom patches: plain caps and glowing amethyst clusters */
        scatterModel('mush:', ['mushTanGroup', 'mushRedGroup', 'mushTanTall', 'flyAgaric', 'conkGroup', 'bayBig'], 80,
          { mat: matMush, h: [90, 200], lat: [2700, 5000], base: CLR, k: 0.5, sink: 0.05, tilt: 0.15, jit: 0.2 });
        scatterModel('amet:', ['amethGroup1', 'amethGroup2', 'amethBig'], 70,
          { mat: matMush, h: [120, 300], lat: [2700, 6000], base: CLR, k: 0.5, sink: 0.05, tilt: 0.15, jit: 0.2 });
        scatterModel('bush:', ['bushDetailed'], 40,
          { mat: matProp, h: [60, 120], lat: [2700, 4200], base: CLR, k: 0.5, sink: 0.1, tilt: 0.1, jit: 0.2 });
      }

      /* stalagmites rising from the floor, stalactites hanging from a ceiling far above the run */
      for (i = 0; i < 150; i++) {
        var hS = 200 + rnd() * 500, rS = hS * 0.3, sS = site(AR, rnd, clear, 2700, 9000, CLR + rS, 1.2);
        if (!sS) continue;
        var vS = rnd() < 0.5 ? 0 : 1;
        put(bin(vS ? 'stalB' : 'stalA', vS ? gStalB : gStalA, matStone), sS.x, groundY(sS.pt, sS.L) - 0.03 * hS, sS.z, 0, rnd() * PI * 2, 0, rS, hS, rS, 0.85 + rnd() * 0.15);
      }
      for (i = 0; i < 160; i++) {
        var hT = 300 + rnd() * 600, rT = hT * 0.28, sT = site(AR, rnd, clear, 2700, 9000, CLR + rT, 1.2);
        if (!sT) continue;
        put(bin('stalC', gStalA, matStone), sT.x, sT.pt.p[1] + 1800 + rnd() * 800, sT.z, PI, rnd() * PI * 2, 0, rT, hT, rT, 0.85 + rnd() * 0.15);
      }

      /* crystal groves */
      for (i = 0; i < 18; i++) {
        var sC = site(AR, rnd, clear, 2700, 7000, CLR + 260, 1);
        if (sC) crystalCluster(sC.x, sC.z, sC.pt, sC.L, 5 + Math.floor(rnd() * 4), 200);
      }

      /* points of interest: a mine-cart stop with lantern posts, barrels, planks, a sign and crystals */
      for (i = 0; i < 9; i++) {
        var sP = site(AR, rnd, clear, 3600, 8000, 3600, 1);
        if (!sP) continue;
        var pt = sP.pt, a0 = rnd() * PI * 2, lp, H, nP;
        for (nP = 0; nP < 2; nP++) {
          lp = atPoint(sP, a0 + nP * PI * 0.75, 330 + rnd() * 120); H = 300 + rnd() * 50;
          put(bin('post', gPost, matPost), lp.x, lp.y, lp.z, 0, 0, 0, 9, H, 9, 1);
          put(bin('lamp', gBox, matLamp), lp.x, lp.y + H - 12, lp.z, 0, rnd() * PI, 0, 26, 30, 26, 1);
          lanternPos.push(lp.x, lp.y + H, lp.z);
        }
        if (rnd() < 0.7) { var cp = atPoint(sP, a0 + 2.2, 200 + rnd() * 200); put(bin('cart', gCart, matCart), cp.x, cp.y, cp.z, 0, rnd() * PI * 2, 0, 1, 1, 0.9 + rnd() * 0.1); }
        if (packOK) {
          scatterSpot('barrel', atPoint(sP, a0 - 1.1, 230), 110 + rnd() * 25, matProp);
          scatterSpot('barrel', atPoint(sP, a0 - 0.8, 260), 110 + rnd() * 25, matProp);
          scatterSpot('planks', atPoint(sP, a0 + 1.6, 120), 80 + rnd() * 20, matProp);
          if (rnd() < 0.6) scatterSpot('signpost', atPoint(sP, a0 + 0.2, 420), 180 + rnd() * 30, matProp);
          scatterSpot(rnd() < 0.5 ? 'mushTanGroup' : 'amethGroup1', atPoint(sP, a0 + 2.9, 470), 110 + rnd() * 60, matMush);
        }
        var cc = atPoint(sP, a0 + 3.6, 120);
        crystalCluster(cc.x, cc.z, pt, sP.L, 3, 170);
      }

      /* the underground lake, reflecting the crystals and lanterns; a ring of rocks around its shore */
      var Rl = 1500 + rnd() * 600, sL = site(AR, rnd, clear, Rl + 2900, Rl + 5900, Rl + 2900, 1);
      if (sL) {
        var yL = groundY(sL.pt, sL.L) + 30;
        var lakeG = keep(new T.CircleGeometry(Rl, 48)), lake = keep(new T.Mesh(lakeG, matWater));
        /* the cave floor slopes across the lake: lift each vertex onto the floor (+30) so water neither sinks nor hovers */
        var lakePos = lakeG.attributes.position;
        for (var lv = 0; lv < lakePos.count; lv++) {
          var lwx = sL.x + lakePos.getX(lv), lwz = sL.z - lakePos.getY(lv);
          lakePos.setZ(lv, groundY(sL.pt, latOf(sL.pt, lwx, lwz)) + 30 - yL);
        }
        lakePos.needsUpdate = true; lakeG.computeVertexNormals();
        lake.rotation.x = -PI / 2; lake.position.set(sL.x, yL, sL.z); root.add(lake);
        var shoreIds = ['rockLargeC', 'rockA', 'rockB', 'qRock4'];
        for (i = 0; i < 18 && packOK; i++) {
          var an = i / 18 * PI * 2 + rnd() * 0.2, rr = Rl * (0.96 + rnd() * 0.12);
          var rx0 = sL.x + Math.cos(an) * rr, rz0 = sL.z + Math.sin(an) * rr;
          if (!clear(rx0, rz0, CLR + 100)) continue;
          var sg = NK.geometry(PACK, shoreIds[i % shoreIds.length]);
          if (!sg) continue;
          var hr = 60 + rnd() * 100, sr = hr / Math.max(0.0001, sg.userData.h);
          put(bin('shore:' + shoreIds[i % shoreIds.length], sg, matRock), rx0, groundY(sL.pt, latOf(sL.pt, rx0, rz0)) - 0.1 * hr, rz0, 0, rnd() * PI * 2, 0, sr, sr, sr, 0.85 + rnd() * 0.15);
        }
        for (i = 0; i < 6; i++) {
          var ca = i / 6 * PI * 2 + 0.3, cr = Rl * 1.08, cx2 = sL.x + Math.cos(ca) * cr, cz2 = sL.z + Math.sin(ca) * cr;
          if (clear(cx2, cz2, CLR + 100)) crystalCluster(cx2, cz2, sL.pt, sL.L, 2, 90);
        }
      }

      /* two skylight shafts far out to the sides: rock ring, bright opening, and a god-ray column down to the floor */
      var torG = keep(new T.TorusGeometry(1700, 240, 10, 40)), discG = keep(new T.CircleGeometry(1500, 40)), beamG = keep(new T.CylinderGeometry(1, 1.35, 1, 24, 1, true));
      for (i = 0; i < 2; i++) {
        var sk = site(AR, rnd, clear, 9000, 11000, 3200, 1);
        if (!sk) continue;
        var top = sk.pt.p[1] + 4200, gnd = groundY(sk.pt, sk.L), H2 = top - gnd;
        var ring = keep(new T.Mesh(torG, matTorus)); ring.rotation.x = PI / 2; ring.position.set(sk.x, top, sk.z); root.add(ring);
        var disc = keep(new T.Mesh(discG, matSky)); disc.rotation.x = PI / 2; disc.position.set(sk.x, top - 20, sk.z); root.add(disc);
        var beam = keep(new T.Mesh(beamG, matBeam)); beam.scale.set(1400, H2, 1400); beam.position.set(sk.x, gnd + H2 / 2, sk.z); beam.renderOrder = 5; root.add(beam);
      }

      /* flush every bin into one InstancedMesh each (instance colour gives tint variety) */
      for (i = 0; i < binList.length; i++) {
        var b = binList[i], n = b.a.length / 10;
        if (!n) continue;
        var im = keep(new T.InstancedMesh(b.g, b.m, n)), o = b.a, col = new T.Color(), Pp = new T.Vector3(), Qq = new T.Quaternion(), Ss = new T.Vector3(), Ee = new T.Euler(), M = new T.Matrix4(), j, kk;
        for (j = 0; j < n; j++) {
          kk = j * 10;
          Pp.set(o[kk], o[kk + 1], o[kk + 2]); Ee.set(o[kk + 3], o[kk + 4], o[kk + 5]); Qq.setFromEuler(Ee); Ss.set(o[kk + 6], o[kk + 7], o[kk + 8]);
          M.compose(Pp, Qq, Ss); im.setMatrixAt(j, M);
          var jt = o[kk + 9]; im.setColorAt(j, col.setRGB(jt, jt, jt));
        }
        im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
        im.computeBoundingSphere(); im.castShadow = false; im.receiveShadow = false;
        root.add(im);
      }
    }
    ctx.add(root);

    /* glow sprites: lanterns (warm) and crystals (teal/amber), one Points object each */
    var glowTex = glowCanvas(), lampGlow = null, crystalGlow = null, lampGlowMat = null;
    if (glowTex) {
      var gtx = keep(new T.CanvasTexture(glowTex));
      if (lanternPos.length) {
        var lg = keep(new T.BufferGeometry()); lg.setAttribute('position', new T.Float32BufferAttribute(lanternPos, 3));
        lampGlowMat = keep(new T.PointsMaterial({ map: gtx, color: 0xffb060, size: 700, transparent: true, opacity: 0.65, depthWrite: false, blending: T.AdditiveBlending, sizeAttenuation: true }));
        lampGlow = new T.Points(lg, lampGlowMat); lampGlow.frustumCulled = false; ctx.add(lampGlow);
      }
      if (cgPos.length) {
        var cg = keep(new T.BufferGeometry());
        cg.setAttribute('position', new T.Float32BufferAttribute(cgPos, 3)); cg.setAttribute('color', new T.Float32BufferAttribute(cgCol, 3));
        var crystalGlowMat = keep(new T.PointsMaterial({ map: gtx, vertexColors: true, size: 320, transparent: true, opacity: 0.45, depthWrite: false, blending: T.AdditiveBlending, sizeAttenuation: true }));
        crystalGlow = new T.Points(cg, crystalGlowMat); crystalGlow.frustumCulled = false; ctx.add(crystalGlow);
      }
    }

    /* ---------- drifting cave dust around the player (camera-relative, wraps), teal and amber */
    var moteTex = glowCanvas();
    var motes = null, mpos = null, mg = null, moteCols = null;
    if (moteTex) {
      var mt = keep(new T.CanvasTexture(moteTex)), nM = 240, R = 2000, D = 2 * R, mrand = prng(9090), ci, cc2 = new T.Color();
      mpos = new Float32Array(nM * 3); moteCols = new Float32Array(nM * 3);
      var mcols = [0x9ff7ea, 0xffd79a, 0xffffff, 0xffc070];
      for (i = 0; i < nM; i++) {
        mpos[i * 3] = (mrand() - 0.5) * D; mpos[i * 3 + 1] = (mrand() - 0.5) * D; mpos[i * 3 + 2] = (mrand() - 0.5) * D;
        cc2.set(mcols[i % mcols.length]); moteCols[i * 3] = cc2.r; moteCols[i * 3 + 1] = cc2.g; moteCols[i * 3 + 2] = cc2.b;
      }
      mg = keep(new T.BufferGeometry());
      mg.setAttribute('position', new T.BufferAttribute(mpos, 3)); mg.setAttribute('color', new T.BufferAttribute(moteCols, 3));
      /* fixed pixel size: a mote passing the camera stays a soft speck instead of a screen-filling flash */
      motes = keep(new T.PointsMaterial({ size: 14, map: mt, vertexColors: true, transparent: true, opacity: 0.75, depthWrite: false, blending: T.AdditiveBlending, sizeAttenuation: false, fog: false }));
      var pts = new T.Points(mg, motes); pts.frustumCulled = false; ctx.add(pts);
    }
    var origin = { x: 0, y: 0, z: 0 };
    call(ctx, 'addAnimated', function (t, dt) {
      dt = dt || 0.016;
      if (rm && planks) rm.emissiveIntensity = 1.45 + Math.sin(t * 1.3) * 0.22 + Math.sin(t * 3.7) * 0.06;
      if (lampGlowMat) lampGlowMat.opacity = 0.6 + Math.sin(t * 5.1) * 0.06 + Math.sin(t * 2.3) * 0.04;
      if (mpos) {
        var cp = ctx.camera ? ctx.camera.position : origin;
        for (var j = 0; j < nM; j++) {
          var q2 = j * 3;
          mpos[q2] += Math.sin(t * 0.4 + j) * 22 * dt; mpos[q2 + 1] += (6 + (j % 5) * 3) * dt; mpos[q2 + 2] += Math.cos(t * 0.35 + j * 1.3) * 22 * dt;
          mpos[q2] = cp.x + ((mpos[q2] - cp.x + R) % D + D) % D - R;
          mpos[q2 + 1] = cp.y + ((mpos[q2 + 1] - cp.y + R) % D + D) % D - R;
          mpos[q2 + 2] = cp.z + ((mpos[q2 + 2] - cp.z + R) % D + D) % D - R;
        }
        mg.attributes.position.needsUpdate = true;
      }
    });

    return function () {
      for (var q2 = 0; q2 < disposables.length; q2++) { try { disposables[q2].dispose(); } catch (e) {} }
      disposables.length = 0;
    };
  }

  (window.ThemePack = window.ThemePack || []).push({ id: 'glowcave', name: 'Glowing Cavern', apply: themeGlowcave });
})();
