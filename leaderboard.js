/* Arcade leaderboard. Worldwide via Supabase when SB_URL/SB_KEY are set (see supabase_setup.sql), otherwise a local top-10 in localStorage. */
(function () {
  var SB_URL = 'https://lmfshkxknilusbnjstfz.supabase.co', SB_KEY = 'sb_publishable_Y2we6jkDgTuaLyLCXbM47g_n3QTKsdK';           /* <-- paste your Supabase project URL and anon (public) key */
  var cfg = window.SKYSURF_LB || {}; SB_URL = cfg.url || SB_URL; SB_KEY = cfg.key || SB_KEY;
  var online = !!(SB_URL && SB_KEY), TOP = 10;
  var BAD = /(fuck|shit|cunt|nigg|fagg|bitch|rape|nazi|hitler|whore|slut|dick|cock|pussy|retard)/;
  function clean(n) { return (n || '').toUpperCase().replace(/[^A-Z0-9 _.\-]/g, '').slice(0, 12).trim(); }
  function bad(n) { return BAD.test(n.toLowerCase().replace(/[01345@$7]/g, function (c) { return { 0: 'o', 1: 'l', 3: 'e', 4: 'a', 5: 's', 7: 't', '@': 'a', '$': 's' }[c]; }).replace(/[^a-z]/g, '')); }
  function fmt(ms) { var t = ms / 1000, m = Math.floor(t / 60), s = t - m * 60; return m + ':' + s.toFixed(3).padStart(6, '0'); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function hdr() { var h = { apikey: SB_KEY, 'Content-Type': 'application/json' }; if (SB_KEY.indexOf('sb_') !== 0) h.Authorization = 'Bearer ' + SB_KEY; return h; }
  function localGet(map) { try { return JSON.parse(localStorage.getItem('skysurf_lb_' + map) || '[]'); } catch (e) { return []; } }
  /* resolves { rows, live }; live is false when the worldwide board could not be read (local fallback) */
  function getBoard(map) {
    if (!online) return Promise.resolve({ rows: localGet(map), live: false });
    return fetch(SB_URL + '/rest/v1/scores?map=eq.' + encodeURIComponent(map) + '&select=name,time_ms,theme&order=time_ms.asc&limit=' + TOP, { headers: hdr() })
      .then(function (r) { if (!r.ok) throw 0; return r.json(); }).then(function (rows) { return { rows: rows, live: true }; })
      .catch(function () { return { rows: localGet(map), live: false }; });
  }
  function submit(map, name, ms, theme) {
    if (!online) { var b = localGet(map); b.push({ name: name, time_ms: ms, theme: theme }); b.sort(function (a, c) { return a.time_ms - c.time_ms; }); localStorage.setItem('skysurf_lb_' + map, JSON.stringify(b.slice(0, TOP))); return Promise.resolve(); }
    return fetch(SB_URL + '/rest/v1/rpc/submit_score', { method: 'POST', headers: hdr(), body: JSON.stringify({ p_map: map, p_name: name, p_time_ms: ms, p_theme: theme }) })
      .then(function (r) {
        if (r.ok) return;
        return r.text().then(function (t) {
          var j = null; try { j = JSON.parse(t); } catch (e) {}
          throw new Error((j && j.message) || (r.status >= 500 ? 'SERVER ERROR, TRY AGAIN' : 'REJECTED'));
        });
      });
  }
  /* ghosts (see ghost.js / supabase_ghosts.sql): all failures are silent so nothing breaks before the SQL is run */
  function fetchGhost(map) {
    if (!online) return Promise.resolve(null);
    return fetch(SB_URL + '/rest/v1/ghosts?map=eq.' + encodeURIComponent(map) + '&select=name,time_ms,data&limit=1', { headers: hdr() })
      .then(function (r) { return r.ok ? r.json() : []; }).then(function (a) { return a && a[0] || null; }).catch(function () { return null; });
  }
  function maybeUploadGhost(map, name, ms, rows) {
    try {
      if (!online || !window.Ghost || !rows || !rows[0] || rows[0].name !== name || rows[0].time_ms !== ms) return;
      var lr = Ghost.lastRun(); if (!lr || lr.map !== map || lr.ms !== ms || !lr.data) return;
      fetch(SB_URL + '/rest/v1/rpc/submit_ghost', { method: 'POST', headers: hdr(), body: JSON.stringify({ p_map: map, p_name: name, p_time_ms: ms, p_data: lr.data }) }).catch(function () {});
    } catch (e) {}
  }
  var el = null;
  function panel() {
    if (el) return el; el = document.createElement('div'); el.id = 'lb';
    el.style.cssText = 'position:fixed;inset:0;z-index:99999;display:none;align-items:center;justify-content:center;background:rgba(8,8,10,.78);font-family:system-ui,-apple-system,sans-serif;font-variant-numeric:tabular-nums;color:#fff';
    el.innerHTML = '<div style="min-width:min(92vw,460px);background:#141417;border:1px solid rgba(255,255,255,.14);border-radius:10px;padding:22px 26px">' +
      '<div id="lbT" style="font-size:22px;font-weight:800;color:#fff;letter-spacing:-.02em"></div><div id="lbS" style="font-size:13px;opacity:.6;margin:4px 0 12px"></div>' +
      '<div id="lbE" style="display:none;text-align:center;margin-bottom:10px"><div style="color:#7ff5a0;margin-bottom:6px">New high score. Enter your name</div><input id="lbN" maxlength="12" autocomplete="off" spellcheck="false" style="font:inherit;font-size:22px;text-transform:uppercase;text-align:center;width:11em;background:#000;color:#fff;border:1px solid rgba(255,255,255,.5);border-radius:6px;padding:6px"> <button id="lbOk" style="font:inherit;font-size:16px;padding:7px 12px;cursor:pointer">OK</button><div id="lbM" style="color:#ff7a7a;font-size:13px;min-height:16px;margin-top:4px"></div></div>' +
      '<div id="lbL" style="font-size:16px;line-height:1.55"></div><div style="text-align:center;margin-top:12px"><button id="lbX" style="font:700 15px system-ui;width:100%;min-height:44px;border:0;border-radius:6px;background:#fff;color:#0e0e10;cursor:pointer">Close</button></div></div>';
    document.body.appendChild(el);
    ['keydown', 'keyup', 'keypress'].forEach(function (t) { el.addEventListener(t, function (e) { e.stopPropagation(); }); });
    el.querySelector('#lbX').onclick = close; return el;
  }
  function close() { if (el) el.style.display = 'none'; }
  function render(map, mapName, rows, mark) {
    var h = ''; for (var i = 0; i < TOP; i++) { var r = rows[i]; h += '<div style="display:flex;justify-content:space-between;' + (mark === i ? 'color:#7ff5a0;' : '') + '"><span>' + String(i + 1).padStart(2, ' ') + '. ' + (r ? esc(r.name) : '---') + '</span><span>' + (r ? fmt(r.time_ms) : '-:--.---') + '</span></div>'; }
    panel().querySelector('#lbL').innerHTML = h;
  }
  /* show the board; if ms is given and it makes the top 10, ask for a name first */
  function show(map, mapName, ms, theme) {
    var p = panel(); p.style.display = 'flex'; if (document.exitPointerLock) try { document.exitPointerLock(); } catch (e) {}
    p.querySelector('#lbT').textContent = 'Top 10 · ' + mapName; p.querySelector('#lbS').textContent = online ? 'Worldwide' : 'LOCAL (leaderboard server not configured)';
    p.querySelector('#lbE').style.display = 'none'; p.querySelector('#lbL').innerHTML = 'loading…';
    getBoard(map).then(function (res) {
      var rows = res.rows;
      render(map, mapName, rows, -1);
      if (online && !res.live) p.querySelector('#lbS').textContent = 'WORLDWIDE UNAVAILABLE (SHOWING LOCAL)';
      if (ms == null) return;
      var rank = rows.filter(function (r) { return r.time_ms <= ms; }).length;
      if (res.live && rank >= TOP) { p.querySelector('#lbS').textContent = 'YOUR TIME ' + fmt(ms) + ' — NOT IN THE TOP 10'; return; }
      var ent = p.querySelector('#lbE'), inp = p.querySelector('#lbN'), msg = p.querySelector('#lbM'), ok = p.querySelector('#lbOk'); ent.style.display = 'block'; msg.textContent = ''; ok.disabled = false;
      p.querySelector('#lbS').textContent = res.live ? 'YOUR TIME ' + fmt(ms) + ' · RANK #' + (rank + 1) : 'YOUR TIME ' + fmt(ms) + ' · RANK UNKNOWN (WORLDWIDE OFFLINE)';
      inp.value = localStorage.getItem('skysurf_name') || ''; setTimeout(function () { inp.focus(); inp.select(); }, 50);
      var done = false;
      function go() {
        if (done) return; var n = clean(inp.value);
        if (!n) { msg.textContent = 'TYPE A NAME'; return; } if (bad(n)) { msg.textContent = 'NAME NOT ALLOWED'; return; }
        done = true; ok.disabled = true; localStorage.setItem('skysurf_name', n); msg.textContent = 'SAVING…';
        submit(map, n, ms, theme).then(function () {
          ent.style.display = 'none'; p.querySelector('#lbS').textContent = 'SCORE SAVED';
          /* the score is already stored: a failed board refresh must not re-enable OK (that would resubmit the run) */
          return getBoard(map).then(function (r2) { var k = r2.rows.findIndex(function (r) { return r.name === n && r.time_ms === ms; }); render(map, mapName, r2.rows, k); maybeUploadGhost(map, n, ms, r2.rows); })
            .catch(function () {});
        }, function (e) { done = false; ok.disabled = false; msg.textContent = (e && e.message || 'COULD NOT SAVE').toUpperCase().slice(0, 40); });
      }
      ok.onclick = go; inp.onkeydown = function (e) { if (e.key === 'Enter') go(); };
    });
  }
  window.Leaderboard = { show: show, online: online, close: close, fetchGhost: fetchGhost };
})();
