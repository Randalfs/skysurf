/* Rust wasteland soundscape (fully synthesised, no files): dry gusting wind with grit, rusty creaks and rattles,
   loose sheet metal, distant crows, Geiger clicks, a radio hiss and a sparse lonely drone. */
(function () {
  var stops = [], nodes = [], alive = false;
  Ambience.mods['rust'] = {
    start: function (ac, out, U) {
      alive = true;
      function R(a, b) { return a + Math.random() * (b - a); }
      function nd(x) { nodes.push(x); return x; }
      function osc(type, f) { var x = ac.createOscillator(); x.type = type; x.frequency.value = f; return nd(x); }
      function gn(v) { var x = ac.createGain(); x.gain.value = v; return nd(x); }
      function flt(type, f, q) { var x = ac.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = q; return nd(x); }
      function panner(p) { var x = ac.createStereoPanner ? ac.createStereoPanner() : ac.createGain(); if (x.pan) x.pan.value = p; return nd(x); }
      function lfo(rate, depth, param) { var l = osc('sine', rate), lg = gn(depth); l.connect(lg); lg.connect(param); l.start(); return l; }
      function bedNoise(kind, secs) { var s = U.loopNoise(ac, kind, secs); nodes.push(s); return s; }

      /* shared reverb for one-shots */
      var rv = U.reverb(ac, 3.8, 3.2); nodes.push(rv);
      var rvOut = gn(0.6); rv.connect(rvOut); rvOut.connect(out);

      /* ---- continuous beds ---- */
      // dry wind with slow gusts (noise bed, LFO on cutoff and level)
      var wind = bedNoise('pink', 4), wlp = flt('lowpass', 900, 0.6), wg = gn(0.2);
      wind.connect(wlp); wlp.connect(wg); wg.connect(out);
      lfo(0.07, 0.07, wg.gain); lfo(0.031, 260, wlp.frequency);

      // sand grit hissing through the air
      var grit = bedNoise('white', 3), ghp = flt('highpass', 3200, 0.7), gg = gn(0.03);
      grit.connect(ghp); ghp.connect(gg); gg.connect(out); lfo(0.13, 0.015, gg.gain);

      // hollow low wind howl over ruins
      var howl = bedNoise('brown', 5), hbp = flt('bandpass', 230, 5), hg = gn(0.035);
      howl.connect(hbp); hbp.connect(hg); hg.connect(out);
      lfo(0.023, 60, hbp.frequency); lfo(0.11, 0.015, hg.gain);

      // lonely sparse drone (two beating sines, slow wobble)
      var d1 = osc('sine', 41.2), d2 = osc('sine', 41.9), dlp = flt('lowpass', 140, 0.7), dg = gn(0.09);
      d1.connect(dlp); d2.connect(dlp); dlp.connect(dg); dg.connect(out);
      d1.start(); d2.start();
      lfo(0.05, 0.03, dg.gain); lfo(0.09, 0.5, d2.frequency);

      // distant radio hiss, panned right, sweeping slowly
      var rh = bedNoise('white', 2), rbp = flt('bandpass', 6200, 0.6), rg = gn(0.008), rp = panner(0.5);
      rh.connect(rbp); rbp.connect(rg); rg.connect(rp); rp.connect(out);
      lfo(0.37, 1300, rbp.frequency); lfo(0.6, 0.004, rg.gain);

      // wind gusts: swell the wind bed, then let it fall back
      stops.push(U.every(7, 15, function () {
        if (!alive) return;
        var t = ac.currentTime;
        wg.gain.setTargetAtTime(0.34, t, 0.6);
        setTimeout(function () { if (alive) wg.gain.setTargetAtTime(0.2, ac.currentTime, 1.0); }, R(2000, 3800));
      }));

      /* ---- one-shot helper: builds a sound through a random pan + reverb send, then frees it ---- */
      function shot(dur, build) {
        var t = ac.currentTime, end = t + dur;
        var P = ac.createStereoPanner ? ac.createStereoPanner() : ac.createGain();
        if (P.pan) P.pan.value = R(-0.9, 0.9);
        var send = ac.createGain(); send.gain.value = 0.35;
        P.connect(out); P.connect(send); send.connect(rv);
        var srcs = build(t, end, P) || [];
        if (srcs.length) srcs[0].onended = function () {
          try { P.disconnect(); } catch (e) {}
          try { send.disconnect(); } catch (e) {}
        };
      }

      /* ---- sheet metal bang with ringing partials ---- */
      stops.push(U.every(9, 22, function () {
        shot(1.0, function (t, end, P) {
          var s = ac.createBufferSource(); s.buffer = U.noise(ac, 'white', 1);
          var bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = R(900, 2200); bp.Q.value = R(2, 5);
          var g = ac.createGain(); U.env(g, t, 0.002, R(0.12, 0.22), R(0.25, 0.4));
          s.connect(bp); bp.connect(g); g.connect(P); s.start(t, R(0, 0.4)); s.stop(end);
          var base = R(150, 420);
          [[1, 0.10, 0.5], [2.76, 0.05, 0.35]].forEach(function (q) {
            var o = ac.createOscillator(); o.frequency.value = base * q[0]; var og = ac.createGain();
            U.env(og, t, 0.002, q[2], q[1]); o.connect(og); og.connect(P); o.start(t); o.stop(end);
          });
          return [s];
        });
      }));

      /* ---- loose chain / wire rattle: a run of quick taps, pan drifting ---- */
      stops.push(U.every(12, 26, function () {
        shot(1.2, function (t, end, P) {
          var s = ac.createBufferSource(); s.buffer = U.noise(ac, 'white', 1);
          var bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = R(2400, 3600); bp.Q.value = 4;
          var g = ac.createGain(); g.gain.value = 0; s.connect(bp); bp.connect(g); g.connect(P);
          var n = 5 + Math.floor(R(0, 5)), tt = t + 0.02;
          for (var i = 0; i < n; i++) {
            var pk = R(0.2, 0.3) * (1 - i / (n * 2));
            g.gain.setValueAtTime(0, tt); g.gain.linearRampToValueAtTime(pk, tt + 0.002); g.gain.linearRampToValueAtTime(0, tt + 0.03);
            tt += R(0.04, 0.09);
          }
          if (P.pan) P.pan.linearRampToValueAtTime(R(-0.9, 0.9), end);
          s.start(t); s.stop(end);
          return [s];
        });
      }));

      /* ---- rusted hinge creak: slow pitch glide through a sharp band ---- */
      stops.push(U.every(10, 20, function () {
        shot(2.0, function (t, end, P) {
          var s = ac.createBufferSource(); s.buffer = U.noise(ac, 'pink', 3);
          var bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 16;
          var f0 = R(450, 700); bp.frequency.setValueAtTime(f0, t); bp.frequency.linearRampToValueAtTime(f0 * R(1.3, 1.9), t + 1.6);
          var g = ac.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(R(0.12, 0.22), t + 0.6); g.gain.linearRampToValueAtTime(0, end);
          s.connect(bp); bp.connect(g); g.connect(P); s.start(t, R(0, 1.5)); s.stop(end);
          return [s];
        });
      }));

      /* ---- Geiger clicks, in irregular clusters ---- */
      stops.push(U.every(4, 10, function () {
        shot(0.6, function (t, end, P) {
          var s = ac.createBufferSource(); s.buffer = U.noise(ac, 'white', 1);
          var hp = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = 1800;
          var g = ac.createGain(); g.gain.value = 0; s.connect(hp); hp.connect(g); g.connect(P);
          var n = 3 + Math.floor(R(0, 4)), tt = t + 0.01;
          for (var i = 0; i < n && tt < end - 0.02; i++) {
            g.gain.setValueAtTime(0, tt); g.gain.linearRampToValueAtTime(R(0.25, 0.5), tt + 0.001); g.gain.linearRampToValueAtTime(0, tt + 0.006);
            tt += R(0.02, 0.12);
          }
          s.start(t); s.stop(end);
          return [s];
        });
      }));

      /* ---- distant crows: harsh caws with a little vibrato ---- */
      stops.push(U.every(25, 45, function () {
        shot(2.4, function (t, end, P) {
          var list = [], caws = 2 + Math.floor(R(0, 2)), ct = t + 0.1;
          for (var i = 0; i < caws; i++) {
            var o = ac.createOscillator(); o.type = 'sawtooth'; var f0 = R(330, 420);
            o.frequency.setValueAtTime(f0, ct); o.frequency.linearRampToValueAtTime(f0 * R(0.7, 0.85), ct + 0.28);
            var v = ac.createOscillator(); v.frequency.value = R(22, 32); var vg = ac.createGain(); vg.gain.value = f0 * 0.04;
            v.connect(vg); vg.connect(o.frequency); v.start(t); v.stop(end);
            var bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = R(800, 1100); bp.Q.value = 2.5;
            var g = ac.createGain(); g.gain.setValueAtTime(0, ct); g.gain.linearRampToValueAtTime(R(0.10, 0.16), ct + 0.03);
            g.gain.linearRampToValueAtTime(R(0.08, 0.12), ct + 0.22); g.gain.linearRampToValueAtTime(0, ct + 0.32);
            o.connect(bp); bp.connect(g); g.connect(P); o.start(t); o.stop(end);
            list.push(o);
            ct += R(0.45, 0.7);
          }
          return list;
        });
      }));

      /* ---- distant collapse / metal drop: low falling thud and rubble ---- */
      stops.push(U.every(40, 80, function () {
        shot(3.5, function (t, end, P) {
          var o = ac.createOscillator(); o.frequency.setValueAtTime(58, t); o.frequency.linearRampToValueAtTime(28, t + 1.2);
          var og = ac.createGain(); U.env(og, t, 0.005, 1.6, 0.3);
          o.connect(og); og.connect(P); o.start(t); o.stop(end);
          var s = ac.createBufferSource(); s.buffer = U.noise(ac, 'brown', 2);
          var lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 260;
          var g = ac.createGain(); U.env(g, t, 0.01, 0.5, 0.15);
          s.connect(lp); lp.connect(g); g.connect(P); s.start(t, R(0, 1)); s.stop(end);
          return [o, s];
        });
      }));

      /* ---- sparse lonely motif: 2-6 low minor notes through long reverb ---- */
      var MOT = [146.83, 174.61, 155.56, 110, 116.54, 130.81];
      stops.push(U.every(14, 25, function () {
        var n = 2 + Math.floor(R(0, 5)), dur = (n - 1) * 1.6 + 3.3;
        shot(dur, function (t, end, P) {
          var list = [];
          for (var i = 0; i < n; i++) {
            var tt = t + i * 1.6, nd2 = R(2.0, 3.0), f = MOT[Math.floor(R(0, MOT.length))];
            var o = ac.createOscillator(); o.type = 'triangle'; o.frequency.value = f;
            var lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900;
            var g = ac.createGain(); g.gain.setValueAtTime(0, tt); g.gain.linearRampToValueAtTime(R(0.05, 0.08), tt + 0.5);
            g.gain.linearRampToValueAtTime(0, tt + nd2);
            o.connect(lp); lp.connect(g); g.connect(P); o.start(tt); o.stop(end);
            list.push(o);
          }
          return list;
        });
      }));
    },
    stop: function () {
      alive = false;
      stops.forEach(function (f) { try { f(); } catch (e) {} });
      stops = [];
      nodes.forEach(function (n) {
        try { if (n.stop) n.stop(); } catch (e) {}
        try { n.disconnect(); } catch (e) {}
      });
      nodes = [];
    }
  };
})();
