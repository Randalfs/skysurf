/* GLOWING CAVERN - layer 1: hero landmarks / points of interest.
   Wraps the base 'glowcave' theme (theme_glowcave.js) and adds eight set pieces seen from far, 4000-14000 units sideways
   of the course, spread along the whole run:
     amethyst monument (crystal ring), giant glowing mushroom grove, mine headframe with rails and cart,
     timber mine gate with rails running through it, stalagmite cathedral with glowing bands, plank bridge between
     stone pillars, stepped crystal shrine, lantern rune ring with a pedestal crystal.
   Procedural parts are merged into one opaque and one emissive vertex-coloured mesh; repeated pack models
   (NatureKit, nature/pack_glowcave.js) are drawn as one InstancedMesh per model id; glow halos are one Points object.
   Draw calls: 2 merged meshes + about 12 instanced pack meshes + 1 halo Points. No shadows, no per-frame allocations,
   everything disposed when the theme is torn down. Nothing sits within 2600 units (xz) of any track point plus the
   footprint radius, and nothing is in the flight space above the course. Heights are relative to the nearby path
   point (the course descends). */
(function () {
  var list = window.ThemePack || [];
  var base = null;
  for (var i = 0; i < list.length; i++) if (list[i].id === 'glowcave') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx);
    var d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('glowcave l1', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var PACK = 'glowcave', PI = Math.PI, TAU = PI * 2, HW = 16000, DROP = 1600, CLR = 2600;
  var GLOW_IDS = { amethBig: 1, amethGroup1: 1, amethGroup2: 1, mushRedGroup: 1, mushTanGroup: 1, flyAgaric: 1 };
  /* placement search: small shifts of the course fraction and lateral distance until the site is clear */
  var CAND_DF = [0, 0.006, -0.006, 0.012, -0.012, 0.02, -0.02, 0.03, -0.03];
  var CAND_LS = [1, 0.95, 1.05, 1.12, 0.9];

  function call(ctx, name) {
    var a = Array.prototype.slice.call(arguments, 2);
    try { if (ctx && typeof ctx[name] === 'function') return ctx[name].apply(ctx, a); } catch (e) {}
  }
  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function rgb(hex, mul) {
    mul = mul == null ? 1 : mul;
    /* THREE.Color converts sRGB hex to linear (renderer runs with ColorManagement + SRGB output) */
    var c = new window.THREE.Color(hex);
    return [c.r * mul, c.g * mul, c.b * mul];
  }
  function cv(w, h) {
    try { var c = document.createElement('canvas'); c.width = w; c.height = h; var g = c.getContext('2d'); return g ? { c: c, g: g } : null; } catch (e) { return null; }
  }
  function glowCanvas() {
    var o = cv(64, 64); if (!o) return null;
    var rg = o.g.createRadialGradient(32, 32, 0, 32, 32, 32);
    rg.addColorStop(0, 'rgba(255,255,255,1)'); rg.addColorStop(0.35, 'rgba(255,255,255,0.45)'); rg.addColorStop(1, 'rgba(255,255,255,0)');
    o.g.fillStyle = rg; o.g.fillRect(0, 0, 64, 64);
    return o.c;
  }
  /* same floor rule as the base theme: the ground sits DROP under the run and sinks a little toward the far edges */
  function groundY(pt, L) { return pt.p[1] - DROP - Math.min(1, Math.abs(L) / HW) * 600; }

  /* uniform grid over the course points; clear(x, z, need) is true when no track point is closer than need (xz) */
  function makeClear(AR) {
    var C = 2700, map = new Map(), i;
    function key(ix, iz) { return ix * 100003 + iz; }
    for (i = 0; i < AR.length; i++) {
      var p = AR[i].p, k = key(Math.floor(p[0] / C), Math.floor(p[2] / C)), a = map.get(k);
      if (!a) map.set(k, a = []);
      a.push(p[0], p[2]);
    }
    return function (x, z, need) {
      var n2 = need * need, ix = Math.floor(x / C), iz = Math.floor(z / C), a, b, j, arr, dx, dz;
      for (a = -2; a <= 2; a++) for (b = -2; b <= 2; b++) {
        arr = map.get(key(ix + a, iz + b)); if (!arr) continue;
        for (j = 0; j < arr.length; j += 2) { dx = arr[j] - x; dz = arr[j + 1] - z; if (dx * dx + dz * dz < n2) return false; }
      }
      return true;
    };
  }

  function build(ctx) {
    var T = ctx.THREE || window.THREE, AR = ctx.path || [], NP = AR.length, NK = window.NatureKit;
    if (!T || !NK || !NK.geometry || NP < 40) return null;

    var rnd = prng(4242), disposed = false, own = [], placed = [];
    function keep(o) { own.push(o); return o; }
    function add(o) { ctx.add(o); placed.push(o); return o; }
    function bag() { return { P: [], N: [], C: [], I: [] }; }

    var AXY = new T.Vector3(0, 1, 0), AZ = new T.Vector3(0, 0, 1), ONE = new T.Vector3(1, 1, 1);
    var clear = makeClear(AR);
    var OP = bag(), EM = bag();     /* opaque (lit) and emissive (unlit, bloom) vertex-coloured bags */
    var PK = {}, HP = [], HC = [];  /* pack instance lists by model id; halo positions and colours */

    /* ---------- materials (PBR where it matters, shared by every instance) */
    var matOP = keep(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.05, envMapIntensity: 0.9, side: T.DoubleSide }));
    var matEM = keep(new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide }));
    var matPack = keep(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.0, envMapIntensity: 1.0 }));
    var matPackGlow = keep(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, metalness: 0.0, emissive: 0x14c8b6, emissiveIntensity: 0.35 }));

    /* ---------- unit geometries (never disposed inside addGeo; freed on teardown) */
    var U = {
      box: keep(new T.BoxGeometry(1, 1, 1)),
      cyl: keep(new T.CylinderGeometry(1, 1, 1, 14, 1, false)),
      cone: keep(new T.ConeGeometry(1, 1, 6, 1, false)),
      hex: keep(new T.CylinderGeometry(1, 1, 1, 6, 1, false)),
      dome: keep(new T.SphereGeometry(1, 22, 10, 0, TAU, 0, PI / 2)),
      taper: (function () { var g = new T.CylinderGeometry(0.12, 1, 1, 10, 4, false); g.translate(0, 0.5, 0); return keep(g); })(),
      ring: keep(new T.RingGeometry(0.94, 1, 48, 1)),
      disc: keep(new T.CircleGeometry(1, 40)),
      torus: keep(new T.TorusGeometry(1, 0.06, 8, 36))
    };

    /* merge one geometry into a bag with its own matrix (setup time only) */
    function addGeo(B, geo, M, col) {
      var pos = geo.attributes.position, nor = geo.attributes.normal, ix = geo.index;
      var nm = new T.Matrix3().getNormalMatrix(M), v = new T.Vector3(), n = new T.Vector3();
      var first = B.P.length / 3, k, cnt = pos.count;
      for (k = 0; k < cnt; k++) {
        v.fromBufferAttribute(pos, k).applyMatrix4(M); B.P.push(v.x, v.y, v.z);
        n.fromBufferAttribute(nor, k).applyMatrix3(nm).normalize(); B.N.push(n.x, n.y, n.z);
        B.C.push(col[0], col[1], col[2]);
      }
      if (ix) for (k = 0; k < ix.count; k++) B.I.push(first + ix.getX(k));
      else for (k = 0; k < cnt; k++) B.I.push(first + k);
    }
    /* put one unit geometry at local (x,y,z) with scale, colour and rotation, inside frame F */
    function put(B, geo, F, x, y, z, sx, sy, sz, hex, mul, rx, ry, rz) {
      var q = new T.Quaternion().setFromEuler(new T.Euler(rx || 0, ry || 0, rz || 0));
      var Lm = new T.Matrix4().compose(new T.Vector3(x, y, z), q, new T.Vector3(sx, sy, sz));
      addGeo(B, geo, new T.Matrix4().multiplyMatrices(F.W, Lm), rgb(hex, mul));
    }
    /* stick from a to b with square-ish section w x hgt (struts, legs, braces) */
    function beam(B, F, a, b, w, hgt, hex) {
      var d = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), len = d.length();
      if (len < 1e-3) return;
      var q = new T.Quaternion().setFromUnitVectors(AZ, d.normalize());
      var Lm = new T.Matrix4().compose(new T.Vector3((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), q, new T.Vector3(w, hgt, len));
      addGeo(B, U.box, new T.Matrix4().multiplyMatrices(F.W, Lm), rgb(hex, 1));
    }
    /* unit crystal: hex prism 0..h with a pointed cap; w is the radius, h the height */
    function crystal(F, x, y, z, w, h, hex, mul) {
      var ry = rnd() * TAU;
      put(EM, U.hex, F, x, y + h * 0.5, z, w, h, w, hex, mul, 0, ry, 0);
      put(EM, U.cone, F, x, y + h * 1.175, z, w, h * 0.35, w, hex, mul * 1.15, 0, ry, 0);
    }
    /* one pack model at a local spot; H is its world height; glowing ids go to the emissive-tinted material */
    function packAt(F, id, x, y, z, H, yaw) {
      var g = NK.geometry(PACK, id); if (!g) return;
      var s = H / Math.max(0.0001, g.userData.h);
      var Lm = new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromAxisAngle(AXY, yaw || 0), new T.Vector3(s, s, s));
      var pb = PK[id];
      if (!pb) pb = PK[id] = { g: g, mat: GLOW_IDS[id] ? matPackGlow : matPack, list: [] };
      pb.list.push(new T.Matrix4().multiplyMatrices(F.W, Lm));
    }
    /* light halo at a local spot (one Points object for all halos) */
    function halo(F, x, y, z, hex, k) {
      var v = new T.Vector3(x, y, z).applyMatrix4(F.W), c = rgb(hex, k);
      HP.push(v.x, v.y, v.z); HC.push(c[0], c[1], c[2]);
    }

    /* ---------- 1. amethyst monument: big amethyst, pack clusters, ring of teal and amber crystals on a glowing pool */
    function buildAmethyst(F) {
      var k, a, cx, cz, h, hex;
      put(EM, U.disc, F, 0, 6, 0, 900, 900, 1, 0x1fb5a6, 0.5, -PI / 2);
      packAt(F, 'amethBig', 0, 0, 0, 900, rnd() * TAU);
      for (k = 0; k < 4; k++) { a = k * PI / 2 + 0.4; packAt(F, 'amethGroup2', Math.cos(a) * 560, 0, Math.sin(a) * 560, 520 + rnd() * 120, a); }
      for (k = 0; k < 3; k++) { a = k * 2.1 + 1; packAt(F, 'amethGroup1', Math.cos(a) * 380, 0, Math.sin(a) * 380, 300 + rnd() * 60, a); }
      for (k = 0; k < 8; k++) {
        a = k / 8 * TAU; cx = Math.cos(a) * 820; cz = Math.sin(a) * 820;
        h = 420 + rnd() * 300; hex = k % 2 ? 0xffb050 : 0x5ff0e0;
        crystal(F, cx, 0, cz, 60 + rnd() * 30, h, hex, 1.1);
        halo(F, cx, h, cz, hex, 0.7);
      }
      halo(F, 0, 520, 0, 0x5ff0e0, 1.0);
    }

    /* ---------- 2. giant mushroom grove: five glowing-gilled caps of different sizes */
    function buildMushrooms(F) {
      var M = [[0, 0, 1500, 0xc94a3a], [-520, 300, 1100, 0x3fcfbf], [480, -380, 1250, 0xe89a4a], [-230, -640, 900, 0x3fcfbf], [620, 420, 950, 0xc94a3a]];
      var m, H, x, z, j, a, rr, ma;
      for (m = 0; m < M.length; m++) {
        H = M[m][2]; x = M[m][0]; z = M[m][1];
        put(OP, U.cyl, F, x, H * 0.35, z, H * 0.12, H * 0.7, H * 0.12, 0xefe3c8, 1);
        put(OP, U.dome, F, x, H * 0.7, z, H * 0.5, H * 0.28, H * 0.5, M[m][3], 1);
        put(EM, U.disc, F, x, H * 0.69, z, H * 0.46, H * 0.46, 1, 0x5ff0e0, 0.9, PI / 2);
        for (j = 0; j < 5; j++) {
          a = rnd() * TAU; rr = rnd() * H * 0.3;
          put(EM, U.dome, F, x + Math.cos(a) * rr, H * 0.7 + H * 0.28 * Math.sqrt(Math.max(0, 1 - Math.pow(rr / (H * 0.5), 2))), z + Math.sin(a) * rr, H * 0.05, H * 0.03, H * 0.05, 0xfff1c9, 1.2);
        }
        halo(F, x, H * 0.62, z, 0x5ff0e0, 0.6);
        ma = rnd() * TAU;
        packAt(F, 'mushTanGroup', x + Math.cos(ma) * H * 0.55, 0, z + Math.sin(ma) * H * 0.55, H * 0.22, ma);
      }
    }

    /* ---------- 3. mine headframe: four-legged tower with a pulley, rails, a cart and a lantern on top */
    function buildHeadframe(F) {
      var h = 1150, sx, sz, j, yy, wd, zz, wx, wz;
      for (sx = -1; sx <= 1; sx += 2) for (sz = -1; sz <= 1; sz += 2) beam(OP, F, [sx * 340, 0, sz * 340], [sx * 90, h, sz * 90], 46, 46, 0x5b4a3c);
      var lvls = [380, 760];
      for (j = 0; j < 2; j++) {
        yy = lvls[j]; wd = 340 - 250 * yy / h;
        beam(OP, F, [-wd, yy, -wd], [wd, yy, -wd], 30, 30, 0x5b4a3c);
        beam(OP, F, [-wd, yy, wd], [wd, yy, wd], 30, 30, 0x5b4a3c);
        beam(OP, F, [-wd, yy, -wd], [-wd, yy, wd], 30, 30, 0x5b4a3c);
        beam(OP, F, [wd, yy, -wd], [wd, yy, wd], 30, 30, 0x5b4a3c);
      }
      put(OP, U.box, F, 0, h, 0, 420, 40, 420, 0x6b4a2b, 1);
      beam(OP, F, [0, h, 0], [0, h + 150, 0], 30, 30, 0x5b4a3c);
      put(OP, U.torus, F, 0, h + 150, 0, 120, 120, 120, 0xaab5c2, 1, 0, PI / 2, 0);
      put(EM, U.box, F, 0, h + 60, 0, 50, 60, 50, 0xffc070, 1.5);
      halo(F, 0, h + 60, 0, 0xffc070, 1.0);
      /* rails and sleepers running toward the course, one cart on the rails */
      put(OP, U.box, F, -70, 6, 0, 22, 14, 1800, 0x6c6f74, 1);
      put(OP, U.box, F, 70, 6, 0, 22, 14, 1800, 0x6c6f74, 1);
      for (zz = -900; zz <= 900; zz += 150) put(OP, U.box, F, 0, 4, zz, 300, 14, 36, 0x4e3a28, 1);
      put(OP, U.box, F, 0, 120, 260, 250, 120, 360, 0x9b6b3f, 1);
      put(OP, U.box, F, 0, 190, 260, 262, 22, 372, 0x6b4a2b, 1);
      for (wx = -1; wx <= 1; wx += 2) for (wz = -1; wz <= 1; wz += 2) put(OP, U.cyl, F, wx * 125, 55, 260 + wz * 130, 55, 28, 55, 0x2d2a28, 1, 0, 0, PI / 2);
      packAt(F, 'barrel', 260, 0, 180, 120, 0.3);
      packAt(F, 'barrel', -270, 0, -120, 115, 1.1);
      packAt(F, 'barrel', 300, 0, -230, 110, 2.0);
    }

    /* ---------- 4. timber mine gate: two posts, a lintel with a plank sign, lanterns, rails running through it */
    function buildGate(F) {
      var sx, z;
      for (sx = -1; sx <= 1; sx += 2) {
        put(OP, U.box, F, sx * 650, 550, 0, 110, 1100, 110, 0x7c5233, 1);
        beam(OP, F, [sx * 650, 420, 0], [sx * 380, 1000, 0], 40, 40, 0x5b3d24);
        put(EM, U.box, F, sx * 500, 990, 0, 70, 90, 70, 0xffb060, 1.5);
        halo(F, sx * 500, 990, 0, 0xffb060, 0.8);
        put(OP, U.box, F, sx * 120, 6, 0, 22, 14, 2000, 0x6c6f74, 1);
        packAt(F, 'rockA', sx * 760, 0, 120, 240, sx);
      }
      put(OP, U.box, F, 0, 1100, 0, 1500, 150, 150, 0x6b4a2b, 1);
      put(OP, U.box, F, 0, 1230, 0, 560, 170, 30, 0x9b6b3f, 1);
      for (z = -900; z <= 900; z += 150) put(OP, U.box, F, 0, 4, z, 300, 14, 36, 0x4e3a28, 1);
      packAt(F, 'signpost', -900, 0, 0, 460, 0.4);
      packAt(F, 'barrel', 820, 0, -260, 115, 0.6);
    }

    /* ---------- 5. stalagmite cathedral: seven tapered spires (one central), glowing bands, pale floor disc */
    function buildCathedral(F) {
      var k, a, r, h, w, cx, cz, fr, yb, rb, hex;
      put(OP, U.cyl, F, 0, 3, 0, 1150, 6, 1150, 0x5e7a72, 1);
      put(EM, U.disc, F, 0, 8, 0, 520, 520, 1, 0x1fb5a6, 0.55, -PI / 2);
      for (k = 0; k < 7; k++) {
        a = k / 7 * TAU; r = k === 6 ? 0 : 1000;
        h = k === 6 ? 2800 : 1500 + rnd() * 800; w = k === 6 ? 380 : 230 + rnd() * 80;
        cx = Math.cos(a) * r; cz = Math.sin(a) * r;
        put(OP, U.taper, F, cx, 0, cz, w, h, w, 0xa7b8b0, 1);
        for (fr = 0; fr < 2; fr++) {
          yb = h * (fr ? 0.7 : 0.35); rb = w * (1 - 0.88 * (fr ? 0.7 : 0.35)) * 1.12;
          hex = fr ? 0x5ff0e0 : 0xffb050;
          put(EM, U.ring, F, cx, yb, cz, rb, rb, 1, hex, 1.1, -PI / 2);
          halo(F, cx, yb, cz, hex, 0.5);
        }
        if (k < 6) packAt(F, 'rockTallA', cx * 1.12, 0, cz * 1.12, 420 + rnd() * 120, a);
      }
    }

    /* ---------- 6. plank bridge: deck of planks with warm seams between two stone pillars, lanterns at the ends */
    function buildBridge(F) {
      var sx, z;
      for (sx = -1; sx <= 1; sx += 2) {
        put(OP, U.box, F, sx * 1150, 700, 0, 420, 1400, 420, 0x8e9b96, 1);
        put(OP, U.box, F, sx * 1150, 1400, 0, 560, 60, 560, 0x6f7c78, 1);
        beam(OP, F, [sx * 1350, 1520, -170], [sx * 1350, 1520, 170], 30, 30, 0x6b4a2b);
        put(EM, U.box, F, sx * 1350, 1600, 0, 60, 70, 60, 0xffc070, 1.5);
        halo(F, sx * 1350, 1600, 0, 0xffc070, 0.9);
        packAt(F, 'rockTallA', sx * 1150, 0, 300, 600, sx);
        packAt(F, 'rockTallA', sx * 1150, 0, -300, 560, -sx);
        packAt(F, 'cliffBlockCave', sx * 1500, 0, 260, 520, 0.5 * sx);
      }
      put(OP, U.box, F, 0, 1440, 0, 2700, 110, 360, 0x8a5a36, 1);
      for (z = -150; z <= 150; z += 100) put(EM, U.box, F, 0, 1500, z, 2700, 8, 14, 0xffa040, 1.3);
      halo(F, 0, 1480, 0, 0xffa040, 0.6);
    }

    /* ---------- 7. crystal shrine: four stepped tiers, a tall teal crystal on top, amber crystals on the floor */
    function buildShrine(F) {
      var i, s, y, c4 = [[720, 0], [-720, 0], [0, 720], [0, -720]], cr = [[190, 190], [-190, 190], [190, -190], [-190, -190]];
      for (i = 0; i < 4; i++) {
        s = 1100 - i * 220; y = 90 + i * 180;
        put(OP, U.box, F, 0, y, 0, s, 180, s, i % 2 ? 0x9fb0aa : 0x7d8b86, 1);
      }
      crystal(F, 0, 720, 0, 170, 900, 0x5ff0e0, 1.2);
      halo(F, 0, 1400, 0, 0x5ff0e0, 1.0);
      for (i = 0; i < 4; i++) {
        crystal(F, c4[i][0], 0, c4[i][1], 80, 420, 0xffb050, 1.1);
        halo(F, c4[i][0], 420, c4[i][1], 0xffb050, 0.6);
        put(EM, U.box, F, cr[i][0], 770, cr[i][1], 60, 60, 60, 0xffc070, 1.5);
        halo(F, cr[i][0], 770, cr[i][1], 0xffc070, 0.7);
        packAt(F, 'amethGroup1', Math.cos(i * PI / 2 + 0.7) * 800, 0, Math.sin(i * PI / 2 + 0.7) * 800, 300, i);
      }
    }

    /* ---------- 8. lantern rune ring: dark floor disc with teal and amber rune rings, eight lantern posts, pedestal crystal */
    function buildRuneRing(F) {
      var i, a, x, z;
      put(OP, U.cyl, F, 0, 2, 0, 640, 4, 640, 0x3c4f4c, 1);
      put(EM, U.ring, F, 0, 8, 0, 700, 700, 1, 0x2fd8c8, 0.9, -PI / 2);
      put(EM, U.ring, F, 0, 9, 0, 380, 380, 1, 0xffa040, 0.9, -PI / 2);
      for (i = 0; i < 8; i++) {
        a = i / 8 * TAU + PI / 8; x = Math.cos(a) * 820; z = Math.sin(a) * 820;
        put(OP, U.box, F, x, 210, z, 24, 420, 24, 0x3a3f44, 1);
        put(EM, U.box, F, x, 440, z, 70, 70, 70, 0xffc070, 1.5);
        halo(F, x, 440, z, 0xffc070, 0.8);
        packAt(F, 'mushRedGroup', Math.cos(a + 0.2) * 540, 0, Math.sin(a + 0.2) * 540, 150 + rnd() * 40, a);
      }
      for (i = 0; i < 4; i++) { a = i / 4 * TAU + 0.5; packAt(F, 'flyAgaric', Math.cos(a) * 300, 0, Math.sin(a) * 300, 140, a); }
      put(OP, U.cyl, F, 0, 130, 0, 120, 260, 120, 0x7d8b86, 1);
      crystal(F, 0, 260, 0, 90, 420, 0x5ff0e0, 1.2);
      halo(F, 0, 620, 0, 0x2fd8c8, 0.9);
    }

    var SPOTS = [
      { f: 0.08, L: 5200, R: 1100, fn: buildAmethyst },
      { f: 0.22, L: -6200, R: 1300, fn: buildMushrooms },
      { f: 0.35, L: 9000, R: 900, fn: buildHeadframe },
      { f: 0.47, L: -4600, R: 1000, fn: buildGate },
      { f: 0.58, L: 11000, R: 1500, fn: buildCathedral },
      { f: 0.69, L: -10500, R: 1500, fn: buildBridge },
      { f: 0.80, L: 6200, R: 1100, fn: buildShrine },
      { f: 0.91, L: -7400, R: 1200, fn: buildRuneRing }
    ];

    /* ---------- materials are ready: find each site, build it, then flush the bags into meshes */
    function pickSpot(s) {
      for (var a = 0; a < CAND_DF.length; a++) for (var b = 0; b < CAND_LS.length; b++) {
        var f = s.f + CAND_DF[a]; if (f < 0.02 || f > 0.98) continue;
        var pt = AR[Math.round(f * (NP - 1))], L = s.L * CAND_LS[b];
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
      } catch (e) { console.error('glowcave l1 landmark', e); }
    }

    function toMesh(B, mat) {
      if (!B.P.length) return null;
      var g = keep(new T.BufferGeometry());
      g.setAttribute('position', new T.Float32BufferAttribute(B.P, 3));
      g.setAttribute('normal', new T.Float32BufferAttribute(B.N, 3));
      g.setAttribute('color', new T.Float32BufferAttribute(B.C, 3));
      g.setIndex(new T.BufferAttribute(new Uint32Array(B.I), 1));
      var m = new T.Mesh(g, mat); m.frustumCulled = false;
      return add(m);
    }
    toMesh(OP, matOP);
    toMesh(EM, matEM);

    for (var id in PK) {
      var pb = PK[id], im = new T.InstancedMesh(pb.g, pb.mat, pb.list.length), j;
      for (j = 0; j < pb.list.length; j++) im.setMatrixAt(j, pb.list[j]);
      im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere();
      im.castShadow = false; im.receiveShadow = false;
      keep(im); add(im);
    }

    /* glow halos: one Points object, additive, pulsing gently */
    var haloMat = null, gtex = glowCanvas();
    if (gtex && HP.length) {
      var ht = keep(new T.CanvasTexture(gtex));
      var hg = keep(new T.BufferGeometry());
      hg.setAttribute('position', new T.Float32BufferAttribute(HP, 3));
      hg.setAttribute('color', new T.Float32BufferAttribute(HC, 3));
      haloMat = keep(new T.PointsMaterial({ map: ht, vertexColors: true, size: 900, transparent: true, opacity: 0.55, depthWrite: false, blending: T.AdditiveBlending, sizeAttenuation: true }));
      var hp = new T.Points(hg, haloMat); hp.frustumCulled = false; add(hp);
    }
    call(ctx, 'addAnimated', function (t) {
      if (disposed) return;
      if (matEM.color) { var k = 0.94 + 0.06 * Math.sin(t * 1.7); matEM.color.setRGB(k, k, k); }
      if (haloMat) haloMat.opacity = 0.5 + 0.06 * Math.sin(t * 2.1);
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
