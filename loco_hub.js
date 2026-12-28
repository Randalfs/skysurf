/* Locomotion sound engine: what you hear while riding, driven by the speed. There are no footsteps in the game: a theme without a module here rides silently.
   Modules (loco/loco_<theme>.js) register Loco.mods[id] = { start(ac,out,U), update(st), jump(st), land(st,impact), stop(), cam:{bob,roll,shake} }.
   st (reused object, do not keep a reference across frames): { dt, sp (0..1 speed, 1 = ~2400 u/s), c (0..1 smoothed ground/ramp contact), air (seconds airborne, 0 when in contact), t (seconds since start), turn (-1..1 yaw rate, + = turning right) }. */
(function () {
  var L = window.Loco = window.Loco || {}; L.mods = L.mods || {};
  var ac = null, bus = null, cur = null, curId = null, curMod = null, st = { dt: 0, sp: 0, c: 0, air: 0, t: 0, turn: 0 };
  /* old invented movement sounds that stay off: the owner did not like them */
  var SKIP = { csgo: 1, rust: 1, valorant: 1, rocketleague: 1, fortnite: 1, minecraft: 1, synthwave: 1, arcane: 1, thunder: 1, overgrowth: 1, chrono: 1, solar: 1, pantry: 1, andes: 1 };
  /* the board (loco/skate.js) goes first: L.skate[id]. Its optional want() is called as soon as the world is chosen, to fetch the sounds.
     A map with a look of its own (maps/surf_*.js) hides the chosen world, so it has a ground of its own too: L.skate['map:' + id] */
  function pick(id) { var s = L.skate || {}, m = window.__mapInfo && window.__mapInfo().id; return m && s['map:' + m] || s[id] || (SKIP[id] ? null : L.mods[id]) || null; }
  var DEF = { bob: 1, roll: 1, shake: 0 };
  /* per-theme loudness trim, measured live (target rms ~0.07 at the bus) */
  var GAIN = { csgo: 9.5, rust: 1.6, valorant: 11, rocketleague: 10, fortnite: 12, minecraft: 9.9, synthwave: 2, arcane: 6.5, thunder: 5, overgrowth: 12, chrono: 20, solar: 5.6, pantry: 8.5, andes: 5.8 };
  L.init = function (ctx, out) { ac = ctx; bus = out; if (curId) { var id = curId; curId = null; L.set(id); } };
  L.has = function (id) { return !!pick(id); };
  L.active = function () { return !!cur; };
  function kill() { var m = cur; cur = null; if (!m) return; try { m.mod.stop(); } catch (e) {} try { m.out.gain.setTargetAtTime(0, ac.currentTime, .15); } catch (e) {} setTimeout(function () { try { m.out.disconnect(); if (m.out._lim) m.out._lim.disconnect(); } catch (e) {} }, 900); }
  L.set = function (id) {
    var mod = pick(id); if (id === curId && mod === curMod && (cur || !ac)) return; curId = id; curMod = mod; if (mod && mod.want) mod.want(); if (!ac) return; kill();
    if (!mod) return;
    try { var out = ac.createGain(); out.gain.value = 0; var lim = ac.createDynamicsCompressor(); lim.threshold.value = -16; lim.knee.value = 8; lim.ratio.value = 8; lim.attack.value = .003; lim.release.value = .15; out.connect(lim); lim.connect(bus); out._lim = lim; cur = { mod: mod, out: out }; st.t = 0; st.air = 0; mod.start(ac, out, (window.Ambience && Ambience.util) || {}); out.gain.setTargetAtTime(mod === L.mods[id] && GAIN[id] || 1, ac.currentTime, .25); }
    catch (e) { console.error('loco ' + id, e); cur = null; }
  };
  L.update = function (dt, sp, c, air, turn) { if (!cur) return; st.dt = dt; st.sp = sp; st.c = c; st.air = air; st.turn = turn || 0; st.t += dt; try { cur.mod.update(st); } catch (e) { if (!L._e) { L._e = 1; console.error('loco update', e); } } };
  L.jump = function () { if (cur && cur.mod.jump) try { cur.mod.jump(st); } catch (e) { console.error('loco jump', e); } };
  L.land = function (impact) { if (cur && cur.mod.land) try { cur.mod.land(st, impact); } catch (e) { console.error('loco land', e); } };
  L.cam = function () { return (cur && cur.mod.cam) || DEF; };
  L.stop = function () { kill(); curId = null; };
})();
