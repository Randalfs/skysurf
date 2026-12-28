/* WHO YOU RIDE AS. Four skaters to choose from: the usual one ('') and the three characters in skater/a, skater/b and skater/c (skater/cloth.js draws them, skater/who/ has their pictures).
   Characters.open() shows the choice, Characters.pick('c') takes one, Characters.id says which one it is. It is saved as skysurf_who, everybody else reads window.__who; event 'skysurf:who' when it changes.
   Online rooms and the family race send the letter along (multiplayer.js, race/race.js), so the others see the same character. Loaded before the skater and before everything that shows him. */
(function () {
  'use strict';
  var D = document, KEY = 'skysurf_who', V = '?v=1', LIST = [['', 'wh_0'], ['a', 'wh_a'], ['b', 'wh_b'], ['c', 'wh_c']], scr = null, before = null, busy = '';
  function saved() { try { var s = localStorage.getItem(KEY) || ''; return /^[abc]$/.test(s) ? s : ''; } catch (e) { return ''; } }
  window.__who = saved(); var asked = /[?&]who=([abc0])/.exec(location.search); if (asked) window.__who = asked[1] === '0' ? '' : asked[1]; /* ?who=c tries one without saving it */
  if (window.Lang) Lang.add({ wh_btn: ['Patinador', 'Skater'], wh_title: ['Elige tu patinador', 'Choose your skater'], wh_ok: ['Listo', 'Done'], wh_0: ['Clásico', 'Classic'], wh_a: ['Prado', 'Meadow'], wh_b: ['Rayas', 'Stripes'], wh_c: ['Cuadros', 'Checkers'] });
  function t(k) { return window.Lang && window.T ? T(k) : k; }
  function pic(id) { return 'skater/who/' + (id || 'classic') + '.jpg' + V; }
  function name(id) { return t('wh_' + (id || '0')); }

  function pick(id) {
    id = /^[abc]$/.test(id) ? id : ''; if (id !== window.__who) { window.__who = id; try { localStorage.setItem(KEY, id); } catch (e) {} dispatchEvent(new CustomEvent('skysurf:who', { detail: { who: id } })); }
    busy = id || '-'; paint(); var mine = busy, end = function () { if (busy === mine) { busy = ''; paint(); if (window.Skater && window.__ctx && Skater.warm) Skater.warm(); } };
    if (window.Skater) Skater.load(id).then(end, end); else end(); /* fetched now, not when the ride starts */
  }

  var css = D.createElement('style'); css.textContent = [
    '#whoScr{position:fixed;inset:0;z-index:420;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:clamp(8px,2.6vh,26px);box-sizing:border-box;padding:max(10px,var(--sat,0px)) max(14px,var(--sar,0px)) max(10px,env(safe-area-inset-bottom)) max(14px,var(--sal,0px));background:radial-gradient(90% 80% at 50% 40%,#2b1a63,#0d0826 80%);color:#fff;font-family:system-ui,-apple-system,"Segoe UI",sans-serif;animation:whoIn .22s both}@keyframes whoIn{from{opacity:0}}',
    '#whoScr *{box-sizing:border-box}#whoScr h2{margin:0;flex:none;font:900 clamp(24px,min(5vw,8vh),54px)/1 Impact,"Arial Black",sans-serif;letter-spacing:.03em;text-align:center;text-shadow:0 3px 24px rgba(80,200,255,.45)}',
    '#whoScr .wh-row{flex:0 1 auto;min-height:0;display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:clamp(8px,1.6vw,20px);width:min(1080px,100%,calc((100dvh - 150px)*2.9))}',
    '#whoScr .wh-c{position:relative;min-width:0;min-height:0;padding:0;aspect-ratio:3/4;border:3px solid rgba(255,255,255,.16);border-radius:clamp(14px,2vw,22px);overflow:hidden;cursor:pointer;background:#1c1444;color:#fff;transition:transform .2s,border-color .2s,box-shadow .2s;touch-action:manipulation}',
    '#whoScr .wh-c img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}#whoScr .wh-c:active{transform:scale(.98)}#whoScr button{outline:0}#whoScr.wh-keys .wh-c:focus,#whoScr.wh-keys .wh-ok:focus{outline:4px solid #5ee7ff;outline-offset:3px}',
    '#whoScr .wh-c b{position:absolute;left:0;right:0;bottom:0;padding:1.6em .5em .5em;font:900 clamp(15px,min(2.4vw,5vh),28px)/1 Impact,"Arial Black",sans-serif;letter-spacing:.04em;text-align:center;background:linear-gradient(transparent,rgba(8,5,24,.85))}',
    '#whoScr .wh-c.on{border-color:#ffd23e;box-shadow:0 0 0 4px rgba(255,210,62,.28),0 14px 36px rgba(0,0,0,.45)}#whoScr .wh-c.on:before{content:"✓";position:absolute;z-index:2;top:8px;right:8px;width:30px;height:30px;border-radius:50%;background:#ffd23e;color:#2a1050;font:900 18px/30px system-ui,sans-serif;text-align:center}',
    '#whoScr .wh-c.wait:after{content:"";position:absolute;left:0;bottom:0;width:40%;height:5px;background:#5ee7ff;animation:whoGo .9s ease-in-out infinite alternate}@keyframes whoGo{to{transform:translateX(150%)}}',
    '#whoScr .wh-ok{flex:none;min-height:48px;min-width:min(260px,70vw);padding:0 34px;border:0;border-radius:999px;cursor:pointer;font:900 clamp(18px,3.4vh,24px)/1 system-ui,sans-serif;color:#2a1050;background:linear-gradient(180deg,#fff3a8,#ffd23e 55%,#ffb52e);box-shadow:0 5px 0 #b46b10}#whoScr .wh-ok:active{transform:translateY(4px);box-shadow:0 1px 0 #b46b10}',
    '@media (orientation:portrait) and (max-width:700px){#whoScr .wh-row{grid-template-columns:repeat(2,minmax(0,1fr));width:min(100%,calc((100dvh - 170px)*.72))}}',
    '#modeScr .mf-mini #whoBtn{display:inline-flex;align-items:center;gap:8px;padding-left:6px}#whoBtn img,#whoBox img{width:32px;height:32px;border-radius:50%;object-fit:cover;object-position:50% 12%;background:#2b1a63}',
    '#whoBox button{grid-column:2/4;display:flex;align-items:center;gap:10px;width:100%;min-height:40px;padding:3px 12px 3px 5px;border-radius:8px;border:1px solid var(--line);background:rgba(255,255,255,.06);color:#fff;font:600 14px system-ui,sans-serif;text-align:left;cursor:pointer;transition:border-color .2s}#whoBox button:hover{border-color:rgba(255,255,255,.3)}#whoBox button:after{content:"›";margin-left:auto;font-size:20px;line-height:1;opacity:.7}',
    '@media (orientation:landscape) and (max-height:560px){html.touch #whoBox{display:none}}', /* no room for a fifth line there; the button on the first screen does it */
    '@media (hover:hover){#whoScr .wh-c:hover{transform:translateY(-4px)}#whoScr .wh-c:not(.on):hover{border-color:rgba(255,255,255,.5)}}',
    '@media (prefers-reduced-motion:reduce){#whoScr,#whoScr .wh-c.wait:after{animation:none}}'
  ].join('\n'); D.head.appendChild(css);

  function paint() { /* the choice, the button on the first screen and the line in the loadout */
    if (scr) [].forEach.call(scr.querySelectorAll('.wh-c'), function (c) { var on = c.dataset.w === window.__who; c.classList.toggle('on', on); c.classList.toggle('wait', on && busy === (window.__who || '-')); c.setAttribute('aria-checked', on); });
    [].forEach.call(D.querySelectorAll('.wh-me'), function (i) { var s = pic(window.__who); if (i.getAttribute('src') !== s) i.src = s; }); var n = D.getElementById('whoName'), l = D.querySelector('#whoBox>span'); if (n) n.textContent = name(window.__who); if (l) l.textContent = t('wh_btn');
  }
  function close() { if (!scr) return; scr.remove(); scr = null; if (before && before.isConnected && before.focus) before.focus({ preventScroll: true }); before = null; }
  function open() {
    if (scr) return; before = D.activeElement; scr = D.createElement('div'); scr.id = 'whoScr'; scr.className = 'race-ui'; scr.setAttribute('role', 'dialog'); scr.setAttribute('aria-modal', 'true'); scr.setAttribute('aria-label', t('wh_title'));
    scr.innerHTML = '<h2>' + t('wh_title') + '</h2><div class="wh-row" role="radiogroup">' + LIST.map(function (l) { return '<button type="button" class="wh-c" role="radio" data-w="' + l[0] + '"><img src="' + pic(l[0]) + '" alt="" draggable="false"><b>' + t(l[1]) + '</b></button>'; }).join('') + '</div><button type="button" class="wh-ok">' + t('wh_ok') + '</button>';
    ['click', 'pointerdown', 'mousedown', 'touchstart', 'wheel'].forEach(function (n) { scr.addEventListener(n, function (e) { e.stopPropagation(); }, { passive: true }); });
    scr.addEventListener('click', function (e) { var b = e.target.closest('button'); if (!b) return; if (e.detail) scr.classList.remove('wh-keys'); b.focus({ preventScroll: true }); if (b.classList.contains('wh-ok')) close(); else pick(b.dataset.w); });
    scr.addEventListener('keydown', function (e) { /* nothing typed here reaches the game */
      e.stopPropagation(); scr.classList.add('wh-keys'); /* the ring that shows where you are is only for the keyboard */ var L = [].slice.call(scr.querySelectorAll('button')), i = L.indexOf(D.activeElement); if (e.key === 'Escape') { e.preventDefault(); close(); } else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft' || e.key === 'Tab') { e.preventDefault(); L[(i + (e.key === 'ArrowLeft' || e.shiftKey ? L.length - 1 : 1)) % L.length].focus(); }
    });
    D.body.appendChild(scr); paint(); var on = scr.querySelector('.on') || scr.querySelector('button'); on.focus({ preventScroll: true });
  }
  function field() { var at = D.getElementById('knifeBox'); if (!at || D.getElementById('whoBox')) return; var b = D.createElement('div'); b.className = 'mn-field'; b.id = 'whoBox'; b.innerHTML = '<span></span><button type="button"><img class="wh-me" alt=""><b id="whoName"></b></button>'; at.parentNode.insertBefore(b, at); b.querySelector('button').addEventListener('click', function (e) { e.stopPropagation(); open(); }); paint(); }
  if (D.readyState === 'loading') addEventListener('DOMContentLoaded', field); else field(); addEventListener('skysurf:lang', function () { paint(); if (scr) { close(); open(); } });
  window.Characters = { open: open, close: close, pick: pick, name: name, pic: pic, get id() { return window.__who; } };
})();
