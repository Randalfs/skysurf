// JumpVoice 'soft': a gentle, quiet exhale / light sigh with a faint voiced warmth.
// Web Audio, classic script, no libraries, no audio files.
// Signature: window.JumpVoice.soft(ac, out, o) with o = { t, vol 0..1, speed 0..1 }.
(function () {
  window.JumpVoice = window.JumpVoice || {};

  function noiseBuffer(ac) {
    if (window.StepSynth && typeof window.StepSynth.noise === 'function') {
      return window.StepSynth.noise(ac);
    }
    // Local fallback: one shared 1 s white-noise buffer cached on the context.
    if (!ac.__softVoiceNoise) {
      var b = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      var d = b.getChannelData(0);
      for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      ac.__softVoiceNoise = b;
    }
    return ac.__softVoiceNoise;
  }

  function jitter(amount) {
    return 1 + (Math.random() * 2 - 1) * amount;
  }

  window.JumpVoice.soft = function (ac, out, o) {
    o = o || {};
    var t = (typeof o.t === 'number') ? o.t : ac.currentTime;
    var vol = Math.max(0, Math.min(1, typeof o.vol === 'number' ? o.vol : 1));
    var speed = Math.max(0, Math.min(1, typeof o.speed === 'number' ? o.speed : 0));

    // Length 200-300 ms, pitch randomised +-8%.
    var dur = 0.2 + Math.random() * 0.1;
    var p = jitter(0.08);

    // Conservative peak; slightly fuller with run speed.
    var peak = 0.3 * vol * (1 + 0.15 * speed);

    // Master envelope: soft attack, gentle decay, click-free start and end.
    var g = ac.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + 0.05);
    g.gain.setTargetAtTime(0, t + 0.07, 0.05);
    g.gain.linearRampToValueAtTime(0, t + dur);
    g.connect(out);

    // Shared input bus for breath and voiced components, feeding the formants.
    var bus = ac.createGain();
    bus.gain.value = 1;

    // Breath: filtered noise carries most of the exhale.
    var src = ac.createBufferSource();
    src.buffer = noiseBuffer(ac);
    var breathG = ac.createGain();
    breathG.gain.value = 0.55;
    src.connect(breathG);
    breathG.connect(bus);

    // Faint voiced warmth: triangle, low gain, gentle downward glide.
    var osc = ac.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(190 * p, t);
    osc.frequency.linearRampToValueAtTime(150 * p, t + dur);
    var voiceG = ac.createGain();
    voiceG.gain.value = 0.12;
    osc.connect(voiceG);
    voiceG.connect(bus);

    // Three formant band-pass filters (~700, ~1400, ~2550 Hz), summed into the envelope.
    var formants = [
      { f: 700,  q: 2.5, a: 1.0 },
      { f: 1400, q: 3.0, a: 0.6 },
      { f: 2550, q: 4.0, a: 0.22 }
    ];
    for (var i = 0; i < formants.length; i++) {
      var F = formants[i];
      var bp = ac.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.value = F.f * jitter(0.06);
      bp.Q.value = F.q;
      var fg = ac.createGain();
      fg.gain.value = F.a;
      bus.connect(bp);
      bp.connect(fg);
      fg.connect(g);
    }

    // Start and stop everything inside the voice window.
    src.start(t, Math.random() * 0.8, dur + 0.05);
    src.stop(t + dur + 0.05);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  };
})();
