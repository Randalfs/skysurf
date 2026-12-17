(function () {
  'use strict';
  var T = window.THREE || THREE, PI = Math.PI;
  function prng(s) { var a = s >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function cv(w, h) { try { var c = document.createElement('canvas'); c.width = w; c.height = h; var g = c.getContext('2d'); if (!g) return null; return { c: c, g: g, w: w, h: h }; } catch (e) { return null; } }
  function grey(v) { v = Math.max(0, Math.min(255, v | 0)); return 'rgb(' + v + ',' + v + ',' + v + ')'; }
  function fill(o, col) { o.g.fillStyle = col; o.g.fillRect(0, 0, o.w, o.h); }
  // wrapped (seamless) drawing helper: runs fn(dx,dy) for offsets needed
  function wrap(o, x, y, r, fn) {
    var xs = [0], ys = [0];
    if (x - r < 0) xs.push(o.w); if (x + r > o.w) xs.push(-o.w);
    if (y - r < 0) ys.push(o.h); if (y + r > o.h) ys.push(-o.h);
    for (var i = 0; i < xs.length; i++) for (var j = 0; j < ys.length; j++) fn(xs[i], ys[j]);
  }
  function blob(o, x, y, r, rgb, a) {
    wrap(o, x, y, r, function (dx, dy) {
      var g = o.g.createRadialGradient(x + dx, y + dy, 1, x + dx, y + dy, r);
      g.addColorStop(0, 'rgba(' + rgb + ',' + a + ')'); g.addColorStop(1, 'rgba(' + rgb + ',0)');
      o.g.fillStyle = g; o.g.fillRect(x + dx - r, y + dy - r, r * 2, r * 2);
    });
  }
  function speck(o, n, rnd, lo, hi, a, s) {
    for (var i = 0; i < n; i++) { var v = lo + rnd() * (hi - lo); o.g.fillStyle = 'rgba(' + (v | 0) + ',' + (v | 0) + ',' + ((v * 0.97) | 0) + ',' + a + ')'; o.g.fillRect(rnd() * o.w, rnd() * o.h, s, s); }
  }
  function normalFrom(h, s) {
    try {
      var W = h.w, H = h.h, d = h.g.getImageData(0, 0, W, H); if (!d || !d.data) return null;
      var out = cv(W, H); if (!out) return null; var o = out.g.createImageData(W, H); if (!o || !o.data) return null;
      var a = d.data, b = o.data, x, y;
      for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
        var xl = (x + W - 1) % W, xr = (x + 1) % W, yu = (y + H - 1) % H, yd = (y + 1) % H;
        var dx = (a[(y * W + xr) * 4] - a[(y * W + xl) * 4]) / 255 * s, dy = (a[(yd * W + x) * 4] - a[(yu * W + x) * 4]) / 255 * s;
        var l = Math.sqrt(dx * dx + dy * dy + 1), i = (y * W + x) * 4;
        b[i] = (-dx / l * 0.5 + 0.5) * 255; b[i + 1] = (dy / l * 0.5 + 0.5) * 255; b[i + 2] = (1 / l * 0.5 + 0.5) * 255; b[i + 3] = 255;
      }
      out.g.putImageData(o, 0, 0); return out;
    } catch (e) { return null; }
  }
  var tracked = [];
  function tex(o, srgb, rx, ry) {
    if (!o) return null;
    var t = new T.CanvasTexture(o.c); t.wrapS = t.wrapT = T.RepeatWrapping; if (rx) t.repeat.set(rx, ry || rx);
    if (srgb !== false) { if ('colorSpace' in t) t.colorSpace = T.SRGBColorSpace; else if (T.sRGBEncoding) t.encoding = T.sRGBEncoding; }
    t.anisotropy = 4; t.needsUpdate = true; tracked.push(t); return t;
  }

  /* ---------------- ramp concrete (256 x 512, seamless) ---------------- */
  function rampTextures() {
    var W = 256, H = 512, rnd = prng(31337), col = cv(W, H), ht = cv(W, H), ro = cv(W, H);
    if (!col || !ht || !ro) return null;
    var g = col.g, i, x, y, k;
    fill(col, '#a69f95'); fill(ht, grey(140)); fill(ro, grey(214));
    for (i = 0; i < 70; i++) blob(col, rnd() * W, rnd() * H, 30 + rnd() * 70, rnd() < 0.5 ? '70,64,56' : '210,200,184', 0.05 + rnd() * 0.07);
    for (i = 0; i < 90; i++) blob(ht, rnd() * W, rnd() * H, 12 + rnd() * 40, rnd() < 0.5 ? '90,90,90' : '190,190,190', 0.1);
    speck(col, 12000, rnd, 70, 230, 0.12, 1); speck(ht, 14000, rnd, 60, 220, 0.4, 1); speck(ro, 6000, rnd, 150, 255, 0.4, 2);
    for (i = 0; i < 260; i++) { var px = rnd() * W, py = rnd() * H, pr = 0.8 + rnd() * 1.6; g.fillStyle = 'rgba(48,44,40,' + (0.25 + rnd() * 0.3) + ')'; g.beginPath(); g.arc(px, py, pr, 0, PI * 2); g.fill(); ht.g.fillStyle = grey(50); ht.g.beginPath(); ht.g.arc(px, py, pr, 0, PI * 2); ht.g.fill(); }
    // expansion joints (y = 0 and 256) with shadow lip
    for (k = 0; k < 2; k++) {
      y = k * 256; g.fillStyle = 'rgba(30,28,26,0.75)'; g.fillRect(0, y, W, 3); g.fillRect(0, y - 1, W, 1); g.fillStyle = 'rgba(255,245,230,0.3)'; g.fillRect(0, y + 3, W, 2);
      ht.g.fillStyle = grey(15); ht.g.fillRect(0, y, W, 4); ht.g.fillRect(0, y - 1, W, 1); ro.g.fillStyle = grey(250); ro.g.fillRect(0, y - 1, W, 5);
      for (x = 8; x < W; x += 13 + ((rnd() * 8) | 0)) { g.fillStyle = 'rgba(30,28,26,0.4)'; g.fillRect(x, y + 3, 1, 6 + rnd() * 20); }
    }
    // form-tie holes
    for (var hy = 64; hy < H; hy += 128) for (var hx = 56; hx < W; hx += 144) {
      g.fillStyle = 'rgba(190,180,165,0.5)'; g.beginPath(); g.arc(hx, hy, 6.5, 0, PI * 2); g.fill();
      g.fillStyle = 'rgba(25,22,20,0.9)'; g.beginPath(); g.arc(hx, hy, 4, 0, PI * 2); g.fill();
      ht.g.fillStyle = grey(20); ht.g.beginPath(); ht.g.arc(hx, hy, 4.5, 0, PI * 2); ht.g.fill(); ht.g.strokeStyle = grey(190); ht.g.lineWidth = 1.5; ht.g.beginPath(); ht.g.arc(hx, hy, 6.5, 0, PI * 2); ht.g.stroke();
      blob(col, hx, hy + 14, 12, '40,36,32', 0.18);
    }
    // water stains + dried rings
    for (i = 0; i < 16; i++) {
      var sx = rnd() * W, sy = rnd() * H, sw = 14 + rnd() * 40, sh = 8 + rnd() * 24;
      wrap(col, sx, sy, sw, function (dx, dy) {
        g.fillStyle = 'rgba(120,108,92,0.07)'; g.beginPath(); g.ellipse(sx + dx, sy + dy, sw, sh, rnd() * 3, 0, PI * 2); g.fill();
        g.strokeStyle = 'rgba(70,62,52,0.16)'; g.lineWidth = 1.2; g.beginPath(); g.ellipse(sx + dx, sy + dy, sw, sh, 0.2, 0, PI * 2); g.stroke();
      });
    }
    // grime streaks (run along v), tyre-black on two ruts
    for (i = 0; i < 46; i++) {
      var gx = rnd() * W, gy = rnd() * H, gw = 2 + rnd() * 9, gl = 70 + rnd() * 260, ga = 0.03 + rnd() * 0.08;
      for (var wy = -1; wy <= 1; wy++) { var gr = g.createLinearGradient(0, gy + wy * H, 0, gy + wy * H + gl); gr.addColorStop(0, 'rgba(35,30,26,0)'); gr.addColorStop(0.2, 'rgba(35,30,26,' + ga + ')'); gr.addColorStop(1, 'rgba(35,30,26,0)'); g.fillStyle = gr; g.fillRect(gx, gy + wy * H, gw, gl); }
    }
    [92, 164].forEach(function (rx) { for (i = 0; i < 6; i++) { var ry = rnd() * H, rl = 120 + rnd() * 200; for (var wy = -1; wy <= 1; wy++) { var gr = g.createLinearGradient(0, ry + wy * H, 0, ry + wy * H + rl); gr.addColorStop(0, 'rgba(12,12,14,0)'); gr.addColorStop(0.3, 'rgba(12,12,14,0.3)'); gr.addColorStop(1, 'rgba(12,12,14,0)'); g.fillStyle = gr; g.fillRect(rx + rnd() * 6 - 3, ry + wy * H, 7 + rnd() * 5, rl); } } });
    // lane paint: blue inner, orange outer, white edge stripes and dashed centreline
    function paint(rx, rw, c, hv) { g.fillStyle = c; g.fillRect(rx, 0, rw, H); ht.g.fillStyle = grey(hv); ht.g.fillRect(rx, 0, rw, H); ro.g.fillStyle = grey(140); ro.g.fillRect(rx, 0, rw, H); }
    paint(0, 17, '#2a63b8', 152); paint(17, 4, '#ece8da', 154); paint(W - 17, 17, '#e8812a', 152); paint(W - 21, 4, '#ece8da', 154);
    for (i = 0; i < 5; i++) { paint(124, 8, '#ece8da', 154); ht.g.fillStyle = grey(140); ro.g.fillStyle = grey(214); }
    g.fillStyle = 'rgba(166,159,149,1)'; ht.g.fillStyle = grey(140); ro.g.fillStyle = grey(214);
    for (i = 0; i < 6; i++) { var gy2 = i * 85.33 + 48; g.fillRect(122, gy2, 12, 37); ht.g.fillRect(122, gy2, 12, 37); ro.g.fillRect(122, gy2, 12, 37); }
    // hazard chevron blocks
    function hazard(hx0, hy0, hw, hh) {
      g.save(); g.beginPath(); g.rect(hx0, hy0, hw, hh); g.clip();
      g.fillStyle = '#e1b21e'; g.fillRect(hx0, hy0, hw, hh); g.fillStyle = '#1d1d1f';
      for (var s = -hh; s < hw + hh; s += 28) { g.beginPath(); g.moveTo(hx0 + s, hy0 + hh); g.lineTo(hx0 + s + 14, hy0 + hh); g.lineTo(hx0 + s + 14 + hh, hy0); g.lineTo(hx0 + s + hh, hy0); g.fill(); }
      g.restore(); ht.g.fillStyle = grey(154); ht.g.fillRect(hx0, hy0, hw, hh); ro.g.fillStyle = grey(150); ro.g.fillRect(hx0, hy0, hw, hh);
    }
    hazard(34, 130, 70, 22); hazard(152, 392, 66, 22);
    // stencilled numbers / arrows
    function stencil(txt, sx, sy, sz, c) {
      g.save(); g.font = 'bold ' + sz + 'px "Arial Narrow",Arial,sans-serif'; g.fillStyle = c; g.fillText(txt, sx, sy); g.restore();
      ht.g.save(); ht.g.font = 'bold ' + sz + 'px "Arial Narrow",Arial,sans-serif'; ht.g.fillStyle = grey(154); ht.g.fillText(txt, sx, sy); ht.g.restore();
    }
    stencil('07', 46, 215, 56, 'rgba(236,232,218,0.88)'); stencil('B-12', 142, 468, 40, 'rgba(232,129,42,0.9)'); stencil('SURF', 36, 70, 34, 'rgba(236,232,218,0.8)');
    function arrow(ax, ay, c) {
      [g, ht.g].forEach(function (q, qi) { q.fillStyle = qi ? grey(154) : c; q.beginPath(); q.moveTo(ax, ay - 34); q.lineTo(ax + 22, ay); q.lineTo(ax + 9, ay); q.lineTo(ax + 9, ay + 32); q.lineTo(ax - 9, ay + 32); q.lineTo(ax - 9, ay); q.lineTo(ax - 22, ay); q.closePath(); q.fill(); });
    }
    arrow(78, 320, 'rgba(236,232,218,0.88)'); arrow(180, 288, 'rgba(42,99,184,0.9)');
    // chipped paint / edge wear: concrete shows through
    for (i = 0; i < 900; i++) { var cx = rnd() < 0.5 ? rnd() * 24 : W - rnd() * 24, cy = rnd() * H, cs = 1 + rnd() * 3; if (rnd() < 0.3) { cx = rnd() * W; } var v = 140 + rnd() * 50; g.fillStyle = 'rgba(' + v + ',' + (v - 6) + ',' + (v - 14) + ',' + (0.4 + rnd() * 0.5) + ')'; g.fillRect(cx, cy, cs, cs * (0.6 + rnd())); }
    // dust drift along the lower edge of the texture
    for (i = 0; i < 24; i++) blob(col, rnd() * W, rnd() * H, 14 + rnd() * 30, '196,176,142', 0.06);
    speck(ro, 600, rnd, 255, 255, 0.6, 3);
    return { col: col, nor: normalFrom(ht, 2.6), ro: ro };
  }
  function grainTextures() {
    var rnd = prng(77), o = cv(128, 128), h = cv(128, 128); if (!o || !h) return null;
    fill(o, '#bdb6aa'); fill(h, grey(140));
    for (var i = 0; i < 30; i++) blob(o, rnd() * 128, rnd() * 128, 16 + rnd() * 30, rnd() < 0.5 ? '90,84,76' : '230,222,206', 0.08);
    speck(o, 3500, rnd, 80, 230, 0.15, 1); speck(h, 4500, rnd, 50, 220, 0.5, 1);
    return { col: o, nor: normalFrom(h, 2.2) };
  }
  function crateTexture() {
    var rnd = prng(8), o = cv(128, 128); if (!o) return null; var g = o.g, i;
    fill(o, '#a77f46');
    for (i = 0; i < 8; i++) { var s = rnd() * 16 - 8; g.fillStyle = 'rgb(' + (166 + s) + ',' + (126 + s) + ',' + (70 + s) + ')'; g.fillRect(0, i * 16, 128, 15); g.fillStyle = '#3e2a14'; g.fillRect(0, i * 16 + 15, 128, 1.5); }
    for (i = 0; i < 90; i++) { g.strokeStyle = 'rgba(70,46,20,' + (0.1 + rnd() * 0.18) + ')'; g.lineWidth = 0.7; var y = rnd() * 128; g.beginPath(); g.moveTo(rnd() * 40, y); g.lineTo(60 + rnd() * 68, y + rnd() * 3 - 1.5); g.stroke(); }
    g.strokeStyle = '#5a3f1e'; g.lineWidth = 9; g.strokeRect(4, 4, 120, 120); g.lineWidth = 7; g.beginPath(); g.moveTo(8, 8); g.lineTo(120, 120); g.stroke();
    g.fillStyle = '#c4a068'; g.fillRect(4, 4, 120, 2);
    g.fillStyle = 'rgba(232,228,214,0.88)'; g.font = 'bold 22px Arial'; g.fillText('A-12', 36, 50); g.font = 'bold 12px Arial'; g.fillText('THIS SIDE UP', 24, 100);
    g.beginPath(); g.moveTo(88, 62); g.lineTo(100, 76); g.lineTo(93, 76); g.lineTo(93, 88); g.lineTo(83, 88); g.lineTo(83, 76); g.lineTo(76, 76); g.fill();
    speck(o, 700, rnd, 20, 150, 0.2, 1);
    g.fillStyle = 'rgba(60,40,18,0.5)'; for (i = 0; i < 40; i++) g.fillRect(rnd() * 128, rnd() < 0.5 ? rnd() * 8 : 120 + rnd() * 8, 2, 2);
    return o;
  }
  function woodTexture() {
    var rnd = prng(19), o = cv(128, 64); if (!o) return null; var g = o.g, i;
    fill(o, '#9b7544');
    for (i = 0; i < 120; i++) { g.strokeStyle = 'rgba(' + (rnd() < 0.5 ? '60,38,16' : '190,150,92') + ',' + (0.1 + rnd() * 0.2) + ')'; g.lineWidth = 0.6 + rnd(); var y = rnd() * 64; g.beginPath(); g.moveTo(0, y); g.lineTo(128, y + rnd() * 4 - 2); g.stroke(); }
    for (i = 0; i < 4; i++) { blob(o, rnd() * 128, rnd() * 64, 6 + rnd() * 5, '50,30,12', 0.5); }
    speck(o, 300, rnd, 40, 140, 0.2, 1);
    return o;
  }
  function containerTexture() {
    var rnd = prng(23), o = cv(512, 128); if (!o) return null; var g = o.g, i;
    fill(o, '#c9c9c9');
    for (i = 0; i < 128; i++) { g.fillStyle = i % 2 ? 'rgba(255,255,255,0.22)' : 'rgba(0,0,0,0.2)'; g.fillRect(i * 4, 0, 2, 128); }
    g.fillStyle = 'rgba(0,0,0,0.28)'; g.fillRect(0, 0, 512, 6); g.fillRect(0, 122, 512, 6);
    for (i = 0; i < 30; i++) { var gx = rnd() * 512; var gr = g.createLinearGradient(0, 0, 0, 128); gr.addColorStop(0, 'rgba(120,70,30,' + (0.05 + rnd() * 0.15) + ')'); gr.addColorStop(1, 'rgba(120,70,30,0)'); g.fillStyle = gr; g.fillRect(gx, 0, 2 + rnd() * 8, 40 + rnd() * 88); }
    g.fillStyle = 'rgba(240,238,228,0.9)'; g.font = 'bold 26px Arial'; g.fillText('MSKU 482915 7', 40, 60); g.font = 'bold 14px Arial'; g.fillText('22G1  MAX GROSS 30480 KG', 40, 84); g.fillRect(400, 30, 70, 10); g.fillRect(400, 48, 70, 10);
    speck(o, 3000, rnd, 60, 220, 0.2, 1);
    for (i = 0; i < 140; i++) { g.fillStyle = 'rgba(150,80,30,' + (0.3 + rnd() * 0.4) + ')'; g.fillRect(rnd() * 512, rnd() < 0.5 ? rnd() * 12 : 116 + rnd() * 12, 2 + rnd() * 3, 2); }
    return o;
  }

  /* ---------------- geometry kit ---------------- */
  var _m = new T.Matrix4(), _q = new T.Quaternion(), _e = new T.Euler(), _p = new T.Vector3(), _s = new T.Vector3(1, 1, 1), _u = new T.Vector3(0, 1, 0), _a = new T.Vector3(), _b = new T.Vector3();
  var boxG = new T.BoxGeometry(1, 1, 1), cylG = {};
  function cylGeo(seg, tp) { var k = seg + ':' + tp; return cylG[k] || (cylG[k] = new T.CylinderGeometry(tp, 1, 1, seg, 1)); }
  function Bx(x, y, z, w, h, d, col, mat, ry) { _e.set(0, ry || 0, 0); _q.setFromEuler(_e); _m.compose(_p.set(x, y, z), _q, _s.set(w, h, d)); return { g: boxG, m: _m.clone(), c: col, mat: mat || 'c' }; }
  function Cy(x, y, z, rt, rb, h, seg, col, mat) { var G = new T.CylinderGeometry(rt, rb, h, seg, 1); _m.compose(_p.set(x, y, z), _q.identity(), _s.set(1, 1, 1)); return { g: G, m: _m.clone(), c: col, mat: mat || 'm', own: true }; }
  function St(x1, y1, z1, x2, y2, z2, r, col, mat) { _a.set(x1, y1, z1); _b.set(x2, y2, z2); var d = _b.clone().sub(_a), l = d.length() || 1; _q.setFromUnitVectors(_u, d.normalize()); _m.compose(_p.copy(_a).add(_b).multiplyScalar(0.5), _q, _s.set(r, l, r)); return { g: cylGeo(4, 1), m: _m.clone(), c: col, mat: mat || 'm' }; }
  function merge(parts) {
    var byMat = {}, i, j;
    for (i = 0; i < parts.length; i++) { var p = parts[i]; (byMat[p.mat] = byMat[p.mat] || []).push(p); }
    var gy0 = 1e9, gy1 = -1e9, res = [];
    var tmp = {};
    Object.keys(byMat).forEach(function (mk) {
      tmp[mk] = byMat[mk].map(function (p) { var g = p.g.index ? p.g.toNonIndexed() : p.g.clone(); g.applyMatrix4(p.m); g.computeBoundingBox(); var bb = g.boundingBox; gy0 = Math.min(gy0, bb.min.y); gy1 = Math.max(gy1, bb.max.y); return { g: g, c: new T.Color(p.c), y0: bb.min.y, y1: bb.max.y }; });
    });
    var H = Math.min(Math.max(gy1 - gy0, 1), 260);
    Object.keys(tmp).forEach(function (mk) {
      var list = tmp[mk], n = 0; list.forEach(function (o) { n += o.g.attributes.position.count; });
      var pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), uv = new Float32Array(n * 2), cl = new Float32Array(n * 3), o2 = 0;
      list.forEach(function (o) {
        var P = o.g.attributes.position, N = o.g.attributes.normal, U = o.g.attributes.uv, ph = Math.max(o.y1 - o.y0, 1);
        for (j = 0; j < P.count; j++) {
          pos[(o2 + j) * 3] = P.getX(j); pos[(o2 + j) * 3 + 1] = P.getY(j); pos[(o2 + j) * 3 + 2] = P.getZ(j);
          nor[(o2 + j) * 3] = N.getX(j); nor[(o2 + j) * 3 + 1] = N.getY(j); nor[(o2 + j) * 3 + 2] = N.getZ(j);
          if (U) { uv[(o2 + j) * 2] = U.getX(j); uv[(o2 + j) * 2 + 1] = U.getY(j); }
          var ly = P.getY(j), ao = (0.66 + 0.34 * Math.min(1, (ly - gy0) / H)) * (0.82 + 0.18 * Math.min(1, (ly - o.y0) / Math.min(ph, 90)));
          cl[(o2 + j) * 3] = o.c.r * ao; cl[(o2 + j) * 3 + 1] = o.c.g * ao; cl[(o2 + j) * 3 + 2] = o.c.b * ao;
        }
        o2 += P.count; o.g.dispose();
      });
      var G = new T.BufferGeometry(); G.setAttribute('position', new T.BufferAttribute(pos, 3)); G.setAttribute('normal', new T.BufferAttribute(nor, 3)); G.setAttribute('uv', new T.BufferAttribute(uv, 2)); G.setAttribute('color', new T.BufferAttribute(cl, 3));
      G.computeBoundingSphere(); res.push({ geo: G, mat: mk, tris: n / 3 });
    });
    return res;
  }
  var CONC = 0xb8b0a2, CONC2 = 0x9a9488, STEEL = 0x8c9096, RED = 0xc4392a, WHITE = 0xe6e2d6;

  function buildPrefabs() {
    var P = {}, i, j;
    // wooden pallet(s) + crate
    function pallet(x, y, z, ry) {
      var a = [], c = 0x9c7646; for (j = -1; j <= 1; j++) { a.push(Bx(x, y + 13, z + j * 36, 120, 4, 26, c, 'w', ry)); a.push(Bx(x, y + 2, z + j * 36, 120, 4, 26, 0x86623a, 'w', ry)); }
      for (j = -1; j <= 1; j++) a.push(Bx(x + j * 52, y + 8, z, 16, 10, 100, 0x6e4e2a, 'w', ry)); return a;
    }
    P.pallets = merge([].concat(pallet(0, 0, 0, 0), pallet(8, 16, -4, 0.1), pallet(150, 0, 20, 0.5), [Bx(0, 80, 0, 100, 100, 100, 0xffffff, 'k', 0.15)]));
    P.crates = merge([Bx(0, 50, 0, 100, 100, 100, 0xffffff, 'k', 0.05), Bx(112, 50, 8, 100, 100, 100, 0xe4e0d6, 'k', -0.1), Bx(50, 150, 4, 100, 100, 100, 0xf4f0e6, 'k', 0.2), Bx(-100, 40, 30, 80, 80, 80, 0xd8d0c0, 'k', 0.4), Bx(260, 50, -20, 100, 100, 100, 0xffffff, 'k', 0.3)]);
    var cc = [0xb23a2a, 0x2f5d8c, 0xd08a2c, 0x3f6b4a];
    P.containers = merge([Bx(0, 65, 0, 600, 130, 120, 0xcfc8c0, 'n'), Bx(0, 195, 20, 600, 130, 120, 0xc0b8b0, 'n'), Bx(-20, 65, 160, 600, 130, 120, 0xa8b8c8, 'n', 0.04), Bx(0, 133, 0, 604, 6, 124, 0x55504a, 'm'), Bx(0, 261, 20, 604, 6, 124, 0x55504a, 'm')]);
    P.containers2 = merge([Bx(0, 65, 0, 600, 130, 120, 0xe0907a, 'n'), Bx(240, 195, 10, 600, 130, 120, 0x8aa8c4, 'n', 0.05), Bx(0, 130, 0, 604, 6, 124, 0x55504a, 'm')]);
    // radio tower
    var rp = [], ry;
    for (i = 0; i < 6; i++) rp.push(Cy(0, 80 + i * 160, 0, 25 - i * 3.5, 29 - i * 3.5, 160, 6, i % 2 ? WHITE : RED, 'm'));
    rp.push(Cy(0, 1050, 0, 1.5, 3, 140, 4, 0xcccccc, 'm'), Bx(0, 600, 0, 150, 5, 5, 0x888888, 'm'), Bx(0, 780, 0, 5, 5, 120, 0x888888, 'm'), Cy(36, 700, 0, 9, 9, 50, 8, 0xdddddd, 'm'));
    for (i = 0; i < 4; i++) { var ga = i / 4 * PI * 2 + 0.4; rp.push(St(Math.cos(ga) * 6, 740, Math.sin(ga) * 6, Math.cos(ga) * 260, 0, Math.sin(ga) * 260, 1.2, 0x555555, 'm')); }
    P.radio = merge(rp);
    // water tower
    var wp = [];
    for (i = 0; i < 4; i++) { var wx = (i & 1 ? 1 : -1) * 60, wz = (i & 2 ? 1 : -1) * 60; wp.push(St(wx * 1.35, 0, wz * 1.35, wx * 0.9, 300, wz * 0.9, 6, 0x6c6c72, 'm')); }
    wp.push(Bx(0, 130, -75, 150, 5, 5, 0x58585e, 'm'), Bx(0, 130, 75, 150, 5, 5, 0x58585e, 'm'), Bx(-75, 130, 0, 5, 5, 150, 0x58585e, 'm'), Bx(75, 130, 0, 5, 5, 150, 0x58585e, 'm'),
      Cy(0, 392, 0, 108, 108, 150, 12, 0x8e9ba6, 'm'), Cy(0, 492, 0, 6, 112, 52, 12, 0x6c4a3a, 'm'), Bx(0, 312, 0, 190, 8, 190, 0x4a4a50, 'm'), St(112, 0, 0, 112, 300, 0, 2, 0x555555, 'm'));
    for (i = 0; i < 3; i++) wp.push(Cy(0, 340 + i * 50, 0, 109.5, 109.5, 4, 12, 0x555a60, 'm'));
    P.water = merge(wp);
    // concrete bunker
    P.bunker = merge([Bx(0, 55, 0, 320, 110, 220, CONC, 'c'), Bx(0, 120, 0, 340, 22, 240, CONC2, 'c'), Bx(0, 36, 111, 70, 72, 6, 0x24211f, 'c'), Bx(-100, 76, 111, 80, 14, 6, 0x151413, 'c'), Bx(100, 76, 111, 80, 14, 6, 0x151413, 'c'),
      Bx(140, 150, -40, 40, 40, 40, CONC2, 'c'), Bx(-150, 8, 140, 60, 16, 60, CONC2, 'c', 0.3), Bx(0, 16, 190, 130, 32, 60, CONC2, 'c')]);
    // scaffolding
    var sp = [], bx, by;
    for (bx = 0; bx < 4; bx++) for (j = 0; j < 2; j++) sp.push(St(bx * 100, 0, j * 100, bx * 100, 400, j * 100, 2.4, STEEL, 'm'));
    for (by = 1; by <= 4; by++) { sp.push(Bx(150, by * 100, 0, 300, 3, 3, STEEL, 'm'), Bx(150, by * 100, 100, 300, 3, 3, STEEL, 'm')); }
    sp.push(Bx(150, 200, 50, 300, 4, 90, 0xa07a46, 'w'), Bx(150, 400, 50, 300, 4, 90, 0xa07a46, 'w'), Bx(150, 300, 50, 200, 4, 90, 0x8c6a3c, 'w'));
    for (bx = 0; bx < 3; bx++) { sp.push(St(bx * 100, 0, 0, bx * 100 + 100, 200, 0, 1.4, STEEL, 'm'), St(bx * 100 + 100, 200, 0, bx * 100 + 200, 400, 0, 1.4, STEEL, 'm'), St(bx * 100 + 100, 0, 100, bx * 100, 200, 100, 1.4, STEEL, 'm')); }
    P.scaffold = merge(sp);
    // power pylon
    var pp = [], hh = 600;
    for (i = 0; i < 4; i++) { var px = (i & 1 ? 1 : -1), pz = (i & 2 ? 1 : -1); pp.push(St(px * 60, 0, pz * 60, px * 12, hh, pz * 12, 4, 0x7a7e84, 'm')); }
    for (i = 0; i < 5; i++) { var t0 = i / 5, t1 = (i + 1) / 5, r0 = 60 - 48 * t0, r1 = 60 - 48 * t1, yy0 = hh * t0, yy1 = hh * t1;
      pp.push(St(-r0, yy0, -r0, r1, yy1, -r1, 1.6, 0x6a6e74, 'm'), St(r0, yy0, -r0, -r1, yy1, -r1, 1.6, 0x6a6e74, 'm'), St(-r0, yy0, r0, r1, yy1, r1, 1.6, 0x6a6e74, 'm'), St(r0, yy0, r0, -r1, yy1, r1, 1.6, 0x6a6e74, 'm')); }
    pp.push(Bx(0, 520, 0, 360, 6, 6, 0x6a6e74, 'm'), Bx(0, 430, 0, 280, 6, 6, 0x6a6e74, 'm'), Bx(0, 620, 0, 8, 90, 8, 0x6a6e74, 'm'));
    for (i = -1; i <= 1; i += 2) for (j = 0; j < 2; j++) pp.push(Cy(i * (j ? 130 : 170), 500 - j * 90, 0, 4, 4, 40, 6, 0xc8d0c8, 'm'));
    P.pylon = merge(pp);
    return P;
  }

  function dusty(mat) {
    mat.onBeforeCompile = function (sh) {
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWN; varying float vWY;')
        .replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\nvWN = normalize(mat3(modelMatrix) * objectNormal);')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvWY = transformed.y;');
      sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWN; varying float vWY;')
        .replace('#include <map_fragment>', '#include <map_fragment>\nfloat dUp = smoothstep(0.5, 0.95, vWN.y); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.76,0.64,0.47), dUp * 0.5); diffuseColor.rgb *= 1.0 - 0.18 * (1.0-smoothstep(0.0,60.0,vWY)) * (1.0 - dUp);');
    };
    mat.customProgramCacheKey = function () { return 'csdust'; };
    return mat;
  }

  /* ---------------- theme ---------------- */
  function themeCS(ctx) {
    var rnd = ctx.rnd || Math.random, disposables = [], i;
    function call(n) { try { if (typeof ctx[n] === 'function') return ctx[n].apply(ctx, Array.prototype.slice.call(arguments, 1)); } catch (e) {} }
    function sp(o, k, v) { try { if (o) o[k] = v; } catch (e) {} }
    function pAt(idx, lat, y) { var n = ctx.path[Math.max(0, Math.min(ctx.path.length - 1, idx | 0))]; return [n.p[0] + n.r[0] * lat, n.p[1] + y, n.p[2] + n.r[2] * lat]; }
    function addMesh(m) { call('add', m); }

    call('setSky', [0.12, 0.28, 0.6], [0.8, 0.7, 0.62], [0.98, 0.64, 0.36], 1.25);
    call('setEnv', 0.8);
    call('setLights', { hemi: 0.85, sun: 1.15, sunColor: 0xffd7a2, hemiSky: 0xa8c0e6, hemiGround: 0xc29a70 });
    call('setTone', 1.02, 'aces');
    call('recolorRamps', [0xffffff], 0.72, 1.1);
    call('rimColor', 0xff8e30);
    call('streakColor', 0xffd9a0);
    call('setHud', { font: '"Arial Narrow","Arial",sans-serif', accent: '#f0a030', accent2: '#4a90e0', text: '#f4f0e6' });
    call('setPost', { bloom: 0.16, bloomThreshold: 0.88, saturation: 0.9, contrast: 1.08, exposure: 1.04, tint: [1.05, 1.0, 0.93], lift: [-0.004, 0.004, 0.022], vignette: 0.3, grain: 0.035, aberration: 0, scanlines: 0, speedBlur: 0.4 });
    call('setGodRays', 0.9, [1.0, 0.8, 0.52]);
    call('setPixelation', 1);
    if (ctx.fog) { sp(ctx.fog, 'near', 3200); sp(ctx.fog, 'far', 25000); }

    var rt = rampTextures();
    if (rt) {
      call('setRampMaps', { map: rt.col.c, normalMap: rt.nor ? rt.nor.c : null, roughnessMap: rt.ro.c, normalScale: [1.1, 1.1] });
    }
    call('setRampFx', { macro: 0.32, wear: 0.55, detail: 0.85, scale: 1.0, wet: 0, dust: 0.45, clearcoat: 0, sheen: 0 });
    sp(ctx.rampMat, 'roughness', 1); sp(ctx.rampMat, 'metalness', 0); sp(ctx.rampMat, 'envMapIntensity', 0.7); sp(ctx.rampMat, 'clearcoat', 0);
    var sl = ctx.slabMat; if (sl) { try { sl.color.setHex(0x7a736a); } catch (e) {} sp(sl, 'roughness', 0.96); sp(sl, 'metalness', 0); }

    // prop materials
    var gt = grainTextures(), ct = crateTexture(), wt = woodTexture(), nt = containerTexture();
    var gcol = gt ? tex(gt.col, true, 1, 1) : null, gnor = gt && gt.nor ? tex(gt.nor, false, 1, 1) : null;
    var M = {
      c: dusty(new T.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, map: gcol, normalMap: gnor, roughness: 0.93, metalness: 0 })),
      m: dusty(new T.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 0.52, metalness: 0.65, map: gcol, envMapIntensity: 1.1 })),
      w: dusty(new T.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, map: tex(wt), roughness: 0.88 })),
      k: dusty(new T.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, map: tex(ct), roughness: 0.86 })),
      n: dusty(new T.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, map: tex(nt), roughness: 0.62, metalness: 0.35, envMapIntensity: 1.1 }))
    };
    Object.keys(M).forEach(function (k) { disposables.push(M[k]); });
    var PF = buildPrefabs(), pfNames = Object.keys(PF);
    pfNames.forEach(function (k) { PF[k].forEach(function (p) { disposables.push(p.geo); }); });
    function place(group, name, s, x, y, z, ry) {
      var holder = new T.Group();
      PF[name].forEach(function (p) { holder.add(new T.Mesh(p.geo, M[p.mat])); });
      holder.scale.set(s, s, s); holder.position.set(x, y, z); holder.rotation.y = ry; group.add(holder); return holder;
    }

    // islands: thick concrete slabs w/ props
    var slabGeos = [];
    for (i = 0; i < 3; i++) {
      var g = new T.CylinderGeometry(1, 0.96, 1, 12, 1), pa = g.attributes.position, rr = prng(500 + i), cn = pa.count, cl = new Float32Array(cn * 3);
      for (var v = 0; v < cn; v++) { var j = 0.9 + rr() * 0.2, y = pa.getY(v); pa.setX(v, pa.getX(v) * j); pa.setZ(v, pa.getZ(v) * j); var sh = y > 0 ? 1 : 0.62; cl[v * 3] = 0.78 * sh; cl[v * 3 + 1] = 0.74 * sh; cl[v * 3 + 2] = 0.68 * sh; }
      g.setAttribute('color', new T.BufferAttribute(cl, 3)); g.computeVertexNormals(); slabGeos.push(g); disposables.push(g);
    }
    var underG = new T.CylinderGeometry(1, 0.2, 1, 12, 1), ucl = new Float32Array(underG.attributes.position.count * 3);
    for (i = 0; i < ucl.length; i += 3) { ucl[i] = 0.42; ucl[i + 1] = 0.39; ucl[i + 2] = 0.36; } underG.setAttribute('color', new T.BufferAttribute(ucl, 3)); disposables.push(underG);
    var smallSet = ['pallets', 'crates', 'containers2', 'bunker', 'water', 'radio'];
    call('replaceIslands', function (THREE_, r, size) {
      var g = new THREE_.Group(), slab = new THREE_.Mesh(slabGeos[(r() * 3) | 0], M.c); slab.scale.set(size, 50, size); slab.position.y = -25; slab.rotation.y = r() * 6; g.add(slab);
      var un = new THREE_.Mesh(underG, M.c); un.scale.set(size * 0.95, size * 0.5, size * 0.95); un.position.y = -50 - size * 0.25; g.add(un);
      var n = 1 + (r() < 0.3 ? 1 : 0), s = Math.max(0.5, size / 600);
      for (var q = 0; q < n; q++) {
        var nm = smallSet[(r() * smallSet.length) | 0], ang = r() * 6.28, d = n === 1 ? size * 0.2 * r() : size * (0.25 + r() * 0.3), ps = nm === 'radio' || nm === 'pylon' || nm === 'water' ? s * 0.8 : s;
        place(g, nm, ps, Math.cos(ang) * d, 0, Math.sin(ang) * d, r() * 6.28);
      }
      return g;
    });

    // peach-lit low-poly clouds
    var ico = new T.IcosahedronGeometry(1, 0), icl = new Float32Array(ico.attributes.position.count * 3);
    icl = new Float32Array(ico.attributes.position.count * 3);
    for (i = 0; i < ico.attributes.position.count; i++) { var yy = ico.attributes.position.getY(i), t = Math.max(0, Math.min(1, yy * 0.8 + 0.5)); icl[i * 3] = 0.82 + 0.18 * t; icl[i * 3 + 1] = 0.66 + 0.3 * t; icl[i * 3 + 2] = 0.6 + 0.34 * t; }
    ico.setAttribute('color', new T.BufferAttribute(icl, 3)); ico.computeVertexNormals(); disposables.push(ico);
    var cloudMat = new T.MeshLambertMaterial({ color: 0xffffff, vertexColors: true, flatShading: true, transparent: true, opacity: 0.92 }); disposables.push(cloudMat);
    call('replaceClouds', function (THREE_, r) {
      var g = new THREE_.Group(), n = 3 + ((r() * 3) | 0);
      for (var q = 0; q < n; q++) { var m = new THREE_.Mesh(ico, cloudMat), s = 220 + r() * 300; m.scale.set(s * 1.7, s * 0.35, s); m.position.set((r() - 0.5) * 800, (r() - 0.5) * 50, (r() - 0.5) * 420); m.rotation.y = r() * 6; g.add(m); }
      return g;
    });

    // hero props, far outside the valley, floating on concrete slabs
    var heroes = [['radio', 5], ['water', 6], ['pylon', 8], ['bunker', 6], ['containers', 4], ['scaffold', 6], ['pylon', 7], ['radio', 4], ['water', 7], ['containers2', 5], ['bunker', 8], ['scaffold', 7]];
    var nPath = ctx.path.length, hn = 26, slabH = new T.CylinderGeometry(1, 0.9, 1, 12, 1); disposables.push(slabH);
    for (i = 0; i < hn; i++) {
      var side = i % 2 ? 1 : -1, hd = heroes[i % heroes.length], idx = Math.floor((i / hn) * (nPath - 12)) + 6 + ((rnd() * 8) | 0), lat = side * (2300 + rnd() * 2600);
      var pos = pAt(idx, lat, 250 + rnd() * 1100), sc = hd[1] * (0.85 + rnd() * 0.3), ff = (hd[0] === 'containers' || hd[0] === 'scaffold') ? 320 : 130;
      var grp = new T.Group(), size = ff * sc * 1.15;
      var sm = new T.Mesh(slabH, M.c); sm.scale.set(size, 60 * sc * 0.5 + 40, size); sm.position.y = -20; grp.add(sm);
      var um = new T.Mesh(underG, M.c); um.scale.set(size * 0.9, size * 0.5, size * 0.9); um.position.y = -60 - size * 0.25; grp.add(um);
      place(grp, hd[0], sc, 0, 0, 0, rnd() * 6.28);
      grp.position.set(pos[0], pos[1], pos[2]); addMesh(grp);
    }

    // aerial-perspective mesas far away
    var mesaMat = new T.MeshLambertMaterial({ color: 0xffffff, vertexColors: true, flatShading: true }); disposables.push(mesaMat);
    for (i = 0; i < 14; i++) {
      var mg = new T.CylinderGeometry(0.62, 1, 1, 9, 2), mp = mg.attributes.position, mr = prng(900 + i), mcl = new Float32Array(mp.count * 3);
      for (var v2 = 0; v2 < mp.count; v2++) { var jj = 0.8 + mr() * 0.4, py = mp.getY(v2); mp.setX(v2, mp.getX(v2) * jj); mp.setZ(v2, mp.getZ(v2) * jj); var tt = py + 0.5; mcl[v2 * 3] = 0.52 + 0.3 * tt; mcl[v2 * 3 + 1] = 0.4 + 0.22 * tt; mcl[v2 * 3 + 2] = 0.38 + 0.12 * tt; }
      mg.setAttribute('color', new T.BufferAttribute(mcl, 3)); mg.computeVertexNormals(); disposables.push(mg);
      var mw = 1800 + rnd() * 2400, mh = 1100 + rnd() * 1800, mpos = pAt(Math.floor(rnd() * nPath), (i % 2 ? 1 : -1) * (9000 + rnd() * 5000), -3200 + mh * 0.5);
      var mm = new T.Mesh(mg, mesaMat); mm.scale.set(mw, mh, mw * 0.8); mm.position.set(mpos[0], mpos[1], mpos[2]); mm.rotation.y = rnd() * 3; addMesh(mm);
    }

    // dust motes drifting in the low sun
    var N = 260, mpArr = new Float32Array(N * 3), vel = new Float32Array(N * 3), R = 1700;
    for (i = 0; i < N; i++) { mpArr[i * 3] = (rnd() - 0.5) * 2 * R; mpArr[i * 3 + 1] = (rnd() - 0.5) * 2 * R * 0.6; mpArr[i * 3 + 2] = (rnd() - 0.5) * 2 * R; vel[i * 3] = (rnd() - 0.5) * 30; vel[i * 3 + 1] = (rnd() - 0.3) * 14; vel[i * 3 + 2] = (rnd() - 0.5) * 30; }
    var mg2 = new T.BufferGeometry(); mg2.setAttribute('position', new T.BufferAttribute(mpArr, 3)); disposables.push(mg2);
    var mmat = new T.PointsMaterial({ color: 0xffe2b0, size: 14, transparent: true, opacity: 0.55, depthWrite: false, blending: T.AdditiveBlending, fog: false }); disposables.push(mmat);
    var pts = new T.Points(mg2, mmat); pts.frustumCulled = false; addMesh(pts);
    call('addAnimated', function (t, dt) {
      dt = Math.min(dt || 0.016, 0.1); var cp = ctx.camera && ctx.camera.position;
      if (cp) pts.position.set(cp.x, cp.y, cp.z);
      var P = mg2.attributes.position, a = P.array;
      for (var q = 0; q < N * 3; q += 3) {
        a[q] += vel[q] * dt; a[q + 1] += vel[q + 1] * dt; a[q + 2] += vel[q + 2] * dt;
        for (var c = 0; c < 3; c++) { var lim = c === 1 ? R * 0.6 : R; if (a[q + c] > lim) a[q + c] -= 2 * lim; else if (a[q + c] < -lim) a[q + c] += 2 * lim; }
      }
      P.needsUpdate = true; mmat.opacity = 0.5 + Math.sin(t * 0.7) * 0.08;
    });

    return function () {
      disposables.forEach(function (d) { try { d.dispose(); } catch (e) {} });
      tracked.forEach(function (d) { try { d.dispose(); } catch (e) {} }); tracked.length = 0;
    };
  }

  (window.ThemePack = window.ThemePack || []).push({ id: 'csgo', name: 'CS:GO surf-like', apply: themeCS });
})();
