(function () {
  var W = window;
  W.StepSynth = W.StepSynth || {};

  // Fallback noise buffer, created once, only used if the shared helper is missing.
  var fallbackNoise = null;
  function getNoise(ac) {
    if (W.StepSynth.noise) return W.StepSynth.noise(ac);
    if (!fallbackNoise || fallbackNoise.sampleRate !== ac.sampleRate) {
      fallbackNoise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      var d = fallbackNoise.getChannelData(0);
      for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    return fallbackNoise;
  }

  // Steel catwalk footstep: sharp clank with a short metallic ring (800-3000 Hz).
  W.StepSynth.metal = function (ac, out, o) {
    o = o || {};
    var t = o.t || ac.currentTime;
    var foot = o.foot ? 1 : 0;
    var speed = Math.max(0, Math.min(1, o.speed || 0));
    var vol = Math.max(0, Math.min(1, o.vol == null ? 1 : o.vol));
    var p = 1 + (Math.random() * 2 - 1) * 0.1; // +-10% pitch/filter randomisation

    var dur = 0.12 + Math.random() * 0.03 - 0.02 * speed; // 100-150 ms
    var end = t + dur;

    // Bus: peak ~0.5 before user volume, fades to silence at the end.
    var bus = ac.createGain();
    bus.gain.setValueAtTime(0.0001, t);
    bus.gain.linearRampToValueAtTime(vol * 0.5, t + 0.002);
    bus.gain.exponentialRampToValueAtTime(0.0001, end);

    var last = bus;
    if (ac.createStereoPanner) {
      var pan = ac.createStereoPanner();
      pan.pan.value = foot ? 0.12 : -0.12;
      bus.connect(pan);
      last = pan;
    }
    last.connect(out);

    // Clank: short filtered noise burst with a sharp attack.
    var src = ac.createBufferSource();
    src.buffer = getNoise(ac);
    var hp = ac.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 2400 * p;
    var bp = ac.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 2000 * p;
    bp.Q.value = 1.2;
    var clankGain = ac.createGain();
    var clankPeak = 0.45 + 0.25 * speed; // crunchier when running faster
    clankGain.gain.setValueAtTime(0.0001, t);
    clankGain.gain.linearRampToValueAtTime(clankPeak, t + 0.001);
    clankGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.025);
    src.connect(hp);
    hp.connect(bp);
    bp.connect(clankGain);
    clankGain.connect(bus);
    src.start(t, Math.random() * 0.8, 0.04);
    src.stop(t + 0.05);

    // Ringing resonance: inharmonic partials of a steel bar, decaying in ~120 ms.
    var partials = [
      { f: 860, a: 0.22, d: 0.13 },
      { f: 1720, a: 0.12, d: 0.10 },
      { f: 2640, a: 0.06, d: 0.08 }
    ];
    var ringEnd = Math.min(end, t + 0.13);
    var lastOsc = null;
    for (var i = 0; i < partials.length; i++) {
      var pa = partials[i];
      var osc = ac.createOscillator();
      osc.type = i === 0 ? 'triangle' : 'sine';
      osc.frequency.value = pa.f * p * (1 + (Math.random() * 2 - 1) * 0.01);
      var g = ac.createGain();
      var amp = pa.a * (0.8 + 0.4 * Math.random()) * (1 + 0.3 * speed);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(amp, t + 0.002);
      g.gain.exponentialRampToValueAtTime(0.0001, Math.min(ringEnd, t + pa.d + 0.02));
      osc.connect(g);
      g.connect(bus);
      osc.start(t);
      osc.stop(end + 0.02);
      lastOsc = osc;
    }

    // Release everything once the step has finished.
    var cleanup = function () {
      try { bus.disconnect(); } catch (e) {}
      try { if (last !== bus) last.disconnect(); } catch (e) {}
    };
    if (lastOsc) lastOsc.onended = cleanup;
    else setTimeout(cleanup, (end - ac.currentTime + 0.1) * 1000);
  };
})();
