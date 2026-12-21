/* HOT SEAT: pass-and-play on one device, Trackmania Turbo rules (slowest player drives, time banks). */
(function () {
  var COLORS = ['#5ee7ff', '#ffd45e', '#ff7ad1', '#8dff7a', '#b48cff', '#ff9f5e', '#7aa8ff', '#ff6b6b'];
  var S = null;             /* session */
  var root, card, hud, pollT = null;

  function $(id) { return document.getElementById(id); }
  function fmt(t) { if (t == null) return '—'; var m = Math.floor(t / 60), s = t - m * 60; return m + ':' + (s < 10 ? '0' : '') + s.toFixed(3); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function load() { try { return JSON.parse(localStorage.getItem('skysurf_hs') || 'null'); } catch (e) { return null; } }
  function save() { try { localStorage.setItem('skysurf_hs', JSON.stringify(S)); } catch (e) {} }
  function g() { return window.__g; }
  function mapName() { try { return __mapInfo().name; } catch (e) { return 'this map'; } }

  /* ---------- styles ---------- */
  var css = document.createElement('style');
  css.textContent = [
    '#hsRoot{position:fixed;inset:0;z-index:150;display:none;align-items:center;justify-content:center;padding:max(12px,env(safe-area-inset-top)) max(12px,env(safe-area-inset-right)) max(12px,env(safe-area-inset-bottom)) max(12px,env(safe-area-inset-left));background:rgba(4,6,14,.72);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px)}',
    '#hsRoot.on{display:flex}',
    '#hsRoot .hs-card{width:min(560px,100%);max-height:100%;overflow:hidden;display:flex;flex-direction:column;gap:12px;padding:18px 20px;border-radius:22px;background:linear-gradient(180deg,rgba(34,40,62,.97),rgba(14,17,30,.98));border:1px solid rgba(255,255,255,.16);box-shadow:0 24px 70px rgba(0,0,0,.55);color:#eef3ff;font:14px/1.35 system-ui,-apple-system,sans-serif}',
    '#hsRoot h2{margin:0;font:900 italic 26px/1 system-ui,-apple-system,sans-serif;letter-spacing:.02em}',
    '#hsRoot .hs-sub{color:rgba(238,243,255,.6);font-size:11px;letter-spacing:.16em;text-transform:uppercase}',
    '#hsRoot .hs-players{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}',
    '#hsRoot .hs-p{display:flex;align-items:center;gap:8px;padding:6px 8px;border-radius:12px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.1)}',
    '#hsRoot .hs-dot{width:12px;height:12px;border-radius:50%;flex:none}',
    '#hsRoot input{flex:1;min-width:0;background:none;border:0;color:#fff;font:700 15px system-ui;outline:none;text-transform:uppercase}',
    '#hsRoot .hs-x{background:none;border:0;color:rgba(255,255,255,.5);font-size:18px;width:28px;height:28px}',
    '#hsRoot .hs-row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}',
    '#hsRoot .hs-row>span{font-size:11px;letter-spacing:.14em;color:rgba(238,243,255,.6);text-transform:uppercase;width:84px}',
    '#hsRoot .hs-seg{display:flex;flex:1;gap:4px;padding:3px;border-radius:12px;background:rgba(255,255,255,.05)}',
    '#hsRoot .hs-seg button{flex:1;min-height:36px;border:0;border-radius:9px;background:none;color:rgba(238,243,255,.7);font:800 12px system-ui}',
    '#hsRoot .hs-seg button.on{background:linear-gradient(180deg,#7defff,#2fc6e8);color:#062430}',
    '#hsRoot .hs-btns{display:flex;gap:8px}',
    '#hsRoot .hs-go{flex:1;min-height:50px;border:0;border-radius:14px;background:linear-gradient(180deg,#ffe27a,#f5c23a);color:#1b1400;font:900 italic 20px system-ui;letter-spacing:.04em;box-shadow:0 6px 20px rgba(245,194,58,.35)}',
    '#hsRoot .hs-ghost{min-height:50px;padding:0 16px;border-radius:14px;border:1px solid rgba(255,255,255,.18);background:rgba(255,255,255,.06);color:#eef3ff;font:800 12px system-ui;letter-spacing:.08em;text-transform:uppercase}',
    '#hsRoot .hs-add{min-height:40px;border-radius:12px;border:1px dashed rgba(255,255,255,.25);background:none;color:rgba(238,243,255,.75);font:700 12px system-ui;letter-spacing:.08em}',
    '#hsRoot table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}',
    '#hsRoot td{padding:6px 6px;border-top:1px solid rgba(255,255,255,.07);white-space:nowrap}',
    '#hsRoot td.n{width:100%;font-weight:800;overflow:hidden;text-overflow:ellipsis;max-width:0}',
    '#hsRoot td.r{text-align:right;color:rgba(238,243,255,.8)} #hsRoot td.pts{text-align:right;font-weight:900;color:#ffd45e}',
    '#hsRoot tr.me td{background:rgba(94,231,255,.1)}',
    '#hsRoot .hs-big{font:900 italic clamp(28px,8vmin,44px)/1 system-ui;letter-spacing:.02em}',
    '#hsHud{position:fixed;left:max(14px,var(--sal,0px));top:max(14px,var(--sat,0px));z-index:45;display:none;width:min(300px,42vw);padding:8px 12px 9px;border-radius:12px;background:rgba(8,12,24,.72);border:1px solid rgba(255,255,255,.14);border-left:5px solid var(--pc,#5ee7ff);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);color:#fff;font:800 12px system-ui;letter-spacing:.05em;pointer-events:none;box-sizing:border-box}',
    '#hsHud.on{display:block} #hsHud .r1{display:flex;justify-content:space-between;align-items:baseline;gap:8px;white-space:nowrap} #hsHud .nm{overflow:hidden;text-overflow:ellipsis;text-transform:uppercase}',
    '#hsHud .t{color:#ffd45e;font:800 16px ui-monospace,monospace;font-variant-numeric:tabular-nums} #hsHud.low .t{color:#ff6b6b}',
    '#hsHud .bar{margin:6px 0 5px;height:8px;border-radius:6px;background:rgba(255,255,255,.12);overflow:hidden} #hsHud .bar i{display:block;height:100%;border-radius:6px;background:linear-gradient(90deg,var(--pc,#5ee7ff),#ffd45e);transition:width .12s linear}',
    '#hsHud.low .bar i{background:linear-gradient(90deg,#ff6b6b,#ffb25e)} #hsHud .tg{opacity:.8;font-size:11px;text-transform:uppercase;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '#hsHud.last{border-left-color:#ff6b6b;animation:hsPulse 1s ease-in-out infinite} @keyframes hsPulse{50%{box-shadow:0 0 0 3px rgba(255,107,107,.55)}}',
    'html.hs-last #tc .rest,html.hs-last #tc .resp{display:none!important}',
    'html.hs-on #minimap{top:calc(max(14px,var(--sat,0px)) + 92px)!important}',
    '@media (max-height:460px){#hsRoot .hs-card{gap:8px;padding:12px 16px}#hsRoot h2{font-size:20px}#hsRoot td{padding:3px 6px}#hsRoot .hs-go,#hsRoot .hs-ghost{min-height:42px}#hsRoot .hs-players{grid-template-columns:repeat(4,minmax(0,1fr))}}'
  ].join('\n');
  document.head.appendChild(css);

  function ensureUI() {
    if (root) return;
    root = document.createElement('div'); root.id = 'hsRoot';
    root.addEventListener('click', function (e) { e.stopPropagation(); });
    root.addEventListener('pointerdown', function (e) { e.stopPropagation(); });
    root.addEventListener('keydown', function (e) { e.stopPropagation(); });
    card = document.createElement('div'); card.className = 'hs-card'; root.appendChild(card);
    document.body.appendChild(root);
    hud = document.createElement('div'); hud.id = 'hsHud'; document.body.appendChild(hud);
  }
  function show(html) { ensureUI(); card.innerHTML = html; root.classList.add('on'); }
  function hide() { if (root) root.classList.remove('on'); }

  /* ---------- setup ---------- */
  /* Trackmania-Turbo-style hot seat: everyone has a time bank. The SLOWEST player always holds the device.
     Your bank only drains while you drive. Your turn ends the instant you log a time that gets you out of last place;
     then the new slowest player takes over. Game ends when only the leader has time left (or nobody does). */
  var setup = { names: ['PLAYER 1', 'PLAYER 2'], bank: 180 };
  function seg(name, opts, val) {
    return '<div class="hs-seg" data-k="' + name + '">' + opts.map(function (o) { return '<button type="button" data-v="' + o[0] + '"' + (o[0] === val ? ' class="on"' : '') + '>' + o[1] + '</button>'; }).join('') + '</div>';
  }
  function renderSetup() {
    var prev = load(); if (prev && prev.players) setup.names = prev.players.map(function (p) { return p.name; });
    var ps = setup.names.map(function (n, i) {
      return '<div class="hs-p"><i class="hs-dot" style="background:' + COLORS[i] + '"></i><input maxlength="12" data-i="' + i + '" value="' + esc(n) + '">' + (setup.names.length > 2 ? '<button class="hs-x" data-rm="' + i + '" type="button">×</button>' : '') + '</div>';
    }).join('');
    show('<div><h2>HOT SEAT</h2><div class="hs-sub">pass the device · ' + esc(mapName()) + ' · the slowest player always plays</div></div>' +
      '<div class="hs-players">' + ps + '</div>' +
      (setup.names.length < 8 ? '<button class="hs-add" type="button" data-add>+ ADD PLAYER</button>' : '') +
      '<div class="hs-row"><span>Time each</span>' + seg('bank', [[60, '1 min'], [180, '3 min'], [300, '5 min'], [600, '10 min']], setup.bank) + '</div>' +
      '<div class="hs-btns"><button class="hs-ghost" type="button" data-close>Back</button><button class="hs-go" type="button" data-start>START</button></div>');
    card.querySelectorAll('input').forEach(function (inp) { inp.addEventListener('input', function () { setup.names[+inp.dataset.i] = inp.value.toUpperCase().slice(0, 12); }); });
    card.querySelectorAll('[data-rm]').forEach(function (b) { b.onclick = function () { setup.names.splice(+b.dataset.rm, 1); saveNames(); renderSetup(); }; });
    var add = card.querySelector('[data-add]'); if (add) add.onclick = function () { setup.names.push('PLAYER ' + (setup.names.length + 1)); saveNames(); renderSetup(); };
    card.querySelectorAll('.hs-seg').forEach(function (sg) { sg.querySelectorAll('button').forEach(function (b) { b.onclick = function () { setup[sg.dataset.k] = +b.dataset.v; renderSetup(); }; }); });
    card.querySelector('[data-close]').onclick = hide;
    card.querySelector('[data-start]').onclick = begin;
  }
  function saveNames() { var p = load() || {}; p.players = setup.names.map(function (n) { return { name: n }; }); try { localStorage.setItem('skysurf_hs', JSON.stringify(p)); } catch (e) {} }

  function begin() {
    var names = setup.names.map(function (n, i) { return (n || '').trim() || ('PLAYER ' + (i + 1)); });
    S = { active: true, bank: setup.bank, players: names.map(function (n, i) { return { name: n, color: COLORS[i], best: null, left: setup.bank }; }) };
    S.cur = slowest(); save(); turnCard();
  }

  /* ---------- rules ---------- */
  function key(p, i) { return p.best == null ? -1e9 + i : -p.best; }          /* smaller = slower; no time = slowest, in seat order */
  function slowestOf(list) { var w = -1, wk = 0; list.forEach(function (i) { var k = key(S.players[i], i); if (w < 0 || k < wk) { w = i; wk = k; } }); return w; }
  function all() { return S.players.map(function (_, i) { return i; }); }
  function slowest() { return slowestOf(all().filter(function (i) { return S.players[i].left > 0.05; })); }
  function leader() { var w = -1; S.players.forEach(function (p, i) { if (p.best != null && (w < 0 || p.best < S.players[w].best)) w = i; }); return w; }
  function target(i) { /* the time you must beat to escape last place: the slowest logged time among the others */
    var t = null, anyNull = false; S.players.forEach(function (p, j) { if (j === i) return; if (p.best == null) anyNull = true; else if (t == null || p.best > t) t = p.best; });
    return anyNull ? 'FINISH' : t; }
  function over() { var nx = slowest(); return nx < 0 || (nx === leader() && S.players.every(function (p) { return p.best != null; })); }

  /* ---------- turns ---------- */
  function standingsRows(highlight) {
    var list = S.players.map(function (p, i) { return { p: p, i: i }; });
    list.sort(function (a, b) { return key(b.p, b.i) - key(a.p, a.i); });
    return '<table>' + list.map(function (o, k) {
      return '<tr' + (o.i === highlight ? ' class="me"' : '') + '><td>' + (k + 1) + '</td><td><i class="hs-dot" style="display:inline-block;background:' + o.p.color + '"></i></td><td class="n">' + esc(o.p.name) + '</td><td class="pts">' + fmt(o.p.best) + '</td><td class="r">⏱ ' + clock(o.p.left) + '</td></tr>';
    }).join('') + '</table>';
  }
  function clock(sec) { sec = Math.max(0, Math.ceil(sec)); return Math.floor(sec / 60) + ':' + ('0' + sec % 60).slice(-2); }
  function turnCard() {
    var p = S.players[S.cur], tg = target(S.cur);
    show('<div><div class="hs-sub">' + esc(mapName()) + ' · slowest player drives</div><div class="hs-big" style="color:' + p.color + '">' + esc(p.name) + '</div><div class="hs-sub">' +
      (tg === 'FINISH' ? 'set a time' : 'beat ' + fmt(tg) + ' to get out of last') + ' · ' + clock(p.left) + ' left in your bank</div></div>' +
      standingsRows(S.cur) +
      '<div class="hs-btns"><button class="hs-ghost" type="button" data-quit>End game</button><button class="hs-go" type="button" data-go>GO!</button></div>');
    card.querySelector('[data-quit]').onclick = quit;
    card.querySelector('[data-go]').onclick = startTurn;
  }
  function startTurn() {
    hide(); S.lastFin = false; S.lastRun = false; window.__noRestart = null; document.documentElement.classList.add('hs-on'); S.left0 = S.players[S.cur].left; window.__cinManual = true;
    var go = $('go'); if (go) go.click();
    setTimeout(function () { try { g().restartRun(); } catch (e) {} }, 60);
    syncGhosts(); clearInterval(pollT);
    var p = S.players[S.cur], first = S.players.every(function (q) { return q.best == null; }) && !S.introDone;
    var C = window.Cinematic, pre = !C ? Promise.resolve() : first ? C.intro({ sub: 'Hot seat · ' + S.players.length + ' players · ' + p.name + ' drives first', countdown: true }) : C.countdown(3000);
    if (first) { S.introDone = true; save(); }
    pre.then(function () { if (!S || !S.active) return; S.t0 = performance.now(); hud.classList.add('on'); pollT = setInterval(tick, 100); });
  }
  function tick() {
    var st; try { st = g().state(); } catch (e) { return; }
    var p = S.players[S.cur];
    p.left = Math.max(0, S.left0 - (performance.now() - S.t0) / 1000);
    if (st.finished && !S.lastFin) {
      setTimeout(hideLb, 50);
      var t = st.runTime, improved = p.best == null || t < p.best;
      var tgPrev = target(S.cur), prevBest = p.best;
      if (improved) { p.best = t; grabGhost(p, t, 0); }
      var out = slowestOf(all()) !== S.cur, dl = typeof tgPrev === 'number' ? t - tgPrev : prevBest != null ? t - prevBest : null;
      if (window.Cinematic) Cinematic.finish({ time: fmt(t), delta: dl, label: S.lastRun && !out ? 'last run · still last' : out ? 'time logged · out of last' : improved ? 'new best · still last, go again' : 'still last · go again' });
      if (out || S.lastRun) { S.lastFin = true; save(); setTimeout(function () { endTurn('logged', t); }, 2800); clearInterval(pollT); return; }
      setTimeout(function () { if (S && S.active && p.left > 0) try { g().restartRun(); } catch (e) {} }, 2700);
    }
    S.lastFin = !!st.finished;
    var tg = target(S.cur);
    hud.style.setProperty('--pc', p.color); hud.classList.toggle('low', p.left < 15); hud.classList.toggle('last', !!S.lastRun);
    hud.innerHTML = '<div class="r1"><span class="nm">' + esc(p.name) + '</span><span class="t">' + (S.lastRun ? 'LAST RUN' : clock(p.left)) + '</span></div><div class="bar"><i style="width:' + (S.lastRun ? 0 : Math.max(0, Math.min(100, p.left / S.bank * 100))).toFixed(1) + '%"></i></div><div class="tg">' + (S.lastRun ? 'time up · finish this run' : tg === 'FINISH' ? 'set a time' : 'beat ' + fmt(tg) + ' to get out of last') + '</div>';
    if (p.left <= 0 && !S.lastRun) {
      if (st.running && !st.finished && !S.lastFin) {   /* time ran out mid-run: let them finish it, but no respawn/restart */
        S.lastRun = true; S.lastT = performance.now(); document.documentElement.classList.add('hs-last'); toast('TIME UP · FINISH THIS RUN');
        window.__noRestart = function () { toast('NO RESTARTS · TURN OVER'); window.__noRestart = null; setTimeout(function () { endTurn('out'); }, 700); };
      } else { clearInterval(pollT); endTurn('out'); }
    } else if (S.lastRun && (!st.running && !st.finished || performance.now() - S.lastT > 120000)) { clearInterval(pollT); endTurn('out'); }
  }
  function grabGhost(p, t, n) {   /* ghost.js encodes the run on its next frame; wait for the matching one */
    var r = window.Ghost && Ghost.lastRun && Ghost.lastRun();
    if (r && Math.abs(r.ms - t * 1000) < 3) { p.ghost = r.data; save(); syncGhosts(); return; }
    if (n < 20) setTimeout(function () { grabGhost(p, t, n + 1); }, 60);
  }
  function syncGhosts() {
    if (!window.Ghost || !Ghost.setExtra) return;
    if (!S || !S.active) { Ghost.clearExtra(); return; }
    Ghost.setExtra(S.players.filter(function (p) { return p.ghost && p.best != null; }).map(function (p) { return { data: p.ghost, color: p.color }; }));
  }
  function hideLb() { var l = $('lb'); if (l) l.style.display = 'none'; var f = $('fin'); if (f) f.style.display = 'none'; }
  function toast(msg) { var t = $('toast'); if (!t) return; t.textContent = msg; t.style.opacity = 1; clearTimeout(t._hs); t._hs = setTimeout(function () { t.style.opacity = 0; }, 1500); }
  function endTurn(why, t) {
    if (!S || !S.active) return;
    clearInterval(pollT); hideLb(); hud.classList.remove('on'); window.__noRestart = null; document.documentElement.classList.remove('hs-on', 'hs-last'); S.lastRun = false;
    try { g().pause(); } catch (e) {}
    var p = S.players[S.cur], done = over();
    if (!done) S.cur = slowest();
    save();
    var head = why === 'out' ? esc(p.name) + ' · OUT OF TIME' : esc(p.name) + ' · ' + fmt(t);
    var nxt = done ? null : S.players[S.cur];
    show('<div><div class="hs-sub">' + (why === 'out' ? 'bank empty' : 'out of last place!') + '</div><div class="hs-big">' + head + '</div></div>' +
      standingsRows(S.players.indexOf(p)) +
      (done ? '<div class="hs-btns"><button class="hs-ghost" type="button" data-quit>Menu</button><button class="hs-go" type="button" data-again>REMATCH</button></div>'
        : '<div class="hs-sub">Slowest player now · pass the device to</div><div class="hs-btns"><button class="hs-ghost" type="button" data-quit>End game</button><button class="hs-go" type="button" data-next style="color:#1b1400">' + esc(nxt.name) + ' →</button></div>'));
    if (done) { card.querySelector('[data-again]').onclick = begin; card.querySelector('[data-quit]').onclick = quit; podium(); }
    else { card.querySelector('[data-next]').onclick = turnCard; card.querySelector('[data-quit]').onclick = quit; }
  }
  function podium() {
    var w = leader(); w = w < 0 ? null : S.players[w];
    var h = card.querySelector('.hs-big'); if (h && w) { h.innerHTML = '🏆 ' + esc(w.name) + ' WINS · ' + fmt(w.best); h.style.color = w.color; }
    S.active = false; save();
    /* hook: results.js renders the final standings screen if loaded */
    if (window.Results) { hide(); try { window.dispatchEvent(new CustomEvent('skysurf:hsresults', { detail: { players: S.players.map(function (p) { return { name: p.name, color: p.color, best: p.best }; }) } })); } catch (e) {} }
  }
  function quit() { clearInterval(pollT); if (hud) hud.classList.remove('on'); if (S) { S.active = false; save(); } S = null; window.__cinManual = false; window.__noRestart = null; document.documentElement.classList.remove('hs-on', 'hs-last'); hide(); syncGhosts(); try { g().pause(); } catch (e) {} }

  /* ---------- entry points ---------- */
  window.HotSeat = { open: function () { if (S && S.active) turnCard(); else renderSetup(); }, quit: quit, rematch: begin, state: function () { return S; } };
  function addButton() {
    var mp = $('mpBtn'); if (!mp || $('hsBtn')) return;
    var b = document.createElement('button'); b.className = mp.className; b.id = 'hsBtn'; b.type = 'button'; b.textContent = 'Hot seat';
    b.addEventListener('click', function (e) { e.stopPropagation(); HotSeat.open(); });
    mp.parentNode.appendChild(b);
  }
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', addButton); else addButton();
})();
