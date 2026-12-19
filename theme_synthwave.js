(function () {
  'use strict';
  var T = THREE;
  var PI = Math.PI;

  /* ------------------------------------------------------------ helpers */
  function call(ctx, name) {
    var a = Array.prototype.slice.call(arguments, 2);
    try { if (ctx && typeof ctx[name] === 'function') return ctx[name].apply(ctx, a); } catch (e) {}
  }
  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function cv(w, h) {
    try {
      var c = document.createElement('canvas'); c.width = w; c.height = h;
      var g = c.getContext('2d'); return { c: c, g: g, w: w, h: h };
    } catch (e) { return null; }
  }
  function fill(o, col) { o.g.fillStyle = col; o.g.fillRect(0, 0, o.w, o.h); }
  function grey(v) { v = Math.max(0, Math.min(255, v | 0)); return 'rgb(' + v + ',' + v + ',' + v + ')'; }
  // speckle noise wrapped around the tile edges (seamless)
  function speck(o, n, rnd, lo, hi, alpha, size) {
    var g = o.g, w = o.w, h = o.h;
    for (var i = 0; i < n; i++) {
      var v = lo + rnd() * (hi - lo), x = rnd() * w, y = rnd() * h, s = 1 + rnd() * size;
      g.fillStyle = 'rgba(' + (v | 0) + ',' + (v | 0) + ',' + (v | 0) + ',' + alpha + ')';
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
        var nx = (l - r) / 255 * k, ny = (u - dn) / 255 * k, nz = 1, il = 1 / Math.sqrt(nx * nx + ny * ny + 1);
        var i = (y * w + x) * 4;
        od[i] = (nx * il * 0.5 + 0.5) * 255; od[i + 1] = (ny * il * 0.5 + 0.5) * 255; od[i + 2] = (nz * il * 0.5 + 0.5) * 255; od[i + 3] = 255;
      }
      o.g.putImageData(out, 0, 0);
    } catch (e) {}
    return o;
  }
  function tex(o, nearest, rx, ry) {
    var t = new T.Texture(o.c || o);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    if (rx) t.repeat.set(rx, ry || rx);
    if (T.SRGBColorSpace) t.colorSpace = T.SRGBColorSpace;
    if (nearest) { t.magFilter = T.NearestFilter; t.minFilter = T.NearestFilter; t.generateMipmaps = false; }
    else t.anisotropy = 4;
    t.needsUpdate = true;
    return t;
  }
  // hex lattice, anisotropic so it tiles on w x h with cols x rows (rows even)
  function hexGrid(g, w, h, cols, rows, lw, stroke, fillFn) {
    var cw = w / cols, ph = h / rows, sx = cw / 1.7320508, sy = ph / 1.5;
    g.lineWidth = lw; g.strokeStyle = stroke;
    for (var r = -1; r <= rows; r++) for (var c = -1; c <= cols; c++) {
      var cx = c * cw + ((r & 1) ? cw / 2 : 0), cy = r * ph;
      g.beginPath();
      for (var k = 0; k < 6; k++) {
        var a = PI / 6 + k * PI / 3, x = cx + Math.cos(a) * sx, y = cy + Math.sin(a) * sy;
        if (k) g.lineTo(x, y); else g.moveTo(x, y);
      }
      g.closePath();
      if (fillFn) { var f = fillFn(c, r); if (f) { g.fillStyle = f; g.fill(); } }
      if (lw > 0) g.stroke();
    }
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
  function setEmissiveMap(ctx, o, intensity, hexCol) {
    var m = ctx.rampMat; if (!m || !o) return null;
    var t = tex(o);
    try {
      var b = m.map; if (b && b.repeat) t.repeat.copy(b.repeat);
      if (b && b.offset) t.offset.copy(b.offset);
      m.emissiveMap = t; if (m.emissive) m.emissive.setHex(hexCol); m.emissiveIntensity = intensity; m.needsUpdate = true;
    } catch (e) {}
    return function () { try { m.emissiveMap = null; m.needsUpdate = true; } catch (e) {} try { t.dispose(); } catch (e) {} };
  }
  function rampSet(ctx, col, nor, rough, ns) {
    call(ctx, 'setRampMaps', { map: col.c || col, normalMap: nor && (nor.c || nor), roughnessMap: rough && (rough.c || rough), normalScale: ns || [1, 1] });
  }
  function setProp(o, k, v) { try { if (o) o[k] = v; } catch (e) {} }
  function setHex(o, h) { try { if (o && o.color) o.color.setHex(h); } catch (e) {} }
  // merge list of {g: BufferGeometry, m: Matrix4, c: hex} into one non-indexed geometry with vertex colours
  function mergeGeos(parts, uvScale) {
    var P = [], N = [], U = [], C = [];
    parts.forEach(function (p) {
      var g = p.g.index ? p.g.toNonIndexed() : p.g.clone();
      g.applyMatrix4(p.m || new T.Matrix4());
      var pa = g.attributes.position.array, na = g.attributes.normal.array, ua = g.attributes.uv ? g.attributes.uv.array : null;
      var col = new T.Color(p.c === undefined ? 0xffffff : p.c);
      for (var i = 0; i < pa.length / 3; i++) {
        P.push(pa[i * 3], pa[i * 3 + 1], pa[i * 3 + 2]); N.push(na[i * 3], na[i * 3 + 1], na[i * 3 + 2]);
        U.push(ua ? ua[i * 2] : 0, ua ? ua[i * 2 + 1] : 0); C.push(col.r, col.g, col.b);
      }
      g.dispose();
    });
    var o = new T.BufferGeometry();
    o.setAttribute('position', new T.Float32BufferAttribute(P, 3));
    o.setAttribute('normal', new T.Float32BufferAttribute(N, 3));
    o.setAttribute('uv', new T.Float32BufferAttribute(U, 2));
    o.setAttribute('color', new T.Float32BufferAttribute(C, 3));
    return o;
  }
  function M4(x, y, z, sx, sy, sz, rx, ry, rz) {
    var m = new T.Matrix4();
    m.compose(new T.Vector3(x || 0, y || 0, z || 0), new T.Quaternion().setFromEuler(new T.Euler(rx || 0, ry || 0, rz || 0)), new T.Vector3(sx || 1, sy || 1, sz || 1));
    return m;
  }
  function boxP(x, y, z, w, h, d, c, ry) { return { g: new T.BoxGeometry(1, 1, 1), m: M4(x, y, z, w, h, d, 0, ry || 0, 0), c: c }; }
  function cylP(x, y, z, r1, r2, h, seg, c, rx, rz) { return { g: new T.CylinderGeometry(r2, r1, h, seg), m: M4(x, y, z, 1, 1, 1, rx || 0, 0, rz || 0), c: c }; }
  function triCount(g) { return g.index ? g.index.count / 3 : g.attributes.position.count / 3; }

  // camera-relative drifting particles that wrap around the camera
  function motes(ctx, n, R, cols, size, drift, opacity) {
    var pos = new Float32Array(n * 3), col = new Float32Array(n * 3), rnd = ctx.rnd || Math.random, i;
    for (i = 0; i < n; i++) {
      pos[i * 3] = (rnd() - 0.5) * 2 * R; pos[i * 3 + 1] = (rnd() - 0.5) * 2 * R; pos[i * 3 + 2] = (rnd() - 0.5) * 2 * R;
      var c = new T.Color(cols[i % cols.length]); col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    }
    var g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('color', new T.BufferAttribute(col, 3));
    var m = new T.PointsMaterial({ size: size, vertexColors: true, transparent: true, opacity: opacity, blending: T.AdditiveBlending, depthWrite: false, sizeAttenuation: true, fog: false });
    var pts = new T.Points(g, m); pts.frustumCulled = false; addMesh(ctx, pts);
    var D = 2 * R;
    call(ctx, 'addAnimated', function (t, dt) {
      var cp = ctx.camera ? ctx.camera.position : { x: 0, y: 0, z: 0 };
      dt = dt || 0.016;
      for (var j = 0; j < n; j++) {
        var k = j * 3;
        pos[k] += Math.sin(t * 0.7 + j) * drift * dt; pos[k + 1] += drift * 0.6 * dt; pos[k + 2] += Math.cos(t * 0.6 + j * 1.3) * drift * dt;
        pos[k] = cp.x + ((pos[k] - cp.x + R) % D + D) % D - R;
        pos[k + 1] = cp.y + ((pos[k + 1] - cp.y + R) % D + D) % D - R;
        pos[k + 2] = cp.z + ((pos[k + 2] - cp.z + R) % D + D) % D - R;
      }
      g.attributes.position.needsUpdate = true;
    });
  }
  // stars on a sphere that follows the camera
  function stars(ctx, n, rad, cols, size, minY) {
    var pos = new Float32Array(n * 3), col = new Float32Array(n * 3), rnd = ctx.rnd || Math.random;
    for (var i = 0; i < n; i++) {
      var u = rnd() * 2 - 1, a = rnd() * PI * 2, s = Math.sqrt(1 - u * u);
      if (u < minY) u = -u;
      pos[i * 3] = Math.cos(a) * s * rad; pos[i * 3 + 1] = u * rad; pos[i * 3 + 2] = Math.sin(a) * s * rad;
      var c = new T.Color(cols[i % cols.length]), b = 0.4 + rnd() * 0.6; col[i * 3] = c.r * b; col[i * 3 + 1] = c.g * b; col[i * 3 + 2] = c.b * b;
    }
    var g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('color', new T.BufferAttribute(col, 3));
    var pts = new T.Points(g, new T.PointsMaterial({ size: size, vertexColors: true, sizeAttenuation: false, transparent: true, depthWrite: false, fog: false }));
    pts.frustumCulled = false; addMesh(ctx, pts);
    call(ctx, 'addAnimated', function () { if (ctx.camera) pts.position.copy(ctx.camera.position); });
    return pts;
  }
  // billboard-ish sky plane that sits at a fixed world direction from the camera
  function skyPlane(ctx, mat, w, h, dir, dist) {
    var m = new T.Mesh(new T.PlaneGeometry(w, h), mat); m.frustumCulled = false; m.renderOrder = -5; addMesh(ctx, m);
    var d = new T.Vector3(dir[0], dir[1], dir[2]).normalize();
    call(ctx, 'addAnimated', function () {
      if (!ctx.camera) return;
      m.position.copy(ctx.camera.position).addScaledVector(d, dist); m.lookAt(ctx.camera.position);
    });
    return m;
  }
  function courseDir(ctx) {
    var p = ctx.path, a = p[0].p, b = p[p.length - 1].p, x = b[0] - a[0], z = b[2] - a[2], l = Math.sqrt(x * x + z * z) || 1;
    return [x / l, 0, z / l];
  }
  function beamGeo(h, r) {
    var g = new T.CylinderGeometry(r * 0.04, r, h, 20, 1, true), pa = g.attributes.position, c = new Float32Array(pa.count * 3);
    for (var i = 0; i < pa.count; i++) { var f = 1 - (h / 2 - pa.getY(i)) / h * 0.0; var t = (pa.getY(i) + h / 2) / h; f = Math.pow(t, 1.5); c[i * 3] = f; c[i * 3 + 1] = f; c[i * 3 + 2] = f; }
    g.setAttribute('color', new T.BufferAttribute(c, 3));
    return g;
  }


  /* ============================================================ SYNTHWAVE v2 */
  function swTextures() {
    var W = 256, H = 512, col = cv(W, H), ht = cv(W, H), ro = cv(W, H), em = cv(W, H), rnd = prng(84);
    if (!col) return null;
    // emissive grid: bright white-hot core, coloured mid glow, soft wide falloff (HDR via emissiveIntensity)
    function lines(g, onlyGlow) {
      var x, y, pass, cm = 'rgba(255,40,200,', cc = 'rgba(40,230,255,';
      for (pass = 0; pass < 4; pass++) {
        var lw = [18, 8, 3.4, 1.4][pass], a = [0.08, 0.22, 0.6, 1][pass];
        for (y = 0; y < H; y += 64) { g.fillStyle = (pass === 3 ? 'rgba(255,230,255,' : cm) + a + ')'; g.fillRect(0, y - lw / 2, W, lw); }
        for (x = 0; x < W; x += 32) {
          var c = (x / 32) % 4 === 0 ? cc : cm; g.fillStyle = (pass === 3 ? (c === cc ? 'rgba(210,255,255,' : 'rgba(255,225,250,') : c) + (x % 128 === 0 ? a : a * 0.7) + ')';
          g.fillRect(x - lw / 2, 0, lw, H); if (x === 0) g.fillRect(W - lw / 2, 0, lw, H);
        }
      }
      g.fillStyle = 'rgba(40,230,255,0.55)'; g.fillRect(0, 0, 10, H); g.fillRect(W - 10, 0, 10, H);
      g.fillStyle = 'rgba(255,255,255,0.95)'; g.fillRect(0, 0, 2, H); g.fillRect(W - 2, 0, 2, H);
    }
    // wet asphalt base: dark violet with aggregate grain and low-frequency patches
    var gr = col.g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#16033a'); gr.addColorStop(0.5, '#0b0224'); gr.addColorStop(1, '#16033a');
    col.g.fillStyle = gr; col.g.fillRect(0, 0, W, H);
    speck(col, 2600, rnd, 40, 190, 0.07, 2.4); speck(col, 90, rnd, 10, 40, 0.18, 14);
    lines(col.g); fill(em, '#000'); lines(em.g);
    // height: asphalt grain + grid grooves
    fill(ht, grey(150)); speck(ht, 3200, rnd, 110, 200, 0.5, 2.2);
    for (var y = 0; y < H; y += 64) { ht.g.fillStyle = grey(40); ht.g.fillRect(0, y - 2, W, 4); }
    for (var x = 0; x < W; x += 32) { ht.g.fillStyle = grey(50); ht.g.fillRect(x - 1.5, 0, 3, H); }
    // roughness: glossy slick asphalt, rougher grain flecks, grooves rougher
    fill(ro, grey(36)); speck(ro, 1800, rnd, 70, 150, 0.35, 3);
    ro.g.fillStyle = grey(130); for (y = 0; y < H; y += 64) ro.g.fillRect(0, y - 3, W, 6);
    return { col: col, nor: normalFrom(ht, 2.2), ro: ro, em: em };
  }
  function sunTexture() {
    var o = cv(512, 512); if (!o) return null; var g = o.g, i;
    var gr = g.createLinearGradient(0, 26, 0, 486); gr.addColorStop(0, '#fffbb0'); gr.addColorStop(0.3, '#ffcf3a'); gr.addColorStop(0.55, '#ff6a2e'); gr.addColorStop(0.78, '#ff2f8a'); gr.addColorStop(1, '#a01cff');
    g.fillStyle = gr; g.beginPath(); g.arc(256, 256, 232, 0, PI * 2); g.fill();
    g.globalCompositeOperation = 'destination-out';
    for (i = 0; i < 10; i++) { var y = 262 + i * 24, hh = 2 + i * 2.6; g.fillRect(0, y, 512, hh); }
    g.globalCompositeOperation = 'source-over';
    return o;
  }
  function fogTexture() {
    var o = cv(256, 64); if (!o) return null; var g = o.g;
    var gr = g.createLinearGradient(0, 0, 0, 64); gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.55, 'rgba(255,255,255,0.7)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 256, 64);
    var rnd = prng(5);
    for (var i = 0; i < 30; i++) { var x = rnd() * 256, w = 20 + rnd() * 60, rg = g.createRadialGradient(x, 32, 2, x, 32, w); rg.addColorStop(0, 'rgba(255,255,255,0.35)'); rg.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = rg; g.fillRect(x - w, 0, w * 2, 64); }
    return o;
  }
  function signTexture(seed) {
    var o = cv(256, 128); if (!o) return null; var g = o.g, rnd = prng(seed);
    g.fillStyle = '#05000f'; g.fillRect(0, 0, 256, 128);
    var cols = ['#ff2fb0', '#20f0ff', '#ffe84a'], c = cols[seed % 3];
    g.strokeStyle = c; g.shadowColor = c; g.shadowBlur = 14; g.lineWidth = 6; g.lineCap = 'round'; g.lineJoin = 'round';
    g.strokeRect(8, 8, 240, 112);
    for (var i = 0; i < 4; i++) {
      var x = 24 + i * 56, t = (rnd() * 4) | 0;
      g.beginPath();
      if (t === 0) { g.moveTo(x, 94); g.lineTo(x + 20, 34); g.lineTo(x + 40, 94); }
      else if (t === 1) { g.moveTo(x, 34); g.lineTo(x + 40, 34); g.lineTo(x, 94); g.lineTo(x + 40, 94); }
      else if (t === 2) { g.arc(x + 20, 64, 26, 0, PI * 2); }
      else { g.moveTo(x, 34); g.lineTo(x, 94); g.moveTo(x, 64); g.lineTo(x + 36, 64); g.moveTo(x + 36, 34); g.lineTo(x + 36, 94); }
      g.stroke();
    }
    return o;
  }
  function glowTex() {
    var o = cv(128, 128); if (!o) return null;
    var g = o.g.createRadialGradient(64, 64, 4, 64, 64, 64); g.addColorStop(0, 'rgba(255,60,170,0.6)'); g.addColorStop(1, 'rgba(255,60,170,0)');
    o.g.fillStyle = g; o.g.fillRect(0, 0, 128, 128); return o;
  }

  function themeSW(ctx) {
    var tx = swTextures(), rnd = ctx.rnd || Math.random, undo = null, disposables = [], uT = { value: 0 };
    function keep(o) { disposables.push(o); return o; }
    call(ctx, 'setSky', [0.012, 0.0, 0.07], [0.5, 0.05, 0.46], [1.0, 0.32, 0.5], 1.7);
    call(ctx, 'setEnv', 1.9);
    call(ctx, 'setLights', { hemi: 0.85, sun: 0.45, sunColor: 0xff70d0, hemiSky: 0x7a30ff, hemiGround: 0xff2fa0 });
    call(ctx, 'setTone', 1.1, 'aces');
    call(ctx, 'recolorRamps', [0xffffff, 0xdccdff, 0xffd8f4], 0.78, 1.2);
    call(ctx, 'rimColor', 0x20f0ff);
    try { if (ctx.rimMat) { if (ctx.rimMat.emissive) { ctx.rimMat.emissive.setHex(0x20f0ff); ctx.rimMat.emissiveIntensity = 3.8; } else if (ctx.rimMat.color) ctx.rimMat.color.multiplyScalar(2.6); } } catch (e) {}
    call(ctx, 'streakColor', 0x20f0ff);
    call(ctx, 'setHud', { font: '"Orbitron","Eurostile","Arial Black",sans-serif', accent: '#20f0ff', accent2: '#ff2fb0', text: '#ffe8ff' });
    call(ctx, 'setPost', { bloom: 1.0, bloomThreshold: 0.8, saturation: 1.25, contrast: 1.2, exposure: 0.95, tint: [1.04, 0.95, 1.1], lift: [0.03, 0, 0.06], vignette: 0.45, grain: 0.03, aberration: 0.0045, scanlines: 0.25, speedBlur: 0.3 });
    call(ctx, 'setGodRays', 0.6, [1.0, 0.45, 0.7]);
    call(ctx, 'setPixelation', 1);
    setProp(ctx.fog, 'near', 3000); setProp(ctx.fog, 'far', 26000);
    var rm = ctx.rampMat;
    if (tx) { rampSet(ctx, tx.col, tx.nor, tx.ro, [1.1, 1.1]); undo = setEmissiveMap(ctx, tx.em, 2.6, 0xffffff); }
    setProp(rm, 'roughness', 0.55); setProp(rm, 'metalness', 0.35); setProp(rm, 'envMapIntensity', 1.9);
    setProp(rm, 'clearcoat', 1); setProp(rm, 'clearcoatRoughness', 0.06);
    call(ctx, 'setRampFx', { macro: 0.2, wear: 0.15, detail: 0.35, scale: 1.2, wet: 0.5, wetColor: [0.55, 0.12, 0.6], dust: 0, clearcoat: 1, clearcoatRoughness: 0.05, iridescence: 0.4 });
    var sl = ctx.slabMat; if (sl) { setHex(sl, 0x0c0224); setProp(sl, 'roughness', 0.18); setProp(sl, 'metalness', 0.9); }
    if (ctx.clouds) ctx.clouds.visible = false;
    // slow breathing pulse on the grid emissive
    call(ctx, 'addAnimated', function (t) { if (rm) rm.emissiveIntensity = 2.6 + Math.sin(t * 1.6) * 0.5; uT.value = t; });

    var chrome = keep(new T.MeshStandardMaterial({ color: 0xdcd0ff, roughness: 0.08, metalness: 1, envMapIntensity: 2.6 }));
    try { chrome.iridescence = 0.8; chrome.iridescenceIOR = 1.6; } catch (e) {}
    var plateMat = keep(new T.MeshStandardMaterial({ color: 0x9a90c0, map: tx ? keep(tex(tx.col, false, 2, 2)) : null, roughness: 0.12, metalness: 0.9, emissive: 0x200040, emissiveIntensity: 0.8, envMapIntensity: 2.4 }));
    var underMat = keep(new T.MeshStandardMaterial({ color: 0x0a0220, roughness: 0.2, metalness: 0.9, envMapIntensity: 1.8 }));
    var lineC = keep(new T.LineBasicMaterial({ color: new T.Color(0.3, 2.2, 2.6), fog: false })), lineM = keep(new T.LineBasicMaterial({ color: new T.Color(2.6, 0.4, 1.9), fog: false }));
    var plateG = keep(new T.CylinderGeometry(1, 0.9, 1, 4, 1)), underG = keep(new T.CylinderGeometry(1, 0.05, 1, 4, 1));
    var edgeG = keep(new T.EdgesGeometry(plateG)), pyrGeo = keep(new T.ConeGeometry(1, 1, 4, 1)), pyrG = keep(new T.EdgesGeometry(pyrGeo));
    var octG = keep(new T.OctahedronGeometry(1, 0)), torG = keep(new T.TorusGeometry(1, 0.08, 8, 28));
    // palm with vertex-shader sway
    var palmParts = [], k;
    for (k = 0; k < 7; k++) { var tt = k / 7; palmParts.push({ g: new T.CylinderGeometry(7 - tt * 3, 8 - tt * 3, 70, 6), m: M4(tt * tt * 55, 35 + k * 66, 0, 1, 1, 1, 0, 0, -tt * 0.22), c: 0x0a0014 }); }
    for (k = 0; k < 9; k++) { var a = k / 9 * PI * 2; palmParts.push({ g: new T.ConeGeometry(16, 200, 3), m: M4(60 + Math.cos(a) * 82, 470 - Math.abs(Math.sin(a * 2)) * 24, Math.sin(a) * 82, 1, 1, 0.25, 0, -a, PI / 2 + 0.6), c: k % 2 ? 0x1a0030 : 0x0a0014 }); }
    var palmG = keep(mergeGeos(palmParts));
    var palmMat = keep(new T.ShaderMaterial({
      uniforms: { uT: uT, uGlow: { value: new T.Color(1.2, 0.2, 0.9) } }, vertexColors: true, fog: false,
      vertexShader: 'varying vec3 vC; varying float vH; uniform float uT; void main(){ vC=color; vec3 p=position; float h=max(p.y,0.0)/500.0; float ph=uT*1.3+p.x*0.01+p.z*0.013; p.x+=sin(ph)*28.0*h*h; p.z+=cos(ph*0.8)*18.0*h*h; p.y+=sin(ph*2.0+p.x*0.05)*5.0*h*step(0.8,h); vH=h; gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.0);}',
      fragmentShader: 'varying vec3 vC; varying float vH; uniform vec3 uGlow; void main(){ gl_FragColor=vec4(vC+uGlow*0.12*smoothstep(0.7,1.0,vH),1.0);}'
    }));

    call(ctx, 'replaceIslands', function (THREE_, r, size) {
      var g = new THREE_.Group(), cyan = r() < 0.5, lm = cyan ? lineC : lineM, lm2 = cyan ? lineM : lineC;
      var plate = new THREE_.Mesh(plateG, plateMat); plate.scale.set(size, 34, size); plate.position.y = -17; plate.rotation.y = PI / 4; g.add(plate);
      var edge = new THREE_.LineSegments(edgeG, lm); edge.scale.copy(plate.scale); edge.position.copy(plate.position); edge.rotation.y = plate.rotation.y; g.add(edge);
      var under = new THREE_.Mesh(underG, underMat); under.scale.set(size * 0.9, size * 0.8, size * 0.9); under.position.y = -34 - size * 0.4; under.rotation.y = PI; g.add(under);
      var kk = r();
      if (kk < 0.5) {
        var h = size * (0.8 + r() * 0.6), py = h / 2 + 160 + r() * 200;
        var cp = new THREE_.Mesh(pyrGeo, chrome); cp.scale.set(size * 0.55, h, size * 0.55); cp.position.y = py; cp.rotation.y = PI / 4; cp.userData.spin = 1; g.add(cp);
        var p = new THREE_.LineSegments(pyrG, lm2); p.scale.copy(cp.scale); p.scale.multiplyScalar(1.004); p.position.copy(cp.position); p.rotation.y = PI / 4; g.add(p);
        var pb = new THREE_.Mesh(octG, chrome); pb.scale.set(size * 0.16, size * 0.22, size * 0.16); pb.position.y = py - h * 0.75; pb.rotation.set(0.3, 0.4, 0); g.add(pb);
      }
      if (kk > 0.35) {
        var np = 1 + ((r() * 3) | 0), s = Math.max(0.7, size / 450);
        for (var i = 0; i < np; i++) { var pm = new THREE_.Mesh(palmG, palmMat), ang = r() * 6.28, dd = size * (0.2 + r() * 0.4); pm.scale.set(s, s * (0.8 + r() * 0.5), s); pm.position.set(Math.cos(ang) * dd, 0, Math.sin(ang) * dd); pm.rotation.y = r() * 6.28; g.add(pm); }
      }
      return g;
    });

    // giant striped sun + halo
    var st = sunTexture(), cd = courseDir(ctx), sunDir = [cd[0], 0.12, cd[2]];
    if (st) {
      var sm = keep(new T.MeshBasicMaterial({ map: keep(tex(st)), transparent: true, fog: false, depthWrite: false, toneMapped: false, color: new T.Color(1.5, 1.4, 1.4) }));
      skyPlane(ctx, sm, 14000, 14000, sunDir, 24000);
      var halo = glowTex();
      if (halo) skyPlane(ctx, keep(new T.MeshBasicMaterial({ map: keep(tex(halo)), transparent: true, blending: T.AdditiveBlending, fog: false, depthWrite: false })), 36000, 36000, sunDir, 24500);
    }
    // twinkling stars
    (function () {
      var n = 1300, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), ph = new Float32Array(n), cols = [0xffffff, 0xff9ae8, 0x9aeaff];
      for (var i = 0; i < n; i++) {
        var u = Math.abs(rnd() * 2 - 1) * 0.9 + 0.08, a = rnd() * PI * 2, s = Math.sqrt(1 - u * u), R = 20000;
        pos[i * 3] = Math.cos(a) * s * R; pos[i * 3 + 1] = u * R; pos[i * 3 + 2] = Math.sin(a) * s * R;
        var c = new T.Color(cols[i % 3]), b = 0.5 + rnd() * 0.8; col[i * 3] = c.r * b; col[i * 3 + 1] = c.g * b; col[i * 3 + 2] = c.b * b; ph[i] = rnd() * 6.28;
      }
      var g = keep(new T.BufferGeometry()); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('color', new T.BufferAttribute(col, 3)); g.setAttribute('ph', new T.BufferAttribute(ph, 1));
      var m = keep(new T.ShaderMaterial({ uniforms: { uT: uT }, transparent: true, depthWrite: false, fog: false, blending: T.AdditiveBlending,
        vertexShader: 'attribute vec3 color; attribute float ph; uniform float uT; varying vec3 vC; void main(){ float tw=0.55+0.45*sin(uT*(1.5+fract(ph)*2.0)+ph*9.0); vC=color*tw*1.6; vec4 mv=modelViewMatrix*vec4(position,1.0); gl_Position=projectionMatrix*mv; gl_PointSize=1.6+tw*1.2; }',
        fragmentShader: 'varying vec3 vC; void main(){ vec2 d=gl_PointCoord-0.5; float a=smoothstep(0.5,0.0,length(d)); gl_FragColor=vec4(vC*a,a); }' }));
      var pts = new T.Points(g, m); pts.frustumCulled = false; addMesh(ctx, pts);
      call(ctx, 'addAnimated', function () { if (ctx.camera) pts.position.copy(ctx.camera.position); });
    })();

    // wireframe mountains with a glowing ridge pulse travelling along them
    var mdark = keep(new T.MeshBasicMaterial({ color: 0x07001a, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }));
    function wireMat(c1, c2) {
      return keep(new T.ShaderMaterial({ uniforms: { uT: uT, c1: { value: new T.Color(c1) }, c2: { value: new T.Color(c2) } }, wireframe: true, fog: false,
        vertexShader: 'varying float vH; varying vec3 vW; void main(){ vH=position.y; vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
        fragmentShader: 'uniform float uT; uniform vec3 c1; uniform vec3 c2; varying float vH; varying vec3 vW; void main(){ float h=clamp(vH/2200.0,0.0,1.0); float pulse=pow(0.5+0.5*sin((vW.x+vW.z)*0.0011-uT*1.6),6.0); vec3 c=mix(c1,c2,h); c*=0.55+h*1.1+pulse*1.8; gl_FragColor=vec4(c,1.0); }' }));
    }
    var wireM = wireMat(new T.Color(2.2, 0.25, 1.5).getHex(), 0xffb0ff), wireC = wireMat(new T.Color(0.2, 1.6, 2.2).getHex(), 0xb0ffff);
    pick(ctx, 12, function (i, kk) {
      var side = kk % 2 ? 1 : -1, W = 5200 + rnd() * 3000, seg = 24, g = new T.PlaneGeometry(W, W, seg, seg), pa = g.attributes.position, ph = rnd() * 10, amp = 1800 + rnd() * 1800;
      for (var v = 0; v < pa.count; v++) {
        var x = pa.getX(v), y = pa.getY(v), d = Math.sqrt(x * x + y * y) / (W / 2), e = Math.max(0, 1 - d);
        var h = (1 - Math.abs(Math.sin(x * 0.0016 + ph) * Math.cos(y * 0.0013 + ph * 0.7))) * 0.7 + 0.3 * Math.abs(Math.sin(x * 0.004 + y * 0.003));
        pa.setZ(v, h * e * amp);
      }
      g.rotateX(-PI / 2); g.computeVertexNormals(); keep(g);
      var p = pAt(ctx, i, side * (6500 + rnd() * 3500), -2800 + rnd() * 600);
      var m1 = new T.Mesh(g, mdark), m2 = new T.Mesh(g, kk % 3 ? wireM : wireC);
      m1.position.set(p[0], p[1], p[2]); m2.position.copy(m1.position); m1.frustumCulled = m2.frustumCulled = false; addMesh(ctx, m1); addMesh(ctx, m2);
    });

    // hero chrome pyramids + floating chrome shapes with neon edge lines
    var big = [];
    pick(ctx, 10, function (i, kk) {
      var p = pAt(ctx, i, (kk % 2 ? 1 : -1) * (2400 + rnd() * 2200), 600 + rnd() * 2400), s = 320 + rnd() * 520, lm = kk % 2 ? lineC : lineM;
      var grp = new T.Group(), shape = kk % 3, geo = shape === 0 ? pyrGeo : octG, eg = shape === 0 ? pyrG : keep(new T.EdgesGeometry(octG));
      var m = new T.Mesh(geo, chrome); grp.add(m); var e = new T.LineSegments(eg, lm); e.scale.setScalar(1.006); grp.add(e);
      if (shape === 2) { var ring = new T.Mesh(torG, chrome); ring.scale.setScalar(1.7); ring.rotation.x = PI / 2; grp.add(ring); }
      grp.scale.set(s, s * (shape === 0 ? 1.3 : 1.2), s); grp.position.set(p[0], p[1], p[2]); addMesh(ctx, grp); big.push(grp);
    });
    call(ctx, 'addAnimated', function (t) { for (var i = 0; i < big.length; i++) { big[i].rotation.y = t * 0.3 * (i % 2 ? 1 : -1) + i; big[i].position.y += Math.sin(t * 0.8 + i) * 0.4; } });

    // low volumetric fog layers hugging the horizon (stacked additive gradient planes, slow drift)
    var ft = fogTexture();
    if (ft) {
      var fogs = [], fcols = [[1.0, 0.2, 0.7], [0.2, 0.8, 1.0], [0.9, 0.3, 0.9]], fg = keep(new T.PlaneGeometry(1, 1));
      for (var f = 0; f < 6; f++) {
        var ftx = keep(tex(ft)); ftx.repeat.set(2 + f % 2, 1); var fc = fcols[f % 3];
        var fm = keep(new T.MeshBasicMaterial({ map: ftx, color: new T.Color(fc[0], fc[1], fc[2]), transparent: true, opacity: 0.1 - f * 0.008, blending: T.AdditiveBlending, depthWrite: false, fog: false, side: T.DoubleSide }));
        var mesh = new T.Mesh(fg, fm); mesh.scale.set(60000, 2400 + f * 500, 1); mesh.renderOrder = -4; mesh.frustumCulled = false; fogs.push({ m: mesh, tx: ftx, y: 300 + f * 320, sp: 0.004 + f * 0.0015 });
        addMesh(ctx, mesh);
      }
      call(ctx, 'addAnimated', function (t) {
        var cp = ctx.camera ? ctx.camera.position : null; if (!cp) return;
        for (var i = 0; i < fogs.length; i++) { var o = fogs[i]; o.tx.offset.x = (t * o.sp) % 1; o.m.position.set(cp.x + cd[0] * 22000, o.y, cp.z + cd[2] * 22000); o.m.lookAt(cp.x, o.y, cp.z); }
      });
    }

    // laser sweeps from the horizon
    var lasers = [], lg = keep(new T.PlaneGeometry(1, 1)), lcols = [[0.3, 2.0, 2.4], [2.4, 0.3, 1.8], [2.2, 1.2, 0.3]];
    lg.translate(0, 0.5, 0);
    for (k = 0; k < 8; k++) {
      var lc = lcols[k % 3], lt = keep(glowTex());
      var lm3 = keep(new T.MeshBasicMaterial({ color: new T.Color(lc[0], lc[1], lc[2]), transparent: true, opacity: 0.35, blending: T.AdditiveBlending, depthWrite: false, fog: false, side: T.DoubleSide, map: lt ? keep(tex(lt)) : null }));
      var lmesh = new T.Mesh(lg, lm3), pp = pAt(ctx, Math.floor(ctx.path.length * (k + 0.5) / 8), (k % 2 ? 1 : -1) * (5000 + rnd() * 3000), -1500);
      lmesh.scale.set(120, 14000, 1); lmesh.position.set(pp[0], pp[1], pp[2]); lmesh.frustumCulled = false; addMesh(ctx, lmesh); lasers.push({ m: lmesh, a: rnd() * 6, s: 0.15 + rnd() * 0.25 });
    }
    call(ctx, 'addAnimated', function (t) { for (var i = 0; i < lasers.length; i++) { var o = lasers[i]; o.m.rotation.set(0, i * 1.3, Math.sin(t * o.s + o.a) * 0.55); o.m.rotation.order = 'YXZ'; } });

    // glowing glyph signs on poles
    var signs = [];
    for (k = 0; k < 3; k++) {
      var sc = signTexture(k + 1);
      if (!sc) continue;
      var smat = keep(new T.MeshBasicMaterial({ map: keep(tex(sc)), color: new T.Color(1.8, 1.8, 1.8), fog: false, toneMapped: false })), sgeo = keep(new T.PlaneGeometry(1, 0.5));
      pick(ctx, 4, function (i, kk) {
        var side = (kk + k) % 2 ? 1 : -1, p = pAt(ctx, Math.min(ctx.path.length - 1, i + k * 7), side * (2300 + rnd() * 900), 0);
        var w = 700 + rnd() * 500, hgt = 1400 + rnd() * 900, s = new T.Mesh(sgeo, smat); s.scale.set(w, w * 0.5, 1); s.position.set(p[0], p[1] + hgt, p[2]);
        s.rotation.y = Math.atan2(-ctx.path[i].f[0], -ctx.path[i].f[2]); s.userData.base = s.position.y; addMesh(ctx, s); signs.push(s);
      });
    }
    call(ctx, 'addAnimated', function (t) { for (var i = 0; i < signs.length; i++) signs[i].position.y = signs[i].userData.base + Math.sin(t * 0.7 + i) * 18; });

    // falling neon rain streaks (additive line segments wrapped around the camera)
    (function () {
      var n = 180, R = 2400, pos = new Float32Array(n * 6), col = new Float32Array(n * 6), hp = new Float32Array(n * 3), len = 120, i;
      for (i = 0; i < n; i++) {
        hp[i * 3] = (rnd() - 0.5) * 2 * R; hp[i * 3 + 1] = (rnd() - 0.5) * 2 * R; hp[i * 3 + 2] = (rnd() - 0.5) * 2 * R;
        var c = new T.Color(i % 2 ? 0x20f0ff : 0xff2fb0); col[i * 6] = c.r; col[i * 6 + 1] = c.g; col[i * 6 + 2] = c.b; col[i * 6 + 3] = c.r * 0.05; col[i * 6 + 4] = c.g * 0.05; col[i * 6 + 5] = c.b * 0.05;
      }
      var g = keep(new T.BufferGeometry()); g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('color', new T.BufferAttribute(col, 3));
      var ls = new T.LineSegments(g, keep(new T.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.6, blending: T.AdditiveBlending, depthWrite: false, fog: false }))); ls.frustumCulled = false; addMesh(ctx, ls);
      var D = 2 * R;
      call(ctx, 'addAnimated', function (t, dt) {
        var cp = ctx.camera ? ctx.camera.position : { x: 0, y: 0, z: 0 }; dt = dt || 0.016;
        for (var j = 0; j < n; j++) {
          hp[j * 3 + 1] -= 900 * dt;
          var x = cp.x + ((hp[j * 3] - cp.x + R) % D + D) % D - R, y = cp.y + ((hp[j * 3 + 1] - cp.y + R) % D + D) % D - R, z = cp.z + ((hp[j * 3 + 2] - cp.z + R) % D + D) % D - R;
          pos[j * 6] = x; pos[j * 6 + 1] = y + len; pos[j * 6 + 2] = z; pos[j * 6 + 3] = x; pos[j * 6 + 4] = y; pos[j * 6 + 5] = z;
        }
        g.attributes.position.needsUpdate = true;
      });
    })();
    motes(ctx, 220, 2600, [0x20f0ff, 0xff2fb0], 22, 110, 0.8);

    // real CC0 palms (Kenney Nature Kit, local pack) as dark magenta silhouettes via NatureKit.
    // y is path-relative like the rest of this theme (-2800 = base of the wire mountains).
    var nat = null;
    if (window.NatureKit && window.NaturePacks && NaturePacks.kenney_nature) {
      var SP = { leafsGreen: 0x3d0b57, leafsDark: 0x2a0740, grass: 0x2e0a48, woodBark: 0x1c0630, woodBarkDark: 0x12031f, wood: 0x24083d, dirt: 0x1a0530, dirtDark: 0x10021e, stone: 0x2b0c3c, stoneDark: 0x1a0528, colorRed: 0xff2fb0, colorYellow: 0xff8a2a, colorPurple: 0x9b3cff, colorTan: 0x7a2c8c, colorWhite: 0xd8a8ff };
      var palY = function (x, z, pt) { return pt.p[1] - 1700; };
      nat = NatureKit.scatter(ctx, { path: ctx.path, seed: 909, chunks: 6, far: 16000, items: [
        { pack: 'kenney_nature', palette: SP, palKey: 'synth', y: palY, ids: ['tree_palmDetailedTall', 'tree_palmTall', 'tree_palmBend', 'tree_palmDetailedShort'], n: 240, h: [2400, 3600], lat: [3400, 9000], bias: 1.3, spread: 500, sway: 0.015, jitter: 0.3 },
        { pack: 'kenney_nature', palette: SP, palKey: 'synth', y: palY, ids: ['tree_palmShort', 'tree_palm'], n: 90, h: [1400, 2200], lat: [2600, 6000], spread: 500, sway: 0.015, jitter: 0.3 }
      ] });
    }
    // real CC0 City Kit skyscrapers (nature/pack_synth.js, Kenney City Kit Commercial) recoloured to outrun violet/magenta/cyan.
    // Slender composed towers, placed by NatureKit at lat >= 3600 so the tall ones stay off the track.
    var nat2 = null;
    if (window.NatureKit && window.NaturePacks && NaturePacks.synth) {
      var synthY = function (x, z, pt) { return pt.p[1] - 2200; };
      nat2 = NatureKit.scatter(ctx, { path: ctx.path, seed: 1313, chunks: 6, far: 20000, items: [
        { pack: 'synth', ids: ['synth_tower_a', 'synth_tower_b', 'synth_tower_d', 'synth_tower_e'], n: 70, y: synthY, h: [1800, 4300], lat: [3600, 9000], bias: 1.5, spread: 600, sway: 0 }
      ] });
      // three huge retro sports cars as landmarks, each on a floating neon pad (built once, static, no per-frame work)
      var carTex = new T.TextureLoader().load((window.NATURE_BASE || 'nature/') + 'tex/synth_car.jpg');
      carTex.colorSpace = T.SRGBColorSpace; carTex.flipY = false; carTex.anisotropy = 4; keep(carTex);
      var carMat = keep(new T.MeshLambertMaterial({ map: carTex, side: T.DoubleSide }));
      var padG = keep(new T.CylinderGeometry(1, 1, 1, 8, 1)), ringG = keep(new T.TorusGeometry(1, 0.03, 6, 48));
      var padMat = keep(new T.MeshStandardMaterial({ color: 0x1a0630, emissive: 0xff2fb0, emissiveIntensity: 0.5, roughness: 0.25, metalness: 0.8 }));
      var ringMat = keep(new T.MeshBasicMaterial({ color: new T.Color(0.3, 2.2, 2.6), toneMapped: false, fog: false }));
      var carSpots = [[0.2, 1], [0.5, -1], [0.8, 1]], carNames = ['synth_car_race', 'synth_car_sedan', 'synth_car_race'];
      carSpots.forEach(function (sp, c) {
        var gc = NatureKit.geometry('synth', carNames[c]);
        if (!gc) return;
        var idx = Math.floor(sp[0] * (ctx.path.length - 1)), side = sp[1], R = 1300, L = 1800;
        var pp = pAt(ctx, idx, side * 4300, 320), grp = new T.Group();
        var pad = new T.Mesh(padG, padMat); pad.scale.set(R, 60, R); grp.add(pad);
        var ring = new T.Mesh(ringG, ringMat); ring.scale.setScalar(R); ring.rotation.x = Math.PI / 2; ring.position.y = 30; grp.add(ring);
        var car = new T.Mesh(gc, carMat); car.scale.setScalar(L / Math.max(1, gc.userData.w)); car.position.y = 30;
        var f = ctx.path[idx].f; car.rotation.y = Math.atan2(f[0], f[2]); grp.add(car);
        grp.position.set(pp[0], pp[1], pp[2]); addMesh(ctx, grp);
      });
    }

    // real CC0 neon signs (Kenney Neon Signs Pack, nature/pack_neon.js) floating over the city towers in magenta/cyan/yellow.
    // NatureKit has no emissive path, so the colours are bright vertex-colour palette values; placed at lat >= 3600 like the towers.
    var nat3 = null;
    if (window.NatureKit && window.NaturePacks && NaturePacks.neon) {
      var NEON = { Open: 0xff2fb0, Club: 0x20f0ff, Exit: 0xffe61a, Shop: 0xff2fb0 };
      var neonY = function (x, z, pt) { return pt.p[1] - 2200 + 700 + Math.abs(Math.sin(x * 0.0113 + z * 0.0071)) * 1400; };
      nat3 = NatureKit.scatter(ctx, { path: ctx.path, seed: 2024, chunks: 6, far: 20000, items: [
        { pack: 'neon', palette: NEON, palKey: 'neon', y: neonY, side2: true, ids: ['neon_open', 'neon_club', 'neon_exit', 'neon_shop'], n: 36, h: [170, 240], lat: [3600, 6200], bias: 1.4, spread: 700, sway: 0 }
      ] });
    }

    call(ctx, 'addAnimated', function (t) { if (nat) nat.update(ctx.camera, t); if (nat2) nat2.update(ctx.camera, t); if (nat3) nat3.update(ctx.camera, t); });

    // neon skyline blocks: a few far dark violet towers with a lit pink/cyan window grid (emissive look kept as backdrop)
    (function () {
      var wc = cv(64, 128); if (!wc) return;
      var wg = wc.g, wr = prng(606), x, y;
      wg.fillStyle = '#000'; wg.fillRect(0, 0, 64, 128);
      for (y = 6; y < 124; y += 12) for (x = 4; x < 60; x += 9) {
        var lit = wr() < 0.45, cc = wr() < 0.5 ? 'rgba(255,47,176,' : 'rgba(32,240,255,';
        wg.fillStyle = lit ? cc + (0.5 + wr() * 0.5) + ')' : 'rgba(40,10,70,0.6)';
        wg.fillRect(x, y, 5, 7);
      }
      var wt = keep(tex(wc));
      var bm = keep(new T.MeshStandardMaterial({ color: 0x1e0838, roughness: 0.5, metalness: 0.3, emissive: 0xffffff, emissiveMap: wt, emissiveIntensity: 1.4 }));
      var bg = keep(new T.BoxGeometry(1, 1, 1)), br = prng(707), k2;
      for (k2 = 0; k2 < 8 && ctx.path && ctx.path.length > 4; k2++) {
        var side = k2 % 2 ? 1 : -1, idx = Math.floor(br() * ctx.path.length), bw = 380 + br() * 420, bh = 2200 + br() * 3600, bd = 380 + br() * 380;
        var bp = pAt(ctx, idx, side * (9000 + br() * 3000), -2200 + bh / 2);
        var bmesh = new T.Mesh(bg, bm); bmesh.scale.set(bw, bh, bd); bmesh.position.set(bp[0], bp[1], bp[2]); bmesh.rotation.y = br() * 0.4 - 0.2;
        addMesh(ctx, bmesh);
      }
    })();

    return function () {
      if (undo) undo();
      if (nat) nat.dispose();
      if (nat2) nat2.dispose();
      if (nat3) nat3.dispose();
      for (var i = 0; i < disposables.length; i++) { try { disposables[i].dispose(); } catch (e) {} }
      disposables.length = 0;
    };
  }

  (window.ThemePack = window.ThemePack || []).push({ id: 'synthwave', name: 'Synthwave/Tron', apply: themeSW });
})();
