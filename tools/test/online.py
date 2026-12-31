#!/usr/bin/env python3
"""Do quick matches work? Three pretend players meet in a pretend online service inside this computer; nothing reaches the real one.
  python3 tools/test/online.py [part ...]        parts: round, roles, rooms, late; without anything all four
It checks: the start when 80 % are ready, the settings that everybody shares, the same random track for everybody, somebody who joins
late, nobody answering, and private rooms. Pictures go to shots/. Takes about a minute and a half."""
import json, sys, time
from game import *


class Hub:
    """what the online service does for a room: who is here, and passing on messages"""
    def __init__(self): self.rooms, self.held = {}, None  # held: a list while messages are on their way for a moment

    def release(self): l, self.held = self.held, None; [w.send(t) for w, t in l]

    def join(self, pg): pg.set_default_timeout(100000); pg.route_web_socket(re_any, lambda ws: self.serve(ws)); pg.reload(wait_until='load'); pg.wait_for_function('window.__g&&window.__ctx&&window.Multiplayer', timeout=100000)

    def serve(self, ws):
        me = {'topic': None, 'key': None}
        def say(w, topic, ev, p, ref=None): t = json.dumps({'topic': topic, 'event': ev, 'payload': p, 'ref': ref}); w.send(t) if self.held is None else self.held.append((w, t))
        def others(): return [w for k, (w, m) in self.rooms.get(me['topic'], {}).items() if k != me['key']]
        def everybody(p):
            for w, m in list(self.rooms.get(me['topic'], {}).values()): say(w, me['topic'], 'presence_diff', p)
        def gone(*a):
            r = self.rooms.get(me['topic'], {}); x = r.get(me['key'])
            if x and x[0] is ws: del r[me['key']]; everybody({'joins': {}, 'leaves': {me['key']: {'metas': [x[1]]}}})
        def got(text):
            m = json.loads(text); t, ev, p = m['topic'], m['event'], m['payload']
            if ev == 'phx_join':
                me.update(topic=t, key=p['config']['presence']['key']); r = self.rooms.setdefault(t, {}); r[me['key']] = [ws, None]
                say(ws, t, 'phx_reply', {'status': 'ok', 'response': {}}, m['ref']); say(ws, t, 'presence_state', {k: {'metas': [x]} for k, (w, x) in r.items() if x})
            elif ev == 'presence':
                x = self.rooms[t][me['key']]; old, x[1] = x[1], p['payload']; everybody({'joins': {me['key']: {'metas': [x[1]]}}, 'leaves': {me['key']: {'metas': [old]}} if old else {}})
            elif ev == 'broadcast':
                for w in others(): say(w, t, 'broadcast', p)
            elif ev == 'phx_leave': gone()
        ws.on_message(got); ws.on_close(gone)


import re
from playwright._impl import _network
def closed(self, e, old=_network.WebSocketRoute._channel_close_page): old(self, {'code': None, 'reason': None, **e}) # a page that loads again closes without a code, and Playwright trips over that
_network.WebSocketRoute._channel_close_page = closed
parts = sys.argv[1:] or ['round', 'roles', 'rooms', 'late']
re_any = re.compile(r'^wss?://.*realtime.*'); bad = []
def ok(what, yes, more=''):
    print(('ok     ' if yes else 'WRONG  ') + what, more if not yes else '', flush=True); yes or bad.append(what)


