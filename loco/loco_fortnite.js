/* Loco module: bright cartoon-island kick scooter / skate-cruiser on boardwalk and pavement.
   Continuous: hollow plastic wheel roll (2 bandpass paths), deck resonance hum, handlebar rattle (AM'd bandpass noise),
   carve scrape (turn), airborne wind + wheel spin-down whir. Rhythm: "ka-tunk" over plank joints at rate ~ 8 * speed.
   Easter eggs (each its own sound):
     E1 bicycle-bell ding ring          (random countdown, contact only)
     E2 squeaky-toy squeak              (random countdown, contact only)
     E3 coin / bling pickup             (random countdown, contact only)
     E4 plank creak-snap                (speed crosses 0.7 upward, min 6 s apart)
     E5 wheelie clatter                 (random countdown, only when fast)
     E6 bunny-hop double bounce         (jump within 0.35 s of a landing)
     E7 confetti whoosh pop             (landing after > 0.8 s airtime)
     E8 wrong-note boink                (1 in 12 of the regular ka-tunk beats)
   Every event is scheduled on the AudioContext clock, so no timers are needed. */
(function () {
  var CAM = { bob: 1.2, roll: 0.9, shake: 0 };
  var ac = null, out = null, alive = false, live = 0, MAXONE = 10;
  var pinkBuf = null, whiteBuf = null;
  var N = {};                       // continuous nodes
  var phase = 0, prevSp = 0, lastCreak = -99, lastLandT = -99, curAir = 0;
  var cdBell = 0, cdSqk = 0, cdCoin = 0, cdWheel = 0;

  function R(a, b) { return a + Math.random() * (b - a); }
  function clamp(x, a, b) { return x < a ? a : (x > b ? b : x); }
  function can(n) { return alive && live + n <= MAXONE; }

  function mkNoise(pink) {
    var n = 44100, b = ac.createBuffer(1, n, 44100), d = b.getChannelData(0), b0 = 0, b1 = 0, b2 = 0;
    for (var i = 0; i < n; i++) {
      var w = Math.random() * 2 - 1;
      if (pink) { b0 = .99765 * b0 + w * .099046; b1 = .963 * b1 + w * .2965164; b2 = .57 * b2 + w * 1.0526913; d[i] = (b0 + b1 + b2 + w * .1848) * .15; }
      else d[i] = w * .5;
    }
    return b;
  }
  function loop(buf) { var s = ac.createBufferSource(); s.buffer = buf; s.loop = true; s.start(0, Math.random() * .8); return s; }

  /* one-shot chain: src -> mids[] -> envelope gain -> stereo panner -> out. Self-cleans on end. */
  function chainOut(src, mids, t, dur, env, p, off) {
    var g = ac.createGain();
    g.gain.setValueAtTime(.0001, t);
    g.gain.linearRampToValueAtTime(env.v, t + env.a);
    g.gain.exponentialRampToValueAtTime(.0001, t + env.a + env.d);
    var pn = ac.createStereoPanner(); pn.pan.value = clamp(p, -1, 1);
    var prev = src;
    for (var i = 0; i < mids.length; i++) { prev.connect(mids[i]); prev = mids[i]; }
    prev.connect(g); g.connect(pn); pn.connect(out);
    live++;
    src.onended = function () {
      live--;
      try { src.disconnect(); for (var j = 0; j < mids.length; j++) mids[j].disconnect(); g.disconnect(); pn.disconnect(); } catch (e) {}
    };
    if (off) src.start(t, off); else src.start(t);
    src.stop(t + dur + .02);
    return g;
  }
  function osc(t, dur, type, f0, f1, v, p, a, d, mids) {
    var o = ac.createOscillator(); o.type = type;
    o.frequency.setValueAtTime(f0, t);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + dur * .8);
    return chainOut(o, mids || [], t, dur, { a: a || .003, d: d || dur, v: v }, p);
  }
  function nzb(buf, t, dur, type, f, q, v, p, off, fEnd) {
    var s = ac.createBufferSource(); s.buffer = buf;
    var fl = ac.createBiquadFilter(); fl.type = type; fl.frequency.setValueAtTime(f, t);
    if (fEnd) fl.frequency.linearRampToValueAtTime(fEnd, t + dur);
    fl.Q.value = q;
    return chainOut(s, [fl], t, dur, { a: .002, d: dur, v: v }, p, off);
  }
  /* "ka-tunk": bright click (ka) + hollow thump (tunk) on a plank joint */
  function clack(t, v, p, hz) {
    osc(t, .1, 'triangle', hz * 1.5, hz, v, p, .002, .085);
    nzb(whiteBuf, t, .03, 'bandpass', R(1400, 2000), 2, v * .8, p, R(0, .5));
  }
  /* bicycle-bell partial pair (fundamental + inharmonic metallic partial) */
  function ding(t, v, p, f, dur) {
    osc(t, dur, 'sine', f, f, v, p, .002, dur);
    osc(t, dur * .5, 'sine', f * 2.76, f * 2.76, v * .35, p, .002, dur * .5);
  }
  /* spring boing: triangle sweeping up through a lowpass */
  function boing(t, v, p, f0, f1) {
    var lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 2200;
    osc(t, .26, 'triangle', f0, f1, v, p, .01, .25, [lp]);
  }

  /* ---- easter eggs ---- */
  function eggBell(T) { // E1 bicycle-bell ding ring
    if (!can(4)) return; var p = R(-.2, .2);
    ding(T, .16, p, 2400, .9); ding(T + .11, .14, p, 2400, .7);
  }
  function eggSqueak(T) { // E2 squeaky-toy squeak: quick pitch wobble
    if (!can(2)) return;
    var o = ac.createOscillator(); o.type = 'sine';
    var f = R(1000, 1400);
    o.frequency.setValueAtTime(f, T);
    o.frequency.linearRampToValueAtTime(f * 2.1, T + .05);
    o.frequency.linearRampToValueAtTime(f * 1.2, T + .11);
    o.frequency.linearRampToValueAtTime(f * 1.9, T + .17);
    o.frequency.linearRampToValueAtTime(f * 1.05, T + .25);
    chainOut(o, [], T, .28, { a: .005, d: .25, v: .09 }, R(-.6, .6));
  }
  function eggCoin(T) { // E3 coin / bling pickup: two high bell notes
    if (!can(4)) return; var p = R(-.5, .5);
    ding(T, .07, p, 1318, .25); ding(T + .08, .07, p, 1976, .4);
  }
  function eggCreak(T) { // E4 plank creak-snap: falling saw groan, then a snap
    if (!can(3)) return; var p = R(-.4, .4);
    var o = ac.createOscillator(); o.type = 'sawtooth';
    o.frequency.setValueAtTime(300, T); o.frequency.exponentialRampToValueAtTime(160, T + .35);
    var lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900;
    chainOut(o, [lp], T, .4, { a: .08, d: .3, v: .05 }, p);
    nzb(whiteBuf, T + .38, .05, 'bandpass', 3000, 1.5, .14, p, R(0, .5));
  }
  function eggWheelie(T) { // E5 wheelie clatter: fast rattle of plank-tail clacks + metal ring
    if (!can(9)) return; var p = R(-.3, .3);
    for (var i = 0; i < 4; i++) clack(T + i * .035, .07 * (1 - i * .15), p, 700 + i * 110);
    nzb(whiteBuf, T, .3, 'bandpass', 2800, 10, .03, p, 0);
  }
  function eggBunny(T) { // E6 bunny-hop double bounce: second, higher boing with a tap
    if (!can(3)) return;
    boing(T + .13, .12, 0, 340, 640); clack(T + .12, .06, 0, 900);
  }
  function eggConfetti(T) { // E7 confetti whoosh pop
    if (!can(7)) return;
    nzb(whiteBuf, T, .6, 'bandpass', 600, 1.2, .05, R(-.3, .3), R(0, .3), 3800);
    for (var i = 0; i < 6; i++) nzb(whiteBuf, T + R(.05, .5), .03, 'highpass', R(3500, 6000), .7, .035, R(-.9, .9), R(0, .4));
  }
  function beat(T) { // regular plank ka-tunk; E8 wrong-note boink 1 in 12
    if (!can(2)) return;
    if (Math.random() < 1 / 12) clack(T, .07, R(-.3, .3), 330);
    else clack(T, .07, R(-.35, .35), R(110, 150));
  }

  function build() {
    N.rollSrc = loop(pinkBuf);
    N.bA = ac.createBiquadFilter(); N.bA.type = 'bandpass'; N.bA.frequency.value = 380; N.bA.Q.value = .9;
    N.bB = ac.createBiquadFilter(); N.bB.type = 'bandpass'; N.bB.frequency.value = 1050; N.bB.Q.value = 6;
    N.gA = ac.createGain(); N.gA.gain.value = 0;
    N.gB = ac.createGain(); N.gB.gain.value = 0;
    N.rollPan = ac.createStereoPanner(); N.rollPan.pan.value = 0;
    N.rollSrc.connect(N.bA); N.rollSrc.connect(N.bB);
    N.bA.connect(N.gA); N.bB.connect(N.gB); N.gA.connect(N.rollPan); N.gB.connect(N.rollPan); N.rollPan.connect(out);

    N.hum = ac.createOscillator(); N.hum.type = 'triangle'; N.hum.frequency.value = 96;
    N.gHum = ac.createGain(); N.gHum.gain.value = 0;
    N.hum.connect(N.gHum); N.gHum.connect(out); N.hum.start();

    N.ratSrc = loop(whiteBuf);
    N.bRat = ac.createBiquadFilter(); N.bRat.type = 'bandpass'; N.bRat.frequency.value = 3400; N.bRat.Q.value = 10;
    N.gRat = ac.createGain(); N.gRat.gain.value = 0;
    N.lfo = ac.createOscillator(); N.lfo.type = 'sine'; N.lfo.frequency.value = 9;
    N.lfoDepth = ac.createGain(); N.lfoDepth.gain.value = 0;
    N.ratSrc.connect(N.bRat); N.bRat.connect(N.gRat); N.gRat.connect(out);
    N.lfo.connect(N.lfoDepth); N.lfoDepth.connect(N.gRat.gain); N.lfo.start();

    N.scrSrc = loop(whiteBuf);
    N.bScr = ac.createBiquadFilter(); N.bScr.type = 'bandpass'; N.bScr.frequency.value = 1800; N.bScr.Q.value = 3;
    N.gScr = ac.createGain(); N.gScr.gain.value = 0;
    N.scrSrc.connect(N.bScr); N.bScr.connect(N.gScr); N.gScr.connect(out);

    N.windSrc = loop(pinkBuf);
    N.lpWind = ac.createBiquadFilter(); N.lpWind.type = 'lowpass'; N.lpWind.frequency.value = 900; N.lpWind.Q.value = .5;
    N.gWind = ac.createGain(); N.gWind.gain.value = 0;
    N.windSrc.connect(N.lpWind); N.lpWind.connect(N.gWind); N.gWind.connect(out);

    N.whirSrc = loop(whiteBuf);
    N.bWhir = ac.createBiquadFilter(); N.bWhir.type = 'bandpass'; N.bWhir.frequency.value = 2600; N.bWhir.Q.value = 14;
    N.gWhir = ac.createGain(); N.gWhir.gain.value = 0;
    N.whirSrc.connect(N.bWhir); N.bWhir.connect(N.gWhir); N.gWhir.connect(out);
  }

  (function register() {
    window.Loco = window.Loco || {}; window.Loco.mods = window.Loco.mods || {};
    window.Loco.mods['fortnite'] = {
      cam: CAM,
      start: function (ac_, out_, U) {
        ac = ac_; out = out_; alive = true; live = 0;
        pinkBuf = mkNoise(true); whiteBuf = mkNoise(false);
        phase = 0; prevSp = 0; lastCreak = -99; lastLandT = -99; curAir = 0;
        cdBell = R(25, 60); cdSqk = R(35, 90); cdCoin = R(40, 100); cdWheel = R(50, 120);
        build();
      },
      update: function (st) {
        if (!alive) return;
        var T = ac.currentTime, sp = st.sp, c = clamp(st.c, 0, 1), tc = .1, tu = Math.abs(st.turn || 0);
        var air = clamp(st.air, 0, 1);
        if (st.air > curAir) curAir = st.air; // track longest airtime for E7
        /* 1. wheel roll: hollow plastic, brightens with speed */
        N.gA.gain.setTargetAtTime(.09 * sp * c, T, tc);
        N.gB.gain.setTargetAtTime(.04 * sp * c, T, tc);
        N.bA.frequency.setTargetAtTime(380 + 1500 * sp, T, tc);
        N.bB.frequency.setTargetAtTime(1050 + 900 * sp, T, tc);
        N.rollPan.pan.setTargetAtTime(clamp((st.turn || 0) * .6, -1, 1), T, .12);
        /* 2. deck resonance hum */
        N.hum.frequency.setTargetAtTime(88 + 150 * sp, T, tc);
        N.gHum.gain.setTargetAtTime(.015 * sp * c, T, tc);
        /* 3. handlebar rattle: AM'd bandpass, rate and depth follow speed + steering */
        var rat = .012 * sp * c * (.4 + .6 * tu);
        N.lfo.frequency.setTargetAtTime(9 + 6 * sp, T, tc);
        N.gRat.gain.setTargetAtTime(rat, T, tc);
        N.lfoDepth.gain.setTargetAtTime(rat, T, tc);
        /* 4. carve scrape while turning */
        N.gScr.gain.setTargetAtTime(.035 * c * sp * tu, T, .08);
        N.bScr.frequency.setTargetAtTime(1800 + 600 * sp, T, tc);
        /* 5. wind + airborne wheel spin-down whir */
        N.gWind.gain.setTargetAtTime(.02 * sp * sp + .03 * (1 - c) * sp, T, .15);
        N.lpWind.frequency.setTargetAtTime(700 + 2200 * sp, T, .15);
        N.gWhir.gain.setTargetAtTime(.05 * (1 - c) * air * sp, T, .1);
        /* plank ka-tunk rhythm: rate proportional to speed */
        phase += st.dt * 8 * sp * c;
        if (phase >= 1) { phase -= 1; if (phase > 1) phase = 0; beat(T); }
        /* camera: bob and shake follow the rolling rhythm */
        CAM.bob = 1.1 + .4 * sp; CAM.roll = .9 + .3 * tu; CAM.shake = .5 * sp * c;
        /* E4 plank creak-snap on crossing 0.7 upward */
        if (prevSp < .7 && sp >= .7 && st.t - lastCreak > 6 && c > .5) { lastCreak = st.t; eggCreak(T); }
        prevSp = sp;
        /* random eggs: countdowns only tick while in contact */
        if (c > .05) {
          var d = st.dt * c;
          cdBell -= d; if (cdBell <= 0) { cdBell = R(25, 60); eggBell(T); }             // E1
          cdSqk -= d; if (cdSqk <= 0) { cdSqk = R(35, 90); eggSqueak(T); }              // E2
          cdCoin -= d; if (cdCoin <= 0) { cdCoin = R(40, 100); eggCoin(T); }            // E3
          if (sp > .5) { cdWheel -= d; if (cdWheel <= 0) { cdWheel = R(50, 120); eggWheelie(T); } } // E5
        }
      },
      jump: function (st) {
        if (!alive) return;
        var T = ac.currentTime, bunny = (st.t - lastLandT) < .35;
        boing(T, .14, R(-.15, .15), 190, 480);
        if (can(4)) ding(T + .01, .06, 0, 2093, .5); // bell ding on take-off
        if (bunny) { eggBunny(T); lastLandT = -99; }   // E6
      },
      land: function (st, impact) {
        if (!alive) return;
        var T = ac.currentTime, im = clamp(impact, 0, 1), v = .16 + .28 * im;
        if (can(2)) { osc(T, .14, 'sine', 120, 45, v, 0, .002, .13); nzb(pinkBuf, T, .08, 'lowpass', 450, .8, v * .6, 0, 0); }
        for (var i = 0; i < 4; i++) if (can(2)) clack(T + .07 + i * .06, v * .5 * (1 - i * .2), R(-.3, .3), 760 - i * 60); // wobble rattle
        if (curAir > .8) eggConfetti(T);                                                  // E7
        curAir = 0; lastLandT = st.t;
      },
      stop: function () {
        alive = false;
        var names = ['rollSrc', 'ratSrc', 'scrSrc', 'windSrc', 'whirSrc', 'hum', 'lfo'];
        for (var i = 0; i < names.length; i++) { try { N[names[i]].stop(); } catch (e) {} }
        for (var k in N) { try { N[k].disconnect(); } catch (e) {} }
        N = {};
      }
    };
  })();
})();
