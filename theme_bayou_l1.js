/* MOONLIT BAYOU, layer 1: the cypress trees nearest to the track, with hanging moss. Rows on both sides, thinner where houses and boats stand. */
(function () {
  'use strict';
  if (!window.Bayou) return;
  window.Bayou.layer('trees', function (ctx, W) {
    var rnd = W.rnd, G = W.water, L = { tree1: [], tree2: [], tree3: [], tree4: [] }, taken = [], made = 0;
    var free = function (x, z, r) { return taken.every(function (t) { return Math.hypot(t[0] - x, t[1] - z) > r + t[2]; }) && (W.areas || []).every(function (a) { return Math.hypot(a.x - x, a.z - z) > a.r + r * .5; }); };
    var ROWS = [[4300, 900, 10, 1], [6300, 1300, 9, .95], [8700, 1600, 9, .9], [11200, 2000, 9, .9]]; /* distance from the track, how much it varies, places between two trees, chance */
    [-1, 1].forEach(function (side) { ROWS.forEach(function (r, k) { for (var i = -40 + rnd() * r[2]; i < G.n + 45; i += r[2] * (.6 + rnd() * .8)) { if (rnd() > r[3]) continue; var u = rnd(), name = u < .34 ? 'tree1' : u < .60 ? 'tree2' : u < .80 ? 'tree3' : 'tree4', s = .80 + rnd() * .42, D = r[0] + rnd() * r[1], ok = false, p;
      for (var t = 0; t < 7 && !ok; t++, D += 330) { p = G.spot(i, side, D); if (G.track(p.x, p.z).D < D - 900) break; ok = free(p.x, p.z, 620) && W.fits(name, p.x, p.z, s) && !W.hides(p.x, p.z, 1500 * s) && !W.blocks(p.x, p.z, 950 * s) && W.moonless(name, p.x, p.z, s) < 9; } if (!ok) continue;
      taken.push([p.x, p.z, 620]); L[name].push({ x: p.x, z: p.z, ry: rnd() * 6.283, s: s, sy: .92 + rnd() * .16 }); made++; } }); });
    /* reeds in the shallow water around some of the trees and beside the houses */
    var reeds = [], clump = function (x, z, a, b) { var th = rnd() * 6.283, d = a + rnd() * b, s = .8 + rnd() * .8, px = x + Math.cos(th) * d, pz = z + Math.sin(th) * d; if (W.fits('reeds', px, pz, s)) reeds.push({ x: px, z: pz, ry: rnd() * 6.283, s: s }); };
    if (W.kit.reeds) { Object.keys(L).forEach(function (n) { L[n].forEach(function (p) { if (G.dist(p.x, p.z) > 8200 || rnd() > .55) return; for (var i = 0, m = 1 + Math.floor(rnd() * 3); i < m; i++) clump(p.x, p.z, 480 * p.s, 420); }); }); (W.hamlets || []).forEach(function (h) { for (var i = 0; i < 7; i++) clump(h.x - Math.sin(h.ry) * 700, h.z - Math.cos(h.ry) * 700, 500, 1300); }); if (reeds.length) W.put('reeds', reeds, { max: 11000, mirrored: false }); }
    Object.keys(L).forEach(function (n) { if (L[n].length) W.put(n, L[n], { card: true, far: 8000 }); }); W.trees = made;
  }, 6);
})();
