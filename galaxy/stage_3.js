/* GALAXY STAGE 3 - "Giant-tree forest moon"
   Misty green twilight under a colossal redwood canopy. Enormous redwoods with treetop platform huts,
   spruce stands, fern understorey, god-ray light shafts through the mist, and a huge green-gold gas giant
   with a ring hanging over the forest. Sister moon low on the horizon.
   Procedural only (no packs, no downloads, no textures beyond one canvas gradient built once):
   instanced ids: tree, spruce, fern, hut, shaft (5). Hero meshes: giant, ring, sister moon (3).
   Triangles estimate: ~75k at default density (see report).
   Placement is deterministic (LCG seeded), off-track (lateral >= 3000), no per-frame work. */
(function () {
  'use strict';
  var stages = (window.GalaxyStages = window.GalaxyStages || []);
  var T = null; /* bound to window.THREE at build time */

  function lcg(seed) {
    var s = (seed >>> 0) || 1;
    return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  }
  function hx(h) { return [((h >> 16) & 255) / 255, ((h >> 8) & 255) / 255, (h & 255) / 255]; }
  function mix(a, b, t) { t = Math.max(0, Math.min(1, t)); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function mat4(x, y, z, rx, ry, rz, sx, sy, sz) {
    return new T.Matrix4().compose(new T.Vector3(x || 0, y || 0, z || 0),
      new T.Quaternion().setFromEuler(new T.Euler(rx || 0, ry || 0, rz || 0)),
      new T.Vector3(sx == null ? 1 : sx, sy == null ? 1 : sy, sz == null ? 1 : sz));
  }

  /* bake several unit-space geometries (with matrices and per-vertex colour) into one BufferGeometry */
  function bake(list) {
    var P = [], C = [], v = new T.Vector3(), k, it, g, pa, ix, n, vi, c;
    for (k = 0; k < list.length; k++) {
      it = list[k]; g = it.g; pa = g.attributes.position; ix = g.index; n = ix ? ix.count : pa.count;
      for (var j = 0; j < n; j++) {
        vi = ix ? ix.getX(j) : j;
        v.fromBufferAttribute(pa, vi).applyMatrix4(it.m);
        P.push(v.x, v.y, v.z);
        c = typeof it.c === 'function' ? it.c(v) : it.c;
        C.push(c[0], c[1], c[2]);
      }
    }
    var out = new T.BufferGeometry();
    out.setAttribute('position', new T.Float32BufferAttribute(P, 3));
    out.setAttribute('color', new T.Float32BufferAttribute(C, 3));
    out.computeVertexNormals();
    return out;
  }

  /* unit geometries: base at y = 0, height ~1 */
  var BARK0 = hx(0x2e1d12), BARK1 = hx(0x7a5234), LEAF_D = hx(0x153a22), LEAF_L = hx(0x5aa35a);
  var SPR_D = hx(0x0d2f25), SPR_L = hx(0x2f7556), FERN_D = hx(0x1b5428), FERN_L = hx(0x9ce682);
  var WOOD_D = hx(0x3b2818), WOOD_L = hx(0x8a643c), WALL = hx(0xe2b56a), ROOF = hx(0x2f5a2a);

  function unitRedwood() {
    var parts = [], t, r, base;
    parts.push({ g: new T.CylinderGeometry(0.026, 0.046, 0.94, 8, 1, false), m: mat4(0, 0.47, 0),
      c: function (v) { return mix(BARK0, BARK1, v.y * 1.1); } });
    for (t = 0; t < 5; t++) {
      r = 0.21 - t * 0.03; base = 0.24 + t * 0.15;
      parts.push({ g: new T.ConeGeometry(r, 0.34, 9, 1, false), m: mat4(0, base + 0.17, 0),
        c: function (v) { return mix(LEAF_D, LEAF_L, (v.y - 0.25) / 0.7); } });
    }
    return bake(parts);
  }
  function unitSpruce() {
    var parts = [], t, r, base;
    parts.push({ g: new T.CylinderGeometry(0.012, 0.022, 1.0, 7, 1, false), m: mat4(0, 0.5, 0), c: BARK0 });
    for (t = 0; t < 7; t++) {
      r = 0.23 * (1 - t / 8) + 0.035; base = 0.06 + t * 0.13;
      parts.push({ g: new T.ConeGeometry(r, 0.27, 8, 1, false), m: mat4(0, base + 0.135, 0),
        c: function (v) { return mix(SPR_D, SPR_L, (v.y - 0.05) / 0.9); } });
    }
    return bake(parts);
  }
  function unitFern() {
    var parts = [], a, k, m;
    for (k = 0; k < 7; k++) {
      a = k * Math.PI * 2 / 7 + 0.3;
      m = new T.Matrix4().makeRotationY(a).multiply(new T.Matrix4().makeRotationX(0.95)).multiply(new T.Matrix4().makeTranslation(0, 0.5, 0));
      parts.push({ g: new T.PlaneGeometry(0.42, 1, 1, 3), m: m, c: function (v) { return mix(FERN_D, FERN_L, v.y); } });
    }
    return bake(parts);
  }
  function unitHut() {
    var parts = [], k, lx = [-0.3, 0.3];
    for (k = 0; k < 4; k++) parts.push({ g: new T.CylinderGeometry(0.025, 0.025, 0.22, 4), m: mat4(lx[k & 1], 0.11, lx[k >> 1]), c: WOOD_D });
    parts.push({ g: new T.CylinderGeometry(0.5, 0.5, 0.045, 12), m: mat4(0, 0.225, 0), c: WOOD_L });
    parts.push({ g: new T.BoxGeometry(0.42, 0.3, 0.42), m: mat4(0, 0.39, 0), c: WALL });
    parts.push({ g: new T.ConeGeometry(0.36, 0.24, 4), m: mat4(0, 0.66, 0, 0, Math.PI / 4, 0), c: ROOF });
    return bake(parts);
  }
  function unitShaft() {
    /* wide at the top, narrow at the ground; open ended */
    return bake([{ g: new T.CylinderGeometry(0.5, 0.05, 1, 14, 1, true), m: mat4(0, 0.5, 0), c: [1, 1, 1] }]);
  }

  /* gas giant texture: green / gold bands with a pale storm spot */
  function giantTexture() {
    if (typeof document === "undefined" || !document.createElement) return null;
    var W = 512, H = 256, c = document.createElement('canvas'), g, y, i, x, r = lcg(3303), bands = [], b;
    c.width = W; c.height = H; g = c.getContext('2d'); if (!g) return null;
    var pal = ['#c9f0a0', '#6fb47e', '#2f7d5a', '#e8f7b8', '#3e9a6a', '#a9d98a', '#1f5f4a', '#f2e9b0'];
    for (i = 0; i < 22; i++) bands.push({ col: pal[(r() * pal.length) | 0] });
    for (y = 0; y < H; y += 2) {
      b = bands[Math.min(bands.length - 1, (y / H * bands.length) | 0)];
      g.fillStyle = b.col; g.fillRect(0, y, W, 2);
    }
    for (i = 0; i < 200; i++) {
      x = r() * W; y = r() * H;
      g.strokeStyle = 'rgba(240,255,220,' + (0.05 + r() * 0.1).toFixed(3) + ')';
      g.lineWidth = 1 + r() * 2.5;
      g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + 30, y + (r() - 0.5) * 10, x + 60, y + (r() - 0.5) * 10, x + 90, y + (r() - 0.5) * 6); g.stroke();
    }
    g.save(); g.translate(120, 120); g.scale(3, 1); g.beginPath(); g.arc(0, 0, 14, 0, Math.PI * 2);
    g.fillStyle = 'rgba(230,255,200,0.85)'; g.fill(); g.restore();
    var tex = new T.CanvasTexture(c);
    if (T.SRGBColorSpace) tex.colorSpace = T.SRGBColorSpace;
    tex.anisotropy = 4; tex.needsUpdate = true;
    return tex;
  }

  function place(geo, mat, arr) {
    if (!arr.length) return null;
    var im = new T.InstancedMesh(geo, mat, arr.length), d = new T.Object3D(), i, p;
    for (i = 0; i < arr.length; i++) {
      p = arr[i];
      d.position.set(p.x, p.y, p.z); d.rotation.set(0, p.ry || 0, 0); d.scale.set(p.sx, p.sy, p.sz); d.updateMatrix();
      im.setMatrixAt(i, d.matrix);
    }
    im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere();
    return im;
  }

  function build(ctx, range) {
    T = window.THREE || T;
    var g = new T.Group(), path = ctx.path || [], n = path.length;
    if (!n) return g;
    var i0 = Math.max(0, Math.min(n - 1, (range && range.i0) || 0));
    var i1 = Math.max(i0, Math.min(n - 1, (range && range.i1) != null ? range.i1 : n - 1));
    var span = i1 - i0 + 1, rnd = lcg(0x6A3F1 + i0 * 131), trees = [], spruces = [], ferns = [], huts = [], shafts = [];
    function ground(pt) { return typeof ctx.groundY === 'function' ? ctx.groundY(pt.p[0], pt.p[2]) : pt.p[1] - 500; }
    function side() { return rnd() < 0.5 ? -1 : 1; }
    function at(idx, lat) {
      var pt = path[idx], r = pt.r || [1, 0, 0];
      return { pt: pt, x: pt.p[0] + r[0] * lat, z: pt.p[2] + r[2] * lat, y: ground(pt) };
    }

    /* colossal redwoods (about 55%) and spruce stands */
    var nTree = Math.max(20, Math.min(110, Math.round(span / 3.2))), k, q, H, idx;
    for (k = 0; k < nTree; k++) {
      idx = i0 + Math.floor(rnd() * span);
      q = at(idx, (3600 + Math.pow(rnd(), 1.5) * 5600) * side());
      q.x += (rnd() - 0.5) * 500; q.z += (rnd() - 0.5) * 500;
      if (rnd() < 0.55) {
        H = 6500 + rnd() * 4500;
        trees.push({ x: q.x, y: q.y, z: q.z, ry: rnd() * 6.283, sx: H * 0.28, sy: H, sz: H * 0.28, H: H });
      } else {
        H = 2600 + rnd() * 2200;
        spruces.push({ x: q.x, y: q.y, z: q.z, ry: rnd() * 6.283, sx: H * 0.32, sy: H, sz: H * 0.32 });
      }
    }

    /* fern understorey around the trunk bases */
    var nFern = Math.max(30, Math.min(220, Math.round(span * 0.9))), fq;
    for (k = 0; k < nFern; k++) {
      idx = i0 + Math.floor(rnd() * span);
      fq = at(idx, (3000 + rnd() * 2000) * side());
      H = 380 + rnd() * 520;
      ferns.push({ x: fq.x, y: fq.y, z: fq.z, ry: rnd() * 6.283, sx: H * 0.9, sy: H, sz: H * 0.9 });
    }

    /* treetop platform huts on every 4th redwood, sitting in the canopy */
    var hutSize = 260;
    for (k = 0; k < trees.length; k += 4) {
      var tr = trees[k];
      huts.push({ x: tr.x + tr.sx * 0.08, y: tr.y + tr.H * 0.62, z: tr.z, ry: rnd() * 6.283, sx: hutSize, sy: hutSize, sz: hutSize });
    }

    /* god-ray light shafts through the mist, above the first few redwoods */
    for (k = 0; k < Math.min(12, trees.length); k++) {
      var sh = trees[(k * 2) % trees.length];
      shafts.push({ x: sh.x + sh.sx * 2.5, y: sh.y, z: sh.z, ry: 0, sx: 1400, sy: 9000, sz: 1400 });
    }

    /* materials */
    var matTree = new T.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    var matFern = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
    var matHut = new T.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    var matShaft = new T.MeshBasicMaterial({ color: 0xb8ffd2, transparent: true, opacity: 0.07, depthWrite: false, blending: T.AdditiveBlending, side: T.DoubleSide, fog: false });

    var parts = [
      place(unitRedwood(), matTree, trees),
      place(unitSpruce(), matTree, spruces),
      place(unitFern(), matFern, ferns),
      place(unitHut(), matHut, huts),
      place(unitShaft(), matShaft, shafts)
    ];
    parts.forEach(function (m) { if (m) g.add(m); });

    /* hero backdrop: giant gas giant with a ring, sister moon, both off the track in the sky */
    var mid = path[Math.floor((i0 + i1) / 2)], mr = mid.r || [1, 0, 0];
    var tex = giantTexture();
    var giantMat = new T.MeshBasicMaterial({ map: tex, color: tex ? 0xffffff : 0x6fb47e, fog: false });
    var giant = new T.Mesh(new T.SphereGeometry(3200, 48, 32), giantMat);
    giant.position.set(mid.p[0] - mr[0] * 18000, mid.p[1] + 16000, mid.p[2] - mr[2] * 18000);
    giant.rotation.set(0.1, 0, 0.32);
    var ring = new T.Mesh(new T.RingGeometry(4600, 8200, 128, 1),
      new T.MeshBasicMaterial({ color: 0xd8ffc4, transparent: true, opacity: 0.42, side: T.DoubleSide, fog: false, depthWrite: false }));
    ring.rotation.set(1.25, 0, 0.1);
    giant.add(ring);
    g.add(giant);

    var moon = new T.Mesh(new T.SphereGeometry(900, 32, 24),
      new T.MeshLambertMaterial({ color: 0xb9f5c8, emissive: 0x0f3d24, emissiveIntensity: 0.6, fog: false }));
    moon.position.set(mid.p[0] + mr[0] * 22000, mid.p[1] + 9000, mid.p[2] + mr[2] * 22000);
    g.add(moon);

    g.name = 'gx3_giant_forest';
    return g;
  }

  stages[2] = {
    name: 'Giant-tree forest moon',
    sky: { top: 0x03130c, mid: 0x17553d, bottom: 0x7fc79a },
    fog: { color: 0x6fbf94, near: 3000, far: 30000 },
    hemi: { sky: 0xc8ffd8, ground: 0x14321f, intensity: 0.9 },
    sun: { color: 0xeaffd0, intensity: 1.15 },
    ramp: { color: 0x9cffb8, emissive: 0x1d7a45 },
    post: { bloom: 0.6, saturation: 1.15, contrast: 1.05, exposure: 1.0, tint: [0.88, 1.06, 0.92] },
    particles: { color: 0xc8ffb4, size: 2.4, count: 260, speed: 0.35, kind: 'spores' },
    build: build
  };
})();
