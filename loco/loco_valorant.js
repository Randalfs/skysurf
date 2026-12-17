/* Tactical operator (valorant theme): rubber-soled sneakers sliding on polished tile / concrete.
   Continuous layers: (1) rubber friction hiss (pans and carves with turn), (2) squeak tone (pitch rises with turn),
   (3) fabric/gear rustle with slow LFO, (4) air whoosh (speed + airtime), (5) floor rumble.
   Soft footfall taps at a speed-proportional rate; they fade out as the slide takes over (slideAmt).
   jump(): gear rattle + breath-less cloth swish. land(): rubber slap + sole thump + roll-out.
   Easter eggs:
     E1 long squeaky slide-stop drag (speed drops below 0.3 after a fast slide)
     E2 gear-clip jingle (four tinks on the belt clip, every ~20-50 s of contact)
     E3 velcro rip (crackly bandpass tear, every ~45-90 s of contact)
     E4 radio click-in with comms static (first time speed passes 0.85, 40% chance, 30 s cooldown)
     E5 sneaker squeak solo (sharp turn start at speed, 1 in 6, 6 s cooldown)
     E6 magazine-pouch rattle (after a long airtime > 0.8 s, 50% on landing)
     E7 tiny stumble scuff (rare, every ~40-80 s of fast contact; also drops the next two taps)
     E8 wrong-note double tap (1 in 12 taps gets a dull second tap)
     E9 floor crack / tile joint thump (speed crosses 0.9, 35% chance, re-armed below 0.75) */
