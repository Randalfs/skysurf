/* GLOWING CAVERN - detail layer 4: three hero landmarks that tell a story, seen from the mid and far distance.
   Wraps the base 'glowcave' theme (theme_glowcave.js) and adds three large, modelled set pieces, each 8000-11000 units
   sideways of the course (footprint radius included, so nothing comes within 2600 units of any track point):
     1. The Fallen Lamplighter: a colossal miner statue knocked onto its back across a broken plinth, bronze helmet with
        a lamp, a lantern still burning in its hand, a dull plaque with a glowing inscription line, rubble around it.
     2. The Split Geode: a dais of three steps under two cracked stone halves of a geode, opened outward. Inside, a
        glowing teal core and a ring of amethyst and teal crystals; outer crystal growth on the shells.
     3. The Lantern Arch: a ruined stone gateway, the right pillar snapped short and three voussoirs gone (one lies on
        the ground), a crystal keystone, two chained lanterns hanging in the opening, and a flight of worn steps.
   Geometry is built in code (no pack models): tapered limbs, ellipsoid bodies, rock chunks with jittered, smooth-shaded
   surfaces and per-vertex colour variation, PBR materials (rough stone, bronze metal, clearcoat crystal) shared by all
   pieces. Everything is merged into four vertex-coloured meshes (stone, metal, crystal, glow) plus one additive halo
   Points object: 5 draw calls total. No shadows, no per-frame allocations, everything disposed on theme teardown.
   Heights are relative to the ground under each landmark (the ground sits DROP under the run and sinks toward the edges). */
