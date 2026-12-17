/* Sandboarding (theme 'solar'): a waxed board sliding across superheated glass dunes.
   Continuous layers: sand hiss (brightens with speed, grain-like flutter), waxed-board drone with
   wobble, singing-dune hum (rises with speed), heat-shimmer sizzle, wind rush (speed + airborne),
   board flex creak (turning), carve scrape (turning, panned).
   Rhythm: sand-grain ticks at a rate proportional to speed.
   Easter eggs (rare, each with its own sound):
     1. dune avalanche rumble      - random timer while sliding fast (sub boom + cascading grains)
     2. glass-crust crack-crunch   - random timer while fast (sharp crack then 4 crunch grains)
     3. flare crackle overhead     - random timer, sparse crackle that pans across the sky
     4. wax-skip hop               - 1 in 12 grain ticks: hiss drops out, then slams back with a thump
     5. double-tick wrong note     - 1 in 12 grain ticks: an extra, lower tick a beat late
     6. heat-warp pitch bend       - sometimes when speed crosses 0.9 upward, hum and drone bend up and back
     7. sand-devil whirl whoosh    - random timer while crawling, a whirl that sweeps pitch and pan
     8. board-edge dig scrape      - random timer while carving hard, a rough edge scrape
     9. long-air sparkle           - landing after more than 0.8 s airborne: a glitter chirp
*/
(function () {
  var S = null; // runtime state, built in start() and cleared in stop()

  function rnd(a, b) { return a + Math.random() * (b - a); }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function ramp(p, v, tc) { if (S && isFinite(v)) p.setTargetAtTime(v, S.ac.currentTime, tc); }
  function later(ms, fn) { var h = setTimeout(function () { if (S) fn(); }, ms); if (S) S.timers.push(h); }

  function noiseBuf(ac, secs) {
    var n = Math.floor(ac.sampleRate * secs), b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0);
    for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    return b;
  }
  function impulse(ac, secs, decay) {
    var n = Math.floor(ac.sampleRate * secs), b = ac.createBuffer(2, n, ac.sampleRate);
    for (var c = 0; c < 2; c++) {
      var d = b.getChannelData(c);
      for (var i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / d.length, decay);
    }
    return b;
  }
  function free(src, arr) {
    src.onended = function () { for (var i = 0; i < arr.length; i++) { try { arr[i].disconnect(); } catch (e) {} } };
  }

  /* one-shot filtered noise grain. o: type, f0, mid, f1, q, dur, peak, pan, panTo, send */
  function puff(t, o) {
    var ac = S.ac, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), p = ac.createStereoPanner(), arr = [s, f, g, p];
    s.buffer = S.nb; s.playbackRate.value = o.rate || rnd(0.9, 1.1);
    f.type = o.type || 'bandpass'; f.Q.value = o.q || 1;
    f.frequency.setValueAtTime(o.f0, t);
    if (o.mid) f.frequency.exponentialRampToValueAtTime(o.mid, t + o.dur * 0.5);
    if (o.f1) f.frequency.exponentialRampToValueAtTime(o.f1, t + o.dur);
    var a = Math.min(0.012, o.dur * 0.25);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(o.peak, t + a);
    g.gain.setTargetAtTime(0.0001, t + a, Math.max(0.008, o.dur * 0.3));
    p.pan.setValueAtTime(o.pan || 0, t);
    if (o.panTo !== undefined) p.pan.linearRampToValueAtTime(o.panTo, t + o.dur);
    s.connect(f); f.connect(g); g.connect(p); p.connect(S.mix);
    if (o.send) { var sg = ac.createGain(); sg.gain.value = o.send; p.connect(sg); sg.connect(S.rev); arr.push(sg); }
    s.start(t, rnd(0, 1.2)); s.stop(t + o.dur + 0.1); free(s, arr);
  }

  /* one-shot oscillator with pitch glide. o: type, f0, f1, dur, peak, pan, send */
  function tone(t, o) {
    var ac = S.ac, osc = ac.createOscillator(), g = ac.createGain(), p = ac.createStereoPanner(), arr = [osc, g, p];
    osc.type = o.type || 'sine';
    osc.frequency.setValueAtTime(o.f0, t); osc.frequency.exponentialRampToValueAtTime(o.f1, t + o.dur);
    var a = Math.min(0.02, o.dur * 0.3);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(o.peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
    p.pan.setValueAtTime(o.pan || 0, t);
    osc.connect(g); g.connect(p); p.connect(S.mix);
    if (o.send) { var sg = ac.createGain(); sg.gain.value = o.send; p.connect(sg); sg.connect(S.rev); arr.push(sg); }
    osc.start(t); osc.stop(t + o.dur + 0.05); free(osc, arr);
  }

  /* Egg 1: dune avalanche rumble */
  function avalanche(t) {
    tone(t, { type: 'sine', f0: 58, f1: 24, dur: 2.8, peak: 0.12, send: 0.5 });
    puff(t, { type: 'lowpass', f0: 260, f1: 70, q: 0.7, dur: 2.4, peak: 0.14, send: 0.4 });
    for (var k = 0; k < 4; k++) {
      later(rnd(250, 1800), function () {
        puff(S.ac.currentTime + 0.005, { f0: rnd(900, 1600), f1: rnd(300, 500), q: 1.4, dur: 0.12, peak: 0.05, pan: rnd(-0.6, 0.6) });
      });
    }
  }

  /* Egg 2: glass-crust crack and crunch */
  function crackCrunch(t) {
    puff(t, { type: 'highpass', f0: 3200, f1: 5200, q: 0.8, dur: 0.05, peak: 0.25, pan: rnd(-0.4, 0.4), send: 0.15 });
    var at = 0;
    for (var k = 0; k < 4; k++) {
      at += rnd(28, 55);
      later(at, function () {
        puff(S.ac.currentTime + 0.003, { f0: rnd(2200, 4000), q: 2, dur: 0.04, peak: rnd(0.06, 0.12), pan: rnd(-0.5, 0.5) });
      });
    }
  }

  /* Egg 3: flare crackle overhead (sparse, panned across the sky) */
  function flareCrackle() {
    var at = 0;
    for (var k = 0; k < 9; k++) {
      at += rnd(60, 220);
      later(at, function () {
        var pan = rnd(-0.3, 0.3);
        puff(S.ac.currentTime + 0.003, { f0: rnd(3000, 7000), q: 2.5, dur: 0.02, peak: rnd(0.03, 0.06), pan: pan, panTo: -pan, send: 0.6 });
      });
    }
  }

  /* Egg 4: wax-skip hop, the hiss gate drops out and slams back with a thump */
  function waxSkip(t) {
    var g = S.gate.gain;
    g.cancelScheduledValues(t);
    g.setValueAtTime(1, t); g.linearRampToValueAtTime(0, t + 0.008);
    g.setValueAtTime(0, t + 0.1); g.linearRampToValueAtTime(1.25, t + 0.112); g.linearRampToValueAtTime(1, t + 0.13);
    puff(t + 0.1, { type: 'lowpass', f0: 320, f1: 90, q: 0.7, dur: 0.09, peak: 0.16 });
  }

  /* Egg 6: heat-warp pitch bend on the hum and the drone */
  function heatWarp(t) {
    var ps = [S.humOsc.detune, S.droneOsc.detune];
    for (var i = 0; i < ps.length; i++) {
      ps[i].setValueAtTime(0, t);
      ps[i].linearRampToValueAtTime(90, t + 0.22);
      ps[i].linearRampToValueAtTime(0, t + 0.9);
    }
  }

  /* Egg 7: sand-devil whirl whoosh, pitch and pan sweep */
  function devil(t) {
    puff(t, { f0: 280, mid: 2100, f1: 320, q: 1.2, dur: 2.6, peak: 0.12, pan: -0.8, panTo: 0.8, send: 0.35 });
  }

  /* Egg 8: board-edge dig scrape, follows the carve side */
  function digScrape(t) {
    var side = S.pan >= 0 ? 0.5 : -0.5;
    tone(t, { type: 'sawtooth', f0: 1400, f1: 340, dur: 0.42, peak: 0.03, pan: side });
    puff(t, { f0: 1900, f1: 520, q: 3, dur: 0.38, peak: 0.07, pan: side });
  }

  /* Egg 9: long-air sparkle after a long airtime */
  function sparkle(t) {
    tone(t, { type: 'sine', f0: 1100, f1: 2700, dur: 0.28, peak: 0.04, pan: rnd(-0.4, 0.4), send: 0.5 });
    puff(t, { f0: 4000, f1: 7000, q: 2, dur: 0.3, peak: 0.035, send: 0.5 });
  }

  /* sand-grain tick, with the 1-in-12 wax-skip (egg 4) and double-tick wrong note (egg 5) variants */
  function grainTick(sp) {
    var t = S.ac.currentTime + 0.004, pan = rnd(-0.5, 0.5), a = 0.02 + 0.035 * sp, r = Math.random();
    if (r < 1 / 12) waxSkip(t);
    puff(t, { f0: rnd(3800, 6500), q: rnd(1.1, 2.2), dur: rnd(0.012, 0.026), peak: a, pan: pan, send: 0.08 });
    if (r >= 1 / 12 && r < 2 / 12) {
      puff(t + 0.045, { f0: rnd(900, 1400), q: 2, dur: 0.03, peak: a * 0.9, pan: -pan });
    }
  }

  var EVS = [
    { lo: 20, hi: 55, ok: function (st) { return st.sp > 0.4; }, fn: avalanche },
    { lo: 25, hi: 70, ok: function (st) { return st.sp > 0.6; }, fn: crackCrunch },
    { lo: 40, hi: 110, ok: function (st) { return st.sp > 0.1; }, fn: flareCrackle },
    { lo: 50, hi: 120, ok: function (st) { return st.sp < 0.35 && st.c > 0.5; }, fn: devil },
    { lo: 18, hi: 45, ok: function (st) { return Math.abs(st.turn) > 0.45 && st.sp > 0.3; }, fn: digScrape }
  ];

  Loco.mods['solar'] = {
    cam: { bob: 0.3, roll: 1.0, shake: 0.3 },

    start: function (ac, out, U) {
      S = { ac: ac, out: out, timers: [], src: [], acc: 0, cool: 0, lastSp: 0, airPeak: 0, pan: 0 };
      S.nb = noiseBuf(ac, 2);
      S.mix = ac.createGain(); S.mix.gain.value = 1; S.mix.connect(out);
      S.rev = ac.createConvolver(); S.rev.buffer = impulse(ac, 2.4, 2.8);
      var rg = ac.createGain(); rg.gain.value = 0.6; S.rev.connect(rg); rg.connect(out);
      S.src.push(S.rev, rg);

      function osc(type, f) { var o = ac.createOscillator(); o.type = type; o.frequency.value = f; o.start(); S.src.push(o); return o; }
      function gain(v) { var g = ac.createGain(); g.gain.value = v; S.src.push(g); return g; }
      function filt(type, f, q) { var b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; S.src.push(b); return b; }
      function loop() { var s = ac.createBufferSource(); s.buffer = S.nb; s.loop = true; s.start(0, Math.random() * 1.5); S.src.push(s); return s; }

      S.lfoF = osc('sine', 30);   // grain flutter
      S.lfoS = osc('sine', 4);    // slow wobble shared by drone, shimmer, creak

      // 1. sand hiss: bandpass brightens with speed, grain flutter on its level, gate for the wax-skip egg
      var hs = loop();
      S.hissBp = filt('bandpass', 2000, 0.6);
      S.hissLvl = gain(0); S.flut = gain(0); S.gate = gain(1);
      hs.connect(S.hissBp); S.hissBp.connect(S.hissLvl); S.hissLvl.connect(S.gate); S.gate.connect(S.mix);
      S.lfoF.connect(S.flut); S.flut.connect(S.hissLvl.gain);

      // 2. waxed-board drone: detuned sawtooth through a lowpass, slow wobble
      S.droneOsc = osc('sawtooth', 50);
      S.droneLp = filt('lowpass', 300, 3);
      S.droneLvl = gain(0); S.detG = gain(8);
      S.droneOsc.connect(S.droneLp); S.droneLp.connect(S.droneLvl); S.droneLvl.connect(S.mix);
      S.lfoS.connect(S.detG); S.detG.connect(S.droneOsc.detune);

      // 3. singing dune hum, rises with speed
      S.humOsc = osc('sine', 110);
      S.humLvl = gain(0);
      S.humOsc.connect(S.humLvl); S.humLvl.connect(S.mix);

      // 4. heat-shimmer sizzle, high bandpassed noise with slow tremolo
      var sh = loop();
      S.shimBp = filt('bandpass', 7500, 2.5);
      S.shimLvl = gain(0); S.shimDep = gain(0);
      sh.connect(S.shimBp); S.shimBp.connect(S.shimLvl); S.shimLvl.connect(S.mix);
      S.lfoS.connect(S.shimDep); S.shimDep.connect(S.shimLvl.gain);

      // 5. wind rush: speed and airborne
      var wi = loop();
      S.windLp = filt('lowpass', 600, 0.7);
      S.windLvl = gain(0);
      wi.connect(S.windLp); S.windLp.connect(S.windLvl); S.windLvl.connect(S.mix);

      // 6. board flex creak: turning, bandpass wobbling with the slow LFO
      var cr = loop();
      S.creakBp = filt('bandpass', 850, 9);
      S.creakMod = gain(60); S.creakLvl = gain(0);
      cr.connect(S.creakBp); S.creakBp.connect(S.creakLvl); S.creakLvl.connect(S.mix);
      S.lfoS.connect(S.creakMod); S.creakMod.connect(S.creakBp.frequency);

      // 7. carve scrape: turning, panned by turn direction
      var ca = loop();
      S.carveBp = filt('bandpass', 2000, 2);
      S.carveLvl = gain(0);
      S.carvePan = ac.createStereoPanner(); S.src.push(S.carvePan);
      ca.connect(S.carveBp); S.carveBp.connect(S.carveLvl); S.carveLvl.connect(S.carvePan); S.carvePan.connect(S.mix);

      S.evs = EVS;
      S.cd = [];
      for (var i = 0; i < EVS.length; i++) S.cd.push(rnd(EVS[i].lo, EVS[i].hi));
    },

    update: function (st) {
      if (!S) return;
      var c = clamp(st.c, 0, 1), sp = clamp(st.sp, 0, 1), tu = clamp(Math.abs(st.turn || 0), 0, 1);
      var air = 1 - c, sp2 = sp * sp, sp8 = Math.pow(sp, 0.8);
      if (st.air > S.airPeak) S.airPeak = st.air;

      ramp(S.lfoF.frequency, 24 + 36 * sp, 0.25);
      ramp(S.hissBp.frequency, 2000 + 4600 * sp, 0.08);
      ramp(S.hissLvl.gain, 0.1 * sp8 * c, 0.08);
      ramp(S.flut.gain, 0.03 * (0.3 + sp) * c, 0.1);

      ramp(S.droneOsc.frequency, 42 + 70 * sp, 0.12);
      ramp(S.droneLp.frequency, 240 + 700 * sp, 0.12);
      ramp(S.droneLvl.gain, 0.04 * sp * c, 0.1);
      ramp(S.detG.gain, 5 + 10 * sp, 0.2);

      ramp(S.humOsc.frequency, 104 + 120 * sp, 0.15);
      ramp(S.humLvl.gain, 0.018 * sp2 * c, 0.12);

      ramp(S.shimBp.frequency, 7000 + 2000 * sp, 0.2);
      ramp(S.shimLvl.gain, 0.006 * sp * c, 0.1);
      ramp(S.shimDep.gain, 0.3 * 0.006 * sp * c, 0.1);

      ramp(S.windLp.frequency, 500 + 2600 * sp, 0.15);
      ramp(S.windLvl.gain, 0.025 * sp2 + 0.05 * air * sp, 0.1);

      ramp(S.creakBp.frequency, 820 + 90 * tu, 0.12);
      ramp(S.creakLvl.gain, 0.015 * tu * sp * c, 0.08);

      ramp(S.carveBp.frequency, 1900 + 1500 * tu, 0.08);
      ramp(S.carveLvl.gain, 0.03 * Math.pow(tu, 1.3) * sp * c, 0.08);
      S.pan = clamp(st.turn || 0, -0.8, 0.8) * 0.7;
      ramp(S.carvePan.pan, S.pan, 0.15);

      // sand-grain ticks, rate proportional to speed, only on contact
      S.acc += st.dt * c * 40 * sp;
      if (S.acc >= 1) { S.acc -= 1; grainTick(sp); }

      // random easter eggs, countdowns run only while in contact
      for (var i = 0; i < S.evs.length; i++) {
        var e = S.evs[i];
        if (e.ok(st)) {
          S.cd[i] -= st.dt * c;
          if (S.cd[i] <= 0) { S.cd[i] = rnd(e.lo, e.hi); e.fn(S.ac.currentTime + 0.01); }
        }
      }

      // Egg 6: heat-warp pitch bend when speed crosses 0.9 upward
      if (S.lastSp < 0.9 && sp >= 0.9 && S.cool <= 0 && Math.random() < 0.33) { S.cool = 8; heatWarp(S.ac.currentTime + 0.01); }
      S.cool -= st.dt; S.lastSp = sp;
    },

    jump: function (st) {
      if (!S) return;
      var t = S.ac.currentTime + 0.003;
      puff(t, { f0: 3200, f1: 1500, q: 0.9, dur: 0.5, peak: 0.16, pan: rnd(-0.3, 0.3), send: 0.3 });   // sand-spray burst
      puff(t, { f0: 380, f1: 2300, q: 1.6, dur: 0.38, peak: 0.1, pan: rnd(-0.2, 0.2), send: 0.2 });    // board whoosh
      S.airPeak = 0;
    },

    land: function (st, impact) {
      if (!S) return;
      var im = clamp(impact == null ? 0.5 : impact, 0, 1), t = S.ac.currentTime + 0.005;
      tone(t, { type: 'sine', f0: 95, f1: 38, dur: 0.25, peak: 0.08 + 0.12 * im });                      // sand thump
      puff(t, { type: 'lowpass', f0: 420 + 300 * im, f1: 160, q: 0.7, dur: 0.22, peak: 0.1 * im + 0.03 });
      puff(t + 0.02, { f0: 2600, f1: 1400, q: 0.8, dur: 0.35, peak: 0.04 + 0.07 * im, pan: rnd(-0.25, 0.25), send: 0.3 }); // spray puff
      if (S.airPeak > 0.8) sparkle(t + 0.05);                                                             // egg 9
      S.airPeak = 0;
    },

    stop: function () {
      if (!S) return;
      var x = S; S = null;
      for (var i = 0; i < x.timers.length; i++) clearTimeout(x.timers[i]);
      for (var j = 0; j < x.src.length; j++) {
        var n = x.src[j];
        try { if (n.stop) n.stop(); } catch (e) {}
        try { n.disconnect(); } catch (e) {}
      }
      try { x.mix.disconnect(); } catch (e) {}
    }
  };
})();
