/* CS:GO-style empty concrete industrial hall: fluorescent buzz, vent fan, wind through gaps, sub rumble,
   dripping water with long echo, distant door clangs, pigeon flutters, ballast ticks, cold sparse motif. */
(function () {
  var stops = [], nodes = [];
  Ambience.mods['csgo'] = {
    start: function (ac, out, U) {
      stops = []; nodes = [];
      function rnd(a, b) { return a + Math.random() * (b - a); }
      function gain(v) { var g = ac.createGain(); g.gain.value = v; return g; }
      function filt(type, f, q) { var x = ac.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = q; return x; }
      function pan(p) { if (ac.createStereoPanner) { var s = ac.createStereoPanner(); s.pan.value = p; return s; } return gain(1); }
      function oscS(type, f) { var o = ac.createOscillator(); o.type = type; o.frequency.value = f; return o; }
      function keep(n) { nodes.push(n); return n; }
      function lfo(f, depth, param) { var o = keep(oscS('sine', f)), g = keep(gain(depth)); o.connect(g); g.connect(param); o.start(); }
      function later(lo, hi, fn) { stops.push(U.every(lo, hi, fn)); }
      function free(list, ms) { setTimeout(function () { list.forEach(function (n) { try { n.disconnect(); } catch (e) {} }); }, ms); }

      /* master bus + hall reverb + long dripping echo */
      var mix = keep(gain(0.9)); mix.connect(out);
      var hall = keep(U.reverb(ac, 5.5, 2.4)), hallOut = keep(gain(0.5));
      hall.connect(hallOut); hallOut.connect(mix);
      var dl = keep(ac.createDelay(2)); dl.delayTime.value = 0.41;
      var fb = keep(gain(0.42));
      dl.connect(fb); fb.connect(dl); dl.connect(mix);

      /* ---- beds ---- */
      // 1. fluorescent buzz + tube sizzle
      var b1 = keep(oscS('sine', 100)), b1g = keep(gain(0.012));
      b1.connect(b1g); b1g.connect(mix); b1.start();
      var siz = keep(U.loopNoise(ac, 'white', 3)), sizF = keep(filt('bandpass', 5200, 8)), sizG = keep(gain(0.0035));
      siz.connect(sizF); sizF.connect(sizG); sizG.connect(mix);

      // 2. ventilation fan: pink rumble with blade-pass wobble, tonal hum
      var fanSrc = keep(U.loopNoise(ac, 'pink', 4)), fanLP = keep(filt('lowpass', 260, 0.7));
      var fanG = keep(gain(0.05)), blade = keep(gain(1));
      fanSrc.connect(fanLP); fanLP.connect(fanG); fanG.connect(blade); blade.connect(mix);
      lfo(0.23, 0.012, fanG.gain); lfo(5.8, 0.25, blade.gain);
      var hum = keep(oscS('sine', 58.5)), hg = keep(gain(0.008));
      hum.connect(hg); hg.connect(mix); hum.start();

      // 3. wind howling through gaps: broad body + thin whistle, both slowly sweeping
      var wsrc = keep(U.loopNoise(ac, 'pink', 4)), wbp = keep(filt('bandpass', 700, 5)), wg = keep(gain(0.03));
      wsrc.connect(wbp); wbp.connect(wg); wg.connect(mix);
      lfo(0.07, 380, wbp.frequency); lfo(0.11, 0.012, wg.gain);
      var wsrc2 = keep(U.loopNoise(ac, 'white', 4)), wbp2 = keep(filt('bandpass', 1800, 14)), wg2 = keep(gain(0.0045));
      wsrc2.connect(wbp2); wbp2.connect(wg2); wg2.connect(mix);
      lfo(0.047, 260, wbp2.frequency);

      // 4. deep sub rumble: 34 Hz sine + brown rumble
      var sub = keep(oscS('sine', 34)), subG = keep(gain(0.035));
      sub.connect(subG); subG.connect(mix); sub.start(); lfo(0.04, 0.02, subG.gain);
      var brs = keep(U.loopNoise(ac, 'brown', 6)), brLP = keep(filt('lowpass', 90, 0.6)), brG = keep(gain(0.06));
      brs.connect(brLP); brLP.connect(brG); brG.connect(mix);

      /* ---- one-shots ---- */
      // water drip into the echo line
      later(1.5, 6, function () {
        var t = ac.currentTime + 0.01, len = 0.16, o = oscS('sine', rnd(1900, 2600)), g = gain(0), p = pan(rnd(-0.7, 0.7));
        o.frequency.setValueAtTime(o.frequency.value, t); o.frequency.exponentialRampToValueAtTime(rnd(900, 1200), t + 0.09);
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(rnd(0.06, 0.11), t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
        o.connect(g); g.connect(p); p.connect(mix); p.connect(dl); p.connect(hall);
        o.start(t); o.stop(t + len + 0.05);
        free([o, g, p], (len + 0.3) * 1000);
      });

      // distant metal door clang: inharmonic partials + short transient
      later(25, 60, function () {
        var t = ac.currentTime + 0.02, p = pan(rnd(-0.8, 0.8)), g = gain(0.5), list = [g, p];
        var parts = [[172, 0.09, 2.6], [413, 0.05, 2.0], [631, 0.035, 1.5], [906, 0.02, 1.0], [1310, 0.01, 0.7]];
        g.connect(p); p.connect(mix); p.connect(hall);
        parts.forEach(function (pt) {
          var o = oscS('sine', pt[0] * rnd(0.996, 1.004)), e = gain(0);
          o.connect(e); e.connect(g);
          e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(pt[1] * rnd(0.8, 1.2), t + 0.003); e.gain.exponentialRampToValueAtTime(0.0001, t + pt[2]);
          o.start(t); o.stop(t + pt[2] + 0.05); list.push(o, e);
        });
        var s = ac.createBufferSource(), hp = filt('highpass', 2400, 0.7), tg = gain(0);
        s.buffer = U.noise(ac, 'white', 0.5);
        tg.gain.setValueAtTime(0.08, t); tg.gain.exponentialRampToValueAtTime(0.0001, t + 0.03);
        s.connect(hp); hp.connect(tg); tg.connect(g);
        s.start(t, 0, 0.03); s.stop(t + 0.04); list.push(s, hp, tg);
        free(list, 4500);
      });

      // pigeon wing flutter (AM bursts of band-passed noise), sometimes a coo
      later(16, 38, function () {
        var t = ac.currentTime + 0.02, n = Math.floor(rnd(9, 15)), dur = 0.02 + n * 0.05;
        var p = pan(rnd(-0.9, 0.9)), bp = filt('bandpass', rnd(2400, 3400), 1.8), g = gain(0), s = ac.createBufferSource();
        var list = [s, bp, g, p], i;
        s.buffer = U.noise(ac, 'white', 1);
        s.connect(bp); bp.connect(g); g.connect(p); p.connect(mix); p.connect(hall);
        s.start(t, rnd(0, 0.8)); s.stop(t + dur + 0.1);
        g.gain.setValueAtTime(0, t);
        for (i = 0; i < n; i++) {
          var a = t + 0.02 + i * 0.05;
          g.gain.linearRampToValueAtTime(rnd(0.035, 0.07), a + 0.01);
          g.gain.linearRampToValueAtTime(0.002, a + 0.04);
        }
        g.gain.linearRampToValueAtTime(0, t + dur + 0.05);
        if (Math.random() < 0.4) {
          var c = oscS('sine', rnd(360, 420)), cg = gain(0), ct = t + rnd(0.1, 0.5);
          c.frequency.setValueAtTime(c.frequency.value, ct); c.frequency.linearRampToValueAtTime(c.frequency.value * 0.86, ct + 0.7);
          cg.gain.setValueAtTime(0, ct); cg.gain.linearRampToValueAtTime(0.025, ct + 0.12); cg.gain.linearRampToValueAtTime(0, ct + 0.8);
          c.connect(cg); cg.connect(p); c.start(ct); c.stop(ct + 0.85); list.push(c, cg);
        }
        free(list, (dur + 1.2) * 1000);
      });

      // gust swelling through the hall
      later(20, 40, function () {
        var t = ac.currentTime + 0.02, dur = 4.3, s = ac.createBufferSource(), bp = filt('bandpass', rnd(450, 650), 0.9);
        var g = gain(0), p = pan(rnd(-0.8, 0.8));
        s.buffer = U.noise(ac, 'pink', 6);
        s.connect(bp); bp.connect(g); g.connect(p); p.connect(mix);
        s.start(t, rnd(0, 3)); s.stop(t + dur + 0.1);
        bp.frequency.setValueAtTime(bp.frequency.value, t); bp.frequency.linearRampToValueAtTime(bp.frequency.value * 1.8, t + dur);
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(rnd(0.025, 0.04), t + 1.6); g.gain.linearRampToValueAtTime(0, t + dur);
        free([s, bp, g, p], (dur + 0.5) * 1000);
      });

      // fluorescent ballast tick (one or two sharp clicks)
      later(35, 80, function () {
        var base = ac.currentTime + 0.02, k, n = Math.random() < 0.5 ? 1 : 2;
        for (k = 0; k < n; k++) {
          (function (tt) {
            var s = ac.createBufferSource(), bp = filt('bandpass', rnd(5200, 6800), 2.5), g = gain(0), p = pan(rnd(-0.6, 0.6));
            s.buffer = U.noise(ac, 'white', 0.5);
            s.connect(bp); bp.connect(g); g.connect(p); p.connect(mix);
            g.gain.setValueAtTime(0, tt); g.gain.linearRampToValueAtTime(rnd(0.03, 0.05), tt + 0.002); g.gain.exponentialRampToValueAtTime(0.0001, tt + 0.03);
            s.start(tt, rnd(0, 0.4)); s.stop(tt + 0.04);
            free([s, bp, g, p], 500);
          })(base + k * rnd(0.08, 0.12));
        }
      });

      // distant pipe / door thump, low and felt more than heard
      later(22, 50, function () {
        var t = ac.currentTime + 0.02, o = oscS('sine', rnd(55, 68)), g = gain(0), p = pan(rnd(-0.5, 0.5));
        o.frequency.setValueAtTime(o.frequency.value, t); o.frequency.exponentialRampToValueAtTime(30, t + 0.5);
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.22, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.8);
        o.connect(g); g.connect(p); p.connect(mix); p.connect(hall);
        o.start(t); o.stop(t + 2);
        free([o, g, p], 2500);
      });

      // loose cable / chain pinging against a steel pole (inharmonic partials)
      later(12, 28, function () {
        var t = ac.currentTime + 0.02, base = rnd(900, 1400), p = pan(rnd(-1, 1)), list = [p];
        var parts = [[1, 0.05], [2.13, 0.025], [3.71, 0.012], [5.02, 0.006]];
        p.connect(mix); p.connect(hall);
        parts.forEach(function (pt) {
          var o = oscS('sine', base * pt[0]), e = gain(0);
          o.connect(e); e.connect(p);
          e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(pt[1] * rnd(0.8, 1.2), t + 0.003); e.gain.exponentialRampToValueAtTime(0.0001, t + 1.6);
          o.start(t); o.stop(t + 1.7); list.push(o, e);
        });
        free(list, 2000);
      });

      // very sparse cold motif: 3 soft tones, drowned in the hall reverb
      later(22, 35, function () {
        var set = [146.83, 174.61, 220, 261.63, 293.66], t = ac.currentTime + 0.05, p = pan(rnd(-0.4, 0.4)), list = [p], i;
        p.connect(hall);
        for (i = 0; i < 3; i++) {
          var a = t + i * rnd(1.6, 2.4), f = set[Math.floor(Math.random() * set.length)], o = oscS('triangle', f), e = gain(0);
          o.connect(e); e.connect(p);
          e.gain.setValueAtTime(0, a); e.gain.linearRampToValueAtTime(0.02, a + 0.6); e.gain.exponentialRampToValueAtTime(0.0001, a + 4);
          o.start(a); o.stop(a + 4.1); list.push(o, e);
        }
        free(list, 12000);
      });
    },
    stop: function () {
      stops.forEach(function (f) { try { f(); } catch (e) {} }); stops = [];
      var ns = nodes; nodes = [];
      setTimeout(function () {
        ns.forEach(function (n) { try { if (n.stop) n.stop(); } catch (e) {} try { n.disconnect(); } catch (e) {} });
      }, 2000);
    }
  };
})();
