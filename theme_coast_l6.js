/* COASTAL CLIFFS - detail layer 6: the ramp floor.
   Wraps the whole 'coast' chain (theme_coast.js and layers 1-5) and runs after it, so these settings win.
   The ramp used to read as snow: near-white vertex tints over a pale albedo. It is now warm golden sandstone:
   - albedo: horizontal strata bands (they run down the course, so they read as layers in the rock), fine grain,
     darker wet edges along both sides, scattered pebbles and lichen speckles
   - normal map from the same height field: strata grooves, pebble domes and grain
   - roughness map: matte dry stone, glossier wet edges and pebble tops
   - vertex tints per course section in ochre and sandstone (edges a little darker)
   - rim (lip) colour deep terracotta
   Procedural canvases only. The canvases are built once and cached; ctx.setRampMaps wraps them in textures the
   context owns, and ctx.reset disposes those. No geometry, no draw calls, no per-frame work. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null;
  for (var i = 0; i < list.length; i++) if (list[i].id === 'coast') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('coast l6', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var S = 512, cache = null;
  var PEBBLES = [[178, 160, 135], [133, 118, 100], [205, 186, 150], [118, 96, 76]];
  var OCHRE = [185, 122, 69], PALE = [232, 201, 150], RUST = [150, 88, 50];

  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function hsh(n) { var f = Math.sin(n * 127.1 + 311.7) * 43758.5453; return f - Math.floor(f); }
  function clamp01(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }
  function smooth(a, b, x) { var t = clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); }
  function cv() {
    try { var c = document.createElement('canvas'); c.width = S; c.height = S; var g = c.getContext('2d'); return g ? { c: c, g: g } : null; } catch (e) { return null; }
  }
  /* periodic value noise on an S x S grid, so every map tiles */
  function vnoise(cells, r) {
    var g = new Float32Array(cells * cells), out = new Float32Array(S * S), i, x, y;
    for (i = 0; i < g.length; i++) g[i] = r();
    for (y = 0; y < S; y++) for (x = 0; x < S; x++) {
      var fx = x / S * cells, fy = y / S * cells, x0 = Math.floor(fx), y0 = Math.floor(fy), tx = fx - x0, ty = fy - y0;
      tx = tx * tx * (3 - 2 * tx); ty = ty * ty * (3 - 2 * ty);
      var a = g[(y0 % cells) * cells + (x0 % cells)], b = g[(y0 % cells) * cells + ((x0 + 1) % cells)];
      var c = g[((y0 + 1) % cells) * cells + (x0 % cells)], d = g[((y0 + 1) % cells) * cells + ((x0 + 1) % cells)];
      out[y * S + x] = (a + (b - a) * tx) * (1 - ty) + (c + (d - c) * tx) * ty;
    }
    return out;
  }

  /* builds the four stone maps once: albedo, normal, roughness (all S x S canvases) */
  function stone() {
    if (cache) return cache;
    var r = prng(4242), n1 = vnoise(8, prng(11)), n2 = vnoise(32, prng(12)), n3 = vnoise(4, prng(13)), n4 = vnoise(16, prng(14));
    var N = S * S, H = new Float32Array(N), C = new Float32Array(N * 3), RG = new Float32Array(N), x, y, i, k;

    /* pass 1: strata. band index runs along v (down the course), each band gets its own tone and a dark bedding line */
    for (y = 0; y < S; y++) for (x = 0; x < S; x++) {
      i = y * S + x;
      var s = y / S * 30 + (n1[i] - 0.5) * 1.6, band = Math.floor(s), t = s - band;
      var bt = hsh(band * 1.37 + 0.5), grooveL = 1 - smooth(0.0, 0.08, t);
      var tone = clamp01(bt * 0.8 + 0.1), gr = (n2[i] - 0.5) * 0.14 + (r() - 0.5) * 0.06;
      var lo = tone < 0.5 ? RUST : OCHRE, hi = tone < 0.5 ? OCHRE : PALE, m = tone < 0.5 ? tone * 2 : (tone - 0.5) * 2;
      for (k = 0; k < 3; k++) {
        var v = lo[k] + (hi[k] - lo[k]) * m;
        C[i * 3 + k] = v * (1 + gr) * (1 - 0.24 * grooveL);
      }
      H[i] = bt * 0.06 - 0.14 * grooveL + (n4[i] - 0.5) * 0.12 + (n2[i] - 0.5) * 0.05;
      RG[i] = 0.8;
    }

    /* pass 2: pebbles, painted as small domes (wrapping at the edges) */
    for (k = 0; k < 2400; k++) {
      var px = r() * S, py = r() * S, rad = 1.6 + r() * 3.6, pc = PEBBLES[k % PEBBLES.length], R = Math.ceil(rad), dx, dy;
      for (dy = -R; dy <= R; dy++) for (dx = -R; dx <= R; dx++) {
        var d2 = (dx * dx + dy * dy) / (rad * rad); if (d2 >= 1) continue;
        var dome = Math.sqrt(1 - d2), xx = ((Math.floor(px) + dx) % S + S) % S, yy = ((Math.floor(py) + dy) % S + S) % S, id = yy * S + xx;
        H[id] += dome * 0.55;
        if (dome > 0.3) { for (var q = 0; q < 3; q++) C[id * 3 + q] = C[id * 3 + q] * 0.2 + pc[q] * 0.8 * (0.9 + dome * 0.15); RG[id] = 0.66; }
      }
    }

    /* pass 3: lichen speckles in patches, wet darkening along both side edges, roughness, final grain */
    for (y = 0; y < S; y++) for (x = 0; x < S; x++) {
      i = y * S + x;
      var u = x / S, e = Math.min(u, 1 - u), wet = (1 - smooth(0.0, 0.11, e)) * (0.65 + 0.45 * n1[i]);
      wet = clamp01(wet);
      var f = 1 - 0.3 * wet;
      for (k = 0; k < 3; k++) C[i * 3 + k] *= f;
      RG[i] = RG[i] * (1 - wet) + 0.45 * wet;
      if (n4[i] > 0.6 && r() < 0.3) { var lc = [150, 156, 118], la = 0.55; for (k = 0; k < 3; k++) C[i * 3 + k] = C[i * 3 + k] * (1 - la) + lc[k] * la; RG[i] = 0.95; }
      if (n3[i] > 0.68 && r() < 0.22) { var oc = [201, 140, 58], oa = 0.4; for (k = 0; k < 3; k++) C[i * 3 + k] = C[i * 3 + k] * (1 - oa) + oc[k] * oa; RG[i] = 0.92; }
    }

    /* albedo canvas */
    var A = cv(), Rr = cv(), Nn = cv(); if (!A || !Rr || !Nn) return null;
    var ia = A.g.createImageData(S, S), ir = Rr.g.createImageData(S, S), inn = Nn.g.createImageData(S, S), da = ia.data, dr = ir.data, dn = inn.data;
    for (i = 0; i < N; i++) {
      var o = i * 4;
      da[o] = clamp01(C[i * 3] / 255) * 255; da[o + 1] = clamp01(C[i * 3 + 1] / 255) * 255; da[o + 2] = clamp01(C[i * 3 + 2] / 255) * 255; da[o + 3] = 255;
      var g = clamp01(RG[i]) * 255; dr[o] = g; dr[o + 1] = g; dr[o + 2] = g; dr[o + 3] = 255;
    }
    /* normal map from the height field, central differences with wrap */
    function Hh(xx, yy) { return H[((yy + S) % S) * S + ((xx + S) % S)]; }
    var strength = 3.2;
    for (y = 0; y < S; y++) for (x = 0; x < S; x++) {
      var ddx = (Hh(x + 1, y) - Hh(x - 1, y)) * strength, ddy = (Hh(x, y + 1) - Hh(x, y - 1)) * strength;
      var l = Math.sqrt(ddx * ddx + ddy * ddy + 1), o2 = (y * S + x) * 4;
      dn[o2] = (-ddx / l * 0.5 + 0.5) * 255; dn[o2 + 1] = (-ddy / l * 0.5 + 0.5) * 255; dn[o2 + 2] = (1 / l * 0.5 + 0.5) * 255; dn[o2 + 3] = 255;
    }
    A.g.putImageData(ia, 0, 0); Rr.g.putImageData(ir, 0, 0); Nn.g.putImageData(inn, 0, 0);
    cache = { alb: A.c, rgh: Rr.c, nrm: Nn.c };
    return cache;
  }

  function build(ctx) {
    if (!ctx || !ctx.rampMat) return null;
    var s = stone(); if (!s) return null;
    /* ramp maps: the context wraps the canvases and owns the textures */
    if (typeof ctx.setRampMaps === 'function') ctx.setRampMaps({ map: s.alb, normalMap: s.nrm, roughnessMap: s.rgh, normalScale: [0.9, 0.9] });
    /* warm sandstone tints per course section, edges slightly darker */
    if (typeof ctx.recolorRamps === 'function') ctx.recolorRamps([0xc4874f, 0xb07444, 0xcf9a5f, 0xa96b3c, 0xbf8650], 1.0, 0.8);
    /* deep terracotta lip */
    if (typeof ctx.rimColor === 'function') ctx.rimColor(0x9c4426);
    /* wet darker edges (puddles), matte dry stone, no clearcoat sheen that would read as glaze */
    if (typeof ctx.setRampFx === 'function') ctx.setRampFx({ macro: 0.3, wear: 0.05, detail: 0.5, scale: 1.0, wet: 0.1, wetColor: [0.2, 0.11, 0.05], dust: 0, clearcoat: 0.08, clearcoatRoughness: 0.5 });
    var rm = ctx.rampMat;
    rm.roughness = 1; rm.metalness = 0; rm.envMapIntensity = 0.9; rm.needsUpdate = true;
    return null;
  }
})();
