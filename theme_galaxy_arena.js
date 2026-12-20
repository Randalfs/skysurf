/* GALAXY ARENA - final layer for the 'galaxy' theme (Galactic Odyssey).
   Wraps the 'galaxy' ThemePack entry: the base apply (theme_galaxy.js and any earlier layers) runs first, then
   this frames the whole course for ANY map:
     FLOOR    one large matte void-grid plane under the full track, at (lowest path y - 2500), sized to the path
              bounding box + 40000 margin, canvas-texture repeat, fog receiving. Space theme, so no walls and no ceiling.
     HORIZON  one merged, dark rock-spire band running around the bounding box perimeter, centres 24000 units outside
              the box, so every ridge is >= ~22000 from every path point. Fog receiving, vertex-coloured, no transparency.
   Two meshes total (2 draw calls), everything tagged userData.arena = 1, computed from ctx.path on every apply,
   no per-frame work, disposed on teardown. The horizon never sits inside the bounding box, so it cannot block the track.
   Classic script, Three.js r160 global THREE. Procedural only. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'galaxy') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('galaxy arena', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var FLOOR_OFF = -2500, FLOOR_MARGIN = 40000, HORIZON_OUT = 24000, MAX_RIDGES = 360, TILE = 3000;

  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  /* void-grid texture: near-black indigo with faint blue grid lines and a brighter cyan line every 4th cell */
  function gridTex(T) {
    var S = 256, c = document.createElement('canvas'), g, k;
    c.width = c.height = S; g = c.getContext('2d');
    g.fillStyle = '#06081a'; g.fillRect(0, 0, S, S);
    g.fillStyle = 'rgba(20,40,90,0.35)';
    for (k = 0; k < 900; k += 1) { /* faint speckle of distant stars */
      g.fillRect((k * 97) % S, (k * 53) % S, 1, 1);
    }
    g.strokeStyle = '#18305e'; g.lineWidth = 2;
    g.strokeRect(0, 0, S, S);
    g.strokeStyle = '#1f6f9a'; g.lineWidth = 3;
    g.beginPath(); g.moveTo(0, 1.5); g.lineTo(S, 1.5); g.moveTo(1.5, 0); g.lineTo(1.5, S); g.stroke();
    var t = new T.CanvasTexture(c);
    t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4;
    return t;
  }

  function build(ctx) {
    var T = ctx.THREE || window.THREE, path = ctx.path || [], PL = path.length;
    if (!PL || !T) return null;
    var made = [], group = new T.Group(), k, q, n = 0;
    var minX = 1e30, maxX = -1e30, minY = 1e30, maxY = -1e30, minZ = 1e30, maxZ = -1e30;
    for (k = 0; k < PL; k++) {
      q = path[k] && path[k].p; if (!q) continue; n++;
      if (q[0] < minX) minX = q[0]; if (q[0] > maxX) maxX = q[0];
      if (q[1] < minY) minY = q[1]; if (q[1] > maxY) maxY = q[1];
      if (q[2] < minZ) minZ = q[2]; if (q[2] > maxZ) maxZ = q[2];
    }
    if (!n || !isFinite(minX) || !isFinite(minY)) return null;

    var floorY = minY + FLOOR_OFF, cxw = (minX + maxX) / 2, czw = (minZ + maxZ) / 2;

    /* ----- FLOOR: void grid under the whole course ----- */
    var fw = (maxX - minX) + 2 * FLOOR_MARGIN, fd = (maxZ - minZ) + 2 * FLOOR_MARGIN;
    var tex = gridTex(T); tex.repeat.set(Math.max(1, fw / TILE), Math.max(1, fd / TILE)); made.push(tex);
    var fGeo = new T.PlaneGeometry(fw, fd, 1, 1); fGeo.rotateX(-Math.PI / 2); made.push(fGeo);
    var fMat = new T.MeshLambertMaterial({ map: tex, color: 0x8fa0c8, fog: true }); made.push(fMat);
    var floor = new T.Mesh(fGeo, fMat);
    floor.position.set(cxw, floorY, czw); floor.receiveShadow = false; floor.castShadow = false;
    floor.frustumCulled = false; floor.userData.arena = 1; group.add(floor);

    /* ----- HORIZON: dark rock spires around the bounding box perimeter, merged into one mesh ----- */
    var hx0 = minX - HORIZON_OUT, hx1 = maxX + HORIZON_OUT, hz0 = minZ - HORIZON_OUT, hz1 = maxZ + HORIZON_OUT;
    var per = 2 * ((hx1 - hx0) + (hz1 - hz0)), spacing = Math.max(2600, per / MAX_RIDGES);
    var r = prng(0x6A1A), pos = [], col = [], base0 = floorY - 1200, tmpC = new T.Color();
    var PAL = [0x0d1230, 0x141a3e, 0x0a0e24, 0x1a2250];

    function ridge(x, z) {
      var hw = 1000 + r() * 1400, h = (maxY - minY) + 4000 + r() * 6000, sx = r() * 600 - 300, sz = r() * 600 - 300;
      tmpC.setHex(PAL[Math.floor(r() * PAL.length)]);
      var b = [[x - hw, z - hw], [x + hw, z - hw], [x + hw, z + hw], [x - hw, z + hw]];
      var apex = [x + sx, base0 + h, z + sz];
      var sh = [x + (r() - 0.5) * hw * 0.8, base0 + h * 0.55, z + (r() - 0.5) * hw * 0.8];
      var f, a, bb, v;
      for (f = 0; f < 4; f++) {
        a = b[f]; bb = b[(f + 1) % 4];
        pos.push(a[0], base0, a[1], bb[0], base0, bb[1], apex[0], apex[1], apex[2]);
        pos.push(a[0], base0, a[1], sh[0], sh[1], sh[2], bb[0], base0, bb[1]);
        for (v = 0; v < 3; v++) col.push(tmpC.r, tmpC.g, tmpC.b);
        for (v = 0; v < 3; v++) col.push(tmpC.r * 0.8, tmpC.g * 0.8, tmpC.b * 0.8);
      }
    }
    /* walk the four edges of the outer rectangle at 'spacing' intervals */
    var edges = [[hx0, hz0, hx1, hz0], [hx1, hz0, hx1, hz1], [hx1, hz1, hx0, hz1], [hx0, hz1, hx0, hz0]], e, t, E;
    for (e = 0; e < 4; e++) {
      E = edges[e];
      var len = Math.hypot(E[2] - E[0], E[3] - E[1]), steps = Math.max(1, Math.floor(len / spacing));
      for (t = 0; t < steps; t++) {
        var u = (t + 0.5) / steps;
        ridge(E[0] + (E[2] - E[0]) * u, E[1] + (E[3] - E[1]) * u);
      }
    }
    if (pos.length) {
      var hGeo = new T.BufferGeometry();
      hGeo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      hGeo.setAttribute('color', new T.Float32BufferAttribute(col, 3));
      hGeo.computeVertexNormals(); made.push(hGeo);
      var hMat = new T.MeshLambertMaterial({ vertexColors: true, fog: true, side: T.DoubleSide }); made.push(hMat);
      var hor = new T.Mesh(hGeo, hMat); hor.frustumCulled = false; hor.userData.arena = 1; group.add(hor);
    }

    group.userData.arena = 1;
    if (typeof ctx.add === 'function') ctx.add(group);
    else if (ctx.scene && ctx.scene.add) ctx.scene.add(group);
    else { made.forEach(function (o) { try { o.dispose(); } catch (e3) {} }); return null; }
    return function () {
      try { if (group.parent) group.parent.remove(group); } catch (e2) {}
      made.forEach(function (o) { try { o.dispose(); } catch (e3) {} });
    };
  }
})();
