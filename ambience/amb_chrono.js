(function(){ var stops=[], nodes=[];
  /* Fractured time-space: floating clock fragments, clockwork, reversed swells, deep tolls, glitch grains, shifting drone.
     Fully synthesised (Web Audio only). Registered as Ambience.mods['chrono']. */
  var ac = null, out = null, U = null, rev = null, revOut = null;
  var dead = true, timers = [], live = [], beds = [];
  var droneO1 = null, droneO2 = null;

  function rnd(a, b) { return a + Math.random() * (b - a); }
  function gain(v) { var g = ac.createGain(); g.gain.value = v; return g; }
  function pan(p) { if (ac.createStereoPanner) { var s = ac.createStereoPanner(); s.pan.value = p; return s; } return gain(1); }
  function bed() { for (var i = 0; i < arguments.length; i++) beds.push(arguments[i]); }

  /* free a one-shot node once it has finished */
  function track(n, endT) {
    live.push(n);
    var h = setTimeout(function () {
      var i = timers.indexOf(h); if (i >= 0) timers.splice(i, 1);
      var j = live.indexOf(n); if (j >= 0) live.splice(j, 1);
      try { n.disconnect(); } catch (e) {}
    }, Math.max(50, (endT - ac.currentTime) * 1000 + 300));
    timers.push(h);
    return n;
  }
  function later(fn, ms) {
    var h = setTimeout(function () {
      var i = timers.indexOf(h); if (i >= 0) timers.splice(i, 1);
      if (!dead) fn();
    }, ms);
    timers.push(h);
  }
  /* recurring scheduler with random interval */
  function sched(fn, lo, hi) {
    function go() { fn(); later(go, rnd(lo, hi)); }
    later(go, rnd(lo, hi) * .5);
  }

  /* ---------------------------------------------------------- continuous beds */
  function drone() {
    var t = ac.currentTime;
    var lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 200; lp.Q.value = .8;
    var g = gain(0); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.06, t + 6);
    lp.connect(g); g.connect(out);
    droneO1 = ac.createOscillator(); droneO1.type = 'sawtooth'; droneO1.frequency.value = 55;
    droneO2 = ac.createOscillator(); droneO2.type = 'triangle'; droneO2.frequency.value = 82.41;
    droneO1.connect(lp); droneO2.connect(lp);
    var lfo = ac.createOscillator(); lfo.frequency.value = .031;
    var lg = gain(70); lfo.connect(lg); lg.connect(lp.frequency);
    droneO1.start(t); droneO2.start(t); lfo.start(t);
    bed(droneO1, droneO2, lfo, lp, lg, g);
    var keys = [55, 49, 61.74, 46.25];
    sched(function () {
      var f = keys[Math.floor(Math.random() * keys.length)], n = ac.currentTime;
      droneO1.frequency.setTargetAtTime(f, n, 5);
      droneO2.frequency.setTargetAtTime(f * 1.4983, n, 5);
    }, 18000, 30000);
  }
  function hiss() {
    var t = ac.currentTime;
    var src = U.loopNoise(ac, 'pink', 3);
    var bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2600; bp.Q.value = .6;
    var lfo = ac.createOscillator(); lfo.frequency.value = .07;
    var lg = gain(1200); lfo.connect(lg); lg.connect(bp.frequency);
    var g = gain(0); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.018, t + 8);
    src.connect(bp); bp.connect(g); g.connect(out);
    lfo.start(t);
    bed(src, bp, lfo, lg, g);
  }
  function clockworkBed() {
    var t = ac.currentTime;
    var src = U.loopNoise(ac, 'brown', 4);
    var bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 700; bp.Q.value = 2.5;
    var gg = gain(.018);
    var lfo = ac.createOscillator(); lfo.frequency.value = 1.7;
    var lg = gain(.012); lfo.connect(lg); lg.connect(gg.gain);
    src.connect(bp); bp.connect(gg); gg.connect(out);
    lfo.start(t);
    bed(src, bp, gg, lfo, lg);
  }

  /* ------------------------------------------------- layered clock fragments */
  function blip(p, vol, t) {
    var g = gain(0), pn = pan(p), o = ac.createOscillator(), w = ac.createOscillator();
    o.type = 'sine'; o.frequency.value = rnd(2600, 3200);
    w.type = 'sine'; w.frequency.value = rnd(850, 1000);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .002); g.gain.exponentialRampToValueAtTime(.0001, t + .035);
    o.connect(g); w.connect(g); g.connect(pn); pn.connect(out);
    o.start(t); o.stop(t + .05); w.start(t); w.stop(t + .1);
    track(o, t + .1); track(pn, t + .12);
  }
  /* mode: 'drift' (wandering tempo), 'slow' (winds down then resets), 'stutter' (sudden skipping bursts) */
  function clock(base, mode, p, vol) {
    var st = ac.currentTime, ph = rnd(0, 6.28);
    function step() {
      var now = ac.currentTime, age = now - st, per = base;
      if (mode === 'drift') per = base * (1 + .12 * Math.sin(age * .09 + ph));
      else if (mode === 'slow') { var f = (age % 48) / 48; per = base * (1 + 2.2 * f * f); }
      if (mode === 'stutter' && Math.random() < .14) {
        blip(p, vol, now); blip(p, vol * .8, now + .045); blip(p, vol * .6, now + .09);
        per = base * 1.6;
      } else blip(p, vol, now);
      later(step, per * (1 + rnd(-.02, .02)) * 1000);
    }
    step();
  }

  /* ------------------------------------------------------------ one-shots */
  function gearWhir() {
    var t = ac.currentTime, dur = rnd(1.6, 3.2);
    var src = ac.createBufferSource(); src.buffer = U.noise(ac, 'pink', 2); src.loop = true; src.start(t, rnd(0, 1.5));
    var bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = rnd(6, 12);
    var f0 = rnd(500, 900);
    bp.frequency.setValueAtTime(f0, t); bp.frequency.exponentialRampToValueAtTime(f0 * rnd(1.6, 2.4), t + dur);
    var g = gain(0); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(rnd(.025, .04), t + dur * .4); g.gain.linearRampToValueAtTime(0, t + dur);
    var pn = pan(rnd(-.9, .9));
    src.connect(bp); bp.connect(g); g.connect(pn); pn.connect(out);
    src.stop(t + dur + .05);
    track(src, t + dur + .05); track(pn, t + dur + .1);
  }
  function reverseSwell() {
    var t = ac.currentTime, dur = rnd(2.2, 3.6);
    var src = ac.createBufferSource(); src.buffer = U.noise(ac, 'white', 2); src.loop = true; src.start(t, rnd(0, 1));
    var bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = .8;
    bp.frequency.setValueAtTime(250, t); bp.frequency.exponentialRampToValueAtTime(3200, t + dur);
    var g = gain(0);
    /* rising attack, then an instant cutoff (reversed-sounding) */
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(rnd(.04, .05), t + dur); g.gain.setValueAtTime(0, t + dur);
    var pn = pan(rnd(-.5, .5));
    src.connect(bp); bp.connect(g); g.connect(pn); pn.connect(out); pn.connect(rev);
    src.stop(t + dur + .05);
    track(src, t + dur + .05); track(pn, t + dur + .1);
  }
  function toll() {
    var t = ac.currentTime, base = rnd(62, 82);
    var dest = gain(1), pn = pan(rnd(-.4, .4));
    dest.connect(pn); pn.connect(out); pn.connect(rev);
    var strikes = [0, 2.6], parts = [[1, .07, 7], [2.0, .03, 6], [2.76, .018, 4.5]], s, p;
    var end = t;
    for (s = 0; s < strikes.length; s++) {
      var st = t + strikes[s];
      for (p = 0; p < parts.length; p++) {
        var o = ac.createOscillator(); o.type = 'sine'; o.frequency.value = base * parts[p][0];
        var g = gain(0);
        g.gain.setValueAtTime(0, st); g.gain.linearRampToValueAtTime(parts[p][1], st + .005); g.gain.exponentialRampToValueAtTime(.0001, st + parts[p][2]);
        o.connect(g); g.connect(dest);
        o.start(st); o.stop(st + parts[p][2] + .1); track(o, st + parts[p][2] + .1);
        end = Math.max(end, st + parts[p][2]);
      }
    }
    track(dest, end + .2); track(pn, end + .3);
  }
  function glitch() {
    var t = ac.currentTime, n = 4 + Math.floor(rnd(0, 4)), pn = pan(rnd(-1, 1));
    var wave = Math.random() < .5 ? 'sine' : 'triangle', i;
    pn.connect(out); pn.connect(rev);
    for (i = 0; i < n; i++) {
      var st = t + Math.random() * rnd(.05, .45), dur = rnd(.012, .05);
      var o = ac.createOscillator(); o.type = wave; o.frequency.value = rnd(800, 5200);
      var g = gain(0);
      g.gain.setValueAtTime(0, st); g.gain.linearRampToValueAtTime(rnd(.02, .05), st + .002); g.gain.linearRampToValueAtTime(0, st + dur);
      o.connect(g); g.connect(pn);
      o.start(st); o.stop(st + dur + .01); track(o, st + dur + .02);
    }
    track(pn, t + .8);
  }
  var MOTIFS = [[293.66, 349.23, 369.99, 293.66], [220, 246.94, 261.63, 220], [329.63, 293.66, 246.94, 220]];
  function motif() {
    var t = ac.currentTime, seq = MOTIFS[Math.floor(Math.random() * MOTIFS.length)];
    var dest = gain(1), pn = pan(rnd(-.4, .4)), gap = rnd(.55, .85), i;
    dest.connect(pn); pn.connect(out); pn.connect(rev);
    for (i = 0; i < seq.length; i++) {
      var st = t + i * gap;
      var o = ac.createOscillator(); o.type = 'triangle'; o.frequency.value = seq[i];
      var g = gain(0);
      g.gain.setValueAtTime(0, st); g.gain.linearRampToValueAtTime(.05, st + .01); g.gain.exponentialRampToValueAtTime(.0001, st + 2.8);
      o.connect(g); g.connect(dest);
      o.start(st); o.stop(st + 2.9); track(o, st + 2.9);
    }
    track(dest, t + seq.length * gap + 3); track(pn, t + seq.length * gap + 3.1);
  }

  /* ------------------------------------------------------------ module api */
  function stopAll() {
    dead = true;
    timers.forEach(clearTimeout); timers = [];
    live.forEach(function (n) { try { n.stop(); } catch (e) {} try { n.disconnect(); } catch (e) {} });
    live = [];
    beds.forEach(function (n) { if (n.stop) { try { n.stop(); } catch (e) {} } try { n.disconnect(); } catch (e) {} });
    beds = [];
    droneO1 = droneO2 = null;
    if (rev) { try { rev.disconnect(); } catch (e) {} rev = null; }
    if (revOut) { try { revOut.disconnect(); } catch (e) {} revOut = null; }
  }

  window.Ambience = window.Ambience || {}; window.Ambience.mods = window.Ambience.mods || {};
  window.Ambience.mods['chrono'] = {
    start: function (a, o, u) {
      ac = a; out = o; U = u; dead = false;
      timers = []; live = []; beds = [];
      /* one shared reverb send for bells, swells, motif */
      rev = U.reverb(ac, 7, 3.0); revOut = gain(.5); rev.connect(revOut); revOut.connect(out);
      /* continuous beds */
      drone(); hiss(); clockworkBed();
      /* layered clock fragments at drifting tempos */
      clock(.92, 'drift', -.6, .022);
      clock(1.37, 'slow', .5, .018);
      clock(.61, 'stutter', .05, .014);
      /* random one-shots */
      sched(gearWhir, 4000, 9000);
      sched(reverseSwell, 9000, 16000);
      sched(glitch, 2500, 6000);
      sched(toll, 18000, 32000);
      sched(motif, 14000, 25000);
    },
    stop: function () { stopAll(); }
  };
})();
