/* GRAND CHESSBOARD - detail layer 11: handcrafted details pass. Wraps the 'chess' theme (load after theme_chess.js).
   Adds: knight-move chains of floating marble stepping stones (ivory/ebony alternate, gold banding, glowing gold
   motes tracing each L-shaped hop), heraldic banners with gold chess glyphs on damask cloth, gilded candelabras,
   grand tiered chandeliers hanging from nothing on long chains (flickering candles, crystal drops) and ornate
   floating gold picture frames with painted canvases. Everything is instanced or merged (about 20 draw calls).
   Track safety: every object sits at least 3000 units (XZ, plus its own radius) from EVERY path point. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'chess') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('chess l11', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  function build(ctx) {
    var T = ctx.THREE || window.THREE, path = ctx.path || [], NP = path.length;
    if (!T || NP < 8 || !ctx.addAnimated) return null;
    var PI = Math.PI, TAU = PI * 2, up = new T.Vector3(0, 1, 0), rnd = ctx.rnd || Math.random, k, n;
    var PX = new Float64Array(NP), PY = new Float64Array(NP), PZ = new Float64Array(NP);
    for (i = 0; i < NP; i++) { PX[i] = path[i].p[0]; PY[i] = path[i].p[1]; PZ[i] = path[i].p[2]; }
    var objs = [], disp = [], tmpG = [], live = true;
    function keep(o) { disp.push(o); return o; }
    function tg(g) { tmpG.push(g); return g; }
    function add(o) { objs.push(o); ctx.add(o); return o; }

    /* ---------- track clearance (against ALL path points) and placement ---------- */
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
    var placed = [];
    function free(x, z, rad, sep) {
      for (var q = 0; q < placed.length; q++) {
        var dx = placed[q].x - x, dz = placed[q].z - z, rr = placed[q].r + rad + sep;
        if (dx * dx + dz * dz < rr * rr) return false;
      }
      return true;
    }
    function place(minR, maxR, rad, sep) {
      for (var tr = 0; tr < 90; tr++) {
        var pi = (rnd() * NP) | 0, a = rnd() * TAU, d = minR + rnd() * (maxR - minR);
        var x = PX[pi] + Math.cos(a) * d, z = PZ[pi] + Math.sin(a) * d;
        if (!clearOf(x, z, 3000 + rad) || blocked(x, z, rad) || !free(x, z, rad, sep)) continue;
        placed.push({ x: x, z: z, r: rad });
        return { x: x, z: z };
      }
      return null;
    }
    function faceYaw(x, z) { var ni = nearest(x, z); return Math.atan2(PX[ni] - x, PZ[ni] - z); }

    /* ---------- small geometry toolkit ---------- */
    var _q = new T.Quaternion(), _e = new T.Euler();
    function mat4(x, y, z, rx, ry, rz, sx, sy, sz) {
      _e.set(rx || 0, ry || 0, rz || 0); _q.setFromEuler(_e);
      if (sx === undefined) { sx = 1; } if (sy === undefined) sy = sx; if (sz === undefined) sz = sx;
      return new T.Matrix4().compose(new T.Vector3(x, y, z), _q.clone(), new T.Vector3(sx, sy, sz));
    }
    function merge(parts) {
      var pos = [], nor = [], uv = [], p, g, ar, q;
      for (p = 0; p < parts.length; p++) {
        g = parts[p][0].index ? parts[p][0].toNonIndexed() : parts[p][0].clone();
        g.applyMatrix4(parts[p][1]);
        ar = g.attributes.position.array; for (q = 0; q < ar.length; q++) pos.push(ar[q]);
        ar = g.attributes.normal.array; for (q = 0; q < ar.length; q++) nor.push(ar[q]);
        if (g.attributes.uv) { ar = g.attributes.uv.array; for (q = 0; q < ar.length; q++) uv.push(ar[q]); }
        else for (q = 0; q < g.attributes.position.count * 2; q++) uv.push(0);
        g.dispose();
      }
      var out = new T.BufferGeometry();
      out.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      out.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
      out.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
      return keep(out);
    }
    function lathe(pts, seg) { return tg(new T.LatheGeometry(pts.map(function (p) { return new T.Vector2(p[0], p[1]); }), seg || 18)); }
    var UNITCYL = tg(new T.CylinderGeometry(1, 1, 1, 8, 1));
    function rod(a, b, r) {
      var dir = new T.Vector3().subVectors(b, a), len = dir.length(), mid = new T.Vector3().addVectors(a, b).multiplyScalar(0.5);
      var qq = new T.Quaternion().setFromUnitVectors(up, dir.normalize());
      return [UNITCYL, new T.Matrix4().compose(mid, qq, new T.Vector3(r, len, r))];
    }
    function V(x, y, z) { return new T.Vector3(x, y, z); }
    var LINK = tg(new T.TorusGeometry(0.5, 0.1, 6, 12));
    function chainLinks(parts, x, y0, cnt, sp) {
      for (var c = 0; c < cnt; c++) parts.push([LINK, mat4(x, y0 + c * sp, 0, 0, (c % 2) ? PI / 2 : 0, 0, 0.72, 1.35, 0.72)]);
    }
    var CUP = lathe([[0, 0], [0.35, 0.05], [0.95, 0.85], [0.82, 1.0], [0.5, 0.62], [0, 0.55]], 14);
    function canvasTex(draw, w, h, repeat) {
      try {
        var c = document.createElement('canvas'); c.width = w; c.height = h;
        var g = c.getContext('2d'); if (!g) return null;
        draw(g, w, h);
        var tx = keep(new T.CanvasTexture(c)); tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = 4;
        return tx;
      } catch (e) { return null; }
    }
    function inst(geo, mat, count) {
      var im = new T.InstancedMesh(geo, mat, Math.max(1, count));
      im.frustumCulled = false; im.castShadow = false; im.receiveShadow = false;
      return add(im);
    }
    var GLYPHFONT = '"Apple Symbols","Segoe UI Symbol","Noto Sans Symbols 2","DejaVu Sans","Arial Unicode MS",serif';

    /* ---------- materials ---------- */
    var gold = keep(new T.MeshStandardMaterial({ color: 0xdcae34, metalness: 0.88, roughness: 0.27, emissive: 0x2e1c03, envMapIntensity: 1.6 }));
    var candleMat = keep(new T.MeshStandardMaterial({ color: 0xf7f0da, roughness: 0.5, emissive: 0x3d3524 }));
    var flameMat = keep(new T.MeshBasicMaterial({ color: 0xffc766, transparent: true, opacity: 0.95, blending: T.AdditiveBlending, depthWrite: false }));
    var crystalMat = keep(new T.MeshStandardMaterial({ color: 0xe2f1ff, roughness: 0.05, metalness: 0.25, emissive: 0x6f8fb0, emissiveIntensity: 0.4, transparent: true, opacity: 0.82, envMapIntensity: 2.2 }));
    var woodMat = keep(new T.MeshStandardMaterial({ color: 0x2b1d14, roughness: 0.6, side: T.DoubleSide }));

    /* shared flame + candle geometry */
    var flameGeo = keep(new T.LatheGeometry([[0, 0], [0.34, 0.28], [0.4, 0.8], [0.24, 1.5], [0, 2.3]].map(function (p) { return new T.Vector2(p[0], p[1]); }), 8));
    var candleGeo = keep(new T.CylinderGeometry(0.35, 0.37, 1, 10));
    var candleMats = [], flames = [];   /* flames: {p: Vector3, s, ph} */
    function addCandle(parent, S, lx, ly, lz, h, thick, fs) {
      candleMats.push(parent.clone().multiply(mat4(lx, ly + h / 2, lz, 0, 0, 0, thick, h, thick)));
      flames.push({ p: V(lx, ly + h + 0.04, lz).applyMatrix4(parent), s: fs * S, ph: rnd() * TAU });
    }

    /* ======================================================================
       1. KNIGHT-MOVE STEPPING STONES
       ====================================================================== */
    function marbleTex(light) {
      return canvasTex(function (g, w, h) {
        g.fillStyle = light ? '#efe8d6' : '#24211e'; g.fillRect(0, 0, w, h);
        var q, a;
        for (q = 0; q < 900; q++) { a = Math.random(); g.fillStyle = light ? 'rgba(120,105,80,' + (a * 0.05) + ')' : 'rgba(255,240,210,' + (a * 0.035) + ')'; g.fillRect(Math.random() * w, Math.random() * h, 1 + Math.random() * 2, 1 + Math.random() * 2); }
        for (q = 0; q < 9; q++) {
          g.strokeStyle = light ? 'rgba(110,100,92,' + (0.12 + Math.random() * 0.14) + ')' : 'rgba(205,170,90,' + (0.12 + Math.random() * 0.16) + ')';
          g.lineWidth = 0.6 + Math.random() * 1.6; g.beginPath();
          var x = Math.random() * w, y = Math.random() * h; g.moveTo(x, y);
          for (var s = 0; s < 5; s++) { var nx = x + (Math.random() - 0.5) * 120, ny = y + (Math.random() - 0.5) * 120; g.quadraticCurveTo(x + (Math.random() - 0.5) * 70, y + (Math.random() - 0.5) * 70, nx, ny); x = nx; y = ny; }
          g.stroke();
        }
        g.lineWidth = 5; g.strokeStyle = 'rgba(214,170,60,0.95)'; g.strokeRect(14, 14, w - 28, h - 28);
        g.lineWidth = 1.5; g.strokeRect(24, 24, w - 48, h - 48);
        g.fillStyle = 'rgba(214,170,60,0.95)';
        [[14, 14], [w - 14, 14], [14, h - 14], [w - 14, h - 14]].forEach(function (c) { g.beginPath(); g.arc(c[0], c[1], 7, 0, TAU); g.fill(); });
      }, 256, 256);
    }
    var slabGeo = keep(new T.BoxGeometry(0.9, 0.22, 0.9));
    var bandGeo = keep(new T.BoxGeometry(0.94, 0.05, 0.94));
    var underGeo = keep(new T.CylinderGeometry(0.4, 0.12, 0.55, 4)); underGeo.rotateY(PI / 4); underGeo.translate(0, -0.11 - 0.275, 0);
    var ivMat = keep(new T.MeshPhysicalMaterial({ color: 0xffffff, map: marbleTex(true), roughness: 0.22, clearcoat: 0.5, clearcoatRoughness: 0.1, envMapIntensity: 1.1 }));
    var ebMat = keep(new T.MeshPhysicalMaterial({ color: 0xffffff, map: marbleTex(false), roughness: 0.2, clearcoat: 0.7, clearcoatRoughness: 0.08, envMapIntensity: 1.1 }));
    var underMat = keep(new T.MeshStandardMaterial({ color: 0x38302a, roughness: 0.55 }));
    var CELL = 760, SLAB = 700;
    var stones = [], motes = [];
    var tries, chains = 0;
    var KMOVES = [[2, 1], [2, -1], [1, 2], [1, -2]];
    for (tries = 0; tries < 70 && chains < 7; tries++) {
      var c0 = place(3800, 11000, 600, 300); if (!c0) continue;
      placed.pop();
      var hd = rnd() * TAU, ch = Math.cos(hd), sh = Math.sin(hd), cnt = 6 + ((rnd() * 2) | 0);
      var gi = 0, gj = 0, sgn = rnd() < 0.5 ? 1 : -1, pts = [], ok = true, yb = PY[nearest(c0.x, c0.z)] + (rnd() - 0.4) * 1100, tmp = [];
      for (k = 0; k < cnt; k++) {
        var wx = c0.x + (ch * gi * CELL - sh * gj * CELL), wz = c0.z + (sh * gi * CELL + ch * gj * CELL);
        if (!clearOf(wx, wz, 3000 + 520) || blocked(wx, wz, 520) || !free(wx, wz, 520, 100)) { ok = false; break; }
        tmp.push({ x: wx, z: wz, gi: gi, gj: gj });
        var mv = KMOVES[(rnd() * 4) | 0]; if (rnd() < 0.7) sgn = -sgn;
        gi += mv[0]; gj += mv[1] * sgn;
      }
      if (!ok) continue;
      chains++;
      tmp.forEach(function (s, idx) {
        placed.push({ x: s.x, z: s.z, r: 520 });
        s.y = yb + idx * 35 + Math.sin(idx * 1.7) * 90; s.yaw = hd; s.par = idx % 2; s.ph = rnd() * TAU; s.amp = 26 + rnd() * 26;
        stones.push(s);
        if (idx > 0) {
          var a0 = tmp[idx - 1], mi, long1 = Math.abs(s.gi - a0.gi) >= Math.abs(s.gj - a0.gj);
          /* the L: long leg first, then the short leg; glowing motes trace it */
          var corner = long1 ? [s.gi, a0.gj] : [a0.gi, s.gj];
          var legs = [[a0.gi, a0.gj, corner[0], corner[1]], [corner[0], corner[1], s.gi, s.gj]];
          legs.forEach(function (lg, li) {
            var nm = li === 0 ? 3 : 2;
            for (mi = 1; mi <= nm; mi++) {
              var f = mi / (nm + 1) * 0.86 + 0.07, ii = lg[0] + (lg[2] - lg[0]) * f, jj = lg[1] + (lg[3] - lg[1]) * f;
              motes.push({ x: c0.x + ch * ii * CELL - sh * jj * CELL, z: c0.z + sh * ii * CELL + ch * jj * CELL, y: (a0.y + s.y) / 2 + 160, ph: rnd() * TAU });
            }
          });
        }
      });
    }
    var stIvory = [], stEbony = [];
    stones.forEach(function (s) { (s.par ? stEbony : stIvory).push(s); });
    var imIv = stIvory.length ? inst(slabGeo, ivMat, stIvory.length) : null;
    var imEb = stEbony.length ? inst(slabGeo, ebMat, stEbony.length) : null;
    var imBand = stones.length ? inst(bandGeo, gold, stones.length) : null;
    var imUnder = stones.length ? inst(underGeo, underMat, stones.length) : null;
    var moteGeo = keep(new T.SphereGeometry(1, 8, 6));
    var moteMat = keep(new T.MeshBasicMaterial({ color: 0xffd36b, transparent: true, opacity: 0.9, blending: T.AdditiveBlending, depthWrite: false }));
    var imMote = motes.length ? inst(moteGeo, moteMat, motes.length) : null;

    /* ======================================================================
       2. HERALDIC BANNERS (gold chess glyphs on damask cloth)
       ====================================================================== */
    function bannerTex(glyph, c1, c2, label) {
      return canvasTex(function (g, w, h) {
        var gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, c1); gr.addColorStop(1, c2);
        g.fillStyle = gr; g.fillRect(0, 0, w, h);
        g.save(); g.beginPath(); g.moveTo(0, 0); g.lineTo(w, 0); g.lineTo(w, h); g.lineTo(w / 2, h * 0.8); g.lineTo(0, h); g.closePath(); g.clip();
        /* damask lattice */
        g.strokeStyle = 'rgba(255,225,150,0.13)'; g.lineWidth = 2;
        for (var yy = 20; yy < h; yy += 44) for (var xx = 0; xx < w + 40; xx += 44) {
          var ox = ((yy / 44) | 0) % 2 ? 22 : 0;
          g.beginPath(); g.moveTo(xx + ox, yy - 14); g.lineTo(xx + ox + 12, yy); g.lineTo(xx + ox, yy + 14); g.lineTo(xx + ox - 12, yy); g.closePath(); g.stroke();
        }
        g.restore();
        function poly() { g.beginPath(); g.moveTo(14, 14); g.lineTo(w - 14, 14); g.lineTo(w - 14, h - 22); g.lineTo(w / 2, h * 0.8 - 18); g.lineTo(14, h - 22); g.closePath(); }
        g.lineJoin = 'round'; g.strokeStyle = '#e1b440'; g.lineWidth = 6; poly(); g.stroke();
        g.lineWidth = 2; g.strokeStyle = '#f4d77c'; g.save(); g.translate(w / 2, h / 2); g.scale(0.9, 0.9); g.translate(-w / 2, -h / 2); g.translate(0, 18); poly(); g.stroke(); g.restore();
        /* glyph medallion */
        var cx = w / 2, cy = 190;
        var rg = g.createRadialGradient(cx, cy, 10, cx, cy, 100); rg.addColorStop(0, 'rgba(0,0,0,0.45)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = rg; g.fillRect(cx - 110, cy - 110, 220, 220);
        g.strokeStyle = '#e1b440'; g.lineWidth = 3; g.beginPath(); g.arc(cx, cy, 92, 0, TAU); g.stroke();
        g.lineWidth = 1.2; g.beginPath(); g.arc(cx, cy, 99, 0, TAU); g.stroke();
        g.font = '150px ' + GLYPHFONT; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.shadowColor = 'rgba(0,0,0,0.6)'; g.shadowBlur = 8; g.shadowOffsetY = 4;
        var gg = g.createLinearGradient(0, cy - 70, 0, cy + 70); gg.addColorStop(0, '#fff0b0'); gg.addColorStop(0.5, '#e3b53f'); gg.addColorStop(1, '#a87a16');
        g.fillStyle = gg; g.fillText(glyph, cx, cy + 6);
        g.shadowBlur = 0; g.shadowOffsetY = 0;
        g.fillStyle = '#e8c250'; g.font = 'bold 26px Georgia,serif'; g.fillText(label, cx, 340);
        g.fillRect(cx - 60, 362, 120, 2); g.fillRect(cx - 30, 372, 60, 2);
        g.beginPath(); g.arc(cx, 406, 7, 0, TAU); g.fill();
      }, 256, 512);
    }
    var bannerSpecs = [['♚', '#8a1428', '#4a0a18', 'REX'], ['♛', '#1c3f86', '#0d2050', 'REGINA'], ['♜', '#1f6a4a', '#0d3a2a', 'TURRIS']];
    var bannerShape = new T.Shape();
    bannerShape.moveTo(-2, 0); bannerShape.lineTo(2, 0); bannerShape.lineTo(2, -8); bannerShape.lineTo(0, -6.4); bannerShape.lineTo(-2, -8); bannerShape.closePath();
    var clothGeo = keep(new T.ShapeGeometry(bannerShape));
    (function () { var uv = clothGeo.attributes.uv, pp = clothGeo.attributes.position; for (var q = 0; q < uv.count; q++) uv.setXY(q, (pp.getX(q) + 2) / 4, (pp.getY(q) + 8) / 8); })();
    var bparts = [], rodG = tg(new T.CylinderGeometry(0.16, 0.16, 4.8, 10)), ballG = tg(new T.SphereGeometry(0.4, 12, 10)), coneG = tg(new T.ConeGeometry(0.4, 1.4, 10));
    bparts.push([rodG, mat4(0, 0.15, 0.04, 0, 0, PI / 2)]);
    bparts.push([ballG, mat4(-2.45, 0.15, 0.04)]); bparts.push([ballG, mat4(2.45, 0.15, 0.04)]);
    bparts.push(rod(V(-2.1, 0.15, 0.04), V(0, 5.4, 0.04), 0.07)); bparts.push(rod(V(2.1, 0.15, 0.04), V(0, 5.4, 0.04), 0.07));
    bparts.push([tg(new T.TorusGeometry(0.5, 0.12, 8, 14)), mat4(0, 5.7, 0.04, 0, 0, 0)]);
    chainLinks(bparts, 0, 6.5, 10, 1.25);
    bparts.push([coneG, mat4(0, -6.9, 0.02, PI, 0, 0)]); bparts.push([ballG, mat4(0, -5.9, 0.02, 0, 0, 0, 0.7)]);
    bparts.push([tg(new T.BoxGeometry(4.2, 0.12, 0.22)), mat4(0, -0.05, 0.02)]);
    var bannerGoldGeo = merge(bparts);
    var banners = [], bannerIM = [];
    var BS = 220;
    for (k = 0; k < 3; k++) {
      var tx = bannerTex(bannerSpecs[k][0], bannerSpecs[k][1], bannerSpecs[k][2], bannerSpecs[k][3]);
      var clothMat = keep(new T.MeshStandardMaterial({ color: 0xffffff, map: tx || null, emissive: 0xffffff, emissiveMap: tx || null, emissiveIntensity: 0.22, roughness: 0.82, side: T.DoubleSide }));
      bannerIM.push({ mat: clothMat, list: [] });
    }
    for (k = 0; k < 9; k++) {
      var bp = place(3600, 10500, 760, 300); if (!bp) continue;
      var bni = nearest(bp.x, bp.z);
      var bnr = { x: bp.x, z: bp.z, y: PY[bni] + (rnd() - 0.3) * 1100 + 700, yaw: faceYaw(bp.x, bp.z) + (rnd() - 0.5) * 0.5, ph: rnd() * TAU };
      banners.push(bnr); bannerIM[k % 3].list.push(bnr);
    }
    bannerIM.forEach(function (b) { b.im = b.list.length ? inst(clothGeo, b.mat, b.list.length) : null; });
    var imBannerGold = banners.length ? inst(bannerGoldGeo, gold, banners.length) : null;

    /* ======================================================================
       3. CANDELABRAS
       ====================================================================== */
    var cdParts = [];
    cdParts.push([lathe([[0, 0], [3.4, 0], [3.6, 0.35], [3.2, 0.7], [2.2, 1.0], [1.3, 1.6], [1.0, 2.2], [1.7, 2.7], [0.8, 3.2], [0.55, 3.8], [0.7, 4.2], [0.5, 4.6], [0.5, 6.1], [1.15, 6.5], [0.5, 6.95], [0.4, 7.9], [0, 7.9]], 22), mat4(0, 0, 0)]);
    var CP = [[2.4, 7.0], [-2.4, 7.0], [4.4, 8.6], [-4.4, 8.6], [0, 8.0]];
    var ARM = tg(new T.TorusGeometry(1, 0.24, 8, 24, PI / 2));
    [[2.4, 4.6], [4.4, 4.2]].forEach(function (a) {
      var R = a[0], y0 = a[1];
      cdParts.push([ARM, mat4(0, y0 + R, 0, 0, 0, -PI / 2, R, R, 1)]);
      cdParts.push([ARM, mat4(0, y0 + R, 0, 0, 0, PI, R, R, 1)]);
      cdParts.push([ballG, mat4(0, y0, 0, 0, 0, 0, 0.9)]);
    });
    CP.forEach(function (c) { cdParts.push([CUP, mat4(c[0], c[1] - 0.05, 0)]); });
    var candelabraGeo = merge(cdParts);
    var CANDELABRAS = 7, cdS = 215;
    var cdMats = [];
    for (k = 0; k < CANDELABRAS; k++) {
      var cp = place(3500, 10000, 1050, 400); if (!cp) continue;
      var cni = nearest(cp.x, cp.z), cy = PY[cni] + (rnd() - 0.5) * 1400 + 200;
      var par = new T.Matrix4().compose(V(cp.x, cy, cp.z), new T.Quaternion().setFromAxisAngle(up, rnd() * TAU), V(cdS, cdS, cdS));
      CP.forEach(function (c) { addCandle(par, cdS, c[0], c[1] + 0.5, 0, 2.2, 1, 0.9); });
      cdMats.push(par);
    }

    /* ======================================================================
       4. CHANDELIERS hanging from nothing
       ====================================================================== */
    var chParts = [], chCandle = [], crystals = [];
    var TORI = [[6, 0, 0.3], [4, 3.2, 0.27], [2.2, 5.8, 0.22]];
    chParts.push([lathe([[0, -3.4], [0.45, -2.8], [1.0, -2.1], [0.45, -1.6], [0.42, -0.4], [1.3, 0.1], [0.5, 0.6], [0.5, 2.6], [1.1, 3.2], [0.5, 3.8], [0.45, 5.4], [0.95, 5.9], [0.55, 6.5], [0.5, 8.0], [1.4, 8.3], [1.0, 9.3], [0.4, 9.9], [0, 9.9]], 20), mat4(0, 0, 0)]);
    TORI.forEach(function (t) { chParts.push([tg(new T.TorusGeometry(t[0], t[2], 10, 56)), mat4(0, t[1], 0, PI / 2, 0, 0)]); });
    function onRing(ti, a) { return V(Math.cos(a) * TORI[ti][0], TORI[ti][1], Math.sin(a) * TORI[ti][0]); }
    var ringCounts = [12, 8, 5], candleRings = [];
    for (var ti = 0; ti < 3; ti++) {
      for (k = 0; k < 6; k++) { var sa = k / 6 * TAU; chParts.push(rod(V(0, TORI[ti][1], 0), onRing(ti, sa), 0.17)); }
      for (k = 0; k < ringCounts[ti]; k++) {
        var ra = k / ringCounts[ti] * TAU + ti * 0.3, rp = onRing(ti, ra);
        chParts.push([CUP, mat4(rp.x, rp.y + 0.2, rp.z, 0, 0, 0, 0.8)]);
        candleRings.push([rp.x, rp.y + 0.2 + 0.4, rp.z]);
      }
    }
    for (k = 0; k < 6; k++) { var ca = k / 6 * TAU; chParts.push(rod(onRing(0, ca + 0.0), onRing(1, ca + 0.0), 0.15)); chParts.push(rod(onRing(1, ca), onRing(2, ca), 0.13)); }
    /* S-scroll arms from the stem to the lower ring (torus arcs) */
    for (k = 0; k < 6; k++) { var sa2 = k / 6 * TAU + PI / 6; chParts.push([ARM, new T.Matrix4().makeRotationY(-sa2).multiply(mat4(0, -1.4, 0, 0, 0, -PI / 2, 5.2, 3.0, 0.9))]); }
    chainLinks(chParts, 0, 10.4, 26, 1.45);
    var CRYST_N = 22;
    for (k = 0; k < CRYST_N; k++) {
      var cra = k / CRYST_N * TAU, crp = onRing(0, cra);
      chParts.push(rod(V(crp.x, crp.y - 0.2, crp.z), V(crp.x, crp.y - 0.9, crp.z), 0.04));
      crystals.push([crp.x, crp.y - 1.9, crp.z, 0.4, 1.25]);
    }
    for (k = 0; k < 12; k++) { var cmp = onRing(1, k / 12 * TAU + 0.26); crystals.push([cmp.x, cmp.y - 1.4, cmp.z, 0.3, 0.9]); }
    crystals.push([0, -6.2, 0, 0.7, 2.5]);
    var chandelierGeo = merge(chParts);
    var crystalGeo = keep(new T.OctahedronGeometry(1, 0));
    var CHAND = 5, chS = 300, chPars = [];
    for (k = 0; k < CHAND; k++) {
      var hp = place(9000, 16000, 2000, 500); if (!hp) continue;
      var hni = nearest(hp.x, hp.z), hy = PY[hni] + 1500 + rnd() * 1800;
      var hpar = new T.Matrix4().compose(V(hp.x, hy, hp.z), new T.Quaternion().setFromAxisAngle(up, rnd() * TAU), V(chS, chS, chS));
      chPars.push(hpar);
      candleRings.forEach(function (c) { addCandle(hpar, chS, c[0], c[1], c[2], 1.6, 0.75, 0.62); });
    }

    /* instanced renders for candelabra + chandelier shared parts */
    var imCandelabra = cdMats.length ? inst(candelabraGeo, gold, cdMats.length) : null;
    cdMats.forEach(function (m, q) { imCandelabra.setMatrixAt(q, m); }); if (imCandelabra) imCandelabra.instanceMatrix.needsUpdate = true;
    var imChand = chPars.length ? inst(chandelierGeo, gold, chPars.length) : null;
    chPars.forEach(function (m, q) { imChand.setMatrixAt(q, m); }); if (imChand) imChand.instanceMatrix.needsUpdate = true;
    var imCrys = null;
    if (chPars.length) {
      imCrys = inst(crystalGeo, crystalMat, chPars.length * crystals.length);
      var ci = 0;
      chPars.forEach(function (m) { crystals.forEach(function (c) { imCrys.setMatrixAt(ci++, m.clone().multiply(mat4(c[0], c[1], c[2], 0, rnd() * PI, 0, c[3], c[4], c[3]))); }); });
      imCrys.instanceMatrix.needsUpdate = true;
    }
    var imCandles = candleMats.length ? inst(candleGeo, candleMat, candleMats.length) : null;
    candleMats.forEach(function (m, q) { imCandles.setMatrixAt(q, m); }); if (imCandles) imCandles.instanceMatrix.needsUpdate = true;
    var imFlames = flames.length ? inst(flameGeo, flameMat, flames.length) : null;

    /* ======================================================================
       5. ORNATE GOLD FRAMES
       ====================================================================== */
    var FW = 10, FH = 13, FB = 1.3, FD = 0.9, W2 = FW - 2 * FB, H2 = FH - 2 * FB;
    var fp = [];
    function box(w, h, d, x, y, z) { fp.push([tg(new T.BoxGeometry(w, h, d)), mat4(x, y, z)]); }
    box(FW, FB, FD, 0, FH / 2 - FB / 2, 0); box(FW, FB, FD, 0, -FH / 2 + FB / 2, 0);
    box(FB, FH - 2 * FB, FD, -FW / 2 + FB / 2, 0, 0); box(FB, FH - 2 * FB, FD, FW / 2 - FB / 2, 0, 0);
    /* outer fillet */
    box(FW + 0.25, 0.28, FD + 0.3, 0, FH / 2, 0); box(FW + 0.25, 0.28, FD + 0.3, 0, -FH / 2, 0);
    box(0.28, FH, FD + 0.3, -FW / 2, 0, 0); box(0.28, FH, FD + 0.3, FW / 2, 0, 0);
    /* inner lip around the opening */
    box(W2 + 0.5, 0.4, FD + 0.45, 0, H2 / 2, 0); box(W2 + 0.5, 0.4, FD + 0.45, 0, -H2 / 2, 0);
    box(0.4, H2, FD + 0.45, -W2 / 2, 0, 0); box(0.4, H2, FD + 0.45, W2 / 2, 0, 0);
    /* raised mid bead */
    box(FW - 1.0, 0.22, FD + 0.18, 0, FH / 2 - FB / 2, 0); box(FW - 1.0, 0.22, FD + 0.18, 0, -FH / 2 + FB / 2, 0);
    box(0.22, FH - 1.0, FD + 0.18, -FW / 2 + FB / 2, 0, 0); box(0.22, FH - 1.0, FD + 0.18, FW / 2 - FB / 2, 0, 0);
    var ROS = tg(new T.SphereGeometry(0.8, 14, 10)), DIA = tg(new T.OctahedronGeometry(0.55, 0));
    [[-1, 1], [1, 1], [-1, -1], [1, -1]].forEach(function (c) {
      fp.push([ROS, mat4(c[0] * (FW / 2 - 0.2), c[1] * (FH / 2 - 0.2), 0.3, 0, 0, 0, 1, 1, 0.55)]);
      fp.push([DIA, mat4(c[0] * (FW / 2 - 0.2), c[1] * (FH / 2 - 0.2), 0.75, 0, 0, 0, 0.8, 0.8, 0.8)]);
    });
    [[0, FH / 2 - FB / 2], [0, -FH / 2 + FB / 2], [-FW / 2 + FB / 2, 0], [FW / 2 - FB / 2, 0]].forEach(function (c) { fp.push([DIA, mat4(c[0], c[1], 0.65, 0, 0, PI / 4, 1.0, 1.0, 0.7)]); });
    /* crest: finial urn flanked by C-scrolls, hanging chain, bottom pendant and nameplate */
    fp.push([lathe([[0, 0], [0.6, 0], [0.9, 0.4], [0.5, 0.9], [0.35, 1.5], [0.7, 2.0], [0.2, 2.5], [0, 2.9]], 14), mat4(0, FH / 2 + 0.1, 0.1)]);
    var SCR = tg(new T.TorusGeometry(1, 0.2, 8, 18, PI * 1.5));
    fp.push([SCR, mat4(-1.6, FH / 2 + 1.1, 0.1, 0, 0, PI * 0.25, 0.9, 0.9, 0.9)]);
    fp.push([SCR, mat4(1.6, FH / 2 + 1.1, 0.1, 0, 0, -PI * 0.75 + PI * 0.5 + 0.0, 0.9, 0.9, 0.9)]);
    fp.push([tg(new T.TorusGeometry(0.5, 0.14, 8, 14)), mat4(0, FH / 2 + 3.3, 0.1)]);
    chainLinks(fp, 0, FH / 2 + 4.2, 12, 1.25);
    fp.push([tg(new T.ConeGeometry(0.6, 1.8, 10)), mat4(0, -FH / 2 - 1.1, 0.1, PI, 0, 0)]);
    box(3.6, 0.8, 0.35, 0, -FH / 2 - 0.0, FD / 2 + 0.2);
    var frameGeo = merge(fp);
    var backGeo = keep(new T.PlaneGeometry(FW, FH)); backGeo.rotateY(PI); backGeo.translate(0, 0, -FD / 2 + 0.05);
    var paintGeo = keep(new T.PlaneGeometry(W2, H2)); paintGeo.translate(0, 0, 0.05);
    function paintingA() {
      return canvasTex(function (g, w, h) {
        var sk = g.createLinearGradient(0, 0, 0, 330); sk.addColorStop(0, '#12304a'); sk.addColorStop(0.7, '#d78a4a'); sk.addColorStop(1, '#f6d089');
        g.fillStyle = sk; g.fillRect(0, 0, w, h);
        var sun = g.createRadialGradient(w / 2, 330, 4, w / 2, 330, 150); sun.addColorStop(0, 'rgba(255,245,200,0.95)'); sun.addColorStop(1, 'rgba(255,220,150,0)');
        g.fillStyle = sun; g.fillRect(0, 150, w, 200);
        var yh = 330, rows = 14, r, c;
        for (r = 0; r < rows; r++) {
          var t0 = Math.pow(r / rows, 1.7), t1 = Math.pow((r + 1) / rows, 1.7), y0 = yh + (h - yh) * t0, y1 = yh + (h - yh) * t1;
          var hw0 = 40 + t0 * 620, hw1 = 40 + t1 * 620;
          for (c = -6; c < 6; c++) {
            g.fillStyle = ((r + c) & 1) ? '#ecdfc2' : '#2a221d';
            g.beginPath(); g.moveTo(w / 2 + c / 6 * hw0, y0); g.lineTo(w / 2 + (c + 1) / 6 * hw0, y0); g.lineTo(w / 2 + (c + 1) / 6 * hw1, y1); g.lineTo(w / 2 + c / 6 * hw1, y1); g.closePath(); g.fill();
          }
        }
        var hz = g.createLinearGradient(0, yh, 0, yh + 120); hz.addColorStop(0, 'rgba(255,225,170,0.85)'); hz.addColorStop(1, 'rgba(255,225,170,0)'); g.fillStyle = hz; g.fillRect(0, yh, w, 120);
        g.fillStyle = 'rgba(0,0,0,0.38)'; g.beginPath(); g.ellipse(w / 2 + 20, 560, 120, 26, 0, 0, TAU); g.fill();
        g.font = '420px ' + GLYPHFONT; g.textAlign = 'center'; g.textBaseline = 'alphabetic';
        g.lineWidth = 6; g.strokeStyle = '#d9a93a'; g.strokeText('♞', w / 2, 560);
        g.fillStyle = '#14100e'; g.fillText('♞', w / 2, 560);
        for (r = 0; r < 70; r++) { g.strokeStyle = 'rgba(40,25,10,' + (Math.random() * 0.14) + ')'; g.lineWidth = 0.7; g.beginPath(); var x = Math.random() * w, y = Math.random() * h; g.moveTo(x, y); g.lineTo(x + (Math.random() - 0.5) * 60, y + (Math.random() - 0.5) * 60); g.stroke(); }
        var vg = g.createRadialGradient(w / 2, h / 2, h * 0.3, w / 2, h / 2, h * 0.75); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(10,5,0,0.55)'); g.fillStyle = vg; g.fillRect(0, 0, w, h);
      }, 512, 720);
    }
    function paintingB() {
      return canvasTex(function (g, w, h) {
        g.fillStyle = '#5e0f1e'; g.fillRect(0, 0, w, h);
        g.strokeStyle = 'rgba(255,215,130,0.18)'; g.lineWidth = 2;
        for (var yy = 0; yy < h + 40; yy += 52) for (var xx = 0; xx < w + 40; xx += 52) { var ox = ((yy / 52) | 0) % 2 ? 26 : 0; g.beginPath(); g.moveTo(xx + ox, yy - 18); g.lineTo(xx + ox + 14, yy); g.lineTo(xx + ox, yy + 18); g.lineTo(xx + ox - 14, yy); g.closePath(); g.stroke(); }
        var cx = w / 2, cy = h / 2;
        var bg = g.createRadialGradient(cx, cy - 40, 20, cx, cy, 300); bg.addColorStop(0, '#2a4f8e'); bg.addColorStop(1, '#0a1630');
        g.beginPath(); g.ellipse(cx, cy, 200, 285, 0, 0, TAU); g.fillStyle = bg; g.fill();
        for (var s = 0; s < 40; s++) { g.fillStyle = 'rgba(255,240,200,' + (0.3 + Math.random() * 0.6) + ')'; g.beginPath(); g.arc(cx + (Math.random() - 0.5) * 340, cy + (Math.random() - 0.5) * 500, Math.random() * 2.2, 0, TAU); g.fill(); }
        g.save(); g.beginPath(); g.ellipse(cx, cy, 200, 285, 0, 0, TAU); g.clip();
        g.fillStyle = 'rgba(240,225,190,0.12)'; for (var q = 0; q < 8; q++) for (var p = 0; p < 4; p++) if ((q + p) & 1) g.fillRect(cx - 200 + q * 50, cy + 140 + p * 36, 50, 36);
        g.restore();
        g.font = '330px ' + GLYPHFONT; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.shadowColor = 'rgba(0,0,0,0.7)'; g.shadowBlur = 16; g.shadowOffsetY = 8;
        var gg = g.createLinearGradient(0, cy - 160, 0, cy + 160); gg.addColorStop(0, '#fff2b8'); gg.addColorStop(0.5, '#e2b23c'); gg.addColorStop(1, '#8e6212');
        g.fillStyle = gg; g.fillText('♛', cx, cy + 10); g.shadowBlur = 0; g.shadowOffsetY = 0;
        g.lineWidth = 8; g.strokeStyle = '#e1b440'; g.beginPath(); g.ellipse(cx, cy, 202, 287, 0, 0, TAU); g.stroke();
        g.lineWidth = 2; g.beginPath(); g.ellipse(cx, cy, 214, 299, 0, 0, TAU); g.stroke();
        var vg = g.createRadialGradient(cx, cy, h * 0.3, cx, cy, h * 0.78); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,0.5)'); g.fillStyle = vg; g.fillRect(0, 0, w, h);
      }, 512, 720);
    }
    var paints = [{ tex: paintingA(), list: [] }, { tex: paintingB(), list: [] }];
    var frames = [], FS = 175;
    for (k = 0; k < 6; k++) {
      var fq = place(3700, 10500, 1250, 400); if (!fq) continue;
      var fni = nearest(fq.x, fq.z);
      var fr = { x: fq.x, y: PY[fni] + 500 + rnd() * 1400, z: fq.z, yaw: faceYaw(fq.x, fq.z) + (rnd() - 0.5) * 0.6, ph: rnd() * TAU, tilt: (rnd() - 0.5) * 0.12 };
      frames.push(fr); paints[k % 2].list.push(fr);
    }
    var imFrame = frames.length ? inst(frameGeo, gold, frames.length) : null;
    var imBack = frames.length ? inst(backGeo, woodMat, frames.length) : null;
    paints.forEach(function (p) {
      var pm = keep(new T.MeshStandardMaterial({ color: 0xffffff, map: p.tex || null, emissive: 0xffffff, emissiveMap: p.tex || null, emissiveIntensity: 0.3, roughness: 0.55 }));
      p.im = p.list.length ? inst(paintGeo, pm, p.list.length) : null;
    });

    /* ---------- dispose temporary template geometries ---------- */
    tmpG.forEach(function (g) { try { g.dispose(); } catch (e) {} }); tmpG.length = 0;

    /* ======================================================================
       ANIMATION: stone bob, banner sway, frame drift, candle flicker
       ====================================================================== */
    var P = new T.Vector3(), S3 = new T.Vector3(), Q = new T.Quaternion(), Q2 = new T.Quaternion(), M = new T.Matrix4(), E = new T.Euler(), QI = new T.Quaternion();
    var ix = [0, 0];
    function stoneFrame(t) {
      var ci = 0, ei = 0, q;
      for (q = 0; q < stones.length; q++) {
        var s = stones[q], by = s.y + Math.sin(t * 0.6 + s.ph) * s.amp;
        Q.setFromAxisAngle(up, s.yaw + Math.sin(t * 0.25 + s.ph) * 0.03);
        P.set(s.x, by, s.z);
        S3.set(SLAB, SLAB, SLAB); M.compose(P, Q, S3);
        if (s.par) imEb.setMatrixAt(ei++, M); else imIv.setMatrixAt(ci++, M);
        imBand.setMatrixAt(q, M); imUnder.setMatrixAt(q, M);
      }
      if (imIv) imIv.instanceMatrix.needsUpdate = true;
      if (imEb) imEb.instanceMatrix.needsUpdate = true;
      imBand.instanceMatrix.needsUpdate = true; imUnder.instanceMatrix.needsUpdate = true;
    }
    function motesFrame(t) {
      for (var q = 0; q < motes.length; q++) {
        var m = motes[q], pulse = 0.65 + 0.35 * Math.sin(t * 2.2 + m.ph);
        P.set(m.x, m.y + Math.sin(t * 0.8 + m.ph) * 30, m.z); S3.set(26 * pulse, 26 * pulse, 26 * pulse);
        M.compose(P, QI, S3); imMote.setMatrixAt(q, M);
      }
      imMote.instanceMatrix.needsUpdate = true;
    }
    var animate = function (t) {
      if (!live) return;
      var q, b, o;
      if (stones.length) { stoneFrame(t); if (imMote) motesFrame(t); }
      for (b = 0; b < bannerIM.length; b++) {
        var bl = bannerIM[b].list, im = bannerIM[b].im; if (!im) continue;
        for (q = 0; q < bl.length; q++) {
          o = bl[q];
          E.set(Math.sin(t * 0.9 + o.ph) * 0.05, o.yaw + Math.sin(t * 0.5 + o.ph) * 0.08, Math.sin(t * 0.7 + o.ph) * 0.03); Q.setFromEuler(E);
          P.set(o.x, o.y + Math.sin(t * 0.5 + o.ph) * 24, o.z); S3.set(BS, BS, BS); M.compose(P, Q, S3);
          im.setMatrixAt(q, M);
          if (imBannerGold) imBannerGold.setMatrixAt(banners.indexOf(o), M);
        }
        im.instanceMatrix.needsUpdate = true;
      }
      if (imBannerGold) imBannerGold.instanceMatrix.needsUpdate = true;
      for (q = 0; q < frames.length; q++) {
        o = frames[q];
        E.set(o.tilt + Math.sin(t * 0.4 + o.ph) * 0.02, o.yaw + Math.sin(t * 0.3 + o.ph) * 0.05, 0); Q.setFromEuler(E);
        P.set(o.x, o.y + Math.sin(t * 0.45 + o.ph) * 30, o.z); S3.set(FS, FS, FS); M.compose(P, Q, S3);
        imFrame.setMatrixAt(q, M); imBack.setMatrixAt(q, M);
      }
      if (imFrame) { imFrame.instanceMatrix.needsUpdate = true; imBack.instanceMatrix.needsUpdate = true; }
      paints.forEach(function (p) {
        if (!p.im) return;
        for (var q2 = 0; q2 < p.list.length; q2++) { imFrame.getMatrixAt(frames.indexOf(p.list[q2]), M); p.im.setMatrixAt(q2, M); }
        p.im.instanceMatrix.needsUpdate = true;
      });
      if (imFlames) {
        for (q = 0; q < flames.length; q++) {
          var f = flames[q], fl = 1 + 0.14 * Math.sin(t * 9 + f.ph) + 0.08 * Math.sin(t * 17.3 + f.ph * 2.1);
          P.copy(f.p); S3.set(f.s * 0.85 * (2 - fl), f.s * fl, f.s * 0.85 * (2 - fl)); M.compose(P, QI, S3);
          imFlames.setMatrixAt(q, M);
        }
        imFlames.instanceMatrix.needsUpdate = true;
      }
    };
    animate(0);
    ctx.addAnimated(animate);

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
