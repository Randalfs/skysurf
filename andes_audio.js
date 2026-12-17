/* Andean cloud-forest sacred ambience (fully synthesised, no files): wind through leaves, a distant waterfall wash,
   cicadas and insects, tropical bird calls, a far-off howler rumble, a slow spiritual drone pad, and a sparse breathy
   panpipe/quena melody in D minor pentatonic. API: AndesAudio.start()/stop()/setLevels(music, sfx)/rms() */
(function () {
  'use strict';
  var AC = null, out, mus, amb, verb, breath, running = false, timers = [], nodes = [], an, lvM = .5, lvS = .8, resumeBound = false;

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

  /* ---------------------------------------------------------- wind and water */
  function wind() {
    // canopy wind: pink noise through a bandpass whose centre and level drift slowly
    var s = loopSrc(noiseBuf('pink', 6)), bp = filt('bandpass', 700, .7), g = gain(.1);
    var lfoG = osc('sine', .05), lfoGa = gain(.05), lfoF = osc('sine', .07), lfoFa = gain(260);
    lfoG.connect(lfoGa); lfoGa.connect(g.gain); lfoF.connect(lfoFa); lfoFa.connect(bp.frequency);
    s.connect(bp); bp.connect(g); g.connect(amb); lfoG.start(); lfoF.start();
    // leaves rustling: higher, gusty layer
    var s2 = loopSrc(noiseBuf('pink', 4)), hp = filt('highpass', 2000, .6), g2 = gain(.02);
    var lfo2 = osc('sine', .11), lfo2a = gain(.012);
    lfo2.connect(lfo2a); lfo2a.connect(g2.gain);
    s2.connect(hp); hp.connect(g2); g2.connect(amb); lfo2.start();
  }
  function waterfall() {
    // distant falls: lowpassed pink wash with a faint slow swell
    var s = loopSrc(noiseBuf('pink', 5)), lp = filt('lowpass', 900, .4), g = gain(.07), l = osc('sine', .13), la = gain(.015);
    s.connect(lp); lp.connect(g); l.connect(la); la.connect(g.gain); g.connect(amb); l.start();
    // fine spray sheen on top, very quiet
    var s2 = loopSrc(noiseBuf('pink', 3)), bp = filt('bandpass', 2600, .5), g2 = gain(.012);
    s2.connect(bp); bp.connect(g2); g2.connect(amb);
  }

  /* -------------------------------------------------------------- insects */
  function cicadas() {
    for (var v = 0; v < 3; v++) (function () {
      // high buzzing carrier, amplitude-modulated fast, then gated in long on/off swells
      var o = osc('sine', rnd(4300, 5600)), gA = gain(.5), lfo = osc('sine', rnd(48, 62)), lfoA = gain(.4), gG = gain(0), p = pan(rnd(-1, 1));
      lfo.connect(lfoA); lfoA.connect(gA.gain); o.connect(gA); gA.connect(gG); gG.connect(p); p.connect(amb); lfo.start();
      (function gate() {
        var t = AC.currentTime, on = rnd(3, 7), off = rnd(4, 10), vol = rnd(.008, .016);
        gG.gain.cancelScheduledValues(t); gG.gain.setValueAtTime(gG.gain.value, t);
        gG.gain.linearRampToValueAtTime(vol, t + .8); gG.gain.setValueAtTime(vol, t + on);
        gG.gain.linearRampToValueAtTime(0, t + on + .8);
        later(gate, (on + off) * 1000);
      })();
    })();
  }
  function crickets() {
    for (var v = 0; v < 5; v++) (function () {
      var o = osc('sine', rnd(3900, 4800)), g = gain(0), p = pan(rnd(-1, 1)), vol = rnd(.006, .014);
      o.connect(g); g.connect(p); p.connect(amb);
      (function chirp() {
        var t = AC.currentTime, pulses = 3 + Math.floor(Math.random() * 3), i;
        for (i = 0; i < pulses; i++) { var a = t + i * .034; g.gain.setValueAtTime(0, a); g.gain.linearRampToValueAtTime(vol, a + .006); g.gain.linearRampToValueAtTime(0, a + .024); }
        later(chirp, rnd(260, 1100));
      })();
    })();
  }

  /* ---------------------------------------------------------------- birds */
  function bird() {
    // one short phrase: a few sine chirps, each gliding up or down fast
    var t = AC.currentTime + .05, base = rnd(1300, 3200), p = pan(rnd(-.9, .9)), send = gain(.5), n = 2 + Math.floor(Math.random() * 4), i;
    for (i = 0; i < n; i++) {
      var f0 = base * rnd(.9, 1.12), f1 = f0 * (Math.random() < .5 ? rnd(1.15, 1.45) : rnd(.7, .88)), d = rnd(.07, .18), pk = rnd(.025, .045);
      var o = AC.createOscillator(), g = gain(0);
      o.type = 'sine';
      o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + d);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(pk, t + d * .25); g.gain.linearRampToValueAtTime(0, t + d);
      o.connect(g); g.connect(p); o.start(t); o.stop(t + d + .02);
      t += d + rnd(.1, .3);
    }
    p.connect(amb); p.connect(send); send.connect(verb);
  }
  function birds() {
    (function sing() {
      bird();
      if (Math.random() < .35) later(bird, rnd(300, 700)); // occasional answering bird
      later(sing, rnd(3500, 11000));
    })();
  }

  /* ----------------------------------------------------------- howler rumble */
  function roar() {
    // distant low howler-like rumble: slow vibrato sawtooth, lowpassed, long swell
    var t = AC.currentTime + .1, d = rnd(3, 4.5), base = rnd(80, 100);
    var o = AC.createOscillator(), vib = AC.createOscillator(), vibA = gain(base * .03), lp = filt('lowpass', 420, 1.2), g = gain(0), p = pan(rnd(-.7, .7));
    o.type = 'sawtooth'; vib.type = 'sine'; vib.frequency.value = rnd(4.5, 6);
    vib.connect(vibA); vibA.connect(o.frequency);
    o.frequency.setValueAtTime(base, t); o.frequency.linearRampToValueAtTime(base * .85, t + d);
    o.connect(lp); lp.connect(g); g.connect(p);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.05, t + .9);
    g.gain.setValueAtTime(.05, t + d - 1); g.gain.linearRampToValueAtTime(0, t + d);
    p.connect(amb); p.connect(verb);
    o.start(t); vib.start(t); o.stop(t + d + .05); vib.stop(t + d + .05);
    later(roar, rnd(45000, 90000));
  }

  /* --------------------------------------------------------- spiritual drone */
  function drone() {
    // D2 and A2 triangles, slightly detuned, through a slowly sweeping lowpass
    var lp = filt('lowpass', 420, .7), g = gain(.05), lfo = osc('sine', .03), lfoA = gain(160), swell = osc('sine', .02), swA = gain(.02);
    var a = osc('triangle', 73.42), b = osc('triangle', 110), lfo2 = osc('sine', .017), lfo2a = gain(.4);
    a.detune.value = -7; b.detune.value = 7;
    lfo.connect(lfoA); lfoA.connect(lp.frequency);
    lfo2.connect(lfo2a); lfo2a.connect(lp.Q);
    swell.connect(swA); swA.connect(g.gain);
    a.connect(lp); b.connect(lp); lp.connect(g); g.connect(mus);
    a.start(); b.start(); lfo.start(); lfo2.start(); swell.start();
  }

  /* ---------------------------------------------------- breathy panpipe/quena */
  var SCALE = [293.66, 349.23, 392.0, 440.0, 523.25, 587.33]; // D4 F4 G4 A4 C5 D5 (D minor pentatonic + octave)
  var STEPS = [-2, -1, -1, 1, 1, 2];
  function quena(t, f, dur) {
    var end = t + dur + 2.5;
    var o = AC.createOscillator(), vib = AC.createOscillator(), vibA = gain(f * .006), g = gain(0), send = gain(.9);
    o.type = 'sine'; o.frequency.value = f; vib.type = 'sine'; vib.frequency.value = rnd(4.6, 5.4);
    vib.connect(vibA); vibA.connect(o.frequency);
    var nb = AC.createBufferSource(), bp = filt('bandpass', f * 2.2, 2.5), bg = gain(.4);
    nb.buffer = breath; nb.loop = true;
    nb.connect(bp); bp.connect(bg); bg.connect(g);
    o.connect(g);
    var pk = rnd(.04, .055);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(pk, t + .35);
    g.gain.setTargetAtTime(0, t + dur, .5);
    var p = pan(rnd(-.3, .3));
    g.connect(p); p.connect(mus); p.connect(send); send.connect(verb);
    o.start(t); vib.start(t); nb.start(t, Math.random() * 2);
    o.stop(end); vib.stop(end); nb.stop(end);
  }
  function quenaPhrase() {
    var time = AC.currentTime + .2, n = 3 + Math.floor(Math.random() * 3), cur = 2, i;
    for (i = 0; i < n; i++) {
      cur = Math.max(0, Math.min(SCALE.length - 1, cur + STEPS[Math.floor(Math.random() * STEPS.length)]));
      var d = rnd(.9, 1.8);
      quena(time, SCALE[cur], d);
      time += d * .95;
    }
  }
  function quenaLoop() {
    quenaPhrase();
    later(quenaLoop, rnd(8000, 16000));
  }

  /* ------------------------------------------------------------------ api */
  function build() {
    var Ctor = window.AudioContext || window.webkitAudioContext; if (!Ctor) return false;
    AC = new Ctor();
    out = gain(1); an = AC.createAnalyser(); an.fftSize = 1024; out.connect(an); an.connect(AC.destination);
    amb = gain(lvS); mus = gain(lvM * 1.6);
    var amix = filt('lowpass', 7000, .3); amb.connect(amix); amix.connect(out);
    var mlp = filt('lowpass', 2200, .5); mus.connect(mlp); mlp.connect(out);
    verb = AC.createConvolver(); verb.buffer = impulse(5, 3); var vg = gain(.6); verb.connect(vg); vg.connect(out);
    breath = noiseBuf('pink', 4);
    return true;
  }
  function bindResume() {
    if (resumeBound) return; resumeBound = true;
    var f = function () { if (AC && AC.state === 'suspended') AC.resume(); };
    addEventListener('pointerdown', f, true); addEventListener('keydown', f, true);
  }
  window.AndesAudio = {
    start: function () {
      if (running) return; if (!AC && !build()) return; bindResume();
      try { var v = JSON.parse(localStorage.getItem('skysurf_vol') || '{}'); lvM = (v.master == null ? .8 : v.master) * (v.music == null ? .7 : v.music); lvS = (v.master == null ? .8 : v.master) * (v.sfx == null ? .8 : v.sfx); amb.gain.value = lvS; mus.gain.value = lvM * 1.6; } catch (e) {}
      running = true; if (AC.state === 'suspended') AC.resume();
      out.gain.cancelScheduledValues(AC.currentTime); out.gain.setValueAtTime(out.gain.value, AC.currentTime); out.gain.linearRampToValueAtTime(1, AC.currentTime + 2);
      wind(); waterfall(); cicadas(); crickets(); birds();
      later(roar, rnd(15000, 30000));
      drone();
      later(quenaLoop, rnd(4000, 8000));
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
