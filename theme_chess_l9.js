/* GRAND CHESSBOARD - detail layer 9: the ramp floor. Wraps the base theme 'chess' (load after theme_chess.js and
   its layers). Replaces the ramp surface maps with a crisp 2x2 checker of polished carrara (ivory) and
   nero-marquina-style charcoal-brown marble: soft layered veining, thin gold grout lines with a bevel, a
   roughness map (polished tiles, slightly satin grout, faint wear), and a matching normal map. The rim trim is
   recoloured to warm brass-gold. Pure material work: no scene objects, so nothing can block the view.
   Canvas textures are handed to ctx.setRampMaps, which owns and disposes them on theme reset. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'chess') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('chess l9', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  function prng(s) { return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function cv(w, h) {
    try { var c = document.createElement('canvas'); c.width = w; c.height = h; var g = c.getContext('2d'); return g ? { c: c, g: g, w: w, h: h } : null; } catch (e) { return null; }
  }

  var S = 1024, H = 512, GW = 7;   /* texture size, tile size, grout half-ish width */

  /* draw a wrapping vein: drawn 9 times (offsets) so it tiles seamlessly */
  function vein(g, pts, col, lw) {
    for (var ox = -1; ox <= 1; ox++) for (var oy = -1; oy <= 1; oy++) {
      g.strokeStyle = col; g.lineWidth = lw; g.lineCap = 'round'; g.beginPath();
      g.moveTo(pts[0][0] + ox * S, pts[0][1] + oy * S);
      for (var k = 1; k < pts.length; k++) g.quadraticCurveTo(pts[k][0] + ox * S, pts[k][1] + oy * S, pts[k][2] + ox * S, pts[k][3] + oy * S);
      g.stroke();
    }
  }
  function veinPath(r, x, y, len, dir) {
    var pts = [[x, y]], a = dir, k;
    for (k = 0; k < 5; k++) {
      var cx = x + Math.cos(a + (r() - 0.5) * 1.1) * len * 0.5, cy = y + Math.sin(a + (r() - 0.5) * 1.1) * len * 0.5;
      a += (r() - 0.5) * 0.9;
      x = cx + Math.cos(a) * len * 0.5; y = cy + Math.sin(a) * len * 0.5;
      pts.push([cx, cy, x, y]);
    }
    return pts;
  }

  function makeMaps() {
    var A = cv(S, S), R = cv(S, S), N = cv(S, S);
    if (!A || !R || !N) return null;
    var g = A.g, rg = R.g, r = prng(9091), x, y, t, k;

    /* base tiles with soft cloudy gradients */
    for (y = 0; y < 2; y++) for (x = 0; x < 2; x++) {
      var dark = (x + y) & 1, x0 = x * H, y0 = y * H;
      var gr = g.createLinearGradient(x0, y0, x0 + H, y0 + H);
      if (dark) { gr.addColorStop(0, '#4a403a'); gr.addColorStop(0.5, '#3a322e'); gr.addColorStop(1, '#4d433c'); }
      else { gr.addColorStop(0, '#f7f2e6'); gr.addColorStop(0.5, '#ece4d3'); gr.addColorStop(1, '#f4eddd'); }
      g.fillStyle = gr; g.fillRect(x0, y0, H, H);
      /* per-tile clouding (each tile is slightly different, as quarried slabs are) */
      for (k = 0; k < 14; k++) {
        var cx = x0 + r() * H, cy = y0 + r() * H, rad = 70 + r() * 160;
        var rr = g.createRadialGradient(cx, cy, 0, cx, cy, rad);
        rr.addColorStop(0, dark ? 'rgba(120,104,92,0.13)' : 'rgba(176,160,134,0.12)'); rr.addColorStop(1, 'rgba(0,0,0,0)');
        g.save(); g.beginPath(); g.rect(x0, y0, H, H); g.clip(); g.fillStyle = rr; g.fillRect(cx - rad, cy - rad, rad * 2, rad * 2); g.restore();
      }
    }
    /* veining: broad soft veins, then sharp hairlines, light on dark and grey on light */
    for (k = 0; k < 16; k++) {
      var p = veinPath(r, r() * S, r() * S, 150 + r() * 220, r() * 6.28), onDark = ((((p[0][0] / H) | 0) + ((p[0][1] / H) | 0)) & 1);
      vein(g, p, onDark ? 'rgba(210,196,176,0.10)' : 'rgba(120,108,96,0.10)', 7 + r() * 8);
      vein(g, p, onDark ? 'rgba(232,220,200,0.34)' : 'rgba(96,86,78,0.30)', 0.9 + r() * 1.3);
      if (r() < 0.6) { var q = veinPath(r, p[1][2], p[1][3], 90 + r() * 120, r() * 6.28); vein(g, q, onDark ? 'rgba(232,220,200,0.20)' : 'rgba(96,86,78,0.17)', 0.7); }
    }
    /* fine crystalline speckle */
    for (k = 0; k < 2600; k++) { g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.07)'; g.fillRect(r() * S, r() * S, 1 + r() * 1.6, 1 + r() * 1.6); }

    /* gold grout: dark seat, gold line, bright highlight - centered on tile seams at 0 and H (wraps) */
    function seams(fn) { for (t = 0; t < 2; t++) { var c = t * H; fn(c, true); fn(c, false); } }
    function band(c, vert, off, w, style) {
      g.fillStyle = style;
      for (var o = -1; o <= 1; o++) { var cc = c + o * S; if (vert) g.fillRect(cc + off, 0, w, S); else g.fillRect(0, cc + off, S, w); }
    }
    seams(function (c, vert) { band(c, vert, -GW, GW * 2, 'rgba(34,26,14,0.55)'); });
    seams(function (c, vert) { band(c, vert, -GW + 2, GW * 2 - 4, '#b88a2e'); });
    seams(function (c, vert) { band(c, vert, -GW + 3, 2, '#e9c869'); band(c, vert, GW - 5, 2, '#7a5a1c'); });
    seams(function (c, vert) { band(c, vert, -1, 2, '#f8e6a0'); });

    /* roughness map (green channel): polished tiles, satin grout, scuffed noise; light tiles a touch glossier */
    rg.fillStyle = 'rgb(0,34,0)'; rg.fillRect(0, 0, S, S);
    for (y = 0; y < 2; y++) for (x = 0; x < 2; x++) {
      var v = ((x + y) & 1) ? 26 : 40; rg.fillStyle = 'rgb(0,' + v + ',0)'; rg.fillRect(x * H, y * H, H, H);
    }
    for (k = 0; k < 40; k++) {
      var sx = r() * S, sy = r() * S, srad = 40 + r() * 140, sg = rg.createRadialGradient(sx, sy, 0, sx, sy, srad);
      sg.addColorStop(0, 'rgba(0,' + (60 + (r() * 40 | 0)) + ',0,0.35)'); sg.addColorStop(1, 'rgba(0,0,0,0)');
      rg.fillStyle = sg; rg.fillRect(sx - srad, sy - srad, srad * 2, srad * 2);
    }
    for (k = 0; k < 220; k++) { rg.strokeStyle = 'rgba(0,150,0,0.25)'; rg.lineWidth = 0.6; var wx = r() * S, wy = r() * S, wl = 10 + r() * 40, wa = r() * 6.28; rg.beginPath(); rg.moveTo(wx, wy); rg.lineTo(wx + Math.cos(wa) * wl, wy + Math.sin(wa) * wl); rg.stroke(); }
    seams(function (c, vert) {
      rg.fillStyle = 'rgb(0,95,0)';
      for (var o = -1; o <= 1; o++) { var cc = c + o * S; if (vert) rg.fillRect(cc - GW, 0, GW * 2, S); else rg.fillRect(0, cc - GW, S, GW * 2); }
    });

    /* normal map: height = gentle bevel into grout seams + tiny crystal grain, tangent space, wraps */
    var hgt = new Float32Array(S * S), rr2 = prng(77);
    function seamDist(v) { var m = v % H; if (m < 0) m += H; return Math.min(m, H - m); }
    for (y = 0; y < S; y++) for (x = 0; x < S; x++) {
      var d = Math.min(seamDist(x), seamDist(y)), hh = d < GW ? -1 + Math.max(0, d - GW + 3) * 0.25 : (d < GW + 5 ? -0.25 * (1 - (d - GW) / 5) : 0);
      hgt[y * S + x] = hh + (rr2() - 0.5) * 0.05;
    }
    var out = N.g.createImageData(S, S), od = out.data, K = 1.6;
    for (y = 0; y < S; y++) for (x = 0; x < S; x++) {
      var xl = (x + S - 1) % S, xr = (x + 1) % S, yu = ((y + S - 1) % S) * S, yd = ((y + 1) % S) * S;
      var dx = (hgt[y * S + xl] - hgt[y * S + xr]) * K, dy = (hgt[yu + x] - hgt[yd + x]) * K;
      var il = 1 / Math.sqrt(dx * dx + dy * dy + 1), o4 = (y * S + x) * 4;
      od[o4] = (dx * il * 0.5 + 0.5) * 255; od[o4 + 1] = (dy * il * 0.5 + 0.5) * 255; od[o4 + 2] = (il * 0.5 + 0.5) * 255; od[o4 + 3] = 255;
    }
    N.g.putImageData(out, 0, 0);
    return { albedo: A.c, rough: R.c, normal: N.c };
  }

  function build(ctx) {
    if (!ctx.setRampMaps) return null;
    var m = makeMaps();
    if (!m) return null;
    /* setRampMaps wraps these canvases in textures it owns and disposes on theme reset */
    ctx.setRampMaps({ map: m.albedo, normalMap: m.normal, roughnessMap: m.rough, normalScale: [0.6, 0.6] });
    if (ctx.rampMat) { ctx.rampMat.roughness = 1.0; ctx.rampMat.metalness = 0.02; ctx.rampMat.envMapIntensity = 1.3; }
    if (ctx.setRampFx) ctx.setRampFx({ macro: 0.08, wear: 0.03, detail: 0.1, clearcoat: 0.9, clearcoatRoughness: 0.06 });
    if (ctx.rimColor) ctx.rimColor(0xc89a3c);
    return function () { m = null; };
  }
})();
