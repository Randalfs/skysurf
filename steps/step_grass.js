(function () {
  window.StepSynth = window.StepSynth || {};

  // Grass / moss footstep: soft muffled thump plus a short leafy rustle of filtered noise.
  window.StepSynth.grass = function (ac, out, o) {
    var t = o.t;
    var foot = o.foot ? 1 : 0;
    var speed = Math.min(1, Math.max(0, o.speed || 0));
    var vol = o.vol == null ? 1 : Math.min(1, Math.max(0, o.vol));
    var jit = function (amt) { return 1 + (Math.random() * 2 - 1) * amt; };

    var dur = (0.11 + Math.random() * 0.04) * (1 + 0.15 * speed); // ~110-170 ms
    if (dur > 0.18) dur = 0.18;
    var end = t + dur;
    var stopAt = end + 0.03;

    // Master envelope: click-free fade in and out, scaled by vol.
    var master = ac.createGain();
    master.gain.setValueAtTime(0, t);
    master.gain.linearRampToValueAtTime(vol * (0.9 + 0.2 * speed), t + 0.004);
    master.gain.linearRampToValueAtTime(0, end);

    // Pan slightly by foot.
    var dest = master;
    var panner = null;
    if (ac.createStereoPanner) {
      panner = ac.createStereoPanner();
      panner.pan.value = foot ? 0.12 : -0.12;
      master.connect(panner);
      panner.connect(out);
    } else {
      master.connect(out);
    }

    var sources = [];

    // 1. Muffled thump: low sine with a quick downward pitch glide.
    var thump = ac.createOscillator();
    thump.type = 'sine';
    var f0 = 120 * jit(0.1) * (1 + 0.08 * speed);
    thump.frequency.setValueAtTime(f0, t);
    thump.frequency.exponentialRampToValueAtTime(Math.max(40, f0 * 0.45), t + 0.09);

    var thumpG = ac.createGain();
    thumpG.gain.setValueAtTime(0, t);
    thumpG.gain.linearRampToValueAtTime(0.42, t + 0.003);
    thumpG.gain.linearRampToValueAtTime(0.0, t + 0.11);
    thump.connect(thumpG);
    thumpG.connect(master);
    thump.start(t);
    thump.stop(stopAt);
    sources.push(thump);

    // 2. Leafy rustle: filtered noise burst with a few soft grain pulses.
    var nb = window.StepSynth.noise(ac);
    var rustle = ac.createBufferSource();
    rustle.buffer = nb;

    var hp = ac.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 1100 * jit(0.1);
    hp.Q.value = 0.5;

    var bp = ac.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = (2600 + 600 * speed) * jit(0.1);
    bp.Q.value = 0.8 + 0.4 * foot;

    var rustleG = ac.createGain();
    var rLevel = 0.3 + 0.12 * speed;
    rustleG.gain.setValueAtTime(0, t);
    rustleG.gain.linearRampToValueAtTime(rLevel, t + 0.012);
    var grains = 5;
    for (var k = 1; k <= grains; k++) {
      var gt = t + 0.012 + ((dur - 0.03) * k) / grains;
      var decay = 1 - k / (grains + 2);
      var lvl = rLevel * decay * (0.55 + 0.45 * Math.random());
      rustleG.gain.linearRampToValueAtTime(lvl, gt - 0.006);
      rustleG.gain.linearRampToValueAtTime(lvl * 0.35, gt + 0.006);
    }
    rustleG.gain.linearRampToValueAtTime(0, end);

    rustle.connect(hp);
    hp.connect(bp);
    bp.connect(rustleG);
    rustleG.connect(master);
    var offset = Math.random() * 0.8;
    rustle.start(t, offset, dur + 0.02);
    rustle.stop(stopAt);
    sources.push(rustle);

    // Release everything once the sound has finished.
    var last = sources[sources.length - 1];
    last.onended = function () {
      try {
        master.disconnect();
        if (panner) panner.disconnect();
      } catch (e) { /* already disconnected */ }
    };
  };
})();
