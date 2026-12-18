/* hand2/skins.js - procedural materials for the Hand2 viewmodel hand.
 * Exposes window.Hand2Skins = { list, make(id) }.
 * Classic script, Three.js r160 global THREE. Touches `document` only inside make().
 *
 * Vertex masks (rig.js 'color' attribute):
 *   R = knuckle/crease redness, G = dorsal mask, B = glove region.
 * Skin material: map/normal/roughness are procedural 512px tileable canvases.
 * onBeforeCompile replaces #include <color_fragment> so vertex colour is NOT multiplied
 * into the albedo; instead it mixes bare-skin tone and glove colour by the masks.
 */
(function () {
  'use strict';

  var S = 512;
  var TAU = Math.PI * 2;
  var texCache = {};

  // ---------------------------------------------------------------- noise
  function hash(ix, iy, seed) {
    var h = Math.imul(ix, 374761393) ^ Math.imul(iy, 668265263) ^ Math.imul(seed, 1442695041);
    h = Math.imul(h ^ (h >>> 13), 1274126177);
    h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  }

  // Periodic value noise. u,v in [0,1); nx,ny = lattice cells per tile (tileable).
  function vn(u, v, nx, ny, seed) {
    var x = u * nx, y = v * ny;
    var xi = Math.floor(x), yi = Math.floor(y);
    var fx = x - xi, fy = y - yi;
    fx = fx * fx * (3 - 2 * fx);
    fy = fy * fy * (3 - 2 * fy);
    var x0 = ((xi % nx) + nx) % nx, y0 = ((yi % ny) + ny) % ny;
    var x1 = (x0 + 1) % nx, y1 = (y0 + 1) % ny;
    var a = hash(x0, y0, seed), b = hash(x1, y0, seed);
    var c = hash(x0, y1, seed), d = hash(x1, y1, seed);
    var top = a + (b - a) * fx, bot = c + (d - c) * fx;
    return top + (bot - top) * fy;
  }

  // Octaves with base cell count n, doubling each octave (all tileable).
  function fbm(u, v, n, oct, seed) {
    var s = 0, t = 0, a = 0.5;
    for (var o = 0; o < oct; o++) {
      var c = n << o;
      s += a * vn(u, v, c, c, seed + o * 17);
      t += a;
      a *= 0.5;
    }
    return s / t;
  }

  function smooth(a, b, x) {
    var t = (x - a) / (b - a);
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    return t * t * (3 - 2 * t);
  }

  function clamp01(x) { return x < 0 ? 0 : x > 1 ? 1 : x; }

  // ------------------------------------------------------- height/albedo generators
  // Each pixel function fills o = {r,g,b,h,s}: albedo (0..1), height, roughness (0..1).
  function bake(pix) {
    var alb = new Float32Array(S * S * 3);
    var h = new Float32Array(S * S);
    var rg = new Float32Array(S * S);
    var o = { r: 0, g: 0, b: 0, h: 0, s: 0 };
    for (var y = 0; y < S; y++) {
      for (var x = 0; x < S; x++) {
        pix(x / S, y / S, x, y, o);
        var i = y * S + x;
        alb[i * 3] = o.r; alb[i * 3 + 1] = o.g; alb[i * 3 + 2] = o.b;
        h[i] = o.h; rg[i] = o.s;
      }
    }
    return { alb: alb, h: h, rg: rg };
  }

  // Bare skin: pores, fine skin texture, faint anisotropic wrinkles. Grey albedo (tinted in shader).
  function pxSkin(u, v, x, y, o) {
    var big = fbm(u, v, 4, 4, 1);
    var fine = vn(u, v, 64, 64, 7);
    var pore = smooth(0.74, 0.9, vn(u, v, 128, 128, 5));
    var wr = 1 - Math.abs(2 * vn(u, v, 6, 24, 9) - 1);
    wr = wr * wr * wr;
    var l = 0.86 + 0.12 * (big - 0.5) + 0.05 * (fine - 0.5) - 0.16 * pore - 0.04 * wr;
    o.r = o.g = o.b = l;
    o.h = 0.45 * big + 0.25 * fine - 0.8 * pore + 0.35 * wr;
    o.s = 0.8 + 0.2 * vn(u, v, 16, 16, 11);
  }

  // Rubber: fine stipple, satin-ish. Grey albedo.
  function pxRubber(u, v, x, y, o) {
    var n = fbm(u, v, 8, 3, 20);
    o.r = o.g = o.b = 0.9 + 0.07 * (n - 0.5);
    o.h = 0.5 * vn(u, v, 128, 128, 23) + 0.3 * vn(u, v, 32, 32, 25);
    o.s = 0.75 + 0.25 * vn(u, v, 64, 64, 27);
  }

  // Leather: grain + four stitch dashes per row, two rows per tile (dark stitch holes).
  function pxLeather(u, v, x, y, o) {
    var m = fbm(u, v, 4, 4, 40);
    var grain = 0.5 * vn(u, v, 128, 128, 41) + 0.5 * vn(u, v, 32, 32, 43);
    var fr = (y * 2 / S) % 1;
    var fu = (x * 16 / S) % 1;
    var row = Math.exp(-Math.pow((fr - 0.5) / 0.04, 2));
    var dash = fu < 0.55 ? 1 : 0;
    var st = row * dash;
    o.r = o.g = o.b = 0.82 + 0.14 * (m - 0.5) + 0.06 * (grain - 0.5) - 0.5 * st;
    o.h = 0.6 * grain - 0.7 * st;
    o.s = 0.45 + 0.15 * grain;
  }

  // Fabric / knit: over-under weave. Grey albedo.
  function pxFabric(u, v, x, y, o) {
    var s1 = Math.sin(TAU * 12 * u), s2 = Math.sin(TAU * 12 * v);
    var n = vn(u, v, 64, 64, 31);
    o.r = o.g = o.b = 0.92 + 0.05 * (n - 0.5);
    o.h = 0.5 + 0.22 * s1 * s2 + 0.06 * (n - 0.5);
    o.s = 0.85 + 0.1 * (n - 0.5);
  }

  // Sport neon: lime base with black mesh panels (panels get dark albedo).
  function pxNeon(u, v, x, y, o) {
    var s1 = Math.sin(TAU * 12 * u), s2 = Math.sin(TAU * 12 * v);
    var p = smooth(0.5, 0.6, fbm(u, v, 4, 3, 60));
    var n = vn(u, v, 64, 64, 31);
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
    var a = fbm(u, v, 4, 4, 70), b = fbm(u, v, 4, 4, 80);
    var c;
    if (a > 0.6) c = b > 0.55 ? CAMO.black : CAMO.brown;
    else c = b > 0.56 ? CAMO.tan : CAMO.olive;
    var j = 0.94 + 0.12 * vn(u, v, 128, 128, 90);
    o.r = clamp01(c[0] / 255 * j);
    o.g = clamp01(c[1] / 255 * j);
    o.b = clamp01(c[2] / 255 * j);
    o.h = 0.5 * a + 0.1 * Math.sin(TAU * 12 * u) * Math.sin(TAU * 12 * v);
    o.s = 0.9;
  }

  var GEN = {
    skin:    { pix: pxSkin,    k: 3.0 },
    rubber:  { pix: pxRubber,  k: 2.6 },
    leather: { pix: pxLeather, k: 3.2 },
    fabric:  { pix: pxFabric,  k: 2.2 },
    neon:    { pix: pxNeon,    k: 2.2 },
    camo:    { pix: pxCamo,    k: 2.2, srgb: true }
  };

  // ---------------------------------------------------------------- canvases
  function newCanvas() {
    var c = document.createElement('canvas');
    c.width = S;
    c.height = S;
    return c;
  }

  // alb: Float32Array(S*S*3) values 0..1
  function canvasFromRGB(alb) {
    var c = newCanvas();
    var ctx = c.getContext('2d');
    var img = ctx.createImageData(S, S);
    var d = img.data;
    for (var i = 0; i < S * S; i++) {
      d[i * 4] = Math.round(clamp01(alb[i * 3]) * 255);
      d[i * 4 + 1] = Math.round(clamp01(alb[i * 3 + 1]) * 255);
      d[i * 4 + 2] = Math.round(clamp01(alb[i * 3 + 2]) * 255);
      d[i * 4 + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    return c;
  }

  function greyToRGB(g) {
    var out = new Float32Array(S * S * 3);
    for (var i = 0; i < S * S; i++) {
      out[i * 3] = out[i * 3 + 1] = out[i * 3 + 2] = g[i];
    }
    return out;
  }

  // Tangent-space normal map from a height field (wrapping, so tileable).
  function canvasNormal(h, k) {
    var c = newCanvas();
    var ctx = c.getContext('2d');
    var img = ctx.createImageData(S, S);
    var d = img.data;
    for (var y = 0; y < S; y++) {
      var yu = (y + S - 1) % S, yd = (y + 1) % S;
      for (var x = 0; x < S; x++) {
        var xl = (x + S - 1) % S, xr = (x + 1) % S;
        var nx = -(h[y * S + xr] - h[y * S + xl]) * k;
        var ny = -(h[yd * S + x] - h[yu * S + x]) * k;
        var inv = 1 / Math.sqrt(nx * nx + ny * ny + 1);
        var j = (y * S + x) * 4;
        d[j] = Math.round((nx * inv * 0.5 + 0.5) * 255);
        d[j + 1] = Math.round((ny * inv * 0.5 + 0.5) * 255);
        d[j + 2] = Math.round((inv * 0.5 + 0.5) * 255);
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
      map: mkTex(canvasFromRGB(b.alb), spec.srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace),
      normal: mkTex(canvasNormal(b.h, spec.k), THREE.NoColorSpace),
      rough: mkTex(canvasFromRGB(greyToRGB(b.rg)), THREE.NoColorSpace)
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
    'uniform float uPalmDesat;',
    'uniform float uGloveOn;',
    'uniform vec3 uGloveTint;',
    'uniform vec3 uGloveDark;',
    'uniform float uKnuckleRough;'
  ].join('\n');

  // Replaces #include <color_fragment>. diffuseColor already holds map * material.color.
  var FRAG_COLOR = [
    'float h2_lum = dot(diffuseColor.rgb, vec3(0.3333));',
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
    bare_light: { name: 'Bare - light', set: 'skin', tone: '#f0c4a0', nail: '#f2cbc3',
                  rough: 0.55, glove: false, hair: 0.3, sleeve: '#2b3138', nscale: 0.7 },
    bare_tan:   { name: 'Bare - tan', set: 'skin', tone: '#c98e62', nail: '#e6ae9c',
                  rough: 0.55, glove: false, hair: 0.35, sleeve: '#2b3138', nscale: 0.7 },
    bare_dark:  { name: 'Bare - dark', set: 'skin', tone: '#6e4329', nail: '#8d5a4e',
                  rough: 0.55, glove: false, hair: 0.3, sleeve: '#262a30', nscale: 0.7 },
    camo_sleeve:{ name: 'Bare hand, woodland camo sleeve', set: 'skin', tone: '#c48c60',
                  nail: '#e2aa98', rough: 0.55, glove: false, hair: 0.3, sleeve: 'camo', nscale: 0.7 },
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

  var ORDER = ['bare_light', 'bare_tan', 'bare_dark', 'tactical_black', 'leather_brown',
               'sport_neon', 'camo_sleeve', 'arctic_white', 'hazard_orange'];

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
      uKnuckleRough: { value: d.knuckleRough || 1 }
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
    skin.customProgramCacheKey = function () { return 'hand2_skin_v1'; };
    skin.onBeforeCompile = function (shader) {
      Object.assign(shader.uniforms, U);
      shader.fragmentShader = shader.fragmentShader
        .replace('#include <common>', '#include <common>\n' + FRAG_DECL)
        .replace('#include <color_fragment>', FRAG_COLOR)
        .replace('#include <roughnessmap_fragment>', FRAG_ROUGH);
    };

    var nail = new T.MeshPhysicalMaterial({
      name: 'hand2_nail_' + id,
      color: d.glove ? d.tint : d.nail,
      roughness: d.glove ? d.rough : 0.3,
      clearcoat: d.glove ? 0 : 0.6,
      clearcoatRoughness: 0.15,
      emissive: d.glove ? 0x000000 : d.nail,
      emissiveIntensity: d.glove ? 0 : 0.06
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
