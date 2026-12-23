/* MODE FLOW: first pick Single player / Multiplayer / Hot seat, then theme + map + PLAY. */
(function () {
  var html = document.documentElement, MODE = null;
  var ART = { single: 'img/mode_single.jpg', multi: 'img/mode_online.jpg?v=2', hot: 'img/mode_local.jpg?v=2' };
  var MODES = {
    single: { t: 'SINGLE PLAYER', s: 'Chase your best time and the world ghosts', go: 'PLAY' },
    multi: { t: 'ONLINE MULTIPLAYER', s: 'Online rooms · race friends live', go: 'CONTINUE' },
    hot: { t: 'LOCAL MULTIPLAYER', s: 'One device · pass it around · slowest drives', go: 'CHOOSE PLAYERS' }
  };
  var css = document.createElement('style');
  css.textContent = [
    '#modeScr{position:absolute;inset:0;display:none;flex-direction:column;align-items:center;justify-content:center;gap:clamp(14px,4vh,34px);padding:max(16px,var(--sat,0px)) max(16px,var(--sar,0px)) max(16px,var(--sab,0px)) max(16px,var(--sal,0px));box-sizing:border-box;z-index:5}',
    'html.mf-pick #modeScr{display:flex}html.mf-pick #overlay .mn-shell{display:none!important}',
    '#modeScr h1{margin:0;font:900 clamp(34px,8vw,84px)/1 Impact,"Arial Black",sans-serif;letter-spacing:.06em;color:#fff;text-shadow:0 4px 30px rgba(80,200,255,.55)}',
    '#modeScr .mf-tag{margin-top:-10px;color:#9fdcff;font:600 clamp(11px,1.6vw,14px) system-ui,sans-serif;letter-spacing:.3em;text-transform:uppercase;opacity:.8}',
    '#modeScr .mf-row{display:flex;gap:clamp(10px,2vw,22px);width:min(980px,100%);justify-content:center}',
    '#modeScr .mf-card{flex:1 1 0;max-width:320px;min-height:clamp(130px,36vh,280px);display:flex;flex-direction:column;align-items:flex-start;justify-content:flex-end;gap:6px;padding:clamp(12px,2vw,20px);border-radius:18px;cursor:pointer;text-align:left;color:#fff;background:linear-gradient(160deg,rgba(255,255,255,.16),rgba(255,255,255,.04));border:1px solid rgba(255,255,255,.22);backdrop-filter:blur(14px);-webkit-backdrop-filter:blur(14px);box-shadow:0 10px 40px rgba(0,0,0,.35);transition:transform .15s,border-color .15s,background .15s;position:relative;overflow:hidden}',
    '#modeScr .mf-card:hover,#modeScr .mf-card:focus-visible{transform:translateY(-4px);border-color:#5ee7ff;background:linear-gradient(160deg,rgba(94,231,255,.28),rgba(255,255,255,.06));outline:none}',
    '#modeScr .mf-card .mf-art{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:center 62%;z-index:0;transition:transform .35s}#modeScr .mf-card:hover .mf-art{transform:scale(1.06)}',
    '#modeScr .mf-card:after{content:"";position:absolute;inset:0;z-index:1;background:linear-gradient(to top,rgba(5,8,20,.9) 0%,rgba(5,8,20,.35) 30%,rgba(5,8,20,0) 55%)}',
    '#modeScr .mf-card b,#modeScr .mf-card small{position:relative;z-index:2;text-shadow:0 2px 8px rgba(0,0,0,.6)}',
    '#modeScr .mf-card b{font:900 clamp(16px,2.4vw,26px) Impact,"Arial Black",sans-serif;letter-spacing:.05em}',
    '#modeScr .mf-card small{font:500 clamp(10px,1.3vw,13px) system-ui,sans-serif;color:#cfe9ff;opacity:.85;line-height:1.3;min-height:2.6em}',
    '#modeScr .mf-mini{display:flex;gap:10px}#modeScr .mf-mini button{background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.2);color:#dff;border-radius:999px;padding:7px 16px;font:600 12px system-ui,sans-serif;letter-spacing:.08em;cursor:pointer}',
    '.mf-back{display:inline-flex;align-items:center;gap:8px;align-self:flex-start;background:rgba(255,255,255,.08);border:1px solid rgba(255,255,255,.22);color:#fff;border-radius:999px;padding:5px 14px 5px 10px;font:700 12px system-ui,sans-serif;letter-spacing:.12em;cursor:pointer;margin-bottom:6px}',
    '.mf-back i{font-style:normal;font-size:16px;line-height:1}.mf-back em{font-style:normal;color:#5ee7ff}',
    'html.mf-flow #mpBtn,html.mf-flow #hsBtn,html.mf-flow .pm-ic.mf-hide{display:none!important}',
    'html.mf-flow .mn-row:has(#mpBtn):not(:has(button:not(#mpBtn):not(#hsBtn))){display:none}',
    'html.touch #modeScr .mf-card{min-height:clamp(110px,42vh,220px)}'
  ].join('\n');
  document.head.appendChild(css);

  function $(id) { return document.getElementById(id); }
  function pick(m) {
    MODE = m; html.classList.remove('mf-pick');
    var M = MODES[m], back = $('mfBack');
    if (back) back.innerHTML = '<i>&#8249;</i>MODE · <em>' + M.t + '</em>';
    var sp = document.querySelector('#go span'); if (sp) sp.textContent = M.go;
    html.classList.toggle('mf-multi', m === 'multi'); html.classList.toggle('mf-hot', m === 'hot');
  }
  function toPick() { MODE = null; html.classList.add('mf-pick'); }
  window.ModeFlow = { pick: pick, toPick: toPick, mode: function () { return MODE; } };

  function init() {
    var ov = $('overlay'), left = document.querySelector('.mn-left'), go = $('go');
    if (!ov || !left || !go || $('modeScr')) return;
    html.classList.add('mf-flow', 'mf-pick');
    var scr = document.createElement('div'); scr.id = 'modeScr';
    scr.innerHTML = '<h1>SKYSURF</h1><div class="mf-tag">choose how to play</div><div class="mf-row">' +
      Object.keys(MODES).map(function (k) { var M = MODES[k]; return '<button type="button" class="mf-card" data-mode="' + k + '"><img class="mf-art" src="' + ART[k] + '" alt="" draggable="false"><b>' + M.t + '</b><small>' + M.s + '</small></button>'; }).join('') +
      '</div><div class="mf-mini"><button type="button" data-cl="lbBtn">Leaderboard</button><button type="button" data-cl="howBtn">How to surf</button></div>';
    ov.appendChild(scr);
    ['click', 'pointerdown', 'mousedown', 'touchstart'].forEach(function (t) { scr.addEventListener(t, function (e) { e.stopPropagation(); }); });
    scr.querySelectorAll('[data-mode]').forEach(function (b) { b.addEventListener('click', function () { pick(b.dataset.mode); }); });
    scr.querySelectorAll('[data-cl]').forEach(function (b) { b.addEventListener('click', function () { var el = $(b.dataset.cl); if (el) el.click(); }); });

    var back = document.createElement('button'); back.type = 'button'; back.id = 'mfBack'; back.className = 'mf-back';
    back.addEventListener('click', function (e) { e.stopPropagation(); toPick(); });
    left.insertBefore(back, left.querySelector('.mn-label') || left.firstChild);

    // PLAY becomes CONTINUE for multiplayer / hot seat
    go.addEventListener('click', function (e) {
      if (MODE === 'multi' && !(window.Multiplayer && Multiplayer.racing && Multiplayer.racing())) { e.stopImmediatePropagation(); e.preventDefault(); var b = $('mpBtn'); if (b) b.click(); }
      else if (MODE === 'hot') { e.stopImmediatePropagation(); e.preventDefault(); if (window.HotSeat) HotSeat.open(); }
    }, true);

    // phone bar: hide the old Online / Hot seat shortcuts
    function hideIcons() { document.querySelectorAll('.pm-ic').forEach(function (b) { var t = (b.textContent || '').trim(); if (t === 'Online' || t === 'Hot seat') b.classList.add('mf-hide'); }); }
    hideIcons(); setTimeout(hideIcons, 500); setTimeout(hideIcons, 2000);
  }
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', init); else init();
})();
