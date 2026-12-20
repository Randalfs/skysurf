/* Moonlit Bayou - arena layer. Wraps the base 'bayou' theme (theme_bayou.js) and frames the whole course for any map:
     FLOOR    one large matte mud/water-ground plane under the full track, at (lowest path y - 2500), sized to the path
              bounding box + 40000 margin, canvas-texture repeat, fog receiving.
     HORIZON  one merged, dark cypress/treeline band running around the bounding box perimeter, centres 22000 units
              outside the box (so every point of the band is >= ~20000 from every path point). It is a flat silhouette
              with fog disabled so it reads against the fogged sky instead of dissolving into it.
   No walls (open swamp) and no ceiling (not enclosed). Two meshes total (2 draw calls), everything tagged
   userData.arena = 1, computed from ctx.path on every apply, no per-frame work, disposed on teardown.
   The band never sits inside the bounding box, so it can never occlude the track. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'bayou') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('bayou arena', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var FLOOR_OFF = -2500, FLOOR_MARGIN = 20000, HORIZON_OUT = 22000, MAX_RIDGES = 420;

  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  /* murky ground texture: dark olive mud with faint green-black speckle, repeats */
  function groundTex(T) {
    var c = document.createElement('canvas'); c.width = c.height = 128; var g = c.getContext('2d'), r = prng(0xA2E1), x, y, v, i;
    g.fillStyle = '#1a2a24'; g.fillRect(0, 0, 128, 128);
    for (i = 0; i < 900; i++) {
      x = r() * 128; y = r() * 128; v = r();
      g.fillStyle = v < .5 ? 'rgba(8,16,14,.55)' : 'rgba(58,70,52,.35)';
      g.fillRect(x, y, 2 + r() * 4, 1 + r() * 2);
    }
    var t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t;
  }
  function build(ctx) {
    var T = ctx.THREE || window.THREE, path = ctx.path || [], PL = path.length;
    if (!PL || !T) return null;
    var made = [], group = new T.Group(), k, q, minX = 1e30, maxX = -1e30, minZ = 1e30, maxZ = -1e30, minY = 1e30, maxY = -1e30;
    for (k = 0; k < PL; k++) {
      q = path[k].p;
      if (q[0] < minX) minX = q[0]; if (q[0] > maxX) maxX = q[0];
      if (q[2] < minZ) minZ = q[2]; if (q[2] > maxZ) maxZ = q[2];
      if (q[1] < minY) minY = q[1]; if (q[1] > maxY) maxY = q[1];
    }
    var floorY = minY + FLOOR_OFF, cxw = (minX + maxX) / 2, czw = (minZ + maxZ) / 2;

    /* ----- FLOOR ----- */
    var fw = (maxX - minX) + 2 * FLOOR_MARGIN, fd = (maxZ - minZ) + 2 * FLOOR_MARGIN;
    var tex = groundTex(T); tex.repeat.set(Math.max(1, fw / 6000), Math.max(1, fd / 6000)); made.push(tex);
    var fGeo = new T.PlaneGeometry(fw, fd, 1, 1); fGeo.rotateX(-Math.PI / 2); made.push(fGeo);
    var fMat = new T.MeshLambertMaterial({ map: tex, color: 0x9fb3a6, fog: true }); made.push(fMat);
    var floor = new T.Mesh(fGeo, fMat); floor.position.set(cxw, floorY, czw); floor.receiveShadow = false; floor.castShadow = false;
    floor.userData.arena = 1; floor.frustumCulled = false; group.add(floor);

    /* ----- HORIZON treeline: jagged dark cypress/ridge silhouettes around the bbox perimeter ----- */
    var hx0 = minX - HORIZON_OUT, hx1 = maxX + HORIZON_OUT, hz0 = minZ - HORIZON_OUT, hz1 = maxZ + HORIZON_OUT;
    var per = 2 * ((hx1 - hx0) + (hz1 - hz0)), spacing = Math.max(2200, per / MAX_RIDGES), r = prng(0xC4B2), pos = [], col = [];
    var base0 = floorY - 1200, tmpC = new T.Color();
    function ridge(x, z, nx, nz) {
      /* a tapered, jagged 4-sided spire: base square around (x,z), apex above, plus a shoulder for a ragged top */
      var hw = 900 + r() * 1400, h = (maxY - minY) + 2500 + r() * 3200, sx = r() * 500 - 250, sz = r() * 500 - 250;
      var c = [0x0c1f1b, 0x112a24, 0x0a1816, 0x163028][Math.floor(r() * 4)];
      tmpC.setHex(c);
      var b = [[x - hw, z - hw], [x + hw, z - hw], [x + hw, z + hw], [x - hw, z + hw]], apex = [x + sx, base0 + h, z + sz],
        sh = [x + nx * hw * .4 + sx * .3, base0 + h * .55, z + nz * hw * .4 + sz * .3];
      var f, a, bb;
      for (f = 0; f < 4; f++) {
        a = b[f]; bb = b[(f + 1) % 4];
        pos.push(a[0], base0, a[1], bb[0], base0, bb[1], apex[0], apex[1], apex[2]);
        pos.push(a[0], base0, a[1], sh[0], sh[1], sh[2], bb[0], base0, bb[1]);
        for (var v = 0; v < 3; v++) col.push(tmpC.r, tmpC.g, tmpC.b);            /* triangle 1: 3 verts */
        for (v = 0; v < 3; v++) col.push(tmpC.r * .8, tmpC.g * .8, tmpC.b * .8); /* triangle 2: 3 verts */
      }
    }
    /* walk the four edges of the rectangle at 'spacing' intervals */
    var edges = [
      [hx0, hz0, hx1, hz0, 0, -1], [hx1, hz0, hx1, hz1, 1, 0], [hx1, hz1, hx0, hz1, 0, 1], [hx0, hz1, hx0, hz0, -1, 0]
    ], e, t, n = 0;
    for (e = 0; e < 4; e++) {
      var E = edges[e], len = Math.hypot(E[2] - E[0], E[3] - E[1]), steps = Math.max(1, Math.floor(len / spacing));
      for (t = 0; t < steps; t++) {
        var u = (t + .5) / steps, px = E[0] + (E[2] - E[0]) * u, pz = E[1] + (E[3] - E[1]) * u;
        ridge(px, pz, E[4], E[5]); n++;
      }
    }
    if (pos.length) {
      var hGeo = new T.BufferGeometry();
      hGeo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      hGeo.setAttribute('color', new T.Float32BufferAttribute(col, 3));
      hGeo.computeVertexNormals(); made.push(hGeo);
      var hMat = new T.MeshBasicMaterial({ vertexColors: true, fog: false, side: T.DoubleSide }); made.push(hMat);
      var hor = new T.Mesh(hGeo, hMat); hor.frustumCulled = false; hor.userData.arena = 1; group.add(hor);
    }

    group.userData.arena = 1;
    ctx.add(group);
    return function () {
      if (group.parent) group.parent.remove(group);
      made.forEach(function (o) { try { o.dispose(); } catch (e) {} });
    };
  }
})();
