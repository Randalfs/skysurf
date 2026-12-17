/* Locomotion sound: COCKROACH scurrying across pantry linoleum and wood.
   Continuous layers: (1) scurry hiss bed + wood/linoleum floor resonance, (2) papery wing/carapace rustle with turn-scrape,
   (3) muffled big-room tone through a convolver, (4) airborne wing whirr. Discrete detail: tripod-gait clicks whose
   stride rate and pitch follow st.sp. Eggs are listed below each with its own comment. */
(function () {
  var ac = null, out = null, nodes = [], stopped = true;
  var clickBuf = null, noiseW = null, noiseB = null, roomIn = null;
  var hissG = null, hissBP = null, floorG = null, rustG = null, rustPan = null, scrG = null, scrPan = null, roomG = null, whirrG = null, whirrOsc = null;
  var ph = 0, frz = 0, dash = 0, boost = 0;
  var cdFreeze = 0, cdCrumb = 0, cdBuzz = 0, cdAnt = 0, cdTink = 0, cdThump = 0, cdDrawer = 0;

  function rnd(a, b) { return a + Math.random() * (b - a); }
  function clamp(x, a, b) { return x < a ? a : (x > b ? b : x); }
  function track(n) { nodes.push(n); return n; }
  function cleanup(list) { return function () { for (var i = 0; i < list.length; i++) { try { list[i].disconnect(); } catch (e) {} } }; }

  /* ---- buffers ---- */
  function mkBuf(secs, kind) {
    var n = Math.floor(ac.sampleRate * secs), b = ac.createBuffer(2, n, ac.sampleRate);
    for (var c = 0; c < 2; c++) {
      var d = b.getChannelData(c), last = 0;
      for (var i = 0; i < n; i++) {
        var w = Math.random() * 2 - 1;
        if (kind === 'brown') { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w;
      }
    }
    return b;
  }
  function mkClick() { // tiny decaying noise tick (~20 ms), fade-in 1 ms so the start is not a hard step
    var n = Math.floor(ac.sampleRate * 0.02), b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0), sr = ac.sampleRate;
    for (var i = 0; i < n; i++) { var fi = Math.min(1, i / (sr * 0.001)); d[i] = (Math.random() * 2 - 1) * Math.exp(-i / (sr * 0.0025)) * fi; }
    return b;
  }
  function mkIR(secs) { // room impulse: decaying noise, convolver normalises it
    var n = Math.floor(ac.sampleRate * secs), b = ac.createBuffer(2, n, ac.sampleRate);
    for (var c = 0; c < 2; c++) { var d = b.getChannelData(c); for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2.5); }
    return b;
  }

  /* One tap of a leg: short bandpassed tick, panned, self-cleaning after it ends. */
  function click(t, sp, lvl, pan, fMul) {
    var s = ac.createBufferSource(); s.buffer = clickBuf; s.playbackRate.value = rnd(0.9, 1.15);
    var f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = (1800 + 3400 * sp) * fMul * rnd(0.85, 1.2); f.Q.value = rnd(3, 6);
    var g = ac.createGain(); g.gain.value = lvl;
    var p = ac.createStereoPanner(); p.pan.value = clamp(pan, -1, 1);
    s.connect(f); f.connect(g); g.connect(p); p.connect(out);
    s.start(t); s.stop(t + 0.03);
    s.onended = cleanup([s, f, g, p]);
  }

  /* Antenna flick: one very high sine blip. */
  function flick(t, lvl, pan) {
    var o = ac.createOscillator(); o.type = 'sine'; o.frequency.value = 5200 * rnd(0.94, 1.06);
    var g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(lvl, t + 0.002); g.gain.linearRampToValueAtTime(0, t + 0.008);
    var p = ac.createStereoPanner(); p.pan.value = clamp(pan, -1, 1);
    o.connect(g); g.connect(p); p.connect(out); o.start(t); o.stop(t + 0.01);
    o.onended = cleanup([o, g, p]);
  }

  /* Tripod-gait stride: tripod A (three legs, louder, left) and tripod B (half a stride later, right).
     1 in 12 strides has a "wrong note" leg: pitched far down and a little louder. */
  function stride(now, sp, rate, g) {
    var P = 1 / rate, t = now + 0.004;
    var wrong = Math.random() < 1 / 12;
    var lvlA = 0.03 * (0.3 + 0.7 * sp) * g, lvlB = 0.022 * (0.3 + 0.7 * sp) * g;
    click(t, sp, lvlA * rnd(0.8, 1.1), -0.35 + rnd(-0.08, 0.08), wrong ? 0.45 : 1);
    if (wrong) { lvlA *= 1.4; click(t + 0.002, sp, lvlA, -0.2, 0.22); }
    click(t + 0.011 + rnd(-0.002, 0.002), sp, lvlA * rnd(0.7, 1), -0.3, 1);
    click(t + 0.024 + rnd(-0.002, 0.002), sp, lvlA * rnd(0.6, 0.9), -0.4, 1);
    var tb = t + P * 0.5;
    click(tb, sp, lvlB * rnd(0.8, 1.1), 0.35 + rnd(-0.08, 0.08), 1.15);
    click(tb + 0.012, sp, lvlB * rnd(0.6, 0.9), 0.3, 1.15);
    click(tb + 0.025, sp, lvlB * rnd(0.5, 0.8), 0.4, 1.05);
    if (Math.random() < 0.12) flick(t + rnd(0, P), 0.012 * g, rnd(-0.6, 0.6)); // antenna flick
    if (Math.random() < 0.03) crumbCrunch(t, 0.45);                              // small pantry crumb under a leg
  }

  /* EGG: crumb crunch. Three quick low-passed noise bursts walking down in brightness. */
  function crumbCrunch(t, amp) {
    for (var i = 0; i < 3; i++) {
      var tt = t + i * 0.035 + rnd(0, 0.01);
      var s = ac.createBufferSource(); s.buffer = noiseW;
      var lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3000 - 700 * i; lp.Q.value = 1;
      var g = ac.createGain(); var a = (amp || 1) * 0.12 * (1 - 0.2 * i);
      g.gain.setValueAtTime(0, tt); g.gain.linearRampToValueAtTime(a, tt + 0.002); g.gain.linearRampToValueAtTime(0, tt + 0.03);
      s.connect(lp); lp.connect(g); g.connect(out); s.start(tt, rnd(0, 1.5), 0.04); s.stop(tt + 0.05);
      s.onended = cleanup([s, lp, g]);
    }
  }

  /* Wing-buzz: band-passed noise amplitude-modulated at ~38 Hz (wing flutter). Used for flight bursts and jumps. */
  function buzzBurst(t, dur, amp) {
    var s = ac.createBufferSource(); s.buffer = noiseW; s.loop = true;
    var bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 2800; bp.Q.value = 2.2;
    var g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(amp, t + 0.08);
    g.gain.setValueAtTime(amp, t + Math.max(0.09, dur - 0.1)); g.gain.linearRampToValueAtTime(0, t + dur);
    var lfo = ac.createOscillator(); lfo.frequency.value = 38; var lg = ac.createGain(); lg.gain.value = amp * 0.5;
    lfo.connect(lg); lg.connect(g.gain);
    s.connect(bp); bp.connect(g); g.connect(out);
    s.start(t, rnd(0, 1.5)); s.stop(t + dur + 0.05); lfo.start(t); lfo.stop(t + dur + 0.05);
    s.onended = cleanup([s, bp, g, lfo, lg]);
  }

  /* EGG: freeze snap (the freeze itself is handled in update(): everything holds still for 0.5 s). */
  function eggFreeze(t) {
    click(t, 0.9, 0.07, 0, 0.7);
    click(t + 0.004, 0.9, 0.05, 0, 1.9);
  }

  /* EGG: dash whoosh after the freeze, a sweeping band-pass gust. */
  function dashWhoosh(t) {
    var s = ac.createBufferSource(); s.buffer = noiseW;
    var bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 1.5;
    bp.frequency.setValueAtTime(600, t); bp.frequency.exponentialRampToValueAtTime(3200, t + 0.35);
    var g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.09, t + 0.05); g.gain.linearRampToValueAtTime(0, t + 0.5);
    s.connect(bp); bp.connect(g); g.connect(out); s.start(t, rnd(0, 1.5), 0.6); s.stop(t + 0.55);
    s.onended = cleanup([s, bp, g]);
  }

  /* EGG: antenna tick-tick-tick, three rapid high sine blips. */
  function antennaTicks(t) {
    var pan = rnd(-0.6, 0.6);
    for (var i = 0; i < 3; i++) flick(t + i * 0.055, 0.035, pan + rnd(-0.1, 0.1));
  }

  /* EGG: dropped-crumb-on-tile tink, two bright inharmonic partials with a fast exponential decay. */
  function tink(t) {
    var p = ac.createStereoPanner(); p.pan.value = rnd(-0.5, 0.5); p.connect(out);
    [[2800, 0.04], [4700, 0.02]].forEach(function (pr) {
      var o = ac.createOscillator(); o.type = 'sine'; o.frequency.value = pr[0] * rnd(0.99, 1.01);
      var g = ac.createGain(); g.gain.setValueAtTime(pr[1], t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
      o.connect(g); g.connect(p); o.start(t); o.stop(t + 0.3);
      o.onended = cleanup([o, g]);
    });
  }

  /* EGG: human footstep thump far away (low-passed brown noise through the room). Also makes the roach skitter faster. */
  function thump(t) {
    var s = ac.createBufferSource(); s.buffer = noiseB;
    var lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 140; lp.Q.value = 0.8;
    var g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.4, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);
    s.connect(lp); lp.connect(g); g.connect(out); g.connect(roomIn);
    s.start(t, rnd(0, 2.5), 0.25); s.stop(t + 0.26);
    s.onended = cleanup([s, lp, g]);
  }

  /* EGG: rare squeaky wheel of a pantry drawer: gliding triangle with vibrato, band-passed, then a clack at the end. */
  function drawer(t) {
    var o = ac.createOscillator(); o.type = 'triangle';
    o.frequency.setValueAtTime(1100, t); o.frequency.linearRampToValueAtTime(1700, t + 0.2); o.frequency.linearRampToValueAtTime(1250, t + 0.5);
    var vib = ac.createOscillator(); vib.frequency.value = 7; var vg = ac.createGain(); vg.gain.value = 60;
    vib.connect(vg); vg.connect(o.frequency);
    var bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 1600; bp.Q.value = 5;
    var g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.06, t + 0.03); g.gain.setValueAtTime(0.06, t + 0.45); g.gain.linearRampToValueAtTime(0, t + 0.6);
    o.connect(bp); bp.connect(g); g.connect(out);
    o.start(t); o.stop(t + 0.65); vib.start(t); vib.stop(t + 0.65);
    o.onended = cleanup([o, vib, vg, bp, g]);
    click(t + 0.62, 0.3, 0.06, 0, 0.5); // clack when the drawer stops
  }

  window.Loco.mods['pantry'] = {
    cam: { bob: 1.3, roll: 1, shake: 0.5 },

    start: function (ctx, o, U) {
      ac = ctx; out = o; stopped = false; nodes = [];
      clickBuf = mkClick(); noiseW = mkBuf(2, 'white'); noiseB = mkBuf(3, 'brown');

      /* room: muffled big room, shared send for the room tone and the footstep thump */
      roomIn = ac.createGain();
      var conv = ac.createConvolver(); conv.buffer = mkIR(2.8);
      var roomLP = ac.createBiquadFilter(); roomLP.type = 'lowpass'; roomLP.frequency.value = 900; roomLP.Q.value = 0.5;
      roomIn.connect(conv); conv.connect(roomLP); roomLP.connect(out);

      /* layer 3: room tone (always on, quiet) */
      var rs = track(ac.createBufferSource()); rs.buffer = noiseB; rs.loop = true; rs.start(0, rnd(0, 2));
      var rlp = ac.createBiquadFilter(); rlp.type = 'lowpass'; rlp.frequency.value = 420;
      roomG = track(ac.createGain()); roomG.gain.value = 0.12;
      rs.connect(rlp); rlp.connect(roomG); roomG.connect(roomIn);

      /* layer 1: scurry hiss bed (white noise band-passed, follows speed) + wood/linoleum floor resonance */
      var ws = track(ac.createBufferSource()); ws.buffer = noiseW; ws.loop = true; ws.start(0, rnd(0, 1.5));
      hissBP = track(ac.createBiquadFilter()); hissBP.type = 'bandpass'; hissBP.frequency.value = 2000; hissBP.Q.value = 0.9;
      hissG = track(ac.createGain()); hissG.gain.value = 0;
      ws.connect(hissBP); hissBP.connect(hissG); hissG.connect(out);
      var wb = track(ac.createBufferSource()); wb.buffer = noiseB; wb.loop = true; wb.start(0, rnd(0, 2));
      var floorLP = ac.createBiquadFilter(); floorLP.type = 'lowpass'; floorLP.frequency.value = 380; floorLP.Q.value = 2.5;
      floorG = track(ac.createGain()); floorG.gain.value = 0;
      wb.connect(floorLP); floorLP.connect(floorG); floorG.connect(out);

      /* layer 2: papery wing/carapace rustle (pans with turn) and turn scrape on the floor */
      var rustBP = ac.createBiquadFilter(); rustBP.type = 'bandpass'; rustBP.frequency.value = 6800; rustBP.Q.value = 0.8;
      rustG = track(ac.createGain()); rustG.gain.value = 0;
      rustPan = track(ac.createStereoPanner());
      ws.connect(rustBP); rustBP.connect(rustG); rustG.connect(rustPan); rustPan.connect(out);
      var scrBP = ac.createBiquadFilter(); scrBP.type = 'bandpass'; scrBP.frequency.value = 1400; scrBP.Q.value = 2;
      scrG = track(ac.createGain()); scrG.gain.value = 0;
      scrPan = track(ac.createStereoPanner());
      ws.connect(scrBP); scrBP.connect(scrG); scrG.connect(scrPan); scrPan.connect(out);

      /* layer 4: airborne wing whirr (silent on the ground) */
      whirrOsc = track(ac.createOscillator()); whirrOsc.type = 'triangle'; whirrOsc.frequency.value = 180;
      whirrG = track(ac.createGain()); whirrG.gain.value = 0;
      whirrOsc.connect(whirrG); whirrG.connect(out); whirrOsc.start();

      /* egg countdowns (seconds of ground contact, decremented by st.dt * st.c) */
      cdFreeze = rnd(15, 40); cdCrumb = rnd(20, 50); cdBuzz = rnd(30, 70); cdAnt = rnd(20, 45);
      cdTink = rnd(40, 90); cdThump = rnd(25, 60); cdDrawer = rnd(90, 200);
      ph = 0; frz = 0; dash = 0; boost = 0;
    },

    update: function (st) {
      if (stopped || !ac) return;
      var now = ac.currentTime, dt = st.dt, c = st.c, sp = st.sp, tn = st.turn;
      var sf = frz > 0 ? 0.25 : 1; // during the freeze the bed drops almost to silence

      hissG.gain.setTargetAtTime(c * sf * (0.004 + 0.03 * sp), now, 0.08);
      hissBP.frequency.setTargetAtTime(2000 + 3000 * sp, now, 0.12);
      floorG.gain.setTargetAtTime(c * sf * 0.06 * sp, now, 0.08);
      rustG.gain.setTargetAtTime(c * sf * 0.012 * (0.2 + sp), now, 0.08);
      rustPan.pan.setTargetAtTime(clamp(tn * 0.6, -1, 1), now, 0.1);
      scrG.gain.setTargetAtTime(c * sf * Math.abs(tn) * sp * 0.05, now, 0.1);
      scrPan.pan.setTargetAtTime(clamp(-tn * 0.8, -1, 1), now, 0.1);
      whirrG.gain.setTargetAtTime(st.air > 0.02 ? 0.01 + 0.02 * Math.min(1, st.air) : 0, now, st.air > 0.02 ? 0.1 : 0.12);
      whirrOsc.frequency.setTargetAtTime(170 + 230 * sp, now, 0.2);

      /* eggs */
      cdFreeze -= dt * c; if (cdFreeze <= 0 && sp > 0.1) { cdFreeze = rnd(15, 40); frz = 0.5; eggFreeze(now); }
      cdCrumb -= dt * c; if (cdCrumb <= 0 && sp > 0.1) { cdCrumb = rnd(20, 50); crumbCrunch(now + 0.01, 1); }
      cdBuzz -= dt * c; if (cdBuzz <= 0 && sp > 0.5) { cdBuzz = rnd(30, 70); buzzBurst(now + 0.01, rnd(0.6, 1.0), 0.07); }
      cdAnt -= dt * c; if (cdAnt <= 0 && sp > 0.05) { cdAnt = rnd(20, 45); antennaTicks(now + 0.01); }
      cdTink -= dt * c; if (cdTink <= 0 && sp > 0.05) { cdTink = rnd(40, 90); tink(now + 0.01); }
      cdThump -= dt * c; if (cdThump <= 0 && sp > 0.05) { cdThump = rnd(25, 60); thump(now + 0.01); boost = 1.5; }
      cdDrawer -= dt * c; if (cdDrawer <= 0 && sp > 0.05) { cdDrawer = rnd(90, 200); drawer(now + 0.01); }

      /* freeze then dash */
      if (frz > 0) { frz -= dt; if (frz <= 0) { frz = 0; dash = 0.75; dashWhoosh(now + 0.005); } }
      if (dash > 0) dash -= dt;
      if (boost > 0) boost -= dt;

      /* gait: stride rate ~ speed, clicks are scheduled per stride */
      if (frz <= 0 && c > 0.05 && sp > 0.03) {
        var mult = (dash > 0 ? 2.2 : 1) * (boost > 0 ? 1.6 : 1);
        var rate = (0.8 + 12 * sp) * mult;
        ph += dt * rate;
        while (ph >= 1) { ph -= 1; stride(now, sp, rate, c); }
      }
    },

    jump: function (st) {
      if (stopped || !ac) return;
      var t = ac.currentTime + 0.005;
      buzzBurst(t, 0.3, 0.06); // wing-buzz flutter
      // body whirr: rising band-passed sweep
      var s = ac.createBufferSource(); s.buffer = noiseW;
      var bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 2;
      bp.frequency.setValueAtTime(1500, t); bp.frequency.exponentialRampToValueAtTime(3200, t + 0.35);
      var g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.07, t + 0.05); g.gain.linearRampToValueAtTime(0, t + 0.4);
      s.connect(bp); bp.connect(g); g.connect(out); s.start(t, rnd(0, 1.5), 0.45); s.stop(t + 0.46);
      s.onended = cleanup([s, bp, g]);
    },

    land: function (st, impact) {
      if (stopped || !ac) return;
      var i = clamp(impact, 0, 1), t = ac.currentTime + 0.003;
      // plop: soft low body thump
      var o = ac.createOscillator(); o.type = 'sine';
      o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(55, t + 0.12);
      var g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.22 * (0.4 + 0.6 * i), t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);
      o.connect(g); g.connect(out); o.start(t); o.stop(t + 0.16);
      o.onended = cleanup([o, g]);
      // skitter: a handful of legs landing in quick succession
      var n = 3 + Math.round(i * 4);
      for (var j = 0; j < n; j++) click(t + 0.01 + j * rnd(0.012, 0.022), st.sp, (0.02 + 0.05 * i) * rnd(0.6, 1), rnd(-0.5, 0.5), rnd(0.7, 1.3));
    },

    stop: function () {
      stopped = true; frz = 0; dash = 0; boost = 0;
      for (var i = 0; i < nodes.length; i++) {
        var n = nodes[i];
        if (typeof n.stop === 'function') { try { n.stop(); } catch (e) {} } // sources and oscillators only; gains/filters throw or ignore
        try { n.disconnect(); } catch (e) {}
      }
      nodes = [];
    }
  };
})();