(function () {
  'use strict';
  var list = window.ThemePack || [];
  var base = null;
  for (var i = 0; i < list.length; i++) if (list[i].id === 'glowcave') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx);
    var d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('glowcave l4', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var PI = Math.PI, TAU = PI * 2, DROP = 1600, HW = 16000, CLR = 2600, CELL = 2700;

  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  /* cheap deterministic hash in [0,1) for noise on positions */
  function hash3(x, y, z) { var h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return h - Math.floor(h); }
  /* same floor rule as the base theme */
  function groundY(pt, L) { return pt.p[1] - DROP - Math.min(1, Math.abs(L) / HW) * 600; }
  function glowCanvas() {
    try {
      var c = document.createElement('canvas'); c.width = 64; c.height = 64; var g = c.getContext('2d'); if (!g) return null;
      var rg = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      rg.addColorStop(0, 'rgba(255,255,255,1)'); rg.addColorStop(0.35, 'rgba(255,255,255,0.45)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = rg; g.fillRect(0, 0, 64, 64);
      return c;
    } catch (e) { return null; }
  }
  /* uniform grid over the course points: clear(x, z, need) is true when no track point is closer than need (xz) */
  function makeClear(AR) {
    var map = new Map(), i;
    function key(ix, iz) { return ix * 100003 + iz; }
    for (i = 0; i < AR.length; i++) {
      var p = AR[i].p, k = key(Math.floor(p[0] / CELL), Math.floor(p[2] / CELL)), a = map.get(k);
      if (!a) map.set(k, a = []);
      a.push(p[0], p[2]);
    }
    return function (x, z, need) {
      var r = Math.ceil(need / CELL), ix = Math.floor(x / CELL), iz = Math.floor(z / CELL), n2 = need * need, a, b, j, arr, dx, dz;
      for (a = -r; a <= r; a++) for (b = -r; b <= r; b++) {
        arr = map.get(key(ix + a, iz + b)); if (!arr) continue;
        for (j = 0; j < arr.length; j += 2) { dx = arr[j] - x; dz = arr[j + 1] - z; if (dx * dx + dz * dz < n2) return false; }
      }
      return true;
    };
  }
  /* quantised position key, used to share vertex normals between triangles */
  function qk(P, i) { return Math.round(P[i] * 100) + ',' + Math.round(P[i + 1] * 100) + ',' + Math.round(P[i + 2] * 100); }
  /* smooth normals for a non-indexed triangle soup: area-weighted face normals averaged per shared position */
  function smoothN(P) {
    var n = P.length, N = new Float32Array(n), map = new Map(), i, j, acc, key, l;
    for (i = 0; i < n; i += 9) {
      var ax = P[i], ay = P[i + 1], az = P[i + 2];
      var ux = P[i + 3] - ax, uy = P[i + 4] - ay, uz = P[i + 5] - az;
      var vx = P[i + 6] - ax, vy = P[i + 7] - ay, vz = P[i + 8] - az;
      var nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      for (j = 0; j < 9; j += 3) {
        key = qk(P, i + j); acc = map.get(key);
        if (!acc) { acc = [0, 0, 0]; map.set(key, acc); }
        acc[0] += nx; acc[1] += ny; acc[2] += nz;
      }
    }
    for (i = 0; i < n; i += 3) {
      acc = map.get(qk(P, i)); l = Math.sqrt(acc[0] * acc[0] + acc[1] * acc[1] + acc[2] * acc[2]) || 1;
      N[i] = acc[0] / l; N[i + 1] = acc[1] / l; N[i + 2] = acc[2] / l;
    }
    return N;
  }

  function build(ctx) {
    var T = ctx.THREE || window.THREE, AR = ctx.path || [], NP = AR.length;
    if (!T || NP < 40) return null;

    var rnd = prng(7717), disposed = false, own = [], placed = [];
    function keep(o) { own.push(o); return o; }
    function add(o) { ctx.add(o); placed.push(o); return o; }
    function bag() { return { P: [], N: [], C: [], I: [] }; }
    function rgb(hex, mul) { var c = new T.Color(hex); return [c.r * mul, c.g * mul, c.b * mul]; }
    var clear = makeClear(AR);
    var ONE = new T.Vector3(1, 1, 1), UP = new T.Vector3(0, 1, 0), AXY = new T.Vector3(0, 1, 0);

    /* bags: stone (rough, lit), metal (bronze/iron, metalness), crystal (clearcoat), glow (unlit, bloom) */
    var stB = bag(), mtB = bag(), crB = bag(), glB = bag(), HP = [], HC = [];

    /* materials: shared by every instance */
    var matSt = keep(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0.0, envMapIntensity: 0.8, side: T.DoubleSide }));
    var matMt = keep(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.38, metalness: 0.75, envMapIntensity: 1.1 }));
    var matCr = keep(new T.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.12, metalness: 0.0, clearcoat: 1.0, clearcoatRoughness: 0.08, emissive: 0x1fb5a6, emissiveIntensity: 0.22 }));
    var matGl = keep(new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }));

    /* unit primitives: positions and normals copied out, the GPU buffer is never created */
    function prim(g) {
      var h = g.index ? g.toNonIndexed() : g;
      var P = Float32Array.from(h.attributes.position.array), N = Float32Array.from(h.attributes.normal.array);
      if (h !== g) h.dispose();
      g.dispose();
      return { P: P, N: N };
    }
    /* rock chunks: jittered shape with smooth normals; the jitter depends only on the position so shared vertices stay joined */
    function rockData(D, amp, seed) {
      var P0 = D.P, n = P0.length, P = new Float32Array(n), i, x, y, z, d, h;
      for (i = 0; i < n; i += 3) {
        x = P0[i]; y = P0[i + 1]; z = P0[i + 2];
        h = hash3(x * 2.3 + seed, y * 2.3 - seed, z * 2.3 + seed * 0.5);
        d = 1 + amp * (2 * h - 1) + amp * 0.7 * Math.sin(x * 1.7 + seed) * Math.cos(z * 1.3 + y * 0.9);
        P[i] = x * d; P[i + 1] = y * d; P[i + 2] = z * d;
      }
      return { P: P, N: smoothN(P) };
    }
    var ROCK = [
      rockData(prim(new T.IcosahedronGeometry(1, 1)), 0.16, 3),
      rockData(prim(new T.IcosahedronGeometry(1, 2)), 0.12, 17),
      rockData(prim(new T.DodecahedronGeometry(1, 0)), 0.2, 41),
      rockData(prim(new T.SphereGeometry(1, 28, 14, 0, TAU, 0, PI / 2)), 0.07, 5)   /* geode half-shell */
    ];
    var SPH = prim(new T.SphereGeometry(1, 18, 12)), BOX = prim(new T.BoxGeometry(1, 1, 1));
    var DSK = prim(new T.CircleGeometry(1, 36)), RNG = prim(new T.RingGeometry(0.93, 1, 48, 1));

    /* transforms: pose is a local-space placement inside frame F; sub() nests a frame */
    function pose(F, x, y, z, rx, ry, rz, sx, sy, sz) {
      var q = new T.Quaternion().setFromEuler(new T.Euler(rx || 0, ry || 0, rz || 0));
      var L = new T.Matrix4().compose(new T.Vector3(x, y, z), q, new T.Vector3(sx == null ? 1 : sx, sy == null ? 1 : sy, sz == null ? 1 : sz));
      return new T.Matrix4().multiplyMatrices(F.W, L);
    }
    function sub(F, x, y, z, rx, ry, rz) { return { W: pose(F, x, y, z, rx, ry, rz) }; }

    /* append one unit primitive (positions + normals) to a bag with its world matrix and a colour */
    function addMesh(B, D, M, hex, mul, amp) {
      var nm = new T.Matrix3().getNormalMatrix(M), v = new T.Vector3(), n = new T.Vector3(), c = rgb(hex, mul == null ? 1 : mul);
      var P = D.P, N = D.N, cnt = P.length / 3, first = B.P.length / 3, k, o, lum;
      for (k = 0; k < cnt; k++) {
        o = k * 3;
        lum = amp ? 1 + amp * (2 * hash3(P[o] * 4.1, P[o + 1] * 4.1, P[o + 2] * 4.1) - 1) : 1;
        v.set(P[o], P[o + 1], P[o + 2]).applyMatrix4(M); B.P.push(v.x, v.y, v.z);
        n.set(N[o], N[o + 1], N[o + 2]).applyMatrix3(nm).normalize(); B.N.push(n.x, n.y, n.z);
        B.C.push(c[0] * lum, c[1] * lum, c[2] * lum);
        B.I.push(first + k);
      }
    }
    /* shorthands in local space: ellipsoid, box, dome (upper half-sphere), flat disc, ring, and a tapered stick a->b */
    function ell(B, F, x, y, z, sx, sy, sz, hex, mul, amp) { addMesh(B, SPH, pose(F, x, y, z, 0, 0, 0, sx, sy, sz), hex, mul, amp); }
    function bx(B, F, x, y, z, sx, sy, sz, hex, mul, amp, rx, ry, rz) { addMesh(B, BOX, pose(F, x, y, z, rx, ry, rz, sx, sy, sz), hex, mul, amp); }
    function dome(B, F, x, y, z, sx, sy, sz, hex, mul, amp, rx, ry, rz) { addMesh(B, ROCK[3], pose(F, x, y, z, rx, ry, rz, sx, sy, sz), hex, mul, amp); }
    function ds(B, F, x, y, z, r, hex, mul) { addMesh(B, DSK, pose(F, x, y, z, -PI / 2, 0, 0, r, r, 1), hex, mul, 0); }
    function rg(B, F, x, y, z, r, hex, mul) { addMesh(B, RNG, pose(F, x, y, z, -PI / 2, 0, 0, r, r, 1), hex, mul, 0); }
    function sg(B, F, a, b, r0, r1, hex, mul, amp, segs) {
      var dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], len = Math.sqrt(dx * dx + dy * dy + dz * dz);
      if (len < 1e-3) return;
      var dir = new T.Vector3(dx / len, dy / len, dz / len);
      var q = new T.Quaternion().setFromUnitVectors(UP, dir);
      var mid = new T.Vector3((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
      var D = prim(new T.CylinderGeometry(r1, r0, len, segs || 10, 1, false));
      addMesh(B, D, new T.Matrix4().multiplyMatrices(F.W, new T.Matrix4().compose(mid, q, ONE)), hex, mul, amp);
    }
    function cyl(B, F, x, y0, z, r, h, hex, mul, amp, segs) { sg(B, F, [x, y0, z], [x, y0 + h, z], r, r, hex, mul, amp, segs || 20); }
    /* crystal: hex prism to a point, from base along dir; two pieces so the shaft tapers into the tip */
    function spike(F, base, dir, len, w, hex, mul) {
      var dl = Math.sqrt(dir[0] * dir[0] + dir[1] * dir[1] + dir[2] * dir[2]) || 1;
      var d = [dir[0] / dl, dir[1] / dl, dir[2] / dl];
      var mid = [base[0] + d[0] * len * 0.78, base[1] + d[1] * len * 0.78, base[2] + d[2] * len * 0.78];
      var tip = [base[0] + d[0] * len, base[1] + d[1] * len, base[2] + d[2] * len];
      sg(crB, F, base, mid, w, w * 0.92, hex, mul, 0.05, 6);
      sg(crB, F, mid, tip, w * 0.92, 0, hex, mul * 1.05, 0.05, 6);
    }
    /* rubble chunk: rock variant v at local spot, uniform-ish scale s */
    function rock(B, F, v, x, y, z, s, rx, ry, rz, hex, mul) { addMesh(B, ROCK[v], pose(F, x, y, z, rx, ry, rz, s, s * 0.8, s), hex, mul, 0.12); }
    function halo(F, x, y, z, hex, k) {
      var v = new T.Vector3(x, y, z).applyMatrix4(F.W), c = rgb(hex, k);
      HP.push(v.x, v.y, v.z); HC.push(c[0], c[1], c[2]);
    }

    /* ---------- 1. the fallen lamplighter: a colossal miner on his back, lantern still lit in his hand */
    function buildStatue(F) {
      var S = sub(F, 0, 0, 0, 0.03, 0.5, 0.06);   /* slumped and turned a little toward the course */
      var c1 = 0x9a9287, c2 = 0x7d766c, bronze = 0x9c6a3c, iron = 0x3a3f44, plate = 0x5a5048, k;
      /* broken plinth: two slabs, the upper one cracked off at one corner */
      bx(stB, S, 0, -40, 0, 1000, 150, 560, c2, 1, 0.05, 0, 0, 0.02);
      bx(stB, S, 60, 60, 0, 880, 60, 420, 0x6c675f, 1, 0.05, 0, 0, 0.04);
      bx(stB, S, 0, 20, 288, 340, 110, 14, plate, 1, 0.03);
      bx(glB, S, 0, 20, 298, 220, 10, 4, 0x2fd8c8, 1.6);
      /* torso and hips lying along the long axis */
      ell(stB, S, -120, 290, 0, 360, 200, 250, c1, 1, 0.05);
      ell(stB, S, 230, 280, 0, 300, 190, 240, c1, 1, 0.05);
      bx(mtB, S, -90, 472, 0, 140, 20, 300, bronze, 1, 0.04);      /* bronze belt across the chest */
      /* head, beard, bronze helmet with a brass lamp on the front */
      ell(stB, S, -640, 300, 0, 165, 180, 150, c1, 1, 0.05);
      ell(stB, S, -600, 170, 40, 150, 90, 130, c2, 1, 0.06);
      dome(mtB, S, -640, 300, 0, 190, 175, 200, bronze, 1, 0.04);
      bx(mtB, S, -640, 430, 60, 30, 60, 30, bronze, 1);
      ell(glB, S, -640, 470, 70, 50, 50, 50, 0xffc070, 1.5);
      /* the arm that still holds the lantern, resting on the ground */
      sg(stB, S, [-420, 150, 220], [-330, 70, 380], 72, 60, c1, 1, 0.05, 12);
      sg(stB, S, [-330, 70, 380], [-230, 60, 500], 60, 52, c1, 1, 0.05, 12);
      ell(stB, S, -215, 66, 515, 80, 62, 70, c1, 1, 0.05);
      for (k = 0; k < 4; k++) {
        var dx = k & 1 ? 42 : -42, dz = k & 2 ? 42 : -42;
        sg(mtB, S, [-230 + dx, 60, 500 + dz], [-230 + dx, 200, 500 + dz], 6, 6, iron, 1, 0, 6);
      }
      bx(mtB, S, -230, 206, 500, 110, 14, 110, iron, 1);
      ell(glB, S, -230, 130, 500, 46, 70, 46, 0xffc070, 1.4);
      ell(glB, S, -230, 128, 500, 20, 44, 20, 0x5ff0e0, 1.8);
      /* the other arm, broken off at the shoulder */
      sg(stB, S, [-420, 150, -220], [-500, 110, -330], 72, 58, c1, 1, 0.05, 12);
      /* legs, feet */
      sg(stB, S, [150, 220, 120], [780, 150, 130], 120, 95, c1, 1, 0.05, 12);
      sg(stB, S, [150, 220, -120], [700, 160, -150], 115, 92, c1, 1, 0.05, 12);
      ell(stB, S, 800, 140, 130, 110, 95, 100, c2, 1, 0.05);
      ell(stB, S, 712, 150, -150, 105, 95, 100, c2, 1, 0.05);
      /* the lantern light pooling on the ground under the statue's hand */
      ds(glB, S, -230, 3, 500, 260, 0x1fb5a6, 0.5);
      /* scattered rubble and fallen stone around the figure */
      for (k = 0; k < 16; k++) {
        rock(stB, F, k % 3, (rnd() * 2 - 1) * 1100, 20 + rnd() * 40, (rnd() * 2 - 1) * 480, 50 + rnd() * 120,
          rnd() * TAU, rnd() * TAU, rnd() * TAU, 0xb3aca2, 0.75 + rnd() * 0.25);
      }
      halo(S, -230, 140, 500, 0xffc070, 1.0);
      halo(S, -640, 470, 70, 0xffc070, 0.8);
    }

    /* ---------- 2. the split geode: stepped dais, two cracked shells opened outward, a glowing heart inside */
    function buildGeode(F) {
      var c = 0x8c8478, c2 = 0x6f6a61, k, a, r, ang, phi, th, cs, sn, ctr, i2;
      cyl(stB, F, 0, 0, 0, 1180, 70, c2, 1, 0.05);
      cyl(stB, F, 0, 70, 0, 1080, 50, c, 1, 0.05);
      cyl(stB, F, 0, 120, 0, 1000, 40, c2, 1, 0.05);
      rg(glB, F, 0, 2, 0, 1350, 0x2fd8c8, 0.9);
      /* two half shells, hinged at the floor and tilted apart so the heart shows in the gap */
      var halves = [{ x: -500, rz: 0.32 }, { x: 500, rz: -0.32 }];
      for (k = 0; k < 2; k++) {
        var hv = halves[k];
        addMesh(stB, ROCK[3], pose(F, hv.x, 160, 0, 0, 0, hv.rz, 480, 500, 480), c, 1, 0.1);
        /* outer crystal growth on the shell, placed on the (tilted) surface */
        for (i2 = 0; i2 < 6; i2++) {
          phi = 0.5 + rnd() * 0.8; th = rnd() * TAU;
          var nvec = new T.Vector3(Math.sin(phi) * Math.cos(th), Math.cos(phi), Math.sin(phi) * Math.sin(th));
          var sp = new T.Vector3(nvec.x * 480, nvec.y * 500, nvec.z * 480).applyEuler(new T.Euler(0, 0, hv.rz));
          var outN = nvec.clone().applyEuler(new T.Euler(0, 0, hv.rz));
          ctr = [sp.x + hv.x, sp.y + 160, sp.z];
          spike(F, ctr, [outN.x, outN.y, outN.z], 220 + rnd() * 120, 30 + rnd() * 16, i2 % 2 ? 0xb98cff : 0x5ff0e0, 1.0);
        }
      }
      /* heart: glowing core, floor disc, and a ring of crystals standing up out of the floor */
      ell(glB, F, 0, 170, 0, 190, 140, 190, 0x2fd8c8, 1.3);
      ds(glB, F, 0, 163, 0, 420, 0x2fd8c8, 0.7);
      for (k = 0; k < 16; k++) {
        ang = k / 16 * TAU + rnd() * 0.2; r = 180 + rnd() * 170;
        cs = Math.cos(ang); sn = Math.sin(ang);
        spike(F, [cs * r, 162, sn * r], [cs * 0.35, 1, sn * 0.35], 260 + rnd() * 200, 26 + rnd() * 18,
          k % 3 === 0 ? 0x5ff0e0 : 0xb98cff, 1.1);
      }
      /* rubble ring around the dais */
      for (k = 0; k < 10; k++) {
        a = k / 10 * TAU + rnd() * 0.3; r = 1260 + rnd() * 200;
        rock(stB, F, k % 3, Math.cos(a) * r, 0, Math.sin(a) * r, 60 + rnd() * 90, rnd() * TAU, rnd() * TAU, rnd() * TAU, 0xa29c91, 0.8 + rnd() * 0.2);
      }
      halo(F, 0, 200, 0, 0x2fd8c8, 1.1);
      halo(F, -40, 360, 0, 0x5ff0e0, 0.6);
    }

    /* ---------- 3. the lantern arch: broken gateway with a crystal keystone and chained lanterns */
    function buildArch(F) {
      var c = 0x8a8176, c2 = 0x6a645b, span = 560, N = 11, i, th, x, y, k, ww;
      /* plinth the pillars stand on, and the worn steps leading up to the opening */
      bx(stB, F, 0, 60, 0, 1300, 120, 300, c2, 1, 0.05);
      bx(stB, F, 0, 20, 640, 1300, 40, 180, c, 1, 0.06);
      bx(stB, F, 0, 45, 500, 1200, 70, 150, c, 1, 0.06);
      bx(stB, F, 0, 80, 360, 1100, 110, 130, c, 1, 0.06);
      /* two pillars: the left one whole, the right one snapped short */
      for (ww = -1; ww <= 1; ww += 2) {
        var top = ww < 0 ? 1500 : 1150;
        cyl(stB, F, ww * span, 100, 0, 150, top - 100, c, 1, 0.04, 16);
        bx(stB, F, ww * span, 60, 0, 380, 120, 380, c2, 1, 0.05);
        bx(stB, F, ww * span, top + 40, 0, 360, 80, 360, c, 1, 0.05);
      }
      /* arch band: voussoirs on a semicircle, the first three on the right are gone */
      for (i = 0; i < N; i++) {
        if (i < 3) continue;
        th = (i + 0.5) / N * PI;
        x = Math.cos(th) * span; y = 1500 + Math.sin(th) * span;
        bx(stB, F, x, y, 0, 140, 300, 260, c, 1, 0.05, 0, 0, th - PI / 2);
      }
      /* the fallen voussoir, leaning against the plinth in front */
      bx(stB, F, 380, 110, 500, 140, 300, 260, c, 1, 0.05, 0.3, 0.9, 0.25);
      /* crystal keystone: a tall cluster on top of the arch */
      var key = [0, 1500 + span + 150, 0];
      spike(F, key, [0, 1, 0.1], 420, 90, 0x5ff0e0, 1.2);
      spike(F, key, [0.5, 1, 0], 320, 60, 0xb98cff, 1.1);
      spike(F, key, [-0.45, 1, 0.1], 340, 62, 0x5ff0e0, 1.1);
      halo(F, 0, 1500 + span + 260, 0, 0x5ff0e0, 1.0);
      /* two chained lanterns hanging in the opening */
      var ax = [0.588, 0.809], lx;
      for (k = -1; k <= 1; k += 2) {
        lx = k * ax[0] * 410;
        var ay = 1500 + ax[1] * 410;
        sg(mtB, F, [lx, ay, 0], [lx, 1040, 0], 9, 9, 0x3a3f44, 1, 0.04, 6);
        ell(glB, F, lx, 1040, 0, 46, 66, 46, 0xffb060, 1.6);
        for (var dd = 0; dd < 4; dd++) {
          var ox = dd & 1 ? 40 : -40, oz = dd & 2 ? 40 : -40;
          sg(mtB, F, [lx + ox, 1000, oz], [lx + ox, 1080, oz], 6, 6, 0x3a3f44, 1, 0, 6);
        }
        bx(mtB, F, lx, 1088, 0, 100, 14, 100, 0x3a3f44, 1);
        bx(mtB, F, lx, 996, 0, 100, 14, 100, 0x3a3f44, 1);
        halo(F, lx, 1040, 0, 0xffb060, 0.9);
      }
      /* rubble piles at the foot of the pillars and around the plinth */
      for (k = 0; k < 14; k++) {
        rock(stB, F, k % 3, (rnd() * 2 - 1) * 1000, 20 + rnd() * 30, (rnd() * 2 - 1) * 520, 60 + rnd() * 120,
          rnd() * TAU, rnd() * TAU, rnd() * TAU, 0x9b9489, 0.8 + rnd() * 0.25);
      }
    }

    /* ---------- hero sites: far enough that footprint + 2600 clears every track point */
    var SPOTS = [
      { f: 0.14, L: 9800, R: 1500, fn: buildStatue },   /* rubble reaches ~1400 from the centre */
      { f: 0.41, L: -8200, R: 1700, fn: buildGeode },    /* outer rubble ring reaches ~1640 */
      { f: 0.745, L: 10400, R: 1450, fn: buildArch }     /* rubble reaches ~1330 from the centre */
    ];
    var DF = [0, 0.005, -0.005, 0.01, -0.01, 0.015, -0.015], LS = [1, 0.94, 1.06, 0.88, 1.12];
    function pickSpot(s) {
      for (var a = 0; a < DF.length; a++) for (var b = 0; b < LS.length; b++) {
        var f = s.f + DF[a]; if (f < 0.02 || f > 0.98) continue;
        var pt = AR[Math.round(f * (NP - 1))], L = s.L * LS[b];
        var x = pt.p[0] + pt.r[0] * L, z = pt.p[2] + pt.r[2] * L;
        if (clear(x, z, CLR + s.R)) return { pt: pt, L: L, x: x, z: z, y: groundY(pt, L), side: L < 0 ? -1 : 1 };
      }
      return null;
    }
    function frameFor(sp) {
      var yaw = Math.atan2(-sp.side * sp.pt.r[0], -sp.side * sp.pt.r[2]);   /* local +z faces the course */
      return { W: new T.Matrix4().compose(new T.Vector3(sp.x, sp.y, sp.z), new T.Quaternion().setFromAxisAngle(AXY, yaw), ONE) };
    }
    for (var s = 0; s < SPOTS.length; s++) {
      try {
        var sp = pickSpot(SPOTS[s]);
        if (sp) SPOTS[s].fn(frameFor(sp));
      } catch (e) { console.error('glowcave l4 landmark', e); }
    }

    /* flush each bag into one mesh */
    function flush(B, mat) {
      if (!B.P.length) return;
      var g = keep(new T.BufferGeometry());
      g.setAttribute('position', new T.Float32BufferAttribute(B.P, 3));
      g.setAttribute('normal', new T.Float32BufferAttribute(B.N, 3));
      g.setAttribute('color', new T.Float32BufferAttribute(B.C, 3));
      g.setIndex(new T.BufferAttribute(new Uint32Array(B.I), 1));
      var m = new T.Mesh(g, mat); m.frustumCulled = false;
      add(m);
    }
    flush(stB, matSt);
    flush(mtB, matMt);
    flush(crB, matCr);
    flush(glB, matGl);

    /* glow halos: one additive Points object */
    var haloMat = null, gc = glowCanvas();
    if (gc && HP.length) {
      var ht = keep(new T.CanvasTexture(gc));
      var hg = keep(new T.BufferGeometry());
      hg.setAttribute('position', new T.Float32BufferAttribute(HP, 3));
      hg.setAttribute('color', new T.Float32BufferAttribute(HC, 3));
      haloMat = keep(new T.PointsMaterial({ map: ht, vertexColors: true, size: 700, transparent: true, opacity: 0.5, depthWrite: false, blending: T.AdditiveBlending, sizeAttenuation: true }));
      var hp = new T.Points(hg, haloMat); hp.frustumCulled = false; add(hp);
    }

    if (ctx.addAnimated) ctx.addAnimated(function (t) {
      if (disposed) return;
      var kk = 0.95 + 0.05 * Math.sin(t * 1.7);
      matGl.color.setRGB(kk, kk, kk);
      if (haloMat) haloMat.opacity = 0.48 + 0.06 * Math.sin(t * 2.1);
    });

    return function () {
      disposed = true;
      for (var p = 0; p < placed.length; p++) { try { if (placed[p].parent) placed[p].parent.remove(placed[p]); } catch (e) {} }
      placed.length = 0;
      for (var q = 0; q < own.length; q++) { try { own[q].dispose(); } catch (e) {} }
      own.length = 0;
    };
  }
})();
