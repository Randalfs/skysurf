/* RUST - detail layer 4: SKY FEATURES only. Wraps the base 'rust' theme (theme_rust.js) and adds, high above the
   course and far to the sides: derelict airships (zeppelin hulk, barrage-balloon cluster, rotor scrap platform),
   long smog cloud bars (including a row beyond each end of the course) and circling carrion-bird flocks.
   Zone: altitude nearY+3600 .. nearY+8000 (nearY = Y of the nearest course point, so the course's descent is
   handled per object); craft and flocks sit 11500-13800 units sideways, smog bars 15700-18300 (or on a half circle
   of radius 17000 past each end). Every centre clears every course point by 9500+ units horizontally, and nothing
   of this layer is placed where another course point lies within reach.
   Draw calls: 3 craft InstancedMeshes + 1 smog-bar InstancedMesh + up to 10 flock InstancedMeshes = at most 14,
   one shared MeshBasicMaterial (vertex colours, haze baked in, fog off). No textures, no shadows, no transparency,
   no per-frame allocations (one addAnimated callback that spins the flock pivots). Teardown removes the group and
   disposes every geometry, instanced mesh and the material. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'rust') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('rust l4', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  function build(ctx) {
    var T = ctx.THREE || window.THREE, path = ctx.path, NP, PI = Math.PI, rnd, i, j, k, a;
    if (!T || !path || path.length < 8 || !ctx.add) return null;
    NP = path.length;
    rnd = prng(4404);

    var FOG = (ctx.fog && ctx.fog.color) ? ctx.fog.color.clone() : new T.Color(0xd1996b);
    var _c = new T.Color(), _m = new T.Matrix4(), _q = new T.Quaternion(), _e = new T.Euler(), _v = new T.Vector3(), _s = new T.Vector3();
    var MAT = new T.MeshBasicMaterial({ vertexColors: true, fog: false, side: T.DoubleSide });
    var GROUP = new T.Group();
    GROUP.userData.rustLayer = 4;
    var geos = [], ims = [], pivots = [], spots = [], dead = false;

    /* yaw that makes a model whose long axis is x run parallel to the course at path point i */
    function pathYaw(i) { var f = path[i].f; return Math.atan2(-f[2], f[0]); }

    /* nearest course point and lowest course point within reach (1e30 if none) */
    function scan(x, z, reach) {
      var best = 1e30, bi = 0, low = 1e30, j, q, dx, dz, d, r;
      for (j = 0; j < NP; j++) {
        q = path[j].p; dx = x - q[0]; dz = z - q[2]; d = Math.sqrt(dx * dx + dz * dz);
        if (d < reach && q[1] < low) low = q[1];
        if (d < best) { best = d; bi = j; }
      }
      r = path[bi].r;
      return { d: best, i: bi, y: path[bi].p[1], low: low, side: (x - path[bi].p[0]) * r[0] + (z - path[bi].p[2]) * r[2] };
    }

    /* own-overlap check: skip spots closer than rad1 + rad2 + 800 to an accepted one */
    function clearOf(x, z, rad) {
      for (var s = 0; s < spots.length; s++) {
        var dx = x - spots[s].x, dz = z - spots[s].z;
        if (Math.sqrt(dx * dx + dz * dz) < rad + spots[s].rad + 800) return false;
      }
      return true;
    }

    /* zone rules: distance band, >= 11500 sideways, half-extent margin of 9500, and no course point within reach */
    function zoneOK(sc, dMin, dMax, half) {
      return sc.d >= dMin && sc.d <= dMax && sc.d >= 11500 && sc.d - half >= 9500 && sc.low >= 1e29;
    }

    function Kit(haze) { this.p = []; this.c = []; this.haze = haze; }
    Kit.prototype.add = function (geo, hex, x, y, z, rx, ry, rz, sx, sy, sz) {
      var g = geo.index ? geo.toNonIndexed() : geo;
      _q.setFromEuler(_e.set(rx || 0, ry || 0, rz || 0));
      _m.compose(_v.set(x, y, z), _q, _s.set(sx || 1, sy || 1, sz || 1));
      g.applyMatrix4(_m);
      g.computeVertexNormals();
      var P = g.attributes.position, N = g.attributes.normal, k2, sh, hz = this.haze;
      _c.setHex(hex);
      for (k2 = 0; k2 < P.count; k2++) {
        sh = 0.7 + 0.3 * Math.max(0, N.getX(k2) * -0.42 + N.getY(k2) * 0.78 + N.getZ(k2) * 0.46);
        this.p.push(P.getX(k2), P.getY(k2), P.getZ(k2));
        this.c.push(_c.r * sh * (1 - hz) + FOG.r * hz, _c.g * sh * (1 - hz) + FOG.g * hz, _c.b * sh * (1 - hz) + FOG.b * hz);
      }
      g.dispose(); if (g !== geo) geo.dispose();
      return this;
    };
    Kit.prototype.build = function () {
      var g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3));
      g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3));
      geos.push(g);
      return g;
    };

    /* one InstancedMesh per call; nothing is created for an empty list */
    function inst(geo, arr, parent) {
      if (!arr.length) return null;
      var m = new T.InstancedMesh(geo, MAT, arr.length), j2, b;
      for (j2 = 0; j2 < arr.length; j2++) {
        b = arr[j2];
        _q.setFromEuler(_e.set(0, b.yaw || 0, 0));
        _m.compose(_v.set(b.x, b.y, b.z), _q, _s.set(b.sx, b.sy, b.sz));
        m.setMatrixAt(j2, _m);
      }
      m.instanceMatrix.needsUpdate = true;
      m.frustumCulled = false; m.castShadow = false; m.receiveShadow = false;
      m.matrixAutoUpdate = false;
      (parent || GROUP).add(m);
      ims.push(m);
      return m;
    }

    function box() { return new T.BoxGeometry(1, 1, 1); }

    /* ---------- craft archetype 1: zeppelin hulk (model: x = long axis, origin = centre) ---------- */
    function zeppelinGeo() {
      var k3 = new Kit(0.45);
      k3.add(new T.SphereGeometry(1, 12, 8), 0x8b4a22, 0, 0, 0, 0, 0, 0, 1250, 290, 290);
      /* two pale belly patches under the hull */
      k3.add(box(), 0xc8b89a, -300, -305, 0, 0, 0, 0, 500, 30, 300);
      k3.add(box(), 0xc8b89a, 350, -305, 0, 0, 0, 0, 500, 30, 300);
      /* four tail fins around the x axis */
      for (var f = 0; f < 4; f++) {
        var fa = f * PI / 2;
        k3.add(box(), 0x4a2a1a, -1050, 240 * Math.cos(fa), 240 * Math.sin(fa), fa, 0, 0, 380, 300, 24);
      }
      /* gondola, two struts up to the hull, nose cone ring */
      k3.add(box(), 0x2c241f, 0, -360, 0, 0, 0, 0, 420, 130, 150);
      k3.add(box(), 0x4a2a1a, -150, -290, 0, 0, 0, 0, 24, 60, 24);
      k3.add(box(), 0x4a2a1a, 150, -290, 0, 0, 0, 0, 24, 60, 24);
      k3.add(new T.CylinderGeometry(120, 200, 160, 8), 0x5f7078, 1180, 0, 0, 0, 0, -PI / 2, 1, 1, 1);
      /* two broken mooring cables */
      k3.add(box(), 0x2c241f, 0, -1080, 0, 0, 0, 0, 24, 1300, 24);
      k3.add(box(), 0x2c241f, 1080, -1080, 0, 0, 0, 0, 24, 1300, 24);
      return k3.build();
    }

    /* ---------- craft archetype 2: barrage-balloon cluster ---------- */
    function balloonGeo() {
      var k3 = new Kit(0.45);
      var BL = [
        { x: -420, y: 0, z: 0, c: 0xc8b89a },
        { x: 60, y: 140, z: 260, c: 0xc8906a },
        { x: 400, y: -60, z: -200, c: 0x5f7078 }
      ];
      var b, bl;
      for (b = 0; b < BL.length; b++) k3.add(new T.SphereGeometry(1, 10, 8), BL[b].c, BL[b].x, BL[b].y, BL[b].z, 0, 0, 0, 330, 250, 330);
      for (b = 0; b < BL.length; b++) {
        bl = BL[b];
        k3.add(box(), 0x2c241f, bl.x, bl.y - 300, bl.z, 0, 0, 0, 120, 120, 120);
        k3.add(box(), 0x2c241f, bl.x, bl.y - 960, bl.z, 0, 0, 0, 24, 1200, 24);
      }
      /* thin links between neighbouring balloons (horizontal, 30 thick) */
      var l1x = BL[1].x - BL[0].x, l1z = BL[1].z - BL[0].z, l2x = BL[2].x - BL[1].x, l2z = BL[2].z - BL[1].z;
      k3.add(box(), 0x4a2a1a, (BL[0].x + BL[1].x) / 2, (BL[0].y + BL[1].y) / 2, (BL[0].z + BL[1].z) / 2,
        0, Math.atan2(-l1z, l1x), 0, Math.hypot(l1x, l1z), 30, 30);
      k3.add(box(), 0x4a2a1a, (BL[1].x + BL[2].x) / 2, (BL[1].y + BL[2].y) / 2, (BL[1].z + BL[2].z) / 2,
        0, Math.atan2(-l2z, l2x), 0, Math.hypot(l2x, l2z), 30, 30);
      return k3.build();
    }

    /* ---------- craft archetype 3: rotor scrap platform ---------- */
    function rotorGeo() {
      var k3 = new Kit(0.45), xs = [-560, 0, 560], n;
      k3.add(box(), 0x4a2a1a, 0, 0, 0, 0, 0, 0, 1500, 110, 700);
      for (n = 0; n < xs.length; n++) {
        k3.add(new T.TorusGeometry(260, 34, 6, 12), 0x5f7078, xs[n], 140, 0, PI / 2, 0, 0, 1, 1, 1);
        k3.add(new T.CylinderGeometry(40, 40, 120, 6), 0x5f7078, xs[n], 140, 0, 0, 0, 0, 1, 1, 1);
      }
      k3.add(box(), 0x8b4a22, -200, 175, 0, 0, 0, 0, 320, 240, 280);
      /* crane arm and its hanging cable */
      k3.add(box(), 0x4a2a1a, 600, 90, 650, 0, 0, 0, 60, 60, 700);
      k3.add(box(), 0x2c241f, 600, -490, 900, 0, 0, 0, 24, 1100, 24);
      /* underside ballast */
      for (n = 0; n < 3; n++) k3.add(box(), 0x2c241f, xs[n] + (n === 0 ? 60 : n === 2 ? -60 : 0), -150, 0, 0, 0, 0, 300, 200, 300);
      return k3.build();
    }

    /* ---------- smog cloud bar: one unit icosahedron, stretched per instance ---------- */
    function cloudGeo() {
      var k3 = new Kit(0.3);
      k3.add(new T.IcosahedronGeometry(1, 1), 0xe9b98a, 0, 0, 0, 0, 0, 0, 1, 1, 1);
      return k3.build();
    }

    /* ---------- carrion-bird geometry: one V of two triangles, shared by every flock ---------- */
    var BC = new T.Color(0x2c241f).lerp(FOG, 0.3);
    var bp = new Float32Array([0, 0, 45, -130, 30, -30, 0, 0, -25, 0, 0, 45, 0, 0, -25, 130, 30, -30]);
    var bc = new Float32Array(18);
    for (k = 0; k < 6; k++) { bc[k * 3] = BC.r; bc[k * 3 + 1] = BC.g; bc[k * 3 + 2] = BC.b; }
    var birdGeo = new T.BufferGeometry();
    birdGeo.setAttribute('position', new T.BufferAttribute(bp, 3));
    birdGeo.setAttribute('color', new T.BufferAttribute(bc, 3));
    geos.push(birdGeo);

    /* ---------- A) derelict craft placement ---------- */
    var CRAFT_HALF = 1500;
    var craftArr = [[], [], []], placed = 0;
    function tryCraft(i0, side, lat) {
      var p = path[i0].p, r = path[i0].r;
      var x = p[0] + r[0] * side * lat, z = p[2] + r[2] * side * lat;
      var sc = scan(x, z, 2500 + CRAFT_HALF + 1500);
      if (!zoneOK(sc, 11500, 13800, CRAFT_HALF)) return false;
      if (!clearOf(x, z, CRAFT_HALF)) return false;
      var s = 0.9 + rnd() * 0.25;
      var alt = sc.y + 5800 + rnd() * 1600;
      if (alt - 1800 * s < sc.y + 3600 || alt + 400 * s > sc.y + 8000) return false;
      craftArr[placed % 3].push({ x: x, y: alt, z: z, yaw: pathYaw(sc.i) + (rnd() - 0.5) * 0.5, sx: s, sy: s, sz: s });
      spots.push({ x: x, z: z, rad: CRAFT_HALF });
      placed++;
      return true;
    }
    for (i = 20, k = 0; i < NP; i += 46, k++) {
      var cside = (k % 2) ? 1 : -1, clat = 11800 + rnd() * 1800;
      if (!tryCraft(i, cside, clat)) tryCraft(i, -cside, clat);
    }

    /* ---------- B) smog cloud bars ---------- */
    var cloudArr = [];
    function tryCloud(x, z) {
      var sx = 1100 + rnd() * 1000, sy = 130 + rnd() * 120, sz = 420 + rnd() * 230;
      var sc = scan(x, z, 2500 + sx + 1500);
      if (!zoneOK(sc, 15700, 18300, sx)) return false;
      if (!clearOf(x, z, sz)) return false;
      var alt = sc.y + 5000 + rnd() * 2800;
      if (alt + sy > sc.y + 8000 || alt - sy < sc.y + 3600) return false;
      cloudArr.push({ x: x, y: alt, z: z, yaw: pathYaw(sc.i) + (rnd() - 0.5) * 0.3, sx: sx, sy: sy, sz: sz });
      spots.push({ x: x, z: z, rad: sz });
      return true;
    }
    for (i = 8; i < NP; i += 9) {
      for (var cs = -1; cs <= 1; cs += 2) {
        var lat2 = 15900 + rnd() * 2200, jf = (rnd() - 0.5) * 1500;
        var pp = path[i].p, rr = path[i].r, ff = path[i].f;
        tryCloud(pp[0] + rr[0] * cs * lat2 + ff[0] * jf, pp[2] + rr[2] * cs * lat2 + ff[2] * jf);
      }
    }
    /* half circle of 6 bars past each end of the course, radius 17000 */
    var ends = [0, NP - 1], e, hc, ang, dx, dz;
    for (e = 0; e < 2; e++) {
      var ei = ends[e], pe = path[ei].p, re = path[ei].r, fe = path[ei].f, D = (e === 0) ? -1 : 1;
      for (hc = 0; hc < 6; hc++) {
        ang = (-75 + hc * 30) * PI / 180;
        dx = Math.cos(ang) * D * fe[0] + Math.sin(ang) * re[0];
        dz = Math.cos(ang) * D * fe[2] + Math.sin(ang) * re[2];
        tryCloud(pe[0] + dx * 17000, pe[2] + dz * 17000);
      }
    }

    /* ---------- C) carrion-bird flocks (at most 10) ---------- */
    var flockCount = 0, FLOCK_HALF = 700;
    for (i = 43, k = 0; i < NP && flockCount < 10; i += 62, k++) {
      var fside = (k % 2) ? -1 : 1, flat = 11900 + rnd() * 1700;
      var fp = path[i].p, fr = path[i].r;
      var fx = fp[0] + fr[0] * fside * flat, fz = fp[2] + fr[2] * fside * flat;
      var fsc = scan(fx, fz, 2500 + FLOCK_HALF + 1500);
      if (!zoneOK(fsc, 11500, 13800, FLOCK_HALF) || !clearOf(fx, fz, FLOCK_HALF)) continue;
      var falt = fsc.y + 4200 + rnd() * 1000;
      if (falt - 130 < fsc.y + 3600 || falt + 200 > fsc.y + 8000) continue;
      spots.push({ x: fx, z: fz, rad: FLOCK_HALF });
      var pivot = new T.Object3D();
      pivot.position.set(fx, falt, fz);
      GROUP.add(pivot);
      pivots.push(pivot);
      var birds = [];
      for (j = 0; j < 14; j++) {
        a = j / 14 * 2 * PI + rnd() * 0.3;
        var R = 300 + rnd() * 380, h = (rnd() - 0.5) * 260, bs = 0.9 + rnd() * 0.4;
        birds.push({ x: Math.cos(a) * R, y: h, z: Math.sin(a) * R, yaw: -a, sx: bs, sy: bs, sz: bs });
      }
      inst(birdGeo, birds, pivot);
      flockCount++;
    }

    /* ---------- meshes ---------- */
    for (k = 0; k < 3; k++) inst(craftGeoFor(k), craftArr[k], GROUP);
    inst(cloudGeo(), cloudArr, GROUP);
    function craftGeoFor(n) { return n === 0 ? zeppelinGeo() : n === 1 ? balloonGeo() : rotorGeo(); }

    ctx.add(GROUP);

    /* flocks circle slowly; one callback, no allocations */
    ctx.addAnimated(function (t) {
      if (dead) return;
      for (var q = 0; q < pivots.length; q++) pivots[q].rotation.y = t * 0.11 * (q % 2 ? -1 : 1) + q;
    });

    return function teardown() {
      dead = true;
      try { if (GROUP.parent) GROUP.parent.remove(GROUP); } catch (e) {}
      for (var m = 0; m < ims.length; m++) { try { ims[m].dispose(); } catch (e) {} }
      for (var g = 0; g < geos.length; g++) { try { geos[g].dispose(); } catch (e) {} }
      try { MAT.dispose(); } catch (e) {}
      ims.length = 0; geos.length = 0; pivots.length = 0; spots.length = 0;
    };
  }
})();
