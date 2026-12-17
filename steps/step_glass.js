// Footstep surface: glass (hard glossy neon/plastic floor).
// A crisp high tick, a short bright chirp (1500-4000 Hz), and a clean low thump.
(function () {
  window.StepSynth = window.StepSynth || {};

  function noiseBuf(ac) {
    if (window.StepSynth.noise) return window.StepSynth.noise(ac);
    if (!ac.__stepNoise) {
      var b = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      var d = b.getChannelData(0);
      for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      ac.__stepNoise = b;
    }
    return ac.__stepNoise;
  }

  // Click-free envelope: ramp up from silence, ramp down to ~0, never step.
  function env(g, t0, peak, attack, release) {
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(peak, t0 + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + attack + release);
  }

  function tidy(node, src) {
    src.onended = function () {
      try { node.disconnect(); } catch (e) {}
    };
  }

  window.StepSynth.glass = function (ac, out, o) {
    var t = o.t;
    var speed = Math.max(0, Math.min(1, o.speed || 0));
    var vol = (o.vol == null ? 1 : o.vol) * (0.85 + 0.3 * speed);
    var foot = o.foot ? 1 : 0;
    var r = function () { return 0.9 + Math.random() * 0.2; }; // +-10%

    // Per-step bus: volume, then stereo pan by foot, then the shared out node.
    var bus = ac.createGain();
    bus.gain.setValueAtTime(vol, t);
    if (ac.createStereoPanner) {
      var pan = ac.createStereoPanner();
      pan.pan.setValueAtTime(foot ? 0.12 : -0.12, t);
      bus.connect(pan);
      pan.connect(out);
      tidy(pan, bus);
    } else {
      bus.connect(out);
    }

    // 1) Tick: very short high-passed noise click.
    var ns = ac.createBufferSource();
    ns.buffer = noiseBuf(ac);
    var hp = ac.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 4500 * r();
    hp.Q.value = 0.8;
    var ng = ac.createGain();
    env(ng, t, 0.2 * (0.8 + 0.4 * speed), 0.001, 0.012);
    ns.connect(hp);
    hp.connect(ng);
    ng.connect(bus);
    ns.start(t, Math.random() * 0.8, 0.03);
    ns.stop(t + 0.03);
    tidy(ng, ns);

    // 2) Chirp: short bright sine sweep, 1500-4000 Hz range.
    var cf0 = 1700 * r();
    var cf1 = 3300 * r() * (foot ? 1.03 : 1);
    var chirp = ac.createOscillator();
    chirp.type = 'sine';
    chirp.frequency.setValueAtTime(cf0, t);
    chirp.frequency.exponentialRampToValueAtTime(cf1, t + 0.05);
    var cg = ac.createGain();
    env(cg, t + 0.002, 0.08, 0.004, 0.09);
    chirp.connect(cg);
    cg.connect(bus);
    chirp.start(t);
    chirp.stop(t + 0.12);
    tidy(cg, chirp);

    // 3) Thump: clean low sine with a quick downward pitch drop.
    var tf0 = 95 * r();
    var tf1 = 45 * r();
    var thump = ac.createOscillator();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(tf0, t);
    thump.frequency.exponentialRampToValueAtTime(tf1, t + 0.07);
    var tg = ac.createGain();
    env(tg, t, 0.26, 0.003, 0.1);
    thump.connect(tg);
    tg.connect(bus);
    thump.start(t);
    thump.stop(t + 0.13);
    tidy(tg, thump);
  };
})();
