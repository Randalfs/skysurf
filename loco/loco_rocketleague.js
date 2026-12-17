/* Rocket League car locomotion: a rocket-boosted stadium car driving on turf.
   Continuous: electric motor whine, tyre hum on turf, rocket roar with flicker, wind rush,
   airborne wheel whir, turn carve squeal. Rhythm: turf seam ticks and suspension thumps at speed-driven rates.
   Events: jump thruster + suspension, land squeal + chassis slam, flip whoosh after long airtime.
   Easter eggs (each its own sound): boost pickup ding, boost burst whoosh on speed spikes, horn beep-beep,
   wheel-lift clunk-clunk at 0.5 s airtime, gear-stage clack on speed thresholds, wrong-note seam ping (1 in 12),
   turf-tear grass spray on hard turns, ball-bump thud (+ 35% crowd swell), crowd-cheer micro-swell,
   turf crack rattle at top speed. */
(function () {
  var ac = null, OUT = null, UU = null, alive = false;
  var EVMAX = 20, live = 0;
  var nodes = [], osc = [];
  var motorO, motorO2, motorF, motorG, motorG2, tyreF, tyreG, tyreP, roarF, roarG, lfoG, windF, windG, whirO, whirG, carveF, carveG, carveP;
  var seamPh = 0, bumpPh = 0, dip = 0, stage = 0, spikeRef = 0, spikeT = 0, spikeCd = 0, prevAir = 0, lastAir = 0;
  var eggs = [];
  var TH = [0.35, 0.7];

  function rnd(a, b) { return a + Math.random() * (b - a); }
  function S(p, v, tc) { p.setTargetAtTime(v, ac.currentTime, tc || 0.08); }
  function later(sec, fn) { setTimeout(function () { if (alive) fn(); }, sec * 1000); }
  function room(n) { return live + n <= EVMAX; }

  /* one-shot voice bookkeeping: counts its nodes while playing, disconnects its tail afterwards */
  function ev(src, tail, n, t, dur, off) {
    live += n;
    try { src.start(t, off || 0); src.stop(t + dur); } catch (e) {}
    setTimeout(function () { live = Math.max(0, live - n); try { tail.disconnect(); } catch (e) {} }, (dur + 0.5) * 1000);
  }
  /* filtered noise burst with a swept bandpass */
  function sweep(kind, dur, f0, f1, q, peak, pan, atk) {
    if (!room(4)) return;
    var t = ac.currentTime + 0.01, s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), p = ac.createStereoPanner();
    s.buffer = UU.noise(ac, kind, 2); s.loop = true;
    f.type = 'bandpass'; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + (atk || 0.006)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    p.pan.value = pan || 0;
    s.connect(f); f.connect(g); g.connect(p); p.connect(OUT);
    ev(s, p, 4, t, dur, Math.random() * 1.5);
  }
  /* pitched sine/saw/triangle blip with a pitch sweep */
  function tone(type, f0, f1, dur, peak, pan) {
    if (!room(4)) return;
    var t = ac.currentTime + 0.01, o = ac.createOscillator(), lp = ac.createBiquadFilter(), g = ac.createGain(), p = ac.createStereoPanner();
    o.type = type; o.frequency.setValueAtTime(f0, t);
    if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    lp.type = 'lowpass'; lp.frequency.value = 3500; lp.Q.value = 0.5;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    p.pan.value = pan || 0;
    o.connect(lp); lp.connect(g); g.connect(p); p.connect(OUT);
    ev(o, p, 4, t, dur, 0);
  }

  /* ---- event sounds ---- */
  function clunk(pan) { tone('sine', 115, 46, 0.16, 0.3, pan); sweep('brown', 0.07, 260, 150, 0.8, 0.2, pan, 0.004); }
  function whoosh() { sweep('pink', 0.9, 450, 3200, 1.1, 0.13, rnd(-0.3, 0.3), 0.25); }
  function crowd() { sweep('pink', 2.6, 1100, 1700, 0.6, 0.06, rnd(-0.5, 0.5), 0.9); }
  function ding() { var p = rnd(-0.4, 0.4); tone('sine', 1320, 1320, 0.7, 0.09, p); tone('sine', 1980, 1980, 0.55, 0.035, p); later(0.9, crowd); }
  function horn() { var beep = function () { tone('sawtooth', 370, 370, 0.28, 0.03, 0); tone('sawtooth', 466, 466, 0.28, 0.03, 0); }; beep(); later(0.42, beep); }
  function ballBump() { tone('sine', 190, 55, 0.22, 0.3, rnd(-0.2, 0.2)); sweep('brown', 0.14, 420, 200, 0.7, 0.16, 0, 0.005); if (Math.random() < 0.35) later(0.25, crowd); }
  function grassSpray() { for (var i = 0; i < 3; i++) (function (k) { later(k * 0.07, function () { sweep('white', 0.12, 3800, 2600, 1.8, 0.05, rnd(-0.8, 0.8), 0.01); }); })(i); }
  function turfCrack() { sweep('white', 0.03, 4200, 2000, 4, 0.11, rnd(-0.5, 0.5), 0.003); tone('sine', 95, 38, 0.1, 0.2, 0); }
  function gearClack() { sweep('white', 0.06, 1800, 700, 1.4, 0.09, 0, 0.005); dip = 0.14; }
  function wheelLift() { clunk(-0.2); later(0.09, function () { clunk(0.2); }); }
  function flipWhoosh(imp) { sweep('white', 1.2, 280, 4200, 0.9, 0.12 + 0.05 * imp, 0, 0.35); tone('triangle', 200, 900, 1.1, 0.03, 0); }

  /* rhythm: turf seam tick, or the wrong-note variant 1 time in ~12 */
  function seam(sp) {
    var p = rnd(-0.6, 0.6);
    if (Math.random() < 1 / 12) { tone('triangle', 1250, 1520, 0.12, 0.05, p); return; }
    sweep('white', 0.025, 2600 + 600 * sp, 800, 2.5, 0.03 + 0.05 * sp, p, 0.003);
    tone('sine', rnd(80, 95), 48, 0.05, 0.05 * sp + 0.01, p);
  }
  /* suspension thump: body rocking over the turf */
  function bump(sp) { tone('sine', 62, 40, 0.16, 0.2 * sp + 0.02, rnd(-0.3, 0.3)); }

  var okC = function (st) { return st.c > 0.5; };
  var okGrass = function (st) { return st.sp > 0.45 && Math.abs(st.turn) > 0.5 && st.c > 0.5; };
  var okCrack = function (st) { return st.sp > 0.7 && st.c > 0.5; };

  function G(v) { var g = ac.createGain(); g.gain.value = v; nodes.push(g); return g; }
  function F(type, f, q) { var b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q || 1; nodes.push(b); return b; }
  function P(v) { var p = ac.createStereoPanner(); p.pan.value = v || 0; nodes.push(p); return p; }
  function O(type, f) { var o = ac.createOscillator(); o.type = type; o.frequency.value = f; nodes.push(o); osc.push(o); o.start(); return o; }
  function N(kind, secs) { var s = UU.loopNoise(ac, kind, secs || 3); nodes.push(s); osc.push(s); return s; }

  Loco.mods['rocketleague'] = {
    cam: { bob: 0.5, roll: 1.6, shake: 0.8 },

    start: function (a, out, U) {
      ac = a; OUT = out; UU = U; alive = true; live = 0; dip = 0; stage = 0;
      seamPh = 0; bumpPh = 0; spikeRef = 0; spikeT = 0; spikeCd = 0; prevAir = 0; lastAir = 0;
      nodes = []; osc = [];

      /* motor whine: two oscillators through a lowpass, pitch rises with speed */
      motorO = O('sawtooth', 130); motorO2 = O('triangle', 260);
      motorF = F('lowpass', 500, 3); motorG = G(0); motorG2 = G(0);
      motorO.connect(motorF); motorO2.connect(motorG2); motorG2.connect(motorF); motorF.connect(motorG); motorG.connect(OUT);

      /* tyre hum on turf, panned by turn */
      var tyreN = N('pink', 3);
      tyreF = F('bandpass', 600, 0.9); tyreG = G(0); tyreP = P(0);
      tyreN.connect(tyreF); tyreF.connect(tyreG); tyreG.connect(tyreP); tyreP.connect(OUT);

      /* rocket roar: white noise with a 9.5 Hz flicker modulating the gain */
      var roarN = N('white', 3);
      roarF = F('bandpass', 900, 0.7); roarG = G(0);
      var lfo = O('sine', 9.5); lfoG = G(0);
      roarN.connect(roarF); roarF.connect(roarG); lfo.connect(lfoG); lfoG.connect(roarG.gain); roarG.connect(OUT);

      /* wind rush, lightly reverbed */
      var windN = N('pink', 3);
      windF = F('highpass', 900, 0.7); windG = G(0);
      var rev = UU.reverb(ac, 1.6, 2.2); nodes.push(rev); rev.connect(OUT);
      windN.connect(windF); windF.connect(windG); windG.connect(rev);

      /* airborne wheel whir: spins down as the car stays in the air */
      whirO = O('triangle', 200); whirG = G(0); whirO.connect(whirG); whirG.connect(OUT);

      /* turn carve squeal */
      var carveN = N('white', 3);
      carveF = F('bandpass', 2400, 5); carveG = G(0); carveP = P(0);
      carveN.connect(carveF); carveF.connect(carveG); carveG.connect(carveP); carveP.connect(OUT);

      /* easter eggs: countdowns run only while in contact (decremented by dt*c) */
      eggs = [
        { lo: 20, hi: 45, cd: rnd(20, 45), ok: okC, fn: ding },
        { lo: 70, hi: 130, cd: rnd(70, 130), ok: okC, fn: horn },
        { lo: 30, hi: 70, cd: rnd(30, 70), ok: okC, fn: ballBump },
        { lo: 45, hi: 100, cd: rnd(45, 100), ok: okC, fn: crowd },
        { lo: 6, hi: 16, cd: rnd(6, 16), ok: okGrass, fn: grassSpray },
        { lo: 10, hi: 25, cd: rnd(10, 25), ok: okCrack, fn: turfCrack }
      ];
    },

    update: function (st) {
      if (!ac) return;
      var dt = st.dt, sp = st.sp, c = st.c, air = st.air, turn = st.turn || 0, s2 = sp * sp, at = Math.abs(turn);

      dip *= Math.exp(-dt * 5);
      var mf = (120 + 860 * sp) * (1 + dip) * (1 + 0.25 * (1 - c));
      S(motorO.frequency, mf, 0.08);
      S(motorO2.frequency, mf * 2.01, 0.08);
      S(motorF.frequency, 300 + 2400 * sp, 0.1);
      S(motorG.gain, 0.07 * s2 * (0.45 + 0.55 * c) + 0.008 * s2 * (1 - c), 0.1);
      S(motorG2.gain, 0.018 * s2, 0.1);

      S(tyreF.frequency, 520 + 500 * sp, 0.15);
      S(tyreG.gain, 0.2 * sp * c * (0.55 + 0.45 * Math.min(1, at)), 0.1);
      S(tyreP.pan, -turn * 0.35, 0.1);

      S(roarF.frequency, 600 + 1800 * sp, 0.1);
      S(roarG.gain, 0.13 * s2, 0.1);
      S(lfoG.gain, 0.04 * s2, 0.1);

      S(windF.frequency, 700 + 1800 * sp, 0.15);
      S(windG.gain, 0.045 * s2 + 0.09 * s2 * Math.min(1, air), 0.15);

      S(whirO.frequency, 200 + 260 * sp, 0.15);
      S(whirG.gain, 0.045 * sp * (1 - c) * Math.exp(-air * 0.6), 0.1);

      var carve = sp * c * Math.max(0, at - 0.35) / 0.65;
      S(carveF.frequency, 2200 + 1600 * sp, 0.05);
      S(carveG.gain, 0.12 * carve, 0.05);
      S(carveP.pan, turn * 0.5, 0.05);

      /* turf seams and suspension thumps, rates proportional to speed */
      if (c > 0.4 && sp > 0.05) { seamPh += dt * (3 + 16 * sp); if (seamPh >= 1) { seamPh -= 1; seam(sp); } }
      if (c > 0.4 && sp > 0.1) { bumpPh += dt * (1.2 + 3.2 * sp); if (bumpPh >= 1) { bumpPh -= 1; bump(sp); } }

      /* boost burst on a fast speed spike (sp up by 0.18 within 0.5 s) */
      spikeT += dt; spikeCd -= dt;
      if (spikeT >= 0.5) {
        if (sp - spikeRef > 0.18 && spikeCd <= 0 && c > 0.5) { spikeCd = 2.5; whoosh(); }
        spikeRef = sp; spikeT = 0;
      }

      /* gear-stage clack when crossing speed thresholds */
      if (stage < 2 && sp > TH[stage]) { stage++; gearClack(); }
      else if (stage > 0 && sp < TH[stage - 1] - 0.12) stage--;

      /* wheel-lift clunk-clunk when airtime crosses 0.5 s */
      if (air > 0) lastAir = air;
      if (prevAir < 0.5 && air >= 0.5) wheelLift();
      prevAir = air;

      for (var i = 0; i < eggs.length; i++) {
        var e = eggs[i];
        if (e.ok && !e.ok(st)) continue;
        e.cd -= dt * c;
        if (e.cd <= 0) { e.cd = rnd(e.lo, e.hi); e.fn(st); }
      }
    },

    jump: function () {
      if (!ac) return;
      sweep('white', 0.45, 300, 2200, 1.2, 0.13, 0, 0.12);   /* thruster whoosh */
      tone('sine', 120, 45, 0.14, 0.3, 0);                    /* suspension extend clunk */
    },

    land: function (st, impact) {
      if (!ac) return;
      var imp = Math.max(0, Math.min(1, impact || 0));
      sweep('white', 0.3, 2000, 900, 4, 0.04 + 0.12 * imp, rnd(-0.3, 0.3), 0.02); /* tyre squeal */
      tone('sine', 70, 34, 0.3, 0.2 + 0.4 * imp, 0);                              /* chassis slam */
      sweep('brown', 0.22, 260, 120, 0.7, 0.1 + 0.3 * imp, 0, 0.005);
      tone('sine', 110, 50, 0.12, 0.1 + 0.2 * imp, 0);                             /* suspension clunk */
      if (lastAir > 1.2) flipWhoosh(imp);                                          /* flip/spin after long airtime */
      lastAir = 0;
    },

    stop: function () {
      alive = false;
      osc.forEach(function (o) { try { o.stop(); } catch (e) {} });
      nodes.forEach(function (n) { try { n.disconnect(); } catch (e) {} });
      nodes = []; osc = []; eggs = []; live = 0; dip = 0;
    }
  };
})();
