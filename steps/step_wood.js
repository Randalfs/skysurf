(function () {
  var SS = (window.StepSynth = window.StepSynth || {});
  SS.wood = function (ac, out, o) {
    var t = o.t;
    var speed = Math.max(0, Math.min(1, o.speed || 0));
    var vol = Math.max(0, Math.min(1, o.vol == null ? 1 : o.vol));
    var foot = o.foot ? 1 : 0;
    var jit = function (base) { return base * (0.9 + Math.random() * 0.2); };
    var dur = 0.14 - speed * 0.04 + Math.random() * 0.01;
    var peak = 0.5 * vol * (0.8 + speed * 0.4);
    var nodes = [];

    // Master gain for this step, pannable.
    var master = ac.createGain();
    master.gain.setValueAtTime(0.0001, t);
    master.gain.exponentialRampToValueAtTime(Math.max(peak, 0.0002), t + 0.004);
    master.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    var last = master;
    if (ac.createStereoPanner) {
      var pan = ac.createStereoPanner();
      pan.pan.value = foot ? 0.12 : -0.12;
      master.connect(pan);
      last = pan;
    }
    last.connect(out);
    nodes.push(master);

    // 1) Hollow knock: low sine body around 120-200 Hz with a quick pitch drop.
    var f0 = jit(160 + foot * -10);
    var knock = ac.createOscillator();
    knock.type = 'sine';
    knock.frequency.setValueAtTime(f0 * 1.15, t);
    knock.frequency.exponentialRampToValueAtTime(f0, t + 0.03);
    var kg = ac.createGain();
    kg.gain.setValueAtTime(0.0001, t);
    kg.gain.exponentialRampToValueAtTime(0.7, t + 0.003);
    kg.gain.exponentialRampToValueAtTime(0.0001, t + 0.1);
    knock.connect(kg); kg.connect(master);
    knock.start(t); knock.stop(t + 0.12);
    nodes.push(knock, kg);

    // 2) Hollow resonance: a bandpassed noise thump giving wooden body.
    var nb = SS.noise(ac);
    var nsrc = ac.createBufferSource();
    nsrc.buffer = nb;
    var bp = ac.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = jit(f0 * 2.2);
    bp.Q.value = 6;
    var ng = ac.createGain();
    ng.gain.setValueAtTime(0.0001, t);
    ng.gain.exponentialRampToValueAtTime(0.35, t + 0.003);
    ng.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
    nsrc.connect(bp); bp.connect(ng); ng.connect(master);
    nsrc.start(t, Math.random() * 0.8, 0.12);
    nsrc.stop(t + 0.13);
    nodes.push(nsrc, bp, ng);

    // 3) Short creaky mid click: high-Q bandpass noise around 1.2-1.8 kHz, very brief.
    var cs = ac.createBufferSource();
    cs.buffer = nb;
    var cbp = ac.createBiquadFilter();
    cbp.type = 'bandpass';
    cbp.frequency.value = jit(1500);
    cbp.Q.value = 4;
    var cg = ac.createGain();
    var ct = t + 0.008 + Math.random() * 0.006;
    cg.gain.setValueAtTime(0.0001, t);
    cg.gain.setValueAtTime(0.0001, ct);
    cg.gain.exponentialRampToValueAtTime(0.25 + speed * 0.1, ct + 0.002);
    cg.gain.exponentialRampToValueAtTime(0.0001, ct + 0.02);
    cs.connect(cbp); cbp.connect(cg); cg.connect(master);
    cs.start(t, Math.random() * 0.8, 0.04);
    cs.stop(ct + 0.03);
    nodes.push(cs, cbp, cg);

    // Clean up after the step ends.
    var last0 = nodes[nodes.length - 1];
    last0.onended = function () {
      nodes.forEach(function (n) { try { n.disconnect(); } catch (e) {} });
    };
  };
})();
