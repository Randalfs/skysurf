/* Thunder-god storm above the clouds (fully synthesised, no files): heavy rain, gusting wind, long rolling thunder
   with cracks, electrical crackle and sizzle, distant taiko war-drum hits in a huge hall, and a low brass drone
   with a sparse dark motif. Registers Ambience.mods['thunder'] = { start(ac, out, U), stop() }. */
(function () {
  var stops = [], timers = [], live = [], ctx = null, hu = null;
  var master = null, rv = null, rvOut = null, bigRv = null, bigOut = null, beds = [];

  function rnd(a, b) { return a + Math.random() * (b - a); }
  function keep(n) { live.push(n); return n; }
  function G(v) { var g = ctx.createGain(); g.gain.value = v; return keep(g); }
  function P(p) { if (ctx.createStereoPanner) { var s = ctx.createStereoPanner(); s.pan.value = p; return keep(s); } return G(1); }
  function F(type, f, q) { var x = ctx.createBiquadFilter(); x.type = type; x.frequency.value = f; if (q) x.Q.value = q; return keep(x); }
  function O(type, f) { var o = ctx.createOscillator(); o.type = type; o.frequency.value = f; return keep(o); }
  function BS(buf) { var s = ctx.createBufferSource(); s.buffer = buf; return keep(s); }
  function chain() { for (var i = 0; i < arguments.length - 1; i++) arguments[i].connect(arguments[i + 1]); }
  function later(fn, ms) { timers.push(setTimeout(function () { if (ctx) fn(); }, ms)); }
  /* disconnect one-shot nodes once they have played out, and stop tracking them */
  function release(list, ms) {
    later(function () {
      list.forEach(function (n) {
        try { n.disconnect(); } catch (e) {}
        var i = live.indexOf(n); if (i >= 0) live.splice(i, 1);
      });
    }, ms);
  }

  /* ------------------------------------------------------------ beds */
  function rain() {
    var white = hu.loopNoise(ctx, 'white', 3); keep(white);
    var hp = F('highpass', 1100, .5), lp = F('lowpass', 6800, .6), g = G(.085);
    var lfo = O('sine', .13), lg = G(.02); lfo.connect(lg); lg.connect(g.gain); lfo.start();
    chain(white, hp, lp, g, master);
    /* body of the downpour: pink rain through a darker filter */
    var pink = hu.loopNoise(ctx, 'pink', 5); keep(pink);
    var pl = F('lowpass', 900, .4), pg = G(.05);
    chain(pink, pl, pg, master);
    beds.push(white, pink, lfo, lg, hp, lp, g, pl, pg);
  }
  function wind() {
    var brown = hu.loopNoise(ctx, 'brown', 4); keep(brown);
    var bp = F('bandpass', 340, .7), wg = G(.12);
    /* slow sweep of the gust colour */
    var sweep = O('sine', .06), sg = G(160); sweep.connect(sg); sg.connect(bp.frequency); sweep.start();
    /* two uneven swells on the level, so the gusts do not repeat neatly */
    var gA = O('sine', .047), gAg = G(.05), gB = O('sine', .13), gBg = G(.03);
    gA.connect(gAg); gAg.connect(wg.gain); gB.connect(gBg); gBg.connect(wg.gain); gA.start(); gB.start();
    chain(brown, bp, wg, master);
    beds.push(brown, sweep, sg, gA, gAg, gB, gBg, bp, wg);
  }
  function drone() {
    /* low brass-like pad: detuned sawtooths on D2 / A2 through a slowly breathing lowpass */
    var a = O('sawtooth', 73.42), b = O('sawtooth', 73.42 * 1.004), c = O('sawtooth', 110 * .997);
    var lp = F('lowpass', 320, 2.5), dg = G(0);
    var breathe = O('sine', .035), bg = G(140); breathe.connect(bg); bg.connect(lp.frequency);
    a.connect(lp); b.connect(lp); c.connect(lp); chain(lp, dg, master);
    dg.gain.setTargetAtTime(.018, ctx.currentTime, 4);
    var dOut = G(.5); dg.connect(dOut); dOut.connect(bigRv);
    /* sub rumble under the pad */
    var sub = O('sine', 36.7), sg = G(0); sub.connect(sg); chain(sg, master);
    sg.gain.setTargetAtTime(.04, ctx.currentTime, 5);
    a.start(); b.start(); c.start(); breathe.start(); sub.start();
    beds.push(a, b, c, lp, dg, breathe, bg, dOut, sub, sg);
  }

  /* ------------------------------------------------------------ thunder */
  /* initial crack: a short hard transient, bright and close */
  function crack(t) {
    var src = BS(hu.noise(ctx, 'white', 1)), hp = F('highpass', rnd(900, 1600)), g = G(0), p = P(rnd(-.5, .5)), send = G(.3);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(rnd(.28, .4), t + .004); g.gain.exponentialRampToValueAtTime(.0001, t + .14);
    chain(src, hp, g, p); p.connect(master); chain(p, send, rv);
    src.start(t, Math.random() * .9); src.stop(t + .16);
    release([src, hp, g, p, send], 400);
  }
  /* one rolling rumble: brown noise, slow playback, lowpass that sinks as it dies away; 2-3 staggered layers */
  function rumble(t0) {
    var layers = Math.random() < .5 ? 2 : 3;
    for (var L = 0; L < layers; L++) {
      var t = t0 + (L ? rnd(.12, .45) * L : 0), dur = rnd(5, 9) * (1 - L * .12);
      var src = BS(hu.noise(ctx, 'brown', 8)); src.playbackRate.value = rnd(.68, .92) * (1 - L * .08);
      var lp = F('lowpass', rnd(280, 420), .9);
      lp.frequency.setValueAtTime(lp.frequency.value, t); lp.frequency.exponentialRampToValueAtTime(60, t + dur);
      var g = G(0);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(rnd(.22, .34) * (1 - L * .2), t + rnd(.3, .9));
      g.gain.exponentialRampToValueAtTime(.0001, t + dur);
      var p = P(rnd(-.45, .45)), send = G(.7);
      chain(src, lp, g, p); p.connect(master); chain(p, send, rv);
      src.start(t, Math.random() * 4); src.stop(t + dur + .05);
      release([src, lp, g, p, send], (t + dur + .4 - ctx.currentTime) * 1000);
    }
  }
  function thunder() {
    var t = ctx.currentTime + .05;
    if (Math.random() < .65) { crack(t); rumble(t + .03); } else rumble(t);
  }

  /* ------------------------------------------------------------ electrical */
  /* a burst of tiny arcs: short white-noise grains through a bright bandpass */
  function crackle() {
    var t0 = ctx.currentTime + .02, n = 4 + Math.floor(Math.random() * 6);
    var bp = F('bandpass', rnd(1800, 6000), 2.5), p = P(rnd(-.8, .8)), send = G(.3);
    chain(bp, p); p.connect(master); p.connect(send); chain(send, rv);
    var list = [bp, p, send];
    for (var i = 0; i < n; i++) {
      var t = t0 + Math.random() * .2, d = rnd(.003, .015), s = BS(hu.noise(ctx, 'white', 2)), g = G(0), v = rnd(.05, .16);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .0008); g.gain.linearRampToValueAtTime(0, t + d);
      chain(s, g, bp); s.start(t, Math.random() * 1.5, d + .01);
      list.push(s, g);
    }
    release(list, 600);
  }
  /* sizzle: highpassed noise with fast tremolo, a hiss of current */
  function sizzle() {
    var t = ctx.currentTime + .02, d = rnd(.7, 1.8);
    var s = BS(hu.noise(ctx, 'white', 2)); s.loop = true;
    var hp = F('highpass', rnd(4500, 6500), .7), lp = F('lowpass', 11000), E = G(0), T = G(.5);
    var o = O('sine', rnd(32, 60)), dg = G(.5); o.connect(dg); dg.connect(T.gain);
    E.gain.setValueAtTime(0, t); E.gain.linearRampToValueAtTime(rnd(.05, .09), t + .08); E.gain.linearRampToValueAtTime(0, t + d);
    var p = P(rnd(-.6, .6)), send = G(.25);
    chain(s, hp, lp, E, T, p); p.connect(master); chain(p, send, rv);
    s.start(t, Math.random() * 1.5); s.stop(t + d + .05); o.start(t); o.stop(t + d + .05);
    release([s, hp, lp, E, T, o, dg, p, send], (d + .3) * 1000);
  }

  /* ------------------------------------------------------------ war drums */
  /* taiko-like hit: pitch-dropping sine body, a skin thump, a shell overtone; mostly sent to the huge hall */
  function drum(t, vel) {
    var o = O('sine', 120), g = G(0), o2 = O('sine', 260), g2 = G(0);
    var st = BS(hu.noise(ctx, 'white', 1)), slp = F('lowpass', 1500), sg = G(0);
    var p = P(rnd(-.25, .25)), dry = G(.5), wet = G(.6);
    o.frequency.setValueAtTime(rnd(105, 130), t); o.frequency.exponentialRampToValueAtTime(42, t + .35);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vel, t + .006); g.gain.exponentialRampToValueAtTime(.0001, t + 2.4);
    o2.frequency.setValueAtTime(rnd(230, 270), t); o2.frequency.exponentialRampToValueAtTime(110, t + .2);
    g2.gain.setValueAtTime(0, t); g2.gain.linearRampToValueAtTime(vel * .35, t + .004); g2.gain.exponentialRampToValueAtTime(.0001, t + .5);
    sg.gain.setValueAtTime(0, t); sg.gain.linearRampToValueAtTime(vel * .9, t + .002); sg.gain.exponentialRampToValueAtTime(.0001, t + .05);
    chain(o, g, p); chain(o2, g2, p); chain(st, slp, sg, p);
    p.connect(dry); dry.connect(master); p.connect(wet); wet.connect(bigRv);
    o.start(t); o.stop(t + 2.5); o2.start(t); o2.stop(t + .6);
    st.start(t, Math.random() * .5, .08);
    release([o, g, o2, g2, st, slp, sg, p, dry, wet], 3000);
  }
  function drumRoll() {
    var t = ctx.currentTime + .05;
    drum(t, rnd(.26, .34));
    if (Math.random() < .4) drum(t + rnd(.45, .7), rnd(.18, .24));
  }

  /* ------------------------------------------------------------ brass motif */
  function brass(t, f, d) {
    var o1 = O('sawtooth', f), o2 = O('sawtooth', f * 1.006), lp = F('lowpass', 240, 3), g = G(0);
    lp.frequency.setValueAtTime(240, t); lp.frequency.linearRampToValueAtTime(700, t + .8); lp.frequency.linearRampToValueAtTime(420, t + d);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.032, t + .7); g.gain.linearRampToValueAtTime(.028, t + d * .7);
    g.gain.linearRampToValueAtTime(0, t + d + 1.2);
    var p = P(rnd(-.3, .3)), dry = G(.5), wet = G(1.0);
    o1.connect(lp); o2.connect(lp); chain(lp, g, p);
    p.connect(dry); dry.connect(master); p.connect(wet); wet.connect(bigRv);
    o1.start(t); o1.stop(t + d + 1.3); o2.start(t); o2.stop(t + d + 1.3);
    release([o1, o2, lp, g, p, dry, wet], (d + 1.5) * 1000);
  }
  function motif() {
    /* D minor fragment, sparse and dark: D2, A2, D3 */
    var notes = [[73.42, 1.8], [110.0, 1.8], [146.83, 3.2]], t = ctx.currentTime + .1, cum = 0;
    notes.forEach(function (n) { brass(t + cum, n[0], n[1]); cum += n[1] * .9; });
  }

  /* ------------------------------------------------------------ module */
  window.Ambience = window.Ambience || {}; window.Ambience.mods = window.Ambience.mods || {};
  window.Ambience.mods['thunder'] = {
    start: function (ac, out, U) {
      ctx = ac; hu = U; stops = []; timers = []; live = []; beds = [];
      master = ac.createGain(); master.gain.value = 1; master.connect(out);
      rv = U.reverb(ac, 4.5, 2.0); rvOut = ac.createGain(); rvOut.gain.value = .8; rv.connect(rvOut); rvOut.connect(master);
      bigRv = U.reverb(ac, 7, 1.4); bigOut = ac.createGain(); bigOut.gain.value = .9; bigRv.connect(bigOut); bigOut.connect(master);
      rain(); wind(); drone();
      stops.push(U.every(9, 20, thunder));
      stops.push(U.every(.8, 3.2, crackle));
      stops.push(U.every(6, 14, sizzle));
      stops.push(U.every(14, 28, drumRoll));
      stops.push(U.every(16, 26, motif));
      later(thunder, 2500);
    },
    stop: function () {
      stops.forEach(function (f) { try { f(); } catch (e) {} }); stops = [];
      timers.forEach(clearTimeout); timers = [];
      live.forEach(function (n) { try { if (n.stop) n.stop(); } catch (e) {} try { n.disconnect(); } catch (e) {} });
      live = [];
      [master, rv, rvOut, bigRv, bigOut].forEach(function (n) { try { if (n) n.disconnect(); } catch (e) {} });
      master = rv = rvOut = bigRv = bigOut = null; beds = [];
      ctx = null; hu = null;
    }
  };
})();
