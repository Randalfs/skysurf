/* The riding sound of every world: you hear the ground you see on the ramps. A skateboard on hard floors, a snowboard on snow, a board that slides over grass,
   a hoverboard over glowing glass. loco_hub.js starts it, tells it the speed and stops it.
   WORLDS below says what every world is made of and where the joints between its slabs are; MAPS does the same for the maps that have a look of their own. The sounds of one
   ground are one file, loco/skate_GROUND.js, fetched only when a world needs it. Riding: three stretches (slow, middle, fast) that blend into each other with the speed.
   Knocks: the joints at the very moment the wheels pass them, and the landing. In the air only the wheels spin on, softly, and the hoverboard hums on. The Moonlit Bayou has its own player, props/bayou_skate.js.
   Wheels and snow are cut out of real recordings that are free for everybody (CC0, Freesound; the numbers stand in each sound file); the hoverboard is our own.
   Silence in one world: take its line out of WORLDS. */
(function () {
  'use strict';
  if (window.Skate) return;
  var V = 1; /* raise it when one of the files loco/skate_GROUND.js changes */
  /* ground   the sound file (wood: the planks of the Bayou)
     rows     slabs in one picture of the ramp, which is 567 long. light, big: every how many joints a light knock and a strong one. No rows: nothing to knock on.
              Never closer than about 550 units: quick knocks sound like running feet
     pics     Skate City: how many pictures its ramps have, on which of them another ground lies, and where their joints are (0..1 along the picture)
     tufts    grass: how often the board brushes something, 0..1 for every place of the track
     tone     filters: [[kind, Hz, dB, width], ...]. vol: louder or softer. rate: smaller or bigger slabs; for the hoverboard its note (1 = G), tuned to the song of the world
     echo     [seconds, how much] */
  function top(hz, db) { return ['highshelf', hz, db]; } /* more or less treble from here on */
  var WORLDS = {
    /* wheels on polished stone, tiles, asphalt, smooth plastic */
    skysurf: { ground: 'stone', rows: 4, light: 4, big: 8 },
    chess: { ground: 'stone', rows: 2, light: 2, big: 4, tone: [top(2200, 2)] },
    glowcave: { ground: 'stone', rows: 4, light: 4, big: 8, tone: [top(2400, -2)], echo: [.19, .16] },
    pantry: { ground: 'stone', rows: 2, light: 2, big: 4, tone: [top(1800, -2)], rate: .97 },
    hollow: { ground: 'stone', rows: 4, light: 4, big: 8, tone: [top(1700, -5), ['lowshelf', 260, 2]], rate: .9 },
    minecraft: { ground: 'stone', rows: 4, light: 4, big: 8, tone: [top(1700, -3)], rate: .92, vol: .95 },
    fortnite: { ground: 'stone', tone: [['peaking', 420, 3, .8], top(2000, -4)], rate: 1.04 },
    metro: { ground: 'stone', tone: [top(2000, -3)], rate: .96 },
    /* wheels on concrete and rock */
    skatecity: { ground: 'concrete', pics: 20, on: { 4: 'wood', 10: 'stone', 11: 'metal', 12: 'metal', 13: 'metal', 14: 'stone' }, joints: { 4: [1 / 3, 2 / 3], 5: [.5], 11: [.5], 15: [.5] } },
    csgo: { ground: 'concrete', rows: 2, light: 2, big: 4 },
    skyhold: { ground: 'concrete', rows: 8, light: 8, big: 16, tone: [top(1800, -2)] },
    coast: { ground: 'concrete', tone: [top(1700, -4), ['lowshelf', 260, 2]], rate: .92 },
    /* wheels on metal */
    rust: { ground: 'metal', rows: 4, light: 4, big: 8 },
    galaxy: { ground: 'metal', rows: 4, light: 4, big: 8 },
    thunder: { ground: 'metal', rows: 4, light: 4, big: 8 },
    valorant: { ground: 'metal', rows: 4, light: 4, big: 8, tone: [top(2400, 1.5)], rate: 1.05 },
    chrono: { ground: 'metal', rows: 4, light: 4, big: 8, tone: [top(2400, 1)], rate: 1.06, vol: .94 },
    /* no wheels. The deep notes get more air on top, or a phone, which has no bass, would hardly play them */
    winterpipe: { ground: 'snow' },
    woodland: { ground: 'grass', tufts: .36 },
    starrynight: { ground: 'grass', tufts: .5, tone: [top(1800, -3)], rate: 1.08 },
    andes: { ground: 'grass', tufts: .3, tone: [top(1500, -2)], rate: .95 },
    synthwave: { ground: 'hover', rows: 8, big: 8, rate: 1.1224 },
    rocketleague: { ground: 'hover', rows: 3, big: 3, rate: .9439, tone: [top(700, 1)] },
    arcane: { ground: 'hover', rate: .8409, tone: [top(650, 3)] },
    mushroommoon: { ground: 'hover', rate: 1.0595, tone: [top(900, 2)] },
    overgrowth: { ground: 'hover', rate: .7937, tone: [top(600, 3)] },
    solar: { ground: 'hover', rate: .7072, tone: [top(500, 4)] }
  };
  var MAPS = {
    surf_saltgarden: { ground: 'stone', rows: 1, light: 1, big: 2 },
    surf_cinder: { ground: 'concrete', rows: 1, light: 1, big: 2, tone: [top(1700, -3)] },
    surf_nocturne: { ground: 'metal', rows: 1, light: 1, big: 2 }
  };
  /* how loud: riding, turning, wheels in the air, joints (light, strong), landing.  one: no front and back wheels, so one knock instead of two.
     fade: seconds it takes to come and go.  air: how much of the ride goes on while flying.  still: one steady note, whatever the speed */
  var KIT = {
    stone: { roll: .27, carve: .08, spin: .060, seam: .20, beam: .40, land: .24 },
    concrete: { roll: .28, carve: .10, spin: .060, seam: .22, beam: .42, land: .24 },
    metal: { roll: .28, carve: .09, spin: .060, seam: .22, beam: .44, land: .24 },
    wood: { roll: .29, carve: .10, spin: .060, seam: .24, beam: .50, land: .24 },
    snow: { roll: .28, carve: .15, spin: 0, seam: .16, beam: 0, land: .26, one: true, fade: .08 },
    grass: { roll: .25, carve: .10, spin: 0, seam: .17, beam: 0, land: .24, one: true, fade: .08 },
    hover: { roll: .27, carve: .11, spin: 0, seam: .12, beam: .17, land: .28, one: true, fade: .1, air: .5, still: true }
  };
  var RAW = window.SkateSounds = window.SkateSounds || {}, BANK = {}, FILE = {}, DECODED = {}, N = null, ac = null, last = {}, LEVEL = .55;
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function lim(x, a, b) { return x < a ? a : x > b ? b : x; }

  /* ---------------------------------------------------------------- the recordings: fetched once, unpacked when a world starts */
  function there(g) { return g === 'wood' ? !!(window.BayouSkate && BayouSkate.bank) : !!RAW[g]; }
  function file(g) {
    return FILE[g] || (FILE[g] = new Promise(function (ok, no) {
      var n = 0; (function go() {
        if (there(g)) return ok(); var s = document.createElement('script'); s.src = g === 'wood' ? 'props/bayou_skate.js?v=2' /* the same number as in theme_bayou.js */ : 'loco/skate_' + g + '.js?v=' + V;
        s.onload = function () { if (there(g)) ok(); else no(new Error('empty')); }; s.onerror = function () { s.remove(); if (n < 3) setTimeout(go, [900, 2500, 6000][n++]); else no(new Error('not found')); }; document.head.appendChild(s);
      })();
    }).catch(function (e) { FILE[g] = null; throw e; }));
  }
  function decode(ctx, b64) { return new Promise(function (ok, no) { var s = atob(b64), u = new Uint8Array(s.length), i; for (i = 0; i < u.length; i++) u[i] = s.charCodeAt(i); var p = ctx.decodeAudioData(u.buffer, ok, no); if (p && p.catch) p.catch(no); }); }
  /* one endless stretch: cut to its exact length, its end blended into its beginning. The recording itself stays in the middle; a softer copy of another moment, opposite on both sides, makes it wide and vanishes on a phone with one speaker */
  function endless(ctx, b, sec, lead) {
    var x = b.getChannelData(0), r = b.sampleRate, n = Math.round(sec * r), a = Math.round(lead * r), f = Math.round(.03 * r), y = new Float32Array(n), i, k, o = ctx.createBuffer(2, n, r), L = o.getChannelData(0), R = o.getChannelData(1);
    for (i = 0; i < n; i++) y[i] = x[a + i] || 0; for (i = 0; i < f; i++) { k = i / f; y[i] = y[i] * k + (x[a + n + i] || 0) * (1 - k); }
    k = Math.round(n * .47); for (i = 0; i < n; i++) { f = y[(i + k) % n] * .3; L[i] = y[i] + f; R[i] = y[i] - f; } return o;
  }
  function bank(ctx, g) {
    if (BANK[g]) return Promise.resolve(BANK[g]);
    return DECODED[g] || (DECODED[g] = file(g).then(function () {
      if (g === 'wood') return BayouSkate.bank(ctx);
      var D = RAW[g]; return Promise.all(D.loops.map(function (l) { return decode(ctx, l[2]); }).concat([decode(ctx, D.hits[2])])).then(function (r) {
        var B = { hits: r.pop(), at: D.hits[1] }, x = B.hits.getChannelData(0), i = 0; r.forEach(function (b, k) { B[D.loops[k][0]] = endless(ctx, b, D.loops[k][1], D.lead); });
        while (i < x.length && Math.abs(x[i]) < .1) i++; B.off = i / B.hits.sampleRate - D.hits[0]; return B; /* some browsers put a little silence in front of an mp3, others do not */
      });
    }).then(function (B) { DECODED[g] = null; if (!B) throw new Error('no sound'); return BANK[g] = B; }, function (e) { DECODED[g] = null; throw e; }));
  }
  function grounds(W) { var o = [W.ground]; for (var k in W.on || {}) if (o.indexOf(W.on[k]) < 0) o.push(W.on[k]); return o; }

  /* ---------------------------------------------------------------- where the wheels are: height above the ramp, ground, and the joints ahead */
  var Q = null, P = null, TILE = null, B = [], built = '', at = -1, was = 0, end = 0, lx = 0, ly = 0, lz = 0, under = -1, leap = false;
  function track() { /* every piece of ramp, sorted by its place on the track. Read again when another map is laid (skysurf:map, at the end) */
    var c = window.__ctx, g = null, p, uv, k, o, i; if (Q || !c) return; P = c.path; Q = []; for (i = 0; i < P.length; i++) Q.push([]);
    c.scene.children.forEach(function (m) { if (m.isMesh && m.material === c.rampMat) g = m.geometry; }); if (!g || !g.attributes.uv) return; p = g.attributes.position.array; uv = g.attributes.uv.array; TILE = g.attributes.aTile || null;
    var side = function (o, q) { return ((p[o] - q.p[0]) * q.r[0] + (p[o + 2] - q.p[2]) * q.r[2]) / (Math.hypot(q.r[0], q.r[2]) || 1); };
    for (k = 0; k < p.length / 18; k++) { o = k * 18; i = Math.round(uv[k * 12 + 1] / .3); var q = P[i], e = P[Math.min(P.length - 1, i + 1)]; if (q) Q[i].push([side(o, q), p[o + 1], side(o + 3, q), p[o + 4], side(o + 15, e), p[o + 16], side(o + 6, e), p[o + 7], o]); }
  }
  function joints(id, W) { /* [place, left edge, right edge, strong?] of every joint that is heard */
    var key = id + (W.pics && TILE ? TILE.version : ''), a = TILE && TILE.array, i, step = 1 / ((W.rows || 1) * .3); if (key === built || !Q) return; built = key; B = [];
    Q.forEach(function (L, i) { L.forEach(function (z) {
      var lo = Math.min(z[0], z[2]) - 70, hi = Math.max(z[0], z[2]) + 70, m;
      if (W.pics) { if (!a) return; var x0 = a[z[8] + 1], x1 = a[z[8] + 7], list = (W.joints[a[z[8]]] || []).concat([0, 1]); list.forEach(function (x) { if ((x - x0) * (x - x1) <= 0) B.push([i + (x - x0) / (x1 - x0), lo, hi, x === 0 || x === 1]); }); return; }
      if (W.tufts) { m = Math.abs(Math.sin((i * 2 + (z[0] > z[2] ? 1 : 0)) * 12.9898) * 43758.5453) % 1; if (m < W.tufts) B.push([i + m / W.tufts, lo, hi, false]); }
      if (W.rows) for (m = Math.ceil(i / step - 1e-6); m * step < i + 1 - 1e-6; m++) if (m % W.big === 0) B.push([m * step, lo, hi, true]); else if (m % W.light === 0) B.push([m * step, lo, hi, false]);
    }); });
    B.sort(function (x, y) { return x[0] - y[0]; }); B = B.filter(function (b, i) { for (var k = i - 1; k >= 0 && b[0] - B[k][0] < .3; k--) if (Math.abs(b[1] - B[k][1]) < 200) return false; return true; }); /* two pieces share the joint between them */
  }
  /* height of the wheels above the ramp (1e9: nothing below, -1: the picture did not move); calls hit(strong, seconds from now) for the joints that come before the next picture */
  function wheels(dt, hit) {
    var c = window.__ctx && window.__ctx.camera.position, all = at < 0, best, i, j, lo, hi, dx, dy, dz, d; if (!c || !Q || !P) return 1e9; var n = P.length; if (!(dt > 0) || c.x === lx && c.y === ly && c.z === lz) return -1; lx = c.x; ly = c.y; lz = c.z;
    for (; ;) { lo = all ? 0 : Math.max(0, at - 5); hi = all ? n - 1 : Math.min(n - 1, at + 10); best = 1e18; for (i = lo; i <= hi; i++) { dx = c.x - P[i].p[0]; dy = (c.y - P[i].p[1]) * .6; dz = c.z - P[i].p[2]; d = dx * dx + dy * dy + dz * dz; if (d < best) { best = d; j = i; } } if (all || best < 2.6e6) break; all = true; }
    var q = P[j], a = Math.min(n - 1, j + 1), b = Math.max(0, j - 1), f = Math.hypot(q.f[0], q.f[2]) || 1, r = Math.hypot(q.r[0], q.r[2]) || 1, step = Math.hypot(P[a].p[0] - P[b].p[0], P[a].p[2] - P[b].p[2]) / (a - b) || 170;
    var s = j + ((c.x - q.p[0]) * q.f[0] + (c.z - q.p[2]) * q.f[2]) / f / step, side = ((c.x - q.p[0]) * q.r[0] + (c.z - q.p[2]) * q.r[2]) / r, v = (s - was) / dt, fresh = at < 0 || Math.abs(s - was) > 2.5, gap = 1e9; at = j; was = s;
    i = Math.max(0, Math.min(n - 1, Math.floor(s))); var t = s - i; Q[i].forEach(function (z) { var a = z[0] + (z[4] - z[0]) * t, b = z[2] + (z[6] - z[2]) * t, ya = z[1] + (z[5] - z[1]) * t, yb = z[3] + (z[7] - z[3]) * t, k = (side - a) / (b - a || 1); if (k < -.03 || k > 1.03) return; var h = (c.y - 48 - ya - (yb - ya) * k) * Math.abs(b - a) / (Math.hypot(b - a, yb - ya) || 1) - 16; if (h > -40 && h < gap) { gap = Math.max(0, h); under = z[8]; } });
    if (fresh) { end = s; leap = true; return gap; } /* back at the start or at a checkpoint */
    var next = s + v * dt; if (v > 0 ? next <= end : next >= end) return gap; lo = Math.min(end, next); hi = Math.max(end, next); end = next; i = 0; j = B.length; while (i < j) { var h = (i + j) >> 1; if (B[h][0] <= lo) i = h + 1; else j = h; }
    for (; i < B.length && B[i][0] <= hi; i++) if (side > B[i][1] && side < B[i][2]) hit(B[i][3], Math.max(0, Math.min(.1, (B[i][0] - s) / v)));
    return gap;
  }

  /* ---------------------------------------------------------------- playing */
  function to(p, v, t, k) { p.setTargetAtTime(v, t, k); }
  function layer(m, b, name) { if (!b[name]) return null; var s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b[name]; s.loop = true; g.gain.value = 0; s.connect(g); g.connect(m.mix); s.start(0, rnd(0, s.buffer.duration * .9)); m.src.push(s); return { s: s, g: g.gain, r: s.playbackRate }; }
  /* the ground under the wheels right now. Its stretches start to run the first time it is met */
  function ground(m, g) { if (!BANK[g]) g = m.W.ground; if (!m.set[g]) { var b = BANK[g]; m.set[g] = { b: b, k: KIT[g], slow: layer(m, b, 'slow'), mid: layer(m, b, 'mid'), fast: layer(m, b, 'fast'), carve: layer(m, b, 'carve') }; } return m.cur = m.set[g]; }
  function build(m) {
    var W = m.W, o = m.mix = ac.createGain(); o.gain.value = 0;
    (W.tone || []).forEach(function (t) { var f = ac.createBiquadFilter(); f.type = t[0]; f.frequency.value = t[1]; f.gain.value = t[2]; if (t[3]) f.Q.value = t[3]; o.connect(f); o = f; m.more.push(f); }); o.connect(m.out);
    if (W.echo) { var d = ac.createDelay(1), g = ac.createGain(), q = ac.createBiquadFilter(); d.delayTime.value = W.echo[0]; g.gain.value = W.echo[1]; q.type = 'lowpass'; q.frequency.value = 1200; o.connect(d); d.connect(q); q.connect(g); g.connect(d); g.connect(m.out); m.more.push(d, q, g); }
    ground(m, W.ground); m.spin = layer(m, m.cur.b, 'spin'); m.ready = true;
  }
  /* one knock: never the same recording twice in a row */
  function hit(kind, vol, when, rate, pan) {
    var m = N, S = m && m.cur; if (!S || !m.ready || vol <= .002) return; var L = S.b.at[kind], i; if (!L) return; i = Math.floor(Math.random() * L.length); if (L.length > 1 && i === last[kind]) i = (i + 1) % L.length; last[kind] = i;
    var s = ac.createBufferSource(), g = ac.createGain(), p = ac.createStereoPanner ? ac.createStereoPanner() : null; s.buffer = S.b.hits; s.playbackRate.value = (rate || rnd(.95, 1.06)) * (m.W.rate || 1); g.gain.value = vol; s.connect(g); if (p) { p.pan.value = pan == null ? rnd(-.22, .22) : pan; g.connect(p); p.connect(m.mix); } else g.connect(m.mix);
    s.start(Math.max(ac.currentTime, when || 0), Math.max(0, L[i][0] + S.b.off - .002), L[i][1]); s.onended = function () { s.disconnect(); g.disconnect(); if (p) p.disconnect(); };
  }
  /* front wheels, then back wheels */
  function both(kind, vol, when, sp, two) { var K = N.cur.k; if (K.one) { hit(kind, vol * (K.still ? 1 : rnd(.4, 1)), when, K.still ? 1 : 0); return; } var gap = .046 + .058 * (1 - sp), p = rnd(-.2, .2), r = rnd(.95, 1.06); hit(kind, vol * (two ? rnd(.72, .9) : 1), when, r, p); if (two) hit(kind, vol * rnd(.88, 1), when + gap * rnd(.94, 1.06), r * rnd(.96, 1.02), p); }
  /* free fall: the speed downwards grows by exactly 6.25 every step; on a ramp it never does. The game itself speaks of riding for another quarter of a second */
  function falling(m) { var g = window.__g, V = g && g.vel, v = V ? V.y : NaN, d = (m.vy - v) / 6.25, k = Math.round(d); if (V) { m.vx = V.x; m.vy = v; m.vz = V.z; } if (d !== d) return false; if (d !== 0) m.fall = k > 0 && Math.abs(d - k) < .002; return m.fall; }
  /* a landing: how hard was the touch? As much as it changes the speed: little on a steep ramp taken well, a lot on flat ground. The speed changes up to two pictures after the touch, so wait for that.
     The wheels know it first (update sees them come down). The game reports it too (land), sometimes half a second later, when the rider begins to surf: then only a real blow is heard */
  function touch(m, x, y, z, air, late) { var t = ac.currentTime; m.wait = { x: x, y: y, z: z, n: 0, low: m.high < 10 && m.high > 0, air: air, least: late ? t - m.touch < .3 ? m.last + .3 : .3 : 0 }; m.heard = true; m.touch = t; }
  function settle(m, sp) {
    var q = m.wait, g = window.__g, V = g && g.vel, k = V && q.y === q.y ? Math.hypot(V.x - q.x, V.y - q.y, V.z - q.z) - 7 * q.n : NaN, t = ac.currentTime, K = m.cur.k; if (k === k && k < 60 && q.n++ < 3) return; m.wait = null;
    m.dv = k; k = k === k ? Math.pow(lim((k - 20) / 1500, 0, 1), .8) : lim(q.air - .2, 0, 1); if (k < q.least) return; m.last = k; m.lands++;
    if (q.low && k < .3) { both('seam', .20 + .10 * sp, t + .002, sp, true); return; } /* it only floated along just above the ramp */
    hit(k > .62 ? 'hard' : 'land', K.land + .40 * k, t + .002, rnd(.95, 1.04), rnd(-.1, .1)); m.press = .3 + .7 * k;
  }
  function begin(id, W, ctx, out) {
    stop(); ac = ctx; track(); joints(id, W); at = under = -1; var m = N = { id: id, W: W, out: out, src: [], more: [], set: {}, alive: 0, press: 0, on: 0, vy: NaN, fall: false, down: 0, up: false, fly: 0, high: 0, heard: true, touch: -1, calm: 0, wait: null, lands: 0, last: 0, air: -1, c: 0 };
    m.hit = function (big, s) { if (!m.knock || m.up) return; var K = m.cur.k, v = .30 + .70 * m.sp; if (big) both('beam', K.beam * v, m.t + s, m.sp, true); else both('seam', K.seam * v * (1 - .45 * m.sp), m.t + s, m.sp, true); };
    for (var g in BANK) if (grounds(W).indexOf(g) < 0 && g !== 'wood') delete BANK[g]; /* a phone has little memory: unpacked sounds of other worlds go */
    bank(ctx, W.ground).then(function () { if (N !== m) return; build(m); grounds(W).slice(1).forEach(function (g) { bank(ctx, g).catch(function (e) { console.warn('skate ' + g, e); }); }); }, function (e) { console.error('skate ' + id, e); if (N === m) window.Loco.stop(); /* no recordings: silence */ });
  }
  function update(st) {
    var m = N; if (!m || !m.ready) return; var W = m.W, t = ac.currentTime, dt = st.dt, sp = st.sp, go = lim((sp - .015) / .13, 0, 1), fall, g, vx = m.vx, vy = m.vy, vz = m.vz; if (m.wait) settle(m, sp); fall = falling(m);
    if (t >= m.alive) { m.alive = t + .1; g = m.mix.gain; g.cancelScheduledValues(t); to(g, LEVEL * (W.vol || 1), t, .03); to(g, 0, t + .35, .06); if (W.pics) joints(m.id, W); } /* if the game stops drawing (pause screen, another tab in front), the sound fades away by itself */
    /* do the wheels touch the ground? While riding they hop a hair's breadth all the time, that only makes them lighter; from a hand's breadth on it is flying */
    m.t = t; m.sp = sp; m.knock = m.on > .5 && go > .3; var pause = !!window.__freeze || st.air === m.air && (st.c < m.c || st.c < 1e-6), gap = pause ? -1 : window.Skate.wheels(dt, m.hit), on = 0; m.air = st.air; m.c = st.c; /* paused: the game stands still, or there is no contact and the time in the air does not grow. The camera may fly around the rider then */ m.down = fall ? m.down + dt : 0;
    if (leap) { leap = false; m.fly = m.high = 0; m.wait = null; m.heard = true; m.touch = t; m.calm = t + .25; } /* put somewhere else by the game: that is no landing */
    if (gap >= 0) {
      if (gap < 1e8) { m.up = gap > 10 || m.up && fall && gap > 3; on = m.up ? 0 : lim((11 - gap) / 7, 0, 1); if (W.pics) ground(m, TILE && under >= 0 && window.__skate && __skate.tiles === W.pics && W.on[TILE.array[under]] || W.ground); } else { m.up = st.air > .045 || fall && (m.up || m.down > .05); on = m.up ? 0 : Math.min(1, st.c * 1.5); if (W.pics) ground(m, W.ground); } /* no ramp below: flat ground, or nothing */
      if (m.up) { if (!m.fly || t - m.touch > .2) m.heard = false; m.fly += dt; m.high = Math.max(m.high, gap); }
      else {
        if (m.fly > .11 && !m.heard) { if (m.fly < .24) { m.heard = true; m.touch = t; both('seam', .16 + .12 * sp, t + .004, sp, true); } else { touch(m, vx, vy, vz, lim(.25 + m.fly * .7, 0, 1)); settle(m, sp); } }
        m.fly = m.high = 0;
      }
    }
    var x = lim((sp - .15) / .70, 0, 1) * 2, K = m.cur.k; x = Math.floor(x) + lim((x % 1 - .25) * 2, 0, 1); /* one stretch alone most of the time: two at once blur into a hiss */ m.press *= Math.exp(-dt * 5);
    if (K.air && m.up && gap >= 0) on = K.air; /* nothing touches the ground anyway */
    var v = on * go * (.38 + .62 * sp) * (1 + .45 * m.press) * K.roll, k = K.fade || (on < m.on ? .035 : .05), a = Math.max(0, Math.cos(Math.min(x, 1) * 1.5708)), c = x > 1 ? Math.sin((x - 1) * 1.5708) : 0, b = x < 1 ? Math.sin(x * 1.5708) : Math.cos((x - 1) * 1.5708), turn = K.carve * on * go * (.38 + .62 * sp) * Math.pow(lim(Math.abs(st.turn) * 1.7 - .08, 0, 1), 1.3), R = W.rate || 1; m.on = on;
    for (g in m.set) { var S = m.set[g], y = S === m.cur ? 1 : 0; to(S.slow.g, y * v * a, t, k); to(S.mid.g, y * v * b, t, k); to(S.fast.g, y * v * c, t, k); to(S.carve.g, y * turn, t, .08); if (y) { to(S.slow.r, K.still ? R : R * (.86 + .85 * sp), t, .12); to(S.mid.r, K.still ? R : R * (.80 + .40 * sp), t, .12); to(S.fast.r, K.still ? R : R * (.84 + .18 * sp), t, .12); to(S.carve.r, .85 + .25 * sp, t, .15); } }
    /* wheels in the air: they slow down little by little */
    if (m.spin) to(m.spin.g, m.up && gap >= 0 ? K.spin * (.25 + .75 * sp) * Math.exp(-m.fly * .55) : 0, t, m.up ? .07 : .03), to(m.spin.r, lim(.75 + .45 * sp - m.fly * .07, .5, 1.2), t, .1);
  }
  function land(st, impact) { var m = N; if (!m || !m.ready || m.wait || ac.currentTime < m.calm) return; touch(m, m.vx, m.vy, m.vz, impact, m.heard || !m.fly); settle(m, st.sp); }
  function stop() { var m = N; N = null; if (!m) return; m.src.forEach(function (s) { try { s.stop(ac.currentTime + .85); } catch (e) { } }); setTimeout(function () { try { m.mix && m.mix.disconnect(); m.more.forEach(function (n) { n.disconnect(); }); } catch (e) { } }, 950); }

  window.Skate = { worlds: WORLDS, maps: MAPS, kit: KIT, wheels: wheels, state: function () { return N; }, ready: function () { return !!(N && N.ready); }, all: function () { return !!(N && N.ready) && grounds(N.W).every(function (g) { return BANK[g]; }); }, joints: function () { return B; } };
  /* another map under the same world: the ramps lie somewhere else now */
  addEventListener('skysurf:map', function () { Q = null; built = ''; at = under = -1; if (N) { track(); joints(N.id, N.W); } });
  var L = window.Loco = window.Loco || {}, ALL = {}, id; L.skate = {}; for (id in WORLDS) ALL[id] = WORLDS[id]; for (id in MAPS) ALL['map:' + id] = MAPS[id];
  Object.keys(ALL).forEach(function (id) {
    var W = ALL[id]; L.skate[id] = {
      cam: { bob: .35, roll: .6, shake: 0 }, /* a board glides: the head hardly bobs */
      want: function () { grounds(W).forEach(function (g) { file(g).catch(function () { }); }); }, /* the world was chosen: fetch the sounds, although nothing may play before the first click */
      start: function (ctx, out) { begin(id, W, ctx, out); }, update: update, land: land, stop: stop
    };
  });
})();
