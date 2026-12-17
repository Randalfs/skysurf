/* Neon futuristic stadium at night (fully synthesised, Web Audio only).
   Beds: huge reverberant crowd murmur, low crowd rumble, PA mains hum, electronic arena pad.
   One-shots: crowd cheer swells, engine flyby whines, boost whooshes, ball bounces, riser sweeps,
   electronic stabs and a sparse synth motif. Hub owns the AudioContext and output gain. */
(function () {
  var stops = [], nodes = [];
  var AC = null, OUT = null, VERB = null, UU = null, live = false, timers = [], pad = [];
  var CHORDS = [[110, 164.8, 220, 261.6], [98, 146.8, 196, 246.9], [87.3, 130.8, 174.6, 220]];
  var ROOTS = [110, 130.8, 146.8, 164.8, 196];
  var SCALE = [220, 261.6, 293.7, 329.6, 392, 440, 523.3];

  function rnd(a, b) { return a + Math.random() * (b - a); }
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function G(v) { var g = AC.createGain(); g.gain.value = v; return g; }
  function F(type, f, q) { var x = AC.createBiquadFilter(); x.type = type; x.frequency.value = f; if (q != null) x.Q.value = q; return x; }
  function P(p) { if (AC.createStereoPanner) { var s = AC.createStereoPanner(); s.pan.value = p; return s; } return G(1); }
  function track(n) { nodes.push(n); return n; }
  function later(fn, ms) {
    var id = setTimeout(function () { var i = timers.indexOf(id); if (i >= 0) timers.splice(i, 1); if (live) fn(); }, ms);
    timers.push(id);
  }
  /* slow LFO oscillator feeding `target` (an AudioParam) through a depth gain */
  function lfo(freq, depth, target) {
    var o = track(AC.createOscillator()); o.frequency.value = freq;
    var g = track(G(depth)); o.connect(g); g.connect(target); o.start();
    return g;
  }
  /* one-shot voice: bus -> pan -> out (+ reverb send). build(bus, t, pan) returns started sources */
  function shot(dur, pn, verbAmt, build) {
    if (!live) return;
    var t = AC.currentTime, bus = G(1), p = P(pn), send = G(verbAmt);
    bus.connect(p); p.connect(OUT); p.connect(send); send.connect(VERB);
    var srcs = [];
    try { srcs = build(bus, t, p) || []; } catch (e) { console.error('amb rocketleague', e); }
    srcs.forEach(track);
    later(function () {
      srcs.forEach(function (s) { try { s.stop(); } catch (e) {} try { s.disconnect(); } catch (e) {} });
      [bus, p, send].forEach(function (n) { try { n.disconnect(); } catch (e) {} });
      nodes = nodes.filter(function (n) { return srcs.indexOf(n) < 0; });
    }, (dur + .3) * 1000);
  }

  /* ----------------------------------------------------------- one-shots */
  function cheer() {
    shot(3.6, rnd(-.9, .9), .75, function (bus, t) {
      var s = UU.loopNoise(AC, 'pink', 3), bp = F('bandpass', 800, .6), g = G(0);
      bp.frequency.setValueAtTime(800, t); bp.frequency.linearRampToValueAtTime(1900, t + 3.2);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.11, t + 1.1);
      g.gain.linearRampToValueAtTime(.07, t + 2.0); g.gain.exponentialRampToValueAtTime(.0005, t + 3.5);
      s.connect(bp); bp.connect(g); g.connect(bus);
      return [s];
    });
  }
  function flyby() { /* engine whine passing through the stands, doppler pitch, pan sweep */
    shot(2.8, 0, .35, function (bus, t, p) {
      var o = AC.createOscillator(), o2 = AC.createOscillator(), f = F('bandpass', 500, 2.5), g = G(0);
      o.type = 'sawtooth'; o2.type = 'square';
      var fr = o.frequency, fr2 = o2.frequency;
      fr.setValueAtTime(170, t); fr.exponentialRampToValueAtTime(820, t + 1.2); fr.exponentialRampToValueAtTime(230, t + 2.6);
      fr2.setValueAtTime(85, t); fr2.exponentialRampToValueAtTime(410, t + 1.2); fr2.exponentialRampToValueAtTime(115, t + 2.6);
      f.frequency.setValueAtTime(500, t); f.frequency.exponentialRampToValueAtTime(1600, t + 1.2); f.frequency.exponentialRampToValueAtTime(400, t + 2.6);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.05, t + .5);
      g.gain.linearRampToValueAtTime(.05, t + 1.6); g.gain.exponentialRampToValueAtTime(.0005, t + 2.7);
      if (p.pan) { p.pan.setValueAtTime(-1, t); p.pan.linearRampToValueAtTime(1, t + 2.6); }
      o.connect(f); o2.connect(f); f.connect(g); g.connect(bus);
      o.start(t); o2.start(t); o.stop(t + 2.8); o2.stop(t + 2.8);
      return [o, o2];
    });
  }
  function whoosh() { /* boost burst: fast air sweep */
    shot(.9, rnd(-.8, .8), .25, function (bus, t) {
      var s = UU.loopNoise(AC, 'pink', 3), bp = F('bandpass', 350, 1.2), g = G(0);
      bp.frequency.setValueAtTime(350, t); bp.frequency.exponentialRampToValueAtTime(3200, t + .7);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.09, t + .12); g.gain.exponentialRampToValueAtTime(.0005, t + .85);
      s.connect(bp); bp.connect(g); g.connect(bus);
      return [s];
    });
  }
  function bounce() { /* ball bouncing off the turf: decaying thud sequence with a click */
    shot(1.3, rnd(-.6, .6), .3, function (bus, t) {
      var out = [], base = rnd(120, 170), hits = [[0, .22], [.36, .13], [.6, .06]];
      var nz = UU.loopNoise(AC, 'white', 1), nf = F('highpass', 2500, .7), ng = G(0);
      nz.connect(nf); nf.connect(ng); ng.connect(bus);
      ng.gain.setValueAtTime(0, t); ng.gain.linearRampToValueAtTime(.03, t + .002); ng.gain.exponentialRampToValueAtTime(.0005, t + .02);
      out.push(nz);
      hits.forEach(function (h) {
        var a = t + h[0], o = AC.createOscillator(), g = G(0);
        o.type = 'sine'; o.frequency.setValueAtTime(base, a); o.frequency.exponentialRampToValueAtTime(base * .4, a + .16);
        g.gain.setValueAtTime(0, a); g.gain.linearRampToValueAtTime(h[1], a + .004); g.gain.exponentialRampToValueAtTime(.0005, a + .2);
        o.connect(g); g.connect(bus); o.start(a); o.stop(a + .25); out.push(o);
      });
      return out;
    });
  }
  function riser() { /* tension build: filtered noise sweep plus saw */
    shot(6.2, 0, .6, function (bus, t) {
      var s = UU.loopNoise(AC, 'pink', 3), bp = F('bandpass', 300, 1.5), g = G(0);
      var o = AC.createOscillator(), lp = F('lowpass', 200, .7), og = G(0);
      bp.frequency.setValueAtTime(300, t); bp.frequency.exponentialRampToValueAtTime(5200, t + 5.6);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.075, t + 5.4); g.gain.exponentialRampToValueAtTime(.0005, t + 6.1);
      o.type = 'sawtooth'; o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(440, t + 5.6);
      lp.frequency.setValueAtTime(200, t); lp.frequency.exponentialRampToValueAtTime(3000, t + 5.6);
      og.gain.setValueAtTime(0, t); og.gain.linearRampToValueAtTime(.025, t + 5.4); og.gain.exponentialRampToValueAtTime(.0005, t + 6.1);
      s.connect(bp); bp.connect(g); g.connect(bus);
      o.connect(lp); lp.connect(og); og.connect(bus);
      o.start(t); o.stop(t + 6.2);
      return [s, o];
    });
  }
  function stab() { /* electronic arena chord stab */
    shot(1.6, rnd(-.7, .7), .6, function (bus, t) {
      var root = pick(ROOTS), lp = F('lowpass', 2600, 3), g = G(0), out = [];
      lp.frequency.setValueAtTime(2600, t); lp.frequency.exponentialRampToValueAtTime(500, t + .9);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.045, t + .006); g.gain.exponentialRampToValueAtTime(.0005, t + 1.3);
      [1, 1.1892, 1.4983].forEach(function (r) {
        var o = AC.createOscillator(); o.type = 'square'; o.frequency.value = root * r;
        o.connect(lp); o.start(t); o.stop(t + 1.5); out.push(o);
      });
      lp.connect(g); g.connect(bus);
      return out;
    });
  }
  function motif() { /* sparse synth arpeggio, washed in reverb */
    var n = 2 + Math.floor(Math.random() * 5), dur = n * .24 + 1.8;
    shot(dur, rnd(-.6, .6), .9, function (bus, t) {
      var out = [], i;
      for (i = 0; i < n; i++) {
        var a = t + i * .24, o = AC.createOscillator(), g = G(0);
        o.type = 'triangle'; o.frequency.value = pick(SCALE);
        g.gain.setValueAtTime(0, a); g.gain.linearRampToValueAtTime(.035, a + .02); g.gain.exponentialRampToValueAtTime(.0005, a + 1.4);
        o.connect(g); g.connect(bus); o.start(a); o.stop(a + 1.5); out.push(o);
      }
      return out;
    });
  }
  function padChange() { /* slide the arena pad to the next chord, no clicks */
    var ch = CHORDS[Math.floor(Math.random() * CHORDS.length)], t = AC.currentTime;
    pad.forEach(function (o, i) { o.frequency.setTargetAtTime(ch[i], t, 1.8); });
  }

  /* -------------------------------------------------------------- module */
  Ambience.mods['rocketleague'] = {
    start: function (ac, out, U) {
      AC = ac; OUT = out; UU = U; live = true;

      /* shared arena reverb (big hall) */
      VERB = track(U.reverb(ac, 4.5, 2.2));
      var vg = track(G(.8)); VERB.connect(vg); vg.connect(OUT);

      /* bed 1: reverberant crowd murmur with slow swells and a moving band */
      var crowd = track(U.loopNoise(ac, 'pink', 4)), cf = track(F('bandpass', 650, .45)), cg = track(G(.05)), cs = track(G(.5));
      crowd.connect(cf); cf.connect(cg); cg.connect(OUT); cg.connect(cs); cs.connect(VERB);
      lfo(.06, .02, cg.gain); lfo(.09, 180, cf.frequency);

      /* bed 2: low crowd rumble / stadium body */
      var rum = track(U.loopNoise(ac, 'brown', 5)), rf = track(F('lowpass', 260, .5)), rg = track(G(.07));
      rum.connect(rf); rf.connect(rg); rg.connect(OUT); lfo(.04, .02, rg.gain);

      /* bed 3: PA mains hum (60 Hz and its 2nd harmonic) */
      [60, 120].forEach(function (f, i) {
        var o = track(ac.createOscillator()); o.type = 'sine'; o.frequency.value = f;
        var g = track(G(i ? .0018 : .0035)); o.connect(g); g.connect(OUT); o.start();
      });

      /* bed 4: electronic arena pad, detuned saws through a breathing lowpass */
      var pf = track(F('lowpass', 700, 1.2)), pg = track(G(.012)), ps = track(G(.6)), ch = CHORDS[0], k;
      for (k = 0; k < 4; k++) {
        var po = track(ac.createOscillator()); po.type = 'sawtooth'; po.frequency.value = ch[k];
        po.detune.value = k % 2 ? 7 : -7; po.connect(pf); po.start(); pad.push(po);
      }
      pf.connect(pg); pg.connect(OUT); pg.connect(ps); ps.connect(VERB);
      lfo(.08, 300, pf.frequency);

      /* random one-shots and pad movement */
      stops.push(U.every(14, 30, cheer));
      stops.push(U.every(9, 18, flyby));
      stops.push(U.every(4, 9, whoosh));
      stops.push(U.every(3, 7, bounce));
      stops.push(U.every(30, 50, riser));
      stops.push(U.every(12, 20, stab));
      stops.push(U.every(10, 25, motif));
      stops.push(U.every(16, 24, padChange));
    },
    stop: function () {
      live = false;
      stops.forEach(function (f) { try { f(); } catch (e) {} }); stops = [];
      timers.forEach(clearTimeout); timers = [];
      var ac = AC, ns = nodes; nodes = []; pad = [];
      if (!ac) return;
      /* the hub fades the output over ~1.5 s before disconnecting, so stop sources after that */
      var t = ac.currentTime + 1.6;
      ns.forEach(function (n) { try { if (n.stop) n.stop(t); } catch (e) {} });
      setTimeout(function () { ns.forEach(function (n) { try { n.disconnect(); } catch (e) {} }); }, 1900);
    }
  };
})();
