/* Glowing spider web strung between hanging vines, cyan dew drops. Origin at top, hangs down -Y. */
(window.JungleProps = window.JungleProps || []).push({ id: 'spider_web_glow', cat: 'hang', size: 170, build: function (T, r) {
  var K = SkyPropKit, J = JungleKit, P = J.PAL, g = new T.Group();
  function mix(a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function sc(c, s) { return [c[0] * s, c[1] * s, c[2] * s]; }
  function pickCol() {
    var cols = [P.leafDeep, P.leaf, P.leafLight, P.leafTeal, P.fern];
    var a = cols[Math.floor(r() * cols.length)], b = cols[Math.floor(r() * cols.length)], k = r();
    return mix(a, b, k);
  }
  /* flat double-sided quad strip from a to b (XY plane, facing +Z), width w: one thread segment */
  function strip(a, b, w) {
    var dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1, nx = -dy / L * w / 2, ny = dx / L * w / 2;
    var A = [a[0] + nx, a[1] + ny, a[2]], B = [a[0] - nx, a[1] - ny, a[2]], C = [b[0] + nx, b[1] + ny, b[2]], D = [b[0] - nx, b[1] - ny, b[2]];
    var pos = [].concat(A, B, C, C, B, D);
    var geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new T.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3));
    return geo;
  }

  /* ---- the web: hub, radial spokes, concentric rings ---- */
  var N = 16, RINGS = 7, hub = [0, -62, 0], frame = [];
  for (var j = 0; j < N; j++) {
    var th = j / N * Math.PI * 2;
    frame.push([Math.cos(th) * 72, -62 + Math.sin(th) * 62, (r() - .5) * 4]);
  }
  function at(j, k) { /* point on spoke j at ring k (k=1..RINGS), slight sag toward +Z */
    var f = k / (RINGS + 1), p = frame[(j + N) % N];
    return [hub[0] + (p[0] - hub[0]) * f, hub[1] + (p[1] - hub[1]) * f, p[2] * f + Math.sin(f * Math.PI) * 3];
  }
  var spokes = [], rings = [], drops = [];
  for (j = 0; j < N; j++) {
    spokes.push(strip(hub, frame[j], .5));
    for (var k = 1; k <= RINGS; k++) {
      rings.push(strip(at(j, k), at(j + 1, k), .35));
      if (k % 3 === 0 && r() < .5) {
        var dp = at(j, k);
        drops.push(K.part(K.ico(1.3 + r() * .5, 0), P.glowCyan, { pos: [dp[0], dp[1] - .6, dp[2] + .8], scale: [1, 1.3, 1] }));
      }
    }
  }
  var threads = [];
  for (j = 0; j < spokes.length; j++) threads.push(K.part(spokes[j], sc(P.glowCyan, .35)));
  for (j = 0; j < rings.length; j++) threads.push(K.part(rings[j], sc(P.glowTeal, .6)));
  /* frame ring (outer edge) as a brighter loop */
  for (j = 0; j < N; j++) threads.push(K.part(strip(frame[j], frame[(j + 1) % N], .6), sc(P.glowCyan, .8)));

  var webGlow = J.leafMesh(threads, r, true);
  var dewGlow = J.leafMesh(drops, r, true);
  var wg = new T.Group(); wg.add(webGlow); wg.add(dewGlow);
  wg.userData.update = function (t) { var s = 1 + .025 * Math.sin(t * 1.4); wg.scale.setScalar(s); };
  g.add(wg);

  /* ---- supporting hanging vines (dark, wet) ---- */
  var stems = [], leaves = [];
  var supports = [
    [[-84, 6, 0], [-88, -30, 2], [-80, -68, -1], [-72, -62, 0]],
    [[84, 6, 0], [88, -30, -2], [80, -68, 1], [72, -62, 0]],
    [[-8, 8, 0], [0, -4, 0], [8, 4, 0]]
  ];
  var stemCol = mix(P.bark, P.barkWet, .5);
  for (var s = 0; s < supports.length; s++) {
    var v = J.vine(supports[s], 1.1 + r() * .3, { segs: 8, radial: 4, rnd: r });
    stems.push(K.part(v.stem, stemCol, { jitter: .1 }));
  }
  /* hanging vines on the outside of the web with heart leaves */
  var hangers = [
    [[-128, 22, 4], [-134, -20, 6], [-126, -70, 4], [-132, -118, 2]],
    [[126, 22, -4], [132, -24, -6], [124, -74, -4], [130, -120, -2]],
    [[-38, 30, -10], [-44, -10, -8], [-34, -50, -12]]
  ];
  for (var h = 0; h < hangers.length; h++) {
    var hv = J.vine(hangers[h], 1.0 + r() * .3, { segs: 8, radial: 4, leafEvery: 24, leafLen: 18 + r() * 8, leafShape: 'heart', rnd: r });
    stems.push(K.part(hv.stem, stemCol, { jitter: .1 }));
    for (var q = 0; q < hv.leaves.length; q++) leaves.push(K.part(hv.leaves[q], pickCol(), { jitter: .12 }));
  }
  g.add(K.mesh(stems, r));
  g.add(J.leafMesh(leaves, r));
  return g;
} });
