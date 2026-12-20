/* THUNDER ARENA - final layer for the 'thunder' theme (Thunder God).
   Wraps the 'thunder' ThemePack entry: the base apply (theme_thunder.js) runs first, then this adds a bounded
   arena under and around the whole course. Thunder is an open storm sky, so there are no walls and no ceiling:
   - FLOOR: one matte storm-sea plane at (lowest path y - 2500), sized to the path's XZ bounding box + 40000 margin,
     centred on that box. Small canvas texture (dark slate water with faint ripple lines), repeating, fog-receiving.
   - HORIZON RIDGES: one closed ring of low jagged storm ridges standing on the floor. The ring radius is the largest
     distance from the bounding-box centre to any path point + 20000, so EVERY path point is >= 20000 horizontal
     distance from the ridge line. Crests sit just above the highest path point, and the fog swallows them at range,
     so they read as the horizon limit and never block the track ahead.
   Everything is computed from ctx.path on every apply. No per-frame work, userData.arena = 1 on every mesh.
   Budget: 2 meshes (2 draw calls). Geometry, textures and materials are disposed on theme teardown.
   Classic script, Three.js r160 global THREE. Procedural only. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'thunder') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('thunder arena', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var TAU = Math.PI * 2;
  var FLOOR_DROP = 2500;      /* floor sits this far below the lowest path point */
  var FLOOR_MARGIN = 40000;   /* extra footprint beyond the path bounding box */
  var TILE = 3000;            /* world size of one floor texture tile */
  var RIDGE_CLEAR = 20000;    /* minimum horizontal distance from any path point to the ridge ring */
  var RIDGE_SEG = 110;        /* segments around the ring */
  var RIDGE_MIN = 1200;       /* minimum crest height above the highest path point */
  var RIDGE_VAR = 2400;       /* random crest height variation */
  var PEAK_VAR = 1600;        /* extra height of the jagged mid-segment peaks */

  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  function floorTexture(T) {
    var S = 256, cv = document.createElement('canvas'), g, k, x, y;
    cv.width = cv.height = S;
    g = cv.getContext('2d');
    g.fillStyle = '#121a2c'; g.fillRect(0, 0, S, S);
    /* faint wave ripples, drawn so they wrap across tile edges */
    for (k = 0; k < 18; k++) {
      g.strokeStyle = k % 3 ? 'rgba(90,120,170,0.12)' : 'rgba(150,180,230,0.08)';
      g.lineWidth = 1 + (k % 2);
      y = (k * 47) % S;
      g.beginPath();
      g.moveTo(0, y);
      g.bezierCurveTo(S * 0.3, y + 10 * ((k % 4) - 2), S * 0.6, y - 10 * ((k % 3) - 1), S, y);
      g.stroke();
      g.beginPath();
      g.moveTo(0, (y + S / 2) % S);
      g.bezierCurveTo(S * 0.3, (y + S / 2) % S - 8, S * 0.6, (y + S / 2) % S + 8, S, (y + S / 2) % S);
      g.stroke();
    }
    /* a few darker pools for variation */
    for (k = 0; k < 8; k++) {
      x = (k * 97) % S; y = (k * 61) % S;
      var rg = g.createRadialGradient(x, y, 0, x, y, 40);
      rg.addColorStop(0, 'rgba(4,6,12,0.45)'); rg.addColorStop(1, 'rgba(4,6,12,0)');
      g.fillStyle = rg; g.fillRect(x - 40, y - 40, 80, 80);
    }
    var tex = new T.CanvasTexture(cv);
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.colorSpace = T.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }

  function build(ctx) {
    var T = ctx.THREE || window.THREE, path = ctx.path || [], NP = path.length;
    if (!T || NP < 2 || !ctx.add) return null;
    var minX = 1e30, maxX = -1e30, minY = 1e30, maxY = -1e30, minZ = 1e30, maxZ = -1e30, i;
    for (i = 0; i < NP; i++) {
      var p = path[i] && path[i].p; if (!p) continue;
      if (p[0] < minX) minX = p[0]; if (p[0] > maxX) maxX = p[0];
      if (p[1] < minY) minY = p[1]; if (p[1] > maxY) maxY = p[1];
      if (p[2] < minZ) minZ = p[2]; if (p[2] > maxZ) maxZ = p[2];
    }
    if (minX > maxX || minZ > maxZ) return null;

    var cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2;
    var FLOOR_Y = minY - FLOOR_DROP;
    /* largest horizontal distance from the ring centre to any path point */
    var maxD = 0;
    for (i = 0; i < NP; i++) {
      var q = path[i] && path[i].p; if (!q) continue;
      var dx = q[0] - cx, dz = q[2] - cz, d = Math.sqrt(dx * dx + dz * dz);
      if (d > maxD) maxD = d;
    }
    var R = maxD + RIDGE_CLEAR;
    /* floor must also cover the whole ridge ring (the ring can extend past the bounding box on wide tracks) */
    var FW = Math.max((maxX - minX) + FLOOR_MARGIN, 2 * R + 4000);
    var FD = Math.max((maxZ - minZ) + FLOOR_MARGIN, 2 * R + 4000);

    var objs = [], disp = [];
    function add(o) { o.userData.arena = 1; o.frustumCulled = false; objs.push(o); ctx.add(o); return o; }
    function keep(o) { disp.push(o); return o; }

    /* ---------- floor: matte storm sea under the whole course ---------- */
    var tex = keep(floorTexture(T));
    tex.repeat.set(FW / TILE, FD / TILE);
    var fmat = keep(new T.MeshStandardMaterial({ map: tex, color: 0xffffff, roughness: 0.95, metalness: 0.05, envMapIntensity: 0.4 }));
    var fgeo = keep(new T.PlaneGeometry(FW, FD));
    var floor = add(new T.Mesh(fgeo, fmat));
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(cx, FLOOR_Y, cz);

    /* ---------- horizon ridges: one closed jagged ring standing on the floor ---------- */
    var rnd = prng((NP * 2654435761) >>> 0 || 1);
    var crest = [], pos = [];
    var base = maxY + RIDGE_MIN;
    for (i = 0; i < RIDGE_SEG; i++) crest.push(base + rnd() * RIDGE_VAR);
    function at(a, h) { return [cx + Math.cos(a) * R, h, cz + Math.sin(a) * R]; }
    function push(v) { pos.push(v[0], v[1], v[2]); }
    for (i = 0; i < RIDGE_SEG; i++) {
      var a0 = i / RIDGE_SEG * TAU, a1 = (i + 1) / RIDGE_SEG * TAU, am = (a0 + a1) / 2;
      var c0 = crest[i], c1 = crest[(i + 1) % RIDGE_SEG];   /* wrap so the ring closes with no height seam */
      var b0 = at(a0, FLOOR_Y), b1 = at(a1, FLOOR_Y);
      var t0 = at(a0, c0), t1 = at(a1, c1);
      var pk = at(am, Math.max(c0, c1) + rnd() * PEAK_VAR);
      /* wall triangles from floor up to the jagged top */
      push(b0); push(t0); push(pk);
      push(b0); push(pk); push(b1);
      push(b1); push(pk); push(t1);
      /* top facet */
      push(t0); push(t1); push(pk);
    }
    var rgeo = keep(new T.BufferGeometry());
    rgeo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    rgeo.computeVertexNormals();
    var rmat = keep(new T.MeshStandardMaterial({ color: 0x1b2640, roughness: 1, metalness: 0, flatShading: true, side: T.DoubleSide, emissive: 0x05080f, emissiveIntensity: 0.6 }));
    var ridge = add(new T.Mesh(rgeo, rmat));
    ridge.frustumCulled = false;

    return function () {
      for (var o = 0; o < objs.length; o++) { try { if (objs[o].parent) objs[o].parent.remove(objs[o]); } catch (e) {} }
      objs.length = 0;
      for (var d2 = 0; d2 < disp.length; d2++) { try { disp[d2].dispose(); } catch (e) {} }
      disp.length = 0;
    };
  }
})();
