(function () {
  'use strict';
  var T = THREE;
  var PI = Math.PI;

  /* ------------------------------------------------------------ helpers */
  function call(ctx, name) {
    var a = Array.prototype.slice.call(arguments, 2);
    try { if (ctx && typeof ctx[name] === 'function') return ctx[name].apply(ctx, a); } catch (e) {}
  }
  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function cv(w, h) {
    try {
      var c = document.createElement('canvas'); c.width = w; c.height = h;
      var g = c.getContext('2d'); return { c: c, g: g, w: w, h: h };
    } catch (e) { return null; }
  }
  function fill(o, col) { o.g.fillStyle = col; o.g.fillRect(0, 0, o.w, o.h); }
  function setProp(o, k, v) { try { if (o) o[k] = v; } catch (e) {} }
  function setHex(o, h) { try { if (o && o.color) o.color.setHex(h); } catch (e) {} }
  function tex(o, rx, ry) {
    var t = new T.Texture(o.c || o);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    if (rx) t.repeat.set(rx, ry || rx);
    if (T.SRGBColorSpace) t.colorSpace = T.SRGBColorSpace;
    t.anisotropy = 4;
    t.needsUpdate = true;
    return t;
  }
  function speck(o, n, rnd, lo, hi, alpha, size) {
    var g = o.g, w = o.w, h = o.h;
    for (var i = 0; i < n; i++) {
      var v = (lo + rnd() * (hi - lo)) | 0, x = rnd() * w, y = rnd() * h, s = 1 + rnd() * size;
      g.fillStyle = 'rgba(' + v + ',' + v + ',' + v + ',' + alpha + ')';
      g.fillRect(x, y, s, s);
      if (x + s > w) g.fillRect(x - w, y, s, s);
      if (y + s > h) g.fillRect(x, y - h, s, s);
      if (x + s > w && y + s > h) g.fillRect(x - w, y - h, s, s);
    }
  }
  function normalFrom(src, k) {
    var w = src.w, h = src.h, o = cv(w, h);
    if (!o) return src;
    try {
      var d = src.g.getImageData(0, 0, w, h).data, out = o.g.createImageData(w, h), od = out.data;
      for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
        var l = d[(y * w + (x + w - 1) % w) * 4], r = d[(y * w + (x + 1) % w) * 4];
        var u = d[(((y + h - 1) % h) * w + x) * 4], dn = d[(((y + 1) % h) * w + x) * 4];
        var nx = (l - r) / 255 * k, ny = (u - dn) / 255 * k, il = 1 / Math.sqrt(nx * nx + ny * ny + 1), i = (y * w + x) * 4;
        od[i] = (nx * il * 0.5 + 0.5) * 255; od[i + 1] = (ny * il * 0.5 + 0.5) * 255; od[i + 2] = (il * 0.5 + 0.5) * 255; od[i + 3] = 255;
      }
      o.g.putImageData(out, 0, 0);
    } catch (e) {}
    return o;
  }
  function pAt(ctx, i, off, dy) {
    var n = ctx.path[i];
    return [n.p[0] + n.r[0] * off, n.p[1] + n.r[1] * off + (dy || 0), n.p[2] + n.r[2] * off];
  }
  function mergeGeos(parts) {
    var P = [], N = [], U = [], C = [];
    parts.forEach(function (p) {
      var g = p.g.index ? p.g.toNonIndexed() : p.g.clone();
      g.applyMatrix4(p.m || new T.Matrix4());
      var pa = g.attributes.position.array, na = g.attributes.normal.array, ua = g.attributes.uv ? g.attributes.uv.array : null;
      var col = new T.Color(p.c === undefined ? 0xffffff : p.c);
      for (var i = 0; i < pa.length / 3; i++) {
        P.push(pa[i * 3], pa[i * 3 + 1], pa[i * 3 + 2]); N.push(na[i * 3], na[i * 3 + 1], na[i * 3 + 2]);
        U.push(ua ? ua[i * 2] : 0, ua ? ua[i * 2 + 1] : 0); C.push(col.r, col.g, col.b);
      }
      g.dispose();
    });
    var o = new T.BufferGeometry();
    o.setAttribute('position', new T.Float32BufferAttribute(P, 3));
    o.setAttribute('normal', new T.Float32BufferAttribute(N, 3));
    o.setAttribute('uv', new T.Float32BufferAttribute(U, 2));
    o.setAttribute('color', new T.Float32BufferAttribute(C, 3));
    return o;
  }
  function M4(x, y, z, sx, sy, sz, rx, ry, rz) {
    var m = new T.Matrix4();
    m.compose(new T.Vector3(x || 0, y || 0, z || 0), new T.Quaternion().setFromEuler(new T.Euler(rx || 0, ry || 0, rz || 0)), new T.Vector3(sx || 1, sy || 1, sz || 1));
    return m;
  }
  function triCount(g) { return g.index ? g.index.count / 3 : g.attributes.position.count / 3; }
  function hash(n) { var s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); }

  /* ------------------------------------------------------------ textures */
  function rampTextures() {
    var W = 256, H = 512, col = cv(W, H), ht = cv(W, H), ro = cv(W, H), em = cv(W, H), rnd = prng(2024);
    if (!col || !ht || !ro || !em) return null;
    var g = col.g, x, y, i;
    // base: dark wet gunmetal with blue cast
    var gr = g.createLinearGradient(0, 0, W, 0);
    gr.addColorStop(0, '#141b2a'); gr.addColorStop(0.5, '#1d2738'); gr.addColorStop(1, '#161e2d');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    fill(ht, '#808080'); fill(ro, '#6a6a6a'); fill(em, '#000');
    // brushed streaks (vertical, wrap seamlessly in v)
    for (i = 0; i < 520; i++) {
      x = rnd() * W; var v = 18 + rnd() * 40 | 0, a = 0.05 + rnd() * 0.12;
      g.fillStyle = 'rgba(' + v + ',' + (v + 8) + ',' + (v + 22) + ',' + a + ')'; g.fillRect(x, 0, 0.6 + rnd() * 1.6, H);
      ht.g.fillStyle = 'rgba(' + (v * 3) + ',' + (v * 3) + ',' + (v * 3) + ',0.08)'; ht.g.fillRect(x, 0, 1, H);
      ro.g.fillStyle = 'rgba(40,40,40,0.1)'; ro.g.fillRect(x, 0, 1.2, H);
    }
    speck(col, 2500, rnd, 20, 70, 0.22, 2.2);
    speck(ht, 2500, rnd, 60, 200, 0.4, 2);
    // panels: seams every 128px (wrapping), centre seam
    function seamH(yy, lw) {
      [yy, yy + H, yy - H].forEach(function (y0) {
        g.fillStyle = 'rgba(2,4,8,0.9)'; g.fillRect(0, y0 - lw / 2, W, lw);
        g.fillStyle = 'rgba(120,150,200,0.18)'; g.fillRect(0, y0 + lw / 2, W, 1);
        ht.g.fillStyle = '#202020'; ht.g.fillRect(0, y0 - lw / 2, W, lw);
        ht.g.fillStyle = '#d8d8d8'; ht.g.fillRect(0, y0 + lw / 2, W, 1.5);
        ro.g.fillStyle = '#c0c0c0'; ro.g.fillRect(0, y0 - lw / 2, W, lw);
        em.g.fillStyle = 'rgba(70,150,255,0.9)'; em.g.fillRect(0, y0 - 0.8, W, 1.6);
        em.g.fillStyle = 'rgba(30,70,160,0.35)'; em.g.fillRect(0, y0 - 3.5, W, 7);
      });
    }
    for (y = 0; y < H; y += 128) seamH(y, 5);
    [0, 128, 256].forEach(function (xx) {
      var lw = xx === 128 ? 4 : 3;
      g.fillStyle = 'rgba(2,4,8,0.9)'; g.fillRect(xx - lw / 2, 0, lw, H);
      ht.g.fillStyle = '#202020'; ht.g.fillRect(xx - lw / 2, 0, lw, H);
      if (xx === 0) { g.fillRect(W - 2, 0, 2, H); ht.g.fillRect(W - 2, 0, 2, H); }
      if (xx === 128) { em.g.fillStyle = 'rgba(90,170,255,0.8)'; em.g.fillRect(xx - 0.7, 0, 1.4, H); em.g.fillStyle = 'rgba(30,70,160,0.3)'; em.g.fillRect(xx - 4, 0, 8, H); }
    });
    // rivets and bevelled panel corners
    for (y = 0; y < H; y += 128) for (x = 14; x < W; x += 28) {
      [14, 114].forEach(function (oy) {
        var yy = y + oy;
        g.fillStyle = 'rgba(70,90,130,0.75)'; g.beginPath(); g.arc(x, yy, 2.4, 0, PI * 2); g.fill();
        g.fillStyle = 'rgba(0,0,0,0.5)'; g.beginPath(); g.arc(x + 1, yy + 1, 1.5, 0, PI * 2); g.fill();
        ht.g.fillStyle = '#e8e8e8'; ht.g.beginPath(); ht.g.arc(x, yy, 2.6, 0, PI * 2); ht.g.fill();
      });
    }
    // weathering: scorch marks and lightning-burn blotches
    for (i = 0; i < 26; i++) {
      var bx = rnd() * W, by = rnd() * H, br = 12 + rnd() * 34;
      var rg = g.createRadialGradient(bx, by, 0, bx, by, br);
      rg.addColorStop(0, 'rgba(2,3,6,0.55)'); rg.addColorStop(1, 'rgba(2,3,6,0)');
      g.fillStyle = rg; g.fillRect(bx - br, by - br, br * 2, br * 2);
      if (bx < br) g.fillRect(bx - br + W, by - br, br * 2, br * 2);
      if (by < br) g.fillRect(bx - br, by - br + H, br * 2, br * 2);
    }
    // glossy water-run streaks
    for (i = 0; i < 60; i++) {
      x = rnd() * W; var y0 = rnd() * H, len = 40 + rnd() * 160;
      ro.g.fillStyle = 'rgba(8,8,8,0.55)'; ro.g.fillRect(x, y0, 1.5 + rnd() * 2, len);
      g.fillStyle = 'rgba(70,100,150,0.12)'; g.fillRect(x, y0, 1.2, len);
    }
    // electric blue fracture veins (emissive)
    for (i = 0; i < 10; i++) {
      var vx = rnd() * W, vy = rnd() * H;
      em.g.strokeStyle = 'rgba(120,200,255,0.9)'; em.g.lineWidth = 1.1; em.g.beginPath(); em.g.moveTo(vx, vy);
      for (var s = 0; s < 9; s++) { vx += (rnd() - 0.5) * 26; vy += 6 + rnd() * 14; em.g.lineTo(vx, vy); }
      em.g.stroke();
      ht.g.strokeStyle = '#101010'; ht.g.lineWidth = 1.4; ht.g.stroke();
    }
    return { col: col, nor: normalFrom(ht, 3.2), ro: ro, em: em };
  }

  // cumulonimbus tower silhouette: grey = lighting, alpha = density
  function towerTexture(seed) {
    var W = 512, H = 1024, o = cv(W, H), rnd = prng(seed);
    if (!o) return null;
    var g = o.g, i;
    function hw(t) { // half-width along height (0 bottom .. 1 top)
      var base = 120 + 70 * Math.pow(t, 1.4);
      var anvil = Math.exp(-Math.pow((t - 0.86) / 0.08, 2)) * 120;
      return base + anvil - (t > 0.95 ? (t - 0.95) * 1600 : 0);
    }
    for (i = 0; i < 1400; i++) {
      var t = Math.pow(rnd(), 0.9) * 0.98, y = H - t * H * 0.96 - 20, wd = hw(t);
      var x = W / 2 + (rnd() * 2 - 1) * wd * (0.4 + rnd() * 0.7);
      var r = 24 + rnd() * 56 * (0.7 + t * 0.6);
      var edge = Math.abs(x - W / 2) / wd;
      var lum = 0.12 + t * 0.55 + (rnd() - 0.5) * 0.25 + (edge > 0.7 ? 0.12 : 0) - (y > H * 0.8 ? 0.05 : 0);
      lum = Math.max(0.03, Math.min(1, lum));
      var v = (lum * 255) | 0;
      var gg = g.createRadialGradient(x, y, 0, x, y, r);
      gg.addColorStop(0, 'rgba(' + v + ',' + v + ',' + v + ',0.7)');
      gg.addColorStop(0.55, 'rgba(' + v + ',' + v + ',' + v + ',0.35)');
      gg.addColorStop(1, 'rgba(' + v + ',' + v + ',' + v + ',0)');
      g.fillStyle = gg; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    // anvil sheet streaming off the top
    for (i = 0; i < 40; i++) {
      var ax = W / 2 + (rnd() * 2 - 1) * 230, ay = H * 0.1 + rnd() * 70, ar = 30 + rnd() * 40;
      var ag = g.createRadialGradient(ax, ay, 0, ax, ay, ar);
      ag.addColorStop(0, 'rgba(190,200,225,0.45)'); ag.addColorStop(1, 'rgba(190,200,225,0)');
      g.fillStyle = ag; g.fillRect(ax - ar, ay - ar, ar * 2, ar * 2);
    }
    return o;
  }
  function seaTexture() {
    var S = 512, o = cv(S, S), rnd = prng(77);
    if (!o) return null;
    var g = o.g, i;
    fill(o, '#505050');
    for (i = 0; i < 900; i++) {
      var x = rnd() * S, y = rnd() * S, r = 16 + rnd() * 60, v = (30 + rnd() * 190) | 0;
      for (var ox = -1; ox <= 1; ox++) for (var oy = -1; oy <= 1; oy++) {
        var cx = x + ox * S, cy = y + oy * S;
        if (cx < -r || cx > S + r || cy < -r || cy > S + r) continue;
        var gg = g.createRadialGradient(cx, cy, 0, cx, cy, r);
        gg.addColorStop(0, 'rgba(' + v + ',' + v + ',' + v + ',0.45)'); gg.addColorStop(1, 'rgba(' + v + ',' + v + ',' + v + ',0)');
        g.fillStyle = gg; g.fillRect(cx - r, cy - r, r * 2, r * 2);
      }
    }
    return o;
  }

  /* ------------------------------------------------------------ lightning bolts */
  var MAXSEG = 150;
  function makeBolt(keep) {
    var geo = keep(new T.BufferGeometry());
    var pos = new Float32Array(MAXSEG * 4 * 3), off = new Float32Array(MAXSEG * 4 * 2), sd = new Float32Array(MAXSEG * 4), idx = new Uint16Array(MAXSEG * 6), i;
    for (i = 0; i < MAXSEG; i++) {
      var b = i * 4; idx.set([b, b + 1, b + 2, b + 1, b + 3, b + 2], i * 6);
      sd[b] = -1; sd[b + 1] = 1; sd[b + 2] = -1; sd[b + 3] = 1;
    }
    geo.setAttribute('position', new T.BufferAttribute(pos, 3));
    geo.setAttribute('off', new T.BufferAttribute(off, 2));
    geo.setAttribute('sd', new T.BufferAttribute(sd, 1));
    geo.setIndex(new T.BufferAttribute(idx, 1));
    geo.setDrawRange(0, 0);
    var vs = 'attribute vec2 off; attribute float sd; uniform float uW; varying float vS; void main(){ vS=sd; vec3 p=position; p.xy+=off*uW; gl_Position=projectionMatrix*viewMatrix*modelMatrix*vec4(p,1.0); }';
    var fsCore = 'uniform float uA; uniform vec3 uC; varying float vS; void main(){ float k=1.0-abs(vS); gl_FragColor=vec4(uC*uA*(0.35+k*k*1.6),1.0); }';
    var fsGlow = 'uniform float uA; uniform vec3 uC; varying float vS; void main(){ float k=1.0-abs(vS); k=k*k*k; gl_FragColor=vec4(uC*uA*k*0.55,1.0); }';
    function mat(fs, c, w) {
      return keep(new T.ShaderMaterial({ uniforms: { uW: { value: w }, uA: { value: 0 }, uC: { value: c } }, vertexShader: vs, fragmentShader: fs,
        transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false }));
    }
    var core = mat(fsCore, new T.Color(2.2, 2.4, 3.0), 10), glow = mat(fsGlow, new T.Color(0.35, 0.7, 2.4), 60);
    var mc = new T.Mesh(geo, core), mg = new T.Mesh(geo, glow);
    mc.frustumCulled = mg.frustumCulled = false; mc.renderOrder = 4; mg.renderOrder = 3;
    var grp = new T.Group(); grp.add(mg); grp.add(mc); grp.visible = false;
    return { grp: grp, geo: geo, pos: pos, off: off, core: core, glow: glow, n: 0, t0: -9, wall: 0, active: false, f: 0 };
  }
  var _px = new Float32Array(64), _py = new Float32Array(64);
  function seg(b, ax, ay, bx, by, wa, wb) {
    if (b.n >= MAXSEG) return;
    var dx = bx - ax, dy = by - ay, l = Math.sqrt(dx * dx + dy * dy) || 1, nx = -dy / l, ny = dx / l, i = b.n * 4, p = b.pos, o = b.off;
    p[i * 3] = ax; p[i * 3 + 1] = ay; p[i * 3 + 2] = 0; p[i * 3 + 3] = ax; p[i * 3 + 4] = ay; p[i * 3 + 5] = 0;
    p[i * 3 + 6] = bx; p[i * 3 + 7] = by; p[i * 3 + 8] = 0; p[i * 3 + 9] = bx; p[i * 3 + 10] = by; p[i * 3 + 11] = 0;
    o[i * 2] = nx * wa; o[i * 2 + 1] = ny * wa; o[i * 2 + 2] = nx * wa; o[i * 2 + 3] = ny * wa;
    o[i * 2 + 4] = nx * wb; o[i * 2 + 5] = ny * wb; o[i * 2 + 6] = nx * wb; o[i * 2 + 7] = ny * wb;
    // side sign carried by 'sd'; mirrored offsets applied by sign in shader via position pairs: store negative on even verts
    o[i * 2] = -o[i * 2]; o[i * 2 + 1] = -o[i * 2 + 1]; o[i * 2 + 4] = -o[i * 2 + 4]; o[i * 2 + 5] = -o[i * 2 + 5];
    b.n++;
  }
  function genBolt(b, rnd, x0, y0, x1, y1) {
    var K = 30, i, len = Math.sqrt((x1 - x0) * (x1 - x0) + (y1 - y0) * (y1 - y0)), jit = len * 0.045;
    b.n = 0;
    var dx = (x1 - x0), dy = (y1 - y0), nxp = -dy / len, nyp = dx / len, walk = 0;
    for (i = 0; i <= K; i++) {
      var t = i / K; walk += (rnd() - 0.5) * jit * 1.6; walk *= 0.88;
      var e = Math.min(1, Math.min(t, 1 - t) * 8);
      _px[i] = x0 + dx * t + nxp * walk * e; _py[i] = y0 + dy * t + nyp * walk * e;
    }
    for (i = 0; i < K; i++) seg(b, _px[i], _py[i], _px[i + 1], _py[i + 1], 1.0 - i / K * 0.35, 1.0 - (i + 1) / K * 0.35);
    var nb = 6 + ((rnd() * 4) | 0), j;
    for (j = 0; j < nb; j++) {
      var si = 3 + ((rnd() * (K - 8)) | 0), cx = _px[si], cy = _py[si];
      var ang = Math.atan2(dy, dx) + (rnd() < 0.5 ? -1 : 1) * (0.35 + rnd() * 0.7), bl = len * (0.03 + rnd() * 0.05), steps = 5 + ((rnd() * 6) | 0), wsc = 0.55;
      for (i = 0; i < steps; i++) {
        ang += (rnd() - 0.5) * 0.9;
        var nx = cx + Math.cos(ang) * bl, ny = cy + Math.sin(ang) * bl;
        seg(b, cx, cy, nx, ny, wsc, wsc * 0.8); wsc *= 0.8; cx = nx; cy = ny;
        if (i === 2 && rnd() < 0.5 && b.n < MAXSEG - 8) { // sub-fork
          var a2 = ang + (rnd() < 0.5 ? -1 : 1) * 0.8, fx = cx, fy = cy, w2 = wsc;
          for (var q = 0; q < 3; q++) { a2 += (rnd() - 0.5) * 0.8; var gx = fx + Math.cos(a2) * bl * 0.7, gy = fy + Math.sin(a2) * bl * 0.7; seg(b, fx, fy, gx, gy, w2, w2 * 0.7); w2 *= 0.7; fx = gx; fy = gy; }
        }
      }
    }
    // zero the unused tail so stale quads vanish
    for (i = b.n * 12; i < MAXSEG * 12; i++) b.pos[i] = 0;
    for (i = b.n * 8; i < MAXSEG * 8; i++) b.off[i] = 0;
    b.geo.setDrawRange(0, b.n * 6);
    b.geo.attributes.position.needsUpdate = true; b.geo.attributes.off.needsUpdate = true;
  }

  /* ============================================================ THUNDER GOD */
  function themeThunder(ctx) {
    var disposables = [], rnd = (ctx.rnd || Math.random), prn = prng(909), undo = null;
    function keep(o) { disposables.push(o); return o; }
    var tx = rampTextures();
    var camPos = (ctx.camera && ctx.camera.position) || new T.Vector3();
    var fogCol = (ctx.fog && ctx.fog.color) || new T.Color(0.1, 0.14, 0.24);
    var uT = { value: 0 };

    /* ---------- sky, fog, lights, post ---------- */
    call(ctx, 'setSky', [0.012, 0.02, 0.05], [0.07, 0.1, 0.19], [0.17, 0.22, 0.34], 0.12);
    call(ctx, 'setEnv', 1.4);
    setProp(ctx.fog, 'near', 2200); setProp(ctx.fog, 'far', 21000);
    var baseFog = new T.Color(); try { baseFog.copy(fogCol); } catch (e) { baseFog.setRGB(0.07, 0.1, 0.19); }
    var flashFog = new T.Color(0.48, 0.58, 0.85);
    var L = { hemi: 0.5, sun: 1.1, sunColor: 0x8fb0ff, hemiSky: 0x4a6aa0, hemiGround: 0x10162a };
    call(ctx, 'setLights', L);
    call(ctx, 'setTone', 1.0, 'aces');
    call(ctx, 'setPost', { bloom: 1.15, bloomThreshold: 0.78, saturation: 1.02, contrast: 1.14, exposure: 1.0, tint: [0.93, 0.99, 1.1], lift: [0.0, 0.01, 0.04], vignette: 0.5, grain: 0.04, aberration: 0.0035, scanlines: 0, speedBlur: 0.25 });
    call(ctx, 'setGodRays', 0.35, [0.5, 0.65, 1.0]);
    call(ctx, 'setPixelation', 1);
    call(ctx, 'streakColor', 0xa8d0ff);
    call(ctx, 'setHud', { font: '"Rajdhani","Bahnschrift","Arial Narrow",sans-serif', accent: '#7fc4ff', accent2: '#ffffff', text: '#e8f2ff' });
    call(ctx, 'rimColor', 0x6ab8ff);
    try { if (ctx.rimMat) { if (ctx.rimMat.emissive) { ctx.rimMat.emissive.setHex(0x4aa8ff); ctx.rimMat.emissiveIntensity = 3.2; } else if (ctx.rimMat.color) ctx.rimMat.color.multiplyScalar(2.4); } } catch (e) {}

    /* ---------- ramp surface ---------- */
    var rm = ctx.rampMat, emTex = null;
    call(ctx, 'recolorRamps', [0xffffff, 0xd8e4ff, 0xf0f4ff], 0.7, 1.2);
    if (tx) {
      call(ctx, 'setRampMaps', { map: tx.col.c, normalMap: tx.nor.c || tx.nor, roughnessMap: tx.ro.c, normalScale: [1.2, 1.2] });
      try {
        emTex = keep(tex(tx.em));
        var b = rm && rm.map; if (b && b.repeat) emTex.repeat.copy(b.repeat); if (b && b.offset) emTex.offset.copy(b.offset);
        rm.emissiveMap = emTex; if (rm.emissive) rm.emissive.setHex(0x6ab8ff); rm.emissiveIntensity = 0.5; rm.needsUpdate = true;
        undo = function () { try { rm.emissiveMap = null; rm.needsUpdate = true; } catch (e) {} };
      } catch (e) {}
    }
    setProp(rm, 'roughness', 0.42); setProp(rm, 'metalness', 0.55); setProp(rm, 'envMapIntensity', 1.5);
    setProp(rm, 'clearcoat', 1); setProp(rm, 'clearcoatRoughness', 0.05); setProp(rm, 'iridescence', 0.15);
    call(ctx, 'setRampFx', { macro: 0.3, wear: 0.35, detail: 0.5, scale: 1.1, wet: 0.8, wetColor: [0.14, 0.24, 0.46], dust: 0, clearcoat: 1, clearcoatRoughness: 0.04, iridescence: 0.15 });
    var sl = ctx.slabMat; if (sl) { setHex(sl, 0x0a0f1c); setProp(sl, 'roughness', 0.3); setProp(sl, 'metalness', 0.8); }
    if (ctx.clouds) ctx.clouds.visible = true;

    /* ---------- storm clouds & sea ---------- */
    var walls = [], seaMat = null, seaMesh = null, wallTex = [], p = ctx.path, NP = p ? p.length : 0, k;
    var wallVS = 'varying vec2 vUv; varying vec3 vW; void main(){ vUv=uv; vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }';
    var wallFS = 'uniform sampler2D uMap; uniform vec3 uFl; uniform vec3 uGl; uniform vec3 uCam; uniform vec3 uFog; uniform float uOp; varying vec2 vUv; varying vec3 vW;' +
      'void main(){ vec4 t=texture2D(uMap,vUv); float lum=t.r; vec3 col=mix(vec3(0.012,0.02,0.045),vec3(0.17,0.21,0.33),lum);' +
      ' col+=vec3(0.30,0.36,0.55)*smoothstep(0.55,1.0,lum)*0.35;' +
      ' vec2 d=(vUv-uGl.xy)*vec2(1.0,2.2); float gl=exp(-dot(d,d)*uGl.z);' +
      ' float f=uFl.x; col+=vec3(0.45,0.7,1.7)*f*(0.25+lum*1.3)*(gl*1.8+0.15);' +
      ' col+=vec3(0.7,0.85,1.6)*uFl.y*(0.1+lum)*0.8;' +
      ' float dist=length(vW.xz-uCam.xz); col=mix(col,uFog,smoothstep(9000.0,30000.0,dist)*0.65);' +
      ' float a=t.a*uOp*smoothstep(0.0,0.06,vUv.y); gl_FragColor=vec4(col,a); }';
    if (NP > 3) {
      var towerCanvases = [towerTexture(11), towerTexture(23), towerTexture(37)];
      towerCanvases.forEach(function (c) { if (c) wallTex.push(keep(tex(c))); });
      var wg = keep(new T.PlaneGeometry(1, 1));
      if (wallTex.length) {
        var nW = 26;
        for (k = 0; k < nW; k++) {
          var far = k >= 18, pi = Math.min(NP - 1, Math.floor(NP * (((k * 0.618) % 1) * 0.98 + 0.01)));
          var side = (k % 2) ? 1 : -1, lat = far ? 9000 + prn() * 5000 : 3000 + prn() * 3800;
          var wp = pAt(ctx, pi, side * lat, 0), h = far ? 8000 + prn() * 4000 : 4500 + prn() * 3500, w = h * (0.5 + prn() * 0.25);
          var by = wp[1] - 1400 - prn() * 800;
          var wm = keep(new T.ShaderMaterial({ uniforms: { uMap: { value: wallTex[k % wallTex.length] }, uFl: { value: new T.Vector3(0, 0, 0) }, uGl: { value: new T.Vector3(0.5, 0.5, 9) },
            uCam: { value: camPos }, uFog: { value: fogCol }, uOp: { value: far ? 0.85 : 0.97 } }, vertexShader: wallVS, fragmentShader: wallFS,
            transparent: true, depthWrite: false, side: T.DoubleSide, fog: false }));
          var mesh = new T.Mesh(wg, wm); mesh.scale.set(w * (k % 3 === 0 ? -1 : 1), h, 1);
          mesh.position.set(wp[0], by + h / 2, wp[2]);
          var tp = pAt(ctx, pi, 0, 0); mesh.rotation.y = Math.atan2(tp[0] - wp[0], tp[2] - wp[2]);
          mesh.renderOrder = -3 - (far ? 1 : 0); mesh.frustumCulled = false; call(ctx, 'add', mesh);
          walls.push({ m: mesh, mat: wm, u: wm.uniforms, x: wp[0], cy: by + h / 2, z: wp[2], w: w, h: h, next: 1 + prn() * 6, s0: -9, sheet: 0 });
        }
      }
    }
    // sea of clouds far below
    var sc = seaTexture();
    if (sc && NP > 3) {
      var minY = 1e9; for (k = 0; k < NP; k += 4) minY = Math.min(minY, p[k].p[1]);
      var st = keep(tex(sc));
      seaMat = keep(new T.ShaderMaterial({ uniforms: { uMap: { value: st }, uT: uT, uFl: { value: 0 }, uCam: { value: camPos }, uFog: { value: fogCol } },
        vertexShader: 'varying vec3 vW; void main(){ vec4 w=modelMatrix*vec4(position,1.0); vW=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }',
        fragmentShader: 'uniform sampler2D uMap; uniform float uT; uniform float uFl; uniform vec3 uCam; uniform vec3 uFog; varying vec3 vW;' +
          'void main(){ vec2 uv=vW.xz/17000.0; float n=texture2D(uMap,uv+vec2(uT*0.0018,0.0)).r*0.6+texture2D(uMap,uv*2.7-vec2(0.0,uT*0.0035)).r*0.4;' +
          ' vec3 col=mix(vec3(0.01,0.016,0.035),vec3(0.13,0.17,0.27),n*n*1.6); col+=vec3(0.4,0.6,1.5)*uFl*(0.1+n*1.1);' +
          ' float dist=length(vW.xz-uCam.xz); col=mix(col,uFog,smoothstep(4000.0,24000.0,dist)); gl_FragColor=vec4(col,1.0); }', fog: false }));
      seaMesh = new T.Mesh(keep(new T.PlaneGeometry(90000, 90000, 1, 1)), seaMat); seaMesh.rotation.x = -PI / 2;
      seaMesh.renderOrder = -6; seaMesh.frustumCulled = false; seaMesh.position.y = minY - 2800; call(ctx, 'add', seaMesh);
    }

    /* ---------- lightning pool ---------- */
    var bolts = [], bi, dirV = new T.Vector3();
    for (bi = 0; bi < 3; bi++) { var bo = makeBolt(keep); bolts.push(bo); call(ctx, 'add', bo.grp); }
    var nextStrike = 0.8, flashG = 0, lastFlash = 1, cands = 0;
    function strike(t, b) {
      if (!walls.length) return;
      try { if (ctx.camera) ctx.camera.getWorldDirection(dirV); } catch (e) {}
      var best = -1, bs = -9, c;
      for (c = 0; c < 4; c++) {
        var wi = (rnd() * walls.length) | 0, wl = walls[wi], dx = wl.x - camPos.x, dz = wl.z - camPos.z, d = Math.sqrt(dx * dx + dz * dz) || 1;
        var sc2 = (dx * dirV.x + dz * dirV.z) / d - d / 60000;
        if (sc2 > bs) { bs = sc2; best = wi; }
      }
      var W = walls[best], dxc = camPos.x - W.x, dzc = camPos.z - W.z, dl = Math.sqrt(dxc * dxc + dzc * dzc) || 1;
      b.grp.position.set(W.x + dxc / dl * 250, 0, W.z + dzc / dl * 250);
      b.grp.rotation.y = Math.atan2(dxc, dzc);
      var lx = (rnd() - 0.5) * W.w * 0.35, sy = W.cy + W.h * (0.15 + rnd() * 0.28), ey = W.cy - W.h * (0.5 - rnd() * 0.08) + 600;
      genBolt(b, rnd, lx, sy, lx + (rnd() - 0.5) * W.w * 0.25, ey);
      var wd = Math.max(8, dl * 0.0032);
      b.core.uniforms.uW.value = wd; b.glow.uniforms.uW.value = wd * 6.5;
      b.wall = best; b.t0 = t; b.active = true; b.grp.visible = true;
      W.u.uGl.value.set(0.5 + lx / W.w, ((sy + ey) * 0.5 - (W.cy - W.h / 2)) / W.h, 7 + rnd() * 6);
    }
    function boltEnv(s) {
      if (s < 0) return 0;
      var e;
      if (s < 0.09) e = 1; else if (s < 0.14) e = 0.12; else if (s < 0.24) e = 1; else e = 0.85 * Math.exp(-(s - 0.24) * 8);
      return e * (0.82 + 0.18 * Math.sin(s * 190));
    }

    /* ---------- rain streaks + spray ---------- */
    var rainN = 650, R = 2600, D = 2 * R, rpos = new Float32Array(rainN * 6), rcol = new Float32Array(rainN * 6), rh = new Float32Array(rainN * 3), rsp = new Float32Array(rainN), i;
    for (i = 0; i < rainN; i++) {
      rh[i * 3] = (rnd() - 0.5) * D; rh[i * 3 + 1] = (rnd() - 0.5) * D; rh[i * 3 + 2] = (rnd() - 0.5) * D; rsp[i] = 0.8 + rnd() * 0.5;
      rcol[i * 6] = 0.55; rcol[i * 6 + 1] = 0.7; rcol[i * 6 + 2] = 1; rcol[i * 6 + 3] = 0.03; rcol[i * 6 + 4] = 0.05; rcol[i * 6 + 5] = 0.08;
    }
    var rg = keep(new T.BufferGeometry()); rg.setAttribute('position', new T.BufferAttribute(rpos, 3)); rg.setAttribute('color', new T.BufferAttribute(rcol, 3));
    var rainMat = keep(new T.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.55, blending: T.AdditiveBlending, depthWrite: false, fog: false }));
    var rain = new T.LineSegments(rg, rainMat); rain.frustumCulled = false; rain.renderOrder = 6; call(ctx, 'add', rain);
    var spN = 260, spPos = new Float32Array(spN * 3), spV = new Float32Array(spN * 3), spLife = new Float32Array(spN);
    for (i = 0; i < spN; i++) { spPos[i * 3] = (rnd() - 0.5) * D; spPos[i * 3 + 1] = (rnd() - 0.5) * D; spPos[i * 3 + 2] = (rnd() - 0.5) * D; spLife[i] = rnd(); }
    var spG = keep(new T.BufferGeometry()); spG.setAttribute('position', new T.BufferAttribute(spPos, 3));
    var spMat = keep(new T.PointsMaterial({ size: 16, color: 0x9cc4ff, transparent: true, opacity: 0.28, blending: T.AdditiveBlending, depthWrite: false, sizeAttenuation: true, fog: false }));
    var spray = new T.Points(spG, spMat); spray.frustumCulled = false; call(ctx, 'add', spray);

    /* ---------- storm-rock islands ---------- */
    var rockVars = [];
    function rockVariant(seed) {
      var r = prng(seed), prof = [[0, 0], [0.55, 0.01], [1, 0], [1.03, -0.07], [0.9, -0.2], [0.72, -0.42], [0.52, -0.72], [0.32, -1.02], [0.12, -1.38], [0, -1.55]];
      var pts = prof.map(function (q) { return new T.Vector2(q[0], q[1]); });
      var lathe = new T.LatheGeometry(pts, 14); lathe.computeVertexNormals();
      var pa = lathe.attributes.position;
      for (var v = 0; v < pa.count; v++) {
        var x = pa.getX(v), y = pa.getY(v), z = pa.getZ(v);
        if (y < -0.03) { var n = hash(Math.round(x * 40) * 3 + Math.round(z * 40) * 7 + Math.round(y * 40) * 11 + seed); var sc3 = 1 + (n - 0.5) * 0.38; pa.setXYZ(v, x * sc3, y * (1 + (n - 0.5) * 0.25), z * sc3); }
        else if (Math.sqrt(x * x + z * z) > 0.6) pa.setY(v, y + (hash(x * 77 + z * 31 + seed) - 0.5) * 0.04);
      }
      var parts = [{ g: lathe, c: 0xffffff }], ns = 2 + ((r() * 3) | 0), s;
      for (s = 0; s < ns; s++) {
        var a = r() * PI * 2, d = 0.15 + r() * 0.5, hh = 0.25 + r() * 0.55;
        parts.push({ g: new T.ConeGeometry(0.1 + r() * 0.1, hh, 5, 1), m: M4(Math.cos(a) * d, hh / 2, Math.sin(a) * d, 1, 1, 1, (r() - 0.5) * 0.3, r() * 6, (r() - 0.5) * 0.3), c: 0xffffff });
      }
      var geo = mergeGeos(parts), cp = geo.attributes.position, nn = geo.attributes.normal, cc = geo.attributes.color;
      for (var q = 0; q < cp.count; q++) {
        var yy = cp.getY(q), up = nn.getY(q), nz = hash(q * 0.37 + seed);
        var tn = Math.max(0, Math.min(1, -yy / 1.2)), base = 0.085 + 0.05 * (1 - tn) + nz * 0.035;
        var wet = up > 0.6 ? 0.03 : 0;
        cc.setXYZ(q, base * 0.85 + wet, base * 1.0 + wet, base * 1.35 + wet * 1.5);
      }
      geo.computeVertexNormals();
      return keep(geo);
    }
    for (i = 0; i < 6; i++) rockVars.push(rockVariant(31 + i * 17));
    var rockMat = keep(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.2, flatShading: true, envMapIntensity: 1.6 }));
    var crystG = keep(new T.OctahedronGeometry(1, 0));
    var crystMat = keep(new T.MeshBasicMaterial({ color: new T.Color(0.5, 1.3, 3.0), fog: false, toneMapped: false }));
    // shared crackling arcs (unit space, scaled per island)
    var arcG = (function () {
      var r = prng(5), P = [], PH = [], a, s;
      for (a = 0; a < 7; a++) {
        var ang = a / 7 * PI * 2 + r() * 0.5, tx2 = Math.cos(ang) * (0.35 + r() * 0.5), tz2 = Math.sin(ang) * (0.35 + r() * 0.5), ty2 = 0.02 + r() * 0.1;
        var px = 0, py = 0.28, pz = 0, ph = r();
        for (s = 1; s <= 8; s++) {
          var tt = s / 8, nx2 = tx2 * tt + (r() - 0.5) * 0.09, ny2 = 0.28 + (ty2 - 0.28) * tt + (r() - 0.5) * 0.08 + Math.sin(tt * PI) * 0.1, nz2 = tz2 * tt + (r() - 0.5) * 0.09;
          P.push(px, py, pz, nx2, ny2, nz2); PH.push(ph, ph); px = nx2; py = ny2; pz = nz2;
        }
      }
      var g = keep(new T.BufferGeometry()); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('ph', new T.Float32BufferAttribute(PH, 1)); return g;
    })();
    var arcMat = keep(new T.ShaderMaterial({ uniforms: { uT: uT, uFl: { value: 0 } }, transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false,
      vertexShader: 'attribute float ph; uniform float uT; varying float vV; float h(float n){ return fract(sin(n*127.1)*43758.5453); } void main(){ vV=step(0.6,h(floor(uT*13.0+ph*9.0)+ph*31.0)); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: 'uniform float uFl; varying float vV; void main(){ if(vV<0.5) discard; gl_FragColor=vec4(vec3(0.6,1.3,2.8)*(1.0+uFl*1.5),1.0); }' }));
    var islandsBuilt = 0;
    call(ctx, 'replaceIslands', function (THREE_, r, size) {
      var g = new THREE_.Group(), geo = rockVars[(r() * rockVars.length) | 0];
      var m = new THREE_.Mesh(geo, rockMat); m.scale.set(size, size * (0.8 + r() * 0.3), size); m.rotation.y = r() * 6.28; g.add(m);
      var cs = size * (0.05 + r() * 0.04), ccn = 1 + ((r() * 2) | 0);
      for (var c = 0; c < ccn; c++) {
        var cr = new THREE_.Mesh(crystG, crystMat), a = r() * 6.28, d = size * (0.05 + r() * 0.3);
        cr.scale.set(cs * 0.55, cs * (1.4 + r()), cs * 0.55); cr.position.set(Math.cos(a) * d, cs * 1.4, Math.sin(a) * d); cr.rotation.set((r() - 0.5) * 0.4, r() * 6, (r() - 0.5) * 0.4); g.add(cr);
      }
      var arcs = new THREE_.LineSegments(arcG, arcMat); arcs.scale.set(size, size * 0.6, size); arcs.rotation.y = r() * 6.28; arcs.frustumCulled = false; g.add(arcs);
      islandsBuilt++;
      return g;
    });
    // low storm puffs (<150 tris)
    var puffG = keep(new T.IcosahedronGeometry(1, 1)), puffS = keep(new T.IcosahedronGeometry(1, 0));
    var puffMat = keep(new T.MeshStandardMaterial({ color: 0x2a3348, roughness: 1, metalness: 0, emissive: 0x0a1020, emissiveIntensity: 0.6 }));
    call(ctx, 'replaceClouds', function (THREE_, r) {
      var g = new THREE_.Group(), m = new THREE_.Mesh(puffG, puffMat), s = 260 + r() * 260;
      m.scale.set(s * 1.6, s * 0.65, s); g.add(m);
      for (var q = 0; q < 3; q++) {
        var pm = new THREE_.Mesh(puffS, puffMat), ps = s * (0.5 + r() * 0.4);
        pm.scale.set(ps, ps * 0.7, ps * 0.9); pm.position.set((r() - 0.5) * s * 2.2, s * 0.15 + r() * s * 0.2, (r() - 0.5) * s * 0.8); pm.rotation.y = r() * 6; g.add(pm);
      }
      return g;
    });

    /* ---------- real CC0 stormy-mountain scenery (Kenney Nature Kit) via NatureKit ---------- */
    var nat = [];
    if (window.NatureKit && window.NaturePacks && NaturePacks.thunder_nature && NP > 4) {
      var TP = 'thunder_nature', sea0 = 1e9;
      for (k = 0; k < NP; k += 3) sea0 = Math.min(sea0, p[k].p[1]);
      sea0 -= 2800;
      var SP = { stone: 0x5a6882, stoneDark: 0x33405a, _defaultMat: 0x46536c },
          PP = { leafsDark: 0x1a3b2c, leafsGreen: 0x244d38, woodBarkDark: 0x2b2219, woodBark: 0x3a2d22 },
          DP = { woodBark: 0x4a4a52, woodBarkDark: 0x33353e };
      var spireY = function (x, z, pt) { return Math.max(sea0 - 300, pt.p[1] - 6500); };
      var mesaY = function (x, z, pt) { return pt.p[1] - 4200; };
      var topY = function (x, z, pt) { return pt.p[1] - 1200; };
      /* jagged rock spires rising out of the storm sea */
      nat.push(NatureKit.scatter(ctx, { path: p, groundY: spireY, seed: 7711, chunks: 12, far: 18000, items: [
        { pack: TP, palette: SP, palKey: 'storm', ids: ['stone_tallA', 'stone_tallB', 'stone_tallH', 'stone_tallG'], n: 120, h: [3000, 6500], lat: [4500, 10000], bias: 1.2, y: spireY, sink: .08, tilt: .1, sway: 0, jitter: .35 },
        { pack: TP, palette: SP, palKey: 'storm', ids: ['stone_tallC', 'stone_tallD', 'stone_tallI', 'stone_tallG'], n: 160, h: [1800, 4500], lat: [4000, 12000], y: spireY, sink: .1, tilt: .12, sway: 0, jitter: .35 },
        { pack: TP, palette: SP, palKey: 'storm', ids: ['stone_tallA', 'stone_tallB', 'stone_tallC', 'stone_tallH'], n: 50, h: [8000, 14000], lat: [9000, 15000], y: spireY, sink: .1, tilt: .06, sway: 0, jitter: .3 }
      ] }));
      /* stone plateaus (fixed 3000 size) with dark pines + dead trunks standing on top.
         Every call below uses the same seed and option shape, so each plateau gets its trees at the same x,z (offset along a line by spread). */
      var MS = 9931, MN = 70, ML = [3700, 9500];
      nat.push(NatureKit.scatter(ctx, { path: p, seed: MS, chunks: 12, far: 18000, items: [
        { pack: TP, palette: SP, palKey: 'storm', ids: ['cliff_stone'], n: MN, h: [3000, 3000], lat: ML, bias: 1.1, spread: 0, y: mesaY, tilt: 0, sway: 0, jitter: .3 }] }));
      var rows = [[0, ['tree_pineTallB', 'tree_pineTallD']], [1500, ['tree_pineTallA', 'tree_pineTallB']], [-1500, ['tree_pineTallD', 'tree_pineTallA']], [800, ['tree_pineSmallA', 'tree_pineTallA']], [-800, ['tree_pineTallB', 'tree_pineSmallA']], [2200, ['tree_pineTallD', 'tree_pineTallB']], [-2200, ['tree_pineTallA', 'tree_pineTallD']]];
      rows.forEach(function (rw) {
        nat.push(NatureKit.scatter(ctx, { path: p, seed: MS, chunks: 12, far: 16000, items: [
          { pack: TP, palette: PP, palKey: 'pine', ids: rw[1], n: MN, h: [1700, 3400], lat: ML, bias: 1.1, spread: rw[0], y: topY, sink: .02, tilt: .1, sway: .01, jitter: .3 }] }));
      });
      [[1100, 1], [-1100, 1], [350, 1]].forEach(function (rw) {
        nat.push(NatureKit.scatter(ctx, { path: p, seed: MS, chunks: 12, far: 14000, items: [
          { pack: TP, palette: DP, palKey: 'dead', ids: ['stump_oldTall'], n: MN, h: [1400, 2600], lat: ML, bias: 1.1, spread: rw[0] * 1.2, y: topY, sink: .02, tilt: .25, sway: 0, jitter: .3 }] }));
      });
    }

    /* ---------- master per-frame update (no allocation) ---------- */
    var rainAng = 0.14, rm0 = rm ? rm.envMapIntensity : 1.5;
    call(ctx, 'addAnimated', function (t, dt) {
      dt = dt || 0.016; uT.value = t;
      for (var ni = 0; ni < nat.length; ni++) nat[ni].update(ctx.camera, t);
      var cx = camPos.x, cy = camPos.y, cz = camPos.z, j, f = 0;
      // schedule strikes
      if (t >= nextStrike) {
        for (j = 0; j < bolts.length; j++) if (!bolts[j].active) { strike(t, bolts[j]); break; }
        nextStrike = t + 0.5 + rnd() * 1.9;
      }
      for (j = 0; j < walls.length; j++) walls[j].sheet = 0;
      for (j = 0; j < bolts.length; j++) {
        var b = bolts[j];
        if (!b.active) continue;
        var s = t - b.t0;
        if (s > 0.95) { b.active = false; b.grp.visible = false; continue; }
        var e = boltEnv(s);
        b.core.uniforms.uA.value = e; b.glow.uniforms.uA.value = e;
        if (e > f) f = e;
        var wl = walls[b.wall]; if (e > wl.sheet) wl.sheet = e;
      }
      for (j = 0; j < walls.length; j++) {
        var w = walls[j];
        if (t > w.next) { w.next = t + 1.5 + rnd() * 7; w.s0 = t; w.u.uGl.value.set(rnd(), 0.25 + rnd() * 0.6, 6 + rnd() * 6); }
        var ss = t - w.s0, sheetF = ss < 1.2 ? Math.exp(-ss * 4.5) * (0.55 + 0.45 * Math.sin(ss * 38)) * 0.55 : 0;
        w.u.uFl.value.x = Math.max(w.sheet * 1.1, sheetF);
        w.u.uFl.value.y = 0.04 + f * 0.25;
      }
      var fe = f * 0.9; flashG += (fe - flashG) * Math.min(1, dt * 40);
      var fl = flashG;
      if (fl > 0.003 || lastFlash > 0.003) {
        L.hemi = 0.5 + fl * 2.0; L.sun = 1.1 + fl * 4.2; L.sunColor = fl > 0.35 ? 0xdfeaff : 0x8fb0ff;
        call(ctx, 'setLights', L);
        if (rm) { rm.envMapIntensity = rm0 + fl * 2.6; rm.emissiveIntensity = 0.5 + fl * 2.6; }
        try { fogCol.copy(baseFog).lerp(flashFog, Math.min(1, fl * 0.7)); } catch (e2) {}
        arcMat.uniforms.uFl.value = fl;
        if (seaMat) seaMat.uniforms.uFl.value = fl;
        lastFlash = fl;
      }
      if (seaMesh) { seaMesh.position.x = cx; seaMesh.position.z = cz; }
      // rain
      var len = 230;
      for (j = 0; j < rainN; j++) {
        var k3 = j * 3, k6 = j * 6;
        rh[k3 + 1] -= 2600 * rsp[j] * dt; rh[k3] += 260 * rsp[j] * dt;
        var x = cx + ((rh[k3] - cx + R) % D + D) % D - R, y = cy + ((rh[k3 + 1] - cy + R) % D + D) % D - R, z = cz + ((rh[k3 + 2] - cz + R) % D + D) % D - R;
        rpos[k6] = x; rpos[k6 + 1] = y + len * rsp[j]; rpos[k6 + 2] = z; rpos[k6 + 3] = x - len * rainAng * rsp[j]; rpos[k6 + 4] = y; rpos[k6 + 5] = z;
      }
      rg.attributes.position.needsUpdate = true;
      rainMat.opacity = 0.45 + fl * 0.5;
      // spray / splash motes
      for (j = 0; j < spN; j++) {
        var q3 = j * 3; spLife[j] += dt * 0.9;
        if (spLife[j] > 1) { spLife[j] = 0; spPos[q3] = cx + (rnd() - 0.5) * D; spPos[q3 + 1] = cy + (rnd() - 0.5) * D; spPos[q3 + 2] = cz + (rnd() - 0.5) * D; spV[q3] = (rnd() - 0.5) * 220; spV[q3 + 1] = 100 + rnd() * 260; spV[q3 + 2] = (rnd() - 0.5) * 220; }
        spV[q3 + 1] -= 520 * dt; spPos[q3] += spV[q3] * dt; spPos[q3 + 1] += spV[q3 + 1] * dt; spPos[q3 + 2] += spV[q3 + 2] * dt;
      }
      spG.attributes.position.needsUpdate = true;
      spMat.opacity = 0.2 + fl * 0.5;
    });

    return function () {
      if (undo) undo();
      for (var nd = 0; nd < nat.length; nd++) { try { nat[nd].dispose(); } catch (e) {} }
      nat.length = 0;
      for (var d = 0; d < disposables.length; d++) { try { disposables[d].dispose(); } catch (e) {} }
      disposables.length = 0;
    };
  }

  (window.ThemePack = window.ThemePack || []).push({ id: 'thunder', name: 'Thunder God', apply: themeThunder });
})();
