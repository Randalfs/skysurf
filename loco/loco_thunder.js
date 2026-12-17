/* Thunder stallion locomotion: riding a storm horse at gallop across clouds.
   Layers: (1) thunder-bed rumble, (2) electric air hiss, (3) leather tack creak, (4) wind + mane flutter.
   Gaits: canter (3-beat) at low speed, gallop (4-beat) at high speed, rate follows st.sp. */
(function () {
  var ac = null, U = null, mg = null, rvIn = null, rv = null, rvWet = null, LANES = [];
  var conts = [], P = {};
  var ph = 0, gaitNorm = 'canter', gaitOver = null, ovrT = 0, curG = null;
  var hitN = 0, spookT = 0, crackT = 0, lastSp = 0, lastTurn = 0;
  var eg = {};

  var GAITS = {
    walk:   { off: [0, .25, .5, .75],      b: .9, k: .5, lvl: .55 },
    trot:   { off: [0, .5],                b: 1.1, k: .9, lvl: .75 },
    canter: { off: [0, .34, .37],          b: 1.0, k: 1.0, lvl: .9 },   // 3-beat: diagonal pair in the middle
    gallop: { off: [0, .14, .27, .42],     b: 1.4, k: 1.7, lvl: 1.0 }   // 4-beat
  };
  var CUE = { walk: [0, .3, .6, .9], trot: [0, .16, .5, .66], canter: [0, .12, .16, .4], gallop: [0, .07, .14, .2, .28] };
  var CUE_VEL = { walk: .32, trot: .45, canter: .6, gallop: .75 };

  function R(a, b) { return a + Math.random() * (b - a); }
  function now() { return ac.currentTime + .01; }
  function setP(p, v) { try { p.setTargetAtTime(v, ac.currentTime, .08); } catch (e) {} }
  function bq(type, f, q) { var b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; }
  function end() { var a = arguments; a[0].onended = function () { for (var i = 0; i < a.length; i++) { try { a[i].disconnect(); } catch (e) {} } }; }
  function lane(pn) { var i = Math.round((pn + .8) / .4); return LANES[Math.max(0, Math.min(4, i))]; }

  /* one hoof strike: dull low thud with a pitch drop */
  function thud(t, v, dst, f) {
    var o = ac.createOscillator(), g = ac.createGain();
    o.frequency.setValueAtTime(f * 2.1, t); o.frequency.exponentialRampToValueAtTime(f, t + .06);
    U.env(g, t, .002, R(.09, .13), .16 * v);
    o.connect(g); g.connect(dst);
    o.start(t); o.stop(t + .24); end(o, g);
  }
  /* dirt / gravel scuff under the hoof */
  function dirt(t, v, dst) {
    var s = ac.createBufferSource(), f = bq('lowpass', R(260, 420), .7), g = ac.createGain();
    s.buffer = U.noise(ac, 'brown', 1);
    U.env(g, t, .001, .06, .14 * v);
    s.connect(f); f.connect(g); g.connect(dst);
    s.start(t, R(0, .5), .09); s.stop(t + .1); end(s, f, g);
  }
  /* generic tone (shoe ring, whinny partials, boom); f2 optional glide target */
  function tone(t, type, f, f2, dur, peak, dst, wet) {
    var o = ac.createOscillator(), g = ac.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
    U.env(g, t, .002, dur, peak);
    o.connect(g); g.connect(dst); if (wet) g.connect(rvIn);
    o.start(t); o.stop(t + .002 + dur + .05); end(o, g);
  }
  /* metal shoe clink: two inharmonic partials */
  function clink(t, pn, a) {
    var d = lane(pn);
    tone(t, 'sine', R(2100, 2500), 0, .08, .035 * a, d, false);
    tone(t, 'sine', R(3350, 3850), 0, .05, .02 * a, d, false);
  }
  function jingle(t, pn) { var d = lane(pn); tone(t, 'sine', R(3900, 4500), 0, .03, .012, d, false); tone(t + .025, 'sine', R(3900, 4500), 0, .03, .01, d, false); }
  /* one-hoof stride: thud, dirt, shoe clink (1 in 12 becomes a wrong-note ring) */
  function hit(i, k) {
    var G = curG, lead = i === 0, sp = lastSp;
    var t = now() + R(-.003, .003);                          // timing jitter
    var pn = lastTurn * .35 + (i % 2 ? -.14 : .14) * R(.6, 1.4);
    var v = (lead ? 1 : .72) * (.45 + .55 * sp) * G.lvl;
    thud(t, v, lane(pn), lead ? R(44, 56) : R(54, 70));
    dirt(t, v * .5, lane(pn));
    hitN++;
    /* EGG: wrong note - the regular beat rings one shoe off-key, 1 in ~12 */
    if (Math.random() < 1 / 12) { tone(t, 'sine', 1523, 0, .3, .06, lane(pn), true); tone(t, 'triangle', 2150, 0, .2, .025, lane(pn), true); }
    else clink(t, pn, .4 + .6 * sp);
    /* harness jingle every 5th hoof */
    if (hitN % 5 === 0) jingle(t + .02, pn);
    /* deep breath, once per two strides, on the lead hoof */
    if (lead && k % 2 === 0 && sp > .2) breath(t, .03 * (.4 + .6 * sp));
  }
  function breath(t, pk) {
    var s = ac.createBufferSource(), f = bq('bandpass', 520, 1.3), g = ac.createGain();
    f.frequency.setValueAtTime(520, t); f.frequency.exponentialRampToValueAtTime(360, t + .8);
    s.buffer = U.noise(ac, 'pink', 1);
    U.env(g, t, .12, .6, pk);
    s.connect(f); f.connect(g); g.connect(lane(-.2));
    s.start(t, R(0, .8), .9); s.stop(t + .9); end(s, f, g);
  }
  /* rumbling thunder-bed under the hooves and the short electric crackle sparks */
  function crackle() {
    var t = now(), n = 2 + (Math.random() < .5 ? 1 : 0);
    for (var j = 0; j < n; j++) {
      var tt = t + j * R(.012, .03), s = ac.createBufferSource(), f = bq('bandpass', R(4200, 6400), .9), g = ac.createGain();
      s.buffer = U.noise(ac, 'white', 1);
      U.env(g, tt, .0008, R(.006, .016), R(.03, .07));
      s.connect(f); f.connect(g); g.connect(lane(R(-.6, .6)));
      s.start(tt, R(0, .8), .03); s.stop(tt + .04); end(s, f, g);
    }
  }
  /* snort: filtered noise burst with nostril flutter */
  function snortSound(t, pn, pk) {
    var s = ac.createBufferSource(), f = bq('bandpass', 1100, 2.2), g = ac.createGain();
    var lfo = ac.createOscillator(), lg = ac.createGain();
    f.frequency.setValueAtTime(1100, t); f.frequency.exponentialRampToValueAtTime(650, t + .22);
    U.env(g, t, .012, .2, pk);
    lfo.frequency.value = 26; lg.gain.value = pk * .35; lfo.connect(lg); lg.connect(g.gain);
    s.buffer = U.noise(ac, 'white', 1);
    s.connect(f); f.connect(g); g.connect(lane(pn));
    s.start(t, R(0, .5), .3); s.stop(t + .3); lfo.start(t); lfo.stop(t + .3);
    end(s, f, g); end(lfo, lg);
  }
  /* whinny: rising glide with vibrato and breathy noise */
  function whinny(t, f0, f1, dur, peak, pn) {
    var o = ac.createOscillator(), vib = ac.createOscillator(), vg = ac.createGain(), bp = bq('bandpass', 1250, 2.4), g = ac.createGain();
    o.type = 'triangle';
    o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur * .6); o.frequency.exponentialRampToValueAtTime(f0 * 1.08, t + dur);
    vib.frequency.value = 5.8; vg.gain.value = 14; vib.connect(vg); vg.connect(o.frequency);
    U.env(g, t, .08, dur - .08, peak);
    o.connect(bp); bp.connect(g); g.connect(lane(pn));
    o.start(t); vib.start(t); o.stop(t + dur + .1); vib.stop(t + dur + .1); end(o, vib, vg, bp, g);
    var n = ac.createBufferSource(), nb = bq('bandpass', 1900, 1.1), ng = ac.createGain();
    n.buffer = U.noise(ac, 'white', 1); U.env(ng, t, .06, dur * .9, peak * .35);
    n.connect(nb); nb.connect(ng); ng.connect(lane(pn));
    n.start(t, R(0, .5), dur); n.stop(t + dur + .05); end(n, nb, ng);
  }
  /* lightning strike: crack + sub boom; the horse spooks and skips a beat */
  function strikeLightning() {
    var t = now(), s = ac.createBufferSource(), hp = bq('highpass', 2200, .7), g = ac.createGain();
    s.buffer = U.noise(ac, 'white', 1);
    U.env(g, t, .001, .16, .3);
    s.connect(hp); hp.connect(g); g.connect(mg); g.connect(rvIn);
    s.start(t, R(0, .5), .2); s.stop(t + .2); end(s, hp, g);
    tone(t, 'sine', 110, 28, .9, .26, lane(0), true);
    tone(t, 'triangle', 2400, 1800, .12, .05, lane(R(-.5, .5)), true);
    snortSound(t + .05, 0, .18);
    spookT = .42;   // EGG: spook - hooves pause
    ph += .5;       // EGG: beat skip (the half-stride is never struck)
  }
  /* EGG: gait cue, named walk/trot/canter/gallop, fired on every gait change */
  function gaitCue(name) {
    var T = CUE[name], t = now(), v = CUE_VEL[name], n = T.length;
    for (var j = 0; j < n; j++) thud(t + T[j], v * (j === 0 ? 1 : .7), lane(j % 2 ? .25 : -.25), (name === 'walk' ? 64 : 50) + R(0, 8));
    dirt(t, .35, lane(0));
    if (name === 'canter' || name === 'trot') clink(t + T[n - 1], 0, .8);
    if (name === 'gallop') snortSound(t + T[n - 1], 0, .18);
  }
  /* EGG: whinny call, double note */
  function whinnyCall() { var t = now(); whinny(t, 820, 1280, .85, .12, R(-.3, .3)); whinny(t + 1, 900, 1150, .5, .08, R(-.3, .3)); }
  /* EGG: loose horseshoe clank with rattle */
  function horseshoeClank() {
    var t = now(), pn = R(-.4, .4), F = [1210, 1870, 2730, 3450], A = [.03, .02, .012, .008];
    for (var i = 0; i < 4; i++) tone(t, 'sine', F[i] * R(.99, 1.01), 0, .45, A[i], lane(pn), true);
    clink(t + .06, pn, .6); clink(t + .15, pn + .1, .4);
  }
  /* EGG: snort-blow, two exhales */
  function snortBlow() { var t = now(); snortSound(t, 0, .3); snortSound(t + .3, .2, .16); }
  /* EGG: rider pat on the neck */
  function riderPat() { var t = now(), pn = R(-.2, .2); tone(t, 'sine', 85, 36, .2, .25, lane(pn), false); dirt(t + .005, .9, lane(pn)); }
  /* EGG: stirrup clink, twin */
  function stirrupClink() { var t = now(), pn = R(-.5, .5); clink(t, pn, 1); clink(t + .09, pn, .7); }

  function hitRange(a, b, G) {
    for (var k = Math.floor(a); k <= Math.floor(b); k++)
      for (var i = 0; i < G.off.length; i++) { var s = k + G.off[i]; if (s > a && s <= b) hit(i, k); }
  }

  Loco.mods = Loco.mods || {};
  Loco.mods['thunder'] = {
    cam: { bob: 1.4, roll: .8, shake: 0 },
    start: function (ctx, out, u) {
      ac = ctx; U = u;
      mg = ac.createGain(); mg.gain.value = 1; mg.connect(out);
      rv = U.reverb(ac, 2.6, 2.4); rvIn = ac.createGain(); rvIn.gain.value = .5; rvIn.connect(rv);
      rvWet = ac.createGain(); rvWet.gain.value = .4; rv.connect(rvWet); rvWet.connect(mg);
      LANES = [];
      for (var i = 0; i < 5; i++) { var p = ac.createStereoPanner(); p.pan.value = -.8 + .4 * i; p.connect(mg); LANES.push(p); }
      ph = 0; gaitNorm = 'canter'; gaitOver = null; ovrT = 0; curG = GAITS.canter;
      hitN = 0; spookT = 0; crackT = .5; lastSp = 0; lastTurn = 0;
      eg = { whinny: R(35, 70), clank: R(45, 90), snort: R(20, 45), pat: R(25, 50), stirrup: R(18, 40), whim: R(20, 40), lightning: R(50, 110) };
      conts = []; P = {};
      var s, lfo, lg;
      /* L1 thunder-bed rumble, slow swell on the filter */
      s = U.loopNoise(ac, 'brown', 4);
      P.rumbleLP = bq('lowpass', 90, .6); P.rumble = ac.createGain(); P.rumble.gain.value = 0;
      s.connect(P.rumbleLP); P.rumbleLP.connect(P.rumble); P.rumble.connect(mg); conts.push(s);
      lfo = ac.createOscillator(); lg = ac.createGain(); lfo.frequency.value = .21; lg.gain.value = 22;
      lfo.connect(lg); lg.connect(P.rumbleLP.frequency); lfo.start(); conts.push(lfo);
      /* L2 electric air hiss */
      s = U.loopNoise(ac, 'white', 3);
      P.hissHP = bq('highpass', 3800, .7); P.hiss = ac.createGain(); P.hiss.gain.value = 0;
      s.connect(P.hissHP); P.hissHP.connect(P.hiss); P.hiss.connect(mg); conts.push(s);
      /* L3 leather tack creak */
      s = U.loopNoise(ac, 'pink', 3);
      P.creakBP = bq('bandpass', 1300, 6); P.creak = ac.createGain(); P.creak.gain.value = 0;
      s.connect(P.creakBP); P.creakBP.connect(P.creak); P.creak.connect(mg); conts.push(s);
      /* L4 wind, with mane flutter swept through the filter */
      s = U.loopNoise(ac, 'brown', 3);
      P.windBP = bq('bandpass', 1000, 1.4); P.wind = ac.createGain(); P.wind.gain.value = 0;
      s.connect(P.windBP); P.windBP.connect(P.wind); P.wind.connect(mg); conts.push(s);
      lfo = ac.createOscillator(); lg = ac.createGain(); lfo.frequency.value = 3.1; lg.gain.value = 260;
      lfo.connect(lg); lg.connect(P.windBP.frequency); lfo.start(); conts.push(lfo);
    },
    update: function (st) {
      var sp = st.sp, c = st.c, dt = st.dt, air = st.air, tn = st.turn || 0;
      lastSp = sp; lastTurn = tn;
      /* continuous layers */
      setP(P.rumble.gain, c * (.02 + .24 * sp) + .02 * Math.min(1, air));
      setP(P.hiss.gain, .003 + .008 * sp + (air > 0 ? .012 : 0));
      setP(P.creak.gain, c * sp * (.03 + .06 * Math.abs(tn)));           // turning makes the tack creak more
      setP(P.creakBP.frequency, 1150 + 650 * sp + 300 * tn);
      setP(P.wind.gain, .004 * sp + .006 * sp * c + .09 * Math.min(1, air) * (.3 + .7 * sp));
      setP(P.windBP.frequency, 900 + 1200 * sp);

      /* gait selection with hysteresis: canter (3-beat) -> gallop (4-beat) */
      var norm = gaitNorm;
      if (norm === 'canter' && sp > .5) norm = 'gallop';
      else if (norm === 'gallop' && sp < .42) norm = 'canter';
      if (norm !== gaitNorm) { gaitNorm = norm; if (!gaitOver && c > .5) gaitCue(norm); }
      if (ovrT > 0) { ovrT -= dt; if (ovrT <= 0) { gaitOver = null; if (c > .5) gaitCue(gaitNorm); } }
      curG = GAITS[gaitOver || gaitNorm];

      /* easter-egg countdowns, running only while the hooves touch the cloud */
      var k = dt * c;
      eg.whim -= k;
      if (eg.whim <= 0) { eg.whim = R(20, 40); if (!gaitOver && sp > .15) { gaitOver = Math.random() < .5 ? 'walk' : 'trot'; ovrT = R(3, 4.5); gaitCue(gaitOver); } }
      eg.whinny -= k; if (eg.whinny <= 0) { eg.whinny = R(35, 70); if (sp > .2) whinnyCall(); }
      eg.clank -= k; if (eg.clank <= 0) { eg.clank = R(45, 90); horseshoeClank(); }
      eg.snort -= k; if (eg.snort <= 0) { eg.snort = R(20, 45); snortBlow(); }
      eg.pat -= k; if (eg.pat <= 0) { eg.pat = R(25, 50); riderPat(); }
      eg.stirrup -= k; if (eg.stirrup <= 0) { eg.stirrup = R(18, 40); if (sp > .1) stirrupClink(); }
      eg.lightning -= k;
      if (eg.lightning <= 0 && sp > .45 && c > .5) { eg.lightning = R(50, 110); strikeLightning(); }

      /* electric crackle in the air, faster at speed */
      crackT -= dt;
      if (crackT <= 0) { crackT = R(.25, 1.6) / (.35 + sp); crackle(); }

      /* stride phase: hooves strike at gait-specific offsets, rate follows speed */
      if (spookT > 0) { spookT -= dt; }
      else if (c > .05 && sp > .01) {
        var prev = ph, rate = (curG.b + curG.k * sp) * Math.min(1, sp * 12) * c;
        ph = prev + dt * rate;
        hitRange(prev, ph, curG);
      }
    },
    jump: function (st) {
      var t = now();
      thud(t, .9 + .3 * (st.sp || 0), lane(0), 40);
      dirt(t, .6, lane(0));
      whinny(t + .04, 620, 1080, .95, .12, 0);   // rising glide, then silence in flight except wind and mane
    },
    land: function (st, impact) {
      var t = now(), im = Math.max(0, Math.min(1, impact || 0));
      thud(t, .8 + .9 * im, lane(0), 36);
      dirt(t, .5 + .6 * im, lane(0));
      tone(t, 'sine', 60, 30, .35, .18 * im, lane(0), false);
      if (im > .3) {  // stumble: two loose hooves after the landing plus a skid
        thud(t + .13, .5 * im, lane(.25), R(48, 58));
        dirt(t + .14, .35 * im, lane(.25));
        thud(t + .26, .3 * im, lane(-.25), R(56, 66));
        clink(t + .2, -.2, im * .6);
        var s = ac.createBufferSource(), lp = bq('lowpass', 600, .7), g = ac.createGain();
        s.buffer = U.noise(ac, 'white', 1);
        U.env(g, t + .05, .05, .35, .05 * im);
        s.connect(lp); lp.connect(g); g.connect(lane(0));
        s.start(t + .05, R(0, .6), .45); s.stop(t + .5); end(s, lp, g);
      }
    },
    stop: function () {
      for (var i = 0; i < conts.length; i++) { try { conts[i].stop(); } catch (e) {} }
      conts = [];
      try { mg.disconnect(); rvWet.disconnect(); } catch (e) {}
      for (var j = 0; j < LANES.length; j++) { try { LANES[j].disconnect(); } catch (e) {} }
      LANES = []; spookT = 0;
    }
  };
})();
