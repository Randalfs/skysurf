// JumpVoice "breathy": a soft, airy effort exhale ("hah") for the jump.
// Mostly breath noise through three formant bandpasses, with a faint
// triangle voice component gliding slightly downward through the same formants.
(function () {
  var JV = (window.JumpVoice = window.JumpVoice || {});

  // Shared 1 s white-noise buffer. Prefer the footstep synth's buffer if it is loaded.
  var localNoise = null;
  function getNoise(ac) {
    if (window.StepSynth && typeof window.StepSynth.noise === 'function') {
      return window.StepSynth.noise(ac);
    }
    if (!localNoise || localNoise.sampleRate !== ac.sampleRate) {
      localNoise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
      var d = localNoise.getChannelData(0);
      for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    return localNoise;
  }

  JV.breathy = function (ac, out, o) {
    var t = o.t;
    var vol = Math.max(0, Math.min(1, o.vol == null ? 1 : o.vol));
    var dur = 0.2 + Math.random() * 0.1;          // 200-300 ms
    var p = 1 + (Math.random() * 2 - 1) * 0.08;   // +-8% pitch/formant randomisation
    var end = t + dur;

    var nodes = [];
    function track(n) { nodes.push(n); return n; }

    // Envelope: soft attack, linear decay to zero (click-free).
    var env = track(ac.createGain());
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(0.4 * vol, t + 0.05);
    env.gain.linearRampToValueAtTime(0.0001, end);
    env.gain.linearRampToValueAtTime(0, end + 0.01);
    env.connect(out);

    // Input bus: breath noise (dominant) + faint voiced component.
    var inBus = track(ac.createGain());
    inBus.gain.value = 1;

    // Breath noise source.
    var nb = getNoise(ac);
    var noise = track(ac.createBufferSource());
    noise.buffer = nb;
    noise.connect(inBus);

    // Faint voiced component: triangle 150-230 Hz, gliding down slightly.
    var voiced = track(ac.createOscillator());
    voiced.type = 'triangle';
    var voiceGain = track(ac.createGain());
    voiceGain.gain.value = 0.18;
    voiced.frequency.setValueAtTime(190 * p, t);
    voiced.frequency.linearRampToValueAtTime(160 * p, end);
    voiced.connect(voiceGain);
    voiceGain.connect(inBus);

    // Three formant bandpasses (~750 Hz, ~1350 Hz, ~2500 Hz) feeding the envelope.
    var formants = [
      { f: 750 * p,  q: 4, g: 1.0 },
      { f: 1350 * p, q: 5, g: 0.6 },
      { f: 2500 * p, q: 6, g: 0.3 }
    ];
    for (var i = 0; i < formants.length; i++) {
      var bp = track(ac.createBiquadFilter());
      bp.type = 'bandpass';
      bp.frequency.value = formants[i].f * (1 + (Math.random() * 2 - 1) * 0.04);
      bp.Q.value = formants[i].q;
      var fg = track(ac.createGain());
      fg.gain.value = formants[i].g;
      inBus.connect(bp);
      bp.connect(fg);
      fg.connect(env);
    }

    var stopAt = end + 0.03;
    noise.start(t, Math.random() * 0.8, dur + 0.05);
    noise.stop(stopAt);
    voiced.start(t);
    voiced.stop(stopAt);

    // Tear down the graph once the sources have finished.
    voiced.onended = function () {
      for (var k = 0; k < nodes.length; k++) {
        try { nodes[k].disconnect(); } catch (e) { /* already disconnected */ }
      }
    };
  };
})();
