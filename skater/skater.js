/* The skater: a grey mannequin in baggy clothes on his board, with a knife in his right hand. Ghosts, online players and the tutorial ride as him.
   var s = Skater.make({ color: 0x33e6ff, key: 'any text', ghost: true });   color = his jersey, key picks his jeans and shoes (none: blue jeans, red shoes)
   Add knife: 'karambit', finish: 2 to give him that knife of the game (knives_a.js, knives_b.js) instead of his own plain one.
   s.root goes into the scene (it is empty until the model has loaded, about 1.6 MB, once). Then every frame one of these:
     s.ride(x, y, z, yaw, seconds, camera)          a player's position as the game records it; he finds the ramp under him by himself.
                                                    He is drawn 1.4 times life size, so that he can be made out from behind
     s.stand(point, forward, up, air 0..1, seconds)  placed by hand, as in the tutorial
   For close-ups (hero.js): s.veil(0..1) shows or hides him, s.pose(dt) keeps him in his last pose but alive, s.gaze(point, dt) turns his head
   to a point (null: back to the ride), s.spin() twirls his knife once. Skater.ready() says whether the model is there.
   s.dispose() when he is no longer needed. He is 58 units tall; forward is -z, up is +y, and his origin is on the ground under the board. */
(function () {
  var T = window.THREE, BASE = 'skater/', V = '?v=1', P = null, D = null, FEET = 16; /* a recorded position is 16 above the ground, see R in game.js */
  var JEANS = [null, 0x2b2f38, 0xb99c70, 0x59636f], SHOES = [null, 0xf0eee6, 0xe8b93c, 0x35c6c0]; /* null keeps the painted colour */

  /* ---------- loading ---------- */
  function load() {
    if (P) return P;
    var tl = new T.TextureLoader(), own = window.createImageBitmap && /Chrome|Firefox/.test(navigator.userAgent), plain = function (n) { return new Promise(function (ok, no) { tl.load(BASE + n + V, ok, undefined, no); }); };
    var beside = function (n) { /* the browser unpacks the picture beside the running game, otherwise that costs four frames at the worst moment */ return fetch(BASE + n + V).then(function (r) { if (!r.ok) throw new Error(n + ' ' + r.status); return r.blob(); }).then(function (b) { return createImageBitmap(b, { imageOrientation: 'flipY', premultiplyAlpha: 'none', colorSpaceConversion: 'none' }); }).then(function (i) { var t = new T.Texture(i); t.flipY = false; t.needsUpdate = true; return t; }).catch(function () { return plain(n); }); };
    var tex = function (n, srgb) { return (own ? beside(n) : plain(n)).then(function (t) { if (srgb) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; }); };
    P = Promise.all([fetch(BASE + 'skater.bin' + V).then(function (r) { if (!r.ok) throw new Error('skater ' + r.status); return r.arrayBuffer(); }), tex('col.jpg', 1), tex('nor.jpg'), tex('mask.png'), fetch(BASE + 'wind.bin' + V).then(function (r) { return r.ok ? r.arrayBuffer() : null; }).catch(function () { return null; })]).then(function (a) {
      var b = a[0], n = new DataView(b).getUint32(0, true), m = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), o = 4 + n, v = m.v, g = new T.BufferGeometry(), q = new Uint16Array(b.slice(o, o += v * 6)), p = new Float32Array(v * 3), i;
      for (i = 0; i < v * 3; i++) p[i] = m.lo[i % 3] + (m.hi[i % 3] - m.lo[i % 3]) * q[i] / 65535;
      g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('uv', new T.BufferAttribute(new Uint16Array(b.slice(o, o += v * 4)), 2, true));
      g.setIndex(new T.BufferAttribute(new Uint16Array(b.slice(o, o += m.i * 2)), 1)); g.setAttribute('normal', new T.BufferAttribute(new Int8Array(b.slice(o, o += v * 3)), 3, true));
      g.setAttribute('skinIndex', new T.BufferAttribute(new Uint8Array(b.slice(o, o += v * 4)), 4)); g.setAttribute('skinWeight', new T.BufferAttribute(new Uint8Array(b.slice(o, o += v * 4)), 4, true));
      g.boundingSphere = new T.Sphere(new T.Vector3(0, 32, 0), 60); loosen(g, a[4]); D = { g: g, bare: bare(g), bones: m.bones, at: {}, col: a[1], nor: a[2], mask: a[3] };
      m.bones.forEach(function (b) { D.at[b[0]] = new T.Vector3(b[2], b[3], b[4]); }); D.legs = [leg('L'), leg('R')]; warm(); return D;
    });
    P.catch(function (e) { P = null; console.warn('The skater did not load:', e && e.message); }); return P;
  }
  /* ---------- the wind in his clothes ----------
     wind.bin says for every point of the jeans, the jersey and the cable how loose it is and which way leads away from the body (made by a script from the body file, for exactly these points).
     Four springs per skater, one for each piece, are pushed by the air and by his own movements; the graphics card moves the points: with the spring, plus folds that run through the cloth. No extra drawing steps. */
  var LOOSE = [[0, 375], [3125, 5404]]; /* first point and how many: the cable, then jeans and jersey */
  function loosen(g, b) {
    var n = g.attributes.position.count, A = new Int8Array(n * 4), C = new Uint8Array(n * 4), all = LOOSE[0][1] + LOOSE[1][1], o = 0;
    if (b && b.byteLength === all * 8) LOOSE.forEach(function (r) { A.set(new Int8Array(b, o * 4, r[1] * 4), r[0] * 4); C.set(new Uint8Array(b, (all + o) * 4, r[1] * 4), r[0] * 4); o += r[1]; });
    g.setAttribute('wAway', new T.BufferAttribute(A, 4, true)); g.setAttribute('wHow', new T.BufferAttribute(C, 4, true));
  }
  var BLOW = 'attribute vec4 wAway, wHow; uniform vec3 uPush[4]; uniform vec4 uWave; uniform vec3 uAir;\n' + /* uWave: where the two sets of folds are, how high they are, how fast he is. uAir: where the air goes */
    'vec3 skBlow(vec3 p, inout vec3 n) { float L = wAway.w; if (L < .01) return p; vec3 a = wAway.xyz, d = uPush[int(wHow.x * 255. + .5)] * L; float o = dot(d, a), room = wHow.y * 6.;\n' +
    ' d += a * (max(o, -room * .55) - o + .3 * length(d) * smoothstep(0., .9, dot(a, uAir))); float lee = .3 + .7 * smoothstep(-.35, .8, dot(a, uAir)), h = uWave.z * wHow.z * lee; vec3 k1 = vec3(.16, .30, .58), k2 = vec3(-.34, .52, .86); float f1 = dot(p, k1) - uWave.x, f2 = dot(p, k2) - uWave.y + sin(f1) * .6;\n' +
    ' vec3 g = h * (k1 * cos(f1) + k2 * .55 * cos(f2)); n = normalize(n - (g - n * dot(g, n)) * sign(dot(n, a) + .001)); return p + d + a * h * (sin(f1) + .55 * sin(f2)); }\n';
  function blown(s, w) { /* the same movement for his colours, his depth and a ghost's outline, or they would come apart */
    s.uniforms.uPush = w.push; s.uniforms.uWave = w.wave; s.uniforms.uAir = w.air;
    s.vertexShader = BLOW + s.vertexShader.replace('#include <beginnormal_vertex>', '#include <beginnormal_vertex>\n vec3 skP = skBlow(position, objectNormal);').replace('#include <begin_vertex>', 'vec3 transformed = skP;');
  }
  var SPRING = [ /* jeans, jersey, sleeves, cable: how far the wind pushes them (units), how often they swing in a second, how soon they calm down, how much a jolt throws them */
    { far: 3.7, f: 2.1, z: .30, jolt: .020 }, { far: 3.5, f: 2.6, z: .32, jolt: .014 }, { far: 2.6, f: 3.0, z: .34, jolt: .012 }, { far: 7.5, f: 1.35, z: .16, jolt: .055 }];
  function calmAir() { var v = function () { return new T.Vector3(); }; return { push: { value: [v(), v(), v(), v()] }, sp: [v(), v(), v(), v()], wave: { value: new T.Vector4() }, air: { value: new T.Vector3(0, 0, 1) }, now: v(), old: v(), kick: v(), dv: 0, fresh: true }; }
  var wa = new T.Vector3(), wj = new T.Vector3(), wq = new T.Quaternion();
  function blow(S, dt) { /* S.vel is his speed in the world; the air comes from the other side */
    var w = S.wind, i, k, h, n, s, gust; wa.copy(S.vel).divideScalar(-S.root.scale.x * 1450).applyQuaternion(wq.copy(S.root.quaternion).invert()); s = wa.length(); if (s > 1.25) wa.multiplyScalar(1.25 / s); s = Math.min(s, 1.25);
    if (w.fresh) { w.now.copy(wa); w.old.copy(wa); } if (dt <= 0 && !w.fresh) return;
    w.now.lerp(wa, ease(7, dt)); wj.copy(w.now).sub(w.old); w.old.copy(w.now); wj.y += (S.dv - w.dv) * .10; w.dv = S.dv; /* a jolt: speeding up, braking, landing. The cloth stays behind */
    if (s > .02) w.air.value.copy(w.now).normalize(); gust = 1 + .16 * Math.sin(S.t * 2.7 + S.ph) + .10 * Math.sin(S.t * 6.1 + S.ph * 2);
    for (i = 0; i < 4; i++) {
      var q = SPRING[i], P = w.push.value[i], v = w.sp[i], om = q.f * 6.2832; wa.copy(w.now).multiplyScalar(q.far * gust); wa.x -= S.turn * q.far * .20; wa.y += Math.sin(S.t * 1.7 + i) * .05 * q.far; wa.clampLength(0, q.far * 1.5);
      if (w.fresh) { P.copy(wa); v.set(0, 0, 0); continue; } v.addScaledVector(wj, q.jolt * om * om * 2);
      n = Math.max(1, Math.ceil(dt / .012)); h = dt / n; while (n--) { v.x += ((wa.x - P.x) * om * om - v.x * 2 * q.z * om) * h; v.y += ((wa.y - P.y) * om * om - v.y * 2 * q.z * om) * h; v.z += ((wa.z - P.z) * om * om - v.z * 2 * q.z * om) * h; P.addScaledVector(v, h); } P.clampLength(0, q.far * 1.9);
    }
    k = w.wave.value; k.x = (k.x + dt * (3 + 17 * s)) % 6283.185; k.y = (k.y + dt * (4 + 25 * s)) % 6283.185; k.z = .05 + .9 * Math.min(1, s * 1.1) * gust; k.w = s; w.fresh = false;
  }
  function bare(g) { /* the same body without the plain knife: its triangles go to the end of the list, and this copy stops before them */
    var x = g.index.array, u = g.attributes.uv, a = [], k = [], i, b = new T.BufferGeometry(), n;
    for (i = 0; i < x.length; i += 3) { var h = u.getX(x[i]) * 2048, v = (1 - u.getY(x[i])) * 2048; (h < 230 && v > 402 && v < 462 ? k : a).push(x[i], x[i + 1], x[i + 2]); }
    x.set(a); x.set(k, a.length); for (n in g.attributes) b.setAttribute(n, g.attributes[n]); b.setIndex(g.index); b.setDrawRange(0, a.length); b.boundingSphere = g.boundingSphere; return b;
  }
  var spare = null, turn = 0; /* he stays, never seen: without anybody using them his shaders would be thrown away again */
  function warm() { /* show him once, too small to see and with the knife you picked, so that neither the pause screen nor the first ghost makes the picture stutter. Again after every change of world (curtain.js): another light and another fog need other shaders */
    var n = 0, s = spare, made = false, mine = ++turn, pics = s ? [] : ['col', 'nor', 'mask']; if (D) (function go() {
      var c = window.__ctx; if (mine !== turn) return; if (n++ > 900) { if (s) s.root.removeFromParent(); return; } if (!c || !c.scene || !c.camera) { requestAnimationFrame(go); return; }
      if (!s) { var fin = 0; try { fin = parseInt(localStorage.getItem('skysurf_skin')) || 0; } catch (e) {} s = spare = make({ ghost: true, knife: window.__knifeId, finish: fin }); s.root.scale.setScalar(1e-4); }
      if (!s.ready) { requestAnimationFrame(go); return; }
      if (pics.length) { c.renderer.initTexture(D[pics.shift()]); requestAnimationFrame(go); return; } /* one picture at a time onto the graphics card */
      if (!made) { made = true; n = 0; var on = function () { c.scene.add(s.root); go(); }; if (window.__compile) window.__compile(s.root).then(on, on); else on(); return; } /* his shaders are made beside the running game */
      s.root.position.copy(c.camera.position).add(c.camera.getWorldDirection(new T.Vector3()).multiplyScalar(60)); if (n < 8) requestAnimationFrame(go); else c.scene.remove(s.root);
    })();
  }
  function flag(o) { o.userData.noClear = 1; o.userData.noBatch = 1; o.userData.tcl = 1; return o; }

  /* ---------- how he looks ---------- */
  function hash(s) { var h = 7, i; s = String(s || ''); for (i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; }
  function material(o, wind) {
    var h = hash(o.key), any = o.key !== undefined && o.key !== null, k = [o.color === undefined ? null : o.color, any ? JEANS[h % 4] : null, any ? SHOES[(h >> 3) % 4] : null], m = new T.MeshStandardMaterial({ map: D.col, normalMap: D.nor, roughness: .82, metalness: 0, side: T.DoubleSide, envMapIntensity: .35, transparent: !o.solid, fog: o.fog !== false });
    var U = { tMask: { value: D.mask }, uOn: { value: new T.Vector3() }, uA: { value: new T.Color() }, uB: { value: new T.Color() }, uC: { value: new T.Color() }, uRim: { value: new T.Color(o.color === undefined ? 0xffffff : o.color).multiplyScalar(o.ghost ? .2 : .12) } };
    [U.uA, U.uB, U.uC].forEach(function (u, i) { if (k[i] !== null) { u.value.set(k[i]); U.uOn.value.setComponent(i, 1); } });
    m.onBeforeCompile = function (s) {
      for (var n in U) s.uniforms[n] = U[n]; blown(s, wind);
      s.fragmentShader = 'uniform sampler2D tMask; uniform vec3 uOn, uA, uB, uC, uRim;\n' + s.fragmentShader
        .replace('#include <map_fragment>', '#include <map_fragment>\n vec3 skM = texture2D(tMask, vMapUv).rgb * uOn; float skL = dot(diffuseColor.rgb, vec3(.2126, .7152, .0722));\n' +
          ' diffuseColor.rgb = mix(diffuseColor.rgb, uA * clamp(skL / .17, 0., 1.5), skM.r); diffuseColor.rgb = mix(diffuseColor.rgb, uB * clamp(.34 + skL / .24, 0., 1.6), skM.g); diffuseColor.rgb = mix(diffuseColor.rgb, uC * clamp(skL / .14, 0., 1.5), skM.b);')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n float skR = 1. - abs(dot(nonPerturbedNormal, normalize(vViewPosition))); totalEmissiveRadiance += diffuseColor.rgb * .16 + uRim * skR * skR * skR;');
    };
    m.customProgramCacheKey = function () { return 'skater'; }; return m;
  }
  function edge(o, wind) { /* a ghost has a thin line in his colour around him: the same body, a little fatter, seen from the inside */
    var m = new T.MeshBasicMaterial({ color: o.color === undefined ? 0xffffff : o.color, side: T.BackSide, transparent: true, depthWrite: false, fog: false });
    m.onBeforeCompile = function (s) { blown(s, wind); s.vertexShader = s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\n mvPosition.xyz += normalize(normalMatrix * objectNormal) * max(-mvPosition.z, 0.) * .0036; gl_Position = projectionMatrix * mvPosition;'); };
    m.customProgramCacheKey = function () { return 'skaterEdge'; }; return m;
  }
  /* ---------- a knife of the game in his hand, made light: one piece, with its colours painted on the corners ---------- */
  var KN = {}, HOLD = { at: [12.3471, 50.7883, 22.3829], tip: [.7663, .4492, -.4594], edge: [-.3193, .8867, .3345], size: 14.4, mid: .165 }; /* his closed fist, printed by the script that closed it */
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
  function held(g, o) { /* blade forward out of his fist, edge away from the palm */
    var m = new T.MeshStandardMaterial({ vertexColors: true, roughness: .42, metalness: 0, side: T.DoubleSide, envMapIntensity: .5, transparent: !o.solid, fog: o.fog !== false });
    m.onBeforeCompile = function (s) {
      s.vertexShader = 'attribute float glow; varying float vGlow;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vGlow = glow;');
      s.fragmentShader = 'varying float vGlow;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n float skR = 1. - abs(dot(normal, normalize(vViewPosition))); totalEmissiveRadiance += diffuseColor.rgb * (.18 + vGlow) + vec3(.22) * skR * skR;');
    };
    m.customProgramCacheKey = function () { return 'skaterKnife'; };
    var k = new T.Mesh(g, m), z = new T.Vector3().fromArray(HOLD.tip).negate().normalize(), y = new T.Vector3().fromArray(HOLD.edge).negate(); y.addScaledVector(z, -y.dot(z)).normalize(); var x = new T.Vector3().crossVectors(y, z);
    k.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, z)); k.scale.setScalar(HOLD.size); k.position.fromArray(HOLD.at).sub(D.at.handR).addScaledVector(z, -HOLD.mid * HOLD.size); k.renderOrder = 7; k.frustumCulled = false; k.userData.hold = { q: k.quaternion.clone(), p: k.position.clone(), o: new T.Vector3().fromArray(HOLD.at).sub(D.at.handR), x: x.clone().normalize() }; return flag(k);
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
  function body(S) {
    if (!S.ready) return; var B = S.bones, A = D.at, t = S.t + S.ph, l = S.lean, a = S.air, c = S.sink, w = Math.sin(t * 1.9) * .6 + Math.sin(t * 3.1 + 1) * .4, w2 = Math.sin(t * 2.3 + 2);
    rot(Qb, l * .07 * (1 + a), 0, a * .15 + w * .015); B.board.quaternion.copy(Qb); /* the board tips up a little in the air */
    rot(Qh, l * .26 + w * .02, l * .10, -a * .05); B.hips.quaternion.copy(Qh); B.hips.position.set(A.hips.x - l * 3.2, A.hips.y - c * 7 + a * 2 + w2 * .25, A.hips.z + a * 1.2);
    rot(B.chest.quaternion, l * .22 + w * .035, l * .22 + w2 * .04, c * .10); rot(B.head.quaternion, -l * .30 - w * .03, l * .28 + w2 * .05, 0); /* the head stays level and looks into the turn */
    if (S.gz || S.gp) { B.chest.quaternion.premultiply(q1.setFromAxisAngle(Y, S.gz * .22)); B.head.quaternion.premultiply(q1.setFromAxisAngle(Y, S.gz * .78)).multiply(q1.setFromAxisAngle(X, S.gp)); }
    var u = .10 * w + .42 * a + .20 * c + .12 * Math.abs(l), u2 = .10 * w2 + .30 * a + .22 * c;
    rot(B.armL.quaternion, -l * .30, .10 * w2 - .15 * l, u); rot(B.foreL.quaternion, 0, 0, .10 * w2 + .16 * a); rot(B.handL.quaternion, 0, 0, .10 * w);
    rot(B.armR.quaternion, -l * .34, .10 * w - .15 * l, -u2); rot(B.foreR.quaternion, 0, 0, -.10 * w - .10 * a); rot(B.handR.quaternion, 0, 0, -.12 * w2);
    for (var i = 0; i < 2; i++) { /* legs: both feet stay on the board, the knees take up the rest */
      var L = D.legs[i]; h1.copy(L.H).sub(A.hips).applyQuaternion(Qh).add(B.hips.position); d1.copy(L.F).applyQuaternion(Qb).sub(h1); var len = cl(d1.length(), Math.abs(L.la - L.lb) + .5, (L.la + L.lb) * .995); d1.normalize();
      p1.copy(L.pole).addScaledVector(d1, -L.pole.dot(d1)).normalize(); var x = (L.la * L.la - L.lb * L.lb + len * len) / (2 * len), y = Math.sqrt(Math.max(0, L.la * L.la - x * x));
      a1.copy(d1).multiplyScalar(x).addScaledVector(p1, y); k1.copy(h1).add(a1); b1.copy(h1).addScaledVector(d1, len).sub(k1); n1.crossVectors(d1, p1).normalize();
      turnTo(Qt, L.a, L.n, a1, n1); turnTo(Qs, L.b, L.n, b1, n1); B['thigh' + L.s].quaternion.copy(qa.copy(Qh).invert()).multiply(Qt); B['shin' + L.s].quaternion.copy(qa.copy(Qt).invert()).multiply(Qs); B['foot' + L.s].quaternion.copy(qa.copy(Qs).invert()).multiply(Qb);
    }
    if (S.knife && S.sp >= 0) twirl(S);
    S.shadow.material.opacity = S.fade * (1 - a); S.shadow.visible = a < .95 && S.fade > .02;
  }
  function twirl(S) { /* one and a half turns around his finger would end the wrong way round, so it is two */
    var K = S.knife, h = K.userData.hold, k = Math.min(1, (S.t - S.sp) / .85), e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; if (k >= 1) S.sp = -1;
    q1.setFromAxisAngle(h.x, e * Math.PI * 4); K.quaternion.copy(q1).multiply(h.q); K.position.copy(h.p).sub(h.o).applyQuaternion(q1).add(h.o);
  }
  var pp = new T.Vector3(), up = new T.Vector3(), fw = new T.Vector3(), rt = new T.Vector3(), vi = new T.Vector3(), ft = new T.Vector3();
  function flat(S) { fw.copy(S.f).addScaledVector(S.up, -S.f.dot(S.up)); if (fw.lengthSq() < 1e-4) fw.set(1, 0, 0).addScaledVector(S.up, -S.up.x); return fw.normalize(); }
  function settle(S, dt, wantAir) { /* turning, landing and balance, the same for everybody */
    flat(S); rt.crossVectors(fw, S.up).normalize(); var turn = dt > 0 ? S.was.dot(rt) / dt : 0; S.was.copy(fw); /* to the left counts as plus */
    S.turn += (cl(turn, -4, 4) - S.turn) * ease(5, dt); S.lean += (cl(S.turn * .75, -1, 1) - S.lean) * ease(6, dt);
    if (S.air > .5 && wantAir < .5) S.dv += 3.4; S.air += (wantAir - S.air) * ease(9, dt); /* landing pushes him into his knees */
    var goal = .10 + .35 * Math.abs(S.lean), n = Math.max(1, Math.ceil(dt / .02)), h = dt / n; while (n--) { S.dv += ((goal - S.sink) * 110 - S.dv * 13) * h; S.sink = cl(S.sink + S.dv * h, -.3, 1.15); }
    M1.makeBasis(rt, S.up, fw.negate()); S.root.quaternion.setFromRotationMatrix(M1); S.t += dt; blow(S, dt); body(S);
  }
  function show(S) { if (!S.ready) return; var m = S.mesh.material, on = S.fade > .02; if (m.transparent) m.opacity = S.fade; S.mesh.visible = on; if (S.back) S.back.visible = on; if (S.edge) { S.edge.visible = on; S.edge.material.opacity = S.fade; } if (S.knife) { S.knife.visible = on; S.knife.material.opacity = S.fade; } }
  function make(o) {
    o = o || {}; var base = o.ghost ? .86 : 1, S = { root: flag(new T.Group()), ready: false, gone: false, bones: null, shadow: null, fade: base, t: 0, ph: (hash(o.key) % 97) * .7 + Math.random() * 3, last: new T.Vector3(), lt: -1, vel: new T.Vector3(), off: new T.Vector3(0, -FEET, 0), f: new T.Vector3(0, 0, -1), was: new T.Vector3(0, 0, -1), up: new T.Vector3(0, 1, 0), turn: 0, lean: 0, air: 0, sink: .1, dv: 0, gz: 0, gp: 0, sp: -1, wind: calmAir() };
    S.ride = function (x, y, z, yaw, time, cam) {
      S.root.scale.setScalar(SIZE);
      pp.set(x, y, z); var dt = time - S.lt, far = pp.distanceTo(S.last), fresh = S.lt < 0 || dt > .5 || dt < 0 || far > 400 + 6000 * dt; S.lt = time; dt = cl(dt, 0, .1);
      if (fresh) { dt = 0; S.wind.fresh = true; S.vel.set(-Math.sin(yaw), 0, -Math.cos(yaw)).multiplyScalar(300); } else if (dt > 0) S.vel.lerp(vi.copy(pp).sub(S.last).divideScalar(dt), ease(9, dt)); S.last.copy(pp);
      var g = ground(pp, FEET + 34), on = !!g && g.d < FEET + 12; up.copy(on ? g.n : Y); if (g && !on) up.lerp(g.n, .5).normalize(); /* getting ready to land */
      if (fresh) { S.up.copy(up); S.turn = S.lean = S.dv = 0; S.air = on ? 0 : 1; } else S.up.lerp(up, ease(on ? 13 : 3.5, dt)).normalize();
      if (S.vel.lengthSq() > 3600) S.f.copy(S.vel).normalize(); else S.f.set(-Math.sin(yaw), 0, -Math.cos(yaw)); if (fresh) S.was.copy(flat(S));
      if (on) ft.copy(g.p).sub(pp); else ft.copy(S.up).multiplyScalar(-FEET); if (fresh) S.off.copy(ft); else S.off.lerp(ft, ease(on ? 30 : 12, dt)); S.root.position.copy(pp).add(S.off);
      if (cam) { var k = cl((ft.copy(S.root.position).addScaledVector(S.up, 42).distanceTo(cam.position) - 140) / 260, 0, 1); S.fade = base * k * k * (3 - 2 * k); show(S); } /* he fades away when he is so close that he would cover the view */
      settle(S, dt, on ? 0 : 1);
    };
    S.stand = function (p, f, u, air, time) {
      var fresh = S.lt < 0 || p.distanceTo(S.root.position) > 500, dt = fresh ? 0 : cl(time - S.lt, 0, .1); if (fresh) S.wind.fresh = true; else if (dt > 0) S.vel.lerp(vi.copy(p).sub(S.root.position).divideScalar(dt), ease(9, dt)); S.lt = time; S.f.copy(f); S.up.copy(u); S.root.position.copy(p);
      if (fresh) { S.was.copy(flat(S)); S.turn = S.lean = S.dv = 0; S.air = air; } settle(S, dt, air);
    };
    S.veil = function (v) { S.fade = base * v; show(S); };
    S.pose = function (dt) { S.t += dt; blow(S, dt); body(S); }; /* the air of that moment keeps blowing */
    S.spin = function () { if (S.knife) S.sp = S.t; };
    S.gaze = function (p, dt) { /* not further round than a neck goes; behind him he gives up and looks ahead */
      var z = 0, x = 0; if (p) { vi.copy(S.up).multiplyScalar(74).add(S.root.position).sub(p).negate().applyQuaternion(qa.copy(S.root.quaternion).invert()); z = Math.atan2(-vi.x, -vi.z); x = Math.atan2(vi.y, Math.hypot(vi.x, vi.z)); if (Math.abs(z) > 2.1) z = x = 0; z = cl(z, -1.45, 1.45); x = cl(x, -.45, .45); }
      var k = dt === undefined ? 1 : ease(4.5, dt); S.gz += (z - S.gz) * k; S.gp += (x - S.gp) * k;
    };
    S.dispose = function () { S.gone = true; if (!S.mesh) return; S.root.clear(); S.mesh.material.dispose(); if (S.back) S.back.material.dispose(); if (S.edge) S.edge.material.dispose(); if (S.knife) S.knife.material.dispose(); S.mesh.skeleton.dispose(); S.shadow.material.dispose(); S.ready = false; };
    load().then(function () {
      if (S.gone) return; var B = {}, L = D.bones.map(function (b) { var x = new T.Bone(); x.name = b[0]; B[b[0]] = x; return x; }), own = null; try { own = o.knife ? knife(o.knife, o.finish) : null; } catch (e) { console.warn('knife', e); } var body0 = own ? D.bare : D.g, mesh = new T.SkinnedMesh(body0, material(o, S.wind));
      D.bones.forEach(function (b, i) { var p = b[1] >= 0 ? D.bones[b[1]] : null; L[i].position.set(b[2] - (p ? p[2] : 0), b[3] - (p ? p[3] : 0), b[4] - (p ? p[4] : 0)); (p ? L[b[1]] : mesh).add(L[i]); });
      mesh.updateMatrixWorld(true); mesh.bind(new T.Skeleton(L)); mesh.frustumCulled = false; mesh.traverse(flag);
      if (!o.solid) { /* see-through, but never his back through his chest: first only his depth, then his colours */
        var deep = new T.MeshBasicMaterial({ colorWrite: false, transparent: true, side: T.DoubleSide }), back = new T.SkinnedMesh(body0, deep); deep.onBeforeCompile = function (s) { blown(s, S.wind); }; deep.customProgramCacheKey = function () { return 'skaterDeep'; }; back.bind(mesh.skeleton, mesh.bindMatrix); back.frustumCulled = false; back.renderOrder = 6; mesh.renderOrder = 7; S.root.add(flag(back)); S.back = back; mesh.material.depthWrite = false;
        if (o.ghost) { var line = new T.SkinnedMesh(body0, edge(o, S.wind)); line.bind(mesh.skeleton, mesh.bindMatrix); line.frustumCulled = false; line.renderOrder = 6.5; S.root.add(flag(line)); S.edge = line; }
      }
      if (own) { S.knife = held(own, o); B.handR.add(S.knife); }
      S.shadow = shadow(); S.root.add(S.shadow, mesh); S.mesh = mesh; S.bones = B; S.ready = true; show(S); body(S);
    }).catch(function () {});
    return S;
  }
  window.Skater = { make: make, load: load, warm: warm, ready: function () { return !!D; }, _ground: ground, _knife: knife };
})();
