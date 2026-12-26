/* THE FIRST LESSON, for somebody who has never held a game; small children only need the pictures, everybody else reads the second line. About two minutes, and nobody gets stuck.
   A film of 6 seconds, then: 1 you go where you look (3 stars) · 2 SPEED: two riders show it, then he does it · 3 stay on the ramp in a bend · 4 CHANGE RAMPS: one rider shows it, then he does it 3 times · 5 a race with all of it.
   What it teaches was measured with the real physics (6 seconds from 800 units a second): look along the track with a calm hand 1770; swing to and fro 650-1000; from wall to wall 100-700. Any height from the bottom to the middle is equally fast,
   the top is slower; going down gives speed, going up costs it. A ramp is best left just before it ends (2-5 places): later than that half of the riders fall. A hand that does nothing at all leaves the track in the first bend.
   KidsTutorial.run({ exit: true }) -> Promise(true when done, false when left; exit: shows a way out) · done() · offer() asks a new player first · active()
   Everything rides on the real physics, on a track of its own (maps/school.js), seen from behind through race/view.js (RaceView). Without RaceView, or if it fails, the small camera in here takes over.
   The riders in the demonstrations are real rides too: record() works them out just before.
   Help: in the first step it is hidden and strong (help = 1). After that he really rides alone (help = 0), or he would pass without learning anything; it comes back when he falls again and again or takes very long.
   The hand on the screen takes over from a finger that does nothing, and then really steers. */
