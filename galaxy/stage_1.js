/* GALAXY STAGE 1: "Twin-sun desert planet"
   Original setting (generic sci-fi). Sand dunes, mesas, rock stacks, half-buried hull wrecks, moisture-vapour towers,
   two suns low in a bleached sky. Scenery is built only for path indices range.i0..range.i1, kept >= 3000 lateral.
   Instanced ids (6): rock, cactus, cargo wreck, hull plate (gx1 pack, Quaternius + Kenney Space Kit, CC0),
   dune dome and mesa column (procedural). Everything else is one-off hero meshes.
   Contract: (window.GalaxyStages = window.GalaxyStages || [])[0] = { name, sky, fog, hemi, sun, ramp, post, particles, build(ctx, range) }. */
(function () {
  var PACK = 'gx1';
  var TAU = Math.PI * 2;

  function rng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }

  /* packed CC0 model geometry via NatureKit (shared cache, do not edit) or null if the pack is missing */
  function packGeo(id) {
    if (!(window.NatureKit && window.NaturePacks && window.NaturePacks[PACK])) return null;
    return NatureKit.geometry(PACK, id) || null;
  }

  /* point and lateral unit vector (horizontal, right of travel) for path index i */
  function pathInfo(P, i) {
    var a = P[Math.max(0, i - 1)].p, b = P[Math.min(P.length - 1, i + 1)].p;
    var tx = b[0] - a[0], tz = b[2] - a[2], L = Math.sqrt(tx * tx + tz * tz) || 1;
    var rx = -tz / L, rz = tx / L, r = P[i].r;
    if (r) { rx = r[0]; rz = r[2]; }
    return { p: P[i].p, tx: tx / L, tz: tz / L, rx: rx, rz: rz };
  }

  /* one InstancedMesh per call (one id), deterministic placement inside [i0, i1] */
  function scatter(T, ctx, i0, i1, o) {
    var P = ctx.path, R = rng(o.seed), span = i1 - i0 + 1, n = o.n;
    var mesh = new T.InstancedMesh(o.geo, o.mat, n);
    var m = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler(), s = new T.Vector3(), pos = new T.Vector3(), c = new T.Color();
    var k, idx, info, side, lat, x, z, gy, h, sx, sy, sz, px, py, pz;
    for (k = 0; k < n; k++) {
      idx = i0 + Math.floor(R() * span);
      info = pathInfo(P, idx);
      side = R() < 0.5 ? -1 : 1;
      lat = o.lat[0] + Math.pow(R(), o.bias || 1) * (o.lat[1] - o.lat[0]);
      /* jitter along the track direction (perpendicular to the lateral vector) so the lateral distance stays >= lat */
      var jit = (R() - 0.5) * (o.spread || 400);
      x = info.p[0] + info.rx * lat * side - info.rz * jit;
      z = info.p[2] + info.rz * lat * side + info.rx * jit;
      gy = (typeof ctx.groundY === 'function') ? ctx.groundY(x, z) : info.p[1] - 40;
      h = o.h[0] + R() * (o.h[1] - o.h[0]);
      if (o.packed) { sx = sy = sz = h / o.geoH; }
      else { sx = sz = o.w[0] + R() * (o.w[1] - o.w[0]); sy = h; }
      py = gy - (o.sink || 0) * h;
      pos.set(x, py, z);
      e.set((R() - 0.5) * (o.tilt || 0), R() * TAU, (R() - 0.5) * (o.tilt || 0));
      q.setFromEuler(e);
      s.set(sx, sy, sz);
      m.compose(pos, q, s);
      mesh.setMatrixAt(k, m);
      if (o.colors) { c.set(o.colors[Math.floor(R() * o.colors.length)]); mesh.setColorAt(k, c); }
    }
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.castShadow = false; mesh.receiveShadow = false;
    return mesh;
  }

  function build(ctx, range) {
    var T = window.THREE, P = ctx.path || [];
    var g = new T.Group(); g.name = 'galaxy_stage_1_twin_sun_desert';
    if (P.length < 4) return g;
    var i0 = clamp(Math.floor(range.i0), 0, P.length - 1), i1 = clamp(Math.floor(range.i1), i0, P.length - 1);
    var span = i1 - i0 + 1, f = clamp(span / 300, 0.25, 1), mid = Math.floor((i0 + i1) / 2), midInfo = pathInfo(P, mid);
    var ax = midInfo.p[0], ay = midInfo.p[1], az = midInfo.p[2];
    var mat, geo, mesh, mm, i;
    var dust = 0xd9a766;

    /* ---- instanced scenery: 6 ids total ---- */
    var rockGeo = packGeo('gx1_rock_b');
    if (rockGeo) {
      mat = new T.MeshLambertMaterial({ vertexColors: true, color: 0xb98a63 });
      g.add(scatter(T, ctx, i0, i1, { geo: rockGeo, mat: mat, packed: true, geoH: rockGeo.userData.h,
        n: Math.round(110 * f), seed: 1101, lat: [3000, 6000], bias: 1.3, h: [180, 520], spread: 700, sink: 0.2, tilt: 0.3 }));
    }
    var cactusGeo = packGeo('gx1_cactus_a');
    if (cactusGeo) {
      mat = new T.MeshLambertMaterial({ vertexColors: true, color: 0xc9c08a });
      g.add(scatter(T, ctx, i0, i1, { geo: cactusGeo, mat: mat, packed: true, geoH: cactusGeo.userData.h,
        n: Math.round(40 * f), seed: 1202, lat: [3200, 5200], h: [900, 1700], spread: 500, sink: 0.05, tilt: 0.12 }));
    }
    var cargoGeo = packGeo('gx1_wreck_cargo');
    if (cargoGeo) {
      mat = new T.MeshLambertMaterial({ vertexColors: true, color: 0xb9a48a });
      g.add(scatter(T, ctx, i0, i1, { geo: cargoGeo, mat: mat, packed: true, geoH: cargoGeo.userData.h,
        n: Math.max(2, Math.round(12 * f)), seed: 1303, lat: [3300, 4800], h: [600, 700], sink: 0.35, tilt: 0.28 }));
    }
    var hullGeo = packGeo('gx1_hull_sides');
    if (hullGeo) {
      mat = new T.MeshLambertMaterial({ vertexColors: true, color: 0xa89c90 });
      g.add(scatter(T, ctx, i0, i1, { geo: hullGeo, mat: mat, packed: true, geoH: hullGeo.userData.h,
        n: Math.max(2, Math.round(12 * f)), seed: 1404, lat: [3600, 5200], h: [700, 1000], sink: 0.4, tilt: 0.5 }));
    }

    /* dune: upper hemisphere, unit radius, base at y=0 */
    var duneGeo = new T.SphereGeometry(1, 14, 7, 0, TAU, 0, Math.PI / 2);
    mat = new T.MeshLambertMaterial({ color: 0xffffff });
    g.add(scatter(T, ctx, i0, i1, { geo: duneGeo, mat: mat, packed: false, w: [900, 1900], h: [260, 520], colors: [0xe0b274, 0xd49a5c, 0xf0c88f],
      n: Math.round(80 * f), seed: 1505, lat: [3000, 9000], spread: 900, sink: 0.15 }));

    /* mesa: tapered column with a flat top, base at y=0, unit size */
    var mesaGeo = new T.CylinderGeometry(0.82, 1, 1, 10, 1, false);
    mesaGeo.translate(0, 0.5, 0);
    mat = new T.MeshLambertMaterial({ color: 0xffffff });
    g.add(scatter(T, ctx, i0, i1, { geo: mesaGeo, mat: mat, packed: false, w: [1100, 2000], h: [1600, 3600], colors: [0xb8673e, 0xa35a36, 0xc98451, 0x8c4a2d],
      n: Math.round(50 * f), seed: 1606, lat: [7000, 12000], spread: 1200, sink: 0.02 }));

    /* ---- hero backdrop: twin suns low in a bleached sky (fog off so they stay visible) ---- */
    var sunSpecs = [
      { c: 0xffd29a, gc: 0xff9a4a, r: 1400, off: [-16000, 5200, 15000] },
      { c: 0xfff3dc, gc: 0xffe3b0, r: 1000, off: [14000, 6400, 17000] }
    ];
    for (i = 0; i < sunSpecs.length; i++) {
      var sp = sunSpecs[i];
      mesh = new T.Mesh(new T.SphereGeometry(sp.r, 24, 16), new T.MeshBasicMaterial({ color: sp.c, fog: false }));
      mesh.position.set(ax + sp.off[0], ay + sp.off[1], az + sp.off[2]);
      g.add(mesh);
      mesh = new T.Mesh(new T.SphereGeometry(sp.r * 2.6, 20, 12), new T.MeshBasicMaterial({ color: sp.gc, transparent: true, opacity: 0.16, depthWrite: false, fog: false, blending: T.AdditiveBlending }));
      mesh.position.set(ax + sp.off[0], ay + sp.off[1], az + sp.off[2]);
      g.add(mesh);
    }

    /* hero: giant half-buried hull plate and a flat-top butte on the far side */
    if (hullGeo) {
      mesh = new T.Mesh(hullGeo, new T.MeshLambertMaterial({ vertexColors: true, color: 0x8a7e72 }));
      var hs = 2400 / hullGeo.userData.h;
      mesh.scale.set(hs, hs, hs);
      mesh.position.set(ax + midInfo.rx * 6500, ay - 0.4 * 2400, az + midInfo.rz * 6500);
      mesh.rotation.set(0.32, 0.9, -0.12);
      g.add(mesh);
    }
    var butte = new T.Mesh(mesaGeo, new T.MeshLambertMaterial({ color: 0x9a5234 }));
    butte.scale.set(3200, 4500, 3200);
    butte.position.set(ax - midInfo.rx * 11000, ay, az - midInfo.rz * 11000);
    g.add(butte);

    /* rock arches: half torus, plane parallel to the track, legs in the ground */
    var archGeo = new T.TorusGeometry(1, 0.22, 8, 28, Math.PI);
    var archMat = new T.MeshLambertMaterial({ color: 0xa86a48 });
    var archAt = [[Math.floor(i0 + span * 0.3), 3800, 1], [Math.floor(i0 + span * 0.7), -4700, -1]];
    for (i = 0; i < archAt.length; i++) {
      var ai = clamp(archAt[i][0], 0, P.length - 1), ap = pathInfo(P, ai);
      mesh = new T.Mesh(archGeo, archMat);
      mesh.scale.set(1300, 1300, 900);
      var side = archAt[i][1] < 0 ? -1 : 1, al = Math.abs(archAt[i][1]);
      mesh.position.set(ap.p[0] + ap.rx * al * side, ap.p[1] - 30, ap.p[2] + ap.rz * al * side);
      mesh.rotation.set(0, Math.atan2(-ap.tz, ap.tx), 0);
      g.add(mesh);
    }

    /* moisture-vapour towers: shared geometry, a few units only */
    var towerBody = new T.CylinderGeometry(22, 40, 1500, 10, 1, false); towerBody.translate(0, 750, 0);
    var towerCap = new T.SphereGeometry(110, 12, 8, 0, TAU, 0, Math.PI / 2); towerCap.translate(0, 1500, 0);
    var towerRing = new T.TorusGeometry(90, 9, 6, 16); towerRing.rotateX(Math.PI / 2); towerRing.translate(0, 1380, 0);
    var vapourGeo = new T.CylinderGeometry(60, 200, 1200, 12, 1, true); vapourGeo.translate(0, 2100, 0);
    var bodyMat = new T.MeshLambertMaterial({ color: 0xdad3c6 });
    var capMat = new T.MeshLambertMaterial({ color: 0x9fb4c0 });
    var vapourMat = new T.MeshBasicMaterial({ color: 0xeef7ff, transparent: true, opacity: 0.16, depthWrite: false, side: T.DoubleSide, fog: false });
    var towerSpots = [0.15, 0.4, 0.62, 0.88];
    for (i = 0; i < towerSpots.length; i++) {
      var ti = clamp(i0 + Math.floor(span * towerSpots[i]), 0, P.length - 1), tp = pathInfo(P, ti);
      var tSide = i % 2 ? -1 : 1, tLat = 3400 + (i * 290) % 900;
      var tx = tp.p[0] + tp.rx * tLat * tSide, tz = tp.p[2] + tp.rz * tLat * tSide, ty = tp.p[1] - 20;
      var tg = new T.Group(); tg.position.set(tx, ty, tz);
      tg.add(new T.Mesh(towerBody, bodyMat));
      tg.add(new T.Mesh(towerCap, capMat));
      tg.add(new T.Mesh(towerRing, capMat));
      tg.add(new T.Mesh(vapourGeo, vapourMat));
      g.add(tg);
    }

    return g;
  }

  (window.GalaxyStages = window.GalaxyStages || [])[0] = {
    name: 'Twin-sun desert planet',
    sky: { top: 0x3d6f9e, mid: 0xeacb9a, bottom: 0xf2a25c },
    fog: { color: 0xe7b57c, near: 6000, far: 30000 },
    hemi: { sky: 0xdfe9ff, ground: 0x8a5a33, intensity: 0.9 },
    sun: { color: 0xffd6a0, intensity: 1.2 },
    ramp: { color: 0xc9824a, emissive: 0x331a08 },
    post: { bloom: 0.35, saturation: 1.15, contrast: 1.08, exposure: 1.05, tint: [1.05, 0.98, 0.9] },
    particles: { color: 0xd9a766, size: 2.2, count: 300, speed: 0.6, kind: 'dust' },
    build: build
  };
})();
