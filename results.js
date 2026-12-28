/* Results screen (classic script). Shown after a finished run: time, PB indicator, per-checkpoint splits
   vs personal-best splits, and REMATCH / CHANGE MAP / MENU. Also renders final hot-seat standings when
   hotseat.js fires 'skysurf:hsresults'. Reads only existing hooks: window.__g, __mapInfo, HotSeat, Multiplayer. */
(function () {
  'use strict';
  var root, splits = [], lastCp = -1, prevFin = false, prevRun = false, poll = null, waiting = false; /* waiting: finished, but the card is not there yet */
  function $(id) { return document.getElementById(id); }
  function fmt(t) { if (t == null || isNaN(t)) return '—'; var m = Math.floor(t / 60), s = t - m * 60; return m + ':' + (s < 10 ? '0' : '') + s.toFixed(3); }
  function dfmt(d) { if (d == null) return ''; return (d < 0 ? '−' : '+') + Math.abs(d).toFixed(3); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function mapId() { return localStorage.getItem('skysurf_map') || 'default'; }
  function mapName() { try { return __mapInfo().name; } catch (e) { return 'MAP'; } }
  function hsActive() { try { var s = HotSeat.state(); return !!(s && s.active); } catch (e) { return false; } }
  function online() { try { return !!Multiplayer.state().room; } catch (e) { return false; } }
  function loadPB() { try { return JSON.parse(localStorage.getItem('skysurf_splits_' + mapId()) || 'null'); } catch (e) { return null; } }

  function ensure() {
    if (root) return;
    root = document.createElement('div'); root.id = 'rsRoot';
    ['click', 'pointerdown', 'keydown'].forEach(function (ev) { root.addEventListener(ev, function (e) { e.stopPropagation(); }); });
    root.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-rs]'); if (!b) return;
      act(b.getAttribute('data-rs'));
    });
    document.body.appendChild(root);
  }
  function hide() { if (root) root.classList.remove('on'); document.documentElement.classList.remove('rs-on'); }
  function closeLb() { try { if (window.Leaderboard && Leaderboard.close) Leaderboard.close(); } catch (e) {} var l = $('lb'); if (l) l.style.display = 'none'; var f = $('fin'); if (f) f.style.display = 'none'; }
  function act(a) {
    if (a === 'rematch') { try { window.__lock && window.__lock(); } catch (e) {} }
    var hs = root && root.dataset.kind === 'hs';
    hide(); closeLb();
    if (a === 'rematch') {
      if (hs && window.HotSeat) { if (HotSeat.rematch) HotSeat.rematch(); else HotSeat.open(); return; }
      try { __g.restartRun(); if (!__g.playing()) __g.start(); } catch (e) {}
      return;
    }
    if (a === 'standings') { try { if (window.Multiplayer && Multiplayer.open) Multiplayer.open(); } catch (e) {} return; }
    if (hs && window.HotSeat) HotSeat.quit();
    try { __g.pause(); } catch (e) {}
    if (a === 'map') {
      try { if (window.ModeFlow && ModeFlow.pick) ModeFlow.pick(ModeFlow.mode() || 'single'); } catch (e) {}
      document.documentElement.classList.remove('mf-pick');
      var m = $('maps'); if (m) setTimeout(function () { m.scrollIntoView({ block: 'center' }); var s = m.querySelector('.on,.sel,[aria-selected="true"]') || m.firstElementChild; if (s && s.focus) s.focus(); }, 60);
    }
  }
  function buttons(canMap, standings) {
    return '<div class="rs-btns"><button type="button" class="rs-b rs-ghost" data-rs="menu">MENU</button>' +
      (standings ? '<button type="button" class="rs-b rs-ghost" data-rs="standings">STANDINGS</button>' : '') +
      (canMap ? '<button type="button" class="rs-b rs-ghost" data-rs="map">CHANGE MAP</button>' : '') +
      '<button type="button" class="rs-b rs-go" data-rs="rematch">REMATCH' + (document.documentElement.classList.contains('touch') ? '' : '<kbd>Space</kbd>') + '</button></div>';
  }
  function show(kind, html) {
    ensure(); root.dataset.kind = kind;
    root.innerHTML = '<div class="rs-card">' + html + '</div>';
    root.classList.add('on'); document.documentElement.classList.add('rs-on');
  }

  /* ---------- single run ---------- */
  function showRun(t) {
    var pb = loadPB(), isPB = !pb || t < pb.t - 1e-6;
    var rows = splits.map(function (s, i) {
      var ref = pb && pb.s && pb.s[i] != null ? pb.s[i] : null, d = ref != null ? s - ref : null;
      var seg = s - (i ? splits[i - 1] : 0);
      return '<tr><td class="rs-k">' + (i + 1 === splits.length ? 'FINISH' : 'CP ' + (i + 1)) + '</td><td>' + fmt(seg) + '</td><td class="rs-t">' + fmt(s) + '</td><td class="rs-d ' + (d == null ? '' : d < 0 ? 'up' : 'dn') + '">' + dfmt(d) + '</td></tr>';
    }).join('');
    var d = pb ? t - pb.t : null;
    if (isPB) try { localStorage.setItem('skysurf_splits_' + mapId(), JSON.stringify({ t: t, s: splits.slice() })); } catch (e) {}
    var mp = online();
    show('run', '<div class="rs-head"><div class="rs-sub">' + esc(mapName()) + (mp ? ' · online round' : '') + '</div>' +
      '<div class="rs-time">' + fmt(t) + '</div>' +
      (isPB ? '<div class="rs-pb">NEW PERSONAL BEST' + (d != null ? ' · ' + dfmt(d) : '') + '</div>' : '<div class="rs-sub">PB ' + fmt(pb.t) + ' · <span class="rs-d dn">' + dfmt(d) + '</span></div>') +
      (mp ? '<div class="rs-sub rs-note">Best time counts · tap STANDINGS for the round ranking</div>' : '') + '</div>' +
      (rows ? '<div class="rs-scroll"><table><tr class="rs-h"><td></td><td>SEGMENT</td><td>SPLIT</td><td>VS PB</td></tr>' + rows + '</table></div>' : '') +
      buttons(!mp, mp));
  }

  /* ---------- hot seat final standings (fired by hotseat.js) ---------- */
  window.addEventListener('skysurf:hsresults', function (e) {
    var ps = (e.detail && e.detail.players || []).slice().sort(function (a, b) { return (a.best == null) - (b.best == null) || (a.best - b.best); });
    var lead = ps[0] && ps[0].best;
    var rows = ps.map(function (p, i) {
      return '<tr' + (i === 0 && p.best != null ? ' class="rs-win"' : '') + '><td class="rs-k">' + (i + 1) + '</td><td class="rs-n"><i class="rs-dot" style="background:' + esc(p.color || '#fff') + '"></i>' + esc(p.name) + '</td><td class="rs-t">' + fmt(p.best) + '</td><td class="rs-d dn">' + (i && p.best != null && lead != null ? dfmt(p.best - lead) : '') + '</td></tr>';
    }).join('');
    var w = ps[0] && ps[0].best != null ? ps[0] : null;
    show('hs', '<div class="rs-head"><div class="rs-sub">' + esc(mapName()) + ' · hot seat final</div>' +
      '<div class="rs-time"' + (w ? ' style="color:' + esc(w.color) + '"' : '') + '>' + (w ? esc(w.name) + ' WINS' : 'NO TIMES') + '</div>' +
      (w ? '<div class="rs-pb">' + fmt(w.best) + '</div>' : '') + '</div>' +
      '<div class="rs-scroll"><table><tr class="rs-h"><td>#</td><td>PLAYER</td><td>BEST</td><td>GAP</td></tr>' + rows + '</table></div>' + buttons(true));
  });

  /* Space (or T) begins the run again, here and on the top 10 that comes first, unless somebody is typing a name */
  addEventListener('keydown', function (e) {
    if ((e.code !== 'Space' && e.code !== 'KeyT') || e.repeat || e.metaKey || e.ctrlKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target && e.target.tagName)) return;
    if (!waiting && !(root && root.classList.contains('on'))) return; e.preventDefault(); e.stopImmediatePropagation(); waiting = false; act('rematch');
  }, true);

  /* ---------- run tracking via window.__g.state() ---------- */
  function tick() {
    var g = window.__g; if (!g || !g.state) return;
    var st; try { st = g.state(); } catch (e) { return; }
    if (st.running && (!prevRun || st.runTime < 0.2 && splits.length)) { splits = []; lastCp = -1; waiting = false; hide(); }
    if (st.running && st.cpIdx > lastCp) { for (var k = lastCp + 1; k <= st.cpIdx; k++) splits.push(st.runTime); lastCp = st.cpIdx; }
    if (st.running && st.cpIdx < lastCp) { lastCp = st.cpIdx; splits.length = Math.max(0, st.cpIdx + 1); }
    if (st.finished && !prevFin && !hsActive()) {
      splits.push(st.runTime); waiting = true;
      var t = st.runTime;
      var wait = function () { if (!waiting) return; var l = $('lb'); if (l && l.style.display !== 'none' && getComputedStyle(l).display !== 'none') return setTimeout(wait, 250); try { if (!__g.state().finished) return; } catch (e) {} /* a new run already started: never pop up mid-race */ var f = $('fin'); if (f) f.style.display = 'none'; waiting = false; showRun(t); }; setTimeout(wait, 900);
    }
    prevFin = !!st.finished; prevRun = !!st.running;
  }
  poll = setInterval(tick, 50);
  window.Results = { act: act, hide: hide, show: showRun, splits: function () { return splits.slice(); } };
})();
