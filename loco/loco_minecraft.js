/* Minecart locomotion: rail-joint clacks at a rate proportional to speed, iron roar, wooden rattle,
   axle squeal on turns, air wind on jumps. Web Audio only. */
(function () {
  var ac = null, out = null, U = null, rev = null, revG = null, noiseBuf = null;
  var loops = [], phase = 0, idx = 0, prevSp = 0, cdZing = 0;
  var roar, rumble, rattle, scrape, wind, squealN, squealP, sqG, hum, humG, hf, whir, whG;
  var eg = { clunk: 0, switchEv: 0, squeak: 0, bat: 0, bell: 0, creak: 0 };
  var mod = { cam: { bob: 0.8, roll: 0.3, shake: 0.6 } };

  function rnd(a, b) { return a + Math.random() * (b - a); }
  function disc(n) { try { n.disconnect(); } catch (e) {} }

  /* one-shot sine/triangle with envelope; pan (optional) routes through a StereoPanner; wet sends to the cave reverb */
  function tone(t, dur, type, f0, f1, peak, att, pan, wet) {
    var o = ac.createOscillator(), g = ac.createGain(), p = null;
    o.type = type; o.frequency.setValueAtTime(f0, t);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    o.connect(g);
    if (pan !== undefined) { p = ac.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(out); }
    else g.connect(out);
    if (wet && rev) g.connect(rev);
    U.env(g, t, att || 0.002, dur, peak);
    o.start(t); o.stop(t + (att || 0.002) + dur + 0.05);
    o.onended = function () { disc(o); disc(g); if (p) disc(p); };
  }

  /* one-shot filtered noise burst; f1 (optional) sweeps the filter */
  function burst(t, dur, type, f0, f1, q, peak, att, pan) {
    var s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), p = null;
    s.buffer = noiseBuf; f.type = type; f.frequency.setValueAtTime(f0, t); f.Q.value = q;
    if (f1) f.frequency.linearRampToValueAtTime(f1, t + dur);
    s.connect(f); f.connect(g);
    if (pan !== undefined) { p = ac.createStereoPanner(); p.pan.value = pan; g.connect(p); p.connect(out); }
    else g.connect(out);
    U.env(g, t, att || 0.001, dur, peak);
    s.start(t, rnd(0, 0.5), dur + 0.1); s.stop(t + dur + 0.15);
    s.onended = function () { disc(s); disc(f); disc(g); if (p) disc(p); };
  }

  /* one rail-joint clack: par 0 = front axle (bright), 1 = rear axle (dark, with thunk). egg = wrong-note variant */
  function clack(t, par, lvl, egg) {
    var f = par ? 1500 : 2300; if (egg) f *= 0.55;
    var pan = par ? -0.25 : 0.25;
    burst(t, 0.04, 'bandpass', f, 0, 5, lvl, 0.001, pan);
    tone(t, 0.09, 'sine', par ? 170 : 230, par ? 95 : 140, lvl * 0.6, 0.001, pan);
  }

  /* continuous noise layer: loop -> filter -> gain -> dst */
  function cont(kind, ftype, f, q, dst) {
    var s = U.loopNoise(ac, kind, 3), fl = ac.createBiquadFilter(), g = ac.createGain();
    fl.type = ftype; fl.frequency.value = f; fl.Q.value = q; g.gain.value = 0;
    s.connect(fl); fl.connect(g); g.connect(dst || out);
    loops.push(s, fl, g);
    return { f: fl, g: g };
  }

  mod.start = function (ctx, o, util) {
    ac = ctx; out = o; U = util;
    noiseBuf = U.noise(ac, 'white', 1);
    rev = U.reverb(ac, 2.4, 3); revG = ac.createGain(); revG.gain.value = 0.6;
    rev.connect(revG); revG.connect(out); loops.push(rev, revG);

    roar = cont('pink', 'lowpass', 600, 0.7);            /* iron wheel rolling roar */
    rumble = cont('brown', 'lowpass', 140, 0.8);         /* heavy low rumble of the cart */
    rattle = cont('white', 'bandpass', 1400, 2.5);       /* wooden body rattle, rectified by joint rate */
    scrape = cont('white', 'highpass', 1100, 0.7);       /* flange scrape on curves */
    wind = cont('pink', 'highpass', 700, 0.5);           /* air rush when airborne */

    squealP = ac.createStereoPanner(); squealP.connect(out); loops.push(squealP);
    squealN = cont('white', 'bandpass', 2300, 9, squealP);   /* axle squeal noise */
    sqG = ac.createGain(); sqG.gain.value = 0;
    var sqo = ac.createOscillator(); sqo.type = 'triangle'; sqo.frequency.value = 2200;
    sqo.connect(sqG); sqG.connect(squealP); sqo.start(); loops.push(sqo, sqG);

    hum = ac.createOscillator(); hum.type = 'sawtooth'; hum.frequency.value = 48;
    hf = ac.createBiquadFilter(); hf.type = 'lowpass'; hf.frequency.value = 260;
    humG = ac.createGain(); humG.gain.value = 0;
    hum.connect(hf); hf.connect(humG); humG.connect(out); hum.start(); loops.push(hum, hf, humG);

    whir = ac.createOscillator(); whir.type = 'sine'; whir.frequency.value = 450;
    whG = ac.createGain(); whG.gain.value = 0;
    whir.connect(whG); whG.connect(out); whir.start(); loops.push(whir, whG);

    /* first event countdowns (seconds of riding) */
    eg.clunk = rnd(15, 60); eg.switchEv = rnd(40, 90); eg.squeak = rnd(6, 14);
    eg.bat = rnd(25, 70); eg.bell = rnd(60, 120); eg.creak = rnd(45, 100);
    phase = 0; idx = 0; prevSp = 0; cdZing = 0;
  };

  /* ---- easter eggs (each one its own sound) ---- */
  function eggClunk(t) {          /* loose-rail clunk: heavy thud + ringing loose plate */
    tone(t, 0.28, 'sine', 95, 60, 0.2, 0.002);
    burst(t, 0.12, 'lowpass', 400, 0, 0.7, 0.16, 0.001);
    tone(t + 0.01, 0.5, 'sine', 880, 840, 0.03, 0.003, rnd(-0.3, 0.3));
  }
  function eggSwitch(t) {         /* rail-switch click-clack: two sharp clicks + lever throw */
    burst(t, 0.02, 'bandpass', 3300, 0, 6, 0.16, 0.001, 0.3);
    burst(t + 0.12, 0.025, 'bandpass', 2500, 0, 6, 0.18, 0.001, 0.3);
    tone(t, 0.2, 'sine', 420, 240, 0.06, 0.01, 0.3);
  }
  function eggSqueak(t, p) {      /* squeaky wheel: two-step triangle squeal on a hard turn */
    tone(t, 0.22, 'triangle', 2100, 2650, 0.045, 0.02, p);
    tone(t + 0.2, 0.15, 'triangle', 2650, 2250, 0.04, 0.02, p);
  }
  function eggZing(t) {           /* powered-rail boost zing while slowing */
    tone(t, 0.14, 'sine', 500, 2600, 0.05, 0.002, rnd(-0.2, 0.2));
    tone(t, 0.22, 'triangle', 1000, 3900, 0.02, 0.003, 0, true);
  }
  function eggBat(t) {            /* distant bat squeak echoing through the cave */
    var p = rnd(-0.8, 0.8);
    tone(t, 0.09, 'sine', 3800, 5200, 0.035, 0.004, p, true);
    tone(t + 0.13, 0.08, 'sine', 4300, 5800, 0.025, 0.004, p, true);
    tone(t + 0.25, 0.07, 'sine', 3600, 4900, 0.02, 0.004, p * 0.5, true);
  }
  function eggBell(t) {           /* bell pickup chime: inharmonic partials, long tail */
    var p = rnd(-0.3, 0.3), F = [1320, 1980, 2640, 3520], A = [0.05, 0.02, 0.015, 0.008], i;
    for (i = 0; i < F.length; i++) tone(t, 1.6, 'sine', F[i], F[i] * 0.998, A[i], 0.002, p, true);
  }
  function eggCreak(t) {          /* rare wooden plank creak: slow bandpass sweep down */
    burst(t, 0.4, 'bandpass', 340, 200, 12, 0.09, 0.15, rnd(-0.5, 0.5));
  }

  mod.update = function (st) {
    var sp = st.sp, c = st.c, air = st.air, t = ac.currentTime, A = Math.min(1, air), i;
    var turnAbs = Math.abs(st.turn);

    roar.f.frequency.setTargetAtTime(260 + 1100 * sp, t, 0.1);
    roar.g.gain.setTargetAtTime(0.07 * sp * c + 0.02 * sp * A, t, 0.1);
    rumble.g.gain.setTargetAtTime(0.08 * sp * c, t, 0.1);
    rattle.g.gain.setTargetAtTime(0.035 * sp * c * (0.25 + 0.75 * Math.abs(Math.sin(st.t * Math.PI * 14 * sp))), t, 0.03);
    scrape.g.gain.setTargetAtTime(0.05 * turnAbs * sp * c, t, 0.1);
    wind.g.gain.setTargetAtTime(0.12 * A * (0.35 + 0.65 * sp), t, 0.15);
    whir.frequency.setTargetAtTime(450 + 700 * A, t, 0.15);
    whG.gain.setTargetAtTime(0.025 * A * (0.3 + 0.7 * sp), t, 0.15);
    hum.frequency.setTargetAtTime(40 + 50 * sp, t, 0.1);
    humG.gain.setTargetAtTime(0.03 * sp * c, t, 0.1);

    /* axle squeal on turns */
    var I = Math.max(0, turnAbs - 0.15) / 0.85 * sp * c;
    squealN.g.gain.setTargetAtTime(0.05 * I, t, 0.08);
    sqG.gain.setTargetAtTime(0.035 * I, t, 0.08);
    squealP.pan.setTargetAtTime(st.turn * 0.7, t, 0.1);

    /* rail joints: rate exactly proportional to speed (14 joints/s at full speed) */
    if (c > 0.5 && sp > 0.02) {
      phase += 14 * sp * st.dt;
      if (phase >= 1) {
        phase -= Math.floor(phase);
        idx++;
        var lvl = 0.13 * (0.3 + 0.7 * sp) * (0.85 + 0.3 * Math.random());
        clack(t, idx & 1, lvl, Math.random() < 1 / 12);   /* 1 in 12 joints plays the wrong-note variant */
      }
    }

    /* easter egg countdowns */
    var riding = (c > 0.5 && sp > 0.05) ? st.dt : 0;
    eg.clunk -= riding; eg.switchEv -= riding; eg.bat -= riding; eg.bell -= riding; eg.creak -= riding;
    if (eg.clunk <= 0) { eg.clunk = rnd(15, 60); eggClunk(t); }
    if (eg.switchEv <= 0) { eg.switchEv = rnd(40, 90); eggSwitch(t); }
    if (eg.bat <= 0) { eg.bat = rnd(25, 70); eggBat(t); }
    if (eg.bell <= 0) { eg.bell = rnd(60, 120); eggBell(t); }
    if (eg.creak <= 0) { eg.creak = rnd(45, 100); eggCreak(t); }
    if (c > 0.5 && turnAbs > 0.3 && sp > 0.1) eg.squeak -= st.dt;
    if (eg.squeak <= 0) { eg.squeak = rnd(6, 14); eggSqueak(t, st.turn * 0.7); }

    /* powered-rail zing: fires when the cart crosses 0.45 speed while slowing, 4 s cooldown */
    if (cdZing > 0) cdZing -= st.dt;
    else if (prevSp > 0.45 && sp <= 0.45 && c > 0.5) { cdZing = 4; eggZing(t); }
    prevSp = sp;
  };

  mod.jump = function (st) {    /* cart bounce + rattle */
    var t = ac.currentTime;
    tone(t, 0.3, 'sine', 130, 70, 0.12, 0.003, rnd(-0.2, 0.2));
    burst(t, 0.35, 'bandpass', 900, 0, 3, 0.08, 0.01, rnd(-0.3, 0.3));
    burst(t + 0.05, 0.05, 'bandpass', 2600, 0, 4, 0.04, 0.001);
  };

  mod.land = function (st, impact) {   /* heavy clang + wood thump, louder with impact */
    var t = ac.currentTime, m = Math.max(0, Math.min(1, impact || 0));
    tone(t, 0.8, 'sine', 220, 210, 0.16 * m + 0.02, 0.002);
    tone(t, 0.6, 'sine', 331, 325, 0.08 * m, 0.002);
    tone(t, 0.45, 'sine', 523, 515, 0.04 * m, 0.002);
    burst(t, 0.22, 'lowpass', 260, 0, 0.7, 0.25 * m + 0.05, 0.003);
    burst(t + 0.04, 0.25, 'bandpass', 1200, 0, 2.5, 0.08 * m, 0.002, rnd(-0.3, 0.3));
  };

  mod.stop = function () {
    for (var i = 0; i < loops.length; i++) {
      var n = loops[i];
      try { if (n.stop) n.stop(); } catch (e) {}
      disc(n);
    }
    loops = []; phase = 0; idx = 0; prevSp = 0; cdZing = 0;
  };

  Loco.mods['minecraft'] = mod;
})();
