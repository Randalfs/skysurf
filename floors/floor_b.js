/* floor_b.js - close-up floor detail packs: rocketleague, csgo, minecraft, synthwave.
 * Classic script. Registers window.FloorTex[themeId] = function () -> {detail, detailNormal, tint, scale, strength}.
 * Shapes are drawn on 512x512 canvases with every feature wrapped at +/-512 so the result tiles seamlessly.
 */
(function () {
  'use strict';
  var S = 512;
  var win = window;
  win.FloorTex = win.FloorTex || {};

  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // Calls fn(dx,dy) for every copy of a feature (centre cx,cy, radius r) that touches the tile.
  function wrap(cx, cy, r, fn) {
    var ox = [0], oy = [0];
    if (cx - r < 0) ox.push(S);
    if (cx + r > S) ox.push(-S);
    if (cy - r < 0) oy.push(S);
    if (cy + r > S) oy.push(-S);
    for (var a = 0; a < ox.length; a++) for (var b = 0; b < oy.length; b++) fn(ox[a], oy[b]);
  }

  function seg(c, x1, y1, x2, y2, w, a) {
    var cx = (x1 + x2) / 2, cy = (y1 + y2) / 2, r = Math.hypot(x2 - x1, y2 - y1) / 2 + w + 1;
    wrap(cx, cy, r, function (p, q) {
      c.globalAlpha = a; c.strokeStyle = '#fff'; c.lineWidth = w; c.lineCap = 'round';
      c.beginPath(); c.moveTo(x1 + p, y1 + q); c.lineTo(x2 + p, y2 + q); c.stroke();
    });
  }

  function dot(c, x, y, r, a) {
    wrap(x, y, r + 1, function (p, q) {
      c.globalAlpha = a; c.fillStyle = '#fff';
      c.beginPath(); c.arc(x + p, y + q, r, 0, 6.2832); c.fill();
    });
  }

  function sq(c, x, y, s, a) {
    wrap(x, y, s + 1, function (p, q) {
      c.globalAlpha = a; c.fillStyle = '#fff'; c.fillRect(x + p, y + q, s, s);
    });
  }

  function blobPts(cx, cy, r, R) {
    var n = 7 + Math.floor(R() * 4), pts = [], i;
    for (i = 0; i < n; i++) {
      var t = i / n * 6.2832 + R() * 0.3, rr = r * (0.6 + 0.5 * R());
      pts.push([cx + Math.cos(t) * rr, cy + Math.sin(t) * rr]);
    }
    return pts;
  }

  function poly(c, pts, a, cx, cy, r, sc) {
    sc = sc || 1;
    wrap(cx, cy, r, function (p, q) {
      c.globalAlpha = a; c.fillStyle = '#fff'; c.beginPath();
      c.moveTo(cx + (pts[0][0] - cx) * sc + p, cy + (pts[0][1] - cy) * sc + q);
      for (var i = 1; i < pts.length; i++) c.lineTo(cx + (pts[i][0] - cx) * sc + p, cy + (pts[i][1] - cy) * sc + q);
      c.closePath(); c.fill();
    });
  }

  // Tileable value noise (periods divide 512). Adds amp*(n-0.5) to acc.
  function vnoise(R, period, amp, acc) {
    var p = period, lat = new Float32Array(p * p), i, x, y;
    for (i = 0; i < p * p; i++) lat[i] = R();
    var cell = S / p;
    for (y = 0; y < S; y++) {
      var fy = y / cell, y0 = Math.floor(fy), ty = fy - y0, sy = ty * ty * (3 - 2 * ty);
      var r0 = (y0 % p) * p, r1 = ((y0 + 1) % p) * p;
      for (x = 0; x < S; x++) {
        var fx = x / cell, x0 = Math.floor(fx), tx = fx - x0, sx = tx * tx * (3 - 2 * tx);
        var c0 = x0 % p, c1 = (x0 + 1) % p;
        var a = lat[r0 + c0] + (lat[r0 + c1] - lat[r0 + c0]) * sx;
        var b = lat[r1 + c0] + (lat[r1 + c1] - lat[r1 + c0]) * sx;
        acc[y * S + x] += amp * (a + (b - a) * sy - 0.5);
      }
    }
  }

  function mkCanvas() {
    var c = document.createElement('canvas');
    c.width = S; c.height = S;
    var x = c.getContext('2d');
    x.globalAlpha = 1;
    x.fillStyle = '#000'; x.fillRect(0, 0, S, S);
    return { c: c, x: x };
  }

  // Red channel of a mask canvas (white-on-black drawing) as 0..1.
  function readMask(cv) {
    var d = cv.x.getImageData(0, 0, S, S).data, out = new Float32Array(S * S), i;
    for (i = 0; i < S * S; i++) out[i] = d[i * 4] / 255;
    return out;
  }

  function build(o) {
    var R = rng(o.seed), acc = new Float32Array(S * S), i;
    for (i = 0; i < acc.length; i++) acc[i] = 0.5;
    if (o.base) o.base(acc, R);
    if (o.noise) for (i = 0; i < o.noise.length; i++) vnoise(R, o.noise[i][0], o.noise[i][1], acc);
    if (o.grain) for (i = 0; i < acc.length; i++) acc[i] += (R() - 0.5) * o.grain;

    var dk = mkCanvas(), lt = mkCanvas();
    o.paint(dk.x, lt.x, R);
    var dm = readMask(dk), lm = readMask(lt);
    for (i = 0; i < acc.length; i++) {
      var v = acc[i] - dm[i] * o.dark + lm[i] * o.light;
      acc[i] = v < 0 ? 0 : (v > 1 ? 1 : v);
    }

    // Grayscale detail overlay (0.5 = neutral).
    var dc = mkCanvas(), nc = mkCanvas();
    var di = dc.x.createImageData(S, S), nd = nc.x.createImageData(S, S);
    for (i = 0; i < acc.length; i++) {
      var g = Math.round(acc[i] * 255), o4 = i * 4;
      di.data[o4] = g; di.data[o4 + 1] = g; di.data[o4 + 2] = g; di.data[o4 + 3] = 255;
    }
    dc.x.putImageData(di, 0, 0);

    // Normal map from the height (Sobel with wrap, strength ~3).
    var K = 3 / 8, y, x;
    for (y = 0; y < S; y++) {
      var ym = ((y + S - 1) & (S - 1)) * S, yp = ((y + 1) & (S - 1)) * S, yy = y * S;
      for (x = 0; x < S; x++) {
        var xm = (x + S - 1) & (S - 1), xp = (x + 1) & (S - 1);
        var gx = (acc[ym + xp] + 2 * acc[yy + xp] + acc[yp + xp]) - (acc[ym + xm] + 2 * acc[yy + xm] + acc[yp + xm]);
        var gy = (acc[yp + xm] + 2 * acc[yp + x] + acc[yp + xp]) - (acc[ym + xm] + 2 * acc[ym + x] + acc[ym + xp]);
        var nx = -gx * K, ny = -gy * K, len = Math.sqrt(nx * nx + ny * ny + 1);
        var q4 = (yy + x) * 4;
        nd.data[q4] = (nx / len * 0.5 + 0.5) * 255;
        nd.data[q4 + 1] = (ny / len * 0.5 + 0.5) * 255;
        nd.data[q4 + 2] = (0.5 / len + 0.5) * 255;
        nd.data[q4 + 3] = 255;
      }
    }
    nc.x.putImageData(nd, 0, 0);

    function tex(cv) {
      var t = new THREE.CanvasTexture(cv.c);
      t.wrapS = THREE.RepeatWrapping;
      t.wrapT = THREE.RepeatWrapping;
      if (o.nearest) t.magFilter = THREE.NearestFilter;
      return t;
    }
    return {
      detail: tex(dc),
      detailNormal: tex(nc),
      tint: o.tint,
      scale: o.scale,
      strength: o.strength
    };
  }

  // ---- rocketleague: stadium turf-plastic composite, fine honeycomb, tyre scuffs, scratches
  function rlPaint(d, l, R) {
    var a = 16, b = 512 / 24; // 16 cols x 16 rows, 1.5*b = 32 row pitch
    var i, j, k, n, x, y, t, ang, len, sx, sy, nx2, ny2;
    for (j = 0; j < 16; j++) {
      for (i = 0; i < 16; i++) {
        var cx = i * 32 + ((j & 1) ? 16 : 0), cy = j * 32;
        var pts = [[cx, cy - b], [cx + a, cy - b / 2], [cx + a, cy + b / 2], [cx, cy + b], [cx - a, cy + b / 2], [cx - a, cy - b / 2]];
        for (k = 0; k < 6; k++) {
          var p = pts[k], q = pts[(k + 1) % 6];
          seg(d, p[0], p[1], q[0], q[1], 1.2, 0.22);
        }
      }
    }
    for (n = 0; n < 14; n++) {
      sx = R() * S; sy = R() * S; ang = R() * 6.2832;
      len = 60 + R() * 140;
      for (t = 0; t < 8; t++) {
        ang += (R() - 0.5) * 0.5;
        nx2 = sx + Math.cos(ang) * len / 8; ny2 = sy + Math.sin(ang) * len / 8;
        seg(d, sx, sy, nx2, ny2, 14, 0.05);
        seg(d, sx, sy, nx2, ny2, 7, 0.07);
        seg(d, sx, sy, nx2, ny2, 2.5, 0.18);
        sx = nx2; sy = ny2;
      }
    }
    for (n = 0; n < 260; n++) {
      x = R() * S; y = R() * S; ang = R() * 6.2832; len = 12 + R() * 58;
      seg(d, x, y, x + Math.cos(ang) * len, y + Math.sin(ang) * len, 0.7, 0.25 + R() * 0.3);
    }
    for (n = 0; n < 120; n++) {
      x = R() * S; y = R() * S; ang = R() * 6.2832; len = 10 + R() * 40;
      seg(l, x, y, x + Math.cos(ang) * len, y + Math.sin(ang) * len, 0.7, 0.2 + R() * 0.2);
    }
    for (n = 0; n < 1800; n++) dot(d, R() * S, R() * S, 0.6 + R() * 0.8, 0.25 + R() * 0.4);
    for (n = 0; n < 800; n++) dot(l, R() * S, R() * S, 0.5 + R() * 0.6, 0.2 + R() * 0.2);
  }

  // ---- csgo: worn concrete / painted metal ramp, chipped paint, scratches, speckle, panel seams
  function csPaint(d, l, R) {
    var k, s, p, n, cx, cy, r, pts, t;
    for (k = 0; k < 4; k++) {
      p = k * 128;
      for (s = 0; s < 4; s++) {
        if (R() > 0.12) {
          seg(d, s * 128, p, (s + 1) * 128, p, 2.2, 0.5);
          seg(l, s * 128, p + 2.5, (s + 1) * 128, p + 2.5, 1, 0.22);
        }
        if (R() > 0.12) {
          seg(d, p, s * 128, p, (s + 1) * 128, 2.2, 0.5);
          seg(l, p + 2.5, s * 128, p + 2.5, (s + 1) * 128, 1, 0.22);
        }
      }
    }
    for (n = 0; n < 150; n++) {
      cx = R() * S; cy = R() * S; r = 1.5 + R() * R() * 11;
      pts = blobPts(cx, cy, r, R);
      poly(d, pts, 0.3, cx, cy, r * 1.4 + 2, 1.25);
      poly(l, pts, 0.45, cx, cy, r * 1.4 + 2, 1);
    }
    for (n = 0; n < 240; n++) {
      cx = R() * S; cy = R() * S; t = R() * 6.2832; r = 8 + R() * 34;
      seg(l, cx, cy, cx + Math.cos(t) * r, cy + Math.sin(t) * r, 0.8, 0.3 + R() * 0.25);
      seg(d, cx + 1.5, cy + 1.5, cx + 1.5 + Math.cos(t) * r, cy + 1.5 + Math.sin(t) * r, 0.7, 0.2);
    }
    for (n = 0; n < 2800; n++) dot(d, R() * S, R() * S, 0.45 + R() * 0.5, 0.35);
    for (n = 0; n < 1000; n++) dot(l, R() * S, R() * S, 0.4, 0.25);
  }

  // ---- minecraft: crisp square-pixel block variation (no smoothing), stepped cracks, speckles
  function mcBase(acc, R) {
    var g = new Float32Array(32 * 32), h = new Float32Array(64 * 64), i, x, y;
    for (i = 0; i < g.length; i++) g[i] = R();
    for (i = 0; i < h.length; i++) h[i] = R();
    for (y = 0; y < S; y++) {
      for (x = 0; x < S; x++) {
        var v = 0.5 + (g[(y >> 4) * 32 + (x >> 4)] - 0.5) * 0.3 + (h[(y >> 3) * 64 + (x >> 3)] - 0.5) * 0.12;
        acc[y * S + x] = Math.round(v * 6) / 6;
      }
    }
  }

  function mcPaint(d, l, R) {
    var n, k, x, y, dx, dy, steps;
    for (n = 0; n < 22; n++) {
      x = Math.floor(R() * 256) * 2; y = Math.floor(R() * 256) * 2;
      dx = (R() < 0.5 ? 2 : -2); dy = 0;
      if (R() < 0.5) { dy = dx; dx = 0; }
      steps = 20 + Math.floor(R() * 50);
      for (k = 0; k < steps; k++) {
        sq(d, x, y, 2, 0.85);
        if (R() < 0.25) {
          if (dx !== 0) { dx = 0; dy = R() < 0.5 ? 2 : -2; }
          else { dy = 0; dx = R() < 0.5 ? 2 : -2; }
        }
        x += dx; y += dy;
        if (x < 0 || y < 0 || x >= S || y >= S) break;
      }
    }
    for (n = 0; n < 1400; n++) sq(d, Math.floor(R() * 256) * 2, Math.floor(R() * 256) * 2, 2, 0.5);
    for (n = 0; n < 700; n++) sq(l, Math.floor(R() * 256) * 2, Math.floor(R() * 256) * 2, 2, 0.35);
  }

  // ---- synthwave: dark glossy grid-circuit floor, etched lines, micro-dots, dust, light scuffs
  function swPaint(d, l, R) {
    var n, k, x, y, horiz, len, nx, ny, cx, cy, t, r, j, pts;
    for (n = 0; n < 40; n++) {
      x = Math.floor(R() * 16) * 32; y = Math.floor(R() * 16) * 32;
      horiz = R() < 0.5;
      for (k = 0; k < 6; k++) {
        len = 32 * (1 + Math.floor(R() * 3)) * (R() < 0.5 ? -1 : 1);
        nx = horiz ? x + len : x; ny = horiz ? y : y + len;
        if (nx < 0 || ny < 0 || nx > S || ny > S) break;
        seg(l, x, y, nx, ny, 1, 0.2);
        seg(d, x + 1.5, y + 1.5, nx + 1.5, ny + 1.5, 1.5, 0.25);
        x = nx; y = ny; horiz = !horiz;
      }
    }
    for (n = 0; n < 60; n++) {
      cx = R() * S; cy = R() * S; r = 40 + R() * 50;
      pts = blobPts(cx, cy, r, R);
      poly(l, pts, 0.06, cx, cy, r * 1.3 + 2, 1);
    }
    for (n = 0; n < 2000; n++) dot(d, R() * S, R() * S, 0.5, 0.35);
    for (n = 0; n < 1000; n++) dot(l, R() * S, R() * S, 0.5, 0.3);
    for (n = 0; n < 60; n++) {
      cx = R() * S; cy = R() * S;
      for (j = 0; j < 30; j++) {
        t = R() * 6.2832; r = 6 + R() * 8;
        dot(l, cx + Math.cos(t) * r, cy + Math.sin(t) * r, 0.5, 0.12);
      }
    }
    for (n = 0; n < 60; n++) {
      x = R() * S; y = R() * S; t = R() * 6.2832; len = 20 + R() * 40;
      seg(d, x, y, x + Math.cos(t) * len, y + Math.sin(t) * len, 4, 0.12);
      seg(l, x, y, x + Math.cos(t) * len, y + Math.sin(t) * len, 2 + R() * 1, 0.22);
    }
  }

  function reg(id, spec) {
    win.FloorTex[id] = function () { return build(spec); };
  }

  reg('rocketleague', {
    seed: 1101, noise: [[8, 0.06], [64, 0.08], [256, 0.05]], grain: 0.05,
    paint: rlPaint, dark: 0.35, light: 0.16,
    tint: [0.6, 0.64, 0.7], scale: 1.4, strength: 0.9
  });

  reg('csgo', {
    seed: 2202, noise: [[4, 0.12], [16, 0.09], [64, 0.06]], grain: 0.1,
    paint: csPaint, dark: 0.4, light: 0.2,
    tint: [0.72, 0.7, 0.64], scale: 1.0, strength: 1.0
  });

  reg('minecraft', {
    seed: 3303, base: mcBase, noise: [], grain: 0.03, nearest: true,
    paint: mcPaint, dark: 0.4, light: 0.18,
    tint: [0.6, 0.66, 0.6], scale: 1.1, strength: 1.1
  });

  reg('synthwave', {
    seed: 4404, noise: [[8, 0.05], [64, 0.06], [256, 0.03]], grain: 0.03,
    paint: swPaint, dark: 0.3, light: 0.15,
    tint: [0.42, 0.36, 0.6], scale: 1.8, strength: 0.7
  });
})();
