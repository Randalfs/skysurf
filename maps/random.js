/* RANDOM TRACK - seeded procedural SkySurf map. Load BEFORE game.js.
   Same seed (+ length + difficulty) => the exact same track on every client (mulberry32 of a string hash; no Math.random in generation).
   localStorage: skysurf_seed (string, default random & stored), skysurf_len short|medium|long, skysurf_diff normal|medium|hard|expert (legacy skysurf_rand_len/diff also read).
   Modules: warm-up halfpipe, banked transfers, progressive switchbacks, camel humps, corkscrew, staggered offset ramps,
   split lanes, gap jump onto wide landing, boost-ring speed straight, run-out. Both-wall transitions between all modules. */
(function () {
  'use strict';
  var DS = 170;

  function hashStr(s) { var h = 2166136261 >>> 0; for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; } h ^= h >>> 13; h = Math.imul(h, 0x85ebca6b) >>> 0; h ^= h >>> 16; return h >>> 0; }
  function mulberry32(a) { return function () { a = (a + 0x6D2B79F5) | 0; var t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
  function env(i, a, b, e) { if (i < a || i > b) return 0; return Math.min(1, (i - a) / e, (b - i) / e); }
  function smooth(arr, R) { var n = arr.length; return arr.map(function (_, i) { var t = 0, w = 0; for (var b = i - R; b <= i + R; b++) { t += arr[Math.max(0, Math.min(n - 1, b))]; w++; } return t / w; }); }

  var LEN = { short: 440, medium: 640, long: 880 };
  var DIFF = {
    easy:   { ov: 7, ws: 1.08, ang: -3, gap: 3, gut: 160, hump: 10, curv: 0.85, maxGap: 1, base: 28 },
    medium: { ov: 6, ws: 1.00, ang: 0, gap: 4, gut: 220, hump: 12, curv: 1.0, maxGap: 1, base: 32 },
    hard:   { ov: 5, ws: 0.93, ang: 2, gap: 5, gut: 300, hump: 14, curv: 1.1, maxGap: 2, base: 36 },
    expert: { ov: 4, ws: 0.86, ang: 3, gap: 6, gut: 360, hump: 16, curv: 1.2, maxGap: 3, base: 40 }
  };
  var SPIRAL_LENS = [[-1, 12], [1, 6], [-1, 10], [1, 6], [-1, 8], [1, 8], [-1, 6], [1, 10], [-1, 4], [1, 10]];

  function generate(seed, lenKey, diffKey) {
    seed = String(seed);
    if (!LEN[lenKey]) lenKey = 'medium';
    if (!DIFF[diffKey]) diffKey = 'hard';
    var rng = mulberry32(hashStr(seed + '|' + lenKey + '|' + diffKey));
    var rI = function (a, b) { return a + Math.floor(rng() * (b - a + 1)); };
    var lerp = function (a, b, t) { return a + (b - a) * t; };
    var DP = DIFF[diffKey], BASE = DP.base;
    var K = [], D = [], side = [], pieces = [], mods = [], rings = [], gaps = [];
    var heading = 0;

    function mo(o) { return { w: Math.round(o.w * DP.ws), ang: o.ang + DP.ang, g: o.g }; }
    function fill(a, b, kf, df) { for (var i = a; i < b; i++) { K[i] = kf ? kf(i) : 0; D[i] = df ? df(i) : BASE; side[i] = 0; } }
    function both(a, b, len, o) { var n = Math.max(1, Math.round((b - a) / len)); for (var j = 0; j < n; j++) pieces.push({ s: 0, a: a + Math.round((b - a) * j / n), b: a + Math.round((b - a) * (j + 1) / n), o: o }); }
    function piece(s, i0, len, ov, o) { pieces.push({ s: s, a: i0, b: i0 + len + ov, o: o }); for (var i = i0; i < i0 + len; i++) side[i] = s; }
    function transition(a) { var b = a + rI(10, 12); fill(a, b); both(a, b, 12); return b; }
    function mod(name, a, b, extra) { var m = { name: name, a: a, b: b }; if (extra) for (var k in extra) m[k] = extra[k]; mods.push(m); }
    function noteHeading(a, b) { for (var i = a; i < b; i++) heading += K[i]; }
    // heading-steering sign: bias toward bringing the course back toward straight when it has wandered
    function steer() { if (heading > 1.2) return -1; if (heading < -1.2) return 1; return rng() < .5 ? -1 : 1; }

    var FIN_TARGET = LEN[lenKey], c = 0;

    // ---- warm-up halfpipe
    (function () {
      var b = rI(48, 62); fill(0, b, function (i) { return 0.014 * Math.sin((i - 4) * .12) * env(i, 4, b, 8); });
      both(0, b, 15, { w: 1300, ang: 50, g: 0 }); mod('warm-up halfpipe', 0, b); noteHeading(0, b); c = b;
    })();

    // ---- modules
    function mTransfers(a) { // alternating banked ramps
      var n = rI(8, 12), s = steer(), i0 = a, A = .030 * DP.curv, o = mo({ w: 1150, ang: 55, g: 0 });
      for (var j = 0; j < n; j++, s = -s) {
        var len = rI(10, 12); (function (i0, len, s) { fill(i0, i0 + len, function (i) { return s * A * Math.sin(Math.PI * (i - i0 + .5) / len); }); })(i0, len, s);
        piece(s, i0, len, DP.ov, o); i0 += len;
      }
      return [i0, 'banked transfers'];
    }
    function mSwitchbacks(a) { // progressively tighter
      var n = 8, s = steer(), i0 = a, o = mo({ w: 1200, ang: 54, g: 0 });
      for (var j = 0; j < n; j++, s = -s) {
        var len = Math.round(lerp(15, 10, j / (n - 1))), A = lerp(.020, .034, j / (n - 1)) * DP.curv;
        (function (i0, len, s, A) { fill(i0, i0 + len, function (i) { return s * A * Math.sin(Math.PI * (i - i0 + .5) / len); }); })(i0, len, s, A);
        piece(s, i0, len, DP.ov, o); i0 += len;
      }
      return [i0, 'switchbacks'];
    }
    function mHumps(a) { // camel humps: slope swells and eases, both walls
      var humps = rI(2, 3), per = 36, b = a + humps * per, amp = DP.hump, ph = rng() < .5 ? 0 : Math.PI, ks = steer();
      fill(a, b, function (i) { return ks * .012 * Math.sin((i - a) * .09) * env(i, a, b, 10); }, function (i) { return BASE + amp * Math.sin(2 * Math.PI * (i - a) / per + ph) * env(i, a, b, 8); });
      both(a, b, 12, mo({ w: 1250, ang: 52, g: 0 }));
      return [b, 'camel humps x' + humps];
    }
    function mCorkscrew(a) {
      var dir = steer(), i0 = a, tot = 0, A = .040 * DP.curv, j;
      for (j = 0; j < SPIRAL_LENS.length; j++) tot += SPIRAL_LENS[j][1];
      var b = a + tot;
      fill(a, b, function (i) { return dir * A * env(i, a, b, 10); });
      for (j = 0; j < SPIRAL_LENS.length; j++) { piece(SPIRAL_LENS[j][0] * dir, i0, SPIRAL_LENS[j][1], DP.ov, mo({ w: 1100, ang: 50 + (j % 3) * 2, g: 0 })); i0 += SPIRAL_LENS[j][1]; }
      return [b, 'corkscrew ' + (dir > 0 ? 'right' : 'left')];
    }
    function mStaggered(a) { // alternating ramps with lateral offsets (gutters)
      var n = rI(7, 9), s = steer(), i0 = a, gs = [0, 130, 260, 130], A = .022 * DP.curv;
      for (var j = 0; j < n; j++, s = -s) {
        var len = rI(10, 14), g = Math.min(gs[j % 4], DP.gut - 60);
        (function (i0, len, s) { fill(i0, i0 + len, function (i) { return s * A * Math.sin(Math.PI * (i - i0 + .5) / len); }); })(i0, len, s);
        piece(s, i0, len, DP.ov, mo({ w: 1250, ang: 52, g: g })); i0 += len;
      }
      return [i0, 'staggered offset ramps'];
    }
    function mSplit(a) { // twin lanes with a central gutter
      var b = a + rI(70, 100), ks = steer();
      fill(a, b, function (i) { return ks * .016 * Math.sin((i - a) * .10) * env(i, a, b, 10); });
      both(a, b, 14, mo({ w: 1250, ang: 52, g: DP.gut + 20 }));
      return [b, 'split lanes'];
    }
    function mGap(a) { // approach pipe -> gap -> wide landing
      var ap = 12, gl = DP.gap, land = 26, ga = a + ap, gb = ga + gl, b = gb + land;
      fill(a, b, function () { return 0; });
      for (var i = ga; i < gb; i++) D[i] = 150;
      both(a, ga, 12); both(gb, b, 13, { w: 1800, ang: 50, g: 0 });
      gaps.push({ a: ga, b: gb, landA: gb, landB: b });
      return [b, 'gap jump (' + gl + ' idx)'];
    }

    var MODS = { transfers: mTransfers, switchbacks: mSwitchbacks, humps: mHumps, corkscrew: mCorkscrew, staggered: mStaggered, split: mSplit, gap: mGap };
    var names = Object.keys(MODS), deck = [], prev = '', nCork = 0;
    var straightLen = lenKey === 'short' ? rI(70, 90) : rI(90, 120);
    var midEnd = FIN_TARGET - straightLen;
    for (var guard = 0; c < midEnd && guard < 60; guard++) {
      c = transition(c);
      if (c >= midEnd) break;
      var pick = null;
      for (var tries = 0; tries < 30 && !pick; tries++) {
        if (!deck.length) { deck = names.slice(); for (var q = deck.length - 1; q > 0; q--) { var r = Math.floor(rng() * (q + 1)), t = deck[q]; deck[q] = deck[r]; deck[r] = t; } }
        var cand = deck.shift();
        if (cand === prev) continue;
        if (cand === 'gap' && (gaps.length >= DP.maxGap || c < 110)) continue;
        if (cand === 'corkscrew' && nCork >= 2) continue;
        pick = cand;
      }
      if (!pick) pick = 'transfers';
      if (pick === 'corkscrew') nCork++;
      var a0 = c, res = MODS[pick](a0);
      noteHeading(a0, res[0]); mod(res[1], a0, res[0]); prev = pick; c = res[0];
    }

    // ---- boost-ring speed straight + run-out
    c = transition(c);
    var sa = c, FIN = sa + straightLen, ks2 = steer();
    fill(sa, FIN, function (i) { return ks2 * .018 * Math.sin((i - sa) * .07) * env(i, sa, FIN - 22, 10); }, function () { return BASE + 8; });
    both(sa, FIN, 14, { w: 1400, ang: 50, g: 0 });
    for (var r2 = sa + 6; r2 < FIN - 4; r2 += 4) rings.push(r2);
    mod('boost-ring straight', sa, FIN); noteHeading(sa, FIN);
    var N = FIN + 10;
    pieces.forEach(function (p) { if (p.b > FIN) p.b = FIN; });
    pieces = pieces.filter(function (p) { return p.b - p.a > 0; });

    // ---- finalize curvature & slope with smoothing (gap drops added after, unsmoothed)
    for (var z = FIN; z < N + 1; z++) { K[z] = 0; D[z] = 0; side[z] = 0; }
    var gapIdx = {}; gaps.forEach(function (g) { for (var i = g.a; i < g.b; i++) gapIdx[i] = 1; });
    var Ks = smooth(smooth(smooth(K, 6), 6), 5);
    var Dn = D.map(function (v, i) { return gapIdx[i] ? BASE : v; });
    var Ds = smooth(smooth(Dn, 5), 5);
    for (var i2 = 0; i2 < Ds.length; i2++) if (gapIdx[i2]) Ds[i2] = 150;
    for (i2 = FIN; i2 < Ds.length; i2++) Ds[i2] = 0;
    for (i2 = 0; i2 < 4; i2++) Ks[i2] = 0;

    // ---- big sweeping bends + hairpins + slope waves (the short module wiggles mostly smooth out, so this gives each track its shape)
    (function () {
      var A0 = sa, P1 = rI(140, 260), P2 = rI(65, 115), f1 = rng() * 6.283, f2 = rng() * 6.283, cv = DP.curv;
      var a1 = (.012 + rng() * .010) * cv, a2 = (.006 + rng() * .008) * cv, hp = [], nh = rI(1, lenKey === 'long' ? 3 : 2);
      for (var h = 0; h < nh; h++) { var at = rI(60, Math.max(61, A0 - 40)), tot = (1.5 + rng() * 1.3) * (rng() < .5 ? -1 : 1), sg = rI(18, 26); hp.push({ at: at, pk: tot / (sg * 2.5066), sg: sg }); mods.push({ name: 'hairpin ' + (tot > 0 ? 'right' : 'left'), a: at - sg * 2, b: at + sg * 2 }); }
      mods.sort(function (x, y) { return x.a - y.a; });
      var Ps = rI(90, 170), fs = rng() * 6.283, sa2 = .22 + rng() * .18;
      function bend(i) { var e = env(i, 30, A0 - 6, 30), v = a1 * Math.sin(6.283 * i / P1 + f1) + a2 * Math.sin(6.283 * i / P2 + f2); hp.forEach(function (q) { var d = (i - q.at) / q.sg; v += q.pk * Math.exp(-.5 * d * d); }); return v * e; }
      function clearOK(Kt) {
        var pts = [], th = 0, x = 0, y = 0, z = 0, i, j;
        for (i = 0; i < N; i++) { pts.push([x, y, z]); var k = i < FIN - 6 ? Kt[i] || 0 : 0, tm = th + k / 2; x += Math.sin(tm) * DS; z -= Math.cos(tm) * DS; th += k; if (i < FIN) y -= Ds[i] || 0; }
        for (i = 0; i < N; i += 2) for (j = i + 25; j < N; j += 2) { var pa = pts[i], pb = pts[j]; if (Math.abs(pa[1] - pb[1]) < 900 && Math.hypot(pa[0] - pb[0], pa[2] - pb[2]) < 1900) return false; }
        return true;
      }
      for (i2 = 0; i2 < Ds.length; i2++) if (!gapIdx[i2] && i2 > 40 && i2 < A0) Ds[i2] = Math.max(Math.min(Ds[i2], 23), Ds[i2] * (1 + sa2 * Math.sin(6.283 * i2 / Ps + fs) * env(i2, 40, A0, 20)));
      var base = Ks.slice();
      for (var sc = 1; sc > .05; sc *= .7) {
        var Kt = base.map(function (v, i) { return Math.max(-.05, Math.min(.05, v + bend(i) * sc)); });
        if (clearOK(Kt)) { for (i2 = 0; i2 < Kt.length; i2++) Ks[i2] = Kt[i2]; return; }
      }
    })();

    // ---- coverage per side & checkpoints
    var cov = { '-1': [], '1': [] };
    pieces.forEach(function (p) { for (var i = p.a; i < p.b; i++) { if (p.s <= 0) cov['-1'][i] = 1; if (p.s >= 0) cov['1'][i] = 1; } });
    function okSide(s, i) { for (var d = -1; d <= 4; d++) if (!cov[s][i + d]) return false; return true; }
    var cps = [], last = 0;
    while (last + 65 < FIN - 20) {
      var best = null, bs = 1e9;
      for (var wide = 0; wide < 2 && !best; wide++) {
        var lo = last + (wide ? 50 : 65), hi = Math.min(last + (wide ? 110 : 95), FIN - 20);
        for (var i3 = lo; i3 <= hi; i3++) {
          var L = okSide('-1', i3), R = okSide('1', i3); if (!L && !R) continue;
          var sc = Math.abs(i3 - (last + 80)) + ((L && R) ? 0 : 8);
          if (sc < bs) { bs = sc; best = { i: i3, s: (L && R) ? (cps.length % 2 ? 1 : -1) : (L ? -1 : 1) }; }
        }
      }
      if (!best) break;
      cps.push(best); last = best.i;
    }

    function makePath(api) {
      var n = api.N, fin = api.FINISH0, pts = [], th = 0, x = 0, y = 0, z = 0;
      for (var i = 0; i <= n; i++) {
        pts.push({ p: [x, y, z], th: th, f: [Math.sin(th), 0, -Math.cos(th)], r: [Math.cos(th), 0, Math.sin(th)] });
        if (i < n) {
          var k = i < fin - 6 ? (Ks[i] || 0) : 0, tm = th + k / 2;
          x += Math.sin(tm) * DS; z -= Math.cos(tm) * DS; th += k;
          if (i < fin) y -= Ds[i] || 0;
        }
      }
      return pts;
    }
    function build(api) {
      pieces.forEach(function (p, k) { if (p.s === 0) { api.addRamp(k, -1, p.a, p.b, p.o); api.addRamp(k, 1, p.a, p.b, p.o); } else api.addRamp(k, p.s, p.a, p.b, p.o); });
      cps.forEach(function (cp) { api.checkpoints.push({ i: cp.i, s: cp.s }); });
    }
    function sideAt(i) { return side[i] | 0; }

    var map = {
      id: 'random', name: 'RANDOM TRACK', diff: 'Random',
      N: N, W: 1200, G: 0, ang: 52, L: 12, seed: (hashStr(seed) % 999) + 1, hemi: .95, sun: 2.0,
      pal: [0x00e5ff, 0xff4081, 0xffea00, 0x7c4dff, 0x00e676],
      sky: { top: [.05, .12, .38], mid: [.95, .55, .45], bot: [.22, .1, .42] },
      makePath: makePath, build: build, start: { i: 3, s: -1 }, rings: rings, sideAt: sideAt
    };
    map.info = { seed: seed, len: lenKey, diff: diffKey, N: N, FIN: FIN, modules: mods, gaps: gaps, cps: cps, pieces: pieces, rings: rings, Ks: Ks, Ds: Ds };
    return map;
  }

  var ls = (typeof localStorage !== 'undefined') ? localStorage : null;
  function get(k) { try { return ls ? ls.getItem(k) : null; } catch (e) { return null; } }
  function make() { /* the track of the seed, length and difficulty that are saved; without a seed it gets a new one */
    var seed = get('skysurf_seed');
    if (!seed) { seed = Date.now().toString(36).slice(-5) + Math.floor((typeof performance !== 'undefined' ? performance.now() : 0) * 1000).toString(36).slice(-3); try { if (ls) ls.setItem('skysurf_seed', seed); } catch (e) {} }
    var lenK = get('skysurf_len') || get('skysurf_rand_len'), diffK = get('skysurf_diff') || get('skysurf_rand_diff');
    if (diffK === 'normal') diffK = 'medium';   /* multiplayer.js sends normal|hard */
    var MAP = generate(seed, lenK, diffK), I = MAP.info;
    window.RandomTrack = {
      seed: seed, len: I.len, diff: I.diff, N: MAP.N, modules: I.modules, generate: generate, fresh: make, /* fresh() = the saved seed, length or difficulty changed: the new map */
      describe: function () { return 'seed "' + I.seed + '" [' + I.len + '/' + I.diff + '] N=' + MAP.N + ': ' + I.modules.map(function (m) { return m.name + ' ' + m.a + '-' + m.b; }).join(' | '); }
    };
    return MAP;
  }
  (window.SkyMaps = window.SkyMaps || []).push(make());
  if (typeof module !== 'undefined' && module.exports) module.exports = { generate: generate, DS: DS };
})();
