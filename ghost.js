/* Ghost replays: records your run (20 Hz), replays your PB (cyan) and the world #1 (gold) synced to the run timer.
   Standalone; reads window.__g / window.__ctx. Load after leaderboard.js and game.js. Key H toggles ghosts. */
(function () {
  'use strict';
  var HZ = 20, MAXS = HZ * 300 + 2, MAXCHARS = 120000, HDR = 22;  /* MAXCHARS matches the supabase_ghosts.sql limit */
  function fmtT(ms) { var t = ms / 1000, m = Math.floor(t / 60), s = t - m * 60; return m + ':' + (s < 10 ? '0' : '') + s.toFixed(1); }

  /* ---------- codec: header + int16 deltas (dx,dy,dz,dyaw*100), base64 ---------- */
  function b64(u8) { var s = '', i, C = 0x2000; for (i = 0; i < u8.length; i += C) s += String.fromCharCode.apply(null, u8.subarray(i, i + C)); return btoa(s); }
  function unb64(str) { var s = atob(str), u = new Uint8Array(s.length), i; for (i = 0; i < s.length; i++) u[i] = s.charCodeAt(i); return u; }
  /* raw: Float32Array/array of n*4 floats (x,y,z,yaw). returns string or null */
  function encode(raw, n, ms) {
    if (n < 2 || n > MAXS) return null;
    var buf = new ArrayBuffer(HDR + (n - 1) * 8), dv = new DataView(buf), i, p = HDR;
    var qx = Math.round(raw[0]), qy = Math.round(raw[1]), qz = Math.round(raw[2]);
    var y0 = raw[3]; y0 -= Math.PI * 2 * Math.round(y0 / (Math.PI * 2));
    var u = y0, accQ = Math.round(y0 * 100), pRaw = raw[3];
    dv.setUint8(0, 1); dv.setUint8(1, HZ); dv.setUint16(2, n, true); dv.setUint32(4, ms, true);
    dv.setInt32(8, qx, true); dv.setInt32(12, qy, true); dv.setInt32(16, qz, true); dv.setInt16(20, accQ, true);
    for (i = 1; i < n; i++) {
      var x = Math.round(raw[i * 4]), y = Math.round(raw[i * 4 + 1]), z = Math.round(raw[i * 4 + 2]);
      var dx = x - qx, dy = y - qy, dz = z - qz;
      var d = raw[i * 4 + 3] - pRaw; d -= Math.PI * 2 * Math.round(d / (Math.PI * 2)); pRaw = raw[i * 4 + 3]; u += d;
      var dq = Math.round(u * 100) - accQ;
      if (dx > 32767 || dx < -32768 || dy > 32767 || dy < -32768 || dz > 32767 || dz < -32768 || dq > 32767 || dq < -32768) return null;
      dv.setInt16(p, dx, true); dv.setInt16(p + 2, dy, true); dv.setInt16(p + 4, dz, true); dv.setInt16(p + 6, dq, true); p += 8;
      qx = x; qy = y; qz = z; accQ += dq;
    }
    return b64(new Uint8Array(buf));
  }
  /* returns {n, ms, x,y,z,yaw (Float32Array)} or null */
  function decode(str) {
    try {
      var u8 = unb64(str), dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
      if (u8.length < HDR || dv.getUint8(0) !== 1) return null;
      var n = dv.getUint16(2, true); if (n < 2 || u8.length < HDR + (n - 1) * 8) return null;
      var o = { n: n, ms: dv.getUint32(4, true), x: new Float32Array(n), y: new Float32Array(n), z: new Float32Array(n), yaw: new Float32Array(n) };
      var x = dv.getInt32(8, true), y = dv.getInt32(12, true), z = dv.getInt32(16, true), q = dv.getInt16(20, true), p = HDR, i;
      o.x[0] = x; o.y[0] = y; o.z[0] = z; o.yaw[0] = q / 100;
      for (i = 1; i < n; i++) { x += dv.getInt16(p, true); y += dv.getInt16(p + 2, true); z += dv.getInt16(p + 4, true); q += dv.getInt16(p + 6, true); p += 8; o.x[i] = x; o.y[i] = y; o.z[i] = z; o.yaw[i] = q / 100; }
      return o;
    } catch (e) { return null; }
  }
  var codec = { encode: encode, decode: decode, HZ: HZ };
  if (typeof module !== 'undefined' && module.exports) module.exports = { codec: codec };
  if (typeof window === 'undefined' || typeof document === 'undefined') return;

  /* ---------- state ---------- */
  var LS = window.localStorage;
  function lsGet(k) { try { return LS.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { LS.setItem(k, v); return true; } catch (e) { return false; } }
  var enabled = lsGet('skysurf_ghost') !== '0';
  var mapId = null, rec = new Float32Array(MAXS * 4), recN = 0, recOver = false;
  var last = null;                         /* {map, ms, data} of last finished run */
  var pb = null, world = null;             /* playback entries */
  var prevRun = false, prevFin = false, prevRT = 0, scene = null, toastEl = null, toastT = 0;

  function toast(t) {
    if (!toastEl) { toastEl = document.createElement('div'); toastEl.style.cssText = 'position:fixed;left:50%;bottom:14%;transform:translateX(-50%);z-index:99998;padding:6px 14px;background:rgba(10,14,30,.8);color:#9ff;font:13px "Courier New",monospace;letter-spacing:2px;border:1px solid #6cf;border-radius:6px;pointer-events:none;opacity:0;transition:opacity .25s'; document.body.appendChild(toastEl); }
    toastEl.textContent = t; toastEl.style.opacity = 1; clearTimeout(toastT); toastT = setTimeout(function () { toastEl.style.opacity = 0; }, 1500);
  }

  /* ---------- visuals ---------- */
  var geo = null, TRAIL = 24, SPRAY = 40;
  function mkGeo() {
    geo = {
      ball: new THREE.SphereGeometry(1, 16, 12), cone: new THREE.ConeGeometry(1, 1, 10),
      flip: new THREE.SphereGeometry(1, 10, 8)
    };
    geo.flip.translate(0, 0, 0);
  }
  function mkLabel(text, color) {
    var c = document.createElement('canvas'); c.width = 512; c.height = 96; var g = c.getContext('2d');
    g.font = 'bold 44px "Courier New",monospace'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillStyle = 'rgba(0,0,0,.55)'; var w = Math.min(500, g.measureText(text).width + 36); g.fillRect(256 - w / 2, 14, w, 68);
    g.fillStyle = color; g.fillText(text, 256, 49);
    var tex = new THREE.CanvasTexture(c);
    var sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false }));
    sp.renderOrder = 999; return sp;
  }
  function mkGhost(data, color, label) {
    if (!geo) mkGeo();
    var cc = new THREE.Color(color), i, OP = .62;
    function M(c, op) { return new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: op || OP, depthWrite: false }); }
    var mats = {
      back: M(new THREE.Color(0x14182a).lerp(cc, .18)), belly: M(new THREE.Color(0xffffff).lerp(cc, .22)),
      orange: M(0xff9a1e), eye: M(0xffffff, .9), pupil: M(0x05060a, .95),
      glow: new THREE.MeshBasicMaterial({ color: color, transparent: true, opacity: .14, blending: THREE.AdditiveBlending, depthWrite: false })
    };
    var root = new THREE.Group(), pivot = new THREE.Group(), peng = new THREE.Group(); root.userData.noClear = 1; root.add(pivot); pivot.add(peng);
    function mesh(g, m, px, py, pz, sx, sy, sz, par) { var o = new THREE.Mesh(g, m); o.position.set(px, py, pz); o.scale.set(sx, sy, sz); (par || peng).add(o); return o; }
    /* forward is -z; lying on belly */
    mesh(geo.ball, mats.back, 0, 0, 0, 12, 9, 24);                   /* back/body */
    mesh(geo.ball, mats.belly, 0, -3.2, -2, 10, 7, 22);              /* white belly, peeks at sides + underside */
    mesh(geo.ball, mats.belly, 0, 0.5, -17, 7.4, 7, 9);              /* white chest front */
    mesh(geo.ball, mats.back, 0, 7, -25, 8.4, 8, 9);                 /* head, raised */
    mesh(geo.ball, mats.belly, 0, 5.2, -29.5, 5.4, 4.6, 4);          /* white face patch */
    var beak = mesh(geo.cone, mats.orange, 0, 5.4, -35, 2.8, 8, 2.8); beak.rotation.x = -Math.PI / 2;
    mesh(geo.ball, mats.eye, -3.8, 9.2, -29.5, 1.9, 2.2, 1.9); mesh(geo.ball, mats.eye, 3.8, 9.2, -29.5, 1.9, 2.2, 1.9);
    mesh(geo.ball, mats.pupil, -4.3, 9.3, -31, 1, 1.2, .9); mesh(geo.ball, mats.pupil, 4.3, 9.3, -31, 1, 1.2, .9);
    var tail = mesh(geo.cone, mats.back, 0, 1, 25, 3.5, 9, 2.2); tail.rotation.x = Math.PI / 2 + .2;
    mesh(geo.ball, mats.orange, -5, -5.6, 21, 3.6, 1.1, 6.5).rotation.y = .25;   /* feet trail behind */
    mesh(geo.ball, mats.orange, 5, -5.6, 21, 3.6, 1.1, 6.5).rotation.y = -.25;
    /* flippers: pivot at shoulder, blade extends outward */
    var fl = new THREE.Group(), fr = new THREE.Group(); fl.position.set(-10, 0, -9); fr.position.set(10, 0, -9); peng.add(fl); peng.add(fr);
    mesh(geo.flip, mats.back, -9, 0, 3, 11, 1.8, 5, fl).rotation.y = .35; mesh(geo.flip, mats.back, 9, 0, 3, 11, 1.8, 5, fr).rotation.y = -.35;
    mesh(geo.ball, mats.glow, 0, 3, -4, 17, 14, 36);                 /* soft ghost glow shell */
    var tp = new Float32Array(TRAIL * 3), tc = new Float32Array(TRAIL * 3), tg = new THREE.BufferGeometry();
    for (i = 0; i < TRAIL; i++) { var f = (1 - i / TRAIL) * .5; tc[i * 3] = cc.r * f; tc[i * 3 + 1] = cc.g * f; tc[i * 3 + 2] = cc.b * f; }
    tg.setAttribute('position', new THREE.BufferAttribute(tp, 3)); tg.setAttribute('color', new THREE.BufferAttribute(tc, 3)); tg.setDrawRange(0, 0);
    var trail = new THREE.Line(tg, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    trail.frustumCulled = false; trail.visible = false;
    /* snow spray particles (world space) */
    var sp = new Float32Array(SPRAY * 3), sc2 = new Float32Array(SPRAY * 3), sv = new Float32Array(SPRAY * 3), sl = new Float32Array(SPRAY), sg = new THREE.BufferGeometry();
    sg.setAttribute('position', new THREE.BufferAttribute(sp, 3)); sg.setAttribute('color', new THREE.BufferAttribute(sc2, 3));
    var spray = new THREE.Points(sg, new THREE.PointsMaterial({ size: 9, vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true }));
    spray.frustumCulled = false; spray.visible = false;
    var lab = null; if (label) { lab = mkLabel(label, '#' + cc.getHexString()); lab.position.y = 58; root.add(lab); }
    root.visible = false; root.frustumCulled = false;
    return { d: data, trail: trail, root: root, pivot: pivot, peng: peng, fl: fl, fr: fr, mats: mats, tp: tp, tg: tg, tn: 0, lab: lab, lx: 0, ly: 0, lz: 0, shown: false,
      spray: spray, sg: sg, sp: sp, sc: sc2, sv: sv, sl: sl, sk: 0, pt: 0, snow: new THREE.Color(0xffffff).lerp(cc, .3) };
  }
  function disposeGhost(e) {
    if (!e) return; if (e.root.parent) e.root.parent.remove(e.root); if (e.trail.parent) e.trail.parent.remove(e.trail); if (e.spray.parent) e.spray.parent.remove(e.spray);
    e.trail.material.dispose(); e.spray.material.dispose(); e.sg.dispose(); e.tg.dispose();
    for (var k in e.mats) e.mats[k].dispose();
    if (e.lab) { e.lab.material.map.dispose(); e.lab.material.dispose(); }
  }
  function setShown(e, v) { if (e && e.shown !== v) { e.shown = v; e.root.visible = v; e.trail.visible = v; e.spray.visible = v; if (!v) { e.tn = 0; e.pt = 0; e.sl.fill(0); e.sc.fill(0); e.sg.attributes.color.needsUpdate = true; } } }
  function resetTrail(e) { e.tn = 0; e.tg.setDrawRange(0, 0); e.sl.fill(0); e.sc.fill(0); e.pt = 0; }

  function place(e, t, cam, time) {
    var d = e.d, f = t * HZ, i = f | 0;
    if (i >= d.n - 1) { setShown(e, false); return; }
    f -= i;
    var x = d.x[i] + (d.x[i + 1] - d.x[i]) * f, y = d.y[i] + (d.y[i + 1] - d.y[i]) * f, z = d.z[i] + (d.z[i + 1] - d.z[i]) * f;
    var yw = d.yaw[i] + (d.yaw[i + 1] - d.yaw[i]) * f;
    setShown(e, true);
    e.root.position.set(x, y + 12, z); e.pivot.rotation.y = yw;
    var fa = .28 + .32 * Math.sin(time * 9 + (e.d.n % 7));
    e.fl.rotation.z = fa; e.fr.rotation.z = -fa;
    e.peng.rotation.z = .05 * Math.sin(time * 5); e.peng.position.y = .8 * Math.sin(time * 7);
    var gm = e.mats.glow; gm.opacity = .12 + .05 * Math.sin(time * 4);
    var sz = Math.max(1, Math.min(5, cam.position.distanceTo(e.root.position) / 700)); if (e.lab) e.lab.scale.set(190 * sz, 36 * sz, 1);
    var dx = x - e.lx, dy = y - e.ly, dz = z - e.lz, moved = dx * dx + dy * dy + dz * dz;
    /* snow spray: age, drift, fade; spawn behind while moving */
    var dt = e.pt ? Math.min(.1, Math.max(0, time - e.pt)) : 0; e.pt = time;
    var sp = e.sp, sv = e.sv, sl = e.sl, sc = e.sc, k, a, sn = e.snow;
    for (k = 0; k < SPRAY; k++) {
      if (sl[k] > 0) {
        sl[k] -= dt * 1.6; sv[k * 3 + 1] -= 90 * dt;
        sp[k * 3] += sv[k * 3] * dt; sp[k * 3 + 1] += sv[k * 3 + 1] * dt; sp[k * 3 + 2] += sv[k * 3 + 2] * dt;
        a = Math.max(0, sl[k]) * .6; sc[k * 3] = sn.r * a; sc[k * 3 + 1] = sn.g * a; sc[k * 3 + 2] = sn.b * a;
      } else { sc[k * 3] = sc[k * 3 + 1] = sc[k * 3 + 2] = 0; }
    }
    if (moved > 100 && dt > 0) {
      var sx = Math.sin(yw), cz = Math.cos(yw), n2 = 2;
      while (n2--) {
        k = e.sk; e.sk = (k + 1) % SPRAY; var side = Math.random() < .5 ? -1 : 1, bk = 22 + Math.random() * 8;
        sp[k * 3] = x + sx * bk + cz * side * 8; sp[k * 3 + 1] = y + 4; sp[k * 3 + 2] = z + cz * bk - sx * side * 8;
        sv[k * 3] = cz * side * (30 + Math.random() * 50) + sx * 40; sv[k * 3 + 1] = 50 + Math.random() * 60; sv[k * 3 + 2] = -sx * side * (30 + Math.random() * 50) + cz * 40; sl[k] = 1;
      }
    }
    e.sg.attributes.position.needsUpdate = true; e.sg.attributes.color.needsUpdate = true;
    /* trail: push a point when moved enough */
    if (e.tn === 0 || moved > 400) {
      var tp = e.tp; k = Math.min(e.tn, TRAIL - 1);
      for (; k > 0; k--) { tp[k * 3] = tp[k * 3 - 3]; tp[k * 3 + 1] = tp[k * 3 - 2]; tp[k * 3 + 2] = tp[k * 3 - 1]; }
      e.lx = x; e.ly = y; e.lz = z; if (e.tn < TRAIL) e.tn++;
      tp[0] = x; tp[1] = y + 12; tp[2] = z;
    }
    e.tg.setDrawRange(0, e.tn); e.tg.attributes.position.needsUpdate = true;
  }

  /* ---------- run lifecycle ---------- */
  function loadPB() {
    disposeGhost(pb); pb = null; if (!mapId) return;
    var s = lsGet('skysurf_ghost_' + mapId); if (!s) return;
    var d = decode(s); if (d) pb = mkGhost(d, 0x33e6ff, 'PB ' + fmtT(d.ms));
  }
  function loadWorld() {
    if (!window.Leaderboard || !Leaderboard.fetchGhost || !mapId) return;
    var id = mapId;
    Leaderboard.fetchGhost(id).then(function (row) {
      if (!row || id !== mapId || !row.data) return;
      var d = decode(row.data); if (!d) return;
      var me = (lsGet('skysurf_name') || '').toUpperCase();
      if (pb && Math.abs(pb.d.ms - row.time_ms) < 2 && me && me === String(row.name).toUpperCase()) return; /* that's the PB ghost already */
      disposeGhost(world); world = mkGhost(d, 0xffc933, '#1 ' + row.name + ' ' + fmtT(row.time_ms));
    }).catch(function () {});
  }
  function startRun() { recN = 0; recOver = false; resetTrail0(); }
  function resetTrail0() { if (pb) resetTrail(pb); if (world) resetTrail(world); extra.forEach(resetTrail); }
  var extra = [], extraKey = '', extraOnly = false;   /* hot seat: unlabeled colored ghosts, one per player */
  function setExtra(list) {
    list = list || []; var k = list.map(function (o) { return o.color + ':' + (o.data ? o.data.length + o.data.slice(-12) : ''); }).join('|') + (list.length ? '' : '-');
    extraOnly = list.length > 0 || extraOnly; if (k === extraKey) return; extraKey = k;
    extra.forEach(disposeGhost); extra = [];
    list.forEach(function (o) { var d = o.data && decode(o.data); if (d) extra.push(mkGhost(d, o.color, null)); });
  }
  function finishRun(rt) {
    var ms = Math.round(rt * 1000);
    if (recOver || recN < 2) { last = null; return; }
    var data = encode(rec, recN, ms);
    if (!data || data.length > MAXCHARS) { last = null; return; }
    last = { map: mapId, ms: ms, data: data };
    var stored = lsGet('skysurf_ghost_' + mapId), sd = stored ? decode(stored) : null;
    var best = parseFloat(lsGet('skysurf_best_' + mapId) || '0') || 0;
    /* game.js has already updated skysurf_best_, so compare against the stored ghost's own time */
    var better = sd ? ms < sd.ms : true;   /* no ghost yet: keep the first finished run, then only faster ones */
    if (better && lsSet('skysurf_ghost_' + mapId, data)) { toast('GHOST SAVED'); loadPB(); }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    var g = window.__g, ctx = window.__ctx; if (!g || !ctx || !g.state) return;
    if (!mapId) { if (!window.__mapInfo) return; mapId = window.__mapInfo().id; loadPB(); loadWorld(); }
    var st = g.state(), run = !!st.running, rt = st.runTime, fin = !!st.finished;
    if (run && (!prevRun || rt < prevRT - 0.001)) startRun();
    if (fin && !prevFin) { var fp = g.pos; if (recN > 0 && recN < MAXS) { var fo = recN * 4; rec[fo] = fp.x; rec[fo + 1] = fp.y; rec[fo + 2] = fp.z; rec[fo + 3] = st.yaw; recN++; } finishRun(rt); }
    prevRun = run; prevFin = fin; prevRT = rt;

    if (run && !recOver) {
      if (rt * HZ >= recN) {
        if (recN >= MAXS) recOver = true;
        else { var p = g.pos, o = recN * 4; rec[o] = p.x; rec[o + 1] = p.y; rec[o + 2] = p.z; rec[o + 3] = st.yaw; recN++; }
      }
    }

    var sc = ctx.scene; if (!sc) return; scene = sc;
    var show = enabled && run && !fin, time = now * 0.001, cam = ctx.camera;
    var arr = extraOnly ? extra : [pb, world], i, e;
    if (extraOnly) { setShown(pb, false); setShown(world, false); }
    for (i = 0; i < arr.length; i++) {
      e = arr[i]; if (!e) continue;
      if (e.root.parent !== sc) { sc.add(e.root); sc.add(e.trail); sc.add(e.spray); }
      if (show) place(e, rt, cam, time); else setShown(e, false);
    }
  }
  requestAnimationFrame(frame);

  addEventListener('keydown', function (e) {
    if (e.code !== 'KeyH' || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
    var t = e.target && e.target.tagName; if (t === 'INPUT' || t === 'TEXTAREA') return;
    api.setEnabled(!enabled); toast(enabled ? 'GHOSTS ON' : 'GHOSTS OFF');
  });

  var api = {
    setEnabled: function (b) { enabled = !!b; lsSet('skysurf_ghost', enabled ? '1' : '0'); },
    enabled: function () { return enabled; },
    clearLocal: function (id) { try { LS.removeItem('skysurf_ghost_' + id); } catch (e) {} if (id === mapId) { disposeGhost(pb); pb = null; } },
    lastRun: function () { return last; },
    setExtra: setExtra,
    clearExtra: function () { extraOnly = false; extraKey = ''; extra.forEach(disposeGhost); extra = []; },
    _codec: codec
  };
  window.Ghost = api;
})();
