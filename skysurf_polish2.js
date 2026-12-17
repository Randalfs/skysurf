/* Skysurf polish 2: minimal detail layer on top of skysurf_polish.js.
   (1) ~120 soft pastel dust motes drifting around the camera (additive Points, wrapped in a 6000-unit box).
   (2) faint peach horizon glow band: huge camera-following inverted sphere, additive, depthWrite off, fog off.
   Nothing else. */
(function () {
  'use strict';
  var T = THREE, PI = Math.PI;
  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  var MOTE_VS = [
    'uniform float uT; uniform vec3 uCam; uniform float uPx; attribute vec4 aS; varying float vA; varying vec3 vC;',
    'void main(){',
    '  vec3 p = aS.xyz;',
    '  p.x += sin(uT*.07+aS.w*11.0)*90.0; p.z += cos(uT*.05+aS.w*7.0)*90.0; p.y += sin(uT*.09+aS.w*17.0)*45.0;',
    '  vec3 rel = mod(p - uCam + vec3(3000.0), vec3(6000.0)) - vec3(3000.0);',
    '  vec3 wp = uCam + rel;',
    '  vec4 mv = viewMatrix*vec4(wp,1.0); gl_Position = projectionMatrix*mv;',
    '  float tw = 0.7+0.3*sin(uT*(0.8+aS.w*1.7)+aS.w*40.0);',
    '  float edge = smoothstep(3000.0,2200.0,length(rel));',
    '  vA = tw*edge*0.55;',
    '  vec3 pastel = mix(vec3(1.0,0.82,0.86), vec3(0.78,0.84,1.0), fract(aS.w*7.3));',
    '  vC = mix(pastel, vec3(1.0,0.93,0.78), step(0.5, fract(aS.w*3.1)));',
    '  gl_PointSize = min(uPx*(0.5+aS.w)*(420.0/-mv.z), 24.0); }'
  ].join('\n');
  var MOTE_FS = 'varying float vA; varying vec3 vC; void main(){ vec2 q = gl_PointCoord-.5; float r = length(q)*2.0; float a = pow(max(1.0-r,0.0),2.2)*vA; gl_FragColor = vec4(vC*a, a); }';

  var HORIZON_VS = 'varying vec3 vDir; void main(){ vDir = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }';
  var HORIZON_FS = [
    'uniform vec3 uPeach; uniform float uK; varying vec3 vDir;',
    'void main(){',
    '  float h = abs(vDir.y);',
    '  float band = pow(1.0 - smoothstep(0.0, 0.32, h), 2.0);',
    '  float a = band*uK*smoothstep(-0.02, 0.02, -vDir.y+0.02);',
    '  gl_FragColor = vec4(uPeach*a, a); }'
  ].join('\n');

  function skysurfPolish2(ctx) {
    var made = [], alive = true, cam = ctx.camera;
    function keep(o) { made.push(o); return o; }
    var rnd = prng(0x5C7), NM = 120, ma = new Float32Array(NM * 4), i;
    for (i = 0; i < NM; i++) {
      ma[i * 4] = (rnd() - .5) * 6000; ma[i * 4 + 1] = (rnd() - .5) * 2400; ma[i * 4 + 2] = (rnd() - .5) * 6000; ma[i * 4 + 3] = rnd();
    }
    var mGeo = keep(new T.BufferGeometry());
    mGeo.setAttribute('position', new T.BufferAttribute(new Float32Array(NM * 3), 3));
    mGeo.setAttribute('aS', new T.BufferAttribute(ma, 4));
    var mMat = keep(new T.ShaderMaterial({ vertexShader: MOTE_VS, fragmentShader: MOTE_FS, transparent: true, depthWrite: false,
      blending: T.AdditiveBlending, fog: false, uniforms: { uT: { value: 0 }, uCam: { value: new T.Vector3() }, uPx: { value: 14 } } }));
    var motes = new T.Points(mGeo, mMat); motes.frustumCulled = false; motes.renderOrder = 2; ctx.add(motes);

    var hGeo = keep(new T.SphereGeometry(12000, 48, 24));
    var hMat = keep(new T.ShaderMaterial({ vertexShader: HORIZON_VS, fragmentShader: HORIZON_FS, transparent: true, depthWrite: false,
      blending: T.AdditiveBlending, fog: false, side: T.BackSide, uniforms: { uPeach: { value: new T.Color(1.0, 0.62, 0.48) }, uK: { value: 0.16 } } }));
    var horizon = new T.Mesh(hGeo, hMat); horizon.frustumCulled = false; horizon.renderOrder = -2; ctx.add(horizon);

    ctx.addAnimated(function (t) {
      if (!alive || !cam) return;
      mMat.uniforms.uT.value = t;
      mMat.uniforms.uCam.value.copy(cam.position);
      horizon.position.copy(cam.position);
    });

    return function () {
      alive = false;
      [motes, horizon].forEach(function (o) { try { o.visible = false; } catch (e) {} });
      made.forEach(function (g) { try { g.dispose(); } catch (e) {} });
    };
  }

  var pack = window.ThemePack || [], th = null, k;
  for (k = 0; k < pack.length; k++) if (pack[k].id === 'skysurf') th = pack[k];
  if (!th) return;
  var prev = th.apply;
  th.apply = function (ctx) {
    var d = prev.call(this, ctx), dispose2 = null;
    try { dispose2 = skysurfPolish2(ctx); } catch (e) { console.error('skysurf polish2', e); }
    return function () {
      try { if (typeof dispose2 === 'function') dispose2(); } catch (e) {}
      if (typeof d === 'function') d();
    };
  };
})();
