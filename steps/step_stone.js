// Footstep surface: stone (concrete / tile). Dry tap with a thud body and gritty highs.
// Classic script, Web Audio only. See steps/BRIEF.txt for the contract.
(window.StepSynth = window.StepSynth || {}).stone = function (ac, out, o) {
  var t = o.t;
  var foot = o.foot ? 1 : 0;
  var speed = Math.max(0, Math.min(1, o.speed || 0));
  var vol = Math.max(0, Math.min(1, o.vol == null ? 1 : o.vol));
  var nb = window.StepSynth.noise(ac);

  // +-10% randomisation per call; right foot sits a touch brighter/higher.
  var jit = function (x) { return x * (0.9 + Math.random() * 0.2); };
  var fa = foot ? 1.05 : 1.0;

  var dur = 0.12 + 0.04 * (1 - speed);            // 120-160 ms, within 60-180 ms
  var peak = 0.5 * vol * (0.75 + 0.25 * speed);   // ~0.5 before vol, louder when running
  var end = t + dur;

  // Shared bus with slight stereo pan by foot.
  var bus = ac.createGain();
  bus.gain.setValueAtTime(1, t);
  var pan = null;
  if (ac.createStereoPanner) {
    pan = ac.createStereoPanner();
    pan.pan.setValueAtTime(foot ? 0.12 : -0.12, t);
    bus.connect(pan);
    pan.connect(out);
  } else {
    bus.connect(out);
  }

  var sources = [];
  var fadeEnv = function (g, a, b) {
    // click-free envelope: ramp from silence, decay to silence, then hard-zero after end
    g.gain.setValueAtTime(0.00001, t);
    g.gain.linearRampToValueAtTime(a, t + 0.002);
    g.gain.exponentialRampToValueAtTime(0.00001, t + b);
    g.gain.setValueAtTime(0, end + 0.005);
  };

  // 1) Thud body: low sine with a quick downward pitch drop.
  var body = ac.createOscillator();
  var bodyG = ac.createGain();
  var f0 = jit(150) * fa;
  body.type = 'sine';
  body.frequency.setValueAtTime(f0, t);
  body.frequency.exponentialRampToValueAtTime(f0 * 0.6, t + 0.07);
  body.connect(bodyG);
  bodyG.connect(bus);
  fadeEnv(bodyG, peak * 0.9, 0.09);
  body.start(t);
  body.stop(end + 0.01);
  sources.push(body);

  // 2) Gritty highs: two bandpassed noise bands (concrete / tile grain).
  var grit = function (freq, q, gain, decay, hp) {
    var s = ac.createBufferSource();
    s.buffer = nb;
    var hpf = ac.createBiquadFilter();
    hpf.type = 'highpass';
    hpf.frequency.setValueAtTime(hp, t);
    var bpf = ac.createBiquadFilter();
    bpf.type = 'bandpass';
    bpf.frequency.setValueAtTime(jit(freq) * fa, t);
    bpf.Q.setValueAtTime(q, t);
    var g = ac.createGain();
    s.connect(hpf);
    hpf.connect(bpf);
    bpf.connect(g);
    g.connect(bus);
    fadeEnv(g, gain * (0.8 + 0.4 * speed), decay);
    s.start(t, Math.random() * 0.8, dur + 0.02);
    s.stop(end + 0.01);
    sources.push(s);
  };
  grit(4200, 0.9, peak * 0.55, 0.035, 1800);
  grit(7000, 1.5, peak * 0.25, 0.02, 3500);

  // 3) Dry tap transient: very short high-passed noise click.
  var click = ac.createBufferSource();
  click.buffer = nb;
  var chp = ac.createBiquadFilter();
  chp.type = 'highpass';
  chp.frequency.setValueAtTime(5000, t);
  var cg = ac.createGain();
  click.connect(chp);
  chp.connect(cg);
  cg.connect(bus);
  fadeEnv(cg, peak * 0.35, 0.008);
  click.start(t, Math.random() * 0.8, 0.02);
  click.stop(end + 0.01);
  sources.push(click);

  // Release the bus once the last source has finished.
  sources[0].onended = function () {
    try { bus.disconnect(); if (pan) pan.disconnect(); } catch (e) {}
  };
};
