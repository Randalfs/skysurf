/* MOONLIT BAYOU, layer 2: stilt houses with lit windows, boardwalks and landing stages. They stand in small groups on the open side of the track, where a rider looks. */
(function () {
  'use strict';
  if (!window.Bayou) return;
  /* a group: [model, along the track, towards the track, turn, size]. 0,0 is the middle; the boardwalk runs along the front of the houses. Large and small groups take turns */
  var GROUPS = [
    [['house_a', 0, 0, 0, 1], ['house_b', -880, -70, .16, 1], ['house_c', 800, -130, -.18, 1], ['pier_a', -480, 432, 0, 1], ['pier_a', 280, 440, .02, 1], ['pier_b', -240, 780, .04, 1], ['boat_a', -480, 1010, 1.9, 1], ['boat_b', 60, 900, .5, 1], ['boat_b', 600, 640, -.2, 1]],
    [['house_c', 0, -40, .10, 1.12], ['pier_b', 60, 560, .06, 1], ['boat_a', -250, 640, 1.2, 1], ['boat_b', 330, 420, .3, 1]],
    [['house_c', -560, -60, .22, 1], ['house_d', 120, 0, 0, 1], ['house_b', 960, -90, -.24, 1], ['pier_a', 120, 330, 0, 1], ['pier_b', 520, 610, -.05, 1], ['boat_a', 250, 760, 1.3, 1], ['boat_b', -300, 560, .1, 1]],
    [['house_d', 0, 0, -.06, 1.1], ['pier_a', 80, 372, -.04, 1], ['boat_a', -330, 600, .7, 1], ['boat_b', 240, 580, -.4, 1]],
    [['house_b', -420, -20, .14, 1], ['house_a', 520, -60, -.08, 1], ['pier_a', 60, 420, 0, 1], ['pier_b', -220, 760, .06, 1], ['boat_a', 60, 900, 2.2, 1], ['boat_b', 560, 700, .2, 1]]
  ];
  window.Bayou.layer('houses', function (ctx, W) {
    var BIG = 1.3; /* the whole group is drawn larger, so that it reads from the ramps */
    var G = W.water, rnd = W.rnd, L = {}, k = 0, last = 0, GAP = 40; W.areas = W.areas || []; W.hamlets = [];
    var world = function (p, q) { var c = Math.cos(p.ry), s = Math.sin(p.ry), a = q[1] * BIG, b = q[2] * BIG; return { x: p.x + a * c + b * s, z: p.z - a * s + b * c, ry: p.ry + q[3], s: q[4] * BIG, n: q[0] }; };
    for (var i = 12; i < G.n - 4; i += GAP) {
      var set = GROUPS[k % GROUPS.length], list = G.views(i, i + GAP - 6, 4100, last), ok = false;
      for (var t = 0; t < list.length && !ok; t++) for (var u = 0; u < 4 && !ok; u++) {
        var D = 3850 + u * 260, p = G.spot(list[t][0], list[t][1], D); if (G.track(p.x, p.z).D < D - 450) continue; var y = G.at(p.x, p.z), all = set.map(function (q) { return world(p, q); });
        ok = W.areas.every(function (a) { return Math.hypot(a.x - p.x, a.z - p.z) > a.r + 2700; }) && !W.hides(p.x, p.z, 1700) && all.every(function (q) { return W.fits(q.n, q.x, q.z, q.s, y); }); if (!ok) continue;
        G.level(p.x, p.z, 1600, 5000); W.areas.push({ x: p.x, z: p.z, r: 2150 }); W.hamlets.push({ x: p.x, y: y, z: p.z, i: list[t][0], side: list[t][1], ry: p.ry }); all.forEach(function (q) { (L[q.n] = L[q.n] || []).push({ x: q.x, z: q.z, y: y, ry: q.ry, s: q.s }); }); W.sight(G.seen(list[t][0], p.x, y, p.z)[1], p.x, p.z); W.hamlets[W.hamlets.length - 1].from = G.seen(list[t][0], p.x, y, p.z)[1]; last = list[t][1]; k++;
      }
    }
    Object.keys(L).forEach(function (n) { W.put(n, L[n], { max: n.indexOf('house') ? 16000 : 26000 }); });
  }, 2);
})();
