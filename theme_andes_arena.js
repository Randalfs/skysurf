/* ANDES ARENA - final layer for theme 'andes' (Apu Spirit Ruins).
   Wraps the base apply (theme_andes.js) and runs after it. Frames the whole track for any map, computed from ctx.path on every apply:
   - FLOOR: one large matte ground plane under the whole course at (lowest path y - 2500), sized to the path bounding box + 40000.
     Dark cloud-forest moss with a small repeating canvas texture, fog-friendly Lambert. Sits below the base terrain, so it is only a backstop.
   - HORIZON: a closed ring of jagged distant ridges at radius (max distance of any path point from the course centre + 20000),
     so every path point is >= 20000 units from the ridge. Tops are hazy and fog-blended, bases sit on the floor level.
   - No walls and no ceiling: andes is an open cloud-forest, so the ridges are the limit and nothing crosses the track.
   Two meshes, two draw calls. Everything is added through ctx.add (so ctx.reset() removes it on theme switch), userData.arena = 1,
   no per-frame work, no transparency. Nothing is placed near the flight line. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'andes') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d0 = orig.call(this, ctx), d1 = null;
    try { d1 = buildArena(ctx); } catch (e) { console.error('andes arena', e); }
    return function () {
      try { if (typeof d0 === 'function') d0(); } catch (e) {}
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
    };
  };

  var FLOOR_DROP = 2500, FLOOR_MARGIN = 40000, RIDGE_MARGIN = 20000, NSEG = 120, TILE = 4000;

  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  function floorTexture(T) {
    var c = document.createElement('canvas'); c.width = c.height = 256; var g = c.getContext('2d'), r = prng(0x5EED), k;
    g.fillStyle = '#2a4a22'; g.fillRect(0, 0, 256, 256);
    var cols = ['#1d3818', '#34572a', '#3f6330', '#22401c', '#4a4f2c', '#2d4b25'];
    for (k = 0; k < 2200; k++) { g.fillStyle = cols[Math.floor(r() * cols.length)]; g.globalAlpha = .35 + r() * .5; g.fillRect(Math.floor(r() * 256), Math.floor(r() * 256), 1 + Math.floor(r() * 4), 1 + Math.floor(r() * 3)); }
    g.globalAlpha = 1;
    var t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; t.needsUpdate = true;
    return t;
  }

  function buildArena(ctx) {
    var T = ctx.THREE, path = ctx.path || [], PL = path.length, i, p;
    var minX = 1e30, maxX = -1e30, minY = 1e30, minZ = 1e30, maxZ = -1e30;
    for (i = 0; i < PL; i++) {
      p = path[i].p; if (!p) continue;
      if (p[0] < minX) minX = p[0]; if (p[0] > maxX) maxX = p[0];
      if (p[2] < minZ) minZ = p[2]; if (p[2] > maxZ) maxZ = p[2];
      if (p[1] < minY) minY = p[1];
    }
    if (!PL || minX > maxX) { minX = maxX = minZ = maxZ = 0; minY = 0; }
    var cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2, floorY = minY - FLOOR_DROP, out = [];

    /* ---------- floor ---------- */
    var W = (maxX - minX) + FLOOR_MARGIN, D = (maxZ - minZ) + FLOOR_MARGIN;
    var fTex = floorTexture(T);
    fTex.repeat.set(W / TILE, D / TILE);
    var fGeo = new T.PlaneGeometry(W, D, 1, 1);
    fGeo.rotateX(-Math.PI / 2);
    var fMat = new T.MeshLambertMaterial({ color: 0xffffff, map: fTex, fog: true });
    var floor = new T.Mesh(fGeo, fMat);
    floor.position.set(cx, floorY, cz); floor.receiveShadow = false; floor.userData.arena = 1;
    ctx.add(floor); out.push(fGeo, fMat, fTex);

    /* ---------- horizon ridges: closed jagged ring, >= RIDGE_MARGIN from every path point ---------- */
    var maxD = 0, dx, dz, dd;
    for (i = 0; i < PL; i++) { p = path[i].p; if (!p) continue; dx = p[0] - cx; dz = p[2] - cz; dd = Math.sqrt(dx * dx + dz * dz); if (dd > maxD) maxD = dd; }
    var R = maxD + RIDGE_MARGIN, rnd = prng(0xA4DE5 ^ 0x1D6E), pos = [], col = [];
    var base0 = new T.Color(0x18301a), top0 = new T.Color(0x5b7a62), c0 = new T.Color();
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

  /* ThemePack wrapper for 'andes' lives above; buildArena is also referenced by the wrapper */
})();
