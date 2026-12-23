/* SKATE CITY - freight trains on the left bank: boxcars, tank cars, hoppers, flats with containers, locomotives; a few railway things beside the track */
SkateCity.layer('train', function (ctx, river) {
  'use strict';
  var K = SkateKit.make(ctx, river), R = K.rnd, PI = Math.PI, L = K.lite; K.seed(2117);
  var WALL = ['#6b6660', '#5f5a55', '#716a62', '#625c56'], GEAR = '#2a2624', DOOR = '#2b2e31', GRAVEL = '#7d766c';
  var CONT = ['#5d6a6b', '#7a5c4a', '#4f5a5c', '#6e6a5f'], TANK = ['#3b3a38', '#4a4846', '#5c5a55', '#2d2e2f'], LOCO = ['#5a2a24', '#4a2620', '#3c4954', '#46525b'];
  function pick(a) { return a[Math.floor(R() * a.length)]; }

  /* two bogies with two axles each (wheels as short drums), couplers at both ends */
  function gear(F) {
    [-200, 200].forEach(function (bx) {
      F.box(bx, 8, 0, 96, 14, 80, 'plate', { tint: '#2c2c2c' });
      [bx - 40, bx + 40].forEach(function (ax) { F.tube([ax, 18, -30], [ax, 18, 30], 18, 'rust', { seg: 6, cap: true, tint: '#2b2a29' }); });
    });
    coupler(F, -300, -1); coupler(F, 300, 1);
  }
  function coupler(F, x, s) { F.tube([x, 30, 0], [x + s * 22, 30, 0], 5, 'plate', { seg: 5, cap: true, tint: '#303233' }); }
  /* box-shaped end plates, darker than the sides */
  function endPlates(F) { F.box(-300.5, 44, 0, 3, 118, 110, 'rust', { tint: '#3b3530', skip: 'fbrt' }); F.box(300.5, 44, 0, 3, 118, 110, 'rust', { tint: '#3b3530', skip: 'fblt' }); }
  /* steel ladder down one end */
  function ladder(F) { var z = -22; F.beam([-304, 40, z - 6], [-304, 170, z - 6], 3, 'plate', { tint: '#3a3c3e' }); F.beam([-304, 40, z + 6], [-304, 170, z + 6], 3, 'plate', { tint: '#3a3c3e' }); for (var y = 60; y < 170; y += 30) F.beam([-304, y, z - 6], [-304, y, z + 6], 2.5, 'plate', { tint: '#3a3c3e' }); }

  /* boxcar: painted sides both ways, raised roof with a walkway, door rail, dark underframe, ladder */
  function boxcar(F) {
    var t = pick(WALL);
    F.box(0, 44, 0, 600, 118, 116, 'rust', { tint: t });
    F.pic('wagon' + (1 + Math.floor(R() * 4)), -64, 44, 66, 472, 118, { tint: '#b0aaa2' });
    F.pic('wagon' + (1 + Math.floor(R() * 4)), 64, 44, -66, 472, 118, { ry: PI, tint: '#b0aaa2' });
    F.box(0, 162, 0, 596, 14, 114, 'rust', { tint: '#55504b', top: 'roof', topTint: '#4b4a48' });
    F.box(0, 176, 0, 540, 3, 34, 'plate', { tint: '#3f4245' });
    F.beam([-220, 158, 72], [220, 158, 72], 3, 'plate', { tint: DOOR });
    F.box(0, 22, 0, 584, 22, 104, 'rust', { tint: GEAR });
    gear(F); endPlates(F); if (!L) ladder(F);
  }

  /* tank car: horizontal black or dirty-grey tank with end caps, dome, walkway with rails, saddles */
  function tank(F) {
    var t = pick(TANK);
    F.tube([-280, 120, 0], [280, 120, 0], 46, 'rust', { seg: 10, cap: true, tint: t });
    F.box(0, 22, 0, 580, 18, 96, 'rust', { tint: GEAR });
    [-180, 180].forEach(function (x) { F.box(x, 40, 0, 60, 34, 84, 'rust', { tint: GEAR }); });
    F.cyl(0, 166, 0, 22, 22, 16, 'plate', { seg: 10, cap: 1, tint: '#4a4c4d' });
    F.box(0, 164, 0, 500, 4, 34, 'plate', { tint: '#3f4245' });
    [-17, 17].forEach(function (z) { F.beam([-250, 168, z], [250, 168, z], 2.5, 'plate', { tint: '#3a3c3e' }); });
    gear(F);
  }

  /* open hopper: ribbed sides, sloped ends, gravel inside */
  function hopper(F) {
    var t = pick(WALL);
    F.box(0, 40, 0, 540, 110, 116, 'rust', { tint: t });
    F.quad([-300, 150, 58], [-300, 150, -58], [-270, 40, -58], [-270, 40, 58], 'rust', { tint: t });
    F.quad([300, 150, -58], [300, 150, 58], [270, 40, 58], [270, 40, -58], 'rust', { tint: t });
    [-180, -60, 60, 180].forEach(function (x) { [-62, 62].forEach(function (z) { F.beam([x, 40, z], [x, 150, z], 6, 'rust', { tint: '#4a4541' }); }); });
    F.box(0, 118, 0, 520, 30, 104, 'pave', { tint: GRAVEL });
    F.box(0, 22, 0, 540, 18, 100, 'rust', { tint: GEAR });
    gear(F);
  }

  /* flat wagon with one 40-foot or two 20-foot containers; a box picture on each long side */
  function flat(F) {
    var two = R() < .5, lens = two ? [232, 232] : [480], xs = two ? [-124, 124] : [0];
    F.box(0, 22, 0, 584, 18, 104, 'rust', { tint: GEAR });
    F.box(0, 40, 0, 600, 10, 116, 'plate', { tint: '#4b4a48' });
    lens.forEach(function (len, j) {
      var x = xs[j], px = x + (R() - .5) * (len - 120), c = pick(CONT);
      F.box(x, 50, 0, len, 102, 96, 'corr', { tint: c });
      F.pic('box' + (1 + Math.floor(R() * 4)), px, 55, 56, 92, 92, { tint: '#b8b2aa' });
      F.pic('box' + (1 + Math.floor(R() * 4)), px, 55, -56, 92, 92, { ry: PI, tint: '#b8b2aa' });
    });
    gear(F);
  }

  /* locomotive: long hood, cab with windows, fuel tank, exhaust stack, handrails, faded dark red or blue-grey paint */
  function loco(F) {
    var p = pick(LOCO), dk = '#202427';
    F.box(0, 22, 0, 800, 22, 104, 'rust', { tint: GEAR });
    [-280, 280].forEach(function (bx) { F.box(bx, 8, 0, 200, 14, 84, 'plate', { tint: '#2c2c2c' }); [-60, 0, 60].forEach(function (d) { F.tube([bx + d, 18, -30], [bx + d, 18, 30], 18, 'rust', { seg: 6, cap: true, tint: '#2b2a29' }); }); });
    coupler(F, -420, -1); coupler(F, 420, 1);
    F.box(-130, 44, 0, 540, 104, 110, 'rust', { tint: p, top: 'plate', topTint: '#3a3c3e' });   /* long low hood, top at 148 */
    F.box(-408, 44, 0, 24, 62, 96, 'rust', { tint: p });   /* low nose at the front */
    F.box(-140, 148, 0, 500, 6, 60, 'plate', { tint: '#3d3f41' });   /* grille deck on the hood */
    F.box(260, 44, 0, 240, 136, 116, 'rust', { tint: p, top: 'plate', topTint: '#3a3c3e' });   /* cab, top at 180: taller than the hood */
    F.box(260, 180, 0, 250, 5, 124, 'plate', { tint: '#3d3f41' });
    F.box(381, 112, 0, 4, 48, 96, 'plate', { tint: dk });
    [-58, 58].forEach(function (z) { F.box(240, 112, z, 90, 46, 3, 'plate', { tint: dk }); });
    F.box(-70, 6, 0, 180, 16, 96, 'plate', { tint: '#2c2e30' });
    F.cyl(-200, 168, -26, 8, 8, 26, 'plate', { seg: 8, cap: 1, tint: '#2a2a2a' });
    if (!L) [-62, 62].forEach(function (z) { F.beam([-400, 118, z], [140, 118, z], 2.5, 'plate', { tint: '#2b2d30' }); });
  }

  var MAKE = { box: boxcar, tank: tank, hopper: hopper, flat: flat, loco: loco };
  /* a train as a list of kinds: locomotive(s) at the head, then groups of one kind */
  function plan(wagons, locos) {
    var p = [], i, k, g;
    for (i = 0; i < locos; i++) p.push('loco');
    while (wagons > 0) { k = pick(['box', 'box', 'box', 'tank', 'hopper', 'flat']); g = Math.min(wagons, 2 + Math.floor(R() * 4)); for (i = 0; i < g; i++) p.push(k); wagons -= g; }
    return p;
  }
  /* lay trains one after another on one track, with long gaps; stops after `trains` trains */
  function track(D, trains, start, wmin, wmax, locos) {
    var cur = null, at = 0, done = 0;
    K.convoy(-1, D, 600, 40, function (F) {
      if (done >= trains) return 1e7;
      if (Math.abs(F.t) > .2) return 0;   /* too steep here: leave this slot empty, the train waits for flatter ground */
      if (!cur) { cur = plan(wmin + Math.floor(R() * (wmax - wmin + 1)), locos); at = 0; }
      var kind = cur[at], nx = cur[at + 1]; at++;
      MAKE[kind](F);
      if (at >= cur.length) { cur = null; done++; return done >= trains ? 0 : 2000 + R() * 4000; }
      /* spacing: a wagon is 600 long; a locomotive is 840 */
      return kind === 'loco' && nx === 'loco' ? 240 : kind === 'loco' || nx === 'loco' ? 120 : 0;
    }, { start: start });
  }

  /* main line: most trains on the track nearest the channel */
  track(K.D1 + 275, L ? 2 : 3, 2000 + R() * 4000, 10, 24, 1 + (R() < .4 ? 1 : 0));
  /* a few wagons on the second track */
  if (!L) track(K.D1 + 460, 1, 20000 + R() * 8000, 6, 9, 1);

  /* railway things beside the track, few: sleepers, relay cabinet, signal post, pile of gravel */
  function sleepers(F) { for (var layer = 0; layer < 2; layer++) for (var j = 0; j < 6 - layer; j++) F.box(-30 + j * 12 + layer * 6, layer * 7, 0, 10, 7, 102, 'ply', { tint: '#6b5846' }); }
  function cabinet(F) { F.box(0, 0, 0, 70, 6, 40, 'conc', { tint: '#9a968e' }); F.box(0, 6, 0, 60, 72, 32, 'corr', { tint: '#5f6a68', top: 'plate' }); }
  function signal(F) { F.tube([0, 0, 0], [0, 250, 0], 5, 'plate', { seg: 6, cap: true, tint: '#55595c' }); F.box(0, 214, 0, 12, 42, 14, 'plate', { tint: '#34373a' }); }
  function gravel(F) { F.cyl(0, 0, 0, 34, 3, 22, 'pave', { seg: 8, cap: 1, tint: GRAVEL }); }
  K.along(-1, K.D1 + 160, 16000, function (F) { if (R() < .6) sleepers(F); });
  K.along(-1, K.D1 + 578, 14000, function (F) { if (R() < .5) cabinet(F); });
  K.along(-1, K.D1 + 615, 30000, function (F) { if (R() < .6) signal(F); });
  K.along(-1, K.D1 + 660, 26000, function (F) { if (R() < .6) gravel(F); });
});
