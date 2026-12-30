/* Your own skater, seen from outside. In the ride you look through his eyes, so he only shows when the camera leaves his head:
   - the pause screen: time stops, the camera pulls out and circles him, then your last seconds play again, filmed from outside. RESUME flies back in
   - the intro flight and the finish (cinematic.js) call Hero.at(camera, now, cheer), which puts him where the player is, for that one picture; with cheer he celebrates
   He wears the colour the others see (online, taking turns) or his own clothes, and holds the knife you picked.
   Needs from game.js: window.__onStep (after every step of the physics), window.__camHook, window.__freeze, and window.__film (no speed lines, no blur). */
(function () {
  'use strict';
  var T = window.THREE, html = document.documentElement, $ = function (id) { return document.getElementById(id); }, ov = $('overlay');
  if (!T || !ov || !window.Skater) return;
  var g = function () { return window.__g; }, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function cl(x, a, b) { return Math.max(a, Math.min(b, x)); }
  function soft(x) { x = cl(x, 0, 1); return x * x * (3 - 2 * x); }
  function glide(x) { x = cl(x, 0, 1); return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; }

  /* ---------- who he is ---------- */
  var me = null, sig = '', seen = -1e9, v1 = new T.Vector3(), HEAD = 74;
  function look() {
    var o = { knife: window.__knifeId, near: 1 }; if (window.__who) o.who = window.__who; /* another body: skater/cloth.js */ try { o.finish = parseInt(localStorage.getItem('skysurf_skin')) || 0; } catch (e) {}
    try { var M = window.Multiplayer && Multiplayer.look && Multiplayer.look(), H = window.HotSeat && HotSeat.state(); if (M) { o.color = M.color; o.key = M.key; } else if (H && H.active) { o.color = H.players[H.cur].color; o.key = H.players[H.cur].name; } } catch (e) {}
    return o;
  }
  function body() { /* the same one as long as his clothes and knife stay the same */
    var o = look(), s = [o.who, o.color, o.key, o.knife, o.finish].join('|'), sc = window.__ctx && window.__ctx.scene; if (!sc) return null;
    if (me && s !== sig) drop(); if (!me) { me = Skater.make(o); sig = s; } if (me.root.parent !== sc) sc.add(me.root); return me;
  }
  function drop() { if (!me) return; if (me.root.parent) me.root.parent.remove(me.root); me.dispose(); me = null; }
  function hide() { if (me && me.root.parent) me.root.parent.remove(me.root); if (me) me.lt = -1; }
  function veil(cam) { v1.copy(me.root.position).addScaledVector(me.up, HEAD); me.veil(soft((v1.distanceTo(cam.position) - 46) / 50)); } /* never in front of your eyes when the camera leaves or enters his head */
  function clear(v) { var h = Skater.ready() && Skater._ground(v, 34); if (h) v.addScaledVector(h.n, 34 - h.d); return v; } /* a camera never inside a ramp */
  function at(cam, now, cheer) { if (!Skater.ready()) { Skater.load(); return; } var G = g(), p = G.pos; if (!body()) return; seen = performance.now(); me.gaze(null); me.ride(p.x, p.y, p.z, G.state().yaw, now / 1000, null); if (cheer) me.cheer(.4); veil(cam); }

  /* ---------- the last seconds, written down while you ride ---------- */
  var RATE = 64, KEEP = 6, LEN = RATE * KEEP, buf = new Float64Array(LEN * 4), head = 0, count = 0, odd = 0, stepAt = -1e9, asked = 0;
  window.__onStep = function () {
    if ((odd ^= 1)) return; var G = g(), p = G.pos, i = head * 4, l = ((head + LEN - 1) % LEN) * 4; stepAt = performance.now(); if (!asked) { asked = 1; setTimeout(function () { Skater.load(); }, 2500); }
    if (count && Math.abs(p.x - buf[l]) + Math.abs(p.y - buf[l + 1]) + Math.abs(p.z - buf[l + 2]) > 400) count = 0; /* a respawn or a teleport: the film starts again after it */
    buf[i] = p.x; buf[i + 1] = p.y; buf[i + 2] = p.z; buf[i + 3] = G.state().yaw; head = (head + 1) % LEN; if (count < LEN) count++;
  };
  var P = [0, 0, 0, 0];
  function film(t) { /* where he was t seconds after the film starts, smoothly between the notes */
    var x = cl(t * RATE, 0, count - 1), i = Math.max(0, Math.min(count - 2, Math.floor(x))), f = x - i, k, n = function (j) { return ((head - count + cl(j, 0, count - 1) + LEN * 2) % LEN) * 4; }, a = n(i - 1), b = n(i), c = n(i + 1), d = n(i + 2);
    for (k = 0; k < 4; k++) { var A = buf[a + k], B = buf[b + k], C = buf[c + k], E = buf[d + k]; P[k] = k === 3 ? B + (C - B) * f : .5 * (2 * B + (C - A) * f + (2 * A - 5 * B + 4 * C - E) * f * f + (3 * B - A - 3 * C + E) * f * f * f); }
    return P;
  }

  /* ---------- the cameras ---------- */
  /* angle: 0 = straight in front of him, 90 = at his side, 180 = behind; from -> to while the shot lasts. r = how far, h = higher or lower than his chest */
  var SHOTS = {
    hero: { a: [26, 88], r: [196, 176], h: [8, 26], fov: 39, face: 1, s: 7 },
    side: { a: [104, 62], r: [232, 206], h: [24, 10], fov: 47 },
    front: { a: [14, 34], r: [214, 158], h: [-8, 6], fov: 56, face: 1 },
    back: { a: [158, 128], r: [230, 196], h: [58, 26], fov: 56 }
  };
  var on = false, stage = '', shot = null, sideOf = 1, clock = 0, t0 = 0, rt = 0, ride = 0, turns = 0, spin = -1, len = 0, pull = 0, near = 1;
  var fp = { p: new T.Vector3(), q: new T.Quaternion(), fov: 74 }, from = { p: new T.Vector3(), q: new T.Quaternion(), fov: 74 }, c = new T.Vector3(), up = new T.Vector3(), fw = new T.Vector3(), rt3 = new T.Vector3(), eye = new T.Vector3(), aim = new T.Vector3(), q2 = new T.Quaternion(), probe = new T.Vector3();
  function frameOf(dt) { /* a camera on a drone: it follows him a little late, so his own movements stay visible */
    var u = me.up, f = v1.copy(me.f).addScaledVector(me.up, -me.f.dot(me.up)); if (f.lengthSq() < 1e-4) f.copy(fw); f.normalize(); var k = dt === null ? 1 : 1 - Math.exp(-5 * dt); up.lerp(u, k).normalize(); fw.lerp(f, k).normalize(); rt3.crossVectors(fw, up).normalize(); c.copy(me.root.position).addScaledVector(me.up, 44);
  }
  function put(S, k, side, out) { var a = (S.a[0] + (S.a[1] - S.a[0]) * k) * Math.PI / 180, r = S.r[0] + (S.r[1] - S.r[0]) * k; return out.copy(c).addScaledVector(fw, Math.cos(a) * r).addScaledVector(rt3, Math.sin(a) * r * side).addScaledVector(up, S.h[0] + (S.h[1] - S.h[0]) * k); }
  function free(e) { for (var i = 2; i < 13; i++) if (Skater._ground(probe.copy(c).lerp(e, i / 12), 14)) return (i - 1) / 12; return 1; } /* how much of the way from him to the camera has no ramp in it */
  function blocked(e) { return free(e) < 1; }
  function pickSide(S) { /* his right side is his chest, so that one if the ramp leaves room; and rather with the sky behind him than a wall */
    var best = 1, bn = 1e9; [1, -1].forEach(function (d) { var s = d < 0 ? .7 : 0; [0, .5, 1].forEach(function (k) { put(S, k, d, eye); if (blocked(eye)) s++; for (var i = 1; i < 5; i++) if (Skater._ground(probe.copy(c).lerp(eye, -i * .7), 70)) { s += .3; break; } }); if (s < bn) { bn = s; best = d; } }); return best;
  }
  function start(name) { shot = SHOTS[name]; sideOf = pickSide(shot); t0 = clock; near = 1; }
  function frame(cam, k, zoom) { /* he stands beside the panel, not behind it */
    put(shot, k, sideOf, eye); var w = free(eye); if (w < .75) { put(shot, k, -sideOf, eye); var w2 = free(eye); if (w2 > w + .15) { sideOf = -sideOf; w = w2; } else put(shot, k, sideOf, eye); }
    near += (w - near) * (w < near ? 1 : .06); if (near < 1) eye.lerpVectors(c, probe.copy(eye), Math.max(.42, near)); var h = Skater._ground(eye, 26); /* a ramp in the way: the other side, or closer */ if (h) eye.addScaledVector(h.n, 26 - h.d); cam.position.copy(eye); cam.up.set(0, 1, 0); aim.copy(c).addScaledVector(up, -4); cam.lookAt(aim); cam.fov = shot.fov * (zoom || 1);
    if (cam.aspect < .68) cam.fov = Math.atan(Math.tan(cam.fov * Math.PI / 360) * Math.min(1.5, .68 / cam.aspect)) * 360 / Math.PI; /* upright phone: both arms in the picture */
    var wide = cam.aspect > 1, t = Math.tan(cam.fov * Math.PI / 360); if (wide) cam.rotateY(Math.atan(.36 * t * cam.aspect)); else cam.rotateX(-Math.atan(.36 * t));
  }
  function hero() { stage = 'hero'; var i, t; me.lt = -1; for (i = 50; i >= 0; i--) { t = Math.max(0, len - i / 60); film(t); ride += 1 / 60; me.ride(P[0], P[1], P[2], P[3], ride, null); } frameOf(null); start('hero'); spin = clock + 1.7; tag(false); } /* he takes the pose of the moment you paused */
  function replay() { stage = 'replay'; rt = 0; me.lt = -1; ride += 1; film(0); me.ride(P[0], P[1], P[2], P[3], ride, null); frameOf(null); start('side'); tag(true); }

  function hook(cam, now, dt) {
    var G = g(), S = G.state(); fp.p.copy(cam.position); fp.q.copy(cam.quaternion); fp.fov = cam.fov; if (window.View3D) View3D.pose(fp); dt = cl(dt, 0, .05); clock += dt; seen = performance.now();
    if (!body() || (hot() && !html.classList.contains('hs-on')) || S.finished) { close(); return; }
    if (stage === 'in' || stage === 'hero') {
      if (stage === 'in' && !me.ready) return; if (stage === 'in') hero();
      var k = (clock - t0) / shot.s; me.pose(dt); if (clock > spin && !calm) { spin = clock + 4.2; me.spin(); }
      frame(cam, calm ? .35 : soft(k) * .35 + cl(k, 0, 1) * .65, 1);
      if (pull < 1) { pull = Math.min(1, pull + dt / (calm ? .01 : 1.05)); var e = glide(pull); cam.position.lerpVectors(fp.p, probe.copy(cam.position), e); q2.copy(cam.quaternion); cam.quaternion.copy(fp.q).slerp(q2, e); cam.fov = fp.fov + (cam.fov - fp.fov) * e; }
      me.gaze(cam.position, dt); veil(cam); if (k >= 1 && !calm && len > 2) replay(); else if (k >= 1 && !calm) hero();
    } else if (stage === 'replay') {
      var r = .55 * cl((len - rt) / .5, .05, 1), third = len / 3, was = Math.floor(rt / third); rt += dt * r; ride += dt * r; film(rt); me.ride(P[0], P[1], P[2], P[3], ride, null); frameOf(dt * r * 2.2);
      var is = Math.min(2, Math.floor(rt / third)); if (is !== was && is < 3) { frameOf(null); start(['side', 'front', 'back'][is]); }
      frame(cam, (rt - is * third) / third, 1); me.gaze(shot.face ? cam.position : null, dt); veil(cam); if (rt >= len - .03) { turns++; hero(); }
    } else if (stage === 'out') {
      pull = Math.min(1, pull + dt / (calm ? .01 : .55)); var o = glide(pull); cam.position.lerpVectors(from.p, fp.p, o); cam.quaternion.copy(from.q).slerp(fp.q, o); cam.fov = from.fov + (fp.fov - from.fov) * o; me.pose(dt); me.gaze(null, dt); veil(cam);
      if (pull >= 1 && (G.playing() || performance.now() - outAt > 3000)) close();
    }
  }

  /* ---------- the panel ---------- */
  var css = document.createElement('style'); css.textContent = [
    '#psBox{position:absolute;inset:0;display:none;align-items:center;padding:max(16px,var(--sat,0px)) max(20px,calc(var(--sar,0px) + 12px)) max(16px,var(--sab,0px)) max(6.5vw,calc(var(--sal,0px) + 20px));box-sizing:border-box}',
    'html.ps-on #psBox{display:flex}html.ps-on #overlay .mn-shell,html.ps-on #modeScr,html.ps-on #inpSw,html.ps-on #mpBack{display:none!important}',
    'html.ps-on #overlay{background:linear-gradient(90deg,rgba(10,10,12,.82) 0%,rgba(10,10,12,.58) 24%,rgba(10,10,12,0) 52%);overflow:hidden!important}',
    'html.ps-on #minimap,html.ps-on #hsHud,html.ps-on #mpHud{visibility:hidden}',
    '#psBox .ps-in{width:clamp(236px,27vw,340px);display:flex;flex-direction:column;gap:clamp(10px,2.4vh,18px)}',
    '#psBox h2{margin:0;font:800 calc((clamp(46px,min(7vw,15vh),92px))*0.72)/.9 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;letter-spacing:-.04em;color:#fff}',
    '#psBox .ps-map{margin-top:8px;font:600 12px system-ui,sans-serif;letter-spacing:0;font-size:14px;color:rgba(255,255,255,.66);white-space:nowrap}',
    '#psBox dl{display:flex;gap:clamp(16px,2vw,28px);margin:0}#psBox dt{font:600 10px system-ui,sans-serif;letter-spacing:0;font-size:12px;color:rgba(238,240,246,.6)}#psBox dd{margin:3px 0 0;font:700 clamp(17px,1.7vw,22px)/1 system-ui,sans-serif;font-variant-numeric:tabular-nums;color:#fff}',
    '#psBox button{border:0;border-radius:6px;cursor:pointer;color:#fff;font:600 14px system-ui,sans-serif;min-height:44px;transition:transform .15s,background .15s,filter .15s}#psBox button:active{transform:scale(.97)}',
    '#psBox .ps-go{padding:clamp(10px,2.2vh,16px) 22px;background:var(--mA,#fff);color:#0e0e10;text-align:left;font:800 calc((clamp(26px,min(3vw,7.4vh),34px))*0.72)/1.1 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;letter-spacing:-.02em}#psBox .ps-go:hover{filter:brightness(1.07);transform:none}',
    '#psBox kbd{display:inline-block;margin-left:9px;padding:3px 7px 2px;border-radius:5px;background:rgba(255,255,255,.14);font:600 10.5px/1.2 system-ui,sans-serif;letter-spacing:.06em;color:rgba(255,255,255,.82);vertical-align:1px}#psBox .ps-go kbd{float:right;margin-top:.62em;background:rgba(26,16,48,.12);color:rgba(26,16,48,.72);font-style:normal}html.touch #psBox kbd{display:none}',
    '#psBox .ps-row{display:flex;gap:10px}#psBox .ps-row button{flex:1;background:rgba(18,18,21,.7);border:1px solid rgba(255,255,255,.2)}#psBox .ps-row button:hover{background:rgba(50,50,56,.85)}#psBox button:focus-visible{outline:2px solid #fff;outline-offset:2px}',
    '#psBox .ps-in>*{animation:psIn .5s cubic-bezier(.2,.8,.2,1) both}#psBox .ps-in>:nth-child(2){animation-delay:.06s}#psBox .ps-in>:nth-child(3){animation-delay:.12s}#psBox .ps-in>:nth-child(4){animation-delay:.18s}@keyframes psIn{from{opacity:0;transform:translateX(-26px)}to{opacity:1;transform:none}}',
    '#psBox .ps-tag{position:absolute;right:max(20px,calc(var(--sar,0px) + 14px));bottom:max(16px,calc(var(--sab,0px) + 10px));display:flex;align-items:center;gap:8px;font:700 12px system-ui,sans-serif;letter-spacing:.18em;color:#fff;text-shadow:0 1px 6px rgba(0,0,0,.7);opacity:0;transition:opacity .3s}#psBox .ps-tag.on{opacity:.92}#psBox .ps-tag i{width:9px;height:9px;border-radius:50%;background:#ff4757;animation:psDot 1.1s infinite}@keyframes psDot{50%{opacity:.25}}',
    '@media (orientation:portrait){html.ps-on #overlay{background:linear-gradient(0deg,rgba(10,10,12,.86) 0%,rgba(10,10,12,.6) 34%,rgba(10,10,12,0) 60%)}#psBox{align-items:flex-end;padding:20px 24px max(64px,calc(var(--sab,0px) + 56px))}#psBox .ps-in{width:100%;max-width:440px;margin:0 auto}}',
    'html.ps-out #overlay{opacity:0!important;pointer-events:none;animation:none!important;transition:opacity .25s}'
  ].join('\n'); document.head.appendChild(css);
  var box = document.createElement('div'); box.id = 'psBox';
  box.innerHTML = '<div class="ps-in"><div><h2>Paused</h2><div class="ps-map"></div></div><dl><div><dt>Time</dt><dd></dd></div><div><dt>Speed</dt><dd></dd></div><div class="ps-best"><dt>Best</dt><dd></dd></div></dl><button type="button" class="ps-go">Resume<kbd></kbd></button><div class="ps-row"><button type="button" class="ps-re">Restart<kbd>Space</kbd></button><button type="button" class="ps-menu">Menu</button></div></div><div class="ps-tag"><i></i>REPLAY</div>';
  ov.appendChild(box); var q = function (s) { return box.querySelector(s); };
  ['click', 'pointerdown', 'mousedown', 'touchstart'].forEach(function (n) { box.addEventListener(n, function (e) { e.stopPropagation(); }, { passive: true }); });
  function tag(v) { q('.ps-tag').classList.toggle('on', v); }
  function fmt(t) { var m = Math.floor(t / 60), s = t - m * 60; return m + ':' + (s < 10 ? '0' : '') + s.toFixed(2); }
  function fill() {
    var G = g(), I = window.__mapInfo ? __mapInfo() : { id: '', name: '' }, w = $('themeSel'), o = w && w.options[w.selectedIndex], d = box.querySelectorAll('dd'), b = 0; try { b = parseFloat(localStorage.getItem('skysurf_best_' + I.id)) || 0; } catch (e) {}
    q('.ps-map').textContent = I.name + (o ? ' · ' + o.textContent.replace(/\s*\(default\)/i, '') : ''); d[0].textContent = fmt(G.state().runTime); d[1].textContent = Math.round(Math.hypot(G.vel.x, G.vel.z)); d[2].textContent = b ? fmt(b) : ''; q('.ps-best').style.display = b ? '' : 'none'; q('.ps-re').style.display = window.__noRestart ? 'none' : ''; q('.ps-go kbd').textContent = window.__mouseOurs && window.__mouseOurs() ? 'Esc' : 'Enter';
  }

  /* ---------- pausing and going on ---------- */
  var outAt = 0, ticket = 0;
  function hot() { return window.ModeFlow && ModeFlow.mode() === 'hot'; }
  function mine() { /* paused by the player in the middle of a ride, not by a results card, the tutorial or the end of a turn */
    var G = g(), S = G && G.state(), l = ((head + LEN - 1) % LEN) * 4, C = html.classList; if (!S || S.finished || !Skater.ready() || performance.now() - stepAt > 6000 || window.__camHook && !(window.View3D && View3D.running()) || window.__freeze) return false;
    if (!count || Math.abs(G.pos.x - buf[l]) + Math.abs(G.pos.y - buf[l + 1]) + Math.abs(G.pos.z - buf[l + 2]) > 400) { count = 0; odd = 1; window.__onStep(); } /* paused right after a fall or a restart: no replay yet, but he is there */
    return !(C.contains('tut') || C.contains('rs-on') || C.contains('cin-on') || C.contains('booting') || (hot() && !C.contains('hs-on')));
  }
  function open() {
    if (on || !mine() || !body()) return; on = true; stage = 'in'; pull = 0; turns = 0; clock = 0; len = (count - 1) / RATE; me.veil(0); fill(); html.classList.add('ps-on'); window.__film = true; window.__camHook = hook; try { q('.ps-go').focus({ preventScroll: true }); } catch (e) {}
  }
  function close() { /* back to the ride, or to the plain menu if the overlay is still there */
    if (!on) return; on = false; stage = ''; ticket++; html.classList.remove('ps-on', 'ps-out'); tag(false); window.__film = false; if (window.__camHook === hook) window.__camHook = null; if (outAt) window.__freeze = false; outAt = 0; hide();
  }
  function go() { /* when the browser itself took the mouse away, it only hands it back a second later */
    var n = ++ticket, wait = html.classList.contains('touch') || !window.__mouseWait ? 0 : window.__mouseWait(); html.classList.add('ps-out');
    setTimeout(function () { if (n !== ticket) return; if (hot()) { if (window.__lock) window.__lock(); g().start(); } else $('go').click(); setTimeout(function () { if (n === ticket) html.classList.remove('ps-out'); }, 1500); }, wait);
  }
  function resume() {
    if (!on || stage === 'out') return; var cam = window.__ctx.camera; if (stage === 'replay') { hero(); shot = SHOTS.back; sideOf = pickSide(shot); frame(cam, 1, 1); }
    from.p.copy(cam.position); from.q.copy(cam.quaternion); from.fov = cam.fov; stage = 'out'; pull = 0; outAt = performance.now(); window.__freeze = true; tag(false); go();
  }
  q('.ps-go').addEventListener('click', resume);
  q('.ps-menu').addEventListener('click', close);
  function again() { if (!on || stage === 'out') return; close(); count = 0; g().restartRun(); go(); }
  q('.ps-re').addEventListener('click', again);
  /* Space and T: from the start again. Enter and Esc: go on. Esc only if the game itself let go of the mouse: if the browser did, it wants a click or another key before it hands the mouse back */
  addEventListener('keydown', function (e) { /* Esc once more while the ride is only just coming back: he wants the pause after all */
    if (!on || stage !== 'out' || e.repeat || e.code !== 'Escape') return; e.preventDefault(); e.stopImmediatePropagation(); var t0 = performance.now(); (function stop() { if (g().playing() && !on) g().pause(); else if (performance.now() - t0 < 2500) setTimeout(stop, 30); })();
  }, true);
  addEventListener('keydown', function (e) {
    var c = e.code, a = document.activeElement, start = c === 'Space' || c === 'KeyT'; if (!on || stage === 'out' || e.repeat || e.metaKey || e.ctrlKey || e.altKey || !(start || c === 'Enter' || c === 'Escape')) return;
    if ((c === 'Space' || c === 'Enter') && a && a !== q('.ps-go') && box.contains(a) && a.tagName === 'BUTTON') return; /* somebody walks through the buttons with Tab */
    e.preventDefault(); e.stopImmediatePropagation(); if (c === 'Escape' && !(window.__mouseOurs && window.__mouseOurs())) return; if (start && !window.__noRestart) again(); else resume();
  }, true);
  addEventListener('skysurf:map', function () { close(); count = 0; stepAt = -1e9; }); /* another track under his feet: nothing to pause or to replay yet */
  var up0 = ov.style.display !== 'none';
  new MutationObserver(function () { var u = ov.style.display !== 'none'; if (u === up0) return; up0 = u; if (u && on && stage === 'out') { html.classList.remove('ps-out'); window.__freeze = false; outAt = 0; hero(); pull = 1; fill(); } else if (u) open(); else if (on && stage !== 'out') close(); else if (!on) html.classList.remove('ps-out'); }).observe(ov, { attributes: true, attributeFilter: ['style'] });
  (function tidy() { requestAnimationFrame(tidy); if (on && window.__camHook !== hook) { var f = window.__freeze; close(); window.__freeze = f; } if (me && me.root.parent && performance.now() - seen > 120) hide(); })();

  window.Hero = { at: at, look: look, clear: clear, off: function () { if (me && me.root.parent) hide(); }, open: open, close: close, resume: resume, state: function () { return { on: on, stage: stage, shot: shot, seconds: len, me: me }; } };
})();
