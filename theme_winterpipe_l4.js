/* WINTER GAMES HALFPIPE, detail layer 4: three hero landmarks in the mid and far distance, each with a story.
   Wraps the base 'winterpipe' theme (and layers 1 to 3 through the same chain), so it must load after theme_winterpipe_l3.js.
   - RELAY SUMMIT: a snow-capped crag carrying a lattice radio tower with red and white aviation bands, a dish on a
     bracket with a feed horn, a cabin with a lit window at the top, a stone relay hut on a lower ledge with a sagging
     power line, and a pulsing aviation beacon.
   - FROZEN DAM: a convex arch dam closing a gorge, a frozen reservoir behind it (ice sector between the dam and a
     rock rim), a stepped spillway on the downstream face, four penstocks feeding a lit powerhouse, and two lattice
     transmission pylons with sagging lines.
   - MINE HEADFRAME: a timber headframe over a shaft with a hoist cable, a winch house with lit windows, rails running
     towards the course with rust ore carts, a snow-capped spoil heap, a corrugated shed and a closed-mine sign.
   Built only from procedural geometry (no packs). Every landmark is vertex coloured with per-piece tonal jitter, and the
   rock faces are flat-shaded with snowy tops. All merged into one opaque mesh, one emissive window mesh, one ice mesh
   and one cable LineSegments, plus one beacon mesh. Draw calls: 5 for the layer.
   Placement is checked at runtime against EVERY path point: a landmark's centre must sit at least 2600 units (2D) from
   every path point, plus its own footprint radius, and landmarks never sit within 300 units of each other. The search
   starts at its nominal spot (lateral 14000) and moves along the run and in/out within 11000 to 15500 until it finds one.
   Heights are relative to the valley floor under the course (same rule as the base theme). Nothing is noClear, no
   shadows, nothing is placed in the flight space above the course. Disposed on teardown. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'winterpipe') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('winterpipe l4', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var PI = Math.PI, GDROP = 1600, GSIDE = 600, HW = 16000, CLEAR = 2600, LAT_MIN = 11000, LAT_MAX = 15500, LAT_NOM = 14000;
  var C = {
    rock: 0x5d6b7a, rockDk: 0x46545f, snow: 0xf6fbff, steel: 0xc9d3dd, steelDk: 0x59656f, dark: 0x3c4a58,
    red: 0xd7263d, white: 0xf4f8ff, stone: 0x9aa3ad, roofRed: 0x7d3b3b, slate: 0x3f4b57, concrete: 0xc4ccd5,
    win: 0xffd27a, timber: 0x7a4f2e, timberDk: 0x4a3322, shed: 0x8ea2b2, rust: 0x7a4636, sign: 0xb8322b,
    cream: 0xe9e1cc, ice: 0xffffff, cable: 0x1d2630, concreteDk: 0x9aa7b4
  };

  function rgb(hex) { return [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255]; }
  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  /* cheap value noise from a position, shared by vertices at the same position so rock facets do not crack */
  function hash3(x, y, z, s) { var n = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719 + s * 0.731) * 43758.5453; return n - Math.floor(n); }
  /* valley floor under the course (same rule as the base theme) */
  function gyAt(pt, lat) { return pt.p[1] - GDROP - GSIDE * Math.min(1, Math.abs(lat) / HW); }
  function bag() { return { P: [], N: [], C: [], I: [] }; }

  function build(ctx) {
    var T = ctx.THREE || window.THREE, AR = ctx.path || [], NP = AR.length;
    if (!T || NP < 40) return null;
    var rnd = prng(7741), dead = false, own = [], placed = [], CABLE = [], beaconAt = null;
    function keep(o) { own.push(o); return o; }
    function put(o) { o.frustumCulled = false; o.castShadow = false; o.receiveShadow = false; if (typeof ctx.add === 'function') ctx.add(o); placed.push(o); return o; }

    var AXY = new T.Vector3(0, 1, 0), AXX = new T.Vector3(1, 0, 0), AZ = new T.Vector3(0, 0, 1), ONE = new T.Vector3(1, 1, 1);
    var IDQ = new T.Quaternion();
    function qy(a) { return new T.Quaternion().setFromAxisAngle(AXY, a); }
    function qx(a) { return new T.Quaternion().setFromAxisAngle(AXX, a); }

    /* ---------- materials: one PBR standard material for the solid bag, emissive for windows, physical ice, flat cables */
    var matSolid = keep(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.74, metalness: 0.04, envMapIntensity: 0.9 }));
    var matGlow = keep(new T.MeshStandardMaterial({ vertexColors: true, emissive: 0xffb85c, emissiveIntensity: 0.9, roughness: 0.4, metalness: 0 }));
    var matIce = keep(new T.MeshPhysicalMaterial({ vertexColors: true, color: 0xbfe8ff, roughness: 0.08, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.05, envMapIntensity: 1.2 }));
    var matCable = keep(new T.LineBasicMaterial({ color: C.cable }));
    var matBeacon = keep(new T.MeshBasicMaterial({ color: 0xff4a3a, fog: false }));

    var OP = bag(), GL = bag(), IC = bag();

    /* ---------- geometry helpers: each piece is transformed by a world matrix and merged into a bag ---------- */
    function addGeo(B, geo, M, col) {
      var pos = geo.attributes.position, nor = geo.attributes.normal, ix = geo.index;
      var nm = new T.Matrix3().getNormalMatrix(M), v = new T.Vector3(), n = new T.Vector3();
      var j = 0.93 + 0.14 * rnd(), base = B.P.length / 3, k, cnt = pos.count;
      for (k = 0; k < cnt; k++) {
        v.fromBufferAttribute(pos, k).applyMatrix4(M); B.P.push(v.x, v.y, v.z);
        n.fromBufferAttribute(nor, k).applyMatrix3(nm).normalize(); B.N.push(n.x, n.y, n.z);
        B.C.push(col[0] * j, col[1] * j, col[2] * j);
      }
      if (ix) for (k = 0; k < ix.count; k++) B.I.push(base + ix.getX(k));
      else for (k = 0; k < cnt; k++) B.I.push(base + k);
      geo.dispose();
    }
    /* p: local position [x,y,z], q: quaternion or null, s: scale or null, col: hex */
    function piece(B, W, geo, p, q, s, col) {
      var L = new T.Matrix4().compose(new T.Vector3(p[0], p[1], p[2]), q || IDQ, s ? new T.Vector3(s[0], s[1], s[2]) : ONE);
      addGeo(B, geo, new T.Matrix4().multiplyMatrices(W, L), rgb(col));
    }
    /* box stick from a to b (struts, rails, legs, beams) */
    function beam(B, W, a, b, w, h, col) {
      var d = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), len = d.length();
      if (len < 1e-3) return;
      var q = new T.Quaternion().setFromUnitVectors(AZ, d.normalize());
      piece(B, W, new T.BoxGeometry(w, h, len), [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], q, null, col);
    }
    /* round pipe from a to b (penstocks, poles) */
    function cyl(B, W, a, b, r, col, seg) {
      var d = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), len = d.length();
      if (len < 1e-3) return;
      var q = new T.Quaternion().setFromUnitVectors(AXY, d.normalize());
      piece(B, W, new T.CylinderGeometry(r, r, len, seg || 12), [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], q, null, col);
    }
    function box(B, W, p, w, h, d, col, yaw) { piece(B, W, new T.BoxGeometry(w, h, d), p, yaw ? qy(yaw) : null, null, col); }
    /* flat-shaded triangles with outward normals (ref is a point inside the shape) */
    function triGeo(tris, ref) {
      var P = [], N = [], t, a, b, c, u, v, n, l, cx, cy, cz;
      for (t = 0; t < tris.length; t++) {
        a = tris[t][0]; b = tris[t][1]; c = tris[t][2];
        u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
        n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
        l = Math.sqrt(n[0] * n[0] + n[1] * n[1] + n[2] * n[2]) || 1; n = [n[0] / l, n[1] / l, n[2] / l];
        cx = (a[0] + b[0] + c[0]) / 3 - ref[0]; cy = (a[1] + b[1] + c[1]) / 3 - ref[1]; cz = (a[2] + b[2] + c[2]) / 3 - ref[2];
        if (n[0] * cx + n[1] * cy + n[2] * cz < 0) n = [-n[0], -n[1], -n[2]];
        P.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
        N.push(n[0], n[1], n[2], n[0], n[1], n[2], n[0], n[1], n[2]);
      }
      var g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
      g.setAttribute('normal', new T.Float32BufferAttribute(N, 3));
      return g;
    }
    /* gable roof, ridge along z, eaves at y = 0 */
    function roofTris(w, d, h) {
      var a = [-w / 2, 0, -d / 2], b = [w / 2, 0, -d / 2], c = [w / 2, 0, d / 2], e = [-w / 2, 0, d / 2];
      var p1 = [0, h, -d / 2], p2 = [0, h, d / 2];
      return [[b, c, p2], [b, p2, p1], [a, p1, p2], [a, p2, e], [a, b, p1], [c, e, p2]];
    }
    function roof(B, W, p, w, d, h, col) { piece(B, W, triGeo(roofTris(w, d, h), [0, 12, 0]), p, null, null, col); }
    /* sagging cable between two local points, appended as line segments in world space */
    function cable(W, a, b, sag, n) {
      var prev = null, k, t, v;
      for (k = 0; k <= n; k++) {
        t = k / n;
        v = new T.Vector3(a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - sag * Math.sin(PI * t), a[2] + (b[2] - a[2]) * t).applyMatrix4(W);
        if (prev) CABLE.push(prev.x, prev.y, prev.z, v.x, v.y, v.z);
        prev = v;
      }
    }
    /* faceted rock: displaced icosahedron, flat triangles, snow on the upward facing upper faces */
    function addRock(B, M, geo, baseC, snowC) {
      var pos = geo.attributes.position, n = pos.count, t, j, cen = new T.Vector3().setFromMatrixPosition(M);
      var lp = [], wp = [], ln, lc, wn, wc, col, jit;
      for (t = 0; t + 2 < n; t += 3) {
        lp = [new T.Vector3().fromBufferAttribute(pos, t), new T.Vector3().fromBufferAttribute(pos, t + 1), new T.Vector3().fromBufferAttribute(pos, t + 2)];
        ln = new T.Vector3().subVectors(lp[1], lp[0]).cross(new T.Vector3().subVectors(lp[2], lp[0])).normalize();
        lc = new T.Vector3().add(lp[0]).add(lp[1]).add(lp[2]).multiplyScalar(1 / 3);
        if (ln.dot(lc) < 0) ln.negate();
        col = (lc.y > 0.2 && ln.y > 0.5) ? snowC : baseC;
        jit = 0.9 + 0.18 * rnd();
        wp = [lp[0].clone().applyMatrix4(M), lp[1].clone().applyMatrix4(M), lp[2].clone().applyMatrix4(M)];
        wn = new T.Vector3().subVectors(wp[1], wp[0]).cross(new T.Vector3().subVectors(wp[2], wp[0])).normalize();
        wc = new T.Vector3().add(wp[0]).add(wp[1]).add(wp[2]).multiplyScalar(1 / 3);
        if (wn.dot(new T.Vector3().subVectors(wc, cen)) < 0) wn.negate();
        for (j = 0; j < 3; j++) {
          B.P.push(wp[j].x, wp[j].y, wp[j].z); B.N.push(wn.x, wn.y, wn.z);
          B.C.push(col[0] * jit, col[1] * jit, col[2] * jit); B.I.push(B.P.length / 3 - 1);
        }
      }
    }
    function rock(B, W, p, sc, yaw, seed, baseC, snowC) {
      var geo = new T.IcosahedronGeometry(1, 1), pos = geo.attributes.position, k, x, y, z, d;
      for (k = 0; k < pos.count; k++) {
        x = pos.getX(k); y = pos.getY(k); z = pos.getZ(k);
        d = 0.84 + 0.3 * hash3(x, y, z, seed);
        pos.setXYZ(k, x * d, y * d, z * d);
      }
      var L = new T.Matrix4().compose(new T.Vector3(p[0], p[1], p[2]), qy(yaw), new T.Vector3(sc[0], sc[1], sc[2]));
      addRock(B, new T.Matrix4().multiplyMatrices(W, L), geo, rgb(baseC), rgb(snowC));
      geo.dispose();
    }

    /* ---------- hero 1: relay summit, lattice radio tower on a snowy crag ---------- */
    function heroRelay(W) {
      var H = 3550, B0 = 1150, RB = 300, RT = 70, BANDS = 9, cs = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
      var b, k, t, y, w, col, ring = [];
      /* crag: a main summit with shoulders and a lower bluff towards the course */
      rock(OP, W, [0, 300, 0], [1500, 900, 1300], 0.4, 11, C.rock, C.snow);
      rock(OP, W, [-900, 120, 300], [900, 500, 800], 1.1, 23, C.rockDk, C.snow);
      rock(OP, W, [980, 100, -200], [800, 420, 700], 2.0, 37, C.rock, C.snow);
      rock(OP, W, [330, 60, 760], [720, 300, 520], 0.8, 41, C.rockDk, C.snow);
      rock(OP, W, [-1500, 40, -600], [700, 260, 650], 0.2, 53, C.rockDk, C.snow);
      /* lattice tower: four legs tapering to the cabin, struts and diagonals per band, red and white bands */
      for (k = 0; k < 4; k++) beam(OP, W, [cs[k][0] * RB, B0, cs[k][1] * RB], [cs[k][0] * RT, H, cs[k][1] * RT], 44, 44, C.steel);
      for (b = 0; b <= BANDS; b++) {
        t = b / BANDS; y = B0 + (H - B0) * t; w = RB + (RT - RB) * t;
        ring.push([[cs[0][0] * w, y, cs[0][1] * w], [cs[1][0] * w, y, cs[1][1] * w], [cs[2][0] * w, y, cs[2][1] * w], [cs[3][0] * w, y, cs[3][1] * w]]);
      }
      for (b = 0; b <= BANDS; b++) {
        col = (b % 2) ? C.white : C.red;
        for (k = 0; k < 4; k++) {
          beam(OP, W, ring[b][k], ring[b][(k + 1) % 4], 30, 30, col);
          if (b < BANDS) beam(OP, W, ring[b][k], ring[b + 1][(k + 1) % 4], 24, 24, col);
        }
      }
      /* observation cabin on a railed platform, with a lit window and a pitched roof */
      box(OP, W, [0, 2420, 0], 300, 36, 300, C.dark);
      for (k = 0; k < 4; k++) {
        beam(OP, W, [cs[k][0] * 150, 2438, cs[k][1] * 150], [cs[k][0] * 150, 2530, cs[k][1] * 150], 14, 14, C.dark);
        beam(OP, W, [cs[k][0] * 150, 2530, cs[k][1] * 150], [cs[(k + 1) % 4][0] * 150, 2530, cs[(k + 1) % 4][1] * 150], 14, 14, C.dark);
      }
      box(OP, W, [0, 2498, 0], 200, 120, 200, C.cream);
      roof(OP, W, [0, 2558, 0], 230, 230, 80, C.roofRed);
      piece(GL, W, new T.BoxGeometry(150, 60, 4), [0, 2500, 102], null, null, C.win);
      beam(OP, W, [0, 2638, 0], [0, 2700, 0], 20, 20, C.steel);
      beaconAt = new T.Vector3(0, 2722, 0).applyMatrix4(W);
      /* dish on a bracket off the tower, facing the course, with a feed horn */
      beam(OP, W, [190, 2250, 190], [200, 2200, 280], 30, 30, C.steel);
      piece(OP, W, new T.CylinderGeometry(250, 250, 40, 24), [200, 2200, 300], qx(PI / 2), null, C.white);
      beam(OP, W, [200, 2200, 300], [200, 2200, 460], 24, 24, C.steel);
      /* relay hut on a lower ledge: stone walls, roof, chimney, lit windows and a door */
      var hx = -900, hy = 620, hz = 300;
      box(OP, W, [hx, hy + 110, hz], 340, 220, 300, C.stone);
      roof(OP, W, [hx, hy + 220, hz], 380, 330, 140, C.roofRed);
      box(OP, W, [hx + 100, hy + 330, hz - 60], 40, 160, 40, C.slate);
      piece(GL, W, new T.BoxGeometry(70, 90, 4), [hx - 90, hy + 120, hz + 152], null, null, C.win);
      piece(GL, W, new T.BoxGeometry(70, 90, 4), [hx + 90, hy + 120, hz + 152], null, null, C.win);
      box(OP, W, [hx + 10, hy + 100, hz + 152], 60, 120, 4, C.timberDk);
      /* power line from the chimney up to a tower leg */
      cable(W, [hx + 100, hy + 490, hz - 60], [-270, 1450, 270], 60, 16);
    }

    /* ---------- hero 2: convex arch dam with a frozen reservoir behind it, powerhouse and pylons ---------- */
    function heroDam(W) {
      var RA = 2100, CZ = 1500, NSEG = 12, A0 = -0.62, A1 = 0.62, k, a, x, z, x0, z0, x1, z1, px, pz, wall;
      /* frozen reservoir: an ice sector between the dam's upstream face and a radius 3800 rim, fenced by rock */
      piece(IC, W, new T.RingGeometry(2000, 3800, 40, 1, PI / 2 - 0.62, 1.24), [0, 418, CZ], qx(-PI / 2), null, C.ice);
      for (k = 0; k <= 9; k++) {
        a = -0.7 + 1.4 * k / 9;
        x = Math.sin(a) * 3900; z = CZ - Math.cos(a) * 3900;
        rock(OP, W, [x, 240, z], [820, 620 + 300 * rnd(), 820], a, 61 + k, (k % 2) ? C.rock : C.rockDk, C.snow);
      }
      for (k = 0; k <= 5; k++) {
        for (wall = -1; wall <= 1; wall += 2) {
          var s = k / 5;
          x = wall * (1150 + 850 * s); z = -209 - 1380 * s;
          rock(OP, W, [x, 240, z], [760, 560 + 280 * rnd(), 760], wall * 0.5, 91 + k * 2 + (wall > 0 ? 1 : 0), (k % 2) ? C.rockDk : C.rock, C.snow);
        }
      }
      /* arch dam: twelve convex blocks along a radius 2100 arc, bowing upstream, with a crest walk and rails */
      for (k = 0; k < NSEG; k++) {
        a = A0 + (A1 - A0) * k / NSEG; x0 = RA * Math.sin(a); z0 = CZ - RA * Math.cos(a);
        a = A0 + (A1 - A0) * (k + 1) / NSEG; x1 = RA * Math.sin(a); z1 = CZ - RA * Math.cos(a);
        beam(OP, W, [x0, 300, z0], [x1, 300, z1], 240, 600, C.concrete);
        beam(OP, W, [x0, 620, z0], [x1, 620, z1], 300, 40, C.stone);
        if (k % 2 === 0) {
          cyl(OP, W, [x0, 620, z0], [x0, 790, z0], 9, C.steel, 6);
        }
      }
      for (k = 0; k < NSEG; k++) {
        a = A0 + (A1 - A0) * k / NSEG; x0 = RA * Math.sin(a); z0 = CZ - RA * Math.cos(a);
        a = A0 + (A1 - A0) * (k + 1) / NSEG; x1 = RA * Math.sin(a); z1 = CZ - RA * Math.cos(a);
        beam(OP, W, [x0, 790, z0], [x1, 790, z1], 12, 12, C.steel);
      }
      /* stepped spillway on the downstream face, dropping towards the course */
      for (k = 0; k < 9; k++) {
        piece(OP, W, new T.BoxGeometry(520, 66, 90), [0, 600 - 66 * k - 33, -480 + 90 * k + 45], null, null, C.concreteDk);
      }
      /* four penstocks from the crest down the face into the powerhouse roof */
      var XS = [-800, -600, 600, 800];
      for (k = 0; k < XS.length; k++) {
        px = XS[k]; pz = CZ - Math.sqrt(1980 * 1980 - px * px) + 60;
        cyl(OP, W, [px, 560, pz], [px, 420, 680], 105, C.steel, 12);
      }
      /* powerhouse: concrete hall, flat roof slab, six lit windows and a big steel door */
      box(OP, W, [0, 200, 900], 1800, 400, 440, C.concrete);
      box(OP, W, [0, 418, 900], 1840, 36, 480, C.dark);
      for (k = -2.5; k <= 2.5; k += 1) piece(GL, W, new T.BoxGeometry(120, 150, 4), [k * 300, 230, 1122], null, null, C.win);
      box(OP, W, [0, 110, 1123], 200, 220, 4, C.steelDk);
      /* two lattice transmission pylons either side, with crossarms and two sagging lines between them */
      var PX = [-1900, 1900], PZ = 1250, H = 1500, s, lv, ex;
      for (s = 0; s < PX.length; s++) {
        var cx = PX[s], sx, sz, c = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
        for (k = 0; k < 4; k++) beam(OP, W, [cx + c[k][0] * 260, 0, PZ + c[k][1] * 260], [cx + c[k][0] * 40, H, PZ + c[k][1] * 40], 38, 38, C.steel);
        for (lv = 0; lv < 2; lv++) {
          var yy = H * (lv ? 0.6 : 0.9);
          beam(OP, W, [cx - 300, yy, PZ], [cx + 300, yy, PZ], 40, 40, C.steel);
        }
      }
      for (lv = 0; lv < 2; lv++) {
        ex = H * (lv ? 0.6 : 0.9);
        cable(W, [-1600, ex, PZ], [1600, ex, PZ], 160, 14);
      }
    }

    /* ---------- hero 3: timber mine headframe over a shaft, rails and ore carts, closed for the games ---------- */
    function heroMine(W) {
      var H = 1900, k, y, w, zh, LV = [500, 1100, 1600];
      /* headframe: four timber legs leaning in, with cross members at three levels */
      for (k = 0; k < 4; k++) {
        var sx = (k & 1) ? 1 : -1, sz = (k & 2) ? 1 : -1;
        beam(OP, W, [sx * 560, 0, sz * 140], [sx * 200, H, sz * 70], 60, 60, C.timber);
      }
      for (k = 0; k < LV.length; k++) {
        y = LV[k]; w = 560 - 360 * y / H; zh = 140 - 70 * y / H;
        beam(OP, W, [-w, y, -zh], [w, y, -zh], 40, 40, C.timberDk);
        beam(OP, W, [-w, y, zh], [w, y, zh], 40, 40, C.timberDk);
        beam(OP, W, [-w, y, -zh], [-w, y, zh], 40, 40, C.timberDk);
        beam(OP, W, [w, y, -zh], [w, y, zh], 40, 40, C.timberDk);
      }
      /* top house with a gable roof and a sheave wheel on the course side, with a hoist cable down the shaft */
      box(OP, W, [0, 2050, 0], 460, 300, 300, C.timber);
      roof(OP, W, [0, 2200, 0], 500, 350, 150, C.slate);
      piece(OP, W, new T.CylinderGeometry(150, 150, 60, 20), [0, 1850, 260], qx(PI / 2), null, C.steelDk);
      cable(W, [0, 1850, 260], [0, 120, 260], 0, 8);
      /* winch house beside the shaft with three lit windows facing the course */
      box(OP, W, [360, 170, 380], 620, 340, 440, C.timber);
      roof(OP, W, [360, 340, 380], 660, 480, 160, C.slate);
      for (k = -1; k <= 1; k++) piece(GL, W, new T.BoxGeometry(90, 110, 4), [360 + k * 200, 180, 602], null, null, C.win);
      /* rails running towards the course, with ties and two rust ore carts snowed over on top */
      for (k = 0; k < 15; k++) {
        var tz = 540 + k * 110;
        box(OP, W, [0, 10, tz], 260, 12, 20, C.timberDk);
      }
      beam(OP, W, [-70, 20, 520], [-70, 20, 1700], 14, 18, C.steelDk);
      beam(OP, W, [70, 20, 520], [70, 20, 1700], 14, 18, C.steelDk);
      box(OP, W, [0, 110, 900], 230, 150, 190, C.rust);
      box(OP, W, [0, 190, 900], 240, 26, 200, C.white);
      box(OP, W, [0, 110, 1300], 230, 150, 190, C.rust);
      box(OP, W, [0, 190, 1300], 240, 26, 200, C.white);
      /* spoil heap, corrugated shed and a closed-mine sign on posts */
      rock(OP, W, [-520, 120, 420], [680, 360, 620], 0.4, 71, C.rockDk, C.snow);
      rock(OP, W, [-240, 60, 640], [420, 220, 380], 1.2, 73, C.rock, C.snow);
      box(OP, W, [-700, 130, -300], 520, 260, 300, C.shed);
      box(OP, W, [-700, 262, -300], 540, 24, 320, C.slate);
      box(OP, W, [700, 330, -200], 360, 200, 12, C.sign);
      beam(OP, W, [540, 0, -200], [540, 330, -200], 18, 18, C.timberDk);
      beam(OP, W, [860, 0, -200], [860, 330, -200], 18, 18, C.timberDk);
      /* lamp pole at the shaft with a glowing lamp head */
      beam(OP, W, [-220, 0, -500], [-220, 520, -500], 22, 22, C.steelDk);
      piece(GL, W, new T.BoxGeometry(60, 40, 60), [-220, 540, -500], null, null, C.win);
    }

    /* ---------- placement: nearest acceptable spot to the nominal one, clear of every path point ---------- */
    function clearOf(x, z, R) {
      var lim = (CLEAR + R) * (CLEAR + R), j, dx, dz;
      for (j = 0; j < NP; j++) { dx = x - AR[j].p[0]; dz = z - AR[j].p[2]; if (dx * dx + dz * dz < lim) return false; }
      return true;
    }
    function findSpot(f, side, R, others) {
      var offs = [0, 0.01, -0.01, 0.02, -0.02, 0.03, -0.03, 0.05, -0.05, 0.08, -0.08], dls = [0], k, q, idx, pt, lat, x, z, o, ok;
      for (q = 250; q <= 3000; q += 250) { dls.push(q); dls.push(-q); }
      for (k = 0; k < offs.length; k++) {
        idx = Math.max(0, Math.min(NP - 1, Math.round((f + offs[k]) * (NP - 1))));
        pt = AR[idx];
        for (q = 0; q < dls.length; q++) {
          lat = side * (LAT_NOM + dls[q]);
          if (Math.abs(lat) < LAT_MIN || Math.abs(lat) > LAT_MAX) continue;
          x = pt.p[0] + pt.r[0] * lat; z = pt.p[2] + pt.r[2] * lat;
          if (!clearOf(x, z, R)) continue;
          ok = true;
          for (o = 0; o < others.length; o++) if (Math.hypot(x - others[o].x, z - others[o].z) < R + others[o].R + 300) { ok = false; break; }
          if (!ok) continue;
          return { x: x, y: gyAt(pt, lat), z: z, yaw: Math.atan2(-side * pt.r[0], -side * pt.r[2]) };
        }
      }
      return null;
    }

    var heroes = [
      { fn: heroRelay, f: 0.62, side: -1, R: 2600, name: 'relay summit' },
      { fn: heroDam, f: 0.62, side: 1, R: 3950, name: 'frozen dam' },
      { fn: heroMine, f: 0.32, side: -1, R: 2300, name: 'mine headframe' }
    ];
    var spots = [], h, s2, Wm, cnt = 0;
    for (h = 0; h < heroes.length; h++) {
      s2 = findSpot(heroes[h].f, heroes[h].side, heroes[h].R, spots);
      if (!s2) { console.warn('winterpipe l4: no clear spot for ' + heroes[h].name); continue; }
      spots.push({ x: s2.x, z: s2.z, R: heroes[h].R });
      Wm = new T.Matrix4().compose(new T.Vector3(s2.x, s2.y, s2.z), new T.Quaternion().setFromAxisAngle(AXY, s2.yaw), ONE);
      heroes[h].fn(Wm);
      cnt++;
    }
    if (!cnt) return null;

    /* ---------- one merged mesh per material (plus cable lines and the beacon) ---------- */
    function mesh(B, mat) {
      if (!B.P.length) return null;
      var g = keep(new T.BufferGeometry());
      g.setAttribute('position', new T.Float32BufferAttribute(B.P, 3));
      g.setAttribute('normal', new T.Float32BufferAttribute(B.N, 3));
      g.setAttribute('color', new T.Float32BufferAttribute(B.C, 3));
      g.setIndex(B.I);
      return put(new T.Mesh(g, mat));
    }
    mesh(OP, matSolid);
    mesh(GL, matGlow);
    mesh(IC, matIce);
    if (CABLE.length) {
      var cg = keep(new T.BufferGeometry());
      cg.setAttribute('position', new T.Float32BufferAttribute(CABLE, 3));
      put(new T.LineSegments(cg, matCable));
    }
    if (beaconAt) {
      var bm = put(new T.Mesh(keep(new T.SphereGeometry(70, 12, 8)), matBeacon));
      bm.position.copy(beaconAt);
      /* aviation beacon pulses slowly; reuses one colour object, no per-frame allocation */
      if (typeof ctx.addAnimated === 'function') ctx.addAnimated(function (t) {
        if (dead) return;
        var p = 0.5 + 0.5 * Math.sin(t * 2.4);
        matBeacon.color.setRGB(0.35 + 0.65 * p, 0.1 + 0.1 * p, 0.1);
      });
    }

    return function () {
      dead = true;
      for (var p = 0; p < placed.length; p++) { try { if (placed[p].parent) placed[p].parent.remove(placed[p]); } catch (e) {} }
      placed.length = 0;
      for (var q = 0; q < own.length; q++) { try { if (own[q] && own[q].dispose) own[q].dispose(); } catch (e) {} }
      own.length = 0;
    };
  }
})();
