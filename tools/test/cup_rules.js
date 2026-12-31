#!/usr/bin/env node
/* Does every cup of the family race reach a winner?   node tools/test/cup_rules.js [how many cups] [seed]
   First the rules one by one, then thousands of whole cups with 2 to 24 pretend phones on a pretend network that loses, delays and mixes up messages, while phones
   leave, come back, load the page again, fall asleep, the host disappears and a stranger sends forged messages. All with pretend time, so it takes seconds. */
'use strict';
const R = require('../../race/rules.js'), assert = require('assert'), T = R.T, CUPS = +process.argv[2] || 1500, SEED = +process.argv[3] || 1;
let checks = 0; const ok = (what, yes, more) => { checks++; if (!yes) { console.error('WRONG  ' + what, more === undefined ? '' : more); process.exit(1); } }, same = (what, a, b) => ok(what, JSON.stringify(a) === JSON.stringify(b), JSON.stringify(a) + ' instead of ' + JSON.stringify(b));
const pid = i => 'rider' + String(i).padStart(3, '0'), folk = n => Array.from({ length: n }, (_, i) => ({ id: pid(i), name: 'N' + i, color: i }));

/* ---------- the rules one by one ---------- */
same('18 people', R.places(18), [14, 9, 4, 1]); same('12 people', R.places(12), [9, 6, 3, 1]); for (const n of [5, 6, 7]) ok('three rounds with ' + n, R.places(n).length === 3); for (const n of [1, 2, 3, 4]) same('one final with ' + n, R.places(n), [1]);
for (let n = 2; n <= 24; n++) { const p = [n, ...R.places(n)]; ok('somebody goes out in every round with ' + n, p.every((q, i) => !i || q < p[i - 1])); ok('the last round is the last track', R.ROUNDS[R.tracks(p.length - 1).slice(-1)[0]].map === 'cup_4'); }
{
  const run = (n, prog) => { let s = R.reduce(null, { t: 'start', cup: 'c1', people: folk(n), now: 1000 }), now = 1000; const tick = d => s = R.reduce(s, { t: 'tick', now: now += d, prog }); return { get s() { return s; }, set s(v) { s = v; }, get now() { return now; }, tick, go() { tick(T.load); tick(T.count); }, fin(i, ms) { s = R.reduce(s, { t: 'fin', id: pid(i), cup: 'c1', round: s.round, ms, now }); } }; };
  let c = run(18); same('starts loading', [c.s.phase, c.s.map, c.s.places], ['load', 'cup_1', 14]); c.tick(T.load - 1); ok('at most 12 seconds of loading', c.s.phase === 'load'); c.tick(1); ok('then 3-2-1', c.s.phase === 'count'); c.tick(T.count); ok('then the race', c.s.phase === 'race');
  c.tick(40000); for (let i = 0; i < 13; i++) c.fin(i, 38000 + i); c.fin(3, 20000); ok('only the first finish of a rider counts', c.s.fin.length === 13 && c.s.fin[3][1] === 38003);
  c.fin(13, 39900); c.tick(300); c.fin(14, 39000); c.fin(15, 39900); c.fin(16, 38013); ok('still open for a moment', c.s.phase === 'race'); c.tick(T.grace - 300);
  same('better times on their way count, 14 go through', [c.s.phase, c.s.alive.length, c.s.alive.slice(12)], ['result', 14, [pid(12), pid(16)]]); same('places of those who are out', c.s.out, [[pid(17), 0, 18], [pid(15), 0, 17], [pid(13), 0, 16], [pid(14), 0, 15]]);
  c = run(4); c.go(); c.tick(30000); c.fin(2, 29000); c.fin(1, 29000); c.tick(T.grace); same('exactly the same time: one winner, all ranked', [c.s.phase, c.s.ranks[0], c.s.ranks.length], ['podium', pid(2), 4]);
  c = run(18, Object.fromEntries(folk(18).map((p, i) => [p.id, i / 20]))); c.go(); c.tick(T.limit); ok('waits a moment at the end', c.s.phase === 'race'); c.tick(T.grace); same('nobody finishes: the furthest go through', c.s.alive, folk(18).slice(4).map(p => p.id).reverse());
  c = run(18); c.go(); c.tick(30000); for (const [ms, why] of [[5000, 'too fast'], [50000, 'later than now'], [NaN, 'no number'], ['29000', 'a word'], [T.limit + T.over + 1, 'too late']]) { c.fin(1, ms); ok('no finish: ' + why, !c.s.fin.length); } c.tick(60000); c.fin(1, 20000); ok('no finish: reported a minute late', !c.s.fin.length);
  { /* whoever is on the way may finish, also when the time is up or all places are taken */
    const wait = (c, d, ids) => { c.s = R.reduce(c.s, { t: 'tick', now: c.now + d, still: ids.map(pid) }); };
    c = run(6); c.go(); c.tick(T.limit - 1000); c.fin(0, 90000); c.fin(1, 91000); c.tick(1000 + T.grace - 1); wait(c, 1, [4, 5]); ok('time is up: open while somebody rides', c.s.phase === 'race');
    c.s = R.reduce(c.s, { t: 'tick', now: c.now + 20000, still: [pid(4), pid(5)] }); c.s = R.reduce(c.s, { t: 'fin', id: pid(5), cup: 'c1', round: 0, ms: T.limit + 21000, now: c.now + 20000 }); ok('a finish after the time counts', c.s.fin.length === 3 && c.s.fin[2][0] === pid(5)); ok('and passes the check of the others', !!R.clean(Object.assign({}, c.s, { ref: pid(0) }), c.now));
    wait(c, 21000, [5]); ok('nobody on the way any more: closed', c.s.phase === 'result' && c.s.alive.includes(pid(5)));
    c = run(6); c.go(); c.tick(50000); for (let i = 0; i < 4; i++) c.fin(i, 48000 + i); wait(c, T.grace, [4, 5]); ok('all places taken: the others still finish', c.s.phase === 'race'); wait(c, T.grace, []); same('and only as many as places go through', [c.s.phase, c.s.alive.length], ['result', 4]);
    c = run(6); c.go(); wait(c, T.limit + T.over, [0]); ok('but not for ever', c.s.phase === 'result');
  }
  c = run(9); c.go(); c.s = R.reduce(c.s, { t: 'pause', on: true, now: c.now }); c.tick(T.limit + T.grace); ok('paused after the round', c.s.phase === 'result' && c.s.paused); c.tick(T.result * 2); ok('stays paused', c.s.phase === 'result'); c.tick(T.pause); ok('but not for ever', c.s.phase === 'load' && !c.s.paused);
  c = run(3); c.go(); c.s = R.reduce(c.s, { t: 'tick', now: c.now + 1, gone: [pid(0), pid(2)] }); same('the last one there wins', [c.s.phase, c.s.ranks[0]], ['podium', pid(1)]);
  c = run(2); c.s = R.reduce(c.s, { t: 'tick', now: c.now, gone: [pid(0), pid(1)] }); ok('even if everybody leaves there is a winner', c.s.phase === 'podium' && c.s.ranks.length === 2);
  c = run(1); c.go(); ok('alone: a ride for trying', c.s.phase === 'race'); c.tick(30000); c.fin(0, 29000); c.tick(T.grace); ok('alone: podium', c.s.phase === 'podium');
  let s = R.reduce(R.reduce(null, { t: 'claim', id: pid(1) }), { t: 'claim', id: pid(2) }); ok('only the first claim makes a host', s.host === pid(1)); ok('nobody else can give it up', R.reduce(s, { t: 'unclaim', id: pid(2) }) === s);
  { /* nobody starts a cup: 80 % ready do */
    same('how many have to be ready', [1, 2, 3, 4, 5, 6, 10, 18, 24].map(R.enough), [2, 2, 3, 4, 4, 5, 8, 15, 20]);
    let q = R.reduce(null, { t: 'claim', id: pid(9) }), now = 1000; const all = folk(5), ids = all.map(p => p.id), t = (d, here = ids, able = ids) => q = R.reduce(q, { t: 'tick', now: now += d, here, able, people: all.filter(p => able.includes(p.id)), cup: 'c7' }), on = (i, y = true) => q = R.reduce(q, { t: 'ready', id: pid(i), on: y });
    on(0); on(1); on(2); on(2); t(100); t(60000); ok('3 of 5 are not enough', q.phase === 'lobby' && !q.next && q.ready.length === 3); on(3); t(100); ok('4 of 5: a short count', q.phase === 'lobby' && q.next === now + T.ready); on(3, false); t(100); ok('somebody changes his mind: stopped', q.phase === 'lobby' && !q.next);
    on(3); t(100); t(100, ids.concat(['x1x1x1x1', 'x2x2x2x2'])); ok('two more come in: stopped', !q.next); t(100); t(T.ready - 1); ok('not earlier', q.phase === 'lobby'); t(1); same('then it starts for all five', [q.phase, q.alive.length, q.ready.length, q.next], ['load', 5, 0, now + T.load]);
    q = R.lobby(); on(0); on(1); t(100, ids.slice(0, 2), ids.slice(0, 1)); ok('who still learns is not ready', q.ready.length === 1 && !q.next); q = R.lobby(); on(0); t(100, ids.slice(0, 1)); t(9000, ids.slice(0, 1)); ok('nobody starts alone', q.phase === 'lobby');
  }
  c = run(18); c.s = Object.assign({}, c.s, { ref: pid(0) }); ok('a good state passes', !!R.clean(c.s, 1000)); const bad = o => R.clean(Object.assign(JSON.parse(JSON.stringify(c.s)), o), 1000);
  for (const o of [{ phase: 'x' }, { alive: null }, { alive: ['<img>'] }, { alive: [pid(0), pid(0)] }, { v: 'a' }, { v: Infinity }, { t: 1e12 }, { ref: null }, { map: 'evil' }, { startAt: 1e15 }, { names: null }, { round: 7 }, { fin: [[pid(0)]] }, { out: 5 }, { ranks: [pid(50)] }, { ban: 'x' }]) ok('a broken state is thrown away', bad(o) === null, JSON.stringify(o)); for (const x of [null, 5, 'x', [], {}]) ok('no state at all', R.clean(x, 0) === null);
  same('names', ['  Íñigo  ', '<b>x</b>', 'ABCDEFGHIJKLMNOP', '', null].map(R.cleanName), ['Íñigo', 'bxb', 'ABCDEFGHIJKL', '?', '?']);
}

