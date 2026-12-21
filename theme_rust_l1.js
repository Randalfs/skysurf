/* RUST - detail layer 1: FAR SKYLINE.
   Wraps the base 'rust' theme (theme_rust.js) and adds a dead industrial city silhouette plus a low ridge line on
   both sides of the course. Zone: every object centre sits 16500-18500 units sideways from the nearest course point
   (end caps included), so nothing sits near the flight space or between the camera and the track.
   Archetypes (one InstancedMesh each, rust palette): tower blocks A, tower blocks B, smokestack battery, cooling
   tower pair, mast, slag heap, gasometer, blast furnace. Ridge: one plain Mesh for both sides.
   Beacons: one InstancedMesh of warning lights on masts, towers and the smokestack battery, blinking through one
   animation callback with no per-frame allocations.
   Draw calls: 8 archetypes + ridge + beacons = at most 10 (budget 12). Materials: MAT and beaconMat (2).
   Heights are relative to the nearest course point (nearY): instance origin y = nearY - 2600, model tops capped at
   4600 model units. No shadows, no textures, no external assets. Layout uses prng(4101). Teardown removes the group
   and disposes every geometry, both materials and every instanced mesh. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'rust') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('rust l1', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var PI = Math.PI;
  var TOWER_COLS = [0x4a2a1a, 0x5a3a28, 0x3a2a22];
  var TOWER_COLS2 = [0x5a3a28, 0x4a2a1a, 0x3a2a22];
  /* archetype indices: 0 tower A, 1 tower B, 2 smokestack battery, 3 cooling pair, 4 mast, 5 slag heap, 6 gasometer, 7 blast furnace */
  var WEIGHTS = [2, 2, 2, 1, 1, 3, 1, 1], WSUM = 13;

  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  /* uniform shrink so that the largest radius is <= maxR and the largest y is <= maxTop; returns the factor used */
  function fit(a, maxR, maxTop) {
    var r = 0, top = -1e30, f = 1, rr, k;
    for (k = 0; k < a.length; k += 3) {
      rr = Math.sqrt(a[k] * a[k] + a[k + 2] * a[k + 2]);
      if (rr > r) r = rr;
      if (a[k + 1] > top) top = a[k + 1];
    }
    if (r > maxR) f = Math.min(f, maxR / r);
    if (top > maxTop) f = Math.min(f, maxTop / top);
    if (f < 1) for (k = 0; k < a.length; k++) a[k] *= f;
    return f;
  }

  function build(ctx) {
    if (!ctx.path || ctx.path.length < 8 || !ctx.add) return null;
    var T = ctx.THREE || window.THREE;
    var PATH = ctx.path, PL = PATH.length;
    var FOG = (ctx.fog && ctx.fog.color) ? ctx.fog.color.clone() : new T.Color(0xd1996b);
    var _c = new T.Color(), _m = new T.Matrix4(), _q = new T.Quaternion(), _e = new T.Euler(), _v = new T.Vector3(), _s = new T.Vector3();
    var rnd = prng(4101);
    var dead = false;
    var MAT = new T.MeshBasicMaterial({ vertexColors: true, fog: false, side: T.DoubleSide });
    var beaconMat = new T.MeshBasicMaterial({ color: 0xff4a22, fog: false });
    var ON = new T.Color(0xff4a22), OFF = new T.Color(0x5a2416);
    var GROUP = new T.Group();
    GROUP.userData.rustLayer = 1;
    var geos = [], meshes = [];

    /* nearest course point and the lowest course point within reach (reach 0 skips the low search) */
    function scan(x, z, reach) {
      var best = 1e30, bi = 0, low = 1e30, rr = reach * reach, k, p, dx, dz, d, q;
      for (k = 0; k < PL; k++) {
        p = PATH[k].p; dx = x - p[0]; dz = z - p[2]; d = dx * dx + dz * dz;
        if (d < best) { best = d; bi = k; }
        if (reach > 0 && d < rr && p[1] < low) low = p[1];
      }
      q = PATH[bi];
      return { d: Math.sqrt(best), i: bi, y: q.p[1], low: low, side: (x - q.p[0]) * q.r[0] + (z - q.p[2]) * q.r[2] };
    }

    function Kit(haze, fade) { this.p = []; this.c = []; this.haze = haze; this.fade = fade; this.f = 1; this.top = 0; }
    Kit.prototype.add = function (geo, hex, x, y, z, rx, ry, rz, sx, sy, sz) {
      var g = geo.index ? geo.toNonIndexed() : geo, P, N, k, py, sh, hz, t;
      _q.setFromEuler(_e.set(rx || 0, ry || 0, rz || 0));
      _m.compose(_v.set(x, y, z), _q, _s.set(sx || 1, sy || 1, sz || 1));
      g.applyMatrix4(_m);
      g.computeVertexNormals();
      P = g.attributes.position; N = g.attributes.normal;
      _c.setHex(hex);
      for (k = 0; k < P.count; k++) {
        py = P.getY(k);
        sh = 0.7 + 0.3 * Math.max(0, N.getX(k) * -0.42 + N.getY(k) * 0.78 + N.getZ(k) * 0.46);
        hz = this.haze;
        if (this.fade) { t = Math.max(0, Math.min(1, py / 900)); t = t * t * (3 - 2 * t); hz = 1 - (1 - hz) * t; }
        this.p.push(P.getX(k), py, P.getZ(k));
        this.c.push(_c.r * sh * (1 - hz) + FOG.r * hz, _c.g * sh * (1 - hz) + FOG.g * hz, _c.b * sh * (1 - hz) + FOG.b * hz);
      }
      g.dispose();
      if (g !== geo) geo.dispose();
      return this;
    };
    Kit.prototype.build = function () {
      var f = fit(this.p, 1150, 4600), k, top = -1e30, g;
      this.f = f;
      for (k = 1; k < this.p.length; k += 3) if (this.p[k] > top) top = this.p[k];
      this.top = top;
      g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3));
      g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3));
      return g;
    };

    /* one archetype: model geometry, its top (after fit) and the optional beacon point (model space, after fit) */
    function archetype(a) {
      var k = new Kit(0.72, true), bc = null, j, n, b, h, cy, col, xs, hs, pts, lg, m, aa, TA, TB;
      if (a === 0) {
        TA = [[-420, -260, 420, 380, 1800], [180, -430, 360, 440, 2600], [420, 140, 500, 340, 3300], [-160, 300, 320, 420, 3900], [40, 20, 460, 500, 4400]];
        for (j = 0; j < TA.length; j++) {
          b = TA[j]; h = b[4]; cy = (h - 1500) / 2; col = TOWER_COLS[j % 3];
          k.add(new T.BoxGeometry(b[2], h + 1500, b[3]), col, b[0], cy, b[1]);
          k.add(new T.BoxGeometry(b[2] * 0.6, 300, b[3] * 0.6), col, b[0] + 80, h + 150, b[1]);
        }
        bc = [[120, 4700, 20]];
      } else if (a === 1) {
        TB = [[-420, -140, 360, 340, 1400, 0], [-120, 300, 300, 420, 2100, 0], [180, -320, 420, 300, 2800, 0], [400, 160, 340, 380, 4200, 1], [-260, 380, 320, 320, 3100, 0], [120, 40, 280, 300, 1900, 0]];
        for (j = 0; j < TB.length; j++) {
          b = TB[j]; h = b[4]; cy = (h - 1500) / 2; col = TOWER_COLS2[j % 3];
          k.add(new T.BoxGeometry(b[2], h + 1500, b[3]), col, b[0], cy, b[1], 0, 0, b[5] ? 0.07 : 0);
        }
        bc = [[400, 4200, 160]];
      } else if (a === 2) {
        k.add(new T.BoxGeometry(1700, 2200, 600), 0x5a3a28, 0, -400, 0);
        xs = [-570, -190, 190, 570]; hs = [3200, 4500, 3800, 4200];
        for (j = 0; j < 4; j++) {
          k.add(new T.CylinderGeometry(70, 120, hs[j], 8), 0x4a2a1a, xs[j], 600 + hs[j] / 2, 0);
          k.add(new T.CylinderGeometry(80, 80, 300, 8), 0x8b4a22, xs[j], 600 + hs[j] - 150, 0);
        }
        bc = [[-190, 5100, 0]];
      } else if (a === 3) {
        pts = [[520, -1500], [520, 0], [430, 700], [330, 1500], [310, 1900], [350, 2600]].map(function (q) { return new T.Vector2(q[0], q[1]); });
        k.add(new T.LatheGeometry(pts, 14), 0x7a4a2c, -560, 0, 0);
        k.add(new T.LatheGeometry(pts, 14), 0x7a4a2c, 560, 0, 0);
        k.add(new T.BoxGeometry(500, 350, 400), 0x6b4128, 0, 175, 0);
      } else if (a === 4) {
        for (j = -1; j <= 1; j += 2) for (m = -1; m <= 1; m += 2) {
          /* legs lean inward so they meet near the top */
          k.add(new T.BoxGeometry(90, 4600, 90), 0x3a2a22, j * 260, 2300, m * 260, -m * 0.055, 0, j * 0.055);
        }
        for (j = 0; j < 3; j++) k.add(new T.BoxGeometry(900, 60, 60), 0x3a2a22, 0, 3300 + 500 * j, 0, 0, (j % 2) * PI / 2, 0);
        k.add(new T.BoxGeometry(700, 1500, 700), 0x3a2a22, 0, -750, 0);
        bc = [[0, 4600, 0]];
      } else if (a === 5) {
        k.add(new T.CylinderGeometry(330, 1150, 1700, 7), 0x6b4128, 0, 550, 0);
        k.add(new T.CylinderGeometry(200, 650, 1100, 6), 0x7a4a2c, 500, 250, 250);
        k.add(new T.CylinderGeometry(1150, 1150, 1200, 12), 0x6b4128, 0, -900, 0);
      } else if (a === 6) {
        k.add(new T.CylinderGeometry(700, 700, 2800, 12), 0x5a3a28, 0, -100, 0);
        for (j = 0; j < 8; j++) {
          aa = j / 8 * 2 * PI;
          k.add(new T.BoxGeometry(60, 1900, 60), 0x3a2a22, Math.cos(aa) * 740, 950, Math.sin(aa) * 740);
        }
        k.add(new T.CylinderGeometry(760, 760, 60, 12), 0x4a2a1a, 0, 1900, 0);
      } else {
        k.add(new T.BoxGeometry(900, 2900, 900), 0x4a2a1a, 0, -50, 0);
        k.add(new T.CylinderGeometry(220, 300, 2600, 8), 0x5a3a28, 0, 2700, 0);
        /* skip hoist leaning over the furnace, footing reaches the ground on its outer side */
        k.add(new T.BoxGeometry(120, 3000, 160), 0x3a2a22, -380, 600, 0, 0, 0, -0.5);
        for (j = -350; j <= 350; j += 700) {
          k.add(new T.CylinderGeometry(200, 200, 1700, 8), 0x8b4a22, -800, 850, j);
          k.add(new T.SphereGeometry(200, 8, 6), 0x8b4a22, -800, 1700, j);
        }
      }
      n = k.build();
      if (bc) for (j = 0; j < bc.length; j++) { bc[j][0] *= k.f; bc[j][1] *= k.f; bc[j][2] *= k.f; }
      return { geo: n, top: k.top, beacon: bc ? bc[0] : null };
    }

    /* one InstancedMesh per archetype (arr entries: x, y, z, yaw, s) */
    function inst(geo, arr) {
      if (!arr.length) { geo.dispose(); return null; }
      var im = new T.InstancedMesh(geo, MAT, arr.length), j, o;
      for (j = 0; j < arr.length; j++) {
        o = arr[j];
        _q.setFromEuler(_e.set(0, o.yaw, 0));
        _m.compose(_v.set(o.x, o.y, o.z), _q, _s.set(o.s, o.s, o.s));
        im.setMatrixAt(j, _m);
      }
      im.instanceMatrix.needsUpdate = true;
      im.frustumCulled = false;
      im.castShadow = false; im.receiveShadow = false;
      im.matrixAutoUpdate = false;
      GROUP.add(im);
      meshes.push(im); geos.push(geo);
      return im;
    }

    var ARCH = [], a;
    for (a = 0; a < 8; a++) ARCH.push(archetype(a));

    var PLC = [[], [], [], [], [], [], [], []], BEAC = [];
    function pick() {
      var u = rnd() * WSUM, j;
      for (j = 0; j < 8; j++) { u -= WEIGHTS[j]; if (u < 0) return j; }
      return 7;
    }
    /* accept a candidate centre if it sits in the band, then give it an archetype and check the reach guard */
    function trySpot(x, z) {
      var s0 = scan(x, z, 0), arch, idx, yaw, s, oy, g, c, sn, bcn;
      if (s0.d < 16500 || s0.d > 18500) return;
      idx = pick();
      arch = ARCH[idx];
      yaw = rnd() * 2 * PI;
      s = 0.85 + rnd() * 0.35;
      oy = s0.y - 2600;
      g = scan(x, z, 2500 + 1400 + 1500);
      if (g.low < 1e29 && oy + arch.top * s > g.low - 700) return;
      PLC[idx].push({ x: x, y: oy, z: z, yaw: yaw, s: s });
      if (arch.beacon) {
        bcn = arch.beacon; c = Math.cos(yaw); sn = Math.sin(yaw);
        BEAC.push([x + (c * bcn[0] + sn * bcn[2]) * s, oy + bcn[1] * s + 80, z + (-sn * bcn[0] + c * bcn[2]) * s]);
      }
    }

    /* placement along the course, both sides */
    var k2, side, P0, R, F, lat, x, z, e, fs, aa2, dx, dz, ends;
    for (k2 = 0; k2 < PL; k2 += 12) {
      P0 = PATH[k2].p; R = PATH[k2].r; F = PATH[k2].f;
      for (side = -1; side <= 1; side += 2) {
        lat = 16700 + rnd() * 1600;
        x = P0[0] + R[0] * side * lat + F[0] * (rnd() - 0.5) * 1200;
        z = P0[2] + R[2] * side * lat + F[2] * (rnd() - 0.5) * 1200;
        trySpot(x, z);
      }
    }
    /* end caps: a fan of 11 spots from -80 to +80 degrees around the course direction */
    ends = [[0, -1], [PL - 1, 1]];
    for (e = 0; e < 2; e++) {
      P0 = PATH[ends[e][0]].p; R = PATH[ends[e][0]].r; F = PATH[ends[e][0]].f; fs = ends[e][1];
      for (k2 = 0; k2 <= 10; k2++) {
        aa2 = (-80 + k2 * 16) * PI / 180;
        dx = fs * F[0] * Math.cos(aa2) + R[0] * Math.sin(aa2);
        dz = fs * F[2] * Math.cos(aa2) + R[2] * Math.sin(aa2);
        trySpot(P0[0] + dx * 17500, P0[2] + dz * 17500);
      }
    }

    for (a = 0; a < 8; a++) inst(ARCH[a].geo, PLC[a]);

    /* beacons: one instanced mesh, blinking through one callback */
    if (BEAC.length) {
      var bg = new T.BoxGeometry(110, 110, 110), bim = new T.InstancedMesh(bg, beaconMat, BEAC.length), j2;
      for (j2 = 0; j2 < BEAC.length; j2++) {
        _q.identity();
        _m.compose(_v.set(BEAC[j2][0], BEAC[j2][1], BEAC[j2][2]), _q, _s.set(1, 1, 1));
        bim.setMatrixAt(j2, _m);
      }
      bim.instanceMatrix.needsUpdate = true;
      bim.frustumCulled = false;
      bim.castShadow = false; bim.receiveShadow = false;
      bim.matrixAutoUpdate = false;
      GROUP.add(bim);
      meshes.push(bim); geos.push(bg);
      if (ctx.addAnimated) {
        ctx.addAnimated(function (t) {
          if (dead) return;
          beaconMat.color.copy(Math.sin(t * 2.2) > 0.2 ? ON : OFF);
        });
      }
    }

    /* far ridge line, both sides: one plain mesh built straight into arrays */
    var rp = [], rc = [], FC = [FOG.r, FOG.g, FOG.b];
    var RC0 = new T.Color(0x7a4a2c);
    var OC = [RC0.r * 0.14 + FOG.r * 0.86, RC0.g * 0.14 + FOG.g * 0.86, RC0.b * 0.14 + FOG.b * 0.86];
    function pv(v, col) { rp.push(v[0], v[1], v[2]); rc.push(col[0], col[1], col[2]); }
    var inn, out, okk, q, rr, ix, iz, ox, oz, oyr, j3, ii;
    for (side = -1; side <= 1; side += 2) {
      inn = []; out = []; okk = [];
      for (ii = 0; ii < PL; ii += 6) {
        q = PATH[ii].p; rr = PATH[ii].r;
        ix = q[0] + rr[0] * side * 19300; iz = q[2] + rr[2] * side * 19300;
        ox = q[0] + rr[0] * side * 19900; oz = q[2] + rr[2] * side * 19900;
        oyr = q[1] + 400 + 2000 * (0.5 + 0.5 * Math.sin(ii * 0.21 + side) * Math.sin(ii * 0.057 + 2));
        inn.push([ix, q[1] - 3000, iz]);
        out.push([ox, oyr, oz]);
        okk.push(scan(ix, iz, 0).d >= 17500 && scan(ox, oz, 0).d >= 17500);
      }
      for (j3 = 0; j3 + 1 < inn.length; j3++) {
        if (!okk[j3] || !okk[j3 + 1]) continue;
        pv(inn[j3], FC); pv(out[j3], OC); pv(inn[j3 + 1], FC);
        pv(out[j3], OC); pv(out[j3 + 1], OC); pv(inn[j3 + 1], FC);
      }
    }
    if (rp.length) {
      var rg = new T.BufferGeometry();
      rg.setAttribute('position', new T.Float32BufferAttribute(rp, 3));
      rg.setAttribute('color', new T.Float32BufferAttribute(rc, 3));
      var rmesh = new T.Mesh(rg, MAT);
      rmesh.frustumCulled = false;
      rmesh.castShadow = false; rmesh.receiveShadow = false;
      GROUP.add(rmesh);
      geos.push(rg);
    }

    ctx.add(GROUP);

    return function () {
      dead = true;
      try { if (GROUP.parent) GROUP.parent.remove(GROUP); } catch (e) {}
      var q2;
      for (q2 = 0; q2 < meshes.length; q2++) { try { if (meshes[q2].dispose) meshes[q2].dispose(); } catch (e) {} }
      for (q2 = 0; q2 < geos.length; q2++) { try { geos[q2].dispose(); } catch (e) {} }
      try { MAT.dispose(); } catch (e) {}
      try { beaconMat.dispose(); } catch (e) {}
      meshes.length = 0; geos.length = 0;
      rp.length = 0; rc.length = 0;
    };
  }
})();
