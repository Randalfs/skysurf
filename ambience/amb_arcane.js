/* Violet arcane singularity soundscape (fully synthesised, Web Audio only).
   Beds: gravitational sub drone with slow beating, formant-filtered whisper voices,
   glassy crystalline partials, rising/falling swell. One-shots: rune chimes, distant
   thunder rumbles, whisper bursts, gravity pulses, glass glissandi, sparse motif. */
(function () {
  var stops = [], nodes = [];
  function track(n) { nodes.push(n); return n; }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function disc(n) { try { n.disconnect(); } catch (e) {} }

  window.Ambience.mods['arcane'] = {
    start: function (ac, out, U) {
      var t0 = ac.currentTime;

      /* master bed bus: fades in so nothing starts with a click */
      var mg = track(ac.createGain());
      mg.gain.setValueAtTime(0, t0); mg.gain.linearRampToValueAtTime(1, t0 + 4);
      mg.connect(out);

      /* shared reverb for shimmer and one-shots */
      var rv = track(U.reverb(ac, 6, 2.0));
      var rvg = track(ac.createGain()); rvg.gain.value = .6;
      rv.connect(rvg); rvg.connect(out);

      function lfo(rate, depth, target) {
        var o = track(ac.createOscillator()); o.type = 'sine'; o.frequency.value = rate;
        var g = track(ac.createGain()); g.gain.value = depth;
        o.connect(g); g.connect(target); o.start(t0);
        return o;
      }

      /* 1. gravitational sub drone: two close frequencies beat slowly */
      var dlp = track(ac.createBiquadFilter()); dlp.type = 'lowpass'; dlp.frequency.value = 150; dlp.Q.value = .8;
      var droneBus = track(ac.createGain()); droneBus.gain.value = .5;
      dlp.connect(droneBus); droneBus.connect(mg);
      lfo(.02, 30, dlp.frequency);
      lfo(.035, .2, droneBus.gain);
      [[34, .2], [34.6, .18], [51, .06]].forEach(function (c) {
        var o = track(ac.createOscillator()); o.type = 'sine'; o.frequency.value = c[0];
        var g = track(ac.createGain()); g.gain.value = c[1];
        o.connect(g); g.connect(dlp); o.start(t0);
      });

      /* 2. whisper voices: pink noise through three moving formant bandpasses */
      var wn = track(U.loopNoise(ac, 'pink', 8));
      var wbus = track(ac.createGain()); wbus.gain.value = .12;
      wbus.connect(mg);
      lfo(.09, .07, wbus.gain);
      [[380, .13, 60], [1200, .19, 200], [2500, .07, 350]].forEach(function (c) {
        var bp = track(ac.createBiquadFilter()); bp.type = 'bandpass'; bp.frequency.value = c[0]; bp.Q.value = 9;
        wn.connect(bp); bp.connect(wbus);
        lfo(c[1], c[2], bp.frequency);
      });

      /* 3. crystalline glass partials with slow tremolo */
      var cbus = track(ac.createGain()); cbus.gain.value = .6;
      cbus.connect(mg); cbus.connect(rv);
      [[1760, .016, .31], [2650, .011, .19], [3960, .007, .43]].forEach(function (c) {
        var o = track(ac.createOscillator()); o.type = 'sine'; o.frequency.value = c[0];
        var g = track(ac.createGain()); g.gain.value = c[1];
        o.connect(g); g.connect(cbus); o.start(t0);
        lfo(c[2], c[1] * .6, g.gain);
      });

      /* 4. rising and falling swell: brown noise with slow cutoff and level LFOs */
      var sn = track(U.loopNoise(ac, 'brown', 6));
      var slp = track(ac.createBiquadFilter()); slp.type = 'lowpass'; slp.frequency.value = 400; slp.Q.value = 1.2;
      var sg = track(ac.createGain()); sg.gain.value = .08;
      sn.connect(slp); slp.connect(sg); sg.connect(mg);
      lfo(.025, 260, slp.frequency);
      lfo(.025, .05, sg.gain);

      /* one-shot helpers: self-cleaning sine ping with reverb send */
      function ping(t, f, dur, vol, p, wet) {
        var o = ac.createOscillator(); o.type = 'sine'; o.frequency.value = f;
        var g = ac.createGain(), sp = ac.createStereoPanner(), s = ac.createGain();
        sp.pan.value = p; s.gain.value = wet;
        o.connect(g); g.connect(sp); sp.connect(out); sp.connect(s); s.connect(rv);
        U.env(g, t, .004, dur, vol);
        o.start(t); o.stop(t + dur + .1);
        o.onended = function () { disc(o); disc(g); disc(sp); disc(s); };
      }

      /* 5. rune chime pings: inharmonic partials, random pitch and pan */
      stops.push(U.every(3.5, 8, function () {
        var scale = [293.66, 329.63, 392, 440, 523.25, 587.33];
        var base = scale[Math.floor(Math.random() * scale.length)], p = rnd(-.8, .8), t = ac.currentTime;
        ping(t, base, rnd(2.2, 3.6), .05, p, .8);
        ping(t, base * 2.32, rnd(1.2, 2), .016, p, .9);
        ping(t, base * 4.25, rnd(.6, 1.2), .008, p, 1);
      }));

      /* 6. distant thunder rumble: low brown noise plus a falling sub thump */
      stops.push(U.every(18, 35, function () {
        var t = ac.currentTime;
        var src = ac.createBufferSource(); src.buffer = U.noise(ac, 'brown', 6);
        var lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 110;
        var g = ac.createGain(), sp = ac.createStereoPanner(), s = ac.createGain();
        sp.pan.value = rnd(-.4, .4); s.gain.value = .5;
        src.connect(lp); lp.connect(g); g.connect(sp); sp.connect(out); sp.connect(s); s.connect(rv);
        U.env(g, t, 1.8, 4.2, .22);
        src.start(t, 0); src.stop(t + 6);
        var o = ac.createOscillator(); o.type = 'sine';
        o.frequency.setValueAtTime(rnd(38, 46), t); o.frequency.exponentialRampToValueAtTime(22, t + 5);
        var sg = ac.createGain(); U.env(sg, t, 1.2, 4, .18);
        o.connect(sg); sg.connect(out);
        o.start(t); o.stop(t + 5.5);
        src.onended = function () { disc(src); disc(lp); disc(g); disc(sp); disc(s); };
        o.onended = function () { disc(o); disc(sg); };
      }));

      /* 7. whisper bursts: pink noise through a sweeping formant bandpass */
      stops.push(U.every(7, 14, function () {
        var t = ac.currentTime, up = Math.random() < .5;
        var src = ac.createBufferSource(); src.buffer = U.noise(ac, 'pink', 4);
        var bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 8;
        bp.frequency.setValueAtTime(up ? 400 : 1400, t);
        bp.frequency.exponentialRampToValueAtTime(up ? 1800 : 500, t + 2);
        var g = ac.createGain(), sp = ac.createStereoPanner(), s = ac.createGain();
        sp.pan.value = rnd(-.9, .9); s.gain.value = .5;
        src.connect(bp); bp.connect(g); g.connect(sp); sp.connect(out); sp.connect(s); s.connect(rv);
        U.env(g, t, .6, 1.4, rnd(.04, .07));
        src.start(t, Math.random() * 2); src.stop(t + 2.2);
        src.onended = function () { disc(src); disc(bp); disc(g); disc(sp); disc(s); };
      }));

      /* 8. gravity pulses: sub sweep falling into the singularity */
      stops.push(U.every(12, 22, function () {
        var t = ac.currentTime;
        var o = ac.createOscillator(); o.type = 'sine';
        o.frequency.setValueAtTime(56, t); o.frequency.exponentialRampToValueAtTime(26, t + 2.2);
        var g = ac.createGain(); U.env(g, t, .04, 2.4, rnd(.15, .2));
        o.connect(g); g.connect(out);
        o.start(t); o.stop(t + 2.6);
        o.onended = function () { disc(o); disc(g); };
      }));

      /* 9. glass glissandi: slow rising or falling shimmer lines */
      stops.push(U.every(15, 25, function () {
        var t = ac.currentTime, up = Math.random() < .6, f0 = rnd(900, 1300);
        var f1 = up ? f0 * rnd(1.4, 1.6) : f0 * rnd(.65, .75);
        var o = ac.createOscillator(); o.type = 'sine';
        o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + 3.2);
        var g = ac.createGain(), sp = ac.createStereoPanner(), s = ac.createGain();
        sp.pan.value = rnd(-.8, .8); s.gain.value = 1;
        o.connect(g); g.connect(sp); sp.connect(out); sp.connect(s); s.connect(rv);
        U.env(g, t, 1.2, 2, .02);
        o.start(t); o.stop(t + 3.6);
        o.onended = function () { disc(o); disc(g); disc(sp); disc(s); };
      }));

      /* 10. sparse motif: 3-5 notes on a dorian-like scale, long reverb */
      var sc = [0, 2, 3, 5, 7, 9, 10];
      stops.push(U.every(16, 26, function () {
        var n = 3 + Math.floor(rnd(0, 3)), idx = Math.floor(rnd(0, 7)), t = ac.currentTime, i;
        var pan = rnd(-.5, .5);
        for (i = 0; i < n; i++) {
          var f = 146.83 * Math.pow(2, sc[idx] / 12) * (Math.random() < .5 ? 1 : 2);
          ping(t + i * rnd(.9, 1.4), f, 3.5, .045, pan, 1);
          idx = Math.max(0, Math.min(6, idx + (Math.random() < .5 ? -1 : 1) * (Math.random() < .3 ? 2 : 1)));
        }
      }));
    },
    stop: function () {
      stops.forEach(function (f) { try { f(); } catch (e) {} });
      stops = [];
      nodes.forEach(function (n) {
        if (typeof n.stop === 'function') { try { n.stop(); } catch (e) {} }
        disc(n);
      });
      nodes = [];
    }
  };
})();
