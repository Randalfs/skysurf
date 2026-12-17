/* loco_arcane.js: sorcerer gliding on a cushion of arcane energy (no footsteps).
   Continuous layers (5): gravity hum (pitch rises with speed), formant breath (formant follows turns),
   sizzling magic-air ribbons (AM sizzle), airwash (airborne only), carve scrape (turn x speed).
   Rhythm: orb-pulse beats at 6*sp Hz while in contact; crystal chime glissandi at a rate tied to speed.
   Easter eggs:
     E1 rune-activation ping triad (random, every 25-50 s of contact)
     E2 spell mis-cast fizzle (1 in 12 orb beats is replaced by a detuned fizzle)
     E3 phase-shift blink whoosh (speed crosses 0.75 upward, 8 s cooldown)
     E4 cat-like purr-rumble (random, every 40-90 s of contact)
     E5 gravity-well wow dive (first time air > 0.6 s in an airborne episode at speed > 0.3)
     E6 whispered phrase, formant sweep (random, every 60-120 s of contact)
     E7 crystal shatter tinkle (speed > 0.9 held for 3 s, 20 s cooldown)
*/
(function () {
  var ac = null, out = null, U = null, S = null;

  function clamp(x, a, b) { return x < a ? a : (x > b ? b : x); }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function filt(type, f, q) { var b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b; }
  function gainNode(v, dest) { var g = ac.createGain(); g.gain.value = v; if (dest) g.connect(dest); return g; }

  // short-lived stereo panner that disconnects itself after life seconds
  function panner(pan, dest, life) {
    var p = ac.createStereoPanner(); p.pan.value = pan; p.connect(dest || out);
    setTimeout(function () { try { p.disconnect(); } catch (e) {} }, (life || 1.2) * 1000);
    return p;
  }

  // one-shot sine/triangle with exponential decay and optional pitch glide to f1
  function ping(t, f0, f1, dur, peak, type, dest) {
    var o = ac.createOscillator(), g = ac.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(f0, t);
    if (f1) o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + Math.min(0.015, dur * 0.1));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(dest || out);
    o.start(t); o.stop(t + dur + 0.05);
    o.onended = function () { try { o.disconnect(); g.disconnect(); } catch (e) {} };
  }

  // one-shot band-passed noise burst with a frequency sweep f0 -> f1
  function burst(t, dur, peak, f0, f1, q, dest) {
    var s = ac.createBufferSource(), bp = ac.createBiquadFilter(), g = ac.createGain();
    s.buffer = S.white; bp.type = 'bandpass'; bp.Q.value = q;
    bp.frequency.setValueAtTime(f0, t); bp.frequency.linearRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(peak, t + dur * 0.25); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(bp); bp.connect(g); g.connect(dest || out);
    s.start(t, rnd(0, 1.2)); s.stop(t + dur + 0.05);
    s.onended = function () { try { s.disconnect(); bp.disconnect(); g.disconnect(); } catch (e) {} };
  }

  function chime(t, f, glide, peak, dur, dest) {
    ping(t, f, f * glide, dur, peak, 'sine', dest);
    ping(t + 0.02, f * 2.01, f * 2.01 * glide, dur * 0.6, peak * 0.3, 'sine', dest);
  }

  function orbBeat(sp) {
    var t = ac.currentTime;
    if (Math.random() < 1 / 12) { // E2 spell mis-cast fizzle: replaces the regular beat
      var fp = panner(rnd(-0.5, 0.5), out, 0.5);
      burst(t, 0.42, rnd(0.03, 0.05), 2600, 900, 14, fp);
      ping(t, 233, 150, 0.22, 0.022, 'sawtooth', fp);
      return;
    }
    var f = rnd(92, 124) * (1 + 0.35 * sp), p = panner(rnd(-0.6, 0.6), out, 0.5);
    ping(t, f, f * 0.5, 0.2, rnd(0.045, 0.075) * (0.4 + 0.6 * sp), 'sine', p);
    ping(t, f * 2.4, 0, 0.05, 0.01, 'triangle', p); // soft click
  }

  function runes(t) { // E1 rune-activation ping triad
    var n = [880, 1108.73, 1318.51];
    for (var i = 0; i < 3; i++) ping(t + i * 0.09, n[i], 0, 0.55, 0.05, 'sine', S.rev);
  }

  function blink(t) { // E3 phase-shift blink whoosh, sweeps left to right
    var p = panner(-0.9, out, 0.8);
    p.pan.setValueAtTime(-0.9, t); p.pan.linearRampToValueAtTime(0.9, t + 0.35);
    burst(t, 0.4, 0.09, 4200, 500, 2.5, p);
    ping(t, 1400, 260, 0.3, 0.04, 'sine', p);
  }

  function purr(t) { // E4 cat-like purr-rumble
    var o = ac.createOscillator(), lp = ac.createBiquadFilter(), g = ac.createGain();
    o.type = 'sawtooth'; o.frequency.setValueAtTime(26, t);
    lp.type = 'lowpass'; lp.Q.value = 2;
    lp.frequency.setValueAtTime(150, t); lp.frequency.linearRampToValueAtTime(260, t + 0.9); lp.frequency.linearRampToValueAtTime(150, t + 1.8);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.06, t + 0.5); g.gain.linearRampToValueAtTime(0.05, t + 1.8); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.4);
    o.connect(lp); lp.connect(g); g.connect(out);
    o.start(t); o.stop(t + 2.5);
    o.onended = function () { try { o.disconnect(); lp.disconnect(); g.disconnect(); } catch (e) {} };
  }

  function wowDrop(t, sp) { // E5 gravity-well wow dive
    var o = ac.createOscillator(), g = ac.createGain(), b = 170 + 120 * sp;
    o.type = 'triangle';
    o.frequency.setValueAtTime(b, t);
    o.frequency.exponentialRampToValueAtTime(b * 0.32, t + 1.1);
    o.frequency.exponentialRampToValueAtTime(b * 0.9, t + 1.9);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.1, t + 0.08); g.gain.linearRampToValueAtTime(0.08, t + 1.0); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.0);
    o.connect(g); g.connect(S.rev);
    o.start(t); o.stop(t + 2.1);
    o.onended = function () { try { o.disconnect(); g.disconnect(); } catch (e) {} };
  }

  function whisper(t) { // E6 whispered phrase: three formants gliding through vowels a-o-i
    var s = ac.createBufferSource(), g = ac.createGain(), k, bp;
    var fs = [[730, 1090, 2440], [570, 840, 2410], [270, 2290, 3010]];
    s.buffer = S.pink;
    for (k = 0; k < 3; k++) {
      bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 9;
      bp.frequency.setValueAtTime(fs[0][k], t);
      bp.frequency.linearRampToValueAtTime(fs[1][k], t + 0.8);
      bp.frequency.linearRampToValueAtTime(fs[2][k], t + 1.6);
      s.connect(bp); bp.connect(g);
    }
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.09, t + 0.3); g.gain.linearRampToValueAtTime(0.07, t + 1.8); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.3);
    g.connect(out);
    s.start(t, rnd(0, 1)); s.stop(t + 2.4);
    s.onended = function () { try { s.disconnect(); g.disconnect(); } catch (e) {} };
  }

  function shatter(t) { // E7 crystal shatter tinkle
    var p = panner(rnd(-0.8, 0.8), out, 1.2), i;
    burst(t, 0.12, 0.035, 6000, 4000, 1, p);
    for (i = 0; i < 6; i++) ping(t + 0.02 + i * rnd(0.03, 0.06), rnd(2400, 6400), 0, rnd(0.18, 0.5), rnd(0.012, 0.028), 'sine', p);
  }

  function gong(t, imp) { // landing: soft reverberant gong
    var base = rnd(150, 176), parts = [[1, 1, 3.6], [2.76, 0.45, 2.4], [5.4, 0.2, 1.3]], i;
    for (i = 0; i < parts.length; i++) ping(t, base * parts[i][0] * (1 + rnd(-0.003, 0.003)), 0, parts[i][2], (0.1 + 0.08 * imp) * parts[i][1], 'sine', S.rev);
  }

  function sparkle(t, imp) { // landing: sparkle burst
    var p = panner(rnd(-0.7, 0.7), S.rev, 0.8), i;
    for (i = 0; i < 4; i++) ping(t + 0.03 + i * rnd(0.035, 0.06), rnd(2200, 4800), 0, rnd(0.16, 0.3), rnd(0.012, 0.02) * (0.5 + imp), 'sine', p);
  }

  Loco.mods['arcane'] = {
    cam: { bob: 0.3, roll: 1.3, shake: 0 },

    start: function (ac_, out_, U_) {
      ac = ac_; out = out_; U = U_;
      S = {
        alive: true, white: U.noise(ac, 'white', 2), pink: U.noise(ac, 'pink', 2),
        beatPh: 0, chPh: 0, runeCD: rnd(25, 50), purrCD: rnd(40, 90), whisperCD: rnd(60, 120),
        blinkCool: 0, shatterCool: 0, topT: 0, prevSp: 0, wowDone: false
      };
      S.rev = U.reverb(ac, 3.2, 2.2); S.rg = gainNode(0.7, out); S.rev.connect(S.rg);

      // L1 gravity hum: sine + detuned-octave triangle, pitch rises with speed
      S.humG = gainNode(0, out);
      S.hA = ac.createOscillator(); S.hA.type = 'sine'; S.hA.frequency.value = 52; S.hA.connect(S.humG); S.hA.start();
      S.hB = ac.createOscillator(); S.hB.type = 'triangle'; S.hB.frequency.value = 104;
      S.hBg = gainNode(0.35, S.humG); S.hB.connect(S.hBg); S.hB.start();

      // L2 formant breath: two bandpass formants, centres follow turn and speed
      S.breathG = gainNode(0, null);
      S.pan = ac.createStereoPanner(); S.pan.pan.value = 0; S.breathG.connect(S.pan); S.pan.connect(out);
      S.bp1 = filt('bandpass', 620, 6); S.bp2 = filt('bandpass', 2100, 9);
      S.breath = U.loopNoise(ac, 'white', 3);
      S.breath.connect(S.bp1); S.breath.connect(S.bp2); S.bp1.connect(S.breathG); S.bp2.connect(S.breathG);

      // L3 sizzling magic-air ribbons: noise amplitude-modulated by a 15-25 Hz sine
      S.zG = gainNode(0, out); S.zBp = filt('bandpass', 3400, 1.2);
      S.zSrc = U.loopNoise(ac, 'white', 3); S.zSrc.connect(S.zBp); S.zBp.connect(S.zG);
      S.zLfo = ac.createOscillator(); S.zLfo.frequency.value = 17; S.zLfoG = gainNode(0, S.zG.gain);
      S.zLfo.connect(S.zLfoG); S.zLfo.start();

      // L4 airwash: only while airborne
      S.aG = gainNode(0, out); S.aBp = filt('bandpass', 600, 2);
      S.aSrc = U.loopNoise(ac, 'pink', 3); S.aSrc.connect(S.aBp); S.aBp.connect(S.aG);

      // L5 carve scrape: turning at speed while in contact
      S.sG = gainNode(0, out); S.sBp = filt('bandpass', 1200, 3);
      S.sSrc = U.loopNoise(ac, 'brown', 3); S.sSrc.connect(S.sBp); S.sBp.connect(S.sG);

      S.chPan = ac.createStereoPanner(); S.chPan.connect(out);
    },

    update: function (st) {
      if (!S || !S.alive) return;
      var dt = st.dt, sp = clamp(st.sp, 0, 1), c = clamp(st.c, 0, 1), air = st.air, tn = clamp(st.turn, -1, 1);
      var T = ac.currentTime, inAir = air > 0.02;
      var gC = Math.max(c, inAir ? 0.35 : 0); // arcane cushion keeps a low glow while airborne
      var atn = Math.abs(tn);

      // hum
      S.hA.frequency.setTargetAtTime(52 + 130 * sp, T, 0.12);
      S.hB.frequency.setTargetAtTime((52 + 130 * sp) * 2.01, T, 0.12);
      S.humG.gain.setTargetAtTime(0.05 * sp * (0.3 + 0.7 * gC), T, 0.1);

      // breath + panning
      S.bp1.frequency.setTargetAtTime(620 + 380 * tn + 200 * sp, T, 0.08);
      S.bp2.frequency.setTargetAtTime(2100 - 350 * tn + 500 * sp, T, 0.08);
      S.breathG.gain.setTargetAtTime(0.035 * sp * gC * (1 + 0.5 * atn), T, 0.1);
      S.pan.pan.setTargetAtTime(clamp(tn * 0.6, -0.6, 0.6), T, 0.15);

      // sizzle: base gain and AM depth both scale with level, so the output stays within [0, zL]
      var zL = 0.03 * sp * gC * (1 + 0.6 * atn);
      S.zG.gain.setTargetAtTime(0.5 * zL, T, 0.1);
      S.zLfoG.gain.setTargetAtTime(0.5 * zL, T, 0.1);
      S.zLfo.frequency.setTargetAtTime(15 + 10 * sp, T, 0.2);
      S.zBp.frequency.setTargetAtTime(3000 + 1400 * sp, T, 0.1);

      // airwash
      S.aG.gain.setTargetAtTime(inAir ? (0.05 + 0.04 * Math.min(air, 2)) * (0.4 + 0.6 * sp) : 0, T, 0.08);
      S.aBp.frequency.setTargetAtTime(600 + 1600 * Math.min(1, air), T, 0.2);

      // carve scrape
      S.sG.gain.setTargetAtTime(0.04 * sp * c * atn, T, 0.06);
      S.sBp.frequency.setTargetAtTime(1100 + 900 * atn, T, 0.08);
      S.chPan.pan.setTargetAtTime(clamp(tn * 0.8, -0.8, 0.8), T, 0.2);

      // orb-pulse beats: rate proportional to speed, contact only
      if (c > 0.05 && sp > 0.03) {
        S.beatPh += dt * 6 * sp;
        while (S.beatPh >= 1) { S.beatPh -= 1; orbBeat(sp); }
      } else S.beatPh = 0;

      // crystal chime glissandi: rate and pitch tied to speed
      if (c > 0.05) {
        S.chPh += dt * c * (0.25 + 1.0 * sp);
        if (S.chPh >= 1) { S.chPh -= 1; chime(T, 900 + 700 * sp, 1.3 + 0.4 * sp, 0.022, 0.5, S.chPan); }
      } else S.chPh = 0;

      // E1 rune-activation triad (contact countdown)
      if (c > 0.05) { S.runeCD -= dt * c; if (S.runeCD <= 0) { S.runeCD = rnd(25, 50); runes(T); } }

      // E4 purr-rumble (contact countdown)
      if (c > 0.05) { S.purrCD -= dt * c; if (S.purrCD <= 0) { S.purrCD = rnd(40, 90); purr(T); } }

      // E6 whispered phrase (contact countdown)
      if (c > 0.05) { S.whisperCD -= dt * c; if (S.whisperCD <= 0) { S.whisperCD = rnd(60, 120); whisper(T); } }

      // E3 phase-shift blink: speed crosses 0.75 upward
      S.blinkCool -= dt;
      if (sp >= 0.75 && S.prevSp < 0.75 && S.blinkCool <= 0) { S.blinkCool = 8; blink(T); }
      S.prevSp = sp;

      // E5 gravity-well wow dive: long airtime, once per airborne episode
      if (air > 0.6 && !S.wowDone && sp > 0.3) { S.wowDone = true; wowDrop(T, sp); }
      if (c > 0.5) S.wowDone = false;

      // E7 crystal shatter: speed held above 0.9 for 3 s
      S.shatterCool -= dt;
      if (sp > 0.9 && c > 0.5) S.topT += dt; else S.topT = Math.max(0, S.topT - dt * 2);
      if (S.topT > 3 && S.shatterCool <= 0) { S.topT = 0; S.shatterCool = 20; shatter(T); }
    },

    jump: function (st) {
      if (!S || !S.alive) return;
      var t = ac.currentTime, sp = clamp(st.sp, 0, 1);
      burst(t, 0.6, 0.1, 350 + 100 * sp, 3400, 3, out);   // rising shimmer whoosh
      ping(t, 90, 42, 0.28, 0.14, 'sine', out);            // sub pulse
      ping(t + 0.18, 64, 40, 0.22, 0.07, 'sine', out);     // second, softer sub pulse
      chime(t + 0.05, 1100, 1.9, 0.035, 0.5, out);         // shimmer glissando up
    },

    land: function (st, impact) {
      if (!S || !S.alive) return;
      var imp = clamp(impact, 0, 1), t = ac.currentTime;
      gong(t, imp);
      sparkle(t, imp);
    },

    stop: function () {
      if (!S) return;
      S.alive = false;
      var oscs = [S.hA, S.hB, S.zLfo], srcs = [S.breath, S.zSrc, S.aSrc, S.sSrc], nodes = [S.humG, S.hBg, S.breathG, S.pan, S.bp1, S.bp2, S.zG, S.zLfoG, S.zBp, S.aG, S.aBp, S.sG, S.sBp, S.chPan, S.rg, S.rev], i;
      for (i = 0; i < oscs.length; i++) { try { oscs[i].stop(); } catch (e) {} }
      for (i = 0; i < srcs.length; i++) { try { srcs[i].stop(); } catch (e) {} }
      for (i = 0; i < nodes.length; i++) { try { nodes[i].disconnect(); } catch (e) {} }
      S = null;
    }
  };
})();
