/* SKYSURF multiplayer: live "random track room" mode over Supabase Realtime (raw Phoenix-channel WebSocket, no libraries).
   Load after ghost.js. Rooms: create / join by code / quick match ('PUBLIC'). Host (earliest joined) starts timed rounds on a shared
   random seed; everybody races the same generated track, best time in the round counts, live opponents are shown as penguins.
   Contract with maps/random.js: reads localStorage skysurf_seed (int), skysurf_len ('short'|'medium'|'long'), skysurf_diff ('normal'|'hard'). */
(function () {
  'use strict';
  var SB_HOST = 'lmfshkxknilusbnjstfz.supabase.co';
  var SB_KEY = 'sb_publishable_Y2we6jkDgTuaLyLCXbM47g_n3QTKsdK';
  var HB_MS = 25000, SEND_MS = 100, BUFFER_MS = 150, STALE_MS = 3000;
  var COUNTDOWN_MS = 8000, RESULTS_MS = 15000, DEFAULT_DUR = 240000;
  var MAX_PLAYERS = 16;

  /* ---------- tiny Phoenix channel client (works in browsers and node >= 22 for tests) ---------- */
  function Channel(opts) {
    var self = this, ws = null, ref = 1, hbT = 0, rcT = 0, tries = 0, closed = false, joined = false, hbMiss = 0;
    var topic = 'realtime:' + opts.topic, joinRef = '1';
    self.state = 'idle';
    function nextRef() { return String(++ref); }
    function raw(obj) { if (ws && ws.readyState === 1) { try { ws.send(JSON.stringify(obj)); return true; } catch (e) {} } return false; }
    self.broadcast = function (event, payload) { if (!joined) return false; return raw({ topic: topic, event: 'broadcast', payload: { type: 'broadcast', event: event, payload: payload }, ref: nextRef(), join_ref: joinRef }); };
    self.track = function (meta) { opts.meta = meta; if (!joined) return false; return raw({ topic: topic, event: 'presence', payload: { type: 'presence', event: 'track', payload: meta }, ref: nextRef(), join_ref: joinRef }); };
    function setState(s) { if (self.state !== s) { self.state = s; if (opts.onState) opts.onState(s); } }
    function open() {
      if (closed) return;
      setState(tries ? 'reconnecting' : 'connecting'); joined = false;
      try { ws = new WebSocket('wss://' + SB_HOST + '/realtime/v1/websocket?apikey=' + encodeURIComponent(SB_KEY) + '&vsn=1.0.0'); } catch (e) { retry(); return; }
      var mine = ws;
      ws.onopen = function () {
        if (mine !== ws) return; hbMiss = 0;
        raw({ topic: topic, event: 'phx_join', payload: { config: { broadcast: { self: false }, presence: { key: opts.key } } }, ref: joinRef, join_ref: joinRef });
        clearInterval(hbT);
        hbT = setInterval(function () { if (++hbMiss > 3) { try { mine.close(); } catch (e) {} return; } raw({ topic: 'phoenix', event: 'heartbeat', payload: {}, ref: nextRef() }); }, HB_MS);
      };
      ws.onmessage = function (ev) {
        if (mine !== ws) return;
        var m; try { m = JSON.parse(ev.data); } catch (e) { return; }
        if (!m || typeof m !== 'object') return;
        hbMiss = 0;
        try { dispatch(m); } catch (e) { /* never let a bad message kill the socket */ }
      };
      ws.onclose = function () { if (mine !== ws) return; clearInterval(hbT); joined = false; if (!closed) retry(); };
      ws.onerror = function () { /* onclose follows */ };
    }
    function retry() { clearTimeout(rcT); setState('reconnecting'); tries++; rcT = setTimeout(open, Math.min(10000, 500 * Math.pow(1.7, Math.min(tries, 8))) + Math.random() * 400); }
    function dispatch(m) {
      var ev = m.event, p = m.payload;
      if (m.topic === 'phoenix') return;
      if (m.topic !== topic) return;
      if (ev === 'phx_reply') {
        if (m.ref === joinRef) {
          if (p && p.status === 'ok') { joined = true; tries = 0; setState('joined'); if (opts.meta) self.track(opts.meta); }
          else { setState('error'); }
        }
      } else if (ev === 'phx_error' || ev === 'phx_close') { try { ws.close(); } catch (e) {} }
      else if (ev === 'broadcast') { if (p && typeof p === 'object' && typeof p.event === 'string' && opts.onBroadcast) opts.onBroadcast(p.event, p.payload); }
      else if (ev === 'presence_state') { if (opts.onPresenceState) opts.onPresenceState(p); }
      else if (ev === 'presence_diff') { if (opts.onPresenceDiff) opts.onPresenceDiff(p); }
    }
    self.open = function () { closed = false; tries = 0; open(); };
    self.close = function () {
      closed = true; clearInterval(hbT); clearTimeout(rcT);
      if (joined) raw({ topic: topic, event: 'phx_leave', payload: {}, ref: nextRef(), join_ref: joinRef });
      joined = false; try { if (ws) ws.close(); } catch (e) {} ws = null; setState('idle');
    };
  }
  if (typeof window === 'undefined' || typeof document === 'undefined') { if (typeof module !== 'undefined') module.exports = { Channel: Channel }; return; }

  /* ---------- helpers ---------- */
  var LS = window.localStorage, SS = window.sessionStorage;
  function lsGet(k) { try { return LS.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { LS.setItem(k, v); } catch (e) {} }
  function lsDel(k) { try { LS.removeItem(k); } catch (e) {} }
  function ssGet() { try { return JSON.parse(SS.getItem('skysurf_mp') || 'null'); } catch (e) { return null; } }
  function ssSet(o) { try { if (o) SS.setItem('skysurf_mp', JSON.stringify(o)); else SS.removeItem('skysurf_mp'); } catch (e) {} }
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function cleanName(s) { return String(s == null ? '' : s).replace(/[^\w \-.]/g, '').trim().slice(0, 14); }
  function cleanCode(s) { return String(s == null ? '' : s).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8); }
  function num(v, lo, hi, d) { v = +v; if (!isFinite(v)) return d; return v < lo ? lo : v > hi ? hi : v; }
  function rid4() { var a = 'ABCDEFGHJKLMNPQRSTUVWXYZ', s = '', i; for (i = 0; i < 4; i++) s += a[Math.floor(Math.random() * a.length)]; return s; }
  function rnd(n) { var s = '', a = 'abcdefghijklmnopqrstuvwxyz0123456789', i; for (i = 0; i < n; i++) s += a[Math.floor(Math.random() * a.length)]; return s; }
  function fmt(ms) { if (!ms) return '-:--.---'; var t = ms / 1000, m = Math.floor(t / 60), s = t - m * 60; return m + ':' + (s < 10 ? '0' : '') + s.toFixed(3); }
  function fmtClock(ms) { ms = Math.max(0, Math.ceil(ms / 1000)); var m = Math.floor(ms / 60), s = ms % 60; return m + ':' + (s < 10 ? '0' : '') + s; }
  var COLORS = [0xff5c7a, 0x33e6ff, 0xffc933, 0x7dff8a, 0xc79bff, 0xff9a3d, 0x5c8aff, 0xff7de0, 0x9bf0e0, 0xe8ff5c];
  function colorFor(id) { var h = 0, i; for (i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0; return COLORS[h % COLORS.length]; }

  /* ---------- state ---------- */
  var me = { id: null, name: '' };
  var room = null;            /* {code, ch, status} */
  var players = {};           /* id -> {id,name,joinedAt,best, buf:[], ent} */
  var R = null;               /* round {rid,seed,len,diff,dur,startAt,endAt} (local clock) */
  var myBest = 0, prevFin = false, sentRes = false, lastAutoRid = null, lastSync = {}, lobbySince = 0, enteredOnce = false;
  var prevMapKeep = '', prevThemeKeep = '', lastSend = 0, panelOpen = false, toastEl = null, toastT = 0, resultsRid = null;
  var opts = { len: lsGet('skysurf_mp_len') || 'medium', diff: lsGet('skysurf_mp_diff') || 'hard', dur: +lsGet('skysurf_mp_dur') || DEFAULT_DUR };

  /* host map/theme pick: the menu selection (skysurf_map / skysurf_theme), remembered from before the room overwrote it */
  function mapList() { try { return typeof MAPS !== 'undefined' ? MAPS : []; } catch (e) { return []; } }
  function themeList() { try { return typeof TL === 'function' ? TL() : []; } catch (e) { return []; } }
  function validMap(id) { return id === 'random' || mapList().some(function (m) { return m.id === id; }); }
  function validTheme(id) { var L = themeList(); return !L.length ? /^[a-z0-9_-]{1,32}$/i.test(id || '') : L.some(function (t) { return t.id === id; }); }
  function mapName(id) { if (!id || id === 'random') return 'Random track'; var m = mapList().find(function (x) { return x.id === id; }); return m ? m.name : id; }
  function themeName(id) { if (!id) return 'Player choice'; var t = themeList().find(function (x) { return x.id === id; }); return t ? t.name : id; }
  function hostPick() {
    var m = prevMapKeep || lsGet('skysurf_map') || ''; if (!m) { var L = mapList(); m = L[0] ? L[0].id : 'random'; }
    if (!validMap(m)) m = 'random';
    var t = prevThemeKeep || lsGet('skysurf_theme') || ''; if (!validTheme(t)) t = '';
    return { map: m, theme: t };
  }
  function curMap() { return R && R.map && R.map !== 'random' ? R.map : 'random'; }
  function phase() { if (!R) return 'lobby'; var n = Date.now(); return n < R.startAt ? 'countdown' : n < R.endAt ? 'racing' : 'results'; }
  function hostId() {
    var best = null, k, p;
    for (k in players) { p = players[k]; if (!best || p.joinedAt < best.joinedAt || (p.joinedAt === best.joinedAt && p.id < best.id)) best = p; }
    return best ? best.id : null;
  }
  function isHost() { return !!room && hostId() === me.id; }
  function count() { var n = 0, k; for (k in players) n++; return n; }
  function save() { if (room) ssSet({ code: room.code, name: me.name, id: me.id, prevMap: prevMapKeep, prevTheme: prevThemeKeep, round: R, best: myBest, joinedAt: players[me.id] ? players[me.id].joinedAt : Date.now() }); else ssSet(null); }

  function toast(t) {
    if (!toastEl) { toastEl = document.createElement('div'); toastEl.style.cssText = 'position:fixed;left:50%;top:18%;transform:translateX(-50%);z-index:99998;padding:7px 16px;background:rgba(10,14,30,.85);color:#9ff;font:13px "Courier New",monospace;letter-spacing:2px;border:1px solid #6cf;border-radius:6px;pointer-events:none;opacity:0;transition:opacity .25s'; document.body.appendChild(toastEl); }
    toastEl.textContent = t; toastEl.style.opacity = 1; clearTimeout(toastT); toastT = setTimeout(function () { toastEl.style.opacity = 0; }, 2200);
  }

  /* ---------- networking glue ---------- */
  function joinRoom(code, name, joinedAt0) {
    var keepPrev = prevMapKeep, keepTh = prevThemeKeep; leaveRoom(true); prevMapKeep = keepPrev; prevThemeKeep = keepTh;
    me.name = cleanName(name) || 'SURFER'; lsSet('skysurf_name', me.name);
    var st = ssGet() || {};
    me.id = st.id || (SS.getItem('skysurf_mp_id') || rnd(8)); try { SS.setItem('skysurf_mp_id', me.id); } catch (e) {}
    code = cleanCode(code) || 'PUBLIC';
    players = {}; players[me.id] = { id: me.id, name: me.name, joinedAt: joinedAt0 || Date.now(), best: 0, buf: [], ent: null };
    var joinedAt = players[me.id].joinedAt;
    room = { code: code, status: 'connecting', ch: null };
    room.ch = new Channel({
      topic: 'skysurf-room-' + code, key: me.id, meta: { name: me.name, t: joinedAt },
      onState: function (s) { if (room) { room.status = s; renderPanel(); } },
      onBroadcast: onBroadcast, onPresenceState: onPresenceState, onPresenceDiff: onPresenceDiff
    });
    save(); room.ch.open(); lobbySince = Date.now(); renderPanel();
  }
  function leaveRoom(silent) {
    if (room) { try { room.ch.close(); } catch (e) {} }
    var prev = prevMapKeep, prevTh = prevThemeKeep, wasRandom = !!R; prevMapKeep = ''; prevThemeKeep = '';
    room = null; R = null; myBest = 0; sentRes = false; clearOpponents(); players = {}; ssSet(null);
    if (!silent) {
      if (wasRandom) {
        var cur = window.__mapInfo ? window.__mapInfo().id : '', needReload = false;
        if (prev) lsSet('skysurf_map', prev); else lsDel('skysurf_map');
        if (prev ? cur !== prev : cur === 'random') needReload = true;
        if (prevTh && prevTh !== lsGet('skysurf_theme')) { lsSet('skysurf_theme', prevTh); needReload = true; }
        if (needReload) { location.reload(); return; }
      }
      toast('LEFT ROOM');
    }
    renderPanel(); renderHud();
  }
  function metaOf(entry) { var m = entry && entry.metas && entry.metas[0]; return m && typeof m === 'object' ? m : null; }
  function setPlayer(id, m) {
    if (typeof id !== 'string' || id.length > 24) return;
    var p = players[id];
    if (!p) { if (count() >= MAX_PLAYERS) return; p = players[id] = { id: id, name: 'SURFER', joinedAt: Date.now(), best: 0, buf: [], ent: null }; }
    if (m) { if (typeof m.name === 'string') p.name = cleanName(m.name) || 'SURFER'; if (isFinite(+m.t)) p.joinedAt = +m.t; }
  }
  function onPresenceState(st) {
    if (!st || typeof st !== 'object') return;
    var seen = {}, k;
    for (k in st) { setPlayer(k, metaOf(st[k])); seen[k] = 1; }
    for (k in players) if (!seen[k] && k !== me.id) removePlayer(k);
    afterPresence(Object.keys(seen));
  }
  function onPresenceDiff(d) {
    if (!d || typeof d !== 'object') return;
    var k, joins = [];
    for (k in (d.leaves || {})) if (k !== me.id && !(d.joins && d.joins[k])) removePlayer(k);
    for (k in (d.joins || {})) { setPlayer(k, metaOf(d.joins[k])); joins.push(k); }
    afterPresence(joins);
  }
  function afterPresence(joined) {
    if (!players[me.id] && room) players[me.id] = { id: me.id, name: me.name, joinedAt: Date.now(), best: 0, buf: [], ent: null };
    /* host brings late joiners up to date */
    if (isHost() && R && phase() !== 'results') {
      joined.forEach(function (k) {
        if (k === me.id || Date.now() - (lastSync[k] || 0) < 2500) return; lastSync[k] = Date.now();
        setTimeout(function () { if (room && R && isHost()) sendRound(true); }, 700);
      });
    }
    renderPanel(); renderHud();
  }
  function removePlayer(id) { var p = players[id]; if (!p) return; disposeEnt(p); delete players[id]; }

  var rate = {};
  function onBroadcast(ev, p) {
    if (!p || typeof p !== 'object' || !room) return;
    var from = typeof p.i === 'string' ? p.i.slice(0, 24) : null; if (!from || from === me.id) return;
    var now = performance.now();
    if (ev === 'p') {
      if (now - (rate[from] || 0) < 40) return; rate[from] = now;
      if (!R || p.r !== R.rid) return;
      var pl = players[from]; if (!pl) { setPlayer(from, null); pl = players[from]; if (!pl) return; }
      var x = +p.x, y = +p.y, z = +p.z, w = +p.w;
      if (!isFinite(x) || !isFinite(y) || !isFinite(z) || !isFinite(w) || Math.abs(x) > 1e7 || Math.abs(y) > 1e7 || Math.abs(z) > 1e7) return;
      pl.buf.push({ t: now, x: x, y: y, z: z, w: w, v: num(p.v, 0, 20000, 0) }); if (pl.buf.length > 24) pl.buf.shift();
      var b = Math.round(num(p.b, 0, 36e6, 0)); if (b && (!pl.best || b < pl.best)) pl.best = b;
    } else if (ev === 'res') {
      var q = players[from]; if (!q || !R || p.r !== R.rid) return; var rb = Math.round(num(p.b, 0, 36e6, 0)); if (rb && (!q.best || rb < q.best)) q.best = rb; renderHud();
    } else if (ev === 'round') {
      if (players[from] && from !== hostId()) return;
      applyRound({ rid: String(p.r || '').slice(0, 16), seed: Math.floor(num(p.s, 1, 2147483646, 1)), len: ({ short: 1, medium: 1, long: 1 })[p.l] ? p.l : 'medium', diff: ({ normal: 1, hard: 1 })[p.d] ? p.d : 'hard', dur: num(p.u, 30000, 900000, DEFAULT_DUR), startIn: num(p.n, -900000, 120000, COUNTDOWN_MS),
        /* m/t = host map + theme (old clients omit them: random track, own theme) */
        map: typeof p.m === 'string' && validMap(p.m) ? p.m : 'random', theme: typeof p.t === 'string' && validTheme(p.t) ? p.t : '' });
    }
  }
  function sendRound(isSync) {
    if (!room || !R) return;
    room.ch.broadcast('round', { i: me.id, r: R.rid, s: R.seed, l: R.len, d: R.diff, u: R.dur, n: Math.round(R.startAt - Date.now()), y: isSync ? 1 : 0, m: curMap(), t: R.theme || '' });
  }
  function applyRound(c) {
    if (!c.rid || (R && R.rid === c.rid)) return;
    var now = Date.now();
    R = { rid: c.rid, seed: c.seed, len: c.len, diff: c.diff, dur: c.dur, map: c.map || 'random', theme: c.theme || '', startAt: now + c.startIn, endAt: now + c.startIn + c.dur };
    myBest = 0; sentRes = false; resultsRid = null;
    if (!prevMapKeep) prevMapKeep = lsGet('skysurf_map') || 'random';
    if (!prevThemeKeep) prevThemeKeep = lsGet('skysurf_theme') || 'skysurf';
    if (R.map === 'random') { lsSet('skysurf_map', 'random'); lsSet('skysurf_seed', String(c.seed)); lsSet('skysurf_len', c.len); lsSet('skysurf_diff', c.diff); }
    else lsSet('skysurf_map', R.map);
    if (R.theme) lsSet('skysurf_theme', R.theme);
    ssSet({ code: room.code, name: me.name, id: me.id, prevMap: prevMapKeep, prevTheme: prevThemeKeep, round: R, best: 0 });
    toast('NEW ROUND, LOADING TRACK');
    setTimeout(function () { location.reload(); }, 350);
  }
  function hostStartRound() {
    if (!room || !isHost() || room.status !== 'joined') return;
    var seed = 1 + Math.floor(Math.random() * 2147483000);
    var now = Date.now(), rid = rnd(6);
    var pk = hostPick();
    var cfg = { rid: rid, seed: seed, len: opts.len, diff: opts.diff, dur: opts.dur, startIn: COUNTDOWN_MS, map: pk.map, theme: pk.theme };
    room.ch.broadcast('round', { i: me.id, r: rid, s: seed, l: cfg.len, d: cfg.diff, u: cfg.dur, n: COUNTDOWN_MS, y: 0, m: cfg.map, t: cfg.theme });
    applyRound(cfg);
  }

  /* ---------- run tracking (polls window.__g.state(), no game.js hooks) ---------- */
  function onMapReady() { var g = window.__g; return !!(g && g.state && window.__mapInfo && window.__mapInfo().id === curMap()); }
  function sendPos() {
    var g = window.__g, ov = $('overlay');
    if (!room || !R || !onMapReady() || phase() === 'lobby') return;
    var st = g.state(), v = g.vel;
    var ok = room.ch.broadcast('p', { i: me.id, r: R.rid, x: Math.round(g.pos.x), y: Math.round(g.pos.y), z: Math.round(g.pos.z), w: Math.round(st.yaw * 100) / 100, v: Math.round(Math.hypot(v.x, v.z)), b: myBest });
    return ok;
  }
  function pollRun() {
    var g = window.__g; if (!room || !R || !onMapReady()) return;
    var st = g.state(), ph = phase();
    if (st.finished && !prevFin && ph === 'racing') {
      var ms = Math.round(st.runTime * 1000);
      if (ms > 0 && (!myBest || ms < myBest)) { myBest = ms; players[me.id].best = ms; save(); toast('ROUND BEST ' + fmt(ms)); room.ch.broadcast('res', { i: me.id, r: R.rid, b: ms }); }
      else if (ms > 0) toast('TIME ' + fmt(ms) + ' (best ' + fmt(myBest) + ')');
    }
    prevFin = !!st.finished;
    if (ph === 'results' && !sentRes) { sentRes = true; room.ch.broadcast('res', { i: me.id, r: R.rid, b: myBest }); }
  }

  /* ---------- penguin opponents ---------- */
  var geo = null;
  function mkGeo() { geo = { ball: new THREE.SphereGeometry(1, 14, 10), cone: new THREE.ConeGeometry(1, 1, 10) }; }
  function mkLabel(text, color) {
    var c = document.createElement('canvas'); c.width = 512; c.height = 96; var g = c.getContext('2d');
    g.font = 'bold 44px "Courier New",monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = 'rgba(0,0,0,.6)'; var w = Math.min(500, g.measureText(text).width + 36); g.fillRect(256 - w / 2, 14, w, 68);
    g.fillStyle = color; g.fillText(text, 256, 49);
    var sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthTest: false, depthWrite: false }));
    sp.renderOrder = 999; return sp;
  }
  function mkPenguin(p) {
    if (!geo) mkGeo();
    var cc = new THREE.Color(colorFor(p.id));
    function M(c) { return new THREE.MeshBasicMaterial({ color: c }); }
    var mats = { back: M(new THREE.Color(0x14182a).lerp(cc, .3)), belly: M(new THREE.Color(0xffffff).lerp(cc, .15)), orange: M(0xff9a1e), eye: M(0xffffff), pupil: M(0x05060a) };
    var root = new THREE.Group(), pivot = new THREE.Group(), peng = new THREE.Group(); root.userData.noClear = 1; root.add(pivot); pivot.add(peng);
    function mesh(g, m, px, py, pz, sx, sy, sz, par) { var o = new THREE.Mesh(g, m); o.position.set(px, py, pz); o.scale.set(sx, sy, sz); (par || peng).add(o); return o; }
    mesh(geo.ball, mats.back, 0, 0, 0, 12, 9, 24); mesh(geo.ball, mats.belly, 0, -3.2, -2, 10, 7, 22); mesh(geo.ball, mats.belly, 0, .5, -17, 7.4, 7, 9);
    mesh(geo.ball, mats.back, 0, 7, -25, 8.4, 8, 9); mesh(geo.ball, mats.belly, 0, 5.2, -29.5, 5.4, 4.6, 4);
    var beak = mesh(geo.cone, mats.orange, 0, 5.4, -35, 2.8, 8, 2.8); beak.rotation.x = -Math.PI / 2;
    mesh(geo.ball, mats.eye, -3.8, 9.2, -29.5, 1.9, 2.2, 1.9); mesh(geo.ball, mats.eye, 3.8, 9.2, -29.5, 1.9, 2.2, 1.9);
    mesh(geo.ball, mats.pupil, -4.3, 9.3, -31, 1, 1.2, .9); mesh(geo.ball, mats.pupil, 4.3, 9.3, -31, 1, 1.2, .9);
    var tail = mesh(geo.cone, mats.back, 0, 1, 25, 3.5, 9, 2.2); tail.rotation.x = Math.PI / 2 + .2;
    mesh(geo.ball, mats.orange, -5, -5.6, 21, 3.6, 1.1, 6.5).rotation.y = .25; mesh(geo.ball, mats.orange, 5, -5.6, 21, 3.6, 1.1, 6.5).rotation.y = -.25;
    var fl = new THREE.Group(), fr = new THREE.Group(); fl.position.set(-10, 0, -9); fr.position.set(10, 0, -9); peng.add(fl); peng.add(fr);
    mesh(geo.ball, mats.back, -9, 0, 3, 11, 1.8, 5, fl).rotation.y = .35; mesh(geo.ball, mats.back, 9, 0, 3, 11, 1.8, 5, fr).rotation.y = -.35;
    var lab = mkLabel(p.name, '#' + cc.getHexString()); lab.position.y = 60; root.add(lab);
    root.visible = false; root.frustumCulled = false;
    return { root: root, pivot: pivot, peng: peng, fl: fl, fr: fr, mats: mats, lab: lab, name: p.name };
  }
  function disposeEnt(p) {
    var e = p.ent; if (!e) return; if (e.root.parent) e.root.parent.remove(e.root);
    for (var k in e.mats) e.mats[k].dispose(); e.lab.material.map.dispose(); e.lab.material.dispose(); p.ent = null;
  }
  function clearOpponents() { for (var k in players) disposeEnt(players[k]); }
  function renderOpponents(nowSec) {
    var ctx = window.__ctx, sc = ctx && ctx.scene, cam = ctx && ctx.camera; if (!sc || !room || !R) return;
    var t = performance.now() - BUFFER_MS, k, p, e, b, i, a, c, f, yaw, show = onMapReady() && phase() !== 'lobby';
    for (k in players) {
      p = players[k]; if (k === me.id) continue;
      b = p.buf; var last = b[b.length - 1];
      if (!show || !last || performance.now() - last.t > STALE_MS) { if (p.ent) p.ent.root.visible = false; continue; }
      if (!p.ent || p.ent.name !== p.name) { disposeEnt(p); p.ent = mkPenguin(p); }
      e = p.ent; if (e.root.parent !== sc) sc.add(e.root);
      a = b[0]; c = b[0];
      for (i = 0; i < b.length; i++) { if (b[i].t <= t) a = b[i]; else { c = b[i]; break; } if (i === b.length - 1) c = b[i]; }
      f = c.t > a.t ? Math.max(0, Math.min(1, (t - a.t) / (c.t - a.t))) : 1;
      var dw = c.w - a.w; dw -= Math.PI * 2 * Math.round(dw / (Math.PI * 2)); yaw = a.w + dw * f;
      e.root.position.set(a.x + (c.x - a.x) * f, a.y + (c.y - a.y) * f + 12, a.z + (c.z - a.z) * f);
      e.pivot.rotation.y = yaw; e.root.visible = true;
      var fa = .28 + .32 * Math.sin(nowSec * 9 + k.length); e.fl.rotation.z = fa; e.fr.rotation.z = -fa; e.peng.rotation.z = .05 * Math.sin(nowSec * 5);
      if (cam) { var sz = Math.max(1, Math.min(5, cam.position.distanceTo(e.root.position) / 700)); e.lab.scale.set(190 * sz, 36 * sz, 1); }
    }
  }

  /* ---------- UI ---------- */
  var css = document.createElement('style');
  css.textContent =
    '#mpPanel{position:fixed;inset:0;z-index:40;display:none;align-items:center;justify-content:center;background:rgba(8,6,20,.78);font-family:system-ui,sans-serif;color:#eef0f6}' +
    '#mpPanel.on{display:flex}.mp-box{width:min(520px,94vw);max-height:92vh;overflow:auto;background:rgba(16,14,32,.96);border:1px solid var(--line,rgba(255,255,255,.14));border-radius:14px;padding:22px;box-shadow:0 20px 60px rgba(0,0,0,.55)}' +
    '.mp-h{font-family:Impact,"Arial Black",sans-serif;font-style:italic;font-size:34px;letter-spacing:2px;margin:0 0 4px;color:#fff}.mp-sub{font-size:11px;letter-spacing:3px;text-transform:uppercase;color:rgba(238,240,246,.5);margin-bottom:14px}' +
    '.mp-row{display:flex;gap:8px;margin:8px 0;align-items:center}.mp-row>*{flex:1}.mp-box input,.mp-box select{padding:10px;border-radius:8px;border:1px solid var(--line,rgba(255,255,255,.18));background:rgba(255,255,255,.06);color:#fff;font:600 14px system-ui,sans-serif;min-width:0}' +
    '.mp-box input[type=text]{text-transform:uppercase;letter-spacing:2px}.mp-box option{color:#111}' +
    '.mp-btn{padding:11px;border-radius:8px;border:1px solid var(--line,rgba(255,255,255,.18));background:rgba(255,255,255,.07);color:#fff;font:700 13px system-ui,sans-serif;letter-spacing:1px;cursor:pointer;text-transform:uppercase}.mp-btn:hover{background:rgba(255,255,255,.16)}' +
    '.mp-btn.go{background:var(--mA,#ffe45e);color:#1a1030;border-color:transparent}.mp-btn.go:hover{filter:brightness(1.08)}.mp-btn[disabled]{opacity:.4;cursor:default}' +
    '.mp-code{font:700 40px "Courier New",monospace;letter-spacing:10px;color:var(--mB,#2de2e6);text-align:center;margin:6px 0}.mp-st{font-size:12px;text-align:center;color:rgba(238,240,246,.6);margin-bottom:8px}' +
    '.mp-list{margin:10px 0;border:1px solid var(--line,rgba(255,255,255,.12));border-radius:8px;overflow:hidden}.mp-p{display:flex;justify-content:space-between;padding:8px 12px;font-size:14px;background:rgba(255,255,255,.03)}.mp-p:nth-child(even){background:rgba(255,255,255,.07)}.mp-p b{font-weight:700}.mp-p i{font-style:normal;color:#ffc933;font-size:11px;letter-spacing:2px}' +
    '.mp-note{font-size:12px;color:rgba(238,240,246,.55);margin-top:10px;line-height:1.5}' +
    '#mpHud{position:fixed;top:10px;left:50%;transform:translateX(-50%);z-index:15;display:none;min-width:230px;padding:8px 14px;border-radius:10px;background:rgba(10,10,26,.62);border:1px solid rgba(255,255,255,.14);font:700 13px "Courier New",monospace;color:#eef0f6;pointer-events:none;backdrop-filter:blur(4px)}' +
    '#mpHud .t{font-size:24px;text-align:center;letter-spacing:3px;color:#ffe45e}#mpHud .l{font-size:10px;text-align:center;letter-spacing:3px;color:rgba(238,240,246,.55)}#mpHud .r{display:flex;justify-content:space-between;gap:14px;margin-top:3px}#mpHud .me{color:#7ff5a0}' +
    '#mpBig{position:fixed;inset:0;z-index:35;display:none;align-items:center;justify-content:center;flex-direction:column;pointer-events:none;font-family:Impact,"Arial Black",sans-serif;font-style:italic;color:#fff;text-shadow:0 4px 30px rgba(0,0,0,.7)}' +
    '#mpBig .n{font-size:min(30vw,260px);line-height:1;color:#ffe45e}#mpBig .s{font:700 18px system-ui,sans-serif;letter-spacing:3px;text-transform:uppercase;margin-top:10px}' +
    '#mpEnter{position:fixed;inset:0;z-index:36;display:none;align-items:center;justify-content:center;background:rgba(8,6,20,.55);cursor:pointer;font:700 22px system-ui,sans-serif;letter-spacing:4px;color:#fff;text-transform:uppercase;text-align:center}#mpEnter small{display:block;margin-top:8px;font-size:13px;letter-spacing:2px;opacity:.7}' +
    '#mpRes{position:fixed;inset:0;z-index:15;display:none;align-items:center;justify-content:center;background:rgba(8,6,20,.55);pointer-events:none;font-family:system-ui,sans-serif;color:#eef0f6}#mpRes .box{min-width:min(420px,92vw);padding:20px 26px;border-radius:14px;background:rgba(16,14,32,.9);border:1px solid rgba(255,255,255,.16)}' +
    '#mpRes h2{margin:0 0 10px;font-family:Impact,"Arial Black",sans-serif;font-style:italic;font-size:38px;letter-spacing:2px;color:#ffe45e}#mpRes .r{display:flex;justify-content:space-between;padding:6px 4px;font:700 15px "Courier New",monospace;border-bottom:1px solid rgba(255,255,255,.08)}#mpRes .me{color:#7ff5a0}#mpRes .f{margin-top:12px;font-size:12px;letter-spacing:2px;text-transform:uppercase;color:rgba(238,240,246,.6);text-align:center}';
  css.textContent += 'html.touch.mp-live #modeScr h1,html.touch.mp-live #modeScr .mf-tag{visibility:hidden}#mpBack{position:fixed;top:calc(10px + env(safe-area-inset-top));left:50%;transform:translateX(-50%);z-index:75;display:none;min-height:44px;padding:0 26px;border:0;border-radius:22px;background:var(--mA,#ffe45e);color:#1a1030;font:800 14px system-ui,sans-serif;letter-spacing:1.5px;cursor:pointer;box-shadow:0 6px 24px rgba(0,0,0,.45)}.mp-p em{font-style:normal;font-variant-numeric:tabular-nums;color:#7ff5a0;margin-left:auto;padding-left:8px}.mp-p i{margin-left:8px}';
  document.head.appendChild(css);

  var panel = document.createElement('div'); panel.id = 'mpPanel';
  var hud = document.createElement('div'); hud.id = 'mpHud';
  var big = document.createElement('div'); big.id = 'mpBig';
  var enter = document.createElement('div'); enter.id = 'mpEnter';
  var resEl = document.createElement('div'); resEl.id = 'mpRes';
  var back = document.createElement('button'); back.id = 'mpBack'; back.type = 'button'; back.textContent = 'BACK TO RACE';   /* on the pause menu while a round is live */
  back.addEventListener('click', function (e) { e.stopPropagation(); backToRace(); });
  [panel, hud, big, enter, resEl, back].forEach(function (e) { document.body.appendChild(e); });
  panel.addEventListener('keydown', function (e) { e.stopPropagation(); if (e.code === 'Escape') closePanel(); else if (e.code === 'Enter' && e.target.id === 'mpJoinCode') { var b = $('mpJoin'); if (b) b.click(); } }, false);
  panel.addEventListener('keyup', function (e) { e.stopPropagation(); }); panel.addEventListener('mousedown', function (e) { e.stopPropagation(); });
  panel.addEventListener('click', function (e) { e.stopPropagation(); if (e.target === panel) closePanel(); });
  enter.addEventListener('click', function () { enteredOnce = true; var go = $('go'); if (go) go.click(); renderBig(); });

  function openPanel() { panelOpen = true; panel.classList.add('on'); renderPanel(); }
  function closePanel() { panelOpen = false; panel.classList.remove('on'); }
  function racing() { var ph = phase(); return !!room && !!R && (ph === 'racing' || ph === 'countdown'); }
  /* close the panel / menu and carry on with the current round */
  function backToRace() {
    closePanel(); var g = window.__g, ov = $('overlay'); if (!racing() || !g) return;
    try { if (g.state().finished) g.restartRun(); } catch (e) {}
    if (ov && ov.style.display !== 'none') { var go = $('go'); if (go) go.click(); }
    else { try { if (window.__lock) window.__lock(); } catch (e) {} }
  }
  function statusText() { var s = room && room.status; return s === 'joined' ? 'Connected' : s === 'error' ? 'Connection refused, retrying…' : s === 'reconnecting' ? 'Reconnecting…' : 'Connecting…'; }
  function renderPanel() {
    if (!panelOpen) return;
    var h = '<div class="mp-box"><h2 class="mp-h">MULTIPLAYER</h2><div class="mp-sub">host picks the track · best time wins</div>';
    if (!room) {
      h += '<div class="mp-row"><input id="mpName" type="text" maxlength="14" placeholder="YOUR NAME" value="' + esc(lsGet('skysurf_name') || '') + '"></div>' +
        '<div class="mp-row"><button class="mp-btn go" id="mpCreate">Create room</button><button class="mp-btn go" id="mpQuick">Quick match</button></div>' +
        '<div class="mp-row"><input id="mpJoinCode" type="text" maxlength="8" placeholder="ROOM CODE"><button class="mp-btn" id="mpJoin">Join</button></div>' +
        '<div class="mp-note">Everyone in a room races the same track (the host\'s menu map and theme, or a generated one if the host picked Random) for a timed round (4 min by default). Restart as often as you like, your best time counts. A new track starts automatically after results.</div>';
    } else {
      var hid = hostId(), live = racing(), list = R ? standings() : Object.keys(players).map(function (k) { return players[k]; }).sort(function (a, b) { return a.joinedAt - b.joinedAt; });
      h += '<div class="mp-code">' + esc(room.code) + '</div><div class="mp-st">' + statusText() + ' · ' + list.length + ' player' + (list.length === 1 ? '' : 's') + (room.code === 'PUBLIC' ? ' · public lobby' : ' · share this code') + '</div><div class="mp-list">';
      list.forEach(function (p) { h += '<div class="mp-p"><b>' + esc(p.name) + (p.id === me.id ? ' (you)' : '') + '</b>' + (p.id === hid ? '<i>HOST</i>' : '') + (R && p.best ? '<em>' + fmt(p.best) + '</em>' : '') + '</div>'; });
      h += '</div>';
      var ph = phase(), shown = R ? { map: curMap(), theme: R.theme } : isHost() ? hostPick() : null;
      if (shown) h += '<div class="mp-st mp-pick">' + (R ? 'TRACK' : 'NEXT TRACK') + ' <b>' + esc(mapName(shown.map).toUpperCase()) + '</b> · THEME <b>' + esc(themeName(shown.theme).toUpperCase()) + '</b></div>';
      if (isHost() && !R) h += '<div class="mp-note" style="text-align:center">Change map or theme in the menu before starting.</div>';
      if (isHost()) {
        h += '<div class="mp-row mp-r-set"><select id="mpLen"><option value="short">Short track</option><option value="medium">Medium track</option><option value="long">Long track</option></select>' +
          '<select id="mpDiff"><option value="normal">Normal</option><option value="hard">Hard</option></select>' +
          '<select id="mpDur"><option value="180000">3 min</option><option value="240000">4 min</option><option value="300000">5 min</option><option value="420000">7 min</option></select></div>' +
          (live ? '' : '<div class="mp-row mp-r-go"><button class="mp-btn go" id="mpStart"' + (room.status === 'joined' ? '' : ' disabled') + '>' + (ph === 'lobby' ? 'Start round' : 'Start new round now') + '</button></div>');
      } else h += '<div class="mp-note" style="text-align:center">' + (ph === 'lobby' ? 'Waiting for the host to start…' : 'Round in progress, next track follows the results.') + '</div>';
      if (live) h += '<div class="mp-row mp-r-go"><button class="mp-btn go" id="mpClose">Back to race</button></div>';
      h += '<div class="mp-row mp-r-end"><button class="mp-btn" id="mpLeave">Leave room</button>' + (live ? (isHost() ? '<button class="mp-btn" id="mpStart"' + (room.status === 'joined' ? '' : ' disabled') + '>New round</button>' : '') : '<button class="mp-btn" id="mpClose">Close</button>') + '</div>';
    }
    if (!room) h += '<div class="mp-row"><button class="mp-btn" id="mpClose">Close</button></div>';
    h += '</div>'; panel.innerHTML = h;
    var q = function (id, fn) { var el = $(id); if (el) el.addEventListener('click', fn); };
    q('mpClose', backToRace); q('mpLeave', function () { leaveRoom(); });
    q('mpCreate', function () { var n = cleanName($('mpName').value); if (!n) { $('mpName').focus(); return; } joinRoom(rid4(), n); });
    q('mpQuick', function () { var n = cleanName($('mpName').value); if (!n) { $('mpName').focus(); return; } joinRoom('PUBLIC', n); });
    q('mpJoin', function () { var n = cleanName($('mpName').value), c = cleanCode($('mpJoinCode').value); if (!n) { $('mpName').focus(); return; } if (c.length < 4) { $('mpJoinCode').focus(); return; } joinRoom(c, n); });
    q('mpStart', function () {
      var b = $('mpStart');
      if (racing() && b && !b.dataset.sure) { b.dataset.sure = '1'; b.textContent = 'Restart for all?'; setTimeout(function () { if (b.isConnected) { delete b.dataset.sure; b.textContent = 'New round'; } }, 3000); return; }
      hostStartRound(); closePanel();
    });
    [['mpLen', 'len', 'skysurf_mp_len'], ['mpDiff', 'diff', 'skysurf_mp_diff'], ['mpDur', 'dur', 'skysurf_mp_dur']].forEach(function (a) {
      var el = $(a[0]); if (!el) return; el.value = String(opts[a[1]]); if (el.value !== String(opts[a[1]])) el.selectedIndex = 1;
      el.addEventListener('change', function () { opts[a[1]] = a[1] === 'dur' ? +el.value : el.value; lsSet(a[2], String(opts[a[1]])); });
    });
  }
  function standings() {
    return Object.keys(players).map(function (k) { return players[k]; }).sort(function (a, b) { if (!a.best !== !b.best) return a.best ? -1 : 1; return a.best - b.best || (a.joinedAt - b.joinedAt); });
  }
  function renderHud() {
    var ph = phase();
    if (!room || !R || ph === 'lobby') { hud.style.display = 'none'; resEl.style.display = 'none'; big.style.display = 'none'; enter.style.display = 'none'; back.style.display = 'none'; return; }
    var now = Date.now(), st = standings(), h = '', i;
    if (ph === 'racing' || ph === 'countdown') {
      hud.style.display = 'block'; resEl.style.display = 'none';
      var left = ph === 'racing' ? R.endAt - now : R.dur;
      h += '<div class="t">' + fmtClock(left) + '</div><div class="l">' + (ph === 'racing' ? 'ROUND TIME LEFT · ROOM ' + esc(room.code) : 'GET READY') + '</div>';
      st.slice(0, 5).forEach(function (p, n) { h += '<div class="r' + (p.id === me.id ? ' me' : '') + '"><span>' + (n + 1) + '. ' + esc(p.name) + '</span><span>' + fmt(p.best) + '</span></div>'; });
      var mi = st.findIndex(function (p) { return p.id === me.id; });
      if (mi >= 5) h += '<div class="r me"><span>' + (mi + 1) + '. ' + esc(me.name) + '</span><span>' + fmt(myBest) + '</span></div>';
      if (!onMapReady()) h += '<div class="l" style="color:#ff8a8a">' + (curMap() === 'random' ? 'random map' : esc(mapName(curMap()))) + ' not loaded</div>';
      hud.innerHTML = h;
    } else {
      hud.style.display = 'none'; resEl.style.display = 'flex';
      var nxt = Math.max(0, R.endAt + RESULTS_MS - now);
      h = '<div class="box"><h2>RESULTS</h2>';
      st.forEach(function (p, n) { h += '<div class="r' + (p.id === me.id ? ' me' : '') + '"><span>' + (n + 1) + '. ' + esc(p.name) + '</span><span>' + fmt(p.best) + '</span></div>'; });
      h += '<div class="f">' + (nxt > 0 ? 'Next track in ' + Math.ceil(nxt / 1000) + 's' : 'Next track starting…') + ' · Esc menu → Multiplayer to leave</div></div>';
      resEl.innerHTML = h;
    }
    renderBig();
  }
  function renderBig() {
    var ph = phase(), now = Date.now(), menuUp = $('overlay') && $('overlay').style.display !== 'none';
    if (ph === 'countdown' && window.Cinematic && Cinematic.busy()) big.style.display = 'none';
    else if (ph === 'countdown') {
      var left = R.startAt - now, secs = Math.ceil(left / 1000);
      big.style.display = 'flex';
      big.innerHTML = secs <= 3 ? '<div class="n">' + secs + '</div>' : '<div class="n" style="font-size:min(14vw,120px)">' + secs + '</div><div class="s">' + (curMap() === 'random' ? 'starting on a shared random track' : 'starting on ' + esc(mapName(curMap()).toUpperCase())) + '</div>';
    } else if (ph === 'racing' && now - R.startAt < 900) { big.style.display = 'flex'; big.innerHTML = '<div class="n" style="color:#7ff5a0">GO!</div>'; }
    else big.style.display = 'none';
    var needEnter = menuUp && !enteredOnce && (ph === 'countdown' || ph === 'racing') && !panelOpen;
    if (needEnter) { enter.style.display = 'flex'; enter.innerHTML = '<div>Click to enter the race<small>' + (ph === 'countdown' ? 'starts in ' + Math.max(0, Math.ceil((R.startAt - now) / 1000)) + 's' : 'round in progress') + '</small></div>'; }
    else { enter.style.display = 'none'; if (!menuUp) enteredOnce = true; }
    var bk = menuUp && enteredOnce && racing() && !panelOpen; back.style.display = bk ? 'block' : 'none'; document.documentElement.classList.toggle('mp-live', bk);
  }

  /* ---------- main loops ---------- */
  var wasPhase = 'lobby', introRid = null;
  function logic() {
    if (!room) return;
    var ph = phase(), now = Date.now();
    if (ph !== wasPhase) {
      if (ph === 'racing' && window.__g && onMapReady()) { try { window.__g.restartRun(); } catch (e) {} }
      wasPhase = ph; renderPanel();
    }
    pollRun();
    if (now - lastSend >= SEND_MS) { lastSend = now; var ov = $('overlay'); if (!ov || ov.style.display === 'none') sendPos(); }
    if (isHost() && room.status === 'joined') {
      if (ph === 'results' && lastAutoRid !== R.rid && now >= R.endAt + RESULTS_MS) { lastAutoRid = R.rid; hostStartRound(); }
      else if (ph === 'lobby' && room.code === 'PUBLIC') {
        if (count() < 2) lobbySince = now; else if (now - lobbySince > 12000) { lobbySince = now; hostStartRound(); }
      }
    }
    renderHud();
  }
  setInterval(logic, 100);
  function frame(now) {
    requestAnimationFrame(frame);
    if (!room) return;
    renderOpponents(now * 0.001);
    if (R && phase() === 'countdown' && onMapReady() && window.Cinematic && introRid !== R.rid && R.startAt - Date.now() > 4500) { var ov0 = $('overlay'); if (!ov0 || ov0.style.display === 'none') { introRid = R.rid; Cinematic.intro({ sub: 'Round · room ' + room.code, until: R.startAt - 3200 }); } }
    if (R && phase() === 'countdown' && onMapReady()) { var ov = $('overlay'); if (!ov || ov.style.display === 'none') { try { window.__g.restartRun(); } catch (e) {} } }  /* hold at the start line */
  }
  requestAnimationFrame(frame);

  /* ---------- wiring ---------- */
  var btn = $('mpBtn');
  if (btn) btn.addEventListener('click', function (e) { e.stopPropagation(); openPanel(); });
  addEventListener('beforeunload', function () { /* keep sessionStorage for the reload-based round change; real unload just drops the socket */ });

  /* auto-rejoin after the round reload */
  var st0 = ssGet();
  if (st0 && st0.code && st0.name && st0.id) {
    var rr = st0.round; me.id = st0.id;
    R = rr && rr.rid && isFinite(+rr.startAt) && isFinite(+rr.endAt) ? { rid: String(rr.rid), seed: rr.seed, len: rr.len, diff: rr.diff, dur: +rr.dur || DEFAULT_DUR, map: typeof rr.map === 'string' && validMap(rr.map) ? rr.map : 'random', theme: typeof rr.theme === 'string' ? rr.theme : '', startAt: +rr.startAt, endAt: +rr.endAt } : null;
    var keepR = R, keepB = +st0.best || 0; prevMapKeep = st0.prevMap || ''; prevThemeKeep = st0.prevTheme || '';
    joinRoom(st0.code, st0.name, +st0.joinedAt || 0);   /* resets round state, so restore it afterwards */
    R = keepR; myBest = keepB; wasPhase = phase(); if (R && myBest) players[me.id].best = myBest; save();
  }
  window.Multiplayer = { open: openPanel, racing: racing, leave: function () { leaveRoom(); }, state: function () { return { room: room && room.code, phase: phase(), host: isHost(), round: R, players: Object.keys(players).length, myBest: myBest }; } };
})();