/* ---------- whole cups ---------- */
function random(seed) { let a = seed | 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const kinds = {}, worst = { time: 0, msg: 0, peak: 0, settle: 0 }, STEP = 100, FORGER = 'zzforger';
function cup(seed) {
  const r = random(seed), pick = a => a[Math.floor(r() * a.length)], n = 2 + Math.floor(r() * 23), rough = r(), loss = rough < .3 ? 0 : r() * .12, lag = 30 + r() * 250, calm = r() < .25, forger = r() < .3, noPos = r() < .2, mode = calm ? 'calm' : 'rough'; kinds[mode] = (kinds[mode] || 0) + 1;
  let lists = 0, list = [], now = 1e6, mail = new Map(), sent = 0, perSec = {}, joined = 0; const ph = [], base = 1e6;
  const byId = new Map(), listed = p => p.on === true || now < p.shown; /* the service notices only after a while that somebody has gone */
  function phone(id, late) { const p = { id, on: true, shown: 0, froze: 0, late, tut: true, joinedAt: now + joined++, skew: (r() - .5) * 60, log: [], i: 0, kept: [] }; byId.set(id, p); boot(p); ph.push(p); return p; }
  function boot(p) {
    const old = p.B && r() < .8 ? p.B : null; p.kept = []; p.key = ''; p.B = new R.Brain({ memory: old && JSON.parse(JSON.stringify(old.state())), finish: old && old.finishTime() && { key: old.state().cup + ':' + old.state().round, ms: old.finishTime() }, id: p.id, random: r, now: () => now + p.skew, mono: () => now, up: () => p.on, send: (type, d) => post(p, type, d), people: () => { if (now - lists >= 200) { lists = now; list = ph.filter(listed).map(q => ({ id: q.id, meta: { name: q.id, color: 1, tut: q.tut }, joinedAt: q.joinedAt })); } return list; },
      progress: id => { const q = byId.get(id); return !q || q.key === '' ? null : q === p || !noPos ? { p: q.i, age: now - q.at, start: q.i < .03 } : null; },
      changed(s, old) { if (s.phase === 'result' || s.phase === 'podium') p.log.push([s.cup, s.round, s.alive.length]); } });
  }
  function post(p, type, d, as) { if (!p.on) return; sent++; const sec = Math.floor(now / 1000), text = JSON.stringify(d); perSec[sec] = (perSec[sec] || 0) + ph.filter(q => q.on).length; for (const q of ph) if (q !== p && q.on && r() >= loss) put({ at: now + lag * (.5 + r()) + (r() < .03 ? 1500 * r() : 0), to: q, from: as || p.id, type, text }); }
  function put(m) { const k = Math.max(now + STEP, Math.ceil(m.at / STEP) * STEP), a = mail.get(k); a ? a.push(m) : mail.set(k, [m]); }
  function ride(p) { /* what race.js does: load the track, ride, report the finish */
    const s = p.B.state(); if (!s) return; const k = s.cup + ':' + s.round; if (s.phase === 'lobby' || s.phase === 'podium' || !s.alive.includes(p.id)) { p.key = p.key && ''; return; } if (s.phase === 'result') return;
    if (p.want !== k) { p.want = k; p.key = ''; p.i = 0; p.loaded = now + (r() < .03 ? 1e9 : 1000 + r() * (r() < .1 ? 25000 : 8000)); p.need = r() < .05 ? 1e9 : 35000 + r() * 70000; p.done = 0; } if (now < p.loaded) return; p.key = k; p.at = p.done && now > p.done + 1500 ? p.at : now;
    if (s.phase === 'race' && !p.done) { const from = Math.max(s.startAt, p.loaded); p.i = Math.max(0, Math.min(1, (now - from) / p.need)); if (p.i >= 1 && now - s.startAt <= T.limit + T.over) { p.done = now; p.B.finish(now + p.skew - s.startAt); } }
  }
  function advance(ms) {
    for (const end = now + ms; now < end;) {
      now += STEP; const due = mail.get(now); if (due) { mail.delete(now); due.sort((a, b) => a.at - b.at).forEach(m => { const q = m.to; if (!q.on || q.off) return; if (q.froze > now) q.kept.push(m); else q.B.message(m.from, m.type, JSON.parse(m.text)); }); } /* a sleeping phone gets everything when it wakes up */
      for (const p of ph) if (p.kept.length && p.froze <= now) p.kept.splice(0).forEach(m => { if (p.on) p.B.message(m.from, m.type, JSON.parse(m.text)); });
      if (now % 200 === 0) for (const p of ph) { if (p.id === FORGER || p.froze > now || p.off) continue; ride(p); p.B.tick(); }
      if (forger && F && r() < .02) forge();
    }
  }
  let F = null; function forge() {
    const s = ph[0].B.state(), who = pick(ph).id, st = s ? JSON.parse(JSON.stringify(s)) : {}; if (st.names && st.alive.length) { st.alive.reverse(); st.t += pick([0, 1, 50]); st.v += 100; st.ref = FORGER; st.host = FORGER; }
    const m = pick([['st', st], ['st', { v: 1 }], ['st', null], ['fin', { c: s && s.cup, r: s && s.round, ms: 12345 }], ['fin', { c: {}, r: 'x', ms: {} }], ['cmd', { do: 'stop' }], ['cmd', { do: 'kick', id: who }], ['ready', { on: true }], ['ready', { on: 7 }], ['free', {}], ['hb', { t: 'x' }], ['hb', { t: 1e9, v: 1e9 }], ['prog', { c: s && s.cup, r: s && s.round, p: 99 }], ['ask', { ids: 7 }], ['wat', 5], ['need', 0]]); post(F, m[0], m[1]);
  }
  for (let i = 0; i < n; i++) { phone(pid(i)); if (r() < .5) advance(STEP); } advance(9000);
  const fail = why => { console.error(`WRONG  cup with seed ${seed} (${n} people, ${mode}, loss ${(loss * 100).toFixed(0)} %, lag ${lag.toFixed(0)}${forger ? ', forger' : ''}${noPos ? ', no positions' : ''}): ${why}`); for (const p of ph) { const s = p.B.state(); console.error('  ', p.id, p.on ? '' : 'off', p.off ? 'left' : '', s && [s.t, s.v, s.ref, s.phase, s.round, s.alive.length, s.host, (s.ranks || []).map(x => +x.slice(-3)).join(' ')].join(' | ')); } process.exit(1); };
  const awake = () => ph.filter(p => p.on && !p.off && !(p.froze > now) && p.id !== FORGER), agree = () => { const a = awake().map(p => { const s = p.B.state(); return s && s.t + ':' + s.v + ':' + s.ref; }); return a.every(x => x && x === a[0]); };
  for (let k = 0; k < 60 && !agree(); k++) advance(500); if (!agree()) fail('no common waiting room');
  const host = pick(ph.filter(p => p.on)), second = pick(ph); host.B.claim(); if (second !== host) second.B.claim(); advance(5000); for (let k = 0; k < 60 && !(agree() && ph[0].B.state().host); k++) advance(500);
  const h = ph.find(p => p.id === p.B.state().host); if (!h) fail('nobody became host'); if (second !== h && second.B.claim()) fail('two hosts');
  const strange = () => { F = phone(FORGER); F.tut = false; F.off = true; advance(1500); }; if (forger && n > 4) strange(); /* he counts as somebody who is not ready */
  const members = ph.filter(p => p.on && p.id !== FORGER).length, need = R.enough(ph.length), order = ph.filter(p => p.id !== FORGER).sort(() => r() - .5), begun = () => ph.some(p => p.id !== FORGER && p.B.state().cup);
  order.slice(0, need - 1).forEach(p => { p.B.ready(true); advance(STEP * Math.floor(r() * 5)); }); advance(8000); if (begun()) fail('started with too few'); order[need - 1].B.ready(true); for (let k = 0; k < 120 && !begun(); k++) advance(500); if (!begun()) fail('did not start with 80 % ready');
  const t0 = now; let left = 0; if (forger && n <= 4) strange();
  let limit = 4 * (T.load + T.count + T.limit + T.over + T.grace + T.result) + 90000; let done = false, trouble = calm ? 1e15 : now + r() * 60000, kicked = false, hurt = false;
  while (!done) {
    advance(1000); const w = awake(); done = w.length > 0 && w.every(p => { const s = p.B.state(); return s && s.phase === 'podium'; }) && agree();
    if (now - t0 > limit) fail('no winner after ' + (now - t0) / 1000 + ' s');
    if (now > trouble) { /* something happens */
      trouble = now + r() * 40000; const st = w[0] && w[0].B.state(), p = pick([pick(w), pick(w), pick(w), ph.find(q => st && q.id === st.ref), ph.find(q => st && q.id === st.host)]); if (!p || !p.on || p.off || p.id === FORGER || w.length < 2) continue; const what = pick(['leave', 'gone', 'cut', 'cut', 'reload', 'reload', 'sleep', 'sleep', 'pocket', 'pause', 'kick', 'late', 'half', 'free']); kinds[what] = (kinds[what] || 0) + 1; if (p === h || what === 'free' || what === 'half') hurt = true;
      const back = (q, ms) => { q.shown = now + r() * 15000; q.on = false; q.until = now + ms; };
      if (what === 'leave') { p.B.leave(); p.on = false; p.off = true; left++; } else if (what === 'gone') { p.on = false; p.off = true; p.shown = now + r() * 40000; left++; } else if (what === 'cut') back(p, r() * 35000); else if (what === 'reload') { back(p, 2000 + r() * 6000); p.again = true; }
      else if (what === 'sleep') p.froze = now + r() * 60000; else if (what === 'pocket') { p.B.sleep(); p.froze = now + r() * 90000; } else if (what === 'pause') { const q = ph.find(x => st && x.id === st.host); if (q && q.on && !q.off) { q.B.command({ do: 'pause', on: true }); limit += T.pause; if (r() < .7) q.pauseEnd = now + r() * 30000; } }
      else if (what === 'kick' && !kicked) { const q = ph.find(x => st && x.id === st.host); if (q && q.on && !q.off && q !== p) { kicked = true; q.B.command({ do: 'kick', id: p.id }); } } else if (what === 'late' && ph.length < 26) phone('late' + String(ph.length).padStart(4, '0'), true); else if (what === 'half' && r() < .3) w.forEach(q => { if (r() < .5 && w.length > 2 && q !== w[0]) { q.B.leave(); q.on = false; q.off = true; left++; } }); else if (what === 'free' && r() < .3) { const q = ph.find(x => st && x.id === st.host); if (q && q.on) q.B.free(); }
    }
    for (const p of ph) { if (p.until && now >= p.until) { p.until = 0; p.on = true; if (!p.shown || now > p.shown) p.joinedAt = p.joinedAt; if (p.again) { p.again = false; boot(p); p.want = ''; } } if (p.pauseEnd && now > p.pauseEnd) { p.pauseEnd = 0; p.B.command({ do: 'pause', on: false }); } const s = p.B.state(); if (s && s.ban.includes(p.id)) { p.on = false; p.off = true; } }
    if (!awake().length) { const p = ph.find(q => !q.off && q.id !== FORGER); if (!p) return; if (!p.froze) { p.until = p.until || now + 1; } }
  }
  /* who was away comes back and has to end up with the same podium */
  for (const p of ph) if (!p.off) { p.froze = Math.min(p.froze, now); if (!p.on) { p.on = true; if (p.again) { p.again = false; boot(p); } } p.until = 0; } const t1 = now; for (let k = 0; k < (T.limit + T.over) / 500 + 120 && !(agree() && awake().every(p => p.B.state().phase === 'podium')); k++) advance(500); if (!agree()) fail('not the same end for everybody'); worst.settle = Math.max(worst.settle, now - t1);
  const s = awake()[0].B.state(), ids = Object.keys(s.names); if (s.phase !== 'podium') fail('no podium'); if (new Set(s.ranks).size !== ids.length || s.ranks.length !== ids.length || s.ranks[0] !== s.alive[0] || s.alive.length !== 1) fail('ranks are wrong'); if (s.host === FORGER && !hurt || ids.includes(FORGER)) /* once the real host has gone, the flag is free for everybody, for him too */ fail('the forger got in'); if (awake().some(p => JSON.stringify(p.B.state().ranks) !== JSON.stringify(s.ranks))) fail('different ranks');
  if (s.out.map(o => o[2]).sort((a, b) => a - b).some((q, i) => q !== i + 2)) fail('a place is missing or there twice');
  if (calm) { if (ids.length !== members) fail('somebody was left out'); const plan = R.places(members); plan.forEach((q, i) => { const c = s.out.filter(o => o[1] === i).length, was = i ? plan[i - 1] : members; if (c !== was - q) fail(`round ${i + 1}: ${c} out instead of ${was - q}`); }); }
  else { const plan = R.places(ids.length); ph.forEach(p => p.log.forEach(([c, rd, a]) => { if (c === s.cup && a > plan[rd]) fail('too many went through'); })); }
  const secs = (now - t0) / 1000; worst.time = Math.max(worst.time, secs); if (n >= 17 && n <= 19) { let sum = 0, c = 0; for (const k in perSec) if (k * 1000 >= t0) { sum += perSec[k]; c++; if (calm && !forger && !loss) worst.peak = Math.max(worst.peak, perSec[k]); } if (calm && !forger && !loss) worst.msg = Math.max(worst.msg, sum / c); }
}
/* three helpers share the work */
const cp = require('child_process'), PART = process.env.CUP_PART;
if (PART) { const [a, b] = PART.split(',').map(Number); for (let k = a; k < b; k++) cup(SEED + k); process.send({ kinds, worst }); }
else {
  const t = Date.now(), HELP = Math.min(3, CUPS); let open = HELP, failed = false;
  for (let h = 0; h < HELP; h++) {
    const c = cp.fork(__filename, process.argv.slice(2), { env: Object.assign({}, process.env, { CUP_PART: Math.floor(CUPS * h / HELP) + ',' + Math.floor(CUPS * (h + 1) / HELP) }) });
    c.on('message', m => { for (const k in m.kinds) kinds[k] = (kinds[k] || 0) + m.kinds[k]; for (const k in worst) worst[k] = Math.max(worst[k], m.worst[k]); });
    c.on('exit', code => { if (code) { failed = true; } if (--open) return; if (failed) process.exit(1);
      console.log(`ok     ${checks} single rules`); console.log(`ok     ${CUPS} whole cups in ${((Date.now() - t) / 1000).toFixed(0)} s: always one winner, the same ranks on every phone`); console.log('       what happened:', JSON.stringify(kinds));
      console.log(`       longest cup ${worst.time.toFixed(0)} s, late phones agreed after at most ${(worst.settle / 1000).toFixed(1)} s; with 17 to 19 people on a good network the rules need at most ${worst.msg.toFixed(1)} service messages a second on average, ${worst.peak} in the busiest second`);
    });
  }
}
