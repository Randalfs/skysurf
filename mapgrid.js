/* THE MAPS IN THE MENU: all of them at once, each with a picture, easy ones first, under a heading that says how many there are. Phone and computer.
   game.js fills the cards (name, difficulty, best time) and handles the click; this file only dresses them. Picture of a map: img/maps/ID.jpg, 416 x 234.
   A map without a picture still works: it gets a plain card. */
(function () {
  var html = document.documentElement, ORDER = ['Beginner', 'Medium', 'Hard', 'Expert', 'Random'];
  Lang.add({ mg_pick: ['Elige un mapa', 'Choose a map'], mg_n: ['{n} mapas', '{n} maps'], mg_world: ['Mundo', 'World'] });
  var css = document.createElement('style');
  css.textContent = [
    '.mg-head{display:flex;align-items:baseline;gap:12px;flex:none;color:#fff}.mg-head b{font:800 calc((26px)*0.82)/1 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;letter-spacing:-.02em}.mg-head span{font:500 13px/1 system-ui,sans-serif;color:rgba(255,255,255,.6)}',
    '#overlay .mn-left>.mn-label{display:none}',
    '#overlay #maps{display:grid!important;grid-template-columns:repeat(3,minmax(0,1fr))!important;grid-auto-rows:minmax(58px,84px);gap:7px!important;padding:3px}',
    '#overlay #maps .map{position:relative;display:flex!important;flex-direction:column;align-items:flex-start;justify-content:flex-end;gap:2px;min-width:0;min-height:0!important;max-height:none!important;height:auto!important;margin:0!important;padding:6px 8px!important;overflow:hidden;border:0!important;border-radius:6px!important;background:#1a1a1e 50% 60%/cover no-repeat!important;color:#fff;font:800 calc((15px)*0.82)/1 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif!important;letter-spacing:-.01em;text-align:left;text-shadow:0 1px 3px rgba(0,0,0,.9);white-space:normal!important;transform:none!important;box-shadow:inset 0 0 0 1px rgba(255,255,255,.22)}',
    '#overlay #maps .map.mg-pic{background-image:linear-gradient(to top,rgba(6,8,24,.85),rgba(6,8,24,.36) 42%,rgba(6,8,24,0) 70%),var(--pic)!important}',
    '#overlay #maps .map small{display:flex!important;align-items:center;gap:5px;margin:0!important;max-width:100%;font:500 11px/1.3 system-ui,sans-serif!important;letter-spacing:0;color:#fff!important;white-space:nowrap;overflow:hidden}',
    '#overlay #maps .map small:before{content:"";flex:none;width:6px;height:6px;border-radius:50%;background:var(--dc,#7ee787)}',
    '#overlay #maps .map:hover{filter:brightness(1.15)}#overlay #maps .map.sel{box-shadow:inset 0 0 0 2px #fff}',
    '#overlay #maps .mg-wide{grid-column:span var(--mg-span,1)}',
    /* computers */
    'html:not(.touch) #overlay #maps{padding-right:8px}html:not(.touch) .mn-logo h1{font-size:clamp(56px,5vw,76px)}',
    '@media (max-height:640px){html:not(.touch) .mn-tag{display:none}html:not(.touch) .mn-logo h1{font-size:38px}}',
    /* phones: the maps get the room, the worlds are one row under them */
    'html.touch .mg-head{min-height:22px;align-items:center}html.touch .mg-head b{font-size:18px}html.touch .mg-head span{font-size:12px}',
    'html.touch #overlay #maps{grid-template-columns:repeat(5,minmax(0,1fr))!important;grid-auto-rows:minmax(0,1fr);gap:6px!important;padding:0;flex:1 1 0!important}html.touch #overlay #maps .map{font-size:13px!important;padding:5px 7px!important}',
    'html.touch .mg-world{display:flex;align-items:center;gap:9px;flex:none;min-width:0}html.touch .mg-world>b{flex:none;font:800 12px/1 system-ui,sans-serif;color:#cfd8f5}html.touch .mg-world .pm-theme{width:auto;flex:1 1 0;min-width:0}',
    '@media (orientation:landscape) and (max-height:380px){html.touch #overlay #maps .map{font-size:11px!important;line-height:1!important;padding:3px 6px!important;gap:1px}html.touch #overlay #maps .map small{font-size:10px!important;line-height:1.15!important}}',
    '@media (orientation:portrait){html.touch #overlay #maps{grid-template-columns:repeat(3,minmax(0,1fr))!important;grid-auto-rows:minmax(0,120px)}html.touch .mg-head b{font-size:22px}}'
  ].join('\n');
  document.head.appendChild(css);
  var DC = { Beginner: '#7fc79a', Medium: '#e8c65a', Hard: '#e08d4f', Expert: '#db5a63', Random: '#c9ced6' };
  var ES = { Beginner: 'Fácil', Medium: 'Medio', Hard: 'Difícil', Expert: 'Experto', Random: 'Aleatorio' }; /* lang_es.js may have been here first */
  function init() {
    var maps = document.getElementById('maps'); if (!maps) return;
    var cards = [].filter.call(maps.children, function (b) { return b.dataset.map && b.classList.contains('map'); }), head = document.createElement('div'); head.className = 'mg-head'; maps.parentNode.insertBefore(head, maps);
    cards.forEach(function (b) {
      var s = b.querySelector('small'), d = ORDER.filter(function (x) { return s && (s.textContent.indexOf(x) === 0 || s.textContent.indexOf(ES[x]) === 0); })[0] || 'Medium', src = 'img/maps/' + b.dataset.map + '.jpg?v=1', im = new Image();
      b.style.order = ORDER.indexOf(d); b.style.setProperty('--dc', DC[d]); if (d === 'Random') b.classList.add('mg-wide');
      im.onload = function () { b.style.setProperty('--pic', 'url("' + src + '")'); b.classList.add('mg-pic'); }; im.src = src;
    });
    window.MapCount = cards.length;
    function words() { head.innerHTML = '<b>' + T('mg_pick') + '</b><span>' + T('mg_n', { n: cards.length }) + '</span>'; }
    function fit() { var n = html.classList.contains('touch') && innerWidth > innerHeight ? 5 : 3, r = (cards.length - 1) % n; maps.style.setProperty('--mg-span', n - r); } /* the random track fills the last row */
    words(); fit(); addEventListener('skysurf:lang', words); addEventListener('resize', fit); dispatchEvent(new CustomEvent('skysurf:mapcount'));
  }
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', init); else init();
})();
