(function () {
  'use strict';
  var SK = ['Steel', 'Fade', 'Doppler', 'Slaughter', 'Case Hardened', 'Night', 'Gold'];
  var PAL = [
    { bevel: 0xeef2f6, metal: 0x8b929b, cord: 0x2a2f36, hk: 'g10', hc: '#1f2328', ro: 0.28 },
    { bevel: 0xf0d0ff, metal: 0x7b6a98, cord: 0x7a2c8f, hk: 'carbon', hc: '#16181b', ro: 0.25 },
    { bevel: 0xc8d8ff, metal: 0x3a4a7a, cord: 0x1c3f8a, hk: 'rubber', hc: '#1a1e28', ro: 0.25 },
    { bevel: 0xffc0c0, metal: 0x7a2830, cord: 0x8a1018, hk: 'g10', hc: '#4a0c12', ro: 0.28 },
    { bevel: 0xe0dcff, metal: 0x8a7a40, cord: 0x6b5a2a, hk: 'wood', hc: '#6a4423', ro: 0.3 },
    { bevel: 0x8a96a8, metal: 0x2a2e34, cord: 0x15171b, hk: 'g10', hc: '#0f1114', ro: 0.38 },
    { bevel: 0xfff2b0, metal: 0xd8aa30, cord: 0xb08a20, hk: 'g10', hc: '#241d10', ro: 0.2 }
  ];
  var PI = Math.PI;

  /* ---------- canvas helpers ---------- */
  function rng(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function mk(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function rgba(hex, a) {
    return 'rgba(' + ((hex >> 16) & 255) + ',' + ((hex >> 8) & 255) + ',' + (hex & 255) + ',' + a + ')';
  }
  function mkTex(cv, rx, ry) {
    var t = new THREE.CanvasTexture(cv);
    if (THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(rx || 1, ry || 1);
    t.anisotropy = 4;
    return t;
  }
  function blob(c, r, x, y, rad, col, a, sx, rot) {
    c.save(); c.translate(x, y); c.rotate(rot || 0); c.scale(sx || 1, 1);
    var g = c.createRadialGradient(0, 0, 0, 0, 0, rad);
    g.addColorStop(0, rgba(col, a)); g.addColorStop(1, rgba(col, 0));
    c.fillStyle = g; c.beginPath(); c.arc(0, 0, rad, 0, PI * 2); c.fill();
    c.restore();
  }

  var texCache = {};
  function bladeTex(i) {
    var key = 'b' + i;
    if (texCache[key]) return texCache[key];
    var W = 256, H = 96, cv = mk(W, H), c = cv.getContext('2d'), r = rng(100 + i * 77), k, g, x, y, n;
    var cols;
    if (i === 0) {
      g = c.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#b9c0c8'); g.addColorStop(0.5, '#e4e9ee'); g.addColorStop(1, '#9aa2ab');
      c.fillStyle = g; c.fillRect(0, 0, W, H);
      for (k = 0; k < 320; k++) {
        y = r() * H; x = r() * W;
        c.strokeStyle = r() < 0.5 ? 'rgba(255,255,255,' + (0.1 + r() * 0.3) + ')' : 'rgba(60,70,80,' + (0.08 + r() * 0.2) + ')';
        c.lineWidth = 0.5 + r() * 0.8; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 40 + r() * 200, y + (r() - 0.5) * 1.5); c.stroke();
      }
    } else if (i === 1) {
      g = c.createLinearGradient(0, 0, W, 0);
      g.addColorStop(0, '#5b2bb0'); g.addColorStop(0.28, '#b53ac8'); g.addColorStop(0.5, '#ff5aa5');
      g.addColorStop(0.72, '#ff9a3c'); g.addColorStop(1, '#ffe45a');
      c.fillStyle = g; c.fillRect(0, 0, W, H);
      g = c.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, 'rgba(255,255,255,0.22)'); g.addColorStop(0.5, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(0,0,0,0.25)');
      c.fillStyle = g; c.fillRect(0, 0, W, H);
      for (k = 0; k < 90; k++) {
        y = r() * H; x = r() * W; c.strokeStyle = 'rgba(255,255,255,' + (0.05 + r() * 0.1) + ')';
        c.lineWidth = 0.7; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 30 + r() * 100, y); c.stroke();
      }
    } else if (i === 2) {
      c.fillStyle = '#0d1030'; c.fillRect(0, 0, W, H);
      cols = [0x1b2f8c, 0xe0489a, 0x06070f, 0x2b4fd0, 0xff7ab8, 0x0a0a18, 0x3a5aff];
      for (k = 0; k < 70; k++) blob(c, r, 0 + r() * W, r() * H, 10 + r() * 24, cols[(r() * cols.length) | 0], 0.55 + r() * 0.4, 1 + r() * 2.2, r() * 1.2 - 0.6);
    } else if (i === 3) {
      c.fillStyle = '#5a0a0f'; c.fillRect(0, 0, W, H);
      cols = [0xc01020, 0xff2a30, 0x2a0408, 0x8a0c14, 0x120204];
      for (k = 0; k < 60; k++) blob(c, r, r() * W, r() * H, 8 + r() * 26, cols[(r() * cols.length) | 0], 0.6 + r() * 0.4, 1 + r() * 1.8, r() * 3);
      for (k = 0; k < 160; k++) {
        c.fillStyle = r() < 0.6 ? 'rgba(210,20,30,0.8)' : 'rgba(30,2,6,0.8)';
        c.beginPath(); c.arc(r() * W, r() * H, 0.6 + r() * 2.2, 0, PI * 2); c.fill();
      }
      for (k = 0; k < 40; k++) {
        x = r() * W; y = r() * H; c.strokeStyle = 'rgba(20,0,4,0.5)'; c.lineWidth = 0.8;
        c.beginPath(); c.moveTo(x, y); c.bezierCurveTo(x + 20, y + 8, x + 40, y - 8, x + 60 + r() * 40, y + 4); c.stroke();
      }
    } else if (i === 4) {
      c.fillStyle = '#243a8a'; c.fillRect(0, 0, W, H);
      cols = [0xd8a828, 0x6a2a9a, 0x3a6ad0, 0x8a5a20, 0x1a2a6a, 0xe8c050];
      for (k = 0; k < 110; k++) blob(c, r, r() * W, r() * H, 5 + r() * 15, cols[(r() * cols.length) | 0], 0.5 + r() * 0.45, 1 + r() * 1.5, r() * 3);
      for (k = 0; k < 500; k++) {
        c.fillStyle = r() < 0.5 ? 'rgba(255,230,140,0.4)' : 'rgba(10,10,50,0.4)';
        c.fillRect(r() * W, r() * H, 1.3, 1.3);
      }
    } else if (i === 5) {
      g = c.createLinearGradient(0, 0, 0, H);
      g.addColorStop(0, '#202328'); g.addColorStop(0.5, '#2a2e34'); g.addColorStop(1, '#14161a');
      c.fillStyle = g; c.fillRect(0, 0, W, H);
      for (k = 0; k < 600; k++) {
        c.fillStyle = 'rgba(' + (70 + (r() * 40 | 0)) + ',' + (110 + (r() * 50 | 0)) + ',210,' + (0.15 + r() * 0.5) + ')';
        c.fillRect(r() * W, r() * H, 1 + r(), 1 + r());
      }
      for (k = 0; k < 60; k++) {
        y = r() * H; x = r() * W; c.strokeStyle = 'rgba(120,150,210,0.06)'; c.lineWidth = 0.7;
        c.beginPath(); c.moveTo(x, y); c.lineTo(x + 20 + r() * 120, y); c.stroke();
      }
    } else {
      g = c.createLinearGradient(0, 0, W, H);
      g.addColorStop(0, '#8a6414'); g.addColorStop(0.3, '#f5d060'); g.addColorStop(0.55, '#b88a20'); g.addColorStop(0.8, '#ffe590'); g.addColorStop(1, '#a87c1c');
      c.fillStyle = g; c.fillRect(0, 0, W, H);
      c.strokeStyle = 'rgba(109,74,10,0.75)'; c.lineWidth = 1.1;
      for (k = 0; k < 4; k++) {
        c.beginPath(); y = 16 + k * 20;
        for (x = 0; x <= W; x += 4) { if (x === 0) c.moveTo(x, y + Math.sin(x * 0.09 + k) * 5); else c.lineTo(x, y + Math.sin(x * 0.09 + k) * 5); }
        c.stroke();
      }
      for (k = 0; k < 14; k++) {
        x = 14 + k * 17; y = 24 + (k % 2) * 40;
        for (n = 0; n < 3; n++) { c.beginPath(); c.arc(x, y, 3 + n * 3.2, 0, PI * 1.6 + n); c.stroke(); }
      }
      for (k = 0; k < 120; k++) {
        y = r() * H; x = r() * W; c.strokeStyle = 'rgba(255,240,170,' + (0.08 + r() * 0.15) + ')'; c.lineWidth = 0.6;
        c.beginPath(); c.moveTo(x, y); c.lineTo(x + 30 + r() * 100, y); c.stroke();
      }
    }
    return (texCache[key] = mkTex(cv, 1, 1));
  }

  function handleTex(kind, hex, along) {
    var key = 'h' + kind + hex + along;
    if (texCache[key]) return texCache[key];
    var cv = mk(128, 128), c = cv.getContext('2d'), r = rng(kind.length * 31 + hex.length * 7 + (along === 'u' ? 5 : 9)), k, x, y, tx, ty, u = along === 'u';
    c.fillStyle = hex; c.fillRect(0, 0, 128, 128);
    if (kind === 'g10') {
      for (k = 0; k < 800; k++) {
        c.fillStyle = r() < 0.5 ? 'rgba(255,255,255,' + (0.04 + r() * 0.08) + ')' : 'rgba(0,0,0,' + (0.15 + r() * 0.2) + ')';
        c.fillRect(r() * 128, r() * 128, 1.5, 1.5);
      }
      c.strokeStyle = 'rgba(0,0,0,0.4)'; c.lineWidth = 1;
      for (k = 0; k < 128; k += 8) {
        c.beginPath(); c.moveTo(k, 0); c.lineTo(k, 128); c.stroke();
        c.beginPath(); c.moveTo(0, k); c.lineTo(128, k); c.stroke();
      }
    } else if (kind === 'carbon') {
      for (tx = 0; tx < 16; tx++) for (ty = 0; ty < 16; ty++) {
        c.fillStyle = ((tx + ty) & 1) ? 'rgba(255,255,255,0.1)' : 'rgba(0,0,0,0.3)';
        c.fillRect(tx * 8, ty * 8, 8, 8);
        c.strokeStyle = ((tx + ty) & 1) ? 'rgba(255,255,255,0.12)' : 'rgba(255,255,255,0.07)'; c.lineWidth = 1;
        for (k = 1; k < 8; k += 2) {
          c.beginPath();
          if ((tx + ty) & 1) { c.moveTo(tx * 8, ty * 8 + k); c.lineTo(tx * 8 + 8, ty * 8 + k); } else { c.moveTo(tx * 8 + k, ty * 8); c.lineTo(tx * 8 + k, ty * 8 + 8); }
          c.stroke();
        }
      }
    } else if (kind === 'wood') {
      for (k = 0; k < 90; k++) {
        var p = r() * 128, ph = r() * 6, a = 1 + r() * 2.5;
        c.strokeStyle = r() < 0.7 ? 'rgba(20,8,0,' + (0.15 + r() * 0.25) + ')' : 'rgba(255,200,120,0.1)';
        c.lineWidth = 0.6 + r() * 1.4; c.beginPath();
        for (x = 0; x <= 128; x += 8) {
          y = p + Math.sin(x * 0.07 + ph) * a;
          if (u) { if (x === 0) c.moveTo(x, y); else c.lineTo(x, y); } else { if (x === 0) c.moveTo(y, x); else c.lineTo(y, x); }
        }
        c.stroke();
      }
    } else { // rubber
      for (x = 4; x < 128; x += 8) for (y = 4; y < 128; y += 8) {
        c.fillStyle = 'rgba(0,0,0,0.5)'; c.beginPath(); c.arc(x, y, 2.4, 0, PI * 2); c.fill();
        c.fillStyle = 'rgba(255,255,255,0.06)'; c.beginPath(); c.arc(x + 1, y + 1, 1.2, 0, PI * 2); c.fill();
      }
    }
    return (texCache[key] = mkTex(cv, u ? 3 : 8, u ? 1 : 3));
  }

  var logoCache = null;
  function logoTex() {
    if (logoCache) return logoCache;
    var cv = mk(256, 64), c = cv.getContext('2d'), k;
    c.strokeStyle = 'rgba(30,34,40,0.85)'; c.fillStyle = 'rgba(30,34,40,0.85)'; c.lineWidth = 2;
    c.beginPath(); c.arc(32, 32, 17, 0, PI * 2); c.stroke();
    c.beginPath(); c.moveTo(20, 40); c.lineTo(32, 18); c.lineTo(44, 40); c.stroke();
    c.fillRect(66, 22, 90, 4); c.fillRect(66, 32, 120, 3); c.fillRect(66, 40, 60, 3);
    for (k = 0; k < 8; k++) c.fillRect(170 + k * 10, 22, 5, 4 + (k % 3) * 2);
    c.fillRect(200, 40, 40, 2);
    logoCache = mkTex(cv, 1, 1);
    logoCache.wrapS = logoCache.wrapT = THREE.ClampToEdgeWrapping;
    return logoCache;
  }

  /* ---------- materials ---------- */
  function skinMats(i) {
    var P = PAL[i], bt = bladeTex(i), ht = handleTex(P.hk, P.hc, 'v'), hu = handleTex(P.hk, P.hc, 'u');
    var rough = P.hk === 'wood' ? 0.55 : (P.hk === 'rubber' ? 0.9 : 0.7);
    return {
      i: i, P: P,
      blade: new THREE.MeshStandardMaterial({ color: 0xffffff, map: bt, metalness: i === 6 ? 1 : 0.9, roughness: P.ro, bumpMap: (i === 0 || i === 5 || i === 6) ? bt : null, bumpScale: 0.4, envMapIntensity: 1.4 }),
      bevel: new THREE.MeshStandardMaterial({ color: P.bevel, metalness: 1, roughness: 0.15, side: THREE.DoubleSide, envMapIntensity: 1.6 }),
      dark: new THREE.MeshStandardMaterial({ color: 0x0b0d10, metalness: 0.5, roughness: 0.5 }),
      metal: new THREE.MeshStandardMaterial({ color: P.metal, metalness: 0.95, roughness: 0.35, envMapIntensity: 1.3 }),
      brass: new THREE.MeshStandardMaterial({ color: i === 6 ? 0xffd24a : 0xc9a24a, metalness: 1, roughness: 0.3 }),
      cord: new THREE.MeshStandardMaterial({ color: P.cord, roughness: 0.9, metalness: 0 }),
      hv: new THREE.MeshStandardMaterial({ color: 0xffffff, map: ht, bumpMap: ht, bumpScale: 1.2, roughness: rough, metalness: 0.05 }),
      hu: new THREE.MeshStandardMaterial({ color: 0xffffff, map: hu, bumpMap: hu, bumpScale: 1.2, roughness: rough, metalness: 0.05 }),
      decal: new THREE.MeshBasicMaterial({ map: logoTex(), transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, opacity: 0.8 })
    };
  }

  /* ---------- geometry helpers ---------- */
  function remap(geo) {
    geo.computeBoundingBox();
    var bb = geo.boundingBox, uv = geo.attributes.uv, p = geo.attributes.position;
    var lz = (bb.max.z - bb.min.z) || 1, ly = (bb.max.y - bb.min.y) || 1;
    for (var i = 0; i < p.count; i++) uv.setXY(i, (bb.max.z - p.getZ(i)) / lz, (p.getY(i) - bb.min.y) / ly);
    uv.needsUpdate = true;
  }
  function shapeGeo(pts, holes, depth, bt, bs, bo, bseg) {
    var s = new THREE.Shape();
    pts.forEach(function (p, i) { if (i) s.lineTo(-p[0], p[1]); else s.moveTo(-p[0], p[1]); });
    s.closePath();
    (holes || []).forEach(function (h) {
      var hp = new THREE.Path(); hp.absarc(-h.z, h.y, h.r, 0, PI * 2, true); s.holes.push(hp);
    });
    var geo = new THREE.ExtrudeGeometry(s, { depth: depth, bevelEnabled: true, bevelThickness: bt, bevelSize: bs, bevelOffset: bo, bevelSegments: bseg || 1, curveSegments: 8, steps: 1 });
    geo.translate(0, 0, -depth / 2);
    geo.rotateY(PI / 2);
    remap(geo);
    return geo;
  }
  function bladeGeo(spine, edgeTipToBase, t) {
    var pts = spine.concat(edgeTipToBase);
    return shapeGeo(pts, null, t * 0.5, t * 0.25, 0.007, -0.005, 1);
  }
  function wedge(edge, w, hx, dir) {
    var n = edge.length, pos = [], idx = [], i, f, p;
    for (i = 0; i < n; i++) {
      p = edge[i]; f = (i === n - 1) ? 0.15 : 1;
      pos.push(0, p[1], p[0], -hx * f, p[1] + dir * w * f, p[0], hx * f, p[1] + dir * w * f, p[0]);
    }
    for (i = 0; i < n - 1; i++) {
      var a = 3 * i, b = a + 3;
      idx.push(a, a + 1, b + 1, a, b + 1, b, a, b, b + 2, a, b + 2, a + 2);
    }
    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx); geo.computeVertexNormals();
    return geo;
  }
  function add(g, geo, mat, x, y, z) {
    var m = new THREE.Mesh(geo, mat); m.position.set(x || 0, y || 0, z || 0); g.add(m); return m;
  }
  function box(g, mat, w, h, d, x, y, z) { return add(g, new THREE.BoxGeometry(w, h, d), mat, x, y, z); }
  function cylX(g, mat, r, len, x, y, z, seg) {
    var geo = new THREE.CylinderGeometry(r, r, len, seg || 8); geo.rotateZ(PI / 2); return add(g, geo, mat, x, y, z);
  }
  function cylY(g, mat, r, len, x, y, z, seg) { return add(g, new THREE.CylinderGeometry(r, r, len, seg || 8), mat, x, y, z); }
  function torus(g, mat, R, tube, axis, x, y, z, rs, ts) {
    var geo = new THREE.TorusGeometry(R, tube, rs || 6, ts || 18);
    if (axis === 'x') geo.rotateY(PI / 2);
    return add(g, geo, mat, x, y, z);
  }
  function lathe(prof, sx, sy, seg) { // prof: [r, z]
    var pts = prof.map(function (p) { return new THREE.Vector2(p[0], p[1]); });
    var geo = new THREE.LatheGeometry(pts, seg || 14);
    geo.rotateX(PI / 2); geo.scale(sx || 1, sy || 1, 1);
    return geo;
  }
  function gripProfile(z0, z1, n, f) {
    var a = [[0.001, z0]], i, z;
    for (i = 0; i <= n; i++) { z = z0 + (z1 - z0) * i / n; a.push([f(z), z]); }
    a.push([0.001, z1]);
    return a;
  }
  function hexScrew(g, M, x, y, z, r, dirx) {
    var m = cylX(g, M.metal, r, 0.006, x, y, z, 6);
    cylX(g, M.dark, r * 0.45, 0.008, x + dirx * 0.001, y, z, 5);
    return m;
  }
  function strip(g, mat, t, z0, z1, y, h) { return box(g, mat, t + 0.004, h, Math.abs(z1 - z0), 0, y, (z0 + z1) / 2); }
  function decals(g, M, t, z0, z1, y, h) {
    var geo, m;
    geo = new THREE.PlaneGeometry(Math.abs(z1 - z0), h); geo.rotateY(PI / 2);
    m = add(g, geo, M.decal, t / 2 + 0.0025, y, (z0 + z1) / 2);
    geo = new THREE.PlaneGeometry(Math.abs(z1 - z0), h); geo.rotateY(-PI / 2);
    m = add(g, geo, M.decal, -t / 2 - 0.0025, y, (z0 + z1) / 2);
  }
  function helixCurve(z0, z1, r, turns, sy) {
    var cu = new THREE.Curve();
    cu.getPoint = function (t, target) {
      target = target || new THREE.Vector3();
      var a = t * turns * PI * 2;
      return target.set(Math.cos(a) * r, Math.sin(a) * r * sy, z0 + (z1 - z0) * t);
    };
    return cu;
  }
  function finish(g) { g.userData.grip = { z0: 0.02, z1: 0.32, r: 0.045 }; return g; }
  function bladeMesh(g, M, spine, edge, t) {
    // edge: base -> tip
    var e = edge.slice().reverse().slice(1);
    var geo = bladeGeo(spine, e, t);
    return add(g, geo, M.blade, 0, 0, 0);
  }

  /* ---------- BAYONET ---------- */
  function bayonet(i) {
    var g = new THREE.Group(), M = skinMats(i), t = 0.026, k, spine = [[0.012, 0.04]];
    for (k = 0; k < 10; k++) { var zA = -0.06 - 0.03 * k; spine.push([zA, 0.04], [zA - 0.004, 0.027]); }
    spine.push([-0.36, 0.04], [-0.5, 0.04], [-0.58, 0.036], [-0.66, 0.02], [-0.75, -0.004]);
    var edge = [[0.012, -0.044], [-0.3, -0.044], [-0.5, -0.042], [-0.65, -0.036], [-0.72, -0.022], [-0.75, -0.004]];
    bladeMesh(g, M, spine, edge, t);
    add(g, wedge(edge.slice(1), 0.02, t / 2 + 0.002, 1), M.bevel);
    add(g, wedge([[-0.5, 0.04], [-0.58, 0.036], [-0.66, 0.02], [-0.75, -0.004]], 0.013, t / 2 + 0.002, -1), M.bevel);
    strip(g, M.dark, t, -0.4, -0.54, 0.012, 0.012);
    strip(g, M.dark, t, -0.4, -0.54, -0.006, 0.006);
    decals(g, M, t, -0.07, -0.3, -0.012, 0.04);
    // guard + muzzle ring
    box(g, M.metal, 0.05, 0.055, 0.03, 0, 0, 0.005);
    cylY(g, M.metal, 0.011, 0.14, 0, 0, -0.003, 10);
    torus(g, M.metal, 0.028, 0.008, 'z', 0, -0.062, 0.006, 6, 18);
    // ribbed handle
    add(g, lathe(gripProfile(0.02, 0.32, 36, function (z) {
      return 0.040 + 0.0035 * Math.sin((z - 0.02) * PI * 2 / 0.03) + 0.004 * Math.sin(PI * (z - 0.02) / 0.3);
    }), 1, 0.9, 14), M.hv, 0, 0, 0);
    add(g, lathe([[0.001, 0.32], [0.044, 0.32], [0.048, 0.328], [0.048, 0.345], [0.04, 0.358], [0.03, 0.362], [0.001, 0.362]], 1, 0.9, 14), M.metal);
    cylX(g, M.brass, 0.007, 0.104, 0, 0, 0.1, 8);
    cylX(g, M.brass, 0.007, 0.104, 0, 0, 0.24, 8);
    box(g, M.metal, 0.018, 0.026, 0.03, 0, -0.002, 0.378);
    torus(g, M.cord, 0.026, 0.0045, 'x', 0, -0.03, 0.392, 5, 16);
    return finish(g);
  }

  /* ---------- KARAMBIT ---------- */
  function karambit(i) {
    var g = new THREE.Group(), M = skinMats(i), t = 0.024, R = 0.9, pm = 46 * PI / 180, n = 18, j;
    function P(rr, ph) { return [0.01 - rr * Math.sin(ph), -R + rr * Math.cos(ph)]; }
    var spine = [], edge = [];
    for (j = 0; j <= n; j++) {
      var s = j / n, ph = s * pm;
      spine.push(P(R + 0.044 * Math.pow(1 - s, 0.8), ph));
      edge.push(P(R - 0.032 * Math.pow(1 - s, 0.7), ph));
    }
    bladeMesh(g, M, spine, edge, t);
    add(g, wedge(edge.slice(1), 0.016, t / 2 + 0.002, 1), M.bevel);
    add(g, wedge(spine.slice(13), 0.012, t / 2 + 0.002, -1), M.bevel);
    for (j = 2; j <= 11; j += 3) {
      var ph2 = (j / n) * pm, p2 = P(R + 0.004, ph2);
      var fb = box(g, M.dark, t + 0.004, 0.008, 0.07, 0, p2[1], p2[0]); fb.rotation.x = -ph2;
    }
    for (j = 0; j < 5; j++) box(g, M.dark, 0.02, 0.006, 0.006, 0, 0.049, 0.02 - j * 0.016);
    // collar + grooved handle
    add(g, lathe([[0.001, 0.005], [0.04, 0.005], [0.048, 0.012], [0.048, 0.03], [0.001, 0.03]], 1, 0.85, 14), M.metal);
    add(g, lathe(gripProfile(0.02, 0.32, 40, function (z) {
      return 0.044 - 0.004 * Math.cos((z - 0.02) / 0.3 * PI * 8) + 0.002 * Math.sin(PI * (z - 0.02) / 0.3);
    }), 1, 0.9, 14), M.hv);
    var tube = new THREE.TubeGeometry(helixCurve(0.05, 0.30, 0.048, 12, 0.9), 100, 0.0065, 4, false);
    add(g, tube, M.cord);
    add(g, lathe([[0.001, 0.3], [0.046, 0.3], [0.046, 0.318], [0.04, 0.335], [0.001, 0.335]], 1, 0.9, 14), M.metal);
    torus(g, M.metal, 0.04, 0.0085, 'x', 0, -0.01, 0.352, 6, 22);
    cylX(g, M.brass, 0.008, 0.1, 0, 0, 0.1, 6);
    cylX(g, M.brass, 0.008, 0.1, 0, 0, 0.26, 6);
    return finish(g);
  }

  /* ---------- BUTTERFLY ---------- */
  function slabHandle(g, M, mat, x, pts, holes, depth, bt, bs, bo) {
    var m = add(g, shapeGeo(pts, holes, depth, bt, bs, bo, 2), mat, x, 0, 0);
    return m;
  }
  function butterfly(i) {
    var g = new THREE.Group(), M = skinMats(i), t = 0.011, k;
    var spine = [[0.06, 0.04], [-0.04, 0.04], [-0.45, 0.04], [-0.56, 0.036], [-0.67, 0.02], [-0.75, -0.004]];
    var edge = [[0.06, -0.042], [0.02, -0.042], [-0.1, -0.04], [-0.4, -0.04], [-0.62, -0.034], [-0.72, -0.022], [-0.75, -0.004]];
    bladeMesh(g, M, spine, edge, t);
    add(g, wedge(edge.slice(2), 0.016, t / 2 + 0.002, 1), M.bevel);
    add(g, wedge([[-0.45, 0.04], [-0.56, 0.036], [-0.67, 0.02], [-0.75, -0.004]], 0.012, t / 2 + 0.002, -1), M.bevel);
    strip(g, M.dark, t, -0.12, -0.55, 0.01, 0.01);
    decals(g, M, t, -0.06, -0.3, -0.008, 0.034);
    box(g, M.metal, 0.016, 0.022, 0.032, 0, -0.056, 0.005); // kicker
    var outline = [[0.02, 0.04], [0.14, 0.046], [0.3, 0.044], [0.325, 0.03], [0.325, -0.03], [0.3, -0.044], [0.14, -0.046], [0.02, -0.04]];
    var holesA = [{ z: 0.1, y: 0, r: 0.013 }, { z: 0.18, y: 0, r: 0.014 }, { z: 0.26, y: 0, r: 0.012 }];
    slabHandle(g, M, M.hu, 0.021, outline, holesA, 0.02, 0.005, 0.006, -0.006);   // bite
    slabHandle(g, M, M.hu, -0.021, outline, [{ z: 0.12, y: 0.008, r: 0.012 }, { z: 0.2, y: -0.006, r: 0.014 }, { z: 0.27, y: 0.006, r: 0.011 }], 0.02, 0.005, 0.006, -0.006); // safe
    for (k = 0; k < 10; k++) box(g, M.metal, 0.03, 0.005, 0.006, 0.021, 0.047, 0.13 + k * 0.014);   // jimping
    for (k = 0; k < 5; k++) box(g, M.metal, 0.03, 0.005, 0.006, 0.021, -0.047, 0.04 + k * 0.012);
    // pivot pins, spacers, latch
    [0.028, -0.028].forEach(function (y) {
      cylX(g, M.brass, 0.008, 0.092, 0, y, 0.045, 8);
      hexScrew(g, M, 0.0395, y, 0.045, 0.011, 1); hexScrew(g, M, -0.0395, y, 0.045, 0.011, -1);
    });
    cylX(g, M.brass, 0.007, 0.088, 0, 0, 0.082, 8);
    box(g, M.dark, 0.012, 0.03, 0.02, 0, 0, 0.31);
    box(g, M.metal, 0.012, 0.022, 0.058, -0.0415, 0.03, 0.285);
    box(g, M.metal, 0.012, 0.02, 0.012, -0.0415, 0.03, 0.318);
    box(g, M.metal, 0.012, 0.02, 0.012, 0.0415, 0.03, 0.318);
    cylX(g, M.brass, 0.006, 0.09, 0, 0.0, 0.3, 6);
    cylX(g, M.brass, 0.006, 0.09, 0, -0.03, 0.31, 6);
    return finish(g);
  }

  /* ---------- HUNTSMAN ---------- */
  function huntsman(i) {
    var g = new THREE.Group(), M = skinMats(i), t = 0.03, k;
    var spine = [[0.012, 0.046], [-0.2, 0.046], [-0.45, 0.04], [-0.62, 0.026], [-0.75, -0.01]];
    var edge = [[0.012, -0.04], [-0.03, -0.04], [-0.07, -0.052], [-0.25, -0.054], [-0.45, -0.055], [-0.62, -0.045], [-0.73, -0.028], [-0.75, -0.01]];
    bladeMesh(g, M, spine, edge, t);
    add(g, wedge(edge.slice(3), 0.022, t / 2 + 0.002, 1), M.bevel);
    add(g, wedge([[-0.45, 0.04], [-0.62, 0.026], [-0.75, -0.01]], 0.016, t / 2 + 0.002, -1), M.bevel);
    strip(g, M.dark, t, -0.1, -0.5, 0.012, 0.012);
    strip(g, M.dark, t, -0.14, -0.4, -0.012, 0.007);
    decals(g, M, t, -0.1, -0.34, -0.026, 0.04);
    for (k = 0; k < 5; k++) box(g, M.metal, 0.02, 0.006, 0.006, 0, 0.049, -0.01 - k * 0.014);
    // bolsters
    box(g, M.metal, 0.07, 0.092, 0.018, 0, 0, 0.013);
    box(g, M.brass, 0.072, 0.094, 0.004, 0, 0, 0.0225);
    // wood/handle slab, rounded
    var prof = [[0.02, 0.04], [0.1, 0.044], [0.2, 0.05], [0.28, 0.05], [0.31, 0.042], [0.31, -0.042], [0.28, -0.05], [0.2, -0.052], [0.1, -0.046], [0.02, -0.04]];
    var hg = shapeGeo(prof, null, 0.044, 0.018, 0.01, -0.01, 3);
    add(g, hg, M.hu);
    box(g, M.metal, 0.07, 0.088, 0.014, 0, 0, 0.327);
    cylZ2(g, M.brass, 0.012, 0.012, 0.337, 0.002, -0.0);
    [0.09, 0.17, 0.25].forEach(function (z, ix) {
      var y = ix === 1 ? 0.012 : -0.006;
      cylX(g, M.brass, 0.009, 0.086, 0, y, z, 10);
    });
    torus(g, M.brass, 0.012, 0.0035, 'x', 0.0405, -0.02, 0.3, 5, 14);
    torus(g, M.brass, 0.012, 0.0035, 'x', -0.0405, -0.02, 0.3, 5, 14);
    return finish(g);
  }
  function cylZ2(g, mat, r0, r1, z, x, y) {
    var geo = new THREE.CylinderGeometry(r1, r0, 0.006, 10); geo.rotateX(PI / 2); return add(g, geo, mat, x, y, z);
  }

  /* ---------- FLIP KNIFE ---------- */
  function flip(i) {
    var g = new THREE.Group(), M = skinMats(i), t = 0.012, k;
    var spine = [[0.07, 0.04], [-0.3, 0.04], [-0.5, 0.037], [-0.65, 0.022], [-0.75, -0.004]];
    var edge = [[0.07, -0.044], [0.0, -0.044], [-0.2, -0.037], [-0.4, -0.038], [-0.6, -0.034], [-0.72, -0.022], [-0.75, -0.004]];
    bladeMesh(g, M, spine, edge, t);
    add(g, wedge(edge.slice(1), 0.017, t / 2 + 0.002, 1), M.bevel);
    add(g, wedge([[-0.5, 0.037], [-0.65, 0.022], [-0.75, -0.004]], 0.012, t / 2 + 0.002, -1), M.bevel);
    strip(g, M.dark, t, -0.1, -0.52, 0.01, 0.01);
    strip(g, M.dark, t, -0.1, -0.52, 0.0, 0.005);
    decals(g, M, t, -0.05, -0.28, -0.018, 0.034);
    cylX(g, M.metal, 0.008, 0.032, 0, 0.034, 0.002, 8);   // thumb stud
    box(g, M.metal, 0.012, 0.016, 0.03, 0, 0.05, 0.012);  // flipper tab
    for (k = 0; k < 4; k++) box(g, M.metal, 0.012, 0.004, 0.005, 0, 0.056, 0.002 + k * 0.007);
    var prof = [[0.02, 0.042], [0.1, 0.046], [0.2, 0.046], [0.3, 0.044], [0.325, 0.03], [0.325, -0.026], [0.3, -0.04], [0.22, -0.048], [0.15, -0.042], [0.1, -0.048], [0.02, -0.04]];
    var holes = [{ z: 0.3, y: -0.008, r: 0.01 }];
    slabHandle(g, M, M.hu, 0.021, prof, holes, 0.02, 0.005, 0.006, -0.006);
    slabHandle(g, M, M.hu, -0.021, prof, holes, 0.02, 0.005, 0.006, -0.006);
    // liner / bolster ends
    box(g, M.metal, 0.082, 0.082, 0.012, 0, 0, 0.026);
    // pocket clip
    box(g, M.metal, 0.004, 0.016, 0.16, -0.0395, 0.03, 0.2);
    box(g, M.metal, 0.006, 0.02, 0.014, -0.0395, 0.03, 0.28);
    hexScrew(g, M, -0.0405, 0.03, 0.13, 0.007, -1);
    // screws, pivot
    var sc = [[0.045, 0.015, 0.013], [0.1, -0.025, 0.007], [0.2, 0.0, 0.007], [0.26, 0.028, 0.007]];
    sc.forEach(function (s) {
      hexScrew(g, M, 0.0395, s[1], s[0], s[2], 1);
      hexScrew(g, M, -0.0395 - (s[0] === 0.13 ? 0.002 : 0), s[1], s[0], s[2], -1);
    });
    cylX(g, M.brass, 0.006, 0.09, 0, -0.025, 0.1, 6);
    cylX(g, M.brass, 0.006, 0.09, 0, 0.028, 0.26, 6);
    torus(g, M.brass, 0.0105, 0.0035, 'x', 0.0375, -0.008, 0.3, 5, 14);
    torus(g, M.brass, 0.0105, 0.0035, 'x', -0.0375, -0.008, 0.3, 5, 14);
    box(g, M.dark, 0.012, 0.05, 0.016, 0, 0, 0.318);
    return finish(g);
  }

  var pack = (window.KnifePack = window.KnifePack || []);
  [['bayonet', 'Bayonet', bayonet], ['karambit', 'Karambit', karambit], ['butterfly', 'Butterfly Knife', butterfly],
   ['huntsman', 'Huntsman Knife', huntsman], ['flip', 'Flip Knife', flip]].forEach(function (d) {
    pack.push({ id: d[0], name: d[1], skins: SK.slice(), build: function (si) { return d[2](((si | 0) % 7 + 7) % 7); } });
  });
})();
