// Footstep surface: dust (dry sand / flour / ash scuff).
// Gritty brush of bandpassed noise (1500-5000 Hz, sweeping down) plus a dull soft thud.
(function () {
  var clamp = function (v, lo, hi) { return v < lo ? lo : (v > hi ? hi : v); };
  var jit = function (v) { return v * (1 + (Math.random() * 2 - 1) * 0.1); };

  window.StepSynth = window.StepSynth || {};
  window.StepSynth.dust = function (ac, out, o) {
    var t = o.t;
    var foot = o.foot ? 1 : 0;
    var speed = clamp(o.speed || 0, 0, 1);
    var vol = clamp(o.vol == null ? 1 : o.vol, 0, 1);

    // 60-180 ms; a little shorter at higher run speed
    var dur = clamp(jit(0.12) * (1 - 0.2 * speed), 0.06, 0.18);
    var end = t + dur;
    var stopAt = end + 0.02;

    // Pre-volume peak ~0.5, crunchier/louder with speed
    var peak = (0.42 + 0.1 * speed) * vol;

    // Master env for the whole step
    var env = ac.createGain();
    env.gain.setValueAtTime(0, t);
    env.gain.linearRampToValueAtTime(peak, t + 0.004);
    env.gain.exponentialRampToValueAtTime(0.0001, end);
    env.gain.linearRampToValueAtTime(0, end + 0.005);

    // Stereo placement by foot
    var pan = null;
    if (ac.createStereoPanner) {
      pan = ac.createStereoPanner();
      pan.pan.value = foot ? 0.12 : -0.12;
      env.connect(pan);
      pan.connect(out);
    } else {
      env.connect(out);
    }

    // Gritty brush: bandpassed noise, centre sweeping down through the grit band
    var nb = window.StepSynth.noise(ac);
    var src = ac.createBufferSource();
    src.buffer = nb;
    src.playbackRate.value = jit(1 + 0.08 * speed);

    var bp = ac.createBiquadFilter();
    bp.type = 'bandpass';
    bp.Q.value = jit(1.2);
    var fStart = clamp(jit(4200), 1500, 5000);
    var fEnd = clamp(jit(1800), 1500, 5000);
    bp.frequency.setValueAtTime(fStart, t);
    bp.frequency.exponentialRampToValueAtTime(fEnd, end);

    var brushGain = ac.createGain();
    brushGain.gain.setValueAtTime(1, t);

    src.connect(bp);
    bp.connect(brushGain);
    brushGain.connect(env);
    src.start(t, Math.random() * 0.8, dur + 0.02);
    src.stop(stopAt);

    // Dull soft thud: low sine with a quick downward pitch drop
    var osc = ac.createOscillator();
    osc.type = 'sine';
    var fThud = jit(110 - 15 * speed);
    osc.frequency.setValueAtTime(fThud, t);
    osc.frequency.exponentialRampToValueAtTime(jit(55), t + Math.min(0.09, dur));

    var thudGain = ac.createGain();
    thudGain.gain.setValueAtTime(0, t);
    thudGain.gain.linearRampToValueAtTime(0.35, t + 0.003);
    thudGain.gain.exponentialRampToValueAtTime(0.0001, t + Math.min(0.09, dur));
    thudGain.gain.linearRampToValueAtTime(0, end + 0.005);

    osc.connect(thudGain);
    thudGain.connect(env);
    osc.start(t);
    osc.stop(stopAt);

    osc.onended = function () {
      try { osc.disconnect(); thudGain.disconnect(); src.disconnect(); bp.disconnect(); brushGain.disconnect(); env.disconnect(); if (pan) pan.disconnect(); } catch (e) {}
    };
  };
})();
