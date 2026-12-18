(function () {
  'use strict';
  var T = THREE, PI = Math.PI;

  /* ------------------------------------------------------------ helpers */
  function call(ctx, name) {
    var a = Array.prototype.slice.call(arguments, 2);
    try { if (ctx && typeof ctx[name] === 'function') return ctx[name].apply(ctx, a); } catch (e) {}
  }
  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function cv(w, h) {
    try { var c = document.createElement('canvas'); c.width = w; c.height = h; return { c: c, g: c.getContext('2d'), w: w, h: h }; } catch (e) { return null; }
  }
  function fill(o, col) { o.g.fillStyle = col; o.g.fillRect(0, 0, o.w, o.h); }
  function grey(v) { v = Math.max(0, Math.min(255, v | 0)); return 'rgb(' + v + ',' + v + ',' + v + ')'; }
  function speck(o, n, rnd, lo, hi, alpha, size, tint) {
    var g = o.g, w = o.w, h = o.h, t = tint || [1, 1, 1];
    for (var i = 0; i < n; i++) {
      var v = lo + rnd() * (hi - lo), x = rnd() * w, y = rnd() * h, s = 1 + rnd() * size;
      g.fillStyle = 'rgba(' + ((v * t[0]) | 0) + ',' + ((v * t[1]) | 0) + ',' + ((v * t[2]) | 0) + ',' + alpha + ')';
      g.fillRect(x, y, s, s);
      if (x + s > w) g.fillRect(x - w, y, s, s);
      if (y + s > h) g.fillRect(x, y - h, s, s);
      if (x + s > w && y + s > h) g.fillRect(x - w, y - h, s, s);
    }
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
  function tex(o, rx, ry) {
    var t = new T.Texture(o.c || o);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    if (rx) t.repeat.set(rx, ry || rx);
    if (T.SRGBColorSpace) t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 4; t.needsUpdate = true; return t;
  }
  function pAt(ctx, i, off, dy) {
    var n = ctx.path[i];
    return [n.p[0] + n.r[0] * off, n.p[1] + n.r[1] * off + (dy || 0), n.p[2] + n.r[2] * off];
  }
  function pick(ctx, count, fn) {
    var p = ctx.path; if (!p || p.length < 3) return;
    for (var k = 0; k < count; k++) fn(Math.min(p.length - 1, Math.floor(p.length * (k + 0.5) / count)), k);
  }
  function addMesh(ctx, o) { call(ctx, 'add', o); return o; }
  function setProp(o, k, v) { try { if (o) o[k] = v; } catch (e) {} }
  function setHex(o, h) { try { if (o && o.color) o.color.setHex(h); } catch (e) {} }
  function hash(n) { var s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); }
  function noise1(x, seed) { var i = Math.floor(x), f = x - i; f = f * f * (3 - 2 * f); return hash(i + seed) * (1 - f) + hash(i + 1 + seed) * f; }
  function M4(x, y, z, sx, sy, sz, rx, ry, rz) {
    var m = new T.Matrix4();
    m.compose(new T.Vector3(x || 0, y || 0, z || 0), new T.Quaternion().setFromEuler(new T.Euler(rx || 0, ry || 0, rz || 0)), new T.Vector3(sx || 1, sy || 1, sz || 1));
    return m;
  }
  // merge {g, m, c, k} parts into one non-indexed geometry with vertex colours + per-vertex kind aK
  function mergeGeos(parts) {
    var P = [], N = [], U = [], C = [], K = [];
    parts.forEach(function (p) {
      var g = p.g.index ? p.g.toNonIndexed() : p.g.clone();
      g.applyMatrix4(p.m || new T.Matrix4());
      var pa = g.attributes.position.array, na = g.attributes.normal.array, ua = g.attributes.uv ? g.attributes.uv.array : null;
      var col = new T.Color(p.c === undefined ? 0xffffff : p.c);
      for (var i = 0; i < pa.length / 3; i++) {
        P.push(pa[i * 3], pa[i * 3 + 1], pa[i * 3 + 2]); N.push(na[i * 3], na[i * 3 + 1], na[i * 3 + 2]);
        U.push(ua ? ua[i * 2] : 0, ua ? ua[i * 2 + 1] : 0); C.push(col.r, col.g, col.b); K.push(p.k || 0);
      }
      g.dispose();
    });
    var o = new T.BufferGeometry();
    o.setAttribute('position', new T.Float32BufferAttribute(P, 3));
    o.setAttribute('normal', new T.Float32BufferAttribute(N, 3));
    o.setAttribute('uv', new T.Float32BufferAttribute(U, 2));
    o.setAttribute('color', new T.Float32BufferAttribute(C, 3));
    o.setAttribute('aK', new T.Float32BufferAttribute(K, 1));
    return o;
  }
  function triCount(g) { return g.index ? g.index.count / 3 : g.attributes.position.count / 3; }

  var GL_NOISE =
    'float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}' +
    'float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(h21(i),h21(i+vec2(1.0,0.0)),f.x),mix(h21(i+vec2(0.0,1.0)),h21(i+vec2(1.0,1.0)),f.x),f.y);}' +
    'float fbm(vec2 p){float a=0.5,s=0.0;for(int i=0;i<4;i++){s+=a*vn(p);p=p*2.03+vec2(17.1,9.3);a*=0.5;}return s;}';

  /* ------------------------------------------------------------ ramp textures */
  function rampTextures() {
    var W = 256, H = 512, col = cv(W, H), ht = cv(W, H), ro = cv(W, H), em = cv(W, H), rnd = prng(1977), i;
    if (!col) return null;
    // crack network: random-walk segments, stored once and rendered per channel (seamless via wrap)
    var segs = [];
    function walk(x, y, a, len, w, depth) {
      for (var s = 0; s < len; s++) {
        var na = a + (rnd() - 0.5) * 0.9, nx = x + Math.cos(na) * 14, ny = y + Math.sin(na) * 14;
        segs.push([x, y, nx, ny, w]);
        x = nx; y = ny; a = na;
        if (depth < 3 && rnd() < 0.09) walk(x, y, a + (rnd() < 0.5 ? 1 : -1) * (0.6 + rnd() * 0.7), 4 + (rnd() * 9 | 0), w * 0.62, depth + 1);
      }
    }
    for (i = 0; i < 16; i++) walk(rnd() * W, rnd() * H, rnd() * PI * 2, 9 + (rnd() * 14 | 0), 1 + rnd() * 1.6, 0);
    function draw(g, wm, style) {
      g.lineCap = 'round';
      for (var j = 0; j < segs.length; j++) {
        var s = segs[j];
        for (var dx = -1; dx <= 1; dx++) for (var dy = -1; dy <= 1; dy++) {
          var ox = dx * W, oy = dy * H, x0 = s[0] + ox, y0 = s[1] + oy, x1 = s[2] + ox, y1 = s[3] + oy;
          if (Math.max(x0, x1) < -12 || Math.min(x0, x1) > W + 12 || Math.max(y0, y1) < -12 || Math.min(y0, y1) > H + 12) continue;
          style(g, x0, y0, x1, y1, s[4] * wm);
        }
      }
    }
    function line(g, x0, y0, x1, y1, w, c) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); }
    // base: scorched obsidian with ash and soot patches
    var gr = col.g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#1a1210'); gr.addColorStop(0.5, '#120c0b'); gr.addColorStop(1, '#1a1210');
    col.g.fillStyle = gr; col.g.fillRect(0, 0, W, H);
    for (i = 0; i < 70; i++) {
      var px = rnd() * W, py = rnd() * H, pr = 20 + rnd() * 50, rg = col.g.createRadialGradient(px, py, 2, px, py, pr);
      var br = rnd() < 0.5; rg.addColorStop(0, br ? 'rgba(70,34,16,0.28)' : 'rgba(6,4,4,0.4)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
      col.g.fillStyle = rg;
      for (var ox = -1; ox <= 1; ox++) for (var oy = -1; oy <= 1; oy++) { col.g.save(); col.g.translate(ox * W, oy * H); col.g.fillRect(px - pr, py - pr, pr * 2, pr * 2); col.g.restore(); }
    }
    speck(col, 3200, rnd, 30, 150, 0.12, 2.4, [1, 0.8, 0.65]); speck(col, 140, rnd, 4, 30, 0.35, 10);
    // heat-baked rim halo around cracks then dark glassy lip
    draw(col.g, 5.5, function (g, a, b, c, d, w) { line(g, a, b, c, d, w, 'rgba(120,40,8,0.18)'); });
    draw(col.g, 2.4, function (g, a, b, c, d, w) { line(g, a, b, c, d, w, 'rgba(255,110,20,0.65)'); });
    draw(col.g, 1.0, function (g, a, b, c, d, w) { line(g, a, b, c, d, w, 'rgba(255,215,120,0.95)'); });
    // emissive: layered glow, hot core
    fill(em, '#000');
    draw(em.g, 6.0, function (g, a, b, c, d, w) { line(g, a, b, c, d, w, 'rgba(160,36,4,0.22)'); });
    draw(em.g, 3.0, function (g, a, b, c, d, w) { line(g, a, b, c, d, w, 'rgba(255,92,10,0.7)'); });
    draw(em.g, 1.4, function (g, a, b, c, d, w) { line(g, a, b, c, d, w, 'rgba(255,170,50,1)'); });
    draw(em.g, 0.5, function (g, a, b, c, d, w) { line(g, a, b, c, d, w, 'rgba(255,238,170,1)'); });
    // subtle ember speckle in the crust
    speck(em, 90, rnd, 60, 200, 0.5, 1.6, [1, 0.35, 0.05]);
    // height: grain + chiselled cracks
    fill(ht, grey(150)); speck(ht, 3600, rnd, 100, 200, 0.5, 2.4); speck(ht, 60, rnd, 60, 120, 0.5, 12);
    draw(ht.g, 4.0, function (g, a, b, c, d, w) { line(g, a, b, c, d, w, grey(60)); });
    draw(ht.g, 1.6, function (g, a, b, c, d, w) { line(g, a, b, c, d, w, grey(20)); });
    // roughness: glassy obsidian, rough soot patches, cracks rough
    fill(ro, grey(70)); speck(ro, 2200, rnd, 60, 190, 0.35, 3);
    for (i = 0; i < 25; i++) { ro.g.fillStyle = 'rgba(210,210,210,0.2)'; ro.g.beginPath(); ro.g.arc(rnd() * W, rnd() * H, 8 + rnd() * 30, 0, PI * 2); ro.g.fill(); }
    draw(ro.g, 3.0, function (g, a, b, c, d, w) { line(g, a, b, c, d, w, grey(200)); });
    return { col: col, nor: normalFrom(ht, 2.4), ro: ro, em: em };
  }
  function fogTexture() {
    var o = cv(256, 64); if (!o) return null; var g = o.g;
    var gr = g.createLinearGradient(0, 0, 0, 64); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.6, 'rgba(255,255,255,0.6)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 256, 64);
    var rnd = prng(9);
    for (var i = 0; i < 26; i++) { var x = rnd() * 256, w = 24 + rnd() * 60, rg = g.createRadialGradient(x, 34, 2, x, 34, w); rg.addColorStop(0, 'rgba(255,255,255,0.3)'); rg.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = rg; g.fillRect(x - w, 0, w * 2, 64); }
    return o;
  }
  function glowTex() {
    var o = cv(128, 128); if (!o) return null;
    var g = o.g.createRadialGradient(64, 64, 2, 64, 64, 64); g.addColorStop(0, 'rgba(255,170,60,0.7)'); g.addColorStop(1, 'rgba(255,90,10,0)');
    o.g.fillStyle = g; o.g.fillRect(0, 0, 128, 128); return o;
  }

  /* ------------------------------------------------------------ geometry */
  function rockVariant(seed) {
    var r = prng(seed * 77 + 5), SEG = 40, RS = 5, g = new T.CylinderGeometry(1, 0.05, 1, SEG, RS, false);
    g.translate(0, -0.5, 0);
    var pa = g.attributes.position, ph = r() * 20, ph2 = r() * 20, v;
    for (v = 0; v < pa.count; v++) {
      var x = pa.getX(v), y = pa.getY(v), z = pa.getZ(v), a = Math.atan2(z, x), rad = Math.sqrt(x * x + z * z);
      var edge = 1 + 0.09 * Math.sin(a * 3 + ph) + 0.05 * Math.sin(a * 7 + ph2) + 0.03 * Math.sin(a * 13 + ph);
      var depth = -y, k = depth > 0.001 ? 1 + (noise1(a * 2.2 + depth * 5, seed) - 0.5) * 0.35 * Math.min(1, depth * 2) : 1;
      if (rad > 1e-4) { pa.setX(v, x * edge * k); pa.setZ(v, z * edge * k); }
      if (depth > 0.001 && depth < 0.999) pa.setY(v, y - (noise1(a * 3 + depth * 9, seed + 9) - 0.5) * 0.08);
    }
    g.computeVertexNormals();
    return { g: g, edge: function (a) { return 1 + 0.09 * Math.sin(a * 3 + ph) + 0.05 * Math.sin(a * 7 + ph2) + 0.03 * Math.sin(a * 13 + ph); } };
  }
  // island pieces: basalt body (+ spires) and lava surface (+ lava falls) both in unit space
  function islandVariant(seed) {
    var rv = rockVariant(seed), r = prng(seed * 31 + 3), rockParts = [], lavaParts = [], i;
    // colour body with vertical gradient
    var gb = rv.g, pa = gb.attributes.position, cc = new Float32Array(pa.count * 3), c1 = new T.Color(0x2a1812), c2 = new T.Color(0x0b0605), t = new T.Color();
    for (i = 0; i < pa.count; i++) { var d = Math.min(1, -pa.getY(i)); t.copy(c1).lerp(c2, Math.pow(d, 0.6)); cc[i * 3] = t.r; cc[i * 3 + 1] = t.g; cc[i * 3 + 2] = t.b; }
    gb.setAttribute('color', new T.BufferAttribute(cc, 3));
    rockParts.push({ g: gb, m: new T.Matrix4(), c: 0xffffff });
    var ns = 3 + (r() * 3 | 0);
    for (i = 0; i < ns; i++) {
      var a = r() * PI * 2, dd = 0.15 + r() * 0.65, h = 0.12 + r() * 0.3, w = 0.05 + r() * 0.07;
      rockParts.push({ g: new T.ConeGeometry(1, 1, 5, 1), m: M4(Math.cos(a) * dd, h / 2 - 0.01, Math.sin(a) * dd, w, h, w, (r() - 0.5) * 0.25, r() * 6, (r() - 0.5) * 0.25), c: 0x2a1712 });
    }
    // lava surface disc whose rim follows the body's displaced edge
    var disc = new T.CircleGeometry(1, 40); disc.rotateX(-PI / 2); disc.translate(0, 0.004, 0);
    var dp = disc.attributes.position;
    for (i = 0; i < dp.count; i++) { var x = dp.getX(i), z = dp.getZ(i), e = rv.edge(Math.atan2(z, x)); dp.setX(i, x * e * 0.985); dp.setZ(i, z * e * 0.985); }
    disc.computeVertexNormals();
    lavaParts.push({ g: disc, m: new T.Matrix4(), k: 0 });
    var nf = 3 + (r() * 3 | 0), tilt = 0.86;
    for (i = 0; i < nf; i++) {
      var aa = r() * PI * 2, len = 0.28 + r() * 0.35, wid = 0.05 + r() * 0.07, ed = rv.edge(aa), pg = new T.PlaneGeometry(wid, len, 1, 3);
      pg.translate(0, -len / 2, 0);
      var rr = ed * 1.0 + 0.012;
      lavaParts.push({ g: pg, m: M4(Math.cos(aa) * rr, 0.004, Math.sin(aa) * rr, 1, 1, 1, 0, PI / 2 - aa, 0).multiply(M4(0, 0, 0, 1, 1, 1, tilt, 0, 0)), k: 1 });
    }
    return { rock: mergeGeos(rockParts), lava: mergeGeos(lavaParts) };
  }
  function spireGeo(seed) {
    var g = new T.CylinderGeometry(0.06, 1, 1, 10, 10, true), r = prng(seed * 13 + 1), pa = g.attributes.position, v;
    g.translate(0, 0.5, 0);
    var ph = r() * 9, lean = (r() - 0.5) * 0.5;
    for (v = 0; v < pa.count; v++) {
      var x = pa.getX(v), y = pa.getY(v), z = pa.getZ(v), a = Math.atan2(z, x);
      var k = 1 + (noise1(a * 2.5 + y * 6, seed * 5) - 0.5) * 0.55 * (1 - y * 0.5);
      pa.setX(v, x * k + Math.sin(y * 3 + ph) * 0.12 * y + lean * y * y);
      pa.setZ(v, z * k + Math.cos(y * 2.6 + ph) * 0.1 * y);
    }
    g.computeVertexNormals();
    return mergeGeos([{ g: g, m: new T.Matrix4(), k: 2 }]);
  }
  function volcanoGeo(seed) {
    var g = new T.CylinderGeometry(0.16, 1, 1, 30, 9, true), pa = g.attributes.position, r = prng(seed + 40), v, ph = r() * 9;
    g.translate(0, 0.5, 0);
    for (v = 0; v < pa.count; v++) {
      var x = pa.getX(v), y = pa.getY(v), z = pa.getZ(v), a = Math.atan2(z, x);
      var k = 1 + (noise1(a * 3 + y * 4, seed) - 0.5) * 0.45 + 0.08 * Math.sin(a * 5 + ph);
      var rim = y > 0.97 ? 0.82 : 1; // crater lip
      pa.setX(v, x * k * rim); pa.setZ(v, z * k * rim);
      if (y > 0.97) pa.setY(v, y - 0.03 * (0.5 + 0.5 * Math.sin(a * 4 + ph)));
    }
    g.computeVertexNormals();
    return mergeGeos([{ g: g, m: new T.Matrix4(), k: 2 }]);
  }

  /* ============================================================ SOLAR ANNIHILATION */
  function themeSolar(ctx) {
    var tx = rampTextures(), rnd = ctx.rnd || Math.random, undo = null, disposables = [];
    var uT = { value: 0 }, uCam = { value: new T.Vector3() }, uFog = { value: new T.Color(0.62, 0.16, 0.04) };
    function keep(o) { disposables.push(o); return o; }
    var SUN = new T.Vector3(0.5, 0.45, -0.6).normalize();

    call(ctx, 'setSky', [0.06, 0.012, 0.01], [0.62, 0.17, 0.045], [1.0, 0.58, 0.16], 1.5);
    call(ctx, 'setEnv', 1.15);
    call(ctx, 'setLights', { hemi: 0.8, sun: 1.5, sunColor: 0xffa04a, hemiSky: 0xff7a38, hemiGround: 0x3a0e05 });
    call(ctx, 'setTone', 0.95, 'aces');
    call(ctx, 'recolorRamps', [0xffffff, 0xf2e0d4, 0xffe9d8], 0.7, 1.15);
    call(ctx, 'rimColor', 0xff6c14);
    try { if (ctx.rimMat) { if (ctx.rimMat.emissive) { ctx.rimMat.emissive.setHex(0xff5a10); ctx.rimMat.emissiveIntensity = 2.4; } else if (ctx.rimMat.color) ctx.rimMat.color.multiplyScalar(1.8); } } catch (e) {}
    call(ctx, 'streakColor', 0xffa030);
    call(ctx, 'setHud', { font: '"Orbitron","Eurostile","Trebuchet MS",sans-serif', accent: '#ffb02e', accent2: '#ff4a14', text: '#fff0d8' });
    call(ctx, 'setPost', { bloom: 0.62, bloomThreshold: 0.95, saturation: 1.1, contrast: 1.12, exposure: 0.92, tint: [1.06, 0.97, 0.88], lift: [0.03, 0.006, 0.0],
      vignette: 0.5, grain: 0.04, aberration: 0.003, speedBlur: 0.25, rays: 1.2, distortion: 0.6, heat: 0.6, haze: 0.6, wobble: 0.6 });
    call(ctx, 'setGodRays', 1.25, [1.0, 0.62, 0.26]);
    call(ctx, 'setPixelation', 1);
    setProp(ctx.fog, 'near', 3200); setProp(ctx.fog, 'far', 24000);
    try { if (ctx.fog && ctx.fog.color) uFog.value.copy(ctx.fog.color); } catch (e) {}

    var rm = ctx.rampMat;
    if (tx) {
      call(ctx, 'setRampMaps', { map: tx.col.c, normalMap: tx.nor.c || tx.nor, roughnessMap: tx.ro.c, normalScale: [1.3, 1.3] });
      try {
        var et = keep(tex(tx.em)); if (rm) {
          var b = rm.map; if (b && b.repeat) et.repeat.copy(b.repeat); if (b && b.offset) et.offset.copy(b.offset);
          rm.emissiveMap = et; if (rm.emissive) rm.emissive.setHex(0xffffff); rm.emissiveIntensity = 2.0; rm.needsUpdate = true;
          undo = function () { try { rm.emissiveMap = null; rm.needsUpdate = true; } catch (e) {} };
        }
      } catch (e) {}
    }
    setProp(rm, 'roughness', 0.62); setProp(rm, 'metalness', 0.2); setProp(rm, 'envMapIntensity', 1.1);
    setProp(rm, 'clearcoat', 0.35); setProp(rm, 'clearcoatRoughness', 0.3);
    call(ctx, 'setRampFx', { macro: 0.3, wear: 0.4, detail: 0.7, scale: 1.1, wet: 0.12, wetColor: [0.7, 0.22, 0.04], dust: 0.35, clearcoat: 0.35, clearcoatRoughness: 0.3 });
    var sl = ctx.slabMat; if (sl) { setHex(sl, 0x140a07); setProp(sl, 'roughness', 0.45); setProp(sl, 'metalness', 0.5); try { if (sl.emissive) { sl.emissive.setHex(0x601400); sl.emissiveIntensity = 0.5; } } catch (e) {} }
    call(ctx, 'addAnimated', function (t) {
      uT.value = t;
      if (ctx.camera) uCam.value.copy(ctx.camera.position);
      if (rm) rm.emissiveIntensity = 2.0 + Math.sin(t * 1.3) * 0.35 + Math.sin(t * 3.7 + 1.0) * 0.15;
    });

    /* ---------- lava / obsidian shader shared by islands, spires, volcanoes */
    var lavaMat = keep(new T.ShaderMaterial({
      uniforms: { uT: uT, uFog: uFog, uSun: { value: SUN } }, side: T.DoubleSide, fog: false,
      vertexShader: 'attribute float aK; varying vec3 vW; varying vec3 vN; varying float vK; varying vec2 vU; void main(){ vK=aK; vU=uv; vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; vN=normalize(mat3(modelMatrix)*normal); gl_Position=projectionMatrix*viewMatrix*w; }',
      fragmentShader: 'uniform float uT; uniform vec3 uFog; uniform vec3 uSun; varying vec3 vW; varying vec3 vN; varying float vK; varying vec2 vU;' + GL_NOISE +
        'void main(){' +
        ' vec2 p; float flow=0.0; if(vK<0.5){p=vW.xz*0.0042;} else {p=vec2(vW.x+vW.z,vW.y)*0.0042; flow=1.0;}' +
        ' vec2 fl=vec2(0.0,-uT*0.05*flow)+vec2(uT*0.012);' +
        ' vec2 q=p+0.18*vec2(fbm(p*2.0+uT*0.03),fbm(p*2.0+7.0-uT*0.03))+fl;' +
        ' float n=fbm(q*1.4); float river=1.0-smoothstep(0.0,0.075,abs(n-0.5));' +
        ' float fine=fbm(q*5.0+uT*0.04); float crack=1.0-smoothstep(0.0,0.05,abs(fine-0.5));' +
        ' float heat=river+crack*0.45;' +
        ' if(vK>1.5){ heat*=0.25+0.9*pow(max(1.0-vU.y,0.0),2.0); heat+=0.5*crack*(1.0-smoothstep(0.0,0.6,vU.y));} else if(vK>0.5){ heat=river*1.3+crack*0.4+0.25*smoothstep(0.7,1.0,vU.y); } else { heat+=0.0; }' +
        ' heat=clamp(heat,0.0,1.0)*(0.88+0.12*sin(uT*1.7+n*20.0));' +
        ' vec3 L=normalize(uSun); float nl=max(dot(normalize(vN),L),0.0); vec3 V=normalize(cameraPosition-vW); float fr=pow(1.0-abs(dot(normalize(vN),V)),3.0);' +
        ' float gl=0.6+0.4*fbm(p*14.0);' +
        ' vec3 crust=vec3(0.045,0.028,0.024)*(0.35+0.9*gl)*(0.3+0.9*nl)+vec3(0.5,0.13,0.03)*fr*0.18*nl;' +
        ' vec3 lc=mix(vec3(0.55,0.06,0.0),vec3(1.5,0.55,0.08),smoothstep(0.25,0.7,heat)); lc=mix(lc,vec3(1.55,1.25,0.7),smoothstep(0.78,1.0,heat)*0.85);' +
        ' vec3 col=mix(crust+vec3(0.9,0.2,0.02)*heat*heat*0.25, lc, smoothstep(0.18,0.55,heat));' +
        ' float d=distance(cameraPosition,vW); float f=smoothstep(3500.0,22000.0,d); col=mix(col,uFog*0.9,f*0.85);' +
        ' gl_FragColor=vec4(col,1.0);}'
    }));
    var rockMat = keep(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.25, envMapIntensity: 1.2, emissive: 0x3a0d02, emissiveIntensity: 0.35 }));
    try { rockMat.onBeforeCompile = function (sh) { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance *= 0.4 + 0.8*smoothstep(-0.2,0.8,-vNormal.y);'); }; } catch (e) {}

    // island variants
    var vars = [], vi;
    for (vi = 0; vi < 6; vi++) { var iv = islandVariant(vi + 1); keep(iv.rock); keep(iv.lava); vars.push(iv); }
    call(ctx, 'replaceIslands', function (THREE_, r, size) {
      var g = new THREE_.Group(), v = vars[(r() * vars.length) | 0], s = size, H = size * 0.9 + 60;
      var rock = new THREE_.Mesh(v.rock, rockMat); rock.scale.set(s, H, s); rock.position.y = -4; g.add(rock);
      var lava = new THREE_.Mesh(v.lava, lavaMat); lava.scale.set(s, H, s); lava.position.y = -4; g.add(lava);
      g.rotation.y = r() * PI * 2;
      return g;
    });
    // fix: lava strip geometry assumed uniform scale; strips use H-scaled y so tilt stays near the body slope (H ~ size*0.9)

    // ash clouds: dark smoke lit orange from below
    var smokeMat = keep(new T.MeshLambertMaterial({ vertexColors: true, emissive: 0x401006, flatShading: true }));
    var smokeGeo = (function () {
      var parts = [], r = prng(444), i;
      for (i = 0; i < 6; i++) {
        var a = r() * PI * 2, d = r() * 0.5, c = new T.Color().setRGB(0.1 + r() * 0.1, 0.045 + r() * 0.05, 0.04 + r() * 0.03);
        parts.push({ g: new T.IcosahedronGeometry(1, 0), m: M4(Math.cos(a) * d * 2.2, (r() - 0.3) * 0.4, Math.sin(a) * d * 1.2, 0.8 + r() * 0.7, 0.45 + r() * 0.35, 0.8 + r() * 0.6, r() * 3, r() * 3, r() * 3), c: c.getHex() });
      }
      return keep(mergeGeos(parts));
    })();
    call(ctx, 'replaceClouds', function (THREE_, r) {
      var g = new THREE_.Group(), m = new THREE_.Mesh(smokeGeo, smokeMat), s = 160 + r() * 220;
      m.scale.set(s, s * 0.6, s); m.rotation.y = r() * 6.28; g.add(m); return g;
    });

    /* ---------- the star: turbulent photosphere, corona, arcing flares */
    var sunGrp = new T.Group(), dist = 24000, SIZE = 26000;
    var sunMat = keep(new T.ShaderMaterial({
      uniforms: { uT: uT }, transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false, side: T.DoubleSide,
      vertexShader: 'varying vec2 vP; void main(){ vP=uv*2.0-1.0; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: 'uniform float uT; varying vec2 vP;' + GL_NOISE +
        'void main(){ vec2 p=vP; float r=length(p); float a=atan(p.y,p.x); float R=0.26; float t=uT;' +
        ' vec3 col=vec3(0.0);' +
        ' if(r<R){ float x=r/R; float mu=sqrt(max(1.0-x*x,0.0)); vec2 q=p/R;' +
        '  float g1=fbm(q*3.5+vec2(t*0.035,0.0)); float g2=fbm(q*9.0-vec2(0.0,t*0.06)+g1*2.0); float cell=fbm(q*20.0+g2*3.0+t*0.05);' +
        '  float spot=smoothstep(0.6,0.72,fbm(q*2.2+4.0+t*0.004))*0.45;' +
        '  col=mix(vec3(1.0,0.28,0.04),vec3(1.5,1.0,0.38),clamp(g2*1.5+cell*0.5,0.0,1.0));' +
        '  col*=0.45+0.55*pow(mu,0.7); col*=1.0-spot; col+=vec3(0.2,0.06,0.0)*pow(max(1.0-mu,0.0),2.0); col=min(col,vec3(1.55,1.3,0.85));' +
        '  col*=(1.0-smoothstep(R-0.012,R,r)); }' +
        ' float rr=max(r-R,0.0)/(1.0-R);' +
        ' float glow=exp(-rr*10.0)*0.85+exp(-rr*3.0)*0.22;' +
        ' float s1=fbm(vec2(a*3.0+t*0.02,rr*3.0-t*0.05)); float s2=fbm(vec2(a*8.0-t*0.03,rr*6.0+t*0.04));' +
        ' float ray=pow(clamp(s1*s2*3.4,0.0,1.5),2.0)*exp(-rr*4.5);' +
        ' vec3 cor=vec3(1.0,0.44,0.1)*(glow+ray*1.1); if(r>=R) col+=cor*smoothstep(R-0.001,R+0.01,r); else col+=cor*0.15;' +
        ' col*=(1.0-smoothstep(0.55,1.0,r)); gl_FragColor=vec4(col,1.0);}'
    }));
    var sunMesh = new T.Mesh(keep(new T.PlaneGeometry(SIZE, SIZE)), sunMat); sunMesh.frustumCulled = false; sunGrp.add(sunMesh);
    // flares: unit arcs in the sun plane, scaled, animated by shader (travelling pulse + breathing)
    var arcGeo = keep((function () {
      var n = 36, pos = [], uv = [], idx = [], i;
      for (i = 0; i <= n; i++) {
        var th = i / n * PI, cx = Math.cos(th), cy = Math.sin(th), nx = cx, ny = cy;
        pos.push(cx + nx * 0.06, cy + ny * 0.06, 0, cx - nx * 0.06, cy - ny * 0.06, 0); uv.push(i / n, 0, i / n, 1);
        if (i < n) { var a = i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
      }
      var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
    })());
    var flares = [], fk;
    for (fk = 0; fk < 9; fk++) {
      var fm = keep(new T.ShaderMaterial({
        uniforms: { uT: uT, uPh: { value: rnd() * 10 }, uSp: { value: 0.2 + rnd() * 0.35 } }, transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false, side: T.DoubleSide,
        vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
        fragmentShader: 'uniform float uT; uniform float uPh; uniform float uSp; varying vec2 vUv;' +
          'void main(){ float w=abs(vUv.y-0.5)*2.0; float prof=pow(max(1.0-w,0.0),1.6); float life=0.5+0.5*sin(uT*uSp+uPh); life=life*life;' +
          ' float pulse=0.55+0.45*sin(vUv.x*14.0-uT*2.4+uPh*3.0); float ends=sin(vUv.x*3.14159);' +
          ' vec3 c=mix(vec3(1.0,0.32,0.05),vec3(1.4,0.95,0.45),prof*prof); gl_FragColor=vec4(c*prof*pulse*(0.25+0.9*life)*(0.35+0.65*ends),1.0);}'
      }));
      var fmesh = new T.Mesh(arcGeo, fm), ang = rnd() * PI * 2, hw = 420 + rnd() * 900, hh = 500 + rnd() * 1800, limb = 0.26 * SIZE / 2 - 40;
      fmesh.position.set(Math.cos(ang) * (limb + hw * 0.0), Math.sin(ang) * limb, 40);
      fmesh.rotation.z = ang - PI / 2; fmesh.scale.set(hw, hh, 1); fmesh.userData.h = hh; fmesh.frustumCulled = false; sunGrp.add(fmesh); flares.push(fmesh);
    }
    sunGrp.renderOrder = -6; sunMesh.renderOrder = -6; flares.forEach(function (f) { f.renderOrder = -5; });
    addMesh(ctx, sunGrp);
    call(ctx, 'addAnimated', function (t) {
      if (!ctx.camera) return;
      sunGrp.position.copy(ctx.camera.position).addScaledVector(SUN, dist); sunGrp.lookAt(ctx.camera.position);
      for (var i = 0; i < flares.length; i++) flares[i].scale.y = flares[i].userData.h * (0.82 + 0.18 * Math.sin(t * 0.6 + i * 1.7));
    });

    /* ---------- hero scenery: obsidian spires with lava veins, volcanoes */
    var spGeos = [spireGeo(1), spireGeo(2), spireGeo(3), spireGeo(4)], volGeos = [volcanoGeo(1), volcanoGeo(2)];
    spGeos.forEach(keep); volGeos.forEach(keep);
    pick(ctx, 16, function (i, kk) {
      var side = kk % 2 ? 1 : -1, H = 1500 + rnd() * 4500, w = 260 + rnd() * 420 + H * 0.05, off = side * (2300 + rnd() * 3200), p = pAt(ctx, i, off, -700 - rnd() * 600);
      var m = new T.Mesh(spGeos[kk % 4], lavaMat); m.scale.set(w, H, w); m.position.set(p[0], p[1], p[2]); m.rotation.y = rnd() * 6.28; m.frustumCulled = false; addMesh(ctx, m);
    });
    var glow = glowTex(), glowMat = glow ? keep(new T.MeshBasicMaterial({ map: keep(tex(glow)), transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false, color: new T.Color(1.2, 0.8, 0.5) })) : null;
    var glowGeo = keep(new T.PlaneGeometry(1, 1)), glowSprites = [];
    pick(ctx, 5, function (i, kk) {
      var side = kk % 2 ? 1 : -1, off = side * (7000 + rnd() * 3000), p = pAt(ctx, i, off, -3200), W = 3600 + rnd() * 1800, H = 3600 + rnd() * 2000;
      var m = new T.Mesh(volGeos[kk % 2], lavaMat); m.scale.set(W, H, W); m.position.set(p[0], p[1], p[2]); m.frustumCulled = false; addMesh(ctx, m);
      if (glowMat) { var s = new T.Mesh(glowGeo, glowMat); s.scale.set(W * 1.3, W * 1.0, 1); s.position.set(p[0], p[1] + H * 0.98, p[2]); s.renderOrder = -3; s.frustumCulled = false; addMesh(ctx, s); glowSprites.push(s); }
    });
    call(ctx, 'addAnimated', function () {
      if (!ctx.camera) return;
      for (var i = 0; i < glowSprites.length; i++) glowSprites[i].lookAt(ctx.camera.position);
    });

    /* ---------- real CC0 rocks (Kenney Nature Kit, volcanic palette) via NatureKit: floating basalt debris, magma boulders, charred stumps ---------- */
    var natS = null;
    try {
      if (window.NatureKit && window.NaturePacks && NaturePacks.solar_rocks) {
        var SP = 'solar_rocks', SPATH = ctx.path || [];
        var BAS = { stone: 0x1c1512, dirt: 0x2a1610, grass: 0x2a1610, woodBark: 0x1a1210, _defaultMat: 0x1c1512 };
        var BAS2 = { stone: 0x302320, dirt: 0x3a1a0e, grass: 0x3a1a0e, woodBark: 0x241814, _defaultMat: 0x302320 };
        var MAG = { stone: [2.6, 0.55, 0.06], dirt: [1.8, 0.35, 0.04], grass: [1.8, 0.35, 0.04], woodBark: [2.2, 0.5, 0.05], _defaultMat: [2.6, 0.55, 0.06] };
        var CHAR = { stone: 0x14100e, dirt: 0x1a0f0a, grass: 0x1a0f0a, woodBark: 0x0e0a09, _defaultMat: 0x14100e };
        var yHi = function (x, z, pt) { return pt.p[1] + Math.sin(x * .0013 + z * .0021) * 1200 - 300; };
        var yLo = function (x, z, pt) { return pt.p[1] - 2600 + Math.sin(x * .0009 - z * .0016) * 900; };
        natS = NatureKit.scatter(ctx, { path: SPATH, groundY: yLo, seed: 9091, chunks: 5, far: 16000, items: [
          { pack: SP, palette: BAS, palKey: 'bas', ids: ['rock_tallA', 'rock_tallH', 'stone_tallB'], n: 110, h: [700, 2000], lat: [2600, 9000], bias: 1.3, spread: 700, y: yHi, tilt: .9, sway: 0, jitter: .35 },
          { pack: SP, palette: BAS2, palKey: 'bas2', ids: ['rock_largeA', 'rock_largeC'], n: 150, h: [200, 700], lat: [2200, 8000], spread: 800, y: yHi, tilt: 1.2, sway: 0, jitter: .4 },
          { pack: SP, palette: MAG, palKey: 'mag', ids: ['rock_largeE', 'rock_tallC'], n: 90, h: [250, 800], lat: [2200, 7500], spread: 900, y: yHi, tilt: 1.4, sway: 0, jitter: .25 },
          { pack: SP, palette: CHAR, palKey: 'char', ids: ['stump_oldTall'], n: 40, h: [400, 1000], lat: [2400, 7000], spread: 900, y: yHi, tilt: .6, sway: 0, jitter: .3 },
          { pack: SP, palette: BAS, palKey: 'bas', ids: ['rock_tallF', 'rock_tallJ'], n: 70, h: [2000, 5000], lat: [7000, 15000], spread: 1400, y: yLo, tilt: .25, sink: .15, sway: 0, jitter: .3 }
        ] });
      }
    } catch (e) { natS = null; }
    if (natS) call(ctx, 'addAnimated', function () { if (ctx.camera) natS.update(ctx.camera, uT.value); });

    /* ---------- low heat-haze bands near the horizon */
    var ft = fogTexture();
    if (ft) {
      var fogs = [], fg = keep(new T.PlaneGeometry(1, 1)), f;
      for (f = 0; f < 5; f++) {
        var ftx = keep(tex(ft)); ftx.repeat.set(2 + f % 2, 1);
        var fm2 = keep(new T.MeshBasicMaterial({ map: ftx, color: new T.Color(1.0, 0.42 + f * 0.04, 0.12), transparent: true, opacity: 0.1 - f * 0.012, blending: T.AdditiveBlending, depthWrite: false, fog: false, side: T.DoubleSide }));
        var mesh = new T.Mesh(fg, fm2); mesh.scale.set(60000, 2600 + f * 500, 1); mesh.renderOrder = -4; mesh.frustumCulled = false;
        fogs.push({ m: mesh, tx: ftx, y: 200 + f * 330, sp: 0.004 + f * 0.002 }); addMesh(ctx, mesh);
      }
      var fd = new T.Vector3(SUN.x, 0, SUN.z).normalize();
      call(ctx, 'addAnimated', function (t) {
        var cp = ctx.camera ? ctx.camera.position : null; if (!cp) return;
        for (var i = 0; i < fogs.length; i++) { var o = fogs[i]; o.tx.offset.x = (t * o.sp) % 1; o.m.position.set(cp.x + fd.x * 22000, o.y, cp.z + fd.z * 22000); o.m.lookAt(cp.x, o.y, cp.z); }
      });
    }

    /* ---------- embers (rising, additive) and ash flakes (falling): fully GPU animated, camera-wrapped */
    function particles(n, R, ember) {
      var base = new Float32Array(n * 3), seed = new Float32Array(n), i;
      for (i = 0; i < n; i++) { base[i * 3] = rnd(); base[i * 3 + 1] = rnd(); base[i * 3 + 2] = rnd(); seed[i] = rnd(); }
      var g = keep(new T.BufferGeometry()); g.setAttribute('position', new T.BufferAttribute(base, 3)); g.setAttribute('aS', new T.BufferAttribute(seed, 1));
      var m = keep(new T.ShaderMaterial({
        uniforms: { uT: uT, uCam: uCam, uR: { value: R } }, transparent: true, depthWrite: false, fog: false,
        blending: ember ? T.AdditiveBlending : T.NormalBlending,
        vertexShader: 'attribute float aS; uniform float uT; uniform vec3 uCam; uniform float uR; varying float vA; varying float vS;' +
          'void main(){ float R=uR; float D=2.0*R; vec3 p=position*D; float s=aS; ' +
          (ember ? 'p.y+=uT*(110.0+s*260.0); p.x+=sin(uT*(0.5+s)+s*40.0)*90.0+uT*60.0; p.z+=cos(uT*(0.4+s)+s*30.0)*90.0;'
                 : 'p.y-=uT*(50.0+s*90.0); p.x+=sin(uT*0.3+s*50.0)*160.0+uT*140.0; p.z+=cos(uT*0.25+s*20.0)*120.0;') +
          ' vec3 rel=mod(p-uCam+R,D)-R; vec3 w=uCam+rel; vec4 mv=viewMatrix*vec4(w,1.0); float dd=length(rel)/R; vA=(1.0-smoothstep(0.7,1.0,dd))*(0.55+0.45*sin(uT*(3.0+s*5.0)+s*60.0)); vS=s;' +
          ' gl_PointSize=clamp(' + (ember ? '(8.0+s*14.0)' : '(10.0+s*18.0)') + '*900.0/max(-mv.z,1.0),1.0,' + (ember ? '22.0' : '26.0') + '); gl_Position=projectionMatrix*mv; }',
        fragmentShader: 'varying float vA; varying float vS; void main(){ vec2 d=gl_PointCoord-0.5; float a=smoothstep(0.5,0.05,length(d));' +
          (ember ? ' vec3 c=mix(vec3(1.5,0.35,0.05),vec3(1.5,1.0,0.4),vS); gl_FragColor=vec4(c*a*vA,a*vA);}'
                 : ' vec3 c=mix(vec3(0.17,0.11,0.09),vec3(0.32,0.17,0.1),vS); gl_FragColor=vec4(c,a*vA*0.55);}')
      }));
      var pts = new T.Points(g, m); pts.frustumCulled = false; addMesh(ctx, pts);
    }
    particles(520, 2800, true);
    particles(360, 3200, false);
    particles(140, 7000, true);

    return function () {
      if (undo) undo(); if (natS) { try { natS.dispose(); } catch (e) {} natS = null; }
      for (var i = 0; i < disposables.length; i++) { try { disposables[i].dispose(); } catch (e) {} }
      disposables.length = 0;
    };
  }

  (window.ThemePack = window.ThemePack || []).push({ id: 'solar', name: 'Solar Annihilation', apply: themeSolar });
})();
