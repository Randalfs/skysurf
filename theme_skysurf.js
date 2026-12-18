/* theme_skysurf.js - Skysurf (default): golden-hour sea of clouds. Classic script, THREE r160. */
(function () {
  'use strict';
  var T = (typeof THREE !== 'undefined') ? THREE : null;
  if (!T) return;
  var TAU = Math.PI * 2;

  function prng(seed) { var s = (seed >>> 0) || 1; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function smooth(a, b, v) { var t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }
  function call(ctx, name) {
    var a = Array.prototype.slice.call(arguments, 2);
    try { if (ctx && typeof ctx[name] === 'function') return ctx[name].apply(ctx, a); } catch (e) {}
  }
  function mkCanvas(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function C(hex) { var k = new T.Color(hex); return [k.r, k.g, k.b]; }
  function shade(c, m) { return [c[0] * m, c[1] * m, c[2] * m]; }
  function mix(a, b, t) { return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; }
  function canvasTex(c, srgb, repeat) {
    var t = new T.CanvasTexture(c);
    if (repeat) { t.wrapS = T.RepeatWrapping; t.wrapT = T.RepeatWrapping; }
    if (srgb && T.SRGBColorSpace) t.colorSpace = T.SRGBColorSpace;
    t.needsUpdate = true; return t;
  }

  /* periodic value-noise fbm so textures tile seamlessly */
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
    for (o = 0; o < oct; o++) {
      var n = vnoise(w, h, cx << o, cy << o, seed + o * 17);
      for (i = 0; i < out.length; i++) out[i] += n[i] * amp;
      tot += amp; amp *= 0.5;
    }
    for (i = 0; i < out.length; i++) out[i] /= tot;
    return out;
  }

  /* ------------------------------------------------ ramp surface textures */
  function rampMaps() {
    var W = 256, H = 512, n = W * H, i, x, y;
    var n1 = fbm(W, H, 4, 8, 4, 3), n2 = vnoise(W, H, 128, 256, 9), n3 = fbm(W, H, 8, 16, 3, 31), r = prng(41);
    var lav = [0.74, 0.64, 0.94], peach = [1.0, 0.80, 0.72], rose = [1.0, 0.70, 0.80], gold = [1.0, 0.84, 0.42];
    var A = new Float32Array(n * 3), Hh = new Float32Array(n), R = new Float32Array(n), E = new Float32Array(n);
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
      var k = y * W + x, u = x / W;
      var tone = clamp(u + (n1[k] - 0.5) * 0.45, 0, 1);
      var base = mix(mix(lav, rose, smooth(0.0, 0.5, tone)), peach, smooth(0.45, 1.0, tone));
      var px = x % 128, py = y % 128, ds = Math.min(px, 127 - px, py, 127 - py);
      var seam = 1 - smooth(0, 3.5, ds), bev = smooth(3, 8, ds) * (1 - smooth(8, 14, ds));
      var dia = Math.abs(px - 63.5) + Math.abs(py - 63.5), inl = (1 - smooth(21, 24, dia)) * smooth(15, 18, dia);
      var inl2 = (1 - smooth(9, 11, dia));
      var cen = 1 - smooth(1.2, 2.6, Math.abs(x - 127.5));
      var edge = (1 - smooth(1.0, 2.4, Math.abs(x - 6))) + (1 - smooth(1.0, 2.4, Math.abs(x - 249)));
      edge = clamp(edge, 0, 1);
      var cl = shade(base, 0.9 + n1[k] * 0.2 + (n3[k] - 0.5) * 0.1);
      cl = mix(cl, [1, 1, 1], bev * 0.14 + smooth(0.62, 0.8, n3[k]) * 0.08);
      cl = mix(cl, shade(base, 0.52), seam * 0.8);
      var g = clamp(inl * 0.9 + inl2 * 0.6 + cen * 0.7 + edge * 0.8, 0, 1);
      cl = mix(cl, gold, g);
      A[k * 3] = cl[0]; A[k * 3 + 1] = cl[1]; A[k * 3 + 2] = cl[2];
      Hh[k] = 0.5 - seam * 0.4 + bev * 0.06 + g * 0.12 + n1[k] * 0.07 + n2[k] * 0.015;
      R[k] = clamp(0.42 + n2[k] * 0.16 + n3[k] * 0.14 - g * 0.22 + seam * 0.25, 0.12, 1);
      E[k] = g * 0.8;
    }
    // sparkle flecks (bright, glossy)
    for (i = 0; i < 160; i++) {
      var sx = Math.floor(r() * W), sy = Math.floor(r() * H), sk = sy * W + sx;
      A[sk * 3] += 0.45; A[sk * 3 + 1] += 0.42; A[sk * 3 + 2] += 0.38; R[sk] = 0.12; Hh[sk] += 0.08;
    }
    var ca = mkCanvas(W, H), cn = mkCanvas(W, H), cr = mkCanvas(W, H), ce = mkCanvas(W, H);
    var ga = ca.getContext('2d'), gn = cn.getContext('2d'), gr = cr.getContext('2d'), ge = ce.getContext('2d');
    var ia = ga.createImageData(W, H), inn = gn.createImageData(W, H), ir = gr.createImageData(W, H), ie = ge.createImageData(W, H);
    for (i = 0; i < n; i++) {
      ia.data[i * 4] = clamp(A[i * 3], 0, 1) * 255; ia.data[i * 4 + 1] = clamp(A[i * 3 + 1], 0, 1) * 255; ia.data[i * 4 + 2] = clamp(A[i * 3 + 2], 0, 1) * 255; ia.data[i * 4 + 3] = 255;
      var rv = clamp(R[i], 0, 1) * 255; ir.data[i * 4] = rv; ir.data[i * 4 + 1] = rv; ir.data[i * 4 + 2] = rv; ir.data[i * 4 + 3] = 255;
      var ev = clamp(E[i], 0, 1); ie.data[i * 4] = 255 * ev; ie.data[i * 4 + 1] = 200 * ev; ie.data[i * 4 + 2] = 90 * ev; ie.data[i * 4 + 3] = 255;
    }
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
      var xl = (x + W - 1) % W, xr = (x + 1) % W, yu = (y + H - 1) % H, yd = (y + 1) % H;
      var dx = (Hh[y * W + xr] - Hh[y * W + xl]) * 3.5, dy = (Hh[yd * W + x] - Hh[yu * W + x]) * 3.5;
      var l = Math.sqrt(dx * dx + dy * dy + 1), o = (y * W + x) * 4;
      inn.data[o] = (-dx / l * 0.5 + 0.5) * 255; inn.data[o + 1] = (dy / l * 0.5 + 0.5) * 255; inn.data[o + 2] = (1 / l * 0.5 + 0.5) * 255; inn.data[o + 3] = 255;
    }
    ga.putImageData(ia, 0, 0); gn.putImageData(inn, 0, 0); gr.putImageData(ir, 0, 0); ge.putImageData(ie, 0, 0);
    return { map: ca, normalMap: cn, roughnessMap: cr, emissive: ce };
  }

  function fallTexture() {
    var c = mkCanvas(64, 256), g = c.getContext('2d'), r = prng(7), i;
    g.fillStyle = '#000'; g.fillRect(0, 0, 64, 256);
    for (i = 0; i < 40; i++) {
      var x = r() * 64, w = 1 + r() * 4, y = r() * 256, h = 40 + r() * 120, a = 0.25 + r() * 0.6;
      var gr = g.createLinearGradient(0, y, 0, y + h);
      gr.addColorStop(0, 'rgba(190,235,255,0)'); gr.addColorStop(0.5, 'rgba(225,250,255,' + a + ')'); gr.addColorStop(1, 'rgba(190,235,255,0)');
      g.fillStyle = gr; g.fillRect(x, y, w, h); g.fillRect(x - 64, y, w, h); g.fillRect(x, y - 256, w, h); g.fillRect(x, y + 256, w, h);
    }
    return canvasTex(c, true, true);
  }
  function dotTex() {
    var c = mkCanvas(64, 64), g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,0.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return canvasTex(c, true, false);
  }
  /* cloud puff sprite: warm bright upper rim, rose middle, violet underside */
  function cloudTex(seed) {
    var c = mkCanvas(256, 128), g = c.getContext('2d'), r = prng(seed), i;
    for (i = 0; i < 13; i++) {
      var x = 40 + r() * 176, y = 52 + r() * 34 - Math.abs(x - 128) * 0.14, rad = 22 + r() * 34;
      var gr = g.createRadialGradient(x, y, 0, x, y, rad);
      gr.addColorStop(0, 'rgba(255,255,255,0.62)'); gr.addColorStop(0.55, 'rgba(255,255,255,0.26)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    g.globalCompositeOperation = 'source-atop';
    var sh = g.createLinearGradient(0, 12, 0, 118);
    sh.addColorStop(0, 'rgba(255,244,214,1)'); sh.addColorStop(0.35, 'rgba(255,214,200,1)'); sh.addColorStop(0.7, 'rgba(200,150,190,1)'); sh.addColorStop(1, 'rgba(120,90,170,1)');
    g.fillStyle = sh; g.fillRect(0, 0, 256, 128);
    g.globalCompositeOperation = 'source-over';
    return canvasTex(c, true, false);
  }

  /* -------------------------------------------------------- geometry merge */
  var _v = new T.Vector3(), _n = new T.Vector3(), _e = new T.Euler(), _q = new T.Quaternion(), _p = new T.Vector3(), _s = new T.Vector3();
  function mat4(x, y, z, sx, sy, sz, rx, ry, rz) {
    _e.set(rx || 0, ry || 0, rz || 0); _q.setFromEuler(_e); _p.set(x, y, z); _s.set(sx, sy, sz);
    return new T.Matrix4().compose(_p, _q, _s);
  }
  var GC = {};
  function cached(key, fn) { return GC[key] || (GC[key] = fn()); }
  function ni(g) { return g.index ? g.toNonIndexed() : g; }
  function gCone(seg) { return cached('c' + seg, function () { var g = new T.ConeGeometry(1, 1, seg, 1, true); g.translate(0, 0.5, 0); return ni(g); }); }
  function gTrunk() { return cached('t', function () { var g = new T.CylinderGeometry(0.6, 1, 1, 5, 1, true); g.translate(0, 0.5, 0); return ni(g); }); }
  function gIco() { return cached('i', function () { return ni(new T.IcosahedronGeometry(1, 0)); }); }
  function gOcta() { return cached('o', function () { return ni(new T.OctahedronGeometry(1, 0)); }); }

  function Builder(mats) { this.mats = mats; this.b = {}; }
  Builder.prototype.bk = function (k) { return this.b[k] || (this.b[k] = { pos: [], nor: [], col: [], uv: [] }); };
  /* col: [r,g,b] or fn(localY)->[r,g,b]; sway: world amplitude at the top (weight by local y: mode 'y' 0..1, 's' -1..1) */
  Builder.prototype.add = function (geo, key, m, col, sway, mode) {
    var b = this.bk(key), P = geo.attributes.position.array, N = geo.attributes.normal.array, nm = new T.Matrix3().getNormalMatrix(m), i, c;
    for (i = 0; i < P.length / 3; i++) {
      var ly = P[i * 3 + 1];
      _v.set(P[i * 3], ly, P[i * 3 + 2]).applyMatrix4(m); b.pos.push(_v.x, _v.y, _v.z);
      _n.set(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]).applyMatrix3(nm).normalize(); b.nor.push(_n.x, _n.y, _n.z);
      c = typeof col === 'function' ? col(ly) : col; b.col.push(c[0], c[1], c[2]);
      var w = mode === 's' ? (ly + 1) * 0.5 : clamp(ly, 0, 1);
      b.uv.push(sway ? sway * w * w : 0, 0);
    }
  };
  Builder.prototype.tri = function (key, a, b, c, col, nrm, uvs) {
    var bk = this.bk(key);
    var ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    var g = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx], l = Math.sqrt(g[0] * g[0] + g[1] * g[1] + g[2] * g[2]) || 1;
    g = [g[0] / l, g[1] / l, g[2] / l];
    var nn = nrm || g, flip = (g[0] * nn[0] + g[1] * nn[1] + g[2] * nn[2]) < 0;
    var Pp = flip ? [a, c, b] : [a, b, c], cc = Array.isArray(col[0]) ? (flip ? [col[0], col[2], col[1]] : col) : null;
    var UV = uvs ? (flip ? [uvs[0], uvs[2], uvs[1]] : uvs) : null;
    for (var k = 0; k < 3; k++) {
      bk.pos.push(Pp[k][0], Pp[k][1], Pp[k][2]); bk.nor.push(nn[0], nn[1], nn[2]);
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
  function polar(rnd, R) { var a = rnd() * TAU, r = Math.sqrt(rnd()) * R; return [Math.cos(a) * r, Math.sin(a) * r]; }

  /* ---------------------------------------------------------------- theme */
  function skysurfTheme() {
    var maps = null, texs = null, mats = null, uTime = { value: 0 }, clouds = null;

    function ensure() {
      if (mats) return;
      maps = rampMaps();
      texs = { fall: fallTexture(), dot: dotTex(), cloud: [cloudTex(3), cloudTex(8), cloudTex(21)], emis: canvasTex(maps.emissive, true, true) };
      function swayed(m, translucent) {
        m.onBeforeCompile = function (sh) {
          sh.uniforms.uTime = uTime;
          sh.vertexShader = sh.vertexShader.replace('#include <begin_vertex>',
            '#include <begin_vertex>\n' +
            'float swW = uv.x;\n' +
            'transformed.x += sin(uTime * 1.7 + position.x * 0.02 + modelMatrix[3].x * 0.01 + modelMatrix[3].z * 0.007) * swW;\n' +
            'transformed.z += cos(uTime * 1.3 + position.z * 0.02 + modelMatrix[3].z * 0.01) * swW * 0.7;');
          sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader;
          if (translucent) {
            sh.fragmentShader = sh.fragmentShader.replace('#include <opaque_fragment>',
              '#if NUM_DIR_LIGHTS > 0\n' +
              'vec3 trV = normalize(vViewPosition);\n' +
              'float trT = pow(max(dot(directionalLights[0].direction, -trV), 0.0), 3.0);\n' +
              'float trR = pow(1.0 - abs(dot(normalize(normal), trV)), 2.5);\n' +
              'outgoingLight += diffuseColor.rgb * vec3(1.0, 0.82, 0.38) * (trT * 1.5 + trR * 0.25);\n' +
              '#endif\n#include <opaque_fragment>');
          }
        };
        return m;
      }
      var water = new T.MeshBasicMaterial({ map: texs.fall, vertexColors: true, transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide });
      water.onBeforeCompile = function (sh) {
        sh.uniforms.uTime = uTime;
        sh.vertexShader = 'uniform float uTime;\n' + sh.vertexShader.replace('#include <uv_vertex>',
          '#include <uv_vertex>\n#ifdef USE_MAP\nfloat fph = fract(sin(dot(modelMatrix[3].xz, vec2(12.9898, 78.233))) * 43758.5453);\n' +
          'vMapUv.y += uTime * (0.35 + fph * 0.5) + fph * 9.0;\nvMapUv.x += fph * 3.0;\n#endif');
      };
      mats = {
        rock: new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true }),
        grass: swayed(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, flatShading: true, side: T.DoubleSide }), true),
        leaf: swayed(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.65, flatShading: true }), true),
        wood: swayed(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, flatShading: true }), false),
        glow: new T.MeshBasicMaterial({ vertexColors: true }),
        water: water,
        lantern: new T.SpriteMaterial({ map: texs.dot, color: 0xffb060, transparent: true, blending: T.AdditiveBlending, depthWrite: false, opacity: 0.9 }),
        cloud: [0xfff2e2, 0xffd9d0, 0xe6d2ff].map(function (c) { return new T.SpriteMaterial({ map: texs.cloud[0], color: c, transparent: true, opacity: 0.8, depthWrite: false }); }),
        islandCloud: texs.cloud.map(function (t) { return new T.SpriteMaterial({ map: t, color: 0xfff0e2, transparent: true, opacity: 0.85, depthWrite: false }); })
      };
    }

    function island(TH, rnd, S) {
      var B = new Builder({ rock: mats.rock, grass: mats.grass, leaf: mats.leaf, wood: mats.wood, glow: mats.glow, water: mats.water });
      var N = 10, K = 6, i, j, D = S * (0.95 + rnd() * 0.55), rings = [{ y: 0, r: S * 0.985 }, { y: -S * 0.07, r: S * 0.95 }];
      for (i = 1; i <= K; i++) { var t = i / K; rings.push({ y: -S * 0.07 - D * Math.pow(t, 1.05), r: i === K ? 0 : S * 0.95 * (1 - Math.pow(t, 1.25)) * (0.95 + rnd() * 0.1) }); }
      var strata = [[0.62, 0.48, 0.46], [0.74, 0.56, 0.5], [0.52, 0.4, 0.46], [0.8, 0.62, 0.52], [0.46, 0.36, 0.48], [0.64, 0.5, 0.5]], warm = 0.92 + rnd() * 0.2;
      var pts = [], off0 = rnd() * 3;
      for (i = 0; i < rings.length; i++) {
        var row = [], off = off0 + i * 0.3;
        for (j = 0; j < N; j++) {
          var a = j / N * TAU + off, rr = rings[i].r * (rings[i].r === 0 ? 0 : 1 + (rnd() - 0.5) * 0.2);
          row.push([Math.cos(a) * rr, rings[i].y + (rings[i].r === 0 ? 0 : (rnd() - 0.5) * S * 0.04), Math.sin(a) * rr]);
        }
        pts.push(row);
      }
      var gHi = mix(C(0x93dc6a), C(0xc8e07a), rnd() * 0.5), gLo = mix(C(0x3f9c5a), C(0x5aa860), rnd() * 0.5);
      var top = [0, 0, 0];
      for (j = 0; j < N; j++) B.tri('rock', top, pts[0][j], pts[0][(j + 1) % N], [gHi, gLo, gLo], [0, 1, 0]);
      for (i = 0; i < rings.length - 1; i++) {
        var bc = i === 0 ? C(0x5fae58) : i === 1 ? C(0x7a5a3a) : shade(strata[(i + Math.floor(rnd() * 2)) % strata.length], warm);
        var cy = (rings[i].y + rings[i + 1].y) / 2;
        for (j = 0; j < N; j++) {
          var j2 = (j + 1) % N, a0 = pts[i][j], a1 = pts[i][j2], b0 = pts[i + 1][j], b1 = pts[i + 1][j2];
          var sh1 = shade(bc, 0.92 + rnd() * 0.16), sh2 = shade(bc, 0.9 + rnd() * 0.16);
          var m1 = [(a0[0] + a1[0] + b0[0]) / 3, (a0[1] + a1[1] + b0[1]) / 3 - cy, (a0[2] + a1[2] + b0[2]) / 3];
          var l1 = Math.sqrt(m1[0] * m1[0] + m1[2] * m1[2]) || 1;
          var nrm = [m1[0] / l1, 0.2, m1[2] / l1];
          B.tri('rock', a0, a1, b0, sh1, nrm);
          if (rings[i + 1].r !== 0) B.tri('rock', a1, b1, b0, sh2, nrm);
        }
      }
      // real CC0 nature (Kenney Nature Kit) baked into this island's merged meshes: no extra draw calls, no per-frame JS
      var placed = false;
      if (window.NatureKit && window.NaturePacks && window.NaturePacks.kenney_nature) {
        var KP = 'kenney_nature', SKP = { leafsGreen: 0x74d65e, leafsDark: 0x3fae68, grass: 0x95e86c, woodBark: 0x8a6650, woodBarkDark: 0x6e4f44, wood: 0x9a7255, dirt: 0x8a6a52, dirtDark: 0x6e5448, stone: 0xa89cb8, stoneDark: 0x877b9c, colorRed: 0xff7a8e, colorYellow: 0xffd36b, colorPurple: 0xb98cf0, colorTan: 0xf0c8a0, colorWhite: 0xfff4ec };
        var put = function (ids, n, hLo, hHi, key, rad, sway, tilt) {
          for (var q = 0; q < n; q++) {
            var id = ids[Math.floor(rnd() * ids.length)], g = NatureKit.geometry(KP, id, SKP, 'sky'); if (!g) continue;
            var pp = polar(rnd, S * rad), hh = S * (hLo + rnd() * (hHi - hLo)), sc = hh / Math.max(0.01, g.userData.h), m = mat4(pp[0], -hh * 0.03, pp[1], sc, sc, sc, (rnd() - 0.5) * (tilt || 0), rnd() * TAU, (rnd() - 0.5) * (tilt || 0));
            var ix = g.index.array, P = g.attributes.position, Nn = g.attributes.normal, Co = g.attributes.color, nm = new T.Matrix3().getNormalMatrix(m), bk = B.bk(key), jt = 0.88 + rnd() * 0.24, k, vi;
            for (k = 0; k < ix.length; k++) {
              vi = ix[k]; var ly = P.getY(vi);
              _v.set(P.getX(vi), ly, P.getZ(vi)).applyMatrix4(m); bk.pos.push(_v.x, _v.y, _v.z);
              _n.set(Nn.getX(vi), Nn.getY(vi), Nn.getZ(vi)).applyMatrix3(nm).normalize(); bk.nor.push(_n.x, _n.y, _n.z);
              bk.col.push(Co.getX(vi) * jt, Co.getY(vi) * jt, Co.getZ(vi) * jt);
              var w = clamp(ly / g.userData.h, 0, 1); bk.uv.push(sway ? sway * hh * w * w : 0, 0);
            }
          }
        };
        var big = S > 420;
        put(['tree_fat', 'tree_default', 'tree_oak'], 2 + Math.floor(rnd() * (big ? 3 : 2)), 0.2, 0.34, 'leaf', 0.7, 0.05, 0.08);
        put(['plant_bush', 'plant_bushLarge', 'plant_bushLargeTriangle'], 3 + Math.floor(rnd() * 3), 0.07, 0.12, 'leaf', 0.82, 0.04, 0.1);
        put(['plant_flatTall'], 3, 0.06, 0.1, 'grass', 0.85, 0.08, 0.1);
        put(['flower_redA', 'flower_yellowA', 'flower_purpleA'], 5 + Math.floor(rnd() * 3), 0.04, 0.07, 'grass', 0.85, 0.12, 0.2);
        put(['rock_smallA', 'rock_largeA', 'rock_tallA'], 2, 0.05, 0.1, 'rock', 0.85, 0, 0.3);
        if (rnd() < 0.5) put(['mushroom_redGroup'], 1, 0.04, 0.07, 'grass', 0.7, 0, 0.1);
        placed = true;
      }
      if (!placed) {
      // fallback: simple grass tufts / trees
      var tuftC = [C(0x4fb85a), C(0x9ad85a), C(0x3a9c58)], hS = S * 0.04;
      for (i = 0; i < 16; i++) {
        var p = polar(rnd, S * 0.9), h = hS * (0.7 + rnd() * 0.8), c0 = tuftC[i % 3];
        B.add(gCone(3), 'grass', mat4(p[0], 0, p[1], h * 0.22, h, h * 0.22, 0, rnd() * 3, 0), function (ly) { return [c0[0] * (0.55 + ly * 0.7), c0[1] * (0.55 + ly * 0.65), c0[2] * (0.6 + ly * 0.5)]; }, h * 0.28, 'y');
      }
      for (i = 0; i < 3; i++) {
        var q = polar(rnd, S * 0.76), th = S * (0.14 + rnd() * 0.12);
        B.add(gTrunk(), 'wood', mat4(q[0], 0, q[1], th * 0.07, th * 0.34, th * 0.07), C(0x6a4a3c), 0, 'y');
        B.add(gCone(5), 'leaf', mat4(q[0], th * 0.2, q[1], th * 0.3, th * 0.6, th * 0.3, 0, rnd() * 3, 0), C(0x3fa860), 0, 'y');
      }
      }
      // leaf litter
      var litC = [C(0xe8a040), C(0xd8704a), C(0xf0c060)];
      for (i = 0; i < 8; i++) { var lp = polar(rnd, S * 0.85), ls = S * 0.012; B.add(gOcta(), 'glow', mat4(lp[0], ls * 0.12, lp[1], ls, ls * 0.12, ls * 0.6, 0, rnd() * 3, 0), shade(litC[i % 3], 0.8)); }
      // boulders
      if (!placed) for (i = 0; i < 2; i++) { var bp = polar(rnd, S * 0.85), bs = S * (0.04 + rnd() * 0.04); B.add(gIco(), 'rock', mat4(bp[0], bs * 0.2, bp[1], bs, bs * 0.7, bs, rnd(), rnd() * 3, 0), C(0x9a8a90)); }
      // glowing crystals
      if (rnd() < 0.65) {
        var cc = [[0.9, 2.2, 3.0], [3.0, 1.2, 2.2], [3.0, 2.4, 0.9]][Math.floor(rnd() * 3)], cp = polar(rnd, S * 0.6), cn = 2 + Math.floor(rnd() * 3);
        for (i = 0; i < cn; i++) { var ch = S * (0.07 + rnd() * 0.08); B.add(gOcta(), 'glow', mat4(cp[0] + (rnd() - 0.5) * S * 0.08, ch * 0.9, cp[1] + (rnd() - 0.5) * S * 0.08, ch * 0.28, ch, ch * 0.28, (rnd() - 0.5) * 0.5, rnd() * 3, (rnd() - 0.5) * 0.5), cc); }
      }
      // waterfall (own phase from island position in shader)
      if (rnd() < 0.4) {
        var ang = rnd() * TAU, ca = Math.cos(ang), sa = Math.sin(ang), w = S * (0.05 + rnd() * 0.05), r0 = S * 0.975, len = D * 0.95 + S * 0.7, v1 = len / 320, tx = -sa, tz = ca;
        var tl = [ca * r0 - tx * w, 2, sa * r0 - tz * w], tr = [ca * r0 + tx * w, 2, sa * r0 + tz * w];
        var bl = [ca * (r0 + S * 0.03) - tx * w * 0.7, -len, sa * (r0 + S * 0.03) - tz * w * 0.7], br = [ca * (r0 + S * 0.03) + tx * w * 0.7, -len, sa * (r0 + S * 0.03) + tz * w * 0.7];
        B.tri('water', tl, tr, bl, [[0.8, 1.1, 1.3], [0.8, 1.1, 1.3], [0, 0, 0]], [0, 0, 1], [[0, 0], [1, 0], [0, v1]]);
        B.tri('water', tr, br, bl, [[0.8, 1.1, 1.3], [0, 0, 0], [0, 0, 0]], [0, 0, 1], [[1, 0], [1, v1], [0, v1]]);
      }
      var grp = B.build();
      if (rnd() < 0.65) {
        var lq = polar(rnd, S * 0.7), ly = S * (0.25 + rnd() * 0.4), lsz = S * 0.035, lb = new Builder({ glow: mats.glow });
        lb.add(gIco(), 'glow', mat4(lq[0], ly, lq[1], lsz, lsz * 1.3, lsz), [1.5, 1.0, 0.5]);
        grp.add(lb.build());
        var sp = new T.Sprite(mats.lantern); sp.position.set(lq[0], ly, lq[1]); sp.scale.set(S * 0.28, S * 0.28, 1); grp.add(sp);
      }
      return grp;
    }

    function cloudBuilder(TH, rnd) {
      var g = new T.Group(), n = 4 + Math.floor(rnd() * 3), i;
      for (i = 0; i < n; i++) {
        var s = new T.Sprite(mats.islandCloud[Math.floor(rnd() * 3)]), w = 1100 * (0.6 + rnd() * 0.9);
        s.position.set((rnd() - 0.5) * 1400, (rnd() - 0.4) * 210, (rnd() - 0.5) * 630);
        s.scale.set(w, w * 0.5, 1); g.add(s);
      }
      return g;
    }

    return {
      id: 'skysurf', name: 'Skysurf (default)',
      apply: function (ctx) {
        ensure();
        call(ctx, 'setSky', [0.2, 0.18, 0.5], [1.0, 0.6, 0.5], [1.0, 0.82, 0.58], 1.5);
        if (ctx.fog) { ctx.fog.near = 3500; ctx.fog.far = 22000; }
        call(ctx, 'setLights', { hemi: 0.9, sun: 1.3, sunColor: 0xffc27a, hemiSky: 0xffbf9f, hemiGround: 0x7a62b0 });
        call(ctx, 'setEnv', 1.0);
        call(ctx, 'setTone', 1.0, 'aces');
        call(ctx, 'setPost', { bloom: 0.6, bloomThreshold: 0.72, saturation: 1.12, contrast: 1.05, exposure: 1.05, tint: [1.05, 1.0, 0.92], lift: [0.02, 0.0, 0.04], vignette: 0.3, grain: 0.02, aberration: 0.0005, speedBlur: 0.45 });
        call(ctx, 'setGodRays', 1.2, [1.0, 0.78, 0.4]);
        call(ctx, 'setHud', { font: "'Trebuchet MS','Segoe UI',sans-serif", accent: '#ffb35c', accent2: '#ff7ab0', text: '#fff6ea' });
        call(ctx, 'recolorRamps', [0xffffff, 0xfff0f6, 0xf2f0ff, 0xfff6e0], 0.82, 1.12);
        call(ctx, 'streakColor', 0xffe2b0);
        if (ctx.rimMat && ctx.rimMat.color) ctx.rimMat.color.setRGB(2.4, 1.6, 0.7);
        else call(ctx, 'rimColor', 0xffc07a);
        var rm = ctx.rampMat;
        if (rm) {
          rm.roughness = 1.0; rm.metalness = 0.06; rm.envMapIntensity = 0.95;
          try { rm.emissiveMap = texs.emis; rm.emissive.setRGB(1, 0.8, 0.45); rm.emissiveIntensity = 0.45; rm.needsUpdate = true; } catch (e) {}
        }
        if (ctx.slabMat) { try { ctx.slabMat.color.setHex(0x4a3d78); ctx.slabMat.roughness = 0.8; ctx.slabMat.metalness = 0.1; } catch (e) {} }
        if (ctx.ringMats) for (var q = 0; q < ctx.ringMats.length; q++) { try { ctx.ringMats[q].color.setHex(0xffd36b); } catch (e) {} }
        call(ctx, 'setRampMaps', { map: maps.map, normalMap: maps.normalMap, roughnessMap: maps.roughnessMap, normalScale: [0.55, 0.55] });
        call(ctx, 'setRampFx', { macro: 0.3, wear: 0.35, detail: 0.35, scale: 1.2, wet: 0, dust: 0, clearcoat: 0.7, clearcoatRoughness: 0.22, sheen: 0.9, sheenColor: [1.0, 0.78, 0.9], iridescence: 0.25, anisotropy: 0.3 });
        call(ctx, 'replaceIslands', island);
        call(ctx, 'replaceClouds', cloudBuilder);

        var rnd = ctx.rnd || Math.random, path = ctx.path || [], PL = path.length, i, j;
        call(ctx, 'addAnimated', function (t, dt) { uTime.value = t; });
        call(ctx, 'addAnimated', function (t) {
          var ch = ctx.clouds && ctx.clouds.children; if (!ch) return;
          for (var k = 0; k < ch.length; k++) {
            var gg = ch[k], u = gg.userData, d = Math.sin(t * 0.05 + k * 1.7) * 160, d2 = Math.cos(t * 0.035 + k) * 20;
            u._dx = u._dx || 0; u._dy = u._dy || 0; gg.position.x += d - u._dx; gg.position.y += d2 - u._dy; u._dx = d; u._dy = d2;
          }
        });

        if (PL > 4) {
          // endless sea of clouds far below + sunlit wisps beside the course
          var sea = new T.Group(), rsea = prng(77), lay;
          for (i = 0; i < 190; i++) {
            var nd = path[Math.floor(i / 190 * (PL - 1))], side = rsea() < 0.5 ? -1 : 1, lo = 1200 + rsea() * 7000, low = i < 120;
            var sp = new T.Sprite(mats.cloud[low ? (rsea() < 0.5 ? 2 : 1) : (rsea() < 0.6 ? 0 : 1)]), sw = low ? 3600 + rsea() * 3400 : 1500 + rsea() * 1800;
            sp.position.set(nd.p[0] + nd.r[0] * lo * side + (rsea() - 0.5) * 2000, nd.p[1] + (low ? -2400 - rsea() * 2000 : -600 + rsea() * 1800), nd.p[2] + nd.r[2] * lo * side + (rsea() - 0.5) * 2000);
            if (!low && lo < 2200) sp.position.y -= 1600;
            sp.scale.set(sw, sw * 0.42, 1); sea.add(sp);
          }
          call(ctx, 'add', sea);
          call(ctx, 'addAnimated', function (t) { sea.position.x = Math.sin(t * 0.03) * 400; sea.position.z = Math.cos(t * 0.024) * 300; });

          // tall glowing crystal spires (hero silhouettes)
          var NS = 28, spire = new T.InstancedMesh(gOcta(), new T.MeshBasicMaterial({ color: 0xffffff }), NS), m4 = new T.Matrix4(), cl = new T.Color();
          var pal = [[1.6, 1.2, 2.6], [2.6, 1.5, 1.2], [2.6, 2.0, 1.0], [1.0, 1.9, 2.5]];
          for (i = 0; i < NS; i++) {
            var sn = path[Math.floor((i + 0.5) / NS * (PL - 1))], sd = i % 2 ? 1 : -1, off = 2300 + rnd() * 2200, hh = 1500 + rnd() * 4000, wd = 160 + rnd() * 240;
            m4.compose(new T.Vector3(sn.p[0] + sn.r[0] * off * sd, sn.p[1] - 400 + hh * 0.5, sn.p[2] + sn.r[2] * off * sd), new T.Quaternion().setFromEuler(new T.Euler((rnd() - 0.5) * 0.1, rnd() * 3, (rnd() - 0.5) * 0.1)), new T.Vector3(wd, hh * 0.5, wd));
            spire.setMatrixAt(i, m4); var pc = pal[i % 4]; cl.setRGB(pc[0], pc[1], pc[2]); spire.setColorAt(i, cl);
          }
          spire.instanceMatrix.needsUpdate = true; if (spire.instanceColor) spire.instanceColor.needsUpdate = true; spire.frustumCulled = false;
          call(ctx, 'add', spire);

          // floating lanterns drifting upward past the valley
          var NL = 70, lpos = new Float32Array(NL * 3), lbase = new Float32Array(NL * 3), lcol = new Float32Array(NL * 3), rl = prng(5);
          for (i = 0; i < NL; i++) {
            var ln = path[Math.floor(rl() * (PL - 1))], ls = rl() < 0.5 ? -1 : 1, lo2 = 1900 + rl() * 3000;
            lbase[i * 3] = ln.p[0] + ln.r[0] * lo2 * ls; lbase[i * 3 + 1] = ln.p[1] + 300 + rl() * 2500; lbase[i * 3 + 2] = ln.p[2] + ln.r[2] * lo2 * ls;
            lcol[i * 3] = 1.6; lcol[i * 3 + 1] = 0.95 + rl() * 0.3; lcol[i * 3 + 2] = 0.4 + rl() * 0.3;
          }
          var lg = new T.BufferGeometry(); lg.setAttribute('position', new T.BufferAttribute(lpos, 3)); lg.setAttribute('color', new T.BufferAttribute(lcol, 3));
          var lpts = new T.Points(lg, new T.PointsMaterial({ size: 190, vertexColors: true, map: texs.dot, transparent: true, blending: T.AdditiveBlending, depthWrite: false, sizeAttenuation: true }));
          lpts.frustumCulled = false; call(ctx, 'add', lpts);
          call(ctx, 'addAnimated', function (t) {
            for (var k = 0; k < NL; k++) {
              lpos[k * 3] = lbase[k * 3] + Math.sin(t * 0.3 + k) * 60; lpos[k * 3 + 1] = lbase[k * 3 + 1] + ((t * 25 + k * 97) % 1800); lpos[k * 3 + 2] = lbase[k * 3 + 2] + Math.cos(t * 0.27 + k * 2) * 60;
            }
            lg.attributes.position.needsUpdate = true;
          });
        }

        // pollen / motes around the camera
        var NP = 500, ppos = new Float32Array(NP * 3), pbase = new Float32Array(NP * 3), pvel = new Float32Array(NP * 3), pcol = new Float32Array(NP * 3), rp = prng(11), SP = 1800, S2 = SP * 2;
        var pcs = [[1.0, 0.82, 0.5], [1.0, 0.7, 0.62], [1.0, 0.95, 0.78]];
        for (i = 0; i < NP; i++) {
          for (j = 0; j < 3; j++) pbase[i * 3 + j] = (rp() - 0.5) * S2 * 2;
          pvel[i * 3] = (rp() - 0.5) * 40; pvel[i * 3 + 1] = 14 * (0.5 + rp()); pvel[i * 3 + 2] = (rp() - 0.5) * 40;
          var pc2 = pcs[Math.floor(rp() * 3)]; pcol[i * 3] = pc2[0]; pcol[i * 3 + 1] = pc2[1]; pcol[i * 3 + 2] = pc2[2];
        }
        var pg = new T.BufferGeometry(); pg.setAttribute('position', new T.BufferAttribute(ppos, 3)); pg.setAttribute('color', new T.BufferAttribute(pcol, 3));
        var ppts = new T.Points(pg, new T.PointsMaterial({ size: 22, vertexColors: true, map: texs.dot, transparent: true, opacity: 0.8, blending: T.AdditiveBlending, depthWrite: false }));
        ppts.frustumCulled = false; call(ctx, 'add', ppts);
        call(ctx, 'addAnimated', function (t) {
          var cam = ctx.camera ? ctx.camera.position : { x: 0, y: 0, z: 0 };
          for (var k = 0; k < NP; k++) for (var a = 0; a < 3; a++) {
            var cc = a === 0 ? cam.x : a === 1 ? cam.y : cam.z, w = pbase[k * 3 + a] + pvel[k * 3 + a] * t - cc;
            w = ((w % S2) + S2) % S2; ppos[k * 3 + a] = cc + w - SP;
          }
          pg.attributes.position.needsUpdate = true;
        });

        // warm sun halo behind the horizon
        var halo = new T.Sprite(new T.SpriteMaterial({ map: texs.dot, color: 0xffa860, transparent: true, blending: T.AdditiveBlending, depthWrite: false, opacity: 0.55, fog: false }));
        halo.scale.set(16000, 16000, 1); call(ctx, 'add', halo);
        call(ctx, 'addAnimated', function () {
          if (ctx.camera) { var cp = ctx.camera.position; halo.position.set(cp.x + 0.5 * 30000 * 0.7, cp.y + 0.45 * 30000 * 0.7, cp.z - 0.6 * 30000 * 0.7); }
        });

        return function () {
          if (!mats) return;
          [texs.fall, texs.dot, texs.emis].concat(texs.cloud).forEach(function (t) { try { t.dispose(); } catch (e) {} });
          ['rock', 'grass', 'leaf', 'wood', 'glow', 'water', 'lantern'].forEach(function (k) { try { mats[k].dispose(); } catch (e) {} });
          mats.cloud.concat(mats.islandCloud).forEach(function (m) { try { m.dispose(); } catch (e) {} });
          try { spireDispose(); } catch (e) {}
          mats = null; texs = null; maps = null;
        };
        function spireDispose() {}
      }
    };
  }

  (window.ThemePack = window.ThemePack || []).push(skysurfTheme());
})();
