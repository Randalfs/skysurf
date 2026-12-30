/* Race music: 15 tracks, 128 BPM, 96 bars each. Replaces window.ThemeMusic (loaded after music.js).
   Theme index -> track index (wraps after 15). Theme change: wait for next bar, crossfade 4 bars.
   A world can have a song of its own (OWN): it repeats and is not in the list for the others. A world in SILENT has its music in its own sound file.
   Last 8 bars: auto-crossfade into the next track. Fade out 1.5 s on pause/menu/finish. */
(function () {
  var FILES = ['01_synthwave','02_dance','03_arcade','04_epic','05_dark','06_pop','07_tropical','08_neosoul',
    '09_sunrise','10_dreamy','11_chill','12_gospel','13_dance','14_synthwave','15_epic'];
  var LISTED = FILES.length, OWN = { synthwave: FILES.push('16_dash') - 1 }, BPM = { '16_dash': 150 }, SILENT = { bayou: 1 };
  var OUTRO = 8;
  function barOf(i) { return 60 / (BPM[FILES[i]] || 128) * 4; } /* every song has 96 bars */
  var EXT = (function () { try { var a = document.createElement('audio'); return a.canPlayType('audio/ogg; codecs=opus') ? '.ogg' : '.m4a'; } catch (e) { return '.m4a'; } })();
  var ctx = null, out = null, cache = {}, cur = null, idx = 0, timer = null, active = false, themeId = null, job = 0;
  var enabled = (function () { try { return localStorage.getItem('skysurf_music') !== '0'; } catch (e) { return true; } })();
  var vol = (function () { try { var o = JSON.parse(localStorage.getItem('skysurf_vol') || '{}'); return (o.master == null ? .8 : o.master) * (o.music == null ? .7 : o.music); } catch (e) { return .56; } })();

  function wrap(i) { return i >= LISTED && i < FILES.length ? i : ((i % LISTED) + LISTED) % LISTED; }
  function after(i) { return i >= LISTED ? i : wrap(i + 1); } /* a world's own song is followed by itself */
  function silent(id) { var m = window.__mapInfo && window.__mapInfo().id; return !!SILENT[id] && !(window.SkyMaps || []).some(function (q) { return q.id === m && q.ownLook; }); } /* a map with a look of its own hides the world and its sounds */
  function song(id) { return OWN[id] != null ? OWN[id] : wrap(themeIndex(id)); }
  function init() {
    if (ctx) return true;
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return false; }
    out = ctx.createGain(); out.gain.value = vol; out.connect(ctx.destination); return true;
  }
  function load(i) {
    i = wrap(i);
    if (!cache[i]) cache[i] = fetch('audio/race/' + FILES[i] + EXT).then(function (r) { return r.arrayBuffer(); })
      .then(function (b) { return new Promise(function (ok, no) { ctx.decodeAudioData(b, ok, no); }); })
      .catch(function (e) { delete cache[i]; throw e; });
    return cache[i];
  }
  function themeIndex(id) {
    var s = document.getElementById('themeSel'); if (!s) return 0;
    for (var k = 0; k < s.options.length; k++) if (s.options[k].value === id) return k;
    return 0;
  }
  function play(buf, at, startGain, fade) { /* the song idx */
    var src = ctx.createBufferSource(), g = ctx.createGain();
    src.buffer = buf; src.connect(g); g.connect(out);
    g.gain.setValueAtTime(startGain, at); if (fade) g.gain.linearRampToValueAtTime(1, at + fade);
    src.start(at, 0);
    var c = { src: src, g: g, t0: at, bar: barOf(idx) }; cur = c;
    clearTimeout(timer);
    var outro = c.t0 + (96 - OUTRO) * c.bar;
    timer = setTimeout(function () { if (cur === c && active) goTo(after(idx), OUTRO); }, Math.max(0, (outro - ctx.currentTime - .02) * 1000));
  }
  function goTo(i, bars) {
    i = wrap(i); var n = ++job; /* only the newest wish counts */
    return load(i).then(function (buf) {
      if (!active || n !== job) return;
      var t = ctx.currentTime, c = cur;
      if (!c) { idx = i; play(buf, t + .05, 0, .4); load(after(i)).catch(function () {}); return; }
      var pos = t - c.t0, wait = (c.bar - (pos % c.bar)) % c.bar, at = t + Math.max(wait, .03), fade = bars * c.bar;
      c.g.gain.setValueAtTime(1, at); c.g.gain.linearRampToValueAtTime(0, at + fade);
      try { c.src.stop(at + fade + .1); } catch (e) {}
      idx = i; play(buf, at, 0, fade); load(after(i)).catch(function () {});
    }).catch(function (e) { console.warn('race music', e); });
  }
  function startTrack() {
    if (!enabled || silent(themeId) || !init()) return;
    if (ctx.state === 'suspended') ctx.resume();
    active = true;
    var i = song(themeId);
    if (cur && idx === i) return;
    goTo(i, 4);
  }
  function stopTrack(sec) {
    active = false; clearTimeout(timer);
    var c = cur; cur = null; if (!c || !ctx) return;
    var t = ctx.currentTime; sec = sec == null ? 1.5 : sec;
    c.g.gain.cancelScheduledValues(t); c.g.gain.setValueAtTime(c.g.gain.value, t); c.g.gain.linearRampToValueAtTime(0, t + sec);
    try { c.src.stop(t + sec + .1); } catch (e) {}
  }

  /* race state: playing when the menu overlay is hidden and the run is not finished */
  function racing() {
    var ov = document.getElementById('overlay');
    if (!ov || ov.style.display !== 'none') return false;
    try { if (window.__g && __g.state().finished) return false; } catch (e) {}
    return true;
  }
  setInterval(function () {
    var r = racing();
    if (r && !active && enabled) startTrack();
    else if (!r && active) stopTrack(1.5);
  }, 250);

  var old = window.ThemeMusic || {};
  window.ThemeMusic = {
    set: function (id) {
      themeId = id;
      if (old.set) try { old.set('__none__'); } catch (e) {}   /* silence the old per-theme player */
      if (active && silent(id)) stopTrack(1);
      else if (active && enabled) { var i = song(id); if (i !== idx || !cur) goTo(i, 4); else job++; }
    },
    setVol: function (v) { vol = v; if (out) out.gain.setTargetAtTime(Math.max(0, Math.min(1, v)), ctx.currentTime, .05); },
    toggle: function () {
      enabled = !enabled; try { localStorage.setItem('skysurf_music', enabled ? '1' : '0'); } catch (e) {}
      if (!enabled) stopTrack(.4); return enabled;
    },
    resume: function () { if (ctx && ctx.state === 'suspended') ctx.resume(); },
    state: function () { return { active: active, track: FILES[idx], ext: EXT, playing: !!cur, ctx: ctx && ctx.state }; }
  };
  ['pointerdown', 'keydown'].forEach(function (ev) { addEventListener(ev, function () { window.ThemeMusic.resume(); }, { passive: true }); });
})();
