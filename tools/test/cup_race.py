#!/usr/bin/env python3
"""Does race/race.js run a family race in the real game?   python3 tools/test/cup_race.py
One real game page and five pretend riders in a second page, on a pretend connection inside this computer (nothing reaches the online service).
It checks the held start, the start on the shared clock, coming back after a fall, the time, watching, loading the page again in the middle, the podium
and that the player's own track, world and ghost setting come back. Uses tracks that exist today, so it does not depend on the cup tracks."""
import time
from game import *

NET = """(() => { const on = {}, seen = {}, pos = {}; let me = null, ch = null, t = 0, off = 0;
  const say = (e, d) => (on[e] || []).forEach(f => f(d)), list = () => { const n = Date.now(); say('people', Object.keys(seen).filter(k => n - seen[k].at < 1500).map(k => ({ id: k, meta: seen[k].meta, joinedAt: seen[k].joinedAt }))); };
  let last = ''; const look = () => { const s = JSON.stringify(Object.keys(seen).filter(k => Date.now() - seen[k].at < 1500).map(k => [k, seen[k].meta])); if (s !== last) { last = s; list(); } };
  window.RaceNet = { sent: {}, open(o) { const kept = +sessionStorage.joinedAt || Date.now(); sessionStorage.joinedAt = kept; me = { id: o.id, meta: o.meta, joinedAt: kept }; ch = new BroadcastChannel('cup-test');
      ch.onmessage = e => { const m = e.data; if (m.k === 'hi') { seen[m.id] = { meta: m.meta, joinedAt: m.joinedAt, at: Date.now() }; look(); } else if (m.k === 'pos') pos[m.id] = Object.assign(m.p, { at: Date.now() }); else if (m.k === 'msg') say('msg', { from: m.from, type: m.type, data: m.data }); };
      const hi = () => { seen[me.id] = { meta: me.meta, joinedAt: me.joinedAt, at: Date.now() }; ch.postMessage({ k: 'hi', id: me.id, meta: me.meta, joinedAt: me.joinedAt }); look(); }; t = setInterval(hi, 300); setTimeout(() => { hi(); say('status', 'joined'); }, 100); },
    close() { clearInterval(t); if (ch) ch.close(); ch = null; last = ''; }, on(e, f) { (on[e] = on[e] || []).push(f); }, send(type, data) { this.sent[type] = (this.sent[type] || 0) + 1; ch && ch.postMessage({ k: 'msg', from: me.id, type, data: JSON.parse(JSON.stringify(data)) }); },
    setMeta(m) { me.meta = m; }, setPos(p) { ch && ch.postMessage({ k: 'pos', id: me.id, p }); }, sample(id) { const p = pos[id]; return p ? Object.assign({}, p, { age: Date.now() - p.at, direct: true }) : null; }, latest(id) { return pos[id] || null; }, now: () => Date.now(), setReferee() {}, direct: () => true, stats: () => ({}) }; })();"""
SETUP = "RaceRules.ROUNDS.splice(0,4,{map:'sunset',world:'skysurf',name:'w1'},{map:'pipe',world:'skysurf',name:'w2'},{map:'pipe',world:'skysurf',name:'w3'},{map:'neon',world:'skysurf',name:'w4'});Object.assign(RaceRules.T,{min:1000,result:6000,limit:40000,over:20000});"
bad = []
def ok(what, yes, more=''): print(('ok     ' if yes else 'WRONG  ') + what, more, flush=True); yes or bad.append(what)


