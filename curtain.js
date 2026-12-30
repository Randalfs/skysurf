/* The curtain: what you see while the game gets a track or a world ready. The page is never loaded again for that, so full screen stays.
   First start: index.html shows it at once (<div id="cu"> with its own style and first lines, before any other file has come), with a picture of the world you rode last. The name fills with light, glides to its place in the menu,
   and the picture melts into the real world. That happens when the world stands and everything it needs is on the graphics card, so nothing stutters afterwards.
   Curtain.run({ theme, map, cover, title, sub }, work) -> promise, resolves when the new track or world is ready to ride:
     from the menu      the last view stays behind the menu, a new world shows its photo at once, and it melts into the real thing
     cover: true        the loading screen with a title, for everything that goes straight into a ride (tutorial, random track, next round online)
   Only transform and opacity are animated: those keep moving while the game is busy. Pictures: img/load/WORLD.webp, or the map's name for the maps with their own look.
   Curtain.dark: nobody sees the world right now, so game.js moves it but does not draw it. */
(function () {
  var D = document, H = D.documentElement, cu = D.getElementById('cu'), C = window.Curtain = { busy: false, dark: !!cu }, calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!cu || !H.animate) { C.dark = false; H.classList.remove('booting'); if (cu) cu.remove(); C.run = function (o, work) { return Promise.resolve(work()); }; return; }
  function now() { return performance.now(); }
  function $(s) { return cu.querySelector(s); }
  function wait(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
  function frame() { return new Promise(function (r) { requestAnimationFrame(r); setTimeout(r, 250); }); } /* a hidden tab gets no pictures: go on all the same */
  function painted() { return frame().then(frame); }

  /* ---------- the photos ---------- */
  var had = {};
  function photoOf(world, map) { return 'img/load/' + (/^surf_/.test(map || '') ? map : world) + '.webp'; }
  function photo(src) { /* the picture when it can be shown at once, null when there is none */
    return had[src] || (had[src] = new Promise(function (ok) { var i = new Image(); i.alt = ''; i.onload = function () { (i.decode ? i.decode() : Promise.resolve()).then(function () { ok(i); }, function () { ok(i); }); }; i.onerror = function () { delete had[src]; ok(null); }; i.src = src; }));
  }
  D.addEventListener('pointerover', function (e) { /* pointing at a world is enough to fetch its photo and its models */
    var c = e.target.closest && e.target.closest('.mw-card'), w = c && c.dataset.v; if (!w || c.classList.contains('on')) return; photo(photoOf(w)); if (window.Packs) Packs.soon(w);
  }, { passive: true });
  function map() { return window.__mapInfo ? __mapInfo().id : ''; }
  function world() { try { return localStorage.getItem('skysurf_theme') || ''; } catch (e) { return ''; } } /* the one that stands. The list in the menu already shows the next one */

  /* the world stands, what never moves is merged, all of it is on the graphics card, and the pictures come quickly again */
  async function ready(most) {
    var t0 = now(), quick = 0, last, t; while (!window.__batchInfo && now() - t0 < 2500) await frame();
    if (window.__warm) try { await __warm(most); } catch (e) { console.error(e); }
    if (window.Skater && Skater.warm) Skater.warm(); C.dark = false; for (last = now(); quick < 3 && now() - t0 < most + 600; last = t) { await frame(); t = now(); quick = t - last < 45 ? quick + 1 : 0; }
  }

  /* ---------- behind the menu ---------- */
  async function melt(o, work) {
    var c = D.getElementById('c'), box = D.createElement('div'), s = D.createElement('canvas'), k = Math.min(1, 1470 / c.width), pic = null, src, own = /^surf_/.test(o.map || map()); box.className = 'cu-melt';
    s.width = Math.round(c.width * k); s.height = Math.round(c.height * k); s.style.filter = c.style.filter; try { if (!C.dark) __render(now()); s.getContext('2d').drawImage(c, 0, 0, s.width, s.height); } catch (e) {} box.appendChild(s); c.after(box); /* under one that is still melting */
    var glow = o.map ? 'cu-map' : 'cu-world'; H.classList.add(glow); if (own ? o.map && o.map !== map() : (o.theme && o.theme !== world()) || /^surf_/.test(map())) do { /* once more when somebody picks another one meanwhile */
      src = photoOf(o.theme || world(), o.map || map()); if ((pic = await Promise.race([photo(src), wait(400)]))) { pic = pic.cloneNode(); box.appendChild(pic); pic.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 260, easing: 'ease-out', fill: 'both' }); await wait(240); }
    } while (src !== photoOf(o.theme || world(), o.map || map()));
    await painted(); C.dark = true;
    try { var r = await work(); await ready(1500); return r; } finally {
      C.dark = false; H.classList.remove(glow); var gone = function () { box.remove(); }; box.animate([{ opacity: 1 }, { opacity: 0 }], { duration: pic ? 480 : 340, easing: 'ease-in-out', fill: 'both' }).onfinish = gone; setTimeout(gone, 900);
    }
  }

  /* ---------- the loading screen ---------- */
  var fly = null, shown = ''; /* the name on its way to its place in the menu; the photo that belongs to the loading screen */
  function say(title, sub, tip) { cu.classList.toggle('logo', !title); cu.querySelectorAll('b s,b i').forEach(function (e) { if (title) e.textContent = title; else e.innerHTML = skLogo(); }); /* no title: the logo */ $('em').textContent = sub || ''; $('.cu-tip').textContent = tip || ''; }
  async function cover(o, work) {
    if (fly) { fly.cancel(); fly = null; H.classList.remove('arrive', 'here'); } var t0 = now(), img = $('img'), src = shown = photoOf(o.theme || world(), o.map || map()); cu.classList.remove('pic', 'late');
    photo(src).then(function (pic) { if (pic && shown === src) { if (img !== pic) img.replaceWith(pic); /* the loaded picture itself: asking for the same address again can mean waiting for it a second time */ cu.classList.toggle('late', cu.classList.contains('on')); cu.classList.add('pic'); } }); await Promise.race([photo(src), wait(150)]); /* a late photo fades in */
    say(o.title === 'SKYSURF' ? '' : o.title, o.sub, __cu.tip()); __cu.fill(0, 0); cu.classList.remove('first', 'leave'); cu.classList.add('on'); await wait(280); __cu.fill(o.slow ? 94 : 70, o.slow ? 9000 : 1400, o.slow ? 'cubic-bezier(.1,.6,.4,1)' : 'cubic-bezier(.2,.6,.4,1)'); await painted(); C.dark = true;
    try { var r = await work(); await ready(2500); __cu.fill(100, 240); await wait(Math.max(260, 900 - (now() - t0))); return r; } finally { C.dark = false; H.classList.add('cu-go'); cu.classList.remove('on'); t0 = now(); (function look() { if ((window.__g && __g.playing()) || now() - t0 > 900) H.classList.remove('cu-go'); else setTimeout(look, 30); })(); } /* the menu must not flash up before the ride begins */
  }
  C.run = async function (o, work) { /* in the middle of a ride (key G) nothing may cover the view: it just happens */
    if (starting) await starting; if (window.__g && __g.playing() && !o.cover) return work(); C.busy = true; try { return await (o.cover ? cover(o, work) : melt(o, work)); } finally { C.busy = false; }
  };
  C.hold = async function (o, work) { if (starting) await starting; return cover(o, work); }; /* the loading screen over something that is already on its way */

  /* ---------- the first start ---------- */
  async function first() {
    var t0 = now(), css = function () { return !D.querySelector('link[media=print]'); }; while ((!window.__ctx || !css()) && now() - t0 < 8000) await wait(50);
    await ready(3500); __cu.fill(100, 260); await wait(300); try { localStorage.setItem('skysurf_boot', Math.round(now())); } catch (e) {}
    await arrive(); if (window.Packs) Packs.rest(function () { return !D.hidden && !C.busy && D.getElementById('overlay').style.display !== 'none'; });
    setTimeout(function () { if (window.Skater) Skater.load(); }, 900); /* the body for the pause screen, the ghosts and the finish: now, not in the middle of the first ride */
  }
  async function arrive() {
    if (!H.classList.contains('booting')) return; /* somebody was faster (a test) */
    if (D.getElementById('inst')) { H.classList.remove('booting'); cu.classList.remove('on'); return; } /* phones first see how to put the game on their home screen (install.js): just fade into that */
    cu.classList.add('leave'); H.classList.add('arrive'); H.classList.remove('booting'); var h = D.querySelector('#modeScr h1'), b = $('b'), a = b.getBoundingClientRect(), z = h && h.getBoundingClientRect();
    if (z && z.width && !calm && Math.abs(z.width / z.height - a.width / a.height) < .2) { /* the logo flies to its place in the menu */
      fly = b.animate([{ transform: 'none' }, { transform: 'translate(' + (z.left + z.width / 2 - a.left - a.width / 2) + 'px,' + (z.top + z.height / 2 - a.top - a.height / 2) + 'px) scale(' + z.height / a.height + ')' }], { duration: 720, easing: 'cubic-bezier(.3,.7,.15,1)', fill: 'both' });
      await Promise.race([fly.finished, wait(1100)]); H.classList.add('here'); cu.classList.remove('on'); setTimeout(function () { if (fly) { fly.cancel(); fly = null; H.classList.remove('arrive', 'here'); } }, 700);
    } else { H.classList.add('here'); cu.classList.remove('on'); setTimeout(function () { H.classList.remove('arrive', 'here'); }, 700); } /* a phone on its side has the wide logo in the corner: that one is just there */
  }
  C.lift = function () { C.dark = false; H.classList.remove('booting', 'arrive'); cu.classList.remove('on'); }; /* the emergency exit, see index.html */
  var starting = new Promise(function (r) { if (D.readyState === 'loading') D.addEventListener('DOMContentLoaded', r); else r(); }).then(first).catch(function (e) { console.error(e); C.lift(); }).then(function () { starting = null; }); /* a round online can begin while the page is still loading: one after the other */
})();
