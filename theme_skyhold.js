/* SKYHOLD KINGDOM - sunny medieval kingdom on floating sky islands, golden-hour light, puffy clouds.
   Built only from CC0 assets: Kenney Castle Kit, Kenney Fantasy Town Kit, Kenney Retro Fantasy Kit,
   Quaternius Ultimate Nature Pack. Models live in nature/pack_skyhold.js, drawn through NatureKit.
   Scenery is kept at least 2500 units to the side of the track centre line. No shadows. */
(function () {
  'use strict';
  var PACK = 'skyhold', PI = Math.PI;

  function call(ctx, name) {
    var a = Array.prototype.slice.call(arguments, 2);
    try { if (ctx && typeof ctx[name] === 'function') return ctx[name].apply(ctx, a); } catch (e) {}
  }
  function setProp(o, k, v) { try { if (o) o[k] = v; } catch (e) {} }
  function setHex(o, h) { try { if (o && o.color) o.color.setHex(h); } catch (e) {} }
  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function hY(x, z, a, b) { var f = Math.sin(x * 0.00731 + z * 0.00413) * 43758.5453; f -= Math.floor(f); return a + (b - a) * f; }
  function cv(w, h) {
    try { var c = document.createElement('canvas'); c.width = w; c.height = h; var g = c.getContext('2d'); return g ? { c: c, g: g } : null; } catch (e) { return null; }
  }

  /* ramp top: sun-bleached cobbled stone with grass speckle (greyscale, the ramp vertex colours do the tinting) */
  function rampCanvas() {
    var o = cv(256, 256); if (!o) return null;
    var g = o.g, rnd = prng(777), i, x, y, r;
    g.fillStyle = 'rgb(214,214,214)'; g.fillRect(0, 0, 256, 256);
    for (i = 0; i < 260; i++) {
      x = rnd() * 256; y = rnd() * 256; r = 6 + rnd() * 10;
      g.fillStyle = 'rgba(' + (150 + rnd() * 90 | 0) + ',' + (150 + rnd() * 90 | 0) + ',' + (150 + rnd() * 90 | 0) + ',0.45)';
      g.beginPath(); g.arc(x, y, r, 0, PI * 2); g.fill();
    }
    g.strokeStyle = 'rgba(90,80,70,0.55)'; g.lineWidth = 2;
    for (i = 0; i < 18; i++) { g.beginPath(); g.moveTo(rnd() * 256, rnd() * 256); g.lineTo(rnd() * 256, rnd() * 256); g.stroke(); }
    return o.c;
  }
  /* soft round dust-mote sprite for the golden pollen */
  function moteCanvas() {
    var o = cv(64, 64); if (!o) return null;
    var rg = o.g.createRadialGradient(32, 32, 0, 32, 32, 32);
    rg.addColorStop(0, 'rgba(255,250,220,1)'); rg.addColorStop(0.4, 'rgba(255,230,160,0.6)'); rg.addColorStop(1, 'rgba(255,220,140,0)');
    o.g.fillStyle = rg; o.g.fillRect(0, 0, 64, 64);
    return o.c;
  }

  /* merges unit spheres into one puffy cloud geometry (one draw call per cloud) */
  function puffGeometry(T, rnd, parts) {
    var base = new T.SphereGeometry(1, 9, 6), bp = base.attributes.position.array, bi = base.index.array;
    var nv = bp.length / 3, pos = new Float32Array(parts * nv * 3), idx = new Uint32Array(parts * bi.length), k, j, vo = 0, io = 0;
    for (k = 0; k < parts; k++) {
      var cx = (rnd() - 0.5) * 2.4, cy = (rnd() - 0.5) * 0.6 + (k ? 0.1 : 0), cz = (rnd() - 0.5) * 1.2, s = 0.55 + rnd() * 0.55;
      for (j = 0; j < nv; j++) {
        pos[vo++] = bp[j * 3] * s + cx; pos[vo++] = bp[j * 3 + 1] * s * 0.85 + cy; pos[vo++] = bp[j * 3 + 2] * s + cz;
      }
      for (j = 0; j < bi.length; j++) idx[io++] = bi[j] + k * nv;
    }
    base.dispose();
    var g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(pos, 3));
    g.setIndex(new T.BufferAttribute(idx, 1));
    g.computeVertexNormals();
    return g;
  }

  function themeSkyhold(ctx) {
    var T = ctx.THREE || window.THREE, rnd = ctx.rnd || Math.random, disposables = [], nat = [], undo = null, k, i;
    function keep(o) { disposables.push(o); return o; }

    /* ---------- look: golden hour over a blue sky */
    call(ctx, 'setSky', [0.12, 0.30, 0.72], [0.52, 0.66, 0.88], [0.98, 0.70, 0.44], 1.2);
    call(ctx, 'setEnv', 1.0);
    call(ctx, 'setLights', { hemi: 0.9, sun: 1.7, sunColor: 0xffd7a0, hemiSky: 0xbfe6ff, hemiGround: 0x7fae4a });
    call(ctx, 'setTone', 0.96, 'aces');
    call(ctx, 'recolorRamps', [0xf6e7b8, 0xb9dd7a, 0xe8c48a, 0x9fd06b], 0.95, 1.2);
    call(ctx, 'rimColor', 0xffe3a0);
    call(ctx, 'streakColor', 0xfff1c4);
    call(ctx, 'setHud', { font: 'Georgia,"Palatino Linotype",serif', accent: '#ffd45c', accent2: '#7ccfff', text: '#fff8e6' });
    call(ctx, 'setPost', { bloom: 0.45, bloomThreshold: 0.82, saturation: 1.18, contrast: 1.14, exposure: 0.96, tint: [1.04, 1.0, 0.92], lift: [0.02, 0.015, 0.0], vignette: 0.32, grain: 0, aberration: 0, distortion: 0, speedBlur: 0.25, rays: 0.5 });
    call(ctx, 'setGodRays', 0.5, [1.0, 0.86, 0.6]);
    call(ctx, 'setPixelation', 1);
    setProp(ctx.fog, 'near', 2000); setProp(ctx.fog, 'far', 28000);

    /* ramp: pale stone road with grass speckle */
    var rm = ctx.rampMat, rc = rampCanvas();
    if (rc) {
      var rt = keep(new T.CanvasTexture(rc));
      call(ctx, 'setRampTexture', rt);
    }
    setProp(rm, 'roughness', 0.6); setProp(rm, 'metalness', 0.05); setProp(rm, 'envMapIntensity', 1.1);
    call(ctx, 'setRampFx', { macro: 0.25, wear: 0.18, detail: 0.4, scale: 1.0, wet: 0, dust: 0.15, clearcoat: 0.3, clearcoatRoughness: 0.2 });
    var sl = ctx.slabMat; if (sl) { setHex(sl, 0x8a6a4a); setProp(sl, 'roughness', 0.8); setProp(sl, 'metalness', 0); }
    if (ctx.islands) ctx.islands.visible = false;   /* NatureKit islands replace the stock ones */

    /* ---------- clouds: merged puffy clusters, one draw call each */
    var cloudMat = keep(new T.MeshLambertMaterial({ color: 0xfff6e6, emissive: 0xffe2b0, emissiveIntensity: 0.22, fog: true }));
    var cloudGeo = [keep(puffGeometry(T, rnd, 4)), keep(puffGeometry(T, rnd, 5)), keep(puffGeometry(T, rnd, 6))];
    call(ctx, 'replaceClouds', function (THREE_, r) {
      var m = new THREE_.Mesh(cloudGeo[(r() * cloudGeo.length) | 0], cloudMat), s = 260 + r() * 340;
      m.scale.set(s * 1.6, s, s * 1.1); m.rotation.y = r() * PI * 2; m.frustumCulled = false;
      return m;
    });

    /* ---------- kingdom scenery (NatureKit instances) and tower stacks, all well off the track */
    var AR = ctx.path, G = 0;
    if (AR && AR.length > 4) {
      var minY = 1e9, ai;
      for (ai = 0; ai < AR.length; ai += 3) minY = Math.min(minY, AR[ai].p[1]);
      G = minY - 1400;   /* the valley floor, well below the run */
    }

    /* valley floor ribbon that follows the course 1600 below it, so the scenery stands on ground */
    if (AR && AR.length > 4) {
      var fp = [], fc = [], fi = [], HW = 16000, step = 3, nr = 0, fcol = new T.Color(0x6fae4a);
      for (var fq = 0; fq < AR.length; fq += step) {
        var P = AR[fq];
        for (var fs = -1; fs <= 1; fs += 0.25) {
          var j = (Math.sin(fq * 0.37 + fs * 5) + Math.sin(fq * 0.11 - fs * 9)) * 180;
          fp.push(P.p[0] + P.r[0] * fs * HW, P.p[1] - 1600 - Math.abs(fs) * 600 + j, P.p[2] + P.r[2] * fs * HW);
          var sh = 0.85 + 0.15 * Math.sin(fq * 0.5 + fs * 7); fc.push(fcol.r * sh, fcol.g * sh, fcol.b * sh);
        }
        nr++;
      }
      for (var a = 0; a < nr - 1; a++) for (var b = 0; b < 8; b++) { var i0 = a * 9 + b, i1 = i0 + 9; fi.push(i0, i1, i0 + 1, i1, i1 + 1, i0 + 1); }
      var fg = new T.BufferGeometry(); fg.setAttribute('position', new T.Float32BufferAttribute(fp, 3)); fg.setAttribute('color', new T.Float32BufferAttribute(fc, 3)); fg.setIndex(fi); fg.computeVertexNormals();
      var floorMesh = new T.Mesh(fg, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide })); floorMesh.userData.noClear = 1;
      ctx.add(floorMesh); keep(fg); keep(floorMesh.material);
    }
    if (window.NatureKit && window.NaturePacks && NaturePacks[PACK] && AR && AR.length > 4) {
      /* props stand on the drawn valley ribbon (same wobble, same 0.25 fs grid as the mesh above), not a flat plane */
      var rowIdx = new Map(), ribLast = Math.floor((AR.length - 1) / 3) * 3, pq;
      for (pq = 0; pq < AR.length; pq++) rowIdx.set(AR[pq], pq);
      var ribAt = function (P, fq, s) { return P.p[1] - 1600 - Math.abs(s) * 600 + (Math.sin(fq * 0.37 + s * 5) + Math.sin(fq * 0.11 - s * 9)) * 180; };
      var ribRow = function (P, fq, x, z) {
        var fs = ((x - P.p[0]) * P.r[0] + (z - P.p[2]) * P.r[2]) / HW; fs = fs < -1 ? -1 : fs > 1 ? 1 : fs;
        var g = Math.min(0.75, -1 + Math.floor((fs + 1) * 4) / 4), t = Math.min(1, Math.max(0, (fs - g) * 4));
        return ribAt(P, fq, g) + (ribAt(P, fq, g + 0.25) - ribAt(P, fq, g)) * t;
      };
      var ribbonY = function (x, z, idx) {
        var a = Math.floor(idx / 3) * 3, b = Math.min(a + 3, ribLast), t = b > a ? Math.min(1, Math.max(0, (idx - a) / (b - a))) : 0;
        return ribRow(AR[a], a, x, z) + (ribRow(AR[b], b, x, z) - ribRow(AR[a], a, x, z)) * t;
      };
      var groundY = function (x, z, pt) {
        if (!pt) return G - 1730;
        var idx = rowIdx.get(pt);
        return idx === undefined ? pt.p[1] - 1730 : ribbonY(x, z, idx) - 8;
      };
      var floatY = function (x, z, pt) { return pt.p[1] + hY(x, z, 250, 1100); };
      nat.push(NatureKit.scatter(ctx, { path: AR, seed: 5101, chunks: 4, far: 22000, items: [
        /* forests and orchards on the valley floor */
        { pack: PACK, ids: ['CommonTree_1', 'BirchTree_1', 'PineTree_1', 'tree-high-round', 'tree-high'], n: 150, h: [520, 980], lat: [2800, 5600], bias: 1.0, sway: 0.02, jitter: 0.1, spread: 300, tilt: 0.08, y: groundY },
        /* shrubs and wildflowers along the lanes */
        { pack: PACK, ids: ['Bush_1', 'Flowers'], n: 110, h: [90, 170], lat: [2800, 4200], bias: 1.0, sway: 0.04, jitter: 0.1, spread: 300, y: groundY },
        /* village props: banners, lanterns, market stalls */
        { pack: PACK, ids: ['banner-red', 'banner-green', 'lantern', 'stall-green'], n: 40, h: [240, 420], lat: [2800, 4600], bias: 1.2, sway: 0.05, spread: 300, y: groundY },
        { pack: PACK, ids: ['windmill'], n: 3, h: [1200, 1500], lat: [4200, 6500], bias: 1.0, sway: 0.01, spread: 200, y: groundY },
        /* sky islands: rock plinths hanging above the valley, well to the side of the run */
        { pack: PACK, ids: ['Rock_1', 'Rock_4'], n: 28, h: [700, 1400], lat: [3000, 7000], bias: 1.1, sway: 0, spread: 400, tilt: 0.12, sink: 0.25, y: floatY }
      ] }));

      /* castle keeps: base + windowed mid + roof, with a banner on top. Built from NatureKit geometry. */
      var towerMat = keep(new T.MeshLambertMaterial({ vertexColors: true, color: 0xffffff }));
      var towers = [], tId = [['tower-square-base', 'tower-square-mid-windows', 'tower-square-top-roof-high'], ['tower-square-base', 'tower-square-mid-windows', 'tower-slant-roof']];
      var tRnd = prng(6161), nT = 24, idxT, side, lat, tx, tz, tg, parts, sc, H, acc, ry;
      for (k = 0; k < nT; k++) {
        idxT = Math.floor(tRnd() * AR.length); var pt = AR[idxT];
        side = tRnd() < 0.5 ? -1 : 1; lat = side * (2900 + tRnd() * 2100);
        tx = pt.p[0] + pt.r[0] * lat; tz = pt.p[2] + pt.r[2] * lat;
        tg = new T.Group(); tg.position.set(tx, ribbonY(tx, tz, idxT) - 8, tz); ry = tRnd() * PI * 2; tg.rotation.y = ry;
        parts = tId[k % 2]; H = 900 + tRnd() * 500; acc = 0;
        /* scale from the summed part heights of this stack, so H is the real stack height */
        var tSum = 0, tp;
        for (tp = 0; tp < parts.length; tp++) { var tg0 = NatureKit.geometry(PACK, parts[tp]); if (tg0 && tg0.userData) tSum += tg0.userData.h; }
        sc = tSum > 0 ? H / tSum : H / 3.4;
        for (i = 0; i < parts.length; i++) {
          var geo = NatureKit.geometry(PACK, parts[i]); if (!geo) continue;
          var mesh = new T.Mesh(geo, towerMat); mesh.position.y = acc * sc; mesh.scale.setScalar(sc); mesh.frustumCulled = true; tg.add(mesh);
          acc += geo.userData.h;
        }
        var fg = NatureKit.geometry(PACK, 'flag-banner-long');
        if (fg) { var fm = new T.Mesh(fg, towerMat); fm.position.set(0.25, acc * sc, 0); fm.scale.setScalar(sc * 0.9); tg.add(fm); }
        call(ctx, 'add', tg); towers.push(tg);
      }
      call(ctx, 'addAnimated', function (t) { for (var ni = 0; ni < nat.length; ni++) nat[ni].update(ctx.camera, t); });
    }

    /* ---------- golden pollen drifting around the player (camera-relative, wraps) */
    var moteTex = moteCanvas();
    if (moteTex) {
      var mt = keep(new T.CanvasTexture(moteTex)), n = 220, R = 2000, D = 2 * R, pos = new Float32Array(n * 3), col = new Float32Array(n * 3);
      var cols = [0xfff2b8, 0xffd96b, 0xffffff, 0xffe9a0], c = new T.Color(), prand = prng(9090);
      for (i = 0; i < n; i++) {
        pos[i * 3] = (prand() - 0.5) * D; pos[i * 3 + 1] = (prand() - 0.5) * D; pos[i * 3 + 2] = (prand() - 0.5) * D;
        c.set(cols[i % cols.length]); col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
      }
      var pg = keep(new T.BufferGeometry());
      pg.setAttribute('position', new T.BufferAttribute(pos, 3)); pg.setAttribute('color', new T.BufferAttribute(col, 3));
      var pm = keep(new T.PointsMaterial({ size: 30, map: mt, vertexColors: true, transparent: true, opacity: 0.8, depthWrite: false, blending: T.AdditiveBlending, sizeAttenuation: true, fog: false }));
      var pts = new T.Points(pg, pm); pts.frustumCulled = false; call(ctx, 'add', pts);
      var origin = { x: 0, y: 0, z: 0 };
      call(ctx, 'addAnimated', function (t, dt) {
        var cp = ctx.camera ? ctx.camera.position : origin; dt = dt || 0.016;
        for (var j = 0; j < n; j++) {
          var q = j * 3;
          pos[q] += Math.sin(t * 0.4 + j) * 26 * dt; pos[q + 1] += (10 + (j % 5) * 4) * dt; pos[q + 2] += Math.cos(t * 0.35 + j * 1.3) * 26 * dt;
          pos[q] = cp.x + ((pos[q] - cp.x + R) % D + D) % D - R;
          pos[q + 1] = cp.y + ((pos[q + 1] - cp.y + R) % D + D) % D - R;
          pos[q + 2] = cp.z + ((pos[q + 2] - cp.z + R) % D + D) % D - R;
        }
        pg.attributes.position.needsUpdate = true;
      });
    }

    return function () {
      if (undo) undo();
      for (var a = 0; a < nat.length; a++) { try { nat[a].dispose(); } catch (e) {} }
      nat.length = 0;
      for (var q = 0; q < disposables.length; q++) { try { disposables[q].dispose(); } catch (e) {} }
      disposables.length = 0;
    };
  }

  (window.ThemePack = window.ThemePack || []).push({ id: 'skyhold', name: 'Skyhold Kingdom', apply: themeSkyhold });
})();
