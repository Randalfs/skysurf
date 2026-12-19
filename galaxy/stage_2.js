/* Galaxy stage 2: "Frozen ice world". Original procedural scenery (no franchise assets, no downloads).
   build(ctx, range) places scenery only near path indices range.i0..range.i1, kept off the track (lateral >= 3000).
   Instanced ids: 3 (ice spires, snow ridges, glacier slabs). Hero backdrop: frozen planet with a ring, plus a half-buried domed outpost with antennae. */
(function () {
  var T = window.THREE;
  if (!T) return;

  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  function build(ctx, range) {
    var g = new T.Group(), path = ctx.path || [], n = path.length;
    if (n < 4) return g;
    var i0 = Math.max(0, Math.min(n - 1, (range && range.i0) || 0));
    var i1 = Math.max(i0, Math.min(n - 1, (range && range.i1) != null ? range.i1 : n - 1));
    var span = i1 - i0 + 1, rnd = prng(20417 + i0 * 31), dm = new T.Object3D(), cc = new T.Color();
    var disposables = [];

    function ground(x, z, pt) {
      if (typeof ctx.groundY === 'function') return ctx.groundY(x, z);
      return pt.p[1] - 500;  /* assumed ground offset below the run; check in browser */
    }
    function lateralPoint(idx, lat) {
      var pt = path[idx], r = pt.r || [1, 0, 0];
      return { pt: pt, x: pt.p[0] + r[0] * lat, z: pt.p[2] + r[2] * lat };
    }
    function side() { return rnd() < 0.5 ? -1 : 1; }

    /* 1) ice spires: tall faceted crystals, a few towering far out, shorter ones nearer */
    var spireGeo = new T.ConeGeometry(0.5, 1, 6, 1);
    spireGeo.translate(0, 0.5, 0);
    var spireMat = new T.MeshStandardMaterial({ color: 0xbfe9ff, emissive: 0x1d6fa8, emissiveIntensity: 0.25, roughness: 0.25, metalness: 0.1, flatShading: true });
    var nSpire = Math.min(240, 14 * span);
    var spires = new T.InstancedMesh(spireGeo, spireMat, nSpire);
    for (var k = 0; k < nSpire; k++) {
      var idx = i0 + Math.floor(rnd() * span), lat = (3200 + Math.pow(rnd(), 1.4) * 4800) * side();
      var q = lateralPoint(idx, lat), hgt = Math.abs(lat) > 5200 ? 1600 + rnd() * 2200 : 700 + rnd() * 1300;
      var wid = hgt * (0.12 + rnd() * 0.08);
      dm.position.set(q.x, ground(q.x, q.z, q.pt), q.z);
      dm.rotation.set((rnd() - 0.5) * 0.12, rnd() * 6.283, (rnd() - 0.5) * 0.12);
      dm.scale.set(wid, hgt, wid);
      dm.updateMatrix();
      spires.setMatrixAt(k, dm.matrix);
      var j = 0.82 + rnd() * 0.18;
      spires.setColorAt(k, cc.setRGB(j * 0.85, j * 0.95, j));
    }
    spires.instanceMatrix.needsUpdate = true;
    if (spires.instanceColor) spires.instanceColor.needsUpdate = true;
    spires.computeBoundingSphere();
    g.add(spires);

    /* 2) snowy ridges: squashed icospheres, white-blue, low profile, 1500-3000 out */
    var ridgeGeo = new T.IcosahedronGeometry(1, 1);
    var ridgeMat = new T.MeshStandardMaterial({ color: 0xeaf8ff, roughness: 0.9, metalness: 0.0, flatShading: true });
    var nRidge = Math.min(120, 8 * span);
    var ridges = new T.InstancedMesh(ridgeGeo, ridgeMat, nRidge);
    for (k = 0; k < nRidge; k++) {
      idx = i0 + Math.floor(rnd() * span);
      lat = (3000 + rnd() * 3400) * side();
      q = lateralPoint(idx, lat);
      var rw = 1100 + rnd() * 1300, rh = 260 + rnd() * 420;
      dm.position.set(q.x, ground(q.x, q.z, q.pt) - rh * 0.25, q.z);
      dm.rotation.set(0, rnd() * 6.283, 0);
      dm.scale.set(rw, rh, rw * (0.6 + rnd() * 0.4));
      dm.updateMatrix();
      ridges.setMatrixAt(k, dm.matrix);
      j = 0.9 + rnd() * 0.1;
      ridges.setColorAt(k, cc.setRGB(j, j, j * 1.02));
    }
    ridges.instanceMatrix.needsUpdate = true;
    if (ridges.instanceColor) ridges.instanceColor.needsUpdate = true;
    ridges.computeBoundingSphere();
    g.add(ridges);

    /* 3) glacier slabs: tilted ice blocks in the blue band, 3000-6000 out */
    var slabGeo = new T.BoxGeometry(1, 1, 1);
    slabGeo.translate(0, 0.5, 0);
    var slabMat = new T.MeshStandardMaterial({ color: 0x7fd0f5, roughness: 0.2, metalness: 0.05, emissive: 0x0b3556, emissiveIntensity: 0.3, flatShading: true });
    var nSlab = Math.min(90, 6 * span);
    var slabs = new T.InstancedMesh(slabGeo, slabMat, nSlab);
    for (k = 0; k < nSlab; k++) {
      idx = i0 + Math.floor(rnd() * span);
      lat = (3000 + rnd() * 3000) * side();
      q = lateralPoint(idx, lat);
      var sw = 260 + rnd() * 420, sh = 500 + rnd() * 1100;
      dm.position.set(q.x, ground(q.x, q.z, q.pt), q.z);
      dm.rotation.set((rnd() - 0.5) * 0.35, rnd() * 6.283, (rnd() - 0.5) * 0.35);
      dm.scale.set(sw, sh, sw * (0.5 + rnd() * 0.5));
      dm.updateMatrix();
      slabs.setMatrixAt(k, dm.matrix);
      j = 0.85 + rnd() * 0.15;
      slabs.setColorAt(k, cc.setRGB(j * 0.8, j * 0.95, j));
    }
    slabs.instanceMatrix.needsUpdate = true;
    if (slabs.instanceColor) slabs.instanceColor.needsUpdate = true;
    slabs.computeBoundingSphere();
    g.add(slabs);

    /* 4) hero backdrop: a huge frozen planet with a ring, low on the horizon, far out (lat 22000+) */
    var mid = i0 + Math.floor(span * 0.5), hq = lateralPoint(mid, 24000 * (rnd() < 0.5 ? -1 : 1));
    var planetR = 9000;
    var planet = new T.Mesh(new T.SphereGeometry(planetR, 48, 32), new T.MeshStandardMaterial({ color: 0xa9e6ff, emissive: 0x1b7fb8, emissiveIntensity: 0.35, roughness: 0.6, metalness: 0.0, flatShading: false, fog: false }));
    planet.position.set(hq.x, hq.pt.p[1] + 9000, hq.z);
    g.add(planet);
    var ring = new T.Mesh(new T.TorusGeometry(planetR * 1.55, 900, 8, 72), new T.MeshStandardMaterial({ color: 0xe6fbff, emissive: 0x9fe8ff, emissiveIntensity: 0.4, roughness: 0.4, fog: false }));
    ring.position.copy(planet.position);
    ring.rotation.set(1.05, 0.2, 0.3);
    g.add(ring);
    disposables.push(planet.geometry, planet.material, ring.geometry, ring.material);

    /* 5) hero: half-buried domed outpost with antennae, beside the track near mid-range */
    var domeMat = new T.MeshStandardMaterial({ color: 0xdff6ff, roughness: 0.35, metalness: 0.3, emissive: 0x0e4d7a, emissiveIntensity: 0.25 });
    var glowMat = new T.MeshStandardMaterial({ color: 0x6ff3ff, emissive: 0x6ff3ff, emissiveIntensity: 2.2, roughness: 0.2 });
    var metalMat = new T.MeshStandardMaterial({ color: 0x8fa9bd, roughness: 0.5, metalness: 0.6 });
    var outposts = [0.35, 0.7];
    for (var o = 0; o < outposts.length; o++) {
      var oi = i0 + Math.floor(span * outposts[o]);
      var oq = lateralPoint(oi, (o === 0 ? 3800 : -4600));
      var oy = ground(oq.x, oq.z, oq.pt);
      var base = new T.Group();
      var dome = new T.Mesh(new T.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), domeMat);
      dome.scale.set(300, 220, 300);
      dome.position.y = -40;  /* half sunk into the snow */
      base.add(dome);
      var ringBase = new T.Mesh(new T.CylinderGeometry(1, 1, 60, 24), metalMat);
      ringBase.scale.set(330, 1, 330);
      ringBase.position.y = -20;
      base.add(ringBase);
      var windowBand = new T.Mesh(new T.TorusGeometry(1, 0.06, 6, 36), glowMat);
      windowBand.scale.set(300, 300, 300);
      windowBand.rotation.x = Math.PI / 2;
      windowBand.position.y = 20;
      base.add(windowBand);
      var mast = new T.Mesh(new T.CylinderGeometry(1, 1, 1, 6), metalMat);
      mast.scale.set(7, 620, 7);
      mast.position.set(90, 200, 40);
      base.add(mast);
      var beacon = new T.Mesh(new T.SphereGeometry(1, 8, 6), glowMat);
      beacon.scale.setScalar(26);
      beacon.position.set(90, 520, 40);
      base.add(beacon);
      for (var a = 0; a < 2; a++) {
        var dish = new T.Mesh(new T.CylinderGeometry(1, 1, 1, 6), metalMat);
        dish.scale.set(4, 300 + a * 140, 4);
        dish.position.set(-160 - a * 60, 150 + a * 70, -90 + a * 50);
        dish.rotation.z = (a ? -0.25 : 0.2);
        base.add(dish);
      }
      base.position.set(oq.x, oy, oq.z);
      base.rotation.y = rnd() * 6.283;
      g.add(base);
    }
    disposables.push(domeMat, glowMat, metalMat);

    /* keep a list so the engine's dispose() of the group also frees the hand-made hero geometry */
    g.userData.disposables = disposables;
    return g;
  }

  (window.GalaxyStages = window.GalaxyStages || [])[1] = {
    name: 'Frozen ice world',
    sky: { top: 0x3d8fd6, mid: 0xa8dcff, bottom: 0xeaf8ff },
    fog: { color: 0xcdeeff, near: 2600, far: 30000 },
    hemi: { sky: 0xd4f0ff, ground: 0x5f86ad, intensity: 0.95 },
    sun: { color: 0xeef9ff, intensity: 1.15 },
    ramp: { color: 0x7fe6ff, emissive: 0x2fb8ff },
    post: { bloom: 0.6, saturation: 0.9, contrast: 1.08, exposure: 1.05, tint: [0.86, 0.95, 1.1] },
    particles: { color: 0xffffff, size: 4, count: 380, speed: 1.6, kind: 'snow' },
    build: build
  };
})();
