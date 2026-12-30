/* Neon night highway soundscape (fully synthesised, Web Audio only, no files). Registers Ambience.mods.synthwave.
   Beds: light rain hiss, neon buzz with tremolo. One-shots: distant car doppler whooshes, neon sign ticks.
   No notes and no drums in here: the world has a song (audio/race/16_dash), and two kinds of music at once sound wrong. */
(function () {
  var stops = [], nodes = [], ac = null, out = null, U = null;
  var verb = null, verbOut = null;

  function rnd(a, b) { return a + Math.random() * (b - a); }
  function gain(v) { var g = ac.createGain(); g.gain.value = v; return g; }
  function filt(type, f, q) { var x = ac.createBiquadFilter(); x.type = type; x.frequency.value = f; if (q) x.Q.value = q; return x; }
  function pan(p) { if (ac.createStereoPanner) { var s = ac.createStereoPanner(); s.pan.value = p; return s; } return gain(1); }
  function track(n) { nodes.push(n); return n; }
  function untrack(n) { var i = nodes.indexOf(n); if (i >= 0) nodes.splice(i, 1); }
  function osc(type, f) { var o = ac.createOscillator(); o.type = type; o.frequency.value = f; return track(o); }
  /* slow sine LFO summed into an AudioParam */
  function lfo(f, depth, target) { var o = osc('sine', f), g = track(gain(depth)); o.connect(g); g.connect(target); o.start(); return o; }
  /* free a one-shot: once its source has ended, disconnect its chain and forget it */
  function freeOnEnd(src, chain) {
    src.onended = function () { untrack(src); chain.forEach(function (n) { try { n.disconnect(); } catch (e) {} }); };
  }

  /* ------------------------------------------------------------ beds */
  function rain() {
    var src = track(U.loopNoise(ac, 'white', 3)), hp = track(filt('highpass', 3200, 0.5)),
        lp = track(filt('lowpass', 9000, 0.5)), g = track(gain(0.03));
    lfo(0.15, 0.01, g.gain);         /* rain gusts */
    src.connect(hp); hp.connect(lp); lp.connect(g); g.connect(out);
  }
  function buzz() {
    var a = osc('sawtooth', 100), b = osc('sawtooth', 100.9), ga = track(gain(0.004)), gb = track(gain(0.004)),
        bp = track(filt('bandpass', 1300, 6)), g = track(gain(0.006));
    a.connect(ga); b.connect(gb); ga.connect(bp); gb.connect(bp); bp.connect(g); g.connect(out);
    lfo(6.5, 0.003, g.gain);         /* neon tremolo */
    a.start(); b.start();
  }

  /* -------------------------------------------------------- one-shots */
  function car() {
    var t = ac.currentTime, dur = rnd(2.6, 4.2), dir = Math.random() < 0.5 ? -1 : 1;
    var src = ac.createBufferSource(); src.buffer = U.noise(ac, 'pink', 2);
    var bp = filt('bandpass', rnd(1300, 1800), 1.3), g = gain(0), p = pan(-dir * 0.9), sg = gain(0.5);
    /* doppler: pitch falls as the car passes, pan sweeps across */
    bp.frequency.setValueAtTime(bp.frequency.value, t);
    bp.frequency.exponentialRampToValueAtTime(rnd(320, 520), t + dur);
    if (p.pan) { p.pan.setValueAtTime(-dir * 0.9, t); p.pan.linearRampToValueAtTime(dir * 0.9, t + dur); }
    var peak = rnd(0.04, 0.06);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + dur * 0.42); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(bp); bp.connect(g); g.connect(p); p.connect(out); p.connect(sg); sg.connect(verb);
    track(src); freeOnEnd(src, [bp, g, p, sg]);
    src.start(t, Math.random() * 1.5); src.stop(t + dur + 0.05);
  }
  function tick() {
    var t = ac.currentTime + 0.01, src = ac.createBufferSource(); src.buffer = U.noise(ac, 'white', 1);
    var hp = filt('highpass', 5200, 0.8), g = gain(0), p = pan(rnd(-0.9, 0.9)), pk = rnd(0.012, 0.02);
    /* neon sign tick: two quick strikes with a flicker gap */
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(pk, t + 0.003); g.gain.linearRampToValueAtTime(0, t + 0.04);
    g.gain.setValueAtTime(0, t + 0.06); g.gain.linearRampToValueAtTime(pk * 0.7, t + 0.093); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.13);
    src.connect(hp); hp.connect(g); g.connect(p); p.connect(out);
    track(src); freeOnEnd(src, [hp, g, p]);
    src.start(t, rnd(0, 0.5)); src.stop(t + 0.15);
  }

  /* -------------------------------------------------------------- api */
  window.Ambience = window.Ambience || {}; window.Ambience.mods = window.Ambience.mods || {};
  window.Ambience.mods['synthwave'] = {
    start: function (ac_, out_, U_) {
      ac = ac_; out = out_; U = U_; stops = []; nodes = [];
      verb = track(U.reverb(ac, 4.5, 2.8)); verbOut = track(gain(0.45)); verb.connect(verbOut); verbOut.connect(out);
      rain(); buzz();
      stops.push(U.every(6, 13, car));
      stops.push(U.every(3, 9, tick));
    },
    stop: function () {
      stops.forEach(function (f) { f(); }); stops = [];
      var ns = nodes; nodes = [];
      /* let tails ring out while the hub fades the output, then free everything */
      setTimeout(function () {
        ns.forEach(function (n) { try { if (n.stop) n.stop(); } catch (e) {} try { n.disconnect(); } catch (e) {} });
      }, 1700);
    }
  };
})();
