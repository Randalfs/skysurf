/* Andes llama trot (Loco module 'andes'): padded two-toed hooves on Inca stone / mossy flagstones in a
   diagonal 2-beat trot, woven saddle creak, ear-tassel bells (pentatonic), pebble scatter, poncho wind.
   Easter eggs (each has its own sound):
     E1 llama 'hmmm' (soft nasal tonal hum), random while in contact
     E2 llama spit 'pfft', random while in contact
     E3 zampona (panpipe) phrase from afar, rare, reverb-washed
     E4 stone-step stumble (mistimed double slap + 'oof' + bell rattle), fast strides, 1 in ~30 cycles
     E5 condor cry high above, random, plus a flourish after a long airtime
     E6 quena flute snippet, random while in contact
     E7 gold-bell ding on special strides (every 23rd trot cycle)
     E8 wrong-note bell: one off-scale semitone bell in roughly 1 jingle in 12
     E9 moss slip squeak: occasional squeak on a mossy hoof fall */
(function () {
  var PENT = [0, 2, 4, 7, 9];      /* anhemitonic pentatonic (Andean) */
  var BASE = 392;                  /* G4 */
  var BUDGET = 24;                 /* live nodes budgeted to one-shot voices (keeps total near 45) */
  var ac = null, out = null, U = null, pC = null, pL = null, pR = null, rvIn = null;
  var cont = [], live = [];
  var windF, windG, clothF, clothG, creakF, creakOut, creakDepth, creakLfo, bodyG;
  var phase = 0, cycles = 0, swCool = 0, airCry = false;
  var eg = { hum: 0, spit: 0, quena: 0, pipe: 0, condor: 0 };

  function rnd(a, b) { return a + Math.random() * (b - a); }
  function keep(n) { cont.push(n); return n; }
  function gn(v) { var g = ac.createGain(); g.gain.value = v; return g; }
  function filt(type, f, q) { var b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; }
  function chan(p) { return p < -.15 ? pL : (p > .15 ? pR : pC); }
  function drop(n, sec) { setTimeout(function () { try { n.disconnect(); } catch (e) {} }, (sec + .3) * 1000); }
  /* books a one-shot voice of n live nodes for dur seconds; false when the budget is full */
  function room(t, dur, n, force) {
    var now = ac.currentTime, i, sum = 0;
    for (i = live.length - 1; i >= 0; i--) { if (live[i].e < now) live.splice(i, 1); else sum += live[i].n; }
    if (!force && sum + n > BUDGET) return false;
    live.push({ e: t + dur, n: n }); return true;
  }

  /* ---- one-shot voices ---- */
  function clk(t, f, v, p, dur) {   /* stone clack: short bandpassed noise burst */
    var s = ac.createBufferSource(), b = filt('bandpass', f, 5), g = gn(0);
    s.buffer = U.noise(ac, 'white', 1); s.connect(b); b.connect(g); g.connect(chan(p));
    U.env(g, t, .001, dur, v); s.start(t, rnd(0, .7), dur + .02); drop(g, dur);
  }
  function bell(t, f, v, p, dur) {  /* ear-tassel bell: sine + inharmonic partial */
    var o1 = ac.createOscillator(), o2 = ac.createOscillator(), g = gn(0), g2 = gn(.28);
    o1.type = 'sine'; o2.type = 'sine'; o1.frequency.value = f; o2.frequency.value = f * 2.76;
    o1.connect(g); o2.connect(g2); g2.connect(g); g.connect(chan(p));
    U.env(g, t, .002, dur, v); o1.start(t); o2.start(t); o1.stop(t + dur + .05); o2.stop(t + dur * .5 + .05);
    drop(g, dur); drop(g2, dur);
  }
  function jingle(t, n, v, p, force) {   /* n tassel bells, pentatonic, slightly spread */
    if (!room(t, .6, 4 * n, force)) return;
    for (var k = 0; k < n; k++) {
      var deg = PENT[(Math.random() * 5) | 0] + (Math.random() < .5 ? 0 : 12);
      if (k === 1 && Math.random() < 1 / 12) deg += 1;   /* E8 wrong-note bell */
      bell(t + k * rnd(.03, .06), BASE * Math.pow(2, deg / 12), v * rnd(.6, 1), p + rnd(-.25, .25), rnd(.35, .5));
    }
  }
  function grunt(t, f, v, dur) {   /* llama effort grunt: sawtooth through a formant */
    var o = ac.createOscillator(), b = filt('bandpass', 650, 3), g = gn(0);
    o.type = 'sawtooth'; o.frequency.setValueAtTime(f * 1.15, t); o.frequency.exponentialRampToValueAtTime(f * .8, t + dur);
    o.connect(b); b.connect(g); g.connect(chan(0)); U.env(g, t, .02, dur, v);
    o.start(t); o.stop(t + dur + .05); drop(g, dur);
  }
  function squeak(t, p) {   /* E9 moss slip squeak */
    var o = ac.createOscillator(), g = gn(0);
    o.type = 'sine'; o.frequency.setValueAtTime(260, t); o.frequency.linearRampToValueAtTime(480, t + .12);
    o.connect(g); g.connect(chan(p)); U.env(g, t, .01, .12, .018); o.start(t); o.stop(t + .18); drop(g, .12);
  }
  function hoof(t, p, sp, moss) {
    var v = (.35 + .65 * sp) * rnd(.75, 1);
    if (Math.random() < moss) {   /* mossy flagstone: muffled padded thud */
      var o = ac.createOscillator(), g = gn(0), s = ac.createBufferSource(), lp = filt('lowpass', 480, .8), gs = gn(0);
      o.type = 'sine'; o.frequency.setValueAtTime(rnd(95, 120), t); o.frequency.exponentialRampToValueAtTime(55, t + .12);
      o.connect(g); g.connect(chan(p)); U.env(g, t, .003, .12, .11 * v); o.start(t); o.stop(t + .2);
      s.buffer = U.noise(ac, 'white', 1); s.connect(lp); lp.connect(gs); gs.connect(chan(p));
      U.env(gs, t, .002, .05, .03 * v); s.start(t, rnd(0, .6), .07);
      drop(g, .12); drop(gs, .05);
      if (Math.random() < 1 / 15) squeak(t + .05, p);
    } else {                      /* dry paved stone: sharp clack, sometimes a pebble tick (pebble scatter) */
      clk(t, rnd(2800, 3800), .07 * v, p, .035);
      if (Math.random() < .3) clk(t + rnd(.02, .08), rnd(1200, 2600), .025 * v, p + rnd(-.5, .5), .03);
    }
  }
  function beat(t, side, sp, moss) {   /* one diagonal pair: two hooves land together, left and right */
    hoof(t, -.4 * side, sp, moss);
    hoof(t + .011, .4 * side, sp, moss);
  }
  function swish(t) {   /* poncho swish on a sharp turn */
    if (!room(t, .4, 4, false)) return;
    var s = ac.createBufferSource(), b = filt('bandpass', 800, 1.5), g = gn(0);
    b.frequency.setValueAtTime(800, t); b.frequency.exponentialRampToValueAtTime(2400, t + .3);
    s.buffer = U.noise(ac, 'white', 1); s.connect(b); b.connect(g); g.connect(pC);
    U.env(g, t, .08, .3, .05); s.start(t, rnd(0, .5), .4); drop(g, .4);
  }
  function hum(t) {   /* E1 llama 'hmmm': nasal triangle through two formants */
    if (!room(t, 1, 6, false)) return;
    var o = ac.createOscillator(), g = gn(0), a = filt('bandpass', 420, 6), b = filt('bandpass', 1300, 9), ga = gn(.8), gb = gn(.35);
    o.type = 'triangle';
    o.frequency.setValueAtTime(120, t); o.frequency.linearRampToValueAtTime(146, t + .35); o.frequency.linearRampToValueAtTime(128, t + .9);
    o.connect(a); o.connect(b); a.connect(ga); b.connect(gb); ga.connect(g); gb.connect(g); g.connect(chan(.1));
    U.env(g, t, .12, .8, .12); o.start(t); o.stop(t + 1); drop(g, 1);
  }
  function spit(t) {   /* E2 llama spit 'pfft': falling bandpass burst */
    if (!room(t, .3, 3, false)) return;
    var s = ac.createBufferSource(), b = filt('bandpass', 2400, 1.2), g = gn(0);
    b.frequency.setValueAtTime(2400, t); b.frequency.exponentialRampToValueAtTime(500, t + .25);
    s.buffer = U.noise(ac, 'white', 1); s.connect(b); b.connect(g); g.connect(chan(rnd(-.3, .3)));
    U.env(g, t, .01, .24, .16); s.start(t, rnd(0, .5), .3); drop(g, .3);
  }
  function quena(t) {   /* E6 quena flute snippet: three breathy pentatonic notes */
    if (!room(t, 1.4, 12, false)) return;
    var seq = [7, 9, 12, 9], i;
    for (i = 0; i < seq.length; i++) {
      var nt = t + i * .32, o = ac.createOscillator(), g = gn(0);
      o.type = 'sine'; o.frequency.value = BASE * 2 * Math.pow(2, seq[i] / 12);
      o.connect(g); g.connect(chan(-.25 + .15 * i));
      U.env(g, nt, .06, .26, .07); o.start(nt); o.stop(nt + .36); drop(g, .36);
      clk(nt, 3000, .012, 0, .2);   /* breath */
    }
  }
  function cry(t, f0, f1, dur, v, p) {   /* condor cry: gliding sine with vibrato */
    var o = ac.createOscillator(), lf = ac.createOscillator(), lg = gn(40), g = gn(0);
    o.type = 'sine';
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur * .45); o.frequency.exponentialRampToValueAtTime(f0 * .9, t + dur);
    lf.frequency.value = 7; lf.connect(lg); lg.connect(o.frequency);
    o.connect(g); g.connect(rvIn); g.connect(chan(p));
    U.env(g, t, .08, dur, v); o.start(t); lf.start(t); o.stop(t + dur + .1); lf.stop(t + dur + .1); drop(g, dur);
  }
  function condor(t, big) {   /* E5 condor cry, high above; big = airtime flourish */
    if (!room(t, 1.9, 8, false)) return;
    var v = big ? .07 : .04;
    cry(t, 1500, 2300, .7, v, rnd(-.6, .6));
    cry(t + .9, 1700, 2000, .9, v * .7, rnd(-.6, .6));
  }
  function pipe(t) {   /* E3 zampona phrase from afar: lowpassed and sent to reverb */
    if (!room(t, 3, 12, false)) return;
    var seq = [0, 2, 3, 4, 2], lp = filt('lowpass', 1600, .5), i;
    lp.connect(rvIn); lp.connect(pC);
    for (i = 0; i < seq.length; i++) {
      var nt = t + i * .42 + rnd(-.01, .01), o = ac.createOscillator(), g = gn(0);
      o.type = 'sine'; o.frequency.value = BASE * 2 * Math.pow(2, PENT[seq[i]] / 12);
      o.connect(g); g.connect(lp); U.env(g, nt, .08, .5, .035); o.start(nt); o.stop(nt + .7); drop(g, .7);
    }
    setTimeout(function () { try { lp.disconnect(); } catch (e) {} }, 4000);
  }
  function stumble(t) {   /* E4 stone-step stumble: mistimed double slap, 'oof', bell rattle */
    if (!room(t, .8, 21, false)) return;
    clk(t, 900, .14, 0, .05); clk(t + .075, 650, .1, .2, .06);
    grunt(t + .04, 260, .1, .35);
    for (var k = 0; k < 3; k++) bell(t + .14 + k * .05, BASE * Math.pow(2, PENT[(k * 2) % 5] / 12), .05, rnd(-.5, .5), .4);
  }
  function gold(t) {   /* E7 gold-bell ding on special strides */
    if (!room(t, 2.3, 8, false)) return;
    bell(t, 1046.5, .07, 0, 2.2); bell(t + .03, 1568, .035, .2, 1.8);
  }

  Loco.mods['andes'] = {
    cam: { bob: 1.1, roll: 0.9, shake: 0 },
    start: function (ctx, o, util) {
      ac = ctx; out = o; U = util; cont = []; live = [];
      phase = 0; cycles = 0; swCool = 0; airCry = false;
      eg.hum = rnd(20, 40); eg.spit = rnd(10, 25); eg.quena = rnd(30, 60); eg.pipe = rnd(50, 100); eg.condor = rnd(40, 80);

      pC = keep(gn(1)); pC.connect(out);
      if (ac.createStereoPanner) {
        pL = keep(ac.createStereoPanner()); pR = keep(ac.createStereoPanner());
        pL.pan.value = -.55; pR.pan.value = .55; pL.connect(out); pR.connect(out);
      } else { pL = pC; pR = pC; }

      /* far/reverb send for distant calls */
      var rv = keep(U.reverb(ac, 2.6, 2.6)), rvG = keep(gn(.6));
      rvIn = keep(gn(1)); rvIn.connect(rv); rv.connect(rvG); rvG.connect(out); rvIn.connect(out);

      /* 1. poncho wind (pink noise, slow tremble) */
      var w = keep(U.loopNoise(ac, 'pink', 3));
      windF = keep(filt('bandpass', 500, .6)); windG = keep(gn(0));
      var wl = keep(ac.createOscillator()), wlg = keep(gn(.012));
      wl.frequency.value = .9; wl.connect(wlg); wlg.connect(windG.gain);
      w.connect(windF); windF.connect(windG); windG.connect(out); wl.start();

      /* 2. poncho cloth flap (white noise, bandpassed, follows speed and turning) */
      var cl = keep(U.loopNoise(ac, 'white', 3));
      clothF = keep(filt('bandpass', 2600, 1.8)); clothG = keep(gn(.004));
      cl.connect(clothF); clothF.connect(clothG); clothG.connect(out);

      /* 3. woven saddle creak: noise through a resonance, amplitude rocked at the trot rate */
      var cr = keep(U.loopNoise(ac, 'white', 3));
      creakF = keep(filt('bandpass', 1100, 9)); creakOut = keep(gn(0));
      creakLfo = keep(ac.createOscillator()); creakLfo.type = 'triangle'; creakLfo.frequency.value = 1.5;
      creakDepth = keep(gn(0)); creakLfo.connect(creakDepth); creakDepth.connect(creakOut.gain);
      cr.connect(creakF); creakF.connect(creakOut); creakOut.connect(out); creakLfo.start();

      /* 4. llama body rumble (low pink noise, tied to effort) */
      var bd = keep(U.loopNoise(ac, 'pink', 3)), bdF = keep(filt('lowpass', 150, .7));
      bodyG = keep(gn(0)); bd.connect(bdF); bdF.connect(bodyG); bodyG.connect(out);
    },

    update: function (st) {
      var sp = st.sp, c = st.c, dt = st.dt, ta = ac.currentTime;
      var rate = 1.2 + 2.6 * sp;                       /* trot cycles per second */
      var airK = Math.min(1, st.air * .5);
      var moss = .5 + .5 * Math.sin(st.t / 9);         /* 0 = dry stone path, 1 = mossy flagstones */
      var cr = .05 * sp * c * (1 - airK);

      windF.frequency.setTargetAtTime(380 + 1500 * sp, ta, .15);
      windG.gain.setTargetAtTime(.012 + .07 * sp * (1 - .4 * c) + .06 * airK, ta, .12);
      clothG.gain.setTargetAtTime(.004 + .02 * sp + .03 * Math.abs(st.turn) * sp + .02 * airK, ta, .12);
      clothF.frequency.setTargetAtTime(2200 + 800 * Math.abs(st.turn), ta, .2);
      creakOut.gain.setTargetAtTime(cr * .5, ta, .08); creakDepth.gain.setTargetAtTime(cr * .5, ta, .08);
      creakLfo.frequency.setTargetAtTime(rate, ta, .1);
      creakF.frequency.setTargetAtTime(1100 + 300 * st.turn, ta, .2);
      bodyG.gain.setTargetAtTime(.035 * sp * c, ta, .1);

      /* eggs: countdowns run while in contact (c), or in real time for distant ones */
      eg.hum -= dt * c; eg.spit -= dt * c; eg.quena -= dt * c; eg.pipe -= dt; eg.condor -= dt;
      if (eg.hum <= 0 && sp > .1 && c > .5) { eg.hum = rnd(25, 60); hum(ta); }
      if (eg.spit <= 0 && sp > .05 && c > .5) { eg.spit = rnd(14, 35); spit(ta); }
      if (eg.quena <= 0 && sp > .2 && c > .5) { eg.quena = rnd(35, 70); quena(ta + .05); }
      if (eg.pipe <= 0) { eg.pipe = rnd(60, 120); pipe(ta + .2); }
      if (eg.condor <= 0) { eg.condor = rnd(45, 90); condor(ta, false); }
      if (st.air > 1.3 && !airCry) { airCry = true; condor(ta, true); }
      if (st.air <= 0) airCry = false;

      /* poncho swish on sharp turns */
      swCool -= dt;
      if (Math.abs(st.turn) > .7 && swCool <= 0 && sp > .2) { swCool = rnd(1.5, 3); swish(ta); }

      /* trot: a cycle is two diagonal beats, rate follows speed */
      if (c > .2 && sp > .03) {
        phase += dt * rate;
        if (phase >= 1) {
          phase -= 1; cycles++;
          var half = .5 / rate;
          beat(ta, 1, sp, moss);
          beat(ta + half, -1, sp, moss);
          if (sp > .6 && Math.random() < 1 / 30) stumble(ta + half * .5);   /* E4 */
          if (cycles % 23 === 0) gold(ta + half * .5);                       /* E7 */
          if (Math.random() < .6) jingle(ta, 2 + ((Math.random() * 2) | 0), .035 + .03 * sp, (Math.random() < .5 ? -.3 : .3));
        }
      } else phase = 0;
    },

    jump: function (st) {
      var t = ac.currentTime;
      jingle(t, 4, .09, 0, true);                      /* bell burst on take-off */
      grunt(t, 200, .16, .3);                          /* leap grunt-hum */
      clk(t, 600, .12, 0, .05);                        /* hooves push off */
      clk(t + .02, 1400, .05, 0, .03);                 /* pebble scrape */
    },

    land: function (st, impact) {
      var t = ac.currentTime, v = .35 + .65 * impact, i, n = 6 + ((Math.random() * 3) | 0);
      for (i = 0; i < n; i++) clk(t + i * rnd(.012, .03), rnd(1800, 4200), .06 * v * rnd(.4, 1), rnd(-.6, .6), .03);  /* stone clatter */
      var o = ac.createOscillator(), g = gn(0);
      o.type = 'sine'; o.frequency.setValueAtTime(90, t); o.frequency.exponentialRampToValueAtTime(45, t + .25);
      o.connect(g); g.connect(pC); U.env(g, t, .002, .25, .22 * v); o.start(t); o.stop(t + .3); drop(g, .25);
      jingle(t + .04, 3, .045 * v, 0, false);          /* tassels jingle on touchdown */
    },

    stop: function () {
      cont.forEach(function (n) {
        try { if (n.stop) n.stop(); } catch (e) {}
        try { n.disconnect(); } catch (e) {}
      });
      cont = []; live = []; rvIn = null;
    }
  };
})();
