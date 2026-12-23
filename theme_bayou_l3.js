/* MOONLIT BAYOU, layer 3: old ships at anchor. Few of them, each on the open side of the track, seen from behind with its lit cabin windows. */
(function () {
  'use strict';
  if (!window.Bayou) return;
  window.Bayou.layer('ships', function (ctx, W) {
    if (!W.kit.ship) return; var G = W.water, S = 2.35, list = [], turn = [.42, -.50, .30, -.36], n = Math.max(1, Math.round(G.n / 200)); W.areas = W.areas || []; W.ships = [];
    for (var k = 0; k < n; k++) {
      var mid = 96 + k * (G.n - 110) / n, v = G.views(Math.round(mid - 44), Math.round(mid + 44), 5400, 0), ok = false;
      for (var t = 0; t < v.length && !ok; t++) for (var u = 0; u < 4 && !ok; u++) {
        var D = 5000 + u * 450, p = G.spot(v[t][0], v[t][1], D); if (G.track(p.x, p.z).D < D - 500) continue; var y = G.at(p.x, p.z);
        ok = W.areas.every(function (a) { return Math.hypot(a.x - p.x, a.z - p.z) > a.r + 2900; }) && W.fits('ship', p.x, p.z, S, y) && !W.hides(p.x, p.z, 1500); if (!ok) continue;
        /* the bow (+x of the model) points the way the rider goes, turned a little */
        var f = ctx.path[v[t][0]].f, ry = Math.atan2(-f[2], f[0]) + turn[k % 4] * v[t][1]; G.level(p.x, p.z, 1700, 5200); W.areas.push({ x: p.x, z: p.z, r: 2300 }); W.ships.push({ x: p.x, y: y, z: p.z, i: v[t][0], side: v[t][1], ry: p.ry }); var from = G.seen(v[t][0], p.x, y, p.z)[1]; W.sight(from, p.x, p.z, 1.5); W.ships[W.ships.length - 1].from = from; list.push({ x: p.x, z: p.z, y: y, ry: ry, s: S });
      }
    }
    if (list.length) W.put('ship', list, { max: 26000 });
  }, 1);
})();
