/* Loco module 'rust': beat-up dirt motorbike on gravel wasteland.
   Engine: single-cylinder 4-stroke, firing rate = rpm/120 Hz, drives a sawtooth + sub sine through a lowpass.
   5-speed gearbox with hysteresis: rpm drops on each upshift (clunk + throttle-cut pop), revs blip on downshift.
   Layers: engine, exhaust burble (on lift-off), gravel spray hiss + carve scrape (turn), chain whine, air whir + wind.
   Rhythm: suspension thumps + creaks at a rate that follows speed.
   Easter eggs:
     1. GEAR SHIFT UP: clunk + throttle-cut pop (state: upshift)
     1b. GEAR SHIFT DOWN: rev-match blip + clunk (state: downshift)
     2. EXHAUST BACKFIRE: crack + pop, 30% on downshift, otherwise random every 25-60 s of contact
     3. ENGINE MISFIRE: three quick stutters of the throttle cut, random every 40-90 s
     4. CHAIN SLAP: tick-tick-tack of a loose chain, random every 20-50 s above 60% speed
     5. ROCK PING: a stone hits the frame, random every 30-70 s
     6. STALL COUGH: engine dies with a cough, starter whine, restart bang; random every 120-240 s below 35% speed
     7. HORN BEEP: two rare beeps, random every 180-300 s
     8. KICKSTAND CLANK: metal clank + rattle when slowing from speed to a stop (state: stop)
     9. WRONG BEAT: 1 in 12 suspension thumps gets a doubled, higher clack
*/
(function () {
  var M = { cam: { bob: .35, roll: .6, shake: 1.2 } };
  var ac = null, out = null, G = null, NB = null;
  var GLO = [0, .13, .28, .45, .66], GHI = [.15, .31, .48, .68, 1.01];
  var EGG_LO = [25, 40, 20, 30, 120, 180], EGG_HI = [60, 90, 50, 70, 240, 300];
  var egg = [], gear = 0, rpmS = .3, prevSp = 0, liftS = 0, bumpPh = 0, lastShift = -9, wasFast = false;

  function rnd(a, b) { return a + Math.random() * (b - a); }
  function clamp(x, a, b) { return x < a ? a : (x > b ? b : x); }
  function noise() {
    if (NB) return NB;
    var n = Math.floor(ac.sampleRate * 2);
    NB = ac.createBuffer(1, n, ac.sampleRate);
    var d = NB.getChannelData(0);
    for (var i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    return NB;
  }
  function freeOnEnd(src, nodes) {
    src.onended = function () { for (var i = 0; i < nodes.length; i++) { try { nodes[i].disconnect(); } catch (e) {} } };
  }

  /* one-shot pitched tone (sine/triangle/square/sawtooth) with a short decay */
  function tone(type, f0, f1, dur, peak, pan, delay) {
    if (!G) return;
    var t = ac.currentTime + (delay || 0);
    var o = ac.createOscillator(), g = ac.createGain(), p = ac.createStereoPanner();
    o.type = type; o.frequency.setValueAtTime(f0, t);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + .003); g.gain.setTargetAtTime(0, t + .003, dur / 4);
    p.pan.value = clamp(pan || 0, -1, 1);
    o.connect(g); g.connect(p); p.connect(out);
    o.start(t); o.stop(t + dur * 1.5 + .05);
    freeOnEnd(o, [o, g, p]);
  }

  /* one-shot filtered noise burst (grit, crack, rattle) */
  function burst(type, f, q, dur, peak, pan, delay, f2) {
    if (!G) return;
    var t = ac.currentTime + (delay || 0);
    var s = ac.createBufferSource(), fl = ac.createBiquadFilter(), g = ac.createGain(), p = ac.createStereoPanner();
    s.buffer = noise(); fl.type = type; fl.Q.value = q || 1; fl.frequency.setValueAtTime(f, t);
    if (f2) fl.frequency.exponentialRampToValueAtTime(f2, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + .002); g.gain.setTargetAtTime(0, t + .002, dur / 4);
    p.pan.value = clamp(pan || 0, -1, 1);
    s.connect(fl); fl.connect(g); g.connect(p); p.connect(out);
    s.start(t, Math.random() * 1.5, dur * 2 + .05);
    freeOnEnd(s, [s, fl, g, p]);
  }

  /* engine throttle-cut: gain dips to `level` and ramps back to full over `dur` */
  function cutAt(t, level, dur) {
    G.cut.gain.cancelScheduledValues(t);
    G.cut.gain.setValueAtTime(level, t);
    G.cut.gain.linearRampToValueAtTime(1, t + dur);
  }

  /* EGG 1: gear shifts */
  function shiftUp() {
    if (!G) return;
    var t = ac.currentTime;
    tone('sine', 150, 55, .14, .16, rnd(-.2, .2));            // GEAR SHIFT UP: dog-ring clunk
    burst('bandpass', 700, 2, .04, .05, 0);
    cutAt(t, .08, .09);                                        // throttle-cut pop
    burst('highpass', 2600, 1, .02, .05, 0);
  }
  function shiftDown() {
    if (!G) return;
    tone('triangle', 230, 420, .1, .06, 0, .02);              // GEAR SHIFT DOWN: rev-match blip
    tone('sine', 120, 70, .1, .12, rnd(-.2, .2), .03);        // clunk
    if (Math.random() < .3) backfire();                        // EGG 2 on downshift
  }

  /* EGG 2: exhaust backfire */
  function backfire() {
    if (!G) return;
    var t = ac.currentTime;
    burst('highpass', 2200, 1, .05, .22, rnd(-.3, .3), 0);    // crack
    tone('sine', 190, 55, .14, .2, 0, 0);                      // pop body
    burst('bandpass', 900, 1.5, .08, .12, 0, .09);            // echo of the pop
    cutAt(t, .05, .12);
  }

  /* EGG 3: engine misfire, three stutters */
  function misfire() {
    if (!G) return;
    var t = ac.currentTime;
    G.cut.gain.cancelScheduledValues(t);
    G.cut.gain.setValueAtTime(1, t);
    for (var k = 0; k < 3; k++) {
      var s = t + .05 + k * .09;
      G.cut.gain.setValueAtTime(.12, s);
      G.cut.gain.linearRampToValueAtTime(1, s + .04);
    }
    burst('highpass', 1800, 1, .02, .04, 0, .09);
  }

  /* EGG 4: loose chain slap at speed */
  function chainSlap() {
    if (!G) return;
    var p = rnd(-.7, .7);
    burst('bandpass', 2600, 4, .03, .12, p, 0);
    burst('bandpass', 2600, 4, .03, .10, p, .035);
    burst('bandpass', 2200, 3, .04, .14, p, .07);             // tick-tick-tack
    tone('triangle', 1900, 1200, .05, .04, p, 0);
  }

  /* EGG 5: stone pinging off the frame */
  function rockPing() {
    if (!G) return;
    var p = rnd(-.7, .7);
    tone('sine', 2400, 1900, .16, .06, p, 0);
    burst('highpass', 3000, 1, .03, .05, p, 0);
  }

  /* EGG 6: stalled engine cough, starter whine, restart bang */
  function stall() {
    if (!G) return;
    var t = ac.currentTime;
    burst('bandpass', 320, 2, .3, .22, 0, 0, 110);            // cough
    tone('sine', 110, 80, .12, .14, 0, .05);
    G.cut.gain.cancelScheduledValues(t);
    G.cut.gain.setValueAtTime(1, t);
    G.cut.gain.setValueAtTime(0, t + .08);                     // engine dies
    G.cut.gain.setValueAtTime(0, t + .5);
    G.cut.gain.linearRampToValueAtTime(1, t + 1.0);            // catches again
    tone('sawtooth', 180, 420, .45, .025, 0, .5);              // starter motor whine
    burst('highpass', 1800, 1, .04, .12, 0, .95);              // restart bang
  }

  /* EGG 7: horn beep-beep */
  function horn() {
    if (!G) return;
    tone('square', 520, 520, .13, .035, 0, 0);
    tone('square', 520, 520, .13, .035, 0, .2);
  }

  /* EGG 8: kickstand clank + rattle */
  function kickstand() {
    if (!G) return;
    var p = rnd(-.4, .4);
    tone('sine', 1250, 1180, .14, .08, p, 0);
    tone('triangle', 1870, 1700, .09, .05, p, .01);
    burst('bandpass', 2600, 8, .02, .05, p, .08);
    burst('bandpass', 2400, 8, .02, .04, p, .12);
    burst('bandpass', 2800, 8, .02, .035, p, .17);
  }

  var EGG_FN = [backfire, misfire, chainSlap, rockPing, stall, horn];

  /* rhythm: suspension thump, sometimes a creak; EGG 9 wrong beat */
  function creak() { burst('bandpass', rnd(900, 1800), 6, .12, rnd(.02, .04), rnd(-.6, .6), .01, rnd(600, 1000)); }
  function thump(sp, turn) {
    if (!G) return;
    var f = rnd(80, 135), lv = rnd(.035, .07) * (.5 + .5 * sp), p = rnd(-.5, .5) - turn * .15;
    tone('sine', f, f * .55, .12, lv, p, 0);
    if (Math.random() < 1 / 12) tone('triangle', f * 1.9, f * 1.2, .05, lv * .8, p, .06); // EGG 9: wrong beat
    if (Math.random() < .3) creak();
  }

  M.start = function (a, o, U) {
    ac = a; out = o; NB = null; G = {};
    gear = 0; rpmS = .3; prevSp = 0; liftS = 0; bumpPh = 0; lastShift = -9; wasFast = false;
    egg = []; for (var i = 0; i < 6; i++) egg.push(rnd(EGG_LO[i], EGG_HI[i]));
    var n = noise();

    // L1 engine: sawtooth + sub, lowpass, throttle-cut, level
    G.eng = ac.createOscillator(); G.eng.type = 'sawtooth'; G.eng.frequency.value = 60;
    G.sub = ac.createOscillator(); G.sub.type = 'sine'; G.sub.frequency.value = 30;
    G.engLP = ac.createBiquadFilter(); G.engLP.type = 'lowpass'; G.engLP.frequency.value = 400; G.engLP.Q.value = 3;
    G.cut = ac.createGain(); G.cut.gain.value = 1;
    G.engLvl = ac.createGain(); G.engLvl.gain.value = 0;
    G.eng.connect(G.engLP); G.engLP.connect(G.cut); G.sub.connect(G.cut); G.cut.connect(G.engLvl); G.engLvl.connect(out);

    // L2 exhaust burble: noise bandpass, opens on lift-off
    G.burSrc = ac.createBufferSource(); G.burSrc.buffer = n; G.burSrc.loop = true;
    G.burBP = ac.createBiquadFilter(); G.burBP.type = 'bandpass'; G.burBP.frequency.value = 180; G.burBP.Q.value = 2.5;
    G.burG = ac.createGain(); G.burG.gain.value = 0;
    G.burSrc.connect(G.burBP); G.burBP.connect(G.burG); G.burG.connect(out);

    // L3 gravel: spray hiss (speed) + carve scrape (turn), panned
    G.grvSrc = ac.createBufferSource(); G.grvSrc.buffer = n; G.grvSrc.loop = true;
    G.grvHP = ac.createBiquadFilter(); G.grvHP.type = 'highpass'; G.grvHP.frequency.value = 1200;
    G.hissG = ac.createGain(); G.hissG.gain.value = 0;
    G.carveBP = ac.createBiquadFilter(); G.carveBP.type = 'bandpass'; G.carveBP.frequency.value = 1500; G.carveBP.Q.value = 1.2;
    G.carveG = ac.createGain(); G.carveG.gain.value = 0;
    G.pan = ac.createStereoPanner(); G.pan.pan.value = 0;
    G.grvSrc.connect(G.grvHP); G.grvHP.connect(G.hissG); G.hissG.connect(G.pan);
    G.grvSrc.connect(G.carveBP); G.carveBP.connect(G.carveG); G.carveG.connect(G.pan);
    G.pan.connect(out);

    // L4 chain whine: triangle that climbs with rpm
    G.chOsc = ac.createOscillator(); G.chOsc.type = 'triangle'; G.chOsc.frequency.value = 340;
    G.chG = ac.createGain(); G.chG.gain.value = 0;
    G.chOsc.connect(G.chG); G.chG.connect(out);

    // L5 air: wheel whir spins down after landing, plus wind
    G.airOsc = ac.createOscillator(); G.airOsc.type = 'sine'; G.airOsc.frequency.value = 200;
    G.airG = ac.createGain(); G.airG.gain.value = 0;
    G.wndSrc = ac.createBufferSource(); G.wndSrc.buffer = n; G.wndSrc.loop = true;
    G.wndLP = ac.createBiquadFilter(); G.wndLP.type = 'lowpass'; G.wndLP.frequency.value = 900;
    G.wndG = ac.createGain(); G.wndG.gain.value = 0;
    G.airOsc.connect(G.airG); G.airG.connect(out);
    G.wndSrc.connect(G.wndLP); G.wndLP.connect(G.wndG); G.wndG.connect(out);

    G.eng.start(); G.sub.start(); G.chOsc.start(); G.airOsc.start();
    G.burSrc.start(0, Math.random() * 1.5); G.grvSrc.start(0, Math.random() * 1.5); G.wndSrc.start(0, Math.random() * 1.5);
  };

  M.update = function (st) {
    if (!G) return;
    var dt = st.dt > 0 ? st.dt : 1 / 60, sp = clamp(st.sp, 0, 1), c = clamp(st.c, 0, 1), air = st.air > 0 ? st.air : 0;
    var turn = clamp(st.turn || 0, -1, 1), tt = st.t, T = ac.currentTime, airB = air > .02 ? 1 : 0;

    // gearbox with hysteresis; shifts only while in contact
    if (c > .2 && tt - lastShift > .6) {
      if (gear < 4 && sp > GHI[gear] + .01) { gear++; lastShift = tt; shiftUp(); }
      else if (gear > 0 && sp < GLO[gear] - .02) { gear--; lastShift = tt; shiftDown(); }
    }

    // rpm within the current gear; revs flare with air time
    var lo = GLO[gear], hi = GHI[gear];
    var rpmT = .25 + .75 * clamp((sp - lo) / (hi - lo), 0, 1);
    if (airB) rpmT = Math.min(1, rpmT + Math.min(.45, air * .6));
    rpmS += (rpmT - rpmS) * Math.min(1, dt * (airB ? 4 : 9));
    var fire = (1500 + rpmS * 7500) / 120;                     // firing Hz, single cylinder 4-stroke
    G.eng.frequency.setTargetAtTime(fire * 4, T, .04);
    G.sub.frequency.setTargetAtTime(fire * 2, T, .04);
    G.engLP.frequency.setTargetAtTime(260 + rpmS * 1200, T, .06);
    G.engLvl.gain.setTargetAtTime(clamp((.015 + .13 * rpmS * (.25 + .75 * sp)) * (c + .7 * airB), 0, .2), T, .08);

    // exhaust burble opens on lift-off
    var lift = (prevSp - sp) / dt; prevSp = sp;
    liftS += (clamp(lift * 4, 0, 1) * c - liftS) * Math.min(1, dt * 6);
    G.burG.gain.setTargetAtTime(c * (.015 + .1 * liftS) * (.4 + .6 * rpmS), T, .06);
    G.burBP.frequency.setTargetAtTime(160 + rpmS * 260, T, .1);

    // gravel spray and carve scrape
    G.hissG.gain.setTargetAtTime(c * Math.pow(sp, 1.4) * .11, T, .1);
    G.grvHP.frequency.setTargetAtTime(1200 + sp * 2600, T, .1);
    G.carveG.gain.setTargetAtTime(c * Math.abs(turn) * sp * sp * .07, T, .08);
    G.carveBP.frequency.setTargetAtTime(1500 + sp * 900, T, .1);
    G.pan.pan.setTargetAtTime(-turn * .3, T, .15);

    // chain whine
    G.chOsc.frequency.setTargetAtTime(330 + rpmS * 620 + sp * 90, T, .08);
    G.chG.gain.setTargetAtTime(c * sp * (.012 + .02 * rpmS), T, .1);

    // air whir (pitch falls with air time) and wind
    G.airOsc.frequency.setTargetAtTime(airB ? 760 - Math.min(air, 2) * 260 : 200, T, airB ? .05 : .3);
    G.airG.gain.setTargetAtTime(airB ? .03 * Math.min(1, air) : 0, T, airB ? .1 : .25);
    G.wndG.gain.setTargetAtTime(airB ? .045 * Math.min(1, air * .8) : 0, T, airB ? .2 : .25);

    // rhythm: suspension thumps, rate follows speed
    bumpPh += dt * c * Math.min(1, sp * 4) * (.3 + 3.5 * sp);
    if (bumpPh >= 1) { bumpPh -= 1; thump(sp, turn); }

    // EGG 8: kickstand clank when stopping from speed
    if (sp > .25) wasFast = true;
    if (wasFast && sp < .04) { wasFast = false; kickstand(); }

    // random eggs, counted down while in contact
    if (c > .5) {
      for (var i = 0; i < 6; i++) {
        egg[i] -= dt * c;
        if (egg[i] <= 0) {
          egg[i] = rnd(EGG_LO[i], EGG_HI[i]);
          if (i === 2 && sp < .6) continue;
          if (i === 4 && sp > .35) continue;
          EGG_FN[i]();
        }
      }
    }

    M.cam.shake = .6 + .6 * sp;
  };

  M.jump = function () {
    if (!G) return;
    var p = rnd(-.2, .2);
    burst('bandpass', 1400, 1.5, .08, .1, p, 0, 500);          // throttle snap
    burst('bandpass', 900, .8, .25, .07, p, .01, 300);          // gravel kick-out
    tone('sine', 110, 70, .25, .1, p, 0);                        // rear wheel launch
  };

  M.land = function (st, impact) {
    if (!G) return;
    var im = clamp(impact == null ? .5 : impact, 0, 1), p = rnd(-.2, .2), t = ac.currentTime;
    tone('sine', 75, 38, .3, .1 + .16 * im, p, 0);              // bottom-out thud
    tone('triangle', 240, 150, .12, .03 + .05 * im, p, 0);      // suspension compress
    for (var k = 0; k < 3; k++) burst('bandpass', rnd(1100, 2400), 2, .025, (.03 + .05 * im) * rnd(.6, 1), rnd(-.5, .5), .01 + k * .025);  // gravel crunch
    cutAt(t, .3, .08 + .1 * im);                                 // engine bogs on impact
    if (im > .7) burst('lowpass', 400, 1, .2, .12 * im, 0, 0, 200); // hard landing bang
  };

  M.stop = function () {
    if (!G) return;
    ['eng', 'sub', 'chOsc', 'airOsc', 'burSrc', 'grvSrc', 'wndSrc'].forEach(function (k) { try { G[k].stop(); } catch (e) {} });
    ['eng', 'sub', 'engLP', 'cut', 'engLvl', 'burSrc', 'burBP', 'burG', 'grvSrc', 'grvHP', 'hissG', 'carveBP', 'carveG', 'pan', 'chOsc', 'chG', 'airOsc', 'airG', 'wndSrc', 'wndLP', 'wndG'].forEach(function (k) { try { G[k].disconnect(); } catch (e) {} });
    G = null; NB = null;
  };

  Loco.mods['rust'] = M;
})();
