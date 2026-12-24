/* RANDOM TRACK preview: pick length + difficulty, see the generated track in 3D (drag to spin), re-roll until you like it, then play.
   Opens instead of loading the map when the RANDOM TRACK card is tapped. Load after game.js. */
(function () {
  if (!window.RandomTrack) return;
  var LS = localStorage, gen = RandomTrack.generate;
  var opt = { len: RandomTrack.len || 'medium', diff: RandomTrack.diff || 'hard', seed: RandomTrack.seed };
  var root, cv, ctx, info, model = null, yaw = .7, pitch = .62, dragging = false, lx = 0, ly = 0, spin = true, raf = 0, mode = 'map';

  var LABEL = { short: 'Short', medium: 'Medium', long: 'Long', easy: 'Easy', hard: 'Hard', expert: 'Expert' };

  function newSeed() { return Date.now().toString(36).slice(-5) + Math.floor(Math.random() * 46655).toString(36); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  var css = document.createElement('style');
  css.textContent = [
    '#rtp{position:fixed;inset:0;z-index:160;display:none;align-items:center;justify-content:center;background:rgba(4,6,14,.78);backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);padding:max(10px,var(--sat,0px)) max(12px,var(--sar,0px)) max(10px,env(safe-area-inset-bottom)) max(12px,var(--sal,0px))}',
    '#rtp.on{display:flex}',
    '#rtp .rt-card{width:min(980px,100%);height:min(640px,100%);display:grid;grid-template-columns:1fr 270px;gap:14px;padding:14px;border-radius:22px;background:linear-gradient(180deg,rgba(30,36,58,.97),rgba(12,15,28,.98));border:1px solid rgba(255,255,255,.16);box-shadow:0 24px 70px rgba(0,0,0,.55);color:#eef3ff;font:14px/1.35 system-ui,-apple-system,sans-serif}',
    '#rtp .rt-view{position:relative;border-radius:16px;overflow:hidden;background:radial-gradient(120% 100% at 50% 0%,#24305e,#0b1022 70%);min-height:0;touch-action:none;cursor:grab}',
    '#rtp canvas{position:absolute;inset:0;width:100%;height:100%}',
    '#rtp .rt-hint{position:absolute;left:50%;transform:translateX(-50%);top:20px;white-space:nowrap;font:700 10px system-ui;letter-spacing:.14em;color:rgba(238,243,255,.5);text-transform:uppercase;pointer-events:none}',
    '#rtp .rt-side{display:flex;flex-direction:column;gap:10px;min-height:0}',
    '#rtp h2{margin:0;font:900 italic 24px/1 system-ui;letter-spacing:.02em}',
    '#rtp .rt-sub{font:700 10px system-ui;letter-spacing:.16em;color:rgba(238,243,255,.55);text-transform:uppercase}',
    '#rtp .rt-seg{display:flex;gap:4px;padding:3px;border-radius:12px;background:rgba(255,255,255,.06)}',
    '#rtp .rt-seg button{flex:1;min-height:36px;border:0;border-radius:9px;background:none;color:rgba(238,243,255,.75);font:800 11px system-ui;letter-spacing:.04em}',
    '#rtp .rt-seg button.on{background:linear-gradient(180deg,#7defff,#2fc6e8);color:#062430}',
    '#rtp .rt-stats{display:grid;grid-template-columns:1fr 1fr;gap:6px}',
    '#rtp .rt-stats div{padding:7px 9px;border-radius:10px;background:rgba(255,255,255,.05);font:800 15px system-ui}',
    '#rtp .rt-stats small{display:block;font:700 9px system-ui;letter-spacing:.14em;color:rgba(238,243,255,.5);text-transform:uppercase}',
    '#rtp .rt-mods{flex:1;min-height:0;overflow:auto;font-size:12px;color:rgba(238,243,255,.75);display:flex;flex-wrap:wrap;gap:4px;align-content:flex-start}',
    '#rtp .rt-mods span{padding:3px 8px;border-radius:999px;background:rgba(255,255,255,.07)}',
    '#rtp .rt-btns{display:flex;gap:8px}',
    '#rtp .rt-reroll{flex:1;min-height:48px;border-radius:14px;border:1px solid rgba(94,231,255,.5);background:rgba(94,231,255,.1);color:#bff6ff;font:900 15px system-ui;letter-spacing:.06em}',
    '#rtp .rt-play{flex:1.3;min-height:48px;border:0;border-radius:14px;background:linear-gradient(180deg,#ffe27a,#f5c23a);color:#1b1400;font:900 italic 18px system-ui;letter-spacing:.04em}',
    '#rtp .rt-mode{position:absolute;top:10px;left:10px;display:flex;gap:3px;padding:3px;border-radius:11px;background:rgba(10,14,28,.65);border:1px solid rgba(255,255,255,.15)}#rtp .rt-mode button{min-height:30px;padding:0 12px;border:0;border-radius:8px;background:none;color:#cfe;font:800 11px system-ui;letter-spacing:.08em}#rtp .rt-mode button.on{background:#5ee7ff;color:#062430}',
    '#rtp .rt-x{position:absolute;top:10px;right:10px;width:38px;height:38px;border-radius:12px;border:1px solid rgba(255,255,255,.2);background:rgba(10,14,28,.6);color:#fff;font-size:20px}',
    '@media (max-height:520px),(max-width:760px){#rtp .rt-card{grid-template-columns:1fr 230px;gap:10px;padding:10px}#rtp h2{font-size:18px}#rtp .rt-mods{display:none}#rtp .rt-seg button{min-height:32px}#rtp .rt-reroll,#rtp .rt-play{min-height:42px}}',
    /* a phone held upright: the track on top over the whole width, the choices below (side by side, 3D ended up under the ×) */
    '@media (orientation:portrait) and (max-width:760px){#rtp .rt-card{grid-template-columns:minmax(0,1fr);grid-template-rows:minmax(0,1fr) auto}}',
    '@media (max-width:760px){#rtp .rt-hint{left:122px;right:54px;transform:none;text-align:center;font-size:9px;letter-spacing:.03em}}'
  ].join('\n');
  document.head.appendChild(css);

  function seg(k, opts) { return '<div class="rt-seg" data-k="' + k + '">' + opts.map(function (o) { return '<button type="button" data-v="' + o[0] + '"' + (opt[k] === o[0] ? ' class="on"' : '') + '>' + o[1] + '</button>'; }).join('') + '</div>'; }
  function ensure() {
    if (root) return;
    root = document.createElement('div'); root.id = 'rtp';
    ['click', 'pointerdown', 'mousedown', 'touchstart', 'keydown', 'wheel'].forEach(function (t) { root.addEventListener(t, function (e) { e.stopPropagation(); }, { passive: true }); });
    root.innerHTML = '<div class="rt-card"><div class="rt-view"><canvas></canvas><div class="rt-hint">top view · colour = height</div><div class="rt-mode"><button type="button" data-m="map" class="on">MAP</button><button type="button" data-m="3d">3D</button></div><button class="rt-x" type="button" data-close>×</button></div>' +
      '<div class="rt-side"><div><h2>RANDOM TRACK</h2><div class="rt-sub" data-seedl></div></div>' +
      '<div class="rt-sub">Length</div><div data-len></div><div class="rt-sub">Difficulty</div><div data-diff></div>' +
      '<div class="rt-stats" data-stats></div><div class="rt-mods" data-mods></div>' +
      '<div class="rt-btns"><button class="rt-reroll" type="button" data-roll>⟳ RE-ROLL</button><button class="rt-play" type="button" data-play>PLAY</button></div></div></div>';
    document.body.appendChild(root);
    cv = root.querySelector('canvas'); ctx = cv.getContext('2d');
    var view = root.querySelector('.rt-view');
    view.addEventListener('pointerdown', function (e) { if (e.target.closest('button')) return; /* MAP, 3D and × lie inside the view: holding on to the mouse here would swallow their click */ dragging = true; spin = false; lx = e.clientX; ly = e.clientY; try { view.setPointerCapture(e.pointerId); } catch (_) {} });
    view.addEventListener('pointermove', function (e) { if (!dragging) return; yaw += (e.clientX - lx) * .008; pitch = Math.max(.15, Math.min(1.45, pitch + (e.clientY - ly) * .006)); lx = e.clientX; ly = e.clientY; });
    view.addEventListener('pointerup', function () { dragging = false; });
    view.addEventListener('pointercancel', function () { dragging = false; });
    root.querySelectorAll('[data-m]').forEach(function (b) { b.onclick = function () { mode = b.dataset.m; root.querySelectorAll('[data-m]').forEach(function (x) { x.classList.toggle('on', x === b); }); root.querySelector('.rt-hint').textContent = mode === 'map' ? 'top view · colour = height' : 'drag to spin'; }; });
    root.querySelector('[data-close]').onclick = close;
    root.querySelector('[data-roll]').onclick = function () { opt.seed = newSeed(); build(); };
    root.querySelector('[data-play]').onclick = play;
  }
  function renderControls() {
    root.querySelector('[data-len]').innerHTML = seg('len', [['short', 'Short'], ['medium', 'Medium'], ['long', 'Long']]);
    root.querySelector('[data-diff]').innerHTML = seg('diff', [['easy', 'Easy'], ['medium', 'Medium'], ['hard', 'Hard'], ['expert', 'Expert']]);
    root.querySelectorAll('.rt-seg').forEach(function (sg) { sg.querySelectorAll('button').forEach(function (b) { b.onclick = function () { opt[sg.dataset.k] = b.dataset.v; build(); }; }); });
  }

  /* ---------- geometry ---------- */
  function build() {
    renderControls();
    var m = gen(opt.seed, opt.len, opt.diff), I = m.info, path = m.makePath({ N: m.N, FINISH0: I.FIN });
    var quads = [], pal = m.pal, cosA, sinA;
    function P(i, lat, up) { var q = path[i]; return [q.p[0] + q.r[0] * lat, q.p[1] + up, q.p[2] + q.r[2] * lat]; }
    I.pieces.forEach(function (pc, k) {
      var w = pc.o && pc.o.w || m.W, ang = (pc.o && pc.o.ang || m.ang) * Math.PI / 180, gap = (pc.o && pc.o.g || 0) / 2;
      cosA = Math.cos(ang); sinA = Math.sin(ang);
      var col = pal[k % pal.length], sides = pc.s === 0 ? [-1, 1] : [pc.s];
      sides.forEach(function (s) {
        for (var i = pc.a; i < Math.min(pc.b, path.length - 1); i++) {
          var EX = 3.2, in0 = s * (gap + 60) * EX, out = s * (gap + 60 + w * cosA) * EX, h = w * sinA * EX;
          quads.push({ v: [P(i, in0, 0), P(i + 1, in0, 0), P(i + 1, out, h), P(i, out, h)], c: col, s: s });
        }
      });
    });
    var cps = I.cps.map(function (c) { return c.i; }), fin = I.FIN;
    var gaps = (I.gaps || []).map(function (g) { return g.a != null ? g : { a: g[0], b: g[1] }; });
    /* normalise to unit size */
    var mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
    path.forEach(function (q) { for (var a = 0; a < 3; a++) { mn[a] = Math.min(mn[a], q.p[a]); mx[a] = Math.max(mx[a], q.p[a]); } });
    var c = [(mn[0] + mx[0]) / 2, (mn[1] + mx[1]) / 2, (mn[2] + mx[2]) / 2], sc = 1 / Math.max(mx[0] - mn[0], mx[2] - mn[2], (mx[1] - mn[1]) * 1.2, 1);
    model = { gaps: gaps, mods: I.modules, quads: quads, path: path, c: c, sc: sc, cps: cps, fin: fin, start: 3 };
    /* side panel */
    var drop = Math.round((path[0].p[1] - path[fin].p[1]) / 100), len = Math.round(fin * 170 / 100);
    var estS = Math.round(fin * 170 / 2600);
    root.querySelector('[data-seedl]').textContent = 'seed ' + opt.seed;
    root.querySelector('[data-stats]').innerHTML = '<div><small>Length</small>' + len + ' m</div><div><small>Est. time</small>~' + Math.floor(estS / 60) + ':' + ('0' + estS % 60).slice(-2) + '</div><div><small>Checkpoints</small>' + cps.length + '</div><div><small>Drop</small>' + drop + ' m</div>';
    root.querySelector('[data-mods]').innerHTML = I.modules.map(function (md) { return '<span>' + esc(md.name) + '</span>'; }).join('');
  }

  /* ---------- render ---------- */
  function frame() {
    raf = requestAnimationFrame(frame);
    if (!model || !root.classList.contains('on')) return;
    var dpr = Math.min(2, devicePixelRatio || 1), W = cv.clientWidth, H = cv.clientHeight;
    if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.clearRect(0, 0, W, H);
    if (mode === 'map') { drawMap(W, H); return; }
    if (spin) yaw += .0035;
    var cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch), M = model;
    function raw(v) {
      var x = (v[0] - M.c[0]) * M.sc, y = (v[1] - M.c[1]) * M.sc * 2.2, z = (v[2] - M.c[2]) * M.sc;
      var x1 = x * cy - z * sy, z1 = x * sy + z * cy;
      return [x1, y * cp - z1 * sp, y * sp + z1 * cp];
    }
    /* fit the whole track to the view every frame (orthographic), below the buttons at the top */
    var bx0 = 1e9, bx1 = -1e9, by0 = 1e9, by1 = -1e9;
    for (var i = 0; i < M.path.length * 2; i += 3) { var q0 = M.path[i >> 1].p, r0 = raw(i & 1 ? [q0[0], q0[1] + 3500, q0[2]] : q0); /* the line and the tips of the flags */ if (r0[0] < bx0) bx0 = r0[0]; if (r0[0] > bx1) bx1 = r0[0]; if (r0[1] < by0) by0 = r0[1]; if (r0[1] > by1) by1 = r0[1]; }
    var fit = Math.min((W - 90) / Math.max(1e-6, bx1 - bx0), (H - 126) / Math.max(1e-6, by1 - by0)), mx = (bx0 + bx1) / 2, my = (by0 + by1) / 2;
    function pr(v) { var r1 = raw(v); return [W / 2 + (r1[0] - mx) * fit, H / 2 + 18 - (r1[1] - my) * fit, r1[2]]; }
    var list = M.quads.map(function (q) { var p = q.v.map(pr); return { p: p, z: (p[0][2] + p[1][2] + p[2][2] + p[3][2]) / 4, c: q.c, s: q.s }; });
    list.sort(function (a, b) { return b.z - a.z; });
    list.forEach(function (o) {
      var r = (o.c >> 16) & 255, g = (o.c >> 8) & 255, b = o.c & 255, sh = o.s < 0 ? 1 : .72;
      ctx.fillStyle = 'rgb(' + Math.round(r * sh) + ',' + Math.round(g * sh) + ',' + Math.round(b * sh) + ')';
      ctx.beginPath(); ctx.moveTo(o.p[0][0], o.p[0][1]); for (var j = 1; j < 4; j++) ctx.lineTo(o.p[j][0], o.p[j][1]); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,.18)'; ctx.lineWidth = .6; ctx.stroke();
    });
    /* racing line */
    ctx.beginPath(); M.path.forEach(function (q, i) { if (i > M.fin) return; var p = pr([q.p[0], q.p[1] + 700, q.p[2]]); if (i) ctx.lineTo(p[0], p[1]); else ctx.moveTo(p[0], p[1]); });
    ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 1.6; ctx.setLineDash([5, 5]); ctx.stroke(); ctx.setLineDash([]);
    function flag(i, col, label) {
      var q = M.path[Math.min(i, M.path.length - 1)], a = pr([q.p[0], q.p[1], q.p[2]]), b = pr([q.p[0], q.p[1] + 3500, q.p[2]]);
      ctx.strokeStyle = col; ctx.lineWidth = 2.5; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke();
      ctx.fillStyle = col; ctx.beginPath(); ctx.arc(b[0], b[1], label ? 6 : 3.5, 0, 7); ctx.fill();
      if (label) { ctx.font = '800 11px system-ui'; ctx.fillStyle = '#fff'; ctx.fillText(label, b[0] + 8, b[1] + 4); }
    }
    M.cps.forEach(function (i) { flag(i, '#5ee7ff'); });
    flag(M.start, '#8dff7a', 'START'); flag(M.fin, '#ffd45e', 'FINISH');
  }

  /* ---------- top view: thick ribbon coloured by height, numbered checkpoints, gaps, elevation profile ---------- */
  function drawMap(W, H) {
    var M = model, P = M.path, fin = M.fin, prof = Math.min(70, H * .2), top = 72, bot = H - prof - 18;
    var x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, y0 = 1e9, y1 = -1e9, i;
    for (i = 0; i <= fin; i++) { var q = P[i].p; x0 = Math.min(x0, q[0]); x1 = Math.max(x1, q[0]); z0 = Math.min(z0, q[2]); z1 = Math.max(z1, q[2]); y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }
    /* rotate so the track's long axis is horizontal */
    var rot = (x1 - x0) >= (z1 - z0) ? 0 : 1;
    function T(q) { return rot ? [q[2], -q[0]] : [q[0], q[2]]; }
    var a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9;
    for (i = 0; i <= fin; i++) { var t = T(P[i].p); a0 = Math.min(a0, t[0]); a1 = Math.max(a1, t[0]); b0 = Math.min(b0, t[1]); b1 = Math.max(b1, t[1]); }
    var f = Math.min((W - 60) / Math.max(1, a1 - a0), (bot - top) / Math.max(1, b1 - b0)), ox = W / 2 - (a0 + a1) / 2 * f, oy = (top + bot) / 2 - (b0 + b1) / 2 * f;
    function S(q) { var t = T(q); return [ox + t[0] * f, oy + t[1] * f]; }
    function hc(y, a) { var k = (y1 - y) / Math.max(1, y1 - y0), h = 190 - k * 170; return 'hsla(' + h + ',90%,' + (60 - k * 10) + '%,' + (a || 1) + ')'; }
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    /* shadow + outline */
    ctx.beginPath(); for (i = 0; i <= fin; i++) { var s0 = S(P[i].p); if (i) ctx.lineTo(s0[0], s0[1] + 4); else ctx.moveTo(s0[0], s0[1] + 4); }
    ctx.strokeStyle = 'rgba(0,0,0,.45)'; ctx.lineWidth = 15; ctx.stroke();
    ctx.beginPath(); for (i = 0; i <= fin; i++) { s0 = S(P[i].p); if (i) ctx.lineTo(s0[0], s0[1]); else ctx.moveTo(s0[0], s0[1]); }
    ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 13; ctx.stroke();
    /* coloured road */
    var gapAt = {}; M.gaps.forEach(function (g) { for (var k = g.a; k < g.b; k++) gapAt[k] = 1; });
    for (i = 0; i < fin; i++) {
      var p0 = S(P[i].p), p1 = S(P[i + 1].p);
      ctx.beginPath(); ctx.moveTo(p0[0], p0[1]); ctx.lineTo(p1[0], p1[1]);
      ctx.strokeStyle = gapAt[i] ? '#ff4d6d' : hc(P[i].p[1]); ctx.lineWidth = gapAt[i] ? 6 : 9; ctx.stroke();
    }
    /* direction chevrons */
    ctx.fillStyle = 'rgba(10,14,28,.75)';
    for (i = 20; i < fin - 10; i += 45) { var c0 = S(P[i].p), c1 = S(P[i + 3].p), an = Math.atan2(c1[1] - c0[1], c1[0] - c0[0]); ctx.save(); ctx.translate(c0[0], c0[1]); ctx.rotate(an); ctx.beginPath(); ctx.moveTo(4, 0); ctx.lineTo(-3, -3.5); ctx.lineTo(-3, 3.5); ctx.closePath(); ctx.fill(); ctx.restore(); }
    /* hairpin / gap labels */
    ctx.font = '800 10px system-ui'; ctx.textAlign = 'center';
    M.mods.forEach(function (md) { if (!/hairpin|gap/.test(md.name)) return; var mid = Math.min(fin, Math.round((md.a + md.b) / 2)), sp = S(P[mid].p); ctx.fillStyle = 'rgba(10,14,28,.8)'; var lab = /gap/.test(md.name) ? 'GAP' : 'HAIRPIN', w = ctx.measureText(lab).width + 10; ctx.fillRect(sp[0] - w / 2, sp[1] - 26, w, 15); ctx.fillStyle = /gap/.test(md.name) ? '#ff8da1' : '#ffd45e'; ctx.fillText(lab, sp[0], sp[1] - 15); });
    /* checkpoints */
    M.cps.forEach(function (ci, n) { var cpp = S(P[ci].p); ctx.fillStyle = '#0b1022'; ctx.beginPath(); ctx.arc(cpp[0], cpp[1], 9, 0, 7); ctx.fill(); ctx.strokeStyle = '#5ee7ff'; ctx.lineWidth = 2; ctx.stroke(); ctx.fillStyle = '#5ee7ff'; ctx.font = '900 10px system-ui'; ctx.fillText(n + 1, cpp[0], cpp[1] + 3.5); });
    function pin(ix, col, lab) { var pp = S(P[ix].p); ctx.fillStyle = col; ctx.beginPath(); ctx.arc(pp[0], pp[1], 11, 0, 7); ctx.fill(); ctx.fillStyle = '#0b1022'; ctx.font = '900 9px system-ui'; ctx.fillText(lab, pp[0], pp[1] + 3); }
    pin(M.start, '#8dff7a', 'GO'); pin(fin, '#ffd45e', 'FIN');
    ctx.textAlign = 'left';
    /* elevation profile */
    var py0 = H - prof - 8, px0 = 20, pw = W - 40;
    ctx.fillStyle = 'rgba(255,255,255,.05)'; ctx.fillRect(px0, py0, pw, prof);
    ctx.beginPath(); ctx.moveTo(px0, py0 + prof);
    for (i = 0; i <= fin; i += 2) { var ex = px0 + i / fin * pw, ey = py0 + 6 + (y1 - P[i].p[1]) / Math.max(1, y1 - y0) * (prof - 12); ctx.lineTo(ex, ey); }
    ctx.lineTo(px0 + pw, py0 + prof); ctx.closePath();
    var gr = ctx.createLinearGradient(0, py0, 0, py0 + prof); gr.addColorStop(0, 'rgba(94,231,255,.55)'); gr.addColorStop(1, 'rgba(255,90,160,.15)'); ctx.fillStyle = gr; ctx.fill();
    M.cps.forEach(function (ci) { var cx = px0 + ci / fin * pw; ctx.fillStyle = 'rgba(94,231,255,.7)'; ctx.fillRect(cx - .5, py0, 1, prof); });
    ctx.fillStyle = 'rgba(238,243,255,.55)'; ctx.font = '700 9px system-ui'; ctx.fillText('ELEVATION', px0 + 6, py0 + 12);
  }

  /* ---------- open / play ---------- */
  function open() {
    ensure(); spin = true; root.classList.add('on'); build();
    if (!raf) raf = requestAnimationFrame(frame);
  }
  function close() { if (root) root.classList.remove('on'); }
  function play() { /* the track is laid behind the loading screen, then the ride starts (or the players are chosen, when you take turns) */
    try { LS.setItem('skysurf_seed', opt.seed); LS.setItem('skysurf_len', opt.len); LS.setItem('skysurf_diff', opt.diff); } catch (e) {}
    window.__changeMap('random', { cover: true, title: 'RANDOM TRACK', sub: LABEL[opt.len] + ' · ' + LABEL[opt.diff] }).then(function () { var go = document.getElementById('go'); if (go) go.click(); });
    close();
  }
  window.RandomPreview = { open: open, close: close };

  /* intercept taps on the RANDOM TRACK card (desktop list and phone menu share #maps .map) */
  document.addEventListener('click', function (e) {
    var card = e.target.closest && e.target.closest('#maps .map, #maps > *');
    if (!card || !/RANDOM TRACK/i.test(card.textContent || '')) return;
    e.stopPropagation(); e.stopImmediatePropagation(); e.preventDefault(); open();
  }, true);
})();
