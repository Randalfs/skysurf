/* Test rig, loaded before the game by game.py (rig=True). It stops the clock so that pictures come out the same every time, places the
   camera anywhere along the track, looks for scenery that is too close, and rides a map by itself with the game's real physics. */
(() => {
  const realNow = performance.now.bind(performance), realFrame = window.requestAnimationFrame.bind(window); let T = null, queue = [];
  performance.now = () => T === null ? realNow() : T;
  window.requestAnimationFrame = cb => { if (T === null) return realFrame(t => { T === null ? cb(t) : queue.push(cb); }); queue.push(cb); return 1; };
  const step = (ms, times) => { for (let k = 0; k < (times || 1); k++) { T += ms; const q = queue; queue = []; for (const f of q) { try { f(T); } catch (e) { console.error(e && e.stack || e); } } } };

  /* camera places: [right, up, forward of the camera,  forward, up, right of the point it looks at,  angle of view] seen from the middle of the track */
  const VIEWS = {
    ride: [0, 430, 0, 1000, 250, 0, 86], wall: [-560, 760, 0, 900, 420, -760, 84], side: [0, 900, 0, 500, 820, 1500, 80], left: [0, 900, 0, 500, 820, -1500, 80],
    high: [0, 2600, -2600, 2600, -200, 0, 66], under: [1900, -420, -500, 900, 250, 0, 60], start: [0, 900, 900, -9000, 300, 0, 60], end: [0, 900, -900, 9000, 200, 0, 60]
  };
  function look(i, view) {
    const q = __g.path[i], f = q.f, r = q.r, A = VIEWS[view], at = (x, y, z) => new THREE.Vector3(q.p[0] + f[0] * z + r[0] * x, q.p[1] + (f[1] || 0) * z + y, q.p[2] + f[2] * z + r[2] * x);
    if (!A) throw new Error('no view called ' + view + '; there are: ' + Object.keys(VIEWS).join(', '));
    const eye = at(A[0], A[1], A[2]), aim = at(A[5], A[4], A[3]), here = () => { __g.pos.set(q.p[0], q.p[1] + 500, q.p[2]); __g.vel.set(f[0] * 900, -150, f[2] * 900); __test.setIdx(i); __test.settle(); };
    window.__freeze = true; window.__camHook = c => { c.position.copy(eye); c.up.set(0, 1, 0); c.lookAt(aim); c.fov = A[6]; };
    for (let k = 0; k < 13; k++) { here(); step(16.7); }
    const info = __ctx.renderer.info; info.autoReset = false; info.reset(); here(); step(16.7); const I = { calls: info.render.calls, triangles: info.render.triangles }; info.autoReset = true;
    const game = document.getElementById('c'), cv = document.createElement('canvas'); cv.width = innerWidth; cv.height = innerHeight; cv.getContext('2d', { alpha: false }).drawImage(game, 0, 0, cv.width, cv.height);
    return { calls: I.calls, triangles: I.triangles, picture: cv.toDataURL('image/jpeg', .9).split(',')[1] };
  }

  /* ---------- an automatic rider: aims at a point a little ahead on the next ramp and presses A or D ---------- */
  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
  function ramp(j) { let best = null; for (const r of __test.ramps) { const lat = r.o && r.o.lat || 0; if (j >= r.i0 && j <= r.i1 && Math.abs(lat) < 700 && (!best || r.i0 > best.i0)) best = r; } return best; }
  function ride(o) { /* o: height on the ramp 0..1, speed at the start, seconds at most, from: place on the track to start at */
    const g = __g, DT = 1 / 128, K = g.K, falls = __test.falls, start = __test.MAP.start || { i: 3, s: -1 }; o = Object.assign({ height: .42, speed: 900, seconds: 150 }, o);
    window.__freeze = true; g.restartRun(); if (o.from) { const r = ramp(o.from); g.spawnAt(o.from, r ? r.s : -1, r && r.o, o.speed); } else g.spawnAt(start.i, start.s, start.o, o.speed);
    falls.length = 0; for (const k in K) K[k] = false; let top = 0, sum = 0, n = 0, far = 0;
    for (; n < o.seconds * 128; n++) {
      const s = g.state(), p = g.pos, v = g.vel, h = Math.hypot(v.x, v.z) || 1; if (s.finished || falls.length >= (o.falls || 12)) break;
      const j = Math.min(__test.N - 2, s.curIdx + clamp(Math.round(h * .42 / 170), 3, 9)), r = ramp(j), q = r ? __test.rampPt(j, r.s, clamp(o.height, .1, .9), r.o) : g.path[j].p;
      const dx = q[0] - p.x, dz = q[2] - p.z, turn = (v.x * dz - v.z * dx) / (h * (Math.hypot(dx, dz) || 1)); K.KeyA = K.KeyD = false; g.setYaw(Math.atan2(-v.x, -v.z));
      if (Math.abs(turn) > .012) K[turn > 0 ? 'KeyD' : 'KeyA'] = true;
      g.tick(DT); top = Math.max(top, h); sum += h; far = Math.max(far, s.curIdx);
    }
    for (const k in K) K[k] = false; const s = g.state(); return { finished: s.finished, seconds: +(n / 128).toFixed(1), falls: falls.slice(), furthest: far, end: s.FINISH0, top: Math.round(top), average: Math.round(sum / Math.max(1, n)) };
  }

  /* ---------- scenery: how close does it come to the riding line, and does any of it cross the track ---------- */
  const seen = o => { for (let q = o; q; q = q.parent) if (!q.visible) return false; return true; }, nameOf = o => { const L = [], m = Array.isArray(o.material) ? o.material[0] : o.material; for (let q = o; q && q !== __ctx.scene; q = q.parent) if (q.name) L.push(q.name); return (L.join(' in ') || 'no name') + ' [' + o.geometry.type + (o.isInstancedMesh ? ' x' + o.count : '') + ', ' + o.geometry.attributes.position.count + ' points' + (m && m.color ? ', colour #' + m.color.getHexString() : '') + ']'; };
  let travels = null;
  function companions() { /* sky and water that travel with the player: move the player far away and see what comes along */
    if (travels) return travels; const sc = __ctx.scene, cam = __ctx.camera, was = new Map(), from = cam.position.clone(), i = Math.floor(__test.N / 2), q = __g.path[i]; travels = new Set();
    sc.traverse(o => { if (o.isMesh) was.set(o, o.getWorldPosition(new THREE.Vector3())); }); window.__freeze = true; __g.pos.set(q.p[0], q.p[1] + 500, q.p[2]); __test.setIdx(i); __test.settle(); step(16.7, 12);
    const d = cam.position.clone().sub(from), v = new THREE.Vector3(), far = Math.hypot(d.x, d.z); sc.updateMatrixWorld(true);
    was.forEach((p, o) => { o.getWorldPosition(v).sub(p); if (Math.hypot(v.x - d.x, v.z - d.z) < .2 * far) travels.add(o); }); return travels;
  }
  function near(limit) {
    const T3 = THREE, path = __g.path, sc = __ctx.scene, own = companions(), grid = new Map(), out = []; sc.updateMatrixWorld(true);
    path.forEach((q, i) => { const k = Math.floor(q.p[0] / limit) + ',' + Math.floor(q.p[2] / limit); (grid.get(k) || grid.set(k, []).get(k)).push(i); });
    sc.traverse(o => {
      if (!o.isMesh || !seen(o) || o.userData.track || !o.geometry.attributes.position || /ramp structure|river|wall graffiti/.test(o.name) || own.has(o)) return;
      const a = o.geometry.attributes.position, v = new T3.Vector3(), m = new T3.Matrix4(), N = o.isInstancedMesh ? o.count : 1; if (a.count * N > 3e6) return; const spots = {}; let min = 1e9;
      for (let n = 0; n < N; n++) {
        if (o.isInstancedMesh) { o.getMatrixAt(n, m); m.premultiply(o.matrixWorld); } else m.copy(o.matrixWorld);
        if (Math.abs(m.determinant()) < 1e-6) continue; /* shrunk to nothing: a spare piece nobody sees */
        for (let k = 0; k < a.count; k++) {
          v.fromBufferAttribute(a, k).applyMatrix4(m); const cx = Math.floor(v.x / limit), cz = Math.floor(v.z / limit); let d = 1e18, at = -1;
          for (let i = -1; i < 2; i++) for (let j = -1; j < 2; j++) for (const q of grid.get((cx + i) + ',' + (cz + j)) || []) { const t = path[q].p, e = (t[0] - v.x) ** 2 + (t[1] + 250 - v.y) ** 2 + (t[2] - v.z) ** 2; if (e < d) { d = e; at = q; } }
          if (at < 0) continue; d = Math.sqrt(d); if (d < min) min = d; if (d < limit) { const key = Math.round(v.x / 500) + ',' + Math.round(v.z / 500); if (!spots[key] || d < spots[key].d) spots[key] = { d: Math.round(d), i: at }; }
        }
      }
      if (min < limit) out.push({ name: nameOf(o), min: Math.round(min), spots: Object.values(spots).sort((x, y) => x.d - y.d) });
    });
    return out.sort((x, y) => x.min - y.min);
  }
  function crossing() { /* rays along the riding line, at several heights and widths; whatever they hit is in the player's way */
    const T3 = THREE, path = __g.path, sc = __ctx.scene, M = __test.MAP, rc = new T3.Raycaster(), hit = {}, L = [], own = companions(), W = M.W * Math.cos(M.ang * Math.PI / 180) + M.G, H = M.W * Math.sin(M.ang * Math.PI / 180), sides = new Map(); sc.updateMatrixWorld(true);
    sc.traverse(o => { if (!o.isMesh || o.isSkinnedMesh || own.has(o) || !seen(o) || o.userData.track || !o.geometry.attributes.position || o.geometry.attributes.position.count > 400000) return; L.push(o); (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { if (m && !sides.has(m)) { sides.set(m, m.side); m.side = T3.DoubleSide; } }); });
    for (let i = 2; i < __test.N - 12; i += 3) for (const [l, h] of [[0, 250], [0, 700], [-.35 * W, .35 * H + 80], [.35 * W, .35 * H + 80], [-.7 * W, .7 * H + 80], [.7 * W, .7 * H + 80]]) {
      const a = path[i], b = path[i + 3], A = new T3.Vector3(a.p[0] + a.r[0] * l, a.p[1] + h, a.p[2] + a.r[2] * l), d = new T3.Vector3(b.p[0] + b.r[0] * l, b.p[1] + h, b.p[2] + b.r[2] * l).sub(A), n = d.length(); rc.set(A, d.normalize()); rc.near = 0; rc.far = n;
      for (const o of L) { let r = []; try { r = rc.intersectObject(o, false); } catch (e) { continue; } if (r.length) { const k = o.uuid; (hit[k] = hit[k] || { name: nameOf(o), times: 0, first: i }).times++; } }
    }
    sides.forEach((s, m) => m.side = s); return Object.values(hit).sort((a, b) => b.times - a.times);
  }
  window.Rig = { stop() { T = realNow(); }, step, look, ride, near, crossing };
})();
