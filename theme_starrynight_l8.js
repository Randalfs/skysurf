/* INSIDE A VAN GOGH - detail layer 8 (iconic motifs), wrapped around the base theme 'starrynight'.
   Adds, all hand-built and painted in the post-impressionist manner (impasto dashes, dark cobalt contours):
   giant twisted flame cypresses (lobed, swirl-striped, dark blue outline shell), golden wheat fields (painted stroke
   ground plus thousands of leaning ribbon strokes in ochre, green and blue, swaying in a shader), a few crows circling,
   fields of big painterly sunflowers, two cafe-terrace-at-night buildings (painted yellow facade, striped awning,
   lanterns with concentric Van Gogh halos, tables) and an old stone bridge over a flowing blue river.
   Every item stays at least 2600 units sideways from every track point (all points, folds included) and
   is never put over the course. Everything is disposed when the theme is left. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'starrynight') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('starrynight l8', e); }
    return function () { try { if (typeof d1 === 'function') d1(); } catch (e) {} try { if (typeof d2 === 'function') d2(); } catch (e) {} };
  };

  var PI = Math.PI, TAU = PI * 2, HW = 16000, CLR = 2650;
  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function cv(w, h) {
    try { var c = document.createElement('canvas'); c.width = w; c.height = h; var g = c.getContext('2d'); return g ? { c: c, g: g } : null; } catch (e) { return null; }
  }
  function hex(n) { var s = n.toString(16); while (s.length < 6) s = '0' + s; return '#' + s; }

  /* ---- painting helpers (2D canvas) ---- */
  function dash(g, x, y, len, ang, w, col) {
    g.strokeStyle = typeof col === 'number' ? hex(col) : col; g.lineWidth = w; g.lineCap = 'round';
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(ang) * len, y + Math.sin(ang) * len); g.stroke();
  }
  function paintRect(g, r, x0, y0, x1, y1, pal, n, len, ang, w) {
    g.save(); g.beginPath(); g.rect(x0, y0, x1 - x0, y1 - y0); g.clip();
    for (var k = 0; k < n; k++) dash(g, x0 + r() * (x1 - x0), y0 + r() * (y1 - y0), len * (0.5 + r()), ang + (r() - 0.5) * 0.7, w * (0.6 + r() * 0.8), pal[(r() * pal.length) | 0]);
    g.restore();
  }
  function contour(g, r, pts, w, col, close) {
    var n = pts.length, e = close ? n : n - 1, q;
    for (q = 0; q < e; q++) {
      var a = pts[q], b = pts[(q + 1) % n], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.sqrt(dx * dx + dy * dy), ang = Math.atan2(dy, dx), s = 0;
      while (s < L) {
        var sl = Math.min(L - s, 14 + r() * 14), j = (r() - 0.5) * 2.2;
        dash(g, a[0] + dx * s / L - dy / L * j, a[1] + dy * s / L + dx / L * j, sl * 1.12, ang + (r() - 0.5) * 0.12, w * (0.8 + r() * 0.5), col);
        s += sl * 0.85;
      }
    }
  }

  function build(ctx) {
    var T = ctx.THREE || window.THREE, AR = ctx.path || [], M = AR.length;
    if (!T || !ctx.scene || M < 8 || typeof ctx.add !== 'function') return null;
    var rnd = prng(88017), alive = true, disp = [], objs = [], anim = [], k, j, i2;
    function keep(x) { disp.push(x); return x; }
    function add(x) {
      x.traverse(function (o) { o.userData.noBatch = 1; o.frustumCulled = false; });
      ctx.add(x); objs.push(x); return x;
    }
    var uT = { value: 0 };

    var PX = new Float64Array(M), PZ = new Float64Array(M);
    for (i2 = 0; i2 < M; i2++) { PX[i2] = AR[i2].p[0]; PZ[i2] = AR[i2].p[2]; }
    function clear(x, z, rr) {
      var r2 = rr * rr;
      for (var n = 0; n < M; n++) { var dx = PX[n] - x, dz = PZ[n] - z; if (dx * dx + dz * dz < r2) return false; }
      return true;
    }
    function nearest(x, z) {
      var best = 0, bd = 1e30;
      for (var n = 0; n < M; n++) { var dx = PX[n] - x, dz = PZ[n] - z, d = dx * dx + dz * dz; if (d < bd) { bd = d; best = n; } }
      return best;
    }
    /* same painted valley floor the base theme draws: 1600 under the course, sagging towards the edges */
    function floorAt(x, z) {
      var fq = Math.min(M - 1, Math.round(nearest(x, z) / 3) * 3), Q = AR[fq];
      var lat = (x - Q.p[0]) * Q.r[0] + (z - Q.p[2]) * Q.r[2], fs = Math.max(-1, Math.min(1, lat / HW));
      return Q.p[1] - 1600 - Math.abs(fs) * 600 + (Math.sin(fq * 0.37 + fs * 5) + Math.sin(fq * 0.11 - fs * 9)) * 180;
    }
    function spot(lat0, lat1, rr) {
      for (var t = 0; t < 40; t++) {
        var ix = (rnd() * M) | 0, pt = AR[ix], side = rnd() < 0.5 ? -1 : 1, lat = side * (lat0 + rnd() * (lat1 - lat0));
        var x = pt.p[0] + pt.r[0] * lat, z = pt.p[2] + pt.r[2] * lat;
        if (clear(x, z, rr)) return { x: x, z: z, idx: ix, pt: pt, y: floorAt(x, z) };
      }
      return null;
    }
    function tangent(ix) {
      var a = AR[Math.max(0, ix - 2)].p, b = AR[Math.min(M - 1, ix + 2)].p, dx = b[0] - a[0], dz = b[2] - a[2], L = Math.sqrt(dx * dx + dz * dz) || 1;
      return [dx / L, dz / L];
    }
    var dm = new T.Object3D(), col = new T.Color();

    function mkGeo(pos, cols, idx) {
      var g = keep(new T.BufferGeometry());
      g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      if (cols) g.setAttribute('color', new T.Float32BufferAttribute(cols, 3));
      if (idx) g.setIndex(idx);
      g.computeVertexNormals(); return g;
    }
    /* wind sway injected into a standard material: leaning grows with local height squared */
    function swayMat(m, amp) {
      var uA = { value: amp };
      m.onBeforeCompile = function (s) {
        s.uniforms.uT = uT; s.uniforms.uAmp = uA;
        s.vertexShader = 'uniform float uT; uniform float uAmp;\n' + s.vertexShader.replace('#include <begin_vertex>',
          '#include <begin_vertex>\n#ifdef USE_INSTANCING\n float ph = instanceMatrix[3].x * 0.0013 + instanceMatrix[3].z * 0.0011;\n#else\n float ph = 0.0;\n#endif\n' +
          ' float hh = position.y * position.y;\n transformed.x += sin(uT * 1.7 + ph) * uAmp * hh;\n transformed.z += cos(uT * 1.3 + ph * 1.4) * uAmp * 0.6 * hh;');
      };
      return m;
    }

    /* ================= 1. flame cypresses ================= */
    function cypressGeo(seed, bend, outline) {
      var r = prng(seed), ph = r() * TAU, R = 64, S = 30, pos = [], cl = [], ix = [], c = new T.Color(), jj, ii;
      for (jj = 0; jj <= R; jj++) {
        var t = jj / R, p = Math.pow(t, 0.62), rad = Math.pow(Math.max(0, Math.sin(PI * p)), 0.75) * (1 - 0.12 * t);
        var cx = bend * t * t + 0.035 * Math.sin(t * 5 + ph) * t, cz = 0.03 * Math.sin(t * 3.7 + ph * 2) * t;
        var yy = t + 0.012 * Math.sin(t * 9 + ph);
        for (ii = 0; ii <= S; ii++) {
          var a = ii / S * TAU;
          var lobe = 1 + 0.2 * Math.sin(3 * a + t * 11 + ph) * (0.35 + t * 0.8) + 0.09 * Math.sin(5 * a - t * 19 + ph * 1.7) + 0.06 * Math.sin(a * 2 + t * 4);
          var rr = 0.085 * rad * lobe + (outline ? 0.013 * Math.sqrt(rad) : 0);
          pos.push(cx + Math.cos(a) * rr, yy + (outline && jj === R ? 0.01 : 0), cz + Math.sin(a) * rr * 0.85);
          var s1 = Math.sin(a * 5 + t * 16 + ph + 2.2 * Math.sin(t * 5 + a * 2)), s2 = Math.sin(a * 11 - t * 29 + ph);
          var h = s1 > 0.78 ? 0x4a8a48 : s1 > 0.3 ? 0x265a3a : s1 < -0.72 ? 0x16345a : 0x0d2417;
          if (s2 > 0.92) h = 0x070d09; else if (s2 < -0.93 && t > 0.15) h = 0x3a6f3a;
          c.setHex(h); cl.push(c.r, c.g, c.b);
        }
      }
      for (jj = 0; jj < R; jj++) for (ii = 0; ii < S; ii++) {
        var a0 = jj * (S + 1) + ii, b0 = a0 + 1, c0 = a0 + S + 1, d0 = c0 + 1;
        ix.push(a0, c0, b0, b0, c0, d0);
      }
      return mkGeo(pos, cl, ix);
    }
    var cyMat = keep(new T.MeshLambertMaterial({ vertexColors: true }));
    var cyOut = keep(new T.MeshBasicMaterial({ color: 0x14226c, side: T.BackSide }));
    var cyVar = [], cyN = [0, 0, 0], cyList = [];
    for (k = 0; k < 3; k++) {
      var bnd = [0.1, -0.13, 0.05][k];
      cyVar.push({ g: cypressGeo(310 + k * 17, bnd, false), o: cypressGeo(310 + k * 17, bnd, true) });
    }
    var NCY = 16, cyMesh = [], cyOutMesh = [];
    for (k = 0; k < 3; k++) {
      cyMesh.push(new T.InstancedMesh(cyVar[k].g, cyMat, NCY)); cyOutMesh.push(new T.InstancedMesh(cyVar[k].o, cyOut, NCY));
    }
    function placeCy(x, z, y, H, v, yaw) {
      if (cyN[v] >= NCY) return;
      cyList.push({ x: x, z: z, y: y - 60, H: H, v: v, yaw: yaw, ph: rnd() * 6, n: cyN[v]++ });
    }
    for (k = 0; k < 11; k++) {
      var cs = spot(3000, 7500, 2950); if (!cs) continue;
      var H0 = 2300 + rnd() * 1500, v0 = (rnd() * 3) | 0;
      placeCy(cs.x, cs.z, cs.y, H0, v0, rnd() * TAU);
      if (rnd() < 0.6) {      /* a companion beside it, like the pairs in the paintings */
        var ox = cs.x + (rnd() - 0.5) * 900, oz = cs.z + (rnd() - 0.5) * 900;
        if (clear(ox, oz, 2950)) placeCy(ox, oz, floorAt(ox, oz), H0 * (0.55 + rnd() * 0.3), (v0 + 1) % 3, rnd() * TAU);
      }
    }
    for (k = 0; k < 3; k++) { cyMesh[k].count = cyN[k]; cyOutMesh[k].count = cyN[k]; add(cyOutMesh[k]); add(cyMesh[k]); }
    function cyUpdate(t) {
      for (var q = 0; q < cyList.length; q++) {
        var C = cyList[q], sw = Math.sin(t * 0.9 + C.ph) * 0.018;
        dm.rotation.set(0, C.yaw, sw); dm.position.set(C.x, C.y, C.z); dm.scale.set(C.H, C.H, C.H); dm.updateMatrix();
        cyMesh[C.v].setMatrixAt(C.n, dm.matrix); cyOutMesh[C.v].setMatrixAt(C.n, dm.matrix);
      }
      for (var v = 0; v < 3; v++) { cyMesh[v].instanceMatrix.needsUpdate = true; cyOutMesh[v].instanceMatrix.needsUpdate = true; }
    }
    cyUpdate(0);
    anim.push(cyUpdate);

    /* ================= 2. wheat fields ================= */
    var fieldTex = null, fo = cv(512, 512);
    if (fo) {
      var fg = fo.g, fr = prng(5);
      fg.fillStyle = hex(0xd9a92c); fg.fillRect(0, 0, 512, 512);
      var wp = [0xf2cf5a, 0xe8b93a, 0xc98a22, 0xffe27a, 0xb8741a, 0xf0c040];
      for (k = 0; k < 900; k++) {
        var wx = fr() * 512, wy = fr() * 512, wa = 0.9 * Math.sin(wx * 0.012) + 0.7 * Math.sin(wy * 0.02) + (fr() - 0.5) * 0.4, wc = wp[(fr() * wp.length) | 0];
        if (fr() < 0.14) wc = [0x6f9a3a, 0x4f8a4a, 0x3f6fb0][(fr() * 3) | 0];
        for (j = -1; j <= 1; j++) for (var jj2 = -1; jj2 <= 1; jj2++) if ((wx + j * 512 > -30 && wx + j * 512 < 540) && (wy + jj2 * 512 > -30 && wy + jj2 * 512 < 540)) dash(fg, wx + j * 512, wy + jj2 * 512, 24 + fr() * 36, wa, 7 + fr() * 8, wc);
      }
      for (k = 0; k < 90; k++) dash(fg, fr() * 512, fr() * 512, 14 + fr() * 20, fr() * TAU, 3.5, 0x1b2a78);
      fieldTex = keep(new T.CanvasTexture(fo.c)); fieldTex.wrapS = fieldTex.wrapT = T.RepeatWrapping; fieldTex.colorSpace = T.SRGBColorSpace; fieldTex.anisotropy = 4;
    }
    var fields = [], fpos = [], fuv = [], fix = [], fvc = 0;
    for (k = 0; k < 14 && fields.length < 4; k++) {
      var fs0 = spot(3700, 7000, 3000); if (!fs0) continue;
      var tg = tangent(fs0.idx), fw = 2300 + rnd() * 700, fd = 1700 + rnd() * 500, ok = true, gx, gz;
      var fa = [tg[0], tg[1]], fb = [-tg[1], tg[0]];
      for (gx = -1; gx <= 1 && ok; gx += 0.5) for (gz = -1; gz <= 1 && ok; gz += 0.5)
        if (!clear(fs0.x + fa[0] * gx * fw * 0.5 + fb[0] * gz * fd * 0.5, fs0.z + fa[1] * gx * fw * 0.5 + fb[1] * gz * fd * 0.5, CLR + 150)) ok = false;
      if (!ok) continue;
      var tooNear = false; for (j = 0; j < fields.length; j++) { var ddx = fields[j].x - fs0.x, ddz = fields[j].z - fs0.z; if (ddx * ddx + ddz * ddz < 4200 * 4200) tooNear = true; }
      if (tooNear) continue;
      fields.push({ x: fs0.x, z: fs0.z, a: fa, b: fb, w: fw, d: fd });
    }
    if (fields.length) {
      var GX = 11, GZ = 9;
      for (k = 0; k < fields.length; k++) {
        var F = fields[k], v0f = fvc;
        for (j = 0; j < GZ; j++) for (var ii2 = 0; ii2 < GX; ii2++) {
          var u = ii2 / (GX - 1) - 0.5, v = j / (GZ - 1) - 0.5;
          var px = F.x + F.a[0] * u * F.w + F.b[0] * v * F.d, pz = F.z + F.a[1] * u * F.w + F.b[1] * v * F.d;
          fpos.push(px, floorAt(px, pz) + 70, pz); fuv.push(u * F.w / 900, v * F.d / 900); fvc++;
        }
        for (j = 0; j < GZ - 1; j++) for (var ii3 = 0; ii3 < GX - 1; ii3++) {
          var q0 = v0f + j * GX + ii3, q1 = q0 + 1, q2 = q0 + GX, q3 = q2 + 1; fix.push(q0, q2, q1, q1, q2, q3);
        }
      }
      var fgeo = keep(new T.BufferGeometry());
      fgeo.setAttribute('position', new T.Float32BufferAttribute(fpos, 3)); fgeo.setAttribute('uv', new T.Float32BufferAttribute(fuv, 2)); fgeo.setIndex(fix); fgeo.computeVertexNormals();
      var fmat = keep(new T.MeshLambertMaterial({ map: fieldTex, color: 0xffffff, side: T.DoubleSide }));
      add(new T.Mesh(fgeo, fmat));

      /* blade geometry: tapered, bent ribbon of unit height and unit base width */
      var bp = [], bi = [], BS = 4;
      for (j = 0; j <= BS; j++) { var by = j / BS, bw = 0.5 * (1 - by * 0.92), bz = 0.22 * by * by; bp.push(-bw, by, bz, bw, by, bz); }
      for (j = 0; j < BS; j++) { var o0 = j * 2; bi.push(o0, o0 + 1, o0 + 2, o0 + 1, o0 + 3, o0 + 2); }
      var bgeo = mkGeo(bp, null, bi);
      var bmat = keep(swayMat(new T.MeshLambertMaterial({ color: 0xffffff, side: T.DoubleSide }), 0.16));
      var NB = fields.length * 1800, blades = new T.InstancedMesh(bgeo, bmat, NB), nb = 0;
      dm.rotation.order = 'YXZ';
      var bpal = [0xe8b93a, 0xf2cf5a, 0xd9a22c, 0xc98a22, 0xffe27a, 0xf0c040];
      for (k = 0; k < fields.length; k++) {
        var F2 = fields[k];
        for (j = 0; j < 1800; j++) {
          var u2 = rnd() - 0.5, v2 = rnd() - 0.5;
          var bx = F2.x + F2.a[0] * u2 * F2.w + F2.b[0] * v2 * F2.d, bz2 = F2.z + F2.a[1] * u2 * F2.w + F2.b[1] * v2 * F2.d;
          var flow = 0.9 * Math.sin(bx * 0.0006 + bz2 * 0.0004) + 0.7 * Math.sin(bz2 * 0.0009 - bx * 0.0003);
          var hgt = 200 + rnd() * 200;
          dm.position.set(bx, floorAt(bx, bz2) + 50, bz2); dm.rotation.set(0.25 + rnd() * 0.45, flow + (rnd() - 0.5) * 0.5, 0);
          dm.scale.set(45 + rnd() * 40, hgt, 1); dm.updateMatrix(); blades.setMatrixAt(nb, dm.matrix);
          var rr2 = rnd(), hc = bpal[(rnd() * bpal.length) | 0];
          if (rr2 < 0.16) hc = [0x6f9a3a, 0x4f8a4a, 0x8aae48][(rnd() * 3) | 0]; else if (rr2 < 0.23) hc = [0x3f6fb0, 0x2a4f9a][(rnd() * 2) | 0];
          else if (rr2 < 0.27) hc = 0x182a7c; else if (rr2 < 0.3) hc = 0xf6ecc0;
          col.setHex(hc); blades.setColorAt(nb, col); nb++;
        }
      }
      blades.count = nb; blades.instanceMatrix.needsUpdate = true; if (blades.instanceColor) blades.instanceColor.needsUpdate = true;
      add(blades);
      dm.rotation.order = 'XYZ';

      /* crows circling over the first fields */
      var crowGeo = keep(new T.BufferGeometry());
      crowGeo.setAttribute('position', new T.Float32BufferAttribute([0, 0, 1.3, -1.7, 0.7, -0.9, 0, 0, -0.3, 0, 0, 1.3, 0, 0, -0.3, 1.7, 0.7, -0.9], 3));
      var crowMat = keep(new T.MeshBasicMaterial({ color: 0x0b0e1c, side: T.DoubleSide }));
      var crowF = [], NCF = Math.min(2, fields.length);
      for (k = 0; k < NCF; k++) crowF.push({ x: fields[k].x, z: fields[k].z, y: floorAt(fields[k].x, fields[k].z) + 650, R: 420 + rnd() * 280, sp: 0.3 + rnd() * 0.15, ph: rnd() * 9 });
      var BPF = 7, crows = new T.InstancedMesh(crowGeo, crowMat, NCF * BPF);
      add(crows);
      anim.push(function (t) {
        var n = 0;
        for (var f = 0; f < crowF.length; f++) {
          var C = crowF[f];
          for (var b = 0; b < BPF; b++) {
            var a = t * C.sp + b * 0.9 + C.ph, rr = C.R * (1 + 0.15 * Math.sin(b * 2.1));
            dm.position.set(C.x + Math.cos(a) * rr, C.y + Math.sin(t * 0.5 + b * 1.7) * 60 + b * 14, C.z + Math.sin(a) * rr * 0.8);
            dm.rotation.set(0, -a, 0); dm.scale.set(24, 24 * (0.25 + 0.9 * (0.5 + 0.5 * Math.sin(t * 6 + b * 1.9))), 24); dm.updateMatrix();
            crows.setMatrixAt(n++, dm.matrix);
          }
        }
        crows.instanceMatrix.needsUpdate = true;
      });
    }

    /* ================= 3. sunflowers ================= */
    function sunflowerGeo() {
      var pos = [], cl = [], ix = [], c = new T.Color(), r = prng(77);
      function vtx(x, y, z, h) { c.setHex(h); pos.push(x, y, z); cl.push(c.r, c.g, c.b); return pos.length / 3 - 1; }
      var n, a, q;
      /* stem */
      var SR = 8, SS = 6, H = 0.92;
      for (n = 0; n <= SR; n++) { var sy = n / SR * H, sx = 0.07 * Math.pow(sy / H, 2); for (q = 0; q < SS; q++) { a = q / SS * TAU; vtx(sx + Math.cos(a) * 0.014, sy, Math.sin(a) * 0.014, q % 2 ? 0x2d5a2a : 0x558a2e); } }
      for (n = 0; n < SR; n++) for (q = 0; q < SS; q++) { var s0 = n * SS + q, s1 = n * SS + (q + 1) % SS; ix.push(s0, s0 + SS, s1, s1, s0 + SS, s1 + SS); }
      /* leaves */
      for (n = 0; n < 3; n++) {
        var ly = 0.2 + n * 0.17, la = n * 2.1 + 0.4, lx = 0.07 * Math.pow(ly / H, 2), ca = Math.cos(la), sa = Math.sin(la), L = 0.2 - n * 0.025;
        var l0 = vtx(lx, ly, 0, 0x2d5a2a), l1 = vtx(lx + ca * L * 0.4 - sa * 0.07, ly + 0.07, sa * L * 0.4 + ca * 0.07, 0x4f8a2e), l2 = vtx(lx + ca * L, ly - 0.01, sa * L, 0x7aaa3a), l3 = vtx(lx + ca * L * 0.4 + sa * 0.07, ly + 0.05, sa * L * 0.4 - ca * 0.07, 0x3d6f2a);
        ix.push(l0, l1, l2, l0, l2, l3);
      }
      /* head, tilted to look down and forward */
      var tilt = 0.55, ct = Math.cos(tilt), st = Math.sin(tilt), hx = 0.07, hy = 0.92;
      function hv(x, y, z, h) { return vtx(hx + x, hy + y * ct - z * st, y * st + z * ct, h); }
      var DS = 22, disc0 = hv(0, 0, 0.03, 0x2a1204), ring = [], ring2 = [];
      for (n = 0; n < DS; n++) { a = n / DS * TAU; ring.push(hv(Math.cos(a) * 0.07, Math.sin(a) * 0.07, 0.022, n % 2 ? 0x4a2408 : 0x6e3b10)); }
      for (n = 0; n < DS; n++) { a = n / DS * TAU; ring2.push(hv(Math.cos(a) * 0.15, Math.sin(a) * 0.15, 0.005, n % 3 === 0 ? 0xa8651a : (n % 2 ? 0x7a4510 : 0x5a2c0c))); }
      for (n = 0; n < DS; n++) { var m1 = (n + 1) % DS; ix.push(disc0, ring[n], ring[m1], ring[n], ring2[n], ring[m1], ring[m1], ring2[n], ring2[m1]); }
      function petals(cnt, r0, len, wid, zc, off, cs) {
        for (var p = 0; p < cnt; p++) {
          var pa = p / cnt * TAU + off, ca2 = Math.cos(pa), sa2 = Math.sin(pa), pc = cs[p % cs.length], jl = len * (0.9 + r() * 0.2);
          var b = hv(ca2 * r0, sa2 * r0, 0, 0xb85c0c), l = hv(ca2 * (r0 + jl * 0.38) - sa2 * wid, sa2 * (r0 + jl * 0.38) + ca2 * wid, zc * 0.5, pc), tp = hv(ca2 * (r0 + jl), sa2 * (r0 + jl), zc, 0xe8870f), rr = hv(ca2 * (r0 + jl * 0.38) + sa2 * wid, sa2 * (r0 + jl * 0.38) - ca2 * wid, zc * 0.5, pc);
          ix.push(b, l, tp, b, tp, rr);
        }
      }
      petals(16, 0.12, 0.2, 0.05, -0.012, TAU / 32, [0xe99a10, 0xd97a0c, 0xf0a818]);
      petals(20, 0.14, 0.22, 0.045, 0.035, 0, [0xf5b81c, 0xffd83a, 0xf8c82a, 0xffe05a]);
      return mkGeo(pos, cl, ix);
    }
    var sunMat = keep(swayMat(new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }), 0.05));
    var sunGeo = sunflowerGeo(), sunRecs = [];
    for (k = 0; k < 9 && sunRecs.length < 5; k++) {
      var ss = spot(3100, 7000, 3500); if (!ss) continue;
      sunRecs.push(ss);
    }
    var NS = sunRecs.length * 70;
    if (NS) {
      var suns = new T.InstancedMesh(sunGeo, sunMat, NS), ns = 0;
      for (k = 0; k < sunRecs.length; k++) {
        var S0 = sunRecs[k], face = Math.atan2(S0.pt.p[0] - S0.x, S0.pt.p[2] - S0.z);
        for (j = 0; j < 70; j++) {
          var sa3 = rnd() * TAU, sr = Math.sqrt(rnd()) * 850, sx2 = S0.x + Math.cos(sa3) * sr, sz2 = S0.z + Math.sin(sa3) * sr;
          if (!clear(sx2, sz2, CLR + 60)) continue;
          var sh = 600 + rnd() * 600;
          dm.position.set(sx2, floorAt(sx2, sz2) - 20, sz2); dm.rotation.set((rnd() - 0.5) * 0.12, face + (rnd() - 0.5) * 1.1, (rnd() - 0.5) * 0.15);
          dm.scale.set(sh, sh, sh); dm.updateMatrix(); suns.setMatrixAt(ns, dm.matrix);
          col.setHex(0xffffff).multiplyScalar(0.85 + rnd() * 0.3); suns.setColorAt(ns, col); ns++;
        }
      }
      suns.count = ns; suns.instanceMatrix.needsUpdate = true; if (suns.instanceColor) suns.instanceColor.needsUpdate = true;
      add(suns);
      dm.rotation.set(0, 0, 0);
    }

    /* ================= 4. cafe terrace at night ================= */
    function haloCanvas() {
      var o = cv(256, 256); if (!o) return null; var g = o.g, hr = prng(9), n, a;
      var rings = [[22, 0xfff2b0, 16], [44, 0xffd23a, 16], [66, 0xff9d2c, 14], [88, 0x9fc4ff, 12], [108, 0x3f6fd0, 12], [122, 0x1f3f9a, 10]];
      for (j = 0; j < rings.length; j++) {
        var rr = rings[j][0], cnt = 28 + j * 8;
        for (n = 0; n < cnt; n++) {
          a = n / cnt * TAU + hr() * 0.1;
          var cx = 128 + Math.cos(a) * rr, cy = 128 + Math.sin(a) * rr; dash(g, cx, cy, rr * TAU / cnt * 1.2, a + PI / 2 + (hr() - 0.5) * 0.3, rings[j][2] * 0.6, rings[j][1]);
        }
      }
      g.globalCompositeOperation = 'destination-in';
      var rg = g.createRadialGradient(128, 128, 0, 128, 128, 128); rg.addColorStop(0, 'rgba(0,0,0,1)'); rg.addColorStop(0.7, 'rgba(0,0,0,0.85)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = rg; g.fillRect(0, 0, 256, 256); return o.c;
    }
    function glowCanvas(c0) {
      var o = cv(128, 128); if (!o) return null; var g = o.g, rg = g.createRadialGradient(64, 64, 0, 64, 64, 64);
      rg.addColorStop(0, 'rgba(' + c0 + ',1)'); rg.addColorStop(0.3, 'rgba(' + c0 + ',0.45)'); rg.addColorStop(1, 'rgba(' + c0 + ',0)'); g.fillStyle = rg; g.fillRect(0, 0, 128, 128); return o.c;
    }
    function facadeCanvas() {
      var o = cv(1024, 512); if (!o) return null; var g = o.g, r = prng(31), BL = 0x14246e, n;
      /* neighbours */
      g.fillStyle = hex(0x1d2c78); g.fillRect(0, 150, 235, 362); g.fillRect(795, 110, 229, 402);
      paintRect(g, r, 0, 150, 235, 512, [0x2a3f9a, 0x15206a, 0x4a62c0, 0x3a2f7a], 260, 34, 1.4, 11);
      paintRect(g, r, 795, 110, 1024, 512, [0x2a3f9a, 0x15206a, 0x5a72c8, 0x2d2a78], 300, 34, 1.4, 11);
      var nw = [[40, 200], [140, 200], [40, 330], [140, 330], [835, 170], [935, 170], [835, 300], [935, 300]];
      for (n = 0; n < nw.length; n++) {
        var wx = nw[n][0], wy = nw[n][1]; g.fillStyle = hex(0xffb52e); g.fillRect(wx, wy, 60, 84);
        paintRect(g, r, wx, wy, wx + 60, wy + 84, [0xffe27a, 0xff9d2c, 0xffcf4a], 24, 20, 1.57, 6);
        contour(g, r, [[wx, wy], [wx + 60, wy], [wx + 60, wy + 84], [wx, wy + 84]], 5, BL, true);
      }
      contour(g, r, [[0, 150], [235, 150], [235, 512]], 7, BL, false); contour(g, r, [[795, 110], [1024, 110]], 7, BL, false); contour(g, r, [[795, 110], [795, 512]], 7, BL, false);
      /* main wall: warm yellow impasto */
      g.fillStyle = hex(0xeeb92f); g.fillRect(240, 70, 550, 442);
      paintRect(g, r, 240, 70, 790, 512, [0xf3c93c, 0xe39a1f, 0xffe27a, 0xd9811a, 0xf0b02a, 0x9ab84a], 900, 32, 1.45, 10);
      g.fillStyle = hex(0x2a2f7a); g.beginPath(); g.moveTo(228, 92); g.lineTo(800, 92); g.lineTo(780, 40); g.lineTo(250, 40); g.closePath(); g.fill();
      paintRect(g, r, 240, 40, 790, 92, [0x3a4faa, 0x1d2c78, 0x5a2f7a, 0x4a62c0], 120, 30, 0.05, 9);
      contour(g, r, [[228, 92], [800, 92], [780, 40], [250, 40]], 7, BL, true);
      /* upper windows with shutters */
      var uw = [300, 480, 650];
      for (n = 0; n < 3; n++) {
        var ux = uw[n]; g.fillStyle = hex(0xff9d2c); g.beginPath(); g.moveTo(ux, 250); g.lineTo(ux, 150); g.arc(ux + 45, 150, 45, PI, 0); g.lineTo(ux + 90, 250); g.closePath(); g.fill();
        paintRect(g, r, ux, 100, ux + 90, 250, [0xffe27a, 0xffcf4a, 0xe86a1a], 40, 22, 1.57, 7);
        g.fillStyle = hex(0x1d2c78); g.fillRect(ux - 24, 140, 20, 110); g.fillRect(ux + 94, 140, 20, 110);
        paintRect(g, r, ux - 24, 140, ux - 4, 250, [0x2a3f9a, 0x15206a], 12, 20, 1.57, 5); paintRect(g, r, ux + 94, 140, ux + 114, 250, [0x2a3f9a, 0x15206a], 12, 20, 1.57, 5);
        contour(g, r, [[ux, 250], [ux, 150], [ux + 10, 120], [ux + 45, 105], [ux + 80, 120], [ux + 90, 150], [ux + 90, 250]], 5, BL, true);
        contour(g, r, [[ux + 45, 105], [ux + 45, 250]], 3, BL, false);
      }
      /* sign band */
      g.fillStyle = hex(0x1d2c78); g.fillRect(270, 262, 500, 30); paintRect(g, r, 270, 262, 770, 292, [0xffd23a, 0xff9d2c, 0xfff2b0], 70, 12, 0, 5);
      contour(g, r, [[270, 262], [770, 262], [770, 292], [270, 292]], 5, BL, true);
      /* the lit terrace opening */
      g.fillStyle = hex(0xff9020); g.beginPath(); g.moveTo(290, 512); g.lineTo(290, 340); g.arc(525, 340, 235, PI, 0); g.lineTo(760, 512); g.closePath(); g.fill();
      g.save(); g.clip();
      paintRect(g, r, 290, 300, 760, 512, [0xffd45a, 0xffb02e, 0xff9020, 0xc4561a, 0xfff2b0], 700, 26, 1.0, 9);
      var pe = [[360, 470], [440, 450], [520, 470], [600, 455], [680, 470], [400, 400], [640, 400]];
      for (n = 0; n < pe.length; n++) { g.fillStyle = hex(0x1d2c78); g.beginPath(); g.ellipse(pe[n][0], pe[n][1], 20, 36, 0, 0, TAU); g.fill(); g.beginPath(); g.arc(pe[n][0], pe[n][1] - 48, 13, 0, TAU); g.fill(); }
      g.restore();
      contour(g, r, [[290, 512], [290, 340], [330, 260], [525, 105 + 40], [720, 260], [760, 340], [760, 512]], 7, BL, false);
      /* wall corner strokes */
      contour(g, r, [[240, 92], [240, 512]], 7, BL, false); contour(g, r, [[790, 92], [790, 512]], 7, BL, false);
      return o.c;
    }
    function awningCanvas() {
      var o = cv(256, 128); if (!o) return null; var g = o.g, r = prng(4), n;
      for (n = 0; n < 8; n++) { g.fillStyle = hex(n % 2 ? 0xe4571a : 0xffd23a); g.fillRect(n * 32, 0, 32, 112); g.beginPath(); g.arc(n * 32 + 16, 112, 16, 0, PI); g.fill(); }
      g.save(); g.globalCompositeOperation = 'source-atop';
      for (n = 0; n < 200; n++) dash(g, r() * 256, r() * 128, 12 + r() * 14, 1.57 + (r() - 0.5) * 0.3, 3 + r() * 3, [0xfff2b0, 0xff9d2c, 0xffe27a, 0xc83a10][(r() * 4) | 0]);
      g.restore();
      for (n = 0; n <= 8; n++) dash(g, n * 32, 0, 120, 1.57, 3.5, 0x14246e);
      return o.c;
    }
    var haloC = haloCanvas(), halo = null;
    if (haloC) { halo = keep(new T.CanvasTexture(haloC)); halo.colorSpace = T.SRGBColorSpace; }
    var glowT = null, glC = glowCanvas('255,160,50'); if (glC) { glowT = keep(new T.CanvasTexture(glC)); glowT.colorSpace = T.SRGBColorSpace; }
    var facC = facadeCanvas(), awC = awningCanvas(), facT = null, awT = null;
    if (facC) { facT = keep(new T.CanvasTexture(facC)); facT.colorSpace = T.SRGBColorSpace; facT.anisotropy = 4; }
    if (awC) { awT = keep(new T.CanvasTexture(awC)); awT.colorSpace = T.SRGBColorSpace; awT.wrapS = T.RepeatWrapping; awT.repeat.set(2, 1); }
    var facMat = keep(new T.MeshBasicMaterial({ map: facT, transparent: true, alphaTest: 0.4, side: T.DoubleSide }));
    var facGeo = keep(new T.PlaneGeometry(1500, 750));
    var boxGeo = keep(new T.BoxGeometry(1100, 650, 380)), boxMat = keep(new T.MeshLambertMaterial({ color: 0x1b2870 }));
    var awGeo = keep(new T.PlaneGeometry(760, 360)), awMat = keep(new T.MeshBasicMaterial({ map: awT, transparent: true, alphaTest: 0.4, side: T.DoubleSide }));
    var poolGeo = keep(new T.PlaneGeometry(1500, 900)), poolMat = keep(new T.MeshBasicMaterial({ map: glowT, transparent: true, opacity: 0.8, blending: T.AdditiveBlending, depthWrite: false, fog: false }));
    var lampMat = keep(new T.MeshBasicMaterial({ color: 0x14246e })), bulbMat = keep(new T.MeshBasicMaterial({ color: 0xfff2b0 }));
    var poleGeo = keep(new T.CylinderGeometry(9, 14, 520, 6)), bulbGeo = keep(new T.SphereGeometry(40, 8, 6));
    var spriteMat = keep(new T.SpriteMaterial({ map: halo, transparent: true, blending: T.AdditiveBlending, depthWrite: false, fog: false }));
    var tTopGeo = keep(new T.CylinderGeometry(58, 58, 10, 10)), tLegGeo = keep(new T.CylinderGeometry(7, 11, 90, 5)), chGeo = keep(new T.BoxGeometry(48, 50, 48));
    var tTopMat = keep(new T.MeshLambertMaterial({ color: 0xf3e2a0, emissive: 0x6a4210 })), chMat = keep(new T.MeshLambertMaterial({ color: 0x2a3f9a }));
    var cafes = [];
    for (k = 0; k < 2; k++) {
      var cs2 = spot(4300, 7500, 3500); if (!cs2) continue;
      var dxc = cs2.pt.p[0] - cs2.x, dzc = cs2.pt.p[2] - cs2.z, yawc = Math.atan2(dxc, dzc);
      /* pick the track point that is actually nearest, so the terrace faces the surfers */
      var nn = nearest(cs2.x, cs2.z); yawc = Math.atan2(PX[nn] - cs2.x, PZ[nn] - cs2.z);
      var G = new T.Group(); G.position.set(cs2.x, cs2.y - 20, cs2.z); G.rotation.y = yawc;
      var fm = new T.Mesh(facGeo, facMat); fm.position.set(0, 375, 0); G.add(fm);
      var bx2 = new T.Mesh(boxGeo, boxMat); bx2.position.set(0, 325, -200); G.add(bx2);
      var aw = new T.Mesh(awGeo, awMat); aw.rotation.x = -1.25; aw.position.set(0, 273, 171); G.add(aw);
      var pool = new T.Mesh(poolGeo, poolMat); pool.rotation.x = -PI / 2; pool.position.set(0, 40, 470); G.add(pool);
      var tt = new T.InstancedMesh(tTopGeo, tTopMat, 6), tl = new T.InstancedMesh(tLegGeo, lampMat, 6), chs = new T.InstancedMesh(chGeo, chMat, 12);
      for (j = 0; j < 6; j++) {
        var tx = -420 + (j % 3) * 260 + (j >= 3 ? 90 : 0), tz = 330 + Math.floor(j / 3) * 230;
        dm.rotation.set(0, 0, 0); dm.scale.set(1, 1, 1); dm.position.set(tx, 95, tz); dm.updateMatrix(); tt.setMatrixAt(j, dm.matrix);
        dm.position.set(tx, 45, tz); dm.updateMatrix(); tl.setMatrixAt(j, dm.matrix);
        dm.position.set(tx - 90, 30, tz + 10); dm.updateMatrix(); chs.setMatrixAt(j * 2, dm.matrix);
        dm.position.set(tx + 90, 30, tz - 10); dm.updateMatrix(); chs.setMatrixAt(j * 2 + 1, dm.matrix);
      }
      G.add(tt); G.add(tl); G.add(chs);
      var pole = new T.Mesh(poleGeo, lampMat); pole.position.set(560, 260, 470); G.add(pole);
      var bulb = new T.Mesh(bulbGeo, bulbMat); bulb.position.set(560, 540, 470); G.add(bulb);
      var sp = new T.Sprite(spriteMat); sp.scale.set(950, 950, 1); sp.position.set(560, 540, 470); G.add(sp);
      for (j = 0; j < 6; j++) { var ls = new T.Sprite(spriteMat); ls.scale.set(150, 150, 1); ls.position.set(-330 + j * 132, 205, 340); G.add(ls); }
      var gs = new T.Sprite(spriteMat); gs.scale.set(1100, 1100, 1); gs.position.set(-380 + k * 40, 1350, -300); G.add(gs);
      add(G);
      cafes.push({ x: cs2.x, z: cs2.z });
    }

    /* ================= 5. old stone bridge over a river ================= */
    function stoneCanvas() {
      var o = cv(256, 256); if (!o) return null; var g = o.g, r = prng(21), bx, by;
      g.fillStyle = hex(0xc9a24a); g.fillRect(0, 0, 256, 256);
      for (by = 0; by < 8; by++) for (bx = 0; bx < 4; bx++) {
        var x0 = bx * 64 + (by % 2 ? 32 : 0), y0 = by * 32, pal = [0xd6b560, 0xc9a24a, 0x8aa0cc, 0x6c7fb0, 0xe8cf7a, 0xa8825a][(r() * 6) | 0];
        g.fillStyle = hex(pal); g.fillRect(x0 + 3, y0 + 3, 58, 26);
        for (j = 0; j < 8; j++) dash(g, x0 + 6 + r() * 48, y0 + 6 + r() * 20, 10 + r() * 14, (r() - 0.5) * 0.6, 4, [0xf2d88a, 0x3a4f9a, 0xb89a4a, 0x8aa0cc][(r() * 4) | 0]);
        g.strokeStyle = hex(0x1b2a78); g.lineWidth = 3; g.strokeRect(x0 + 2, y0 + 2, 60, 28);
      }
      return o.c;
    }
    function riverCanvas() {
      var o = cv(256, 512); if (!o) return null; var g = o.g, r = prng(51);
      g.fillStyle = hex(0x2a4fb0); g.fillRect(0, 0, 256, 512);
      var pal = [0x1f3f9a, 0x3b6fd0, 0x5a8ae0, 0x14246e, 0xe9e0b0, 0xffd23a, 0x9fc4ff];
      for (j = 0; j < 900; j++) { var x = r() * 256, y = r() * 512, c = pal[(r() * pal.length) | 0]; dash(g, x, y, 20 + r() * 40, 1.57 + Math.sin(x * 0.05) * 0.5 + (r() - 0.5) * 0.3, 5 + r() * 7, c); dash(g, x, y - 512, 20 + r() * 40, 1.57, 0.1, c); }
      return o.c;
    }
    var stC = stoneCanvas(), rvC = riverCanvas(), stT = null, rvT = null;
    if (stC) { stT = keep(new T.CanvasTexture(stC)); stT.wrapS = stT.wrapT = T.RepeatWrapping; stT.colorSpace = T.SRGBColorSpace; stT.repeat.set(1 / 256, 1 / 256); stT.anisotropy = 4; }
    if (rvC) { rvT = keep(new T.CanvasTexture(rvC)); rvT.wrapS = rvT.wrapT = T.RepeatWrapping; rvT.colorSpace = T.SRGBColorSpace; }
    var bShape = new T.Shape(), BL2 = 1100, bHt = 270;
    bShape.moveTo(-BL2 / 2, -70); bShape.lineTo(BL2 / 2, -70); bShape.lineTo(BL2 / 2, bHt); bShape.lineTo(-BL2 / 2, bHt); bShape.lineTo(-BL2 / 2, -70);
    var arch = [[-360, 120], [0, 175], [360, 120]];
    for (j = 0; j < 3; j++) { var hp = new T.Path(); hp.moveTo(arch[j][0] - arch[j][1], -10); hp.absarc(arch[j][0], -10, arch[j][1], PI, 0, true); hp.lineTo(arch[j][0] - arch[j][1], -10); bShape.holes.push(hp); }
    var bGeo = keep(new T.ExtrudeGeometry(bShape, { depth: 280, bevelEnabled: false, curveSegments: 14 })); bGeo.translate(0, 0, -140);
    var bMat = keep(new T.MeshLambertMaterial({ map: stT, color: 0xffffff, side: T.DoubleSide }));
    var edGeo = keep(new T.EdgesGeometry(bGeo, 40)), edMat = keep(new T.LineBasicMaterial({ color: 0x14246e }));
    var parGeo = keep(new T.BoxGeometry(BL2 + 20, 50, 40)), parEd = keep(new T.EdgesGeometry(parGeo)), flowTex = [];
    var nRiv = 0;
    for (k = 0; k < 10 && nRiv < 2; k++) {
      var rs = spot(4800, 7200, 3500); if (!rs) continue;
      var tg2 = tangent(rs.idx), RL = 7000, RW = 520, okr = true, sm;
      for (sm = -1; sm <= 1 && okr; sm += 0.25) if (!clear(rs.x + tg2[0] * sm * RL * 0.5, rs.z + tg2[1] * sm * RL * 0.5, CLR + 450)) okr = false;
      if (!okr) continue;
      var near = false; for (j = 0; j < fields.length; j++) { var ex = fields[j].x - rs.x, ez = fields[j].z - rs.z; if (ex * ex + ez * ez < 2600 * 2600) near = true; }
      if (near) continue;
      var rp = [], ruv = [], rix = [], RS = 36;
      for (j = 0; j <= RS; j++) for (var q2 = 0; q2 <= 1; q2++) {
        var along = (j / RS - 0.5) * RL, side2 = (q2 - 0.5) * RW + Math.sin(j * 0.5) * 70;
        var qx = rs.x + tg2[0] * along - tg2[1] * side2, qz = rs.z + tg2[1] * along + tg2[0] * side2;
        rp.push(qx, floorAt(qx, qz) + 15, qz); ruv.push(q2, j / RS * 5);
      }
      for (j = 0; j < RS; j++) { var r0 = j * 2; rix.push(r0, r0 + 1, r0 + 2, r0 + 1, r0 + 3, r0 + 2); }
      var rgeo = keep(new T.BufferGeometry()); rgeo.setAttribute('position', new T.Float32BufferAttribute(rp, 3)); rgeo.setAttribute('uv', new T.Float32BufferAttribute(ruv, 2)); rgeo.setIndex(rix); rgeo.computeVertexNormals();
      add(new T.Mesh(rgeo, keep(new T.MeshBasicMaterial({ map: rvT, side: T.DoubleSide }))));
      var BG = new T.Group(); BG.position.set(rs.x, rs.y + 5, rs.z); BG.rotation.y = Math.atan2(-tg2[1], tg2[0]) + 0;
      /* local +x must span across the river: rotate so +x points along the river normal (-tg.z, tg.x) */
      BG.rotation.y = Math.atan2(-tg2[0], -tg2[1]) + PI / 2 * 0;
      var bm = new T.Mesh(bGeo, bMat); bm.position.y = 0; BG.add(bm);
      var bl = new T.LineSegments(edGeo, edMat); BG.add(bl);
      for (j = -1; j <= 1; j += 2) {
        var pm = new T.Mesh(parGeo, bMat); pm.position.set(0, bHt + 25, j * 150); BG.add(pm);
        var pl = new T.LineSegments(parEd, edMat); pl.position.copy(pm.position); BG.add(pl);
      }
      add(BG); nRiv++;
    }
    if (rvT) anim.push(function (t, dt) { rvT.offset.y -= (dt || 0.016) * 0.12; });

    /* ---------- driver ---------- */
    if (ctx.addAnimated) ctx.addAnimated(function (t, dt) { if (!alive) return; uT.value = t; for (var a = 0; a < anim.length; a++) anim[a](t, dt); });

    return function () {
      alive = false;
      for (var o = 0; o < objs.length; o++) {
        try { if (objs[o].parent) objs[o].parent.remove(objs[o]); } catch (e) {}
        try { objs[o].traverse(function (n) { if (typeof n.dispose === 'function') n.dispose(); }); } catch (e) {}
      }
      for (var q = 0; q < disp.length; q++) { try { disp[q].dispose(); } catch (e) {} }
      objs.length = 0; disp.length = 0; anim.length = 0;
    };
  }
})();
