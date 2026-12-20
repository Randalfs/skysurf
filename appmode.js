/* "Fill whole screen (app)": in Home Screen app mode iOS can leave an empty strip at the bottom.
   When on, the game and menus are sized to the real screen instead of the reported viewport. */
(function () {
  var html = document.documentElement;
  var standalone = navigator.standalone === true || matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches;
  var saved = null; try { saved = localStorage.getItem('skysurf_fill'); } catch (e) {}
  var on = saved == null ? standalone : saved === '1';
  function land() { return innerWidth > innerHeight; }
  function screenW() { var a = screen.width, b = screen.height; return land() ? Math.max(a, b) : Math.min(a, b); }
  function screenH() { var a = screen.width, b = screen.height; return land() ? Math.min(a, b) : Math.max(a, b); }
  function apply() {
    html.classList.toggle('fill', on);
    if (on) {
      window.__appW = function () { return Math.max(innerWidth, screenW()); };
      window.__appH = function () { return Math.max(innerHeight, screenH()); };
      html.style.setProperty('--app-h', __appH() + 'px'); html.style.setProperty('--app-w', __appW() + 'px');
    } else { window.__appW = window.__appH = null; html.style.removeProperty('--app-h'); html.style.removeProperty('--app-w'); }
    if (window.__resize) window.__resize();
  }
  var css = document.createElement('style');
  css.textContent = 'html.fill, html.fill body { height: var(--app-h) !important; width: var(--app-w) !important; min-height: var(--app-h); overflow: hidden; background: #0b1020; }' +
    'html.fill canvas#c { top: 0 !important; left: 0 !important; right: auto !important; bottom: auto !important; width: var(--app-w) !important; height: var(--app-h) !important; }' +
    'html.fill #overlay, html.fill .mn-right { top: 0 !important; bottom: auto !important; height: var(--app-h) !important; }' +
    'html.fill #overlay .mn-shell { height: var(--app-h) !important; max-height: var(--app-h) !important; }' +
    'html.fill #tc { top: 0; bottom: auto; height: var(--app-h); }';
  document.head.appendChild(css);
  function hook() {
    var cb = document.getElementById('opt_fill'); if (!cb || cb._h) return; cb._h = true; cb.checked = on;
    cb.addEventListener('change', function () { on = cb.checked; try { localStorage.setItem('skysurf_fill', on ? '1' : '0'); } catch (e) {} apply(); });
  }
  addEventListener('resize', function () { if (on) apply(); });
  addEventListener('orientationchange', function () { setTimeout(apply, 200); setTimeout(apply, 700); });
  function start() { hook(); apply(); setTimeout(apply, 500); }
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', start); else start();
})();
