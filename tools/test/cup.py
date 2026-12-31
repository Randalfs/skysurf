#!/usr/bin/env python3
"""Whole family race cups with 18 pretend players, from the first screen to the podium. Two of them are complete copies of the game (a Spanish phone and an
English computer) that click through every screen and ride with the real physics; 16 are small pages with the real rules, race and connection, which ride
recorded rides (shots/cup_rides.json, made by cup_rides.py). The online service is a pretend one, with the limit of the free plan: more than 100 messages in a second and everybody is cut off.
  python3 tools/test/cup.py [cups] [direct | blocked | trouble] [people]      blocked: no phone reaches another one. trouble: people drop out, come back, arrive late, the computer leaves
A cup takes about 6 minutes. Pictures: shots/cup_*.png"""
import re
from cup_net import *
args = sys.argv[1:]; CUPS = int(next((a for a in args if a.isdigit()), 1)); MODE = next((a for a in args if a in ('direct', 'blocked', 'trouble')), 'direct'); nums = [a for a in args if a.isdigit()]; MANY = int(nums[1]) if len(nums) > 1 else 18
NAMES = ['Lucía', 'Iñaki', 'Begoña', 'Martín', 'Sofía', 'Tío Ramón', 'Hugo', 'Abuelo', 'Noa', 'Peña', 'Carmen', 'Leo', 'Zoé', 'Mateo', 'Maximiliano', 'Vega', 'Papá', 'Mamá', 'Nico', 'Olga', 'Pau', 'Rita']
BOT = r"""(o) => { const D = o.rides, real = {}; window.requestAnimationFrame = f => setTimeout(() => f(performance.now()), 33); window.cancelAnimationFrame = clearTimeout;
 let map = 'cup_1', tr = null, t = 0, yaw = 0, last = performance.now(), run = false; const pos = {x:0,y:0,z:0,clone(){return {x:this.x,y:this.y,z:this.z}}}, vel = {x:0,y:0,z:0}; window.__freeze = true; window.mapAt = 0; let cup = 0;
 const pick = () => { const L = D[map].rides, n = +map.slice(4); return L[(o.k * 7 + n * o.k + n * 3 + cup * 5) % L.length]; };
 const put = () => { const i = Math.min(tr.p.length - 2, Math.floor(t * 128 / 12)), f = Math.min(1, t * 128 / 12 - i), a = tr.p[i], b = tr.p[i + 1]; pos.x = a[0] + (b[0] - a[0]) * f; pos.y = a[1] + (b[1] - a[1]) * f; pos.z = a[2] + (b[2] - a[2]) * f; yaw = a[3]; vel.x = a[4]; g._i = a[5]; };
 const g = window.__g = { pos, vel, W: 1500, ANG: .8, backTo: [], get path() { return D[map].path; }, state: () => ({ yaw, curIdx: g._i || 3, runTime: t, FINISH0: D[map].fin, cpIdx: -1, running: run, finished: false }), setYaw() {}, tick() { t += 1 / 128; }, sync() {}, spawnAt() {}, playing: () => true, start() {}, pause() {},
   restartRun() { tr = pick(); t = 0; run = true; put(); } };
 window.__mapInfo = () => ({ id: map, name: map }); window.__changeMap = (id) => new Promise(ok => setTimeout(() => { map = id; if (id === 'cup_1') cup++; g.restartRun(); dispatchEvent(new CustomEvent('skysurf:map', { detail: { id } })); ok(true); }, 600 + Math.random() * 2500));
 setInterval(() => { const n = performance.now(), d = (n - last) / 1000; last = n; if (window.__freeze || !run) return; t += d * o.pace; if (o.slow && Math.random() < .002) t = Math.max(0, t - 2); put(); if (tr.fin && t >= tr.fin) { run = false; t = tr.fin; dispatchEvent(new CustomEvent('skysurf:finish', { detail: { t } })); } }, 25);
 window.KidsTutorial = { done: () => true }; window.T = k => k; if (o.nortc) window.RTCPeerConnection = undefined; }"""
