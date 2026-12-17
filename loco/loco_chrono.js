/* Ice-skating on frozen time (loco id 'chrono'). Web Audio only.
   Continuous: blade scrape (filter follows speed, pan follows turn), blade hum, crystalline ring, air whoosh.
   Rhythmic: 'shff-shff' push strokes at a rate proportional to speed; soft clock tick under everything.
   Events: jump = toe-pick scratch + blade ring; land = 'tchk' blade bite + ice crack tinkle.
   Easter eggs (each rare, own sound):
     1. Ice crack run      - long groan, then snap and tinkle (speed-gated, random)
     2. Hockey-stop spray  - long scrape with ice spray crackle (triggered by a fast speed drop)
     3. Spin whirr         - speed-up whirr then fade (triggered by a sustained hard turn at speed)
     4. Click-click toe    - two sharp metal clicks (random)
     5. Time-glitch        - skate sound freezes for a beat, then fast-forwards (random)
     6. Distant clock chime- two far-off chimes with a big tail (random)
     7. Figure-skate flourish swoosh - after a long airtime, or random
     8. Wrong-note stroke  - 1 in 12 strokes rings off a metal tone instead of the shff
     9. Edge-change shhhk  - hard carve on each turn direction change (not rare, but a detail) */
(function () {
  var ac = null, O = null, U = null, W = null, P = null, rev = null, revIn = null, revG = null, alive = false;
  var scr, scrBP, scrP, scrG, hiss, hissHP, hissG, hum, humLP, humG, ringG, ringO = [], air, airBP, airG;
  var RINGF = [2310, 3470, 4870];
  var CAP = 6;                 // simultaneous one-shot sounds (keeps the total node count near 45)
  var ends = [];               // end times of live one-shots
  var hp = 0, hsign = 0, tk = 0, tkN = 0, side = 0, lastEdge = -9, egg = 30, spPrev = 0;
  var hockeyCool = -9, spinT = 0, whirrCool = -9, freezeUntil = 0, maxAir = 0;

  function now() { return ac.currentTime; }
  function R(a, b) { return a + Math.random() * (b - a); }
  function cl(v, a, b) { return v < a ? a : v > b ? b : v; }
  function setT(p, v, tc) { if (isFinite(v)) p.setTargetAtTime(v, now(), tc); }
  function room(end) {
    var t = now(); ends = ends.filter(function (e) { return e > t; });
    if (ends.length >= CAP) return false; ends.push(end); return true;
  }
  function place(node, pn, wet) {
    var p = ac.createStereoPanner(); p.pan.value = cl(pn || 0, -1, 1);
    node.connect(p); p.connect(O);
    if (wet) { var w = ac.createGain(); w.gain.value = wet; p.connect(w); w.connect(revIn); }
  }
  function loop(buf) { var s = ac.createBufferSource(); s.buffer = buf; s.loop = true; s.start(0, R(0, 1.5)); return s; }

  /* one-shot filtered noise ('shff', scrapes, crackles) */
  function nz(t, dur, type, f0, f1, q, peak, pn, wet) {
    if (!alive || !room(t + dur + .1)) return;
    var s = ac.createBufferSource(); s.buffer = Math.random() < .6 ? W : P; s.playbackRate.value = R(.9, 1.1);
    var f = ac.createBiquadFilter(); f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t);
    if (f1) f.frequency.exponentialRampToValueAtTime(f1, t + dur);
    var g = ac.createGain(); U.env(g, t, Math.min(.006, dur * .25), dur, peak);
    s.connect(f); f.connect(g); place(g, pn, wet);
    s.start(t, R(0, 1.2)); s.stop(t + dur + .1);
  }
  /* one-shot tone (ring, tick, chime, clicks) */
  function tone(t, dur, type, f0, f1, peak, pn, wet) {
    if (!alive || !room(t + dur + .1)) return;
    var o = ac.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t);
    if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    var g = ac.createGain(); U.env(g, t, .004, dur, peak);
    o.connect(g); place(g, pn, wet);
    o.start(t); o.stop(t + dur + .1);
  }

  /* the 'shff' push stroke; every other one is a softer 'shff' (the second foot of the pair) */
  function stroke(t, loud, s) {
    var pn = loud ? -.35 : .35, pk = (loud ? .05 : .032) * (.5 + .5 * s);
    if (Math.random() < 1 / 12) {            // easter egg: wrong-note stroke rings off a metal tone
      nz(t, .18, 'bandpass', 700, 420, 3, pk * 1.2, pn, .15);
      tone(t, .25, 'sine', 1046, 880, .01, pn, .25);
    } else {
      nz(t, .14, 'bandpass', R(2800, 3200), R(1350, 1550), 2.2, pk, pn, .1);
    }
  }
  /* hard carve 'shhhk' on each edge change */
  function edge(t, dir, s) {
    nz(t, .2, 'highpass', 5200, 3000, .7, .1, dir * .5, .15);
    nz(t, .12, 'bandpass', 1800, 900, 2, .06, dir * .4, 0);
  }

  /* ---- easter eggs ---- */
  function crackRun(t) {                     // 1. ice crack run: groan, then snap, then tinkle
    var d = .7;
    tone(t, d, 'triangle', 118, 66, .03, R(-.3, .3), .15);
    nz(t, d, 'lowpass', 420, 160, .8, .05, 0, 0);
    nz(t + d, .035, 'highpass', 4200, 2800, .7, .16, R(-.6, .6), .25);
    for (var i = 0; i < 4; i++) tone(t + d + .05 + i * .06 + R(0, .02), .35, 'sine', R(2200, 4600), 2100, .008, R(-.8, .8), .2);
  }
  function hockey(t) {                       // 2. hockey-stop spray scrape
    nz(t, 2.2, 'bandpass', 3200, 1300, 1.2, .07, 0, .1);
    for (var i = 0; i < 8; i++) nz(t + R(.1, 2), .02, 'highpass', 5200, 4200, .6, .025, R(-.9, .9), 0);
  }
  function whirr(t, s) {                     // 3. spin whirr: speed up, then fade
    nz(t, 1.4, 'bandpass', 380, 2600, 7, .05 + .03 * s, 0, .2);
    tone(t, 1.4, 'sine', 300, 1200, .006, 0, 0);
  }
  function clickClick(t) {                   // 4. blade click-click toe-pick
    var pn = R(-.4, .4);
    tone(t, .012, 'square', 2900, 1900, .02, pn, 0);
    tone(t + .075, .012, 'square', 2600, 1700, .018, pn, 0);
    nz(t, .01, 'bandpass', 4000, 3000, 3, .05, pn, 0);
  }
  function glitch(t) {                       // 5. time-glitch: freeze for a beat, then fast-forward
    freezeUntil = t + .16;
    for (var i = 0; i < 7; i++) nz(t + .16 + i * .022, .02, 'bandpass', 1600 + i * 260, 900 + i * 300, 3, .05 * (1 - i / 9), R(-.3, .3), 0);
  }
  function chime(t) {                        // 6. distant clock chime
    for (var i = 0; i < 2; i++) {
      var tt = t + i * .55, pn = R(-.4, .4);
      tone(tt, 2.6, 'sine', 1318, 1290, .014, pn, .9);
      tone(tt, 2.2, 'sine', 1976, 1950, .006, pn, .9);
    }
  }
  function flourish(t) {                     // 7. figure-skate flourish swoosh
    nz(t, .9, 'bandpass', 480, 3800, 2.2, .07, R(-.5, .5), .12);
    tone(t + .1, .5, 'sine', 900, 1800, .008, 0, .1);
  }
  function pick(t, s) {
    var r = Math.floor(Math.random() * 6);
    if (r === 0 && s > .6) crackRun(t);
    else if (r === 1) clickClick(t);
    else if (r === 2) glitch(t);
    else if (r === 3) chime(t);
    else if (r === 4) flourish(t);
    else whirr(t, s);
  }

  Loco.mods['chrono'] = {
    cam: { bob: .4, roll: 1.2, shake: 0 },

    start: function (ac_, out, u) {
      ac = ac_; O = out; U = u; alive = true; ends = [];
      hp = 0; hsign = 0; tk = 0; tkN = 0; side = 0; lastEdge = -9; egg = R(18, 50); spPrev = 0; maxAir = 0; freezeUntil = 0;
      W = U.noise(ac, 'white', 2); P = U.noise(ac, 'pink', 2);
      rev = U.reverb(ac, 2.6, 2.4); revIn = ac.createGain(); revG = ac.createGain(); revG.gain.value = .3;
      revIn.connect(rev); rev.connect(revG); revG.connect(O);

      scr = loop(W); scrBP = ac.createBiquadFilter(); scrBP.type = 'bandpass'; scrBP.frequency.value = 900; scrBP.Q.value = 4;
      scrG = ac.createGain(); scrG.gain.value = 0; scrP = ac.createStereoPanner();
      scr.connect(scrBP); scrBP.connect(scrG); scrG.connect(scrP); scrP.connect(O);

      hiss = loop(P); hissHP = ac.createBiquadFilter(); hissHP.type = 'highpass'; hissHP.frequency.value = 2600;
      hissG = ac.createGain(); hissG.gain.value = 0; hiss.connect(hissHP); hissHP.connect(hissG); hissG.connect(O);

      hum = ac.createOscillator(); hum.type = 'sawtooth'; hum.frequency.value = 58;
      humLP = ac.createBiquadFilter(); humLP.type = 'lowpass'; humLP.frequency.value = 260; humLP.Q.value = 1.5;
      humG = ac.createGain(); humG.gain.value = 0; hum.connect(humLP); humLP.connect(humG); humG.connect(O); hum.start();

      ringG = ac.createGain(); ringG.gain.value = 0; ringG.connect(O); ringO = [];
      for (var i = 0; i < RINGF.length; i++) { var o = ac.createOscillator(); o.type = 'sine'; o.frequency.value = RINGF[i]; o.connect(ringG); o.start(); ringO.push(o); }

      air = loop(W); airBP = ac.createBiquadFilter(); airBP.type = 'bandpass'; airBP.frequency.value = 900; airBP.Q.value = .7;
      airG = ac.createGain(); airG.gain.value = 0; air.connect(airBP); airBP.connect(airG); airG.connect(O);
    },

    update: function (st) {
      if (!alive) return;
      var t = now(), dt = st.dt, s = st.sp, c = st.c, T = Math.abs(st.turn), frz = t < freezeUntil;
      var k = frz ? 0 : c, aw = cl(st.air * 1.2, 0, 1);
      if (st.air > maxAir) maxAir = st.air;

      // continuous layers
      setT(scrG.gain, k * (.012 + .034 * s + .03 * T), .08);
      setT(scrBP.frequency, 700 + 2600 * s + 500 * T, .1);
      setT(scrP.pan, cl(st.turn * .7, -1, 1), .12);
      setT(hissG.gain, k * .012 * s * s, .1);
      setT(hissHP.frequency, 2600 + 2400 * s, .1);
      setT(hum.frequency, 58 + 120 * s, .2);
      setT(humLP.frequency, 260 + 420 * s, .15);
      setT(humG.gain, k * .008 * s, .15);
      setT(ringG.gain, k * .0028 * (.3 + .7 * s), .25);
      setT(airG.gain, frz ? 0 : (.004 * s + .05 * s * aw), .15);
      setT(airBP.frequency, 500 + 1400 * s + 600 * aw, .2);

      // turn direction change = edge change: hard carve
      var ns = st.turn > .25 ? 1 : (st.turn < -.25 ? -1 : 0);
      if (ns && side && ns !== side && k > .3 && s > .08 && t - lastEdge > .4) { edge(t, ns, s); lastEdge = t; }
      if (ns) side = ns;

      // rhythmic 'shff-shff' push, half-strokes per second proportional to speed
      if (!frz && c > .5 && s > .05) {
        hp += dt * 3.2 * s;
        if (hp >= 1) { hp -= 1; hsign ^= 1; stroke(t, hsign === 0, s); }
      }

      // clock tick under everything
      tk += dt;
      if (tk >= 1) { tk -= 1; tkN++; tone(t, .03, 'sine', tkN & 1 ? 2400 : 1900, 1500, .006, 0, 0); }

      // easter egg countdown (runs only while in contact)
      if (!frz && k > .3) { egg -= dt * k; if (egg <= 0) { egg = R(18, 50); pick(t, s); } }

      // state-triggered eggs
      if (spPrev - s > .01 && s < .45 && k > .5 && t - hockeyCool > 12) { hockeyCool = t; hockey(t); }
      spPrev = s;
      if (T > .9 && s > .2 && k > .5) { spinT += dt; if (spinT > .8 && t - whirrCool > 8) { whirrCool = t; spinT = 0; whirr(t, s); } }
      else spinT = 0;
    },

    jump: function () {
      if (!alive) return; var t = now();
      nz(t, .07, 'bandpass', 3600, 2000, 3, .09, 0, .05);   // toe-pick scratch
      tone(t, .9, 'sine', 2650, 2620, .018, 0, .35);         // blade ring
      tone(t + .01, .6, 'sine', 3975, 3940, .006, 0, .3);
    },

    land: function (st, imp) {
      if (!alive) return; var t = now(); imp = cl(imp || 0, 0, 1);
      var longAir = maxAir > .8; maxAir = 0;
      nz(t, .03, 'highpass', 2400, 1800, .8, .1 + .08 * imp, 0, .05);          // 'tchk' blade bite
      tone(t, .06, 'sine', 1400, 900, .03 + .05 * imp, 0, 0);
      nz(t + .005, .03, 'bandpass', 1500, 900, 6, .05 + .07 * imp, R(-.5, .5), .1); // ice crack
      for (var i = 0; i < 4; i++) tone(t + .02 + i * .04 + R(0, .02), .3, 'sine', R(2600, 4800), 2400, .006 + .01 * imp, R(-.6, .6), .25); // tinkle
      if (longAir || imp > .85) flourish(t + .1);
    },

    stop: function () {
      if (!alive) return; alive = false; ends = [];
      [scr, hiss, air].forEach(function (n) { try { n.stop(); } catch (e) {} });
      [hum].concat(ringO).forEach(function (n) { try { n.stop(); } catch (e) {} });
      [scr, scrBP, scrG, scrP, hiss, hissHP, hissG, hum, humLP, humG, ringG, air, airBP, airG, revIn, rev, revG].concat(ringO).forEach(function (n) { try { n.disconnect(); } catch (e) {} });
      ringO = [];
    }
  };
})();
