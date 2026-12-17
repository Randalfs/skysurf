/* Locomotion module "overgrowth": mountain bike on a wet jungle trail.
   Layers (continuous): tyre roll + mud squelch (AM wet pulse), drivetrain chain whirr (+ wheel spin-down in the air),
   fork/leaf hiss, carve scrape (turn-driven, panned), disc brake squeal (driven by deceleration).
   Rhythm: freewheel ratchet ticks (coasting fast, pitch + density rise with speed), pedal clacks (slow),
   leaf/branch swishes (rate follows speed).
   Easter eggs (random countdowns run only in contact):
     EE1 gearShift      click-click derailleur when the speed band changes
     EE2 branchSnap     twig crack + leaves whip (random)
     EE3 wetRootBump    wheel hits a wet root: thud, slap, crackle (random)
     EE4 bellDing       handlebar bell, two strikes (random)
     EE5 chainSkip      chain jumps teeth with a metallic clatter and grind (pedalling, mid speed)
     EE6 frogHop        squelch, hop chirp and a ribbit, at walking speed (random)
     EE7 doubleSqueal   two brake squeals on a hard carve at speed (random)
     EE8 bottleRattle   bidon in its cage rattles (random)
     EE9 bigAirWhoosh   wind whoosh and ring on landing after a long air time
     EE10 ratchetWrongNote  1 in 12 ratchet ticks is a tuned ting a fifth up */
