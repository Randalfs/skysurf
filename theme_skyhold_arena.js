/* SKYHOLD KINGDOM - arena layer: frames the whole course for any map. Wraps the last skyhold apply (after theme_skyhold_l5.js).
   Skyhold is an open-air sky theme, so there are no walls and no ceiling. Everything is computed from ctx.path on every apply,
   nothing per frame, every mesh has userData.arena = 1.
   - FLOOR: a matte cloud-sea plane under the whole course at (lowest path y - 2500), sized to the path's XZ bounding box
     + 40000 margin, with a 256px canvas tile (soft cloud puffs, repeating). Lambert, fog-friendly.
   - HORIZON: one merged, flat-shaded misty mountain ring around the course. The ring sits at (half the bounding-box
     diagonal + 20000) from the bbox centre, and every path point lies inside that circle, so the ridge is >= 20000
     from every path point on any map. Peaks rise above the cloud sea and fade into fog.
   - CEILING: none (open sky).
   - Total: 2 meshes, 2 draw calls added. No shadows, no transparency, no clutter tidying. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'skyhold') base = list[i];
  if (!base || base.arenaWrapped) return;
  base.arenaWrapped = true;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('skyhold arena', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var TAU = Math.PI * 2;
  var FLOOR_DROP = 2500;   /* floor sits this far below the lowest path point */
  var FLOOR_MARGIN = 40000;
  var RIDGE_CLEAR = 20000; /* minimum horizontal distance from any path point */
  var UV_SCALE = 3000;     /* world units per floor texture tile */
  var NS = 72;             /* ridge segments around the horizon */

  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  function build(ctx) {
    var T = ctx.THREE || window.THREE, path = ctx.path || [], NP = path.length;
    if (!T || NP < 2 || !ctx.add) return null;
    var minX = 1e30, maxX = -1e30, minY = 1e30, minZ = 1e30, maxZ = -1e30, i, p;
    for (i = 0; i < NP; i++) {
      p = path[i].p;
      if (p[0] < minX) minX = p[0]; if (p[0] > maxX) maxX = p[0];
      if (p[2] < minZ) minZ = p[2]; if (p[2] > maxZ) maxZ = p[2];
      if (p[1] < minY) minY = p[1];
    }
    var cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2;
    var hw = (maxX - minX) / 2, hd = (maxZ - minZ) / 2;
    var halfDiag = Math.sqrt(hw * hw + hd * hd);   /* every path point lies within this radius of (cx, cz) */
    if (!isFinite(halfDiag) || !isFinite(minY) || !isFinite(cx) || !isFinite(cz)) return null;   /* bad path data: skip the arena layer */
    var FLOOR_Y = minY - FLOOR_DROP;
    var FW = (maxX - minX) + FLOOR_MARGIN, FD = (maxZ - minZ) + FLOOR_MARGIN;
    var rnd = prng((NP * 2654435761) ^ Math.floor(Math.abs(minY)) ^ 0x51ed);

    var objs = [], disp = [];
    function keep(o) { disp.push(o); return o; }
    function add(o) { o.userData.arena = 1; o.frustumCulled = false; objs.push(o); ctx.add(o); return o; }

    /* ---------- floor: matte cloud sea under the whole course ---------- */
    var tex = null;
    try {
      var c = document.createElement('canvas'); c.width = 256; c.height = 256;
      var g = c.getContext('2d');
      if (g) {
        g.fillStyle = '#cfe0f2'; g.fillRect(0, 0, 256, 256);
        var k, x, y, r;
        for (k = 0; k < 70; k++) {
          x = rnd() * 256; y = rnd() * 256; r = 18 + rnd() * 40;
          g.fillStyle = 'rgba(255,255,255,' + (0.25 + rnd() * 0.25).toFixed(3) + ')';
          g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
          g.beginPath(); g.arc(x + 256, y, r, 0, TAU); g.fill();
          g.beginPath(); g.arc(x - 256, y, r, 0, TAU); g.fill();
        }
        for (k = 0; k < 40; k++) {
          x = rnd() * 256; y = rnd() * 256; r = 10 + rnd() * 24;
          g.fillStyle = 'rgba(120,150,190,0.14)';
          g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
        }
        tex = keep(new T.CanvasTexture(c));
        tex.colorSpace = T.SRGBColorSpace; tex.wrapS = tex.wrapT = T.RepeatWrapping; tex.anisotropy = 4;
        tex.repeat.set(FW / UV_SCALE, FD / UV_SCALE);
      }
    } catch (e) { tex = null; }
    var fmat = keep(new T.MeshLambertMaterial({ color: tex ? 0xffffff : 0xcfe0f2, map: tex }));
    var fgeo = keep(new T.PlaneGeometry(FW, FD));
    fgeo.rotateX(-Math.PI / 2);
    add(new T.Mesh(fgeo, fmat)).position.set(cx, FLOOR_Y, cz);

    /* ---------- horizon: one merged misty mountain ring, >= RIDGE_CLEAR from every path point ---------- */
    var RB = halfDiag + RIDGE_CLEAR;
    var base_ = [], top_ = [], s, ang, rr, hgt;
    for (s = 0; s < NS; s++) {
      ang = s / NS * TAU;
      rr = RB + rnd() * 800;
      base_.push([cx + Math.cos(ang) * rr, FLOOR_Y, cz + Math.sin(ang) * rr]);
      hgt = 6000 + rnd() * 9000;
      rr = RB + 2000 + rnd() * 1500;
      top_.push([cx + Math.cos(ang) * rr, FLOOR_Y + hgt, cz + Math.sin(ang) * rr]);
    }
    var pos = [], col = [], dark = new T.Color(0x5d6f99), light = new T.Color(0x9db2d8), cc = new T.Color();
    function vtx(v, h) {
      pos.push(v[0], v[1], v[2]);
      cc.copy(dark).lerp(light, Math.min(1, h));
      col.push(cc.r, cc.g, cc.b);
    }
    for (s = 0; s < NS; s++) {
      var s1 = (s + 1) % NS, B0 = base_[s], B1 = base_[s1], T0 = top_[s], T1 = top_[s1];
      var h0 = (T0[1] - FLOOR_Y) / 15000, h1 = (T1[1] - FLOOR_Y) / 15000;
      /* two triangles per segment: base edge to the ridge line between neighbouring peaks */
      vtx(B0, 0); vtx(T0, h0); vtx(B1, 0);
      vtx(B1, 0); vtx(T0, h0); vtx(T1, h1);
    }
    if (pos.length) {
      var rg = keep(new T.BufferGeometry());
      rg.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      rg.setAttribute('color', new T.Float32BufferAttribute(col, 3));
      rg.computeVertexNormals();
      var rmat = keep(new T.MeshLambertMaterial({ vertexColors: true, flatShading: true, side: T.DoubleSide }));
      add(new T.Mesh(rg, rmat));
    }

    return function () {
      objs.forEach(function (o) { try { if (o.parent) o.parent.remove(o); } catch (e) {} });
      disp.forEach(function (o) { try { o.dispose(); } catch (e) {} });
      objs.length = 0; disp.length = 0;
    };
  }
})();
