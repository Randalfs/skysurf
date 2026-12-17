/* Abyssal bioluminescent overgrowth soundscape (fully synthesised, no files).
   Beds: humid air, insect swarm, organic drone, leaf rustle, underground gloop.
   One-shots: drips, mud gloop bubbles, alien frog croaks and FM chirps, distant creature whoops,
   glowing spore chimes, leaf rustles. Sparse alien (Hirajoshi) motif through long reverb. */
(function () {
  var stops = [], nodes = [], AC = null, U = null, bus = null, fin = null, verb = null, running = false;

  function track(n) {
    nodes.push(n);
    n.onended = function () {
      var i = nodes.indexOf(n);
      if (i > -1) nodes.splice(i, 1);
      try { n.disconnect(); } catch (e) {}
    };
    return n;
  }
  function gain(v) { var g = AC.createGain(); g.gain.value = v; return g; }
  function filt(type, f, q) {
    var x = AC.createBiquadFilter(); x.type = type; x.frequency.value = f;
    if (q != null) x.Q.value = q;
    return x;
  }
  function pan(p) {
    if (AC.createStereoPanner) { var s = AC.createStereoPanner(); s.pan.value = p; return s; }
    return gain(1);
  }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function osc(type, f) {
    var o = AC.createOscillator(); o.type = type; o.frequency.value = f; return track(o);
  }
  /* slow LFO into an AudioParam (adds around the param's base value) */
  function lfo(freq, depth, param) {
    var o = osc('sine', freq), g = gain(depth);
    o.connect(g); g.connect(param); o.start();
    return o;
  }
  function noiseBuf(kind, secs) {
    var n = Math.floor(AC.sampleRate * secs), b = AC.createBuffer(1, n, AC.sampleRate), d = b.getChannelData(0);
    var last = 0, b0 = 0, b1 = 0, b2 = 0, i;
    for (i = 0; i < n; i++) {
      var w = Math.random() * 2 - 1;
      if (kind === 'brown') { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; }
      else if (kind === 'pink') { b0 = .99765 * b0 + w * .099046; b1 = .963 * b1 + w * .2965164; b2 = .57 * b2 + w * 1.0526913; d[i] = (b0 + b1 + b2 + w * .1848) * .2; }
      else d[i] = w;
    }
    /* soften the wrap point */
    var f = Math.floor(n * .05);
    for (i = 0; i < f; i++) { var k = i / f; d[i] = d[i] * k + d[n - f + i] * (1 - k); }
    return b;
  }
  function loopSrc(buf) {
    var s = AC.createBufferSource(); s.buffer = buf; s.loop = true;
    s.start(0, Math.random() * buf.duration * .5);
    return track(s);
  }
  /* one-shot voice: panned, optional reverb send, returns the input node */
  function voice(pn, verbAmt) {
    var p = pan(pn);
    p.connect(bus);
    if (verbAmt > 0) { var s = gain(verbAmt); p.connect(s); s.connect(verb); }
    return p;
  }

  /* ------------------------------------------------------------ one-shots */
  function drip() {
    var t = AC.currentTime + .01, f = rnd(1400, 2100), o = osc('sine', f), g = gain(0), p = voice(rnd(-.9, .9), .6);
    o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(rnd(600, 900), t + .1);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(rnd(.05, .1), t + .003); g.gain.exponentialRampToValueAtTime(.0001, t + .25);
    o.connect(g); g.connect(p); o.start(t); o.stop(t + .3);
  }
  /* mud gloop: a burst of rising, popping bubbles */
  function gloop() {
    var t0 = AC.currentTime + .01, n = 3 + Math.floor(Math.random() * 5), p = voice(rnd(-.8, .8), .35), i;
    for (i = 0; i < n; i++) {
      var t = t0 + i * rnd(.09, .2), f0 = rnd(85, 115), o = osc('sine', f0), g = gain(0);
      o.frequency.setValueAtTime(f0, t);
      o.frequency.exponentialRampToValueAtTime(f0 * rnd(2, 2.7), t + .07);
      o.frequency.exponentialRampToValueAtTime(f0 * 1.1, t + .34);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(rnd(.1, .18), t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + .38);
      o.connect(g); g.connect(p); o.start(t); o.stop(t + .42);
    }
  }
  /* alien frog croak: sawtooth through a formant-ish bandpass, pitch hops per pulse */
  function croak() {
    var t = AC.currentTime + .01, n = 2 + Math.floor(Math.random() * 2), base = rnd(70, 120), o = osc('sawtooth', base);
    var bp = filt('bandpass', base * 5, 4), g = gain(0), p = voice(rnd(-.9, .9), .3), i;
    o.connect(bp); bp.connect(g); g.connect(p);
    g.gain.setValueAtTime(0, t);
    for (i = 0; i < n; i++) {
      var a = t + i * .12;
      o.frequency.setValueAtTime(base * (1 + i * .05), a);
      o.frequency.exponentialRampToValueAtTime(base * 1.4, a + .06);
      g.gain.linearRampToValueAtTime(.2, a + .012); g.gain.linearRampToValueAtTime(0, a + .095);
    }
    o.start(t); o.stop(t + n * .12 + .12);
  }
  /* high FM chirp, the "glassy" frog */
  function chirp() {
    var t = AC.currentTime + .01, fc = rnd(900, 1300), c = osc('sine', fc), m = osc('sine', fc * rnd(1.37, 2.1));
    var mg = gain(0), g = gain(0), p = voice(rnd(-1, 1), .5), i, n = 2 + Math.floor(Math.random() * 3);
    m.connect(mg); mg.connect(c.frequency); c.connect(g); g.connect(p);
    mg.gain.setValueAtTime(fc * .8, t); mg.gain.exponentialRampToValueAtTime(fc * .05, t + .2);
    g.gain.setValueAtTime(0, t);
    for (i = 0; i < n; i++) {
      var a = t + i * .07;
      g.gain.linearRampToValueAtTime(.05, a + .004); g.gain.linearRampToValueAtTime(0, a + .045);
    }
    c.start(t); m.start(t); c.stop(t + n * .07 + .1); m.stop(t + n * .07 + .1);
  }
  /* distant creature whoop with vibrato */
  function whoop() {
    var t = AC.currentTime + .01, f0 = rnd(180, 260), o = osc('sine', f0), vib = osc('sine', rnd(4.5, 6.5)), vg = gain(14);
    var g = gain(0), p = voice(rnd(-.9, .9), 1.1);
    vib.connect(vg); vg.connect(o.frequency);
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f0 * rnd(1.8, 2.3), t + .9);
    o.frequency.exponentialRampToValueAtTime(f0 * 1.1, t + 1.9);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.09, t + .35);
    g.gain.setValueAtTime(.09, t + 1.1); g.gain.linearRampToValueAtTime(0, t + 2);
    o.connect(g); g.connect(p);
    o.start(t); vib.start(t); o.stop(t + 2.1); vib.stop(t + 2.1);
  }
  /* glowing spore chime: inharmonic partials, long decay */
  var CHIME = [523.25, 587.33, 659.25, 783.99, 880, 1046.5];
  function spore() {
    var t = AC.currentTime + .01, base = CHIME[Math.floor(Math.random() * CHIME.length)], p = voice(rnd(-1, 1), .9), parts = [1, 2.76, 5.4], i;
    for (i = 0; i < parts.length; i++) {
      var o = osc('sine', base * parts[i]), g = gain(0);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.045 / (i + 1), t + .004);
      g.gain.exponentialRampToValueAtTime(.0002, t + 3.4 / (i + 1));
      o.connect(g); g.connect(p); o.start(t); o.stop(t + 3.6);
    }
  }
  /* rustle: slice of white noise through a moving bandpass */
  var WHITE = null;
  function rustle() {
    var t = AC.currentTime + .01, d = rnd(.6, 1.6), s = AC.createBufferSource(), bp = filt('bandpass', rnd(1800, 3200), 1.2), g = gain(0), p = voice(rnd(-.8, .8), .2);
    s.buffer = WHITE;
    bp.frequency.setValueAtTime(bp.frequency.value, t); bp.frequency.linearRampToValueAtTime(bp.frequency.value * rnd(.7, 1.4), t + d);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(rnd(.03, .07), t + d * .3); g.gain.linearRampToValueAtTime(0, t + d);
    track(s); s.connect(bp); bp.connect(g); g.connect(p);
    s.start(t, Math.random() * 2, d + .05); s.stop(t + d + .1);
  }
  /* sparse alien motif (Hirajoshi-like), very wet */
  var SCALE = [0, 2, 3, 7, 8], ROOT = 146.83;
  function motif() {
    var n = 2 + Math.floor(Math.random() * 4), t0 = AC.currentTime + .05, p = voice(rnd(-.6, .6), 1.2), i, cur = 0;
    for (i = 0; i < n; i++) {
      var t = t0 + i * rnd(.8, 1.5), st = SCALE[Math.floor(Math.random() * SCALE.length)] + (Math.random() < .3 ? 12 : 0);
      var f = ROOT * Math.pow(2, st / 12), o = osc('sine', f), h = osc('sine', f * 3), g = gain(0), hg = gain(0);
      o.connect(g); g.connect(p); h.connect(hg); hg.connect(p);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.045, t + .45); g.gain.linearRampToValueAtTime(0, t + 3.8);
      hg.gain.setValueAtTime(0, t); hg.gain.linearRampToValueAtTime(.008, t + .6); hg.gain.linearRampToValueAtTime(0, t + 2.6);
      o.start(t); h.start(t); o.stop(t + 4); h.stop(t + 2.8);
      cur = st;
    }
  }

  window.Ambience = window.Ambience || {};
  window.Ambience.mods = window.Ambience.mods || {};
  window.Ambience.mods['overgrowth'] = {
    start: function (ac, out, Util) {
      AC = ac; U = Util; running = true;
      WHITE = noiseBuf('white', 4);

      bus = gain(1);
      fin = filt('lowpass', 7000, .3);
      fin.connect(out); bus.connect(fin);
      verb = U.reverb(AC, 5, 2.4);
      var vout = gain(.45); verb.connect(vout); vout.connect(fin);

      /* 1. humid air: pink bed breathing slowly */
      var air = loopSrc(noiseBuf('pink', 4)), af = filt('lowpass', 700, .3), ag = gain(.085);
      air.connect(af); af.connect(ag); ag.connect(bus);
      lfo(.06, .035, ag.gain);

      /* 2. insect swarm: two bandpassed hiss bands with wing-flutter tremolo */
      var sw = loopSrc(noiseBuf('white', 3)), sf = filt('bandpass', 4200, 4), sg = gain(.02);
      sw.connect(sf); sf.connect(sg); sg.connect(bus);
      lfo(17, .008, sg.gain); lfo(.2, .006, sg.gain); lfo(.15, 600, sf.frequency);
      var sw2 = loopSrc(noiseBuf('white', 3)), sf2 = filt('bandpass', 6900, 7), sg2 = gain(.007);
      sw2.connect(sf2); sf2.connect(sg2); sg2.connect(bus);
      lfo(23, .004, sg2.gain);

      /* 3. organic drone: detuned low pair with slow swells */
      var d1 = osc('triangle', 41.2), d2 = osc('sine', 61.9), d3 = osc('sine', 62.6), dl = filt('lowpass', 240, .8), dg = gain(.055);
      d1.connect(dl); d2.connect(dl); d3.connect(dl); dl.connect(dg); dg.connect(bus);
      d1.start(); d2.start(); d3.start();
      lfo(.045, .035, dg.gain); lfo(.03, 70, dl.frequency);

      /* 4. leaves rustling in the canopy */
      var lf = loopSrc(noiseBuf('brown', 4)), lff = filt('bandpass', 1400, .8), lg = gain(.012);
      lf.connect(lff); lff.connect(lg); lg.connect(bus);
      lfo(.35, .008, lg.gain); lfo(.11, 500, lff.frequency);

      /* 5. underground gloop: very low, slow bubbling */
      var gl = loopSrc(noiseBuf('brown', 5)), glf = filt('lowpass', 160, 1), glg = gain(.035);
      gl.connect(glf); glf.connect(glg); glg.connect(bus);
      lfo(.09, .025, glg.gain);

      /* one-shots, each frees itself via track() */
      stops.push(U.every(1.2, 4.5, drip));
      stops.push(U.every(2.5, 6, gloop));
      stops.push(U.every(4, 11, croak));
      stops.push(U.every(5, 13, chirp));
      stops.push(U.every(22, 40, whoop));
      stops.push(U.every(4, 12, spore));
      stops.push(U.every(3, 8, rustle));
      stops.push(U.every(10, 25, motif));
    },
    stop: function () {
      if (!running) return;
      running = false;
      stops.forEach(function (f) { try { f(); } catch (e) {} });
      stops = [];
      var ns = nodes, b = bus, f = fin, v = verb;
      nodes = [];
      ns.forEach(function (n) { try { n.stop(); } catch (e) {} try { n.disconnect(); } catch (e) {} });
      setTimeout(function () {
        try { b.disconnect(); } catch (e) {}
        try { f.disconnect(); } catch (e) {}
        try { v.disconnect(); } catch (e) {}
      }, 2000);
      bus = fin = verb = null;
    }
  };
})();
