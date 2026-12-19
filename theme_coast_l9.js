/* COASTAL CLIFFS - detail layer 9: the fishing village.
   Wraps the 'coast' chain (base theme and the earlier layers chain through base.apply) and adds, on the left clifftop:
   - a whitewashed village of about 25 houses in three terraces that step back from the cliff edge: stone plinths,
     pitched terracotta roofs with gable ends, some flat roofs with water tanks, blue doors with white lintels, blue
     shutters, window boxes with green and pink flowers, bougainvillea on the corners, chimneys
   - a stone retaining wall along the cliff edge and a stepped stone stair between two terraces
   - cypress trees between the houses
   - a chapel with a whitewashed tower, a belfry with a gold bell, a terracotta spire and a gold cross, a blue door
     and a flight of front steps
   - a net drying rack on the village square that sways in the wind
   On the open water far right: a harbour with a curved stone breakwater, a red-banded lighthouse tower on the mole,
   a stone quay with bollards, crates and barrels, a net rack, and four moored fishing boats that bob, pitch and roll
   on the swell (ctx.addAnimated).
   Layout: each piece is placed in world space from a frame at the nearest path point, so heights follow the cliff and
   sea formulas of theme_coast.js (the course descends, so lateral offsets alone are not enough). Every piece is
   tested against all ctx.path points with 2600 units of horizontal clearance plus its own footprint radius, so
   nothing sits over the flight corridor and nothing is inside the cliff face.
   Build: one vertex-coloured standard material; the static village and harbour are merged into one mesh, each
   boat and each net rack is its own small group, and one net canvas texture is used. No shadows. Everything owned
   here is disposed on teardown. */
