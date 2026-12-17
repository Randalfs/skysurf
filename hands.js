(function () {
  'use strict';
  var V3 = THREE.Vector3;
  var cache = {};

  function RNG(seed) {
    return function () {
      seed |= 0; seed = seed + 0x6D2B79F5 | 0;
      var t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function hex(c) { return [parseInt(c.substr(1, 2), 16), parseInt(c.substr(3, 2), 16), parseInt(c.substr(5, 2), 16)]; }
  function shade(c, f) {
    var h = hex(c);
    return 'rgb(' + clamp(Math.round(h[0] * f), 0, 255) + ',' + clamp(Math.round(h[1] * f), 0, 255) + ',' + clamp(Math.round(h[2] * f), 0, 255) + ')';
  }

  // ---------- canvas textures (created once, cached) ----------
  function mk(key, w, h, draw, srgb) {
    if (cache[key]) return cache[key];
    var c = document.createElement('canvas');
    c.width = w; c.height = h;
    var x = c.getContext('2d');
    var seed = 0; for (var i = 0; i < key.length; i++) seed = (seed * 31 + key.charCodeAt(i)) | 0;
    draw(x, w, h, RNG(seed));
    var t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    if (srgb && THREE.SRGBColorSpace) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    cache[key] = t;
    return t;
  }
  function rep(t, rx, ry) {
    var k = t.uuid + '|' + rx + '|' + ry;
    if (cache[k]) return cache[k];
    var c = t.clone(); c.repeat.set(rx, ry); c.wrapS = c.wrapT = THREE.RepeatWrapping; c.needsUpdate = true;
    cache[k] = c; return c;
  }
  function weaveOverlay(x, w, h, alpha) {
    for (var yy = 0; yy < h; yy += 4) for (var xx = 0; xx < w; xx += 4) {
      var o = ((xx + yy) >> 2) & 1;
      x.globalAlpha = alpha; x.fillStyle = o ? '#fff' : '#000'; x.fillRect(xx, yy, 4, 4);
      x.globalAlpha = alpha * 1.4; x.fillStyle = '#000'; x.fillRect(xx, yy + 3, 4, 1);
    }
    x.globalAlpha = 1;
  }
  function stitchLine(x, x0, y0, len, vert, col) {
    x.fillStyle = col;
    for (var k = 0; k < len; k += 8) { if (vert) x.fillRect(x0 - 1, y0 + k, 2, 5); else x.fillRect(x0 + k, y0 - 1, 5, 2); }
  }
  function weaveBump() {
    return mk('weaveB', 128, 128, function (x, w, h, r) {
      x.fillStyle = '#808080'; x.fillRect(0, 0, w, h);
      weaveOverlay(x, w, h, 0.35);
      for (var i = 0; i < 300; i++) { x.fillStyle = r() > 0.5 ? '#999' : '#6c6c6c'; x.fillRect(r() * w, r() * h, 1, 1); }
    });
  }
  function leatherBump() {
    return mk('leatherB', 128, 128, function (x, w, h, r) {
      x.fillStyle = '#9a9a9a'; x.fillRect(0, 0, w, h);
      for (var i = 0; i < 2200; i++) { var g = 110 + (r() * 90) | 0; x.fillStyle = 'rgb(' + g + ',' + g + ',' + g + ')'; x.fillRect(r() * w, r() * h, 2 + r() * 2, 2 + r() * 2); }
      for (i = 0; i < 18; i++) { x.fillStyle = '#6a6a6a'; x.fillRect(r() * w, r() * h, 10 + r() * 30, 1); }
    });
  }
  function ribTex() {
    return mk('rib', 64, 64, function (x, w, h) {
      for (var xx = 0; xx < w; xx += 8) { x.fillStyle = '#d0d0d0'; x.fillRect(xx, 0, 5, h); x.fillStyle = '#6a6a6a'; x.fillRect(xx + 5, 0, 3, h); }
    }, true);
  }
  function gloveTex(col, leather, stitch) {
    return mk('glove' + col + leather + stitch, 128, 128, function (x, w, h, r) {
      x.fillStyle = col; x.fillRect(0, 0, w, h);
      if (leather) {
        for (var i = 0; i < 1500; i++) { x.globalAlpha = 0.18; x.fillStyle = r() > 0.5 ? '#fff' : '#000'; x.fillRect(r() * w, r() * h, 2, 2); }
        x.globalAlpha = 1;
      } else weaveOverlay(x, w, h, 0.12);
      stitchLine(x, 1, 0, h, true, stitch); stitchLine(x, w / 2, 0, h, true, stitch);
      x.fillStyle = shade(col, 0.55); x.fillRect(0, h * 0.08, w, 2); x.fillRect(0, h * 0.5, w, 1); x.fillRect(0, h * 0.92, w, 2);
    }, true);
  }
  function palmTex(col, stitch) {
    return mk('palm' + col + stitch, 128, 128, function (x, w, h, r) {
      x.fillStyle = col; x.fillRect(0, 0, w, h);
      for (var i = 0; i < 1800; i++) { x.globalAlpha = 0.2; x.fillStyle = r() > 0.5 ? '#fff' : '#000'; x.fillRect(r() * w, r() * h, 2, 2); }
      x.globalAlpha = 1;
      for (var yy = 16; yy < h; yy += 32) { x.fillStyle = shade(col, 0.6); x.fillRect(0, yy, w, 2); stitchLine(x, 0, yy + 4, w, false, stitch); }
    }, true);
  }
  function skinTex(col) {
    return mk('skin' + col, 128, 128, function (x, w, h, r) {
      x.fillStyle = col; x.fillRect(0, 0, w, h);
      for (var i = 0; i < 900; i++) { x.globalAlpha = 0.12; x.fillStyle = r() > 0.5 ? '#fff' : '#5a2a1a'; x.fillRect(r() * w, r() * h, 1, 1); }
      for (i = 0; i < 6; i++) { x.globalAlpha = 0.08; x.fillStyle = '#3a5a9a'; x.fillRect(r() * w, r() * h, 1.5, 20 + r() * 30); }
      x.globalAlpha = 1;
    }, true);
  }
  function sleeveTex(col, camo, stitch) {
    return mk('sleeve' + col + (camo ? camo.join('') : '') + stitch, 256, 256, function (x, w, h, r) {
      x.fillStyle = camo ? camo[0] : col; x.fillRect(0, 0, w, h);
      if (camo) {
        for (var i = 0; i < 60; i++) {
          x.fillStyle = camo[1 + (i % (camo.length - 1))];
          x.beginPath(); x.arc(r() * w, r() * h, 8 + r() * 22, 0, 6.2832); x.fill();
        }
      }
      weaveOverlay(x, w, h, camo ? 0.1 : 0.14);
      for (var yy = 64; yy < h; yy += 128) { stitchLine(x, 0, yy, w, false, stitch); stitchLine(x, 0, yy + 5, w, false, stitch); }
    }, true);
  }

  // ---------- geometry helpers ----------
  function mergeG(list) {
    var P = [], N = [], U = [];
    list.forEach(function (g) {
      var q = g.index ? g.toNonIndexed() : g;
      P.push.apply(P, q.attributes.position.array);
      N.push.apply(N, q.attributes.normal.array);
      U.push.apply(U, q.attributes.uv.array);
    });
    var m = new THREE.BufferGeometry();
    m.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    m.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
    m.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
    return m;
  }
  function paint(geo, fn) {
    var p = geo.attributes.position, c = new Float32Array(p.count * 3);
    for (var i = 0; i < p.count; i++) {
      var f = clamp(fn(p.getX(i), p.getY(i), p.getZ(i)), 0, 1);
      c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = f;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
    return geo;
  }
  function phalGeo(len, r0, r1) {
    var cy = new THREE.CylinderGeometry(r1, r0, len, 10, 2, true); cy.translate(0, len / 2, 0);
    var sp = new THREE.SphereGeometry(r1, 10, 7); sp.translate(0, len, 0);
    var g = mergeG([cy, sp]);
    return paint(g, function (x, y, z) {
      var c = 1 - 0.32 * Math.exp(-Math.max(y, 0) / (len * 0.13));
      if (y > len) c *= 1 - 0.1 * ((y - len) / r1);
      if (z < 0) c *= 1 - 0.16 * clamp(-z / r1, 0, 1);
      return c;
    });
  }
  function tube(z0, L, r0, r1, radial, rings, o) {
    o = o || {};
    var P = [], U = [], I = [], i, j;
    for (i = 0; i <= rings; i++) {
      var t = i / rings;
      for (j = 0; j <= radial; j++) {
        var ph = j / radial * 6.2832, r = r0 + (r1 - r0) * t;
        if (o.fold) {
          var f = o.fold, fade = clamp(t * 6, 0, 1);
          r += fade * f * (0.55 * Math.sin(t * 34 + ph * 2 + Math.sin(ph * 3) * 1.5) + 0.4 * Math.sin(ph * 5 - t * 19) + 0.25 * Math.sin(ph * 3 + t * 9));
          [0.18, 0.42, 0.7].forEach(function (c) { r += f * 1.6 * Math.exp(-Math.pow((t - c) / 0.03, 2)); });
        }
        if (o.bulge) r += o.bulge * Math.sin(t * 3.1416);
        P.push(r * Math.cos(ph), r * Math.sin(ph), z0 + t * L);
        U.push(j / radial * (o.ux || 1), t * (o.uy || 1));
      }
    }
    for (i = 0; i < rings; i++) for (j = 0; j < radial; j++) {
      var a = i * (radial + 1) + j, b = a + radial + 1;
      I.push(a, b, a + 1, b, b + 1, a + 1);
    }
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
    g.setIndex(I); g.computeVertexNormals();
    return g;
  }
  function ellip(sx, sy, sz, ws, hs, fn) {
    var g = new THREE.SphereGeometry(1, ws || 14, hs || 10);
    var p = g.attributes.position;
    if (fn) paint(g, fn);
    for (var i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) * sx, p.getY(i) * sy, p.getZ(i) * sz);
    p.needsUpdate = true; g.computeVertexNormals();
    return g;
  }
  function mesh(g, m, x, y, z) { var o = new THREE.Mesh(g, m); o.position.set(x || 0, y || 0, z || 0); return o; }
  function cylBetween(a, b, r0, r1, mat) {
    var d = new V3().subVectors(b, a), len = d.length();
    var g = new THREE.CylinderGeometry(r1, r0, len, 10, 1, true); g.translate(0, len / 2, 0);
    var m = new THREE.Mesh(g, mat); m.position.copy(a);
    m.quaternion.setFromUnitVectors(new V3(0, 1, 0), d.normalize());
    return m;
  }

  // ---------- skins ----------
  var SK = [
    { n: 'Tactical Black', glove: '#1d1f22', palm: '#2b2d31', st: '#6a6e75', plate: '#3c4046', strap: '#121314', sleeve: '#26282c', plates: true },
    { n: 'Bare Hand', skin: '#d6a07a', st: '#a8704f', sleeve: '#3a4a5c', sleeveStart: 0.72, bare: true },
    { n: 'Sport Neon', glove: '#23242c', palm: '#17181d', st: '#b8f400', plate: '#b8f400', strap: '#b8f400', sleeve: '#16171c', plates: true },
    { n: 'Leather Driver', glove: '#7a4a2a', palm: '#5a341c', st: '#d9b07a', strap: '#2a1a10', sleeve: '#2f2a26', leather: true, buckle: true },
    { n: 'Camo Sleeve', glove: '#3c4a2e', palm: '#2d3722', st: '#8a9a6a', strap: '#2c3324', sleeve: '#4b5a36', camo: ['#4b5a36', '#2f3b24', '#6b6a3c', '#1f2619'] },
    { n: 'Hazard Orange', glove: '#e8751a', palm: '#30302f', st: '#1a1a1a', plate: '#1a1a1a', strap: '#1a1a1a', sleeve: '#d9650f', plates: true },
    { n: 'Arctic White', glove: '#e9eef2', palm: '#c3ccd4', st: '#8da2b4', plate: '#9fb4c6', strap: '#8da2b4', sleeve: '#dfe6ec', plates: true }
  ];

  function std(o) { return new THREE.MeshStandardMaterial(o); }

  function makeMats(S) {
    var wb = rep(weaveBump(), 3, 3), lb = rep(leatherBump(), 3, 3);
    var M = {};
    if (S.bare) {
      var st = skinTex(S.skin), o = { map: st, bumpMap: lb, bumpScale: 0.4, roughness: 0.55, metalness: 0 };
      M.glove = std(o); o.vertexColors = true; M.gloveV = std(o);
      M.palm = M.glove; M.palmV = M.gloveV;
      M.nail = std({ color: 0xf0c9b8, roughness: 0.25 });
      M.pad = M.glove;
    } else {
      var gt = gloveTex(S.glove, !!S.leather, S.st), rg = S.leather ? 0.42 : 0.88;
      var bm = S.leather ? lb : wb, bs = S.leather ? 0.8 : 1.4;
      var go = { map: gt, bumpMap: bm, bumpScale: bs, roughness: rg, metalness: 0 };
      M.glove = std(go); go.vertexColors = true; M.gloveV = std(go);
      var po = { map: palmTex(S.palm, S.st), bumpMap: lb, bumpScale: 1.0, roughness: 0.4, metalness: 0.03 };
      M.palm = std(po); po.vertexColors = true; M.palmV = std(po);
      M.pad = M.palm;
      M.plate = std({ color: S.plate || '#333', roughness: 0.32, metalness: 0.65 });
    }
    M.sleeve = std({ map: rep(sleeveTex(S.sleeve, S.camo, S.st || '#888'), 3, 5), bumpMap: rep(weaveBump(), 6, 10), bumpScale: 1.2, roughness: 0.92, metalness: 0, side: THREE.DoubleSide });
    M.skin = S.bare ? M.glove : null;
    M.cuff = std({ map: rep(ribTex(), 3, 1), color: S.bare ? 0xffffff : S.glove, roughness: 0.95 });
    M.strap = std({ color: S.strap || '#222', roughness: S.leather ? 0.45 : 0.8, metalness: 0.02 });
    M.velcro = std({ map: rep(ribTex(), 2, 2), color: S.strap || '#222', roughness: 1 });
    M.metal = std({ color: 0xb8bcc2, roughness: 0.25, metalness: 0.9 });
    return M;
  }

  var RC = 0.064, A0 = 65 * Math.PI / 180;
  var FZ = [0.047, 0.095, 0.143, 0.19];
  var FS = [1.0, 1.08, 1.0, 0.82];
  var FR = [0.0205, 0.0215, 0.0205, 0.0175];

  function buildFinger(S, M, i) {
    var sc = FS[i], r = FR[i];
    var lens = [0.075 * sc, 0.05 * sc, 0.04 * sc];
    var rs = [r, r * 0.94, r * 0.86, r * 0.72];
    var a = A0, anchor = new THREE.Object3D();
    anchor.position.set(RC * Math.cos(a), RC * Math.sin(a), FZ[i]);
    var tg = new V3(-Math.sin(a), Math.cos(a), 0), rad = new V3(Math.cos(a), Math.sin(a), 0);
    var bm = new THREE.Matrix4().makeBasis(new V3(0, 0, -1), tg, rad);
    anchor.quaternion.setFromRotationMatrix(bm);
    var prev = anchor, joints = [], s;
    for (s = 0; s < 3; s++) {
      var j = new THREE.Object3D();
      if (s > 0) j.position.y = lens[s - 1];
      prev.add(j);
      j.add(new THREE.Mesh(phalGeo(lens[s], rs[s], rs[s + 1]), M.gloveV));
      joints.push(j); prev = j;
    }
    if (S.plates) {
      var pl = mesh(ellip(0.017 * sc, 0.036, 0.007, 10, 6), M.plate, 0, lens[0] * 0.45, rs[0] + 0.002);
      joints[0].add(pl);
      joints[1].add(mesh(ellip(0.013 * sc, 0.022, 0.005, 8, 5), M.plate, 0, lens[1] * 0.5, rs[1] + 0.001));
    }
    if (S.bare) {
      joints[2].add(mesh(ellip(rs[3] * 0.85, 0.011, 0.0035, 8, 5), M.nail, 0, lens[2] * 0.62, rs[2] * 0.88));
    } else {
      joints[2].add(mesh(ellip(rs[2] * 0.8, lens[2] * 0.38, rs[2] * 0.3, 8, 5), M.pad, 0, lens[2] * 0.5, -rs[2] * 0.78));
    }
    var a1 = lens[0] / RC, a2 = lens[1] / RC, a3 = lens[2] / RC;
    return { joints: joints, base: [a1 * 0.5, (a1 + a2) * 0.5 + 0.05, (a2 + a3) * 0.5], phase: i * 1.3, anchor: anchor };
  }

  function buildThumb(S, M) {
    var anchor = new THREE.Object3D();
    anchor.position.set(0.018, 0.066, 0.2);
    anchor.rotation.x = -Math.PI / 2;
    anchor.rotation.z = -0.08;
    var lens = [0.07, 0.055], rs = [0.0235, 0.021, 0.0175];
    var j0 = new THREE.Object3D(), j1 = new THREE.Object3D();
    anchor.add(j0); j0.add(new THREE.Mesh(phalGeo(lens[0], rs[0], rs[1]), M.gloveV));
    j1.position.y = lens[0]; j0.add(j1);
    j1.add(new THREE.Mesh(phalGeo(lens[1], rs[1], rs[2]), M.gloveV));
    if (S.plates) j0.add(mesh(ellip(0.015, 0.03, 0.006, 8, 5), M.plate, 0, lens[0] * 0.5, rs[0] * 0.9 * 0 + 0.0 - rs[0] * 0.0 + 0.0).translateZ(-0.0));
    if (S.bare) j1.add(mesh(ellip(0.0145, 0.014, 0.0045, 8, 5), M.nail, 0, lens[1] * 0.62, 0.0 - rs[1] * 0.9 * -1 * 0));
    else j1.add(mesh(ellip(0.016, 0.02, 0.006, 8, 5), M.pad, 0, lens[1] * 0.55, rs[2] * 0.8 * 0));
    return { joints: [j0, j1], base: [0.32, 0.45], anchor: anchor };
  }

  function build(skinIndex) {
    var S = SK[(skinIndex | 0) % SK.length < 0 ? 0 : (skinIndex | 0) % SK.length];
    var M = makeMats(S);
    var g = new THREE.Group(), rig = new THREE.Object3D();
    g.add(rig);
    var fingers = [], i;
    for (i = 0; i < 4; i++) { var f = buildFinger(S, M, i); rig.add(f.anchor); fingers.push({ joints: f.joints, base: f.base, phase: f.phase }); }
    var th = buildThumb(S, M); rig.add(th.anchor);

    // palm (inner), back of hand, wrist blend, thumb metacarpal
    rig.add(mesh(ellip(0.027, 0.066, 0.118, 16, 12, function (x, y, z) { return 1 - 0.3 * clamp((y - 0.55) / 0.45, 0, 1) - 0.12 * clamp(-x, 0, 1); }), M.palmV, 0.062, 0.018, 0.153));
    rig.add(mesh(ellip(0.024, 0.04, 0.115, 14, 10, function (x, y, z) { return 1 - 0.25 * clamp((-y - 0.3) / 0.7, 0, 1); }), M.gloveV, 0.064, 0.05, 0.155));
    rig.add(mesh(ellip(0.04, 0.046, 0.07, 14, 10), M.glove, 0.05, 0.0, 0.31));
    rig.add(cylBetween(new V3(0.07, 0.02, 0.29), new V3(0.022, 0.058, 0.21), 0.034, 0.026, M.glove));
    if (S.plates) {
      for (i = 0; i < 4; i++) rig.add(mesh(ellip(0.02, 0.012, 0.018, 8, 5), M.plate, 0.068 * 0.0 + 0.053, 0.063, FZ[i]).translateZ(0));
      rig.add(mesh(ellip(0.03, 0.01, 0.06, 8, 5), M.plate, 0.075, 0.075, 0.2));
    }

    // forearm group
    var arm = new THREE.Object3D();
    arm.position.set(0.02, -0.03, 0.36);
    arm.quaternion.setFromUnitVectors(new V3(0, 0, 1), new V3(0.10, -0.14, 1.0).normalize());
    rig.add(arm);
    if (S.bare) {
      arm.add(new THREE.Mesh(tube(-0.02, 0.9, 0.031, 0.047, 12, 8, { bulge: 0.003 }), M.glove));
      var sl0 = S.sleeveStart;
      arm.add(new THREE.Mesh(tube(sl0, 1.1 - sl0, 0.06, 0.085, 16, 6, { fold: 0.004, ux: 3, uy: 2 }), M.sleeve));
      var tr = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.009, 6, 16), M.sleeve);
      tr.position.z = sl0; arm.add(tr);
    } else {
      arm.add(new THREE.Mesh(tube(-0.02, 0.15, 0.04, 0.043, 14, 4, { ux: 3, uy: 1 }), M.cuff));
      var rim = new THREE.Mesh(new THREE.TorusGeometry(0.0425, 0.003, 5, 16), M.strap); rim.position.z = 0.125; arm.add(rim);
      arm.add(new THREE.Mesh(tube(0.035, 0.042, 0.0455, 0.0455, 14, 1), M.strap));
      var tab = mesh(new THREE.BoxGeometry(0.034, 0.005, 0.045), M.velcro, 0, 0.0475, 0.056); arm.add(tab);
      var tab2 = mesh(new THREE.BoxGeometry(0.036, 0.003, 0.012), M.strap, 0, 0.051, 0.07); arm.add(tab2);
      if (S.buckle) arm.add(mesh(new THREE.BoxGeometry(0.014, 0.004, 0.016), M.metal, 0, 0.053, 0.05));
      arm.add(new THREE.Mesh(tube(0.11, 1.0, 0.056, 0.082, 16, 14, { fold: 0.0035, ux: 3, uy: 3 }), M.sleeve));
    }

    g.userData.fingers = fingers;
    g.userData.thumb = { joints: th.joints, base: th.base };
    g.userData.rig = rig;
    g.userData.skinIndex = SK.indexOf(S);
    animate(g, 0, 0.6, 0);
    return g;
  }

  function animate(g, t, grip, speed) {
    var u = g.userData; if (!u.fingers) return;
    grip = clamp(grip == null ? 0.6 : grip, 0, 1);
    speed = clamp(speed || 0, 0, 3000);
    var k = 0.55 + 0.45 * grip + speed / 3000 * 0.05;
    var i, j;
    for (i = 0; i < 4; i++) {
      var f = u.fingers[i];
      var m = k + Math.sin(t * 1.7 + f.phase) * 0.02 * (1.2 - grip * 0.6);
      for (j = 0; j < 3; j++) f.joints[j].rotation.x = -f.base[j] * (m + Math.sin(t * 2.3 + f.phase + j) * 0.012);
    }
    var th = u.thumb, tk = 0.5 + 0.5 * grip + speed / 3000 * 0.04;
    for (j = 0; j < 2; j++) th.joints[j].rotation.x = -th.base[j] * (tk + Math.sin(t * 1.4 + j) * 0.03);
    var rig = u.rig;
    rig.position.y = Math.sin(t * 1.6) * 0.0015;
    rig.rotation.z = Math.sin(t * 1.1) * 0.003;
    rig.rotation.x = Math.sin(t * 1.3) * 0.002 + speed / 3000 * 0.004;
  }

  window.Hands = { skins: SK.map(function (s) { return s.n; }), build: build, animate: animate };
})();
