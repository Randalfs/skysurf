/* ROCKET LEAGUE - arena layer: frames the whole course for any map. Wraps the 'rocketleague' ThemePack entry
   (theme_rocketleague.js) and runs after it on every apply. Everything is computed from ctx.path each time.
   - FLOOR: one dark navy plane with blue seam lines at (lowest path y - 2500), sized to the path XZ bounding box
     + 40000 margin, canvas texture repeated, matte, fog-friendly. The old finite ground disc (radius 30000, set up
     by the base theme) is hidden so it no longer shows a cut-off edge over this floor.
   - HORIZON RIDGES (open sky/space theme, so no walls and no ceiling): jagged dark cliff bands on both sides at
     20000 lateral from the track centre, kept only where the distance to ALL path points is >= 20000.
   - Merged into 2 meshes (floor + ridges) plus one hidden-disc toggle, nothing per frame, userData.arena = 1. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'rocketleague') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('rocketleague arena', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var RIDGE_L = 20000;   /* lateral distance of the ridge line from the track centre */
  var RIDGE_CLEAR = 20000; /* minimum horizontal distance from any path point */
  var STEP = 6;          /* sample every 6th path frame for the ridge line */
  var FLOOR_DROP = 2500; /* floor sits this far below the lowest path point */
  var FLOOR_MARGIN = 40000;

  function hashf(n) { var s = Math.sin(n * 12.9898 + 78.233) * 43758.5453; return s - Math.floor(s); }

  function build(ctx) {
    var T = ctx.THREE || window.THREE, path = ctx.path || [], NP = path.length;
    if (!T || NP < 8 || !ctx.add) return null;
    var PX = new Float64Array(NP), PY = new Float64Array(NP), PZ = new Float64Array(NP);
    var RX = new Float64Array(NP), RZ = new Float64Array(NP);
    var minX = 1e30, maxX = -1e30, minY = 1e30, minZ = 1e30, maxZ = -1e30, i, q;
    for (i = 0; i < NP; i++) {
      PX[i] = path[i].p[0]; PY[i] = path[i].p[1]; PZ[i] = path[i].p[2];
      RX[i] = path[i].r ? path[i].r[0] : 1; RZ[i] = path[i].r ? path[i].r[2] : 0;
      var rl = Math.hypot(RX[i], RZ[i]) || 1; RX[i] /= rl; RZ[i] /= rl;
      if (PX[i] < minX) minX = PX[i]; if (PX[i] > maxX) maxX = PX[i];
      if (PZ[i] < minZ) minZ = PZ[i]; if (PZ[i] > maxZ) maxZ = PZ[i];
      if (PY[i] < minY) minY = PY[i];
    }
    var FLOOR_Y = minY - FLOOR_DROP;
    var objs = [], disp = [], hidden = [];
    function keep(o) { disp.push(o); return o; }
    function add(o) { o.userData.arena = 1; o.frustumCulled = false; objs.push(o); ctx.add(o); return o; }

    /* ---------- hide the base theme's finite ground disc (replaced by the arena floor) ---------- */
    try {
      if (ctx.scene && ctx.scene.traverse) ctx.scene.traverse(function (o) {
        var g = o.geometry;
        if (o.isMesh && g && g.type === 'CircleGeometry' && g.parameters && g.parameters.radius === 30000 && o.visible) {
          o.visible = false; hidden.push(o);
        }
      });
    } catch (e) {}

    /* ---------- floor: dark navy plane with blue seam lines under the whole course ---------- */
    var FW = (maxX - minX) + FLOOR_MARGIN, FD = (maxZ - minZ) + FLOOR_MARGIN;
    var cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2;
    var tex = null;
    try {
      var c = document.createElement('canvas'); c.width = 256; c.height = 256;
      var g2 = c.getContext('2d');
      if (g2) {
        g2.fillStyle = '#0a0f2c'; g2.fillRect(0, 0, 256, 256);
        g2.fillStyle = '#1b3f8a'; g2.fillRect(0, 0, 256, 3); g2.fillRect(0, 0, 3, 256);
        tex = keep(new T.CanvasTexture(c));
        tex.colorSpace = T.SRGBColorSpace; tex.wrapS = tex.wrapT = T.RepeatWrapping;
        tex.repeat.set(FW / 2000, FD / 2000); tex.anisotropy = 4;
      }
    } catch (e) { tex = null; }
    var fmat = keep(new T.MeshStandardMaterial({
      color: tex ? 0xffffff : 0x0a0f2c, map: tex, roughness: 0.6, metalness: 0.3, envMapIntensity: 0.6,
      emissive: tex ? 0x1a4fb0 : 0x000000, emissiveMap: tex || null, emissiveIntensity: tex ? 0.35 : 0
    }));
    var fgeo = keep(new T.PlaneGeometry(FW, FD));
    fgeo.rotateX(-Math.PI / 2);
    var floor = new T.Mesh(fgeo, fmat);
    floor.position.set(cx, FLOOR_Y, cz);
    add(floor);

    /* ---------- horizon ridges: jagged cliff bands on both sides, >= 20000 from every path point ---------- */
    var pos = [];
    function okAt(x, z) {
      var R2 = RIDGE_CLEAR * RIDGE_CLEAR;
      for (var s = 0; s < NP; s++) { var dx = x - PX[s], dz = z - PZ[s]; if (dx * dx + dz * dz < R2) return false; }
      return true;
    }
    function rp(idx, sgn, y) { return [PX[idx] + RX[idx] * sgn * RIDGE_L, y, PZ[idx] + RZ[idx] * sgn * RIDGE_L]; }
    function ridgeH(idx) { return 3000 + 5000 * hashf(idx * 0.37 + 1.3); }

    var samples = [];
    for (i = 0; i < NP; i += STEP) samples.push(i);
    if (samples[samples.length - 1] !== NP - 1) samples.push(NP - 1);

    [-1, 1].forEach(function (sgn) {
      var prev = -1;
      for (var s = 0; s < samples.length; s++) {
        var idx = samples[s], w = rp(idx, sgn, 0);
        var ok = okAt(w[0], w[2]);
        if (ok && prev >= 0) {
          /* the straight segment between two accepted samples must keep its distance too */
          var mid = rp((prev + idx) >> 1, sgn, 0);
          if (!okAt(mid[0], mid[2])) ok = false;
        }
        if (ok && prev >= 0) {
          var i0 = prev, i1 = idx;
          var a0 = rp(i0, sgn, FLOOR_Y), a1 = rp(i1, sgn, FLOOR_Y);
          var b0 = rp(i0, sgn, FLOOR_Y + ridgeH(i0)), b1 = rp(i1, sgn, FLOOR_Y + ridgeH(i1));
          var tris = [a0, a1, b1, a0, b1, b0];
          for (var t = 0; t < tris.length; t++) pos.push(tris[t][0], tris[t][1], tris[t][2]);
        }
        prev = ok ? idx : -1;
      }
    });

    if (pos.length) {
      var rg = keep(new T.BufferGeometry());
      rg.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      rg.computeVertexNormals();
      var rmat = keep(new T.MeshStandardMaterial({ color: 0x141a40, roughness: 0.9, metalness: 0.1, envMapIntensity: 0.3, side: T.DoubleSide }));
      add(new T.Mesh(rg, rmat));
    }

    return function () {
      objs.forEach(function (o) { try { if (o.parent) o.parent.remove(o); } catch (e) {} });
      disp.forEach(function (o) { try { o.dispose(); } catch (e) {} });
      hidden.forEach(function (o) { try { o.visible = true; } catch (e) {} });
      objs.length = 0; disp.length = 0; hidden.length = 0;
    };
  }
})();
