#!/usr/bin/env python3
"""Do 18 phones stay together in the family race? A pretend online service inside this computer, which counts messages like the real one bills them
(one sent plus one for everybody who receives it), and 18 small pages with race/net.js only. Nothing reaches the internet.
  python3 tools/test/cup_net.py [part ...]     parts: direct, half, nortc, none, faults, paid, game; without anything all but game
  24 as well: with 24 phones instead of 18
  direct  every phone reaches every other one            half    9 of 18 cannot be called from outside (typical for mobile data)
  nortc   9 of 18 have no direct lines at all            none    nobody has: everything through the service
  faults  sockets cut, sleeping phones, refused inboxes, too many messages, nonsense from strangers
  paid    the switch for the paid plan: positions through the service, 5 times a second
  game    two copies of the whole game and one small page
Every phone's clock is wrong by up to 4 seconds on purpose. About four minutes; one part takes 30 to 60 seconds."""
import asyncio, base64, collections, hashlib, json, random, struct, sys, threading, time
from game import *
N = 24 if '24' in sys.argv else 18


class Service:
    """what Supabase Realtime does for public topics: joining, broadcast, who is here, and the REST address. Every way takes 30 to 70 ms, in order"""
    def __init__(self):
        self.topics, self.count, self.cuts, self.limit, self.refuse, self.rest, self.conns, self.refs, self.kind = {}, [], 0, 0, None, 0, set(), 0, collections.Counter()
        self.joins, self.muted, self.why = 0, set(), []; ready = threading.Event()
        def run():
            self.loop = asyncio.new_event_loop(); asyncio.set_event_loop(self.loop)
            self.srv = self.loop.run_until_complete(asyncio.start_server(self.client, '127.0.0.1', 0, limit=2**20)); self.port = self.srv.sockets[0].getsockname()[1]; ready.set(); self.loop.run_forever()
        threading.Thread(target=run, daemon=True).start(); ready.wait()

    def bill(self, n, kind):
        t = time.time(); self.count.append((t, n, kind)); self.kind[kind] += n
        if self.limit and sum(x[1] for x in self.count[-400:] if x[0] > t - 1) > self.limit:
            w = collections.Counter(); [w.update({x[2]: x[1]}) for x in self.count if x[0] > t - 1]; self.why.append((round(t % 1000, 1), dict(w))); self.cuts += 1; self.count = []; self.topics.clear(); [c.close() for c in list(self.conns)]

    def rate(self, since):
        """average, and the busiest second"""
        l = [(a, k) for a, k, w in self.count if a >= since]; dt = max(1, time.time() - since); best = run = j = 0
        for i, (a, k) in enumerate(l):
            run += k
            while l[j][0] < a - 1: run -= l[j][1]; j += 1
            best = max(best, run)
        return round(sum(k for a, k in l) / dt, 1), best

    def cast(self, topic, payload, frm=None):
        to = [c for c in self.topics.get(topic, {}) if c is not frm]; self.bill(1 + len(to), payload.get('event', '?') if topic.count(':') == 1 else 'inbox ' + payload.get('event', '?'))
        for c in to: c.say(topic, 'broadcast', payload)

    def diff(self, topic, joins, leaves):
        to = list(self.topics.get(topic, {})); to = [c for c in to if self.topics[topic][c]['presence']]
        if to: self.bill(len(to) + 1, 'presence')
        for c in to: c.say(topic, 'presence_diff', {'joins': joins, 'leaves': leaves})

    def call(self, f): e = threading.Event(); self.loop.call_soon_threadsafe(lambda: (f(), e.set())); e.wait()

    async def client(self, rd, wr):
        try:
            head = (await rd.readuntil(b'\r\n\r\n')).decode(); low = {l.split(':', 1)[0].lower(): l.split(':', 1)[1].strip() for l in head.split('\r\n')[1:] if ':' in l}
            if 'upgrade' not in low:
                cors = 'Access-Control-Allow-Origin: *\r\nAccess-Control-Allow-Headers: *, apikey, content-type\r\nContent-Length: 0\r\nConnection: close\r\n\r\n'
                if head.startswith('POST'):
                    for m in json.loads(await rd.readexactly(int(low['content-length'])))['messages']: self.rest += 1; self.cast('realtime:' + m['topic'], {'type': 'broadcast', 'event': m['event'], 'payload': m['payload']})
                wr.write(('HTTP/1.1 202 Accepted\r\n' + cors).encode()); await wr.drain(); wr.close(); return
            wr.write(('HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ' + base64.b64encode(hashlib.sha1((low['sec-websocket-key'] + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').encode()).digest()).decode() + '\r\n\r\n').encode())
            await Conn(self, rd, wr).run()
        except (asyncio.IncompleteReadError, ConnectionError, OSError): pass
        finally: wr.close()


class Conn:
    def __init__(self, s, rd, wr): self.s, self.rd, self.wr, self.last, self.id = s, rd, wr, 0, None; s.conns.add(self)

    def close(self): self.wr.close()

    def later(self, f):
        self.last = max(self.last + .0001, self.s.loop.time() + random.uniform(.03, .07)); self.s.loop.call_at(self.last, f)

    def say(self, topic, ev, p, ref=None):
        b = json.dumps({'topic': topic, 'event': ev, 'payload': p, 'ref': ref}).encode(); n = len(b)
        def out():
            if not self.wr.is_closing() and self.id not in self.s.muted: self.wr.write((bytes([0x81, n]) if n < 126 else b'\x81\x7e' + struct.pack('>H', n) if n < 65536 else b'\x81\x7f' + struct.pack('>Q', n)) + b)
        self.later(out)

    async def run(self):
        try:
            while True:
                a, b = await self.rd.readexactly(2); n = b & 127
                if n > 125: n = struct.unpack('>H' if n == 126 else '>Q', await self.rd.readexactly(2 if n == 126 else 8))[0]
                k = await self.rd.readexactly(4); d = await self.rd.readexactly(n); d = (int.from_bytes(d, 'little') ^ int.from_bytes((k * (n // 4 + 1))[:n], 'little')).to_bytes(n, 'little') if n else b''
                if a & 15 == 8: break
                if a & 15 == 1 and self.id not in self.s.muted: self.got(json.loads(d))
        finally:
            self.s.conns.discard(self)
            for t in list(self.s.topics): self.leave(t)

    def leave(self, t):
        x = self.s.topics.get(t, {}).pop(self, None)
        if x and x['meta']: self.s.diff(t, {}, {x['key']: {'metas': [x['meta']]}})
        if t in self.s.topics and not self.s.topics[t]: del self.s.topics[t]

    def got(self, m):
        t, ev, p, ref, s = m['topic'], m['event'], m['payload'], m['ref'], self.s
        if ev == 'heartbeat': self.say(t, 'phx_reply', {'status': 'ok', 'response': {}}, ref)
        elif ev == 'phx_join':
            s.joins += 1; c = p['config']; pre = c['presence'].get('enabled', True)
            if s.refuse and s.refuse in t and not t.endswith(str(self.id)): return self.say(t, 'phx_reply', {'status': 'error', 'response': {'reason': 'ClientJoinRateLimitReached: too many'}}, ref)
            if pre: self.id = c['presence']['key']
            s.topics.setdefault(t, {})[self] = {'presence': pre, 'key': c['presence']['key'], 'meta': None, 'ref': ref, 'ack': c['broadcast'].get('ack')}; self.say(t, 'phx_reply', {'status': 'ok', 'response': {'postgres_changes': []}}, ref)
            if pre:
                st = {}
                for x in s.topics[t].values():
                    if x['meta']: st.setdefault(x['key'], {'metas': []})['metas'].append(x['meta'])
                self.say(t, 'presence_state', st)
        elif self not in s.topics.get(t, {}): self.say(t, 'phx_reply', {'status': 'error', 'response': {'reason': 'unmatched topic'}}, ref)
        elif ev == 'phx_leave': self.leave(t); self.say(t, 'phx_reply', {'status': 'ok', 'response': {}}, ref); self.say(t, 'phx_close', {}, ref)
        elif ev == 'presence':
            x = s.topics[t][self]; old = x['meta']; s.refs += 1; x['meta'] = {**p['payload'], 'phx_ref': f'F{s.refs}'}; s.diff(t, {x['key']: {'metas': [x['meta']]}}, {x['key']: {'metas': [old]}} if old else {}); self.say(t, 'phx_reply', {'status': 'ok', 'response': {}}, ref)
        elif ev == 'broadcast':
            s.cast(t, p, self)
            if s.topics.get(t, {}).get(self, {}).get('ack'): self.say(t, 'phx_reply', {'status': 'ok', 'response': {}}, ref)


# what a pretend phone does: it rides along a known curve, so every picture the others get can be compared with the truth
PAGE = r"""(() => { const real = Date.now.bind(Date), off = Math.random() * 8000 - 4000; Date.now = () => Math.floor(real() + off); window.real = real; window.off0 = off;
 const RTC = window.RTCPeerConnection, desc = Object.getOwnPropertyDescriptor(RTC.prototype, 'localDescription');
 Object.defineProperty(RTC.prototype, 'localDescription', { get() { const d = desc.get.call(this); return d && window.SYM ? { type: d.type, sdp: d.sdp.replace(/a=candidate:.*\r\n/g, '') } : d; } });
 window.where = (id, t) => { const h = parseInt(id.slice(4), 36) % 97, s = t / 1000 % 1000; return { x: 2300 * s, y: 9000 - 260 * s + 160 * Math.sin(2.1 * s + h), z: 420 * Math.sin(1.3 * s + h), w: Math.sin(s + h), v: 2350, i: s * 13 }; };
 let ride = 0;
 window.go = (o) => { window.RTCPeerConnection = o.mode === 'none' ? undefined : RTC; window.SYM = o.mode === 'sym'; window.ME = o.id; window.got = []; window.st = []; window.people = []; clearInterval(ride);
   if (!window.wired) { window.wired = 1; RaceNet.on('msg', m => got.push([m.from, m.type, m.data, m.late])); RaceNet.on('status', (s, w) => st.push(s + (w ? ' ' + w : ''))); RaceNet.on('people', p => { window.people = p; }); }
   RaceNet.open({ topic: o.topic, id: o.id, meta: { name: 'P' + o.id }, url: o.url, ice: [] }); };
 window.start = (yes) => { clearInterval(ride); if (yes) ride = setInterval(() => RaceNet.setPos(where(ME, RaceNet.now())), 16); };
 window.watch = (ids, ms) => new Promise(done => { const r = {}, L = {}; ids.forEach(i => r[i] = { age: [], err: [], step: [], direct: 0, n: 0, none: 0 }); const t0 = performance.now(); let last = t0;
   const iv = setInterval(() => { const t = performance.now(), dt = t - last; if (dt < 10) return; last = t;
     ids.forEach(i => { const s = RaceNet.sample(i), q = r[i]; if (!s) { q.none++; L[i] = null; return; } q.n++; q.age.push(s.age); if (s.direct) q.direct++; const w = where(i, RaceNet.now() - s.age); q.err.push(Math.hypot(w.x - s.x, w.y - s.y, w.z - s.z)); if (L[i]) q.step.push((s.x - L[i]) / (2.3 * dt)); L[i] = s.x; });
     if (t - t0 > ms) { clearInterval(iv); done(r); } }, 16); });
})()"""
bad = []
def ok(what, yes, more=''): print(('ok     ' if yes else 'WRONG  ') + what + (f'   [{more}]' if more != '' else ''), flush=True); yes or bad.append(what)
def pct(l, p): l = sorted(l); return l[min(len(l) - 1, int(len(l) * p))] if l else float('nan')


class Family:
    def __init__(self, p, svc):
        self.svc, self.n = svc, 0; h = type('H', (serve.Handler,), {}); self.web = serve.server(0, h); threading.Thread(target=self.web.serve_forever, daemon=True).start()
        self.b = p.chromium.launch(channel='chromium', args=FLAGS + ['--disable-features=WebRtcHideLocalIpsWithMdns', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows']); self.errors = []; self.pages = []
        for k in range(N):
            pg = self.b.new_context().new_page(); pg.on('pageerror', lambda e: self.errors.append(str(e)[:200])); pg.on('console', lambda m: self.errors.append(m.text[:200]) if m.type in ('error', 'warning') and 'WebSocket' not in m.text and 'Failed to load' not in m.text else None)
            self.load(pg); self.pages.append(pg)
        self.url = f'ws://127.0.0.1:{svc.port}'

    def load(self, pg): pg.goto(f'http://127.0.0.1:{self.web.server_address[1]}/version.json'); pg.evaluate(PAGE); pg.add_script_tag(url='/race/net.js')

    def open(self, mode, gap=.12):
        """everybody comes in within two or three seconds"""
        for pg in self.pages: pg.evaluate('RaceNet.close()')
        time.sleep(.4); self.n += 1; self.topic = f'test-room-{self.n}'; self.ids = [('p%03d' % (k + 100 * self.n)) + ''.join(random.choice('abcdefghijk') for _ in range(4)) for k in range(N)]; random.shuffle(self.ids); self.t0 = time.time(); self.svc.kind.clear()
        for k, pg in enumerate(self.pages): self.enter(k, mode(k)); time.sleep(gap)

    def enter(self, k, mode): self.pages[k].evaluate('o=>go(o)', {'topic': self.topic, 'id': self.ids[k], 'url': self.url, 'mode': mode})

    def all(self, code, arg=None): return [pg.evaluate(code, arg) for pg in self.pages]

    def until(self, what, f, s):
        t = time.time(); n = 0
        while time.time() - t < s:
            n += 1
            if f(): ok(what, True, f'{time.time() - self.t0:.1f} s after the first, looked {n} times'); return True
            time.sleep(.3)
        ok(what, False); return False

    def everybody(self):
        if not self.until('all see all, in the same order', lambda: len(set(self.all('people.map(p=>p.id).join()'))) == 1 and self.pages[0].evaluate('people.length') == N, 45): print(self.all('[people.length,st.join(),got.length,Math.round(performance.now()),RaceNet.stats().sentTotal].join()'), self.svc.joins, flush=True)

    def clocks(self): c = self.all('RaceNet.now()-real()'); s = self.all('RaceNet.synced()'); ok('same clock on all phones', all(s) and max(c) - min(c) < 60, f'spread {max(c) - min(c):.0f} ms')

    def ref(self): return self.pages[0].evaluate('people[0].id')

    def race(self, name, secs=10, age=400, most=60, busy=True):
        """everybody rides, the referee sends 5 messages and (busy: like the finish of a round) everybody else one, three phones measure"""
        s = self.svc; ref = self.ref(); self.all('i=>{RaceNet.setReferee(i);got.length=0;start(1)}', ref); time.sleep(5); t = time.time(); s.kind.clear(); before = [x for x in self.all('RaceNet.stats()')]
        self.all('([r,ms,b])=>{const n=ME===r?5:b;for(let k=0;k<n;k++)setTimeout(()=>RaceNet.send(ME===r?"state":"word",ME+"/"+k),ME===r?k*ms/5:Math.random()*ms)}', [ref, secs * 1000, 1 if busy else 0])
        idx = [self.ids.index(ref), 1 if self.ids[1] != ref else 2, N - 1]
        for k in idx: self.pages[k].evaluate('([l,ms])=>{window.seen_=watch(l,ms)}', [[i for i in self.ids if i != self.ids[k]], secs * 1000 - 500])
        time.sleep(secs); avg, peak = s.rate(t); res = [self.pages[k].evaluate('seen_') for k in idx]; time.sleep(2.2)
        q = [x for r in res for x in r.values()]; A = [a for x in q for a in x['age']]; E = [a for x in q for a in x['err']]; S = [a for x in q for a in x['step']]; none = sum(x['none'] for x in q); L = self.pages[idx[1]].evaluate('RaceNet.stats()')
        ok(f'{name}: everybody sees everybody', all(x['n'] > 50 for x in q) and none < .02 * len(A), f'{none} of {len(A)} pictures missing; typical phone {L["direct"]} direct lines, {L["relayed"]} through others')
        ok(f'{name}: how late', pct(A, .5) < age, f'half under {pct(A, .5):.0f} ms, 95% under {pct(A, .95):.0f} ms')
        stall, leap = sum(x < .3 for x in S) / len(S), sum(x > 2.5 for x in S) / len(S)
        ok(f'{name}: how smooth', stall + leap < (.03 if age < 3000 else .2) and pct(E, .95) < 60, f'standing still {stall:.2%}, leaps {leap:.2%} of the pictures; away from the true line 95% under {pct(E, .95):.0f}, most {max(E):.0f} units at 2350 a second')
        ok(f'{name}: messages a second through the service', avg < most and peak <= max(100, 2 * most * (most > 100)), f'{avg} on average, {peak} in the busiest second; {dict(s.kind)}')
        time.sleep(3); self.once(name, [f'{ref}/{k}' for k in range(5)] + [f'{i}/0' for i in self.ids if i != ref and busy]); return avg, peak

    def once(self, name, want):
        g = self.all('got.filter(m=>m[1]!=="cheer").map(m=>m[2])'); wrong = [(self.ids[k], len(l), len(set(l))) for k, l in enumerate(g) if sorted(l) != sorted(w for w in want if not w.startswith(self.ids[k]))]
        ok(f'{name}: every message arrives exactly once', not wrong, wrong[:3] if wrong else f'{len(want)} messages to {N} phones')

    def close(self): self.b.close(); self.web.shutdown(); self.web.server_close()


def direct(f):
    f.open(lambda k: 'all'); f.everybody(); a = time.time()
    f.until('every phone has a direct line to every other one', lambda: min(f.all('RaceNet.stats().direct')) == N - 1, 40); print('       coming together cost', sum(x[1] for x in f.svc.count if x[0] > f.t0), 'messages, average and busiest second', f.svc.rate(f.t0), dict(f.svc.kind), flush=True)
    f.clocks(); f.race('all direct', age=220, most=45)
    # another referee, and somebody who leaves and comes back
    old = f.ref(); new = f.pages[3].evaluate('ME'); c = f.all('RaceNet.now()-real()'); f.all('i=>RaceNet.setReferee(i)', new); time.sleep(2); d = f.all('RaceNet.now()-real()'); ok('another referee: the clock does not jump', max(abs(x - y) for x, y in zip(c, d)) < 40, f'{max(abs(x - y) for x, y in zip(c, d)):.0f} ms')
    k = 5; f.pages[k].evaluate('RaceNet.close()'); f.t0 = time.time(); f.until('one leaves: gone for the others', lambda: all(n == N - 1 for j, n in enumerate(f.all('people.length')) if j != k), 8)
    left = f.pages[0].evaluate('RaceNet.stats().direct'); f.load(f.pages[k]); f.enter(k, 'all'); f.t0 = time.time(); f.pages[k].evaluate('i=>{RaceNet.setReferee(i);start(1)}', new)
    f.until('he comes back (page loaded again): 17 direct lines again', lambda: f.pages[k].evaluate('RaceNet.stats().direct') == N - 1 and f.pages[0].evaluate('people.length') == N, 20); ok('no line was left over', left == N - 2, left)

def half(f):
    f.open(lambda k: 'sym' if k % 2 else 'all'); f.everybody(); f.until('9 phones cannot be called: all others have their lines', lambda: min(f.all('RaceNet.stats().direct+RaceNet.stats().relayed')) == N - 1 and sum(f.all('RaceNet.stats().direct')) >= 2 * (153 - 36), 45); f.clocks(); f.race('half blocked', age=300)

def nortc(f):
    f.open(lambda k: 'none' if k % 2 else 'all'); f.everybody(); time.sleep(6); f.race('9 without direct lines', age=4000, busy=False); f.clocks()

def none(f):
    f.open(lambda k: 'none'); f.everybody(); time.sleep(3); f.race('nobody direct', age=4000, busy=False); f.race('nobody direct, finish', age=4500); f.clocks()
    # every socket is cut while messages are under way
    f.all('()=>{got.length=0}'); f.svc.call(lambda: (f.svc.topics.clear(), [c.close() for c in list(f.svc.conns)])); f.t0 = time.time(); want = []
    for k in (0, 4, 9): f.pages[k].evaluate('()=>RaceNet.send("word",ME+"/cut")'); want.append(f.ids[k] + '/cut')
    f.until('all sockets cut: everybody is back', lambda: all(x == 'joined' for x in f.all('RaceNet.stats().status')), 15); f.until('what was sent during the cut is with everybody', lambda: all(len(l) >= 3 - (f.ids[k] in [w[:8] for w in want]) for k, l in enumerate(f.all('got'))), 15); f.once('after the cut', want); ok('nobody was dropped', set(f.all('people.length')) == {N})

def faults(f):
    s = f.svc; f.open(lambda k: 'none' if k > 5 else 'all'); f.everybody(); time.sleep(3); f.all('got.length=0')
    # a phone asleep: nothing goes in or out for 9 seconds; the others send meanwhile
    k = 10; s.muted.add(f.ids[k]); want = []
    for j in (0, 7): f.pages[j].evaluate('()=>RaceNet.send("state",ME+"/z")'); want.append(f.ids[j] + '/z')
    time.sleep(9); s.muted.discard(f.ids[k]); f.t0 = time.time(); f.pages[k].evaluate('window.dispatchEvent(new Event("online"))')
    f.until('a phone wakes up and gets what it missed', lambda: f.pages[k].evaluate('got.length') >= 2, 15); time.sleep(1); f.once('asleep', want)
    # nonsense from a stranger
    evil = r"""()=>new Promise(done=>{const w=new WebSocket(URL_+'/realtime/v1/websocket?vsn=1.0.0');const T='realtime:'+TOPIC;const s=(e,p)=>w.send(JSON.stringify({topic:T,event:e,payload:p,ref:'1',join_ref:'1'}));
      w.onopen=()=>{s('phx_join',{config:{broadcast:{self:false},presence:{key:'evil0000'}}});const b=(e,p)=>s('broadcast',{type:'broadcast',event:e,payload:p});
      for(const e of ['m','b','q','l','s','u','zz'])for(const p of [{},{f:1},{f:'evil0000',b:'x',n:1,y:{},d:1,a:1},{f:'evil0000',b:'x',n:1e99,y:'a',a:1},{f:'evil0000',r:[[ID0,1,[[1,2]]],[ID0,NaN,'x'],5,null]},{f:'evil0000',r:[[ID0,9e13,[[0,1e300,0,0,0,0,0]]]],p:-1,k:5,h:[5,'__proto__']},{f:'__proto__'},{f:'evil0000',d:{o:{u:'a\r\nb'},g:1}},{f:'evil0000',b:'x',n:2,y:'big',d:'x'.repeat(30000),a:1}])b(e,p);
      s('presence',{type:'presence',event:'track',payload:{t:'x',m:{}}});s('presence',{type:'presence',event:'track',payload:{t:1e13,b:'<b>',m:'x'.repeat(9999)}});setTimeout(()=>{w.close();done()},700)}})"""
    f.all('got.length=0'); f.pages[1].evaluate(evil.replace('URL_', json.dumps(f.url)).replace('TOPIC', json.dumps(f.topic)).replace('ID0', json.dumps(f.ids[0]))); time.sleep(1); ok('nonsense from a stranger: nothing gets through', not any(f.all('got.length')) and set(f.all('people.length')) == {N}, f.all('got.length'))
    # inboxes refused: the REST address takes over
    s.refuse = ':i:'; s.rest = 0; f.open(lambda k: 'all', .05); f.everybody(); f.until('inboxes refused: lines come up through the REST address', lambda: min(f.all('RaceNet.stats().direct')) == N - 1, 60); ok('REST was used', s.rest > 0, s.rest); s.refuse = None
    # the service really cuts everybody above 100 a second
    f.open(lambda k: 'none'); f.everybody(); time.sleep(6); s.limit = 100; s.cuts = 0; s.count = []; f.t0 = time.time(); f.all('i=>{RaceNet.setReferee(i);start(1);got.length=0}', f.ref()); f.all('()=>{for(let k=0;k<2;k++)RaceNet.send("word",ME+"/"+k)}'); f.until('36 messages at the same moment with a service that cuts above 100: all joined', lambda: all(x == 'joined' for x in f.all('RaceNet.stats().status')) and all(len(l) >= 34 for l in f.all('got')), 60)
    f.once('at the limit', [f'{i}/{k}' for i in f.ids for k in range(2)]); print('       everybody was cut', s.cuts, 'times, the seconds before:', s.why, flush=True); ok('the service had to cut at most 3 times', s.cuts <= 3, s.cuts); s.limit = 0

def paid(f):
    f.all('RaceNet.PAID=true'); f.open(lambda k: 'all'); f.everybody(); time.sleep(2); f.race('paid plan, all through the service', age=600, most=2500, busy=False); ok('no direct lines', max(f.all('RaceNet.stats().direct')) == 0); f.all('RaceNet.PAID=false')

def game(p, svc):
    FLAGS.append('--disable-features=WebRtcHideLocalIpsWithMdns'); lite = {'skysurf_q': 'low'}
    with Game(p, phone=True, play=False, saved=lite) as A, Game(p, phone=False, size=(1000, 640), play=False, saved=lite) as B:
        for g, i in ((A, 'aaaa0001'), (B, 'bbbb0002')): g.js('o=>{window.got=[];RaceNet.on("msg",m=>got.push(m.data));RaceNet.open(o)}', {'topic': 'test-game', 'id': i, 'meta': {}, 'url': f'ws://127.0.0.1:{svc.port}', 'ice': []})
        t = time.time()
        def wait(js, want, secs):
            while time.time() - t < secs:
                if B.js(js) == want: return round(time.time() - t, 1)
                A.page.wait_for_timeout(100); B.page.wait_for_timeout(100)
        met = wait('RaceNet.people().length', 2, 25); A.js('RaceNet.send("hi",1)'); talk = wait('got.join()', '1', 30); line = wait('RaceNet.stats().direct', 1, 40)
        ok('in the whole game: two copies meet and talk', met and talk, f'met after {met} s, talked after {talk} s'); ok('with a direct line', line, f'after {line} s')
        A.js('RaceNet.close()'); B.js('RaceNet.close()')
        for g in (A, B): ok('no errors in the game', not g.errors, g.errors or '')


if __name__ == '__main__':
    parts = [x for x in sys.argv[1:] if x != '24'] or ['direct', 'half', 'nortc', 'none', 'faults', 'paid']
    with sync_playwright() as p:
        lock = turn(); svc = Service(); small = [x for x in parts if x != 'game']
        if small:
            f = Family(p, svc)
            for x in small:
                print(f'--- {x}', flush=True); globals()[x](f)
                if f.errors: ok('no errors', False, f.errors[:4]); f.errors.clear()
            f.close()
        if 'game' in parts: print('--- game', flush=True); game(p, svc)
    print('all together:', f'{len(bad)} WRONG' if bad else 'everything works'); sys.exit(1 if bad else 0)
