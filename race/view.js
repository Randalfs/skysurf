/* The family race seen from outside: your own skater from behind, everybody else around him, their names, and the feeling of speed.
     RaceView.on({ riders: function () { return [{ id, name, color, x, y, z, w, v, alive }]; }, color, name, id })
        color = place in RaceRules.COLORS (or a hex number). Positions are like __g.pos, w = yaw, v = speed. id = your own: that rider is skipped.
        Called again while it runs, it only takes over the new values.
     look = { color, key, knife, finish }: the normal game (view3d.js). Your own clothes and your knife, and nobody else is drawn
     RaceView.follow(id)   watch somebody else, from the same camera; follow(null) = back to yourself. RaceView.following() -> id or null
     RaceView.off()        everything as before. RaceView.running() -> true / false.  RaceView.stats() for tests
   How it works: window.__camHook places the camera in every picture, after the physics and before the drawing, so the skater, the camera and the others always belong to the same moment.
   The camera looks exactly where the player steers (yaw), without any delay. Only height, slope, distance and angle of view move softly.
   The nearest riders are whole skaters (skater/skater.js); everybody further away is drawn in one single step, from a lighter copy of the same body. */
(function () {
  'use strict';
  var T = window.THREE, html = document.documentElement; if (!T) return;
  var COLORS = [0xff3b4e, 0x2f8cff, 0xffd21f, 0x27c75a, 0xff8a1c, 0xa45bff, 0xff6fc4, 0x18d3d8, 0xf4f4f4, 0x8a5a34, 0xb6ec2c, 0x2b3a8f]; /* only until RaceRules is there */
  var MAX = 24, NAMES = 5, SIZE = 1.4, FEET = 16, CHEST = 30, HEAD = 34, touch = html.classList.contains('touch'), WHOLE = touch ? 7 : 9, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var DIST = 262, UP = 104, LOW = .47, ROOM = 48; /* the camera: how far behind, how high above, how far below the middle of the picture he rides (0..1), how much air it keeps above a ramp */
  function cl(x, a, b) { return x < a ? a : x > b ? b : x; }
  function soft(x) { x = cl(x, 0, 1); return x * x * (3 - 2 * x); }
  function ease(r, dt) { return 1 - Math.exp(-r * dt); }
  function wrap(a) { return a - Math.PI * 2 * Math.round(a / (Math.PI * 2)); }
  function colorOf(c) { var L = window.RaceRules && RaceRules.COLORS || COLORS; c = +c || 0; return c < L.length ? L[c] : c; }
  function flag(o) { o.userData.noClear = 1; o.userData.noBatch = 1; o.userData.tcl = 1; o.frustumCulled = false; return o; }
  function g() { return window.__g; }

  var on = false, opt = null, own = null, watch = null, riders = new Map(), order = [], group = null, stamp = 0, frameNo = 0, lastNow = 0, cut = true, oops = 0, filmWas = false;
  var X = new T.Vector3(1, 0, 0), Y = new T.Vector3(0, 1, 0), v1 = new T.Vector3(), v2 = new T.Vector3(), v3 = new T.Vector3(), q1 = new T.Quaternion(), M = new T.Matrix4(), M2 = new T.Matrix4(), pivot = new T.Vector3(), eye = new T.Vector3(), full = new T.Vector3();

  /* ---------- skaters without a knife ---------- */
  function bare(S) { S.mesh.geometry = Skater._bare(); if (S.back) S.back.geometry = S.mesh.geometry; } /* skater.js keeps a copy of his shape that stops before the knife */
  function skater(color, key, who) { var S = Skater.make({ color: colorOf(color), key: key, who: who || undefined }); S.root.visible = false; group.add(S.root); S.bared = false; S.solid = null; return S; }
  function myself() { var S = skater(opt.color, opt.id || opt.name || 'me', window.__who); S.wants = window.__who || ''; return S; }
  function dress(S) { /* true when he can be shown */
    if (!S || !S.ready) return false; if (S.bared) return true; S.bared = true; if (!S.keep && !S.who) bare(S);
    S.mesh.material.blending = T.CustomBlending; /* mixes exactly like the normal kind, but lets him change between solid and see-through without new shaders */ return true;
  }
  function see(S, a) { /* a = 1 solid (cheaper, and right behind haze), less = see-through */
    S.veil(a); var s = a > .985, m = S.mesh.material; if (S.solid !== s) { S.solid = s; m.transparent = !s; m.depthWrite = s; } if (S.back && s) S.back.visible = false;
  }

  /* ---------- everybody further away: one drawing step for the bodies, one for the shadows ---------- */
  var far = null, WEAR = ['iA', 'iB', 'iC'];
  function shell(S) { /* the body in the pose he has now, with fewer points */
    var m = S.mesh, a = m.geometry.attributes, n = a.position.count, P = new Float32Array(n * 3), N = new Float32Array(n * 3), i, k; S.root.updateMatrixWorld(true); m.skeleton.update();
    for (i = 0; i < n; i++) { v1.fromBufferAttribute(a.position, i); v2.fromBufferAttribute(a.normal, i).multiplyScalar(.2).add(v1); m.applyBoneTransform(i, v1); m.applyBoneTransform(i, v2); v2.sub(v1).normalize(); P[i * 3] = v1.x; P[i * 3 + 1] = v1.y; P[i * 3 + 2] = v1.z; N[i * 3] = v2.x; N[i * 3 + 1] = v2.y; N[i * 3 + 2] = v2.z; }
    var seen = new Map(), to = new Uint32Array(n), pp = [], nn = [], uu = [], idx = [], x = m.geometry.index.array, L = m.geometry.drawRange.count;
    for (i = 0; i < n; i++) { var u = a.uv.getX(i), w = a.uv.getY(i); k = Math.round(P[i * 3] / 1.5) + ',' + Math.round(P[i * 3 + 1] / 1.5) + ',' + Math.round(P[i * 3 + 2] / 1.5) + ',' + Math.round(u * 28) + "," + Math.round(w * 28); var j = seen.get(k); if (j === undefined) { seen.set(k, j = pp.length / 3); pp.push(P[i * 3], P[i * 3 + 1], P[i * 3 + 2]); nn.push(N[i * 3], N[i * 3 + 1], N[i * 3 + 2]); uu.push(u, w); } to[i] = j; }
    for (i = 0; i < L; i += 3) { var A = to[x[i]], B = to[x[i + 1]], C = to[x[i + 2]]; if (A !== B && B !== C && A !== C) idx.push(A, B, C); }
    var out = new T.BufferGeometry(); out.setAttribute('position', new T.Float32BufferAttribute(pp, 3)); out.setAttribute('normal', new T.Float32BufferAttribute(nn, 3)); out.setAttribute('uv', new T.Float32BufferAttribute(uu, 2)); out.setIndex(idx); return out;
  }
  function crowd(S) {
    var U = { uniforms: {}, vertexShader: '', fragmentShader: '' }; S.mesh.material.onBeforeCompile(U); /* his own colours for jersey, jeans and shoes, and the picture that says where they are */
    S.root.position.set(0, 0, 0); S.lt = -1; S.stand(new T.Vector3(), new T.Vector3(0, 0, -1), Y, 0, 1); var geo = shell(S), sm = S.shadow.geometry, sg = sm.clone(), at = {};
    WEAR.forEach(function (n) { at[n] = new T.InstancedBufferAttribute(new Float32Array(MAX * 3), 3); geo.setAttribute(n, at[n]); }); at.iF = new T.InstancedBufferAttribute(new Float32Array(MAX), 1).setUsage(T.DynamicDrawUsage); geo.setAttribute('iF', at.iF);
    var m = new T.MeshStandardMaterial({ map: S.mesh.material.map, roughness: .82, metalness: 0, side: T.DoubleSide, envMapIntensity: .35 });
    m.onBeforeCompile = function (s) {
      s.uniforms.tMask = U.uniforms.tMask;
      s.vertexShader = 'attribute vec3 iA, iB, iC; attribute float iF; varying vec3 vA, vB, vC; varying float vF;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vA = iA; vB = iB; vC = iC; vF = iF;');
      s.fragmentShader = 'uniform sampler2D tMask; varying vec3 vA, vB, vC; varying float vF;\n' + s.fragmentShader
        .replace('#include <map_fragment>', 'if (vF < .98 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) > vF) discard;\n#include <map_fragment>\n vec3 skM = texture2D(tMask, vMapUv).rgb; float skL = dot(diffuseColor.rgb, vec3(.2126, .7152, .0722));\n' +
          ' diffuseColor.rgb = mix(diffuseColor.rgb, vA * clamp(skL / .17, 0., 1.5), skM.r); diffuseColor.rgb = mix(diffuseColor.rgb, vB * clamp(.34 + skL / .24, 0., 1.6), skM.g * step(0., vB.r)); diffuseColor.rgb = mix(diffuseColor.rgb, vC * clamp(skL / .14, 0., 1.5), skM.b * step(0., vC.r)); diffuseColor.rgb = mix(diffuseColor.rgb, vA * (.55 + skL), .3 * (1. - max(skM.g, skM.b)) * smoothstep(900., 2600., length(vViewPosition)));')
        .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n float skR = 1. - abs(dot(normal, normalize(vViewPosition))); totalEmissiveRadiance += diffuseColor.rgb * .18 + vA * .16 * skR * skR * skR;');
    };
    m.customProgramCacheKey = function () { return 'raceCrowd'; };
    var b = flag(new T.InstancedMesh(geo, m, MAX)), s = flag(new T.InstancedMesh(sg, new T.MeshBasicMaterial({ map: S.shadow.material.map, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }), MAX));
    b.instanceMatrix.setUsage(T.DynamicDrawUsage); s.instanceMatrix.setUsage(T.DynamicDrawUsage); b.count = s.count = 0; group.add(b, s); far = { b: b, s: s, at: at, who: new Array(MAX).fill(null), n: 0, ready: false };
    var ok = function () { if (far && far.b === b) far.ready = true; }; if (window.__compile) window.__compile(b).then(ok, ok); else ok(); /* the shaders are made beside the running game */
  }
  var CLOTHES = { a: [0x79b04a, 0x6f8fb8, 0xe9e4d8], b: [0x9aa0b4, 0x3a3d45, 0x9a6a3c], c: [0xe8cf5a, 0x3a3d45, 0xb9b9b6] }; /* top, jeans, shoes of the three characters (characters.js): far away they are the usual skater in their colours */
  function clothes(e, S) { /* the colours he wears close up, for the far copy */
    if (S.who) { e.wear = CLOTHES[e.who].map(function (h) { return new T.Color(h).toArray(); }); return; }
    var U = { uniforms: {}, vertexShader: '', fragmentShader: '' }; S.mesh.material.onBeforeCompile(U); var u = U.uniforms, o = u.uOn.value; e.wear = [u.uA.value.toArray(), o.y ? u.uB.value.toArray() : [-1, 0, 0], o.z ? u.uC.value.toArray() : [-1, 0, 0]];
  }
  function crowdAdd(e) {
    var F = far, i = F.n, k; if (i >= MAX) return; if (F.who[i] !== e) { F.who[i] = e; for (k = 0; k < 3; k++) F.at[WEAR[k]].array.set(e.wear[k], i * 3); F.dirty = true; }
    var big = SIZE * (1 + .7 * soft((e.d - 1400) / 5000)); /* far away a little larger than he is, so that he can still be made out */
    v1.set(-Math.sin(e.head), 0, -Math.cos(e.head)); v1.addScaledVector(e.up, -v1.dot(e.up)).normalize(); v2.crossVectors(v1, e.up).normalize(); M.makeBasis(v2, e.up, v3.copy(v1).negate()); M2.makeRotationZ(e.lean * .3); M.multiply(M2); M.scale(v2.set(big, big * (1 - .04 * Math.abs(e.lean)), big)); v3.copy(e.p).addScaledVector(e.up, -FEET); M.setPosition(v3);
    F.b.setMatrixAt(i, M); F.at.iF.array[i] = e.fade; if (e.on) F.s.setMatrixAt(F.sn++, M); F.n++;
  }
  function crowdEnd() { var F = far; F.b.count = F.n; F.s.count = F.sn; F.b.visible = F.n > 0; F.s.visible = F.sn > 0; if (F.n) { F.b.instanceMatrix.needsUpdate = true; F.at.iF.needsUpdate = true; } if (F.sn) F.s.instanceMatrix.needsUpdate = true; if (F.dirty) { F.at.iA.needsUpdate = F.at.iB.needsUpdate = F.at.iC.needsUpdate = true; F.dirty = false; } }

  /* ---------- the others ---------- */
  var FINE = touch ? 2 : 5; /* a character has four times the triangles of the usual skater: this many of the others ride as theirs, the rest as the usual one */
  function room(who) { if (!who || !window.SkaterWho || !SkaterWho[who]) return ''; var n = 0; riders.forEach(function (e) { if (e.who) n++; }); return n < FINE ? who : ''; }
  function asks(r) { /* his character, once everything of it is ready (skater.js); until then the usual skater */ if (!r.who || !window.Skater || !Skater.knows) return r.who || ''; if (Skater.knows(r.who)) return r.who; Skater.meet(r.who); return ''; }
  function newcomer(r) {
    var a = asks(r), w = room(a), e = { id: r.id, name: null, color: r.color, asked: a, who: w, sk: skater(r.color, r.id, w), p: new T.Vector3(), raw: new T.Vector3(), v: new T.Vector3(), up: new T.Vector3(0, 1, 0), yaw: r.w || 0, turn: 0, head: r.w || 0, lean: 0, speed: 0, d: 1e9, fade: 0, want: 1, on: false, near: false, fresh: true, idx: -1, seen: 0, wear: null, lab: null, lw: 0, lh: 0, sx: 0, sy: 0, lon: false, hid: false, tick: riders.size };
    riders.set(r.id, e); order.push(e); return e;
  }
  function gone(e) { riders.delete(e.id); var i = order.indexOf(e); if (i >= 0) order.splice(i, 1); e.sk.root.removeFromParent(); e.sk.dispose(); if (e.lab) e.lab.remove(); if (far) for (i = 0; i < MAX; i++) if (far.who[i] === e) far.who[i] = null; }
  function glide(e, r, dt) { /* where he is now: goes along with his own speed and is drawn softly to what the network says, so a late or early message is not a jerk */
    var x = +r.x, y = +r.y, z = +r.z; v1.set(x, y, z); var jump = v1.distanceTo(e.raw); if (e.fresh || jump > 260 + Math.max(e.speed, 900) * dt * 3) { e.p.copy(v1); e.raw.copy(v1); e.yaw = +r.w || 0; e.head = e.yaw; e.v.set(-Math.sin(e.yaw), 0, -Math.cos(e.yaw)).multiplyScalar(+r.v || 0); e.turn = e.lean = 0; e.fresh = false; e.idx = -1; e.new = true; e.speed = +r.v || 0; return; }
    if (dt <= 0) return; v2.copy(v1).sub(e.raw).divideScalar(dt); e.raw.copy(v1); e.v.lerp(v2, ease(10, dt)); e.p.addScaledVector(e.v, dt); e.p.lerp(v1, ease(16, dt)); e.speed = e.v.length();
    var dy = wrap((+r.w || 0) - e.yaw), was = e.yaw; e.yaw += dy * ease(14, dt); e.turn += (cl(wrap(e.yaw - was) / dt, -4, 4) - e.turn) * ease(6, dt); if (e.speed > 60) e.head += wrap(Math.atan2(-e.v.x, -e.v.z) - e.head) * ease(12, dt); else e.head = e.yaw; e.lean += (cl(e.turn * .5, -1, 1) - e.lean) * ease(6, dt);
  }
  function ground(e, dt) { /* only for the far copies, and not in every picture */
    if ((frameNo + e.tick) % 4 === 0 || e.new) { var h = Skater._ground(e.p, FEET + 34); e.on = !!h && h.d < FEET + 12; if (h) e.gn = (e.gn || new T.Vector3()).copy(h.n); else if (e.gn) e.gn.copy(Y); } if (e.gn) e.up.lerp(e.gn, e.new ? 1 : ease(8, dt)).normalize();
  }

  /* ---------- the camera ---------- */
  var C = { yaw: 0, slope: 0, y: 0, vy: 0, ly: 0, n: new T.Vector3(0, 1, 0), hold: 0, lift: 0, room: 1, fov: 70, sp: 0, idx: -1, eye: new T.Vector3(), pitch: 0 }, subj = { p: new T.Vector3(), yaw: 0, speed: 0, v: new T.Vector3() };
  function place(p, i) { /* the nearest place of the track: a few steps from the last one, or a look at all of them */
    var L = g().path, a = 0, b = L.length - 1, k, best = 1e18, at = 0; if (i >= 0) { a = Math.max(0, i - 6); b = Math.min(b, i + 12); } for (k = a; k <= b; k++) { var q = L[k].p, dx = q[0] - p.x, dy = q[1] - p.y, dz = q[2] - p.z, d = dx * dx + dy * dy * .3 + dz * dz; if (d < best) { best = d; at = k; } } return i >= 0 && best > 9e6 ? place(p, -1) : at;
  }
  var tri = { a: new T.Vector3(), b: new T.Vector3(), c: new T.Vector3() }, ray = new T.Ray(), turn = 0;
  function hits(o, p, n) { /* how far from o towards p until a ramp is in the way; n when there is none before that */
    var L = g().tris, d = v1.copy(p).sub(o), i; d.normalize(); ray.origin.copy(o); ray.direction.copy(d);
    for (i = 0; i < L.length; i++) { var t = L[i], x = t.cx - o.x, y = t.cy - o.y, z = t.cz - o.z, k = x * d.x + y * d.y + z * d.z; if (k < -t.r || k > n + t.r || x * x + y * y + z * z - k * k > t.r * t.r) continue; tri.a.fromArray(t.a); tri.b.fromArray(t.b); tri.c.fromArray(t.c); if (ray.intersectTriangle(tri.a, tri.b, tri.c, false, v2)) { k = v2.distanceTo(o); if (k < n) n = k; } } return n;
  }
  function shoot(cam, dt) { /* puts the camera behind subj */
    var p = subj.p, yaw = subj.yaw, L = g().path, sx = -Math.sin(yaw), sz = -Math.cos(yaw), k; C.idx = place(p, cut ? -1 : C.idx);
    /* how steep the way ahead is: from him to a point on the track some way in front. Changes slowly, so a jump does not swing the picture */
    var j = Math.min(L.length - 1, C.idx + 8 + Math.round(cl(subj.speed / 700, 0, 5))), q = L[j].p, dx = q[0] - p.x, dz = q[2] - p.z, dh = Math.hypot(dx, dz), along = dh > 1 ? (dx * sx + dz * sz) / dh : 1, want = cl(Math.atan2(q[1] + 230 - p.y, Math.max(dh, 900)), -.52, .2) * cl(along, .35, 1);
    C.slope += (want - C.slope) * (cut ? 1 : ease(2.4, dt));
    /* speed */
    var fast = soft((subj.speed - 700) / 2700); C.sp += (fast - C.sp) * (cut ? 1 : ease(2.2, dt)); cam.fov = calm ? 72 : 67 + 15 * C.sp; if (cam.aspect < 1.5) cam.fov += 6 * cl(1.5 - cam.aspect, 0, 1);
    var D = DIST - 14 * C.sp, H = UP, cs = Math.cos(C.slope), sn = Math.sin(C.slope);
    /* height: the camera comes along softly, he moves up and down a little in the picture */
    var vy = cut || dt <= 0 ? 0 : (p.y - C.ly) / dt; C.ly = p.y; if (cut) { C.vy = subj.v.y; C.y = p.y; } else { C.vy += (cl(vy, -3000, 3000) - C.vy) * ease(4, dt); C.y += C.vy * dt; C.y += (p.y - C.y) * ease(9, dt); C.y = cl(C.y, p.y - 46, p.y + 46); }
    /* the ramp he rides on */
    var h = Skater._ground(p, 90); if (h) { C.n.lerp(h.n, cut ? 1 : ease(10, dt)).normalize(); } C.hold += ((h ? 1 - soft((h.d - 24) / 66) : 0) - C.hold) * (cut ? 1 : ease(7, dt));
    eye.set(p.x - sx * D * cs - sx * H * sn, C.y - D * sn + H * cs, p.z - sz * D * cs - sz * H * sn);
    /* a ramp rises behind him: over it, instead of through it */
    var off = v1.copy(eye).sub(p).dot(C.n) + FEET, lift = C.n.y > .15 ? cl((ROOM - off) / Math.max(C.n.y, .3), 0, 210) * C.hold : 0; C.lift += (lift - C.lift) * (cut ? 1 : ease(lift > C.lift ? 11 : 4, dt)); eye.y += C.lift;
    /* anything else in between: closer */
    pivot.copy(p).addScaledVector(C.n, 26 * C.hold); pivot.y += 44; full.copy(eye); var len = pivot.distanceTo(full), way = hits(pivot, full, len), free = way < len ? Math.max(0, way - 26) / len : 1; C.room = cut || free < C.room ? free : C.room + (free - C.room) * ease(3, dt); if (C.room < .999) eye.lerpVectors(pivot, full, Math.max(.4, C.room)); h = Skater._ground(eye, 20); if (h) eye.addScaledVector(h.n, 20 - h.d);
    /* he rides in the lower middle; the angle only depends on where the camera stands, not on his little ups and downs */
    var t = Math.tan(cam.fov * Math.PI / 360), fw = Math.max(100, (p.x - eye.x) * sx + (p.z - eye.z) * sz), aim = cl(Math.atan2(C.y + CHEST - eye.y, fw) + Math.atan(LOW * t), -1.1, .5); C.pitch = cut ? aim : C.pitch + cl((aim - C.pitch) * ease(14, dt), -1.1 * dt, 1.1 * dt);
    C.eye.copy(eye); C.yaw = yaw; cam.position.copy(eye); cam.up.set(0, 1, 0); cam.rotation.set(C.pitch, yaw, 0); cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
  }

  /* your own place between two steps of the physics: game.js has already put the camera there; only the nodding of the head has to come off again */
  var step = new T.Vector3(), stepWas = null, me3 = new T.Vector3(), lastMe = new T.Vector3();
  function onStep() { step.copy(g().pos); if (stepWas) stepWas(); }
  function between(cam) {
    var p = g().pos, dx = p.x - step.x, dz = p.z - step.z, a = Math.abs(dx) > Math.abs(dz) ? (cam.position.x - step.x) / dx : (cam.position.z - step.z) / dz; me3.set(cam.position.x, 0, cam.position.z);
    if (Math.abs(p.x - cam.position.x) + Math.abs(p.z - cam.position.z) < 1e-3) me3.y = p.y; else if (a >= -.01 && a <= 1.01) me3.y = step.y + (p.y - step.y) * cl(a, 0, 1); else me3.y = cl(cam.position.y - 48, Math.min(step.y, p.y), Math.max(step.y, p.y)); return me3;
  }

  /* ---------- the feeling of speed: soft lines that rush past at the edge of the picture, never in the middle ---------- */
  var rush = null, NL = 64;
  function lines() {
    var g0 = new T.InstancedBufferGeometry(), a = new Float32Array(NL * 4), i; g0.setAttribute('position', new T.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g0.setIndex([0, 1, 2, 0, 2, 3]);
    for (i = 0; i < NL; i++) { a[i * 4] = (i + Math.random() * .8) / NL * Math.PI * 2; a[i * 4 + 1] = 250 + Math.random() * 330; a[i * 4 + 2] = Math.random(); a[i * 4 + 3] = .55 + Math.random() * .6; } g0.setAttribute('l', new T.InstancedBufferAttribute(a, 4)); g0.instanceCount = NL;
    var m = new T.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, side: T.DoubleSide, fog: false, blending: T.AdditiveBlending, uniforms: { uGo: { value: 0 }, uLen: { value: 100 }, uA: { value: 0 }, uDir: { value: new T.Vector3(0, 0, 1) }, uPx: { value: new T.Vector2(.002, .004) } },
      vertexShader: 'attribute vec4 l; uniform float uGo, uLen; uniform vec3 uDir; uniform vec2 uPx; varying float vA; varying vec2 vX;\n' +
        'void main() { vec3 o = vec3(cos(l.x) * l.y * 1.35, sin(l.x) * l.y, 0.); float z = mod(l.z * 1500. + uGo * l.w, 1500.) - 1500.; vec3 a = o + uDir * z, b = o + uDir * (z - uLen); a.z = min(a.z, -8.); b.z = min(b.z, -8.);\n' +
        ' vec4 A = projectionMatrix * vec4(a, 1.), B = projectionMatrix * vec4(b, 1.); vec2 s = A.xy / A.w, t = B.xy / B.w, d = normalize((s - t) / uPx + 1e-5), n = vec2(-d.y, d.x) * uPx; vec2 p = mix(t, s, position.y) + n * position.x * mix(.35, 1.15, position.y);\n' +
        ' vX = position.xy; float r = length(s); vA = smoothstep(.6, 1.1, r) * smoothstep(1500., 900., -z) * (.4 + .6 * l.w); gl_Position = vec4(p, 0., 1.); }',
      fragmentShader: 'uniform float uA; varying float vA; varying vec2 vX; void main() { float x = 1. - vX.x * vX.x; gl_FragColor = vec4(vec3(1.), uA * vA * x * x * vX.y * smoothstep(1., .55, vX.y)); }' });
    rush = flag(new T.Mesh(g0, m)); rush.renderOrder = 900; rush.visible = false; group.add(rush);
  }
  function hurry(cam, dt) {
    var u = rush.material.uniforms, a = calm ? 0 : .5 * soft((subj.speed - 900) / 1800); u.uA.value += (a - u.uA.value) * (cut ? 1 : ease(4, dt)); rush.visible = u.uA.value > .01; if (!rush.visible) return;
    u.uGo.value = (u.uGo.value + subj.speed * dt * .9) % 1.5e6; u.uLen.value = cl(subj.speed * .11, 90, 380); v1.copy(subj.v); if (v1.lengthSq() < 100) v1.set(-Math.sin(subj.yaw), 0, -Math.cos(subj.yaw)); v1.normalize().transformDirection(cam.matrixWorldInverse).negate(); v1.x = cl(v1.x, -.35, .35); v1.y = cl(v1.y, -.3, .3); v1.z = 1; u.uDir.value.lerp(v1.normalize(), cut ? 1 : ease(8, dt)); var w = innerWidth, h = innerHeight; u.uPx.value.set(5.5 / w, 5.5 / h);
  }

  /* ---------- names ---------- */
  var box = null, css = null, sizeW = 0, sizeH = 0;
  function screen0() {
    css = document.createElement('style'); css.textContent = '#rvNames{position:fixed;left:0;top:0;width:0;height:0;z-index:4;pointer-events:none}' +
      '#rvNames div{position:absolute;left:0;top:0;white-space:nowrap;opacity:0;transition:opacity .16s linear;will-change:transform,opacity;contain:layout style;font:800 14px/1 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#fff;padding:5px 9px 5px 7px;border-radius:12px;background:rgba(12,14,30,.58);display:flex;align-items:center;gap:6px}' +
      '#rvNames i{width:9px;height:9px;border-radius:50%;background:var(--c);box-shadow:0 0 0 1.5px rgba(255,255,255,.85);flex:none}' +
      '#rvNames .me{font-size:17px;padding:7px 13px 7px 10px;border-radius:16px;background:rgba(12,14,30,.78);box-shadow:0 0 0 2.5px var(--c)}#rvNames .me i{width:11px;height:11px}#rvNames .me:after{content:"";position:absolute;left:50%;bottom:-11px;margin-left:-8px;border:8px solid transparent;border-bottom:0;border-top-color:var(--c)}' +
      '@media (min-height:600px){#rvNames div{font-size:16px}#rvNames .me{font-size:20px}}';
    document.head.appendChild(css); box = document.createElement('div'); box.id = 'rvNames'; box.setAttribute('aria-hidden', 'true'); document.body.appendChild(box);
  }
  function label(e, r) { /* made once; his size is measured once, not in every picture */
    var n = String(r.name === undefined || r.name === null ? '' : r.name).slice(0, 14), who = watch === e.id; if (e.lab && e.name === n && e.lwho === who && e.lsize === sizeH) return; e.name = n; e.lwho = who; e.lsize = sizeH;
    if (!e.lab) { e.lab = document.createElement('div'); e.lab.appendChild(document.createElement('i')); e.lab.appendChild(document.createElement('span')); box.appendChild(e.lab); }
    e.lab.style.setProperty('--c', '#' + ('00000' + colorOf(e.color).toString(16)).slice(-6)); e.lab.lastChild.textContent = n; e.lab.className = who ? 'me' : ''; e.lw = e.lab.offsetWidth; e.lh = e.lab.offsetHeight + (who ? 11 : 0);
  }
  function behind(p) { var n = C.eye.distanceTo(p) - 30; return hits(C.eye, p, n) < n; } /* is a ramp between the camera and this point? */
  var put = new Float32Array((NAMES + 1) * 4), hud = [], hudAt = 0;
  function onHud(l, t, r, b) { /* place, free places, buttons, cheers: no name goes under them */
    var now = performance.now(); if (now - hudAt > 250) { hudAt = now; hud = [].map.call(document.querySelectorAll('.rc-pos,.rc-free,.rc-x,.rw-bar,.rw-who,.rw-cheers,.rw-c'), function (q) { return q.getBoundingClientRect(); }).filter(function (q) { return q.width > 0; }); }
    for (var i = 0; i < hud.length; i++) if (l - 4 < hud[i].right && r + 4 > hud[i].left && t - 4 < hud[i].bottom && b + 4 > hud[i].top) return true; return false;
  }
  function names(cam) {
    var W = sizeW, H = sizeH, n = 0, i, k, e, len = order.length; v1.copy(subj.p); v1.y += CHEST; v1.project(cam); var mx = (v1.x * .5 + .5) * W, my = (.5 - v1.y * .5) * H, half = H * .13; put[0] = mx - half * .8; put[1] = my - half * (watch ? .2 : 1.1); put[2] = mx + half * .8; put[3] = my + half; n = 1; /* nobody's name covers your own skater */
    if (len) { turn = (turn + 1) % len; e = order[turn]; if (e.lon || e.d < 1700) { v3.copy(e.p); v3.y += 40; e.hid = behind(v3); } }
    for (i = -1; i < len; i++) { /* the watched one first, then from near to far */
      e = i < 0 ? (watch !== null ? riders.get(watch) : null) : order[i]; if (!e || !e.lab || (i >= 0 && e.id === watch)) continue; var who = i < 0, show = who || (n <= NAMES && e.show && !e.hid && e.d < (e.lon ? 1750 : 1550) && e.d > 120 && e.fade > .25);
      if (show) { v1.copy(e.p).addScaledVector(e.up, 46); v1.y += HEAD + (who ? 10 : 0) + e.d * .012; v1.project(cam); show = v1.z < 1; if (show) {
        var x = (v1.x * .5 + .5) * W, y = (.5 - v1.y * .5) * H - (who ? 6 : 4), w = e.lw, h = e.lh, s = who ? 1 : 1 - .14 * soft((e.d - 500) / 1000); w *= s; h *= s; var l = x - w / 2, t = y - h, m = e.lon ? 3 : 12; if (who) { l = cl(l, 6, W - w - 6); t = cl(t, 6, H - h - 6); } else if (t < 6 && t > -46) t = 6; show = l > 4 && l + w < W - 4 && t > 4 && t + h < H - 4;
        for (k = who ? n : 0; show && k < n; k++) if (l - m < put[k * 4 + 2] && l + w + m > put[k * 4] && t - m < put[k * 4 + 3] && t + h + m > put[k * 4 + 1]) show = false;
        if (show && onHud(l, t, l + w, t + h)) show = false;
        e.sx = l; e.sy = t; e.lab.style.transform = 'translate3d(' + l.toFixed(1) + 'px,' + t.toFixed(1) + 'px,0) scale(' + s.toFixed(3) + ')'; e.lab.style.transformOrigin = '0 0'; if (show) { k = n * 4; put[k] = l; put[k + 1] = t; put[k + 2] = l + w; put[k + 3] = t + h; n++; }
      } }
      if (show !== e.lon) { e.lon = show; e.lab.style.transitionDuration = show ? '.16s' : '.04s'; /* gone at once when another name needs the place: two names never lie on top of each other */ e.lab.style.opacity = show ? 1 : 0; }
    }
  }

  /* ---------- one picture ---------- */
  function through(e, cam, dt) { /* how solid he may be: whoever hides you or your way turns see-through */
    var dx = e.p.x - subj.p.x, dy = e.p.y - subj.p.y, dz = e.p.z - subj.p.z, d = Math.sqrt(dx * dx + dy * dy + dz * dz), a = 1, D = C.eye.distanceTo(subj.p); v1.copy(e.p); v1.y += CHEST; v2.copy(subj.p); v2.y += CHEST; v3.copy(v2).sub(C.eye).normalize(); v1.sub(C.eye); var z = v1.dot(v3), side = Math.sqrt(Math.max(0, v1.lengthSq() - z * z));
    a = Math.min(a, soft((v1.length() - 90) / 190)); /* close to the lens */
    a = Math.min(a, .9 * soft((d - 34) / 120) + .1 * soft((d - 34) / 30)); /* in the same place as you: at the start everybody is */
    if (z < D + 60) a = Math.min(a, .1 + .9 * soft((side - 46) / 90)); /* between the camera and you */
    if (d < 1300) { var f = -dx * Math.sin(subj.yaw) - dz * Math.cos(subj.yaw), s = Math.abs(dx * Math.cos(subj.yaw) - dz * Math.sin(subj.yaw)); if (f > 0) a = Math.min(a, 1 - .66 * (1 - soft((s - 50 - f * .05) / (70 + f * .06))) * (1 - soft((d - 750) / 550))); } /* right in front of you */
    e.fade = e.new ? a : e.fade + (a - e.fade) * ease(9, dt);
  }
  function hook(cam, now, dt) {
    try { picture(cam, now, dt); oops = 0; } catch (x) { if (oops++ < 3) console.error('RaceView', x); if (oops > 60) RaceView.off(); }
  }
  function picture(cam, now, dt) {
    var G = g(), sc = window.__ctx.scene, time = now / 1000, i, k, e, r; if (group.parent !== sc) sc.add(group); group.visible = true; window.__film = true; frameNo++; stamp++; dt = cl(dt, 0, .1); if (now - lastNow > 400) cut = true; lastNow = now;
    if (window.Hero && Hero.off) Hero.off(); if (sizeW !== innerWidth || sizeH !== innerHeight) { sizeW = window.__appW ? __appW() : innerWidth; sizeH = window.__appH ? __appH() : innerHeight; }
    /* everybody's place */
    var list = opt.riders ? opt.riders() || [] : [];
    for (i = 0; i < list.length; i++) { r = list[i]; if (!r || r.id === undefined || (opt.id !== undefined && r.id === opt.id)) continue; e = riders.get(r.id); if (!e) { if (riders.size >= MAX) continue; e = newcomer(r); } e.seen = stamp; if (e.color !== r.color || e.asked !== asks(r) || (e.asked && !e.who && room(e.asked))) { /* also when somebody has left and there is room for his character now */ e.color = r.color; e.asked = asks(r); e.who = ''; e.who = room(e.asked); e.sk.root.removeFromParent(); e.sk.dispose(); e.sk = skater(r.color, r.id, e.who); e.wear = null; e.name = null; if (far) for (k = 0; k < MAX; k++) if (far.who[k] === e) far.who[k] = null; }
      e.show = r.alive !== false && isFinite(r.x) && isFinite(r.y) && isFinite(r.z) && r.x !== null; e.new = false; if (e.show) glide(e, r, dt); else e.fresh = true; if (!e.sk.bared && dress(e.sk)) { clothes(e, e.sk); } label(e, r); }
    for (i = order.length - 1; i >= 0; i--) if (order[i].seen !== stamp) gone(order[i]);
    /* whom the camera follows */
    var w = watch !== null ? riders.get(watch) : null, mine = !w || !w.show, p; if (w && !w.show && C.w === w) { mine = false; } /* his line is quiet for a moment: stay where he was */ between(cam);
    if (mine) { p = me3; if (p.distanceTo(lastMe) > 200 + G.vel.length() * dt * 2.5 || C.w) cut = true; subj.p.copy(p); subj.yaw = G.state().yaw; subj.v.copy(G.vel); subj.speed = G.vel.length(); C.w = null; } else { if (C.w !== w || w.new) cut = true; C.w = w; subj.p.copy(w.p); subj.yaw = w.yaw; subj.v.copy(w.v); subj.speed = w.speed; } lastMe.copy(me3);
    shoot(cam, dt);
    /* you */
    if (dress(own)) { own.root.visible = mine; if (mine) { var st = subj.yaw, rate = dt > 0 && !cut ? wrap(st - own.yw) / dt : 0; own.yw = st; if (cut) own.lt = -1; see(own, soft((C.eye.distanceTo(subj.p) - 60) / 70)); own.turn += cl(rate, -4, 4) * .8 * ease(5, dt); own.ride(subj.p.x, subj.p.y, subj.p.z, st, time, null);
      var hv = Math.hypot(subj.v.x, subj.v.z), slip = hv > 150 ? cl(wrap(st - Math.atan2(-subj.v.x, -subj.v.z)), -.9, .9) * .55 : 0; own.slip = cut ? slip : (own.slip || 0) + (slip - (own.slip || 0)) * ease(14, dt); own.root.quaternion.premultiply(q1.setFromAxisAngle(own.up, own.slip)); /* the board turns with the finger at once, not only when the ride does */ } }
    /* the others: from near to far */
    for (i = 0; i < order.length; i++) { e = order[i]; e.d = e.show ? e.p.distanceTo(C.eye) : 1e9; } for (i = 1; i < order.length; i++) { e = order[i]; for (k = i - 1; k >= 0 && order[k].d > e.d; k--) order[k + 1] = order[k]; order[k + 1] = e; }
    if (far) { far.n = far.sn = 0; } var whole = 0;
    for (i = 0; i < order.length; i++) {
      e = order[i]; var S = e.sk; if (!e.show || !S.bared) { S.root.visible = false; e.near = false; continue; } v1.copy(e.p).applyMatrix4(cam.matrixWorldInverse); var back = v1.z > 160; if (e === C.w) { e.fade = 1; e.new = false; } else through(e, cam, dt);
      var near = e === C.w || !far || !far.ready || (whole < WHOLE + (e.near ? 1 : 0) + (e.fade < .97 ? 4 : 0) && e.d < (e.near ? 1500 : 1300) * (e.who ? 2 : 1) && !back); if (near && !back) whole++; e.near = near;
      if (near) { S.root.visible = e.fade > .02; if (e.new) S.lt = -1; see(S, e.fade); S.turn += e.turn * .8 * ease(5, dt); S.ride(e.p.x, e.p.y, e.p.z, e.yaw, time, null); e.up.copy(S.up); } else { S.root.visible = false; ground(e, dt); if (!back && e.fade > .03) crowdAdd(e); }
    }
    if (far) crowdEnd(); else if (own.bared && frameNo > 3 && !opt.look) { var t = skaterForCrowd(); if (t) crowd(t); }
    hurry(cam, dt); names(cam); cut = false; stats.whole = whole; stats.far = far ? far.n : 0;
  }
  var stats = { whole: 0, far: 0 }, model = null;
  function skaterForCrowd() { if (!model) model = skater(0, 'x'); if (!dress(model)) return null; var m = model; m.root.visible = false; return m; }

  /* ---------- on and off ---------- */
  function guard() { /* another screen may borrow the camera (window.__camHook) for a moment. Then this one steps aside, and comes back when the camera is free */
    if (!on) return; requestAnimationFrame(guard); var h = window.__camHook; if (h === hook) return; if (!h) { window.__camHook = hook; cut = true; return; } if (group) group.visible = false; order.forEach(function (e) { if (e.lon) { e.lon = false; e.lab.style.opacity = 0; } });
  }
  function newTrack() { cut = true; C.idx = -1; riders.forEach(function (e) { e.fresh = true; e.idx = -1; if (e.gn) e.gn.copy(Y); }); if (far && window.__compile) window.__compile(far.b).catch(function () {}); }
  var RaceView = window.RaceView = {
    on: function (o) {
      o = o || {}; if (on && opt.look && !o.look) RaceView.off(); /* the race takes over from the normal game */ if (on) { var c = opt.color; opt = Object.assign({}, opt, o); if (opt.color !== c || (own.wants || '') !== (window.__who || '')) { own.root.removeFromParent(); own.dispose(); own = myself(); } return; }
      if (!window.Skater || !window.__g || !window.__ctx) return; on = true; opt = Object.assign({}, o); watch = null; cut = true; oops = 0; frameNo = 0; C.w = null; filmWas = !!window.__film; group = flag(new T.Group()); group.name = 'family race'; window.__ctx.scene.add(group);
      if (opt.look) { own = Skater.make(opt.look); own.keep = true; own.root.visible = false; group.add(own.root); own.bared = false; own.solid = null; } else own = myself(); own.yw = 0; screen0(); lines(); stepWas = window.__onStep || null; window.__onStep = onStep; step.copy(g().pos); addEventListener('skysurf:map', newTrack); window.__film = true; window.__camHook = hook; requestAnimationFrame(guard);
    },
    off: function () {
      if (!on) return; on = false; removeEventListener('skysurf:map', newTrack); if (window.__camHook === hook) window.__camHook = null; window.__film = filmWas; if (window.__onStep === onStep) window.__onStep = stepWas; stepWas = null;
      order.slice().forEach(gone); order.length = 0; riders.clear(); [own, model].forEach(function (S) { if (S) { S.root.removeFromParent(); S.dispose(); } }); own = model = null;
      if (far) { far.b.geometry.dispose(); far.b.material.dispose(); far.b.dispose(); far.s.geometry.dispose(); far.s.material.dispose(); far.s.dispose(); far = null; } if (rush) { rush.geometry.dispose(); rush.material.dispose(); rush = null; }
      if (group) group.removeFromParent(); group = null; if (box) box.remove(); if (css) css.remove(); box = css = null; watch = null; opt = null; C.w = null;
    },
    follow: function (id) { if (id === undefined) id = null; if (id !== watch) cut = true; watch = id; },
    following: function () { return watch; }, running: function () { return on; }, solo: function () { return on && !!opt.look; },
    stats: function () { return { whole: stats.whole, far: stats.far, riders: riders.size, room: C.room, lift: C.lift, slope: C.slope, eye: C.eye.toArray(), pitch: C.pitch, names: order.filter(function (e) { return e.lon; }).map(function (e) { return e.name; }) }; }
  };
})();
