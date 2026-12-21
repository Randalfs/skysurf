/* ARCANE SPIRE SKYLINE - detail layer 3 for theme 'arcane'. Wraps the base 'arcane' apply (and any earlier layers).
   Adds a far ring of obsidian spire clusters and hex citadels with glowing tips, standing on the void floor all the way
   round the course, so the horizon has a readable lit skyline (the existing horizon ridges are fogged out).
   ZONE (hard rule): a site centre (x,z) is accepted only if
     (a) its horizontal distance to every course point is 16000..18500, so every part (reach <= 900 from the centre)
         clears every course point by at least 15100 sideways, and every part stands on the floor plane;
     (b) it is within halfDiag + 16000 of the course centre (inside the existing ridge ring at halfDiag + 20000);
     (c) it is at least 2600 from every already accepted site.
   Floor: floorY = minY - 2500. Tops: every piece is at or below minY + 2700 (5200 above floorY), so nothing enters the
   flight space or sits between the camera and the track. Nothing is placed outside this zone.
   Sites: at most 70, from candidates taken along both sides of the course plus two half circles at the end points.
   Types: spire trio (main spire, two side spires leaning inward up to 0.08 rad, gem on each tip, one glow band on the
   main spire) and hex citadel (every 4th accepted site: tower, four corner spires, crown spire, beacon gem, two bands).
   Obsidian bodies are fogged silhouettes; the gems and bands use fog-free basic materials, so they are what reads.
   Draw calls: 8 InstancedMesh in one group (obsidian spires, obsidian towers, 3 gem colours, 3 band colours).
   No shadows, no lights, no textures, no per-frame work. Geometry, materials, the meshes and the group are all
   disposed by the returned teardown. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'arcane') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('arcane l3', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var PI = Math.PI, SEED = 4303;
  var FLOOR_DROP = 2500, TOP_REL = 5200;
  var ZONE_MIN = 16000, ZONE_MAX = 18500, DIAG_EXTRA = 16000, SPACING = 2600, SITE_MAX = 70;
  var RING_D = 17200, RING_JIT = 600, CAP_HALF = 6, CAP_STEP = 15 * PI / 180, MAX_LEAN = 0.08;
  var CITADEL_EVERY = 4, SITE_R = 900;
  var GLOW = [[1.1, 0.45, 2.0], [0.45, 1.6, 2.0], [1.9, 0.4, 1.45]];

  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  function build(ctx) {
    var T = ctx.THREE || window.THREE;
    var P = ctx.path;
    if (!T || !P || P.length < 8 || !ctx.add) return null;
    var PL = P.length, i, j, k, n;

    // ---- bounds of the whole run, computed from every path point
    var minX = 1e9, maxX = -1e9, minY = 1e9, minZ = 1e9, maxZ = -1e9;
    var PX = [], PZ = [];
    for (i = 0; i < PL; i++) {
      n = P[i].p;
      PX.push(n[0]); PZ.push(n[2]);
      if (n[0] < minX) minX = n[0];
      if (n[0] > maxX) maxX = n[0];
      if (n[1] < minY) minY = n[1];
      if (n[2] < minZ) minZ = n[2];
      if (n[2] > maxZ) maxZ = n[2];
    }
    var bcx = (minX + maxX) / 2, bcz = (minZ + maxZ) / 2;
    var halfDiag = Math.sqrt(Math.pow((maxX - minX) / 2, 2) + Math.pow((maxZ - minZ) / 2, 2));
    var floorY = minY - FLOOR_DROP;
    var rnd = prng(SEED);

    // horizontal distance from (x,z) to the nearest course point
    function scan(x, z) {
      var best = 1e18, q, dx, dz, d;
      for (q = 0; q < PL; q++) { dx = PX[q] - x; dz = PZ[q] - z; d = dx * dx + dz * dz; if (d < best) best = d; }
      return Math.sqrt(best);
    }

    // ---- candidates: two per sampled path point (right and left), then two end caps of 13 each
    var cands = [];
    var step = Math.max(1, Math.floor(PL / 60)), side, rx, rz, rl, dd;
    for (i = 0; i < PL; i += step) {
      rx = P[i].r[0]; rz = P[i].r[2];
      rl = Math.sqrt(rx * rx + rz * rz);
      if (rl < 1e-6) continue;
      rx /= rl; rz /= rl;
      for (side = -1; side <= 1; side += 2) {
        dd = RING_D + (rnd() * 2 - 1) * RING_JIT;
        cands.push([PX[i] + side * rx * dd, PZ[i] + side * rz * dd]);
      }
    }
    function capCands(ei, ni) {
      var ox = PX[ei] - PX[ni], oz = PZ[ei] - PZ[ni];
      var ol = Math.sqrt(ox * ox + oz * oz), s, a, c, sn;
      if (ol < 1e-6) return;
      ox /= ol; oz /= ol;
      for (s = -CAP_HALF; s <= CAP_HALF; s++) {
        a = s * CAP_STEP; c = Math.cos(a); sn = Math.sin(a);
        cands.push([PX[ei] + (ox * c - oz * sn) * RING_D, PZ[ei] + (ox * sn + oz * c) * RING_D]);
      }
    }
    capCands(0, Math.min(PL - 1, 8));
    capCands(PL - 1, Math.max(0, PL - 9));

    // ---- filter candidates through the ZONE rule, stop at SITE_MAX
    var sites = [], lim = halfDiag + DIAG_EXTRA;
    var x, z, sd, ok, ddx, ddz;
    for (k = 0; k < cands.length && sites.length < SITE_MAX; k++) {
      x = cands[k][0]; z = cands[k][1];
      ddx = x - bcx; ddz = z - bcz;
      if (Math.sqrt(ddx * ddx + ddz * ddz) > lim) continue;
      sd = scan(x, z);
      if (sd < ZONE_MIN || sd > ZONE_MAX) continue;
      ok = true;
      for (j = 0; j < sites.length; j++) {
        ddx = x - sites[j].x; ddz = z - sites[j].z;
        if (ddx * ddx + ddz * ddz < SPACING * SPACING) { ok = false; break; }
      }
      if (!ok) continue;
      sites.push({ x: x, z: z, idx: sites.length });
    }

    // ---- geometry and materials, created once per apply
    var geos = [], mats = [], ims = [];
    var GSPIRE = new T.ConeGeometry(1, 1, 6); GSPIRE.translate(0, 0.5, 0); geos.push(GSPIRE);
    var GTOWER = new T.CylinderGeometry(0.8, 1, 1, 6); GTOWER.translate(0, 0.5, 0); geos.push(GTOWER);
    var GGEM = new T.OctahedronGeometry(1, 0); geos.push(GGEM);
    var GBAND = new T.CylinderGeometry(1, 1, 1, 6, 1, true); GBAND.translate(0, 0.5, 0); geos.push(GBAND);

    var MOBS = new T.MeshStandardMaterial({
      color: 0x241246, emissive: 0x2a0a60, emissiveIntensity: 0.8, roughness: 0.4, metalness: 0.3, flatShading: true
    });
    mats.push(MOBS);
    var MGEM = [], MBAND = [];
    for (k = 0; k < 3; k++) {
      MGEM.push(new T.MeshBasicMaterial({ color: new T.Color(GLOW[k][0], GLOW[k][1], GLOW[k][2]), fog: false, toneMapped: false }));
      MBAND.push(new T.MeshBasicMaterial({ color: new T.Color(GLOW[k][0], GLOW[k][1], GLOW[k][2]), fog: false, toneMapped: false, side: T.DoubleSide }));
      mats.push(MGEM[k]); mats.push(MBAND[k]);
    }

    // ---- shared scratch objects (compose copies everything out immediately)
    var POS = new T.Vector3(), SCL = new T.Vector3(), TIP = new T.Vector3(), AX = new T.Vector3();
    var IDQ = new T.Quaternion(), Q2 = new T.Quaternion(), TM = new T.Matrix4(), tmp = new T.Matrix4();

    // ---- instance buckets keyed by geometry+material: each bucket becomes one InstancedMesh
    var buckets = {}, bucketOrder = [];
    function bucket(key, g, m) {
      var b = buckets[key];
      if (!b) { b = { g: g, m: m, items: [] }; buckets[key] = b; bucketOrder.push(b); }
      return b;
    }
    function put(b, px, py, pz, quat, sx, sy, sz) {
      POS.set(px, py, pz); SCL.set(sx, sy, sz);
      TM.compose(POS, quat, SCL);
      b.items.push(TM.toArray());
    }
    // tall spire standing on (bx, by, bz), tilted inward by lean toward (dirx, dirz); returns its tip position
    function spire(b, bx, by, bz, R, H, dirx, dirz, lean) {
      var q = IDQ, al;
      if (lean > 0 && (dirx || dirz)) {
        AX.set(dirz, 0, -dirx);
        al = Math.sqrt(AX.x * AX.x + AX.z * AX.z);
        AX.set(AX.x / al, 0, AX.z / al);
        Q2.setFromAxisAngle(AX, lean);
        q = Q2;
        by += R * Math.sin(lean); // keeps the lowest rim point on the floor plane
      }
      put(b, bx, by, bz, q, R, H, R);
      TIP.set(0, H, 0).applyQuaternion(q);
      return { x: bx + TIP.x, y: by + TIP.y, z: bz + TIP.z };
    }
    function gem(b, x0, y0, z0, w, h) { put(b, x0, y0, z0, IDQ, w / 2, h / 2, w / 2); }
    function band(b, x0, y0, z0, r, h) { put(b, x0, y0, z0, IDQ, r, h, r); }

    var bSpire = bucket('spire', GSPIRE, MOBS);
    var bTower = bucket('tower', GTOWER, MOBS);
    var bGem = [], bBand = [];
    for (k = 0; k < 3; k++) { bGem.push(bucket('gem' + k, GGEM, MGEM[k])); bBand.push(bucket('band' + k, GBAND, MBAND[k])); }

    // ---- place the sites
    var st, cx, cz, phi, glow, s, a, ca, sa, off, R, H, R2, H2, lean, gw, gh, sw, sh, tip, sx, sz, TH, crownY, cr, cs;
    for (k = 0; k < sites.length; k++) {
      st = sites[k]; cx = st.x; cz = st.z;
      phi = rnd() * 2 * PI;
      glow = st.idx % 3;

      if (st.idx % CITADEL_EVERY === CITADEL_EVERY - 1) {
        // B citadel: tower, four corner spires, crown spire, beacon gem, two glow bands
        TH = 2600 + rnd() * 600;
        put(bTower, cx, floorY, cz, IDQ, 600, TH, 600);
        for (s = 0; s < 4; s++) {
          a = phi + PI / 4 + s * PI / 2;
          put(bSpire, cx + Math.cos(a) * 700, floorY, cz + Math.sin(a) * 700, IDQ, 170, 1300, 170);
        }
        crownY = floorY + TH;
        put(bSpire, cx, crownY, cz, IDQ, 300, 1200, 300);
        gem(bGem[1], cx, crownY + 1200, cz, 150, 420);
        band(bBand[2], cx, floorY + TH * 0.4 - 40, cz, 560, 80);
        band(bBand[2], cx, floorY + TH * 0.75 - 40, cz, 520, 80);
      } else {
        // A spire trio: main spire with gem and glow band, two leaning side spires with gems
        R = 380 + rnd() * 140;
        H = 3400 + rnd() * 1600;
        gw = 60 + rnd() * 30; gh = 260 + rnd() * 120;
        H = Math.min(H, TOP_REL - gh / 2 - 10);
        put(bSpire, cx, floorY, cz, IDQ, R, H, R);
        gem(bGem[glow], cx, floorY + H, cz, gw, gh);
        band(bBand[glow], cx, floorY + 0.55 * H - 30, cz, R * 0.5, 60);

        for (s = 0; s < 2; s++) {
          a = phi + (s === 0 ? 2.1 : -2.1) + (rnd() - 0.5) * 0.4;
          off = 350 + rnd() * 200;
          R2 = 220 + rnd() * 100;
          H2 = 1500 + rnd() * 1300;
          lean = rnd() * MAX_LEAN;
          sw = 60 + rnd() * 30; sh = 260 + rnd() * 120;
          ca = Math.cos(a); sa = Math.sin(a);
          sx = cx + ca * off; sz = cz + sa * off;
          tip = spire(bSpire, sx, floorY, sz, R2, H2, -ca, -sa, lean);
          gem(bGem[glow], tip.x, tip.y, tip.z, sw, sh);
        }
      }
    }

    // ---- one InstancedMesh per bucket, all in one group
    var group = new T.Group();
    group.userData = group.userData || {};
    group.userData.arena = 1;
    for (k = 0; k < bucketOrder.length; k++) {
      var b = bucketOrder[k], cnt = b.items.length;
      if (!cnt) continue;
      var im = new T.InstancedMesh(b.g, b.m, cnt);
      for (j = 0; j < cnt; j++) { tmp.fromArray(b.items[j]); im.setMatrixAt(j, tmp); }
      im.instanceMatrix.needsUpdate = true;
      im.castShadow = false;
      im.receiveShadow = false;
      im.frustumCulled = false;
      im.matrixAutoUpdate = false;
      im.userData = im.userData || {};
      im.userData.arena = 1;
      group.add(im);
      ims.push(im);
    }
    ctx.add(group);

    return function () {
      if (group.parent) group.parent.remove(group);
      for (var q2 = 0; q2 < ims.length; q2++) { try { if (ims[q2].dispose) ims[q2].dispose(); } catch (e) {} }
      for (var g2 = 0; g2 < geos.length; g2++) { try { geos[g2].dispose(); } catch (e) {} }
      for (var m2 = 0; m2 < mats.length; m2++) { try { mats[m2].dispose(); } catch (e) {} }
      ims.length = 0; geos.length = 0; mats.length = 0;
      bucketOrder.length = 0; buckets = {}; cands.length = 0; sites.length = 0;
    };
  }
})();
