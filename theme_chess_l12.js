/* GRAND CHESSBOARD - detail layer 12: motion in the far distance. Wraps the base theme 'chess'.
   Adds (all >= 2600 units, in practice 8000+, from every path point, checked against ALL path points):
   1) a floating hero board far away: marble tiles, gold trim, wood slab and a carved rock keel, with
      - a giant knight that hops around a closed L-pattern tour (crouch, arc, landing squash, gold square pulse),
      - a rank of pawns that promote into queens on a slow loop (pawn shrinks, queen springs up, gold ring flash);
   2) three loose clusters of ivory/ebony pieces (pawn, rook, bishop, queen) slowly orbiting, bobbing, turning.
   ~15 draw calls, instanced, no per-frame allocation, everything disposed by the returned function. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'chess') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('chess l12', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  function arc(cx, cy, r, a0, a1, n) { var o = []; for (var q = 0; q <= n; q++) { var a = a0 + (a1 - a0) * q / n; o.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } return o; }
  /* unit-height lathe profiles (height 1, tile-relative radii) */
  var PAWN = [[0, 0], [0.38, 0], [0.4, 0.05], [0.32, 0.1], [0.2, 0.2], [0.13, 0.36], [0.2, 0.42], [0.2, 0.46], [0.11, 0.5]]
    .concat(arc(0, 0.64, 0.16, -1.2, Math.PI / 2, 8).map(function (p) { return [Math.max(p[0], 0), p[1]]; }));
  var ROOK = [[0, 0], [0.4, 0], [0.43, 0.06], [0.34, 0.16], [0.26, 0.28], [0.26, 0.74], [0.36, 0.8], [0.36, 1.0], [0.27, 1.0], [0.27, 0.94], [0.1, 0.94], [0, 0.94]];
  var BISHOP = [[0, 0], [0.38, 0], [0.4, 0.05], [0.3, 0.12], [0.15, 0.28], [0.12, 0.46], [0.22, 0.52], [0.2, 0.58], [0.2, 0.66], [0.14, 0.8], [0.06, 0.92], [0.07, 0.96], [0.04, 1.0], [0, 1.0]];
  var QUEEN = [[0, 0], [0.4, 0], [0.43, 0.05], [0.32, 0.12], [0.17, 0.3], [0.13, 0.5], [0.24, 0.58], [0.2, 0.62], [0.16, 0.66], [0.3, 0.84], [0.3, 0.9], [0.17, 0.92], [0.12, 0.95], [0.1, 0.98], [0.05, 1.0], [0, 1.0]];
  var KN_BASE = [[0, 0], [0.4, 0], [0.43, 0.05], [0.34, 0.11], [0.3, 0.18], [0, 0.18]];
  var KN_HEAD = [[-0.3, 0.16], [0.3, 0.16], [0.27, 0.34], [0.2, 0.52], [0.24, 0.62], [0.46, 0.58], [0.5, 0.67], [0.48, 0.76], [0.28, 0.9], [0.14, 0.98], [0.1, 1.12], [-0.02, 1.0], [-0.14, 1.04], [-0.26, 0.82], [-0.34, 0.5]];

  function build(ctx) {
    var T = ctx.THREE || window.THREE, path = ctx.path || [], NP = path.length;
    if (!T || NP < 8 || !ctx.addAnimated) return null;
    var PI = Math.PI, TAU = PI * 2, up = new T.Vector3(0, 1, 0), rnd = ctx.rnd || Math.random, k, n;
    var PX = new Float64Array(NP), PY = new Float64Array(NP), PZ = new Float64Array(NP);
    for (i = 0; i < NP; i++) { PX[i] = path[i].p[0]; PY[i] = path[i].p[1]; PZ[i] = path[i].p[2]; }
    var objs = [], disp = [], live = true;
    function keep(o) { disp.push(o); return o; }
    function add(o) { objs.push(o); ctx.add(o); return o; }
    function clearOf(x, z, R) { var R2 = R * R; for (var s = 0; s < NP; s++) { var dx = x - PX[s], dz = z - PZ[s]; if (dx * dx + dz * dz < R2) return false; } return true; }
    function nearest(x, z) { var b = 0, bd = 1e30; for (var s = 0; s < NP; s++) { var dx = x - PX[s], dz = z - PZ[s], d = dx * dx + dz * dz; if (d < bd) { bd = d; b = s; } } return b; }
    function pickSpot(minR, maxR, R) {
      for (var tr = 0; tr < 80; tr++) {
        var pi = (rnd() * NP) | 0, a = rnd() * TAU, d = minR + rnd() * (maxR - minR), x = PX[pi] + Math.cos(a) * d, z = PZ[pi] + Math.sin(a) * d;
        if (clearOf(x, z, R)) return { x: x, z: z };
      }
      return null;
    }
    function lathe(pts, seg) { return keep(new T.LatheGeometry(pts.map(function (p) { return new T.Vector2(p[0], p[1]); }), seg || 24)); }
    function tex(draw, w, h, rep) {
      try {
        var c = document.createElement('canvas'); c.width = w; c.height = h;
        var g = c.getContext('2d'); if (!g) return null; draw(g, w, h);
        var tx = keep(new T.CanvasTexture(c)); tx.colorSpace = T.SRGBColorSpace;
        if (rep) { tx.wrapS = tx.wrapT = T.RepeatWrapping; tx.repeat.set(rep, rep); }
        return tx;
      } catch (e) { return null; }
    }
    function noise(g, w, h, n0, a) { for (var q = 0; q < n0; q++) { var v = (rnd() * 255) | 0; g.fillStyle = 'rgba(' + v + ',' + v + ',' + v + ',' + a + ')'; g.fillRect(rnd() * w, rnd() * h, 1 + rnd() * 3, 1 + rnd() * 3); } }
    var marbleTex = tex(function (g, w, h) {
      g.fillStyle = '#d9d9d9'; g.fillRect(0, 0, w, h); noise(g, w, h, 900, 0.07);
      g.lineWidth = 1; for (var v = 0; v < 7; v++) { g.strokeStyle = 'rgba(90,90,100,' + (0.1 + rnd() * 0.12) + ')'; g.beginPath(); var x = rnd() * w, y = 0; g.moveTo(x, y); for (var s = 0; s < 8; s++) { x += (rnd() - 0.5) * 40; y += h / 8; g.lineTo(x, y); } g.stroke(); }
    }, 128, 128);
    var grainTex = tex(function (g, w, h) {
      g.fillStyle = '#c8c8c8'; g.fillRect(0, 0, w, h);
      for (var y = 0; y < h; y += 2) { var v = 170 + ((Math.sin(y * 0.7) + rnd()) * 28) | 0; g.fillStyle = 'rgb(' + v + ',' + v + ',' + v + ')'; g.fillRect(0, y, w, 2); }
    }, 64, 64);
    var rockTex = tex(function (g, w, h) { g.fillStyle = '#9a9a9a'; g.fillRect(0, 0, w, h); noise(g, w, h, 1800, 0.18); }, 128, 128);

    var ivoryC = new T.Color('#f1e8d4'), ebonyC = new T.Color('#2a2522');
    /* ================= 1. hero board ================= */
    var S = 700, HB = 4 * S;
    var spot = pickSpot(11000, 17000, 6800) || pickSpot(8500, 14000, 5600);
    var board = null, boardTick = null;
    if (spot) {
      var bni = nearest(spot.x, spot.z);
      board = new T.Group();
      board.position.set(spot.x, PY[bni] - 900, spot.z); board.rotation.y = rnd() * TAU;
      var pieceMat = keep(new T.MeshStandardMaterial({ color: 0xffffff, map: grainTex, roughness: 0.38, metalness: 0.08, fog: true }));
      var goldMat = keep(new T.MeshStandardMaterial({ color: 0xd9a93c, roughness: 0.3, metalness: 0.65, emissive: 0x3a2808, fog: true }));
      var litMat = keep(new T.MeshStandardMaterial({ color: 0xf3eee4, map: marbleTex, roughness: 0.28, metalness: 0.04, fog: true }));
      var darkMat = keep(new T.MeshStandardMaterial({ color: 0x3a3a46, map: marbleTex, roughness: 0.26, metalness: 0.06, fog: true }));
      var woodMat = keep(new T.MeshStandardMaterial({ color: 0x7a4a26, map: grainTex, roughness: 0.55, metalness: 0.02, fog: true }));
      var rockMat = keep(new T.MeshStandardMaterial({ color: 0x6d6a72, map: rockTex, roughness: 0.92, metalness: 0, flatShading: true, fog: true }));
      var tileGeo = keep(new T.BoxGeometry(S, 60, S)), m4 = new T.Matrix4(), p3 = new T.Vector3(), q4 = new T.Quaternion(), s3 = new T.Vector3(1, 1, 1);
      var litIM = new T.InstancedMesh(tileGeo, litMat, 32), darkIM = new T.InstancedMesh(tileGeo, darkMat, 32), li = 0, di = 0, r, c;
      for (r = 0; r < 8; r++) for (c = 0; c < 8; c++) {
        m4.makeTranslation((c - 3.5) * S, -30, (r - 3.5) * S);
        if ((r + c) & 1) darkIM.setMatrixAt(di++, m4); else litIM.setMatrixAt(li++, m4);
      }
      board.add(litIM, darkIM); objs.push(litIM, darkIM);
      var slab = new T.Mesh(keep(new T.BoxGeometry(8 * S + 240, 300, 8 * S + 240)), woodMat); slab.position.y = -210; board.add(slab);
      var trimGeo = keep(new T.BoxGeometry(1, 90, 1)), trimIM = new T.InstancedMesh(trimGeo, goldMat, 4);
      var tcfg = [[0, -HB - 60, 8 * S + 240, 120], [0, HB + 60, 8 * S + 240, 120], [-HB - 60, 0, 120, 8 * S], [HB + 60, 0, 120, 8 * S]];
      for (k = 0; k < 4; k++) { p3.set(tcfg[k][0], -45, tcfg[k][1]); s3.set(tcfg[k][2], 1, tcfg[k][3]); m4.compose(p3, q4.identity(), s3); trimIM.setMatrixAt(k, m4); }
      s3.set(1, 1, 1); board.add(trimIM); objs.push(trimIM);
      var keelGeo = keep(new T.ConeGeometry((HB + 120) * 1.414, 2800, 4, 1)); keelGeo.rotateX(PI); keelGeo.rotateY(PI / 4); keelGeo.translate(0, -360 - 1400, 0);
      board.add(new T.Mesh(keelGeo, rockMat));
      /* pieces: pawns / queens / rings on rank 6, plus the knight */
      var pawnG = lathe(PAWN), queenG = lathe(QUEEN);
      var NPW = 8, pawnIM = new T.InstancedMesh(pawnG, pieceMat, NPW), queenIM = new T.InstancedMesh(queenG, pieceMat, NPW);
      var ringGeo = keep(new T.RingGeometry(0.34 * S, 0.46 * S, 40)); ringGeo.rotateX(-PI / 2);
      var ringMat = keep(new T.MeshBasicMaterial({ color: 0xffd36a, transparent: true, opacity: 0.8, blending: T.AdditiveBlending, depthWrite: false, fog: true }));
      var ringIM = new T.InstancedMesh(ringGeo, ringMat, NPW);
      for (k = 0; k < NPW; k++) { var cc = (k & 1) ? ebonyC : ivoryC; pawnIM.setColorAt(k, cc); queenIM.setColorAt(k, cc); }
      pawnIM.frustumCulled = queenIM.frustumCulled = ringIM.frustumCulled = false;
      board.add(pawnIM, queenIM, ringIM); objs.push(pawnIM, queenIM, ringIM);
      var promoPh = []; for (k = 0; k < NPW; k++) promoPh.push((k * 0.137 + rnd() * 0.03) % 1);
      var PH = 0.95 * S, QH = 1.55 * S;
      function ease(x) { return x * x * (3 - 2 * x); }
      /* knight */
      var knG = new T.Group(), kbG = lathe(KN_BASE, 20);
      var shape = new T.Shape(); KN_HEAD.forEach(function (p, ix) { if (ix) shape.lineTo(p[0], p[1]); else shape.moveTo(p[0], p[1]); });
      var khG = keep(new T.ExtrudeGeometry(shape, { depth: 0.34, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 3, curveSegments: 6 })); khG.translate(0, 0, -0.17);
      var knMat = keep(new T.MeshStandardMaterial({ color: 0x2a2522, map: grainTex, roughness: 0.3, metalness: 0.15, fog: true }));
      var knGold = keep(new T.MeshStandardMaterial({ color: 0xd9a93c, roughness: 0.3, metalness: 0.65, emissive: 0x3a2808, fog: true }));
      var knBase = new T.Mesh(kbG, knMat), knHead = new T.Mesh(khG, knMat);
      var knSash = new T.Mesh(keep(new T.TorusGeometry(0.33, 0.035, 8, 28)), knGold); knSash.rotation.x = PI / 2; knSash.position.y = 0.19;
      knG.add(knBase, knHead, knSash); board.add(knG); objs.push(knG);
      var hlGeo = keep(new T.PlaneGeometry(S * 0.94, S * 0.94)); hlGeo.rotateX(-PI / 2);
      var hlMat = keep(new T.MeshBasicMaterial({ color: 0xffd36a, transparent: true, opacity: 0.0, blending: T.AdditiveBlending, depthWrite: false, fog: true }));
      var hl = new T.Mesh(hlGeo, hlMat); hl.position.y = 4; board.add(hl); objs.push(hl);
      var TOUR = [[1, 1], [3, 2], [5, 1], [6, 3], [4, 4], [2, 3]], NT = TOUR.length, HOP = 1.8, PAU = 1.0, CYC = HOP + PAU, KS = 1.2 * S, yaw = 0, lastT = 0;
      function sq(rc, a) { return (rc[a] - 3.5) * S; }
      boardTick = function (t) {
        if (!live) return;
        var dt = Math.min(0.1, Math.max(0, t - lastT)); lastT = t;
        /* pawns / queens */
        for (var j = 0; j < NPW; j++) {
          var u = (t / 16 + promoPh[j]) % 1, ps = 1, qs = 0, rg = 0;
          if (u < 0.3) { ps = 1; } else if (u < 0.4) { var a1 = ease((u - 0.3) / 0.1); ps = 1 - a1; qs = a1 + Math.sin(a1 * PI) * 0.12; rg = Math.sin(a1 * PI); }
          else if (u < 0.78) { qs = 1 + 0.015 * Math.sin(t * 1.4 + j); ps = 0; }
          else if (u < 0.88) { var a2 = ease((u - 0.78) / 0.1); qs = 1 - a2; ps = a2; }
          p3.set((j - 3.5) * S, 0, 2.5 * S);
          var yw = t * 0.25 + j; q4.setFromAxisAngle(up, yw);
          s3.set(S * Math.max(ps, 0.001), PH * Math.max(ps, 0.001), S * Math.max(ps, 0.001)); m4.compose(p3, q4, s3); pawnIM.setMatrixAt(j, m4);
          var qq = Math.max(qs, 0.001); s3.set(S * qq, QH * qq, S * qq); m4.compose(p3, q4, s3); queenIM.setMatrixAt(j, m4);
          var rs = 0.2 + rg * 1.6 + (u >= 0.3 && u < 0.4 ? 0 : 0); s3.set(rs, 1, rs); p3.y = 8; m4.compose(p3, q4.identity(), s3); ringIM.setMatrixAt(j, m4);
          if (rg < 0.01) { s3.set(0.0001, 1, 0.0001); m4.compose(p3, q4, s3); ringIM.setMatrixAt(j, m4); }
        }
        pawnIM.instanceMatrix.needsUpdate = queenIM.instanceMatrix.needsUpdate = ringIM.instanceMatrix.needsUpdate = true;
        /* knight tour */
        var tt = t % (CYC * NT), seg = Math.floor(tt / CYC), lt = tt - seg * CYC, A = TOUR[seg], B = TOUR[(seg + 1) % NT];
        var dx = sq(B, 0) - sq(A, 0), dz = sq(B, 1) - sq(A, 1), hu = Math.min(1, lt / HOP), e = ease(hu), air = lt < HOP;
        var ty = -Math.atan2(dz, dx), dy = ty - yaw; dy -= TAU * Math.round(dy / TAU); yaw += dy * Math.min(1, dt * 3);
        var hy = air ? Math.sin(hu * PI) * 1.4 * S : 0, sy = 1;
        if (air) { if (hu < 0.12) sy = 1 - 0.14 * (hu / 0.12); else if (hu > 0.9) sy = 1 - 0.12 * ((hu - 0.9) / 0.1); }
        else { sy = 1 - 0.12 * Math.max(0, 1 - (lt - HOP) / 0.35); }
        knG.position.set(sq(A, 0) + dx * e, hy, sq(A, 1) + dz * e); knG.rotation.y = yaw;
        knG.scale.set(KS * (2 - sy), KS * sy, KS * (2 - sy)); knG.scale.x = knG.scale.z = KS * (1 + (1 - sy) * 0.7);
        hl.position.x = sq(B, 0); hl.position.z = sq(B, 1);
        hlMat.opacity = air ? 0.15 + 0.15 * Math.sin(hu * PI) : 0.45 * Math.max(0, 1 - (lt - HOP) / 0.8);
      };
      boardTick(0);
      add(board);
      ctx.addAnimated(boardTick);
    }

    /* ================= 2. floating piece clusters ================= */
    var types = [{ g: lathe(PAWN, 20), h: 0.95 }, { g: lathe(ROOK, 20), h: 1.1 }, { g: lathe(BISHOP, 20), h: 1.3 }, { g: lathe(QUEEN, 20), h: 1.5 }];
    var fl = [], byT = [[], [], [], []];
    for (k = 0; k < 3; k++) {
      var cs = pickSpot(8000, 15000, 4600); if (!cs) continue;
      var cy = PY[nearest(cs.x, cs.z)] + (rnd() - 0.3) * 1800, cn = 6 + ((rnd() * 3) | 0);
      for (n = 0; n < cn; n++) {
        var ty2 = (rnd() * 4) | 0, o = { cx: cs.x, cy: cy + (rnd() - 0.5) * 900, cz: cs.z, R: 500 + rnd() * 1300, a0: rnd() * TAU, w: (0.03 + rnd() * 0.04) * (rnd() < 0.5 ? -1 : 1),
          ph: rnd() * TAU, sc: 600 + rnd() * 500, sp: (0.15 + rnd() * 0.3) * (rnd() < 0.5 ? -1 : 1), tl: 0.15 + rnd() * 0.4, t: ty2, idx: byT[ty2].length };
        byT[ty2].push(o); fl.push(o);
      }
    }
    var flIMs = [], flMat = keep(new T.MeshStandardMaterial({ color: 0xffffff, map: grainTex, roughness: 0.36, metalness: 0.1, fog: true }));
    var col = new T.Color();
    for (k = 0; k < 4; k++) {
      if (!byT[k].length) { flIMs.push(null); continue; }
      var im = new T.InstancedMesh(types[k].g, flMat, byT[k].length);
      byT[k].forEach(function (o, ix) { im.setColorAt(ix, col.copy(rnd() < 0.5 ? ivoryC : ebonyC)); });
      im.frustumCulled = false; add(im); flIMs.push(im);
    }
    if (fl.length) {
      var fp = new T.Vector3(), fq = new T.Quaternion(), fs = new T.Vector3(), fm = new T.Matrix4(), fe = new T.Euler();
      var flTick = function (t) {
        if (!live) return;
        for (var q = 0; q < fl.length; q++) {
          var o = fl[q], a = o.a0 + o.w * t, hh = o.sc * types[o.t].h;
          fp.set(o.cx + Math.cos(a) * o.R, o.cy + Math.sin(t * 0.35 + o.ph) * 120, o.cz + Math.sin(a) * o.R);
          fe.set(Math.sin(t * 0.22 + o.ph) * o.tl, t * o.sp + o.ph, Math.cos(t * 0.19 + o.ph) * o.tl * 0.7);
          fq.setFromEuler(fe); fs.set(o.sc, hh, o.sc); fm.compose(fp, fq, fs);
          flIMs[o.t].setMatrixAt(o.idx, fm);
        }
        for (var z = 0; z < 4; z++) if (flIMs[z]) flIMs[z].instanceMatrix.needsUpdate = true;
      };
      flTick(0); ctx.addAnimated(flTick);
    }

    return function () {
      live = false;
      if (board && board.parent) board.parent.remove(board);
      objs.forEach(function (o) { if (o.parent) o.parent.remove(o); if (o.isInstancedMesh && typeof o.dispose === 'function') { try { o.dispose(); } catch (e) {} } });
      objs.length = 0;
      disp.forEach(function (o) { try { o.dispose(); } catch (e) {} });
      disp.length = 0;
    };
  }
})();
