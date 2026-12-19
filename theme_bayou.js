/* Theme: Moonlit Bayou - night river village (Pirates-of-the-Caribbean swamp mood): black water, fog, amber lanterns, fireflies, stilt shacks, boats. */
(function () {
  'use strict';
  var T = THREE, PI = Math.PI;
  function call(ctx, n) { var a = Array.prototype.slice.call(arguments, 2); try { if (ctx && typeof ctx[n] === 'function') return ctx[n].apply(ctx, a); } catch (e) { console.error('bayou ' + n, e); } }
  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  var DROP = 1500; /* water sits this far under the course */

  function glowTex() {
    var c = document.createElement('canvas'); c.width = c.height = 64; var g = c.getContext('2d'), gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(.25, 'rgba(255,255,255,.55)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64); var t = new T.CanvasTexture(c); return t;
  }

  var WATER_VS = 'varying vec3 vW; void main(){ vec4 w = modelMatrix*vec4(position,1.0); vW = w.xyz; gl_Position = projectionMatrix*viewMatrix*w; }';
  var WATER_FS = [
    'uniform float uT; uniform vec3 uMoon; uniform vec3 uFog; uniform vec2 uFogR; uniform vec3 uSky; varying vec3 vW;',
    'float hs(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }',
    'vec2 grad(vec2 p, float t){',
    '  vec2 g = vec2(0.0);',
    '  g += vec2(cos(p.x*.011+t*.7)*.011, cos(p.y*.013-t*.6)*.013)*1.0;',
    '  g += vec2(cos(p.x*.027-t*1.1+p.y*.01)*.027, cos(p.y*.03+t*.9)*.03)*.6;',
    '  g += vec2(cos(p.x*.071+t*1.9+p.y*.05)*.071, cos(p.y*.083-t*1.7)*.083)*.28;',
    '  g += vec2(cos(p.x*.17+t*2.6)*.17, cos(p.y*.19+t*2.2+p.x*.1)*.19)*.09;',
    '  return g; }',
    'void main(){',
    '  vec3 V = normalize(cameraPosition - vW); float d = length(cameraPosition - vW);',
    '  vec2 g = grad(vW.xz, uT) * (1.0 + 2.0*smoothstep(0.0,1800.0,d)*0.0);',
    '  vec3 N = normalize(vec3(-g.x*5.0, 1.0, -g.y*5.0));',
    '  float fr = pow(1.0 - max(dot(N,V),0.0), 3.0);',
    '  vec3 deep = vec3(0.006,0.018,0.024), shallow = vec3(0.02,0.06,0.07);',
    '  vec3 col = mix(deep, shallow, 0.5+0.5*N.x);',
    '  col = mix(col, uSky*0.9, clamp(fr*0.85+0.05,0.0,1.0));',
    '  vec3 R = reflect(-V, N);',
    '  float m = max(dot(R, normalize(uMoon)), 0.0);',
    '  col += vec3(0.75,0.85,1.0) * (pow(m, 380.0)*5.0 + pow(m, 40.0)*0.18) * smoothstep(0.0,0.2,R.y+0.1);',
    '  float sp = smoothstep(.93,1.0,hs(floor(vW.xz*0.35)+floor(uT*1.4)))*0.0;',
    '  float f = clamp((d - uFogR.x)/(uFogR.y-uFogR.x), 0.0, 1.0); f = f*f*(3.0-2.0*f);',
    '  gl_FragColor = vec4(mix(col, uFog, f), 1.0);',
    '}'
  ].join('\n');

  var FLY_VS = [
    'uniform float uT; uniform vec3 uCam; uniform float uWY; uniform float uPx; attribute vec4 aS; varying float vA;',
    'void main(){',
    '  vec3 p = vec3(aS.x, aS.y, aS.z);',
    '  p.x += sin(uT*.5+aS.w*13.0)*140.0; p.z += cos(uT*.43+aS.w*9.0)*140.0; p.y += sin(uT*.8+aS.w*21.0)*60.0;',
    '  vec3 rel = mod(p - uCam + vec3(3500.0), vec3(7000.0)) - vec3(3500.0);',
    '  vec3 wp = vec3(uCam.x+rel.x, uWY + 30.0 + aS.y + sin(uT*.8+aS.w*21.0)*60.0, uCam.z+rel.z);',
    '  vec4 mv = viewMatrix*vec4(wp,1.0); gl_Position = projectionMatrix*mv;',
    '  float bl = 0.45+0.55*sin(uT*(1.6+aS.w*2.0)+aS.w*50.0); vA = max(bl,0.0)*smoothstep(3500.0,2200.0,length(rel.xz));',
    '  gl_PointSize = uPx*(1.0+aS.w)*(380.0/-mv.z); }'
  ].join('\n');
  var FLY_FS = 'varying float vA; void main(){ vec2 q = gl_PointCoord-.5; float r = length(q)*2.0; float a = pow(max(1.0-r,0.0),2.0)*vA; gl_FragColor = vec4(vec3(.7,1.0,.35)*2.2, a); }';

  function themeBayou(ctx) {
    var made = [], alive = true, upd = [];
    function keep(o) { made.push(o); return o; }
    var rnd = prng(0xBA70), path = ctx.path || [], PL = path.length;

    call(ctx, 'setSky', [0.03, 0.06, 0.1], [0.07, 0.15, 0.18], [0.1, 0.18, 0.18], 0.35);
    call(ctx, 'setLights', { hemi: 1.15, sun: 0.5, sunColor: 0x8fb4ff, hemiSky: 0x2f5a6a, hemiGround: 0x0b1612 });
    call(ctx, 'setEnv', 0.5);
    call(ctx, 'setTone', 0.95, 'aces');
    call(ctx, 'streakColor', 0xffb050);
    call(ctx, 'setHud', { font: 'Georgia,"Palatino Linotype",serif', accent: '#f0a64a', accent2: '#5fd3c0', text: '#ffe9c4' });
    call(ctx, 'setPost', { bloom: 0.9, bloomThreshold: 0.72, saturation: 0.96, contrast: 1.1, exposure: 1.0, tint: [0.92, 1.0, 1.05], lift: [0.0, 0.012, 0.018],
      vignette: 0.62, grain: 0.05, aberration: 0.002, speedBlur: 0.2, rays: 0.55, distortion: 0.2, haze: 0.9 });
    call(ctx, 'setGodRays', 0.6, [0.45, 0.62, 0.9]);
    call(ctx, 'setPixelation', 1);
    (ctx.ringMats || []).forEach(function (m, k) { try { m.color.setRGB.apply(m.color, [[2.2, 1.2, .35], [.4, 1.7, 1.4], [2.0, .8, .25]][k % 3]); } catch (e) {} });
    (ctx.finishMats || []).forEach(function (m) { try { if (m.color) m.color.multiplyScalar(.55); } catch (e) {} });
    if (ctx.fog) { ctx.fog.near = 1800; ctx.fog.far = 13000; if (ctx.fog.color) ctx.fog.color.setRGB(0.04, 0.085, 0.1); }
    call(ctx, 'recolorRamps', [0x9a7650, 0x8a6945, 0xa07c55, 0x7c5f3f, 0x907049], 0.95, 1.25);
    call(ctx, 'rimColor', 0xffb04a);
    try { if (ctx.rimMat) { if (ctx.rimMat.color) ctx.rimMat.color.setRGB(2.6, 1.5, .55); } if (ctx.rampMat) { ctx.rampMat.emissive.setRGB(.2, .15, .1); ctx.rampMat.emissiveIntensity = .65; } } catch (e) {}
    call(ctx, 'setRampFx', { macro: 0.35, wear: 0.55, detail: 0.7, scale: 1.2, wet: 0.65, wetColor: [0.05, 0.12, 0.14], dust: 0.0, clearcoat: 0.3, clearcoatRoughness: 0.4 });

    /* mossy hanging mangrove clumps instead of sky islands */
    var islGeo = (function () {
      var g = new T.IcosahedronGeometry(1, 1), p = g.attributes.position, col = [], r = prng(77), i, c = new T.Color();
      for (i = 0; i < p.count; i++) {
        var y = p.getY(i), k = 1 + (r() - .5) * .35; p.setXYZ(i, p.getX(i) * k, y > 0 ? y * .35 : y * 1.5 * (0.6 + r() * .6), p.getZ(i) * k);
        if (y > 0) c.setRGB(.1 + r() * .05, .2 + r() * .08, .1); else c.setRGB(.09 + r() * .04, .06, .04);
        col.push(c.r, c.g, c.b);
      }
      g.setAttribute('color', new T.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return keep(g);
    })();
    var islMat = keep(new T.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
    call(ctx, 'replaceIslands', function (THREE_, r, size) { var g = new THREE_.Group(), m = new THREE_.Mesh(islGeo, islMat); m.scale.set(size * .6, size * .35, size * .6); m.rotation.y = r() * 6; g.add(m); return g; });
    var mistGeo = keep(new T.IcosahedronGeometry(1, 1)), mistMat = keep(new T.MeshBasicMaterial({ color: new T.Color(.08, .16, .18), transparent: true, opacity: .3, depthWrite: false, fog: false }));
    call(ctx, 'replaceClouds', function (THREE_, r) { var g = new THREE_.Group(), m = new THREE_.Mesh(mistGeo, mistMat), s = 260 + r() * 380; m.scale.set(s, s * .22, s * .9); g.add(m); return g; });

    /* ----- water plane that follows the camera and the course height ----- */
    var wMat = keep(new T.ShaderMaterial({ vertexShader: WATER_VS, fragmentShader: WATER_FS, fog: false, uniforms: {
      uT: { value: 0 }, uMoon: { value: new T.Vector3(-.35, .5, -.8) }, uFog: { value: new T.Color(.04, .085, .1) }, uFogR: { value: new T.Vector2(1800, 13000) }, uSky: { value: new T.Color(.07, .14, .17) } } }));
    var wGeo = keep(new T.PlaneGeometry(40000, 40000, 1, 1)); wGeo.rotateX(-PI / 2);
    var water = new T.Mesh(wGeo, wMat); water.frustumCulled = false; water.renderOrder = -1; ctx.add(water);

    function pathYAt(x, z) { var best = 1e30, by = 0, i; for (i = 0; i < PL; i++) { var q = path[i].p, d = (q[0] - x) * (q[0] - x) + (q[2] - z) * (q[2] - z); if (d < best) { best = d; by = q[1]; } } return by; }
    var wy = path.length ? path[0].p[1] - DROP : -DROP, frame = 0, cam = ctx.camera, sunRef = ctx.sun;
    var _sd = new T.Vector3(); /* per-frame scratch vector (avoids a clone every frame) */

    /* ----- moon (follows camera, sits where the sun light comes from) ----- */
    var moonMat = keep(new T.MeshBasicMaterial({ map: glowTex(), color: new T.Color(1.6, 1.8, 2.2), transparent: true, depthWrite: false, fog: false, blending: T.AdditiveBlending }));
    var moon = new T.Mesh(keep(new T.PlaneGeometry(5200, 5200)), moonMat); moon.renderOrder = -1; ctx.add(moon);
    var disc = new T.Mesh(keep(new T.CircleGeometry(1050, 40)), keep(new T.MeshBasicMaterial({ color: new T.Color(2.2, 2.35, 2.6), fog: false, depthWrite: false }))); moon.add(disc); disc.position.z = 1;

    /* ----- fireflies ----- */
    var NF = 260, fa = new Float32Array(NF * 4), fr = prng(5), i;
    for (i = 0; i < NF; i++) { fa[i * 4] = fr() * 7000; fa[i * 4 + 1] = fr() * 1000; fa[i * 4 + 2] = fr() * 7000; fa[i * 4 + 3] = fr(); }
    var fGeo = keep(new T.BufferGeometry()); fGeo.setAttribute('position', new T.BufferAttribute(new Float32Array(NF * 3), 3)); fGeo.setAttribute('aS', new T.BufferAttribute(fa, 4));
    var fMat = keep(new T.ShaderMaterial({ vertexShader: FLY_VS, fragmentShader: FLY_FS, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false,
      uniforms: { uT: { value: 0 }, uCam: { value: new T.Vector3() }, uWY: { value: wy }, uPx: { value: 22 } } }));
    var flies = new T.Points(fGeo, fMat); flies.frustumCulled = false; ctx.add(flies);

    /* ----- lantern bokeh on the water along the course ----- */
    var LN = 170, lp = new Float32Array(LN * 3), lph = new Float32Array(LN), lr = prng(31);
    for (i = 0; i < LN && PL > 3; i++) {
      var idx = Math.min(PL - 1, Math.floor(lr() * PL)), n = path[idx], side = lr() < .5 ? -1 : 1, off = side * (1500 + lr() * 5500);
      lp[i * 3] = n.p[0] + n.r[0] * off; lp[i * 3 + 1] = n.p[1] - DROP + 25 + lr() * 60; lp[i * 3 + 2] = n.p[2] + n.r[2] * off; lph[i] = lr() * 40;
    }
    var lGeo = keep(new T.BufferGeometry()); lGeo.setAttribute('position', new T.BufferAttribute(lp, 3)); lGeo.setAttribute('ph', new T.BufferAttribute(lph, 1));
    var lMat = keep(new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false, uniforms: { uT: { value: 0 } },
      vertexShader: 'uniform float uT; attribute float ph; varying float vF; void main(){ vec4 mv = modelViewMatrix*vec4(position,1.0); gl_Position = projectionMatrix*mv; vF = 0.75+0.25*sin(uT*7.0+ph*3.0)*sin(uT*3.1+ph); gl_PointSize = clamp(1900.0/-mv.z, 2.0, 46.0); }',
      fragmentShader: 'varying float vF; void main(){ float r = length(gl_PointCoord-.5)*2.0; float a = pow(max(1.0-r,0.0),1.8); gl_FragColor = vec4(vec3(1.9,1.0,.34)*vF, a*0.9); }' }));
    var lamps = new T.Points(lGeo, lMat); lamps.frustumCulled = false; ctx.add(lamps);

    /* ----- ramp lamps: lantern posts on every rim (tops) + teal wisp buoys down the valley (bottoms) + a lantern light that travels with the player ----- */
    var RIMW = 836 + 26, RIMH = 999, ld = [], lc = [], lph2 = [], bd = [], bph = [], lq = prng(909), TOPSTEP = 3, BOTSTEP = 4;
    for (i = 1; i < PL - 1; i += TOPSTEP) {
      var q = path[i], s2;
      for (s2 = -1; s2 <= 1; s2 += 2) {
        ld.push(q.p[0] + q.r[0] * RIMW * s2, q.p[1] + RIMH + 8, q.p[2] + q.r[2] * RIMW * s2); lc.push(1.0, 0.95 - lq() * .1, 0.4 + lq() * .1); lph2.push(lq() * 40);
      }
    }
    for (i = 2; i < PL - 1; i += BOTSTEP) { var qb = path[i], jit = (lq() - .5) * 160; bd.push(qb.p[0] + qb.r[0] * jit, qb.p[1] + 55 + lq() * 40, qb.p[2] + qb.r[2] * jit); bph.push(lq() * 40); }
    function lampPoints(pos, ph, cols, size, sizeMax) {
      var g = keep(new T.BufferGeometry()); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('ph', new T.Float32BufferAttribute(ph, 1));
      if (cols) g.setAttribute('col', new T.Float32BufferAttribute(cols, 3));
      var m = keep(new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false, uniforms: { uT: { value: 0 }, uTint: { value: new T.Color(1, 1, 1) }, uK: { value: size } },
        vertexShader: 'uniform float uT; uniform float uK; attribute float ph;' + (cols ? 'attribute vec3 col;' : '') + ' varying float vF; varying vec3 vC; void main(){ vec4 mv = modelViewMatrix*vec4(position,1.0); gl_Position = projectionMatrix*mv; vF = 0.8+0.2*sin(uT*6.0+ph*3.0)*sin(uT*2.3+ph); vC = ' + (cols ? 'col' : 'vec3(1.0)') + '; gl_PointSize = clamp(uK/-mv.z, 3.0, ' + sizeMax + '.0); }',
        fragmentShader: 'uniform vec3 uTint; varying float vF; varying vec3 vC; void main(){ float r = length(gl_PointCoord-.5)*2.0; float a = pow(max(1.0-r,0.0),1.7); float core = pow(max(1.0-r*2.2,0.0),2.0); gl_FragColor = vec4(uTint*vC*(vF*(a+core*1.5)), a); }' }));
      var p = new T.Points(g, m); p.frustumCulled = false; ctx.add(p); return m;
    }
    var rimLampM = lampPoints(ld, lph2, lc, 2600, 30); rimLampM.uniforms.uTint.value.set(2.1, 1.15, .4);
    var botLampM = lampPoints(bd, bph, null, 1800, 22); botLampM.uniforms.uTint.value.set(.35, 1.5, 1.2);
    /* wooden posts + lantern cages (instanced) */
    var NP = ld.length / 3, postG = keep(new T.BoxGeometry(8, 120, 8)), cageG = keep(new T.IcosahedronGeometry(11, 0));
    var postM = keep(new T.MeshLambertMaterial({ color: 0x2a1b10 })), cageM = keep(new T.MeshBasicMaterial({ color: new T.Color(2.4, 1.3, .45), fog: false }));
    var posts = new T.InstancedMesh(postG, postM, NP), cages = new T.InstancedMesh(cageG, cageM, NP), dm = new T.Object3D();
    for (i = 0; i < NP; i++) {
      var lean = 0; dm.rotation.set(0, 0, 0); dm.position.set(ld[i * 3], ld[i * 3 + 1] - 50, ld[i * 3 + 2]); dm.updateMatrix(); posts.setMatrixAt(i, dm.matrix);
      dm.rotation.set(0, lq() * 6, 0); dm.position.set(ld[i * 3], ld[i * 3 + 1] + 22, ld[i * 3 + 2]); dm.updateMatrix(); cages.setMatrixAt(i, dm.matrix);
    }
    posts.frustumCulled = false; cages.frustumCulled = false; ctx.add(posts); ctx.add(cages);

    /* ----- real CC0 swamp scenery via NatureKit (Kenney Nature Kit, dead/bent trees, lilies, stumps; tinted moonlit) ----- */
    var NAT = window.NatureKit && window.NaturePacks && NaturePacks.bayou, nat = null, props = [], updaters = [];
    var waterY = function (pt) { return pt.p[1] - DROP; };
    var BP = { leafsGreen: 0x3f6b62, leafsDark: 0x233c3d, grass: 0x3a5a4c, woodBark: 0x3b3128, woodBarkDark: 0x2a221c, wood: 0x4b3c2e, dirt: 0x2a2620, dirtDark: 0x1d1a16, stone: 0x5b6670, stoneDark: 0x3a434c, colorRed: 0x7a3a40, colorYellow: 0x8a7a40, colorPurple: 0x5a4a7a, colorTan: 0x6a5a48, colorWhite: 0x9aa8b0 };
    if (NAT && PL > 4) {
      nat = NatureKit.scatter(ctx, { path: path, groundY: function () { return -DROP; }, seed: 4242, chunks: 10, far: 17000, items: [
        { pack: 'bayou', palette: BP, palKey: 'bayou', tint: 0xaccbd8, ids: ['tree_palmBend'], n: 90, h: [1700, 2800], lat: [1500, 8000], bias: 1.3, sway: .012, jitter: .3, y: function (x, z, pt) { return waterY(pt) - 25; } },
        { pack: 'bayou', palette: BP, palKey: 'bayou', tint: 0xaccbd8, ids: ['tree_default_fall', 'tree_oak_fall', 'tree_detailed_fall'], n: 260, h: [1800, 3300], lat: [2600, 11000], sway: .006, jitter: .4, y: function (x, z, pt) { return waterY(pt) - 25; } },
        { pack: 'bayou', palette: BP, palKey: 'bayou', tint: 0xaccbd8, ids: ['plant_bushLarge'], n: 420, h: [220, 480], lat: [1300, 7000], sway: .04, jitter: .35, y: function (x, z, pt) { return waterY(pt) - 10; } },
        { pack: 'bayou', palette: BP, palKey: 'bayou', tint: 0xaccbd8, ids: ['lily_large', 'lily_small'], n: 600, h: [40, 90], lat: [1300, 6000], sway: .03, jitter: .3, y: function (x, z, pt) { return waterY(pt) + 4; } },
        { pack: 'bayou', palette: BP, palKey: 'bayou', tint: 0xaccbd8, ids: ['stump_oldTall', 'log_large', 'rock_tallA'], n: 200, h: [120, 520], lat: [1400, 7000], sway: 0, jitter: .3, tilt: .2, y: function (x, z, pt) { return waterY(pt) - 10; } }
      ] });
    }

    /* ----- hero pieces: real CC0 Pirate Kit ships (two half-sunk wrecks), pier docks with lanterns, and a spooky swamp graveyard
       on small mangrove islets set back from the course (Graveyard Kit). Single-use static meshes, merged by batcher.js ----- */
    var B2 = !!(window.NatureKit && window.NaturePacks && NaturePacks.bayou2), B2BASE = (window.NATURE_BASE || 'nature/'), b2Tex = {}, b2Mats = {};
    var LG = [], LGph = [], lgr = prng(0x1A7), graveLampM = null, pirateMat = null, graveMat = null, hr = prng(0x5417);
    var k, j, idx, pt, nx, tx, tz, side, lat, yaw, px, pz, cx, cz, cy, a, r, ca, sa;
    function b2Mat(tex, tint) {
      var key = tex + ':' + tint; if (b2Mats[key]) return b2Mats[key];
      if (!b2Tex[tex]) { var t = b2Tex[tex] = new T.TextureLoader().load(B2BASE + 'tex/' + tex + '.jpg'); t.colorSpace = T.SRGBColorSpace; t.flipY = false; t.anisotropy = 4; keep(t); }
      return (b2Mats[key] = keep(new T.MeshLambertMaterial({ map: b2Tex[tex], color: tint })));
    }
    function b2Put(id, mat, x, y, z, ry, rx, rz) {
      var g = NatureKit.geometry('bayou2', id); if (!g) return null;
      var m = new T.Mesh(g, mat); m.rotation.order = 'YXZ'; m.rotation.set(rx || 0, ry || 0, rz || 0); m.position.set(x, y, z);
      m.castShadow = false; m.receiveShadow = false; ctx.add(m); props.push(m); return m;
    }
    function lampAt(x, y, z) { LG.push(x, y + 104, z); LGph.push(lgr() * 40); }
    function place(i, n) { idx = Math.min(PL - 1, Math.floor((i + .5) / n * PL * .92)); return path[idx]; }
    function gyAt(y0, rr) { var f = rr / 560; return y0 + 84 * (1 - f * f) - 6; }
    if (B2 && PL > 4) {
      pirateMat = b2Mat('bayou2_pirate', 0x8f9aa0); graveMat = b2Mat('bayou2_grave', 0xc4ccd0);
      /* six ships at lat 3800-6400: four afloat, two half-sunk wrecks listing to one side */
      for (k = 0; k < 6; k++) {
        pt = place(k, 6); nx = path[Math.min(PL - 1, idx + 1)];
        tx = nx.p[0] - pt.p[0]; tz = nx.p[2] - pt.p[2]; side = k % 2 ? 1 : -1; lat = 3800 + hr() * 2600; yaw = Math.atan2(tx, tz) + (hr() - .5) * .3;
        px = pt.p[0] + pt.r[0] * lat * side; pz = pt.p[2] + pt.r[2] * lat * side;
        if (k === 2 || k === 5) b2Put('ship-wreck', pirateMat, px, waterY(pt) - 260, pz, yaw, 0, .22);
        else b2Put('ship-pirate-medium', pirateMat, px, waterY(pt) - 60, pz, yaw, 0, 0);
      }
      /* three pier docks with a lantern on two corners */
      for (k = 0; k < 3; k++) {
        pt = place(k, 3); side = k % 2 ? -1 : 1; lat = 3900 + hr() * 800; yaw = Math.atan2(pt.r[0], pt.r[2]);
        px = pt.p[0] + pt.r[0] * lat * side; pz = pt.p[2] + pt.r[2] * lat * side; cy = waterY(pt) - 60;
        b2Put('structure-platform-dock', pirateMat, px, cy, pz, yaw, 0, 0);
        ca = Math.cos(yaw); sa = Math.sin(yaw);
        for (j = 0; j < 2; j++) {
          var lx = j ? 250 : -250, lz = j ? -250 : 250, wx = px + lx * ca + lz * sa, wz = pz - lx * sa + lz * ca;
          b2Put('lantern-candle', graveMat, wx, cy + 341, wz, 0, 0, 0); lampAt(wx, cy + 341, wz);
        }
      }
      /* four swamp graveyard islets set back from the course (lat 4400-6200): gravestones, a crypt, an iron fence arc, lanterns, a dead pine */
      for (k = 0; k < 4; k++) {
        pt = place(k, 4); side = k % 2 ? 1 : -1; lat = 4400 + hr() * 1800;
        cx = pt.p[0] + pt.r[0] * lat * side; cz = pt.p[2] + pt.r[2] * lat * side; cy = waterY(pt);
        var mound = new T.Mesh(islGeo, islMat); mound.scale.set(560, 240, 560); mound.rotation.y = hr() * 6; mound.position.set(cx, cy, cz); ctx.add(mound); props.push(mound);
        a = hr() * 6.283;
        for (j = 0; j < 6; j++) {
          var ga = hr() * 6.283, gr = 250 + hr() * 150;
          b2Put(j % 3 ? 'gravestone-cross' : 'gravestone-round', graveMat, cx + Math.cos(ga) * gr, gyAt(cy, gr), cz + Math.sin(ga) * gr, hr() * 6.283, (hr() - .5) * .14, (hr() - .5) * .14);
        }
        b2Put('crypt-small', graveMat, cx + Math.cos(a) * 130, gyAt(cy, 130) - 4, cz + Math.sin(a) * 130, a + Math.PI / 2, 0, 0);
        var fa0 = a + 1.2;
        for (j = 0; j < 4; j++) {
          var fa = fa0 + j * .52;
          b2Put('iron-fence', graveMat, cx + Math.cos(fa) * 470, gyAt(cy, 470), cz + Math.sin(fa) * 470, -fa - Math.PI / 2, 0, 0);
        }
        for (j = 0; j < 2; j++) {
          var la = a + (j ? .5 : -.5), lxp = cx + Math.cos(la) * 190, lzp = cz + Math.sin(la) * 190, lyp = gyAt(cy, 190);
          b2Put('lantern-candle', graveMat, lxp, lyp, lzp, 0, 0, 0); lampAt(lxp, lyp, lzp);
        }
        var ta = a + 2.6; b2Put('pine-crooked', graveMat, cx + Math.cos(ta) * 420, gyAt(cy, 420), cz + Math.sin(ta) * 420, hr() * 6.283, 0, 0);
      }
      if (LG.length) { graveLampM = lampPoints(LG, LGph, null, 2000, 26); graveLampM.uniforms.uTint.value.set(2.1, 1.15, .4); }
    }

    ctx.addAnimated(function (t, dt) {
      if (!alive) return;
      frame++;
      var cx = cam.position.x, cz = cam.position.z;
      if (frame % 8 === 1 && PL) { var ty = pathYAt(cx, cz) - DROP; wy += (ty - wy) * .5; }
      water.position.set(cx, wy, cz);
      rimLampM.uniforms.uT.value = t; botLampM.uniforms.uT.value = t;
      if (graveLampM) graveLampM.uniforms.uT.value = t;
      wMat.uniforms.uT.value = t; fMat.uniforms.uT.value = t; lMat.uniforms.uT.value = t; fMat.uniforms.uCam.value.set(cx, 0, cz); fMat.uniforms.uWY.value = wy;
      if (sunRef) { _sd.copy(sunRef.position); if (sunRef.target) _sd.sub(sunRef.target.position); _sd.normalize(); wMat.uniforms.uMoon.value.copy(_sd); moon.position.copy(cam.position).addScaledVector(_sd, 15000); moon.lookAt(cam.position); }
      if (ctx.fog && ctx.fog.color) wMat.uniforms.uFog.value.copy(ctx.fog.color);
      if (nat) nat.update(cam, t);
      for (var u = 0; u < updaters.length; u++) updaters[u].userData.update(t, dt);
    });

    if (window.BayouAudio) window.BayouAudio.start();
    return function () {
      alive = false; if (window.BayouAudio) window.BayouAudio.stop(); if (nat) nat.dispose();
      made.forEach(function (g) { try { g.dispose(); } catch (e) {} });
      props.forEach(function (o) { if (o.parent) o.parent.remove(o); });
    };
  }
  (window.ThemePack = window.ThemePack || []).push({ id: 'bayou', name: 'Moonlit Bayou (Pirates)', apply: themeBayou });
})();