(function () {
  var M = { cam: { bob: 0.5, roll: 0.8, shake: 0.15 }, start: start, update: update, jump: jump, land: land, stop: stop };
  Loco.mods['valorant'] = M;

  var A = null, OUT = null, W = null, REV = null, SEND = null, dead = true, nodes = [];
  var hBP, hG, hPan, sqOsc, sqBP, sqG, rBP, rG, lfoG, wLP, wG, rumLP, rumG;
  var ph = 0, cdClip = 30, cdVel = 60, cdStum = 50, lastDrag = -99, lastRadio = -99, lastSolo = -99;
  var peakSp = 0, armCrack = true, armRadio = true, wasTurn = false, stumbleHold = 0;

  function clamp(x, a, b) { return x < a ? a : (x > b ? b : x); }
  function ramp(p, v, tc) { p.setTargetAtTime(v, A.currentTime, tc); }
  function kill(list) { for (var i = 0; i < list.length; i++) { try { list[i].disconnect(); } catch (e) {} } }

  /* short filtered noise burst; optional filter sweep to `sweep` over dur */
  function burst(t, dur, peak, f, q, type, pan, sweep) {
    var s = A.createBufferSource(); s.buffer = W;
    var fl = A.createBiquadFilter(); fl.type = type || 'bandpass'; fl.Q.value = q || 1;
    fl.frequency.setValueAtTime(f, t); if (sweep) fl.frequency.linearRampToValueAtTime(sweep, t + dur);
    var g = A.createGain(), p = A.createStereoPanner(); p.pan.value = clamp(pan || 0, -1, 1);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(fl); fl.connect(g); g.connect(p); p.connect(OUT); g.connect(SEND);
    s.start(t, Math.random() * 0.8, dur + 0.02); s.stop(t + dur + 0.03);
    var L = [s, fl, g, p]; s.onended = function () { kill(L); };
  }
  /* noise gated on/off in `steps` random segments (velcro, comms static, magazine rattle) */
  function gated(t, dur, f, q, peak, steps, pan) {
    var s = A.createBufferSource(); s.buffer = W;
    var fl = A.createBiquadFilter(); fl.type = 'bandpass'; fl.frequency.value = f; fl.Q.value = q;
    var g = A.createGain(), p = A.createStereoPanner(); p.pan.value = clamp(pan || 0, -1, 1);
    g.gain.setValueAtTime(0.0001, t);
    for (var i = 0; i < steps; i++) g.gain.linearRampToValueAtTime(Math.random() < 0.6 ? peak * (0.3 + 0.7 * Math.random()) : 0.0001, t + dur * (i + 0.8) / steps);
    g.gain.linearRampToValueAtTime(0.0001, t + dur);
    s.connect(fl); fl.connect(g); g.connect(p); p.connect(OUT); g.connect(SEND);
    s.start(t, Math.random() * 0.8, dur + 0.02); s.stop(t + dur + 0.03);
    var L = [s, fl, g, p]; s.onended = function () { kill(L); };
  }
  /* pitch-gliding tone through a bandpass (sole squeal, squeak solo, slide-stop drag) */
  function squeal(t, dur, f0, f1, peak, q, pan, wave) {
    var o = A.createOscillator(); o.type = wave || 'sawtooth';
    o.frequency.setValueAtTime(f0, t); o.frequency.linearRampToValueAtTime(f1, t + dur);
    var fl = A.createBiquadFilter(); fl.type = 'bandpass'; fl.Q.value = q;
    fl.frequency.setValueAtTime(f0, t); fl.frequency.linearRampToValueAtTime(f1, t + dur);
    var g = A.createGain(), p = A.createStereoPanner(); p.pan.value = clamp(pan || 0, -1, 1);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + 0.03);
    g.gain.setValueAtTime(peak, t + dur * 0.8); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(fl); fl.connect(g); g.connect(p); p.connect(OUT); g.connect(SEND);
    o.start(t); o.stop(t + dur + 0.05);
    var L = [o, fl, g, p]; o.onended = function () { kill(L); };
  }
  /* small metal tink (gear clip) */
  function tink(f, t, peak, pan, dec) {
    var o = A.createOscillator(); o.type = 'sine'; o.frequency.value = f;
    var g = A.createGain(), p = A.createStereoPanner(); p.pan.value = clamp(pan || 0, -1, 1);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, t + dec);
    o.connect(g); g.connect(p); p.connect(OUT); g.connect(SEND);
    o.start(t); o.stop(t + dec + 0.02);
    var L = [o, g, p]; o.onended = function () { kill(L); };
  }

  /* one footfall: rubber tap + sole thud, rare wrong-note double (E8) */
  function tap(t, sp, slideAmt, turn, c) {
    if (stumbleHold > 0) { stumbleHold--; return; }
    var lvl = 0.03 * (1 - 0.8 * slideAmt) * (1 - 0.5 * sp) * c;
    var pan = (Math.random() * 2 - 1) * 0.4 + clamp(turn * 0.3, -0.3, 0.3);
    burst(t, 0.03, lvl, 1100 + Math.random() * 700, 1.4, 'bandpass', pan);
    burst(t, 0.06, lvl * 0.7, 190 + Math.random() * 60, 1, 'lowpass', pan * 0.5);
    if (Math.random() < 1 / 12) burst(t + 0.075, 0.03, lvl * 0.6, 620 + Math.random() * 200, 1.2, 'bandpass', -pan); // E8
  }

  /* ---- easter eggs ---- */
  function slideStopDrag(t) { squeal(t, 1.5, 1750, 520, 0.03, 8, -0.2, 'sawtooth'); gated(t + 0.05, 1.3, 2400, 2.5, 0.012, 30, -0.2); } // E1
  function gearClip(t) { // E2
    var f = [2620, 3340, 2190, 3910];
    for (var i = 0; i < 4; i++) tink(f[i], t + i * 0.045, 0.03 * (1 - i * 0.12), i % 2 ? 0.4 : -0.4, 0.12);
    burst(t, 0.012, 0.05, 4200, 8, 'bandpass', 0.1);
  }
  function velcro(t) { gated(t, 0.42, 3900, 0.8, 0.06, 34, 0.3); } // E3
  function radioIn(t) { // E4
    tink(1800, t, 0.04, 0, 0.012);
    gated(t + 0.02, 0.7, 2600, 0.7, 0.03, 70, 0);
    burst(t + 0.74, 0.01, 0.06, 2400, 3, 'bandpass', 0);
  }
  function squeakSolo(t) { // E5
    var p = (Math.random() * 2 - 1) * 0.5;
    squeal(t, 0.09, 1150, 2350, 0.02, 10, p, 'sine');
    squeal(t + 0.13, 0.07, 1500, 2750, 0.016, 10, p, 'sine');
  }
  function magRattle(t, imp) { gated(t, 0.3, 3100, 2.2, 0.04 + 0.05 * imp, 9, 0.2); } // E6
  function stumble(t) { // E7
    burst(t, 0.2, 0.06, 2600, 1.1, 'bandpass', 0, 380);
    burst(t + 0.16, 0.07, 0.08, 150, 1, 'lowpass', 0);
    stumbleHold = 2;
  }
  function crack(t) { // E9
    burst(t, 0.018, 0.11, 950, 2.5, 'bandpass', 0);
    burst(t + 0.01, 0.14, 0.08, 110, 0.9, 'lowpass', 0);
  }

  function start(ac, out, U) {
    stop();
    A = ac; OUT = out; dead = false; nodes = [];
    W = U.noise(ac, 'white', 1);
    REV = U.reverb(ac, 1.6, 3); SEND = A.createGain(); SEND.gain.value = 0.22; SEND.connect(REV); REV.connect(OUT);
    nodes.push(REV, SEND);

    // 1 rubber friction hiss
    var h = U.loopNoise(ac, 'white', 2);
    hBP = A.createBiquadFilter(); hBP.type = 'bandpass'; hBP.frequency.value = 2000; hBP.Q.value = 0.9;
    hG = A.createGain(); hG.gain.value = 0; hPan = A.createStereoPanner();
    h.connect(hBP); hBP.connect(hG); hG.connect(hPan); hPan.connect(OUT);
    nodes.push(h, hBP, hG, hPan);

    // 2 squeak tone (pitch rises with turn)
    sqOsc = A.createOscillator(); sqOsc.type = 'sawtooth'; sqOsc.frequency.value = 600;
    sqBP = A.createBiquadFilter(); sqBP.type = 'bandpass'; sqBP.frequency.value = 1100; sqBP.Q.value = 9;
    sqG = A.createGain(); sqG.gain.value = 0;
    sqOsc.connect(sqBP); sqBP.connect(sqG); sqG.connect(OUT); sqOsc.start();
    nodes.push(sqOsc, sqBP, sqG);

    // 3 fabric / gear rustle with slow LFO wobble
    var r = U.loopNoise(ac, 'white', 2);
    rBP = A.createBiquadFilter(); rBP.type = 'bandpass'; rBP.frequency.value = 4200; rBP.Q.value = 1.1;
    rG = A.createGain(); rG.gain.value = 0;
    var lfo = A.createOscillator(); lfo.frequency.value = 3.1;
    lfoG = A.createGain(); lfoG.gain.value = 0;
    lfo.connect(lfoG); lfoG.connect(rG.gain); lfo.start();
    r.connect(rBP); rBP.connect(rG); rG.connect(OUT);
    nodes.push(r, rBP, rG, lfo, lfoG);

    // 4 air whoosh (speed + airtime)
    var w = U.loopNoise(ac, 'pink', 3);
    wLP = A.createBiquadFilter(); wLP.type = 'lowpass'; wLP.frequency.value = 600; wLP.Q.value = 0.7;
    wG = A.createGain(); wG.gain.value = 0;
    w.connect(wLP); wLP.connect(wG); wG.connect(OUT);
    nodes.push(w, wLP, wG);

    // 5 floor rumble
    var b = U.loopNoise(ac, 'brown', 3);
    rumLP = A.createBiquadFilter(); rumLP.type = 'lowpass'; rumLP.frequency.value = 150; rumLP.Q.value = 0.8;
    rumG = A.createGain(); rumG.gain.value = 0;
    b.connect(rumLP); rumLP.connect(rumG); rumG.connect(OUT);
    nodes.push(b, rumLP, rumG);

    ph = 0; cdClip = 20 + Math.random() * 30; cdVel = 45 + Math.random() * 45; cdStum = 40 + Math.random() * 40;
    lastDrag = -99; lastRadio = -99; lastSolo = -99; peakSp = 0; armCrack = true; armRadio = true; wasTurn = false; stumbleHold = 0;
  }

  function update(s) {
    if (!A || dead) return;
    var sp = s.sp, c = s.c, tu = s.turn, tr = Math.abs(tu), t = s.t, now = A.currentTime, dtc = s.dt * c;

    // 1 hiss: louder with speed, carves brighter when turning, pans with turn
    ramp(hG.gain, c * (0.012 + 0.05 * sp), 0.12);
    ramp(hBP.frequency, 1600 + 2600 * sp + 1100 * tr, 0.12);
    ramp(hPan.pan, clamp(tu * 0.6, -0.6, 0.6), 0.15);

    // 2 squeak: only while turning at speed, pitch rises with turn rate
    ramp(sqOsc.frequency, 600 + 1200 * tr, 0.08);
    ramp(sqBP.frequency, 1100 + 1900 * tr, 0.08);
    ramp(sqG.gain, c * sp * tr * tr * 0.02, 0.1);

    // 3 rustle with LFO depth proportional to its level (no negative gain)
    var rb = c * (0.01 + 0.03 * sp);
    ramp(rG.gain, rb, 0.15); ramp(lfoG.gain, 0.5 * rb, 0.15);
    ramp(rBP.frequency, 4200 + 1400 * sp, 0.2);

    // 4 whoosh: speed while sliding, stronger while airborne
    var airAmt = s.air > 0 ? clamp(s.air / 0.8, 0, 1) : 0;
    ramp(wG.gain, c * 0.004 * sp + (1 - c) * (0.02 + 0.12 * sp * sp + 0.06 * airAmt), 0.15);
    ramp(wLP.frequency, 500 + 1500 * sp + 1200 * airAmt, 0.2);

    // 5 rumble
    ramp(rumG.gain, c * sp * 0.09, 0.15); ramp(rumLP.frequency, 120 + 90 * sp, 0.3);

    M.cam.shake = 0.12 + 0.3 * sp * c;

    // footfall taps: rate proportional to speed, fading as the slide takes over
    var slideAmt = clamp((sp - 0.35) * 2.2, 0, 1);
    if (c > 0.05 && sp > 0.03) {
      ph += s.dt * (1.6 + 6.4 * sp);
      if (ph >= 1) { ph -= 1; tap(now + 0.004, sp, slideAmt, tu, c); }
    }

    // random easter-egg countdowns (only tick while in contact)
    cdClip -= dtc; if (cdClip <= 0) { cdClip = 20 + Math.random() * 30; gearClip(now); }
    cdVel -= dtc; if (cdVel <= 0) { cdVel = 45 + Math.random() * 45; velcro(now); }
    if (sp > 0.4) { cdStum -= dtc; if (cdStum <= 0) { cdStum = 40 + Math.random() * 40; if (Math.random() < 0.7) stumble(now); } }

    // state-triggered easter eggs
    if (sp < 0.3) { // E1: a fast slide has just come down to a stop
      if (peakSp > 0.5 && c > 0.5 && t - lastDrag > 5) { lastDrag = t; slideStopDrag(now); }
      peakSp = sp;
    } else if (sp > peakSp) peakSp = sp;
    if (sp > 0.9) { // E9: crossing into high speed over a tile joint
      if (armCrack) { armCrack = false; if (c > 0.5 && Math.random() < 0.35) crack(now); }
    } else if (sp < 0.75) armCrack = true;
    if (sp > 0.85) { // E4: comms radio clicks in when speed passes 0.85
      if (armRadio) { armRadio = false; if (t - lastRadio > 30 && Math.random() < 0.4) { lastRadio = t; radioIn(now); } }
    } else if (sp < 0.6) armRadio = true;
    if (tr > 0.7) { // E5: squeak solo on a sharp turn start
      if (!wasTurn) { wasTurn = true; if (sp > 0.4 && c > 0.5 && t - lastSolo > 6 && Math.random() < 1 / 6) { lastSolo = t; squeakSolo(now); } }
    } else if (tr < 0.5) wasTurn = false;
  }

  function jump(s) {
    if (!A || dead) return;
    var t = A.currentTime + 0.002;
    // gear rattle: quick metallic ticks
    for (var i = 0; i < 5; i++) burst(t + i * 0.011, 0.018, 0.04 + 0.02 * Math.random(), 3200 + Math.random() * 2200, 6, 'bandpass', (i % 2 ? 0.6 : -0.6) * Math.random());
    // breath-less cloth swish, sweeping up
    burst(t, 0.24, 0.05, 900, 1.2, 'bandpass', 0, 2300);
    burst(t + 0.03, 0.14, 0.015, 1800, 3, 'bandpass', 0);
  }

  function land(s, imp) {
    if (!A || dead) return;
    imp = clamp(imp == null ? 0.5 : imp, 0, 1);
    var t = A.currentTime + 0.002;
    burst(t, 0.035, 0.1 + 0.12 * imp, 900, 1.5, 'bandpass', 0);      // rubber slap
    burst(t, 0.09, 0.08 + 0.12 * imp, 140, 0.9, 'lowpass', 0);       // sole thump
    burst(t + 0.03, 0.34, 0.03 + 0.05 * imp, 3000, 2, 'bandpass', 0, 600); // roll-out, sweeping down
    if (s.air > 0.8 && Math.random() < 0.5) magRattle(t + 0.05, imp); // E6
  }

  function stop() {
    dead = true;
    var list = nodes; nodes = [];
    // let the hub fade the output first, then stop the sources
    setTimeout(function () {
      for (var i = 0; i < list.length; i++) { try { list[i].stop(); } catch (e) {} }
      kill(list);
    }, 1000);
  }
})();
