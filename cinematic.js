/* Cinematics: pre-race track flyover + 3-2-1-GO, and a finish celebration (orbit cam + banner + confetti).
   Uses game.js hooks: window.__camHook(camera, now, dt) overrides the camera for a frame, window.__freeze stops physics.
   API: Cinematic.intro({title, sub, countdown:true, until:ms epoch}) -> Promise ; Cinematic.finish({time, delta, label}) */
(function () {
  'use strict';
  var css = document.createElement('style');
  css.textContent = [
    '#cin{position:fixed;inset:0;z-index:60;pointer-events:none;font-family:system-ui,-apple-system,sans-serif;color:#fff}',
    '#cin .bars:before,#cin .bars:after{content:"";position:absolute;left:0;right:0;height:0;background:#000;transition:height .5s ease}',
    '#cin .bars:before{top:0}#cin .bars:after{bottom:0}',
    '#cin.on .bars:before,#cin.on .bars:after{height:9vh}',
    '#cin .ttl{position:absolute;left:calc(6vw + var(--sal,0px));bottom:13vh;opacity:0;transform:translateX(-40px);transition:all .7s cubic-bezier(.2,.8,.2,1)}',
    '#cin.on .ttl{opacity:1;transform:none}',
    '#cin .ttl b{display:block;font:900 clamp(30px,6vw,64px)/1 system-ui;letter-spacing:.04em;text-shadow:0 4px 30px rgba(0,0,0,.6);font-style:italic}',
    '#cin .ttl span{display:inline-block;margin-top:10px;padding:5px 12px;border-radius:8px;background:rgba(94,231,255,.18);border:1px solid rgba(94,231,255,.5);font:800 12px system-ui;letter-spacing:.18em;text-transform:uppercase}',
    '#cin .skip{position:absolute;right:calc(4vw + var(--sar,0px));bottom:calc(9vh + 14px);font:700 11px system-ui;letter-spacing:.14em;opacity:.7;text-transform:uppercase}',
    '#cin .cd{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font:900 clamp(90px,22vw,220px)/1 system-ui;font-style:italic;text-shadow:0 0 40px rgba(94,231,255,.8),0 6px 0 rgba(0,0,0,.35)}',
    '#cin .cd i{font-style:inherit;animation:cinPop .9s ease-out forwards}',
    '#cin .cd i.go{color:#8dff7a;text-shadow:0 0 50px rgba(141,255,122,.9),0 6px 0 rgba(0,0,0,.35)}',
    '@keyframes cinPop{0%{transform:scale(2.2);opacity:0}25%{transform:scale(1);opacity:1}80%{opacity:1}100%{transform:scale(.8);opacity:0}}',
    '#cin .fin{position:absolute;left:0;right:0;top:20vh;text-align:center}',
    '#cin .fin b{display:inline-block;font:900 clamp(44px,10vw,110px)/1 system-ui;font-style:italic;letter-spacing:.06em;background:linear-gradient(90deg,#fff,#ffd45e,#fff);-webkit-background-clip:text;background-clip:text;color:transparent;animation:cinSlam .6s cubic-bezier(.2,1.6,.4,1) both;filter:drop-shadow(0 6px 18px rgba(0,0,0,.5))}',
    '#cin .fin .t{margin-top:8px;font:800 clamp(22px,4vw,38px) ui-monospace,monospace;animation:cinUp .5s .25s both}',
    '#cin .fin .d{display:inline-block;margin-top:8px;padding:4px 14px;border-radius:10px;font:800 clamp(16px,2.6vw,24px) ui-monospace,monospace;animation:cinUp .5s .45s both}',
    '#cin .fin .d.g{background:rgba(60,200,90,.85)}#cin .fin .d.r{background:rgba(230,60,70,.85)}#cin .fin .d.n{background:rgba(40,60,110,.8)}',
    '#cin .fin .l{margin-top:10px;font:800 13px system-ui;letter-spacing:.2em;text-transform:uppercase;opacity:.9;animation:cinUp .5s .6s both}',
    '@keyframes cinSlam{0%{transform:scale(3) skewX(-12deg);opacity:0}100%{transform:none;opacity:1}}',
    '@keyframes cinUp{0%{transform:translateY(20px);opacity:0}100%{transform:none;opacity:1}}',
    'html.cin-on #hud,html.cin-on #help,html.cin-on #minimap,html.cin-on #hsHud,html.cin-on #tc{opacity:0!important;transition:opacity .3s}',
    '#cin canvas{position:absolute;inset:0;width:100%;height:100%}'
  ].join('');
  document.head.appendChild(css);
  var root = null, conf = null;
  function ui() {
    if (root) return root;
    root = document.createElement('div'); root.id = 'cin';
    root.innerHTML = '<canvas></canvas><div class="bars"></div><div class="ttl"></div><div class="skip"></div><div class="cd"></div><div class="fin"></div>';
    document.body.appendChild(root); conf = root.querySelector('canvas');
    return root;
  }
  function q(s) { return ui().querySelector(s); }
  function g() { return window.__g; }
  var E = function (t) { return t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; };
  function P(i) { var p = g().path, k = Math.max(0, Math.min(p.length - 1, Math.round(i))); return p[k]; }
  function V(a) { return new THREE.Vector3(a[0], a[1], a[2]); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  /* ---------- intro ---------- */
  var busy = false;
  function intro(o) {
    o = o || {};
    return new Promise(function (resolve) {
      var G = g(); if (!G || !G.path || busy) { resolve(); return; }
      busy = true; ui();
      var st = G.state(), N = st.FINISH0 || G.path.length - 10, start = 0;
      var DUR = o.until ? Math.max(2500, Math.min(7000, o.until - Date.now() - (o.countdown ? 3200 : 0))) : 6200;
      var t0 = performance.now(), done = false, look = new THREE.Vector3(), cp = new THREE.Vector3(), tmp = new THREE.Vector3();
      root.classList.add('on'); document.documentElement.classList.add('cin-on');
      q('.ttl').innerHTML = '<b>' + esc(o.title || mapName()) + '</b>' + (o.sub ? '<span>' + esc(o.sub) + '</span>' : '');
      q('.skip').textContent = o.noSkip ? '' : 'tap / any key to skip';
      window.__freeze = true;
      try { G.restartRun(); } catch (e) {}
      /* camera rides a high orbit from the finish back toward the start, then dives into the player's eyes */
      window.__camHook = function (cam) {
        var t = Math.min(1, (performance.now() - t0) / DUR), e = E(t);
        if (t < .82) {
          var u = e / E(.82), idx = N * (1 - u) + start * u;          /* finish -> start */
          var a = P(idx), ahead = P(idx - 40);
          var side = V(a.r), up = 900 + 1700 * Math.sin(Math.PI * Math.min(1, u * 1.2));
          var swing = Math.sin(u * Math.PI * 2.2) * 2200;
          cp.copy(V(a.p)).addScaledVector(side, swing).add(tmp.set(0, up, 0)).addScaledVector(V(a.f), 900);
          look.copy(V(ahead.p));
          cam.position.copy(cp); cam.up.set(0, 1, 0); cam.lookAt(look); cam.fov = 62;
        } else {
          var k = E((t - .82) / .18), eye = G.pos, yw = G.state().yaw, fx = -Math.sin(yw), fz = -Math.cos(yw);   /* from behind him over his shoulder into his eyes */
          cp.set(eye.x - fx * 250 - fz * 130, eye.y + 120, eye.z - fz * 250 + fx * 130); if (window.Hero) Hero.clear(cp);
          cam.position.copy(cp).lerp(tmp.set(eye.x, eye.y + 48, eye.z), k); cam.up.set(0, 1, 0);
          look.set(eye.x + fx * 900, eye.y - 200, eye.z + fz * 900).lerp(tmp.set(eye.x + fx * 40, eye.y + 25, eye.z + fz * 40), 1 - k); cam.lookAt(look); cam.fov = 56 + 18 * k;
          if (window.View3D && View3D.on()) { cam.position.copy(cp).lerp(tmp.set(eye.x - fx * 262, eye.y + 110, eye.z - fz * 262), k); cam.lookAt(look.set(eye.x + fx * 900 * k, eye.y + 25 - 130 * k, eye.z + fz * 900 * k)); } /* 3D view: he stays in the picture */
          if (window.Hero) Hero.at(cam, performance.now());           /* your skater waits there; the camera dives into his head */
        }
        if (t >= 1 && !done) finishIntro();
      };
      function skip(e) { if (o.noSkip || done) return; if (e && e.type === 'keydown') { if (e.repeat) return; e.preventDefault(); e.stopImmediatePropagation(); } finishIntro(); } /* the key that skips the flight does nothing else: Esc would pause at once, Space restart */
      setTimeout(function () { addEventListener('keydown', skip, true); addEventListener('pointerdown', skip, true); }, 400);
      function finishIntro() {
        if (done) return; done = true;
        removeEventListener('keydown', skip, true); removeEventListener('pointerdown', skip, true);
        window.__camHook = null; root.classList.remove('on'); document.documentElement.classList.remove('cin-on'); q('.skip').textContent = '';
        try { G.restartRun(); } catch (e) {}
        if (!o.countdown) { window.__freeze = false; busy = false; resolve(); return; }
        countdown(o.until ? Math.max(0, o.until - Date.now()) : 3000).then(function () { busy = false; resolve(); });
      }
    });
  }
  function countdown(ms) {
    return new Promise(function (resolve) {
      var cd = q('.cd'), n = Math.max(1, Math.min(3, Math.ceil(ms / 1000))), end = performance.now() + ms;
      window.__freeze = true;
      function beat() {
        var left = Math.ceil((end - performance.now()) / 1000);
        if (left <= 0) {
          cd.innerHTML = '<i class="go">GO!</i>'; window.__freeze = false;
          try { g().restartRun(); } catch (e) {}
          if (window.SkySfx) try { SkySfx.play('record', .6); } catch (e) {}
          setTimeout(function () { cd.innerHTML = ''; }, 900); resolve(); return;
        }
        cd.innerHTML = '<i>' + left + '</i>';
        if (window.SkySfx) try { SkySfx.play('land', .5); } catch (e) {}
        setTimeout(beat, Math.max(50, end - performance.now() - (left - 1) * 1000));
      }
      beat();
    });
  }
  function mapName() { try { return __mapInfo().name; } catch (e) { return 'SKYSURF'; } }

  /* ---------- finish celebration ---------- */
  var finT = 0, parts = [];
  function finish(o) {
    o = o || {}; ui(); var G = g(); if (!G) return;
    var fin = q('.fin'), d = o.delta;
    fin.innerHTML = '<b>FINISH</b><div class="t">' + esc(o.time || '') + '</div>' +
      (d != null ? '<div class="d ' + (d < 0 ? 'g' : d > 0 ? 'r' : 'n') + '">' + (d < 0 ? '−' : '+') + Math.abs(d).toFixed(3) + '</div>' : '') +
      (o.label ? '<div class="l">' + esc(o.label) + '</div>' : '');
    var fc = document.getElementById('fin'), hadFin = fc && fc.style.display !== 'none';
    if (fc) fc.style.visibility = 'hidden';
    /* orbit camera around the player as they coast through the gate */
    var t0 = performance.now(), D = o.dur || 2600, base = G.state().yaw, tgt = new THREE.Vector3();
    finT = t0; document.documentElement.classList.add('cin-on');
    window.__camHook = function (cam) {
      var t = (performance.now() - t0) / D; if (t >= 1) { window.__camHook = null; return; }
      var p = G.pos, a = base + Math.PI - .25 - t * 2, r = 170 + 90 * E(Math.min(1, t * 1.4)), h = 50 + 50 * E(Math.min(1, t * 1.2)); /* from the front round to his chest */
      tgt.set(p.x, p.y + 30, p.z);
      cam.position.set(p.x + Math.sin(a) * r, p.y + h, p.z + Math.cos(a) * r); if (window.Hero) Hero.clear(cam.position); cam.up.set(0, 1, 0); cam.lookAt(tgt); cam.fov = 54; if (window.Hero) Hero.at(cam, performance.now(), 1); /* he celebrates */
    };
    confetti();
    setTimeout(function () {
      if (finT !== t0) return;
      fin.innerHTML = ''; if (fc) fc.style.visibility = ''; if (!busy) document.documentElement.classList.remove('cin-on');
      if (window.__camHook && finT === t0) window.__camHook = null;
    }, D);
  }
  function confetti() {
    var c = conf, dpr = Math.min(2, devicePixelRatio || 1); c.width = innerWidth * dpr; c.height = innerHeight * dpr;
    var x = c.getContext('2d'), cols = ['#5ee7ff', '#ffd45e', '#ff7ad1', '#8dff7a', '#ffffff', '#b48cff'];
    parts = [];
    for (var i = 0; i < 160; i++) parts.push({ x: c.width * (i % 2 ? .15 : .85), y: c.height * .75, vx: (i % 2 ? 1 : -1) * (4 + Math.random() * 12) * dpr, vy: -(10 + Math.random() * 16) * dpr, r: Math.random() * 6, vr: Math.random() * .4 - .2, s: (5 + Math.random() * 7) * dpr, c: cols[i % cols.length] });
    var t0 = performance.now();
    (function step() {
      var age = performance.now() - t0; x.clearRect(0, 0, c.width, c.height); if (age > 2800) return;
      parts.forEach(function (p) { p.vy += .45 * dpr; p.vx *= .99; p.x += p.vx; p.y += p.vy; p.r += p.vr;
        x.save(); x.translate(p.x, p.y); x.rotate(p.r); x.globalAlpha = Math.max(0, 1 - age / 2800); x.fillStyle = p.c; x.fillRect(-p.s / 2, -p.s / 4, p.s, p.s / 2); x.restore(); });
      requestAnimationFrame(step);
    })();
  }

  /* auto: every normal finish gets the celebration (hot seat / multiplayer call finish() themselves with a delta) */
  var prevFin = false;
  setInterval(function () {
    var G = g(); if (!G || !G.state) return; var st = G.state();
    if (st.finished && !prevFin && !window.__cinManual) {
      var best = parseFloat(localStorage.getItem('skysurf_best_' + (window.__mapInfo ? __mapInfo().id : '')) || '0');
      var isBest = best && Math.abs(best - st.runTime) < 0.0005;
      finish({ time: fmt(st.runTime), label: isBest ? 'new personal best' : '' });
    }
    prevFin = !!st.finished;
  }, 50);
  function fmt(t) { var m = Math.floor(t / 60), s = t - m * 60; return m + ':' + (s < 10 ? '0' : '') + s.toFixed(3); }

  window.Cinematic = { intro: intro, finish: finish, countdown: countdown, busy: function () { return busy; } };
})();
