/* Riders whose clothes are real cloth. Skater.make({ who: 'a' }) gives the one in skater/a/ (body.bin, col.jpg: colours, nor.jpg: relief); everything else (where he stands, turning, landing, wind) comes from skater.js.
   Another one: a folder with the same three files, and his letter in the list at the end.
   His clothes are real cloth that fell on his body in five poses: at speed, in both turns, standing and landing. The body file holds one shape for each, exact in that pose. While he moves, joints and shapes are mixed together with the same weights,
   so the folds always belong to what he is doing. */
(function () {
  function rider(id) {
  var T = window.THREE, BASE = 'skater/' + id + '/', V = '?v=1', D = null, P = null, K = null;
  var cl = function (x, a, b) { return Math.max(a, Math.min(b, x)); }, sm = function (a, b, x) { x = cl((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };

  function load(kit) {
    if (P) return P; K = kit;
    P = Promise.all([fetch(BASE + 'body.bin' + V).then(function (r) { if (!r.ok) throw new Error(id + ' ' + r.status); return r.arrayBuffer(); }), kit.tex(id + '/col.jpg', V, 1), kit.tex(id + '/nor.jpg', V)]).then(function (a) {
      var b = a[0], n = new DataView(b).getUint32(0, true), m = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), o = 4 + n, v = m.v, k = m.poses.length + 1, g = new T.BufferGeometry(), i, j, q, p;
      /* hair, eyes and brows sit on his head: they have no other shapes (soft: the points before them) */ var take = function (A, c) { var l = c * A.BYTES_PER_ELEMENT, x = new A(b.slice(o, o + l)); o += l; return x; };
      q = take(Uint16Array, v * 3); p = new Float32Array(v * 3); for (i = 0; i < v * 3; i++) p[i] = m.lo[i % 3] + (m.hi[i % 3] - m.lo[i % 3]) * q[i] / 65535;
      g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('uv', new T.BufferAttribute(take(Uint16Array, v * 2), 2, true));
      var shapes = [], bends = [], n0, x, f; for (j = 1; j < k; j++) { x = take(Int16Array, m.soft * 3); f = new Float32Array(v * 3); for (i = 0; i < m.soft * 3; i++) f[i] = x[i] / 32767 * m.ms; shapes.push(new T.BufferAttribute(f, 3)); }
      g.setIndex(new T.BufferAttribute(take(Uint16Array, m.i), 1)); n0 = take(Int8Array, v * 3); g.setAttribute('normal', new T.BufferAttribute(n0, 3, true));
      for (j = 1; j < k; j++) { x = take(Int8Array, m.soft * 3); f = new Float32Array(v * 3); for (i = 0; i < m.soft * 3; i++) f[i] = j < k - 1 ? (x[i] - n0[i]) / 127 : x[i] / 63.5; /* the last shape is the hand round a knife, on top of the pose */ bends.push(new T.BufferAttribute(f, 3)); }
      g.morphAttributes.position = shapes; g.morphAttributes.normal = bends; g.morphTargetsRelative = true;
      g.setAttribute('skinIndex', new T.BufferAttribute(take(Uint8Array, v * 4), 4)); g.setAttribute('skinWeight', new T.BufferAttribute(take(Uint8Array, v * 4), 4, true)); g.setAttribute('look', new T.BufferAttribute(take(Uint8Array, v * 4), 4, true));
      var dark = take(Uint8Array, v * 5), four = new Uint8Array(v * 4), away = take(Int8Array, v * 4), how = take(Uint8Array, v * 4); for (i = 0; i < v; i++) { for (j = 0; j < 4; j++) four[i * 4 + j] = dark[i * 5 + j]; how[i * 4 + 3] = dark[i * 5 + 4]; }
      g.setAttribute('dark', new T.BufferAttribute(four, 4, true)); g.setAttribute('wAway', new T.BufferAttribute(away, 4, true)); g.setAttribute('wHow', new T.BufferAttribute(how, 4, true)); g.boundingSphere = new T.Sphere(new T.Vector3(0, 32, 0), 60);
      D = { g: g, col: a[1], nor: a[2], bones: m.bones, at: {}, hold: m.hold, keys: m.poses.map(function (name) { return key(m, name); }) }; m.bones.forEach(function (b) { D.at[b[0]] = new T.Vector3(b[2], b[3], b[4]); }); D.feet = D.keys.map(feet); return D;
    });
    P.catch(function (e) { P = null; console.warn('Character ' + id + ' did not load:', e && e.message); }); return P;
  }
  function key(m, name) { return { q: m.key[name].q.map(function (q) { return new T.Quaternion().fromArray(q).normalize(); }), hips: new T.Vector3().fromArray(m.key[name].hips) }; }
  function feet(k) { /* where both feet are in a pose, seen from the board */
    var G = [], O = []; D.bones.forEach(function (b, i) { var p = b[1]; if (p < 0) { G[i] = k.q[i].clone(); O[i] = b[0] === 'hips' ? k.hips.clone() : D.at[b[0]].clone(); } else { G[i] = G[p].clone().multiply(k.q[i]); O[i] = D.at[b[0]].clone().sub(D.at[D.bones[p][0]]).applyQuaternion(G[p]).add(O[p]); } });
    return ['footL', 'footR'].map(function (n) { var i = D.bones.findIndex(function (b) { return b[0] === n; }); return { p: O[i], q: G[i] }; });
  }

  /* ---------- how he looks ---------- */
  function material(o, S) {
    var m = new T.MeshStandardMaterial({ map: D.col, normalMap: D.nor, roughness: 1, metalness: 0, side: T.DoubleSide, envMapIntensity: .35, transparent: !o.solid, fog: o.fog !== false }), rim = new T.Color(o.color === undefined ? 0xffffff : o.color).multiplyScalar(.05); m.normalScale.set(1, 1);
    m.onBeforeCompile = function (s) {
      s.uniforms.uRim = { value: rim }; s.uniforms.uMix = S.mixU; s.uniforms.uLand = S.landU; K.blown(s, S.wind);
      s.vertexShader = 'attribute vec4 look, dark; uniform vec4 uMix; uniform float uLand; varying vec4 vLook; varying float vDark;\n' + s.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n vLook = look; vDark = dot(dark, uMix) + wHow.w * uLand;');
      s.fragmentShader = 'uniform vec3 uRim; varying vec4 vLook; varying float vDark;\n' + s.fragmentShader
        .replace('#include <map_fragment>', '#include <map_fragment>\n float skA = clamp(vDark, 0., 1.); diffuseColor.rgb *= mix(vec3(.40, .36, .38) + vec3(.16, .02, .0) * vLook.z, vec3(1.), skA);')
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = clamp(vLook.x, .05, 1.);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = 0.;')
        .replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\n' + K.stuff + ' reflectedLight.indirectDiffuse *= .45 + .55 * skA; reflectedLight.indirectSpecular *= skA; reflectedLight.directSpecular *= skA;')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n float skR = 1. - abs(dot(nonPerturbedNormal, normalize(vViewPosition))); totalEmissiveRadiance += (diffuseColor.rgb * .12 + uRim * skR * skR * skR) * (.5 + .5 * skA);');
    };
    m.customProgramCacheKey = function () { return 'skaterMe'; }; return m;
  }

  /* ---------- how he moves ----------
     Five poses, always adding up to one: [fast, carve (right turn), heel (left turn), stand, land]. */
  var W = [0, 0, 0, 0, 0], q0 = new T.Quaternion(), q1 = new T.Quaternion(), q2 = new T.Quaternion(), v0 = new T.Vector3(), v1 = new T.Vector3(), v2 = new T.Vector3(), v3 = new T.Vector3(), v4 = new T.Vector3(), Qb = new T.Quaternion(), Qr = new T.Quaternion(), Y = new T.Vector3(0, 1, 0), Z = new T.Vector3(0, 0, 1), X = new T.Vector3(1, 0, 0), eu = new T.Euler();
  function weights(S) {
    var m = S.act, a = S.air, l = S.lean, rest = 1, land = cl(sm(.22, 1.05, S.sink) * (1 - .6 * a) + a * .62, 0, 1), turn = sm(0, 1, Math.min(1, Math.abs(l) * 1.12)) * .96; if (window.__pose) { for (var i = 0; i < 5; i++) W[i] = window.__pose[i]; return; }
    turn *= 1 - m.idle; W[4] = land; rest -= land; W[1] = l < 0 ? rest * turn : 0; W[2] = l > 0 ? rest * turn : 0; rest -= rest * turn; W[0] = rest * m.rush * (1 - m.idle); W[3] = rest - W[0];
  }
  function mean(i, out) { /* the turn of one joint, mixed from the poses */
    var x = 0, y = 0, z = 0, w = 0, k, q, s, r = D.keys[3].q[i]; for (k = 0; k < 5; k++) { if (W[k] < 1e-4) continue; q = D.keys[k].q[i]; s = q.dot(r) < 0 ? -W[k] : W[k]; x += q.x * s; y += q.y * s; z += q.z * s; w += q.w * s; } return out.set(x, y, z, w).normalize();
  }
  function tilt(q, x, i, k) { v0.set(x[i] * k, x[i + 1] * k, x[i + 2] * k); var L = v0.length(); return L < 1e-5 ? q.identity() : q.setFromAxisAngle(v0.divideScalar(L), L); }
  var PART = { hips: 0, belly: 3, chest: 6, neck: 9, clavL: 12, armL: 15, foreL: 18, handL: 21, clavR: 27, armR: 30, foreR: 33, handR: 36 }, LEGS = ['L', 'R'];
  function turnIn(q, parent, x, y) { /* turns a joint as seen from outside, whatever its parent does */ q0.setFromEuler(eu.set(x, y, 0, 'YXZ')); q2.copy(parent).invert().multiply(q0).multiply(parent); q.premultiply(q2); }
  function body(S) { /* S.act.x: only his special moves (jump, push, cheer) and the small never-ending ones, as turns away from the stance he was made in */
    if (!S.ready) return; weights(S); var B = S.bones, A = D.at, m = S.act, x = m.x, E = S.places, i, k, g = 1 - S.air, l = S.lean, n = D.bones.length;
    var own = cl(Math.max(m.cheer, m.grab * .8, m.push * .75), 0, 1), few = own + (1 - own) * .38; /* own: how much of the move is not in the five poses */
    var tip = l * .13 * (.35 + .65 * g), li = l * .16 * (.3 + .7 * g) * (1 - m.cheer);
    Qb.setFromEuler(eu.set(x[E.bp], x[E.by], tip + x[E.br], 'YXZ')); B.board.quaternion.copy(Qb); B.board.position.set(0, x[E.lift] * .8 + Math.abs(x[E.bp]) * 1.5, 0);
    for (i = 0; i < n; i++) { var nm = D.bones[i][0]; if (nm === 'board') continue; mean(i, q0); if (own > .001 && PART[nm] !== undefined) q0.slerp(q1.identity(), own); if (PART[nm] !== undefined) q0.multiply(tilt(q1, x, PART[nm], few)); B[nm].quaternion.copy(q0); }
    v1.set(0, 0, 0); for (k = 0; k < 5; k++) v1.addScaledVector(D.keys[k].hips, W[k]); v1.lerp(A.hips, own); v1.x += x[E.hx] * few; v1.z += x[E.hz] * few; v1.y = Math.min(v1.y - x[E.drop] * (own + (1 - own) * .25) - Math.min(0, S.sink) * 3, A.hips.y + 5.2); v1.y += (B.board.position.y) * .25;
    Qr.setFromAxisAngle(Z, li); v1.applyQuaternion(Qr); B.hips.position.copy(v1); B.hips.quaternion.premultiply(Qr); /* he leans into the turn as one piece, from the feet up */
    if (S.gz || S.gp || m.idle > .01) { /* where he looks */
      var t = S.t + S.ph, idle = m.idle * (1 - m.cheer), z = S.gz + (S.gz ? 0 : idle * (.42 * sm(.25, .8, Math.sin(t * .43)) - .34 * sm(.3, .85, Math.sin(t * .37 + 2.1)))); q1.copy(B.hips.quaternion).multiply(B.belly.quaternion).multiply(B.chest.quaternion); if (S.gz || S.gp) { v2.set(0, 0, -1); q2.copy(q1).multiply(B.neck.quaternion).multiply(B.head.quaternion).multiply(S.face); v2.applyQuaternion(q2); z -= Math.atan2(-v2.x, -v2.z) * Math.min(1, Math.abs(S.gz) * 4); }
      z = cl(z, -1.1, 1.1); turnIn(B.neck.quaternion, q1, S.gp * .3, z * .4); q1.multiply(B.neck.quaternion); turnIn(B.head.quaternion, q1, S.gp * .6, z * .6);
    }
    if (m.grab > .01 && K.reach) K.reach(S, sm(0, 1, m.grab), Qb, B.hips.quaternion);
    for (i = 0; i < 2; i++) leg(S, LEGS[i], i, Qb, own);
    var inf = S.mesh.morphTargetInfluences; for (k = 1; k < 5; k++) inf[k - 1] = W[k]; if (S.back) for (k = 0; k < 4; k++) S.back.morphTargetInfluences[k] = inf[k]; if (S.edge) for (k = 0; k < 4; k++) S.edge.morphTargetInfluences[k] = inf[k]; inf[4] = S.knife ? 1 : 0; if (S.back) S.back.morphTargetInfluences[4] = inf[4]; if (S.edge) S.edge.morphTargetInfluences[4] = inf[4]; S.mixU.value.set(W[0], W[1], W[2], W[3]); S.landU.value = W[4];
    if (S.knife && S.sp >= 0) K.twirl(S);
    S.shadow.material.opacity = S.fade * (1 - S.air); S.shadow.visible = S.air < .95 && S.fade > .02;
  }
  var a0 = new T.Vector3(), b0 = new T.Vector3(), a1 = new T.Vector3(), b1 = new T.Vector3(), H = new T.Vector3(), F = new T.Vector3(), Qf = new T.Quaternion(), Qt = new T.Quaternion(), Qs = new T.Quaternion(), pl = new T.Vector3(), d = new T.Vector3();
  function leg(S, s, i, Qb, own) { /* the pose already bends him; only what is missing to keep the foot on the board is added, so in a pure pose nothing changes */
    var B = S.bones, A = D.at, m = S.act, x = m.x, E = S.places, k, w, r = null; F.set(0, 0, 0); Qf.set(0, 0, 0, 0);
    for (k = 0; k < 5; k++) { w = W[k]; if (w < 1e-4) continue; r = D.feet[k][i]; F.addScaledVector(r.p, w); var sg = r.q.dot(D.feet[3][i].q) < 0 ? -w : w; Qf.x += r.q.x * sg; Qf.y += r.q.y * sg; Qf.z += r.q.z * sg; Qf.w += r.q.w * sg; } Qf.normalize();
    if (!i) F.z += x[E.sl]; F.applyQuaternion(Qb).add(B.board.position); Qf.premultiply(Qb);
    if (i && m.push > .01) { var c = m.ph, dn = c < .5, u = dn ? c * 2 : c * 2 - 2, up = dn ? 0 : Math.sin((c - .5) * 6.2832) * 6; v2.set(8.2, A.footR.y - 4.2 + up, A.footR.z - 8 + (dn ? -5 + 21 * u : 16 + 21 * u)); F.lerp(v2, m.push); Qf.slerp(q1.setFromEuler(eu.set(dn ? -.1 - .5 * u : -.5 + .8 * (c - .5), 1, 0, 'YXZ')), m.push); }
    Qt.copy(B.hips.quaternion).multiply(B['thigh' + s].quaternion); Qs.copy(Qt).multiply(B['shin' + s].quaternion); H.copy(A['thigh' + s]).sub(A.hips).applyQuaternion(B.hips.quaternion).add(B.hips.position);
    a0.copy(A['shin' + s]).sub(A['thigh' + s]); b0.copy(A['foot' + s]).sub(A['shin' + s]); var la = a0.length(), lb = b0.length(); a0.applyQuaternion(Qt); b0.applyQuaternion(Qs); d.copy(F).sub(H); var len = cl(d.length(), Math.abs(la - lb) + .5, (la + lb) * .998); d.normalize();
    v3.copy(a0).add(b0).normalize(); pl.copy(a0).applyQuaternion(q1.setFromUnitVectors(v3, d)); pl.addScaledVector(d, -pl.dot(d)).normalize(); var x_ = (la * la - lb * lb + len * len) / (2 * len), y = Math.sqrt(Math.max(0, la * la - x_ * x_)); a1.copy(d).multiplyScalar(x_).addScaledVector(pl, y); b1.copy(d).multiplyScalar(len).sub(a1);
    Qt.premultiply(q1.setFromUnitVectors(a0.normalize(), v3.copy(a1).normalize())); Qs.premultiply(q1.setFromUnitVectors(b0.normalize(), v3.copy(b1).normalize()));
    B['thigh' + s].quaternion.copy(q1.copy(B.hips.quaternion).invert()).multiply(Qt); B['shin' + s].quaternion.copy(q1.copy(Qt).invert()).multiply(Qs); B['foot' + s].quaternion.copy(q1.copy(Qs).invert()).multiply(Qf);
  }
  function prepare(S) { S.mixU = { value: new T.Vector4(0, 0, 0, 1) }; S.landU = { value: 0 }; S.face = new T.Quaternion(); }
  function ready(S) { ['mesh', 'back', 'edge'].forEach(function (n) { if (S[n]) S[n].updateMorphTargets(); }); }
  return { load: load, data: function () { return D; }, material: material, body: body, prepare: prepare, ready: ready, hold: function () { return D.hold; }, at: function (n) { return D.at[n]; } };
  }
  window.SkaterWho = window.SkaterWho || {}; ['a', 'b', 'c'].forEach(function (id) { window.SkaterWho[id] = rider(id); });
})();
