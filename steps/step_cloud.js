// Surface: cloud (dreamy soft pastel sky floor)
// Soft airy pillow pad (low-passed noise, slow attack, almost no transient)
// plus a faint pitched glassy chime. Duration ~150-170 ms.
(window.StepSynth = window.StepSynth || {}).cloud = function (ac, out, o) {
  var t = o.t;
  var vol = (o.vol == null) ? 1 : o.vol;
  var speed = o.speed || 0;
  var dur = 0.15 + Math.random() * 0.02;
  var end = t + dur;
  var rnd = function (p) { return 1 + (Math.random() * 2 - 1) * p; };

  // Stereo placement by foot, then into the shared output.
  var chainIn = out;
  if (ac.createStereoPanner) {
    var pan = ac.createStereoPanner();
    pan.pan.setValueAtTime(o.foot ? 0.12 : -0.12, t);
    pan.connect(out);
    chainIn = pan;
  }

  // Pillow pad: low-passed noise with a soft, click-free envelope.
  var nb = window.StepSynth.noise(ac);
  var src = ac.createBufferSource();
  src.buffer = nb;
  var lp = ac.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(650 * rnd(0.1) * (1 + 0.25 * speed), t);
  lp.Q.setValueAtTime(0.5, t);
  var padG = ac.createGain();
  var padPeak = 0.42 * vol * (0.9 + 0.2 * speed);
  padG.gain.setValueAtTime(0, t);
  padG.gain.linearRampToValueAtTime(padPeak, t + 0.035);
  padG.gain.linearRampToValueAtTime(padPeak * 0.6, t + dur * 0.6);
  padG.gain.linearRampToValueAtTime(0, end);
  src.connect(lp);
  lp.connect(padG);
  padG.connect(chainIn);
  src.start(t, Math.random() * 0.8, dur + 0.02);
  src.stop(end + 0.02);

  // Faint glassy chime: sine fundamental with a quiet octave partial, gentle decay.
  var f = 1320 * rnd(0.1);
  var chG = ac.createGain();
  var chPeak = (0.07 + 0.03 * speed) * vol;
  chG.gain.setValueAtTime(0, t);
  chG.gain.linearRampToValueAtTime(chPeak, t + 0.02);
  chG.gain.setTargetAtTime(0, t + 0.02, 0.04);
  chG.connect(chainIn);

  var osc = ac.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(f, t);
  osc.connect(chG);

  var osc2 = ac.createOscillator();
  osc2.type = 'sine';
  osc2.frequency.setValueAtTime(f * 2.0, t);
  var g2 = ac.createGain();
  g2.gain.setValueAtTime(0.3, t);
  osc2.connect(g2);
  g2.connect(chG);

  osc.start(t);
  osc.stop(end + 0.05);
  osc2.start(t);
  osc2.stop(end + 0.05);
};
