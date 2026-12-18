/* GALAXY STAGE 6 - "Cloud city gas giant"
   Golden sunset over a sea of clouds. Floating disc cities hang on thin stalks, small flying cars
   stream between them, and a huge banded gas giant with a ring fills the sky.
   Procedural only (no packs, no downloads): instanced boxes/cylinders/icospheres plus a few hero meshes.
   Instanced ids: disc, stalk, tower, puff, car (5). Triangles ~ 60k at the default budget.
   Placement is deterministic (LCG seeded from the path index), off-track (lateral >= 3000). */
(function () {
  'use strict';
  var stages = (window.GalaxyStages = window.GalaxyStages || []);

  function lcg(seed) {
    var s = (seed >>> 0) || 1;
    return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  }

  /* banded gas giant texture: rose / apricot / gold bands with turbulence and a storm spot */
  function giantTexture(T) {
    if (!T || !document || !document.createElement) return null;
    var W = 512, H = 256, c = document.createElement('canvas'), g, y, x, r, bands = [], i;
    c.width = W; c.height = H; g = c.getContext('2d'); if (!g) return null;
    r = lcg(606);
    var pal = ['#ff9a6b', '#ffc58a', '#e8576f', '#ffe2a8', '#c2456e', '#ffb37a', '#f7d27a', '#d9486a'];
    for (i = 0; i < 26; i++) bands.push({ y0: (i / 26) * H, h: H / 26 * (0.8 + r() * 0.6), col: pal[(r() * pal.length) | 0] });
    for (y = 0; y < H; y += 2) {
      var b = bands[Math.min(bands.length - 1, (y / H * bands.length) | 0)];
      g.fillStyle = b.col; g.fillRect(0, y, W, 2);
    }
    /* wispy turbulence strokes */
    for (i = 0; i < 260; i++) {
      x = r() * W; y = r() * H;
      g.strokeStyle = 'rgba(255,240,210,' + (0.05 + r() * 0.12).toFixed(3) + ')';
      g.lineWidth = 1 + r() * 3;
      g.beginPath(); g.moveTo(x, y); g.bezierCurveTo(x + 30, y + (r() - 0.5) * 12, x + 60, y + (r() - 0.5) * 12, x + 90 + r() * 60, y + (r() - 0.5) * 8); g.stroke();
    }
    /* great storm oval */
    g.save(); g.translate(330, 150); g.scale(3.2, 1); g.beginPath(); g.arc(0, 0, 16, 0, Math.PI * 2);
    g.fillStyle = 'rgba(196,60,90,0.9)'; g.fill(); g.restore();
    var tex = new T.CanvasTexture(c);
    if (T.SRGBColorSpace) tex.colorSpace = T.SRGBColorSpace;
    tex.anisotropy = 4; tex.needsUpdate = true;
    return tex;
  }

  /* sunset glow sprite for the sun-side halo */
  function haloTexture(T) {
    if (!T || !document || !document.createElement) return null;
    var c = document.createElement('canvas'), g;
    c.width = c.height = 128; g = c.getContext('2d'); if (!g) return null;
    var rg = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    rg.addColorStop(0, 'rgba(255,220,170,1)'); rg.addColorStop(0.35, 'rgba(255,150,110,0.45)'); rg.addColorStop(1, 'rgba(255,120,120,0)');
    g.fillStyle = rg; g.fillRect(0, 0, 128, 128);
    var tex = new T.CanvasTexture(c); tex.needsUpdate = true;
    return tex;
  }

  function lateralOf(path, i) {
    var a = path[Math.max(0, i - 3)].p, b = path[Math.min(path.length - 1, i + 3)].p;
    var tx = b[0] - a[0], tz = b[2] - a[2], l = Math.sqrt(tx * tx + tz * tz) || 1;
    return [-tz / l, 0, tx / l];
  }

  stages[5] = {
    name: 'Cloud city gas giant',
    sky: { top: 0x5a2a6e, mid: 0xff7a6a, bottom: 0xffc36e },
    fog: { color: 0xffa27e, near: 4000, far: 42000 },
    hemi: { sky: 0xffc4a8, ground: 0x6a3a5e, intensity: 0.95 },
    sun: { color: 0xffdca6, intensity: 1.25 },
    ramp: { color: 0xffb27a, emissive: 0x4a2414 },
    post: { bloom: 0.9, saturation: 1.22, contrast: 1.06, exposure: 1.05, tint: [1.05, 0.98, 0.95] },
    particles: { color: 0xffd9a8, size: 2.4, count: 320, speed: 0.55, kind: 'dust' },

    build: function (ctx, range) {
      var T = window.THREE, G = new T.Group(), path = (ctx && ctx.path) || [];
      if (!T || path.length < 4) return G;

      var i0 = Math.max(0, (range && range.i0) | 0), i1 = Math.min(path.length - 1, (range && range.i1 != null ? range.i1 : path.length - 1) | 0);
      if (i1 < i0) return G;
      var rnd = lcg(6000 + i0 * 13 + i1), n = i1 - i0 + 1, step = Math.max(1, Math.floor(n / 40));
      var sumY = 0, cnt = 0, i, k;
      for (i = i0; i <= i1; i += step) { sumY += path[i].p[1]; cnt++; }
      var baseY = cnt ? sumY / cnt : 0;
      var seaY = baseY - 1600;

      /* ---- shared geometries (unit size, scaled per instance) */
      var gDisc = new T.CylinderGeometry(1, 1, 1, 20);
      var gStalk = new T.CylinderGeometry(1, 1.6, 1, 8);
      var gTower = new T.BoxGeometry(1, 1, 1);
      var gPuff = new T.IcosahedronGeometry(1, 1);
      var gCar = new T.BoxGeometry(1, 1, 1);
      var mLam = function (c, e, ei) {
        var m = new T.MeshLambertMaterial({ color: c, vertexColors: false });
        if (e != null) { m.emissive = new T.Color(e); m.emissiveIntensity = ei || 0.6; }
        return m;
      };
      var mDisc = mLam(0xf4d6c4, 0x301a20, 0.5);
      var mStalk = mLam(0x8a6a86);
      var mTower = mLam(0xffe6c8, 0x6a3418, 0.9);
      var mPuff = mLam(0xffd8c8, 0x3a1c20, 0.3);
      var mCar = mLam(0xffffff, 0x203040, 0.6);

      var tri = 0; /* rough triangle budget tracking */

      /* ---- cities: discs + stalks + towers, one set per chosen path index */
      var cities = [], maxCities = 26, cStep = Math.max(1, Math.floor(n / maxCities));
      for (i = i0; i <= i1 && cities.length < maxCities; i += cStep) {
        var pt = path[i].p, side = rnd() < 0.5 ? -1 : 1, lat = 3000 + rnd() * 3800;
        var lv = path[i].r ? path[i].r : lateralOf(path, i);
        var cx = pt[0] + lv[0] * lat * side, cz = pt[2] + lv[2] * lat * side;
        var discY = seaY + 1000 + rnd() * 1400;
        var rad = 380 + rnd() * 380;
        cities.push({ x: cx, y: discY, z: cz, r: rad, seaY: seaY, towers: 2 + ((rnd() * 4) | 0), seed: rnd() });
      }
      var nC = cities.length;
      var iDisc = new T.InstancedMesh(gDisc, mDisc, Math.max(1, nC));
      var iStalk = new T.InstancedMesh(gStalk, mStalk, Math.max(1, nC));
      var nT = 0; cities.forEach(function (c) { nT += c.towers; });
      var iTower = new T.InstancedMesh(gTower, mTower, Math.max(1, nT));
      var dm = new T.Object3D(), col = new T.Color(), tIdx = 0;
      cities.forEach(function (c, ci) {
        var stalkLen = c.y - c.seaY + 600;
        dm.position.set(c.x, c.y - stalkLen * 0.5, c.z); dm.rotation.set(0, 0, 0); dm.scale.set(14, stalkLen, 14); dm.updateMatrix();
        iStalk.setMatrixAt(ci, dm.matrix);
        dm.position.set(c.x, c.y, c.z); dm.scale.set(c.r, 70, c.r); dm.rotation.set(0, c.seed * 6.28, 0); dm.updateMatrix();
        iDisc.setMatrixAt(ci, dm.matrix);
        for (k = 0; k < c.towers; k++) {
          var ang = (k / c.towers) * 6.28 + c.seed * 3, rr = c.r * (0.25 + rnd() * 0.45);
          var th = 180 + rnd() * 420;
          dm.position.set(c.x + Math.cos(ang) * rr, c.y + 35 + th * 0.5, c.z + Math.sin(ang) * rr);
          dm.rotation.set(0, 0, 0); dm.scale.set(120 + rnd() * 90, th, 120 + rnd() * 90); dm.updateMatrix();
          iTower.setMatrixAt(tIdx, dm.matrix);
          col.setHex(rnd() < 0.5 ? 0xffe6c8 : (rnd() < 0.5 ? 0xffc0a0 : 0xe8c8e0));
          iTower.setColorAt(tIdx, col);
          tIdx++;
        }
      });
      iStalk.count = Math.max(0, nC); iDisc.count = Math.max(0, nC); iTower.count = tIdx;
      if (iTower.instanceColor) iTower.instanceColor.needsUpdate = true;
      [iStalk, iDisc, iTower].forEach(function (m) { m.instanceMatrix.needsUpdate = true; m.computeBoundingSphere(); m.frustumCulled = true; G.add(m); });
      tri += nC * (20 * 2 + 8 * 2) + tIdx * 12;

      /* ---- cloud sea: flat plane plus clustered puffs, most of them beside the track */
      var sea = new T.Mesh(new T.PlaneGeometry(90000, 90000), mLam(0xf2a08a, 0x3a1a18, 0.2));
      sea.rotation.x = -Math.PI / 2; sea.position.set(0, seaY - 40, 0); sea.frustumCulled = false;
      G.add(sea);
      var nP = 0, puffs = [], pStep = Math.max(1, Math.floor(n / 90));
      for (i = i0; i <= i1 && puffs.length < 260; i += pStep) {
        var pp = path[i].p, lv2 = path[i].r ? path[i].r : lateralOf(path, i);
        for (k = 0; k < 2; k++) {
          var s2 = rnd() < 0.5 ? -1 : 1, la = 3000 + rnd() * 6000;
          puffs.push({ x: pp[0] + lv2[0] * la * s2 + (rnd() - 0.5) * 900, z: pp[2] + lv2[2] * la * s2 + (rnd() - 0.5) * 900, s: 450 + rnd() * 700, t: 0.22 + rnd() * 0.12 });
        }
      }
      var iPuff = new T.InstancedMesh(gPuff, mPuff, Math.max(1, puffs.length));
      puffs.forEach(function (p, pi) {
        dm.position.set(p.x, seaY + p.s * 0.08, p.z); dm.rotation.set(0, pi * 0.7, 0);
        dm.scale.set(p.s, p.s * p.t, p.s * (0.8 + rnd() * 0.4)); dm.updateMatrix();
        iPuff.setMatrixAt(pi, dm.matrix);
        col.setHex(rnd() < 0.6 ? 0xffd6c4 : (rnd() < 0.5 ? 0xffb8a0 : 0xffe9c8));
        iPuff.setColorAt(pi, col);
      });
      iPuff.count = puffs.length; iPuff.instanceMatrix.needsUpdate = true;
      if (iPuff.instanceColor) iPuff.instanceColor.needsUpdate = true;
      iPuff.computeBoundingSphere(); G.add(iPuff);
      tri += puffs.length * 80;

      /* ---- flying cars: static lanes between the cities, low over the cloud sea */
      var carN = 90, iCar = new T.InstancedMesh(gCar, mCar, carN);
      for (i = 0; i < carN; i++) {
        var pc = path[i0 + Math.floor(rnd() * n)].p, lc = lateralOf(path, i0 + ((rnd() * n) | 0));
        var sc = rnd() < 0.5 ? -1 : 1, lc2 = 2800 + rnd() * 3500;
        dm.position.set(pc[0] + lc[0] * lc2 * sc, seaY + 500 + rnd() * 1600, pc[2] + lc[2] * lc2 * sc);
        dm.rotation.set(0, Math.atan2(lc[0], lc[2]) + (rnd() < 0.5 ? 0 : Math.PI), 0);
        dm.scale.set(70, 40, 180); dm.updateMatrix(); iCar.setMatrixAt(i, dm.matrix);
        col.setHex(rnd() < 0.5 ? 0x2fd8e8 : (rnd() < 0.5 ? 0xffb040 : 0xff5a7a));
        iCar.setColorAt(i, col);
      }
      iCar.instanceMatrix.needsUpdate = true; if (iCar.instanceColor) iCar.instanceColor.needsUpdate = true;
      iCar.computeBoundingSphere(); G.add(iCar);
      tri += carN * 12;

      /* ---- hero backdrop: banded gas giant with a ring, moon and sun halo (one-off meshes) */
      var focus = path[Math.floor((i0 + i1) / 2)].p, side0 = lateralOf(path, Math.floor((i0 + i1) / 2));
      var gasTex = giantTexture(T);
      var giant = new T.Mesh(new T.SphereGeometry(3800, 48, 32),
        new T.MeshBasicMaterial({ map: gasTex, color: 0xffffff, fog: false }));
      giant.position.set(focus[0] + side0[0] * 17000, focus[1] + 5200, focus[2] + side0[2] * 17000);
      giant.rotation.set(0.25, 0.6, 0.1);
      G.add(giant); tri += 48 * 32 * 2;

      var ring = new T.Mesh(new T.RingGeometry(5200, 8600, 96, 1),
        new T.MeshBasicMaterial({ color: 0xffd9a0, transparent: true, opacity: 0.42, side: T.DoubleSide, fog: false, depthWrite: false }));
      ring.position.copy(giant.position); ring.rotation.set(1.2, 0.2, 0.3);
      G.add(ring); tri += 192;

      var moon = new T.Mesh(new T.SphereGeometry(650, 24, 16), mLam(0xffc9b0, 0x402018, 0.4));
      moon.position.set(focus[0] - side0[0] * 7200, focus[1] + 2600, focus[2] - side0[2] * 7200);
      G.add(moon); tri += 24 * 16 * 2;

      var haloT = haloTexture(T);
      if (haloT) {
        var halo = new T.Sprite(new T.SpriteMaterial({ map: haloT, color: 0xffc08a, transparent: true, opacity: 0.8, depthWrite: false, fog: false }));
        halo.position.set(focus[0] + 30000 * side0[0] * 0.2, focus[1] + 12000, focus[2] + 22000);
        halo.scale.set(16000, 16000, 1);
        G.add(halo);
      }

      G.userData.triEstimate = tri;
      return G;
    }
  };
})();
