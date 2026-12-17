/* Locomotion module "csgo": skateboarding on concrete / industrial floor.
   Web Audio only. Continuous layers: urethane roll rumble (pink noise through a lowpass that opens with speed, plus a singing bandpass),
   bearing whir (sine that rises with speed and spins down in the air), deck rattle (noise AM'd by a speed-driven LFO),
   airborne wind, and a carve scrape driven by st.turn. Rhythmic "tk-tk" wheel clicks over pavement joints fire at a rate proportional to speed.
   Easter eggs: crack double thump, manhole clunk, kickflip clack flourish (after long airtime), curb grind, pebble crunch,
   bearing squeak, speed wobble, and a 1-in-12 "wrong" off-note beat. */
(function () {
  window.Loco = window.Loco || {}; window.Loco.mods = window.Loco.mods || {};

  var ac = null, out = null, nodes = [];
  var nWhite = null, nPink = null, mainPan = null, eggBus = null;
  var rumLP, rumG, singBP, singG, whirOsc, whirG, wobLFO, wobG, ratBP, ratG, ratLFO, ratLFOG, windHP, windG, carveBP, carveG, carvePan;
  var CAM = { bob: 0.8, roll: 0.7, shake: 0.2 };
  var phase = 0, peakAir = 0, wobRemain = 0;
  // egg countdown ranges in seconds of rolling contact: 0 crack, 1 manhole, 2 curb grind, 3 pebble, 4 squeak, 5 speed wobble
  var EGG_LO = [6, 45, 25, 12, 30, 12], EGG_HI = [14, 90, 50, 30, 80, 25];
  var eggCD = [0, 0, 0, 0, 0, 0];

  function R(a, b) { return a + (b - a) * Math.random(); }
  function keep(n) { nodes.push(n); return n; }
  function gain(v) { var g = keep(ac.createGain()); g.gain.value = v; return g; }
  function filt(type, f, q) { var b = keep(ac.createBiquadFilter()); b.type = type; b.frequency.value = f; b.Q.value = q; return b; }
  function loop(buf) { var s = keep(ac.createBufferSource()); s.buffer = buf; s.loop = true; s.start(0, Math.random()); return s; }
  function osc(f) { var o = keep(ac.createOscillator()); o.type = 'sine'; o.frequency.value = f; o.start(); return o; }
  function dc(list) { for (var i = 0; i < list.length; i++) { try { list[i].disconnect(); } catch (e) {} } }

  // seamless-looping noise: the head is crossfaded into the tail so the loop point does not click
  function noiseBuf(secs, pink) {
    var N = Math.floor(ac.sampleRate * secs), X = 2048, tmp = new Float32Array(N + X), b0 = 0, b1 = 0, b2 = 0;
    for (var i = 0; i < N + X; i++) {
      var w = Math.random() * 2 - 1;
      if (pink) { b0 = .99765 * b0 + w * .099046; b1 = .963 * b1 + w * .2965164; b2 = .57 * b2 + w * 1.0526913; tmp[i] = (b0 + b1 + b2 + w * .1848) * .2; }
      else tmp[i] = w;
    }
    for (var j = 0; j < X; j++) { var f = j / X; tmp[j] = tmp[j] * f + tmp[N + j] * (1 - f); }
    var buf = ac.createBuffer(1, N, ac.sampleRate), d = buf.getChannelData(0);
    for (var k = 0; k < N; k++) d[k] = tmp[k];
    return buf;
  }
  function impulse(secs, decay) {
    var n = Math.floor(ac.sampleRate * secs), b = ac.createBuffer(2, n, ac.sampleRate);
    for (var c = 0; c < 2; c++) { var d = b.getChannelData(c); for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, decay); }
    return b;
  }

  /* one-shot voices (short, self-disconnecting) */
  function click(dest, t, dur, freq, q, peak, pan) {
    var s = ac.createBufferSource(); s.buffer = nWhite;
    var f = ac.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
    var g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    var p = ac.createStereoPanner(); p.pan.value = pan || 0;
    s.connect(f); f.connect(g); g.connect(p); p.connect(dest);
    s.onended = function () { dc([s, f, g, p]); };
    s.start(t, Math.random() * 0.9, dur + 0.01); s.stop(t + dur + 0.02);
  }
  function tone(dest, t, dur, f0, f1, peak, pan, type) {
    var o = ac.createOscillator(); o.type = type || 'sine';
    o.frequency.setValueAtTime(f0, t); if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    var g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + 0.003); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    var p = ac.createStereoPanner(); p.pan.value = pan || 0;
    o.connect(g); g.connect(p); p.connect(dest);
    o.onended = function () { dc([o, g, p]); };
    o.start(t); o.stop(t + dur + 0.02);
  }

  /* rhythmic wheel clicks: front and rear truck crossing a pavement joint ("tk-tk") */
  function joint(t, sp, wrong) {
    var lvl = 0.5 + 0.5 * sp, pan = (Math.random() - 0.5) * 0.4;
    if (wrong) { // easter egg: rare off-note beat, pitched down, doubled and buzzy
      click(out, t, 0.02, 1150, 1.5, 0.16 * lvl, pan);
      click(out, t + 0.041, 0.02, 1050, 1.5, 0.12 * lvl, pan);
      tone(out, t, 0.06, 260, 210, 0.05 * lvl, pan, 'triangle');
      return;
    }
    tone(out, t, 0.03, 160, 100, 0.04 * lvl, pan, 'sine');                  // joint thunk body
    click(out, t, 0.012, R(2300, 2800), 1.2, 0.09 * lvl, pan);            // front truck
    click(out, t + 0.035, 0.010, R(2000, 2500), 1.2, 0.07 * lvl, pan);    // rear truck
  }

  /* easter eggs */
  function crack(t) { // rolling over a gap in the concrete: double thump
    var pan = R(-0.3, 0.3);
    click(eggBus, t, 0.006, 3200, 0.7, 0.2, pan);
    tone(eggBus, t + 0.005, 0.14, 95, 42, 0.28, pan, 'sine');
    tone(eggBus, t + 0.06, 0.12, 80, 36, 0.2, pan, 'sine');
    click(eggBus, t + 0.06, 0.02, 900, 1, 0.1, pan);
  }
  function manhole(t) { // iron manhole cover clunk with ringing partials
    var pan = R(-0.4, 0.4), fr = [310, 497, 731, 1190], i;
    tone(eggBus, t, 0.25, 85, 40, 0.22, pan, 'sine');
    click(eggBus, t, 0.01, 1500, 1, 0.2, pan);
    for (i = 0; i < fr.length; i++) tone(eggBus, t + 0.005, R(0.7, 1.1), fr[i], fr[i] * 0.998, 0.035 / (i + 1), pan, 'sine');
  }
  function curbGrind(t) { // board scraping along a curb edge, with sparks
    var dur = 0.8, pan = R(-0.4, 0.4), k;
    var s = ac.createBufferSource(); s.buffer = nWhite;
    var f = ac.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 5;
    f.frequency.setValueAtTime(3400, t); f.frequency.exponentialRampToValueAtTime(1100, t + dur);
    var g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.13, t + 0.06); g.gain.linearRampToValueAtTime(0.1, t + dur - 0.2); g.gain.linearRampToValueAtTime(0, t + dur);
    var p = ac.createStereoPanner(); p.pan.value = pan;
    s.connect(f); f.connect(g); g.connect(p); p.connect(eggBus);
    s.onended = function () { dc([s, f, g, p]); };
    s.start(t, Math.random() * 0.5, dur + 0.05); s.stop(t + dur + 0.06);
    for (k = 0; k < 4; k++) click(eggBus, t + R(0.05, 0.7), 0.01, 4500, 2, 0.05, pan);
  }
  function pebble(t) { // a pebble crunched under the wheels: a handful of grit grains
    var n = 4 + Math.floor(R(0, 4)), tt = t, k;
    for (k = 0; k < n; k++) { click(eggBus, tt, 0.008, R(1800, 4200), 2.2, R(0.05, 0.11), R(-0.8, 0.8)); tt += R(0.02, 0.06); }
  }
  function squeak(t) { // rare bearing squeak: sweep up then settle
    var pan = R(-0.6, 0.6);
    var o = ac.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(2800, t); o.frequency.linearRampToValueAtTime(3900, t + 0.12); o.frequency.linearRampToValueAtTime(3100, t + 0.3);
    var g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.028, t + 0.02); g.gain.linearRampToValueAtTime(0, t + 0.32);
    var p = ac.createStereoPanner(); p.pan.value = pan;
    o.connect(g); g.connect(p); p.connect(eggBus);
    o.onended = function () { dc([o, g, p]); };
    o.start(t); o.stop(t + 0.35);
  }
  function wobble(t) { // speed wobble: wheels shimmy, wobble LFO stays on for a moment
    wobRemain = R(1.3, 2.2);
    tone(eggBus, t, 0.6, 210, 190, 0.05, 0, 'sawtooth');
    for (var k = 0; k < 5; k++) click(eggBus, t + k * (0.09 - k * 0.012), 0.012, 1200 + 60 * k, 2, 0.08 * (1 - k / 6), (k % 2 ? 0.3 : -0.3));
  }
  function kickflip(t, im, air, pan) { // board flip clacks after a long airtime
    var n = air > 1.0 ? 5 : 3, tt = t, k;
    for (k = 0; k < n; k++) {
      click(eggBus, tt, 0.012, R(1800, 2400), 3, 0.14 * im + 0.04, pan);
      tone(eggBus, tt, 0.035, 280, 170, 0.07 * im + 0.02, pan, 'triangle');
      tt += 0.05 + 0.03 * k;
    }
  }

  function tick(i, on, dt) { // countdown decremented only while rolling on the ground
    if (!on) return false;
    eggCD[i] -= dt;
    if (eggCD[i] <= 0) { eggCD[i] = R(EGG_LO[i], EGG_HI[i]); return true; }
    return false;
  }

  window.Loco.mods['csgo'] = {
    cam: CAM,

    start: function (ctx, dest) {
      ac = ctx; out = dest;
      nWhite = noiseBuf(1.5, false); nPink = noiseBuf(3, true);
      mainPan = keep(ac.createStereoPanner()); mainPan.connect(out);
      // shared reverb for easter eggs (slap of a concrete hall)
      var rev = keep(ac.createConvolver()); rev.buffer = impulse(2.2, 2.8);
      var revG = gain(0.5); rev.connect(revG); revG.connect(out);
      eggBus = gain(0.9); eggBus.connect(out); eggBus.connect(rev);

      // 1. urethane roll rumble: pink noise lowpass that opens (pitch rises) with speed, plus a singing bandpass
      rumLP = filt('lowpass', 200, 0.7); rumG = gain(0);
      loop(nPink).connect(rumLP); rumLP.connect(rumG); rumG.connect(mainPan);
      singBP = filt('bandpass', 900, 6); singG = gain(0);
      loop(nWhite).connect(singBP); singBP.connect(singG); singG.connect(mainPan);

      // 2. bearing whir: sine that rises with speed, wobble LFO can be added into its pitch
      whirOsc = osc(2000); whirG = gain(0); whirOsc.connect(whirG); whirG.connect(out);
      wobLFO = osc(7.5); wobG = gain(0); wobLFO.connect(wobG); wobG.connect(whirOsc.frequency);

      // 3. deck rattle: bandpassed noise, amplitude-modulated by a speed-driven LFO
      ratBP = filt('bandpass', 900, 2.5); ratG = gain(0);
      ratLFO = osc(14); ratLFOG = gain(0); ratLFO.connect(ratLFOG); ratLFOG.connect(ratG.gain);
      loop(nWhite).connect(ratBP); ratBP.connect(ratG); ratG.connect(mainPan);

      // 4. airborne wind / spin-down air
      windHP = filt('highpass', 1100, 0.7); windG = gain(0);
      loop(nPink).connect(windHP); windHP.connect(windG); windG.connect(out);

      // 5. carve scrape: bandpassed noise, level and pan follow st.turn
      carveBP = filt('bandpass', 1300, 4); carveG = gain(0); carvePan = keep(ac.createStereoPanner());
      loop(nWhite).connect(carveBP); carveBP.connect(carveG); carveG.connect(carvePan); carvePan.connect(out);

      phase = 0; peakAir = 0; wobRemain = 0;
      for (var i = 0; i < eggCD.length; i++) eggCD[i] = R(EGG_LO[i], EGG_HI[i]);
    },

    update: function (st) {
      if (!ac) return;
      var t = ac.currentTime, dt = Math.min(Math.max(st.dt || 0.016, 0), 0.1);
      var sp = Math.min(1, Math.max(0, st.sp)), c = Math.min(1, Math.max(0, st.c));
      var ground = c > 0.5, tn = Math.max(-1, Math.min(1, st.turn || 0)), at = Math.abs(tn), air = st.air || 0;
      if (air > peakAir) peakAir = air;

      rumLP.frequency.setTargetAtTime(180 + 1100 * sp, t, 0.08);
      rumG.gain.setTargetAtTime(0.18 * Math.pow(sp, 1.3) * c, t, 0.1);
      singBP.frequency.setTargetAtTime(700 + 2600 * sp, t, 0.08);
      singG.gain.setTargetAtTime(0.03 * sp * c, t, 0.1);

      whirOsc.frequency.setTargetAtTime(ground ? 1900 + 2600 * sp : 520, t, ground ? 0.08 : 0.6);
      whirG.gain.setTargetAtTime(ground ? 0.018 * sp * sp : 0.01 * sp, t, 0.15);

      wobRemain -= dt;
      wobG.gain.setTargetAtTime(wobRemain > 0 ? 55 : 0, t, 0.08);

      ratBP.frequency.setTargetAtTime(850 + 300 * sp, t, 0.2);
      ratLFO.frequency.setTargetAtTime(12 + 14 * sp, t, 0.2);
      ratG.gain.setTargetAtTime(0.035 * sp * c, t, 0.1);
      ratLFOG.gain.setTargetAtTime(0.03 * sp * c, t, 0.1);

      windG.gain.setTargetAtTime((1 - c) * (0.02 + 0.06 * Math.min(1, air)) * (0.3 + 0.7 * sp), t, 0.15);

      carveBP.frequency.setTargetAtTime(1000 + 1400 * at, t, 0.1);
      carveG.gain.setTargetAtTime(0.07 * at * sp * c, t, 0.08);
      carvePan.pan.setTargetAtTime(tn * 0.7, t, 0.15);
      mainPan.pan.setTargetAtTime(tn * 0.2, t, 0.2);

      CAM.bob = 0.5 + 0.6 * sp;
      CAM.roll = 0.6 + 0.6 * at;
      CAM.shake = 0.1 + 0.8 * sp * c;

      // wheel joints: rate proportional to speed
      if (ground && sp > 0.02) {
        phase += (0.4 + 10 * sp) * dt;
        while (phase >= 1) { phase -= 1; joint(t + 0.005, sp, Math.random() < 1 / 12); }
      }

      // easter eggs: random countdowns while rolling, plus speed-gated ones
      if (tick(0, ground && sp > 0.25, dt)) crack(t + 0.005);
      if (tick(1, ground && sp > 0.15, dt)) manhole(t + 0.005);
      if (tick(2, ground && sp > 0.3, dt)) curbGrind(t + 0.005);
      if (tick(3, ground && sp > 0.1, dt)) pebble(t + 0.005);
      if (tick(4, ground && sp > 0.3, dt)) squeak(t + 0.005);
      if (tick(5, ground && sp > 0.85, dt)) wobble(t + 0.005);
    },

    jump: function () {
      if (!ac) return;
      var t = ac.currentTime + 0.005; peakAir = 0;
      tone(out, t, 0.09, 200, 420, 0.22, 0, 'triangle');          // ollie pop
      click(out, t + 0.01, 0.025, 1400, 1, 0.12, 0);             // pop of air under the tail
      for (var k = 0; k < 6; k++) click(out, t + 0.06 + k * 0.022, 0.012, R(2600, 3600), 1.5, 0.08 * (1 - k / 7), R(-0.3, 0.3)); // wheel rattle off the lip
    },

    land: function (st, impact) {
      if (!ac) return;
      var im = Math.min(1, Math.max(0, impact == null ? 0.5 : impact)), t = ac.currentTime + 0.005;
      var air = Math.max(peakAir, st.air || 0); peakAir = 0;
      var pan = R(-0.2, 0.2);
      tone(out, t, 0.14, 150, 55, 0.32 * im + 0.05, pan, 'sine');  // wheel slap: deck and bearings hit concrete
      click(out, t, 0.03, 900, 1.2, 0.3 * im, pan);
      click(out, t + 0.004, 0.09, 3200, 0.9, 0.12 * im, pan);     // urethane squeal slap
      if (air > 0.6) kickflip(t + 0.08, im, air, pan);            // flourish after long airtime
    },

    stop: function () {
      for (var i = 0; i < nodes.length; i++) {
        var n = nodes[i];
        try { if (n.stop) n.stop(); } catch (e) {}
        try { n.disconnect(); } catch (e) {}
      }
      nodes = [];
      ac = null; out = null; eggBus = null; mainPan = null;
      nWhite = null; nPink = null; phase = 0; peakAir = 0; wobRemain = 0;
    }
  };
})();
