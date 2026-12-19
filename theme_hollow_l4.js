/* HAUNTED HOLLOW - layer 4: three hero landmarks in the mid and far distance.
   Every landmark is modelled in code (no pack files): merged box geometry, lathe-turned towers and trunks,
   projected arches, canvas-generated stone / bark / moss / cloth / stained-glass textures, MeshStandard surfaces
   with bump maps, and unlit MeshBasic glow for windows, doors and lanterns.
   - St. Vesper's Ruin: a roofless gothic nave with a rose window, a spired bell tower, a snapped tower, a graveyard.
   - The Hollow Oak: a colossal dead oak, hollow inside, with a lantern-lit arched door, lantern-hung branches, roots.
   - Mill of the Lost Sails: a stone windmill; two sails are torn, and the sails turn slowly.
   Track safety: a landmark is only placed where its centre is at least (2600 + its horizontal radius) from EVERY path
   point, checked at build time against all path points. So no part of it is within 2600 units of the course. Nothing
   hovers over the track, nothing is marked noClear. Landmarks that cannot be placed clear are skipped.
   Draw calls: about 35 for the whole layer. Everything created is disposed by the returned function.
   Wraps the 'hollow' ThemePack entry after layers 1-3. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'hollow') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('hollow l4', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var PI = Math.PI, TAU = Math.PI * 2, TILE = 420, CLEAR = 2600, GROUND_DROP = 1100;
  var OAK_Y = [0, 300, 900, 1800, 3000, 4000, 4700], OAK_R = [430, 410, 370, 310, 290, 250, 200];
  var MILL_Y = [0, 160, 900, 1800, 2400, 2700], MILL_R = [560, 545, 470, 430, 410, 395];
  var FN = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];

  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function cv(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function rgb(r, g, b) { return 'rgb(' + Math.max(0, Math.min(255, r | 0)) + ',' + Math.max(0, Math.min(255, g | 0)) + ',' + Math.max(0, Math.min(255, b | 0)) + ')'; }
  function interp(Y, V, y) {
    if (y <= Y[0]) return V[0];
    for (var k = 1; k < Y.length; k++) if (y <= Y[k]) { var f = (y - Y[k - 1]) / (Y[k] - Y[k - 1]); return V[k - 1] + (V[k] - V[k - 1]) * f; }
    return V[V.length - 1];
  }
  function nrm(v) { var l = Math.sqrt(v[0] * v[0] + v[1] * v[1] + v[2] * v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; }
  function h2(x, z) { return Math.sqrt(x * x + z * z); }

  /* ---------- canvas textures (no image files) ---------- */
  function streak(g, x, y0, len, lw, col) {
    g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); g.moveTo(x, y0);
    g.bezierCurveTo(x + 6, y0 + len * 0.3, x - 6, y0 + len * 0.6, x + 2, y0 + len); g.stroke();
  }
  function stoneCanvases(r) {
    var W = 512, H = 512, c = cv(W, H), b = cv(W, H), g = c.getContext('2d'), gb = b.getContext('2d'), rows = 8, rh = H / rows, row, x, y, i;
    g.fillStyle = '#4a4762'; g.fillRect(0, 0, W, H); gb.fillStyle = '#3a3a3a'; gb.fillRect(0, 0, W, H);
    for (row = 0; row < rows; row++) {
      y = row * rh; x = -r() * 140;
      while (x < W) {
        var bw = 80 + r() * 100, v = 132 + r() * 40, t = r() * 12, bv = 150 + r() * 70;
        g.fillStyle = rgb(v + t, v + 4, v + 16); g.fillRect(x + 3, y + 3, bw - 6, rh - 6);
        gb.fillStyle = rgb(bv, bv, bv); gb.fillRect(x + 3, y + 3, bw - 6, rh - 6);
        x += bw;
      }
    }
    for (i = 0; i < 2600; i++) {
      x = r() * W; y = r() * H; var a = r() * 0.16, s = 1 + r() * 2.2;
      g.fillStyle = r() < 0.5 ? 'rgba(20,18,36,' + a + ')' : 'rgba(230,228,250,' + (a * 0.8) + ')'; g.fillRect(x, y, s, s);
    }
    for (i = 0; i < 70; i++) {
      x = r() * W; y = r() < 0.6 ? H - r() * 120 : r() * 90; var m = 14 + r() * 34, mg = g.createRadialGradient(x, y, 0, x, y, m);
      mg.addColorStop(0, 'rgba(84,122,74,0.35)'); mg.addColorStop(1, 'rgba(84,122,74,0)'); g.fillStyle = mg; g.fillRect(x - m, y - m, m * 2, m * 2);
    }
    for (i = 0; i < 40; i++) {
      x = r() * W; var L = 40 + r() * 160, sg = g.createLinearGradient(0, 0, 0, L);
      sg.addColorStop(0, 'rgba(20,24,30,0.28)'); sg.addColorStop(1, 'rgba(20,24,30,0)'); g.fillStyle = sg; g.fillRect(x, 0, 2 + r() * 5, L);
    }
    return { c: c, b: b };
  }
  function barkCanvases(r) {
    var W = 256, H = 512, c = cv(W, H), b = cv(W, H), g = c.getContext('2d'), gb = b.getContext('2d'), i;
    g.fillStyle = '#5d4d42'; g.fillRect(0, 0, W, H); gb.fillStyle = '#808080'; gb.fillRect(0, 0, W, H);
    for (i = 0; i < 260; i++) {
      var x = r() * W, len = 60 + r() * 260, y0 = r() * H, lw = 1 + r() * 4, dark = r() < 0.6, v = dark ? 30 + r() * 30 : 120 + r() * 50;
      streak(g, x, y0, len, lw, rgb(v, v * 0.85, v * 0.75));
      streak(gb, x, y0, len, lw * 1.5, dark ? '#303030' : '#c8c8c8');
    }
    for (i = 0; i < 12; i++) {
      var kx = r() * W, ky = r() * H, kr = 6 + r() * 12, kg = g.createRadialGradient(kx, ky, 0, kx, ky, kr);
      kg.addColorStop(0, 'rgba(20,14,10,0.9)'); kg.addColorStop(1, 'rgba(20,14,10,0)'); g.fillStyle = kg; g.fillRect(kx - kr, ky - kr, kr * 2, kr * 2);
    }
    return { c: c, b: b };
  }
  function mossCanvas(r) {
    var c = cv(256, 256), g = c.getContext('2d'), i;
    g.fillStyle = '#3d5236'; g.fillRect(0, 0, 256, 256);
    for (i = 0; i < 420; i++) {
      var x = r() * 256, y = r() * 256, m = 10 + r() * 40, mg = g.createRadialGradient(x, y, 0, x, y, m), t = r();
      mg.addColorStop(0, t < 0.5 ? 'rgba(92,118,70,0.4)' : 'rgba(30,38,34,0.4)'); mg.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = mg; g.fillRect(x - m, y - m, m * 2, m * 2);
    }
    for (i = 0; i < 2000; i++) { g.fillStyle = r() < 0.5 ? 'rgba(160,190,120,0.18)' : 'rgba(10,14,12,0.2)'; g.fillRect(r() * 256, r() * 256, 1.5, 1.5); }
    return c;
  }
  function roseCanvas() {
    var c = cv(512, 512), g = c.getContext('2d'), cx = 256, cy = 256, cols = ['#ff9bd6', '#7fd8ff', '#ffe39a', '#b8ff9a', '#c58bff', '#9af0ff'], i;
    g.fillStyle = '#0d0a1a'; g.fillRect(0, 0, 512, 512);
    for (i = 0; i < 12; i++) {
      var a0 = i / 12 * TAU, a1 = (i + 1) / 12 * TAU, rg = g.createRadialGradient(cx, cy, 30, cx, cy, 250);
      rg.addColorStop(0, '#ffffff'); rg.addColorStop(1, cols[i % cols.length]);
      g.beginPath(); g.moveTo(cx, cy); g.arc(cx, cy, 250, a0, a1); g.closePath(); g.fillStyle = rg; g.fill();
    }
    g.strokeStyle = '#1a1430'; g.lineWidth = 9;
    for (i = 0; i < 12; i++) { var a = i / 12 * TAU; g.beginPath(); g.moveTo(cx + Math.cos(a) * 60, cy + Math.sin(a) * 60); g.lineTo(cx + Math.cos(a) * 250, cy + Math.sin(a) * 250); g.stroke(); }
    [60, 140, 200, 250].forEach(function (rr) { g.beginPath(); g.arc(cx, cy, rr, 0, TAU); g.stroke(); });
    g.fillStyle = '#ffe9b0'; g.beginPath(); g.arc(cx, cy, 46, 0, TAU); g.fill(); g.lineWidth = 8; g.stroke();
    return c;
  }
  function glassCanvas() {
    var c = cv(64, 128), g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 128);
    gr.addColorStop(0, '#f4fff6'); gr.addColorStop(1, '#4fd8ad');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 128);
    g.fillStyle = 'rgba(10,20,20,0.85)'; g.fillRect(30, 0, 4, 128); g.fillRect(0, 56, 64, 3);
    return c;
  }
  function clothCanvas(r) {
    var c = cv(256, 512), g = c.getContext('2d'), i, k;
    g.fillStyle = '#cfc6a8'; g.fillRect(0, 0, 256, 512);
    for (i = 0; i < 256; i += 16) { g.fillStyle = r() < 0.5 ? 'rgba(90,80,60,0.18)' : 'rgba(255,250,230,0.12)'; g.fillRect(i, 0, 6 + r() * 6, 512); }
    g.globalCompositeOperation = 'destination-out';
    for (k = 0; k < 9; k++) {
      var x = 10 + k * 27 + r() * 8, d = 40 + r() * 120;
      g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 22, 0); g.lineTo(x + 10 + r() * 6, d); g.closePath(); g.fill();
    }
    for (k = 0; k < 5; k++) {
      var bx = 20 + k * 50 + r() * 14, bd = 480 - r() * 70;
      g.beginPath(); g.moveTo(bx, 512); g.lineTo(bx + 30, 512); g.lineTo(bx + 16, bd); g.closePath(); g.fill();
    }
    g.globalCompositeOperation = 'source-over';
    return c;
  }

  /* ---------- geometry builders */
  /* Geo: accumulates axis-aligned boxes (with yaw and roll) into one BufferGeometry with world-scale UVs */
  function faceCorners(f, hw, hh, hd) {
    switch (f) {
      case 0: return [[hw, -hh, -hd], [hw, -hh, hd], [hw, hh, hd], [hw, hh, -hd]];
      case 1: return [[-hw, -hh, hd], [-hw, -hh, -hd], [-hw, hh, -hd], [-hw, hh, hd]];
      case 2: return [[-hw, hh, -hd], [hw, hh, -hd], [hw, hh, hd], [-hw, hh, hd]];
      case 3: return [[-hw, -hh, hd], [hw, -hh, hd], [hw, -hh, -hd], [-hw, -hh, -hd]];
      case 4: return [[-hw, -hh, hd], [hw, -hh, hd], [hw, hh, hd], [-hw, hh, hd]];
      default: return [[hw, -hh, -hd], [-hw, -hh, -hd], [-hw, hh, -hd], [hw, hh, -hd]];
    }
  }
  function Geo() { this.p = []; this.n = []; this.uv = []; this.ix = []; }
  Geo.prototype.box = function (cx, cy, cz, w, h, d, yaw, rz) {
    var hw = w / 2, hh = h / 2, hd = d / 2, cR = Math.cos(rz || 0), sR = Math.sin(rz || 0), cY = Math.cos(yaw || 0), sY = Math.sin(yaw || 0), f, k;
    function xf(x, y, z) { var x1 = x * cR - y * sR, y1 = x * sR + y * cR, x2 = x1 * cY + z * sY, z2 = -x1 * sY + z * cY; return [x2, y1, z2]; }
    for (f = 0; f < 6; f++) {
      var cs = faceCorners(f, hw, hh, hd), W = [], nn = xf(FN[f][0], FN[f][1], FN[f][2]), base = this.p.length / 3, q;
      for (k = 0; k < 4; k++) { q = xf(cs[k][0], cs[k][1], cs[k][2]); W.push([q[0] + cx, q[1] + cy, q[2] + cz]); }
      var e1 = [W[1][0] - W[0][0], W[1][1] - W[0][1], W[1][2] - W[0][2]], e2 = [W[2][0] - W[0][0], W[2][1] - W[0][1], W[2][2] - W[0][2]];
      var cr = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
      var flip = cr[0] * nn[0] + cr[1] * nn[1] + cr[2] * nn[2] < 0;
      for (k = 0; k < 4; k++) {
        var P0 = W[k], u, v;
        this.p.push(P0[0], P0[1], P0[2]); this.n.push(nn[0], nn[1], nn[2]);
        if (Math.abs(nn[0]) > 0.5) { u = P0[2]; v = P0[1]; } else if (Math.abs(nn[1]) > 0.5) { u = P0[0]; v = P0[2]; } else { u = P0[0]; v = P0[1]; }
        this.uv.push(u / TILE, v / TILE);
      }
      if (flip) this.ix.push(base, base + 2, base + 1, base, base + 3, base + 2);
      else this.ix.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
    return this;
  };
  Geo.prototype.build = function (T) {
    var g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3));
    g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(this.uv, 2));
    g.setIndex(this.ix);
    g.computeBoundingSphere();
    return g;
  };

  function archDraw(o, w, h, y0) {
    var x = w / 2, sh = h - w * 0.6;
    o.moveTo(-x, y0); o.lineTo(x, y0); o.lineTo(x, y0 + sh);
    o.quadraticCurveTo(x, y0 + sh + w * 0.45, 0, y0 + h);
    o.quadraticCurveTo(-x, y0 + sh + w * 0.45, -x, y0 + sh);
    o.closePath();
  }
  /* merge several non-indexed or indexed BufferGeometries (already transformed) into one */
  function mergeGeos(T, geos) {
    var pos = [], nor = [], uvs = [], idx = [], off = 0, k, j;
    for (k = 0; k < geos.length; k++) {
      var g = geos[k], P = g.attributes.position, N = g.attributes.normal, U = g.attributes.uv, I = g.index;
      for (j = 0; j < P.count; j++) {
        pos.push(P.getX(j), P.getY(j), P.getZ(j));
        if (N) nor.push(N.getX(j), N.getY(j), N.getZ(j)); else nor.push(0, 0, 1);
        if (U) uvs.push(U.getX(j), U.getY(j)); else uvs.push(0, 0);
      }
      if (I) for (j = 0; j < I.count; j++) idx.push(I.getX(j) + off);
      else for (j = 0; j < P.count; j++) idx.push(j + off);
      off += P.count;
    }
    var m = new T.BufferGeometry();
    m.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    m.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
    m.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
    m.setIndex(idx);
    m.computeBoundingSphere();
    return m;
  }
  /* wrap a flat shape (XY plane, x centred, y up from 0) around a surface of revolution r(y) */
  function wrapCyl(geo, rFn, th0, off, yOff) {
    var P = geo.attributes.position, i;
    for (i = 0; i < P.count; i++) {
      var sx = P.getX(i), y = P.getY(i) + yOff, R = rFn(y) + off, th = th0 + sx / R;
      P.setXYZ(i, Math.sin(th) * R, y, Math.cos(th) * R);
    }
    P.needsUpdate = true; geo.computeVertexNormals();
    return geo;
  }
  function lathePlanarUV(geo) {
    var P = geo.attributes.position, uv = geo.attributes.uv, i;
    for (i = 0; i < P.count; i++) {
      var x = P.getX(i), y = P.getY(i), z = P.getZ(i), rr = Math.sqrt(x * x + z * z), th = Math.atan2(z, x);
      uv.setXY(i, (th / TAU + 0.5) * Math.max(1, Math.round(TAU * rr / TILE)), y / TILE);
    }
    uv.needsUpdate = true;
  }

  function nearestOf(P, x, z) {
    var best = Infinity, bi = 0, k;
    for (k = 0; k < P.length; k++) { var dx = P[k].p[0] - x, dz = P[k].p[2] - z, d = dx * dx + dz * dz; if (d < best) { best = d; bi = k; } }
    return { d: Math.sqrt(best), i: bi };
  }

  function build(ctx) {
    var T = ctx.THREE || window.THREE, P = ctx.path || [], PL = P.length;
    if (!T || PL < 8) return null;
    var NK = window.NatureKit, NP = window.NaturePacks;
    var disp = [], rnd = prng(8844), alive = true, group = new T.Group(), cur = null, sails = null;
    function keep(o) { disp.push(o); return o; }
    function tex(canvas, srgb, rep) {
      var t = keep(new T.CanvasTexture(canvas)); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4;
      if (srgb && T.SRGBColorSpace) t.colorSpace = T.SRGBColorSpace;
      if (rep) t.repeat.set(rep, rep);
      t.needsUpdate = true; return t;
    }
    function mk(geo, mat, parent) { var m = new T.Mesh(geo, mat); (parent || cur).add(m); return m; }
    function inst(parent, geo, mat, mats, colors) {
      var m = new T.InstancedMesh(geo, mat, mats.length), k;
      for (k = 0; k < mats.length; k++) { m.setMatrixAt(k, mats[k]); if (colors) m.setColorAt(k, colors[k]); }
      m.instanceMatrix.needsUpdate = true; if (colors) m.instanceColor.needsUpdate = true;
      m.computeBoundingSphere(); m.castShadow = false; m.receiveShadow = false;
      parent.add(m); return m;
    }
    function mat4(px, py, pz, yaw, sx, sy, sz) {
      var m = new T.Matrix4(), q = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), yaw);
      return m.compose(new T.Vector3(px, py, pz), q, new T.Vector3(sx, sy || sx, sz || sx));
    }
    function cylMat(a, b, r0, r1) {
      var dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], len = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
      var q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(dx / len, dy / len, dz / len));
      var r = (r0 + r1) / 2;
      return new T.Matrix4().compose(new T.Vector3((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), q, new T.Vector3(r, len, r));
    }

    /* shared textures and materials */
    var st = stoneCanvases(rnd), bk = barkCanvases(rnd);
    var stoneM = keep(new T.MeshStandardMaterial({ map: tex(st.c, true, 1), bumpMap: tex(st.b, false, 1), bumpScale: 3, roughness: 0.94, metalness: 0, color: 0xd6d4e8, side: T.DoubleSide }));
    var barkM = keep(new T.MeshStandardMaterial({ map: tex(bk.c, true, 1), bumpMap: tex(bk.b, false, 1), bumpScale: 2, roughness: 0.96, color: 0xc8b8a8, side: T.DoubleSide }));
    var roofM = keep(new T.MeshStandardMaterial({ color: 0x34354a, roughness: 0.72, metalness: 0.1, side: T.DoubleSide }));
    var mossM = keep(new T.MeshStandardMaterial({ map: tex(mossCanvas(rnd), true, 6), roughness: 1, metalness: 0, color: 0xc8d0c0 }));
    var glassM = keep(new T.MeshBasicMaterial({ map: tex(glassCanvas(), true, 1), side: T.DoubleSide, color: 0xffffff }));
    var amberM = keep(new T.MeshBasicMaterial({ color: 0xffb04a, side: T.DoubleSide }));
    var roseM = keep(new T.MeshBasicMaterial({ map: tex(roseCanvas(), true, 1), side: T.DoubleSide }));
    var clothM = keep(new T.MeshStandardMaterial({ map: tex(clothCanvas(rnd), true, 1), alphaTest: 0.5, side: T.DoubleSide, roughness: 0.95, color: 0xffffff }));
    var lanternM = keep(new T.MeshBasicMaterial({ color: 0xffffff }));
    var gravesM = keep(new T.MeshLambertMaterial({ vertexColors: true }));
    var postM = keep(new T.MeshLambertMaterial({ vertexColors: true }));

    /* shape helpers */
    function shapeGeo(shape, w, h) {
      var g = keep(new T.ShapeGeometry(shape, 10)), Pp = g.attributes.position, uv = g.attributes.uv, k;
      for (k = 0; k < Pp.count; k++) uv.setXY(k, Pp.getX(k) / w + 0.5, Pp.getY(k) / h);
      uv.needsUpdate = true;
      return g;
    }
    function winGeo(x, y, z, th, w, h) {
      var s = new T.Shape(); archDraw(s, w, h, 0);
      var g = keep(shapeGeo(s, w, h)), m = new T.Matrix4();
      m.makeRotationY(th); m.setPosition(x, y, z); g.applyMatrix4(m);
      return g;
    }
    function frameCyl(w, h, hw, hh, rFn, th0, off, yOff, hole) {
      var outer = new T.Shape(); archDraw(outer, w, h, 0);
      if (hole) { var hp = new T.Path(); archDraw(hp, hw, hh, 0); outer.holes.push(hp); }
      var g = shapeGeo(outer, w, h);
      return wrapCyl(g, rFn, th0, off, yOff);
    }
    function glowCyl(w, h, rFn, th0, off, yOff) {
      var s = new T.Shape(); archDraw(s, w, h, 0);
      return wrapCyl(shapeGeo(s, w, h), rFn, th0, off, yOff);
    }
    function lathe(prof, seg) { return keep(new T.LatheGeometry(prof.map(function (p) { return new T.Vector2(p[0], p[1]); }), seg)); }

    /* ---------- hero 1: St. Vesper's Ruin (roofless nave, bell tower, snapped tower, graves) ---------- */
    function cathedral(g, r) {
      var NW = 1500, NL = 3000, WH = 1400, TH = 180, G = new Geo(), WIN = [], wi, ci;
      var walls = [
        { x0: -(NW / 2 + TH / 2), z0: 0, along: 'z', len: NL, K: 16, out: [-1, 0], full: false },
        { x0: (NW / 2 + TH / 2), z0: 0, along: 'z', len: NL, K: 16, out: [1, 0], full: false },
        { x0: 0, z0: -(NL / 2 + TH / 2), along: 'x', len: NW, K: 8, out: [0, -1], full: true },
        { x0: 0, z0: (NL / 2 + TH / 2), along: 'x', len: NW, K: 8, out: [0, 1], full: false }
      ];
      for (wi = 0; wi < walls.length; wi++) {
        var w = walls[wi], cw = w.len / w.K;
        for (ci = 0; ci < w.K; ci++) {
          var t = -w.len / 2 + (ci + 0.5) * cw, h = w.full ? WH : (r() < 0.22 ? WH * (0.3 + 0.25 * r()) : WH * (0.6 + 0.4 * r()));
          if (w.along === 'z') G.box(w.x0, h / 2, t, TH, h, cw * 1.01, 0);
          else G.box(t, h / 2, w.z0, cw * 1.01, h, TH, 0);
          var skip = w.full && (ci === 3 || ci === 4);
          if (h > WH * 0.75 && !skip && (w.full || ci % 2 === 0)) {
            var wx = w.along === 'z' ? w.x0 + w.out[0] * (TH / 2 + 3) : t;
            var wz = w.along === 'z' ? t : w.z0 + w.out[1] * (TH / 2 + 3);
            WIN.push(winGeo(wx, 420, wz, Math.atan2(w.out[0], w.out[1]), 150, 340));
          }
        }
      }
      /* bell tower at the front-left corner: shaft, belfry, cornice, octagonal spire, cross */
      var tx = -1180, tz = -1900, ox4 = [[1, 0], [-1, 0], [0, 1], [0, -1]], k;
      G.box(tx, 1250, tz, 520, 2500, 520, 0);
      G.box(tx, 2710, tz, 600, 420, 600, 0);
      G.box(tx, 2940, tz, 660, 40, 660, 0);
      G.box(tx, 4790, tz, 36, 200, 36, 0);
      G.box(tx, 4880, tz, 140, 36, 36, 0);
      for (k = 0; k < 4; k++) WIN.push(winGeo(tx + ox4[k][0] * 303, 2560, tz + ox4[k][1] * 303, Math.atan2(ox4[k][0], ox4[k][1]), 160, 300));
      /* snapped tower at the back-right: open shell with a ragged top */
      var bt = keep(new T.CylinderGeometry(300, 320, 2300, 14, 1, true)), BP = bt.attributes.position, jr = prng(88);
      for (k = 0; k < BP.count; k++) if (BP.getY(k) > 0) BP.setY(k, 1150 - (150 + jr() * 650));
      BP.needsUpdate = true; bt.computeVertexNormals();
      var broken = mk(bt, stoneM); broken.position.set(1150, 1150, 1650);
      /* rubble and a fallen column in the nave */
      for (k = 0; k < 40; k++) G.box((r() - 0.5) * NW * 1.2, 0, (r() - 0.5) * NL * 0.95, 60 + r() * 180, 40 + r() * 120, 50 + r() * 150, r() * TAU);
      var fc = keep(new T.CylinderGeometry(75, 85, 1300, 12)); fc.rotateZ(PI / 2);
      var fallen = mk(fc, stoneM); fallen.position.set(-420, 85, 980); fallen.rotation.y = 0.5;
      fallen.position.y = 85;

      var stoneG = G.build(T); keep(stoneG); mk(stoneG, stoneM);
      mk(keep(mergeGeos(T, WIN)), glassM);

      /* rose window over the front door, with a stone surround */
      var rose = keep(new T.CircleGeometry(280, 40)); var rm = mk(rose, roseM); rm.position.set(0, 1000, -(NL / 2 + TH + 6)); rm.rotation.y = PI;
      var ring = keep(new T.RingGeometry(280, 330, 48)); var rg = mk(ring, stoneM); rg.position.set(0, 1000, -(NL / 2 + TH + 8)); rg.rotation.y = PI;

      /* pinnacles on the belfry corners and the spire */
      var pin = keep(new T.ConeGeometry(55, 360, 6)), pmats = [];
      for (k = 0; k < 4; k++) pmats.push(mat4(tx + (k % 2 ? 300 : -300), 3140, tz + (k < 2 ? 300 : -300), 0, 1));
      inst(cur, pin, stoneM, pmats);
      var sp = keep(lathe([[330, 2960], [300, 3280], [200, 3950], [60, 4560], [0, 4720]], 8));
      var spire = mk(sp, roofM); spire.position.set(tx, 0, tz);

      /* graveyard: CC0 gravestones from the hollow pack, scattered outside the ruin */
      if (NK && NP && NP.hollow) {
        var ids = [['g_gravestone-round', 26], ['g_gravestone-cross-large', 12], ['g_gravestone-broken', 16], ['g_gravestone-decorative', 14], ['g_cross', 6]], q;
        for (q = 0; q < ids.length; q++) {
          var geo = NK.geometry('hollow', ids[q][0], { colormap: '#b4b1cf' }, 'vs_stone'); if (!geo) continue;
          var ml = [], n, tries;
          for (n = 0; n < ids[q][1]; n++) {
            var x, z; tries = 0;
            do { x = (r() - 0.5) * 4400; z = (r() - 0.5) * 4400; tries++; }
            while ((h2(x, z) > 2250 || (Math.abs(x) < 900 && Math.abs(z) < 1700)) && tries < 40);
            if (tries < 40) ml.push(mat4(x, 0, z, r() * TAU, 1000));
          }
          if (ml.length) inst(cur, geo, gravesM, ml);
        }
      }
      /* moss ground */
      var gr = keep(new T.CircleGeometry(2400, 48)); gr.rotateX(-PI / 2); mk(gr, mossM);
    }

    /* ---------- hero 2: The Hollow Oak (hollow trunk, arched door, lantern-hung branches, roots) ---------- */
    function oakLayout(r) {
      var segs = [], tips = [], R = 0, b, s, k;
      for (b = 0; b < 11; b++) {
        var th = b / 11 * TAU + (r() - 0.5) * 0.4, y0 = 2650 + r() * 1700, Ro = interp(OAK_Y, OAK_R, y0) - 40;
        var p = [Math.cos(th) * Ro, y0, Math.sin(th) * Ro], dir = nrm([Math.cos(th), 0.22 + r() * 0.3 - (r() < 0.35 ? 0.45 : 0), Math.sin(th)]), rad = 150;
        for (s = 0; s < 3; s++) {
          var L = [900, 760, 620][s] * (0.85 + r() * 0.3), q = [p[0] + dir[0] * L, p[1] + dir[1] * L, p[2] + dir[2] * L];
          segs.push({ a: p, b: q, r0: rad, r1: rad * 0.72 });
          R = Math.max(R, h2(q[0], q[2]) + rad);
          if (s < 2) {
            var tw = nrm([dir[0] + (r() - 0.5) * 1.2, 0.5 + r() * 0.6, dir[2] + (r() - 0.5) * 1.2]), TL = 420 + r() * 260;
            var tq = [q[0] + tw[0] * TL, q[1] + tw[1] * TL, q[2] + tw[2] * TL];
            segs.push({ a: q, b: tq, r0: rad * 0.5, r1: rad * 0.25 });
            R = Math.max(R, h2(tq[0], tq[2]));
          }
          rad *= 0.72;
          dir = nrm([dir[0] + (r() - 0.5) * 0.45, dir[1] + (r() - 0.35) * 0.25, dir[2] + (r() - 0.5) * 0.45]);
          p = q;
        }
        var chainEnd = [p[0], p[1] - 170, p[2]];
        segs.push({ a: p, b: chainEnd, r0: 9, r1: 9 });
        tips.push(chainEnd);
        R = Math.max(R, h2(p[0], p[2]));
      }
      for (k = 0; k < 9; k++) {
        var rt = k / 9 * TAU + r() * 0.5, c = Math.cos(rt), sn = Math.sin(rt), far = 1150 + r() * 250;
        segs.push({ a: [c * 370, -10, sn * 370], b: [c * far, -70, sn * far], r0: 120, r1: 40 });
      }
      return { segs: segs, tips: tips, R: R + 250 };
    }
    function oak(g, L) {
      var prof = [], k;
      for (k = 0; k < OAK_Y.length; k++) prof.push([OAK_R[k], OAK_Y[k]]);
      prof.push([80, 4700]);
      for (k = OAK_Y.length - 2; k >= 2; k--) prof.push([OAK_R[k] - 120, OAK_Y[k]]);
      prof.push([120, 700], [0, 700], [0, 0], [OAK_R[0], 0]);
      var lg = lathe(prof, 22), LP = lg.attributes.position, j;
      for (j = 0; j < LP.count; j++) {
        var x = LP.getX(j), y = LP.getY(j), z = LP.getZ(j), th = Math.atan2(z, x), kf = 1 + 0.035 * Math.sin(th * 7 + y * 0.0019) + 0.021 * Math.sin(th * 13 - y * 0.0031 + 1.7);
        LP.setXYZ(j, x * kf, y, z * kf);
      }
      LP.needsUpdate = true; lg.computeVertexNormals(); lathePlanarUV(lg);
      mk(lg, barkM, g);

      /* arched door: a bark frame with an amber glow behind it, both wrapped onto the trunk */
      var rFn = function (y) { return interp(OAK_Y, OAK_R, y); };
      mk(frameCyl(330, 960, 270, 900, rFn, 0, 36, 0, true), barkM, g);
      mk(glowCyl(270, 900, rFn, 0, 24, 0), amberM, g);

      /* branches, twigs, roots and chains as one instanced mesh of unit cylinders */
      var cyl = keep(new T.CylinderGeometry(1, 1, 1, 6, 1, false)), cms = [];
      for (j = 0; j < L.segs.length; j++) cms.push(cylMat(L.segs[j].a, L.segs[j].b, L.segs[j].r0, L.segs[j].r1));
      inst(g, cyl, barkM, cms);
      /* lanterns hung at the branch tips */
      var lan = keep(new T.IcosahedronGeometry(1, 1)), lms = [], lcol = [], cc = [ '#ffb347', '#ffd27a', '#ffa23a' ];
      for (j = 0; j < L.tips.length; j++) {
        lms.push(mat4(L.tips[j][0], L.tips[j][1] - 30, L.tips[j][2], 0, 75, 95, 75));
        lcol.push(new T.Color(cc[j % cc.length]));
      }
      inst(g, lan, lanternM, lms, lcol);
      var gm = keep(new T.CircleGeometry(1500, 36)); gm.rotateX(-PI / 2); mk(gm, mossM, g);
    }

    /* ---------- hero 3: Mill of the Lost Sails (stone tower, glowing windows, two torn sails turning) ---------- */
    function mill(g) {
      var rFn = function (y) { return interp(MILL_Y, MILL_R, y); }, k, j;
      var prof = [];
      for (k = 0; k < MILL_Y.length; k++) prof.push([MILL_R[k], MILL_Y[k]]);
      prof.push([0, 2700], [0, 0], [MILL_R[0], 0]);
      var tg = lathe(prof, 26); lathePlanarUV(tg); mk(tg, stoneM, g);

      /* door and windows on the tower */
      mk(frameCyl(240, 460, 200, 420, rFn, 0, 26, 0, true), stoneM, g);
      mk(glowCyl(200, 420, rFn, 0, 16, 0), amberM, g);
      var WIN = [], angs = [0.9, 2.4, -2.4, -0.9], hs = [1000, 1900];
      for (j = 0; j < angs.length; j++) for (k = 0; k < hs.length; k++) WIN.push(glowCyl(110, 240, rFn, angs[j], 18, hs[k]));
      mk(keep(mergeGeos(T, WIN)), glassM, g);

      /* conical cap, front hub strut and the hub-side frame */
      var cone = keep(new T.ConeGeometry(470, 900, 24, 1, false)); var cn = mk(cone, roofM, g); cn.position.set(0, 3150, 0);
      /* hub strut runs from inside the cap (z 300) to the hub face (z 550) so the sails hub is not floating in front of the cap */
      var body = new Geo().box(0, 2950, 425, 160, 160, 250, 0).build(T); keep(body); mk(body, stoneM, g);

      /* lightposts at the base */
      if (NK && NP && NP.hollow_l2) {
        var lp = NK.geometry('hollow_l2', 'k_lightpost-single', { colormap: '#4a5068' }, 'vs_post'), lms2 = [];
        if (lp) { for (k = 0; k < 4; k++) lms2.push(mat4(Math.cos(0.6 + k * PI / 2) * 900, 0, Math.sin(0.6 + k * PI / 2) * 900, 0, 1)); inst(g, lp, postM, lms2); }
      }
      var gm2 = keep(new T.CircleGeometry(1400, 40)); gm2.rotateX(-PI / 2); mk(gm2, mossM, g);

      /* sails: a rotating group about the hub, with spars, rails, rungs and cloth on three of four arms */
      sails = new T.Group(); sails.position.set(0, 2950, 520); g.add(sails);
      var hub = keep(new T.CylinderGeometry(180, 180, 210, 14)); hub.rotateX(PI / 2); mk(hub, barkM, sails);
      var fr = new Geo(), a;
      for (a = 0; a < 4; a++) {
        var ang = a * PI / 2, ca = Math.cos(ang), sa = Math.sin(ang), cxA = ca * 1310, cyA = sa * 1310, px = -sa, py = ca;
        fr.box(cxA, cyA, 0, 2180, 55, 55, 0, ang);
        fr.box(cxA + px * 210, cyA + py * 210, 0, 2180, 40, 40, 0, ang);
        fr.box(cxA - px * 210, cyA - py * 210, 0, 2180, 40, 40, 0, ang);
        var rungs = [420, 780, 1140, 1500, 1860, 2220], q2;
        for (q2 = 0; q2 < rungs.length; q2++) fr.box(ca * rungs[q2], sa * rungs[q2], 0, 40, 420, 40, 0, ang);
      }
      var frg = fr.build(T); keep(frg); mk(frg, barkM, sails);
      for (a = 0; a < 3; a++) {
        var pg = keep(new T.PlaneGeometry(400, 2080)), cl = mk(pg, clothM, sails), ag = a * PI / 2;
        cl.position.set(Math.cos(ag) * 1310, Math.sin(ag) * 1310, 0); cl.rotation.z = ag - PI / 2;
      }
      return sails;
    }

    /* ---------- placement: clear of every course point, and clear of the other heroes */
    function findSpot(frac, R, placed) {
      var base = Math.floor(frac * PL) % PL, stride = Math.max(1, Math.floor(PL / 24)), order = [0, 1, -1, 2, -2, 3, -3], o, s, lat;
      for (o = 0; o < order.length; o++) {
        var idx = ((base + order[o] * stride) % PL + PL) % PL, pt = P[idx], rv = pt.r || [1, 0, 0];
        var rl = Math.sqrt(rv[0] * rv[0] + rv[2] * rv[2]) || 1, rx = rv[0] / rl, rz = rv[2] / rl;
        for (s = 0; s < 2; s++) {
          var side = s ? -1 : 1;
          for (lat = CLEAR + R; lat < CLEAR + R + 4500; lat += 350) {
            var x = pt.p[0] + rx * side * lat, z = pt.p[2] + rz * side * lat, nr = nearestOf(P, x, z);
            if (nr.d < CLEAR + R) continue;
            var ok = true, j;
            for (j = 0; j < placed.length; j++) if (h2(placed[j].x - x, placed[j].z - z) < placed[j].R + R + 500) { ok = false; break; }
            if (ok) return { x: x, z: z, y: P[nr.i].p[1] - GROUND_DROP, R: R };
          }
        }
      }
      return null;
    }

    var oakL = oakLayout(rnd);
    var defs = [
      { frac: 0.18, R: 2600, make: function (g) { cathedral(g, rnd); } },
      { frac: 0.5, R: oakL.R, make: function (g) { oak(g, oakL); } },
      { frac: 0.82, R: 2600, make: function (g) { mill(g); } }
    ];
    var placed = [], built = 0, d;
    for (d = 0; d < defs.length; d++) {
      var spot = findSpot(defs[d].frac, defs[d].R, placed);
      if (!spot) continue;
      var hg = new T.Group();
      hg.position.set(spot.x, spot.y, spot.z); hg.rotation.y = rnd() * TAU;
      cur = hg; defs[d].make(hg); cur = null;
      group.add(hg); placed.push(spot); built++;
    }
    if (!built) return null;
    ctx.add(group);
    if (sails) ctx.addAnimated(function (t) { if (alive && sails) sails.rotation.z = t * 0.16; });

    return function () {
      alive = false;
      /* InstancedMesh owns GPU instance buffers: free them explicitly (shared NatureKit geometry is not touched) */
      group.traverse(function (o) { if (o.isInstancedMesh) { try { o.dispose(); } catch (e) {} } });
      if (group.parent) group.parent.remove(group);
      disp.forEach(function (o) { try { o.dispose(); } catch (e) {} });
      disp.length = 0;
    };
  }
})();
