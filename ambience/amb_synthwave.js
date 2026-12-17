/* Neon night highway soundscape (fully synthesised, Web Audio only, no files). Registers Ambience.mods.synthwave.
   Beds: detuned saw pad with drifting filter and tape warble, light rain hiss, neon buzz with tremolo.
   One-shots: distant car doppler whooshes, reverb-soaked minor arpeggio plucks, gated snare ghosts, neon sign ticks. */
(function () {
  var stops = [], nodes = [], ac = null, out = null, U = null;
  var verb = null, verbOut = null, gateIn = null, gateVerb = null, gateG = null;
  var CH = [[0, 3, 7], [-4, 0, 3], [-9, -5, -2], [-2, 2, 5]]; /* Am, F, C, G as semitones over A3 */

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
  function pad() {
    var bus = track(gain(1)), lp = track(filt('lowpass', 520, 0.7)), dl = track(ac.createDelay(0.1)), vs = track(gain(0.6));
    dl.delayTime.value = 0.025;
    lfo(0.6, 0.0025, dl.delayTime);  /* tape wow: slow pitch wobble through a modulated delay */
    lfo(0.07, 240, lp.frequency);    /* drifting filter */
    var voices = [[55, -9, 0.012], [55, 9, 0.012], [82.41, -5, 0.009], [82.41, 6, 0.009]];
    voices.forEach(function (v) {
      var o = osc('sawtooth', v[0]), g = track(gain(v[2]));
      o.detune.value = v[1]; o.connect(g); g.connect(lp); o.start();
    });
    lp.connect(dl); dl.connect(bus); bus.connect(out); bus.connect(vs); vs.connect(verb);
  }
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
  function arp() {
    var t0 = ac.currentTime + 0.05, ch = CH[(Math.random() * CH.length) | 0], step = rnd(0.2, 0.3), root = 220;
    var seq = [ch[0], ch[1], ch[2], ch[1] + 12, ch[2] + 12, ch[1] + 12];
    var lp = filt('lowpass', 2600, 0.5), p = pan(rnd(-0.35, 0.35)), sd = gain(0.9);
    lp.connect(p); p.connect(out); p.connect(sd); sd.connect(verb);
    seq.forEach(function (s, i) {
      var t = t0 + i * step, o = ac.createOscillator(), g = gain(0);
      o.type = 'triangle'; o.frequency.value = root * Math.pow(2, s / 12);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(rnd(0.035, 0.05), t + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.6);
      o.connect(g); g.connect(lp); track(o);
      o.onended = function () { untrack(o); try { g.disconnect(); } catch (e) {} };
      o.start(t); o.stop(t + 1.7);
    });
    /* shared chain goes after the reverb tail */
    setTimeout(function () { [lp, p, sd].forEach(function (n) { try { n.disconnect(); } catch (e) {} }); }, (seq.length * step + 4) * 1000);
  }
  function ghost() {
    var t0 = ac.currentTime + 0.02, n = 2 + ((Math.random() * 3) | 0), gap = rnd(0.11, 0.16), dur = (n - 1) * gap + 0.22;
    /* gate opens for the whole burst so the reverb return is chopped when it shuts */
    gateG.gain.setValueAtTime(1, t0);
    gateG.gain.setValueAtTime(1, t0 + dur - 0.04);
    gateG.gain.linearRampToValueAtTime(0, t0 + dur);
    for (var i = 0; i < n; i++) {
      var a = t0 + i * gap;
      var src = ac.createBufferSource(); src.buffer = U.noise(ac, 'white', 1);
      var bp = filt('bandpass', rnd(1500, 2100), 1.4), g = gain(0), p = pan(rnd(-0.3, 0.3)),
          peak = rnd(0.035, 0.05) * (i === 0 ? 1 : 0.7);
      g.gain.setValueAtTime(0, a); g.gain.linearRampToValueAtTime(peak, a + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, a + 0.09);
      src.connect(bp); bp.connect(g); g.connect(p); p.connect(out); p.connect(gateIn);
      track(src); freeOnEnd(src, [bp, g, p]);
      src.start(a, rnd(0, 0.4)); src.stop(a + 0.14);
    }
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
      gateIn = track(gain(1)); gateVerb = track(U.reverb(ac, 1.4, 3.2)); gateG = track(gain(0.8));
      gateIn.connect(gateVerb); gateVerb.connect(gateG); gateG.connect(out);
      pad(); rain(); buzz();
      stops.push(U.every(6, 13, car));
      stops.push(U.every(10, 25, arp));
      stops.push(U.every(7, 16, ghost));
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
