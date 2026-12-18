/* theme_valorant.js - tactical-shooter stylised architecture. Classic script, THREE r160. */
(function () {
  'use strict';
  var T = (typeof THREE !== 'undefined') ? THREE : null;
  if (!T) return;
  var TAU = Math.PI * 2;
  function prng(seed) { var s = (seed >>> 0) || 1; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function smooth(a, b, v) { var t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
  function call(ctx, name) { var a = Array.prototype.slice.call(arguments, 2); try { if (ctx && typeof ctx[name] === 'function') return ctx[name].apply(ctx, a); } catch (e) {} }
  function mkCanvas(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

  /* ---------- tileable noise ---------- */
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
        var a = g[j0 + k0] + (g[j0 + k1] - g[j0 + k0]) * tx, b = g[j1 + k0] + (g[j1 + k1] - g[j1 + k0]) * tx;
        out[y * w + x] = a + (b - a) * ty;
      }
    }
    return out;
  }
  function fbm(w, h, cx, cy, oct, seed) {
    var out = new Float32Array(w * h), amp = 0.5, tot = 0, o, i;
    for (o = 0; o < oct; o++) { var n = vnoise(w, h, cx << o, cy << o, seed + o * 17); for (i = 0; i < out.length; i++) out[i] += n[i] * amp; tot += amp; amp *= 0.5; }
    for (i = 0; i < out.length; i++) out[i] /= tot;
    return out;
  }

  /* ---------- ramp texture set: albedo / normal / roughness / emissive ---------- */
  function buildMaps() {
    var W = 256, H = 512, N = W * H, x, y, k, i;
    var brushH = vnoise(W, H, 2, 256, 5), brushV = vnoise(W, H, 256, 2, 6), wn = fbm(W, H, 8, 16, 4, 11), dn = fbm(W, H, 16, 32, 3, 23), gr = vnoise(W, H, 128, 256, 9);
    var hgt = new Float32Array(N), rgh = new Float32Array(N), col = new Float32Array(N * 3);
    var WH = [0.86, 0.91, 0.91], SL = [0.14, 0.2, 0.24], TL = [0.06, 0.38, 0.4], DK = [0.015, 0.04, 0.05], BARE = [0.6, 0.65, 0.67];
    var kinds = [0, 0, 0, 1, 0, 2, 1, 0], tints = [1, 0.95, 0.98, 1, 0.93, 1, 1, 0.97];
    function mix(a, b, t) { return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; }
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
      k = y * W + x;
      var px = x & 127, py = y & 127, pid = (x >> 7) + (y >> 7) * 2, kind = kinds[pid];
      var ds = Math.min(px, 127 - px, py, 127 - py);
      var seam = 1 - smooth(0, 2.4, ds), bev = smooth(2, 3, ds) * (1 - smooth(3, 7, ds));
      var groove = 1 - smooth(0, 1.3, Math.abs(ds - 16)), inner = smooth(16, 17, ds);
      var base = kind === 0 ? WH : kind === 1 ? SL : TL, br = brushH[k];
      var c = [base[0] * tints[pid], base[1] * tints[pid], base[2] * tints[pid]];
      var rr = kind === 0 ? 0.5 : kind === 1 ? 0.38 : 0.3;
      var wear = (1 - smooth(2, 13, ds)) * smooth(0.5, 0.68, wn[k]) + (gr[k] > 0.96 ? 0.6 : 0);
      wear = clamp(wear, 0, 1);
      var trim = (x < 12 || x > 243) ? 1 : 0;
      if (kind !== 0) c = [c[0] * (0.9 + br * 0.2), c[1] * (0.9 + br * 0.2), c[2] * (0.9 + br * 0.2)];
      c = mix(c, DK, seam * 0.9); c = mix(c, [c[0] * 0.65, c[1] * 0.65, c[2] * 0.65], groove * 0.7);
      c = mix(c, [c[0] * 1.12, c[1] * 1.12, c[2] * 1.12], bev * 0.5);
      c = mix(c, [BARE[0] * (0.8 + br * 0.4), BARE[1] * (0.8 + br * 0.4), BARE[2] * (0.8 + br * 0.4)], wear * 0.85);
      var dirt = 0.94 + dn[k] * 0.1; c = [c[0] * dirt, c[1] * dirt, c[2] * dirt];
      var bv = brushV[k];
      if (trim) { var tb = 0.75 + bv * 0.5; c = [TL[0] * tb * 1.1, TL[1] * tb * 1.1, TL[2] * tb * 1.1]; rr = 0.26 + bv * 0.12; }
      rr = rr + seam * 0.4 + groove * 0.15 + (dn[k] - 0.5) * 0.14; if (wear > 0.3) rr = lerp(rr, 0.3 + br * 0.1, wear);
      col[k * 3] = c[0]; col[k * 3 + 1] = c[1]; col[k * 3 + 2] = c[2];
      rgh[k] = clamp(rr, 0.08, 1);
      hgt[k] = 0.5 - seam * 0.55 + bev * 0.1 - groove * 0.16 + inner * 0.03 + br * 0.012 + dn[k] * 0.03 - wear * 0.04 + (trim ? bv * 0.02 : 0);
    }
    var cvC = mkCanvas(W, H), cvN = mkCanvas(W, H), cvR = mkCanvas(W, H), cvE = mkCanvas(W, H);
    var gC = cvC.getContext('2d'), gN = cvN.getContext('2d'), gR = cvR.getContext('2d'), gE = cvE.getContext('2d');
    var iC = gC.createImageData(W, H), iN = gN.createImageData(W, H), iR = gR.createImageData(W, H), dC = iC.data, dN = iN.data, dR = iR.data;
    function lin2s(v) { v = clamp(v, 0, 1); return Math.round(255 * Math.pow(v, 1 / 2.2)); }
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
      k = y * W + x; i = k * 4;
      var xl = y * W + ((x + W - 1) % W), xr = y * W + ((x + 1) % W), yu = ((y + H - 1) % H) * W + x, yd = ((y + 1) % H) * W + x;
      var nx = (hgt[xl] - hgt[xr]) * 5.5, ny = (hgt[yu] - hgt[yd]) * 5.5, nz = 1, il = 1 / Math.sqrt(nx * nx + ny * ny + 1);
      dN[i] = Math.round((nx * il * 0.5 + 0.5) * 255); dN[i + 1] = Math.round((ny * il * 0.5 + 0.5) * 255); dN[i + 2] = Math.round((nz * il * 0.5 + 0.5) * 255); dN[i + 3] = 255;
      dC[i] = lin2s(col[k * 3]); dC[i + 1] = lin2s(col[k * 3 + 1]); dC[i + 2] = lin2s(col[k * 3 + 2]); dC[i + 3] = 255;
      var rv = Math.round(rgh[k] * 255); dR[i] = rv; dR[i + 1] = rv; dR[i + 2] = rv; dR[i + 3] = 255;
    }
    gC.putImageData(iC, 0, 0); gN.putImageData(iN, 0, 0); gR.putImageData(iR, 0, 0);
    // emissive base
    gE.fillStyle = '#000'; gE.fillRect(0, 0, W, H);
    // ---- decals ----
    var P = function (cx, cy) { return [cx * 128, cy * 128]; };
    var d, o;
    // hazard stripes patch (plate 1,2 bottom)
    d = P(1, 2); gC.save(); gC.beginPath(); gC.rect(d[0] + 22, d[1] + 98, 84, 11); gC.clip();
    gC.fillStyle = '#0b1418'; gC.fillRect(d[0] + 22, d[1] + 98, 84, 11); gC.fillStyle = '#e63a52';
    for (i = -2; i < 12; i++) { gC.beginPath(); gC.moveTo(d[0] + 22 + i * 9, d[1] + 109); gC.lineTo(d[0] + 22 + i * 9 + 5, d[1] + 109); gC.lineTo(d[0] + 22 + i * 9 + 16, d[1] + 98); gC.lineTo(d[0] + 22 + i * 9 + 11, d[1] + 98); gC.closePath(); gC.fill(); }
    gC.restore();
    // site marker (plate 0,1): ring + cross + letter
    d = P(0, 1); o = [d[0] + 64, d[1] + 62];
    [gC, gE].forEach(function (g, gi) {
      g.save(); g.strokeStyle = gi ? '#ff3a5c' : '#d91e3c'; g.lineWidth = 3; g.beginPath(); g.arc(o[0], o[1], 30, 0, TAU); g.stroke();
      g.lineWidth = 1.5; g.beginPath(); g.arc(o[0], o[1], 22, 0, TAU); g.stroke();
      g.fillStyle = gi ? '#ff3a5c' : '#d91e3c'; g.fillRect(o[0] - 36, o[1] - 1, 12, 2); g.fillRect(o[0] + 24, o[1] - 1, 12, 2); g.fillRect(o[0] - 1, o[1] - 36, 2, 12); g.fillRect(o[0] - 1, o[1] + 24, 2, 12);
      g.restore();
    });
    gC.save(); gC.fillStyle = '#0b1c22'; gC.font = 'bold 26px monospace'; gC.fillText('A', o[0] - 8, o[1] + 9); gC.restore();
    // chevron arrows (plate 0,3)
    d = P(0, 3);
    [gC, gE].forEach(function (g, gi) {
      g.save(); g.strokeStyle = gi ? '#40fff0' : '#0a7c80'; g.lineWidth = 5;
      for (i = 0; i < 3; i++) { g.beginPath(); g.moveTo(d[0] + 40, d[1] + 82 - i * 20); g.lineTo(d[0] + 64, d[1] + 62 - i * 20); g.lineTo(d[0] + 88, d[1] + 82 - i * 20); g.stroke(); }
      g.restore();
    });
    // crimson triangle (plate 1,0) + serial blocks
    d = P(1, 0);
    [gC, gE].forEach(function (g, gi) { g.save(); g.fillStyle = gi ? '#ff2a4a' : '#d4203c'; g.beginPath(); g.moveTo(d[0] + 64, d[1] + 40); g.lineTo(d[0] + 92, d[1] + 88); g.lineTo(d[0] + 36, d[1] + 88); g.closePath(); g.fill(); g.restore(); });
    gC.save(); gC.fillStyle = '#12262c'; gC.font = '8px monospace';
    gC.fillText('VX-0417 / SEC-B', 130 + 26, 24); gC.fillText('PNL 22-KR  // 4417', 24, 256 + 14); gC.fillText('NO STEP', 150, 384 + 112); gC.fillText('A7-3320-TQ', 30, 480);
    gC.fillRect(26, 256 + 108, 40, 3); gC.fillRect(26, 256 + 112, 26, 2); gC.restore();
    // emissive inset lines on slate + teal plates, edge strips
    gE.save();
    gE.fillStyle = '#26e8d6'; gE.fillRect(12, 0, 2, H); gE.fillRect(242, 0, 2, H);
    gE.globalAlpha = 0.35; gE.fillRect(10, 0, 6, H); gE.fillRect(240, 0, 6, H); gE.globalAlpha = 1;
    for (var pi = 0; pi < 8; pi++) if (kinds[pi] !== 0) {
      var p0 = P(pi & 1, pi >> 1); gE.strokeStyle = kinds[pi] === 2 ? '#30fff0' : '#1ec8bb'; gE.lineWidth = 1.5;
      gE.strokeRect(p0[0] + 16, p0[1] + 16, 96, 96); gE.fillStyle = '#26e8d6'; gE.fillRect(p0[0] + 56, p0[1] + 14, 16, 3);
    }
    gE.restore();
    return { map: cvC, normalMap: cvN, roughnessMap: cvR, emissive: cvE };
  }

  /* ---------- shared view-dependent thin-film shader (HDR) ---------- */
  var IRI_V = '#include <common>\nvarying vec3 vN; varying vec3 vV; varying vec3 vC;\nvoid main(){\n#include <beginnormal_vertex>\n#include <defaultnormal_vertex>\n#include <begin_vertex>\n#include <project_vertex>\nvN = normalize(transformedNormal); vV = -mvPosition.xyz;\n#ifdef USE_COLOR\nvC = color;\n#else\nvC = vec3(1.0);\n#endif\n}';
  var IRI_F = 'uniform float uTime; uniform vec3 uBase; uniform float uFilm; uniform float uGain;\nvarying vec3 vN; varying vec3 vV; varying vec3 vC;\nvoid main(){\nvec3 N = normalize(vN); vec3 V = normalize(vV); float f = 1.0 - abs(dot(N, V));\nvec3 film = 0.5 + 0.5 * cos(6.2831 * (vec3(0.0, 0.33, 0.67) * 0.6 + f * 1.3 + uTime * 0.04 + 0.45));\nvec3 c = vC * uBase * mix(vec3(1.0), 0.35 + film * 1.35, uFilm * (0.35 + f));\ngl_FragColor = vec4(c * uGain, 1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}';
  function makeIri(vc, base, film, gain) {
    return new T.ShaderMaterial({ vertexColors: !!vc, fog: false, uniforms: { uTime: { value: 0 }, uBase: { value: new T.Vector3(base[0], base[1], base[2]) }, uFilm: { value: film }, uGain: { value: gain } }, vertexShader: IRI_V, fragmentShader: IRI_F });
  }

  /* ---------- geometry builder ---------- */
  var _m = new T.Matrix4(), _q = new T.Quaternion(), _e = new T.Euler(), _p = new T.Vector3(), _s = new T.Vector3(), _v = new T.Vector3();
  function mat(x, y, z, sx, sy, sz, rx, ry, rz) { _e.set(rx || 0, ry || 0, rz || 0); _q.setFromEuler(_e); _p.set(x, y, z); _s.set(sx, sy, sz); return _m.compose(_p, _q, _s).clone(); }
  function ni(g) { var r = g.index ? g.toNonIndexed() : g; return r; }
  function Builder() { this.p = []; this.c = []; }
  Builder.prototype.add = function (g, m, color, fn) {
    var pos = g.attributes.position, n = pos.count, i, c;
    for (i = 0; i < n; i++) {
      _v.fromBufferAttribute(pos, i); var ly = _v.y; _v.applyMatrix4(m); this.p.push(_v.x, _v.y, _v.z);
      c = fn ? fn(ly, g.attributes.normal ? g.attributes.normal.getY(i) : 0) : color; this.c.push(c[0], c[1], c[2]);
    }
    return this;
  };
  Builder.prototype.geo = function () {
    var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3));
    g.computeVertexNormals(); g.computeBoundingSphere(); return g;
  };
  Builder.prototype.tris = function () { return this.p.length / 9; };

  var WH = [0.88, 0.94, 0.94], TL = [0.08, 0.5, 0.52], DK = [0.04, 0.1, 0.13], SL = [0.14, 0.22, 0.27], CR = [0.8, 0.07, 0.18];
  var GT = [0.5, 3.2, 3.0], GC = [3.0, 0.35, 0.7];
  function mixc(a, b, t) { return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; }

  /* ================= theme ================= */
  var theme = {
    id: 'valorant', name: 'Valorant-like',
    apply: function (ctx) {
      var rnd = ctx.rnd || Math.random;
      var disp = [];   // disposables
      function own(o) { disp.push(o); return o; }
      var tex = {}, i, j;
      var maps = buildMaps();
      var emisTex = own(new T.CanvasTexture(maps.emissive)); emisTex.wrapS = emisTex.wrapT = T.RepeatWrapping; try { emisTex.colorSpace = T.SRGBColorSpace; } catch (e) {}
      call(ctx, 'setSky', [0.01, 0.07, 0.09], [0.30, 0.46, 0.5], [0.62, 0.75, 0.76], 0.55);
      call(ctx, 'setEnv', 1.0);
      if (ctx.fog) { ctx.fog.near = 4500; ctx.fog.far = 21000; try { ctx.fog.color.setRGB(0.3, 0.46, 0.5); } catch (e) {} }
      call(ctx, 'setLights', { hemi: 0.85, sun: 1.45, sunColor: 0xeafcff, hemiSky: 0xbfe6ea, hemiGround: 0x0d3139 });
      call(ctx, 'setTone', 1.0, 'neutral');
      call(ctx, 'setPost', { bloom: 0.95, bloomThreshold: 0.9, saturation: 0.95, contrast: 1.3, exposure: 1.0, tint: [0.97, 1.02, 1.03], lift: [0.0, 0.01, 0.014], vignette: 0.36, grain: 0.014, aberration: 0.0042, speedBlur: 0.35 });
      call(ctx, 'setGodRays', 0.75, [0.7, 0.95, 1.0]);
      call(ctx, 'setHud', { font: "'Bahnschrift','DIN Alternate','Arial Narrow',sans-serif", accent: '#ff3a52', accent2: '#2fe6d3', text: '#f4fbfa' });
      call(ctx, 'streakColor', 0x7ffff0);

      // ramp surface
      var rm = ctx.rampMat;
      if (rm) {
        rm.roughness = 1.0; rm.metalness = 0.32; rm.envMapIntensity = 1.2; rm.clearcoat = 0.4; rm.clearcoatRoughness = 0.18;
        rm.emissive && rm.emissive.setRGB(1, 1, 1); rm.emissiveMap = emisTex; rm.emissiveIntensity = 1.9;
        try { rm.anisotropy = 0.35; rm.iridescence = 0.3; rm.needsUpdate = true; } catch (e) {}
      }
      call(ctx, 'setRampMaps', { map: maps.map, normalMap: maps.normalMap, roughnessMap: maps.roughnessMap, normalScale: [1.0, 1.0] });
      call(ctx, 'recolorRamps', [0xffffff], 0.82, 1.1);
      call(ctx, 'setRampFx', { macro: 0.2, wear: 0.55, detail: 0.7, scale: 1.4, wet: 0.06, wetColor: [0.1, 0.5, 0.5], dust: 0, clearcoat: 0.45, clearcoatRoughness: 0.16, sheen: 0.2, sheenColor: [0.5, 0.9, 0.95], iridescence: 0.35, anisotropy: 0.3 });
      if (ctx.slabMat) { try { ctx.slabMat.color.setHex(0x0a2630); ctx.slabMat.roughness = 0.5; ctx.slabMat.metalness = 0.65; } catch (e) {} }
      call(ctx, 'rimColor', 0x23e6d2);
      if (ctx.rimMat && ctx.rimMat.color) { try { ctx.rimMat.color.setRGB(0.4, 3.0, 2.8); } catch (e) {} }

      // shared materials
      var panelMat = own(new T.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.42, metalness: 0.3 }));
      var iriGlow = own(makeIri(true, [1, 1, 1], 0.55, 1.0));
      var iriRing = own(makeIri(false, [0.3, 2.2, 2.1], 0.9, 1.0));
      var cloudMat = own(new T.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.82, depthWrite: false }));
      var dark = own(new T.MeshBasicMaterial({ vertexColors: true }));
      var geos = {};
      function G(name, fn) { return geos[name] || (geos[name] = own(ni(fn()))); }
      var gHex = function () { return G('hex', function () { var g = new T.CylinderGeometry(1, 1, 1, 6, 1, false); g.translate(0, -0.5, 0); return g; }); };
      var gTap = function () { return G('tap', function () { var g = new T.CylinderGeometry(1, 0.7, 1, 6, 1, false); g.translate(0, -0.5, 0); return g; }); };
      var gOpen = function () { return G('open', function () { var g = new T.CylinderGeometry(1, 1, 1, 6, 1, true); g.translate(0, -0.5, 0); return g; }); };
      var gTip = function () { return G('tip', function () { var g = new T.ConeGeometry(1, 1, 6, 1, true); g.rotateX(Math.PI); g.translate(0, -0.5, 0); return g; }); };
      var gBox = function () { return G('box', function () { return new T.BoxGeometry(1, 1, 1); }); };
      var gOct = function () { return G('oct', function () { return new T.OctahedronGeometry(1, 0); }); };
      function topCol(base, top) { return function (ly, ny) { return ny > 0.9 ? top : mixc(DK, base, clamp(1 + ly * 1.5, 0.25, 1)); }; }

      // ---------- islands: hex prisms with planar facets & glow edges ----------
      function island(TH, r, S) {
        var B = new Builder(), Gl = new Builder(), th = S * 0.07, rot = Math.floor(r() * 6) * Math.PI / 3, D = S * (0.5 + r() * 0.35), q, a, rr;
        B.add(gHex(), mat(0, 0, 0, S, th, S, 0, rot, 0), null, topCol(SL, WH));
        B.add(gTap(), mat(0, -th, 0, S, S * 0.12, S, 0, rot, 0), TL);
        B.add(gTap(), mat(0, -th - S * 0.12, 0, S * 0.7, D * 0.45, S * 0.7, 0, rot, 0), DK);
        B.add(gTip(), mat(0, -th - S * 0.12 - D * 0.45, 0, S * 0.5, D * 0.55, S * 0.5, 0, rot + 0.5, 0), SL);
        B.add(gHex(), mat(0, th * 0.4, 0, S * 0.62, th * 0.3, S * 0.62, 0, rot + Math.PI / 6, 0), TL);
        B.add(gHex(), mat(0, th * 0.6, 0, S * 0.36, th * 0.25, S * 0.36, 0, rot, 0), WH);
        Gl.add(gOpen(), mat(0, th * 0.05, 0, S * 1.012, th * 0.2, S * 1.012, 0, rot, 0), GT);
        Gl.add(gOpen(), mat(0, -th - S * 0.12 * 0.9, 0, S * 0.96, S * 0.015, S * 0.96, 0, rot, 0), r() < 0.5 ? GT : GC);
        Gl.add(gBox(), mat(0, th * 0.78, 0, S * 1.6, th * 0.05, S * 0.012, 0, rot, 0), GT);
        Gl.add(gBox(), mat(0, th * 0.78, 0, S * 0.012, th * 0.05, S * 1.6, 0, rot + Math.PI / 3, 0), GT);
        // monolith + pillars
        a = r() * TAU; rr = S * 0.5;
        var mh = S * (0.4 + r() * 0.5), mw = S * 0.09, mx = Math.cos(a) * rr, mz = Math.sin(a) * rr;
        B.add(gBox(), mat(mx, th * 0.7 + mh / 2, mz, mw, mh, mw * 0.7, 0, r() * 3, 0), null, function (ly) { var y = ly + 0.5; return (y > 0.5 && y < 0.56) ? CR : y > 0.93 ? WH : DK; });
        Gl.add(gBox(), mat(mx, th * 0.7 + mh, mz, mw * 0.72, S * 0.012, mw * 0.5), GC);
        for (q = 0; q < 5; q++) {
          a = q / 5 * TAU + rot; var ph = S * (0.05 + r() * 0.06);
          B.add(gHex(), mat(Math.cos(a) * S * 0.78, th * 0.6 + ph, Math.sin(a) * S * 0.78, S * 0.05, ph, S * 0.05), q % 2 ? WH : TL);
        }
        for (q = 0; q < 2 + Math.floor(r() * 3); q++) {
          a = r() * TAU; rr = S * (0.2 + r() * 0.6); var hh = S * (0.07 + r() * 0.1);
          B.add(gOct(), mat(Math.cos(a) * rr, hh * 0.9 + th, Math.sin(a) * rr, hh * 0.4, hh, hh * 0.4, 0, r() * 3, 0), q % 2 ? TL : WH);
        }
        var grp = new T.Group(), m1 = new T.Mesh(B.geo(), panelMat), m2 = new T.Mesh(Gl.geo(), iriGlow);
        m1.castShadow = false; grp.add(m1); grp.add(m2); grp.userData.tris = B.tris() + Gl.tris(); return grp;
      }
      function cloud(TH, r) {
        var B = new Builder(), W = 220 + r() * 300, n, k;
        for (k = 0; k < 3; k++) { var rd = W * (0.5 - k * 0.12); B.add(gHex(), mat((r() - 0.5) * 80, k * 26, (r() - 0.5) * 60, rd, 20, rd * 0.8, 0, r() * 3, 0), k === 0 ? [0.8, 0.95, 0.95] : [0.5, 0.78, 0.8]); }
        B.add(gOpen(), mat(0, 2, 0, W * 0.51, 3, W * 0.41), [0.3, 1.6, 1.6]);
        var grp = new T.Group(); grp.add(new T.Mesh(B.geo(), cloudMat)); grp.userData.tris = B.tris(); return grp;
      }
      call(ctx, 'replaceIslands', island);
      call(ctx, 'replaceClouds', cloud);

      // ---------- path placement helper ----------
      var path = ctx.path || [], NP = Math.max(1, Math.min(path.length, (ctx.N || path.length) + 1));
      function spot(idx, off, up) {
        var s = path[clamp(idx, 0, NP - 1)] || { p: [0, 0, 0], r: [1, 0, 0] };
        return { x: s.p[0] + s.r[0] * off, y: s.p[1] + up, z: s.p[2] + s.r[2] * off };
      }

      // ---------- tall floating monoliths ----------
      var mono = [], K = 20;
      for (i = 0; i < K; i++) {
        var side = i % 2 ? 1 : -1, off = side * (2300 + rnd() * 2600), sp = spot(Math.floor((i + 0.5) / K * NP), off, 900 + rnd() * 1500);
        var h = 1500 + rnd() * 3500, w = 220 + rnd() * 200, Bm = new Builder(), Gm = new Builder(), kk;
        Bm.add(gHex(), mat(0, 0, 0, w, h, w * 0.8), null, function (ly) { var y = ly + 1; return (y > 0.6 && y < 0.64) ? CR : (y > 0.2 && y < 0.23) ? TL : mixc(DK, SL, y); });
        Bm.add(gTip(), mat(0, -h, 0, w * 0.5, h * 0.12, w * 0.4), DK);
        for (kk = 0; kk < 6; kk++) { var an = kk * Math.PI / 3 + Math.PI / 6; Gm.add(gBox(), mat(Math.cos(an) * w * 0.86, -h * 0.5, Math.sin(an) * w * 0.7, 6, h * 0.92, 6), kk % 3 ? GT : GC); }
        Gm.add(gOpen(), mat(0, -h * 0.62, 0, w * 1.02, 14, w * 0.82), GC); Gm.add(gOpen(), mat(0, 2, 0, w * 1.02, 12, w * 0.82), GT);
        Bm.add(gOct(), mat(w * 1.9, -h * 0.3, 0, 60, 120, 60, 0, 0, 0.4), WH); Gm.add(gOct(), mat(w * 1.9, -h * 0.3, 0, 22, 70, 22, 0, 0, 0.4), GT);
        var g = new T.Group(); g.add(new T.Mesh(Bm.geo(), panelMat)); g.add(new T.Mesh(Gm.geo(), iriGlow));
        g.position.set(sp.x, sp.y + h, sp.z); g.rotation.y = rnd() * 3; call(ctx, 'add', g); mono.push({ g: g, y: sp.y + h, ph: i * 1.3 });
      }
      // ---------- far silhouettes (aerial perspective through scene fog) ----------
      var Bs = new Builder(), Gs = new Builder(), SK = 28;
      for (i = 0; i < SK; i++) {
        var sd = rnd() < 0.5 ? -1 : 1, sp2 = spot(Math.floor(rnd() * NP), sd * (7500 + rnd() * 7000), -600 + rnd() * 400), hh = 2500 + rnd() * 3500, ww = 350 + rnd() * 500, t0;
        var sc = [0.03, 0.09, 0.11];
        for (t0 = 0; t0 < 3; t0++) Bs.add(gHex(), mat(sp2.x, sp2.y + hh * (0.45 + t0 * 0.3) , sp2.z, ww * (1 - t0 * 0.3), hh * (0.45 + t0 * 0.25), ww * (1 - t0 * 0.3), 0, i, 0), sc);
        if (i % 3 === 0) Bs.add(gOct(), mat(sp2.x + ww * 1.4, sp2.y + hh * 0.9, sp2.z, ww * 0.3, ww * 0.7, ww * 0.3), sc);
        Gs.add(gBox(), mat(sp2.x, sp2.y + hh * 1.2, sp2.z, 30, 30, 30), i % 2 ? GC : GT);
      }
      var silM = new T.Mesh(Bs.geo(), dark); silM.frustumCulled = false; call(ctx, 'add', silM);
      var silG = new T.Mesh(Gs.geo(), iriGlow); silG.frustumCulled = false; call(ctx, 'add', silG);

      // ---------- floating tactical platforms: crates, planters, satellite dishes; CC0 shutter panels + sacks (vtac pack) ----------
      var PLN = 16, PB = new Builder(), PG = new Builder(), gDish = G('dish', function () { return new T.SphereGeometry(1, 14, 6, 0, TAU, 0, 1.0); });
      var vtacOK = !!(window.NatureKit && window.NaturePacks && NaturePacks.vtac), shGeo = vtacOK ? NatureKit.geometry('vtac', 'vtac_shutter') : null, bagGeo = vtacOK ? NatureKit.geometry('vtac', 'vtac_cement') : null;
      var cbase = (window.NATURE_BASE || 'nature/'), shMat = null, bagMat = null;
      function ccMat(file) { var t = own(new T.TextureLoader().load(cbase + 'tex/' + file + '.jpg')); t.colorSpace = T.SRGBColorSpace; t.flipY = false; return own(new T.MeshLambertMaterial({ map: t, side: T.DoubleSide })); }
      if (shGeo) shMat = ccMat('vtac_rollershutter');
      if (bagGeo) bagMat = ccMat('vtac_cement_bag');
      var crateFn = function (ly, ny) { return ny > 0.9 ? WH : (ly > -0.06 && ly < 0.06) ? CR : SL; };
      var slabFn = function (ly, ny) { return ny > 0.9 ? SL : DK; };
      var potFn = function (ly, ny) { return ny > 0.9 ? DK : WH; };
      for (i = 0; i < PLN; i++) {
        var sgn = i % 2 ? 1 : -1, pidx2 = Math.floor((i + 0.5) / PLN * NP), pa = spot(pidx2, sgn * (1700 + rnd() * 1200), 0), py = pa.y - 150, pr = rnd() * TAU, hw = 230 + rnd() * 60, k2;
        var lat2 = (path[clamp(pidx2, 0, NP - 1)] || { r: [1, 0, 0] }).r;
        pa.r = lat2;
        PB.add(gBox(), mat(pa.x, py - 40, pa.z, hw * 2, 80, hw * 2, 0, pr, 0), null, slabFn);
        PG.add(gBox(), mat(pa.x, py + 1, pa.z, hw * 1.9, 1.5, hw * 1.9, 0, pr, 0), GT);
        for (k2 = 0; k2 < 2 + Math.floor(rnd() * 2); k2++) {
          var cs = 70 + rnd() * 30;
          PB.add(gBox(), mat(pa.x + (rnd() - 0.5) * hw * 1.2, py + cs / 2, pa.z + (rnd() - 0.5) * hw * 1.2, cs, cs, cs, 0, pr + k2 * 0.3, 0), null, crateFn);
        }
        var px0 = pa.x + (rnd() - 0.5) * hw, pz0 = pa.z + (rnd() - 0.5) * hw;
        PB.add(gHex(), mat(px0, py, pz0, 46, 46, 46), null, potFn);
        PB.add(gOct(), mat(px0, py + 76, pz0, 44, 40, 44, 0, pr, 0), TL);
        if (rnd() < 0.45) {
          var dx0 = pa.x + (rnd() - 0.5) * hw * 0.9, dz0 = pa.z + (rnd() - 0.5) * hw * 0.9;
          PB.add(gBox(), mat(dx0, py + 80, dz0, 8, 160, 8), WH);
          PB.add(gDish(), mat(dx0, py + 170, dz0, 95, 60, 95, -1.2, pr, 0), WH);
          PG.add(gBox(), mat(dx0, py + 170, dz0, 6, 6, 6), GC);
        }
        if (shGeo && shMat && rnd() < 0.8) {
          var shm = new T.Mesh(shGeo, shMat);
          shm.position.set(pa.x - pa.r[0] * sgn * hw * 0.8, py, pa.z - pa.r[2] * sgn * hw * 0.8);
          shm.rotation.y = Math.atan2(pa.r[0], pa.r[2]); shm.scale.setScalar(620 / Math.max(0.01, shGeo.userData.h));
          call(ctx, 'add', shm);
        }
        if (bagGeo && bagMat) for (k2 = 0; k2 < 2; k2++) {
          var bm = new T.Mesh(bagGeo, bagMat);
          bm.position.set(pa.x + (rnd() - 0.5) * hw * 1.2, py, pa.z + (rnd() - 0.5) * hw * 1.2); bm.rotation.y = rnd() * TAU; bm.scale.setScalar(80 / Math.max(0.01, bagGeo.userData.h));
          call(ctx, 'add', bm);
        }
      }
      var pmA = new T.Mesh(PB.geo(), panelMat), pmB = new T.Mesh(PG.geo(), iriGlow); call(ctx, 'add', pmA); call(ctx, 'add', pmB);

      // ---------- ring markers ----------
      var RN = 26, ringGeo = own(new T.TorusGeometry(1, 0.012, 6, 56)), inst = new T.InstancedMesh(ringGeo, iriRing, RN), rp = [], dm = new T.Object3D();
      inst.frustumCulled = false;
      for (i = 0; i < RN; i++) { var rs = spot(Math.floor(rnd() * NP), (rnd() < 0.5 ? -1 : 1) * (1900 + rnd() * 1800), 500 + rnd() * 1400); rp.push({ x: rs.x, y: rs.y, z: rs.z, s: 250 + rnd() * 450, ph: rnd() * 6 }); }
      call(ctx, 'add', inst);

      // ---------- valley mist sheets ----------
      var mc = mkCanvas(128, 128), mg = mc.getContext('2d'), grad = mg.createRadialGradient(64, 64, 4, 64, 64, 64);
      grad.addColorStop(0, 'rgba(255,255,255,0.9)'); grad.addColorStop(1, 'rgba(255,255,255,0)');
      mg.fillStyle = grad; mg.fillRect(0, 0, 128, 128);
      var mistTex = own(new T.CanvasTexture(mc));
      var mistMat = own(new T.MeshBasicMaterial({ map: mistTex, color: new T.Color(0.35, 0.62, 0.66), transparent: true, opacity: 0.22, depthWrite: false, fog: false }));
      var MN = 32, mist = new T.InstancedMesh(own(new T.PlaneGeometry(1, 1)), mistMat, MN);
      for (i = 0; i < MN; i++) {
        var ms = spot(Math.floor(i / MN * NP), (i % 2 ? 1 : -1) * (3300 + rnd() * 2500), 80 + rnd() * 300), sz = 2000 + rnd() * 1800;
        dm.position.set(ms.x, ms.y, ms.z); dm.rotation.set(-Math.PI / 2, 0, rnd() * 6); dm.scale.set(sz, sz, 1); dm.updateMatrix(); mist.setMatrixAt(i, dm.matrix);
      }
      mist.frustumCulled = false; mist.renderOrder = -1; call(ctx, 'add', mist);

      // ---------- cube/diamond motes ----------
      var PN = 480, pos = new Float32Array(PN * 3), vel = new Float32Array(PN * 3), pc = new Float32Array(PN * 3), BOX = 5000;
      var pal = [[0.5, 3, 2.8], [1.4, 1.4, 1.4], [3, 0.5, 0.8]];
      for (i = 0; i < PN; i++) {
        pos[i * 3] = (rnd() - 0.5) * BOX; pos[i * 3 + 1] = (rnd() - 0.5) * BOX * 0.6; pos[i * 3 + 2] = (rnd() - 0.5) * BOX;
        vel[i * 3] = (rnd() - 0.5) * 40; vel[i * 3 + 1] = 10 + rnd() * 30; vel[i * 3 + 2] = (rnd() - 0.5) * 40;
        var pcl = pal[rnd() < 0.7 ? 0 : rnd() < 0.7 ? 1 : 2]; pc[i * 3] = pcl[0]; pc[i * 3 + 1] = pcl[1]; pc[i * 3 + 2] = pcl[2];
      }
      var pg = own(new T.BufferGeometry()); pg.setAttribute('position', new T.BufferAttribute(pos, 3)); pg.setAttribute('color', new T.BufferAttribute(pc, 3));
      var pm = own(new T.PointsMaterial({ size: 14, sizeAttenuation: true, vertexColors: true, transparent: true, opacity: 0.9, blending: T.AdditiveBlending, depthWrite: false, fog: false }));
      var pts = new T.Points(pg, pm); pts.frustumCulled = false; call(ctx, 'add', pts);

      call(ctx, 'addAnimated', function (t, dt) {
        var i, q, cam = ctx.camera ? ctx.camera.position : null, cx = cam ? cam.x : 0, cy = cam ? cam.y : 0, cz = cam ? cam.z : 0, d = dt || 0.016, H = BOX / 2;
        iriGlow.uniforms.uTime.value = t; iriRing.uniforms.uTime.value = t;
        for (i = 0; i < mono.length; i++) { mono[i].g.position.y = mono[i].y + Math.sin(t * 0.4 + mono[i].ph) * 60; mono[i].g.rotation.y += 0.0015; }
        for (i = 0; i < RN; i++) { q = rp[i]; dm.position.set(q.x, q.y + Math.sin(t * 0.4 + q.ph) * 30, q.z); dm.rotation.set(Math.PI / 2 + Math.sin(t * 0.3 + q.ph) * 0.4, t * 0.2 + q.ph, 0); dm.scale.set(q.s, q.s, q.s); dm.updateMatrix(); inst.setMatrixAt(i, dm.matrix); }
        inst.instanceMatrix.needsUpdate = true;
        for (i = 0; i < PN; i++) {
          var a = i * 3, x = pos[a] + vel[a] * d - cx, y = pos[a + 1] + vel[a + 1] * d - cy, z = pos[a + 2] + vel[a + 2] * d - cz;
          x = ((x + H) % BOX + BOX) % BOX - H; y = ((y + H) % BOX + BOX) % BOX - H; z = ((z + H) % BOX + BOX) % BOX - H;
          pos[a] = x + cx; pos[a + 1] = y + cy; pos[a + 2] = z + cz;
        }
        pg.attributes.position.needsUpdate = true;
      });

      return function () {
        disp.forEach(function (o) { try { o.dispose && o.dispose(); } catch (e) {} });
        try { if (rm && rm.emissiveMap === emisTex) rm.emissiveMap = null; } catch (e) {}
        geos = {};
      };
    }
  };
  (window.ThemePack = window.ThemePack || []).push(theme);
})();
