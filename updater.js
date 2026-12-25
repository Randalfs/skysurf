/* "New version available" banner. index.html carries <meta name="build">; version.json on the server holds the latest.
   Checks on load, whenever the app comes back to the foreground, and every 2 minutes. */
(function () {
  var m = document.querySelector('meta[name="build"]'), mine = m && m.content; if (!mine || location.protocol === 'file:') return;
  var shown = false;
  function check() {
    if (shown || window.Race && Race.me && Race.me()) return; /* not in the middle of a family race */
    fetch('version.json?t=' + Date.now(), { cache: 'no-store' }).then(function (r) { return r.ok ? r.json() : null; }).then(function (j) {
      if (j && j.build && j.build !== mine) show(j.build);
    }).catch(function () {});
  }
  function show(b) {
    shown = true;
    var el = document.createElement('button'); el.id = 'updBar'; el.type = 'button';
    var es = window.Lang && Lang.get() === 'es'; el.innerHTML = es ? '<b>Hay una versión nueva</b><span>Toca para actualizar</span>' : '<b>New version available</b><span>Tap to update</span>';
    el.style.cssText = 'position:fixed;z-index:400;left:50%;transform:translateX(-50%);top:max(10px,env(safe-area-inset-top));display:flex;gap:10px;align-items:center;padding:10px 18px;border-radius:999px;border:1px solid rgba(94,231,255,.5);background:rgba(12,18,40,.88);color:#eef3ff;font:600 14px system-ui,-apple-system,sans-serif;box-shadow:0 8px 28px rgba(0,0,0,.5),0 0 18px rgba(94,231,255,.3);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);cursor:pointer';
    el.querySelector('span').style.cssText = 'color:#5ee7ff';
    ['pointerdown', 'touchstart', 'mousedown'].forEach(function (t) { el.addEventListener(t, function (e) { e.stopPropagation(); }, { passive: true }); });
    el.onclick = function () { location.replace(location.pathname + '?u=' + encodeURIComponent(b) + location.hash); };
    document.body.appendChild(el); var st = document.createElement('style'); st.textContent = 'html.race #updBar,html.rc-on #updBar,html.rc-open #updBar,html.kt #updBar{display:none!important}'; document.head.appendChild(st);
  }
  if (document.readyState === 'complete') setTimeout(check, 1500); else addEventListener('load', function () { setTimeout(check, 1500); });
  document.addEventListener('visibilitychange', function () { if (!document.hidden) check(); });
  addEventListener('pageshow', check);
  setInterval(check, 120000);
})();
