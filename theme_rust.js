/* theme_rust.js - 'Rust-like' v2: gritty but readable corroded sheet-metal valley.
   Classic script, Three.js r160 global THREE. Procedural only. */
(function () {
  'use strict';
  var T = (typeof THREE !== 'undefined') ? THREE : null;
  if (!T) return;
  var TAU = Math.PI * 2;

  /* ------------------------------------------------------------- utils */
  function prng(seed) { var s = (seed >>> 0) || 1; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function smooth(a, b, v) { var t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
  function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function call(ctx, name) {
    var a = Array.prototype.slice.call(arguments, 2);
    try { if (ctx && typeof ctx[name] === 'function') return ctx[name].apply(ctx, a); } catch (e) {}
  }
  function mkCanvas(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

  /* tileable value noise */
  function vnoise(w, h, cx, cy, seed) {
    var r = prng(seed), g = new Float32Array(cx * cy), i, x, y;
    for (i = 0; i < g.length; i++) g[i] = r();
    var out = new Float32Array(w * h);
    for (y = 0; y < h; y++) {
      var fy = y / h * cy, j = Math.floor(fy), ty = fy - j; ty = ty * ty * (3 - 2 * ty);
      var j0 = (j % cy) * cx, j1 = ((j + 1) % cy) * cx;
      for (x = 0; x < w; x++) {
        var fx = x / w * cx, k = Math.floor(fx), tx = fx - k; tx = tx * tx * (3 - 2 * tx);
        var k0 = k % cx, k1 = (k + 1) % cx;
        var a = g[j0 + k0] + (g[j0 + k1] - g[j0 + k0]) * tx;
        var b = g[j1 + k0] + (g[j1 + k1] - g[j1 + k0]) * tx;
        out[y * w + x] = a + (b - a) * ty;
      }
    }
    return out;
  }
  function fbm(w, h, cx, cy, oct, seed) {
    var out = new Float32Array(w * h), amp = 0.5, tot = 0, o, i;
    for (o = 0; o < oct; o++) {
      var n = vnoise(w, h, cx << o, cy << o, seed + o * 17);
      for (i = 0; i < out.length; i++) out[i] += n[i] * amp;
      tot += amp; amp *= 0.5;
    }
    for (i = 0; i < out.length; i++) out[i] /= tot;
    return out;
  }
  function normalFromHeight(H, w, h, str) {
    var out = new Uint8ClampedArray(w * h * 4), x, y;
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
      var xl = (x + w - 1) % w, xr = (x + 1) % w, yu = (y + h - 1) % h, yd = (y + 1) % h;
      var dx = (H[y * w + xr] - H[y * w + xl]) * str, dy = (H[yd * w + x] - H[yu * w + x]) * str;
      var l = Math.sqrt(dx * dx + dy * dy + 1), o = (y * w + x) * 4;
      out[o] = (-dx / l * 0.5 + 0.5) * 255; out[o + 1] = (dy / l * 0.5 + 0.5) * 255; out[o + 2] = (1 / l * 0.5 + 0.5) * 255; out[o + 3] = 255;
    }
    return out;
  }
  function toCanvas(w, h, rgba) {
    var c = mkCanvas(w, h), g = c.getContext('2d'), id = g.createImageData(w, h);
    id.data.set(rgba); g.putImageData(id, 0, 0); return c;
  }
  function hash1(n) { var s = Math.sin(n * 12.9898) * 43758.5453; return s - Math.floor(s); }

  /* ------------------------------------------- ramp: corroded sheet metal */
  function rampTextures() {
    var W = 256, H = 512, N = W * H, i, x, y;
    var nLo = fbm(W, H, 3, 6, 4, 11), nMid = fbm(W, H, 8, 16, 4, 23), nHi = vnoise(W, H, 64, 128, 31),
        nFine = vnoise(W, H, 128, 256, 37), streak = fbm(W, H, 40, 3, 3, 41), rustF = fbm(W, H, 4, 8, 5, 53), paintF = fbm(W, H, 5, 10, 4, 67);
    var hgt = new Float32Array(N), rgba = new Uint8ClampedArray(N * 4), rgh = new Uint8ClampedArray(N * 4);
    var steel = [0.62, 0.63, 0.64], orange = [0.68, 0.27, 0.07], brown = [0.34, 0.15, 0.06], soot = [0.07, 0.05, 0.045], flake = [0.85, 0.42, 0.12];
    var paints = [[0.22, 0.4, 0.42], [0.72, 0.52, 0.17], [0.5, 0.14, 0.09], [0.36, 0.4, 0.3]];
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
      i = y * W + x;
      var px = x & 127, py = y & 127, pid = (x >> 7) + 2 * (y >> 7), ph = hash1(pid + 3);
      var dE = Math.min(px, 127 - px, py, 127 - py);
      var edgeT = 1 - smooth(0, 16, dE);
      var rustA = rustF[i] + 0.32 * (streak[i] - 0.5) + edgeT * 0.2 + (ph - 0.5) * 0.28;
      var paintA = paintF[i] + 0.2 * (ph - 0.5) - edgeT * 0.1;
      var paintM = smooth(0.442, 0.452, paintA);
      rustA += (1 - paintM) * 0.1;
      var rm = smooth(0.545, 0.555, rustA), deep = smooth(0.635, 0.645, rustA);
      var st = [steel[0] * (0.78 + 0.4 * nFine[i]), steel[1] * (0.78 + 0.4 * nFine[i]), steel[2] * (0.8 + 0.4 * nFine[i])];
      var pc = paints[(pid + (pid >> 2)) & 3], pm = 0.82 + 0.3 * nMid[i];
      var c = mix(st, [pc[0] * pm, pc[1] * pm, pc[2] * pm], paintM);
      var rc = mix(brown, orange, smooth(0.35, 0.65, nMid[i]));
      if (nFine[i] > 0.82) rc = mix(rc, flake, 0.7);
      rc = mix(rc, soot, deep * 0.85);
      c = mix(c, rc, rm);
      var s = smooth(0.58, 0.78, streak[i]);
      var k = 1 - 0.4 * s * (1 - rm);
      c = [c[0] * k + 0.05 * s * (1 - rm), c[1] * k + 0.015 * s * (1 - rm), c[2] * k];
      var hh = 0.5 + (nLo[i] - 0.5) * 0.06;
      if (dE < 2) { hh -= 0.5 * (1 - dE / 2); c = [c[0] * 0.3, c[1] * 0.3, c[2] * 0.3]; }
      else if (dE >= 3 && dE <= 7) { var wv = 1 - Math.abs(dE - 5) / 2; hh += 0.28 * wv * (0.7 + 0.6 * nHi[i]); if (rm < 0.5) c = [c[0] * (1 + 0.15 * wv), c[1] * (1 + 0.1 * wv), c[2] * (1 + 0.05 * wv)]; }
      var dx = 0, dy = 0, d2 = 99, cc, rv;
      for (cc = 0; cc < 2; cc++) {
        dx = px - (cc ? 117 : 10); dy = (py % 16) - 8; rv = dx * dx + dy * dy; if (rv < d2) d2 = rv;
        dx = (px % 16) - 8; dy = py - (cc ? 117 : 10); rv = dx * dx + dy * dy; if (rv < d2) d2 = rv;
      }
      if (d2 < 9) { var dome = 1 - d2 / 9; hh += 0.6 * dome; c = [c[0] * (0.8 + 0.5 * dome), c[1] * (0.8 + 0.4 * dome), c[2] * (0.8 + 0.4 * dome)]; if (d2 > 6) c = [c[0] * 0.5, c[1] * 0.5, c[2] * 0.5]; }
      hh += rm * (nMid[i] - 0.5) * 0.4 - rm * smooth(0.72, 0.8, nHi[i]) * 0.35 + paintM * 0.06;
      hgt[i] = hh;
      var o = i * 4;
      rgba[o] = clamp(c[0], 0, 1) * 255; rgba[o + 1] = clamp(c[1], 0, 1) * 255; rgba[o + 2] = clamp(c[2], 0, 1) * 255; rgba[o + 3] = 255;
      var r = lerp(lerp(0.3, 0.55, paintM), 0.93, rm) + (nFine[i] - 0.5) * 0.14; if (dE < 2) r = 0.92;
      var rb = clamp(r, 0, 1) * 255; rgh[o] = rb; rgh[o + 1] = rb; rgh[o + 2] = rb; rgh[o + 3] = 255;
    }
    return { map: toCanvas(W, H, rgba), normal: toCanvas(W, H, normalFromHeight(hgt, W, H, 5.5)), rough: toCanvas(W, H, rgh) };
  }

  /* props: painted-metal tile with edge wear (mapped on every box/cylinder) */
  function propTextures() {
    var W = 256, H = 256, N = W * H, i, x, y;
    var rustF = fbm(W, H, 4, 4, 5, 91), nHi = vnoise(W, H, 64, 64, 93), streak = fbm(W, H, 36, 3, 3, 95), nMid = fbm(W, H, 8, 8, 4, 97);
    var hgt = new Float32Array(N), rgba = new Uint8ClampedArray(N * 4);
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
      i = y * W + x;
      var dE = Math.min(x, W - 1 - x, y, H - 1 - y);
      var wear = 1 - smooth(2, 10 + nHi[i] * 16, dE);
      var ra = rustF[i] + 0.3 * (streak[i] - 0.5) + (y / H) * 0.16 + wear * 0.22;
      var rm = smooth(0.545, 0.555, ra), bare = smooth(0.5, 0.52, wear * (0.5 + nHi[i]));
      var base = 0.78 + 0.22 * nMid[i];
      var c = [base, base, base];
      var rc = mix([0.45, 0.2, 0.08], [0.78, 0.34, 0.1], smooth(0.35, 0.7, nMid[i]));
      if (smooth(0.64, 0.65, ra) > 0.5) rc = [0.11, 0.07, 0.06];
      c = mix(c, [0.6, 0.6, 0.62], bare * (1 - rm));
      c = mix(c, rc, rm);
      var s = smooth(0.6, 0.8, streak[i]) * (1 - rm); c = [c[0] * (1 - 0.35 * s), c[1] * (1 - 0.38 * s), c[2] * (1 - 0.4 * s)];
      var seam = (x % 128 < 2 || y % 128 < 2); if (seam) c = [c[0] * 0.4, c[1] * 0.4, c[2] * 0.4];
      var hh = 0.5 + rm * (nMid[i] - 0.5) * 0.3 - (seam ? 0.4 : 0) + wear * 0.15 - rm * smooth(0.7, 0.8, nHi[i]) * 0.3;
      hgt[i] = hh;
      var o = i * 4; rgba[o] = clamp(c[0], 0, 1) * 255; rgba[o + 1] = clamp(c[1], 0, 1) * 255; rgba[o + 2] = clamp(c[2], 0, 1) * 255; rgba[o + 3] = 255;
    }
    return { map: toCanvas(W, H, rgba), normal: toCanvas(W, H, normalFromHeight(hgt, W, H, 4)) };
  }

  function dotCanvas(inner) {
    var S = 64, d = new Uint8ClampedArray(S * S * 4), x, y;
    for (y = 0; y < S; y++) for (x = 0; x < S; x++) {
      var dx = (x + 0.5 - S / 2) / (S / 2), dy = (y + 0.5 - S / 2) / (S / 2), r = Math.sqrt(dx * dx + dy * dy);
      var a = inner ? smooth(1, 0, r) : smooth(1, 0.6, r), o = (y * S + x) * 4;
      d[o] = d[o + 1] = d[o + 2] = 255; d[o + 3] = clamp(a, 0, 1) * 255;
    }
    return toCanvas(S, S, d);
  }

  /* --------------------------------------------------- geometry builder */
  var _v = new T.Vector3(), _m3 = new T.Matrix3(), _m = new T.Matrix4(), _q = new T.Quaternion(), _p = new T.Vector3(), _s = new T.Vector3(), _e = new T.Euler(), _up = new T.Vector3(0, 1, 0), _d = new T.Vector3();
  function Builder() { this.p = []; this.n = []; this.u = []; this.c = []; this.s = []; this.tris = 0; }
  Builder.prototype.pushVert = function (x, y, z, nx, ny, nz, u, v, col, sw) {
    this.p.push(x, y, z); this.n.push(nx, ny, nz); this.u.push(u, v); this.c.push(col[0], col[1], col[2]); this.s.push(sw);
  };
  Builder.prototype.addGeo = function (geo, m, col, swH) {
    var pa = geo.attributes.position, na = geo.attributes.normal, ua = geo.attributes.uv, idx = geo.index, cnt = idx ? idx.count : pa.count, j, a;
    _m3.getNormalMatrix(m);
    for (j = 0; j < cnt; j++) {
      a = idx ? idx.getX(j) : j;
      _v.fromBufferAttribute(pa, a).applyMatrix4(m);
      var px = _v.x, py = _v.y, pz = _v.z;
      _v.fromBufferAttribute(na, a).applyMatrix3(_m3).normalize();
      this.pushVert(px, py, pz, _v.x, _v.y, _v.z, ua ? ua.getX(a) : 0, ua ? ua.getY(a) : 0, col, swH > 0 ? Math.pow(clamp(py / swH, 0, 1), 1.6) : 0);
    }
    this.tris += cnt / 3;
  };
  Builder.prototype.append = function (b, m) {
    var n = b.p.length / 3, j; _m3.getNormalMatrix(m);
    for (j = 0; j < n; j++) {
      _v.set(b.p[j * 3], b.p[j * 3 + 1], b.p[j * 3 + 2]).applyMatrix4(m);
      var px = _v.x, py = _v.y, pz = _v.z;
      _v.set(b.n[j * 3], b.n[j * 3 + 1], b.n[j * 3 + 2]).applyMatrix3(_m3).normalize();
      this.pushVert(px, py, pz, _v.x, _v.y, _v.z, b.u[j * 2], b.u[j * 2 + 1], [b.c[j * 3], b.c[j * 3 + 1], b.c[j * 3 + 2]], b.s[j]);
    }
    this.tris += n / 3;
  };
  Builder.prototype.toGeometry = function () {
    var g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(this.u, 2));
    g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3));
    g.setAttribute('aSw', new T.Float32BufferAttribute(this.s, 1));
    return g;
  };

  var G = {};
  function gbox() { return G.box || (G.box = new T.BoxGeometry(1, 1, 1)); }
  function gcyl(seg) { return G['c' + seg] || (G['c' + seg] = new T.CylinderGeometry(1, 1, 1, seg, 1, false)); }
  function gtap() { return G.tap || (G.tap = new T.CylinderGeometry(0.66, 1, 1, 5, 1, true)); }
  function gcone(seg) { return G['k' + seg] || (G['k' + seg] = new T.ConeGeometry(1, 1, seg, 1)); }

  function part(b, geo, px, py, pz, sx, sy, sz, col, rx, ry, rz, swH) {
    _e.set(rx || 0, ry || 0, rz || 0); _q.setFromEuler(_e); _p.set(px, py, pz); _s.set(sx, sy, sz);
    _m.compose(_p, _q, _s); b.addGeo(geo, _m, col, swH || 0);
  }
  function beam(b, ax, ay, az, bx, by, bz, th, col) {
    _d.set(bx - ax, by - ay, bz - az); var len = _d.length(); if (len < 1e-3) return;
    _d.multiplyScalar(1 / len); _q.setFromUnitVectors(_up, _d);
    _p.set((ax + bx) / 2, (ay + by) / 2, (az + bz) / 2); _s.set(th, len, th);
    _m.compose(_p, _q, _s); b.addGeo(gbox(), _m, col, 0);
  }
  function corrWall(b, w, h, n, depth, m, col) {
    var i, segs = n * 2, nt = new T.Matrix3().getNormalMatrix(m);
    for (i = 0; i < segs; i++) {
      var x0 = i * w / segs, x1 = (i + 1) * w / segs, z0 = (i & 1) * depth, z1 = ((i + 1) & 1) * depth;
      var nz = x1 - x0, nx = -(z1 - z0), l = Math.sqrt(nx * nx + nz * nz); nx /= l; nz /= l;
      var vs = [[x0, 0, z0, 0, 0], [x1, 0, z1, 1, 0], [x1, h, z1, 1, 1], [x0, h, z0, 0, 1]], order = [0, 1, 2, 0, 2, 3], k;
      for (k = 0; k < 6; k++) {
        var vv = vs[order[k]];
        _v.set(vv[0], vv[1], vv[2]).applyMatrix4(m); var px = _v.x, py = _v.y, pz = _v.z;
        _v.set(nx, 0, nz).applyMatrix3(nt).normalize();
        b.pushVert(px, py, pz, _v.x, _v.y, _v.z, vv[3] * n * 0.5, vv[4], col, 0);
      }
      b.tris += 2;
    }
  }

  /* ----------------------------------------------------------- props */
  var PAINT = [[0.8, 0.32, 0.2], [0.3, 0.5, 0.55], [0.75, 0.62, 0.3], [0.45, 0.5, 0.38], [0.7, 0.7, 0.68], [0.55, 0.35, 0.3]];
  function tintCol(rnd) { var p = PAINT[(rnd() * PAINT.length) | 0]; return mix([1, 1, 1], p, 0.62); }
  var EDGE = [0.9, 0.55, 0.32];

  function mContainer(b, s, rnd) {
    var len = s, wid = s * 0.21, hgt = s * 0.22, col = tintCol(rnd), dark = [col[0] * 0.8, col[1] * 0.8, col[2] * 0.8], t = hgt * 0.035;
    part(b, gbox(), 0, hgt / 2, 0, len, hgt, wid * 0.95, dark);
    var m1 = new T.Matrix4().makeTranslation(-len / 2, 0, wid * 0.475);
    corrWall(b, len, hgt, 13, wid * 0.045, m1, col);
    var m2 = new T.Matrix4().makeRotationY(Math.PI).setPosition(len / 2, 0, -wid * 0.475);
    corrWall(b, len, hgt, 13, wid * 0.045, m2, col);
    var sx, sy, sz;
    for (sy = 0; sy < 2; sy++) for (sz = -1; sz <= 1; sz += 2) part(b, gbox(), 0, sy ? hgt - t / 2 : t / 2, sz * wid * 0.49, len, t * 1.3, t * 1.3, EDGE);
    for (sx = -1; sx <= 1; sx += 2) {
      for (sz = -1; sz <= 1; sz += 2) { part(b, gbox(), sx * (len / 2 - t / 2), hgt / 2, sz * wid * 0.49, t * 1.3, hgt, t * 1.3, EDGE); }
      part(b, gbox(), sx * (len / 2 - t / 2), hgt / 2, 0, t * 0.8, hgt, wid * 0.95, col);
      part(b, gcyl(6), sx * len / 2, hgt / 2, wid * 0.12, t * 0.4, hgt * 0.95, t * 0.4, [0.8, 0.6, 0.5]);
      part(b, gcyl(6), sx * len / 2, hgt / 2, -wid * 0.12, t * 0.4, hgt * 0.95, t * 0.4, [0.8, 0.6, 0.5]);
    }
    part(b, gbox(), 0, hgt + t * 0.2, 0, len * 0.99, t * 0.6, wid * 0.96, [col[0] * 0.9, col[1] * 0.75, col[2] * 0.7]);
  }
  function mBarrel(b, r, rnd) {
    var col = tintCol(rnd), h = r * 1.8, k;
    part(b, gcyl(10), 0, h / 2, 0, r, h, r, col);
    for (k = 0; k < 3; k++) part(b, gcyl(10), 0, h * (0.08 + k * 0.42), 0, r * 1.05, h * 0.07, r * 1.05, [col[0] * 0.7, col[1] * 0.6, col[2] * 0.55]);
    part(b, gcyl(10), 0, h + r * 0.02, 0, r * 0.88, r * 0.06, r * 0.88, [0.35, 0.22, 0.15]);
  }
  function mFuselage(b, R, rnd) {
    var len = R * 9, col = [0.78, 0.76, 0.72], k, ex = len / 2;
    part(b, gcyl(12), 0, 0, 0, R, len, R, col, 0, 0, Math.PI / 2);
    for (k = 0; k < 8; k++) part(b, gcyl(12), -ex + (k + 0.5) * len / 8, 0, 0, R * 1.03, R * 0.12, R * 1.03, [0.6, 0.4, 0.3], 0, 0, Math.PI / 2);
    part(b, gcone(12), ex + R * 0.9, 0, 0, R, R * 1.8, R, [0.6, 0.62, 0.64], 0, 0, -Math.PI / 2);
    part(b, gcone(12), -ex - R * 1.4, R * 0.15, 0, R, R * 2.8, R, [0.7, 0.7, 0.7], 0, 0, Math.PI / 2);
    part(b, gbox(), -ex - R * 0.4, R * 1.9, 0, R * 1.4, R * 2.4, R * 0.12, [0.75, 0.35, 0.25], 0, 0, -0.3);
    part(b, gbox(), -ex - R * 0.8, R * 0.3, 0, R * 1.5, R * 0.1, R * 3.2, [0.7, 0.7, 0.7]);
    part(b, gbox(), ex * 0.1, -R * 0.15, 0, R * 2.4, R * 0.14, R * 5.6, [0.74, 0.6, 0.5], 0.0, 0.25, 0.08);
    part(b, gcyl(8), ex * 0.1, -R * 0.7, R * 2.1, R * 0.5, R * 1.6, R * 0.5, [0.35, 0.3, 0.28], 0, 0, Math.PI / 2);
    for (k = 0; k < 9; k++) for (var sd = -1; sd <= 1; sd += 2) if (rnd() > 0.15) part(b, gbox(), -ex * 0.7 + k * R * 0.95, R * 0.3, sd * R * 1.0, R * 0.3, R * 0.22, R * 0.08, [0.07, 0.08, 0.09]);
    for (k = 0; k < 5; k++) { var a = k * 0.55 + 0.2; beam(b, ex, Math.sin(a) * R, Math.cos(a) * R, ex + R * (0.5 + rnd()), Math.sin(a) * R * (1.2 + rnd() * 0.3), Math.cos(a) * R * 1.2, R * 0.08, [0.55, 0.25, 0.1]); }
  }
  function mTower(b, H, rnd) {
    var w0 = 0.17 * H, w1 = 0.12 * H, th = H * 0.011, col = [0.62, 0.34, 0.2], t, k, sx, sz;
    var ys = [0, 0.17, 0.34, 0.5];
    for (sx = -1; sx <= 1; sx += 2) for (sz = -1; sz <= 1; sz += 2) beam(b, sx * w0, 0, sz * w0, sx * w1, 0.5 * H, sz * w1, th * 1.4, col);
    for (t = 0; t < 4; t++) {
      var w = lerp(w0, w1, ys[t] / 0.5) ;
      beam(b, -w, ys[t] * H, -w, w, ys[t] * H, -w, th, col); beam(b, -w, ys[t] * H, w, w, ys[t] * H, w, th, col);
      beam(b, -w, ys[t] * H, -w, -w, ys[t] * H, w, th, col); beam(b, w, ys[t] * H, -w, w, ys[t] * H, w, th, col);
    }
    for (t = 0; t < 3; t++) {
      var wa = lerp(w0, w1, ys[t] / 0.5), wb = lerp(w0, w1, ys[t + 1] / 0.5), ya = ys[t] * H, yb = ys[t + 1] * H;
      for (k = 0; k < 4; k++) {
        if (rnd() < 0.12) continue; var s1 = k < 2 ? (k ? 1 : -1) : 0, s2 = k >= 2 ? (k === 3 ? 1 : -1) : 0;
        if (s1) { beam(b, s1 * wa, ya, -wa, s1 * wb, yb, wb, th * 0.7, col); beam(b, s1 * wa, ya, wa, s1 * wb, yb, -wb, th * 0.7, col); }
        else { beam(b, -wa, ya, s2 * wa, wb, yb, s2 * wb, th * 0.7, col); beam(b, wa, ya, s2 * wa, -wb, yb, s2 * wb, th * 0.7, col); }
      }
    }
    var tr = H * 0.2, tc = [0.55, 0.45, 0.4];
    part(b, gcyl(12), 0, H * 0.5 + H * 0.14, 0, tr, H * 0.28, tr, tc);
    part(b, gcyl(12), 0, H * 0.58, 0, tr * 1.04, H * 0.025, tr * 1.04, [0.4, 0.22, 0.14]);
    part(b, gcyl(12), 0, H * 0.7, 0, tr * 1.04, H * 0.025, tr * 1.04, [0.4, 0.22, 0.14]);
    part(b, gcone(12), 0, H * 0.5 + H * 0.28 + H * 0.06, 0, tr * 1.1, H * 0.12, tr * 1.1, [0.5, 0.3, 0.22]);
    part(b, gcyl(6), tr * 0.8, H * 0.25, 0, H * 0.012, H * 0.5, H * 0.012, [0.3, 0.2, 0.15]);
  }
  function mPylon(b, H) {
    var th = H * 0.009, col = [0.5, 0.52, 0.5], ys = [0, 0.3, 0.55, 0.75, 0.92], t, sx, sz, k;
    function wd(y) { return H * lerp(0.13, 0.025, y); }
    for (sx = -1; sx <= 1; sx += 2) for (sz = -1; sz <= 1; sz += 2) for (t = 0; t < 4; t++) beam(b, sx * wd(ys[t]), ys[t] * H, sz * wd(ys[t]), sx * wd(ys[t + 1]), ys[t + 1] * H, sz * wd(ys[t + 1]), th * 1.5, col);
    for (t = 0; t < 5; t++) { var w = wd(ys[t]), y = ys[t] * H; beam(b, -w, y, -w, w, y, -w, th, col); beam(b, -w, y, w, w, y, w, th, col); beam(b, -w, y, -w, -w, y, w, th, col); beam(b, w, y, -w, w, y, w, th, col); }
    for (t = 0; t < 4; t++) {
      var wa = wd(ys[t]), wb = wd(ys[t + 1]), ya = ys[t] * H, yb = ys[t + 1] * H, f = t & 1 ? 1 : -1;
      beam(b, -wa, ya, f * wa, wb, yb, f * wb, th * 0.7, col); beam(b, wa, ya, f * wa, -wb, yb, f * wb, th * 0.7, col);
      beam(b, f * wa, ya, -wa, f * wb, yb, wb, th * 0.7, col); beam(b, f * wa, ya, wa, f * wb, yb, -wb, th * 0.7, col);
    }
    var arms = [[0.86, 0.3], [0.7, 0.22]];
    for (k = 0; k < 2; k++) {
      beam(b, -arms[k][1] * H, arms[k][0] * H, 0, arms[k][1] * H, arms[k][0] * H, 0, th * 1.4, col);
      for (sx = -1; sx <= 1; sx += 2) part(b, gcyl(6), sx * arms[k][1] * H, arms[k][0] * H - H * 0.02, 0, th * 1.6, H * 0.04, th * 1.6, [0.4, 0.45, 0.4]);
    }
    part(b, gcyl(5), 0, H * 0.97, 0, th, H * 0.06, th, col);
    return [[-0.3 * H, 0.84 * H], [0.3 * H, 0.84 * H], [-0.22 * H, 0.68 * H], [0.22 * H, 0.68 * H]];
  }
  function mTree(b, rnd, H) {
    var segCount = 0;
    function branch(px, py, pz, dx, dy, dz, len, rad, depth) {
      var l = Math.sqrt(dx * dx + dy * dy + dz * dz); dx /= l; dy /= l; dz /= l;
      _d.set(dx, dy, dz); _q.setFromUnitVectors(_up, _d);
      _p.set(px + dx * len / 2, py + dy * len / 2, pz + dz * len / 2); _s.set(rad, len, rad);
      _m.compose(_p, _q, _s);
      var g = 0.2 + 0.14 * (5 - depth), col = [g * 1.05, g * 0.95, g * 0.88];
      b.addGeo(gtap(), _m, col, H * 1.15); segCount++;
      if (depth <= 0) return;
      var ex = px + dx * len, ey = py + dy * len, ez = pz + dz * len, n = (depth > 3 ? 2 : 2) + (rnd() < 0.4 ? 1 : 0), i;
      for (i = 0; i < n; i++) {
        if (depth < 3 && rnd() < 0.22) continue;
        var ang = 0.35 + rnd() * 0.5, az = rnd() * TAU, px2 = Math.cos(az), pz2 = Math.sin(az);
        var ax = dy * pz2 - dz * 0, // pick perpendicular via cross with (px2,0,pz2)
            ay = dz * px2 - dx * pz2, az2 = dx * 0 - dy * px2;
        var al = Math.sqrt(ax * ax + ay * ay + az2 * az2) || 1; ax /= al; ay /= al; az2 /= al;
        var ca = Math.cos(ang), sa = Math.sin(ang);
        var cx = dx * ca + (ay * dz - az2 * dy) * sa, cy = dy * ca + (az2 * dx - ax * dz) * sa + 0.12 - (depth < 2 ? 0.1 : 0), cz = dz * ca + (ax * dy - ay * dx) * sa;
        branch(ex, ey, ez, cx, cy, cz, len * (0.68 + rnd() * 0.1), rad * 0.62, depth - 1);
      }
    }
    var lean = (rnd() - 0.5) * 0.25;
    branch(0, 0, 0, lean, 1, (rnd() - 0.5) * 0.25, H * 0.3, H * 0.02, 4);
    return segCount;
  }
  function mPlatform(b, r, rnd) {
    var col = [0.26, 0.2, 0.17];
    part(b, gcyl(8), 0, -r * 0.3, 0, r, r * 0.6, r, col, 0, rnd() * TAU, 0);
    part(b, gcone(8), 0, -r * 0.6 - r * 0.45, 0, r * 0.7, r * 0.9, r * 0.7, [0.18, 0.13, 0.1], Math.PI, rnd() * TAU, 0);
    part(b, gbox(), (rnd() - 0.5) * r * 0.6, 0.02 * r, (rnd() - 0.5) * r * 0.6, r * 0.5, r * 0.04, r * 0.4, [0.5, 0.36, 0.28], 0, rnd() * TAU, 0);
  }

  /* ------------------------------------------------------------ theme */
  function rustTheme() {
    var cache = null, disposables = [];
    function ensure() {
      if (cache) return cache;
      var rt = rampTextures(), pt = propTextures(), c = {};
      c.ramp = rt;
      c.propMap = new T.CanvasTexture(pt.map); c.propMap.colorSpace = T.SRGBColorSpace;
      c.propMap.wrapS = c.propMap.wrapT = T.RepeatWrapping;
      c.propNormal = new T.CanvasTexture(pt.normal); c.propNormal.wrapS = c.propNormal.wrapT = T.RepeatWrapping;
      c.dot = new T.CanvasTexture(dotCanvas(true)); c.dot.colorSpace = T.SRGBColorSpace;
      c.soft = new T.CanvasTexture(dotCanvas(false)); c.soft.colorSpace = T.SRGBColorSpace;
      c.wind = { value: 0 };
      c.propMat = new T.MeshStandardMaterial({ map: c.propMap, normalMap: c.propNormal, normalScale: new T.Vector2(1.2, 1.2), vertexColors: true, roughness: 0.78, metalness: 0.45, envMapIntensity: 0.9 });
      c.treeMat = new T.MeshStandardMaterial({ map: c.propMap, normalMap: c.propNormal, vertexColors: true, roughness: 0.95, metalness: 0.05, side: T.DoubleSide });
      c.treeMat.onBeforeCompile = function (sh) {
        sh.uniforms.uWind = c.wind;
        sh.vertexShader = 'attribute float aSw;\nuniform float uWind;\n' + sh.vertexShader.replace('#include <begin_vertex>',
          '#include <begin_vertex>\n#ifdef USE_INSTANCING\nfloat ph = instanceMatrix[3].x*0.0021 + instanceMatrix[3].z*0.0017;\n#else\nfloat ph = 0.0;\n#endif\n' +
          'transformed.x += sin(uWind*1.3 + ph + transformed.y*0.0015)*aSw*70.0 + sin(uWind*3.1 + ph*2.0)*aSw*aSw*16.0;\n' +
          'transformed.z += cos(uWind*1.0 + ph*1.4)*aSw*40.0;');
      };
      c.treeMat.customProgramCacheKey = function () { return 'rusttree1'; };
      c.smokeMat = new T.SpriteMaterial({ map: c.soft, color: 0x2c241f, transparent: true, opacity: 0.32, depthWrite: false });
      c.hazeMat = new T.SpriteMaterial({ map: c.soft, color: 0xb88a62, transparent: true, opacity: 0.3, depthWrite: false });
      c.fireMat = new T.SpriteMaterial({ map: c.dot, color: new T.Color(3.2, 1.2, 0.3), transparent: true, opacity: 0.95, depthWrite: false, blending: T.AdditiveBlending });
      cache = c; return c;
    }

    function makeIsland(c) {
      return function (THREE_, rnd, size) {
        var g = new T.Group(), b = new Builder();
        var ico = new T.IcosahedronGeometry(1, 1), pa = ico.attributes.position, i;
        for (i = 0; i < pa.count; i++) {
          var x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i), d = 0.85 + rnd() * 0.3;
          pa.setXYZ(i, x * size * d, y > 0 ? 0 : y * size * 0.55 * d, z * size * d);
        }
        ico.computeVertexNormals();
        b.addGeo(ico, _m.identity(), [0.3, 0.23, 0.19], 0);
        part(b, gcone(7), 0, -size * 0.55 - size * 0.4, 0, size * 0.45, size * 0.9, size * 0.45, [0.2, 0.15, 0.12], Math.PI, rnd() * TAU, 0);
        var r = rnd(), s = size;
        if (r < 0.34) { var k; for (k = 0; k < 3; k++) { _m.makeTranslation((rnd() - 0.5) * s * 0.9, 0, (rnd() - 0.5) * s * 0.9); var bb = new Builder(); mBarrel(bb, s * 0.07, rnd); b.append(bb, _m); } }
        else if (r < 0.68) { var cb = new Builder(); mContainer(cb, s * 0.9, rnd); _m.makeRotationY(rnd() * TAU).setPosition((rnd() - 0.5) * s * 0.3, 0, (rnd() - 0.5) * s * 0.3); b.append(cb, _m); }
        else { var tb = new Builder(); mTree(tb, rnd, s * 1.4); _m.makeTranslation((rnd() - 0.5) * s * 0.4, 0, (rnd() - 0.5) * s * 0.4); b.append(tb, _m); }
        var mesh = new T.Mesh(b.toGeometry(), c.propMat); g.add(mesh);
        return g;
      };
    }
    var RV = new T.Vector3();
    function nearFade(op) { return function (r_, sc_, cam_) { var d = this.getWorldPosition(RV).distanceTo(cam_.position), k = (d - Math.max(this.scale.x, this.scale.y) * .75) / 1600; this.material.opacity = op * (k < 0 ? 0 : k > 1 ? 1 : k * k * (3 - 2 * k)); }; }
    function makeCloud(c) {
      return function (THREE_, rnd) {
        var g = new T.Group(), n = 4 + ((rnd() * 3) | 0), i;
        for (i = 0; i < n; i++) {
          var sp = new T.Sprite(c.hazeMat.clone()), s = 700 + rnd() * 1100;
          sp.onBeforeRender = nearFade(0.3);
          sp.position.set((rnd() - 0.5) * 1400, (rnd() - 0.5) * 120, (rnd() - 0.5) * 900); sp.scale.set(s, s * 0.45, 1); g.add(sp);
        }
        return g;
      };
    }

    return {
      id: 'rust', name: 'Rust-like',
      apply: function (ctx) {
        var c = ensure(), rnd = ctx.rnd || Math.random, P = ctx.path || [], i, k;
        var created = [];
        /* sky / lights / grade */
        call(ctx, 'setSky', [0.26, 0.34, 0.4], [0.82, 0.6, 0.42], [0.95, 0.78, 0.56], 1.7);
        call(ctx, 'setEnv', 1.0);
        call(ctx, 'setLights', { hemi: 0.8, sun: 2.4, sunColor: 0xffb070, hemiSky: 0x9fb2bb, hemiGround: 0x4a3322 });
        call(ctx, 'setTone', 1.0, 'aces');
        call(ctx, 'setPost', { bloom: 0.5, bloomThreshold: 0.85, saturation: 0.82, contrast: 1.22, exposure: 1.05, tint: [1.07, 0.98, 0.88], lift: [0.0, 0.014, 0.03], vignette: 0.34, grain: 0.05, aberration: 0.0015, speedBlur: 0.12 });
        call(ctx, 'setGodRays', 1.4, [1.0, 0.62, 0.3]);
        call(ctx, 'setHud', { font: "'Courier New',monospace", accent: '#e07a30', accent2: '#8b4a22', text: '#efe0c4' });
        call(ctx, 'streakColor', 0xe8b080);
        if (ctx.fog) { ctx.fog.near = 3500; ctx.fog.far = 14000; }
        /* ramp */
        call(ctx, 'recolorRamps', [0xffffff], 0.72, 1.12);
        call(ctx, 'setRampMaps', { map: c.ramp.map, normalMap: c.ramp.normal, roughnessMap: c.ramp.rough, normalScale: [2.2, 2.2] });
        call(ctx, 'setRampFx', { macro: 0.35, wear: 0.55, detail: 0.8, scale: 1.2, wet: 0.35, wetColor: [0.36, 0.46, 0.56], dust: 0.3, clearcoat: 0.35, clearcoatRoughness: 0.35 });
        var rm = ctx.rampMat;
        if (rm) { rm.roughness = 1.0; rm.metalness = 0.6; rm.envMapIntensity = 1.0; }
        if (ctx.slabMat) { try { ctx.slabMat.color.setHex(0x4a2a1a); ctx.slabMat.roughness = 0.85; ctx.slabMat.metalness = 0.6; } catch (e) {} }
        call(ctx, 'rimColor', 0xd8622a);
        var NAT = !!(window.NatureKit && window.NaturePacks && NaturePacks.rust_kenney && ctx.path && ctx.path.length > 4);
        call(ctx, 'replaceIslands', NAT ? function () { return new T.Group(); } : makeIsland(c));
        call(ctx, 'replaceClouds', function () { return new T.Group(); });


        /* ---------- survival-game wilderness: low-poly terrain + real CC0 Kenney pines/rocks/stumps via NatureKit ---------- */
        var nat = null, DROP = 1800, groundY = function () { return -DROP; };
        if (NAT) {
          var PL = P.length, mnx = 1e30, mxx = -1e30, mnz = 1e30, mxz = -1e30, kk, q0;
          for (kk = 0; kk < PL; kk++) { q0 = P[kk].p; mnx = Math.min(mnx, q0[0]); mxx = Math.max(mxx, q0[0]); mnz = Math.min(mnz, q0[2]); mxz = Math.max(mxz, q0[2]); }
          var TN = 120, TW = TN + 1, PAD = 12000, CS = 2000, GW = Math.floor((mxx - mnx) / CS) + 1, GH = Math.floor((mxz - mnz) / CS) + 1, bucket = {};
          for (kk = 0; kk < PL; kk++) { q0 = P[kk].p; var bk = Math.floor((q0[2] - mnz) / CS) * GW + Math.floor((q0[0] - mnx) / CS); (bucket[bk] = bucket[bk] || []).push(kk); }
          var nearestY = function (x, z) {
            var cx = Math.floor((x - mnx) / CS), cz = Math.floor((z - mnz) / CS), best = 1e30, by = 0, found = false, r, dx, dz, st, b, j, d, qq;
            for (r = 0; r <= 8; r++) {
              for (dx = -r; dx <= r; dx++) {
                st = Math.abs(dx) === r ? 1 : 2 * r;
                for (dz = -r; dz <= r; dz += st) {
                  var ci = cx + dx, cj = cz + dz; b = (ci < 0 || cj < 0 || ci >= GW || cj >= GH) ? null : bucket[cj * GW + ci]; if (!b) continue;
                  for (j = 0; j < b.length; j++) { qq = P[b[j]].p; d = (qq[0] - x) * (qq[0] - x) + (qq[2] - z) * (qq[2] - z); if (d < best) { best = d; by = qq[1]; found = true; } }
                }
              }
              if (found && (r * CS) * (r * CS) >= best) return by;
            }
            if (found) return by;
            for (j = 0; j < PL; j++) { qq = P[j].p; d = (qq[0] - x) * (qq[0] - x) + (qq[2] - z) * (qq[2] - z); if (d < best) { best = d; by = qq[1]; } }
            return by;
          };
          var tx0 = mnx - PAD, tz0 = mnz - PAD, spX = (mxx - mnx + 2 * PAD) / TN, spZ = (mxz - mnz + 2 * PAD) / TN, H = new Float32Array(TW * TW), ix, iz, pass, tmp, ax, az, sm0, cn;
          for (iz = 0; iz < TW; iz++) for (ix = 0; ix < TW; ix++) H[iz * TW + ix] = nearestY(tx0 + ix * spX, tz0 + iz * spZ) - DROP;
          for (pass = 0; pass < 3; pass++) {
            tmp = new Float32Array(TW * TW);
            for (iz = 0; iz < TW; iz++) for (ix = 0; ix < TW; ix++) {
              sm0 = 0; cn = 0;
              for (az = iz - 1; az <= iz + 1; az++) for (ax = ix - 1; ax <= ix + 1; ax++) { sm0 += H[Math.min(TN, Math.max(0, az)) * TW + Math.min(TN, Math.max(0, ax))]; cn++; }
              tmp[iz * TW + ix] = sm0 / cn;
            }
            H = tmp;
          }
          /* gentle rolling hills on top of the smoothed floor */
          for (iz = 0; iz < TW; iz++) for (ix = 0; ix < TW; ix++) { var wx = tx0 + ix * spX, wz = tz0 + iz * spZ; H[iz * TW + ix] += Math.sin(wx * .00033 + Math.sin(wz * .0002) * 2) * 340 + Math.sin(wz * .00041 - wx * .0001) * 260; }
          var HF = H;
          groundY = function (x, z) {
            var fx = Math.min(TN - 1e-3, Math.max(0, (x - tx0) / spX)), fz = Math.min(TN - 1e-3, Math.max(0, (z - tz0) / spZ)), x0 = Math.floor(fx), z0 = Math.floor(fz), tx = fx - x0, tz = fz - z0, i0 = z0 * TW + x0;
            return (HF[i0] * (1 - tx) + HF[i0 + 1] * tx) * (1 - tz) + (HF[i0 + TW] * (1 - tx) + HF[i0 + TW + 1] * tx) * tz;
          };
          var tpos = [], tcol = [], tind = [], minH = 1e30, hv, nz1, tcl = [[.36, .33, .2], [.3, .29, .17], [.42, .36, .24], [.27, .25, .16], [.34, .27, .19]];
          for (iz = 0; iz < TW; iz++) for (ix = 0; ix < TW; ix++) {
            hv = H[iz * TW + ix]; if (hv < minH) minH = hv; var wx2 = tx0 + ix * spX, wz2 = tz0 + iz * spZ;
            tpos.push(wx2, hv, wz2); nz1 = .5 + .5 * Math.sin(wx2 * .0011 + Math.sin(wz2 * .0009) * 2.2) * Math.sin(wz2 * .0013 - wx2 * .0004); var ci2 = tcl[Math.floor(clamp(nz1 * 5, 0, 4.99))], hs = .9 + .2 * hash1(ix * 131 + iz * 17);
            tcol.push(ci2[0] * hs, ci2[1] * hs, ci2[2] * hs);
          }
          var cxw = tx0 + TN * spX * .5, czw = tz0 + TN * spZ * .5, perim = [], m, PN, OB = TW * TW;
          for (ix = 0; ix < TN; ix++) perim.push(ix);
          for (iz = 0; iz < TN; iz++) perim.push(iz * TW + TN);
          for (ix = TN; ix > 0; ix--) perim.push(TN * TW + ix);
          for (iz = TN; iz > 0; iz--) perim.push(iz * TW);
          PN = perim.length;
          for (m = 0; m < PN; m++) { tpos.push(cxw + (tpos[perim[m] * 3] - cxw) * 6, minH - 300, czw + (tpos[perim[m] * 3 + 2] - czw) * 6); tcol.push(.22, .2, .13); }
          var tri = function (a, b, c3) {
            var yc = (tpos[b * 3 + 2] - tpos[a * 3 + 2]) * (tpos[c3 * 3] - tpos[a * 3]) - (tpos[b * 3] - tpos[a * 3]) * (tpos[c3 * 3 + 2] - tpos[a * 3 + 2]);
            if (yc < 0) { var t2 = b; b = c3; c3 = t2; } tind.push(a, b, c3);
          };
          for (iz = 0; iz < TN; iz++) for (ix = 0; ix < TN; ix++) { var A = iz * TW + ix, Bq = (iz + 1) * TW + ix, C = iz * TW + ix + 1, D = (iz + 1) * TW + ix + 1; tri(A, Bq, C); tri(Bq, D, C); }
          for (m = 0; m < PN; m++) { var m2 = (m + 1) % PN; tri(perim[m], perim[m2], OB + m2); tri(perim[m], OB + m2, OB + m); }
          var tg = new T.BufferGeometry(); tg.setAttribute('position', new T.Float32BufferAttribute(tpos, 3)); tg.setAttribute('color', new T.Float32BufferAttribute(tcol, 3)); tg.setIndex(tind); tg.computeVertexNormals();
          var tmesh = new T.Mesh(tg, new T.MeshLambertMaterial({ vertexColors: true })); tmesh.frustumCulled = false; tmesh.renderOrder = -1; created.push(tmesh); call(ctx, 'add', tmesh);
          var KR = 'rust_kenney', KN = 'kenney_nature', hasKN = !!NaturePacks.kenney_nature;
          var RP = { leafsDark: 0x2e4a2a, leafsGreen: 0x3e5a30, woodBarkDark: 0x40301f, woodBark: 0x4e3a26, woodInner: 0x8a6c47, wood: 0x6a5035, woodDark: 0x4a3724, stone: 0x6b6a64, stoneDark: 0x4f4e49, dirt: 0x5a4630, grass: 0x6b6a3a, colorRed: 0x8a3b2c, colorRedDark: 0x6a2b20, _defaultMat: 0x8a8070, grassDark: 0x4a4a2a };
          var items = [
            { pack: KR, palette: RP, palKey: 'rust', ids: ['tree_pineTallA', 'tree_pineTallC', 'tree_pineTallA_detailed'], n: 1100, h: [1900, 3800], lat: [1400, 11000], bias: 1.3, sway: .004, jitter: .35 },
            { pack: KR, palette: RP, palKey: 'rust', ids: ['tree_pineRoundA', 'tree_pineSmallC'], n: 450, h: [1100, 2300], lat: [1400, 9000], bias: 1.2, sway: .005, jitter: .35 },
            { pack: KR, palette: RP, palKey: 'rust', ids: ['stone_largeA', 'stone_tallH'], n: 380, h: [220, 1100], lat: [1300, 9000], sink: .12, tilt: .25, sway: 0, jitter: .3 },
            { pack: KR, palette: RP, palKey: 'rust', ids: ['stump_roundDetailed', 'log_stack'], n: 150, h: [120, 320], lat: [1300, 6000], sink: .05, tilt: .1, sway: 0, jitter: .3 },
            { pack: KR, palette: RP, palKey: 'rust', ids: ['tree_pineGroundA'], n: 350, h: [160, 420], lat: [1300, 7000], sway: .03, jitter: .35 },
            { pack: KR, palette: RP, palKey: 'rust', ids: ['tent_smallClosed'], n: 14, h: [260, 360], lat: [1500, 4500], sway: 0, jitter: .15 }
          ];
          if (hasKN) {
            items.push({ pack: KN, palette: RP, palKey: 'rust', ids: ['log_large', 'stump_old'], n: 130, h: [140, 420], lat: [1300, 7000], sink: .06, tilt: .15, sway: 0, jitter: .3 });
            items.push({ pack: KN, palette: { grass: 0x8a7d44, leafsGreen: 0x8a7d44, leafsDark: 0x6e6434 }, palKey: 'rustdry', ids: ['grass_leafsLarge'], n: 400, h: [90, 260], lat: [1200, 5000], sway: .08, jitter: .35 });
          }
          nat = NatureKit.scatter(ctx, { path: P, groundY: groundY, seed: 9137, chunks: 10, far: 16000, items: items });
        }

        /* hero scenery */
        var B = new Builder(), trees = [[], [], []], fires = [], smokes = [];
        function spot(idx, off) {
          var pt = P[idx], r = pt.r;
          return { x: pt.p[0] + r[0] * off, y: pt.p[1] + r[1] * off, z: pt.p[2] + r[2] * off, yaw: Math.atan2(-r[2], r[0]), f: pt.f };
        }
        function clearOf(x, y, z, ix, rad) { for (var q = 0; q < P.length; q++) { if (Math.abs(q - ix) < 4) continue; var pp = P[q].p, dx = pp[0] - x, dy = pp[1] - y, dz = pp[2] - z; if (dx * dx + dy * dy + dz * dz < rad * rad) return false; } return true; }
        var kinds = NAT ? [] : ['container', 'tree', 'barrels', 'tower', 'tree', 'fuselage', 'container', 'tree', 'barrels', 'tree'], kc = 0;
        for (i = 4; i < P.length - 2 && !NAT; i += 5) {
          var side = rnd() < 0.5 ? -1 : 1, sp = spot(i, side * (4300 + rnd() * 2600)), by = sp.y + 500 + rnd() * 1500, kind = kinds[kc++ % kinds.length];
          if (!clearOf(sp.x, by, sp.z, i, 5600)) continue;
          var lb = new Builder(), yaw = rnd() * TAU, plat = 0;
          if (kind === 'container') {
            var s = 900 + rnd() * 700; plat = s * 0.8;
            mContainer(lb, s, rnd);
            if (rnd() < 0.75) { var l2 = new Builder(); mContainer(l2, s * 0.9, rnd); _m.makeRotationY((rnd() - 0.5) * 0.7).setPosition(s * 0.05, s * 0.22, s * 0.02); lb.append(l2, _m); }
          } else if (kind === 'barrels') {
            var rb = 90 + rnd() * 70; plat = rb * 7;
            for (k = 0; k < 7; k++) { var l3 = new Builder(); mBarrel(l3, rb, rnd); var ang = k * 2.1 + rnd(), rr = k ? rb * (1.6 + rnd() * 2.4) : 0; _m.makeRotationY(rnd() * TAU); if (k === 5) { _m.makeRotationZ(1.4); } _m.setPosition(Math.cos(ang) * rr, k === 5 ? rb : 0, Math.sin(ang) * rr); lb.append(l3, _m); }
            fires.push({ x: sp.x, y: by + rb * 2.1, z: sp.z, s: rb * 2.4, ph: rnd() * 6 });
          } else if (kind === 'fuselage') {
            var R = 220 + rnd() * 120; plat = R * 5; mFuselage(lb, R, rnd);
            lb.p.forEach(function (v, n2) { if (n2 % 3 === 1) lb.p[n2] = v + R * 1.3; });
            smokes.push({ x: sp.x, y: by + R * 2, z: sp.z, s: R * 3 });
          } else if (kind === 'tower') {
            var Ht = 1800 + rnd() * 1800; plat = Ht * 0.28; mTower(lb, Ht, rnd);
          }
          if (kind === 'tree') {
            var Hh = 1500 + rnd() * 2200, v = (rnd() * 3) | 0, pb = new Builder();
            mPlatform(pb, 380 + rnd() * 260, rnd); _m.makeTranslation(sp.x, by, sp.z); B.append(pb, _m);
            _q.setFromEuler(_e.set((rnd() - 0.5) * 0.08, rnd() * TAU, (rnd() - 0.5) * 0.08));
            trees[v].push(new T.Matrix4().compose(new T.Vector3(sp.x, by, sp.z), _q, new T.Vector3(Hh / 1000, Hh / 1000, Hh / 1000)));
          } else {
            var pb2 = new Builder(); mPlatform(pb2, Math.max(plat, 300), rnd);
            _m.makeTranslation(0, 0, 0); lb.append(pb2, _m);
            var tilt = (rnd() - 0.5) * 0.18;
            _q.setFromEuler(_e.set(tilt * 0.6, yaw, tilt)); _m.compose(_p.set(sp.x, by, sp.z), _q, _s.set(1, 1, 1));
            B.append(lb, _m);
          }
        }
        /* pylon line with cables */
        var pside = rnd() < 0.5 ? -1 : 1, prev = null, pylons = 0;
        for (i = 3; i < P.length - 2 && pylons < 0; i += 9) {
          var ps = spot(i, pside * 2500), PH = 2600 + rnd() * 600, pb3 = new Builder(), tips;
          tips = mPylon(pb3, PH);
          var py0 = P[i].p[1] + 900;
          _q.setFromEuler(_e.set(0, ps.yaw, 0)); _m.compose(_p.set(ps.x, py0, ps.z), _q, _s.set(1, 1, 1));
          var plb = new Builder(); mPlatform(plb, 420, rnd); pb3.append(plb, new T.Matrix4());
          B.append(pb3, _m);
          var cur = tips.map(function (t) { return new T.Vector3(t[0], t[1], 0).applyMatrix4(_m); });
          if (prev) for (k = 0; k < 4; k++) {
            var a = prev[k], bq = cur[k], seg, sag = 160;
            for (seg = 0; seg < 8; seg++) {
              var t0 = seg / 8, t1 = (seg + 1) / 8;
              beam(B, lerp(a.x, bq.x, t0), lerp(a.y, bq.y, t0) - sag * 4 * t0 * (1 - t0), lerp(a.z, bq.z, t0), lerp(a.x, bq.x, t1), lerp(a.y, bq.y, t1) - sag * 4 * t1 * (1 - t1), lerp(a.z, bq.z, t1), 7, [0.12, 0.11, 0.1]);
            }
          }
          prev = cur; pylons++;
        }
        fires.length = 0; smokes.length = 0; /* no screen-filling sprites */
        if (B.p.length) { var sm = new T.Mesh(B.toGeometry(), c.propMat); sm.frustumCulled = false; created.push(sm); call(ctx, 'add', sm); }
        for (k = 0; k < 3; k++) {
          if (!trees[k].length) continue;
          var tb2 = new Builder(); mTree(tb2, prng(1234 + k * 77), 1000);
          var im = new T.InstancedMesh(tb2.toGeometry(), c.treeMat, trees[k].length);
          for (i = 0; i < trees[k].length; i++) im.setMatrixAt(i, trees[k][i]);
          im.instanceMatrix.needsUpdate = true; im.frustumCulled = false; created.push(im); call(ctx, 'add', im);
        }
        fires.forEach(function (f) { var sp2 = new T.Sprite(c.fireMat.clone()); sp2.onBeforeRender = nearFade(0.95); sp2.position.set(f.x, f.y, f.z); sp2.scale.set(f.s, f.s * 1.5, 1); f.sp = sp2; call(ctx, 'add', sp2); });
        smokes.forEach(function (s2) { for (var q = 0; q < 5; q++) { var sp3 = new T.Sprite(c.smokeMat.clone()); sp3.onBeforeRender = nearFade(0.32); sp3.position.set(s2.x + q * 90, s2.y + q * 520, s2.z); sp3.scale.set(s2.s + q * 420, s2.s + q * 420, 1); call(ctx, 'add', sp3); } });

        /* ambient: ash, embers, scrap flakes (follow the camera, wrap in a box) */
        var cam = ctx.camera, SX = 2600, SY = 1500, SZ = 2600;
        function mkPoints(n, size, op, additive, colFn, sd) {
          var rr = prng(sd), pos = new Float32Array(n * 3), col = new Float32Array(n * 3), vel = new Float32Array(n * 3), ph = new Float32Array(n), j;
          for (j = 0; j < n; j++) {
            pos[j * 3] = (rr() - 0.5) * 2 * SX; pos[j * 3 + 1] = (rr() - 0.5) * 2 * SY; pos[j * 3 + 2] = (rr() - 0.5) * 2 * SZ;
            vel[j * 3] = 60 + rr() * 140; vel[j * 3 + 1] = additive ? 30 + rr() * 90 : -10 - rr() * 40; vel[j * 3 + 2] = (rr() - 0.5) * 80; ph[j] = rr() * TAU;
            var cc = colFn(rr); col[j * 3] = cc[0]; col[j * 3 + 1] = cc[1]; col[j * 3 + 2] = cc[2];
          }
          var geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(pos, 3)); geo.setAttribute('color', new T.BufferAttribute(col, 3));
          var mat = new T.PointsMaterial({ size: size, map: c.dot, vertexColors: true, transparent: true, opacity: op, depthWrite: false, sizeAttenuation: true, blending: additive ? T.AdditiveBlending : T.NormalBlending });
          var pts = new T.Points(geo, mat); pts.frustumCulled = false; created.push(pts); call(ctx, 'add', pts);
          return { pts: pts, pos: pos, vel: vel, ph: ph, n: n };
        }
        var ash = mkPoints(NAT ? 380 : 700, 11, 0.5, false, function (r) { var g = 0.28 + r() * 0.3; return [g * 1.1, g, g * 0.9]; }, 301);
        var emb = mkPoints(NAT ? 120 : 260, 14, 1.0, true, function (r) { var g = 0.6 + r(); return [2.6 * g, 0.95 * g, 0.2 * g]; }, 302);
        var flakes = NAT ? 1 : 140, fm = new T.InstancedMesh(new T.PlaneGeometry(18, 12), new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9, metalness: 0.3, side: T.DoubleSide }), flakes);
        var fpos = new Float32Array(flakes * 3), fph = new Float32Array(flakes), fr = prng(303), dm = new T.Object3D(), fcol = new T.Color();
        for (i = 0; i < flakes; i++) {
          fpos[i * 3] = (fr() - 0.5) * 2 * SX; fpos[i * 3 + 1] = (fr() - 0.5) * 2 * SY; fpos[i * 3 + 2] = (fr() - 0.5) * 2 * SZ; fph[i] = fr() * TAU;
          fcol.setRGB(0.25 + fr() * 0.35, 0.12 + fr() * 0.14, 0.05 + fr() * 0.06); fm.setColorAt(i, fcol);
        }
        fm.frustumCulled = false; created.push(fm); call(ctx, 'add', fm);
        function wrapAxis(v, cen, half) { var d = v - cen; return d > half ? v - 2 * half : d < -half ? v + 2 * half : v; }
        var wnd = 0;
        call(ctx, 'addAnimated', function (t, dt) {
          if (nat) nat.update(cam, t);
          dt = Math.min(dt || 0.016, 0.05); wnd = t; c.wind.value = t;
          var cx = cam ? cam.position.x : 0, cy = cam ? cam.position.y : 0, cz = cam ? cam.position.z : 0, j, p, wob;
          for (var gi = 0; gi < 2; gi++) {
            p = gi ? emb : ash; var pa = p.pos, vl = p.vel, ph2 = p.ph;
            for (j = 0; j < p.n; j++) {
              wob = Math.sin(t * 1.3 + ph2[j]);
              pa[j * 3] = wrapAxis(pa[j * 3] + (vl[j * 3] + wob * 30) * dt - 0, 0, SX);
              pa[j * 3 + 1] = wrapAxis(pa[j * 3 + 1] + (vl[j * 3 + 1] + Math.cos(t * 0.9 + ph2[j]) * 20) * dt, 0, SY);
              pa[j * 3 + 2] = wrapAxis(pa[j * 3 + 2] + (vl[j * 3 + 2] + wob * 20) * dt, 0, SZ);
            }
            p.pts.position.set(cx, cy, cz); p.pts.geometry.attributes.position.needsUpdate = true;
          }
          for (j = 0; j < flakes; j++) {
            var ph3 = fph[j];
            fpos[j * 3] = wrapAxis(fpos[j * 3] + (120 + Math.sin(t + ph3) * 50) * dt, 0, SX);
            fpos[j * 3 + 1] = wrapAxis(fpos[j * 3 + 1] - 22 * dt, 0, SY);
            fpos[j * 3 + 2] = wrapAxis(fpos[j * 3 + 2] + Math.cos(t * 0.7 + ph3) * 40 * dt, 0, SZ);
            dm.position.set(cx + fpos[j * 3], cy + fpos[j * 3 + 1], cz + fpos[j * 3 + 2]);
            dm.rotation.set(t * 1.5 + ph3, t * 1.1 + ph3 * 2, ph3); dm.updateMatrix(); fm.setMatrixAt(j, dm.matrix);
          }
          fm.instanceMatrix.needsUpdate = true;
          for (j = 0; j < fires.length; j++) { var f = fires[j]; if (f.sp) { var fl = 0.85 + 0.15 * Math.sin(t * 9 + f.ph) * Math.sin(t * 5.3 + f.ph * 2); f.sp.scale.set(f.s * fl, f.s * 1.5 * fl, 1); } }
        });

        return function () {
          if (nat) { try { nat.dispose(); } catch (e) {} nat = null; }
          created.forEach(function (o) { try { if (o.geometry) o.geometry.dispose(); if (o.isPoints && o.material) o.material.dispose(); if (o.isInstancedMesh && o.material && o.material !== c.treeMat) o.material.dispose(); } catch (e) {} });
          if (cache) {
            ['propMap', 'propNormal', 'dot', 'soft'].forEach(function (n) { try { cache[n].dispose(); } catch (e) {} });
            ['propMat', 'treeMat', 'smokeMat', 'hazeMat', 'fireMat'].forEach(function (n) { try { cache[n].dispose(); } catch (e) {} });
            cache = null;
          }
          for (var n in G) { try { G[n].dispose(); } catch (e) {} } G = {};
        };
      }
    };
  }

  (window.ThemePack = window.ThemePack || []).push(rustTheme());
})();
