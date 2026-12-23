#!/bin/sh
# Only for the session that publishes, once, right before the last commit and the push to main.
# 1. stops if somebody else published in the meantime   2. raises the ?v= number of every script and stylesheet that changed since the
# last publish, so phones fetch the new one   3. stamps a new build number, which makes the "New version available" banner appear.
cd "$(dirname "$0")/.." || exit 1
git fetch -q origin || { echo "Could not reach GitHub, nothing changed."; exit 1; }
git merge-base --is-ancestor origin/main HEAD || { echo "Somebody published since this copy was made. First: git merge origin/main"; exit 1; }
exec python3 - <<'P'
import re, subprocess, time
def git(*a): return subprocess.run(['git', *a], capture_output=True, text=True, check=True).stdout
def number(page, f):
    m = re.search(r'"%s(?:\?v=(\d+))?"' % re.escape(f), page); return m and int(m.group(1) or 1)
live, page = git('show', 'origin/main:index.html'), open('index.html', encoding='utf-8', newline='').read()
for f in git('diff', '--name-only', 'origin/main', '--', '*.js', '*.css').split('\n'):
    if not f or f.startswith('tools/'): continue
    was, now = number(live, f), number(page, f)
    if now is None: print(f'  {f}: the page does not load it by itself; if another script does, raise the number there'); continue
    if was is not None and now <= was: page = re.sub(r'"%s(?:\?v=\d+)?"' % re.escape(f), f'"{f}?v={was + 1}"', page); now = was + 1
    print(f'  {f}: ' + ('new' if was is None else f'{was} -> {now}'))
build = time.strftime('%Y%m%d%H%M%S')
page, n = re.subn(r'<meta name="build" content="[^"]*">', f'<meta name="build" content="{build}">', page)
if n != 1: raise SystemExit('index.html has no build number, nothing changed.')
open('index.html', 'w', encoding='utf-8', newline='').write(page); open('version.json', 'w').write('{"build":"%s"}\n' % build)
print('build', build)
P