(function () {
  'use strict';
  var PI = Math.PI, TAU = Math.PI * 2;
  var SEA = 1500, HW = 30000, CLEAR = 2600;
  var VIL_IDX = 0.42, HAR_IDX = 0.2, HAR_LAT = 11500;
  var ROWS = [
    { L: -3450, a0: -1420, step: 330, n: 9, skip: 0.10 },
    { L: -4450, a0: -1380, step: 340, n: 8, skip: 0.12 },
    { L: -5450, a0: -1100, step: 360, n: 7, skip: 0.15 }
  ];
  var CHAPEL = { a: 250, L: -6450 };
  var C_WHITE = 0xf4f1e8, C_STONE = 0x9d937f, C_STONE2 = 0xb3ab97, C_TILE = [0xc4623a, 0x9d4a2d, 0xb8583a];
  var C_BLUE = 0x2a64b3, C_SHUT = 0x3f83cc, C_GLASS = 0x2d3e4f, C_GREEN = 0x2e5b3c, C_PINK = 0xd0488b;
  var C_GOLD = 0xd7aa48, C_CREAM = 0xefe9da, C_WOOD = 0x9a6a3c, C_TANK = 0x8a6a48, C_RED = 0xc23b2e;
  var C_CYPRESS = [0x2e5b3c, 0x264d33, 0x37673f];
  var BOAT_HULLS = [0x2f6fb0, 0xb8432f, 0xf2f0ea, 0x2a8a6a];

  function lerp(a, b, t) { return a + (b - a) * t; }
  function clamp01(t) { return t < 0 ? 0 : (t > 1 ? 1 : t); }
  function cliffH(p) { return 1100 + 650 * (0.5 + 0.5 * Math.sin(p[2] * 0.00031 + p[0] * 0.00017 + 0.7)) + 180 * Math.sin(p[0] * 0.0011 + p[2] * 0.0007); }
  function seaY(pt) { return pt.p[1] - SEA; }
  function cv(w, h) { try { var c = document.createElement('canvas'); c.width = w; c.height = h; var g = c.getContext('2d'); return g ? { c: c, g: g } : null; } catch (e) { return null; } }
  function unitXZ(x, z) { var l = Math.hypot(x, z) || 1; return [x / l, z / l]; }

  /* clifftop height above the sea at lateral L (negative = left, the cliff side), same knots as theme_coast.js */
  function topAt(AR, jj, L) {
    var p = AR[jj].p, H = cliffH(p), n = Math.sin(jj * 0.37) * 0.5 + Math.sin(jj * 0.113 + 1.3) * 0.5;
    var s1 = Math.sin(jj * 0.05), s2 = Math.sin(jj * 0.021 + 2), s3 = Math.sin(jj * 0.013 + 0.7);
    if (L >= -3100) return H + 40 * n;
    if (L >= -4600) return lerp(H + 40 * n, H + 60 * s1, (-3100 - L) / 1500);
    if (L >= -8800) return lerp(H + 60 * s1, H + 90 * s2, (-4600 - L) / 4200);
    return lerp(H + 90 * s2, H + 150 * s3, clamp01((-8800 - L) / (HW - 8800)));
  }

  /* net texture: brown twine grid on a transparent ground */
  function netCanvas() {
    var o = cv(128, 128); if (!o) return null;
    var g = o.g, x, y;
    g.clearRect(0, 0, 128, 128);
    g.strokeStyle = 'rgba(120,92,58,1)'; g.lineWidth = 5;
    for (x = 0; x <= 128; x += 16) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 128); g.stroke(); }
    for (y = 0; y <= 128; y += 16) { g.beginPath(); g.moveTo(0, y); g.lineTo(128, y); g.stroke(); }
    return o.c;
  }

  function build(ctx) {
    var T = ctx.THREE || window.THREE, AR = ctx.path || [], PL = AR.length;
    if (!T || PL < 8) return null;
    var rnd = ctx.rnd || Math.random;
    var disposables = [], mats = [], bobs = [], nets = [], k, q;
    function keep(o) { disposables.push(o); return o; }

    /* course clearance: every piece keeps 2600 units (plus its own radius) from every path point */
    var TX = new Float64Array(PL), TZ = new Float64Array(PL);
    for (k = 0; k < PL; k++) { TX[k] = AR[k].p[0]; TZ[k] = AR[k].p[2]; }
    function clearOf(x, z, R) {
      var lim = (R + CLEAR) * (R + CLEAR);
      for (var i = 0; i < PL; i++) { var dx = TX[i] - x, dz = TZ[i] - z; if (dx * dx + dz * dz < lim) return false; }
      return true;
    }
    function nearest(x, z) {
      var best = 0, bd = Infinity;
      for (var i = 0; i < PL; i++) { var dx = TX[i] - x, dz = TZ[i] - z, d = dx * dx + dz * dz; if (d < bd) { bd = d; best = i; } }
      return best;
    }
    /* frame at a path index: R = lateral right (sea on the positive side), F = horizontal forward, made orthogonal to R */
    function frame(j) {
      var P = AR[j], Q1 = AR[Math.max(0, j - 3)], Q2 = AR[Math.min(PL - 1, j + 3)];
      var R = unitXZ(P.r[0], P.r[2]);
      var F = unitXZ(Q2.p[0] - Q1.p[0], Q2.p[2] - Q1.p[2]);
      var d = F[0] * R[0] + F[1] * R[1];
      F = unitXZ(F[0] - R[0] * d, F[1] - R[1] * d);
      return { p: P.p, F: F, R: R, j: j };
    }
    function at(fr, a, L) { return [fr.p[0] + fr.F[0] * a + fr.R[0] * L, fr.p[2] + fr.F[1] * a + fr.R[1] * L]; }
    /* clifftop (or sea) height for a world point, taken from its nearest path point */
    function groundAt(x, z) {
      var j = nearest(x, z), P = AR[j], R2 = unitXZ(P.r[0], P.r[2]);
      var L = (x - P.p[0]) * R2[0] + (z - P.p[2]) * R2[1];
      var sea = seaY(P);
      return { j: j, y: sea + topAt(AR, j, L), sea: sea };
    }
    function yawOf(F) { return Math.atan2(-F[1], F[0]); }

    /* unit templates: scaled per piece (box size, cylinder radius and height, cone radius and height) */
    function triGeo(arr) {
      var g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(arr, 3));
      g.computeVertexNormals();
      return keep(g);
    }
    var U = {
      box: keep(new T.BoxGeometry(1, 1, 1)),
      cyl: keep(new T.CylinderGeometry(1, 1, 1, 10, 1)),
      cone: keep(new T.ConeGeometry(1, 1, 10, 1)),
      sph: keep(new T.SphereGeometry(1, 8, 6)),
      plane: keep(new T.PlaneGeometry(1, 1)),
      /* pitched roof slopes: ridge along local x, eaves at z = +-0.5, height 0..1 */
      roof: triGeo([
        -.5, 0, -.5, .5, 0, -.5, .5, 1, 0, -.5, 0, -.5, .5, 1, 0, -.5, 1, 0,
        -.5, 0, .5, .5, 0, .5, .5, 1, 0, -.5, 0, .5, .5, 1, 0, -.5, 1, 0
      ]),
      /* gable end walls in the two x ends */
      gable: triGeo([
        -.5, 0, -.5, -.5, 0, .5, -.5, 1, 0,
        .5, 0, -.5, .5, 1, 0, .5, 0, .5
      ])
    };

    var vmat = keep(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0, side: T.DoubleSide, envMapIntensity: 0.9 }));
    mats.push(vmat);
    var netTex = null;
    var nc = netCanvas();
    if (nc) { netTex = keep(new T.CanvasTexture(nc)); netTex.wrapS = netTex.wrapT = T.RepeatWrapping; netTex.repeat.set(6, 3); netTex.needsUpdate = true; }
    var netMat = keep(new T.MeshStandardMaterial({ map: netTex, transparent: true, alphaTest: 0.3, side: T.DoubleSide, roughness: 0.9, metalness: 0 }));
    mats.push(netMat);

    /* merged builder: world-space triangles with per-vertex colour, one BufferGeometry at the end */
    function Bld() { this.p = []; this.n = []; this.c = []; this.ix = []; this.v = 0; }
    var _v = new T.Vector3(), _n = new T.Vector3(), _m3 = new T.Matrix3();
    Bld.prototype.put = function (g, M, c) {
      var pa = g.attributes.position.array, na = g.attributes.normal ? g.attributes.normal.array : null;
      var idx = g.index ? g.index.array : null, nv = pa.length / 3, base = this.v, m3 = _m3.getNormalMatrix(M), i;
      for (i = 0; i < nv; i++) {
        _v.set(pa[i * 3], pa[i * 3 + 1], pa[i * 3 + 2]).applyMatrix4(M);
        this.p.push(_v.x, _v.y, _v.z);
        if (na) { _n.set(na[i * 3], na[i * 3 + 1], na[i * 3 + 2]).applyMatrix3(m3).normalize(); this.n.push(_n.x, _n.y, _n.z); }
        else this.n.push(0, 1, 0);
        this.c.push(c.r, c.g, c.b);
      }
      if (idx) for (i = 0; i < idx.length; i++) this.ix.push(base + idx[i]);
      else for (i = 0; i < nv; i++) this.ix.push(base + i);
      this.v += nv;
    };
    Bld.prototype.geo = function () {
      var g = keep(new T.BufferGeometry());
      g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3));
      g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3));
      g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3));
      g.setIndex(new T.Uint32BufferAttribute(this.ix, 1));
      return g;
    };
    var _q = new T.Quaternion(), _e = new T.Euler(), _pv = new T.Vector3(), _sv = new T.Vector3();
    function M4(x, y, z, sx, sy, sz, yaw, pitch, roll) {
      var m = new T.Matrix4();
      _e.set(pitch || 0, yaw || 0, roll || 0, 'XYZ'); _q.setFromEuler(_e);
      m.compose(_pv.set(x, y, z), _q, _sv.set(sx, sy, sz));
      return m;
    }
    function col(hex, jit) { var c = new T.Color(hex); if (jit) c.multiplyScalar(jit); return c; }

    var vb = new Bld();

    /* ---------- houses: H = { x, z, y (ground), F, R, yaw, wa (along F), wd (along R), h, flat, roof } */
    function hp(H, a, L, yc) { return [H.x + H.F[0] * a + H.R[0] * L, H.y + yc, H.z + H.F[1] * a + H.R[1] * L]; }
    function boxAt(H, a, L, yc, sa, sy, sl, c) { var p = hp(H, a, L, yc); vb.put(U.box, M4(p[0], p[1], p[2], sa, sy, sl, H.yaw), c); }
    function cylAt(H, a, L, yc, r, hh, c) { var p = hp(H, a, L, yc); vb.put(U.cyl, M4(p[0], p[1], p[2], r, hh, r, 0), c); }
    function sphAt(H, a, L, yc, r, c) { var p = hp(H, a, L, yc); vb.put(U.sph, M4(p[0], p[1], p[2], r, r, r, 0), c); }

    function facade(H) {
      var wa = H.wa, wd = H.wd, h = H.h, fL = wd / 2, stories = h >= 230 ? 2 : 1;
      var da = (rnd() - 0.5) * wa * 0.2, s, sg, wx, ys;
      boxAt(H, da, fL + 3, 46, 36, 92, 8, col(C_BLUE, 0.95 + 0.1 * rnd()));           /* blue door */
      boxAt(H, da, fL + 3.5, 100, 46, 6, 10, col(C_WHITE));                          /* white lintel */
      for (s = 0; s < stories; s++) {
        ys = stories === 1 ? h * 0.55 : (s === 0 ? 150 : h - 90);
        for (sg = -1; sg <= 1; sg += 2) {
          wx = sg * wa * 0.27;
          if (s === 0 && Math.abs(wx - da) < 40) continue;
          boxAt(H, wx, fL + 3, ys, 26, 36, 6, col(C_GLASS));                         /* glass */
          boxAt(H, wx - 20, fL + 3, ys, 10, 40, 5, col(C_SHUT));                     /* shutters */
          boxAt(H, wx + 20, fL + 3, ys, 10, 40, 5, col(C_SHUT));
          boxAt(H, wx, fL + 6, ys - 24, 32, 6, 9, col(C_WOOD));                      /* window box */
          sphAt(H, wx - 8, fL + 8, ys - 17, 6, col(C_GREEN));
          if (rnd() < 0.8) sphAt(H, wx + 8, fL + 8, ys - 17, 6, col(C_PINK));
        }
      }
      if (rnd() < 0.7) {
        sphAt(H, -wa * 0.5 + 10, fL + 4, h - 14, 13, col(C_PINK));
        sphAt(H, -wa * 0.5 + 22, fL + 5, h - 6, 9, col(C_PINK));
      }
      if (rnd() < 0.5) sphAt(H, wa * 0.5 - 10, fL + 4, h - 14, 12, col(C_PINK));
      boxAt(H, wa / 2 + 1.5, -wd * 0.15, h * 0.55, 6, 34, 24, col(C_GLASS));           /* side window */
    }
    function house(H, pitched) {
      var wa = H.wa, wd = H.wd, h = H.h, W = col(C_WHITE, 0.95 + 0.08 * rnd());
      boxAt(H, 0, 0, -70, wa + 12, 140, wd + 12, col(C_STONE, 0.93 + 0.12 * rnd()));   /* stone plinth */
      boxAt(H, 0, 0, h / 2, wa, h, wd, W);                                              /* whitewashed body */
      if (!pitched && H.flat) {
        boxAt(H, 0, 0, h + 7, wa + 10, 14, wd + 10, col(C_CREAM));                     /* flat roof */
        if (rnd() < 0.45) cylAt(H, -wa * 0.22, -wd * 0.2, h + 52, 22, 80, col(C_TANK)); /* water tank */
      } else {
        var rh = wd * 1.1 * 0.5 * 0.58;                                                 /* 30 degree pitch */
        var pm = M4(H.x, H.y + h, H.z, wa * 1.06, rh, wd * 1.1, H.yaw);
        vb.put(U.roof, pm, col(H.roof, 0.92 + 0.14 * rnd()));                           /* terracotta slopes */
        vb.put(U.gable, pm, W);                                                         /* whitewashed gable ends */
        if (rnd() < 0.5) boxAt(H, wa * 0.2, 0, h + rh * 0.6, 22, 46, 22, col(0x8e4a2e)); /* chimney */
      }
      facade(H);
    }
    function mkHouse(p, g, fr, wa, wd, h, flat) {
      return { x: p[0], z: p[1], y: g.y, F: fr.F, R: fr.R, yaw: yawOf(fr.F), wa: wa, wd: wd, h: h, flat: flat, roof: C_TILE[Math.floor(rnd() * C_TILE.length)] };
    }

    var A = frame(Math.floor(PL * VIL_IDX));
    var houseCount = 0;

    /* terraces of houses */
    ROWS.forEach(function (row) {
      for (var i = 0; i < row.n; i++) {
        if (rnd() < row.skip) continue;
        var a = row.a0 + i * row.step + (rnd() - 0.5) * 40, L = row.L + (rnd() - 0.5) * 50;
        var p = at(A, a, L);
        if (!clearOf(p[0], p[1], 170)) continue;
        var g = groundAt(p[0], p[1]);
        var wa = 170 + rnd() * 60, wd = 140 + rnd() * 40, two = rnd() < 0.4;
        var H = mkHouse(p, g, A, wa, wd, two ? 260 : 150 + rnd() * 40, rnd() < 0.35);
        house(H, false);
        houseCount++;
      }
    });

    /* chapel with bell tower, on the back terrace */
    (function chapel() {
      var p = at(A, CHAPEL.a, CHAPEL.L);
      if (!clearOf(p[0], p[1], 220)) return;
      var g = groundAt(p[0], p[1]);
      var H = mkHouse(p, g, A, 300, 190, 200, false);
      H.roof = C_TILE[0];
      house(H, true);
      var tx = -H.wa / 2 + 50, tL = H.wd / 2 + 26, sp;
      boxAt(H, tx, tL, 165, 92, 530, 92, col(C_WHITE));                                /* tower */
      sp = hp(H, tx, tL, 430);
      vb.put(U.cone, M4(sp[0], sp[1] + 80, sp[2], 58, 160, 58, 0), col(C_TILE[0]));  /* spire */
      boxAt(H, tx, tL + 46.5, 340, 50, 64, 4, col(0x2a2622));                          /* belfry opening */
      var bell = hp(H, tx, tL + 56, 330);
      vb.put(U.sph, M4(bell[0], bell[1], bell[2], 16, 16, 16, 0), col(C_GOLD));       /* bell */
      var cr = hp(H, tx, tL, 590);
      vb.put(U.box, M4(cr[0], cr[1] + 34, cr[2], 6, 68, 6, 0), col(C_GOLD));          /* cross */
      vb.put(U.box, M4(cr[0], cr[1] + 22, cr[2], 30, 6, 6, 0), col(C_GOLD));
      boxAt(H, 50, H.wd / 2 + 3, 52, 60, 104, 8, col(C_BLUE));                         /* chapel door */
      boxAt(H, 50, H.wd / 2 + 3.5, 112, 70, 8, 8, col(C_WHITE));
      for (k = 0; k < 3; k++) boxAt(H, 50, H.wd / 2 + 8 + (2 - k) * 16, 6 * (k + 1) - 15, 110, 6 * (k + 1) + 30, 16, col(C_STONE2)); /* steps */
      boxAt(H, 120, H.wd / 2 + 1.5, 130, 26, 60, 4, col(C_GLASS));                     /* arched window */
      boxAt(H, -40, H.wd / 2 + 1.5, 130, 26, 60, 4, col(C_GLASS));
      houseCount++;
      /* two cypresses flanking the chapel */
      [[-H.wa / 2 - 80, H.wd / 2 + 60], [H.wa / 2 + 90, H.wd / 2 + 80]].forEach(function (o, n) {
        var cp = hp(H, o[0], o[1], 0);
        vb.put(U.cone, M4(cp[0], H.y + 170, cp[2], 56, 340, 56, 0), col(C_CYPRESS[n % 3]));
      });
    })();

    /* stone retaining wall along the cliff edge, stepping with the ground */
    for (var wa0 = -1700; wa0 < 1700; wa0 += 500) {
      var wp = at(A, wa0 + 250, -3190), wg = groundAt(wp[0], wp[1]);
      if (!clearOf(wp[0], wp[1], 40)) continue;
      vb.put(U.box, M4(wp[0], wg.y - 260, wp[1], 520, 540, 70, yawOf(A.F)), col(C_STONE, 0.94 + 0.1 * rnd()));
    }

    /* stone stair flight between the first two terraces */
    (function stair() {
      var s0 = at(A, 1300, -3700), g0 = groundAt(s0[0], s0[1]);
      for (var s = 0; s < 8; s++) {
        var sp2 = at(A, 1300, -3700 - s * 60), gs = groundAt(sp2[0], sp2[1]);
        if (!clearOf(sp2[0], sp2[1], 60)) continue;
        var top = g0.y + 18 * s + 8, bot = gs.y - 200;
        vb.put(U.box, M4(sp2[0], (top + bot) / 2, sp2[1], 110, top - bot, 56, yawOf(A.F)), col(C_STONE2, 0.96 + 0.08 * rnd()));
      }
    })();

    /* cypress trees between the houses */
    for (k = 0; k < 6; k++) {
      var cpx = at(A, -1300 + rnd() * 2600, -3700 - rnd() * 2600);
      if (!clearOf(cpx[0], cpx[1], 60)) continue;
      var cg = groundAt(cpx[0], cpx[1]);
      vb.put(U.cone, M4(cpx[0], cg.y + 170, cpx[1], 56, 340, 56, 0), col(C_CYPRESS[k % 3]));
    }

    /* village net rack: two posts and a net that sways (animated group, pivot at the top bar) */
    function netRack(fr, a, L, w, h, topY) {
      var pv = at(fr, a, L), outer = new T.Group(), inner = new T.Group();
      outer.position.set(pv[0], topY, pv[1]); outer.rotation.y = yawOf(fr.F);
      var mesh = new T.Mesh(U.plane, netMat);
      mesh.position.set(0, -h / 2, 0); mesh.scale.set(w, h, 1); mesh.frustumCulled = false;
      inner.add(mesh); outer.add(inner); ctx.add(outer);
      nets.push({ g: inner, ph: rnd() * TAU });
      for (var s = -1; s <= 1; s += 2) {
        var pp = at(fr, a + s * (w / 2), L), pg = groundAt(pp[0], pp[1]);
        var ph2 = topY - pg.y;
        vb.put(U.cyl, M4(pp[0], pg.y + ph2 / 2, pp[1], 7, ph2, 7, 0), col(C_WOOD));
      }
    }
    var nv = at(A, 900, -5000), nvg = groundAt(nv[0], nv[1]);
    if (clearOf(nv[0], nv[1], 400)) netRack(A, 900, -5000, 760, 200, nvg.y + 240);

    /* ---------- harbour on the open water, far right ---------- */
    var HF = frame(Math.floor(PL * HAR_IDX));
    function place(fr, a, L) { var p = at(fr, a, L), g = groundAt(p[0], p[1]); return { x: p[0], z: p[1], sea: g.sea }; }

    /* curved stone breakwater: rubble blocks along a shallow arc, with the lighthouse at its midpoint */
    var NM = 12, bi, t0, t1, a0, a1, L0, L1, mid, da, dL, dx, dz, dl, yaw;
    for (bi = 0; bi < NM; bi++) {
      t0 = bi / NM; t1 = (bi + 1) / NM;
      a0 = -900 + 1800 * t0; a1 = -900 + 1800 * t1;
      L0 = HAR_LAT + 300 * Math.sin(PI * t0); L1 = HAR_LAT + 300 * Math.sin(PI * t1);
      mid = at(HF, (a0 + a1) / 2, (L0 + L1) / 2);
      da = a1 - a0; dL = L1 - L0;
      dx = HF.F[0] * da + HF.R[0] * dL; dz = HF.F[1] * da + HF.R[1] * dL;
      dl = Math.hypot(dx, dz) || 1; yaw = Math.atan2(-dz / dl, dx / dl);
      var mg = groundAt(mid[0], mid[1]);
      if (!clearOf(mid[0], mid[1], 150)) continue;
      vb.put(U.box, M4(mid[0], mg.sea + 45, mid[1], dl + 24, 170, 130, yaw), col(C_STONE, 0.92 + 0.14 * rnd()));
    }
    var lh = place(HF, 0, HAR_LAT + 300);
    if (clearOf(lh.x, lh.z, 80)) {
      vb.put(U.cyl, M4(lh.x, lh.sea + 270, lh.z, 56, 300, 56, 0), col(C_WHITE));
      vb.put(U.cyl, M4(lh.x, lh.sea + 320, lh.z, 58, 40, 58, 0), col(C_RED));
      vb.put(U.cyl, M4(lh.x, lh.sea + 440, lh.z, 40, 40, 40, 0), col(C_GLASS));
      vb.put(U.cone, M4(lh.x, lh.sea + 490, lh.z, 56, 60, 56, 0), col(C_RED));
    }

    /* stone quay with bollards, crates, barrels and a net rack */
    var qy = place(HF, 0, HAR_LAT - 260), qTop = qy.sea + 110;
    if (clearOf(qy.x, qy.z, 600)) {
      vb.put(U.box, M4(qy.x, qy.sea + 55, qy.z, 1200, 110, 150, yawOf(HF.F)), col(C_STONE2));
      for (k = 0; k < 5; k++) {
        var bl = place(HF, -560 + k * 280, HAR_LAT - 260 - 55);
        vb.put(U.cyl, M4(bl.x, qTop + 20, bl.z, 12, 40, 12, 0), col(0x3a3630));
      }
      var cr1 = place(HF, 520, HAR_LAT - 230), cr2 = place(HF, -600, HAR_LAT - 230), bar = place(HF, -300, HAR_LAT - 230);
      vb.put(U.box, M4(cr1.x, qTop + 40, cr1.z, 90, 80, 90, yawOf(HF.F)), col(C_WOOD));
      vb.put(U.box, M4(cr1.x, qTop + 120, cr1.z, 84, 74, 84, yawOf(HF.F)), col(0xb8864e));
      vb.put(U.cyl, M4(cr2.x, qTop + 30, cr2.z, 28, 60, 28, 0), col(0x8a5a34));
      vb.put(U.cyl, M4(bar.x, qTop + 30, bar.z, 28, 60, 28, 0), col(0x8a5a34));
      /* harbour net rack: two posts on the quay, a net between them that sways */
      var nrc = place(HF, 0, HAR_LAT - 220);
      [-440, 440].forEach(function (a) {
        var pp = place(HF, a, HAR_LAT - 220);
        vb.put(U.cyl, M4(pp.x, qTop + 160, pp.z, 7, 320, 7, 0), col(C_WOOD));
      });
      var hOuter = new T.Group(), hInner = new T.Group();
      hOuter.position.set(nrc.x, qTop + 300, nrc.z); hOuter.rotation.y = yawOf(HF.F);
      var hMesh = new T.Mesh(U.plane, netMat);
      hMesh.position.set(0, -90, 0); hMesh.scale.set(880, 180, 1); hMesh.frustumCulled = false;
      hInner.add(hMesh); hOuter.add(hInner); ctx.add(hOuter);
      nets.push({ g: hInner, ph: rnd() * TAU });
    }

    /* the breakwater tip and the quay are 2600+ clear; boats sit in the basin between quay and mole */
    function boatGeo(hullHex) {
      var bb = new Bld(), sh = new T.Shape();
      sh.moveTo(-125, 62); sh.lineTo(120, 62); sh.lineTo(158, 40); sh.lineTo(108, 4); sh.lineTo(-100, 4); sh.lineTo(-128, 34); sh.closePath();
      var eg = keep(new T.ExtrudeGeometry(sh, { depth: 82, bevelEnabled: false, steps: 1 }));
      eg.translate(0, 0, -41);
      bb.put(eg, new T.Matrix4(), col(hullHex, 0.95 + 0.1 * rnd()));
      bb.put(U.box, M4(-2, 68, 0, 232, 8, 80, 0), col(0xe8dcc0));                           /* deck */
      bb.put(U.box, M4(-40, 96, 0, 76, 52, 62, 0), col(C_WHITE));                           /* wheelhouse */
      bb.put(U.box, M4(-40, 130, 0, 84, 8, 70, 0), col(C_TILE[0]));                         /* wheelhouse roof */
      bb.put(U.box, M4(-1, 102, 0, 4, 22, 46, 0), col(C_GLASS));                            /* window */
      bb.put(U.cyl, M4(44, 141, 0, 4, 150, 4, 0), col(C_WHITE));                            /* mast */
      bb.put(U.box, M4(44, 205, 14, 40, 10, 2, 0), col(C_RED));                             /* pennant */
      return bb.geo();
    }
    function addBoat(x, y, z, yaw, hullHex) {
      var outer = new T.Group(), inner = new T.Group();
      var mesh = new T.Mesh(boatGeo(hullHex), vmat);
      mesh.frustumCulled = false;
      inner.add(mesh); outer.add(inner);
      outer.position.set(x, y, z); outer.rotation.y = yaw;
      ctx.add(outer);
      bobs.push({ g: inner, ph: rnd() * TAU, amp: 4 + rnd() * 4, y0: 0 });
    }
    [-480, -170, 140, 450].forEach(function (a, n) {
      var bp = place(HF, a, HAR_LAT - 120);
      if (!clearOf(bp.x, bp.z, 150)) return;
      addBoat(bp.x, bp.sea - 6, bp.z, yawOf(HF.F), BOAT_HULLS[n % BOAT_HULLS.length]);
    });

    /* ---------- one merged mesh for the static village and harbour ---------- */
    var vmesh = new T.Mesh(vb.geo(), vmat);
    vmesh.frustumCulled = false; vmesh.userData.noClear = 1;
    ctx.add(vmesh);

    /* ---------- animation: boats bob, pitch and roll, nets sway */
    if (ctx.addAnimated) ctx.addAnimated(function (t) {
      var i;
      for (i = 0; i < bobs.length; i++) {
        var b = bobs[i];
        b.g.position.y = Math.sin(t * 0.9 + b.ph) * b.amp;
        b.g.rotation.z = Math.sin(t * 0.7 + b.ph) * 0.035;
        b.g.rotation.x = Math.sin(t * 0.55 + b.ph * 1.7) * 0.02;
      }
      for (i = 0; i < nets.length; i++) nets[i].g.rotation.z = Math.sin(t * 0.8 + nets[i].ph) * 0.03;
    });

    return function () {
      for (q = 0; q < mats.length; q++) { try { mats[q].dispose(); } catch (e) {} }
      mats.length = 0;
      for (q = 0; q < disposables.length; q++) { try { disposables[q].dispose(); } catch (e) {} }
      disposables.length = 0;
      bobs.length = 0; nets.length = 0;
    };
  }

  /* chain onto the base 'coast' theme like the other layers */
  var list = window.ThemePack || [], base = null;
  for (var i = 0; i < list.length; i++) if (list[i].id === 'coast') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('coast l9', e); }
    return function () { try { if (typeof d1 === 'function') d1(); } catch (e) {} try { if (typeof d2 === 'function') d2(); } catch (e) {} };
  };
})();