with sync_playwright() as p:
    lock = turn(); hub = Hub()
    low = {'skysurf_q': 'low'}
    with Game(p, phone=False, play=False, saved=low) as A, Game(p, world='coast', phone=True, play=False, saved=low) as B, Game(p, phone=False, size=(1000, 640), play=False, saved=low) as C:
        all3 = [(A, 'ANA'), (B, 'BEN'), (C, 'CLEO')]
        for g, n in all3: hub.join(g.page)
        A.page.wait_for_timeout(3500)
        wait = lambda ms=400: A.page.wait_for_timeout(ms)
        st = lambda g: g.js('Multiplayer.state()')
        text = lambda g: g.js("document.getElementById('mpPanel').classList.contains('on')?document.getElementById('mpPanel').innerText:''")
        has = lambda g, i: g.js("i=>{const e=document.getElementById(i);return !!e&&!e.disabled&&e.getClientRects().length>0}", i)
        tap = lambda g, i: (g.page.locator('#' + i).click(timeout=15000), wait())
        def enter(g, n, code=None):
            g.js("(document.getElementById('inst')||{remove(){}}).remove();document.documentElement.classList.remove('booting','mf-pick');Multiplayer.open()"); g.page.fill('#mpName', n)
            if code: g.page.fill('#mpJoinCode', code)
            tap(g, 'mpJoin' if code else 'mpQuick'); wait(500)
        def until(f, what, s=60):
            t = time.time()
            while time.time() - t < s:
                try:
                    if f(): return ok(what, True)
                except Exception: pass
                wait(250)
            ok(what, False, [st(g) for g, n in all3])
        def fits(g, name):
            r = g.js("()=>{const b=document.querySelector('.mp-box'),o=b.getBoundingClientRect(),l=[...b.querySelectorAll('button,select,.mp-q-s,.mp-q-t,.mp-list,.mp-st')].filter(e=>e.getClientRects().length).map(e=>[e.id||e.className,e.getBoundingClientRect()]);const w=[];if(b.scrollHeight>b.clientHeight+2)w.push('scrolls '+(b.scrollHeight-b.clientHeight));l.forEach(([n,r])=>{if(r.bottom>innerHeight+1||r.right>innerWidth+1||r.top<-1)w.push(n+' outside')});for(let i=0;i<l.length;i++)for(let j=i+1;j<l.length;j++){const a=l[i][1],c=l[j][1];if(Math.min(a.right,c.right)-Math.max(a.left,c.left)>2&&Math.min(a.bottom,c.bottom)-Math.max(a.top,c.top)>2)w.push(l[i][0]+' on '+l[j][0])}return w}")
            g.picture('online_' + name); ok('everything fits: ' + name, not r, r)
        if 'round' in parts:
            enter(A, 'ANA'); tap(A, 'mpReady'); ok('alone: nothing starts, it says who is missing', 'one more player' in text(A).lower(), text(A)); wait(3000); ok('alone: still waiting', st(A)['phase'] == 'lobby'); fits(A, 'alone')
            enter(B, 'BEN'); ok('two players: both can press Ready', has(A, 'mpReady') and has(B, 'mpReady')); fits(B, 'lobby_phone')
            wait(9000); ok('one of two is not enough, and the newcomer sees who is ready', st(A)['phase'] == 'lobby' and st(A)['ready'] == st(B)['ready'] == 1 and st(B)['need'] == 2, [st(A), st(B)]); ok('the list says who is ready', 'READY' in text(B), text(B))
            for w, h in ((667, 331), (393, 852)): B.page.set_viewport_size({'width': w, 'height': h}); wait(500); fits(B, f'lobby_phone_{w}')
            B.page.set_viewport_size({'width': 852, 'height': 393}); wait(300)
            ok('the settings list every world', B.js("document.querySelectorAll('#mpWorld option').length") > 20)
            B.page.select_option('#mpLen', 'short'); B.page.select_option('#mpDiff', 'normal'); B.page.select_option('#mpDur', '180000'); B.page.select_option('#mpWorld', 'coast'); wait(600)
            ok('anybody may change the settings, everybody sees them', st(A)['opts'] == st(B)['opts'] == ['short', 'normal', 180000, 'coast'] and A.js("document.getElementById('mpWorld').value") == 'coast', [st(A), st(B)])
            tap(A, 'mpReady'); wait(600); ok('not ready any more', st(A)['ready'] == st(B)['ready'] == 0, [st(A), st(B)]); tap(A, 'mpReady'); tap(B, 'mpReady')
            until(lambda: all(g.js("Multiplayer.state().phase!=='lobby'&&__mapInfo().id==='random'") for g in (A, B)), 'both ready: the round starts by itself on a random track')
            ra, rb = st(A)['round'], st(B)['round']; ok('same track and the chosen settings for both', all(ra[k] == rb[k] for k in ('rid', 'seed', 'len', 'diff', 'dur')) and (ra['len'], ra['diff'], ra['dur'], ra['theme'], ra['map']) == ('short', 'normal', 180000, 'coast', 'random'), (ra, rb))
            ok('really the same ramps', A.js('JSON.stringify(__g.path.slice(0,60).map(p=>p.p))') == B.js('JSON.stringify(__g.path.slice(0,60).map(p=>p.p))'))
            enter(C, 'CLEO'); until(lambda: st(C)['round'] and st(C)['round']['rid'] == ra['rid'] and C.js("__mapInfo().id") == 'random', 'a third player joins in the middle and gets the same round')
            ok('nobody can stop a round that is on', not any(has(g, 'mpStart') or has(g, 'mpReady') for g, n in all3))
            for g, n in all3: g.js("Multiplayer.leave()"); wait(300)
            wait(4000)
            for g, n in all3: g.page.wait_for_function('window.__g&&window.Multiplayer', timeout=100000)
        if 'roles' in parts:
            # three players: all three are needed; the one who came first leaves, and the others go on
            for g, n in all3: enter(g, n)
            ok('three players in the lobby', all(st(g)['players'] == 3 and st(g)['need'] == 3 for g, n in all3)); fits(A, 'computer')
            tap(B, 'mpReady'); tap(C, 'mpReady'); wait(3500); ok('two of three are not enough', st(A)['phase'] == 'lobby' and st(A)['ready'] == 2, st(A))
            A.js("Multiplayer.leave()"); until(lambda: st(B)['round'] and st(C)['round'] and st(B)['round']['rid'] == st(C)['round']['rid'], 'the first one leaves: the two who are ready start', 30)
            for g, n in all3: g.js("Multiplayer.leave()"); wait(300)
            wait(4000)
            for g, n in all3[:2]: g.page.wait_for_function('window.__g&&window.Multiplayer', timeout=100000)
        if 'rooms' in parts:
            # private rooms: the track of the one who came first
            enter(A, 'ANA', 'TEST'); enter(B, 'BEN', 'TEST'); ok('private room: everybody has a Ready button', has(A, 'mpReady') and has(B, 'mpReady') and not has(A, 'mpStart')); fits(A, 'room'); fits(B, 'room_phone')
            tap(B, 'mpReady'); tap(A, 'mpReady'); until(lambda: st(B)['round'] and st(A)['round'] and st(A)['round']['rid'] == st(B)['round']['rid'] and B.js('__mapInfo().id') == A.js('__mapInfo().id') == 'sunset', 'private room: the map from the menu, for both')
        if 'late' in parts:
            # the time runs out while A is on the way: A may finish, it counts, and the others wait for it
            for g, n in all3: g.js("Multiplayer.leave()"); wait(300)
            for g, n in all3: g.js("()=>{window.__off=0;const d=Date.now;Date.now=()=>d()+window.__off}")
            enter(A, 'ANA', 'LATE'); enter(B, 'BEN', 'LATE'); tap(B, 'mpReady'); tap(A, 'mpReady'); until(lambda: st(A)['round'] and st(B)['round'] and all(g.js("__mapInfo().id==='sunset'") for g in (A, B)), 'late: the round starts')
            for g in (A, B): g.js("document.getElementById('overlay').style.display='none';__g.start()")
            until(lambda: st(A)['phase'] == st(B)['phase'] == 'racing', 'late: both ride'); wait(1500); B.js("__g.pause()"); wait(500)
            for g in (A, B): g.js("window.__off=Multiplayer.state().round.endAt-Date.now()+300")
            wait(1500); rid = st(A)['round']['rid']; hud = A.js("document.getElementById('mpHud').innerText"); res = B.js("document.getElementById('mpRes').textContent"); A.picture('online_late_rider'); B.picture('online_late_waiting')
            ok('late: who rides goes on after the time', st(A)['phase'] == 'racing' and 'finish this run' in hud.lower(), (st(A)['phase'], hud)); ok('late: who does not ride sees the results and who is missing', st(B)['phase'] == 'results' and 'ANA is finishing' in res, res)
            for k in range(3): # 18 seconds more: longer than the results stay
                for g in (A, B): g.js("window.__off+=6000")
                A.js("__g.spawnAt(__g.state().curIdx+12,-1)"); wait(900)
            ok('late: no new round meanwhile', st(A)['round']['rid'] == rid and st(B)['round']['rid'] == rid and st(A)['phase'] == 'racing', st(A))
            A.js("(()=>{const f=__g.state().FINISH0;__g.spawnAt(f-14,-1,null,1200);__g.pos.y+=60;__g.sync()})()"); until(lambda: st(A)['myBest'] > 0, 'late: the finish after the time counts', 12); wait(800)
            b = st(A)['myBest']; ok('late: the others see it', B.js("b=>document.getElementById('mpRes').textContent.includes('ANA')&&!document.getElementById('mpRes').textContent.includes('finishing')", b) and st(A)['phase'] == 'results', B.js("document.getElementById('mpRes').textContent")); B.picture('online_late_results')
            A.js("__g.restartRun()"); wait(600); ok('late: a new ride after the time does not count', st(A)['phase'] == 'results')
            until(lambda: st(A)['round']['rid'] != rid and st(B)['round']['rid'] == st(A)['round']['rid'], 'late: then the next round, for both', 30)
        for g, n in all3: ok('no errors for ' + n, not g.errors, g.errors)
print('all together:', f'{len(bad)} WRONG' if bad else 'everything works'); sys.exit(1 if bad else 0)
