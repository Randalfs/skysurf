/* The skater: a real person with a beanie, goggles, a bandana over his face, headphones, a jersey and baggy jeans, on his board, with a knife in his right hand. Ghosts, online players and the tutorial ride as him.
   var s = Skater.make({ color: 0x33e6ff, key: 'any text', ghost: true });   color = his jersey, key picks his jeans and shoes (none: blue jeans, red shoes)
   Add knife: 'karambit', finish: 2 to give him that knife of the game (knives_a.js, knives_b.js) instead of his own plain one.
   s.root goes into the scene (it is empty until the model has loaded, about 2 MB, once). Then every frame one of these:
     s.ride(x, y, z, yaw, seconds, camera)          a player's position as the game records it; he finds the ramp under him by himself.
                                                    He is drawn 1.4 times life size, so that he can be made out from behind
     s.stand(point, forward, up, air 0..1, seconds)  placed by hand, as in the tutorial
   For close-ups (hero.js): s.veil(0..1) shows or hides him, s.pose(dt) keeps him in his last pose but alive, s.gaze(point, dt) turns his head
   to a point (null: back to the ride), s.spin() twirls his knife once, s.cheer(seconds) lets him celebrate. Skater.ready() says whether the model is there.
   s.dispose() when he is no longer needed. He is 58 units tall; forward is -z, up is +y, and his origin is on the ground under the board. */
