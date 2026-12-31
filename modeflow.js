/* MODE FLOW: the start menu. The big card is the family race (race/ui.js); under it Single player / Multiplayer / Hot seat, then theme + map + PLAY.
   Its words are in both languages (lang.js) and change at once when the other one is set. */
(function () {
  var html = document.documentElement, MODE = null;
  var ART = { family: 'img/mode_family.jpg?v=2', single: 'img/mode_single.jpg', multi: 'img/mode_online.jpg?v=3', hot: 'img/mode_local.jpg?v=3' };
  Lang.add({
    mf_how: ['Elige cómo jugar', 'Choose how to play'], mf_fam: ['Juega con amigos', 'Play with friends'], mf_fam_s: ['Todos juntos, en directo', 'Everybody together, live'], mf_fam_go: ['Jugar', 'Play'],
    mf_single: ['Un jugador', 'Single player'], mf_single_s: ['Mejora tu tiempo y gana a los fantasmas', 'Chase your best time and the world ghosts'], mf_single_go: ['Jugar', 'Play'],
    mf_multi: ['Online', 'Online multiplayer'], mf_multi_s: ['Partida rápida o sala con código', 'Quick match or a room with a code'], mf_multi_go: ['Seguir', 'Continue'],
    mf_hot: ['Por turnos', 'Local multiplayer'], mf_hot_s: ['Un solo móvil, de mano en mano', 'One device · pass it around · slowest drives'], mf_hot_go: ['Elegir jugadores', 'Choose players'],
    mf_mode: ['Modo', 'Mode'], mf_learn: ['Aprender', 'Learn to surf'], mf_lb: ['Récords', 'Leaderboard'], mf_ctl: ['Controles', 'Controls'], mf_ok: ['Vale', 'Got it'],
    mc_slide: ['Desliza el dedo', 'Slide your finger'], mc_slide_s: ['para girar', 'to steer'], mc_mouse: ['Mueve el ratón', 'Move the mouse'], mc_back: ['Volver', 'Respawn'], mc_back_s: ['si te caes', 'if you fall off'], mc_re: ['Reiniciar', 'Restart'], mc_re_s: ['desde el principio', 'from the start'],
    mc_pause: ['Pausa', 'Pause'], mc_pause_s: ['parar y ver el menú', 'stop and see the menu'], mc_speed: ['Giro', 'Steering'], mc_speed_s: ['más lento o más rápido', 'slower or faster'], mc_space: ['Espacio', 'Space'], mc_full: ['pantalla completa', 'full screen'], mc_mute: ['sonido sí / no', 'sound on / off'], mc_backpc: ['volver al último control', 'back to the last checkpoint'], mc_pausepc: ['pausa', 'pause']
  });
  var MODES = {}; ['single', 'multi', 'hot'].forEach(function (k) { MODES[k] = { get t() { return T('mf_' + k); }, get s() { return T('mf_' + k + '_s'); }, get go() { return T('mf_' + k + '_go'); } }; });
  var css = document.createElement('style');
  css.textContent = [
    '#modeScr{position:absolute;inset:0;display:none;flex-direction:column;align-items:center;justify-content:center;gap:clamp(14px,4vh,34px);padding:max(16px,var(--sat,0px)) max(16px,var(--sar,0px)) max(16px,var(--sab,0px)) max(16px,var(--sal,0px));box-sizing:border-box;z-index:5}',
    'html.mf-pick #modeScr{display:flex}html.mf-pick #overlay .mn-shell{display:none!important}',
    '#modeScr h1{margin:0;line-height:1;color:#fff}#modeScr h1 .sk-wide{display:none}',
    '#modeScr .mf-tag{margin-top:-4px;color:rgba(255,255,255,.66);font:600 clamp(11px,1.6vw,14px) system-ui,sans-serif;letter-spacing:.01em;opacity:.9}',
    '#modeScr .mf-row{display:flex;gap:clamp(10px,2vw,22px);width:min(980px,100%);justify-content:center}',
    '#modeScr .mf-card{flex:1 1 0;max-width:320px;min-height:clamp(130px,36vh,280px);display:flex;flex-direction:column;align-items:flex-start;justify-content:flex-end;gap:6px;padding:clamp(12px,2vw,20px);border-radius:8px;cursor:pointer;text-align:left;color:#fff;background:linear-gradient(160deg,rgba(255,255,255,.16),rgba(255,255,255,.04));border:1px solid rgba(255,255,255,.14);box-shadow:none;transition:transform .15s,border-color .15s,background .15s;position:relative;overflow:hidden}',
    '#modeScr .mf-card:hover,#modeScr .mf-card:focus-visible{transform:none;border-color:#fff;background:linear-gradient(160deg,rgba(255,255,255,.28),rgba(255,255,255,.06));outline:none}',
    '#modeScr .mf-card .mf-art{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:center 62%;z-index:0;transition:transform .35s}#modeScr .mf-card:hover .mf-art{transform:scale(1.03)}',
    '#modeScr .mf-card:after{content:"";position:absolute;inset:0;z-index:1;background:linear-gradient(to top,rgba(5,8,20,.9) 0%,rgba(5,8,20,.35) 30%,rgba(5,8,20,0) 55%)}',
    '#modeScr .mf-card b,#modeScr .mf-card small{position:relative;z-index:2;text-shadow:0 2px 8px rgba(0,0,0,.6)}',
    '#modeScr .mf-card b{font:700 clamp(15px,1.7vw,20px)/1.15 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;letter-spacing:-.015em}',
    '#modeScr .mf-card small{font:500 clamp(10px,1.3vw,13px) system-ui,sans-serif;color:rgba(255,255,255,.72);line-height:1.3;min-height:2.6em}',
    '#modeScr .mf-card .mf-n{position:absolute;top:8px;left:8px;z-index:2;font:800 clamp(12px,1.5vw,15px)/1 system-ui,sans-serif;font-style:normal;color:#fff;background:rgba(10,10,12,.72);border-radius:4px;padding:6px 8px;font-weight:600;font-size:12px}',
    '#modeScr .mf-mini{display:flex;gap:10px}#modeScr .mf-mini button{background:rgba(18,18,21,.7);border:1px solid rgba(255,255,255,.16);color:#fff;border-radius:6px;padding:7px 16px;font:600 13px system-ui,sans-serif;letter-spacing:0;cursor:pointer}',
    '.mf-back{display:inline-flex;align-items:center;gap:8px;align-self:flex-start;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.22);color:#fff;border-radius:6px;padding:5px 14px 5px 10px;font:600 13px system-ui,sans-serif;letter-spacing:0;cursor:pointer;margin-bottom:6px}',
    '.mf-back i{font-style:normal;font-size:16px;line-height:1}.mf-back em{font-style:normal;color:#fff}',
    'html.mf-flow #mpBtn,html.mf-flow #hsBtn,html.mf-flow .pm-ic.mf-hide{display:none!important}',
    'html.mf-flow .mn-row:has(#mpBtn):not(:has(button:not(#mpBtn):not(#hsBtn))){display:none}',
    /* the family race: what everybody has come for, so nobody has to look for it */
    '#modeScr .mf-fam{position:relative;flex:none;width:min(980px,100%);height:clamp(118px,34vh,290px);display:flex;align-items:center;justify-content:space-between;gap:16px;padding:0 clamp(16px,3vw,38px);border:1px solid rgba(255,255,255,.2);border-radius:10px;overflow:hidden;cursor:pointer;color:#fff;text-align:left;background:#0e0e10;transition:border-color .15s}',
    '#modeScr .mf-fam:hover{border-color:#fff}#modeScr .mf-fam:active{transform:scale(.985)}#modeScr .mf-fam:focus-visible,#modeScr .mf-card:focus-visible,.mf-back:focus-visible,#modeScr .mf-mini button:focus-visible{outline:2px solid #fff;outline-offset:3px}',
    '#modeScr .mf-fam img{position:absolute;top:0;right:0;width:84%;height:100%;object-fit:cover;object-position:60% 40%;z-index:0}#modeScr .mf-fam:before{content:"";position:absolute;inset:0;z-index:1;background:linear-gradient(90deg,rgb(14,14,16) 0%,rgb(14,14,16) 17%,rgba(14,14,16,.78) 38%,rgba(14,14,16,0) 66%)}',
    '#modeScr .mf-fam>span{position:relative;z-index:2;min-width:0}#modeScr .mf-fam b{display:block;font:800 calc((clamp(30px,min(5.6vw,12vh),68px))*0.8)/.98 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;letter-spacing:-.03em}#modeScr .mf-fam small{display:block;margin-top:6px;font:500 clamp(13px,1.5vw,18px)/1.25 system-ui,sans-serif;color:rgba(255,255,255,.72)}',
    '#modeScr .mf-fam i{position:relative;z-index:2;flex:none;font:700 clamp(17px,min(1.9vw,5.4vh),24px)/1 system-ui,sans-serif;font-style:normal;letter-spacing:-.01em;color:#0e0e10;padding:.85em 2.1em;border-radius:6px;background:#fff}',
    '#modeScr{gap:clamp(9px,2.4vh,24px)}#modeScr h1{font-size:clamp(64px,min(26vw,18vh),190px)}#modeScr .mf-card{min-height:0;height:clamp(76px,23vh,210px)}',
    '#modeScr .mf-mini button:hover{border-color:rgba(255,255,255,.6)}',
    '#modeScr .mf-mini{flex-wrap:nowrap;justify-content:center;max-width:100%}#modeScr .mf-mini button{min-height:44px;white-space:nowrap}',
    '@media (max-height:560px){#modeScr h1{display:none}#modeScr .mf-tag{display:none}#modeScr .mf-card small{display:none}#modeScr .mf-card{align-items:center;text-align:center}#modeScr .mf-mini{gap:7px}#modeScr .mf-mini button{min-height:48px;padding:0 clamp(11px,1.9vw,20px);font-size:13px}}',
    '@media (orientation:landscape) and (max-height:560px){html.touch #modeScr h1{display:block;position:absolute;top:max(8px,var(--sat,0px));left:max(16px,var(--sal,0px));font-size:40px}html.touch #modeScr h1 .sk-logo{display:none}html.touch #modeScr h1 .sk-wide{display:block}html.touch #modeScr{padding-top:calc(max(8px,var(--sat,0px)) + 50px);padding-bottom:max(10px,env(safe-area-inset-bottom));justify-content:space-between;gap:8px}#modeScr .mf-fam{flex:1 1 auto;height:auto;min-height:104px;max-height:190px}}',
    '@media (orientation:portrait) and (max-width:700px){#modeScr .mf-fam{height:auto;min-height:170px;flex-direction:column;align-items:flex-start;justify-content:center}#modeScr .mf-row{gap:8px}#modeScr .mf-card{height:120px;padding:10px}#modeScr .mf-card b{font-size:14px}#modeScr .mf-card small{display:none}#modeScr .mf-mini{flex-wrap:wrap}}',
    /* what the controls are */
    '#mfCtl{position:fixed;inset:0;z-index:90;display:flex;align-items:center;justify-content:center;background:rgba(8,8,10,.78);padding:max(12px,var(--sat,0px)) max(16px,var(--sar,0px)) max(12px,env(safe-area-inset-bottom)) max(16px,var(--sal,0px));box-sizing:border-box;color:#fff}',
    '#mfCtl>div{width:min(640px,100%);max-height:100%;background:#141417;border:1px solid rgba(255,255,255,.14);border-radius:10px;padding:clamp(14px,4vh,30px) clamp(16px,3vw,32px);box-shadow:0 24px 70px rgba(0,0,0,.55)}#mfCtl h2{margin:0 0 clamp(8px,2.4vh,18px);font:800 calc((clamp(26px,7vh,42px))*0.8)/1 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;letter-spacing:-.02em}',
    '#mfCtl ul{list-style:none;margin:0;padding:0;display:grid;grid-template-columns:1fr 1fr;gap:clamp(6px,1.8vh,14px) 18px}#mfCtl li{display:flex;align-items:center;gap:12px;min-height:44px;font:500 14px/1.25 system-ui,sans-serif;color:rgba(255,255,255,.7)}#mfCtl li b{display:block;font:800 16px/1.2 system-ui,sans-serif;color:#fff}#mfCtl li u{flex:none;min-width:46px;height:44px;padding:0 10px;box-sizing:border-box;display:flex;align-items:center;justify-content:center;border-radius:6px;background:rgba(255,255,255,.1);text-decoration:none;font:800 14px system-ui,sans-serif;color:#fff}#mfCtl u svg{width:24px;height:24px}',
    '#mfCtl button:focus{outline:0}#mfCtl button:focus-visible{outline:2px solid #fff;outline-offset:3px}#mfCtl button{display:block;margin:clamp(10px,2.6vh,22px) 0 0 auto;min-height:50px;min-width:150px;border:0;border-radius:6px;background:#fff;color:#0e0e10;font:700 16px system-ui,sans-serif;cursor:pointer}',
    '@media (orientation:portrait) and (max-width:700px){#mfCtl ul{grid-template-columns:1fr}}@media (prefers-reduced-motion:reduce){#modeScr .mf-fam{animation:none}}'
  ].join('\n');
  document.head.appendChild(css);

  function $(id) { return document.getElementById(id); }
  function pick(m) {
    MODE = m; html.classList.remove('mf-pick');
    label();
    html.classList.toggle('mf-multi', m === 'multi'); html.classList.toggle('mf-hot', m === 'hot');
  }
  function label() { /* the way back, and what PLAY says */
    var M = MODES[MODE], back = $('mfBack'), sp = document.querySelector('#go span'); if (!M) return;
    if (back) back.innerHTML = '<i>&#8249;</i>' + T('mf_mode') + ' · <em>' + M.t + '</em>'; if (sp) sp.textContent = M.go;
  }
  function I(p) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + '</svg>'; }
  function controls() { /* shown over the start menu */
    var old = $('mfCtl'); if (old) old.remove(); var d = document.createElement('div'), touch = html.classList.contains('touch'), li = function (k, b, s) { return '<li><u>' + k + '</u><span>' + (b ? '<b>' + b + '</b>' : '') + (s || '') + '</span></li>'; }; d.id = 'mfCtl'; d.className = 'race-ui'; d.setAttribute('role', 'dialog');
    d.innerHTML = '<div><h2>' + T('mf_ctl') + '</h2><ul>' + (touch ?
      li(I('<path d="M9 21c-2-2-4-5-5-7 0-2 2-2 3-1l2 2V5a1.6 1.6 0 0 1 3.200 0v6l5 1.200c1.600.4 2 1.800 1.700 3.200L18 21z"/>'), T('mc_slide'), T('mc_slide_s')) + li(I('<circle cx="12" cy="12" r="3"/><path d="M12 2v4M12 18v4M2 12h4M18 12h4"/>'), T('mc_back'), T('mc_back_s')) + li(I('<path d="M3 12a9 9 0 1 0 3-6.700M3 4v5h5"/>'), T('mc_re'), T('mc_re_s')) + li('− +', T('mc_speed'), T('mc_speed_s')) + li(I('<path d="M8 5v14M16 5v14"/>'), T('mc_pause'), T('mc_pause_s')) :
      li(I('<rect x="6" y="3" width="12" height="18" rx="6"/><path d="M12 7v4"/>'), T('mc_mouse'), T('mc_slide_s')) + li(T('mc_space'), '', T('mc_re_s')) + li('R', '', T('mc_backpc')) + li('Esc', '', T('mc_pausepc')) + li('O', '', T('mc_full')) + li('N', '', T('mc_mute'))) + '</ul><button type="button">' + T('mf_ok') + '</button></div>';
    var gone = function () { d.remove(); removeEventListener('keydown', key, true); }, key = function (e) { if (e.code === 'Escape') { e.stopImmediatePropagation(); gone(); } };
    ['pointerdown', 'mousedown', 'touchstart'].forEach(function (n) { d.addEventListener(n, function (e) { e.stopPropagation(); }, { passive: true }); });
    d.addEventListener('click', function (e) { e.stopPropagation(); if (e.target === d || e.target.closest('button')) gone(); }); addEventListener('keydown', key, true); document.body.appendChild(d); d.querySelector('button').focus({ preventScroll: true });
  }
  function toPick() { MODE = null; html.classList.add('mf-pick'); }
  window.ModeFlow = { pick: pick, controls: controls, toPick: toPick, mode: function () { return MODE; } };

  function init() {
    var ov = $('overlay'), left = document.querySelector('.mn-left'), go = $('go');
    if (!ov || !left || !go || $('modeScr')) return;
    html.classList.add('mf-flow', 'mf-pick');
    var scr = document.createElement('div'); scr.id = 'modeScr';
    ov.appendChild(scr);
    function fill() { /* again when the language changes; the clicks are caught further out, so they stay */
      scr.innerHTML = '<h1>' + skLogo() + skLogo(true) + '</h1><div class="mf-tag">' + T('mf_how') + '</div>' +
        '<button type="button" class="mf-fam" id="famBtn"><img src="' + ART.family + '" alt="" draggable="false"><span><b>' + T('mf_fam') + '</b><small>' + T('mf_fam_s') + '</small></span><i>' + T('mf_fam_go') + '</i></button><div class="mf-row">' +
        Object.keys(MODES).map(function (k) { var M = MODES[k]; return '<button type="button" class="mf-card" data-mode="' + k + '"><img class="mf-art" src="' + ART[k] + '" alt="" draggable="false">' + (k === 'single' && window.MapCount ? '<em class="mf-n">' + T('mg_n', { n: MapCount }) + '</em>' : '') + '<b>' + M.t + '</b><small>' + M.s + '</small></button>'; }).join('') +
        '</div><div class="mf-mini"><button type="button" id="tutBtn">' + T('mf_learn') + '</button>' + (window.Characters ? '<button type="button" id="whoBtn"><img class="wh-me" src="' + Characters.pic(Characters.id) + '" alt="">' + T('wh_btn') + '</button>' : '') + '<button type="button" data-cl="lbBtn">' + T('mf_lb') + '</button><button type="button" id="ctlBtn">' + T('mf_ctl') + '</button></div>';
    }
    fill(); addEventListener('skysurf:mapcount', fill); addEventListener('skysurf:lang', function () { fill(); label(); });
    ['click', 'pointerdown', 'mousedown', 'touchstart'].forEach(function (t) { scr.addEventListener(t, function (e) { e.stopPropagation(); }); });
    scr.addEventListener('click', function (e) {
      var b = e.target.closest('button'); if (!b) return;
      if (b.id === 'famBtn') { if (window.RaceUI && RaceUI.open) RaceUI.open(); }
      else if (b.id === 'tutBtn') { if (window.KidsTutorial) KidsTutorial.run({ exit: true }); }
      else if (b.id === 'ctlBtn') controls();
      else if (b.id === 'whoBtn') Characters.open();
      else if (b.dataset.mode) pick(b.dataset.mode);
      else if (b.dataset.cl) { var el = $(b.dataset.cl); if (el) el.click(); }
    });

    var back = document.createElement('button'); back.type = 'button'; back.id = 'mfBack'; back.className = 'mf-back';
    back.addEventListener('click', function (e) { e.stopPropagation(); toPick(); });
    left.insertBefore(back, left.querySelector('.mn-label') || left.firstChild);

    // PLAY becomes CONTINUE for multiplayer / hot seat
    go.addEventListener('click', function (e) {
      if (MODE === 'multi' && !(window.Multiplayer && Multiplayer.racing && Multiplayer.racing())) { e.stopImmediatePropagation(); e.preventDefault(); var b = $('mpBtn'); if (b) b.click(); }
      else if (MODE === 'hot' && !(window.HotSeat && HotSeat.starting)) { /* not when a turn itself presses PLAY */ e.stopImmediatePropagation(); e.preventDefault(); if (window.HotSeat) HotSeat.open(); }
    }, true);

    // phone bar: hide the old Online / Hot seat shortcuts
    function hideIcons() { document.querySelectorAll('.pm-ic').forEach(function (b) { var t = (b.textContent || '').trim(); if (t === 'Online' || t === 'Hot seat' || t === 'Por turnos') b.classList.add('mf-hide'); }); }
    hideIcons(); setTimeout(hideIcons, 500); setTimeout(hideIcons, 2000);
  }
  /* Esc on the page with the maps goes back to the start menu. What was on screen is looked up before anybody reacts to the key: the Esc that pauses a ride must not do this too */
  var atMaps = false;
  addEventListener('keydown', function (e) { if (e.code !== 'Escape') return; var ov = $('overlay'); atMaps = !e.repeat && !!MODE && !!ov && getComputedStyle(ov).display !== 'none' && !html.classList.contains('ps-on') && !html.classList.contains('ps-out') && !html.classList.contains('mp-live') && !html.classList.contains('pm-sheet') && !/^(SELECT|INPUT)$/.test(e.target.tagName || ''); }, true);
  addEventListener('keydown', function (e) { if (e.code === 'Escape' && atMaps && !e.defaultPrevented) { atMaps = false; toPick(); } });

  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', init); else init();
})();
