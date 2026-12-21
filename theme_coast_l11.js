/* COASTAL CLIFFS - detail layer 11: water and light.
   Wraps the whole 'coast' chain (theme_coast.js and layers 1-5) and runs after it, so the settings here win:
   - ocean: the base sea ribbon keeps its geometry (it already spans the coast, far below the course) but gets a
     custom shader material. Water colour runs from turquoise in the shallows under the cliffs to deep cobalt
     far out, with a soft seabed mottle, white surf lines where the swell breaks near the cliff foot, and
     travelling swell plus finer ripples in the normal (per pixel, so the highlights shimmer).
   - sun glitter: a narrow highlight path where the reflected view ray meets the sun direction (SUN in game.js),
     broken into flickering cells so it reads as sparkle rather than a flat blob. Fades with distance.
   - sky and light: golden-hour sky (deep blue zenith, amber haze), warm low sun, IBL env from the sky, god rays
     tinted warm, ACES tone map, fog colour matched to the horizon haze and pushed back for a crisp, bright view.
   Nothing is added to the scene, so the track clearance rules of the base layers still hold. The only mesh
   touched is the existing sea ribbon, whose material is swapped; the original material is disposed by the base.
   The layer keeps a single extra vertex attribute (aLat, lateral distance from the centre line, taken from the
   sea's uv) on the existing sea geometry. Draw calls: unchanged. No shadows, no per-frame allocations. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null;
  for (var i = 0; i < list.length; i++) if (list[i].id === 'coast') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d0 = orig.call(this, ctx), d1 = null;
    try { d1 = build(ctx); } catch (e) { console.error('coast l11', e); }
    return function () {
      try { if (typeof d0 === 'function') d0(); } catch (e) {}
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
    };
  };

  /* sun direction, the same vector game.js uses for the directional light, shadows and sun uv */
  var SUN_DIR = [0.5, 0.45, -0.6];

  /* water shader: injected into MeshStandardMaterial so lighting, env reflections, fog and tone mapping still apply */
  var VERT_DECL = 'attribute float aLat;\nvarying float vLat;\nvarying vec3 vWP;\n';
  var FRAG_DECL = [
    'uniform float uT;',
    'uniform vec3 uSun;',
    'uniform vec3 uShallow;',
    'uniform vec3 uMid;',
    'uniform vec3 uDeep;',
    'varying float vLat;',
    'varying vec3 vWP;',
    'vec3 gWN = vec3(0.0, 1.0, 0.0);',
    /* swell and ripples as a sum of directional cosines; the fine ripples fade with distance to avoid shimmer */
    'vec3 coastWaveN(vec3 p, float t) {',
    '  float fd = clamp(1.0 - length(cameraPosition - p) / 12000.0, 0.12, 1.0);',
    '  vec2 g = vec2(0.0);',
    '  vec2 d;',
    '  d = vec2(0.80, 0.60);   g += d * 0.0048 * cos(dot(d, p.xz) * 0.0030 + t * 0.90);',
    '  d = vec2(-0.60, 0.80);  g += d * 0.0060 * cos(dot(d, p.xz) * 0.0052 + t * 1.20);',
    '  d = vec2(0.30, 0.95);   g += d * 0.0200 * fd * cos(dot(d, p.xz) * 0.0200 + t * 2.20);',
    '  d = vec2(-0.90, -0.40); g += d * 0.0280 * fd * cos(dot(d, p.xz) * 0.0500 + t * 3.10);',
    '  d = vec2(0.10, -1.00);  g += d * 0.0300 * fd * cos(dot(d, p.xz) * 0.1100 + t * 4.50);',
    '  return normalize(vec3(-g.x, 1.0, -g.y));',
    '}'
  ].join('\n') + '\n';

  var COLOR_CODE = [
    'float sh = smoothstep(-2600.0, 7000.0, vLat);',
    'vec3 wc = mix(uShallow, uMid, smoothstep(0.0, 0.45, sh));',
    'wc = mix(wc, uDeep, smoothstep(0.40, 1.0, sh));',
    'float pat = sin(vWP.x * 0.0021 + sin(vWP.z * 0.0013) * 2.0) * sin(vWP.z * 0.0017 + vWP.x * 0.0009);',
    'wc *= 1.0 + 0.07 * pat * (1.0 - sh);',
    'float surfL = 0.5 + 0.5 * sin(vLat * 0.012 + sin(vWP.z * 0.0016) * 1.7 + uT * 0.35);',
    'float surf = smoothstep(0.80, 1.0, surfL) * (1.0 - smoothstep(-2200.0, 900.0, vLat));',
    'wc = mix(wc, vec3(0.92, 1.0, 0.98), surf * 0.55);',
    'diffuseColor.rgb = wc;'
  ].join('\n');

  var NORMAL_CODE = [
    'gWN = coastWaveN(vWP, uT);',
    'normal = normalize((viewMatrix * vec4(gWN, 0.0)).xyz);'
  ].join('\n');

  /* sun glitter: the reflected view ray near the sun direction, with a flickering cell mask for sparkle */
  var GLITTER_CODE = [
    '{',
    '  vec3 Vw = normalize(cameraPosition - vWP);',
    '  vec3 Rw = reflect(-Vw, gWN);',
    '  float sd = max(dot(Rw, uSun), 0.0);',
    '  float fd = clamp(1.0 - length(cameraPosition - vWP) / 24000.0, 0.0, 1.0);',
    '  float cell = step(0.35, fract(sin(dot(floor(vWP.xz * 0.02), vec2(12.9898, 78.233))) * 43758.5453 + uT * 0.4));',
    '  float gl = (pow(sd, 500.0) * 5.0 + pow(sd, 60.0) * 0.45 + pow(sd, 8.0) * 0.08) * fd * (0.5 + 0.5 * cell);',
    '  gl_FragColor.rgb += vec3(1.0, 0.8, 0.5) * gl;',
    '  float fr = pow(1.0 - clamp(Vw.y, 0.0, 1.0), 6.0);',
    '  gl_FragColor.rgb = mix(gl_FragColor.rgb, vec3(1.0, 0.72, 0.46), fr * 0.35);',
    '}'
  ].join('\n');

  function build(ctx) {
    var T = ctx.THREE || window.THREE, AR = ctx.path || [], PL = AR.length;
    if (!T || PL < 8 || !ctx.scene) return null;

    /* golden-hour look (authoritative copy; base and l5 mirror it): deep blue zenith, amber haze, fog pushed past the l7 horizon sheet */
    if (ctx.setSky) ctx.setSky([0.17, 0.33, 0.62], [1.0, 0.75, 0.5], [0.93, 0.6, 0.42], 1.4);
    if (ctx.setLights) ctx.setLights({ hemi: 1.15, sun: 2.7, sunColor: 0xffc47e, hemiSky: 0xffdcb4, hemiGround: 0x2f5e74 });
    if (ctx.setTone) ctx.setTone(1.04, 'aces');
    if (ctx.setPost) ctx.setPost({ bloom: 0.55, bloomThreshold: 0.8, saturation: 1.14, contrast: 1.1, exposure: 1.06, tint: [1.07, 1.0, 0.88], lift: [0.012, 0.006, 0.0], vignette: 0.32, grain: 0.02, aberration: 0, distortion: 0, speedBlur: 0.2, rays: 0.95 });
    if (ctx.setGodRays) ctx.setGodRays(0.9, [1.0, 0.78, 0.46]);
    if (ctx.setEnv) ctx.setEnv(1.2);
    if (ctx.fog) { ctx.fog.near = 2800; ctx.fog.far = 34000; }

    /* ---------- ocean: find the base sea ribbon (the only mesh with this roughness and env setting) and swap its material */
    var sea = null;
    ctx.scene.traverse(function (o) {
      if (sea || !o.isMesh || !o.userData || !o.userData.noClear) return;
      var m = o.material;
      if (m && m.isMeshStandardMaterial && Math.abs(m.roughness - 0.2) < 1e-4 && Math.abs(m.envMapIntensity - 1.3) < 1e-4 && m.map && o.geometry && o.geometry.attributes.uv) sea = o;
    });
    if (!sea) return function () {};

    var geo = sea.geometry, uv = geo.attributes.uv, n = uv.count, lat = new Float32Array(n), k;
    for (k = 0; k < n; k++) lat[k] = uv.getX(k) * 1800;   /* the base sea writes uv.x = lateral / 1800 */
    geo.setAttribute('aLat', new T.Float32BufferAttribute(lat, 1));

    var uT = { value: 0 };
    var uSun = { value: new T.Vector3(SUN_DIR[0], SUN_DIR[1], SUN_DIR[2]).normalize() };
    var uShallow = { value: new T.Color(0x2fbfb0) };
    var uMid = { value: new T.Color(0x13698f) };
    var uDeep = { value: new T.Color(0x0a2f5c) };

    var waterMat = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.14, metalness: 0.0, envMapIntensity: 1.25 });
    waterMat.onBeforeCompile = function (s) {
      s.uniforms.uT = uT; s.uniforms.uSun = uSun;
      s.uniforms.uShallow = uShallow; s.uniforms.uMid = uMid; s.uniforms.uDeep = uDeep;
      s.vertexShader = VERT_DECL + s.vertexShader
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvLat = aLat;\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
      s.fragmentShader = FRAG_DECL + s.fragmentShader
        .replace('#include <color_fragment>', '#include <color_fragment>\n' + COLOR_CODE)
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + NORMAL_CODE)
        .replace('#include <tonemapping_fragment>', GLITTER_CODE + '\n#include <tonemapping_fragment>');
    };
    waterMat.customProgramCacheKey = function () { return 'coast_l11_water'; };

    sea.material = waterMat;
    sea.userData.noBatch = 1;

    /* the sun path moves only with the time uniform; the direction is fixed as in game.js */
    if (ctx.addAnimated) ctx.addAnimated(function (t) { uT.value = t; });

    return function () {
      try { waterMat.dispose(); } catch (e) {}
    };
  }
})();
