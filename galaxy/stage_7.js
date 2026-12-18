/* Galaxy stage 7: "Planet-wide city". Original procedural scenery (no franchise assets, no downloads, no packs).
   build(ctx, range) places scenery only near path indices range.i0..range.i1, kept off the track (lateral >= 3000).
   Instanced ids: 4 (towers, antenna spires, neon sign boards, hover-car light lanes). Hero backdrop: a stepped
   arcology megatower with neon halo rings on the far horizon. Window lighting comes from a generated canvas texture. */
(function () {
  var T = window.THREE;
  if (!T) return;

  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  var _winTex = null;
  function windowTexture() {
    if (_winTex) return _winTex;
    var c = document.createElement('canvas');
    c.width = 64; c.height = 128;
    var x = c.getContext('2d'), r = prng(777);
    x.fillStyle = '#000'; x.fillRect(0, 0, 64, 128);
    var cols = ['#ffd27a', '#7af7ff', '#ff5fd2', '#ffffff', '#9b7bff', '#ffb0e6'];
    for (var yy = 0; yy < 16; yy++) {
      for (var xx = 0; xx < 8; xx++) {
        if (r() < 0.5) {
          x.fillStyle = cols[Math.floor(r() * cols.length)];
          x.fillRect(xx * 8 + 2, yy * 8 + 2, 4, 4);
        }
      }
    }
    _winTex = new T.CanvasTexture(c);
    _winTex.wrapS = _winTex.wrapT = T.RepeatWrapping;
    if (T.SRGBColorSpace) _winTex.colorSpace = T.SRGBColorSpace;
    return _winTex;
  }

  var NEON = [0xff2bd6, 0x00f0ff, 0xffb300, 0x8a5cff, 0xff3b6b, 0x3dff9a];

  function build(ctx, range) {
    var g = new T.Group(), path = ctx.path || [], n = path.length;
    if (n < 4) return g;
    var i0 = Math.max(0, Math.min(n - 1, (range && range.i0) || 0));
    var i1 = Math.max(i0, Math.min(n - 1, (range && range.i1) != null ? range.i1 : n - 1));
    var span = i1 - i0 + 1, rnd = prng(70707 + i0 * 37), dm = new T.Object3D(), cc = new T.Color();
    var disposables = [];

    function ground(x, z, pt) {
      if (typeof ctx.groundY === 'function') return ctx.groundY(x, z);
      return pt.p[1] - 500;  /* assumed ground offset below the run; check in browser */
    }
    function lateralPoint(idx, lat) {
      var pt = path[idx], r = pt.r || [1, 0, 0];
      return { pt: pt, x: pt.p[0] + r[0] * lat, z: pt.p[2] + r[2] * lat };
    }
    function forwardDir(idx) {
      var a = path[Math.max(0, idx - 1)].p, b = path[Math.min(n - 1, idx + 1)].p;
      var fx = b[0] - a[0], fz = b[2] - a[2], l = Math.sqrt(fx * fx + fz * fz) || 1;
      return { x: fx / l, z: fz / l };
    }
    function side() { return rnd() < 0.5 ? -1 : 1; }
    function finish(mesh, count) {
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
      mesh.computeBoundingSphere();
      g.add(mesh);
      disposables.push(mesh.geometry, mesh.material);
    }

    /* 1) canyon towers: dark glass facades with lit windows, tall ones far out. Canyon walls from lat 3200 */
    var towerGeo = new T.BoxGeometry(1, 1, 1);
    towerGeo.translate(0, 0.5, 0);
    var towerMat = new T.MeshStandardMaterial({
      color: 0x2a2146, roughness: 0.35, metalness: 0.55,
      emissive: 0xffffff, emissiveMap: windowTexture(), emissiveIntensity: 1.5
    });
    var nTower = Math.min(260, 10 * span);
    var roofs = [];  /* tower tops, so spires sit on real rooftops */
    var towers = new T.InstancedMesh(towerGeo, towerMat, nTower);
    for (var k = 0; k < nTower; k++) {
      var idx = i0 + Math.floor(rnd() * span), lat = (3200 + Math.pow(rnd(), 1.2) * 4200) * side();
      var q = lateralPoint(idx, lat), hgt = Math.abs(lat) > 5600 ? 3200 + rnd() * 3800 : 900 + rnd() * 1600;
      var wid = 420 + rnd() * 520, dep = wid * (0.6 + rnd() * 0.5);
      dm.position.set(q.x, ground(q.x, q.z, q.pt), q.z);
      dm.rotation.set(0, Math.floor(rnd() * 4) * 1.5708, 0);
      dm.scale.set(wid, hgt, dep);
      dm.updateMatrix();
      towers.setMatrixAt(k, dm.matrix);
      var j = 0.55 + rnd() * 0.45;
      towers.setColorAt(k, cc.setRGB(j, j * 0.95, j * 1.15));
      roofs.push({ x: q.x, z: q.z, y: ground(q.x, q.z, q.pt) + hgt, w: wid });
    }
    finish(towers, nTower);
    g.add(towers);

    /* 2) antenna spires on rooftops: thin glowing needles, sit on top of the same towers' footprints */
    var spireGeo = new T.CylinderGeometry(0.5, 0.5, 1, 6, 1);
    spireGeo.translate(0, 0.5, 0);
    var spireMat = new T.MeshStandardMaterial({ color: 0x7a86a8, roughness: 0.3, metalness: 0.8, emissive: 0x00f0ff, emissiveIntensity: 1.6 });
    var nSpire = Math.min(120, 5 * span);
    var spires = new T.InstancedMesh(spireGeo, spireMat, nSpire);
    for (k = 0; k < nSpire; k++) {
      var roof = roofs.length ? roofs[Math.floor(rnd() * roofs.length)] : { x: 0, z: 0, y: 0, w: 600 };
      var sh = 300 + rnd() * 1100, sw = 14 + rnd() * 16;
      var off = roof.w * 0.25;
      dm.position.set(roof.x + (rnd() - 0.5) * off, roof.y, roof.z + (rnd() - 0.5) * off);
      dm.rotation.set((rnd() - 0.5) * 0.05, 0, (rnd() - 0.5) * 0.05);
      dm.scale.set(sw, sh, sw);
      dm.updateMatrix();
      spires.setMatrixAt(k, dm.matrix);
      spires.setColorAt(k, cc.setRGB(1, 1, 1));
    }
    finish(spires, nSpire);

    /* 3) neon sign boards: flat glowing panels on the canyon faces. Basic material so they bloom without lighting cost */
    var boardGeo = new T.BoxGeometry(1, 1, 0.04);
    var boardMat = new T.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
    var nBoard = Math.min(160, 8 * span);
    var boards = new T.InstancedMesh(boardGeo, boardMat, nBoard);
    for (k = 0; k < nBoard; k++) {
      idx = i0 + Math.floor(rnd() * span);
      lat = (3100 + rnd() * 2400) * side();
      q = lateralPoint(idx, lat);
      var bw = 180 + rnd() * 420, bh = 90 + rnd() * 240;
      dm.position.set(q.x, ground(q.x, q.z, q.pt) + 260 + rnd() * 1100, q.z);
      dm.rotation.set(0, Math.floor(rnd() * 4) * 1.5708 + (rnd() - 0.5) * 0.2, 0);
      dm.scale.set(bw, bh, 1);
      dm.updateMatrix();
      boards.setMatrixAt(k, dm.matrix);
      var hex = NEON[Math.floor(rnd() * NEON.length)];
      boards.setColorAt(k, cc.setHex(hex));
    }
    finish(boards, nBoard);

    /* 4) hover-car light lanes: elongated headlight and taillight streaks flowing along the street, hovering at several heights */
    var carGeo = new T.BoxGeometry(1, 1, 1);
    carGeo.translate(0, 0, 0.5);
    var carMat = new T.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
    var nCar = Math.min(220, 14 * span);
    var cars = new T.InstancedMesh(carGeo, carMat, nCar);
    for (k = 0; k < nCar; k++) {
      idx = i0 + Math.floor(rnd() * span);
      var laneLat = [3300, 3750, 4200, -3300, -3750, -4200][Math.floor(rnd() * 6)] + (rnd() - 0.5) * 120;
      q = lateralPoint(idx, laneLat);
      var fd = forwardDir(idx), len = 160 + rnd() * 240;
      var lift = 120 + Math.floor(rnd() * 4) * 180 + rnd() * 40;
      dm.position.set(q.x, ground(q.x, q.z, q.pt) + lift, q.z);
      dm.rotation.set(0, Math.atan2(fd.x, fd.z), 0);
      dm.scale.set(10, 7, len);
      dm.updateMatrix();
      cars.setMatrixAt(k, dm.matrix);
      /* lanes heading one way are white-cyan (headlights), the other way red-orange (taillights) */
      var head = laneLat > 0;
      cars.setColorAt(k, head ? cc.setHex(0xbff8ff) : cc.setHex(0xff3d4d));
    }
    finish(cars, nCar);

    /* 5) hero backdrop: a stepped arcology megatower on the far horizon with neon halo rings */
    var mid = i0 + Math.floor(span * 0.5);
    var hq = lateralPoint(mid, 15000 * (rnd() < 0.5 ? -1 : 1));
    var baseY = ground(hq.x, hq.z, hq.pt);
    var tiers = 8, tierH = 2200, R0 = 2600;
    /* own clone of the window texture with a denser repeat for the big cylinders */
    var arcTex = windowTexture().clone();
    arcTex.repeat.set(10, 18);
    arcTex.needsUpdate = true;
    var arcMat = new T.MeshStandardMaterial({ color: 0x1b1433, roughness: 0.3, metalness: 0.6, emissive: 0xffffff, emissiveMap: arcTex, emissiveIntensity: 1.3 });
    disposables.push(arcMat, arcTex);
    var bandMat = new T.MeshBasicMaterial({ color: 0x00f0ff, toneMapped: false });
    var hero = new T.Group();
    for (var t = 0; t < tiers; t++) {
      var rr = R0 * (1 - t * 0.09);
      var tierGeo = new T.CylinderGeometry(rr, rr * 1.03, tierH, 24, 1);
      var tier = new T.Mesh(tierGeo, arcMat);
      tier.position.set(0, t * tierH + tierH * 0.5, 0);
      hero.add(tier);
      disposables.push(tierGeo);
      var bandGeo = new T.TorusGeometry(rr * 1.02, 26, 6, 48);
      var band = new T.Mesh(bandGeo, bandMat);
      band.rotation.x = Math.PI / 2;
      band.position.set(0, (t + 1) * tierH, 0);
      hero.add(band);
      disposables.push(bandGeo);
    }
    var spineGeo = new T.CylinderGeometry(120, 260, 3800, 12, 1);
    var spine = new T.Mesh(spineGeo, arcMat);
    spine.position.set(0, tiers * tierH + 1900, 0);
    hero.add(spine);
    disposables.push(spineGeo);
    var beaconGeo = new T.SphereGeometry(220, 12, 8);
    var beacon = new T.Mesh(beaconGeo, new T.MeshBasicMaterial({ color: 0xff2bd6, toneMapped: false }));
    beacon.position.set(0, tiers * tierH + 3800, 0);
    hero.add(beacon);
    disposables.push(beaconGeo, beacon.material);
    var haloGeo = new T.TorusGeometry(R0 * 2.1, 90, 8, 96);
    var haloMat = new T.MeshBasicMaterial({ color: 0xff2bd6, toneMapped: false });
    var halo = new T.Mesh(haloGeo, haloMat);
    halo.position.set(0, tiers * tierH * 0.45, 0);
    halo.rotation.set(1.2, 0.25, 0.1);
    hero.add(halo);
    disposables.push(haloGeo, haloMat);
    var halo2Geo = new T.TorusGeometry(R0 * 2.7, 60, 8, 96);
    var halo2 = new T.Mesh(halo2Geo, bandMat);
    halo2.position.copy(halo.position);
    halo2.rotation.set(1.45, -0.4, 0.2);
    hero.add(halo2);
    disposables.push(halo2Geo);
    hero.position.set(hq.x, baseY, hq.z);
    g.add(hero);
    disposables.push(bandMat);

    g.userData.disposables = disposables;
    return g;
  }

  (window.GalaxyStages = window.GalaxyStages || [])[6] = {
    name: 'Planet-wide city',
    sky: { top: 0x04010e, mid: 0x2a0b4a, bottom: 0xff2a8a },
    fog: { color: 0x3a0d4f, near: 1800, far: 26000 },
    hemi: { sky: 0x7a3cff, ground: 0x12061f, intensity: 0.6 },
    sun: { color: 0xff5fd2, intensity: 0.8 },
    ramp: { color: 0x00f0ff, emissive: 0xff2bd6 },
    post: { bloom: 1.0, saturation: 1.25, contrast: 1.15, exposure: 0.9, tint: [0.95, 0.9, 1.15] },
    particles: { color: 0x9ff6ff, size: 3, count: 320, speed: 3.2, kind: 'rain' },
    build: build
  };
})();
