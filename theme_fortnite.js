/* ISLA DE COLORES (id 'fortnite'): sunny toy islands in the sky, far above a turquoise sea. At the end of the track stands a lighthouse under a rainbow.
   Uses ToyKit (theme_fortnite_l1.js). Files l2, l3, l4 and arena of this world are empty now. */
(function () {
  'use strict';
  var T = window.THREE; if (!T) return;
  var K = null, TAU = 6.28319, C = null;
  function colours() { var r = K.rgb; return { grassA: r(0x8fe04a), grassB: r(0x4cc455), grassC: r(0x2fa85c), rockA: r(0xffd9a0), rockB: r(0xf59a78), rockC: r(0xc4688c), rockD: r(0x7d55a0), trunk: r(0xa86b45), trunkD: r(0x7c4a3c), white: r(0xffffff), cloudLo: r(0xb9cdf5), sand: r(0xffe9b0), shade: r(0x2f9a58),
    trees: [[r(0x1f8f62), r(0x5fd45c)], [r(0x258f4e), r(0x8ade4a)], [r(0x178a78), r(0x46cf90)], [r(0x258f4e), r(0x7ad850)]], happy: [[r(0xe0507e), r(0xffa3b5)], [r(0xf08a2c), r(0xffd452)]] }; }

  function tree(B, x, y, z, h, rnd, happy, lo) {
    var p = happy ? C.happy[Math.floor(rnd() * 2)] : C.trees[Math.floor(rnd() * 4)], a = rnd() * TAU, w = h * (.36 + rnd() * .08), lean = h * .05 * (rnd() - .5), s = lo ? 7 : 12, q = lo ? 5 : 8;
    B.turned(x, y, z, [[h * .045, h * .5, C.trunk], [h * .055, h * .2, C.trunk], [h * .1, -h * .03, C.trunkD]], lo ? 4 : 6);
    B.ball(x + lean, y + h * .62, z, w, w * .82, w, p[0], p[1], s, q); if (lo) return;
    B.ball(x + Math.cos(a) * w * .52, y + h * .84, z + Math.sin(a) * w * .52, w * .62, w * .55, w * .62, K.mix(p[0], p[1], .35), p[1], 10, 6);
    B.ball(x + Math.cos(a + 2.5) * w * .72, y + h * .55, z + Math.sin(a + 2.5) * w * .72, w * .55, w * .48, w * .55, p[0], K.mix(p[0], p[1], .8), 9, 6);
    B.sheet(2, 8, function (r, c) { var t = c / 8 * TAU, k = r ? 0 : w * .95; return [x + Math.cos(t) * k - w * .25, y + h * .022, z + Math.sin(t) * k + w * .3]; }, function () { return C.shade; }, true, 0, true); /* its soft shadow on the grass */
  }
  function house(B, x, y, z, h, rnd) {
    var R = K.rgb, roof = [R(0xff6b5e), R(0x3f8df0), R(0xffb52e)][Math.floor(rnd() * 3)], wall = R(0xfff3dc), w = h * .34;
    B.turned(x, y, z, [[w, h * .55, wall], [w * 1.04, h * .2, wall], [w * 1.08, -h * .04, K.mix(wall, C.rockB, .35)]], 12);
    B.turned(x, y, z, [[0, h * 1.12, K.mix(roof, C.white, .25)], [w * .55, h * .82, roof], [w * 1.32, h * .5, K.mix(roof, C.rockD, .25)], [w * .9, h * .5, C.rockC]], 12);
    for (var i = 0; i < 5; i++) { var a = i / 5 * TAU + .4; B.ball(x + Math.cos(a) * w * 1.0, y + h * .34, z + Math.sin(a) * w * 1.0, w * .16, w * .2, w * .16, R(0x4a6fc0), R(0x6f9be8), 6, 4); }
  }
  /* one island: a grass cap that hangs over the edge a little, and a stone body that gets thinner below. Gives back a function: height of the grass at a place */
  function island(B, x, y, z, R, rnd, lo) {
    var s = lo ? 14 : 30, a1 = rnd() * TAU, a2 = rnd() * TAU, a3 = rnd() * TAU, deep = R * (.75 + rnd() * .4), hill = R * (.09 + rnd() * .09), rr = function (a) { return R * (.93 + .09 * Math.sin(2 * a + a1) + .06 * Math.sin(3 * a + a2) + (lo ? 0 : .025 * Math.sin(7 * a + a3))); };
    var up = function (t) { return hill * (1 - t * t) * (1 - t * t * .4); }, G = [0, .3, .6, .85, .96, 1.0, .975], Y = [up(0), up(.3), up(.6), up(.85), up(.96) * .8, -.025 * R, -.085 * R];
    B.sheet(7, s, function (r, c) { var a = -c / s * TAU, q = rr(a) * G[r], dr = r === 6 ? -R * .05 * (.5 + .5 * Math.sin(9 * a + a2)) : 0; return [x + Math.cos(a) * q, y + Y[r] + dr, z + Math.sin(a) * q]; }, function (r) { return r < 4 ? K.mix(C.grassA, C.grassB, r / 3.4) : K.mix(C.grassB, C.grassC, (r - 3) / 3); }, true);
    var rows = lo ? 5 : 9, tx = (rnd() - .5) * R * .25, tz = (rnd() - .5) * R * .25;
    B.sheet(rows, s, function (r, c) { var a = -c / s * TAU, u = r / (rows - 1), q = rr(a) * .94 * Math.pow(1 - u, .66) * (1 + (lo ? 0 : .045 * Math.cos(r * Math.PI) + .05 * Math.sin(4 * a + a3 + r * .5))); return [x + Math.cos(a) * q + tx * u, y - .05 * R - deep * u * (1 + .06 * Math.sin(3 * a + a1)), z + Math.sin(a) * q + tz * u]; },
      function (r) { var u = r / (rows - 1); return u < .3 ? K.mix(C.rockA, C.rockB, u / .3) : u < .65 ? K.mix(C.rockB, C.rockC, (u - .3) / .35) : K.mix(C.rockC, C.rockD, (u - .65) / .35); }, true);
    return { y: function (t) { return y + up(t); }, r: rr, deep: deep };
  }
  function fall(B, x, y, z, I, a, R, len) { /* water that runs over the edge */
    var w = R * .10, ca = Math.cos(a), sa = Math.sin(a), r0 = I.r(a);
    var foam = I.r(a) * 1.10; B.ball(x + ca * foam, y - len, z + sa * foam, w * 1.9, w * 1.1, w * 1.9, C.white, C.white, 10, 6, 64); B.ball(x + ca * foam - sa * w * 1.6, y - len - w * .3, z + sa * foam + ca * w * 1.6, w * 1.2, w * .8, w * 1.2, C.white, C.white, 9, 5, 64);
    B.sheet(9, 4, function (r, c) { var u = r / 8, q = r0 * (r === 0 ? .55 : r === 1 ? .9 : 1.03 + .07 * Math.sqrt(u)), v = (c / 3 - .5) * 2 * w * (r < 2 ? .8 : 1 + u * .35), h = r === 0 ? I.y(.55) + R * .012 : r === 1 ? I.y(.9) + R * .015 : y - R * .01 - len * (r - 2) / 6; return [x + ca * q - sa * v, h, z + sa * q + ca * v]; }, function (r) { return r < 2 ? K.rgb(0x5fd6f0) : K.mix(K.rgb(0xc9f6ff), C.white, r / 8); }, false, 255, true);
  }
  function cloud(B, x, y, z, s, rnd) { /* a heap of puffs on one flat foot: big in the middle, small around it */
    var a = rnd() * TAU, ca = Math.cos(a), sa = Math.sin(a), put = function (u, o, r, up) { B.ball(x + (ca * u - sa * o) * s, y + (r * .45 + up) * s, z + (sa * u + ca * o) * s, r * s, r * .82 * s, r * s, C.white, C.white, 14, 9, 64); };
    put(0, 0, .62, .12); put(.55, .12, .46, 0); put(-.58, .05, .44, 0); put(.2, .42, .42, 0); put(-.24, -.42, .40, 0); put(1.02, -.05, .28, -.03); put(-1.0, .16, .27, -.03); if (rnd() < .6) put(-.3, .1, .42, .42);
  }
  function balloon(B, x, y, z, s, rnd) {
    var R = K.rgb, P = [[R(0xff5d6c), C.white], [R(0xffb52e), R(0xff6f4a)], [R(0x2fb5e8), C.white], [R(0x8a5cf0), R(0xffd452)]][Math.floor(rnd() * 4)], prof = [[0, 1], [.42, .93], [.78, .68], [.98, .3], [1, -.02], [.86, -.42], [.55, -.82], [.2, -1.15]], i;
    for (i = 0; i < 12; i++) (function (i) { B.sheet(8, 2, function (r, c) { var a = -(i + c) / 12 * TAU; return [x + Math.cos(a) * prof[r][0] * s, y + prof[r][1] * s, z + Math.sin(a) * prof[r][0] * s]; }, function (r) { return K.mix(P[i % 2], C.rockD, r > 4 ? (r - 4) * .09 : 0); }, false); })(i);
    B.block(x, y - s * 1.75, z, s * .34, s * .26, s * .34, C.trunk, C.trunk, C.trunkD);
    for (i = 0; i < 4; i++) B.block(x + (i % 2 - .5) * s * .3, y - s * 1.5, z + ((i >> 1) - .5) * s * .3, s * .025, s * .42, s * .025, C.trunkD, C.trunkD, C.trunkD);
  }
  function landmark() { /* a big island with a striped lighthouse under a rainbow */
    var B = new K.Build(), rnd = K.rng(77), R = K.rgb, I = island(B, 0, 0, 0, 5200, rnd, false), i, h = 5600, W = C.white, red = R(0xff5a5a), P = [];
    B.ball(0, 150, 0, 2300, 1500, 2300, C.grassC, C.grassA, 22, 12); var y0 = 1500;
    for (i = 0; i <= 6; i++) P.push([620 - i * 45, h - i * h / 6 * .999, i % 2 ? W : red]); P.reverse(); P = []; for (i = 0; i <= 7; i++) P.push([400 + i * 42, h - i * h / 7, i % 2 ? W : red]); B.turned(0, y0, 0, P, 20, true);
    B.turned(0, y0 + h, 0, [[0, 1250, red], [330, 950, red], [560, 720, K.mix(red, C.rockD, .3)], [300, 720, C.rockD]], 20); B.turned(0, y0 + h, 0, [[300, 720, R(0xfff0a0)], [300, 130, R(0xffd84a)]], 14); B.turned(0, y0 + h, 0, [[620, 150, W], [640, 0, W], [380, -160, C.rockB]], 20);
    for (i = 0; i < 26; i++) { var a = rnd() * TAU, t = .55 + rnd() * .33, q = I.r(a) * t; tree(B, Math.cos(a) * q, I.y(t) - 20, Math.sin(a) * q, 1000 + rnd() * 700, rnd, i % 5 === 0, false); }
    for (i = 0; i < 5; i++) { var b = 1 + i * 1.25, u = I.r(b) * .56; house(B, Math.cos(b) * u, I.y(.56) - 20, Math.sin(b) * u, 1000, rnd); }
    fall(B, 0, 0, 0, I, .9, 5200, 5200); fall(B, 0, 0, 0, I, 3.9, 5200, 5200);
    var bow = [0xff5a5f, 0xff9a3c, 0xffd83d, 0x5fd45c, 0x3fa9f5, 0x8a63e8]; bow.forEach(function (c, k) { var r = 8200 - k * 400, n = 44; B.sheet(n + 1, 8, function (q, s) { var a = q / n * Math.PI, f = s / 8 * TAU, o = r + Math.cos(f) * 205; return [Math.cos(a) * o, Math.sin(a) * o - 1200, Math.sin(f) * 215 - 900]; }, function () { return R(c); }, true); });
    [-1, 1].forEach(function (q) { [[7100, -1500, 1500], [5700, -1700, 1150], [8500, -1700, 1200], [6500, -1900, 1000], [7900, -1900, 1050]].forEach(function (p, i) { [-1, 1].forEach(function (z) { B.ball(q * p[0], p[1], -900 + z * (i ? 420 : 150), p[2], p[2] * .85, p[2], C.white, C.white, 14, 9, 64); }); }); }); return B; /* the rainbow stands in two clouds */
  }
  function rampPicture() { /* soft periwinkle (every rider colour stands out against it), light arrows that point where to go, broad white and yellow edges */
    var c = document.createElement('canvas'), g = c.getContext('2d'), y, W = 512, H = 512; c.width = W; c.height = H; g.translate(0, H); g.scale(1, -1); /* up in the picture = forward on the track */ var b = g.createLinearGradient(0, 0, W, 0); b.addColorStop(0, '#7d8cc2'); b.addColorStop(.5, '#7080b7'); b.addColorStop(1, '#7d8cc2'); g.fillStyle = b; g.fillRect(0, 0, W, H);
    g.fillStyle = 'rgba(225,235,255,.16)'; for (y = -H; y <= H; y += H / 2) { g.beginPath(); g.moveTo(80, y + 90); g.lineTo(W / 2, y + 220); g.lineTo(W - 80, y + 90); g.lineTo(W - 80, y + 190); g.lineTo(W / 2, y + 320); g.lineTo(80, y + 190); g.fill(); }
    [0, 1].forEach(function (s) { var x = function (a, w) { return s ? W - a - w : a; }; g.fillStyle = '#ffffff'; g.fillRect(x(0, 34), 0, 34, H); g.fillStyle = '#ffc93c'; g.fillRect(x(34, 16), 0, 16, H); }); return c;
  }

  var theme = { id: 'fortnite', name: 'Fortnite-like', apply: function (ctx) { K = window.ToyKit; C = C || colours(); return (theme.go = theme.go || K.world('fortnite', make))(ctx); } };
  function make(ctx, W) {
    var rnd = K.rng(20260 + W.n), sun = [.42, .72, -.38], S = K.light({ top: 0x1f8af2, mid: 0x7fd0ff, low: 0xd2f3ff, sun: sun, warm: [1.06, 1.02, .93], cool: [.50, .55, .74], haze: 29000 });
    ctx.setSky([.16, .56, .96], [.80, .94, 1], [.35, .75, .85], 0); ctx.setSun(sun, { range: 3000, normalBias: 6 }); ctx.setLights({ hemi: 2.7, hemiSky: 0xffffff, hemiGround: 0xc4d4ff, sun: 1.3, sunColor: 0xfff0d0 });
    ctx.fog.near = 7000; ctx.fog.far = 40000; ctx.fog.color.setRGB(.824, .953, 1, T.SRGBColorSpace); ctx.streakColor(0xffffff); ctx.setHud({ accent: '#ffd23f', accent2: '#3fc6ff', text: '#ffffff' });
    W.undo.push(K.ramp(ctx, rampPicture(), { rim: 0xffd23f, body: 0x9aa6dc }));
    var solid = S.solid({ side: T.DoubleSide, color: 'if(vC.a>.9){float w=sin(vW.y*.011+uTime*5.+sin(vW.x*.02+vW.z*.02)*2.);c=mix(c,vec3(.42,.84,.98),.30+.22*w);}' }), L = new K.Land(14000), F = new K.Land(26000), taken = [], spot = K.markSpot(W, 9800), count = [0, 0, 0];
    var free = function (x, z, r, y0, y1) { /* nothing touches anything else */ for (var k = 0; k < taken.length; k++) { var t = taken[k], d = Math.hypot(t[0] - x, t[1] - z); if (d < r + t[2] + 350 && y0 < t[4] + 700 && y1 > t[3] - 700) return false; } return W.room(x, z, r, y0, y1) > K.CLEAR && !W.hides(x, z, r, y0, y1); };
    taken.push([spot[0], spot[2], 10000, -1e6, 1e6]);
    /* near islands: most of them lower than the track, so that you look down on them */
    for (var i = -30; i < W.n + 40; i += 6) [-1, 1].forEach(function (s) {
      if (rnd() < .22) return; for (var t = 0; t < 5; t++) {
        var R = 650 + Math.pow(rnd(), 1.6) * 1700, big = R > 1300, lat = s * (3300 + R + rnd() * rnd() * 5200), p = W.at(i + rnd() * 4, lat, -900 - rnd() * 2900), H = Math.min(R * .95, 1250); if (!free(p[0], p[2], R * 1.12, p[1] - R * 1.25, p[1] + H * 1.3)) continue;
        var B = L.at(p[0], p[2]), I = island(B, p[0], p[1], p[2], R, rnd, false), n = big ? 5 + Math.floor(rnd() * 3) : 2 + Math.floor(rnd() * 2), a0 = rnd() * TAU, gold = rnd() < .24, home = big && rnd() < .5; taken.push([p[0], p[2], R * 1.12, p[1] - R * 1.25, p[1] + H * 1.3]); count[0]++;
        for (var k = 0; k < n; k++) { var a = a0 + k / n * TAU * .72 + rnd() * .35, q = .42 + rnd() * .34, r = I.r(a) * q; tree(B, p[0] + Math.cos(a) * r, I.y(q) - 12, p[2] + Math.sin(a) * r, H * (.62 + rnd() * .42), rnd, gold && k % 2 === 0, false); }
        if (home) house(B, p[0] + Math.cos(a0) * R * .08, I.y(.1) - 14, p[2] + Math.sin(a0) * R * .08, H * .72, rnd); if (big && rnd() < .6) fall(B, p[0], p[1], p[2], I, a0 - .75, R, R * 1.15); return;
      }
    });
    /* far islands: big and simple. The haze makes them light */
    for (i = -60; i < W.n + 90; i += 13) [-1, 1].forEach(function (s) { for (var t = 0; t < 3; t++) { var R = 1700 + rnd() * 2600, p = W.at(i, s * (10500 + R + rnd() * 11000), -5200 + rnd() * 6200), H = 1300; if (!free(p[0], p[2], R * 1.1, p[1] - R * 1.2, p[1] + H)) continue; var B = F.at(p[0], p[2]), I = island(B, p[0], p[1], p[2], R, rnd, true); taken.push([p[0], p[2], R * 1.1, p[1] - R * 1.2, p[1] + H]); count[1]++; for (var k = 0; k < 7; k++) { var a = rnd() * TAU, q = .2 + rnd() * .6; tree(B, p[0] + Math.cos(a) * I.r(a) * q, I.y(q) - 20, p[2] + Math.sin(a) * I.r(a) * q, 800 + rnd() * 700, rnd, k === 6, true); } return; } });
    /* soft clouds deep below and beside, and a few balloons */
    for (i = -40; i < W.n + 60; i += 9) { var s = 900 + rnd() * 1300, side = rnd() < .5 ? -1 : 1, p = rnd() < .55 ? W.at(i, side * rnd() * 7000, -6200 - rnd() * 3000) : W.at(i, side * (8000 + rnd() * 9000), 1500 + rnd() * 4500); if (free(p[0], p[2], s * 1.6, p[1] - s * .3, p[1] + s)) cloud(F.at(p[0], p[2]), p[0], p[1], p[2], s, rnd); }
    for (i = 25; i < W.n + 20; i += 46) { var bs = 520 + rnd() * 260, bp = W.at(i, (rnd() < .5 ? -1 : 1) * (4300 + rnd() * 2500), 300 + rnd() * 1300); if (free(bp[0], bp[2], bs, bp[1] - bs * 1.8, bp[1] + bs)) { balloon(L.at(bp[0], bp[2]), bp[0], bp[1], bp[2], bs, rnd); taken.push([bp[0], bp[2], bs, bp[1] - bs * 1.8, bp[1] + bs]); count[2]++; } }
    W.show(L.meshes(solid, 'islands'), 30000); W.show(F.meshes(solid, 'far islands and clouds'), 48000);
    /* the sea, far below. It sinks more slowly than the rider, so it is always deep but never lost in the haze */
    var seaM = new T.ShaderMaterial({ fog: false, uniforms: S.U, vertexShader: 'varying vec3 vW;void main(){vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
      fragmentShader: 'varying vec3 vW;uniform float uTime,uHaze;' + S.SKY + 'float h(vec2 p){p=fract(p*vec2(.1231,.4561));p+=dot(p,p+19.19);return fract(p.x*p.y);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}' +
        'void main(){vec3 e=vW-cameraPosition;float D=length(e);e/=D;vec2 p=vW.xz;float a=n(p*.00022)*.65+n(p*.0007+7.)*.35;vec3 c=mix(vec3(.05,.53,.76),vec3(.13,.79,.84),smoothstep(.35,.62,a));c=mix(c,vec3(.55,.94,.88),smoothstep(.64,.74,a));c=mix(c,vec3(1.,.93,.72),smoothstep(.745,.76,a));c=mix(c,vec3(.45,.80,.40),smoothstep(.785,.80,a));' +
        'float w=n(vec2(p.x*.0021+uTime*.10,p.y*.0045));c+=.05*smoothstep(.62,.8,w)*(1.-smoothstep(.6,.72,a));c=pow(c,vec3(2.2));float f=1.-exp(-pow(D/uHaze/1.25,1.7));gl_FragColor=vec4(mix(c,skyc(e),f),1.);}' });
    var sea = new T.Mesh(new T.CircleGeometry(56000, 40), seaM); sea.rotation.x = -Math.PI / 2; sea.name = 'sea'; sea.frustumCulled = false; sea.userData.noClear = sea.userData.noBatch = true; sea.userData.tcl = 1; ctx.add(sea);
    var dome = S.dome(); ctx.add(dome); var mark = K.landmark(ctx, W, landmark().mesh(S.solid({ side: T.DoubleSide, haze: 62000, color: 'if(vC.a>.9)c=mix(c,vec3(.42,.84,.98),.3+.2*sin(vW.y*.004+uTime*3.));' })), spot, 3200, 9800); W.count = count; window.__toy = W;
    return function (t, c) { S.U.uTime.value = t; dome.position.copy(c); sea.position.set(c.x, Math.min(W.low - 9500, c.y) + Math.max(0, (c.y - W.low)) * .72, c.z); mark(c); };
  }
  (window.ThemePack = window.ThemePack || []).push(theme);
})();
