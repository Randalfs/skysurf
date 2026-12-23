/* SKATE CITY - bridges over the channel, billboards on the banks, water towers and tower cranes far behind */
SkateCity.layer('land', function (ctx, river) {
  'use strict';
  var K = SkateKit.make(ctx, river), R = K.rnd, PI = Math.PI, L = K.lite, H2 = PI / 2, n = river.n, count = { bridge: 0, billboard: 0, tower: 0, crane: 0, at: [] };
  var CONC = ['#a59d8e', '#9a9283', '#8d867a', '#948d7f'], SIGNS = ['sign1', 'sign2', 'sign3', 'sign4', 'sign5', 'sign6'], ART = ['art1', 'art2', 'art3', 'art4', 'art5', 'art6'];
  var AR = 1672, CY = -1632, CXS = [-3100, 0, 3100]; /* arch circle in the bridge frame: radius, centre height (crown ~40, springing ~-1005), three arch centres */
  K.seed(2480);

  /* a flat face from four local corners; turned so that its front looks along `out` */
  function face(F, mat, p, out, o) {
    var u = [p[2][0] - p[0][0], p[2][1] - p[0][1], p[2][2] - p[0][2]], v = [p[3][0] - p[1][0], p[3][1] - p[1][1], p[3][2] - p[1][2]];
    var nn = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    if (nn[0] * out[0] + nn[1] * out[1] + nn[2] * out[2] < 0) F.quad(p[0], p[3], p[2], p[1], mat, o); else F.quad(p[0], p[1], p[2], p[3], mat, o);
  }
  /* the arch point at angle ph, radius r, across position z */
  function P(cx, ph, r, z) { return [cx + r * Math.cos(ph), CY + r * Math.sin(ph), z]; }
  /* which arch stands over x, or null */
  function under(x) { for (var q = 0; q < 3; q++) if (Math.abs(x - CXS[q]) <= 1550) return CXS[q]; return null; }
  /* first frame that is not null, from a list of track indices */
  function across(list) { for (var q = 0; q < list.length; q++) { var F = K.across(list[q], 200, 2700); if (F) return F; } return null; }

  /* ---- one arch: two ribs (90 wide, 110 thick) in pieces, a dark soffit between them, cross beams */
  function arch(F, cx, pieces, t) {
    var a0 = 22 * PI / 180, a1 = 158 * PI / 180, ro = AR + 55, ri = AR - 55, soff = { tint: '#5f5a52' }, o = { tint: t }, k;
    for (k = 0; k < pieces; k++) {
      var a = a0 + (a1 - a0) * k / pieces, b = a0 + (a1 - a0) * (k + 1) / pieces, m = (a + b) / 2, c = Math.cos(m), s = Math.sin(m);
      [-200, 200].forEach(function (z) {
        face(F, 'conc', [P(cx, a, ro, z - 45), P(cx, b, ro, z - 45), P(cx, b, ro, z + 45), P(cx, a, ro, z + 45)], [c, s, 0], o);
        face(F, 'conc', [P(cx, a, ri, z - 45), P(cx, b, ri, z - 45), P(cx, b, ri, z + 45), P(cx, a, ri, z + 45)], [-c, -s, 0], o);
        face(F, 'conc', [P(cx, a, ro, z + 45), P(cx, b, ro, z + 45), P(cx, b, ri, z + 45), P(cx, a, ri, z + 45)], [0, 0, 1], o);
        face(F, 'conc', [P(cx, a, ro, z - 45), P(cx, a, ri, z - 45), P(cx, b, ri, z - 45), P(cx, b, ro, z - 45)], [0, 0, -1], o);
      });
      face(F, 'conc', [P(cx, a, ri, -150), P(cx, b, ri, -150), P(cx, b, ri, 150), P(cx, a, ri, 150)], [-c, -s, 0], soff);
    }
    [45, 67, 90, 113, 135].forEach(function (d) { var ph = d * PI / 180; F.beam(P(cx, ph, AR, -200), P(cx, ph, AR, 200), 40, 'conc', o); });
  }

  /* ---- pier: stepped foot, heavy shaft up to the springing line at -1000 */
  function pier(F, x, t) {
    var b = F.floor - 60;
    F.box(x, b, 0, 460, 150, 800, 'conc', { tint: '#8e877b' });
    F.box(x, b + 150, 0, 360, 130, 680, 'conc', { tint: '#a09a8d' });
    F.box(x, b + 280, 0, 260, -1000 - (b + 280), 620, 'conc', { tint: t, skip: 't' });
    /* big graffiti on the two broad faces that look into the arches */
    var y = F.floor + 235;
    if (-1000 - y > 200) [-1, 1].forEach(function (s) { F.cut(K.pick(ART), x + s * 138, y, 0, 600, 190, { ry: s * H2, tint: '#625d55' }); });
  }

  /* ---- one bridge across the channel: deck, arches, piers, parapets, lamps, stains */
  function bridge(F) {
    var t = K.pick(CONC), pc = L ? 10 : 18, XE = F.span / 2 + 400, x, k, s, q;
    F.box(0, 60, 0, F.span + 800, 70, 560, 'conc', { tint: t, top: 'asph', topTint: '#6d675f', under: 1 });
    CXS.forEach(function (cx) { arch(F, cx, pc, t); });
    /* slim spandrel columns from the arch up to the deck */
    for (x = -4680; x <= 4680; x += 260) { var cx = under(x); if (cx === null) continue; var yc = CY + Math.sqrt((AR + 55) * (AR + 55) - (x - cx) * (x - cx)); [-200, 200].forEach(function (z) { F.box(x, yc, z, 50, 60 - yc, 90, 'conc', { tint: t, skip: 'tu' }); }); }
    pier(F, -1550, t); pier(F, 1550, t);
    /* parapets: low kerb, posts every 90, top rail */
    [-1, 1].forEach(function (s2) {
      F.box(0, 130, s2 * 272, F.span + 800, 22, 16, 'conc', { tint: '#948c7e' });
      for (x = -XE; x <= XE; x += 90) F.box(x, 152, s2 * 272, 14, 78, 14, 'conc', { tint: '#9b948a', skip: 'btu' });
      F.box(0, 222, s2 * 272, F.span + 800, 12, 22, 'conc', { tint: '#8f887c' });
    });
    /* lamp posts in pairs, one arm each, lamps off */
    for (k = -5; k <= 5; k++) [-1, 1].forEach(function (s2) { var lx = k * 900; F.cyl(lx, 130, s2 * 250, 9, 7, 300, 'plate', { tint: '#5b5f61', seg: 6 }); F.beam([lx, 425, s2 * 250], [lx, 425, s2 * 120], 9, 'plate', { tint: '#5b5f61' }); F.box(lx, 404, s2 * 115, 46, 14, 26, 'plate', { tint: '#44484a' }); });
    /* darker drip stains hanging under the deck edges */
    for (s = -1; s <= 1; s += 2) for (q = 0; q < (L ? 7 : 14); q++) { var x0 = -XE + R() * 2 * XE, w = 120 + R() * 240, hh = 40 + R() * 90; face(F, 'conc', [[x0, 60, s * 283], [x0 + w, 60, s * 283], [x0 + w, 60 - hh, s * 283], [x0, 60 - hh, s * 283]], [0, 0, s], { tint: '#4f473e' }); }
    count.bridge++; count.at.push(F.i);
  }

  /* ---- billboard: steel mono-pole, panel 480 x 240 turned 35 degrees towards the riders coming in, catwalk with three lamps */
  function billboard(F) {
    var a = F.world(-60, 0, 0), b = F.world(60, 0, 0), rise = river.at(b[0], b[2]).s >= river.at(a[0], a[2]).s ? 1 : -1;
    F.cyl(0, -F.drop, 0, 17, 17, 380 + F.drop, 'rust', { tint: '#6b6259', seg: 8 });
    var P2 = F.sub(0, 380, 0, -rise * .61);
    P2.box(0, 0, 0, 480, 240, 40, 'rust', { tint: '#6c5a4c', skip: 'fb' });
    face(P2, 'corr', [[-240, 0, -20], [240, 0, -20], [240, 240, -20], [-240, 240, -20]], [0, 0, -1], { tint: '#7c7a72' });
    P2.pic(K.pick(SIGNS), 0, 0, 28, 480, 240);
    P2.box(0, -14, 50, 480, 6, 60, 'plate', { tint: '#50555a', skip: 'b' });
    P2.beam([0, -14, 0], [0, -14, 55], 7, 'rust', { tint: '#6c5a4c' });
    [-170, 0, 170].forEach(function (x) { P2.beam([x, -14, 60], [x, -14, 118], 6, 'plate', { tint: '#50555a' }); P2.box(x, -30, 110, 36, 14, 24, 'plate', { tint: '#44484a' }); });
    count.billboard++; count.at.push(F.i);
  }

  /* ---- steel water tower: six slanted legs with ring beams and bracing, tank with conical roof and a two-cone bottom, walkway with railing */
  function tower(F) {
    var y0 = -F.drop - 30, t = K.pick(['#8f9b92', '#a0a39a']), rust = '#6e675d', yA = y0 + (1000 - y0) / 3, yB = y0 + 2 * (1000 - y0) / 3, k, j, q;
    function lp(kk, y) { var r = 150 + (95 - 150) * (y - y0) / (1000 - y0), ang = kk * PI / 3; return [r * Math.sin(ang), y, r * Math.cos(ang)]; }
    for (k = 0; k < 6; k++) {
      F.tube(lp(k, y0), lp(k, 1000), 14, 'rust', { tint: rust, seg: 6 });
      var lev = [y0, yA, yB], up = [yA, yB, 1000];
      for (j = 0; j < 3; j++) F.tube(lp(k, lev[j]), lp((k + 1) % 6, up[j]), 5, 'rust', { tint: rust, seg: 4 });
    }
    [yA, yB].forEach(function (y) { for (k = 0; k < 6; k++) F.beam(lp(k, y), lp((k + 1) % 6, y), 12, 'rust', { tint: rust }); });
    F.cyl(0, 1000, 0, 165, 165, 190, 'plate', { tint: t, seg: 16 });
    F.cyl(0, 1190, 0, 168, 0.5, 95, 'plate', { tint: t, seg: 16 });
    F.cyl(0, 930, 0, 50, 128, 30, 'plate', { tint: t, seg: 16 });
    F.cyl(0, 960, 0, 128, 165, 40, 'plate', { tint: t, seg: 16 });
    F.tube([0, y0 - 10, 0], [0, 930, 0], 20, 'rust', { tint: rust, seg: 8 });
    F.cyl(0, 1000, 0, 185, 185, 8, 'rust', { tint: rust, seg: 12, cap: 1 });
    var RP = [];
    for (q = 0; q < 12; q++) { var ph = q * PI / 6, px = 182 * Math.sin(ph), pz = 182 * Math.cos(ph); F.cyl(px, 1008, pz, 2.5, 2.5, 38, 'plate', { tint: rust, seg: 4 }); RP.push([px, 1046, pz]); }
    for (q = 0; q < 12; q++) F.beam(RP[q], RP[(q + 1) % 12], 4, 'plate', { tint: rust });
    count.tower++; count.at.push(F.i);
  }

  /* ---- tower crane: square lattice mast 62 wide to 1900 with a 30-wide top, long lattice jib 1150, counter-jib with weights, cab, tie rods */
  function crane(F) {
    var mx = -520, y0 = -F.drop, h = 1900 + F.drop, t = '#b08f3e', lat = '#9a9690', k;
    F.box(mx, -F.drop - 30, 0, 90, F.drop + 60, 90, 'conc', { tint: '#9a948a', skip: 'u' });
    [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(function (c) { F.tube([mx + c[0] * 31, -F.drop - 20, c[1] * 31], [mx + c[0] * 31, 1900, c[1] * 31], 4, 'plate', { tint: '#8a8d8e', seg: 4 }); F.tube([mx + c[0] * 15, 1900, c[1] * 15], [mx + c[0] * 15, 2300, c[1] * 15], 3, 'plate', { tint: '#8a8d8e', seg: 4 }); });
    [[0, 31, 0], [0, -31, PI], [31, 0, H2], [-31, 0, -H2]].forEach(function (f) { F.cut('lattice', mx + f[0], y0, f[1], 62, h, { ry: f[2], repY: 6, tint: lat }); F.cut('lattice', mx + f[0] / 2, 1900, f[1] / 2, 30, 400, { ry: f[2], repY: 2, tint: lat }); });
    F.cut('lattice', mx + 575, 1880, 0, 1150, 80, { ry: 0, repY: 1, tint: t });
    F.beam([mx, 1960, -6], [mx + 1150, 1960, -6], 10, 'plate', { tint: t });
    F.beam([mx, 1880, -6], [mx + 1150, 1880, -6], 8, 'plate', { tint: t });
    F.box(mx + 900, 1846, 0, 40, 30, 40, 'plate', { tint: '#50555a' });
    F.beam([mx + 900, 1846, 0], [mx + 900, 1460, 0], 3, 'plate', { tint: '#3e4246' });
    F.cut('lattice', mx - 115, 1880, 0, 230, 80, { ry: 0, repY: 1, tint: t });
    F.beam([mx, 1960, -6], [mx - 230, 1960, -6], 10, 'plate', { tint: t });
    for (k = 0; k < 2; k++) F.box(mx - 200, 1800 - k * 80, 0, 120, 80, 120, 'conc', { tint: '#8f8a80' });
    F.box(mx - 75, 1790, 60, 110, 95, 110, 'plate', { tint: t });
    F.pic('winlow', mx - 75, 1800, 116, 90, 60);
    F.beam([mx, 2260, 0], [mx + 1100, 1960, 0], 6, 'plate', { tint: '#8b8f90' });
    F.beam([mx, 2260, 0], [mx - 230, 1960, 0], 6, 'plate', { tint: '#8b8f90' });
    count.crane++; count.at.push(F.i);
  }

  /* ---- everything: bridges first, then billboards, towers and cranes, all claimed before the buildings */
  var fb = across([n + 45, n + 55, n + 65, n + 80]); if (fb) bridge(fb);
  var bb = across([-45, -52, -58]); if (bb) bridge(bb);
  [-1, 1].forEach(function (side) {
    for (var i = -40 + R() * 40; i < n + 90; i += 36 + R() * 11) { if (L && R() < .5) continue; var F = K.place(i, side, K.D1 + 645, 420, 260, 700); if (F) billboard(F); }
  });
  for (var tw = 0, tt = 0; tw < (L ? 2 : 3) && tt < 14; tt++) { var FT = K.place(R() * n, K.pick([-1, 1]), K.D1 + 1500 + R() * 1100, 340, 340, 1300); if (FT) { tower(FT); tw++; } }
  for (var cr = 0, tc = 0; cr < (L ? 1 : 2) && tc < 14; tc++) { var FC = K.place(-60 + R() * (n + 120), K.pick([-1, 1]), K.D1 + 3400 + R() * 400, 1500, 300, 2300); if (FC) { crane(FC); cr++; } }
  (window.__skateCount = window.__skateCount || {}).land = count;
});
