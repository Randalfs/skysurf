/* Fortnite-style battle island soundscape (fully synthesised, Web Audio only).
   Sunny beach: surf wash, breeze gusts, seagulls, bouncy marimba plinks, ukulele strums,
   cartoony whoosh/pop, distant wooden creaks and a faint far-off brass airhorn blip. */
(function () {
  var stops = [], live = [], ctx = null, bedOut = null, verb = null;

  function rnd(a, b) { return a + Math.random() * (b - a); }
  function gain(v) { var g = ctx.createGain(); g.gain.value = v; return g; }
  function pan(p) { if (ctx.createStereoPanner) { var s = ctx.createStereoPanner(); s.pan.value = p; return s; } return gain(1); }
  function reg(n) { live.push(n); return n; }
  function unreg(n) { var i = live.indexOf(n); if (i >= 0) live.splice(i, 1); }
  function canFire() { return live.length < 30; }

  /* free a one-shot's nodes once its last source has ended */
  function fire(list, last) {
    list.forEach(reg);
    last.onended = function () {
      list.forEach(function (n) { try { n.disconnect(); } catch (e) {} unreg(n); });
    };
  }

  /* slow LFO into an AudioParam (depth in param units) */
  function lfo(type, f, depth, target) {
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type; o.frequency.value = f; g.gain.value = depth;
    o.connect(g); g.connect(target); o.start();
    reg(o); reg(g);
  }

  /* ------------------------------------------------------------- beds */
  function beds(U) {
    // ocean swell: deep brown rumble, slowly breathing
    var swell = U.loopNoise(ctx, 'brown', 6), slp = ctx.createBiquadFilter(), sg = gain(.2);
    slp.type = 'lowpass'; slp.frequency.value = 380; slp.Q.value = .5;
    swell.connect(slp); slp.connect(sg); sg.connect(bedOut);
    reg(swell); reg(slp); reg(sg);
    lfo('sine', .09, .1, sg.gain);

    // surf wash on the sand: pink noise band with a wave-rhythm swell
    var surf = U.loopNoise(ctx, 'pink', 5), sbp = ctx.createBiquadFilter(), sw = gain(.09);
    sbp.type = 'bandpass'; sbp.frequency.value = 700; sbp.Q.value = .8;
    surf.connect(sbp); sbp.connect(sw); sw.connect(bedOut);
    reg(surf); reg(sbp); reg(sw);
    lfo('sine', .11, .06, sw.gain);

    // breeze through palms: airy band with gusts
    var br = U.loopNoise(ctx, 'pink', 4), bbp = ctx.createBiquadFilter(), bg = gain(.03);
    bbp.type = 'bandpass'; bbp.frequency.value = 2000; bbp.Q.value = .4;
    br.connect(bbp); bbp.connect(bg); bg.connect(bedOut);
    reg(br); reg(bbp); reg(bg);
    lfo('sine', .05, .02, bg.gain);

    // sunny warm pad, very quiet (G major colour)
    var pad = ctx.createOscillator(), plp = ctx.createBiquadFilter(), pg = gain(.016);
    pad.type = 'triangle'; pad.frequency.value = 196;
    plp.type = 'lowpass'; plp.frequency.value = 800;
    pad.connect(plp); plp.connect(pg); pg.connect(bedOut); pad.start();
    reg(pad); reg(plp); reg(pg);
    lfo('sine', .03, .008, pg.gain);
  }

  /* -------------------------------------------------------- one-shots */
  function seagull(U) {
    if (!canFire()) return;
    var t = ctx.currentTime, f0 = rnd(1250, 1700), d = rnd(.45, .8);
    var o = ctx.createOscillator(), v = ctx.createOscillator(), vg = ctx.createGain(), g = gain(0), p = pan(rnd(-.9, .9));
    o.type = 'triangle';
    o.frequency.setValueAtTime(f0, t);
    o.frequency.linearRampToValueAtTime(f0 * 1.35, t + d * .35);
    o.frequency.linearRampToValueAtTime(f0 * 1.1, t + d * .6);
    o.frequency.exponentialRampToValueAtTime(f0 * .9, t + d);
    v.type = 'sine'; v.frequency.value = rnd(18, 26); vg.gain.value = f0 * .03;
    v.connect(vg); vg.connect(o.frequency);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.05, t + .05);
    g.gain.setValueAtTime(.05, t + d * .7); g.gain.linearRampToValueAtTime(0, t + d);
    o.connect(g); g.connect(p); p.connect(bedOut);
    p.connect(verb);
    o.start(t); v.start(t); o.stop(t + d + .05); v.stop(t + d + .05);
    fire([o, v, vg, g, p], o);
  }

  /* marimba: sine body plus a quick bright partial that dies fast */
  var MARI = [523.25, 587.33, 659.25, 783.99, 880, 1046.5];
  function plink(freq, t, vol, pn) {
    var o = ctx.createOscillator(), o2 = ctx.createOscillator(), g = gain(0), g2 = gain(0), p = pan(pn);
    o.type = 'sine'; o.frequency.value = freq;
    o2.type = 'sine'; o2.frequency.value = freq * 4;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .004); g.gain.exponentialRampToValueAtTime(.0001, t + .5);
    g2.gain.setValueAtTime(0, t); g2.gain.linearRampToValueAtTime(vol * .3, t + .002); g2.gain.exponentialRampToValueAtTime(.0001, t + .1);
    o.connect(g); o2.connect(g2); g.connect(p); g2.connect(p); p.connect(bedOut); p.connect(verb);
    o.start(t); o2.start(t); o.stop(t + .55); o2.stop(t + .12);
    fire([o, o2, g, g2, p], o);
  }
  function marimba(U) {
    if (!canFire()) return;
    var t = ctx.currentTime + .02, i = Math.floor(Math.random() * MARI.length);
    if (Math.random() < .45) {
      plink(MARI[i], t, rnd(.035, .055), rnd(-.7, .7));
    } else {
      /* bouncy 3-4 note run, up or down */
      var n = 3 + (Math.random() < .5 ? 1 : 0), dir = Math.random() < .5 ? 1 : -1, step = rnd(.15, .19), k;
      for (k = 0; k < n; k++) {
        var idx = Math.max(0, Math.min(MARI.length - 1, i + dir * k));
        plink(MARI[idx], t + k * step, rnd(.04, .055), rnd(-.5, .5));
      }
    }
  }

  /* ukulele strum: four staggered bright plucks on a happy chord */
  var CHORDS = [[261.63, 329.63, 392, 523.25], [196, 246.94, 293.66, 392], [220, 261.63, 329.63, 440], [174.61, 220, 261.63, 349.23]];
  function strum(U) {
    if (!canFire()) return;
    var t = ctx.currentTime + .02, chord = CHORDS[Math.floor(Math.random() * CHORDS.length)], vol = rnd(.02, .03);
    var lp = ctx.createBiquadFilter(), p = pan(rnd(-.4, .4)), list = [lp, p], last = null, s;
    lp.type = 'lowpass'; lp.frequency.value = 2400;
    lp.connect(p); p.connect(bedOut); p.connect(verb);
    for (s = 0; s < chord.length; s++) {
      (function (s) {
        var a = t + s * .022, o = ctx.createOscillator(), g = gain(0);
        o.type = 'triangle'; o.frequency.value = chord[s] * 2;
        g.gain.setValueAtTime(0, a); g.gain.linearRampToValueAtTime(vol, a + .003); g.gain.exponentialRampToValueAtTime(.0001, a + .9);
        o.connect(g); g.connect(lp); o.start(a); o.stop(a + 1);
        list.push(o, g); last = o;
      })(s);
    }
    fire(list, last);
  }

  /* cartoony pop: quick downward pitch blip */
  function pop(U) {
    if (!canFire()) return;
    var t = ctx.currentTime + .01, o = ctx.createOscillator(), g = gain(0), p = pan(rnd(-.8, .8));
    o.type = 'sine';
    o.frequency.setValueAtTime(rnd(850, 1000), t); o.frequency.exponentialRampToValueAtTime(rnd(170, 230), t + .09);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.12, t + .004); g.gain.exponentialRampToValueAtTime(.0001, t + .14);
    o.connect(g); g.connect(p); p.connect(bedOut);
    o.start(t); o.stop(t + .16);
    fire([o, g, p], o);
  }

  /* cartoony whoosh: band of noise sweeping up while panning across */
  function whoosh(U) {
    if (!canFire()) return;
    var t = ctx.currentTime + .01, d = rnd(.4, .55), s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = gain(0), p = pan(-1);
    s.buffer = U.noise(ctx, 'white', 2); s.loop = false;
    f.type = 'bandpass'; f.Q.value = 1.2;
    f.frequency.setValueAtTime(300, t); f.frequency.exponentialRampToValueAtTime(2400, t + d);
    p.pan.setValueAtTime(-1, t); p.pan.linearRampToValueAtTime(1, t + d);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.08, t + d * .4); g.gain.linearRampToValueAtTime(0, t + d);
    s.connect(f); f.connect(g); g.connect(p); p.connect(bedOut); p.connect(verb);
    s.start(t, Math.random() * 1.5); s.stop(t + d + .05);
    fire([s, f, g, p], s);
  }

  /* distant wooden creak on the piers */
  function creak(U) {
    if (!canFire()) return;
    var t = ctx.currentTime + .01, d = rnd(.6, 1.2), s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = gain(0), p = pan(rnd(-.8, .8));
    s.buffer = U.noise(ctx, 'pink', 3);
    f.type = 'bandpass'; f.Q.value = 14; f.frequency.setValueAtTime(rnd(500, 800), t); f.frequency.linearRampToValueAtTime(rnd(1000, 1400), t + d);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(rnd(.08, .14), t + d * .3); g.gain.linearRampToValueAtTime(0, t + d);
    s.connect(f); f.connect(g); g.connect(p); p.connect(bedOut); p.connect(verb);
    s.start(t, Math.random() * 2); s.stop(t + d + .1);
    fire([s, f, g, p], s);
  }

  /* faint far-off airhorn-like brass blip, heavily reverberant */
  function brass(U) {
    if (!canFire()) return;
    var t = ctx.currentTime + .05, dur = rnd(.6, .8), lp = ctx.createBiquadFilter(), g = gain(0), p = pan(rnd(-.5, .5)), list = [lp, g, p], last = null, vs = [311.13, 392];
    lp.type = 'lowpass'; lp.frequency.value = 1400; lp.Q.value = 2;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.018, t + .15);
    g.gain.setValueAtTime(.018, t + dur - .25); g.gain.linearRampToValueAtTime(0, t + dur);
    lp.connect(g); g.connect(p); p.connect(bedOut);
    var send = gain(.8); p.connect(send); send.connect(verb); list.push(send);
    vs.forEach(function (f) {
      var o = ctx.createOscillator();
      o.type = 'sawtooth'; o.frequency.value = f * rnd(.995, 1.005);
      o.connect(lp); o.start(t); o.stop(t + dur + .05); list.push(o); last = o;
    });
    fire(list, last);
  }

  /* ------------------------------------------------------------ module */
  Ambience.mods['fortnite'] = {
    start: function (ac, out, U) {
      ctx = ac; stops = []; live = [];
      bedOut = gain(1); bedOut.connect(out); reg(bedOut);
      verb = U.reverb(ac, 2.4, 2.4); var vg = gain(.5); verb.connect(vg); vg.connect(out); reg(verb); reg(vg);

      beds(U);

      stops.push(U.every(6, 12, function () { seagull(U); }));
      stops.push(U.every(2.2, 4.8, function () { marimba(U); }));
      stops.push(U.every(6, 12, function () { strum(U); }));
      stops.push(U.every(4, 9, function () { pop(U); }));
      stops.push(U.every(7, 14, function () { whoosh(U); }));
      stops.push(U.every(10, 20, function () { creak(U); }));
      stops.push(U.every(45, 90, function () { if (Math.random() < .7) brass(U); }));
    },
    stop: function () {
      stops.forEach(function (f) { try { f(); } catch (e) {} });
      stops = [];
      live.slice().forEach(function (n) {
        try { if (n.stop) n.stop(); } catch (e) {}
        try { n.disconnect(); } catch (e) {}
      });
      live = []; bedOut = null; verb = null; ctx = null;
    }
  };
})();
