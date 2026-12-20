/* HOT SEAT: pass-and-play on one device.
   Each player gets a timed turn on the current map with unlimited retries; their best time in the turn counts.
   Turns rotate for N rounds; standings show after every turn. Points per round (10/8/6/5/4/3/2/1), best time breaks ties. */
(function () {
  var COLORS = ['#5ee7ff', '#ffd45e', '#ff7ad1', '#8dff7a', '#b48cff', '#ff9f5e', '#7aa8ff', '#ff6b6b'];
  var POINTS = [10, 8, 6, 5, 4, 3, 2, 1];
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
    '#hsHud{position:fixed;left:50%;top:max(60px,calc(env(safe-area-inset-top) + 52px));transform:translateX(-50%);z-index:45;display:none;align-items:center;gap:10px;padding:6px 14px;border-radius:999px;background:rgba(10,14,28,.7);border:1px solid rgba(255,255,255,.16);backdrop-filter:blur(10px);-webkit-backdrop-filter:blur(10px);color:#fff;font:800 13px system-ui;letter-spacing:.06em;pointer-events:none;white-space:nowrap}',
    '#hsHud.on{display:flex} #hsHud .t{color:#ffd45e;font-variant-numeric:tabular-nums} #hsHud .t.low{color:#ff6b6b}',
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
  var setup = { names: ['PLAYER 1', 'PLAYER 2'], turn: 60, rounds: 3 };
  function seg(name, opts, val) {
    return '<div class="hs-seg" data-k="' + name + '">' + opts.map(function (o) { return '<button type="button" data-v="' + o[0] + '"' + (o[0] === val ? ' class="on"' : '') + '>' + o[1] + '</button>'; }).join('') + '</div>';
  }
  function renderSetup() {
    var prev = load(); if (prev && prev.players) setup.names = prev.players.map(function (p) { return p.name; });
    var ps = setup.names.map(function (n, i) {
      return '<div class="hs-p"><i class="hs-dot" style="background:' + COLORS[i] + '"></i><input maxlength="12" data-i="' + i + '" value="' + esc(n) + '">' + (setup.names.length > 2 ? '<button class="hs-x" data-rm="' + i + '" type="button">×</button>' : '') + '</div>';
    }).join('');
    show('<div><h2>HOT SEAT</h2><div class="hs-sub">pass the device · ' + esc(mapName()) + '</div></div>' +
      '<div class="hs-players">' + ps + '</div>' +
      (setup.names.length < 8 ? '<button class="hs-add" type="button" data-add>+ ADD PLAYER</button>' : '') +
      '<div class="hs-row"><span>Turn time</span>' + seg('turn', [[30, '30s'], [60, '1 min'], [120, '2 min'], [180, '3 min']], setup.turn) + '</div>' +
      '<div class="hs-row"><span>Rounds</span>' + seg('rounds', [[1, '1'], [3, '3'], [5, '5']], setup.rounds) + '</div>' +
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
    S = { active: true, map: (window.__mapInfo ? __mapInfo().id : ''), turn: setup.turn, rounds: setup.rounds, round: 1, cur: 0,
      players: names.map(function (n, i) { return { name: n, color: COLORS[i], best: null, pts: 0, rounds: [] }; }) };
    save(); turnCard();
  }

  /* ---------- turns ---------- */
  function standingsRows(highlight) {
    var list = S.players.map(function (p, i) { return { p: p, i: i }; });
    list.sort(function (a, b) { return (b.p.pts - a.p.pts) || ((a.p.best == null ? 1e9 : a.p.best) - (b.p.best == null ? 1e9 : b.p.best)); });
    return '<table>' + list.map(function (o, k) {
      var r = o.p.rounds[S.round - 1];
      return '<tr' + (o.i === highlight ? ' class="me"' : '') + '><td>' + (k + 1) + '</td><td><i class="hs-dot" style="display:inline-block;background:' + o.p.color + '"></i></td><td class="n">' + esc(o.p.name) + '</td><td class="r">' + fmt(r == null ? null : r) + '</td><td class="r">best ' + fmt(o.p.best) + '</td><td class="pts">' + o.p.pts + '</td></tr>';
    }).join('') + '</table>';
  }
  function turnCard() {
    var p = S.players[S.cur];
    show('<div><div class="hs-sub">Round ' + S.round + ' of ' + S.rounds + ' · ' + esc(mapName()) + '</div><div class="hs-big" style="color:' + p.color + '">' + esc(p.name) + '</div><div class="hs-sub">your turn · ' + S.turn + ' seconds · retry as much as you want · best time counts</div></div>' +
      standingsRows(S.cur) +
      '<div class="hs-btns"><button class="hs-ghost" type="button" data-quit>End game</button><button class="hs-go" type="button" data-go>GO!</button></div>');
    card.querySelector('[data-quit]').onclick = quit;
    card.querySelector('[data-go]').onclick = startTurn;
  }
  function startTurn() {
    hide();
    var p = S.players[S.cur]; S.turnBest = null; S.turnEnd = performance.now() + S.turn * 1000; S.lastFin = false;
    var go = $('go'); if (go) go.click();
    setTimeout(function () { try { g().restartRun(); } catch (e) {} }, 60);
    hud.classList.add('on'); clearInterval(pollT); pollT = setInterval(tick, 100);
  }
  function tick() {
    var st; try { st = g().state(); } catch (e) { return; }
    var left = Math.max(0, (S.turnEnd - performance.now()) / 1000), p = S.players[S.cur];
    if (st.finished && !S.lastFin) {
      var t = st.runTime; if (S.turnBest == null || t < S.turnBest) S.turnBest = t;
      toast((S.turnBest === t ? 'NEW TURN BEST ' : 'FINISH ') + fmt(t) + (left > 2 ? ' · T to retry' : ''));
      if (left > 2) setTimeout(function () { if (S && S.active && performance.now() < S.turnEnd) try { g().restartRun(); } catch (e) {} }, 1600);
    }
    S.lastFin = !!st.finished;
    hud.innerHTML = '<i class="hs-dot" style="width:10px;height:10px;border-radius:50%;background:' + p.color + '"></i>' + esc(p.name) + ' · <span class="t' + (left < 10 ? ' low' : '') + '">' + Math.ceil(left) + 's</span> · best ' + fmt(S.turnBest);
    /* paused to the menu mid-turn: the clock keeps running (no stalling) */
    if (left <= 0) endTurn();
  }
  function toast(msg) { var t = $('toast'); if (!t) return; t.textContent = msg; t.style.opacity = 1; clearTimeout(t._hs); t._hs = setTimeout(function () { t.style.opacity = 0; }, 1500); }
  function endTurn() {
    clearInterval(pollT); hud.classList.remove('on');
    try { g().pause(); } catch (e) {}
    var p = S.players[S.cur]; p.rounds[S.round - 1] = S.turnBest;
    if (S.turnBest != null && (p.best == null || S.turnBest < p.best)) p.best = S.turnBest;
    var last = S.cur === S.players.length - 1;
    if (last) scoreRound();
    var finished = last && S.round >= S.rounds;
    if (!finished) { if (last) { S.round++; S.cur = 0; } else S.cur++; }
    save();
    var nxt = finished ? null : S.players[S.cur];
    show('<div><div class="hs-sub">' + (last ? 'Round ' + (finished ? S.round : S.round - 1) + ' complete' : 'Turn over') + '</div><div class="hs-big">' + esc(p.name) + ' · ' + (S.turnBest == null ? 'DNF' : fmt(S.turnBest)) + '</div></div>' +
      standingsRows(S.players.indexOf(p)) +
      (finished ? '<div class="hs-btns"><button class="hs-ghost" type="button" data-quit>Menu</button><button class="hs-go" type="button" data-again>REMATCH</button></div>'
        : '<div class="hs-sub">Pass the device to</div><div class="hs-btns"><button class="hs-ghost" type="button" data-quit>End game</button><button class="hs-go" type="button" data-next style="color:#1b1400">' + esc(nxt.name) + ' →</button></div>'));
    if (finished) { card.querySelector('[data-again]').onclick = begin; card.querySelector('[data-quit]').onclick = quit; podium(); }
    else { card.querySelector('[data-next]').onclick = turnCard; card.querySelector('[data-quit]').onclick = quit; }
  }
  function scoreRound() {
    var r = S.round - 1, order = S.players.filter(function (p) { return p.rounds[r] != null; }).sort(function (a, b) { return a.rounds[r] - b.rounds[r]; });
    order.forEach(function (p, k) { p.pts += POINTS[k] || 1; });
  }
  function podium() {
    var w = S.players.slice().sort(function (a, b) { return (b.pts - a.pts) || ((a.best == null ? 1e9 : a.best) - (b.best == null ? 1e9 : b.best)); })[0];
    var h = card.querySelector('.hs-big'); if (h && w) { h.innerHTML = '🏆 ' + esc(w.name) + ' WINS'; h.style.color = w.color; }
    S.active = false; save();
  }
  function quit() { clearInterval(pollT); if (hud) hud.classList.remove('on'); if (S) { S.active = false; save(); } S = null; hide(); try { g().pause(); } catch (e) {} }

  /* ---------- entry points ---------- */
  window.HotSeat = { open: function () { if (S && S.active) turnCard(); else renderSetup(); }, quit: quit, state: function () { return S; } };
  function addButton() {
    var mp = $('mpBtn'); if (!mp || $('hsBtn')) return;
    var b = document.createElement('button'); b.className = mp.className; b.id = 'hsBtn'; b.type = 'button'; b.textContent = 'Hot seat';
    b.addEventListener('click', function (e) { e.stopPropagation(); HotSeat.open(); });
    mp.parentNode.appendChild(b);
  }
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', addButton); else addButton();
})();
