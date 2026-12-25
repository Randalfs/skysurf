/* MUNDO DE BLOQUES (id 'minecraft'): a warm valley built of big toy blocks. A river runs under the track, block hills with waterfalls stand on both sides,
   and beyond the finish stands one giant golden tree on a mountain. Uses ToyKit (theme_fortnite_l1.js). Files l1 to l4 and arena of this world are empty now.
   Its own look: smooth blocks twice as wide as high, in layers like a cake (cream, apricot, coral, plum), with a light edge on top. No pixel pictures. */
(function () {
  'use strict';
  var T = window.THREE; if (!T) return;
  var K = null, C = null, CELL = 760, BIG = CELL * 3, STEP = 380, LOW = 3700;
  function colours() { var r = K.rgb; return { grass: [r(0x9bd84a), r(0x86cf47), r(0xb2de55), r(0x74c24b)], far: [r(0x8fd050), r(0x7cc552)], sand: r(0xffe6a8), snow: r(0xfffaf0), layer: [r(0xffdf9e), r(0xf9b978), r(0xee8f6c), r(0xc96f74), r(0x99608a)], water: r(0x3cc4e0), foam: r(0xeafcff), trunk: r(0x9c6446), trunkD: r(0x74473f), cloud: r(0xffffff),
    trees: [[r(0x2d9a58), r(0x56c05a)], [r(0x2a8f6a), r(0x4bbd7e)], [r(0x4aa646), r(0x86d04c)]], happy: [[r(0xe8823a), r(0xffb648)], [r(0xe0607c), r(0xff9aa0)]] }; }
  function hash(a, b) { var h = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return h - Math.floor(h); }
  function noise(x, y) { var a = Math.floor(x), b = Math.floor(y), u = x - a, v = y - b; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); return (hash(a, b) * (1 - u) + hash(a + 1, b) * u) * (1 - v) + (hash(a, b + 1) * (1 - u) + hash(a + 1, b + 1) * u) * v; }

  /* the height of the land. It follows the track downhill, rises to the sides, and stays low wherever a rider looks along the track */
  function valley(W) {
    var pts = [], i, caps = new Map(), key = function (a, b) { return a * 65536 + b; }, G = {};
    for (i = -36; i < W.n + 40; i += 5) pts.push(W.at(i, 0, 0));
    var cap = function (x, z, y, r) { for (var a = Math.floor((x - r) / CELL); a <= Math.floor((x + r) / CELL); a++) for (var b = Math.floor((z - r) / CELL); b <= Math.floor((z + r) / CELL); b++) { var k = key(a, b), o = caps.get(k); if (o === undefined || o > y) caps.set(k, y); } };
    W.L.forEach(function (p) { cap(p[0], p[2], p[1] - 2700, 2900); });
    W.seg.forEach(function (s) { for (var t = 0; t <= 1; t += .1) cap(s[0] + (s[3] - s[0]) * t, s[2] + (s[5] - s[2]) * t, s[1] + (s[4] - s[1]) * t - 1150, 800); });
    G.cap = function (x, z) { var o = caps.get(key(Math.floor(x / CELL), Math.floor(z / CELL))); return o === undefined ? 1e9 : o; };
    G.raw = function (x, z, size) {
      var m = 1e18, w = 0, y = 0, lo = 1e9; for (var i = 0; i < pts.length; i++) { var p = pts[i], a = p[0] - x, b = p[2] - z, d = a * a + b * b; if (d < m) m = d; var q = 1 / (d + 4e6); q *= q; w += q; y += q * p[1]; if (d < 2.2e7 && p[1] < lo) lo = p[1]; }
      var D = Math.sqrt(m), base = y / w - LOW; if (lo < 1e8) base = Math.min(base, lo - LOW);
      var h = base + K.smooth(1500, 5200, D) * 900 + K.smooth(3400, 12500, D) * (600 + 9500 * Math.pow(noise(x / 5600 + 31, z / 5600 + 7), 1.7)) + K.smooth(2600, 7000, D) * (noise(x / 2100, z / 2100) - .4) * 2200 + K.smooth(13000, 30000, D) * 2600 * noise(x / 9000, z / 9000);
      if (D > 4000) h = Math.floor(h / (STEP * 5)) * STEP * 5 + Math.floor(noise(x / 1500 + 5, z / 1500) * 3) * STEP; /* high steps: cliffs for the waterfalls */
      if (size === CELL) h = Math.min(h, G.cap(x, z)); else { var r = size / 2 + 60; for (var u = -r; u <= r; u += CELL * .9) for (var v = -r; v <= r; v += CELL * .9) h = Math.min(h, G.cap(x + u, z + v)); }
      var river = D < 620 + 260 * noise(x / 1700, z / 1700) && size === CELL; return { h: Math.floor(river ? (Math.min(base, h)) / STEP - .01 : h / STEP) * STEP - (river ? 190 : 0), D: D, river: river, base: base };
    };
    return G;
  }
  function land(W, near, far) {
    var G = valley(W), S = new Map(), b = W.box, k = function (a, c) { return a * 65536 + c; }, NEAR = 11500, OUT = 34000, tops = [], x0 = Math.floor((b[0] - OUT) / BIG), x1 = Math.ceil((b[2] + OUT) / BIG), z0 = Math.floor((b[1] - OUT) / BIG), z1 = Math.ceil((b[3] + OUT) / BIG), i, j, u, v, ends = [W.at(-30, 0, 0), W.at(W.n + 34, 0, 0)];
    var dist = function (x, z) { var d = W.dist(x, z); ends.forEach(function (e) { d = Math.min(d, Math.hypot(e[0] - x, e[2] - z)); }); return d; };
    /* big blocks far away, each of them nine small ones near the track */
    for (i = x0; i < x1; i++) for (j = z0; j < z1; j++) { var cx = (i + .5) * BIG, cz = (j + .5) * BIG, D = dist(cx, cz); if (D > OUT) continue; if (D > NEAR) { var g = G.raw(cx, cz, BIG); g.big = true; for (u = 0; u < 3; u++) for (v = 0; v < 3; v++) S.set(k(i * 3 + u, j * 3 + v), g); g.i = i; g.j = j; tops.push(g); } else for (u = 0; u < 3; u++) for (v = 0; v < 3; v++) { var q = G.raw((i * 3 + u + .5) * CELL, (j * 3 + v + .5) * CELL, CELL); q.i = i * 3 + u; q.j = j * 3 + v; S.set(k(q.i, q.j), q); tops.push(q); } }
    var level = Math.min.apply(null, tops.map(function (t) { return t.h; })) - 2000;
    tops.forEach(function (t) {
      var s = t.big ? BIG : CELL, x = t.i * s, z = t.j * s, y = t.h, B = (t.big ? far : near).at(x, z), h = hash(t.i, t.j), kind = t.river ? 255 : 0, c = t.river ? C.water : t.big ? C.far[h < .5 ? 0 : 1] : C.grass[Math.floor(h * h * 4)], high = y - t.base; t.c = c;
      if (!t.river && high > 5600) c = C.snow; else if (!t.river && !t.big && t.D < 1500 + 500 * noise(x / 1500, z / 1500) && high < 900) c = C.sand; t.top = c;
      var a = B.corner(x, y, z, 0, 1, 0, c, kind); B.corner(x, y, z + s, 0, 1, 0, c, kind); B.corner(x + s, y, z + s, 0, 1, 0, c, kind); B.corner(x + s, y, z, 0, 1, 0, c, kind); B.i.push(a, a + 1, a + 2, a, a + 2, a + 3);
      [[-1, 0], [1, 0], [0, -1], [0, 1]].forEach(function (d) { /* sides, only where the neighbour is lower. A big block looks at three small neighbours */
        for (var q = 0; q < (t.big ? 3 : 1); q++) {
          var ni = t.big ? t.i * 3 + (d[0] < 0 ? -1 : d[0] > 0 ? 3 : q) : t.i + d[0], nj = t.big ? t.j * 3 + (d[1] < 0 ? -1 : d[1] > 0 ? 3 : q) : t.j + d[1], n = S.get(k(ni, nj)), f = n ? n.h : level; if (f >= y) continue; if (t.big && n && n.big && q) continue;
          var w = t.big && n && n.big ? BIG : CELL, m = t.big ? (n && n.big ? 0 : q) * CELL : 0, X0, Z0, X1, Z1; if (d[0]) { X0 = X1 = x + (d[0] > 0 ? s : 0); Z0 = z + m; Z1 = Z0 + w; if (d[0] > 0) { var e = Z0; Z0 = Z1; Z1 = e; } } else { Z0 = Z1 = z + (d[1] > 0 ? s : 0); X0 = x + m; X1 = X0 + w; if (d[1] < 0) { var e2 = X0; X0 = X1; X1 = e2; } }
          /* one strip for every layer of the cake; the layers lie level through the whole land */
          var yy = y, first = true; while (yy > f) { var g = first && !t.river ? Math.max(f, y - 150) : Math.max(f, (Math.ceil(yy / (STEP * 2)) - 1) * STEP * 2), L = t.river ? C.foam : first ? K.mix(c, C.grass[3], c === C.snow || c === C.sand ? 0 : .7) : C.layer[(((Math.floor(g / (STEP * 2) + .01)) % 5) + 5) % 5], o = B.corner(X0, yy, Z0, d[0], 0, d[1], L, kind); B.corner(X0, g, Z0, d[0], 0, d[1], L, kind); B.corner(X1, g, Z1, d[0], 0, d[1], L, kind); B.corner(X1, yy, Z1, d[0], 0, d[1], L, kind); B.i.push(o, o + 1, o + 2, o, o + 2, o + 3); yy = g; first = false; }
        }
      });
    });
    return { G: G, S: S, tops: tops, get: function (i, j) { return S.get(k(i, j)); } };
  }
  function tree(B, x, y, z, h, rnd, happy, simple) { /* blocks of three sizes, each a bit turned out of line with the others */
    var p = happy ? C.happy[happy - 1] : C.trees[Math.floor(rnd() * 3)], w = h * (.50 + rnd() * .12), hi = K.mix(p[1], C.snow, .12), lo = K.mix(p[0], C.layer[4], .18);
    B.block(x, y, z, h * .14, h * .5, h * .14, C.trunk, C.trunk, C.trunkD, 0, true); B.block(x, y + h * .38, z, w, h * .36, w, p[1], p[0], lo); B.block(x + w * .05, y + h * .74, z - w * .04, w * .62, h * .24, w * .62, hi, p[1], p[0], 0, true); if (simple) return;
    var s = rnd() < .5 ? 1 : -1, u = rnd() < .5 ? 1 : -1; B.block(x + s * w * .52, y + h * .46, z + u * w * .16, w * .42, h * .2, w * .46, p[1], p[0], lo); B.block(x - u * w * .2, y + h * .43, z - s * w * .54, w * .44, h * .22, w * .36, p[1], p[0], lo);
  }
  function cloud(B, x, y, z, s, rnd) { var a = rnd() < .5; [[0, 0, 0, 2.4, .42, 1.2], [-.35, .42, .1, 1.2, .38, .8], [.75, -.1, .35, 1.3, .34, .9], [-1.1, -.05, -.25, 1.0, .3, .8]].forEach(function (q) { B.block(x + (a ? q[0] : q[2]) * s, y + q[1] * s, z + (a ? q[2] : q[0]) * s, (a ? q[3] : q[5]) * s, q[4] * s, (a ? q[5] : q[3]) * s, C.cloud, C.cloud, C.cloud, 64); }); }
  function fall(B, x, y0, y1, z, dx, dz, w) { /* a strip of water in front of a rock wall, foam blocks where it lands */
    var o = 40, a = w / 2, X = x + dx * o, Z = z + dz * o, F = C.foam, i = B.corner(X - dz * -a, y1 + 25, Z - dx * a, dx, 0, dz, C.water, 255); B.corner(X - dz * -a, y0, Z - dx * a, dx, 0, dz, F, 255); B.corner(X + dz * -a, y0, Z + dx * a, dx, 0, dz, F, 255); B.corner(X + dz * -a, y1 + 25, Z + dx * a, dx, 0, dz, C.water, 255); B.i.push(i, i + 2, i + 1, i, i + 3, i + 2);
    for (var k = -1; k < 2; k++) B.block(x + dx * (150 + (k & 1) * 50) + dz * k * w * .36, y0 - 20, z + dz * (150 + (k & 1) * 50) + dx * k * w * .36, w * .34, 150 + (k ? 0 : 90), w * .34, F, F, F, 64, true);
  }
  function landmark() { /* a mountain in steps, a giant golden tree on it, water running down the front */
    var B = new K.Build(), rnd = K.rng(9), R = K.rgb, i, y = -4200, S = [[13000, 1700], [10800, 1500], [8800, 1300], [6800, 1100], [5000, 900]], gold = [R(0xf59a2f), R(0xffc83c)], hi = R(0xffe27a), deep = R(0xd9743a);
    S.forEach(function (s, k) { var L = C.layer[4 - k]; for (var q = 0; q < 4; q++) { var a = (q % 2 ? -1 : 1) * s[0] * .10, b = (q > 1 ? -1 : 1) * s[0] * .10; B.block(a, y, b, s[0] * (.80 - (q % 2) * .12), s[1] - q * 40, s[0] * (.80 - (q > 1 ? .12 : 0)), C.grass[(k + q) % 4], L, K.mix(L, C.layer[4], .25), 0, true); } y += s[1]; if (k < 4) for (i = 0; i < 12; i++) { var e = i / 12 * 6.283 + k, m = Math.max(Math.abs(Math.cos(e)), Math.abs(Math.sin(e))), d = s[0] * .445 / m; tree(B, Math.cos(e) * d, y - 130, Math.sin(e) * d, 900 + rnd() * 500, rnd, i % 6 === 0 ? 2 : 0, true); } });
    B.block(0, y - 100, 0, 1150, 4300, 1150, C.trunk, C.trunk, C.trunkD, 0, true); B.block(700, y - 100, 200, 700, 900, 700, C.trunk, C.trunk, C.trunkD, 0, true); B.block(-650, y - 100, -300, 800, 700, 700, C.trunk, C.trunk, C.trunkD, 0, true); B.block(1100, y + 2300, 0, 1500, 480, 480, C.trunk, C.trunk, C.trunkD); B.block(-1100, y + 1900, 100, 1500, 480, 480, C.trunk, C.trunk, C.trunkD);
    [[0, 3600, 0, 5600, 1900, 5200], [2500, 2700, 500, 3000, 1500, 3000], [-2600, 2300, -300, 3000, 1500, 3000], [300, 2700, 2500, 2900, 1400, 2300], [-200, 2500, -2500, 3000, 1500, 2300], [300, 5400, -100, 4000, 1300, 3800], [-300, 6600, 200, 2400, 900, 2300], [-1900, 4700, 1200, 2100, 1200, 2000], [2000, 4900, -1100, 2000, 1100, 2000]].forEach(function (b) { B.block(b[0], y + b[1], b[2], b[3], b[4], b[5], hi, gold[1], K.mix(gold[0], deep, .4)); });
    [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(function (d) { var h = -4200; S.forEach(function (s, k) { var f = s[0] * .5 + 20; fall(B, d[0] * f, h, h + s[1], d[1] * f, d[0], d[1], 1300); if (k) B.block(d[0] * (f + S[k - 1][0] * .5) / 2, h - 20, d[1] * (f + S[k - 1][0] * .5) / 2, d[0] ? (S[k - 1][0] * .5 - f) + 60 : 1300, 45, d[1] ? (S[k - 1][0] * .5 - f) + 60 : 1300, C.water, C.water, C.water, 255, true); h += s[1]; }); }); return B;
  }
  function rampPicture() { /* calm grey-violet blocks, three soft tones, a kerb of cream and orange blocks on both edges */
    var c = document.createElement('canvas'), g = c.getContext('2d'), W = 512, H = 512, e = 50, s = (W - 2 * e) / 4, r, k, x, y, h = H / 4, tone = ['#8e80a8', '#8879a2', '#9486ae']; c.width = W; c.height = H; g.fillStyle = '#7c6d96'; g.fillRect(0, 0, W, H);
    for (r = -1; r < 5; r++) for (k = 0; k < 4; k++) { x = e + k * s; y = r * h; g.fillStyle = tone[Math.floor(hash(k + 3, (r + 4) % 4 * 7 + 1) * 3)]; g.fillRect(x + 2, y + 2, s - 4, h - 4); g.fillStyle = 'rgba(255,225,215,.10)'; g.fillRect(x + 2, y + 2, s - 4, 7); g.fillRect(x + 2, y + 2, 7, h - 4); g.fillStyle = 'rgba(40,20,50,.14)'; g.fillRect(x + 2, y + h - 9, s - 4, 7); g.fillRect(x + s - 9, y + 2, 7, h - 4); }
    for (r = 0; r < 4; r++) [0, W - e + 4].forEach(function (a) { g.fillStyle = r % 2 ? '#fff3d6' : '#ff9d3c'; g.fillRect(a, r * h, e - 4, h); g.fillStyle = 'rgba(120,50,40,.22)'; g.fillRect(a, r * h + h - 5, e - 4, 5); }); return c;
  }

  var theme = { id: 'minecraft', name: 'Minecraft-like', apply: function (ctx) { K = window.ToyKit; C = C || colours(); return (theme.go = theme.go || K.world('minecraft', make))(ctx); } };
  function make(ctx, W) {
    var rnd = K.rng(4100 + W.n), sun = [.62, .60, -.30], S = K.light({ top: 0x3b9ff0, mid: 0x9bdcfa, low: 0xfbf1dd, sun: sun, warm: [1.10, 1.02, .86], cool: [.56, .56, .74], haze: 31000 });
    ctx.setSky([.23, .62, .94], [.90, .92, .88], [.60, .70, .45], 0); ctx.setSun(sun, { range: 3000, normalBias: 6 }); ctx.setLights({ hemi: 2.5, hemiSky: 0xffffff, hemiGround: 0xffe0c4, sun: 1.6, sunColor: 0xffe4b8 });
    ctx.fog.near = 7000; ctx.fog.far = 40000; ctx.fog.color.setRGB(.984, .945, .867, T.SRGBColorSpace); ctx.streakColor(0xffffff); ctx.setHud({ accent: '#ffb648', accent2: '#8fe04a', text: '#ffffff' });
    W.undo.push(K.ramp(ctx, rampPicture(), { rim: 0xffe9b8, body: 0xc7a9a4 }));
    /* light upper edges of the blocks and softly falling water. Both fade with the distance, so nothing flickers */
    var water = 'if(vC.a>.9){float s=abs(n.y);vec2 q=s>.5?vW.xz:vec2(vW.x+vW.z,vW.y+uTime*900.);vec2 b=floor(q/vec2(190.,s>.5?190.:380.));float h=fract(sin(dot(b,vec2(12.99,78.23)))*4375.5);h=s>.5?.5+.5*sin(uTime*1.3+h*6.28):h;float k=(1.-smoothstep(9000.,20000.,D));c=mix(c,vec3(.80,.96,1.),(s>.5?.16:.5)*k*smoothstep(.6,.95,h));}';
    var solid = S.solid({ color: water }), N = new K.Land(15000), F = new K.Land(38000), P = new K.Land(15000), M = land(W, N, F), spot = K.markSpot(W, 9400), count = [0, 0, 0];
    /* waterfalls: where a high wall looks at the track */
    var walls = []; M.tops.forEach(function (t) { if (t.big || t.river || t.D < 3000 || t.D > 9500) return; [[-1, 0], [1, 0], [0, -1], [0, 1]].forEach(function (d) { var n = M.get(t.i + d[0], t.j + d[1]); if (n && !n.big && t.h - n.h >= STEP * 4 && n.D < t.D) walls.push([t, n, d, (t.h - n.h) * (.7 + rnd() * .3)]); }); });
    walls.sort(function (a, b) { return b[3] - a[3]; }); var wet = []; walls.forEach(function (w) { var t = w[0], x = (t.i + .5) * CELL, z = (t.j + .5) * CELL; if (wet.length >= 24 || wet.some(function (q) { return Math.hypot(q[0] - x, q[1] - z) < 4300; })) return; wet.push([x, z]); t.used = w[1].used = true; var d = w[2]; fall(P.at(x, z), x + d[0] * CELL / 2, w[1].h, t.h, z + d[1] * CELL / 2, d[0], d[1], CELL * .86); P.at(x, z).block(x + d[0] * 60, t.h - 100, z + d[1] * 60, CELL * .86, 125, CELL * .86, C.water, C.water, C.water, 255, true); });
    /* trees in groves, one kind of blossom colour per grove. Checked one by one against the riding line and the view ahead */
    M.tops.forEach(function (t) {
      if (t.river || t.used) return; var s = t.big ? BIG : CELL, x = (t.i + .5) * s, z = (t.j + .5) * s, g = noise(x / 3300 + 50, z / 3300 + 9), m, k; if (t.top === C.snow || t.top === C.sand && rnd() < .7) return;
      if (t.big) { if (t.D > 24000 || g < .42) return; for (k = 0; k < 2; k++) { m = 1100 + rnd() * 800; tree(F.at(x, z), x + (rnd() - .5) * s * .6, t.h - 10, z + (rnd() - .5) * s * .6, m, rnd, 0, true); count[1]++; } return; }
      if (g < .5 && rnd() > .07 || rnd() < .45 || t.D < 2300) return; m = 850 + rnd() * 750; var X = x + (rnd() - .5) * 160, Z = z + (rnd() - .5) * 160, r = m * .45; if (W.room(X, Z, r, t.h, t.h + m) < K.CLEAR || W.hides(X, Z, r, t.h, t.h + m)) return;
      var f = noise(x / 5200 + 90, z / 5200 + 3); tree(P.at(x, z), X, t.h - 10, Z, m, rnd, f > .68 ? 1 : f < .26 ? 2 : 0, false); count[0]++;
    });
    for (var i = -40; i < W.n + 60; i += 15) { var q = W.at(i, (rnd() < .5 ? -1 : 1) * (5500 + rnd() * 13000), 3200 + rnd() * 4200), cs = 900 + rnd() * 1100; if (W.room(q[0], q[2], cs * 1.8, q[1], q[1] + cs) > K.CLEAR && !W.hides(q[0], q[2], cs * 1.8, q[1], q[1] + cs)) cloud(F.at(q[0], q[2]), q[0], q[1], q[2], cs, rnd); }
    W.show(N.meshes(solid, 'land'), 42000); W.show(P.meshes(solid, 'trees and waterfalls'), 26000); W.show(F.meshes(solid, 'far land'), 50000);
    var dome = S.dome(); ctx.add(dome); var mark = K.landmark(ctx, W, landmark().mesh(S.solid({ haze: 62000, uniforms: { uCool: { value: new T.Vector3(.82, .76, .74) } }, color: water.replace('smoothstep(9000.,20000.,D)', 'smoothstep(20000.,50000.,D)') })), spot, 1500, 9400); W.count = count; W.falls = wet.length; window.__toy = W;
    return function (t, c) { S.U.uTime.value = t; dome.position.copy(c); mark(c); };
  }
  (window.ThemePack = window.ThemePack || []).push(theme);
})();
