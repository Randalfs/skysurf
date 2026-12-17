/* Bayou night soundscape (fully synthesised, no files): lapping water, crickets, frogs, owl, creaking wood, distant bell,
   and a far-off tavern waltz. API: BayouAudio.start()/stop()/setLevels(music, sfx)/rms() */
(function () {
  'use strict';
  var AC = null, out, mus, amb, verb, running = false, timers = [], nodes = [], an, lvM = .5, lvS = .8, resumeBound = false;

  function noiseBuf(kind, secs) {
    var n = Math.floor(AC.sampleRate * secs), b = AC.createBuffer(2, n, AC.sampleRate);
    for (var c = 0; c < 2; c++) {
      var d = b.getChannelData(c), last = 0, b0 = 0, b1 = 0, b2 = 0;
      for (var i = 0; i < n; i++) {
        var w = Math.random() * 2 - 1;
        if (kind === 'brown') { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; }
        else { b0 = .99765 * b0 + w * .099046; b1 = .963 * b1 + w * .2965164; b2 = .57 * b2 + w * 1.0526913; d[i] = (b0 + b1 + b2 + w * .1848) * .2; }
      }
      /* seamless loop: crossfade the tail into the head */
      var f = Math.floor(n * .05);
      for (var j = 0; j < f; j++) { var k = j / f; d[j] = d[j] * k + d[n - f + j] * (1 - k); }
    }
    return b;
  }
  function impulse(secs, decay) {
    var n = Math.floor(AC.sampleRate * secs), b = AC.createBuffer(2, n, AC.sampleRate);
    for (var c = 0; c < 2; c++) { var d = b.getChannelData(c); for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, decay); }
    return b;
  }
  function loopSrc(buf) { var s = AC.createBufferSource(); s.buffer = buf; s.loop = true; s.start(0, Math.random() * buf.duration * .5); nodes.push(s); return s; }
  function osc(type, f) { var o = AC.createOscillator(); o.type = type; o.frequency.value = f; nodes.push(o); return o; }
  function gain(v) { var g = AC.createGain(); g.gain.value = v; return g; }
  function filt(type, f, q) { var x = AC.createBiquadFilter(); x.type = type; x.frequency.value = f; if (q) x.Q.value = q; return x; }
  function pan(p) { if (AC.createStereoPanner) { var s = AC.createStereoPanner(); s.pan.value = p; return s; } return gain(1); }
  function later(fn, ms) { var t = setTimeout(function () { if (running) fn(); }, ms); timers.push(t); }
  function rnd(a, b) { return a + Math.random() * (b - a); }

  /* ---------------------------------------------------------------- water */
  function water() {
    var brown = noiseBuf('brown', 6), pink = noiseBuf('pink', 5);
    // deep slow swell
    var s1 = loopSrc(brown), lp = filt('lowpass', 420, .5), g1 = gain(.0), l1 = osc('sine', .11), l1g = gain(.16);
    s1.connect(lp); lp.connect(g1); g1.gain.value = .3; l1.connect(l1g); l1g.connect(g1.gain); g1.connect(amb); l1.start();
    // lapping against hulls and piles
    var s2 = loopSrc(pink), bp = filt('bandpass', 620, 1.1), g2 = gain(.0), l2 = osc('sine', .27), l2g = gain(.12), l2b = osc('sine', .43), l2bg = gain(.08);
    s2.connect(bp); bp.connect(g2); g2.gain.value = .13; l2.connect(l2g); l2g.connect(g2.gain); l2b.connect(l2bg); l2bg.connect(g2.gain); g2.connect(amb); l2.start(); l2b.start();
    // splashy sparkle
    var s3 = loopSrc(pink), hp = filt('highpass', 2400, .6), g3 = gain(.0), l3 = osc('sine', .19), l3g = gain(.018);
    s3.connect(hp); hp.connect(g3); g3.gain.value = .02; l3.connect(l3g); l3g.connect(g3.gain); g3.connect(amb); l3.start();
    // drips / plops
    (function plop() {
      var t = AC.currentTime, o = osc('sine', rnd(700, 1200)), g = gain(0), p = pan(rnd(-.8, .8));
      o.frequency.setValueAtTime(o.frequency.value, t); o.frequency.exponentialRampToValueAtTime(rnd(220, 380), t + .09);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(rnd(.05, .14), t + .006); g.gain.exponentialRampToValueAtTime(.0001, t + .16);
      o.connect(g); g.connect(p); p.connect(amb); o.start(t); o.stop(t + .2);
      later(plop, rnd(900, 4200));
    })();
    // oar dip / bigger slosh
    (function slosh() {
      var t = AC.currentTime, s = AC.createBufferSource(); s.buffer = pink; var f = filt('bandpass', rnd(350, 900), .9), g = gain(0), p = pan(rnd(-.9, .9));
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(rnd(.12, .25), t + rnd(.25, .5)); g.gain.exponentialRampToValueAtTime(.0001, t + rnd(1.2, 2.2));
      s.connect(f); f.connect(g); g.connect(p); p.connect(amb); s.start(t, Math.random() * 3); s.stop(t + 2.4);
      later(slosh, rnd(5000, 11000));
    })();
  }

  /* -------------------------------------------------------------- critters */
  function crickets() {
    for (var v = 0; v < 7; v++) (function () {
      var o = osc('sine', rnd(4100, 5300)), g = gain(0), p = pan(rnd(-1, 1)), vol = rnd(.012, .03);
      o.connect(g); g.connect(p); p.connect(amb); o.start();
      (function chirp() {
        var t = AC.currentTime, pulses = 3 + Math.floor(Math.random() * 3), i;
        for (i = 0; i < pulses; i++) { var a = t + i * .034; g.gain.setValueAtTime(0, a); g.gain.linearRampToValueAtTime(vol, a + .006); g.gain.linearRampToValueAtTime(0, a + .024); }
        later(chirp, rnd(260, 1100));
      })();
    })();
  }
  function frogs() {
    for (var v = 0; v < 4; v++) (function (k) {
      var base = [95, 120, 160, 210][k], o = osc('sawtooth', base), f = filt('bandpass', base * 4.2, 5), g = gain(0), p = pan(rnd(-.9, .9));
      o.connect(f); f.connect(g); g.connect(p); p.connect(amb); o.start();
      (function call() {
        var t = AC.currentTime, n = k === 0 ? 5 + Math.floor(Math.random() * 3) : 2, i, step = k === 0 ? .07 : .11;
        for (i = 0; i < n; i++) {
          var a = t + i * step;
          o.frequency.setValueAtTime(base * (1 + i * .05), a); o.frequency.exponentialRampToValueAtTime(base * (1.25 + i * .05), a + step * .7);
          g.gain.setValueAtTime(0, a); g.gain.linearRampToValueAtTime(k === 0 ? .2 : .1, a + .015); g.gain.exponentialRampToValueAtTime(.001, a + step * .9);
        }
        later(call, rnd(2200, 8000) * (k === 0 ? 1.3 : 1));
      })();
    })(v);
  }
  function owl() {
    (function hoot() {
      var t = AC.currentTime, p = pan(rnd(-1, 1)), sends = gain(.7), notes = [[430, 0, .32], [380, .55, .75]], i;
      for (i = 0; i < notes.length; i++) {
        var n = notes[i], o = osc('sine', n[0]), g = gain(0), a = t + n[1];
        o.frequency.setValueAtTime(n[0], a); o.frequency.linearRampToValueAtTime(n[0] * .93, a + n[2]);
        g.gain.setValueAtTime(0, a); g.gain.linearRampToValueAtTime(.09, a + .08); g.gain.linearRampToValueAtTime(0, a + n[2]);
        o.connect(g); g.connect(p); o.start(a); o.stop(a + n[2] + .05);
      }
      p.connect(sends); sends.connect(amb); sends.connect(verb);
      later(hoot, rnd(16000, 32000));
    })();
  }
  function wood() {
    var pink = noiseBuf('pink', 3);
    (function creak() {
      var t = AC.currentTime, s = AC.createBufferSource(); s.buffer = pink; var f = filt('bandpass', rnd(500, 900), 14), g = gain(0), p = pan(rnd(-.8, .8)), d = rnd(.5, 1.3);
      f.frequency.setValueAtTime(f.frequency.value, t); f.frequency.linearRampToValueAtTime(f.frequency.value * rnd(1.3, 1.9), t + d);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(rnd(.12, .26), t + d * .3); g.gain.linearRampToValueAtTime(0, t + d);
      s.connect(f); f.connect(g); g.connect(p); p.connect(amb); p.connect(verb); s.start(t, Math.random() * 2); s.stop(t + d + .1);
      later(creak, rnd(4500, 13000));
    })();
    (function knock() { /* hull bumping a pier */
      var t = AC.currentTime, o = osc('sine', rnd(90, 130)), g = gain(0), p = pan(rnd(-.8, .8));
      o.frequency.exponentialRampToValueAtTime(55, t + .2);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.3, t + .005); g.gain.exponentialRampToValueAtTime(.0005, t + .22);
      o.connect(g); g.connect(p); p.connect(amb); p.connect(verb); o.start(t); o.stop(t + .3);
      later(knock, rnd(7000, 16000));
    })();
  }
  function bell() {
    (function ding() {
      var t = AC.currentTime, base = 523 * (Math.random() < .5 ? 1 : .75), p = pan(rnd(-1, 1)), out2 = gain(.9), parts = [1, 2.76, 5.4], i;
      for (i = 0; i < parts.length; i++) {
        var o = osc('sine', base * parts[i]), g = gain(0);
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.05 / (i + 1), t + .004); g.gain.exponentialRampToValueAtTime(.0002, t + 3.4 / (i + 1));
        o.connect(g); g.connect(p); o.start(t); o.stop(t + 3.6);
      }
      p.connect(out2); out2.connect(amb); out2.connect(verb);
      later(ding, rnd(22000, 45000));
    })();
  }

  /* ------------------------------------------------- distant tavern waltz */
  var MEL = [[12, 1], [15, .5], [14, .5], [12, 1], [10, 1], [12, .5], [10, .5], [7, 1], [8, 1], [10, .5], [8, .5], [7, 1], [7, 3],
             [7, 1], [12, 1], [14, 1], [15, 1.5], [14, .5], [12, 1], [10, 1], [8, 1], [10, 1], [7, 3]];
  var ROOT = [0, 0, -4, -5, 0, -7, -2, -5];
  function note(semi, t, dur, kind, vel) {
    var f = 220 * Math.pow(2, semi / 12), g = gain(0), flt = filt('lowpass', kind === 'bass' ? 700 : 2100, .7), p = pan(kind === 'bass' ? -.1 : .2);
    var oscs = kind === 'acc' ? [['sawtooth', 0], ['sawtooth', 7], ['square', -5]] : kind === 'bass' ? [['triangle', 0]] : [['triangle', 0], ['sine', 1200]];
    oscs.forEach(function (c) {
      var o = AC.createOscillator(); o.type = c[0]; o.frequency.value = f; if (c[1] && c[1] < 100) o.detune.value = c[1]; else if (c[1]) o.frequency.value = f * 2;
      if (kind === 'acc') { var v = osc('sine', 5.2), vg = gain(f * .004); v.connect(vg); vg.connect(o.frequency); v.start(t); v.stop(t + dur + .3); }
      o.connect(flt); o.start(t); o.stop(t + dur + .3);
    });
    var a = kind === 'acc' ? .08 : .02, vol = vel * (kind === 'bass' ? .22 : kind === 'acc' ? .045 : .07);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + a); g.gain.setValueAtTime(vol * .8, t + Math.max(a, dur - .08)); g.gain.linearRampToValueAtTime(0, t + dur + .15);
    flt.connect(g); g.connect(p);
    var send = gain(.9); p.connect(mus); p.connect(send); send.connect(verb);
  }
  function waltz() {
    var beat = 60 / 94, loop = 0, bars = 8;
    function schedule(t0) {
      var play = loop % 3 !== 2, i, t = t0, up = loop % 2 ? 12 : 0;
      for (i = 0; i < bars; i++) {
        var bt = t0 + i * 3 * beat, r = ROOT[i];
        note(r - 12, bt, beat * .9, 'bass', 1);
        note(r + 3 + (i === 3 || i === 7 ? 1 : 0), bt + beat, beat * .5, 'pluck', .8); note(r + 7, bt + beat, beat * .5, 'pluck', .8);
        note(r + 3 + (i === 3 || i === 7 ? 1 : 0), bt + 2 * beat, beat * .5, 'pluck', .7); note(r + 7, bt + 2 * beat, beat * .5, 'pluck', .7);
      }
      if (play) {
        var cum = 0, k;
        for (k = 0; k < MEL.length; k++) { note(MEL[k][0] + up, t + cum * beat, MEL[k][1] * beat * .95, 'acc', 1); cum += MEL[k][1]; }
      }
      loop++;
      return t0 + bars * 3 * beat;
    }
    var next = AC.currentTime + .4;
    (function pump() {
      if (!running) return;
      while (next < AC.currentTime + 2.5) next = schedule(next);
      later(pump, 800);
    })();
  }

  /* ------------------------------------------------------------------ api */
  function build() {
    var Ctor = window.AudioContext || window.webkitAudioContext; if (!Ctor) return false;
    AC = new Ctor();
    out = gain(1); an = AC.createAnalyser(); an.fftSize = 1024; out.connect(an); an.connect(AC.destination);
    amb = gain(lvS); mus = gain(lvM * 1.6);
    var amix = filt('lowpass', 7000, .3); amb.connect(amix); amix.connect(out);
    var mlp = filt('lowpass', 1700, .5); mus.connect(mlp); mlp.connect(out);
    verb = AC.createConvolver(); verb.buffer = impulse(2.6, 2.4); var vg = gain(.55); verb.connect(vg); vg.connect(out);
    return true;
  }
  function bindResume() {
    if (resumeBound) return; resumeBound = true;
    var f = function () { if (AC && AC.state === 'suspended') AC.resume(); };
    addEventListener('pointerdown', f, true); addEventListener('keydown', f, true);
  }
  window.BayouAudio = {
    start: function () {
      if (running) return; if (!AC && !build()) return; bindResume();
      try { var v = JSON.parse(localStorage.getItem('skysurf_vol') || '{}'); lvM = (v.master == null ? .8 : v.master) * (v.music == null ? .7 : v.music); lvS = (v.master == null ? .8 : v.master) * (v.sfx == null ? .8 : v.sfx); amb.gain.value = lvS; mus.gain.value = lvM * 1.6; } catch (e) {}
      running = true; if (AC.state === 'suspended') AC.resume();
      out.gain.cancelScheduledValues(AC.currentTime); out.gain.setValueAtTime(out.gain.value, AC.currentTime); out.gain.linearRampToValueAtTime(1, AC.currentTime + 2);
      water(); crickets(); frogs(); owl(); wood(); bell(); waltz();
    },
    stop: function () {
      if (!running) return; running = false; timers.forEach(clearTimeout); timers = [];
      var ac = AC, o = out, ns = nodes; nodes = [];
      o.gain.cancelScheduledValues(ac.currentTime); o.gain.setValueAtTime(o.gain.value, ac.currentTime); o.gain.linearRampToValueAtTime(0, ac.currentTime + 1.2);
      setTimeout(function () { ns.forEach(function (n) { try { n.stop(); } catch (e) {} try { n.disconnect(); } catch (e) {} }); }, 1500);
    },
    setLevels: function (m, s) { lvM = m; lvS = s; if (amb) { amb.gain.value = s; mus.gain.value = m * 1.6; } },
    rms: function () { if (!an) return -1; var d = new Float32Array(an.fftSize); an.getFloatTimeDomainData(d); var s = 0; for (var i = 0; i < d.length; i++) s += d[i] * d[i]; return Math.sqrt(s / d.length); },
    state: function () { return AC ? AC.state : 'none'; }
  };
})();
