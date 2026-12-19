/* GLOWING CAVERN - detail layer 2: dense mid-distance clutter and small environmental stories.
   Wraps the base 'glowcave' theme (theme_glowcave.js) and adds, 2700-7000 units sideways of the course:
   - six kinds of little scenes, each anchored 3050+ units from the track: an abandoned camp (barrels, planks, signpost,
     fire-pit ring of rocks), a fairy ring (mushroom circle around a big amethyst), a rock cairn, a crystal dig
     (amethyst clusters, rubble), a barrel stack (stacked and tipped barrels), and a signpost shrine (bushes, conks)
   - ground cover: mushroom patches, shelf fungi, bushes, small amethyst groups and boulders
   Models come from nature/pack_glowcave.js through NatureKit.geometry (CC0). Every placement is checked against the
   track with a spatial grid (nothing within 2600 units xz of ANY track point), and each item stands on the floor
   ribbon 1600 below its nearest track point, so nothing hangs in the flight space. One InstancedMesh per
   (model, third of the course), 18 models max, so at most 54 draw calls; instance colour gives tint variety.
   Chunks beyond the cull distance are hidden every 12 frames. No shadows, no per-frame allocations. Its own
   geometry is not owned here (NatureKit cache), its meshes and materials are disposed on theme change. */