(function () {
  var T = window.THREE, BASE = 'skater/', V = '?v=2', P = null, D = null, FEET = 16; /* a recorded position is 16 above the ground, see R in game.js */
  var JEANS = [null, 0x2b2f38, 0xb99c70, 0x59636f], SHOES = [null, 0xf0eee6, 0xe8b93c, 0x35c6c0]; /* null keeps the painted colour */

  /* ---------- loading ---------- */
  function load() {
    if (P) return P;
    var tl = new T.TextureLoader(), own = window.createImageBitmap && /Chrome|Firefox/.test(navigator.userAgent), plain = function (n) { return new Promise(function (ok, no) { tl.load(BASE + n + V, ok, undefined, no); }); };
    var beside = function (n) { /* the browser unpacks the picture beside the running game, otherwise that costs four frames at the worst moment */ return fetch(BASE + n + V).then(function (r) { if (!r.ok) throw new Error(n + ' ' + r.status); return r.blob(); }).then(function (b) { return createImageBitmap(b, { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); }).then(function (i) { var t = new T.Texture(i); t.flipY = false; t.needsUpdate = true; return t; }).catch(function () { return plain(n); }); };
    var tex = function (n, srgb) { return (own ? beside(n) : plain(n)).then(function (t) { if (srgb) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; }); };
    P = Promise.all([fetch(BASE + 'skater.bin' + V).then(function (r) { if (!r.ok) throw new Error('skater ' + r.status); return r.arrayBuffer(); }), tex('col.jpg', 1), tex('nor.jpg'), tex('mask.png')]).then(function (a) {
      var b = a[0], n = new DataView(b).getUint32(0, true), m = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), o = 4 + n, v = m.v, g = new T.BufferGeometry(), q = new Uint16Array(b.slice(o, o += v * 6)), p = new Float32Array(v * 3), i;
      for (i = 0; i < v * 3; i++) p[i] = m.lo[i % 3] + (m.hi[i % 3] - m.lo[i % 3]) * q[i] / 65535;
      g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('uv', new T.BufferAttribute(new Uint16Array(b.slice(o, o += v * 4)), 2, true));
      g.setIndex(new T.BufferAttribute(new Uint16Array(b.slice(o, o += m.i * 2)), 1)); g.setAttribute('normal', new T.BufferAttribute(new Int8Array(b.slice(o, o += v * 3)), 3, true));
      g.setAttribute('skinIndex', new T.BufferAttribute(new Uint8Array(b.slice(o, o += v * 4)), 4)); g.setAttribute('skinWeight', new T.BufferAttribute(new Uint8Array(b.slice(o, o += v * 4)), 4, true));
      g.setAttribute('look', new T.BufferAttribute(new Uint8Array(b.slice(o, o += v * 4)), 4, true)); loosen(g, new Int8Array(b, o, m.w * 4), new Uint8Array(b, o + m.w * 4, m.w * 4));
      g.boundingSphere = new T.Sphere(new T.Vector3(0, 32, 0), 60); D = { g: g, bare: bare(g, m.parts[m.parts.length - 1][3]), bones: m.bones, at: {}, col: a[1], nor: a[2], mask: a[3] };
      m.bones.forEach(function (b) { D.at[b[0]] = new T.Vector3(b[2], b[3], b[4]); }); D.legs = [leg('L'), leg('R')]; warm(); return D;
    });
    P.catch(function (e) { P = null; console.warn('The skater did not load:', e && e.message); }); return P;
  }
  /* ---------- the wind in his clothes ----------
     The body file says for every point of the jeans, the jersey, the cable, the bandana and the hair how loose it is and which way leads away from the body (made by a script together with the body).
     Five springs per skater, one for each piece, are pushed by the air and by his own movements; the graphics card moves the points: with the spring, plus folds that run through the cloth. No extra drawing steps. */
  function loosen(g, a, c) {
    var n = g.attributes.position.count, A = new Int8Array(n * 4), C = new Uint8Array(n * 4); A.set(a); C.set(c); /* everything that can move comes first in the list */
    g.setAttribute('wAway', new T.BufferAttribute(A, 4, true)); g.setAttribute('wHow', new T.BufferAttribute(C, 4, true));
  }
  var BLOW = 'attribute vec4 wAway, wHow; uniform vec3 uPush[5]; uniform vec4 uWave; uniform vec3 uAir;\n' + /* uWave: where the two sets of folds are, how high they are, how fast he is. uAir: where the air goes */
    'vec3 skBlow(vec3 p, inout vec3 n) { float L = wAway.w; if (L < .01) return p; vec3 a = wAway.xyz, d = uPush[int(wHow.x * 255. + .5)] * L; float o = dot(d, a), room = wHow.y * 6.;\n' +
    ' d += a * (max(o, -room * .55) - o + .3 * length(d) * smoothstep(0., .9, dot(a, uAir))); float lee = .3 + .7 * smoothstep(-.35, .8, dot(a, uAir)), h = uWave.z * wHow.z * lee; vec3 k1 = vec3(.16, .30, .58), k2 = vec3(-.34, .52, .86); float f1 = dot(p, k1) - uWave.x, f2 = dot(p, k2) - uWave.y + sin(f1) * .6;\n' +
    ' vec3 g = h * (k1 * cos(f1) + k2 * .55 * cos(f2)); n = normalize(n - (g - n * dot(g, n)) * sign(dot(n, a) + .001)); return p + d + a * h * (sin(f1) + .55 * sin(f2)); }\n';
  function blown(s, w) { /* the same movement for his colours, his depth and a ghost's outline, or they would come apart */
    s.uniforms.uPush = w.push; s.uniforms.uWave = w.wave; s.uniforms.uAir = w.air;
    s.vertexShader = BLOW + s.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n vec3 skP = skBlow(position, objectNormal);').replace('#include <begin_vertex>', 'vec3 transformed = skP;');
  }
  var SPRING = [ /* jeans, jersey, sleeves, cable, bandana and hair: how far the wind pushes them (units), how often they swing in a second, how soon they calm down, how much a jolt throws them */
    { far: 3.7, f: 2.1, z: .30, jolt: .020 }, { far: 3.5, f: 2.6, z: .32, jolt: .014 }, { far: 2.6, f: 3.0, z: .34, jolt: .012 }, { far: 7.5, f: 1.35, z: .16, jolt: .055 }, { far: 5.2, f: 2.4, z: .18, jolt: .040 }];
  function calmAir() { var v = function () { return new T.Vector3(); }; return { push: { value: [v(), v(), v(), v(), v()] }, sp: [v(), v(), v(), v(), v()], wave: { value: new T.Vector4() }, air: { value: new T.Vector3(0, 0, 1) }, now: v(), old: v(), kick: v(), dv: 0, fresh: true }; }
  var wa = new T.Vector3(), wj = new T.Vector3(), wq = new T.Quaternion();
  function blow(S, dt) { /* S.vel is his speed in the world; the air comes from the other side */
    var w = S.wind, i, k, h, n, s, gust; wa.copy(S.vel).divideScalar(-S.root.scale.x * 1450).applyQuaternion(wq.copy(S.root.quaternion).invert()); s = wa.length(); if (s > 1.25) wa.multiplyScalar(1.25 / s); s = Math.min(s, 1.25);
    if (w.fresh) { w.now.copy(wa); w.old.copy(wa); } if (dt <= 0 && !w.fresh) return;
    w.now.lerp(wa, ease(7, dt)); wj.copy(w.now).sub(w.old); w.old.copy(w.now); wj.y += (S.dv - w.dv) * .10; w.dv = S.dv; /* a jolt: speeding up, braking, landing. The cloth stays behind */
    if (s > .02) w.air.value.copy(w.now).normalize(); wa.set(0, 0, 0); gust = 1 + .16 * Math.sin(S.t * 2.7 + S.ph) + .10 * Math.sin(S.t * 6.1 + S.ph * 2);
    for (i = 0; i < 5; i++) {
      var q = SPRING[i], P = w.push.value[i], v = w.sp[i], om = q.f * 6.2832; wa.copy(w.now).multiplyScalar(q.far * gust); wa.x -= S.turn * q.far * .20; wa.y += Math.sin(S.t * 1.7 + i) * .05 * q.far; wa.clampLength(0, q.far * 1.5);
      if (w.fresh) { P.copy(wa); v.set(0, 0, 0); continue; } v.addScaledVector(wj, q.jolt * om * om * 2);
      n = Math.max(1, Math.ceil(dt / .012)); h = dt / n; while (n--) { v.x += ((wa.x - P.x) * om * om - v.x * 2 * q.z * om) * h; v.y += ((wa.y - P.y) * om * om - v.y * 2 * q.z * om) * h; v.z += ((wa.z - P.z) * om * om - v.z * 2 * q.z * om) * h; P.addScaledVector(v, h); } P.clampLength(0, q.far * 1.9);
    }
    k = w.wave.value; k.x = (k.x + dt * (3 + 17 * s)) % 6283.185; k.y = (k.y + dt * (4 + 25 * s)) % 6283.185; k.z = .05 + .9 * Math.min(1, s * 1.1) * gust; k.w = s; w.fresh = false;
  }
  function bare(g, end) { /* the same body without the plain knife: its triangles are the last ones, and this copy stops before them */
    var b = new T.BufferGeometry(), n; for (n in g.attributes) b.setAttribute(n, g.attributes[n]); b.setIndex(g.index); b.setDrawRange(0, end); b.boundingSphere = g.boundingSphere; return b;
  }
  var spare = null, turn = 0; /* he stays, never seen: without anybody using them his shaders would be thrown away again */
  function warm() { /* show him once, too small to see and with the knife you picked, so that neither the pause screen nor the first ghost makes the picture stutter. Again after every change of world (curtain.js): another light and another fog need other shaders */
    var n = 0, s = spare, made = false, mine = ++turn, pics = s ? [] : ['col', 'nor', 'mask']; if (D) (function go() {
      var c = window.__ctx; if (mine !== turn) return; if (n++ > 900) { if (s) s.root.removeFromParent(); return; } if (!c || !c.scene || !c.camera) { requestAnimationFrame(go); return; }
      if (s && s.whoWas !== (window.__who || '')) { s.root.removeFromParent(); s.dispose(); s = spare = null; made = false; } /* another character was picked */
      if (!s) { var fin = 0; try { fin = parseInt(localStorage.getItem('skysurf_skin')) || 0; } catch (e) {} s = spare = make({ ghost: true, knife: window.__knifeId, finish: fin, who: window.__who || undefined }); s.whoWas = window.__who || ''; s.root.scale.setScalar(1e-4); }
      if (!s.ready) { requestAnimationFrame(go); return; }
      if (pics.length) { c.renderer.initTexture(D[pics.shift()]); requestAnimationFrame(go); return; } /* one picture at a time onto the graphics card */
      if (!made) { made = true; n = 0; var on = function () { c.scene.add(s.root); go(); }; if (window.__compile) window.__compile(s.root).then(on, on); else on(); return; } /* his shaders are made beside the running game */
      s.root.position.copy(c.camera.position).add(c.camera.getWorldDirection(new T.Vector3()).multiplyScalar(60)); if (n < 8) requestAnimationFrame(go); else { c.scene.remove(s.root); for (var k in met) if (met[k].s && k !== s.whoWas) line.push(k); greet(); }
    })();
  }
  /* The characters of the others (online, family race): Skater.meet('c') as soon as somebody with him is in the room. He is fetched, put onto the graphics card in small steps and shown once, too small to see; only then does knows('c') say yes and somebody
     rides as him. Doing that when he first appeared made the race stand still for up to half a second. */
  var met = {}, line = [], greeting = false;
  function meet(id) {
    if (!id || !window.SkaterWho || !SkaterWho[id]) return Promise.resolve(false); var m = met[id]; if (m) return m.p;
    m = met[id] = { s: null, ok: null, done: false, p: null }; m.p = new Promise(function (ok) { m.ok = ok; });
    fetchWho(id).then(function () { if (!SkaterWho[id].data()) { delete met[id]; m.ok(false); return; } line.push(id); greet(); }, function () { delete met[id]; m.ok(false); }); return m.p;
  }
  function greet() { /* one after the other */
    if (greeting || !line.length) return; var id = line.shift(), m = met[id], n = 0, pics = ['col', 'nor'], made = false; if (!m) { greet(); return; } greeting = true;
    var end = function () { if (m.s) m.s.root.removeFromParent(); greeting = false; m.done = true; m.ok(true); greet(); };
    (function go() {
      var c = window.__ctx; if (n++ > 900) { end(); return; } if (!c || !c.scene || !c.camera) { requestAnimationFrame(go); return; }
      if (!m.s) { m.s = make({ who: id, knife: window.__knifeId }); m.s.root.scale.setScalar(1e-4); } if (!m.s.ready) { requestAnimationFrame(go); return; }
      if (pics.length) { c.renderer.initTexture(SkaterWho[id].data()[pics.shift()]); requestAnimationFrame(go); return; }
      if (!made) { made = true; n = 0; var on = function () { c.scene.add(m.s.root); go(); }; if (window.__compile) window.__compile(m.s.root).then(on, on); else on(); return; }
      m.s.root.position.copy(c.camera.position).add(c.camera.getWorldDirection(new T.Vector3()).multiplyScalar(60)); if (n < 5) requestAnimationFrame(go); else end();
    })();
  }
  var KIT = { blown: blown, twirl: twirl, stuff: '', tex: function (n, v, srgb) { return new Promise(function (ok, no) { new T.TextureLoader().load(BASE + n + v, function (t) { if (srgb) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; ok(t); }, undefined, no); }); } }; /* what the other bodies (cloth.js) borrow */
  function flag(o) { o.userData.noClear = 1; o.userData.noBatch = 1; o.userData.tcl = 1; return o; }

  /* ---------- how he looks ---------- */
  function hash(s) { var h = 7, i; s = String(s || ''); for (i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; }
  /* What he is made of, per point (look: roughness, metal, skin, fuzz). Goggles, eyes, plastic and metal mirror the sky of the world he is in, skin lets light through at the edge of a shadow, wool and denim have a soft edge */
  var STUFF = ' vec3 skV = normalize(vViewPosition), skRf = reflect(-skV, normal), skS = vec3(.62, .70, .82), skG = vec3(.26, .24, .27), skU = normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz); float skNV = clamp(dot(normal, skV), 0., 1.), skQ = vLook.x;\n' +
    '#if NUM_HEMI_LIGHTS > 0\n skS = hemisphereLights[0].skyColor; skG = hemisphereLights[0].groundColor * .6;\n#endif\n' +
    ' float skH = dot(skRf, skU); vec3 skE = mix(skG, skS, smoothstep(-.06 - skQ * .7, .06 + skQ * .7, skH)) + skS * .8 * exp(-abs(skH - .08) * 9.) * (1. - skQ); vec3 skF0 = mix(vec3(.045), diffuseColor.rgb, vLook.y);\n' +
    ' reflectedLight.indirectSpecular += skE * (skF0 + (1. - skF0) * pow(1. - skNV, 5.) * (1. - skQ)) * (1. - skQ * .92) * .62;\n' +
    ' reflectedLight.indirectDiffuse += diffuseColor.rgb * skS * (vLook.w * .30 * pow(1. - skNV, 2.5));\n' +
    '#if NUM_DIR_LIGHTS > 0\n float skD = dot(normal, directionalLights[0].direction); reflectedLight.directDiffuse += diffuseColor.rgb * directionalLights[0].color * vLook.z * max(0., (skD + .4) / 1.4 - max(skD, 0.)) * vec3(.20, .065, .035);\n#endif\n';
  KIT.stuff = STUFF;
  function material(o, wind) {
    var h = hash(o.key), any = o.key !== undefined && o.key !== null, k = [o.color === undefined ? null : o.color, any ? JEANS[h % 4] : null, any ? SHOES[(h >> 3) % 4] : null], m = new T.MeshStandardMaterial({ map: D.col, normalMap: D.nor, roughness: 1, metalness: 1, side: T.DoubleSide, envMapIntensity: .35, transparent: !o.solid, fog: o.fog !== false });
    var U = { tMask: { value: D.mask }, uOn: { value: new T.Vector3() }, uA: { value: new T.Color() }, uB: { value: new T.Color() }, uC: { value: new T.Color() }, uRim: { value: new T.Color(o.color === undefined ? 0xffffff : o.color).multiplyScalar(o.ghost ? .2 : .12) } };
    [U.uA, U.uB, U.uC].forEach(function (u, i) { if (k[i] !== null) { u.value.set(k[i]); U.uOn.value.setComponent(i, 1); } });
    m.onBeforeCompile = function (s) {
      for (var n in U) s.uniforms[n] = U[n]; blown(s, wind); s.vertexShader = 'attribute vec4 look; varying vec4 vLook;\n' + s.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n vLook = look;');
      s.fragmentShader = 'uniform sampler2D tMask; uniform vec3 uOn, uA, uB, uC, uRim; varying vec4 vLook;\n' + s.fragmentShader
        .replace('#include <map_fragment>', '#include <map_fragment>\n vec3 skM = texture2D(tMask, vMapUv).rgb * uOn; float skL = dot(diffuseColor.rgb, vec3(.2126, .7152, .0722));\n' +
          ' diffuseColor.rgb = mix(diffuseColor.rgb, uA * clamp(skL / .17, 0., 1.5), skM.r); diffuseColor.rgb = mix(diffuseColor.rgb, uB * clamp(.34 + skL / .24, 0., 1.6), skM.g); diffuseColor.rgb = mix(diffuseColor.rgb, uC * clamp(skL / .14, 0., 1.5), skM.b);')
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(vLook.x, .05, 1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vLook.y;')
        .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + STUFF)
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n float skR = 1. - abs(dot(nonPerturbedNormal, normalize(vViewPosition))); totalEmissiveRadiance += diffuseColor.rgb * .14 + uRim * skR * skR * skR;');
    };
    m.customProgramCacheKey = function () { return 'skater'; }; return m;
  }
  function edge(o, wind) { /* a ghost has a thin line in his colour around him: the same body, a little fatter, seen from the inside */
    var m = new T.MeshBasicMaterial({ color: o.color === undefined ? 0xffffff : o.color, side: T.BackSide, transparent: true, depthWrite: false, fog: false });
    m.onBeforeCompile = function (s) { blown(s, wind); s.vertexShader = s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n mvPosition.xyz += normalize(normalMatrix * objectNormal) * max(-mvPosition.z, 0.) * .0036; gl_Position = projectionMatrix * mvPosition;'); };
    m.customProgramCacheKey = function () { return 'skaterEdge'; }; return m;
  }
  /* ---------- a knife of the game in his hand, made light: one piece, with its colours painted on the corners ---------- */
  var KN = {}, HOLD = { at: [17.5795, 28.7457, 16.5164], tip: [.8973, .4368, .0640], edge: [-.0296, -.0853, .9959], size: 14.4, mid: .165 }; /* his closed fist, printed by the script that closed it */
  function reader(t) { /* the colours of a picture, small */
    var i = t && t.image; if (!i || !i.width) return null; var c = document.createElement('canvas'), x = c.getContext('2d', { willReadFrequently: true }); c.width = c.height = 48; x.drawImage(i, 0, 0, 48, 48);
    var d = x.getImageData(0, 0, 48, 48).data, q = new T.Vector2(); t.updateMatrix(); return function (u, v, out) { q.set(u, v).applyMatrix3(t.matrix); var a = Math.min(47, (q.x - Math.floor(q.x)) * 48 | 0), b = Math.min(47, (1 - (q.y - Math.floor(q.y))) * 48 | 0), k = (b * 48 + a) * 4; return out.setRGB(d[k] / 255, d[k + 1] / 255, d[k + 2] / 255, T.SRGBColorSpace); };
  }
  function knife(id, fin) {
    var w = (window.KnifePack || []).filter(function (k) { return k.id === id; })[0]; if (!w) return null;
    fin = Math.floor(+fin) || 0; fin = fin > 0 && fin < (w.skins || [0]).length ? fin : 0; var key = id + fin; if (KN[key]) return KN[key];
    var o = w.build(fin), P = [], N = [], C = [], G = [], p = new T.Vector3(), n = new T.Vector3(), c = new T.Color(), e = new T.Color(), box = new T.Box3(), M = new T.Matrix3(), junk = []; o.updateMatrixWorld(true);
    o.traverse(function (m) {
      if (!m.isMesh) return; junk.push(m); var a = [].concat(m.material)[0], g = m.geometry, A = g.attributes, i, j, k; if (a.blending === T.AdditiveBlending || a.isMeshBasicMaterial || a.opacity < .4) return;
      if (box.setFromObject(m).getSize(p).length() < .05) return; /* screws and the like: far too small to see on him */
      var look = reader(a.map), glow = a.emissive && a.emissive.getHex() && a.emissiveIntensity > .5 ? 1 : 0, x = g.index ? g.index.array : null, L = x ? x.length : A.position.count; M.getNormalMatrix(m.matrixWorld);
      for (i = 0; i + 2 < L; i += 3) {
        var u = 0, v = 0; if (look) for (j = 0; j < 3; j++) { k = x ? x[i + j] : i + j; u += A.uv.getX(k) / 3; v += A.uv.getY(k) / 3; }
        for (j = 0; j < 3; j++) {
          k = x ? x[i + j] : i + j; p.fromBufferAttribute(A.position, k).applyMatrix4(m.matrixWorld); n.fromBufferAttribute(A.normal, k).applyMatrix3(M).normalize(); P.push(p.x, p.y, p.z); N.push(n.x, n.y, n.z);
          c.copy(a.color); if (a.vertexColors && A.color) c.multiply(e.fromBufferAttribute(A.color, k)); if (look) c.multiply(look(A.uv.getX(k) * .8 + u * .2, A.uv.getY(k) * .8 + v * .2, e)); if (glow && !look) c.copy(a.emissive); if (!glow && a.metalness > .5) c.multiplyScalar(.62); /* metal without reflections would look like white plastic */ C.push(c.r, c.g, c.b); G.push(glow);
        }
      }
    });
    junk.forEach(function (m) { m.geometry.dispose(); }); var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setAttribute('color', new T.Float32BufferAttribute(C, 3)); g.setAttribute('glow', new T.Float32BufferAttribute(G, 1));
    return (KN[key] = g);
  }
  function held(g, o, H, hand) { H = H || HOLD; hand = hand || D.at.handR; /* blade forward out of his fist, edge away from the palm */
    var m = new T.MeshStandardMaterial({ vertexColors: true, roughness: .42, metalness: 0, side: T.DoubleSide, envMapIntensity: .5, transparent: !o.solid, fog: o.fog !== false });
    m.onBeforeCompile = function (s) {
      s.vertexShader = 'attribute float glow; varying float vGlow;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vGlow = glow;');
      s.fragmentShader = 'varying float vGlow;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n float skR = 1. - abs(dot(normal, normalize(vViewPosition))); totalEmissiveRadiance += diffuseColor.rgb * (.18 + vGlow) + vec3(.22) * skR * skR;');
    };
    m.customProgramCacheKey = function () { return 'skaterKnife'; };
    var k = new T.Mesh(g, m), z = new T.Vector3().fromArray(H.tip).negate().normalize(), y = new T.Vector3().fromArray(H.edge).negate(); y.addScaledVector(z, -y.dot(z)).normalize(); var x = new T.Vector3().crossVectors(y, z);
    k.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, z)); k.scale.setScalar(H.size); k.position.fromArray(H.at).sub(hand).addScaledVector(z, -H.mid * H.size); k.renderOrder = 7; k.frustumCulled = false; k.userData.hold = { q: k.quaternion.clone(), p: k.position.clone(), o: new T.Vector3().fromArray(H.at).sub(hand), x: x.clone().normalize() }; return flag(k);
  }
  var SH = null;
  function shadow() { /* a soft dark spot on the ramp under the board */
    if (!SH) { var c = document.createElement('canvas'); c.width = c.height = 64; var x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 2, 32, 32, 31); g.addColorStop(0, 'rgba(10,8,24,.62)'); g.addColorStop(.5, 'rgba(10,8,24,.34)'); g.addColorStop(1, 'rgba(10,8,24,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64); SH = { t: new T.CanvasTexture(c), g: new T.PlaneGeometry(44, 70).rotateX(-Math.PI / 2) }; }
    var m = new T.Mesh(SH.g, new T.MeshBasicMaterial({ map: SH.t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); m.position.y = .7; return flag(m);
  }

  /* ---------- the ramp under him ---------- */
  var CELL = 500, map = null, mapN = -1, mapNo = 0, SIZE = 1.4, hit = { d: 0, p: new T.Vector3(), n: new T.Vector3() }, tri = new T.Triangle(), vp = new T.Vector3(), vq = new T.Vector3();
  function ground(p, reach) { /* the closest piece of track within reach: fills hit, or returns null */
    var L = window.__g && window.__g.tris, i, j, k, t; if (!L) return null;
    if (mapN !== L.length || mapNo !== window.__mapNo) { /* a new track */
      map = new Map(); mapN = L.length; mapNo = window.__mapNo;
      for (i = 0; i < L.length; i++) {
        t = L[i]; var j1 = Math.floor(Math.max(t.a[0], t.b[0], t.c[0]) / CELL), k0 = Math.floor(Math.min(t.a[2], t.b[2], t.c[2]) / CELL), k1 = Math.floor(Math.max(t.a[2], t.b[2], t.c[2]) / CELL);
        for (j = Math.floor(Math.min(t.a[0], t.b[0], t.c[0]) / CELL); j <= j1; j++) for (k = k0; k <= k1; k++) { var key = j + ',' + k, a = map.get(key); if (!a) map.set(key, a = []); a.push(t); }
      }
    }
    var x1 = Math.floor((p.x + reach) / CELL), z0 = Math.floor((p.z - reach) / CELL), z1 = Math.floor((p.z + reach) / CELL), best = null; hit.d = reach;
    for (j = Math.floor((p.x - reach) / CELL); j <= x1; j++) for (k = z0; k <= z1; k++) {
      var c = map.get(j + ',' + k); if (!c) continue;
      for (i = 0; i < c.length; i++) {
        t = c[i]; var dx = p.x - t.cx, dy = p.y - t.cy, dz = p.z - t.cz, r = t.r + reach; if (dx * dx + dy * dy + dz * dz > r * r) continue;
        tri.a.fromArray(t.a); tri.b.fromArray(t.b); tri.c.fromArray(t.c); tri.closestPointToPoint(p, vq); var d = vq.distanceTo(p); if (d < hit.d) { hit.d = d; hit.p.copy(vq); best = t; }
      }
    }
    if (!best) return null;
    tri.a.fromArray(best.a); tri.b.fromArray(best.b); tri.c.fromArray(best.c); tri.getNormal(hit.n); if (vq.copy(p).sub(tri.a).dot(hit.n) < 0) hit.n.negate(); return hit;
  }

  /* ---------- how he moves ---------- */
  var X = new T.Vector3(1, 0, 0), Y = new T.Vector3(0, 1, 0), Z = new T.Vector3(0, 0, 1), M1 = new T.Matrix4(), M2 = new T.Matrix4(), q1 = new T.Quaternion(), qa = new T.Quaternion();
  function cl(x, a, b) { return Math.max(a, Math.min(b, x)); }
  function ease(r, dt) { return 1 - Math.exp(-r * dt); }
  function leg(s) {
    var H = D.at['thigh' + s], K = D.at['shin' + s], F = D.at['foot' + s], d = F.clone().sub(H).normalize(), a = K.clone().sub(H), b = F.clone().sub(K), pole = a.clone().addScaledVector(d, -a.dot(d)).normalize();
    return { s: s, H: H, F: F, a: a, b: b, la: a.length(), lb: b.length(), pole: pole, n: new T.Vector3().crossVectors(d, pole).normalize() };
  }
  function basis(M, d, n) { var x = vp.copy(d).normalize(), y = vq.crossVectors(n, x); return M.makeBasis(x, y, n); }
  function turnTo(q, a0, n0, a, n) { basis(M1, a, n); basis(M2, a0, n0).transpose(); return q.setFromRotationMatrix(M1.multiply(M2)); }
  function rot(q, z, y, x) { q.setFromAxisAngle(Z, z); if (y) q.multiply(q1.setFromAxisAngle(Y, y)); if (x) q.multiply(q1.setFromAxisAngle(X, x)); return q; }
  var h1 = new T.Vector3(), d1 = new T.Vector3(), p1 = new T.Vector3(), k1 = new T.Vector3(), n1 = new T.Vector3(), a1 = new T.Vector3(), b1 = new T.Vector3(), Qh = new T.Quaternion(), Qb = new T.Quaternion(), Qt = new T.Quaternion(), Qs = new T.Quaternion();
  /* Every pose is a list of turns away from the relaxed stance he was made in, in his own directions: x leans him back (+) or towards the front foot (-) and lifts the front arm, y turns him to the left, z leans him to his back (+) or over his toes (-) and lifts an arm in front of his chest.
     The poses are mixed all the time by speed, turning, air and landing. Then every joint follows the mix on its own spring: hips first, chest a little later, arms last, and the head stays calm. That is what makes it look alive. */
  var PART = ['hips', 'belly', 'chest', 'neck', 'clavL', 'armL', 'foreL', 'handL', 'fingL', 'clavR', 'armR', 'foreR', 'handR'], NP = PART.length * 3, DROP = NP, HX = NP + 1, HZ = NP + 2, LIFT = NP + 3, BP = NP + 4, BY = NP + 5, BR = NP + 6, SL = NP + 7, N = NP + 8;
  var FREQ = { hips: 3.0, belly: 2.7, chest: 2.4, neck: 2.6, clavL: 2.3, armL: 1.75, foreL: 2.0, handL: 2.4, fingL: 3.5, clavR: 2.3, armR: 1.65, foreR: 1.9, handR: 2.3 }, DAMP = { hips: .85, belly: .75, chest: .68, neck: .7, clavL: .6, armL: .48, foreL: .42, handL: .42, fingL: .9, clavR: .6, armR: .46, foreR: .42, handR: .42 }, OM = new Float32Array(N), ZE = new Float32Array(N);
  (function () { for (var k = 0; k < N; k++) { var n = PART[k / 3 | 0], tail = k - NP; OM[k] = 6.2832 * (n ? FREQ[n] : [3.4, 2.4, 2.4, 6.5, 7.5, 5, 5, 6][tail]); ZE[k] = n ? DAMP[n] : [.62, .8, .8, .8, .72, .8, .8, .85][tail]; } })();
  function P_(o) { var a = new Float32Array(N), k; for (k in o) { var i = PART.indexOf(k); if (i >= 0) { a[i * 3] = o[k][0]; a[i * 3 + 1] = o[k][1]; a[i * 3 + 2] = o[k][2]; } else a[{ drop: DROP, hx: HX, hz: HZ, lift: LIFT, bp: BP, by: BY, br: BR, sl: SL }[k]] = o[k]; } return a; }
  var POSE = { /* drop: hips down; hx, hz: hips to his toes, to the back; lift: board up to him; bp, by, br: board nose up, turned, tipped; sl: front foot slides back */
    fast: P_({ drop: 5.0, hz: .8, hx: -.8, hips: [-.04, .05, -.10], belly: [-.06, .05, -.20], chest: [-.12, .08, -.26], armL: [.02, 0, .12], foreL: [.12, 0, .30], armR: [.06, 0, .10], foreR: [-.05, 0, .30], clavL: [0, 0, .06], clavR: [0, 0, .08] }),
    heel: P_({ drop: 2.4, hx: -2.6, hips: [0, .10, .20], belly: [0, .10, -.12], chest: [0, .20, -.30], armL: [.22, 0, .25], foreL: [.1, 0, .2], armR: [-.08, 0, .32], foreR: [0, 0, .25] }),
    toe: P_({ drop: 3.0, hx: 2.0, hips: [0, -.12, -.20], belly: [0, -.08, .06], chest: [.02, -.16, .10], armL: [.25, -.2, -.15], foreL: [.2, 0, .1], armR: [-.38, .15, -.12], foreR: [-.2, 0, .1] }),
    coast: P_({ drop: .8, lift: 1.4, bp: .06, chest: [-.03, 0, -.10], belly: [0, 0, -.06], armL: [.34, 0, .12], foreL: [.25, 0, .10], armR: [-.38, 0, .10], foreR: [-.25, 0, .05], clavL: [.05, 0, .05], clavR: [-.05, 0, .05] }),
    pop: P_({ drop: -2.2, lift: 2.8, bp: .52, sl: 2.2, hips: [.05, 0, .04], belly: [.05, 0, .06], chest: [.08, 0, .10], armL: [.85, 0, .25], foreL: [.35, 0, .15], armR: [-.62, 0, .18], foreR: [-.3, 0, .1], clavL: [.08, 0, .1], clavR: [-.08, 0, .1] }),
    peak: P_({ drop: 3.6, lift: 7.0, bp: -.03, sl: -.8, hips: [-.03, 0, -.05], belly: [-.05, 0, -.14], chest: [-.08, .05, -.20], armL: [.60, 0, .20], foreL: [.40, 0, .12], armR: [-.72, 0, .10], foreR: [-.35, 0, .05], clavL: [.08, 0, .08], clavR: [-.08, 0, .08] }),
    grab: P_({ drop: 5.6, lift: 7.6, bp: .10, by: .16, br: -.20, hips: [-.06, .08, -.16], belly: [-.16, .05, -.30], chest: [-.30, .14, -.34], fingL: [-1.0, -.48, -.46], armR: [-1.25, 0, .10], foreR: [-.35, 0, .10], handR: [.35, 0, 0], clavR: [-.1, 0, .12], clavL: [.05, .15, -.12] }),
    land: P_({ drop: 4.5, belly: [-.05, 0, -.14], chest: [-.08, 0, -.22], armL: [.32, 0, .22], foreL: [.1, 0, .1], armR: [-.36, 0, .18], foreR: [-.1, 0, .1], clavL: [0, 0, .12], clavR: [0, 0, .12] }),
    idle: P_({ drop: -4.4, hx: -.5, hips: [.02, -.10, .08], belly: [.04, -.04, .12], chest: [.10, -.06, .16], armL: [-.30, 0, -.42], foreL: [-.12, 0, -.05], armR: [.40, 0, -.10], foreR: [.22, 0, -.36], handR: [.1, 0, -.2] }),
    push: P_({ drop: 2.0, hz: -2.2, hx: .6, hips: [-.10, .50, -.04], belly: [-.10, .16, -.04], chest: [-.16, .10, 0], armL: [.10, 0, .10], armR: [-.1, 0, .10] }),
    cheer: P_({ drop: -4.8, hx: -.4, hips: [0, -.18, .10], belly: [.06, -.08, .14], chest: [.10, -.12, .20], clavL: [.12, 0, .1], clavR: [-.12, 0, .1], armL: [2.10, 0, .35], foreL: [.45, 0, .10], armR: [-2.45, 0, .30], foreR: [-.25, 0, .15], handR: [-.3, 0, 0] })
  }, W_ = new Float32Array(N);
  function mix(k, w) { if (w > .001 || w < -.001) { var a = POSE[k], i; for (i = 0; i < N; i++) W_[i] += a[i] * w; } }
  function sm(a, b, x) { x = cl((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); }
  function calmBody() { return { x: new Float32Array(N), v: new Float32Array(N), fresh: true, look: new T.Quaternion(), grab: 0, push: 0, ph: 0, idle: 0, cheer: 0, until: 0, hop: 0, gl: 0, load: 0, g0: new T.Vector3(), rush: 0 }; }
  function move(S, dt) { /* which poses, how much, and one step of all springs */
    if (S.act.fresh) S.act.until = S.act.cheer = S.act.grab = S.act.push = 0; /* somewhere else: whatever he was doing is over */
    var m = S.act, t = S.t + S.ph, a = S.air, l = S.lean, v = S.vel.length() / S.root.scale.x, i, w1 = Math.sin(t * 1.9) * .6 + Math.sin(t * 3.1 + 1) * .4, w2 = Math.sin(t * 2.3 + 2), w3 = Math.sin(t * 1.1 + 4) * .6 + Math.sin(t * 1.73) * .4, g = 1 - a;
    var calm = S.posed ? 0 : g * (1 - sm(14, 60, v)), cheer = S.t < m.until ? 1 : 0, spd = sm(240, 1050, v); m.idle += (calm - m.idle) * ease(calm > m.idle ? 1.6 : 6, dt); m.cheer += (cheer - m.cheer) * ease(5, dt); m.rush += (spd - m.rush) * ease(2.2, dt);
    var ol = S.hop ? 1 : 0, at = S.airT, pop = ol * (1 - sm(.07, .20, at)) * a, peak = Math.max(ol * sm(.08, .24, at), .55 * sm(.25, .7, at)) * a * (1 - S.near), hold = at > 1 && S.near < .2 && !cheer ? 1 : 0; m.grab += (hold * (a > .6 ? 1 : 0) - m.grab) * ease(hold ? 5.5 : 9, dt); var gr = sm(0, 1, m.grab);
    var big = S.who ? 0 : 1; /* somebody with his own shapes (cloth.js) brings these poses along */
    W_.fill(0); mix('fast', big * m.rush * g * (1 - m.idle) * (1 - m.cheer)); mix(l > 0 ? 'heel' : 'toe', big * Math.min(1, Math.abs(l)) * (g * .95 + .25 * a)); mix('coast', a * (1 - pop) * (1 - peak * .8) * (1 - gr)); mix('pop', pop); mix('peak', peak * (1 - gr)); mix('grab', gr); mix('land', big * cl(S.sink * .75, -.4, 1.35) * (.35 + .65 * g)); mix('idle', big * m.idle * (1 - m.cheer)); mix('cheer', m.cheer); mix('push', m.push);
    W_[DROP] += big * S.sink * 4.5; /* the knees take up bumps, pressure and landings */
    /* never quite still: breath, weight from foot to foot, small corrections of the balance, and the arms that answer */
    var br = Math.sin(t * (1.5 + m.rush)), q = 1 - gr; W_[6] += .018 * br; W_[8] += .02 * br; W_[HZ] += .45 * w3 * g + m.idle * 1.3 * Math.sin(t * .55); W_[HX] += .35 * w1 * g; W_[2] += .022 * w1 + .05 * m.idle * Math.sin(t * .55 + .5); W_[1] += .03 * w3; W_[7] += .05 * w2 * g;
    W_[15] += (.07 * w1 + .03 * w2) * q; W_[17] += (.09 * w2) * q; W_[18] += .08 * w3 * q; W_[30] += -(.08 * w2 + .03 * w3) * q; W_[32] += .09 * w1 * q; W_[33] += .07 * w1 * q; W_[23] += .10 * w2; W_[38] += .08 * w3; W_[BR] += .025 * w1 * g; W_[24] -= .34 * q; W_[25] -= .16 * q; W_[26] -= .15 * q; W_[15] -= .16 * g * (1 - m.cheer); W_[30] += .16 * g * (1 - m.cheer); /* a loose hand, loose arms */
    if (m.cheer > .01) { var c = m.cheer, b = Math.sin((S.t - m.t0) * 9.5); W_[DROP] += c * 1.7 * b; W_[30] += c * .22 * b; W_[33] += c * -.25 * b; W_[15] += c * .10 * b; W_[2] += c * .05 * Math.sin((S.t - m.t0) * 4.7); }
    if (m.fresh || dt <= 0 && m.fresh !== false) { m.x.set(W_); m.v.fill(0); if (dt > 0) m.fresh = false; return; } m.fresh = false; if (dt <= 0) return;
    /* a push from below or behind reaches chest and arms late */
    var jx = cl(S.jolt.z, -1, 1), jy = cl(S.jolt.y, -1.4, 1.4), jz = cl(S.jolt.x, -1, 1), n = Math.max(1, Math.ceil(dt / .009)), h = dt / n;
    m.v[6] += jx * 1.0; m.v[8] += -jz * .8 - jy * .5; m.v[15] += jx * 2.2 + jy * 2.6; m.v[17] += jy * 1.4 - jz * 1.6; m.v[30] += jx * 2.2 - jy * 2.6; m.v[32] += jy * 1.4 - jz * 1.6; m.v[18] += jy * 1.8; m.v[33] -= jy * 1.8;
    while (n--) for (i = 0; i < N; i++) { m.v[i] += ((W_[i] - m.x[i]) * OM[i] * OM[i] - m.v[i] * 2 * ZE[i] * OM[i]) * h; m.x[i] += m.v[i] * h; }
  }
  var rv = new T.Vector3(), Qc = new T.Quaternion(), Qw = new T.Quaternion(), Qi = new T.Quaternion(), Qg = new T.Quaternion(), s1 = new T.Vector3(), e1 = new T.Vector3(), g1 = new T.Vector3(), eu = new T.Euler();
  function tilt(q, x, i) { rv.set(x[i], x[i + 1], x[i + 2]); var L = rv.length(); return L < 1e-5 ? q.identity() : q.setFromAxisAngle(rv.divideScalar(L), L); }
  function body(S) {
    if (!S.ready) return; if (S.who) return S.who.body(S); var B = S.bones, A = D.at, m = S.act, x = m.x, i, k, l = S.lean, t = S.t + S.ph, feet = [0, 0];
    Qb.setFromEuler(eu.set(x[BP], x[BY], l * .06 + x[BR], 'YXZ')); B.board.quaternion.copy(Qb); B.board.position.set(0, x[LIFT] + Math.abs(x[BP]) * 1.5, 0);
    for (i = 0; i < PART.length; i++) tilt(B[PART[i]].quaternion, x, i * 3);
    B.hips.position.set(A.hips.x + x[HX], Math.min(A.hips.y - x[DROP], A.hips.y + 5.2), A.hips.z + x[HZ]);
    /* the head stays level and looks where he goes, whatever the body does under it */
    Qc.copy(B.hips.quaternion).multiply(B.belly.quaternion).multiply(B.chest.quaternion).multiply(B.neck.quaternion); var idle = m.idle * (1 - m.cheer), ny = l * .38 + idle * (.75 * sm(.25, .8, Math.sin(t * .43)) - .55 * sm(.3, .85, Math.sin(t * .37 + 2.1))) + .03 * Math.sin(t * .9), nx = -.10 * m.grab - .05 * m.rush + .16 * m.cheer + .02 * Math.sin(t * 1.3);
    Qw.setFromEuler(eu.set(nx * .3, ny + S.gz, l * .10, 'YXZ')); if (S.gp) Qw.multiply(q1.setFromAxisAngle(X, S.gp)); B.head.quaternion.copy(Qi.copy(Qc).invert().multiply(Qw)); /* not further than a neck goes */
    k = 2 * Math.acos(cl(Math.abs(B.head.quaternion.w), 0, 1)); if (k > 1.35) B.head.quaternion.slerp(Qi.identity(), 1 - 1.35 / k); if (S.gz) B.neck.quaternion.premultiply(q1.setFromAxisAngle(Y, S.gz * .18)); /* the look starts in the neck */ if (S.gz) B.head.quaternion.premultiply(q1.setFromAxisAngle(Y, -S.gz * .18));
    Qh.copy(B.hips.quaternion);
    if (m.grab > .01) reach(S, sm(0, 1, m.grab));
    for (i = 0; i < 2; i++) { /* legs: both feet stay on the board, the knees take up the rest */
      var L = D.legs[i], fr = i === 0; h1.copy(L.H).sub(A.hips).applyQuaternion(Qh).add(B.hips.position); d1.copy(L.F); Qg.copy(Qb); if (fr) d1.z += x[SL]; d1.applyQuaternion(Qb).add(B.board.position);
      if (!fr && m.push > .01) { var c = m.ph, dn = c < .5, u = dn ? c * 2 : c * 2 - 2, sw = dn ? -5 + 21 * u : 16 + 21 * u, up = dn ? 0 : Math.sin((c - .5) * 6.2832) * 6; g1.set(8.2, L.F.y - 4.2 + up + (dn ? 0 : 0), L.F.z - 8 + sw); d1.lerp(g1, m.push); Qg.slerp(q1.setFromEuler(eu.set(dn ? -.1 - .5 * u : -.5 + .4 * (c - .5) * 2, 1.0, 0, 'YXZ')), m.push); } /* the back foot steps off and pushes the ground away */
      d1.sub(h1); var len = cl(d1.length(), Math.abs(L.la - L.lb) + .5, (L.la + L.lb) * .995); d1.normalize();
      p1.copy(L.pole).addScaledVector(d1, -L.pole.dot(d1)).normalize(); var x_ = (L.la * L.la - L.lb * L.lb + len * len) / (2 * len), y = Math.sqrt(Math.max(0, L.la * L.la - x_ * x_));
      a1.copy(d1).multiplyScalar(x_).addScaledVector(p1, y); k1.copy(h1).add(a1); b1.copy(h1).addScaledVector(d1, len).sub(k1); n1.crossVectors(d1, p1).normalize();
      turnTo(Qt, L.a, L.n, a1, n1); turnTo(Qs, L.b, L.n, b1, n1); B['thigh' + L.s].quaternion.copy(qa.copy(Qh).invert()).multiply(Qt); B['shin' + L.s].quaternion.copy(qa.copy(Qt).invert()).multiply(Qs); B['foot' + L.s].quaternion.copy(qa.copy(Qs).invert()).multiply(Qg);
    }
    if (S.knife && S.sp >= 0) twirl(S);
    S.shadow.material.opacity = S.fade * (1 - S.air); S.shadow.visible = S.air < .95 && S.fade > .02;
  }
  var CHAIN = ['hips', 'belly', 'chest', 'clavL', 'armL'];
  function reach(S, w) { /* the front hand takes the edge of the board in front of his toes, between the feet */
    var B = S.bones, A = D.at, i, p = s1.set(0, 0, 0), q = Qw.identity(); for (i = 0; i < CHAIN.length; i++) { p.add(vi.copy(B[CHAIN[i]].position).applyQuaternion(q)); if (i < 4) q.multiply(B[CHAIN[i]].quaternion); } /* p: his shoulder, q: how his shoulder blade is turned */
    g1.set(5.2, 5.2, -3.2).applyQuaternion(Qb).add(B.board.position); var La = e1.copy(A.foreL).sub(A.armL).length(), Lb = a1.copy(A.handL).sub(A.foreL).length(), ax = e1.clone(), bx = a1.clone(), d0 = h1.copy(A.handL).sub(A.armL).normalize().clone(), po = k1.copy(ax).addScaledVector(d0, -ax.dot(d0)).normalize().clone(), n0 = n1.crossVectors(d0, po).normalize().clone();
    d1.copy(g1).sub(p); var len = cl(d1.length(), Math.abs(La - Lb) + .5, (La + Lb) * .995); d1.normalize(); p1.set(.25, .35, -1); p1.addScaledVector(d1, -p1.dot(d1)).normalize(); var x = (La * La - Lb * Lb + len * len) / (2 * len), y = Math.sqrt(Math.max(0, La * La - x * x));
    a1.copy(d1).multiplyScalar(x).addScaledVector(p1, y); b1.copy(d1).multiplyScalar(len).sub(a1); n1.crossVectors(d1, p1).normalize(); turnTo(Qt, ax, n0, a1, n1); turnTo(Qs, bx, n0, b1, n1);
    B.armL.quaternion.slerp(qa.copy(q).invert().multiply(Qt), w); B.foreL.quaternion.slerp(qa.copy(Qt).invert().multiply(Qs), w);
    d1.set(-.28, -.95, -.12).normalize(); p1.set(-1, 0, 0).addScaledVector(d1, d1.x).normalize(); turnTo(Qg, HD, HP, d1, p1).premultiply(Qb); B.handL.quaternion.slerp(qa.copy(Qs).invert().multiply(Qg), w); /* palm on the edge, the fingers go under it */
  }
  var HD = new T.Vector3(.5520, -.5971, -.5820), HP = new T.Vector3(.0672, -.7619, .6441); HP.addScaledVector(HD, -HP.dot(HD)).normalize(); /* his open left hand as it was made: where the fingers point, where the palm looks */
  function twirl(S) { /* one and a half turns around his finger would end the wrong way round, so it is two */
    var K = S.knife, h = K.userData.hold, k = Math.min(1, (S.t - S.sp) / .85), e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; if (k >= 1) S.sp = -1;
    q1.setFromAxisAngle(h.x, e * Math.PI * 4); K.quaternion.copy(q1).multiply(h.q); K.position.copy(h.p).sub(h.o).applyQuaternion(q1).add(h.o);
  }
  var eyeP = new T.Vector3(), pp = new T.Vector3(), up = new T.Vector3(), fw = new T.Vector3(), rt = new T.Vector3(), vi = new T.Vector3(), ft = new T.Vector3();
  function flat(S) { fw.copy(S.f).addScaledVector(S.up, -S.f.dot(S.up)); if (fw.lengthSq() < 1e-4) fw.set(1, 0, 0).addScaledVector(S.up, -S.up.x); return fw.normalize(); }
  var ac = new T.Vector3(), lv = new T.Vector3();
  function settle(S, dt, wantAir) { /* turning, jumping, landing and balance, the same for everybody */
    flat(S); rt.crossVectors(fw, S.up).normalize(); var turn = dt > 0 ? S.was.dot(rt) / dt : 0, m = S.act; S.was.copy(fw); /* to the left counts as plus */
    S.turn += (cl(turn, -4, 4) - S.turn) * ease(5, dt); S.lean += (cl(S.turn * .75, -1, 1) - S.lean) * ease(6, dt); var k = S.root.scale.x, off = wantAir > .5, vn;
    if (dt > 0) { /* how the ground pushes him: a hard curve presses him down, a crest makes him light */
      ac.copy(S.vel).sub(S.velWas).divideScalar(dt * k); S.velWas.copy(S.vel); lv.set(ac.dot(rt), ac.dot(S.up), -ac.dot(fw)); S.jolt.copy(lv).sub(S.acc).multiplyScalar(.00028); S.acc.lerp(lv, ease(8, dt)); m.load += (cl(S.acc.y / 1500, -.5, 1) * (off ? 0 : 1) - m.load) * ease(7, dt);
    } else { S.velWas.copy(S.vel); S.jolt.set(0, 0, 0); }
    vn = S.fast.dot(S.up);
    if (off && !S.off_) { S.airT = 0; S.hop = vn > 95 * k / 1.4 ? 1 : 0; if (S.hop) S.dv -= 3; } /* he left the ground: with a jump it is an ollie, over an edge he just floats */
    if (off) { S.airT += dt; if (S.hop === 0 && S.airT < .12 && vn > 150 * k / 1.4) S.hop = 1; S.drop = Math.min(0, vn); } else if (S.off_) { S.dv += 2.4 + 5.2 * cl(-S.drop / (650 * k / 1.4), 0, 1); S.airT = 0; S.hop = 0; S.jolt.y -= .5 * cl(-S.drop / 500, 0, 1); } /* landing pushes him into his knees, the harder the deeper */
    S.off_ = off; S.air += (wantAir - S.air) * ease(off ? 16 : 11, dt); if (!off) S.near = 0;
    var goal = .06 + .30 * Math.abs(S.lean) + .75 * m.load, n = Math.max(1, Math.ceil(dt / .02)), h = dt / n; while (n--) { S.dv += ((goal - S.sink) * 105 - S.dv * 12.5) * h; S.sink = cl(S.sink + S.dv * h, -.4, 1.5); }
    var v = S.vel.length() / k, fw_ = S.acc.z < -25 && !off && S.up.y > .96 && v > 25 && v < 330 && !S.posed ? 1 : 0; if (fw_) m.gl = .5; m.gl -= dt; m.push += ((m.gl > 0 && !off ? 1 : 0) - m.push) * ease(m.gl > 0 ? 7 : 5, dt); m.ph = (m.ph + dt * 1.15) % 1; if (m.push < .02) m.ph = .42; /* on flat ground he gets going with his back foot */
    M1.makeBasis(rt, S.up, fw.negate()); S.root.quaternion.setFromRotationMatrix(M1); S.t += dt; blow(S, dt); move(S, dt); body(S);
  }
  function show(S) { if (!S.ready) return; var m = S.mesh.material, on = S.fade > .02; if (m.transparent) m.opacity = S.fade; S.mesh.visible = on; if (S.back) S.back.visible = on; if (S.edge) { S.edge.visible = on; S.edge.material.opacity = S.fade; } if (S.knife) { S.knife.visible = on; S.knife.material.opacity = S.fade; } }
  function make(o) {
    o = o || {}; var base = o.ghost ? .86 : 1, S = { root: flag(new T.Group()), ready: false, gone: false, bones: null, shadow: null, fade: base, t: 0, ph: (hash(o.key) % 97) * .7 + Math.random() * 3, last: new T.Vector3(), lt: -1, vel: new T.Vector3(), off: new T.Vector3(0, -FEET, 0), f: new T.Vector3(0, 0, -1), was: new T.Vector3(0, 0, -1), up: new T.Vector3(0, 1, 0), turn: 0, lean: 0, air: 0, sink: .1, dv: 0, gz: 0, gp: 0, sp: -1, wind: calmAir(), act: calmBody(), velWas: new T.Vector3(), fast: new T.Vector3(), acc: new T.Vector3(), jolt: new T.Vector3(), airT: 0, hop: 0, near: 0, drop: 0, off_: false, posed: false, tick: 0 };
    S.ride = function (x, y, z, yaw, time, cam) {
      S.root.scale.setScalar(SIZE);
      pp.set(x, y, z); var dt = time - S.lt, far = pp.distanceTo(S.last), fresh = S.lt < 0 || dt > .5 || dt < 0 || far > 400 + 6000 * dt; S.lt = time; dt = cl(dt, 0, .1);
      if (fresh) { dt = 0; S.wind.fresh = S.act.fresh = true; S.vel.set(-Math.sin(yaw), 0, -Math.cos(yaw)).multiplyScalar(300); S.fast.copy(S.vel); S.off_ = false; S.airT = 0; } else if (dt > 0) { S.vel.lerp(vi.copy(pp).sub(S.last).divideScalar(dt), ease(9, dt)); S.fast.lerp(vi, ease(32, dt)); } S.last.copy(pp);
      var g = ground(pp, FEET + 34), on = !!g && g.d < FEET + 12; up.copy(on ? g.n : Y); if (g && !on) up.lerp(g.n, .5).normalize(); /* getting ready to land */
      if (fresh) { S.up.copy(up); S.turn = S.lean = S.dv = 0; S.air = on ? 0 : 1; } else S.up.lerp(up, ease(on ? 13 : 3.5, dt)).normalize();
      if (S.vel.lengthSq() > 3600) S.f.copy(S.vel).normalize(); else S.f.set(-Math.sin(yaw), 0, -Math.cos(yaw)); if (fresh) S.was.copy(flat(S));
      if (on) ft.copy(g.p).sub(pp); else ft.copy(S.up).multiplyScalar(-FEET); if (!on && S.airT > .5 && (S.tick = (S.tick + 1) % 3) === 0) { vp.copy(pp).addScaledVector(S.fast, .30); vp.y -= 36; var ah = ground(eyeP.copy(vp), 130); S.near = ah ? 1 : Math.max(0, S.near - .34); } /* the ground is coming: he lets go of the board and gets ready */
      if (fresh) S.off.copy(ft); else S.off.lerp(ft, ease(on ? 30 : 12, dt)); S.root.position.copy(pp).add(S.off);
      if (cam) { var k = cl((ft.copy(S.root.position).addScaledVector(S.up, 42).distanceTo(cam.position) - 140) / 260, 0, 1); S.fade = base * k * k * (3 - 2 * k); show(S); } /* he fades away when he is so close that he would cover the view */
      settle(S, dt, on ? 0 : 1);
    };
    S.stand = function (p, f, u, air, time) {
      var fresh = S.lt < 0 || p.distanceTo(S.root.position) > 500, dt = fresh ? 0 : cl(time - S.lt, 0, .1); if (fresh) { S.wind.fresh = S.act.fresh = true; S.off_ = air > .5; S.airT = 0; S.vel.set(0, 0, 0); S.fast.set(0, 0, 0); } else if (dt > 0) { S.vel.lerp(vi.copy(p).sub(S.root.position).divideScalar(dt), ease(9, dt)); S.fast.lerp(vi, ease(32, dt)); } S.lt = time; S.f.copy(f); S.up.copy(u); S.root.position.copy(p);
      if (fresh) { S.was.copy(flat(S)); S.turn = S.lean = S.dv = 0; S.air = air; } settle(S, dt, air);
    };
    S.veil = function (v) { S.fade = base * v; show(S); };
    S.pose = function (dt) { S.t += dt; S.posed = true; blow(S, dt); S.jolt.set(0, 0, 0); move(S, dt); body(S); S.posed = false; };
    S.cheer = function (sec) { if (S.t >= S.act.until) S.act.t0 = S.t; S.act.until = S.t + sec; }; /* the air of that moment keeps blowing */
    S.spin = function () { if (S.knife) S.sp = S.t; };
    S.gaze = function (p, dt) { /* not further round than a neck goes; behind him he gives up and looks ahead */
      var z = 0, x = 0; if (p) { vi.copy(S.up).multiplyScalar(74).add(S.root.position).sub(p).negate().applyQuaternion(qa.copy(S.root.quaternion).invert()); z = Math.atan2(-vi.x, -vi.z); x = Math.atan2(vi.y, Math.hypot(vi.x, vi.z)); if (Math.abs(z) > 2.1) z = x = 0; z = cl(z, -1.45, 1.45); x = cl(x, -.45, .45); }
      var k = dt === undefined ? 1 : ease(4.5, dt); S.gz += (z - S.gz) * k; S.gp += (x - S.gp) * k;
    };
    S.dispose = function () { S.gone = true; if (!S.mesh) return; S.root.clear(); S.mesh.material.dispose(); if (S.back) S.back.material.dispose(); if (S.edge) S.edge.material.dispose(); if (S.knife) S.knife.material.dispose(); S.mesh.skeleton.dispose(); S.shadow.material.dispose(); S.ready = false; };
    var who = o.who && window.SkaterWho && SkaterWho[o.who] || null; if (who) who.prepare(S);
    Promise.all([load(), who ? who.load(KIT).catch(function () { who = null; }) : 0]).then(function () { /* if the other one cannot be loaded, it is the usual one */
      if (S.gone) return; S.who = who; var M = who ? who.data() : D, B = {}, L = M.bones.map(function (b) { var x = new T.Bone(); x.name = b[0]; B[b[0]] = x; return x; }), own = null; try { own = o.knife ? knife(o.knife, o.finish) : null; } catch (e) { console.warn('knife', e); } var body0 = who ? M.g : own ? D.bare : D.g, mesh = new T.SkinnedMesh(body0, who ? who.material(o, S) : material(o, S.wind));
      M.bones.forEach(function (b, i) { var p = b[1] >= 0 ? M.bones[b[1]] : null; L[i].position.set(b[2] - (p ? p[2] : 0), b[3] - (p ? p[3] : 0), b[4] - (p ? p[4] : 0)); (p ? L[b[1]] : mesh).add(L[i]); });
      mesh.updateMatrixWorld(true); mesh.bind(new T.Skeleton(L)); mesh.frustumCulled = false; mesh.traverse(flag);
      if (!o.solid) { /* see-through, but never his back through his chest: first only his depth, then his colours */
        var deep = new T.MeshBasicMaterial({ colorWrite: false, transparent: true, side: T.DoubleSide }), back = new T.SkinnedMesh(body0, deep); deep.onBeforeCompile = function (s) { blown(s, S.wind); }; deep.customProgramCacheKey = function () { return 'skaterDeep'; }; back.bind(mesh.skeleton, mesh.bindMatrix); back.frustumCulled = false; back.renderOrder = 6; mesh.renderOrder = 7; S.root.add(flag(back)); S.back = back; mesh.material.depthWrite = false;
        if (o.ghost) { var line = new T.SkinnedMesh(body0, edge(o, S.wind)); line.bind(mesh.skeleton, mesh.bindMatrix); line.frustumCulled = false; line.renderOrder = 6.5; S.root.add(flag(line)); S.edge = line; }
      }
      if (who) { S.places = { drop: DROP, hx: HX, hz: HZ, lift: LIFT, bp: BP, by: BY, br: BR, sl: SL }; }
      if (own) { S.knife = held(own, o, who && who.hold(), who && who.at('handR')); B.handR.add(S.knife); }
      S.shadow = shadow(); S.root.add(S.shadow, mesh); S.mesh = mesh; S.bones = B; if (who) who.ready(S); S.ready = true; show(S); move(S, 0); body(S);
    }).catch(function () {});
    return S;
  }
  /* another character is fetched when he is needed for the first time: Skater.load('c') */
  function fetchWho(id) { var w = id && window.SkaterWho && SkaterWho[id]; return w ? Promise.all([load(), w.load(KIT).catch(function () {})]) : load(); }
  window.Skater = { make: make, load: function (id) { return fetchWho(id === undefined ? window.__who : id); }, warm: warm, meet: meet, knows: function (id) { return !!(met[id] && met[id].done); }, ready: function () { return !!D; }, _ground: ground, _knife: knife, _bare: function () { return D && D.bare; } };
})();
