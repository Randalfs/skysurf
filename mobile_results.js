/* Phone results screen helper (classic script, touch mode only).
   Adds RESTART / MENU buttons to the finish card (#fin) and makes the leaderboard / name-entry
   controls (#lbOk, #lbX, #lbN) respond to taps. touch.js calls preventDefault on touchstart, which
   suppresses the synthesized click, so these handlers listen for pointerup instead.
   Does nothing unless <html class="touch"> is set, is idempotent, and never touches game state
   except through the existing hooks (window.__g, window.Leaderboard, the KeyT restart key). */
(function () {
  'use strict';
  var root = document.documentElement;
  var built = false;
  var lastFire = {};

  function isTouch() { return root.classList.contains('touch'); }

  /* guard against a pointerup + click pair firing the same action twice */
  function fire(key, fn) {
    var now = Date.now();
    if (lastFire[key] && now - lastFire[key] < 400) return;
    lastFire[key] = now;
    fn();
    /* the button is gone now, and the click that belongs to this tap would land on whatever was under it: it goes nowhere */
    var stop = function (e) { if (e.isTrusted) { e.stopImmediatePropagation(); e.preventDefault(); } };
    ['mousedown', 'mouseup', 'click'].forEach(function (t) { addEventListener(t, stop, true); setTimeout(function () { removeEventListener(t, stop, true); }, 380); });
  }

  function restart() {
    if (window.Leaderboard && Leaderboard.close) Leaderboard.close();
    var fin = document.getElementById('fin'); if (fin) fin.style.display = 'none';
    var o = { code: 'KeyT', key: 't', bubbles: true };
    try {
      window.dispatchEvent(new KeyboardEvent('keydown', o));
      window.dispatchEvent(new KeyboardEvent('keyup', o));
    } catch (e) {}
  }

  function menu() {
    if (window.Leaderboard && Leaderboard.close) Leaderboard.close();
    var fin = document.getElementById('fin'); if (fin) fin.style.display = 'none';
    if (window.__g && __g.pause) __g.pause();
  }

  function build() {
    if (built || !isTouch()) return;
    var fin = document.getElementById('fin'); if (!fin) return;
    built = true;
    if (fin.querySelector('.mr-actions')) return;
    var box = document.createElement('div');
    box.className = 'mr-actions';
    box.innerHTML = '<button type="button" class="mr-btn mr-restart" data-mr="restart">Restart</button>' +
                    '<button type="button" class="mr-btn mr-menu" data-mr="menu">Menu</button>';
    fin.appendChild(box);
  }

  /* delegated, so it also works for the leaderboard panel, which is created lazily */
  document.addEventListener('pointerup', function (e) {
    if (!isTouch()) return;
    var t = e.target; if (!t || !t.closest) return;
    var rb = t.closest('#rsRoot [data-rs]');
    if (rb) { var a = rb.getAttribute('data-rs'); fire('rs-' + a, function () { if (window.Results && Results.act) Results.act(a); }); return; }
    var b = t.closest('.mr-btn');
    if (b) { if (b.getAttribute('data-mr') === 'restart') fire('restart', restart); else fire('menu', menu); return; }
    var ok = t.closest('#lbOk');
    if (ok) { if (!ok.disabled) fire('ok', function () { ok.click(); }); return; }
    var x = t.closest('#lbX');
    if (x) { fire('close', function () { if (window.Leaderboard) Leaderboard.close(); }); return; }
    var n = t.closest('#lbN');
    if (n) n.focus();
  });

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', build);
  build();
  /* touch.js may add the class after this script runs */
  new MutationObserver(build).observe(root, { attributes: true, attributeFilter: ['class'] });
})();
