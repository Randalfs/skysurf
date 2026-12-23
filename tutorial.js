/* LEARN TO SURF: a playable tutorial in the Halfpipe. Watch a slow-motion demo, then try it.
   One rule for everything: keep the yellow dot (where you look) inside the ring (where to look).
   Facts behind the lessons, measured with the real physics: halfway up the wall and looking straight down the
   track is the fastest line (about 2700 u/s after 11 s); sinking to the bottom gives about 1250; zigzags 850-1350.
   Demo tracks live in tutorial_data.js; rebuild them with Tutorial._record() if the Halfpipe or the physics change. */
(function () {
  'use strict';
  var html = document.documentElement, MAP_ID = 'pipe', T = window.THREE, g, ctx, path, W, ANG, WX;
  function $(id) { return document.getElementById(id); }
  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { return null; } }
  function cl(x, a, b) { return x < a ? a : x > b ? b : x; }
  function wrap(a) { return Math.atan2(Math.sin(a), Math.cos(a)); }
  function touch() { return html.classList.contains('touch'); }
  function sfx(n, v) { try { if (window.SkySfx) SkySfx.play(n, v || .6); } catch (e) {} }
  function bind() { g = window.__g; ctx = window.__ctx; if (!g || !ctx) return false; path = g.path; W = g.W; ANG = g.ANG; WX = W * Math.cos(ANG); return true; }

  /* ---------- where am I on the track ---------- */
  function near(p, i0) { var bi = i0, bd = 1e18, a = Math.max(0, i0 - 6), b = Math.min(path.length - 1, i0 + 12), i, q, d; for (i = a; i <= b; i++) { q = path[i].p; d = (q[0] - p.x) * (q[0] - p.x) + (q[2] - p.z) * (q[2] - p.z); if (d < bd) { bd = d; bi = i; } } return bi; }
  function where(p, i) { var q = path[i], dx = p.x - q.p[0], dz = p.z - q.p[2], lat = dx * q.r[0] + dz * q.r[2], h = p.y - q.p[1]; return { i: i, lat: lat, f: Math.abs(lat) / WX, side: lat < 0 ? -1 : 1, h: h, gap: h - Math.abs(lat) * Math.tan(ANG) - 16, hd: -q.th }; }
  function wall(i, s, f) { i = cl(i, 0, path.length - 1); var q = path[i], l = s * WX * f; return [q.p[0] + q.r[0] * l, q.p[1] + W * Math.sin(ANG) * f, q.p[2] + q.r[2] * l]; }
  function yawTo(p, x, z) { return Math.atan2(-(x - p.x), -(z - p.z)); }
  function rideAim(p, L, v, side) { var a = cl(Math.round(v * .6 / 170), 5, 14), q = wall(L.i + a, side, .45); return yawTo(p, q[0], q[2]); }

  /* the wall we are teaching on; only changes once the player has clearly settled on the other one */
  function keepSide(S, L, o, dt) { if (!S.side) S.side = o.s; S.sw = L.side !== S.side && L.f > .28 ? (S.sw || 0) + dt : 0; if (S.sw > .9) { S.side = L.side; S.sw = 0; } return S.side; }

  /* ---------- lessons. update(S, L, v, p, dt): S = lesson memory; returns the direction to look ---------- */
  var HOOPS = [];
  var LESSONS = [
    { id: 'ride', t: 'STAY ON THE WALL', demo: 'You go where you look. Look down the track and the wall holds you up.', play: 'Keep the dot inside the ring.', i: 14, s: -1, f: .42, v: 750, ts: .8, need: 3.5,
      up: function (S, L, v, p, dt) { keepSide(S, L, this, dt); S.good = L.f > .16 && L.f < .85 && S.err < .24; if (v < 380) S.fail = 'You slowed down too much. Again!'; return rideAim(p, L, v, S.side); } },
    { id: 'speed', t: 'GET FASTER', demo: 'Halfway up the wall is the fast line. Sink to the bottom and you lose your speed.', play: 'Stay on the glowing line until you reach 1,500.', i: 14, s: 1, f: .42, v: 800, ts: 1, goal: 1500,
      up: function (S, L, v, p, dt) { keepSide(S, L, this, dt); S.good = L.f > .16 && L.f < .85 && S.err < .24; if (v < 520) S.fail = 'You lost your speed. Stay halfway up'; S.prog = cl((v - 800) / 700, 0, 1); S.done = v >= 1500; return rideAim(p, L, v, S.side); } },
    { id: 'jump', t: 'JUMP TO THE OTHER WALL', demo: 'Look into the wall to climb, look across to fly, and look straight before you land.', play: 'Follow the ring: into the wall, across, straight.', i: 20, s: -1, f: .42, v: 1150, ts: .6, steps: ['Into the wall', 'Look across', 'Straight to land'],
      up: function (S, L, v, p, dt) {
        var hd = rideAim(p, L, v, -1); S.t = (S.t || 0) + dt; if (S.ph === undefined) { S.ph = -1; S.air = 0; }
        if (S.ph === -1 && S.t > .45) { S.ph = 0; S.up = 0; }
        if (S.ph === 0) { S.up += dt; if (S.up > 1.15 || L.f > .72 || (S.up > .55 && S.err < .15)) S.ph = 1; }
        if (S.ph === 1 && (L.side > 0 && L.f > .05)) S.ph = 2;
        if (L.gap > 60 && S.ph >= 1) S.air += dt;
        if (S.ph >= 1 && L.side > 0 && L.gap < 40 && S.air > .3) { S.done = true; S.clean = S.err < .35; }
        if (S.ph >= 1 && S.t > 5.5) S.fail = 'Look further across, so you leave the wall';
        S.step = S.ph; S.good = S.err < .26;
        return S.ph === 0 ? hd + .30 : S.ph === 1 ? path[L.i].th * -1 - .66 : S.ph === 2 ? rideAim(p, L, v, 1) : hd;
      } },
    { id: 'air', t: 'STEER IN THE AIR', demo: 'In the air you still go where you look. Turn slowly and smoothly.', play: 'Fly through both hoops.', i: 60, s: -1, f: .20, v: 1000, lift: 1700, ts: .6, hoops: true,
      up: function (S, L, v, p, dt) {
        S.n = S.n || 0; S.hit = S.hit || 0; S.good = S.err < .26; var h = HOOPS[S.n];
        if (h) { var q = path[h.i], a = (p.x - h.p[0]) * q.f[0] + (p.z - h.p[2]) * q.f[2]; if (a >= 0) { var ok = Math.hypot(p.x - h.p[0], p.y - h.p[1], p.z - h.p[2]) < 440; h.st = ok ? 1 : -1; if (ok) { S.hit++; S.ping = true; } S.n++; h = HOOPS[S.n]; } }
        S.prog = S.hit / 2; if (!h && S.n >= 2) { if (S.hit === 2 || (tries && S.hit)) { if (L.gap < 40 || S.late > .5) S.done = true; S.late = (S.late || 0) + dt; } else S.fail = 'So close. Turn towards the hoop a bit earlier'; }
        return h ? yawTo(p, h.p[0], h.p[2]) : rideAim(p, L, v, L.side);
      } }
  ];
  function makeHoops() { /* on the path of a gentle right-then-left curve from the lesson's start */
    var o = LESSONS[3], q = path[o.i], y = q.p[1] + W * Math.sin(ANG) * o.f + 24 + o.lift, x = q.p[0] + q.r[0] * o.s * WX * o.f, z = q.p[2] + q.r[2] * o.s * WX * o.f, yaw = -q.th, vy = 0, t = 0, dt = 1 / 128; HOOPS = [];
    while (HOOPS.length < 2) { yaw += (t < .55 ? -.55 : t < 1.6 ? .55 : 0) * dt; x -= Math.sin(yaw) * o.v * dt; z -= Math.cos(yaw) * o.v * dt; vy -= 800 * dt; y += vy * dt; t += dt; if ((HOOPS.length === 0 && t >= .80) || (HOOPS.length === 1 && t >= 1.55)) HOOPS.push({ p: [x, y, z], i: near({ x: x, z: z }, o.i + 5), st: 0 }); }
  }
  function begin(o) { g.restartRun(); g.spawnAt(o.i, o.s, { t: o.f }, o.v); if (o.lift) g.pos.y += o.lift; g.sync(); HOOPS.forEach(function (h) { h.st = 0; }); }

  /* ---------- offline: run a lesson with a virtual player (records demos, and tests that beginners can pass) ---------- */
  function sim(k, who) {
    who = Object.assign({ lag: 0, rate: 2.4, noise: 0, gain: 9, T: 9 }, who || {}); if (!bind()) return null; if (!HOOPS.length) makeHoops();
    var o = LESSONS[k], S = { err: 0 }, DT = 1 / 128, hist = [], out = [], i, n, yaw, seed = who.seed || 1, nz = 0, held = 0, bad = false, top = 0, c; begin(o); yaw = g.state().yaw; i = o.i; for (c in g.K) g.K[c] = false;
    function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647 - .5; }
    for (n = 0; n < who.T * 128; n++) {
      i = near(g.pos, i); var L = where(g.pos, i), v = Math.hypot(g.vel.x, g.vel.z), aim = who.fn ? who.fn(L, n * DT) : o.up(S, L, v, g.pos, DT); if (who.fn) o.up({ err: 0 }, L, v, g.pos, 0);
      hist.push(aim); var a = hist[Math.max(0, hist.length - 1 - Math.round(who.lag * 128))]; if (n % 32 === 0) nz = rnd() * 2 * who.noise; S.err = Math.abs(wrap(aim - yaw)); yaw += cl(wrap(a + nz - yaw) * who.gain * DT, -who.rate * DT, who.rate * DT); g.setYaw(yaw);
      var x0 = g.pos.x, y0 = g.pos.y; g.tick(DT); top = Math.max(top, v); if (Math.hypot(g.pos.x - x0, g.pos.y - y0) > 250) { bad = true; break; }
      if (o.need) { held = S.good ? held + DT : Math.max(0, held - DT * .5); if (held >= o.need) S.done = true; }
      if (n % 6 === 0) { var st = g.state(); out.push([Math.round(g.pos.x), Math.round(g.pos.y), Math.round(g.pos.z), Math.round(yaw * 200) / 200, Math.round(v), L.gap < 45 ? L.side : 0, i, S.step === undefined ? -1 : S.step]); }
      if ((S.done || S.fail) && !who.keep) break;
      if (who.keep && S.done && !S.end) S.end = n; if (S.end && n > S.end + who.keep * 128) break;
    }
    return { ok: !!S.done && !bad, fell: bad, fail: S.fail || '', t: +(n / 128).toFixed(2), top: Math.round(top), out: out };
  }
  function record() {
    var r = {}, z = function (L, t) { return L.hd + (L.side < 0 ? -1 : 1) * .25; }; bind(); makeHoops();
    r.ride = sim(0, { T: 5, keep: 9, gain: 14, fn: function (L, t) { return rideAim(g.pos, L, Math.hypot(g.vel.x, g.vel.z), -1) + .24 * Math.sin(t * 2.6); } }).out; r.speed = sim(1, { T: 6.5, keep: 9 }).out; r.slow = sim(1, { T: 6.5, keep: 9, fn: z, gain: 60, rate: 2.2 }).out; r.jump = sim(2, { T: 6, keep: .9 }).out; r.air = sim(3, { T: 5, keep: .8 }).out; return r;
  }

  /* ---------- 3D: penguin, glowing line, hoops ---------- */
  var grp = null, birds = [], lines = [], hoopM = [], lineTex = null;
  function own(o) { o.traverse(function (m) { m.userData.noClear = 1; m.userData.tcl = 1; m.userData.noBatch = 1; m.frustumCulled = false; }); return o; }
  function bird(col, sc) {
    var B = new T.SphereGeometry(1, 24, 18), C = new T.ConeGeometry(1, 1, 16), M = function (c) { return new T.MeshBasicMaterial({ color: c, fog: false }); }, cc = new T.Color(col);
    var back = M(0x1b2136), belly = M(0xf2f5fb), or = M(0xff9a1e), eye = M(0xffffff), pu = M(0x07080c), sf = M(cc), root = new T.Group(), b = new T.Group(); root.add(b); b.scale.setScalar(sc);
    function m(ge, mt, x, y, z, a, d, e, p) { var o = new T.Mesh(ge, mt); o.position.set(x, y, z); o.scale.set(a, d, e); (p || b).add(o); return o; }
    m(B, back, 0, 0, 0, 12, 9.4, 24); m(B, belly, 0, -2.6, -2, 11.2, 7.9, 22.6); m(B, back, 0, 7, -25, 8.6, 8.2, 9); m(B, belly, -3.3, 6, -29, 4.6, 4.9, 4.6); m(B, belly, 3.3, 6, -29, 4.6, 4.9, 4.6);
    m(C, or, 0, 5, -35.5, 2.7, 8, 2.1).rotation.x = -Math.PI / 2; [-1, 1].forEach(function (s) { m(B, eye, s * 3.7, 8.6, -31.4, 2, 2.3, 1.9); m(B, pu, s * 4, 8.7, -32.8, 1.15, 1.35, .9); m(B, or, s * 5, -4.6, 22, 3.6, 1.2, 7).rotation.y = -s * .28; });
    var tor = new T.Mesh(new T.TorusGeometry(7.8, 2.6, 10, 28), sf); tor.position.set(0, 3.4, -18.5); tor.rotation.x = -.45; b.add(tor);
    var fl = [-1, 1].map(function (s) { var h = new T.Group(); h.position.set(s * 9.6, 0, -9); b.add(h); m(B, back, s * 9, 0, 4, 11.5, 1.6, 5, h).rotation.y = -s * .45; return h; });
    var tail = new T.Mesh(new T.PlaneGeometry(6, 58, 1, 12), new T.MeshBasicMaterial({ color: cc, side: T.DoubleSide, fog: false })); tail.geometry.rotateX(-Math.PI / 2); tail.geometry.translate(0, 9, 12); b.add(tail);
    var base = tail.geometry.attributes.position.array.slice(); own(root); grp.add(root);
    return { root: root, pose: function (P, tm) { root.position.copy(P.pos).addScaledVector(P.up, 6 * sc - 8); root.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(P.r, P.up, P.f.clone().negate())); var a = P.air; fl[0].rotation.z = -(.1 + .5 * a) - (.08 + .28 * a) * Math.sin(tm * 9); fl[1].rotation.z = -fl[0].rotation.z; b.rotation.z = .05 * Math.sin(tm * 5); var A = tail.geometry.attributes.position, i, z; for (i = 0; i < A.count; i++) { z = (base[i * 3 + 2] + 17) / 58; A.array[i * 3] = base[i * 3] + Math.sin(z * 7 - tm * 13) * 6 * z; A.array[i * 3 + 1] = base[i * 3 + 1] + Math.sin(z * 5 - tm * 10) * 5 * z; } A.needsUpdate = true; } };
  }
  function ribbon(P, N, w) { /* arrows running along the way to go */
    var n = P.length, pos = [], uv = [], ix = [], i, d = 0, tan = new T.Vector3(), sd = new T.Vector3();
    for (i = 0; i < n; i++) { tan.copy(P[Math.min(n - 1, i + 1)]).sub(P[Math.max(0, i - 1)]).normalize(); sd.crossVectors(tan, N[i]).normalize().multiplyScalar(w / 2); if (i) d += P[i].distanceTo(P[i - 1]); pos.push(P[i].x - sd.x, P[i].y - sd.y, P[i].z - sd.z, P[i].x + sd.x, P[i].y + sd.y, P[i].z + sd.z); uv.push(d / (w * 1.5), 0, d / (w * 1.5), 1); if (i) { var k = i * 2; ix.push(k - 2, k - 1, k, k - 1, k + 1, k); } }
    var ge = new T.BufferGeometry(); ge.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); ge.setAttribute('uv', new T.Float32BufferAttribute(uv, 2)); ge.setIndex(ix);
    var m = new T.Mesh(ge, new T.MeshBasicMaterial({ map: lineTex, transparent: true, depthWrite: false, side: T.DoubleSide, fog: false, color: 0x9dfcff })); m.renderOrder = 5; own(m); grp.add(m); lines.push(m); return m;
  }
  function wallNormal(i, s) { var q = path[i], a = Math.sin(ANG), c = Math.cos(ANG); return new T.Vector3(-s * q.r[0] * a, c, -s * q.r[2] * a); }
  function wallLine(i0, i1, s) { var P = [], N = [], i, n, q; for (i = i0; i <= i1; i++) { n = wallNormal(i, s); q = wall(i, s, .45); P.push(new T.Vector3(q[0], q[1], q[2]).addScaledVector(n, 7)); N.push(n); } return ribbon(P, N, 70); }
  function trackLine(D) { var P = [], N = [], k; for (k = 0; k < D.length; k++) { var n = normalAt(D, k); P.push(new T.Vector3(D[k][0], D[k][1], D[k][2]).addScaledVector(n, -9)); N.push(n); } return ribbon(P, N, 70); }
  function normalAt(D, x) { var n = new T.Vector3(), k; for (k = -4; k <= 4; k++) { var d = D[cl(Math.round(x) + k, 0, D.length - 1)]; n.add(d[5] ? wallNormal(d[6], d[5]) : new T.Vector3(0, 1, 0)); } return n.normalize(); }
  function clearLines() { lines.forEach(function (m) { grp.remove(m); m.geometry.dispose(); m.material.dispose(); }); lines = []; }
  function build3D() {
    grp = new T.Group(); own(grp); ctx.scene.add(grp);
    var c = document.createElement('canvas'); c.width = 128; c.height = 96; var x = c.getContext('2d'); x.fillStyle = 'rgba(255,255,255,.30)'; x.fillRect(0, 6, 128, 84); x.fillStyle = 'rgba(255,255,255,.95)'; x.fillRect(0, 2, 128, 7); x.fillRect(0, 87, 128, 7); x.lineWidth = 17; x.lineJoin = 'round'; x.strokeStyle = '#fff'; x.beginPath(); x.moveTo(42, 24); x.lineTo(76, 48); x.lineTo(42, 72); x.stroke();
    lineTex = new T.CanvasTexture(c); lineTex.wrapS = T.RepeatWrapping; lineTex.anisotropy = 4; lineTex.colorSpace = T.SRGBColorSpace;
    birds = [bird(0xffc21e, 3.1), bird(0xff3c5a, 3.1)]; makeHoops();
    HOOPS.forEach(function (h) { var m = new T.Mesh(new T.TorusGeometry(340, 20, 14, 56), new T.MeshBasicMaterial({ color: 0xffe45e, fog: false })), q = path[h.i]; m.position.set(h.p[0], h.p[1], h.p[2]); m.rotation.y = -q.th; own(m); grp.add(m); hoopM.push(m); });
    show3D(false);
  }
  function show3D(b1, b2, hoops) { birds[0].root.visible = !!b1; birds[1].root.visible = !!b2; hoopM.forEach(function (m) { m.visible = !!hoops; }); }
  function dispose3D() { if (!grp) return; clearLines(); ctx.scene.remove(grp); grp.traverse(function (o) { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); lineTex.dispose(); grp = null; birds = []; hoopM = []; }
  function sample(D, t) { /* demo track at time t: position, direction, surface up */
    var x = cl(t * 128 / 6, 0, D.length - 1.001), k = x | 0, f = x - k, at = function (j) { return D[cl(j, 0, D.length - 1)]; }, a = at(k - 1), b = at(k), c = at(k + 1), d = at(k + 2), cr = function (n) { return .5 * (2 * b[n] + (c[n] - a[n]) * f + (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n]) * f * f + (3 * b[n] - a[n] - 3 * c[n] + d[n]) * f * f * f); };
    var pos = new T.Vector3(cr(0), cr(1), cr(2)), i0 = at(k - 1), i1 = at(k + 3), fw = new T.Vector3(i1[0] - i0[0], i1[1] - i0[1], i1[2] - i0[2]).normalize(), up = normalAt(D, x), up2 = normalAt(D, x + 1).sub(up).multiplyScalar(f).add(up).normalize(); up2.addScaledVector(fw, -up2.dot(fw)).normalize();
    return { pos: pos, f: fw, up: up2, r: new T.Vector3().crossVectors(fw, up2).normalize(), yaw: b[3] + (c[3] - b[3]) * f, v: b[4] + (c[4] - b[4]) * f, air: b[5] ? 0 : 1, i: b[6], step: b[7], end: x >= D.length - 1.01 };
  }

  /* ---------- screen ---------- */
  var root, el = {}, state = 'off', cur = 0, tries = 0, wins = 0, S = null, t0 = 0, last = 0, raf = 0, idx = 0, held = 0, msgT = 0, topV = 0, demoT = 0, holdT = 0, after = null, camP = null, gOn = null, labs = [];
  function mk(tag, id, cls, h) { var e = document.createElement(tag); if (id) e.id = id; if (cls) e.className = cls; if (h) e.innerHTML = h; root.appendChild(e); return e; }
  function ui() {
    if (root) return; root = document.createElement('div'); root.id = 'tut'; document.body.appendChild(root);
    el.top = mk('div', 'tutTop', '', '<div class="n"></div><div class="t"></div><div class="s"></div><div id="tutBar"><i></i></div>'); el.tag = mk('div', 'tutTag'); el.line = mk('div', 'tutLine'); el.ring = mk('div', 'tutRing'); el.dot = mk('div', 'tutDot'); el.msg = mk('div', 'tutMsg'); el.steps = mk('div', 'tutSteps');
    el.hand = mk('div', 'tutHand'); labs = [mk('div', '', 'tut-lab good'), mk('div', '', 'tut-lab bad')]; el.skip = mk('button', 'tutSkip', 'tut-ui'); el.spot = mk('div', 'tutSpot'); el.tip = mk('div', 'tutTip'); el.card = mk('div', 'tutCard', 'tut-ui'); el.card.setAttribute('role', 'dialog');
    ['click', 'mousedown', 'pointerdown', 'touchstart'].forEach(function (n) { [el.card, el.skip].forEach(function (e) { e.addEventListener(n, function (ev) { ev.stopPropagation(); }); }); });
    el.skip.addEventListener('click', function () { skip(); });
    addEventListener('keydown', function (e) { if (state === 'off' || e.repeat) return; if (state === 'card') { if (e.code === 'Escape' && el.card._esc) { e.stopImmediatePropagation(); el.card._esc(); } return; } if (e.code === 'Enter') { e.stopImmediatePropagation(); e.preventDefault(); skip(); } else if (state === 'tips' && e.code === 'Space') { e.stopImmediatePropagation(); e.preventDefault(); nextTip(); } else if (/^Key[RTGVBFMJH]$|^Digit/.test(e.code)) e.stopImmediatePropagation(); }, true);
    addEventListener('pointerdown', function (e) { if (state === 'tips' && !(e.target.closest && e.target.closest('.tut-ui'))) { tipTap = performance.now(); } }, true); addEventListener('pointerup', function () { if (state === 'tips' && tipTap) { tipTap = 0; nextTip(); } }, true);
  }
  var tipTap = 0, tipK = 0;
  function cls(n) { ['tut-demo', 'tut-card', 'tut-tips'].forEach(function (c) { html.classList.toggle(c, c === n); }); }
  function hideAll() { [el.line, el.ring, el.dot, el.steps, el.hand, el.spot, el.tip, el.card, el.tag, labs[0], labs[1]].forEach(function (e) { e.style.display = 'none'; }); el.top.style.display = 'none'; $('tutBar').style.display = 'none'; el.msg.className = ''; el.skip.style.display = 'none'; root.classList.remove('try', 'tipsOn'); html.classList.remove('tut-nospd'); }
  function card(h, btns, esc) {
    state = 'card'; hideAll(); cls('tut-card'); root.classList.add('on'); window.__freeze = true; el.card.style.display = 'flex'; el.card._esc = esc || null;
    el.card.innerHTML = '<div class="c">' + h + '<div class="r">' + btns.map(function (b, i) { return '<button type="button" class="' + (b[2] ? 'go' : '') + '" data-b="' + i + '">' + b[0] + '</button>'; }).join('') + '</div></div>';
    el.card.querySelectorAll('button').forEach(function (b) { b.addEventListener('click', function () { btns[+b.dataset.b][1](); }); }); var go = el.card.querySelector('.go'); if (go && !touch()) go.focus();
  }
  function say(t, good, ms) { if (el.msg.textContent !== t) el.msg.textContent = t; el.msg.className = 'on' + (good ? ' good' : ''); msgT = performance.now() + (ms || 900); }
  function head(o, k, sub) { el.top.style.display = 'block'; el.top.querySelector('.n').textContent = 'LESSON ' + (k + 1) + ' OF 5'; el.top.querySelector('.t').textContent = o.t; el.top.querySelector('.s').textContent = sub; }
  function hand() { el.hand.innerHTML = '<u></u>' + (touch() ? '<svg viewBox="0 0 44 52"><path d="M16 50c-5-5-10-12-12-17-1-4 4-6 7-2l3 4V9a4 4 0 0 1 8 0v14l13 3c4 1 5 4 4 8l-3 16z" fill="#fff" stroke="#14162c" stroke-width="2.4" stroke-linejoin="round"/></svg><span>your finger</span>' : '<svg viewBox="0 0 44 52"><rect x="9" y="4" width="26" height="44" rx="13" fill="#fff" stroke="#14162c" stroke-width="2.4"/><path d="M22 4v16M9 22h26" stroke="#14162c" stroke-width="2.4"/></svg><span>your mouse</span>'); el.hand.style.display = 'block'; el.handI = el.hand.querySelector('svg'); }
  function stepsUI(o, k) { if (!o.steps) { el.steps.style.display = 'none'; return; } el.steps.style.display = 'flex'; if (el.steps._k !== k) { el.steps._k = k; el.steps.innerHTML = o.steps.map(function (s, i) { return '<div class="' + (i === k ? 'on' : '') + '"><b>' + (i + 1) + '</b>' + s + '</div>'; }).join(''); } }
  function project(v) { var p = v.clone().project(ctx.camera), w = innerWidth, h = innerHeight; return { x: (p.x * .5 + .5) * w, y: (-p.y * .5 + .5) * h, front: p.z < 1 }; }
  function put(e, x, y) { e.style.transform = 'translate(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px)'; }

  /* ---------- demo ---------- */
  function data(id) { return (window.TUT_DATA || {})[id] || []; }
  function demo(k) {
    cur = k; tries = 0; wins = 0; state = 'demo'; hideAll(); cls('tut-demo'); window.__freeze = true; window.__timeScale = 1; var o = LESSONS[k]; head(o, k, o.demo); el.tag.textContent = 'WATCH'; el.tag.style.display = 'block'; skipLabel(); hand(); el.steps._k = null;
    clearLines(); if (o.id === 'ride' || o.id === 'speed') wallLine(o.i, o.i + 60, o.s); else trackLine(data(o.id)); show3D(true, o.id === 'speed', o.hoops); HOOPS.forEach(function (h) { h.st = 0; }); demoT = 0; holdT = 0; camP = null;
  }
  var LEN = { ride: 3.6, speed: 6, jump: 99, air: 99 }, RATE = { ride: .75, speed: 1, jump: .55, air: .6 };
  function demoFrame(dt, tm) {
    var o = LESSONS[cur], D = data(o.id), P; demoT += dt * RATE[o.id]; P = sample(D, demoT); birds[0].pose(P, tm); var foc = P, two = o.id === 'speed';
    if (two) { var Q = sample(data('slow'), demoT); birds[1].pose(Q, tm); foc = { pos: Q.pos.clone().lerp(P.pos, .25), f: P.f, up: P.up, yaw: P.yaw, v: P.v, i: Q.i }; [[labs[0], P, 'Halfway up'], [labs[1], Q, 'At the bottom']].forEach(function (a) { var s = project(a[1].pos.clone().add(new T.Vector3(0, 110, 0))); a[0].style.display = s.front ? 'block' : 'none'; a[0].innerHTML = a[2] + '<b>' + Math.round(a[1].v).toLocaleString('en-US') + '</b>'; put(a[0], cl(s.x - a[0].offsetWidth / 2, 8, innerWidth - a[0].offsetWidth - 8), Math.max(el.top.getBoundingClientRect().bottom + 6, s.y - 34)); }); }
    var q = path[foc.i], f = new T.Vector3(q.f[0], 0, q.f[2]), back = two ? 560 : o.id === 'ride' ? 400 : 520, up = two ? 300 : o.id === 'ride' ? 180 : 280, mid = new T.Vector3(q.p[0], foc.pos.y, q.p[2]), want = foc.pos.clone().lerp(mid, o.id === 'ride' ? .25 : .45).addScaledVector(f, -back); want.y += up; var look = foc.pos.clone().addScaledVector(f, 420); look.y += 20;
    if (!camP) camP = { p: want.clone(), l: look.clone() }; var e = 1 - Math.exp(-dt * 7); camP.p.lerp(want, e); camP.l.lerp(look, e);
    var c = camP; window.__camHook = function (cam) { cam.position.copy(c.p); cam.up.set(0, 1, 0); cam.lookAt(c.l); cam.fov = 66; }; g.pos.copy(P.pos); g.vel.set(P.f.x * P.v, P.f.y * P.v, P.f.z * P.v); g.sync();
    if (el.handI) el.handI.style.transform = 'translateX(' + cl(-wrap(P.yaw + path[P.i].th) * 170, -58, 58).toFixed(1) + 'px)';
    if (o.steps) stepsUI(o, P.step); if (o.hoops) HOOPS.forEach(function (h) { if (!h.st && P.i >= h.i) { h.st = 1; sfx('checkpoint', .4); } });
    if (P.end || demoT > LEN[o.id]) { holdT += dt; if (holdT > (two ? 1.3 : .35)) play(cur); }
  }

  /* ---------- your turn ---------- */
  function play(k) {
    cur = k; state = 'try'; hideAll(); cls(null); root.classList.add('try'); window.__camHook = null; window.__freeze = false; var o = LESSONS[k]; head(o, k, o.play); el.tag.textContent = 'YOUR TURN'; el.tag.style.display = 'block'; skipLabel(); el.steps._k = null; show3D(false, false, o.hoops); if (o.id === 'ride' || o.id === 'speed') { clearLines(); wallLine(o.i - 4, o.i + 130, -1); wallLine(o.i - 4, o.i + 130, 1); }
    window.__timeScale = o.ts; spawn(); el.dot.style.display = 'block'; if (!o.steps) $('tutBar').style.display = 'block'; html.classList.toggle('tut-nospd', !!o.steps); if (!g.playing()) g.start(); say(touch() ? 'Drag left and right to look' : 'Move the mouse left and right to look', false, 1800);
  }
  function spawn() { var o = LESSONS[cur]; begin(o); S = { err: 0 }; idx = o.i; held = 0; t0 = 0; }
  function tryFrame(dt) {
    var o = LESSONS[cur], now = performance.now(), i1 = near(g.pos, idx), dts = dt * (window.__timeScale || 1), L, v = Math.hypot(g.vel.x, g.vel.z), yaw = g.state().yaw, aim, gone = Math.abs(g.state().curIdx - idx) > 25; t0 += dt; topV = Math.max(topV, v);
    if (S.over) { if (now > S.over) { if (S.win && after) { var a = after; after = null; a(); } else spawn(); } return; }
    if (gone) { tries++; lose('Off the track. Again!'); return; }
    idx = i1; L = where(g.pos, idx); aim = o.up(S, L, v, g.pos, dts); S.err = Math.abs(wrap(aim - yaw)); lines.forEach(function (m, j) { m.material.color.set(S.good ? 0x7dffb0 : 0x9dfcff); m.visible = lines.length < 2 || (j === 0) === ((S.side || L.side) < 0); });
    var H = innerHeight, k = H / 2 / Math.tan(ctx.camera.fov * Math.PI / 360), tol = .20, R = cl(tol * k, 30, 120), dx = -wrap(aim - yaw), sx = cl(Math.tan(cl(dx, -1.3, 1.3)) * k, -innerWidth / 2 + R + 12, innerWidth / 2 - R - 12), ok = S.err < .24; el.ring.style.display = 'block'; if (el.ring._r !== R) { el.ring._r = R; el.ring.style.width = el.ring.style.height = (R * 2) + 'px'; el.ring.style.margin = -R + 'px'; } put(el.ring, innerWidth / 2 + sx, H / 2); el.ring.className = ok ? 'ok' : '';
    if (!ok) { el.line.style.display = 'block'; el.line.style.width = Math.max(0, Math.abs(sx) - R) + 'px'; el.line.style.transform = sx < 0 ? 'rotate(180deg)' : 'none'; } else el.line.style.display = 'none';
    if (o.need) { held = S.good ? held + dts : Math.max(0, held - dts * .5); S.prog = held / o.need; if (held >= o.need) S.done = true; } if (S.prog !== undefined) $('tutBar').firstChild.style.width = (cl(S.prog, 0, 1) * 100).toFixed(0) + '%';
    if (o.steps) stepsUI(o, S.step); if (S.ping) { S.ping = false; sfx('checkpoint', .6); say('Hoop!', true, 600); }
    if (S.done) { win(); return; } if (S.fail) { tries++; lose(S.fail); return; }
    if (ok && el.msg.textContent === 'Move the dot into the ring') msgT = 0;
    if (now > msgT) { if (!o.steps && !o.hoops && L.f < .13) say('Too low. Look a little into the wall'); else if (!o.steps && !o.hoops && L.f > .86) say('Too high. Look a little to the middle'); else if (!ok && t0 > 1.5) say('Move the dot into the ring'); else el.msg.className = ''; }
    if (t0 > 26) { tries = 4; lose('That’s the idea. Let’s keep going'); }
  }
  function win() { wins++; sfx('checkpoint', .8); var twice = LESSONS[cur].id === 'jump' && wins < 2; say(twice ? 'Nice! Once more' : ['Great!', 'That’s fast!', 'Clean jump!', 'Perfect flying!'][cur], true, 1300); el.ring.style.display = el.line.style.display = 'none'; S.over = performance.now() + 1200; S.win = !twice; after = next; }
  function lose(t) { say(tries >= 4 ? 'That’s the idea. Let’s keep going' : t, false, 1300); el.ring.style.display = el.line.style.display = 'none'; S.over = performance.now() + 1250; S.win = tries >= 4; after = next; if (g.pos && tries < 4) window.__timeScale = LESSONS[cur].ts * (tries > 1 ? .8 : 1); }
  function next() { if (cur === 0) feel(); else if (cur < LESSONS.length - 1) demo(cur + 1); else tips(); }
  function skipLabel() { el.skip.style.display = 'block'; el.skip.innerHTML = state === 'demo' ? 'Skip demo' + (touch() ? '' : '<kbd>Enter</kbd>') : 'Skip lesson' + (touch() ? '' : '<kbd>Enter</kbd>'); }
  function skip() { if (state === 'demo') play(cur); else if (state === 'try') { after = null; next(); } else if (state === 'tips') finish(); }

  /* ---------- sensitivity, buttons, end ---------- */
  function sensStep(up) { if (touch()) { var b = document.querySelector('#tc .' + (up ? 'sup' : 'sdn')); if (b) b.dispatchEvent(new Event('touchend', { bubbles: false, cancelable: true })); } else { var r = $('sensr'); if (r) { r.value = cl(+r.value * (up ? 1.25 : .8), .3, 8); r.dispatchEvent(new Event('input', { bubbles: true })); } } }
  function unlock() { try { if (document.pointerLockElement) document.exitPointerLock(); } catch (e) {} }
  function resume(fn) { try { if (window.__lock) window.__lock(); } catch (e) {} g.start(); fn(); }
  function feel() { window.__freeze = true; unlock(); card('<h2>HOW DID TURNING FEEL?</h2><p>You can change it later at any time.</p>', [['Too slow', function () { sensStep(1); resume(function () { demo(1); }); }], ['Just right', function () { resume(function () { demo(1); }); }, 1], ['Too fast', function () { sensStep(0); resume(function () { demo(1); }); }]], quit); }
  var TIPS = [
    ['#tc .resp', 'FELL OFF?', 'Respawn puts you back at your last checkpoint.'], ['#tc .rest', 'BAD START?', 'Restart begins the run again from zero.'], ['#tc .sup', 'TURNING SPEED', 'Minus is slower, plus is faster. Find what feels right.'], ['#tc .pause', 'PAUSE', 'Change your map, world, knife or sound here.'],
    ['#timer', 'YOUR GOAL', 'Reach the finish gate as fast as you can. The clock starts by itself.'], [null, 'GOOD TO KNOW', 'See-through penguins are ghosts of the best runs. You can’t hit them. Fly through glowing rings for a speed boost.']];
  function tips() { clearLines(); show3D(false); window.__timeScale = 1;
    if (!touch()) { window.__freeze = true; unlock(); card('<h2>GOOD TO KNOW</h2><div class="k"><kbd>R</kbd><span>Fell off? Back to your last checkpoint</span><kbd>T</kbd><span>Restart the run from zero</span><kbd>Esc</kbd><span>Menu: maps, worlds, knives, sound, turning speed</span><kbd>O</kbd><span>Fullscreen</span></div><p>Reach the finish gate as fast as you can. See-through penguins are ghosts of the best runs. Glowing rings give you a boost.</p>', [['Got it', finish, 1]], finish); return; }
    state = 'tips'; hideAll(); cls('tut-tips'); window.__camHook = null; window.__freeze = true; tipK = -1; root.classList.add('tipsOn'); el.skip.style.display = 'block'; el.skip.textContent = 'Skip'; nextTip(); }
  function nextTip() {
    tipK++; while (tipK < TIPS.length && TIPS[tipK][0] && TIPS[tipK][0] !== '#timer') { var q = document.querySelector(TIPS[tipK][0]); if (q && q.getBoundingClientRect().width > 4) break; tipK++; } if (tipK >= TIPS.length) { finish(); return; }
    var t = TIPS[tipK], e = t[0] && document.querySelector(t[0]); html.classList.toggle('tut-clock', t[0] === '#timer'); el.tip.style.display = 'block'; el.tip.innerHTML = '<b>' + t[1] + '</b><p>' + t[2] + '</p><small>Tap to continue</small>'; el.spot.style.display = 'block';
    if (e) { var r = e.getBoundingClientRect(), m = 8; if (t[0] === '#tc .sup') { var r2 = document.querySelector('#tc .sdn').getBoundingClientRect(); r = { left: Math.min(r.left, r2.left), top: Math.min(r.top, r2.top), right: Math.max(r.right, r2.right), bottom: Math.max(r.bottom, r2.bottom) }; } el.spot.style.left = r.left - m + 'px'; el.spot.style.top = r.top - m + 'px'; el.spot.style.width = r.right - r.left + m * 2 + 'px'; el.spot.style.height = r.bottom - r.top + m * 2 + 'px'; } else { el.spot.style.left = '50%'; el.spot.style.top = '-60px'; el.spot.style.width = el.spot.style.height = '1px'; }
  }
  function finish() { ls('skysurf_tut', 'done'); unlock(); try { g.pause(); } catch (e) {} html.classList.remove('tut-clock'); sfx('record', .7); card('<h2>YOU CAN SURF!</h2><p>Your top speed was <b>' + Math.round(topV).toLocaleString('en-US') + '</b>. Now try to reach the finish.</p>', [['Choose a map', function () { leave(false); }], ['Play now', function () { leave(true); }, 1]], function () { leave(false); }); }
  function leave(go) {
    var prev = ls('skysurf_tut_prev'); stop(); ls('skysurf_tut_prev', null); if (prev && prev !== MAP_ID) { ls('skysurf_map', prev); if (!go) { location.reload(); return; } }
    try { g.restartRun(); } catch (e) {} if (go) { if (window.ModeFlow) ModeFlow.pick('single'); var b = $('go'); if (b) b.click(); } else { try { g.pause(); } catch (e) {} }
  }
  function quit() { if (ls('skysurf_tut') !== 'done') ls('skysurf_tut', 'skipped'); unlock(); leave(false); }
  function stop() { cancelAnimationFrame(raf); raf = 0; state = 'off'; window.__freeze = false; window.__timeScale = 1; window.__camHook = null; if (root) { hideAll(); root.classList.remove('on'); } html.classList.remove('tut', 'tut-clock'); cls(null); dispose3D(); if (gOn && window.Ghost) Ghost.setEnabled(true); gOn = null; ls('skysurf_tut_ghost', null); }

  /* ---------- loop ---------- */
  function frame(now) {
    raf = requestAnimationFrame(frame); var dt = Math.min(.05, (now - last) / 1000 || 0); last = now; if (state === 'off' || state === 'card') return; var ov = $('overlay');
    if (ov && ov.style.display !== 'none') { paused(); return; } if (lineTex) lineTex.offset.x = -(now / 1000 * 1.7) % 1; hoopM.forEach(function (m, i) { var s = HOOPS[i].st; m.material.color.set(s > 0 ? 0x5dff9b : s < 0 ? 0xff5a6e : 0xffe45e); });
    if (state === 'demo') demoFrame(dt, now / 1000); else if (state === 'try') tryFrame(dt);
  }
  function paused() { var was = state, k = cur; card('<h2>PAUSED</h2><p>Do you want to keep learning?</p>', [['Leave tutorial', quit], ['Continue', function () { resume(function () { if (was === 'tips') tips(); else if (was === 'try') play(k); else demo(k); }); }, 1]], quit); }
  function run() { /* needs a tap or click first (sound, mouse capture, fullscreen) */
    if (!bind()) return; ui(); html.classList.add('tut'); root.classList.add('on'); topV = 0; if (window.Ghost && Ghost.enabled()) { gOn = true; ls('skysurf_tut_ghost', '1'); Ghost.setEnabled(false); }
    build3D(); if (window.ModeFlow) ModeFlow.pick('single'); var b = $('go'); allow = true; if (b) b.click(); allow = false; g.start(); window.__freeze = true; demo(0); last = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(frame);
  }
  var allow = false;
  function intro(first) { if (!bind()) return; ui(); card('<h2>' + (first ? 'FIRST TIME SURFING?' : 'LEARN TO SURF') + '</h2><p>' + (first ? 'Learn it in about a minute. You watch each move, then you try it.' : 'Five short lessons. You watch each move, then you try it.') + '</p>', [[first ? 'Skip' : 'Not now', function () { if (first) { ls('skysurf_tut', 'skipped'); stop(); allow = true; $('go').click(); allow = false; } else stop(); }], ['Teach me', start, 1]], function () { stop(); }); html.classList.add('tut'); }
  function start() { if (!bind()) return; var m = window.__mapInfo ? __mapInfo().id : ''; if (m !== MAP_ID) { ls('skysurf_tut_prev', ls('skysurf_map') || ''); ls('skysurf_map', MAP_ID); try { sessionStorage.setItem('skysurf_tut_go', '1'); } catch (e) {} location.reload(); return; } run(); }
  function isNew() { if (ls('skysurf_tut')) return false; try { for (var i = 0; i < localStorage.length; i++) if (/^skysurf_(best_|ghost_|splits_)/.test(localStorage.key(i))) return false; } catch (e) {} return true; }

  function wire() {
    if (ls('skysurf_tut_ghost')) { ls('skysurf_tut_ghost', null); try { Ghost.setEnabled(true); } catch (e) {} }
    var go = $('go'); if (!go) return;
    go.addEventListener('click', function (e) { if (allow || state !== 'off' || !isNew()) return; var m = window.ModeFlow && ModeFlow.mode(); if (m === 'multi' || m === 'hot') return; try { if (Multiplayer.state().room) return; } catch (x) {} e.stopImmediatePropagation(); e.preventDefault(); intro(true); }, true);
    var add = function () { var r = document.querySelector('#modeScr .mf-mini'); if (!r || $('tutBtn')) return !!r; var b = document.createElement('button'); b.type = 'button'; b.id = 'tutBtn'; b.textContent = 'Learn to surf'; b.style.cssText = 'background:#ffe45e;color:#1a1030;border-color:transparent'; b.addEventListener('click', function (e) { e.stopPropagation(); intro(false); }); r.insertBefore(b, r.firstChild); var h = r.querySelector('[data-cl="howBtn"]'); if (h) h.textContent = 'Controls'; return true; };
    if (!add()) { var n = 0, iv = setInterval(function () { if (add() || ++n > 40) clearInterval(iv); }, 150); }
    var flag = null; try { flag = sessionStorage.getItem('skysurf_tut_go'); sessionStorage.removeItem('skysurf_tut_go'); } catch (e) {}
    if (flag) { var w = setInterval(function () { if (!bind()) return; clearInterval(w); ui(); html.classList.add('tut'); card('<h2>READY?</h2><p>Lesson 1: staying on the wall.</p>', [['Start', run, 1]], quit); }, 100); }
  }
  window.Tutorial = { start: start, offer: intro, active: function () { return state !== 'off'; }, isNew: isNew, _record: record, _sim: sim, _state: function () { return { state: state, lesson: cur, tries: tries, wins: wins, S: S }; }, _go: function (k, m) { m === 'try' ? play(k) : demo(k); } };
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', wire); else wire();
})();
