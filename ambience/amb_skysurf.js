/* Sky-islands soundscape (skysurf): pastel dusk above a sea of peach clouds.
   High-altitude wind, airy shimmering pad, distant glass chimes, far temple bells,
   soaring bird calls and a sparse harp/celesta motif. Fully synthesised (Web Audio only).
   Registers Ambience.mods['skysurf']. */
(function () {
  var stops = [], nodes = [];
  var ac = null, UT = null, mg = null, rv = null, sendC = null, sendB = null, sendH = null, bellIn = null;
  var live = [], timers = [], alive = false, cap = 11;   /* cap = budget for one-shot nodes; continuous beds ~29 */
  var DRONE = [146.83, 220, 329.63, 440];                 /* D3 A3 E4 A4 */
  var CHIME = [1568, 1760, 2093, 2349, 2637];             /* G6 A6 C7 D7 E7 */
  var BELLS = [146.83, 174.61, 220];
  var HARP = [0, 2, 4, 7, 9, 12, 14, 16];                 /* D major pentatonic-ish, semitones from D4 */
  var ROOTF = 293.66;

  function rnd(a, b) { return a + Math.random() * (b - a); }
  function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
  function can(c) { return alive && live.length + c <= cap; }
  function track(n) { live.push(n); return n; }
  function kill(list) {
    list.forEach(function (n) {
      try { if (n.stop) n.stop(); } catch (e) {}
      try { n.disconnect(); } catch (e) {}
      var i = live.indexOf(n); if (i >= 0) live.splice(i, 1);
    });
  }
  function free(list, secs) { timers.push(setTimeout(function () { kill(list); }, (secs + .3) * 1000)); }

  /* one-shot nodes: tracked against the cap and freed after their lifetime */
  function gainNode(v) { var g = track(ac.createGain()); g.gain.value = v; return g; }
  function panNode(p) {
    if (!ac.createStereoPanner) return track(ac.createGain());
    var s = track(ac.createStereoPanner()); s.pan.value = p; return s;
  }
  function osc(type, f) { var o = track(ac.createOscillator()); o.type = type; o.frequency.value = f; return o; }
  function filt(type, f, q) { var x = track(ac.createBiquadFilter()); x.type = type; x.frequency.value = f; x.Q.value = q; return x; }

  /* continuous nodes: not counted against the one-shot cap, stopped in stop() */
  function bedOsc(type, f) { var o = ac.createOscillator(); o.type = type; o.frequency.value = f; nodes.push(o); return o; }
  function bedGain(v) { var g = ac.createGain(); g.gain.value = v; nodes.push(g); return g; }
  function bedFilter(type, f, q) { var x = ac.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = q; nodes.push(x); return x; }
  function lfo(rate, depth, param) {
    var o = bedOsc('sine', rate), g = bedGain(depth); o.connect(g); g.connect(param); o.start(); return o;
  }
  function mkSend(v) { var g = ac.createGain(); g.gain.value = v; g.connect(rv); nodes.push(g); return g; }

  /* ----------------------------------------------------------- one-shots */
  function chime() {                                      /* cluster of glass tinkles, far off */
    var n = 2 + Math.floor(Math.random() * 2);
    if (!can(n * 3)) return;
    var t = ac.currentTime + .02, k, list = [];
    for (k = 0; k < n; k++) {
      var a = t + k * rnd(.3, .6), f = pick(CHIME) * (Math.random() < .3 ? .5 : 1);
      var g = gainNode(0), p = panNode(rnd(-.9, .9)), o = osc('sine', f);
      o.connect(g); g.connect(p); p.connect(mg); p.connect(sendC);
      var pk = rnd(.012, .02);
      g.gain.setValueAtTime(0, a); g.gain.linearRampToValueAtTime(pk, a + .004); g.gain.exponentialRampToValueAtTime(.0001, a + 2.6);
      o.start(a); o.stop(a + 2.7);
      list.push(g, p, o);
    }
    free(list, n * .6 + 3);
  }
  function bell() {                                       /* temple bell, low and distant */
    if (!can(5)) return;
    var t = ac.currentTime + .02, base = pick(BELLS), g = gainNode(0), p = panNode(rnd(-.6, .6)), list = [g, p], i;
    var parts = [1, 2.4, 3.01];
    for (i = 0; i < parts.length; i++) {
      var o = osc('sine', base * parts[i]); o.connect(g); o.start(t); o.stop(t + 8); list.push(o);
    }
    g.connect(p); p.connect(bellIn); p.connect(sendB);
    var pk = rnd(.018, .028);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(pk, t + .03); g.gain.exponentialRampToValueAtTime(.0001, t + 7.5);
    free(list, 8);
  }
  function bird() {                                       /* soaring call: glide up, dip, optional repeat */
    if (!can(5)) return;
    var t = ac.currentTime + .02, p = panNode(rnd(-.9, .9)), g = gainNode(0), o = osc('sine', rnd(1500, 2000));
    var lf = track(ac.createOscillator()), lg = gainNode(rnd(18, 40)), f0 = o.frequency.value;
    var n = 1 + Math.floor(Math.random() * 3), a = t, i, dur;
    lf.frequency.value = rnd(14, 22); lf.connect(lg); lg.connect(o.frequency);
    o.connect(g); g.connect(p); p.connect(mg); p.connect(sendC);
    for (i = 0; i < n; i++) {
      dur = rnd(.55, .95);
      o.frequency.setValueAtTime(f0 * rnd(.97, 1.03), a);
      o.frequency.linearRampToValueAtTime(f0 * rnd(1.3, 1.5), a + dur * .55);
      o.frequency.linearRampToValueAtTime(f0 * rnd(1.05, 1.15), a + dur);
      g.gain.setValueAtTime(0, a); g.gain.linearRampToValueAtTime(rnd(.025, .04), a + dur * .2); g.gain.linearRampToValueAtTime(0, a + dur);
      a += dur + rnd(.15, .4);
    }
    o.start(t); lf.start(t); o.stop(a + .05); lf.stop(a + .05);
    free([o, lf, lg, g, p], a - t + .5);
  }
  function gust() {                                       /* high wind gust sweeping across the islands */
    if (!can(4)) return;
    var t = ac.currentTime + .02, dur = rnd(4, 7), src = track(ac.createBufferSource());
    var bp = filt('bandpass', rnd(280, 420), 1.1), g = gainNode(0), p = panNode(rnd(-.8, .8));
    src.buffer = UT.noise(ac, 'pink', 3); src.start(t, Math.random() * 2); src.stop(t + dur + .1);
    src.connect(bp); bp.connect(g); g.connect(p); p.connect(mg);
    bp.frequency.setValueAtTime(bp.frequency.value, t); bp.frequency.linearRampToValueAtTime(rnd(900, 1300), t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(rnd(.05, .08), t + dur * .4); g.gain.linearRampToValueAtTime(0, t + dur);
    free([src, bp, g, p], dur);
  }
  function harp() {                                       /* sparse harp / celesta motif, 2-5 notes */
    var len = 2 + Math.floor(Math.random() * 4);
    if (!can(1 + len * 2)) return;
    var t = ac.currentTime + .03, idx = Math.floor(Math.random() * 4), cum = 0, k, list = [], p = panNode(rnd(-.45, .45));
    p.connect(sendH); p.connect(mg); list.push(p);
    for (k = 0; k < len; k++) {
      idx = (idx + pick([1, 2, 3, -1]) + HARP.length) % HARP.length;
      var a = t + cum, celesta = Math.random() < .4, f = ROOTF * Math.pow(2, HARP[idx] / 12) * (celesta ? 2 : 1);
      var g = gainNode(0), o = osc(celesta ? 'sine' : 'triangle', f);
      o.connect(g); g.connect(p);
      g.gain.setValueAtTime(0, a); g.gain.linearRampToValueAtTime(rnd(.03, .045) * (celesta ? .7 : 1), a + .006);
      g.gain.exponentialRampToValueAtTime(.0001, a + 3);
      o.start(a); o.stop(a + 3.2);
      list.push(g, o);
      cum += pick([.45, .6, .8]);
    }
    free(list, cum + 3.4);
  }

  Ambience.mods['skysurf'] = {
    start: function (ctx, out, U) {
      ac = ctx; UT = U; alive = true; live = []; nodes = []; timers = []; stops = [];
      mg = ac.createGain(); mg.gain.value = 1; mg.connect(out);

      /* shared reverb with three sends (airy chimes/birds, big bells, soft harp) */
      rv = U.reverb(ac, 7, 1.9);
      var rvOut = ac.createGain(); rvOut.gain.value = .6; rv.connect(rvOut); rvOut.connect(mg);
      nodes.push(rv, rvOut);
      sendC = mkSend(.8); sendB = mkSend(.7); sendH = mkSend(.9);
      bellIn = bedFilter('lowpass', 1500, .5); bellIn.connect(mg);

      /* bed 1: high-altitude wind, pink noise through a slowly sweeping bandpass with gusty level */
      var wind = U.loopNoise(ac, 'pink', 4), wBp = bedFilter('bandpass', 620, .6), wG = bedGain(.09);
      nodes.push(wind); wind.connect(wBp); wBp.connect(wG); wG.connect(mg);
      lfo(.047, 260, wBp.frequency); lfo(.031, .035, wG.gain);

      /* bed 2: thin airy hiss far above the clouds */
      var hiss = U.loopNoise(ac, 'white', 3), hp = bedFilter('highpass', 4200, .7), hG = bedGain(.008);
      nodes.push(hiss); hiss.connect(hp); hp.connect(hG); hG.connect(mg);

      /* bed 3: low brown rumble of the deep air */
      var rum = U.loopNoise(ac, 'brown', 6), rlp = bedFilter('lowpass', 200, .7), rG = bedGain(.07);
      nodes.push(rum); rum.connect(rlp); rlp.connect(rG); rG.connect(mg);

      /* bed 4: shimmering pad, D / A / E / A drone with slow filter sweep and shimmer */
      var pf = bedFilter('lowpass', 800, .5), pG = bedGain(.04);
      pf.connect(pG); pG.connect(mg);
      var types = ['triangle', 'sine', 'triangle', 'sine'], det = [-4, 5, 3, -6], i;
      for (i = 0; i < DRONE.length; i++) {
        var o = bedOsc(types[i], DRONE[i]); o.detune.value = det[i]; o.connect(pf); o.start();
      }
      lfo(.05, 300, pf.frequency);
      lfo(.23, .008, pG.gain);

      /* events */
      stops.push(U.every(5, 9, chime));
      stops.push(U.every(16, 30, bell));
      stops.push(U.every(7, 14, bird));
      stops.push(U.every(9, 18, gust));
      stops.push(U.every(10, 24, harp));
    },
    stop: function () {
      alive = false;
      stops.forEach(function (f) { try { f(); } catch (e) {} }); stops = [];
      timers.forEach(clearTimeout); timers = [];
      var t = ac.currentTime, m = mg, all = nodes.concat(live);
      nodes = []; live = [];
      m.gain.cancelScheduledValues(t); m.gain.setValueAtTime(m.gain.value, t); m.gain.linearRampToValueAtTime(0, t + .8);
      setTimeout(function () { kill(all); try { m.disconnect(); } catch (e) {} }, 1200);
    }
  };
})();