PILOT = r"""(o) => { if (window.pilot) clearInterval(window.pilot); const cl = (x,a,b)=>Math.max(a,Math.min(b,x)); const ramp = j => { let b = null; for (const r of __test.ramps) { const lat = r.o && r.o.lat || 0; if (j >= r.i0 && j <= r.i1 && Math.abs(lat) < 700 && (!b || r.i0 > b.i0)) b = r; } return b; }; let hist = [];
 window.pilot = setInterval(() => { const g = __g; if (!g.playing() || window.__freeze || !window.__race || window.__race.kids) return; const s = g.state(), p = g.pos, v = g.vel, h = Math.hypot(v.x, v.z) || 1, j = Math.min(__test.N - 2, s.curIdx + cl(Math.round(h * .5 / 170), 4, 12)), r = ramp(j), q = r ? __test.rampPt(j, r.s, o.height, r.o) : g.path[j].p;
   if (o.keys) { hist.push([q[0], q[2]]); const a = hist[Math.max(0, hist.length - 1 - o.lag)], dx = a[0] - p.x, dz = a[1] - p.z, turn = (v.x * dz - v.z * dx) / (h * (Math.hypot(dx, dz) || 1)); g.K.KeyA = g.K.KeyD = false; g.setYaw(Math.atan2(-v.x, -v.z)); if (Math.abs(turn) > .012) g.K[turn > 0 ? 'KeyD' : 'KeyA'] = true; return; }
   hist.push(Math.atan2(-(q[0] - p.x), -(q[2] - p.z))); if (hist.length > 20) hist.shift(); const a = hist[Math.max(0, hist.length - 1 - o.lag)]; let d = a - s.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); g.lookRad(-cl(d * .35, -.09, .09), 0); }, 16); }"""


