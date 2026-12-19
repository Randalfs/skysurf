/* GRAND CHESSBOARD - detail layer 3: atmosphere, light and motion. Wraps the base theme 'chess'
   (load after theme_chess.js). Adds: distant horizon silhouettes of giant rooks and spires (fog-hazed for
   aerial perspective), two bird flocks orbiting far from the course, five soft light shafts that lean and
   sway slowly, and one Points system of sun sparkles that drift. No shadows, no rain, no darkening.
   Placement rule: every object sits at least 2800 units (XZ) from every track point, and y is taken
   relative to the nearest path point. Everything is instanced or single-draw, no per-frame allocation,
   and everything is disposed by the function the wrapper returns. About 5 extra draw calls. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'chess') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('chess l3', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var ROOK = [[0, 0], [0.9, 0], [1.0, 0.15], [0.8, 0.35], [0.62, 0.6], [0.62, 1.85], [0.82, 1.98], [0.82, 2.2], [0.5, 2.2], [0.5, 2.12], [0, 2.12]];
  var SPIRE = [[0, 0], [0.7, 0], [0.75, 0.2], [0.45, 0.5], [0.3, 1.2], [0.22, 2.4], [0.12, 3.4], [0, 3.9]];
  var ROOK_H = 2.2, SPIRE_H = 3.9;

  function build(ctx) {
    var T = ctx.THREE || window.THREE, path = ctx.path || [], NP = path.length;
    if (!T || NP < 8 || !ctx.addAnimated) return null;
    var PI = Math.PI, TAU = PI * 2, FLOOR_OFF = -2300, up = new T.Vector3(0, 1, 0);
    var rnd = ctx.rnd || Math.random, k;
    var PX = new Float64Array(NP), PY = new Float64Array(NP), PZ = new Float64Array(NP);
    for (i = 0; i < NP; i++) { PX[i] = path[i].p[0]; PY[i] = path[i].p[1]; PZ[i] = path[i].p[2]; }
    var objs = [], disp = [], live = true;
    function keep(o) { disp.push(o); return o; }
    function add(o) { objs.push(o); ctx.add(o); return o; }

    /* track clearance and nearest-point helpers */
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
    /* base-theme boards (BoxGeometry, width 5600) and layer-1 landmarks (tagged chessL1) already sit in the scene */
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
        var dx = lmSpheres[q].x - x, dz = lmSpheres[q].z - z, rr2 = lmSpheres[q].r + pad;
        if (dx * dx + dz * dz < rr2 * rr2) return true;
      }
      return false;
    }
    function pickSpot(minR, maxR, R) {
      for (var tr = 0; tr < 60; tr++) {
        var pi = (rnd() * NP) | 0, a = rnd() * TAU, d = minR + rnd() * (maxR - minR);
        var x = PX[pi] + Math.cos(a) * d, z = PZ[pi] + Math.sin(a) * d;
        if (clearOf(x, z, R) && !blocked(x, z, R)) return { x: x, z: z };
      }
      return null;
    }
    function lathe(pts) { return new T.LatheGeometry(pts.map(function (p) { return new T.Vector2(p[0], p[1]); }), 16); }
    function canvasTex(draw, w, h) {
      try {
        var c = document.createElement('canvas'); c.width = w; c.height = h;
        var g = c.getContext('2d'); if (!g) return null;
        draw(g, w, h);
        var tx = keep(new T.CanvasTexture(c)); tx.colorSpace = T.SRGBColorSpace; return tx;
      } catch (e) { return null; }
    }

    /* ---------- soft sun sparkle sprite and light-shaft gradient (both drawn once) ---------- */
    var sparkTex = canvasTex(function (g, w, h) {
      var gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
      gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,250,235,0.7)'); gr.addColorStop(1, 'rgba(255,240,200,0)');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
    }, 64, 64);
    var shaftTex = canvasTex(function (g, w, h) {
      var im = g.createImageData(w, h), d = im.data;
      for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
        var u = Math.max(0, 1 - Math.abs(x / (w - 1) - 0.5) * 2), v = Math.sin(PI * y / (h - 1));
        var f = Math.pow(u, 2.2) * Math.pow(Math.max(v, 0), 0.7), o = (y * w + x) * 4;
        d[o] = 255 * f; d[o + 1] = 236 * f; d[o + 2] = 190 * f; d[o + 3] = 255;
      }
      g.putImageData(im, 0, 0);
    }, 64, 256);

    /* ---------- 1. distant horizon silhouettes: fog does the aerial perspective ---------- */
    var rookGeo = keep(lathe(ROOK)), spireGeo = keep(lathe(SPIRE));
    var silMat = keep(new T.MeshBasicMaterial({ color: 0xffffff, fog: true }));
    var rookM = [], spireM = [], rookC = [], spireC = [], SIL_COLS = ['#8fa3bd', '#9aa0aa', '#a89a7e', '#7f93ad'];   /* darker than the fog so the silhouettes still read after fog */
    var tmpP = new T.Vector3(), tmpS = new T.Vector3(), tmpQ = new T.Quaternion(), tmpM = new T.Matrix4();
    function silhouette(list, cols, geoH, H, W, s, ni) {
      tmpP.set(s.x, PY[ni] + FLOOR_OFF, s.z);
      tmpQ.setFromAxisAngle(up, rnd() * TAU);
      tmpS.set(W, H / geoH, W);
      list.push(tmpM.clone().compose(tmpP, tmpQ, tmpS));
      cols.push(SIL_COLS[(rnd() * SIL_COLS.length) | 0]);
    }
    for (k = 0; k < 44; k++) {
      var s1 = pickSpot(9000, 16000, 3000); if (!s1) continue;
      silhouette(rookM, rookC, ROOK_H, 1500 + rnd() * 2000, 520 + rnd() * 380, s1, nearest(s1.x, s1.z));
    }
    for (k = 0; k < 22; k++) {
      var s2 = pickSpot(9000, 16000, 3000); if (!s2) continue;
      silhouette(spireM, spireC, SPIRE_H, 2000 + rnd() * 1800, 380 + rnd() * 240, s2, nearest(s2.x, s2.z));
    }
    function instanced(geo, mat, mats, cols) {
      var im = new T.InstancedMesh(geo, mat, mats.length), col = new T.Color();
      for (var q2 = 0; q2 < mats.length; q2++) { im.setMatrixAt(q2, mats[q2]); col.set(cols[q2]); im.setColorAt(q2, col); }
      im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.frustumCulled = false; im.castShadow = false; im.receiveShadow = false;
      return add(im);
    }
    if (rookM.length) instanced(rookGeo, silMat, rookM, rookC);
    if (spireM.length) instanced(spireGeo, silMat, spireM, spireC);

    /* ---------- 2. two bird flocks orbiting far from the course (gulls over the marble) ---------- */
    var birdGeo = keep(new T.BufferGeometry());
    birdGeo.setAttribute('position', new T.Float32BufferAttribute([
      0, 0, 1.4, -1.6, 0, -0.8, 0, 0, -0.3,
      0, 0, 1.4, 0, 0, -0.3, 1.6, 0, -0.8
    ], 3));
    birdGeo.computeVertexNormals();
    var birdMat = keep(new T.MeshBasicMaterial({ color: 0x3b3834, side: T.DoubleSide }));
    var birds = [], FLOCKS = 2, PER = 8;
    for (k = 0; k < FLOCKS; k++) {
      var fc = pickSpot(4500, 7000, 4500); if (!fc) continue;
      var fni = nearest(fc.x, fc.z), fcy = PY[fni] + 300 + rnd() * 900, fR = 700 + rnd() * 600, fW = 0.12 + rnd() * 0.06;
      for (var b = 0; b < PER; b++) {
        birds.push({ cx: fc.x, cy: fcy, cz: fc.z, R: fR + (rnd() - 0.5) * 220, a0: rnd() * TAU, w: fW, ph: rnd() * TAU, s: 24 + rnd() * 10 });
      }
    }
    var NB = birds.length, birdIM = null;
    if (NB) {
      birdIM = add(new T.InstancedMesh(birdGeo, birdMat, NB));
      birdIM.frustumCulled = false; birdIM.castShadow = false; birdIM.receiveShadow = false;
      var bp = new T.Vector3(), bq = new T.Quaternion(), bs = new T.Vector3(), bm = new T.Matrix4();
      var birdsSet = function (t) {
        if (!live) return;
        for (var n = 0; n < NB; n++) {
          var bb = birds[n], a = bb.a0 + bb.w * t;
          bp.set(bb.cx + Math.cos(a) * bb.R, bb.cy + Math.sin(t * 0.9 + bb.ph) * 40, bb.cz + Math.sin(a) * bb.R);
          bq.setFromAxisAngle(up, bb.w > 0 ? -a : PI - a);            /* nose follows the tangent of the orbit */
          bs.set(bb.s, bb.s * (1 + 0.18 * Math.sin(t * 9 + bb.ph * 3)), bb.s);   /* flap as a slight squash */
          bm.compose(bp, bq, bs);
          birdIM.setMatrixAt(n, bm);
        }
        birdIM.instanceMatrix.needsUpdate = true;
      };
      birdsSet(0);
      ctx.addAnimated(birdsSet);
    }

    /* ---------- 3. soft light shafts: tall additive planes leaning and swaying slowly ---------- */
    var shaftGeo = keep(new T.PlaneGeometry(900, 4200));
    var shaftMat = keep(new T.MeshBasicMaterial({ map: shaftTex, color: 0xffffff, transparent: true, opacity: 0.32, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: true }));
    var shafts = [];
    for (k = 0; k < 5; k++) {
      var sh = pickSpot(3600, 6000, 3200); if (!sh) continue;
      var shi = nearest(sh.x, sh.z);
      shafts.push({ x: sh.x, y: PY[shi] + 500, z: sh.z, yaw: rnd() * TAU, ph: rnd() * TAU, sc: 0.8 + rnd() * 0.5 });
    }
    var NSH = shafts.length, shaftIM = null;
    if (NSH) {
      shaftIM = add(new T.InstancedMesh(shaftGeo, shaftMat, NSH));
      shaftIM.frustumCulled = false; shaftIM.castShadow = false; shaftIM.receiveShadow = false;
      var sp = new T.Vector3(), sq2 = new T.Quaternion(), ss = new T.Vector3(), sm = new T.Matrix4(), eu = new T.Euler();
      var shaftsSet = function (t) {
        if (!live) return;
        for (var n = 0; n < NSH; n++) {
          var sb = shafts[n];
          sp.set(sb.x, sb.y, sb.z);
          eu.set(0.18, sb.yaw + 0.05 * Math.sin(t * 0.2 + sb.ph), 0);
          sq2.setFromEuler(eu);
          ss.set(sb.sc * (1 + 0.06 * Math.sin(t * 0.4 + sb.ph)), 1, 1);
          sm.compose(sp, sq2, ss);
          shaftIM.setMatrixAt(n, sm);
        }
        shaftIM.instanceMatrix.needsUpdate = true;
      };
      shaftsSet(0);
      ctx.addAnimated(shaftsSet);
    }

    /* ---------- 4. one Points system: sun sparkles and floating dust drifting in the light ---------- */
    var NS = 200, sPos = new Float32Array(NS * 3), sBase = new Float32Array(NS * 3), sPh = new Float32Array(NS * 2);
    var CL = 6, cl = [];
    for (k = 0; k < CL; k++) { var c0 = pickSpot(3600, 9000, 3600); if (c0) cl.push({ x: c0.x, y: PY[nearest(c0.x, c0.z)] + 400, z: c0.z }); }
    var made = 0;
    for (k = 0; k < NS * 6 && made < NS && cl.length; k++) {
      var cc = cl[(rnd() * cl.length) | 0], rr = rnd() * 900, aa = rnd() * TAU;
      var px = cc.x + Math.cos(aa) * rr, pz = cc.z + Math.sin(aa) * rr, py = cc.y + (rnd() - 0.5) * 1600;
      if (!clearOf(px, pz, 3000)) continue;
      sBase[made * 3] = px; sBase[made * 3 + 1] = py; sBase[made * 3 + 2] = pz;
      sPh[made * 2] = rnd() * TAU; sPh[made * 2 + 1] = rnd() * TAU;
      made++;
    }
    for (k = made; k < NS; k++) { sBase[k * 3] = 0; sBase[k * 3 + 1] = -1e6; sBase[k * 3 + 2] = 0; }   /* unused slots parked far away */
    sPos.set(sBase);
    if (made) {
      var sGeo = keep(new T.BufferGeometry());
      sGeo.setAttribute('position', new T.BufferAttribute(sPos, 3));
      var sMat = keep(new T.PointsMaterial({ map: sparkTex, color: 0xfff3d6, size: 90, sizeAttenuation: true, transparent: true, opacity: 0.85, depthWrite: false, blending: T.AdditiveBlending }));
      var pts = new T.Points(sGeo, sMat); pts.frustumCulled = false;
      add(pts);
      ctx.addAnimated(function (t) {
        if (!live) return;
        for (var n = 0; n < made; n++) {
          var o = n * 3, ph = sPh[n * 2];
          sPos[o] = sBase[o] + Math.sin(t * 0.35 + ph) * 160;
          sPos[o + 1] = sBase[o + 1] + Math.sin(t * 0.5 + ph * 1.7) * 110;
          sPos[o + 2] = sBase[o + 2] + Math.cos(t * 0.3 + ph) * 160;
        }
        sGeo.attributes.position.needsUpdate = true;
      });
    }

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
