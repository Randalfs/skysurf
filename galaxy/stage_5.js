/* Galaxy stage 5: STORM OCEAN PLANET (original sci-fi setting, no franchise art).
   Endless dark teal ocean with static swells, a colossal waterspout under a cloud crown, violet storm clouds,
   frozen lightning bolts, and stilted round platform cities. Models: CC0 Kenney City Kit Industrial and
   Space Station Kit, packed as NaturePacks.gx5 (nature/pack_gx5.js). build() runs once; no per-frame work.
   Everything is placed deterministically (LCG seed) and kept at lateral >= 3500 so nothing blocks the track. */
(function () {
  var T = window.THREE;
  var DROP = 1500;                 /* sea level sits this far below the track height (matches the other themes' DROP) */
  var PACK = 'gx5';
  var SEED = 5511;
  var BASE = (window.NATURE_BASE || 'nature/');
  var C_DEEP = new T.Color(0x04161f), C_MID = new T.Color(0x17606b), C_FOAM = new T.Color(0xcdf5ee);
  var texCache = {};

  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function seaY(s) { return s.p[1] - DROP; }
  function packReady() { return !!(window.NatureKit && window.NaturePacks && window.NaturePacks[PACK]); }
  function texFor(name) {
    if (!texCache[name]) {
      var t = new T.TextureLoader().load(BASE + 'tex/' + name + '.jpg');
      t.colorSpace = T.SRGBColorSpace; t.flipY = false; t.anisotropy = 4;
      texCache[name] = t;
    }
    return texCache[name];
  }

  /* samples of the track inside the range: {p, r (unit lateral, xz), i} */
  function rowsFor(ctx, range) {
    var P = ctx.path || [], n = P.length, out = [], i, i0, i1, pt, a, b, tx, tz, l, r;
    if (n < 4) return out;
    i0 = Math.max(0, Math.floor(range && range.i0 != null ? range.i0 : 0));
    i1 = Math.min(n - 1, Math.floor(range && range.i1 != null ? range.i1 : n - 1));
    for (i = i0; i <= i1; i++) {
      pt = P[i];
      if (pt.r && (pt.r[0] || pt.r[2])) {
        l = Math.sqrt(pt.r[0] * pt.r[0] + pt.r[2] * pt.r[2]) || 1; r = [pt.r[0] / l, 0, pt.r[2] / l];
      } else {
        a = P[Math.max(0, i - 1)].p; b = P[Math.min(n - 1, i + 1)].p; tx = b[0] - a[0]; tz = b[2] - a[2];
        l = Math.sqrt(tx * tx + tz * tz) || 1; r = [-tz / l, 0, tx / l];
      }
      out.push({ p: pt.p, r: r, i: i });
    }
    return out;
  }

  function wave(x, z) {
    return 260 * Math.sin(x * 0.0021 + z * 0.0009) + 140 * Math.sin(x * 0.0047 - z * 0.0026 + 1.3) +
      70 * Math.sin(z * 0.0068 + x * 0.0013 + 2.1) + 30 * Math.sin(x * 0.013 + z * 0.011);
  }

  /* the ocean: a lateral-by-along grid following the track, swells baked into the vertices */
  function ocean(rows) {
    var COLS = 21, LAT = 10000, STEP = 3, sub = [], pos = [], col = [], idx = [], k, j, s, lat, x, z, y, t, c = new T.Color(), v00, v01, v10, v11, a, b, cc, ax, ay, az, bx, by, bz, ny, g, m, mesh, flip = false;
    for (k = 0; k < rows.length; k += STEP) sub.push(rows[k]);
    if (sub.length && sub[sub.length - 1] !== rows[rows.length - 1]) sub.push(rows[rows.length - 1]);
    if (sub.length < 2) return null;
    for (k = 0; k < sub.length; k++) {
      s = sub[k];
      for (j = 0; j < COLS; j++) {
        lat = -LAT + (2 * LAT) * j / (COLS - 1);
        x = s.p[0] + s.r[0] * lat; z = s.p[2] + s.r[2] * lat;
        y = seaY(s) + wave(x, z);
        pos.push(x, y, z);
        t = Math.max(0, Math.min(1, (wave(x, z) + 520) / 1040));
        c.copy(C_DEEP).lerp(C_MID, t);
        c.lerp(C_FOAM, Math.max(0, (t - 0.82) / 0.18) * 0.9);
        col.push(c.r, c.g, c.b);
      }
    }
    for (k = 0; k < sub.length - 1; k++) for (j = 0; j < COLS - 1; j++) {
      v00 = k * COLS + j; v01 = v00 + 1; v10 = v00 + COLS; v11 = v10 + 1;
      idx.push(v00, v10, v01, v01, v10, v11);
    }
    /* make sure the faces point up (winding of the first triangle) */
    a = idx[0] * 3; b = idx[1] * 3; cc = idx[2] * 3;
    ax = pos[b] - pos[a]; ay = pos[b + 1] - pos[a + 1]; az = pos[b + 2] - pos[a + 2];
    bx = pos[cc] - pos[a]; by = pos[cc + 1] - pos[a + 1]; bz = pos[cc + 2] - pos[a + 2];
    ny = az * bx - ax * bz;
    if (ny < 0) flip = true;
    if (flip) for (k = 0; k < idx.length; k += 3) { var tmp = idx[k + 1]; idx[k + 1] = idx[k + 2]; idx[k + 2] = tmp; }
    g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(col, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    m = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide });
    mesh = new T.Mesh(g, m); mesh.name = 'sg5_ocean';
    return mesh;
  }

  /* a colossal waterspout rising out of the sea, with a dark cloud crown */
  function spoutAndCrown(s, side) {
    var prof = [[260, 0], [420, 1500], [760, 4200], [1150, 8000], [1650, 12000], [2600, 15500], [3300, 16400]], pts = [], k, base, group = new T.Group(), spMat, sp, crown, cm;
    for (k = 0; k < prof.length; k++) pts.push(new T.Vector2(prof[k][0], prof[k][1]));
    base = new T.Vector3(s.p[0] + s.r[0] * side * 14000, seaY(s), s.p[2] + s.r[2] * side * 14000);
    spMat = new T.MeshLambertMaterial({ color: 0x7fd8d0, emissive: 0x0c3b3a, transparent: true, opacity: 0.42, depthWrite: false, side: T.DoubleSide });
    sp = new T.Mesh(new T.LatheGeometry(pts, 28), spMat); sp.position.copy(base); sp.name = 'sg5_spout';
    cm = new T.MeshLambertMaterial({ color: 0x2a2440, emissive: 0x1a0f33 });
    crown = new T.Mesh(new T.TorusGeometry(3300, 1100, 14, 40), cm);
    crown.rotation.x = Math.PI / 2; crown.position.set(base.x, base.y + 15800, base.z); crown.name = 'sg5_crown';
    group.add(sp); group.add(crown);
    return group;
  }

  /* big violet storm clouds, instanced (one draw call) */
  function clouds(rows, rnd) {
    var N = 36, geo = new T.IcosahedronGeometry(1, 1), mat = new T.MeshLambertMaterial({ color: 0xffffff }), im, i, s, lat, d = new T.Object3D(), q = new T.Quaternion(), pal = [0x2b2145, 0x1d2b40, 0x3b2a5c, 0x243238, 0x34214a], c = new T.Color();
    im = new T.InstancedMesh(geo, mat, N);
    for (i = 0; i < N; i++) {
      s = rows[Math.floor(rnd() * rows.length)];
      lat = (rnd() < 0.5 ? -1 : 1) * (4000 + rnd() * 20000);
      d.position.set(s.p[0] + s.r[0] * lat, seaY(s) + 7000 + rnd() * 6000, s.p[2] + s.r[2] * lat);
      d.rotation.set(0, rnd() * 6.283, 0);
      d.scale.set(2200 + rnd() * 2600, 520 + rnd() * 420, 1400 + rnd() * 1300);
      d.updateMatrix(); im.setMatrixAt(i, d.matrix);
      im.setColorAt(i, c.set(pal[Math.floor(rnd() * pal.length)]));
    }
    im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
    im.name = 'sg5_clouds';
    return im;
  }

  /* frozen lightning: static jagged bolts from the cloud layer to the sea */
  function bolts(rows, rnd) {
    var B = 6, SEG = 12, pos = [], k, s, lat, x, z, tx, tz, y0, y1, px, py, pz, j, nx, ny, nz;
    for (k = 0; k < B; k++) {
      s = rows[Math.floor(rnd() * rows.length)];
      lat = (rnd() < 0.5 ? -1 : 1) * (5000 + rnd() * 9000);
      tx = s.p[0] + s.r[0] * lat; tz = s.p[2] + s.r[2] * lat;
      y0 = seaY(s) + 9000; y1 = seaY(s) + 60;
      px = tx + (rnd() - 0.5) * 1200; py = y0; pz = tz + (rnd() - 0.5) * 1200;
      for (j = 1; j <= SEG; j++) {
        var f = j / SEG;
        nx = tx + (rnd() - 0.5) * 900 * (1 - f * 0.5); nz = tz + (rnd() - 0.5) * 900 * (1 - f * 0.5);
        ny = y0 + (y1 - y0) * f;
        pos.push(px, py, pz, nx, ny, nz);
        px = nx; py = ny; pz = nz;
      }
    }
    var g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    var lines = new T.LineSegments(g, new T.LineBasicMaterial({ color: 0xbff7ff, transparent: true, opacity: 0.85 }));
    lines.name = 'sg5_bolts';
    return lines;
  }

  /* stilted round platform cities: deck cylinders (instanced), stilts (Space Station structure pieces),
     and CC0 city blocks / water tower on the decks, one instanced mesh per model */
  function platforms(rows, rnd, out) {
    var n = rows.length, step = Math.max(8, Math.floor(n / 7)), decks = [], stilts = [], bl = { gx5_bldg_n: [], gx5_bldg_d: [], gx5_tower: [] }, tgt = { gx5_bldg_n: [360, 480], gx5_bldg_d: [280, 380], gx5_tower: [420, 560] }, ids = ['gx5_bldg_n', 'gx5_bldg_d', 'gx5_tower'];
    var ready = packReady(), k, s, side, lat, cx, cz, R, deckY, deckTop, legs, q, d = new T.Object3D(), j, ang, rr, bx, bz, id, h, g, gh, i, e, sMat, sGeo, dMat, dGeo, im, cmat;
    var deckBottom, baseY;
    for (k = Math.floor(step / 2); k < n; k += step) {
      s = rows[k]; side = ((k / step) | 0) % 2 ? 1 : -1; lat = side * (3600 + rnd() * 4400);
      cx = s.p[0] + s.r[0] * lat; cz = s.p[2] + s.r[2] * lat;
      R = 700 + rnd() * 300; deckY = seaY(s) + 500; deckTop = deckY + 80; baseY = seaY(s) - 200; deckBottom = deckY - 80;
      decks.push({ x: cx, y: deckY, z: cz, R: R });
      /* stilts: four legs at 45 degrees, from below the sea surface up to the deck underside */
      for (j = 0; j < 4; j++) {
        ang = Math.PI / 4 + j * Math.PI / 2;
        stilts.push({ x: cx + Math.cos(ang) * R * 0.7, y: baseY, z: cz + Math.sin(ang) * R * 0.7, h: deckBottom - baseY, R: R });
      }
      /* city blocks on the deck */
      if (ready) {
        var nb = 3 + Math.floor(rnd() * 4);
        for (j = 0; j < nb; j++) {
          id = ids[Math.floor(rnd() * ids.length)];
          ang = rnd() * 6.283; rr = R * (0.1 + rnd() * 0.5);
          bx = cx + Math.cos(ang) * rr; bz = cz + Math.sin(ang) * rr;
          h = tgt[id][0] + rnd() * (tgt[id][1] - tgt[id][0]);
          bl[id].push({ x: bx, y: deckTop, z: bz, h: h, ry: rnd() * 6.283 });
        }
      }
    }
    if (!decks.length) return;

    /* decks */
    dGeo = new T.CylinderGeometry(1, 1, 1, 28);
    dMat = new T.MeshLambertMaterial({ color: 0xffffff });
    im = new T.InstancedMesh(dGeo, dMat, decks.length);
    cmat = new T.Color();
    for (i = 0; i < decks.length; i++) {
      e = decks[i];
      d.position.set(e.x, e.y, e.z); d.rotation.set(0, 0, 0); d.scale.set(e.R, 160, e.R); d.updateMatrix();
      im.setMatrixAt(i, d.matrix); im.setColorAt(i, cmat.set(0x3a4f5c).multiplyScalar(0.8 + rnd() * 0.3));
    }
    im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
    im.name = 'sg5_decks'; out.add(im);

    /* stilts: Space Station Kit 'structure' (scaled to the leg height), or thin cylinders if the pack is missing */
    g = ready ? window.NatureKit.geometry(PACK, 'gx5_struct', null, null) : null;
    if (g) {
      gh = g.userData.h || 1;
      sMat = new T.MeshLambertMaterial({ map: texFor('gx5_space'), color: 0xbfd0d8 });
      im = new T.InstancedMesh(g, sMat, stilts.length);
      for (i = 0; i < stilts.length; i++) {
        e = stilts[i];
        d.position.set(e.x, e.y, e.z); d.rotation.set(0, 0, 0); d.scale.set(170, e.h / gh, 170); d.updateMatrix();
        im.setMatrixAt(i, d.matrix);
      }
      im.instanceMatrix.needsUpdate = true; im.name = 'sg5_stilts'; out.add(im);
    } else {
      sGeo = new T.CylinderGeometry(40, 52, 1, 8);
      sMat = new T.MeshLambertMaterial({ color: 0x23323b });
      im = new T.InstancedMesh(sGeo, sMat, stilts.length);
      for (i = 0; i < stilts.length; i++) {
        e = stilts[i];
        d.position.set(e.x, e.y + e.h / 2, e.z); d.rotation.set(0, 0, 0); d.scale.set(1, e.h, 1); d.updateMatrix();
        im.setMatrixAt(i, d.matrix);
      }
      im.instanceMatrix.needsUpdate = true; im.name = 'sg5_stilts_fallback'; out.add(im);
    }

    /* city blocks, one instanced mesh per model */
    if (ready) {
      ids.forEach(function (name) {
        var list = bl[name], geo, mat, mesh, n2 = list.length, q2 = new T.Quaternion(), e2;
        if (!n2) return;
        geo = window.NatureKit.geometry(PACK, name, null, null);
        if (!geo) return;
        mat = new T.MeshLambertMaterial({ map: texFor('gx5_city'), color: 0xffffff });
        mesh = new T.InstancedMesh(geo, mat, n2);
        for (var q3 = 0; q3 < n2; q3++) {
          e2 = list[q3];
          q2.setFromEuler(new T.Euler(0, e2.ry, 0));
          d.position.set(e2.x, e2.y, e2.z); d.quaternion.copy(q2); d.scale.setScalar(e2.h / (geo.userData.h || 1)); d.updateMatrix();
          mesh.setMatrixAt(q3, d.matrix);
        }
        mesh.instanceMatrix.needsUpdate = true; mesh.name = 'sg5_' + name;
        out.add(mesh);
      });
    }
  }

  window.GalaxyStages = window.GalaxyStages || [];
  window.GalaxyStages[4] = {
    name: 'Storm Ocean Planet',
    sky: { top: 0x03040a, mid: 0x14243a, bottom: 0x3a2a5a },
    fog: { color: 0x1a2a38, near: 2500, far: 22000 },
    hemi: { sky: 0x5a7aa0, ground: 0x0a1a22, intensity: 0.7 },
    sun: { color: 0xa8c8ff, intensity: 0.8 },
    ramp: { color: 0x1d6b78, emissive: 0x071a20 },
    post: { bloom: 1.2, saturation: 1.1, contrast: 1.12, exposure: 0.95, tint: [0.9, 0.98, 1.12] },
    particles: { color: 0xbfe6ff, size: 1.6, count: 400, speed: 1.0, kind: 'rain' },
    build: function (ctx, range) {
      var group = new T.Group(), rows = rowsFor(ctx, range), rnd, mid, sea, sp, cl, bo;
      group.name = 'galaxy_stage_5_storm_ocean';
      if (!rows.length) return group;
      rnd = prng(SEED);
      sea = ocean(rows);
      if (sea) group.add(sea);
      mid = rows[Math.floor(rows.length / 2)];
      sp = spoutAndCrown(mid, 1);
      group.add(sp);
      group.add(clouds(rows, rnd));
      group.add(bolts(rows, rnd));
      platforms(rows, rnd, group);
      return group;
    }
  };
})();
