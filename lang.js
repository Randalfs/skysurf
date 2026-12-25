/* TWO LANGUAGES. T('key', {n: 3}) gives the word in the language the player picked; every part adds its own words with Lang.add({ key: ['español', 'english'] }).
   Lang.get() 'es' | 'en' | null (nothing picked yet) · Lang.set('es') · Lang.ask() shows the choice again · event 'skysurf:lang' {detail:{lang}} when it changes.
   Lang.dom('#root', { English: 'Español' }) translates a screen that some other file builds in English: whole pieces of text, also those that appear later.
   Without a choice the first thing anybody sees is "Español / English". Loaded before game.js. */
(function () {
  'use strict';
  var D = document, H = D.documentElement, W = {}, KEY = 'skysurf_lang', cur = null;
  function ls(k, v) { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { return null; } }
  var saved = ls(KEY); if (saved === 'es' || saved === 'en') cur = saved;
  function use() { return cur || (/^en/i.test(navigator.language || '') ? 'en' : 'es'); }
  function T(k, o) { var w = W[k], s = w ? w[use() === 'es' ? 0 : 1] : k; if (s === undefined) s = w[0]; return o ? String(s).replace(/\{(\w+)\}/g, function (m, n) { return o[n] === undefined ? m : o[n]; }) : s; }
  function add(o) { for (var k in o) W[k] = o[k]; }
  function set(l) { if (l !== 'es' && l !== 'en') return; var was = cur; cur = l; ls(KEY, l); H.lang = l; if (was !== l) { paint(); dispatchEvent(new CustomEvent('skysurf:lang', { detail: { lang: l } })); } }
  H.lang = use();

  /* the tutorial borrows the Halfpipe. If the page was closed in the middle of it, the player gets the own map and world back, before game.js looks at them */
  var prev = ls('skysurf_kid_prev'); if (prev) { prev = prev.split('|'); if (prev[0]) ls('skysurf_map', prev[0]); if (prev[1]) ls('skysurf_theme', prev[1]); ls('skysurf_kid_prev', null); }

  /* ---------- screens built in English by other files ---------- */
  var ROOTS = [], was = new WeakMap(), quiet = false;
  function word(n, dict) { /* one piece of text; what stood there in English is remembered */
    var now = n.nodeValue, m = was.get(n), en = m && m.shown === now ? m.en : now, k = en.trim(); if (!k || !Object.prototype.hasOwnProperty.call(dict, k)) return;
    var out = use() === 'es' ? en.replace(k, function () { return dict[k]; }) : en; if (out !== now) n.nodeValue = out; was.set(n, { en: en, shown: out });
  }
  function walk(root, dict) { var w = D.createTreeWalker(root, NodeFilter.SHOW_TEXT), n; while ((n = w.nextNode())) if (!/^(SCRIPT|STYLE)$/.test(n.parentNode.nodeName)) word(n, dict); }
  function hook(R) {
    var e = D.querySelector(R.sel); if (!e || R.el === e) return; R.el = e; walk(e, R.dict); if (R.ob) R.ob.disconnect();
    R.ob = new MutationObserver(function () { if (!quiet) { walk(e, R.dict); R.ob.takeRecords(); } }); R.ob.observe(e, { childList: true, characterData: true, subtree: true });
  }
  function dom(sel, dict) { var R = { sel: sel, dict: dict, el: null, ob: null }; ROOTS.push(R); hook(R); }
  function paint() { ROOTS.forEach(function (R) { if (R.el) { walk(R.el, R.dict); if (R.ob) R.ob.takeRecords(); } }); }
  function watch() { ROOTS.forEach(hook); new MutationObserver(function () { ROOTS.forEach(hook); }).observe(D.body, { childList: true }); }
  if (D.body) watch(); else addEventListener('DOMContentLoaded', watch);

  dom('#psBox', { PAUSED: 'PAUSA', Time: 'Tiempo', Speed: 'Velocidad', Best: 'Récord', RESUME: 'SEGUIR', Restart: 'Reiniciar', Menu: 'Menú', REPLAY: 'REPETICIÓN', Space: 'Espacio', Enter: 'Intro' });
  dom('#rot', { 'Turn your phone sideways to surf ↻': 'Gira el móvil para jugar' });
  dom('#inpSw', { Phone: 'Móvil', PC: 'PC' });
  dom('#tc', { RESTART: 'REINICIAR', RESPAWN: 'VOLVER', STEERING: 'GIRO', 'Drag anywhere to steer': 'Desliza el dedo para girar' });
  dom('#updBar', { 'New version available': 'Hay una versión nueva', 'Tap to update': 'Toca para actualizar' });
  dom('#inst', {
    'Add Skysurf to your Home Screen': 'Pon Skysurf en tu pantalla de inicio', 'The game needs fullscreen to play properly on a phone. It takes 10 seconds and it’s free.': 'Así se juega a pantalla completa. Son 10 segundos y es gratis.',
    'INSTALL SKYSURF': 'INSTALAR SKYSURF', 'One tap · it opens fullscreen like a real app': 'Un toque, y se abre como una app', 'Play in the browser anyway': 'Jugar en el navegador',
    Tap: 'Toca', Share: 'Compartir', 'in Safari’s bar': 'en la barra de Safari', '(or': '(o', '→ Share)': '→ Compartir)', '(top right)': '(arriba a la derecha)', 'Scroll down and tap': 'Baja y toca', 'Add to Home Screen': 'Añadir a pantalla de inicio', 'Add to Home screen': 'Añadir a pantalla de inicio',
    Add: 'Añadir', ', then open': 'y abre', 'from your Home Screen': 'desde tu pantalla de inicio', 'from your Home screen': 'desde tu pantalla de inicio', 'in the browser’s top-right corner': 'arriba a la derecha', 'Install app': 'Instalar aplicación', or: 'o', Open: 'Abre', 'from there': 'desde ahí',
    'Open your browser’s menu or Share button': 'Abre el menú del navegador o Compartir', Choose: 'Elige', 'and choose': 'y elige', 'Open in Safari': 'Abrir en Safari', 'Open in browser': 'Abrir en el navegador', '/': '/', 'Then come back to this page there': 'Y vuelve allí a esta página'
  });

  /* the tips on the loading screen */
  var touch = H.classList.contains('touch'), TIPS = ['Las curvas amplias y suaves te dan velocidad.', 'Mira adonde quieres ir: la rampa hace el resto.', touch ? 'Desliza el dedo despacio. No hay prisa.' : 'Mueve el ratón despacio. No hay prisa.'], cu = window.__cu, old = cu && cu.tip;
  if (cu && old) { cu.tip = function () { return use() === 'es' ? TIPS[Math.floor(Math.random() * TIPS.length)] : old(); }; var p = D.querySelector('#cu .cu-tip'); if (p && use() === 'es' && H.classList.contains('booting')) p.textContent = cu.tip(); }

  /* ---------- the choice ---------- */
  var css = D.createElement('style'); css.textContent = [
    '#lgScr{position:fixed;inset:0;z-index:500;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:clamp(18px,7vh,56px);padding:max(16px,var(--sat,0px)) max(20px,var(--sar,0px)) max(16px,env(safe-area-inset-bottom)) max(20px,var(--sal,0px));box-sizing:border-box;overflow:hidden;color:#fff;background:#2a1a58 center/cover;transition:opacity .38s ease,transform .38s ease;-webkit-user-select:none;user-select:none;touch-action:manipulation}',
    '#lgScr:before{content:"";position:absolute;inset:0;background:radial-gradient(90% 80% at 50% 45%,rgba(22,12,60,.35),rgba(14,8,40,.82))}#lgScr>*{position:relative}',
    '#lgScr.bye{opacity:0;transform:scale(1.06);pointer-events:none}html.lg-on #modeScr{display:none!important}',
    '#lgScr b{font:900 clamp(42px,13vh,112px)/1 Impact,"Arial Black",sans-serif;letter-spacing:.06em;margin-right:-.06em;text-shadow:0 4px 30px rgba(80,200,255,.55)}',
    '#lgScr div{display:flex;gap:clamp(16px,3.4vw,40px);width:min(860px,100%);justify-content:center}',
    '#lgScr button{flex:1 1 0;min-width:0;min-height:clamp(96px,34vh,210px);border:0;border-radius:clamp(22px,5vh,38px);cursor:pointer;font:900 clamp(34px,min(6.6vw,14vh),82px)/1 system-ui,-apple-system,"Segoe UI",sans-serif;letter-spacing:-.02em;color:#231046;background:linear-gradient(180deg,#fff3a8,#ffd23e 55%,#ffb52e);box-shadow:0 9px 0 #c97a10,0 22px 50px rgba(0,0,0,.45),inset 0 2px 0 rgba(255,255,255,.8);animation:lgIn .55s cubic-bezier(.2,1.4,.4,1) both;transition:transform .1s,box-shadow .1s}',
    '#lgScr button+button{background:linear-gradient(180deg,#d6fbff,#5fdcff 55%,#35bdf5);box-shadow:0 9px 0 #1477ad,0 22px 50px rgba(0,0,0,.45),inset 0 2px 0 rgba(255,255,255,.8);animation-delay:.09s}',
    '#lgScr button:active{transform:translateY(7px);box-shadow:0 2px 0 #7a4a10,0 8px 20px rgba(0,0,0,.4)}#lgScr button:focus-visible{outline:5px solid #fff;outline-offset:4px}@keyframes lgIn{from{opacity:0;transform:translateY(40px) scale(.9)}}',
    '@media (orientation:portrait){#lgScr div{flex-direction:column}#lgScr button{flex:none;min-height:130px}}@media (prefers-reduced-motion:reduce){#lgScr button{animation:none}}'
  ].join('\n'); D.head.appendChild(css);
  var scr = null;
  function ask() {
    return new Promise(function (ok) {
      if (scr) return ok(null); scr = D.createElement('div'); scr.id = 'lgScr'; scr.className = 'race-ui'; scr.setAttribute('role', 'dialog'); scr.setAttribute('aria-label', 'Español / English'); scr.style.backgroundImage = 'url(img/load/skysurf.webp)';
      scr.innerHTML = '<b>SKYSURF</b><div><button type="button" lang="es" data-l="es">Español</button><button type="button" lang="en" data-l="en">English</button></div>'; H.classList.add('lg-on');
      ['click', 'pointerdown', 'mousedown', 'touchstart', 'keydown'].forEach(function (n) { scr.addEventListener(n, function (e) { e.stopPropagation(); }, { passive: true }); });
      scr.querySelectorAll('button').forEach(function (b) { b.addEventListener('click', function () {
        if (!scr) return; var s = scr; scr = null; set(b.dataset.l); try { if (window.SkySfx) SkySfx.play('ui_click', .6); } catch (e) {} H.classList.remove('lg-on'); s.classList.add('bye'); setTimeout(function () { s.remove(); }, 420); ok(b.dataset.l);
      }); });
      D.body.appendChild(scr);
    });
  }
  window.T = T; window.Lang = { get: function () { return cur; }, set: set, add: add, dom: dom, ask: ask, asking: function () { return !!scr; } };
  if (!cur) ask();
})();
