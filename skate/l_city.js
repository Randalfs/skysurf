/* SKATE CITY - buildings on the banks: brick lofts, steel warehouses, concrete depots, container yards, chimneys, taller blocks behind */
SkateCity.layer('city', function (ctx, river) {
  'use strict';
  var K = SkateKit.make(ctx, river), R = K.rnd, PI = Math.PI, L = K.lite, H2 = PI / 2, count = {};
  var BR = [['brick', '#74564a'], ['brick', '#826659'], ['brick', '#6b5046'], ['brick', '#7d5a4c'], ['worn', '#b1a792'], ['worn', '#a7a49c'], ['worn', '#7c868a'], ['brick', '#8a785f'], ['brick', '#5e524d'], ['worn', '#957768'], ['worn', '#c0b9a9']];
  var STEEL = ['#949a9b', '#7f918f', '#8c6d59', '#aaa492', '#6f7d85', '#8e8b84'], ART = ['art1', 'art2', 'art3', 'art4', 'art5', 'art6'];
  var no = function (F) { return -F.drop; };

  /* ---- things on roofs. F = building, y = roof height, within w x d */
  function roofKit(F, y, w, d, n) {
    if (R() < .45) { var x = (R() - .5) * (w - 220), z = (R() - .5) * (d - 220), r = 52 + R() * 20, h = 105 + R() * 40, l = 70 + R() * 70; [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (c) { F.beam([x + c[0] * r * .72, y, z + c[1] * r * .72], [x + c[0] * r * .66, y + l, z + c[1] * r * .66], 9, 'rust', { tint: '#4c4038' }); }); F.beam([x - r * .7, y + 4, z + r * .7], [x + r * .7, y + l, z + r * .7], 5, 'rust', { tint: '#4c4038' }); F.cyl(x, y + l, z, r, r * .96, h, 'ply', { tint: '#66543f', seg: 12 }); F.cyl(x, y + l + h, z, r * 1.08, 3, 38, 'roof', { tint: '#4b4a48', seg: 12 }); }
    var bx = (R() - .5) * (w - 260), bz = (R() - .5) * (d - 260); F.box(bx, y, bz, 150, 105, 170, 'worn', { tint: '#9a948a', top: 'roof', skip: 'u' }); F.pic('door', bx, y, bz + 93, 48, 84); if (R() < .4) F.cut(K.pick(ART), bx, y + 12, bz + 94, 140, 70);
    for (var i = 0; i < (L ? 1 : n); i++) { var ax = (R() - .5) * (w - 120), az = (R() - .5) * (d - 120), s = 50 + R() * 50; if (R() < .6) { F.box(ax, y + 10, az, s * 1.5, s * .8, s, 'plate', { tint: '#8d9192', skip: 'u' }); F.pic('vent', ax, y + 14, az + s / 2 + 7, s * 1.3, s * .6); } else F.cyl(ax, y, az, 13, 13, 46 + R() * 40, 'plate', { tint: '#85898a', seg: 7, cap: 1 }); }
    if (R() < .3) F.beam([bx, y + 100, bz], [bx, y + 330, bz], 4, 'plate', { tint: '#6b6e70' });
  }
  function escape(F, x, z, floors, y0, fh) { /* iron fire escape */
    var t = { tint: '#2e3033' }; for (var f = 1; f < floors; f++) { var y = y0 + (f - 1) * fh, s = f % 2 ? 1 : -1; F.box(x, y, z + 24, 170, 5, 44, 'plate', { tint: '#34373a', under: 1 }); F.beam([x - 85, y + 40, z + 45], [x + 85, y + 40, z + 45], 3, 'plate', t); F.beam([x - 85, y + 20, z + 45], [x + 85, y + 20, z + 45], 2.4, 'plate', t); if (f < floors - 1) F.beam([x - s * 62, y, z + 30], [x + s * 62, y + fh, z + 30], 14, 'plate', t); [-85, 0, 85].forEach(function (q) { F.beam([x + q, y, z + 45], [x + q, y + 42, z + 45], 3, 'plate', t); }); }
  }

  /* ---- brick loft: bays of steel windows between piers, shutters and docks at street level */
  function loft(F, w, d, floors, back) {
    var b = K.pick(BR), m = b[0], o = { tint: b[1] }, fh = 158 + R() * 22, g = 185, H = g + (floors - 1) * fh + 46, z = d / 2, n = Math.max(2, Math.round((w - 50) / (205 + R() * 50))), bw = (w - 50) / n, W = K.pick(['win', 'win', 'win3', 'win2', 'winlow']), trim = K.pick(['#8f897e', '#a39b8a', '#6f6a63']);
    F.box(0, no(F), 0, w, H + F.drop, d, m, { tint: b[1], top: 'roof', topTint: '#55524e', skip: 'u' }); F.box(0, H - 20, 0, w + 24, 26, d + 24, 'conc', { tint: trim, top: 'roof', skip: 'u', under: 1 }); F.box(0, g - 12, z + 8, w + 6, 16, 16, 'conc', { tint: trim, skip: 'bu' });
    if (!L && !back) for (var p = 0; p <= n; p++) F.box(-w / 2 + 25 + p * bw, no(F), z + 6, 30, H + F.drop - 20, 13, m, { tint: b[1], skip: 'btu' });
    var wh = fh - 52, wall = function (x, f, ry, zz, bb) { var y = g + (f - 1) * fh + 30, k = R(), nm = k < .06 ? 'boarded' : k < .16 ? 'win3' : W; if (ry) F.pic(nm, zz, y, x, bb - 58, wh, { ry: ry }); else F.pic(nm, x, y, zz, bb - 58, wh); };
    for (var f = 1; f < floors; f++) for (var i = 0; i < n; i++) wall(-w / 2 + 25 + (i + .5) * bw, f, 0, z + 9, bw);
    var ns = Math.max(1, Math.round((d - 60) / 240)), bs = (d - 60) / ns; [1, -1].forEach(function (s) { var blank = !back && R() < .28; for (var f = 1; f < floors; f++) for (var i = 0; i < ns; i++) { if (blank) continue; wall(-d / 2 + 30 + (i + .5) * bs, f, s * H2, s * (w / 2 + 9), bs); } if (blank) { var aw = Math.min(d * .82, (H - 200) * 1.5); F.cut(K.pick(ART), s * (w / 2 + 9), g + R() * Math.max(10, H - g - aw / 2 - 60), 0, aw, aw / 2, { ry: s * H2 }); } else if (!back) for (i = 0; i < ns; i++) if (R() < .5) F.pic(K.pick(['shutter', 'door', 'shutterB', 'boarded']), s * (w / 2 + 9), 0, -d / 2 + 30 + (i + .5) * bs, 92, 104, { ry: s * H2 }); });
    if (!back) for (i = 0; i < n; i++) { var x = -w / 2 + 25 + (i + .5) * bw, k = R(); if (k < .26) F.pic('dock', x, 34, z + 9, Math.min(130, bw - 50), 128); else if (k < .60) F.pic(K.pick(['shutter', 'shutterA', 'shutterB', 'shutterA']), x, 0, z + 9, Math.min(150, bw - 44), 136); else if (k < .72) F.pic('door', x, 0, z + 9, 74, 96); else if (k < .80) F.pic('winshop', x, 0, z + 9, bw - 44, 150); else if (k < .93) F.cut(K.pick(ART), x, 16, z + 9, bw - 20, Math.min(140, (bw - 20) * .55)); }
    if (!L && !back && R() < .4) escape(F, -w / 2 + 25 + (Math.floor(R() * n) + .5) * bw, z + 6, floors, g, fh);
    if (!back || R() < .5) roofKit(F, H, w, d, 4); if (!L && R() < .35) { var aw2 = Math.min(w * .6, 460); F.cut(K.pick(ART), (R() - .5) * (w - aw2) * .8, H - 26 - aw2 * .30, z + 26, aw2, aw2 / 2 * .82); }
    count.loft = (count.loft || 0) + 1;
  }

  /* ---- steel warehouse with a pitched or saw-tooth roof */
  function shed(F, w, d) {
    var c = K.pick(STEEL), o = { tint: c }, e = 250 + R() * 130, z = d / 2, saw = R() < .45, rf = { tint: K.pick(['#85898a', '#7a6a5e', '#8f938f']) }, base = 52, s, i;
    F.box(0, no(F), 0, w + 10, base + F.drop, d + 10, 'conc', { tint: '#97928a', skip: 'u' }); F.box(0, base, 0, w, e - base, d, 'corr', { tint: c, skip: 'tu' });
    if (saw) { var n = Math.max(3, Math.round(w / 330)), tw = w / n, th = 120; for (i = 0; i < n; i++) { var x0 = -w / 2 + i * tw, x1 = x0 + tw; F.quad([x0, e, z], [x1, e, z], [x1, e + 1, z], [x0, e + th, z], 'corr', o); F.quad([x1, e, -z], [x0, e, -z], [x0, e + th, -z], [x1, e + 1, -z], 'corr', o); F.quad([x0, e + th, z], [x1, e, z], [x1, e, -z], [x0, e + th, -z], 'corr', rf); F.quad([x0, e, -z], [x0, e, z], [x0, e + th, z], [x0, e + th, -z], 'winlow', { rep: Math.round(d / 230) }); } }
    else { var rh = d * .17, ov = 22; F.quad([-w / 2 - ov, e - 6, z + ov], [w / 2 + ov, e - 6, z + ov], [w / 2 + ov, e + rh, 0], [-w / 2 - ov, e + rh, 0], 'corr', { tint: rf.tint, turn: 1 }); F.quad([w / 2 + ov, e - 6, -z - ov], [-w / 2 - ov, e - 6, -z - ov], [-w / 2 - ov, e + rh, 0], [w / 2 + ov, e + rh, 0], 'corr', { tint: rf.tint, turn: 1 }); F.quad([w / 2, e, z], [w / 2, e, -z], [w / 2, e + rh - 4, -1], [w / 2, e + rh - 4, 1], 'corr', o); F.quad([-w / 2, e, -z], [-w / 2, e, z], [-w / 2, e + rh - 4, 1], [-w / 2, e + rh - 4, -1], 'corr', o); for (i = 0; i < w / 420; i++) F.cyl(-w / 2 + 200 + i * 400, e + rh - 14, 0, 24, 24, 46, 'plate', { tint: '#8b8f90', seg: 8, cap: 1 }); }
    var nb = Math.floor(w / 270), step = w / nb, big = Math.floor(R() * nb); for (i = 0; i < nb; i++) { var x = -w / 2 + (i + .5) * step, k = R(); if (k < .42) { F.pic(K.pick(['dock', 'shutter', 'shutterA', 'shutterB']), x, 8, z + 12, 168, 172); if (R() < .5) F.box(x, 188, z + 34, 200, 7, 56, 'corr', { tint: '#6c6f70', under: 1 }); } else if (k < .55) F.pic('door', x, 0, z + 12, 72, 92); else if (k < .84) { var aw = Math.min(step * 1.15, (e - 40) * 1.9); F.cut(K.pick(ART), x, 14, z + 12, aw, aw / 2 * .92); } if (R() < .55) F.pic('winlow', x, e - 78, z + 10, step - 80, 52); }
    [1, -1].forEach(function (q) { F.cut(K.pick(ART), q * (w / 2 + 12), 12, (R() - .5) * d * .3, Math.min(d * .7, 460), Math.min(d * .35, 230) * .9, { ry: q * H2 }); F.pic('shutter', q * (w / 2 + 10), 0, d * .36, 130, 150, { ry: q * H2 }); if (R() < .6) F.pic('vent', q * (w / 2 + 9), e - 70, 0, 110, 70, { ry: q * H2 }); }); count.shed = (count.shed || 0) + 1;
  }

  /* ---- concrete depot: tall panels, a strip of glass, patches of cover-up paint */
  function depot(F, w, d) {
    var fl = 1 + Math.floor(R() * 3), H = 210 + (fl - 1) * 160, z = d / 2, c = K.pick(['#a39d91', '#b2aa9a', '#8f8d88', '#9a9384']), n = Math.round(w / 260), st = w / n, i;
    F.box(0, no(F), 0, w, H + F.drop, d, 'conc', { tint: c, top: 'roof', topTint: '#58554f', skip: 'u' }); F.box(0, H - 10, 0, w + 14, 22, d + 14, 'conc', { tint: '#807b72', top: 'roof', skip: 'u' }); if (!L) for (i = 1; i < n; i++) F.box(-w / 2 + i * st, no(F), z + 1, 7, H + F.drop - 10, 9, 'conc', { tint: '#6f6b64', skip: 'btu' });
    for (var f = 0; f < fl; f++) for (i = 0; i < n; i++) { var x = -w / 2 + (i + .5) * st, y = f * 160, k = R(); if (f) { F.pic(k < .8 ? 'winlow' : 'boarded', x, y + 92, z + 9, st - 34, 74); continue; } if (k < .34) F.pic('dock', x, 38, z + 10, 128, 132); else if (k < .5) F.pic(K.pick(['shutterA', 'shutterB']), x, 0, z + 10, 160, 140); else if (k < .86) F.cut(K.pick(ART), x, 12, z + 10, st * 1.02, st * .47); }
    [1, -1].forEach(function (q) { var aw = Math.min(d * .85, (H - 30) * 2); F.cut(K.pick(ART), q * (w / 2 + 9), 14, 0, aw, aw * .46, { ry: q * H2 }); }); roofKit(F, H, w, d, 5); count.depot = (count.depot || 0) + 1;
  }

  /* ---- stacked shipping containers */
  var CB = [['box1', '#53606b'], ['box2', '#7c5340'], ['box3', '#56665a'], ['box4', '#807c74']];
  function yard(F, w, d) {
    F.box(0, no(F), 0, w, F.drop + 6, d, 'pave', { tint: '#8b8780', skip: 'u' }); var nx = Math.floor((w - 60) / 270), nz = Math.max(1, Math.floor((d - 60) / 150)); for (var i = 0; i < nx; i++) for (var j = 0; j < nz; j++) { var h = Math.max(0, Math.floor(R() * 4.4 - .5 + (j === 0 ? -.4 : .5))); for (var k = 0; k < h; k++) { var c = K.pick(CB), x = -w / 2 + 165 + i * 270 + (R() - .5) * 10, z = d / 2 - 80 - j * 150, y = 6 + k * 102; F.box(x, y, z, 240, 102, 96, 'corr', { tint: c[1], skip: 'fbu' }); F.pic(c[0], x, y, z + 48, 240, 102); F.pic(c[0], x, y, z - 48, 240, 102, { ry: PI }); } } count.yard = (count.yard || 0) + 1;
  }
  function stack(F) { var h = 1150 + R() * 500; F.box(0, no(F), 0, 190, F.drop + 60, 190, 'brick', { tint: '#6c4a3d', skip: 'u' }); F.cyl(0, 50, 0, 74, 46, h, 'brick', { tint: '#85523f', seg: L ? 10 : 16 }); F.cyl(0, 50 + h - 60, 0, 54, 56, 60, 'conc', { tint: '#8b8379', seg: L ? 10 : 16, cap: 1, capMat: 'roof' }); if (R() < .6) F.cyl(0, 50 + h * .82, 0, 52.5, 51, 70, 'conc', { tint: '#c4bfb4', seg: L ? 10 : 16 }); count.stack = (count.stack || 0) + 1; }
  function silos(F) { for (var i = 0; i < 3; i++) F.cyl(-290 + i * 290, no(F), 0, 142, 142, 860 + F.drop, 'conc', { tint: '#aaa498', seg: L ? 12 : 20 }); F.box(0, 860, 0, 880, 120, 210, 'conc', { tint: '#99938a', top: 'roof', skip: 'u', under: 1 }); F.pic('winlow', 0, 890, 114, 760, 56, { rep: 4 }); F.box(330, 980, 0, 180, 150, 180, 'corr', { tint: '#8d9192', skip: 'u' }); count.silo = (count.silo || 0) + 1; }

  /* ---- taller office and flat blocks behind: strips of glass, one picture per floor */
  function block(F, w, d, floors) {
    var c = K.pick(['#a49d90', '#8d8f90', '#b0a58f', '#7f7a74', '#94816c', '#9da3a4']), m = R() < .6 ? 'conc' : 'worn', fh = 150, H = floors * fh + 60, W = K.pick(['winlow', 'winlow', 'win', 'win2']), nw = Math.round(w / 220), nd = Math.round(d / 220), f;
    F.box(0, no(F), 0, w, H + F.drop, d, m, { tint: c, top: 'roof', topTint: '#57544f', skip: 'u' }); for (f = 1; f < floors; f++) { F.pic(W, 0, f * fh + 34, d / 2 + 10, w - 46, 84, { rep: nw }); [1, -1].forEach(function (s) { F.pic(W, s * (w / 2 + 10), f * fh + 34, 0, d - 46, 84, { ry: s * H2, rep: nd }); }); }
    F.box((R() - .5) * w * .4, H, 0, w * .35, 110, d * .4, m, { tint: c, top: 'roof', skip: 'u' }); if (R() < .5) F.beam([0, H + 100, 0], [0, H + 420, 0], 7, 'plate', { tint: '#6b6e70' }); count.block = (count.block || 0) + 1;
  }

  [-1, 1].forEach(function (side) {
    var i, w, d, F, k, fl, end = river.n + 95;
    /* first row, right behind the road */
    for (i = -52; i < end;) { k = R(); if (k < .36) { w = 620 + R() * 900; d = 520 + R() * 300; fl = 2 + Math.floor(R() * 4); F = K.place(i + w / 340, side, K.D1 + 700 + R() * 90, w, d, fl * 170); if (F) loft(F, w, d, fl); } else if (k < .62) { w = 1100 + R() * 1200; d = 620 + R() * 380; F = K.place(i + w / 340, side, K.D1 + 720 + R() * 160, w, d, 420); if (F) shed(F, w, d); } else if (k < .80) { w = 900 + R() * 900; d = 560 + R() * 340; F = K.place(i + w / 340, side, K.D1 + 690 + R() * 120, w, d, 500); if (F) depot(F, w, d); } else if (k < .92) { w = 900 + R() * 700; d = 520; F = K.place(i + w / 340, side, K.D1 + 740, w, d, 420); if (F) yard(F, w, d); } else if (k < .97) { w = 260; F = K.place(i + 1, side, K.D1 + 900, w, 260, 1500); if (F) stack(F); } else { w = 900; F = K.place(i + w / 340, side, K.D1 + 860, w, 330, 1000); if (F) silos(F); } i += w / 170 + (.7 + R() * 2.6); }
    /* second row: taller lofts */
    for (i = -50; i < end;) { w = 620 + R() * 700; d = 520 + R() * 260; fl = 5 + Math.floor(R() * 5); if (!L || R() < .55) { F = K.place(i + w / 340, side, K.D1 + 1950 + R() * 300, w, d, fl * 170); if (F) loft(F, w, d, fl, true); } i += w / 170 + 1 + R() * 5; }
    /* third row: blocks */
    for (i = -48; i < end;) { w = 560 + R() * 520; d = 480 + R() * 300; fl = 9 + Math.floor(R() * 9); if (!L || R() < .5) { F = K.place(i + w / 340, side, K.D1 + 3300 + R() * 900, w, d, fl * 150); if (F) block(F, w, d, fl); } i += w / 170 + 2 + R() * 9; }
  });
  /* every lot that is still free: small workshops near the road, bigger houses further back, down to the inside of the bends */
  var P = ctx.path, x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9, st = L ? 1500 : 950, OUT = K.D1 + (L ? 4200 : 6800); P.forEach(function (q) { x0 = Math.min(x0, q.p[0]); x1 = Math.max(x1, q.p[0]); z0 = Math.min(z0, q.p[2]); z1 = Math.max(z1, q.p[2]); });
  for (var x = x0 - OUT; x < x1 + OUT; x += st) for (var z = z0 - OUT; z < z1 + OUT; z += st) {
    var px = x + (R() - .5) * st * .7, pz = z + (R() - .5) * st * .7, a = river.at(px, pz); if (a.D < K.D1 + 760 || a.D > OUT) continue; var near = a.D < K.D1 + 1500, w = near ? 380 + R() * 420 : 420 + R() * 460, d = near ? 340 + R() * 200 : 420 + R() * 260, k = R(), fl = near ? 1 + Math.floor(R() * 3) : 3 + Math.floor(R() * 5), F = K.lot(px, pz, w, d, fl * 170, { minD: K.D1 + 640 }); if (!F) continue;
    if (near && k < .35) shed(F, w, d); else if (near && k < .6) depot(F, w, d); else if (!near && k < .22) { block(F, w, d, fl + 3); } else loft(F, w, d, Math.max(2, fl), !near);
  }
  (window.__skateCount = window.__skateCount || {}).city = count;
});
