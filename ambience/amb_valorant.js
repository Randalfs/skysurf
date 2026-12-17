/* Valorant tactical rooftop soundscape (fully synthesised, Web Audio only).
   Beds: HVAC hum + air handler, wind across steel (with gusts), distant traffic wash, low pulse drone.
   One-shots: sonar pings (with echo), radio static blips + squelch chirps, far helicopter pass, steel ticks.
   Sparse musical motif: a few minor-pentatonic notes through a long reverb. */
(function () {
  var stops = [], live = [], coll = null;
  var AC = null, BUS = null, RV = null, RVG = null, UU = null;

  function rnd(a, b) { return a + Math.random() * (b - a); }
  /* every node created while a shot is being built is also collected so it can be reaped */
  function mk(n) { live.push(n); if (coll) coll.push(n); return n; }
  function gainN(ac, v) { var g = mk(ac.createGain()); g.gain.value = v; return g; }
  function biq(ac, type, f, q) { var b = mk(ac.createBiquadFilter()); b.type = type; b.frequency.value = f; b.Q.value = q; return b; }
  function panN(ac, p) {
    if (!ac.createStereoPanner) return gainN(ac, 1);
    var s = mk(ac.createStereoPanner()); s.pan.value = p; return s;
  }
  function lfo(ac, rate, depth, param) {
    var o = mk(ac.createOscillator()); o.frequency.value = rate;
    var g = gainN(ac, depth); o.connect(g); g.connect(param); o.start(); return o;
  }
  /* run fn synchronously collecting nodes; disconnect them after `secs` */
  function shot(secs, fn) {
    var L = coll = [];
    try { fn(); } catch (e) { console.error('amb valorant', e); }
    coll = null;
    setTimeout(function () {
      L.forEach(function (n) { try { n.disconnect(); } catch (e) {} });
      live = live.filter(function (n) { return L.indexOf(n) < 0; });
    }, (secs + .4) * 1000);
  }

  /* ---------------------------------------------------------------- beds */
  function beds() {
    var ac = AC, bus = BUS;
    // HVAC hum: mains fundamental + 2nd harmonic
    var h1 = mk(ac.createOscillator()); h1.type = 'sine'; h1.frequency.value = 60;
    var hg1 = gainN(ac, .010); h1.connect(hg1); hg1.connect(bus); h1.start();
    var h2 = mk(ac.createOscillator()); h2.type = 'sine'; h2.frequency.value = 120;
    var hg2 = gainN(ac, .003); h2.connect(hg2); hg2.connect(bus); h2.start();
    // air handler rumble
    var air = mk(UU.loopNoise(ac, 'brown', 4)); var alp = biq(ac, 'lowpass', 320, .6);
    var ag = gainN(ac, .05); lfo(ac, .07, .012, ag.gain);
    air.connect(alp); alp.connect(ag); ag.connect(bus);
    // wind across steel: body
    var w = mk(UU.loopNoise(ac, 'pink', 4)); var wb = biq(ac, 'bandpass', 900, .7);
    lfo(ac, .05, 350, wb.frequency);
    var wg = gainN(ac, .05); lfo(ac, .09, .025, wg.gain);
    w.connect(wb); wb.connect(wg); wg.connect(bus);
    // wind gusts: thin high edge
    var w2 = mk(UU.loopNoise(ac, 'pink', 4)); var w2b = biq(ac, 'bandpass', 2600, 2);
    lfo(ac, .13, 700, w2b.frequency);
    var w2g = gainN(ac, .007); lfo(ac, .11, .004, w2g.gain);
    w2.connect(w2b); w2b.connect(w2g); w2g.connect(bus);
    // distant city traffic wash
    var tr = mk(UU.loopNoise(ac, 'brown', 4)); var tl = biq(ac, 'lowpass', 650, .5);
    var tg = gainN(ac, .03); lfo(ac, .03, .008, tg.gain);
    tr.connect(tl); tl.connect(tg); tg.connect(bus);
    // low pulse drone, slow breathing
    var dr = mk(ac.createOscillator()); dr.type = 'triangle'; dr.frequency.value = 41.2;
    var dl = biq(ac, 'lowpass', 160, .7); var dg = gainN(ac, .016); lfo(ac, .3, .012, dg.gain);
    dr.connect(dl); dl.connect(dg); dg.connect(bus); dr.start();
  }

  /* ------------------------------------------------------------ one-shots */
  function pingAt(t, f, pan, peak) {
    var ac = AC;
    var o = mk(ac.createOscillator()); o.type = 'sine'; o.frequency.value = f;
    var o2 = mk(ac.createOscillator()); o2.type = 'sine'; o2.frequency.value = f * 2.01;
    var h = gainN(ac, .22); o2.connect(h);
    var g = gainN(ac, 0); o.connect(g); h.connect(g);
    var p = panN(ac, pan); g.connect(p); p.connect(BUS);
    var s = gainN(ac, .55); p.connect(s); s.connect(RV);
    UU.env(g, t, .004, 1.8, peak);
    o.start(t); o2.start(t); o.stop(t + 2.0); o2.stop(t + 2.0);
  }
  function ping() {
    shot(3, function () {
      var t = AC.currentTime + .03, f = rnd(1700, 2400), pan = rnd(-.6, .6);
      pingAt(t, f, pan, rnd(.05, .07));
      pingAt(t + .38, f * .99, -pan * .5, .02); // echo off the far wall
    });
  }
  function blip() {
    var ac = AC;
    shot(.4, function () {
      var t = ac.currentTime + .01;
      var src = mk(ac.createBufferSource()); src.buffer = UU.noise(ac, 'white', 2);
      var bp = biq(ac, 'bandpass', rnd(2400, 3600), 1.2);
      var g = gainN(ac, 0); var p = panN(ac, rnd(-.9, .9));
      src.connect(bp); bp.connect(g); g.connect(p); p.connect(BUS);
      src.start(t, rnd(0, 1.8), .12);
      UU.env(g, t, .004, .08, rnd(.035, .07));
      if (Math.random() < .4) { // squelch chirp
        var o = mk(ac.createOscillator()); o.type = 'sine';
        var cg = gainN(ac, 0); o.connect(cg); cg.connect(p);
        o.frequency.setValueAtTime(rnd(1250, 1500), t + .14);
        o.frequency.exponentialRampToValueAtTime(rnd(900, 1100), t + .22);
        UU.env(cg, t + .14, .003, .08, .012);
        o.start(t + .14); o.stop(t + .3);
      }
    });
  }
  function heli() {
    var ac = AC, dur = rnd(9, 13);
    shot(dur + 1, function () {
      var t = ac.currentTime + .05;
      var src = mk(ac.createBufferSource()); src.buffer = UU.noise(ac, 'pink', 3); src.loop = true;
      var bp = biq(ac, 'bandpass', 150, .9);
      bp.frequency.setValueAtTime(140, t); bp.frequency.linearRampToValueAtTime(230, t + dur * .5); bp.frequency.linearRampToValueAtTime(130, t + dur);
      var lp = biq(ac, 'lowpass', 900, .5);
      var g = gainN(ac, 0); var p = panN(ac, -.9);
      if (p.pan) { p.pan.setValueAtTime(-.9, t); p.pan.linearRampToValueAtTime(.9, t + dur); }
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.03, t + dur * .4);
      g.gain.linearRampToValueAtTime(.03, t + dur * .6); g.gain.linearRampToValueAtTime(0, t + dur);
      src.connect(bp); bp.connect(lp); lp.connect(g); g.connect(p); p.connect(BUS);
      var s = gainN(ac, .25); p.connect(s); s.connect(RV);
      src.start(t); src.stop(t + dur + .1);
    });
  }
  function tick() {
    var ac = AC;
    shot(.25, function () {
      var t = ac.currentTime + .01, f = rnd(2100, 3400);
      var o = mk(ac.createOscillator()); o.type = 'triangle';
      o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * .7, t + .09);
      var g = gainN(ac, 0); var p = panN(ac, rnd(-.8, .8));
      o.connect(g); g.connect(p); p.connect(BUS);
      UU.env(g, t, .001, .09, rnd(.012, .02));
      o.start(t); o.stop(t + .12);
    });
  }
  /* sparse musical motif: minor pentatonic, long reverb */
  var SCALE = [0, 2, 3, 5, 7, 10];
  function motif() {
    var ac = AC, n = 2 + Math.floor(Math.random() * 4);
    shot(n * 1.1 + 5, function () {
      var t = ac.currentTime + .1;
      var p = panN(ac, rnd(-.5, .5)); p.connect(BUS);
      var s = gainN(ac, .9); p.connect(s); s.connect(RV);
      var k = Math.floor(Math.random() * 4);
      for (var i = 0; i < n; i++) {
        k = Math.max(0, Math.min(5, k + (Math.random() < .5 ? -1 : 1) * (Math.random() < .6 ? 1 : 2)));
        var f = 220 * Math.pow(2, SCALE[k] / 12) * (Math.random() < .3 ? 2 : 1);
        var o = mk(ac.createOscillator()); o.type = i === n - 1 ? 'triangle' : 'sine'; o.frequency.value = f;
        var g = gainN(ac, 0); o.connect(g); g.connect(p);
        UU.env(g, t, .35, 3.8, rnd(.022, .034));
        o.start(t); o.stop(t + 4.4);
        t += rnd(.7, 1.1);
      }
    });
  }

  Ambience.mods['valorant'] = {
    start: function (ac, out, U) {
      AC = ac; UU = U; stops = []; live = []; coll = null;
      BUS = ac.createGain(); BUS.gain.value = 1; BUS.connect(out);
      RV = U.reverb(ac, 3.4, 2.4); RVG = ac.createGain(); RVG.gain.value = .45;
      RV.connect(RVG); RVG.connect(out);
      live.push(BUS, RV, RVG);
      beds();
      stops.push(U.every(6, 14, ping));
      stops.push(U.every(2.5, 7, blip));
      stops.push(U.every(35, 70, heli));
      stops.push(U.every(4, 11, tick));
      stops.push(U.every(10, 25, motif));
    },
    stop: function () {
      stops.forEach(function (f) { f(); }); stops = [];
      var ns = live, b = BUS, a = AC;
      live = []; BUS = null;
      if (b && a) { try { b.gain.setTargetAtTime(0, a.currentTime, .25); } catch (e) {} }
      setTimeout(function () {
        ns.forEach(function (n) {
          try { if (n.stop) n.stop(); } catch (e) {}
          try { n.disconnect(); } catch (e) {}
        });
      }, 1300);
    }
  };
})();
