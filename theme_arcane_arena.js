/* ARCANE ARENA - final layer for theme 'arcane'. Wraps the previous apply (theme_arcane.js and any earlier layers).
   The singularity theme has no ground or limits, so this adds a clear arena that frames the whole run for any map:
   - FLOOR: one large matte void-grid plane at (lowest path y - 2500), sized to the path XZ bounding box + 40000 margin.
     Canvas texture, repeating, fog-friendly. One draw call.
   - HORIZON: a ring of low dark crystal ridges around the run at >= 20000 units from every path point, base on the
     floor. One merged mesh with vertex colours, so one draw call. Fogged, never above the track.
   - No walls and no ceiling: the arcane theme is open space, so those are skipped on purpose.
   Everything is computed from ctx.path on every apply, nothing runs per frame, every mesh has userData.arena = 1,
   and the returned function disposes all of it. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'arcane') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('arcane arena', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  function build(ctx) {
    var T = ctx.THREE || window.THREE;
    var P = ctx.path;
    if (!T || !P || P.length < 2 || !ctx.add) return null;

    // ---- bounds of the whole run, computed from every path point
    var minX = 1e9, maxX = -1e9, minY = 1e9, minZ = 1e9, maxZ = -1e9, n, cx, cz, halfDiag, floorY, i;
    for (i = 0; i < P.length; i++) {
      n = P[i].p;
      if (n[0] < minX) minX = n[0]; if (n[0] > maxX) maxX = n[0];
      if (n[1] < minY) minY = n[1];
      if (n[2] < minZ) minZ = n[2]; if (n[2] > maxZ) maxZ = n[2];
    }
    cx = (minX + maxX) / 2; cz = (minZ + maxZ) / 2;
    halfDiag = Math.sqrt(Math.pow((maxX - minX) / 2, 2) + Math.pow((maxZ - minZ) / 2, 2));
    floorY = minY - 2500;

    var out = [], disposables = [];
    function keep(o) { disposables.push(o); return o; }
    function mark(o) { o.userData = o.userData || {}; o.userData.arena = 1; return o; }

    // ---- FLOOR: void grid, repeating canvas texture
    var sizeX = (maxX - minX) + 40000, sizeZ = (maxZ - minZ) + 40000;
    var floorTex = null;
    try {
      var cvs = document.createElement('canvas'); cvs.width = 512; cvs.height = 512;
      var g = cvs.getContext('2d');
      g.fillStyle = '#0a0416'; g.fillRect(0, 0, 512, 512);
      g.strokeStyle = 'rgba(150,70,255,0.45)'; g.lineWidth = 3;
      for (var gi = 0; gi <= 512; gi += 128) {
        g.beginPath(); g.moveTo(gi, 0); g.lineTo(gi, 512); g.stroke();
        g.beginPath(); g.moveTo(0, gi); g.lineTo(512, gi); g.stroke();
      }
      g.fillStyle = 'rgba(77,232,255,0.8)';
      for (var di = 0; di < 4; di++) for (var dj = 0; dj < 4; dj++) { g.fillRect(di * 128 - 2, dj * 128 - 2, 5, 5); }
      floorTex = new T.CanvasTexture(cvs);
      floorTex.wrapS = floorTex.wrapT = T.RepeatWrapping;
      floorTex.repeat.set(sizeX / 2400, sizeZ / 2400);
      floorTex.anisotropy = 4;
      if (T.SRGBColorSpace) floorTex.colorSpace = T.SRGBColorSpace;
      floorTex.needsUpdate = true;
      keep(floorTex);
    } catch (e) { floorTex = null; }
    var fmat = keep(new T.MeshStandardMaterial({
      color: 0xffffff, map: floorTex, roughness: 0.95, metalness: 0.0,
      emissive: 0x12052a, emissiveIntensity: 0.7
    }));
    var fgeo = keep(new T.PlaneGeometry(sizeX, sizeZ));
    var floor = mark(new T.Mesh(fgeo, fmat));
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(cx, floorY, cz);
    floor.receiveShadow = false;
    floor.frustumCulled = false;
    ctx.add(floor); out.push(floor);

    // ---- HORIZON: dark crystal ridges ring, >= 20000 from every path point
    var R = halfDiag + 20000, RIDGES = 28, pos = [], col = [], k, a, rad, h, px, pz, m4, cg, ng, pa, c, tint, j;
    var cols = [new T.Color(0x1c0f38), new T.Color(0x241246), new T.Color(0x140a2c)];
    for (k = 0; k < RIDGES; k++) {
      a = (k / RIDGES) * Math.PI * 2 + (k % 3) * 0.05;
      rad = 1200 + ((k * 7919) % 11) * 180;           // deterministic spread
      h = 900 + ((k * 104729) % 13) * 120;
      px = cx + Math.cos(a) * R; pz = cz + Math.sin(a) * R;
      cg = new T.ConeGeometry(rad, h, 6, 1, false);
      cg.translate(0, h / 2, 0);
      m4 = new T.Matrix4().compose(new T.Vector3(px, floorY, pz), new T.Quaternion().setFromEuler(new T.Euler(0, -a, 0)), new T.Vector3(1, 1, 1));
      ng = cg.toNonIndexed(); ng.applyMatrix4(m4);
      pa = ng.attributes.position.array;
      tint = cols[k % cols.length];
      for (j = 0; j < pa.length; j += 3) { pos.push(pa[j], pa[j + 1], pa[j + 2]); col.push(tint.r, tint.g, tint.b); }
      cg.dispose(); ng.dispose();
    }
    var rg = keep(new T.BufferGeometry());
    rg.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    rg.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    rg.computeVertexNormals();
    var rmat = keep(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0.1, emissive: 0x1a0836, emissiveIntensity: 0.5, flatShading: true }));
    var ridges = mark(new T.Mesh(rg, rmat));
    ridges.frustumCulled = false;
    ctx.add(ridges); out.push(ridges);

    return function () {
      out.forEach(function (o) { try { if (o.parent) o.parent.remove(o); } catch (e) {} });
      out.length = 0;
      disposables.forEach(function (d) { try { d.dispose(); } catch (e) {} });
      disposables.length = 0;
    };
  }
})();
