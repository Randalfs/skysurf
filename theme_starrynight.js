/* INSIDE A VAN GOGH - you surf through a post-impressionist night painting. Luminous, not dark.
   Swirling brushstroke sky (shader dome with glowing yellow stars and a crescent moon), flame-like cypresses,
   rolling hills, a small village with a church spire, sunflower and wheat fields, impasto-textured ramps.
   Style only: no specific painting is copied pixel-for-pixel.
   Built only from CC0 assets: Kenney Fantasy Town Kit (houses, church parts, fences) and Quaternius Ultimate
   Nature Pack (cypress/pine shapes, wheat, flowers, bushes, rocks). Models live in nature/pack_starrynight.js,
   drawn through NatureKit (instanced, chunk-culled). Base scatter lateral ranges start at 2700 units plus the item
   spread (kept clear of the course); the layers check every placed instance against the course, and nothing casts shadows. */
(function () {
  'use strict';
  var PACK = 'starrynight', PI = Math.PI, HW = 16000;

  function call(ctx, name) {
    var a = Array.prototype.slice.call(arguments, 2);
    try { if (ctx && typeof ctx[name] === 'function') return ctx[name].apply(ctx, a); } catch (e) {}
  }
  function setProp(o, k, v) { try { if (o) o[k] = v; } catch (e) {} }
  function setHex(o, h) { try { if (o && o.color) o.color.setHex(h); } catch (e) {} }
  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function hY(x, z, a, b) { var f = Math.sin(x * 0.00731 + z * 0.00413) * 43758.5453; f -= Math.floor(f); return a + (b - a) * f; }
  function cv(w, h) {
    try { var c = document.createElement('canvas'); c.width = w; c.height = h; var g = c.getContext('2d'); return g ? { c: c, g: g } : null; } catch (e) { return null; }
  }

  /* impasto brush albedo: short thick strokes that follow a swirling flow field, drawn with wrap copies so it tiles */
  function brushCanvas(seed) {
    var o = cv(256, 256); if (!o) return null;
    var g = o.g, rnd = prng(seed), i, j, x, y, a, L, v, dx, dy, ox, oy;
    g.fillStyle = 'rgb(226,226,226)'; g.fillRect(0, 0, 256, 256);
    g.lineCap = 'round';
    for (i = 0; i < 620; i++) {
      x = rnd() * 256; y = rnd() * 256;
      a = (Math.sin(x * 0.035) + Math.cos(y * 0.027)) * PI + (rnd() - 0.5) * 0.5;
      L = 10 + rnd() * 20; v = 196 + (rnd() * 59 | 0);
      g.strokeStyle = 'rgba(' + v + ',' + (v - 8) + ',' + (v - 18) + ',' + (0.35 + rnd() * 0.35).toFixed(3) + ')';
      g.lineWidth = 3 + rnd() * 5;
      for (dx = -256; dx <= 256; dx += 256) for (dy = -256; dy <= 256; dy += 256) {
        ox = x + dx; oy = y + dy;
        g.beginPath(); g.moveTo(ox, oy);
        g.quadraticCurveTo(ox + Math.cos(a) * L * 0.5 + (rnd() - 0.5) * 6, oy + Math.sin(a) * L * 0.5, ox + Math.cos(a) * L, oy + Math.sin(a) * L);
        g.stroke();
      }
    }
    for (j = 0; j < 90; j++) {   /* a few darker cobalt dabs for depth */
      x = rnd() * 256; y = rnd() * 256; a = rnd() * PI;
      g.strokeStyle = 'rgba(70,90,150,0.25)'; g.lineWidth = 4 + rnd() * 4;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 14, y + Math.sin(a) * 14); g.stroke();
    }
    return o.c;
  }
  /* normal map from the albedo luminance (strokes read as ridges of paint) */
  function normalFromCanvas(src) {
    var W = src.width, H = src.height, d = src.getContext('2d').getImageData(0, 0, W, H).data, out = cv(W, H);
    if (!out) return null;
    var od = out.g.createImageData(W, H), o = od.data, hgt = new Float32Array(W * H), i, x, y;
    for (i = 0; i < W * H; i++) hgt[i] = (d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11) / 255;
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
      var xl = (x + W - 1) % W, xr = (x + 1) % W, yu = (y + H - 1) % H, yd = (y + 1) % H;
      var gx = (hgt[y * W + xr] - hgt[y * W + xl]) * 3.0, gy = (hgt[yd * W + x] - hgt[yu * W + x]) * 3.0;
      var nx = -gx, ny = -gy, nz = 1, l = Math.sqrt(nx * nx + ny * ny + nz * nz), j = (y * W + x) * 4;
      o[j] = (nx / l * 0.5 + 0.5) * 255; o[j + 1] = (ny / l * 0.5 + 0.5) * 255; o[j + 2] = (nz / l * 0.5 + 0.5) * 255; o[j + 3] = 255;
    }
    out.g.putImageData(od, 0, 0);
    return out.c;
  }
  /* soft round glow sprite (kept for the sunflower dust if needed) */
  function puffGeometry(T, rnd, parts) {
    var base = new T.SphereGeometry(1, 9, 6), bp = base.attributes.position.array, bi = base.index.array;
    var nv = bp.length / 3, pos = new Float32Array(parts * nv * 3), idx = new Uint32Array(parts * bi.length), k, j, vo = 0, io = 0;
    for (k = 0; k < parts; k++) {
      var cx = (rnd() - 0.5) * 2.4, cy = (rnd() - 0.5) * 0.5 + (k ? 0.1 : 0), cz = (rnd() - 0.5) * 1.2, s = 0.55 + rnd() * 0.55;
      for (j = 0; j < nv; j++) { pos[vo++] = bp[j * 3] * s + cx; pos[vo++] = bp[j * 3 + 1] * s * 0.8 + cy; pos[vo++] = bp[j * 3 + 2] * s + cz; }
      for (j = 0; j < bi.length; j++) idx[io++] = bi[j] + k * nv;
    }
    base.dispose();
    var g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(pos, 3));
    g.setIndex(new T.BufferAttribute(idx, 1));
    g.computeVertexNormals();
    return g;
  }

  /* sky dome: domain-warped brushstroke swirl in deep blues, yellow stars, crescent moon. Follows the camera, never occludes. */
  var SKY_VS = 'varying vec3 vDir;\nvoid main(){ vDir = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }\n';
  var SKY_FS = [
    'uniform float uT; uniform vec3 uTop; uniform vec3 uMid; uniform vec3 uBot;',
    'varying vec3 vDir;',
    'float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }',
    'float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);',
    '  float a = hash(i), b = hash(i + vec2(1.0, 0.0)), c = hash(i + vec2(0.0, 1.0)), d = hash(i + vec2(1.0, 1.0));',
    '  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y); }',
    'float fbm(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++) { s += a * vnoise(p); p = p * 2.03 + vec2(1.7, 9.2); a *= 0.5; } return s; }',
    'void main(){',
    '  vec3 d = normalize(vDir); float h = d.y;',
    '  vec3 col = mix(uBot, uMid, smoothstep(-0.05, 0.25, h));',
    '  col = mix(col, uTop, smoothstep(0.2, 0.85, h));',
    '  float th = atan(d.z, d.x), ph = asin(clamp(h, -1.0, 1.0));',
    '  vec2 p = vec2(th * 2.2, ph * 3.2);',
    '  vec2 q = vec2(fbm(p * 1.3 + uT * 0.03), fbm(p * 1.3 + vec2(5.2, 1.3) - uT * 0.025));',
    '  vec2 r = vec2(fbm(p + 2.0 * q + vec2(1.7, 9.2) + uT * 0.04), fbm(p + 2.0 * q + vec2(8.3, 2.8) - uT * 0.035));',
    '  float swirl = fbm(p + 3.0 * r);',
    '  float ang = swirl * 12.566 + r.x * 4.0;',
    '  float stripe = sin((p.x * cos(ang) + p.y * sin(ang)) * 26.0 + fbm(p * 4.0) * 5.0);',
    '  float dab = smoothstep(-0.2, 0.9, stripe);',
    '  vec3 deepB = vec3(0.05, 0.17, 0.46), cobalt = vec3(0.18, 0.44, 0.86), light = vec3(0.58, 0.79, 1.0);',
    '  vec3 brush = mix(deepB, cobalt, smoothstep(0.35, 0.65, swirl));',
    '  brush = mix(brush, light, dab * 0.35 * smoothstep(0.45, 0.8, r.y));',
    '  col = mix(col, brush, 0.8);',
    '  float yel = smoothstep(0.6, 0.78, swirl) * dab;',
    '  col = mix(col, vec3(1.0, 0.84, 0.28), yel * 0.45 * smoothstep(-0.1, 0.25, h));',
    '  vec2 g = p * vec2(34.0, 26.0); vec2 id = floor(g); vec2 f = fract(g) - 0.5;',
    '  float rr = hash(id + 7.0);',
    '  vec2 off = (vec2(hash(id + 3.0), hash(id + 4.0)) - 0.5) * 0.6;',
    '  float core = exp(-length(f - off) * 26.0), halo = exp(-length(f - off) * 7.0);',
    '  float tw = 0.65 + 0.35 * sin(uT * (1.4 + rr * 2.6) + rr * 40.0);',
    '  float star = step(0.8, rr) * (core * 2.2 + halo * 0.35) * tw * smoothstep(0.02, 0.2, h);',
    '  col += vec3(1.0, 0.9, 0.42) * star;',
    '  vec3 md = normalize(vec3(0.42, 0.52, -0.74)), md2 = normalize(md + vec3(0.021, 0.012, 0.0));',
    '  float dm = dot(d, md);',
    '  float disc = smoothstep(0.99858, 0.99868, dm) * (1.0 - smoothstep(0.99895, 0.99905, dot(d, md2)));',
    '  col += vec3(1.0, 0.95, 0.72) * disc * 1.6 + vec3(1.0, 0.9, 0.6) * pow(max(dm, 0.0), 900.0) * 0.55;',
    '  gl_FragColor = vec4(col, 1.0);',
    '}'
  ].join('\n');

  function themeStarryNight(ctx) {
    var T = ctx.THREE || window.THREE, rnd = ctx.rnd || Math.random, disposables = [], nat = [], k, i, j;
    function keep(o) { disposables.push(o); return o; }

    /* ---------- look: luminous night painting, warm moon glow, clear visibility */
    var topC = [0.16, 0.34, 0.72], midC = [0.40, 0.60, 0.92], botC = [0.92, 0.84, 0.52];
    call(ctx, 'setSky', topC, midC, botC, 1.15);
    /* fog follows the painted horizon (brush blue, about 60 percent of the way from the sky mid tone) so distant scenery fades into it */
    if (ctx.fog && ctx.fog.color) ctx.fog.color.setRGB(0.32, 0.48, 0.75);
    call(ctx, 'setEnv', 1.0);
    call(ctx, 'setLights', { hemi: 1.25, sun: 1.45, sunColor: 0xfff0c0, hemiSky: 0x9cc8ff, hemiGround: 0xd2b35e });
    call(ctx, 'setTone', 1.1, 'aces');
    call(ctx, 'recolorRamps', [0x7aa6e6, 0xf7dc5c, 0x9cc25a, 0x5a8fdc, 0xf0cf5a], 1.0, 1.15);
    call(ctx, 'rimColor', 0xffe27a);
    call(ctx, 'streakColor', 0xfff3b0);
    call(ctx, 'setHud', { font: 'Georgia,"Palatino Linotype",serif', accent: '#ffd84a', accent2: '#3f7fd8', text: '#fffbe6' });
    call(ctx, 'setPost', { bloom: 0.35, bloomThreshold: 0.88, saturation: 1.2, contrast: 1.05, exposure: 1.1, tint: [1.02, 1.0, 0.96], lift: [0.0, 0.0, 0.01], vignette: 0.12, grain: 0, aberration: 0, distortion: 0, speedBlur: 0.2, rays: 0.35 });
    call(ctx, 'setGodRays', 0.35, [1.0, 0.92, 0.6]);
    call(ctx, 'setPixelation', 1);
    setProp(ctx.fog, 'near', 3000); setProp(ctx.fog, 'far', 32000);
    if (ctx.islands) ctx.islands.visible = false;   /* the painted hills replace the stock islands */

    /* ---------- ramps: impasto brush albedo + derived normal map, PBR-ish paint surface */
    var rm = ctx.rampMat, brushC = brushCanvas(4242), normC = brushC ? normalFromCanvas(brushC) : null;
    if (brushC && normC) {
      var prevMap = rm && rm.map, prevNrm = rm && rm.normalMap;
      call(ctx, 'setRampMaps', { map: brushC, normalMap: normC, normalScale: [0.9, 0.9] });
      /* setRampMaps uploads fresh CanvasTextures; own them here so the disposer frees them on theme switch */
      if (rm && rm.map && rm.map !== prevMap) keep(rm.map);
      if (rm && rm.normalMap && rm.normalMap !== prevNrm) keep(rm.normalMap);
    }
    setProp(rm, 'roughness', 0.72); setProp(rm, 'metalness', 0.0); setProp(rm, 'envMapIntensity', 1.0);
    call(ctx, 'setRampFx', { macro: 0.3, wear: 0.12, detail: 0.35, scale: 1.0, wet: 0, dust: 0.0, clearcoat: 0.15, clearcoatRoughness: 0.5 });
    var sl = ctx.slabMat; if (sl) { setHex(sl, 0x6a5a3a); setProp(sl, 'roughness', 0.85); setProp(sl, 'metalness', 0); }

    /* ---------- sky dome (1 draw call), follows the camera, drawn first so the whole course stays on top */
    var R = Math.min(((ctx.camera && ctx.camera.far) || 20000) * 0.9, 40000);
    var skyU = {
      uT: { value: 0 },
      uTop: { value: new T.Vector3(topC[0], topC[1], topC[2]) },
      uMid: { value: new T.Vector3(midC[0], midC[1], midC[2]) },
      uBot: { value: new T.Vector3(botC[0], botC[1], botC[2]) }
    };
    /* depth-tested at the far plane (SKY_VS writes z = w), drawn last among opaques: covered pixels fail early and skip the fbm work */
    var skyMat = keep(new T.ShaderMaterial({ uniforms: skyU, vertexShader: SKY_VS, fragmentShader: SKY_FS, side: T.BackSide, depthWrite: false, depthTest: true, depthFunc: T.LessEqualDepth, fog: false }));
    var skyGeo = keep(new T.SphereGeometry(R, 48, 24));
    var dome = new T.Mesh(skyGeo, skyMat);
    dome.frustumCulled = false; dome.renderOrder = 1000; dome.userData.noClear = 1;
    call(ctx, 'add', dome);
    var camRef = ctx.camera;
    call(ctx, 'addAnimated', function (t) {
      skyU.uT.value = t;
      if (camRef) dome.position.copy(camRef.position);
    });

    /* ---------- painted clouds: soft cream puffs, one draw call each */
    var cloudMat = keep(new T.MeshStandardMaterial({ color: 0xfff4d6, emissive: 0xffe6a0, emissiveIntensity: 0.25, roughness: 0.9, metalness: 0 }));
    var cloudGeo = [keep(puffGeometry(T, rnd, 4)), keep(puffGeometry(T, rnd, 5)), keep(puffGeometry(T, rnd, 6))];
    call(ctx, 'replaceClouds', function (THREE_, r) {
      var m = new THREE_.Mesh(cloudGeo[(r() * cloudGeo.length) | 0], cloudMat), s = 260 + r() * 300;
      m.scale.set(s * 1.7, s * 0.7, s * 1.1); m.rotation.y = r() * PI * 2; m.frustumCulled = false;
      return m;
    });

    /* ---------- painted valley floor that follows the course 1600 below it (same pattern as skyhold) */
    var AR = ctx.path, G = 0, minY = 1e9;
    if (AR && AR.length > 4) {
      for (var ai = 0; ai < AR.length; ai += 3) minY = Math.min(minY, AR[ai].p[1]);
      G = minY - 1400;
    }
    var groundTex = null;
    if (AR && AR.length > 4) {
      var fp = [], fc = [], fu = [], fi = [], step = 3, nr = 0, cols = [new T.Color(0xc9a24a), new T.Color(0xe2b93e), new T.Color(0x7fa23e), new T.Color(0x5e8f3a)], c = new T.Color();
      var NS = 9;
      for (var fq = 0; fq < AR.length; fq += step) {
        var P = AR[fq];
        for (var s = 0; s < NS; s++) {
          var fs = -1 + 2 * s / (NS - 1);
          var jj = (Math.sin(fq * 0.37 + fs * 5) + Math.sin(fq * 0.11 - fs * 9)) * 180;
          fp.push(P.p[0] + P.r[0] * fs * HW, P.p[1] - 1600 - Math.abs(fs) * 600 + jj, P.p[2] + P.r[2] * fs * HW);
          var pat = Math.sin(fq * 0.9 + fs * 3.0) + Math.sin(fq * 0.31 - fs * 7.0);
          var ci = Math.min(cols.length - 1, Math.floor((pat + 2) / 4 * cols.length));
          c.copy(cols[ci]); var sh = 0.88 + 0.12 * Math.sin(fq * 0.5 + fs * 7);
          fc.push(c.r * sh, c.g * sh, c.b * sh);
          fu.push((fs + 1) * 2.0, fq * 0.06);
        }
        nr++;
      }
      for (var a = 0; a < nr - 1; a++) for (var b = 0; b < NS - 1; b++) { var i0 = a * NS + b, i1 = i0 + NS; fi.push(i0, i1, i0 + 1, i1, i1 + 1, i0 + 1); }
      var fg = keep(new T.BufferGeometry());
      fg.setAttribute('position', new T.Float32BufferAttribute(fp, 3));
      fg.setAttribute('color', new T.Float32BufferAttribute(fc, 3));
      fg.setAttribute('uv', new T.Float32BufferAttribute(fu, 2));
      fg.setIndex(fi); fg.computeVertexNormals();
      if (brushC) { groundTex = keep(new T.CanvasTexture(brushC)); groundTex.wrapS = groundTex.wrapT = T.RepeatWrapping; groundTex.colorSpace = T.SRGBColorSpace; groundTex.anisotropy = 4; }
      var gmat = keep(new T.MeshStandardMaterial({ vertexColors: true, map: groundTex, roughness: 0.92, metalness: 0, side: T.DoubleSide }));
      var floorMesh = new T.Mesh(fg, gmat); floorMesh.userData.noClear = 1;
      call(ctx, 'add', floorMesh);
    }

    /* ---------- scenery: cypresses, orchards, sunflowers, wheat, village (NatureKit instances, all far off the track) */
    if (window.NatureKit && window.NaturePacks && NaturePacks[PACK] && AR && AR.length > 4) {
      /* lateral offset from the course, used to sit props on the painted floor */
      var groundY = function (x, z, pt) {
        var lat = (x - pt.p[0]) * pt.r[0] + (z - pt.p[2]) * pt.r[2];
        return pt.p[1] - 1600 - Math.min(600, Math.abs(lat / HW) * 600) + hY(x, z, -40, 60);
      };
      /* two scatter passes so the draw count stays low: big drifts use 2 chunks, small props 1 chunk (about 28 InstancedMesh draws) */
      nat.push(NatureKit.scatter(ctx, { path: AR, seed: 7301, chunks: 2, far: 22000, items: [
        /* flame-like cypresses, tinted to a deep painted green (lat0 >= 2700 + 0.71 * spread keeps them clear of the course) */
        { pack: PACK, ids: ['PineTree_2', 'PineTree_3', 'PineTree_4'], n: 120, h: [520, 900], lat: [3000, 5200], bias: 1.0, sway: 0.03, jitter: 0.15, spread: 400, tilt: 0.06, tint: 0x3f6b3f, y: groundY },
        /* olive and orchard trees */
        { pack: PACK, ids: ['CommonTree_4', 'tree-high'], n: 90, h: [420, 700], lat: [3060, 6000], bias: 1.0, sway: 0.03, jitter: 0.12, spread: 500, tint: 0x9fb766, y: groundY },
        /* sunflower fields: yellow flower patches in dense drifts */
        { pack: PACK, ids: ['Flowers', 'Corn_1'], n: 260, h: [110, 190], lat: [3340, 5000], bias: 0.8, sway: 0.05, jitter: 0.1, spread: 900, tint: 0xffd23a, y: groundY },
        /* wheat fields: golden stalks, wider spread */
        { pack: PACK, ids: ['Wheat'], n: 320, h: [130, 170], lat: [3560, 6200], bias: 0.7, sway: 0.06, jitter: 0.12, spread: 1200, tint: 0xe6b84a, y: groundY },
        /* grass and bushes along the lanes */
        { pack: PACK, ids: ['Grass'], n: 200, h: [60, 100], lat: [3300, 4800], bias: 1.0, sway: 0.06, spread: 800, tint: 0xa9c35a, y: groundY },
        { pack: PACK, ids: ['Bush_1'], n: 70, h: [110, 170], lat: [3060, 5000], bias: 1.0, sway: 0.02, jitter: 0.1, spread: 500, tint: 0x6f9a48, y: groundY }
      ] }));
      nat.push(NatureKit.scatter(ctx, { path: AR, seed: 7302, chunks: 1, far: 22000, items: [
        /* rocks and stumps */
        { pack: PACK, ids: ['Rock_1', 'Rock_4', 'TreeStump'], n: 40, h: [120, 240], lat: [3300, 6000], bias: 1.0, sway: 0, spread: 600, tilt: 0.1, sink: 0.2, y: groundY },
        /* the village: painted cottages with a church spire, clustered together as a point of interest */
        { pack: PACK, ids: ['cottage-a', 'cottage-b'], n: 9, h: [380, 460], lat: [3600, 4600], bias: 1.0, sway: 0, spread: 1100, tilt: 0.03, y: groundY },
        { pack: PACK, ids: ['church'], n: 2, h: [820, 920], lat: [4200, 5200], bias: 1.0, sway: 0, spread: 900, tilt: 0.02, y: groundY },
        { pack: PACK, ids: ['fence', 'hedge'], n: 40, h: [70, 95], lat: [3300, 4300], bias: 1.0, sway: 0, spread: 700, y: groundY }
      ] }));
      call(ctx, 'addAnimated', function (t) { for (var ni = 0; ni < nat.length; ni++) nat[ni].update(ctx.camera, t); });
    }

    return function () {
      for (var a = 0; a < nat.length; a++) { try { nat[a].dispose(); } catch (e) {} }
      nat.length = 0;
      try { if (dome.parent) dome.parent.remove(dome); } catch (e) {}
      for (var q = 0; q < disposables.length; q++) { try { disposables[q].dispose(); } catch (e) {} }
      disposables.length = 0;
    };
  }

  (window.ThemePack = window.ThemePack || []).push({ id: 'starrynight', name: 'Inside a Van Gogh', apply: themeStarryNight });
})();
