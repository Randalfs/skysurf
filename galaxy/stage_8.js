/* GALAXY STAGE 8 - "Space battle in an asteroid field"
   Crimson nebula dusk over a field of tumbling rock. A huge original-design capital ship hangs broadside
   in the distance, a ringed rust-red planet fills the far horizon, and laser-bolt streaks cross the field.
   Procedural only (no packs, no downloads, no franchise shapes): IcosahedronGeometry rocks with
   deterministic vertex displacement, DodecahedronGeometry shards, thin additive box streaks.
   Instanced ids: asteroid, shard, laser (3). Hero meshes: capital ship, planet + rings, moon, explosion glow.
   Placement is deterministic (LCG seeded from the path index), off-track (lateral >= 3000). No per-frame work. */
(function () {
  'use strict';
  var stages = (window.GalaxyStages = window.GalaxyStages || []);

  function lcg(seed) {
    var s = (seed >>> 0) || 1;
    return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  }

  /* deterministic 3D hash in [0,1) so shared vertices get the same displacement */
  function hash3(x, y, z) {
    var h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
    return h - Math.floor(h);
  }

  /* lumpy, cratered rock: icosphere with per-vertex radial noise, flat shaded */
  function rockGeometry(T) {
    var g = new T.IcosahedronGeometry(1, 1), pos = g.attributes.position, v = new T.Vector3(), i;
    for (i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      var n = hash3(Math.round(v.x * 1000), Math.round(v.y * 1000), Math.round(v.z * 1000));
      var s = 0.7 + n * 0.38;
      v.multiplyScalar(s);
      v.y *= 0.82;
      pos.setXYZ(i, v.x, v.y, v.z);
    }
    g.computeVertexNormals();
    return g;
  }

  /* hull plate geometry helper: box at a local position */
  function part(T, geo, mat, x, y, z, sx, sy, sz, rx, ry, rz) {
    var m = new T.Mesh(geo, mat);
    m.position.set(x, y, z);
    if (sx !== undefined) m.scale.set(sx, sy, sz);
    if (rx || ry || rz) m.rotation.set(rx || 0, ry || 0, rz || 0);
    return m;
  }

  /* original capital ship: long gunmetal hull, square prow, bridge tower, three engine blocks, red stripes */
  function buildCapitalShip(T, mats, disposables) {
    var G = new T.Group();
    var boxG = new T.BoxGeometry(1, 1, 1);
    var cylG = new T.CylinderGeometry(1, 1, 1, 14);
    var coneG = new T.ConeGeometry(1, 1, 4, 1);
    coneG.rotateX(Math.PI / 2); /* apex points +z (forward) */
    var discG = new T.CircleGeometry(1, 16);
    disposables.push(boxG, cylG, coneG, discG);

    G.add(part(T, boxG, mats.hull, 0, 0, 0, 1100, 260, 4200));                 /* main hull */
    G.add(part(T, coneG, mats.hull, 0, 0, 2900, 1100, 1600, 1100));             /* square prow */
    G.add(part(T, boxG, mats.hull, 0, 0, -2650, 1000, 300, 700));               /* stern block */
    G.add(part(T, boxG, mats.hull, 0, 230, 900, 380, 220, 820));                /* bridge tower */
    G.add(part(T, boxG, mats.dark, 0, 360, 780, 220, 60, 300));                 /* bridge canopy */
    G.add(part(T, cylG, mats.dark, 0, 520, 760, 18, 460, 18));                  /* antenna mast */
    G.add(part(T, boxG, mats.dark, 0, -130, 0, 900, 40, 3800));                 /* underside slab */
    G.add(part(T, boxG, mats.dark, 0, -95, 1800, 620, 110, 500));               /* belly hangar mouth */
    G.add(part(T, boxG, mats.accent, 560, 40, 0, 22, 60, 4200));                /* side red stripes */
    G.add(part(T, boxG, mats.accent, -560, 40, 0, 22, 60, 4200));
    G.add(part(T, boxG, mats.accent, 0, 150, -900, 1000, 18, 1500));            /* top accent band */

    /* swept fins */
    G.add(part(T, boxG, mats.hull, 760, 0, -1300, 720, 30, 760, 0, -0.45, 0));
    G.add(part(T, boxG, mats.hull, -760, 0, -1300, 720, 30, 760, 0, 0.45, 0));

    /* turrets: small bristling cylinders along the flanks */
    var t, tx, tz;
    for (t = 0; t < 8; t++) {
      tz = -1500 + t * 380;
      tx = (t % 2 ? 1 : -1) * 500;
      G.add(part(T, cylG, mats.dark, tx, 150, tz, 60, 120, 60));
      G.add(part(T, boxG, mats.dark, tx + (t % 2 ? 90 : -90), 150, tz, 120, 30, 30));
    }

    /* three engine blocks with glowing exhaust discs */
    var eg = [-430, 0, 430], k;
    for (k = 0; k < eg.length; k++) {
      G.add(part(T, cylG, mats.hull, eg[k], -40, -2700, 230, 620, 230, Math.PI / 2, 0, 0));
      var disc = new T.Mesh(discG, mats.exhaust);
      disc.position.set(eg[k], -40, -3012);
      disc.rotation.y = Math.PI; /* face aft */
      disc.scale.set(190, 190, 1);
      G.add(disc);
    }
    return G;
  }

  function build(ctx, range) {
    var T = window.THREE;
    var g = new T.Group(), path = ctx.path || [], n = path.length;
    if (!T || n < 4) return g;
    var i0 = Math.max(0, Math.min(n - 1, (range && range.i0) || 0));
    var i1 = Math.max(i0, Math.min(n - 1, (range && range.i1) != null ? range.i1 : n - 1));
    var span = i1 - i0 + 1, rnd = lcg(80817 + i0 * 37), dm = new T.Object3D(), cc = new T.Color();
    var disposables = [], tri = 0;
    var up = new T.Vector3(0, 0, 1), dir = new T.Vector3();

    function lateralPoint(idx, lat) {
      var pt = path[idx], r = pt.r || [1, 0, 0];
      return { pt: pt, x: pt.p[0] + r[0] * lat, z: pt.p[2] + r[2] * lat };
    }
    function side() { return rnd() < 0.5 ? -1 : 1; }

    var mats = {
      rock: new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.92, metalness: 0.08, flatShading: true }),
      shard: new T.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7, metalness: 0.2, flatShading: true, emissive: 0x2a0a06, emissiveIntensity: 0.4 }),
      laser: new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95, blending: T.AdditiveBlending, depthWrite: false, fog: false }),
      hull: new T.MeshStandardMaterial({ color: 0x3a3f4a, roughness: 0.45, metalness: 0.7 }),
      dark: new T.MeshStandardMaterial({ color: 0x17191f, roughness: 0.6, metalness: 0.5 }),
      accent: new T.MeshStandardMaterial({ color: 0xa3202a, roughness: 0.4, metalness: 0.4, emissive: 0x3a0606, emissiveIntensity: 0.5 }),
      exhaust: new T.MeshBasicMaterial({ color: 0xff8a3a, transparent: true, opacity: 0.9, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false }),
      planet: new T.MeshStandardMaterial({ color: 0xb8643a, roughness: 0.85, metalness: 0.0, emissive: 0x3a1206, emissiveIntensity: 0.5, fog: false }),
      ringMat: new T.MeshBasicMaterial({ color: 0xffb27a, transparent: true, opacity: 0.45, side: T.DoubleSide, depthWrite: false, fog: false }),
      glow: new T.MeshBasicMaterial({ color: 0xff6a2a, transparent: true, opacity: 0.55, blending: T.AdditiveBlending, depthWrite: false, fog: false })
    };
    disposables.push(mats.rock, mats.shard, mats.laser, mats.hull, mats.dark, mats.accent, mats.exhaust, mats.planet, mats.ringMat, mats.glow);

    /* 1) tumbling asteroids: large rocks, rust/umber/grey, static random tumble, 3000-9000 out */
    var rockGeo = rockGeometry(T);
    var nRock = Math.min(240, 12 * span);
    var rocks = new T.InstancedMesh(rockGeo, mats.rock, nRock);
    for (var k = 0; k < nRock; k++) {
      var idx = i0 + Math.floor(rnd() * span), lat = (3000 + Math.pow(rnd(), 1.3) * 6000) * side();
      var q = lateralPoint(idx, lat), rad = 120 + Math.pow(rnd(), 2) * 420;
      dm.position.set(q.x, q.pt.p[1] + (rnd() - 0.5) * 3800, q.z);
      dm.rotation.set(rnd() * 6.283, rnd() * 6.283, rnd() * 6.283);
      dm.scale.set(rad * (0.9 + rnd() * 0.3), rad * (0.8 + rnd() * 0.4), rad * (0.9 + rnd() * 0.3));
      dm.updateMatrix();
      rocks.setMatrixAt(k, dm.matrix);
      var j = 0.55 + rnd() * 0.45;
      rocks.setColorAt(k, cc.setRGB(j * 0.95, j * (0.74 + rnd() * 0.1), j * 0.6));
    }
    rocks.instanceMatrix.needsUpdate = true;
    if (rocks.instanceColor) rocks.instanceColor.needsUpdate = true;
    rocks.computeBoundingSphere();
    g.add(rocks);
    tri += nRock * rockGeo.attributes.position.count / 3;

    /* 2) rock shards and debris: small dodecahedra, dark with ember-lit edges, closer to the lanes */
    var shardGeo = new T.DodecahedronGeometry(1, 0);
    disposables.push(shardGeo);
    var nShard = Math.min(260, 16 * span);
    var shards = new T.InstancedMesh(shardGeo, mats.shard, nShard);
    for (k = 0; k < nShard; k++) {
      idx = i0 + Math.floor(rnd() * span);
      lat = (3000 + rnd() * 4500) * side();
      q = lateralPoint(idx, lat);
      var sr = 30 + rnd() * 90;
      dm.position.set(q.x, q.pt.p[1] + (rnd() - 0.5) * 3000, q.z);
      dm.rotation.set(rnd() * 6.283, rnd() * 6.283, rnd() * 6.283);
      dm.scale.set(sr, sr * (0.6 + rnd() * 0.5), sr);
      dm.updateMatrix();
      shards.setMatrixAt(k, dm.matrix);
      j = 0.7 + rnd() * 0.3;
      shards.setColorAt(k, cc.setRGB(j, j * 0.55, j * 0.35));
    }
    shards.instanceMatrix.needsUpdate = true;
    if (shards.instanceColor) shards.instanceColor.needsUpdate = true;
    shards.computeBoundingSphere();
    g.add(shards);
    tri += nShard * 36;

    /* 3) laser-bolt streaks: thin additive boxes crossing the field, red-orange with some cyan */
    var laserGeo = new T.BoxGeometry(1, 1, 1);
    disposables.push(laserGeo);
    var nLaser = Math.min(150, 10 * span);
    var lasers = new T.InstancedMesh(laserGeo, mats.laser, nLaser);
    for (k = 0; k < nLaser; k++) {
      idx = i0 + Math.floor(rnd() * span);
      lat = (3200 + rnd() * 5200) * side();
      q = lateralPoint(idx, lat);
      var len = 420 + rnd() * 900, wd = 5 + rnd() * 9;
      dir.set(rnd() - 0.5, (rnd() - 0.5) * 0.35, rnd() - 0.5).normalize();
      dm.position.set(q.x, q.pt.p[1] + (rnd() - 0.5) * 2600, q.z);
      dm.quaternion.setFromUnitVectors(up, dir);
      dm.scale.set(wd, wd, len);
      dm.updateMatrix();
      lasers.setMatrixAt(k, dm.matrix);
      if (rnd() < 0.2) lasers.setColorAt(k, cc.setRGB(0.35, 0.95, 1.0));
      else lasers.setColorAt(k, cc.setRGB(1.0, 0.32 + rnd() * 0.2, 0.12));
    }
    lasers.instanceMatrix.needsUpdate = true;
    if (lasers.instanceColor) lasers.instanceColor.needsUpdate = true;
    lasers.computeBoundingSphere();
    g.add(lasers);
    tri += nLaser * 12;
    dm.quaternion.identity();

    /* 4) hero: huge capital ship broadside in the far field, long axis along the run */
    var mid = i0 + Math.floor(span * 0.5);
    var a = path[Math.min(n - 1, mid + 1)].p, b = path[Math.max(0, mid - 1)].p;
    var tx2 = a[0] - b[0], tz2 = a[2] - b[2];
    var yaw = (tx2 || tz2) ? Math.atan2(tx2, tz2) : 0;
    var shipSide = side();
    var sq = lateralPoint(mid, 15500 * shipSide);
    var ship = buildCapitalShip(T, mats, disposables);
    ship.position.set(sq.x, sq.pt.p[1] + 3200, sq.z);
    ship.rotation.y = yaw;
    ship.scale.setScalar(1.25);
    g.add(ship);
    tri += 2600;

    /* a second, damaged cruiser closer to the far edge, smaller and tilted */
    var damaged = buildCapitalShip(T, mats, disposables);
    var dq = lateralPoint(i1, -22000 * shipSide);
    damaged.position.set(dq.x, dq.pt.p[1] + 1400, dq.z);
    damaged.rotation.set(0.08, yaw + 0.5, -0.12);
    damaged.scale.setScalar(0.7);
    g.add(damaged);
    tri += 2600;

    /* 5) hero: rust-red ringed planet low on the horizon, fog-free so it stays visible */
    var pq = lateralPoint(mid, -30000 * shipSide);
    var planetR = 7000;
    var planet = new T.Mesh(new T.SphereGeometry(planetR, 40, 28), mats.planet);
    planet.position.set(pq.x, pq.pt.p[1] + 8500, pq.z);
    g.add(planet);
    var ring = new T.Mesh(new T.RingGeometry(planetR * 1.35, planetR * 2.1, 96, 1), mats.ringMat);
    ring.position.copy(planet.position);
    ring.rotation.set(1.1, 0.25, 0.3);
    g.add(ring);
    var ring2 = new T.Mesh(new T.RingGeometry(planetR * 2.2, planetR * 2.35, 96, 1), mats.ringMat);
    ring2.position.copy(planet.position);
    ring2.rotation.set(1.1, 0.25, 0.3);
    g.add(ring2);
    disposables.push(planet.geometry, ring.geometry, ring2.geometry);
    tri += 40 * 28 * 2 + 96 * 4;

    /* moon with a faint glow, a little further along the horizon */
    var mq = lateralPoint(i0, 19000 * shipSide * -1);
    /* own fog-free copy: mats.dark is also the ship's hull material, which must stay fogged */
    var moonMat = mats.dark.clone(); moonMat.fog = false; disposables.push(moonMat);
    var moon = new T.Mesh(new T.SphereGeometry(900, 20, 14), moonMat);
    moon.position.set(mq.x, mq.pt.p[1] + 5200, mq.z);
    g.add(moon);
    disposables.push(moon.geometry);
    tri += 20 * 14 * 2;

    /* 6) explosion glow where two battle lines cross, mid-field and clear of the track */
    var eq = lateralPoint(mid, 6200 * (shipSide * -1));
    var blast = new T.Mesh(new T.SphereGeometry(520, 18, 12), mats.glow);
    blast.position.set(eq.x, eq.pt.p[1] + 900, eq.z);
    g.add(blast);
    var blast2 = new T.Mesh(new T.SphereGeometry(1100, 18, 12), mats.glow);
    blast2.position.copy(blast.position);
    blast2.material = mats.glow.clone();
    blast2.material.opacity = 0.18;
    disposables.push(blast2.material);
    g.add(blast2);
    disposables.push(blast.geometry, blast2.geometry);
    tri += 18 * 12 * 2 * 2;

    g.userData.disposables = disposables;
    g.userData.triEstimate = Math.round(tri);
    return g;
  }

  stages[7] = {
    name: 'Space battle in an asteroid field',
    sky: { top: 0x07030c, mid: 0x3d0b1c, bottom: 0x9a2e1a },
    fog: { color: 0x2a0812, near: 2200, far: 26000 },
    hemi: { sky: 0x7a4050, ground: 0x1c0a08, intensity: 0.62 },
    sun: { color: 0xffb27a, intensity: 1.3 },
    ramp: { color: 0xff4a22, emissive: 0xff2a0c },
    post: { bloom: 1.05, saturation: 1.15, contrast: 1.18, exposure: 1.0, tint: [1.08, 0.93, 0.9] },
    particles: { color: 0xffa060, size: 5, count: 300, speed: 2.4, kind: 'embers' },
    build: build
  };
})();
