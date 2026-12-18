/* theme_chrono.js - 'Chrono Fracture': a world of shattered time.
   Polished brass + marble ramps with inlaid gear / numeral decals, giant rotating clock rings and gears,
   frozen glass shards, cracked sky, hanging dust motes and rewinding sparkles.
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
  function hash1(n) { var s = Math.sin(n * 12.9898) * 43758.5453; return s - Math.floor(s); }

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
  function segDist(px, py, ax, ay, bx, by) {
    var dx = bx - ax, dy = by - ay, t = clamp(((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1);
    var qx = ax + dx * t - px, qy = ay + dy * t - py; return Math.sqrt(qx * qx + qy * qy);
  }

  /* inlay decal mask for a 128px cell. lx,ly in [-1,1]. type 0 gear,1 clock face,2 numeral,3 plain */
  function decal(type, lx, ly, hv) {
    var r = Math.sqrt(lx * lx + ly * ly), a = Math.atan2(ly, lx), q;
    if (type === 0) {
      var g = 0.64 + 0.08 * (Math.sin(a * 10) > 0 ? 1 : 0);
      if (r > g) return 0;
      if (r < 0.1) return 0;
      if (r > 0.3 && r < 0.5 && Math.sin(a * 3 + 0.5) > 0.2) return 0;
      return 1;
    }
    if (type === 1) {
      if (r > 0.74 && r < 0.82) return 1;
      if (r > 0.6 && r < 0.72) { q = Math.abs((a / TAU * 12 + 12.5) % 1 - 0.5); if (q < 0.07 + (Math.abs((a / TAU * 4 + 4.5) % 1 - 0.5) < 0.03 ? 0.04 : 0)) return 1; }
      var ha = hv * TAU;
      if (segDist(lx, ly, 0, 0, Math.cos(ha) * 0.5, Math.sin(ha) * 0.5) < 0.05) return 1;
      if (segDist(lx, ly, 0, 0, Math.cos(ha + 2.2) * 0.34, Math.sin(ha + 2.2) * 0.34) < 0.06) return 1;
      if (r < 0.09) return 1;
      return 0;
    }
    if (type === 2) {
      var v = (hv * 4) | 0, ax = Math.abs(lx), ay = Math.abs(ly);
      if (ay > 0.46 && ay < 0.56 && ax < 0.46) return 1;
      if (v === 0) return Math.abs(lx) < 0.08 && ay < 0.5 ? 1 : 0;
      if (v === 1) { var k = Math.round(lx / 0.3); return (Math.abs(k) <= 1 && Math.abs(lx - k * 0.3) < 0.07 && ay < 0.5) ? 1 : 0; }
      if (v === 2) return ((Math.abs(lx - ly) < 0.09 || Math.abs(lx + ly) < 0.09) && ax < 0.5 && ay < 0.5) ? 1 : 0;
      return ((Math.abs(lx - ly * 0.45 - 0.0) < 0.08 && ly < 0.5 && ly > -0.5 && lx < 0.04 + 0.0) || (Math.abs(lx + ly * 0.45) < 0.08 && ly < 0.5 && ly > -0.5 && lx > -0.04)) ? 1 : 0;
    }
    return 0;
  }

  /* --------------------------------- ramp: polished brass + marble plates */
  function rampTextures() {
    var W = 256, H = 512, N = W * H, i, x, y;
    var nLo = fbm(W, H, 3, 6, 4, 11), nMid = fbm(W, H, 8, 16, 4, 23), nFine = vnoise(W, H, 128, 256, 37),
        brush = fbm(W, H, 2, 96, 3, 41), warp = fbm(W, H, 4, 8, 4, 53), tarn = fbm(W, H, 5, 10, 4, 67);
    var hgt = new Float32Array(N), rgba = new Uint8ClampedArray(N * 4), rgh = new Uint8ClampedArray(N * 4), emi = new Uint8ClampedArray(N * 4);
    var cream = [0.84, 0.79, 0.69], slate = [0.5, 0.55, 0.58], brass = [0.82, 0.6, 0.24], brassD = [0.4, 0.26, 0.09], green = [0.2, 0.42, 0.38], bright = [0.98, 0.82, 0.48];
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
      i = y * W + x;
      var px = x & 127, py = y & 127, cx = x >> 7, cy = y >> 7, cid = cx + cy * 2;
      var ch = hash1(cid + 5.3), isMarble = ((cx + cy) & 1) === 0;
      var dE = Math.min(px, 127 - px, py, 127 - py);
      var type = (cid * 7 + 3) % 4; if (cy === 0 && cx === 0) type = 0;
      var lx = (px - 63.5) / 64, ly = (py - 63.5) / 64;
      var dm = (dE > 10) ? decal(type, lx, ly, ch) : 0;
      var c, rr, hh;
      if (isMarble) {
        var vv = Math.abs(Math.sin((x / W * 5 + y / H * 3) * Math.PI + warp[i] * 9));
        var vein = 1 - smooth(0.0, 0.1, vv), vein2 = 1 - smooth(0.0, 0.04, Math.abs(Math.sin((x / W * 11 - y / H * 6) * Math.PI + warp[(i + 977) % N] * 14)));
        c = mix(cream, slate, smooth(0.4, 0.75, nMid[i]) * 0.35);
        c = mix(c, [0.46, 0.42, 0.37], vein * 0.55 + vein2 * 0.3);
        c = mix(c, [0.62, 0.52, 0.34], smooth(0.55, 0.8, tarn[i]) * 0.3);
        rr = 0.14 + 0.1 * nFine[i] + vein * 0.1; hh = 0.5 + (nLo[i] - 0.5) * 0.03;
        if (dm > 0) { c = mix(brass, bright, nFine[i] * 0.4); c = [c[0] * (0.9 + 0.2 * brush[i]), c[1] * (0.9 + 0.2 * brush[i]), c[2] * (0.9 + 0.2 * brush[i])]; rr = 0.26 + 0.15 * brush[i]; hh -= 0.12; }
      } else {
        var tr = smooth(0.5, 0.8, tarn[i]);
        c = mix(brass, bright, smooth(0.45, 0.8, nMid[i]) * 0.5);
        c = mix(c, green, tr * smooth(0.6, 0.85, nLo[i]) * 0.7);
        var bs = 0.88 + 0.24 * brush[i]; c = [c[0] * bs, c[1] * bs, c[2] * bs];
        c = mix(c, brassD, smooth(0.78, 0.9, nFine[i]) * 0.3);
        rr = 0.24 + 0.2 * brush[i] + tr * 0.3; hh = 0.5 + (brush[i] - 0.5) * 0.04;
        if (dm > 0) { c = mix([0.07, 0.055, 0.04], [0.14, 0.1, 0.06], nFine[i]); rr = 0.55; hh -= 0.3; }
      }
      /* plate bevel / groove */
      var o = i * 4, er = 0, eg = 0, eb = 0;
      if (dE < 2) { c = [0.06, 0.045, 0.03]; rr = 0.7; hh -= 0.5 * (1 - dE / 2); }
      else if (dE < 5) { var bw = 1 - (dE - 2) / 3; hh += 0.2 * bw; if (!isMarble) c = mix(c, bright, 0.25 * bw); else c = mix(c, brass, 0.4 * bw); }
      else if (dE >= 5 && dE < 7) { var il = 1 - Math.abs(dE - 6) / 1; if (il > 0) { c = mix(c, [0.2, 0.85, 1.0], 0.5 * il); er = 0.15 * il; eg = 0.85 * il; eb = 1.0 * il; hh -= 0.05; } }
      if (dm > 0 && type === 1) { er = Math.max(er, 0.55); eg = Math.max(eg, 0.32); eb = Math.max(eb, 0.05); }
      if (dm > 0 && type === 0 && isMarble) { er = Math.max(er, 0.1); eg = Math.max(eg, 0.12); }
      /* scratches */
      if (nFine[i] > 0.9 && dE > 8) { c = [c[0] * 1.12, c[1] * 1.12, c[2] * 1.1]; }
      hgt[i] = hh;
      rgba[o] = clamp(c[0], 0, 1) * 255; rgba[o + 1] = clamp(c[1], 0, 1) * 255; rgba[o + 2] = clamp(c[2], 0, 1) * 255; rgba[o + 3] = 255;
      var rb = clamp(rr, 0.05, 1) * 255; rgh[o] = rb; rgh[o + 1] = rb; rgh[o + 2] = rb; rgh[o + 3] = 255;
      emi[o] = clamp(er, 0, 1) * 255; emi[o + 1] = clamp(eg, 0, 1) * 255; emi[o + 2] = clamp(eb, 0, 1) * 255; emi[o + 3] = 255;
    }
    return { map: toCanvas(W, H, rgba), normal: toCanvas(W, H, normalFromHeight(hgt, W, H, 6)), rough: toCanvas(W, H, rgh), emi: toCanvas(W, H, emi) };
  }

  /* props: aged brass with tarnish and rivets */
  function propTextures() {
    var W = 128, H = 128, N = W * H, i, x, y;
    var nMid = fbm(W, H, 4, 4, 4, 91), brush = fbm(W, H, 2, 48, 3, 93), tarn = fbm(W, H, 3, 3, 4, 95);
    var hgt = new Float32Array(N), rgba = new Uint8ClampedArray(N * 4);
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
      i = y * W + x;
      var dE = Math.min(x, W - 1 - x, y, H - 1 - y);
      var c = mix([0.62, 0.45, 0.2], [0.95, 0.78, 0.42], smooth(0.3, 0.8, nMid[i]));
      c = mix(c, [0.22, 0.38, 0.34], smooth(0.62, 0.85, tarn[i]) * 0.6);
      var bs = 0.88 + 0.24 * brush[i]; c = [c[0] * bs, c[1] * bs, c[2] * bs];
      var hh = 0.5 + (brush[i] - 0.5) * 0.04;
      if (dE < 2) { c = [c[0] * 0.35, c[1] * 0.35, c[2] * 0.35]; hh -= 0.4; } else if (dE < 5) { hh += 0.18; c = [c[0] * 1.12, c[1] * 1.1, c[2] * 1.05]; }
      var rx = (x % 32) - 16, ry = (y % 32) - 16, rv = rx * rx + ry * ry;
      if (rv < 12 && dE > 8) { hh += 0.3 * (1 - rv / 12); c = [c[0] * 1.15, c[1] * 1.12, c[2] * 1.05]; }
      hgt[i] = hh;
      var o = i * 4; rgba[o] = clamp(c[0], 0, 1) * 255; rgba[o + 1] = clamp(c[1], 0, 1) * 255; rgba[o + 2] = clamp(c[2], 0, 1) * 255; rgba[o + 3] = 255;
    }
    return { map: toCanvas(W, H, rgba), normal: toCanvas(W, H, normalFromHeight(hgt, W, H, 4)) };
  }
  function dotCanvas(inner) {
    var S = 64, d = new Uint8ClampedArray(S * S * 4), x, y;
    for (y = 0; y < S; y++) for (x = 0; x < S; x++) {
      var dx = (x + 0.5 - S / 2) / (S / 2), dy = (y + 0.5 - S / 2) / (S / 2), r = Math.sqrt(dx * dx + dy * dy);
      var a = inner ? smooth(1, 0, r) : smooth(1, 0.55, r), o = (y * S + x) * 4;
      d[o] = d[o + 1] = d[o + 2] = 255; d[o + 3] = clamp(a, 0, 1) * 255;
    }
    return toCanvas(S, S, d);
  }

  /* --------------------------------------------------- geometry builder */
  var _v = new T.Vector3(), _m3 = new T.Matrix3(), _m = new T.Matrix4(), _q = new T.Quaternion(), _q2 = new T.Quaternion(), _p = new T.Vector3(), _s = new T.Vector3(), _e = new T.Euler(), _up = new T.Vector3(0, 1, 0), _zax = new T.Vector3(0, 0, 1), _d = new T.Vector3(), _ax = new T.Vector3();
  function Builder() { this.p = []; this.n = []; this.u = []; this.c = []; this.tris = 0; }
  Builder.prototype.pushVert = function (x, y, z, nx, ny, nz, u, v, col) {
    this.p.push(x, y, z); this.n.push(nx, ny, nz); this.u.push(u, v); this.c.push(col[0], col[1], col[2]);
  };
  Builder.prototype.addGeo = function (geo, m, col) {
    var pa = geo.attributes.position, na = geo.attributes.normal, ua = geo.attributes.uv, idx = geo.index, cnt = idx ? idx.count : pa.count, j, a;
    _m3.getNormalMatrix(m);
    for (j = 0; j < cnt; j++) {
      a = idx ? idx.getX(j) : j;
      _v.fromBufferAttribute(pa, a).applyMatrix4(m);
      var px = _v.x, py = _v.y, pz = _v.z;
      _v.fromBufferAttribute(na, a).applyMatrix3(_m3).normalize();
      this.pushVert(px, py, pz, _v.x, _v.y, _v.z, ua ? ua.getX(a) : 0, ua ? ua.getY(a) : 0, col);
    }
    this.tris += cnt / 3;
  };
  Builder.prototype.append = function (b, m) {
    var n = b.p.length / 3, j; _m3.getNormalMatrix(m);
    for (j = 0; j < n; j++) {
      _v.set(b.p[j * 3], b.p[j * 3 + 1], b.p[j * 3 + 2]).applyMatrix4(m);
      var px = _v.x, py = _v.y, pz = _v.z;
      _v.set(b.n[j * 3], b.n[j * 3 + 1], b.n[j * 3 + 2]).applyMatrix3(_m3).normalize();
      this.pushVert(px, py, pz, _v.x, _v.y, _v.z, b.u[j * 2], b.u[j * 2 + 1], [b.c[j * 3], b.c[j * 3 + 1], b.c[j * 3 + 2]]);
    }
    this.tris += n / 3;
  };
  Builder.prototype.toGeometry = function () {
    var g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(this.u, 2));
    g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3));
    return g;
  };

  var G = {};
  function gbox() { return G.box || (G.box = new T.BoxGeometry(1, 1, 1)); }
  function gcyl(seg) { return G['c' + seg] || (G['c' + seg] = new T.CylinderGeometry(1, 1, 1, seg, 1, false)); }
  function gcone(seg) { return G['k' + seg] || (G['k' + seg] = new T.ConeGeometry(1, 1, seg, 1)); }
  function part(b, geo, px, py, pz, sx, sy, sz, col, rx, ry, rz) {
    _e.set(rx || 0, ry || 0, rz || 0); _q.setFromEuler(_e); _p.set(px, py, pz); _s.set(sx, sy, sz);
    _m.compose(_p, _q, _s); b.addGeo(geo, _m, col);
  }
  var BRASS = [0.95, 0.78, 0.42], BRASS2 = [0.78, 0.58, 0.28], MARB = [0.9, 0.86, 0.76], DARK = [0.35, 0.27, 0.16];

  /* gear: toothed disc with window spokes, hub; unit radius, centred, axis z */
  function gearGeo(teeth, windows, col) {
    var sh = new T.Shape(), i, k, s = TAU / teeth, R = 1;
    var tt = [[0, 0.82], [0.12, 1], [0.42, 1], [0.54, 0.82]];
    var first = true;
    for (i = 0; i < teeth; i++) for (k = 0; k < 4; k++) {
      var a = i * s + tt[k][0] * s, r = tt[k][1] * R;
      if (first) { sh.moveTo(Math.cos(a) * r, Math.sin(a) * r); first = false; } else sh.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    sh.closePath();
    var w, seg = 4, ws = TAU / windows;
    for (w = 0; w < windows; w++) {
      var h = new T.Path(), a0 = w * ws + ws * 0.12, a1 = w * ws + ws * 0.88, j;
      for (j = 0; j <= seg; j++) { var a2 = lerp(a0, a1, j / seg); if (j === 0) h.moveTo(Math.cos(a2) * 0.62, Math.sin(a2) * 0.62); else h.lineTo(Math.cos(a2) * 0.62, Math.sin(a2) * 0.62); }
      for (j = seg; j >= 0; j--) { var a3 = lerp(a0, a1, j / seg), rr = 0.34; h.lineTo(Math.cos(a3) * rr, Math.sin(a3) * rr); }
      h.closePath(); sh.holes.push(h);
    }
    var ex = new T.ExtrudeGeometry(sh, { depth: 0.14, bevelEnabled: false, curveSegments: 4, steps: 1 });
    ex.translate(0, 0, -0.07);
    var b = new Builder(); _m.identity(); b.addGeo(ex, _m, col);
    part(b, gcyl(8), 0, 0, 0, 0.2, 0.26, 0.2, BRASS, Math.PI / 2, 0, 0);
    ex.dispose();
    var g = b.toGeometry(), ua = g.attributes.uv, q;
    for (q = 0; q < ua.count; q++) ua.setXY(q, ua.getX(q) * 1.5 + 0.5, ua.getY(q) * 1.5 + 0.5);
    return g;
  }
  /* clock ring geometry (brass body, glow inner ring), radius R, facing +z */
  function ringBodies(R) {
    var bb = new Builder(), gb = new Builder(), i, tube = R * 0.04;
    bb.addGeo(new T.TorusGeometry(R, tube, 5, 48), _m.identity(), BRASS);
    var gt = new T.TorusGeometry(R * 0.9, tube * 0.28, 4, 48); gb.addGeo(gt, _m.identity(), [0.3, 1.5, 2.2]); gt.dispose();
    for (i = 0; i < 12; i++) {
      var a = i / 12 * TAU, big = (i % 3 === 0), rr = R * (big ? 0.82 : 0.86), sw = R * (big ? 0.07 : 0.035), sl = R * (big ? 0.14 : 0.09);
      part(bb, gbox(), Math.cos(a) * rr, Math.sin(a) * rr, 0, sl, sw, tube * 1.4, big ? MARB : BRASS2, 0, 0, a);
    }
    for (i = 0; i < 24; i++) { if (i % 2 === 0) continue; var a4 = i / 24 * TAU; part(bb, gbox(), Math.cos(a4) * R * 0.88, Math.sin(a4) * R * 0.88, 0, R * 0.05, R * 0.012, tube * 0.8, BRASS2, 0, 0, a4); }
    var tg = new T.TorusGeometry(R * 0.5, tube * 0.55, 4, 36); bb.addGeo(tg, _m.identity(), DARK); tg.dispose();
    return { brass: bb, glow: gb };
  }
  function handGeo(len, wd) {
    var b = new Builder();
    part(b, gbox(), 0, len * 0.45, 0, wd, len, wd * 0.35, BRASS);
    part(b, gcone(4), 0, len * 0.97, 0, wd * 0.9, len * 0.12, wd * 0.3, BRASS, 0, 0, 0);
    part(b, gcyl(8), 0, 0, 0, wd * 1.6, wd * 0.5, wd * 1.6, MARB, Math.PI / 2, 0, 0);
    return b.toGeometry();
  }
  function shardGeo(rnd) {
    var g = new T.OctahedronGeometry(1, 0), pa = g.attributes.position, i;
    for (i = 0; i < pa.count; i++) {
      var x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i);
      pa.setXYZ(i, x * (0.28 + rnd() * 0.12), y * (1.5 + rnd() * 0.4), z * (0.12 + rnd() * 0.06));
    }
    g.computeVertexNormals(); return g;
  }

  /* ------------------------------------------------------------ theme */
  function chronoTheme() {
    var cache = null;
    function ensure() {
      if (cache) return cache;
      var rt = rampTextures(), pt = propTextures(), c = {};
      c.ramp = rt;
      c.emiTex = new T.CanvasTexture(rt.emi); c.emiTex.colorSpace = T.SRGBColorSpace; c.emiTex.wrapS = c.emiTex.wrapT = T.RepeatWrapping;
      c.propMap = new T.CanvasTexture(pt.map); c.propMap.colorSpace = T.SRGBColorSpace; c.propMap.wrapS = c.propMap.wrapT = T.RepeatWrapping;
      c.propNormal = new T.CanvasTexture(pt.normal); c.propNormal.wrapS = c.propNormal.wrapT = T.RepeatWrapping;
      c.dot = new T.CanvasTexture(dotCanvas(true)); c.dot.colorSpace = T.SRGBColorSpace;
      c.soft = new T.CanvasTexture(dotCanvas(false)); c.soft.colorSpace = T.SRGBColorSpace;
      c.brassMat = new T.MeshStandardMaterial({ map: c.propMap, normalMap: c.propNormal, normalScale: new T.Vector2(1, 1), vertexColors: true, roughness: 0.32, metalness: 0.92, envMapIntensity: 1.6, side: T.DoubleSide });
      c.glowMat = new T.MeshBasicMaterial({ color: 0xffffff, vertexColors: true, fog: false });
      c.glassMat = new T.MeshStandardMaterial({ color: 0xbfeaf2, emissive: 0x1a7f98, emissiveIntensity: 0.9, roughness: 0.04, metalness: 0.2, transparent: true, opacity: 0.42, envMapIntensity: 2.6, flatShading: true, side: T.DoubleSide, depthWrite: false });
      c.hazeWarm = new T.SpriteMaterial({ map: c.soft, color: 0xe8b866, transparent: true, opacity: 0.28, depthWrite: false });
      c.hazeCool = new T.SpriteMaterial({ map: c.soft, color: 0x6ad0e4, transparent: true, opacity: 0.2, depthWrite: false });
      c.dustMat = new T.PointsMaterial({ size: 14, map: c.dot, color: 0xffe2a0, transparent: true, opacity: 0.55, depthWrite: false, sizeAttenuation: true, blending: T.AdditiveBlending });
      c.sparkMat = new T.PointsMaterial({ size: 26, map: c.dot, vertexColors: true, transparent: true, opacity: 1, depthWrite: false, sizeAttenuation: true, blending: T.AdditiveBlending });
      c.crackLine = new T.LineBasicMaterial({ vertexColors: true, fog: false, transparent: true, opacity: 0.9, blending: T.AdditiveBlending, depthWrite: false });
      c.crackFill = new T.MeshBasicMaterial({ vertexColors: true, fog: false, transparent: true, opacity: 0.5, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide });
      c.gearGeos = [gearGeo(12, 4, BRASS), gearGeo(18, 5, BRASS2), gearGeo(26, 6, BRASS)];
      c.shardG = shardGeo(prng(777));
      cache = c; return c;
    }

    function makeIsland(c) {
      return function (THREE_, rnd, size) {
        var g = new T.Group(), b = new Builder(), i;
        var ico = new T.IcosahedronGeometry(1, 1), pa = ico.attributes.position;
        for (i = 0; i < pa.count; i++) {
          var x = pa.getX(i), y = pa.getY(i), z = pa.getZ(i), d = 0.85 + rnd() * 0.3;
          pa.setXYZ(i, x * size * d, y > 0 ? y * size * 0.06 : y * size * 0.5 * d, z * size * d);
        }
        ico.computeVertexNormals();
        b.addGeo(ico, _m.identity(), [0.5, 0.42, 0.32]); ico.dispose();
        part(b, gcone(8), 0, -size * 0.5 - size * 0.3, 0, size * 0.4, size * 0.6, size * 0.4, [0.32, 0.26, 0.2], Math.PI, rnd() * TAU, 0);
        part(b, gcyl(10), 0, size * 0.015, 0, size * 0.78, size * 0.05, size * 0.78, MARB, 0, rnd() * TAU, 0);
        var r = rnd();
        if (r < 0.4) { var tg = new T.TorusGeometry(size * 0.8, size * 0.018, 3, 16); _e.set(Math.PI / 2, 0, 0); _q.setFromEuler(_e); _m.compose(_p.set(0, size * 0.045, 0), _q, _s.set(1, 1, 1)); b.addGeo(tg, _m, BRASS); tg.dispose(); }
        else if (r < 0.7) { var k; for (k = 0; k < 2; k++) part(b, gbox(), (rnd() - 0.5) * size * 0.5, size * 0.16, (rnd() - 0.5) * size * 0.5, size * 0.05, size * 0.3, size * 0.05, BRASS2, 0, rnd() * TAU, 0); }
        else { part(b, gbox(), 0, size * 0.1, 0, size * 0.14, size * 0.2, size * 0.14, BRASS2, 0, rnd() * TAU, 0); part(b, gcone(4), 0, size * 0.27, 0, size * 0.12, size * 0.14, size * 0.12, BRASS, 0, rnd() * TAU, 0); }
        g.add(new T.Mesh(b.toGeometry(), c.brassMat));
        return g;
      };
    }
    function makeCloud(c) {
      return function (THREE_, rnd) {
        var g = new T.Group(), n = 4 + ((rnd() * 3) | 0), i;
        for (i = 0; i < n; i++) {
          var sp = new T.Sprite(rnd() < 0.7 ? c.hazeWarm : c.hazeCool), s = 700 + rnd() * 1100;
          sp.position.set((rnd() - 0.5) * 1400, (rnd() - 0.5) * 120, (rnd() - 0.5) * 900); sp.scale.set(s, s * 0.42, 1); g.add(sp);
        }
        return g;
      };
    }

    return {
      id: 'chrono', name: 'Chrono Fracture',
      apply: function (ctx) {
        var c = ensure(), rnd = ctx.rnd || Math.random, P = ctx.path || [], i, k;
        var created = [], spinners = [], hands = [];

        call(ctx, 'setSky', [0.04, 0.1, 0.2], [0.66, 0.5, 0.32], [0.95, 0.72, 0.4], 1.6);
        call(ctx, 'setEnv', 1.25);
        call(ctx, 'setLights', { hemi: 0.85, sun: 2.5, sunColor: 0xffd08a, hemiSky: 0x8fc4d6, hemiGround: 0x6a4a22 });
        call(ctx, 'setTone', 1.0, 'aces');
        call(ctx, 'setPost', { bloom: 0.95, bloomThreshold: 0.8, saturation: 1.08, contrast: 1.12, exposure: 1.1, tint: [1.04, 1.0, 0.94], lift: [0.0, 0.01, 0.022], vignette: 0.3, grain: 0.03, aberration: 0.0018, speedBlur: 0.25, rays: 1.1 });
        call(ctx, 'setGodRays', 1.2, [1.0, 0.78, 0.42]);
        call(ctx, 'setHud', { font: "'Georgia','Times New Roman',serif", accent: '#e6b64a', accent2: '#38d6e8', text: '#f6ecd2' });
        call(ctx, 'streakColor', 0xffdc8a);
        if (ctx.fog) { ctx.fog.near = 4500; ctx.fog.far = 20000; }

        call(ctx, 'recolorRamps', [0xffffff], 0.8, 1.1);
        call(ctx, 'setRampMaps', { map: c.ramp.map, normalMap: c.ramp.normal, roughnessMap: c.ramp.rough, normalScale: [1.3, 1.3] });
        call(ctx, 'setRampFx', { macro: 0.2, wear: 0.25, detail: 0.3, scale: 1, wet: 0.08, wetColor: [0.5, 0.72, 0.82], dust: 0.1, clearcoat: 0.9, clearcoatRoughness: 0.07, sheen: 0.2, sheenColor: [1.0, 0.85, 0.5], iridescence: 0.18, anisotropy: 0.45 });
        var rm = ctx.rampMat;
        if (rm) {
          rm.roughness = 1.0; rm.metalness = 0.45; rm.envMapIntensity = 1.3;
          try { rm.emissiveMap = c.emiTex; rm.emissive.setRGB(1, 1, 1); rm.emissiveIntensity = 1.2; rm.needsUpdate = true; } catch (e) {}
        }
        if (ctx.slabMat) { try { ctx.slabMat.color.setHex(0x5a4220); ctx.slabMat.roughness = 0.4; ctx.slabMat.metalness = 0.85; } catch (e) {} }
        call(ctx, 'rimColor', 0x38e0ff);
        call(ctx, 'replaceIslands', makeIsland(c));
        call(ctx, 'replaceClouds', makeCloud(c));

        /* ---------------- hero scenery ---------------- */
        var B = new Builder(), GB = new Builder();
        var gearInst = [[], [], []];
        var shardSpots = [];
        function spot(idx, off) {
          var pt = P[idx], r = pt.r;
          return { x: pt.p[0] + r[0] * off, y: pt.p[1] + r[1] * off, z: pt.p[2] + r[2] * off, cx: pt.p[0], cy: pt.p[1], cz: pt.p[2] };
        }
        function platform(px, py, pz, r) {
          part(B, gcyl(8), px, py - r * 0.15, pz, r, r * 0.3, r, [0.5, 0.42, 0.32], 0, rnd() * TAU, 0);
          part(B, gcone(8), px, py - r * 0.3 - r * 0.4, pz, r * 0.7, r * 0.8, r * 0.7, [0.32, 0.26, 0.2], Math.PI, rnd() * TAU, 0);
          part(B, gcyl(10), px, py + r * 0.02, pz, r * 0.9, r * 0.04, r * 0.9, MARB, 0, rnd() * TAU, 0);
        }
        var kinds = ['ring', 'gears', 'tower', 'ring', 'shards', 'gears', 'ring', 'tower', 'shards'], kc = 0, ringN = 0;
        for (i = 4; i < P.length - 2; i += 9) {
          var side = rnd() < 0.5 ? -1 : 1, sp = spot(i, side * (2100 + rnd() * 2400)), by = sp.y + 700 + rnd() * 2200, kind = kinds[kc++ % kinds.length];
          if (kind === 'ring' && ringN < 7) {
            ringN++;
            var R = 800 + rnd() * 1100, bodies = ringBodies(R), grp = new T.Group(), spin = new T.Group();
            var bm = new T.Mesh(bodies.brass.toGeometry(), c.brassMat), gm = new T.Mesh(bodies.glow.toGeometry(), c.glowMat);
            bm.frustumCulled = false; gm.frustumCulled = false; spin.add(bm); spin.add(gm); grp.add(spin);
            var hh = new T.Mesh(handGeo(R * 0.52, R * 0.05), c.brassMat), hm = new T.Mesh(handGeo(R * 0.74, R * 0.032), c.brassMat);
            hh.frustumCulled = false; hm.frustumCulled = false; grp.add(hh); grp.add(hm);
            grp.position.set(sp.x, by + R * 0.4, sp.z); grp.lookAt(sp.cx, by + R * 0.4 + (rnd() - 0.5) * 900, sp.cz);
            grp.rotateY((rnd() - 0.5) * 0.9); grp.rotateX((rnd() - 0.5) * 0.35);
            created.push(bm, gm, hh, hm); call(ctx, 'add', grp);
            spinners.push({ o: spin, s: (rnd() < 0.5 ? -1 : 1) * (0.03 + rnd() * 0.05), ph: rnd() * TAU });
            hands.push({ hh: hh, hm: hm, s: 0.05 + rnd() * 0.06, ph: rnd() * TAU });
            shardSpots.push([sp.x, by + R * 0.4, sp.z, R * 1.3]);
          } else if (kind === 'gears' || kind === 'ring') {
            var gR = 450 + rnd() * 650, gy = by + gR * 0.4;
            _e.set(0, Math.atan2(sp.cx - sp.x, sp.cz - sp.z) + (rnd() - 0.5) * 0.6, 0); _q.setFromEuler(_e);
            var qx = _q.x, qy = _q.y, qz = _q.z, qw = _q.w, spd = 0.12 + rnd() * 0.14, dirv = rnd() < 0.5 ? -1 : 1;
            var ox = Math.cos(_e.y), oz = -Math.sin(_e.y);
            var rs = [gR, gR * 0.58, gR * 0.42], vs = [1, 0, 0], gx = [0, gR * 1.55, gR * 0.38], gyo = [0, gR * 0.05, -gR * 1.34];
            for (k = 0; k < 3; k++) {
              gearInst[(k + (rnd() * 3 | 0)) % 3 === k ? k : k].push({ x: sp.x + ox * gx[k], y: gy + gyo[k], z: sp.z + oz * gx[k], q: [qx, qy, qz, qw], s: rs[k], sp: dirv * spd * gR / rs[k] * (k & 1 ? -1 : 1), ph: rnd() * TAU });
            }
            platform(sp.x, gy - gR * 1.5, sp.z, gR * 0.9);
            shardSpots.push([sp.x, gy, sp.z, gR * 1.6]);
          } else if (kind === 'tower') {
            var H = 1800 + rnd() * 1900, tw = H * 0.075, ty = by, k2;
            platform(sp.x, ty, sp.z, H * 0.32);
            var yaw = rnd() * TAU, tb = new Builder(), tg = new Builder();
            part(tb, gbox(), 0, H * 0.3, 0, tw * 2, H * 0.6, tw * 2, BRASS2);
            part(tb, gbox(), 0, H * 0.62, 0, tw * 2.5, H * 0.04, tw * 2.5, BRASS);
            part(tb, gbox(), 0, H * 0.76, 0, tw * 2.3, H * 0.24, tw * 2.3, MARB);
            part(tb, gbox(), 0, H * 0.89, 0, tw * 2.7, H * 0.03, tw * 2.7, BRASS);
            part(tb, gcone(4), 0, H * 1.02, 0, tw * 2.2, H * 0.22, tw * 2.2, BRASS, 0, Math.PI / 4, 0);
            for (k2 = 0; k2 < 4; k2++) {
              var fa = k2 * Math.PI / 2, fx = Math.sin(fa) * tw * 1.18, fz = Math.cos(fa) * tw * 1.18;
              var tr = new T.TorusGeometry(tw * 0.8, tw * 0.06, 4, 20); _e.set(0, fa, 0); _q.setFromEuler(_e); _m.compose(_p.set(fx, H * 0.76, fz), _q, _s.set(1, 1, 1)); tb.addGeo(tr, _m, BRASS); tr.dispose();
              var gd = new T.CircleGeometry(tw * 0.72, 10); _m.compose(_p.set(fx * 1.01, H * 0.76, fz * 1.01), _q, _s.set(1, 1, 1)); tg.addGeo(gd, _m, [2.0, 1.45, 0.65]); gd.dispose();
            }
            _e.set(0, yaw, 0); _q.setFromEuler(_e); _m.compose(_p.set(sp.x, ty, sp.z), _q, _s.set(1, 1, 1));
            B.append(tb, _m); GB.append(tg, _m);
            shardSpots.push([sp.x, ty + H * 0.5, sp.z, H * 0.5]);
          } else {
            shardSpots.push([sp.x, by, sp.z, 900 + rnd() * 600]); shardSpots.push([sp.x, by + 400, sp.z, 700]);
          }
        }
        if (B.p.length) { var sm = new T.Mesh(B.toGeometry(), c.brassMat); sm.frustumCulled = false; created.push(sm); call(ctx, 'add', sm); }
        if (GB.p.length) { var gmm = new T.Mesh(GB.toGeometry(), c.glowMat); gmm.frustumCulled = false; created.push(gmm); call(ctx, 'add', gmm); }

        /* gears (instanced, spinning around their local z axis) */
        var gearMeshes = [];
        for (k = 0; k < 3; k++) {
          if (!gearInst[k].length) continue;
          var im = new T.InstancedMesh(c.gearGeos[k], c.brassMat, gearInst[k].length); im.frustumCulled = false;
          im.instanceMatrix.setUsage(T.DynamicDrawUsage);
          created.push(im); call(ctx, 'add', im); gearMeshes.push({ im: im, d: gearInst[k] });
        }

        /* frozen glass shards (instanced, slow tumble + bob) */
        var shN = 0, sh, shards = [];
        for (i = 0; i < shardSpots.length; i++) shN += 12;
        if (shN > 300) shN = 300;
        if (shN > 0) {
          var si = new T.InstancedMesh(c.shardG, c.glassMat, shN), colr = new T.Color();
          si.frustumCulled = false; si.instanceMatrix.setUsage(T.DynamicDrawUsage);
          for (i = 0; i < shN; i++) {
            sh = shardSpots[i % shardSpots.length]; var rad = sh[3] * (0.4 + rnd() * 1.1), an = rnd() * TAU;
            shards.push({ x: sh[0] + Math.cos(an) * rad, y: sh[1] + (rnd() - 0.5) * rad * 0.9, z: sh[2] + Math.sin(an) * rad, s: 40 + rnd() * rnd() * 220, ax: rnd() - 0.5, ay: rnd() - 0.5, az: rnd() - 0.5, sp: 0.03 + rnd() * 0.1, ph: rnd() * TAU });
            var hue = rnd(); if (hue < 0.55) colr.setRGB(0.55, 0.9, 1.0); else if (hue < 0.85) colr.setRGB(1.0, 0.8, 0.45); else colr.setRGB(1, 1, 1);
            si.setColorAt(i, colr);
            var sd = shards[i], al = Math.sqrt(sd.ax * sd.ax + sd.ay * sd.ay + sd.az * sd.az) || 1; sd.ax /= al; sd.ay /= al; sd.az /= al;
          }
          created.push(si); call(ctx, 'add', si);
        }

        /* cracked sky dome */
        var cam = ctx.camera, CR = 9000, cpos = [], ccol = [], fpos = [], fcol = [], cr = prng(4242);
        function dome(el, az, out) { var ce = Math.cos(el); out[0] = Math.sin(az) * ce * CR; out[1] = Math.sin(el) * CR; out[2] = Math.cos(az) * ce * CR; return out; }
        var tmpA = [0, 0, 0], tmpB = [0, 0, 0], tmpC = [0, 0, 0];
        function crack(el, az, dirA, len, depth) {
          var j, e0 = el, a0 = az, step, da = dirA;
          for (j = 0; j < len; j++) {
            step = 0.03 + cr() * 0.05; da += (cr() - 0.5) * 1.3;
            var e1 = clamp(e0 + Math.sin(da) * step, 0.04, 1.5), a1 = a0 + Math.cos(da) * step / Math.max(0.3, Math.cos(e0));
            dome(e0, a0, tmpA); dome(e1, a1, tmpB);
            var f = 1 - j / len, amb = cr() < 0.3;
            var col = amb ? [1.6, 1.05, 0.4] : [0.3 + 0.2 * f, 1.2 * f + 0.3, 1.6 * f + 0.4];
            cpos.push(tmpA[0], tmpA[1], tmpA[2], tmpB[0], tmpB[1], tmpB[2]); ccol.push(col[0], col[1], col[2], col[0] * 0.8, col[1] * 0.8, col[2] * 0.8);
            if (cr() < 0.2 && j > 0) {
              dome(e1 + (cr() - 0.5) * 0.06, a1 + (cr() - 0.5) * 0.06, tmpC);
              fpos.push(tmpA[0], tmpA[1], tmpA[2], tmpB[0], tmpB[1], tmpB[2], tmpC[0], tmpC[1], tmpC[2]);
              var fc = amb ? [0.34, 0.2, 0.06] : [0.05, 0.22, 0.3];
              for (var z = 0; z < 3; z++) fcol.push(fc[0], fc[1], fc[2]);
            }
            if (depth < 2 && cr() < 0.22) crack(e1, a1, da + (cr() < 0.5 ? 1 : -1) * (0.6 + cr() * 0.8), 3 + ((cr() * 4) | 0), depth + 1);
            e0 = e1; a0 = a1;
          }
        }
        for (i = 0; i < 26; i++) crack(0.12 + cr() * 1.2, cr() * TAU, cr() * TAU, 6 + ((cr() * 8) | 0), 0);
        var skyG = new T.Group(); skyG.frustumCulled = false;
        var lg = new T.BufferGeometry(); lg.setAttribute('position', new T.Float32BufferAttribute(cpos, 3)); lg.setAttribute('color', new T.Float32BufferAttribute(ccol, 3));
        var ls = new T.LineSegments(lg, c.crackLine); ls.frustumCulled = false; ls.renderOrder = -5; skyG.add(ls);
        if (fpos.length) {
          var fg = new T.BufferGeometry(); fg.setAttribute('position', new T.Float32BufferAttribute(fpos, 3)); fg.setAttribute('color', new T.Float32BufferAttribute(fcol, 3));
          var fm = new T.Mesh(fg, c.crackFill); fm.frustumCulled = false; fm.renderOrder = -6; skyG.add(fm); created.push(fm);
        }
        created.push(ls); call(ctx, 'add', skyG);

        /* ---------------- real CC0 ruins (Kenney Nature Kit stone pieces) as floating ruin islands via NatureKit ---------------- */
        var CNAT = window.NatureKit && window.NaturePacks && NaturePacks.chrono, C2NAT = window.NatureKit && window.NaturePacks && NaturePacks.chrono2, nat = null;
        if (CNAT || C2NAT) {
          var CP = { stone: 0xdcd2bc, stoneDark: 0x8a7558, dirt: 0x6b4f2a, dirtDark: 0x3f2d18, grass: 0x8c8f5a, _defaultMat: 0xcdbf9e }, NITEMS = [];
          if (CNAT) NITEMS.push({ pack: 'chrono', palette: CP, palKey: 'chrono', tint: 0xffe6b8,
              ids: ['chrono_column', 'chrono_obelisk', 'chrono_head', 'chrono_tower', 'chrono_arch'],
              n: 150, h: [1000, 2200], lat: [3500, 11000], bias: 1.3, spread: 800, tilt: .04, jitter: .25, sway: 0,
              y: function (x, z, pt) { var hs = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return pt.p[1] + 450 + (hs - Math.floor(hs)) * 1300; } });
          /* frozen castle fragments (Kenney Castle Kit, CC0, textured): far out, sandstone/brass tint, few instances */
          if (C2NAT) NITEMS.push({ pack: 'chrono2', tint: 0xf0d8a4,
              ids: ['chrono2_keep', 'chrono2_wall', 'chrono2_gate', 'chrono2_bridge'],
              n: 36, h: [800, 1400], lat: [4500, 11000], bias: 1.2, spread: 900, tilt: .05, jitter: .08, sway: 0,
              y: function (x, z, pt) { var hs = Math.sin(x * 7.233 + z * 31.719) * 24634.6337; return pt.p[1] + 900 + (hs - Math.floor(hs)) * 1000; } });
          nat = NatureKit.scatter(ctx, { path: P, seed: 9001, chunks: 6, far: 17000, items: NITEMS });
        }

        /* ambient: dust motes (hanging) + rewind sparkles (spiral backward) */
        var SX = 2600, SY = 1500, SZ = 2600;
        function mkPts(n, mat, sd, colored) {
          var rr = prng(sd), pos = new Float32Array(n * 3), vel = new Float32Array(n * 3), ph = new Float32Array(n), col = colored ? new Float32Array(n * 3) : null, j;
          for (j = 0; j < n; j++) {
            pos[j * 3] = (rr() - 0.5) * 2 * SX; pos[j * 3 + 1] = (rr() - 0.5) * 2 * SY; pos[j * 3 + 2] = (rr() - 0.5) * 2 * SZ;
            vel[j * 3] = (rr() - 0.5) * 30; vel[j * 3 + 1] = (rr() - 0.5) * 20; vel[j * 3 + 2] = (rr() - 0.5) * 30; ph[j] = rr() * TAU;
            if (col) { var w = rr(); if (w < 0.6) { col[j * 3] = 0.5; col[j * 3 + 1] = 1.8; col[j * 3 + 2] = 2.4; } else { col[j * 3] = 2.4; col[j * 3 + 1] = 1.6; col[j * 3 + 2] = 0.6; } }
          }
          var geo = new T.BufferGeometry(); geo.setAttribute('position', new T.BufferAttribute(pos, 3)); if (col) geo.setAttribute('color', new T.BufferAttribute(col, 3));
          var pts = new T.Points(geo, mat); pts.frustumCulled = false; created.push(pts); call(ctx, 'add', pts);
          return { pts: pts, pos: pos, vel: vel, ph: ph, n: n };
        }
        var dust = mkPts(650, c.dustMat, 301, false), spark = mkPts(240, c.sparkMat, 302, true);
        var bdir = (P.length > 4 && P[2]) ? P[2].f : [0, 0, -1];
        function wrapAxis(v, half) { return v > half ? v - 2 * half : v < -half ? v + 2 * half : v; }
        var tmpO = new T.Object3D();
        call(ctx, 'addAnimated', function (t, dt) {
          dt = Math.min(dt || 0.016, 0.05);
          var cx = cam ? cam.position.x : 0, cy = cam ? cam.position.y : 0, cz = cam ? cam.position.z : 0, j, p, ph2, pa, vl, g, d;
          skyG.position.set(cx, cy, cz); skyG.rotation.y = t * 0.004;
          if (nat) nat.update(cam, t);
          for (j = 0; j < spinners.length; j++) { spinners[j].o.rotation.z = spinners[j].ph + t * spinners[j].s; }
          for (j = 0; j < hands.length; j++) { var hd = hands[j]; hd.hm.rotation.z = -(hd.ph + t * hd.s * 6); hd.hh.rotation.z = -(hd.ph * 0.7 + t * hd.s * 0.5); }
          for (k = 0; k < gearMeshes.length; k++) {
            var gm2 = gearMeshes[k], dl = gm2.d;
            for (j = 0; j < dl.length; j++) {
              d = dl[j]; _q.set(d.q[0], d.q[1], d.q[2], d.q[3]); _q2.setFromAxisAngle(_zax, d.ph + t * d.sp); _q.multiply(_q2);
              _m.compose(_p.set(d.x, d.y, d.z), _q, _s.set(d.s, d.s, d.s)); gm2.im.setMatrixAt(j, _m);
            }
            gm2.im.instanceMatrix.needsUpdate = true;
          }
          if (si) {
            for (j = 0; j < shards.length; j++) {
              var s2 = shards[j]; _ax.set(s2.ax, s2.ay, s2.az); _q.setFromAxisAngle(_ax, s2.ph + t * s2.sp);
              _m.compose(_p.set(s2.x, s2.y + Math.sin(t * 0.3 + s2.ph) * 12, s2.z), _q, _s.set(s2.s, s2.s, s2.s)); si.setMatrixAt(j, _m);
            }
            si.instanceMatrix.needsUpdate = true;
          }
          for (g = 0; g < 2; g++) {
            p = g ? spark : dust; pa = p.pos; vl = p.vel; ph2 = p.ph;
            for (j = 0; j < p.n; j++) {
              if (g) {
                var sw = t * 0.8 + ph2[j];
                pa[j * 3] = wrapAxis(pa[j * 3] - bdir[0] * 90 * dt + Math.cos(sw) * 70 * dt, SX);
                pa[j * 3 + 1] = wrapAxis(pa[j * 3 + 1] + (40 + 30 * Math.sin(sw * 0.7)) * dt, SY);
                pa[j * 3 + 2] = wrapAxis(pa[j * 3 + 2] - bdir[2] * 90 * dt + Math.sin(sw) * 70 * dt, SZ);
              } else {
                pa[j * 3] = wrapAxis(pa[j * 3] + (vl[j * 3] + Math.sin(t * 0.4 + ph2[j]) * 8) * dt, SX);
                pa[j * 3 + 1] = wrapAxis(pa[j * 3 + 1] + (vl[j * 3 + 1] + Math.cos(t * 0.3 + ph2[j]) * 6) * dt, SY);
                pa[j * 3 + 2] = wrapAxis(pa[j * 3 + 2] + vl[j * 3 + 2] * dt, SZ);
              }
            }
            p.pts.position.set(cx, cy, cz); p.pts.geometry.attributes.position.needsUpdate = true;
          }
        });

        return function () {
          if (nat) { nat.dispose(); nat = null; }
          created.forEach(function (o) { try { if (o.geometry && o.geometry !== c.shardG && c.gearGeos.indexOf(o.geometry) < 0) o.geometry.dispose(); } catch (e) {} });
          if (cache) {
            ['emiTex', 'propMap', 'propNormal', 'dot', 'soft'].forEach(function (n) { try { cache[n].dispose(); } catch (e) {} });
            ['brassMat', 'glowMat', 'glassMat', 'hazeWarm', 'hazeCool', 'dustMat', 'sparkMat', 'crackLine', 'crackFill'].forEach(function (n) { try { cache[n].dispose(); } catch (e) {} });
            cache.gearGeos.forEach(function (g2) { try { g2.dispose(); } catch (e) {} });
            try { cache.shardG.dispose(); } catch (e) {}
            cache = null;
          }
          for (var n in G) { try { G[n].dispose(); } catch (e) {} } G = {};
        };
      }
    };
  }

  (window.ThemePack = window.ThemePack || []).push(chronoTheme());
})();
