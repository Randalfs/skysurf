/* Phone-only helper for the leaderboard panel (leaderboard.js): adds a compact map-chip grid so the
   board of any map can be opened without a long list. Does nothing unless html.touch is set (touch.js).
   Only DOM work: it calls the public Leaderboard.show(), never touches the score or submit code. */
(function () {
  if (!document.documentElement.classList.contains('touch')) return;
  var CHIPS_ID = 'mlbChips';

  function maps() {
    var list = [];
    try { if (typeof MAPS !== 'undefined') list = MAPS; } catch (e) { list = []; }
    return list;
  }
  function shownName(lb) {
    var t = lb.querySelector('#lbT');
    return t ? t.textContent : '';
  }
  function entryOpen(lb) {
    var e = lb.querySelector('#lbE');
    return !!e && e.style.display !== 'none' && e.style.display !== '';
  }
  function build(lb) {
    if (lb.querySelector('#' + CHIPS_ID)) return;
    var box = document.createElement('div');
    box.id = CHIPS_ID; box.className = 'mlb-chips';
    box.setAttribute('role', 'group'); box.setAttribute('aria-label', 'Choose map');
    var list = maps();
    if (!list.length) return;
    list.forEach(function (m) {
      var b = document.createElement('button');
      b.type = 'button'; b.textContent = m.name; b.dataset.map = m.id;
      b.addEventListener('click', function (e) {
        e.stopPropagation();
        if (!window.Leaderboard || entryOpen(lb)) return;
        window.Leaderboard.show(m.id, m.name);
      });
      box.appendChild(b);
    });
    var entry = lb.querySelector('#lbE');
    if (entry) entry.insertAdjacentElement('afterend', box);
    else lb.querySelector('#lbL').insertAdjacentElement('beforebegin', box);
  }
  function markActive(lb) {
    var box = lb.querySelector('#' + CHIPS_ID);
    if (!box) return;
    var name = shownName(lb).replace(/^TOP 10 · /i, '');
    Array.prototype.forEach.call(box.children, function (b) {
      var on = b.textContent === name;
      b.classList.toggle('on', on);
      if (on) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
    });
  }
  /* the panel is created lazily by leaderboard.js, so poll cheaply until it exists */
  setInterval(function () {
    var lb = document.getElementById('lb');
    if (!lb) return;
    build(lb);
    if (lb.style.display !== 'none') markActive(lb);
  }, 300);
})();