def main():
    rides = json.load(open(os.path.join(SHOTS, 'cup_rides.json'))); svc = Service(); svc.limit = 100; t00 = time.time()
    net = open(os.path.join(ROOT, 'race', 'net.js')).read(); host = re.search(r"HOST\s*=\s*'([^']+)'", net); assert host, 'HOST not found in net.js'
    net = net.replace(host.group(1), f'ws://127.0.0.1:{svc.port}'); net = re.sub(r"STUN\s*=\s*\[[^;]*?\](?=[,;])", 'STUN = []', net, count=1); files = {'/race/net.js': net.encode(), '/game.js': patched()}; old = serve.server
    def server(port, h): h.changed = files; return old(port, h)
    serve.server = server
    nort = MODE == 'blocked'; note = lambda *a: print(f'{time.time() - t00:6.0f} s ', *a, flush=True)
    with sync_playwright() as p:
        lock = turn(); fresh = {'skysurf_tut': None, 'skysurf_lang': None, 'skysurf_q': 'low'}
        with Game(p, phone=True, play=False, saved=fresh) as A, Game(p, phone=False, size=(1280, 720), play=False, saved=fresh) as B:
            pics = []
            def pic(g, n): g.picture('cup_' + n); pics.append(n)
            def until(g, js, s=60, what=None, arg=None):
                e = time.time() + s
                while time.time() < e:
                    if g.js(js, arg): return True
                    g.page.wait_for_timeout(150)
                ok(what or 'waiting for ' + js[:80], False, 'nothing after %d s' % s); return False
            CHIP = "()=>{const n=document.querySelector('#rcUi .rc-net');if(!n)return ['no label'];const was=n.hidden;n.hidden=false;const a=n.getBoundingClientRect(),r=[...document.querySelectorAll('#rcUi .rc-main button,#rcUi .rc-main h2>span,#rcUi .rc-res h2,#rcUi .rc-main .rc-n')].filter(e=>{const q=e.getBoundingClientRect(),R=document.createRange();R.selectNodeContents(e);const t=e.tagName==='H2'?R.getBoundingClientRect():q;return t.width&&t.left<a.right&&t.right>a.left&&t.top<a.bottom&&t.bottom>a.top}).map(e=>e.innerText||e.dataset.a);n.hidden=was;return r}"
            def chip(where):
                for g, n in ((A, 'phone'), (B, 'computer')): x = g.js(CHIP); ok(f'{where}, {n}: the word "connecting" covers nothing', not x, x or '')
            tap = lambda g, sel: (g.page.tap if g.phone else g.page.click)(sel, timeout=15000)
            if nort: [g.js('window.RTCPeerConnection=undefined') for g in (A, B)]
            # ---- the first screens, by hand
            pic(A, '01_language'); tap(A, '#lgScr [data-l=es]'); tap(B, '#lgScr [data-l=en]'); A.page.wait_for_timeout(900); pic(A, '02_menu_es'); pic(B, '02_menu_en')
            tap(A, '#famBtn'); A.page.wait_for_timeout(1200); A.page.fill('#rcName', 'Íñigo'); A.page.wait_for_timeout(500); pic(A, '03_name'); tap(A, '#rcUi [data-a=enter]')
            t = time.time(); until(A, 'KidsTutorial.active()', 25, 'the tutorial begins by itself'); c = A.c.new_cdp_session(A.page); k = 0; shot = 0
            while A.js('KidsTutorial.active()') and time.time() - t < 260:       # a finger that wanders left and right, like a child's
                if k % 2 == 0: c.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': 420, 'y': 260}]})
                for j in range(12): c.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': 420 + (1 if (k // 2) % 2 else -1) * j * (3 if k % 2 == 0 else 1), 'y': 260}]}); A.page.wait_for_timeout(30)
                if k % 2: c.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
                k += 1
                if time.time() - t > shot * 6: pic(A, f'04_tutorial_{shot:02d}'); shot += 1
            ok(f'the whole tutorial on the phone, {time.time() - t:.0f} s', A.js('KidsTutorial.done()')); tut = A.js('KidsTutorial._state()'); note('tutorial', json.dumps(tut)[:300])
            until(A, "!!document.querySelector('.rc-lob')", 20, 'then the waiting room')
            B.js("localStorage.skysurf_kidtut='1'"); tap(B, '#famBtn'); B.page.wait_for_timeout(700); B.page.fill('#rcName', 'Grandpa Joe'); pic(B, '03_name_en'); tap(B, '#rcUi [data-a=enter]'); until(B, "!!document.querySelector('.rc-lob')", 25, 'the computer is in the waiting room too')
            # ---- 16 others
            br = p.chromium.launch(channel='chromium', args=FLAGS + ['--disable-features=WebRtcHideLocalIpsWithMdns', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows']); base = A.url.split('/index.html')[0]; bots = []; berr = []
            MANY_HERE = lambda: A.js('Race.people().length')
            def newbot(k, name=None):
                pg = br.new_context().new_page(); pg.on('pageerror', lambda e: berr.append(str(e)[:200])); pg.goto(base + '/version.json'); pg.evaluate(BOT, {'rides': rides, 'k': k, 'nortc': nort, 'pace': .8 - .02 * (k % 14)})
                for f in ('rules', 'net', 'race'): pg.add_script_tag(url=f'/race/{f}.js')
                pg.evaluate("([n,c])=>Race.join({name:n,color:c}).then(()=>{Race.setTut()})", [name or NAMES[k], k % 12]); return pg
            for k in range(MANY - 2 - (1 if MODE == 'trouble' else 0)): bots.append(newbot(k))
            until(A, f"Race.people().length==={MANY - (1 if MODE == 'trouble' else 0)}", 40, 'everybody is in the waiting room'); A.page.wait_for_timeout(6000); pic(A, '05_waiting'); pic(B, '05_waiting_en')
            chip('waiting room'); J = lambda pg: pg.evaluate('Race.count()'); all0 = J(A.page); ok('80 % have to be ready', all0['need'] == -(-MANY_HERE() * 4 // 5) and not all0['ready'], all0)
            tap(A, '.rc-foot [data-a=ready]'); A.page.wait_for_timeout(1500); ok('one tap on Ready, and everybody sees it', A.js('Race.me().ready') and J(B.page)['ready'] == 1, J(B.page)); pic(A, '06_ready'); pic(B, '06_ready_en')
            tap(A, '.rc-foot [data-a=ready]'); A.page.wait_for_timeout(1500); ok('and one more tap takes it back', J(B.page)['ready'] == 0); tap(A, '.rc-foot [data-a=ready]')
            A.js(PILOT, {'height': .4, 'lag': 0, 'keys': True}); B.js(PILOT, {'height': .3, 'lag': 12}); C = lambda: [x for x in [A.page, B.page] + bots]; winners = []
            def state(pg): return pg.evaluate("(()=>{const s=Race.state(),m=Race.me();return s?{phase:s.phase,round:s.round,alive:s.alive,out:s.out,ranks:s.ranks,names:s.names,places:s.places,role:m&&m.role,cup:s.cup,rounds:s.rounds,host:s.host,fin:s.fin}:null})()")
            for cup in range(CUPS):
                since = time.time()
                if cup: tap(A, '.rp-again')
                want_r = J(A.page)['need']; [b.evaluate('Race.ready()') for b in bots[:want_r - 2]]; A.page.wait_for_timeout(6000); s = J(A.page); ok('one too few: nothing starts', s['ready'] == want_r - 1 and s['left'] < 0 and A.js("/lobby|podium/.test(Race.state().phase)"), s)
                if cup: pic(A, '14_podium_ready')
                bots[want_r - 2].evaluate('Race.ready()'); until(A, 'Race.count().left>0', 6, '80 % are ready: it counts down'); pic(A, '07_countdown_lobby' if not cup else '15_podium_count')
                if not until(A, "Race.state()&&Race.state().phase!=='lobby'&&Race.state().phase!=='podium'", 20, 'the cup begins'): break
                s = state(A.page); want = A.js(f'RaceRules.places({len(s["alive"])})'); note(f'cup {cup + 1}: {len(s["alive"])} people, places {want}')
                r = 0; host_gone = False
                while True:
                    if not until(A, "r=>{const s=Race.state();return s.phase==='podium'||s.round>=r&&s.phase==='count'}", 60, f'round {r + 1} starts', r): break
                    s = state(A.page)
                    if s['phase'] == 'podium': break
                    r = s['round']; before = len(s['alive'])
                    if cup == 0: until(A, 'Race.state().startAt-Race.now()<1900', 12); pic(A, f'08_countdown{r + 1}')
                    until(A, "Race.state().phase!=='count'", 15); A.page.wait_for_timeout(1500 if r else 2500); fps = A.js("new Promise(d=>{let n=0,t=performance.now();const f=()=>{n++;performance.now()-t>4000?d(Math.round(n/4)):requestAnimationFrame(f)};requestAnimationFrame(f)})")
                    if cup == 0: pic(A, f'09_race_round{r + 1}'); A.page.wait_for_timeout(9000); pic(A, f'10_race_round{r + 1}_later'); pic(B, f'10_round{r + 1}_computer')
                    if cup == 0 and (state(B.page) or {}).get('role') == 'out' and not any('cheer' in x for x in pics):
                        B.page.locator('[data-k=fire]').first.click(timeout=5000); A.page.wait_for_timeout(700); pic(A, '11_cheer_arrives'); pic(B, '11_watching_and_cheer')
                    if MODE == 'trouble' and cup == 0:
                        if r == 0: bots[3].context.set_offline(True) if False else bots[3].close(); bots.pop(3); bots.append(newbot(17, 'Tarde')); note('one closes the game, one arrives late')
                        if r == 1: B.js('Race.leave()'); host_gone = True; note('the computer leaves'); A.page.wait_for_timeout(1500)
                        if r == 1: bots[1].evaluate("Race.leave()"); note('one more leaves')
                    until(A, "r=>{const s=Race.state();return s.phase==='podium'||s.phase==='result'||s.round>r}", 260, f'round {r + 1} ends', r); A.page.wait_for_timeout(1800); s = state(A.page)
                    if MODE == 'trouble' and r == 0: ok('who arrives late watches', state(bots[-1])['role'] == 'late', state(bots[-1])['role'])
                    if cup == 0: pic(A, f'12_result{r + 1}'); pic(B, f'12_result{r + 1}_computer')
                    if cup == 0 and s['phase'] == 'result' and not host_gone: chip(f'result {r + 1}')
                    left = len(s['alive']) if s['phase'] != 'podium' else 1; note(f'  round {r + 1}: {before} -> {left}, first {s["names"][s["alive"][0]][0]}, phone at {fps} pictures a second')
                    if MODE != 'trouble': ok(f'round {r + 1}: exactly {want[r]} go through', left == want[r], left)
                    if s['phase'] == 'podium' or left == 1: break
                    r += 1
                until(A, "Race.state().phase==='podium'", 40, 'the podium'); A.page.wait_for_timeout(9000); all_ = [state(x) for x in C() if x.evaluate('!!(window.Race&&Race.me())')]; ranks = {json.dumps(x['ranks']) for x in all_ if x}
                s = state(A.page); w = s['names'][s['ranks'][0]][0]; winners.append(w); ok(f'cup {cup + 1}: one winner ({w}), and all {len(all_)} phones show the same places', len(ranks) == 1 and len(s['alive']) == 1 and len(set(s['ranks'])) == len(s['ranks']), len(ranks)); note('  places:', ', '.join(f'{i + 1} {s["names"][x][0]}' for i, x in enumerate(s['ranks'])))
                if cup == 0: pic(A, '13_podium'); pic(B, '13_podium_en')
                a, m = svc.rate(since); ok(f'online traffic: {a} messages a second on average, {m} in the busiest second (limit 100)', m <= 100 and not svc.cuts, f'cut off {svc.cuts} times {svc.why[:6]}')
                if MODE == 'trouble': B.js("Race.me()||0"); break
            saved = [g.js("Object.keys(localStorage).filter(k=>/best_cup|ghost_cup/.test(k)).length") for g in (A, B)]; ok('nothing saved as a personal best', saved == [0, 0], saved)
            for g, n in ((A, 'phone'), (B, 'computer')): ok(f'no errors on the {n}', not g.errors, g.errors or '')
            ok('no errors on the others', not berr, berr[:3] or ''); note('winners:', winners); br.close()
    print('all together:', f'{len(bad)} WRONG: {bad}' if bad else 'everything works'); sys.exit(1 if bad else 0)


if __name__ == '__main__': main()
