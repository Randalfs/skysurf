/* RUST - arena layer: frames the whole course for any map. Wraps the last 'rust' apply (id 'rust').
   Adds (all computed from ctx.path on every apply, nothing per frame, userData.arena = 1):
   - FLOOR: one rusted-plate ground plane under the entire track at (lowest path y - 2500), sized to the path's
     XZ bounding box + 40000 margin, with a 256px canvas plate texture (matte, fog-friendly, repeating).
   - HORIZON: a ring of distant rust-brown ridges around the course. The ring centre is the bounding-box centre
     and its inner radius is half the bbox diagonal + 20000, so no ridge is closer than 20000 to ANY path point.
     Built as one merged indexed mesh, normals set by hand (no per-frame work).
   - No walls and no ceiling: rust is an open sky world. Total: 2 draw calls added. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'rust') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('rust arena', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var FLOOR_DROP = 2500;   /* floor sits this far below the lowest path point */
  var FLOOR_MARGIN = 40000;
  var RIDGE_CLEAR = 20000; /* minimum distance from any path point to the ridge ring */
  var RIDGE_SEG = 96;      /* number of ridge segments around the ring */
  var RIDGE_DEPTH = 9000;  /* the peak line sits this far outside the inner ring (band width) */

  function build(ctx) {
    var T = ctx.THREE || window.THREE, path = ctx.path || [], NP = path.length;
    if (!T || NP < 2 || !ctx.add) return null;
    var i;
    var minX = 1e30, maxX = -1e30, minY = 1e30, minZ = 1e30, maxZ = -1e30;
    for (i = 0; i < NP; i++) {
      var p = path[i].p;
      if (p[0] < minX) minX = p[0]; if (p[0] > maxX) maxX = p[0];
      if (p[2] < minZ) minZ = p[2]; if (p[2] > maxZ) maxZ = p[2];
      if (p[1] < minY) minY = p[1];
    }
    var FLOOR_Y = minY - FLOOR_DROP;
    var cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2;
    var FW = (maxX - minX) + FLOOR_MARGIN, FD = (maxZ - minZ) + FLOOR_MARGIN;
    var objs = [], disp = [];
    function keep(o) { disp.push(o); return o; }
    function add(o) { o.userData.arena = 1; o.frustumCulled = false; objs.push(o); ctx.add(o); return o; }

    /* ---------- floor: rusted plate ground under the whole course ---------- */
    var tex = null;
    try {
      var c = document.createElement('canvas'); c.width = 256; c.height = 256;
      var g = c.getContext('2d');
      if (g) {
        g.fillStyle = '#6b4128'; g.fillRect(0, 0, 256, 256);
        var s, x, y, n = 0;
        for (s = 0; s < 260; s++) {
          n = (s * 9301 + 49297) % 233280;
          x = (n % 256); y = ((n * 7) % 256);
          g.fillStyle = (s & 1) ? 'rgba(90,50,28,0.35)' : 'rgba(140,84,46,0.3)';
          g.fillRect(x, y, 6 + (s % 14), 2 + (s % 5));
        }
        g.strokeStyle = '#3a2216'; g.lineWidth = 4;
        g.strokeRect(0, 0, 256, 256);
        g.beginPath(); g.moveTo(128, 0); g.lineTo(128, 256); g.moveTo(0, 128); g.lineTo(256, 128); g.stroke();
        tex = keep(new T.CanvasTexture(c));
        tex.colorSpace = T.SRGBColorSpace; tex.wrapS = tex.wrapT = T.RepeatWrapping;
        tex.repeat.set(FW / 2400, FD / 2400); tex.anisotropy = 4;
      }
    } catch (e) { tex = null; }
    var fmat = keep(new T.MeshStandardMaterial({ color: tex ? 0xffffff : 0x6b4128, map: tex, roughness: 0.9, metalness: 0.05, envMapIntensity: 0.3 }));
    var fgeo = keep(new T.PlaneGeometry(FW, FD));
    fgeo.rotateX(-Math.PI / 2);
    var floor = new T.Mesh(fgeo, fmat);
    floor.position.set(cx, FLOOR_Y, cz);
    add(floor);

    /* ---------- horizon: distant ridge ring, one merged mesh ---------- */
    var halfDiag = Math.hypot(maxX - minX, maxZ - minZ) / 2;
    var R = halfDiag + RIDGE_CLEAR;   /* inner (base) radius: the closest any ridge gets to the course */
    var Ro = R + RIDGE_DEPTH;         /* outer (peak) radius */
    var S = RIDGE_SEG, k, a0, a1;
    var pos = new Float32Array(S * 2 * 3), nrm = new Float32Array(S * 2 * 3);
    var idx = new Uint32Array(S * 6);
    var hgt = [];
    for (k = 0; k < S; k++) {
      var nz = 0.5 + 0.25 * Math.sin(k * 1.7) + 0.15 * Math.sin(k * 4.3 + 2.0) + 0.1 * Math.sin(k * 9.1 + 0.6);
      hgt[k] = 3000 + 11000 * Math.pow(Math.max(0, nz), 1.6);
    }
    for (k = 0; k < S; k++) {
      a0 = (k / S) * Math.PI * 2;
      var cs = Math.cos(a0), sn = Math.sin(a0);
      var ix = (k * 2) * 3, iy = (k * 2 + 1) * 3;
      /* bottom (inner ring, on the floor; never closer than R to the course) */
      pos[ix] = cx + cs * R; pos[ix + 1] = FLOOR_Y; pos[ix + 2] = cz + sn * R;
      /* top (outer ring, raised): slope rises away from the course so the inward face is the visible one */
      pos[iy] = cx + cs * Ro; pos[iy + 1] = FLOOR_Y + hgt[k]; pos[iy + 2] = cz + sn * Ro;
      /* normals: facing the course (inward) and tilted up for the peaks */
      nrm[ix] = -cs * 0.5; nrm[ix + 1] = 0.5; nrm[ix + 2] = -sn * 0.5;
      nrm[iy] = -cs * 0.6; nrm[iy + 1] = 0.8; nrm[iy + 2] = -sn * 0.6;
    }
    for (k = 0; k < S; k++) {
      var kn = (k + 1) % S;
      var bk = k * 2, tk = k * 2 + 1, bn = kn * 2, tn = kn * 2 + 1;
      var t = k * 6;
      idx[t] = bk; idx[t + 1] = bn; idx[t + 2] = tn;
      idx[t + 3] = bk; idx[t + 4] = tn; idx[t + 5] = tk;
    }
    var hg = keep(new T.BufferGeometry());
    hg.setAttribute('position', new T.BufferAttribute(pos, 3));
    hg.setAttribute('normal', new T.BufferAttribute(nrm, 3));
    hg.setIndex(new T.BufferAttribute(idx, 1));
    var hmat = keep(new T.MeshStandardMaterial({ color: 0x7a4a2c, roughness: 0.95, metalness: 0.05, envMapIntensity: 0.25, side: T.DoubleSide, flatShading: true }));
    add(new T.Mesh(hg, hmat));

    return function () {
      objs.forEach(function (o) { try { if (o.parent) o.parent.remove(o); } catch (e) {} });
      disp.forEach(function (o) { try { o.dispose(); } catch (e) {} });
      objs.length = 0; disp.length = 0;
    };
  }
})();
