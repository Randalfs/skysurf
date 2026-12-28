/* The 3D view in the normal game: you see your own skater from behind, with the same camera as the family race (race/view.js), but in his own clothes and with your knife in his hand.
   Off by default. Switched with C, with the 3D button on a phone, or, on a computer, in the menu under Video. Remembered in skysurf_view3d.
   game.js asks check() before every picture, and only while nobody else (intro, finish, pause, tutorial) has the camera. View3D.pose lets the pause screen start and end behind the skater instead of in his eyes. */
(function () {
  'use strict';
  var T = window.THREE, html = document.documentElement, $ = function (id) { return document.getElementById(id); }; if (!T) return;
  var want = false, mine = false, sig = '', last = null; try { want = localStorage.getItem('skysurf_view3d') === '1'; } catch (e) {}
  function possible() { var ov = $('overlay'); return want && !window.__race && !!window.RaceView && !!window.Hero && !!window.Skater && !(ov && ov.style.display !== 'none') && !html.classList.contains('tut') && !html.classList.contains('kt'); }
  function off() { if (mine) { mine = false; if (window.RaceView && RaceView.solo()) { RaceView.off(); window.__film = false; } } html.classList.remove('v3'); }
  function check() {
    if (!possible()) { off(); return; } if (!Skater.ready()) { Skater.load(); return; }
    var o = Hero.look(), s = [o.who, o.color, o.key, o.knife, o.finish].join('|'); if (mine && s !== sig) off(); if (RaceView.running()) return; /* somebody else's */
    mine = true; sig = s; RaceView.on({ look: o }); html.classList.add('v3');
  }
  function set(v) { want = !!v; try { localStorage.setItem('skysurf_view3d', want ? '1' : '0'); } catch (e) {} if (want && window.Skater) Skater.load(); if (!want) off(); paint(); }
  function paint() { var b = $('opt_3d'), t = document.querySelector('#tc .v3b'); if (b) b.checked = want; if (t) t.classList.toggle('on', want); }
  function flip() { set(!want); var t = $('toast'); if (t) { t.textContent = want ? '3D VIEW' : 'FIRST PERSON'; t.style.opacity = 1; clearTimeout(flip.h); flip.h = setTimeout(function () { t.style.opacity = 0; }, 1400); } }

  addEventListener('keydown', function (e) { if (e.code !== 'KeyC' || e.repeat || e.metaKey || e.ctrlKey || e.altKey || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target && e.target.tagName) || window.__race || !window.__g || !__g.playing()) return; flip(); });
  var box = $('opt_3d'); if (box) { box.addEventListener('change', function () { set(box.checked); }); box.addEventListener('click', function (e) { e.stopPropagation(); }); }
  var tc = $('tc'); if (tc) { var b = document.createElement('div'); b.className = 'b sm v3b'; b.textContent = '3D'; b.setAttribute('role', 'button'); b.setAttribute('aria-label', '3D view'); tc.appendChild(b); b.addEventListener('touchstart', function (e) { e.preventDefault(); e.stopPropagation(); flip(); }, { passive: false }); }
  var css = document.createElement('style'); css.textContent = 'html.v3 #cross{display:none}html.v3 #speed,html.v3 #state{left:70%!important}/* he rides where the speed stands otherwise */html.v3 #tc .hint{bottom:auto!important;top:42%!important}html.touch #tc .v3b{left:max(140px,calc(var(--sal,0px) + 122px));bottom:max(12px,var(--sab,0px))!important;width:46px!important;height:46px!important;border-radius:14px!important;font-size:14px}html.touch #tc .v3b.on{background:rgba(94,231,255,.5)!important;border-color:#5ee7ff!important}'; document.head.appendChild(css);
  if (want && window.Skater) setTimeout(function () { Skater.load(); }, 1500); paint();

  window.View3D = {
    check: check, set: set, on: function () { return want; }, running: function () { return mine; },
    note: function (cam) { last = last || { p: new T.Vector3(), q: new T.Quaternion(), fov: 70, me: new T.Vector3() }; last.p.copy(cam.position); last.q.copy(cam.quaternion); last.fov = cam.fov; last.me.copy(window.__g.pos); },
    pose: function (to) { if (want && last && last.me.distanceTo(window.__g.pos) < 60) { to.p.copy(last.p); to.q.copy(last.q); to.fov = last.fov; } } /* where the camera was when the ride stopped */
  };
})();
