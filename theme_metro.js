/* NEON METROPOLIS - night megacity. Built only from CC0 assets:
   Kenney City Kit Commercial + Industrial (CC0 1.0), Neon Signs Pack (CC0 per library brief), Poly Haven urban props (CC0 1.0).
   Models live in nature/pack_metro.js and are drawn through NatureKit (instanced, chunk-culled, no shadows).
   Skyscraper canyons sit well beside (lateral >= ~2500 units) and below the run; neon signs glow on the walls. */
(function () {
  'use strict';
  var T = THREE, PI = Math.PI;

  function call(ctx, name) {
    var a = Array.prototype.slice.call(arguments, 2);
    try { if (ctx && typeof ctx[name] === 'function') return ctx[name].apply(ctx, a); } catch (e) {}
  }
  function setProp(o, k, v) { try { if (o) o[k] = v; } catch (e) {} }
  function setHex(o, h) { try { if (o && o.color) o.color.setHex(h); } catch (e) {} }
  function cv(w, h) {
    try { var c = document.createElement('canvas'); c.width = w; c.height = h; var g = c.getContext('2d'); return g ? { c: c, g: g } : null; } catch (e) { return null; }
  }
  function courseDir(ctx) {
    var p = ctx.path, a = p[0].p, b = p[p.length - 1].p, x = b[0] - a[0], z = b[2] - a[2], l = Math.sqrt(x * x + z * z) || 1;
    return [x / l, 0, z / l];
  }
  function hashXZ(x, z) { var s = Math.sin(x * 0.0137 + z * 0.0291) * 43758.5453; return s - Math.floor(s); }

  /* ramp surface: wet near-black asphalt with magenta/cyan lane grid; emissive map carries the neon lines */
  function rampTextures() {
    var W = 256, col = cv(W, W), em = cv(W, W), i;
    if (!col || !em) return null;
    col.g.fillStyle = '#17142a'; col.g.fillRect(0, 0, W, W);
    em.g.fillStyle = '#000'; em.g.fillRect(0, 0, W, W);
    for (i = 0; i < 4; i++) {
      var y = i * 64 + 32;
      col.g.fillStyle = 'rgba(255,79,216,0.35)'; col.g.fillRect(0, y - 2, W, 4);
      em.g.fillStyle = 'rgba(255,79,216,0.9)'; em.g.fillRect(0, y - 2, W, 4);
    }
    for (i = 0; i < 4; i++) {
      var x = i * 64 + 32;
      col.g.fillStyle = 'rgba(57,243,255,0.22)'; col.g.fillRect(x - 1, 0, 2, W);
      em.g.fillStyle = 'rgba(57,243,255,0.6)'; em.g.fillRect(x - 1, 0, 2, W);
    }
    /* dashed centre stripe */
    for (i = 0; i < 8; i++) { col.g.fillStyle = 'rgba(230,250,255,0.5)'; col.g.fillRect(124, i * 32 + 4, 8, 16); em.g.fillStyle = 'rgba(230,250,255,0.9)'; em.g.fillRect(124, i * 32 + 4, 8, 16); }
    return { col: col.c, em: em.c };
  }
  /* soft neon haze band for the horizon (additive, drifts with the run) */
  function hazeTexture() {
    var o = cv(256, 64); if (!o) return null; var g = o.g, gr = g.createLinearGradient(0, 0, 256, 0);
    gr.addColorStop(0, 'rgba(255,79,216,0)'); gr.addColorStop(0.3, 'rgba(255,79,216,0.55)'); gr.addColorStop(0.55, 'rgba(57,243,255,0.5)'); gr.addColorStop(1, 'rgba(57,243,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 256, 64);
    var v = g.createLinearGradient(0, 0, 0, 64); v.addColorStop(0, 'rgba(0,0,0,1)'); v.addColorStop(0.5, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,1)');
    g.globalCompositeOperation = 'destination-out'; g.fillStyle = v; g.fillRect(0, 0, 256, 64); g.globalCompositeOperation = 'source-over';
    return o.c;
  }

  function themeMetro(ctx) {
    var rnd = ctx.rnd || Math.random, undo = null, disposables = [], nat = [], k;
    function keep(o) { disposables.push(o); return o; }
    var rt = rampTextures();

    /* ---------- look: night, magenta haze, cyan rim, bloom */
    call(ctx, 'setSky', [0.012, 0.01, 0.04], [0.12, 0.03, 0.17], [0.02, 0.07, 0.11], 1.1);
    call(ctx, 'setEnv', 1.2);
    call(ctx, 'setLights', { hemi: 1.5, sun: 1.1, sunColor: 0xff7ad9, hemiSky: 0x6f4bff, hemiGround: 0x0c3a4a });
    call(ctx, 'setTone', 1.0, 'aces');
    call(ctx, 'recolorRamps', [0x2a2740, 0x1e2b48, 0x3b1d4a], 0.9, 1.3);
    call(ctx, 'rimColor', 0x39f3ff);
    try { if (ctx.rimMat) { if (ctx.rimMat.emissive) { ctx.rimMat.emissive.setHex(0x39f3ff); ctx.rimMat.emissiveIntensity = 2.6; } else if (ctx.rimMat.color) ctx.rimMat.color.multiplyScalar(2.2); } } catch (e) {}
    call(ctx, 'streakColor', 0xff4fd8);
    call(ctx, 'setHud', { font: '"Trebuchet MS","Segoe UI","Helvetica Neue",sans-serif', accent: '#39f3ff', accent2: '#ff4fd8', text: '#f6eaff' });
    call(ctx, 'setPost', { bloom: 1.35, bloomThreshold: 0.66, saturation: 1.2, contrast: 1.1, exposure: 1.0, tint: [1.03, 0.98, 1.08], lift: [0.02, 0.0, 0.03], vignette: 0.4, grain: 0.02, aberration: 0.004, distortion: 0.0, speedBlur: 0.35, rays: 0.15 });
    call(ctx, 'setGodRays', 0.15, [1.0, 0.5, 0.9]);
    call(ctx, 'setPixelation', 1);
    setProp(ctx.fog, 'near', 2800); setProp(ctx.fog, 'far', 30000);
    if (ctx.islands) ctx.islands.visible = false;   /* NatureKit skyline replaces the stock islands */
    if (ctx.clouds) ctx.clouds.visible = false;

    /* ---------- wet reflective neon ramp */
    var rm = ctx.rampMat;
    if (rt) {
      var et = keep(new T.CanvasTexture(rt.em));
      et.wrapS = et.wrapT = T.RepeatWrapping; et.anisotropy = 4;
      call(ctx, 'setRampMaps', { map: rt.col, normalScale: [1, 1] });
      if (rm) {
        try { if (rm.map) { if (rm.map.repeat) { et.repeat.copy(rm.map.repeat); et.offset.copy(rm.map.offset); } } rm.emissiveMap = et; if (rm.emissive) rm.emissive.setHex(0xffffff); rm.emissiveIntensity = 1.6; rm.needsUpdate = true; } catch (e) {}
        undo = function () { try { rm.emissiveMap = null; rm.needsUpdate = true; } catch (e) {} };
      }
    }
    setProp(rm, 'roughness', 0.14); setProp(rm, 'metalness', 0.2); setProp(rm, 'envMapIntensity', 1.8);
    setProp(rm, 'clearcoat', 1); setProp(rm, 'clearcoatRoughness', 0.03);
    call(ctx, 'setRampFx', { macro: 0.15, wear: 0.2, detail: 0.3, scale: 1.0, wet: 0.6, wetColor: [0.25, 0.35, 0.6], dust: 0, clearcoat: 1, clearcoatRoughness: 0.03, iridescence: 0.2, sheen: 0.2, sheenColor: [0.9, 0.4, 1.0] });
    var sl = ctx.slabMat; if (sl) { setHex(sl, 0x120e24); setProp(sl, 'roughness', 0.3); setProp(sl, 'metalness', 0.5); }
    call(ctx, 'addAnimated', function (t) { if (rm && rm.emissiveMap) rm.emissiveIntensity = 1.6 + Math.sin(t * 2.1) * 0.25 + Math.sin(t * 5.7) * 0.08; });

    /* ---------- real CC0 city via NatureKit (nature/pack_metro.js) */
    var AR = ctx.path;
    if (window.NatureKit && window.NaturePacks && NaturePacks.metro && AR && AR.length > 4) {
      var cd = courseDir(ctx), GLOW = new T.Color(1.25, 1.25, 1.3);
      var coolPal = { colormap: 0x2c3a5c }, magPal = { colormap: 0x4a2a5e }, midPal = { colormap: 0x3a3450 };
      var towers = ['metro_skyscraper-b', 'metro_skyscraper-c', 'metro_skyscraper-d', 'metro_skyscraper-e'];
      var signPal = { Club: 0xff2bd6, Open_Chunky: 0x39f3ff, Beer: 0xffb347, Food: 0xff5f5f, Gunshop: 0xff3b8a, Shop: 0x7dffb0, Cash: 0x9dfff0 };
      var rollPal = { rollershutter_window_01: 0x5d6376, rollershutter_window_01_graffiti: 0x8a4fa0, cement_bag: 0xc2b48f };
      var yBelow = function (d) { return function (x, z, pt) { return pt.p[1] - d; }; };
      /* lateral limits: every item keeps its footprint at >= ~2500 units from the centre line (tall towers at 3800+) */
      nat.push(NatureKit.scatter(ctx, { path: AR, seed: 5101, chunks: 4, far: 30000, items: [
        { pack: 'metro', palette: coolPal, palKey: 'cool', ids: ['metro_skyscraper-a'], n: 22, h: [2000, 2800], lat: [3800, 7000], spread: 100, bias: 1.0, jitter: 0.2, sway: 0, tint: GLOW, y: yBelow(2200) },
        { pack: 'metro', palette: coolPal, palKey: 'cool', ids: towers, n: 40, h: [2600, 5000], lat: [3800, 7000], spread: 100, bias: 1.0, jitter: 0.2, sway: 0, tint: GLOW, y: yBelow(2200) },
        { pack: 'metro', palette: magPal, palKey: 'mag', ids: towers, n: 22, h: [2600, 5000], lat: [3800, 7000], spread: 100, bias: 1.0, jitter: 0.15, sway: 0, tint: GLOW, y: yBelow(2200) },
        /* low and mid blocks, chimneys, water towers along the streets */
        { pack: 'metro', palette: midPal, palKey: 'mid', ids: ['metro_lo_b', 'metro_lo_h', 'metro_h', 'metro_chimney_large', 'metro_water_tower'], n: 60, h: [500, 1200], lat: [3300, 5400], spread: 100, jitter: 0.2, sway: 0, tint: GLOW, y: yBelow(1800) },
        { pack: 'metro', palette: { colormap: 0x1d6f75 }, palKey: 'cont', ids: ['metro_shipping_container_a'], n: 25, h: [120, 200], lat: [2800, 4800], spread: 80, jitter: 0.1, sway: 0, y: yBelow(900) },
        { pack: 'metro', palette: { colormap: 0x5b6b7d }, palKey: 'tank', ids: ['metro_detail_tank_large'], n: 8, h: [350, 500], lat: [3300, 5000], spread: 80, jitter: 0.1, sway: 0, y: yBelow(1500) },
        /* far skyline on the horizon, under the haze */
        { pack: 'metro', palette: coolPal, palKey: 'cool', ids: towers, n: 40, h: [5500, 9000], lat: [6500, 13000], spread: 400, bias: 1.0, jitter: 0.2, sway: 0, tint: GLOW, y: yBelow(3000) },
        /* neon signs glowing on the canyon walls */
        { pack: 'metro', palette: signPal, palKey: 'signs', ids: ['metro_sign_club', 'metro_sign_open_chunky', 'metro_sign_beer', 'metro_sign_food', 'metro_sign_gunshop', 'metro_sign_shop', 'metro_sign_cash'], n: 60, h: [200, 280], lat: [3300, 6000], spread: 120, jitter: 0, sway: 0, tint: new T.Color(1.6, 1.6, 1.6),
          y: function (x, z, pt) { return pt.p[1] - 600 + hashXZ(x, z) * 600; } },
        /* rooftop and street props on the mid-rises */
        { pack: 'metro', palette: rollPal, palKey: 'roll', ids: ['metro_rollershutter'], n: 20, h: [70, 110], lat: [2900, 4600], spread: 100, jitter: 0.1, sway: 0, y: yBelow(1600) },
        { pack: 'metro', palette: rollPal, palKey: 'roll', ids: ['metro_cement'], n: 30, h: [14, 22], lat: [2800, 4500], spread: 100, jitter: 0.1, sway: 0, y: yBelow(1300) }
      ] }));
      call(ctx, 'addAnimated', function (t) { for (var ni = 0; ni < nat.length; ni++) nat[ni].update(ctx.camera, t); });

      /* horizon haze: two additive neon bands that follow the camera */
      var hz = hazeTexture();
      if (hz) {
        var ht = keep(new T.CanvasTexture(hz)), hg = keep(new T.PlaneGeometry(1, 1)), haze = [];
        ht.wrapS = ht.wrapT = T.RepeatWrapping;
        for (k = 0; k < 2; k++) {
          var hm = keep(new T.MeshBasicMaterial({ map: ht, transparent: true, opacity: 0.35, blending: T.AdditiveBlending, depthWrite: false, fog: false, side: T.DoubleSide }));
          var hmesh = new T.Mesh(hg, hm); hmesh.scale.set(52000, 9000, 1); hmesh.renderOrder = -4; hmesh.frustumCulled = false; call(ctx, 'add', hmesh);
          haze.push({ m: hmesh, y: -1500 + k * 2200, tx: ht, sp: 0.004 + k * 0.002 });
        }
        call(ctx, 'addAnimated', function (t) {
          var cp = ctx.camera ? ctx.camera.position : null; if (!cp) return;
          for (var q = 0; q < haze.length; q++) { var o = haze[q]; o.tx.offset.x = (t * o.sp) % 1; o.m.position.set(cp.x + cd[0] * 20000, cp.y + o.y, cp.z + cd[2] * 20000); o.m.lookAt(cp.x, o.m.position.y, cp.z); }
        });
      }
    }

    return function () {
      if (undo) undo();
      for (var n = 0; n < nat.length; n++) { try { nat[n].dispose(); } catch (e) {} }
      nat.length = 0;
      for (var q = 0; q < disposables.length; q++) { try { disposables[q].dispose(); } catch (e) {} }
      disposables.length = 0;
    };
  }

  (window.ThemePack = window.ThemePack || []).push({ id: 'metro', name: 'Neon Metropolis', apply: themeMetro });
})();
