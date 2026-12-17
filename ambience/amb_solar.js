/* Solar soundscape: surfing inside a star. Fully synthesised (Web Audio only).
   Beds: plasma furnace roar, brown rumble, broad solar hiss, sizzle, sub-bass heartbeat throb,
   heat-haze shimmer partials, choir-like formant pad. One-shots: crackle clusters, flare whooshes
   that rise and burst, distant plasma-eruption booms, sparse choral swells. */
(function () {
  Ambience.mods['solar'] = {
    start: function (ac, out, U) {
      var stops = [], nodes = [], live = [];
      var T = ac.currentTime;
      function rnd(a, b) { return a + Math.random() * (b - a); }
      function g(v) { var x = ac.createGain(); x.gain.value = v; nodes.push(x); return x; }
      function o(type, f) { var x = ac.createOscillator(); x.type = type; x.frequency.value = f; nodes.push(x); return x; }
      function bq(type, f, q) { var x = ac.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = q || .7; nodes.push(x); return x; }
      function pan(p) { var x = ac.createStereoPanner ? ac.createStereoPanner() : ac.createGain(); if (x.pan) x.pan.value = p; nodes.push(x); return x; }
      /* slow LFO whose output adds +-depth onto target (AudioParam or node) */
      function lfo(f, depth, target) { var l = o('sine', f), d = g(depth); l.connect(d); d.connect(target); l.start(0); return l; }
      /* one-shot bookkeeping: frees its nodes when the source ends */
      function shot(src, dead) {
        live.push(src);
        src.onended = function () {
          var i = live.indexOf(src); if (i >= 0) live.splice(i, 1);
          try { src.disconnect(); } catch (e) {}
          dead.forEach(function (x) { try { x.disconnect(); } catch (e) {} });
        };
      }
      function send(node, level) { var s = ac.createGain(); s.gain.value = level; node.connect(s); s.connect(verb); return s; }

      var master = g(1); master.connect(out);
      var verb = U.reverb(ac, 5.5, 1.9); nodes.push(verb);
      var verbOut = g(.5); verb.connect(verbOut); verbOut.connect(out);

      /* ---- beds ---- */
      // plasma furnace: pink noise with slow cutoff and level surges
      var furn = U.loopNoise(ac, 'pink', 4); nodes.push(furn);
      var fLP = bq('lowpass', 1200, .8), fG = g(.13);
      furn.connect(fLP); fLP.connect(fG); fG.connect(master);
      lfo(.07, 700, fLP.frequency); lfo(.11, .05, fG.gain);

      // deep roar: brown rumble
      var rum = U.loopNoise(ac, 'brown', 5); nodes.push(rum);
      var rLP = bq('lowpass', 260, .5), rG = g(.12);
      rum.connect(rLP); rLP.connect(rG); rG.connect(master);
      lfo(.05, .05, rG.gain);

      // broad solar hiss: white noise bandpass that sweeps and swells
      var hiss = U.loopNoise(ac, 'white', 3); nodes.push(hiss);
      var hBP = bq('bandpass', 3200, .4), hG = g(.02);
      hiss.connect(hBP); hBP.connect(hG); hG.connect(master);
      lfo(.09, 1200, hBP.frequency); lfo(.13, .012, hG.gain);

      // sizzle: high-passed noise that flickers
      var siz = U.loopNoise(ac, 'white', 2); nodes.push(siz);
      var sHP = bq('highpass', 6000, .6), sG = g(.015);
      siz.connect(sHP); sHP.connect(sG); sG.connect(master);
      lfo(.31, .01, sG.gain);

      // sub-bass heartbeat throb of the star
      var sub = o('sine', 36), subG = g(.14);
      sub.connect(subG); subG.connect(master); sub.start(0);
      lfo(.9, .08, subG.gain);
      var sub2 = o('sine', 54), sub2G = g(.06);
      sub2.connect(sub2G); sub2G.connect(master); sub2.start(0);
      lfo(.45, .03, sub2G.gain);

      // heat-haze shimmer: high partials with vibrato and breathing level
      var shG = g(1); shG.connect(master);
      var vibO = o('sine', 4.7), vibG = g(16); vibO.connect(vibG); vibO.start(0);
      [2100, 2870, 3650].forEach(function (f) {
        var p = o('sine', f), pg = g(.008);
        p.connect(pg); pg.connect(shG); vibG.connect(p.frequency); p.start(0);
      });
      lfo(.21, .6, shG.gain);

      // choir-like pad: four detuned saws through three vowel formants, slow bloom
      var chords = [
        [73.42, 110, 146.83, 174.61],   // Dm
        [58.27, 87.31, 116.54, 146.83], // Bb
        [98, 146.83, 196, 233.08],      // Gm
        [87.31, 130.81, 174.61, 220]    // F
      ];
      var ci = 0;
      var padG = g(0), padIn = g(1);
      padG.gain.setValueAtTime(0, T); padG.gain.linearRampToValueAtTime(.1, T + 7);
      padG.connect(master);
      [[700, 1, 6], [1220, .6, 7], [2600, .35, 8]].forEach(function (fm) {
        var f = bq('bandpass', fm[0], fm[2]), fg = g(fm[1]);
        padIn.connect(f); f.connect(fg); fg.connect(padG);
      });
      var pv = o('sine', .37), pvG = g(9); pv.connect(pvG); pv.start(0);
      var saws = chords[0].map(function (f) {
        var s = o('sawtooth', f), sg = g(.15);
        s.connect(sg); sg.connect(padIn); pvG.connect(s.detune); s.start(0);
        return s;
      });

      /* ---- one-shots ---- */
      var noiseW = U.noise(ac, 'white', 1);
      var noiseP = U.noise(ac, 'pink', 3);
      var noiseB = U.noise(ac, 'brown', 3);

      function crackle(t, peak, centre) {
        var s = ac.createBufferSource(); s.buffer = noiseW;
        var f = bq('bandpass', centre, 1.4), e = g(0), p = pan(rnd(-.9, .9));
        var dur = .02 + Math.random() * .04;
        e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(peak, t + .002); e.gain.exponentialRampToValueAtTime(.0001, t + dur);
        s.connect(f); f.connect(e); e.connect(p); p.connect(master);
        s.start(t, Math.random() * (noiseW.duration - .1), dur + .02); s.stop(t + dur + .02);
        shot(s, [f, e, p]);
      }
      function crackleCluster() {
        var t0 = ac.currentTime, n = 3 + Math.floor(Math.random() * 6), i;
        for (i = 0; i < n; i++) crackle(t0 + i * rnd(.03, .12), rnd(.05, .14), rnd(2000, 6000));
      }

      function flare() {
        var t = ac.currentTime, d = 3.4;
        var s = ac.createBufferSource(); s.buffer = noiseP;
        var f = bq('bandpass', 260, 1.6), e = g(.0001), p = pan(rnd(-.6, .6));
        f.frequency.setValueAtTime(260, t);
        f.frequency.exponentialRampToValueAtTime(2600, t + 2);
        f.frequency.exponentialRampToValueAtTime(900, t + d);
        e.gain.setValueAtTime(.0001, t);
        e.gain.exponentialRampToValueAtTime(.22, t + 1.9);
        e.gain.linearRampToValueAtTime(.4, t + 2.05);
        e.gain.exponentialRampToValueAtTime(.0001, t + d);
        s.connect(f); f.connect(e); e.connect(p); p.connect(master);
        var sg = send(p, .5);
        s.start(t, Math.random() * 1.5, d); s.stop(t + d);
        shot(s, [f, e, p, sg]);
        crackle(t + 2.02, .2, 2200);
      }

      function boom() {
        var t = ac.currentTime, d = 5;
        var o1 = ac.createOscillator(); o1.type = 'sine';
        o1.frequency.setValueAtTime(64, t); o1.frequency.exponentialRampToValueAtTime(26, t + 2.6);
        var e1 = g(.0001), p = pan(rnd(-.8, .8));
        e1.gain.setValueAtTime(.0001, t); e1.gain.exponentialRampToValueAtTime(.3, t + .12); e1.gain.exponentialRampToValueAtTime(.0001, t + 4.2);
        o1.connect(e1); e1.connect(p); p.connect(master);
        var sg1 = send(p, .8);
        o1.start(t); o1.stop(t + d);
        shot(o1, [e1, p, sg1]);

        var n = ac.createBufferSource(); n.buffer = noiseB;
        var nlp = bq('lowpass', 220, .7), e2 = g(.0001), p2 = pan(rnd(-.8, .8));
        e2.gain.setValueAtTime(.0001, t); e2.gain.exponentialRampToValueAtTime(.22, t + .05); e2.gain.exponentialRampToValueAtTime(.0001, t + 3.2);
        n.connect(nlp); nlp.connect(e2); e2.connect(p2); p2.connect(master);
        var sg2 = send(p2, .8);
        n.start(t, Math.random() * 2, d); n.stop(t + d);
        shot(n, [nlp, e2, p2, sg2]);
      }

      function swell() {
        var t = ac.currentTime, c = chords[ci], i, n = 2 + (Math.random() < .5 ? 1 : 0);
        for (i = 0; i < n; i++) {
          var t0 = t + .1 + i * 1.8;
          var f = ac.createOscillator(); f.type = 'sawtooth'; f.frequency.value = c[Math.floor(Math.random() * 4)] * 2;
          var bp = bq('bandpass', 900, 2.5), e = g(.0001), p = pan(rnd(-.7, .7));
          e.gain.setValueAtTime(.0001, t0); e.gain.linearRampToValueAtTime(.045, t0 + 1.6); e.gain.exponentialRampToValueAtTime(.0001, t0 + 6.5);
          f.connect(bp); bp.connect(e); e.connect(p); p.connect(master);
          var sg = send(p, .9);
          f.start(t0); f.stop(t0 + 7);
          shot(f, [bp, e, p, sg]);
        }
      }

      function chordChange() {
        ci = (ci + 1) % chords.length;
        var c = chords[ci], now = ac.currentTime;
        saws.forEach(function (s, i) { s.frequency.setTargetAtTime(c[i], now, 2.2); });
      }

      stops.push(U.every(.7, 2.6, crackleCluster));
      stops.push(U.every(9, 16, flare));
      stops.push(U.every(18, 34, boom));
      stops.push(U.every(12, 22, swell));
      stops.push(U.every(14, 20, chordChange));

      /* keep references for stop() */
      this._inst = { stops: stops, nodes: nodes, live: live, master: master };
    },

    stop: function () {
      var inst = this._inst; if (!inst) return; this._inst = null;
      inst.stops.forEach(function (f) { try { f(); } catch (e) {} });
      var ac = inst.master.context;
      try { inst.master.gain.cancelScheduledValues(ac.currentTime); inst.master.gain.setTargetAtTime(0, ac.currentTime, .25); } catch (e) {}
      setTimeout(function () {
        inst.live.forEach(function (s) { try { s.stop(); } catch (e) {} try { s.disconnect(); } catch (e) {} });
        inst.nodes.forEach(function (n) { try { if (n.stop) n.stop(); } catch (e) {} try { n.disconnect(); } catch (e) {} });
      }, 1200);
    }
  };
})();
