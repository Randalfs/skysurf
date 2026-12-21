/* GALAXY - detail layer L1: DERELICT SHIPYARD, LEFT FLANK.
   Wraps the 'galaxy' ThemePack entry (theme_galaxy.js and any earlier layers run first). Adds a chain of floating
   orbital dock clusters far out on the LEFT side of the course, below track level, filling the gap between the stage
   scenery (about 12000 sideways) and the horizon spires. Each cluster: a hexagonal hub, two dock rings, four arms,
   six solar panels, two cargo hulls and twelve beacons, all drawn through shared InstancedMesh objects (7 draw calls).
   Clearance rules: anchors every 36 path points; candidate centres sit 13000-19000 sideways on the left (minus the
   right vector), the nearest course point is >= 12000 away and lies on the left side (signed offset <= -3000), clusters
   are >= 6500 apart, and the cluster footprint (2400 * scale) never reaches the course. Tops are capped 700-2200 under
   the lowest course point within 20000 horizontal units, and bases stay at least 1500 above the floor (lowest course
   point minus 2500). Scale drops below 1 only to satisfy the floor; clusters under 0.5 are skipped. Up to 14 clusters.
   Placement and jitter use a seeded PRNG (0x6A11), so the layout is identical on every apply. Build-time only: no
   per-frame work, no shadows, no transparency, no additive blending, no textures, no external assets. Geometries and
   materials are disposed on teardown. Classic script, Three.js r160 global THREE. Procedural only. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'galaxy') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('galaxy l1', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var PI = Math.PI, TWO_PI = 2 * PI, SEED = 0x6A11, H = 3000, MAX_CL = 14;
  var ANCHOR0 = 20, ANCHOR_STEP = 36, LAT0 = 13000, LAT_SPAN = 3000, LAT_STEP = 1500, LAT_MAX = 19000;
  var MIN_DMIN = 12000, CAP_REACH = 20000, SIDE_MIN = -3000, CL_SEP = 6500;
  var TOP_GAP = 700, TOP_JIT = 1500, FLOOR_GAP = 1500, S_MIN = 0.5;

  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  function build(ctx) {
    var T = ctx.THREE || window.THREE, path = ctx.path || [], PL = path.length, rnd = prng(SEED);
    if (!T || PL < 8) return null;
    var made = [], group = new T.Group(), clusters = [], k, a, minY = Infinity;
    for (k = 0; k < PL; k++) if (path[k] && path[k].p && path[k].p[1] < minY) minY = path[k].p[1];
    if (!isFinite(minY)) return null;
    var floorY = minY - 2500;

    /* ---- placement: first accepted lat per anchor, scanning every course point ---- */
    for (a = ANCHOR0; a < PL - ANCHOR0 && clusters.length < MAX_CL; a += ANCHOR_STEP) {
      var P = path[a]; if (!P || !P.p || !P.r) continue;
      var rl = Math.sqrt(P.r[0] * P.r[0] + P.r[2] * P.r[2]); if (rl < 1e-6) continue;
      var rnx = P.r[0] / rl, rnz = P.r[2] / rl;
      var lat = LAT0 + rnd() * LAT_SPAN, hit = null;
      for (; lat <= LAT_MAX && !hit; lat += LAT_STEP) {
        var cx = P.p[0] - rnx * lat, cz = P.p[2] - rnz * lat;
        var dmin = Infinity, j = -1, capMin = Infinity, q, dx, dz, d;
        for (k = 0; k < PL; k++) {
          q = path[k]; if (!q || !q.p) continue;
          dx = q.p[0] - cx; dz = q.p[2] - cz; d = Math.sqrt(dx * dx + dz * dz);
          if (d < dmin) { dmin = d; j = k; }
          if (d <= CAP_REACH && q.p[1] < capMin) capMin = q.p[1];
        }
        if (j < 0 || dmin < MIN_DMIN || !isFinite(capMin)) continue;
        var rj = path[j].r; if (!rj) continue;
        var rjl = Math.sqrt(rj[0] * rj[0] + rj[2] * rj[2]); if (rjl < 1e-6) continue;
        var s = ((cx - path[j].p[0]) * rj[0] + (cz - path[j].p[2]) * rj[2]) / rjl;
        if (s > SIDE_MIN) continue;
        var near = false;
        for (k = 0; k < clusters.length; k++) {
          dx = clusters[k].cx - cx; dz = clusters[k].cz - cz;
          if (dx * dx + dz * dz < CL_SEP * CL_SEP) { near = true; break; }
        }
        if (near) continue;
        hit = { cx: cx, cz: cz, capMin: capMin };
      }
      if (!hit) continue;
      var topY = hit.capMin - TOP_GAP - rnd() * TOP_JIT, S = 1;
      if (topY - H * S < floorY + FLOOR_GAP) S = (topY - (floorY + FLOOR_GAP)) / H;
      if (S < S_MIN) continue;
      clusters.push({ cx: hit.cx, cz: hit.cz, S: S, base: topY - H * S, yaw: rnd() * TWO_PI });
    }

    /* ---- shared geometry and materials ---- */
    function keep(o) { made.push(o); return o; }
    function mat(M, p) { return keep(new M(p)); }
    var hull = mat(T.MeshLambertMaterial, { color: 0x9aa2ad, flatShading: true, fog: true });
    var hull2 = mat(T.MeshLambertMaterial, { color: 0x5c6a86, flatShading: true, fog: true });
    var dark = mat(T.MeshLambertMaterial, { color: 0x141a3e, flatShading: true, fog: true });
    var panelM = mat(T.MeshLambertMaterial, { color: 0x18305e, emissive: 0x0a1c3a, flatShading: true, fog: true });
    var glowCyan = mat(T.MeshBasicMaterial, { color: 0x6fd8ff, fog: true });
    var glowAmber = mat(T.MeshBasicMaterial, { color: 0xffb347, fog: true });

    var gHub = keep(new T.CylinderGeometry(420, 560, 3000, 6));
    var gRing = keep(new T.TorusGeometry(1500, 90, 6, 24)); gRing.rotateX(PI / 2);
    var gArm = keep(new T.BoxGeometry(1900, 120, 160));
    var gPanel = keep(new T.BoxGeometry(900, 24, 460));
    var gCargo = keep(new T.CylinderGeometry(220, 220, 1300, 8)); gCargo.rotateZ(PI / 2);
    var gCyan = keep(new T.OctahedronGeometry(70, 0));
    var gAmber = keep(new T.OctahedronGeometry(60, 0));

    function mkMesh(g, m, n) {
      var im = new T.InstancedMesh(g, m, n);
      im.castShadow = false; im.receiveShadow = false; im.frustumCulled = false; im.matrixAutoUpdate = false;
      group.add(im); return im;
    }

    if (clusters.length) {
      var nHub = MAX_CL * 1, nRing = MAX_CL * 2, nArm = MAX_CL * 4, nPanel = MAX_CL * 6;
      var nCargo = MAX_CL * 2, nCyan = MAX_CL * 8, nAmber = MAX_CL * 4;
      var mHub = mkMesh(gHub, hull, nHub), mRing = mkMesh(gRing, hull, nRing), mArm = mkMesh(gArm, dark, nArm);
      var mPanel = mkMesh(gPanel, panelM, nPanel), mCargo = mkMesh(gCargo, hull2, nCargo);
      var mCyan = mkMesh(gCyan, glowCyan, nCyan), mAmber = mkMesh(gAmber, glowAmber, nAmber);

      var AXY = new T.Vector3(0, 1, 0), AXZ = new T.Vector3(0, 0, 1);
      var cm = new T.Matrix4(), pm = new T.Matrix4(), om = new T.Matrix4();
      var qI = new T.Quaternion(), qa = new T.Quaternion(), qb = new T.Quaternion(), qc = new T.Quaternion(), cq = new T.Quaternion();
      var pv = new T.Vector3(), sv = new T.Vector3(), cv = new T.Vector3();
      var iHub = 0, iRing = 0, iArm = 0, iPanel = 0, iCargo = 0, iCyan = 0, iAmber = 0;

      /* local piece transform -> cluster transform -> instance slot (all reused, build time only) */
      function put(im, idx, px, py, pz, q, sc) {
        pv.set(px, py, pz); sv.set(sc, sc, sc);
        pm.compose(pv, q, sv);
        om.multiplyMatrices(cm, pm);
        im.setMatrixAt(idx, om);
      }
      function qY(ang) { return qa.setFromAxisAngle(AXY, ang); }

      for (k = 0; k < clusters.length; k++) {
        var cl = clusters[k], c, th, ang;
        cv.set(cl.cx, cl.base, cl.cz); cq.setFromAxisAngle(AXY, cl.yaw); sv.set(cl.S, cl.S, cl.S);
        cm.compose(cv, cq, sv);

        /* HUB */
        put(mHub, iHub++, 0, 1500, 0, qI, 1);

        /* DOCK RINGS: ring 1 at y 900, ring 2 at y 2200 scaled 0.75 */
        put(mRing, iRing++, 0, 900, 0, qI, 1);
        put(mRing, iRing++, 0, 2200, 0, qI, 0.75);

        /* ARMS: four, long axis radial */
        for (c = 0; c < 4; c++) {
          th = c * PI / 2;
          put(mArm, iArm++, Math.cos(th) * 1150, 1500, Math.sin(th) * 1150, qY(-th), 1);
        }

        /* SOLAR PANELS: six, tangential long axis, radial width, tilted 0.35 about the radial axis */
        for (c = 0; c < 6; c++) {
          ang = c * PI / 3 + 0.3;
          qb.setFromAxisAngle(AXZ, 0.35);
          qa.setFromAxisAngle(AXY, PI / 2 - ang);
          qc.multiplyQuaternions(qa, qb);
          put(mPanel, iPanel++, Math.cos(ang) * 2000, 1500 + (c % 2 ? 500 : -500), Math.sin(ang) * 2000, qc, 1);
        }

        /* CARGO HULLS: two, docked on ring 1, axis radial */
        for (c = 0; c < 2; c++) {
          th = rnd() * TWO_PI;
          put(mCargo, iCargo++, Math.cos(th) * 1500, 900, Math.sin(th) * 1500, qY(-th), 1);
        }

        /* CYAN BEACONS: four arm tips, hub top, hub bottom, two on ring 2 (tips kept inside 0..3000) */
        for (c = 0; c < 4; c++) {
          th = c * PI / 2;
          put(mCyan, iCyan++, Math.cos(th) * 2100, 1500, Math.sin(th) * 2100, qI, 1);
        }
        put(mCyan, iCyan++, 0, 2930, 0, qI, 1);
        put(mCyan, iCyan++, 0, 70, 0, qI, 1);
        put(mCyan, iCyan++, 1125, 2200, 0, qI, 1);
        put(mCyan, iCyan++, -1125, 2200, 0, qI, 1);

        /* AMBER BEACONS: four, on the panel ring between the arms */
        for (c = 0; c < 4; c++) {
          th = c * PI / 2 + PI / 4;
          put(mAmber, iAmber++, Math.cos(th) * 2000, 1500, Math.sin(th) * 2000, qI, 1);
        }
      }

      mHub.count = iHub; mRing.count = iRing; mArm.count = iArm; mPanel.count = iPanel;
      mCargo.count = iCargo; mCyan.count = iCyan; mAmber.count = iAmber;
      mHub.instanceMatrix.needsUpdate = true; mRing.instanceMatrix.needsUpdate = true;
      mArm.instanceMatrix.needsUpdate = true; mPanel.instanceMatrix.needsUpdate = true;
      mCargo.instanceMatrix.needsUpdate = true; mCyan.instanceMatrix.needsUpdate = true;
      mAmber.instanceMatrix.needsUpdate = true;
    }

    if (typeof ctx.add === 'function') ctx.add(group);
    else if (ctx.scene) ctx.scene.add(group);

    return function () {
      try { if (group.parent) group.parent.remove(group); } catch (e) {}
      made.forEach(function (o) { try { o.dispose(); } catch (e) {} });
    };
  }
})();
