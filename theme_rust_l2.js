/* RUST - detail layer 2: mid-distance landmarks on the LEFT side of the course only. Wraps the base 'rust' theme
   (id 'rust') the same way theme_woodland_l1.js does, and returns a teardown that removes and disposes everything.
   Zone: each landmark sits 11000-13500 units to the left of its nearest course point (scan.side <= -6000), its
   footprint is <= 1250 before scale and <= 1500 after (scale 0.9-1.2), so its nearest edge stays >= 9500 from every
   course point. Bases sit 2600 below the nearest course point, tops are capped at 3600 above base (about nearY+1000),
   and landmarks are at least 3200 apart. Six archetypes: beached freighter, portal gantry crane, bucket-wheel
   excavator, wrecked radio dish, container ziggurat, derelict tower crane. Each archetype is one merged geometry drawn
   as one InstancedMesh, so 6 draw calls and 1 shared MeshBasicMaterial (vertex colours carry the fog haze). No shadows,
   no textures, no animation, no per-frame allocations, no Math.random. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'rust') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('rust l2', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  function build(ctx) {
    var path = ctx.path;
    if (!path || path.length < 8 || !ctx.add) return null;
    var T = ctx.THREE || window.THREE;
    var PI = Math.PI, REACH = 2500 + 1500 + 1500, MIN_SPACING = 3200;
    var MAT = new T.MeshBasicMaterial({ vertexColors: true, fog: false, side: T.DoubleSide });
    var GROUP = new T.Group();
    GROUP.userData.rustLayer = 2;
    var FOG = (ctx.fog && ctx.fog.color) ? ctx.fog.color.clone() : new T.Color(0xd1996b);
    var _c = new T.Color(), _m = new T.Matrix4(), _q = new T.Quaternion(), _e = new T.Euler(), _v = new T.Vector3(), _s = new T.Vector3();
    var geos = [], meshes = [];

    function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
    var rnd = prng(4202);

    /* nearest course point (d, i, y, side) and the lowest course y within reach (low, 1e30 if none) */
    function scan(x, z, reach) {
      var best = 1e30, bi = 0, low = 1e30, j, p, dx, dz, d;
      for (j = 0; j < path.length; j++) {
        p = path[j]; dx = x - p.p[0]; dz = z - p.p[2]; d = Math.sqrt(dx * dx + dz * dz);
        if (d < best) { best = d; bi = j; }
        if (d < reach && p.p[1] < low) low = p.p[1];
      }
      var np = path[bi], nr = np.r;
      return { d: best, i: bi, y: np.p[1], low: low, side: (x - np.p[0]) * nr[0] + (z - np.p[2]) * nr[2] };
    }

    /* scale a flat xyz array down (never up) so the radius and the top stay inside the limits */
    function fit(a, maxR, maxTop) {
      var r = 0, top = 0, j, x, y, z, d;
      for (j = 0; j < a.length; j += 3) {
        x = a[j]; y = a[j + 1]; z = a[j + 2]; d = Math.sqrt(x * x + z * z);
        if (d > r) r = d;
        if (y > top) top = y;
      }
      if (r <= maxR && top <= maxTop) return 1;
      var f = Math.min(r > 0 ? maxR / r : Infinity, top > 0 ? maxTop / top : Infinity);
      for (j = 0; j < a.length; j++) a[j] *= f;
      return f;
    }

    function Kit(haze, fade) { this.p = []; this.c = []; this.haze = haze; this.fade = fade; this.top = 0; }
    Kit.prototype.add = function (geo, hex, x, y, z, rx, ry, rz, sx, sy, sz) {
      var g = geo.index ? geo.toNonIndexed() : geo;
      _q.setFromEuler(_e.set(rx || 0, ry || 0, rz || 0));
      _m.compose(_v.set(x, y, z), _q, _s.set(sx || 1, sy || 1, sz || 1));
      g.applyMatrix4(_m);
      g.computeVertexNormals();
      var P = g.attributes.position, N = g.attributes.normal, k, sh, hz, t, py;
      _c.setHex(hex);
      for (k = 0; k < P.count; k++) {
        py = P.getY(k);
        sh = 0.7 + 0.3 * Math.max(0, N.getX(k) * -0.42 + N.getY(k) * 0.78 + N.getZ(k) * 0.46);
        hz = this.haze;
        if (this.fade) { t = Math.max(0, Math.min(1, py / 900)); t = t * t * (3 - 2 * t); hz = 1 - (1 - hz) * t; }
        this.p.push(P.getX(k), py, P.getZ(k));
        this.c.push(_c.r * sh * (1 - hz) + FOG.r * hz, _c.g * sh * (1 - hz) + FOG.g * hz, _c.b * sh * (1 - hz) + FOG.b * hz);
      }
      g.dispose(); if (g !== geo) geo.dispose();
      return this;
    };
    Kit.prototype.build = function () {
      fit(this.p, 1250, 3600);
      var top = -1e9, j;
      for (j = 1; j < this.p.length; j += 3) if (this.p[j] > top) top = this.p[j];
      this.top = top;
      var g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3));
      g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3));
      return g;
    };

    /* a thin square beam from A to B (world model space), used for struts and cables */
    function beam(kit, A, B, th, hex) {
      var dx = B[0] - A[0], dy = B[1] - A[1], dz = B[2] - A[2], L = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (L < 1) return;
      var g = new T.BoxGeometry(L, th, th);
      g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(1, 0, 0), new T.Vector3(dx / L, dy / L, dz / L)));
      kit.add(g, hex, (A[0] + B[0]) / 2, (A[1] + B[1]) / 2, (A[2] + B[2]) / 2);
    }

    /* earth mound so no archetype floats: -1500..350 */
    function mound(k) { k.add(new T.CylinderGeometry(900, 1250, 1850, 8), 0x6b4128, 0, -575, 0); }

    function freighter(k) {
      mound(k);
      var A = 0.3, p;
      /* hull-local (lx, ly) to model space, hull centre at (0, 900) and rotated by A */
      function W(lx, ly) { var c = Math.cos(A), s = Math.sin(A); return [lx * c - ly * s, 900 + lx * s + ly * c]; }
      k.add(new T.BoxGeometry(2200, 520, 440), 0x5a2f1c, 0, 900, 0, 0, 0, A);
      p = W(0, -160); k.add(new T.BoxGeometry(2210, 200, 450), 0x8b3a22, p[0], p[1], 0, 0, 0, A);
      p = W(-700, 470); k.add(new T.BoxGeometry(360, 420, 380), 0xc8b89a, p[0], p[1], 0, 0, 0, A);
      p = W(-700, 830); k.add(new T.CylinderGeometry(70, 70, 300, 8), 0x2c241f, p[0], p[1], 0, 0, 0, A);
      p = W(1280, 0); k.add(new T.ConeGeometry(260, 500, 4), 0x5a2f1c, p[0], p[1], 0, 0, 0, A - PI / 2);
      p = W(650, -710); k.add(new T.BoxGeometry(160, 900, 160), 0x4a2a1a, p[0], p[1], 0, 0, 0, A);
      p = W(950, -710); k.add(new T.BoxGeometry(160, 900, 160), 0x4a2a1a, p[0], p[1], 0, 0, 0, A);
    }

    function gantry(k) {
      mound(k);
      var L = [[1000, 260, 0.1], [1000, -260, 0.1], [-1000, 260, -0.1], [-1000, -260, -0.1]], j;
      for (j = 0; j < 4; j++) k.add(new T.BoxGeometry(110, 2600, 110), 0xb07a30, L[j][0], 1600, L[j][1], 0, 0, L[j][2]);
      k.add(new T.BoxGeometry(2300, 220, 260), 0x8b4a22, 0, 2700, 0);
      k.add(new T.BoxGeometry(300, 200, 300), 0x2c241f, 350, 2490, 0);
      k.add(new T.BoxGeometry(30, 1100, 30), 0x2c241f, 350, 1840, 0);
      k.add(new T.BoxGeometry(140, 160, 140), 0x2c241f, 350, 1210, 0);
    }

    function excavator(k) {
      mound(k);
      var c = Math.cos(0.45), s = Math.sin(0.45), tip = [1500 * c, 1060 + 1500 * s];
      var d = [-Math.cos(0.3), Math.sin(0.3)], cw = [1000 * d[0], 1060 + 1000 * d[1]];
      k.add(new T.BoxGeometry(1100, 260, 300), 0x2c241f, 0, 430, -360);
      k.add(new T.BoxGeometry(1100, 260, 300), 0x2c241f, 0, 430, 360);
      k.add(new T.BoxGeometry(900, 500, 600), 0x8b4a22, 0, 810, 0);
      k.add(new T.BoxGeometry(1500, 160, 160), 0xb07a30, 750 * c, 1060 + 750 * s, 0, 0, 0, 0.45);
      k.add(new T.TorusGeometry(380, 70, 6, 12), 0x4a2a1a, tip[0], tip[1], 0, 0, 0, 0.45);
      k.add(new T.CylinderGeometry(90, 90, 160, 8), 0x2c241f, tip[0], tip[1], 0, PI / 2, 0, 0);
      k.add(new T.BoxGeometry(1000, 140, 140), 0x8b4a22, 500 * d[0], 1060 + 500 * d[1], 0, 0, 0, -0.3);
      k.add(new T.BoxGeometry(300, 300, 300), 0x2c241f, cw[0], cw[1], 0, 0, 0, 0);
      k.add(new T.BoxGeometry(80, 1400, 80), 0x8b4a22, 0, 1760, -150);
      k.add(new T.BoxGeometry(80, 1400, 80), 0x8b4a22, 0, 1760, 150);
      beam(k, [0, 2460, 0], [tip[0], tip[1], 0], 30, 0x2c241f);
      beam(k, [0, 2460, 0], [cw[0], cw[1] + 150, 0], 30, 0x2c241f);
    }

    function dish(k) {
      mound(k);
      var cP = Math.cos(0.9), sP = Math.sin(0.9), a = 900 * cP, rr = 900 * sP, Y0 = 1750, i, phi, Q, E;
      k.add(new T.CylinderGeometry(220, 300, 1300, 8), 0x5f7078, 0, 950, 0);
      k.add(new T.BoxGeometry(500, 300, 300), 0x5f7078, 0, Y0, 0);
      /* sphere cap, rim centred on the yoke, rotated PI + 0.9 about x so the open face points up and tilts */
      var S = [0, Y0 + a * cP, a * sP];
      k.add(new T.SphereGeometry(900, 12, 6, 0, PI * 2, 0, 0.9), 0xc8b89a, S[0], S[1], S[2], PI + 0.9, 0, 0);
      /* focal point 700 in front of the rim centre, along the open face */
      var F = [0, Y0 + 700 * cP, 700 * sP];
      k.add(new T.BoxGeometry(120, 120, 120), 0x2c241f, F[0], F[1], F[2]);
      for (i = 0; i < 3; i++) {
        phi = i * 2 * PI / 3;
        Q = [rr * Math.cos(phi), Y0 + rr * Math.sin(phi) * sP, -rr * Math.sin(phi) * cP];
        if (i < 2) beam(k, Q, F, 40, 0x5f7078);
        else {
          /* the broken strut: shorter and hanging */
          E = [Q[0] + (F[0] - Q[0]) * 0.5, Q[1] + (F[1] - Q[1]) * 0.5 - 300, Q[2] + (F[2] - Q[2]) * 0.5];
          beam(k, Q, E, 40, 0x5f7078);
        }
      }
    }

    function ziggurat(k) {
      mound(k);
      var cols = [0x8b4a22, 0x5f7078, 0xb07a30, 0x4a2a1a, 0x8b3a22];
      var rows = [
        { y: 300, xs: [-780, -260, 260, 780], zs: [-220, 0, 220] },
        { y: 520, xs: [-780, -260, 260, 780], zs: [-110, 110] },
        { y: 740, xs: [-520, 0, 520], zs: [-110, 110] },
        { y: 960, xs: [-260, 260], zs: [0] },
        { y: 1180, xs: [0], zs: [0] }
      ];
      var n = 0, r, xi, zi;
      for (r = 0; r < rows.length; r++) {
        for (xi = 0; xi < rows[r].xs.length; xi++) {
          for (zi = 0; zi < rows[r].zs.length; zi++, n++) {
            var col = cols[n % cols.length], y = rows[r].y + 110;
            if (r === 4) k.add(new T.BoxGeometry(520, 220, 200), col, 150, y + 30, 60, 0, 0, 0.5);
            else k.add(new T.BoxGeometry(520, 220, 200), col, rows[r].xs[xi], y, rows[r].zs[zi], 0, (n === 7 || n === 19) ? 0.2 : 0, 0);
          }
        }
      }
    }

    function tower(k) {
      mound(k);
      k.add(new T.BoxGeometry(140, 3200, 140), 0xb07a30, 0, 1900, 0);
      k.add(new T.BoxGeometry(1500, 120, 120), 0x8b4a22, 400, 3350, 0);
      k.add(new T.BoxGeometry(700, 120, 120), 0x8b4a22, -420, 3350, 0);
      k.add(new T.BoxGeometry(260, 300, 260), 0x2c241f, -770, 3140, 0);
      k.add(new T.BoxGeometry(220, 200, 200), 0x5f7078, 30, 3420, 0);
      beam(k, [0, 3580, 0], [1150, 3350, 0], 40, 0xb07a30);
      beam(k, [0, 3580, 0], [-770, 3350, 0], 40, 0xb07a30);
      k.add(new T.BoxGeometry(30, 1500, 30), 0x2c241f, 900, 2540, 0);
      k.add(new T.BoxGeometry(120, 120, 120), 0x2c241f, 900, 1730, 0);
    }

    function inst(geo, arr, mesh) {
      if (!arr.length) { geo.dispose(); return; }
      var m = new T.InstancedMesh(geo, MAT, arr.length), k, a;
      for (k = 0; k < arr.length; k++) {
        a = arr[k];
        _q.setFromEuler(_e.set(0, a.yaw, 0));
        _m.compose(_v.set(a.x, a.y, a.z), _q, _s.set(a.s, a.s, a.s));
        m.setMatrixAt(k, _m);
      }
      m.instanceMatrix.needsUpdate = true;
      m.frustumCulled = false; m.castShadow = false; m.receiveShadow = false; m.matrixAutoUpdate = false;
      m.updateMatrix();
      GROUP.add(m);
      geos.push(geo); meshes.push(m);
    }

    var ARCH = [freighter, gantry, excavator, dish, ziggurat, tower];
    var archs = [], a, kit;
    for (a = 0; a < ARCH.length; a++) {
      kit = new Kit(0.5, true);
      ARCH[a](kit);
      archs.push({ geo: kit.build(), top: kit.top, arr: [] });
    }

    /* shuffled repeating archetype order, so all six appear evenly */
    var order = [0, 1, 2, 3, 4, 5], j, t, q;
    for (j = 5; j > 0; j--) { q = Math.floor(rnd() * (j + 1)); t = order[j]; order[j] = order[q]; order[q] = t; }

    var spots = [], count = 0, slot, yaw, sc, li, placed, lat, pt, x, z, sx, arch, oy, ok, s2, dx, dz;
    var LATS = [11600, 12500, 13300];
    for (slot = 6; slot < path.length; slot += 14) {
      yaw = rnd() * 2 * PI;
      sc = 0.9 + rnd() * 0.3;
      placed = false;
      for (li = 0; li < LATS.length && !placed; li++) {
        lat = LATS[li];
        pt = path[slot];
        x = pt.p[0] - pt.r[0] * lat + pt.f[0] * (rnd() - 0.5) * 900;
        z = pt.p[2] - pt.r[2] * lat + pt.f[2] * (rnd() - 0.5) * 900;
        s2 = scan(x, z, REACH);
        /* left side only, and the nearest course point is 11000-13500 away */
        if (s2.side > -6000 || s2.d < 11000 || s2.d > 13500) continue;
        arch = archs[order[count % 6]];
        oy = s2.y - 2600;
        /* tops stay under the lowest course point in reach, minus 700 */
        if (s2.low < 1e29 && oy + arch.top * sc > s2.low - 700) continue;
        ok = true;
        for (j = 0; j < spots.length; j++) {
          dx = x - spots[j].x; dz = z - spots[j].z;
          if (dx * dx + dz * dz < MIN_SPACING * MIN_SPACING) { ok = false; break; }
        }
        if (!ok) continue;
        spots.push({ x: x, z: z });
        arch.arr.push({ x: x, y: oy, z: z, yaw: yaw, s: sc });
        count++;
        placed = true;
      }
    }

    for (a = 0; a < archs.length; a++) inst(archs[a].geo, archs[a].arr);
    ctx.add(GROUP);

    return function () {
      try { if (GROUP.parent) GROUP.parent.remove(GROUP); } catch (e) {}
      var m;
      for (m = 0; m < meshes.length; m++) { try { meshes[m].dispose(); } catch (e) {} }
      for (m = 0; m < geos.length; m++) { try { geos[m].dispose(); } catch (e) {} }
      try { MAT.dispose(); } catch (e) {}
      meshes.length = 0; geos.length = 0; spots.length = 0;
    };
  }
})();
