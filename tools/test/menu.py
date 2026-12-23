#!/usr/bin/env python3
"""Every page of the menu at common screen sizes: pictures, plus a list of words or buttons that overlap or are cut off.
  python3 tools/test/menu.py [size ...]        e.g.  menu.py 1280x720 phone:844x390      (phone: in front = the phone version)
Pictures: shots/menu_SIZE.jpg. A listed overlap is a hint: look at the picture before changing anything."""
import sys
from game import *
sizes, find, bad = sys.argv[1:] or ['1280x720', '1440x780', '1920x1000', 'phone:852x393', 'phone:667x375'], open(os.path.join(HERE, 'menu.js')).read(), 0
CLICK = "s=>{const e=[...document.querySelectorAll(s)].find(e=>e.offsetParent||getComputedStyle(e).position==='fixed');if(e)e.click();return !!e}"
with sync_playwright() as p:
    lock = turn()
    for s in sizes:
        phone = s.startswith('phone:'); w, h = map(int, s.split(':')[-1].split('x')); tag = s.replace(':', '_'); pics = []
        with Game(p, 'skysurf', 'sunset', phone, size=(w, h), play=False) as g:
            g.js("document.documentElement.classList.remove('booting')"); g.page.wait_for_timeout(700)
            def page(name):
                global bad
                g.page.wait_for_timeout(450); f = os.path.join(SHOTS, f'menu_{tag}_{len(pics)}.png'); g.page.screenshot(path=f); pics.append(f); L = g.js(find); bad += len(L)
                print(f'{s} {name}: {"fine" if not L else ""}', flush=True)
                for x in L[:12]: print('     ', x)
            page('first page')
            if g.js(CLICK, '[data-mode=single]'): page('single player')
            for t in g.js("[...document.querySelectorAll('.mn-tabs button')].filter(e=>e.offsetParent).map(e=>e.dataset.tab)"):
                if t != 'loadout' and g.js(CLICK, f'.mn-tabs [data-tab={t}]'): page('tab ' + t)
            print('   errors:', g.errors or 'none', '| pictures:', sheet(pics, f'menu_{tag}', across=2 if phone else 3, w=900 if phone else 800))
            for f in pics: os.remove(f)
