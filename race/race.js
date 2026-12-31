/* The family race on this phone: ties the rules (rules.js), the connection (net.js), the picture (view.js) and the game together. The screens (ui.js, show.js) only talk to Race.
   Fair start: everybody waits on exactly the same spot of the first ramp and is let go at the same moment of the shared clock. The time counts from that moment, not from
   when a phone was ready: who loads slowly starts later and gains nothing. So that 18 riders do not stand inside each other, everybody is only SHOWN to the others a little to the
   side; that fades away in the first seconds of the ride. Nobody has a longer or a higher way. */
(function () {
  'use strict';
  var RR = window.RaceRules, TOPIC = 'skysurf-friends-2', STORE = 'skysurf_race', KINDS = ['clap', 'fire', 'heart', 'wow'], FADE = 2600, COAST = 1400;
  var on = {}, me = null, B = null, people = [], net = 'closed', joined = false, engaged = false, prev = null, waiting = null, wired = false, timer = 0, raf = 0;
  var have = { map: '', world: '' }, loading = false, tries = 0, tryAt = 0, fin0 = 500;       /* the track that stands */
  var ride = null, watching = null, lastSave = 0, comeback = null, cheers = {}, cheered = -1e9, tab = null, tabAt = 0, viewOn = '', wasOnline = {};

  function emit(ev, d) { (on[ev] || []).slice().forEach(function (f) { try { f(d); } catch (e) { console.error(e); } }); }
  function G() { return window.__g; }
  function get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function put(k, v) { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (e) {} }
  function now() { return RaceNet.now(); }
  function state() { return B ? B.state() : null; }
  function keyOf(s) { return s.cup + ':' + s.round; }
  function has(a, id) { return a.indexOf(id) >= 0; }
  function busy(s) { return !!s && s.phase !== 'lobby' && s.phase !== 'podium'; }
  function view(f, a) { var V = window.RaceView; if (V && V[f]) try { return V[f](a); } catch (e) { console.error(e); } }
  function newId() { var s = '', c = 'abcdefghijklmnopqrstuvwxyz0123456789', a = new Uint8Array(8); crypto.getRandomValues(a); a.forEach(function (x) { s += c[x % 36]; }); return s; }

  /* ---------- what this phone remembers: a page that is loaded again comes back into the same cup ---------- */
  function saved(store) { try { var o = JSON.parse(store.getItem(STORE) || 'null'); return o && /^[a-z0-9]{8}$/.test(o.id) && Date.now() - o.at < 6e5 && o.at < Date.now() + 1000 ? o : null; } catch (e) { return null; } }
  function save(gone) {
    if (!me) return; lastSave = Date.now(); var s = state(), G0 = G(), o = { id: me.id, name: me.name, color: me.color, tut: me.tut, at: lastSave, prev: prev };
    if (s) { o.state = s; if (B.finishTime()) o.finish = { key: keyOf(s), ms: B.finishTime() }; if (ride && ride.state === 'go' && G0) o.ride = { key: ride.key, cp: G0.state().cpIdx }; }
    try { sessionStorage.setItem(STORE, JSON.stringify(o)); } catch (e) {} put(STORE, JSON.stringify({ id: me.id, at: gone ? 0 : lastSave, name: me.name })); /* closed by mistake and opened again: the same rider */
  }
  function forget(why) { try { sessionStorage.removeItem(STORE); } catch (e) {} put(STORE, why === 'kicked' && me ? JSON.stringify({ id: me.id, at: Date.now() - 6000, name: me.name }) : null); } /* taken out by the host: he stays the same person, so he cannot simply walk in again during this cup */

  /* ---------- in and out ---------- */
  function join(o) {
    o = o || {}; var name = RR.cleanName(o.name), color = RR.cleanColor(o.color);
    if (me) { me.name = name; me.color = color; RaceNet.setMeta(meta()); save(); emit('people', list()); return waiting ? waiting.p : Promise.resolve(self()); }
    var old = saved(sessionStorage), was = !old && saved(localStorage); if (was && Date.now() - was.at < 5000) was = null; /* another window of this browser is riding with it right now */
    comeback = old; var kids = window.KidsTutorial && KidsTutorial.done && KidsTutorial.done();
    me = { id: (old || was || {}).id || newId(), name: name, color: color, tut: !!(kids || old && old.tut) }; prev = old && old.prev || prev || { map: get('skysurf_map') || (window.__mapInfo ? __mapInfo().id : 'sunset'), world: get('skysurf_theme') || 'skysurf', ghost: get('skysurf_ghost') };
    people = []; net = 'connecting'; joined = false; ride = watching = null; tries = 0;
    var w = waiting = {}; w.p = new Promise(function (ok, no) { w.ok = ok; w.no = no; w.t = setTimeout(function () { quit('offline'); }, 20000); });
    wire(); try { RaceNet.open({ topic: Race.TOPIC, id: me.id, meta: meta() }); } catch (e) { quit('offline'); return w.p; }
    B = new RR.Brain({ id: me.id, now: now, mono: Date.now, up: function () { return net === 'joined'; }, send: function (t, d) { RaceNet.send(t, d); }, people: function () { return people; }, progress: progress, changed: changed, memory: old && old.state, finish: old && old.finish });
    save(); clearInterval(timer); timer = setInterval(beat, 200); cancelAnimationFrame(raf); raf = requestAnimationFrame(frame); return w.p;
  }
  function meta() { return { name: me.name, color: me.color, tut: me.tut, who: window.__who || '' }; }
  addEventListener('skysurf:who', function () { if (!me) return; RaceNet.setMeta(meta()); people = people.map(function (p) { return p.id === me.id ? { id: p.id, meta: meta(), joinedAt: p.joinedAt } : p; }); emit('people', list()); }); /* another character was picked */
  function wire() {
    if (wired) return; wired = true;
    RaceNet.on('status', function (s) { if (!me) return; net = s; emit('net', { status: s }); if (s === 'joined' && !joined) { joined = true; if (waiting) { clearTimeout(waiting.t); var w = waiting; waiting = null; w.ok(self()); } if (state()) { RaceNet.setReferee(state().ref); emit('state', state()); } } });
    RaceNet.on('people', function (l) {
      if (!me) return; people = (l || []).filter(function (p) { return p && /^[a-z0-9]{8}$/.test(p.id); }).map(function (p) { return { id: p.id, meta: p.meta && typeof p.meta === 'object' ? p.meta : {}, joinedAt: +p.joinedAt || 0 }; });
      if (!people.some(function (p) { return p.id === me.id; })) people.push({ id: me.id, meta: meta(), joinedAt: now() });
      if (window.Skater && Skater.meet) people.forEach(function (p) { if (p.id !== me.id) Skater.meet(whoOf(p.meta)); }); /* their characters are fetched in the lobby, not in the race */
      people.sort(function (a, b) { return a.joinedAt - b.joinedAt || (a.id < b.id ? -1 : 1); }); var s = state(), n = people.map(function (p) { return p.id; }).indexOf(me.id); if (n >= RR.MAX && !(s && s.names[me.id])) return quit('full'); emit('people', list());
    });
    RaceNet.on('msg', function (m) { if (!me || !m) return; if (m.type === 'cheer') cheerIn(m); else B.message(m.from, m.type, m.data, m.late); });
    addEventListener('visibilitychange', function () { if (!me) return; if (document.hidden) { save(); B.sleep(); } else beat(); }, true);
    addEventListener('pagehide', function () { if (me) { save(); B.sleep(); } });
    addEventListener('skysurf:finish', arrived);
  }
  function quit(why) { /* leaves the room; the player's own track, world and ghost come back */
    if (!me) return Promise.resolve(); var w = waiting; waiting = null; if (w) clearTimeout(w.t); try { if (why !== 'offline') B.leave(); } catch (e) {} clearInterval(timer); cancelAnimationFrame(raf);
    var p = prev, was = engaged, moved = loading || !!have.map && (have.map !== p.map || have.world !== p.world); setTimeout(function () { if (!me) try { RaceNet.close(); } catch (e) {} }, 250); /* the goodbye still has to get out */
    forget(why); B = me = prev = ride = watching = tab = null; people = []; joined = engaged = false; net = 'closed'; disengage(was, p); emit('left', { why: why }); if (w) w.no(new Error(why));
    return was && moved && window.__changeMap ? __changeMap(p.map, { theme: p.world }).then(function () { have = { map: '', world: '' }; own(p); }) : Promise.resolve();
  }
  function own(p) { put('skysurf_map', p.map); put('skysurf_theme', p.world); put('skysurf_ghost', p.ghost); } /* always kept as the player had it, also in the middle of a cup: the next start of the game opens his own track */
  function engage() {
    if (!engaged) { engaged = true; document.documentElement.classList.add('race'); } if (!window.__race) window.__race = { esc: function () { emit('esc', {}); }, family: true };
    if (window.Ghost && Ghost.enabled()) { Ghost.setEnabled(false); put('skysurf_ghost', prev.ghost); }
    if (!ride || ride.state !== 'go') window.__freeze = true; if (G() && !G().playing() && !loading) G().start();
  }
  function disengage(was, p) {
    if (!was) return; view('off'); viewOn = ''; window.__race = null; window.__freeze = false; document.documentElement.classList.remove('race');
    if (window.Ghost && p.ghost !== '0') Ghost.setEnabled(true); put('skysurf_ghost', p.ghost); var g = G(); if (g) { g.restartRun(); if (g.playing()) g.pause(); }
  }

  /* ---------- the track ---------- */
  function here(s) { return !loading && have.map === s.map && have.world === s.world && window.__mapInfo && __mapInfo().id === s.map; }
  function track(s) {
    if (loading || here(s) || !window.__changeMap || tries && Date.now() - tryAt < Math.min(15000, 2000 * tries)) return;
    var map = s.map, world = s.world, r = RR.ROUNDS.filter(function (q) { return q.map === map; })[0], T = window.T; loading = true; tries++; tryAt = Date.now(); ride = null; window.__freeze = true;
    __changeMap(map, { theme: world, cover: true, title: T && r ? T(r.name) : 'SKYSURF', sub: '' }).then(function () {
      loading = false; if (!me) return; own(prev); if (window.__mapInfo && __mapInfo().id === map) { have = { map: map, world: world }; tries = 0; fin0 = G().state().FINISH0 || fin0; viewOn = ''; } beat();
    });
  }

  /* ---------- the ride ---------- */
  function spots(n) { /* where the others see rider number n while he waits: beside the real spot, never on it */ var row = [[1, .16], [1, -.13], [0, .3], [2, .02], [0, -.22], [1, .42], [2, .28], [-1, .12], [-1, -.16], [2, -.24], [0, .52], [-1, .38], [3, .14], [3, -.12], [2, .52], [1, .62], [3, .4], [-1, .6], [4, 0], [4, .26], [4, -.24], [3, .64], [5, .1], [4, .5]]; return row[n % row.length]; }
  function setOut(s) { /* on the start ramp, held until the start */
    var g = G(), a = Object.keys(s.names).sort(), q = spots(a.indexOf(me.id)), st, i, o = { x: 0, y: 0, z: 0 }; g.restartRun(); st = g.state(); i = st.curIdx; var base = g.pos.clone(), P = g.path, f = P[i], n = P[Math.max(0, Math.min(P.length - 1, i + (q[0] < 0 ? -1 : 1)))];
    /* along the track: towards the next point of it. Across: along the ramp, away from the middle of the track; its slope is measured by asking the game for the same spot a little higher up */
    var side = (base.x - f.p[0]) * f.r[0] + (base.z - f.p[2]) * f.r[2] < 0 ? -1 : 1, ang = g.ANG || .8, W = g.W || 600, k = Math.abs(q[0]) * .62;
    o.x = (n.p[0] - f.p[0]) * k + f.r[0] * side * Math.cos(ang) * W * q[1]; o.y = (n.p[1] - f.p[1]) * k + Math.sin(ang) * W * q[1]; o.z = (n.p[2] - f.p[2]) * k + f.r[2] * side * Math.cos(ang) * W * q[1];
    ride = { key: keyOf(s), state: 'hold', yaw: st.yaw, off: o, lag: 0, start: s.startAt }; window.__freeze = true; if (watching) { watching = null; view('follow', null); }
    if (B.finishTime()) { ride.state = 'over'; } /* had finished before the page was loaded again */
  }
  function go(s, t) {
    var g = G(), late = Math.max(0, t - s.startAt), c = comeback && comeback.ride && comeback.ride.key === ride.key ? comeback.ride.cp : -1, b; comeback = null; g.restartRun();
    ride.state = 'go'; ride.p0 = performance.now() - late; ride.d0 = Date.now() - late; ride.lag = late; ride.start = s.startAt; window.__freeze = false;
    if (c >= 0 && g.backTo && (b = g.backTo[c])) g.spawnAt(b.i, b.s, b.o); /* the page was loaded again in the middle: on from the last checkpoint */
    else if (late < 300) for (var n = Math.floor(late * .128); n > 0; n--) g.tick(1 / 128); /* a picture came a little late: not his fault */
    emit('go', { late: late });
  }
  function elapsed() { var p = performance.now() - ride.p0, d = Date.now() - ride.d0; return d - p > 1000 ? d : p; } /* some phones stop the first clock while they sleep */
  function arrived(e) {
    if (!me || !ride || ride.state !== 'go') return; var s = state(), el = elapsed(), ms = e.detail.t * 1000 + ride.lag; ms = Math.max(el - 110, Math.min(el, ms)); ride.state = 'done'; ride.done = performance.now(); ride.ms = Math.round(ms);
    if (s && keyOf(s) === ride.key && s.phase === 'race') B.finish(ride.ms); emit('finish', { ms: ride.ms }); save();
  }
  function rides() { return !!ride && (ride.state === 'hold' || ride.state === 'go' || ride.state === 'done' && performance.now() - ride.done < COAST); }
  function progress(id) {
    var q, s = state(); if (id === me.id) { if (!ride || !s || ride.key !== keyOf(s) || !G()) return null; var c = G().state().curIdx; return { p: ride.state === 'done' || ride.state === 'over' ? 1 : Math.min(1, c / fin0), age: 0, start: ride.state === 'hold' }; }
    q = RaceNet.sample(id); if (!q || !isFinite(q.i)) return null; var z = RaceNet.latest(id), i = z && isFinite(z.i) ? z.i : q.i; return { p: Math.max(0, Math.min(1, i / fin0)), age: q.age, start: i < 20 }; /* the picture runs a little behind; the places take the newest that is known */
  }

  /* ---------- watching ---------- */
  function table() {
    var s = state(); if (!s || !s.cup) return []; if (tab && Date.now() - tabAt < 150 && tab.of === s) return tab; var fin = {}, F = B.fins(), l, live = s.phase === 'race' || s.phase === 'count' || s.phase === 'load', q = s;
    s.fin.forEach(function (f) { fin[f[0]] = f[1]; });
    if (live) { Object.keys(F).forEach(function (id) { if (!fin[id] && has(s.alive, id)) fin[id] = Math.round(F[id].ms); }); if (B.finishTime() && has(s.alive, me.id)) fin[me.id] = fin[me.id] || B.finishTime(); q = { alive: s.alive, fin: s.alive.filter(function (id) { return fin[id]; }).map(function (id) { return [id, fin[id]]; }).sort(function (a, b) { return a[1] - b[1]; }) }; }
    var prog = {}; s.alive.forEach(function (id) { var p = id === me.id && progress(id); prog[id] = Math.max(B.progress(id), p ? p.p : 0); });
    l = (live ? RR.order(q, prog) : s.alive).concat(s.out.slice().sort(function (a, b) { return a[2] - b[2]; }).map(function (o) { return o[0]; }));
    tab = l.map(function (id, i) { return { id: id, place: i + 1, progress: fin[id] ? 1 : prog[id] || 0, fin: fin[id] || 0, alive: has(s.alive, id) }; }); tab.of = s; tabAt = Date.now(); return tab;
  }
  function visible(id, ms) { var q = RaceNet.sample(id); return !!q && q.age < ms; }
  function choices() { var t = table().filter(function (r) { return r.alive && r.id !== me.id && visible(r.id, 3000); }), f = t.filter(function (r) { return !r.fin; }); return f.length ? f : t; }
  function watch(to) {
    if (!me || !busy(state()) || rides()) return watching; var l = choices().map(function (r) { return r.id; }), i = l.indexOf(watching);
    if (to === 1 || to === -1) to = l.length ? l[((i < 0 ? to > 0 ? -1 : 0 : i) + to + l.length) % l.length] : null; else if (to != null && !has(l, to)) return watching;
    if (to !== watching) { watching = to || null; view('follow', watching); emit('watch', { id: watching }); } return watching;
  }
  function follow() { /* whoever is not riding watches: first the leader, and somebody else when that one has arrived or is gone */
    if (rides()) return; var r = watching && table().filter(function (q) { return q.id === watching; })[0]; if (r && r.alive && visible(watching, r.fin ? 1200 : 3000)) return; var l = choices(); if (l.length && l[0].id !== watching) watch(l[0].id);
  }
  function riders() { /* for the picture: everybody of this round who can be seen */
    var s = state(), l = []; if (!s || !busy(s)) return l; s.alive.concat(s.phase === 'result' ? s.out.filter(function (o) { return o[1] === s.round; }).map(function (o) { return o[0]; }) : []).forEach(function (id) { if (id === me.id) return; var q = RaceNet.sample(id), n = s.names[id], pp = person(id); if (q && q.age < 3000) l.push({ id: id, who: whoOf(pp && pp.meta), name: n[0], color: n[1], x: q.x, y: q.y, z: q.z, w: q.w, v: q.v, alive: true }); }); return l;
  }

  /* ---------- all the time ---------- */
  function changed(s, old) {
    if (!me) return; if (has(s.ban, me.id)) { setTimeout(function () { quit('kicked'); }, 0); return; }
    RaceNet.setReferee(s.ref); if (old) s.ban.forEach(function (id) { if (!has(old.ban, id) && RaceNet.block) RaceNet.block(id, true); }); if (old) old.ban.forEach(function (id) { if (!has(s.ban, id) && RaceNet.block) RaceNet.block(id, false); }); tab = null;
    if (!old || s.phase !== old.phase || keyOf(s) !== keyOf(old)) { save(); if (s.phase === 'load') { tries = 0; watching = null; view('follow', null); } }
    emit('state', s);
  }
  function beat() { /* 5 times a second, slower in a pocket */
    if (!me) return; B.tick(); if (!me) return; var s = state(), t = Date.now(); if (t - lastSave > 2000) save(); if (!s) return;
    var l = people.length + ':' + people.map(function (p) { return p.id + (RaceNet.direct(p.id) ? 1 : 0); }).join(); if (l !== wasOnline.l) { wasOnline.l = l; emit('people', list()); }
    if (me.tut && window.__race && __race.kids && busy(s) && s.phase !== 'result' && s.names[me.id] && window.KidsTutorial && KidsTutorial.live && KidsTutorial.live()) track(s); /* he only practises again: the start of the race ends that, the new track sends the tutorial away */
    if (!me.tut || window.__race && __race.kids) return; /* in the tutorial: nothing here touches the game */ if (busy(s)) engage(); if (!engaged) return;
    if (!busy(s)) { if (viewOn) { view('off'); viewOn = ''; } ride = null; watching = null; window.__freeze = true; return; }
    if (!window.__race) engage(); if (s.phase !== 'result') track(s); if (!here(s)) return;
    var k = keyOf(s); if (viewOn !== k) { viewOn = k; view('on', { color: me.color, name: me.name, id: me.id, riders: riders }); if (watching) view('follow', watching); }
    if (has(s.alive, me.id) && s.phase !== 'result' && (!ride || ride.key !== k)) setOut(s);
    if (s.phase === 'result' || !has(s.alive, me.id) && ride) { if (ride && ride.state !== 'over') { if (ride.state === 'go' || ride.state === 'hold') ride.end = ride.end || performance.now(); if (!ride.end || performance.now() - ride.end > COAST) ride.state = 'over'; } }
    if (!ride || ride.state === 'over' || ride.state === 'done' && !rides()) window.__freeze = true; follow();
  }
  function frame() {
    raf = requestAnimationFrame(frame); if (!me || !ride) return; var s = state(), g = G(), t = now(), k; if (!s || !g || loading || ride.key !== keyOf(s)) return;
    if (s.phase === 'count' && t >= s.startAt) { B.tick(); s = state(); }
    if (ride.state === 'hold') { if (g.state().yaw !== ride.yaw) g.setYaw(ride.yaw); /* fingers that move too early turn nobody, and it does not add up either */ if (s.phase === 'race' && t >= s.startAt) go(s, t); }
    if (ride.state === 'go' && Math.abs(s.startAt - ride.start) > 40 && s.phase !== 'result') { /* two referees for a moment, and the other one's start counts */
      if (s.startAt > t) { setOut(s); return; } ride.p0 += s.startAt - ride.start; ride.d0 += s.startAt - ride.start; ride.start = s.startAt;
    }
    if (ride.state === 'go') ride.lag = Math.max(0, elapsed() - g.state().runTime * 1000);
    if (!rides()) return; k = ride.state === 'hold' ? 1 : 1 - Math.min(1, elapsed() / FADE); k = k * k * (3 - 2 * k); var o = ride.off, p = g.pos, v = g.vel;
    RaceNet.setPos({ x: p.x + o.x * k, y: p.y + o.y * k, z: p.z + o.z * k, w: g.state().yaw, v: ride.state === 'hold' ? 0 : Math.hypot(v.x, v.z), i: g.state().curIdx });
  }

  /* ---------- for the screens ---------- */
  function whoOf(m) { return m && typeof m.who === 'string' && /^[abc]$/.test(m.who) ? m.who : ''; } /* the character somebody rides as (characters.js) */
  function person(id) { return people.filter(function (p) { return p.id === id; })[0]; }
  function list() {
    var s = state(), l = people.filter(function (p) { return !s || !has(s.ban, p.id); }).map(function (p) { return { id: p.id, name: RR.cleanName(p.meta.name), color: RR.cleanColor(p.meta.color), tut: p.id === me.id ? me.tut : !!p.meta.tut, who: whoOf(p.meta), ready: !!B && B.isReady(p.id), online: !(B && B.gone(p.id)), direct: p.id === me.id || !!RaceNet.direct(p.id) }; });
    if (s && s.cup) Object.keys(s.names).forEach(function (id) { if (!person(id) && !has(s.ban, id)) l.push({ id: id, name: s.names[id][0], color: s.names[id][1], tut: true, online: false, direct: false }); }); return l;
  }
  function self() {
    if (!me) return null; var s = state(), role = !s || s.phase === 'lobby' ? 'racer' : !s.names[me.id] ? 'late' : has(s.alive, me.id) ? 'racer' : 'out';
    return { id: me.id, name: me.name, color: me.color, role: role, tut: me.tut, ready: !!B && B.isReady(me.id), referee: !!B && B.referee(), host: !!s && s.host === me.id, riding: rides() && ride.state !== 'done', finished: !!B && B.finishTime() || 0 };
  }
  function cheer(kind, n, to) {
    if (!me || !has(KINDS, kind)) return false; var t = performance.now(); if (t - cheered < 700) return false; cheered = t; n = Math.max(1, Math.min(20, n | 0 || 1)); to = to || watching || null; RaceNet.send('cheer', { k: kind, n: n, to: to }, { lossy: true }); emit('cheer', { from: me.id, kind: kind, n: n, to: to }); return true;
  }
  function cheerIn(m) { var d = m.data, t = performance.now(); if (!d || !has(KINDS, d.k) || !person(m.from) || t - (cheers[m.from] || -1e9) < 500) return; cheers[m.from] = t; emit('cheer', { from: m.from, kind: d.k, n: Math.max(1, Math.min(20, d.n | 0 || 1)), to: typeof d.to === 'string' && /^[a-z0-9]{8}$/.test(d.to) ? d.to : null }); }

  var Race = window.Race = {
    TOPIC: TOPIC, join: join, leave: function () { return quit('self'); }, on: function (ev, f) { (on[ev] = on[ev] || []).push(f); }, off: function (ev, f) { on[ev] = (on[ev] || []).filter(function (q) { return q !== f; }); },
    state: state, me: self, people: function () { return me ? list() : []; }, table: function () { return me ? table() : []; },
    claimHost: function () { return !!B && B.claim(); }, dropHost: function () { if (B) B.free(); }, ready: function (y) { var ok = !!B && B.ready(y !== false); if (ok) emit('people', list()); return ok; }, count: function () { return B ? B.count() : { here: 0, ready: 0, need: 2, left: -1 }; }, pause: function (y) { return !!B && B.command({ do: 'pause', on: y !== false }); }, stop: function () { return !!B && B.command({ do: 'stop' }); }, kick: function (id) { return !!B && id !== me.id && B.command({ do: 'kick', id: id }); },
    cheer: cheer, watch: watch, watching: function () { return watching; }, setTut: function () { if (!me || me.tut) return; me.tut = true; RaceNet.setMeta(meta()); people = people.map(function (p) { return p.id === me.id ? { id: p.id, meta: meta(), joinedAt: p.joinedAt } : p; }); save(); emit('people', list()); beat(); },
    status: function () { return net; }, now: function () { return me ? now() : Date.now(); }, _ride: function () { return ride; }
  };

  /* the page was loaded again in the middle: back in by itself, as soon as the game stands */
  var back = saved(sessionStorage); if (back && back.at) (function look() { if (document.documentElement.classList.contains('booting') || !window.__g || !window.RaceNet || !RaceNet.open) return setTimeout(look, 200); if (!me) join(back).catch(function () {}); })();
})();
