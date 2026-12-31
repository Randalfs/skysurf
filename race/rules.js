/* The rules of the family race. No screen, no network, no clock of its own: it runs in node too (tools/test/cup_rules.js).
   reduce(state, event)  what happens in a cup. Only the referee uses it with real events; everybody else takes his state over.
   Brain                 who is referee, and how all phones keep the same state although messages get lost and phones fall asleep.
   Nobody asks for permission and nobody waits for anybody: every phone works out by itself what the referee should have said by now.
   Is it overdue and the referee silent, the next one in line says it instead. So a cup always goes on as long as one phone is awake. */
(function () {
  'use strict';
  var ROUNDS = [{ map: 'cup_1', world: 'skysurf', name: 'w1' }, { map: 'cup_2', world: 'fortnite', name: 'w2' }, { map: 'cup_3', world: 'minecraft', name: 'w3' }, { map: 'cup_4', world: 'skatecity', name: 'w4' }];
  var COLORS = [0xff3b30, 0x1e88ff, 0x2ecc40, 0xffd60a, 0xff8c1a, 0xa347ff, 0x19d3e0, 0xff6ec7, 0x8b5a2b, 0xffffff, 0x2b2d42, 0xb4f000];
  var MAX = 24;
  /* all in milliseconds */
  var T = { load: 12000, loadMin: 1500, count: 4000, limit: 120000, result: 15000, ready: 3000, grace: 1500, over: 120000, still: 30000, gone: 20000, pause: 300000, min: 12000, late: 30000,
    beat: 3000, silent: 4000, dead: 7000, turn: 1500, stall: 3000, again: 2500, gap: 1200, ask: 10000 };
  var ID = /^[a-z0-9]{8}$/, PHASES = ['lobby', 'load', 'count', 'race', 'result', 'podium'];

  /* ---------- how many go through ---------- */
  function places(n) {
    if (n <= 4) return [1]; if (n === 5 || n === 6) return [4, 2, 1]; if (n === 7) return [5, 3, 1];
    return [Math.round(n * 14 / 18), Math.round(n / 2), Math.round(n * 4 / 18), 1];
  }
  function enough(n) { return Math.max(2, Math.ceil(n * 4 / 5)); } /* nobody has to start a cup: it begins when 80 % of everybody in the room is ready, and at least two */
  function tracks(k) { return k === 1 ? [3] : k === 3 ? [0, 2, 3] : [0, 1, 2, 3]; } /* which of the four tracks a cup with k rounds uses; the last is always the final */

  /* ---------- state ---------- */
  function lobby(old) { old = old || {}; return { v: (old.v || 0) + 1, t: old.t || 1, ref: old.ref || null, cup: null, host: old.host || null, phase: 'lobby', round: 0, rounds: 0, map: null, world: null, startAt: 0, endAt: 0, places: 0, alive: [], fin: [], out: [], ranks: [], paused: false, next: 0, names: {}, ready: [], ban: old.ban || [] }; }
  function put(s, o) { return Object.assign({}, s, o, { v: s.v + 1 }); }
  function has(a, id) { return a.indexOf(id) >= 0; }
  function without(a, id) { return a.filter(function (q) { return q !== id; }); }
  function many(s) { return Object.keys(s.names).length > 1; }
  function last(s) { return s.round >= s.rounds - 1; }
  function riding(s) { return s.phase === 'load' || s.phase === 'count' || s.phase === 'race' || s.phase === 'result'; }
  function ranking(s) { return s.alive.concat(s.out.slice().sort(function (a, b) { return a[2] - b[2]; }).map(function (o) { return o[0]; })); }
  function finished(s, id) { return s.fin.some(function (f) { return f[0] === id; }); }

  /* finished first, by time (the same time: whoever the referee heard first); then whoever got furthest */
  function order(s, prog) {
    prog = prog || {}; var p = function (id) { return +prog[id] || 0; }, f = s.fin.map(function (q) { return q[0]; });
    return f.concat(s.alive.filter(function (id) { return !has(f, id); }).map(function (id, i) { return [id, i]; }).sort(function (a, b) { return p(b[0]) - p(a[0]) || a[1] - b[1]; }).map(function (q) { return q[0]; }));
  }
  function begin(s, r, now) {
    if (s.alive.length < 2 && many(s)) return crown(s);
    var plan = places(Object.keys(s.names).length), n = s.alive.length;
    while (r < plan.length - 1 && plan[r] >= n) r++; /* so many have left that nobody would be out: that round is skipped */
    var end = r >= plan.length - 1, w = ROUNDS[tracks(plan.length)[r]];
    return put(s, { phase: 'load', round: r, rounds: plan.length, map: w.map, world: w.world, places: end ? 1 : plan[r], fin: [], startAt: 0, endAt: 0, next: now + T.load });
  }
  function crown(s) { s = put(s, { phase: 'podium', fin: s.fin, next: 0, paused: false }); s.ranks = ranking(s); return s; }
  function close(s, now, prog) {
    var o = order(s, prog), go = o.slice(0, s.places), out = s.out.slice(), k; for (k = o.length - 1; k >= go.length; k--) out.push([o[k], s.round, k + 1]);
    s = put(s, { alive: go, out: out }); if (go.length < 2 && many(s) || last(s)) return crown(s);
    s.phase = 'result'; s.next = now + (s.paused ? T.pause : T.result); s.ranks = ranking(s); return s;
  }
  function drop(s, id) { /* gone, or removed by the host */
    if (!has(s.alive, id) || s.alive.length < 2) return s;
    s = put(s, { out: s.out.concat([[id, s.round, s.alive.length]]), alive: without(s.alive, id), fin: s.fin.filter(function (f) { return f[0] !== id; }) }); if (s.phase === 'result') s.ranks = ranking(s); return s;
  }
  function settle(s, now, prog) { /* after somebody left */
    if (!riding(s)) return s; if (s.alive.length < 2 && many(s)) return crown(s);
    if (s.phase === 'result' || last(s) || s.alive.length > s.places) return s;
    return s.phase === 'race' ? close(s, now, prog) : begin(s, s.round, now);
  }
  function waits(s, still) { return !!still && s.alive.some(function (id) { return has(still, id) && !finished(s, id); }); } /* whoever is still on the way may finish, also when the time is up or all places are taken */
  function step(s, now) { return s && s.phase === 'count' && now >= s.startAt ? Object.assign({}, s, { phase: 'race' }) : s; } /* every phone does this by its own clock, without a message */

  function reduce(s, e) {
    var now = e.now || 0, n, ids;
    if (!s) s = lobby();
    switch (e.t) {
      case 'claim': return s.host || !e.id || has(s.ban, e.id) ? s : put(s, { host: e.id });
      case 'unclaim': return s.host && (!e.id || e.id === s.host) ? put(s, { host: null, paused: false, next: s.paused && s.phase === 'result' ? now + T.result : s.next }) : s;
      case 'ready': if (s.phase !== 'lobby' && s.phase !== 'podium' || !ID.test(e.id) || has(s.ban, e.id) || has(s.ready, e.id) === !!e.on || e.on && s.ready.length >= MAX) return s;
        return put(s, { ready: e.on ? s.ready.concat([e.id]) : without(s.ready, e.id) });
      case 'start': /* people: [{id, name, color}] of everybody who rides */
        ids = {}; n = []; (e.people || []).forEach(function (p) { if (n.length < MAX && ID.test(p.id) && !ids[p.id]) { ids[p.id] = [cleanName(p.name), cleanColor(p.color)]; n.push(p.id); } });
        if (s.phase !== 'lobby' && s.phase !== 'podium' || !n.length) return s;
        return begin(Object.assign(lobby(s), { cup: String(e.cup), alive: n, names: ids, ban: [] }), 0, now);
      case 'fin':
        if (s.phase !== 'race' || e.cup !== s.cup || e.round !== s.round || !has(s.alive, e.id) || finished(s, e.id)) return s;
        if (typeof e.ms !== 'number' || !(e.ms >= T.min && e.ms <= T.limit + T.over)) return s; n = now - s.startAt; if (e.ms > n + 1500 || e.ms < n - T.late) return s;
        ids = s.fin.concat([[e.id, Math.round(e.ms)]]); ids = ids.map(function (f, i) { return [f, i]; }).sort(function (a, b) { return a[0][1] - b[0][1] || a[1] - b[1]; }).map(function (q) { return q[0]; });
        n = put(s, { fin: ids }); if (ids.length === s.places || ids.length === s.alive.length) n.next = now + T.grace; return n; /* the last place is taken: a moment longer for better times on their way */
      case 'pause': if (!riding(s) || !!e.on === s.paused) return s;
        return put(s, { paused: !!e.on, next: s.phase !== 'result' ? s.next : e.on ? now + T.pause : now + 5000 });
      case 'stop': return s.phase === 'lobby' ? s : lobby(s);
      case 'kick': if (!ID.test(e.id) || has(s.ban, e.id) || e.id === s.host) return s;
        n = drop(put(s, { ban: s.ban.concat([e.id]).slice(-MAX) }), e.id); return settle(n, now, e.prog);
      case 'tick':
        n = s = step(s, now); ids = e.gone || [];
        if (s.host && has(ids, s.host)) n = reduce(n, { t: 'unclaim', now: now });
        if ((n.phase === 'lobby' || n.phase === 'podium') && e.here) { /* here: everybody in the room, able: those who know how to ride. A moment of patience, so that somebody who comes in or changes his mind can still stop it */
          ids = n.ready.filter(function (id) { return has(e.able, id); }); if (ids.length !== n.ready.length) n = put(n, { ready: ids });
          if (ids.length < enough(e.here.length)) return n.next ? put(n, { next: 0 }) : n;
          return !n.next ? put(n, { next: now + T.ready }) : now >= n.next ? reduce(n, { t: 'start', cup: e.cup, people: e.people, now: now }) : n;
        }
        if (riding(n)) { ids.forEach(function (id) { n = drop(n, id); }); if (n.alive.length !== s.alive.length) n = settle(n, now, e.prog); }
        if (n.phase === 'load') { if (now >= n.next || now >= n.next - T.load + T.loadMin && e.ready) n = put(n, { phase: 'count', startAt: now + T.count, endAt: now + T.count + T.limit, next: 0 }); }
        else if (n.phase === 'race') { if ((n.fin.length >= n.places ? now >= n.next : now >= n.endAt + T.grace) && (now >= n.endAt + T.over || !waits(n, e.still))) n = close(n, now, e.prog); }
        else if (n.phase === 'result' && now >= n.next) n = begin(put(n, { paused: false }), n.round + 1, now);
        return n;
    }
    return s;
  }

  /* ---------- what comes in from outside is never trusted ---------- */
  function cleanName(q) { q = String(q == null ? '' : q).normalize('NFC').replace(/[^\p{L}\p{M}\p{N} .'’\-]/gu, '').replace(/\s+/g, ' ').trim(); return Array.from(q).slice(0, 12).join('').trim() || '?'; }
  function cleanColor(c) { c = Math.floor(+c); return c >= 0 && c < COLORS.length ? c : 0; }
  function clean(s, now) { /* the same state with nothing in it that does not belong there, or null */
    try {
      var num = function (x, lo, hi) { if (typeof x !== 'number' || !(x >= lo && x <= hi)) throw 0; return x; }, int = function (x, lo, hi) { if (Math.floor(x) !== x) throw 0; return num(x, lo, hi); };
      var id = function (x) { if (typeof x !== 'string' || !ID.test(x)) throw 0; return x; }, orNull = function (x) { return x === null ? null : id(x); };
      var list = function (a, f) { if (!Array.isArray(a) || a.length > MAX) throw 0; return a.map(f); }, time = function (x) { return x === 0 ? 0 : num(x, now - 36e5, now + 36e5); };
      var once = function (a) { if (new Set(a).size !== a.length) throw 0; return a; }, names = {}, k, o;
      if (!s || typeof s !== 'object' || PHASES.indexOf(s.phase) < 0) return null; k = Object.keys(s.names); if (k.length > MAX) return null; k.forEach(function (i) { names[id(i)] = [cleanName(s.names[i][0]), cleanColor(s.names[i][1])]; });
      var known = function (i) { if (!names[id(i)]) throw 0; return i; };
      o = { v: int(s.v, 0, 1e9), t: int(s.t, 1, 1e9), ref: id(s.ref), cup: s.cup === null ? null : typeof s.cup === 'string' && /^[a-z0-9]{1,16}$/.test(s.cup) ? s.cup : num(NaN), host: orNull(s.host), phase: s.phase, round: int(s.round, 0, 3), rounds: int(s.rounds, 0, 4), map: null, world: null,
        startAt: time(s.startAt), endAt: time(s.endAt), places: int(s.places, 0, MAX), alive: once(list(s.alive, known)), fin: list(s.fin, function (f) { return [known(f[0]), int(f[1], 0, T.limit + T.over)]; }), out: list(s.out, function (q) { return [known(q[0]), int(q[1], 0, 3), int(q[2], 1, MAX)]; }),
        ranks: once(list(s.ranks, known)), paused: s.paused === true, next: time(s.next), names: names, ready: once(list(s.ready || [], id)), ban: list(s.ban, id) };
      once(o.fin.map(function (f) { return f[0]; })); once(o.out.map(function (q) { return q[0]; }).concat(o.alive));
      if (o.phase === 'lobby') return o; var w = ROUNDS.filter(function (r) { return r.map === s.map && r.world === s.world; })[0];
      if (!w || !o.cup || !o.alive.length || !o.places || o.round >= o.rounds || o.alive.length + o.out.length !== k.length) return null; o.map = w.map; o.world = w.world;
      if ((o.phase === 'count' || o.phase === 'race') && (!o.startAt || Math.abs(o.endAt - o.startAt - T.limit) > 1)) return null; if (o.phase === 'podium' && o.ranks.length !== k.length) return null;
      return o;
    } catch (e) { return null; }
  }

  /* ---------- one phone in the cup ----------
     o: id, send(type, data), now() shared clock, mono() own clock, up() connected?, people() [{id, meta:{name,color,tut}, joinedAt}] with me in it,
        progress(id) -> {p: 0..1, age: ms, start: still on the start ramp} | null, changed(state, before), random(), memory: the state before the page was loaded again, finish: {key: cup:round, ms}
     Messages: st (the state), hb (referee: I am here, term and version), need (tell me the state), old (to a new referee: this is what you missed), fin, ready (I want to start, or not yet), claim, free, cmd (host), bye, ask + prog (progress, when no positions arrive) */
  function Brain(o) {
    var B = this, s = null, none = [], rnd = o.random || Math.random, me = o.id;
    var t0 = o.mono(), lastTick = t0, woke = -1e9, heard = t0, due = 0, seen = {}, sign = {}, prog = {}, moved = {}, askAt = -1e9, progKey = '', fins = {}, sentSt = -1e9, sentHb = -1e9, dirty = false, sentPhase = '', needAt = 0, needed = -1e9, asked = '', answer = 0, mine = null, mineAt = -1e9, wish = [], known = {}, handed = null, blank = false, odd = 0, behind = false, led = -1e9, better = null, votes = {}, doubt = {}, gave = null, gaveAt = 0;
    if (o.memory && (s = clean(o.memory, o.now()))) { woke = t0; if (o.finish && o.finish.key === key(s)) mine = o.finish.ms; progKey = key(s); } /* the page was loaded again: like a phone that slept */
    var gotPs = null, gotBan = null, ps0 = [], line0 = null, lineOf = ''; /* worked out again only when somebody comes or goes */
    function people() { var b = s ? s.ban : none, a = o.people(); if (a !== gotPs || b !== gotBan) { gotPs = a; gotBan = b; line0 = null; ps0 = a.filter(function (p) { return !has(b, p.id); }); } return ps0; }
    function line() { /* who came first is next; not the host, or a forged state could say who that is. The host becomes referee because the old one hands over to him */
      var l = people(), k = s && riding(s) ? s.cup : '', in_ = k ? s.names : {}; if (k !== lineOf) { lineOf = k; line0 = null; } /* during a cup its riders come before those who only watch */
      return line0 || (line0 = l.slice().sort(function (a, b) { return !!in_[b.id] - !!in_[a.id] || a.joinedAt - b.joinedAt || (a.id < b.id ? -1 : 1); }).map(function (p) { return p.id; }));
    }
    function before(a, b) { var l = line(), i = l.indexOf(a), j = l.indexOf(b); return i >= 0 && i < j; }
    function ref() { return !!s && s.ref === me; }
    function key(q) { return q.cup + ':' + q.round; }
    function become(n) { /* the one place where the state changes */
      if (n === s) return; var old = s; s = n; due = 0; if (key(s) !== progKey) { progKey = key(s); prog = {}; moved = {}; fins = {}; asked = ''; answer = 0; mine = null; mineAt = -1e9; } o.changed(s, old);
    }
    function tell() { if (!ref()) return; dirty = false; sentSt = sentHb = o.mono(); sentPhase = s.phase; o.send('st', s); }
    function act(n) { if (n === s) return; var loud = n.phase !== s.phase || n.host !== s.host || n.paused !== s.paused || n.ban.length !== s.ban.length || n.round !== s.round || n.cup !== s.cup || n.phase === s.phase && (n.phase === 'lobby' || n.phase === 'podium') && n.next !== s.next; become(n); dirty = true; if (loud) tell(); }
    function need(m) { if (m - needed < 1500) { needAt = m + 1500 + rnd() * 1000; return; } needed = m; needAt = 0; if (ref()) { sentHb = m; o.send('hb', { t: s.t, v: s.v }); } else o.send('need', { lost: !s }); } /* the referee says where he is, and whoever knows better answers */
    function give(to) { if (!ref() || to === me) return; become(Object.assign({}, s, { ref: to, t: s.t + 1, v: s.v + 1 })); heard = o.mono(); dirty = false; sentSt = heard; gave = s; gaveAt = heard; handed = { s: s, from: heard, at: heard, n: 0 }; o.send('st', s); }
    function lead() { /* I am the referee now */
      var n = s ? Object.assign({}, s, { ref: me, t: s.t + 1, v: s.v + 1 }) : Object.assign(lobby(), { ref: me }), f = fins; blank = !s; needAt = 0; behind = false; led = o.mono(); votes = {}; better = null; become(n);
      Object.keys(f).forEach(function (id) { become(reduce(s, f[id])); }); tell();
    }
    function awake(m) { /* true: this phone slept or had no connection. What it knows is old, so it listens first */
      var gap = m - lastTick; lastTick = m; if (gap >= 0 && gap < T.stall && o.up()) return m - woke < 1500;
      woke = m; heard = m; due = 0; doubt = {}; moved = {}; Object.keys(seen).forEach(function (id) { if (seen[id] > -1e9) seen[id] = m; }); return true;
    }
    function further(a, b) { /* a knows more about the race than b */ return a.cup !== b.cup ? a.v >= b.v : a.round !== b.round ? a.round > b.round : PHASES.indexOf(a.phase) > PHASES.indexOf(b.phase); }
    function hear(q, m) { behind = q.t > s.t || q.t === s.t && q.v > s.v; if (q.t > s.t || q.t === s.t && q.v >= s.v) { heard = m; odd = 0; } else if (++odd > 1) heard = m - T.dead; } /* the referee talks about an older state, twice: he has lost his memory */
    function rank(p) { return { id: p.id, name: p.meta && p.meta.name, color: p.meta && p.meta.color }; }

    function take(from, raw) {
      var n = clean(raw, o.now()), m = o.mono(), there = o.people().some(function (p) { return p.id === from; }), before0 = s; if (!n || from === me) return;
      if (s && has(s.ban, from)) { /* removed by me while he had become referee without my knowing: his word counts, and the host's wish is repeated */ if (n.t <= s.t || n.ref !== from || !there) return; become(Object.assign({}, s, { ban: without(s.ban, from) })); }
      if (!s) { if (!there || n.ref !== from && !has(line(), n.ref)) return; heard = m; become(step(n, o.now())); return; }
      if (from === s.ref) { hear(n, m); needAt = 0; if (n.t < s.t || n.t === s.t && n.v <= s.v || n.ref !== from && n.t === s.t) return; }
      else {
        if (n.ref !== from || !there) return; if (n.t < s.t) { if (ref()) dirty = true; return; }
        /* somebody else says he is the referee. Believed when he came before the old one, or when it is his turn because the old one is silent. A stranger who came last has to wait longest, and by then the real one has spoken */
        var ok = before(from, s.ref) || n.t === s.t && !has(line(), s.ref), turn = Math.max(0, without(line(), s.ref).indexOf(from) - 1) * T.turn;
        if (n.t > s.t && !ok) {
          ok = ref() ? m - woke < 8000 || blank && !s.cup && !s.host && m - t0 < 60000 && !!n.cup : m - heard > (has(line(), s.ref) ? T.silent - 1000 : 500) + turn;
          if (riding(s) && !s.names[from] && line().some(function (id) { return s.names[id] && id !== s.ref; })) ok = false; /* a stranger does not take over a cup while a rider is there */
          if (ok && n.host === from && s.host !== from) { /* he also says he is the host, and I have not heard of that: only when he says it again */
            var again = doubt.id === from && m - doubt.at > 700 && m - doubt.at < 15000; if (doubt.id !== from || m - doubt.at >= 15000) doubt = { id: from, at: m }; if (!again) { if (ref()) woke = Math.max(woke, m - 1000); needAt = needAt || m + 900; return; }
          }
        }
        if (!ok) { if (ref()) { if (n.t > s.t) become(Object.assign({}, s, { t: n.t + 1, v: s.v + 1 })); tell(); } return; } heard = m;
      }
      if (from !== s.ref && m - woke > 5000 && further(s, n)) better = { s: s, at: m + rnd() * 1500, k: 0 }; /* the new referee had missed something: remind him */ else if (from === s.ref) better = null;
      needAt = 0; behind = false; become(step(n, o.now())); if (s.ref === me && before0.ref !== me) { sentHb = m; o.send('hb', { t: s.t, v: s.v }); Object.keys(fins).forEach(function (id) { act(reduce(s, fins[id])); }); }
    }
    B.message = function (from, type, d, late) {
      var m = o.mono(), e; if (from === me || !ID.test(from)) return; awake(m); d = d && typeof d === 'object' ? d : {}; if (s && has(s.ban, from) && type !== 'st') return; sign[from] = m; if (late && /^(bye|cmd|hb|need|old|ask|ready|claim|free)$/.test(type)) return; /* old news that the network found again later */
      switch (type) {
        case 'st': take(from, d); break;
        case 'hb':
          if (!s) { needAt = needAt || m + rnd() * 400; break; } if (typeof d.t !== 'number' || typeof d.v !== 'number') break;
          if (from === s.ref) { hear(d, m); if (d.t > s.t || d.t === s.t && d.v > s.v) needAt = needAt || m + rnd() * 500; }
          else if (d.t >= s.t && !ref()) needAt = needAt || m + rnd() * 500; else if (ref()) { if (d.t >= s.t && before(from, me)) needAt = needAt || m; else dirty = true; }
          break;
        case 'need': needed = m; /* the answer goes to everybody, so one question is enough */ if (!s) break; if (ref()) { if (m - sentSt > 700) tell(); else dirty = true; } else if (gave && gave.t === s.t && m - gaveAt < 30000) o.send('st', s); /* who asks did not hear that I handed over, and believes only me */ else if (from === s.ref && d.lost === true) heard = m - T.dead; break; /* the referee has lost his memory (page loaded again): the next in line, at once */
        case 'fin': if (!s) break; e = { t: 'fin', id: from, cup: d.c, round: d.r, ms: d.ms, now: o.now() }; if (key(s) !== e.cup + ':' + e.round || !has(s.alive, from) || forged(from)) break; if (!fins[from]) { e = Object.assign({}, e); if (reduce(s, e) !== s) fins[from] = e; } if (ref()) act(reduce(s, e)); break;
        case 'old': /* I took over and had missed something. Two who say the same are right (one, when there are hardly any others) */
          if (!ref() || m - led > 12000) break; e = clean(d, o.now()); if (!e || !further(e, s) || !has(line(), from)) break; votes[from] = [e.cup, e.round, e.phase, e.alive.length, e.host].join();
          if (Object.keys(votes).filter(function (k) { return votes[k] === votes[from]; }).length >= (line().length > 3 ? 2 : 1)) { votes = {}; become(step(Object.assign(e, { ref: me, t: s.t + 1, v: Math.max(s.v, e.v) + 1 }), o.now())); tell(); } break;
        case 'ready': if (ref() && able(from)) act(reduce(s, { t: 'ready', id: from, on: d.on === true })); break;
        case 'claim': if (ref()) grant(from); break;
        case 'free': if (ref()) act(reduce(s, { t: 'unclaim', id: from, now: o.now() })); break;
        case 'cmd': if (ref() && from === s.host) command(d); break;
        case 'bye': seen[from] = -1e9; break;
        case 'ask': if (s && from === s.ref && Array.isArray(d.ids) && has(d.ids, me) && !answer) answer = m + rnd() * 6000; break;
        case 'prog': if (s && d.c === s.cup && d.r === s.round && typeof d.p === 'number' && d.p >= 0 && d.p <= 1) prog[from] = Math.max(prog[from] || 0, d.p); break;
      }
    };
    function able(id) { return people().some(function (p) { return p.id === id && p.meta && p.meta.tut; }); }
    function here() { return people().filter(function (p) { return p.id === me || seen[p.id] !== -1e9; }); }
    function forged(id) { var q = o.progress(id); return !!q && q.age < 1500 && q.p < .6; } /* somebody who can be seen halfway down the track has not finished */
    function grant(id) { if (!has(line(), id)) return; var n = reduce(s, { t: 'claim', id: id }); if (n === s) return; act(n); if (id !== me) give(id); }
    function command(d) {
      var now = o.now(), e = d.do === 'pause' ? { t: 'pause', on: !!d.on } : d.do === 'stop' ? { t: 'stop' } : d.do === 'kick' ? { t: 'kick', id: d.id, prog: prog } : null;
      if (!e) return; e.now = now; act(reduce(s, e));
    }
    function ask(type, d, done) { /* to the referee, again until it shows */ var w = { type: type, d: d, done: done, n: 0, at: -1e9 }; if (ref() && o.up() && o.mono() - woke > 1500) mind(w); if (type === 'cmd') wish = wish.filter(function (q) { return q.type !== 'cmd' || q.d.do === 'kick' && d.do === 'kick' || d.do === 'kick' && q.d.do !== 'kick'; }); else wish = wish.filter(function (q) { return q.type === 'cmd' || (q.type === 'ready') !== (type === 'ready'); }); wish.push(w); }
    function mind(w) { w.type === 'cmd' ? command(w.d) : w.type === 'claim' ? grant(me) : w.type === 'ready' ? act(reduce(s, { t: 'ready', id: me, on: w.d.on })) : act(reduce(s, { t: 'unclaim', id: me, now: o.now() })); }

    B.tick = function () {
      var m = o.mono(), now = o.now(), sleepy = awake(m), ps = people(), l, k, e, n, wait; if (!o.up()) { if (s) become(step(s, now)); return; }
      ps.forEach(function (p) { if (seen[p.id] !== -1e9 || !known[p.id]) seen[p.id] = m; }); var fresh = ps.some(function (p) { return !known[p.id] && p.id !== me; }); known = {}; o.people().forEach(function (p) { known[p.id] = 1; }); /* said goodbye: gone, until he really comes in again */
      if (needAt && m >= needAt) need(m);
      if (!s) { l = line(); k = l.indexOf(me); if (k < 0) return; if (l.length < 2 ? m - t0 > 600 : m - t0 > 2500 + k * T.turn) lead(); else if (!needAt) needAt = Math.max(m, needed) + 600 + rnd() * 1500; return; }
      become(step(s, now)); if (riding(s)) s.alive.concat(s.host || []).forEach(function (id) { if (seen[id] === undefined) seen[id] = m; }); else if (s.host && seen[s.host] === undefined) seen[s.host] = m;
      if (s.phase === 'race' || s.phase === 'count') s.alive.forEach(function (id) { var q = o.progress(id); if (q && q.age < Math.max(0, now - s.startAt)) prog[id] = Math.max(prog[id] || 0, q.p); });
      if (s.phase === 'race') s.alive.forEach(function (id) { var p = prog[id] || 0, w = moved[id]; if (!w || p > w.p + .002) moved[id] = { p: p, at: m }; }); /* who still gets ahead; standing around or falling in the same place does not count */
      if (mine && s.phase === 'race' && !finished(s, me) && has(s.alive, me)) { if (ref()) act(reduce(s, { t: 'fin', id: me, cup: s.cup, round: s.round, ms: mine, now: now })); else if (m - mineAt > T.again) { mineAt = m; o.send('fin', { c: s.cup, r: s.round, ms: mine }); } }
      if (better && m >= better.at) { if (!further(better.s, s) || ref()) better = null; else { o.send('old', better.s); better.at = m + 2500; if (++better.k > 3) better = null; } }
      if (answer && m >= answer) { answer = 0; if (s.phase === 'race' && prog[me]) o.send('prog', { c: s.cup, r: s.round, p: prog[me] }); }
      wish = wish.filter(function (w) { /* granted for 10 seconds: then it is safe. Two referees for a moment could still forget it */
        if (w.done(s)) { w.since = w.since || m; return m - w.since < 10000; } w.since = 0; if (w.n > 12) return false; if (sleepy || m - w.at < 1500) return true;
        w.at = m; w.n++; if (ref()) mind(w); else o.send(w.type, w.d); return true;
      });
      if (handed) { if (s.ref !== handed.s.ref || heard > handed.from || handed.n > 3) handed = null; else if (m - handed.at > 800) { handed.at = m; handed.n++; o.send('st', handed.s); } } /* the new referee has not answered: he may not know yet */
      if (sleepy) { if (ref() && m - sentHb > 1000) { sentHb = m; o.send('hb', { t: s.t, v: s.v }); } else if (!ref()) need(m); return; }

      e = { t: 'tick', now: now, prog: prog, gone: Object.keys(seen).filter(function (id) { return id !== me && m - seen[id] > T.gone; }) };
      if (s.phase === 'lobby' || s.phase === 'podium') { l = here(); e.here = l.map(function (p) { return p.id; }); l = l.filter(function (p) { return p.meta && p.meta.tut; }); e.able = l.map(function (p) { return p.id; }); e.people = l.map(rank); e.cup = 'c' + Math.floor(rnd() * 1e9).toString(36); }
      if (s.phase === 'race') e.still = s.alive.filter(function (id) { return moved[id] && m - moved[id].at < T.still; });
      if (s.phase === 'load') e.ready = s.alive.every(function (id) { var q = o.progress(id); return m - (seen[id] || 0) > 1000 && id !== me || q && q.start && q.age < now - (s.next - T.load); });
      n = reduce(s, e);
      if (ref()) {
        act(n); if (fresh) dirty = true;
        if (s.phase === 'race' && (now > s.endAt - T.ask || s.fin.length >= s.places) && (asked !== key(s) || m - askAt > T.ask)) { asked = key(s); askAt = m; k = s.alive.filter(function (id) { var q = o.progress(id); return id !== me && !finished(s, id) && (!q || q.age > 4000); }); if (k.length) o.send('ask', { ids: k }); }
        if (dirty && m - sentSt > T.gap) tell(); else if (m - sentHb > T.beat) { sentHb = m; o.send('hb', { t: s.t, v: s.v }); } return;
      }
      if (n === s) due = 0; else due = due || m;
      l = without(line(), s.ref); k = l.indexOf(me); if (k < 0) return; wait = k * T.turn + (behind ? 4000 : 0); /* whoever knows that he missed something lets the others go first */ var quiet = m - heard;
      if (quiet > T.dead + wait || due && quiet > T.silent && m - due > T.silent + wait || !has(line(), s.ref) && m - (seen[s.ref] || -1e9) > 1500 + wait) lead();
    };
    B.state = function () { return s; };
    B.referee = ref;
    B.progress = function (id) { return prog[id] || 0; };
    B.fins = function () { return fins; };
    B.gone = function (id) { return seen[id] === -1e9; };
    B.finish = function (ms) { if (!s || mine || !riding(s) || !has(s.alive, me)) return; mine = Math.max(1, Math.round(ms)); mineAt = -1e9; B.tick(); };
    B.finishTime = function () { return mine; };
    B.claim = function () { if (!s || s.host && s.host !== me) return false; if (s.host !== me) ask('claim', {}, function (q) { return !!q.host; }); return true; };
    B.free = function () { if (s && s.host === me) ask('free', {}, function (q) { return q.host !== me; }); };
    B.ready = function (on) { on = !!on; if (!s || riding(s) || on && !able(me)) return false; ask('ready', { on: on }, function (q) { return riding(q) || has(q.ready, me) === on; }); return true; };
    B.isReady = function (id) { if (!s || riding(s)) return false; var w = id === me && wish.filter(function (q) { return q.type === 'ready'; })[0]; return w ? w.d.on : has(s.ready, id); }; /* my own press shows at once */
    B.count = function () { var l = here(); return { here: l.length, ready: l.filter(function (p) { return B.isReady(p.id); }).length, need: enough(l.length), left: s && !riding(s) && s.next ? Math.max(0, s.next - o.now()) : -1 }; };
    B.command = function (d) { /* host only */
      if (!s || s.host !== me) return false;
      ask('cmd', d, d.do === 'pause' ? function (q) { return q.paused === !!d.on || !riding(q); } : d.do === 'stop' ? function (q) { return q.phase === 'lobby'; } : function (q) { return has(q.ban, d.id) || q.host !== me; }); return true;
    };
    B.sleep = function () { /* the phone goes into a pocket: whoever is awake becomes referee, without a gap */
      if (!ref()) return; var m = o.mono(), l = without(line(), me), w, c = l.filter(function (id) { return s.names[id]; }); if (c.length) l = c; /* rather a rider than a stranger */ w = l.filter(function (id) { var q = o.progress(id); return m - (sign[id] || -1e9) < 5000 || q && q.age < 3000; }); if (l.length) give(w[0] || l[0]);
    };
    B.leave = function () { B.sleep(); o.send('bye', {}); };
    B.id = me;
  }

  var api = { ROUNDS: ROUNDS, COLORS: COLORS, MAX: MAX, T: T, places: places, enough: enough, tracks: tracks, lobby: lobby, reduce: reduce, step: step, order: order, clean: clean, cleanName: cleanName, cleanColor: cleanColor, Brain: Brain };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (typeof window !== 'undefined') window.RaceRules = api;
})();
