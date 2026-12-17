// node loco/test_loco.js loco/loco_<id>.js  -- mock Web Audio harness
const fs = require('fs'), path = require('path'), vm = require('vm');
const file = process.argv[2]; if (!file) { console.log('usage'); process.exit(1); }
let nodesMade = 0, live = 0, maxLive = 0, params = 0;
function mk(name) {
  const o = { _n: name, connected: 0 };
  const p = new Proxy(o, {
    get(t, k) {
      if (k in t) return t[k];
      if (k === 'then') return undefined;
      if (['connect'].includes(k)) return (d) => { t.connected++; return d; };
      if (['disconnect'].includes(k)) return () => { t.connected = 0; };
      if (['start', 'stop'].includes(k)) return () => { if (k === 'start') { nodesMade++; } };
      if (k === 'getChannelData') return () => new Float32Array(44100);
      if (['frequency', 'gain', 'Q', 'detune', 'pan', 'playbackRate', 'delayTime', 'threshold', 'ratio', 'knee', 'attack', 'release'].includes(k)) { params++; return t[k] = mkParam(); }
      if (k === 'currentTime') return clock.t;
      if (k === 'sampleRate') return 44100;
      if (k === 'destination') return t.dest || (t.dest = mk('dest'));
      return (...a) => { if (/^create/.test(String(k))) { nodesMade++; live++; maxLive = Math.max(maxLive, live); return mk(String(k)); } return undefined; };
    },
    set(t, k, v) { if (typeof v === 'number' && !isFinite(v)) { console.log('FAIL: NaN/inf assigned to ' + String(k)); process.exitCode = 1; } t[k] = v; return true; }
  });
  return p;
}
function mkParam() { const v = { value: 0 }; ['setValueAtTime', 'linearRampToValueAtTime', 'exponentialRampToValueAtTime', 'setTargetAtTime', 'cancelScheduledValues', 'setValueCurveAtTime', 'cancelAndHoldAtTime'].forEach(m => v[m] = (...a) => { a.forEach(x => { if (typeof x === 'number' && !isFinite(x)) { console.log('FAIL: non-finite arg to ' + m + ' ' + a.join(',')); process.exitCode = 1; } }); if (m === 'exponentialRampToValueAtTime' && a[0] <= 0) { console.log('FAIL: exponentialRamp to <=0 (' + a[0] + ')'); process.exitCode = 1; } return v; }); return v; }
const clock = { t: 0 };
const timers = []; const fakeST = (fn, ms) => { timers.push({ fn, at: clock.t * 1000 + ms }); return timers.length; };
const ctxG = mk('ctx');
const sandbox = { window: {}, console, Math, Float32Array, setTimeout: fakeST, clearTimeout: () => {}, document: {}, addEventListener() {}, localStorage: { getItem() { return null; } }, performance: { now: () => clock.t * 1000 } };
sandbox.window = sandbox; sandbox.AudioContext = function () { return ctxG; };
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'ambience_hub.js'), 'utf8'), sandbox);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'loco_hub.js'), 'utf8'), sandbox);
vm.runInContext(fs.readFileSync(file, 'utf8'), sandbox);
const ids = Object.keys(sandbox.Loco.mods); if (ids.length !== 1) { console.log('FAIL: file must register exactly one Loco.mods entry, got ' + ids.length); process.exit(1); }
const mod = sandbox.Loco.mods[ids[0]]; for (const k of ['start', 'update', 'jump', 'land', 'stop']) if (typeof mod[k] !== 'function') { console.log('FAIL: missing ' + k); process.exit(1); }
if (!mod.cam) { console.log('FAIL: missing cam'); process.exit(1); }
const out = mk('out'); const st = { dt: 1 / 60, sp: 0, c: 0, air: 0, t: 0, turn: 0 };
try {
  mod.start(ctxG, out, sandbox.Ambience.util);
  const frames = 60 * 90; let events = 0;
  for (let i = 0; i < frames; i++) {
    clock.t = i / 60; const T = i / 60;
    st.sp = Math.max(0, Math.min(1, T < 8 ? T / 8 : (.5 + .5 * Math.sin(T * .35)))); // ramp up then wander across 0.0-1.0
    const airborne = (T > 20 && T < 21.2) || (T > 50 && T < 50.5) || (T > 70 && T < 73);
    st.c = airborne ? 0 : 1; st.air = airborne ? (st.air + st.dt) : 0; st.turn = Math.sin(T * .7); st.t = T;
    if (Math.abs(T - 20) < 1 / 120) mod.jump(st); if (Math.abs(T - 21.2) < 1 / 120) mod.land(st, .6); if (Math.abs(T - 73) < 1 / 120) mod.land(st, 1);
    if (T < 2 && i % 60 === 0) { st.sp = 0; st.c = 0; }
    mod.update(st);
    for (let k = timers.length - 1; k >= 0; k--) if (timers[k].at <= clock.t * 1000) { const f = timers.splice(k, 1)[0].fn; try { f(); events++; } catch (e) { console.log('FAIL timer: ' + e.stack.split('\n').slice(0, 3).join(' | ')); process.exit(1); } }
  }
  mod.stop();
  console.log('PASS loco ' + ids[0] + ' frames=' + frames + ' timersFired=' + events + ' nodesCreated=' + nodesMade + ' camKeys=' + Object.keys(mod.cam).join(','));
} catch (e) { console.log('FAIL: ' + (e.stack || e).toString().split('\n').slice(0, 4).join(' | ')); process.exit(1); }
