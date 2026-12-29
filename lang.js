/* TWO LANGUAGES. T('key', {n: 3}) gives the word in the language the player picked; every part adds its own words with Lang.add({ key: ['español', 'english'] }).
   Lang.get() 'es' | 'en' | null (nothing picked yet) · Lang.set('es') · event 'skysurf:lang' {detail:{lang}} when it changes.
   Lang.dom('#root', { English: 'Español' }, [[/^Lap (\d+)$/, 'Vuelta $1']]) translates a screen that some other file builds in English: whole pieces of text, also those
   that appear later, and what stands in placeholder, title and aria-label. The list at the end is for texts with a number or a name in them. Most of it is in lang_es.js.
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
  var ROOTS = [], was = new WeakMap();
  function spanish(k, R) { /* undefined: not a text we know */
    if (Object.prototype.hasOwnProperty.call(R.dict, k)) return R.dict[k];
    for (var i = 0; i < R.rules.length; i++) if (R.rules[i][0].test(k)) return k.replace(R.rules[i][0], R.rules[i][1]);
  }
  function swap(now, m, R) { /* one piece of text; what stood there in English is remembered */
    var en = m && m.shown === now ? m.en : now, k = en.trim(), es = k ? spanish(k, R) : undefined; if (es === undefined) return null;
    return { en: en, shown: use() === 'es' ? en.replace(k, function () { return es; }) : en };
  }
  function word(n, R) { var now = n.nodeValue, r = swap(now, was.get(n), R); if (!r) return; if (r.shown !== now) n.nodeValue = r.shown; was.set(n, r); }
  var ATTR = ['placeholder', 'title', 'aria-label'];
  function attrs(e, R) { var m = was.get(e) || {}; ATTR.forEach(function (a) { var now = e.getAttribute(a), r = now ? swap(now, m[a], R) : null; if (!r) return; if (r.shown !== now) e.setAttribute(a, r.shown); m[a] = r; was.set(e, m); }); }
  function walk(root, R) { var w = D.createTreeWalker(root, NodeFilter.SHOW_TEXT), n; while ((n = w.nextNode())) if (!/^(SCRIPT|STYLE)$/.test(n.parentNode.nodeName)) word(n, R); attrs(root, R); root.querySelectorAll('[placeholder],[title],[aria-label]').forEach(function (e) { attrs(e, R); }); }
  function hook(R) {
    var e = D.querySelector(R.sel); if (!e || R.el === e) return; R.el = e; walk(e, R); if (R.ob) R.ob.disconnect();
    R.ob = new MutationObserver(function () { walk(e, R); R.ob.takeRecords(); }); R.ob.observe(e, { childList: true, characterData: true, subtree: true, attributes: true, attributeFilter: ATTR });
  }
  function dom(sel, dict, rules) { var R = { sel: sel, dict: dict, rules: rules || [], el: null, ob: null }; ROOTS.push(R); hook(R); }
  function paint() { ROOTS.forEach(function (R) { if (R.el) { walk(R.el, R); if (R.ob) R.ob.takeRecords(); } }); }
  function watch() { ROOTS.forEach(hook); new MutationObserver(function () { ROOTS.forEach(hook); }).observe(D.body, { childList: true }); }
  if (D.body) watch(); else addEventListener('DOMContentLoaded', watch);

  dom('#psBox', { Paused: 'Pausa', Time: 'Tiempo', Speed: 'Velocidad', Best: 'Récord', Resume: 'Seguir', Restart: 'Reiniciar', Menu: 'Menú', REPLAY: 'REPETICIÓN', Space: 'Espacio', Enter: 'Intro' });
  dom('#rot', { 'Turn your phone sideways to surf ↻': 'Gira el móvil para jugar' });
  dom('#inpSw', { Phone: 'Móvil', PC: 'PC' });

  /* the tips on the loading screen */
  var touch = H.classList.contains('touch'), TIPS = ['Las curvas amplias y suaves te dan velocidad.', 'Mira adonde quieres ir: la rampa hace el resto.', touch ? 'Desliza el dedo despacio. No hay prisa.' : 'Mueve el ratón despacio. No hay prisa.'], cu = window.__cu, old = cu && cu.tip;
  if (cu && old) { cu.tip = function () { return use() === 'es' ? TIPS[Math.floor(Math.random() * TIPS.length)] : old(); }; var p = D.querySelector('#cu .cu-tip'); if (p && use() === 'es' && H.classList.contains('booting')) p.textContent = cu.tip(); }

  /* ---------- the choice ---------- */
  var css = D.createElement('style'); css.textContent = [
    '#lgScr{position:fixed;inset:0;z-index:500;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:clamp(18px,7vh,56px);padding:max(16px,var(--sat,0px)) max(20px,var(--sar,0px)) max(16px,env(safe-area-inset-bottom)) max(20px,var(--sal,0px));box-sizing:border-box;overflow:hidden;color:#fff;background:#2a1a58 center/cover;transition:opacity .38s ease,transform .38s ease;-webkit-user-select:none;user-select:none;touch-action:manipulation}',
    '#lgScr:before{content:"";position:absolute;inset:0;background:radial-gradient(90% 80% at 50% 45%,rgba(10,10,12,.4),rgba(10,10,12,.84))}#lgScr>*{position:relative}',
    '#lgScr.bye{opacity:0;transform:scale(1.06);pointer-events:none}html.lg-on #modeScr{display:none!important}',
    '#lgScr b{font-size:clamp(110px,min(30vh,42vw),260px);line-height:1}',
    '#lgScr div{display:flex;gap:clamp(16px,3.4vw,40px);width:min(860px,100%);justify-content:center}',
    '#lgScr button{flex:1 1 0;min-width:0;min-height:clamp(84px,22vh,130px);border:0;border-radius:10px;cursor:pointer;font:700 clamp(26px,min(4.2vw,9vh),48px)/1 system-ui,-apple-system,"Segoe UI",sans-serif;letter-spacing:-.02em;color:#0e0e10;background:#fff;animation:lgIn .55s cubic-bezier(.2,1.4,.4,1) both;transition:transform .1s,box-shadow .1s}',
    '#lgScr button+button{animation-delay:.09s}',
    '#lgScr button:active{transform:scale(.98)}#lgScr button:focus-visible{outline:3px solid #fff;outline-offset:4px}@keyframes lgIn{from{opacity:0;transform:translateY(40px) scale(.9)}}',
    '@media (orientation:portrait){#lgScr div{flex-direction:column}#lgScr button{flex:none;min-height:88px}}@media (prefers-reduced-motion:reduce){#lgScr button{animation:none}}'
  ].join('\n'); D.head.appendChild(css);
  var scr = null;
  function ask() {
    return new Promise(function (ok) {
      if (scr) return ok(null); scr = D.createElement('div'); scr.id = 'lgScr'; scr.className = 'race-ui'; scr.setAttribute('role', 'dialog'); scr.setAttribute('aria-label', 'Español / English'); scr.style.backgroundImage = 'url(img/load/skysurf.webp)';
      scr.innerHTML = '<b>' + skLogo() + '</b><div><button type="button" lang="es" data-l="es">Español</button><button type="button" lang="en" data-l="en">English</button></div>'; H.classList.add('lg-on');
      ['click', 'pointerdown', 'mousedown', 'touchstart', 'keydown'].forEach(function (n) { scr.addEventListener(n, function (e) { e.stopPropagation(); }, { passive: true }); });
      scr.querySelectorAll('button').forEach(function (b) { b.addEventListener('click', function () {
        if (!scr) return; var s = scr; scr = null; set(b.dataset.l); try { if (window.SkySfx) SkySfx.play('ui_click', .6); } catch (e) {} H.classList.remove('lg-on'); s.classList.add('bye'); setTimeout(function () { s.remove(); }, 420); ok(b.dataset.l);
      }); });
      D.body.appendChild(scr);
    });
  }
  window.T = T; window.Lang = { get: function () { return cur; }, set: set, add: add, dom: dom, asking: function () { return !!scr; } };
  if (!cur) ask();
})();
