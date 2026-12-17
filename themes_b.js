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
    return function () { try { m.emissiveMap = null; m.needsUpdate = true; } catch (e) {} };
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

  /* ============================================================ ROCKET LEAGUE */
  function rlTextures() {
    var W = 256, H = 512, rnd = prng(77);
    var col = cv(W, H), ht = cv(W, H), ro = cv(W, H), em = cv(W, H);
    if (!col) return null;
    var g = col.g, i;
    fill(col, '#070d2c');
    var gr = g.createLinearGradient(0, 0, W, 0); gr.addColorStop(0, 'rgba(30,70,200,0.35)'); gr.addColorStop(0.5, 'rgba(10,20,80,0.0)'); gr.addColorStop(1, 'rgba(255,120,30,0.30)');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    hexGrid(g, W, H, 4, 6, 0, '#000', function (c, r) { var v = ((c * 7 + r * 13) % 5); return 'rgba(' + (30 + v * 12) + ',' + (60 + v * 16) + ',' + (150 + v * 14) + ',0.30)'; });
    hexGrid(g, W, H, 4, 6, 3, 'rgba(90,170,255,0.55)');
    hexGrid(g, W, H, 4, 6, 1, 'rgba(200,235,255,0.5)');
    speck(col, 1800, rnd, 120, 255, 0.05, 2);
    // lane lines
    g.fillStyle = 'rgba(60,200,255,0.9)'; g.fillRect(0, 0, 7, H); g.fillRect(W - 7, 0, 7, H);
    g.fillStyle = 'rgba(255,140,40,0.9)'; for (i = 0; i < 8; i++) g.fillRect(W / 2 - 3, i * 64 + 6, 6, 36);
    g.fillStyle = 'rgba(120,220,255,0.8)'; g.fillRect(0, 0, W, 5);
    // painted arrow chevrons
    g.strokeStyle = 'rgba(255,255,255,0.55)'; g.lineWidth = 5;
    for (i = 0; i < 2; i++) { var y0 = 190 + i * 22; g.beginPath(); g.moveTo(W / 2 - 40, y0 + 24); g.lineTo(W / 2, y0); g.lineTo(W / 2 + 40, y0 + 24); g.stroke(); }
    // height (panel seams)
    fill(ht, grey(150)); hexGrid(ht.g, W, H, 4, 6, 6, grey(40)); hexGrid(ht.g, W, H, 4, 6, 2, grey(210)); speck(ht, 2500, rnd, 120, 180, 0.15, 2);
    fill(ro, grey(70)); hexGrid(ro.g, W, H, 4, 6, 5, grey(210)); speck(ro, 1500, rnd, 40, 140, 0.2, 3);
    // emissive: glowing lines only
    fill(em, '#000');
    hexGrid(em.g, W, H, 4, 6, 4, 'rgba(30,110,255,0.35)'); hexGrid(em.g, W, H, 4, 6, 1.5, 'rgba(120,200,255,0.55)');
    em.g.fillStyle = 'rgba(80,220,255,1)'; em.g.fillRect(0, 0, 9, H); em.g.fillRect(W - 9, 0, 9, H); em.g.fillRect(0, 0, W, 6);
    em.g.fillStyle = 'rgba(255,130,30,1)'; for (i = 0; i < 8; i++) em.g.fillRect(W / 2 - 4, i * 64 + 6, 8, 36);
    return { col: col, nor: normalFrom(ht, 3.2), ro: ro, em: em };
  }
  function ballTexture() {
    var o = cv(256, 128), em = cv(256, 128), rnd = prng(5);
    if (!o) return null;
    fill(o, '#10163a'); hexGrid(o.g, 256, 128, 8, 6, 3, '#6aa8ff'); hexGrid(o.g, 256, 128, 8, 6, 0, '#000', function (c, r) { return (c + r) % 3 === 0 ? 'rgba(80,140,255,0.5)' : null; });
    speck(o, 400, rnd, 100, 255, 0.08, 2);
    fill(em, '#000'); hexGrid(em.g, 256, 128, 8, 6, 3, '#9ad0ff'); hexGrid(em.g, 256, 128, 8, 6, 0, '#000', function (c, r) { return (c + r) % 3 === 0 ? 'rgba(80,140,255,0.6)' : null; });
    return { col: o, em: em };
  }
  function themeRL(ctx) {
    var tx = rlTextures(), undo = null, rnd = ctx.rnd || Math.random;
    call(ctx, 'setSky', [0.01, 0.01, 0.07], [0.07, 0.05, 0.26], [0.2, 0.1, 0.45], 0.3);
    call(ctx, 'setEnv', 1.6);
    call(ctx, 'setLights', { hemi: 0.55, sun: 0.5, sunColor: 0xa8c4ff, hemiSky: 0x4048ff, hemiGround: 0xff7a22 });
    call(ctx, 'setTone', 1.1, 'aces');
    call(ctx, 'recolorRamps', [0xb6c8ff, 0xffc9a0, 0xa0d4ff, 0xffb0a0], 0.75, 1.2);
    call(ctx, 'rimColor', 0x2ab4ff);
    try { if (ctx.rimMat) { if (ctx.rimMat.emissive) { ctx.rimMat.emissive.setHex(0x2ab4ff); ctx.rimMat.emissiveIntensity = 3; } else if (ctx.rimMat.color) ctx.rimMat.color.multiplyScalar(2.2); } } catch (e) {}
    call(ctx, 'streakColor', 0x4cc8ff);
    call(ctx, 'setHud', { font: '"Impact","Arial Black",sans-serif', accent: '#2ab4ff', accent2: '#ff8a1e', text: '#ffffff' });
    call(ctx, 'setPost', { bloom: 1.15, bloomThreshold: 0.6, saturation: 1.18, contrast: 1.1, exposure: 1.05, tint: [0.96, 0.98, 1.06], lift: [0.0, 0.0, 0.03], vignette: 0.38, grain: 0.025, aberration: 0.0022, scanlines: 0, speedBlur: 0.6 });
    setProp(ctx.fog, 'near', 3500); setProp(ctx.fog, 'far', 24000);
    var rm = ctx.rampMat;
    if (tx) {
      rampSet(ctx, tx.col, tx.nor, tx.ro, [1.1, 1.1]);
      undo = setEmissiveMap(ctx, tx.em, 1.9, 0xffffff);
    }
    setProp(rm, 'roughness', 1); setProp(rm, 'metalness', 0.55); setProp(rm, 'envMapIntensity', 1.6);
    var sl = ctx.slabMat;
    if (sl) { setHex(sl, 0x0a1038); setProp(sl, 'roughness', 0.3); setProp(sl, 'metalness', 0.7); }
    call(ctx, 'setPixelation', 1);
    if (ctx.clouds) ctx.clouds.visible = false;

    // shared materials & geometry
    var blue = new T.MeshBasicMaterial({ color: 0x35b8ff }), orange = new T.MeshBasicMaterial({ color: 0xff8a22 });
    var plateMat = new T.MeshStandardMaterial({ color: 0xffffff, map: tx ? tex(tx.col, false, 2, 2) : null, roughness: 0.28, metalness: 0.6, emissive: 0x08184a, emissiveIntensity: 0.6, envMapIntensity: 1.5 });
    var underMat = new T.MeshStandardMaterial({ color: 0x0a0f30, roughness: 0.35, metalness: 0.7 });
    var frameMat = new T.MeshBasicMaterial({ vertexColors: true });
    var hexG = new T.CylinderGeometry(1, 1, 1, 6), underG = new T.CylinderGeometry(1, 0.14, 1, 6), ringG = new T.RingGeometry(0.86, 0.94, 6), ballG = new T.SphereGeometry(1, 20, 12);
    function frameGeo(c) {
      return mergeGeos([boxP(-500, 250, 0, 32, 500, 32, c), boxP(500, 250, 0, 32, 500, 32, c), boxP(0, 500, 0, 1032, 32, 32, c),
        boxP(-500, 130, -320, 22, 260, 22, c), boxP(500, 130, -320, 22, 260, 22, c), boxP(0, 260, -320, 1022, 22, 22, c),
        boxP(-500, 250, -160, 14, 14, 330, c), boxP(500, 250, -160, 14, 14, 330, c), boxP(0, 20, 0, 1032, 14, 14, c)]);
    }
    var frameB = frameGeo(0x35b8ff), frameO = frameGeo(0xff8a22);
    var bt = ballTexture();
    function ballMat(hexc) {
      return new T.MeshStandardMaterial({ color: 0xffffff, map: bt ? tex(bt.col) : null, emissive: hexc, emissiveMap: bt ? tex(bt.em) : null, emissiveIntensity: 1.6, roughness: 0.25, metalness: 0.5 });
    }
    var ballMatB = ballMat(0x3a9cff), ballMatO = ballMat(0xff7a1a);

    call(ctx, 'replaceIslands', function (THREE_, r, size) {
      var g = new THREE_.Group(), col = r() < 0.5, trim = col ? blue : orange;
      var plate = new THREE_.Mesh(hexG, plateMat); plate.scale.set(size, 38, size); plate.position.y = -19; g.add(plate);
      var band = new THREE_.Mesh(hexG, trim); band.scale.set(size * 1.015, 12, size * 1.015); band.position.y = -12; g.add(band);
      var ring = new THREE_.Mesh(ringG, trim); ring.scale.set(size, size, 1); ring.rotation.x = -PI / 2; ring.position.y = 1.5; g.add(ring);
      var under = new THREE_.Mesh(underG, underMat); under.scale.set(size * 0.97, size * 0.75, size * 0.97); under.position.y = -38 - size * 0.375; g.add(under);
      var k = r();
      if (k < 0.3) {
        var f = new THREE_.Mesh(col ? frameB : frameO, frameMat); var s = size / 520; f.scale.set(s, s, s); f.rotation.y = (r() < 0.5 ? 0 : PI) + (r() - 0.5) * 0.4; g.add(f);
      } else if (k < 0.65) {
        var pad = new THREE_.Mesh(hexG, r() < 0.5 ? orange : blue); pad.scale.set(size * 0.2, 3, size * 0.2); pad.position.set((r() - 0.5) * size * 0.8, 2, (r() - 0.5) * size * 0.8); g.add(pad);
        var pr = new THREE_.Mesh(ringG, col ? orange : blue); pr.scale.set(size * 0.3, size * 0.3, 1); pr.rotation.x = -PI / 2; pr.position.set(pad.position.x, 4, pad.position.z); g.add(pr);
      } else if (k < 0.85) {
        var b = new THREE_.Mesh(ballG, col ? ballMatB : ballMatO); var rr = size * (0.14 + r() * 0.08); b.scale.set(rr, rr, rr); b.position.set((r() - 0.5) * size * 0.5, rr + 3, (r() - 0.5) * size * 0.5); b.rotation.set(r() * 6, r() * 6, 0); g.add(b);
      }
      return g;
    });

    // floodlight beams
    var bg = beamGeo(5200, 520);
    var beamB = new T.MeshBasicMaterial({ color: 0x4aa8ff, vertexColors: true, transparent: true, opacity: 0.28, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false });
    var beamO = new T.MeshBasicMaterial({ color: 0xff9a40, vertexColors: true, transparent: true, opacity: 0.22, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false });
    var beams = [], lampG = new T.BoxGeometry(260, 60, 260);
    pick(ctx, 16, function (i, k) {
      var side = k % 2 ? 1 : -1, off = side * (2300 + rnd() * 1500), lp = pAt(ctx, i, off, 2400 + rnd() * 1400);
      var b = new T.Mesh(bg, k % 3 === 0 ? beamO : beamB);
      b.position.set(lp[0], lp[1] - 2600, lp[2]);
      b.rotation.set((rnd() - 0.5) * 0.35, 0, (rnd() - 0.5) * 0.35 + side * 0.25); addMesh(ctx, b);
      var lamp = new T.Mesh(lampG, k % 3 === 0 ? orange : blue); lamp.position.set(lp[0], lp[1], lp[2]); addMesh(ctx, lamp);
      beams.push({ m: b, ph: rnd() * 6, rz: b.rotation.z, rx: b.rotation.x });
    });
    call(ctx, 'addAnimated', function (t) { for (var i = 0; i < beams.length; i++) { var o = beams[i]; o.m.rotation.z = o.rz + Math.sin(t * 0.4 + o.ph) * 0.08; o.m.rotation.x = o.rx + Math.cos(t * 0.33 + o.ph) * 0.06; } });

    // huge goal frames standing beside the track + giant balls + hex pads
    pick(ctx, 8, function (i, k) {
      var side = k % 2 ? 1 : -1, p = pAt(ctx, i, side * (2600 + rnd() * 900), -300 + rnd() * 600), n = ctx.path[i];
      var f = new T.Mesh(k % 2 ? frameB : frameO, frameMat); var s = 2.2 + rnd(); f.scale.set(s, s, s);
      f.position.set(p[0], p[1], p[2]); f.rotation.y = Math.atan2(-n.f[2], n.f[0]) + (rnd() < 0.5 ? PI : 0); addMesh(ctx, f);
    });
    var balls = [];
    pick(ctx, 9, function (i, k) {
      var side = k % 2 ? 1 : -1, p = pAt(ctx, i, side * (3600 + rnd() * 2500), 1200 + rnd() * 1800), rr = 500 + rnd() * 600;
      var b = new T.Mesh(ballG, k % 2 ? ballMatB : ballMatO); b.scale.set(rr, rr, rr); b.position.set(p[0], p[1], p[2]); addMesh(ctx, b); balls.push({ m: b, y: p[1], ph: rnd() * 6 });
    });
    call(ctx, 'addAnimated', function (t) { for (var i = 0; i < balls.length; i++) { var b = balls[i]; b.m.rotation.y = t * 0.12 + i; b.m.rotation.x = t * 0.05; b.m.position.y = b.y + Math.sin(t * 0.5 + b.ph) * 120; } });
    pick(ctx, 22, function (i, k) {
      var p = pAt(ctx, i, (k % 2 ? 1 : -1) * (2000 + rnd() * 1800), -500 + rnd() * 1200);
      var d = new T.Mesh(hexG, k % 2 ? orange : blue); d.scale.set(180, 6, 180); d.position.set(p[0], p[1], p[2]); addMesh(ctx, d);
      var rg = new T.Mesh(ringG, k % 2 ? blue : orange); rg.scale.set(300, 300, 1); rg.rotation.x = -PI / 2; rg.position.set(p[0], p[1] + 8, p[2]); addMesh(ctx, rg);
    });
    // crowd lights
    var cn = 1800, cp = new Float32Array(cn * 3), cc = new Float32Array(cn * 3), palette = [[0.2, 0.6, 1], [1, 0.55, 0.15], [1, 1, 1], [0.6, 0.4, 1]];
    for (var j = 0; j < cn; j++) {
      var idx = Math.min(ctx.path.length - 1, Math.floor(rnd() * ctx.path.length)), side = rnd() < 0.5 ? -1 : 1, q = pAt(ctx, idx, side * (6500 + rnd() * 6000), -2500 + rnd() * 4000), pc = palette[(rnd() * 4) | 0];
      cp[j * 3] = q[0]; cp[j * 3 + 1] = q[1]; cp[j * 3 + 2] = q[2]; cc[j * 3] = pc[0]; cc[j * 3 + 1] = pc[1]; cc[j * 3 + 2] = pc[2];
    }
    var cg = new T.BufferGeometry(); cg.setAttribute('position', new T.BufferAttribute(cp, 3)); cg.setAttribute('color', new T.BufferAttribute(cc, 3));
    var crowd = new T.Points(cg, new T.PointsMaterial({ size: 90, vertexColors: true, transparent: true, opacity: 0.9, blending: T.AdditiveBlending, depthWrite: false, fog: false }));
    crowd.frustumCulled = false; addMesh(ctx, crowd);
    var cm = crowd.material;
    call(ctx, 'addAnimated', function (t) { cm.opacity = 0.7 + Math.sin(t * 7) * 0.12 + Math.sin(t * 2.1) * 0.1; });
    stars(ctx, 700, 16000, [0xffffff, 0xaac4ff], 1.6, 0.05);
    motes(ctx, 220, 2600, [0x4cc8ff, 0xff9a30], 26, 90, 0.8);
    return function () { if (undo) undo(); };
  }

  /* ============================================================ CS:GO / SOURCE */
  function csTextures() {
    var W = 256, H = 512, rnd = prng(31), col = cv(W, H), ht = cv(W, H), ro = cv(W, H);
    if (!col) return null;
    var g = col.g, i, x, y;
    fill(col, '#b9b7b0');
    for (i = 0; i < 40; i++) { var gx = rnd() * W, gy = rnd() * H, gr = g.createRadialGradient(gx, gy, 2, gx, gy, 40 + rnd() * 60); gr.addColorStop(0, 'rgba(90,85,75,0.16)'); gr.addColorStop(1, 'rgba(90,85,75,0)'); g.fillStyle = gr; g.fillRect(gx - 100, gy - 100, 200, 200); }
    speck(col, 6000, rnd, 60, 240, 0.09, 2);
    // concrete slab seams every 128 px
    for (x = 0; x < W; x += 128) { g.fillStyle = 'rgba(40,40,45,0.55)'; g.fillRect(x, 0, 2, H); g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(x + 2, 0, 1, H); }
    for (y = 0; y < H; y += 128) { g.fillStyle = 'rgba(40,40,45,0.55)'; g.fillRect(0, y, W, 2); g.fillStyle = 'rgba(255,255,255,0.35)'; g.fillRect(0, y + 2, W, 1); }
    // thin grid (surf-map prototype grid)
    g.fillStyle = 'rgba(70,90,120,0.22)'; for (x = 0; x < W; x += 32) g.fillRect(x, 0, 1, H); for (y = 0; y < H; y += 32) g.fillRect(0, y, W, 1);
    // blue / orange edge decals
    g.fillStyle = '#2f6fc6'; g.fillRect(0, 0, 14, H); g.fillStyle = '#e98a2c'; g.fillRect(W - 14, 0, 14, H);
    g.fillStyle = 'rgba(255,255,255,0.85)'; g.fillRect(14, 0, 3, H); g.fillRect(W - 17, 0, 3, H);
    for (i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#e8e8e0' : '#2a2c30'; g.fillRect(W / 2 - 3, i * 64, 6, 32); }
    // hazard chevrons
    for (i = 0; i < 6; i++) { g.fillStyle = i % 2 ? '#e0b020' : '#222'; g.beginPath(); g.moveTo(40 + i * 14, 256); g.lineTo(54 + i * 14, 256); g.lineTo(54 + i * 14 - 12, 276); g.lineTo(40 + i * 14 - 12, 276); g.fill(); }
    g.fillStyle = 'rgba(30,30,30,0.5)'; g.font = 'bold 28px Arial'; g.fillText('B', 120, 100); g.fillText('A', 120, 356);
    // height / rough
    fill(ht, grey(140)); speck(ht, 7000, rnd, 90, 190, 0.35, 2);
    for (x = 0; x < W; x += 128) { ht.g.fillStyle = grey(40); ht.g.fillRect(x, 0, 3, H); }
    for (y = 0; y < H; y += 128) { ht.g.fillStyle = grey(40); ht.g.fillRect(0, y, W, 3); }
    ht.g.fillStyle = grey(190); ht.g.fillRect(0, 0, 14, H); ht.g.fillRect(W - 14, 0, 14, H);
    fill(ro, grey(235)); speck(ro, 3000, rnd, 190, 255, 0.4, 3); ro.g.fillStyle = grey(150); ro.g.fillRect(0, 0, 14, H); ro.g.fillRect(W - 14, 0, 14, H);
    return { col: col, nor: normalFrom(ht, 2.2), ro: ro };
  }
  function crateTexture() {
    var o = cv(64, 64), rnd = prng(8); if (!o) return null; var g = o.g, i;
    fill(o, '#a07a42'); for (i = 0; i < 6; i++) { g.fillStyle = i % 2 ? '#94703a' : '#aa8248'; g.fillRect(0, i * 11, 64, 10); g.fillStyle = '#5a4020'; g.fillRect(0, i * 11 + 10, 64, 1); }
    speck(o, 300, rnd, 40, 160, 0.15, 2);
    g.strokeStyle = '#4a3418'; g.lineWidth = 5; g.strokeRect(2, 2, 60, 60); g.lineWidth = 4; g.beginPath(); g.moveTo(4, 4); g.lineTo(60, 60); g.moveTo(60, 4); g.lineTo(4, 60); g.stroke();
    g.fillStyle = '#c9a060'; g.fillRect(2, 2, 60, 1.5);
    return o;
  }
  function buildingTexture() {
    var o = cv(64, 128), rnd = prng(12); if (!o) return null; var g = o.g, x, y;
    fill(o, '#8d8f96'); speck(o, 300, rnd, 60, 200, 0.12, 2);
    for (y = 6; y < 120; y += 14) for (x = 5; x < 60; x += 14) { g.fillStyle = rnd() < 0.2 ? '#f2d98a' : '#2d3b52'; g.fillRect(x, y, 9, 8); g.fillStyle = 'rgba(255,255,255,0.2)'; g.fillRect(x, y, 9, 2); }
    return o;
  }
  function themeCS(ctx) {
    var tx = csTextures(), rnd = ctx.rnd || Math.random;
    call(ctx, 'setSky', [0.28, 0.5, 0.82], [0.86, 0.76, 0.62], [0.95, 0.6, 0.32], 1.0);
    call(ctx, 'setEnv', 0.6);
    call(ctx, 'setLights', { hemi: 1.05, sun: 0.65, sunColor: 0xfff0d8, hemiSky: 0xcfe0f5, hemiGround: 0xb59878 });
    call(ctx, 'setTone', 1.0, 'neutral');
    call(ctx, 'recolorRamps', [0xffffff, 0xe6eef8, 0xf8ece0], 0.88, 1.05);
    call(ctx, 'rimColor', 0xff9a3c);
    call(ctx, 'streakColor', 0xffd9a0);
    call(ctx, 'setHud', { font: '"Arial Narrow","Arial",sans-serif', accent: '#f0a030', accent2: '#4a90e0', text: '#f2f2ee' });
    call(ctx, 'setPost', { bloom: 0.12, bloomThreshold: 0.9, saturation: 0.82, contrast: 1.06, exposure: 1.0, tint: [1.02, 1.0, 0.97], lift: [0.01, 0.01, 0.0], vignette: 0.28, grain: 0.04, aberration: 0, scanlines: 0, speedBlur: 0.5 });
    call(ctx, 'setPixelation', 1);
    setProp(ctx.fog, 'near', 5000); setProp(ctx.fog, 'far', 30000);
    if (tx) rampSet(ctx, tx.col, tx.nor, tx.ro, [1.0, 1.0]);
    setProp(ctx.rampMat, 'roughness', 1); setProp(ctx.rampMat, 'metalness', 0); setProp(ctx.rampMat, 'envMapIntensity', 0.4);
    var sl = ctx.slabMat; if (sl) { setHex(sl, 0x6f7078); setProp(sl, 'roughness', 0.95); setProp(sl, 'metalness', 0); }

    var ct = crateTexture(), bt = buildingTexture();
    var concreteMat = new T.MeshStandardMaterial({ color: 0xffffff, map: tx ? tex(tx.col, false, 1.5, 1.5) : null, roughness: 0.95, metalness: 0 });
    var darkMat = new T.MeshStandardMaterial({ color: 0x55565c, roughness: 1 });
    var crateMat = new T.MeshStandardMaterial({ color: 0xffffff, map: ct ? tex(ct) : null, roughness: 0.9, vertexColors: true });
    var propMat = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0.1 });
    var lightMat = new T.MeshBasicMaterial({ color: 0xff3a2a });
    var slabG = new T.CylinderGeometry(1, 1, 1, 8), underG = new T.CylinderGeometry(1, 0.35, 1, 8), lightG = new T.SphereGeometry(1, 6, 4);
    // prefabs (units ~ 100)
    var crateStack = [
      mergeGeos([boxP(0, 50, 0, 100, 100, 100), boxP(110, 50, 10, 100, 100, 100, 0xdddddd, 0.2), boxP(55, 150, 5, 100, 100, 100, 0xffffff, 0.1)]),
      mergeGeos([boxP(0, 50, 0, 100, 100, 100), boxP(0, 150, 0, 100, 100, 100, 0xeeeeee, 0.35), boxP(0, 250, 0, 100, 100, 100, 0xffffff, 0.7), boxP(130, 50, -20, 100, 100, 100)]),
      mergeGeos([boxP(0, 80, 0, 160, 160, 160), boxP(190, 50, 20, 100, 100, 100, 0xdddddd, 0.5), boxP(-10, 210, 0, 120, 100, 120, 0xffffff, 0.3)])];
    var waterTower = mergeGeos([
      boxP(-60, 150, -60, 14, 300, 14, 0x707076), boxP(60, 150, -60, 14, 300, 14, 0x707076), boxP(-60, 150, 60, 14, 300, 14, 0x707076), boxP(60, 150, 60, 14, 300, 14, 0x707076),
      boxP(0, 120, -60, 130, 8, 8, 0x58585e), boxP(0, 220, 60, 130, 8, 8, 0x58585e), boxP(-60, 180, 0, 8, 8, 130, 0x58585e), boxP(60, 100, 0, 8, 8, 130, 0x58585e),
      cylP(0, 370, 0, 100, 100, 140, 12, 0x8a9aa8), cylP(0, 470, 0, 106, 4, 60, 12, 0x6a4a3a), boxP(0, 310, 0, 160, 10, 160, 0x4a4a50)]);
    var radioParts = [], ri;
    for (ri = 0; ri < 6; ri++) radioParts.push(cylP(0, 80 + ri * 160, 0, 33 - ri * 3.2, 30 - ri * 3.2, 160, 4, ri % 2 ? 0xe8e8e8 : 0xd23a2a));
    radioParts.push(cylP(0, 1040, 0, 3, 3, 160, 6, 0xcccccc), boxP(0, 600, 0, 140, 6, 6, 0x888888), boxP(0, 780, 0, 6, 6, 120, 0x888888), cylP(30, 700, 0, 10, 60, 14, 8, 0xdddddd, 0, PI / 2));
    var radioTower = mergeGeos(radioParts);
    var pallets = mergeGeos([boxP(0, 8, 0, 120, 8, 100, 0x9a7440), boxP(0, 30, 0, 120, 8, 100, 0x9a7440), boxP(-48, 19, 0, 14, 14, 100, 0x6a4c28), boxP(0, 19, 0, 14, 14, 100, 0x6a4c28), boxP(48, 19, 0, 14, 14, 100, 0x6a4c28),
      boxP(160, 40, 10, 100, 80, 100, 0x4a6a8a, 0.4), boxP(160, 120, 10, 70, 80, 70, 0x3a5878, 0.4), cylP(-120, 45, 40, 40, 40, 90, 10, 0xc04a30)]);
    var prefabs = [
      { g: crateStack[0], m: crateMat }, { g: crateStack[1], m: crateMat }, { g: crateStack[2], m: crateMat },
      { g: waterTower, m: propMat, s: 1 }, { g: radioTower, m: propMat, s: 1, light: 1080 }, { g: pallets, m: propMat }];
    call(ctx, 'replaceIslands', function (THREE_, r, size) {
      var g = new THREE_.Group();
      var slab = new THREE_.Mesh(slabG, concreteMat); slab.scale.set(size, 46, size); slab.position.y = -23; slab.rotation.y = r() * 6; g.add(slab);
      var under = new THREE_.Mesh(underG, darkMat); under.scale.set(size * 0.98, size * 0.45, size * 0.98); under.position.y = -46 - size * 0.225; under.rotation.y = slab.rotation.y; g.add(under);
      var n = 1 + (r() < 0.6 ? 1 : 0) + (r() < 0.25 ? 1 : 0), s = Math.max(0.6, size / 520);
      for (var i = 0; i < n; i++) {
        var pf = prefabs[(r() * prefabs.length) | 0], m = new THREE_.Mesh(pf.g, pf.m), ang = r() * 6.28, d = n === 1 ? 0.15 * size * r() : size * (0.25 + r() * 0.35);
        m.scale.set(s, s, s); m.position.set(Math.cos(ang) * d, 0, Math.sin(ang) * d); m.rotation.y = r() * 6.28; g.add(m);
        if (pf.light) { var l = new THREE_.Mesh(lightG, lightMat); l.scale.set(18 * s, 18 * s, 18 * s); l.position.set(m.position.x, pf.light * s, m.position.z); g.add(l); }
      }
      return g;
    });
    // low-poly flat clouds
    var cloudMat = new T.MeshLambertMaterial({ color: 0xf2f0ec, flatShading: true });
    var ico = new T.IcosahedronGeometry(1, 0);
    call(ctx, 'replaceClouds', function (THREE_, r) {
      var g = new THREE_.Group(), n = 2 + ((r() * 3) | 0);
      for (var i = 0; i < n; i++) { var m = new THREE_.Mesh(ico, cloudMat), s = 250 + r() * 300; m.scale.set(s * 1.5, s * 0.4, s); m.position.set((r() - 0.5) * 700, (r() - 0.5) * 60, (r() - 0.5) * 400); m.rotation.y = r() * 6; g.add(m); }
      return g;
    });
    // far skybox buildings
    var bgeoMat = new T.MeshLambertMaterial({ color: 0xffffff, map: bt ? tex(bt) : null, fog: true });
    pick(ctx, 26, function (i, k) {
      var side = k % 2 ? 1 : -1, p = pAt(ctx, i, side * (6000 + rnd() * 5000), -4500 + rnd() * 1500);
      var w = 900 + rnd() * 900, h = 1800 + rnd() * 3000, d = 900 + rnd() * 700;
      var bg = new T.BoxGeometry(w, h, d), uv = bg.attributes.uv; for (var u = 0; u < uv.count; u++) uv.setXY(u, uv.getX(u) * w / 500, uv.getY(u) * h / 900);
      var b = new T.Mesh(bg, bgeoMat); b.position.set(p[0], p[1] + h / 2, p[2]); b.rotation.y = rnd() * 3; addMesh(ctx, b);
      if (rnd() < 0.5) { var t = new T.Mesh(new T.BoxGeometry(w * 0.5, h * 0.25, d * 0.5), darkMat); t.position.set(p[0], p[1] + h + h * 0.125, p[2]); t.rotation.y = b.rotation.y; addMesh(ctx, t); }
    });
    motes(ctx, 140, 2400, [0xfff0d0, 0xe8e0d0], 14, 40, 0.5);
  }

  /* ============================================================ MINECRAFT */
  function mcTextures() {
    var W = 64, H = 128, col = cv(W, H), ht = cv(W, H), ro = cv(W, H); if (!col) return null;
    var rnd = prng(2024);
    function px(type, x, y, n) {
      var v;
      switch (type) {
        case 'stone': v = 112 + n * 34; return [v, v, v + 3, v, 225];
        case 'cobble': var b = (((x >> 2) * 31 + (y >> 2) * 17) % 5) * 12, e = ((x & 3) === 3 || (y & 3) === 3) ? -38 : 0; v = 100 + b + n * 22 + e; return [v, v, v, v, 235];
        case 'plank': var gap = (y % 4 === 3) ? -48 : 0; v = n * 26; return [168 + v + gap, 124 + v * 0.7 + gap, 70 + v * 0.4 + gap, 150 + gap, 200];
        case 'sand': v = n * 22; return [222 + v * 0.5 - 12, 208 + v * 0.5 - 12, 150 + v - 10, 150 + n * 40, 250];
        case 'tnt': if (y >= 5 && y <= 10) { v = (y === 5 || y === 10) ? 40 : 235; return [v, v, v, 140, 200]; } return [200 + n * 26, 38 + n * 20, 28 + n * 14, 130 + n * 30, 190];
        default: var s = ((x + y * 2) % 7 < 2) ? 24 : 0; return [138 + s + n * 20, 196 + s * 0.6 + n * 14, 240, 160 + s, 35]; // ice
      }
    }
    for (var cy = 0; cy < 8; cy++) for (var cx = 0; cx < 4; cx++) {
      var type, rr = rnd();
      if (cx === 0 || cx === 3) type = 'ice';
      else if (cx === 1 && cy === 3) type = 'tnt';
      else type = rr < 0.5 ? 'stone' : rr < 0.78 ? 'cobble' : rr < 0.9 ? 'plank' : 'sand';
      for (var y = 0; y < 16; y++) for (var x = 0; x < 16; x++) {
        var p = px(type, x, y, rnd()), X = cx * 16 + x, Y = cy * 16 + y;
        col.g.fillStyle = 'rgb(' + (p[0] | 0) + ',' + (p[1] | 0) + ',' + (p[2] | 0) + ')'; col.g.fillRect(X, Y, 1, 1);
        ht.g.fillStyle = grey(p[3]); ht.g.fillRect(X, Y, 1, 1); ro.g.fillStyle = grey(p[4]); ro.g.fillRect(X, Y, 1, 1);
      }
    }
    return { col: col, nor: normalFrom(ht, 2.4), ro: ro };
  }
  function mcSprite(kind) {
    var o = cv(16, 16), rnd = prng(kind === 'sun' ? 3 : 4); if (!o) return null;
    for (var y = 0; y < 16; y++) for (var x = 0; x < 16; x++) {
      var d = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5)), c;
      if (kind === 'sun') { c = d < 4 ? [255, 250, 200] : d < 6 ? [255, 225, 80] : [255, 200, 40]; }
      else { var crater = ((x - 4) * (x - 4) + (y - 5) * (y - 5) < 5) || ((x - 11) * (x - 11) + (y - 10) * (y - 10) < 6); c = crater ? [150, 160, 180] : [225 + rnd() * 20, 232 + rnd() * 15, 245]; }
      o.g.fillStyle = 'rgb(' + c[0] + ',' + c[1] + ',' + c[2] + ')'; o.g.fillRect(x, y, 1, 1);
    }
    return o;
  }
  // tiny voxel mesh builder
  function VB() { return { p: [], n: [], c: [], t: 0 }; }
  var FACES = [
    { n: [0, 1, 0], v: [[0, 1, 0], [0, 1, 1], [1, 1, 1], [1, 1, 0]], sh: 1 },
    { n: [1, 0, 0], v: [[1, 0, 0], [1, 1, 0], [1, 1, 1], [1, 0, 1]], sh: 0.8 },
    { n: [-1, 0, 0], v: [[0, 0, 1], [0, 1, 1], [0, 1, 0], [0, 0, 0]], sh: 0.8 },
    { n: [0, 0, 1], v: [[1, 0, 1], [1, 1, 1], [0, 1, 1], [0, 0, 1]], sh: 0.65 },
    { n: [0, 0, -1], v: [[0, 0, 0], [0, 1, 0], [1, 1, 0], [1, 0, 0]], sh: 0.65 }];
  function vface(b, f, x, y, z, sx, sy, sz, rgb) {
    var F = FACES[f], sh = F.sh, i, order = [0, 1, 2, 0, 2, 3];
    for (i = 0; i < 6; i++) {
      var v = F.v[order[i]];
      b.p.push(x + v[0] * sx, y + v[1] * sy, z + v[2] * sz); b.n.push(F.n[0], F.n[1], F.n[2]); b.c.push(rgb[0] * sh, rgb[1] * sh, rgb[2] * sh);
    }
    b.t += 2;
  }
  function vbox(b, x, y, z, sx, sy, sz, rgb, noBottom) { for (var f = 0; f < 5; f++) vface(b, f, x, y, z, sx, sy, sz, rgb); }
  function vgeo(b) {
    var g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(b.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(b.n, 3)); g.setAttribute('color', new T.Float32BufferAttribute(b.c, 3));
    return g;
  }
  function jit(c, r, a) { var j = 1 + (r() - 0.5) * a; return [c[0] * j, c[1] * j, c[2] * j]; }
  function themeMC(ctx) {
    var tx = mcTextures(), rnd = ctx.rnd || Math.random;
    call(ctx, 'setSky', [0.36, 0.6, 0.98], [0.56, 0.76, 1.0], [0.74, 0.88, 1.0], 0.2);
    call(ctx, 'setEnv', 0.2);
    call(ctx, 'setLights', { hemi: 1.0, sun: 0.9, sunColor: 0xfff6dc, hemiSky: 0xcfe4ff, hemiGround: 0x8a9a6a });
    call(ctx, 'setTone', 1.0, 'linear');
    call(ctx, 'recolorRamps', [0xffffff], 0.92, 1.05);
    call(ctx, 'rimColor', 0xffd23a);
    call(ctx, 'streakColor', 0xffffff);
    call(ctx, 'setHud', { font: '"Courier New","Lucida Console",monospace', accent: '#7ee34a', accent2: '#ffd23a', text: '#ffffff' });
    call(ctx, 'setPost', { bloom: 0, bloomThreshold: 1, saturation: 1.15, contrast: 1.04, exposure: 1, tint: [1, 1, 1], lift: [0, 0, 0], vignette: 0.1, grain: 0, aberration: 0, scanlines: 0, speedBlur: 0.4 });
    call(ctx, 'setPixelation', 4);
    setProp(ctx.fog, 'near', 4500); setProp(ctx.fog, 'far', 22000);
    if (tx) {
      var m = tex(tx.col, true), n = tex(tx.nor, true), r = tex(tx.ro, true);
      call(ctx, 'setRampMaps', { map: m, normalMap: n, roughnessMap: r, normalScale: [0.8, 0.8] });
    }
    setProp(ctx.rampMat, 'roughness', 1); setProp(ctx.rampMat, 'metalness', 0); setProp(ctx.rampMat, 'envMapIntensity', 0.2);
    var sl = ctx.slabMat; if (sl) { setHex(sl, 0x7b5b3a); setProp(sl, 'roughness', 1); setProp(sl, 'metalness', 0); }

    var blockMat = new T.MeshLambertMaterial({ vertexColors: true });
    var cloudMat = new T.MeshBasicMaterial({ vertexColors: true });
    var GRASS = [0.36, 0.72, 0.2], DIRT = [0.52, 0.36, 0.22], STONE = [0.5, 0.5, 0.52], LOG = [0.4, 0.3, 0.16], LEAF = [0.2, 0.55, 0.14], SAND = [0.85, 0.8, 0.5];
    call(ctx, 'replaceIslands', function (THREE_, r, size) {
      var n = 9, c = size * 2 / n, half = n / 2, b = VB(), cols = [], x, z, i;
      var sandy = r() < 0.2, ph = r() * 9;
      for (x = 0; x < n; x++) { cols.push([]); for (z = 0; z < n; z++) {
        var dx = x + 0.5 - half, dz = z + 0.5 - half, d = Math.sqrt(dx * dx + dz * dz) / half + (Math.sin(x * 1.7 + ph) + Math.cos(z * 2.1 + ph)) * 0.05;
        if (d > 0.98) { cols[x].push(null); continue; }
        cols[x].push({ top: r() < 0.16 ? -1 : 0, bot: 1 + Math.floor((1 - d) * 4.2 + r() * 1.3), j: r() });
      } }
      function has(cx, cz, L) { if (cx < 0 || cz < 0 || cx >= n || cz >= n) return false; var q = cols[cx][cz]; return !!q && L >= q.top && L < q.bot; }
      var dirs = [[1, 0, 1], [-1, 0, 2], [0, 1, 3], [0, -1, 4]];
      for (x = 0; x < n; x++) for (z = 0; z < n; z++) {
        var q = cols[x][z]; if (!q) continue;
        var ox = (x - half) * c, oz = (z - half) * c;
        vface(b, 0, ox, (-q.top) * c, oz, c, c, c, jit(sandy ? SAND : GRASS, r, 0.18));
        for (var L = q.top; L < q.bot; L++) for (i = 0; i < 4; i++) {
          var dd = dirs[i]; if (has(x + dd[0], z + dd[1], L)) continue;
          var rel = L - q.top, base = rel === 0 ? (sandy ? SAND : GRASS) : rel < 3 ? (sandy ? SAND : DIRT) : STONE;
          vface(b, dd[2], ox, -(L + 1) * c, oz, c, c, c, jit(base, r, 0.16));
        }
      }
      if (b.t > 0 && r() < 0.7 && !sandy) { // tree
        var tx_ = 2 + ((r() * (n - 4)) | 0), tz = 2 + ((r() * (n - 4)) | 0), q2 = cols[tx_][tz];
        if (q2) {
          var ty = (-q2.top) * c, ox2 = (tx_ - half) * c, oz2 = (tz - half) * c, h = 3;
          for (i = 0; i < h; i++) vbox(b, ox2, ty + i * c, oz2, c, c, c, jit(LOG, r, 0.12));
          vbox(b, ox2 - c, ty + h * c, oz2 - c, c * 3, c, c * 3, jit(LEAF, r, 0.2));
          vbox(b, ox2 - c, ty + (h + 1) * c, oz2 - c, c * 3, c, c * 3, jit(LEAF, r, 0.2));
          vbox(b, ox2, ty + (h + 2) * c, oz2, c, c, c, jit(LEAF, r, 0.2));
        }
      }
      var g = new THREE_.Group(), mesh = new THREE_.Mesh(vgeo(b), blockMat); g.add(mesh);
      return g;
    });
    call(ctx, 'replaceClouds', function (THREE_, r) {
      var b = VB(), k = 3 + ((r() * 3) | 0), u = 220 + ((r() * 3) | 0) * 60;
      for (var i = 0; i < k; i++) vbox(b, ((i % 3) - 1) * u * (1 + r() * 0.5), (r() < 0.2 ? u * 0.4 : 0), (((i / 3) | 0) - 0.5) * u * 1.4, u * (1 + (r() * 2 | 0) * 0.5), u * 0.4, u * (1 + (r() * 2 | 0) * 0.5), [1 - r() * 0.04, 1 - r() * 0.04, 1]);
      var g = new THREE_.Group(); g.add(new THREE_.Mesh(vgeo(b), cloudMat)); return g;
    });
    // blocky sun and moon
    var s1 = mcSprite('sun'), s2 = mcSprite('moon');
    if (s1 && s2) {
      var cd = courseDir(ctx);
      skyPlane(ctx, new T.MeshBasicMaterial({ map: tex(s1, true), fog: false, depthWrite: false, toneMapped: false }), 4200, 4200, [cd[0] * 0.5 - 0.3, 0.75, cd[2] * 0.5 - 0.2], 16000);
      skyPlane(ctx, new T.MeshBasicMaterial({ map: tex(s2, true), fog: false, depthWrite: false, toneMapped: false }), 2600, 2600, [-cd[0] * 0.5 + 0.3, 0.55, -cd[2] * 0.5 + 0.2], 16000);
    }
  }

  /* ============================================================ SYNTHWAVE */
  function swTextures() {
    var W = 256, H = 512, col = cv(W, H), ht = cv(W, H), ro = cv(W, H), em = cv(W, H), rnd = prng(84);
    if (!col) return null;
    function lines(g, glow) {
      var x, y, pass, cols = ['rgba(255,40,200,', 'rgba(40,230,255,'];
      for (pass = 0; pass < 3; pass++) {
        var lw = [9, 4, 1.6][pass], a = [0.14, 0.4, 1][pass];
        for (y = 0; y < H; y += 64) { g.fillStyle = cols[0] + a + ')'; g.fillRect(0, y - lw / 2, W, lw); g.fillRect(0, y + H - lw / 2, W, lw); }
        for (x = 0; x <= W; x += 32) { g.fillStyle = cols[(x / 32) % 4 === 0 ? 1 : 0] + (x % 128 === 0 ? a : a * 0.7) + ')'; g.fillRect(x - lw / 2, 0, lw, H); }
      }
      g.fillStyle = 'rgba(40,230,255,1)'; g.fillRect(0, 0, 8, H); g.fillRect(W - 8, 0, 8, H);
      g.fillStyle = 'rgba(255,255,255,0.9)'; g.fillRect(0, 0, 2, H); g.fillRect(W - 2, 0, 2, H);
    }
    var gr = col.g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, '#12012e'); gr.addColorStop(0.5, '#0a0120'); gr.addColorStop(1, '#12012e');
    col.g.fillStyle = gr; col.g.fillRect(0, 0, W, H);
    speck(col, 1200, rnd, 60, 200, 0.05, 2);
    lines(col.g); fill(em, '#000'); lines(em.g);
    fill(ht, grey(150)); for (var y = 0; y < H; y += 64) { ht.g.fillStyle = grey(40); ht.g.fillRect(0, y - 2, W, 4); } for (var x = 0; x <= W; x += 32) { ht.g.fillStyle = grey(50); ht.g.fillRect(x - 1.5, 0, 3, H); }
    fill(ro, grey(40)); ro.g.fillStyle = grey(150); for (y = 0; y < H; y += 64) ro.g.fillRect(0, y - 3, W, 6);
    return { col: col, nor: normalFrom(ht, 2.4), ro: ro, em: em };
  }
  function sunTexture() {
    var o = cv(512, 512); if (!o) return null; var g = o.g, i;
    var gr = g.createLinearGradient(0, 40, 0, 480); gr.addColorStop(0, '#fff35a'); gr.addColorStop(0.45, '#ff9a2e'); gr.addColorStop(0.75, '#ff2f8a'); gr.addColorStop(1, '#b01cff');
    g.fillStyle = gr; g.beginPath(); g.arc(256, 256, 230, 0, PI * 2); g.fill();
    g.globalCompositeOperation = 'destination-out';
    for (i = 0; i < 9; i++) { var y = 270 + i * 26, hh = 3 + i * 2.6; g.fillRect(0, y, 512, hh); }
    g.globalCompositeOperation = 'source-over';
    return o;
  }
  function themeSW(ctx) {
    var tx = swTextures(), rnd = ctx.rnd || Math.random, undo = null;
    call(ctx, 'setSky', [0.01, 0.0, 0.06], [0.45, 0.04, 0.42], [1.0, 0.3, 0.55], 1.6);
    call(ctx, 'setEnv', 1.4);
    call(ctx, 'setLights', { hemi: 0.9, sun: 0.4, sunColor: 0xff70d0, hemiSky: 0x7a30ff, hemiGround: 0xff2fa0 });
    call(ctx, 'setTone', 1.1, 'aces');
    call(ctx, 'recolorRamps', [0xffffff, 0xd8c8ff, 0xffd0f0], 0.8, 1.2);
    call(ctx, 'rimColor', 0x20f0ff);
    try { if (ctx.rimMat) { if (ctx.rimMat.emissive) { ctx.rimMat.emissive.setHex(0x20f0ff); ctx.rimMat.emissiveIntensity = 3.5; } else if (ctx.rimMat.color) ctx.rimMat.color.multiplyScalar(2.4); } } catch (e) {}
    call(ctx, 'streakColor', 0x20f0ff);
    call(ctx, 'setHud', { font: '"Orbitron","Eurostile","Arial Black",sans-serif', accent: '#20f0ff', accent2: '#ff2fb0', text: '#ffe8ff' });
    call(ctx, 'setPost', { bloom: 1.7, bloomThreshold: 0.5, saturation: 1.35, contrast: 1.15, exposure: 1.05, tint: [1.04, 0.96, 1.08], lift: [0.02, 0, 0.04], vignette: 0.45, grain: 0.03, aberration: 0.006, scanlines: 0.35, speedBlur: 0.7 });
    call(ctx, 'setPixelation', 1);
    setProp(ctx.fog, 'near', 3000); setProp(ctx.fog, 'far', 26000);
    if (tx) { rampSet(ctx, tx.col, tx.nor, tx.ro, [1, 1]); undo = setEmissiveMap(ctx, tx.em, 2.4, 0xffffff); }
    setProp(ctx.rampMat, 'roughness', 1); setProp(ctx.rampMat, 'metalness', 0.6); setProp(ctx.rampMat, 'envMapIntensity', 1.4);
    var sl = ctx.slabMat; if (sl) { setHex(sl, 0x0c0224); setProp(sl, 'roughness', 0.2); setProp(sl, 'metalness', 0.85); }
    if (ctx.clouds) ctx.clouds.visible = false;

    var plateMat = new T.MeshStandardMaterial({ color: 0xffffff, map: tx ? tex(tx.col, false, 2, 2) : null, roughness: 0.2, metalness: 0.8, emissive: 0x200040, emissiveIntensity: 0.8, envMapIntensity: 1.6 });
    var underMat = new T.MeshStandardMaterial({ color: 0x0a0220, roughness: 0.25, metalness: 0.85 });
    var palmMat = new T.MeshBasicMaterial({ vertexColors: true });
    var lineC = new T.LineBasicMaterial({ color: 0x20f0ff, fog: false }), lineM = new T.LineBasicMaterial({ color: 0xff2fb0, fog: false });
    var plateG = new T.CylinderGeometry(1, 0.9, 1, 4, 1), underG = new T.CylinderGeometry(1, 0.05, 1, 4, 1);
    var edgeG = new T.EdgesGeometry(plateG), pyrG = new T.EdgesGeometry(new T.ConeGeometry(1, 1, 4, 1)), pyrBase = new T.EdgesGeometry(new T.CylinderGeometry(1, 1, 0.001, 4));
    var palmParts = [], k;
    for (k = 0; k < 7; k++) { var tt = k / 7; palmParts.push({ g: new T.CylinderGeometry(7 - tt * 3, 8 - tt * 3, 70, 6), m: M4(tt * tt * 55, 35 + k * 66, 0, 1, 1, 1, 0, 0, -tt * 0.22), c: 0x08000f }); }
    for (k = 0; k < 8; k++) { var a = k / 8 * PI * 2; palmParts.push({ g: new T.ConeGeometry(16, 190, 3), m: M4(60 + Math.cos(a) * 80, 470 - Math.abs(Math.sin(a * 2)) * 20, Math.sin(a) * 80, 1, 1, 0.25, 0, -a, PI / 2 + 0.55), c: 0x08000f }); }
    var palmG = mergeGeos(palmParts);

    call(ctx, 'replaceIslands', function (THREE_, r, size) {
      var g = new THREE_.Group(), cyan = r() < 0.5, lm = cyan ? lineC : lineM, lm2 = cyan ? lineM : lineC;
      var plate = new THREE_.Mesh(plateG, plateMat); plate.scale.set(size, 34, size); plate.position.y = -17; plate.rotation.y = PI / 4; g.add(plate);
      var edge = new THREE_.LineSegments(edgeG, lm); edge.scale.copy(plate.scale); edge.position.copy(plate.position); edge.rotation.y = plate.rotation.y; g.add(edge);
      var under = new THREE_.Mesh(underG, underMat); under.scale.set(size * 0.9, size * 0.8, size * 0.9); under.position.y = -34 - size * 0.4; under.rotation.y = PI; g.add(under);
      var k = r();
      if (k < 0.5) {
        var h = size * (0.8 + r() * 0.6), p = new THREE_.LineSegments(pyrG, lm2); p.scale.set(size * 0.55, h, size * 0.55); p.position.y = h / 2 + 160 + r() * 200; p.rotation.y = PI / 4; p.userData.spin = 1; g.add(p);
        var pb = new THREE_.LineSegments(pyrG, lm2); pb.scale.set(size * 0.3, h * 0.5, size * 0.3); pb.position.y = p.position.y - h * 0.9; pb.rotation.set(PI, 0.4, 0); g.add(pb);
      }
      if (k > 0.35) {
        var np = 1 + ((r() * 3) | 0), s = Math.max(0.7, size / 450);
        for (var i = 0; i < np; i++) { var pm = new THREE_.Mesh(palmG, palmMat), ang = r() * 6.28, dd = size * (0.2 + r() * 0.4); pm.scale.set(s, s * (0.8 + r() * 0.5), s); pm.position.set(Math.cos(ang) * dd, 0, Math.sin(ang) * dd); pm.rotation.y = r() * 6.28; g.add(pm); }
      }
      return g;
    });

    // giant striped sun
    var st = sunTexture(), cd = courseDir(ctx);
    if (st) {
      var sm = new T.MeshBasicMaterial({ map: tex(st), transparent: true, fog: false, depthWrite: false, toneMapped: false });
      skyPlane(ctx, sm, 14000, 14000, [cd[0], 0.12, cd[2]], 24000);
      var halo = cv(256, 256);
      if (halo) {
        var hg = halo.g.createRadialGradient(128, 128, 20, 128, 128, 128); hg.addColorStop(0, 'rgba(255,60,170,0.55)'); hg.addColorStop(1, 'rgba(255,60,170,0)'); halo.g.fillStyle = hg; halo.g.fillRect(0, 0, 256, 256);
        skyPlane(ctx, new T.MeshBasicMaterial({ map: tex(halo), transparent: true, blending: T.AdditiveBlending, fog: false, depthWrite: false }), 30000, 30000, [cd[0], 0.12, cd[2]], 24500);
      }
    }
    stars(ctx, 1100, 20000, [0xffffff, 0xff9ae8, 0x9aeaff], 1.8, 0.1);
    // wireframe grid mountains
    var mdark = new T.MeshBasicMaterial({ color: 0x07001a, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 });
    var wireM = new T.MeshBasicMaterial({ color: 0xff2fb0, wireframe: true, fog: false }), wireC = new T.MeshBasicMaterial({ color: 0x20f0ff, wireframe: true, fog: false });
    pick(ctx, 12, function (i, k) {
      var side = k % 2 ? 1 : -1, W = 5200 + rnd() * 3000, seg = 22, g = new T.PlaneGeometry(W, W, seg, seg), pa = g.attributes.position, ph = rnd() * 10, amp = 1800 + rnd() * 1800;
      for (var v = 0; v < pa.count; v++) {
        var x = pa.getX(v), y = pa.getY(v), d = Math.sqrt(x * x + y * y) / (W / 2), e = Math.max(0, 1 - d);
        var h = (1 - Math.abs(Math.sin(x * 0.0016 + ph) * Math.cos(y * 0.0013 + ph * 0.7))) * 0.7 + 0.3 * Math.abs(Math.sin(x * 0.004 + y * 0.003));
        pa.setZ(v, h * e * amp);
      }
      g.rotateX(-PI / 2); g.computeVertexNormals();
      var p = pAt(ctx, i, side * (6500 + rnd() * 3500), -2800 + rnd() * 600);
      var m1 = new T.Mesh(g, mdark), m2 = new T.Mesh(g, k % 3 ? wireM : wireC);
      m1.position.set(p[0], p[1], p[2]); m2.position.copy(m1.position); m1.frustumCulled = m2.frustumCulled = false; addMesh(ctx, m1); addMesh(ctx, m2);
    });
    // spinning wireframe pyramids along the sides (spin the island ones too is skipped for cost)
    var big = [];
    pick(ctx, 10, function (i, k) {
      var p = pAt(ctx, i, (k % 2 ? 1 : -1) * (2400 + rnd() * 2200), 400 + rnd() * 1800), s = 300 + rnd() * 500;
      var m = new T.LineSegments(pyrG, k % 2 ? lineC : lineM); m.scale.set(s, s * 1.3, s); m.position.set(p[0], p[1], p[2]); addMesh(ctx, m); big.push(m);
    });
    call(ctx, 'addAnimated', function (t) { for (var i = 0; i < big.length; i++) big[i].rotation.y = t * 0.3 * (i % 2 ? 1 : -1) + i; });
    motes(ctx, 260, 2600, [0x20f0ff, 0xff2fb0], 24, 120, 0.85);
    return function () { if (undo) undo(); };
  }

  (window.ThemePack = window.ThemePack || []).push({ id: 'rocketleague', name: 'Rocket League-like', apply: themeRL });
  window.ThemePack.push({ id: 'csgo', name: 'CS:GO surf-like', apply: themeCS });
  window.ThemePack.push({ id: 'minecraft', name: 'Minecraft-like', apply: themeMC });
  window.ThemePack.push({ id: 'synthwave', name: 'Synthwave/Tron', apply: themeSW });
})();
