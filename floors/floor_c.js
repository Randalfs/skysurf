/* Close-up floor detail packs, group C: arcane, thunder, overgrowth, chrono.
 * Classic script. Registers window.FloorTex[themeId] = function () { return {detail, detailNormal, tint, scale, strength}; }
 * Every texture is 512x512, seamlessly tileable (features are drawn with wrap-around copies). */
(function () {
  'use strict';
  var N = 512, TAU = Math.PI * 2;
  var FT = (window.FloorTex = window.FloorTex || {});

  // ---------- generic helpers ----------
  function rng(seed) {
    var s = seed >>> 0;
    return function () {
      s = (s + 0x6D2B79F5) >>> 0;
      var t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function pick(R, arr) { return arr[(R() * arr.length) | 0]; }
  function mkCanvas() { var c = document.createElement('canvas'); c.width = N; c.height = N; return c; }
  function g(v, a) {
    v = Math.max(0, Math.min(255, Math.round(v)));
    return a == null ? 'rgb(' + v + ',' + v + ',' + v + ')' : 'rgba(' + v + ',' + v + ',' + v + ',' + a + ')';
  }
  // extra wrap offsets needed for a span [lo, hi]
  function offs(lo, hi) { var o = [0]; if (lo < 0) o.push(N); if (hi > N) o.push(-N); return o; }
  function wrapAt(x, y, r, fn) {
    var ox = offs(x - r, x + r), oy = offs(y - r, y + r);
    for (var i = 0; i < ox.length; i++) for (var j = 0; j < oy.length; j++) fn(x + ox[i], y + oy[j]);
  }
  function bbox(pts) {
    var b = [1e9, 1e9, -1e9, -1e9];
    for (var i = 0; i < pts.length; i++) {
      var p = pts[i];
      if (p[0] < b[0]) b[0] = p[0]; if (p[1] < b[1]) b[1] = p[1];
      if (p[0] > b[2]) b[2] = p[0]; if (p[1] > b[3]) b[3] = p[1];
    }
    return b;
  }
  function polyPath(ctx, pts, dx, dy) {
    ctx.beginPath();
    ctx.moveTo(pts[0][0] + dx, pts[0][1] + dy);
    for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0] + dx, pts[i][1] + dy);
  }
  function poly(ctx, pts, col, lw, a) {
    if (pts.length < 2) return;
    var b = bbox(pts), ox = offs(b[0], b[2]), oy = offs(b[1], b[3]);
    ctx.strokeStyle = g(col); ctx.lineWidth = lw; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.globalAlpha = a == null ? 1 : a;
    for (var i = 0; i < ox.length; i++) for (var j = 0; j < oy.length; j++) { polyPath(ctx, pts, ox[i], oy[j]); ctx.stroke(); }
    ctx.globalAlpha = 1;
  }
  function fillPoly(ctx, pts, col, a, strokeCol) {
    var b = bbox(pts), ox = offs(b[0], b[2]), oy = offs(b[1], b[3]);
    ctx.fillStyle = g(col); ctx.globalAlpha = a == null ? 1 : a;
    for (var i = 0; i < ox.length; i++) for (var j = 0; j < oy.length; j++) {
      polyPath(ctx, pts, ox[i], oy[j]); ctx.closePath(); ctx.fill();
      if (strokeCol != null) { ctx.strokeStyle = g(strokeCol); ctx.lineWidth = 0.8; ctx.stroke(); }
    }
    ctx.globalAlpha = 1;
  }
  function dot(ctx, x, y, rx, ry, rot, col, a) {
    ctx.fillStyle = g(col); ctx.globalAlpha = a == null ? 1 : a;
    wrapAt(x, y, Math.max(rx, ry), function (cx, cy) {
      ctx.beginPath(); ctx.ellipse(cx, cy, rx, ry, rot || 0, 0, TAU); ctx.fill();
    });
    ctx.globalAlpha = 1;
  }
  function blob(ctx, x, y, r, col, a) {
    wrapAt(x, y, r, function (cx, cy) {
      var gr = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
      gr.addColorStop(0, g(col, a)); gr.addColorStop(1, g(col, 0));
      ctx.fillStyle = gr; ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.fill();
    });
  }
  function arcAt(ctx, x, y, r, a0, a1, col, lw, a) {
    ctx.strokeStyle = g(col); ctx.lineWidth = lw; ctx.globalAlpha = a == null ? 1 : a;
    wrapAt(x, y, r, function (cx, cy) { ctx.beginPath(); ctx.arc(cx, cy, r, a0, a1); ctx.stroke(); });
    ctx.globalAlpha = 1;
  }
  function walk(R, x, y, ang, n, step, wob) {
    var p = [[x, y]];
    for (var i = 0; i < n; i++) {
      ang += (R() - 0.5) * wob;
      x += Math.cos(ang) * step; y += Math.sin(ang) * step;
      p.push([x, y]);
    }
    return p;
  }
  // branching crack / root / bolt: returns [{p, w}] segments for the caller to stroke
  function grow(R, x, y, ang, n, step, wob, w, depth, bp, out) {
    out = out || [];
    var p = walk(R, x, y, ang, n, step, wob);
    out.push({ p: p, w: w });
    if (depth > 0) {
      for (var i = 2; i < p.length; i += 2) {
        if (R() < bp) {
          var side = R() < 0.5 ? -1 : 1;
          grow(R, p[i][0], p[i][1], ang + side * (0.5 + R() * 0.9), Math.max(3, (n * 0.6) | 0),
               step * 0.85, wob, Math.max(0.5, w * 0.65), depth - 1, bp * 0.6, out);
        }
      }
    }
    return out;
  }
  function strokeSegs(ctx, segs, col, alMul, wMul) {
    for (var i = 0; i < segs.length; i++) poly(ctx, segs[i].p, col, segs[i].w * (wMul || 1), alMul == null ? 1 : alMul);
  }
  function irregular(R, x, y, r, n) {
    var p = [];
    for (var i = 0; i < n; i++) {
      var th = i * TAU / n, rr = r * (0.6 + R() * 0.6);
      p.push([x + Math.cos(th) * rr, y + Math.sin(th) * rr]);
    }
    return p;
  }
  function star(ctx, x, y, r, col, lw, a) {
    ctx.strokeStyle = g(col); ctx.lineWidth = lw; ctx.globalAlpha = a == null ? 1 : a;
    wrapAt(x, y, r, function (cx, cy) {
      ctx.beginPath();
      for (var k = 0; k < 6; k++) {
        var th = k * Math.PI / 3 + 0.1, ca = Math.cos(th), sa = Math.sin(th);
        var bx = cx + ca * r * 0.5, by = cy + sa * r * 0.5;
        ctx.moveTo(cx, cy); ctx.lineTo(cx + ca * r, cy + sa * r);
        ctx.moveTo(bx, by); ctx.lineTo(bx + Math.cos(th + 0.7) * r * 0.3, by + Math.sin(th + 0.7) * r * 0.3);
        ctx.moveTo(bx, by); ctx.lineTo(bx + Math.cos(th - 0.7) * r * 0.3, by + Math.sin(th - 0.7) * r * 0.3);
      }
      ctx.stroke();
    });
    ctx.globalAlpha = 1;
  }
  function gear(ctx, x, y, r, col, a) {
    ctx.strokeStyle = g(col); ctx.lineWidth = 0.9; ctx.globalAlpha = a == null ? 1 : a;
    wrapAt(x, y, r + 4, function (cx, cy) {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, TAU);
      ctx.moveTo(cx + r * 0.45, cy); ctx.arc(cx, cy, r * 0.45, 0, TAU);
      for (var k = 0; k < 12; k++) {
        var th = k * TAU / 12;
        ctx.moveTo(cx + Math.cos(th) * r, cy + Math.sin(th) * r);
        ctx.lineTo(cx + Math.cos(th) * (r + 4), cy + Math.sin(th) * (r + 4));
      }
      ctx.stroke();
    });
    ctx.globalAlpha = 1;
  }
  // a glowing rune glyph: dim halo under a bright hairline
  function rune(ctx, R, x, y, s) {
    var P = [[0, 0], [1, 0], [0, 1], [1, 1], [0.5, 0], [0.5, 1], [0, 0.5], [1, 0.5], [0, 0.25], [1, 0.75]];
    var n = 3 + ((R() * 3) | 0), segs = [];
    for (var k = 0; k < n; k++) {
      var m = 2 + ((R() * 2) | 0), p = [];
      for (var q = 0; q < m; q++) { var pt = pick(R, P); p.push([x + pt[0] * s, y + pt[1] * s]); }
      segs.push(p);
    }
    for (var a = 0; a < segs.length; a++) poly(ctx, segs[a], 92, 3, 0.5);
    for (var b = 0; b < segs.length; b++) poly(ctx, segs[b], 232, 1, 0.95);
  }
  // block seams for carved / tiled stone: 4 rows of 128px, 512 wraps cleanly
  function seams(ctx, R, dark, lw) {
    var rowH = N / 4;
    for (var r = 0; r < 4; r++) {
      var y0 = r * rowH;
      poly(ctx, [[0, y0], [N, y0]], dark, lw, 1);
      poly(ctx, [[0, y0 + 2], [N, y0 + 2]], 235, 0.8, 0.5);
      var x = 0;
      while (x < N) {
        var w = 56 + Math.floor(R() * 100);
        if (N - x - w < 48) w = N - x;
        x += w;
        if (x < N) poly(ctx, [[x, y0], [x + (R() - 0.5) * 6, y0 + rowH / 2], [x + (R() - 0.5) * 4, y0 + rowH]], dark, lw, 1);
      }
    }
  }

  // ---------- height / normal plumbing ----------
  function hash2(i, j, s) {
    var h = (Math.imul(i, 374761393) + Math.imul(j, 668265263) + Math.imul(s, 1442695041)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }
  // tileable fractal value noise in 0..1 (cells = lattice cells of the first octave per tile)
  function fbm(seed, cells, octaves) {
    var out = new Float32Array(N * N), amp = 1, norm = 0;
    for (var o = 0; o < octaves; o++) {
      var cs = cells << o, cell = N / cs;
      norm += amp;
      // lattice values precomputed once per octave (cs x cs, wrapping)
      var lat = new Float32Array(cs * cs);
      for (var q = 0; q < cs * cs; q++) lat[q] = hash2(q % cs, (q / cs) | 0, seed + o);
      // per-axis index and smoothstep weight tables
      var ix0 = new Int32Array(N), ix1 = new Int32Array(N), wx = new Float32Array(N);
      for (var x0 = 0; x0 < N; x0++) {
        var fx = x0 / cell, i0 = Math.floor(fx), tx = fx - i0;
        ix0[x0] = i0 % cs; ix1[x0] = (i0 + 1) % cs; wx[x0] = tx * tx * (3 - 2 * tx);
      }
      for (var y = 0; y < N; y++) {
        var fy = y / cell, j0 = Math.floor(fy), ty = fy - j0, sy = ty * ty * (3 - 2 * ty);
        var r0 = (j0 % cs) * cs, r1 = ((j0 + 1) % cs) * cs, row = y * N;
        for (var xx = 0; xx < N; xx++) {
          var i = ix0[xx], i1 = ix1[xx], sx = wx[xx];
          var a = lat[r0 + i], b = lat[r0 + i1], c = lat[r1 + i], d = lat[r1 + i1];
          var top = a + (b - a) * sx, bot = c + (d - c) * sx;
          out[row + xx] += (top + (bot - top) * sy) * amp;
        }
      }
      amp *= 0.5;
    }
    for (var k = 0; k < out.length; k++) out[k] /= norm;
    return out;
  }
  function writeField(ctx, arr, amp, bias) {
    var im = ctx.createImageData(N, N), d = im.data;
    for (var i = 0; i < N * N; i++) {
      var v = Math.max(0, Math.min(255, bias + (arr[i] - 0.5) * amp));
      d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v;
      d[i * 4 + 3] = 255;
    }
    ctx.putImageData(im, 0, 0);
  }
  // Sobel normal map from the grayscale height canvas, wrap-around sampling
  function normalFrom(hc, strength) {
    var src = hc.getImageData(0, 0, N, N).data;
    var L = new Float32Array(N * N);
    for (var i = 0; i < N * N; i++) L[i] = src[i * 4] / 255;
    var outCv = mkCanvas(), oc = outCv.getContext('2d');
    var od = oc.createImageData(N, N), d = od.data;
    for (var y = 0; y < N; y++) {
      var ym = ((y - 1) & 511) * N, yp = ((y + 1) & 511) * N, yc = y * N;
      for (var x = 0; x < N; x++) {
        var xm = (x - 1) & 511, xp = (x + 1) & 511;
        var tl = L[ym + xm], t = L[ym + x], tr = L[ym + xp];
        var l = L[yc + xm], r = L[yc + xp];
        var bl = L[yp + xm], b = L[yp + x], br = L[yp + xp];
        var gx = (tr + 2 * r + br) - (tl + 2 * l + bl);
        var gy = (bl + 2 * b + br) - (tl + 2 * t + tr);
        var nx = -gx / 8 * strength, ny = -gy / 8 * strength;
        var inv = 1 / Math.sqrt(nx * nx + ny * ny + 1);
        var o = (yc + x) * 4;
        d[o] = (nx * inv * 0.5 + 0.5) * 255;
        d[o + 1] = (ny * inv * 0.5 + 0.5) * 255;
        d[o + 2] = (inv * 0.5 + 0.5) * 255;
        d[o + 3] = 255;
      }
    }
    oc.putImageData(od, 0, 0);
    return outCv;
  }
  function texFrom(cv) {
    var t = new THREE.CanvasTexture(cv);
    t.wrapS = THREE.RepeatWrapping; t.wrapT = THREE.RepeatWrapping;
    return t;
  }
  function build(T) {
    var seed = T.seed, R = rng(seed);
    var hcv = mkCanvas(), hc = hcv.getContext('2d');
    writeField(hc, fbm(seed, 4, 4), 160, 128);
    T.height(hc, R);
    var dcv = mkCanvas(), dc = dcv.getContext('2d');
    writeField(dc, fbm(seed + 101, 8, 3), 60, 128);
    T.detail(dc, R);
    var ncv = normalFrom(hc, 3);
    return {
      detail: texFrom(dcv),
      detailNormal: texFrom(ncv),
      tint: T.tint,
      scale: T.scale,
      strength: T.strength
    };
  }
  function register(id, T) {
    var cache = null;
    FT[id] = function () {
      if (!cache) cache = build(T);
      return cache;
    };
  }

  // ---------- arcane: carved ancient stone, glowing rune hairlines ----------
  register('arcane', {
    seed: 1101,
    tint: [0.5, 0.42, 0.85],
    scale: 1.2,
    strength: 0.9,
    height: function (ctx, R) {
      seams(ctx, R, 55, 2.5);
      for (var i = 0; i < 8; i++) blob(ctx, R() * N, R() * N, 30 + R() * 40, 150, 0.2);
    },
    detail: function (ctx, R) {
      seams(ctx, R, 85, 1.2);
      for (var v = 0; v < 6; v++) {
        var pts = walk(R, R() * N, R() * N, R() * TAU, 70, 3, 0.35);
        poly(ctx, pts, 205, 1.4, 0.75);
        poly(ctx, pts.map(function (p) { return [p[0] + 1, p[1] + 1]; }), 90, 0.7, 0.5);
      }
      for (var r = 0; r < 28; r++) rune(ctx, R, R() * N, R() * N, 10 + R() * 14);
      for (var c = 0; c < 44; c++) {
        var cx = R() * N, cy = R() * N;
        fillPoly(ctx, irregular(R, cx, cy, 2 + R() * 4, 5 + ((R() * 2) | 0)), 228, 0.9, 70);
      }
      for (var b = 0; b < 30; b++) blob(ctx, R() * N, R() * N, 10 + R() * 22, 90, 0.22);
      for (var s = 0; s < 50; s++) {
        var sx = R() * N, sy = R() * N, sa = R() * TAU, sl = 6 + R() * 12;
        poly(ctx, [[sx, sy], [sx + Math.cos(sa) * sl, sy + Math.sin(sa) * sl]], 215, 0.5, 0.6);
      }
    }
  });

  // ---------- thunder: cracked storm-slate, lightning scorch ----------
  register('thunder', {
    seed: 2202,
    tint: [0.55, 0.6, 0.72],
    scale: 1.1,
    strength: 0.95,
    height: function (ctx, R) {
      for (var i = 0; i < 16; i++) {
        var segs = grow(R, R() * N, R() * N, R() * TAU, 12 + ((R() * 8) | 0), 7, 1.0, 2.6, 2, 0.25);
        strokeSegs(ctx, segs, 30, 0.9, 1);
      }
      for (var p = 0; p < 140; p++) {
        var x = R() * N, y = R() * N, rr = 1.2 + R() * 2.2;
        dot(ctx, x, y + 1.2, rr, rr, 0, 200, 0.35);
        dot(ctx, x, y, rr, rr, 0, 40, 0.5);
      }
    },
    detail: function (ctx, R) {
      for (var i = 0; i < 7; i++) {
        var segs = grow(R, R() * N, R() * N, R() * TAU, 14, 6, 0.9, 1.6, 3, 0.15);
        strokeSegs(ctx, segs, 30, 0.14, 5);
        strokeSegs(ctx, segs, 25, 0.85, 1);
      }
      for (var b = 0; b < 8; b++) blob(ctx, R() * N, R() * N, 18 + R() * 30, 40, 0.2);
      for (var h = 0; h < 70; h++) {
        var hs = grow(R, R() * N, R() * N, R() * TAU, 8, 5, 0.6, 0.5, 1, 0.3);
        strokeSegs(ctx, hs, 55, 0.7, 1);
      }
      for (var p = 0; p < 220; p++) {
        var x = R() * N, y = R() * N, rr = 1 + R() * 1.5;
        dot(ctx, x, y + 1, rr, rr, 0, 215, 0.4);
        dot(ctx, x, y, rr, rr, 0, 45, 0.6);
      }
      for (var f = 0; f < 40; f++) {
        var fx = R() * N, fy = R() * N;
        fillPoly(ctx, irregular(R, fx, fy, 2 + R() * 3, 5), 200, 0.7, 90);
      }
    }
  });

  // ---------- overgrowth: wet mossy rock, roots, lichen, litter ----------
  register('overgrowth', {
    seed: 3303,
    tint: [0.4, 0.5, 0.28],
    scale: 1.0,
    strength: 0.9,
    height: function (ctx, R) {
      for (var i = 0; i < 26; i++) {
        blob(ctx, R() * N, R() * N, 20 + R() * 40, 150, 0.25);
        blob(ctx, R() * N, R() * N, 14 + R() * 20, 60, 0.3);
      }
      for (var r = 0; r < 8; r++) {
        var segs = grow(R, R() * N, R() * N, R() * TAU, 16, 5, 0.6, 4.0, 3, 0.3);
        strokeSegs(ctx, segs, 170, 0.7, 1);
      }
    },
    detail: function (ctx, R) {
      for (var i = 0; i < 38; i++) {
        var x = R() * N, y = R() * N, rad = 14 + R() * 30;
        blob(ctx, x, y, rad, 70, 0.45);
        for (var s = 0; s < 10; s++) {
          var sx = x + (R() - 0.5) * rad, sy = y + (R() - 0.5) * rad;
          dot(ctx, sx, sy, 1.5, 1.5, 0, 150, 0.5);
        }
      }
      for (var r = 0; r < 10; r++) {
        var segs = grow(R, R() * N, R() * N, R() * TAU, 16, 5, 0.6, 3.5, 3, 0.3);
        strokeSegs(ctx, segs, 55, 0.85, 1);
        strokeSegs(ctx, segs, 160, 0.45, 0.3);
      }
      for (var l = 0; l < 24; l++) {
        fillPoly(ctx, irregular(R, R() * N, R() * N, 6 + R() * 12, 9), 190, 0.55, 115);
      }
      for (var m = 0; m < 20; m++) blob(ctx, R() * N, R() * N, 20 + R() * 18, 50, 0.3);
      var litter = [70, 95, 175, 210];
      for (var k = 0; k < 130; k++) {
        dot(ctx, R() * N, R() * N, 2 + R() * 2, 1 + R() * 1.2, R() * TAU, pick(R, litter), 0.7);
      }
      for (var w = 0; w < 6; w++) {
        var wx = R() * N, wy = R() * N, wa = R() * TAU, wl = 40 + R() * 60;
        poly(ctx, [[wx, wy], [wx + Math.cos(wa) * wl, wy + Math.sin(wa) * wl]], 200, 6, 0.12);
      }
    }
  });

  // ---------- chrono: frosted glass-ice, fractures, frost, gears ----------
  register('chrono', {
    seed: 4404,
    tint: [0.72, 0.86, 0.95],
    scale: 1.3,
    strength: 0.8,
    height: function (ctx, R) {
      for (var i = 0; i < 24; i++) star(ctx, R() * N, R() * N, 5 + R() * 8, 240, 0.6, 0.45);
      for (var c = 0; c < 10; c++) {
        var segs = grow(R, R() * N, R() * N, R() * TAU, 8, 9, 0.9, 1.5, 2, 0.3);
        strokeSegs(ctx, segs, 40, 0.8, 1);
      }
    },
    detail: function (ctx, R) {
      for (var i = 0; i < 16; i++) {
        var segs = grow(R, R() * N, R() * N, R() * TAU, 10 + ((R() * 4) | 0), 8, 1.2, 1.4, 2, 0.3);
        strokeSegs(ctx, segs, 235, 0.45, 3);
        strokeSegs(ctx, segs, 40, 0.9, 1);
      }
      for (var s = 0; s < 40; s++) star(ctx, R() * N, R() * N, 4 + R() * 9, 235, 0.6, 0.8);
      for (var b = 0; b < 8; b++) blob(ctx, R() * N, R() * N, 30 + R() * 30, 230, 0.12);
      for (var gI = 0; gI < 6; gI++) gear(ctx, R() * N, R() * N, 14 + R() * 16, 100, 0.55);
      for (var sc = 0; sc < 80; sc++) {
        var x = R() * N, y = R() * N, r = 4 + R() * 14, a0 = R() * TAU, a1 = a0 + 0.4 + R() * 1.2;
        arcAt(ctx, x, y, r, a0, a1, 230, 0.6, 0.5);
        arcAt(ctx, x, y, r, a0, a1, 110, 0.4, 0.3);
      }
    }
  });
})();
