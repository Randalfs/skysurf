/* MUSHROOM MOON - arena layer: frames the whole course for any map. Wraps the last 'mushroommoon' apply.
   Open alien-moon sky world, so no walls and no ceiling. Adds (all computed from ctx.path on every apply,
   nothing per frame, userData.arena = 1, 2 draw calls added):
   - FLOOR: a dark violet void-grid plane under the entire track at (lowest path y - 2500), sized to the path's
     XZ bounding box + 40000 margin. Canvas texture with faint teal grid lines (emissive, matte base, fog-friendly).
   - HORIZON: one merged band of low jagged violet ridges in a ring around the course. Ring radius is
     max(20000, half-diagonal of the path box + 20000), so every ridge is >= 20000 from every path point.
     Ridges start on the floor and rise to roughly the height of the course. Nothing sits in the view ahead of the track. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'mushroommoon') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('mushroommoon arena', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var FLOOR_DROP = 2500;   /* floor sits this far below the lowest path point */
  var FLOOR_MARGIN = 40000;
  var RIDGE_MIN = 20000;   /* minimum distance of the horizon ridges from every path point */
  var RIDGE_SEGS = 96;     /* angular segments around the ring */

  function build(ctx) {
    var T = ctx.THREE || window.THREE, path = ctx.path || [], NP = path.length;
    if (!T || NP < 2 || !ctx.add) return null;
    var minX = 1e30, maxX = -1e30, minY = 1e30, maxY = -1e30, minZ = 1e30, maxZ = -1e30, i;
    for (i = 0; i < NP; i++) {
      var p = path[i].p;
      if (p[0] < minX) minX = p[0]; if (p[0] > maxX) maxX = p[0];
      if (p[1] < minY) minY = p[1]; if (p[1] > maxY) maxY = p[1];
      if (p[2] < minZ) minZ = p[2]; if (p[2] > maxZ) maxZ = p[2];
    }
    var FLOOR_Y = minY - FLOOR_DROP;
    var cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2;
    var halfW = (maxX - minX) / 2, halfD = (maxZ - minZ) / 2;
    var FW = (maxX - minX) + FLOOR_MARGIN, FD = (maxZ - minZ) + FLOOR_MARGIN;

    var objs = [], disp = [];
    function keep(o) { disp.push(o); return o; }
    function add(o) { o.userData.arena = 1; o.frustumCulled = false; objs.push(o); ctx.add(o); return o; }

    /* ---------- floor: dark void-grid under the whole course ---------- */
    var tex = null, etex = null;
    try {
      var c = document.createElement('canvas'); c.width = 256; c.height = 256;
      var g = c.getContext('2d');
      if (g) {
        g.fillStyle = '#120a2c'; g.fillRect(0, 0, 256, 256);
        g.strokeStyle = 'rgba(110,255,230,1)'; g.lineWidth = 3;
        g.strokeRect(0, 0, 256, 256);
        var e = document.createElement('canvas'); e.width = 256; e.height = 256;
        var eg = e.getContext('2d');
        eg.fillStyle = '#000'; eg.fillRect(0, 0, 256, 256);
        eg.strokeStyle = '#6dffe6'; eg.lineWidth = 3; eg.strokeRect(0, 0, 256, 256);
        tex = keep(new T.CanvasTexture(c));
        etex = keep(new T.CanvasTexture(e));
        [tex, etex].forEach(function (t) {
          t.colorSpace = T.SRGBColorSpace; t.wrapS = t.wrapT = T.RepeatWrapping;
          t.repeat.set(FW / 3000, FD / 3000); t.anisotropy = 4;
        });
      }
    } catch (err) { tex = null; etex = null; }
    var fmat = keep(new T.MeshStandardMaterial({
      color: tex ? 0xffffff : 0x1a1040, map: tex, roughness: 0.9, metalness: 0, envMapIntensity: 0.2,
      emissive: etex ? 0x3a2a80 : 0x000000, emissiveMap: etex, emissiveIntensity: 0.9
    }));
    var fgeo = keep(new T.PlaneGeometry(FW, FD));
    fgeo.rotateX(-Math.PI / 2);
    var floor = new T.Mesh(fgeo, fmat);
    floor.position.set(cx, FLOOR_Y, cz);
    add(floor);

    /* ---------- horizon: jagged violet ridge ring, merged into one mesh ---------- */
    /* local seeded generator so the shared ctx.rnd sequence is left untouched */
    var seed = 9137, rnd = function () { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    var R0 = Math.max(RIDGE_MIN, Math.hypot(halfW, halfD) + RIDGE_MIN);
    var rise = Math.max(1500, maxY - FLOOR_Y);
    var pos = [];
    var ring = [];
    for (i = 0; i <= RIDGE_SEGS; i++) {
      var a = i / RIDGE_SEGS * Math.PI * 2;
      var R = R0 + rnd() * 2500;            /* only pushed outward, so distance >= RIDGE_MIN holds */
      var H = rise * (0.5 + rnd() * 0.7) + 1200 + rnd() * 1500;
      ring.push({
        b: [cx + Math.cos(a) * R, FLOOR_Y, cz + Math.sin(a) * R],
        t: [cx + Math.cos(a) * (R + 1200), FLOOR_Y + H, cz + Math.sin(a) * (R + 1200)]
      });
    }
    for (i = 0; i < RIDGE_SEGS; i++) {
      var A = ring[i], B = ring[i + 1];
      pos.push(
        A.b[0], A.b[1], A.b[2], A.t[0], A.t[1], A.t[2], B.b[0], B.b[1], B.b[2],
        A.t[0], A.t[1], A.t[2], B.t[0], B.t[1], B.t[2], B.b[0], B.b[1], B.b[2]
      );
    }
    var rg = keep(new T.BufferGeometry());
    rg.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    rg.computeVertexNormals();
    var rmat = keep(new T.MeshStandardMaterial({
      color: 0x231446, roughness: 1, metalness: 0, flatShading: true, side: T.DoubleSide,
      emissive: 0x0d0830, emissiveIntensity: 1
    }));
    add(new T.Mesh(rg, rmat));

    return function () {
      objs.forEach(function (o) { try { if (o.parent) o.parent.remove(o); } catch (e) {} });
      disp.forEach(function (o) { try { o.dispose(); } catch (e) {} });
      objs.length = 0; disp.length = 0;
    };
  }
})();
