/* NEON METROPOLIS - detail layer 1: HERO LANDMARKS.
   Nine big set pieces (neon gate, stepped ziggurat, spire cathedral, refinery, shutter wall, billboard tower,
   fallen tower, sky ring, twin sentinels) built only from nature/pack_metro.js (Kenney City Kit, CC0 1.0 / Neon Signs, CC0).
   Each landmark sits 4000-12000 units sideways of the run and clears every track point by >= 2500 units of footprint
   (checked against all ctx.path points). Instanced per (model, course chunk): a handful of draw calls, no shadows,
   Lambert (towers, with a dim emissive lift so they never read as dark blocks) and Basic (signs, bloom-friendly). */
(function () {
  var list = window.ThemePack || []; var base = null; for (var i = 0; i < list.length; i++) if (list[i].id === 'metro') base = list[i];
  if (!base) return; var orig = base.apply;
  base.apply = function (ctx) { var d1 = orig.call(this, ctx); var d2 = null; try { d2 = build(ctx); } catch (e) { console.error('metro l1', e); }
    return function () { try { if (typeof d1 === 'function') d1(); } catch (e) {} try { if (typeof d2 === 'function') d2(); } catch (e) {} }; };

  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  function build(ctx) {
    var T = window.THREE, NK = window.NatureKit, NP = window.NaturePacks;
    if (!T || !NK || !NP || !NP.metro || !ctx || !ctx.path || !ctx.add) return null;
    var path = ctx.path, PL = path.length;
    if (PL < 12) return null;

    var PACK = 'metro', KEY = 'hero_l1', BASE_DROP = 2200, CLEAR = 2500, FAR = 30000, CH = 4, ATT = 160;
    var A = 'metro_skyscraper-a', B = 'metro_skyscraper-b', C = 'metro_skyscraper-c', D = 'metro_skyscraper-d', E = 'metro_skyscraper-e';
    var HI = 'metro_h', CHIM = 'metro_chimney_large', TANK = 'metro_detail_tank_large', WT = 'metro_water_tower';
    var CONT = 'metro_shipping_container_a', ROLL = 'metro_rollershutter';
    var SG_OC = 'metro_sign_open_chunky', SG_CLUB = 'metro_sign_club', SG_FOOD = 'metro_sign_food', SG_BEER = 'metro_sign_beer', SG_GUN = 'metro_sign_gunshop', SG_CASH = 'metro_sign_cash';

    /* track XZ cache for the clearance test */
    var PX = new Float64Array(PL), PZ = new Float64Array(PL), j;
    for (j = 0; j < PL; j++) { PX[j] = path[j].p[0]; PZ[j] = path[j].p[2]; }

    var geo = {};
    function geom(id) { if (!(id in geo)) geo[id] = NK.geometry(PACK, id, null, KEY) || null; return geo[id]; }

    /* part: one model instance in landmark space. lx/lz are horizontal offsets (lz points toward the run),
       ly is height above the landmark base. lay = model lies on its side along lx (crashed structure). */
    function part(id, sc, lx, ly, lz, col, lay) {
      var g = geom(id); if (!g || !(sc > 0)) return null;
      var w = g.userData.w * sc, h = g.userData.h * sc, p = { id: id, sc: sc, col: col, sign: /^metro_sign/.test(id), lay: !!lay, cl: null, ly: ly, rp: 0 };
      if (lay) { p.cl = [lx + h * 0.5, lz]; p.rp = h * 0.5 + 0.71 * w; p.ly = ly + w * 0.5; p.lx0 = lx; }
      else { p.cl = [lx, lz]; p.rp = 0.71 * w; p.lx0 = lx; }
      p.lz0 = lz;
      return p;
    }
    /* TH: tower-like part of a given world height; SW: sign/panel of a given world width (sign faces the run) */
    function TH(id, Hh, lx, ly, lz, col, lay) { var g = geom(id); return g ? part(id, Hh / g.userData.h, lx, ly, lz, col, lay) : null; }
    function SW(id, Wd, lx, ly, lz, col) { var g = geom(id); return g ? part(id, Wd / g.userData.w, lx, ly, lz, col, false) : null; }

    var SPECS = [
      { name: 'neon gate', side: [6000, 9500], parts: function () { return [
        TH(A, 8000, -2600, 0, 0, 'steel'), TH(A, 8000, 2600, 0, 0, 'mag'),
        SW(SG_OC, 5200, 0, 6200, 2400, 'sign_cyan') ]; } },
      { name: 'ziggurat', side: [5000, 8500], parts: function () { return [
        TH(B, 6000, 0, 0, 0, 'steel'), TH(C, 4000, 0, 6000, 0, 'mag'), TH(E, 2600, 0, 10000, 0, 'cyan'),
        SW(SG_CLUB, 2400, 0, 1800, 1060, 'sign_pink'), SW(SG_FOOD, 1700, 0, 6800, 880, 'sign_amber') ]; } },
      { name: 'spire cathedral', side: [7000, 11000], parts: function () { return [
        TH(D, 9500, 0, 0, 0, 'steel'), TH(E, 5200, -1900, 0, -400, 'mag'), TH(E, 5200, 1900, 0, -400, 'mag'),
        TH(HI, 900, -2600, 0, 800, 'warm'), TH(HI, 900, 2600, 0, 800, 'warm') ]; } },
      { name: 'refinery', side: [4500, 8000], parts: function () { return [
        TH(CHIM, 2400, -1500, 0, 0, 'warm'), TH(CHIM, 3000, -100, 0, 300, 'steel'), TH(CHIM, 2000, 1400, 0, -200, 'warm'),
        TH(TANK, 900, -2600, 0, 1300, 'steel'), TH(TANK, 900, 2700, 0, 1300, 'cyan'),
        TH(WT, 1800, 1000, 0, 1800, 'steel'),
        TH(CONT, 600, 2000, 0, -1700, 'warm'), TH(CONT, 600, 2000, 600, -1700, 'warm'), TH(CONT, 600, 2000, 1200, -1700, 'cyan') ]; } },
      { name: 'shutter wall', side: [4500, 7500], parts: function () {
        var out = [], xs = [-3000, 0, 3000], ys = [0, 1100], a, b;
        for (a = 0; a < xs.length; a++) for (b = 0; b < ys.length; b++) out.push(SW(ROLL, 3000, xs[a], ys[b], 0, (a + b) % 2 ? 'cyan' : 'mag'));
        return out; } },
      { name: 'billboard tower', side: [5500, 9000], parts: function () { return [
        TH(C, 7000, 0, 0, 0, 'steel'), TH(E, 4500, -2000, 0, -600, 'cyan'), TH(B, 3000, 2100, 0, -300, 'steel'),
        SW(SG_BEER, 1500, -700, 1000, 1400, 'sign_amber'), SW(SG_FOOD, 1400, 650, 3500, 1400, 'sign_pink'), SW(SG_GUN, 1100, -600, 4700, 1400, 'sign_green') ]; } },
      { name: 'fallen tower', side: [6000, 10000], parts: function () { return [
        TH(A, 6000, -3000, 0, 0, 'dark', true), TH(E, 2400, 3800, 0, 500, 'mag') ]; } },
      { name: 'sky ring', side: [7000, 11000], parts: function () {
        var out = [], k, ang;
        for (k = 0; k < 8; k++) { ang = k * Math.PI / 4; out.push(TH(C, 3000 + ((k * 37) % 4) * 1000, 2600 * Math.sin(ang), 0, 2600 * Math.cos(ang), k % 2 ? 'cyan' : 'steel')); }
        return out; } },
      { name: 'twin sentinels', side: [8500, 12000], parts: function () { return [
        TH(D, 12000, -1700, 0, 0, 'steel'), TH(D, 11000, 1700, 0, 0, 'mag'), SW(SG_CASH, 1500, 0, 8500, 1800, 'sign_white') ]; } }
    ];

    /* colours multiply the pack's vertex colour through instanceColor (values > 1 push signs into bloom) */
    var COL = {
      steel: [0.5, 0.56, 0.74], mag: [0.8, 0.42, 0.9], cyan: [0.38, 0.78, 0.92], warm: [0.95, 0.62, 0.5], dark: [0.3, 0.32, 0.46],
      sign_pink: [1.7, 0.4, 1.3], sign_cyan: [0.45, 1.5, 1.7], sign_amber: [1.7, 1.1, 0.45], sign_green: [0.5, 1.6, 0.95], sign_white: [1.5, 1.5, 1.6]
    };

    var rnd = prng(7717), placed = [], NL = SPECS.length, si, att, cand;
    var QY = new T.Quaternion(), QZ = new T.Quaternion(), AXY = new T.Vector3(0, 1, 0), AXZ = new T.Vector3(0, 0, 1);
    QZ.setFromAxisAngle(AXZ, -Math.PI / 2);

    /* clearance: every part footprint keeps >= CLEAR units from every track point */
    function clear(parts, cx, cz, a) {
      var cs = Math.cos(a), sn = Math.sin(a), q, p, wx, wz, dx, dz, lim, n;
      for (q = 0; q < parts.length; q++) {
        p = parts[q]; wx = cx + p.cl[0] * cs + p.cl[1] * sn; wz = cz - p.cl[0] * sn + p.cl[1] * cs;
        lim = p.rp + CLEAR + 60; lim = lim * lim;
        for (n = 0; n < PL; n++) { dx = PX[n] - wx; dz = PZ[n] - wz; if (dx * dx + dz * dz < lim) return false; }
      }
      return true;
    }

    for (si = 0; si < NL; si++) {
      var sp = SPECS[si], parts = sp.parts().filter(Boolean), done = null;
      if (!parts.length) continue;
      for (att = 0; att < ATT && !done; att++) {
        var f = att === 0 ? (si + 0.5) / NL : rnd();
        var idx = Math.max(2, Math.min(PL - 3, Math.floor(f * PL)));
        var pt = path[idx], side = rnd() < 0.5 ? -1 : 1, lat = sp.side[0] + rnd() * (sp.side[1] - sp.side[0]);
        var cx = pt.p[0] + pt.r[0] * lat * side, cz = pt.p[2] + pt.r[2] * lat * side;
        var a = Math.atan2(pt.p[0] - cx, pt.p[2] - cz);      /* local +z points at the run */
        if (clear(parts, cx, cz, a)) done = { cx: cx, cz: cz, cy: pt.p[1] - BASE_DROP, a: a, idx: idx, name: sp.name };
      }
      if (done) { done.parts = parts; placed.push(done); }
    }

    /* one InstancedMesh per (model, course chunk) */
    var buckets = {}, bkeys = [], groups = [], lambert, basic, mats = [];
    lambert = new T.MeshLambertMaterial({ vertexColors: true, emissive: 0x2a1f4a, emissiveIntensity: 1.0 });
    basic = new T.MeshBasicMaterial({ vertexColors: true });
    mats.push(lambert, basic);
    var S3 = new T.Vector3(), P3 = new T.Vector3(), M4 = new T.Matrix4(), Q = new T.Quaternion(), tmp = new T.Color();
    for (var li = 0; li < placed.length; li++) {
      var L = placed[li], chunk = Math.min(CH - 1, Math.floor(L.idx / PL * CH)), cs = Math.cos(L.a), sn = Math.sin(L.a);
      for (var pi = 0; pi < L.parts.length; pi++) {
        var p = L.parts[pi], key = p.id + '|' + chunk, bk = buckets[key];
        if (!bk) { bk = buckets[key] = { id: p.id, sign: p.sign, list: [] }; bkeys.push(key); }
        var wx = L.cx + p.cl[0] * cs + p.cl[1] * sn, wz = L.cz - p.cl[0] * sn + p.cl[1] * cs;
        P3.set(wx, L.cy + p.ly, wz); S3.setScalar(p.sc);
        Q.setFromAxisAngle(AXY, L.a); if (p.lay) Q.multiply(QZ);
        M4.compose(P3, Q, S3);
        bk.list.push({ m: M4.clone(), c: COL[p.col] || [1, 1, 1] });
      }
    }
    bkeys.forEach(function (key) {
      var bk = buckets[key], g = geom(bk.id), n = bk.list.length;
      if (!g || !n) return;
      var im = new T.InstancedMesh(g, bk.sign ? basic : lambert, n), k;
      for (k = 0; k < n; k++) { im.setMatrixAt(k, bk.list[k].m); var c = bk.list[k].c; im.setColorAt(k, tmp.setRGB(c[0], c[1], c[2])); }
      im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.computeBoundingSphere(); im.castShadow = false; im.receiveShadow = false; im.matrixAutoUpdate = false; im.updateMatrix();
      ctx.add(im);
      groups.push({ m: im, c: im.boundingSphere.center, r: im.boundingSphere.radius });
    });

    var dead = false, fr = 0;
    if (groups.length) {
      ctx.addAnimated(function () {
        if (dead || (fr++ % 12) !== 0 || !ctx.camera) return;
        var p = ctx.camera.position;
        for (var g = 0; g < groups.length; g++) { var gp = groups[g]; gp.m.visible = gp.c.distanceTo(p) - gp.r < FAR; }
      });
    }

    return function () {
      dead = true;
      for (var g = 0; g < groups.length; g++) { var gp = groups[g]; if (gp.m.parent) gp.m.parent.remove(gp.m); gp.m.dispose(); }
      groups.length = 0;
      for (var m = 0; m < mats.length; m++) mats[m].dispose();
      mats.length = 0;
      Object.keys(geo).forEach(function (id) { if (geo[id]) geo[id].dispose(); });
    };
  }
})();