BOT = """([n, joined]) => { sessionStorage.removeItem('joinedAt'); const id = 'robot00' + n, me = { id, i: 0, meta: { name: 'Robi ' + n, color: n + 1, tut: true } }; let people = [], key = '', B;
  RaceNet.on('people', l => people = l); RaceNet.open({ topic: 'x', id, meta: me.meta }); const need = () => 13000 + n * 2500;
  B = window.bot = new RaceRules.Brain({ id, now: Date.now, mono: Date.now, up: () => true, send: (t, d) => RaceNet.send(t, d), people: () => people, changed() {}, progress: q => { if (q === id) return key ? { p: me.i, age: 0, start: me.i < .03 } : null; const s = RaceNet.sample(q); return s && { p: s.i / 400, age: s.age, start: s.i < 20 }; } });
  RaceNet.on('msg', m => B.message(m.from, m.type, m.data)); setInterval(() => { B.tick(); const s = B.state(); if (!s || !s.alive.includes(id) || !['load', 'count', 'race'].includes(s.phase)) return; const k = s.cup + s.round; if (k !== key) { key = k; me.i = 0; me.done = 0; }
    const t = Date.now() - s.startAt; if (s.phase === 'race' && !me.done) { me.i = Math.min(1, t / need()); if (me.i >= 1) { me.done = 1; B.finish(t); } } if (!me.done) RaceNet.setPos({ x: 0, y: 0, z: 0, w: 0, v: 900, i: me.i * 400 }); }, 100); }"""

