/* Locomotion sound: retro ELECTRIC LIGHT-CYCLE on a neon grid highway.
   Continuous layers (5): turbine whine (stereo detuned saw/square through a resonant lowpass, 4 gears),
   grid hum (brown noise bandpass + 100 Hz mains-like triangle + grid ticks), neon air whoosh (pink noise highpass),
   sub engine throb (sine with AM pulse), carve/tyre scrape (white noise bandpass driven by turn).
   Eggs: GEAR shifts (LOW/CRUISE/HYPER/OVERDRIVE, chk relay + pitch drop), wrong-note grid tick (1 in 12),
   boot POST beeps, arc zap, trail-wall near-miss zing, power-surge riser, tape-stop warble blip, vocoder 'ready' ping after long airtime.
   Jump = gravity-lift whine + cling latch; land = sub boom + tyre chirp. */
(function () {
  var EV_CAP = 16;                       // live-node budget for random/one-shot events (continuous layers use ~30)
  var GEARS = ['LOW', 'CRUISE', 'HYPER', 'OVERDRIVE']; // gear names, index = shift gear
  var ac = null, S = null, N = {};

  function rnd(a, b) { return a + Math.random() * (b - a); }
  function clamp(x, a, b) { return x < a ? a : (x > b ? b : x); }
  function sm(p, v, tc) { p.setTargetAtTime(v, ac.currentTime, tc); }
  function liveN() { var t = ac.currentTime, n = 0, keep = []; for (var i = 0; i < S.ends.length; i++) { if (S.ends[i].e > t) { keep.push(S.ends[i]); n += S.ends[i].n; } } S.ends = keep; return n; }
  function room(n) { return !S.dead && liveN() + n <= EV_CAP; }
  function reg(n, dur) { S.ends.push({ n: n, e: ac.currentTime + dur }); }
  function done(list, ms) { setTimeout(function () { for (var i = 0; i < list.length; i++) { try { list[i].disconnect(); } catch (e) {} } }, ms); }

  /* one-shot oscillator with pitch glide, click-free envelope, optional stereo pan */
  function tone(type, f0, f1, t0, dur, peak, dest, pan, atk) {
    var o = ac.createOscillator(), g = ac.createGain(), last = g, p = null;
    o.type = type; o.frequency.setValueAtTime(f0, t0);
    if (f1 > 0 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
    g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(peak, t0 + (atk || 0.004)); g.gain.linearRampToValueAtTime(0, t0 + dur);
    o.connect(g);
    if (pan !== undefined) { p = ac.createStereoPanner(); p.pan.value = clamp(pan, -1, 1); g.connect(p); last = p; }
    last.connect(dest); o.start(t0); o.stop(t0 + dur + 0.02);
    reg(p ? 3 : 2, dur + 0.05); done(p ? [o, g, p] : [o, g], (dur + 0.3) * 1000);
  }

  /* one-shot filtered noise burst (shared white buffer) */
  function nburst(type, f0, f1, q, t0, dur, peak, dest, pan, atk) {
    var s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), last = g, p = null;
    s.buffer = U_NOISE(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t0);
    if (f1 > 0 && f1 !== f0) f.frequency.exponentialRampToValueAtTime(f1, t0 + dur);
    g.gain.setValueAtTime(0, t0); g.gain.linearRampToValueAtTime(peak, t0 + (atk || 0.004)); g.gain.linearRampToValueAtTime(0, t0 + dur);
    s.connect(f); f.connect(g);
    if (pan !== undefined) { p = ac.createStereoPanner(); p.pan.value = clamp(pan, -1, 1); g.connect(p); last = p; }
    last.connect(dest); s.start(t0, Math.random() * 0.5, dur + 0.02);
    reg(p ? 4 : 3, dur + 0.05); done(p ? [s, f, g, p] : [s, f, g], (dur + 0.3) * 1000);
  }
  var NOISE_BUF = null;
  function U_NOISE() { return NOISE_BUF || (NOISE_BUF = S.U.noise(ac, 'white', 3)); }

  /* gear shift: chk relay = bandpassed click + 1.2-1.8 kHz square tick; pitch drop is handled in update() */
  function gearShift(up, g) {
    var t = ac.currentTime + 0.005, pan = rnd(-0.3, 0.3);
    nburst('bandpass', 2600, 0, 4, t, 0.014, up ? 0.10 : 0.07, S.sum, pan);
    tone('square', up ? 1800 : 1200, up ? 1500 : 1000, t, 0.022, 0.035, S.sum, pan);
    if (up && g === 3) {
      // EGG OVERDRIVE (gear 4): rising saw sweep then a second chk, announces top gear
      tone('sawtooth', 300, 1400, t + 0.03, 0.22, 0.03, S.sum, 0);
      nburst('bandpass', 2600, 0, 4, t + 0.2, 0.014, 0.09, S.sum, -pan);
    }
  }

  /* EGG boot: retro-computer POST beep sequence */
  function boot() {
    if (!room(10)) return;
    var t = ac.currentTime + 0.05, fs = [880, 1040, 1320, 1760];
    for (var i = 0; i < 4; i++) tone('square', fs[i], 0, t + i * 0.13, 0.045, 0.035, S.sum);
    tone('square', 1760, 0, t + 0.56, 0.22, 0.03, S.sum);
  }

  /* EGG arc zap: power arc crackle with a falling square/saw buzz and chatter */
  function arc() {
    if (!room(13)) return;
    var t = ac.currentTime + 0.01, pan = rnd(-0.5, 0.5);
    tone('sawtooth', 2200, 280, t, 0.09, 0.05, S.sum, pan);
    nburst('highpass', 3500, 0, 1, t, 0.11, 0.08, S.sum, pan);
    nburst('highpass', 4200, 0, 1, t + 0.04, 0.012, 0.07, S.sum, -pan);
    nburst('highpass', 3000, 0, 1, t + 0.07, 0.012, 0.05, S.sum, pan);
  }

  /* EGG trail-wall near-miss zing: two inharmonic partials gliding down, panned to the side the wall passed */
  function zing(turn) {
    if (!room(6)) return;
    var t = ac.currentTime + 0.005, p = turn > 0 ? -0.7 : 0.7;
    tone('sine', 3000, 2400, t, 0.35, 0.05, S.sum, p);
    tone('sine', 4550, 3600, t, 0.2, 0.02, S.sum, p);
  }

  /* EGG power-surge riser: 1.6 s bandpass noise sweep + rising saw whine, then a sub thump at the top */
  function surge() {
    if (!room(8)) return;
    var t = ac.currentTime + 0.01, d = 1.6;
    nburst('bandpass', 300, 6000, 2, t, d, 0.07, S.sum, 0, d * 0.9);
    tone('sawtooth', 160, 720, t, d, 0.02, S.sum, undefined, d * 0.9);
    tone('sine', 52, 30, t + d, 0.4, 0.12, S.sum);
  }

  /* EGG tape-stop warble blip: sagging pitch with wobble when bailing out of speed */
  function tape() {
    if (!room(4)) return;
    var t = ac.currentTime + 0.01, o = ac.createOscillator(), g = ac.createGain(), lf = ac.createOscillator(), lg = ac.createGain();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(700, t); o.frequency.exponentialRampToValueAtTime(45, t + 0.8);
    lf.type = 'sine'; lf.frequency.value = 7; lg.gain.value = 40; lf.connect(lg); lg.connect(o.detune);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.03, t + 0.01); g.gain.linearRampToValueAtTime(0, t + 0.85);
    o.connect(g); g.connect(S.sum); o.start(t); lf.start(t); o.stop(t + 0.9); lf.stop(t + 0.9);
    reg(4, 0.95); done([o, g, lf, lg], 1200);
  }

  /* EGG vocoder 'ready' ping: sawtooth carrier gated into three formant bandpasses, three syllables */
  function ready() {
    if (!room(8)) return;
    var t = ac.currentTime + 0.02, car = ac.createOscillator(), cg = ac.createGain(), F = [700, 1200, 2600], nodes = [car, cg];
    car.type = 'sawtooth'; car.frequency.setValueAtTime(150, t); car.frequency.linearRampToValueAtTime(128, t + 0.5);
    cg.gain.value = 0; car.connect(cg);
    for (var i = 0; i < 3; i++) {
      var bp = ac.createBiquadFilter(), fg = ac.createGain();
      bp.type = 'bandpass'; bp.frequency.value = F[i]; bp.Q.value = 9; fg.gain.value = 0.6;
      cg.connect(bp); bp.connect(fg); fg.connect(S.sum); nodes.push(bp, fg);
    }
    [0, 0.16, 0.34].forEach(function (s, i) {
      var a = t + s, d = i === 2 ? 0.26 : 0.14;
      cg.gain.setValueAtTime(0, a); cg.gain.linearRampToValueAtTime(0.09 * (i === 1 ? 0.7 : 1), a + 0.02); cg.gain.linearRampToValueAtTime(0, a + d);
    });
    car.start(t); car.stop(t + 0.7);
    reg(8, 0.8); done(nodes, 1000);
  }

  /* grid tick: sine thump + square click, randomised pan and level. 1 in 12 is a WRONG NOTE (tritone, bent). */
  function tick(sp) {
    if (!room(6)) return;
    S.tk++;
    var wrong = Math.random() < 1 / 12, t = ac.currentTime + 0.005, pan = (S.tk % 2 ? -1 : 1) * rnd(0.3, 0.6);
    var pk = (0.03 + 0.05 * sp) * rnd(0.7, 1.1);
    tone('sine', wrong ? 127 : rnd(78, 96), wrong ? 150 : 0, t, 0.08, pk, S.sum, pan, 0.004);
    tone('square', rnd(3500, 4100), 0, t, 0.006, pk * 0.4, S.sum, pan, 0.001);
    if (wrong) tone('triangle', 180, 90, t + 0.03, 0.12, 0.02, S.sum, -pan, 0.01);
  }

  Loco.mods['synthwave'] = {
    cam: { bob: 0.5, roll: 1.6, shake: 0.4 },

    start: function (ac_, out, U) {
      ac = ac_;
      var t = ac.currentTime;
      S = { U: U, ends: [], dead: false, gear: 0, drop: 0, tk: 0, phase: 0, prev: 0, hiT: -99, tapeT: -99, surgeT: -99, lastAir: 0,
            cdBoot: rnd(45, 110), cdArc: rnd(25, 70), cdZing: rnd(2.5, 5) };
      N = {};
      var sum = ac.createGain(); sum.gain.value = 1; sum.connect(out); S.sum = sum;
      var rv = U.reverb(ac, 1.8, 2.6), wet = ac.createGain(); wet.gain.value = 0.22;
      sum.connect(rv); rv.connect(wet); wet.connect(out);

      // 1) turbine whine: detuned saw + square through a resonant lowpass, stereo-spread with a slow pan shimmer
      N.wf = ac.createBiquadFilter(); N.wf.type = 'lowpass'; N.wf.frequency.value = 800; N.wf.Q.value = 9;
      N.wg = ac.createGain(); N.wg.gain.value = 0;
      N.oA = ac.createOscillator(); N.oA.type = 'sawtooth'; N.oA.frequency.value = 120;
      N.oB = ac.createOscillator(); N.oB.type = 'square'; N.oB.frequency.value = 120; N.oB.detune.value = 9;
      N.pl = ac.createStereoPanner(); N.pl.pan.value = -0.45;
      N.pr = ac.createStereoPanner(); N.pr.pan.value = 0.45;
      N.shim = ac.createOscillator(); N.shim.type = 'sine'; N.shim.frequency.value = 0.31;
      N.shimG = ac.createGain(); N.shimG.gain.value = 0.25;
      N.shimG2 = ac.createGain(); N.shimG2.gain.value = -0.25;
      N.shim.connect(N.shimG); N.shimG.connect(N.pl.pan); N.shim.connect(N.shimG2); N.shimG2.connect(N.pr.pan);
      N.oA.connect(N.wf); N.oB.connect(N.wf); N.wf.connect(N.wg); N.wg.connect(N.pl); N.wg.connect(N.pr);
      N.pl.connect(sum); N.pr.connect(sum);
      N.oA.start(t); N.oB.start(t); N.shim.start(t);

      // 2) grid hum under the tyres: brown-noise bandpass + 100 Hz triangle hum
      N.gn = U.loopNoise(ac, 'brown', 3);
      N.gbp = ac.createBiquadFilter(); N.gbp.type = 'bandpass'; N.gbp.frequency.value = 300; N.gbp.Q.value = 1.1;
      N.gg = ac.createGain(); N.gg.gain.value = 0;
      N.gn.connect(N.gbp); N.gbp.connect(N.gg); N.gg.connect(sum);
      N.hum = ac.createOscillator(); N.hum.type = 'triangle'; N.hum.frequency.value = 100;
      N.hg = ac.createGain(); N.hg.gain.value = 0;
      N.hum.connect(N.hg); N.hg.connect(sum); N.hum.start(t);

      // 3) neon air whoosh: pink-noise highpass, panned by turn, boosted while airborne
      N.an = U.loopNoise(ac, 'pink', 3);
      N.ahp = ac.createBiquadFilter(); N.ahp.type = 'highpass'; N.ahp.frequency.value = 900; N.ahp.Q.value = 0.7;
      N.ag = ac.createGain(); N.ag.gain.value = 0;
      N.ap = ac.createStereoPanner();
      N.an.connect(N.ahp); N.ahp.connect(N.ag); N.ag.connect(N.ap); N.ap.connect(sum);

      // 4) sub engine throb: sine with AM pulse (lfo into amp gain)
      N.sub = ac.createOscillator(); N.sub.type = 'sine'; N.sub.frequency.value = 36;
      N.amp = ac.createGain(); N.amp.gain.value = 0.7;
      N.lfo = ac.createOscillator(); N.lfo.type = 'sine'; N.lfo.frequency.value = 5;
      N.lfoG = ac.createGain(); N.lfoG.gain.value = 0.3;
      N.subG = ac.createGain(); N.subG.gain.value = 0;
      N.sub.connect(N.amp); N.amp.connect(N.subG); N.subG.connect(sum);
      N.lfo.connect(N.lfoG); N.lfoG.connect(N.amp.gain);
      N.sub.start(t); N.lfo.start(t);

      // 5) carve / tyre scrape: white-noise bandpass, level and pitch from turn rate, panned to the carve side
      N.cn = U.loopNoise(ac, 'white', 2);
      N.cbp = ac.createBiquadFilter(); N.cbp.type = 'bandpass'; N.cbp.frequency.value = 1500; N.cbp.Q.value = 5;
      N.cg = ac.createGain(); N.cg.gain.value = 0;
      N.cp = ac.createStereoPanner();
      N.cn.connect(N.cbp); N.cbp.connect(N.cg); N.cg.connect(N.cp); N.cp.connect(sum);
    },

    update: function (st) {
      if (!S || S.dead) return;
      var sp = st.sp, c = st.c, dt = st.dt, tu = Math.abs(st.turn), T = st.t;

      // gears 0..3 (LOW, CRUISE, HYPER, OVERDRIVE) with hysteresis so the shift does not chatter
      var g = S.gear;
      while (g < 3 && sp > (g + 1) * 0.25 + 0.02) g++;
      while (g > 0 && sp < g * 0.25 - 0.02) g--;
      if (g !== S.gear) { var up = g > S.gear; S.gear = g; if (up) S.drop = 0.2; gearShift(up, g); }
      if (S.drop > 0) S.drop -= dt;

      // turbine whine: pitch climbs within each gear, drops on shift, lean (turn) bends it
      var pos = clamp((sp - g * 0.25) / 0.25, 0, 1);
      var f = 90 * Math.pow(1.6, g) * (1 + 0.8 * pos) * (1 + 0.05 * st.turn);
      if (S.drop > 0) f *= 0.62;
      sm(N.oA.frequency, f, 0.05); sm(N.oB.frequency, f, 0.05);
      sm(N.wf.frequency, clamp(f * 3 + 300 * tu, 200, 7000), 0.1);
      sm(N.wg.gain, (0.01 + 0.035 * sp) * (0.3 + 0.7 * c), 0.1);

      // grid hum and tyres
      sm(N.gbp.frequency, 200 + 600 * sp, 0.1);
      sm(N.gg.gain, 0.05 * sp * c, 0.1);
      sm(N.hg.gain, 0.012 * sp * c, 0.1);

      // air whoosh (boost while airborne, pan follows turn)
      var airb = st.air > 0 ? 1 : 0;
      sm(N.ahp.frequency, 900 + 2200 * sp, 0.1);
      sm(N.ag.gain, 0.008 + 0.05 * sp * sp + 0.03 * airb * sp, 0.1);
      sm(N.ap.pan, clamp(st.turn * 0.6, -0.8, 0.8), 0.15);

      // sub throb
      sm(N.sub.frequency, 36 + 20 * sp, 0.1);
      sm(N.lfo.frequency, 5 + 12 * sp, 0.1);
      sm(N.subG.gain, 0.05 * sp * (0.25 + 0.75 * c), 0.1);

      // carve scrape
      sm(N.cbp.frequency, 1500 + 1000 * tu, 0.08);
      sm(N.cg.gain, 0.035 * Math.pow(tu, 1.5) * sp * c, 0.08);
      sm(N.cp.pan, clamp(st.turn * 0.8, -0.9, 0.9), 0.08);

      // rhythmic grid ticks: rate proportional to speed, only on contact
      if (c > 0.05 && sp > 0.02) {
        S.phase += dt * 14 * sp * c;
        if (S.phase >= 1) { S.phase -= 1; tick(sp); }
      }

      // random eggs, countdowns only run while in contact
      var k = dt * c;
      S.cdBoot -= k; if (S.cdBoot <= 0) { S.cdBoot = rnd(45, 110); boot(); }
      S.cdArc -= k; if (S.cdArc <= 0) { S.cdArc = rnd(25, 70); arc(); }
      if (tu > 0.7 && sp > 0.4 && c > 0.5) { S.cdZing -= dt; if (S.cdZing <= 0) { S.cdZing = rnd(2.5, 5); zing(st.turn); } }

      // state-triggered eggs
      if (sp >= 0.9 && S.prev < 0.9 && T - S.surgeT > 12) { S.surgeT = T; surge(); }
      if (sp > 0.6) S.hiT = T;
      if (sp < 0.12 && T - S.hiT < 2.5 && T - S.tapeT > 4 && c > 0.5) { S.tapeT = T; tape(); }
      S.prev = sp;
      if (st.air > 0) S.lastAir = st.air;
    },

    jump: function (st) {
      if (!S || S.dead) return;
      var t = ac.currentTime + 0.005;
      // gravity-lift whine (saw sweeping up) + cling latch click
      tone('sawtooth', 220, 1100, t, 0.36, 0.035, S.sum, undefined, 0.05);
      nburst('lowpass', 3000, 900, 3, t, 0.2, 0.03, S.sum, undefined, 0.01);
      tone('square', 2000, 1200, t + 0.01, 0.02, 0.03, S.sum);
    },

    land: function (st, impact) {
      if (!S || S.dead) return;
      var t = ac.currentTime + 0.005, im = clamp(impact, 0, 1);
      // sub boom + tyre chirp
      tone('sine', 62, 30, t, 0.32, 0.14 * (0.35 + 0.65 * im), S.sum, undefined, 0.01);
      nburst('bandpass', 1800, 3600, 6, t, 0.2, 0.06 * im + 0.01, S.sum, rnd(-0.3, 0.3), 0.02);
      // EGG vocoder 'ready' ping after a long airtime
      if (S.lastAir > 1.0) ready();
      S.lastAir = 0;
    },

    stop: function () {
      if (!S) return;
      S.dead = true;
      ['oA', 'oB', 'shim', 'hum', 'sub', 'lfo'].forEach(function (k) { try { N[k].stop(); } catch (e) {} });
      ['gn', 'an', 'cn'].forEach(function (k) { try { N[k].stop(); } catch (e) {} });
      try { S.sum.disconnect(); } catch (e) {}
      S = null; N = {};
    }
  };
})();
