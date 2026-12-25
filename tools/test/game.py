"""Shared by the test tools. It serves THIS copy of the game on a free port of its own and opens it in a hidden browser that cannot
reach the internet, so no test ever lands in the real leaderboard or in a real online room. Tests of several sessions take turns."""
import base64, fcntl, json, os, sys, threading, time
try: from playwright.sync_api import sync_playwright
except ImportError: sys.exit('The test tools need Playwright:  python3 -m pip install playwright  and then  python3 -m playwright install chromium')
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(HERE)); SHOTS = os.path.join(ROOT, 'shots')
sys.path.insert(0, os.path.join(ROOT, 'tools'))
import serve
os.makedirs(SHOTS, exist_ok=True)
FLAGS = (['--use-angle=metal'] if sys.platform == 'darwin' else []) + ['--enable-gpu', '--ignore-gpu-blocklist', '--mute-audio', '--enable-precise-memory-info', '--disable-background-timer-throttling', '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1']
PHONE, COMPUTER = (852, 393), (1280, 720)


def turn(alone=False):
    """At most two tests run at once on this computer, whichever copy they come from. alone=True: no other test meanwhile, for measuring speed."""
    held, told = [], False
    for k in ((0, 1) if alone else (None,)):
        while True:
            for n in ((k,) if alone else (0, 1)):
                f = open(f'/tmp/skysurf_shot_{n}.lock', 'w')
                try: fcntl.flock(f, fcntl.LOCK_EX | fcntl.LOCK_NB); held.append(f); break
                except OSError: f.close()
            else:
                if not told: print('waiting for another test to finish ...', flush=True); told = True
                time.sleep(1); continue
            break
    return held


def patched():
    """game.js with three small windows for the rig: where the ramps are, where the rider falls, and a way to move along the track"""
    s = open(os.path.join(ROOT, 'game.js')).read()
    for old, new in (('window.__vm = vm; window.__g = {', 'window.__test={MAP,N,rampPt,ramps:window.__ramps||[],falls:window.__falls=[],settle(){ppos.copy(pos);acc=0;},setIdx(v){curIdx=v;}};window.__vm = vm; window.__g = {'),
                     ('function addRamp(k, s, i0, i1, o) {', 'function addRamp(k, s, i0, i1, o) {(window.__ramps=window.__ramps||[]).push({k,s,i0,i1,o});'),
                     ('function respawn() {', 'function respawn() {if(window.__falls)__falls.push(curIdx);')):
        if s.count(old) != 1: sys.exit(f'game.js has changed: "{old}" is not there exactly once. Update patched() in tools/test/game.py.')
        s = s.replace(old, new)
    return s.encode()


class Game:
    """with Game(p, world, map, phone=..., rig=...) as g:   g.js('...') runs code in the page; g.errors lists everything that went wrong"""
    def __init__(self, p, world='skysurf', map='sunset', phone=False, size=None, rig=False, saved=None, flags='', play=True):
        h = type('H', (serve.Handler,), {'changed': {'/game.js': patched()} if rig else {}}); self.srv = serve.server(0, h); threading.Thread(target=self.srv.serve_forever, daemon=True).start()
        self.url = f'http://127.0.0.1:{self.srv.server_address[1]}/index.html?' + ('touch=1' if phone else 'pc=1') + flags
        self.errors, self.phone = [], phone; w, hh = size or (PHONE if phone else COMPUTER)
        self.b = p.chromium.launch(channel='chromium', args=FLAGS + (['--disable-frame-rate-limit'] if rig else []))
        self.c = self.b.new_context(viewport={'width': w, 'height': hh}, device_scale_factor=3 if phone else 1, has_touch=phone, is_mobile=phone, service_workers='block'); pg = self.page = self.c.new_page()
        note = lambda t: self.errors.append(t[:220]) if t[:220] not in self.errors else None
        pg.on('pageerror', lambda e: note(str(e)) if 'pointer lock' not in str(e) else None)
        pg.on('console', lambda m: note(m.text) if m.type == 'error' and 'ERR_NAME_NOT_RESOLVED' not in m.text and 'Failed to load resource' not in m.text else None)
        pg.on('response', lambda r: note(f'missing file ({r.status}): {r.url.split("/", 3)[-1]}') if r.status >= 400 else None)
        m, *more = map.split(':'); keep = {'skysurf_map': m, 'skysurf_theme': world, 'skysurf_mute': '1', 'skysurf_tut': '1', 'skysurf_lang': 'en', 'skysurf_ghost': '0', 'skysurf_seed': more[0] if more else '7', 'skysurf_len': 'medium', 'skysurf_diff': 'hard'}
        if rig: keep['skysurf_q'] = 'high'
        keep.update(saved or {})
        pg.add_init_script('if(!sessionStorage.testing){sessionStorage.testing=1;const s=%s;for(const k in s)if(s[k]!==null)localStorage.setItem(k,s[k]);}' % json.dumps(keep))
        if rig: pg.add_init_script(path=os.path.join(HERE, 'rig.js'))
        t = time.time()
        try: pg.goto(self.url, wait_until='load', timeout=60000); pg.wait_for_function('window.__g&&window.__ctx&&!document.documentElement.classList.contains("booting")', timeout=30000) # the loading screen has gone
        except Exception as e: self.__exit__(); raise SystemExit(f'The game did not start within {time.time() - t:.0f} seconds ({str(e).splitlines()[0]}). What went wrong: {self.errors or "nothing was reported"}')
        self.ready = time.time() - t
        pg.wait_for_timeout(3500); got = self.js('[localStorage.skysurf_map,localStorage.skysurf_theme]')
        if got != [m, world]: note(f'asked for map {m} and world {world}, but the game opened {got[0]} and {got[1]}')
        self.js("(document.getElementById('inst')||{remove(){}}).remove()")
        if play: self.js("document.documentElement.classList.remove('booting');__g.start()"); pg.wait_for_timeout(1200)
        if rig: self.js('Rig.stop()')

    def js(self, code, arg=None): return self.page.evaluate(code, arg)

    def picture(self, name): f = os.path.join(SHOTS, name + '.png'); self.page.screenshot(path=f); return os.path.relpath(f, ROOT)

    def save(self, name, b64): f = os.path.join(SHOTS, name + '.jpg'); open(f, 'wb').write(base64.b64decode(b64)); return f

    def __enter__(self): return self

    def __exit__(self, *a): self.b.close(); self.srv.shutdown(); self.srv.server_close()


def sheet(files, name, across=2, w=960):
    """all pictures of one run on a single sheet"""
    try: from PIL import Image
    except ImportError: return None
    pics = [Image.open(f).convert('RGB') for f in files]; h = max(round(q.height * w / q.width) for q in pics); im = Image.new('RGB', (w * min(across, len(pics)), h * -(-len(pics) // across)))
    for k, q in enumerate(pics): im.paste(q.resize((w, round(q.height * w / q.width))), (k % across * w, k // across * h))
    f = os.path.join(SHOTS, name + '.jpg'); im.save(f, quality=88); return os.path.relpath(f, ROOT)
