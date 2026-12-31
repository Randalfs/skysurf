/* SKYSURF family race: how the phones talk to each other. Knows no rules of the race. Contract: CUP_CONTRACT.md, RaceNet.
   Three ways, from best to worst:
   1. direct lines between phones (WebRTC, one connection per pair, two channels: fast and lossy for positions, reliable for the rest)
   2. through another phone that has a line to both
   3. through Supabase Realtime: slow, because the free plan allows 100 messages a second for everybody together, and every receiver counts.
   Messages from send() always go through the service, and over the direct lines too; whichever copy comes first counts, the other is dropped.
   Is anybody without a line, only the referee speaks to the room, in frames, and nobody else sends anything unasked. A frame names those who may hand in
   now (messages, positions, calls for others: all in one packet into their own inbox, where he listens: 2 messages, not one per person) and those who may
   sign the list of people. He keeps the book: every permission counts as used until it is seen to have landed, and one second more; a frame counts until
   the service has confirmed it. So no second can hold more than BUDGET, however late a timer runs. What is left up to 100 is for people who leave.
   Topics: ROOM (everybody: who is here, messages, bundles of positions) and ROOM:i:ID, the inbox of one person. Whoever has something for
   one person joins that inbox for a moment, so it costs 2 messages and not one per person in the room. Refused? Then the REST address. */