(function () {
  var list = window.ThemePack || []; var base = null;
  for (var i = 0; i < list.length; i++) if (list[i].id === 'glowcave') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx); var d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('glowcave l2', e); }
    return function () { try { if (typeof d1 === 'function') d1(); } catch (e) {} try { if (typeof d2 === 'function') d2(); } catch (e) {} };
  };

  var PACK = 'glowcave', PI = Math.PI, DROP = 1600, HW = 16000, CLR = 2600, LAT0 = 2700, LAT1 = 7000, CELL = 2700, CULL = 22000, CHUNKS = 3, SCENE_NEED = 3050;
  var WOOD = [0.95, 0.78, 0.6], STONE = [0.92, 0.9, 0.86], STONE2 = [0.72, 0.8, 0.78], TEAL = [0.55, 1, 0.92], AMBER = [1, 0.8, 0.5];
  var WARM = [1, 0.92, 0.82], COOL = [0.82, 1, 0.96], BOLE = [1, 0.86, 0.72], WHITE = [1, 1, 1];

  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function gkey(ix, iz) { return ix * 100003 + iz; }

  function build(ctx) {
    var T = ctx.THREE || window.THREE, NK = window.NatureKit, AR = ctx.path || [], PL = AR.length;
    if (!NK || !window.NaturePacks || !window.NaturePacks[PACK] || PL < 8) return null;
    var rnd = prng(4417), fr = 0, disposed = false, mats = [], groups = [], bins = {}, binList = [], cc = new T.Color();
    var mRock = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0.0, envMapIntensity: 0.9 });
    var mMush = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.5, emissive: 0x0f6f66, emissiveIntensity: 0.22 });
    var mCrystal = new T.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.2, metalness: 0.0, clearcoat: 0.8, clearcoatRoughness: 0.1, emissive: 0x2fb8aa, emissiveIntensity: 0.35 });
    var mBush = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0.0 });
    var mProp = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0.05 });
    mats.push(mRock, mMush, mCrystal, mBush, mProp);

    /* spatial grid over the track: nearest-point probe in xz */
    var grid = new Map(), k, p, q, i;
    for (i = 0; i < PL; i++) {
      p = AR[i].p; k = gkey(Math.floor(p[0] / CELL), Math.floor(p[2] / CELL));
      var cell0 = grid.get(k); if (!cell0) grid.set(k, cell0 = []); cell0.push(i);
    }
    function probe(x, z) {
      var ix = Math.floor(x / CELL), iz = Math.floor(z / CELL), best = Infinity, bi = -1, r, a, b, cell, dx, dz, d2, pp;
      for (r = 0; r <= 40; r++) {
        for (a = -r; a <= r; a++) for (b = -r; b <= r; b++) {
          if (Math.max(Math.abs(a), Math.abs(b)) !== r) continue;
          cell = grid.get(gkey(ix + a, iz + b)); if (!cell) continue;
          for (q = 0; q < cell.length; q++) {
            pp = AR[cell[q]].p; dx = pp[0] - x; dz = pp[2] - z; d2 = dx * dx + dz * dz;
            if (d2 < best) { best = d2; bi = cell[q]; }
          }
        }
        if (bi >= 0 && Math.sqrt(best) <= r * CELL) break;
      }
      return { d: Math.sqrt(best), idx: bi };
    }
    /* random site on one side of the course, lateral distance in [lo,hi], at least `need` from every track point */
    function site(lo, hi, bias, need) {
      for (var t = 0; t < 14; t++) {
        var pt = AR[Math.floor(rnd() * PL)], side = rnd() < 0.5 ? -1 : 1, L = side * (lo + Math.pow(rnd(), bias) * (hi - lo));
        var x = pt.p[0] + pt.r[0] * L, z = pt.p[2] + pt.r[2] * L;
        if (probe(x, z).d >= need) return { x: x, z: z };
      }
      return null;
    }
    function geo(id) { return NK.geometry(PACK, id); }
    function matOf(id) {
      if (/^amethGroup|^amethBig/.test(id)) return mCrystal;
      if (/^mush|^conk|^flyAgaric|^bayBig/.test(id)) return mMush;
      if (id === 'bushDetailed') return mBush;
      if (id === 'barrel' || id === 'planks' || id === 'signpost') return mProp;
      return mRock;
    }
    function bin(kind, ch, g) {
      var key = kind + '|' + ch, b = bins[key];
      if (!b) { b = bins[key] = { g: g, m: matOf(kind), a: [] }; binList.push(b); }
      return b;
    }
    /* one model at (x,z). worldH sets the height; o.lay tips it on its side, o.lift raises it, o.sink buries a share of it */
    function place(kind, x, z, worldH, yaw, o) {
      o = o || {};
      var g = geo(kind); if (!g || !g.attributes.color) return false;
      var pr = probe(x, z); if (pr.d < CLR) return false;
      var pt = AR[pr.idx], L = (x - pt.p[0]) * pt.r[0] + (z - pt.p[2]) * pt.r[2];
      var s = worldH / Math.max(0.0001, g.userData.h), rz = 0, lift = 0;
      if (o.lay) { rz = PI / 2; lift = g.userData.w * s * 0.45; }
      var y = pt.p[1] - DROP - Math.min(1, Math.abs(L) / HW) * 600 - (o.sink || 0) * worldH + lift + (o.lift || 0);
      var ch = Math.min(CHUNKS - 1, Math.floor(pr.idx / PL * CHUNKS));
      var tint = o.tint || WHITE, jit = 0.92 + rnd() * 0.08, b = bin(kind, ch, g);
      b.a.push(x, y, z, 0, yaw, rz, s, tint[0] * jit, tint[1] * jit, tint[2] * jit);
      return true;
    }
    function off(x, z, ang, r) { return { x: x + Math.cos(ang) * r, z: z + Math.sin(ang) * r }; }
    function ang() { return rnd() * PI * 2; }
    function H(a, b) { return a + rnd() * (b - a); }

    /* ---------- little stories, anchored on a site 3050+ units from the track */
    function camp(a) {
      place('barrel', a.x, a.z, H(110, 130), ang(), { tint: WOOD });
      var q = off(a.x, a.z, ang(), 150 + rnd() * 40); place('barrel', q.x, q.z, 110, ang(), { lay: true, tint: WOOD });
      q = off(a.x, a.z, ang(), 200); place('planks', q.x, q.z, 40, ang(), { tint: WOOD });
      q = off(a.x, a.z, ang(), 160); place('planks', q.x, q.z, 40, ang(), { tint: WOOD });
      q = off(a.x, a.z, ang(), 280); place('signpost', q.x, q.z, H(210, 240), ang(), { tint: WOOD });
      for (var k = 0; k < 5; k++) { q = off(a.x, a.z, k / 5 * PI * 2 + rnd() * 0.3, 70); place('rockA', q.x, q.z, H(30, 46), ang(), { tint: STONE2 }); }
      for (k = 0; k < 3; k++) { q = off(a.x, a.z, ang(), 330 + rnd() * 90); place('mushTanGroup', q.x, q.z, H(70, 100), ang(), { tint: WARM }); }
    }
    function ring(a) {
      place('amethBig', a.x, a.z, H(240, 300), ang(), { tint: TEAL });
      var ids = ['bayBig', 'conkGroup', 'flyAgaric', 'mushRedGroup', 'mushTanGroup'], k, q;
      for (k = 0; k < 9; k++) { q = off(a.x, a.z, k / 9 * PI * 2 + (rnd() - 0.5) * 0.3, 220 + rnd() * 50); place(ids[k % ids.length], q.x, q.z, H(80, 150), ang(), { tint: rnd() < 0.5 ? WARM : COOL }); }
      for (k = 0; k < 3; k++) { q = off(a.x, a.z, ang(), 300 + rnd() * 100); place('amethGroup2', q.x, q.z, H(90, 150), ang(), { tint: rnd() < 0.5 ? TEAL : AMBER }); }
    }
    function cairn(a) {
      place('rockLargeC', a.x, a.z, H(150, 190), ang(), { tint: STONE });
      place('rockA', a.x + 4, a.z, H(100, 120), ang(), { tint: STONE2, lift: 120 });
      place('rockB', a.x - 3, a.z + 2, H(60, 80), ang(), { tint: STONE, lift: 200 });
      for (var k = 0; k < 4; k++) { var q = off(a.x, a.z, ang(), H(120, 200)); place(k % 2 ? 'rockB' : 'qRockMoss6', q.x, q.z, H(40, 70), ang(), { tint: STONE2 }); }
    }
    function dig(a) {
      for (var k = 0; k < 3; k++) { var q = off(a.x, a.z, ang(), rnd() * 90); place('amethGroup1', q.x, q.z, H(160, 240), ang(), { tint: k % 2 ? TEAL : AMBER }); }
      place('qRockMoss1', a.x, a.z, H(120, 160), ang(), { tint: STONE2 });
      var q2 = off(a.x, a.z, ang(), 140); place('planks', q2.x, q2.z, 40, ang(), { tint: WOOD });
      q2 = off(a.x, a.z, ang(), 150); place('planks', q2.x, q2.z, 40, ang(), { tint: WOOD });
      for (k = 0; k < 4; k++) { q2 = off(a.x, a.z, ang(), 180 + rnd() * 120); place('rockA', q2.x, q2.z, H(30, 60), ang(), { tint: STONE }); }
    }
    function barrels(a) {
      place('barrel', a.x, a.z, H(110, 120), ang(), { tint: WOOD });
      place('barrel', a.x + 2, a.z + 1, 110, ang(), { tint: WOOD, lift: 112 });
      var q = off(a.x, a.z, ang(), 170); place('barrel', q.x, q.z, 110, ang(), { lay: true, tint: WOOD });
      q = off(a.x, a.z, ang(), 230); place('planks', q.x, q.z, 40, ang(), { tint: WOOD });
      q = off(a.x, a.z, ang(), 260); place('mushRedGroup', q.x, q.z, H(60, 90), ang(), { tint: WARM });
    }
    function shrine(a) {
      place('signpost', a.x, a.z, H(240, 280), ang(), { tint: WOOD });
      var k, q;
      for (k = 0; k < 2; k++) { q = off(a.x, a.z, ang(), 90); place('bushDetailed', q.x, q.z, H(100, 130), ang(), { tint: COOL }); }
      for (k = 0; k < 3; k++) { q = off(a.x, a.z, ang(), 170 + rnd() * 60); place('mushTanTall', q.x, q.z, H(110, 140), ang(), { tint: WARM }); }
      q = off(a.x, a.z, ang(), 220); place('conkGroup', q.x, q.z, 130, ang(), { tint: BOLE });
    }
    var STORIES = [camp, ring, cairn, dig, barrels, shrine];
    for (i = 0; i < 38; i++) {
      var sa = site(2800, 6600, 1, SCENE_NEED);
      if (sa) STORIES[i % STORIES.length](sa);
    }

    /* ---------- ground cover: scattered fungi, bushes, crystals and boulders across the mid band */
    function scatterGround(ids, n, h0, h1, lo, hi, tints, sink) {
      for (var j = 0; j < n; j++) {
        var s = site(lo, hi, 1, CLR + 30); if (!s) continue;
        place(ids[Math.floor(rnd() * ids.length)], s.x, s.z, H(h0, h1), ang(), { tint: tints[Math.floor(rnd() * tints.length)], sink: sink || 0 });
      }
    }
    scatterGround(['mushTanGroup', 'mushRedGroup', 'mushTanTall'], 170, 60, 120, LAT0, 6000, [WARM, COOL, WHITE], 0.05);
    scatterGround(['conkGroup', 'flyAgaric', 'bayBig'], 70, 70, 130, LAT0, 6000, [BOLE, WARM], 0.05);
    scatterGround(['bushDetailed'], 60, 60, 110, LAT0, 5000, [COOL, WHITE], 0.1);
    scatterGround(['amethGroup1', 'amethGroup2'], 60, 80, 180, LAT0, 6200, [TEAL, AMBER], 0.05);
    scatterGround(['rockA', 'rockB', 'rockLargeC', 'qRockMoss6', 'qRockMoss1'], 90, 60, 220, LAT0, LAT1, [STONE, STONE2], 0.12);

    /* ---------- flush bins: one InstancedMesh per (model, third of the course) */
    var pos = new T.Vector3(), quat = new T.Quaternion(), eul = new T.Euler(), scl = new T.Vector3(), m4 = new T.Matrix4();
    for (i = 0; i < binList.length; i++) {
      var b = binList[i], n = b.a.length / 10;
      if (!n) continue;
      var im = new T.InstancedMesh(b.g, b.m, n), a = b.a, j2, kk;
      for (j2 = 0; j2 < n; j2++) {
        kk = j2 * 10;
        pos.set(a[kk], a[kk + 1], a[kk + 2]); eul.set(a[kk + 3], a[kk + 4], a[kk + 5]); quat.setFromEuler(eul); scl.setScalar(a[kk + 6]);
        m4.compose(pos, quat, scl); im.setMatrixAt(j2, m4); im.setColorAt(j2, cc.setRGB(a[kk + 7], a[kk + 8], a[kk + 9]));
      }
      im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.computeBoundingSphere(); im.castShadow = false; im.receiveShadow = false;
      ctx.add(im);
      groups.push({ m: im, c: im.boundingSphere.center, r: im.boundingSphere.radius });
    }
    if (!groups.length) { mats.forEach(function (m) { m.dispose(); }); return null; }

    /* distance cull, refreshed every 12 frames (no per-frame allocation) */
    if (typeof ctx.addAnimated === 'function') ctx.addAnimated(function () {
      if (disposed || (fr++ % 12) !== 0 || !ctx.camera) return;
      var cp = ctx.camera.position;
      for (var g = 0; g < groups.length; g++) groups[g].m.visible = groups[g].c.distanceTo(cp) - groups[g].r < CULL;
    });

    return function () {
      disposed = true;
      groups.forEach(function (gp) { if (gp.m.parent) gp.m.parent.remove(gp.m); gp.m.dispose(); });
      groups.length = 0;
      mats.forEach(function (m) { m.dispose(); });
    };
  }
})();
