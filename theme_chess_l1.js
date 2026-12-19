/* GRAND CHESSBOARD - detail layer 1: eight hero landmarks seen from far away.
   Wraps the base 'chess' theme (theme_chess.js) and adds set pieces built purely from procedural THREE geometry
   (lathe, box, cylinder, sphere and extruded horse shapes, merged once per material). Landmarks: a colossal rook
   gate, a checkered ziggurat crowned by a king, a queen fountain, a knight carousel, a pawn avenue, a clock tower
   with a checker plinth, a bishop garden and a toppled rook ruin. Each landmark is placed 4000-14000 units sideways,
   clears every track point by 2500 units plus its own footprint, avoids the base theme's boards and piece instances,
   and keeps every mesh at least 250 units below the lowest nearby run point. One mesh per (landmark, material),
   about 20 draw calls in total. No shadows, no per-frame allocations, and everything is disposed on teardown. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'chess') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('chess l1', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var PI = Math.PI, FLOOR_OFF = -2300, TRACK_CLEAR = 2500, LAT0 = 4000, LAT1 = 14000, NLM = 8;
  var BOARD_HALF = 2800, TOWER_MIN_Y_R = 6000, ABOVE_MARGIN = 250, PAD = 200;

  /* unit profiles (height 1), the same silhouettes the base theme uses */
  var PAWN = [[0, 0], [0.42, 0], [0.44, 0.04], [0.36, 0.08], [0.24, 0.12], [0.17, 0.22], [0.15, 0.32], [0.2, 0.42], [0.3, 0.5], [0.2, 0.56], [0.14, 0.62], [0.13, 0.68], [0, 0.7]];
  var ROOK = [[0, 0], [0.44, 0], [0.46, 0.05], [0.36, 0.1], [0.28, 0.16], [0.27, 0.7], [0.34, 0.76], [0.34, 0.82], [0, 0.82]];
  var BISHOP = [[0, 0], [0.42, 0], [0.44, 0.04], [0.34, 0.1], [0.22, 0.2], [0.16, 0.4], [0.22, 0.6], [0.26, 0.7], [0.16, 0.76], [0, 0.8]];
  var KNIGHT_BASE = [[0, 0], [0.4, 0], [0.42, 0.04], [0.32, 0.1], [0.24, 0.18], [0.26, 0.3], [0, 0.32]];
  var KING = [[0, 0], [0.42, 0], [0.44, 0.04], [0.34, 0.1], [0.22, 0.2], [0.16, 0.45], [0.26, 0.58], [0.24, 0.66], [0.16, 0.7], [0.12, 0.8], [0.2, 0.88], [0, 0.9]];
  var QUEEN = KING.slice(0, 9).concat([[0.2, 0.85], [0, 0.86]]);
  /* landmark-space profiles (absolute units) */
  var TOWER = [[0, 0], [900, 0], [900, 80], [700, 120], [620, 900], [560, 1500], [600, 1700], [700, 1760], [700, 1800], [0, 1800]];
  var COLUMN = [[0, 0], [300, 0], [260, 80], [160, 200], [120, 700], [220, 800], [160, 900], [0, 920]];

  function MX(T, x, y, z, rx, ry, rz, sx, sy, sz) {
    var q = new T.Quaternion().setFromEuler(new T.Euler(rx || 0, ry || 0, rz || 0));
    return new T.Matrix4().compose(new T.Vector3(x || 0, y || 0, z || 0), q, new T.Vector3(sx == null ? 1 : sx, sy == null ? 1 : sy, sz == null ? 1 : sz));
  }
  function lathe(T, pts) { return new T.LatheGeometry(pts.map(function (p) { return new T.Vector2(p[0], p[1]); }), 20); }

  /* one merged geometry per material; returns the geometries plus the local footprint radius R and height H */
  function mergeByMat(T, parts) {
    var groups = {}, out = {}, R = 0, H = 0;
    parts.forEach(function (p) { (groups[p.mat] || (groups[p.mat] = [])).push(p); });
    Object.keys(groups).forEach(function (k) {
      var P = [], N = [];
      groups[k].forEach(function (p) {
        var g = p.g.index ? p.g.toNonIndexed() : p.g.clone();
        g.applyMatrix4(p.m);
        var pa = g.attributes.position, na = g.attributes.normal, n;
        for (n = 0; n < pa.count; n++) {
          var x = pa.getX(n), y = pa.getY(n), z = pa.getZ(n);
          P.push(x, y, z);
          N.push(na.getX(n), na.getY(n), na.getZ(n));
          var rr = Math.sqrt(x * x + z * z); if (rr > R) R = rr; if (y > H) H = y;
        }
        g.dispose();
      });
      var geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.Float32BufferAttribute(P, 3));
      geo.setAttribute('normal', new T.Float32BufferAttribute(N, 3));
      out[k] = geo;
    });
    return { geos: out, R: R, H: H };
  }

  function build(ctx) {
    var T = ctx.THREE || window.THREE, path = ctx.path || [], NP = path.length, rnd = ctx.rnd || Math.random;
    if (!T || NP < 5) return null;
    var disp = [], objs = [], unitCache = {}, j, k;
    function keep(o) { disp.push(o); return o; }
    function add(o) { objs.push(o); return ctx.add(o); }

    var mats = {
      ivory: keep(new T.MeshStandardMaterial({ color: 0xf2ecdf, roughness: 0.3, metalness: 0, envMapIntensity: 1.1 })),
      ebony: keep(new T.MeshStandardMaterial({ color: 0x1f1d1c, roughness: 0.25, metalness: 0, envMapIntensity: 1.1 })),
      gold: keep(new T.MeshStandardMaterial({ color: 0xd8b05e, roughness: 0.3, metalness: 0.85, envMapIntensity: 1.2 }))
    };

    /* unit piece parts (height 1), built once per apply and reused for every instance */
    function unit(kind) {
      if (unitCache[kind]) return unitCache[kind];
      var U = [], I = MX(T, 0, 0, 0);
      function u(g, m) { U.push({ g: g, m: m || I }); }
      var cyl = function (rt, h) { return new T.CylinderGeometry(rt, rt, h, 16); };
      var sph = function (r) { return new T.SphereGeometry(r, 14, 10); };
      var box = function (w, h, d) { return new T.BoxGeometry(w, h, d); };
      if (kind === 'pawn') { u(lathe(T, PAWN)); u(sph(0.15), MX(T, 0, 0.8, 0)); }
      else if (kind === 'rook') {
        u(lathe(T, ROOK)); u(cyl(0.36, 0.12), MX(T, 0, 0.88, 0));
        [[-0.24, -0.24], [0.24, -0.24], [-0.24, 0.24], [0.24, 0.24]].forEach(function (c) { u(box(0.16, 0.2, 0.16), MX(T, c[0], 1.0, c[1])); });
      } else if (kind === 'bishop') {
        u(lathe(T, BISHOP)); u(sph(0.2), MX(T, 0, 0.9, 0, 0, 0, 0, 1, 1.6, 1)); u(sph(0.06), MX(T, 0, 1.2, 0));
      } else if (kind === 'knight') {
        var s = new T.Shape();
        s.moveTo(-0.24, 0); s.lineTo(0.22, 0); s.quadraticCurveTo(0.27, 0.26, 0.36, 0.46); s.quadraticCurveTo(0.5, 0.6, 0.4, 0.66);
        s.quadraticCurveTo(0.2, 0.76, 0.02, 0.86); s.lineTo(-0.1, 0.92); s.quadraticCurveTo(-0.22, 0.78, -0.22, 0.6);
        s.quadraticCurveTo(-0.3, 0.4, -0.26, 0.2); s.lineTo(-0.24, 0);
        u(lathe(T, KNIGHT_BASE));
        u(new T.ExtrudeGeometry(s, { depth: 0.2, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 2, curveSegments: 8 }), MX(T, -0.1, 0.3, -0.1));
      } else if (kind === 'king') {
        u(lathe(T, KING)); u(cyl(0.2, 0.08), MX(T, 0, 0.9, 0)); u(box(0.07, 0.36, 0.07), MX(T, 0, 1.1, 0)); u(box(0.26, 0.07, 0.07), MX(T, 0, 1.18, 0));
      } else if (kind === 'queen') {
        u(lathe(T, QUEEN)); u(cyl(0.24, 0.12), MX(T, 0, 0.92, 0));
        for (var q = 0; q < 5; q++) { var a = q / 5 * PI * 2; u(sph(0.07), MX(T, Math.cos(a) * 0.2, 1.02, Math.sin(a) * 0.2)); }
        u(sph(0.1), MX(T, 0, 1.1, 0));
      }
      unitCache[kind] = U;
      return U;
    }

    /* builder: every helper appends { mat, g, m } parts in landmark space (footprint centred on 0,0, base at y = 0) */
    function Builder() { this.parts = []; }
    Builder.prototype.box = function (mat, w, h, d, x, y, z) { this.parts.push({ mat: mat, g: new T.BoxGeometry(w, h, d), m: MX(T, x, y, z) }); };
    Builder.prototype.cyl = function (mat, rt, rb, h, x, y, z, rx) { this.parts.push({ mat: mat, g: new T.CylinderGeometry(rt, rb, h, 20), m: MX(T, x, y, z, rx || 0) }); };
    Builder.prototype.lat = function (mat, pts, x, y, z) { this.parts.push({ mat: mat, g: lathe(T, pts), m: MX(T, x, y, z) }); };
    Builder.prototype.sph = function (mat, r, x, y, z) { this.parts.push({ mat: mat, g: new T.SphereGeometry(r, 16, 12), m: MX(T, x, y, z) }); };
    Builder.prototype.piece = function (kind, mat, x, y, z, yaw, H, tilt) {
      var M = MX(T, x, y, z, 0, yaw || 0, tilt || 0, H, H, H), U = unit(kind);
      for (var n = 0; n < U.length; n++) this.parts.push({ mat: mat, g: U[n].g, m: new T.Matrix4().multiplyMatrices(M, U[n].m) });
    };

    /* eight landmark recipes; each returns a Builder filled in landmark space */
    var RECIPES = [
      /* 1. colossal rook gate on a checker plinth */
      function (b) {
        b.box('ivory', 4400, 120, 1400, 0, 60, 0);
        b.piece('rook', 'ebony', -1500, 120, 0, 0, 1350);
        b.piece('rook', 'ivory', 1500, 120, 0, 0, 1350);
        b.box('ivory', 3600, 200, 700, 0, 1430, 0);
        b.box('ebony', 3400, 60, 500, 0, 1560, 0);
        b.cyl('gold', 180, 180, 160, 0, 1700, 0);
      },
      /* 2. ziggurat of four checker steps crowned by a king */
      function (b) {
        var s, n = 6, w, y0, ii, jj;
        for (s = 0; s < 4; s++) {
          w = 4200 - s * 900; y0 = s * 260;
          b.box(s % 2 ? 'ivory' : 'ebony', w, 260, w, 0, y0 + 130, 0);
          var tile = w / n;
          for (ii = 0; ii < n; ii++) for (jj = 0; jj < n; jj++) {
            b.box(((ii + jj) & 1) ? 'ebony' : 'ivory', tile * 0.96, 40, tile * 0.96, -w / 2 + tile * (ii + 0.5), y0 + 280, -w / 2 + tile * (jj + 0.5));
          }
        }
        b.piece('king', 'ebony', 0, 1080, 0, 0, 760);
      },
      /* 3. queen fountain: checker basin, dark water, a column and four queens */
      function (b) {
        var q, a;
        b.cyl('ivory', 2000, 2000, 200, 0, 100, 0);
        b.cyl('ebony', 1760, 1760, 40, 0, 215, 0);
        b.lat('ivory', COLUMN, 0, 215, 0);
        b.cyl('gold', 280, 280, 40, 0, 1155, 0);
        for (q = 0; q < 4; q++) { a = q * PI / 2 + PI / 4; b.piece('queen', q % 2 ? 'ebony' : 'ivory', Math.cos(a) * 1300, 235, Math.sin(a) * 1300, 0, 620); }
        for (q = 0; q < 8; q++) { a = q / 8 * PI * 2; b.piece('pawn', q % 2 ? 'ivory' : 'ebony', Math.cos(a) * 1850, 235, Math.sin(a) * 1850, 0, 400); }
      },
      /* 4. knight carousel: six knights on drums around a gold-capped pillar */
      function (b) {
        var k2, a, x, z, opp;
        b.cyl('ivory', 2100, 2100, 100, 0, 50, 0);
        b.cyl('ebony', 260, 260, 1000, 0, 600, 0);
        b.sph('gold', 260, 0, 1100, 0);
        for (k2 = 0; k2 < 6; k2++) {
          a = k2 / 6 * 2 * PI; x = Math.cos(a) * 1600; z = Math.sin(a) * 1600; opp = k2 % 2 ? 'ivory' : 'ebony';
          b.cyl(opp, 380, 380, 80, x, 140, z);
          b.piece('knight', k2 % 2 ? 'ebony' : 'ivory', x, 180, z, -a + PI / 2, 900);
        }
      },
      /* 5. pawn avenue: two rows of twelve pawns on a long plinth, a queen at each end */
      function (b) {
        var c;
        b.box('ebony', 7000, 120, 2400, 0, 60, 0);
        for (c = 0; c < 12; c++) {
          var x = -2750 + c * 500;
          b.piece('pawn', c % 2 ? 'ebony' : 'ivory', x, 120, -900, 0, 760);
          b.piece('pawn', c % 2 ? 'ivory' : 'ebony', x, 120, 900, 0, 760);
        }
        b.piece('queen', 'ivory', -3300, 120, 0, 0, 980);
        b.piece('queen', 'ebony', 3300, 120, 0, 0, 980);
      },
      /* 6. clock tower: tapered ivory tower, gold clock ring facing the run, gold cap */
      function (b) {
        b.lat('ivory', TOWER, 0, 0, 0);
        b.cyl('gold', 520, 520, 40, 0, 1450, 615, PI / 2);
        b.cyl('ivory', 440, 440, 30, 0, 1450, 640, PI / 2);
        b.box('ebony', 36, 320, 26, 0, 1610, 660);
        b.box('ebony', 26, 220, 26, 110, 1450, 660);
        b.cyl('gold', 700, 760, 60, 0, 1830, 0);
      },
      /* 7. bishop garden: six bishops of different heights on a round plinth */
      function (b) {
        var H = [1500, 1100, 1700, 1250, 1000, 1400], n, a;
        b.cyl('ivory', 2100, 2100, 80, 0, 40, 0);
        for (n = 0; n < 6; n++) {
          a = n / 6 * 2 * PI + 0.3;
          b.piece('bishop', n % 2 ? 'ebony' : 'ivory', Math.cos(a) * 1700, 80, Math.sin(a) * 1700, a, H[n]);
        }
      },
      /* 8. toppled rook ruin: a giant rook on its side, broken blocks and two pawns still standing */
      function (b) {
        b.piece('rook', 'ebony', 715, 598, 0, 0, 1300, PI / 2);
        b.box('ivory', 500, 260, 420, -900, 130, 600);
        b.box('ebony', 420, 180, 380, -300, 90, -820);
        b.piece('pawn', 'ebony', -1500, 0, -600, 0, 480);
        b.piece('pawn', 'ivory', 1300, 0, -900, 0, 480);
      }
    ];

    /* obstacles: base-theme boards (boxes of width BOARD_HALF*2) and piece instances, read from the scene */
    var obs = [];
    var scene = ctx.scene;
    if (scene) scene.children.forEach(function (c) {
      if (c.isInstancedMesh) {
        var tmp = new T.Matrix4();
        for (var q = 0; q < c.count; q++) { c.getMatrixAt(q, tmp); obs.push({ x: tmp.elements[12], z: tmp.elements[14], half: 0, board: false }); }
      } else if (c.isMesh && c.geometry && c.geometry.type === 'BoxGeometry' && c.geometry.parameters && c.geometry.parameters.width === BOARD_HALF * 2) {
        obs.push({ x: c.position.x, z: c.position.z, half: BOARD_HALF, board: true });
      }
    });

    /* track-clearance helpers */
    var PX = new Float64Array(NP), PZ = new Float64Array(NP), PY = new Float64Array(NP);
    for (k = 0; k < NP; k++) { PX[k] = path[k].p[0]; PY[k] = path[k].p[1]; PZ[k] = path[k].p[2]; }
    function clearOf(x, z, R) {
      var R2 = R * R;
      for (var q = 0; q < NP; q++) { var dx = x - PX[q], dz = z - PZ[q]; if (dx * dx + dz * dz < R2) return false; }
      return true;
    }
    function nearestIdx(x, z) {
      var best = 0, bd = Infinity;
      for (var q = 0; q < NP; q++) { var dx = x - PX[q], dz = z - PZ[q], d = dx * dx + dz * dz; if (d < bd) { bd = d; best = q; } }
      return best;
    }
    function minYNear(x, z, R) {
      var R2 = R * R, my = Infinity;
      for (var q = 0; q < NP; q++) { var dx = x - PX[q], dz = z - PZ[q]; if (dx * dx + dz * dz < R2 && PY[q] < my) my = PY[q]; }
      return my;
    }
    function overlaps(x, z, R) {
      for (var q = 0; q < obs.length; q++) {
        var o = obs[q], dx = Math.abs(x - o.x), dz = Math.abs(z - o.z);
        if (o.board) { if (dx < o.half + R + PAD && dz < o.half + R + PAD) return true; }
        else if (dx * dx + dz * dz < (R + 400) * (R + 400)) return true;
      }
      return false;
    }

    /* build each recipe once in local space, then place the ones that fit */
    var locals = RECIPES.map(function (fn) {
      var b = new Builder(); fn(b);
      var m = mergeByMat(T, b.parts);
      return { geos: m.geos, R: m.R, H: m.H };
    });

    var placed = [], spacing = LAT1 - LAT0;
    for (k = 0; k < NLM && k < locals.length; k++) {
      var L = locals[k], done = false;
      for (var tries = 0; tries < 40 && !done; tries++) {
        var idx = Math.floor(((k + 0.5) / NLM) * NP + (rnd() - 0.5) * NP / NLM);
        idx = ((idx % NP) + NP) % NP;
        var sgn = rnd() < 0.5 ? -1 : 1, lat = LAT0 + rnd() * spacing, P = path[idx];
        var cx = P.p[0] + P.r[0] * sgn * lat, cz = P.p[2] + P.r[2] * sgn * lat;
        if (!clearOf(cx, cz, L.R + TRACK_CLEAR)) continue;
        if (overlaps(cx, cz, L.R)) continue;
        var clash = false;
        for (j = 0; j < placed.length; j++) {
          var pl = placed[j], ddx = cx - pl.x, ddz = cz - pl.z;
          if (ddx * ddx + ddz * ddz < (pl.R + L.R + 300) * (pl.R + L.R + 300)) { clash = true; break; }
        }
        if (clash) continue;
        /* sit on the floor ribbon under the nearest run point; keep the whole landmark below the lower run nearby */
        var near = nearestIdx(cx, cz), anchorY = PY[near], minY = minYNear(cx, cz, TOWER_MIN_Y_R);
        var baseY = anchorY + FLOOR_OFF;
        if (baseY + L.H > minY - ABOVE_MARGIN) continue;
        var yaw = Math.atan2(PX[near] - cx, PZ[near] - cz);   /* front faces the run */
        var W = MX(T, cx, baseY, cz, 0, yaw, 0);
        Object.keys(L.geos).forEach(function (key) {
          var geo = L.geos[key];
          geo.applyMatrix4(W);
          keep(geo);
          var mesh = new T.Mesh(geo, mats[key]);
          mesh.userData.noClear = 1; mesh.userData.chessL1 = 1; mesh.castShadow = false; mesh.receiveShadow = false;
          add(mesh);
        });
        placed.push({ x: cx, z: cz, R: L.R });
        obs.push({ x: cx, z: cz, half: L.R, board: false });
        done = true;
      }
      if (!done) Object.keys(L.geos).forEach(function (key) { L.geos[key].dispose(); });
    }

    return function () {
      objs.forEach(function (o) { if (o.parent) o.parent.remove(o); });
      objs.length = 0;
      disp.forEach(function (o) { try { o.dispose(); } catch (e) {} });
      disp.length = 0;
      Object.keys(unitCache).forEach(function (key) { unitCache[key].forEach(function (u) { try { u.g.dispose(); } catch (e) {} }); });
    };
  }
})();
