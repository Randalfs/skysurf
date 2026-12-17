/* floor_a.js - close-up floor detail packs: skysurf, fortnite, valorant, rust.
 * Classic script. Registers window.FloorTex[themeId] = function () -> { detail, detailNormal, tint, scale, strength }.
 */
(function () {
  'use strict';
  var S = 512, TAU = Math.PI * 2;
  var FT = (window.FloorTex = window.FloorTex || {});

  /* ---------- helpers ---------- */

  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function makeCanvas() {
    var c = document.createElement('canvas');
    c.width = S; c.height = S;
    return c;
  }

  function paint(v) {
    var c = makeCanvas(), ctx = c.getContext('2d');
    ctx.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')';
    ctx.fillRect(0, 0, S, S);
    return { c: c, ctx: ctx };
  }

  // Calls fn(cx, cy) for every copy of an anchor (x, y) that can reach the tile.
  // Every feature is therefore drawn across the seams, so the tile is seamless.
  function rep(x, y, r, fn) {
    for (var ox = -S; ox <= S; ox += S) {
      for (var oy = -S; oy <= S; oy += S) {
        var cx = x + ox, cy = y + oy;
        if (cx + r > 0 && cx - r < S && cy + r > 0 && cy - r < S) fn(cx, cy);
      }
    }
  }

  function grey(v, a) {
    v = Math.max(0, Math.min(255, v | 0));
    return 'rgba(' + v + ',' + v + ',' + v + ',' + a + ')';
  }

  function reach(pts) {
    var x0 = pts[0][0], y0 = pts[0][1], r = 0;
    for (var i = 0; i < pts.length; i++) r = Math.max(r, Math.hypot(pts[i][0] - x0, pts[i][1] - y0));
    return r + 8;
  }

  function kit(ctx) {
    return {
      dot: function (x, y, r, v, a) {
        rep(x, y, r + 2, function (cx, cy) {
          ctx.fillStyle = grey(v, a);
          ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.fill();
        });
      },
      ring: function (x, y, r, v, a, lw) {
        rep(x, y, r + lw + 2, function (cx, cy) {
          ctx.strokeStyle = grey(v, a); ctx.lineWidth = lw;
          ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.stroke();
        });
      },
      rect: function (x, y, w, h, v, a) {
        rep(x, y, Math.max(w, h) + 2, function (cx, cy) {
          ctx.fillStyle = grey(v, a); ctx.fillRect(cx, cy, w, h);
        });
      },
      line: function (pts, v, a, lw) {
        var x0 = pts[0][0], y0 = pts[0][1];
        rep(x0, y0, reach(pts) + lw, function (cx, cy) {
          var sx = cx - x0, sy = cy - y0;
          ctx.strokeStyle = grey(v, a); ctx.lineWidth = lw;
          ctx.lineCap = 'round'; ctx.lineJoin = 'round';
          ctx.beginPath();
          ctx.moveTo(pts[0][0] + sx, pts[0][1] + sy);
          for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0] + sx, pts[i][1] + sy);
          ctx.stroke();
        });
      },
      poly: function (pts, fv, fa, sv, sa, lw) {
        var x0 = pts[0][0], y0 = pts[0][1];
        rep(x0, y0, reach(pts) + lw, function (cx, cy) {
          var sx = cx - x0, sy = cy - y0;
          ctx.beginPath();
          ctx.moveTo(pts[0][0] + sx, pts[0][1] + sy);
          for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0] + sx, pts[i][1] + sy);
          ctx.closePath();
          if (fa > 0) { ctx.fillStyle = grey(fv, fa); ctx.fill(); }
          if (sa > 0) { ctx.strokeStyle = grey(sv, sa); ctx.lineWidth = lw; ctx.stroke(); }
        });
      }
    };
  }

  // Per-pixel grain on the luminance canvas (keeps it grey).
  function grain(c, rnd, amp) {
    var ctx = c.getContext('2d');
    var img = ctx.getImageData(0, 0, S, S), d = img.data;
    for (var i = 0; i < d.length; i += 4) {
      var v = d[i] + (rnd() - 0.5) * amp;
      v = v < 0 ? 0 : v > 255 ? 255 : v;
      d[i] = v; d[i + 1] = v; d[i + 2] = v; d[i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  }

  // Tangent-space normal map from the grayscale height (the detail luminance), wrapped at the edges.
  function normalFrom(c, strength) {
    var src = c.getContext('2d').getImageData(0, 0, S, S).data;
    var out = makeCanvas(), octx = out.getContext('2d');
    var img = octx.createImageData(S, S), o = img.data;
    function h(x, y) {
      x = (x + S) % S; y = (y + S) % S;
      return src[(y * S + x) * 4] / 255;
    }
    for (var y = 0; y < S; y++) {
      for (var x = 0; x < S; x++) {
        var dx = (h(x + 1, y) - h(x - 1, y)) * strength;
        var dy = (h(x, y + 1) - h(x, y - 1)) * strength;
        var nx = -dx, ny = -dy, nz = 1;
        var len = Math.sqrt(nx * nx + ny * ny + nz * nz);
        var i = (y * S + x) * 4;
        o[i] = (nx / len * 0.5 + 0.5) * 255;
        o[i + 1] = (ny / len * 0.5 + 0.5) * 255;
        o[i + 2] = (nz / len * 0.5 + 0.5) * 255;
        o[i + 3] = 255;
      }
    }
    octx.putImageData(img, 0, 0);
    return out;
  }

  function build(c, o) {
    var nc = normalFrom(c, 3);
    var detail = new THREE.CanvasTexture(c);
    var detailNormal = new THREE.CanvasTexture(nc);
    detail.wrapS = detail.wrapT = THREE.RepeatWrapping;
    detailNormal.wrapS = detailNormal.wrapT = THREE.RepeatWrapping;
    detail.needsUpdate = true; detailNormal.needsUpdate = true;
    return { detail: detail, detailNormal: detailNormal, tint: o.tint, scale: o.scale, strength: o.strength };
  }

  function memo(gen) {
    var cached = null;
    return function () { return cached || (cached = gen()); };
  }

  // Wandering polyline (cracks, weld paths, streaks).
  function walk(rnd, x, y, n, len, turn) {
    var pts = [[x, y]], a = rnd() * TAU;
    for (var i = 0; i < n; i++) {
      a += (rnd() - 0.5) * turn;
      x += Math.cos(a) * len * (0.6 + rnd() * 0.8);
      y += Math.sin(a) * len * (0.6 + rnd() * 0.8);
      pts.push([x, y]);
    }
    return pts;
  }

  // Short curved arc, used for scuffs.
  function arc(rnd, x, y, R, span, steps) {
    var pts = [], a0 = rnd() * TAU;
    for (var i = 0; i <= steps; i++) {
      var a = a0 + (i / steps) * span;
      pts.push([x + Math.cos(a) * R, y + Math.sin(a) * R]);
    }
    return pts;
  }

  // Irregular blob around (cx, cy).
  function blob(rnd, cx, cy, R, n) {
    var pts = [];
    for (var i = 0; i < n; i++) {
      var a = (i / n) * TAU, r = R * (0.7 + rnd() * 0.5);
      pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
    }
    return pts;
  }

  /* ---------- skysurf: soft pastel enamel / ceramic ---------- */

  var skysurf = memo(function () {
    var rnd = mulberry32(1101), p = paint(128), k = kit(p.ctx), i;
    // soft cloudy mottling, very low contrast
    for (i = 0; i < 34; i++) k.dot(rnd() * S, rnd() * S, 40 + rnd() * 90, rnd() < 0.5 ? 138 : 119, 0.09);
    // pearly micro speckle
    for (i = 0; i < 280; i++) k.dot(rnd() * S, rnd() * S, 0.5 + rnd() * 1.1, 168 + rnd() * 24, 0.45);
    // glaze pits
    for (i = 0; i < 110; i++) k.dot(rnd() * S, rnd() * S, 0.6 + rnd() * 1.4, 98 + rnd() * 12, 0.3);
    // hairline cracks with dirt packed into them
    for (i = 0; i < 24; i++) {
      var w = walk(rnd, rnd() * S, rnd() * S, 6 + ((rnd() * 5) | 0), 22 + rnd() * 30, 0.9);
      k.line(w, 96, 0.22, 2.4);
      k.line(w, 78 + rnd() * 16, 0.85, 0.7);
    }
    grain(p.c, rnd, 9);
    return build(p.c, { tint: [0.86, 0.84, 0.93], scale: 1.2, strength: 0.6 });
  });

  /* ---------- fortnite: glossy cartoon plastic ---------- */

  var fortnite = memo(function () {
    var rnd = mulberry32(2202), p = paint(128), k = kit(p.ctx), i, j;
    // broad gloss highlights
    for (i = 0; i < 6; i++) k.dot(rnd() * S, rnd() * S, 60 + rnd() * 80, 200, 0.07);
    // bevelled panel seams: dark groove, light lip offset
    for (i = 0; i < S; i += 128) {
      k.line([[i, 0], [i, S]], 92, 0.9, 3);
      k.line([[i + 3, 0], [i + 3, S]], 200, 0.7, 1.6);
      k.line([[0, i], [S, i]], 92, 0.9, 3);
      k.line([[0, i + 3], [S, i + 3]], 200, 0.7, 1.6);
    }
    // subtle dot pattern, staggered rows
    for (j = 16, i = 0; j < S; j += 32, i++) {
      for (var x = (i % 2) * 16 + 16; x < S; x += 32) {
        k.dot(x, j, 1.6, 180, 0.35);
        k.dot(x + 1, j + 1, 1.6, 95, 0.25);
      }
    }
    // scuffs: bright arc with dark shadow under it
    for (i = 0; i < 40; i++) {
      var a = arc(rnd, rnd() * S, rnd() * S, 20 + rnd() * 40, 0.8 + rnd() * 1.2, 6);
      k.line(a, 205, 0.35, 2.2);
      k.line(a.map(function (q) { return [q[0] + 1.5, q[1] + 1.5]; }), 100, 0.14, 1.2);
    }
    // a few small chips in the gloss
    for (i = 0; i < 20; i++) k.dot(rnd() * S, rnd() * S, 1 + rnd() * 2, 215, 0.5);
    grain(p.c, rnd, 4);
    return build(p.c, { tint: [0.80, 0.84, 1.0], scale: 1.0, strength: 0.7 });
  });

  /* ---------- valorant: polished concrete / tech tile ---------- */

  var valorant = memo(function () {
    var rnd = mulberry32(3303), p = paint(128), k = kit(p.ctx), i, j, pts;
    // polished concrete mottling
    for (i = 0; i < 90; i++) k.dot(rnd() * S, rnd() * S, 6 + rnd() * 26, rnd() < 0.5 ? 118 : 139, 0.1);
    // fine speckle
    for (i = 0; i < 420; i++) k.dot(rnd() * S, rnd() * S, 0.4 + rnd() * 1.0, rnd() < 0.5 ? 88 : 196, 0.4);
    // 64-unit tile grid with bevel
    for (i = 0; i < S; i += 64) {
      k.line([[i, 0], [i, S]], 98, 0.85, 2.2);
      k.line([[i + 2.5, 0], [i + 2.5, S]], 170, 0.45, 1.4);
      k.line([[0, i], [S, i]], 98, 0.85, 2.2);
      k.line([[0, i + 2.5], [S, i + 2.5]], 170, 0.45, 1.4);
    }
    // tech panel lines: stepped runs with end pads
    for (i = 0; i < 16; i++) {
      var x = rnd() * S, y = rnd() * S, cx = x, cy = y;
      pts = [[cx, cy]];
      for (j = 0; j < 4; j++) {
        cx += 30 + rnd() * 50;
        pts.push([cx, cy]);
        cy += rnd() < 0.5 ? 8 : -8;
        pts.push([cx, cy]);
      }
      if (rnd() < 0.5) pts = pts.map(function (q) { return [q[1], q[0]]; });
      k.line(pts, 72, 0.6, 1.1);
      k.rect(pts[pts.length - 1][0] - 2, pts[pts.length - 1][1] - 2, 4, 4, 150, 0.7);
    }
    // tiny bolt heads near tile corners
    for (i = 0; i < S; i += 64) {
      for (j = 0; j < S; j += 64) {
        if (rnd() < 0.35) {
          k.ring(i + 10, j + 10, 3, 70, 0.7, 1);
          k.dot(i + 9.2, j + 9.2, 1.6, 205, 0.7);
        }
      }
    }
    // scuffs
    for (i = 0; i < 30; i++) {
      var a = arc(rnd, rnd() * S, rnd() * S, 30 + rnd() * 60, 0.6 + rnd() * 1.0, 8);
      k.line(a, 190, 0.16, 4);
      k.line(a, 95, 0.1, 1.6);
    }
    grain(p.c, rnd, 12);
    return build(p.c, { tint: [0.72, 0.76, 0.80], scale: 1.4, strength: 0.9 });
  });

  /* ---------- rust: corroded steel plate ---------- */

  var rust = memo(function () {
    var rnd = mulberry32(4404), p = paint(120), k = kit(p.ctx), i, pts;
    // uneven corrosion mottling
    for (i = 0; i < 80; i++) k.dot(rnd() * S, rnd() * S, 20 + rnd() * 50, rnd() < 0.5 ? 96 : 142, 0.14);
    // plate seams (horizontal and vertical), dark groove with light lip
    k.line([[0, 256], [S, 256]], 60, 0.9, 4);
    k.line([[0, 260], [S, 260]], 190, 0.6, 2);
    k.line([[256, 0], [256, S]], 60, 0.9, 4);
    k.line([[260, 0], [260, S]], 190, 0.6, 2);
    // weld bead with ripples
    pts = [];
    for (i = 0; i <= S; i += 4) pts.push([i, 128 + Math.sin(i * 0.35) * 2.5]);
    k.line(pts, 150, 0.45, 9);
    k.line(pts, 70, 0.4, 1);
    // rivets on both sides of the seams
    for (i = 20; i < S; i += 40) {
      k.ring(i, 247, 4.5, 60, 0.85, 1.2); k.dot(i - 1.2, 245.8, 2.2, 205, 0.7);
      k.ring(i, 265, 4.5, 60, 0.85, 1.2); k.dot(i - 1.2, 263.8, 2.2, 205, 0.7);
      k.ring(247, i, 4.5, 60, 0.85, 1.2); k.dot(245.8, i - 1.2, 2.2, 205, 0.7);
    }
    // flaking paint patches
    for (i = 0; i < 14; i++) {
      k.poly(blob(rnd, rnd() * S, rnd() * S, 18 + rnd() * 30, 9), 196, 0.38, 70, 0.55, 1.2);
    }
    // pitting: many small pits, some larger with a light rim
    for (i = 0; i < 600; i++) k.dot(rnd() * S, rnd() * S, 0.6 + rnd() * 1.8, 50 + rnd() * 40, 0.6);
    for (i = 0; i < 60; i++) {
      var x = rnd() * S, y = rnd() * S, r = 3 + rnd() * 3;
      k.dot(x, y, r, 60, 0.7);
      k.ring(x, y, r + 1, 200, 0.25, 1);
    }
    // rust streaks running down from rivets and cracks
    for (i = 0; i < 30; i++) {
      var sx = rnd() * S, sy = rnd() * S, len = 60 + rnd() * 120, drip = [];
      for (var t = 0; t <= 6; t++) drip.push([sx + (rnd() - 0.5) * 6, sy + (t * len) / 6]);
      k.line(drip, 85, 0.22, 3 + rnd() * 4);
      k.line(drip, 60, 0.18, 1.2);
    }
    grain(p.c, rnd, 22);
    return build(p.c, { tint: [0.52, 0.32, 0.20], scale: 1.6, strength: 1.0 });
  });

  FT.skysurf = skysurf;
  FT.fortnite = fortnite;
  FT.valorant = valorant;
  FT.rust = rust;
})();
