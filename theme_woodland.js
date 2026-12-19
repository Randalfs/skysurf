/* TEMPERATE WOODLAND - lush sunlit temperate forest seen from the course: oaks, birches, beeches, pines,
   ferns, moss, fallen logs, a stream glinting along the valley floor, wildflower meadows, hazy hills.
   Built only from CC0 assets: Quaternius Ultimate Nature Pack, Kenney Nature Kit, AssetQuest mushrooms.
   Models live in nature/pack_woodland.js (built by tools/pack.py) and are drawn through NatureKit.geometry.
   Scenery (canopy included) is kept at least 2500 units from EVERY course point, not just the row it spawned from,
   so a course that doubles back cannot pull trees into the flight space. No shadows. */
(function () {
  'use strict';
  var PACK = 'woodland', PAL_KEY = 'woodland', PI = Math.PI;

  function call(ctx, name) {
    var a = Array.prototype.slice.call(arguments, 2);
    try { if (ctx && typeof ctx[name] === 'function') return ctx[name].apply(ctx, a); } catch (e) {}
  }
  function setProp(o, k, v) { try { if (o) o[k] = v; } catch (e) {} }
  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function cv(w, h) {
    try { var c = document.createElement('canvas'); c.width = w; c.height = h; var g = c.getContext('2d'); return g ? { c: c, g: g } : null; } catch (e) { return null; }
  }
  /* true horizontal reach of a model from its origin (its foliage corners, not just half its width), cached on the geometry */
  function modelReach(g) {
    if (g.__reach == null) {
      var p = g.attributes.position, m = 0, i;
      for (i = 0; i < p.count; i++) { var x = p.getX(i), z = p.getZ(i), d = x * x + z * z; if (d > m) m = d; }
      g.__reach = Math.sqrt(m);
    }
    return g.__reach;
  }

  /* forest floor albedo for the course ramp: greyscale (ramp vertex colours do the tinting): mossy soil, leaf litter, pale flecks */
  function rampAlbedo() {
    var o = cv(256, 256); if (!o) return null;
    var g = o.g, rnd = prng(4242), i, x, y, r;
    g.fillStyle = 'rgb(200,200,200)'; g.fillRect(0, 0, 256, 256);
    for (i = 0; i < 420; i++) {
      x = rnd() * 256; y = rnd() * 256; r = 3 + rnd() * 9; var v = 150 + rnd() * 90 | 0;
      g.fillStyle = 'rgba(' + v + ',' + v + ',' + v + ',0.5)';
      g.beginPath(); g.ellipse(x, y, r, r * (0.5 + rnd() * 0.5), rnd() * PI, 0, PI * 2); g.fill();
    }
    for (i = 0; i < 160; i++) { /* leaf litter specks */
      x = rnd() * 256; y = rnd() * 256; g.fillStyle = rnd() < 0.5 ? 'rgba(90,70,50,0.55)' : 'rgba(235,230,215,0.5)';
      g.fillRect(x, y, 2 + rnd() * 3, 1 + rnd() * 2);
    }
    return o.c;
  }
  /* height field -> tangent normal map (Sobel on a blurred noise height) */
  function rampNormal(albedo) {
    var o = cv(256, 256); if (!o) return null;
    var src = albedo.getContext('2d').getImageData(0, 0, 256, 256).data, W = 256, H = 256, hgt = new Float32Array(W * H), i, x, y;
    for (i = 0; i < W * H; i++) hgt[i] = src[i * 4] / 255;
    var id = o.g.createImageData(W, H), d = id.data;
    function h(xx, yy) { xx = (xx + W) % W; yy = (yy + H) % H; return hgt[yy * W + xx]; }
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
      var dx = (h(x + 1, y) - h(x - 1, y)) * 3.0, dy = (h(x, y + 1) - h(x, y - 1)) * 3.0;
      var l = Math.sqrt(dx * dx + dy * dy + 1) || 1, p = (y * W + x) * 4;
      d[p] = (-dx / l * 0.5 + 0.5) * 255; d[p + 1] = (-dy / l * 0.5 + 0.5) * 255; d[p + 2] = (1 / l * 0.5 + 0.5) * 255; d[p + 3] = 255;
    }
    o.g.putImageData(id, 0, 0);
    return o.c;
  }

  /* soft round sprite for pollen/dust motes drifting through the light shafts */
  function moteCanvas() {
    var o = cv(64, 64); if (!o) return null;
    var rg = o.g.createRadialGradient(32, 32, 0, 32, 32, 32);
    rg.addColorStop(0, 'rgba(255,252,230,1)'); rg.addColorStop(0.4, 'rgba(255,240,190,0.55)'); rg.addColorStop(1, 'rgba(255,240,190,0)');
    o.g.fillStyle = rg; o.g.fillRect(0, 0, 64, 64);
    return o.c;
  }

  function themeWoodland(ctx) {
    var T = ctx.THREE || window.THREE, disposables = [], nat = [], k, i;
    function keep(o) { disposables.push(o); return o; }
    var AR = ctx.path || [];

    /* ---------- look: late-morning sun, pale blue sky, aerial haze to the horizon */
    call(ctx, 'setSky', [0.36, 0.60, 0.92], [0.74, 0.86, 0.96], [0.70, 0.84, 0.76], 1.1);
    call(ctx, 'setEnv', 1.0);
    call(ctx, 'setLights', { hemi: 1.2, sun: 1.7, sunColor: 0xfff0d2, hemiSky: 0xcfe8ff, hemiGround: 0x5f7f3a });
    call(ctx, 'setTone', 1.1, 'aces');
    call(ctx, 'recolorRamps', [0xd8c79a, 0xa9c77a, 0x8fb566, 0xbfae84], 0.95, 1.15);
    call(ctx, 'rimColor', 0xfff1c0);
    call(ctx, 'streakColor', 0xfffbe6);
    call(ctx, 'setHud', { font: '"Gill Sans","Trebuchet MS",sans-serif', accent: '#9be36b', accent2: '#8fd4ff', text: '#f4fff0' });
    call(ctx, 'setPost', { bloom: 0.2, bloomThreshold: 0.92, saturation: 1.12, contrast: 1.04, exposure: 1.1, tint: [1.02, 1.0, 0.96], lift: [0.01, 0.015, 0.01], vignette: 0.12, grain: 0, aberration: 0, speedBlur: 0.2, rays: 0.35 });
    call(ctx, 'setGodRays', 0.35, [1.0, 0.95, 0.75]);
    call(ctx, 'setPixelation', 1);
    setProp(ctx.fog, 'near', 3000); setProp(ctx.fog, 'far', 32000);

    /* ---------- course surface: mossy forest floor with leaf litter, PBR-ish dielectric */
    var rm = ctx.rampMat, alb = rampAlbedo();
    if (alb) {
      var rt = keep(new T.CanvasTexture(alb)); rt.colorSpace = T.SRGBColorSpace;
      var nrm = rampNormal(alb), nt = nrm ? keep(new T.CanvasTexture(nrm)) : null;
      call(ctx, 'setRampMaps', { map: rt, normalMap: nt, normalScale: [0.6, 0.6] });
    }
    setProp(rm, 'roughness', 0.78); setProp(rm, 'metalness', 0.0); setProp(rm, 'envMapIntensity', 0.9);
    call(ctx, 'setRampFx', { macro: 0.3, wear: 0.2, detail: 0.45, scale: 1.0, wet: 0, dust: 0.1, clearcoat: 0.15, clearcoatRoughness: 0.35 });
    var sl = ctx.slabMat; if (sl) { try { sl.color.setHex(0x6b5235); } catch (e) {} setProp(sl, 'roughness', 0.9); setProp(sl, 'metalness', 0); }
    if (ctx.islands) ctx.islands.visible = false;

    /* ---------- soft cumulus, low and pale so they read as aerial haze, not a grey lid */
    var cloudMat = keep(new T.MeshLambertMaterial({ color: 0xfbfdff, emissive: 0xdfeaf5, emissiveIntensity: 0.25, fog: true }));
    var cloudGeo = keep(new T.SphereGeometry(1, 10, 7));
    call(ctx, 'replaceClouds', function (THREE_, r) {
      var m = new THREE_.Mesh(cloudGeo, cloudMat), s = 300 + r() * 380;
      m.scale.set(s * 1.8, s * 0.55, s * 1.2); m.rotation.y = r() * PI * 2; m.frustumCulled = false;
      return m;
    });

    var minY = 1e9, ai;
    for (ai = 0; ai < AR.length; ai += 3) minY = Math.min(minY, AR[ai].p[1]);
    var G = AR.length > 4 ? minY - 1600 : 0;   /* forest floor, well below the run */
    /* valley floor ribbon that follows the course 1600 below it: grassy meadow with darker forest floor at the edges */
    function floorY(P, fs, j) { return P.p[1] - 1600 - Math.abs(fs) * 600 + j; }
    /* nearest course point to (x,z): index and horizontal distance */
    function nearestCourse(x, z) {
      var best = 1e18, bi = 0, q, dx, dz, d;
      for (q = 0; q < AR.length; q++) { dx = x - AR[q].p[0]; dz = z - AR[q].p[2]; d = dx * dx + dz * dz; if (d < best) { best = d; bi = q; } }
      return { d: Math.sqrt(best), i: bi };
    }
    /* ground under (x,z) using the ribbon formula on the sampled row nearest to course point q */
    function floorOnRow(x, z, fq) {
      var P0 = AR[fq];
      var rl = Math.sqrt(P0.r[0] * P0.r[0] + P0.r[2] * P0.r[2]) || 1;
      var fs = Math.max(-1, Math.min(1, ((x - P0.p[0]) * P0.r[0] + (z - P0.p[2]) * P0.r[2]) / rl / 16000));
      return floorY(P0, fs, (Math.sin(fq * 0.37 + fs * 5) + Math.sin(fq * 0.11 - fs * 9)) * 120);
    }
    /* the drawn floor is linear between sampled rows 3 apart, so blend the two rows that bracket q */
    function floorAtRow(x, z, q) {
      var last = 3 * Math.floor((AR.length - 1) / 3), a = Math.min(last, 3 * Math.floor(q / 3)), b = a + 3, t;
      if (b > last) return floorOnRow(x, z, a);
      t = Math.max(0, Math.min(1, (q - a) / 3));
      return floorOnRow(x, z, a) * (1 - t) + floorOnRow(x, z, b) * t;
    }
    /* true if a point at lateral offset lat from row i lies in the stream ribbon (streamLat +- 330) */
    function inStream(x, z, i) {
      var Q = AR[i], rl = Math.sqrt(Q.r[0] * Q.r[0] + Q.r[2] * Q.r[2]) || 1;
      var lat = ((x - Q.p[0]) * Q.r[0] + (z - Q.p[2]) * Q.r[2]) / rl, sL = 5200 + 700 * Math.sin(i * 0.031);
      return lat > 0 && Math.abs(lat - sL) < 330;
    }
    var floorMesh = null, streamMesh = null, hillMeshes = [];

    if (AR.length > 4) {
      var fp = [], fc = [], fi = [], HW = 16000, step = 3, nr = 0, meadow = new T.Color(0x7fb35a), dark = new T.Color(0x3f6e34);
      for (var fq = 0; fq < AR.length; fq += step) {
        var P = AR[fq];
        for (var fs = -1; fs <= 1; fs += 0.25) {
          var j = (Math.sin(fq * 0.37 + fs * 5) + Math.sin(fq * 0.11 - fs * 9)) * 120;
          fp.push(P.p[0] + P.r[0] * fs * HW, floorY(P, fs, j), P.p[2] + P.r[2] * fs * HW);
          var mix = Math.min(1, Math.abs(fs) * 1.6), sh = 0.9 + 0.1 * Math.sin(fq * 0.5 + fs * 7);
          fc.push((meadow.r * (1 - mix) + dark.r * mix) * sh, (meadow.g * (1 - mix) + dark.g * mix) * sh, (meadow.b * (1 - mix) + dark.b * mix) * sh);
        }
        nr++;
      }
      for (var a = 0; a < nr - 1; a++) for (var b = 0; b < 8; b++) { var i0 = a * 9 + b, i1 = i0 + 9; fi.push(i0, i1, i0 + 1, i1, i1 + 1, i0 + 1); }
      var fg = keep(new T.BufferGeometry()); fg.setAttribute('position', new T.Float32BufferAttribute(fp, 3)); fg.setAttribute('color', new T.Float32BufferAttribute(fc, 3)); fg.setIndex(fi); fg.computeVertexNormals();
      floorMesh = new T.Mesh(fg, keep(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }))); floorMesh.userData.noClear = 1;
      ctx.add(floorMesh);

      /* stream: a glinting ribbon that meanders along the valley 5200 units to one side of the run */
      var sp = [], si = [], sn = 0, wat = keep(new T.MeshStandardMaterial({ color: 0x5fa9cf, roughness: 0.06, metalness: 0.0, envMapIntensity: 1.3, emissive: 0x0d2a3a, emissiveIntensity: 0.15, side: T.DoubleSide }));
      for (var sq = 0; sq < AR.length; sq += 2) {
        var Q = AR[sq], lat = 5200 + 700 * Math.sin(sq * 0.031), half = 260;
        for (var ss = -1; ss <= 1; ss += 2) {
          var off = lat + ss * half, fsw = off / HW, jw = (Math.sin(sq * 0.37 + fsw * 5) + Math.sin(sq * 0.11 - fsw * 9)) * 120;
          sp.push(Q.p[0] + Q.r[0] * off, floorY(Q, fsw, jw) + 18, Q.p[2] + Q.r[2] * off);
        }
        sn++;
      }
      for (var sa = 0; sa < sn - 1; sa++) { var s0 = sa * 2; si.push(s0, s0 + 2, s0 + 1, s0 + 1, s0 + 2, s0 + 3); }
      var sg = keep(new T.BufferGeometry()); sg.setAttribute('position', new T.Float32BufferAttribute(sp, 3)); sg.setIndex(si); sg.computeVertexNormals();
      streamMesh = new T.Mesh(sg, wat); streamMesh.userData.noClear = 1;
      ctx.add(streamMesh);

      /* hazy distant hills: low, pale, well out to the sides so the flight corridor stays clear */
      var hillMat = keep(new T.MeshLambertMaterial({ color: 0xa9c4cf, fog: true, flatShading: false }));
      var hillGeo = keep(new T.SphereGeometry(1, 14, 9)), hr = prng(9091);
      for (k = 0; k < 9; k++) {
        var hp, hs, hl, hx, hz, hm, hok = false, hat;
        for (hat = 0; hat < 6 && !hok; hat++) {
          hp = AR[Math.floor(hr() * AR.length)]; hs = hr() < 0.5 ? -1 : 1; hl = hs * (19000 + hr() * 9000);
          hx = hp.p[0] + hp.r[0] * hl; hz = hp.p[2] + hp.r[2] * hl;
          hok = nearestCourse(hx, hz).d > 2600 + 6600;   /* the largest hill radius, clear of the whole course */
        }
        if (!hok) continue;
        hm = new T.Mesh(hillGeo, hillMat);
        hm.scale.set(3500 + hr() * 3000, 500 + hr() * 500, 3500 + hr() * 3000);
        hm.position.set(hx, hp.p[1] - 1600 - 350, hz); hm.frustumCulled = false;
        ctx.add(hm); hillMeshes.push(hm);
      }
    }

    /* ---------- forest scenery: NatureKit geometry, one InstancedMesh per (model, third of the course).
       Each spawn is tested against the WHOLE course with its canopy radius, and sits on the floor under its own spot.
       Spawns that fail retry a few times, then are dropped. Plain Lambert with vertex colours: no shadows, no sway. */
    if (window.NatureKit && window.NaturePacks && NaturePacks[PACK] && AR.length > 4) {
      var NKit = window.NatureKit, pal = { Mushooms_MAT: 0xd23b2c, Mushroom_Top: 0xd23b2c, Mushroom_Bottom: 0xf1e7d6, Green: 0x4f9a3c, DarkGreen: 0x2f6b2a, Wood: 0x6b4a2e, White: 0xe9e4d6, Black: 0x262626 };
      var SPEC = [
        /* broadleaf canopy: oaks, beeches, birches */
        { ids: ['wl_common1', 'wl_common2', 'wl_birch1', 'wl_birch2'], n: 260, h: [520, 980], lat: [3450, 6400], bias: 1.0, spread: 500, tilt: 0.06 },
        /* conifers and willows along the edges */
        { ids: ['wl_pine1', 'wl_pine3', 'wl_willow1'], n: 110, h: [600, 1000], lat: [3350, 7000], bias: 1.1, spread: 500, tilt: 0.05 },
        /* understorey: shrubs, ferns and plants */
        { ids: ['wl_bush1', 'wl_plant1', 'wl_bushL'], n: 160, h: [90, 190], lat: [3050, 5400], bias: 1.0, spread: 400 },
        /* grass tufts and wildflower meadows in the open glades */
        { ids: ['wl_grass', 'wl_grassL'], n: 200, h: [40, 90], lat: [3200, 7000], bias: 1.0, spread: 800 },
        { ids: ['wl_flowers', 'wl_flowerY', 'wl_flowerP'], n: 170, h: [50, 110], lat: [3100, 6000], bias: 1.0, spread: 700 },
        /* fallen logs, mossy stumps */
        { ids: ['wl_mosslog', 'wl_log', 'wl_stump'], n: 70, h: [70, 160], lat: [3150, 5600], bias: 1.0, spread: 400, tilt: 0.1, sink: 0.12 },
        /* rock outcrops: mossy boulders, and the flat slab model kept small (about 4:1 wide to high) */
        { ids: ['wl_rockmoss'], n: 25, h: [120, 320], lat: [3000, 6200], bias: 1.0, spread: 400, tilt: 0.18, sink: 0.3 },
        { ids: ['wl_rockK'], n: 20, h: [90, 170], lat: [3200, 6200], bias: 1.0, spread: 400, tilt: 0.18, sink: 0.3 },
        /* mushrooms */
        { ids: ['wl_fly', 'wl_bolete', 'wl_mushR'], n: 60, h: [40, 110], lat: [3000, 5200], bias: 1.0, spread: 500 }
      ];
      var rs = prng(7701), chunks = {}, dmS = new T.Object3D(), NCH = 3, sc = [], fr = 0;
      var scMat = keep(new T.MeshLambertMaterial({ vertexColors: true, color: 0xffffff, side: T.FrontSide }));
      SPEC.forEach(function (it) {
        for (var n = 0; n < it.n; n++) {
          var id = it.ids[Math.floor(rs() * it.ids.length)], g = NKit.geometry(PACK, id, pal, PAL_KEY);
          if (!g) continue;
          var hit = null, hgt = 0, x = 0, z = 0, att;
          for (att = 0; att < 4 && !hit; att++) {
            var pt = AR[Math.floor(rs() * AR.length)], side = rs() < 0.5 ? -1 : 1;
            var lat = (it.lat[0] + Math.pow(rs(), it.bias || 1) * (it.lat[1] - it.lat[0])) * side;
            x = pt.p[0] + pt.r[0] * lat + (rs() - 0.5) * it.spread;
            z = pt.p[2] + pt.r[2] * lat + (rs() - 0.5) * it.spread;
            hgt = it.h[0] + rs() * (it.h[1] - it.h[0]);
            var nc = nearestCourse(x, z), rad = modelReach(g) / Math.max(0.01, g.userData.h) * hgt;
            if (nc.d >= 2500 + rad && !inStream(x, z, nc.i)) hit = nc;
          }
          if (!hit) continue;
          dmS.position.set(x, floorAtRow(x, z, hit.i) - 50 - (it.sink || 0) * hgt, z);
          dmS.rotation.set((rs() - 0.5) * (it.tilt || 0), rs() * 6.283, (rs() - 0.5) * (it.tilt || 0));
          dmS.scale.setScalar(hgt / Math.max(0.01, g.userData.h)); dmS.updateMatrix();
          var ck = id + '|' + Math.min(NCH - 1, Math.floor(hit.i / AR.length * NCH));
          (chunks[ck] = chunks[ck] || { g: g, list: [] }).list.push(dmS.matrix.clone());
        }
      });
      Object.keys(chunks).forEach(function (ck) {
        var cm = chunks[ck], im = new T.InstancedMesh(cm.g, scMat, cm.list.length), q;
        for (q = 0; q < cm.list.length; q++) im.setMatrixAt(q, cm.list[q]);
        im.instanceMatrix.needsUpdate = true; im.castShadow = false; im.receiveShadow = false;
        im.matrixAutoUpdate = false; im.updateMatrix(); im.computeBoundingSphere();
        ctx.add(im); sc.push({ m: im, c: im.boundingSphere.center, r: im.boundingSphere.radius });
      });
      nat.push({
        update: function (cam) {
          if ((fr++ % 12) === 0 && cam) { var p = cam.position; sc.forEach(function (gp) { gp.m.visible = gp.c.distanceTo(p) - gp.r < 16000; }); }
        },
        dispose: function () { sc.forEach(function (gp) { if (gp.m.parent) gp.m.parent.remove(gp.m); gp.m.dispose(); }); sc.length = 0; }
      });
    }

    /* ---------- drifting pollen in the light shafts: one points object, cheap */
    var moteTex = moteCanvas();
    if (moteTex && AR.length > 4) {
      var mt = keep(new T.CanvasTexture(moteTex)), NM = 260, mp = new Float32Array(NM * 3), mr = prng(313), nmv = 0;
      for (k = 0; k < NM; k++) {
        var mi = Math.floor(mr() * AR.length), mq = AR[mi], ml = (mr() < 0.5 ? -1 : 1) * (2800 + mr() * 3200);
        var mx = mq.p[0] + mq.r[0] * ml, mz = mq.p[2] + mq.r[2] * ml, my = mq.p[1] - 1600 + mr() * 1200;
        if (nearestCourse(mx, mz).d < 2650) continue;   /* motes stay clear of the whole course */
        mp[nmv * 3] = mx; mp[nmv * 3 + 1] = my; mp[nmv * 3 + 2] = mz; nmv++;
      }
      var mg = keep(new T.BufferGeometry()); mg.setAttribute('position', new T.BufferAttribute(mp, 3)); mg.setDrawRange(0, nmv);
      var mm = keep(new T.PointsMaterial({ map: mt, size: 90, transparent: true, opacity: 0.55, depthWrite: false, color: 0xfff3c4, sizeAttenuation: true }));
      var motes = new T.Points(mg, mm); motes.frustumCulled = false; motes.userData.noClear = 1;
      ctx.add(motes);
    }

    /* ---------- animation: nothing per frame beyond the instance culling */
    ctx.addAnimated(function (t) { for (var n = 0; n < nat.length; n++) nat[n].update(ctx.camera, t); });

    return function dispose() {
      nat.splice(0).forEach(function (h) { try { h.dispose(); } catch (e) {} });
      if (typeof motes !== 'undefined' && motes && motes.parent) motes.parent.remove(motes);
      [floorMesh, streamMesh].concat(hillMeshes).forEach(function (m) { if (m && m.parent) m.parent.remove(m); });
      disposables.splice(0).forEach(function (o) { try { if (o.dispose) o.dispose(); } catch (e) {} });
      hillMeshes.length = 0; floorMesh = streamMesh = null;
    };
  }

  window.ThemePack = window.ThemePack || [];
  window.ThemePack.push({ id: 'woodland', name: 'Temperate Woodland', apply: themeWoodland });
})();