(function () {
  var ac = null, out = null, verb = null, alive = false, live = 0;
  var N = {}, srcs = [], nb = {};
  var phR = 0, phP = 0, phA = 0, prevSp = 0, brakeAmt = 0, lastAir = 0, gearIdx = 0, lastShift = 0;
  var eg = [0, 0, 0, 0, 0, 0, 0];
  var EGG = [[40, 90], [18, 40], [25, 60], [30, 70], [20, 45], [25, 55], [35, 80]];
  var cond = [false, false, false, false, false, false, false];

  function rnd(a, b) { return a + (b - a) * Math.random(); }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function smooth(a, b, x) { var u = clamp((x - a) / (b - a), 0, 1); return u * u * (3 - 2 * u); }

  function noiseBuf(kind, secs) {
    var key = kind + secs; if (nb[key]) return nb[key];
    var n = Math.floor(ac.sampleRate * secs), b = ac.createBuffer(2, n, ac.sampleRate);
    for (var c = 0; c < 2; c++) {
      var d = b.getChannelData(c), last = 0, b0 = 0, b1 = 0, b2 = 0;
      for (var i = 0; i < n; i++) {
        var w = Math.random() * 2 - 1;
        if (kind === 'brown') { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; }
        else if (kind === 'pink') { b0 = 0.99765 * b0 + w * 0.099046; b1 = 0.963 * b1 + w * 0.2965164; b2 = 0.57 * b2 + w * 1.0526913; d[i] = (b0 + b1 + b2 + w * 0.1848) * 0.2; }
        else d[i] = w;
      }
    }
    return (nb[key] = b);
  }
  function impulse(secs, decay) {
    var n = Math.floor(ac.sampleRate * secs), b = ac.createBuffer(2, n, ac.sampleRate);
    for (var c = 0; c < 2; c++) { var d = b.getChannelData(c); for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, decay); }
    return b;
  }
  function loopSrc(kind, secs) {
    var s = ac.createBufferSource(); s.buffer = noiseBuf(kind, secs); s.loop = true; s.start(0, rnd(0, secs * 0.5));
    srcs.push(s); return s;
  }
  function filt(type, f, q) { var b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; }
  function gainNode(v) { var g = ac.createGain(); g.gain.value = v; return g; }

  /* one-shot bookkeeping: count live nodes and free them after ms */
  function done(list, ms) {
    live += list.length;
    setTimeout(function () { live -= list.length; for (var i = 0; i < list.length; i++) { try { list[i].disconnect(); } catch (e) {} } }, ms);
  }
  function room(n) { return live + n <= 46; }
  function pannerNode(p) { var s = ac.createStereoPanner(); s.pan.value = clamp(p, -1, 1); s.connect(out); s.connect(verb); return s; }

  /* filtered noise burst with a short gated envelope */
  function chainFx(t, dur, kind, f0, f1, q, gain, pan, cleanMs) {
    if (!alive || !room(4)) return;
    var s = ac.createBufferSource(); s.buffer = noiseBuf('white', 1.2); s.start(t, rnd(0, 0.7), dur + 0.02); s.stop(t + dur + 0.03);
    var f = ac.createBiquadFilter(); f.type = kind; f.Q.value = q; f.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) f.frequency.linearRampToValueAtTime(f1, t + dur);
    var g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + Math.min(0.006, dur * 0.3)); g.gain.linearRampToValueAtTime(0, t + dur);
    var p = pannerNode(pan);
    s.connect(f); f.connect(g); g.connect(p);
    done([s, f, g, p], cleanMs || (dur + 0.25) * 1000);
  }
  /* train of gated clicks on one filtered noise source (used for ratchet sings, rattles, chain skips) */
  function train(t, dur, n, kind, f0, f1, q, gain, pan) {
    if (!alive || !room(4)) return;
    var s = ac.createBufferSource(); s.buffer = noiseBuf('white', 1.2); s.start(t, rnd(0, 0.7), dur + 0.02); s.stop(t + dur + 0.03);
    var f = ac.createBiquadFilter(); f.type = kind; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.linearRampToValueAtTime(f1, t + dur);
    var g = ac.createGain(); g.gain.setValueAtTime(0, t);
    var step = dur / n;
    for (var i = 0; i < n; i++) {
      var ti = t + i * step;
      g.gain.setValueAtTime(0, ti); g.gain.linearRampToValueAtTime(gain * rnd(0.6, 1), ti + 0.002); g.gain.linearRampToValueAtTime(0, ti + step * 0.45);
    }
    var p = pannerNode(pan);
    s.connect(f); f.connect(g); g.connect(p);
    done([s, f, g, p], (dur + 0.25) * 1000);
  }
  /* short tone with a pitch glide */
  function blip(t, f0, f1, dur, type, gain, pan, cleanMs) {
    if (!alive || !room(3)) return;
    var o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.linearRampToValueAtTime(f1, t + dur);
    var g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gain, t + 0.004); g.gain.linearRampToValueAtTime(0, t + dur);
    var p = pannerNode(pan);
    o.connect(g); g.connect(p); o.start(t); o.stop(t + dur + 0.02);
    done([o, g, p], cleanMs || (dur + 0.25) * 1000);
  }

  /* ratchet tick (freewheel): pitch rises with speed */
  function tick(t, sp, amt) {
    var f = 1800 + 2600 * sp + rnd(-120, 120);
    if (Math.random() < 1 / 12) { blip(t, f * 1.5, f * 1.49, 0.07, 'sine', 0.022 * amt, rnd(-0.5, 0.5), 120); return; } // EE10
    chainFx(t, 0.012, 'bandpass', f, f * 0.9, 7, 0.05 * amt * rnd(0.7, 1.3), rnd(-0.6, 0.6), 45);
  }
  /* pedal stroke: crank thump, chain-ring click */
  function pedalClack(t, sp) {
    blip(t, 150, 90, 0.07, 'sine', 0.05 + 0.02 * sp, rnd(-0.4, 0.4), 120);
    chainFx(t + 0.004, 0.015, 'bandpass', 3200, 2400, 2, 0.03, rnd(-0.5, 0.5), 70);
    chainFx(t + 0.045, 0.02, 'bandpass', 2100, 1700, 3, 0.018, rnd(-0.5, 0.5), 80);
  }
  /* leaf / branch whip past the rider */
  function swish(t, sp) { chainFx(t, 0.22, 'bandpass', 3200, 700, 1.6, 0.012 + 0.03 * sp, rnd(-0.8, 0.8), 300); }

  /* easter eggs */
  function eggBell(t) { blip(t, 2750, 2740, 1.3, 'sine', 0.04, 0.1, 1500); blip(t, 5520, 5480, 0.7, 'sine', 0.01, 0.1, 1000); blip(t + 0.14, 2760, 2748, 1.1, 'sine', 0.025, 0.1, 1400); }
  function eggRoot(t) {
    blip(t, 95, 60, 0.14, 'sine', 0.2, rnd(-0.3, 0.3), 300);
    chainFx(t, 0.1, 'lowpass', 520, 260, 0.8, 0.09, rnd(-0.3, 0.3));
    train(t + 0.03, 0.12, 5, 'bandpass', 2200, 3000, 3, 0.05, rnd(-0.5, 0.5));
  }
  function eggBranch(t, sp) {
    var p = rnd(-0.5, 0.5);
    chainFx(t, 0.03, 'highpass', 1400, 1400, 0.7, 0.25, p, 150);
    blip(t, 190, 90, 0.08, 'sine', 0.12, p, 300);
    chainFx(t + 0.05, 0.02, 'bandpass', 2400, 2400, 3, 0.12, p, 150);
    swish(t + 0.12, Math.max(sp, 0.4));
  }
  function eggFrog(t) {
    var p = rnd(-0.5, 0.5);
    chainFx(t, 0.12, 'bandpass', 420, 380, 2, 0.1, p);
    blip(t + 0.02, 620, 240, 0.07, 'sine', 0.05, p, 200);
    blip(t + 0.14, 170, 150, 0.09, 'sine', 0.035, p, 200);
    blip(t + 0.24, 180, 140, 0.07, 'sine', 0.03, p, 200);
  }
  function eggBottle(t, k) { train(t, 0.25, 8, 'highpass', 3400, 5200, 1.2, 0.07 * k, rnd(-0.4, 0.4)); }
  function eggChainSkip(t) {
    train(t, 0.25, 9, 'bandpass', 3200, 1800, 6, 0.09, rnd(-0.5, 0.5));
    chainFx(t + 0.26, 0.1, 'bandpass', 900, 700, 1, 0.05, rnd(-0.5, 0.5));
    blip(t + 0.05, 700, 500, 0.05, 'triangle', 0.012, rnd(-0.5, 0.5));
  }
  function eggSqueal(t) {
    for (var j = 0; j < 2; j++) {
      var p = rnd(-0.4, 0.4), tj = t + j * 0.32;
      blip(tj, 2900, 3300, 0.28, 'sawtooth', 0.011, p, 500);
      blip(tj, 3100, 3050, 0.28, 'triangle', 0.012, p, 500);
    }
  }
  function eggGear(t) {
    var p = rnd(-0.3, 0.3);
    chainFx(t, 0.02, 'bandpass', 3900, 3800, 14, 0.12, p, 100);
    chainFx(t + 0.07, 0.02, 'bandpass', 3300, 3200, 14, 0.1, p, 100);
    chainFx(t, 0.09, 'bandpass', 1400, 1500, 4, 0.02, p, 150);
  }
  function eggBigAir(t) { chainFx(t, 0.6, 'bandpass', 900, 4000, 1.2, 0.06, 0, 800); blip(t + 0.5, 260, 520, 0.2, 'sine', 0.03, 0, 400); }

  function fireEgg(i, t, sp) {
    if (i === 0) eggBell(t);
    else if (i === 1) eggRoot(t);
    else if (i === 2) eggBranch(t, sp);
    else if (i === 3) eggFrog(t);
    else if (i === 4) eggBottle(t, 0.9);
    else if (i === 5) eggChainSkip(t);
    else eggSqueal(t);
  }

  Loco.mods['overgrowth'] = {
    cam: { bob: 0.9, roll: 1, shake: 1.0 },

    start: function (ctx, outNode) {
      ac = ctx; out = outNode; alive = true; live = 0; srcs = []; nb = {};
      phR = phP = phA = 0; prevSp = 0; brakeAmt = 0; lastAir = 0; gearIdx = 0; lastShift = 0;
      for (var i = 0; i < 7; i++) eg[i] = rnd(EGG[i][0], EGG[i][1]);

      verb = ac.createGain(); verb.gain.value = 0.22;
      var conv = ac.createConvolver(); conv.buffer = impulse(1.8, 3); verb.connect(conv); conv.connect(out);

      // 1. tyre roll and mud squelch
      N.tyreSrc = loopSrc('brown', 3); N.tyreBp = filt('bandpass', 500, 0.8); N.tyreG = gainNode(0);
      N.tyreSrc.connect(N.tyreBp); N.tyreBp.connect(N.tyreG); N.tyreG.connect(out);
      N.sqSrc = loopSrc('pink', 2); N.sqBp = filt('bandpass', 520, 2.2); N.sqG = gainNode(0);
      N.lfo = ac.createOscillator(); N.lfo.frequency.value = 5; N.lfoG = gainNode(0);
      N.lfo.connect(N.lfoG); N.lfoG.connect(N.sqG.gain); N.lfo.start(0); srcs.push(N.lfo);
      N.sqSrc.connect(N.sqBp); N.sqBp.connect(N.sqG); N.sqG.connect(out);
      // 2. drivetrain: chain whirr, wheel spin-down in the air
      N.chSrc = loopSrc('pink', 2); N.chBp = filt('bandpass', 2000, 4); N.chG = gainNode(0);
      N.whBp = filt('bandpass', 1100, 9); N.whG = gainNode(0);
      N.chSrc.connect(N.chBp); N.chBp.connect(N.chG); N.chG.connect(out);
      N.chSrc.connect(N.whBp); N.whBp.connect(N.whG); N.whG.connect(out);
      // 3. fork hiss and leaf rush
      N.hsSrc = loopSrc('white', 2); N.hsHp = filt('highpass', 3000, 0.7); N.hsG = gainNode(0);
      N.hsSrc.connect(N.hsHp); N.hsHp.connect(N.hsG); N.hsG.connect(out);
      // 4. carve scrape (turn-driven, panned)
      N.cvSrc = loopSrc('pink', 2); N.cvBp = filt('bandpass', 1000, 2.5); N.cvG = gainNode(0); N.cvP = ac.createStereoPanner();
      N.cvSrc.connect(N.cvBp); N.cvBp.connect(N.cvG); N.cvG.connect(N.cvP); N.cvP.connect(out);
      // 5. disc brake squeal (vibrato osc)
      N.sq = ac.createOscillator(); N.sq.type = 'triangle'; N.sq.frequency.value = 2600;
      N.sqL = ac.createOscillator(); N.sqL.frequency.value = 13; N.sqLG = gainNode(40);
      N.sqL.connect(N.sqLG); N.sqLG.connect(N.sq.frequency);
      N.bkG = gainNode(0); N.sq.connect(N.bkG); N.bkG.connect(out);
      N.sq.start(0); N.sqL.start(0); srcs.push(N.sq, N.sqL);
      live = 27; // continuous nodes created above, approximate
    },

    update: function (st) {
      if (!alive) return;
      var t = ac.currentTime, dt = st.dt > 0 ? st.dt : 1 / 60;
      var sp = clamp(st.sp, 0, 1), c = clamp(st.c, 0, 1), tu = Math.abs(st.turn || 0), air = st.air || 0;

      // continuous layers
      N.tyreG.gain.setTargetAtTime(c * (0.01 + 0.05 * sp), t, 0.1);
      N.tyreBp.frequency.setTargetAtTime(380 + 900 * sp, t, 0.12);
      N.sqG.gain.setTargetAtTime(c * sp * 0.035, t, 0.08);
      N.lfoG.gain.setTargetAtTime(c * sp * 0.03, t, 0.08);
      N.lfo.frequency.setTargetAtTime(3.5 + 10 * sp, t, 0.12);
      N.chG.gain.setTargetAtTime(c * (0.003 + 0.02 * sp), t, 0.1);
      N.chBp.frequency.setTargetAtTime(1800 + 1800 * sp, t, 0.12);
      N.whG.gain.setTargetAtTime((1 - c) * Math.min(1, air) * sp * 0.03, t, 0.1);
      N.whBp.frequency.setTargetAtTime(900 + 600 * sp, t, 0.1);
      N.hsG.gain.setTargetAtTime(0.0005 + 0.009 * sp * sp, t, 0.12);
      N.hsHp.frequency.setTargetAtTime(2800 + 1400 * (1 - c), t, 0.2);
      N.cvG.gain.setTargetAtTime(c * sp * tu * tu * 0.05, t, 0.08);
      N.cvBp.frequency.setTargetAtTime(900 + 900 * tu, t, 0.1);
      N.cvP.pan.setTargetAtTime(clamp(st.turn || 0, -1, 1) * 0.5, t, 0.1);

      // brake: strong deceleration while in contact
      var dsp = (sp - prevSp) / dt; prevSp = sp;
      var brk = (dsp < -0.35 && c > 0.5) ? 1 : 0;
      brakeAmt += (brk - brakeAmt) * Math.min(1, dt * 6);
      N.bkG.gain.setTargetAtTime(brakeAmt * c * (0.008 + 0.012 * sp), t, 0.05);
      N.sq.frequency.setTargetAtTime(2500 + 700 * sp, t, 0.08);

      // freewheel ratchet (coasting fast) and pedalling (slow)
      var coast = smooth(0.40, 0.58, sp);
      var pedal = c * (1 - coast) * (sp > 0.04 ? 1 : 0);
      var ratchet = c * coast;
      if (ratchet > 0.05) { phR += dt * (10 + 64 * sp); while (phR >= 1) { phR -= 1; tick(t, sp, ratchet); } } else phR = 0;
      if (pedal > 0.05) { phP += dt * (0.8 + 1.6 * sp); if (phP >= 1) { phP -= 1; pedalClack(t, sp); } } else phP = 0;

      // leaves and branches whipping past
      if (c > 0.2 && sp > 0.1) { phA += dt * (0.3 + 1.4 * sp); while (phA >= 1) { phA -= 1; swish(t, sp); } } else phA = 0;

      // EE1 gear shift when the speed band changes
      var g = sp < 0.25 ? 0 : sp < 0.5 ? 1 : sp < 0.75 ? 2 : 3;
      lastShift += dt;
      if (g !== gearIdx && lastShift > 1.5 && c > 0.3) { gearIdx = g; lastShift = 0; eggGear(t); }

      // random easter eggs, countdown runs only in contact
      cond[0] = sp > 0.08; cond[1] = sp > 0.3; cond[2] = sp > 0.35; cond[3] = sp > 0.04 && sp < 0.3;
      cond[4] = sp > 0.2; cond[5] = sp > 0.18 && sp < 0.45 && pedal > 0.5; cond[6] = sp > 0.6 && tu > 0.5 && c > 0.5;
      for (var i = 0; i < 7; i++) {
        if (c > 0.3) eg[i] -= dt * c;
        if (eg[i] <= 0) {
          if (cond[i]) { fireEgg(i, t, sp); eg[i] = rnd(EGG[i][0], EGG[i][1]); }
          else eg[i] = 0.5;
        }
      }
      if (air > 0) lastAir = air;
    },

    jump: function () {
      if (!alive) return;
      var t = ac.currentTime;
      blip(t, 210, 480, 0.14, 'sine', 0.05, 0, 400);                       // fork extends
      chainFx(t, 0.25, 'highpass', 2500, 5200, 0.7, 0.035, 0, 400);        // fork rush
      train(t + 0.02, 0.32, 10, 'bandpass', 1800, 4300, 9, 0.08, 0);       // ratchet sings up
      lastAir = 0;
    },

    land: function (st, impact) {
      if (!alive) return;
      var t = ac.currentTime, im = clamp(impact == null ? 0.5 : impact, 0, 1), k = 0.35 + 0.65 * im, p = rnd(-0.3, 0.3);
      chainFx(t, 0.2, 'lowpass', 1100, 350, 0.9, 0.16 * k, p);             // mud splat
      blip(t, 120, 55, 0.18, 'sine', 0.14 * k, p, 350);
      blip(t, 80, 40, 0.25, 'sine', 0.24 * k, p * 0.5, 400);               // suspension compresses
      chainFx(t + 0.01, 0.08, 'bandpass', 700, 300, 3, 0.06 * k, p, 200);  // fork squish
      eggBottle(t + 0.06, k * 0.6);                                        // bottle rattle
      if (lastAir > 0.8) eggBigAir(t + 0.02);                              // EE9 big-air whoosh
      lastAir = 0;
    },

    stop: function () {
      alive = false;
      for (var i = 0; i < srcs.length; i++) { try { srcs[i].stop(0); } catch (e) {} }
      srcs = [];
    }
  };
})();
