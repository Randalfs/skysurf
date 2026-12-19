/* MUSHROOM MOON - bioluminescent alien moon. Built only from CC0 assets:
   Asset Quest Free Mushroom Pack, Quaternius Ultimate Space Kit (planets, spiral/blob trees, rocks), Kenney Particle Pack (spore + star sprites).
   Models live in nature/pack_moon.js (+ nature/tex/moon_tex.jpg), drawn through NatureKit. */
(function () {
  'use strict';
  var T = THREE, PI = Math.PI;
  var SPORE_PNG = 'data:image/png;base64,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';
  var STAR_PNG = 'data:image/png;base64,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';

  function call(ctx, name) {
    var a = Array.prototype.slice.call(arguments, 2);
    try { if (ctx && typeof ctx[name] === 'function') return ctx[name].apply(ctx, a); } catch (e) {}
  }
  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function cv(w, h) {
    try { var c = document.createElement('canvas'); c.width = w; c.height = h; var g = c.getContext('2d'); return g ? { c: c, g: g, w: w, h: h } : null; } catch (e) { return null; }
  }
  function grey(v) { v = Math.max(0, Math.min(255, v | 0)); return 'rgb(' + v + ',' + v + ',' + v + ')'; }
  function tex(o, rx, ry) {
    var t = new T.Texture(o.c || o);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    if (rx) t.repeat.set(rx, ry || rx);
    if (T.SRGBColorSpace) t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 4; t.needsUpdate = true;
    return t;
  }
  function wrapDraw(o, fn) {
    var g = o.g, dx, dy;
    for (dx = -1; dx <= 1; dx++) for (dy = -1; dy <= 1; dy++) { g.save(); g.translate(dx * o.w, dy * o.h); fn(g); g.restore(); }
  }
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
  function setProp(o, k, v) { try { if (o) o[k] = v; } catch (e) {} }
  function setHex(o, h) { try { if (o && o.color) o.color.setHex(h); } catch (e) {} }
  function courseDir(ctx) {
    var p = ctx.path, a = p[0].p, b = p[p.length - 1].p, x = b[0] - a[0], z = b[2] - a[2], l = Math.sqrt(x * x + z * z) || 1;
    return [x / l, 0, z / l];
  }
  function imgTex(src, onload) {
    var im = new Image(), t = new T.Texture(im);
    if (T.SRGBColorSpace) t.colorSpace = T.SRGBColorSpace;
    im.onload = function () { t.needsUpdate = true; if (onload) onload(); };
    im.src = src; return t;
  }

  /* ---- ramp surface: violet crystal-glass slab with teal glowing seams ---- */
  function moonTextures() {
    var W = 256, H = 512, col = cv(W, H), ht = cv(W, H), ro = cv(W, H), em = cv(W, H), rnd = prng(4242), i, k;
    if (!col) return null;
    var gr = col.g.createLinearGradient(0, 0, W, 0); gr.addColorStop(0, '#2a1860'); gr.addColorStop(0.5, '#3a2088'); gr.addColorStop(1, '#2a1860');
    col.g.fillStyle = gr; col.g.fillRect(0, 0, W, H);
    ht.g.fillStyle = grey(128); ht.g.fillRect(0, 0, W, H); ro.g.fillStyle = grey(55); ro.g.fillRect(0, 0, W, H); em.g.fillStyle = '#000'; em.g.fillRect(0, 0, W, H);
    var cells = [];
    for (i = 0; i < 38; i++) {
      var cx = rnd() * W, cy = rnd() * H, r = 26 + rnd() * 48, a0 = rnd() * 6.28, pts = [], v = 80 + rnd() * 90;
      for (k = 0; k < 6; k++) { var a = a0 + k / 6 * 6.28 + (rnd() - 0.5) * 0.5, rr = r * (0.7 + rnd() * 0.4); pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr * 1.4]); }
      cells.push({ p: pts, v: v, hue: 255 + rnd() * 70 });
    }
    function poly(g, p) { g.beginPath(); g.moveTo(p[0][0], p[0][1]); for (var j = 1; j < p.length; j++) g.lineTo(p[j][0], p[j][1]); g.closePath(); }
    wrapDraw(col, function (g) { cells.forEach(function (c) { poly(g, c.p); g.fillStyle = 'hsla(' + c.hue + ',70%,' + (38 + c.v * 0.12) + '%,0.30)'; g.fill(); }); });
    wrapDraw(ht, function (g) { cells.forEach(function (c) { poly(g, c.p); g.fillStyle = grey(c.v); g.fill(); }); });
    /* glowing seams along the facet edges */
    function edges(o, w, style) {
      wrapDraw(o, function (g) { g.lineJoin = 'round'; g.lineWidth = w; g.strokeStyle = style; cells.forEach(function (c, n) { if (n % 3 === 1) return; poly(g, c.p); g.stroke(); }); });
    }
    edges(em, 6, 'rgba(40,200,190,0.12)'); edges(em, 3, 'rgba(70,240,220,0.5)'); edges(em, 1.2, 'rgba(210,255,250,1)');
    edges(col, 2.5, 'rgba(90,255,230,0.35)'); edges(ht, 3, 'rgba(60,60,60,0.9)'); edges(ro, 3, 'rgba(140,140,140,0.7)');
    /* tiny glowing spore dots in the glass */
    wrapDraw(em, function (g) {
      for (var n = 0; n < 40; n++) {
        var x = rnd() * W, y = rnd() * H, rg = g.createRadialGradient(x, y, 0, x, y, 7), c = n % 3 ? '120,255,220' : '255,120,230';
        rg.addColorStop(0, 'rgba(' + c + ',0.95)'); rg.addColorStop(1, 'rgba(' + c + ',0)'); g.fillStyle = rg; g.fillRect(x - 7, y - 7, 14, 14);
      }
    });
    return { col: col, nor: normalFrom(ht, 2.6), ro: ro, em: em };
  }
  function nebulaTex(seed, hue, span) {
    var o = cv(256, 256); if (!o) return null; var g = o.g, rnd = prng(seed);
    for (var i = 0; i < 26; i++) {
      var x = 128 + (rnd() - 0.5) * 110, y = 128 + (rnd() - 0.5) * 110, r = 30 + rnd() * 60, h = hue + (rnd() - 0.5) * (span || 50);
      var rg = g.createRadialGradient(x, y, 0, x, y, r); rg.addColorStop(0, 'hsla(' + h + ',85%,58%,0.22)'); rg.addColorStop(1, 'hsla(' + h + ',85%,40%,0)');
      g.fillStyle = rg; g.fillRect(0, 0, 256, 256);
    }
    var m = g.createRadialGradient(128, 128, 20, 128, 128, 128); m.addColorStop(0, 'rgba(0,0,0,0)'); m.addColorStop(1, 'rgba(0,0,0,1)');
    g.globalCompositeOperation = 'destination-out'; g.fillStyle = m; g.fillRect(0, 0, 256, 256); g.globalCompositeOperation = 'source-over';
    return o;
  }

  function themeMoon(ctx) {
    var rnd = ctx.rnd || Math.random, undo = null, disposables = [], k;
    function keep(o) { disposables.push(o); return o; }
    var tx = moonTextures();

    /* ---------- look */
    call(ctx, 'setSky', [0.02, 0.012, 0.11], [0.12, 0.10, 0.36], [0.05, 0.42, 0.46], 0.9);
    call(ctx, 'setEnv', 1.5);
    call(ctx, 'setLights', { hemi: 0.8, sun: 0.65, sunColor: 0xd2c0ff, hemiSky: 0x9a86ff, hemiGround: 0x1f6c78 });
    call(ctx, 'setTone', 1.0, 'aces');
    call(ctx, 'recolorRamps', [0xeadfff, 0xc4b0ff, 0xb0fff2], 0.8, 1.25);
    call(ctx, 'rimColor', 0x6dffe6);
    try { if (ctx.rimMat) { if (ctx.rimMat.emissive) { ctx.rimMat.emissive.setHex(0x6dffe6); ctx.rimMat.emissiveIntensity = 3.0; } else if (ctx.rimMat.color) ctx.rimMat.color.multiplyScalar(2.4); } } catch (e) {}
    call(ctx, 'streakColor', 0x9dfff0);
    call(ctx, 'setHud', { font: '"Trebuchet MS","Segoe UI","Helvetica Neue",sans-serif', accent: '#7dffe6', accent2: '#d28bff', text: '#eefcff' });
    call(ctx, 'setPost', { bloom: 1.15, bloomThreshold: 0.74, saturation: 1.25, contrast: 1.08, exposure: 1.0, tint: [0.97, 1.0, 1.08], lift: [0.01, 0.01, 0.04], vignette: 0.45, grain: 0.02, aberration: 0.003, distortion: 0.02, speedBlur: 0.3, rays: 0.3 });
    call(ctx, 'setGodRays', 0.3, [0.55, 0.9, 1.0]);
    call(ctx, 'setPixelation', 1);
    setProp(ctx.fog, 'near', 3000); setProp(ctx.fog, 'far', 40000);

    var rm = ctx.rampMat;
    if (tx) {
      call(ctx, 'setRampMaps', { map: tx.col.c, normalMap: tx.nor.c || tx.nor, roughnessMap: tx.ro.c, normalScale: [1.1, 1.1] });
      if (rm) {
        var et = keep(tex(tx.em));
        try { var b = rm.map; if (b && b.repeat) et.repeat.copy(b.repeat); if (b && b.offset) et.offset.copy(b.offset); rm.emissiveMap = et; if (rm.emissive) rm.emissive.setHex(0xffffff); rm.emissiveIntensity = 1.8; rm.needsUpdate = true; } catch (e) {}
        undo = function () { try { rm.emissiveMap = null; rm.needsUpdate = true; } catch (e) {} };
      }
    }
    setProp(rm, 'roughness', 0.22); setProp(rm, 'metalness', 0.12); setProp(rm, 'envMapIntensity', 1.6);
    setProp(rm, 'clearcoat', 1); setProp(rm, 'clearcoatRoughness', 0.06); setProp(rm, 'iridescence', 0.6);
    call(ctx, 'setRampFx', { macro: 0.2, wear: 0.08, detail: 0.35, scale: 1.1, wet: 0.3, wetColor: [0.2, 0.7, 0.7], dust: 0, clearcoat: 1, clearcoatRoughness: 0.05, iridescence: 0.6, sheen: 0.4, sheenColor: [0.3, 0.9, 0.9] });
    var sl = ctx.slabMat; if (sl) { setHex(sl, 0x140c34); setProp(sl, 'roughness', 0.25); setProp(sl, 'metalness', 0.6); }
    call(ctx, 'addAnimated', function (t) { if (rm) rm.emissiveIntensity = 1.8 + Math.sin(t * 1.1) * 0.4 + Math.sin(t * 3.1) * 0.12; });

    /* ---------- sky: drifting teal/violet nebula wisps in place of clouds, nebula banks, stars */
    var nt = [nebulaTex(31, 180, 40), nebulaTex(32, 280, 50), nebulaTex(33, 320, 40)], nm = [];
    for (k = 0; k < 3; k++) if (nt[k]) nm.push(keep(new T.MeshBasicMaterial({ map: keep(tex(nt[k])), transparent: true, opacity: 0.5, blending: T.AdditiveBlending, depthWrite: false, fog: true, side: T.DoubleSide })));
    var nplane = keep(new T.PlaneGeometry(1, 1));
    if (nm.length) call(ctx, 'replaceClouds', function (THREE_, r) {
      var g = new THREE_.Group(), m = nm[(r() * nm.length) | 0], s = 900 + r() * 1700;
      for (var j = 0; j < 3; j++) { var p = new THREE_.Mesh(nplane, m); p.scale.set(s, s * (0.5 + r() * 0.4), 1); p.rotation.set((r() - 0.5) * 0.3, j * 1.05 + r() * 0.4, 0); p.position.set((r() - 0.5) * s * 0.3, (r() - 0.5) * s * 0.15, (r() - 0.5) * s * 0.3); g.add(p); }
      return g;
    }); else if (ctx.clouds) ctx.clouds.visible = false;
    if (ctx.islands) ctx.islands.visible = false;   /* NatureKit mushroom islands replace the stock ones */

    var cd = courseDir(ctx);
    function skyPlane(mat, w, h, dir, dist) {
      var m = new T.Mesh(new T.PlaneGeometry(w, h), mat); m.frustumCulled = false; m.renderOrder = -5; call(ctx, 'add', m);
      var d = new T.Vector3(dir[0], dir[1], dir[2]).normalize();
      call(ctx, 'addAnimated', function () { if (!ctx.camera) return; m.position.copy(ctx.camera.position).addScaledVector(d, dist); m.lookAt(ctx.camera.position); });
      return m;
    }
    var nd = [[0.7, 0.35, -0.5], [-0.8, 0.25, -0.1], [cd[0], 0.45, cd[2]], [-0.4, 0.4, -0.9], [0.2, 0.3, 0.9]];
    for (k = 0; k < nd.length; k++) if (nt[k % 3]) skyPlane(keep(new T.MeshBasicMaterial({ map: keep(tex(nt[k % 3])), color: k % 2 ? new T.Color(0.6, 1.0, 1.1) : new T.Color(1.0, 0.65, 1.3), transparent: true, opacity: 0.55, blending: T.AdditiveBlending, fog: false, depthWrite: false })), 22000, 17000, nd[k], 27000);

    var starTex = imgTex(STAR_PNG), sporeTex = imgTex(SPORE_PNG);
    keep(starTex); keep(sporeTex);
    (function stars(n, rad, cols, size) {
      var pos = new Float32Array(n * 3), col = new Float32Array(n * 3), i;
      for (i = 0; i < n; i++) {
        var u = rnd() * 2 - 1, a = rnd() * PI * 2, s = Math.sqrt(1 - u * u); if (u < -0.1) u = -u;
        pos[i * 3] = Math.cos(a) * s * rad; pos[i * 3 + 1] = u * rad; pos[i * 3 + 2] = Math.sin(a) * s * rad;
        var c = new T.Color(cols[i % cols.length]), b = 0.5 + rnd() * 0.5; col[i * 3] = c.r * b; col[i * 3 + 1] = c.g * b; col[i * 3 + 2] = c.b * b;
      }
      var g = keep(new T.BufferGeometry()); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('color', new T.BufferAttribute(col, 3));
      var pts = new T.Points(g, keep(new T.PointsMaterial({ size: size, map: starTex, vertexColors: true, sizeAttenuation: false, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false })));
      pts.frustumCulled = false; call(ctx, 'add', pts);
      call(ctx, 'addAnimated', function () { if (ctx.camera) pts.position.copy(ctx.camera.position); });
    })(1800, 26000, [0xffffff, 0xbfe9ff, 0xd9c2ff, 0xa8fff0, 0xffc2f0], 9);

    /* ---------- drifting glowing spores (camera-relative, wrap around the player) */
    (function (n, R) {
      var pos = new Float32Array(n * 3), col = new Float32Array(n * 3), cols = [0x7dffe0, 0xff8be8, 0xb89bff, 0xc9ff7a], i;
      for (i = 0; i < n; i++) {
        pos[i * 3] = (rnd() - 0.5) * 2 * R; pos[i * 3 + 1] = (rnd() - 0.5) * 2 * R; pos[i * 3 + 2] = (rnd() - 0.5) * 2 * R;
        var c = new T.Color(cols[i % cols.length]); col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
      }
      var g = keep(new T.BufferGeometry()); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('color', new T.BufferAttribute(col, 3));
      var pts = new T.Points(g, keep(new T.PointsMaterial({ size: 46, map: sporeTex, vertexColors: true, transparent: true, opacity: 0.85, blending: T.AdditiveBlending, depthWrite: false, sizeAttenuation: true, fog: false })));
      pts.frustumCulled = false; call(ctx, 'add', pts);
      var D = 2 * R;
      call(ctx, 'addAnimated', function (t, dt) {
        var cp = ctx.camera ? ctx.camera.position : { x: 0, y: 0, z: 0 }; dt = dt || 0.016;
        for (var j = 0; j < n; j++) {
          var q = j * 3;
          pos[q] += Math.sin(t * 0.5 + j) * 70 * dt; pos[q + 1] += (40 + (j % 7) * 8) * dt; pos[q + 2] += Math.cos(t * 0.45 + j * 1.3) * 70 * dt;
          pos[q] = cp.x + ((pos[q] - cp.x + R) % D + D) % D - R; pos[q + 1] = cp.y + ((pos[q + 1] - cp.y + R) % D + D) % D - R; pos[q + 2] = cp.z + ((pos[q + 2] - cp.z + R) % D + D) % D - R;
        }
        g.attributes.position.needsUpdate = true;
      });
    })(260, 2800);

    /* low teal-violet mist banks below the run */
    var mt = nebulaTex(41, 190, 90), mist = [];
    if (mt) {
      var mg = keep(new T.PlaneGeometry(1, 1));
      for (k = 0; k < 3; k++) {
        var mtx = keep(tex(mt)); mtx.repeat.set(3, 1);
        var mm = keep(new T.MeshBasicMaterial({ map: mtx, color: new T.Color(0.5, 0.9, 1.0), transparent: true, opacity: 0.12, blending: T.AdditiveBlending, depthWrite: false, fog: false, side: T.DoubleSide }));
        var mesh = new T.Mesh(mg, mm); mesh.scale.set(50000, 2400, 1); mesh.renderOrder = -4; mesh.frustumCulled = false; call(ctx, 'add', mesh); mist.push({ m: mesh, tx: mtx, y: -300 + k * 500, sp: 0.003 + k * 0.001 });
      }
      call(ctx, 'addAnimated', function (t) {
        var cp = ctx.camera ? ctx.camera.position : null; if (!cp) return;
        for (var q = 0; q < mist.length; q++) { var o = mist[q]; o.tx.offset.x = (t * o.sp) % 1; o.m.position.set(cp.x + cd[0] * 20000, cp.y + o.y - 2500, cp.z + cd[2] * 20000); o.m.lookAt(cp.x, o.m.position.y, cp.z); }
      });
    }

    /* ---------- real CC0 models via NatureKit */
    var nat = [], AP = 'moon', AR = ctx.path;
    if (window.NatureKit && window.NaturePacks && NaturePacks.moon && AR && AR.length > 4) {
      var minY = 1e9, ai;
      for (ai = 0; ai < AR.length; ai += 3) minY = Math.min(minY, AR[ai].p[1]);
      var hY = function (x, z, a, b) { var f = Math.sin(x * 0.00731 + z * 0.00413) * 43758.5453; f -= Math.floor(f); return a + (b - a) * f; };
      var GLOW = new T.Color(1.35, 1.35, 1.45);
      /* floating islands: flipped rock + giant glowing mushrooms + spiral/blob trees (1 model = 1 island) */
      nat.push(NatureKit.scatter(ctx, { path: AR, seed: 7301, chunks: 6, far: 19000, items: [
        { pack: AP, ids: ['moon_isle_a', 'moon_isle_b', 'moon_isle_c'], n: 46, h: [1800, 3000], lat: [3600, 9500], bias: 1.1, sway: 0, jitter: 0.12, tint: GLOW, tilt: 0.1, spread: 900,
          y: function (x, z, pt) { return pt.p[1] + hY(x, z, -500, 1700); } },
        /* tall mushroom stalks rising out of the glowing mist below the run */
        { pack: AP, ids: ['moon_amethyst', 'moon_inky', 'moon_agaric'], n: 42, h: [4200, 7200], lat: [5200, 11000], bias: 1.0, sway: 0, jitter: 0.15, tint: GLOW, tilt: 0.05, spread: 900,
          y: function (x, z, pt) { return minY - 3600; } }
      ] }));
      /* big planets far out in the violet sky (huge, so lat is large; fog tints them) */
      nat.push(NatureKit.scatter(ctx, { path: AR, seed: 9923, chunks: 6, far: 38000, items: [
        { pack: AP, ids: ['moon_planet_ring'], n: 2, h: [2400, 3200], lat: [11000, 15000], bias: 1.0, sway: 0, tint: GLOW, tilt: 0.5, spread: 1500,
          y: function (x, z, pt) { return pt.p[1] + hY(x, z, 3500, 8000); } },
        { pack: AP, ids: ['moon_planet_b', 'moon_planet_c'], n: 4, h: [2600, 4200], lat: [11000, 16000], bias: 1.0, sway: 0, tint: GLOW, tilt: 0.3, spread: 1500,
          y: function (x, z, pt) { return pt.p[1] + hY(x, z, 2500, 9500); } }
      ] }));
      call(ctx, 'addAnimated', function (t) { for (var ni = 0; ni < nat.length; ni++) nat[ni].update(ctx.camera, t); });

      /* hero planets locked to the sky: the ringed gas giant hanging ahead, a violet moon and an ice moon */
      var mtx2 = new T.TextureLoader().load((window.NATURE_BASE || 'nature/') + 'tex/moon_tex.jpg');
      mtx2.colorSpace = T.SRGBColorSpace; mtx2.flipY = false; mtx2.anisotropy = 4; keep(mtx2);
      var hm = keep(new T.MeshLambertMaterial({ map: mtx2, color: new T.Color(1.25, 1.25, 1.35), fog: false }));
      var heroes = [];
      function hero(id, width, dirv, dist, tiltZ, spin) {
        var g = NatureKit.geometry(AP, id); if (!g) return;
        var s = width / g.userData.w, grp = new T.Group(), m = new T.Mesh(g, hm);
        m.position.y = -g.userData.h * 0.5; grp.scale.setScalar(s); grp.add(m); grp.rotation.z = tiltZ;
        grp.frustumCulled = false; m.frustumCulled = false; grp.renderOrder = -3; call(ctx, 'add', grp);
        heroes.push({ g: grp, d: new T.Vector3(dirv[0], dirv[1], dirv[2]).normalize(), dist: dist, spin: spin });
      }
      var sx = -cd[2], sz = cd[0];
      hero('moon_planet_ring', 11000, [cd[0] * 0.8 + sx * 0.5, 0.33, cd[2] * 0.8 + sz * 0.5], 27000, 0.42, 0.012);
      hero('moon_planet_b', 3400, [cd[0] * 0.6 - sx * 0.8, 0.22, cd[2] * 0.6 - sz * 0.8], 22000, 0.2, 0.03);
      hero('moon_planet_c', 1900, [cd[0] * 0.95 + sx * 0.05, 0.09, cd[2] * 0.95 + sz * 0.05], 19000, -0.15, 0.05);
      call(ctx, 'addAnimated', function (t, dt) {
        if (!ctx.camera) return; dt = dt || 0.016;
        for (var q = 0; q < heroes.length; q++) { var o = heroes[q]; o.g.position.copy(ctx.camera.position).addScaledVector(o.d, o.dist); o.g.children[0].rotation.y += o.spin * dt; }
      });
    }

    return function () {
      if (undo) undo();
      for (var nd2 = 0; nd2 < nat.length; nd2++) { try { nat[nd2].dispose(); } catch (e) {} }
      nat.length = 0;
      for (var q = 0; q < disposables.length; q++) { try { disposables[q].dispose(); } catch (e) {} }
      disposables.length = 0;
    };
  }

  (window.ThemePack = window.ThemePack || []).push({ id: 'mushroommoon', name: 'Mushroom Moon', apply: themeMoon });
})();
