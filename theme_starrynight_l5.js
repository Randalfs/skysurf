/* INSIDE A VAN GOGH - detail layer 5 (cohesion and polish), wrapped around the base theme 'starrynight'.
   Adds: a refined impasto ramp surface (cream ground, cobalt and gold flow-field strokes, with a matching normal map
   and a roughness map from the same paint), a brighter and more readable light, tone and fog setup, dense meadow,
   wheat and corn ground cover grown in clumps, mid-distance cypress copses with bushy skirts, painted hamlets with
   flower gardens and stump yards, and rock fields on the far side of the valley.
   Every instance is checked against ALL track points: its centre is at least 2650 units plus its model's real
   footprint radius (derived from the pack's width and height, scaled to the placed height) from the course, so nothing sits in the flight corridor, and it stands on the painted floor (same height
   formula as the base floor, never above the track). Built from the CC0 Quaternius Nature pack through NatureKit
   geometry: one InstancedMesh per model and track third (at most about 45 draws), wind sway in the vertex shader,
   MeshStandard PBR materials with vertex colours, no shadows, no per-frame allocation. Every texture, material and
   mesh is disposed when the theme is left. Mark nothing as noClear. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'starrynight') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('starrynight l5', e); }
    return function () { try { if (typeof d1 === 'function') d1(); } catch (e) {} try { if (typeof d2 === 'function') d2(); } catch (e) {} };
  };

  var PI = Math.PI, PACK = 'starrynight', HW = 16000, CLEAR = 2650, CH = 3;

  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function cv(w, h) {
    try { var c = document.createElement('canvas'); c.width = w; c.height = h; var g = c.getContext('2d'); return g ? { c: c, g: g } : null; } catch (e) { return null; }
  }
  function call(ctx, name) {
    var a = Array.prototype.slice.call(arguments, 2);
    try { if (ctx && typeof ctx[name] === 'function') return ctx[name].apply(ctx, a); } catch (e) {}
  }

  /* impasto ramp albedo: cream ground, soft tonal blotches (gold, cobalt, olive), flow-field strokes, dabs and grain.
     Strokes are drawn with wrap copies so the tile is seamless. */
  function rampCanvas() {
    var o = cv(512, 512); if (!o) return null;
    var g = o.g, rnd = prng(9191), i, x, y, a, L, v, dx, dy, ox, oy, rr, hue, col, gr;
    g.fillStyle = 'rgb(234,226,204)'; g.fillRect(0, 0, 512, 512);
    for (i = 0; i < 120; i++) {
      x = rnd() * 512; y = rnd() * 512; rr = 40 + rnd() * 90; hue = rnd();
      col = hue < 0.45 ? '255,208,70' : hue < 0.75 ? '52,96,190' : '140,160,70';
      gr = g.createRadialGradient(x, y, 0, x, y, rr);
      gr.addColorStop(0, 'rgba(' + col + ',' + (0.16 + rnd() * 0.14).toFixed(3) + ')');
      gr.addColorStop(1, 'rgba(' + col + ',0)');
      g.fillStyle = gr;
      for (dx = -512; dx <= 512; dx += 512) for (dy = -512; dy <= 512; dy += 512) g.fillRect(x + dx - rr, y + dy - rr, rr * 2, rr * 2);
    }
    g.lineCap = 'round';
    for (i = 0; i < 900; i++) {
      x = rnd() * 512; y = rnd() * 512;
      a = (Math.sin(x * 0.021) + Math.cos(y * 0.017)) * PI * 0.9 + (rnd() - 0.5) * 0.45;
      L = 12 + rnd() * 26; v = 196 + (rnd() * 56 | 0);
      g.strokeStyle = 'rgba(' + v + ',' + (v - 6) + ',' + (v - 24) + ',' + (0.22 + rnd() * 0.4).toFixed(3) + ')';
      g.lineWidth = 2 + rnd() * 6;
      for (dx = -512; dx <= 512; dx += 512) for (dy = -512; dy <= 512; dy += 512) {
        ox = x + dx; oy = y + dy;
        g.beginPath(); g.moveTo(ox, oy);
        g.quadraticCurveTo(ox + Math.cos(a) * L * 0.5 + (rnd() - 0.5) * 5, oy + Math.sin(a) * L * 0.5, ox + Math.cos(a) * L, oy + Math.sin(a) * L);
        g.stroke();
      }
    }
    for (i = 0; i < 160; i++) {   /* short bright and deep dabs on top of the strokes */
      x = rnd() * 512; y = rnd() * 512; a = rnd() * PI;
      g.strokeStyle = i % 3 ? 'rgba(46,84,176,0.28)' : 'rgba(255,250,226,0.55)';
      g.lineWidth = 3 + rnd() * 4;
      g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * 16, y + Math.sin(a) * 16); g.stroke();
    }
    for (i = 0; i < 2400; i++) {  /* fine canvas grain */
      x = (rnd() * 512) | 0; y = (rnd() * 512) | 0;
      g.fillStyle = rnd() < 0.5 ? 'rgba(40,40,60,0.10)' : 'rgba(255,255,240,0.14)';
      g.fillRect(x, y, 1 + ((rnd() * 2) | 0), 1 + ((rnd() * 2) | 0));
    }
    return o.c;
  }
  /* normal map from the albedo luminance (strokes read as ridges of paint) */
  function normalFromCanvas(src) {
    var W = src.width, H = src.height, d = src.getContext('2d').getImageData(0, 0, W, H).data, out = cv(W, H);
    if (!out) return null;
    var od = out.g.createImageData(W, H), od4 = od.data, hgt = new Float32Array(W * H), i, x, y;
    for (i = 0; i < W * H; i++) hgt[i] = (d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11) / 255;
    for (y = 0; y < H; y++) for (x = 0; x < W; x++) {
      var xl = (x + W - 1) % W, xr = (x + 1) % W, yu = (y + H - 1) % H, yd = (y + 1) % H;
      var gx = (hgt[y * W + xr] - hgt[y * W + xl]) * 3.0, gy = (hgt[yd * W + x] - hgt[yu * W + x]) * 3.0;
      var nx = -gx, ny = -gy, nz = 1, l = Math.sqrt(nx * nx + ny * ny + nz * nz), j = (y * W + x) * 4;
      od4[j] = (nx / l * 0.5 + 0.5) * 255; od4[j + 1] = (ny / l * 0.5 + 0.5) * 255; od4[j + 2] = (nz / l * 0.5 + 0.5) * 255; od4[j + 3] = 255;
    }
    out.g.putImageData(od, 0, 0);
    return out.c;
  }
  /* roughness map from the same paint: thick cobalt and gold strokes read glossier, bare ground rougher */
  function roughCanvas(src) {
    var W = src.width, H = src.height, d = src.getContext('2d').getImageData(0, 0, W, H).data, o = cv(W, H);
    if (!o) return null;
    var od = o.g.createImageData(W, H), out = od.data, i;
    for (i = 0; i < W * H; i++) {
      var lum = (d[i * 4] * 0.3 + d[i * 4 + 1] * 0.59 + d[i * 4 + 2] * 0.11) / 255;
      var v = Math.round((0.62 + 0.34 * (1 - lum)) * 255);
      out[i * 4] = v; out[i * 4 + 1] = v; out[i * 4 + 2] = v; out[i * 4 + 3] = 255;
    }
    o.g.putImageData(od, 0, 0);
    return o.c;
  }

  function build(ctx) {
    var T = ctx.THREE || window.THREE, AR = ctx.path || [], M = AR.length;
    if (!T || !ctx.scene || M < 8 || !window.NatureKit || !window.NaturePacks || !window.NaturePacks[PACK]) return null;
    var NK = window.NatureKit, rnd = prng(5505), alive = true, disposables = [], objs = [], groups = [], pend = {}, fr = 0, i, k;
    var uT = { value: 0 }, dm = new T.Object3D(), col = new T.Color(), camRef = ctx.camera;
    function keep(x) { disposables.push(x); return x; }
    try {

    /* ---------- ramp surface: paint albedo, matching normal and roughness (new maps owned here, roughness restored on exit) */
    var rm = ctx.rampMat, prevRough = rm ? (rm.roughnessMap || null) : null;
    var rc = rampCanvas(), nc = rc ? normalFromCanvas(rc) : null, roc = rc ? roughCanvas(rc) : null;
    if (rm && rc && nc && roc) {
      var pm = rm.map, pn = rm.normalMap;
      call(ctx, 'setRampMaps', { map: rc, normalMap: nc, roughnessMap: roc, normalScale: [0.8, 0.8] });
      if (rm.map && rm.map !== pm) keep(rm.map);
      if (rm.normalMap && rm.normalMap !== pn) keep(rm.normalMap);
      if (rm.roughnessMap && rm.roughnessMap !== prevRough) keep(rm.roughnessMap);
    }

    /* ---------- light, tone and fog: bright, hyperreal and readable (the sky dome and paint stay as the base set them) */
    call(ctx, 'setLights', { hemi: 1.4, sun: 1.5, sunColor: 0xfff1cc, hemiSky: 0xbfe0ff, hemiGround: 0xeacb7a });
    call(ctx, 'setTone', 1.16, 'aces');
    call(ctx, 'setPost', { saturation: 1.26, contrast: 1.06, bloom: 0.42, bloomThreshold: 0.86 });
    if (ctx.fog && ctx.fog.color) ctx.fog.color.setRGB(0.44, 0.62, 0.92);   /* matches the painted sky mid tone, so far scenery melts into it */

    /* ---------- track clearance: nearest course index if the spot clears every track point by `need`, else -1 */
    var PX = new Float64Array(M), PZ = new Float64Array(M);
    for (i = 0; i < M; i++) { PX[i] = AR[i].p[0]; PZ[i] = AR[i].p[2]; }
    function track(x, z, need) {
      var r2 = need * need, best = 1e30, bi = 0, dx, dz, d, n;
      for (n = 0; n < M; n++) {
        dx = PX[n] - x; dz = PZ[n] - z; d = dx * dx + dz * dz;
        if (d < r2) return -1;
        if (d < best) { best = d; bi = n; }
      }
      return bi;
    }
    /* a random anchor lat0..lat1 units to one side of a random course frame */
    function anchor(lat0, lat1) {
      var Q = AR[(rnd() * M) | 0], s = rnd() < 0.5 ? -1 : 1, lat = s * (lat0 + rnd() * (lat1 - lat0));
      return { x: Q.p[0] + Q.r[0] * lat, z: Q.p[2] + Q.r[2] * lat };
    }
    /* weighted pick from [{id, w, h:[min,max]}] */
    function pick(tab) {
      var tot = 0, r, j;
      for (j = 0; j < tab.length; j++) tot += tab[j].w;
      r = rnd() * tot;
      for (j = 0; j < tab.length; j++) { r -= tab[j].w; if (r <= 0) return tab[j]; }
      return tab[tab.length - 1];
    }
    /* queue one instance: the floor height follows the base painted floor (1600 under the course, sagging towards the edges, same wave term) */
    function put(id, x, z, hgt, bi, sway, dbl, jit, yaw) {
      var g = NK.geometry(PACK, id); if (!g) return;
      var fq = Math.min(M - 1, Math.round(bi / 3) * 3), Q = AR[fq];
      var lat = (x - Q.p[0]) * Q.r[0] + (z - Q.p[2]) * Q.r[2], fs = Math.max(-1, Math.min(1, lat / HW));
      var jj = (Math.sin(fq * 0.37 + fs * 5) + Math.sin(fq * 0.11 - fs * 9)) * 180;
      var y = Q.p[1] - 1600 - Math.abs(fs) * 600 + jj - 20;
      dm.position.set(x, y, z);
      dm.rotation.set((rnd() - 0.5) * 0.12, yaw == null ? rnd() * PI * 2 : yaw, (rnd() - 0.5) * 0.12);
      dm.scale.setScalar(hgt / Math.max(0.01, g.userData.h)); dm.updateMatrix();
      var b = pend[id] || (pend[id] = { sway: sway, dbl: dbl, ch: [[], [], []] });
      b.ch[Math.min(CH - 1, Math.floor(bi / M * CH))].push({ m: dm.matrix.clone(), j: 1 - rnd() * jit });
    }
    /* clearance for one model at height h: CLEAR plus its real footprint radius (max extent, scaled to h, with a margin for random yaw) */
    function clr(id, h) {
      var g = NK.geometry(PACK, id), mh = g ? g.userData.h : 1, mw = g ? g.userData.w : 1;
      return CLEAR + h / Math.max(0.01, mh) * Math.max(mw, mh);
    }
    /* one placed item around an anchor: rejected (skipped) if it would sit too close to the course */
    function item(spec, ax, az, spread, hgt, sway, dbl, jit, yaw, cx, cz) {
      var a = rnd() * PI * 2, r = spread * Math.sqrt(rnd());
      var x = (cx != null ? cx : ax) + Math.cos(a) * r, z = (cz != null ? cz : az) + Math.sin(a) * r;
      var h = hgt[0] + rnd() * (hgt[1] - hgt[0]);
      var bi = track(x, z, clr(spec, h));
      if (bi < 0) return false;
      put(spec, x, z, h, bi, sway, dbl, jit, yaw);
      return true;
    }

    /* ---------- dense ground cover: clumped meadows, wheat strips and corn/sunflower rows (near-mid, 3300-5600 out) */
    var MEADOW = [{ id: 'Grass', w: 0.55, h: [70, 110] }, { id: 'Flowers', w: 0.3, h: [110, 160] }, { id: 'Bush_1', w: 0.15, h: [120, 170] }];
    var WHEAT = [{ id: 'Wheat', w: 0.7, h: [140, 185] }, { id: 'Flowers', w: 0.15, h: [110, 150] }, { id: 'Corn_1', w: 0.15, h: [230, 300] }];
    var CORN = [{ id: 'Corn_1', w: 0.45, h: [230, 300] }, { id: 'Flowers', w: 0.55, h: [110, 160] }];
    var KINDS = [{ tab: MEADOW, n: [14, 26], sp: [300, 480], c: 60, sway: 0.06, dbl: true, jit: 0.14 },
                 { tab: WHEAT, n: [18, 32], sp: [380, 560], c: 50, sway: 0.07, dbl: true, jit: 0.12 },
                 { tab: CORN, n: [12, 22], sp: [260, 420], c: 30, sway: 0.05, dbl: true, jit: 0.1 }];
    for (k = 0; k < KINDS.length; k++) {
      var K = KINDS[k];
      for (var cc = 0; cc < K.c; cc++) {
        var A = anchor(3300, 5600), cnt = K.n[0] + ((rnd() * (K.n[1] - K.n[0] + 1)) | 0), sp = K.sp[0] + rnd() * (K.sp[1] - K.sp[0]);
        for (var m = 0; m < cnt; m++) {
          var e = pick(K.tab);
          item(e.id, A.x, A.z, sp, e.h, K.sway, K.dbl, K.jit, null);
        }
      }
    }

    /* ---------- mid-distance cypress copses with bushy skirts (5600-10500 out): tall silhouettes that give the valley depth */
    var TREES = [{ id: 'PineTree_2', w: 1 }, { id: 'PineTree_3', w: 1 }, { id: 'PineTree_4', w: 1 }, { id: 'CommonTree_4', w: 0.8 }, { id: 'tree-high', w: 0.7 }];
    for (var cp = 0; cp < 26; cp++) {
      var C = anchor(5600, 10500), nt = 5 + ((rnd() * 5) | 0);
      for (var tt = 0; tt < nt; tt++) item(pick(TREES).id, C.x, C.z, 420, [480, 820], 0.03, false, 0.1, null);
      for (var sk = 0; sk < 6; sk++) item('Bush_1', C.x, C.z, 620, [120, 170], 0.02, false, 0.1, null);
      for (var gs = 0; gs < 6; gs++) item('Grass', C.x, C.z, 640, [70, 100], 0.06, true, 0.14, null);
    }

    /* ---------- painted hamlets (7200-11500 out): cottages sharing one orientation, flower gardens and a stump yard */
    var COTTAGE = [{ id: 'cottage-a', w: 1 }, { id: 'cottage-b', w: 1 }];
    for (var hm = 0; hm < 6; hm++) {
      var H = anchor(7200, 11500), hyaw = rnd() * PI * 2, nh = 3 + ((rnd() * 3) | 0);
      for (var hc = 0; hc < nh; hc++) {
        var ca = rnd() * PI * 2, cr = 260 + rnd() * 160, hx = H.x + Math.cos(ca) * cr, hz = H.z + Math.sin(ca) * cr;
        var hh = 380 + rnd() * 60, cid = pick(COTTAGE).id, hb = track(hx, hz, clr(cid, hh));
        if (hb >= 0) put(cid, hx, hz, hh, hb, 0, false, 0.05, hyaw + (rnd() - 0.5) * 0.12);
      }
      for (var hf = 0; hf < 8; hf++) item('Flowers', H.x, H.z, 480, [110, 150], 0.05, true, 0.14, null);
      for (var hg = 0; hg < 6; hg++) item('Grass', H.x, H.z, 500, [70, 100], 0.06, true, 0.14, null);
      for (var hs = 0; hs < 2; hs++) item('TreeStump', H.x, H.z, 420, [90, 130], 0, false, 0.1, null);
    }

    /* ---------- rock fields on the far side of the valley (6000-12000 out): clusters of boulders and slabs */
    var ROCKS = [{ id: 'Rock_1', w: 1 }, { id: 'Rock_4', w: 0.8 }];
    for (var rf = 0; rf < 18; rf++) {
      var R = anchor(6000, 12000), nr = 4 + ((rnd() * 4) | 0);
      for (var rr2 = 0; rr2 < nr; rr2++) item(pick(ROCKS).id, R.x, R.z, 320, [110, 240], 0, false, 0.08, null);
    }

    /* ---------- build the instanced meshes: one per model and track third, shared Standard material per model */
    function makeMat(sway, dbl) {
      var mt = keep(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0, side: dbl ? T.DoubleSide : T.FrontSide }));
      mt.onBeforeCompile = function (s) {
        s.uniforms.uT = uT; s.uniforms.uSway = { value: sway };
        s.vertexShader = 'uniform float uT; uniform float uSway;\n' + s.vertexShader.replace('#include <begin_vertex>',
          '#include <begin_vertex>\n#ifdef USE_INSTANCING\n vec3 ip = instanceMatrix[3].xyz;\n#else\n vec3 ip = vec3(0.0);\n#endif\n float hh = max(position.y, 0.0); hh *= hh;\n transformed.x += sin(uT * 1.4 + ip.x * .0023 + ip.z * .0017) * hh * uSway;\n transformed.z += cos(uT * 1.1 + ip.z * .002) * hh * uSway * .7;');
      };
      mt.customProgramCacheKey = function () { return 'sn5sway' + sway + (dbl ? 'd' : 'f'); };
      return mt;
    }
    var GROUND = { Grass: 1, Flowers: 1, Wheat: 1, Corn_1: 1, Bush_1: 1 };
    Object.keys(pend).forEach(function (id) {
      var P = pend[id], g = NK.geometry(PACK, id); if (!g) return;
      var mat = makeMat(P.sway, P.dbl), far = GROUND[id] ? 7000 : 16000;
      for (var ch = 0; ch < CH; ch++) {
        var L = P.ch[ch]; if (!L.length) continue;
        var im = new T.InstancedMesh(g, mat, L.length), q;
        for (q = 0; q < L.length; q++) {
          im.setMatrixAt(q, L[q].m);
          var jv = L[q].j; im.setColorAt(q, col.setRGB(jv, jv, jv));
        }
        im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
        im.castShadow = false; im.receiveShadow = false;
        im.computeBoundingSphere();
        ctx.add(im); objs.push(im);
        groups.push({ m: im, c: im.boundingSphere.center, r: im.boundingSphere.radius, far: far });
      }
    });
    pend = null;

    /* wind time, and hide whole clumps beyond their range every 12 frames (same budget as NatureKit) */
    if (ctx.addAnimated) ctx.addAnimated(function (t) {
      if (!alive) return;
      uT.value = t;
      if (camRef && (fr++ % 12) === 0) {
        var p = camRef.position;
        for (var gi = 0; gi < groups.length; gi++) { var gp = groups[gi]; gp.m.visible = gp.c.distanceTo(p) - gp.r < gp.far; }
      }
    });

    } catch (e) { console.error("starrynight l5", e); }
    return function () {
      alive = false;
      for (var o = 0; o < objs.length; o++) {
        try { if (objs[o].parent) objs[o].parent.remove(objs[o]); } catch (e) {}
        try { objs[o].dispose(); } catch (e) {}   /* InstancedMesh releases its instance buffers */
      }
      for (var q = 0; q < disposables.length; q++) { try { disposables[q].dispose(); } catch (e) {} }
      try { if (rm) { rm.roughnessMap = prevRough; rm.needsUpdate = true; } } catch (e) {}
      objs.length = 0; disposables.length = 0; groups.length = 0;
    };
  }
})();
