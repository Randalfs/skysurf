/* GRAND CHESSBOARD - detail layer 2: dense mid-distance storytelling.
   Wraps the base 'chess' theme (theme_chess.js) and adds small scenes on the marble floor ribbon, 2700-7000 units
   sideways of the course: a retreat trail of toppled pawns, a game-in-progress on a table with a chess clock, a
   captured-piece pile, a ruined colonnade, a spectator ring around a throne pedestal, and marble rubble as ground
   cover. Every scene is anchored on the floor (y relative to the nearby path point) and every scene centre clears
   all track points by 3800, with items inside 1100 of their centre, so nothing comes within 2700 of the course.
   All geometry is procedural (LatheGeometry / primitives), drawn through InstancedMesh (one per shape and
   material), no shadows, no textures, no per-frame work. Built in one pass; objects are only added at the end,
   so a failure leaves the scene untouched. */
(function () {
  var list = window.ThemePack || [];
  var base = null;
  for (var i = 0; i < list.length; i++) if (list[i].id === 'chess') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx);
    var d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('chess l2', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var PI = Math.PI, FLOOR_OFF = -2300, CLEAR = 2700, CLUSTER_R = 1100, CENTER_MIN = CLEAR + CLUSTER_R, SPACING = 1500;
  var LAT0 = 3800, LAT1 = 6000, CLUSTERS = 18;

  var PAWN = [[0, 0], [0.42, 0], [0.44, 0.04], [0.36, 0.08], [0.24, 0.12], [0.17, 0.22], [0.15, 0.32], [0.2, 0.42], [0.3, 0.5], [0.2, 0.56], [0.14, 0.62], [0.13, 0.68], [0, 0.7]];
  var ROOKB = [[0, 0], [0.44, 0], [0.46, 0.05], [0.36, 0.1], [0.28, 0.16], [0.27, 0.42], [0.32, 0.46], [0.25, 0.5], [0.3, 0.52], [0.22, 0.55], [0, 0.55]];
  var KING = [[0, 0], [0.42, 0], [0.44, 0.04], [0.34, 0.1], [0.22, 0.2], [0.16, 0.45], [0.26, 0.58], [0.24, 0.66], [0.16, 0.7], [0.12, 0.8], [0.2, 0.88], [0, 0.9]];
  var COLUMN = [[0, 0], [0.56, 0], [0.56, 0.06], [0.42, 0.1], [0.4, 0.14], [0.38, 0.2], [0.36, 0.85], [0.44, 0.9], [0.5, 0.94], [0.56, 0.98], [0.56, 1], [0, 1]];

  function build(ctx) {
    var T = ctx.THREE || window.THREE, path = ctx.path || [], NP = path.length, rnd = ctx.rnd || Math.random;
    if (!T || NP < 5) return null;
    var k, i, j;

    /* track points for clearance checks (horizontal distance only) */
    var PX = new Float64Array(NP), PZ = new Float64Array(NP);
    for (i = 0; i < NP; i++) { PX[i] = path[i].p[0]; PZ[i] = path[i].p[2]; }
    function clearOf(x, z, R) {
      var R2 = R * R;
      for (var q = 0; q < NP; q++) { var dx = x - PX[q], dz = z - PZ[q]; if (dx * dx + dz * dz < R2) return false; }
      return true;
    }

    /* base-theme boards (BoxGeometry, width 5600) and layer-1 landmarks (tagged chessL1) already sit in the scene */
    var boardsXZ = [], lmSpheres = [];
    if (ctx.scene) ctx.scene.children.forEach(function (c) {
      if (c.isInstancedMesh) {
        /* base-theme pieces and giants: one ~900 radius blocker per instance */
        var tmpM = new T.Matrix4();
        for (var q = 0; q < c.count; q++) { c.getMatrixAt(q, tmpM); lmSpheres.push({ x: tmpM.elements[12], z: tmpM.elements[14], r: 900 }); }
        return;
      }
      if (!c.isMesh || !c.geometry) return;
      if (c.userData && c.userData.chessL1) {
        c.geometry.computeBoundingSphere();
        var bs = c.geometry.boundingSphere;
        if (bs) lmSpheres.push({ x: bs.center.x, z: bs.center.z, r: bs.radius });
      } else if (c.geometry.type === 'BoxGeometry' && c.geometry.parameters && c.geometry.parameters.width === 5600) {
        boardsXZ.push({ x: c.position.x, z: c.position.z });
      }
    });
    function blocked(x, z, pad) {
      var q;
      for (q = 0; q < boardsXZ.length; q++) if (Math.abs(boardsXZ[q].x - x) < 2800 + pad && Math.abs(boardsXZ[q].z - z) < 2800 + pad) return true;
      for (q = 0; q < lmSpheres.length; q++) {
        var dx = lmSpheres[q].x - x, dz = lmSpheres[q].z - z, rr2 = lmSpheres[q].r + pad;
        if (dx * dx + dz * dz < rr2 * rr2) return true;
      }
      return false;
    }

    /* ---------- geometry: unit-size shapes, scaled per instance ---------- */
    var disp = [], meshes = [];
    function lathe(pts) { return new T.LatheGeometry(pts.map(function (p) { return new T.Vector2(p[0], p[1]); }), 24); }
    var G = {
      pawn: lathe(PAWN), rookB: lathe(ROOKB), king: lathe(KING), column: lathe(COLUMN),
      unit: new T.CylinderGeometry(0.5, 0.5, 1, 24), box: new T.BoxGeometry(1, 1, 1),
      chip: new T.OctahedronGeometry(0.5, 0), orb: new T.SphereGeometry(0.5, 16, 12)
    };
    Object.keys(G).forEach(function (key) { disp.push(G[key]); });

    /* ---------- materials: same ivory / ebony language as the base set, plus marble and brass accents ---------- */
    var M = {
      ivory: new T.MeshPhysicalMaterial({ color: 0xf3ecdd, roughness: 0.28, metalness: 0, clearcoat: 0.5, clearcoatRoughness: 0.12, envMapIntensity: 1.1 }),
      ebony: new T.MeshPhysicalMaterial({ color: 0x1c1a19, roughness: 0.22, metalness: 0, clearcoat: 0.7, clearcoatRoughness: 0.08, envMapIntensity: 1.1 }),
      marble: new T.MeshStandardMaterial({ color: 0xe9e4da, roughness: 0.2, metalness: 0, envMapIntensity: 1.2 }),
      brass: new T.MeshStandardMaterial({ color: 0xc9a24a, roughness: 0.3, metalness: 0.9, envMapIntensity: 1.1 })
    };
    Object.keys(M).forEach(function (key) { disp.push(M[key]); });

    /* ---------- instance bins keyed 'geometry|material' ---------- */
    var bins = {};
    var qY = new T.Quaternion(), qL = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), PI / 2), qT = new T.Quaternion();
    var up = new T.Vector3(0, 1, 0);
    /* put(key, x, y, z, yaw, sx, sy, sz, lie): y is the floor height; lying shapes rest on their side like the base set */
    function put(key, x, y, z, yaw, sx, sy, sz, lie) {
      qY.setFromAxisAngle(up, yaw);
      var q = lie ? qT.copy(qY).multiply(qL) : qY;
      var yy = lie ? y + 0.45 * sy : y;
      var m = new T.Matrix4().compose(new T.Vector3(x, yy, z), q, new T.Vector3(sx, sy, sz));
      (bins[key] || (bins[key] = [])).push(m);
    }
    function rr(a, b) { return a + rnd() * (b - a); }
    function colour() { return rnd() < 0.5 ? 'ivory' : 'ebony'; }
    function pieceH(type) { return type === 'rookB' ? 520 : 420; }

    /* ---------- story scenes (cx, cz = centre on the floor, y = floor height) ---------- */
    /* 1. a retreat trail: pieces toppled along a line, as if the army fled */
    function trail(cx, cz, y) {
      var a = rnd() * PI * 2, ux = Math.cos(a), uz = Math.sin(a), n = 5 + ((rnd() * 4) | 0);
      for (var q = 0; q < n; q++) {
        var t = q / (n - 1), type = rnd() < 0.7 ? 'pawn' : 'rookB', H = pieceH(type);
        var x = cx - ux * 500 + ux * t * 1000 + (rnd() - 0.5) * 120, z = cz - uz * 500 + uz * t * 1000 + (rnd() - 0.5) * 120;
        put(type + '|' + colour(), x, y, z, rnd() * PI * 2, H, H, H, true);
      }
    }
    /* 2. a game in progress on a marble table, with a chess clock */
    function table(cx, cz, y) {
      var a = rnd() * PI * 2, c = Math.cos(a), s = Math.sin(a);
      /* local (lx, lz) -> world, matching three.js rotation about +Y by a (the same yaw the put() calls use) */
      function at(lx, lz) { return [cx + c * lx + s * lz, cz - s * lx + c * lz]; }
      put('box|marble', cx, y + 400, cz, a, 1400, 60, 800, false);
      [[-620, -340], [620, -340], [-620, 340], [620, 340]].forEach(function (l) {
        var p = at(l[0], l[1]); put('box|ebony', p[0], y + 200, p[1], a, 60, 400, 60, false);
      });
      var clk = at(250, 0);
      put('unit|ivory', clk[0], y + 475, clk[1], a, 260, 150, 260, false);   /* unit cylinder is centred: sits on the table top (y+430) */
      put('orb|brass', clk[0], y + 610, clk[1], a, 120, 120, 120, false);
      var p1 = at(-300, 0), p2 = at(-150, 120);
      put('pawn|ivory', p1[0], y + 430, p1[1], a, 330, 330, 330, false);
      put('pawn|ebony', p2[0], y + 430, p2[1], a + 0.7, 330, 330, 330, false);
    }
    /* 3. a pile of captured pieces: stacked discs with a few toppled pawns beside it */
    function pile(cx, cz, y) {
      var n = 6 + ((rnd() * 5) | 0), h = 90;
      for (var q = 0; q < n; q++) {
        put('unit|' + (q % 2 ? 'ivory' : 'ebony'), cx + (rnd() - 0.5) * 40, y + h * 0.5 + q * h, cz + (rnd() - 0.5) * 40, rnd() * PI * 2, 360, h, 360, false);
      }
      for (q = 0; q < 3; q++) {
        var a = rnd() * PI * 2, d = rr(320, 420);
        put('pawn|' + colour(), cx + Math.cos(a) * d, y, cz + Math.sin(a) * d, rnd() * PI * 2, 400, 400, 400, true);
      }
    }
    /* 4. a ruined colonnade: four columns in a row, the last one broken short */
    function colonnade(cx, cz, y) {
      var a = rnd() * PI * 2, c = Math.cos(a), s = Math.sin(a);
      for (var q = 0; q < 4; q++) {
        var t = (q - 1.5) * 450, H = 1300 + rnd() * 200, broken = q === 3 && rnd() < 0.7;
        put('column|' + (q % 2 ? 'marble' : 'ivory'), cx + c * t, y, cz + s * t, 0, 380, broken ? H * 0.55 : H, 380, false);
      }
    }
    /* 5. a spectator ring of pawns around a throne pedestal with a king on top */
    function ring(cx, cz, y) {
      var n = 8, R = 650;
      for (var q = 0; q < n; q++) {
        var a = q / n * PI * 2;
        put('pawn|' + (q % 2 ? 'ivory' : 'ebony'), cx + Math.cos(a) * R, y, cz + Math.sin(a) * R, a + PI, 420, 420, 420, false);
      }
      put('unit|marble', cx, y + 120, cz, 0, 560, 240, 560, false);   /* centred unit cylinder: 0..240 above the floor */
      put('king|' + colour(), cx, y + 240, cz, rnd() * PI * 2, 700, 700, 700, false);
    }
    /* 6. marble rubble: chips across the ground, a broken rook lying among them */
    function rubble(cx, cz, y) {
      var n = 40 + ((rnd() * 30) | 0);
      for (var q = 0; q < n; q++) {
        var a = rnd() * PI * 2, d = Math.sqrt(rnd()) * 1000, s = rr(40, 140);
        put('chip|' + colour(), cx + Math.cos(a) * d, y + s * 0.3, cz + Math.sin(a) * d, rnd() * PI * 2, s, s * rr(0.5, 1.2), s * rr(0.5, 1.2), false);
      }
      var b = rnd() * PI * 2;
      put('rookB|' + colour(), cx + Math.cos(b) * 400, y, cz + Math.sin(b) * 400, rnd() * PI * 2, 520, 520, 520, true);
    }
    var SCENES = [trail, table, pile, colonnade, ring, rubble];

    /* ---------- placement: one scene per site, spaced apart, every site clear of the course ---------- */
    var centres = [];
    function sgn() { return rnd() < 0.5 ? -1 : 1; }
    for (k = 0; k < CLUSTERS; k++) {
      var ok = false;
      for (var tries = 0; tries < 30 && !ok; tries++) {
        var P = path[(rnd() * NP) | 0], lat = rr(LAT0, LAT1) * sgn();
        var cx = P.p[0] + P.r[0] * lat, cz = P.p[2] + P.r[2] * lat;
        if (!clearOf(cx, cz, CENTER_MIN)) continue;
        if (blocked(cx, cz, CLUSTER_R + 200)) continue;
        var near = false;
        for (j = 0; j < centres.length; j++) {
          var dx = centres[j][0] - cx, dz = centres[j][1] - cz;
          if (dx * dx + dz * dz < SPACING * SPACING) { near = true; break; }
        }
        if (near) continue;
        centres.push([cx, cz]);
        SCENES[k % SCENES.length](cx, cz, P.p[1] + FLOOR_OFF);
        ok = true;
      }
    }

    /* ---------- one InstancedMesh per (shape, material): a few dozen draw calls in total ---------- */
    var objs = [];
    Object.keys(bins).forEach(function (key) {
      var parts = key.split('|'), list2 = bins[key];
      var im = new T.InstancedMesh(G[parts[0]], M[parts[1]], list2.length);
      for (var q = 0; q < list2.length; q++) im.setMatrixAt(q, list2[q]);
      im.instanceMatrix.needsUpdate = true;
      im.frustumCulled = false; im.castShadow = false; im.receiveShadow = false;
      ctx.add(im); objs.push(im);
    });
    bins = null;

    return function () {
      objs.forEach(function (o) {
        if (o.parent) o.parent.remove(o);
        if (typeof o.dispose === 'function') o.dispose();
      });
      objs.length = 0;
      disp.forEach(function (o) { try { o.dispose(); } catch (e) {} });
      disp.length = 0;
    };
  }
})();
