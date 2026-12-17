/* Per-theme synthesised soundscapes (Bayou-style). Modules in ambience/amb_<theme>.js register window.Ambience.mods[id] = { start(ac, out, U), stop() }.
   Hub owns one AudioContext, fades modules in/out on theme change and applies the Music/Effects sliders. */
(function () {
  var A = window.Ambience = window.Ambience || {}; A.mods = A.mods || {};
  var TRIM = { rust: .17, thunder: .7, arcane: .4, solar: .45, overgrowth: .55, synthwave: 2.4, pantry: 2.0, valorant: 1.8, chrono: 1.8, csgo: 1.0, skysurf: .9, fortnite: 1.0, minecraft: .9, rocketleague: 1.0 };
  var ac = null, bus = null, cur = null, curId = null, lvM = .5, lvS = .8, nb = {}, started = false;
  var U = A.util = {
    noise: function (ctx, kind, secs) { var key = kind + secs + ctx.sampleRate; if (nb[key]) return nb[key]; var n = Math.floor(ctx.sampleRate * secs), b = ctx.createBuffer(2, n, ctx.sampleRate);
      for (var c = 0; c < 2; c++) { var d = b.getChannelData(c), last = 0, b0 = 0, b1 = 0, b2 = 0; for (var i = 0; i < n; i++) { var w = Math.random() * 2 - 1;
        if (kind === 'brown') { last = (last + .02 * w) / 1.02; d[i] = last * 3.5; } else if (kind === 'pink') { b0 = .99765 * b0 + w * .099046; b1 = .963 * b1 + w * .2965164; b2 = .57 * b2 + w * 1.0526913; d[i] = (b0 + b1 + b2 + w * .1848) * .2; } else d[i] = w; } }
      return nb[key] = b; },
    loopNoise: function (ctx, kind, secs) { var s = ctx.createBufferSource(); s.buffer = U.noise(ctx, kind || 'white', secs || 3); s.loop = true; s.start(0, Math.random() * (secs || 3) * .8); return s; },
    reverb: function (ctx, secs, decay) { var n = Math.floor(ctx.sampleRate * (secs || 2.2)), b = ctx.createBuffer(2, n, ctx.sampleRate); for (var c = 0; c < 2; c++) { var d = b.getChannelData(c); for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, decay || 2.6); } var cv = ctx.createConvolver(); cv.buffer = b; return cv; },
    /* attack-decay envelope on a GainNode starting at t */
    env: function (g, t, a, d, peak) { g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); },
    /* call fn at random intervals (seconds) until stopped; returns a stop function */
    every: function (lo, hi, fn) { var h = null, dead = false; (function loop() { if (dead) return; h = setTimeout(function () { if (dead) return; try { fn(); } catch (e) { console.error('amb', e); } loop(); }, (lo + Math.random() * (hi - lo)) * 1000); })(); return function () { dead = true; clearTimeout(h); }; }
  };
  function ensure() { if (ac) return true; try { ac = new (window.AudioContext || window.webkitAudioContext)(); bus = ac.createGain(); bus.gain.value = 0; var comp = ac.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 3; bus.connect(comp); comp.connect(ac.destination); } catch (e) { return false; } return true; }
  function level() { return Math.max(0, Math.min(1, (lvM * .55 + lvS * .45))); }
  function resume() { if (ac && ac.state === 'suspended') ac.resume(); }
  ['pointerdown', 'keydown'].forEach(function (ev) { addEventListener(ev, resume, { passive: true }); });
  function killCur() { var m = cur, b = bus; cur = null; if (!m) return; try { m.mod.stop(); } catch (e) {} setTimeout(function () { try { m.out.disconnect(); } catch (e) {} }, 1800); try { m.out.gain.setTargetAtTime(0, ac.currentTime, .5); } catch (e) {} }
  A.set = function (id) {
    if (id === curId) return; curId = id; if (!ensure()) return; killCur();
    var mod = A.mods[id]; if (!mod || id === 'bayou' || id === 'andes') { return; }
    try { var out = ac.createGain(); out.gain.value = 0; out.connect(bus); cur = { mod: mod, out: out }; mod.start(ac, out, U); out.gain.setTargetAtTime(TRIM[id] || 1, ac.currentTime, 1.2); resume(); } catch (e) { console.error('ambience ' + id, e); cur = null; }
    bus.gain.setTargetAtTime(level(), ac.currentTime, .1);
  };
  A.setLevels = function (m, s) { lvM = m; lvS = s; if (ac && bus) bus.gain.setTargetAtTime(level(), ac.currentTime, .1); };
  A.rms = function () { return cur ? 1 : 0; };
})();
