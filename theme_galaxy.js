/* GALACTIC ODYSSEY - original space-opera theme. 8 stages (window.GalaxyStages[0..7], see galaxy/README.md),
   crossfaded by run progress. No franchise assets; everything procedural. */
(function () {
  'use strict';
  var T = THREE, NS = 8, FADE = 2.5, CARD = 3.2;

  function call(ctx, name) {
    var a = Array.prototype.slice.call(arguments, 2);
    try { if (ctx && typeof ctx[name] === 'function') return ctx[name].apply(ctx, a); } catch (e) {}
  }
  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function cv(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return { c: c, g: c.getContext('2d'), w: w, h: h }; }
  function mkTex(o, srgb) {
    var t = new T.Texture(o.c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4;
    if (srgb && T.SRGBColorSpace) t.colorSpace = T.SRGBColorSpace; t.needsUpdate = true; return t;
  }
  function lerp(a, b, k) { return a + (b - a) * k; }

  /* ---- sleek sci-fi metal ramp: panels, seams, rivets; glowing edge strips (emissive) ---- */
  function rampTextures() {
    var W = 256, H = 512, col = cv(W, H), nor = cv(W, H), ro = cv(W, H), em = cv(W, H), r = prng(777), x, y, i;
    var g = col.g, gr = g.createLinearGradient(0, 0, W, 0);
    gr.addColorStop(0, '#9aa2ad'); gr.addColorStop(0.5, '#c9d0d8'); gr.addColorStop(1, '#9aa2ad');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    nor.g.fillStyle = 'rgb(128,128,255)'; nor.g.fillRect(0, 0, W, H);
    ro.g.fillStyle = 'rgb(70,70,70)'; ro.g.fillRect(0, 0, W, H);
    em.g.fillStyle = '#000'; em.g.fillRect(0, 0, W, H);
    /* panel grid with per-panel shade */
    var cw = 64, ch = 128;
    for (x = 0; x < W; x += cw) for (y = 0; y < H; y += ch) {
      var v = 150 + r() * 70; g.fillStyle = 'rgba(' + (v | 0) + ',' + (v | 0) + ',' + ((v + 8) | 0) + ',0.55)'; g.fillRect(x + 2, y + 2, cw - 4, ch - 4);
      ro.g.fillStyle = 'rgb(' + ((50 + r() * 60) | 0) + ',' + ((50 + r() * 60) | 0) + ',' + ((50 + r() * 60) | 0) + ')'; ro.g.fillRect(x + 2, y + 2, cw - 4, ch - 4);
    }
    g.strokeStyle = 'rgba(20,24,32,0.95)'; g.lineWidth = 3;
    nor.g.lineWidth = 4;
    for (x = 0; x <= W; x += cw) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); nor.g.strokeStyle = 'rgb(60,128,200)'; nor.g.beginPath(); nor.g.moveTo(x - 3, 0); nor.g.lineTo(x - 3, H); nor.g.stroke(); nor.g.strokeStyle = 'rgb(196,128,200)'; nor.g.beginPath(); nor.g.moveTo(x + 3, 0); nor.g.lineTo(x + 3, H); nor.g.stroke(); }
    for (y = 0; y <= H; y += ch) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); nor.g.strokeStyle = 'rgb(128,60,200)'; nor.g.beginPath(); nor.g.moveTo(0, y - 3); nor.g.lineTo(W, y - 3); nor.g.stroke(); nor.g.strokeStyle = 'rgb(128,196,200)'; nor.g.beginPath(); nor.g.moveTo(0, y + 3); nor.g.lineTo(W, y + 3); nor.g.stroke(); }
    /* rivets */
    g.fillStyle = 'rgba(30,34,44,0.9)';
    for (x = 8; x < W; x += cw) for (y = 8; y < H; y += ch) { g.fillRect(x, y, 3, 3); g.fillRect(x + cw - 20, y + ch - 20, 3, 3); }
    /* scuffs */
    g.strokeStyle = 'rgba(255,255,255,0.08)'; g.lineWidth = 1;
    for (i = 0; i < 60; i++) { var sx = r() * W, sy = r() * H; g.beginPath(); g.moveTo(sx, sy); g.lineTo(sx + r() * 40 - 20, sy + r() * 6); g.stroke(); }
    /* glowing strips: twin lines at left/right edges, plus a centre dash lane */
    function strip(xx, w, a) {
      em.g.fillStyle = 'rgba(255,255,255,' + (a * 0.25) + ')'; em.g.fillRect(xx - w * 2, 0, w * 5, H);
      em.g.fillStyle = 'rgba(255,255,255,' + a + ')'; em.g.fillRect(xx, 0, w, H);
      g.fillStyle = 'rgba(255,255,255,0.75)'; g.fillRect(xx, 0, w, H);
    }
    strip(10, 3, 1); strip(W - 13, 3, 1);
    for (y = 0; y < H; y += 64) { em.g.fillStyle = 'rgba(255,255,255,0.9)'; em.g.fillRect(W / 2 - 2, y + 8, 4, 30); g.fillStyle = 'rgba(255,255,255,0.7)'; g.fillRect(W / 2 - 2, y + 8, 4, 30); }
    /* chevron panel marks */
    em.g.strokeStyle = 'rgba(255,255,255,0.5)'; em.g.lineWidth = 2;
    for (y = 40; y < H; y += ch) { em.g.beginPath(); em.g.moveTo(W / 2 - 24, y); em.g.lineTo(W / 2, y + 10); em.g.lineTo(W / 2 + 24, y); em.g.stroke(); }
    return { col: col, nor: nor, ro: ro, em: em };
  }

  function dotTex() {
    var o = cv(32, 32), g = o.g.createRadialGradient(16, 16, 0, 16, 16, 16);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.4, 'rgba(255,255,255,0.6)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    o.g.fillStyle = g; o.g.fillRect(0, 0, 32, 32); return mkTex(o, true);
  }

  var KIND = { /* base velocity (x,y,z units/s, camera-relative world), sway */
    dust: [30, 6, 20, 40], snow: [0, -110, 0, 70], embers: [20, 150, 10, 60], rain: [-40, -1500, 0, 0], spores: [10, 28, 10, 90], none: [0, 0, 0, 0]
  };
  var DEFSTAGE = {
    name: 'DEEP SPACE', sky: { top: 0x02030a, mid: 0x0a1030, bottom: 0x18204a }, fog: { color: 0x0a1030, near: 3000, far: 40000 },
    hemi: { sky: 0x8899ff, ground: 0x223344, intensity: 0.8 }, sun: { color: 0xffffff, intensity: 0.8 }, ramp: { color: 0xc8d4e8, emissive: 0x44aaff },
    post: { bloom: 1.0, saturation: 1.1, contrast: 1.05, exposure: 1.0, tint: [1, 1, 1] }, particles: { color: 0xaaccff, size: 30, count: 120, speed: 1, kind: 'dust' }
  };
  function stg(i) { var s = (window.GalaxyStages || [])[i]; return s || DEFSTAGE; }
  function hx(v, d) { return v == null ? d : v; }

  function themeGalaxy(ctx) {
    var disposables = [], groups = [], ranges = [], built = [], k, i;
    var dead = false;
    function keep(o) { disposables.push(o); return o; }
    var N = (ctx.path || []).length;
    /* window.__g is assigned after setTheme() runs on a fresh load, so resolve the state accessor lazily */
    function gst() { try { var g = window.__g; return g && g.state ? g.state() : null; } catch (e) { return null; } }
    var skyU = null;
    try { ctx.scene.traverse(function (o) { if (!skyU && o.material && o.material.uniforms && o.material.uniforms.top && o.material.uniforms.bot) skyU = o.material.uniforms; }); } catch (e) {}

    /* ---- base look */
    call(ctx, 'setSky', [0.01, 0.02, 0.06], [0.04, 0.06, 0.18], [0.1, 0.12, 0.3], 0.8);
    call(ctx, 'setTone', 1.0, 'aces');
    call(ctx, 'setEnv', 1.2);
    call(ctx, 'setHud', { font: '"Orbitron","Eurostile","Trebuchet MS","Segoe UI",sans-serif', accent: '#6fd8ff', accent2: '#ffb347', text: '#eaf6ff' });
    call(ctx, 'recolorRamps', [0xffffff, 0xe6ecf5, 0xffffff], 0.9, 1.15);
    call(ctx, 'rimColor', 0xffffff);
    call(ctx, 'setPixelation', 1);
    if (ctx.islands) ctx.islands.visible = false;
    if (ctx.clouds) ctx.clouds.visible = false;

    /* ---- ramp */
    var rm = ctx.rampMat, rt = null, emTex = null, emTexOwned = false;
    try {
      rt = rampTextures();
      call(ctx, 'setRampMaps', { map: rt.col.c, normalMap: rt.nor.c, roughnessMap: rt.ro.c, normalScale: [0.9, 0.9] });
      if (rm) {
        emTex = keep(mkTex(rt.em, true));
        try { var b = rm.map; if (b && b.repeat) emTex.repeat.copy(b.repeat); if (b && b.offset) emTex.offset.copy(b.offset); } catch (e) {}
        rm.emissiveMap = emTex; rm.emissiveIntensity = 2.2; rm.metalness = 0.7; rm.roughness = 0.35; rm.envMapIntensity = 1.5; rm.needsUpdate = true;
      }
    } catch (e) { console.error('galaxy ramp', e); }
    call(ctx, 'setRampFx', { macro: 0.1, wear: 0.15, detail: 0.2, scale: 1, wet: 0, dust: 0 });
    if (ctx.slabMat) { try { ctx.slabMat.color.setHex(0x10141c); ctx.slabMat.metalness = 0.8; ctx.slabMat.roughness = 0.3; } catch (e) {} }

    /* ---- stage groups */
    var total = 0;
    try { var st0 = gst(); total = st0 && st0.FINISH0 > 0 ? st0.FINISH0 : 0; } catch (e) {}
    if (!(total > 0)) total = Math.max(1, N - 1);
    var span = Math.min(total, N - 1) / NS, ov = span * 0.04;
    for (i = 0; i < NS; i++) {
      var r = { i0: Math.max(0, Math.floor(i * span - ov)), i1: Math.min(N - 1, Math.ceil((i + 1) * span + ov)) };
      ranges.push(r);
      var grp = null;
      try { var def = (window.GalaxyStages || [])[i]; if (def && def.build) grp = def.build(ctx, r); } catch (e) { console.error('galaxy stage ' + (i + 1) + ' build', e); grp = null; }
      if (!grp) grp = new T.Group();
      grp.visible = i < 2;
      try { ctx.scene.add(grp); } catch (e) {}
      groups.push(grp);
    }

    /* ---- state */
    function C(h) { return new T.Color(h); }
    function RAW(h) { var c = new T.Color(); c.setHex(h); if (T.SRGBColorSpace && c.convertLinearToSRGB) c.convertLinearToSRGB(); return c; }
    var cur = { sTop: RAW(0x02030a), sMid: RAW(0x0a1030), sBot: RAW(0x18204a), fog: C(0x0a1030), fogN: 3000, fogF: 40000, hSky: C(0x8899ff), hGnd: C(0x223344), hInt: 0.8,
      sunC: C(0xffffff), sunI: 0.8, rC: C(0xffffff), rE: C(0x44aaff), bloom: 1, sat: 1.1, con: 1.05, exp: 1, tint: [1, 1, 1],
      pC: C(0xffffff), pSize: 30, pCount: 100, pSpeed: 1, vx: 0, vy: 0, vz: 0, sway: 40 };
    var from = null, tgt = null;
    function snap(o) { var q = {}; for (var kk in o) { var v = o[kk]; q[kk] = v && v.isColor ? v.clone() : (Array.isArray(v) ? v.slice() : v); } return q; }
    function target(s) {
      var d = DEFSTAGE, sk = s.sky || d.sky, fg = s.fog || d.fog, hm = s.hemi || d.hemi, sn = s.sun || d.sun, rp = s.ramp || d.ramp, po = s.post || d.post, pa = s.particles || d.particles, kv = KIND[pa.kind] || KIND.none;
      return { sTop: RAW(hx(sk.top, d.sky.top)), sMid: RAW(hx(sk.mid, d.sky.mid)), sBot: RAW(hx(sk.bottom, d.sky.bottom)), fog: C(hx(fg.color, d.fog.color)), fogN: hx(fg.near, 3000), fogF: hx(fg.far, 40000),
        hSky: C(hx(hm.sky, d.hemi.sky)), hGnd: C(hx(hm.ground, d.hemi.ground)), hInt: hx(hm.intensity, 0.8), sunC: C(hx(sn.color, 0xffffff)), sunI: hx(sn.intensity, 0.8),
        rC: C(hx(rp.color, 0xffffff)), rE: C(hx(rp.emissive, 0x44aaff)), bloom: hx(po.bloom, 1), sat: hx(po.saturation, 1.1), con: hx(po.contrast, 1.05), exp: hx(po.exposure, 1), tint: po.tint || [1, 1, 1],
        pC: C(hx(pa.color, 0xffffff)), pSize: hx(pa.size, 30), pCount: Math.min(400, hx(pa.count, 100)), pSpeed: hx(pa.speed, 1), vx: kv[0], vy: kv[1], vz: kv[2], sway: kv[3] };
    }
    var targets = []; for (i = 0; i < NS; i++) targets.push(target(stg(i)));
    /* start fully at stage 0 */
    tgt = targets[0]; (function () { for (var kk in tgt) { var v = tgt[kk]; cur[kk] = v && v.isColor ? v.clone() : (Array.isArray(v) ? v.slice() : v); } })();
    from = snap(cur);
    var postObj = { bloom: 1, saturation: 1, contrast: 1, exposure: 1, tint: [1, 1, 1] };

    function apply() {
      if (skyU) { skyU.top.value.set(cur.sTop.r, cur.sTop.g, cur.sTop.b); skyU.mid.value.set(cur.sMid.r, cur.sMid.g, cur.sMid.b); skyU.bot.value.set(cur.sBot.r, cur.sBot.g, cur.sBot.b); }
      if (ctx.fog) { ctx.fog.color.copy(cur.fog); ctx.fog.near = cur.fogN; ctx.fog.far = cur.fogF; }
      if (ctx.hemi) { ctx.hemi.color.copy(cur.hSky); ctx.hemi.groundColor.copy(cur.hGnd); ctx.hemi.intensity = cur.hInt; }
      if (ctx.sun) { ctx.sun.color.copy(cur.sunC); ctx.sun.intensity = cur.sunI; }
      if (rm) { rm.color.copy(cur.rC); if (rm.emissive) rm.emissive.copy(cur.rE); }
      postObj.bloom = cur.bloom; postObj.saturation = cur.sat; postObj.contrast = cur.con; postObj.exposure = cur.exp; postObj.tint = cur.tint;
      try { ctx.setPost(postObj); } catch (e) {}
    }
    call(ctx, 'setPost', { bloomThreshold: 0.72, vignette: 0.4, grain: 0.02, aberration: 0.002, speedBlur: 0.3, rays: 0.25 });
    apply();

    /* ---- title card */
    var card = document.createElement('div'), cardSub = document.createElement('div'), cardMain = document.createElement('div');
    card.style.cssText = 'position:fixed;left:0;right:0;top:30%;text-align:center;pointer-events:none;z-index:60;opacity:0;font-family:var(--font,sans-serif);color:#eaf6ff;text-shadow:0 0 18px rgba(80,180,255,.9),0 2px 4px #000;letter-spacing:.18em;text-transform:uppercase;';
    cardSub.style.cssText = 'font-size:clamp(14px,2vw,26px);opacity:.85;margin-bottom:.4em;';
    cardMain.style.cssText = 'font-size:clamp(26px,5vw,68px);font-weight:700;';
    card.appendChild(cardSub); card.appendChild(cardMain); document.body.appendChild(card);
    var cardT0 = -1, cardOp = -1;
    function showCard(si, t) {
      cardSub.textContent = 'STAGE ' + (si + 1) + ' / ' + NS; cardMain.textContent = String(stg(si).name || ('SECTOR ' + (si + 1))).toUpperCase(); cardT0 = t;
    }

    /* ---- shared particles */
    var PMAX = 400, ppos = new Float32Array(PMAX * 3), pg = keep(new T.BufferGeometry()), R = 1800, D = R * 2, rnd = ctx.rnd || Math.random;
    for (i = 0; i < PMAX * 3; i++) ppos[i] = (rnd() - 0.5) * D;
    pg.setAttribute('position', new T.BufferAttribute(ppos, 3));
    var pmat = keep(new T.PointsMaterial({ size: 30, map: keep(dotTex()), color: 0xffffff, transparent: true, opacity: 0.8, depthWrite: false, blending: T.AdditiveBlending, sizeAttenuation: true, fog: false }));
    var pts = new T.Points(pg, pmat); pts.frustumCulled = false; call(ctx, 'add', pts);
    pg.setDrawRange(0, 100);

    /* ---- per-frame */
    var stage = -1, tStart = -1e9, lastT = 0, fading = false, lastVis = '';
    var probeT = -1e9, probeP = 0; /* run progress, sampled at 10 Hz (state() allocates an object per call) */
    function setVis(s) {
      for (var q = 0; q < NS; q++) groups[q].visible = (q === s || q === s + 1 || (fading && q === s - 1) || (fading && q === stage && false));
    }
    function setStage(s, t) {
      from = snap(cur); tgt = targets[s]; tStart = t; fading = stage >= 0; var prev = stage; stage = s; setVis(s);
      if (prev >= 0 && prev !== s) { if (prev < s) groups[prev].visible = true; showCard(s, t); } else if (prev < 0) showCard(s, t);
    }
    function mix(a, b, k) { cur[a].copy(from[a]).lerp(tgt[a], k); }
    call(ctx, 'addAnimated', function (t, dt) {
      if (dead) return; dt = dt || 0.016;
      var p = 0, s;
      if (t - probeT >= 0.1) { probeT = t; var st = gst(); probeP = st && st.FINISH0 > 0 ? st.curIdx / st.FINISH0 : 0; }
      p = probeP; p = p < 0 ? 0 : p > 1 ? 1 : p; s = Math.min(NS - 1, (p * NS) | 0);
      if (s !== stage) setStage(s, t);
      var k = (t - tStart) / FADE;
      if (k < 1) {
        var e = k < 0 ? 0 : k * k * (3 - 2 * k);
        mix('sTop', 0, e); mix('sMid', 0, e); mix('sBot', 0, e); mix('fog', 0, e); mix('hSky', 0, e); mix('hGnd', 0, e); mix('sunC', 0, e); mix('rC', 0, e); mix('rE', 0, e); mix('pC', 0, e);
        cur.fogN = lerp(from.fogN, tgt.fogN, e); cur.fogF = lerp(from.fogF, tgt.fogF, e); cur.hInt = lerp(from.hInt, tgt.hInt, e); cur.sunI = lerp(from.sunI, tgt.sunI, e);
        cur.bloom = lerp(from.bloom, tgt.bloom, e); cur.sat = lerp(from.sat, tgt.sat, e); cur.con = lerp(from.con, tgt.con, e); cur.exp = lerp(from.exp, tgt.exp, e);
        cur.tint[0] = lerp(from.tint[0], tgt.tint[0], e); cur.tint[1] = lerp(from.tint[1], tgt.tint[1], e); cur.tint[2] = lerp(from.tint[2], tgt.tint[2], e);
        cur.pSize = lerp(from.pSize, tgt.pSize, e); cur.pCount = lerp(from.pCount, tgt.pCount, e); cur.pSpeed = lerp(from.pSpeed, tgt.pSpeed, e);
        cur.vx = lerp(from.vx, tgt.vx, e); cur.vy = lerp(from.vy, tgt.vy, e); cur.vz = lerp(from.vz, tgt.vz, e); cur.sway = lerp(from.sway, tgt.sway, e);
        apply();
      } else if (fading) {
        fading = false; setVis(stage); cur.tint[0] = tgt.tint[0]; cur.tint[1] = tgt.tint[1]; cur.tint[2] = tgt.tint[2];
        cur.fogN = tgt.fogN; cur.fogF = tgt.fogF; cur.hInt = tgt.hInt; cur.sunI = tgt.sunI; cur.bloom = tgt.bloom; cur.sat = tgt.sat; cur.con = tgt.con; cur.exp = tgt.exp;
        cur.pSize = tgt.pSize; cur.pCount = tgt.pCount; cur.pSpeed = tgt.pSpeed; cur.vx = tgt.vx; cur.vy = tgt.vy; cur.vz = tgt.vz; cur.sway = tgt.sway;
        apply(); call(ctx, 'setSky', [cur.sTop.r, cur.sTop.g, cur.sTop.b], [cur.sMid.r, cur.sMid.g, cur.sMid.b], [cur.sBot.r, cur.sBot.g, cur.sBot.b], 0.9);
        if (ctx.fog) { ctx.fog.color.copy(cur.fog); }
      }
      /* title card: fade in 0.5s, hold, fade out 0.8s */
      if (cardT0 >= 0) {
        var ct = t - cardT0, op = ct < 0.5 ? ct / 0.5 : ct < CARD - 0.8 ? 1 : (CARD - ct) / 0.8;
        if (op < 0) op = 0; if (ct > CARD) { op = 0; cardT0 = -1; }
        op = Math.round(op * 50) / 50;
        if (op !== cardOp) { cardOp = op; card.style.opacity = op; card.style.transform = 'scale(' + (1 + (1 - op) * 0.06) + ')'; }
      }
      /* particles */
      var cp = ctx.camera ? ctx.camera.position : null, n = cur.pCount | 0;
      pmat.color.copy(cur.pC); pmat.size = cur.pSize; pmat.opacity = n > 0 && (cur.vx || cur.vy || cur.vz || cur.sway) ? 0.8 : 0.0;
      pg.setDrawRange(0, n);
      if (cp && n > 0) {
        var sp = cur.pSpeed, sw = cur.sway;
        for (var j = 0; j < n; j++) {
          var q3 = j * 3, ph = j * 1.7;
          ppos[q3] += (cur.vx * sp + Math.sin(t * 0.7 + ph) * sw) * dt;
          ppos[q3 + 1] += cur.vy * sp * dt;
          ppos[q3 + 2] += (cur.vz * sp + Math.cos(t * 0.6 + ph) * sw) * dt;
          ppos[q3] = cp.x + ((ppos[q3] - cp.x + R) % D + D) % D - R;
          ppos[q3 + 1] = cp.y + ((ppos[q3 + 1] - cp.y + R) % D + D) % D - R;
          ppos[q3 + 2] = cp.z + ((ppos[q3 + 2] - cp.z + R) % D + D) % D - R;
        }
        pg.attributes.position.needsUpdate = true;
      }
    });

    return function () {
      dead = true;
      try { if (card.parentNode) card.parentNode.removeChild(card); } catch (e) {}
      if (rm) { try { rm.emissiveMap = null; rm.needsUpdate = true; } catch (e) {} }
      groups.forEach(function (g) {
        try {
          if (g.parent) g.parent.remove(g);
          g.traverse(function (o) {
            if (o.geometry) try { o.geometry.dispose(); } catch (e) {}
            var ms = o.material ? (Array.isArray(o.material) ? o.material : [o.material]) : [];
            ms.forEach(function (m) { try { for (var kk in m) { if (m[kk] && m[kk].isTexture) m[kk].dispose(); } m.dispose(); } catch (e) {} });
            if (o.isInstancedMesh && o.dispose) try { o.dispose(); } catch (e) {}
          });
        } catch (e) {}
      });
      groups.length = 0;
      for (var q = 0; q < disposables.length; q++) { try { disposables[q].dispose(); } catch (e) {} }
      disposables.length = 0;
    };
  }

  (window.ThemePack = window.ThemePack || []).push({ id: 'galaxy', name: 'Galactic Odyssey', apply: themeGalaxy });
})();
