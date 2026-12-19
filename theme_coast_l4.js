/* COASTAL CLIFFS - detail layer 4: three hero landmarks in the mid and far distance.
   Wraps the base 'coast' theme (and the earlier coast layers, which chain through base.apply) and adds:
   - a two-tier stone aqueduct striding out over the sea on the right, 14 arched bays with a deck, a
     parapet-less upper arcade, and a story: three upper arches are gone and the span stops short
   - a tabletop mesa on the right with a real waterfall: a curved, scrolling falls sheet that follows the
     taper of the rock, a foam pool and a drifting mist bank, pine and common trees on the summit
   - a sea keep on a rocky islet far right: curtain wall with crenellations, four corner towers with
     conical roofs, a central keep with window rows, a red pennant on a mast, rocks at the waterline
   Every model is procedural (CylinderGeometry, BoxGeometry, ExtrudeGeometry with arch holes, a canvas
   ashlar texture and a canvas streak texture) except the rocks and trees, which come from the base coast
   pack through NatureKit.geometry. Rock shapes get per-vertex radial jitter and strata banding.
   Layout: every footprint is tested against all ctx.path points (2600 units horizontal clearance plus its
   own radius), so nothing sits near the flight corridor. Heights are relative to the nearby sea
   (path y minus 1500), because the course descends. No shadows, no noClear, everything created here is
   disposed on teardown (pack geometry is cached by NatureKit and left alone).
   Draw calls: about 30 across the three landmarks. */
