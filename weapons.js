(function () {
  'use strict';
  var SKINS = ['Steel', 'Crimson', 'Gold'];
  var PAL = [
    { blade: 0xcfd6de, handle: 0x2a2e35, accent: 0x6b7480, glow: 0xffffff },
    { blade: 0xd02a44, handle: 0x16181c, accent: 0x7d1424, glow: 0xff9aa8 },
    { blade: 0xe8b830, handle: 0x4a3420, accent: 0xb07a18, glow: 0xfff0a0 }
  ];

  function mats(i) {
    var p = PAL[i % PAL.length];
    return {
      blade: new THREE.MeshStandardMaterial({ color: p.blade, metalness: 0.92, roughness: 0.2, flatShading: true, envMapIntensity: 1.5 }),
      handle: new THREE.MeshStandardMaterial({ color: p.handle, metalness: 0.1, roughness: 0.7, flatShading: true }),
      accent: new THREE.MeshStandardMaterial({ color: p.accent, metalness: 0.85, roughness: 0.3, flatShading: true, envMapIntensity: 1.3 }),
      edge: new THREE.MeshStandardMaterial({ color: p.glow, emissive: p.glow, emissiveIntensity: 0.6, metalness: 0.3, roughness: 0.4 }),
      dark: new THREE.MeshStandardMaterial({ color: 0x15181c, metalness: 0.5, roughness: 0.5, flatShading: true })
    };
  }

  function mesh(geo, mat, x, y, z) {
    var m = new THREE.Mesh(geo, mat);
    m.position.set(x || 0, y || 0, z || 0);
    return m;
  }
  function box(g, mat, w, h, d, x, y, z) { var m = mesh(new THREE.BoxGeometry(w, h, d), mat, x, y, z); g.add(m); return m; }
  // cylinder along Z from za to zb
  function cylZ(g, mat, r0, r1, za, zb, x, y, sx, sy, seg) {
    var geo = new THREE.CylinderGeometry(r1, r0, Math.abs(zb - za), seg || 8);
    geo.rotateX(Math.PI / 2);
    var m = mesh(geo, mat, x || 0, y || 0, (za + zb) / 2);
    m.scale.set(sx || 1, sy || 1, 1);
    g.add(m); return m;
  }
  function cylX(g, mat, r, len, x, y, z) {
    var geo = new THREE.CylinderGeometry(r, r, len, 10);
    geo.rotateZ(Math.PI / 2);
    var m = mesh(geo, mat, x, y, z); g.add(m); return m;
  }
  // pts: [z,y] outline; extruded along X, thickness t
  function blade(g, M, pts, t, edge, mat) {
    var s = new THREE.Shape();
    pts.forEach(function (p, i) { if (i) s.lineTo(-p[0], p[1]); else s.moveTo(-p[0], p[1]); });
    s.closePath();
    var d0 = t * 0.5, geo = new THREE.ExtrudeGeometry(s, { depth: d0, bevelEnabled: true, bevelThickness: t * 0.25, bevelSize: 0.007, bevelOffset: -0.005, bevelSegments: 1, curveSegments: 4 });
    geo.translate(0, 0, -d0 / 2);
    geo.rotateY(Math.PI / 2);
    g.add(new THREE.Mesh(geo, mat || M.blade));
    if (edge) for (var i = 0; i < edge.length - 1; i++) {
      var a = edge[i], b = edge[i + 1], dz = b[0] - a[0], dy = b[1] - a[1], L = Math.sqrt(dz * dz + dy * dy);
      if (L < 1e-5) continue;
      var m = mesh(new THREE.BoxGeometry(t + 0.006, 0.012, L), M.edge, 0, (a[1] + b[1]) / 2, (a[0] + b[0]) / 2);
      m.rotation.x = Math.atan2(-dy, dz);
      g.add(m);
    }
  }
  // curved blade generator. returns {pts, edge}
  function curved(z0, len, drop, wT, wB, n) {
    var top = [], bot = [], i, s, c, z;
    n = n || 14;
    for (i = 0; i <= n; i++) {
      s = i / n; z = z0 - len * s; c = drop(s);
      top.push([z, c + wT(s)]); bot.push([z, c - wB(s)]);
    }
    return { pts: top.concat(bot.reverse()), edge: bot.slice().reverse() };
  }
  function addCurved(g, M, o, t) { var c = curved(o.z0, o.len, o.drop, o.wT, o.wB, o.n); blade(g, M, c.pts, t, c.edge); }

  function handle(g, M, za, zb, r, rings) {
    cylZ(g, M.handle, r, r * 0.9, za, zb, 0, 0, 1.0, 0.85, 8);
    var n = rings || 4;
    for (var i = 0; i < n; i++) {
      var z = za - (za - zb) * ((i + 0.5) / n);
      cylZ(g, M.accent, r * 1.08, r * 1.08, z - 0.008, z + 0.008, 0, 0, 1.0, 0.88, 8);
    }
  }
  function pommel(g, M, z, r) { cylZ(g, M.accent, r, r * 0.8, z, z + 0.035, 0, 0, 1, 0.9, 8); }
  function guard(g, M, z, w, h, d) { box(g, M.accent, w, h, d, 0, 0, z); }

  function bayonet(M) {
    var g = new THREE.Group();
    handle(g, M, 0.30, 0.0, 0.042, 5); pommel(g, M, 0.30, 0.05);
    guard(g, M, -0.01, 0.10, 0.16, 0.025);
    blade(g, M, [[-0.02, 0.07], [-0.52, 0.07], [-0.75, 0.0], [-0.52, -0.055], [-0.02, -0.07]], 0.03, [[-0.75, 0], [-0.52, -0.055], [-0.02, -0.07]]);
    box(g, M.dark, 0.034, 0.014, 0.4, 0, 0.01, -0.28);
    return g;
  }
  function karambit(M) {
    var g = new THREE.Group();
    handle(g, M, 0.28, 0.0, 0.04, 4);
    var ring = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.016, 6, 14), M.accent);
    ring.rotation.y = Math.PI / 2; ring.position.set(0, -0.045, 0.29); g.add(ring);
    addCurved(g, M, { z0: -0.01, len: 0.74, drop: function (s) { return -0.26 * s * s; },
      wT: function (s) { return 0.06 * Math.pow(1 - s, 0.6); }, wB: function (s) { return 0.035 * Math.pow(1 - s, 0.6); }, n: 16 }, 0.026);
    return g;
  }
  function butterfly(M) {
    var g = new THREE.Group();
    [-1, 1].forEach(function (sx) {
      box(g, M.handle, 0.034, 0.075, 0.36, sx * 0.034, 0.0, 0.12);
      box(g, M.accent, 0.038, 0.02, 0.36, sx * 0.034, 0.045, 0.12);
      box(g, M.accent, 0.038, 0.02, 0.36, sx * 0.034, -0.045, 0.12);
    });
    cylX(g, M.accent, 0.015, 0.12, 0, 0.0, -0.04);
    cylX(g, M.accent, 0.014, 0.12, 0, 0.0, 0.26);
    blade(g, M, [[0.0, 0.055], [-0.45, 0.055], [-0.75, 0.01], [-0.5, -0.05], [0.0, -0.055]], 0.022, [[-0.75, 0.01], [-0.5, -0.05], [0.0, -0.055]]);
    box(g, M.dark, 0.026, 0.01, 0.35, 0, 0.02, -0.24);
    return g;
  }
  function huntsman(M) {
    var g = new THREE.Group();
    handle(g, M, 0.30, 0.0, 0.045, 3); pommel(g, M, 0.30, 0.05);
    guard(g, M, -0.01, 0.07, 0.17, 0.03);
    blade(g, M, [[-0.02, 0.07], [-0.5, 0.075], [-0.62, 0.07], [-0.75, 0.01], [-0.55, -0.085], [-0.02, -0.08]], 0.034, [[-0.75, 0.01], [-0.55, -0.085], [-0.02, -0.08]]);
    for (var i = 0; i < 7; i++) box(g, M.dark, 0.036, 0.012, 0.012, 0, 0.078, -0.1 - i * 0.04);
    return g;
  }
  function flip(M) {
    var g = new THREE.Group();
    handle(g, M, 0.30, 0.0, 0.04, 4);
    guard(g, M, -0.01, 0.08, 0.15, 0.03);
    blade(g, M, [[-0.02, 0.07], [-0.5, 0.07], [-0.74, 0.045], [-0.6, -0.025], [-0.45, -0.07], [-0.02, -0.07]], 0.028, [[-0.74, 0.045], [-0.6, -0.025], [-0.45, -0.07], [-0.02, -0.07]]);
    cylX(g, M.dark, 0.018, 0.05, 0, 0.0, 0.0);
    return g;
  }
  function gut(M) {
    var g = new THREE.Group();
    handle(g, M, 0.30, 0.0, 0.04, 3); pommel(g, M, 0.30, 0.045);
    guard(g, M, -0.01, 0.06, 0.12, 0.025);
    addCurved(g, M, { z0: -0.01, len: 0.74, drop: function (s) { return -0.035 * s * s * s; },
      wT: function (s) { return 0.04 * (1 - Math.pow(s, 5)); }, wB: function (s) { return 0.085 * Math.sqrt(Math.max(0, 1 - s * s)) + 0.0; }, n: 16 }, 0.028);
    box(g, M.dark, 0.032, 0.012, 0.18, 0, 0.0, -0.3);
    return g;
  }
  function tanto(M) {
    var g = new THREE.Group();
    handle(g, M, 0.30, 0.0, 0.044, 5); pommel(g, M, 0.30, 0.052);
    guard(g, M, -0.01, 0.09, 0.17, 0.03);
    blade(g, M, [[-0.02, 0.075], [-0.62, 0.075], [-0.75, 0.07], [-0.67, -0.01], [-0.62, -0.075], [-0.02, -0.075]], 0.036, [[-0.75, 0.07], [-0.67, -0.01], [-0.62, -0.075], [-0.02, -0.075]]);
    box(g, M.dark, 0.04, 0.012, 0.3, 0, 0.035, -0.3);
    return g;
  }
  function falchion(M) {
    var g = new THREE.Group();
    handle(g, M, 0.30, 0.0, 0.04, 3); pommel(g, M, 0.30, 0.05);
    guard(g, M, -0.01, 0.07, 0.15, 0.03);
    addCurved(g, M, { z0: -0.01, len: 0.74, drop: function (s) { return 0.07 * s * s; },
      wT: function (s) { return 0.04 * (1 - Math.pow(s, 3)); }, wB: function (s) { return 0.075 * (1 - Math.pow(s, 2.5)); }, n: 16 }, 0.03);
    return g;
  }
  function axe(M) {
    var g = new THREE.Group();
    cylZ(g, M.handle, 0.026, 0.026, -0.5, 0.3, 0, 0, 1, 1, 8);
    for (var i = 0; i < 5; i++) cylZ(g, M.accent, 0.031, 0.031, 0.08 + i * 0.045, 0.1 + i * 0.045, 0, 0, 1, 1, 8);
    pommel(g, M, 0.3, 0.035);
    var pts = [[-0.5, 0.05], [-0.62, 0.05], [-0.68, 0.14], [-0.75, 0.16], [-0.78, 0.0], [-0.75, -0.16], [-0.68, -0.14], [-0.62, -0.05], [-0.5, -0.05]];
    pts[4] = [-0.76, 0.0];
    blade(g, M, pts, 0.03, [[-0.75, 0.16], [-0.76, 0.0], [-0.75, -0.16]]);
    return g;
  }
  function energy(M) {
    var g = new THREE.Group();
    handle(g, M, 0.30, -0.05, 0.035, 5); pommel(g, M, 0.30, 0.04);
    guard(g, M, -0.07, 0.12, 0.05, 0.03);
    var core = new THREE.MeshStandardMaterial({ color: 0xffffff, emissive: M.edge.color, emissiveIntensity: 1.2, roughness: 0.3 });
    var glow = new THREE.MeshStandardMaterial({ color: M.blade.color, emissive: M.blade.color, emissiveIntensity: 0.9, transparent: true, opacity: 0.85, roughness: 0.3 });
    cylZ(g, glow, 0.035, 0.035, -0.74, -0.08, 0, 0, 1, 1, 8);
    cylZ(g, core, 0.018, 0.018, -0.73, -0.08, 0, 0, 1, 1, 6);
    var cap = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), glow); cap.position.z = -0.745; g.add(cap);
    return g;
  }

  function def(id, name, fn) {
    return { id: id, name: name, skins: SKINS.slice(), build: function (i) { var g = fn(mats(i | 0)); if (id === 'axe') { g.scale.setScalar(0.6); g.position.z -= 0.05; } return g; } };
  }
  window.Weapons_makeEnv = function () {
    var c = document.createElement('canvas'); c.width = 512; c.height = 256;
    var g = c.getContext('2d'), gr = g.createLinearGradient(0, 0, 0, 256);
    gr.addColorStop(0, '#9fc8ff'); gr.addColorStop(0.45, '#ffffff'); gr.addColorStop(0.5, '#cfd6e6'); gr.addColorStop(0.56, '#3a3550'); gr.addColorStop(1, '#14121f');
    g.fillStyle = gr; g.fillRect(0, 0, 512, 256);
    g.fillStyle = 'rgba(255,255,255,0.95)'; [[60, 40, 70, 18], [210, 30, 120, 14], [380, 50, 60, 22], [470, 25, 40, 12]].forEach(function (r) { g.fillRect(r[0], r[1], r[2], r[3]); });
    g.fillStyle = 'rgba(255,200,140,0.8)'; g.fillRect(300, 100, 90, 10);
    var t = new THREE.CanvasTexture(c); t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace; return t;
  };
  window.Weapons = { list: [
    def('bayonet', 'Bayonet', bayonet),
    def('karambit', 'Karambit', karambit),
    def('butterfly', 'Butterfly Knife', butterfly),
    def('huntsman', 'Huntsman Knife', huntsman),
    def('flip', 'Flip Knife', flip),
    def('gut', 'Gut Knife', gut),
    def('m9', 'M9 Bayonet (Tanto)', tanto),
    def('falchion', 'Falchion Knife', falchion),
    def('axe', 'Battle Axe', axe),
    def('energy', 'Energy Blade', energy)
  ] };
})();
