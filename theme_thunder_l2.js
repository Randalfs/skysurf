/* THUNDER - detail layer 2: THUNDER-ROD SANCTUARIES, built landmarks on the LEFT side of the course only.
   Wraps the base 'thunder' theme (theme_thunder.js) and adds up to 20 floating storm-rock islands. Each island carries a
   ring of six dark obelisks with bronze caps and glowing blue crystal tips around one tall central obelisk on a pale
   marble plinth, with five small broken marble blocks on the plinth edge.
   Zone: LEFT of the course only (minus-r side), site centre 5200 to 8000 units sideways from the nearest course point,
   so every site clears the track by 2500 plus its own 1300 footprint. Every site sits entirely BELOW the track: the site
   ceiling is the lowest course point within 12000 units minus 700 (plus up to 500 of jitter), so no part of it is ever
   higher than that. Nothing is placed on the right side and nothing sits between the camera and the track.
   Height note: the brief's stack arithmetic (90+2150+260+40+190 = 2730) overran TALL = 2600, so the central obelisk is
   1900 tall and the central crystal is 300 tall (stack 2590). The ring obelisks are 1100-1500 tall and their crystals
   220 tall. Every site top is checked against its ceiling before anything is placed.
   Draw calls: 7 (rock islands, plinths, obelisks, caps, crystals, marble blocks, one halo Points object). Every piece
   is an InstancedMesh or Points, with no shadows, no per-frame allocations, and no external assets (all geometry is
   built in code). Teardown removes the group and disposes every mesh, geometry, material and the halo texture. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'thunder') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('thunder l2', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var PI = Math.PI, TWO_PI = 2 * PI, SQ2 = Math.SQRT2;
  var SITE_R = 1300, CLEAR = 2500, REACH = 12000, CEIL_GAP = 700, TALL = 2600;
  var LAT0 = 5600, LAT1 = 7600, LAT_STEP = 500, D_MIN = 5200, D_MAX = 8000;
  var MAX_SITES = 20, IDX0 = 20, IDX_STEP = 40, SEED = 0x7a11d;
  var PLINTH_H = 90, PLINTH_R = 900, ROCK_R = 1250, ROCK_D = 1900;
  var CEN_W = 150, CEN_H = 1900, CEN_CAP = 260, CEN_CRY = { sx: 80, sy: 150 };
  var RING_R = 720, RING_W = 95, RING_CAP = 180, RING_CRY = { sx: 45, sy: 110 };
  var CAP_RATIO = 0.45, CRY_GAP = 40, BLOCK_R = 790;
  /* highest local point of a site: central crystal top = 90+1900+260+40+300 */
  var SITE_TOP = PLINTH_H + CEN_H + CEN_CAP + CRY_GAP + 2 * CEN_CRY.sy;

  function prng(seed) {
    var s = seed >>> 0;
    return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  }

  /* nearest course point, lowest point within reach (horizontal distances only) */
  function scan(path, x, z, reach) {
    var best = Infinity, bi = 0, minY = Infinity, j, q, dx, dz, dd;
    for (j = 0; j < path.length; j++) {
      q = path[j];
      dx = q.p[0] - x; dz = q.p[2] - z;
      dd = Math.sqrt(dx * dx + dz * dz);
      if (dd < best) { best = dd; bi = j; }
      if (dd < reach && q.p[1] < minY) minY = q.p[1];
    }
    return { d: best, i: bi, minY: minY };
  }

  function radialTex(T) {
    try {
      var c = document.createElement('canvas'); c.width = 64; c.height = 64;
      var g = c.getContext('2d');
      var gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
      gr.addColorStop(0, 'rgba(255,255,255,1)');
      gr.addColorStop(0.5, 'rgba(255,255,255,0.35)');
      gr.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = gr; g.fillRect(0, 0, 64, 64);
      var t = new T.CanvasTexture(c); t.needsUpdate = true;
      return t;
    } catch (e) { return null; }
  }

  function build(ctx) {
    var T = ctx.THREE || window.THREE;
    if (!T || !ctx.path || !ctx.add) return null;
    var path = ctx.path, NP = path.length;
    if (NP < 8) return null;
    var rnd = prng(SEED), dead = false, idx, lat, f, rl, rx, rz, x, z, s, n, topY, k, k2, k3;

    /* ---- placement: first accepted lateral distance per candidate index, LEFT side only ---- */
    var sites = [];
    for (idx = IDX0; idx < NP - 10 && sites.length < MAX_SITES; idx += IDX_STEP) {
      f = path[idx];
      rl = Math.sqrt(f.r[0] * f.r[0] + f.r[2] * f.r[2]) || 1;
      rx = f.r[0] / rl; rz = f.r[2] / rl;
      for (lat = LAT0; lat <= LAT1; lat += LAT_STEP) {
        x = f.p[0] - rx * lat; z = f.p[2] - rz * lat;
        s = scan(path, x, z, REACH);
        if (!(s.d >= D_MIN && s.d <= D_MAX)) continue;
        if (!(s.d >= CLEAR + SITE_R + 120)) continue;
        n = path[s.i];
        if (!((x - n.p[0]) * n.r[0] + (z - n.p[2]) * n.r[2] < 0)) continue;
        if (!isFinite(s.minY)) continue;
        topY = s.minY - CEIL_GAP - rnd() * 500;
        if (topY - TALL + SITE_TOP > topY) continue;
        sites.push({ x: x, z: z, topY: topY, deck: topY - TALL, yaw: rnd() * TWO_PI });
        break;
      }
    }
    if (!sites.length) return null;

    /* ---- instance lists (plain records, built once) ---- */
    var L = { rock: [], plinth: [], obel: [], cap: [], cry: [], block: [] }, halo = [];

    function put(list2, S, u, y, v, sx, sy, sz, yaw) {
      var c = Math.cos(S.yaw), sn = Math.sin(S.yaw);
      list2.push({ x: S.x + u * c + v * sn, y: S.deck + y, z: S.z - u * sn + v * c,
                   sx: sx, sy: sy, sz: sz, yaw: S.yaw + yaw });
    }

    for (k = 0; k < sites.length; k++) {
      var S = sites[k], w, capW, capY, cy, a, u, v, H, yw;
      put(L.rock, S, 0, 0, 0, ROCK_R, ROCK_D, ROCK_R, 0);
      put(L.plinth, S, 0, 0, 0, PLINTH_R, PLINTH_H, PLINTH_R, 0);

      /* central obelisk, cap and crystal */
      w = CEN_W * SQ2;
      put(L.obel, S, 0, PLINTH_H, 0, w, CEN_H, w, 0);
      capW = CEN_W * CAP_RATIO * SQ2;
      put(L.cap, S, 0, PLINTH_H + CEN_H, 0, capW, CEN_CAP, capW, 0);
      cy = PLINTH_H + CEN_H + CEN_CAP + CRY_GAP;
      put(L.cry, S, 0, cy, 0, CEN_CRY.sx, CEN_CRY.sy, CEN_CRY.sx, 0);
      halo.push({ x: S.x, y: S.deck + cy + CEN_CRY.sy, z: S.z });

      /* ring of six obelisks */
      for (k2 = 0; k2 < 6; k2++) {
        a = k2 * PI / 3;
        u = RING_R * Math.cos(a); v = RING_R * Math.sin(a);
        H = (k2 % 2 === 0) ? 1500 : 1100;
        yw = -a;
        w = RING_W * SQ2;
        put(L.obel, S, u, PLINTH_H, v, w, H, w, yw);
        capW = RING_W * CAP_RATIO * SQ2;
        capY = PLINTH_H + H;
        put(L.cap, S, u, capY, v, capW, RING_CAP, capW, yw);
        cy = capY + RING_CAP + CRY_GAP;
        put(L.cry, S, u, cy, v, RING_CRY.sx, RING_CRY.sy, RING_CRY.sx, yw);
      }

      /* five broken marble blocks on the plinth edge */
      for (k3 = 0; k3 < 5; k3++) {
        a = k3 * TWO_PI / 5 + PI / 12;
        u = BLOCK_R * Math.cos(a); v = BLOCK_R * Math.sin(a);
        put(L.block, S, u, PLINTH_H, v, 100 + rnd() * 50, 60 + rnd() * 60, 100 + rnd() * 50, rnd() * TWO_PI);
      }
    }

    /* ---- one group, one InstancedMesh per kind across all sites ---- */
    var group = new T.Group();
    ctx.add(group);
    var meshes = [], pos = new T.Vector3(), scl = new T.Vector3(), eul = new T.Euler(), qua = new T.Quaternion(),
        mtx = new T.Matrix4(), tc = new T.Color(), colA = new T.Color(0x1b2640), colB = new T.Color(0x2a3348);

    function mk(geo, mat, lst, cA, cB) {
      var im = new T.InstancedMesh(geo, mat, lst.length), j, r;
      for (j = 0; j < lst.length; j++) {
        r = lst[j];
        pos.set(r.x, r.y, r.z); scl.set(r.sx, r.sy, r.sz);
        eul.set(0, r.yaw, 0); qua.setFromEuler(eul);
        mtx.compose(pos, qua, scl);
        im.setMatrixAt(j, mtx);
        if (cA) { tc.copy(cA).lerp(cB, rnd()); im.setColorAt(j, tc); }
      }
      im.instanceMatrix.needsUpdate = true;
      if (cA && im.instanceColor) im.instanceColor.needsUpdate = true;
      im.castShadow = false; im.receiveShadow = false; im.frustumCulled = false;
      im.matrixAutoUpdate = false; im.updateMatrix();
      group.add(im); meshes.push(im);
      return im;
    }

    /* geometry: bases sit at y=0, so the instance position is the base */
    var rockGeo = new T.ConeGeometry(1, 1, 9, 1);
    rockGeo.rotateX(PI); rockGeo.translate(0, -0.5, 0);           /* apex down, wide top at y=0 */
    var plinthGeo = new T.CylinderGeometry(1, 1, 1, 8, 1);
    plinthGeo.translate(0, 0.5, 0);
    var obelGeo = new T.CylinderGeometry(0.45, 1, 1, 4, 1);
    obelGeo.rotateY(PI / 4); obelGeo.translate(0, 0.5, 0);        /* square column, faces axis-aligned */
    var capGeo = new T.ConeGeometry(1, 1, 4, 1);
    capGeo.rotateY(PI / 4); capGeo.translate(0, 0.5, 0);
    var cryGeo = new T.OctahedronGeometry(1, 0);
    cryGeo.translate(0, 1, 0);                                    /* crystal spans 0..2*sy */
    var blockGeo = new T.BoxGeometry(1, 1, 1);
    blockGeo.translate(0, 0.5, 0);

    var rockMat = new T.MeshStandardMaterial({ color: 0xffffff, roughness: 1, flatShading: true, emissive: 0x05080f, emissiveIntensity: 0.6 });
    var marbleMat = new T.MeshStandardMaterial({ color: 0xe6dccb, roughness: 0.8 });
    var obelMat = new T.MeshStandardMaterial({ color: 0x232e48, roughness: 0.55, metalness: 0.3, flatShading: true });
    var capMat = new T.MeshStandardMaterial({ color: 0xd9b070, roughness: 0.4, metalness: 0.8, flatShading: true });
    var cryMat = new T.MeshBasicMaterial({ color: 0x8fd0ff, fog: false });
    var haloTex = radialTex(T);
    var haloMat = new T.PointsMaterial({ size: 1100, sizeAttenuation: true, map: haloTex, color: 0x6ab8ff,
      transparent: true, opacity: 0.45, blending: T.AdditiveBlending, depthWrite: false, fog: false });

    mk(rockGeo, rockMat, L.rock, colA, colB);
    mk(plinthGeo, marbleMat, L.plinth);
    mk(obelGeo, obelMat, L.obel);
    mk(capGeo, capMat, L.cap);
    mk(cryGeo, cryMat, L.cry);
    mk(blockGeo, marbleMat, L.block);

    var hpos = new Float32Array(halo.length * 3), h;
    for (h = 0; h < halo.length; h++) { hpos[h * 3] = halo[h].x; hpos[h * 3 + 1] = halo[h].y; hpos[h * 3 + 2] = halo[h].z; }
    var pointsGeo = new T.BufferGeometry();
    pointsGeo.setAttribute('position', new T.BufferAttribute(hpos, 3));
    var points = new T.Points(pointsGeo, haloMat);
    points.frustumCulled = false; points.matrixAutoUpdate = false; points.updateMatrix();
    group.add(points); meshes.push(points);

    /* ---- animation: crystals and halos breathe, no allocations ---- */
    ctx.addAnimated(function (t) {
      if (dead) return;
      var sv = Math.sin((t || 0) * 2.3);
      cryMat.color.setRGB(0.45 + 0.15 * sv, 0.75 + 0.1 * sv, 1);
      haloMat.opacity = 0.35 + 0.15 * sv;
    });

    return function () {
      dead = true;
      try { if (group.parent) group.parent.remove(group); } catch (e) {}
      var q;
      for (q = 0; q < meshes.length; q++) { try { meshes[q].dispose(); } catch (e) {} }
      var geos = [rockGeo, plinthGeo, obelGeo, capGeo, cryGeo, blockGeo, pointsGeo];
      for (q = 0; q < geos.length; q++) { try { geos[q].dispose(); } catch (e) {} }
      var mats = [rockMat, marbleMat, obelMat, capMat, cryMat, haloMat];
      for (q = 0; q < mats.length; q++) { try { mats[q].dispose(); } catch (e) {} }
      try { if (haloTex) haloTex.dispose(); } catch (e) {}
      meshes.length = 0; sites.length = 0; halo.length = 0;
      L = null;
    };
  }
})();
