/* hand2/skins.js - procedural materials for the Hand2 viewmodel hand.
 * Exposes window.Hand2Skins = { list, make(id) }.
 * Classic script, Three.js r160 global THREE. Touches `document` only inside make().
 *
 * Vertex masks (rig.js 'color' attribute):
 *   R = knuckle/crease redness, G = dorsal mask, B = glove region.
 * Skin material: map/normal/roughness are procedural tileable canvases.
 * onBeforeCompile replaces #include <color_fragment> so vertex colour is NOT multiplied
 * into the albedo; instead it mixes bare-skin tone and glove colour by the masks.
 *
 * Performance: textures are baked at S=256. Every feature is defined per UV tile
 * (lattice cell counts below), so on-screen feature size is unchanged; only the texels
 * per cell drop. Noise lattices are built once and shared by all sets as flat Float32Arrays.
 */
(function () {
  'use strict';

  var S = 256;
  var TAU = Math.PI * 2;
  var texCache = {};

  // ---------------------------------------------------------------- noise
  function hash(ix, iy, seed) {
    var h = Math.imul(ix, 374761393) ^ Math.imul(iy, 668265263) ^ Math.imul(seed, 1442695041);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }

  // Periodic lattice of nx*ny hash values (row-major). Built once per (nx, ny, seed).
  function lat(nx, ny, seed) {
    var d = new Float32Array(nx * ny);
    for (var j = 0; j < ny; j++) {
      for (var i = 0; i < nx; i++) d[j * nx + i] = hash(i, j, seed);
    }
    return { nx: nx, ny: ny, d: d };
  }

  // Periodic value noise. u,v in [0,1); g = lattice from lat() (wraps, so tiles seamlessly).
  function vn(u, v, g) {
    var nx = g.nx, ny = g.ny;
    var X = u * nx, Y = v * ny;
    var xi = Math.floor(X), yi = Math.floor(Y);
    var fx = X - xi, fy = Y - yi;
    fx = fx * fx * (3 - 2 * fx);
    fy = fy * fy * (3 - 2 * fy);
    var x0 = xi % nx, y0 = yi % ny;
    var x1 = (x0 + 1) % nx, y1 = (y0 + 1) % ny;
    var d = g.d;
    var a = d[y0 * nx + x0], b = d[y0 * nx + x1];
    var c = d[y1 * nx + x0], e = d[y1 * nx + x1];
    var top = a + (b - a) * fx, bot = c + (e - c) * fx;
    return top + (bot - top) * fy;
  }

  // Octave stack: base cell count n, doubling per octave, amplitude halving, normalised.
  function fbmSet(n, oct, seed) {
    var gs = [], w = [], a = 0.5, t = 0, o;
    for (o = 0; o < oct; o++) {
      var c = n << o;
      gs.push(lat(c, c, seed + o * 17));
      w.push(a);
      t += a;
      a *= 0.5;
    }
    for (o = 0; o < oct; o++) w[o] /= t;
    return { g: gs, w: w };
  }

  function fbm(u, v, F) {
    var s = 0;
    for (var o = 0; o < F.g.length; o++) s += F.w[o] * vn(u, v, F.g[o]);
    return s;
  }

  // Shared lattices for every generator, built lazily on first bake.
  var NZ = null;
  function noise() {
    if (NZ) return NZ;
    NZ = {
      skinBig: fbmSet(4, 4, 1),
      skinFine: lat(64, 64, 7),
      skinPore: lat(128, 128, 5),
      skinWr: lat(6, 24, 9),
      skinRough: lat(16, 16, 11),
      rubBig: fbmSet(8, 3, 20),
      rubHi: lat(128, 128, 23),
      rubLo: lat(32, 32, 25),
      rubRough: lat(64, 64, 27),
      leatherBig: fbmSet(4, 4, 40),
      leatherGrainHi: lat(128, 128, 41),
      leatherGrainLo: lat(32, 32, 43),
      fabric: lat(64, 64, 31),
      neonBig: fbmSet(4, 3, 60),
      camoA: fbmSet(4, 4, 70),
      camoB: fbmSet(4, 4, 80),
      camoJ: lat(128, 128, 90)
    };
    return NZ;
  }

  function smooth(a, b, x) {
    var t = (x - a) / (b - a);
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    return t * t * (3 - 2 * t);
  }

  function clamp01(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }

  // ------------------------------------------------------- height/albedo generators
  // Each pixel function fills o = {r,g,b,h,s}: albedo (0..1), height, roughness (0..1).
  // Called with u = x/S, v = y/S.
  function bake(pix) {
    var n = S * S;
    var alb = new Uint8ClampedArray(n * 4);
    var rough = new Uint8ClampedArray(n * 4);
    var h = new Float32Array(n);
    var o = { r: 0, g: 0, b: 0, h: 0, s: 0 };
    for (var y = 0; y < S; y++) {
      var v = y / S;
      for (var x = 0; x < S; x++) {
        pix(x / S, v, x, y, o);
        var p = y * S + x;
        var j = p * 4;
        alb[j] = o.r * 255;
        alb[j + 1] = o.g * 255;
        alb[j + 2] = o.b * 255;
        alb[j + 3] = 255;
        rough[j] = rough[j + 1] = rough[j + 2] = o.s * 255;
        rough[j + 3] = 255;
        h[p] = o.h;
      }
    }
    return { alb: alb, h: h, rough: rough };
  }

  // Bare skin: pores, fine skin texture, faint anisotropic wrinkles. Grey albedo (tinted in shader).
  function pxSkin(u, v, x, y, o) {
    var N = noise();
    var big = fbm(u, v, N.skinBig);
    var fine = vn(u, v, N.skinFine);
    var pore = smooth(0.74, 0.9, vn(u, v, N.skinPore));
    var wr = 1 - Math.abs(2 * vn(u, v, N.skinWr) - 1);
    wr = wr * wr * wr;
    var l = 0.86 + 0.12 * (big - 0.5) + 0.05 * (fine - 0.5) - 0.16 * pore - 0.04 * wr;
    o.r = o.g = o.b = l;
    o.h = 0.45 * big + 0.25 * fine - 0.8 * pore + 0.35 * wr;
    o.s = 0.8 + 0.2 * vn(u, v, N.skinRough);
  }

  // Rubber: fine stipple, satin-ish. Grey albedo.
  function pxRubber(u, v, x, y, o) {
    var N = noise();
    var n = fbm(u, v, N.rubBig);
    o.r = o.g = o.b = 0.9 + 0.07 * (n - 0.5);
    o.h = 0.5 * vn(u, v, N.rubHi) + 0.3 * vn(u, v, N.rubLo);
    o.s = 0.75 + 0.25 * vn(u, v, N.rubRough);
  }

  // Leather: grain + four stitch dashes per row, two rows per tile (dark stitch holes).
  function pxLeather(u, v, x, y, o) {
    var N = noise();
    var m = fbm(u, v, N.leatherBig);
    var grain = 0.5 * vn(u, v, N.leatherGrainHi) + 0.5 * vn(u, v, N.leatherGrainLo);
    var fr = (v * 2) % 1;
    var fu = (u * 16) % 1;
    var row = Math.exp(-Math.pow((fr - 0.5) / 0.04, 2));
    var dash = fu < 0.55 ? 1 : 0;
    var st = row * dash;
    o.r = o.g = o.b = 0.82 + 0.14 * (m - 0.5) + 0.06 * (grain - 0.5) - 0.5 * st;
    o.h = 0.6 * grain - 0.7 * st;
    o.s = 0.45 + 0.15 * grain;
  }

  // Fabric / knit: over-under weave. Grey albedo.
  function pxFabric(u, v, x, y, o) {
    var N = noise();
    var s1 = Math.sin(TAU * 12 * u), s2 = Math.sin(TAU * 12 * v);
    var n = vn(u, v, N.fabric);
    o.r = o.g = o.b = 0.92 + 0.05 * (n - 0.5);
    o.h = 0.5 + 0.22 * s1 * s2 + 0.06 * (n - 0.5);
    o.s = 0.85 + 0.1 * (n - 0.5);
  }

  // Sport neon: lime base with black mesh panels (panels get dark albedo).
  function pxNeon(u, v, x, y, o) {
    var N = noise();
    var s1 = Math.sin(TAU * 12 * u), s2 = Math.sin(TAU * 12 * v);
    var p = smooth(0.5, 0.6, fbm(u, v, N.neonBig));
    var n = vn(u, v, N.fabric);
    o.r = o.g = o.b = (0.92 - 0.8 * p) * (0.96 + 0.08 * (n - 0.5));
    o.h = 0.5 + 0.2 * s1 * s2 + 0.1 * p + 0.04 * (n - 0.5);
    o.s = 0.6 + 0.2 * (n - 0.5);
  }

  // Woodland camo, sRGB albedo (olive / brown / tan / black blobs).
  var CAMO = {
    olive: [0x4b, 0x53, 0x20], brown: [0x5c, 0x44, 0x2a],
    tan: [0xa0, 0x8a, 0x5c], black: [0x1f, 0x23, 0x17]
  };
  function pxCamo(u, v, x, y, o) {
    var N = noise();
    var a = fbm(u, v, N.camoA), b = fbm(u, v, N.camoB);
    var c;
    if (a > 0.6) c = b > 0.55 ? CAMO.black : CAMO.brown;
    else c = b > 0.56 ? CAMO.tan : CAMO.olive;
    var j = 0.94 + 0.12 * vn(u, v, N.camoJ);
    o.r = clamp01(c[0] / 255 * j);
    o.g = clamp01(c[1] / 255 * j);
    o.b = clamp01(c[2] / 255 * j);
    o.h = 0.5 * a + 0.1 * Math.sin(TAU * 12 * u) * Math.sin(TAU * 12 * v);
    o.s = 0.9;
  }

  // k: normal strength. Height steps per texel double going from 512 to 256, so k is halved there.
  var GEN = {
    skin:    { pix: pxSkin,    k: 1.25 },
    rubber:  { pix: pxRubber,  k: 1.3 },
    leather: { pix: pxLeather, k: 1.6 },
    fabric:  { pix: pxFabric,  k: 1.1 },
    neon:    { pix: pxNeon,    k: 1.1 },
    camo:    { pix: pxCamo,    k: 1.1, srgb: true }
  };

  // ---------------------------------------------------------------- canvases
  function newCanvas() {
    var c = document.createElement('canvas');
    c.width = S;
    c.height = S;
    return c;
  }

  // rgba: Uint8ClampedArray(S*S*4), written with a single putImageData.
  function canvasFromRGBA(rgba) {
    var c = newCanvas();
    var ctx = c.getContext('2d');
    var img = ctx.createImageData(S, S);
    img.data.set(rgba);
    ctx.putImageData(img, 0, 0);
    return c;
  }

  // Tangent-space normal map from a height field (wrapping, so tileable).
  function canvasNormal(h, k) {
    var c = newCanvas();
    var ctx = c.getContext('2d');
    var img = ctx.createImageData(S, S);
    var d = img.data;
    var M = S - 1;
    for (var y = 0; y < S; y++) {
      var ru = ((y - 1) & M) * S, rd = ((y + 1) & M) * S, row = y * S;
      for (var x = 0; x < S; x++) {
        var xl = (x - 1) & M, xr = (x + 1) & M;
        var nx = -(h[row + xr] - h[row + xl]) * k;
        var ny = -(h[rd + x] - h[ru + x]) * k;
        var inv = 1 / Math.sqrt(nx * nx + ny * ny + 1);
        var j = (row + x) * 4;
        d[j] = (nx * inv * 0.5 + 0.5) * 255;
        d[j + 1] = (ny * inv * 0.5 + 0.5) * 255;
        d[j + 2] = (inv * 0.5 + 0.5) * 255;
        d[j + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return c;
  }

  function mkTex(canvas, colorSpace) {
    var t = new THREE.CanvasTexture(canvas);
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = 8;
    t.colorSpace = colorSpace || THREE.NoColorSpace;
    return t;
  }

  // Builds (once) {map, normal, rough} textures for a generator key.
  function buildSet(key) {
    if (texCache[key]) return texCache[key];
    var spec = GEN[key];
    var b = bake(spec.pix);
    var set = {
      map: mkTex(canvasFromRGBA(b.alb), spec.srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace),
      normal: mkTex(canvasNormal(b.h, spec.k), THREE.NoColorSpace),
      rough: mkTex(canvasFromRGBA(b.rough), THREE.NoColorSpace)
    };
    texCache[key] = set;
    return set;
  }

  // ---------------------------------------------------------------- skin shader
  // Injected GLSL. Vertex masks: vColor.r redness, .g dorsal, .b glove region.
  var FRAG_DECL = [
    'uniform vec3 uBare;',
    'uniform vec3 uBareRed;',
    'uniform float uRedAmt;',
    'uniform float uHairAmt;',
    'uniform float uSSS;',
    'uniform float uDetail;',
    'uniform float uPalmDesat;',
    'uniform float uGloveOn;',
    'uniform vec3 uGloveTint;',
    'uniform vec3 uGloveDark;',
    'uniform float uKnuckleRough;'
  ].join('\n');

  // Replaces #include <color_fragment>. diffuseColor already holds map * material.color.
  var FRAG_COLOR = [
    'float h2_lum = mix(0.9, dot(diffuseColor.rgb, vec3(0.3333)), uDetail);',
    'float h2_dor = vColor.g;',
    'float h2_red = vColor.r;',
    'float h2_glv = vColor.b * uGloveOn;',
    // bare skin: tone modulated by pore/detail luminance
    'vec3 h2_base = uBare * (h2_lum / 0.9);',
    'float h2_bl = dot(h2_base, vec3(0.299, 0.587, 0.114));',
    // palms: ~7% lighter and less saturated than the back of the hand
    'vec3 h2_palm = mix(vec3(h2_bl), h2_base, uPalmDesat) * 1.07;',
    'vec3 h2_bare = mix(h2_palm, h2_base, h2_dor);',
    // faint hair/pore darkening on the dorsal side
    'h2_bare *= 1.0 - uHairAmt * h2_dor * clamp((0.9 - h2_lum) * 4.0, 0.0, 1.0);',
    // knuckle / crease redness
    'h2_bare = mix(h2_bare, h2_bare * uBareRed, h2_red * uRedAmt);',
    'h2_bare *= 1.0 - 0.10 * h2_red * uRedAmt;',
    // glove colour from the map's luminance (dark panels / stitches / shading)
    'vec3 h2_glove = mix(uGloveDark, uGloveTint, smoothstep(0.25, 0.75, h2_lum));',
    'diffuseColor.rgb = mix(h2_bare, h2_glove, h2_glv);'
  ].join('\n');

  // Replaces #include <roughnessmap_fragment>: knuckle pads glossier on gloves.
  var FRAG_ROUGH = [
    'float roughnessFactor = roughness * texture2D( roughnessMap, vMapUv ).g;',
    'roughnessFactor = mix( roughnessFactor, roughnessFactor * uKnuckleRough, h2_glv * h2_red );'
  ].join('\n');

  // ---------------------------------------------------------------- skin definitions
  // tone: bare skin colour (sRGB hex). glove skins use tint/dark for the glove colour.
  var DEFS = {
    bare_light: { name: 'Bare - light', set: 'skin', tone: '#eab08c', nail: '#f6d6cf',
                  rough: 0.5, glove: false, hair: 0.1, sleeve: '#2b3138', nscale: 0.3, sss: 1 },
    shirt_cuff: { name: 'Bare - shirt sleeve', set: 'skin', tone: '#eab08c', nail: '#f6d6cf',
                  rough: 0.5, glove: false, hair: 0.1, sleeve: '#8fb2de', stripes: true, nscale: 0.3, sss: 1 },
    bare_tan:   { name: 'Bare - tan', set: 'skin', tone: '#c98e62', nail: '#e6ae9c',
                  rough: 0.5, glove: false, hair: 0.12, sleeve: '#2b3138', nscale: 0.3, sss: 1 },
    bare_dark:  { name: 'Bare - dark', set: 'skin', tone: '#6e4329', nail: '#8d5a4e',
                  rough: 0.5, glove: false, hair: 0.1, sleeve: '#262a30', nscale: 0.3, sss: .8 },
    camo_sleeve:{ name: 'Bare hand, woodland camo sleeve', set: 'skin', tone: '#c48c60',
                  nail: '#e2aa98', rough: 0.5, glove: false, hair: 0.12, sleeve: 'camo', nscale: 0.3, sss: 1 },
    tactical_black: { name: 'Tactical black glove', set: 'rubber', glove: true, tone: '#d2a07a',
                  tint: '#17191c', dark: '#060707', rough: 0.5, knuckleRough: 0.6, cc: 0.22, ccr: 0.3,
                  sleeve: '#15171a', nscale: 1.0 },
    leather_brown: { name: 'Leather brown (fingerless approx.)', set: 'leather', glove: true,
                  tone: '#c89070', tint: '#6e4424', dark: '#2a1809', rough: 0.5, sheen: 0.1,
                  sheenColor: '#c08a60', sleeve: '#3b2716', nscale: 1.2 },
    sport_neon: { name: 'Sport neon', set: 'neon', glove: true, tone: '#d6a27c',
                  tint: '#b5ff1c', dark: '#0a0c08', rough: 0.42, cc: 0.1, ccr: 0.35,
                  sleeve: '#0f1110', nscale: 1.0 },
    arctic_white: { name: 'Arctic white glove', set: 'fabric', glove: true, tone: '#e0b08c',
                  tint: '#eef1f4', dark: '#c3c9d0', rough: 0.7, sleeve: '#8c939b', nscale: 0.8 },
    hazard_orange: { name: 'Hazard orange glove', set: 'rubber', glove: true, tone: '#d2a07a',
                  tint: '#ff6a13', dark: '#b13f0b', rough: 0.42, cc: 0.2, ccr: 0.4,
                  sleeve: '#141414', nscale: 1.0 }
  };

  var ORDER = ['bare_light', 'shirt_cuff', 'bare_tan', 'bare_dark', 'tactical_black', 'leather_brown',
               'sport_neon', 'camo_sleeve', 'arctic_white', 'hazard_orange'];

  /* light dress-shirt pinstripe: pale base, thin white and blue lines running along the sleeve, faint weave */
  function stripeTex(hex) {
    var k = 'stripe_' + hex; if (texCache[k]) return texCache[k];
    var cv = document.createElement('canvas'); cv.width = 256; cv.height = 64; var g = cv.getContext('2d');
    g.fillStyle = hex; g.fillRect(0, 0, 256, 64);
    for (var x = 0; x < 256; x += 32) {
      g.fillStyle = 'rgba(255,255,255,0.8)'; g.fillRect(x, 0, 5, 64);
      g.fillStyle = 'rgba(60,95,150,0.4)'; g.fillRect(x + 16, 0, 2, 64);
    }
    for (var y = 0; y < 64; y += 2) { g.fillStyle = 'rgba(0,0,0,0.035)'; g.fillRect(0, y, 256, 1); }
    var t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 6);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; texCache[k] = t; return t;
  }

  function makeSkin(id) {
    var d = DEFS[id];
    var T = THREE;
    var set = buildSet(d.set);

    var U = {
      uBare: { value: new T.Color(d.tone) },
      uBareRed: { value: new T.Color(0xffffff).setRGB(1.3, 0.78, 0.74) },
      uRedAmt: { value: d.glove ? 0 : 1 },
      uHairAmt: { value: d.glove ? 0 : d.hair },
      uPalmDesat: { value: 0.85 },
      uGloveOn: { value: d.glove ? 1 : 0 },
      uGloveTint: { value: new T.Color(d.tint || '#ffffff') },
      uGloveDark: { value: new T.Color(d.dark || '#000000') },
      uKnuckleRough: { value: d.knuckleRough || 1 },
      uSSS: { value: d.sss || 0 },
      uDetail: { value: 1 }
    };

    var skin = new T.MeshPhysicalMaterial({
      name: 'hand2_skin_' + id,
      color: 0xffffff,
      map: set.map,
      normalMap: set.normal,
      normalScale: new T.Vector2(d.nscale, d.nscale),
      roughnessMap: set.rough,
      roughness: d.rough,
      metalness: 0,
      vertexColors: true,
      sheen: d.sheen !== undefined ? d.sheen : (d.glove ? 0 : 0.3),
      sheenRoughness: 0.5,
      sheenColor: new T.Color(d.sheenColor || '#ffb89a'),
      clearcoat: d.cc || 0,
      clearcoatRoughness: d.ccr || 0.4
    });
    skin.customProgramCacheKey = function () { return 'hand2_skin_v3'; };
    skin.onBeforeCompile = function (shader) {
      Object.assign(shader.uniforms, U);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\n' + FRAG_DECL)
        .replace('#include <color_fragment>', FRAG_COLOR)
        .replace('#include <roughnessmap_fragment>', FRAG_ROUGH)
        .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n' +
          /* fake subsurface scattering: warm light bleeding into shadows + red-orange translucent rim */
          '{ vec3 vd = normalize(vViewPosition); float rim = pow(1.0 - clamp(abs(dot(normal, vd)), 0.0, 1.0), 2.2);\n' +
          '  reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(0.42, 0.14, 0.09) * uSSS;\n' +
          '  reflectedLight.directDiffuse += diffuseColor.rgb * vec3(0.9, 0.32, 0.22) * rim * 0.55 * uSSS; }');
    };

    skin.userData.h2U = U;
    var nail = new T.MeshPhysicalMaterial({
      name: 'hand2_nail_' + id,
      color: d.glove ? d.tint : d.nail,
      roughness: d.glove ? d.rough : 0.25,
      clearcoat: d.glove ? 0 : 1,
      clearcoatRoughness: 0.08,
      sheen: d.glove ? 0 : 0.4, sheenColor: new T.Color('#ffffff'), sheenRoughness: 0.3,
      emissive: d.glove ? 0x000000 : d.nail,
      emissiveIntensity: d.glove ? 0 : 0.14
    });

    var sleeve;
    if (d.sleeve === 'camo') {
      var camo = buildSet('camo');
      sleeve = new T.MeshPhysicalMaterial({
        name: 'hand2_sleeve_' + id,
        map: camo.map,
        normalMap: camo.normal,
        normalScale: new T.Vector2(0.8, 0.8),
        roughnessMap: camo.rough,
        roughness: 0.9,
        color: 0xffffff,
        sheen: 0.2,
        sheenRoughness: 0.8,
        sheenColor: new T.Color('#6f7a58')
      });
    } else if (d.stripes) {
      sleeve = new T.MeshPhysicalMaterial({
        name: 'hand2_sleeve_' + id, map: stripeTex(d.sleeve), roughness: 0.82, color: 0xffffff,
        sheen: 0.5, sheenRoughness: 0.6, sheenColor: new T.Color('#ffffff')
      });
    } else {
      var fab = buildSet('fabric');
      sleeve = new T.MeshPhysicalMaterial({
        name: 'hand2_sleeve_' + id,
        map: fab.map,
        normalMap: fab.normal,
        normalScale: new T.Vector2(0.8, 0.8),
        roughnessMap: fab.rough,
        roughness: 0.9,
        color: new T.Color(d.sleeve),
        sheen: 0.3,
        sheenRoughness: 0.8,
        sheenColor: new T.Color('#ffffff')
      });
    }

    return { skin: skin, nail: nail, sleeve: sleeve };
  }

  // ---------------------------------------------------------------- public API
  var list = ORDER.map(function (id) { return { id: id, name: DEFS[id].name }; });

  window.Hand2Skins = {
    list: list,
    make: function (id) {
      if (!DEFS.hasOwnProperty(id)) {
        throw new Error('Hand2Skins: unknown skin id "' + id + '"');
      }
      return makeSkin(id);
    }
  };
})();
