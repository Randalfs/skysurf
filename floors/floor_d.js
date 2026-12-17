/* floor_d.js: close-up floor detail packs for solar, bayou, andes, pantry.
 * Classic script. Registers window.FloorTex[themeId] = generator (lazy).
 * Every texture is a 512x512 seamlessly tileable canvas, neutral grey detail
 * (128 = no change) plus a Sobel normal map built from the same height data. */
(function () {
  'use strict';

  var S = 512;
  var TAU = Math.PI * 2;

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

  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }

  function mkCanvas() {
    var c = document.createElement('canvas');
    c.width = S;
    c.height = S;
    return c;
  }

  function tex(canvas) {
    var t = new THREE.CanvasTexture(canvas);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    return t;
  }

  // Periodic value noise (fbm), added into H with the given weight. Lattice wraps, so it tiles.
  function addNoise(H, R, cells, octaves, gain, weight) {
    var total = 0, o, i, x, y;
    for (o = 0; o < octaves; o++) total += Math.pow(gain, o);
    for (o = 0; o < octaves; o++) {
      var n = cells << o;
      var L = new Float32Array(n * n);
      var a = weight * Math.pow(gain, o) / total;
      var k = n / S;
      for (i = 0; i < L.length; i++) L[i] = R();
      for (y = 0; y < S; y++) {
        var v = y * k, j0 = Math.floor(v), tv = v - j0;
        tv = tv * tv * (3 - 2 * tv);
        var ja = (j0 % n) * n, jb = ((j0 + 1) % n) * n;
        for (x = 0; x < S; x++) {
          var u = x * k, i0 = Math.floor(u), tu = u - i0;
          tu = tu * tu * (3 - 2 * tu);
          var ia = i0 % n, ib = (i0 + 1) % n;
          var a00 = L[ja + ia], a10 = L[ja + ib], a01 = L[jb + ia], a11 = L[jb + ib];
          var top = a00 + (a10 - a00) * tu, bot = a01 + (a11 - a01) * tu;
          H[y * S + x] += a * (top + (bot - top) * tv);
        }
      }
    }
  }

  // Call fn(X, Y) at every wrap offset of (x, y) that could touch the canvas.
  function tiled(r, x, y, fn) {
    for (var oy = -S; oy <= S; oy += S) {
      for (var ox = -S; ox <= S; ox += S) {
        var X = x + ox, Y = y + oy;
        if (X + r < 0 || X - r > S || Y + r < 0 || Y - r > S) continue;
        fn(X, Y);
      }
    }
  }

  function bounds(pts, pad) {
    var minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (var i = 0; i < pts.length; i += 2) {
      if (pts[i] < minX) minX = pts[i];
      if (pts[i] > maxX) maxX = pts[i];
      if (pts[i + 1] < minY) minY = pts[i + 1];
      if (pts[i + 1] > maxY) maxY = pts[i + 1];
    }
    return [minX - pad, minY - pad, maxX + pad, maxY + pad];
  }

  function strokePts(ctx, pts, style, lw) {
    var b = bounds(pts, lw), i;
    ctx.strokeStyle = style;
    ctx.lineWidth = lw;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (var oy = -S; oy <= S; oy += S) {
      for (var ox = -S; ox <= S; ox += S) {
        if (b[2] + ox < 0 || b[0] + ox > S || b[3] + oy < 0 || b[1] + oy > S) continue;
        ctx.beginPath();
        ctx.moveTo(pts[0] + ox, pts[1] + oy);
        for (i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i] + ox, pts[i + 1] + oy);
        ctx.stroke();
      }
    }
  }

  function fillPts(ctx, pts, style) {
    var b = bounds(pts, 0), i;
    ctx.fillStyle = style;
    for (var oy = -S; oy <= S; oy += S) {
      for (var ox = -S; ox <= S; ox += S) {
        if (b[2] + ox < 0 || b[0] + ox > S || b[3] + oy < 0 || b[1] + oy > S) continue;
        ctx.beginPath();
        ctx.moveTo(pts[0] + ox, pts[1] + oy);
        for (i = 2; i < pts.length; i += 2) ctx.lineTo(pts[i] + ox, pts[i + 1] + oy);
        ctx.closePath();
        ctx.fill();
      }
    }
  }

  function dot(ctx, x, y, r, style) {
    tiled(r, x, y, function (X, Y) {
      ctx.fillStyle = style;
      ctx.beginPath();
      ctx.arc(X, Y, r, 0, TAU);
      ctx.fill();
    });
  }

  function blot(ctx, x, y, r, inner, outer) {
    tiled(r, x, y, function (X, Y) {
      var g = ctx.createRadialGradient(X, Y, 0, X, Y, r);
      g.addColorStop(0, inner);
      g.addColorStop(1, outer);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(X, Y, r, 0, TAU);
      ctx.fill();
    });
  }

  // Random walk crack: appends a polyline to out, with occasional branches.
  function walk(R, x, y, ang, steps, len, drift, out, depth) {
    var p = [x, y], a = ang;
    for (var s = 0; s < steps; s++) {
      a += (R() - 0.5) * drift;
      x += Math.cos(a) * len;
      y += Math.sin(a) * len;
      p.push(x, y);
      if (depth < 2 && R() < 0.08) {
        walk(R, x, y, a + (R() < 0.5 ? -1 : 1) * (0.5 + R() * 0.7),
             Math.max(3, steps >> 1), len * 0.8, drift, out, depth + 1);
      }
    }
    out.push(p);
  }

  function normalMap(G) {
    var c = mkCanvas();
    var ctx = c.getContext('2d');
    var img = ctx.createImageData(S, S);
    var out = img.data;
    var h = new Float32Array(S * S);
    var i;
    for (i = 0; i < S * S; i++) h[i] = G[i * 4] / 255;
    var k = 3 / 8; // Sobel sums to 8x the slope, so this gives strength ~3
    for (var y = 0; y < S; y++) {
      var rm = ((y - 1 + S) % S) * S, r0 = y * S, rp = ((y + 1) % S) * S;
      for (var x = 0; x < S; x++) {
        var xm = (x - 1 + S) % S, xp = (x + 1) % S;
        var gx = (h[rm + xp] + 2 * h[r0 + xp] + h[rp + xp]) - (h[rm + xm] + 2 * h[r0 + xm] + h[rp + xm]);
        var gy = (h[rp + xm] + 2 * h[rp + x] + h[rp + xp]) - (h[rm + xm] + 2 * h[rm + x] + h[rm + xp]);
        var nx = -gx * k, ny = -gy * k, nz = 1;
        var il = 1 / Math.sqrt(nx * nx + ny * ny + nz * nz);
        var j = (r0 + x) * 4;
        out[j] = (nx * il * 0.5 + 0.5) * 255;
        out[j + 1] = (ny * il * 0.5 + 0.5) * 255;
        out[j + 2] = (nz * il * 0.5 + 0.5) * 255;
        out[j + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return c;
  }

  // o: { base(H), draw(ctx), contrast, tint, scale, strength }
  function build(o) {
    var c = mkCanvas();
    var ctx = c.getContext('2d');
    var H = new Float32Array(S * S);
    if (o.base) o.base(H);
    var img = ctx.createImageData(S, S);
    var d = img.data;
    for (var i = 0; i < S * S; i++) {
      var v = clamp(Math.round(128 + (H[i] - 0.5) * o.contrast), 0, 255);
      d[i * 4] = v;
      d[i * 4 + 1] = v;
      d[i * 4 + 2] = v;
      d[i * 4 + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    if (o.draw) o.draw(ctx);
    var G = ctx.getImageData(0, 0, S, S).data;
    return {
      detail: tex(c),
      detailNormal: tex(normalMap(G)),
      tint: o.tint.slice(),
      scale: o.scale,
      strength: o.strength
    };
  }

  /* ---------------- solar: sun-baked glassy sand-stone ---------------- */
  function genSolar() {
    var R = rng(1101);
    return build({
      contrast: 70,
      tint: [0.9, 0.78, 0.56],
      scale: 1.6,
      strength: 0.8,
      base: function (H) {
        addNoise(H, R, 8, 4, 0.5, 0.55);   // mottling
        addNoise(H, R, 48, 2, 0.5, 0.45);  // sand grain
      },
      draw: function (ctx) {
        var i, k;
        // wind ripples: long wavy streaks that tile horizontally
        for (i = 0; i < 24; i++) {
          var y0 = R() * S, amp = 1.5 + R() * 3.5;
          var kk = [3, 5, 8, 12, 16][(R() * 5) | 0];
          var ph = R() * TAU;
          var pts = [];
          for (var x = 0; x <= S; x += 8) {
            pts.push(x, y0 + amp * Math.sin(TAU * kk * x / S + ph) +
                        amp * 0.4 * Math.sin(TAU * kk * 2 * x / S + ph * 1.7));
          }
          strokePts(ctx, pts, R() < 0.5 ? 'rgba(40,40,40,0.16)' : 'rgba(255,255,255,0.14)', 1 + R() * 1.5);
        }
        // heat cracks: branching random walks, pale lip then dark line
        for (i = 0; i < 40; i++) {
          var out = [];
          walk(R, R() * S, R() * S, R() * TAU, 20, 4.5, 0.9, out, 0);
          for (k = 0; k < out.length; k++) strokePts(ctx, out[k], 'rgba(255,255,255,0.2)', 2.6);
          for (k = 0; k < out.length; k++) strokePts(ctx, out[k], 'rgba(25,25,25,0.6)', 1.1);
        }
        // glassy fused flecks
        for (i = 0; i < 450; i++) {
          dot(ctx, R() * S, R() * S, 0.8 + R() * 2.2,
              'rgba(255,255,255,' + (0.45 + R() * 0.45).toFixed(2) + ')');
        }
        // soft sheen patches
        for (i = 0; i < 14; i++) {
          blot(ctx, R() * S, R() * S, 30 + R() * 50, 'rgba(255,255,255,0.22)', 'rgba(255,255,255,0)');
        }
        // grit
        for (i = 0; i < 2200; i++) {
          ctx.fillStyle = R() < 0.5 ? 'rgba(30,30,30,0.45)' : 'rgba(255,255,255,0.35)';
          ctx.fillRect((R() * S) | 0, (R() * S) | 0, 1, 1);
        }
      }
    });
  }

  /* ---------------- bayou: weathered dock planks ---------------- */
  function genBayou() {
    var R = rng(2202);
    var PH = 64;
    var tones = [];
    var p, i, k, x;
    for (i = 0; i < 8; i++) tones.push((R() - 0.5) * 0.18);
    return build({
      contrast: 80,
      tint: [0.42, 0.4, 0.35],
      scale: 1.0,
      strength: 0.9,
      base: function (H) {
        addNoise(H, R, 6, 4, 0.5, 0.7);    // weathering
        addNoise(H, R, 40, 2, 0.5, 0.3);   // fibre
        for (var y = 0; y < S; y++) {
          var pl = (y / PH) | 0, gy = y - pl * PH, row = y * S, tone = tones[pl];
          for (var xx = 0; xx < S; xx++) {
            var idx = row + xx;
            if (gy < 3) H[idx] = 0.05 + 0.1 * H[idx];      // dark plank gap with dirt
            else H[idx] += tone;
          }
        }
      },
      draw: function (ctx) {
        for (p = 0; p < 8; p++) {
          var py = p * PH;
          // wood grain: wavy lines inside each plank
          for (i = 0; i < 18; i++) {
            var gy2 = py + 3 + R() * (PH - 6), amp = 0.6 + R() * 1.6;
            var kk = [2, 3, 4, 6][(R() * 4) | 0], ph = R() * TAU, pts = [];
            for (x = 0; x <= S; x += 8) {
              pts.push(x, gy2 + amp * Math.sin(TAU * kk * x / S + ph) +
                          0.4 * amp * Math.sin(TAU * kk * 3 * x / S + ph * 2.1));
            }
            strokePts(ctx, pts, R() < 0.55 ? 'rgba(20,20,20,0.22)' : 'rgba(235,235,235,0.16)', 0.6 + R() * 0.9);
          }
          // dark gap line along the plank edge
          ctx.fillStyle = 'rgba(15,15,15,0.5)';
          ctx.fillRect(0, py, S, 1.5);
          // butt joints between planks
          for (i = 0; i < 2; i++) {
            ctx.fillStyle = 'rgba(20,20,20,0.7)';
            ctx.fillRect((R() * S) | 0, py, 2, PH);
          }
          // nail heads with a rust/stain halo
          var off = R() * 128;
          for (i = 0; i < 4; i++) {
            var nx = off + i * 128, ny = py + PH / 2;
            blot(ctx, nx, ny, 9, 'rgba(60,60,60,0.3)', 'rgba(60,60,60,0)');
            tiled(3, nx, ny, function (X, Y) {
              ctx.fillStyle = 'rgba(25,25,25,0.85)';
              ctx.beginPath();
              ctx.arc(X, Y, 2.6, 0, TAU);
              ctx.fill();
              ctx.fillStyle = 'rgba(210,210,210,0.5)';
              ctx.beginPath();
              ctx.arc(X - 0.8, Y - 0.8, 1.2, 0, TAU);
              ctx.fill();
            });
          }
        }
        // grey weathering bleach
        for (i = 0; i < 20; i++) {
          blot(ctx, R() * S, R() * S, 30 + R() * 40, 'rgba(215,215,210,0.18)', 'rgba(215,215,210,0)');
        }
        // algae stains hugging the plank gaps
        for (i = 0; i < 18; i++) {
          var ay = ((R() * 8) | 0) * PH + 2 + R() * 20;
          blot(ctx, R() * S, ay, 10 + R() * 20, 'rgba(30,30,30,0.3)', 'rgba(30,30,30,0)');
        }
        // grain checks
        for (i = 0; i < 26; i++) {
          var out = [];
          walk(R, R() * S, R() * S, (R() - 0.5) * 0.3, 6, 6, 0.5, out, 1);
          for (k = 0; k < out.length; k++) strokePts(ctx, out[k], 'rgba(15,15,15,0.5)', 0.8);
        }
        // dirt packed into the gaps
        for (i = 0; i < 300; i++) {
          var gy3 = ((R() * 8) | 0) * PH + ((R() * 3) | 0);
          ctx.fillStyle = 'rgba(15,15,15,0.6)';
          ctx.fillRect((R() * S) | 0, gy3, 2, 2);
        }
      }
    });
  }

  /* ---------------- andes: Inca fitted stone ---------------- */
  function genAndes() {
    var R = rng(3303);
    var G = 4, CELL = S / G;
    var sx = new Float32Array(G * G), sy = new Float32Array(G * G), sv = new Float32Array(G * G);
    var i, k;
    for (var j = 0; j < G; j++) {
      for (var ii = 0; ii < G; ii++) {
        var id = j * G + ii;
        sx[id] = (ii + 0.2 + 0.6 * R()) * CELL;
        sy[id] = (j + 0.2 + 0.6 * R()) * CELL;
        sv[id] = R();
      }
    }
    // Per grid cell: the 9 nearby seeds (wrapped), stored as [id, x, y] triples.
    var candOf = [];
    for (var cyy = 0; cyy < G; cyy++) {
      for (var cxx = 0; cxx < G; cxx++) {
        var list = [];
        for (var dj2 = -1; dj2 <= 1; dj2++) {
          for (var di2 = -1; di2 <= 1; di2++) {
            var gi2 = cxx + di2, gj2 = cyy + dj2;
            var sid2 = (((gj2 % G) + G) % G) * G + (((gi2 % G) + G) % G);
            list.push(sid2,
                      sx[sid2] + (gi2 < 0 ? -S : (gi2 >= G ? S : 0)),
                      sy[sid2] + (gj2 < 0 ? -S : (gj2 >= G ? S : 0)));
          }
        }
        candOf[cyy * G + cxx] = list;
      }
    }
    return build({
      contrast: 110,
      tint: [0.62, 0.6, 0.56],
      scale: 0.9,
      strength: 1.0,
      base: function (H) {
        var WX = new Float32Array(S * S), WY = new Float32Array(S * S);
        var FN = new Float32Array(S * S), MN = new Float32Array(S * S);
        addNoise(WX, R, 4, 1, 0.5, 1);   // domain warp -> irregular polygon joints
        addNoise(WY, R, 4, 1, 0.5, 1);
        addNoise(FN, R, 48, 2, 0.5, 1);  // stone grain
        addNoise(MN, R, 6, 1, 0.5, 1);   // moss mask
        for (var y = 0; y < S; y++) {
          for (var x = 0; x < S; x++) {
            var idx = y * S + x;
            var px = x + (WX[idx] - 0.5) * 40, py = y + (WY[idx] - 0.5) * 40;
            px = ((px % S) + S) % S;
            py = ((py % S) + S) % S;
            var cell = (Math.floor(py / CELL) * G + Math.floor(px / CELL));
            var cand = candOf[cell];
            var d1 = 1e18, d2 = 1e18, best = 0;
            for (var c = 0; c < cand.length; c += 3) {
              var ddx = cand[c + 1] - px, ddy = cand[c + 2] - py;
              var dd = ddx * ddx + ddy * ddy;
              if (dd < d1) { d2 = d1; d1 = dd; best = cand[c]; }
              else if (dd < d2) { d2 = dd; }
            }
            var edge = Math.sqrt(d2) - Math.sqrt(d1);
            var bev = clamp(edge / 14, 0, 1);
            bev = bev * bev * (3 - 2 * bev);
            var h = 0.3 + 0.4 * sv[best] + 0.2 * FN[idx];
            h *= (0.55 + 0.45 * bev);              // joints sit lower than the faces
            if (edge < 2.2 && MN[idx] > 0.55) h *= 0.6; // moss in the joints
            H[idx] = h;
          }
        }
      },
      draw: function (ctx) {
        var i2, k2;
        // chisel hatching clusters
        for (i2 = 0; i2 < 110; i2++) {
          var cx = R() * S, cy = R() * S, n = 6 + ((R() * 5) | 0);
          var ang = (R() < 0.5 ? 0.6 : -0.6) + (R() - 0.5) * 0.3;
          for (k2 = 0; k2 < n; k2++) {
            var hx = cx + (R() - 0.5) * 26, hy = cy + (R() - 0.5) * 26, L2 = 8 + R() * 6;
            strokePts(ctx, [hx, hy, hx + Math.cos(ang) * L2, hy + Math.sin(ang) * L2],
                      R() < 0.5 ? 'rgba(255,255,255,0.18)' : 'rgba(20,20,20,0.14)', 0.7);
          }
        }
        // lichen rosettes
        for (i2 = 0; i2 < 26; i2++) {
          var lx = R() * S, ly = R() * S, lr = 6 + R() * 10;
          for (k2 = 0; k2 < 9; k2++) {
            var a2 = R() * TAU, rr = lr * Math.sqrt(R());
            dot(ctx, lx + Math.cos(a2) * rr * 1.2, ly + Math.sin(a2) * rr, 2 + R() * 4,
                R() < 0.6 ? 'rgba(225,225,215,0.22)' : 'rgba(190,190,180,0.2)');
          }
          dot(ctx, lx, ly, 2.5, 'rgba(40,40,40,0.2)');
        }
        // chips and pitting on the stone faces
        for (i2 = 0; i2 < 60; i2++) {
          dot(ctx, R() * S, R() * S, 1 + R() * 2.5,
              R() < 0.5 ? 'rgba(255,255,255,0.25)' : 'rgba(0,0,0,0.3)');
        }
        for (i2 = 0; i2 < 200; i2++) {
          dot(ctx, R() * S, R() * S, 0.8, 'rgba(20,20,20,0.35)');
        }
      }
    });
  }

  /* ---------------- pantry: scratched old kitchen floor ---------------- */
  function genPantry() {
    var R = rng(4404);
    var b, i, k;
    return build({
      contrast: 70,
      tint: [0.82, 0.74, 0.6],
      scale: 1.4,
      strength: 0.9,
      base: function (H) {
        addNoise(H, R, 16, 4, 0.5, 0.6);   // worn lino mottling
        addNoise(H, R, 64, 2, 0.5, 0.4);   // fine grit
        for (var y = 0; y < S; y++) {
          for (var x = 0; x < S; x++) {
            var idx = y * S + x;
            if (x % 64 < 2) H[idx] = 0.18 + 0.15 * H[idx]; // board seams
          }
        }
      },
      draw: function (ctx) {
        // seams, staggered board ends and grime packed into the seams
        for (b = 0; b < 8; b++) {
          var bx = b * 64;
          ctx.fillStyle = 'rgba(30,30,30,0.4)';
          ctx.fillRect(bx - 1, 0, 3, S);
          for (i = 0; i < 3; i++) {
            ctx.fillStyle = 'rgba(30,30,30,0.5)';
            ctx.fillRect(bx, R() * S, 64, 2);
          }
          for (i = 0; i < 6; i++) {
            blot(ctx, bx + (R() - 0.5) * 4, R() * S, 8 + R() * 12, 'rgba(30,30,30,0.35)', 'rgba(30,30,30,0)');
          }
        }
        // scratches (light and dark)
        for (i = 0; i < 260; i++) {
          var sx = R() * S, sy = R() * S, a = R() * Math.PI, l = 8 + R() * 42;
          strokePts(ctx, [sx, sy, sx + Math.cos(a) * l, sy + Math.sin(a) * l],
                    R() < 0.6 ? 'rgba(255,255,255,0.3)' : 'rgba(40,40,40,0.28)', 0.5 + R() * 0.5);
        }
        // scuffs: squashed pale ellipses
        for (i = 0; i < 30; i++) {
          var ex = R() * S, ey = R() * S, er = 10 + R() * 20, ea = R() * Math.PI;
          tiled(er, ex, ey, function (X, Y) {
            ctx.fillStyle = 'rgba(245,245,245,0.2)';
            ctx.beginPath();
            ctx.ellipse(X, Y, er, er * 0.25, ea, 0, TAU);
            ctx.fill();
          });
        }
        // flour dust: soft haze plus fine specks
        for (i = 0; i < 30; i++) {
          blot(ctx, R() * S, R() * S, 40 + R() * 50, 'rgba(255,255,255,0.22)', 'rgba(255,255,255,0)');
        }
        for (i = 0; i < 900; i++) {
          ctx.fillStyle = 'rgba(255,255,255,0.35)';
          ctx.fillRect((R() * S) | 0, (R() * S) | 0, 1, 1);
        }
        // crumbs: small irregular blobs, dark and toasted
        for (i = 0; i < 170; i++) {
          var cx = R() * S, cy = R() * S, cr = 1 + R() * 2.5;
          var n = 5 + ((R() * 3) | 0), pts = [];
          for (k = 0; k < n; k++) {
            var a2 = k / n * TAU + (R() - 0.5) * 0.6, rr = cr * (0.6 + R() * 0.6);
            pts.push(cx + Math.cos(a2) * rr, cy + Math.sin(a2) * rr);
          }
          fillPts(ctx, pts, R() < 0.6 ? 'rgba(60,60,60,0.7)' : 'rgba(200,200,200,0.5)');
        }
        // coffee rings
        for (i = 0; i < 12; i++) {
          var sx2 = R() * S, sy2 = R() * S, sr = 15 + R() * 20;
          tiled(sr, sx2, sy2, function (X, Y) {
            ctx.beginPath();
            ctx.arc(X, Y, sr, 0, TAU);
            ctx.fillStyle = 'rgba(90,90,90,0.07)';
            ctx.fill();
            ctx.strokeStyle = 'rgba(60,60,60,0.3)';
            ctx.lineWidth = 2 + R() * 1.5;
            ctx.stroke();
          });
        }
        // grease spots
        for (i = 0; i < 8; i++) {
          blot(ctx, R() * S, R() * S, 12 + R() * 14, 'rgba(40,40,40,0.35)', 'rgba(40,40,40,0)');
        }
      }
    });
  }

  var FT = (window.FloorTex = window.FloorTex || {});
  FT.solar = genSolar;
  FT.bayou = genBayou;
  FT.andes = genAndes;
  FT.pantry = genPantry;
})();