(function () {
  'use strict';
  var X = window.THREE, html = document.documentElement, MAP_ID = 'school', WORLD = 'skysurf', LIM = .9, g, ctx, path, W, ANG, WX, HY, FIN;
  function $(id) { return document.getElementById(id); }
  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { return null; } }
  function cl(x, a, b) { return x < a ? a : x > b ? b : x; }
  function soft(x) { x = cl(x, 0, 1); return x * x * (3 - 2 * x); }
  function wrap(a) { return Math.atan2(Math.sin(a), Math.cos(a)); }
  function touch() { return html.classList.contains('touch'); }
  function sfx(n, v, r) { try { if (window.SkySfx) SkySfx.play(n, v || .6, r); } catch (e) {} }
  function buzz(ms) { try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) {} }
  Lang.add({
    kt_load: ['APRENDE A JUGAR', 'LEARN TO PLAY'], kt_1: ['Desliza el dedo', 'Slide your finger'], kt_1m: ['Mueve el ratón', 'Move the mouse'], kt_2: ['No te caigas', 'Don’t fall off'], kt_3: ['¡A la meta!', 'To the finish!'],
    kt_g1: ['¡Bien!', 'Nice!'], kt_g2: ['¡Genial!', 'Great!'], kt_g3: ['¡Muy bien!', 'Well done!'], kt_ups: ['¡Casi! Otra vez', 'Oops! Again'], kt_go: ['¡YA!', 'GO!'], kt_win: ['¡GANAS!', 'YOU WIN!'], kt_two: ['¡Qué bien!', 'So good!'], kt_end: ['¡Ya sabes jugar!', 'You can play!'],
    kt_s1: ['Vas hacia donde miras', 'You go where you look'], kt_s1b: ['Cada estrella está a un lado', 'Every star is on another side'],
    kt_2d: ['¿Cómo se corre más?', 'How do you go faster?'], kt_2s: ['Dedo tranquilo: rápido. Mover mucho: lento', 'Calm finger: fast. Wiggling: slow'], kt_2sm: ['Ratón tranquilo: rápido. Moverlo mucho: lento', 'Calm mouse: fast. Wiggling: slow'],
    kt_2e: ['Subir frena, bajar acelera', 'Up is slow, down is fast'], kt_2f: ['No hay acelerador: te empuja la bajada', 'There is no gas: the slope pushes you'],
    kt_2t: ['¡Coge velocidad!', 'Get fast!'], kt_2u: ['Mira al fondo de la pista y mueve poco', 'Look far down the track, move little'], kt_wig: ['¡Más tranquilo! Mueve muy poco', 'Calmer! Move very little'], kt_wall: ['Estás mirando a la pared: mira al fondo', 'You look into the wall: look ahead'], kt_down: ['Has girado demasiado: mira al fondo', 'You turned too far: look ahead'], kt_yes2: ['¡Así! Sigue igual', 'That’s it! Keep going'],
    kt_2x: ['Gira con la curva, poco a poco', 'Turn with the bend, little by little'], kt_high: ['¡Muy alto! Gira hacia el centro', 'Too high! Turn to the middle'], kt_back: ['Si te caes, sigues desde aquí', 'If you fall, you go on from here'],
    kt_4d: ['Cambia de rampa', 'Change ramps'], kt_4s: ['Antes de que acabe, gira hacia la otra', 'Before it ends, turn to the other one'], kt_4t: ['¡Ahora tú!', 'Now you!'], kt_now: ['¡AHORA!', 'NOW!'], kt_early: ['Demasiado pronto: espera a las flechas', 'Too early: wait for the arrows'], kt_late: ['Demasiado tarde: gira en las flechas', 'Too late: turn on the arrows'], kt_soft: ['Ya estás: mira otra vez al fondo', 'You’re on it: look ahead again'],
    kt_5s: ['Dedo tranquilo y cambia a tiempo', 'Calm finger, change in time'], kt_r1: ['Mira al fondo', 'Look ahead'], kt_r2: ['Mueve poco', 'Move little'], kt_r3: ['Cambia a tiempo', 'Change in time'],
    kt_exit: ['Salir', 'Leave'], kt_new: ['¿Primera vez?', 'First time?'], kt_yes: ['Enséñame', 'Show me'], kt_no: ['Ya sé jugar', 'I can play']
  });

  /* ---------- the track: a place i (also between two points) and how far up the wall, f from -1 (left edge) over 0 (bottom) to 1 (right edge) ---------- */
  function bind() { g = window.__g; ctx = window.__ctx; if (!g || !ctx) return false; path = g.path; W = g.W; ANG = g.ANG; WX = W * Math.cos(ANG); HY = W * Math.sin(ANG); FIN = g.state().FINISH0; return true; }
  function spot(i) { var a = cl(Math.floor(i), 0, path.length - 2), k = cl(i - a, 0, 1), p = path[a], q = path[a + 1], m = function (n) { return [0, 1, 2].map(function (j) { return p[n][j] + (q[n][j] - p[n][j]) * k; }); }; return { p: m('p'), f: m('f'), r: m('r'), th: p.th + wrap(q.th - p.th) * k }; }
  function up(i, f) { var q = spot(i), s = cl(f / .1, -1, 1), a = Math.sin(ANG) * s; return new X.Vector3(-q.r[0] * a, Math.cos(ANG), -q.r[2] * a).normalize(); }
  function on(i, f, lift) { var q = spot(i), l = f * WX, v = new X.Vector3(q.p[0] + q.r[0] * l, q.p[1] + HY * Math.abs(f), q.p[2] + q.r[2] * l); return v.addScaledVector(up(i, f), lift || 0); }
  function here(i0) { /* where the player is */
    var p = g.pos, b = i0, bd = 1e18, i, q, d; for (i = Math.max(0, i0 - 8); i <= Math.min(path.length - 1, i0 + 14); i++) { q = path[i].p; d = (q[0] - p.x) * (q[0] - p.x) + (q[2] - p.z) * (q[2] - p.z); if (d < bd) { bd = d; b = i; } }
    q = path[b]; var dx = p.x - q.p[0], dz = p.z - q.p[2], lat = dx * q.r[0] + dz * q.r[2], vf = g.vel.x * q.f[0] + g.vel.z * q.f[2];
    return { i: b, u: b + (dx * q.f[0] + dz * q.f[2]) / 170, f: lat / WX, h: p.y - q.p[1], gap: p.y - q.p[1] - Math.abs(lat) * Math.tan(ANG) - 16, vf: vf, v: Math.hypot(g.vel.x, g.vel.z), rel: wrap(g.state().yaw + q.th) };
  }

  /* ---------- a small camera behind the player, with the same calls as RaceView ---------- */
  var Own = (function () {
    var me = null, them = {}, opt = null, hook = null, p = new X.Vector3(), l = new X.Vector3(), w = new X.Vector3(), a = null, first = true;
    function frame(cam, now, dt) {
      var P = g.pos, y = g.state().yaw, t = now / 1000, va = Math.hypot(g.vel.x, g.vel.z) > 120 ? Math.atan2(-g.vel.x, -g.vel.z) : y, want = va + cl(wrap(y - va), -.9, .9) * .4;
      if (a === null) a = want; a += wrap(want - a) * (1 - Math.exp(-4.5 * dt)); var fx = -Math.sin(a), fz = -Math.cos(a);
      w.set(P.x - fx * 250, P.y + 128, P.z - fz * 250); if (first || w.distanceTo(p) > 900) p.copy(w); p.x = w.x; p.z = w.z; p.y += (w.y - p.y) * (1 - Math.exp(-11 * dt)); cam.position.copy(p);
      if (window.Hero && Hero.clear) Hero.clear(cam.position); cam.up.set(0, 1, 0); l.set(P.x + fx * 330, P.y + 20, P.z + fz * 330); cam.lookAt(l); cam.fov = 70; first = false;
      disarm(me); me.ride(P.x, P.y, P.z, y, t, null);
      var seen = {}; opt.riders().forEach(function (r) { var s = them[r.id]; seen[r.id] = 1; if (!s) { s = them[r.id] = Skater.make({ color: hex(r.color), key: r.name }); ctx.scene.add(s.root); } disarm(s); s.ride(r.x, r.y, r.z, r.w, t, cam); }); for (var k in them) if (!seen[k]) { them[k].dispose(); ctx.scene.remove(them[k].root); delete them[k]; }
    }
    return {
      on: function (o) { this.off(); opt = o; first = true; a = null; me = Skater.make({ color: hex(o.color), key: 'kid', solid: true }); ctx.scene.add(me.root); hook = frame; window.__camHook = hook; window.__film = true; },
      off: function () { if (!hook) return; if (window.__camHook === hook) window.__camHook = null; window.__film = false; hook = null; me.dispose(); ctx.scene.remove(me.root); for (var k in them) { them[k].dispose(); ctx.scene.remove(them[k].root); } them = {}; me = null; },
      running: function () { return !!hook && window.__camHook === hook; }
    };
  })();
  function hex(c) { var L = window.RaceRules && RaceRules.COLORS; return L && L[c] !== undefined ? L[c] : COL[c % COL.length]; }
  var COL = [0xff3b30, 0x1e88ff, 0x2ecc40, 0xffd60a, 0xff8c1a, 0xa347ff, 0x19d3e0, 0xff6ec7, 0x8b5a2b, 0xffffff, 0x2b2d42, 0xb4f000], V = null, bots = [], ME = 3, RIV = [0, 1, 2]; /* the same as RaceRules.COLORS */
  function css(c) { c = hex(c); return typeof c === 'number' ? '#' + ('000000' + c.toString(16)).slice(-6) : c; }
  function view() { /* the race's own view, so that the child already knows it when the race begins */
    var o = { color: ME, name: '', riders: function () { return bots; } }; V = Own;
    if (window.RaceView && RaceView.on) try { RaceView.on(o); V = RaceView; } catch (e) { console.warn('RaceView', e); try { RaceView.off(); } catch (x) {} } if (V === Own) Own.on(o);
  }
  /* the names over the others never lie under the title, the bar, the place or the way out: a name that would touch one of them is hidden for that moment */
  function tags() {
    var L = document.querySelectorAll('#rvNames > div'), B, i; if (!L.length) return; B = [el.t, el.s, el.w, el.place, el.exit].map(function (e) { return e.getBoundingClientRect(); });
    for (i = 0; i < L.length; i++) { var q = L[i].getBoundingClientRect(), hit = B.some(function (b) { return b.width && q.left < b.right + 14 && q.right > b.left - 14 && q.top < b.bottom + 12 && q.bottom > b.top - 12; }); L[i].style.visibility = hit ? 'hidden' : ''; }
  }
  function unview() { document.querySelectorAll('#rvNames > div').forEach(function (e) { e.style.visibility = ''; }); if (V) try { V.off(); } catch (e) {} V = null; }

  /* ---------- things in the world ---------- */
  var grp = null, star = null, beads = [], bands = [], puffs = [], crown = null, cast = [];
  function own(o) { o.traverse(function (m) { m.userData.noClear = m.userData.tcl = m.userData.noBatch = 1; m.frustumCulled = false; }); return o; }
  function glow() { var c = document.createElement('canvas'), x, r; c.width = c.height = 128; x = c.getContext('2d'); r = x.createRadialGradient(64, 64, 4, 64, 64, 63); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.3, 'rgba(255,255,255,.45)'); r.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = r; x.fillRect(0, 0, 128, 128); return new X.CanvasTexture(c); }
  function build() {
    grp = new X.Group(); ctx.scene.add(grp); var i, sh = new X.Shape(), tex = glow();
    for (i = 0; i < 10; i++) { var a = Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 40 : 82; sh[i ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } sh.closePath();
    var ge = new X.ExtrudeGeometry(sh, { depth: 20, bevelEnabled: true, bevelThickness: 13, bevelSize: 11, bevelSegments: 4 }); ge.translate(0, 0, -10);
    star = new X.Group(); star.add(new X.Mesh(ge, new X.MeshStandardMaterial({ color: 0xffc928, emissive: 0xff9a00, emissiveIntensity: .55, roughness: .35, fog: false }))); var h = new X.Sprite(new X.SpriteMaterial({ map: tex, color: 0xffe27a, transparent: true, depthWrite: false, opacity: .85, fog: false, blending: X.AdditiveBlending })); h.scale.setScalar(430); star.add(h); star.spin = star.children[0]; star.visible = false; grp.add(star);
    for (i = 0; i < 9; i++) { var b = new X.Mesh(new X.SphereGeometry(11, 14, 10), new X.MeshBasicMaterial({ color: 0xffe45e, fog: false, transparent: true })); b.visible = false; beads.push(b); grp.add(b); }
    for (i = 0; i < 12; i++) { var s = new X.Sprite(new X.SpriteMaterial({ map: tex, color: 0xffffff, transparent: true, depthWrite: false, fog: false })); s.visible = false; puffs.push(s); grp.add(s); }
    crown = new X.Group(); var gold = new X.MeshStandardMaterial({ color: 0xffc31f, emissive: 0xc97400, emissiveIntensity: .5, roughness: .3, side: X.DoubleSide, fog: false }), red = new X.MeshStandardMaterial({ color: 0xff3c6a, emissive: 0xa01040, roughness: .3, fog: false });
    crown.add(new X.Mesh(new X.CylinderGeometry(15.5, 13.5, 9, 30, 1, true), gold)); var rim = new X.Mesh(new X.TorusGeometry(13.8, 1.8, 8, 30), gold); rim.rotation.x = Math.PI / 2; rim.position.y = -4.5; crown.add(rim);
    for (i = 0; i < 6; i++) { var k = i * Math.PI / 3, c = new X.Mesh(new X.ConeGeometry(6.2, 15, 4), gold), d = new X.Mesh(new X.SphereGeometry(2.7, 12, 10), red); c.position.set(Math.cos(k) * 14.6, 10, Math.sin(k) * 14.6); c.rotation.y = -k; d.position.set(Math.cos(k) * 14.6, 18.5, Math.sin(k) * 14.6); crown.add(c, d); } crown.visible = false; grp.add(crown); own(grp);
  }
  function band(i0, i1, f0, f1, col, alpha, stripes) { /* a painted strip along the wall */
    var pos = [], uv = [], ix = [], i, n = 0; for (i = i0; i <= i1; i++, n += 2) { var a = on(i, typeof f0 === 'function' ? f0(i) : f0, 5), b = on(i, typeof f1 === 'function' ? f1(i) : f1, 5); pos.push(a.x, a.y, a.z, b.x, b.y, b.z); uv.push((i - i0) * .8, 0, (i - i0) * .8, 1); if (n) ix.push(n - 2, n - 1, n, n - 1, n + 1, n); }
    var c = document.createElement('canvas'), x = c.getContext('2d'); c.width = 128; c.height = 64; x.fillStyle = '#fff'; if (stripes) { x.fillRect(0, 0, 128, 64); x.fillStyle = 'rgba(255,60,80,1)'; x.beginPath(); x.moveTo(0, 0); x.lineTo(64, 0); x.lineTo(128, 64); x.lineTo(64, 64); x.fill(); } else { x.globalAlpha = .34; x.fillRect(0, 0, 128, 64); x.globalAlpha = 1; x.lineWidth = 13; x.lineJoin = x.lineCap = 'round'; x.strokeStyle = '#fff'; x.beginPath(); x.moveTo(46, 14); x.lineTo(78, 32); x.lineTo(46, 50); x.stroke(); }
    var t = new X.CanvasTexture(c); t.wrapS = X.RepeatWrapping; t.anisotropy = 4; t.colorSpace = X.SRGBColorSpace; var ge = new X.BufferGeometry(); ge.setAttribute('position', new X.Float32BufferAttribute(pos, 3)); ge.setAttribute('uv', new X.Float32BufferAttribute(uv, 2)); ge.setIndex(ix);
    var m = new X.Mesh(ge, new X.MeshBasicMaterial({ map: t, color: col, transparent: true, opacity: alpha, depthWrite: false, side: X.DoubleSide, fog: false })); m.renderOrder = 4; m.userData.run = !stripes; own(m); grp.add(m); bands.push(m); return m;
  }
  function noBands() { bands.forEach(function (m) { grp.remove(m); m.geometry.dispose(); m.material.map.dispose(); m.material.dispose(); }); bands = []; }
  function puff(p, col) { puffs.forEach(function (s, i) { var a = i * 2.4, r = 40 + i * 9; s.t = 0; s.visible = true; s.v = new X.Vector3(Math.cos(a) * r, 60 + (i % 4) * 34, Math.sin(a) * r).multiplyScalar(3); s.position.copy(p); s.material.color.set(col || 0xffffff); }); }
  function world3D(dt, t) {
    cast.forEach(disarm);
    if (star.visible) { star.spin.rotation.y = t * 2.6; star.children[1].material.opacity = .7 + Math.sin(t * 7) * .2; }
    bands.forEach(function (m) { if (m.userData.run) m.material.map.offset.x = -(t * 1.5) % 1; });
    puffs.forEach(function (s) { if (!s.visible) return; s.t += dt; var k = s.t / .7; if (k >= 1) { s.visible = false; return; } s.position.addScaledVector(s.v, dt); s.v.multiplyScalar(Math.exp(-3 * dt)); s.scale.setScalar(70 + 150 * k); s.material.opacity = (1 - k) * .9; });
  }
  /* nobody holds a knife here. Skater keeps its triangles at the end of the list (bare() in skater.js), so the drawing stops before them */
  var plain = null;
  function disarm(s) {
    if (!s.ready || s.free) return; s.free = true; var ge = s.mesh.geometry; if (!plain) { var x = ge.index.array, u = ge.attributes.uv, n = x.length, k; while (n) { k = x[n - 3]; var a = u.getX(k) * 2048, b = (1 - u.getY(k)) * 2048; if (!(a < 230 && b > 402 && b < 462)) break; n -= 3; } plain = new X.BufferGeometry(); for (k in ge.attributes) plain.setAttribute(k, ge.attributes[k]); plain.setIndex(ge.index); plain.setDrawRange(0, n); plain.boundingSphere = ge.boundingSphere; }
    [s.mesh, s.back, s.edge].forEach(function (m) { if (m) m.geometry = plain; });
  }
  function actor(col, key) { var s = Skater.make({ color: hex(col), key: key, solid: true }); s.root.scale.setScalar(1.4); ctx.scene.add(s.root); cast.push(s); return s; }
  function noCast() { cast.forEach(function (s) { s.dispose(); ctx.scene.remove(s.root); }); cast = []; }
  function tidy() { noCast(); if (!grp) return; noBands(); ctx.scene.remove(grp); grp.traverse(function (o) { if (o.geometry && !o.isSprite) o.geometry.dispose(); if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } }); grp = star = crown = null; beads = []; puffs = []; }

  /* ---------- the screen ---------- */
  var root = null, el = {}, HAND, MOUSE, STAR = '<svg viewBox="0 0 48 48"><path d="M24 3l6.300 13.200 14.500 1.900-10.700 10 2.700 14.400L24 35.500 11.200 42.500l2.700-14.400-10.700-10 14.500-1.900z"/></svg>';
  (function () { /* a pointing hand: the same shapes twice, first as a thick outline */
    var s = '<rect x="36" y="5" width="18" height="70" rx="9"/><rect x="53" y="41" width="16" height="38" rx="8"/><rect x="68" y="46" width="15" height="34" rx="7.500"/><rect x="82" y="53" width="13" height="30" rx="6.500"/><rect x="36" y="58" width="59" height="44" rx="19"/><rect x="17" y="54" width="17" height="48" rx="8.500" transform="rotate(-36 27 78)"/>';
    HAND = '<svg viewBox="0 0 104 124"><g fill="#2a1050" stroke="#2a1050" stroke-width="10" stroke-linejoin="round">' + s + '<rect x="44" y="98" width="46" height="20" rx="6"/></g><rect x="44" y="96" width="46" height="22" rx="6" fill="#ffc928"/><g fill="#fff">' + s + '</g><path d="M53.500 60v14M68.500 62v13M82 65v11" stroke="#cfc4ee" stroke-width="3" stroke-linecap="round"/><rect x="40" y="10" width="10" height="12" rx="5" fill="#ffd9d0"/></svg>';
    MOUSE = '<svg viewBox="0 0 104 124"><rect x="20" y="10" width="64" height="100" rx="32" fill="#fff" stroke="#2a1050" stroke-width="6"/><path d="M52 12v38M22 50h60" stroke="#2a1050" stroke-width="5"/><rect x="46" y="22" width="12" height="20" rx="6" fill="#ffc928" stroke="#2a1050" stroke-width="4"/></svg>';
  })();
  var FLAG = '<svg viewBox="0 0 40 40"><path d="M8 4v34" stroke="#fff" stroke-width="4" stroke-linecap="round"/><path d="M10 5h26v18H10z" fill="#fff"/><path d="M10 5h6.500v6H10zM23 5h6.500v6H23zM16.500 11H23v6h-6.500zM29.500 11H36v6h-6.500zM10 17h6.500v6H10zM23 17h6.500v6H23z" fill="#2a1050"/></svg>';
  function ui() {
    if (root) return; root = document.createElement('div'); root.id = 'kt'; document.body.appendChild(root);
    root.innerHTML = '<div class="k-bars"></div><div class="k-red l"></div><div class="k-red r"></div><canvas class="k-fx"></canvas><div class="k-top"><div class="k-t"></div><div class="k-s"></div><div class="k-w"></div></div><div class="k-num"></div><div class="k-num"></div><div class="k-place"></div><div class="k-pop"></div><div class="k-mark"></div><div class="k-hand"><div class="k-line"><i class="l"></i><i class="r"></i></div><div class="k-h"></div></div><div class="k-ring"><i class="l"></i><i class="r"></i></div><div class="k-cover"></div><button type="button" class="k-exit race-ui"></button>';
    ['top', 't', 's', 'w', 'place', 'pop', 'mark', 'hand', 'h', 'ring', 'cover', 'fx', 'exit'].forEach(function (k) { el[k] = root.querySelector('.k-' + k); }); el.num = root.querySelectorAll('.k-num'); el.red = root.querySelectorAll('.k-red'); el.arr = root.querySelectorAll('.k-hand i'); el.ra = root.querySelectorAll('.k-ring i');
    ['pointerdown', 'mousedown', 'touchstart'].forEach(function (n) { el.exit.addEventListener(n, function (e) { e.stopPropagation(); }, { passive: true }); }); el.exit.addEventListener('click', function (e) { e.stopPropagation(); quit = true; });
  }
  function tell(k, c) { var s = k ? T(k) : ''; if (el.s.textContent === s) return; el.s.textContent = s; el.s.className = 'k-s' + (s ? ' on' : '') + (c ? ' ' + c : ''); el.s._t = performance.now(); }
  function told() { return (performance.now() - (el.s._t || 0)) / 1000; }
  function title(t, k) { tell(k); el.t.textContent = t; el.t.classList.remove('in'); void el.t.offsetWidth; el.t.classList.add('in'); el.top.classList.add('on'); }
  function pop(t, bad) { el.pop.innerHTML = '<span class="' + (bad ? 'bad' : '') + '"></span>'; el.pop.firstChild.textContent = t; }
  function mark(h, c) { el.mark.innerHTML = h ? '<span class="' + c + '">' + h + '</span>' : ''; }
  function scr(v) { var p = v.clone().project(ctx.camera); return { x: (p.x * .5 + .5) * innerWidth, y: (-p.y * .5 + .5) * innerHeight, front: p.z < 1 }; }
  /* sparks and confetti */
  var bits = [], INK = ['#ffd23e', '#ff4f7b', '#46cfff', '#7be35c', '#ffffff', '#b48cff'];
  function burst(x, y, n, gold) { for (var i = 0; i < n; i++) { var a = Math.random() * 6.3, v = 160 + Math.random() * 460; bits.push({ x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 160, r: a, w: 6 + Math.random() * 9, c: gold ? (i % 3 ? '#ffd23e' : '#fff') : INK[i % 6], t: 0, L: .8 + Math.random() * .5, s: gold }); } }
  function rain(n) { for (var i = 0; i < n; i++) { var L = i % 2; bits.push({ x: L ? -10 : innerWidth + 10, y: innerHeight * (.5 + Math.random() * .4), vx: (L ? 1 : -1) * (180 + Math.random() * innerWidth * .75), vy: -(innerHeight * (.9 + Math.random() * 1.3)), r: Math.random() * 6, w: 7 + Math.random() * 9, c: INK[i % 6], t: 0, L: 2.6 + Math.random() }); } }
  function paintBits(dt) {
    var c = el.fx, d = Math.min(2, devicePixelRatio || 1), w = Math.round(innerWidth * d), h = Math.round(innerHeight * d), x = c.getContext('2d'); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } if (!bits.length && !c.dirty) return; x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, innerWidth, innerHeight); c.dirty = bits.length;
    bits = bits.filter(function (b) { b.t += dt; if (b.t > b.L) return false; b.vy += 720 * dt; b.vx *= Math.exp(-1.1 * dt); b.x += b.vx * dt; b.y += b.vy * dt; b.r += 6 * dt; x.save(); x.translate(b.x, b.y); x.rotate(b.r); x.globalAlpha = cl((b.L - b.t) * 3, 0, 1); x.fillStyle = b.c; if (b.s) { x.beginPath(); for (var i = 0; i < 10; i++) { var a = i * Math.PI / 5, r = i % 2 ? b.w * .42 : b.w; x.lineTo(Math.sin(a) * r, -Math.cos(a) * r); } x.fill(); } else x.fillRect(-b.w / 2, -b.w / 3, b.w, b.w * .66 * Math.abs(Math.cos(b.r * 1.3)) + 1); x.restore(); return true; });
  }

  /* ---------- what the finger does, and the hand that shows it ---------- */
  var F = { down: false, x: 0, y: 0, at: -1e9, run: 0, ever: false }, hd = { x: 0, show: 1, drive: false }, need = 0, right = 0, last = 0;
  function moved(dx) { if (!dx) return; F.at = performance.now(); F.run = Math.sign(dx) === Math.sign(F.run) ? F.run + dx : dx; if (Math.abs(F.run) > 14) F.ever = true; }
  function ts(e) { var t = e.changedTouches[0]; if (!live || (e.target.closest && e.target.closest('.race-ui'))) return; F.down = true; F.x = t.clientX; F.y = t.clientY; F.run = 0; if (F.id === undefined) F.id = t.identifier; }
  function tm(e) { if (!live || !F.down) return; for (var i = 0; i < e.changedTouches.length; i++) { var t = e.changedTouches[i]; if (t.identifier !== F.id) continue; moved(t.clientX - F.x); F.x = t.clientX; F.y = t.clientY; } }
  function te(e) { if (!e.touches || !e.touches.length) { F.down = false; F.id = undefined; F.run = 0; } else if (F.id !== undefined) { var k = false, i; for (i = 0; i < e.touches.length; i++) if (e.touches[i].identifier === F.id) k = true; if (!k) { F.id = e.touches[0].identifier; F.x = e.touches[0].clientX; F.y = e.touches[0].clientY; } } }
  addEventListener('touchstart', ts, { passive: true, capture: true }); addEventListener('touchmove', tm, { passive: true, capture: true }); addEventListener('touchend', te, true); addEventListener('touchcancel', te, true);
  addEventListener('mousemove', function (e) { if (live && !touch()) moved(e.movementX); });
  /* A small child often rubs the glass to and fro. Taken literally that stops the skater dead, so quick rubbing turns him only a little and the hand steers along. force = the hand has it alone */
  var ty = null, tq = 0, rub = 0, force = false;
  function tame() {
    if (!live || ty === null || window.__freeze) return; if (help < .5 && !force) { ty = g.state().yaw; rub = 0; return; } var q = performance.now(), dt = Math.min(q - tq, 34) / 1000, y = g.state().yaw, d = wrap(y - ty), m = (force ? 0 : rub > 2.2 ? .9 : 8) * dt; rub = Math.min(rub * Math.exp(-dt / .7) + Math.abs(d), 5); tq = q;
    if (Math.abs(d) > m) g.lookRad(d - Math.sign(d) * m, 0); ty = g.state().yaw;
  }
  ['touchmove', 'mousemove'].forEach(function (n) { addEventListener(n, function () { if (ty !== null) tame(); }, { passive: true }); });
  function idle() { return (performance.now() - Math.max(F.at, stepAt)) / 1000; }
  function guide(L, dt, aim) { /* need: -1 slide left, 1 right, 0 either. After a while without a finger the hand takes over and rides on */
    tame(); var t = performance.now() / 1000, away = idle(), auto = force || rub > 2.2 || away > (help < .5 ? 3.2 : F.ever ? 2.2 : 2.8) && (help > .5 || Math.abs(wrap(aim - g.state().yaw)) > .12 || hd.drive), go = auto ? (Math.abs(hd.x) > .22 ? Math.sign(hd.x) : 0) : need || Math.sign(Math.sin(t * 3.2)), good = need && F.run * need > 12 && away < .35; hd.drive = auto;
    if (auto) { var d = cl(wrap(aim - g.state().yaw) * 5, -1.9, 1.9) * dt; g.lookRad(-d, 0); hd.x += (cl(-L.rel * 3, -1, 1) - hd.x) * (1 - Math.exp(-9 * dt)); }
    else { var c = (t * .95) % 1, w = c < .16 ? 0 : soft((c - .16) / .5); hd.x += ((need ? (need > 0 ? w : -w) : Math.sin(t * 3.2) * .8) - hd.x) * (1 - Math.exp(-16 * dt)); }
    ty = g.state().yaw; var show = force || away > .9 || (!touch() && !good); hd.show += ((show ? 1 : 0) - hd.show) * (1 - Math.exp(-10 * dt)); if (good) right = .5; else right = Math.max(0, right - dt);
    el.hand.style.opacity = hd.show.toFixed(3); var hw = el.hand.offsetWidth * .30; el.h.style.transform = 'translate(' + (hd.x * hw).toFixed(1) + 'px,0) rotate(' + (hd.x * 9).toFixed(1) + 'deg)'; el.hand.classList.toggle('ok', right > 0);
    [el.arr, el.ra].forEach(function (A) { A[0].className = 'l' + (go < 0 ? ' on' : ''); A[1].className = 'r' + (go > 0 ? ' on' : ''); });
    var r = touch() && F.down; el.ring.style.opacity = r ? 1 : 0; if (r) { el.ring.style.transform = 'translate(' + F.x + 'px,' + F.y + 'px)'; el.ring.className = 'k-ring' + (right > 0 ? ' ok' : '') + (need ? ' need' : ''); }
  }
  function noGuide() { el.hand.style.opacity = 0; el.ring.style.opacity = 0; hd.show = 0; el.red[0].style.opacity = el.red[1].style.opacity = 0; }

  /* ---------- riding ---------- */
  var idx = 0, falls = 0, off = 0, live = false, stepAt = 0;
  function ride(i, f, v) { g.restartRun(); g.spawnAt(i, f < 0 ? -1 : 1, { t: Math.abs(f) }, v); g.sync(); idx = i; off = 0; ty = null; rub = 0; force = false; }
  function care(L, dt, floor, wallUp) { /* the help described at the top */
    tame(); L = here(idx);
    var over = Math.abs(L.rel) - LIM, q = path[L.i]; if (over > 0) g.lookRad(Math.sign(L.rel) * over, 0); if (ty !== null) ty = g.state().yaw;
    if (L.vf < floor && L.gap < 60) { var a = Math.min(floor - L.vf, 1500 * dt); g.vel.x += q.f[0] * a; g.vel.z += q.f[2] * a; }
    if (wallUp && Math.abs(L.f) > .68) { var s = Math.sign(L.f), o = (g.vel.x * q.r[0] + g.vel.z * q.r[2]) * s; if (o > 0) { var k = o * (Math.abs(L.f) > .86 ? 1 : 1 - Math.exp(-14 * dt)) * s; g.vel.x -= q.r[0] * k; g.vel.z -= q.r[2] * k; if (g.vel.y > 0) g.vel.y *= Math.abs(L.f) > .86 ? 0 : Math.exp(-14 * dt); } }
  }
  function fell(L, dt, v, back) { /* over the edge: he falls for a moment, then he is back on the ramp a little further on */
    if (Math.abs(L.f) < 1.03 && L.h > -200) { if (off && L.gap < 30) off = 0; if (!off) return false; }
    if (!off) { sfx('jump', .5, .7); buzz(60); pop(T('kt_ups'), true); falls++; } off += dt; if (off < .62) return true;
    var B = back ? back(L) : land(L.i + 1), s = B.s, i = B.i; g.spawnAt(i, s, { t: .38 }, v); g.sync(); idx = i; off = 0; ty = null; puff(g.pos); sfx('land', .7); stepAt = Math.max(stepAt, performance.now() - 1200); return true;
  }
  /* which ramps are there. lane(): the side to ride on: this one while it goes on, else the other */
  var WALLS = [], help = 1;
  function wall(s, i) { for (var k = 0; k < WALLS.length; k++) if (WALLS[k][0] === s && i >= WALLS[k][1] && i <= WALLS[k][2]) return WALLS[k]; return null; }
  function lane(L, s) { s = s || (L.f < 0 ? -1 : 1); var j = L.u + 2 + L.v * .35 / 170; return wall(s, j) || !wall(-s, j) ? s : -s; }
  function land(i) { for (; i < FIN; i++) { var a = wall(-1, i), b = wall(1, i), w = a && (!b || a[2] >= b[2]) ? a : b; if (w && w[2] - i > 8) return { i: i, s: w[0] }; } return { i: FIN - 8, s: -1 }; }
  function yawTo(p) { return Math.atan2(-(p.x - g.pos.x), -(p.z - g.pos.z)); }
  function aimWall(L, s, f) { return yawTo(on(Math.min(L.i + cl(Math.round(L.v * .6 / 170), 5, 12), path.length - 2), s * f)); }

  /* ---------- one thing after the other ---------- */
  var taken = false, mine = null; /* the host has started the race meanwhile: race.js has put another track under us, so we just get out of the way */
  addEventListener('skysurf:map', function (e) { if (run1 && live && e.detail.id !== MAP_ID) quit = taken = true; });
  var quit = false, run1 = null, raf = 0, times = [], name = '';
  function paused() { return touch() && innerHeight > innerWidth; }
  function loop(n, fn) { /* fn(dt, seconds) every picture until it returns true */
    name = n; stepAt = performance.now(); return new Promise(function (ok, no) {
      var t = 0, was = performance.now(), t0 = was; (function f() { raf = requestAnimationFrame(function (now) {
        now = performance.now(); if (quit) { no(new Error('quit')); return; } var dt = cl((now - was) / 1000, 0, .05), fz; was = now; if (paused()) { fz = window.__freeze; window.__freeze = true; root.classList.add('wait'); loop.fz = loop.fz === undefined ? fz : loop.fz; f(); return; } if (loop.fz !== undefined) { window.__freeze = loop.fz; loop.fz = undefined; root.classList.remove('wait'); }
        t += dt; world3D(dt, now / 1000); paintBits(dt); var end; try { end = fn(dt, t); } catch (e) { no(e); return; } if (end) { times.push([n, +((now - t0) / 1000).toFixed(1)]); ok(); } else f();
      }); })();
    });
  }
  function blink() { el.cover.classList.remove('go'); void el.cover.offsetWidth; el.cover.classList.add('go'); }

  /* the film: down the ramp, one falls, one gets the crown */
  function film() {
    var A = actor(ME, 'kid'), B = actor(RIV[0], 'b'), C = actor(ME, 'kid'), at = new X.Vector3(), fw = new X.Vector3(), n, cam = { p: new X.Vector3(), l: new X.Vector3(), fov: 50 }, shot = 0, cut = [2.3, 4.05, 6.3], flags = {}, once = function (k, f) { if (!flags[k]) { flags[k] = 1; f(); } }, b2 = new X.Vector3();
    window.__freeze = true; window.__film = true; root.classList.add('film'); var hook = window.__camHook = function (c) { c.position.copy(cam.p); c.up.set(0, 1, 0); c.lookAt(cam.l); c.fov = cam.fov; };
    function put(s, i, f, t, di) { at.copy(on(i, f)); fw.copy(on(i + .6, f + (di || 0) * .6)).sub(at).normalize(); n = up(i, f); s.stand(at, fw, n, 0, t); return at; }
    return loop('film', function (dt, t) {
      var q, k, i, f; A.root.visible = t < cut[0]; B.root.visible = t >= cut[0] && t < cut[1]; C.root.visible = t >= cut[1];
      if (t < cut[0]) { /* he swings down the wall towards us and past us */
        i = 14 + t * 6.4; f = -.42 + .20 * Math.sin(t * 2.4 - .5); put(A, i, f, t, .20 * 2.4 * Math.cos(t * 2.4 - .5) / 6.4); cam.p.copy(on(i + 1.42 - t * .1, f * .72 + .06, 74)); cam.l.copy(at).addScaledVector(n, 46); cam.fov = 48; once('a', function () { sfx('jump', .5); });
      } else if (t < cut[1]) { /* he rides up, over the edge, and is gone */
        k = t - cut[0]; i = 40 + k * 4.6; once('b', function () { blink(); }); q = spot(43.5); cam.fov = 54;
        if (k < .62) { f = -.62 - k * .62; put(B, i, f, t, -.62 / 4.6); } else { once('b2', function () { sfx('jump', .6, .75); }); var m = k - .62, r = spot(i).r, b = on(40 + .62 * 4.6, -1.0), d = spot(42).f; at.set(b.x + d[0] * m * 700 - r[0] * m * 330, b.y + 250 * m - 1500 * m * m, b.z + d[2] * m * 700 - r[2] * m * 330); fw.set(d[0], -.4 - m, d[2]).normalize(); n = new X.Vector3(r[0] * Math.sin(m * 6), Math.cos(m * 6), r[2] * Math.sin(m * 6)); B.stand(at, fw, n, 1, t); once('b3', function () { setTimeout(function () { if (live0()) mark(CROSS, 'no'); sfx('hard_land', .5); buzz(50); }, 420); }); }
        cam.p.copy(on(43.5, -1)).add(new X.Vector3(-q.r[0] * 215, 135, -q.r[2] * 215)); b2.copy(at); b2.y = Math.max(at.y, cam.p.y - 420) + 40; cam.l.copy(b2);
      } else { /* through the finish; the crown comes down on him */
        k = t - cut[1]; once('c', function () { blink(); mark(''); }); var e = 1 - Math.pow(1 - cl(k / 1.25, 0, 1), 2); i = FIN - 5 + e * 8.2; f = 0; put(C, i, f, t, 0); q = spot(i); cam.fov = 50;
        cam.p.copy(on(i + 1.18, .06, 0)); cam.p.y = at.y + 82; cam.l.copy(at).addScaledVector(n, 70); once('c1', function () { setTimeout(function () { if (!live0()) return; mark(FLAG, 'flag'); sfx('finish', .7); rain(70); }, 620); });
        C.gaze(cam.p, dt); crownOn(C, k - .75, dt);
      }
      return t >= cut[2];
    }).finally(function () { if (window.__camHook === hook) window.__camHook = null; window.__film = false; root.classList.remove('film'); mark(''); noCast(); if (crown) crown.visible = false; });
  }
  function live0() { return !!run1 && !quit; }
  var CROSS = '<svg viewBox="0 0 100 100"><path d="M24 24l52 52M76 24L24 76" stroke="#fff" stroke-width="30" stroke-linecap="round"/><path d="M24 24l52 52M76 24L24 76" stroke="#ff3c5a" stroke-width="18" stroke-linecap="round"/></svg>';
  var hv = new X.Vector3();
  function crownOn(s, k, dt) { /* falls onto his head and bounces once */
    if (k < 0 || !s.ready) { crown.visible = false; return; } crown.visible = true; var b = k < .45 ? 1 - Math.pow(k / .45, 2) : Math.abs(Math.sin((k - .45) * 9)) * .16 * Math.exp(-(k - .45) * 5); if (k >= .45 && !s._c) { s._c = 1; sfx('checkpoint', .7, 1.3); }
    s.root.updateMatrixWorld(true); s.bones.head.getWorldPosition(hv); crown.position.copy(hv).addScaledVector(s.up, 11 * 1.4 + b * 170); crown.quaternion.copy(s.root.quaternion); crown.scale.setScalar(.92); crown.rotateY(k * .8);
  }

  /* 1: three stars, one on this side, one on the other */
  function stars() {
    var n = 0, side = 1, miss = 0, si = 0, up1 = new X.Vector3(), pulled = false; el.w.innerHTML = '<div class="k-stars">' + STAR + STAR + STAR + '</div>'; help = 1; title(T(touch() ? 'kt_1' : 'kt_1m'), 'kt_s1'); ride(14, -.12, 760); window.__timeScale = .85; window.__freeze = false; place();
    function place() { var L = here(idx); si = L.i + cl(Math.round(cl(L.v, 700, 1300) * 1.5 / 170), 7, 11); star.position.copy(on(si, side * .36, 105)); star.scale.setScalar(.01); star.visible = true; pulled = false; }
    return loop('stars', function (dt, t) {
      var L = here(idx), d, k; idx = L.i; care(L, dt, 700, true); if (fell(L, dt, 760)) { need = 0; }
      if (star.visible) {
        star.scale.setScalar(Math.min(1, star.scale.x + dt * 4)); up1.copy(g.pos); up1.y += 40; d = star.position.distanceTo(up1); need = side; if (L.f * side > .25 && !(d > 900)) need = 0; if (t > 11.5 || miss > 1) pulled = true;
        if (d < 430 + miss * 260 || pulled) { star.position.lerp(up1, 1 - Math.exp(-(pulled && d < 2400 ? 8 : 5) * dt)); }
        if (d < 150) { var s = scr(star.position), slot = el.w.querySelectorAll('svg')[n]; star.visible = false; burst(s.x, s.y, 34, true); slot.classList.add('on'); sfx('checkpoint', .8, 1 + n * .16); buzz(25); n++; if (n < 3) pop(T('kt_g' + n)); side = -side; miss = 0; hold = t + .28; }
        else if (L.u > si + 1.2 && !pulled) { miss++; place(); }
      } else if (n < 3 && t > hold) place();
      beads.forEach(function (b, j) { k = (j + 1 + (t * 2.2) % 1) / 10; b.visible = star.visible && !off; if (!b.visible) return; var u = L.u + (si - L.u) * k; b.position.copy(on(cl(u, 0, FIN), L.f + (side * .36 - L.f) * soft(k), 22 + 50 * k)); b.material.opacity = Math.sin(k * Math.PI); b.scale.setScalar(.7 + k * .9); });
      guide(L, dt, star.visible ? yawTo(star.position) : aimWall(L, L.f < 0 ? -1 : 1, .36));
      if (n >= 3 && !done1) { done1 = t; pop(T('kt_g3')); noGuide(); sfx('record', .5); } if (done1) noGuide(); return done1 && t > done1 + .9;
    }).finally(function () { if (star) star.visible = false; beads.forEach(function (b) { b.visible = false; }); done1 = 0; });
  }
  var hold = 0, done1 = 0;

  /* ---------- real rides for the demonstrations: worked out in a moment, then shown ---------- */
  function record(o) { /* o: i, f, v, T seconds, aim(L, t), gain, rate */
    var S = window.SkySfx, play = S && S.play, D = 1 / 128, out = [], n, yaw, k; if (S) S.play = function () {}; for (k in g.K) g.K[k] = false;
    try {
      g.restartRun(); g.spawnAt(o.i, o.f < 0 ? -1 : 1, { t: Math.abs(o.f) }, o.v); g.sync(); idx = o.i; yaw = g.state().yaw;
      for (n = 0; n <= o.T * 128; n++) { var L = here(idx); idx = L.i; if (n % 4 === 0) out.push([g.pos.x, g.pos.y, g.pos.z, yaw, L.v, L.u, L.f]); yaw += cl(wrap(o.aim(L, n * D) - yaw) * (o.gain || 9) * D, -(o.rate || 2.4) * D, (o.rate || 2.4) * D); g.setYaw(yaw); g.tick(D); }
    } finally { if (S) S.play = play; } return out;
  }
  function pick(R, t) { var x = cl(t * 32, 0, R.length - 1.001), a = Math.floor(x), k = x - a, p = R[a], q = R[a + 1]; return p.map(function (v, j) { return j === 3 ? v + wrap(q[3] - v) * k : v + (q[j] - v) * k; }); }
  /* cast of [{ ride, col, cls }]; the camera stays behind the slowest, and who is far ahead is drawn nearer than he is, or nobody would see him (his number is the real one). o: T, sub(t) -> text key, slow(t) -> speed of the film, up, back, hand(t) -> -1..1 or null */
  function showRides(n, L, o) {
    var P = new X.Vector3(), l = new X.Vector3(), w = new X.Vector3(), first = true, at = 0; window.__freeze = true; window.__film = true; noGuide(); root.classList.add('demo'); el.red[0].style.opacity = el.red[1].style.opacity = 0;
    if (V) try { V.off(); } catch (e) {} V = null; blink(); L.forEach(function (c, k) { c.s = Skater.make({ color: hex(c.col), key: c.col === ME ? 'kid' : 'b', solid: true }); ctx.scene.add(c.s.root); cast.push(c.s); });
    var hook = window.__camHook = function (c) { if (first) return; c.position.copy(P); c.up.set(0, 1, 0); c.lookAt(l); c.fov = o.fov || 62; };
    return loop(n, function (dt, t) {
      at += dt * (o.slow ? o.slow(at) : 1); var u = 1e9, f = 0, y = 0, q; L.forEach(function (c) { c.now = pick(c.ride, at); if (c.now[5] < u) { u = c.now[5]; y = c.now[1]; } f += c.now[6] / L.length; });
      q = spot(Math.max(0, u - (o.back || 2.7))); f *= .75 * WX; w.set(q.p[0] + q.r[0] * f, y + (o.up || 150), q.p[2] + q.r[2] * f); q = spot(u + 4); l.set(q.p[0] + q.r[0] * f, y + (o.look || 0), q.p[2] + q.r[2] * f); if (first) P.copy(w); else P.lerp(w, 1 - Math.exp(-14 * dt)); first = false;
      L.forEach(function (c, k) {
        var m = c.now; var gap = m[5] - u, z; if (gap > .5) { z = on(u + .5 + 5 * (1 - Math.exp(-(gap - .5) / 5)), m[6], 17); m[0] = z.x; m[1] = z.y; m[2] = z.z; } c.s.ride(m[0], m[1], m[2], m[3], t, null); var s = scr(hv.set(m[0], m[1] + 130, m[2])), e = el.num[k], v = m[4]; c.d = (c.d || 0) + ((v - (c.pv === undefined ? v : c.pv)) / Math.max(dt, .001) - (c.d || 0)) * Math.min(1, dt * 5); c.pv = v;
        e.className = 'k-num on ' + (c.cls || (c.d > 25 ? 'good' : c.d < -25 ? 'bad' : '')); e.textContent = Math.round(v / 10) * 10; e.style.transform = 'translate(' + cl(s.x, 70, innerWidth - 70).toFixed(1) + 'px,' + cl(s.y, innerHeight * .4, innerHeight * .86).toFixed(1) + 'px) translate(-50%,-100%)';
      });
      if (o.sub) tell(o.sub(at)); if (o.each) o.each(at); return at >= o.T;
    }).finally(function () { if (window.__camHook === hook) window.__camHook = null; window.__film = false; root.classList.remove('demo'); el.num[0].className = el.num[1].className = 'k-num'; el.hand.style.opacity = 0; noCast(); });
  }
  function demoHand(x) { el.hand.style.opacity = 1; el.hand.classList.remove('ok'); hd.x += (x - hd.x) * .3; var hw = el.hand.offsetWidth * .30; el.h.style.transform = 'translate(' + (hd.x * hw).toFixed(1) + 'px,0) rotate(' + (hd.x * 9).toFixed(1) + 'deg)'; [0, 1].forEach(function (k) { el.arr[k].className = (k ? 'r' : 'l') + ((k ? x > .3 : x < -.3) ? ' on' : ''); }); }

  /* 2: speed. The same start for two riders, one with a calm hand, one who wiggles; then one who climbs and drops */
  function showSpeed() {
    var calm = record({ i: 6, f: -.42, v: 800, T: 5.6, aim: function (L) { return aimWall(L, -1, .42); } }), wig = record({ i: 6, f: .42, v: 800, T: 5.6, gain: 30, rate: 9, aim: function (L, t) { return aimWall(L, 1, .42) + .6 * Math.sin(t * 6); } }),
      hill = record({ i: 30, f: -.12, v: 1250, T: 3.8, aim: function (L, t) { return aimWall(L, -1, t < 1.5 ? .95 : .15); } });
    el.w.innerHTML = ''; title(T('kt_2d'), touch() ? 'kt_2s' : 'kt_2sm');
    return showRides('demo1', [{ ride: calm, col: ME, cls: 'good' }, { ride: wig, col: RIV[0], cls: 'bad' }], { T: 5.4 }).then(function () { title(T('kt_2d'), 'kt_2e'); return showRides('demo2', [{ ride: hill, col: ME }], { T: 3.7, back: 2 }); });
  }
  function speed() {
    var GOAL = 1500, wob = 0, y0 = null, best = 0, end = 0, show = 800, arrow = 0, pv = 800; help = 0; el.w.innerHTML = '<div class="k-spd"><b>800</b><div class="k-bar"><i></i><b>' + CHECK + '</b></div></div>'; var bar = el.w.querySelector('i'), num = el.w.querySelector('.k-spd>b'), box = el.w.querySelector('.k-bar');
    noBands(); band(8, 88, -.34, -.50, 0x6dff9a, .8); band(8, 88, .34, .50, 0x6dff9a, .8); title(T('kt_2t'), 'kt_2u'); ride(6, -.42, 800); view(); window.__timeScale = 1; window.__freeze = false; blink();
    return loop('speed', function (dt, t) {
      var L = here(idx), s = L.f < 0 ? -1 : 1, y = g.state().yaw, into; idx = L.i; force = !end && t > 15; care(L, dt, t > 15 ? 1520 : 420, false); fell(L, dt, 800); if (y0 !== null && !force) wob = wob * Math.exp(-dt / .7) + Math.abs(wrap(y - y0)); y0 = y; into = -s * L.rel;
      arrow += ((L.v - pv) / Math.max(dt, .001) - arrow) * Math.min(1, dt * 4); pv = L.v; show += (L.v - show) * Math.min(1, dt * 10); num.textContent = Math.round(show / 10) * 10; num.className = arrow > 25 ? 'good' : arrow < -25 ? 'bad' : ''; best = Math.max(best, L.v); bar.style.width = cl((L.v - 500) / (GOAL - 500), 0, 1) * 100 + '%';
      if (!end && t > 1.5 && told() > 1.4) { if (!force && wob > .62) tell('kt_wig', 'bad'); else if (into > .2) tell('kt_wall', 'bad'); else if (into < -.32) tell('kt_down', 'bad'); else if (arrow > 60) tell(t > 6 ? 'kt_2f' : 'kt_yes2', 'good'); else tell('kt_2u'); }
      if (!end && (L.v >= GOAL || t > 21)) { end = t; bar.style.width = '100%'; box.classList.add('on'); pop(T('kt_g2')); burst(innerWidth / 2, innerHeight * .34, 40, true); sfx('record', .5); tell('kt_2f', 'good'); }
      if (end) { noGuide(); return t > end + 1.5; } need = 0; guide(L, dt, aimWall(L, s, .42)); if (L.i > 170) ride(6, -.42, L.v); return false;
    });
  }

  /* 3: stay on the ramp in the bends. The edges are red, the good way is green */
  function stay() {
    var i0 = 94, LEN3 = 62, end = 0, seen = falls, late; noBands(); [-1, 1].forEach(function (s) { band(i0 - 6, 194, .88 * s, s, 0xffffff, .95, true); band(i0 - 6, 194, .30 * s, .52 * s, 0x6dff9a, .75); });
    help = 0; el.w.innerHTML = '<div class="k-bar"><i></i><b>' + CHECK + '</b></div>'; var bar = el.w.querySelector('i'), box = el.w.firstChild; title(T('kt_2'), 'kt_2x'); ride(i0, -.42, 900); window.__timeScale = 1; window.__freeze = false; blink();
    return loop('stay', function (dt, t) {
      var L = here(idx), a = Math.abs(L.f), s = L.f < 0 ? -1 : 1, d = cl((a - .6) / .3, 0, 1), was = off; idx = L.i; late = t > 17 || falls - seen > 2; help = late ? 1 : 0; care(L, dt, late ? 1100 : 600, late); fell(L, dt, 900); if (off && !was) tell('kt_back');
      need = end ? 0 : a > .6 ? -s : 0; el.red[0].style.opacity = s < 0 && !end ? d : 0; el.red[1].style.opacity = s > 0 && !end ? d : 0; bar.style.width = cl((L.u - i0) / LEN3, 0, 1) * 100 + '%';
      if (!end && !off && told() > 1.6) { if (a > .64) tell('kt_high', 'bad'); else tell('kt_2x'); }
      if (!end && (L.u - i0 >= LEN3 || t > 26)) { end = t; bar.style.width = '100%'; box.classList.add('on'); pop(T('kt_g3')); burst(innerWidth / 2, innerHeight * .34, 40, true); sfx('record', .5); }
      if (end) { noGuide(); return t > end + 1; } guide(L, dt, aimWall(L, s, .42)); return false;
    });
  }
  var CHECK = '<svg viewBox="0 0 40 40"><path d="M9 21l8 8 15-17" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  /* 4: change ramps */
  var TURNS = [[226, 1], [248, -1], [270, 1], [292, -1]]; /* where a ramp ends, and on which side the next one is */
  function arrows(e, s) { var f = function (o) { return function (i) { return -s * (.44 - .62 * soft((i - (e - 9)) / 10)) + o; }; }; band(e - 9, e + 1, f(-.13), f(.13), 0xffe04a, 1); }
  function showChange() {
    noBands(); TURNS.forEach(function (q) { arrows(q[0], q[1]); }); var side = -1, R = record({ i: 205, f: -.42, v: 1150, T: 5.6, aim: function (L) { side = lane(L, L.gap < 60 && Math.abs(L.f) > .06 ? 0 : side); return aimWall(L, side, .36); } }), said = 0;
    function to(t) { var u = pick(R, t)[5], k; for (k = 0; k < 4; k++) if (u > TURNS[k][0] - 7 && u < TURNS[k][0] + 1) return TURNS[k][1]; return 0; }
    el.w.innerHTML = ''; title(T('kt_4d'), 'kt_4s');
    return showRides('demo3', [{ ride: R, col: ME, cls: 'good' }], { T: 5.4, back: 2.2, up: 170, slow: function (t) { return to(t) ? .5 : 1; }, each: function (t) { var d = to(t); demoHand(d); if (d && d !== said) { pop(T('kt_now')); sfx('countdown', .5, 1.3); } said = d; } });
  }
  function change() {
    var GOAL = 3, n = 0, k = 0, bad = 0, end = 0, why = '', late = 0, t0 = 0, now = 0; help = 0; el.w.innerHTML = '<div class="k-stars">' + STAR + STAR + STAR + '</div>'; title(T('kt_4t'), 'kt_4s'); ride(204, -.42, 1050); view(); window.__timeScale = 1; window.__freeze = false; blink();
    function again() { why = ''; bad++; t0 = 0; var q = TURNS[k], a = wall(-q[1], q[0] - 1); return { i: Math.max(a[1] + 3, q[0] - 17), s: -q[1] }; }
    return loop('change', function (dt, t) {
      var L = here(idx), q = TURNS[k], lead = 3 + L.v * .35 / 170, s, was = off, zone; idx = L.i; force = bad > 1 && !end || t > 45; care(L, dt, force ? 1000 : 800, false);
      if (!end && fell(L, dt, 1050, again)) { if (!was) { t0 = 0; why = L.u < q[0] - 3 ? 'kt_early' : 'kt_late'; tell(why, 'bad'); } window.__timeScale = 1; need = 0; return false; }
      zone = !end && L.u > q[0] - lead - 1.5 && L.f * q[1] < .08; if (zone && now !== q[0] + bad * 1000) { now = q[0] + bad * 1000; pop(T('kt_now')); sfx('countdown', .5, 1.3); buzz(20); }
      window.__timeScale += ((zone && n < 2 ? .55 : 1) - window.__timeScale) * Math.min(1, dt * 9); need = zone ? q[1] : 0;
      if (!end && L.f * q[1] > .1 && L.gap < 45 && L.u > q[0] - 6 && wall(q[1], L.u)) { t0 += dt; if (t0 > .12 && L.u > q[0] - 1) { t0 = 0; bad = 0; el.w.querySelectorAll('svg')[n].classList.add('on'); n++; k++; sfx('checkpoint', .8, 1 + n * .16); buzz(25); if (n < GOAL) pop(T('kt_g' + n)); tell('kt_soft', 'good'); burst(innerWidth / 2, innerHeight * .34, 26, true); } } else t0 = 0;
      if (told() > 2.6 && !end) tell('kt_4s');
      if (n >= GOAL && !end) { end = t; pop(T('kt_g3')); sfx('record', .5); } if (end) { noGuide(); return t > end + .9; }
      s = zone ? q[1] : L.u > q[0] - lead - 1.5 ? q[1] : -q[1]; guide(L, dt, aimWall(L, s, .4)); return false;
    }).finally(function () { window.__timeScale = 1; });
  }

  /* 5: the race, with two changes. The three are always near him, and none of them is good */
  var LEN = 112;
  function race() {
    var i0 = FIN - LEN, seen = falls, B = [{ f: .20, gap: 1.1 }, { f: -.60, gap: 2.1 }, { f: .02, gap: -.9 }], lead = [[1.4, -3.2], [3.6, -1.5], [-1.2, -5]], end = 0, pl = 4, cnt = 4, t1 = 0; noBands(); arrows(318, 1); arrows(340, -1); help = 0; blink(); ride(i0, -.40, 780); window.__freeze = true; window.__timeScale = 1; title(T('kt_3'), 'kt_5s');
    bots = B.map(function (b, k) { b.i = i0 + b.gap; b.ph = k * 2.1; b.sp = 0; return { id: 'bot' + k, name: ['Coco', 'Luna', 'Rayo'][k], color: RIV[k], alive: true, x: 0, y: 0, z: 0, w: 0, v: 0 }; }); moveBots(0, 0, 0);
    function lie(i, f) { var x = i < 308 ? null : i < 330 ? [318, 1] : [340, -1], a = .2 + Math.abs(f) * .5; if (!x) return f; var k = soft((i - (x[0] - 10)) / 9); return x[1] * a * (2 * k - 1) * 1; }
    el.w.innerHTML = '<div class="k-way"><u></u>' + [3, 2, 1, 0].map(function (c) { return '<i style="background:' + css(c ? RIV[c - 1] : ME) + '" data-c="' + c + '"></i>'; }).join('') + '<b>' + FLAG + '</b></div>'; var dots = {}; el.w.querySelectorAll('i').forEach(function (e) { dots[e.dataset.c] = e; });
    function moveBots(dt, u, myU) { B.forEach(function (b, k) { var gap = lead[k][0] + (lead[k][1] - lead[k][0]) * soft(u * 1.15); if (k === 1 && falls - seen > 2 && u > .7) gap = 1.4; if (dt) { b.sp = cl((myU + gap - b.i) * 420 + 900, 330, 1250); b.i = Math.min(b.i + b.sp * dt / 170, FIN + 4); } var f = lie(b.i, cl(b.f + .13 * Math.sin(b.i * .23 + b.ph), -.8, .8)), p = on(b.i, f, 17), o = bots[k]; o.x = p.x; o.y = p.y; o.z = p.z; o.w = -spot(b.i).th - .13 * .23 * Math.cos(b.i * .23 + b.ph) * WX / 170; o.v = b.sp; }); }
    function at(c, u) { dots[c].style.left = (cl((u - i0) / LEN, 0, 1) * 100).toFixed(2) + '%'; }
    return loop('race', function (dt, t) {
      tags(); var L, n, k; if (t < 2.1) { L = here(idx); k = 3 - Math.floor(t / .7); if (k !== cnt) { cnt = k; el.pop.innerHTML = '<span class="cnt">' + k + '</span>'; sfx('countdown', .6); } need = 0; guide(L, 0, g.state().yaw); hd.x = 0; at(0, L.u); B.forEach(function (b, j) { at(j + 1, b.i); }); return false; }
      if (!t1) { t1 = t; window.__freeze = false; stepAt = performance.now(); pop(T('kt_go')); sfx('countdown', .8, 1.6); }
      L = here(idx); idx = L.i; var u = cl((L.u - i0) / LEN, 0, 1), s = L.f < 0 ? -1 : 1, late = t - t1; help = falls - seen > 1 || late > 20 ? 1 : 0; force = late > 24; if (!end) { care(L, dt, late > 22 ? 1500 : 720, help); fell(L, dt, 950); } moveBots(dt, u, L.u); at(0, L.u); B.forEach(function (b, j) { at(j + 1, b.i); });
      n = 1 + B.filter(function (b) { return b.i > L.u + .3; }).length; if (!end && n !== pl) { if (n < pl && late > .4) { sfx('checkpoint', .5, 1.2); el.place.classList.remove('hop'); void el.place.offsetWidth; el.place.classList.add('hop'); } pl = n; el.place.innerHTML = '<b>' + n + '</b>'; el.place.className = 'k-place on p' + n + (n < 4 && late > .4 ? ' hop' : ''); }
      var to = lane(L, s); need = to !== s ? to : Math.abs(L.f) > .62 ? -s : 0; if (late > .4 && told() > 1.4) tell(to !== s ? 'kt_4s' : 'kt_5s'); el.red[0].style.opacity = s < 0 ? cl((Math.abs(L.f) - .65) / .3, 0, 1) : 0; el.red[1].style.opacity = s > 0 ? cl((Math.abs(L.f) - .65) / .3, 0, 1) : 0;
      if (!end && (L.u >= FIN - .4 || late > 38)) { end = t; race.place = pl; noGuide(); buzz([40, 40, 80]); rain(110); } if (end) { noGuide(); return t > end + .3; } guide(L, dt, aimWall(L, to, .4));
    });
  }

  /* the end: his skater from the front, the crown, confetti */
  function party() {
    var S = actor(ME, 'kid'), won = race.place === 1, i = FIN + 3.2, f = 0, at = on(i, f), n = up(i, f), q = spot(i), fw = new X.Vector3(q.f[0], q.f[1], q.f[2]), side = new X.Vector3(q.r[0], 0, q.r[2]), two = false, shots = 0; unview(); bots = []; blink(); window.__freeze = true; window.__film = true; root.classList.add('party'); el.top.classList.remove('on'); el.place.className = 'k-place'; el.pop.innerHTML = ''; sfx(won ? 'record' : 'finish', .8);
    tell(''); title(T(won ? 'kt_win' : 'kt_two')); el.w.innerHTML = '';
    var hook = window.__camHook = function (c, now, dt) { var k = party.t || 0, a = .55 - soft(k / 3.6) * .8, r = 250 - soft(k / 1.2) * 40; c.position.copy(at).addScaledVector(fw, Math.cos(a) * r).addScaledVector(side, Math.sin(a) * r + 20); c.position.y += 96; if (window.Hero && Hero.clear) Hero.clear(c.position); c.up.set(0, 1, 0); hv.copy(at).addScaledVector(n, 74); c.lookAt(hv); c.fov = 46; };
    return loop('party', function (dt, t) {
      party.t = t; S.stand(at, fw, n, Math.max(0, Math.sin(t * 5)) * .5, t); S.gaze(ctx.camera.position, dt); crownOn(S, t - .25, dt); if (t > .5 + shots * .9 && shots < 3) { shots++; rain(70); }
      if (!two && t > 2) { two = true; title(T('kt_end')); el.w.innerHTML = '<div class="k-sum">' + ['kt_r1', 'kt_r2', 'kt_r3'].map(function (k, n) { return '<span><b>' + (n + 1) + '</b>' + T(k) + '</span>'; }).join('') + '</div>'; sfx('checkpoint', .6, 1.25); } return t > 6.6;
    }).finally(function () { if (window.__camHook === hook) window.__camHook = null; window.__film = false; });
  }

  /* ---------- from the first tap to the last ---------- */
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function run(o) {
    if (run1) return run1; o = o || {}; if (!bind()) return Promise.resolve(false);
    var map0 = window.__mapInfo ? __mapInfo().id : '', w0 = ls('skysurf_theme') || WORLD, race0 = window.__race, menu = $('overlay') && $('overlay').style.display !== 'none', ghost = false, ts0 = window.__timeScale, done = false, go = $('go'), mode = window.ModeFlow && ModeFlow.mode && ModeFlow.mode();
    quit = false; times = []; falls = 0; taken = false; help = 1; ME = o.color !== undefined ? o.color : ls('skysurf_cup_color') !== null ? cl(parseInt(ls('skysurf_cup_color')) || 0, 0, 11) : 3; RIV = [0, 1, 2, 3].filter(function (c) { return c !== ME; }).slice(0, 3); F.ever = F.down = false; F.id = undefined; F.at = -1e9; ui(); root.className = 'on'; html.classList.add('kt', 'tut'); el.exit.textContent = T('kt_exit'); el.exit.style.display = o.exit ? 'block' : 'none'; el.top.classList.remove('on'); el.pop.innerHTML = el.w.innerHTML = ''; noGuide(); el.h.innerHTML = touch() ? HAND : MOUSE; root.classList.toggle('pc', !touch());
    run1 = (async function () {
      try {
        window.__race = mine = { kids: true, esc: function () { if (o.exit) quit = true; } }; window.__freeze = true; try { if (window.Ghost && Ghost.enabled()) { ghost = true; Ghost.setEnabled(false); } } catch (e) {}
        if (go && mode !== 'multi' && mode !== 'hot' && (!navigator.userActivation || navigator.userActivation.isActive)) go.click(); /* sound, full screen and the mouse all need a tap: this one */
        var body = window.Skater.load(); if (map0 !== MAP_ID || w0 !== WORLD) { ls('skysurf_kid_prev', map0 + '|' + w0); await window.__changeMap(MAP_ID, { theme: WORLD, cover: true, title: T('kt_load') }); }
        await Promise.race([Promise.resolve(body).catch(function () {}), wait(8000)]); if (quit) throw new Error('quit'); bind(); WALLS = (window.SkyMaps || []).filter(function (m) { return m.id === MAP_ID; })[0].walls; window.__freeze = true; build(); g.start(); live = true;
        await film(); blink(); view(); await stars(); await showSpeed(); await speed(); await stay(); await showChange(); await change(); await race(); await party(); done = true; ls('skysurf_kidtut', '1');
      } catch (e) { if (!e || e.message !== 'quit') { console.error('KidsTutorial', e); done = true; ls('skysurf_kidtut', '1'); } } /* a fault of ours must never keep anybody out of the race */
      if (mine && window.__race !== mine) taken = true; live = false; cancelAnimationFrame(raf); if (!taken) try { g.restartRun(); } catch (e) {} /* before __race goes, or the ride through the finish would count as a normal one */ unview(); try { tidy(); } catch (e) { console.warn(e); } bits = []; window.__timeScale = ts0 || 1; if (ghost) try { Ghost.setEnabled(true); } catch (e) {}
      if (taken) { ls('skysurf_kid_prev', null); if (window.__race === mine) window.__race = race0; window.__freeze = false; root.className = ''; html.classList.remove('kt', 'tut'); run1 = null; return done; }
      window.__race = null;
      if (menu) try { g.pause(); } catch (e) {} root.className = 'on bye';
      if (ls('skysurf_kid_prev')) { await window.__changeMap(map0, { theme: w0, cover: true, title: 'SKYSURF' }); ls('skysurf_kid_prev', null); } else g.restartRun();
      window.__freeze = false; window.__race = race0; root.className = ''; html.classList.remove('kt', 'tut'); if (menu) try { document.exitPointerLock(); } catch (e) {} run1 = null; return done;
    })(); return run1;
  }
  function offer() { /* a new player pressed PLAY */
    if (!bind()) return; ui(); var d = document.createElement('div'); d.id = 'ktAsk'; d.className = 'race-ui'; d.innerHTML = '<div><h2>' + T('kt_new') + '</h2><button type="button" class="go">' + T('kt_yes') + '</button><button type="button">' + T('kt_no') + '</button></div>';
    ['pointerdown', 'mousedown', 'touchstart'].forEach(function (n) { d.addEventListener(n, function (e) { e.stopPropagation(); }, { passive: true }); });
    d.addEventListener('click', function (e) { e.stopPropagation(); var b = e.target.closest('button'); if (!b) return; d.remove(); if (b.classList.contains('go')) run({ exit: true }); else { ls('skysurf_tut', 'skipped'); $('go').click(); } }); document.body.appendChild(d); window.Skater.load();
  }
  window.KidsTutorial = { run: run, offer: offer, done: function () { return ls('skysurf_kidtut') === '1'; }, active: function () { return !!run1; }, live: function () { return !!run1 && live; }, _state: function () { return { name: name, times: times, falls: falls, place: race.place, view: V === Own ? 'own' : V ? 'RaceView' : '', hand: hd.drive, need: need, idle: idle() }; } };
})();
