/* Phone / tablet controls: drag to steer & look, JUMP (hold), respawn, restart, pause. Only on touch screens. */
(function () {
  var forced = /[?&]touch=1/.test(location.search) ? 'touch' : /[?&]pc=1/.test(location.search) ? 'pc' : null;
  var saved = null; try { saved = localStorage.getItem('skysurf_input'); } catch (e) {}
  var auto = matchMedia('(pointer: coarse)').matches || ('ontouchstart' in window && navigator.maxTouchPoints > 0);
  var mode = forced || saved || (auto ? 'touch' : 'pc');
  /* menu switch: PHONE / PC controls (always shown) */
  function addSwitch() {
    var b = document.createElement('button'); b.id = 'inpSw';
    b.textContent = mode === 'touch' ? '📱 PHONE CONTROLS · tap for PC' : '🖱 PC CONTROLS · tap for phone';
    b.style.cssText = 'position:fixed;left:max(10px,env(safe-area-inset-left));bottom:8px;z-index:70;padding:6px 12px;border-radius:999px;border:1px solid rgba(255,255,255,.4);background:rgba(10,14,28,.75);color:#fff;font:700 12px system-ui;letter-spacing:.05em';
    b.addEventListener('click', function (e) { e.stopPropagation(); try { localStorage.setItem('skysurf_input', mode === 'touch' ? 'pc' : 'touch'); } catch (x) {} location.href = location.pathname; });
    document.body.appendChild(b);
    setInterval(function () { var ov = document.getElementById('overlay'); b.style.display = ov && ov.style.display !== 'none' ? '' : 'none'; }, 300);
  }
  if (document.body) addSwitch(); else addEventListener('DOMContentLoaded', addSwitch);
  if (mode !== 'touch') return;
  document.documentElement.classList.add('touch');
  var css = document.createElement('style');
  css.textContent = [
    'html.touch, html.touch body { touch-action: none; overscroll-behavior: none; -webkit-user-select: none; user-select: none; }',
    'html.touch #overlay { overflow-y: auto; -webkit-overflow-scrolling: touch; touch-action: pan-y; }',
    '#tc { position: fixed; inset: 0; z-index: 40; display: none; pointer-events: none; }',
    '#tc.on { display: block; }',
    '#tc .b { position: absolute; pointer-events: auto; border-radius: 50%; background: rgba(15,20,35,.38); border: 2px solid rgba(255,255,255,.55);',
    '  color: #fff; font: 700 13px/1 system-ui, sans-serif; letter-spacing: .08em; display: flex; align-items: center; justify-content: center; }',
    '#tc .b.dn { background: rgba(255,220,90,.55); }',
    '#tc .jump { width: 96px; height: 96px; right: max(22px, env(safe-area-inset-right)); bottom: 34px; font-size: 16px; }',
    '#tc .sm { width: 50px; height: 50px; font-size: 11px; }',
    '#tc .pause { top: 18px; right: max(140px, calc(env(safe-area-inset-right) + 130px)); border-radius: 12px; width: 56px; height: 36px; }',
    '#tc .resp { right: max(22px, env(safe-area-inset-right)); bottom: 30px; }',
    '#tc .rest { right: max(22px, env(safe-area-inset-right)); bottom: 92px; }',
    '#tc .hint { position: absolute; left: 50%; bottom: 140px; transform: translateX(-50%); color: rgba(255,255,255,.8); font: 600 12px system-ui; text-shadow: 0 1px 3px #000; transition: opacity 1s; }',
    '#rot { position: fixed; inset: 0; z-index: 60; display: none; align-items: center; justify-content: center; background: #0b1020; color: #fff; font: 700 18px system-ui; text-align: center; padding: 30px; }',
    '@media (orientation: portrait) { html.touch.ingame #rot { display: flex; } }',
    '@media (max-height: 560px) { html.touch #go { position: fixed !important; left: 14px; bottom: 12px; z-index: 50; width: auto !important; min-width: 180px; padding: 12px 28px !important; box-shadow: 0 6px 24px rgba(0,0,0,.5); } }',
    'html.touch .help, html.touch #help, html.touch .keys { display: none !important; }'
  ].join('\n');
  document.head.appendChild(css);

  var tc = document.createElement('div'); tc.id = 'tc';
  tc.innerHTML = '<div class="b pause">II</div><div class="b sm sdn" style="left:max(18px,env(safe-area-inset-left));bottom:30px">SENS−</div><div class="b sm sup" style="left:max(78px,calc(env(safe-area-inset-left) + 60px));bottom:30px">SENS+</div><div class="b sm rest">RESTART</div><div class="b sm resp">RESPAWN</div><div class="hint">Drag anywhere to steer</div>';
  document.body.appendChild(tc);
  var rot = document.createElement('div'); rot.id = 'rot'; rot.textContent = 'Turn your phone sideways to surf ↻'; document.body.appendChild(rot);

  function key(code, down) { try { dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code: code, key: code === 'Space' ? ' ' : code, bubbles: true })); } catch (e) {} }
  function btn(sel, code, hold) {
    var el = tc.querySelector(sel);
    el.addEventListener('touchstart', function (e) { e.preventDefault(); e.stopPropagation(); el.classList.add('dn'); if (code) key(code, true); if (!hold && code) key(code, false); }, { passive: false });
    var up = function (e) { e.preventDefault(); el.classList.remove('dn'); if (hold && code) key(code, false); };
    el.addEventListener('touchend', up, { passive: false }); el.addEventListener('touchcancel', up, { passive: false });
    return el;
  }
  btn('.resp', 'KeyR', false); function sadj(f) { TS = Math.max(.3, Math.min(4, TS * f)); try { localStorage.setItem('skysurf_touch_sens', TS.toFixed(2)); } catch (e) {} var h = tc.querySelector('.hint'); h.textContent = 'Steering sensitivity ' + TS.toFixed(2) + 'x'; h.style.opacity = 1; clearTimeout(h._t); h._t = setTimeout(function () { h.style.opacity = 0; }, 1500); } btn('.sdn', null, false).addEventListener('touchend', function () { sadj(1 / 1.25); }); btn('.sup', null, false).addEventListener('touchend', function () { sadj(1.25); }); btn('.rest', 'KeyT', false);
  btn('.pause', null, false).addEventListener('touchend', function () { if (window.__g && __g.pause) __g.pause(); });

  /* drag to look: every touch that did not start on a button steers */
  var TS = parseFloat((function () { try { return localStorage.getItem('skysurf_touch_sens'); } catch (e) { return null; } })() || '1'), looks = {};
  addEventListener('touchstart', function (e) {
    if (!window.__g || !__g.playing || !__g.playing()) return;
    if (e.target.closest && e.target.closest('#mpPanel,.tut-ui,.race-ui')) return;   /* room panel over a live race: its buttons need the tap */
    for (var i = 0; i < e.changedTouches.length; i++) { var t = e.changedTouches[i]; if (t.target.closest && t.target.closest('#tc .b')) continue; looks[t.identifier] = { x: t.clientX, y: t.clientY }; }
    if (e.cancelable) e.preventDefault();
  }, { passive: false });
  addEventListener('touchmove', function (e) {
    var used = false;
    for (var i = 0; i < e.changedTouches.length; i++) {
      var t = e.changedTouches[i], l = looks[t.identifier]; if (!l) continue;
      var k = 0.0075 * TS / (window.__race ? Math.max(1, Object.keys(looks).length) : 1); /* family race: a second finger or a palm does not steer twice as hard */ if (__g.lookRad) __g.lookRad((t.clientX - l.x) * k, (t.clientY - l.y) * k * 0.6); else __g.look((t.clientX - l.x) * 2.2, (t.clientY - l.y) * 2.2); l.x = t.clientX; l.y = t.clientY; used = true;
    }
    if (used && e.cancelable) e.preventDefault();
  }, { passive: false });
  function end(e) { for (var i = 0; i < e.changedTouches.length; i++) delete looks[e.changedTouches[i].identifier]; }
  addEventListener('touchend', end); addEventListener('touchcancel', end);

  /* while the screen asks to turn the phone, the ride waits. A family race and the lessons keep their own clock */
  var held = false;
  function hold() {
    var up = !window.__race && !document.documentElement.classList.contains('kt') && !document.documentElement.classList.contains('cin-on') && window.__g && __g.playing() && getComputedStyle(rot).display !== 'none';
    if (up && !held && !window.__freeze) { held = window.__freeze = true; } else if (!up && held) { held = window.__freeze = false; }
  }
  addEventListener('resize', hold);

  /* show controls only while racing; fullscreen + landscape on PLAY */
  var hintT = 0;
  setInterval(function () {
    var on = !!(window.__g && __g.playing && __g.playing());
    tc.classList.toggle('on', on); document.documentElement.classList.toggle('ingame', on);
    if (on && !hintT) { hintT = setTimeout(function () { var h = tc.querySelector('.hint'); if (h) h.style.opacity = 0; }, 6000); }
    if (!on) looks = {};
    hold();
  }, 200);
  var go = document.getElementById('go');
  if (go) go.addEventListener('click', function () {
    var d = document.documentElement;
    try { var p = (d.requestFullscreen || d.webkitRequestFullscreen).call(d); if (p && p.then) p.then(function () { try { screen.orientation.lock('landscape').catch(function () {}); } catch (e) {} }).catch(function () {}); } catch (e) {}
    if (window.__g) setTimeout(function () { if (!__g.playing()) __g.start(); }, 500);
  });
})();
