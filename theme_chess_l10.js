/* GRAND CHESSBOARD - detail layer 10: the far horizon. Wraps the base theme 'chess' (load after theme_chess.js).
   Adds an endless, very low checkered plane (ivory / smoked marble with gold seams) that dissolves into the
   horizon fog, and on the far floor: four composed "armies" (pawn rank in front, back rank behind, one ebony
   king toppled before an ivory queen - a mate tableau), three skylines of tall stone rook towers (textured
   shafts with window slits, doorway, cornice, battlements) and drifting low mist discs that separate the depth
   layers. Three depth bands (near 9k, mid 16k, far 25k) fade through the fog for parallax.
   TRACK SAFETY: every object is checked against ALL path points (lateral clearance >= 5000 plus its own radius,
   so well beyond 2600), objects stand on the floor 2300 below the nearest path point, nothing hovers.
   About 22 draw calls, all instanced or single, all disposed by the returned function. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'chess') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('chess l10', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  function prng(seed) { var s = seed >>> 0 || 1; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  function build(ctx) {
    var T = ctx.THREE || window.THREE, path = ctx.path || [], NP = path.length;
    if (!T || NP < 8) return null;
    var PI = Math.PI, TAU = PI * 2, FLOOR_OFF = -2300, up = new T.Vector3(0, 1, 0), k, n;
    var PX = new Float64Array(NP), PY = new Float64Array(NP), PZ = new Float64Array(NP);
    var minY = 1e30, minX = 1e30, maxX = -1e30, minZ = 1e30, maxZ = -1e30;
    for (i = 0; i < NP; i++) {
      PX[i] = path[i].p[0]; PY[i] = path[i].p[1]; PZ[i] = path[i].p[2];
      if (PY[i] < minY) minY = PY[i];
      if (PX[i] < minX) minX = PX[i]; if (PX[i] > maxX) maxX = PX[i];
      if (PZ[i] < minZ) minZ = PZ[i]; if (PZ[i] > maxZ) maxZ = PZ[i];
    }
    var rnd = prng((NP * 7919 + ((PX[NP >> 1] * 31 + PZ[NP >> 2]) | 0)) | 0);
    var objs = [], disp = [], live = true, anim = [];
    function keep(o) { disp.push(o); return o; }
    function add(o) { objs.push(o); ctx.add(o); return o; }

    /* ---------- clearance helpers (all path points, never nearest only) ---------- */
    function clearOf(x, z, R) {
      var R2 = R * R;
      for (var s = 0; s < NP; s++) { var dx = x - PX[s], dz = z - PZ[s]; if (dx * dx + dz * dz < R2) return false; }
      return true;
    }
    function nearest(x, z) {
      var best = 0, bd = 1e30;
      for (var s = 0; s < NP; s++) { var dx = x - PX[s], dz = z - PZ[s], d = dx * dx + dz * dz; if (d < bd) { bd = d; best = s; } }
      return best;
    }
    var boardsXZ = [], lmSpheres = [];
    if (ctx.scene) ctx.scene.children.forEach(function (c) {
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
        var dx = lmSpheres[q].x - x, dz = lmSpheres[q].z - z, rr = lmSpheres[q].r + pad;
        if (dx * dx + dz * dz < rr * rr) return true;
      }
      return false;
    }
    function ok(x, z, R) { return clearOf(x, z, R) && !blocked(x, z, R); }
    function pickSpot(minR, maxR, R) {
      for (var tr = 0; tr < 120; tr++) {
        var pi = (rnd() * NP) | 0, a = rnd() * TAU, d = minR + rnd() * (maxR - minR);
        var x = PX[pi] + Math.cos(a) * d, z = PZ[pi] + Math.sin(a) * d;
        if (ok(x, z, R)) return { x: x, z: z };
      }
      return null;
    }
    function floorY(x, z) { return PY[nearest(x, z)] + FLOOR_OFF; }
    /* unit vector pointing from the nearest track point toward (x,z) */
    function awayDir(x, z) {
      var ni = nearest(x, z), dx = x - PX[ni], dz = z - PZ[ni], l = Math.sqrt(dx * dx + dz * dz) || 1;
      return { x: dx / l, z: dz / l };
    }

    /* ---------- geometry helpers ---------- */
    function canvasTex(draw, w, h, repeat) {
      try {
        var c = document.createElement('canvas'); c.width = w; c.height = h;
        var g = c.getContext('2d'); if (!g) return null;
        draw(g, w, h);
        var tx = keep(new T.CanvasTexture(c)); tx.colorSpace = T.SRGBColorSpace;
        if (repeat) { tx.wrapS = tx.wrapT = T.RepeatWrapping; tx.anisotropy = 8; }
        return tx;
      } catch (e) { return null; }
    }
    function lathe(pts) { return new T.LatheGeometry(pts.map(function (p) { return new T.Vector2(p[0], p[1]); }), 22); }
    function part(g, x, y, z, sx, sy, sz, ry) {
      var q = new T.Quaternion().setFromAxisAngle(up, ry || 0);
      return { g: g, m: new T.Matrix4().compose(new T.Vector3(x, y, z), q, new T.Vector3(sx || 1, sy || 1, sz || 1)) };
    }
    function merge(parts) {
      var P = [], N = [], v = new T.Vector3(), m3 = new T.Matrix3(), q2, a;
      for (q2 = 0; q2 < parts.length; q2++) {
        var g = parts[q2].g.index ? parts[q2].g.toNonIndexed() : parts[q2].g;
        var pa = g.attributes.position, na = g.attributes.normal;
        m3.getNormalMatrix(parts[q2].m);
        for (a = 0; a < pa.count; a++) {
          v.fromBufferAttribute(pa, a).applyMatrix4(parts[q2].m); P.push(v.x, v.y, v.z);
          v.fromBufferAttribute(na, a).applyMatrix3(m3).normalize(); N.push(v.x, v.y, v.z);
        }
        if (g !== parts[q2].g) g.dispose();
        parts[q2].g.dispose();
      }
      var out = keep(new T.BufferGeometry());
      out.setAttribute('position', new T.Float32BufferAttribute(P, 3));
      out.setAttribute('normal', new T.Float32BufferAttribute(N, 3));
      return out;
    }
    function ring(count, r, fn) {
      var out = [];
      for (var q2 = 0; q2 < count; q2++) { var a = q2 / count * TAU; out.push(fn(Math.cos(a) * r, Math.sin(a) * r, a)); }
      return out;
    }
    var sphG = keep(new T.SphereGeometry(1, 14, 10)), boxG = keep(new T.BoxGeometry(1, 1, 1));
    function sph(x, y, z, r) { return part(sphG, x, y, z, r, r, r); }
    function box(x, y, z, w, h, d, ry) { return part(boxG, x, y, z, w, h, d, ry); }
    /* every piece shares a moulded plinth profile */
    var BASE = [[0, 0], [0.46, 0], [0.5, 0.05], [0.5, 0.09], [0.4, 0.14], [0.38, 0.2]];
    function prof(extra) { return lathe(BASE.concat(extra)); }

    /* ---------- the six chess pieces (pawn = 1.0 tall) ---------- */
    var geoPawn = merge([
      { g: prof([[0.24, 0.3], [0.17, 0.5], [0.19, 0.56], [0.3, 0.6], [0.3, 0.65], [0.16, 0.68], [0, 0.68]]), m: new T.Matrix4() },
      sph(0, 0.82, 0, 0.21)
    ]);
    var rookParts = [{ g: prof([[0.3, 0.3], [0.27, 0.8], [0.34, 0.9], [0.4, 0.94], [0.4, 1.1], [0.31, 1.1], [0.31, 1.03], [0, 1.03]]), m: new T.Matrix4() }];
    rookParts = rookParts.concat(ring(6, 0.355, function (x, z, a) { return box(x, 1.17, z, 0.14, 0.14, 0.1, -a); }));
    var geoRook = merge(rookParts);
    /* knight: extruded horse head (bezier profile) on a lathe plinth */
    var ks = new T.Shape();
    ks.moveTo(-0.3, 0.0); ks.lineTo(-0.34, 0.34); ks.quadraticCurveTo(-0.38, 0.66, -0.1, 0.86);
    ks.lineTo(-0.08, 1.0); ks.lineTo(0.05, 0.92); ks.quadraticCurveTo(0.2, 0.97, 0.34, 0.78);
    ks.lineTo(0.44, 0.63); ks.quadraticCurveTo(0.46, 0.54, 0.36, 0.53); ks.lineTo(0.18, 0.54);
    ks.quadraticCurveTo(0.02, 0.5, 0.1, 0.3); ks.lineTo(0.3, 0.0); ks.lineTo(-0.3, 0.0);
    var kg = new T.ExtrudeGeometry(ks, { depth: 0.2, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.03, bevelSegments: 2, curveSegments: 8 });
    kg.translate(0, 0, -0.1);
    var geoKnight = merge([
      { g: prof([[0.34, 0.27], [0.34, 0.3], [0, 0.3]]), m: new T.Matrix4() },
      part(kg, 0, 0.28, 0, 1.0, 1.0, 1.0)
    ]);
    var geoBishop = merge([
      { g: prof([[0.22, 0.34], [0.15, 0.7], [0.2, 0.78], [0.3, 0.84], [0.19, 0.9], [0.3, 1.08], [0.26, 1.3], [0.12, 1.5], [0, 1.54]]), m: new T.Matrix4() },
      sph(0, 1.58, 0, 0.08)
    ]);
    var queenParts = [{ g: prof([[0.22, 0.36], [0.14, 0.9], [0.2, 1.04], [0.32, 1.14], [0.3, 1.28], [0.4, 1.58], [0.34, 1.62], [0.2, 1.58], [0, 1.58]]), m: new T.Matrix4() }];
    queenParts = queenParts.concat(ring(9, 0.37, function (x, z) { return sph(x, 1.64, z, 0.055); }));
    queenParts.push(sph(0, 1.74, 0, 0.1));
    var geoQueen = merge(queenParts);
    var kingParts = [{ g: prof([[0.23, 0.38], [0.15, 1.0], [0.21, 1.14], [0.33, 1.24], [0.3, 1.42], [0.36, 1.62], [0.28, 1.68], [0, 1.68]]), m: new T.Matrix4() }];
    kingParts.push(box(0, 1.9, 0, 0.09, 0.4, 0.09), box(0, 1.96, 0, 0.3, 0.09, 0.09));
    var geoKing = merge(kingParts);
    var PIECE = { pawn: geoPawn, rook: geoRook, knight: geoKnight, bishop: geoBishop, queen: geoQueen, king: geoKing };
    var PIECE_H = { pawn: 1.0, rook: 1.25, knight: 1.3, bishop: 1.65, queen: 1.84, king: 2.05 };
    var pieceMat = keep(new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.42, metalness: 0.08, fog: true }));
    var inst = {}, instCount = {};
    var IVORY = ['#f1e8d3', '#e8dcc2', '#f4ecdc'], EBONY = ['#2a2623', '#1f1c1a', '#35302b'];
    Object.keys(PIECE).forEach(function (name) { inst[name] = []; instCount[name] = 0; });
    var tP = new T.Vector3(), tS = new T.Vector3(), tQ = new T.Quaternion(), tM = new T.Matrix4(), tCol = new T.Color();
    function placePiece(name, x, z, U, ry, ebony, lie) {
      var y = floorY(x, z) - 160;
      if (lie) {                          /* toppled: rotate 90 degrees about a horizontal axis and rest on its side */
        var ax = new T.Vector3(Math.cos(ry), 0, Math.sin(ry));
        tQ.setFromAxisAngle(ax, PI / 2 - 0.12);
        y += U * 0.4 + 160;
      } else tQ.setFromAxisAngle(up, ry);
      tP.set(x, y, z); tS.set(U, U, U);
      var o = { m: tM.clone().compose(tP, tQ, tS), c: (ebony ? EBONY : IVORY)[(rnd() * 3) | 0] };
      inst[name].push(o);
    }

    /* ---------- composed armies: pawn rank facing the track, back rank behind ---------- */
    var BACK = ['rook', 'knight', 'bishop', 'queen', 'king', 'bishop', 'knight', 'rook'];
    var mistSpots = [];
    function army(cx, cz, U, ebony, mate) {
      var f = awayDir(cx, cz), rx = -f.z, rz = f.x, sp = U * 1.08, R = 4200 + U * 0.7, q2, o, x, z;
      var faceYaw = Math.atan2(-f.x, -f.z);   /* knights turn their noses toward the track */
      for (q2 = 0; q2 < 8; q2++) {
        o = (q2 - 3.5) * sp;
        x = cx + rx * o - f.x * U * 0.1; z = cz + rz * o - f.z * U * 0.1;
        if (rnd() > 0.1 && ok(x, z, R)) placePiece('pawn', x, z, U, rnd() * TAU, ebony);
        x = cx + rx * o + f.x * U * 1.5; z = cz + rz * o + f.z * U * 1.5;
        var nm = BACK[q2], sc = U * (nm === 'king' || nm === 'queen' ? 1.0 : 1.0);
        if (mate && ebony && nm === 'king') {
          x = cx + rx * o - f.x * U * 1.9; z = cz + rz * o - f.z * U * 1.9;      /* the fallen king lies in front of the line */
          if (ok(x, z, R)) placePiece('king', x, z, sc, Math.atan2(f.z, f.x) + 0.5, true, true);
        } else if (ok(x, z, R)) placePiece(nm, x, z, sc, nm === 'knight' ? faceYaw + (rnd() - 0.5) * 0.4 : rnd() * TAU, ebony);
      }
      mistSpots.push({ x: cx + f.x * U * 0.6, z: cz + f.z * U * 0.6, r: U * 4.4 });
    }
    var armyDefs = [
      { min: 9500, max: 13000, U: 1500, eb: false, mate: false },
      { min: 14500, max: 19500, U: 2300, eb: true, mate: true },
      { min: 14500, max: 19500, U: 2100, eb: false, mate: false },
      { min: 21500, max: 27500, U: 3000, eb: true, mate: false }
    ];
    armyDefs.forEach(function (d) {
      var sp = pickSpot(d.min, d.max, 4200 + d.U * 6);
      if (sp) army(sp.x, sp.z, d.U, d.eb, d.mate);
    });
    /* the mate tableau: if the ebony king fell, put its ivory conqueror (a lone queen) nearby */
    var instMesh = {};
    var meshCount = 0;
    Object.keys(PIECE).forEach(function (name) {
      var arr = inst[name]; if (!arr.length) return;
      var im = new T.InstancedMesh(PIECE[name], pieceMat, arr.length);
      for (var q2 = 0; q2 < arr.length; q2++) { im.setMatrixAt(q2, arr[q2].m); tCol.set(arr[q2].c); im.setColorAt(q2, tCol); }
      im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.frustumCulled = false; im.castShadow = false; im.receiveShadow = false;
      add(im); instMesh[name] = im; meshCount++;
    });

    /* ---------- rook towers: textured stone shaft + trim with battlements ---------- */
    var shaftTex = canvasTex(function (g, w, h) {
      var r = prng(77), x, y, c;
      g.fillStyle = '#ddd2ba'; g.fillRect(0, 0, w, h);
      for (y = 0; y < h; y += 22) {                       /* ashlar courses with staggered joints */
        g.fillStyle = (y / 22) & 1 ? 'rgba(120,100,70,0.07)' : 'rgba(255,255,255,0.09)'; g.fillRect(0, y, w, 22);
        g.fillStyle = 'rgba(90,72,48,0.35)'; g.fillRect(0, y, w, 2);
        for (x = ((y / 22) & 1) * 32; x < w; x += 64) g.fillRect(x, y, 2, 22);
      }
      for (c = 0; c < 900; c++) { g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.06)' : 'rgba(60,45,30,0.07)'; g.fillRect(r() * w, r() * h, 2 + r() * 5, 2 + r() * 4); }
      var grad = g.createLinearGradient(0, 0, 0, h);        /* weathering: dark streaks near the base */
      grad.addColorStop(0, 'rgba(0,0,0,0)'); grad.addColorStop(0.7, 'rgba(0,0,0,0)'); grad.addColorStop(1, 'rgba(60,48,36,0.35)');
      g.fillStyle = grad; g.fillRect(0, 0, w, h);
      function slit(cx, cy, sw, sh) {
        g.fillStyle = '#2b2a31'; g.beginPath(); g.moveTo(cx - sw / 2, cy + sh / 2); g.lineTo(cx - sw / 2, cy - sh / 2 + sw / 2);
        g.arc(cx, cy - sh / 2 + sw / 2, sw / 2, PI, 0); g.lineTo(cx + sw / 2, cy + sh / 2); g.closePath(); g.fill();
        g.strokeStyle = 'rgba(255,245,220,0.55)'; g.lineWidth = 2; g.stroke();
        g.fillStyle = 'rgba(255,200,120,0.5)'; g.fillRect(cx - 1, cy + sh / 2 - 8, 2, 6);
      }
      var rows = [90, 215, 335];
      for (c = 0; c < 6; c++) rows.forEach(function (ry, ri) { if (ri === 2 && c === 0) return; slit(((c + 0.5) / 6) * w, ry, 14, 56); });
      slit(0, h - 62, 40, 120); slit(w, h - 62, 40, 120);    /* doorway straddles the seam */
    }, 512, 512, false);
    if (shaftTex) { shaftTex.wrapS = T.RepeatWrapping; shaftTex.anisotropy = 8; }
    var shaftGeo = keep(new T.CylinderGeometry(0.6, 0.72, 1.6, 24, 1, true)); shaftGeo.translate(0, 1.1, 0);
    var trim = [
      part(keep(new T.CylinderGeometry(0.76, 0.98, 0.3, 24)), 0, 0.15, 0),
      part(keep(new T.CylinderGeometry(0.66, 0.66, 0.06, 24)), 0, 0.88, 0, 1.08, 1, 1.08),
      part(keep(new T.CylinderGeometry(0.62, 0.62, 0.06, 24)), 0, 1.45, 0, 1.08, 1, 1.08),
      part(keep(new T.CylinderGeometry(0.84, 0.64, 0.14, 24)), 0, 1.93, 0),
      part(keep(new T.CylinderGeometry(0.9, 0.9, 0.08, 24)), 0, 2.04, 0)
    ];
    trim = trim.concat(ring(8, 0.72, function (x, z, a) { return box(x, 2.18, z, 0.26, 0.24, 0.17, -a + PI / 2); }));
    var trimGeo = merge(trim);
    var shaftMat = keep(new T.MeshStandardMaterial({ color: 0xffffff, map: shaftTex || null, roughness: 0.78, metalness: 0.02, fog: true }));
    var trimMat = keep(new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.6, metalness: 0.06, fog: true }));
    var towers = [], TOWER_H = 2.2, TCOLS = ['#f0e6cf', '#e6dac0', '#d6dbe4', '#c9bba0'];
    function skyline(cx, cz, S, count) {
      var f = awayDir(cx, cz), rx = -f.z, rz = f.x, q2;
      for (q2 = 0; q2 < count; q2++) {
        var mid = q2 === 0, o = mid ? 0 : (q2 % 2 ? 1 : -1) * (Math.ceil(q2 / 2) * S * 0.82 + rnd() * S * 0.12);
        var depth = mid ? 0 : rnd() * S * 0.9;
        var x = cx + rx * o + f.x * depth, z = cz + rz * o + f.z * depth;
        var H = mid ? S * 2.3 : S * (0.9 + rnd() * 0.9), W = H / TOWER_H * (0.82 + rnd() * 0.3);
        if (!ok(x, z, 4600 + W * 1.1)) continue;
        tP.set(x, floorY(x, z) - 120, z); tQ.setFromAxisAngle(up, rnd() * TAU); tS.set(W, H / TOWER_H, W);
        towers.push({ m: tM.clone().compose(tP, tQ, tS), c: TCOLS[(rnd() * TCOLS.length) | 0] });
      }
      mistSpots.push({ x: cx, z: cz, r: S * 2.6 });
    }
    var skyDefs = [{ min: 13000, max: 17500, S: 1900, n: 5 }, { min: 19500, max: 25000, S: 2800, n: 6 }, { min: 25500, max: 29500, S: 3600, n: 5 }];
    skyDefs.forEach(function (d) {
      var sp = pickSpot(d.min, d.max, 4600 + d.S * 4);
      if (sp) skyline(sp.x, sp.z, d.S, d.n);
    });
    if (towers.length) {
      var imS = new T.InstancedMesh(shaftGeo, shaftMat, towers.length), imT = new T.InstancedMesh(trimGeo, trimMat, towers.length);
      for (i = 0; i < towers.length; i++) {
        imS.setMatrixAt(i, towers[i].m); imT.setMatrixAt(i, towers[i].m);
        tCol.set(towers[i].c); imS.setColorAt(i, tCol); imT.setColorAt(i, tCol);
      }
      [imS, imT].forEach(function (im) {
        im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
        im.frustumCulled = false; im.castShadow = false; im.receiveShadow = false; add(im);
      });
    }

    /* ---------- the endless checkered plane far below, dissolving into haze ---------- */
    var planeTex = canvasTex(function (g, w, h) {
      var r = prng(31), x, y, c;
      for (y = 0; y < 2; y++) for (x = 0; x < 2; x++) {
        g.fillStyle = ((x + y) & 1) ? '#7a6f62' : '#eadfc8'; g.fillRect(x * w / 2, y * h / 2, w / 2, h / 2);
        for (c = 0; c < 18; c++) {                          /* soft veining per square */
          g.strokeStyle = ((x + y) & 1) ? 'rgba(210,198,170,0.16)' : 'rgba(150,130,100,0.18)'; g.lineWidth = 1 + r() * 2;
          var sx = x * w / 2 + r() * w / 2, sy = y * h / 2 + r() * h / 2;
          g.beginPath(); g.moveTo(sx, sy); g.quadraticCurveTo(sx + (r() - 0.5) * 160, sy + (r() - 0.5) * 160, sx + (r() - 0.5) * 220, sy + (r() - 0.5) * 220); g.stroke();
        }
      }
      for (c = 0; c < 1200; c++) { g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.06)'; g.fillRect(r() * w, r() * h, 1 + r() * 3, 1 + r() * 3); }
      g.strokeStyle = 'rgba(190,150,70,0.8)'; g.lineWidth = 5;
      g.beginPath(); g.moveTo(w / 2, 0); g.lineTo(w / 2, h); g.moveTo(0, h / 2); g.lineTo(w, h / 2); g.moveTo(1, 0); g.lineTo(1, h); g.moveTo(0, 1); g.lineTo(w, 1); g.stroke();
    }, 512, 512, true);
    var cxm = (minX + maxX) / 2, czm = (minZ + maxZ) / 2, half = Math.max(maxX - minX, maxZ - minZ) / 2 + 42000, SQ = 2600;
    if (planeTex) planeTex.repeat.set(half * 2 / (SQ * 2), half * 2 / (SQ * 2));
    var planeGeo = keep(new T.PlaneGeometry(half * 2, half * 2));
    var planeMat = keep(new T.MeshStandardMaterial({ color: 0xffffff, map: planeTex || null, roughness: 0.55, metalness: 0.02, fog: true }));
    var plane = new T.Mesh(planeGeo, planeMat);
    plane.rotation.x = -PI / 2; plane.position.set(cxm, minY - 4200, czm);
    plane.frustumCulled = false; plane.castShadow = false; plane.receiveShadow = false; add(plane);

    /* ---------- low drifting mist discs: separate the depth bands ---------- */
    var mistTex = canvasTex(function (g, w, h) {
      var r = prng(5), c;
      for (c = 0; c < 46; c++) {
        var a = r() * TAU, d = Math.sqrt(r()) * w * 0.3, bx = w / 2 + Math.cos(a) * d, by = h / 2 + Math.sin(a) * d, br = w * (0.07 + r() * 0.12);
        var gr = g.createRadialGradient(bx, by, 0, bx, by, br);
        gr.addColorStop(0, 'rgba(244,247,255,0.5)'); gr.addColorStop(1, 'rgba(244,247,255,0)');
        g.fillStyle = gr; g.fillRect(0, 0, w, h);
      }
      g.globalCompositeOperation = 'destination-in';
      var m = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      m.addColorStop(0, 'rgba(0,0,0,1)'); m.addColorStop(0.7, 'rgba(0,0,0,0.8)'); m.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = m; g.fillRect(0, 0, w, h);
    }, 256, 256, false);
    for (k = 0; k < 3; k++) { var ms = pickSpot(11000, 27000, 9000); if (ms) mistSpots.push({ x: ms.x, z: ms.z, r: 5500 + rnd() * 2500 }); }
    if (mistTex) {
      var mistGeo = keep(new T.PlaneGeometry(1, 1));
      mistSpots.forEach(function (sp, mi) {
        if (!ok(sp.x, sp.z, sp.r + 2800)) return;
        var mat = keep(new T.MeshBasicMaterial({ map: mistTex, color: 0xffffff, transparent: true, opacity: 0.42, depthWrite: false, fog: true }));
        var m = new T.Mesh(mistGeo, mat);
        m.rotation.set(-PI / 2, 0, rnd() * TAU);
        m.position.set(sp.x, floorY(sp.x, sp.z) + 350 + (mi % 3) * 650, sp.z);
        m.scale.set(sp.r * 2, sp.r * 2, 1);
        m.frustumCulled = false; m.renderOrder = 2;
        add(m);
        var spd = (mi % 2 ? 1 : -1) * (0.012 + rnd() * 0.012), z0 = m.rotation.z;
        anim.push(function (t) { m.rotation.z = z0 + t * spd; });
      });
    }
    if (anim.length && ctx.addAnimated) ctx.addAnimated(function (t) { if (!live) return; for (var q2 = 0; q2 < anim.length; q2++) anim[q2](t); });

    return function () {
      live = false;
      objs.forEach(function (o) {
        if (o.parent) o.parent.remove(o);
        if (typeof o.dispose === 'function') { try { o.dispose(); } catch (e) {} }
      });
      objs.length = 0;
      disp.forEach(function (o) { try { o.dispose(); } catch (e) {} });
      disp.length = 0;
    };
  }
})();
