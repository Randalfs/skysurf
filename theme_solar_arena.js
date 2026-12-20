/* SOLAR ANNIHILATION - arena layer: frames the whole course for any map. Wraps the 'solar' ThemePack entry
   (theme_solar.js) and runs after it on every apply. Everything is computed from ctx.path each time.
   - FLOOR: a dark obsidian plane with glowing lava seams at (lowest path y - 2500), sized to the path XZ bounding
     box + 40000 margin, canvas texture repeated, matte, fog-friendly. Hides the base theme's finite ground disc
     (radius 30000) if present so no cut-off edge shows over the floor.
   - HORIZON RIDGES (open fiery sky, so no walls and no ceiling): jagged volcanic ridge bands on both sides at
     20000 lateral from the track centre, kept only where the distance to ALL path points is >= 7000.
   - Merged into 2 meshes (floor + ridges), nothing per frame, userData.arena = 1, receives fog. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'solar') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('solar arena', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var RIDGE_L = 20000;     /* lateral distance of the ridge line from the track centre */
  var RIDGE_CLEAR = 7000;  /* minimum horizontal distance from any path point (must stay below RIDGE_L: a ridge
                              sample is RIDGE_L from its own path point, so CLEAR >= RIDGE_L rejects every sample) */
  var STEP = 6;            /* sample every 6th path frame for the ridge line */
  var FLOOR_DROP = 2500;   /* floor sits this far below the lowest path point */
  var FLOOR_MARGIN = 40000;

  function hashf(n) { var s = Math.sin(n * 12.9898 + 78.233) * 43758.5453; return s - Math.floor(s); }

  function build(ctx) {
    var T = ctx.THREE || window.THREE, path = ctx.path || [], NP = path.length;
    if (!T || NP < 8 || !ctx.add) return null;
    var PX = new Float64Array(NP), PY = new Float64Array(NP), PZ = new Float64Array(NP);
    var RX = new Float64Array(NP), RZ = new Float64Array(NP);
    var minX = 1e30, maxX = -1e30, minY = 1e30, minZ = 1e30, maxZ = -1e30, i;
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

    /* ---------- floor: cooled obsidian with glowing lava seams under the whole course ---------- */
    var FW = (maxX - minX) + FLOOR_MARGIN, FD = (maxZ - minZ) + FLOOR_MARGIN;
    var cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2;
    var tex = null;
    try {
      var c = document.createElement('canvas'); c.width = 256; c.height = 256;
      var g2 = c.getContext('2d');
      if (g2) {
        g2.fillStyle = '#140604'; g2.fillRect(0, 0, 256, 256);
        g2.strokeStyle = '#ff5a10'; g2.lineWidth = 3;
        g2.beginPath(); g2.moveTo(0, 0); g2.lineTo(256, 0); g2.moveTo(0, 0); g2.lineTo(0, 256); g2.stroke();
        tex = keep(new T.CanvasTexture(c));
        tex.colorSpace = T.SRGBColorSpace; tex.wrapS = tex.wrapT = T.RepeatWrapping;
        tex.repeat.set(FW / 2000, FD / 2000); tex.anisotropy = 4;
      }
    } catch (e) { tex = null; }
    var fmat = keep(new T.MeshStandardMaterial({
      color: tex ? 0xffffff : 0x140604, map: tex, roughness: 0.75, metalness: 0.2, envMapIntensity: 0.5,
      emissive: tex ? 0x7a2200 : 0x000000, emissiveMap: tex || null, emissiveIntensity: tex ? 0.6 : 0
    }));
    var fgeo = keep(new T.PlaneGeometry(FW, FD));
    fgeo.rotateX(-Math.PI / 2);
    var floor = new T.Mesh(fgeo, fmat);
    floor.position.set(cx, FLOOR_Y, cz);
    add(floor);

    /* ---------- horizon ridges: volcanic cliff bands on both sides, >= 20000 from every path point ---------- */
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
      var rmat = keep(new T.MeshStandardMaterial({ color: 0x1e0c08, roughness: 0.9, metalness: 0.1, envMapIntensity: 0.3, side: T.DoubleSide }));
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
