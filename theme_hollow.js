/* HAUNTED HOLLOW - moonlit foggy graveyard valley. Built only from CC0 assets:
   Kenney Graveyard Kit (tombstones, crypts, iron fences, dead pines, pumpkins, lanterns) and
   Asset Quest Free Mushroom Pack (fungus clusters). Models live in nature/pack_hollow.js, drawn through NatureKit.
   Everything sits at least 2500 units sideways from the course centre line (see LAT_MIN). No shadows. */
(function () {
  'use strict';
  var T = THREE, PI = Math.PI, LAT_MIN = 3000;

  function call(ctx, name) {
    var a = Array.prototype.slice.call(arguments, 2);
    try { if (ctx && typeof ctx[name] === 'function') return ctx[name].apply(ctx, a); } catch (e) {}
  }
  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function cv(w, h) {
    try { var c = document.createElement('canvas'); c.width = w; c.height = h; var g = c.getContext('2d'); return g ? { c: c, g: g, w: w, h: h } : null; } catch (e) { return null; }
  }
  function tex(src, rx, ry) {
    var t = new T.Texture(src.c || src);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    if (rx) t.repeat.set(rx, ry || rx);
    if (T.SRGBColorSpace) t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 4; t.needsUpdate = true;
    return t;
  }
  function setProp(o, k, v) { try { if (o) o[k] = v; } catch (e) {} }
  function courseDir(ctx) {
    var p = ctx.path, a = p[0].p, b = p[p.length - 1].p, x = b[0] - a[0], z = b[2] - a[2], l = Math.sqrt(x * x + z * z) || 1;
    return [x / l, 0, z / l];
  }
  /* soft radial blob (wisps, moon glow, halo) - drawn on a canvas, no image files */
  function blobCanvas(rgb, soft) {
    var o = cv(128, 128); if (!o) return null;
    var g = o.g, rg = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    rg.addColorStop(0, 'rgba(' + rgb + ',1)'); rg.addColorStop(soft || 0.35, 'rgba(' + rgb + ',0.45)'); rg.addColorStop(1, 'rgba(' + rgb + ',0)');
    g.fillStyle = rg; g.fillRect(0, 0, 128, 128);
    return o;
  }
  /* moon disc: pale grey-blue with a few soft maria so it reads as a moon, not a flat dot */
  function moonCanvas() {
    var o = cv(256, 256); if (!o) return null;
    var g = o.g, rg = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    rg.addColorStop(0, 'rgba(255,255,250,1)'); rg.addColorStop(0.62, 'rgba(232,236,230,1)'); rg.addColorStop(0.9, 'rgba(200,214,210,0.5)'); rg.addColorStop(1, 'rgba(200,214,210,0)');
    g.fillStyle = rg; g.fillRect(0, 0, 256, 256);
    var r = prng(77), i;
    for (i = 0; i < 9; i++) {
      var x = 90 + r() * 80, y = 90 + r() * 80, s = 10 + r() * 22, m = g.createRadialGradient(x, y, 0, x, y, s);
      m.addColorStop(0, 'rgba(150,165,160,0.22)'); m.addColorStop(1, 'rgba(150,165,160,0)'); g.fillStyle = m; g.fillRect(0, 0, 256, 256);
    }
    return o;
  }
  /* mist band: horizontal fog streaks, wide and soft */
  function mistCanvas(seed) {
    var o = cv(512, 128); if (!o) return null;
    var g = o.g, r = prng(seed), i;
    for (i = 0; i < 22; i++) {
      var x = r() * 512, y = 40 + r() * 60, rx = 60 + r() * 120, ry = 14 + r() * 26;
      g.save(); g.translate(x, y); g.scale(1, ry / rx); var rg = g.createRadialGradient(0, 0, 0, 0, 0, rx);
      rg.addColorStop(0, 'rgba(170,230,190,0.5)'); rg.addColorStop(1, 'rgba(170,230,190,0)'); g.fillStyle = rg; g.beginPath(); g.arc(0, 0, rx, 0, PI * 2); g.fill(); g.restore();
    }
    return o;
  }
  /* ramp: flagstone grave slabs with moss and faint green seams */
  function rampCanvas() {
    var W = 256, H = 256, o = cv(W, H); if (!o) return null;
    var g = o.g, r = prng(909), x, y, i;
    g.fillStyle = '#4a4a5c'; g.fillRect(0, 0, W, H);
    for (y = 0; y < H; y += 64) for (x = 0; x < W; x += 64) {
      var v = 70 + r() * 30, sh = (r() - 0.5) * 12;
      g.fillStyle = 'rgb(' + (v + sh | 0) + ',' + (v + 8 + sh | 0) + ',' + (v + 14 + sh | 0) + ')'; g.fillRect(x + 3, y + 3, 58, 58);
    }
    for (i = 0; i < 70; i++) {
      var mx = r() * W, my = r() * H, ms = 6 + r() * 14, mg = g.createRadialGradient(mx, my, 0, mx, my, ms);
      mg.addColorStop(0, 'rgba(90,150,80,0.35)'); mg.addColorStop(1, 'rgba(90,150,80,0)'); g.fillStyle = mg; g.fillRect(mx - ms, my - ms, ms * 2, ms * 2);
    }
    return o;
  }

  function themeHollow(ctx) {
    var rnd = ctx.rnd || Math.random, disposables = [], nat = [], undo = null, k;
    function keep(o) { disposables.push(o); return o; }

    /* ---------- look: moonlit green-violet fog */
    call(ctx, 'setSky', [0.012, 0.016, 0.045], [0.10, 0.11, 0.20], [0.07, 0.19, 0.16], 0.7);
    call(ctx, 'setEnv', 1.1);
    call(ctx, 'setLights', { hemi: 1.5, sun: 1.3, sunColor: 0xcfe0ff, hemiSky: 0x7a6cc0, hemiGround: 0x1d3a2a });
    call(ctx, 'setTone', 1.0, 'aces');
    call(ctx, 'recolorRamps', [0x9aa39a, 0x7f7aa8, 0x8fb49a], 0.75, 1.1);
    call(ctx, 'rimColor', 0x9dff8a);
    call(ctx, 'streakColor', 0xc9ffb8);
    call(ctx, 'setHud', { font: '"Georgia","Palatino Linotype","Times New Roman",serif', accent: '#a6ff8a', accent2: '#c58bff', text: '#eefcea' });
    call(ctx, 'setPost', { bloom: 0.9, bloomThreshold: 0.8, saturation: 1.08, contrast: 1.1, exposure: 1.0, tint: [0.96, 1.02, 0.98], lift: [0.01, 0.02, 0.02], vignette: 0.55, grain: 0.03, aberration: 0.002, distortion: 0.01, speedBlur: 0.25, rays: 0.25 });
    call(ctx, 'setGodRays', 0.25, [0.7, 0.9, 0.8]);
    call(ctx, 'setPixelation', 1);
    setProp(ctx.fog, 'near', 2500); setProp(ctx.fog, 'far', 26000);

    /* ramp: cracked grave flagstones */
    var rc = rampCanvas(), rm = ctx.rampMat;
    if (rc) call(ctx, 'setRampMaps', { map: rc.c, normalScale: [0.6, 0.6] });
    setProp(rm, 'roughness', 0.7); setProp(rm, 'metalness', 0.05); setProp(rm, 'envMapIntensity', 0.8);
    call(ctx, 'setRampFx', { macro: 0.35, wear: 0.4, detail: 0.5, scale: 1.0, wet: 0.15, wetColor: [0.3, 0.5, 0.4], dust: 0.35 });
    var sl = ctx.slabMat; if (sl) { setProp(sl, 'roughness', 0.8); setProp(sl, 'metalness', 0.1); if (sl.color) sl.color.setHex(0x1c2030); }

    /* ---------- sky: pale moon with glow and a halo, both pinned to the sky ahead-left */
    var cd = courseDir(ctx), sx = -cd[2], sz = cd[0];
    if (ctx.clouds) ctx.clouds.visible = false;
    var moonC = moonCanvas(), glowC = blobCanvas('190,230,200', 0.3), haloC = blobCanvas('150,120,230', 0.25);
    var plane = keep(new T.PlaneGeometry(1, 1));
    function skyBillboard(canvas, size, dir, dist, opacity, blend, color) {
      if (!canvas) return;
      var mat = keep(new T.MeshBasicMaterial({ map: keep(tex(canvas)), transparent: true, opacity: opacity, depthWrite: false, fog: false, blending: blend, color: color || 0xffffff }));
      var m = new T.Mesh(plane, mat); m.scale.set(size, size, 1); m.frustumCulled = false; m.renderOrder = -4; call(ctx, 'add', m);
      var d = new T.Vector3(dir[0], dir[1], dir[2]).normalize();
      call(ctx, 'addAnimated', function () { if (!ctx.camera) return; m.position.copy(ctx.camera.position).addScaledVector(d, dist); m.lookAt(ctx.camera.position); });
    }
    var moonDir = [cd[0] * 0.45 + sx * 0.7, 0.42, cd[2] * 0.45 + sz * 0.7];
    skyBillboard(haloC, 9000, moonDir, 30000, 0.45, T.AdditiveBlending, new T.Color(0.8, 0.8, 1.0));
    skyBillboard(glowC, 5200, moonDir, 29000, 0.35, T.AdditiveBlending, new T.Color(0.7, 1.0, 0.85));
    skyBillboard(moonC, 2600, moonDir, 28500, 1.0, T.NormalBlending, new T.Color(0.95, 0.98, 1.0));

    /* ---------- mist banks: green-violet bands hugging the valley floor on both sides */
    var mC = mistCanvas(55), mistList = [];
    if (mC) {
      var mMat = keep(new T.MeshBasicMaterial({ map: keep(tex(mC, 2, 1)), transparent: true, opacity: 0.22, depthWrite: false, fog: true, blending: T.AdditiveBlending, color: new T.Color(0.6, 1.0, 0.8), side: T.DoubleSide }));
      for (k = 0; k < 4; k++) {
        var mesh = new T.Mesh(plane, mMat); mesh.scale.set(30000, 2600, 1); mesh.renderOrder = -3; mesh.frustumCulled = false; call(ctx, 'add', mesh);
        mistList.push({ m: mesh, side: k % 2 ? 1 : -1, y: -700 - k * 350, off: k * 0.23 });
      }
      call(ctx, 'addAnimated', function (t) {
        var cp = ctx.camera ? ctx.camera.position : null; if (!cp) return;
        for (var q = 0; q < mistList.length; q++) {
          var o = mistList[q]; o.m.position.set(cp.x + cd[0] * 16000 + sx * o.side * 7000, cp.y + o.y, cp.z + cd[2] * 16000 + sz * o.side * 7000);
          o.m.lookAt(cp.x, o.m.position.y, cp.z); o.m.material.map.offset.x = (t * 0.004 + o.off) % 1;
        }
      });
    }

    /* ---------- drifting wisps: camera-relative green/violet glows that wrap around the player */
    (function (n, R) {
      var pos = new Float32Array(n * 3), col = new Float32Array(n * 3), cols = [0xa6ff9a, 0xc9a6ff, 0x8af0ff, 0xffe39a], i;
      var wC = blobCanvas('255,255,255', 0.25), wTex = wC ? keep(tex(wC)) : null;
      for (i = 0; i < n; i++) {
        pos[i * 3] = (rnd() - 0.5) * 2 * R; pos[i * 3 + 1] = (rnd() - 0.5) * 2 * R; pos[i * 3 + 2] = (rnd() - 0.5) * 2 * R;
        var c = new T.Color(cols[i % cols.length]); col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
      }
      var g = keep(new T.BufferGeometry()); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('color', new T.BufferAttribute(col, 3));
      var pts = new T.Points(g, keep(new T.PointsMaterial({ size: 58, map: wTex, vertexColors: true, transparent: true, opacity: 0.8, blending: T.AdditiveBlending, depthWrite: false, sizeAttenuation: true, fog: false })));
      pts.frustumCulled = false; call(ctx, 'add', pts);
      var D = 2 * R;
      call(ctx, 'addAnimated', function (t, dt) {
        var cp = ctx.camera ? ctx.camera.position : null; if (!cp) return; dt = dt || 0.016;
        for (var j = 0; j < n; j++) {
          var q = j * 3;
          pos[q] += Math.sin(t * 0.4 + j) * 60 * dt; pos[q + 1] += Math.sin(t * 0.7 + j * 0.5) * 30 * dt; pos[q + 2] += Math.cos(t * 0.35 + j * 1.3) * 60 * dt;
          pos[q] = cp.x + ((pos[q] - cp.x + R) % D + D) % D - R; pos[q + 1] = cp.y + ((pos[q + 1] - cp.y + R) % D + D) % D - R; pos[q + 2] = cp.z + ((pos[q + 2] - cp.z + R) % D + D) % D - R;
        }
        g.attributes.position.needsUpdate = true;
      });
    })(220, 2600);

    /* ---------- real CC0 graveyard, crypts, dead trees, pumpkins, lanterns, fungi via NatureKit (pack_hollow.js) */
    var AR = ctx.path;
    if (window.NatureKit && window.NaturePacks && NaturePacks.hollow && AR && AR.length > 4) {
      var G = 'hollow', STONE = '#a9a6c4', WOOD = '#6b5a4e', IRON = '#2f3140', PUMP = '#ff9a3c', LANT = '#ffe39a', FUN = '#c98cff', FUN2 = '#7fe9d0';
      var TINT_DIM = new T.Color(0.85, 0.9, 0.95), TINT_GLOW = new T.Color(1.25, 1.2, 1.25);
      /* hY: cheap deterministic valley-floor wobble so the graves do not sit on one plane */
      var hY = function (x, z, a, b) { var f = Math.sin(x * 0.00731 + z * 0.00413) * 43758.5453; f -= Math.floor(f); return a + (b - a) * f; };
      var floor = function (x, z, pt) { return pt.p[1] - 1100 + hY(x, z, -250, 250); };
      var floorLow = function (x, z, pt) { return pt.p[1] - 1500 + hY(x, z, -300, 300); };
      var items = [
        /* tombstones and grave markers: the bulk of the valley */
        { pack: G, ids: ['g_gravestone-round', 'g_gravestone-cross-large', 'g_gravestone-broken', 'g_gravestone-decorative', 'g_gravestone-wide', 'g_cross'], n: 150, h: [520, 820], lat: [LAT_MIN, 7600], bias: 1.2, spread: 400, jitter: 0.14, sway: 0, palette: { colormap: STONE }, palKey: 'stone', tint: TINT_DIM, y: floor, tilt: 0.08 },
        /* crypts and obelisks, further out */
        { pack: G, ids: ['g_crypt-large', 'g_crypt-small', 'g_crypt-a', 'g_pillar-obelisk'], n: 30, h: [900, 1400], lat: [LAT_MIN + 400, 9000], bias: 1.1, spread: 400, jitter: 0.1, sway: 0, palette: { colormap: STONE }, palKey: 'stone2', tint: TINT_DIM, y: floorLow },
        /* iron fences as far boundary lines */
        { pack: G, ids: ['g_iron-fence', 'g_iron-fence-curve'], n: 26, h: [520, 760], lat: [LAT_MIN + 800, 6200], bias: 1.0, spread: 300, sway: 0, palette: { colormap: IRON }, palKey: 'iron', tint: TINT_DIM, y: floor },
        /* dead pines leaning over the valley */
        { pack: G, ids: ['g_pine-crooked', 'g_pine-fall-crooked', 'g_pine'], n: 70, h: [1900, 3400], lat: [LAT_MIN, 9500], bias: 1.0, spread: 400, jitter: 0.12, sway: 0.03, palette: { colormap: WOOD }, palKey: 'wood', tint: TINT_DIM, y: floorLow, tilt: 0.06 },
        /* carved pumpkins by the graves */
        { pack: G, ids: ['g_pumpkin', 'g_pumpkin-tall-carved'], n: 44, h: [240, 400], lat: [LAT_MIN, 4800], bias: 1.2, spread: 300, jitter: 0.08, sway: 0, palette: { colormap: PUMP }, palKey: 'pump', tint: TINT_GLOW, y: floor },
        /* lanterns and fire baskets glowing in the fog */
        { pack: G, ids: ['g_lantern-glass', 'g_fire-basket', 'g_column-large'], n: 36, h: [380, 640], lat: [LAT_MIN, 6200], bias: 1.1, spread: 300, sway: 0, palette: { colormap: LANT }, palKey: 'lant', tint: TINT_GLOW, y: floor },
        /* giant glowing fungi in the mist: violet caps and teal caps as two items (two palettes) */
        { pack: G, ids: ['m_Fly_Agaric_Group_1', 'm_Bay_Bolete_Group_1'], n: 22, h: [1400, 2600], lat: [LAT_MIN + 300, 9000], bias: 1.0, spread: 400, jitter: 0.12, sway: 0.01, palette: { Mushooms_MAT: FUN }, palKey: 'fun', tint: TINT_GLOW, y: floorLow },
        { pack: G, ids: ['m_Amethyst_Deceiver_Group_1', 'm_Inky_Cap_Group_1'], n: 20, h: [1300, 2200], lat: [LAT_MIN + 300, 8000], bias: 1.0, spread: 400, jitter: 0.12, sway: 0.01, palette: { Mushooms_MAT: FUN2 }, palKey: 'fun2', tint: TINT_GLOW, y: floorLow }
      ];
      nat.push(NatureKit.scatter(ctx, { path: AR, seed: 6661, chunks: 4, far: 26000, items: items }));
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

  (window.ThemePack = window.ThemePack || []).push({ id: 'hollow', name: 'Haunted Hollow', apply: themeHollow });
})();
