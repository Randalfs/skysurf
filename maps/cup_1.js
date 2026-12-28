/* CUP 1 to 4: the four tracks of the family race. They cannot be chosen in the menu (hidden).
   This file also holds CupKit, the building kit of all four, so it has to be loaded before cup_2.js to cup_4.js, and all of them before game.js. */
(function () {
  'use strict';
  var DS = 170, DEG = Math.PI / 180;
  function smooth(a, R) { return a.map(function (_, i) { var t = 0, n = 0; for (var q = i - R; q <= i + R; q++) { t += a[Math.max(0, Math.min(a.length - 1, q))]; n++; } return t / n; }); }
  function within(i, a, b, e) { return i < a || i > b ? 0 : Math.min(1, (i - a) / e, (b - i) / e); }
  /* o: plan [[places, turn in degrees (+ right), slope], ...], wave(i) = extra slope, W, ang, cps [places], boosts [[place, side -1|0|1, highest speed]], lay(wall), extra = the usual map fields.
     The places of the plan together are N. */
  function map(o) {
    var turn = [], slope = [], N, FIN, W = o.W, A = o.ang * DEG, BOOSTS = [], EDGE = [], out = 0, far = 0, under = 0, was = 0, high = 0;
    o.plan.forEach(function (p) { for (var j = 0; j < p[0]; j++) { turn.push(p[1] * DEG / p[0]); slope.push(p[2]); } });
    N = turn.length; FIN = N - 10; turn = smooth(smooth(turn, 8), 8); slope = smooth(slope, 8);
    function makePath() {
      var pts = [], th = 0, x = 0, y = 0, z = 0;
      for (var i = 0; i <= N; i++) {
        pts.push({ p: [x, y, z], th: th, f: [Math.sin(th), 0, -Math.cos(th)], r: [Math.cos(th), 0, Math.sin(th)] });
        if (i < N) { var k = i < FIN - 8 ? turn[i] : 0, m = th + k / 2; x += Math.sin(m) * DS; z -= Math.cos(m) * DS; th += k; if (i < FIN) y -= DS * (slope[i] + (o.wave ? o.wave(i) : 0)); }
      }
      return pts;
    }
    function build(api) {
      var tri = [], k = 0;
      /* what leans over the rider is glass: he can lean on it and still see the sky (a ramp of the game would show its dark underside there) */
      var glass = [], shade = [], bow = [0xffffff, 0x8fe9ff, 0xffffff, 0xffd9f3].map(function (h) { return new api.THREE.Color(h); });
      function pane(s, a, b, u) {
        for (var i = a; i < b; i++) for (var j = 0; j < 2; j++) {
          var t0 = j / 2, t1 = t0 + .5, p = api.rampPt(i, s, t0, u), q = api.rampPt(i, s, t1, u), r = api.rampPt(i + 1, s, t1, u), v = api.rampPt(i + 1, s, t0, u), c = bow[(i >> 1) % 4];
          api.addTri(p, q, r); api.addTri(p, r, v); [p, q, r, p, r, v].forEach(function (z) { glass.push(z[0], z[1], z[2]); shade.push(c.r, c.g, c.b); });
        }
      }
      /* a wall is a stack of strips, each [width, steepness], lying edge to edge: nothing overlaps, and there is no step to trip over */
      function wall(s, a, b, strips, len) {
        for (var i = a; i < b; i += len || 14) {
          var x = 0, y = 0, X = 0, C = [[0, 0]], e = Math.min(i + (len || 14), b);
          strips.forEach(function (q, n) { var u = n ? { w: q[0], ang: q[1], g: 0, lat: s * x, y: y } : { w: q[0], ang: q[1], g: 0 }; if (q[1] > 90) pane(s, i, e, u); else api.addRamp(k + n, s, i, e, u); x += q[0] * Math.cos(q[1] * DEG); y += q[0] * Math.sin(q[1] * DEG); if (x > X) C.push([x, y]); X = Math.max(X, x); });
          for (var n = i; n <= e; n++) { var E = EDGE[n] = EDGE[n] || {}, w = E[s]; E[s] = w ? [Math.max(w[0], X), Math.min(w[1], y), w[0] < X ? w[2] : C] : [X, y, C]; }
          k++;
        }
      }
      o.lay(wall, api, FIN);
      (o.cps || []).forEach(function (c) { var q = Array.isArray(c) ? c : [c, api.checkpoints.length % 2 ? 1 : -1]; api.checkpoints.push({ i: q[0], s: q[1], o: { w: W, ang: o.ang, g: 0, t: .4, v: o.back || 1300 } }); });
      /* boosts: arrows painted on the track. The game itself draws a high orange curtain for every boost it finds when it lays the track, and that hides the way;
         so they are handed over just after that. */
      BOOSTS.length = 0; var L = [];
      function pt(i, s, t) { var p = api.rampPt(i, s, t, { w: W, ang: o.ang, g: 0 }), q = api.path[i], h = 7; return [p[0] - s * q.r[0] * Math.sin(A) * h, p[1] + Math.cos(A) * h, p[2] - s * q.r[2] * Math.sin(A) * h]; }
      function mix(a, b, u) { return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u]; }
      function at(x, s, t) { var i = Math.floor(x); return mix(pt(i, s, t), pt(i + 1, s, t), x - i); }
      function arm(x0, s0, t0, x1, s1, t1, d) { var n = 6, j, a, b, c, e; for (j = 0; j < n; j++) { var u = j / n, v = (j + 1) / n; a = at(x0 + (x1 - x0) * u, s0, t0 + (t1 - t0) * u); b = at(x0 + (x1 - x0) * u + d, s0, t0 + (t1 - t0) * u); c = at(x0 + (x1 - x0) * v + d, s1, t0 + (t1 - t0) * v); e = at(x0 + (x1 - x0) * v, s1, t0 + (t1 - t0) * v); tri.push(a, b, c, a, c, e); } }
      (o.boosts || []).forEach(function (b) {
        var i = b[0], s = b[1], lat = W * Math.cos(A) * .56, g;
        for (g = 0; g < 3; g++) { var x = i + g * 1.5; if (s) { arm(x + 1.1, s, .56, x, s, .3, .7); arm(x + 1.1, s, .56, x, s, .82, .7); } else { arm(x + 1.1, -1, 0, x, -1, .26, .7); arm(x + 1.1, 1, 0, x, 1, .26, .7); } }
        L.push({ i0: i, i1: i + 5, lat: s * lat, half: s ? W * Math.cos(A) * .34 : 1900, add: [s ? 1300 : 2600, 0], max: b[2] });
      });
      if (o.flow) L.push({ i0: 6, i1: FIN - 4, lat: 0, half: 1900, add: [900, 0], max: o.flow, _t: Infinity }); /* a silent current along the whole track: whoever has almost stopped is carried on */
      if (glass.length) {
        var gg = new api.THREE.BufferGeometry(); gg.setAttribute('position', new api.THREE.Float32BufferAttribute(glass, 3)); gg.setAttribute('color', new api.THREE.Float32BufferAttribute(shade, 3));
        var gm = new api.THREE.Mesh(gg, new api.THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: .26, depthWrite: false, side: api.THREE.DoubleSide }));
        gm.name = 'glass'; gm.userData.noClear = gm.userData.tcl = gm.userData.track = true; api.add(gm);
      }
      if (tri.length) {
        var ge = new api.THREE.BufferGeometry(), P = []; tri.forEach(function (p) { P.push(p[0], p[1], p[2]); }); ge.setAttribute('position', new api.THREE.Float32BufferAttribute(P, 3));
        var m = new api.THREE.Mesh(ge, new api.THREE.MeshBasicMaterial({ color: o.arrow || 0xfff06a, side: api.THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
        m.name = 'boost arrows'; m.userData.noClear = m.userData.tcl = m.userData.track = true; api.add(m);
      }
      Promise.resolve().then(function () { BOOSTS.length = 0; L.forEach(function (b) { BOOSTS.push(b); }); });
    }
    /* over the edge and already lower than it: there is no way back in from outside, so nobody has to wait for the long fall */
    function lost(p, q, i, dt) {
      var l = (p.x - q.p[0]) * q.r[0] + (p.z - q.p[2]) * q.r[2], sd = l < 0 ? -1 : 1, e = (EDGE[i] || {})[sd], n, m, gap = !e;
      if (gap) { for (n = i; n > i - 9 && !e; n--) e = (EDGE[n] || {})[sd]; for (n = i, m = 0; n < i + 9 && !m; n++) m = (EDGE[n] || {})[sd]; if (e && m) e = [Math.max(e[0], m[0]), 0]; } /* over a jump: the wider of the walls before and behind it counts */
      var a = Math.abs(l), beyond = e && a > e[0] + 36; out = beyond && !gap && p.y < q.p[1] + e[1] - 30 ? out + dt : 0;
      far = beyond && a > was - .01 && p.y < high ? far + dt : 0; was = a; high = p.y; /* or still higher than the edge, but sinking and not on the way back to the track */
      if (!gap && !out) for (n = 1; n < e[2].length; n++) if (a < e[2][n][0]) { m = e[2][n - 1]; if (p.y < q.p[1] + m[1] + (e[2][n][1] - m[1]) * (a - m[0]) / (e[2][n][0] - m[0]) - 90) under += dt; else under = 0; break; } /* behind the wall, under what one rides on */
      if (out < .12 && far < .6 && under < .12) return false; under = 0; out = far = 0; return true;
    }
    return Object.assign({ lost: lost, edge: EDGE, N: N, W: W, G: 0, ang: o.ang, L: 14, hidden: true, makePath: makePath, build: build, boosts: BOOSTS, sideAt: function () { return 0; }, start: { i: 3, s: -1, o: { w: W, ang: o.ang, g: 0, t: .3, v: 900 } } }, o.extra);
  }
  function every(a, b, n) { var L = []; for (; a < b; a += n) L.push(a); return L; }
  /* Many worlds put scenery 1900 and more beside the track. In the race nothing may stand closer than 2600: take such pieces away, whole islands, not halves of them. */
  var ROOM = 2700, SIZE = 7000;
  function clear() {
    var T = window.THREE, sc = window.__ctx && window.__ctx.scene, path = window.__g && window.__g.path; if (!T || !sc || !path) return 0;
    var grid = new Map(), v = new T.Vector3(), m = new T.Matrix4(), zero = new T.Matrix4().makeScale(0, 0, 0), ball = new T.Sphere(), box = new T.Box3(), away = new Set(), gone = 0;
    path.forEach(function (q) { var k = Math.floor(q.p[0] / ROOM) + ',' + Math.floor(q.p[2] / ROOM); (grid.get(k) || grid.set(k, []).get(k)).push(q.p); });
    function close(x, y, z, r) { var a = Math.floor((x - r) / ROOM), b = Math.floor((x + r) / ROOM), c = Math.floor((z - r) / ROOM), d = Math.floor((z + r) / ROOM); for (var i = a; i <= b; i++) for (var j = c; j <= d; j++) { var L = grid.get(i + ',' + j) || []; for (var n = 0; n < L.length; n++) { var p = L[n], e = r; if ((p[0] - x) * (p[0] - x) + (p[1] + 250 - y) * (p[1] + 250 - y) + (p[2] - z) * (p[2] - z) < e * e) return true; } } return false; }
    function near(a, mat) { for (var k = 0; k < a.count; k++) { v.fromBufferAttribute(a, k).applyMatrix4(mat); if (close(v.x, v.y, v.z, ROOM)) return true; } return false; }
    sc.updateMatrixWorld(true);
    sc.traverse(function (o) {
      if (!o.isMesh || o.isSkinnedMesh || !o.visible || o.userData.track || o.userData.noClear || o.userData.batched || !o.geometry || !o.geometry.attributes.position) return;
      for (var q = o.parent; q; q = q.parent) if (!q.visible || q.userData.noClear || away.has(q)) return;
      var g = o.geometry, a = g.attributes.position; if (!g.boundingSphere) g.computeBoundingSphere(); if (!(g.boundingSphere.radius >= 0)) return;
      if (o.isInstancedMesh) {
        var ch = false; if (a.count * o.count > 3e6) return;
        for (var n = 0; n < o.count; n++) { o.getMatrixAt(n, m); if (Math.abs(m.determinant()) < 1e-6) continue; m.premultiply(o.matrixWorld); ball.copy(g.boundingSphere).applyMatrix4(m); if (ball.radius > SIZE / 2 || !close(ball.center.x, ball.center.y, ball.center.z, ROOM + ball.radius) || !near(a, m)) continue; o.setMatrixAt(n, zero); ch = true; gone++; }
        if (ch) o.instanceMatrix.needsUpdate = true; return;
      }
      ball.copy(g.boundingSphere).applyMatrix4(o.matrixWorld); if (ball.radius > SIZE / 2 || !close(ball.center.x, ball.center.y, ball.center.z, ROOM + ball.radius) || !near(a, o.matrixWorld)) return;
      var top = o; for (q = o.parent; q && q !== sc; q = q.parent) { box.setFromObject(q); if (Math.max(box.max.x - box.min.x, box.max.z - box.min.z) > SIZE / 2) break; top = q; } /* the whole island it belongs to */
      away.add(top); top.visible = false; gone++;
    });
    return gone;
  }
  function soon(id) { if (/^(cup_|school)/.test(id)) { clear(); [150, 1000, 3000].forEach(function (t) { setTimeout(function () { if (/^(cup_|school)/.test(localStorage.getItem('skysurf_map'))) clear(); }, t); }); } } /* again a little later: some worlds build in steps */
  if (window.addEventListener) { addEventListener('skysurf:map', function (e) { soon(e.detail && e.detail.id); }); addEventListener('load', function () { soon(localStorage.getItem('skysurf_map')); }); }
  window.CupKit = { clear: clear, map: map, within: within, every: every };

  /* ---------- CUP 1, round 1: one wide halfpipe without a single gap. Its walls bend inwards at the top like a real halfpipe, so hardly anybody can leave it.
     0-154 long waves | 154-308 wide bends | 308-392 THE BARREL: the walls roll over like a breaking wave | 392-524 bigger waves | 524-640 bends | 640-710 home straight
     Low line: the rings. High line: the arrows on the walls, faster, but you have to steer up there. */
  var W = 1150, ANG = 48, OPEN = [[W, ANG], [360, 68], [200, 88], [150, 108]], BARREL = OPEN.slice(0, 3).concat([[430, 112], [520, 134], [380, 156]]);
  window.SkyMaps = window.SkyMaps || [];
  window.SkyMaps.push(map({
    W: W, ang: ANG, flow: 1000,
    plan: [[24, 0, .11], [56, 28, .06], [56, -54, .05], [34, 0, .05], [66, 54, .05], [66, -54, .05], [84, 30, .05], [60, 28, .05], [70, -56, .05], [68, 50, .05], [56, -36, .05], [80, 18, .07]],
    wave: function (i) { return .05 * Math.sin((i - 40) * 2 * Math.PI / 38) * within(i, 40, 154, 12) + .06 * Math.sin((i - 392) * 2 * Math.PI / 44) * within(i, 392, 524, 12); },
    lay: function (wall, api, FIN) { [[0, 308, OPEN], [308, 392, BARREL], [392, FIN, OPEN]].forEach(function (q) { wall(-1, q[0], q[1], q[2]); wall(1, q[0], q[1], q[2]); }); },
    cps: every(30, 694, 26),
    boosts: every(44, 690, 32).map(function (i) { return [i, 0, 1700]; }).concat([[60, 1, 2700], [170, -1, 2700], [215, 1, 2700], [270, -1, 2700], [412, 1, 2700], [450, -1, 2700], [500, 1, 2700], [560, -1, 2700], [610, 1, 2700]]),
    extra: {
      id: 'cup_1', name: 'CUP 1', diff: 'Beginner', seed: 1201, hemi: 1.05, sun: 2.3, killDepth: 140,
      pal: [0x36c9ff, 0xffc93c, 0xff5fa2, 0x2ee6a6, 0x8f6bff], sky: { top: [.1, .34, .85], mid: [1, .8, .66], bot: [.45, .34, .75] },
      rings: every(20, 40, 8).concat(every(316, 386, 11), every(650, 704, 11))
    }
  }));
})();
