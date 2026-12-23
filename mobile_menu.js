/* Phone main menu: difficulty chips filter the map grid; icon bar opens leaderboard/help/multiplayer/loadout sheet. */
(function () {
  var html = document.documentElement;
  function ready(f) { if (document.readyState === 'loading') addEventListener('DOMContentLoaded', f); else f(); }
  ready(function () {
    if (!html.classList.contains('touch')) return;
    var left = document.querySelector('.mn-left'), maps = document.getElementById('maps'), go = document.getElementById('go'), right = document.querySelector('.mn-right');
    if (!left || !maps || !go || left._pm) return; left._pm = true;
    var ORDER = ['Beginner', 'Medium', 'Hard', 'Expert', 'Random'], LABEL = { Beginner: 'Easy' };

    var diff = document.createElement('div'); diff.className = 'pm-diff';
    maps.parentNode.insertBefore(diff, maps);
    var bar = document.createElement('div'); bar.className = 'pm-bar';
    go.parentNode.insertBefore(bar, go); bar.appendChild(go);

    function icon(name, fallback) { var i = document.createElement('i'); i.className = 'bc-ico'; i.style.setProperty('--i', ICONS[name]); return i; }
    function svg(p) { return 'url("data:image/svg+xml;utf8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#000" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">' + p + '</svg>') + '")'; }
    var ICONS = {
      trophy: svg('<path d="M8 21h8"/><path d="M12 17v4"/><path d="M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M17 5h3a3 3 0 0 1-3 4"/><path d="M7 5H4a3 3 0 0 0 3 4"/>'),
      help: svg('<circle cx="12" cy="12" r="9"/><path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.7"/><path d="M12 17h.01"/>'),
      people: svg('<circle cx="9" cy="8" r="3"/><path d="M3 20a6 6 0 0 1 12 0"/><circle cx="17" cy="9" r="2.5"/><path d="M16 14.5a5 5 0 0 1 5 5"/>'),
      seat: svg('<rect x="3" y="7" width="18" height="11" rx="4"/><path d="M7 11v3"/><path d="M5.5 12.5h3"/><circle cx="15.5" cy="11.5" r=".8" fill="#000"/><circle cx="17.5" cy="13.5" r=".8" fill="#000"/>'),
      gear: svg('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.9 1.2V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-2.9-1.2l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.7 1.7 0 0 0 3 14H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.2-2.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.7 1.7 0 0 0 10 3V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 2.9 1.2l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1A1.7 1.7 0 0 0 21 10h.1a2 2 0 1 1 0 4H21a1.7 1.7 0 0 0-1.6 1z"/>')
    };
    function ic(name, label, onClick) {
      var b = document.createElement('button'); b.className = 'pm-ic'; b.type = 'button'; b.appendChild(icon(name));
      var s = document.createElement('span'); s.textContent = label; b.appendChild(s);
      b.addEventListener('click', function (e) { e.stopPropagation(); onClick(); }); bar.appendChild(b); return b;
    }
    function clickId(id) { var el = document.getElementById(id); if (el) el.click(); }
    ic('trophy', 'Top 10', function () { clickId('lbBtn'); });
    ic('help', 'Help', function () { clickId('howBtn'); });
    ic('people', 'Online', function () { clickId('mpBtn'); });
    ic('seat', 'Hot seat', function () { if (window.HotSeat) HotSeat.open(); });
    ic('gear', 'Loadout', function () { html.classList.add('pm-sheet'); });

    if (right && !right.querySelector('.pm-close')) {
      var x = document.createElement('button'); x.className = 'pm-close'; x.type = 'button'; x.textContent = '×'; x.setAttribute('aria-label', 'Close');
      x.addEventListener('click', function (e) { e.stopPropagation(); html.classList.remove('pm-sheet'); }); right.appendChild(x);
    }

    var cur = null;
    function diffOf(m) { var s = m.querySelector('small'); var t = s ? s.textContent : ''; for (var k = 0; k < ORDER.length; k++) if (t.indexOf(ORDER[k]) === 0) return ORDER[k]; return 'Medium'; }
    function build() {
      var list = [].slice.call(maps.querySelectorAll('.map')); if (!list.length) return false;
      var have = {}; list.forEach(function (m) { have[diffOf(m)] = 1; });
      var sel = maps.querySelector('.map.sel');
      if (!cur) { try { cur = localStorage.getItem('skysurf_pm_diff'); } catch (e) {} if (sel) cur = diffOf(sel); if (!have[cur]) cur = ORDER.filter(function (d) { return have[d]; })[0]; }
      diff.innerHTML = '';
      ORDER.forEach(function (d) {
        if (!have[d]) return;
        var b = document.createElement('button'); b.type = 'button'; b.textContent = LABEL[d] || d; if (d === cur) b.className = 'on';
        b.addEventListener('click', function (e) { e.stopPropagation(); cur = d; try { localStorage.setItem('skysurf_pm_diff', d); } catch (x) {} build(); });
        diff.appendChild(b);
      });
      var n = 0; list.forEach(function (m) { var on = diffOf(m) === cur; m.classList.toggle('pm-hide', !on); if (on) n++; });
      var land = innerWidth > innerHeight;
      maps.style.setProperty('--pm-cols', land ? Math.max(1, Math.min(4, n)) : (n > 2 ? 2 : Math.max(1, n)));
      return true;
    }
    /* compact theme strip above the difficulty chips: mirrors #themeSel and selects via the desktop world cards (menu.js pick) */
    (function () {
      var sel = document.getElementById('themeSel'); if (!sel) return;
      var row = document.createElement('div'); row.className = 'pm-theme'; row.setAttribute('role', 'listbox'); row.setAttribute('aria-label', 'Theme');
      diff.parentNode.insertBefore(row, diff);
      var chips = [];
      function choose(i) {
        var card = document.querySelectorAll('#mwStrip .mw-card')[i];
        if (card) card.click(); else { sel.selectedIndex = i; sel.dispatchEvent(new Event('change')); }
        mark();
      }
      function mark() {
        var i = sel.selectedIndex;
        chips.forEach(function (c, k) { var on = k === i; c.classList.toggle('on', on); c.setAttribute('aria-selected', on); });
        var c = chips[i]; if (c && row.clientWidth) row.scrollTo({ left: Math.max(0, c.offsetLeft - (row.clientWidth - c.offsetWidth) / 2), behavior: 'smooth' });
      }
      function fill() {
        row.innerHTML = ''; chips = [];
        [].forEach.call(sel.options, function (o, i) {
          var b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'option');
          var im = document.createElement('img'); im.alt = ''; im.loading = 'lazy'; im.decoding = 'async'; im.src = 'thumbs/' + o.value + '.jpg'; im.onerror = function () { im.remove(); };
          var t = document.createElement('span'); t.textContent = o.textContent;
          b.appendChild(im); b.appendChild(t);
          b.addEventListener('click', function (e) { e.stopPropagation(); choose(i); });
          row.appendChild(b); chips.push(b);
        });
        mark();
      }
      sel.addEventListener('change', mark);
      new MutationObserver(function () { fill(); }).observe(sel, { childList: true });
      var strip = document.getElementById('mwStrip');
      if (strip) new MutationObserver(function () { mark(); }).observe(strip, { subtree: true, attributes: true, attributeFilter: ['class'] });
      fill();
    })();

    if (!build()) { var t = setInterval(function () { if (build()) clearInterval(t); }, 200); }
    addEventListener('resize', build);
    addEventListener('skysurf:map', function () { cur = null; build(); }); /* picked somewhere else (online, tutorial, random track): show that map */
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') html.classList.remove('pm-sheet'); });
  });
})();
