/* MOONLIT BAYOU, far away: more and more cypress trees, flat pictures that melt into the mist, so that the forest has no end. */
(function () {
  'use strict';
  if (!window.Bayou) return;
  window.Bayou.layer('far trees', function (ctx, W) {
    var rnd = W.rnd, G = W.water, L = { tree1: [], tree2: [], tree3: [], tree4: [] }, N = Object.keys(L), S = W.phone ? 3300 : 2700, b = G.box;
    for (var x = b[0]; x < b[2]; x += S) for (var z = b[1]; z < b[3]; z += S) {
      var a = x + rnd() * S * .9, c = z + rnd() * S * .9, D = G.dist(a, c), u = rnd(), v = rnd(), w = rnd(); if (D < 12800 || D > 24500 || u > (D < 18000 ? .92 : .66)) continue;
      L[N[Math.floor(v * 4)]].push({ x: a, z: c, ry: w * 6.283, s: .95 + u * .55, sy: .92 + v * .2 });
    }
    N.forEach(function (n) { if (L[n].length) W.put(n, L[n], { onlyCard: true, mirrored: false, max: 36000 }); });
  }, 8);
})();
