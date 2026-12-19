/* INSIDE A VAN GOGH - layer 9 (ramp paint and light), wrapped around the base theme 'starrynight'.
   Replaces the ramp surface with a heavy impasto painting: 1024px albedo made of thick bristle-bundle strokes that follow a
   swirling flow field (ultramarine, cobalt, prussian, teal, cerulean with chrome-yellow and ochre highlights, dark navy contour
   dashes), a normal map built from a separate stroke HEIGHT map (paint ridges along every stroke edge, bristle grooves) and a
   roughness map from the same height. Then tunes lights, fog, tone and post so the whole scene reads as the painting: deep
   blue fog without grey haze, warm chrome-yellow key light, strong but readable contrast. Rim goes chrome yellow.
   Touches no scenery, so the track corridor stays clear. Textures made here are owned and disposed on exit. */
(function () {
  'use strict';
  var list = window.ThemePack || []; var base = null;
  for (var i = 0; i < list.length; i++) if (list[i].id === 'starrynight') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx); var d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('starrynight l9', e); }
    return function () { try { if (typeof d1 === 'function') d1(); } catch (e) {} try { if (typeof d2 === 'function') d2(); } catch (e) {} };
  };

  var PI = Math.PI, S = 1024;
  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function cv(w, h) {
    try { var c = document.createElement('canvas'); c.width = w; c.height = h; var g = c.getContext('2d'); return g ? { c: c, g: g } : null; } catch (e) { return null; }
  }
  function call(ctx, name) {
    var a = Array.prototype.slice.call(arguments, 2);
    try { if (ctx && typeof ctx[name] === 'function') return ctx[name].apply(ctx, a); } catch (e) {}
  }
  function hexRGB(h) { return [(h >> 16) & 255, (h >> 8) & 255, h & 255]; }
  function mix(c, k) { return 'rgb(' + Math.max(0, Math.min(255, Math.round(c[0] * k))) + ',' + Math.max(0, Math.min(255, Math.round(c[1] * k))) + ',' + Math.max(0, Math.min(255, Math.round(c[2] * k))) + ')'; }

  /* flow field: swirling, turbulent direction like the painted sky */
  function flow(x, y) {
    var u = x / S * PI * 2, v = y / S * PI * 2;
    return Math.sin(u * 2 + Math.sin(v * 3) * 1.4) * 1.2 + Math.cos(v * 2 + Math.sin(u * 2) * 1.2) * 1.0 + 0.35;
  }

  var BLUES = [0x1b2f8a, 0x2447b8, 0x2f64c8, 0x1c3f7a, 0x153060, 0x2a7aa8, 0x3a96b8, 0x5aa6dc, 0x1f5a86, 0x2a3aa0, 0x0f1f4d];
  var HILITE = [0xffd21f, 0xf6c21a, 0xffe45e, 0xf2a21d, 0xfff0a0, 0xe8b830, 0xd9e8f0];
  var GREENS = [0x2f6e4a, 0x3e8a5c, 0x5aa070];

  /* one thick stroke: a bundle of bristles along a bent path, painted into colour and height canvases */
  function stroke(gc, gh, rnd, x, y, ang, len, wid, pal, bright, hgt) {
    var nb = Math.max(3, Math.round(wid / 2.2)), bend = (rnd() - 0.5) * 0.9, cs = Math.cos(ang), sn = Math.sin(ang);
    var base = hexRGB(pal[(rnd() * pal.length) | 0]), alt = hexRGB(pal[(rnd() * pal.length) | 0]), b, s;
    var px = -sn, py = cs;
    for (b = 0; b < nb; b++) {
      var off = (b / (nb - 1) - 0.5) * wid, c0 = (rnd() < 0.3) ? alt : base, k = bright * (0.8 + rnd() * 0.4);
      var edge = Math.abs(b / (nb - 1) - 0.5) * 2;               /* 0 centre .. 1 edge */
      var l = len * (0.78 + rnd() * 0.22), st = (rnd() - 0.5) * len * 0.1;
      var sx = x + px * off + cs * st, sy = y + py * off + sn * st;
      var mx = sx + cs * l * 0.5 + px * bend * len * 0.18, my = sy + sn * l * 0.5 + py * bend * len * 0.18;
      var ex = sx + cs * l, ey = sy + sn * l;
      gc.strokeStyle = mix(c0, k); gc.lineWidth = wid / nb * 1.5 + 0.6; gc.lineCap = 'round';
      gc.beginPath(); gc.moveTo(sx, sy); gc.quadraticCurveTo(mx, my, ex, ey); gc.stroke();
      var hv = Math.round(255 * Math.min(1, hgt * (0.55 + 0.45 * (0.6 + 0.4 * edge)) * (0.8 + rnd() * 0.3)));
      gh.strokeStyle = 'rgb(' + hv + ',' + hv + ',' + hv + ')'; gh.lineWidth = wid / nb * 1.5 + 0.6; gh.lineCap = 'round';
      gh.beginPath(); gh.moveTo(sx, sy); gh.quadraticCurveTo(mx, my, ex, ey); gh.stroke();
    }
    /* paint ridge pushed up at the stroke end (loaded brush) */
    gh.fillStyle = 'rgba(255,255,255,0.35)'; gh.beginPath(); gh.arc(x + cs * len * 0.97, y + sn * len * 0.97, wid * 0.32, 0, PI * 2); gh.fill();
  }
  /* draw wrapped so the texture tiles */
  function stroke9(gc, gh, rnd, x, y, ang, len, wid, pal, bright, hgt) {
    var ox = [0], oy = [0], pad = len + wid, a, b;
    if (x < pad) ox.push(S); if (x > S - pad) ox.push(-S);
    if (y < pad) oy.push(S); if (y > S - pad) oy.push(-S);
    var st = rnd() * 1e9;
    for (a = 0; a < ox.length; a++) for (b = 0; b < oy.length; b++) {
      var r2 = prng(st | 0);
      stroke(gc, gh, r2, x + ox[a], y + oy[b], ang, len, wid, pal, bright, hgt);
    }
  }

  function paintMaps() {
    var A = cv(S, S), H = cv(S, S); if (!A || !H) return null;
    var g = A.g, h = H.g, rnd = prng(9091), i, x, y, a;
    g.fillStyle = '#1d3f94'; g.fillRect(0, 0, S, S);
    h.fillStyle = 'rgb(70,70,70)'; h.fillRect(0, 0, S, S);
    /* layer 1: large underpainting strokes, deep blues */
    for (i = 0; i < 620; i++) {
      x = rnd() * S; y = rnd() * S; a = flow(x, y) + (rnd() - 0.5) * 0.5;
      stroke9(g, h, rnd, x, y, a, 70 + rnd() * 70, 16 + rnd() * 14, BLUES, 0.85, 0.5);
    }
    /* layer 2: mid strokes, cobalt/teal/cerulean, plus a few cypress greens */
    for (i = 0; i < 1500; i++) {
      x = rnd() * S; y = rnd() * S; a = flow(x, y) * 1.0 + (rnd() - 0.5) * 0.7;
      var r = rnd();
      stroke9(g, h, rnd, x, y, a, 34 + rnd() * 46, 8 + rnd() * 10, r < 0.1 ? GREENS : BLUES, 0.95 + rnd() * 0.25, 0.72);
    }
    /* layer 3: concentric halo arcs around star-like centres (swirls seen in the sky) */
    for (var s = 0; s < 7; s++) {
      var cx = rnd() * S, cy = rnd() * S, rr0 = 20 + rnd() * 20;
      for (var ring = 0; ring < 4; ring++) {
        var rr = rr0 + ring * 20, n = Math.round(rr * 0.5);
        for (i = 0; i < n; i++) {
          var t = i / n * PI * 2 + ring * 0.4;
          x = cx + Math.cos(t) * rr; y = cy + Math.sin(t) * rr;
          stroke9(g, h, rnd, x, y, t + PI / 2, 16 + rnd() * 8, 6 + rnd() * 3, ring % 2 ? [0xffe45e, 0xfff0a0, 0xffd21f] : [0x5aa6dc, 0x9ac8ee, 0x2f64c8], 1.05, 0.9);
        }
      }
    }
    /* layer 4: chrome yellow / ochre highlight dashes, short and thick */
    for (i = 0; i < 520; i++) {
      x = rnd() * S; y = rnd() * S; a = flow(x, y) + (rnd() - 0.5) * 0.6;
      stroke9(g, h, rnd, x, y, a, 14 + rnd() * 24, 5 + rnd() * 6, HILITE, 1.0 + rnd() * 0.15, 1.0);
    }
    /* layer 5: dark navy contour dashes that outline forms, rhythmic along the flow */
    for (i = 0; i < 520; i++) {
      x = rnd() * S; y = rnd() * S; a = flow(x, y) + PI * 0.5 * (rnd() < 0.25 ? 1 : 0) + (rnd() - 0.5) * 0.3;
      stroke9(g, h, rnd, x, y, a, 26 + rnd() * 40, 3 + rnd() * 3, [0x0a1438, 0x0e1c4a, 0x12265c], 1.0, 0.85);
    }
    /* layer 6: tiny paint flecks and canvas weave */
    for (i = 0; i < 6000; i++) {
      x = (rnd() * S) | 0; y = (rnd() * S) | 0;
      g.fillStyle = rnd() < 0.5 ? 'rgba(10,20,60,0.12)' : 'rgba(255,240,170,0.12)'; g.fillRect(x, y, 2, 2);
    }
    h.globalAlpha = 0.07;
    for (y = 0; y < S; y += 3) { h.fillStyle = (y % 6) ? '#000' : '#fff'; h.fillRect(0, y, S, 1); }
    for (x = 0; x < S; x += 3) { h.fillStyle = (x % 6) ? '#000' : '#fff'; h.fillRect(x, 0, 1, S); }
    h.globalAlpha = 1;
    return { albedo: A.c, height: H.c };
  }

  function normalFromHeight(src, strength) {
    var W = src.width, Ht = src.height, d = src.getContext('2d').getImageData(0, 0, W, Ht).data, out = cv(W, Ht);
    if (!out) return null;
    var od = out.g.createImageData(W, Ht), o = od.data, hg = new Float32Array(W * Ht), i, x, y;
    for (i = 0; i < W * Ht; i++) hg[i] = d[i * 4] / 255;
    for (y = 0; y < Ht; y++) for (x = 0; x < W; x++) {
      var xl = (x + W - 1) % W, xr = (x + 1) % W, yu = (y + Ht - 1) % Ht, yd = (y + 1) % Ht;
      var gx = (hg[y * W + xr] - hg[y * W + xl]) * strength, gy = (hg[yd * W + x] - hg[yu * W + x]) * strength;
      var l = Math.sqrt(gx * gx + gy * gy + 1), j = (y * W + x) * 4;
      o[j] = (-gx / l * 0.5 + 0.5) * 255; o[j + 1] = (-gy / l * 0.5 + 0.5) * 255; o[j + 2] = (1 / l * 0.5 + 0.5) * 255; o[j + 3] = 255;
    }
    out.g.putImageData(od, 0, 0);
    return out.c;
  }
  function roughFromHeight(src) {
    var W = src.width, Ht = src.height, d = src.getContext('2d').getImageData(0, 0, W, Ht).data, out = cv(W, Ht);
    if (!out) return null;
    var od = out.g.createImageData(W, Ht), o = od.data, i;
    for (i = 0; i < W * Ht; i++) {   /* thick wet paint (high) glossy, thin underpaint matte */
      var v = Math.round((0.86 - 0.42 * d[i * 4] / 255) * 255);
      o[i * 4] = v; o[i * 4 + 1] = v; o[i * 4 + 2] = v; o[i * 4 + 3] = 255;
    }
    out.g.putImageData(od, 0, 0);
    return out.c;
  }

  function build(ctx) {
    var T = ctx.THREE || window.THREE; if (!T) return null;
    var disposables = [];
    function keep(x) { disposables.push(x); return x; }
    var rm = ctx.rampMat;

    var maps = paintMaps();
    if (rm && maps) {
      var nc = normalFromHeight(maps.height, 5.0), rc = roughFromHeight(maps.height);
      if (nc && rc) {
        var pm = rm.map, pn = rm.normalMap, pr = rm.roughnessMap;
        call(ctx, 'setRampMaps', { map: maps.albedo, normalMap: nc, roughnessMap: rc, normalScale: [1.7, 1.7] });
        if (rm.map && rm.map !== pm) keep(rm.map);
        if (rm.normalMap && rm.normalMap !== pn) keep(rm.normalMap);
        if (rm.roughnessMap && rm.roughnessMap !== pr) keep(rm.roughnessMap);
        try { rm.roughness = 1.0; rm.metalness = 0.0; rm.envMapIntensity = 0.9; rm.needsUpdate = true; } catch (e) {}
      }
    }
    call(ctx, 'recolorRamps', [0xb9cff2, 0xffe27a, 0xa8d0b0, 0x9ab8ee, 0xffd84a], 1.0, 1.1);   /* light tints so the texture carries the colour */
    call(ctx, 'rimColor', 0xffd21f);                                                              /* chrome yellow rim */
    call(ctx, 'setRampFx', { macro: 0.2, wear: 0.06, detail: 0.2, wet: 0, dust: 0, clearcoat: 0.28, clearcoatRoughness: 0.38, sheen: 0 });

    /* light: warm chrome-yellow key, cobalt fill from above, golden bounce from below; strong but readable */
    call(ctx, 'setLights', { hemi: 1.3, sun: 1.75, sunColor: 0xffe08a, hemiSky: 0x5f8fe8, hemiGround: 0xe0b440 });
    call(ctx, 'setTone', 1.12, 'aces');
    call(ctx, 'setPost', { saturation: 1.38, contrast: 1.14, bloom: 0.32, bloomThreshold: 0.9, vignette: 0.16, tint: [1.03, 1.0, 0.93], lift: [0.0, 0.0, 0.02] });
    /* fog: deep ultramarine, no grey haze (colour kept saturated, range pushed out so mid-distance stays crisp) */
    if (ctx.fog) {
      if (ctx.fog.color) ctx.fog.color.setRGB(0.16, 0.38, 0.70);   /* linear; sits between deep ultramarine and the pale cerulean horizon of the l6 sky dome so far hills melt into it */
      if ('near' in ctx.fog) ctx.fog.near = 4200;
      if ('far' in ctx.fog) ctx.fog.far = 30000;
    }
    call(ctx, 'setEnv', 0.9);

    var alive = true;
    return function dispose() {
      if (!alive) return; alive = false;
      for (var i = 0; i < disposables.length; i++) { try { disposables[i].dispose && disposables[i].dispose(); } catch (e) {} }
      disposables.length = 0;
    };
  }
})();