(function () {
  'use strict';
  var list = window.ThemePack || []; var base = null;
  for (var i = 0; i < list.length; i++) if (list[i].id === 'coast') base = list[i];
  if (!base) return; var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx); var d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('coast l4', e); }
    return function () { try { if (typeof d1 === 'function') d1(); } catch (e) {} try { if (typeof d2 === 'function') d2(); } catch (e) {} };
  };

  var PI = Math.PI, TAU = Math.PI * 2, PACK = 'coast', SEA = 1500, CLEAR = 2600;
  var BAND_HEX = [0x8a7b68, 0xa99a84, 0xc4b59b, 0x9c8d78, 0xd7c8a9];

  function hash(n) { var f = Math.sin(n * 127.1 + 311.7) * 43758.5453; return f - Math.floor(f); }
  function clamp01(v) { return v < 0 ? 0 : (v > 1 ? 1 : v); }
  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function cv(w, h) {
    try { var c = document.createElement('canvas'); c.width = w; c.height = h; var g = c.getContext('2d'); return g ? { c: c, g: g } : null; } catch (e) { return null; }
  }

  /* ashlar masonry: staggered rows of cut blocks with mortar lines and speckle (one tile) */
  function ashlarCanvas() {
    var o = cv(256, 256); if (!o) return null;
    var g = o.g, r = prng(4411), row, x, w, v, x0;
    g.fillStyle = '#d6c6a6'; g.fillRect(0, 0, 256, 256);
    for (row = 0; row < 8; row++) {
      x0 = (row % 2) ? -40 : 0;
      for (x = x0; x < 256; x += w) {
        w = 56 + r() * 26;
        v = 200 + r() * 38;
        g.fillStyle = 'rgb(' + (v | 0) + ',' + ((v - 16) | 0) + ',' + ((v - 44) | 0) + ')';
        g.fillRect(x, row * 32, w, 32);
        g.strokeStyle = 'rgba(96,80,60,0.6)'; g.lineWidth = 2;
        g.strokeRect(x, row * 32, w, 32);
      }
    }
    for (var n = 0; n < 420; n++) {
      g.fillStyle = 'rgba(70,52,34,' + (r() * 0.22).toFixed(3) + ')';
      g.fillRect(r() * 256, r() * 256, 1 + r() * 2, 1 + r() * 2);
    }
    return o.c;
  }
  /* falling water: vertical streaks with alpha, tiles vertically (wraps by drawing the seam twice) */
  function streakCanvas() {
    var o = cv(64, 256); if (!o) return null;
    var g = o.g, r = prng(9001), k, x, y, w, len, a;
    g.clearRect(0, 0, 64, 256);
    for (k = 0; k < 80; k++) {
      x = r() * 64; y = r() * 256; w = 1 + r() * 2.5; len = 40 + r() * 150; a = 0.18 + r() * 0.55;
      g.fillStyle = 'rgba(255,255,255,' + a.toFixed(3) + ')';
      g.fillRect(x, y, w, len); g.fillRect(x, y - 256, w, len);
    }
    return o.c;
  }
  /* soft radial glow: foam pools and mist banks */
  function glowCanvas() {
    var o = cv(128, 128); if (!o) return null;
    var g = o.g, gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.45, 'rgba(255,255,255,0.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128);
    return o.c;
  }

  function build(ctx) {
    var T = ctx.THREE || window.THREE, AR = ctx.path || [], PL = AR.length, NK = window.NatureKit;
    if (PL < 40 || !T) return null;
    var packOK = !!(NK && window.NaturePacks && window.NaturePacks[PACK]);
    var rnd = prng(7717), tmp = new T.Object3D();
    var objs = [], geos = [], mats = [], texs = [], anims = [], BANDC = BAND_HEX.map(function (h) { return new T.Color(h); });

    function add(o) { ctx.add(o); objs.push(o); return o; }
    function keepG(g) { geos.push(g); return g; }
    function gPack(id) { return packOK ? NK.geometry(PACK, id, null, 'l4') : null; }
    function std(hex, rough, extra) {
      var p = { color: hex, roughness: rough, metalness: 0, envMapIntensity: 0.9 };
      if (extra) for (var k in extra) p[k] = extra[k];
      var m = new T.MeshStandardMaterial(p); mats.push(m); return m;
    }
    function tex(canvas, srgb, rx, ry) {
      var t = new T.CanvasTexture(canvas); texs.push(t);
      t.wrapS = t.wrapT = T.RepeatWrapping; if (srgb) t.colorSpace = T.SRGBColorSpace;
      t.repeat.set(rx || 1, ry || 1); t.anisotropy = 4; t.needsUpdate = true; return t;
    }
    function mesh(g, m, x, y, z, sx, sy, sz, ry) {
      var o = new T.Mesh(g, m); o.position.set(x, y, z); o.rotation.set(0, ry || 0, 0);
      o.scale.set(sx == null ? 1 : sx, sy == null ? 1 : sy, sz == null ? 1 : sz); o.castShadow = false; o.receiveShadow = false; return o;
    }
    function M(x, y, z, sx, sy, sz, ry) {
      tmp.position.set(x, y, z); tmp.rotation.set(0, ry || 0, 0); tmp.scale.set(sx, sy, sz); tmp.updateMatrix(); return tmp.matrix.clone();
    }
    function Mq(x, y, z, q, sx, sy, sz) {
      tmp.position.set(x, y, z); tmp.quaternion.copy(q); tmp.scale.set(sx, sy, sz); tmp.updateMatrix(); return tmp.matrix.clone();
    }
    function inst(g, m, list2) {
      if (!g || !list2 || !list2.length) return null;
      var im = new T.InstancedMesh(g, m, list2.length), q;
      for (q = 0; q < list2.length; q++) im.setMatrixAt(q, list2[q]);
      im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); im.frustumCulled = false;
      im.castShadow = false; im.receiveShadow = false;
      return add(im);
    }
    /* jittered, strata-banded rock: radial noise on every vertex plus vertical bands as vertex colours */
    function roughRock(g, amt, seed) {
      g.computeBoundingBox();
      var bb = g.boundingBox, p = g.attributes.position, n = p.count, col = new Float32Array(n * 3), k;
      var span = (bb.max.y - bb.min.y) || 1, y0 = bb.min.y;
      for (k = 0; k < n; k++) {
        var x = p.getX(k), y = p.getY(k), z = p.getZ(k);
        var j1 = hash(k * 0.73 + seed), j2 = hash(k * 1.91 + seed * 2.3);
        var sc = 1 + amt * (j1 * 2 - 1);
        p.setXYZ(k, x * sc, y + (j2 * 2 - 1) * amt * 50, z * sc);
        var t = clamp01((y - y0) / span + (j1 - 0.5) * 0.14);
        var c = BANDC[Math.min(BANDC.length - 1, Math.floor(t * BANDC.length))];
        col[k * 3] = c.r; col[k * 3 + 1] = c.g; col[k * 3 + 2] = c.b;
      }
      g.setAttribute('color', new T.BufferAttribute(col, 3));
      p.needsUpdate = true; g.computeVertexNormals();
      return g;
    }
    /* clearance against every path point: horizontal distance must exceed CLEAR plus the footprint radius R */
    function clear(x, z, R) {
      var lim = (R + CLEAR) * (R + CLEAR);
      for (var j = 0; j < PL; j++) { var q = AR[j].p, dx = q[0] - x, dz = q[2] - z; if (dx * dx + dz * dz < lim) return false; }
      return true;
    }
    /* sea height under a ground point: the path point nearest in plan view, sea is 1500 below it */
    function seaAt(x, z) {
      var best = 0, bd = Infinity;
      for (var j = 0; j < PL; j++) { var q = AR[j].p, dx = q[0] - x, dz = q[2] - z, d = dx * dx + dz * dz; if (d < bd) { bd = d; best = j; } }
      return AR[best].p[1] - SEA;
    }
    /* anchor at path fraction f, sideways (side +1 = sea/right), starting at lat and pushed out until clear of the course */
    function spot(f, side, lat, R) {
      var idx = Math.min(PL - 1, Math.max(0, Math.floor(PL * f))), pt = AR[idx];
      var a = AR[Math.max(0, idx - 2)].p, b = AR[Math.min(PL - 1, idx + 2)].p;
      var rl = Math.hypot(pt.r[0], pt.r[2]) || 1, ux = pt.r[0] / rl * side, uz = pt.r[2] / rl * side;
      var fl = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, fx = (b[0] - a[0]) / fl, fz = (b[2] - a[2]) / fl;
      for (var L = lat; L <= lat + 3000; L += 250) {
        var x = pt.p[0] + ux * L, z = pt.p[2] + uz * L;
        if (clear(x, z, R)) return { x: x, y: pt.p[1] - SEA, z: z, ux: ux, uz: uz, fx: fx, fz: fz };
      }
      return null;
    }

    /* ---------- shared materials and textures */
    var ashTex = tex(ashlarCanvas(), true, 2, 2);
    var streakTex = tex(streakCanvas(), true, 1, 2);
    var glowTex = tex(glowCanvas(), true, 1, 1);
    var stoneM = std(0xf3e6cc, 0.9, { map: ashTex });
    var rockVC = std(0xffffff, 0.92, { vertexColors: true });
    var roofM = std(0xb9573c, 0.6);
    var darkM = std(0x27394a, 0.5);
    var poleM = std(0xe9e2d0, 0.5);
    var flagM = std(0xc0392b, 0.7, { side: T.DoubleSide });
    var waterM = new T.MeshBasicMaterial({ map: streakTex, color: 0xffffff, transparent: true, opacity: 0.85, depthWrite: false, side: T.DoubleSide, fog: true });
    var foamM = new T.MeshBasicMaterial({ map: glowTex, color: 0xf4fbff, transparent: true, opacity: 0.7, depthWrite: false, fog: true });
    var mistM = new T.MeshBasicMaterial({ map: glowTex, color: 0xeaf8ff, transparent: true, opacity: 0.4, depthWrite: false, fog: true });
    mats.push(waterM, foamM, mistM);

    /* ---------- 1. tabletop mesa with a waterfall, on the right, mid distance */
    function mesa(s) {
      var Rt = 760, Rb = 1050, lo = -150, H = 2200, hb = H - lo;
      add(mesh(roughRock(keepG(new T.CylinderGeometry(Rt, Rb, hb, 18, 8)), 0.12, 3.1), rockVC, s.x, s.y + lo + hb / 2, s.z));
      add(mesh(roughRock(keepG(new T.CylinderGeometry(820, 760, 90, 18, 1)), 0.05, 6.2), rockVC, s.x, s.y + H, s.z));
      /* talus of boulders at the waterline */
      var rg = gPack('nk_rock_largeA'), talus = [], n, ang, rad;
      if (rg) {
        var tsc = 900 / Math.max(0.2, rg.userData.w);
        for (n = 0; n < 7; n++) { ang = n / 7 * TAU + rnd() * 0.4; rad = 1200 + rnd() * 140; talus.push(M(s.x + Math.cos(ang) * rad, s.y - 110, s.z + Math.sin(ang) * rad, tsc, tsc, tsc, rnd() * TAU)); }
        inst(rg, rockVC, talus);
      }
      /* summit: broadleaf trees and pines standing back from the lip */
      var tg = gPack('qu_CommonTree_3'), pg = gPack('qu_PineTree_5'), tl = [], pl = [];
      if (tg) { var tsc2 = 260 / tg.userData.h; for (n = 0; n < 3; n++) { ang = rnd() * TAU; rad = 180 + rnd() * 300; tl.push(M(s.x + Math.cos(ang) * rad, s.y + H - 6, s.z + Math.sin(ang) * rad, tsc2, tsc2, tsc2, rnd() * TAU)); } inst(tg, rockVC, tl); }
      if (pg) { var psc = 300 / pg.userData.h; for (n = 0; n < 2; n++) { ang = rnd() * TAU; rad = 200 + rnd() * 280; pl.push(M(s.x + Math.cos(ang) * rad, s.y + H - 6, s.z + Math.sin(ang) * rad, psc, psc, psc, rnd() * TAU)); } inst(pg, rockVC, pl); }

      /* the falls: a curved sheet hung on the course-facing side, its rows follow the taper of the rock */
      var dx = -s.ux, dz = -s.uz, tx = -dz, tz = dx;
      var rows = 12, cols = 3, W = 260, hTop = 2140, P = new Float32Array((rows + 1) * cols * 3), UV = new Float32Array((rows + 1) * cols * 2), IDX = [], j, c, k2;
      function radAt(hy) { return Rt + (Rb - Rt) * (H - hy) / (H - lo); }
      for (j = 0; j <= rows; j++) {
        var hy = hTop + (0 - hTop) * j / rows, rad2 = radAt(hy) + 16;
        for (c = 0; c < cols; c++) {
          var w = (c / (cols - 1) - 0.5) * W, bulge = c === 1 ? 30 : 0;
          k2 = j * cols + c;
          P[k2 * 3] = s.x + dx * (rad2 + bulge) + tx * w; P[k2 * 3 + 1] = s.y + hy; P[k2 * 3 + 2] = s.z + dz * (rad2 + bulge) + tz * w;
          UV[k2 * 2] = c / (cols - 1); UV[k2 * 2 + 1] = j / rows;
        }
      }
      for (j = 0; j < rows; j++) for (c = 0; c < cols - 1; c++) {
        var a0 = j * cols + c, b0 = (j + 1) * cols + c;
        IDX.push(a0, b0, a0 + 1, a0 + 1, b0, b0 + 1);
      }
      var fg = keepG(new T.BufferGeometry());
      fg.setAttribute('position', new T.BufferAttribute(P, 3));
      fg.setAttribute('uv', new T.BufferAttribute(UV, 2));
      fg.setIndex(IDX); fg.computeVertexNormals();
      add(mesh(fg, waterM, 0, 0, 0));
      /* foam pool at the foot and a mist bank in front of it */
      var foamG = keepG(new T.CircleGeometry(800, 28)); foamG.rotateX(-PI / 2);
      add(mesh(foamG, foamM, s.x + dx * 980, s.y + 12, s.z + dz * 980));
      var mistG = keepG(new T.PlaneGeometry(760, 320));
      add(mesh(mistG, mistM, s.x + dx * 1090, s.y + 170, s.z + dz * 1090, 1, 1, 1, Math.atan2(dx, dz)));
      anims.push(function (t) { mistM.opacity = 0.34 + 0.08 * Math.sin(t * 2.3); streakTex.offset.y = -((t * 0.55) % 1); });
    }

    /* ---------- 2. sea keep on a rocky islet far right: curtain wall, corner towers, central keep and pennant */
    function seaKeep(s) {
      var G1 = s.y + 1110;
      add(mesh(roughRock(keepG(new T.CylinderGeometry(900, 1100, 1030, 18, 6)), 0.14, 11.3), rockVC, s.x, s.y + 365, s.z));
      add(mesh(roughRock(keepG(new T.CylinderGeometry(840, 880, 230, 18, 2)), 0.08, 5.5), rockVC, s.x, s.y + 995, s.z));
      var rg = gPack('nk_rock_largeA'), base5 = [], n, ang, rad;
      if (rg) {
        var bsc = 1000 / Math.max(0.2, rg.userData.w);
        for (n = 0; n < 5; n++) { ang = n / 5 * TAU + 0.3; rad = 1250 + rnd() * 120; base5.push(M(s.x + Math.cos(ang) * rad, s.y - 100, s.z + Math.sin(ang) * rad, bsc, bsc, bsc, rnd() * TAU)); }
        inst(rg, rockVC, base5);
      }
      var boxG = keepG(new T.BoxGeometry(1, 1, 1));
      /* curtain wall, four sides of 1040 square, 230 high and 90 thick */
      var walls = [M(s.x, G1 + 115, s.z + 520, 1040, 230, 90), M(s.x, G1 + 115, s.z - 520, 1040, 230, 90),
        M(s.x + 520, G1 + 115, s.z, 90, 230, 1040), M(s.x - 520, G1 + 115, s.z, 90, 230, 1040)];
      inst(boxG, stoneM, walls);
      /* crenellations: every other merlon along each wall */
      var merl = [], t, idx2;
      for (idx2 = 0; idx2 < 9; idx2++) {
        if (idx2 % 2) continue;
        t = -460 + idx2 * 115;
        merl.push(M(s.x + t, G1 + 258, s.z + 520, 52, 56, 92));
        merl.push(M(s.x + t, G1 + 258, s.z - 520, 52, 56, 92));
        merl.push(M(s.x + 520, G1 + 258, s.z + t, 92, 56, 52));
        merl.push(M(s.x - 520, G1 + 258, s.z + t, 92, 56, 52));
      }
      inst(boxG, stoneM, merl);
      /* four corner towers with conical roofs */
      var towerG = keepG(new T.CylinderGeometry(120, 130, 420, 12)), roofG = keepG(new T.ConeGeometry(165, 260, 12));
      var tw = [], tr = [], cc = [[520, 520], [520, -520], [-520, 520], [-520, -520]];
      cc.forEach(function (p) {
        tw.push(M(s.x + p[0], G1 + 210, s.z + p[1], 1, 1, 1));
        tr.push(M(s.x + p[0], G1 + 550, s.z + p[1], 1, 1, 1));
      });
      inst(towerG, stoneM, tw); inst(roofG, roofM, tr);
      /* central keep, its roof, window rows and the mast with a red pennant */
      add(mesh(keepG(new T.CylinderGeometry(170, 185, 820, 14)), stoneM, s.x, G1 + 410, s.z));
      add(mesh(keepG(new T.ConeGeometry(230, 420, 14)), roofM, s.x, G1 + 1030, s.z));
      var win = [], lv, k;
      for (lv = 0; lv < 3; lv++) for (k = 0; k < 8; k++) {
        ang = k * PI / 4;
        win.push(M(s.x + Math.cos(ang) * 182, G1 + [180, 420, 640][lv], s.z + Math.sin(ang) * 182, 30, 70, 16, PI / 2 - ang));
      }
      inst(boxG, darkM, win);
      add(mesh(keepG(new T.CylinderGeometry(5, 5, 260, 6)), poleM, s.x, G1 + 1370, s.z));
      add(mesh(keepG(new T.PlaneGeometry(170, 110)), flagM, s.x + 85, G1 + 1440, s.z));
    }

    /* ---------- 3. two-tier stone aqueduct striding out over the sea on the right, arcade parallel to the course */
    function shapeBay(halfW, H, r, V, sill) {
      var sh = new T.Shape();
      sh.moveTo(-halfW, 0); sh.lineTo(halfW, 0); sh.lineTo(halfW, H); sh.lineTo(-halfW, H); sh.lineTo(-halfW, 0);
      var hole = new T.Path();
      hole.moveTo(-r, sill); hole.lineTo(r, sill); hole.lineTo(r, sill + V);
      hole.absarc(0, sill + V, r, 0, PI, false);
      hole.lineTo(-r, sill);
      sh.holes.push(hole);
      return sh;
    }
    function aqueduct() {
      var i0 = Math.floor(PL * 0.46), pt = AR[i0], a = AR[Math.max(0, i0 - 2)].p, b = AR[Math.min(PL - 1, i0 + 2)].p;
      var fl = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1, fx = (b[0] - a[0]) / fl, fz = (b[2] - a[2]) / fl;
      var rl = Math.hypot(pt.r[0], pt.r[2]) || 1, ux = pt.r[0] / rl, uz = pt.r[2] / rl;
      var LAT = 10500, bx = pt.p[0] + ux * LAT, bz = pt.p[2] + uz * LAT;
      var X = new T.Vector3(fx, 0, fz), Y = new T.Vector3(0, 1, 0), Z = new T.Vector3().crossVectors(X, Y).normalize();
      var q = new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(X, Y, Z));
      var N = 14, W1 = 520, lower = [], upper = [], decks = [], k, d, cx, cz, gy;
      var skipUpper = { 3: 1, 4: 1, 8: 1 };   /* story: these upper arches have fallen */
      for (k = 0; k < N; k++) {
        d = (k + 0.5) * W1; cx = bx + fx * d; cz = bz + fz * d;
        if (!clear(cx, cz, 360)) continue;   /* bay footprint reaches about 340 from its centre */
        gy = seaAt(cx, cz);
        lower.push(Mq(cx, gy - 80, cz, q, 1, 1, 1));
        decks.push(Mq(cx, gy + 660, cz, q, W1 + 8, 120, 420));
        if (!skipUpper[k]) upper.push(Mq(cx, gy + 720, cz, q, 1, 1, 1));
      }
      if (!lower.length) return;
      var g1 = keepG(new T.ExtrudeGeometry(shapeBay(260, 680, 170, 260, 40), { depth: 260, bevelEnabled: false, curveSegments: 16 }));
      var g2 = keepG(new T.ExtrudeGeometry(shapeBay(220, 460, 130, 200, 40), { depth: 220, bevelEnabled: false, curveSegments: 16 }));
      g1.translate(0, 0, -130); g2.translate(0, 0, -110);
      [g1, g2].forEach(function (g) { var uv = g.attributes.uv; if (uv) for (var q2 = 0; q2 < uv.count; q2++) uv.setXY(q2, uv.getX(q2) / 260, uv.getY(q2) / 260); });
      inst(g1, stoneM, lower);
      inst(keepG(new T.BoxGeometry(1, 1, 1)), stoneM, decks);
      inst(g2, stoneM, upper);
    }

    /* the three landmarks, each anchored on the right side of the course in the mid and far distance */
    /* R is the full reach of each landmark from its centre (talus boulders, foam pool and mist bank included),
       so the clearance test keeps every piece 2600 or more from the course */
    var keepS = spot(0.9, 1, 17000, 1900), mesaS = spot(0.22, 1, 15000, 1900);
    if (mesaS) mesa(mesaS);
    if (keepS) seaKeep(keepS);
    aqueduct();

    if (ctx.addAnimated) ctx.addAnimated(function (t) { for (var q = 0; q < anims.length; q++) anims[q](t); });

    return function () {
      objs.forEach(function (o) { if (o.parent) o.parent.remove(o); if (o.isInstancedMesh && o.dispose) o.dispose(); });
      objs.length = 0;
      geos.forEach(function (g) { try { g.dispose(); } catch (e) {} }); geos.length = 0;
      mats.forEach(function (m) { try { m.dispose(); } catch (e) {} }); mats.length = 0;
      texs.forEach(function (t) { try { t.dispose(); } catch (e) {} }); texs.length = 0;
      anims.length = 0;
    };
  }
})();
