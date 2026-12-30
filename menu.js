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
  /* world picker: cards built from the theme <select> (which game.js still owns and listens to) */
  (function () {
    var sel = $('themeSel'), strip = $('mwStrip'), name = $('mwName'); if (!sel || !strip) return;
    var cards = [];
    function build() {
      strip.innerHTML = ''; cards = [];
      Array.prototype.forEach.call(sel.options, function (o, i) {
        var b = document.createElement('button'); b.type = 'button'; b.className = 'mw-card'; b.setAttribute('role', 'option'); b.dataset.v = o.value;
        var im = document.createElement('img'); im.className = 'mw-img'; im.loading = 'lazy'; im.decoding = 'async'; im.alt = ''; im.src = 'thumbs/' + o.value + '.jpg'; im.onerror = function () { im.style.visibility = 'hidden'; };
        var t = document.createElement('i'); t.textContent = o.textContent;
        b.appendChild(im); b.appendChild(t); strip.appendChild(b); cards.push(b);
        b.addEventListener('click', function (e) { e.stopPropagation(); pick(i); });
      });
      sync(true);
    }
    function sync(jump) {
      var i = sel.selectedIndex; cards.forEach(function (c, k) { c.classList.toggle('on', k === i); c.setAttribute('aria-selected', k === i); });
      if (name && sel.options[i]) name.textContent = sel.options[i].textContent;
      var c = cards[i]; if (c) glide(c.offsetLeft - (strip.clientWidth - c.offsetWidth) / 2, jump);
    }
    /* own easing instead of native smooth scroll: native gets cancelled when the world rebuild stalls a frame */
    var gA = 0, gFrom = 0, gTo = 0, gT0 = 0;
    function glide(x, now) {
      x = Math.max(0, Math.min(x, strip.scrollWidth - strip.clientWidth));
      cancelAnimationFrame(gA);
      if (now) { strip.scrollLeft = x; return; }
      gFrom = strip.scrollLeft; gTo = x; gT0 = performance.now();
      (function step(t) { var k = Math.min(1, (t - gT0) / 320), e = 1 - Math.pow(1 - k, 3); strip.scrollLeft = gFrom + (gTo - gFrom) * e; if (k < 1) gA = requestAnimationFrame(step); })(gT0);
    }
    function pick(i) {
      var n = sel.options.length; if (!n) return; i = (i + n) % n;
      sel.selectedIndex = i; sync(false);
      /* build the world a moment later so the card animation starts first; then re-centre (the build can stall a frame) */
      clearTimeout(pick.t); pick.go = function () { clearTimeout(pick.t); pick.go = null; sel.dispatchEvent(new Event('change')); requestAnimationFrame(function () { sync(false); }); }; pick.t = setTimeout(pick.go, 180);
    }
    window.__pickNow = function () { if (pick.go) pick.go(); }; /* PLAY right after a pick */
    $('mwPrev').addEventListener('click', function (e) { e.stopPropagation(); pick(sel.selectedIndex - 1); });
    $('mwNext').addEventListener('click', function (e) { e.stopPropagation(); pick(sel.selectedIndex + 1); });
    strip.addEventListener('keydown', function (e) { if (e.key === 'ArrowRight') { pick(sel.selectedIndex + 1); e.preventDefault(); } else if (e.key === 'ArrowLeft') { pick(sel.selectedIndex - 1); e.preventDefault(); } });
    /* a normal mouse wheel scrolls the strip sideways */
    strip.addEventListener('wheel', function (e) { if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) { cancelAnimationFrame(gA); strip.scrollLeft += e.deltaY; e.preventDefault(); } }, { passive: false });
    new MutationObserver(function () { if (ov.style.display !== 'none') requestAnimationFrame(function () { sync(true); }); }).observe(ov, { attributes: true, attributeFilter: ['style'] });
    if (sel.options.length) build(); else new MutationObserver(function (m, ob) { if (sel.options.length) { ob.disconnect(); setTimeout(build, 0); } }).observe(sel, { childList: true });
    tabs.forEach(function (b) { b.addEventListener('click', function () { requestAnimationFrame(function () { sync(true); }); }); });
    addEventListener('skysurf:map', function () { sync(true); }); /* a round online, or leaving it, can bring another world while the menu is open */
  })();
})();