(function () {
  'use strict';
  var HOST = 'wss://lmfshkxknilusbnjstfz.supabase.co', KEY = 'sb_publishable_Y2we6jkDgTuaLyLCXbM47g_n3QTKsdK'; // public on purpose, same as multiplayer.js
  var STUN = [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }];
  var MAX = 24, MAX_MSG = 16000, POS_MS = 72, POS_BUDGET = 36, KEEP_MS = 60000, BUDGET = 72, GRANT_MS = 3500, TRY_MS = 13000, RETRY = [15000, 40000, 120000, 300000];
  var LAST = { st: 1, hb: 1, need: 1, fin: 1, old: 1, prog: 1, ready: 1, claim: 1, free: 1, ask: 1 }, SHORT = { hb: 1, need: 1, ready: 1, claim: 1, free: 1, ask: 1 }; // of these only the newest counts while it waits; and these are not worth asking for later
  var ID = /^[a-z0-9]{8}$/, WORD = /^[\w:.-]{1,24}$/;

  var api = { PAID: false }, on = {}, S = null;                 // S: everything about the open room; null while closed
  function emit(ev, a, b) { (on[ev] || []).slice().forEach(function (f) { try { f(a, b); } catch (e) { setTimeout(function () { throw e; }); } }); }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function mono() { return performance.now(); }
  function num(v, lim) { return typeof v === 'number' && isFinite(v) && Math.abs(v) <= lim; }
  function obj(v) { return !!v && typeof v === 'object' && !Array.isArray(v); }
  function size(v) { try { return JSON.stringify(v).length; } catch (e) { return 1e9; } }
  function hash(s) { for (var h = 7, i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; }
  function bucket(rate, burst) { var n = burst, t = Date.now(); return function (peek) { var d = Date.now(); n = Math.min(burst, n + Math.max(0, d - t) / 1000 * rate); t = d; if (n < 1) return false; if (!peek) n--; return true; }; }
  function map() { return Object.create(null); }

  /* ---------- the service: one socket, several topics ---------- */
  function connect() {
    var s = S; if (!s || s.ws) return;
    clearTimeout(s.wsT); setStatus(s.everJoined ? 'reconnecting' : 'connecting');
    var ws; try { ws = new WebSocket(s.url + '/realtime/v1/websocket?apikey=' + encodeURIComponent(s.key) + '&vsn=1.0.0'); } catch (e) { return later(); }
    s.ws = ws; s.beatAt = Date.now(); s.beatWait = 0; s.opening = Date.now();
    ws.onopen = function () { if (S !== s || s.ws !== ws) return; s.opening = Date.now(); joinTopic(s.room); joinTopic(s.inbox); };
    ws.onmessage = function (e) {
      if (S !== s || s.ws !== ws) return;
      s.beatWait = 0;
      if (typeof e.data !== 'string' || e.data.length > 300000) return;
      var m; try { m = JSON.parse(e.data); } catch (x) { return; }
      if (obj(m)) try { frame(m); } catch (x) { if (window.console) console.warn('RaceNet', x); }
    };
    ws.onclose = function () { if (S === s && s.ws === ws) { if (s.joined) s.calm = Math.max(s.calm, Date.now() + 15000); lost(); } };
  }
  function lost(limited) {
    var s = S, ws = s.ws, t = Date.now(); limited = limited || load() > 80 || t - s.cutAt < 20000 && t - s.joinedSince < 9000 && load() > 25; s.cutAt = t; s.ws = null; s.joined = false; s.opening = 0; s.frameAt = 0; s.linked = false;
    if (ws) { ws.onclose = ws.onmessage = ws.onopen = null; try { ws.close(); } catch (e) {} }
    s.room.joined = s.inbox.joined = false; s.room.ref = s.inbox.ref = null;
    Object.keys(s.boxes).forEach(function (id) { var b = s.boxes[id]; b.wait.forEach(function (x) { s.rest.push(x); }); }); s.boxes = map();
    later(limited);
  }
  function later(limited) {
    var s = S; s.tries++;
    if (limited) s.calm = Date.now() + 30000;                    // the service said "too much": everybody is cut at once, so come back spread out and talk less
    clearTimeout(s.wsT); s.wsT = setTimeout(connect, (limited ? refId() === s.id ? 800 : 2500 : Math.min(8000, 350 * Math.pow(1.8, s.tries - 1))) + rnd(0, limited ? 3000 : 400 + 200 * s.tries));
    setStatus(!s.everJoined && s.tries > 2 ? 'error' : s.everJoined ? 'reconnecting' : 'connecting');
  }
  function setStatus(x, why) { if (S.status !== x) { S.status = x; emit('status', x, why); } }
  function raw(topic, event, payload, join) {
    var s = S, ref = String(++s.ref); if (!s.ws || s.ws.readyState !== 1) return null;
    try { s.ws.send(JSON.stringify({ topic: topic, event: event, payload: payload, ref: ref, join_ref: join === true ? ref : join || null })); } catch (e) { return null; }
    return ref;
  }
  function topicOf(name, main) { return { name: 'realtime:' + name, main: !!main, ref: null, joined: false, at: 0, wait: [], keep: false }; }
  function joinTopic(t) {
    t.joined = false; t.at = Date.now();
    t.ref = raw(t.name, 'phx_join', { config: { broadcast: { self: false, ack: t.main }, presence: { enabled: t.main, key: t.main ? S.id : '' }, private: false } }, true);
  }
  function push(t, event, payload) { return t.joined ? raw(t.name, 'broadcast', { type: 'broadcast', event: event, payload: payload }, t.ref) : null; }
  function billed(n, pos) { S.sentN++; S.load.push([Date.now(), n, pos]); }
  function heads() { return Math.max(1, Object.keys(S.people).length); }
  /** who listens, and so what one message to the room costs. While people arrive there are always more than the list says */
  function ears(known) {
    var s = S, n = heads(), t = Date.now(), w = 0; for (var k in s.want) if (!s.people[k]) w++; n += w;
    if (known && t - s.lastKnock > 5000 && t - s.joinedSince > 8000) return Math.min(MAX, n + (w ? 2 : 0));       // nobody new has asked for a while: the referee knows them all
    return w || t - s.lastSign < 8000 || t - s.joinedSince < 8000 && t > s.calm ? Math.min(MAX, n + 14) : n;
  }
  /** what this phone knows of the traffic of the last second; everything in the room topic reaches everybody, so all see nearly the same */
  function load(onlyWords) { var l = S.load, t = Date.now(), n = 0; while (l.length && l[0][0] < t - 4000) l.shift(); for (var i = 0; i < l.length; i++) if (l[i][0] > t - 1000 && !(onlyWords && l[i][2])) n += l[i][1]; return api.PAID ? n / 25 : n; }   // the paid plan allows 25 times as much
  function words() { for (var l = S.load, n = 0, i = 0; i < l.length; i++) if (!l[i][2]) n += l[i][1]; return n / 4; }   // per second, without positions

  function frame(m) {
    var s = S, p = m.payload, ev = m.event, t = null, id = null;
    if (m.topic === s.room.name) t = s.room; else if (m.topic === s.inbox.name) { t = s.inbox; id = s.id; }
    else for (var k in s.boxes) if (s.boxes[k].name === m.topic) { t = s.boxes[k]; id = k; }
    if (!t) return;
    if (ev === 'phx_reply') {
      if (m.ref !== t.ref) { if (t.main && obj(p) && p.status === 'ok') { delete s.unacked[m.ref]; if (settle('f', m.ref)) s.acks++; } return; }
      if (obj(p) && p.status === 'ok') { t.joined = true; joinedTopic(t, id); }
      else if (t.main) lost(/limit|too_many/i.test(JSON.stringify(p || ''))); else if (id === s.id) { t.ref = null; t.at = Date.now() + rnd(2000, 4000); }
      else { s.restOnly = Date.now() + 20000; dropBox(id, true); }
      return;
    }
    if (ev === 'system') { if (obj(p) && p.status === 'error' && /limit|too many|tenant_events/i.test(String(p.message))) lost(true); return; }
    if (ev === 'phx_error' || ev === 'phx_close') {
      if (m.ref && t.ref && m.ref !== t.ref && ev === 'phx_close') return;   // the end of an earlier visit to the same topic
      if (t.main) lost(); else if (id === s.id) { t.joined = false; t.ref = null; t.at = Date.now() + rnd(1000, 2000); } else dropBox(id, true);
      return;
    }
    if (ev === 'presence_state') { if (t.main && obj(p)) { s.pres = map(); s.gone = s.tracked ? Date.now() : 0; presence(p);
      if (s.gone && heads() > 6 && Object.keys(s.pres).length < heads() * .6) s.calm = Math.max(s.calm, s.gone + 30000);   // nearly all are missing: everybody was cut, not only this phone
      if (!s.tracked) firstTrack(); peopleChanged(); } return; }
    if (ev === 'presence_diff') { if (t.main && obj(p)) { s.recvN++; s.lastSign = obj(p.joins) && Object.keys(p.joins).length ? Date.now() : s.lastSign; s.load.push([Date.now(), ears()]); var known = false; if (obj(p.joins)) for (var j in p.joins) { delete s.want[j]; if (settle('t', j)) known = true; } if (!known) book('x', '', ears() + 1, true); s.heardSign = s.heardSign.filter(function (x) { return Date.now() - x < 3000; }).concat(Date.now()); if (s.trackDue && s.trackDue < Date.now() + 15000) s.trackDue = Date.now() + rnd(150, patience()); if (obj(p.leaves)) presence(p.leaves, true); if (obj(p.joins)) presence(p.joins); peopleChanged(); } return; }
    if (ev === 'broadcast' && obj(p) && obj(p.payload)) {
      s.recvN++; var d = p.payload, f = d.f;
      if (typeof f !== 'string' || !ID.test(f) || f === s.id || s.blocked[f]) return;
      if (t.main) {
        s.load.push([Date.now(), ears(), p.event === 'b' || p.event === 'q']);
        if (!allow(f)) return;
        heard(f);
        if (p.event === 'm') take(d, false, true); else if (p.event === 'b') { s.bunAt = Math.max(s.bunAt, Date.now() + rnd(0, 250)); s.other = f; s.otherAt = Date.now(); bundle(f, d, true); } else if (p.event === 'q') { if (api.PAID) arrive(f, thick(d.s, d.t), 2); } else if (p.event === 'l') lossy(d);
      } else if (p.event === 's') { book('x', '', 2, true); if (d.to === s.id && allow(f)) { heard(f); signal(f, d.d); } }
      else if (p.event === 'b') { if (id === s.id && allow(f)) { heard(f); bundle(f, d); } }
      else if (p.event === 'u') { if (id === f && allow(f)) { heard(f); uplink(f, d); } }
    }
  }
  function joinedTopic(t, id) {
    var s = S;
    if (t.main) {
      s.joined = true; s.joinedSince = Date.now(); s.bunAt = Date.now() + (s.everJoined ? rnd(0, 1500) : 0); s.opening = 0; setTimeout(function () { if (S === s && s.joined && Date.now() - s.joinedSince > 4500) s.tries = 0; }, 5000);
      s.led.forEach(function (x) { if (x.k === 'f' && !x.seen) x.seen = Date.now(); }); if (s.tracked && Date.now() < s.calm) s.knockAt = Date.now() + (s.signedOnce ? rnd(20000, 35000) : rnd(500, 4000)); if (s.tracked) s.trackDue = Date.now() + (Date.now() < s.calm ? 1 : rnd(0, 900));   // after a cut everybody comes back at once, and each arrival is told to all
      if (s.everJoined) { for (var r in s.unacked) if (Date.now() - s.unacked[r].at < KEEP_MS) { var x = s.unacked[r]; if (x.many) x.many.forEach(function (d) { if (!SHORT[d.y]) s.out.push({ d: d, at: Date.now(), up: 0 }); }); else if (!SHORT[x.d.y] && !(LAST[x.d.y] && s.out.some(function (y) { return y.d.y === x.d.y; }))) s.out.unshift(x); } s.out.forEach(function (x) { x.up = 0; }); s.askAt = Date.now() + (Date.now() < s.calm ? rnd(2000, 9000) : rnd(200, 900)); s.askMore = 1; }
      s.unacked = map(); s.everJoined = true; setStatus('joined'); return;
    }
    if (id === s.id) return;
    t.wait.forEach(function (x) { push(t, x.ev, x.d); billed(2); }); t.wait = [];
    if (!t.keep) dropBox(id);
  }
  function dropBox(id, failed) {
    var s = S, b = s.boxes[id]; if (!b) return;
    if (failed) b.wait.forEach(function (x) { s.rest.push(x); }); else raw(b.name, 'phx_leave', {}, b.ref);
    delete s.boxes[id];
  }
  /** something for one person: 2 messages (or 1 if nobody else is listening) */
  function post(to, ev, d) {
    var s = S, x = { to: to, ev: ev, d: d, at: Date.now() }, b = s.boxes[to];
    if (b && b.joined) { push(b, ev, d); billed(2); return; }
    if (!s.joined || Date.now() < s.restOnly) { s.rest.push(x); return; }
    if (!b) { b = s.boxes[to] = topicOf(s.topic + ':i:' + to); joinTopic(b); }
    b.wait.push(x);
  }
  function rest() {
    var s = S; if (!s.rest.length || !window.fetch) { s.rest = []; return; }
    var l = s.rest.splice(0, 8).filter(function (x) { return Date.now() - x.at < 8000; }); if (!l.length) return;
    l.forEach(function () { billed(2); });
    try {
      fetch(s.url.replace(/^ws/, 'http') + '/realtime/v1/api/broadcast', { method: 'POST', headers: { apikey: s.key, 'Content-Type': 'application/json' }, body: JSON.stringify({ messages: l.map(function (x) { return { topic: s.topic + ':i:' + x.to, event: x.ev, payload: x.d, private: false }; }) }) }).then(function () {}, function () {});
    } catch (e) {}
  }
  function allow(f) { var s = S, b = s.rates[f]; if (!b) { if (Object.keys(s.rates).length > 60) for (var k in s.rates) if (!s.people[k]) delete s.rates[k]; b = s.rates[f] = bucket(12, 40); } return b(); }

  /* ---------- who is here ---------- */
  function track() {
    var s = S, t = Date.now(); s.tracks = s.tracks.filter(function (x) { return t - x < 31000; });
    if (!s.joined || s.tracks.length >= 5) { s.trackDue = s.tracks.length >= 5 ? s.tracks[0] + 31000 + rnd(0, 6000) : 0; return; }
    s.trackDue = 0; s.tracks.push(t); s.signedOnce = true; billed(ears());
    raw(s.room.name, 'presence', { type: 'presence', event: 'track', payload: { m: s.meta, t: s.t, b: s.boot, r: s.rtc ? 1 : 0 } }, s.room.ref);
  }
  function firstTrack() { // later than everybody who is already here, even if this phone's clock is wrong
    var s = S, t = Date.now(); for (var k in s.pres) { var m = metaOf(k); if (m) t = Math.max(t, m.t + 1); }
    s.t = t; s.tracked = true; s.trackDue = Date.now() + (Object.keys(s.pres).length ? rnd(50, 2500) : rnd(1, 3500));
  }
  function patience() { return Math.min(12000, 1500 * Math.pow(1.45, S.heardSign.length) + (S.heardSign.length ? 2000 : 0)); }
  /** time to sign the list: every signature is told to everybody in the room */
  function signing() {
    var s = S, t = Date.now(), N = ears(), ref = refId();
    if (ref === s.id && !api.PAID && (s.signedOnce || t - s.otherAt > 4000)) { if (owe() + N + 2 <= BUDGET) { book('t', s.id, N + 2); track(); } return; }
    if (t - s.anyAt < 7500 && !api.PAID) { s.waited = true; if (t > s.knockAt && (reach(ref) || !s.linked || !managed())) { s.knockAt = t + rnd(4000, 8000); knock(1); } return; }          // linked: it goes with what I hand in
    if (t < s.calm && t - s.joinedSince < 8000) { s.waited = true; return; }                                                              // the referee comes back first and calls everybody
    if (s.waited && !api.PAID) { s.waited = false; s.trackDue = t + rnd(200, 400 * MAX); return; }                                     // many may have waited for this moment
    if (api.PAID || t > s.mute && load() + N <= 42) track(); else s.trackDue = t + rnd(200, patience());
  }
  function metaOf(k) { var a = S.pres[k], best = null; if (a) for (var r in a) if (!best || a[r].t >= best.t) best = a[r]; return best; }
  function presence(p, leave) {
    var s = S, n = 0;
    for (var k in p) {
      if (!ID.test(k) || ++n > 200 || !obj(p[k]) || !Array.isArray(p[k].metas)) continue;
      if (!s.pres[k] && (leave || Object.keys(s.pres).length > 100)) continue;
      var a = s.pres[k] || (s.pres[k] = map());
      p[k].metas.slice(0, 4).forEach(function (m) {
        if (!obj(m)) return; var ref = String(m.phx_ref || '-').slice(0, 40);
        if (leave) { delete a[ref]; return; }
        if (!num(m.t, 1e14) || m.t > Date.now() + 864e5 || typeof m.b !== 'string' || !/^[a-z0-9]{1,8}$/.test(m.b) || size(m.m) > 600) return;
        if (Object.keys(a).length < 4) a[ref] = { t: m.t, b: m.b, r: m.r ? 1 : 0, m: m.m === undefined ? null : m.m };
      });
      if (!Object.keys(a).length) delete s.pres[k];
    }
  }
  function peopleChanged() {
    var s = S, t = Date.now(), list = [], next = map();
    for (var k in s.pres) { var m = metaOf(k); if (m && !s.blocked[k]) list.push({ id: k, joinedAt: m.t, m: m }); }
    // someone whose entry has just gone stays for a moment: a short break in the line, or a line to the service that is down while the direct one works
    for (k in s.people) if (!s.pres[k] && !s.blocked[k]) {
      var o = s.people[k]; if (!o.left) o.left = t;
      if (k === s.id || t - o.left < (s.gone && o.left - s.gone < 1000 ? t < s.calm + 40000 ? 70000 : 14000 : 2500) || t - o.heard < 3000 && isOpen(k)) list.push({ id: k, joinedAt: o.joinedAt, m: null, o: o });
    }
    list.sort(function (a, b) { return a.joinedAt - b.joinedAt || (a.id < b.id ? -1 : 1); });
    list.slice(0, MAX).forEach(function (x) {
      var o = s.people[x.id] || { id: x.id, since: t, heard: t, left: 0 };
      if (x.m) {
        if (o.boot && o.boot !== x.m.b && x.id !== s.id) { var pr = s.peers[x.id]; if (pr) { drop(pr); pr.fails = 0; pr.next = t + rnd(0, 400); } delete s.riders[x.id]; o.since = t; }
        o.boot = x.m.b; o.rtc = x.m.r; o.meta = x.m.m; o.joinedAt = x.joinedAt; o.left = 0;
      }
      next[x.id] = o;
    });
    s.people = next; s.full = s.tracked && !!s.pres[s.id] && !next[s.id]; if (s.full) setStatus('error', 'full');
    for (k in s.peers) if (!next[k]) { drop(s.peers[k]); delete s.peers[k]; }
    [s.riders, s.via, s.needs, s.links].forEach(function (o) { for (var k in o) if (!next[k]) delete o[k]; });
    for (k in s.boxes) if (s.boxes[k].keep && !next[k]) dropBox(k);
    for (k in s.rates) if (!next[k] && Object.keys(s.rates).length > 40) delete s.rates[k];
    for (k in s.early) if (next[k]) { o = s.early[k]; delete s.early[k]; signal(k, o); }
    if (!s.full && s.joined) setStatus('joined');
    var pub = people(), sig = JSON.stringify(pub); if (sig !== s.pubSig) { s.pubSig = sig; emit('people', pub); }
  }
  function order() { var p = S.people; return Object.keys(p).sort(function (a, b) { return p[a].joinedAt - p[b].joinedAt || (a < b ? -1 : 1); }); }
  function people() { return S ? order().map(function (k) { var o = S.people[k]; return { id: k, meta: o.meta, joinedAt: o.joinedAt }; }) : []; }
  function rank() { return Math.max(0, order().indexOf(S.id)); }
  function myTurn(ms) { var n = heads(), c = ears() > n; return Math.floor(now() / ms) % (c ? MAX : n) === (c ? hash(S.id) % MAX : rank()); }   // while people arrive the lists differ, so the place in the list says nothing
  function heard(f) { var o = S.people[f]; if (o) o.heard = Date.now(); }
  function refId() { var s = S; return s.referee && (s.referee === s.id || s.people[s.referee]) ? s.referee : order()[0] || s.id; }

  /* ---------- messages that must arrive, once ---------- */
  function send(type, data, o) {
    var s = S, t0 = Date.now(); if (!s || !WORD.test(type)) return false;
    var soft = o && o.lossy !== undefined ? o.lossy : type === 'cheer', d = { f: s.id, b: s.boot, n: ++s.seq, y: type, d: data === undefined ? null : data, a: Math.round(now()) };
    if (size(d) > MAX_MSG) return false;
    var miss = ctlAll({ k: soft ? 'l' : 'm', m: d });
    if (soft) { if (!miss || !s.joined || !s.softRate()) return true; if (speaker() || managed()) { d.s = 1; if (speaker()) s.soft.push(d); else if (reach(refId())) hand([d]); else if (s.softOut.length < 3) s.softOut.push(d); } else if (t0 - s.anyAt > 20000 && myTurn(150) && load() + ears() < 30) { push(s.room, 'l', d); billed(ears()); } return true; }
    if (LAST[type]) s.out = s.out.filter(function (x) { return x.d.y !== type; });
    remember(d); s.out.push({ d: d, at: Date.now(), up: 0 }); if (s.out.length > 64) s.out.shift(); flush(); if (speaker()) service(); return true;
  }
  function speaker() { return S.frames && refId() === S.id && !api.PAID; }                                  // I am the one who speaks to the room
  /* the book of the referee, and what the others see of it */
  function book(kind, id, cost, seen) { var t = Date.now(); S.led.push({ k: kind, i: id, c: cost, at: t, seen: seen ? t : 0 }); }
  function settle(kind, id) { for (var l = S.led, i = 0; i < l.length; i++) if (l[i].k === kind && l[i].i === id && !l[i].seen) { l[i].seen = Date.now(); return true; } return false; }
  function open_(kind, id) { return S.led.some(function (x) { return x.k === kind && !x.seen && (!id || x.i === id); }); }
  function owe() { var t = Date.now(), n = 0; S.led = S.led.filter(function (x) { return x.seen ? t - x.seen < 1080 : t - x.at < GRANT_MS; }); S.led.forEach(function (x) { n += x.c; }); return n; }
  /** somebody speaks for all: I send nothing unasked. Unless he does not know me for a long time */
  function managed() { var s = S, t = Date.now(); if (refId() === s.id) return speaker(); return !api.PAID && ( t - s.anyAt < 7500 && (reach(refId()) || t - Math.max(s.linkAt, s.quietAt) < 9000)); }
  /** to the speaker: 1 = let me sign the list, 0 = I hear nobody, call me up */
  function knock(n) { var s = S, ref = refId(); if (ref !== s.id && reach(ref)) sig(ref, { n: n }); else post(s.other || ref, 's', { f: s.id, to: s.other || ref, d: { n: n } }); }
  function hand(l) { var s = S, f = refId(); if (isOpen(f)) l.forEach(function (d) { if (d.s) ctl(s.peers[f], { k: 'l', m: d }); }); else sig(f, { w: l }); }   // whoever has a line said it there already
  /** called up: everything I have in one packet */
  function handIn() {
    var s = S, t = Date.now(), T = now(), l = t - s.posAt < 600 ? pick(s.hist, Math.max(s.upT, T - 4000)) : [], n = 0; if (!s.inbox.joined) return;
    if (l.length) s.upT = l[l.length - 1].t; var b = l.length ? l[0].t : Math.round(T), d = { f: s.id, t: b, s: thin(l, b), k: t }, m = s.softOut.splice(0, 3);
    s.out.forEach(function (x) { if (!x.up && m.length < 16 && (n += size(x.d)) < 24000) { x.up = t; m.push(x.d); } }); if (m.length) d.m = m;
    s.post = s.post.filter(function (x) { return t - x.at < 12000; }); if (s.post.length) d.o = s.post.splice(0, 4).map(function (x) { return [x.to, x.d]; });
    for (var k in s.people) if (k !== s.id && !reach(k)) { d.y = 1; break; } if (s.trackDue) d.w = 1; push(s.inbox, 'u', d); billed(2, true);
  }
  function route(from, to, d) { var s = S; if (to === s.id) signal(from, d); else if (isOpen(to)) ctl(s.peers[to], { k: 's', to: to, f: from, d: d }); else if (s.people[to] && s.post.length < 60) s.post.push({ to: to, d: d, from: from, at: Date.now() }); }
  function flush() {
    var s = S, t = Date.now(); if (!s.joined || !s.signedOnce) return;                             // nobody knows me yet
    s.out = s.out.filter(function (x) { return t - x.at < (SHORT[x.d.y] ? 6000 : KEEP_MS); });
    if (speaker()) { s.out.forEach(function (x) { s.words.push(x.d); }); s.out = []; return; }
    s.out.forEach(function (x) { if (x.up && t - x.up > 4500) x.up = 0; });                                                    // he never sent it on: once more
    if (!api.PAID && t < s.bossTill && refId() !== s.id && t - s.lastFrame < 9000) {       // I have just handed over. The new referee learns it from this message only, so I say it myself and do not wait for him to call me up
      var M = ears(true); while (s.out.length && owe() + M <= BUDGET) { var z = s.out.shift(), zr = push(s.room, 'm', z.d); if (!zr) { s.out.unshift(z); break; } s.unacked[zr] = z; billed(M); book('x', '', M, true); }
      return;
    }
    if (managed()) { if (reach(refId()) && t - s.handAt > 400) { var l = s.out.filter(function (x) { return !x.up; }); if (l.length) { s.handAt = t; l.forEach(function (x) { x.up = t; }); hand(l.map(function (x) { return x.d; })); } } return; }
    if (t < s.calm && t - s.joinedSince < 8000) return;
    for (var i = 0; i < s.out.length; i++) {
      var x = s.out[i], old = t - x.at, one = api.PAID ? 1 : ears(), boss = refId() === s.id || t < s.bossTill, calm = t < s.calm;
      if (!boss && t < s.waitTill || !api.PAID && t - s.anyAt < 7500 && old < 20000) continue;                                        // somebody speaks for all: he will call me up
      // Everybody may have the same reason to speak at the same moment. So each has his own turn, 120 ms long, for one message; whoever has a direct line got it already
      if (t < s.hold || !api.PAID && (calm ? !myTurn(230) : one > 5 && (!myTurn(120) || t < s.mute))) return;
      if ((old < 12000 || load() + one > 74) && load() > 0 && (load(true) + one > (calm ? 26 : 42) || load() + one > (api.PAID ? 90 : 50))) { if (boss) s.hold = t + rnd(60, 300); return; }
      var ref = push(s.room, 'm', x.d); if (!ref) return; s.out.splice(i--, 1);
      s.unacked[ref] = x; billed(one); if (!boss && one > 5) s.hold = t + 150;
    }
  }
  function keyOf(d) { return d.f + d.b + '.' + d.n; }
  function remember(d) { var s = S, k = keyOf(d); s.seen[k] = Date.now(); if (SHORT[d.y]) return; if (LAST[d.y]) s.log = s.log.filter(function (x) { return x.d.y !== d.y || x.d.f !== d.f; }); s.log.push({ k: k, d: d, at: Date.now() }); if (s.log.length > 240) s.log.shift(); }
  function good(d) { return obj(d) && typeof d.f === 'string' && ID.test(d.f) && typeof d.b === 'string' && /^[a-z0-9]{1,8}$/.test(d.b) && num(d.n, 1e9) && d.n % 1 === 0 && typeof d.y === 'string' && WORD.test(d.y) && num(d.a, 1e14) && size(d) <= MAX_MSG; }
  function take(d, late, room) {
    var s = S; if (!good(d) || d.f === s.id || s.blocked[d.f] || s.seen[keyOf(d)]) return;
    if (Object.keys(s.seen).length > 3000) return;
    d = { f: d.f, b: d.b, n: d.n, y: d.y, d: d.d, a: d.a }; remember(d); if (!room && speaker()) again(d, late);
    emit('msg', { from: d.f, type: d.y, data: d.d, at: d.a, late: !!late });
  }
  function lossy(d) { var s = S; if (!good(d) || d.f === s.id || s.blocked[d.f] || s.seen[keyOf(d)]) return; s.seen[keyOf(d)] = Date.now(); if (speaker()) s.soft.push({ f: d.f, b: d.b, n: d.n, y: d.y, d: d.d, a: d.a, s: 1 }); emit('msg', { from: d.f, type: d.y, data: d.d, at: d.a, late: false }); }
  function again(d, late) { var s = S, k = keyOf(d), t = Date.now(); if (t - (s.told_[k] || 0) < 4000) return; s.told_[k] = t; s.words.push(late ? { f: d.f, b: d.b, n: d.n, y: d.y, d: d.d, a: d.a, o: 1 } : d); }   // one frame for all who lack it
  function words_(l) { if (Array.isArray(l)) l.slice(0, 40).forEach(function (d) { if (obj(d)) { if (d.s) lossy(d); else take(d, !!d.o); } }); }
  function keys(ms, n) { var t = Date.now(), l = S.log.filter(function (x) { return t - x.at < ms; }); return l.slice(-n).map(function (x) { return x.k; }); }
  /** the others say which messages they have. One missing here for longer than a moment: ask for it */
  function digest(from, h) {
    var s = S, t = Date.now(); if (!Array.isArray(h) || !s.everJoined) return;
    h.slice(0, 40).forEach(function (k) {
      if (!isKey(k) || s.seen[k]) return;
      if (!s.miss[k]) { if (Object.keys(s.miss).length < 60) s.miss[k] = t; } else if (t - s.miss[k] > 900 && t - s.miss[k] < 20000 && t - s.asked > 2500 && !s.askDue) { s.askDue = t + rnd(100, heads() * 150); s.askWho = from; }
    });
  }
  function isKey(k) { return typeof k === 'string' && /^[a-z0-9]{9,16}\.\d{1,9}$/.test(k) && k.slice(0, 8) !== S.id && !S.blocked[k.slice(0, 8)]; }
  function ask(to) { var s = S; s.asked = Date.now(); sig(to, { g: keys(KEEP_MS, 150) }); }

  /* ---------- the shared clock ---------- */
  function now() { return Date.now() + (S ? S.off : lastOff); }
  var lastOff = 0;
  function clock(from, t0, t1, t2) {
    var s = S, t3 = Date.now(); if (from !== refId() || !num(t0, 1e14) || !num(t1, 1e14) || !num(t2, 1e14)) return;
    var rtt = (t3 - t0) - (t2 - t1); if (rtt < 0 || rtt > 6000 || t3 - t0 > 20000) return;
    if (s.ticksOf !== from) { s.ticks = []; s.ticksOf = from; }
    s.ticks.push({ o: ((t1 - t0) + (t2 - t3)) / 2, r: rtt, at: t3 }); s.ticks = s.ticks.filter(function (x) { return t3 - x.at < 60000; }).slice(-12);
    var b = s.ticks[0]; s.ticks.forEach(function (x) { if (x.r <= b.r) b = x; });
    s.clockAt = t3; s.goal = b.o; if (!s.synced || Math.abs(s.goal - s.off) > 400) s.off = s.goal; s.synced = true;
  }

  /* ---------- direct lines ---------- */
  function isOpen(id) { var p = S.peers[id]; return !!p && p.open; }
  function peerOf(id) { return S.peers[id] || (S.peers[id] = { id: id, pc: null, pos: null, ctl: null, open: false, g: 0, fails: 0, mute: 0, next: Date.now() + rnd(0, 500), since: Date.now(), lastIn: 0, nbr: [], relay: map(), relayAt: 0, rate: bucket(60, 120), got: 0 }); }
  function drop(p) {
    var pc = p.pc, was = p.open; p.pc = null; p.open = false; p.nbr = []; p.relay = map(); [p.pos, p.ctl].forEach(function (c) { if (c) { c.onopen = c.onmessage = c.onclose = null; try { c.close(); } catch (e) {} } }); p.pos = p.ctl = null;
    if (pc) { pc.onicecandidate = pc.onconnectionstatechange = pc.onicegatheringstatechange = null; try { pc.close(); } catch (e) {} }
    if (was && S) { for (var k in S.via) if (S.via[k] === p.id) delete S.via[k]; emit('lines'); }
  }
  function failed(p) { drop(p); p.next = Date.now() + RETRY[Math.min(p.fails++, RETRY.length - 1)] * rnd(.85, 1.2); }
  function build(p, g) {
    drop(p); var pc = new RTCPeerConnection({ iceServers: S.ice, bundlePolicy: 'max-bundle' }), s = S;
    p.pc = pc; p.g = g; p.at = Date.now(); p.cands = []; p.extra = 0;
    p.pos = pc.createDataChannel('p', { negotiated: true, id: 0, ordered: false, maxRetransmits: 0 }); p.ctl = pc.createDataChannel('c', { negotiated: true, id: 1 });
    p.pos.binaryType = 'arraybuffer';
    p.pos.onopen = p.ctl.onopen = function () {
      if (S !== s || p.pc !== pc || p.open || p.pos.readyState !== 'open' || p.ctl.readyState !== 'open') return;
      p.open = true; p.openAt = p.lastIn = Date.now(); p.fails = p.mute = 0; delete s.via[p.id]; ping(p); emit('lines');
    };
    p.pos.onmessage = function (e) { if (S === s && p.pc === pc) { alive(p); try { packet(p, e.data); } catch (x) {} } };
    p.ctl.onmessage = function (e) { if (S !== s || p.pc !== pc) return; alive(p); if (typeof e.data !== 'string' || e.data.length > 200000 || !p.rate()) return; var m; try { m = JSON.parse(e.data); } catch (x) { return; } if (obj(m)) control(p, m); };
    p.pos.onclose = p.ctl.onclose = function () { if (S === s && p.pc === pc && p.open) { drop(p); p.next = Date.now() + rnd(300, 900); } };
    pc.onconnectionstatechange = function () { if (S === s && p.pc === pc && pc.connectionState === 'failed') { if (p.open) { drop(p); p.next = Date.now() + rnd(300, 900); } else failed(p); } };
    return pc;
  }
  function alive(p) { p.lastIn = Date.now(); heard(p.id); }
  /* the description of a connection, cut down to what matters; every field is checked before the browser gets it */
  function cand(line) { var m = /candidate:(\S+) 1 udp (\d+) (\S+) (\d+) typ (\w+)/i.exec(line || ''); return m ? [m[1].slice(0, 32), +m[2], m[3], +m[4], m[5]] : null; }
  function pack(sdp) {
    function get(r) { var m = r.exec(sdp); return m ? m[1].trim() : ''; }
    return { u: get(/a=ice-ufrag:(.+)/), p: get(/a=ice-pwd:(.+)/), f: get(/a=fingerprint:sha-256 (.+)/i), m: get(/a=mid:(.+)/), c: sdp.split('\n').map(cand).filter(Boolean).slice(0, 12) };
  }
  function goodCand(c) { return Array.isArray(c) && typeof c[0] === 'string' && /^[\w+\/-]{1,32}$/.test(c[0]) && num(c[1], 4294967295) && c[1] >= 0 && c[1] % 1 === 0 && typeof c[2] === 'string' && /^[\w.:-]{2,64}$/.test(c[2]) && num(c[3], 65535) && c[3] > 0 && c[3] % 1 === 0 && /^(host|srflx|prflx|relay)$/.test(c[4]); }
  function candLine(c) { return 'candidate:' + c[0] + ' 1 udp ' + c[1] + ' ' + c[2] + ' ' + c[3] + ' typ ' + c[4] + (c[4] === 'host' ? '' : ' raddr 0.0.0.0 rport 0'); }
  function unpack(d, setup) {
    if (!obj(d) || !/^[\w+\/-]{4,64}$/.test(d.u) || !/^[\w+\/-]{22,128}$/.test(d.p) || !/^([0-9a-f]{2}:){31}[0-9a-f]{2}$/i.test(d.f) || !/^[\w-]{1,8}$/.test(d.m) || !Array.isArray(d.c)) return null;
    return ['v=0', 'o=- ' + (hash(d.u) + 1) + ' 2 IN IP4 127.0.0.1', 's=-', 't=0 0', 'a=group:BUNDLE ' + d.m, 'm=application 9 UDP/DTLS/SCTP webrtc-datachannel', 'c=IN IP4 0.0.0.0']
      .concat(d.c.slice(0, 12).filter(goodCand).map(function (c) { return 'a=' + candLine(c); }), ['a=ice-ufrag:' + d.u, 'a=ice-pwd:' + d.p, 'a=ice-options:trickle', 'a=fingerprint:sha-256 ' + d.f.toUpperCase(), 'a=setup:' + setup, 'a=mid:' + d.m, 'a=sctp-port:5000', 'a=max-message-size:262144', '']).join('\r\n');
  }
  /** all addresses in one message: wait until they are known, but not for long. What comes later (a slow phone, a slow network) goes after it */
  function gather(p, pc, done) {
    var sent = false, any = false, t = 0, late = [], lt = 0, extra = 0, s = S, t0 = Date.now();
    function mine() { return S === s && p.pc === pc; }
    function go() { if (sent || !mine()) return; if (!any && pc.iceGatheringState !== 'complete' && Date.now() - t0 < 4000) { t = setTimeout(go, 400); return; } sent = true; clearTimeout(t); if (pc.localDescription) done(pack(pc.localDescription.sdp)); }
    function rest() { lt = 0; if (mine() && !p.open && late.length && ++extra < 4) sig(p.id, { c: late.splice(0, 8), g: p.g }); }
    pc.onicecandidate = function (e) {
      if (!e.candidate) return go(); var c = cand(e.candidate.candidate); if (!c) return; any = true;
      if (sent) { late.push(c); if (!lt) lt = setTimeout(rest, 350); } else if (c[4] === 'srflx') { clearTimeout(t); t = setTimeout(go, 250); }
    };
    t = setTimeout(go, 1500); if (pc.iceGatheringState === 'complete') go();
  }
  function offer(p) {
    var s = S, pc;
    try { pc = build(p, Math.max(Math.round(now()), p.g + 1)); } catch (e) { s.rtc = false; return; }
    pc.createOffer().then(function (o) { return pc.setLocalDescription(o); }).then(function () { if (S === s && p.pc === pc) gather(p, pc, function (d) { p.at = Date.now(); sig(p.id, { o: d, g: p.g }); }); }).catch(function () { if (S === s && p.pc === pc) failed(p); });
  }
  function signal(f, d) {
    var s = S; if (!obj(d)) return;
    if (d.n === 0 || d.n === 1) { if (d.n && !s.want[f] && !s.people[f]) s.lastKnock = Date.now(); if (d.n && (s.want[f] || Object.keys(s.want).length < MAX)) s.want[f] = Date.now(); s.needs[f] = Date.now(); return; }
    if (!s.people[f]) { if (d.o && Object.keys(s.early).length < 12) s.early[f] = d; if (!d.t) return; }   // his call is faster than the news that he is here
    var p, pc, sdp;
    if (d.o) { // the smaller id offers, always; the other one answers
      if (!s.rtc || !(f < s.id) || !num(d.g, 1e14) || Object.keys(s.peers).length > MAX + 6) return; p = peerOf(f);
      if (d.g <= p.g && p.g < now() + 60000 || d.g > now() + 6e5 || Date.now() - p.got < 700) return; p.got = Date.now();
      if (!(sdp = unpack(d.o, 'actpass'))) return;
      try { pc = build(p, d.g); } catch (e) { s.rtc = false; return; }
      pc.setRemoteDescription({ type: 'offer', sdp: sdp }).then(function () { return pc.createAnswer(); }).then(function (a) { return pc.setLocalDescription(a); })
        .then(function () { if (S === s && p.pc === pc) gather(p, pc, function (x) { sig(f, { a: x, g: d.g }); }); }).catch(function () { if (S === s && p.pc === pc) failed(p); });
    } else if (d.a) {
      p = s.peers[f]; if (!p || !p.pc || p.g !== d.g || p.pc.signalingState !== 'have-local-offer' || !(sdp = unpack(d.a, 'active'))) return;
      pc = p.pc; p.at = Date.now(); pc.setRemoteDescription({ type: 'answer', sdp: sdp }).then(function () { more(p, pc); }).catch(function () { if (S === s && p.pc === pc) failed(p); });
    } else if (d.c) {
      p = s.peers[f]; if (!p || !p.pc || p.g !== d.g || !Array.isArray(d.c) || (p.extra = (p.extra || 0) + 1) > 6) return;
      p.cands = p.cands.concat(d.c.slice(0, 8).filter(goodCand)); if (p.pc.remoteDescription) more(p, p.pc);
    } else if (d.r) { p = s.peers[f]; if (p && !p.open && Date.now() - (p.asked || 0) > 10000) { p.asked = Date.now(); if (!p.pc) { p.fails = Math.min(p.fails, 1); p.next = Math.min(p.next, Date.now() + rnd(0, 800)); } } }
    else if (num(d.t, 1e14)) sig(f, { q: d.t, y: now(), z: 0 });
    else if (num(d.q, 1e14)) clock(f, d.q, d.y, d.z);
    else if (Array.isArray(d.g)) { // "this is what I have": send the rest
      if (Date.now() - ((s.told[f] || 0)) < 1200) return; s.told[f] = Date.now(); var have = map(), l = [], n = 0, lack = false; d.g.slice(0, 200).forEach(function (k) { have[k] = 1; if (isKey(k) && !s.seen[k]) lack = true; }); if (lack && Date.now() - s.asked > 1200) ask(f);   // he has something that is missing here
      s.log.slice().reverse().forEach(function (x) { if (!have[x.k] && x.d.f !== f && Date.now() - x.at < KEEP_MS && l.length < 40 && (n += size(x.d)) < 60000) l.unshift(x.d); }); if (l.length) { if (speaker() && !isOpen(f)) l.forEach(function (x) { again(x, true); }); else sig(f, { l: l }); }
    } else if (Array.isArray(d.w)) words_(d.w); else if (Array.isArray(d.l)) d.l.slice(0, 40).forEach(function (x) { take(x, true); });
  }
  function more(p, pc) { p.cands.splice(0).forEach(function (c) { pc.addIceCandidate({ candidate: candLine(c), sdpMLineIndex: 0 }).catch(function () {}); }); }

  /** a phone that has a line to both: the same choice for a while, spread over all candidates */
  function path(id) { var s = S, best = null, bh = -1; for (var k in s.peers) { var p = s.peers[k]; if (p.open && k !== id && !p.busy && p.nbr.indexOf(id) >= 0) { var h = hash(k + id + s.id); if (h > bh) { bh = h; best = p; } } } return best; }
  /** a word to one person, the cheapest way there is */
  function sig(to, d) {
    var s = S, p = s.peers[to], y;
    if (p && p.open) { if (d.q) d.z = now(); return ctl(p, { k: 's', to: to, f: s.id, d: d }); }
    if ((y = path(to))) { if (d.q) d.z = now(); return ctl(y, { k: 's', to: to, f: s.id, d: d }); }
    s.postRate(); s.post.push({ to: to, d: d, at: Date.now() }); if (s.post.length > 60) s.post.shift(); posts();
  }
  function posts() {
    var s = S, t = Date.now(), x, ref = refId(); if (!s.post.length || speaker()) return;                  // the speaker puts them into his frame
    if (managed()) { if (isOpen(ref)) { while ((x = s.post.shift())) ctl(s.peers[ref], { k: 'f', to: x.to, d: x.d }); } return; }   // or they go with what I hand in
    if (t < s.postAt || t < s.mute || !s.joined || !s.signedOnce || load() >= (t - s.anyAt < 7500 ? 45 : 30) || t < s.calm && t - s.joinedSince < 8000) return;
    if (!api.PAID && ears() > 6 && !myTurn(120)) return;
    x = s.post.shift(); s.postAt = t + (rank() < 2 || ref === s.id ? 350 : heads() * 90) * rnd(.7, 1.3) * (t < s.calm ? 2 : 1); if (t - x.at > 12000) return;
    if (x.d.q) x.d.z = now(); if (x.d.t) x.d.t = Date.now(); post(x.to, 's', { f: x.from || s.id, to: x.to, d: x.d });
  }
  function ctl(p, m) { try { if (p.ctl.bufferedAmount > 400000) return false; p.ctl.send(JSON.stringify(m)); return true; } catch (e) { return false; } }
  /** to everybody with a line; returns how many have none */
  function ctlAll(m) { var s = S, miss = 0; for (var k in s.people) if (k !== s.id) { if (!isOpen(k) || !ctl(s.peers[k], m)) miss++; } return miss; }
  function ping(p) { var s = S, m = { k: 'p', n: Object.keys(s.peers).filter(isOpen), h: keys(20000, 12) }; if (s.relays > 40) m.x = 1; if (p.id === refId()) m.t = Date.now(); ctl(p, m); }
  function control(p, m) {
    var s = S, q;
    if (m.k === 'm' || m.k === 'l') { if (obj(m.m) && m.m.f === p.id && allow(p.id)) { if (m.k === 'l') lossy(m.m); else take(m.m, false); } }
    else if (m.k === 'p') { p.nbr = Array.isArray(m.n) ? m.n.slice(0, MAX).filter(function (x) { return typeof x === 'string' && ID.test(x); }) : []; p.busy = !!m.x; if (num(m.t, 1e14)) ctl(p, { k: 'o', t: m.t, a: now(), b: now() }); digest(p.id, m.h); }
    else if (m.k === 'o') clock(p.id, m.t, m.a, m.b);
    else if (m.k === 's') {
      if (typeof m.f !== 'string' || !ID.test(m.f) || s.blocked[m.f]) return;
      if (m.to === s.id) { if (allow(m.f)) { heard(m.f); signal(m.f, m.d); } } else if (m.f === p.id && typeof m.to === 'string' && (q = s.peers[m.to]) && q.open && size(m.d) < 70000) ctl(q, { k: 's', to: m.to, f: m.f, d: m.d });
    } else if (m.k === 'r') { p.relay = map(); p.relayAt = Date.now(); if (Array.isArray(m.i)) m.i.slice(0, MAX).forEach(function (x) { if (typeof x === 'string' && ID.test(x)) p.relay[x] = 1; }); }
    else if (m.k === 'f') { if (typeof m.to === 'string' && ID.test(m.to) && refId() === s.id && allow(p.id) && size(m.d) < 9000) route(p.id, m.to, m.d); }
    else if (m.k === 'b') bundle(p.id, m.d);
    else if (m.k === 'w') s.needs[p.id] = Date.now();
  }

  /** connect to those who have no line yet. The first two people and the referee come first, through the service; the others then find each other through them for free */
  function plan() {
    var s = S, t = Date.now(), busy = 0, l = order(), hubs = map(), n = 0, p; if (!s.rtc || api.PAID) return;
    l.forEach(function (k) { if (s.people[k].rtc && n < 2) { n++; hubs[k] = 1; } }); hubs[refId()] = 1;
    for (var k in s.peers) if (s.peers[k].pc && !s.peers[k].open) {
      p = s.peers[k]; if (t - p.at > TRY_MS * (t - s.anyAt < 7500 ? 1.6 : 1)) failed(p);
      else if (t - p.at > (t - s.anyAt < 7500 ? 11000 : 5500) && (p.pc.signalingState === 'have-local-offer' || p.pc.connectionState === 'new') && s.id < k && p.mute < 3) { p.mute++; drop(p); p.next = t + rnd(0, 600); }   // no answer at all: the call got lost, ring again
      else busy++;
    }
    l.sort(function (a, b) { return (hubs[b] || 0) - (hubs[a] || 0) || hash(a + s.id) - hash(b + s.id); });
    l.forEach(function (id) {
      var o = s.people[id]; if (id === s.id || !o.rtc) return;
      var p = peerOf(id); if (p.pc || t < p.next || busy >= 10) return;
      var mine = s.id < id; if (!mine && !p.beg) return;
      if (!path(id)) {
        if (!s.joined || t < s.calm) return;
        if (hubs[id] || hubs[s.id]) { if (!s.postRate(true)) return; }
        else if (t - Math.max(o.since, s.joinedSince) < 8000 || load() > 35 || !s.slow()) return;
      }
      if (mine) { busy++; offer(p); } else { p.beg = 0; sig(id, { r: 1 }); }
    });
  }

  /* ---------- positions ---------- */
  function setPos(o) {
    var s = S, t = now(); if (!s || !o) return;
    var c = s.hist[s.hist.length - 1]; if (c && t - c.t < POS_MS - 6 && t >= c.t) return;
    var q = { t: Math.round(t), x: +o.x || 0, y: +o.y || 0, z: +o.z || 0, w: +o.w || 0, v: +o.v || 0, i: +o.i || 0 }; if (!goodPos(q)) return;
    if (c && q.t <= c.t) s.hist = []; s.hist.push(q); if (s.hist.length > 70) s.hist.shift(); s.posAt = Date.now();
    if (api.PAID) return;
    var buf = null; for (var k in s.peers) { var p = s.peers[k]; if (p.open) { if (!buf) buf = write(s.hist.slice(-2)); try { if (p.pos.bufferedAmount < 3000) p.pos.send(buf); } catch (e) {} } }
  }
  function goodPos(q) { return num(q.x, 1e7) && num(q.y, 1e7) && num(q.z, 1e7) && num(q.w, 1e4) && num(q.v, 1e5) && num(q.i, 1e5) && num(q.t, 1e14); }
  function write(l) { // 1 byte kind, then per position 8 + 6 x 4 bytes. Two positions: one lost packet does no harm
    var b = new ArrayBuffer(1 + l.length * 32), d = new DataView(b); d.setUint8(0, 1);
    l.forEach(function (q, k) { var o = 1 + k * 32; d.setFloat64(o, q.t); [q.x, q.y, q.z, q.w, q.v, q.i].forEach(function (v, j) { d.setFloat32(o + 8 + j * 4, v); }); }); return b;
  }
  function packet(p, b) {
    if (!(b instanceof ArrayBuffer) || b.byteLength < 33 || b.byteLength > 200) return;
    var s = S, u = new Uint8Array(b), o = 1, id = p.id, k;
    if (u[0] === 2) { id = String.fromCharCode.apply(null, u.subarray(1, 9)); o = 9; if (s.via[id] !== p.id) return; } else if (u[0] !== 1) return;
    if ((b.byteLength - o) % 32) return;
    var d = new DataView(b), l = []; for (; o < b.byteLength; o += 32) l.push({ t: d.getFloat64(o), x: d.getFloat32(o + 8), y: d.getFloat32(o + 12), z: d.getFloat32(o + 16), w: d.getFloat32(o + 20), v: d.getFloat32(o + 24), i: d.getFloat32(o + 28) });
    if (s.blocked[id]) return;
    if (id !== p.id) heard(id);
    if (!arrive(id, l, u[0]) || u[0] !== 1) return;
    var f = null; for (k in s.peers) { var q = s.peers[k]; if (q.open && k !== id && q.relay[id] && Date.now() - q.relayAt < 6000) { if (!f) { f = new Uint8Array(b.byteLength + 8); f[0] = 2; for (var j = 0; j < 8; j++) f[1 + j] = id.charCodeAt(j); f.set(u.subarray(1), 9); } try { if (q.pos.bufferedAmount < 3000) { q.pos.send(f); s.relayN++; } } catch (e) {} } }
  }
  function arrive(id, l, src) {
    var s = S, r = s.riders[id], L = mono(), fresh = false; if (id === s.id || !s.people[id]) return false;
    if (!r) r = s.riders[id] = { buf: [], need: [], D: 0, head: 0, at: 0, last: 0, src: 0, out: null, ex: 0, ey: 0, ez: 0 };
    var prev = r.buf.length ? r.buf[r.buf.length - 1].t : 0;
    l.forEach(function (q) {
      if (!goodPos(q) || s.synced && q.t > now() + 3000) return;
      var n = r.buf.length ? r.buf[r.buf.length - 1].t : 0;
      if (n && q.t < n - 10000) { r.buf = []; r.need = []; r.head = 0; n = prev = 0; }       // his clock has been set: start again
      if (q.t > n) { r.buf.push(q); fresh = true; }
    });
    if (!fresh) return false;
    while (r.buf.length > 90 || r.buf.length > 2 && r.buf[1].t < r.buf[r.buf.length - 1].t - 6000) r.buf.shift();
    var nw = r.buf[r.buf.length - 1].t; r.src = src;
    if (prev && L - r.at < 5000 && nw - prev < 6000) r.need.push([L, L - prev]); else { r.need = [[L, L - nw + (src === 3 ? s.period + 300 : 110)]]; }  // how far behind the playback must be so that it never runs dry
    r.need = r.need.filter(function (x, i) { return L - x[0] < (src === 3 ? 9000 : 7000) || i >= r.need.length - 3; }).slice(-80);
    if (r.need.length > 12 && src < 3) { var a = r.need.slice(-40).map(function (x) { return x[1]; }).sort(function (x, y) { return x - y; }); r.D = a[Math.floor(a.length * .93)] + 15; }
    else r.D = Math.max.apply(null, r.need.map(function (x) { return x[1]; })) + 25;
    if (src === 3) r.D = Math.max(r.D, L - nw + s.period + 90);           // when the next bundle is due
    r.at = L; r.fresh = true; return true;
  }
  function curve(a, b, c, d, t) { // through b and c, bent by their neighbours; times are not even
    var h = c.t - b.t, u = (t - b.t) / h, u2 = u * u, u3 = u2 * u, r = {};
    ['x', 'y', 'z'].forEach(function (k) { var m0 = a ? (c[k] - a[k]) / (c.t - a.t) * h : c[k] - b[k], m1 = d ? (d[k] - b[k]) / (d.t - b.t) * h : c[k] - b[k]; r[k] = (2 * u3 - 3 * u2 + 1) * b[k] + (u3 - 2 * u2 + u) * m0 + (3 * u2 - 2 * u3) * c[k] + (u3 - u2) * m1; });
    var w = (c.w - b.w) % 6.283185307; if (w > Math.PI) w -= 6.283185307; if (w < -Math.PI) w += 6.283185307;
    r.w = b.w + w * u; r.v = b.v + (c.v - b.v) * u; r.i = b.i + (c.i - b.i) * u; return r;
  }
  function jump(a, b) { var d = Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z); return d > 300 && d > (Math.max(a.v, b.v) * 2.5 + 1500) * Math.max(.03, (b.t - a.t) / 1000); } // put back after a fall: not a flight across the map
  function at(r, t) {
    var b = r.buf, n = b.length, k = n - 1; if (t >= b[k].t) {
      var z = b[k], y = b[k - 1], e = Math.min(t - z.t, 220) / 1000; if (!y || jump(y, z) || z.t - y.t > 600) return { x: z.x, y: z.y, z: z.z, w: z.w, v: z.v, i: z.i };
      var h = (z.t - y.t) / 1000; return { x: z.x + (z.x - y.x) / h * e, y: z.y + (z.y - y.y) / h * e, z: z.z + (z.z - y.z) / h * e, w: z.w, v: z.v, i: z.i };
    }
    while (k > 0 && b[k].t > t) k--; if (t <= b[0].t || k >= n - 1) { var f = b[t <= b[0].t ? 0 : n - 1]; return { x: f.x, y: f.y, z: f.z, w: f.w, v: f.v, i: f.i }; }
    var p = b[k], q = b[k + 1]; if (jump(p, q)) return { x: p.x, y: p.y, z: p.z, w: p.w, v: p.v, i: p.i, cut: k };
    return curve(k && !jump(b[k - 1], p) ? b[k - 1] : null, p, q, b[k + 2] && !jump(q, b[k + 2]) ? b[k + 2] : null, t);
  }
  function sample(id) {
    var s = S, r = s && s.riders[id]; if (!r || !r.buf.length) return null;
    var L = mono(), want = L - r.D, dt = Math.min(L - r.last, 1000), nw = r.buf[r.buf.length - 1].t, o; if (L - r.at > 15000) return null;
    if (dt > 0 || !r.head) {
      var old = r.head, before = r.out && r.fresh && old ? at(r, old) : null;
      if (before && r.edge) { r.ex = r.out.x - before.x; r.ey = r.out.y - before.y; r.ez = r.out.z - before.z; if (Math.hypot(r.ex, r.ey, r.ez) > 500) r.ex = r.ey = r.ez = 0; } // guessed ahead, and now the truth is here: glide over to it
      r.fresh = false;
      if (!old || Math.abs(want - old) > 3000 || L - r.last > 1000) r.head = want; else { var g = (want - old - dt) / 900; r.head = old + dt * (1 + Math.max(-.35, Math.min(.35, g))) * (r.src === 3 ? Math.max(.12, Math.min(1, (nw + 150 - old) / 700)) : 1); }   // running dry: slow down gently, do not freeze
      if (r.head > nw + 220) r.head = nw + 220; r.last = L; var e = Math.exp(-dt / 110); r.ex *= e; r.ey *= e; r.ez *= e;
    }
    o = at(r, r.head); r.edge = r.head > nw; o.x += r.ex; o.y += r.ey; o.z += r.ez; r.out = { x: o.x, y: o.y, z: o.z };
    return { x: o.x, y: o.y, z: o.z, w: o.w, v: o.v, i: o.i, age: Math.max(0, Math.round(now() - r.head)), direct: r.src === 1 };
  }
  function latest(id) { var r = S && S.riders[id]; if (!r || !r.buf.length) return null; var q = r.buf[r.buf.length - 1]; return { x: q.x, y: q.y, z: q.z, w: q.w, v: q.v, i: q.i, t: q.t }; }

  /* positions through the service: riders without a way to the referee put theirs into their own inbox, where the referee listens; the referee sends one
     bundle with everybody to those who lack somebody. Each carries the way since the last one, so the picture is late but smooth. */
  function pick(l, after) { var o = [], z = l.length - 1; for (var k = 0; k <= z; k++) if (l[k].t > after && (k === z || !o.length || l[k].t - o[o.length - 1].t > 170)) o.push(l[k]); return o.slice(-24); }
  function thin(l, base) { return l.map(function (q) { return [q.t - base, Math.round(q.x), Math.round(q.y), Math.round(q.z), Math.round(q.w * 1000) / 1000, Math.round(q.v), Math.round(q.i * 100) / 100]; }); }
  function thick(l, base) { if (!Array.isArray(l) || !num(base, 1e14)) return []; return l.slice(0, 26).filter(Array.isArray).map(function (a) { return { t: base + a[0], x: a[1], y: a[2], z: a[3], w: a[4], v: a[5], i: a[6] }; }).filter(goodPos); }
  function uplink(f, d) {
    var s = S; settle('u', f); if (Array.isArray(d.m)) d.m.slice(0, 40).forEach(function (x) { if (good(x) && !x.s && s.seen[keyOf(x)] && s.echo.length < 40) s.echo.push(keyOf(x)); });   // had it: only say so
    words_(d.m); if (!num(d.t, 1e14)) return; if (num(d.k, 1e14)) s.clocks[f] = [d.k, now()]; if (d.w) s.want[f] = Date.now(); if (d.y) s.needs[f] = Date.now();
    if (Array.isArray(d.o)) d.o.slice(0, 6).forEach(function (x) { if (Array.isArray(x) && typeof x[0] === 'string' && ID.test(x[0]) && size(x[1]) < 9000) route(f, x[0], x[1]); });
    if (!isOpen(f) && Array.isArray(d.s)) arrive(f, thick(d.s, d.t), 3);
  }
  function bundle(f, d, room) {
    var s = S, t = Date.now(); if (!obj(d)) return;
    if (room) { if (t - s.anyAt > 7500) s.quietAt = t; s.anyAt = t; if (num(d.u, 200) && d.u > 0) s.load.push([t, d.u, true]); if (Array.isArray(d.g)) { book('x', '', ears(), true); d.g.slice(0, MAX).forEach(function () { book('x', '', 2, true); }); } }   // whoever takes over as referee knows what is on its way
    if (num(d.p, 9000) && d.p >= 200) { s.period = d.p; s.periodAt = t; }
    if (num(d.c, 30000) && d.c > 0) s.calm = Math.max(s.calm, t + d.c);
    if (Array.isArray(d.l)) { var in_ = d.l.indexOf(s.id) >= 0; if (in_) s.linkAt = t; if (f === refId()) { s.frameAt = t; s.linked = in_; } }
    if (f === refId() && obj(d.k) && Array.isArray(d.k[s.id])) clock(f, d.k[s.id][0], d.k[s.id][1], d.a);
    var has = map(); if (Array.isArray(d.h)) d.h.slice(0, 80).forEach(function (k) { has[k] = 1; }); if (Array.isArray(d.m)) d.m.slice(0, 40).forEach(function (x) { if (good(x)) has[keyOf(x)] = 1; }); s.out = s.out.filter(function (x) { return !has[keyOf(x.d)]; });
    words_(d.m); if (f === refId()) digest(f, d.h);
    if (room && Array.isArray(d.o)) d.o.slice(0, 12).forEach(function (x) { if (Array.isArray(x) && x[1] === s.id && typeof x[0] === 'string' && ID.test(x[0]) && x[0] !== s.id && !s.blocked[x[0]]) { heard(x[0]); signal(x[0], x[2]); } });
    if (room && !(s.synced && now() - d.a > GRANT_MS - 700)) {                                                                          // too late: he no longer counts on it
      if (Array.isArray(d.i) && d.i.indexOf(s.id) >= 0 && (s.trackDue || !s.pres[s.id])) track();
      if (Array.isArray(d.g) && d.g.indexOf(s.id) >= 0) handIn();
    }
    if (Array.isArray(d.r)) d.r.slice(0, MAX).forEach(function (x) { if (Array.isArray(x) && typeof x[0] === 'string' && ID.test(x[0]) && x[0] !== s.id && !isOpen(x[0]) && !s.via[x[0]] && !s.blocked[x[0]]) { if (x[0] !== f && x[2] && x[2].length) heard(x[0]); arrive(x[0], thick(x[2], x[1]), 3); } });
  }
  function linkedAny() { for (var k in S.boxes) if (S.boxes[k].keep && S.boxes[k].joined) return true; return false; }   // nobody can hand in anything: then speak seldom
  function reach(id) { return isOpen(id) || !!S.via[id]; }
  function service() {
    var s = S, t = Date.now(), T = now(), ref = refId(), riding = t - s.posAt < 600, k; if (!s.joined || heads() < 2) return;
    if (!api.PAID && !s.signedOnce) { for (k in s.boxes) if (s.boxes[k].keep) { s.boxes[k].keep = false; dropBox(k); } s.frames = false; return; }     // nobody knows me yet, so I cannot speak for all
    if (api.PAID) { if (riding && t - s.upAt > 195) { s.upAt = t; var l0 = pick(s.hist, s.upT); if (l0.length) { s.upT = l0[l0.length - 1].t; push(s.room, 'q', { f: s.id, t: l0[0].t, s: thin(l0, l0[0].t) }); billed(heads()); } } return; }
    if (ref !== s.id) {
      for (k in s.boxes) if (s.boxes[k].keep) { s.boxes[k].keep = false; dropBox(k); }
      var lack = false; for (k in s.people) if (k !== s.id && !reach(k) && t - s.people[k].since > 5000) lack = true;
      if (isOpen(ref)) { if (lack && t - s.upAt > 4000) { s.upAt = t; ctl(s.peers[ref], { k: 'w' }); } return; }
      if (s.rtc && s.people[ref] && s.people[ref].rtc && t - Math.max(s.joinedSince, s.people[ref].since) < 5000 || !lack || !s.inbox.joined) return;
      if (reach(ref) || t - Math.max(s.linkAt, s.quietAt, s.joinedSince, s.refSince) > (t < s.calm ? 9000 : 5000)) { if (!s.lone) s.lone = t + (reach(ref) ? 0 : rnd(0, heads() * 300)); if (t > s.mute && t > s.lone && t > s.knockAt && !s.trackDue) { s.knockAt = t + rnd(1, 2) * (reach(ref) ? 4000 : heads() * 300 + 3000); knock(0); } } else s.lone = 0; return;
    }
    var off = [], line = [], any = riding;
    for (k in s.people) if (k !== s.id) {
      var o = s.people[k], dark = !isOpen(k) && !s.via[k] && (!o.rtc || !s.rtc || t - o.since > 5000), need = t - (s.needs[k] || 0) < 12000;
      if (dark || need && !isOpen(k)) { var bx = s.boxes[k]; if (!bx) { if (t >= s.restOnly && t - (s.links[k] || 0) > 5000) { s.links[k] = t; bx = s.boxes[k] = topicOf(s.topic + ':i:' + k); bx.keep = true; joinTopic(bx); } } else bx.keep = true; off.push(k); }
      else { if (s.boxes[k] && s.boxes[k].keep) { s.boxes[k].keep = false; if (s.boxes[k].joined) dropBox(k); } if (need) line.push(k); }
      if (s.riders[k] && mono() - s.riders[k].at < 3000) any = true;
    }
    var o2 = order(), yield_ = t - s.otherAt < 4000 && o2.indexOf(s.other) >= 0 && o2.indexOf(s.other) < o2.indexOf(s.id) && s.otherAt > s.refSince + 1500;
    s.frames = off.length > 0 && !yield_; if (!s.frames) { s.words.forEach(function (d) { if (d.f === s.id) s.out.push({ d: d, at: t, up: 0 }); }); s.words = []; s.soft = []; }
    if (yield_ || !off.length && !line.length) { s.per = 0; return; }
    // two may speak for a moment when the referee changes: each then takes little more than half
    // the book decides when: what may still land in the same second, this frame and what it allows must stay within the budget
    var N = ears(true), news = s.words.length || s.soft.length || off.length && (s.post.length || Object.keys(s.want).length), free = MAX * 9, gap = off.length ? !linkedAny() && !Object.keys(s.want).length && !s.post.length ? 3000 : news ? 600 : any ? 700 : 900 : 450, slow = t < s.calm; for (k in s.want) if (t - s.want[k] > 40000) delete s.want[k];
    if (t - s.bunAt < gap) return;
    if (off.length && t - s.lastFrame > 6000) { if (!s.listen || t - s.listen > 4000) s.listen = t + (t - s.refSince < 4000 ? rnd(100, 700) : rnd(300, 1800)); if (t < s.listen) return; }   // the first word: listen whether somebody else speaks already
    var g = [], sign = [], cost = 0, each = 2, linked = off.filter(function (k) { return s.boxes[k] && s.boxes[k].joined; });
    if (off.length) {
      free = (t - s.otherAt < 4000 || t - s.refSince < 3000 && t - s.joinedSince > 8000 || t - s.listen < 3500 ? 46 : BUDGET) - owe() - N; if (open_('f')) return;
      var call = linked.filter(function (k) { return !open_('u', k); }).sort(function (a, b) { return (s.called[a] || 0) - (s.called[b] || 0); }); each = t - s.refSince < 70000 && s.refWas ? 3 : 2; var least = each * Math.min(call.length, 8);   // the referee before me may hang on and still listen to every inbox
      if (!news && free < least && !Object.keys(s.want).length) return;
      var who = Object.keys(s.want).filter(function (k) { return !s.pres[k] || s.people[k]; }).concat(slow ? Object.keys(s.people).filter(function (k) { return k !== s.id && !s.pres[k] && !s.want[k]; }) : []).filter(function (k) { return !open_('t', k) && t - (s.signed[k] || 0) > 4000; }).sort(function (a, b) { return (s.signed[a] || 0) - (s.signed[b] || 0); });
      if (who.length) { least = Math.min(least, 4); if (free < N + 2 + least && t - s.bunAt < 2600) return; }
      if (free < 0) return;
      while (who.length && sign.length < 2 && free - N - 2 >= least) { k = who.shift(); s.signed[k] = t; sign.push(k); free -= N + 2; cost += N + 2; }
      while (call.length && free >= each) { k = call.shift(); s.called[k] = t; g.push(k); free -= each; cost += each; }
    }
    if (s.lastFrame && t - s.lastFrame < 5000) s.per = Math.round(s.per ? s.per * .7 + (t - s.lastFrame) * .3 : t - s.lastFrame); s.lastFrame = s.bunAt = t;
    var d = { f: s.id, a: Math.round(T), c: slow ? s.calm - t : 0, l: linked }, n = 0, r = [], c = {}; news = false;
    if (s.words.length) { d.m = []; news = true; while (s.words.length && d.m.length < 24 && (n += size(s.words[0])) < 40000) d.m.push(s.words.shift()); }
    if (s.soft.length) { d.m = (d.m || []).concat(s.soft.splice(0, 12)); s.soft = []; }
    if (off.length) { s.post = s.post.filter(function (x) { return t - x.at < 12000; }); if (s.post.length) d.o = s.post.splice(0, 10).map(function (x) { return [x.from || s.id, x.to, x.d]; }); }
    if (riding) add(s.id, s.hist); for (k in s.riders) add(k, s.riders[k].buf);
    for (k in s.clocks) c[k] = s.clocks[k].map(Math.round); s.clocks = map(); d.p = Math.max(450, Math.min(4000, s.per || 1300)); d.r = r; d.k = c; d.h = keys(30000, 40).concat(s.echo.splice(0)); if (g.length) d.g = g; if (sign.length) d.i = sign; if (cost) d.u = cost;
    function add(id, buf) { var l = pick(buf, Math.max(s.bunT[id] || 0, T - 4000)); if (!l.length) return; s.bunT[id] = l[l.length - 1].t; r.push([id, l[0].t, thin(l, l[0].t)]); }
    for (k in s.peers) if (isOpen(k)) ctl(s.peers[k], { k: 'b', d: d });
    if (!off.length) return;
    var no = push(s.room, 'b', d); if (!no) return; billed(N, true); if (cost) s.load.push([t, cost, true]);
    if (s.acks || s.unsure < 3) { book('f', no, N); if (!s.acks) s.unsure++; } else book('f', no, N, true);                              // a service that confirms nothing: count from now
    g.forEach(function (k) { book('u', k, each); }); sign.forEach(function (k) { book('t', k, N + 2); });
    if (news) s.unacked[no] = { at: t, many: d.m.filter(function (x) { return !x.s; }) };
  }

  /* ---------- the clockwork ---------- */
  function tick() {
    var s = S, t = Date.now(), k, p; if (!s) return;
    if (t - s.tickAt > 250) s.mute = t + rnd(150, 600);                                       // this phone stood still: first hear what the others said meanwhile
    if (t - s.tickAt > 3500 || t < s.tickAt - 1000) wake(); s.tickAt = t;
    if (refId() !== s.id && s.synced) { var d = s.goal - s.off; s.off += Math.max(-4, Math.min(4, d)); }
    flush(); posts(); if (s.rest.length) rest();
    if (s.trackDue && t > s.trackDue && s.joined) signing();
    if (s.ws) { // is the line to the service still there?
      if (s.opening && t - s.opening > 9000) return lost();
      if (s.beatWait && t > s.beatWait) return lost();
      if (s.ws.readyState === 1 && t - s.beatAt > 7000) beat(6000);
      if (s.joined && !s.inbox.joined && t - s.inbox.at > 5000) joinTopic(s.inbox);
    }
    for (k in s.boxes) if (!s.boxes[k].joined && t - s.boxes[k].at > 3500) dropBox(k, true);
    service();
    if (t - s.slowAt < 480) return; s.slowAt = t;
    for (k in s.people) if (!s.pres[k] && k !== s.id || s.full) { peopleChanged(); break; }
    for (k in s.peers) { p = s.peers[k]; if (p.open) { if (t - p.lastIn > 6000) { drop(p); p.next = t + rnd(200, 900); if (!(s.id < k)) p.beg = 1; } else if (t - (p.pingAt || 0) > 950) { p.pingAt = t; ping(p); } } }
    plan(); relays();
    var ref = refId(); if (ref !== s.id && !isOpen(ref) && t - s.clockAt > (s.synced ? 45000 : 4000) && (path(ref) || s.joined && t - s.anyAt > 10000) && s.people[ref]) { s.clockAt = t + (path(ref) ? 0 : rnd(0, heads() * 250)); sig(ref, { t: t }); }
    if (s.askDue && t > s.askDue) { s.askDue = 0; for (k in s.miss) if (s.seen[k]) delete s.miss[k]; if (Object.keys(s.miss).length && (s.people[s.askWho] || isOpen(s.askWho))) ask(s.askWho); }
    if (s.askAt && t > s.askAt) { s.askAt = s.askMore ? t + rnd(2500, 3500) : 0; s.askMore = 0; var l = Object.keys(s.peers).filter(isOpen), w = l.length ? l[Math.floor(rnd(0, l.length))] : ref !== s.id ? ref : order().filter(function (x) { return x !== s.id; })[0]; if (w) ask(w); }
    if (t - s.sweep > 10000) { s.sweep = t; s.early = map(); for (k in s.seen) if (t - s.seen[k] > 150000) delete s.seen[k]; for (k in s.miss) if (s.seen[k] || t - s.miss[k] > 25000) delete s.miss[k]; for (k in s.unacked) if (t - s.unacked[k].at > KEEP_MS) delete s.unacked[k]; s.log = s.log.filter(function (x) { return t - x.at < KEEP_MS; }); for (k in s.told_) if (t - s.told_[k] > 9000) delete s.told_[k]; for (k in s.told) if (!s.people[k]) delete s.told[k]; }
    s.meter.push([t, s.sentN, s.recvN]); while (s.meter.length > 11) s.meter.shift();
  }
  function relays() {
    var s = S, by = map(), t = Date.now(), k, n = 0; if (t - s.relAt < 950) return; s.relAt = t;
    for (k in s.people) if (k !== s.id && !isOpen(k)) { var y = s.via[k] && s.peers[s.via[k]], ok = y && y.open && y.nbr.indexOf(k) >= 0; if (!ok) { y = path(k); if (y) s.via[k] = y.id; else delete s.via[k]; } if (y) (by[y.id] || (by[y.id] = [])).push(k); }
    for (k in s.peers) { var p = s.peers[k]; if (p.open) { if (by[k] || p.asks) ctl(p, { k: 'r', i: by[k] || [] }); p.asks = !!by[k]; if (t - p.relayAt < 6000) n += Object.keys(p.relay).length; } } s.relays = n;
  }
  function beat(ms) { var s = S; s.beatAt = Date.now(); if (raw('phoenix', 'heartbeat', {})) s.beatWait = s.beatWait || Date.now() + ms; }
  /** the phone was asleep, or it changed from Wi-Fi to mobile: check every line now and do not wait for it to fail */
  function wake() {
    var s = S, t = Date.now(); if (!s || t - s.wakeAt < 2500) return; s.wakeAt = t; s.tickAt = t;
    if (s.ws && !s.joined && s.opening && t - s.opening > 2000) { lost(); clearTimeout(s.wsT); s.wsT = setTimeout(connect, rnd(0, 300)); } else if (s.ws && s.ws.readyState === 1) beat(3000); else { if (s.ws && s.ws.readyState > 1) { s.ws.onclose = null; s.ws = null; s.joined = false; } if (!s.ws && t > s.calm) { s.tries = 0; clearTimeout(s.wsT); s.wsT = setTimeout(connect, rnd(0, 300)); } }
    for (var k in s.peers) { var p = s.peers[k]; if (p.open) { p.lastIn = Math.max(p.lastIn, t - 3000); ping(p); } else if (!p.pc) { p.fails = 0; p.next = t + rnd(300, 1500); if (!(s.id < k)) p.beg = 1; } }
    if (s.everJoined) s.askAt = t + rnd(1200, 1800);
  }
  function seen() { if (document.visibilityState === 'visible') wake(); }
  function hide() { if (S && S.ws) { var s = S; try { s.ws.close(); } catch (e) {} s.ws.onclose = null; s.ws = null; s.joined = false; s.room.joined = s.inbox.joined = false; s.boxes = map(); s.tries = 0; clearTimeout(s.wsT); s.wsT = setTimeout(connect, 1500); } } // the page is being left: tell the others at once
  function listen(yes) {
    var f = yes ? 'addEventListener' : 'removeEventListener', c = navigator.connection;
    document[f]('visibilitychange', seen); window[f]('online', wake); window[f]('pageshow', seen); window[f]('pagehide', hide); if (c && c[f]) c[f]('change', wake);
  }

  /* ---------- for the others ---------- */
  api.open = function (o) {
    if (S) api.close(); if (!o || !ID.test(o.id) || !/^[\w-]{1,60}$/.test(o.topic)) throw new Error('RaceNet.open: topic or id is wrong');
    var t = Date.now(), s = S = {
      topic: o.topic, id: o.id, meta: o.meta === undefined ? null : o.meta, url: (o.url || HOST).replace(/\/+$/, ''), key: o.key || KEY, ice: o.ice || STUN, boot: Math.random().toString(36).slice(2, 7) || 'x',
      room: topicOf(o.topic, true), inbox: topicOf(o.topic + ':i:' + o.id), boxes: map(), rtc: typeof window.RTCPeerConnection === 'function', ref: 0, ws: null, wsT: 0, tries: 0, status: '', joined: false, everJoined: false, joinedSince: t, calm: 0, opening: 0, gone: 0,
      pres: map(), people: map(), pubSig: '', tracked: false, tracks: [], trackDue: 0, t: t, blocked: map(), rates: map(), referee: null, full: false,
      seq: 0, hold: 0, out: [], unacked: map(), log: [], seen: map(), miss: map(), told: map(), told_: map(), bossTill: 0, refSince: 0, waitTill: 0, asked: 0, askDue: 0, askWho: null, other: null, otherAt: 0, askAt: 0, askMore: 0, rest: [], restOnly: 0, post: [], postRate: bucket(3, 3), slow: bucket(.25, 1), softRate: bucket(.5, 2),
      off: lastOff, goal: 0, synced: false, ticks: [], ticksOf: null, clockAt: 0, clocks: map(), peers: map(), via: map(), riders: map(), hist: [], posAt: 0, needs: map(), ups: map(), links: map(), bunT: map(), bunAt: 0, planAt: 0, frameAt: 0, linked: false, frames: false, words: [], soft: [], handAt: 0, per: 0, perWas: 0, upNext: 0, upAt: 0, upT: 0, period: 1500, periodAt: 0, relAt: 0, relays: 0, relayN: 0, early: map(),
      load: [], sentN: 0, recvN: 0, meter: [], tickAt: t, slowAt: 0, sweep: t, wakeAt: 0, led: [], acks: 0, unsure: 0, want: map(), signed: map(), called: map(), echo: [], softOut: [], anyAt: 0, quietAt: 0, linkAt: 0, knockAt: 0, lone: 0, lastSign: 0, signedOnce: false, listen: 0, mute: 0, waited: false, lastKnock: 0, refWas: null, heardSign: [], postAt: 0, lastFrame: 0, cutAt: 0, beatAt: t, beatWait: 0
    };
    s.softRate(); listen(true); s.timer = setInterval(tick, 50); s.wsT = setTimeout(connect, rnd(0, 250)); setStatus('connecting');
  };
  api.close = function () {
    var s = S; if (!s) return; listen(false); clearInterval(s.timer); clearTimeout(s.wsT); for (var k in s.peers) drop(s.peers[k]);
    if (s.ws) { if (s.joined) s.out.slice(-3).forEach(function (x) { push(s.room, 'm', x.d); }); if (s.joined) raw(s.room.name, 'phx_leave', {}, s.room.ref); s.ws.onclose = s.ws.onmessage = s.ws.onopen = null; try { s.ws.close(); } catch (e) {} }
    lastOff = s.off; S = null;
  };
  api.on = function (ev, f) { (on[ev] || (on[ev] = [])).push(f); };
  api.off = function (ev, f) { on[ev] = (on[ev] || []).filter(function (x) { return x !== f; }); };
  api.send = send;
  api.setMeta = function (m) { if (!S || size(m) > 600) return false; if (JSON.stringify(m) === JSON.stringify(S.meta)) return true; S.meta = m; if (S.tracked) { S.trackDue = Date.now() + (S.tracks.length > 2 ? 4000 : 150); } return true; };
  api.setPos = setPos; api.sample = sample; api.latest = latest; api.now = now; api.people = people;
  api.synced = function () { return !!S && (S.synced || S.joined && refId() === S.id); };
  api.setReferee = function (id) { if (S && S.referee !== id) { var t = Date.now(); if (refId() === S.id) S.bossTill = t + 4000; if (S.frames || t - S.frameAt < 8000) S.waitTill = t + 2500;   // the others say nothing to the room until the new one speaks
     S.words.forEach(function (d) { S.out.push({ d: d, at: Date.now(), up: 0 }); }); S.words = []; S.refWas = S.referee && S.referee !== S.id ? S.referee : null; S.referee = id || null; S.clockAt = Date.now() - (S.synced ? 45000 : 4000) + rnd(300, S.synced ? 9000 : 3000); S.per = 0; S.refSince = t; S.bunAt = t + rnd(0, 700); S.planAt = 0; S.frameAt = 0; S.linked = false; S.frames = false; S.out.forEach(function (x) { x.up = 0; }); } };
  api.direct = function (id) { return !!S && isOpen(id); };
  /** ms since anything was heard of him, by whatever way */
  api.heard = function (id) { return !S ? Infinity : id === S.id ? 0 : S.people[id] ? Date.now() - S.people[id].heard : Infinity; };
  /** take no notice of this person any more (removed by the host) */
  api.block = function (id, yes) { if (!S || id === S.id) return; if (yes === false) delete S.blocked[id]; else S.blocked[id] = 1; peopleChanged(); };
  api.stats = function () {
    if (!S) return null; var s = S, m = s.meter, a = m[0], z = m[m.length - 1], dt = m.length > 1 ? (z[0] - a[0]) / 1000 : 1, open = Object.keys(s.peers).filter(isOpen);
    return { sent: a ? (z[1] - a[1]) / dt : 0, received: a ? (z[2] - a[2]) / dt : 0, sentTotal: s.sentN, receivedTotal: s.recvN, direct: open.length, relayed: Object.keys(s.via).length, forwarded: s.relayN, load: load(), offset: s.off, synced: api.synced(), status: s.status, waiting: s.out.length };
  };
  window.RaceNet = api;
})();
