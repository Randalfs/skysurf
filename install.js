/* First-run install screen on phones that are not running the Home Screen app.
   Android/Chrome: one-tap INSTALL (beforeinstallprompt). iPhone/iPad: 3 big visual steps with an arrow to Share. */
(function () {
  var ua = navigator.userAgent;
  var standalone = navigator.standalone === true || matchMedia('(display-mode: fullscreen), (display-mode: standalone), (display-mode: minimal-ui)').matches;
  var touch = matchMedia('(pointer: coarse)').matches || (navigator.maxTouchPoints > 1 && /Mobi|Android|iPhone|iPad|Macintosh/.test(ua));
  var ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
  var android = /Android/.test(ua);
  var inApp = /FBAN|FBAV|Instagram|Line\/|Twitter|TikTok|Snapchat|GSA\//.test(ua);   /* in-app browsers can't install */
  var deferred = null, el = null;

  addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); deferred = e; render(); });
  addEventListener('appinstalled', function () { close(); });

  var css = document.createElement('style');
  css.textContent = [
    '#inst{position:fixed;inset:0;z-index:300;display:flex;align-items:center;justify-content:center;background:radial-gradient(120% 90% at 50% 0%,#1b2350 0%,#0b1020 60%,#05070f 100%);color:#eef3ff;font:15px/1.35 system-ui,-apple-system,sans-serif;padding:max(14px,env(safe-area-inset-top)) max(16px,env(safe-area-inset-right)) max(14px,env(safe-area-inset-bottom)) max(16px,env(safe-area-inset-left));overflow:hidden}',
    '#inst .in-wrap{width:min(560px,100%);max-height:100%;display:flex;flex-direction:column;gap:12px;align-items:stretch}',
    '#inst .in-head{display:flex;align-items:center;gap:14px}',
    '#inst .in-icon{width:64px;height:64px;border-radius:16px;background:url(icons/icon-192.png) center/cover;box-shadow:0 8px 24px rgba(0,0,0,.5),0 0 0 1px rgba(255,255,255,.15);flex:none}',
    '#inst h1{margin:0;font:900 italic clamp(22px,6.5vmin,34px)/1 system-ui;letter-spacing:.01em}',
    '#inst .in-sub{color:rgba(238,243,255,.65);font-size:13px;margin-top:4px}',
    '#inst ol{list-style:none;margin:0;padding:0;display:grid;gap:8px}',
    '#inst li{display:flex;align-items:center;gap:12px;padding:10px 12px;border-radius:16px;background:rgba(255,255,255,.06);border:1px solid rgba(255,255,255,.1)}',
    '#inst li b.n{flex:none;width:30px;height:30px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:linear-gradient(180deg,#7defff,#2fc6e8);color:#062430;font:900 15px system-ui}',
    '#inst li .ico{flex:none;width:30px;height:30px;border-radius:9px;background:#2a3150;display:flex;align-items:center;justify-content:center}',
    '#inst li .ico i{width:18px;height:18px;background:#5ee7ff;-webkit-mask:var(--m) center/contain no-repeat;mask:var(--m) center/contain no-repeat}',
    '#inst .in-btn{min-height:54px;border:0;border-radius:16px;background:linear-gradient(180deg,#ffe27a,#f5c23a);color:#1b1400;font:900 italic 20px system-ui;letter-spacing:.03em;box-shadow:0 8px 24px rgba(245,194,58,.35)}',
    '#inst .in-skip{background:none;border:0;color:rgba(238,243,255,.5);font:600 13px system-ui;min-height:40px;text-decoration:underline}',
    '#inst .in-arrow{position:fixed;width:54px;height:54px;pointer-events:none;animation:inB 1s ease-in-out infinite;filter:drop-shadow(0 4px 10px rgba(94,231,255,.6))}',
    '#inst .in-arrow i{display:block;width:100%;height:100%;background:#5ee7ff;-webkit-mask:var(--m) center/contain no-repeat;mask:var(--m) center/contain no-repeat}',
    '@keyframes inB{0%,100%{transform:translateY(0)}50%{transform:translateY(10px)}}',
    '#inst .in-arrow.up{animation-name:inU}@keyframes inU{0%,100%{transform:translateY(0)}50%{transform:translateY(-10px)}}',
    '@media (max-height:480px){#inst .in-wrap{gap:8px;width:min(760px,100%)}#inst ol{grid-template-columns:repeat(3,1fr)}#inst li{flex-direction:column;text-align:center;gap:6px;padding:8px}#inst .in-icon{width:48px;height:48px}#inst .in-btn{min-height:46px}}'
  ].join('\n');

  function svg(p) { return 'url("data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#000" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">' + p + '</svg>') + '")'; }
  var M = {
    share: svg('<path d="M12 3v12"/><path d="m8 7 4-4 4 4"/><path d="M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7"/>'),
    plus: svg('<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M12 8v8"/><path d="M8 12h8"/>'),
    home: svg('<path d="M3 11 12 4l9 7"/><path d="M5 10v10h14V10"/>'),
    dots: svg('<circle cx="12" cy="5" r="1.4" fill="#000"/><circle cx="12" cy="12" r="1.4" fill="#000"/><circle cx="12" cy="19" r="1.4" fill="#000"/>'),
    arrowDown: svg('<path d="M12 4v15"/><path d="m6 13 6 6 6-6"/>'),
    arrowUp: svg('<path d="M12 20V5"/><path d="m6 11 6-6 6 6"/>')
  };
  function ico(m) { return '<span class="ico"><i style="--m:' + M[m].replace(/"/g, '&quot;') + '"></i></span>'; }
  function step(n, icon, html) { return '<li><b class="n">' + n + '</b>' + ico(icon) + '<span>' + html + '</span></li>'; }

  function body() {
    if (inApp) return '<ol>' + step(1, 'dots', 'Tap <b>•••</b> and choose <b>Open in Safari</b> / <b>Open in browser</b>') + step(2, 'share', 'Then come back to this page there') + '</ol>';
    if (deferred) return '<button class="in-btn" type="button" data-install>INSTALL SKYSURF</button><div class="in-sub" style="text-align:center">One tap · it opens fullscreen like a real app</div>';
    if (ios) return '<ol>' +
      step(1, 'share', 'Tap <b>Share</b> ' + (/CriOS|FxiOS|EdgiOS/.test(ua) ? '(top right)' : 'in Safari’s bar <span style="opacity:.6">(or <b>•••</b> → Share)</span>')) +
      step(2, 'plus', 'Scroll down and tap <b>Add to Home Screen</b>') +
      step(3, 'home', 'Tap <b>Add</b>, then open <b>Skysurf</b> from your Home Screen') + '</ol>';
    if (android) return '<ol>' + step(1, 'dots', 'Tap <b>⋮</b> in the browser’s top-right corner') + step(2, 'plus', 'Tap <b>Install app</b> or <b>Add to Home screen</b>') + step(3, 'home', 'Open <b>Skysurf</b> from your Home screen') + '</ol>';
    return '<ol>' + step(1, 'share', 'Open your browser’s menu or Share button') + step(2, 'plus', 'Choose <b>Add to Home Screen</b>') + step(3, 'home', 'Open <b>Skysurf</b> from there') + '</ol>';
  }
  function arrow() {
    if (!ios || deferred || inApp) return '';
    var chrome = /CriOS|FxiOS|EdgiOS/.test(ua), land = innerWidth > innerHeight;
    /* Safari: toolbar at the bottom (portrait); in landscape the Share button sits top-right */
    if (chrome || land) return '<div class="in-arrow up" style="top:max(6px,env(safe-area-inset-top));right:16px"><i style="--m:' + M.arrowUp.replace(/"/g, '&quot;') + '"></i></div>';
    return '<div class="in-arrow" style="bottom:max(8px,env(safe-area-inset-bottom));left:calc(50% - 27px)"><i style="--m:' + M.arrowDown.replace(/"/g, '&quot;') + '"></i></div>';
  }
  var ES = [["Add Skysurf to your Home Screen", "Pon Skysurf en tu pantalla de inicio"],
    ["The game needs fullscreen to play properly on a phone. It takes 10 seconds and it’s free.", "Así se juega a pantalla completa. Son 10 segundos y es gratis."],
    ["Play in the browser anyway", "Jugar en el navegador"],
    ["Tap <b>•••</b> and choose <b>Open in Safari</b> / <b>Open in browser</b>", "Toca <b>•••</b> y elige <b>Abrir en Safari</b> / <b>Abrir en el navegador</b>"],
    ["Then come back to this page there", "Sigue allí en esta misma página"],
    ["INSTALL SKYSURF", "INSTALAR SKYSURF"],
    ["One tap · it opens fullscreen like a real app", "Un toque y se abre a pantalla completa, como una app"],
    ["Tap <b>Share</b> ", "Toca <b>Compartir</b> "],
    ["(top right)", "(arriba a la derecha)"],
    ["in Safari’s bar <span style=\"opacity:.6\">(or <b>•••</b> → Share)</span>", "en la barra de Safari <span style=\"opacity:.6\">(o <b>•••</b> → Compartir)</span>"],
    ["Scroll down and tap <b>Add to Home Screen</b>", "Baja y toca <b>Añadir a pantalla de inicio</b>"],
    ["Tap <b>Add</b>, then open <b>Skysurf</b> from your Home Screen", "Toca <b>Añadir</b> y abre <b>Skysurf</b> desde la pantalla de inicio"],
    ["Tap <b>⋮</b> in the browser’s top-right corner", "Toca <b>⋮</b> arriba a la derecha"],
    ["Tap <b>Install app</b> or <b>Add to Home screen</b>", "Toca <b>Instalar app</b> o <b>Añadir a pantalla de inicio</b>"],
    ["Open <b>Skysurf</b> from your Home screen", "Abre <b>Skysurf</b> desde la pantalla de inicio"],
    ["Open your browser’s menu or Share button", "Abre el menú del navegador o Compartir"],
    ["Choose <b>Add to Home Screen</b>", "Elige <b>Añadir a pantalla de inicio</b>"],
    ["Open <b>Skysurf</b> from there", "Abre <b>Skysurf</b> desde allí"]];
  function say(h) { if (window.Lang && Lang.get() === 'es') ES.forEach(function (w) { h = h.split(w[0]).join(w[1]); }); return h; }
  function render() {
    if (!el) return;
    el.innerHTML = say('<div class="in-wrap"><div class="in-head"><div class="in-icon"></div><div><h1>Add Skysurf to your Home Screen</h1><div class="in-sub">The game needs fullscreen to play properly on a phone. It takes 10 seconds and it’s free.</div></div></div>' +
      body() + '<button class="in-skip" type="button" data-skip>Play in the browser anyway</button></div>') + arrow();
    var b = el.querySelector('[data-install]'); if (b) b.onclick = function () { deferred.prompt(); deferred.userChoice.then(function (r) { if (r && r.outcome === 'accepted') close(); deferred = null; render(); }); };
    el.querySelector('[data-skip]').onclick = function () { try { sessionStorage.setItem('skysurf_inst_skip', '1'); } catch (e) {} close(); };
  }
  function open() {
    if (el) return; if (!css.parentNode) document.head.appendChild(css);
    el = document.createElement('div'); el.id = 'inst';
    ['click', 'pointerdown', 'touchstart', 'keydown'].forEach(function (t) { el.addEventListener(t, function (e) { e.stopPropagation(); }, { passive: true }); });
    document.body.appendChild(el); render();
    addEventListener('resize', render);
  }
  function close() { if (el) { el.remove(); el = null; removeEventListener('resize', render); } }
  if ('serviceWorker' in navigator && location.protocol !== 'file:') { try { navigator.serviceWorker.register('sw.js').catch(function () {}); } catch (e) {} }
  addEventListener('skysurf:lang', function () { render(); });
  window.Install = { show: open, hide: close, standalone: standalone };

  var skipped = false; try { skipped = sessionStorage.getItem('skysurf_inst_skip') === '1'; } catch (e) {}
  var forced = /[?&]install=1/.test(location.search);
  function start() { if (forced || (touch && !standalone && !skipped)) open(); }
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', start); else start();
})();
