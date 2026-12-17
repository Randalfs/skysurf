/* knives_b.js - detailed procedural CS:GO-style knives. Registers into window.KnifePack. Needs global THREE (r160). */
(function () {
  'use strict';
  var SKINS = ['Steel', 'Fade', 'Doppler', 'Slaughter', 'Case Hardened', 'Night', 'Gold'];
  var ROUGH = [0.3, 0.22, 0.26, 0.24, 0.3, 0.38, 0.2];
  var ACC = [0x7b828b, 0x5b4a8c, 0x3b3f48, 0x5c1a1e, 0x8a6a2a, 0x23262d, 0xd6a932];
  var CORD = [0x1d4d2a, 0xc43c8c, 0x2a5bd8, 0xb02020, 0xc9a042, 0x2e3a52, 0xf0d060];
  var GRIND = 0.24;
  var cache = {};

  /* ---------- utils ---------- */
  function rng(seed) {
    return function () {
      seed |= 0; seed = seed + 0x6D2B79F5 | 0;
      var t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function rgba(hex, a) {
    var n = parseInt(hex.slice(1), 16);
    return 'rgba(' + (n >> 16 & 255) + ',' + (n >> 8 & 255) + ',' + (n & 255) + ',' + a + ')';
  }
  function newCanvas(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function mkTex(c, srgb) {
    var t = new THREE.CanvasTexture(c);
    if (srgb !== false && THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
    return t;
  }
  function blob(g, x, y, r, hex, a) {
    var gr = g.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, rgba(hex, a)); gr.addColorStop(0.6, rgba(hex, a * 0.6)); gr.addColorStop(1, rgba(hex, 0));
    g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2);
  }
  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function smooth(x) { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }

  /* ---------- blade skin textures (u along blade, canvas bottom = cutting edge) ---------- */
  function drawSkin(g, w, h, i) {
    var R = rng(100 + i * 31), k, x, y, gr, cols;
    if (i === 0) { // brushed steel
      gr = g.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, '#dfe3e8'); gr.addColorStop(0.5, '#b8bec6'); gr.addColorStop(1, '#8f969f');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      for (k = 0; k < 2600; k++) {
        x = R() * w; y = R() * h;
        g.fillStyle = R() < 0.5 ? 'rgba(255,255,255,' + (0.05 + R() * 0.13) + ')' : 'rgba(40,50,60,' + (0.05 + R() * 0.12) + ')';
        g.fillRect(x, y, 20 + R() * 190, 1);
      }
    } else if (i === 1) { // fade
      gr = g.createLinearGradient(0, 0, w, 0);
      gr.addColorStop(0, '#4b2aa8'); gr.addColorStop(0.3, '#b43fd6'); gr.addColorStop(0.55, '#ff4fa0');
      gr.addColorStop(0.78, '#ff9a2e'); gr.addColorStop(1, '#ffe14a');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      for (k = 0; k < 900; k++) { g.fillStyle = 'rgba(255,255,255,' + R() * 0.07 + ')'; g.fillRect(R() * w, R() * h, 40 + R() * 160, 1); }
    } else if (i === 2) { // doppler
      g.fillStyle = '#070b24'; g.fillRect(0, 0, w, h);
      cols = ['#ff5fa8', '#2c4fd8', '#0b1250', '#000000', '#d63a9a', '#3a74ff'];
      for (k = 0; k < 90; k++) blob(g, R() * w, R() * h, 14 + R() * 46, cols[(R() * cols.length) | 0], 0.55 + R() * 0.4);
      for (k = 0; k < 18; k++) {
        g.strokeStyle = rgba(cols[(R() * cols.length) | 0], 0.3 + R() * 0.3); g.lineWidth = 3 + R() * 9;
        x = R() * w; y = R() * h; g.beginPath(); g.moveTo(x, y);
        g.bezierCurveTo(x + 60 + R() * 80, y - 40 + R() * 80, x + 120 + R() * 80, y - 50 + R() * 100, x + 200 + R() * 120, y - 30 + R() * 60); g.stroke();
      }
    } else if (i === 3) { // slaughter
      g.fillStyle = '#6d0b10'; g.fillRect(0, 0, w, h);
      cols = ['#c4161c', '#2a0306', '#e03a2a', '#8b0f14'];
      for (k = 0; k < 90; k++) blob(g, R() * w, R() * h, 8 + R() * 38, cols[(R() * cols.length) | 0], 0.5 + R() * 0.45);
      for (k = 0; k < 420; k++) { g.fillStyle = rgba(R() < 0.6 ? '#ff3b30' : '#1a0204', 0.35 + R() * 0.4); g.beginPath(); g.arc(R() * w, R() * h, 0.8 + R() * 3, 0, 6.283); g.fill(); }
    } else if (i === 4) { // case hardened
      g.fillStyle = '#264a99'; g.fillRect(0, 0, w, h);
      cols = ['#d9a93a', '#7040a8', '#1a2f6e', '#e8c866', '#3a79c9', '#5b2f8a'];
      for (k = 0; k < 190; k++) blob(g, R() * w, R() * h, 6 + R() * 28, cols[(R() * cols.length) | 0], 0.5 + R() * 0.45);
      for (k = 0; k < 900; k++) { g.fillStyle = rgba(cols[(R() * cols.length) | 0], 0.5); g.fillRect(R() * w, R() * h, 1 + R() * 2, 1 + R() * 2); }
    } else if (i === 5) { // night
      gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#2a2c33'); gr.addColorStop(1, '#14161a');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      for (k = 0; k < 1400; k++) { g.fillStyle = 'rgba(90,130,200,' + (0.1 + R() * 0.3) + ')'; g.fillRect(R() * w, R() * h, 1 + R() * 2, 1 + R()); }
      for (k = 0; k < 300; k++) { g.fillStyle = 'rgba(255,255,255,' + R() * 0.05 + ')'; g.fillRect(R() * w, R() * h, 30 + R() * 90, 1); }
    } else { // gold, engraved filigree
      gr = g.createLinearGradient(0, 0, 0, h);
      gr.addColorStop(0, '#fbe08a'); gr.addColorStop(0.45, '#d9a93a'); gr.addColorStop(1, '#a87a16');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.strokeStyle = 'rgba(110,70,10,0.6)'; g.lineWidth = 1;
      for (k = 0; k < 3; k++) {
        g.beginPath(); y = h * (0.42 + k * 0.1); g.moveTo(0, y);
        for (x = 0; x <= w; x += 6) g.lineTo(x, y + Math.sin(x * 0.09 + k) * (4 + k * 2)); g.stroke();
      }
      for (x = 14; x < w; x += 22) { g.beginPath(); g.arc(x, h * 0.55, 6, 0, 6.283); g.stroke(); g.beginPath(); g.arc(x + 11, h * 0.45, 3.5, 0, 6.283); g.stroke(); }
    }
    // common: grind face, spine swedge, engraved guide lines
    gr = g.createLinearGradient(0, h * (1 - GRIND), 0, h);
    gr.addColorStop(0, 'rgba(255,255,255,0.05)'); gr.addColorStop(1, 'rgba(255,255,255,0.35)');
    g.fillStyle = gr; g.fillRect(0, h * (1 - GRIND), w, h * GRIND);
    g.fillStyle = 'rgba(0,0,0,0.5)'; g.fillRect(0, h * (1 - GRIND) - 1, w, 2);
    g.fillStyle = 'rgba(255,255,255,0.9)'; g.fillRect(0, h - 2, w, 2);
    g.fillStyle = 'rgba(255,255,255,0.28)'; g.fillRect(0, 0, w, h * 0.07);
    g.fillStyle = 'rgba(0,0,0,0.3)'; g.fillRect(0, h * 0.07, w, 1);
    g.fillStyle = 'rgba(0,0,0,0.18)'; g.fillRect(0, h * 0.13, w * 0.8, 1);
  }
  function skinTex(i) {
    var key = 'skin' + i;
    if (!cache[key]) { var c = newCanvas(512, 128); drawSkin(c.getContext('2d'), 512, 128, i); cache[key] = mkTex(c, true); }
    return cache[key];
  }
  function brushTex() {
    if (!cache.brush) {
      var c = newCanvas(256, 64), g = c.getContext('2d'), R = rng(7), k;
      g.fillStyle = '#808080'; g.fillRect(0, 0, 256, 64);
      for (k = 0; k < 900; k++) { g.fillStyle = 'rgba(' + (R() < 0.5 ? '255,255,255,' : '0,0,0,') + (0.05 + R() * 0.12) + ')'; g.fillRect(R() * 256, R() * 64, 10 + R() * 120, 1); }
      cache.brush = mkTex(c, false);
    }
    return cache.brush;
  }

  /* ---------- handle textures ---------- */
  function drawHandle(g, w, h, type, col) {
    var R = rng(type.length * 977 + parseInt(col.slice(1), 16)), k, x, y, st;
    g.fillStyle = col; g.fillRect(0, 0, w, h);
    if (type === 'wrap') {
      st = w / 16; g.lineWidth = 4;
      for (k = -16; k <= 32; k++) {
        g.strokeStyle = 'rgba(0,0,0,0.5)'; g.beginPath(); g.moveTo(k * st, 0); g.lineTo(k * st + h * 0.5, h); g.stroke();
      }
      g.lineWidth = 1.5;
      for (k = -16; k <= 32; k++) {
        g.strokeStyle = 'rgba(255,255,255,0.14)'; g.beginPath(); g.moveTo(k * st + st * 0.5, 0); g.lineTo(k * st + st * 0.5 + h * 0.5, h); g.stroke();
      }
      for (y = 0; y < h; y += 64) { g.fillStyle = 'rgba(0,0,0,0.45)'; g.fillRect(0, y, w, 3); }
    } else if (type === 'g10') {
      for (k = 0; k < 2200; k++) { g.fillStyle = R() < 0.5 ? 'rgba(255,255,255,0.07)' : 'rgba(0,0,0,0.12)'; g.fillRect(R() * w, R() * h, 1 + R() * 2, 1 + R() * 2); }
      g.strokeStyle = 'rgba(255,255,255,0.09)'; g.lineWidth = 2;
      for (y = 0; y < h; y += 12) {
        g.beginPath(); g.moveTo(0, y);
        for (x = 0; x <= w; x += 8) g.lineTo(x, y + Math.sin(x * 6.283 * 3 / w + y * 0.3) * 4);
        g.stroke();
      }
    } else if (type === 'carbon') {
      g.fillStyle = '#0d0e11'; g.fillRect(0, 0, w, h);
      for (x = 0; x < w; x += 16) for (y = 0; y < h; y += 16) {
        if (((x + y) / 16) % 2 === 0) { g.fillStyle = 'rgba(255,255,255,0.09)'; g.fillRect(x, y, 16, 16); }
        g.fillStyle = 'rgba(255,255,255,0.05)'; g.fillRect(x, y + 7, 16, 2);
      }
      g.fillStyle = rgba(col, 0.25); g.fillRect(0, 0, w, h);
    } else if (type === 'wood') {
      for (k = 0; k < 130; k++) {
        x = R() * w; g.strokeStyle = R() < 0.5 ? 'rgba(0,0,0,0.22)' : 'rgba(255,230,180,0.12)'; g.lineWidth = 1 + R() * 2;
        g.beginPath(); g.moveTo(x, 0);
        for (y = 0; y <= h; y += 16) g.lineTo(x + Math.sin(y * 0.04 + k) * 5, y);
        g.stroke();
      }
      for (k = 0; k < 6; k++) { blob(g, R() * w, R() * h, 14 + R() * 18, '#000000', 0.18); }
    } else { // rubber checkering
      st = 8; g.lineWidth = 1.5;
      for (k = -40; k <= 70; k++) {
        g.strokeStyle = 'rgba(0,0,0,0.5)'; g.beginPath(); g.moveTo(k * st, 0); g.lineTo(k * st + h, h); g.stroke();
        g.strokeStyle = 'rgba(255,255,255,0.1)'; g.beginPath(); g.moveTo(k * st + 4, 0); g.lineTo(k * st + 4 - h, h); g.stroke();
        g.strokeStyle = 'rgba(0,0,0,0.5)'; g.beginPath(); g.moveTo(k * st, 0); g.lineTo(k * st - h, h); g.stroke();
      }
    }
  }
  function handleMat(style) {
    var key = 'h' + style[0] + style[1];
    if (!cache[key]) {
      var c = newCanvas(256, 256); drawHandle(c.getContext('2d'), 256, 256, style[0], style[1]);
      var t = mkTex(c, true), carbon = style[0] === 'carbon', wood = style[0] === 'wood';
      cache[key] = new THREE.MeshStandardMaterial({ map: t, bumpMap: t, bumpScale: style[0] === 'wood' ? 0.6 : 2.0, roughness: carbon ? 0.35 : wood ? 0.6 : 0.8, metalness: carbon ? 0.25 : 0.05, side: THREE.DoubleSide });
    }
    return cache[key];
  }

  /* ---------- geometry helpers ---------- */
  function interp(poly, z) {
    if (z >= poly[0][0]) return poly[0][1];
    for (var k = 1; k < poly.length; k++) {
      if (z >= poly[k][0]) {
        var a = poly[k - 1], b = poly[k], d = a[0] - b[0];
        return d < 1e-9 ? b[1] : a[1] + (b[1] - a[1]) * (a[0] - z) / d;
      }
    }
    return poly[poly.length - 1][1];
  }
  function spline(ctrl, n) {
    var c = new THREE.SplineCurve(ctrl.map(function (p) { return new THREE.Vector2(p[0], p[1]); }));
    return c.getPoints(n).map(function (v) { return [v.x, v.y]; });
  }
  // blade lofted from spine/edge polylines; flat grind faces, optional fuller, per-vertex shading
  function loftBlade(topC, botC, h, fl, mat, smoothIt) {
    var top = smoothIt === false ? topC : spline(topC, 70), bot = smoothIt === false ? botC : spline(botC, 70);
    var zb = top[0][0], zt = top[top.length - 1][0], zs = [], k, n = 26;
    for (k = 0; k <= n; k++) zs.push(zb + (zt - zb) * k / n);
    topC.concat(botC).forEach(function (p) { zs.push(p[0]); });
    zs.sort(function (a, b) { return b - a; });
    zs = zs.filter(function (z, i) { return i === 0 || zs[i - 1] - z > 0.004; });
    zs.push(zt); if (zs[zs.length - 2] - zt < 0.004) zs.splice(zs.length - 2, 1);
    var P = [], uv = [], col = [], idx = [], RING = 15, s, st;
    zs.forEach(function (z, si) {
      var yt = interp(top, z), yb = interp(bot, z), D = Math.max(0, yt - yb), hk = h * clamp(D / 0.035, 0.05, 1);
      var a = 0, f0 = 0.5, f1 = 0.7;
      if (fl && z <= fl.z0 && z >= fl.z1) { a = Math.min(smooth((fl.z0 - z) / 0.05), smooth((z - fl.z1) / 0.07)); f0 = fl.v0; f1 = fl.v1; }
      var u = (zb - z) / (zb - zt), fx = 1 - 0.5 * a;
      var prof = [[GRIND, 1, 0.95], [f0, 1, 0.88], [f0 + 0.04, fx, 0.66], [f1 - 0.04, fx, 0.66], [f1, 1, 0.88], [0.9, 1, 0.86], [1, 0.62, 0.78]];
      function put(v, x, c) { P.push(x, yb + v * D, z); uv.push(u, v); col.push(c, c, c); }
      put(0, 0, 1);
      for (s = 0; s < 7; s++) put(prof[s][0], -hk * prof[s][1], prof[s][2]);
      for (s = 6; s >= 0; s--) put(prof[s][0], hk * prof[s][1], prof[s][2]);
    });
    for (st = 0; st < zs.length - 1; st++) {
      for (k = 0; k < RING; k++) {
        var a0 = st * RING + k, a1 = st * RING + (k + 1) % RING, b0 = a0 + RING, b1 = a1 + RING;
        idx.push(a0, b0, a1, a1, b0, b1);
      }
    }
    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setIndex(idx);
    geo = geo.toNonIndexed(); geo.computeVertexNormals();
    return { mesh: new THREE.Mesh(geo, mat), top: top, bot: bot };
  }
  // extrude an outline given as [z,y] pairs, thickness along X (centred)
  function extrudeZY(pts, depth, bevel) {
    var s = new THREE.Shape();
    pts.forEach(function (p, i) { if (i) s.lineTo(-p[0], p[1]); else s.moveTo(-p[0], p[1]); });
    s.closePath();
    var o = bevel ? { depth: depth - 2 * bevel, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 1, curveSegments: 1 } : { depth: depth, bevelEnabled: false, curveSegments: 1 };
    var geo = new THREE.ExtrudeGeometry(s, o);
    geo.translate(0, 0, -(bevel ? depth - 2 * bevel : depth) / 2);
    geo.rotateY(Math.PI / 2);
    return geo;
  }
  function latheZ(pr, seg, mat, sx, sy) {
    var geo = new THREE.LatheGeometry(pr.map(function (p) { return new THREE.Vector2(p[0], p[1]); }), seg);
    geo.rotateX(Math.PI / 2);
    if (sx || sy) geo.scale(sx || 1, sy || 1, 1);
    return new THREE.Mesh(geo, mat);
  }
  function at(g, mesh, x, y, z) { mesh.position.set(x || 0, y || 0, z || 0); g.add(mesh); return mesh; }
  function cylX(g, mat, r, len, x, y, z, seg) {
    var geo = new THREE.CylinderGeometry(r, r, len, seg || 8); geo.rotateZ(Math.PI / 2);
    return at(g, new THREE.Mesh(geo, mat), x, y, z);
  }
  function box(g, mat, w, hh, d, x, y, z) { return at(g, new THREE.Mesh(new THREE.BoxGeometry(w, hh, d), mat), x, y, z); }
  function torus(g, mat, R, r, x, y, z, rotY, rotZ) {
    var m = at(g, new THREE.Mesh(new THREE.TorusGeometry(R, r, 6, 14), mat), x, y, z);
    m.rotation.y = rotY || 0; m.rotation.z = rotZ || 0; return m;
  }
  function handleProfile(z0, z1, r, grooves) {
    var n = 30, pr = [[0.001, z0]], j, s, rr;
    for (j = 0; j <= n; j++) {
      s = j / n; rr = r * (1 + 0.06 * Math.sin(Math.PI * s));
      (grooves || []).forEach(function (sk) { rr -= r * 0.11 * Math.exp(-Math.pow((s - sk) / 0.03, 2)); });
      if (s < 0.03) rr *= 0.96; if (s > 0.97) rr *= 0.96;
      pr.push([rr, z0 + (z1 - z0) * s]);
    }
    pr.push([0.001, z1]);
    return pr;
  }
  function mats(i) {
    function bm(vc) {
      return new THREE.MeshStandardMaterial({ map: skinTex(i), bumpMap: brushTex(), bumpScale: 0.4, color: 0xffffff, metalness: 0.9, roughness: ROUGH[i], envMapIntensity: 1.4, vertexColors: vc, side: THREE.DoubleSide });
    }
    return {
      blade: bm(true), solid: bm(false),
      trim: new THREE.MeshStandardMaterial({ color: ACC[i], metalness: 0.85, roughness: 0.35, envMapIntensity: 1.2, side: THREE.DoubleSide }),
      dark: new THREE.MeshStandardMaterial({ color: 0x15181c, metalness: 0.6, roughness: 0.45 }),
      cord: new THREE.MeshStandardMaterial({ color: CORD[i], roughness: 0.9, metalness: 0 })
    };
  }
  // handle + pins + pommel + lanyard hole + paracord loop
  function grip(G, M, o) {
    var r = o.r || 0.045;
    G.add(latheZ(handleProfile(0.02, 0.32, r, o.grooves), 16, handleMat(o.style), 0.92, 1));
    (o.pins || []).forEach(function (z) { cylX(G, M.trim, 0.0075, r * 2 * 0.92 + 0.006, 0, 0, z, 8); });
    G.add(latheZ(o.pommel || [[0.001, 0.32], [0.045, 0.32], [0.051, 0.335], [0.047, 0.355], [0.032, 0.375], [0.001, 0.38]], 14, M.trim, 0.92, 1));
    G.add(latheZ([[0.001, 0.0], [0.05, 0.0], [0.052, 0.012], [0.047, 0.03], [0.001, 0.03]], 14, M.trim, 0.92, 1)); // bolster
    torus(G, M.trim, 0.014, 0.005, 0, 0, 0.388, Math.PI / 2);
    torus(G, M.cord, 0.03, 0.0055, 0.004, 0, 0.405, Math.PI / 2, 0.3);
  }
  function guard(G, M, len, rx, rz, z, ymid) {
    var geo = new THREE.CylinderGeometry(rx, rx, len, 10); geo.scale(1, 1, rz / rx);
    at(G, new THREE.Mesh(geo, M.trim), 0, ymid || 0, z);
    [-1, 1].forEach(function (sg) {
      var sp = new THREE.SphereGeometry(rx, 8, 6); sp.scale(1, 0.8, rz / rx);
      at(G, new THREE.Mesh(sp, M.trim), 0, (ymid || 0) + sg * len / 2, z);
    });
  }
  function jimping(G, M, topPoly, z0, n, step, w) {
    for (var k = 0; k < n; k++) {
      var z = z0 - k * step;
      box(G, M.trim, w, 0.006, 0.009, 0, interp(topPoly, z) + 0.002, z);
    }
  }
  function teeth(G, M, topPoly, z0, n, step, hh, w) {
    var geo = extrudeZY([[0, -0.004], [-step, -0.004], [-step, hh]], w, 0);
    for (var k = 0; k < n; k++) {
      var z = z0 - k * step;
      at(G, new THREE.Mesh(geo, M.trim), 0, interp(topPoly, z - step * 0.5), z);
    }
  }
  function finish(G) { G.userData.grip = { z0: 0.02, z1: 0.32, r: 0.045 }; return G; }

  /* ---------- handle styles per skin ---------- */
  var HS = {
    gut: [['g10', '#1c1f24'], ['g10', '#3a2152'], ['carbon', '#101114'], ['rubber', '#3a0d10'], ['wood', '#6b4423'], ['rubber', '#15171b'], ['wood', '#3b2a18']],
    m9: [['rubber', '#1e2127'], ['wrap', '#2a2f38'], ['carbon', '#14161a'], ['g10', '#4a0e12'], ['rubber', '#2a2418'], ['wrap', '#14161a'], ['g10', '#202020']],
    falchion: [['wood', '#7a5130'], ['wood', '#5a2e4f'], ['wrap', '#1b2a55'], ['wood', '#401a14'], ['wood', '#8a6a3a'], ['g10', '#101216'], ['wood', '#3a2a12']],
    axe: [['wood', '#8a5a2e'], ['wood', '#5a3a6a'], ['wood', '#2a3a66'], ['wood', '#5a1e1a'], ['wood', '#7a6030'], ['wood', '#25272c'], ['wood', '#6a4a20']],
    energy: [['carbon', '#1a1c22'], ['rubber', '#2a1a30'], ['carbon', '#1a2030'], ['rubber', '#301818'], ['carbon', '#2a2418'], ['rubber', '#14121a'], ['carbon', '#2a2210']]
  };

  /* ---------- knives ---------- */
  function buildGut(i) {
    var M = mats(i), G = new THREE.Group();
    var res = loftBlade([[0.03, 0.036], [-0.1, 0.04], [-0.3, 0.042], [-0.5, 0.036], [-0.64, 0.02], [-0.75, -0.012]],
      [[0.03, -0.05], [-0.1, -0.082], [-0.28, -0.105], [-0.46, -0.092], [-0.62, -0.05], [-0.75, -0.012]], 0.014,
      { z0: -0.03, z1: -0.46, v0: 0.5, v1: 0.7 }, M.blade);
    G.add(res.mesh);
    grip(G, M, { style: HS.gut[i], grooves: [0.25, 0.42, 0.59], pins: [0.08, 0.17, 0.27] });
    guard(G, M, 0.13, 0.016, 0.014, 0.0, -0.01);
    jimping(G, M, res.top, -0.03, 9, 0.02, 0.02);
    box(G, M.dark, 0.034, 0.008, 0.02, 0, -0.045, 0.012); // blade ricasso plate
    return finish(G);
  }
  function buildM9(i) {
    var M = mats(i), G = new THREE.Group();
    var res = loftBlade([[0.03, 0.075], [-0.3, 0.075], [-0.62, 0.075], [-0.75, 0.062]],
      [[0.03, -0.07], [-0.3, -0.075], [-0.58, -0.075], [-0.645, -0.066], [-0.75, 0.062]], 0.017,
      { z0: -0.05, z1: -0.56, v0: 0.42, v1: 0.64 }, M.blade, false);
    G.add(res.mesh);
    grip(G, M, { style: HS.m9[i], grooves: [0.2, 0.38, 0.56, 0.74], pins: [0.1, 0.27], pommel: [[0.001, 0.32], [0.046, 0.32], [0.054, 0.335], [0.05, 0.36], [0.036, 0.375], [0.001, 0.38]] });
    guard(G, M, 0.2, 0.014, 0.016, 0.0, 0);
    torus(G, M.trim, 0.027, 0.007, 0, 0.12, 0.0, 0, 0); // muzzle ring (axis along blade)
    torus(G, M.trim, 0.03, 0.006, 0, 0.0, 0.31, 0, 0); // ring at the butt end of the grip
    teeth(G, M, res.top, -0.1, 12, 0.032, 0.016, 0.014); // saw spine
    box(G, M.dark, 0.036, 0.012, 0.05, 0, -0.03, 0.012);
    return finish(G);
  }
  function buildFalchion(i) {
    var M = mats(i), G = new THREE.Group();
    var res = loftBlade([[0.03, 0.05], [-0.15, 0.062], [-0.35, 0.07], [-0.5, 0.06], [-0.62, 0.035], [-0.7, 0.0], [-0.75, -0.03]],
      [[0.03, -0.06], [-0.12, -0.095], [-0.3, -0.12], [-0.48, -0.115], [-0.62, -0.09], [-0.7, -0.058], [-0.75, -0.03]], 0.016,
      { z0: -0.04, z1: -0.6, v0: 0.46, v1: 0.66 }, M.blade);
    G.add(res.mesh);
    grip(G, M, { style: HS.falchion[i], grooves: [0.22, 0.4, 0.58, 0.76], pins: [0.07, 0.16, 0.25] });
    guard(G, M, 0.18, 0.014, 0.013, 0.0, 0);
    box(G, M.trim, 0.03, 0.03, 0.02, 0, 0.09, 0.0);
    box(G, M.trim, 0.03, 0.03, 0.02, 0, -0.09, 0.0);
    jimping(G, M, res.top, -0.02, 6, 0.018, 0.02);
    return finish(G);
  }
  function buildAxe(i) {
    var M = mats(i), G = new THREE.Group(), hm = handleMat(HS.axe[i]);
    var wrapMat = handleMat(['wrap', ['#3a2a1c', '#4a2a5a', '#1a2a50', '#4a1a1a', '#4a3a1a', '#1c1e22', '#3a2a10'][i]]);
    G.add(latheZ(handleProfile(0.02, 0.32, 0.045, [0.2, 0.8]), 16, wrapMat, 0.92, 1));
    var haft = latheZ([[0.001, -0.42], [0.03, -0.42], [0.032, -0.2], [0.036, 0.0], [0.04, 0.03], [0.001, 0.03]], 12, hm, 0.9, 1); G.add(haft);
    G.add(latheZ([[0.001, 0.32], [0.046, 0.32], [0.056, 0.335], [0.05, 0.36], [0.034, 0.376], [0.001, 0.38]], 14, M.trim, 0.92, 1));
    torus(G, M.trim, 0.014, 0.005, 0, 0, 0.388, Math.PI / 2);
    torus(G, M.cord, 0.03, 0.0055, 0.004, 0, 0.405, Math.PI / 2, 0.3);
    [0.1, 0.22].forEach(function (z) { cylX(G, M.trim, 0.0075, 0.092, 0, 0, z, 8); });
    // head
    var hp = [[-0.22, 0.052], [-0.30, 0.058], [-0.40, 0.07], [-0.48, 0.10], [-0.55, 0.125], [-0.61, 0.15], [-0.645, 0.10], [-0.66, 0.04], [-0.665, -0.02],
      [-0.655, -0.09], [-0.635, -0.16], [-0.62, -0.20], [-0.58, -0.165], [-0.53, -0.125], [-0.48, -0.09], [-0.42, -0.065], [-0.34, -0.058], [-0.22, -0.052]];
    var geo = extrudeZY(hp, 0.058, 0.004), pos = geo.attributes.position, uvs = [], k, z, y, f;
    for (k = 0; k < pos.count; k++) {
      z = pos.getZ(k); y = pos.getY(k);
      f = 1 - 0.9 * smooth((-0.43 - z) / 0.235);
      pos.setX(k, pos.getX(k) * f);
      var zf = -0.665 + 0.045 * Math.pow(y / 0.2, 2);
      uvs.push(clamp((y + 0.21) / 0.36, 0, 1), clamp((z - zf) / 0.2, 0, 1));
    }
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.computeVertexNormals();
    G.add(new THREE.Mesh(geo, M.solid));
    // eye collar, wedge, rivets, beard hook
    G.add(latheZ([[0.001, -0.22], [0.038, -0.22], [0.042, -0.235], [0.04, -0.4], [0.001, -0.4]], 12, M.trim, 0.85, 1));
    box(G, M.dark, 0.012, 0.018, 0.1, 0, 0.044, -0.31);
    [[-0.26, 0.02], [-0.37, 0.02], [-0.26, -0.02], [-0.37, -0.02]].forEach(function (p) {
      [-1, 1].forEach(function (sg) { at(G, new THREE.Mesh(new THREE.SphereGeometry(0.0085, 6, 5), M.trim), sg * 0.034, p[1], p[0]); });
    });
    return finish(G);
  }

  var ENERGY = [
    [['#7ffcff', 0], ['#19c8ff', 0.5], ['#0a6cff', 1]],
    [['#ff2fd0', 0], ['#ff6a3a', 0.55], ['#ffb02e', 1]],
    [['#2a6bff', 0], ['#ff4fc0', 0.25], ['#2a6bff', 0.5], ['#ff4fc0', 0.75], ['#9a6bff', 1]],
    [['#ff6a3a', 0], ['#ff1a1a', 0.5], ['#a00000', 1]],
    [['#ffcc33', 0], ['#ffee99', 0.4], ['#33a0ff', 1]],
    [['#7a2cff', 0], ['#13061f', 0.5], ['#a050ff', 1]],
    [['#fff0a0', 0], ['#ffc933', 0.5], ['#e09a10', 1]]
  ];
  function energyTex(i) {
    var key = 'en' + i;
    if (!cache[key]) {
      var c = newCanvas(16, 256), g = c.getContext('2d'), gr = g.createLinearGradient(0, 256, 0, 0), R = rng(900 + i), k;
      ENERGY[i].forEach(function (s) { gr.addColorStop(s[1], s[0]); });
      g.fillStyle = gr; g.fillRect(0, 0, 16, 256);
      for (k = 0; k < 40; k++) { g.fillStyle = 'rgba(255,255,255,' + R() * 0.15 + ')'; g.fillRect(0, R() * 256, 16, 1 + R() * 3); }
      cache[key] = mkTex(c, true);
    }
    return cache[key];
  }
  function buildEnergy(i) {
    var G = new THREE.Group(), tex = energyTex(i), first = ENERGY[i][0][0], k;
    var trim = new THREE.MeshStandardMaterial({ color: 0x3a3e48, metalness: 0.9, roughness: 0.3, envMapIntensity: 1.2, side: THREE.DoubleSide });
    var hilt = new THREE.MeshStandardMaterial({ color: 0x22252c, metalness: 0.8, roughness: 0.4 });
    var M = { trim: trim, dark: hilt, cord: new THREE.MeshStandardMaterial({ color: CORD[i], roughness: 0.9 }) };
    var glowC = new THREE.Color(first);
    var shell = new THREE.MeshStandardMaterial({ color: 0xffffff, map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 1.5, transparent: true, opacity: 0.6, roughness: 0.3, metalness: 0, depthWrite: false, side: THREE.DoubleSide });
    var halo = new THREE.MeshStandardMaterial({ color: 0xffffff, map: tex, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 1.2, transparent: true, opacity: 0.22, roughness: 1, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide });
    var core = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: glowC.clone().lerp(new THREE.Color(0xffffff), 0.7), emissiveIntensity: 2.2, roughness: 0.4 });
    var vent = new THREE.MeshStandardMaterial({ color: glowC, emissive: glowC, emissiveIntensity: 1.6, roughness: 0.4 });
    grip(G, { trim: trim, cord: M.cord }, { style: HS.energy[i], grooves: [0.3, 0.5, 0.7], pins: [] });
    [0.08, 0.14, 0.26].forEach(function (z) { torus(G, trim, 0.044, 0.004, 0, 0, z, 0, 0).scale.set(0.92, 1, 1); });
    [-1, 1].forEach(function (sg) { box(G, vent, 0.006, 0.03, 0.09, sg * 0.043, 0, 0.17); }); // power cell windows
    // emitter guard
    G.add(latheZ([[0.034, 0.02], [0.052, 0.016], [0.058, -0.008], [0.05, -0.04], [0.04, -0.062], [0.036, -0.07]], 16, trim, 1, 1));
    torus(G, vent, 0.04, 0.005, 0, 0, -0.072, 0, 0);
    for (k = 0; k < 8; k++) {
      var a = k / 8 * 6.2832; box(G, vent, 0.01, 0.014, 0.034, Math.cos(a) * 0.056, Math.sin(a) * 0.056, -0.012).rotation.z = a - 1.5708;
    }
    box(G, trim, 0.012, 0.14, 0.024, 0, 0, 0.012); // quillon bar
    // plasma blade
    function prof(R0, z0, z1, n) {
      var pr = [], s, j;
      for (j = 0; j <= n; j++) { s = j / n; pr.push([R0 * Math.sqrt(Math.max(0, 1 - Math.pow(s, 4))) * (j === 0 ? 0.9 : 1), z0 + (z1 - z0) * s]); }
      return pr;
    }
    G.add(latheZ(prof(0.034, -0.07, -0.75, 16), 14, shell, 0.55, 1));
    G.add(latheZ(prof(0.052, -0.07, -0.76, 14), 12, halo, 0.7, 1));
    G.add(latheZ(prof(0.013, -0.07, -0.73, 12), 10, core, 0.6, 1));
    G.userData.glowMats = [shell, halo, core, vent];
    return finish(G);
  }

  /* ---------- registration ---------- */
  var defs = [
    ['gut', 'Gut Knife', buildGut], ['m9', 'M9 Bayonet', buildM9], ['falchion', 'Falchion Knife', buildFalchion],
    ['axe', 'Battle Axe', buildAxe], ['energy', 'Energy Blade', buildEnergy]
  ];
  window.KnifePack = window.KnifePack || [];
  defs.forEach(function (d) {
    window.KnifePack.push({
      id: d[0], name: d[1], skins: SKINS.slice(),
      build: function (skinIndex) { return d[2](clamp(skinIndex | 0, 0, SKINS.length - 1)); }
    });
  });
})();