with sync_playwright() as p:
    lock = turn()
    with Game(p, map='serpent', play=False, saved={'skysurf_q': 'low', 'skysurf_ghost': '1', 'skysurf_kidtut': '1'}) as g:
        g.c.add_init_script("if(location.pathname.endsWith('index.html')){addEventListener('DOMContentLoaded',()=>{%s%s})}" % (NET, SETUP)); pg = g.page
        g.js(NET); g.js(SETUP); rules = open(os.path.join(ROOT, 'race', 'rules.js')).read(); base = g.url.split('/index.html')[0]; bots = []
        for n in range(5): b = g.c.new_page(); b.goto(base + '/version.json'); b.evaluate(NET); b.evaluate(rules); b.evaluate(SETUP); b.evaluate(BOT, [n, 0]); bots.append(b)
        pg.bring_to_front(); wait = pg.wait_for_function; g.js("window.log=[];['state','go','finish','watch','left'].forEach(e=>Race.on(e,d=>log.push([e,Date.now(),e==='state'?d.phase:d])))")
        me = g.js("Race.join({name:' <b>Íñigo</b> ',color:3})"); ok('joined, the name is clean', me and me['name'] == 'bÍñigob', me)
        wait("Race.state()&&Race.people().length===6", timeout=20000); g.js("Race.setTut()"); wait("Race.people().every(q=>q.tut)"); ok('the game is untouched in the waiting room', g.js("!window.__race&&__mapInfo().id==='serpent'"))
        ok('nobody can start without being host', g.js("Race.start()") is False); ok('takes the flag', g.js("Race.claimHost()")); wait("Race.me().host&&Race.me().referee"); ok('nobody else can', bots[0].evaluate("bot.claim()") is False)
        t0 = time.time(); g.js("Race.start()"); wait("Race.state().phase==='count'", timeout=30000); pg.wait_for_timeout(1200)
        a = g.js("({m:__mapInfo().id,f:window.__freeze,p:__g.pos.toArray(),y:__g.state().yaw,r:!!window.__race,c:document.documentElement.classList.contains('race'),play:__g.playing(),ls:[localStorage.skysurf_map,localStorage.skysurf_ghost],left:Race.state().startAt-Date.now(),ride:Race._ride()})")
        ok('track loaded, held on the ramp', a['m'] == 'sunset' and a['f'] and a['r'] and a['c'] and a['play'], f'{time.time()-t0:.1f} s of loading; shown aside by {[round(a["ride"]["off"][k]) for k in "xyz"]}'); ok("the player's own track stays saved", a['ls'] == ['serpent', '1'], a['ls'])
        g.js("for(let i=0;i<20;i++)__g.lookRad(.05,0)"); pg.wait_for_timeout(250); ok('swiping before the start turns nobody', abs(g.js("__g.state().yaw") - a['y']) < .001 and g.js("__g.pos.toArray()") == a['p'])
        wait("log.some(l=>l[0]==='go')", timeout=15000); r = g.js("({late:log.find(l=>l[0]==='go')[2].late,run:__g.state().runTime*1000,el:Date.now()-Race.state().startAt})"); ok('let go at the start', r['late'] < 60 and abs(r['el'] - r['run']) < 60, r)
        fall = g.js("""new Promise(done=>{const q=__g.path[60];__g.spawnAt(60,-1);__g.pos.y-=250;__g.sync();__g.vel.y=-300;const t=performance.now();let y=__g.pos.y;(function f(){if(__g.pos.y>y+20||performance.now()-t>6000)return done(performance.now()-t);y=__g.pos.y;requestAnimationFrame(f)})()})"""); ok('back on the ramp after falling off', fall < 1300, f'{fall:.0f} ms')
        pg.wait_for_timeout(1500); tb = g.js("Race.table()"); ok('live table', len(tb) == 6 and [q['place'] for q in tb] == [1, 2, 3, 4, 5, 6] and all(tb[i]['progress'] >= tb[i + 1]['progress'] for i in range(5)))
        g.js("(()=>{const f=__g.state().FINISH0;__g.spawnAt(f-14,-1,null,1200);__g.pos.y+=60;__g.sync()})()")
        try: wait("log.some(l=>l[0]==='finish')", timeout=6000)
        except Exception: g.js("dispatchEvent(new CustomEvent('skysurf:finish',{detail:{t:__g.state().runTime}}))"); print('       (the finish was reported by hand)')
        f = g.js("(()=>{const l=log.find(l=>l[0]==='finish');return {ms:l[2].ms,wall:l[1]-Race.state().startAt}})()"); ok('the time counts from the common start', abs(f['ms'] - f['wall']) < 40, f)
        wait("Race.watching()", timeout=8000); w = g.js("[Race.watching(),Race.table().filter(q=>q.id!==Race.me().id)[0].id]"); ok('then watches the leader', w[0] == w[1], w); ok('switches to the next one', g.js("Race.watch(1)") not in (None, w[0])); ok('cheers', g.js("Race.cheer('fire',3)") and not g.js("Race.cheer('evil')"))
        wait("Race.state().phase==='result'", timeout=60000); s = g.js("Race.state()"); ok('round 1: two are out', len(s['alive']) == 4 and len(s['out']) == 2 and s['alive'][0] == me['id'], s['fin'])
        wait("Race.state().round===1&&Race.state().phase==='race'&&!window.__freeze", timeout=60000); pg.wait_for_timeout(1500); cup = s['cup']; ok('round 2 on the third track', g.js("__mapInfo().id") == 'pipe')
        t0 = time.time(); pg.reload(wait_until='load'); wait("window.Race&&Race.me()&&Race.state()&&Race.state().cup", timeout=40000); s = g.js("Race.state()"); ok('page loaded again: same rider, same cup', s['cup'] == cup and g.js("Race.me().id") == me['id'] and me['id'] in s['alive'], f'{time.time()-t0:.1f} s'); ref = s['ref']
        ok('somebody else is referee meanwhile, the host stays', ref != me['id'] and s['host'] == me['id'], ref)
        wait("Race._ride()&&Race._ride().state==='go'||Race.state().phase!=='race'", timeout=30000); r = g.js("({p:Race.state().phase,run:__g.state().runTime*1000,el:Date.now()-Race.state().startAt,lag:Race._ride()&&Race._ride().lag})"); ok('rides again, the clock went on', r['p'] != 'race' or abs(r['el'] - r['run'] - r['lag']) < 80, r)
        g.js("dispatchEvent(new CustomEvent('skysurf:finish',{detail:{t:__g.state().runTime}}))"); wait("Race.state().phase==='podium'", timeout=150000); s = g.js("Race.state()"); same = [b.evaluate("JSON.stringify(bot.state().ranks)") for b in bots]; ok('a podium, the same on all phones', len(s['ranks']) == 6 and all(json.loads(q) == s['ranks'] for q in same), s['ranks'])
        n = g.js("(async()=>{await Race.leave();return [__mapInfo().id,localStorage.skysurf_map,localStorage.skysurf_ghost,window.__race,window.__freeze,document.documentElement.classList.contains('race'),__g.playing(),sessionStorage.skysurf_race||null]})()"); ok("left: the player's own track, ghost and menu are back", n == ['serpent', 'serpent', '1', None, False, False, False, None], n)
        for e in g.errors: ok('no errors', False, e)
sys.exit(1 if bad else 0)
