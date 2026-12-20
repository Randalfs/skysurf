/* WOODLAND ARENA - final layer for theme 'woodland' (temperate forest).
   Wraps the base apply and every earlier woodland layer, then frames the whole track for any map, computed from ctx.path on every apply:
   - FLOOR: one large matte ground plane under the whole course at (lowest path y - 2500), sized to the path bounding box + 40000 and at least the treeline ring's diameter.
     Mossy green-brown canvas texture, repeating, Lambert with fog. Sits below the forest floor (minY - 1600), so it is a backstop.
   - HORIZON: a closed ring of distant wooded ridges at radius (max distance of any path point from the course centre + 20000),
     so every path point is >= 20000 units from the treeline. Tops are hazy and fog-blended, bases sit on the floor level.
   - No walls and no ceiling: woodland is open sky, so the far treeline is the limit and nothing crosses the track.
   Two meshes, two draw calls. Everything is added through ctx.add (so ctx.reset() removes it on theme switch), userData.arena = 1,
   no per-frame work, no transparency. Nothing is placed near the flight line. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'woodland') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d0 = orig.call(this, ctx), d1 = null;
    try { d1 = buildWoodlandArena(ctx); } catch (e) { console.error('woodland arena', e); }
    return function () {
      try { if (typeof d0 === 'function') d0(); } catch (e) {}
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
    };
  };

  var FLOOR_DROP = 2500, FLOOR_MARGIN = 40000, RIDGE_MARGIN = 20000, NSEG = 120, TILE = 4000;

  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  /* mossy forest floor: deep green moss, soil browns, pale leaf-litter flecks */
  function floorTexture(T) {
    var c = document.createElement('canvas'); c.width = c.height = 256; var g = c.getContext('2d'), r = prng(0xF0E57), k;
    g.fillStyle = '#3d5a2a'; g.fillRect(0, 0, 256, 256);
    var cols = ['#2c4620', '#4d6b33', '#58703a', '#34401f', '#6b5a36', '#4a3d26', '#7d7a4c'];
    for (k = 0; k < 2400; k++) { g.fillStyle = cols[Math.floor(r() * cols.length)]; g.globalAlpha = .3 + r() * .5; g.fillRect(Math.floor(r() * 256), Math.floor(r() * 256), 1 + Math.floor(r() * 4), 1 + Math.floor(r() * 3)); }
    g.globalAlpha = .6; g.fillStyle = '#d9d0a8';
    for (k = 0; k < 90; k++) g.fillRect(Math.floor(r() * 256), Math.floor(r() * 256), 1 + Math.floor(r() * 2), 1);
    g.globalAlpha = 1;
    var t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; t.needsUpdate = true;
    return t;
  }

  function buildWoodlandArena(ctx) {
    var T = ctx.THREE || window.THREE, path = ctx.path || [], PL = path.length, i, p;
    if (!T || typeof ctx.add !== 'function') return null;
    var minX = 1e30, maxX = -1e30, minY = 1e30, minZ = 1e30, maxZ = -1e30;
    for (i = 0; i < PL; i++) {
      p = path[i] && path[i].p; if (!p) continue;
      if (p[0] < minX) minX = p[0]; if (p[0] > maxX) maxX = p[0];
      if (p[2] < minZ) minZ = p[2]; if (p[2] > maxZ) maxZ = p[2];
      if (p[1] < minY) minY = p[1];
    }
    if (!PL || minX > maxX) { minX = maxX = minZ = maxZ = 0; minY = 0; }
    var cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2, floorY = minY - FLOOR_DROP, out = [];

    /* treeline radius first: the floor must cover the whole ring, not only the path bounding box (ring corners reach past it) */
    var maxD = 0, dx, dz, dd;
    for (i = 0; i < PL; i++) { p = path[i] && path[i].p; if (!p) continue; dx = p[0] - cx; dz = p[2] - cz; dd = Math.sqrt(dx * dx + dz * dz); if (dd > maxD) maxD = dd; }
    var R = maxD + RIDGE_MARGIN;

    /* ---------- floor ---------- */
    var ringS = 2 * R + 4000;
    var W = Math.max((maxX - minX) + FLOOR_MARGIN, ringS), D = Math.max((maxZ - minZ) + FLOOR_MARGIN, ringS);
    var fTex = floorTexture(T);
    fTex.repeat.set(W / TILE, D / TILE);
    var fGeo = new T.PlaneGeometry(W, D, 1, 1);
    fGeo.rotateX(-Math.PI / 2);
    var fMat = new T.MeshLambertMaterial({ color: 0xffffff, map: fTex, fog: true });
    var floor = new T.Mesh(fGeo, fMat);
    floor.position.set(cx, floorY, cz); floor.receiveShadow = false; floor.userData.arena = 1; floor.frustumCulled = false;
    ctx.add(floor); out.push(floor, fTex, fGeo, fMat);

    /* ---------- distant treeline ridges: closed jagged ring, >= RIDGE_MARGIN from every path point ---------- */
    var rnd = prng(0x7A11 ^ 0x2B3C), pos = [], col = [];
    var base0 = new T.Color(0x1f3a24), top0 = new T.Color(0x6f8f78), c0 = new T.Color();
    var ph1 = rnd() * 6.28, ph2 = rnd() * 6.28, ph3 = rnd() * 6.28;
    function H(th) {
      var v = .5 + .5 * Math.sin(3 * th + ph1) * Math.sin(7 * th + ph2) + .25 * Math.sin(13 * th + ph3);
      return 2600 + 5200 * Math.max(0, Math.min(1, v));
    }
    for (i = 0; i <= NSEG; i++) {
      var th = (i / NSEG) * Math.PI * 2, s = Math.sin(th), c = Math.cos(th), h = H(th);
      var x = cx + R * c, z = cz + R * s;
      pos.push(x, floorY, z);             /* bottom */
      pos.push(x, floorY + h, z);         /* top */
      c0.copy(base0); col.push(c0.r, c0.g, c0.b);
      c0.copy(top0).lerp(base0, .35); col.push(c0.r, c0.g, c0.b);
    }
    var idx = [];
    for (i = 0; i < NSEG; i++) {
      var a = i * 2, b = a + 1, c2 = a + 2, d = a + 3;
      idx.push(a, c2, b, b, c2, d);
    }
    var rGeo = new T.BufferGeometry();
    rGeo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    rGeo.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    rGeo.setIndex(idx); rGeo.computeVertexNormals();
    var rMat = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide, fog: true });
    var ridge = new T.Mesh(rGeo, rMat);
    ridge.userData.arena = 1; ridge.frustumCulled = false;
    ctx.add(ridge); out.push(rGeo, rMat);

    return function () {
      out.forEach(function (o) { try { o.dispose(); } catch (e) {} });
    };
  }
})();
