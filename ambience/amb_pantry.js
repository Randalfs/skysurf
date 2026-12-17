/* Dark kitchen pantry at night, heard from cockroach height (fully synthesised, Web Audio only).
   Beds: room tone, fridge compressor hum (cycles), draughty window wind, low dread drone.
   One-shots: slow tap drips with echo, wooden creaks, roach skitter runs, distant wall clock,
   rare far-off footsteps then a door, and a sparse low minor motif through a long reverb. */
(function () {
  var stops = [], nodes = [], alive = false, fridgeH = null;

  Ambience.mods['pantry'] = {
    start: function (ac, out, U) {
      alive = true; stops = []; nodes = []; fridgeH = null;
      var sr = ac.sampleRate;

      function rnd(a, b) { return a + Math.random() * (b - a); }
      function track(n) { nodes.push(n); return n; }
      function gain(v) { var g = track(ac.createGain()); g.gain.value = v; return g; }
      function filt(type, f, q) { var x = track(ac.createBiquadFilter()); x.type = type; x.frequency.value = f; x.Q.value = q || .7; return x; }
      function pan(p) {
        if (ac.createStereoPanner) { var s = track(ac.createStereoPanner()); s.pan.value = Math.max(-1, Math.min(1, p)); return s; }
        return gain(1);
      }
      function osc(type, f) { var o = track(ac.createOscillator()); o.type = type; o.frequency.value = f; o.start(); return o; }
      /* free a short one-shot node chain once its source has ended */
      function freeOnEnd(src, chain) {
        src.onended = function () {
          chain.forEach(function (n) { try { n.disconnect(); } catch (e) {} });
          try { src.disconnect(); } catch (e) {}
        };
      }
      /* schedule-and-forget: a one-shot oscillator voice with its own gain and pan */
      function blip(freq, endFreq, t, dur, peak, p, dest) {
        var o = ac.createOscillator(), g = ac.createGain(), pn = pan(p);
        o.type = 'sine';
        o.frequency.setValueAtTime(freq, t);
        o.frequency.exponentialRampToValueAtTime(endFreq, t + dur * .6);
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + .004); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
        o.connect(g); g.connect(pn); pn.connect(dest);
        o.start(t); o.stop(t + dur + .05);
        freeOnEnd(o, [g, pn]);
      }

      /* ---- reverb send and echo (shared by one-shots) ---- */
      var revIn = gain(1), rev = U.reverb(ac, 3.4, 2.9), revOut = gain(.55);
      track(rev);
      revIn.connect(rev); rev.connect(revOut); revOut.connect(out);

      var dly = track(ac.createDelay(1.0)); dly.delayTime.value = .29;
      var dfb = gain(.36), dlp = filt('lowpass', 2300, .5), dOut = gain(.45);
      dly.connect(dfb); dfb.connect(dlp); dlp.connect(dly);
      dly.connect(dOut); dOut.connect(out);

      /* ---- bed 1: room tone (pink noise, very dark) ---- */
      var roomSrc = U.loopNoise(ac, 'pink', 6); track(roomSrc);
      var roomLp = filt('lowpass', 260, .5), roomG = gain(.045);
      roomSrc.connect(roomLp); roomLp.connect(roomG); roomG.connect(out);

      /* ---- bed 2: low dread drone under everything ---- */
      var drone = osc('sine', 38), droneG = gain(.018);
      drone.connect(droneG); droneG.connect(out);

      /* ---- bed 3: fridge compressor hum, cycling on and off ---- */
      var fg = track(ac.createGain()); fg.gain.value = 0; fg.connect(out);
      var h1 = osc('sine', 55), h1g = gain(.05), h2 = osc('sine', 110), h2g = gain(.018);
      h1.connect(h1g); h1g.connect(fg); h2.connect(h2g); h2g.connect(fg);

      function fridgeCycle(on) {
        if (!alive) return;
        var t = ac.currentTime;
        fg.gain.cancelScheduledValues(t); fg.gain.setValueAtTime(fg.gain.value, t);
        if (on) {
          fg.gain.linearRampToValueAtTime(1, t + 1.6);
          fridgeH = setTimeout(function () { fridgeCycle(false); }, rnd(12, 22) * 1000);
        } else {
          fg.gain.linearRampToValueAtTime(0, t + 2.2);
          fridgeH = setTimeout(function () { fridgeCycle(true); }, rnd(18, 40) * 1000);
        }
      }
      fridgeH = setTimeout(function () { fridgeCycle(true); }, rnd(2, 5) * 1000);

      /* ---- bed 4: draught at a window gap ---- */
      var windSrc = U.loopNoise(ac, 'pink', 5); track(windSrc);
      var windBp = filt('bandpass', 850, .6), windG = gain(.013);
      var windLfo = osc('sine', .06), windLfoG = gain(.008);
      windSrc.connect(windBp); windBp.connect(windG); windG.connect(out);
      windLfo.connect(windLfoG); windLfoG.connect(windG.gain);

      /* ---- shared click buffer for roach legs and clock ---- */
      var clickN = Math.floor(sr * .012), clickBuf = ac.createBuffer(1, clickN, sr), cd = clickBuf.getChannelData(0);
      for (var i = 0; i < clickN; i++) cd[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / clickN, 3);

      /* ---- one-shot: slow tap drip with echo ---- */
      function drip() {
        var t = ac.currentTime, peak = rnd(.06, .1), p = rnd(-.7, .7);
        blip(rnd(1500, 2400), rnd(900, 1200), t, .16, peak, p, out);
        var pn = pan(p); /* echo send, panned the same */
        var o2 = ac.createOscillator(), g2 = ac.createGain();
        o2.type = 'sine'; o2.frequency.value = rnd(1500, 2200);
        g2.gain.setValueAtTime(0, t); g2.gain.linearRampToValueAtTime(peak * .8, t + .004); g2.gain.exponentialRampToValueAtTime(.0001, t + .08);
        o2.connect(g2); g2.connect(pn); pn.connect(dly); pn.connect(revIn);
        o2.start(t); o2.stop(t + .12);
        freeOnEnd(o2, [g2, pn]);
        if (Math.random() < .2) { /* occasional double drip */
          blip(rnd(1400, 2000), rnd(900, 1100), t + rnd(.35, .5), .14, peak * .7, p, dly);
        }
      }
      stops.push(U.every(2.6, 7.5, drip));

      /* ---- one-shot: wooden house creak ---- */
      function creak() {
        var t = ac.currentTime, d = rnd(.9, 1.8), src = ac.createBufferSource();
        src.buffer = U.noise(ac, 'pink', 3);
        var bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 12;
        var f0 = rnd(380, 620); bp.frequency.setValueAtTime(f0, t); bp.frequency.linearRampToValueAtTime(f0 * rnd(1.25, 1.7), t + d);
        var g = ac.createGain(), pn = pan(rnd(-.8, .8));
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(rnd(.07, .13), t + d * .35); g.gain.linearRampToValueAtTime(0, t + d);
        src.connect(bp); bp.connect(g); g.connect(pn); pn.connect(out); pn.connect(revIn);
        src.start(t, Math.random() * 2); src.stop(t + d + .1);
        freeOnEnd(src, [bp, g, pn]);
      }
      stops.push(U.every(6, 14, creak));

      /* ---- one-shot: roach skitter runs (fast clicky legs that drift across the stereo field) ---- */
      function skitter() {
        var t = ac.currentTime, legs = 4 + Math.floor(Math.random() * 4), hp = ac.createBiquadFilter(), g = ac.createGain();
        var pn = pan(rnd(-.9, .9)), p1 = rnd(-.9, .9), gap = rnd(.032, .05), level = rnd(.05, .09);
        hp.type = 'highpass'; hp.frequency.value = rnd(2600, 3400); hp.Q.value = .8;
        pn.pan.setValueAtTime(pn.pan.value, t); pn.pan.linearRampToValueAtTime(p1, t + legs * gap);
        hp.connect(g); g.connect(pn); pn.connect(out);
        for (var k = 0; k < legs; k++) {
          var tt = t + k * gap * rnd(.8, 1.2), s = ac.createBufferSource();
          s.buffer = clickBuf; s.playbackRate.value = rnd(.85, 1.25);
          var lg = ac.createGain();
          lg.gain.setValueAtTime(level * rnd(.7, 1), tt);
          s.connect(lg); lg.connect(hp);
          s.start(tt); s.stop(tt + .02);
          freeOnEnd(s, [lg]);
        }
        setTimeout(function () { [hp, g, pn].forEach(function (n) { try { n.disconnect(); } catch (e) {} }); }, (legs * gap + .4) * 1000);
      }
      stops.push(U.every(14, 40, skitter));

      /* ---- one-shot: distant wall clock tick (alternating tick and tock) ---- */
      var clockBp = filt('bandpass', 2600, 3.5), clockOut = gain(.7);
      clockBp.connect(clockOut); clockOut.connect(out); clockOut.connect(revIn);
      var tockPhase = 0;
      function tick() {
        var t = ac.currentTime, s = ac.createBufferSource(), g = ac.createGain();
        s.buffer = clickBuf; s.playbackRate.value = tockPhase ? .8 : 1.05; tockPhase ^= 1;
        g.gain.setValueAtTime(tockPhase ? .028 : .04, t);
        s.connect(g); g.connect(clockBp);
        s.start(t); s.stop(t + .02);
        freeOnEnd(s, [g]);
      }
      stops.push(U.every(.98, 1.02, tick));

      /* ---- rare event: far-off muffled footsteps, then a door ---- */
      function footstepsAndDoor() {
        var t0 = ac.currentTime + .2, n = 4 + Math.floor(Math.random() * 2), k;
        var mf = filt('lowpass', 340, .6), mpan = pan(rnd(-.4, .4)), mg = gain(1);
        mf.connect(mg); mg.connect(mpan); mpan.connect(out); mpan.connect(revIn);
        for (k = 0; k < n; k++) {
          var tt = t0 + k * rnd(.5, .62), s = ac.createBufferSource(), g = ac.createGain();
          s.buffer = U.noise(ac, 'brown', 1); s.playbackRate.value = rnd(.9, 1.1);
          g.gain.setValueAtTime(0, tt); g.gain.linearRampToValueAtTime(rnd(.05, .08), tt + .01); g.gain.exponentialRampToValueAtTime(.0001, tt + .14);
          s.connect(g); g.connect(mf);
          s.start(tt, Math.random() * .5); s.stop(tt + .16);
          freeOnEnd(s, [g]);
        }
        var td = t0 + n * .56 + 1.4;
        var ds = ac.createBufferSource(), dbp = ac.createBiquadFilter(), dg = ac.createGain(), dp = pan(rnd(-.5, .5));
        ds.buffer = U.noise(ac, 'pink', 2);
        dbp.type = 'bandpass'; dbp.frequency.value = 420; dbp.Q.value = 1.6;
        dg.gain.setValueAtTime(0, td); dg.gain.linearRampToValueAtTime(.07, td + .02); dg.gain.exponentialRampToValueAtTime(.0001, td + .9);
        ds.connect(dbp); dbp.connect(dg); dg.connect(dp); dp.connect(out); dp.connect(revIn);
        ds.start(td, Math.random()); ds.stop(td + 1);
        freeOnEnd(ds, [dbp, dg, dp]);
        blip(82, 48, td, .45, .05, dp.pan.value, out);
        setTimeout(function () { [mf, mg, mpan].forEach(function (n) { try { n.disconnect(); } catch (e) {} }); }, (n * .6 + 2.5) * 1000);
      }
      stops.push(U.every(55, 120, footstepsAndDoor));

      /* ---- sparse musical motif: low, minor, very far and very wet ---- */
      function motif() {
        var t = ac.currentTime + .2, notes = [146.83, 155.56, 110], k;
        for (k = 0; k < notes.length; k++) {
          var tt = t + k * 1.5, o = ac.createOscillator(), o2 = ac.createOscillator(), g = ac.createGain(), send = ac.createGain();
          o.type = 'triangle'; o.frequency.value = notes[k];
          o2.type = 'sine'; o2.frequency.value = notes[k] * 2;
          g.gain.setValueAtTime(0, tt); g.gain.linearRampToValueAtTime(.022, tt + .6); g.gain.exponentialRampToValueAtTime(.0001, tt + 4);
          send.gain.value = .9;
          o.connect(g); o2.connect(g); g.connect(send); send.connect(revIn);
          o.start(tt); o2.start(tt); o.stop(tt + 4.1); o2.stop(tt + 4.1);
          freeOnEnd(o, [g, send]);
        }
      }
      stops.push(U.every(18, 30, motif));
    },

    stop: function () {
      alive = false;
      stops.forEach(function (f) { try { f(); } catch (e) {} });
      stops = [];
      if (fridgeH) { clearTimeout(fridgeH); fridgeH = null; }
      /* let the hub fade the output first, then stop and free the long-lived nodes */
      var ns = nodes; nodes = [];
      setTimeout(function () {
        ns.forEach(function (n) {
          try { if (n.stop) n.stop(); } catch (e) {}
          try { n.disconnect(); } catch (e) {}
        });
      }, 1600);
    }
  };
})();
