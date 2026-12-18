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

  /* ------------------------------------------------------------ pantry helpers */
  function texN(o, rx, ry) {
    if (!o) return null;
    var t = tex(o, true, rx, ry);
    t.generateMipmaps = true; t.minFilter = T.NearestMipmapLinearFilter; t.magFilter = T.NearestFilter; t.needsUpdate = true;
    return t;
  }
  function texS(o) { if (!o) return null; var t = tex(o, false); t.anisotropy = 1; return t; }
  // draw fn at wrapped offsets so painted blots tile seamlessly
  function wrapDo(o, x, y, r, fn) {
    for (var dx = -1; dx <= 1; dx++) for (var dy = -1; dy <= 1; dy++) {
      var px = x + dx * o.w, py = y + dy * o.h;
      if (px + r < 0 || py + r < 0 || px - r > o.w || py - r > o.h) continue;
      fn(px, py);
    }
  }
  function blot(o, x, y, r, col) { wrapDo(o, x, y, r, function (px, py) { o.g.fillStyle = col; o.g.beginPath(); o.g.arc(px, py, r, 0, PI * 2); o.g.fill(); }); }
  function rgba(r, g, b, a) { return 'rgba(' + (r | 0) + ',' + (g | 0) + ',' + (b | 0) + ',' + a + ')'; }

  // wooden planks running along v (the course); returns {col, nor}
  // kitchen linoleum: worn black/cream checker with grout, scuffs and crumbs (seen from a roach's eye level)
  function tileTextures() {
    var o = cv(256, 512), h = cv(256, 512); if (!o || !h) return null;
    var g = o.g, hg = h.g, rnd = prng(2323), i, x, y;
    fill(h, 'rgb(150,150,150)');
    var TH = 256; for (y = 0; y < 2; y++) for (x = 0; x < 4; x++) {
      var dark = (x + y) % 2 === 1, v = rnd() * 10;
      g.fillStyle = dark ? 'rgb(' + (38 + v | 0) + ',' + (34 + v | 0) + ',' + (32 + v | 0) + ')' : 'rgb(' + (226 + v | 0) + ',' + (214 + v | 0) + ',' + (188 + v | 0) + ')';
      g.fillRect(x * 64, y * TH, 64, TH);
      for (i = 0; i < 40; i++) { var a = dark ? 0.05 : 0.06; g.fillStyle = dark ? rgba(90, 84, 76, a) : rgba(120, 100, 70, a); blot(o, x * 64 + rnd() * 64, y * TH + rnd() * TH, 2 + rnd() * 9, g.fillStyle); }
    }
    // grout lines (recessed)
    for (i = 0; i <= 4; i++) { g.fillStyle = 'rgb(92,82,66)'; g.fillRect(i * 64 - 2, 0, 4, 512); hg.fillStyle = 'rgb(40,40,40)'; hg.fillRect(i * 64 - 2, 0, 4, 512); }
    for (i = 0; i <= 2; i++) { g.fillStyle = 'rgb(92,82,66)'; g.fillRect(0, i * TH - 8, 256, 16); hg.fillStyle = 'rgb(40,40,40)'; hg.fillRect(0, i * TH - 8, 256, 16); }
    // scuff marks + a few crumbs
    for (i = 0; i < 26; i++) { var sx = rnd() * 256, sy = rnd() * 512; g.strokeStyle = rgba(20, 16, 12, 0.18); g.lineWidth = 1 + rnd() * 2; g.beginPath(); g.moveTo(sx, sy); g.quadraticCurveTo(sx + rnd() * 30 - 15, sy + 10, sx + rnd() * 40 - 20, sy + 20 + rnd() * 30); g.stroke(); }
    for (i = 0; i < 40; i++) { var cx = rnd() * 254, cy = rnd() * 510, cs = 2 + (rnd() * 3 | 0); g.fillStyle = rgba(170 + rnd() * 50, 120 + rnd() * 40, 60, 0.95); g.fillRect(cx | 0, cy | 0, cs, cs); hg.fillStyle = 'rgb(220,220,220)'; hg.fillRect(cx | 0, cy | 0, cs, cs); }
    return { col: o, nor: normalFrom(h, 2.2) };
  }
  function woodTextures() {
    var o = cv(128, 256), h = cv(128, 256); if (!o || !h) return null;
    var g = o.g, hg = h.g, rnd = prng(1717), i, p;
    fill(o, '#4a3826'); fill(h, 'rgb(140,140,140)');
    var tints = ['#5a4430', '#4f3b29', '#62492f', '#463423'];
    for (p = 0; p < 4; p++) {
      g.fillStyle = tints[p]; g.fillRect(p * 32, 0, 32, 256);
      // long grain streaks (full height so they wrap)
      for (i = 0; i < 26; i++) {
        var gx = p * 32 + 2 + rnd() * 28, dark = rnd() < 0.6;
        g.fillStyle = dark ? rgba(25, 16, 8, 0.2 + rnd() * 0.25) : rgba(130, 100, 66, 0.16);
        g.fillRect(gx | 0, 0, 1, 256);
        hg.fillStyle = dark ? 'rgba(90,90,90,0.5)' : 'rgba(180,180,180,0.4)'; hg.fillRect(gx | 0, 0, 1, 256);
      }
      // wavy cathedral grain: short dark runs
      for (i = 0; i < 14; i++) {
        var sx = p * 32 + 4 + rnd() * 24, sy = rnd() * 256, ln = 20 + rnd() * 50;
        g.fillStyle = rgba(30, 20, 10, 0.3); for (var k = 0; k < ln; k += 2) { wrapDo(o, sx + Math.sin(k * 0.15 + i) * 2, sy + k, 2, function (px, py) { g.fillRect(px | 0, py | 0, 1, 2); }); }
      }
      // end joint
      var jy = (rnd() * 256) | 0;
      g.fillStyle = 'rgba(14,9,5,0.85)'; g.fillRect(p * 32, jy, 32, 2); hg.fillStyle = 'rgb(40,40,40)'; hg.fillRect(p * 32, jy, 32, 2);
      // knot
      if (p % 2 === 0 || rnd() < 0.5) {
        var kx = p * 32 + 8 + rnd() * 16, ky = rnd() * 256;
        for (var rr = 7; rr > 0; rr -= 2) { blot(o, kx, ky, rr, rgba(28 + rr * 3, 18 + rr * 2, 10 + rr, 0.75)); blot(h, kx, ky, rr, 'rgb(' + (100 + rr * 8) + ',' + (100 + rr * 8) + ',' + (100 + rr * 8) + ')'); }
      }
    }
    // seams
    for (p = 0; p < 4; p++) { g.fillStyle = 'rgba(8,5,3,0.9)'; g.fillRect(p * 32, 0, 2, 256); hg.fillStyle = 'rgb(30,30,30)'; hg.fillRect(p * 32, 0, 2, 256); }
    // stains (dark soak, tea rings)
    for (i = 0; i < 7; i++) {
      var x = rnd() * 128, y = rnd() * 256, r = 6 + rnd() * 14;
      blot(o, x, y, r, rgba(20, 14, 8, 0.3)); blot(o, x, y, r * 0.65, rgba(14, 9, 5, 0.25));
      if (i % 3 === 0) { wrapDo(o, x, y, r, function (px, py) { g.strokeStyle = rgba(10, 6, 3, 0.45); g.lineWidth = 1; g.beginPath(); g.arc(px, py, r, 0, PI * 2); g.stroke(); }); }
    }
    // spilled flour dust + crumbs + scratches (painted-on, muddy)
    for (i = 0; i < 5; i++) blot(o, rnd() * 128, rnd() * 256, 8 + rnd() * 14, rgba(200, 192, 170, 0.12));
    for (i = 0; i < 150; i++) { var fv = 190 + rnd() * 50; g.fillStyle = rgba(fv, fv - 6, fv - 24, 0.3 + rnd() * 0.3); var fx = rnd() * 128, fy = rnd() * 256; g.fillRect(fx | 0, fy | 0, 1 + (rnd() * 2 | 0), 1 + (rnd() * 2 | 0)); }
    for (i = 0; i < 34; i++) {
      var cx = rnd() * 126, cy = rnd() * 254, cs = 2 + (rnd() * 2 | 0);
      g.fillStyle = rgba(150 + rnd() * 50, 110 + rnd() * 40, 60 + rnd() * 30, 0.9); g.fillRect(cx | 0, cy | 0, cs, cs);
      g.fillStyle = 'rgba(20,12,6,0.6)'; g.fillRect((cx | 0) + 1, (cy | 0) + cs, cs, 1);
      hg.fillStyle = 'rgb(215,215,215)'; hg.fillRect(cx | 0, cy | 0, cs, cs);
    }
    for (i = 0; i < 16; i++) { var qx = rnd() * 120, qy = rnd() * 240; g.strokeStyle = 'rgba(190,170,130,0.25)'; g.lineWidth = 1; g.beginPath(); g.moveTo(qx, qy); g.lineTo(qx + rnd() * 10 - 5, qy + 8 + rnd() * 24); g.stroke(); hg.strokeStyle = 'rgba(70,70,70,0.7)'; hg.beginPath(); hg.moveTo(qx, qy); hg.lineTo(qx + 2, qy + 14); hg.stroke(); }
    speck(o, 700, rnd, 20, 110, 0.18, 2); speck(h, 600, rnd, 90, 190, 0.3, 2);
    return { col: o, nor: normalFrom(h, 3.2) };
  }
  // 128x128 atlas: top half = 4 tin-can labels, bottom half = 4 jars
  function tinTexture() {
    var o = cv(128, 128); if (!o) return null; var g = o.g, rnd = prng(31), v;
    fill(o, '#777');
    var lab = ['#8c2a1c', '#44602c', '#2c4f7a', '#b08a22'], cream = '#d8c9a0';
    for (v = 0; v < 4; v++) {
      var x = v * 32;
      g.fillStyle = '#8a8d8c'; g.fillRect(x, 0, 32, 64);
      g.fillStyle = '#5c5f5e'; g.fillRect(x, 0, 32, 5); g.fillRect(x, 59, 32, 5);
      g.fillStyle = lab[v]; g.fillRect(x, 6, 32, 52);
      g.fillStyle = 'rgba(255,255,255,0.12)'; g.fillRect(x, 6, 32, 3);
      g.fillStyle = cream; g.beginPath(); g.arc(x + 16, 30, 11, 0, PI * 2); g.fill();
      g.fillStyle = lab[v]; g.beginPath(); g.arc(x + 16, 30, 7, 0, PI * 2); g.fill();
      g.fillStyle = cream; g.fillRect(x + 6, 46, 20, 2); g.fillRect(x + 9, 50, 14, 2); g.fillRect(x + 8, 12, 16, 3);
      g.fillStyle = 'rgba(30,18,8,0.35)'; for (var i = 0; i < 6; i++) g.fillRect(x + rnd() * 28, 6 + rnd() * 50, 2 + rnd() * 3, 2 + rnd() * 5);
      // jar
      var ct = ['#5a1c3a', '#b9831c', '#5a6b2c', '#cdb98a'][v];
      g.fillStyle = '#2d3a38'; g.fillRect(x, 64, 32, 8);
      g.fillStyle = ct; g.fillRect(x, 72, 32, 40);
      g.fillStyle = 'rgba(255,255,255,0.1)'; g.fillRect(x + 3, 72, 3, 40);
      g.fillStyle = cream; g.fillRect(x + 4, 80, 24, 20); g.fillStyle = 'rgba(60,40,20,0.7)'; g.fillRect(x + 7, 84, 18, 2); g.fillRect(x + 7, 89, 12, 2); g.fillRect(x + 7, 94, 15, 2);
      g.fillStyle = '#2d3a38'; g.fillRect(x, 112, 32, 4);
      g.fillStyle = v % 2 ? '#6a4a1c' : '#7a2a20'; g.fillRect(x, 116, 32, 12); g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(x, 124, 32, 4);
    }
    // grime
    for (i = 0; i < 24; i++) blot(o, rnd() * 128, rnd() * 128, 2 + rnd() * 6, 'rgba(25,18,10,0.22)');
    speck(o, 500, rnd, 20, 150, 0.2, 2);
    return o;
  }
  function cerealTexture() {
    var o = cv(128, 128); if (!o) return null; var g = o.g, rnd = prng(77), v;
    for (v = 0; v < 2; v++) {
      var x = v * 64, bg = v ? '#2d6a7a' : '#b4402a', fg = v ? '#e6c25a' : '#e8d28a';
      g.fillStyle = bg; g.fillRect(x, 0, 64, 128);
      g.fillStyle = fg; g.beginPath(); for (var k = 0; k < 16; k++) { var a = k / 16 * PI * 2, rr = k % 2 ? 18 : 28; g.lineTo(x + 32 + Math.cos(a) * rr, 52 + Math.sin(a) * rr); } g.closePath(); g.fill();
      g.fillStyle = '#7a4a2a'; g.beginPath(); g.arc(x + 32, 52, 15, 0, PI * 2); g.fill();
      g.fillStyle = '#e8dcc0'; g.fillRect(x + 25, 47, 5, 6); g.fillRect(x + 36, 47, 5, 6); g.fillStyle = '#111'; g.fillRect(x + 27, 50, 2, 3); g.fillRect(x + 38, 50, 2, 3);
      g.fillStyle = '#e8dcc0'; g.fillRect(x + 25, 59, 16, 2);
      g.fillStyle = fg; g.fillRect(x + 6, 8, 52, 12); g.fillStyle = bg; g.fillRect(x + 10, 11, 44, 3); g.fillRect(x + 14, 16, 36, 2);
      g.fillStyle = 'rgba(0,0,0,0.35)'; g.fillRect(x + 8, 100, 48, 14); g.fillStyle = fg; g.fillRect(x + 12, 104, 40, 2); g.fillRect(x + 16, 109, 30, 2);
    }
    for (var i = 0; i < 30; i++) blot(o, rnd() * 128, rnd() * 128, 2 + rnd() * 7, 'rgba(30,20,12,0.2)');
    for (i = 0; i < 12; i++) blot(o, rnd() * 128, 100 + rnd() * 28, 3 + rnd() * 6, 'rgba(210,200,170,0.15)');
    speck(o, 500, rnd, 20, 150, 0.2, 2);
    return o;
  }
  function sackTexture() {
    var o = cv(64, 64); if (!o) return null; var g = o.g, rnd = prng(5), i;
    fill(o, '#8a7552');
    for (i = 0; i < 64; i += 2) { g.fillStyle = 'rgba(60,45,25,0.28)'; g.fillRect(i, 0, 1, 64); g.fillRect(0, i, 64, 1); }
    g.fillStyle = 'rgba(40,40,60,0.55)'; g.fillRect(14, 20, 36, 22); g.fillStyle = '#c8b890'; g.fillRect(17, 23, 30, 16);
    g.fillStyle = 'rgba(40,30,20,0.8)'; g.fillRect(20, 27, 24, 3); g.fillRect(22, 33, 18, 2);
    for (i = 0; i < 8; i++) blot(o, rnd() * 64, rnd() * 64, 3 + rnd() * 6, 'rgba(25,18,8,0.25)');
    for (i = 0; i < 6; i++) blot(o, rnd() * 64, rnd() * 28, 3 + rnd() * 5, 'rgba(225,220,205,0.2)');
    speck(o, 300, rnd, 20, 150, 0.2, 1);
    return o;
  }
  // 64x64 quadrants: garlic(TL) sugar(TR) crust(BL) cheese(BR) (canvas top = v 1)
  function foodTexture() {
    var o = cv(64, 64); if (!o) return null; var g = o.g, rnd = prng(9), i;
    g.fillStyle = '#d8ceb8'; g.fillRect(0, 0, 32, 32); g.fillStyle = 'rgba(120,70,110,0.4)'; for (i = 0; i < 32; i += 4) g.fillRect(i, 0, 1, 32);
    g.fillStyle = '#d6d2c6'; g.fillRect(32, 0, 32, 32); speck({ g: g, w: 64, h: 32 }, 0, rnd, 0, 0, 0, 0); for (i = 0; i < 60; i++) { g.fillStyle = rgba(250, 250, 240, 0.5); g.fillRect(32 + rnd() * 31, rnd() * 31, 1, 1); g.fillStyle = rgba(150, 150, 140, 0.4); g.fillRect(32 + rnd() * 31, rnd() * 31, 1, 1); }
    g.fillStyle = '#a8742f'; g.fillRect(0, 32, 32, 32); g.fillStyle = '#c99a50'; g.fillRect(2, 34, 28, 14); for (i = 0; i < 30; i++) { g.fillStyle = rgba(90, 50, 18, 0.5); g.fillRect(rnd() * 30, 32 + rnd() * 30, 2, 2); }
    g.fillStyle = '#d2a92c'; g.fillRect(32, 32, 32, 32); for (i = 0; i < 6; i++) blot({ g: g, w: 64, h: 64 }, 36 + rnd() * 24, 36 + rnd() * 24, 2 + rnd() * 3, 'rgba(110,80,10,0.7)');
    for (i = 0; i < 10; i++) blot(o, rnd() * 64, rnd() * 64, 2 + rnd() * 3, 'rgba(25,18,10,0.18)');
    return o;
  }
  function webTexture() {
    var o = cv(128, 128); if (!o) return null; var g = o.g, i, k;
    g.clearRect(0, 0, 128, 128); g.strokeStyle = 'rgba(225,225,215,0.75)'; g.lineWidth = 1;
    var cx = 0, cy = 0; // anchored in the top-left corner, quarter web
    for (i = 0; i < 7; i++) { var a = i / 6 * PI / 2; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + Math.cos(a) * 127, cy + Math.sin(a) * 127); g.stroke(); }
    for (k = 1; k < 10; k++) {
      var r = k * 13; g.beginPath();
      for (i = 0; i <= 6; i++) { var aa = i / 6 * PI / 2, rr = r * (i % 6 === 0 || i === 0 ? 1 : 0.88); g.lineTo(cx + Math.cos(aa) * rr, cy + Math.sin(aa) * rr); }
      g.stroke();
    }
    return o;
  }
  function glowTexture() {
    var o = cv(128, 128); if (!o) return null; var g = o.g.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.25, 'rgba(255,255,255,0.55)'); g.addColorStop(0.6, 'rgba(255,255,255,0.12)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    o.g.fillStyle = g; o.g.fillRect(0, 0, 128, 128); return o;
  }
  // thin vertical slit with soft falloff
  function crackTexture() {
    var o = cv(64, 256); if (!o) return null; var g = o.g, x, y;
    for (x = 0; x < 64; x++) {
      var dx = Math.abs(x - 31.5) / 32, core = Math.exp(-dx * dx * 60), halo = Math.exp(-dx * dx * 6) * 0.35;
      for (y = 0; y < 256; y += 4) {
        var t = y / 255, vert = Math.min(1, Math.max(0, Math.min(t, 1 - t) * 9)), a = Math.min(1, (core + halo) * vert);
        var wob = 1 - 0.18 * Math.abs(Math.sin(y * 0.21)) * (1 - core);
        g.fillStyle = rgba(255, 210 + core * 45, 140 + core * 100, a * wob); g.fillRect(x, y, 1, 4);
      }
    }
    return o;
  }
  function raysTexture() {
    var o = cv(256, 256); if (!o) return null; var g = o.g, rnd = prng(404), i;
    g.clearRect(0, 0, 256, 256);
    for (i = 0; i < 46; i++) {
      var a = rnd() * PI * 2, w = 0.01 + rnd() * 0.035; g.fillStyle = rgba(255, 255, 255, 0.05 + rnd() * 0.12);
      g.beginPath(); g.moveTo(128, 128); g.lineTo(128 + Math.cos(a - w) * 190, 128 + Math.sin(a - w) * 190); g.lineTo(128 + Math.cos(a + w) * 190, 128 + Math.sin(a + w) * 190); g.closePath(); g.fill();
    }
    g.globalCompositeOperation = 'destination-in';
    var gr = g.createRadialGradient(128, 128, 0, 128, 128, 128); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,0.4)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 256, 256); g.globalCompositeOperation = 'source-over';
    return o;
  }

  /* ------------------------------------------------------------ prop geometry */
  function remapUV(g, u0, u1, v0, v1, cu, cv_) {
    var uv = g.attributes.uv, nm = g.attributes.normal, i;
    for (i = 0; i < uv.count; i++) {
      if (cu !== undefined && Math.abs(nm.getY(i)) > 0.95) uv.setXY(i, cu, cv_);
      else uv.setXY(i, u0 + uv.getX(i) * (u1 - u0), v0 + uv.getY(i) * (v1 - v0));
    }
    return g;
  }
  function cylG(rt, rb, h, seg, u0, u1, v0, v1, cu, cvv) { return remapUV(new T.CylinderGeometry(rt, rb, h, seg, 1), u0, u1, v0, v1, cu, cvv); }
  function boxG(w, h, d, u0, u1, v0, v1) { var g = new T.BoxGeometry(w, h, d); return remapUV(g, u0 === undefined ? 0 : u0, u1 === undefined ? 1 : u1, v0 === undefined ? 0 : v0, v1 === undefined ? 1 : v1); }
  function part(g, x, y, z, sx, sy, sz, rx, ry, rz, c) { return { g: g, m: M4(x, y, z, sx, sy, sz, rx, ry, rz), c: c === undefined ? 0xffffff : c }; }
  // merged + vertex-colour baked ambient occlusion (dark near the bottom / underside, warm top)
  function bakeAO(parts, lo, hi) {
    var g = mergeGeos(parts), pa = g.attributes.position, na = g.attributes.normal, ca = g.attributes.color, mn = 1e9, mx = -1e9, i;
    for (i = 0; i < pa.count; i++) { var y = pa.getY(i); if (y < mn) mn = y; if (y > mx) mx = y; }
    var d = Math.max(1e-3, mx - mn);
    for (i = 0; i < pa.count; i++) {
      var t = (pa.getY(i) - mn) / d, s = lo + (hi - lo) * Math.min(1, t * 1.4), ny = na.getY(i);
      if (ny < -0.5) s *= 0.5; else if (ny > 0.5) s *= 1.12;
      ca.setXYZ(i, ca.getX(i) * s, ca.getY(i) * s * 0.98, ca.getZ(i) * s * 0.95);
    }
    return g;
  }
  function jitter(g, amt, seed) {
    var pa = g.attributes.position, r = prng(seed), map = {}, i;
    for (i = 0; i < pa.count; i++) {
      var key = pa.getX(i).toFixed(3) + ',' + pa.getY(i).toFixed(3) + ',' + pa.getZ(i).toFixed(3);
      if (!map[key]) map[key] = [(r() - 0.5) * amt, (r() - 0.5) * amt, (r() - 0.5) * amt];
      var j = map[key]; pa.setXYZ(i, pa.getX(i) + j[0], pa.getY(i) + j[1], pa.getZ(i) + j[2]);
    }
    return g;
  }
  function vr(y0, y1, H) { return [1 - y1 / H, 1 - y0 / H]; }

  function buildProps(keep) {
    var P = { can: [], jar: [], cereal: [], sack: [], crates: [], garlic: [], trap: [], sugar: [], crust: [] }, v, r;
    for (v = 0; v < 4; v++) {
      var u0 = v / 4 + 0.004, u1 = (v + 1) / 4 - 0.004, bv = vr(6, 58, 128), rv = vr(0, 6, 128), rv2 = vr(58, 64, 128);
      P.can.push(keep(bakeAO([part(cylG(50, 50, 82, 9, u0, u1, bv[0], bv[1], u0 + 0.01, rv[0] + 0.01), 0, 45, 0, 1, 1, 1, 0, 0, 0),
        part(cylG(53, 53, 6, 9, u0, u1, rv[0], rv[1], u0 + 0.01, rv[0] + 0.01), 0, 3, 0, 1, 1, 1, 0, 0, 0),
        part(cylG(53, 53, 6, 9, u0, u1, rv2[0], rv2[1], u0 + 0.01, rv2[0] + 0.01), 0, 87, 0, 1, 1, 1, 0, 0, 0)], 0.4, 1)));
      var jb = vr(72, 112, 128), jl = vr(116, 128, 128), jg = vr(64, 72, 128);
      P.jar.push(keep(bakeAO([part(cylG(46, 44, 100, 8, u0, u1, jb[0], jb[1], u0 + 0.01, jg[0] + 0.01), 0, 50, 0, 1, 1, 1, 0, 0, 0),
        part(cylG(36, 38, 26, 8, u0, u1, jl[0], jl[1], u0 + 0.01, jl[0] + 0.01), 0, 113, 0, 1, 1, 1, 0, 0, 0)], 0.38, 1)));
    }
    for (v = 0; v < 2; v++) {
      var cu0 = v * 0.5 + 0.01, cu1 = v * 0.5 + 0.49;
      P.cereal.push(keep(bakeAO([part(boxG(70, 110, 26, cu0, cu1, 0.01, 0.99), 0, 55, 0, 1, 1, 1, 0, 0, 0)], 0.4, 1)));
    }
    P.sack.push(keep(jitter(bakeAO([part(new T.SphereGeometry(45, 8, 6), 0, 40, 0, 1, 1.05, 0.78, 0, 0, 0),
      part(cylG(8, 16, 26, 6, 0.1, 0.9, 0.1, 0.4), 0, 86, 0, 1, 1, 1, 0.15, 0, 0.15, 0xb09a6a)], 0.4, 1), 3, 11)));
    P.crates.push(keep(bakeAO([part(boxG(80, 60, 80), 0, 30, 0, 1, 1, 1, 0, 0, 0, 0xe0d0c0), part(boxG(76, 56, 76), 12, 88, -6, 1, 1, 1, 0, 0.4, 0, 0xd0c0b0), part(boxG(60, 50, 60), -10, 141, 8, 1, 1, 1, 0, -0.3, 0, 0xc8b8a8)], 0.4, 1)));
    var gq = [0.01, 0.49, 0.51, 0.99], gp = [part(cylG(4, 4, 150, 5, 0.1, 0.9, 0.6, 0.9), 0, 80, 0, 1, 1, 1, 0, 0, 0, 0x7a6a40)];
    for (r = 0; r < 7; r++) gp.push(part(remapUV(new T.SphereGeometry(18, 5, 4), gq[0], gq[1], gq[2], gq[3]), (r % 2 ? 14 : -14), 135 - r * 17, (r % 3 - 1) * 5, 1, 0.85, 1, 0, r, 0, 0xf0e8f0));
    P.garlic.push(keep(bakeAO(gp, 0.45, 1)));
    P.trap.push(keep(bakeAO([part(boxG(120, 10, 64), 0, 5, 0, 1, 1, 1, 0, 0, 0, 0xe6d2b6), part(boxG(104, 3, 3), 0, 38, 0, 1, 1, 1, 0, 0, 0.0, 0x8a8a90), part(boxG(4, 34, 4), -50, 22, 0, 1, 1, 1, 0, 0, 0, 0x8a8a90),
      part(boxG(26, 14, 26, 0.51, 0.99, 0.01, 0.49), 38, 17, 0, 1, 1, 1, 0, 0.4, 0, 1)], 0.45, 1)));
    P.sugar.push(keep(bakeAO([part(boxG(34, 34, 34, 0.51, 0.99, 0.51, 0.99), 0, 17, 0, 1, 1, 1, 0, 0.1, 0), part(boxG(34, 34, 34, 0.51, 0.99, 0.51, 0.99), 38, 17, 6, 1, 1, 1, 0, -0.3, 0), part(boxG(34, 34, 34, 0.51, 0.99, 0.51, 0.99), 10, 51, 2, 1, 1, 1, 0, 0.6, 0)], 0.5, 1)));
    P.crust.push(keep(jitter(bakeAO([part(remapUV(new T.SphereGeometry(40, 7, 5), 0.01, 0.49, 0.01, 0.49), 0, 14, 0, 1.7, 0.5, 1, 0, 0, 0), part(remapUV(new T.SphereGeometry(26, 6, 4), 0.01, 0.49, 0.01, 0.49), 36, 20, 8, 1, 0.6, 1, 0, 0, 0)], 0.5, 1), 3, 4)));
    return P;
  }

  /* ------------------------------------------------------------ theme */
  function themePantry(ctx) {
    var rnd = ctx.rnd || Math.random, disposables = [], undo = null, uT = { value: 0 }, k;
    function keep(o) { if (o) disposables.push(o); return o; }
    var wood = woodTextures(), woodT = wood ? keep(texN(wood.col, 1, 1)) : null;

    // ---- lighting / atmosphere: nearly black cold ambient, one warm sliver of light
    call(ctx, 'setSky', [0.07, 0.065, 0.08], [0.2, 0.16, 0.13], [0.26, 0.19, 0.12], 0.45);
    call(ctx, 'setEnv', 0.75);
    call(ctx, 'setLights', { hemi: 1.45, sun: 1.35, sunColor: 0xffb872, hemiSky: 0x8a96b8, hemiGround: 0x5a4636 });
    call(ctx, 'setTone', 1.5, 'neutral');
    call(ctx, 'recolorRamps', [0xffffff, 0xe8dccb, 0xf2e6d2], 0.95, 1.25);
    call(ctx, 'rimColor', 0xffb24a);
    call(ctx, 'streakColor', 0xc89a60);
    call(ctx, 'setHud', { font: '"Georgia","Times New Roman",serif', accent: '#ffb35a', accent2: '#c4602c', text: '#f2e4cc' });
    call(ctx, 'setPost', { bloom: 0.8, bloomThreshold: 1.0, saturation: 1.05, contrast: 1.12, exposure: 1.55, tint: [1.04, 1.0, 0.92], lift: [0.03, 0.03, 0.04], vignette: 0.28, grain: 0.02, aberration: 0, speedBlur: 0.15, rays: 1.2 });
    call(ctx, 'setGodRays', 1.5, [1.0, 0.62, 0.26]);
    call(ctx, 'setPixelation', 1);
    setProp(ctx.fog, 'near', 2200); setProp(ctx.fog, 'far', 24000); try { if (ctx.fog && ctx.fog.color) ctx.fog.color.setRGB(0.16, 0.12, 0.09); } catch (e) {}
    if (ctx.clouds) ctx.clouds.visible = false;

    // ---- ramps: scratched, flour-dusted floorboards
    var rm = ctx.rampMat;
    var tiles = tileTextures();
    if (tiles) call(ctx, 'setRampMaps', { map: keep(texN(tiles.col, 1, 1)), normalMap: keep(texN(tiles.nor, 1, 1)), normalScale: [1.0, 1.0] });
    else if (wood) call(ctx, 'setRampMaps', { map: woodT, normalMap: keep(texN(wood.nor, 1, 1)), normalScale: [1.3, 1.3] });
    setProp(rm, 'roughness', 0.42); setProp(rm, 'metalness', 0); setProp(rm, 'envMapIntensity', 0.7); setProp(rm, 'clearcoat', 0.45); setProp(rm, 'clearcoatRoughness', 0.3);
    call(ctx, 'setRampFx', { macro: 0.15, wear: 0.2, detail: 0.35, scale: 1, wet: 0, dust: 0.15, clearcoat: 0.45, sheen: 0 });
    try { if (rm && rm.emissive) { rm.emissive.setRGB(.05, .04, .03); rm.emissiveIntensity = 1; } } catch (e) {}
    var sl = ctx.slabMat; if (sl) { setHex(sl, 0x4a3828); setProp(sl, 'roughness', 1); setProp(sl, 'metalness', 0); }

    // ---- textures + materials for props
    var tinT = keep(texN(tinTexture())), cerT = keep(texN(cerealTexture())), sackT = keep(texN(sackTexture())), foodT = keep(texN(foodTexture()));
    function lam(map) { return keep(new T.MeshLambertMaterial({ map: map, vertexColors: true })); }
    var matTin = lam(tinT), matCer = lam(cerT), matSack = lam(sackT), matFood = lam(foodT), matWood = lam(woodT);
    var P = buildProps(keep);
    var KINDS = [
      { g: P.can, m: matTin, w: 3, hero: 1 }, { g: P.jar, m: matTin, w: 3, hero: 1 }, { g: P.cereal, m: matCer, w: 3, hero: 1 },
      { g: P.sack, m: matSack, w: 2 }, { g: P.crates, m: matWood, w: 2 }, { g: P.garlic, m: matFood, w: 1, sway: 1 }, { g: P.trap, m: matWood, w: 1 },
      { g: P.sugar, m: matFood, w: 1 }, { g: P.crust, m: matFood, w: 1 }
    ], wsum = 0, wl = [];
    KINDS.forEach(function (kd, i) { for (var q = 0; q < kd.w; q++) wl.push(i); wsum += kd.w; });

    // ---- islands = floating shelf planks with a prop on top
    var slabGs = [6, 7, 8].map(function (seg, si) {
      var g = bakeAO([part(cylG(1, 0.96, 0.14, seg, 0, 1, 0, 1), 0, -0.07, 0, 1, 1, 1, 0, 0, 0, 0xffffff), part(cylG(0.92, 0.18, 0.62, seg, 0, 1, 0, 0.5), 0, -0.45, 0, 1, 1, 1, 0, 0, 0, 0x8a7a6a)], 0.35, 1);
      return keep(jitter(g, 0.12, 50 + si));
    });
    var crumbG = keep(jitter(new T.IcosahedronGeometry(1, 0), 0.5, 3)), crumbM = keep(new T.MeshLambertMaterial({ color: 0xa88450 }));
    call(ctx, 'replaceIslands', function (THREE_, r, size) {
      var g = new THREE_.Group(), sm = new THREE_.Mesh(slabGs[(r() * 3) | 0], matWood);
      sm.scale.set(size, size, size); sm.rotation.y = r() * 6.28; g.add(sm);
      if (r() < 0.75) {
        var kd = KINDS[wl[(r() * wl.length) | 0]], geo = kd.g[(r() * kd.g.length) | 0], pm = new THREE_.Mesh(geo, kd.m), s = size * (0.0045 + r() * 0.004);
        pm.scale.set(s, s, s); var a = r() * 6.28, d = size * r() * 0.4; pm.position.set(Math.cos(a) * d, 0, Math.sin(a) * d); pm.rotation.y = r() * 6.28; pm.rotation.z = (r() - 0.5) * 0.25; g.add(pm);
      }
      for (var i = 0, n = (r() * 4) | 0; i < n; i++) {
        var c = new THREE_.Mesh(crumbG, crumbM), cs = size * (0.03 + r() * 0.04), ca = r() * 6.28, cd = size * (0.2 + r() * 0.6);
        c.scale.set(cs, cs * 0.6, cs); c.position.set(Math.cos(ca) * cd, cs * 0.3, Math.sin(ca) * cd); c.rotation.y = r() * 6; g.add(c);
      }
      return g;
    });
    // drifting flour-dust wisps instead of clouds
    var wispT = keep(texS(glowTexture())), wispG = keep(new T.PlaneGeometry(1, 1)), wispM = keep(new T.MeshBasicMaterial({ map: wispT, color: new T.Color(0.55, 0.5, 0.44), transparent: true, opacity: 0.12, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide }));
    call(ctx, 'replaceClouds', function (THREE_, r) {
      var g = new THREE_.Group(), m = new THREE_.Mesh(wispG, wispM), s = 500 + r() * 900; m.scale.set(s * 1.8, s * 0.5, 1); m.rotation.y = r() * 3.14; g.add(m); return g;
    });

    // ---- the door crack: far vertical amber slit, halo, shafts and god-ray fan
    var cd = courseDir(ctx), crackDir = [cd[0], 0.07, cd[2]];
    var glowT = keep(texS(glowTexture())), crackT = keep(texS(crackTexture())), raysT = keep(texS(raysTexture()));
    var light = [];
    function addLightPlane(tx, w, h, col, op, dist, ro) {
      var m = keep(new T.MeshBasicMaterial({ map: tx, color: new T.Color(col[0], col[1], col[2]), transparent: true, opacity: op, blending: T.AdditiveBlending, fog: false, depthWrite: false, toneMapped: false }));
      var pl = skyPlane(ctx, m, w, h, crackDir, dist); pl.renderOrder = ro; light.push({ m: m, c: col, o: op }); return pl;
    }
    if (crackT) addLightPlane(crackT, 750, 13000, [3.4, 2.1, 0.9], 1, 24000, -4);
    if (glowT) {
      addLightPlane(glowT, 2600, 15000, [1.2, 0.62, 0.22], 0.5, 23900, -5);   // tall soft shaft
      addLightPlane(glowT, 9000, 15000, [0.5, 0.26, 0.09], 0.45, 23800, -6);  // wide wash
    }
    if (raysT) addLightPlane(raysT, 22000, 22000, [0.9, 0.5, 0.2], 0.55, 23700, -6);
    // low glowing fog banks near the horizon (flour haze)
    if (glowT) for (k = 0; k < 3; k++) { var hz = addLightPlane(glowT, 40000, 2600 + k * 700, [0.12, 0.09, 0.07], 0.5, 20000 - k * 1500, -7); hz.userData.dropY = 1; }

    // ---- warm pool of light (arena) on a plank floor ahead + real warm light
    var last = ctx.path[ctx.path.length - 1], poolP = [last.p[0] + last.f[0] * 3500, last.p[1] - 420, last.p[2] + last.f[2] * 3500];
    var floorG = keep(new T.CircleGeometry(4200, 24)), floorM = keep(new T.MeshLambertMaterial({ map: woodT ? keep(texN(wood.col, 14, 14)) : null, color: 0x6a5a48 }));
    var floor = new T.Mesh(floorG, floorM); floor.rotation.x = -PI / 2; floor.position.set(poolP[0], poolP[1], poolP[2]); addMesh(ctx, floor);
    var poolM = keep(new T.MeshBasicMaterial({ map: glowT, color: new T.Color(1.5, 0.85, 0.38), transparent: true, opacity: 0.85, blending: T.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false }));
    var pool = new T.Mesh(keep(new T.CircleGeometry(3200, 28)), poolM); pool.rotation.x = -PI / 2; pool.position.set(poolP[0], poolP[1] + 4, poolP[2]); pool.renderOrder = 2; addMesh(ctx, pool);
    var pl = null;
    try { pl = new T.PointLight(0xffa24a, 2.6, 7500, 0); pl.position.set(poolP[0], poolP[1] + 1400, poolP[2]); addMesh(ctx, pl); } catch (e) { pl = null; }

    // ---- giant CC0 pantry food and tins (Poly Haven, via NatureKit) towering beside the run.
    // Lateral offsets stay >= 2600 so the run stays clear; the floor is the same plank level as the pool.
    var NP = window.NatureKit && window.NaturePacks && NaturePacks.pantry, nat = null;
    if (NP) {
      var PT = 0xe6cfb0, floorY = function (x, z, pt) { return pt.p[1] - 420; };
      nat = NatureKit.scatter(ctx, { path: ctx.path, seed: 1313, chunks: 6, far: 19000, items: [
        { pack: 'pantry', ids: ['cheese'], n: 40, h: [800, 1100], lat: [3400, 7000], bias: 1.2, tint: PT, y: floorY, tilt: .05, sway: 0 },
        { pack: 'pantry', ids: ['cans'], n: 50, h: [1400, 2200], lat: [3000, 6500], bias: 1.2, tint: PT, y: floorY, tilt: .08, sway: 0 },
        { pack: 'pantry', ids: ['croissant'], n: 14, h: [400, 600], lat: [3000, 6000], tint: PT, y: floorY, tilt: .3, sway: 0 },
        { pack: 'pantry', ids: ['sweet'], n: 14, h: [1100, 1800], lat: [2600, 5000], tint: PT, y: floorY, tilt: .1, sway: 0 },
        { pack: 'pantry', ids: ['tomato', 'beans'], n: 40, h: [900, 1500], lat: [2600, 5200], tint: PT, y: floorY, tilt: .1, sway: 0 },
        { pack: 'pantry', ids: ['sardine'], n: 16, h: [300, 450], lat: [2800, 5000], tint: PT, y: floorY, tilt: .2, sway: 0 }
      ] });
    }
    // ---- giant CC0 Food Kit (Kenney, nature/pack_food.js): stacked donuts, burger tower, birthday cake,
    // fruit pile, bottle cluster and a sundae. Separate scatter call (own seed) so the pantry layout above is unchanged.
    // Big stacks stay at lat >= 3500; the small fruit pile may come closer (>= 2600).
    var NF = window.NatureKit && window.NaturePacks && NaturePacks.food, natF = null;
    if (NF) {
      var FT = 0xffe2b8, floorY = function (x, z, pt) { return pt.p[1] - 420; };
      natF = NatureKit.scatter(ctx, { path: ctx.path, seed: 2024, chunks: 6, far: 19000, items: [
        { pack: 'food', ids: ['food_donuts'], n: 30, h: [1100, 1500], lat: [3500, 6500], bias: 1.2, tint: FT, y: floorY, tilt: .05, sway: 0 },
        { pack: 'food', ids: ['food_burger'], n: 24, h: [800, 1100], lat: [3500, 6000], bias: 1.2, tint: FT, y: floorY, tilt: .05, sway: 0 },
        { pack: 'food', ids: ['food_cake'], n: 16, h: [600, 800], lat: [3500, 5600], tint: FT, y: floorY, tilt: .05, sway: 0 },
        { pack: 'food', ids: ['food_bottles'], n: 36, h: [900, 1300], lat: [3500, 6200], bias: 1.2, tint: FT, y: floorY, tilt: .08, sway: 0 },
        { pack: 'food', ids: ['food_fruit'], n: 36, h: [380, 560], lat: [2600, 4800], tint: FT, y: floorY, tilt: .15, sway: 0 },
        { pack: 'food', ids: ['food_sundae'], n: 16, h: [900, 1200], lat: [3500, 5500], tint: FT, y: floorY, tilt: .08, sway: 0 }
      ] });
    }
    call(ctx, 'addAnimated', function (t) { if (nat) nat.update(ctx.camera, t); if (natF) natF.update(ctx.camera, t); });

    // crumbs + sugar-ish chunks as one instanced mesh
    (function () {
      var n = 240, im = new T.InstancedMesh(crumbG, keep(new T.MeshLambertMaterial({ color: 0xffffff })), n), mt = new T.Matrix4(), col = new T.Color(), q = new T.Quaternion(), e = new T.Euler(), sc = new T.Vector3(), ps = new T.Vector3();
      var tones = [0xa88450, 0x8a6a3c, 0xcfc3a4, 0x6a4c2a];
      for (var i = 0; i < n; i++) {
        var side = rnd() < 0.5 ? -1 : 1, p = pAt(ctx, Math.floor(rnd() * ctx.path.length), side * (1900 + rnd() * 5000), -400 + rnd() * 2600), s = 14 + rnd() * 60;
        e.set(rnd() * 6, rnd() * 6, rnd() * 6); q.setFromEuler(e); sc.set(s, s * 0.7, s); ps.set(p[0], p[1], p[2]); mt.compose(ps, q, sc); im.setMatrixAt(i, mt);
        col.setHex(tones[i & 3]); im.setColorAt(i, col);
      }
      im.frustumCulled = false; addMesh(ctx, im);
    })();

    // ---- cobwebs (alpha sprites) in the corners of props
    var webT = keep(texS(webTexture())), webG = keep(new T.PlaneGeometry(1, 1));
    if (webT) {
      var webM = keep(new T.MeshBasicMaterial({ map: webT, color: 0x9a9a92, transparent: true, opacity: 0.6, depthWrite: false, side: T.DoubleSide }));
      pick(ctx, 14, function (i, kk) {
        var side = kk % 2 ? 1 : -1, p = pAt(ctx, i, side * (2000 + rnd() * 3500), 300 + rnd() * 2200), s = 900 + rnd() * 1500, w = new T.Mesh(webG, webM);
        w.scale.set(s * (side), s, 1); w.position.set(p[0], p[1], p[2]); w.rotation.y = Math.atan2(-ctx.path[i].f[0], -ctx.path[i].f[2]) + (rnd() - 0.5) * 0.8; addMesh(ctx, w);
      });
    }

    // ---- dripping drops
    var drops = [], dropG = keep(new T.SphereGeometry(1, 6, 5)), dropM = keep(new T.MeshBasicMaterial({ color: new T.Color(1.4, 1.2, 0.95), fog: false, toneMapped: false }));
    pick(ctx, 6, function (i, kk) {
      var p = pAt(ctx, i, (kk % 2 ? 1 : -1) * (2300 + rnd() * 900), 0), d = new T.Mesh(dropG, dropM); d.scale.set(22, 36, 22); addMesh(ctx, d);
      drops.push({ m: d, x: p[0], y: p[1], z: p[2], ph: rnd(), sp: 0.18 + rnd() * 0.12, H: 2600 });
    });
    call(ctx, 'addAnimated', function (t) {
      for (var i = 0; i < drops.length; i++) { var o = drops[i], u = (t * o.sp + o.ph) % 1, f = u * u; o.m.position.set(o.x, o.y + o.H * (1 - f) + 200, o.z); o.m.scale.y = 26 + 40 * u; }
    });

    // ---- dust motes drifting in the shaft (warm, additive, camera-wrapped)
    motes(ctx, 300, 2600, [0xffd9a0, 0xffc880, 0xe8e0d0], 15, 70, 0.7);

    // ---- subtle flicker of the crack, halo and pool
    var pI = pl ? pl.intensity : 0;
    call(ctx, 'addAnimated', function (t) {
      var f = 1 + 0.035 * Math.sin(t * 13.1) + 0.025 * Math.sin(t * 31.7 + 1.3) + 0.03 * Math.sin(t * 2.3);
      if (f < 0.9) f = 0.9;
      for (var i = 0; i < light.length; i++) light[i].m.opacity = light[i].o * f;
      poolM.opacity = 0.85 * f; if (pl) pl.intensity = pI * f;
      uT.value = t;
    });

    return function () {
      if (undo) undo();
      if (nat) nat.dispose();
      if (natF) natF.dispose();
      for (var i = 0; i < disposables.length; i++) { try { disposables[i].dispose(); } catch (e) {} }
      disposables.length = 0;
    };
  }

  (window.ThemePack = window.ThemePack || []).push({ id: 'pantry', name: 'Dark Pantry (Roach View)', apply: themePantry });
})();
