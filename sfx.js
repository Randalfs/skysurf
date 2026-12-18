/* SkySfx: CC0 one-shot SFX, wind loop, file ambience loops and streamed music.
   Uses the game's own settings: localStorage 'skysurf_vol' (master/music/sfx/wind) and 'skysurf_mute'.
   Call SkySfx.attach(actx) from initAudio() so everything shares the game's AudioContext, and
   SkySfx.setVolume(VOL, muted) from applyVol(). Everything loads asynchronously; nothing blocks a frame. */
(function () {
  'use strict';
  var BASE = 'audio/';
  var SFX = {
    ui_click: 'sfx_ui_click.mp3', ui_hover: 'sfx_ui_hover.mp3', checkpoint: 'sfx_checkpoint.mp3',
    finish: 'sfx_finish.mp3', record: 'sfx_new_record.mp3', countdown: 'sfx_countdown_beep.mp3',
    land: 'sfx_land.mp3', hard_land: 'sfx_hard_land.mp3', jump: 'sfx_jump.mp3',
    knife_swing: 'sfx_knife_swing.mp3', knife_draw: 'sfx_knife_draw.mp3'
  };
  var AMB = { wind: 'amb_wind_loop.mp3', thunder: 'amb_thunder.mp3', solar: 'amb_solar.mp3', bayou: 'amb_bayou.mp3' };
  var MUS = { menu: 'mus_menu.mp3', synthwave_a: 'mus_synthwave_nogravity.mp3', synthwave_b: 'mus_synthwave_farbeyond.mp3' };
  var THEME_AMB = { thunder: 'thunder', solar: 'solar', bayou: 'bayou' };
  var MAX_VOICES = 24;

  var ctx = null, sfxG = null, ambG = null, musG = null, windOut = null, windG = null, windF = null;
  var bufs = {}, loading = {}, voices = 0, preloadT = 0;
  var vol = { master: .8, music: .35, sfx: .8, wind: .7 }, muted = false;
  var want = { amb: null, mus: null };            // remembered until the graph exists
  var ambNode = null, ambSeq = 0, musNode = null, musSeq = 0, windSrc = null, windBusy = false;

  function readSettings() {
    try {
      var o = JSON.parse(localStorage.getItem('skysurf_vol') || '{}');
      if (o.master != null) vol.master = +o.master;
      if (o.music != null) vol.music = +o.music;
      if (o.sfx != null) vol.sfx = +o.sfx;
      if (o.wind != null) vol.wind = +o.wind;
    } catch (e) { }
    muted = localStorage.getItem('skysurf_mute') === '1';
  }
  readSettings();

  function applyGains() {
    if (!ctx) return;
    var m = muted ? 0 : vol.master, t = ctx.currentTime;
    sfxG.gain.setTargetAtTime(m * vol.sfx, t, .03);
    ambG.gain.setTargetAtTime(m * vol.sfx, t, .03);
    musG.gain.setTargetAtTime(m * vol.music, t, .05);
    windOut.gain.setTargetAtTime(m * vol.wind, t, .05);
  }

  function build() {
    var c = ctx;
    sfxG = c.createGain(); sfxG.connect(c.destination);
    ambG = c.createGain(); ambG.connect(c.destination);
    musG = c.createGain(); musG.connect(c.destination);
    windOut = c.createGain(); windOut.connect(c.destination);
    windF = c.createBiquadFilter(); windF.type = 'lowpass'; windF.frequency.value = 400; windF.connect(windOut);
    windG = c.createGain(); windG.gain.value = 0; windG.connect(windF);
    applyGains();
    setTimeout(preload, 1500);                    // lazy: fetch the small SFX set after the game has started
    if (want.amb) ambience(want.amb === 'none' ? null : want.amb);
    if (want.mus) music(want.mus === 'none' ? null : want.mus);
  }

  function ensure() {
    if (ctx) return true;
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); build(); } catch (e) { ctx = null; return false; }
    return true;
  }

  /* Hand over the game's AudioContext (call from initAudio). */
  function attach(ac) {
    if (ctx || !ac) return;
    ctx = ac; build();
  }

  function load(file) {
    if (bufs[file]) return Promise.resolve(bufs[file]);
    if (loading[file]) return loading[file];
    loading[file] = fetch(BASE + file)
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + file); return r.arrayBuffer(); })
      .then(function (ab) {
        return new Promise(function (res, rej) {
          var p = ctx.decodeAudioData(ab, res, rej);
          if (p && p.then) p.then(res, rej);
        });
      })
      .then(function (b) { bufs[file] = b; delete loading[file]; return b; },
            function (e) { delete loading[file]; console.warn('SkySfx', e); throw e; });
    return loading[file];
  }

  function preload() {
    if (!ctx) return;
    Object.keys(SFX).forEach(function (k, i) {
      setTimeout(function () { load(SFX[k]).catch(function () { }); }, i * 120);
    });
  }

  function oneShot(b, gainV, rate) {
    var s = ctx.createBufferSource(); s.buffer = b;
    s.playbackRate.value = (rate || 1) * (.98 + Math.random() * .04);   // tiny pitch spread so repeats don't sound copied
    var g = ctx.createGain(); g.gain.value = gainV == null ? 1 : gainV;
    s.connect(g); g.connect(sfxG);
    voices++;
    s.onended = function () { voices--; try { s.disconnect(); g.disconnect(); } catch (e) { } };
    s.start();
  }

  /* play('jump', .6)  name: key of SFX, vol 0..1, rate optional pitch multiplier */
  function play(name, v, rate) {
    var file = SFX[name];
    if (!file || !ensure() || voices >= MAX_VOICES) return;
    if (ctx.state === 'suspended') ctx.resume();
    var b = bufs[file];
    if (b) { oneShot(b, v, rate); return; }
    var t0 = performance.now();
    load(file).then(function (buf) { if (performance.now() - t0 < 400) oneShot(buf, v, rate); }, function () { });
  }

  /* Wind loop: call every frame with speed01 = clamp(speed / max). Smoothed, no allocations. */
  function setWind(s01) {
    if (!ctx) return;                              // before attach/first gesture: nothing to do
    var s = s01 < 0 ? 0 : s01 > 1 ? 1 : s01, t = ctx.currentTime;
    if (!windSrc) {
      if (!windBusy) {
        windBusy = true;
        load(AMB.wind).then(function (b) {
          windSrc = ctx.createBufferSource(); windSrc.buffer = b; windSrc.loop = true;
          windSrc.connect(windG); windSrc.start();
        }, function () { }).then(function () { windBusy = false; });
      }
      return;
    }
    windG.gain.setTargetAtTime(.05 + .8 * s * s, t, .08);
    windF.frequency.setTargetAtTime(300 + 2200 * s, t, .08);
    windSrc.playbackRate.setTargetAtTime(.85 + .45 * s, t, .15);
  }

  /* Theme ambience: ambience(themeId) with the game's theme id, or null to fade out. */
  function ambience(themeId) {
    var key = THEME_AMB[themeId] || null;
    want.amb = key || 'none';
    if (!ctx) return;
    var seq = ++ambSeq, t = ctx.currentTime;
    if (ambNode) {
      var old = ambNode; ambNode = null;
      old.g.gain.setTargetAtTime(0, t, .6);
      setTimeout(function () { try { old.src.stop(); } catch (e) { } try { old.src.disconnect(); old.g.disconnect(); } catch (e) { } }, 3000);
    }
    if (!key) return;
    load(AMB[key]).then(function (b) {
      if (seq !== ambSeq || !ctx) return;
      var s = ctx.createBufferSource(); s.buffer = b; s.loop = true;
      var g = ctx.createGain(); g.gain.value = 0; s.connect(g); g.connect(ambG); s.start();
      g.gain.setTargetAtTime(1, ctx.currentTime, 1.2);
      ambNode = { src: s, g: g };
    }, function () { });
  }

  /* Streamed music: music('menu' | 'synthwave_a' | 'synthwave_b') or null to stop. */
  function music(name) {
    var file = name ? MUS[name] : null;
    want.mus = name || 'none';
    if (!ctx) return;
    var seq = ++musSeq, t = ctx.currentTime;
    if (musNode) {
      var old = musNode; musNode = null;
      old.g.gain.setTargetAtTime(0, t, .5);
      setTimeout(function () { try { old.el.pause(); old.el.src = ''; old.src.disconnect(); old.g.disconnect(); } catch (e) { } }, 2500);
    }
    if (!file) return;
    var el = new Audio(BASE + file); el.loop = true; el.preload = 'auto';
    var src = ctx.createMediaElementSource(el), g = ctx.createGain(); g.gain.value = 0;
    src.connect(g); g.connect(musG);
    musNode = { el: el, src: src, g: g };
    var p = el.play();
    if (p && p.catch) p.catch(function () { /* autoplay blocked: retried on the next pointer/key press */ });
    g.gain.setTargetAtTime(1, ctx.currentTime, 1.5);
  }
  function kick() {
    if (ctx && ctx.state === 'suspended') ctx.resume();
    if (musNode && musNode.el.paused) musNode.el.play().catch(function () { });
  }
  ['pointerdown', 'keydown'].forEach(function (ev) { addEventListener(ev, kick, { passive: true }); });

  /* Call from applyVol(): setVolume(VOL, muted). With no args it re-reads localStorage. */
  function setVolume(v, m) {
    if (v) {
      if (v.master != null) vol.master = +v.master;
      if (v.music != null) vol.music = +v.music;
      if (v.sfx != null) vol.sfx = +v.sfx;
      if (v.wind != null) vol.wind = +v.wind;
    } else readSettings();
    if (m != null) muted = !!m;
    applyGains();
  }

  window.SkySfx = {
    attach: attach, play: play, setWind: setWind, ambience: ambience, music: music,
    setVolume: setVolume, names: { sfx: Object.keys(SFX), amb: Object.keys(AMB), mus: Object.keys(MUS) }
  };
})();
