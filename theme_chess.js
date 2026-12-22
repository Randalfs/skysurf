/* GRAND CHESSBOARD - surreal giant chess world. Studio-clean light, soft sky gradient, polished marble
   checker ramp, a checkerboard floor far below the course, floating marble boards with mid-game tableaux
   and colossal ivory / ebony pieces. Fully procedural (THREE.LatheGeometry + small primitives merged per
   piece), drawn through InstancedMesh so the whole theme stays well under 120 draw calls. No shadows.
   Scenery is kept 2500+ units sideways of every track point and always well below the flight space. */
(function () {
  'use strict';
  var PI = Math.PI;
  var TILE = 1400;          /* one texture repeat of the marble = 2 squares of 700 */
  var HW = 32000;           /* half width of the floor ribbon (edge sits at the fog far plane, so it fades out instead of showing a line) */
  var FLOOR_OFF = -2300;    /* floor ribbon height relative to the path point */
  var BOARD_TOP = -1750;    /* top of a floating board relative to the path point */
  var BOARD_HALF = 2800;    /* board = 8 x 8 squares of 700 */
  var SQ = 700;
  var CLEAR = 2600;         /* minimum distance from any track point for a piece */
  var BOARD_CLEAR = 6600;   /* minimum distance from any track point for a board centre */

  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function cv(w, h) {
    try { var c = document.createElement('canvas'); c.width = w; c.height = h; var g = c.getContext('2d'); return g ? { c: c, g: g, w: w, h: h } : null; } catch (e) { return null; }
  }

  /* ---------- marble albedo: ivory / ebony 2x2 checker with veining, grout lines and speckle ---------- */
  function albedoCanvas() {
    var o = cv(512, 512); if (!o) return null;
    var g = o.g, r = prng(4242), i, x, y;
    for (y = 0; y < 2; y++) for (x = 0; x < 2; x++) { g.fillStyle = ((x + y) & 1) ? '#8a8074' : '#efe8d8'; g.fillRect(x * 256, y * 256, 256, 256); }
    for (i = 0; i < 34; i++) {
      var lit = r() < 0.5, sx = r() * 512, sy = r() * 512;
      g.strokeStyle = lit ? 'rgba(160,140,110,0.22)' : 'rgba(210,200,180,0.14)';
      g.lineWidth = 0.8 + r() * 2.2; g.beginPath(); g.moveTo(sx, sy);
      g.quadraticCurveTo(sx + (r() - 0.5) * 260, sy + (r() - 0.5) * 260, sx + (r() - 0.5) * 400, sy + (r() - 0.5) * 400); g.stroke();
    }
    for (i = 0; i < 900; i++) { g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.06)'; g.fillRect(r() * 512, r() * 512, 1 + r() * 2, 1 + r() * 2); }
    g.strokeStyle = 'rgba(20,18,16,0.55)'; g.lineWidth = 3; g.beginPath();
    g.moveTo(256, 0); g.lineTo(256, 512); g.moveTo(0, 256); g.lineTo(512, 256); g.stroke();
    return o;
  }
  /* tangent-space normal map from the albedo luminance plus fine grain (wraps, so it tiles) */
  function normalCanvas(src) {
    var w = src.w, h = src.h, o = cv(w, h); if (!o) return null;
    var d = src.g.getImageData(0, 0, w, h).data, Hh = new Float32Array(w * h), r = prng(99), i, x, y;
    for (i = 0; i < w * h; i++) Hh[i] = (d[i * 4] + d[i * 4 + 1] + d[i * 4 + 2]) / 765 + (r() - 0.5) * 0.04;
    var out = o.g.createImageData(w, h), od = out.data, K = 2.2;
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) {
      var xl = (x + w - 1) % w, xr = (x + 1) % w, yu = ((y + h - 1) % h) * w, yd = ((y + 1) % h) * w;
      var dx = (Hh[y * w + xl] - Hh[y * w + xr]) * K, dy = (Hh[yu + x] - Hh[yd + x]) * K;
      var il = 1 / Math.sqrt(dx * dx + dy * dy + 1), k = (y * w + x) * 4;
      od[k] = (dx * il * 0.5 + 0.5) * 255; od[k + 1] = (dy * il * 0.5 + 0.5) * 255; od[k + 2] = (il * 0.5 + 0.5) * 255; od[k + 3] = 255;
    }
    o.g.putImageData(out, 0, 0);
    return o;
  }

  /* ---------- piece geometry: lathe bodies with small primitives, merged to one geometry per type (unit height ~1) ---------- */
  function lathe(T, pts) { return new T.LatheGeometry(pts.map(function (p) { return new T.Vector2(p[0], p[1]); }), 28); }
  function prim(T, g, x, y, z, sx, sy, sz) { return { g: g, m: new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion(), new T.Vector3(sx || 1, sy || 1, sz || 1)) }; }
  function mergeParts(T, parts) {
    var P = [], N = [], U = [], v = new T.Vector3(), m3 = new T.Matrix3(), k, i;
    for (k = 0; k < parts.length; k++) {
      var pt = parts[k], g = pt.g.index ? pt.g.toNonIndexed() : pt.g.clone();
      var pa = g.attributes.position, na = g.attributes.normal, ua = g.attributes.uv;
      m3.getNormalMatrix(pt.m);
      for (i = 0; i < pa.count; i++) {
        v.fromBufferAttribute(pa, i).applyMatrix4(pt.m); P.push(v.x, v.y, v.z);
        if (na) { v.fromBufferAttribute(na, i).applyMatrix3(m3).normalize(); N.push(v.x, v.y, v.z); } else N.push(0, 1, 0);
        if (ua) U.push(ua.getX(i), ua.getY(i)); else U.push(0, 0);
      }
      g.dispose(); pt.g.dispose();
    }
    var out = new T.BufferGeometry();
    out.setAttribute('position', new T.Float32BufferAttribute(P, 3));
    out.setAttribute('normal', new T.Float32BufferAttribute(N, 3));
    out.setAttribute('uv', new T.Float32BufferAttribute(U, 2));
    return out;
  }
  function pieceGeometries(T, keep) {
    var PAWN = [[0, 0], [0.42, 0], [0.44, 0.04], [0.36, 0.08], [0.24, 0.12], [0.17, 0.22], [0.15, 0.32], [0.2, 0.42], [0.3, 0.5], [0.2, 0.56], [0.14, 0.62], [0.13, 0.68], [0, 0.7]];
    var BISHOP = [[0, 0], [0.42, 0], [0.44, 0.04], [0.34, 0.1], [0.22, 0.2], [0.16, 0.4], [0.22, 0.6], [0.26, 0.7], [0.16, 0.76], [0, 0.8]];
    var KING = [[0, 0], [0.42, 0], [0.44, 0.04], [0.34, 0.1], [0.22, 0.2], [0.16, 0.45], [0.26, 0.58], [0.24, 0.66], [0.16, 0.7], [0.12, 0.8], [0.2, 0.88], [0, 0.9]];
    var ROOK = [[0, 0], [0.44, 0], [0.46, 0.05], [0.36, 0.1], [0.28, 0.16], [0.27, 0.7], [0.34, 0.76], [0.34, 0.82], [0, 0.82]];
    var KNIGHT_BASE = [[0, 0], [0.4, 0], [0.42, 0.04], [0.32, 0.1], [0.24, 0.18], [0.26, 0.3], [0, 0.32]];
    var sph = function (r) { return new T.SphereGeometry(r, 16, 12); };
    var cyl = function (r, h) { return new T.CylinderGeometry(r, r, h, 24); };
    var geos = {}, parts;

    parts = [prim(T, lathe(T, PAWN), 0, 0, 0), prim(T, sph(0.15), 0, 0.8, 0)];
    geos.pawn = mergeParts(T, parts);

    parts = [prim(T, lathe(T, ROOK), 0, 0, 0), prim(T, cyl(0.36, 0.12), 0, 0.88, 0)];
    [[-0.24, -0.24], [0.24, -0.24], [-0.24, 0.24], [0.24, 0.24]].forEach(function (c) { parts.push(prim(T, new T.BoxGeometry(0.16, 0.2, 0.16), c[0], 1.0, c[1])); });
    geos.rook = mergeParts(T, parts);

    parts = [prim(T, lathe(T, BISHOP), 0, 0, 0), prim(T, sph(0.2), 0, 0.9, 0, 1, 1.6, 1), prim(T, sph(0.06), 0, 1.2, 0)];
    geos.bishop = mergeParts(T, parts);

    var s = new T.Shape();
    s.moveTo(-0.24, 0); s.lineTo(0.22, 0); s.quadraticCurveTo(0.27, 0.26, 0.36, 0.46); s.quadraticCurveTo(0.5, 0.6, 0.4, 0.66);
    s.quadraticCurveTo(0.2, 0.76, 0.02, 0.86); s.lineTo(-0.1, 0.92); s.quadraticCurveTo(-0.22, 0.78, -0.22, 0.6);
    s.quadraticCurveTo(-0.3, 0.4, -0.26, 0.2); s.lineTo(-0.24, 0);
    var horse = new T.ExtrudeGeometry(s, { depth: 0.2, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.04, bevelSegments: 2, curveSegments: 8 });
    horse.translate(-0.1, 0.3, -0.1);
    parts = [prim(T, lathe(T, KNIGHT_BASE), 0, 0, 0), prim(T, horse, 0, 0, 0)];
    geos.knight = mergeParts(T, parts);

    parts = [prim(T, lathe(T, KING), 0, 0, 0), prim(T, cyl(0.2, 0.08), 0, 0.9, 0), prim(T, new T.BoxGeometry(0.07, 0.36, 0.07), 0, 1.1, 0), prim(T, new T.BoxGeometry(0.26, 0.07, 0.07), 0, 1.18, 0)];
    geos.king = mergeParts(T, parts);

    parts = [prim(T, lathe(T, KING.slice(0, 9).concat([[0.2, 0.85], [0, 0.86]])), 0, 0, 0), prim(T, cyl(0.24, 0.12), 0, 0.92, 0)];
    for (var q = 0; q < 5; q++) { var a = q / 5 * PI * 2; parts.push(prim(T, sph(0.07), Math.cos(a) * 0.2, 1.02, Math.sin(a) * 0.2)); }
    parts.push(prim(T, sph(0.1), 0, 1.1, 0));
    geos.queen = mergeParts(T, parts);

    Object.keys(geos).forEach(function (k) { keep(geos[k]); });
    return geos;
  }

  function themeChess(ctx) {
    var T = ctx.THREE || window.THREE, rnd = ctx.rnd || Math.random, path = ctx.path || [], n = path.length;
    var disp = [], objs = [], i, j, k;
    function keep(o) { disp.push(o); return o; }
    function add(o) { objs.push(o); return ctx.add(o); }

    /* ---------- look: studio-clean daylight, soft sky gradient, aerial perspective via the horizon-matched fog ---------- */
    ctx.setSky([0.14, 0.16, 0.36], [0.50, 0.48, 0.62], [0.92, 0.70, 0.52], 1.2);
    ctx.setLights({ hemi: 0.85, sun: 1.9, sunColor: 0xfff3dc, hemiSky: 0xdcecff, hemiGround: 0xcfc6b4 });
    ctx.setEnv(0.95);
    ctx.setTone(0.96, 'aces');
    ctx.setPost({ bloom: 0.22, bloomThreshold: 0.92, saturation: 1.06, contrast: 1.14, exposure: 0.96, tint: [1, 1, 1], lift: [0, 0, 0], vignette: 0.28, grain: 0, aberration: 0, scanlines: 0, speedBlur: 0.2, rays: 0.3 });
    ctx.setGodRays(0.3, [1, 0.95, 0.85]);
    if (ctx.fog) { ctx.fog.near = 3000; ctx.fog.far = 32000; }
    ctx.recolorRamps([0xffffff, 0xf3efe6, 0xe6e0d2], 1.0, 1.0);
    ctx.rimColor(0xe9d9a6);
    ctx.streakColor(0xffffff);
    ctx.setRampFx({ macro: 0.12, wear: 0.05, detail: 0.15, scale: 1, wet: 0, dust: 0, clearcoat: 0.8, clearcoatRoughness: 0.08, sheen: 0, iridescence: 0, anisotropy: 0 });
    if (ctx.rampMat) { ctx.rampMat.roughness = 0.2; ctx.rampMat.metalness = 0; }
    if (ctx.islands) ctx.islands.visible = false;
    ctx.replaceClouds(function () { return null; });   /* studio sky: no clouds */

    /* ---------- textures ---------- */
    var alb = albedoCanvas(), nrm = alb ? normalCanvas(alb) : null;
    var albT = null, rampMap = null, rampNrm = null;
    if (alb) {
      albT = keep(new T.CanvasTexture(alb.c)); albT.wrapS = albT.wrapT = T.RepeatWrapping; albT.colorSpace = T.SRGBColorSpace; albT.anisotropy = 8;
      rampMap = albT;   /* same albedo image: share one GPU texture instead of uploading it twice */
      if (nrm) { rampNrm = keep(new T.CanvasTexture(nrm.c)); rampNrm.wrapS = rampNrm.wrapT = T.RepeatWrapping; rampNrm.anisotropy = 8; }
      ctx.setRampMaps({ map: rampMap, normalMap: rampNrm || undefined, normalScale: [0.5, 0.5] });
    }

    /* ---------- materials ---------- */
    var marble = keep(new T.MeshPhysicalMaterial({ color: 0xffffff, map: albT || null, roughness: 0.14, metalness: 0, clearcoat: 0.6, clearcoatRoughness: 0.08, envMapIntensity: 1.25, side: T.DoubleSide }));
    var underside = keep(new T.MeshStandardMaterial({ color: 0x2c2724, roughness: 0.5, metalness: 0, envMapIntensity: 0.8 }));
    var ivory = keep(new T.MeshPhysicalMaterial({ color: 0xf3ecdd, roughness: 0.28, metalness: 0, clearcoat: 0.5, clearcoatRoughness: 0.12, envMapIntensity: 1.1 }));
    var ebony = keep(new T.MeshPhysicalMaterial({ color: 0x1c1a19, roughness: 0.22, metalness: 0, clearcoat: 0.7, clearcoatRoughness: 0.08, envMapIntensity: 1.1 }));

    var path_ = path, NP = n;
    if (NP < 5) return function () { disp.forEach(function (o) { try { o.dispose(); } catch (e) {} }); disp.length = 0; };

    /* ---------- track-clearance helpers: all placements respect CLEAR from every track point ---------- */
    var PX = new Float64Array(NP), PZ = new Float64Array(NP), PY = new Float64Array(NP), dist = new Float64Array(NP);
    for (i = 0; i < NP; i++) {
      PX[i] = path_[i].p[0]; PY[i] = path_[i].p[1]; PZ[i] = path_[i].p[2];
      if (i) dist[i] = dist[i - 1] + Math.hypot(PX[i] - PX[i - 1], PZ[i] - PZ[i - 1]);
    }
    function clearOf(x, z, R) {
      var R2 = R * R;
      for (var q = 0; q < NP; q++) { var dx = x - PX[q], dz = z - PZ[q]; if (dx * dx + dz * dz < R2) return false; }
      return true;
    }

    /* ---------- the checkered floor ribbon far below the course (polished marble, follows the descent) ---------- */
    var fp = [], fu = [], fi = [], rows = 0, COLS = 5;
    for (i = 0; i < NP; i += 3) {
      var P = path_[i];
      for (j = 0; j < COLS; j++) {
        var fs = -1 + j * 0.5;
        fp.push(P.p[0] + P.r[0] * fs * HW, P.p[1] + FLOOR_OFF, P.p[2] + P.r[2] * fs * HW);
        fu.push(fs * HW / TILE, dist[i] / TILE);
      }
      rows++;
    }
    for (var a = 0; a < rows - 1; a++) for (var b = 0; b < COLS - 1; b++) {
      var i0 = a * COLS + b, i1 = i0 + COLS;
      fi.push(i0, i1, i0 + 1, i1, i1 + 1, i0 + 1);
    }
    var fg = keep(new T.BufferGeometry());
    fg.setAttribute('position', new T.Float32BufferAttribute(fp, 3));
    fg.setAttribute('uv', new T.Float32BufferAttribute(fu, 2));
    fg.setIndex(fi); fg.computeVertexNormals();
    var floor = new T.Mesh(fg, marble); floor.userData.noClear = 1; floor.frustumCulled = false;
    add(floor);

    /* ---------- piece instancing: one InstancedMesh per (type, colour) ---------- */
    var geos = pieceGeometries(T, keep), groups = {}, qLie = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), PI / 2);
    var qYaw = new T.Quaternion(), qTmp = new T.Quaternion(), vP = new T.Vector3(), vS = new T.Vector3(), up = new T.Vector3(0, 1, 0);
    function place(type, col, px, py, pz, yaw, H, lie) {
      qYaw.setFromAxisAngle(up, yaw);
      var q = lie ? qTmp.copy(qYaw).multiply(qLie) : qYaw;
      var m = new T.Matrix4().compose(vP.set(px, py + (lie ? 0.44 * H : 0), pz), q, vS.set(H, H, H));
      var key = type + '|' + col; (groups[key] || (groups[key] = [])).push(m);
    }
    function pick(list) { return list[(rnd() * list.length) | 0]; }
    var W = 'w', B = 'b', KIND = ['pawn', 'rook', 'bishop', 'knight', 'king', 'queen'];
    var boards = [];

    /* a board: 8x8 marble checker slab, floating below the course. Returns its centre. */
    function board(cx, cz, topY) {
      var pl = keep(new T.PlaneGeometry(BOARD_HALF * 2, BOARD_HALF * 2));
      pl.rotateX(-PI / 2);
      var uv = pl.attributes.uv; for (var u = 0; u < uv.count; u++) { uv.setXY(u, uv.getX(u) * 4, uv.getY(u) * 4); }
      var top = new T.Mesh(pl, marble); top.position.set(cx, topY + 2, cz); top.frustumCulled = false; add(top);
      var bx = keep(new T.BoxGeometry(BOARD_HALF * 2, 300, BOARD_HALF * 2));
      var slab = new T.Mesh(bx, underside); slab.position.set(cx, topY - 150, cz); add(slab);
      boards.push({ x: cx, z: cz, y: topY });
    }
    function sq(ix, iz) { return { x: -2450 + ix * SQ, z: -2450 + iz * SQ }; }

    /* tableau builders: positions are relative to the board centre; white stands on +z, black on -z */
    function openingSet(cx, cz, y) {
      var back = ['rook', 'knight', 'bishop', 'queen', 'king', 'bishop', 'knight', 'rook'];
      for (var c = 0; c < 8; c++) {
        var x = -2450 + c * SQ;
        place(back[c], W, cx + x, y, cz + 2450, PI / 2, 640, false);
        place('pawn', W, cx + x, y, cz + 1750, 0, 560, false);
        place(back[c], B, cx + x, y, cz - 2450, -PI / 2, 640, false);
        place('pawn', B, cx + x, y, cz - 1750, 0, 560, false);
      }
    }
    function midgameSet(cx, cz, y) {
      var used = {}, pool = ['pawn', 'pawn', 'knight', 'bishop', 'rook', 'queen', 'king', 'bishop', 'knight'], cnt = 0, guard = 0;
      while (cnt < 16 && guard++ < 200) {
        var s = sq((rnd() * 8) | 0, (rnd() * 8) | 0), key = s.x + ',' + s.z;
        if (used[key]) continue; used[key] = 1;
        var col = rnd() < 0.5 ? W : B, t = pick(pool);
        var lie = cnt === 3 || cnt === 9;   /* two toppled pieces for the story */
        place(t, col, cx + s.x, y, cz + s.z, rnd() * PI * 2, 600, lie);
        cnt++;
      }
    }
    function fallenKing(cx, cz, y) {
      place('king', B, cx, y, cz, 0.6, 760, true);
      place('knight', W, cx + 1400, y, cz + 1400, PI / 2, 620, false);
      place('knight', W, cx - 1400, y, cz - 1400, -PI / 2, 620, false);
      place('knight', W, cx - 1400, y, cz + 1400, PI / 2, 620, false);
      place('knight', W, cx + 1400, y, cz - 1400, -PI / 2, 620, false);
      place('queen', W, cx - 700, y, cz + 700, 0, 700, false);
      for (var c = 0; c < 8; c++) place('pawn', B, cx - 2450 + c * SQ, y, cz - 2450, 0, 520, false);
    }
    function standoff(cx, cz, y) {
      place('king', W, cx - 1400, y, cz, 0, 700, false);
      place('king', B, cx + 1400, y, cz, 0, 700, false);
      place('queen', W, cx - 700, y, cz + 1400, 0, 640, false);
      place('queen', B, cx + 700, y, cz - 1400, 0, 640, false);
      place('rook', W, cx - 2450, y, cz - 2450, 0, 560, false);
      place('rook', W, cx + 2450, y, cz + 2450, 0, 560, false);
      place('rook', B, cx + 2450, y, cz - 2450, 0, 560, false);
      place('rook', B, cx - 2450, y, cz + 2450, 0, 560, false);
    }
    var tableaux = [openingSet, midgameSet, fallenKing, standoff];
    var BOARDS = 4;
    for (k = 0; k < BOARDS; k++) {
      var idx = Math.floor((k + 0.5) * NP / BOARDS), placed = false;
      for (var tries = 0; tries < 10 && !placed; tries++) {
        var sgn = rnd() < 0.5 ? -1 : 1, lat = BOARD_CLEAR + rnd() * 1400, P = path_[idx];
        var bx0 = P.p[0] + P.r[0] * sgn * lat, bz0 = P.p[2] + P.r[2] * sgn * lat;
        if (!clearOf(bx0, bz0, BOARD_CLEAR)) { idx = (idx + 7) % NP; continue; }
        var topY = P.p[1] + BOARD_TOP;
        board(bx0, bz0, topY);
        tableaux[k % tableaux.length](bx0, bz0, topY);
        placed = true;
      }
    }

    /* scattered giants and pawns standing on the floor ribbon, clear of the boards and the track */
    var KIND_W = [0.36, 0.12, 0.14, 0.14, 0.1, 0.14];
    function kindPick() { var r = rnd(), acc = 0; for (var q = 0; q < KIND_W.length; q++) { acc += KIND_W[q]; if (r < acc) return KIND[q]; } return 'pawn'; }
    var nScatter = 46, placedCount = 0, scatterXZ = [];
    for (k = 0; k < nScatter * 3 && placedCount < nScatter; k++) {
      var pi = (rnd() * NP) | 0, P2 = path_[pi], sg = rnd() < 0.5 ? -1 : 1, la = 3000 + rnd() * 2800;
      var x = P2.p[0] + P2.r[0] * sg * la, z = P2.p[2] + P2.r[2] * sg * la;
      if (!clearOf(x, z, CLEAR + 100)) continue;
      var nearBoard = false;
      for (j = 0; j < boards.length; j++) { var bd = boards[j]; if (Math.abs(bd.x - x) < BOARD_HALF + 1200 && Math.abs(bd.z - z) < BOARD_HALF + 1200) { nearBoard = true; break; } }
      if (nearBoard) continue;
      var t = kindPick(), col2 = rnd() < 0.5 ? W : B;
      var H = 900 + rnd() * 600;
      place(t, col2, x, P2.p[1] + FLOOR_OFF, z, rnd() * PI * 2, H, rnd() < 0.08);
      scatterXZ.push({ x: x, z: z });
      placedCount++;
    }
    /* three colossal kings on the floor: the points of interest of the grand board */
    var giants = 0;
    for (k = 0; k < 30 && giants < 3; k++) {
      var gi = (rnd() * NP) | 0, G0 = path_[gi], gs = rnd() < 0.5 ? -1 : 1, gl = 5000 + rnd() * 1500;
      var gx = G0.p[0] + G0.r[0] * gs * gl, gz = G0.p[2] + G0.r[2] * gs * gl;
      if (!clearOf(gx, gz, 3800)) continue;
      var okg = true;
      for (j = 0; j < boards.length; j++) { var bb = boards[j]; if (Math.abs(bb.x - gx) < BOARD_HALF + 1500 && Math.abs(bb.z - gz) < BOARD_HALF + 1500) { okg = false; break; } }
      if (!okg) continue;
      /* a giant (about 1600 units tall) must also stay clear of the scattered pieces */
      for (j = 0; j < scatterXZ.length; j++) { var sx = scatterXZ[j]; if (Math.abs(sx.x - gx) < 1000 && Math.abs(sx.z - gz) < 1000) { okg = false; break; } }
      if (!okg) continue;
      place(giants % 2 ? 'queen' : 'king', giants % 2 ? B : W, gx, G0.p[1] + FLOOR_OFF, gz, rnd() * PI * 2, 1600, false);
      giants++;
    }

    /* one InstancedMesh per (type, colour): a handful of draw calls for the whole chess set */
    Object.keys(groups).forEach(function (key) {
      var parts = key.split('|'), list = groups[key];
      var im = new T.InstancedMesh(geos[parts[0]], parts[1] === W ? ivory : ebony, list.length);
      for (var q = 0; q < list.length; q++) im.setMatrixAt(q, list[q]);
      im.instanceMatrix.needsUpdate = true;
      im.frustumCulled = false; im.castShadow = false; im.receiveShadow = false;
      add(im);
    });

    return function () {
      objs.forEach(function (o) { if (o.parent) o.parent.remove(o); });
      objs.length = 0;
      disp.forEach(function (o) { try { o.dispose(); } catch (e) {} });
      disp.length = 0;
      groups = null;
    };
  }

  (window.ThemePack = window.ThemePack || []).push({ id: 'chess', name: 'Grand Chessboard', apply: themeChess });
})();
