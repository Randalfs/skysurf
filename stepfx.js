/* Footsteps + jump voice engine glue. Surface synths live in steps/step_*.js (window.StepSynth), voices in steps/voice_*.js (window.JumpVoice). */
(function () {
  var SS = window.StepSynth = window.StepSynth || {}, JV = window.JumpVoice = window.JumpVoice || {}, nbuf = null;
  SS.noise = function (ac) {
    if (nbuf && nbuf.sampleRate === ac.sampleRate) return nbuf;
    nbuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate); var d = nbuf.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; return nbuf;
  };
  var SURF = { skysurf: 'cloud', fortnite: 'wood', valorant: 'wood', rust: 'wood', rocketleague: 'wood', csgo: 'wood', minecraft: 'grass', synthwave: 'wood', arcane: 'wood', thunder: 'wood', overgrowth: 'grass', chrono: 'wood', solar: 'dust', bayou: 'wood', andes: 'wood', pantry: 'wood',
    woodland: 'grass', mushroommoon: 'grass', coast: 'dust', wasteland: 'dust', glowcave: 'stone', winterpipe: 'glass', starrynight: 'cloud', skyhold: 'stone', hollow: 'stone', galaxy: 'metal', metro: 'metal', grandprix: 'stone', chess: 'wood', skatecity: 'wood' };
  function fallback(ac, out, o) { /* generic thud if a surface file is missing */
    var t = o.t, n = ac.createBufferSource(); n.buffer = SS.noise(ac); var f = ac.createBiquadFilter(), g = ac.createGain();
    f.type = 'lowpass'; f.frequency.value = 700; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.3 * o.vol, t + .005); g.gain.exponentialRampToValueAtTime(.0005, t + .1);
    n.connect(f); f.connect(g); g.connect(out); n.start(t, Math.random() * .8, .12);
  }
  var TRIM = { glass: .42, metal: 2.0, cloud: 1.7, dust: 1.5, wood: 1.25, stone: 1.0, grass: .85 }, VTRIM = { soft: 3.2, breathy: 1.7 };
  function trimmed(ac, out, k) { if (k === 1) return out; var g = ac.createGain(); g.gain.value = k; g.connect(out); setTimeout(function () { try { g.disconnect(); } catch (e) {} }, 1500); return g; }
  /* real recorded samples (Kenney CC0) for each surface; synth is the fallback until they have decoded */
  var SAMP = { stone: 'stone', grass: 'grass', wood: 'wood', cloud: 'cloud', dust: 'dust', glass: 'glass', metal: 'metal' };
  var GAIN = { stone: 1.0, grass: 1.0, wood: 1.0, cloud: .8, dust: .9, glass: 1.0, metal: .9 }, decoded = null, decAc = null;
  function decodeAll(ac) {
    if (decAc === ac) return; decAc = ac; decoded = {}; var S = window.StepSamples || {};
    Object.keys(S).forEach(function (g) {
      decoded[g] = [];
      S[g].forEach(function (b64) {
        try { var bin = atob(b64), u = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i);
          var p = ac.decodeAudioData(u.buffer, function (b) { decoded[g].push(b); }, function () {}); if (p && p.catch) p.catch(function () {}); } catch (e) {}
      });
    });
  }
  function pick(g) { var L = decoded && decoded[g]; return L && L.length ? L[(Math.random() * L.length) | 0] : null; }
  /* Pirates/wood is the reference step and is played untouched. Every other floor reuses the same wood shoe-step as the heel body
     (EQ'd per surface) and layers that floor's own texture recording on top. */
  var SURFX = {
    stone: { rate: 1.1, hp: 140, lp: 9000, pk: [2600, 4], tex: 'stone', tg: .4, g: .8 },
    metal: { rate: 1.22, hp: 320, lp: 12000, pk: [3200, 6], tex: 'metal', tg: .8, g: .9 },
    glass: { rate: 1.3, hp: 420, lp: 14000, pk: [4200, 5], tex: 'stone', tg: .25, g: .9 },
    grass: { rate: .92, hp: 60, lp: 2300, pk: [900, 2], tex: 'grass', tg: .9, g: 1.0 },
    dust: { rate: .94, hp: 80, lp: 2800, pk: [1500, 1], tex: 'dust', tg: .8, g: .95 },
    cloud: { rate: .82, hp: 50, lp: 1300, pk: [500, 2], tex: 'cloud', tg: .45, g: .75 }
  };
  function playSample(ac, out, sf, o) {
    decodeAll(ac); if (!decoded) return false;
    var pan = ac.createStereoPanner ? ac.createStereoPanner() : null, dst = out;
    if (pan) { pan.pan.value = o.foot ? .1 : -.1; pan.connect(out); dst = pan; }
    var jit = (.96 + Math.random() * .08) * (1 + o.speed * .05), amp = Math.min(1.4, .7 + .6 * o.vol);
    function play(buf, rate, gain, chain) { var s = ac.createBufferSource(), g = ac.createGain(), tail = g; s.buffer = buf; s.playbackRate.value = rate; g.gain.value = gain; s.connect(g);
      if (chain) { var hp = ac.createBiquadFilter(), lp = ac.createBiquadFilter(), pk = ac.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = chain.hp; lp.type = 'lowpass'; lp.frequency.value = chain.lp; pk.type = 'peaking'; pk.frequency.value = chain.pk[0]; pk.gain.value = chain.pk[1]; pk.Q.value = 1.1; g.connect(hp); hp.connect(pk); pk.connect(lp); tail = lp; }
      tail.connect(dst); s.start(o.t); }
    if (sf === 'wood') { var w = pick('wood'); if (!w) return false; play(w, jit, amp, null); return true; }
    var fx = SURFX[sf]; if (!fx) return false;
    var base = pick('wood'); if (!base) return false;
    play(base, jit * fx.rate, amp * fx.g, fx);
    var tex = pick(fx.tex); if (tex) play(tex, jit, amp * fx.tg, null);
    return true;
  }
  window.StepFx = {
    prime: function (ac) { decodeAll(ac); },
    surface: function (theme) { return SURF[theme] || 'stone'; },
    step: function (ac, out, theme, o) { var sf = SURF[theme] || 'stone', fn = SS[sf] || fallback; if (playSample(ac, out, sf, o)) return; try { fn(ac, trimmed(ac, out, TRIM[sf] || 1), o); } catch (e) { console.error('step', e); } },
    jump: function (ac, out, o) { var names = Object.keys(JV); if (!names.length) return; var nm = names[(Math.random() * names.length) | 0], fn = JV[nm]; try { fn(ac, trimmed(ac, out, VTRIM[nm] || 1), o); } catch (e) { console.error('voice', e); } }
  };
})();
