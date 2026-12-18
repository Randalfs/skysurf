/* Main menu behaviour: tabs, slider readouts, leaderboard / how-to buttons. Game logic stays in game.js. */
(function () {
  var $ = function (id) { return document.getElementById(id); }, ov = $('overlay'); if (!ov) return;
  var tabs = ov.querySelectorAll('.mn-tabs button'), panes = ov.querySelectorAll('.mn-pane'), how = $('howBtn');
  var nav = ov.querySelector('.mn-tabs'), ink = document.createElement('i'); ink.className = 'mn-ink'; if (nav) nav.appendChild(ink);
  function moveInk() { var b = ov.querySelector('.mn-tabs button.on'); if (!b) { ink.style.width = '0'; return; } ink.style.left = b.offsetLeft + 'px'; ink.style.width = b.offsetWidth + 'px'; }
  addEventListener('resize', moveInk);
  new MutationObserver(function () { if (ov.style.display !== 'none') requestAnimationFrame(moveInk); }).observe(ov, { attributes: true, attributeFilter: ['style'] });
  function show(name) {
    tabs.forEach(function (b) { b.classList.toggle('on', b.dataset.tab === name); });
    panes.forEach(function (p) { p.classList.toggle('on', p.dataset.pane === name); });
    if (how) how.classList.toggle('on', name === 'how');
    requestAnimationFrame(moveInk);
    try { localStorage.setItem('skysurf_menuTab', name); } catch (e) {}
  }
  tabs.forEach(function (b) { b.addEventListener('click', function () { show(b.dataset.tab); }); });
  if (how) how.addEventListener('click', function () { show(how.classList.contains('on') ? 'loadout' : 'how'); });
  var lb = $('lbBtn'); if (lb) lb.addEventListener('click', function () { if (window.Leaderboard && window.__mapInfo) { var m = window.__mapInfo(); Leaderboard.show(m.id, m.name); } });
  show(localStorage.getItem('skysurf_menuTab') || 'loadout');
  /* slider fill + numeric readout */
  function paint(r) {
    var p = (r.value - r.min) / (r.max - r.min) * 100; r.style.setProperty('--p', p + '%');
    var o = r.parentNode.querySelector('output'); if (o) o.textContent = r.id === 'sensr' ? (+r.value).toFixed(1) : Math.round(r.value * 100);
  }
  var ranges = ov.querySelectorAll('input[type=range]');
  ranges.forEach(function (r) { paint(r); r.addEventListener('input', function () { paint(r); }); });
  setTimeout(function () { ranges.forEach(paint); }, 300);
  /* keys typed in the menu must not reach the game, except Escape */
  ov.addEventListener('keydown', function (e) { if (e.target.tagName === 'SELECT' && e.code !== 'Escape') e.stopPropagation(); });
})();
