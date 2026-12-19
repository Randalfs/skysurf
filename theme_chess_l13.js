/* GRAND CHESSBOARD - detail layer 13: colour and cohesion pass. Wraps the base theme 'chess'.
   Adds the opposing side: five far-off onyx-and-gold courts (a polished onyx dais with a gold inlay border,
   a handful of veined onyx pieces with gold collars, bands and finials) and several huge mirror-polished
   floor slabs with gold trim. One shared palette (onyx, ivory, brass gold) so it matches the other chess layers.
   Safety: everything sits well beyond 2600 units (XZ) of EVERY path point, y is the floor level, nothing near
   the flight space. Instanced, shared geometries, about 10 draw calls, all disposed by the returned function. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'chess') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('chess l13', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var PAWN = [[0, 0], [0.42, 0], [0.45, 0.04], [0.36, 0.09], [0.24, 0.13], [0.17, 0.23], [0.15, 0.34], [0.21, 0.43], [0.31, 0.5], [0.2, 0.56], [0.14, 0.62], [0.13, 0.68], [0.17, 0.74], [0.17, 0.8], [0.1, 0.9], [0, 0.93]];
  var ROOKP = [[0, 0], [0.44, 0], [0.47, 0.05], [0.37, 0.1], [0.28, 0.17], [0.26, 0.68], [0.35, 0.75], [0.35, 0.85], [0.27, 0.85], [0.27, 0.8], [0, 0.8]];
  var KINGP = [[0, 0], [0.44, 0], [0.47, 0.05], [0.35, 0.11], [0.22, 0.2], [0.16, 0.46], [0.27, 0.6], [0.25, 0.68], [0.16, 0.72], [0.12, 0.82], [0.21, 0.9], [0.15, 0.96], [0, 1.0]];
  var BISH = [[0, 0], [0.43, 0], [0.46, 0.05], [0.34, 0.11], [0.22, 0.21], [0.16, 0.42], [0.23, 0.62], [0.27, 0.74], [0.2, 0.86], [0.1, 0.98], [0, 1.04]];
  /* ring collar: [y, radius] on each profile (in unit height) */
  var TYPES = [
    { pts: PAWN, h: 0.93, rings: [[0.12, 0.3], [0.62, 0.17]], fin: [0.97, 0.06] },
    { pts: ROOKP, h: 0.85, rings: [[0.14, 0.34], [0.72, 0.31]], fin: null },
    { pts: KINGP, h: 1.0, rings: [[0.12, 0.34], [0.7, 0.29]], fin: [1.05, 0.07] },
    { pts: BISH, h: 1.04, rings: [[0.12, 0.34], [0.66, 0.26]], fin: [1.09, 0.06] }
  ];

  function build(ctx) {
    var T = ctx.THREE || window.THREE, path = ctx.path || [], NP = path.length;
    if (!T || NP < 8 || !ctx.add) return null;
    var TAU = Math.PI * 2, FLOOR_OFF = -2300, up = new T.Vector3(0, 1, 0), rnd = ctx.rnd || Math.random, k, q;
    var PX = new Float64Array(NP), PY = new Float64Array(NP), PZ = new Float64Array(NP);
    for (i = 0; i < NP; i++) { PX[i] = path[i].p[0]; PY[i] = path[i].p[1]; PZ[i] = path[i].p[2]; }
    var objs = [], disp = [];
    function keep(o) { disp.push(o); return o; }
    function add(o) { objs.push(o); ctx.add(o); return o; }
    function clearOf(x, z, R) {
      var R2 = R * R;
      for (var s = 0; s < NP; s++) { var dx = x - PX[s], dz = z - PZ[s]; if (dx * dx + dz * dz < R2) return false; }
      return true;
    }
    function nearestY(x, z) {
      var best = 0, bd = 1e30;
      for (var s = 0; s < NP; s++) { var dx = x - PX[s], dz = z - PZ[s], d = dx * dx + dz * dz; if (d < bd) { bd = d; best = s; } }
      return PY[best];
    }
    var boards = [];
    if (ctx.scene) ctx.scene.children.forEach(function (c) {
      if (c.isMesh && c.geometry && c.geometry.type === 'BoxGeometry' && c.geometry.parameters && c.geometry.parameters.width === 5600) boards.push(c.position);
    });
    var placed = [];
    function spot(minR, maxR, R) {
      for (var tr = 0; tr < 80; tr++) {
        var pi = (rnd() * NP) | 0, a = rnd() * TAU, d = minR + rnd() * (maxR - minR);
        var x = PX[pi] + Math.cos(a) * d, z = PZ[pi] + Math.sin(a) * d, ok = clearOf(x, z, R), b;
        for (b = 0; ok && b < boards.length; b++) if (Math.abs(boards[b].x - x) < 2800 + R && Math.abs(boards[b].z - z) < 2800 + R) ok = false;
        for (b = 0; ok && b < placed.length; b++) { var dx = placed[b].x - x, dz = placed[b].z - z, rr = placed[b].r + R; if (dx * dx + dz * dz < rr * rr) ok = false; }
        if (ok) { placed.push({ x: x, z: z, r: R }); return { x: x, z: z }; }
      }
      return null;
    }
    function canvasTex(draw, w, h) {
      try {
        var c = document.createElement('canvas'); c.width = w; c.height = h;
        var g = c.getContext('2d'); if (!g) return null;
        draw(g, w, h);
        var tx = keep(new T.CanvasTexture(c)); tx.colorSpace = T.SRGBColorSpace;
        tx.wrapS = tx.wrapT = T.RepeatWrapping; return tx;
      } catch (e) { return null; }
    }
    var seed = 1301; function pr() { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }

    /* ---------- materials: onyx with gold veining, brass gold, mirror slab ---------- */
    var onyxTex = canvasTex(function (g, w, h) {
      var gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#16141a'); gr.addColorStop(0.5, '#25222a'); gr.addColorStop(1, '#131217');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      for (var n = 0; n < 60; n++) {
        var sx = pr() * w, sy = pr() * h, gold = pr() < 0.45;
        g.strokeStyle = gold ? 'rgba(214,172,86,' + (0.18 + pr() * 0.3) + ')' : 'rgba(150,150,170,0.12)';
        g.lineWidth = gold ? 0.6 + pr() * 1.8 : 1 + pr() * 3;
        g.beginPath(); g.moveTo(sx, sy);
        g.bezierCurveTo(sx + (pr() - 0.5) * 200, sy + (pr() - 0.5) * 200, sx + (pr() - 0.5) * 300, sy + (pr() - 0.5) * 300, sx + (pr() - 0.5) * 420, sy + (pr() - 0.5) * 420);
        g.stroke();
      }
      for (n = 0; n < 700; n++) { g.fillStyle = pr() < 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.12)'; g.fillRect(pr() * w, pr() * h, 1 + pr() * 2, 1 + pr() * 2); }
    }, 256, 256);
    var onyxMat = keep(new T.MeshStandardMaterial({ color: 0xffffff, map: onyxTex, roughness: 0.22, metalness: 0.15, envMapIntensity: 1.3 }));
    var daisMat = keep(new T.MeshStandardMaterial({ color: 0x2a2730, roughness: 0.1, metalness: 0.35, envMapIntensity: 1.5 }));
    var goldMat = keep(new T.MeshStandardMaterial({ color: 0xd9b25c, roughness: 0.24, metalness: 0.95, envMapIntensity: 1.6 }));
    var slabMat = keep(new T.MeshStandardMaterial({ color: 0x3a3844, roughness: 0.05, metalness: 0.92, envMapIntensity: 1.8 }));

    var up0 = new T.Vector3(1, 1, 1), tp = new T.Vector3(), ts = new T.Vector3(), tq = new T.Quaternion(), tm = new T.Matrix4();
    function mat(x, y, z, sx, sy, sz, ang) {
      tp.set(x, y, z); tq.setFromAxisAngle(up, ang || 0); ts.set(sx, sy, sz);
      return new T.Matrix4().compose(tp, tq, ts);
    }

    /* ---------- courts: pick locations, build piece lists ---------- */
    var pieceM = [[], [], [], []], ringM = [], finM = [], daisM = [], inlayM = [], slabM = [], slabInlayM = [];
    var COURTS = 5, SIDE = 2200;
    for (k = 0; k < COURTS; k++) {
      var s = spot(9000, 18000, SIDE + 2600); if (!s) continue;
      var fy = nearestY(s.x, s.z) + FLOOR_OFF, ang = rnd() * TAU, ca = Math.cos(ang), sa = Math.sin(ang);
      var half = SIDE * (0.85 + rnd() * 0.25);
      /* gold inlay slightly larger and below the dais; dais raised, bevel-like step */
      inlayM.push(mat(s.x, fy + 70, s.z, half * 2 + 160, 140, half * 2 + 160, ang));
      daisM.push(mat(s.x, fy + 150, s.z, half * 2, 160, half * 2, ang));
      var topY = fy + 230, np = 5 + ((rnd() * 3) | 0);
      for (q = 0; q < np; q++) {
        var ti = q === 0 ? 2 : (q === 1 ? 3 : ((rnd() * 4) | 0));
        var lx = (q === 0 ? 0 : (rnd() - 0.5) * half * 1.3), lz = (q === 0 ? 0 : (rnd() - 0.5) * half * 1.3);
        var S = (q === 0 ? 1900 : 900 + rnd() * 700), T0 = TYPES[ti], yaw = rnd() * TAU;
        var wx = s.x + lx * ca - lz * sa, wz = s.z + lx * sa + lz * ca;
        pieceM[ti].push(mat(wx, topY, wz, S, S, S, yaw));
        for (var r = 0; r < T0.rings.length; r++) {
          var rg = T0.rings[r]; ringM.push(mat(wx, topY + rg[0] * S, wz, rg[1] * S, rg[1] * S, rg[1] * S, 0));
        }
        if (T0.fin) finM.push(mat(wx, topY + T0.fin[0] * S, wz, T0.fin[1] * S, T0.fin[1] * S, T0.fin[1] * S, 0));
      }
    }
    /* ---------- far mirror slabs (flat, huge, with a gold edge strip) ---------- */
    for (k = 0; k < 6; k++) {
      var w = 3000 + rnd() * 3500, d = 3000 + rnd() * 3500, R = Math.sqrt(w * w + d * d) * 0.5 + 2600;
      var s2 = spot(12000, 22000, R); if (!s2) continue;
      var y2 = nearestY(s2.x, s2.z) + FLOOR_OFF, a2 = rnd() * TAU;
      slabInlayM.push(mat(s2.x, y2 + 30, s2.z, w + 120, 60, d + 120, a2));
      slabM.push(mat(s2.x, y2 + 55, s2.z, w, 60, d, a2));
    }

    function inst(geo, m, mats, cast) {
      if (!mats.length) return null;
      var im = new T.InstancedMesh(geo, m, mats.length);
      for (var z = 0; z < mats.length; z++) im.setMatrixAt(z, mats[z]);
      im.instanceMatrix.needsUpdate = true; im.frustumCulled = false; im.castShadow = false; im.receiveShadow = false;
      return add(im);
    }
    var box = keep(new T.BoxGeometry(1, 1, 1));
    inst(box, daisMat, daisM);
    inst(box, goldMat, inlayM);
    inst(box, slabMat, slabM);
    inst(box, goldMat, slabInlayM);
    for (q = 0; q < 4; q++) {
      if (!pieceM[q].length) continue;
      var geo = keep(new T.LatheGeometry(TYPES[q].pts.map(function (p) { return new T.Vector2(p[0], p[1]); }), 28));
      inst(geo, onyxMat, pieceM[q]);
    }
    var torus = keep(new T.TorusGeometry(1, 0.09, 8, 36)); torus.rotateX(Math.PI / 2);
    inst(torus, goldMat, ringM);
    var ball = keep(new T.SphereGeometry(1, 16, 12));
    inst(ball, goldMat, finM);

    return function () {
      objs.forEach(function (o) { try { if (o.parent) o.parent.remove(o); if (o.dispose) o.dispose(); } catch (e) {} });
      disp.forEach(function (o) { try { o.dispose(); } catch (e) {} });
      objs.length = 0; disp.length = 0;
    };
  }
})();
