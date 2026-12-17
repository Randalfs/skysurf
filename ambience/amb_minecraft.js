/* Minecraft-style calm blocky meadow soundscape (fully synthesised, no files).
   Beds: wind through grass, leaves, cave air drone, a slow stream.
   One-shots: birdsong chirps, cave drips, distant cave rumble, far footstep thuds, leaf flutter, gusts.
   Music: sparse felt-piano pentatonic motifs through a long reverb. */
(function () {
  'use strict';
  var stops = [], S = null;

  function rnd(a, b) { return a + Math.random() * (b - a); }
  function gainN(ac, v) { var g = ac.createGain(); g.gain.value = v; return g; }
  function panN(ac, p) { if (ac.createStereoPanner) { var s = ac.createStereoPanner(); s.pan.value = p; return s; } return gainN(ac, 1); }
  function filt(ac, type, f, q) { var x = ac.createBiquadFilter(); x.type = type; x.frequency.value = f; if (q) x.Q.value = q; return x; }
  function track(n) { S.live.push(n); return n; }
  function osc(ac, type, f) { var o = ac.createOscillator(); o.type = type; o.frequency.value = f; return track(o); }
  /* free a one-shot's chain once its source has ended */
  function oneShot(src, chain) {
    src.onended = function () { chain.forEach(function (n) { try { n.disconnect(); } catch (e) {} }); };
  }

  /* ------------------------------------------------------- continuous beds */
  function beds(ac, mg) {
    var U = S.U;

    // 1. wind through grass: pink noise, slowly sweeping bandpass, gusting gain
    var w = track(U.loopNoise(ac, 'pink', 6)), wbp = filt(ac, 'bandpass', 650, .6), wg = gainN(ac, .09);
    var wl = osc(ac, 'sine', .06), wlg = gainN(ac, .05), wl2 = osc(ac, 'sine', .031), wl2g = gainN(ac, 240);
    wl.connect(wlg); wlg.connect(wg.gain); wl2.connect(wl2g); wl2g.connect(wbp.frequency);
    w.connect(wbp); wbp.connect(wg); wg.connect(mg);
    wl.start(); wl2.start();

    // 2. leaves: high-passed white noise with a flutter LFO
    var lv = track(U.loopNoise(ac, 'white', 4)), lhp = filt(ac, 'highpass', 2600, .5), lg = gainN(ac, .018);
    var ll = osc(ac, 'sine', .23), llg = gainN(ac, .012);
    ll.connect(llg); llg.connect(lg.gain); lv.connect(lhp); lhp.connect(lg); lg.connect(mg);
    ll.start();

    // 3. cave air: two low detuned sines breathing slowly, lowpassed
    var d1 = osc(ac, 'sine', 41.2), d2 = osc(ac, 'sine', 61.74);
    var dg1 = gainN(ac, .03), dg2 = gainN(ac, .015), bl = osc(ac, 'sine', .025);
    var blg1 = gainN(ac, .012), blg2 = gainN(ac, .006), dlp = filt(ac, 'lowpass', 220, .5);
    d1.connect(dg1); d2.connect(dg2); dg1.connect(dlp); dg2.connect(dlp); dlp.connect(mg);
    bl.connect(blg1); blg1.connect(dg1.gain); bl.connect(blg2); blg2.connect(dg2.gain);
    d1.start(); d2.start(); bl.start();

    // 4. slow stream: pink noise through a bandpass with a gentle ripple
    var sp = track(U.loopNoise(ac, 'pink', 5)), sbp = filt(ac, 'bandpass', 1100, 1.4), sg = gainN(ac, .045);
    var sl = osc(ac, 'sine', .37), slg = gainN(ac, .02);
    sl.connect(slg); slg.connect(sg.gain); sp.connect(sbp); sbp.connect(sg); sg.connect(mg);
    sl.start();
  }

  /* ------------------------------------------------------------- one-shots */
  /* single decaying tone: birds, drips, plips */
  function tone(f0, f1, t, d, peak, pan, wet) {
    var ac = S.ac, o = ac.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(f0, t);
    if (f1 && f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + d);
    var g = gainN(ac, 0), p = panN(ac, pan), sg = gainN(ac, wet || 0);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + Math.min(.008, d * .25));
    g.gain.exponentialRampToValueAtTime(.0001, t + d);
    o.connect(g); g.connect(p); p.connect(S.mg); p.connect(sg); sg.connect(S.rvIn);
    o.start(t); o.stop(t + d + .05); oneShot(o, [g, p, sg]);
  }

  function chirpBird() {
    var ac = S.ac, t = ac.currentTime + .02, n = 2 + Math.floor(Math.random() * 3);
    var base = rnd(2300, 3400), pan = rnd(-.9, .9);
    for (var i = 0; i < n; i++) {
      var up = Math.random() < .6, f0 = base * rnd(.95, 1.05);
      var f1 = f0 * (up ? rnd(1.12, 1.35) : rnd(.78, .9)), d = rnd(.06, .13);
      tone(f0, f1, t, d, rnd(.018, .04), pan + rnd(-.15, .15), .3);
      t += d + rnd(.07, .2);
    }
  }

  function drip() {
    var ac = S.ac, t = ac.currentTime + .02, f = rnd(1300, 1900), pan = rnd(-.8, .8);
    tone(f, f * .45, t, rnd(.14, .22), rnd(.05, .08), pan, .55);
    tone(f * .9, f * .45, t + .32, .16, .025, pan * .6, .6); /* cave echo */
  }

  function plip() {
    var ac = S.ac, t = ac.currentTime + .02, f = rnd(900, 1500);
    tone(f, f * .55, t, rnd(.1, .18), rnd(.02, .035), rnd(-.9, .9), .35);
  }

  /* hollow cave rumble: brown noise lowpassed plus a falling sub sine, long swell */
  function rumble() {
    var ac = S.ac, t = ac.currentTime + .05, d = rnd(3.5, 5.5), pk = rnd(.10, .16);
    var src = ac.createBufferSource(); src.buffer = S.U.noise(ac, 'brown', 4);
    var lp = filt(ac, 'lowpass', 140, .7), g = gainN(ac, 0), p = panN(ac, rnd(-.35, .35)), sg = gainN(ac, .8);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(pk, t + d * .35); g.gain.linearRampToValueAtTime(0, t + d);
    src.connect(lp); lp.connect(g); g.connect(p); p.connect(S.mg); p.connect(sg); sg.connect(S.rvIn);
    src.start(t, rnd(0, 1.5), d + .1);
    var o = ac.createOscillator(); o.type = 'sine';
    o.frequency.setValueAtTime(rnd(36, 44), t); o.frequency.linearRampToValueAtTime(rnd(28, 32), t + d);
    var og = gainN(ac, 0);
    og.gain.setValueAtTime(0, t); og.gain.linearRampToValueAtTime(pk * .6, t + d * .35); og.gain.linearRampToValueAtTime(0, t + d);
    o.connect(og); og.connect(p); o.start(t); o.stop(t + d + .1);
    oneShot(src, [lp, g, p, sg]); oneShot(o, [og]);
  }

  /* one far-away soft footstep: noise thump plus a falling body sine */
  function thud(t, pk, pan) {
    var ac = S.ac, src = ac.createBufferSource(); src.buffer = S.U.noise(ac, 'brown', 1);
    var lp = filt(ac, 'lowpass', rnd(240, 340), .7), g = gainN(ac, 0), p = panN(ac, pan), sg = gainN(ac, .3);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(pk, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + .2);
    src.connect(lp); lp.connect(g); g.connect(p); p.connect(S.mg); p.connect(sg); sg.connect(S.rvIn);
    src.start(t, rnd(0, .6), .25);
    var o = ac.createOscillator(); o.type = 'sine';
    var f = rnd(55, 72); o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * .6, t + .16);
    var og = gainN(ac, 0);
    og.gain.setValueAtTime(0, t); og.gain.linearRampToValueAtTime(pk * .8, t + .008); og.gain.exponentialRampToValueAtTime(.0001, t + .18);
    o.connect(og); og.connect(p); o.start(t); o.stop(t + .22);
    oneShot(src, [lp, g, p, sg]); oneShot(o, [og]);
  }

  function steps() {
    var ac = S.ac, t0 = ac.currentTime + .05, n = 2 + (Math.random() < .5 ? 2 : 0);
    var pan = rnd(-.5, .5), stride = rnd(.46, .56), pk = rnd(.05, .085);
    for (var k = 0; k < n; k++) thud(t0 + k * stride, pk * (k % 2 ? .85 : 1), pan + (k % 2 ? .1 : -.1));
  }

  /* leaf flutter: short bandpassed white-noise rustle */
  function flutter() {
    var ac = S.ac, t = ac.currentTime + .02, d = rnd(.12, .3), src = ac.createBufferSource();
    src.buffer = S.U.noise(ac, 'white', 1);
    var bp = filt(ac, 'bandpass', rnd(2800, 4800), 1.2), g = gainN(ac, 0), p = panN(ac, rnd(-.9, .9)), pk = rnd(.01, .022);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(pk, t + d * .3); g.gain.linearRampToValueAtTime(0, t + d);
    src.connect(bp); bp.connect(g); g.connect(p); p.connect(S.mg);
    src.start(t, rnd(0, .7), d + .05); oneShot(src, [bp, g, p]);
  }

  /* gust: pink noise with a rising bandpass, a soft swell of wind through the grass */
  function gust() {
    var ac = S.ac, t = ac.currentTime + .02, d = rnd(3.5, 5), pk = rnd(.04, .07);
    var src = ac.createBufferSource(); src.buffer = S.U.noise(ac, 'pink', 6);
    var bp = filt(ac, 'bandpass', 380, .8), g = gainN(ac, 0), p = panN(ac, rnd(-.6, .6));
    bp.frequency.setValueAtTime(380, t); bp.frequency.linearRampToValueAtTime(1100, t + d);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(pk, t + d * .4); g.gain.linearRampToValueAtTime(0, t + d);
    src.connect(bp); bp.connect(g); g.connect(p); p.connect(S.mg); p.connect(S.rvIn);
    src.start(t, rnd(0, 1), d + .1); oneShot(src, [bp, g, p]);
  }

  /* felt piano: soft sine fundamental with a quieter octave partial, long decay */
  function pianoNote(midi, t, d, pan, pk) {
    var ac = S.ac, f = 440 * Math.pow(2, (midi - 69) / 12);
    var o1 = ac.createOscillator(); o1.type = 'sine'; o1.frequency.value = f;
    var o2 = ac.createOscillator(); o2.type = 'sine'; o2.frequency.value = f * 2;
    var g = gainN(ac, 0), g2 = gainN(ac, .22), p = panN(ac, pan), sg = gainN(ac, .8);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(pk, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + d);
    o1.connect(g); o2.connect(g2); g2.connect(g); g.connect(p); p.connect(S.mg); p.connect(sg); sg.connect(S.rvIn);
    o1.start(t); o1.stop(t + d + .05); o2.start(t); o2.stop(t + d + .05);
    oneShot(o1, [g, g2, p, sg]); oneShot(o2, [g2]);
  }

  var PENT = [0, 2, 4, 7, 9]; /* C major pentatonic */
  function motif() {
    var ac = S.ac, t = ac.currentTime + .1, n = 2 + Math.floor(Math.random() * 4);
    var idx = Math.floor(rnd(0, 5)), pan = rnd(-.35, .35);
    for (var i = 0; i < n; i++) {
      var midi = 60 + PENT[idx % 5] + 12 * Math.floor(idx / 5); /* C4 .. A5 */
      pianoNote(midi, t, rnd(3.2, 5.2), pan + rnd(-.1, .1), rnd(.035, .06));
      t += rnd(1.1, 2.2);
      var step = Math.random() < .6 ? (Math.random() < .5 ? 1 : -1) : (Math.random() < .5 ? 2 : -2);
      idx = Math.max(0, Math.min(6, idx + step));
    }
  }

  /* ------------------------------------------------------------ module API */
  window.Ambience = window.Ambience || {};
  window.Ambience.mods = window.Ambience.mods || {};
  window.Ambience.mods['minecraft'] = {
    start: function (ac, out, U) {
      S = { ac: ac, U: U, live: [], mg: null, rvIn: null };
      var mg = gainN(ac, 1); mg.connect(out); S.mg = mg;
      var rvIn = gainN(ac, 1), rv = U.reverb(ac, 5.5, 2.2), rvOut = gainN(ac, .55);
      rvIn.connect(rv); rv.connect(rvOut); rvOut.connect(mg); S.rvIn = rvIn;

      beds(ac, mg);
      stops.push(U.every(4, 10, chirpBird));
      stops.push(U.every(3, 10, drip));
      stops.push(U.every(1.5, 4.5, plip));
      stops.push(U.every(40, 90, rumble));
      stops.push(U.every(14, 32, steps));
      stops.push(U.every(2, 6, flutter));
      stops.push(U.every(20, 40, gust));
      stops.push(U.every(10, 25, motif));
    },
    stop: function () {
      var s = S; if (!s) return; S = null;
      stops.forEach(function (f) { try { f(); } catch (e) {} }); stops = [];
      try { s.mg.gain.cancelScheduledValues(s.ac.currentTime); s.mg.gain.setTargetAtTime(0, s.ac.currentTime, .35); } catch (e) {}
      setTimeout(function () {
        s.live.forEach(function (n) {
          try { if (n.stop) n.stop(); } catch (e) {}
          try { n.disconnect(); } catch (e) {}
        });
        try { s.mg.disconnect(); } catch (e) {}
      }, 1600);
    }
  };
})();
