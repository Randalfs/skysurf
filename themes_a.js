/* themes_a.js - rich procedural themes: skysurf, fortnite, valorant, rust.
   Classic script. Uses global THREE (r160). No external assets. */
(function () {
  'use strict';
  var T = (typeof THREE !== 'undefined') ? THREE : null;
  if (!T) return;
  var TAU = Math.PI * 2;

  /* ---------------------------------------------------------------- utils */
  function prng(seed) { var s = (seed >>> 0) || 1; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function smooth(a, b, v) { var t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
  function call(ctx, name) {
    var a = Array.prototype.slice.call(arguments, 2);
    try { if (ctx && typeof ctx[name] === 'function') return ctx[name].apply(ctx, a); } catch (e) {}
  }
  function setHex(o, hex) { try { if (o && o.color && o.color.setHex) o.color.setHex(hex); } catch (e) {} }
  function mkCanvas(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  var _colCache = {};
  function C(hex) { var c = _colCache[hex]; if (!c) { var k = new T.Color(hex); c = _colCache[hex] = [k.r, k.g, k.b]; } return c; }
  function shade(c, m) { return [c[0] * m, c[1] * m, c[2] * m]; }
  function mix(a, b, t) { return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; }

  /* ----------------------------------------------------- tileable surfaces */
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
  function Surf(w, h) {
    this.w = w; this.h = h; var n = w * h;
    this.H = new Float32Array(n); this.R = new Float32Array(n); this.A = new Float32Array(n * 3);
    for (var i = 0; i < n; i++) this.R[i] = 0.7;
  }
  Surf.prototype.each = function (fn) {
    var w = this.w, h = this.h, i = 0, x, y;
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) { fn(x, y, i); i++; }
  };
  Surf.prototype.rgb = function (i, c) { this.A[i * 3] = c[0]; this.A[i * 3 + 1] = c[1]; this.A[i * 3 + 2] = c[2]; };
  Surf.prototype.stamp = function (cx, cy, rad, fn) {
    var w = this.w, h = this.h, r = Math.ceil(rad), dx, dy;
    for (dy = -r; dy <= r; dy++) for (dx = -r; dx <= r; dx++) {
      var d = Math.sqrt(dx * dx + dy * dy) / rad; if (d > 1) continue;
      var x = (Math.floor(cx) + dx) % w; if (x < 0) x += w;
      var y = (Math.floor(cy) + dy) % h; if (y < 0) y += h;
      fn(y * w + x, dx, dy, d);
    }
  };
  Surf.prototype.maps = function (nstr) {
    var w = this.w, h = this.h, n = w * h, i, x, y;
    var ca = mkCanvas(w, h), cn = mkCanvas(w, h), cr = mkCanvas(w, h);
    var ga = ca.getContext('2d'), gn = cn.getContext('2d'), gr = cr.getContext('2d');
    var ia = ga.createImageData(w, h), inn = gn.createImageData(w, h), ir = gr.createImageData(w, h);
    var da = ia.data, dn = inn.data, dr = ir.data, H = this.H;
    for (i = 0; i < n; i++) {
      da[i * 4] = clamp(this.A[i * 3], 0, 1) * 255; da[i * 4 + 1] = clamp(this.A[i * 3 + 1], 0, 1) * 255;
      da[i * 4 + 2] = clamp(this.A[i * 3 + 2], 0, 1) * 255; da[i * 4 + 3] = 255;
      var g = clamp(this.R[i], 0, 1) * 255; dr[i * 4] = g; dr[i * 4 + 1] = g; dr[i * 4 + 2] = g; dr[i * 4 + 3] = 255;
    }
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
      var xl = (x + w - 1) % w, xr = (x + 1) % w, yu = (y + h - 1) % h, yd = (y + 1) % h;
      var dhx = (H[y * w + xr] - H[y * w + xl]) * nstr, dhy = (H[yd * w + x] - H[yu * w + x]) * nstr;
      var nx = -dhx, ny = dhy, nz = 1, l = Math.sqrt(nx * nx + ny * ny + 1); nx /= l; ny /= l; nz /= l;
      var o = (y * w + x) * 4;
      dn[o] = (nx * 0.5 + 0.5) * 255; dn[o + 1] = (ny * 0.5 + 0.5) * 255; dn[o + 2] = (nz * 0.5 + 0.5) * 255; dn[o + 3] = 255;
    }
    ga.putImageData(ia, 0, 0); gn.putImageData(inn, 0, 0); gr.putImageData(ir, 0, 0);
    return { map: ca, normalMap: cn, roughnessMap: cr };
  };
  function canvasTex(c, srgb, repeat) {
    var t = new T.CanvasTexture(c);
    if (repeat) { t.wrapS = T.RepeatWrapping; t.wrapT = T.RepeatWrapping; }
    if (srgb && T.SRGBColorSpace) t.colorSpace = T.SRGBColorSpace;
    t.needsUpdate = true; return t;
  }
  function slabTexture(base, seed, contrast) {
    var s = new Surf(128, 128), n = fbm(128, 128, 4, 4, 4, seed), g = vnoise(128, 128, 64, 64, seed + 5);
    s.each(function (x, y, i) { var v = 1 + (n[i] - 0.5) * contrast + (g[i] - 0.5) * 0.12; s.rgb(i, [base[0] * v, base[1] * v, base[2] * v]); s.H[i] = n[i]; s.R[i] = 0.8; });
    return canvasTex(s.maps(2).map, true, true);
  }

  /* ------------------------------------------------------ geometry merging */
  var _v = new T.Vector3(), _n = new T.Vector3(), _e = new T.Euler(), _q = new T.Quaternion(), _p = new T.Vector3(), _s = new T.Vector3();
  function mat4(x, y, z, sx, sy, sz, rx, ry, rz) {
    _e.set(rx || 0, ry || 0, rz || 0); _q.setFromEuler(_e); _p.set(x, y, z);
    _s.set(sx, sy == null ? sx : sy, sz == null ? sx : sz);
    return new T.Matrix4().compose(_p, _q, _s);
  }
  var GC = {};
  function cached(key, fn) { return GC[key] || (GC[key] = fn()); }
  function ni(g) { var r = g.index ? g.toNonIndexed() : g; return r; }

  function Builder(mats) { this.mats = mats; this.b = {}; }
  Builder.prototype.bucket = function (key) { return this.b[key] || (this.b[key] = { pos: [], nor: [], col: [], uv: [] }); };
  Builder.prototype.add = function (geo, key, m, col, colorFn, outline) {
    var b = this.bucket(key), P = geo.attributes.position.array, N = geo.attributes.normal ? geo.attributes.normal.array : null;
    var U = geo.attributes.uv ? geo.attributes.uv.array : null;
    var nm = new T.Matrix3().getNormalMatrix(m), cnt = P.length / 3, t, k, c;
    for (t = 0; t < cnt; t += 3) {
      c = col;
      if (colorFn) {
        var cx = (P[t * 3] + P[t * 3 + 3] + P[t * 3 + 6]) / 3, cy = (P[t * 3 + 1] + P[t * 3 + 4] + P[t * 3 + 7]) / 3, cz = (P[t * 3 + 2] + P[t * 3 + 5] + P[t * 3 + 8]) / 3;
        c = colorFn(cx, cy, cz);
      }
      for (k = 0; k < 3; k++) {
        var o = (t + k) * 3;
        _v.set(P[o], P[o + 1], P[o + 2]).applyMatrix4(m); b.pos.push(_v.x, _v.y, _v.z);
        if (N) _n.set(N[o], N[o + 1], N[o + 2]).applyMatrix3(nm).normalize(); else _n.set(0, 1, 0);
        b.nor.push(_n.x, _n.y, _n.z);
        var cc = Array.isArray(c[0]) ? c[k] : c; b.col.push(cc[0], cc[1], cc[2]);
        if (U) b.uv.push(U[(t + k) * 2], U[(t + k) * 2 + 1]); else b.uv.push(0, 0);
      }
    }
    if (outline) {
      var m2 = m.clone().multiply(new T.Matrix4().makeScale(outline.s, outline.s, outline.s));
      this.add(geo, 'outline', m2, outline.c);
    }
  };
  // triangle with explicit normals (orientation fixed to agree with them)
  Builder.prototype.tri = function (key, a, b, c, col, na, nb, nc, uvs) {
    var bk = this.bucket(key);
    var ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    var gx = uy * vz - uz * vy, gy = uz * vx - ux * vz, gz = ux * vy - uy * vx, gl = Math.sqrt(gx * gx + gy * gy + gz * gz) || 1;
    gx /= gl; gy /= gl; gz /= gl;
    if (!na) { na = nb = nc = [gx, gy, gz]; }
    var flip = (gx * na[0] + gy * na[1] + gz * na[2]) < 0;
    var P = flip ? [a, c, b] : [a, b, c], Nn = flip ? [na, nc, nb] : [na, nb, nc], cc = Array.isArray(col[0]) ? (flip ? [col[0], col[2], col[1]] : col) : null;
    var UV = uvs ? (flip ? [uvs[0], uvs[2], uvs[1]] : uvs) : null;
    for (var k = 0; k < 3; k++) {
      bk.pos.push(P[k][0], P[k][1], P[k][2]); bk.nor.push(Nn[k][0], Nn[k][1], Nn[k][2]);
      var q = cc ? cc[k] : col; bk.col.push(q[0], q[1], q[2]);
      if (UV) bk.uv.push(UV[k][0], UV[k][1]); else bk.uv.push(0, 0);
    }
  };
  Builder.prototype.build = function () {
    var grp = new T.Group();
    for (var key in this.b) {
      var b = this.b[key]; if (!b.pos.length) continue;
      var g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(b.pos, 3));
      g.setAttribute('normal', new T.Float32BufferAttribute(b.nor, 3));
      g.setAttribute('color', new T.Float32BufferAttribute(b.col, 3));
      g.setAttribute('uv', new T.Float32BufferAttribute(b.uv, 2));
      grp.add(new T.Mesh(g, this.mats[key]));
    }
    return grp;
  };

  /* ring-based jittered island body. rings: [{y, r}] top to bottom; last may be r=0 tip.
     cols[k] colour of band between ring k and k+1. top fan colour topCol. */
  function ringBody(B, rings, N, rnd, jit, yjit, bands, topCol, key, smoothN, twist) {
    var pts = [], k, j;
    for (k = 0; k < rings.length; k++) {
      var row = [], off = (k * (twist || 0.3)) + rnd() * 0.2;
      for (j = 0; j < N; j++) {
        var a = j / N * TAU + off, rr = rings[k].r * (1 + (rnd() - 0.5) * 2 * jit);
        if (rings[k].r === 0) rr = 0;
        row.push([Math.cos(a) * rr, rings[k].y + (rnd() - 0.5) * 2 * yjit * (rings[k].r === 0 ? 0 : 1), Math.sin(a) * rr]);
      }
      pts.push(row);
    }
    var top = [0, rings[0].y, 0], nt = [0, 1, 0];
    for (j = 0; j < N; j++) B.tri(key, top, pts[0][j], pts[0][(j + 1) % N], topCol, nt, nt, nt);
    var last = rings.length - 1;
    for (k = 0; k < last; k++) {
      var c = bands[Math.min(k, bands.length - 1)], cy = (rings[k].y + rings[k + 1].y) / 2;
      for (j = 0; j < N; j++) {
        var j2 = (j + 1) % N, a0 = pts[k][j], a1 = pts[k][j2], b0 = pts[k + 1][j], b1 = pts[k + 1][j2];
        var cc = (typeof c === 'function') ? c(k, j) : c;
        var nA = null, nB = null, nC = null, nD = null;
        if (smoothN) {
          var sn = function (p, yy) { var l = Math.sqrt(p[0] * p[0] + p[2] * p[2]) || 1; var v = [p[0] / l, 0.25, p[2] / l]; var q = Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]); return [v[0] / q, v[1] / q, v[2] / q]; };
          nA = sn(a0); nB = sn(a1); nC = sn(b0); nD = sn(b1);
        }
        if (rings[k + 1].r === 0) { if (smoothN) B.tri(key, a0, a1, b0, cc, nA, nB, [0, -1, 0]); else triOut(B, key, a0, a1, b0, cc, [0, cy, 0]); }
        else {
          if (smoothN) { B.tri(key, a0, a1, b0, cc, nA, nB, nC); B.tri(key, a1, b1, b0, cc, nB, nD, nC); }
          else {
            // fix flat normals to point outward
            var mid = [0, cy, 0];
            triOut(B, key, a0, a1, b0, cc, mid); triOut(B, key, a1, b1, b0, cc, mid);
          }
        }
      }
    }
    return pts;
  }
  function triOut(B, key, a, b, c, col, hint) {
    var ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    var g = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx], l = Math.sqrt(g[0] * g[0] + g[1] * g[1] + g[2] * g[2]) || 1;
    g = [g[0] / l, g[1] / l, g[2] / l];
    var cx = (a[0] + b[0] + c[0]) / 3 - hint[0], cy = (a[1] + b[1] + c[1]) / 3 - hint[1], cz = (a[2] + b[2] + c[2]) / 3 - hint[2];
    var n = (g[0] * cx + g[1] * cy + g[2] * cz) < 0 ? [-g[0], -g[1], -g[2]] : g;
    B.tri(key, a, b, c, col, n, n, n);
  }

  /* ----------------------------------------------------------- shared bits */
  function eachRand(rnd, n, fn) { for (var i = 0; i < n; i++) fn(i); }
  function polar(rnd, R) { var a = rnd() * TAU, r = Math.sqrt(rnd()) * R; return [Math.cos(a) * r, Math.sin(a) * r]; }

  function dotTexture() {
    return cached('dot', function () {
      var c = mkCanvas(64, 64), g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,0.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return canvasTex(c, true, false);
    });
  }
  function cloudSpriteTex(seed, dark, tintRGB) {
    var c = mkCanvas(256, 128), g = c.getContext('2d'), r = prng(seed), i;
    for (i = 0; i < 11; i++) {
      var x = 44 + r() * 168, y = 50 + r() * 34 - Math.abs(x - 128) * 0.12, rad = 24 + r() * 34;
      var gr = g.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, 'rgba(255,255,255,0.6)'); gr.addColorStop(0.55, 'rgba(255,255,255,0.28)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    g.globalCompositeOperation = 'source-atop';
    var sh = g.createLinearGradient(0, 20, 0, 118);
    sh.addColorStop(0, 'rgba(255,255,255,0)'); sh.addColorStop(1, 'rgba(' + dark + ',0.75)');
    g.fillStyle = sh; g.fillRect(0, 0, 256, 128);
    g.globalCompositeOperation = 'source-over';
    return canvasTex(c, true, false);
  }
  function spriteCloudBuilder(texes, tint, opacity, size, spread, minN) {
    var mats = texes.map(function (t) { return new T.SpriteMaterial({ map: t, color: tint, transparent: true, opacity: opacity, depthWrite: false }); });
    return function (TH, rnd) {
      var g = new T.Group(), n = (minN || 4) + Math.floor(rnd() * 3), i, m = mats[Math.floor(rnd() * mats.length)];
      for (i = 0; i < n; i++) {
        var s = new T.Sprite(mats[Math.floor(rnd() * mats.length)]), w = size * (0.6 + rnd() * 0.9);
        s.position.set((rnd() - 0.5) * spread, (rnd() - 0.4) * spread * 0.15, (rnd() - 0.5) * spread * 0.45);
        s.scale.set(w, w * 0.5, 1); g.add(s);
      }
      return g;
    };
  }
  function driftClouds(ctx, amp, speed) {
    call(ctx, 'addAnimated', function (t, dt) {
      var ch = ctx.clouds && ctx.clouds.children; if (!ch) return;
      for (var i = 0; i < ch.length; i++) {
        var g = ch[i], u = g.userData, d = Math.sin(t * speed + i * 1.7) * amp, d2 = Math.cos(t * speed * 0.7 + i) * amp * 0.12;
        u._dx = u._dx || 0; u._dy = u._dy || 0;
        g.position.x += d - u._dx; g.position.y += d2 - u._dy; u._dx = d; u._dy = d2;
      }
    });
  }
  function particles(ctx, o) {
    var n = o.count, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), base = new Float32Array(n * 3), vel = new Float32Array(n * 3), i;
    var r = prng(o.seed || 5), S = o.spread;
    for (i = 0; i < n; i++) {
      base[i * 3] = (r() - 0.5) * 2 * S * 4; base[i * 3 + 1] = (r() - 0.5) * 2 * S * 4; base[i * 3 + 2] = (r() - 0.5) * 2 * S * 4;
      vel[i * 3] = (r() - 0.5) * o.drift; vel[i * 3 + 1] = o.fall * (0.5 + r()); vel[i * 3 + 2] = (r() - 0.5) * o.drift;
      var c = o.colors[Math.floor(r() * o.colors.length)]; col[i * 3] = c[0]; col[i * 3 + 1] = c[1]; col[i * 3 + 2] = c[2];
    }
    var g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(pos, 3)); g.setAttribute('color', new T.BufferAttribute(col, 3));
    var m = new T.PointsMaterial({ size: o.size, vertexColors: true, transparent: true, opacity: o.opacity, depthWrite: false, sizeAttenuation: true, map: o.round ? dotTexture() : null });
    if (o.additive) m.blending = T.AdditiveBlending;
    var pts = new T.Points(g, m); pts.frustumCulled = false;
    var S2 = S * 2;
    call(ctx, 'add', pts);
    call(ctx, 'addAnimated', function (t) {
      var cam = ctx.camera ? ctx.camera.position : { x: 0, y: 0, z: 0 };
      for (var k = 0; k < n; k++) {
        for (var a = 0; a < 3; a++) {
          var cc = a === 0 ? cam.x : a === 1 ? cam.y : cam.z;
          var w = base[k * 3 + a] + vel[k * 3 + a] * t - cc;
          w = ((w % S2) + S2) % S2;
          pos[k * 3 + a] = cc + w - S;
        }
      }
      g.attributes.position.needsUpdate = true;
    });
    return pts;
  }
  function pathSpots(ctx, step, minOff, rangeOff, vy) {
    var out = [], p = ctx.path, rnd = ctx.rnd || Math.random, side = 1;
    if (!p || !p.length) return out;
    for (var i = 3; i < p.length; i += step) {
      var n = p[i]; if (!n || !n.p || !n.r) continue;
      side = -side; var off = minOff + rnd() * rangeOff;
      out.push({ x: n.p[0] + n.r[0] * off * side, y: n.p[1] + n.r[1] * off * side + (rnd() - 0.3) * vy, z: n.p[2] + n.r[2] * off * side, i: i, f: n.f, r: n.r, side: side });
    }
    return out;
  }
  function setLights(ctx, o) { call(ctx, 'setLights', o); }
  function applyCommon(ctx, o) {
    call(ctx, 'setSky', o.sky[0], o.sky[1], o.sky[2], o.sky[3]);
    if (o.fog && ctx.fog) { if (o.fog[0] != null) ctx.fog.near = o.fog[0]; if (o.fog[1] != null) ctx.fog.far = o.fog[1]; }
    setLights(ctx, o.lights);
    call(ctx, 'setEnv', o.env == null ? 1 : o.env);
    call(ctx, 'setTone', o.exposure || 1, o.tone || 'aces');
    call(ctx, 'setPost', o.post);
    call(ctx, 'setHud', o.hud);
    call(ctx, 'recolorRamps', o.ramps || [0xffffff], o.inner == null ? 0.8 : o.inner, o.outer == null ? 1.1 : o.outer);
    call(ctx, 'rimColor', o.rim);
    call(ctx, 'streakColor', o.streak);
    var rm = ctx.rampMat;
    if (rm) { rm.roughness = o.rough; rm.metalness = o.metal; rm.envMapIntensity = o.envMap == null ? 1 : o.envMap; }
    if (ctx.ringMats) for (var i = 0; i < ctx.ringMats.length; i++) setHex(ctx.ringMats[i], o.ring);
    var sm = ctx.slabMat;
    if (sm) { setHex(sm, o.slab[0]); sm.roughness = o.slab[1]; sm.metalness = o.slab[2]; if (o.slabTex) { sm.map = o.slabTex; sm.needsUpdate = true; } }
    call(ctx, 'setRampMaps', { map: o.maps.map, normalMap: o.maps.normalMap, roughnessMap: o.maps.roughnessMap, normalScale: o.nscale });
  }
  function lib(ctx, vc, extra) {
    var o = { vertexColors: true }; for (var k in (extra || {})) o[k] = extra[k]; return o;
  }

  /* ======================================================= 1. SKYSURF ====== */
  function skysurfMaps() {
    var W = 256, Hh = 512, s = new Surf(W, Hh), n1 = fbm(W, Hh, 4, 8, 4, 3), n2 = vnoise(W, Hh, 128, 256, 9), r = prng(41), i;
    var lav = [0.70, 0.62, 0.90], peach = [1.0, 0.80, 0.70], gold = [1.0, 0.86, 0.45];
    s.each(function (x, y, k) {
      var u = x / W, base = mix(lav, peach, smooth(0.1, 0.95, u + (n1[k] - 0.5) * 0.35));
      var px = x % 128, py = y % 128, ds = Math.min(px, 128 - px, py, 128 - py);
      var seam = 1 - smooth(0, 3.5, ds), bev = smooth(3, 9, ds) * (1 - smooth(9, 14, ds));
      var dia = Math.abs(px - 64) + Math.abs(py - 64), inl = (1 - smooth(21, 24, dia)) * smooth(15, 18, dia);
      var cen = 1 - smooth(1.5, 3, Math.abs(x - 128));
      var c = shade(base, 0.9 + n1[k] * 0.2 + (n2[k] - 0.5) * 0.07);
      c = mix(c, [1, 1, 1], bev * 0.12);
      c = mix(c, shade(base, 0.55), seam * 0.8);
      c = mix(c, gold, inl * 0.85);
      c = mix(c, gold, cen * 0.6);
      s.rgb(k, c);
      s.H[k] = 0.5 - seam * 0.35 + bev * 0.05 + inl * 0.1 + n1[k] * 0.08 + cen * 0.03;
      s.R[k] = 0.5 + n2[k] * 0.2 - inl * 0.2;
    });
    for (i = 0; i < 90; i++) s.stamp(r() * W, r() * Hh, 1.6, function (k, dx, dy, d) { var a = 1 - d; s.A[k * 3] += a * 0.5; s.A[k * 3 + 1] += a * 0.45; s.A[k * 3 + 2] += a * 0.4; });
    return s.maps(3.5);
  }
  function skysurfFalls() {
    return cached('fallTex', function () {
      var c = mkCanvas(64, 256), g = c.getContext('2d'), r = prng(7), i;
      g.fillStyle = '#000'; g.fillRect(0, 0, 64, 256);
      for (i = 0; i < 38; i++) {
        var x = r() * 64, w = 1 + r() * 4, y = r() * 256, h = 40 + r() * 120, a = 0.25 + r() * 0.6;
        var gr = g.createLinearGradient(0, y, 0, y + h);
        gr.addColorStop(0, 'rgba(180,235,255,0)'); gr.addColorStop(0.5, 'rgba(210,248,255,' + a + ')'); gr.addColorStop(1, 'rgba(180,235,255,0)');
        g.fillStyle = gr;
        g.fillRect(x, y, w, h); g.fillRect(x - 64, y, w, h); g.fillRect(x, y - 256, w, h); g.fillRect(x, y + 256, w, h);
      }
      var t = canvasTex(c, true, true); return t;
    });
  }
  var SKY_M = null;
  function skyMats() {
    if (SKY_M) return SKY_M;
    var fall = skysurfFalls();
    SKY_M = {
      rock: new T.MeshStandardMaterial(lib(0, 0, { roughness: 0.92, flatShading: true })),
      grass: new T.MeshStandardMaterial(lib(0, 0, { roughness: 0.85, flatShading: true })),
      foliage: new T.MeshStandardMaterial(lib(0, 0, { roughness: 0.8, flatShading: true })),
      glow: new T.MeshBasicMaterial(lib(0, 0, {})),
      water: new T.MeshBasicMaterial({ map: fall, vertexColors: true, transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }),
      lantern: new T.SpriteMaterial({ map: dotTexture(), color: 0xffb060, transparent: true, blending: T.AdditiveBlending, depthWrite: false, opacity: 0.9 })
    };
    return SKY_M;
  }
  function geoCone(seg, open) { return cached('cone' + seg, function () { var g = new T.ConeGeometry(1, 1, seg, 1, true); g.translate(0, 0.5, 0); return ni(g); }); }
  function geoTrunk(seg) { return cached('trunk' + seg, function () { var g = new T.CylinderGeometry(0.6, 1, 1, seg, 1, true); g.translate(0, 0.5, 0); return ni(g); }); }
  function geoIco() { return cached('ico0', function () { return ni(new T.IcosahedronGeometry(1, 0)); }); }
  function geoOcta() { return cached('octa', function () { return ni(new T.OctahedronGeometry(1, 0)); }); }
  function geoBox() { return cached('box', function () { var g = new T.BoxGeometry(1, 1, 1); g.translate(0, 0.5, 0); return ni(g); }); }

  function skyIsland(TH, rnd, S) {
    var M = skyMats(), B = new Builder({ rock: M.rock, grass: M.grass, foliage: M.foliage, glow: M.glow, water: M.water });
    var D = S * (0.95 + rnd() * 0.55), N = 10, i, rings = [{ y: 0, r: S * 0.985 }, { y: -S * 0.07, r: S * 0.95 }];
    var K = 6, strata = [[0.56, 0.42, 0.40], [0.66, 0.50, 0.44], [0.47, 0.36, 0.40], [0.72, 0.56, 0.48], [0.42, 0.33, 0.42], [0.58, 0.45, 0.45], [0.38, 0.30, 0.40]];
    var warm = 0.9 + rnd() * 0.2;
    for (i = 1; i <= K; i++) { var t = i / K; rings.push({ y: -S * 0.07 - D * Math.pow(t, 1.05), r: i === K ? 0 : S * 0.95 * (1 - Math.pow(t, 1.25)) * (0.95 + rnd() * 0.1) }); }
    var bands = [C(0x7a5a3a)]; // lip dirt
    for (i = 0; i < K; i++) bands.push(shade(strata[(i + Math.floor(rnd() * 3)) % strata.length], warm));
    var gcol = mix(C(0x6fcf6a), C(0xb6d86a), rnd() * 0.6);
    var pts = ringBody(B, rings, N, rnd, 0.10, S * 0.02, bands, gcol, 'rock', false, 0.45);
    // move grass fan into grass bucket: rebuild top via separate pass (fan uses key rock; cheap trick: re-add as grass)
    // (kept simple: grass visual via lip + tufts + foliage)
    // tufts
    var tuftC = [C(0x4fb85a), C(0x8fd05a), C(0x3a9c58)];
    for (i = 0; i < 22; i++) {
      var p = polar(rnd, S * 0.9), h = S * (0.03 + rnd() * 0.035);
      B.add(geoCone(4), 'grass', mat4(p[0], 0, p[1], h * 0.35, h, h * 0.35, (rnd() - 0.5) * 0.4, rnd() * TAU, (rnd() - 0.5) * 0.4), tuftC[i % 3]);
    }
    // trees
    var nt = 3 + Math.floor(rnd() * 4), pal = rnd() < 0.3 ? [C(0xf59ac0), C(0xffb6d2)] : [C(0x2f8f6a), C(0x3fae6a)];
    var pal2 = [C(0x7acb5a), C(0xe6c050), C(0x59b86a)];
    for (i = 0; i < nt; i++) {
      var q = polar(rnd, S * 0.78), th = S * (0.14 + rnd() * 0.12), tc = C(0x6a4a38);
      B.add(geoTrunk(5), 'foliage', mat4(q[0], 0, q[1], th * 0.07, th * 0.3, th * 0.07), tc);
      if (rnd() < 0.55) {
        for (var L = 0; L < 3; L++) {
          var wr = th * (0.34 - L * 0.08), hh = th * 0.5;
          B.add(geoCone(6), 'foliage', mat4(q[0], th * (0.18 + L * 0.24), q[1], wr, hh, wr, 0, rnd() * 3), shade(pal[i % 2], 0.85 + L * 0.12));
        }
      } else {
        B.add(geoIco(), 'foliage', mat4(q[0], th * 0.62, q[1], th * 0.36, th * 0.3, th * 0.36, rnd(), rnd() * 3, 0), pal2[Math.floor(rnd() * 3)]);
      }
    }
    // boulders
    for (i = 0; i < 2; i++) { var b = polar(rnd, S * 0.85), bs = S * (0.04 + rnd() * 0.04); B.add(geoIco(), 'rock', mat4(b[0], bs * 0.2, b[1], bs, bs * 0.7, bs, rnd(), rnd() * 3, 0), C(0x8a7a80)); }
    // crystals
    var cc = [[0.5, 1.6, 2.2], [2.2, 0.8, 1.6], [2.2, 1.7, 0.6]][Math.floor(rnd() * 3)];
    if (rnd() < 0.6) {
      var cp = polar(rnd, S * 0.6), cn = 2 + Math.floor(rnd() * 3);
      for (i = 0; i < cn; i++) {
        var chh = S * (0.07 + rnd() * 0.08);
        B.add(geoOcta(), 'glow', mat4(cp[0] + (rnd() - 0.5) * S * 0.08, chh * 0.9, cp[1] + (rnd() - 0.5) * S * 0.08, chh * 0.28, chh, chh * 0.28, (rnd() - 0.5) * 0.5, rnd() * 3, (rnd() - 0.5) * 0.5), cc);
      }
    }
    // waterfall
    var grp;
    if (rnd() < 0.4) {
      var a = rnd() * TAU, ca = Math.cos(a), sa = Math.sin(a), w = S * (0.05 + rnd() * 0.05), r0 = S * 0.975, len = D * 0.95 + S * 0.7, v1 = len / 320;
      var tx = -sa, tz = ca;
      var tl = [ca * r0 - tx * w, 2, sa * r0 - tz * w], tr = [ca * r0 + tx * w, 2, sa * r0 + tz * w];
      var bl = [ca * (r0 + S * 0.03) - tx * w * 0.7, -len, sa * (r0 + S * 0.03) - tz * w * 0.7], br = [ca * (r0 + S * 0.03) + tx * w * 0.7, -len, sa * (r0 + S * 0.03) + tz * w * 0.7];
      var wc = [[0.7, 1.0, 1.1], [0.7, 1.0, 1.1], [0, 0, 0]], wc2 = [[0.7, 1.0, 1.1], [0, 0, 0], [0, 0, 0]];
      B.tri('water', tl, tr, bl, wc, [0, 0, 1], [0, 0, 1], [0, 0, 1], [[0, 0], [1, 0], [0, v1]]);
      B.tri('water', tr, br, bl, [[0.7, 1.0, 1.1], [0, 0, 0], [0, 0, 0]], [0, 0, 1], [0, 0, 1], [0, 0, 1], [[1, 0], [1, v1], [0, v1]]);
    }
    grp = B.build();
    // lantern
    if (rnd() < 0.65) {
      var lp = polar(rnd, S * 0.7), ly = S * (0.25 + rnd() * 0.4), ls = S * 0.035;
      var lb = new Builder({ glow: M.glow });
      lb.add(geoIco(), 'glow', mat4(lp[0], ly, lp[1], ls, ls * 1.3, ls), [1.3, 0.95, 0.5]);
      grp.add(lb.build());
      var sp = new T.Sprite(M.lantern); sp.position.set(lp[0], ly, lp[1]); sp.scale.set(S * 0.28, S * 0.28, 1); grp.add(sp);
    }
    return grp;
  }

  function skysurfTheme() {
    var maps = null, clouds = null, slabTex = null;
    return {
      id: 'skysurf', name: 'Skysurf (default)',
      apply: function (ctx) {
        maps = maps || skysurfMaps(); slabTex = slabTex || slabTexture([0.42, 0.34, 0.6], 12, 0.5);
        applyCommon(ctx, {
          sky: [[0.16, 0.14, 0.42], [1.0, 0.56, 0.42], [1.0, 0.82, 0.56], 1.4], fog: [5000, 24000],
          lights: { hemi: 0.95, sun: 1.25, sunColor: 0xffc98a, hemiSky: 0xffb99a, hemiGround: 0x6a5aa8 },
          env: 1.0, exposure: 1.0, tone: 'aces',
          post: { bloom: 0.5, bloomThreshold: 0.7, saturation: 1.1, contrast: 1.06, exposure: 1.0, tint: [1.04, 1.0, 0.94], lift: [0.02, 0.0, 0.035], vignette: 0.3, grain: 0.02, aberration: 0.0006, speedBlur: 0.5 },
          hud: { font: "'Trebuchet MS','Segoe UI',sans-serif", accent: '#ffb35c', accent2: '#ff7ab0', text: '#fff6ea' },
          ramps: [0xffffff, 0xfff0f6, 0xf2f0ff, 0xfff6e0], inner: 0.82, outer: 1.12, rim: 0xffc07a, streak: 0xffe2b0,
          rough: 1.0, metal: 0.05, envMap: 0.8, ring: 0xffd36b, slab: [0x4a3d78, 0.8, 0.1], slabTex: slabTex, maps: maps, nscale: [0.5, 0.5]
        });
        var Mt = skyMats();
        call(ctx, 'replaceIslands', skyIsland);
        if (!clouds) clouds = spriteCloudBuilder([cloudSpriteTex(3, '170,110,140'), cloudSpriteTex(8, '160,100,150'), cloudSpriteTex(21, '190,120,130')], 0xfff0e0, 0.85, 1100, 1400, 4);
        call(ctx, 'replaceClouds', clouds);
        driftClouds(ctx, 160, 0.05);
        var ft = Mt.water.map;
        call(ctx, 'addAnimated', function (t, dt) { ft.offset.y = -(t * 0.55) % 1; });
        particles(ctx, { count: 700, spread: 2200, size: 22, colors: [[1.0, 0.82, 0.5], [1.0, 0.7, 0.6], [1.0, 0.95, 0.75]], opacity: 0.8, drift: 40, fall: 14, additive: true, round: true, seed: 11 });
        // glowing sun-halo sprite behind the horizon, follows camera
        var halo = new T.Sprite(new T.SpriteMaterial({ map: dotTexture(), color: 0xffa860, transparent: true, blending: T.AdditiveBlending, depthWrite: false, opacity: 0.55, fog: false }));
        halo.scale.set(16000, 16000, 1); call(ctx, 'add', halo);
        call(ctx, 'addAnimated', function () { if (ctx.camera && ctx.sun) { var d = ctx.sun.position.clone ? ctx.sun.position.clone().normalize() : { x: 0.3, y: 0.3, z: -0.9 }; halo.position.set(ctx.camera.position.x + d.x * 30000, ctx.camera.position.y + d.y * 30000, ctx.camera.position.z + d.z * 30000); } });
        return function () {};
      }
    };
  }

  /* ====================================================== 2. FORTNITE ====== */
  function fortniteMaps() {
    var W = 256, Hh = 512, s = new Surf(W, Hh), n1 = fbm(W, Hh, 4, 8, 3, 5), r = prng(77);
    var cA = [0.16, 0.66, 1.0], cB = [0.42, 0.34, 1.0], white = [1, 1, 1], yel = [1.0, 0.86, 0.15], pink = [1.0, 0.34, 0.78];
    s.each(function (x, y, k) {
      var px = x % 64, py = y % 64, cell = (Math.floor(x / 64) + Math.floor(y / 64)) % 2;
      var base = mix(cell ? cA : cB, pink, smooth(0.6, 1, x / W) * 0.35);
      var ds = Math.min(px, 63 - px, py, 63 - py), bev = 1 - smooth(0, 4, ds), puff = smooth(0, 10, ds);
      var c = mix(base, shade(base, 0.8), (1 - puff) * 0.45);
      c = mix(c, white, bev * 0.55);
      var cx = Math.abs(x - 128), band = 1 - smooth(14, 17, cx);
      var yy = y % 128, chev = Math.abs(yy - 64 - cx * 0.9), chv = (1 - smooth(5, 8, chev)) * band;
      c = mix(c, yel, band * 0.28); c = mix(c, yel, chv * 0.95);
      var dot = 0; var qx = (x % 32) - 16, qy = (y % 32) - 16; dot = (1 - smooth(2.5, 3.5, Math.sqrt(qx * qx + qy * qy))) * (cell ? 0.12 : 0);
      c = mix(c, white, dot);
      s.rgb(k, c); s.H[k] = puff * 0.5 + bev * 0.12 + n1[k] * 0.03 + chv * 0.1; s.R[k] = 0.38 + bev * 0.1 + n1[k] * 0.1;
    });
    return s.maps(2.2);
  }
  var FN_M = null;
  function fnMats() {
    if (FN_M) return FN_M;
    FN_M = {
      body: new T.MeshLambertMaterial(lib(0, 0, {})),
      foliage: new T.MeshLambertMaterial(lib(0, 0, {})),
      glow: new T.MeshBasicMaterial(lib(0, 0, {})),
      outline: new T.MeshBasicMaterial({ color: 0x1a1450, side: T.BackSide, vertexColors: true })
    };
    return FN_M;
  }
  function geoSphere() { return cached('sph', function () { return ni(new T.SphereGeometry(1, 6, 4)); }); }
  var OL = { s: 1.09, c: [0.06, 0.04, 0.22] };
  function fnIsland(TH, rnd, S) {
    var M = fnMats(), B = new Builder({ body: M.body, foliage: M.foliage, glow: M.glow, outline: M.outline }), i;
    var D = S * (0.7 + rnd() * 0.35), N = 10, rings = [{ y: 0, r: S * 0.99 }, { y: -S * 0.12, r: S * 0.96 }], K = 3;
    for (i = 1; i <= K; i++) { var t = i / K; rings.push({ y: -S * 0.12 - D * Math.pow(t, 0.9), r: i === K ? 0 : S * 0.96 * Math.pow(1 - t * t * 0.85, 0.7) }); }
    var bands = [C(0xb8662c), C(0xe0894a), C(0xc95a8c), C(0x7a4ad0)];
    var pts = ringBody(B, rings, N, rnd, 0.04, S * 0.01, bands, C(0x7ae83e), 'body', true, 0.2);
    // outline shell of the body (scaled copy)
    var ob = B.b.body, oo = B.bucket('outline'), n = ob.pos.length;
    for (i = 0; i < n; i += 3) {
      oo.pos.push(ob.pos[i] * 1.035, ob.pos[i + 1] * 1.02 - S * 0.015, ob.pos[i + 2] * 1.035); oo.nor.push(0, 1, 0); oo.col.push(OL.c[0], OL.c[1], OL.c[2]); oo.uv.push(0, 0);
    }
    // chunky trees
    var nt = 2 + Math.floor(rnd() * 2), cols = [[C(0x25c85a), C(0x58e86a)], [C(0xff8a3a), C(0xffc23a)], [C(0x1fb89a), C(0x6af0b0)]];
    for (i = 0; i < nt; i++) {
      var q = polar(rnd, S * 0.7), th = S * (0.2 + rnd() * 0.1), pc = cols[Math.floor(rnd() * 3)];
      B.add(geoTrunk(6), 'foliage', mat4(q[0], 0, q[1], th * 0.14, th * 0.45, th * 0.14), C(0x9a5a2e), null, { s: 1.12, c: OL.c });
      B.add(geoSphere(), 'foliage', mat4(q[0], th * 0.62, q[1], th * 0.44, th * 0.36, th * 0.44, 0, rnd() * 3, 0), pc[0], null, { s: 1.1, c: OL.c });
      B.add(geoSphere(), 'foliage', mat4(q[0] + th * 0.12, th * 0.95, q[1] - th * 0.06, th * 0.3, th * 0.26, th * 0.3, 0, rnd() * 3, 0), pc[1]);
    }
    // boulders with outline
    for (i = 0; i < 2; i++) { var b = polar(rnd, S * 0.8), bs = S * (0.05 + rnd() * 0.04); B.add(geoIco(), 'body', mat4(b[0], bs * 0.3, b[1], bs, bs * 0.7, bs, rnd(), rnd() * 3, 0), C(0xa8a0d8), null, { s: 1.14, c: OL.c }); }
    // flowers
    var fc = [C(0xff4fa0), C(0xffe23a), C(0xffffff), C(0x4ad0ff)];
    for (i = 0; i < 8; i++) { var f = polar(rnd, S * 0.9), fs = S * 0.025; B.add(geoOcta(), 'glow', mat4(f[0], fs * 1.5, f[1], fs, fs, fs, 0, rnd() * 3, 0), shade(fc[i % 4], 1.0)); }
    // star crystal
    if (rnd() < 0.4) { var sp = polar(rnd, S * 0.5), ss = S * 0.1; B.add(geoOcta(), 'glow', mat4(sp[0], ss * 1.4, sp[1], ss * 0.5, ss, ss * 0.5, 0, rnd() * 3, 0.2), [1.0, 0.9, 0.3]); }
    return B.build();
  }
  function fnCloud(TH, rnd) {
    var M = cached('fnCloudM', function () { return { m: new T.MeshLambertMaterial({ vertexColors: true, flatShading: false }) }; });
    var B = new Builder({ c: M.m }), n = 4, i, W = 260 + rnd() * 300;
    for (i = 0; i < n; i++) {
      var x = (i - 1.5) / 1.5 * W * 0.5 + (rnd() - 0.5) * 80, r = W * (0.22 + rnd() * 0.14) * (1 - Math.abs(i - 1.5) * 0.15);
      B.add(geoSphere(), 'c', mat4(x, r * 0.3 + (i === 1 || i === 2 ? r * 0.35 : 0), (rnd() - 0.5) * 100, r, r * 0.8, r * 0.9, 0, rnd() * 3, 0), [1.0, 1.0, 1.0], function (cx, cy) { return cy < -0.2 ? [0.78, 0.88, 1.0] : [1.0, 1.0, 1.0]; });
    }
    return B.build();
  }
  function parachuteCrate(rnd, balloon) {
    var M = fnMats(), B = new Builder({ body: M.body, foliage: M.foliage, glow: M.glow, outline: M.outline }), S = 1;
    B.add(geoBox(), 'body', mat4(0, -105, 0, 120, 120, 120), C(0xd8a040), function (x, y, z) { return (Math.abs(x) > 0.46 || Math.abs(z) > 0.46) && y > 0.4 && y < 0.6 ? C(0xffe14a) : C(0xd8a040); }, { s: 1.08, c: OL.c });
    B.add(geoBox(), 'glow', mat4(0, -108, 0, 126, 12, 126), [1.0, 0.85, 0.2]);
    var lines = [], pc = [C(0xff3d8a), C(0xffe14a), C(0x2fd0ff), C(0xffffff)];
    if (!balloon) {
      var can = ni(new T.SphereGeometry(1, 12, 4, 0, TAU, 0, Math.PI * 0.5)), rr = 230;
      B.add(can, 'body', mat4(0, 180, 0, rr, rr * 0.7, rr), C(0xffffff), function (x, y, z) { var k = Math.floor((Math.atan2(z, x) / TAU + 1) * 12) % 12; return k % 2 ? pc[0] : pc[3]; }, { s: 1.04, c: OL.c });
      for (var a = 0; a < 6; a++) { var an = a / 6 * TAU; lines.push(0, -50, 0, Math.cos(an) * rr, 185, Math.sin(an) * rr); }
    } else {
      for (var k = 0; k < 4; k++) {
        var an2 = k / 4 * TAU + 0.5, bx = Math.cos(an2) * 120, bz = Math.sin(an2) * 120, by = 330 + (k % 2) * 60;
        B.add(geoSphere(), 'body', mat4(bx, by, bz, 70, 90, 70), pc[k % 4], null, { s: 1.1, c: OL.c });
        lines.push(0, -50, 0, bx, by - 85, bz);
      }
    }
    var grp = B.build();
    var lg = new T.BufferGeometry(); lg.setAttribute('position', new T.Float32BufferAttribute(lines, 3));
    grp.add(new T.LineSegments(lg, cached('lineM', function () { return new T.LineBasicMaterial({ color: 0xffffff }); })));
    return grp;
  }
  function fortniteTheme() {
    var maps = null, clouds = null, slabTex = null;
    return {
      id: 'fortnite', name: 'Fortnite-like',
      apply: function (ctx) {
        maps = maps || fortniteMaps(); slabTex = slabTex || slabTexture([0.3, 0.35, 0.85], 6, 0.35);
        applyCommon(ctx, {
          sky: [[0.1, 0.42, 0.95], [0.45, 0.78, 1.0], [0.9, 0.96, 1.0], 0.8], fog: [6500, 26000],
          lights: { hemi: 1.1, sun: 1.2, sunColor: 0xfff2c8, hemiSky: 0xbfe6ff, hemiGround: 0xffc2f0 },
          env: 0.7, exposure: 1.05, tone: 'neutral',
          post: { bloom: 0.3, bloomThreshold: 0.8, saturation: 1.5, contrast: 1.1, exposure: 1.05, tint: [1.02, 1.0, 1.0], lift: [0.0, 0.0, 0.02], vignette: 0.15, grain: 0.0, aberration: 0, speedBlur: 0.5 },
          hud: { font: "'Impact','Arial Black',sans-serif", accent: '#ffe14a', accent2: '#4ad0ff', text: '#ffffff' },
          ramps: [0xffffff, 0xffe6f4, 0xe4f3ff, 0xfff8cf], inner: 0.9, outer: 1.1, rim: 0xffe14a, streak: 0xffffff,
          rough: 1.0, metal: 0.0, envMap: 0.5, ring: 0xff5ad2, slab: [0x3a3fc0, 0.45, 0.0], slabTex: slabTex, maps: maps, nscale: [0.6, 0.6]
        });
        call(ctx, 'replaceIslands', fnIsland);
        call(ctx, 'replaceClouds', fnCloud);
        driftClouds(ctx, 120, 0.04);
        var spots = pathSpots(ctx, 38, 2100, 1600, 1200), crates = [];
        spots.slice(0, 18).forEach(function (sp, k) {
          var g = parachuteCrate(ctx.rnd || Math.random, k % 3 === 0); g.position.set(sp.x, sp.y + 500, sp.z); g.scale.setScalar(1.2);
          call(ctx, 'add', g); crates.push({ g: g, y: sp.y + 500, ph: k });
        });
        call(ctx, 'addAnimated', function (t) { for (var i = 0; i < crates.length; i++) { var c = crates[i]; c.g.position.y = c.y + Math.sin(t * 0.6 + c.ph) * 60; c.g.rotation.z = Math.sin(t * 0.5 + c.ph) * 0.06; c.g.rotation.y = t * 0.1 + c.ph; } });
        particles(ctx, { count: 500, spread: 2000, size: 26, colors: [[1, 0.3, 0.6], [1, 0.9, 0.2], [0.2, 0.8, 1], [0.6, 1, 0.4]], opacity: 0.95, drift: 120, fall: -30, additive: false, round: true, seed: 3 });
        return function () {};
      }
    };
  }

  /* ====================================================== 3. VALORANT ====== */
  function valorantMaps() {
    var W = 256, Hh = 512, s = new Surf(W, Hh), n1 = vnoise(W, Hh, 128, 256, 4), r = prng(19);
    var white = [0.93, 0.96, 0.96], teal = [0.08, 0.62, 0.64], dark = [0.06, 0.16, 0.2], crim = [0.9, 0.12, 0.25], tealGlow = [0.35, 1.0, 0.95];
    var pl = []; for (var i = 0; i < 8; i++) pl.push(0.9 + r() * 0.1);
    s.each(function (x, y, k) {
      var cx = Math.floor(x / 128), cy = Math.floor(y / 128), px = x % 128, py = y % 128, ds = Math.min(px, 127 - px, py, 127 - py);
      var tint = pl[cx + cy * 2], c = shade(white, tint + (n1[k] - 0.5) * 0.03);
      var seam = 1 - smooth(0, 2.2, ds), edge = smooth(2, 4, ds) * (1 - smooth(4, 7, ds));
      var inset = smooth(11, 12, ds) * (1 - smooth(13, 14, ds));
      c = mix(c, dark, seam); c = mix(c, tealGlow, inset * 0.55); c = mix(c, shade(white, 1.05), edge * 0.5);
      // border teal strips
      var eb = (x < 12 || x > 243) ? 1 : 0; c = mix(c, teal, eb * 0.85);
      var lineE = 1 - smooth(0.5, 1.6, Math.abs((x < 128 ? x : 255 - x) - 12)); c = mix(c, tealGlow, lineE);
      // crimson triangle marker in some plates
      var mx = px - 64, my = py - 64, tri = (cy === 1 || cy === 3) && cx === 0 ? ((Math.abs(mx) * 1.2 + (my + 22)) < 24 && my < 18 && my > -22 ? 1 : 0) : 0;
      c = mix(c, crim, tri * 0.95);
      var plus = (Math.abs(px - 120) < 5 && Math.abs(py - 8) < 1) || (Math.abs(px - 120) < 1 && Math.abs(py - 8) < 5) ? 0.8 : 0; c = mix(c, dark, plus);
      s.rgb(k, c); s.H[k] = 0.55 - seam * 0.4 + edge * 0.1 - inset * 0.12 + eb * 0.0 + tri * 0.05 + n1[k] * 0.01;
      s.R[k] = 0.32 + seam * 0.4 + n1[k] * 0.06 - inset * 0.12;
    });
    return s.maps(5.0);
  }
  var VL_M = null;
  function vlMats() {
    if (VL_M) return VL_M;
    VL_M = {
      panel: new T.MeshStandardMaterial(lib(0, 0, { roughness: 0.35, metalness: 0.1, flatShading: true })),
      glow: new T.MeshBasicMaterial(lib(0, 0, {})),
      outline: new T.MeshBasicMaterial({ color: 0x041216, side: T.BackSide, vertexColors: true }),
      cloud: new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.88, vertexColors: true })
    };
    return VL_M;
  }
  var VOL = { s: 1.035, c: [0.01, 0.05, 0.06] };
  function geoHex(cap) { return cached('hex' + cap, function () { var g = new T.CylinderGeometry(1, 1, 1, 6, 1, !cap); g.translate(0, -0.5, 0); return ni(g); }); }
  function geoHexTaper() { return cached('hexT', function () { var g = new T.CylinderGeometry(1, 0.75, 1, 6, 1, false); g.translate(0, -0.5, 0); return ni(g); }); }
  function geoHexTip() { return cached('hexTip', function () { var g = new T.ConeGeometry(1, 1, 6, 1, true); g.rotateX(Math.PI); g.translate(0, -0.5, 0); return ni(g); }); }
  var W_ = [0.93, 0.97, 0.97], TEAL = [0.1, 0.58, 0.62], DARK = [0.07, 0.17, 0.21], CRIM = [0.85, 0.1, 0.22], GLOW_T = [0.5, 3.2, 3.0], GLOW_C = [3.0, 0.4, 0.7];
  function vlIsland(TH, rnd, S) {
    var M = vlMats(), B = new Builder({ panel: M.panel, glow: M.glow, outline: M.outline }), rot = Math.floor(rnd() * 6) * Math.PI / 3, i;
    var th = S * 0.07, D = S * (0.5 + rnd() * 0.35);
    B.add(geoHex(true), 'panel', mat4(0, 0, 0, S, th, S, 0, rot, 0), W_, function (x, y, z) { return y > -0.02 ? W_ : DARK; }, VOL);
    B.add(geoHexTaper(), 'panel', mat4(0, -th, 0, S, S * 0.12, S, 0, rot, 0), TEAL, null, VOL);
    B.add(geoHexTaper(), 'panel', mat4(0, -th - S * 0.12, 0, S * 0.75, D * 0.45, S * 0.75, 0, rot, 0), DARK, null, VOL);
    B.add(geoHexTip(), 'panel', mat4(0, -th - S * 0.12 - D * 0.45, 0, S * 0.56, D * 0.55, S * 0.56, 0, rot + 0.5, 0), shade(DARK, 0.8), null, VOL);
    // glowing trim band
    B.add(geoHex(false), 'glow', mat4(0, 0.5, 0, S * 1.012, th * 0.22, S * 1.012, 0, rot, 0), GLOW_T);
    B.add(geoHex(false), 'glow', mat4(0, -th - S * 0.125, 0, S * 1.0, S * 0.02, S * 1.0, 0, rot, 0), rnd() < 0.5 ? GLOW_T : GLOW_C);
    // inset hex panel
    B.add(geoHex(true), 'panel', mat4(0, th * 0.45, 0, S * 0.62, th * 0.3, S * 0.62, 0, rot + Math.PI / 6, 0), TEAL, null, null);
    B.add(geoHex(true), 'panel', mat4(0, th * 0.6, 0, S * 0.36, th * 0.2, S * 0.36, 0, rot, 0), W_, null, null);
    // glow lines across top
    B.add(geoBox(), 'glow', mat4(0, th * 0.7, 0, S * 1.6, th * 0.06, S * 0.012, 0, rot, 0), GLOW_T);
    B.add(geoBox(), 'glow', mat4(0, th * 0.7, 0, S * 0.012, th * 0.06, S * 1.6, 0, rot + Math.PI / 3, 0), GLOW_T);
    // monolith
    var mh = S * (0.35 + rnd() * 0.4), mw = S * 0.09, p = polar(rnd, S * 0.55);
    B.add(geoBox(), 'panel', mat4(p[0], th * 0.7, p[1], mw, mh, mw * 0.7, 0, rnd() * 3, 0), DARK, function (x, y, z) { return (y > 0.45 && y < 0.55) ? CRIM : (y > 0.9 ? W_ : DARK); }, VOL);
    B.add(geoBox(), 'glow', mat4(p[0], th * 0.7 + mh * 1.0, p[1], mw * 0.7, S * 0.012, mw * 0.5, 0, 0, 0), GLOW_C);
    // shards
    for (i = 0; i < 2 + Math.floor(rnd() * 3); i++) {
      var q = polar(rnd, S * 0.8), hh = S * (0.06 + rnd() * 0.1);
      B.add(geoOcta(), 'panel', mat4(q[0], hh * 0.7 + th, q[1], hh * 0.4, hh, hh * 0.4, 0, rnd() * 3, 0), i % 2 ? TEAL : W_, null, VOL);
    }
    return B.build();
  }
  function vlCloud(TH, rnd) {
    var M = vlMats(), B = new Builder({ panel: M.cloud, glow: M.glow, outline: M.outline }), n = 3, i, W = 220 + rnd() * 300;
    for (i = 0; i < n; i++) {
      var r = W * (0.5 - i * 0.12), y = i * 26, rot = rnd() * 3;
      B.add(geoHex(true), 'panel', mat4((rnd() - 0.5) * 80, y, (rnd() - 0.5) * 60, r, 22, r * 0.8, 0, rot, 0), i === 0 ? [0.98, 1.0, 1.0] : [0.85, 0.96, 0.96]);
    }
    B.add(geoHex(false), 'glow', mat4(0, 2, 0, W * 0.51, 3, W * 0.41, 0, 0, 0), [0.4, 2.0, 2.0]);
    return B.build();
  }
  function valorantTheme() {
    var maps = null, slabTex = null;
    return {
      id: 'valorant', name: 'Valorant-like',
      apply: function (ctx) {
        maps = maps || valorantMaps(); slabTex = slabTex || slabTexture([0.08, 0.2, 0.25], 31, 0.25);
        applyCommon(ctx, {
          sky: [[0.05, 0.2, 0.26], [0.45, 0.78, 0.8], [0.97, 0.99, 0.98], 0.25], fog: [7000, 30000],
          lights: { hemi: 1.0, sun: 1.1, sunColor: 0xf4ffff, hemiSky: 0xe6ffff, hemiGround: 0x1a4048 },
          env: 0.9, exposure: 1.0, tone: 'neutral',
          post: { bloom: 0.6, bloomThreshold: 0.85, saturation: 0.88, contrast: 1.3, exposure: 1.0, tint: [0.96, 1.02, 1.02], lift: [0.0, 0.012, 0.015], vignette: 0.38, grain: 0.012, aberration: 0.0022, speedBlur: 0.5 },
          hud: { font: "'Bahnschrift','DIN Alternate','Arial Narrow',sans-serif", accent: '#e8394d', accent2: '#2fd6c4', text: '#f4fbfa' },
          ramps: [0xffffff], inner: 0.9, outer: 1.05, rim: 0x23e6d2, streak: 0x7ffff0,
          rough: 1.0, metal: 0.25, envMap: 1.1, ring: 0xff3355, slab: [0x0c2a33, 0.3, 0.4], slabTex: slabTex, maps: maps, nscale: [1.0, 1.0]
        });
        call(ctx, 'replaceIslands', vlIsland);
        call(ctx, 'replaceClouds', vlCloud);
        driftClouds(ctx, 90, 0.04);
        // floating monoliths + ring markers
        var M = vlMats(), spots = pathSpots(ctx, 22, 1900, 1500, 1500), mono = [], rnd = ctx.rnd || Math.random;
        spots.slice(0, 20).forEach(function (sp, k) {
          var B = new Builder({ panel: M.panel, glow: M.glow, outline: M.outline }), h = 500 + rnd() * 700, w = 90 + rnd() * 70;
          B.add(geoBox(), 'panel', mat4(0, -h / 2, 0, w, h, w * 0.6), DARK, function (x, y) { return (y > 0.62 && y < 0.7) ? CRIM : (y > 0.2 && y < 0.24) ? TEAL : DARK; }, VOL);
          B.add(geoBox(), 'glow', mat4(0, h * 0.5 - 6, 0, w * 0.72, 8, w * 0.44), k % 2 ? GLOW_T : GLOW_C);
          B.add(geoOcta(), 'panel', mat4(w * 1.7, 0, 0, 40, 70, 40), W_, null, VOL);
          var g = B.build(); g.position.set(sp.x, sp.y, sp.z); g.rotation.y = rnd() * 3; call(ctx, 'add', g); mono.push({ g: g, y: sp.y, ph: k });
        });
        var RN = 28, ringGeo = cached('ringG', function () { return new T.TorusGeometry(1, 0.012, 6, 48); });
        var ringMat = new T.MeshBasicMaterial({ color: 0xffffff }); ringMat.color.setRGB(0.4, 2.4, 2.3);
        var inst = new T.InstancedMesh(ringGeo, ringMat, RN); inst.frustumCulled = false;
        var rs = pathSpots(ctx, 14, 1800, 1800, 2000), rp = [], d = new T.Object3D();
        for (var i = 0; i < RN; i++) { var sp2 = rs[i % Math.max(1, rs.length)] || { x: 0, y: 0, z: 0 }; rp.push({ x: sp2.x, y: sp2.y + 200, z: sp2.z, s: 250 + rnd() * 450, ph: rnd() * 6 }); }
        call(ctx, 'add', inst);
        call(ctx, 'addAnimated', function (t) {
          var i;
          for (i = 0; i < mono.length; i++) { mono[i].g.position.y = mono[i].y + Math.sin(t * 0.5 + mono[i].ph) * 50; mono[i].g.rotation.y += 0.002; }
          for (i = 0; i < RN; i++) { var q = rp[i]; d.position.set(q.x, q.y + Math.sin(t * 0.4 + q.ph) * 30, q.z); d.rotation.set(Math.PI / 2 + Math.sin(t * 0.3 + q.ph) * 0.4, t * 0.2 + q.ph, 0); d.scale.setScalar(q.s); d.updateMatrix(); inst.setMatrixAt(i, d.matrix); }
          inst.instanceMatrix.needsUpdate = true;
        });
        particles(ctx, { count: 450, spread: 2000, size: 11, colors: [[0.5, 3, 2.8], [1, 1, 1], [3, 0.5, 0.8]], opacity: 0.9, drift: 30, fall: 20, additive: true, round: false, seed: 17 });
        return function () {};
      }
    };
  }

  /* ========================================================== 4. RUST ====== */
  function rustMaps() {
    var W = 256, Hh = 512, s = new Surf(W, Hh), n1 = fbm(W, Hh, 4, 8, 4, 11), n2 = fbm(W, Hh, 8, 16, 4, 23), st = fbm(W, Hh, 30, 3, 2, 31), gr = vnoise(W, Hh, 128, 256, 5), r = prng(99), i, k;
    var steel = [0.30, 0.31, 0.30], rd = [0.28, 0.10, 0.04], ro = [0.60, 0.26, 0.08], rl = [0.74, 0.42, 0.16];
    s.each(function (x, y, q) {
      var rust = smooth(0.40, 0.66, n1[q] * 0.55 + n2[q] * 0.45 + (st[q] - 0.5) * 0.45);
      var row = Math.floor(y / 128), xs = (x + (row % 2) * 64) % 128, dxs = Math.min(xs, 128 - xs), dys = Math.min(y % 128, 128 - (y % 128));
      var seam = 1 - smooth(0, 3, Math.min(dxs, dys)), bev = smooth(3, 5, Math.min(dxs, dys)) * (1 - smooth(5, 9, Math.min(dxs, dys)));
      var base = shade(steel, 0.8 + gr[q] * 0.4), rc = mix(mix(rd, ro, smooth(0.3, 0.7, n2[q])), rl, smooth(0.65, 0.95, gr[q]) * 0.6);
      var c = mix(base, rc, rust);
      c = mix(c, [0.05, 0.03, 0.02], seam * 0.85);
      c = mix(c, shade(c, 1.35), bev * (1 - rust) * 0.5);
      // dripping streaks
      c = mix(c, [0.2, 0.08, 0.03], smooth(0.62, 0.9, st[q]) * 0.5);
      s.rgb(q, c);
      s.H[q] = 0.5 + gr[q] * 0.06 + n2[q] * 0.1 + rust * n2[q] * 0.1 - seam * 0.4 + bev * 0.05;
      s.R[q] = lerp(0.4, 0.95, rust) + (gr[q] - 0.5) * 0.15;
    });
    // rivets along seams
    var rivet = function (cx, cy) {
      s.stamp(cx, cy, 3.4, function (q, dx, dy, d) {
        var h = 1 - d * d; s.H[q] += h * 0.5; var lit = (dx + dy) < 0 ? 0.12 : 0;
        s.A[q * 3] = lerp(s.A[q * 3], 0.45 + lit, 0.7 * h); s.A[q * 3 + 1] = lerp(s.A[q * 3 + 1], 0.25 + lit, 0.7 * h); s.A[q * 3 + 2] = lerp(s.A[q * 3 + 2], 0.12 + lit, 0.7 * h);
        s.R[q] = lerp(s.R[q], 0.5, 0.6 * h);
      });
    };
    var rowI, colI, yy, xx;
    for (rowI = 0; rowI < 4; rowI++) {
      for (colI = 0; colI < 2; colI++) {
        var xsl = (rowI % 2) * 64 + colI * 128;
        for (yy = rowI * 128 + 8; yy < (rowI + 1) * 128; yy += 16) { rivet(xsl + 9, yy); rivet(xsl - 9, yy); }
      }
      for (xx = 8; xx < 256; xx += 16) { rivet(xx, rowI * 128 + 9); rivet(xx, rowI * 128 - 9); }
    }
    // weld bead on seam row 2
    for (xx = 0; xx < 256; xx += 2) {
      s.stamp(xx, 256 + Math.sin(xx * 0.3) * 1.2, 2.6, function (q, dx, dy, d) { s.H[q] += (1 - d) * 0.28; s.A[q * 3] = lerp(s.A[q * 3], 0.32, 0.5); s.A[q * 3 + 1] = lerp(s.A[q * 3 + 1], 0.2, 0.5); s.A[q * 3 + 2] = lerp(s.A[q * 3 + 2], 0.12, 0.5); s.R[q] = 0.5; });
    }
    // scratches
    for (i = 0; i < 70; i++) {
      var x0 = r() * 256, y0 = r() * 512, an = r() * TAU, len = 12 + r() * 40;
      for (k = 0; k < len; k++) {
        var px = Math.floor(x0 + Math.cos(an) * k), py = Math.floor(y0 + Math.sin(an) * k), qx = ((px % 256) + 256) % 256, qy = ((py % 512) + 512) % 512, qi = qy * 256 + qx;
        s.A[qi * 3] += 0.18; s.A[qi * 3 + 1] += 0.17; s.A[qi * 3 + 2] += 0.15; s.R[qi] = 0.35; s.H[qi] -= 0.06;
      }
    }
    // dents
    for (i = 0; i < 6; i++) s.stamp(r() * 256, r() * 512, 20 + r() * 20, function (q, dx, dy, d) { s.H[q] -= (1 - d * d) * 0.18; });
    return s.maps(4.5);
  }
  var RS_M = null;
  function rsMats() {
    if (RS_M) return RS_M;
    RS_M = {
      rock: new T.MeshStandardMaterial(lib(0, 0, { roughness: 1.0, flatShading: true })),
      metal: new T.MeshStandardMaterial(lib(0, 0, { roughness: 0.75, metalness: 0.5, flatShading: true })),
      wood: new T.MeshStandardMaterial(lib(0, 0, { roughness: 1.0, flatShading: true })),
      glow: new T.MeshBasicMaterial(lib(0, 0, {}))
    };
    return RS_M;
  }
  function geoContainer() {
    return cached('container', function () {
      var n = 14, pts = [], i, tris = [], amp = 0.035;
      for (i = 0; i <= n * 2; i++) pts.push([-0.5 + i / (n * 2), (i % 2) ? amp : 0]);
      var pos = [];
      function quad(a, b, c, d) { pos.push(a, b, c, a, c, d); }
      var s;
      for (s = -1; s <= 1; s += 2) {
        for (i = 0; i < n * 2; i++) {
          var z0 = s * (0.5 - pts[i][1]), z1 = s * (0.5 - pts[i + 1][1]);
          var a = [pts[i][0], 0, z0], b = [pts[i + 1][0], 0, z1], c = [pts[i + 1][0], 1, z1], d = [pts[i][0], 1, z0];
          if (s > 0) quad(a, b, c, d); else quad(b, a, d, c);
        }
      }
      quad([-0.5, 1, -0.5], [-0.5, 1, 0.5], [0.5, 1, 0.5], [0.5, 1, -0.5]);
      quad([0.5, 0, -0.5], [0.5, 0, 0.5], [0.5, 1, 0.5], [0.5, 1, -0.5]); quad([-0.5, 0, 0.5], [-0.5, 0, -0.5], [-0.5, 1, -0.5], [-0.5, 1, 0.5]);
      var arr = []; pos.forEach(function (p) { arr.push(p[0], p[1], p[2]); });
      var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(arr, 3));
      g.computeVertexNormals(); return g;
    });
  }
  function geoBarrel() { return cached('barrel', function () { var g = new T.CylinderGeometry(0.5, 0.5, 1, 8, 3); g.translate(0, 0.5, 0); return ni(g); }); }
  function geoDeadBranch() { return cached('branch', function () { var g = new T.CylinderGeometry(0.2, 1, 1, 3, 1, true); g.translate(0, 0.5, 0); return ni(g); }); }
  var RUST_COL = [0x8a3a1e, 0x3b5a66, 0x6a6a3a, 0x7a2e24, 0x9a8456, 0x4f4f52];
  function rsPalette(rnd) { return C(RUST_COL[Math.floor(rnd() * RUST_COL.length)]); }
  function addContainer(B, x, y, z, L, rnd, rotY, tilt) {
    var base = rsPalette(rnd), H = L * 0.42, Wd = L * 0.42;
    B.add(geoContainer(), 'metal', mat4(x, y, z, L, H, Wd, tilt || 0, rotY, 0), base, function (cx, cy, cz) {
      if (Math.abs(cx) > 0.49) return shade(base, 0.55);
      if (cy > 0.99) return shade(base, 1.15);
      return base;
    });
  }
  function addBarrel(B, x, y, z, s, rnd) {
    var c = rnd() < 0.5 ? C(0x7a2e1c) : (rnd() < 0.5 ? C(0x3b4a52) : C(0x6a5a2a));
    B.add(geoBarrel(), 'metal', mat4(x, y, z, s * 0.6, s, s * 0.6, 0, rnd() * 3, 0), c, function (cx, cy) { return (cy > 0.3 && cy < 0.36) || (cy > 0.64 && cy < 0.7) ? shade(c, 0.5) : c; });
  }
  function addDeadTree(B, x, y, z, h, rnd) {
    var bark = C(0x4a3a30);
    B.add(geoDeadBranch(), 'wood', mat4(x, y, z, h * 0.06, h, h * 0.06, (rnd() - 0.5) * 0.15, rnd() * 3, 0), bark);
    for (var i = 0; i < 4; i++) {
      var by = h * (0.45 + rnd() * 0.45), a = rnd() * TAU, bl = h * (0.3 + rnd() * 0.3);
      B.add(geoDeadBranch(), 'wood', mat4(x, y + by, z, bl * 0.07, bl, bl * 0.07, 0.8 + rnd() * 0.5, a, 0), bark);
    }
  }
  function rsIsland(TH, rnd, S) {
    var M = rsMats(), B = new Builder({ rock: M.rock, metal: M.metal, wood: M.wood, glow: M.glow }), i;
    var D = S * (0.8 + rnd() * 0.5), N = 7, rings = [{ y: 0, r: S * 0.98 }, { y: -S * 0.05, r: S * 0.92 }], K = 4;
    for (i = 1; i <= K; i++) { var t = i / K; rings.push({ y: -S * 0.05 - D * t, r: i === K ? 0 : S * 0.92 * (1 - Math.pow(t, 1.4)) }); }
    var bands = [C(0x6a5238), C(0x4a3a30), C(0x5a4636), C(0x3a2e28), C(0x2e2622)];
    ringBody(B, rings, N, rnd, 0.22, S * 0.04, bands, mix(C(0x8a6a48), C(0x6a5a46), rnd()), 'rock', false, 0.6);
    var top = S * 0.01, nC = 1 + (rnd() < 0.5 ? 1 : 0), L = S * (0.5 + rnd() * 0.25);
    var p0 = polar(rnd, S * 0.3);
    addContainer(B, p0[0], top, p0[1], L, rnd, rnd() * TAU, (rnd() - 0.5) * 0.08);
    if (nC > 1) addContainer(B, p0[0] + (rnd() - 0.5) * S * 0.1, top + L * 0.42, p0[1] + (rnd() - 0.5) * S * 0.1, L * 0.9, rnd, rnd() * TAU, (rnd() - 0.5) * 0.12);
    var nb = Math.floor(rnd() * 4);
    for (i = 0; i < nb; i++) { var b = polar(rnd, S * 0.8); addBarrel(B, b[0], top, b[1], S * (0.1 + rnd() * 0.05), rnd); }
    var nc = Math.floor(rnd() * 4);
    for (i = 0; i < nc; i++) { var c = polar(rnd, S * 0.8), cs = S * (0.08 + rnd() * 0.06); B.add(geoBox(), 'wood', mat4(c[0], top, c[1], cs, cs, cs, 0, rnd() * 3, 0), mix(C(0x6a5030), C(0x8a6a3a), rnd())); }
    var nd = 1 + Math.floor(rnd() * 2);
    for (i = 0; i < nd; i++) { var d = polar(rnd, S * 0.85); addDeadTree(B, d[0], top, d[1], S * (0.3 + rnd() * 0.25), rnd); }
    // leaning sheet metal
    if (rnd() < 0.6) { var sp = polar(rnd, S * 0.7); B.add(geoBox(), 'metal', mat4(sp[0], top, sp[1], S * 0.3, S * 0.2, S * 0.01, 0.9, rnd() * 3, 0.2), C(0x7a3a1e)); }
    return B.build();
  }
  function rsHeli(rnd) {
    var M = rsMats(), B = new Builder({ metal: M.metal, wood: M.wood, glow: M.glow }), od = C(0x4a5038), rs = C(0x7a3a1e);
    var cab = ni(new T.CylinderGeometry(1, 1, 1, 8, 1)); cab.rotateZ(Math.PI / 2);
    var tailG = ni(new T.CylinderGeometry(0.55, 1, 1, 6, 1)); tailG.rotateZ(Math.PI / 2);
    var sph = ni(new T.SphereGeometry(1, 8, 6));
    var col = function (x, y, z) { return (Math.sin(x * 9) * Math.cos(y * 7 + z * 5)) > 0.35 ? rs : od; };
    B.add(cab, 'metal', mat4(0, 0, 0, 260, 120, 120), od, col);
    B.add(sph, 'metal', mat4(250, -10, 0, 150, 120, 120), C(0x2e3a3a), col);
    B.add(tailG, 'metal', mat4(-540, 40, 0, 420, 36, 36), od, col);
    B.add(geoBox(), 'metal', mat4(-720, 40, 0, 20, 140, 90, 0, 0, 0.4), rs);
    B.add(geoBox(), 'metal', mat4(0, 120, 0, 40, 60, 40), C(0x333333));
    B.add(geoBox(), 'metal', mat4(0, 175, 0, 700, 8, 40, 0, 0.6, 0.1), C(0x2a2a2a));
    B.add(geoBox(), 'metal', mat4(0, 170, 0, 300, 8, 36, 0, 3.6, -0.2), C(0x2a2a2a));
    B.add(geoBox(), 'metal', mat4(0, -125, 100, 420, 10, 14), C(0x333333)); B.add(geoBox(), 'metal', mat4(0, -125, -100, 420, 10, 14), C(0x333333));
    B.add(geoBox(), 'metal', mat4(0, -120, 100, 10, 80, 10), C(0x333333)); B.add(geoBox(), 'metal', mat4(0, -120, -100, 10, 80, 10), C(0x333333));
    return B.build();
  }
  function rsRubbleDecor(rnd) {
    var M = rsMats(), B = new Builder({ rock: M.rock, metal: M.metal, wood: M.wood, glow: M.glow });
    var s = 400 + rnd() * 400;
    addContainer(B, 0, 0, 0, s, rnd, rnd() * TAU, (rnd() - 0.5) * 0.5);
    if (rnd() < 0.7) addContainer(B, s * 0.1, s * 0.42, 0, s * 0.8, rnd, rnd() * TAU, (rnd() - 0.5) * 0.5);
    for (var i = 0; i < 3; i++) addBarrel(B, (rnd() - 0.5) * s, -s * 0.2 - rnd() * s * 0.4, (rnd() - 0.5) * s * 0.5, s * 0.25, rnd);
    return B.build();
  }
  function rustTheme() {
    var maps = null, clouds = null, slabTex = null;
    return {
      id: 'rust', name: 'Rust-like',
      apply: function (ctx) {
        maps = maps || rustMaps(); slabTex = slabTex || slabTexture([0.32, 0.18, 0.1], 77, 0.7);
        applyCommon(ctx, {
          sky: [[0.28, 0.24, 0.22], [0.78, 0.52, 0.32], [0.94, 0.74, 0.5], 1.9], fog: [300, 8500],
          lights: { hemi: 0.75, sun: 1.5, sunColor: 0xffa05a, hemiSky: 0xc8a27a, hemiGround: 0x3a2a1c },
          env: 0.8, exposure: 1.0, tone: 'aces',
          post: { bloom: 0.25, bloomThreshold: 0.8, saturation: 0.55, contrast: 1.12, exposure: 1.0, tint: [1.12, 0.96, 0.76], lift: [0.03, 0.02, 0.0], vignette: 0.62, grain: 0.09, aberration: 0.001, speedBlur: 0.5 },
          hud: { font: "'Courier New',monospace", accent: '#d98a3c', accent2: '#8b4a22', text: '#e9d8b8' },
          ramps: [0xffffff], inner: 0.85, outer: 1.05, rim: 0xc96a2a, streak: 0xd9a066,
          rough: 1.0, metal: 0.55, envMap: 0.6, ring: 0xff8a2a, slab: [0x3a2316, 0.9, 0.45], slabTex: slabTex, maps: maps, nscale: [1.5, 1.5]
        });
        call(ctx, 'replaceIslands', rsIsland);
        if (!clouds) clouds = spriteCloudBuilder([cloudSpriteTex(5, '70,45,30'), cloudSpriteTex(14, '60,40,30')], 0xb89070, 0.55, 1500, 1800, 3);
        call(ctx, 'replaceClouds', clouds);
        driftClouds(ctx, 220, 0.06);
        var rnd = ctx.rnd || Math.random, spots = pathSpots(ctx, 30, 2100, 1700, 1400), wreck = [];
        spots.slice(0, 3).forEach(function (sp, k) {
          var g = rsHeli(rnd); g.position.set(sp.x, sp.y + 300, sp.z); g.rotation.set((rnd() - 0.5) * 0.5, rnd() * TAU, 0.3 + rnd() * 0.4); call(ctx, 'add', g);
          wreck.push({ g: g, y: sp.y + 300, ph: k });
          for (var q = 0; q < 3; q++) {
            var sm = new T.Sprite(new T.SpriteMaterial({ map: dotTexture(), color: 0x2a221c, transparent: true, opacity: 0.5, depthWrite: false }));
            sm.position.set(sp.x, sp.y + 700 + q * 500, sp.z); sm.scale.set(900 + q * 500, 900 + q * 500, 1); call(ctx, 'add', sm);
          }
        });
        spots.slice(3, 26).forEach(function (sp, k) {
          var g = rsRubbleDecor(rnd); g.position.set(sp.x, sp.y, sp.z); g.rotation.set((rnd() - 0.5) * 0.4, rnd() * TAU, (rnd() - 0.5) * 0.4); call(ctx, 'add', g); wreck.push({ g: g, y: sp.y, ph: k + 5 });
        });
        call(ctx, 'addAnimated', function (t) { for (var i = 0; i < wreck.length; i++) wreck[i].g.position.y = wreck[i].y + Math.sin(t * 0.3 + wreck[i].ph) * 25; });
        particles(ctx, { count: 1100, spread: 2400, size: 9, colors: [[0.35, 0.3, 0.26], [0.5, 0.42, 0.34], [0.3, 0.26, 0.22], [1.4, 0.55, 0.15]], opacity: 0.8, drift: 260, fall: -25, additive: false, round: true, seed: 23 });
        return function () {};
      }
    };
  }

  /* ------------------------------------------------------------ register */
  var pack = (window.ThemePack = window.ThemePack || []);
  [skysurfTheme(), fortniteTheme(), valorantTheme(), rustTheme()].forEach(function (th) { pack.push(th); });
})();
