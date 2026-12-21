/* RUST - detail layer 3: mid-distance landmarks on the RIGHT side only. Wraps the base 'rust' theme (id 'rust').
   An abandoned refinery and energy field, 11000-13500 units to the right of the course (scan.side >= 6000).
   Seven archetypes, one InstancedMesh each: cooling tower, spherical gas tanks, flare stack, fractionation columns,
   tank farm, derelict wind turbine, pumpjack trio. A flare-tip InstancedMesh with an animated colour sits on top of
   the flare stacks. Draw calls: 7 structure meshes + 1 flame mesh = 8. Materials: 2 (one vertex-colour basic material
   with the haze baked in, one flame material). No shadows, no textures, no per-frame allocations.
   Heights are relative to the nearest course point's Y (never a global min), so the descending course is safe.
   Every spot clears every course point sideways by at least 9500 (footprint <= 1500 after scale), tops stay near or
   under nearY + 1800, and spots are at least 3200 apart. Geometry, materials and meshes are disposed on teardown. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'rust') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('rust l3', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var PI = Math.PI, TWO_PI = Math.PI * 2;
  var LATS = [11600, 12500, 13300];
  var START = 13, STEP = 14, SPACING = 3200, REACH = 5500;
  var FIT_R = 1250, FIT_TOP = 3600;
  var PAL = {
    dark: 0x4a2a1a, brown: 0x5a3a28, ridge: 0x7a4a2c, orange: 0x8b4a22, pale: 0xc8906a,
    bone: 0xc8b89a, teal: 0x5f7078, soot: 0x2c241f, earth: 0x6b4128
  };

  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  function build(ctx) {
    var T = ctx.THREE || window.THREE, path = ctx.path, NP, rnd, a, k, q, t, jdx;
    if (!T || !path || path.length < 8 || !ctx.add) return null;
    NP = path.length;
    rnd = prng(4303);
    var FOG = (ctx.fog && ctx.fog.color) ? ctx.fog.color.clone() : new T.Color(0xd1996b);
    var _c = new T.Color(), _m = new T.Matrix4(), _q = new T.Quaternion(), _e = new T.Euler();
    var _v = new T.Vector3(), _s = new T.Vector3();
    var GEOS = [], MATS = [], MESHES = [], dead = false;
    var GROUP = new T.Group();
    GROUP.userData.rustLayer = 3;
    var mat = new T.MeshBasicMaterial({ vertexColors: true, fog: false, side: T.DoubleSide });
    var flameMat = new T.MeshBasicMaterial({ color: 0xffa040, fog: false });
    var HOT = new T.Color(0xffa040), DIM = new T.Color(0xe0702a);
    MATS.push(mat, flameMat);

    function Box(w, h, d) { return new T.BoxGeometry(w, h, d); }
    function Cyl(rt, rb, h, seg) { return new T.CylinderGeometry(rt, rb, h, seg); }

    /* horizontal nearest point, height of that point, lowest course point within reach, and lateral side */
    function scan(x, z, reach) {
      var bestD = 1e30, bi = 0, low = 1e30, k2, dx, dz, d2, p, r2 = reach * reach;
      for (k2 = 0; k2 < NP; k2++) {
        p = path[k2].p; dx = x - p[0]; dz = z - p[2]; d2 = dx * dx + dz * dz;
        if (d2 < bestD) { bestD = d2; bi = k2; }
        if (d2 < r2 && p[1] < low) low = p[1];
      }
      var np = path[bi].p, nr = path[bi].r;
      return { d: Math.sqrt(bestD), i: bi, y: np[1], low: low, side: (x - np[0]) * nr[0] + (z - np[2]) * nr[2] };
    }

    /* vertex-colour kit: every part is baked into one list of positions and colours */
    function Kit(haze, fade) { this.p = []; this.c = []; this.haze = haze; this.fade = fade; }
    Kit.prototype.add = function (geo, hex, x, y, z, rx, ry, rz, sx, sy, sz) {
      var g = geo.index ? geo.toNonIndexed() : geo, P, N, k2, py, sh, hz, tt;
      _q.setFromEuler(_e.set(rx || 0, ry || 0, rz || 0));
      _m.compose(_v.set(x, y, z), _q, _s.set(sx || 1, sy || 1, sz || 1));
      g.applyMatrix4(_m);
      g.computeVertexNormals();
      P = g.attributes.position; N = g.attributes.normal;
      _c.setHex(hex);
      for (k2 = 0; k2 < P.count; k2++) {
        py = P.getY(k2);
        sh = 0.7 + 0.3 * Math.max(0, N.getX(k2) * -0.42 + N.getY(k2) * 0.78 + N.getZ(k2) * 0.46);
        hz = this.haze;
        if (this.fade) { tt = Math.max(0, Math.min(1, py / 900)); tt = tt * tt * (3 - 2 * tt); hz = 1 - (1 - hz) * tt; }
        this.p.push(P.getX(k2), py, P.getZ(k2));
        this.c.push(_c.r * sh * (1 - hz) + FOG.r * hz, _c.g * sh * (1 - hz) + FOG.g * hz, _c.b * sh * (1 - hz) + FOG.b * hz);
      }
      g.dispose(); if (g !== geo) geo.dispose();
      return this;
    };
    /* keeps the archetype inside radius maxR and height maxTop by a uniform scale */
    function fit(arr, maxR, maxTop) {
      var r = 0, top = -1e30, k2, x, z, rr, f = 1;
      for (k2 = 0; k2 < arr.length; k2 += 3) {
        x = arr[k2]; z = arr[k2 + 2]; rr = Math.sqrt(x * x + z * z);
        if (rr > r) r = rr;
        if (arr[k2 + 1] > top) top = arr[k2 + 1];
      }
      if (r > maxR) f = Math.min(f, maxR / r);
      if (top > maxTop) f = Math.min(f, maxTop / top);
      if (f < 1) for (k2 = 0; k2 < arr.length; k2++) arr[k2] *= f;
      return f;
    }
    Kit.prototype.build = function () {
      fit(this.p, FIT_R, FIT_TOP);
      var g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3));
      g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3));
      return g;
    };

    /* one InstancedMesh per archetype; arr items are {x,y,z,yaw,s} */
    function inst(geo, arr, m) {
      if (!arr.length) { geo.dispose(); return null; }
      GEOS.push(geo);
      var mesh = new T.InstancedMesh(geo, m, arr.length), k2, o;
      for (k2 = 0; k2 < arr.length; k2++) {
        o = arr[k2];
        _q.setFromEuler(_e.set(0, o.yaw, 0));
        _m.compose(_v.set(o.x, o.y, o.z), _q, _s.set(o.s, o.s, o.s));
        mesh.setMatrixAt(k2, _m);
      }
      mesh.instanceMatrix.needsUpdate = true;
      mesh.frustumCulled = false;
      mesh.castShadow = false; mesh.receiveShadow = false;
      mesh.matrixAutoUpdate = false;
      GROUP.add(mesh); MESHES.push(mesh);
      return mesh;
    }

    /* ---------- archetypes (model space: y up, y=0 ground level) ---------- */
    function mound(kit) { kit.add(Cyl(900, 1250, 1850, 8), PAL.earth, 0, -575, 0); }

    function coolingTower(kit) {
      mound(kit);
      var pts = [[850, 300], [700, 1000], [540, 1800], [520, 2200], [600, 2900]], j;
      for (j = 0; j < pts.length; j++) pts[j] = new T.Vector2(pts[j][0], pts[j][1]);
      kit.add(new T.LatheGeometry(pts, 16), 0x7a4a2c, 0, 0, 0);
      var r0 = 520 + (2650 - 2200) / 700 * 80;
      kit.add(new T.LatheGeometry([new T.Vector2(r0 + 8, 2650), new T.Vector2(608, 2900)], 16), PAL.dark, 0, 0, 0);
      kit.add(Box(500, 350, 400), PAL.brown, 950, 475, 0);
    }

    function gasTanks(kit) {
      mound(kit);
      var xs = [-700, 0, 700], cols = [PAL.bone, PAL.orange, PAL.bone], j, c, n, ang;
      for (j = 0; j < 3; j++) {
        c = xs[j];
        kit.add(new T.SphereGeometry(330, 10, 8), cols[j], c, 900, 0);
        for (n = 0; n < 6; n++) {
          ang = n * PI / 3;
          kit.add(Box(50, 600, 50), PAL.soot, c + Math.cos(ang) * 250, 600, Math.sin(ang) * 250);
        }
      }
      kit.add(new T.CylinderGeometry(40, 40, 1400, 6), PAL.teal, 0, 1260, 0, 0, 0, PI / 2);
      kit.add(Box(60, 700, 60), PAL.soot, 497, 607, 0, 0, 0, 0.5);
    }

    function flare(kit) {
      mound(kit);
      kit.add(Cyl(45, 60, 3200, 8), PAL.soot, 0, 1900, 0);
      var n, ang, rmid = 272.5, ymid = 1350, phi = Math.atan2(455, 2100), L = Math.sqrt(2100 * 2100 + 455 * 455), h;
      for (n = 0; n < 3; n++) {
        ang = n * TWO_PI / 3;
        kit.add(Box(40, L, 40), PAL.soot, Math.cos(ang) * rmid, ymid, Math.sin(ang) * rmid, 0, -ang, phi);
      }
      var ringY = [1200, 2100, 3000];
      for (h = 0; h < 3; h++) kit.add(Cyl(150, 150, 40, 8), PAL.orange, 0, ringY[h], 0);
      kit.add(Cyl(160, 160, 700, 8), PAL.teal, 350, 460, 0, 0, 0, PI / 2);
    }

    function columns(kit) {
      mound(kit);
      var xs = [-600, -300, 0, 300, 600], rs = [150, 100, 160, 90, 130], hs = [2200, 3000, 1700, 3200, 2500];
      var cols = [PAL.orange, PAL.teal, PAL.pale, PAL.orange, PAL.teal], j, ky, lx;
      for (j = 0; j < 5; j++) {
        kit.add(Cyl(rs[j], rs[j], hs[j], 8), cols[j], xs[j], 300 + hs[j] / 2, 0);
        for (ky = 500; ky < hs[j]; ky += 500) kit.add(Cyl(rs[j] + 60, rs[j] + 60, 30, 8), PAL.soot, xs[j], 300 + ky, 0);
      }
      for (lx = -800; lx <= 800; lx += 320) kit.add(Box(50, 600, 50), PAL.dark, lx, 600, 0);
      kit.add(Box(1800, 60, 200), PAL.dark, 0, 900, 0);
    }

    function tankFarm(kit) {
      mound(kit);
      var pos = [[0, 0], [600, 600], [-600, 600], [600, -600], [-600, -600]];
      var cols = [PAL.bone, PAL.orange, PAL.bone, PAL.ridge, PAL.teal], j, x, z, cy, hh, sy, tilt;
      for (j = 0; j < 5; j++) {
        x = pos[j][0]; z = pos[j][1];
        if (j === 3) { cy = 405; hh = 210; sy = 0.5; tilt = 0.12; }   /* the collapsed tank */
        else { cy = 510; hh = 420; sy = 1; tilt = 0; }
        kit.add(Cyl(380, 380, 420, 12), cols[j], x, cy, z, 0, 0, tilt, 1, sy, 1);
        kit.add(Box(80, 80, 80), PAL.soot, x, cy + hh / 2 + 40, z);
      }
      kit.add(Box(1600, 90, 40), PAL.brown, 0, 345, -800);
      kit.add(Box(1600, 90, 40), PAL.brown, 0, 345, 800);
      kit.add(Box(1600, 90, 40), PAL.brown, -800, 345, 0, 0, PI / 2);
      kit.add(Box(1600, 90, 40), PAL.brown, 800, 345, 0, 0, PI / 2);
    }

    function turbine(kit) {
      mound(kit);
      kit.add(new T.CylinderGeometry(50, 85, 2400, 8), PAL.bone, 0, 1500, 0);
      kit.add(Box(300, 120, 120), PAL.soot, 0, 2760, 0);
      kit.add(new T.SphereGeometry(70, 6, 5), PAL.soot, 170, 2760, 0);
      /* blade up-left (rz 0.6), blade hanging down (rz PI), snapped stub */
      kit.add(Box(60, 880, 24), PAL.teal, -79, 3123, 0, 0, 0, 0.6);
      kit.add(Box(60, 880, 24), PAL.teal, 170, 2320, 0, 0, 0, PI);
      kit.add(Box(60, 250, 24), PAL.teal, 170 + 0.783 * 125, 2760 + 0.622 * 125, 0, 0, 0, -0.9);
      /* fallen blade lying on the mound */
      kit.add(Box(60, 880, 24), PAL.teal, 450, 380, -350, 0, 0.4, PI / 2);
    }

    /* one pumpjack in local space, rotated by yaw and placed at (ox, oz) */
    function pumpjack(kit, ox, oz, yaw, tilt) {
      var c = Math.cos(yaw), s = Math.sin(yaw);
      function put(geo, hex, lx, ly, lz, rz) {
        kit.add(geo, hex, ox + lx * c + lz * s, ly, oz - lx * s + lz * c, 0, yaw, rz || 0);
      }
      var fx = 550 * Math.cos(tilt), fy = 1080 + 550 * Math.sin(tilt);
      put(Box(900, 60, 260), PAL.soot, 0, 330, 0);
      put(Box(60, 800, 60), PAL.soot, 118, 668, 0, 0.3);
      put(Box(60, 800, 60), PAL.soot, -118, 668, 0, -0.3);
      put(Box(1100, 100, 100), PAL.orange, 0, 1080, 0, tilt);
      put(Box(180, 320, 110), PAL.pale, fx, fy, 0, tilt);
      put(Box(260, 260, 200), PAL.soot, -fx, 820, 0);
      put(Box(220, 220, 220), PAL.teal, 0, 470, 0);
    }
    function pumpjacks(kit) {
      mound(kit);
      pumpjack(kit, 0, 0, 0.0, 0.22);
      pumpjack(kit, -650, 400, 1.1, -0.18);
      pumpjack(kit, 600, -450, -0.7, 0.26);
    }

    var makers = [coolingTower, gasTanks, flare, columns, tankFarm, turbine, pumpjacks];

    /* ---------- placement ---------- */
    var buckets = [], order = [], accepted = [], stacks = [], slot, P, F, R, jit, yaw, s, tries, lat, x, z, sc, ok, oy, arch, dx, dz, cand;
    for (a = 0; a < 7; a++) { buckets.push([]); order.push(a); }
    for (k = 6; k > 0; k--) { jdx = Math.floor(rnd() * (k + 1)); t = order[k]; order[k] = order[jdx]; order[jdx] = t; }

    for (slot = START; slot < NP; slot += STEP) {
      P = path[slot].p; F = path[slot].f; R = path[slot].r;
      jit = (rnd() - 0.5) * 900;
      yaw = rnd() * TWO_PI;
      s = 0.9 + rnd() * 0.3;
      for (tries = 0; tries < LATS.length; tries++) {
        lat = LATS[tries];
        x = P[0] + R[0] * lat + F[0] * jit;
        z = P[2] + R[2] * lat + F[2] * jit;
        sc = scan(x, z, REACH);
        if (sc.side < 6000 || sc.d < 11000 || sc.d > 13500) continue;
        ok = true;
        for (q = 0; q < accepted.length; q++) {
          dx = accepted[q].x - x; dz = accepted[q].z - z;
          if (dx * dx + dz * dz < SPACING * SPACING) { ok = false; break; }
        }
        if (!ok) continue;
        oy = sc.y - 2600;
        if (sc.low < 1e29 && oy + FIT_TOP * s > sc.low - 700) continue;
        arch = order[accepted.length % 7];
        cand = { x: x, y: oy, z: z, yaw: yaw, s: s };
        accepted.push({ x: x, z: z });
        buckets[arch].push(cand);
        if (arch === 2) stacks.push(cand);
        break;
      }
    }

    /* ---------- structure meshes: one InstancedMesh per archetype ---------- */
    for (a = 0; a < 7; a++) {
      if (!buckets[a].length) continue;
      var kit = new Kit(0.5, true);
      makers[a](kit);
      inst(kit.build(), buckets[a], mat);
    }

    /* ---------- flame tips on the flare stacks (one mesh, one animated colour) ---------- */
    var flameArr = [], st;
    for (k = 0; k < stacks.length; k++) {
      st = stacks[k];
      flameArr.push({ x: st.x, y: st.y + 3500 * st.s + 190 * st.s, z: st.z, yaw: st.yaw, s: st.s });
    }
    if (flameArr.length) {
      inst(new T.ConeGeometry(90, 380, 6), flameArr, flameMat);
      ctx.addAnimated(function (time) {
        if (dead) return;
        flameMat.color.copy(Math.sin(time * 9.0) * Math.sin(time * 5.3) > 0 ? HOT : DIM);
      });
    }

    ctx.add(GROUP);

    return function () {
      dead = true;
      try { if (GROUP.parent) GROUP.parent.remove(GROUP); } catch (e) {}
      for (q = 0; q < MESHES.length; q++) { try { MESHES[q].dispose(); } catch (e) {} }
      for (q = 0; q < GEOS.length; q++) { try { GEOS[q].dispose(); } catch (e) {} }
      for (q = 0; q < MATS.length; q++) { try { MATS[q].dispose(); } catch (e) {} }
      MESHES.length = 0; GEOS.length = 0; MATS.length = 0;
      buckets.length = 0; accepted.length = 0; stacks.length = 0;
    };
  }
})();
