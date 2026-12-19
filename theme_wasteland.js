/* DUST WASTELAND - post-apocalyptic orange dust storm. Built only from CC0 assets:
   Kenney Survival Kit (tents, barrels, chests, campfire, metal shelters, rocks),
   Kenney City Kit Industrial (chimneys, tanks, containers, water tower, windmill, blocks),
   Quaternius Ultimate Nature Pack (dead trees, stumps, rocks). Models live in nature/pack_wasteland.js,
   drawn through NatureKit. Everything is lateral (>= 2500 units off the centre line) and sits far below the run. */
(function () {
  'use strict';
  var T = THREE, PI = Math.PI;

  function call(ctx, name) {
    var a = Array.prototype.slice.call(arguments, 2);
    try { if (ctx && typeof ctx[name] === 'function') return ctx[name].apply(ctx, a); } catch (e) {}
  }
  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function cv(w, h) {
    try { var c = document.createElement('canvas'); c.width = w; c.height = h; var g = c.getContext('2d'); return g ? { c: c, g: g, w: w, h: h } : null; } catch (e) { return null; }
  }
  function tex(o, rx, ry) {
    var t = new T.Texture(o.c || o);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    if (rx) t.repeat.set(rx, ry || rx);
    if (T.SRGBColorSpace) t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 4; t.needsUpdate = true;
    return t;
  }
  function setProp(o, k, v) { try { if (o) o[k] = v; } catch (e) {} }
  function setHex(o, h) { try { if (o && o.color) o.color.setHex(h); } catch (e) {} }
  function hashU(x, z) { var s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return s - Math.floor(s); }
  function courseDir(ctx) {
    var p = ctx.path, a = p[0].p, b = p[p.length - 1].p, x = b[0] - a[0], z = b[2] - a[2], l = Math.sqrt(x * x + z * z) || 1;
    return [x / l, 0, z / l];
  }

  /* soft round sprite for dust motes */
  function softTex() {
    var o = cv(128, 128); if (!o) return null; var g = o.g, rnd = prng(606), i;
    var rg = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    rg.addColorStop(0, 'rgba(255,255,255,1)'); rg.addColorStop(0.45, 'rgba(255,255,255,0.5)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = rg; g.fillRect(0, 0, 128, 128);
    for (i = 0; i < 8; i++) {
      var x = 20 + rnd() * 88, y = 20 + rnd() * 88, r = 10 + rnd() * 18, q = g.createRadialGradient(x, y, 0, x, y, r);
      q.addColorStop(0, 'rgba(255,255,255,0.35)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128);
    }
    return o;
  }
  /* warm dust banks / storm clouds: soft blobs, edges faded out */
  function dustTex(seed) {
    var o = cv(256, 256); if (!o) return null; var g = o.g, rnd = prng(seed), i;
    for (i = 0; i < 26; i++) {
      var x = 128 + (rnd() - 0.5) * 120, y = 128 + (rnd() - 0.5) * 120, r = 26 + rnd() * 64, h = 22 + rnd() * 26;
      var rg = g.createRadialGradient(x, y, 0, x, y, r);
      rg.addColorStop(0, 'hsla(' + h + ',80%,62%,0.26)'); rg.addColorStop(1, 'hsla(' + h + ',80%,50%,0)');
      g.fillStyle = rg; g.fillRect(0, 0, 256, 256);
    }
    var m = g.createRadialGradient(128, 128, 20, 128, 128, 128); m.addColorStop(0, 'rgba(0,0,0,0)'); m.addColorStop(1, 'rgba(0,0,0,1)');
    g.globalCompositeOperation = 'destination-out'; g.fillStyle = m; g.fillRect(0, 0, 256, 256); g.globalCompositeOperation = 'source-over';
    return o;
  }
  /* hazy sun disc */
  function sunTex() {
    var o = cv(256, 256); if (!o) return null; var g = o.g, rg = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    rg.addColorStop(0, 'rgba(255,246,222,1)'); rg.addColorStop(0.12, 'rgba(255,214,150,0.95)'); rg.addColorStop(0.4, 'rgba(255,150,80,0.35)'); rg.addColorStop(1, 'rgba(255,120,50,0)');
    g.fillStyle = rg; g.fillRect(0, 0, 256, 256);
    return o;
  }
  /* rust-and-dust ramp surface: sandy base, rust blotches, hairline cracks */
  function rampTexture() {
    var W = 256, H = 256, o = cv(W, H); if (!o) return null; var g = o.g, rnd = prng(77), i, k;
    var gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#c98a55'); gr.addColorStop(1, '#a95d34');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    for (i = 0; i < 70; i++) {
      var x = rnd() * W, y = rnd() * H, r = 12 + rnd() * 40, rg = g.createRadialGradient(x, y, 0, x, y, r);
      var c = rnd() < 0.5 ? '120,50,20' : '235,180,120';
      rg.addColorStop(0, 'rgba(' + c + ',0.22)'); rg.addColorStop(1, 'rgba(' + c + ',0)');
      g.fillStyle = rg; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    g.strokeStyle = 'rgba(60,28,14,0.55)'; g.lineWidth = 1.2;
    for (k = 0; k < 14; k++) {
      var cx = rnd() * W, cy = rnd() * H; g.beginPath(); g.moveTo(cx, cy);
      for (i = 0; i < 6; i++) { cx += (rnd() - 0.5) * 36; cy += 8 + rnd() * 14; g.lineTo(cx, cy); }
      g.stroke();
    }
    return o;
  }

  function themeWasteland(ctx) {
    var rnd = ctx.rnd || Math.random, disposables = [], nat = [], undo = null, k;
    function keep(o) { disposables.push(o); return o; }
    var rm = ctx.rampMat, cd = courseDir(ctx), ORIGIN = { x: 0, y: 0, z: 0 };

    /* ---------- look: hazy orange dust storm under a low sun */
    call(ctx, 'setSky', [0.34, 0.16, 0.07], [0.92, 0.50, 0.20], [0.40, 0.19, 0.08], 1.1);
    call(ctx, 'setEnv', 1.1);
    call(ctx, 'setLights', { hemi: 0.95, sun: 1.1, sunColor: 0xffc27a, hemiSky: 0xffa463, hemiGround: 0x5a2c16 });
    call(ctx, 'setTone', 1.02, 'aces');
    call(ctx, 'recolorRamps', [0xc98a55, 0xb0643a, 0xe0a870], 0.85, 1.2);
    call(ctx, 'rimColor', 0xffa54a);
    call(ctx, 'streakColor', 0xffc890);
    call(ctx, 'setHud', { font: '"Trebuchet MS","Segoe UI","Helvetica Neue",sans-serif', accent: '#ffb347', accent2: '#ff6a3d', text: '#fff4e6' });
    call(ctx, 'setPost', { bloom: 0.5, bloomThreshold: 0.8, saturation: 1.1, contrast: 1.08, exposure: 1.02, tint: [1.04, 0.98, 0.9], lift: [0.03, 0.012, 0.0], vignette: 0.42, grain: 0.035, aberration: 0.0, distortion: 0.0, speedBlur: 0.3, rays: 0.3 });
    call(ctx, 'setGodRays', 0.3, [1.0, 0.72, 0.42]);
    call(ctx, 'setPixelation', 1);
    setProp(ctx.fog, 'near', 2400); setProp(ctx.fog, 'far', 26000);

    /* ---------- ramp: cracked rust-dust surface */
    var rt = rampTexture(), prevMap = rm ? rm.map : null;
    if (rt && rm) {
      var rtex = keep(new T.CanvasTexture(rt.c));
      rtex.wrapS = rtex.wrapT = T.RepeatWrapping; rtex.colorSpace = T.SRGBColorSpace; rtex.anisotropy = 4; rtex.needsUpdate = true;
      call(ctx, 'setRampMaps', { map: rtex });
      undo = function () { try { rm.map = prevMap; rm.needsUpdate = true; } catch (e) {} };
    }
    setProp(rm, 'roughness', 0.62); setProp(rm, 'metalness', 0.08); setProp(rm, 'envMapIntensity', 1.0);
    call(ctx, 'setRampFx', { macro: 0.35, wear: 0.45, detail: 0.5, scale: 1.0, wet: 0, wetColor: [0, 0, 0], dust: 0.6, clearcoat: 0.2, clearcoatRoughness: 0.5, iridescence: 0, sheen: 0.15, sheenColor: [1.0, 0.6, 0.3] });
    var sl = ctx.slabMat; if (sl) { setHex(sl, 0x4a2e1c); setProp(sl, 'roughness', 0.85); setProp(sl, 'metalness', 0.1); }

    /* ---------- sky: dust-cloud banks in place of the stock clouds, hazy sun, no stock islands */
    var dt = [dustTex(31), dustTex(32), dustTex(33)], dm = [];
    for (k = 0; k < 3; k++) if (dt[k]) dm.push(keep(new T.MeshBasicMaterial({ map: keep(tex(dt[k])), color: 0xffa860, transparent: true, opacity: 0.3, depthWrite: false, fog: true, side: T.DoubleSide })));
    var cplane = keep(new T.PlaneGeometry(1, 1));
    if (dm.length) call(ctx, 'replaceClouds', function (THREE_, r) {
      var g = new THREE_.Group(), m = dm[(r() * dm.length) | 0], s = 900 + r() * 1600;
      for (var j = 0; j < 3; j++) { var p = new THREE_.Mesh(cplane, m); p.scale.set(s, s * (0.5 + r() * 0.4), 1); p.rotation.set((r() - 0.5) * 0.3, j * 1.05 + r() * 0.4, 0); p.position.set((r() - 0.5) * s * 0.3, (r() - 0.5) * s * 0.15, (r() - 0.5) * s * 0.3); g.add(p); }
      return g;
    }); else if (ctx.clouds) ctx.clouds.visible = false;
    if (ctx.islands) ctx.islands.visible = false;

    function skyPlane(mat, w, h, dir, dist) {
      var m = new T.Mesh(new T.PlaneGeometry(w, h), mat); m.frustumCulled = false; m.renderOrder = -5; call(ctx, 'add', m);
      var d = new T.Vector3(dir[0], dir[1], dir[2]).normalize();
      call(ctx, 'addAnimated', function () { if (!ctx.camera) return; m.position.copy(ctx.camera.position).addScaledVector(d, dist); m.lookAt(ctx.camera.position); });
      return m;
    }
    var st = sunTex();
    if (st) {
      var sunMat = keep(new T.MeshBasicMaterial({ map: keep(tex(st)), color: 0xffd6a0, transparent: true, opacity: 0.85, blending: T.AdditiveBlending, fog: false, depthWrite: false }));
      skyPlane(sunMat, 9000, 9000, [cd[0] * 0.55 - cd[2] * 0.35, 0.2, cd[2] * 0.55 + cd[0] * 0.35], 24000);
    }

    /* ---------- drifting dust motes, camera-relative, pushed along the wind (the course direction) */
    var mote = softTex();
    (function (n, R) {
      var pos = new Float32Array(n * 3), col = new Float32Array(n * 3), cols = [0xffb36b, 0xe08a4a, 0xffd49a, 0xc46a3a], i;
      for (i = 0; i < n; i++) {
        pos[i * 3] = (rnd() - 0.5) * 2 * R; pos[i * 3 + 1] = (rnd() - 0.5) * 2 * R; pos[i * 3 + 2] = (rnd() - 0.5) * 2 * R;
        var c = new T.Color(cols[i % cols.length]); col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
      }
      var g = keep(new T.BufferGeometry()); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('color', new T.BufferAttribute(col, 3));
      var pm = keep(new T.PointsMaterial({ size: 34, map: mote ? keep(tex(mote)) : null, vertexColors: true, transparent: true, opacity: 0.55, depthWrite: false, sizeAttenuation: true, fog: false }));
      var pts = new T.Points(g, pm); pts.frustumCulled = false; call(ctx, 'add', pts);
      var D = 2 * R;
      call(ctx, 'addAnimated', function (t, dt2) {
        var cp = ctx.camera ? ctx.camera.position : ORIGIN; dt2 = dt2 || 0.016;
        for (var j = 0; j < n; j++) {
          var q = j * 3, sp = (60 + (j % 5) * 14) * dt2;
          pos[q] += cd[0] * sp + Math.sin(t * 0.7 + j) * 20 * dt2; pos[q + 1] += (-6 + Math.sin(t * 0.4 + j * 0.7) * 10) * dt2; pos[q + 2] += cd[2] * sp + Math.cos(t * 0.6 + j * 1.3) * 20 * dt2;
          pos[q] = cp.x + ((pos[q] - cp.x + R) % D + D) % D - R; pos[q + 1] = cp.y + ((pos[q + 1] - cp.y + R) % D + D) % D - R; pos[q + 2] = cp.z + ((pos[q + 2] - cp.z + R) % D + D) % D - R;
        }
        g.attributes.position.needsUpdate = true;
      });
    })(220, 2200);

    /* ---------- low dust banks on the horizon, scrolling with the wind */
    var hz = dustTex(41), haze = [];
    if (hz) {
      var hg = keep(new T.PlaneGeometry(1, 1));
      for (k = 0; k < 3; k++) {
        var htx = keep(tex(hz)); htx.repeat.set(3, 1);
        var hm = keep(new T.MeshBasicMaterial({ map: htx, color: new T.Color(1.0, 0.7, 0.45), transparent: true, opacity: 0.16, depthWrite: false, fog: false, side: T.DoubleSide }));
        var mesh = new T.Mesh(hg, hm); mesh.scale.set(50000, 2400, 1); mesh.renderOrder = -4; mesh.frustumCulled = false; call(ctx, 'add', mesh);
        haze.push({ m: mesh, tx: htx, y: -500 + k * 480, sp: 0.004 + k * 0.0015 });
      }
      call(ctx, 'addAnimated', function (t) {
        var cp = ctx.camera ? ctx.camera.position : null; if (!cp) return;
        for (var q = 0; q < haze.length; q++) { var o = haze[q]; o.tx.offset.x = (t * o.sp) % 1; o.m.position.set(cp.x + cd[0] * 20000, cp.y + o.y - 2500, cp.z + cd[2] * 20000); o.m.lookAt(cp.x, o.m.position.y, cp.z); }
      });
    }

    /* ---------- real CC0 models via NatureKit: everything lateral (>= 2500 off the centre line) and far below the run */
    if (window.NatureKit && window.NaturePacks && NaturePacks.wasteland && ctx.path && ctx.path.length > 4) {
      var PAL_RUST = { colormap: [0.56, 0.32, 0.2], 'colormap-specular': [0.12, 0.08, 0.06] };
      var PAL_CANVAS = { colormap: [0.82, 0.68, 0.48], 'colormap-specular': [0.2, 0.16, 0.12] };
      var PAL_STEEL = { colormap: [0.42, 0.36, 0.32], 'colormap-specular': [0.1, 0.09, 0.08] };
      var PAL_SAND = { colormap: [0.72, 0.5, 0.33], 'colormap-specular': [0.14, 0.1, 0.07] };
      var DUST = 0xffe2c0;
      /* ground level sits far under the track; hashU keeps the layout deterministic per spot */
      var floorY = function (d, s) { return function (x, z, pt) { return pt.p[1] - d - hashU(x, z) * s; }; };
      var items = [
        /* camp tents and canvas shelters */
        { pack: 'wasteland', ids: ['wl_tent', 'wl_tent_half'], n: 36, h: [160, 240], lat: [3200, 7500], bias: 1.2, spread: 400, tilt: 0.05, jitter: 0.2, tint: DUST, palette: PAL_CANVAS, palKey: 'wl_canvas', y: floorY(2400, 300) },
        /* barrels, crates, campfire pits and chests */
        { pack: 'wasteland', ids: ['wl_barrel', 'wl_barrel_open', 'wl_chest', 'wl_box_large', 'wl_campfire'], n: 110, h: [70, 130], lat: [3200, 6000], bias: 1.3, spread: 400, tilt: 0.1, jitter: 0.25, tint: DUST, palette: PAL_RUST, palKey: 'wl_rust', y: floorY(2400, 300) },
        /* corrugated metal shelters and wall panels */
        { pack: 'wasteland', ids: ['wl_shelter_metal', 'wl_metal_wall'], n: 40, h: [300, 460], lat: [3400, 8000], bias: 1.2, spread: 400, tilt: 0.04, jitter: 0.2, tint: DUST, palette: PAL_STEEL, palKey: 'wl_steel', y: floorY(2400, 300) },
        /* rusted factory blocks, containers and tanks */
        { pack: 'wasteland', ids: ['wl_building_h', 'wl_building_k'], n: 30, h: [520, 760], lat: [4100, 9000], bias: 1.3, spread: 400, tilt: 0.03, jitter: 0.3, tint: DUST, palette: PAL_STEEL, palKey: 'wl_steel', y: floorY(2400, 300) },
        /* shipping containers and storage tanks */
        { pack: 'wasteland', ids: ['wl_container_a', 'wl_container_b', 'wl_tank_large'], n: 40, h: [260, 400], lat: [3600, 8500], bias: 1.3, spread: 400, tilt: 0.05, jitter: 0.3, tint: DUST, palette: PAL_STEEL, palKey: 'wl_steel', y: floorY(2400, 300) },
        /* tall smokestacks, a water tower and a wind turbine on the horizon */
        { pack: 'wasteland', ids: ['wl_chimney_large', 'wl_chimney_medium', 'wl_water_tower', 'wl_windmill'], n: 30, h: [1100, 1800], lat: [3800, 9500], bias: 1.2, spread: 400, tilt: 0.02, jitter: 0.25, tint: DUST, palette: PAL_STEEL, palKey: 'wl_steel', y: floorY(2400, 300) },
        /* sandstone mesas and flat rock stacks, far below */
        { pack: 'wasteland', ids: ['wl_rock_a', 'wl_rock_b', 'wl_rock_sand_a', 'wl_rock_sand_c'], n: 70, h: [300, 600], lat: [3800, 8500], bias: 1.2, spread: 400, tilt: 0.05, jitter: 0.2, tint: DUST, palette: PAL_SAND, palKey: 'wl_sand', y: floorY(2600, 1400) },
        /* grey boulders */
        { pack: 'wasteland', ids: ['wl_rock_q1', 'wl_rock_q4', 'wl_rock_q6'], n: 80, h: [260, 620], lat: [3600, 7000], bias: 1.3, spread: 400, tilt: 0.1, jitter: 0.2, tint: DUST, y: floorY(2400, 300) },
        /* dead trees and stumps */
        { pack: 'wasteland', ids: ['wl_birch_dead', 'wl_common_dead', 'wl_willow_dead', 'wl_willow_dead2'], n: 40, h: [420, 800], lat: [3600, 7000], bias: 1.3, spread: 400, tilt: 0.08, jitter: 0.25, tint: DUST, y: floorY(2400, 300) },
        /* tree stumps: wide for their height, so kept small and further out */
        { pack: 'wasteland', ids: ['wl_stump'], n: 12, h: [250, 400], lat: [3600, 8000], bias: 1.3, spread: 400, tilt: 0.05, jitter: 0.25, tint: DUST, y: floorY(2400, 300) }
      ];
      nat.push(NatureKit.scatter(ctx, { path: ctx.path, seed: 4417, chunks: 4, far: 15000, items: items }));
      call(ctx, 'addAnimated', function (t) { for (var ni = 0; ni < nat.length; ni++) nat[ni].update(ctx.camera, t); });
    }

    return function () {
      if (undo) undo();
      for (var ni = 0; ni < nat.length; ni++) { try { nat[ni].dispose(); } catch (e) {} }
      nat.length = 0;
      for (var q = 0; q < disposables.length; q++) { try { disposables[q].dispose(); } catch (e) {} }
      disposables.length = 0;
    };
  }

  (window.ThemePack = window.ThemePack || []).push({ id: 'wasteland', name: 'Dust Wasteland', apply: themeWasteland });
})();
