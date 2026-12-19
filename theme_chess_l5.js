/* GRAND CHESSBOARD - detail layer 5: classical architecture. Wraps the base theme 'chess' (load after
   theme_chess.js). Adds, far from the course: four grand tournament halls (stepped stylobate, ten-column
   portico with entablature, dentils and pediment, flanking arcades with gold archivolts and balustrades,
   a monumental front stair), three floating grand staircases that climb to a gated landing, and two
   floating tholos pavilions with gold domes. Ivory and charcoal marble (procedural veined canvas
   textures) with gold trims. All parts are merged per material, so a hall is 3 draw calls and a floating
   piece is 3 draw calls plus a gentle bob. Placement: every footprint is at least ~5000 units (XZ) from
   every track point (all points checked), nothing hovers near the course, nothing is flagged noClear.
   Everything created is disposed by the function the wrapper returns. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'chess') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('chess l5', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  function build(ctx) {
    var T = ctx.THREE || window.THREE, path = ctx.path || [], NP = path.length;
    if (!T || NP < 8) return null;
    var PI = Math.PI, TAU = PI * 2, FLOOR_OFF = -2300, k;
    var rnd = ctx.rnd || Math.random;
    var PX = new Float64Array(NP), PY = new Float64Array(NP), PZ = new Float64Array(NP);
    for (i = 0; i < NP; i++) { PX[i] = path[i].p[0]; PY[i] = path[i].p[1]; PZ[i] = path[i].p[2]; }
    var objs = [], disp = [], live = true, anims = [];
    function keep(o) { disp.push(o); return o; }
    function add(o) { objs.push(o); ctx.add(o); return o; }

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
    var taken = [];
    function pickSpot(minR, maxR, R, sep) {
      for (var tr = 0; tr < 90; tr++) {
        var pi = (rnd() * NP) | 0, a = rnd() * TAU, d = minR + rnd() * (maxR - minR);
        var x = PX[pi] + Math.cos(a) * d, z = PZ[pi] + Math.sin(a) * d, ok = clearOf(x, z, R) && !blocked(x, z, R), q;
        for (q = 0; ok && q < taken.length; q++) { var dx = taken[q].x - x, dz = taken[q].z - z; if (dx * dx + dz * dz < sep * sep) ok = false; }
        if (ok) { var sp = { x: x, z: z }; taken.push(sp); return sp; }
      }
      return null;
    }
    function faceTrack(s) {
      var ni = nearest(s.x, s.z);
      return Math.atan2(PX[ni] - s.x, PZ[ni] - s.z);
    }

    /* ---------- procedural marble: low-frequency veins over soft clouds ---------- */
    function marbleTex(base0, vein, seed, w) {
      try {
        var c = document.createElement('canvas'); c.width = w; c.height = w;
        var g = c.getContext('2d'); if (!g) return null;
        g.fillStyle = base0; g.fillRect(0, 0, w, w);
        var s = seed, r = function () { s = (s * 16807) % 2147483647; return s / 2147483647; }, n, m;
        for (n = 0; n < 60; n++) {   /* soft clouds */
          var cx = r() * w, cy = r() * w, rad = 30 + r() * 110, gr = g.createRadialGradient(cx, cy, 0, cx, cy, rad);
          gr.addColorStop(0, 'rgba(' + vein + ',0.10)'); gr.addColorStop(1, 'rgba(' + vein + ',0)');
          g.fillStyle = gr; g.fillRect(cx - rad, cy - rad, rad * 2, rad * 2);
        }
        g.lineCap = 'round';
        for (n = 0; n < 11; n++) {   /* veins */
          var x = r() * w, y = r() * w, ang = r() * TAU, wd = 0.6 + r() * 1.6;
          g.strokeStyle = 'rgba(' + vein + ',' + (0.18 + r() * 0.3).toFixed(2) + ')'; g.lineWidth = wd;
          g.beginPath(); g.moveTo(x, y);
          for (m = 0; m < 26; m++) { ang += (r() - 0.5) * 0.9; x += Math.cos(ang) * 14; y += Math.sin(ang) * 14; g.lineTo(x, y); }
          g.stroke();
        }
        var tx = keep(new T.CanvasTexture(c)); tx.colorSpace = T.SRGBColorSpace;
        tx.wrapS = tx.wrapT = T.RepeatWrapping; tx.anisotropy = 4;
        return tx;
      } catch (e) { return null; }
    }
    var texI = marbleTex('#f1ebdd', '150,140,120', 12345, 256), texC = marbleTex('#3a3b42', '200,200,215', 777, 256);
    var matI = keep(new T.MeshStandardMaterial({ color: 0xffffff, map: texI, roughness: 0.38, metalness: 0.03 }));
    var matC = keep(new T.MeshStandardMaterial({ color: 0xffffff, map: texC, roughness: 0.28, metalness: 0.08 }));
    var matG = keep(new T.MeshStandardMaterial({ color: 0xd9b24a, emissive: 0x4a3508, roughness: 0.32, metalness: 0.75 }));

    /* ---------- merge buckets ---------- */
    var tM = new T.Matrix4(), tQ = new T.Quaternion(), tE = new T.Euler(), tP = new T.Vector3(), tS = new T.Vector3();
    function Bucket(baseM) {
      this.base = baseM || new T.Matrix4();
      this.p = [[], [], []]; this.n = [[], [], []]; this.u = [[], [], []];
    }
    var MI = 0, MC = 1, MG = 2;
    /* place geo (consumed/disposed) into bucket material slot at pos / euler / scale */
    function put(bk, slot, geo, x, y, z, rx, ry, rz, sx, sy, sz) {
      tE.set(rx || 0, ry || 0, rz || 0); tQ.setFromEuler(tE);
      tP.set(x || 0, y || 0, z || 0); tS.set(sx == null ? 1 : sx, sy == null ? 1 : sy, sz == null ? 1 : sz);
      tM.compose(tP, tQ, tS).premultiply(bk.base);
      var g = geo.index ? geo.toNonIndexed() : geo.clone();
      g.applyMatrix4(tM);
      var pa = g.attributes.position.array, na = g.attributes.normal.array, ua = g.attributes.uv ? g.attributes.uv.array : null, q;
      for (q = 0; q < pa.length; q++) { bk.p[slot].push(pa[q]); bk.n[slot].push(na[q]); }
      var cnt = pa.length / 3;
      for (q = 0; q < cnt; q++) bk.u[slot].push(ua ? ua[q * 2] : 0, ua ? ua[q * 2 + 1] : 0);
      g.dispose(); geo.dispose();
    }
    function box(bk, slot, w, h, d, x, y, z, ry) { put(bk, slot, new T.BoxGeometry(w, h, d), x, y + h / 2, z, 0, ry || 0, 0); }
    function cyl(bk, slot, rt, rb, h, seg, x, y, z) { put(bk, slot, new T.CylinderGeometry(rt, rb, h, seg), x, y + h / 2, z); }
    function finish(bk, parent, shadowless) {
      var mats = [matI, matC, matG], made = [];
      for (var s = 0; s < 3; s++) {
        if (!bk.p[s].length) continue;
        var g = new T.BufferGeometry();
        g.setAttribute('position', new T.Float32BufferAttribute(bk.p[s], 3));
        g.setAttribute('normal', new T.Float32BufferAttribute(bk.n[s], 3));
        g.setAttribute('uv', new T.Float32BufferAttribute(bk.u[s], 2));
        g.computeBoundingSphere();
        var m = new T.Mesh(g, mats[s]); m.frustumCulled = true; m.castShadow = false; m.receiveShadow = false;
        parent.add(m); made.push(m); keep(g);
      }
      bk.p = bk.n = bk.u = null;
      return made;
    }

    /* ---------- architectural elements (local space, y up, front faces +z) ---------- */
    function column(bk, x, y, z, h, r, shaftSlot) {
      box(bk, MC, r * 2.9, r * 0.35, r * 2.9, x, y, z);
      cyl(bk, MI, r * 1.18, r * 1.28, r * 0.28, 20, x, y + r * 0.35, z);
      cyl(bk, MG, r * 1.12, r * 1.12, r * 0.07, 20, x, y + r * 0.63, z);
      cyl(bk, shaftSlot, r * 0.8, r, h, 20, x, y + r * 0.7, z);
      var top = y + r * 0.7 + h;
      cyl(bk, MG, r * 0.92, r * 0.92, r * 0.1, 20, x, top - r * 0.06, z);
      cyl(bk, MI, r * 1.4, r * 0.88, r * 0.45, 20, x, top + r * 0.04, z);
      box(bk, MG, r * 3.0, r * 0.07, r * 3.0, x, top + r * 0.49, z);
      box(bk, MI, r * 2.8, r * 0.26, r * 2.8, x, top + r * 0.56, z);
      return top + r * 0.82;
    }
    var balGeo = null;
    function balusterGeo() {
      if (balGeo) return balGeo;
      var pts = [[0, 0], [0.5, 0], [0.5, 0.08], [0.3, 0.14], [0.22, 0.3], [0.34, 0.5], [0.22, 0.7], [0.2, 0.9], [0.32, 0.96], [0.32, 1], [0, 1]];
      balGeo = new T.LatheGeometry(pts.map(function (p) { return new T.Vector2(p[0], p[1]); }), 8);
      return balGeo;
    }
    function balustrade(bk, x0, x1, y, z, h) {
      var len = Math.abs(x1 - x0), cnt = Math.max(2, Math.round(len / (h * 0.42))), q, g = balusterGeo();
      for (q = 0; q <= cnt; q++) {
        var x = x0 + (x1 - x0) * q / cnt;
        put(bk, MI, g, x, y + h * 0.12, z, 0, 0, 0, h * 0.2, h * 0.7, h * 0.2);
      }
      box(bk, MI, len + h * 0.3, h * 0.12, h * 0.3, (x0 + x1) / 2, y, z);
      box(bk, MG, len + h * 0.36, h * 0.04, h * 0.34, (x0 + x1) / 2, y + h * 0.12, z);
      box(bk, MI, len + h * 0.3, h * 0.14, h * 0.32, (x0 + x1) / 2, y + h * 0.82, z);
      box(bk, MG, len + h * 0.36, h * 0.04, h * 0.36, (x0 + x1) / 2, y + h * 0.96, z);
      box(bk, MC, h * 0.26, h * 0.82, h * 0.26, x0, y + h * 0.12, z); box(bk, MC, h * 0.26, h * 0.82, h * 0.26, x1, y + h * 0.12, z);
      put(bk, MG, new T.SphereGeometry(h * 0.15, 8, 6), x0, y + h * 1.02, z); put(bk, MG, new T.SphereGeometry(h * 0.15, 8, 6), x1, y + h * 1.02, z);
    }
    /* arched wall bay (extruded profile with an arched opening) plus gold archivolt and keystone */
    function archBay(bk, x, y, z, w, h, wall, depth, slot) {
      var o = w / 2 + wall, top = h + w / 2 + wall * 1.6, sh = new T.Shape(), hole = new T.Path(), seg = 14, q;
      sh.moveTo(-o, 0); sh.lineTo(o, 0); sh.lineTo(o, top); sh.lineTo(-o, top); sh.lineTo(-o, 0);
      hole.moveTo(-w / 2, 0); hole.lineTo(-w / 2, h);
      for (q = 1; q <= seg; q++) { var a = PI - PI * q / seg; hole.lineTo(Math.cos(a) * w / 2, h + Math.sin(a) * w / 2); }
      hole.lineTo(w / 2, 0); hole.lineTo(-w / 2, 0);
      sh.holes.push(hole);
      var bv = depth * 0.06;
      put(bk, slot, new T.ExtrudeGeometry(sh, { depth: depth - bv * 2, bevelEnabled: true, bevelThickness: bv, bevelSize: bv * 0.8, bevelSegments: 1, curveSegments: 4 }), x, y, z - depth / 2 + bv);
      var ring = new T.Shape(), rin = w / 2, rout = w / 2 + wall * 0.55;
      for (q = 0; q <= seg; q++) { var a1 = PI * q / seg; (q ? ring.lineTo : ring.moveTo).call(ring, Math.cos(a1) * rout, Math.sin(a1) * rout); }
      for (q = seg; q >= 0; q--) { var a2 = PI * q / seg; ring.lineTo(Math.cos(a2) * rin, Math.sin(a2) * rin); }
      put(bk, MG, new T.ExtrudeGeometry(ring, { depth: depth * 0.2, bevelEnabled: false, curveSegments: 3 }), x, y + h, z + depth / 2 - depth * 0.04);
      box(bk, MG, wall * 0.7, wall * 1.1, depth * 0.3, x, y + h + w / 2 + wall * 0.1, z + depth / 2);
    }
    function pediment(bk, w, h, y, z, depth) {
      var sh = new T.Shape(); sh.moveTo(-w / 2, 0); sh.lineTo(w / 2, 0); sh.lineTo(0, h); sh.lineTo(-w / 2, 0);
      put(bk, MI, new T.ExtrudeGeometry(sh, { depth: depth, bevelEnabled: false }), 0, y, z - depth / 2);
      var t = new T.Shape(), m = w * 0.06; t.moveTo(-w / 2 + m * 2.2, h * 0.12); t.lineTo(w / 2 - m * 2.2, h * 0.12); t.lineTo(0, h - m * 1.5); t.lineTo(-w / 2 + m * 2.2, h * 0.12);
      put(bk, MC, new T.ExtrudeGeometry(t, { depth: depth * 0.35, bevelEnabled: false }), 0, y, z + depth / 2 - depth * 0.02);
      var ang = Math.atan2(h, w / 2), len = Math.hypot(w / 2, h);
      put(bk, MG, new T.BoxGeometry(len, h * 0.045, depth * 1.12), -w / 4, y + h / 2, z, 0, 0, ang);
      put(bk, MG, new T.BoxGeometry(len, h * 0.045, depth * 1.12), w / 4, y + h / 2, z, 0, 0, -ang);
      put(bk, MG, new T.CylinderGeometry(h * 0.16, h * 0.16, depth * 0.1, 24), 0, y + h * 0.36, z + depth * 0.5, PI / 2, 0, 0);
    }

    /* ---------- the grand hall (portico, wings, stair) ---------- */
    function hall(bk, S) {
      var colH = 1250 * S, r = 96 * S, n = 10, sp = 345 * S, w = sp * (n - 1), q, y0 = 0;
      var depth = 1500 * S;
      /* stylobate */
      box(bk, MC, w + 640 * S, 70 * S, depth + 260 * S, 0, 0, 0);
      box(bk, MI, w + 520 * S, 70 * S, depth + 160 * S, 0, 70 * S, 0);
      box(bk, MI, w + 400 * S, 60 * S, depth + 60 * S, 0, 140 * S, 0);
      box(bk, MG, w + 410 * S, 12 * S, depth + 70 * S, 0, 200 * S, 0);
      y0 = 212 * S;
      var zf = depth * 0.34, zb = -depth * 0.12, topY = 0;
      for (q = 0; q < n; q++) {
        topY = column(bk, -w / 2 + q * sp, y0, zf, colH, r, (q % 3 === 1) ? MC : MI);
      }
      for (q = 0; q < n; q += 3) column(bk, -w / 2 + q * sp, y0, zb, colH, r * 0.95, MI);
      /* cella wall with panelled charcoal inset and gold door */
      var cw = w - sp * 1.2;
      box(bk, MI, cw, colH + r * 1.6, 160 * S, 0, y0, -depth * 0.36);
      for (q = 0; q < 5; q++) box(bk, MC, cw / 5 - 80 * S, colH * 0.62, 20 * S, -cw / 2 + (q + 0.5) * cw / 5, y0 + colH * 0.22, -depth * 0.36 + 88 * S);
      /* entablature */
      var ey = topY, ew = w + r * 4;
      box(bk, MI, ew, 150 * S, depth * 0.62, 0, ey, (zf + zb) / 2 - 40 * S);
      box(bk, MG, ew + 20 * S, 18 * S, depth * 0.62 + 20 * S, 0, ey + 150 * S, (zf + zb) / 2 - 40 * S);
      box(bk, MC, ew, 170 * S, depth * 0.62 - 20 * S, 0, ey + 168 * S, (zf + zb) / 2 - 40 * S);
      for (q = 0; q < 14; q++) box(bk, MG, 46 * S, 110 * S, 14 * S, -ew / 2 + (q + 0.5) * ew / 14, ey + 196 * S, zf + 96 * S);
      box(bk, MI, ew + 90 * S, 50 * S, depth * 0.62 + 140 * S, 0, ey + 338 * S, (zf + zb) / 2 - 40 * S);
      for (q = 0; q < 40; q++) box(bk, MG, 16 * S, 22 * S, 16 * S, -ew / 2 - 20 * S + q * (ew + 40 * S) / 39, ey + 316 * S, zf + 130 * S);
      box(bk, MG, ew + 110 * S, 14 * S, depth * 0.62 + 160 * S, 0, ey + 388 * S, (zf + zb) / 2 - 40 * S);
      pediment(bk, ew + 70 * S, 430 * S, ey + 402 * S, zf + 40 * S, 180 * S);
      /* acroteria */
      cyl(bk, MG, 0, 40 * S, 120 * S, 8, 0, ey + 402 * S + 430 * S, zf + 40 * S);
      cyl(bk, MG, 0, 28 * S, 90 * S, 8, -ew / 2 - 30 * S, ey + 402 * S, zf + 40 * S);
      cyl(bk, MG, 0, 28 * S, 90 * S, 8, ew / 2 + 30 * S, ey + 402 * S, zf + 40 * S);
      /* wings: arcades with balustrade roof terrace */
      var bays = 4, bw = 330 * S, bh = 640 * S, wall = 80 * S, bd = 360 * S, side, bi;
      for (side = -1; side <= 1; side += 2) {
        var x0 = side * (w / 2 + 560 * S), pitch = bw + wall * 2 - 8 * S;
        for (bi = 0; bi < bays; bi++) {
          var cx = x0 + side * (bi * pitch + pitch / 2);
          archBay(bk, cx, 212 * S, zf - 60 * S, bw, bh, wall, bd, (bi % 2) ? MI : MI);
          box(bk, MC, bw + wall * 2 - 20 * S, bh + bw / 2 + wall * 1.6, 60 * S, cx, 212 * S, zf - 60 * S - bd / 2 - 20 * S);
        }
        var wl = bays * pitch, xa = x0, xb = x0 + side * wl, mid = (xa + xb) / 2, ty = 212 * S + bh + bw / 2 + wall * 1.6;
        box(bk, MI, wl + 60 * S, 70 * S, bd + 80 * S, mid, ty, zf - 60 * S);
        box(bk, MG, wl + 70 * S, 10 * S, bd + 90 * S, mid, ty + 70 * S, zf - 60 * S);
        balustrade(bk, xa, xb, ty + 80 * S, zf - 60 * S + bd / 2 - 20 * S, 150 * S);
        box(bk, MC, wl, 20 * S, bd * 0.95, mid, 205 * S, zf - 60 * S);
        /* end tower finial */
        var ex = xb + side * 90 * S;
        box(bk, MC, 170 * S, ty - 200 * S + 70 * S, bd + 80 * S, ex, 200 * S, zf - 60 * S);
        cyl(bk, MI, 80 * S, 100 * S, 70 * S, 12, ex, ty + 70 * S, zf - 60 * S);
        cyl(bk, MG, 0, 80 * S, 200 * S, 12, ex, ty + 140 * S, zf - 60 * S);
      }
      /* monumental front stair with cheek walls and gold-capped plinths */
      var steps = 12, rise = 18 * S, run = 52 * S, sw = sp * 3.6, sz = zf + 260 * S;
      for (q = 0; q < steps; q++) {
        box(bk, (q % 4 === 3) ? MC : MI, sw, rise * (q + 1) * 0.9, run, 0, 0, sz + (steps - 1 - q) * run);
        box(bk, MG, sw + 6 * S, 4 * S, 8 * S, 0, rise * (q + 1) * 0.9, sz + (steps - 1 - q) * run + run / 2 - 4 * S);
      }
      for (side = -1; side <= 1; side += 2) {
        box(bk, MC, 60 * S, rise * steps * 0.9 + 140 * S, run * steps + 40 * S, side * (sw / 2 + 30 * S), 0, sz + run * (steps - 1) / 2);
        box(bk, MG, 76 * S, 10 * S, run * steps + 52 * S, side * (sw / 2 + 30 * S), rise * steps * 0.9 + 140 * S, sz + run * (steps - 1) / 2);
        box(bk, MI, 130 * S, 120 * S, 130 * S, side * (sw / 2 + 30 * S), rise * steps * 0.9 + 150 * S, sz + run * (steps - 1) + 40 * S);
        put(bk, MG, new T.SphereGeometry(70 * S, 12, 8), side * (sw / 2 + 30 * S), rise * steps * 0.9 + 340 * S, sz + run * (steps - 1) + 40 * S);
      }
    }

    /* ---------- floating grand staircase to a gated landing ---------- */
    function stairs(bk, S) {
      var steps = 26, rise = 46 * S, run = 78 * S, sw = 560 * S, q, side;
      var len = steps * run, H = steps * rise, ang = Math.atan2(rise, run);
      for (q = 0; q < steps; q++) {
        var y = q * rise, z = -len / 2 + q * run;
        box(bk, MI, sw, rise * 1.55, run, 0, y, z);
        box(bk, MG, sw + 4 * S, 5 * S, 10 * S, 0, y + rise * 1.55, z + run / 2 - 5 * S);
        if (q % 5 === 4) box(bk, MC, sw * 0.5, 4 * S, run * 1.01, 0, y + rise * 1.55, z);
      }
      var sl = Math.hypot(len, H);
      for (side = -1; side <= 1; side += 2) {
        var sx = side * (sw / 2 + 26 * S);
        put(bk, MC, new T.BoxGeometry(52 * S, rise * 2.4, sl + 60 * S), sx, H / 2 - len * 0 + rise * 0.4, 0, -ang, 0, 0);
        put(bk, MG, new T.BoxGeometry(60 * S, 12 * S, sl + 80 * S), sx, H / 2 + rise * 0.4 + rise * 1.2 + 6 * S, 0, -ang, 0, 0);
        for (q = 0; q <= steps; q += 2) {
          var zq = -len / 2 + q * run, yq = q * rise;
          put(bk, MI, balusterGeo(), sx, yq + rise * 1.2, zq, 0, 0, 0, 60 * S, 230 * S, 60 * S);
        }
        put(bk, MG, new T.BoxGeometry(46 * S, 14 * S, sl), sx, H / 2 + rise * 1.55 + 220 * S, 0, -ang, 0, 0);
      }
      /* landing and gate */
      var ly = H + rise * 1.55, lz = len / 2 + 330 * S;
      box(bk, MC, sw + 160 * S, 60 * S, 660 * S, 0, ly - 60 * S, lz);
      box(bk, MI, sw + 120 * S, 50 * S, 620 * S, 0, ly - 10 * S, lz);
      box(bk, MG, sw + 130 * S, 8 * S, 630 * S, 0, ly + 40 * S, lz);
      var gy = ly + 48 * S, gz = lz + 120 * S;
      var gTop = column(bk, -sw / 2 + 60 * S, gy, gz, 760 * S, 62 * S, MI);
      column(bk, sw / 2 - 60 * S, gy, gz, 760 * S, 62 * S, MI);
      archBay(bk, 0, gy, gz, sw - 270 * S, 520 * S, 70 * S, 180 * S, MI);
      box(bk, MI, sw + 40 * S, 70 * S, 220 * S, 0, gTop, gz);
      box(bk, MG, sw + 56 * S, 12 * S, 236 * S, 0, gTop + 70 * S, gz);
      box(bk, MG, 22 * S, 130 * S, 22 * S, 0, gTop + 82 * S, gz); put(bk, MG, new T.SphereGeometry(44 * S, 10, 8), 0, gTop + 240 * S, gz);
      balustrade(bk, -sw / 2 - 60 * S, -sw / 2 + 200 * S, ly + 40 * S, lz + 310 * S, 120 * S);
      balustrade(bk, sw / 2 - 200 * S, sw / 2 + 60 * S, ly + 40 * S, lz + 310 * S, 120 * S);
      /* underside: carved inverted marble mass with a gold band */
      var ucx = 0, ucz = 0;
      put(bk, MC, new T.CylinderGeometry(sw * 0.62, 60 * S, 760 * S, 7), ucx, -380 * S, lz * 0.2, 0, 0.3, 0, 1, 1, 3.4);
      put(bk, MG, new T.CylinderGeometry(sw * 0.63, sw * 0.62, 24 * S, 7), ucx, -16 * S, lz * 0.2, 0, 0.3, 0, 1, 1, 3.4);
    }

    /* ---------- floating tholos pavilion ---------- */
    function tholos(bk, S) {
      var R = 640 * S, n = 12, q, r = 58 * S, colH = 640 * S;
      cyl(bk, MC, R + 330 * S, R + 380 * S, 70 * S, 24, 0, 0, 0);
      cyl(bk, MI, R + 260 * S, R + 300 * S, 70 * S, 24, 0, 70 * S, 0);
      cyl(bk, MG, R + 210 * S, R + 210 * S, 10 * S, 24, 0, 140 * S, 0);
      var top = 0;
      for (q = 0; q < n; q++) {
        var a = q / n * TAU;
        top = column(bk, Math.cos(a) * R, 150 * S, Math.sin(a) * R, colH, r, (q % 2) ? MC : MI);
      }
      cyl(bk, MI, R + 110 * S, R + 110 * S, 120 * S, 24, 0, top, 0);
      cyl(bk, MG, R + 124 * S, R + 124 * S, 16 * S, 24, 0, top + 120 * S, 0);
      cyl(bk, MC, R + 90 * S, R + 90 * S, 70 * S, 24, 0, top + 136 * S, 0);
      var dome = new T.SphereGeometry(R + 50 * S, 24, 12, 0, TAU, 0, PI / 2);
      put(bk, MI, dome, 0, top + 206 * S, 0, 0, 0, 0, 1, 0.92, 1);
      for (q = 0; q < 8; q++) {
        var da = q / 8 * TAU, rib = new T.TorusGeometry(R + 54 * S, 7 * S, 4, 20, PI);
        put(bk, MG, rib, 0, top + 206 * S, 0, 0, da, 0, 1, 0.92, 1);
      }
      cyl(bk, MG, 24 * S, 60 * S, 150 * S, 10, 0, top + 206 * S + (R + 50 * S) * 0.92 - 20 * S, 0);
      put(bk, MG, new T.SphereGeometry(52 * S, 12, 8), 0, top + 206 * S + (R + 50 * S) * 0.92 + 140 * S, 0);
      put(bk, MC, new T.CylinderGeometry(R + 330 * S, 40 * S, 900 * S, 9), 0, -450 * S, 0, 0, 0.2, 0);
      put(bk, MG, new T.CylinderGeometry(R + 332 * S, R + 330 * S, 22 * S, 9), 0, -10 * S, 0, 0, 0.2, 0);
    }

    /* ---------- place everything ---------- */
    var made = [];
    function groundSite(builder, S, extent) {
      var s = pickSpot(10000 + extent * 0.5, 19000, 2800 + extent, extent * 1.3); if (!s) return;
      var yaw = faceTrack(s), ni = nearest(s.x, s.z);
      var bk = new Bucket(new T.Matrix4().makeRotationY(yaw).setPosition(s.x, PY[ni] + FLOOR_OFF, s.z));
      builder(bk, S);
      made = made.concat(finish(bk, { add: function (m) { add(m); } }));
    }
    function floatSite(builder, S, extent, lift) {
      var s = pickSpot(8000 + extent * 0.5, 17000, 2800 + extent, extent * 1.3); if (!s) return;
      var ni = nearest(s.x, s.z), yaw = rnd() * TAU, grp = new T.Group();
      var bk = new Bucket(new T.Matrix4());
      builder(bk, S);
      finish(bk, grp);
      grp.position.set(s.x, PY[ni] + FLOOR_OFF + lift, s.z); grp.rotation.y = yaw;
      add(grp);
      var by = grp.position.y, ph = rnd() * TAU, bs = 0.12 + rnd() * 0.06, bamp = 60 + rnd() * 40, ry = yaw;
      anims.push(function (t) {
        if (!live) return;
        grp.position.y = by + Math.sin(t * bs + ph) * bamp;
        grp.rotation.y = ry + Math.sin(t * 0.05 + ph) * 0.05;
      });
    }
    groundSite(hall, 1.35, 4600*1.35);
    groundSite(hall, 1.15, 4600*1.15);
    groundSite(hall, 1.5, 4600*1.5);
    groundSite(hall, 1.25, 4600*1.25);
    floatSite(stairs, 1.7, 1800*1.7, 4200 + rnd() * 800);
    floatSite(stairs, 1.4, 1800*1.4, 3200 + rnd() * 800);
    floatSite(stairs, 2.0, 1800*2.0, 5400 + rnd() * 900);
    floatSite(tholos, 1.6, 1200*1.6, 3800 + rnd() * 700);
    floatSite(tholos, 1.3, 1200*1.3, 5200 + rnd() * 700);
    if (balGeo) { balGeo.dispose(); balGeo = null; }
    anims.forEach(function (f) { ctx.addAnimated && ctx.addAnimated(f); });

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
