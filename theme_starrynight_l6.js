/* INSIDE A VAN GOGH - layer 6: THE SKY. Wraps the base theme 'starrynight'.
   Replaces the base sky dome with one back-side shader dome painted entirely from visible short brush dashes:
   three stacked layers of oriented, outlined, impasto-shaded strokes that follow a slowly breathing swirl field
   (a great sinuous wave band across the middle, spiral vortices along it), big stars whose halos are concentric
   rings of tangential strokes (chrome yellow, cream, pale blue, cobalt, rings counter-rotating), an orange-yellow
   crescent moon with its own stroke halo in the upper right, tiny sparkle stars, and a pale luminous horizon that
   matches the fog. One draw call, nothing is placed in the world, everything is disposed on theme exit.
   Also turns on the engine paint post pass. Style homage only; no painting is copied. */
(function () {
  'use strict';
  var list = window.ThemePack || []; var base = null;
  for (var i = 0; i < list.length; i++) if (list[i].id === 'starrynight') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx); var d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('starrynight l6', e); }
    return function () { try { if (typeof d1 === 'function') d1(); } catch (e) {} try { if (typeof d2 === 'function') d2(); } catch (e) {} };
  };

  var PI = Math.PI, TAU = PI * 2, S = 4.0, LL = TAU * S;
  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function f5(v) { return v.toFixed(5); }
  /* wave centre line in field space, shared by JS (vortex placement) and GLSL */
  function waveY(x) { var kx = TAU * 6 / LL; return 1.35 + 0.5 * Math.sin(kx * x + 0.7) + 0.18 * Math.sin(2 * kx * x + 2.0); }

  function fieldSource() {
    var r = prng(777), n = 9, k, code = '', x, y, R, sg;
    for (k = 0; k < n; k++) {
      x = (k + 0.15 + r() * 0.7) / n * LL - LL / 2;
      if (k % 3 === 0) { y = waveY(x) + (r() - 0.5) * 0.5; R = 1.1 + r() * 0.5; }   /* big curls riding the wave */
      else { y = 0.6 + r() * 2.2; R = 0.8 + r() * 0.6; }
      sg = (k % 2 ? -1 : 1);
      code += '{ vec2 dd = vec2(wd(P.x, ' + f5(x) + '), P.y - ' + f5(y) + '); float r2 = dot(dd, dd); float iv = inversesqrt(r2 + 0.03);' +
        ' float w = exp(-r2 / ' + f5(R * R) + '); vec2 tn = vec2(-dd.y, dd.x) * iv * ' + f5(sg) + '; vec2 rd = dd * iv;' +
        ' vel += w * (tn * 2.1 - rd * (0.55 + 0.35 * sin(uT * 0.33 + ' + f5(k * 1.7) + ') ) * ' + f5(sg) + ');' +
        ' vg += w; core += exp(-r2 / ' + f5(R * R * 0.16) + '); }\n';
    }
    return code;
  }

  /* big stars: spread around the whole circle (the course turns), none near the moon, none overlapping */
  function starCalls() {
    var r = prng(4242), out = '', pts = [], k, tries, az, el, R, x, y, z, ok, j, dd;
    var moon = [0.55, 0.42, -0.72], ml = Math.sqrt(0.55 * 0.55 + 0.42 * 0.42 + 0.72 * 0.72);
    pts.push({ x: moon[0] / ml, y: moon[1] / ml, z: moon[2] / ml, R: 0.34 });
    for (k = 0; k < 12; k++) {
      for (tries = 0; tries < 60; tries++) {
        az = -PI / 2 + (k / 12) * TAU - 0.9 + (r() - 0.5) * 0.35; el = 0.14 + Math.pow(r(), 1.4) * 0.62; R = 0.11 + r() * 0.1;
        x = Math.cos(el) * Math.cos(az); y = Math.sin(el); z = Math.cos(el) * Math.sin(az); ok = true;
        for (j = 0; j < pts.length; j++) { dd = Math.acos(Math.max(-1, Math.min(1, x * pts[j].x + y * pts[j].y + z * pts[j].z))); if (dd < (R + pts[j].R) * 1.05) { ok = false; break; } }
        if (ok) { pts.push({ x: x, y: y, z: z, R: R }); out += '  halo(col, d, vec3(' + f5(x) + ',' + f5(y) + ',' + f5(z) + '), ' + f5(R) + ', ' + f5(k * 2.3 + 1.1) + ', 0.17, 0.0);\n'; break; }
      }
    }
    return out;
  }

  var VS = 'varying vec3 vDir;\nvoid main(){ vDir = position; vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = p.xyww; }\n';
  function fragSource() {
    return [
      'precision highp float;',
      'uniform float uT; varying vec3 vDir;',
      'const float PI = 3.14159265, TAU = 6.2831853, S = ' + f5(S) + ', LL = ' + f5(LL) + ';',
      'float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }',
      'float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);',
      '  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y); }',
      'float wd(float a, float b){ return mod(a - b + 0.5 * LL, LL) - 0.5 * LL; }',
      'vec3 pal(float s){ s = clamp(s, 0.0, 1.0) * 5.0;',
      '  vec3 c0 = vec3(.03,.07,.28), c1 = vec3(.06,.17,.50), c2 = vec3(.10,.32,.74), c3 = vec3(.14,.52,.72), c4 = vec3(.58,.82,.93), c5 = vec3(.96,.95,.78);',
      '  if (s < 1.0) return mix(c0, c1, s); if (s < 2.0) return mix(c1, c2, s - 1.0); if (s < 3.0) return mix(c2, c3, s - 2.0);',
      '  if (s < 4.0) return mix(c3, c4, s - 3.0); return mix(c4, c5, s - 4.0); }',
      'float capsule(vec2 q, float hl){ return length(vec2(max(abs(q.x) - hl, 0.0), q.y)); }',
      /* swirl field: x = azimuth*S (periodic), y = elevation*S. returns (stroke angle, colour index, wave band, vortex core) */
      'vec4 field(vec2 P){',
      '  vec2 vel = vec2(0.55, 0.0); float vg = 0.0, core = 0.0;',
      '  float a0 = P.x / LL * TAU;',
      '  float nA = vn(vec2(cos(a0), sin(a0)) * 3.2 + vec2(P.y * 0.8, -P.y * 0.55) + vec2(uT * 0.02, 0.0));',
      '  vel += 0.8 * vec2(cos(nA * 9.4), sin(nA * 9.4));',
      '  float kx = TAU * 6.0 / LL;',
      '  float yc = 1.35 + 0.5 * sin(kx * P.x + 0.7) + 0.18 * sin(2.0 * kx * P.x + 2.0);',
      '  float dyc = 0.5 * kx * cos(kx * P.x + 0.7) + 0.36 * kx * cos(2.0 * kx * P.x + 2.0);',
      '  float dw = P.y - yc; float ww = exp(-dw * dw / 0.30);',
      '  vel += ww * 2.4 * normalize(vec2(1.0, dyc));',
      fieldSource(),
      '  float ang = atan(vel.y, vel.x);',
      '  float s = 0.18 + 0.42 * nA + 0.5 * ww + 0.3 * min(vg, 1.0);',
      '  s += 0.10 * sin(P.x * 1.7 + P.y * 2.3 - uT * 0.9 + nA * 6.0);',
      '  return vec4(ang, s, ww, min(core, 1.0)); }',
      /* one stroke layer: an oriented, outlined, impasto-lit dash in every cell */
      'void layer(inout vec3 col, float az, float el, float c, float seed, float cover, float sz, float outl){',
      '  float NX = floor(LL / c + 0.5); float cs = LL / NX;',
      '  vec2 g = vec2((az / TAU + 0.5) * NX, el * S / cs); vec2 id = floor(g); vec2 f = fract(g) - 0.5;',
      '  vec2 ik = vec2(mod(id.x, NX), id.y);',
      '  float h1 = hash(ik + seed), h2 = hash(ik * 1.31 + seed + 7.7), h3 = hash(ik * 0.77 + seed + 13.1), h4 = hash(ik + seed + 29.3);',
      '  if (h4 > cover) return;',
      '  vec2 cp = vec2(((id.x + 0.5) / NX - 0.5) * LL, (id.y + 0.5) * cs);',
      '  vec4 F = field(cp);',
      '  float a = F.x + (h1 - 0.5) * 0.5 + 0.06 * sin(uT * 0.7 + h2 * 20.0);',
      '  float ca = cos(a), sa = sin(a);',
      '  vec2 q = vec2(ca * f.x + sa * f.y, -sa * f.x + ca * f.y);',
      '  q += (vec2(h2, h3) - 0.5) * 0.10; q.y -= q.x * q.x * (h1 - 0.5) * 1.6;',
      '  float hl = (0.27 + 0.05 * h2) * sz, rd = (0.15 + 0.05 * h3) * sz;',
      '  float sd = capsule(q, hl) - rd;',
      '  if (sd > 0.1) return;',
      '  float hz = 1.0 - smoothstep(-0.05, 0.42, el);',
      '  float s = F.y + (h2 - 0.5) * 0.3;',
      '  s = mix(s, 0.8 + (h3 - 0.5) * 0.15, hz * 0.88);',
      '  s *= mix(1.0, 0.7, smoothstep(0.7, 1.3, el));',
      '  vec3 dc = pal(s);',
      '  float yl = smoothstep(0.55, 0.9, F.w + (h3 - 0.5) * 0.5) * (1.0 - hz);',
      '  dc = mix(dc, mix(vec3(.99,.80,.16), vec3(.97,.55,.12), h1), yl);',
      '  float acr = clamp(q.y / rd, -1.0, 1.0);',
      '  dc *= 0.78 + 0.32 * (0.5 - 0.5 * acr);',
      '  dc += 0.05 * sin(q.y * 40.0 + h1 * 50.0);',
      '  if (h1 < 0.07) dc = vec3(.04,.09,.30);',
      '  float fill = 1.0 - smoothstep(-0.02, 0.02, sd);',
      '  float edge = (1.0 - smoothstep(0.03, 0.09, sd)) * (1.0 - fill);',
      '  col = mix(col, vec3(.02,.05,.20), edge * outl);',
      '  col = mix(col, dc, fill); }',
      /* halo of tangential strokes in concentric rings (mode 0 star with a solid swirling core, 1 moon halo) */
      'vec3 ringCol(float b, float mode){',
      '  if (mode < 0.5) { if (b < 0.5) return vec3(1.0,.93,.50); if (b < 1.5) return vec3(.99,.80,.18); if (b < 2.5) return vec3(.98,.92,.62); if (b < 3.5) return vec3(.62,.85,.95); if (b < 4.5) return vec3(.30,.58,.88); return vec3(.80,.92,.98); }',
      '  if (b < 0.5) return vec3(.99,.66,.14); if (b < 1.5) return vec3(1.0,.86,.30); if (b < 2.5) return vec3(.98,.93,.62); if (b < 3.5) return vec3(.99,.78,.28); if (b < 4.5) return vec3(.66,.86,.94); return vec3(.38,.62,.88); }',
      'void halo(inout vec3 col, vec3 d, vec3 s, float R, float seed, float r0, float mode){',
      '  if (dot(d, s) < cos(min(R * 1.25, 1.4))) return;',
      '  vec3 e1 = normalize(cross(s, vec3(0.0, 1.0, 0.0))); vec3 e2 = cross(e1, s);',
      '  vec2 q = vec2(dot(d, e1), dot(d, e2));',
      '  float r = length(q) / (R * (1.0 + 0.025 * sin(uT * 1.1 + seed * 3.0)));',
      '  float th = atan(q.y, q.x);',
      '  col += (mode < 0.5 ? vec3(1.0,.80,.28) : vec3(1.0,.68,.20)) * exp(-r * 2.6) * 0.26;',
      '  if (mode < 0.5 && r < r0) {',
      '    float sp = sin(th * 2.0 + r * 24.0 / r0 - uT) * 0.5 + 0.5;',
      '    vec3 cc = mix(vec3(1.0,.98,.78), vec3(1.0,.84,.28), r / r0 * 0.8 + sp * 0.25);',
      '    cc = mix(cc, vec3(.95,.58,.10), smoothstep(r0 * 0.78, r0, r));',
      '    col = mix(col, cc * 1.3, 1.0 - smoothstep(r0 * 0.97, r0 * 1.02, r)); return; }',
      '  if (r > r0 && r < 1.0) {',
      '    float bw = (1.0 - r0) / 6.0; float rb = (r - r0) / bw; float bi = floor(rb); float fr = fract(rb) - 0.5;',
      '    float rm = r0 + (bi + 0.5) * bw; float nb = floor(TAU * rm / (bw * 1.55));',
      '    float dir = mod(bi, 2.0) < 0.5 ? 1.0 : -1.0;',
      '    float tt = th + uT * 0.10 * dir * (0.6 + 0.12 * bi) + seed;',
      '    float ta = (tt / TAU + 0.5) * nb; float id = floor(ta);',
      '    float arcw = TAU * rm / nb / bw; float fx = (fract(ta) - 0.5) * arcw;',
      '    vec2 hk = vec2(mod(id, nb) + bi * 31.0, seed * 3.7 + bi);',
      '    float h1 = hash(hk), h2 = hash(hk + 5.3);',
      '    vec3 rc = ringCol(bi, mode);',
      '    col = mix(col, rc, 0.20 * (1.0 - r));',
      '    if (h2 < 1.0 - 0.10 * bi) {',
      '      float a = (h1 - 0.5) * 0.5; float ca = cos(a), sa = sin(a);',
      '      vec2 qq = vec2(ca * fx + sa * fr, -sa * fx + ca * fr); qq.y += (h2 - 0.5) * 0.10;',
      '      float sd = capsule(qq, max(arcw * 0.5 - 0.30, 0.05)) - 0.30;',
      '      float fill = 1.0 - smoothstep(-0.03, 0.03, sd);',
      '      float edge = (1.0 - smoothstep(0.04, 0.12, sd)) * (1.0 - fill);',
      '      vec3 dc = rc * (1.18 - 0.08 * bi) * (0.88 + 0.22 * (0.5 - 0.5 * clamp(qq.y / 0.3, -1.0, 1.0)));',
      '      dc += 0.04 * sin(qq.y * 30.0 + h1 * 40.0);',
      '      col = mix(col, vec3(.03,.07,.26), edge * 0.6);',
      '      col = mix(col, dc, fill); } } }',
      'void moon(inout vec3 col, vec3 d, vec3 s, float rb){',
      '  if (dot(d, s) < cos(rb * 5.0)) return;',
      '  vec3 e1 = normalize(cross(s, vec3(0.0, 1.0, 0.0))); vec3 e2 = cross(e1, s);',
      '  vec2 q = vec2(dot(d, e1), dot(d, e2));',
      '  halo(col, d, s, rb * 3.6, 9.7, 0.34, 1.0);',
      '  vec2 cc = vec2(rb * 0.55, rb * 0.22);',
      '  float sd = max(length(q) - rb, -(length(q - cc) - rb * 0.82));',
      '  if (sd < rb * 0.15) {',
      '    float st = sin(length(q - cc) / rb * 24.0) + (hash(floor(q / rb * 10.0)) - 0.5) * 1.6;',
      '    vec3 mc = mix(vec3(1.0,.62,.10), vec3(1.0,.93,.48), smoothstep(-0.5, 0.5, st)) * 1.3;',
      '    col = mix(col, vec3(.55,.22,.05), (1.0 - smoothstep(-rb * 0.01, rb * 0.01, sd)) * 0.9);',
      '    col = mix(col, mc, 1.0 - smoothstep(-rb * 0.14, -rb * 0.09, sd)); } }',
      /* sparkle stars: one small ringed star per few cells */
      'void sparks(inout vec3 col, float az, float el){',
      '  float NX = 56.0; vec2 g = vec2((az / TAU + 0.5) * NX, el * NX / TAU); vec2 id = floor(g); vec2 f = fract(g) - 0.5;',
      '  vec2 ik = vec2(mod(id.x, NX), id.y); float h = hash(ik + 91.0);',
      '  if (h > 0.22 || el < 0.12) return;',
      '  vec2 o = (vec2(hash(ik + 3.0), hash(ik + 4.0)) - 0.5) * 0.4; float r = length(f - o);',
      '  float tw = 0.7 + 0.3 * sin(uT * (1.5 + h * 9.0) + h * 80.0);',
      '  col += vec3(1.0,.92,.55) * (smoothstep(0.1, 0.04, r) * 1.2 + smoothstep(0.26, 0.1, r) * 0.45 * (0.5 + 0.5 * sin(r * 70.0 - uT * 2.0))) * tw; }',
      'void main(){',
      '  vec3 d = normalize(vDir); float az = atan(d.z, d.x), el = asin(clamp(d.y, -1.0, 1.0));',
      '  float a0 = az; float nU = vn(vec2(cos(a0), sin(a0)) * 3.2 + vec2(el * S * 0.8, -el * S * 0.55));',
      '  float hz = 1.0 - smoothstep(-0.05, 0.42, el);',
      '  float su = mix(0.12 + 0.4 * nU, 0.78, hz * 0.85) * mix(1.0, 0.7, smoothstep(0.7, 1.3, el));',
      '  vec3 col = pal(su) * 0.85;',
      '  layer(col, az, el, 0.30, 1.0, 1.0, 1.0, 0.65);',
      '  layer(col, az, el, 0.19, 5.0, 0.9, 1.0, 0.45);',
      '  layer(col, az, el, 0.12, 9.0, 0.6, 0.95, 0.30);',
      '  sparks(col, az, el);',
      starCalls(),
      '  moon(col, d, normalize(vec3(0.55, 0.42, -0.72)), 0.085);',
      '  col = max(col, 0.0);',
      '  gl_FragColor = vec4(pow(col, vec3(2.2)) * 1.1, 1.0);',
      '}'
    ].join('\n');
  }

  function build(ctx) {
    var T = ctx.THREE || window.THREE; if (!T || !ctx.scene) return null;
    var disposables = [];
    function keep(x) { disposables.push(x); return x; }
    var dome0 = null, c0 = ctx.scene.children, i;
    for (i = 0; i < c0.length; i++) { var m = c0[i]; if (m.isMesh && m.material && m.material.uniforms && m.material.uniforms.uTop) { dome0 = m; break; } }
    if (dome0) dome0.visible = false;

    var R = Math.min(((ctx.camera && ctx.camera.far) || 20000) * 0.9, 40000);
    var U = { uT: { value: 0 } };
    var mat = keep(new T.ShaderMaterial({ uniforms: U, vertexShader: VS, fragmentShader: fragSource(), side: T.BackSide, depthWrite: false, depthTest: true, depthFunc: T.LessEqualDepth, fog: false }));
    var geo = keep(new T.SphereGeometry(R, 48, 24));
    var dome = new T.Mesh(geo, mat);
    dome.frustumCulled = false; dome.renderOrder = 1001; dome.userData.noClear = 1; dome.userData.noBatch = 1;
    ctx.add(dome);
    var cam = ctx.camera;
    ctx.addAnimated(function (t) { U.uT.value = t; if (cam) dome.position.copy(cam.position); });
    if (false && typeof ctx.setPaint === 'function') ctx.setPaint({ strength: 0.85, strokeScale: 1.25, outline: 1 });

    return function () {
      try { if (dome.parent) dome.parent.remove(dome); } catch (e) {}
      for (var q = 0; q < disposables.length; q++) { try { disposables[q].dispose(); } catch (e) {} }
      disposables.length = 0;
    };
  }
})();
