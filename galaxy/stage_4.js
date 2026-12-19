/* GALAXY STAGE 4 - VOLCANIC LAVA PLANET (original design, procedural only, no franchise assets).
   Black obsidian crags standing in lava rivers, two glowing lava ribbons (one each side of the run),
   industrial mining rigs on stilts, a volcano and a cracked molten planet as hero backdrops, red sky, embers.
   Scenery is placed only near path indices range.i0..range.i1 and kept at lateral >= 3000 so the track stays clear.
   Instanced ids: obsidian crag A, obsidian crag B, rig stilt, rig deck, rig tower (5 ids). No per-frame work. */
(function () {
  'use strict';
  var T = window.THREE;
  var LAVA_DY = -1000;   /* lava surface sits this far below the run */

  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  /* lateral unit vector for a path point (engine supplies pt.r; fall back to the tangent) */
  function lateralOf(path, i) {
    var pt = path[i];
    if (pt.r) return pt.r;
    var a = path[Math.max(0, i - 1)].p, b = path[Math.min(path.length - 1, i + 1)].p;
    var tx = b[0] - a[0], tz = b[2] - a[2], l = Math.sqrt(tx * tx + tz * tz) || 1;
    return [-tz / l, 0, tx / l];
  }

  /* glowing lava texture: dark crust with bright cracks, tiles along the river */
  function lavaTexture() {
    var c = document.createElement('canvas'); c.width = 256; c.height = 256;
    var g = c.getContext('2d'), rnd = prng(77), i, j, x, y;
    g.fillStyle = '#3a0800'; g.fillRect(0, 0, 256, 256);
    for (i = 0; i < 28; i++) {
      x = rnd() * 256; y = rnd() * 256;
      g.beginPath(); g.moveTo(x, y);
      for (j = 0; j < 6; j++) { x += (rnd() - 0.5) * 90; y += (rnd() - 0.5) * 90; g.lineTo(x, y); }
      g.strokeStyle = rnd() < 0.5 ? '#ff6a14' : '#ffd27a';
      g.lineWidth = 2 + rnd() * 5; g.stroke();
    }
    var t = new T.CanvasTexture(c);
    t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 4;
    return t;
  }

  /* one lava ribbon from lateral latA to latB on one side of the run */
  function lavaRibbon(path, i0, i1, side, latA, latB, map) {
    var pos = [], uv = [], idx = [], dist = 0, prev = null, i, j, p, r, y;
    for (i = i0; i <= i1; i++) {
      p = path[i].p; r = lateralOf(path, i); y = p[1] + LAVA_DY;
      if (prev) dist += Math.sqrt((p[0] - prev[0]) * (p[0] - prev[0]) + (p[2] - prev[2]) * (p[2] - prev[2]));
      prev = p;
      pos.push(p[0] + r[0] * latA * side, y, p[2] + r[2] * latA * side);
      pos.push(p[0] + r[0] * latB * side, y, p[2] + r[2] * latB * side);
      uv.push(0, dist / 400, 1, dist / 400);
      if (i > i0) { j = (i - i0) * 2; idx.push(j - 2, j, j - 1, j - 1, j, j + 1); }
    }
    if (idx.length === 0) return null;
    var g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    var m = new T.MeshBasicMaterial({ map: map, side: T.DoubleSide, color: 0xffffff });
    return new T.Mesh(g, m);
  }

  /* jagged obsidian crag: low icosphere, vertices jittered, flat-shaded */
  function cragGeometry(seed) {
    /* PolyhedronGeometry is non-indexed: jitter by position so shared corners move together (no cracks) */
    var g = new T.IcosahedronGeometry(1, 1), pos = g.attributes.position, rnd = prng(seed), v = new T.Vector3(), i, key, s, seen = {};
    for (i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      key = v.x.toFixed(4) + ',' + v.y.toFixed(4) + ',' + v.z.toFixed(4);
      if (!(key in seen)) seen[key] = 0.7 + rnd() * 0.6;
      s = seen[key];
      pos.setXYZ(i, v.x * s, v.y * s, v.z * s);
    }
    g.computeVertexNormals();
    return g;
  }

  function build(ctx, range) {
    var G = new T.Group(), path = ctx.path || [];
    G.name = 'gx4_volcanic';
    var i0 = Math.max(0, range.i0 | 0), i1 = Math.min(path.length - 1, range.i1 | 0);
    if (!path.length || i1 <= i0) return G;
    var N = i1 - i0 + 1, rnd = prng(911 + i0 * 37 + i1 * 101), dm = new T.Object3D(), cc = new T.Color();
    var i, k, idx, side, lat, p, r, x, z, baseY, h, sx, sy, sz, ry, mat, im;

    /* ---- lava rivers, one ribbon each side of the run (lateral 3300..3800) ---- */
    var map = lavaTexture();
    [1, -1].forEach(function (s) {
      var rb = lavaRibbon(path, i0, i1, s, 3300, 3800, map);
      if (rb) G.add(rb);
    });

    /* ---- obsidian crags rising out of the lava (two shape variants = two instanced ids) ---- */
    var crags = [[], []], cragCount = Math.min(180, Math.round(N * 0.5));
    for (k = 0; k < cragCount; k++) {
      idx = i0 + Math.floor(rnd() * N); if (idx > i1) idx = i1;
      p = path[idx].p; r = lateralOf(path, idx);
      side = rnd() < 0.5 ? -1 : 1; lat = 3000 + Math.pow(rnd(), 1.4) * 3500;
      x = p[0] + r[0] * side * lat; z = p[2] + r[2] * side * lat;
      baseY = p[1] + LAVA_DY - 120;
      h = 500 + rnd() * 1400; sx = 120 + rnd() * 260; sz = sx * (0.7 + rnd() * 0.6); sy = h * 0.5;
      dm.position.set(x, baseY + h * 0.2, z);
      dm.rotation.set((rnd() - 0.5) * 0.24, rnd() * 6.283, (rnd() - 0.5) * 0.24);
      dm.scale.set(sx, sy, sz); dm.updateMatrix();
      crags[k % 2].push({ m: dm.matrix.clone(), tint: 0.7 + rnd() * 0.7 });
    }
    [0, 1].forEach(function (v) {
      var list = crags[v]; if (!list.length) return;
      mat = new T.MeshLambertMaterial({ color: 0xffffff, emissive: 0x2a0500 });
      im = new T.InstancedMesh(cragGeometry(4001 + v * 17), mat, list.length);
      for (i = 0; i < list.length; i++) {
        im.setMatrixAt(i, list[i].m);
        cc.setRGB(0.11, 0.075, 0.08).multiplyScalar(list[i].tint);
        im.setColorAt(i, cc);
      }
      im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
      G.add(im);
    });

    /* ---- industrial mining rigs on stilts standing in the lava (3 instanced ids: stilt, deck, tower) ---- */
    var rigCount = Math.min(12, Math.max(3, Math.round(N / 30))), stilts = [], decks = [], towers = [];
    var stiltGeo = new T.CylinderGeometry(1, 1, 1, 6, 1, false);
    var deckGeo = new T.BoxGeometry(1, 1, 1);
    var towerGeo = new T.CylinderGeometry(1, 1, 1, 8, 1, false);
    for (k = 0; k < rigCount; k++) {
      idx = i0 + Math.floor(rnd() * N); if (idx > i1) idx = i1;
      p = path[idx].p; r = lateralOf(path, idx);
      side = rnd() < 0.5 ? -1 : 1; lat = 3400 + rnd() * 1300;
      x = p[0] + r[0] * side * lat; z = p[2] + r[2] * side * lat;
      baseY = p[1] + LAVA_DY - 60;
      var H = 900 + rnd() * 400, Ht = 260 + rnd() * 160, c = Math.cos(ry = rnd() * 6.283), s = Math.sin(ry);
      var deckY = baseY + H + 17;
      var corners = [[-110, -110], [110, -110], [-110, 110], [110, 110]], ci, ox, oz;
      for (ci = 0; ci < 4; ci++) {
        ox = corners[ci][0] * c + corners[ci][1] * s; oz = -corners[ci][0] * s + corners[ci][1] * c;
        dm.position.set(x + ox, baseY + H * 0.5, z + oz); dm.rotation.set(0, ry, 0); dm.scale.set(22, H, 22); dm.updateMatrix();
        stilts.push(dm.matrix.clone());
      }
      dm.position.set(x, deckY, z); dm.rotation.set(0, ry, 0); dm.scale.set(260, 34, 260); dm.updateMatrix();
      decks.push(dm.matrix.clone());
      dm.position.set(x, deckY + 17 + Ht * 0.5, z); dm.rotation.set(0, 0, 0); dm.scale.set(60, Ht, 60); dm.updateMatrix();
      towers.push(dm.matrix.clone());
    }
    function instanced(geo, mat, mats) {
      if (!mats.length) return;
      var m = new T.InstancedMesh(geo, mat, mats.length), j;
      for (j = 0; j < mats.length; j++) m.setMatrixAt(j, mats[j]);
      m.instanceMatrix.needsUpdate = true;
      G.add(m);
    }
    instanced(stiltGeo, new T.MeshLambertMaterial({ color: 0x3a3436, emissive: 0x140400 }), stilts);
    instanced(deckGeo, new T.MeshLambertMaterial({ color: 0x2c2224, emissive: 0x200600 }), decks);
    instanced(towerGeo, new T.MeshLambertMaterial({ color: 0x4a2a22, emissive: 0x180500 }), towers);

    /* ---- hero backdrops, anchored at the middle of this range ---- */
    var mid = Math.floor((i0 + i1) / 2), A = path[mid].p, RA = lateralOf(path, mid);
    /* volcano on the horizon, lateral +12000 */
    var vx = A[0] + RA[0] * 12000, vz = A[2] + RA[2] * 12000, vcy = A[1] + LAVA_DY + 1900;
    var cone = new T.Mesh(new T.ConeGeometry(2600, 4200, 12, 1, false),
      new T.MeshLambertMaterial({ color: 0x1c0d0a, emissive: 0x220500, fog: false }));
    cone.position.set(vx, vcy, vz);
    G.add(cone);
    var crater = new T.Mesh(new T.TorusGeometry(620, 140, 8, 24), new T.MeshBasicMaterial({ color: 0xff5a14, fog: false }));
    crater.rotation.x = Math.PI / 2; crater.position.set(vx, vcy + 2100 - 60, vz);
    G.add(crater);
    /* cracked molten planet low in the sky, lateral -16000, with a glowing ring */
    var px = A[0] - RA[0] * 16000, pz = A[2] - RA[2] * 16000, py = A[1] + 5200;
    var planet = new T.Mesh(new T.SphereGeometry(3800, 20, 14),
      new T.MeshLambertMaterial({ color: 0x2a0d08, emissive: 0x3d0c02, fog: false }));
    planet.position.set(px, py, pz);
    G.add(planet);
    var ring = new T.Mesh(new T.TorusGeometry(6200, 260, 6, 40), new T.MeshBasicMaterial({ color: 0xff7a2a, fog: false }));
    ring.position.set(px, py, pz); ring.rotation.set(1.1, 0, 0.2);
    G.add(ring);

    return G;
  }

  (window.GalaxyStages = window.GalaxyStages || [])[3] = {
    name: 'Volcanic lava planet',
    sky: { top: 0x1a0203, mid: 0x7a1206, bottom: 0xff5a14 },
    fog: { color: 0x4a0e05, near: 900, far: 9500 },
    hemi: { sky: 0xff8a4a, ground: 0x2a0800, intensity: 0.9 },
    sun: { color: 0xffb27a, intensity: 1.35 },
    ramp: { color: 0x2a1410, emissive: 0x4a1000 },
    post: { bloom: 0.9, saturation: 1.15, contrast: 1.08, exposure: 1.05, tint: [1.08, 0.92, 0.86] },
    particles: { color: 0xffa040, size: 6, count: 320, speed: 1.2, kind: 'embers' },
    build: build
  };
})();
