/* INSIDE A VAN GOGH - detail layer 1: nine hero landmarks seen from far away.
   Wraps the base 'starrynight' theme (theme_starrynight.js) and adds set pieces built from procedural geometry
   (no pack, no textures): a sunflower vase, an easel with a swirl painting and a palette, a windmill with turning
   sails, a cypress grove, a village with a church spire on a hill, six glowing star obelisks, a stone circle,
   a hay-stack field and a twisting swirl column.
   Each landmark sits 4000-13000 units sideways from the course. Its centre is checked against every course point,
   and its footprint is under 1300 units, so it clears the track by 2500 units.
   Each landmark is a group of merged meshes (vertex colours, one shared MeshStandard material), plus a few small
   moving parts (windmill sails, glowing stars). Nothing casts shadows, nothing is allocated per frame, and every
   geometry and material is disposed on teardown. Draw calls: about 16 in total. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null;
  for (var i = 0; i < list.length; i++) if (list[i].id === 'starrynight') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('starrynight l1', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var PI = Math.PI, HW = 16000, LAT0 = 4000, LAT1 = 13000, SLOTS = 9, CLEAR = 2700;
  /* generous horizontal footprint radius of each landmark builder (checked in the smoke test) */
  var RAD = [600, 960, 800, 800, 1250, 960, 1000, 940, 380];

  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  function build(ctx) {
    var T = ctx.THREE || window.THREE, path = ctx.path || [], PL = path.length;
    if (!T || PL < 8 || typeof ctx.add !== 'function') return null;

    var rnd = prng(20417), alive = true, geos = [], mats = [], groups = [], animList = [];
    var UP = new T.Vector3(0, 1, 0), V = new T.Vector3(), E = new T.Euler();

    function G(g) { geos.push(g); return g; }
    function pts(a) { return a.map(function (q) { return new T.Vector2(q[0], q[1]); }); }
    /* local matrix: translate, then orient +Y along dir (or Euler rot), then scale */
    function MX(x, y, z, o) {
      var q = new T.Quaternion(), s = (o && o.s) || [1, 1, 1];
      if (o && o.dir) q.setFromUnitVectors(UP, V.set(o.dir[0], o.dir[1], o.dir[2]).normalize());
      else if (o && o.rot) q.setFromEuler(E.set(o.rot[0], o.rot[1], o.rot[2]));
      return new T.Matrix4().compose(new T.Vector3(x, y, z), q, new T.Vector3(s[0], s[1], s[2]));
    }
    function P(L, g, m, c) { L.push({ g: g, m: m, c: c }); }
    function S(L, a, b, r, c) {
      var d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], len = Math.sqrt(d[0] * d[0] + d[1] * d[1] + d[2] * d[2]);
      P(L, G(new T.CylinderGeometry(r, r, len, 6, 1)), MX((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, { dir: d }), c);
    }
    /* bake a part list into one BufferGeometry (positions, normals, vertex colours with per-triangle paint variation) */
    function bake(L, jit) {
      var pos = [], nor = [], col = [], tmp = new T.Color(), f = 1, k, n, p, g, P_, N_, tint;
      for (p = 0; p < L.length; p++) {
        var src = L[p].g;
        g = src.index ? src.toNonIndexed() : src.clone();
        g.applyMatrix4(L[p].m);
        P_ = g.attributes.position.array; N_ = g.attributes.normal.array;
        n = P_.length / 3; tmp.set(L[p].c); tint = 1 + (rnd() - 0.5) * jit;
        for (k = 0; k < n; k++) {
          if (k % 3 === 0) f = tint * (1 + (rnd() - 0.5) * jit * 0.5);
          pos.push(P_[k * 3], P_[k * 3 + 1], P_[k * 3 + 2]);
          nor.push(N_[k * 3], N_[k * 3 + 1], N_[k * 3 + 2]);
          col.push(Math.min(1, tmp.r * f), Math.min(1, tmp.g * f), Math.min(1, tmp.b * f));
        }
        g.dispose();
      }
      var out = G(new T.BufferGeometry());
      out.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      out.setAttribute('normal', new T.Float32BufferAttribute(nor, 3));
      out.setAttribute('color', new T.Float32BufferAttribute(col, 3));
      return out;
    }
    var paint = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0 });
    var glow = new T.MeshStandardMaterial({ color: 0xffe066, emissive: 0xffc83a, emissiveIntensity: 1.6, roughness: 0.4, metalness: 0 });
    mats.push(paint, glow);
    function mesh(L, jit, mat) { var m = new T.Mesh(bake(L, jit), mat || paint); m.castShadow = false; m.receiveShadow = false; return m; }

    /* ---- 0: sunflowers in a cobalt vase, heads turned toward the course ---- */
    function sunflowers(L, grp) {
      P(L, G(new T.LatheGeometry(pts([[0, 0], [130, 0], [190, 90], [215, 230], [180, 380], [105, 500], [135, 590], [150, 640], [130, 670], [0, 670]]), 20)), MX(0, 0, 0), 0x2b5fb5);
      var petal = G(new T.SphereGeometry(1, 6, 4)), disc = G(new T.CylinderGeometry(150, 150, 34, 20)), heads = 7, top = [0, 660, 0];
      for (var h = 0; h < heads; h++) {
        var a = h / heads * 2 * PI + rnd() * 0.4, R = 120 + rnd() * 180, Y = 930 + rnd() * 380;
        var hd = [Math.cos(a) * R, Y, Math.sin(a) * R];
        S(L, top, hd, 9, 0x5f8f3a);
        var hm = MX(hd[0], hd[1], hd[2], { dir: [hd[0], Y - 160, hd[2]] });
        P(L, disc, hm, 0x5a3414);
        for (var q = 0; q < 14; q++) {
          var th = q / 14 * 2 * PI;
          var pm = new T.Matrix4().compose(new T.Vector3(Math.cos(th) * 185, 0, Math.sin(th) * 185), new T.Quaternion().setFromAxisAngle(UP, -th), new T.Vector3(130, 10, 44));
          P(L, petal, new T.Matrix4().multiplyMatrices(hm, pm), q % 3 ? 0xf2c12e : 0xe8a820);
        }
      }
      grp.add(mesh(L, 0.12));
    }

    /* ---- 1: easel with a swirl painting and a palette on the grass ---- */
    function easel(L, grp) {
      var wood = 0x6b4424, top = [0, 1100, 40], cols = [0xf6d54a, 0x2f63c9, 0x6fc4df, 0xf0a030];
      S(L, top, [-470, 0, 200], 22, wood); S(L, top, [470, 0, 200], 22, wood); S(L, top, [0, 0, -260], 22, wood);
      S(L, [-300, 260, 120], [300, 260, 120], 14, wood);
      P(L, G(new T.BoxGeometry(780, 960, 40)), MX(0, 640, 60), 0xe8dcb0);
      P(L, G(new T.BoxGeometry(800, 30, 60)), MX(0, 1130, 60), wood);
      P(L, G(new T.BoxGeometry(800, 30, 60)), MX(0, 150, 60), wood);
      P(L, G(new T.BoxGeometry(30, 960, 60)), MX(-395, 640, 60), wood);
      P(L, G(new T.BoxGeometry(30, 960, 60)), MX(395, 640, 60), wood);
      var arc = G(new T.TorusGeometry(1, 0.13, 6, 30, 2.6)), dab = G(new T.SphereGeometry(34, 8, 6)), k, cx, cy, rr, sc;
      for (k = 0; k < 9; k++) {
        cx = (rnd() - 0.5) * 560; cy = 300 + rnd() * 700; rr = 70 + rnd() * 90;
        P(L, arc, MX(cx, cy, 84, { rot: [0, 0, rnd() * PI * 2], s: [rr, rr, 1] }), cols[k % cols.length]);
      }
      for (k = 0; k < 16; k++) {
        cx = (rnd() - 0.5) * 680; cy = 200 + rnd() * 880; sc = 0.6 + rnd() * 0.8;
        P(L, dab, MX(cx, cy, 88, { s: [sc, sc, 0.5] }), cols[(k * 3) % cols.length]);
      }
      P(L, G(new T.CylinderGeometry(230, 230, 36, 26)), MX(640, 18, 300), 0x9b6a3a);
      for (k = 0; k < 7; k++) {
        var pa = k / 7 * 2 * PI;
        P(L, dab, MX(640 + Math.cos(pa) * 150, 46, 300 + Math.sin(pa) * 150, { s: [1.1, 0.4, 1.1] }), cols[k % cols.length]);
      }
      grp.add(mesh(L, 0.1));
    }

    /* ---- 2: windmill; the cap turns its sails slowly ---- */
    function windmill(L, grp) {
      P(L, G(new T.CylinderGeometry(190, 250, 900, 18)), MX(0, 450, 0), 0xdcc89a);
      P(L, G(new T.CylinderGeometry(270, 280, 40, 18)), MX(0, 20, 0), 0x9c8a66);
      P(L, G(new T.ConeGeometry(235, 280, 18)), MX(0, 1040, 0), 0x8a4f2b);
      P(L, G(new T.BoxGeometry(130, 210, 30)), MX(0, 105, 250), 0x6b4424);
      P(L, G(new T.BoxGeometry(60, 70, 20)), MX(0, 600, 212), 0x3b4f7a);
      grp.add(mesh(L, 0.1));
      /* sails: cross of two beams, four sail panels; spins about the hub at its own origin */
      var W = [], wood = 0x6b4424, sail = 0xf6ecd0;
      P(W, G(new T.BoxGeometry(50, 1360, 16)), MX(0, 0, 0), wood);
      P(W, G(new T.BoxGeometry(1360, 50, 16)), MX(0, 0, 0), wood);
      P(W, G(new T.BoxGeometry(150, 500, 10)), MX(0, 430, 22), sail);
      P(W, G(new T.BoxGeometry(150, 500, 10)), MX(0, -430, 22), sail);
      P(W, G(new T.BoxGeometry(500, 150, 10)), MX(430, 0, 22), sail);
      P(W, G(new T.BoxGeometry(500, 150, 10)), MX(-430, 0, 22), sail);
      P(W, G(new T.CylinderGeometry(70, 70, 80, 12)), MX(0, 0, 20, { rot: [PI / 2, 0, 0] }), wood);
      var hub = new T.Group();
      hub.position.set(0, 800, 240);
      hub.add(mesh(W, 0.08));
      hub.children[0].userData.noBatch = true;
      grp.add(hub);
      animList.push(function (t) { hub.rotation.z = t * 0.55; });
    }

    /* ---- 3: cypress grove, flame-shaped spindles on the rise ---- */
    function cypress(L, grp) {
      var geo = G(new T.LatheGeometry(pts([[0, 0], [70, 25], [130, 200], [175, 480], [175, 880], [120, 1250], [60, 1600], [0, 1820]]), 14));
      var cols = [0x2d5a3a, 0x3a6b3e, 0x24493a, 0x4a7a3e];
      for (var k = 0; k < 7; k++) {
        var a = rnd() * 2 * PI, R = k === 0 ? 0 : 150 + rnd() * 420, s = 0.85 + rnd() * 0.3;
        P(L, geo, MX(Math.cos(a) * R, 0, Math.sin(a) * R, { s: [s, s * (0.95 + rnd() * 0.2), s] }), cols[k % cols.length]);
      }
      grp.add(mesh(L, 0.12));
    }

    /* ---- 4: village on a rounded hill, church spire at the top ---- */
    function village(L, grp) {
      var hillR = 1200, hc = -300, sy = 0.45;
      function hy(r) { return hc + sy * Math.sqrt(Math.max(0, hillR * hillR - r * r)); }
      P(L, G(new T.SphereGeometry(hillR, 28, 14)), MX(0, hc, 0, { s: [1, sy, 1] }), 0x8fa84e);
      var wall = [0xf4e6b8, 0xf1c7a0, 0xbcd7e8, 0xf2d9a0, 0xe9c9d8], k, a, r, x, z, y0, hw, hh, dd, ry;
      for (k = 0; k < 8; k++) {
        a = k / 8 * 2 * PI + rnd() * 0.3; r = 330 + rnd() * 190; x = Math.cos(a) * r; z = Math.sin(a) * r; y0 = hy(r);
        hw = 110 + rnd() * 40; hh = 110 + rnd() * 40; dd = 120 + rnd() * 40; ry = rnd() * PI / 2;
        P(L, G(new T.BoxGeometry(hw, hh, dd)), MX(x, y0 + hh / 2, z, { rot: [0, ry, 0] }), wall[k % wall.length]);
        P(L, G(new T.ConeGeometry(hw * 0.78, 110, 4)), MX(x, y0 + hh + 55, z, { rot: [0, ry + PI / 4, 0] }), 0xb4553a);
      }
      var cy = hy(0);
      P(L, G(new T.BoxGeometry(170, 420, 170)), MX(0, cy + 210, 0), 0xf2ecdc);
      P(L, G(new T.ConeGeometry(120, 460, 8)), MX(0, cy + 650, 0), 0x2f4f9e);
      P(L, G(new T.BoxGeometry(40, 70, 6)), MX(0, cy + 250, 86), 0x3b4f7a);
      grp.add(mesh(L, 0.1));
    }

    /* ---- 5: six glowing star obelisks on a ring, stars turning above each ---- */
    function obelisks(L, grp) {
      var starGeo = G(new T.OctahedronGeometry(150, 0)), n = 6;
      for (var k = 0; k < n; k++) {
        var a = k / n * 2 * PI, x = Math.cos(a) * 800, z = Math.sin(a) * 800;
        P(L, G(new T.CylinderGeometry(35, 115, 1500, 4)), MX(x, 750, z, { rot: [0, PI / 4, 0] }), 0x1f3f7f);
        P(L, G(new T.BoxGeometry(260, 60, 260)), MX(x, 30, z), 0x3b3a4a);
        var st = new T.Mesh(starGeo, glow), ph = k * 1.1;
        st.position.set(x, 1680, z); st.castShadow = false; st.userData.noBatch = true;
        grp.add(st);
        animList.push((function (m, p) { return function (t) { m.rotation.y = t * 0.6 + p; m.rotation.x = 0.25 * Math.sin(t * 0.8 + p); }; })(st, ph));
      }
      grp.add(mesh(L, 0.08));
    }

    /* ---- 6: stone circle with lintels and an altar stone ---- */
    function stones(L, grp) {
      var n = 10, Rr = 900, H = [], k, a, h, x, z;
      for (k = 0; k < n; k++) {
        a = k / n * 2 * PI; h = 640 + rnd() * 120; x = Math.cos(a) * Rr; z = Math.sin(a) * Rr;
        H.push({ x: x, z: z, h: h });
        P(L, G(new T.BoxGeometry(170, h, 100)), MX(x, h / 2, z, { rot: [0, -a - PI / 2, 0] }), k % 2 ? 0x9ea6c4 : 0xd7c58f);
      }
      for (k = 0; k < n; k += 2) {
        var p1 = H[k], p2 = H[(k + 1) % n], dx = p2.x - p1.x, dz = p2.z - p1.z, len = Math.sqrt(dx * dx + dz * dz);
        P(L, G(new T.BoxGeometry(len + 120, 80, 120)), MX((p1.x + p2.x) / 2, (p1.h + p2.h) / 2 + 40, (p1.z + p2.z) / 2, { rot: [0, Math.atan2(-dz, dx), 0] }), 0xb8a878);
      }
      P(L, G(new T.BoxGeometry(300, 60, 160)), MX(0, 30, 0), 0xb9ab8a);
      grp.add(mesh(L, 0.1));
    }

    /* ---- 7: hay-stack field on a green mound ---- */
    function hay(L, grp) {
      P(L, G(new T.SphereGeometry(900, 22, 10)), MX(0, -60, 0, { s: [1, 0.1, 1] }), 0x7ea04a);
      var xs = [-480, -240, 0, 240, 480], zs = [-240, 0, 240], i, j;
      for (i = 0; i < xs.length; i++) for (j = 0; j < zs.length; j++) {
        var hc = 150 + rnd() * 40, rad = 95 + rnd() * 20, c = (i + j) % 2 ? 0xe0b24a : 0xc98f2e;
        P(L, G(new T.CylinderGeometry(rad * 0.7, rad, hc, 10)), MX(xs[i] + (rnd() - 0.5) * 40, hc / 2 - 20, zs[j]), c);
        P(L, G(new T.ConeGeometry(rad * 1.05, 150, 10)), MX(xs[i], hc + 55, zs[j]), 0xf0c860);
      }
      grp.add(mesh(L, 0.12));
    }

    /* ---- 8: swirl column, rings turning around a dark core ---- */
    function swirl(L, grp) {
      P(L, G(new T.CylinderGeometry(20, 30, 1250, 10)), MX(0, 625, 0), 0x1e3f7a);
      for (var i = 0; i < 48; i++) {
        var a = i * 0.32, y = 40 + i * 24;
        P(L, G(new T.TorusGeometry(180, 24, 6, 20)), MX(Math.cos(a) * 150, y, Math.sin(a) * 150, { rot: [PI / 2, 0, 0] }), i % 2 ? 0x2d5fbf : 0xf6d54a);
      }
      grp.add(mesh(L, 0.08));
    }

    var builders = [sunflowers, easel, windmill, cypress, village, obelisks, stones, hay, swirl];

    /* nearest course point to (x,z), horizontal distance */
    function nearest(x, z) {
      var best = 1e30, bi = 0;
      for (var q = 0; q < PL; q++) {
        var p = path[q].p, dx = x - p[0], dz = z - p[2], d = dx * dx + dz * dz;
        if (d < best) { best = d; bi = q; }
      }
      return { d: Math.sqrt(best), i: bi };
    }

    for (var s = 0; s < SLOTS; s++) {
      var spot = null;
      for (var tr = 0; tr < 80 && !spot; tr++) {
        var idx = Math.min(PL - 1, Math.floor((s + 0.1 + rnd() * 0.8) / SLOTS * PL));
        var pt = path[idx], rl = Math.hypot(pt.r[0], pt.r[2]) || 1, rx = pt.r[0] / rl, rz = pt.r[2] / rl;
        var side = rnd() < 0.5 ? -1 : 1, lat = side * (LAT0 + 600 + rnd() * (LAT1 - LAT0 - 1200));
        var cx = pt.p[0] + rx * lat, cz = pt.p[2] + rz * lat;
        var nb = nearest(cx, cz);
        if (nb.d < LAT0 || nb.d > LAT1 || nb.d - RAD[s] < CLEAR) continue;
        var ref = path[nb.i], latRef = (cx - ref.p[0]) * rx + (cz - ref.p[2]) * rz;
        var gy = ref.p[1] - 1600 - Math.min(600, Math.abs(latRef) / HW * 600) - 30;
        /* face the course: local +Z points from the landmark toward the track */
        var yaw = Math.atan2(-rx * side, -rz * side);
        spot = { x: cx, z: cz, y: gy, yaw: yaw };
      }
      if (!spot) continue;
      var grp = new T.Group();
      grp.position.set(spot.x, spot.y, spot.z);
      grp.rotation.y = spot.yaw + (rnd() - 0.5) * 0.3;
      var L = [];
      builders[s](L, grp, rnd);
      groups.push(grp);
      ctx.add(grp);
    }
    if (!groups.length) return null;

    if (animList.length && typeof ctx.addAnimated === 'function') {
      ctx.addAnimated(function (t) { if (!alive) return; for (var q = 0; q < animList.length; q++) animList[q](t); });
    }

    return function () {
      alive = false;
      groups.forEach(function (g) { if (g.parent) g.parent.remove(g); });
      geos.forEach(function (g) { try { g.dispose(); } catch (e) {} });
      mats.forEach(function (m) { try { m.dispose(); } catch (e) {} });
      groups.length = 0; geos.length = 0; mats.length = 0; animList.length = 0;
    };
  }
})();
