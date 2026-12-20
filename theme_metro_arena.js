/* NEON METROPOLIS - arena layer: frames the whole course for any map. Wraps the last 'metro' apply (after theme_metro_l5.js).
   Adds (all computed from ctx.path on every apply, nothing per frame, userData.arena = 1):
   - FLOOR: a dark wet-asphalt plaza under the entire track at (lowest path y - 2500), sized to the path's XZ bounding
     box + 40000 margin, with a 256px canvas tile (faint magenta/cyan grid, matte, fog-friendly, repeating).
   - WALLS: dark tower façades with lit windows running alongside the course on both sides at 9000 lateral from the
     track centre, from the floor up to well above the local track height. A sample is kept only when its horizontal
     distance to EVERY path point is >= 7000, so walls never cross or hug the course. Merged into one mesh with a
     window emissive map (the windows bloom, the façade stays dark).
   - CEILING: none (the megacity is an open night sky).
   - Total: 2 meshes, 2 draw calls added. No shadows, no transparency, no clutter tidying. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'metro') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('metro arena', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var WALL_L = 9000;      /* lateral distance of the wall inner face from the track centre */
  var WALL_T = 700;       /* wall thickness */
  var WALL_CLEAR = 7000;  /* minimum horizontal distance from any path point */
  var FLOOR_DROP = 2500;  /* floor sits this far below the lowest path point */
  var WALL_ABOVE = 4000;  /* wall top above the local track height */
  var FLOOR_MARGIN = 40000;
  var UV_SCALE = 2400;    /* world units per texture tile */

  function build(ctx) {
    var T = ctx.THREE || window.THREE, path = ctx.path || [], NP = path.length;
    if (!T || NP < 8 || !ctx.add) return null;
    var PX = new Float64Array(NP), PY = new Float64Array(NP), PZ = new Float64Array(NP);
    var RX = new Float64Array(NP), RZ = new Float64Array(NP), LY = new Float64Array(NP), SA = new Float64Array(NP);
    var minX = 1e30, maxX = -1e30, minY = 1e30, minZ = 1e30, maxZ = -1e30, i, q;
    for (i = 0; i < NP; i++) {
      PX[i] = path[i].p[0]; PY[i] = path[i].p[1]; PZ[i] = path[i].p[2];
      RX[i] = path[i].r ? path[i].r[0] : 1; RZ[i] = path[i].r ? path[i].r[2] : 0;
      var rl = Math.hypot(RX[i], RZ[i]) || 1; RX[i] /= rl; RZ[i] /= rl;
      if (PX[i] < minX) minX = PX[i]; if (PX[i] > maxX) maxX = PX[i];
      if (PZ[i] < minZ) minZ = PZ[i]; if (PZ[i] > maxZ) maxZ = PZ[i];
      if (PY[i] < minY) minY = PY[i];
      if (i > 0) SA[i] = SA[i - 1] + Math.hypot(PX[i] - PX[i - 1], PY[i] - PY[i - 1], PZ[i] - PZ[i - 1]);
    }
    /* local track height (max over a window of path points) so walls rise above the nearby course */
    for (i = 0; i < NP; i++) {
      var hi = -1e30, a = Math.max(0, i - 20), b = Math.min(NP - 1, i + 20);
      for (q = a; q <= b; q++) if (PY[q] > hi) hi = PY[q];
      LY[i] = hi;
    }
    var FLOOR_Y = minY - FLOOR_DROP;
    var objs = [], disp = [];
    function keep(o) { disp.push(o); return o; }
    function add(o) { o.userData.arena = 1; o.frustumCulled = false; objs.push(o); ctx.add(o); return o; }

    /* ---------- floor: dark plaza under the whole course ---------- */
    var FW = (maxX - minX) + FLOOR_MARGIN, FD = (maxZ - minZ) + FLOOR_MARGIN;
    var cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2;
    var tex = null;
    try {
      var c = document.createElement('canvas'); c.width = 256; c.height = 256;
      var g = c.getContext('2d');
      if (g) {
        g.fillStyle = '#100e1c'; g.fillRect(0, 0, 256, 256);
        g.fillStyle = 'rgba(255,79,216,0.18)'; g.fillRect(0, 0, 256, 2); g.fillRect(0, 0, 2, 256);
        g.fillStyle = 'rgba(57,243,255,0.12)'; g.fillRect(128, 0, 2, 256); g.fillRect(0, 128, 256, 2);
        tex = keep(new T.CanvasTexture(c));
        tex.colorSpace = T.SRGBColorSpace; tex.wrapS = tex.wrapT = T.RepeatWrapping;
        tex.repeat.set(FW / UV_SCALE, FD / UV_SCALE); tex.anisotropy = 4;
      }
    } catch (e) { tex = null; }
    var fmat = keep(new T.MeshStandardMaterial({ color: tex ? 0xffffff : 0x17142a, map: tex, roughness: 0.6, metalness: 0.2, envMapIntensity: 0.6 }));
    var fgeo = keep(new T.PlaneGeometry(FW, FD));
    fgeo.rotateX(-Math.PI / 2);
    var floor = new T.Mesh(fgeo, fmat);
    floor.position.set(cx, FLOOR_Y, cz);
    add(floor);

    /* ---------- walls: tower facades on both sides, merged into one mesh ---------- */
    var pos = [], nrm = [], uvs = [];
    function vtx(p, n, u, v) { pos.push(p[0], p[1], p[2]); nrm.push(n[0], n[1], n[2]); uvs.push(u, v); }
    function quad(a, b, c2, d, n, ua, ub, uc, ud, rev) {
      /* a,b,c2,d: [x,y,z] corners; ua..ud: [u,v] per corner.
         Winding is forced to agree with the declared normal n (DoubleSide shading flips normals on back faces,
         so a mismatched winding would light the wall from the wrong side). */
      if (!rev) {
        var e1x = b[0] - a[0], e1y = b[1] - a[1], e1z = b[2] - a[2];
        var e2x = c2[0] - a[0], e2y = c2[1] - a[1], e2z = c2[2] - a[2];
        var fx = e1y * e2z - e1z * e2y, fy = e1z * e2x - e1x * e2z, fz = e1x * e2y - e1y * e2x;
        if (fx * n[0] + fy * n[1] + fz * n[2] < 0) return quad(a, d, c2, b, n, ua, ud, uc, ub, true);
      }
      vtx(a, n, ua[0], ua[1]); vtx(b, n, ub[0], ub[1]); vtx(c2, n, uc[0], uc[1]);
      vtx(a, n, ua[0], ua[1]); vtx(c2, n, uc[0], uc[1]); vtx(d, n, ud[0], ud[1]);
    }
    function okAt(x, z) {
      var R2 = WALL_CLEAR * WALL_CLEAR;
      for (var s = 0; s < NP; s++) { var dx = x - PX[s], dz = z - PZ[s]; if (dx * dx + dz * dz < R2) return false; }
      return true;
    }
    function side(sgn, idx) { return [PX[idx] + RX[idx] * sgn * WALL_L, PZ[idx] + RZ[idx] * sgn * WALL_L]; }
    function pt(idx, sgn, off, y) { return [PX[idx] + RX[idx] * sgn * off, y, PZ[idx] + RZ[idx] * sgn * off]; }
    /* sample stride keeps the clearance test cheap on long maps (apply-time only, never per frame) */
    var STEP = NP > 2500 ? 6 : 3, samples = [];
    for (i = 0; i < NP; i += STEP) samples.push(i);
    if (samples[samples.length - 1] !== NP - 1) samples.push(NP - 1);

    [-1, 1].forEach(function (sgn) {
      var run = [];
      var flush = function () {
        for (var r = 0; r + 1 < run.length; r++) {
          var i0 = run[r], i1 = run[r + 1];
          var t0 = LY[i0] + WALL_ABOVE, t1 = LY[i1] + WALL_ABOVE;
          var nIn = [-sgn * RX[i0], 0, -sgn * RZ[i0]], nOut = [sgn * RX[i0], 0, sgn * RZ[i0]], nUp = [0, 1, 0];
          var u0 = SA[i0] / UV_SCALE, u1 = SA[i1] / UV_SCALE;
          var vb = FLOOR_Y / UV_SCALE, v0 = t0 / UV_SCALE, v1 = t1 / UV_SCALE;
          /* inner face (faces the course) */
          quad(pt(i0, sgn, WALL_L, FLOOR_Y), pt(i1, sgn, WALL_L, FLOOR_Y), pt(i1, sgn, WALL_L, t1), pt(i0, sgn, WALL_L, t0), nIn,
               [u0, vb], [u1, vb], [u1, v1], [u0, v0]);
          /* outer face */
          quad(pt(i0, sgn, WALL_L + WALL_T, FLOOR_Y), pt(i1, sgn, WALL_L + WALL_T, FLOOR_Y), pt(i1, sgn, WALL_L + WALL_T, t1), pt(i0, sgn, WALL_L + WALL_T, t0), nOut,
               [u0, vb], [u1, vb], [u1, v1], [u0, v0]);
          /* top cap */
          quad(pt(i0, sgn, WALL_L, t0), pt(i1, sgn, WALL_L, t1), pt(i1, sgn, WALL_L + WALL_T, t1), pt(i0, sgn, WALL_L + WALL_T, t0), nUp,
               [u0, 0], [u1, 0], [u1, WALL_T / UV_SCALE], [u0, WALL_T / UV_SCALE]);
        }
        run = [];
      };
      var prev = -1;
      for (var s = 0; s < samples.length; s++) {
        var idx = samples[s], ok = true;
        var w = side(sgn, idx);
        if (!okAt(w[0], w[1])) ok = false;
        if (ok && prev >= 0) {
          /* the straight segment between two accepted samples must also keep its distance */
          var mid = side(sgn, (prev + idx) >> 1);
          if (!okAt(mid[0], mid[1])) ok = false;
        }
        if (ok) {
          if (prev < 0) run = [idx]; else run.push(idx);
          prev = idx;
        } else {
          flush(); prev = -1;
        }
      }
      flush();
    });

    if (pos.length) {
      var wg = keep(new T.BufferGeometry());
      wg.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      wg.setAttribute('normal', new T.Float32BufferAttribute(nrm, 3));
      wg.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
      /* window tile: dark facade, sparse lit windows (magenta / cyan / amber) that also feed the emissive map */
      var wtex = null, wem = null;
      try {
        var wc = document.createElement('canvas'); wc.width = 256; wc.height = 256;
        var wcg = wc.getContext('2d');
        var ec = document.createElement('canvas'); ec.width = 256; ec.height = 256;
        var ecg = ec.getContext('2d');
        if (wcg && ecg) {
          wcg.fillStyle = '#17142b'; wcg.fillRect(0, 0, 256, 256);
          ecg.fillStyle = '#000'; ecg.fillRect(0, 0, 256, 256);
          var lit = ['rgba(255,79,216,1)', 'rgba(57,243,255,1)', 'rgba(255,179,71,1)'];
          for (var wy = 0; wy < 8; wy++) for (var wx = 0; wx < 8; wx++) {
            var cx0 = wx * 32 + 9, cy0 = wy * 32 + 10, h = (wx * 7 + wy * 13) % 11;
            wcg.fillStyle = '#0b0a18'; wcg.fillRect(cx0, cy0, 14, 16);
            if (h < 4) { var col = lit[h % 3]; wcg.fillStyle = col; wcg.globalAlpha = 0.55; wcg.fillRect(cx0, cy0, 14, 16); wcg.globalAlpha = 1; ecg.fillStyle = col; ecg.fillRect(cx0, cy0, 14, 16); }
          }
          wtex = keep(new T.CanvasTexture(wc)); wtex.colorSpace = T.SRGBColorSpace; wtex.wrapS = wtex.wrapT = T.RepeatWrapping; wtex.anisotropy = 4;
          wem = keep(new T.CanvasTexture(ec)); wem.colorSpace = T.SRGBColorSpace; wem.wrapS = wem.wrapT = T.RepeatWrapping; wem.anisotropy = 4;
        }
      } catch (e) { wtex = null; wem = null; }
      var wmat = keep(new T.MeshStandardMaterial({
        color: wtex ? 0xffffff : 0x17142b, map: wtex, emissive: wem ? 0xffffff : 0x000000, emissiveMap: wem, emissiveIntensity: wem ? 0.9 : 0,
        roughness: 0.55, metalness: 0.3, envMapIntensity: 0.5, side: T.DoubleSide
      }));
      add(new T.Mesh(wg, wmat));
    }

    return function () {
      objs.forEach(function (o) { try { if (o.parent) o.parent.remove(o); } catch (e) {} });
      disp.forEach(function (o) { try { o.dispose(); } catch (e) {} });
      objs.length = 0; disp.length = 0;
    };
  }
})();
