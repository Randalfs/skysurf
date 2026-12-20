/* CSGO ARENA - final layer for the 'csgo' theme (CS:GO surf-like).
   Wraps the 'csgo' ThemePack entry: the base apply (and any earlier layers) runs first, then this adds
   a bounded arena around the whole course. Outdoor open map, so no walls and no ceiling:
   - FLOOR: one dusty concrete plane at (lowest path y - 2500), sized to the path bounding box + 40000 margin,
     centred on the bounding box. Canvas texture (dust, cracks, tile seams), repeating, matte, fog-receiving.
   - HORIZON: one jagged ridge curtain (a single merged mesh) on a ring around the course, from the floor up
     to a few thousand units. Its radius is the bounding-box corner distance + 20000, so it is >= 20000 from
     every path point and never blocks the track ahead.
   Everything is computed from ctx.path on every apply. Two meshes, no per-frame work, userData.arena = 1.
   Classic script, Three.js r160 global THREE. Procedural only. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'csgo') base = list[i];
  if (!base || base.__arenaWrapped) return;
  base.__arenaWrapped = true;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('csgo arena', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var TAU = Math.PI * 2, MARGIN = 40000, FLOOR_DROP = 2500, TILE = 2000, RIDGE_GAP = 20000, SEG = 120;

  function prng(s) { var a = s >>> 0; return function () { a = (a + 0x6D2B79F5) >>> 0; var t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

  function floorTexture(T) {
    var S = 256, cv = document.createElement('canvas'), g, k, rr = prng(77);
    cv.width = cv.height = S;
    g = cv.getContext('2d');
    g.fillStyle = '#4d4539'; g.fillRect(0, 0, S, S);
    /* dust speckle */
    for (k = 0; k < 900; k++) {
      var v = 60 + rr() * 60 | 0;
      g.fillStyle = 'rgba(' + v + ',' + (v * 0.92 | 0) + ',' + (v * 0.8 | 0) + ',0.35)';
      g.fillRect(rr() * S, rr() * S, 1 + rr() * 2, 1 + rr() * 2);
    }
    /* a few hairline cracks */
    g.strokeStyle = 'rgba(25,20,15,0.35)'; g.lineWidth = 1.5;
    for (k = 0; k < 6; k++) {
      g.beginPath(); g.moveTo(rr() * S, rr() * S);
      g.lineTo(rr() * S, rr() * S); g.lineTo(rr() * S, rr() * S); g.stroke();
    }
    /* tile seams on the edge so repeats line up */
    g.fillStyle = 'rgba(30,25,20,0.55)';
    g.fillRect(0, 0, S, 2); g.fillRect(0, 0, 2, S);
    var tex = new T.CanvasTexture(cv);
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.colorSpace = T.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }

  /* Jagged ridge curtain around (cx, cz), base at baseY, radius R. Two-level profile for a rocky skyline. */
  function ridgeGeometry(T, cx, cz, R, baseY) {
    var rr = prng(4242), pos = [], idx = [], n, a, hi, lo, rad, bx, bz, k, tops = [];
    for (k = 0; k <= SEG; k++) {
      a = (k / SEG) * TAU;
      rad = R + (rr() - 0.5) * 1800;
      hi = 2600 + rr() * 3400 + Math.sin(a * 3) * 600;
      lo = hi * (0.35 + rr() * 0.3);
      tops.push({ a: a, rad: rad, h: hi });
      /* mid-point of the segment gets a lower crest for an uneven skyline */
      tops.push({ a: a + (TAU / SEG) * 0.5, rad: rad + (rr() - 0.5) * 900, h: lo });
    }
    for (k = 0; k < tops.length; k++) {
      var t = tops[k];
      bx = cx + Math.cos(t.a) * t.rad; bz = cz + Math.sin(t.a) * t.rad;
      pos.push(bx, baseY, bz);              /* bottom vertex */
      pos.push(bx, baseY + t.h, bz);        /* top vertex */
    }
    n = tops.length;
    for (k = 0; k < n - 1; k++) {
      var b0 = k * 2, t0 = k * 2 + 1, b1 = (k + 1) * 2, t1 = (k + 1) * 2 + 1;
      idx.push(b0, t0, b1, t0, t1, b1);
    }
    var geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    geo.setIndex(idx);
    geo.computeVertexNormals();
    return geo;
  }

  function build(ctx) {
    var T = ctx.THREE || window.THREE, P = ctx.path || [];
    if (!T || !P.length) return null;
    var minX = Infinity, maxX = -Infinity, minY = Infinity, minZ = Infinity, maxZ = -Infinity, j, p;
    for (j = 0; j < P.length; j++) {
      p = P[j] && P[j].p; if (!p) continue;
      if (p[0] < minX) minX = p[0]; if (p[0] > maxX) maxX = p[0];
      if (p[1] < minY) minY = p[1];
      if (p[2] < minZ) minZ = p[2]; if (p[2] > maxZ) maxZ = p[2];
    }
    if (!isFinite(minX) || !isFinite(minY) || !isFinite(minZ)) return null;

    var W = (maxX - minX) + MARGIN, D = (maxZ - minZ) + MARGIN;
    var cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2, floorY = minY - FLOOR_DROP;
    var meshes = [], mats = [], geos = [], texs = [];

    /* FLOOR */
    var tex = floorTexture(T);
    tex.repeat.set(W / TILE, D / TILE);
    texs.push(tex);
    var fmat = new T.MeshStandardMaterial({ map: tex, color: 0xffffff, roughness: 0.95, metalness: 0 });
    var fgeo = new T.PlaneGeometry(W, D);
    var floor = new T.Mesh(fgeo, fmat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(cx, floorY, cz);
    floor.frustumCulled = false;
    floor.receiveShadow = false;
    floor.userData.arena = 1;
    /* noClear: TrackClear.sweep() would otherwise treat this huge sheet as scenery and move/hide it. noBatch: keep it out of StaticBatch merging. */
    floor.userData.noClear = 1; floor.userData.noBatch = 1;
    floor.geometry.userData.arena = 1;
    mats.push(fmat); geos.push(fgeo); meshes.push(floor);

    /* HORIZON RIDGES: ring at >= 20000 from every path point (bbox corner distance + gap) */
    var halfDiag = Math.sqrt((W / 2) * (W / 2) + (D / 2) * (D / 2));
    var R = Math.max(halfDiag, Math.sqrt(((maxX - minX) / 2) * ((maxX - minX) / 2) + ((maxZ - minZ) / 2) * ((maxZ - minZ) / 2))) + RIDGE_GAP;
    var rgeo = ridgeGeometry(T, cx, cz, R, floorY - 200);
    var rmat = new T.MeshStandardMaterial({ color: 0x6e5d4b, roughness: 1, metalness: 0, flatShading: true, side: T.DoubleSide });
    var ridge = new T.Mesh(rgeo, rmat);
    ridge.frustumCulled = false;
    ridge.userData.arena = 1;
    /* noClear: otherwise TrackClear treats the ring as a big backdrop and sinks it to ~1400 below the lowest path point. */
    ridge.userData.noClear = 1; ridge.userData.noBatch = 1;
    ridge.geometry.userData.arena = 1;
    mats.push(rmat); geos.push(rgeo); meshes.push(ridge);

    var add = typeof ctx.add === 'function' ? function (m) { ctx.add(m); } : (ctx.scene && ctx.scene.add ? function (m) { ctx.scene.add(m); } : null);
    if (!add) { geos.forEach(function (g) { g.dispose(); }); mats.forEach(function (m) { m.dispose(); }); texs.forEach(function (t) { t.dispose(); }); return null; }
    meshes.forEach(add);

    return function () {
      meshes.forEach(function (m) { try { if (m.parent) m.parent.remove(m); } catch (e) {} });
      geos.forEach(function (g) { try { g.dispose(); } catch (e) {} });
      mats.forEach(function (m) { try { m.dispose(); } catch (e) {} });
      texs.forEach(function (t) { try { t.dispose(); } catch (e) {} });
    };
  }
})();
