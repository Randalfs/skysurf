/* COASTAL CLIFFS - detail layer 7: the far background.
   Wraps the base 'coast' theme (theme_coast.js) and adds, without touching lighting, post or the near cliffs:
   - four layered headland silhouettes receding into aerial haze: two on the right (sea side) at 19000 and 27000,
     two on the left at 24000 and 30000. Each is a long ribbon that follows the course, so the coastline runs on
     and on, with headlands and coves from a few sines. Haze is baked per layer (fog is off on these) so the
     depth reads even beyond the fog far plane.
   - a horizon: a far sea sheet from 29000 out to 90000 each side, fading from deep teal to the exact sky/fog colour,
     so sea meets sky along a clear line.
   - a distant island with a whitewashed town (instanced house walls and terracotta roofs) about 24500 right of the
     course, hazed. Its long axis runs with the course direction.
   - eighteen fair-weather cumulus clusters, flat-bottomed, baked soft shading (cool undersides, white tops), one
     merged mesh in world space, placed high in the air.
   Layout: nothing sits within 2600 units of any path point (checked on a spatial grid, per vertex for ribbons and
   per instance for the town and clouds), and nothing hangs over the flight corridor. Heights are relative to the
   nearby path point, because the course descends thousands of units. No shadows, no per-frame CPU work, no
   textures. Budget: about 11 draw calls. Every geometry and material is disposed by the returned function. */
(function () {
  var list = window.ThemePack || []; var base = null;
  for (var i = 0; i < list.length; i++) if (list[i].id === 'coast') base = list[i];
  if (!base) return; var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx); var d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('coast l7', e); }
    return function () { try { if (typeof d1 === 'function') d1(); } catch (e) {} try { if (typeof d2 === 'function') d2(); } catch (e) {} };
  };

  var PI = Math.PI, TAU = Math.PI * 2, SEA = 1500, STEP = 3, CLEAR = 2600, CELL = 1300;

  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }
  function smooth(a, b, v) { var t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); }

  /* coastline height along arc length s: a few headlands with coves and a jagged crest, 0..1 */
  function ridgeH(s, seed) {
    var a = 0.5 + 0.5 * Math.sin(s * 0.00017 + seed * 1.7);
    var b = 0.5 + 0.5 * Math.sin(s * 0.00051 + seed * 3.1 + 1.2);
    var c = 0.5 + 0.5 * Math.sin(s * 0.0013 + seed * 0.9);
    var j = Math.abs(Math.sin(s * 0.0047 + seed * 5.0));
    var v = 0.45 * a + 0.3 * b + 0.15 * c + 0.1 * j;
    return Math.pow(clamp01(v), 1.35);
  }

  function build(ctx) {
    var T = ctx.THREE || window.THREE, AR = ctx.path || [], PL = AR.length;
    if (PL < 8 || !T) return null;
    var rnd = prng(7007 + PL), disposables = [], mats = [], k, j, a, b;
    function keep(o) { disposables.push(o); return o; }
    function seaY(pt) { return pt.p[1] - SEA; }

    /* spatial grid over the course, so the clearance test costs a few lookups instead of a scan */
    var grid = new Map();
    function cellKey(ix, iz) { return (ix + 50000) * 100003 + (iz + 50000); }
    for (k = 0; k < PL; k++) {
      var key = cellKey(Math.floor(AR[k].p[0] / CELL), Math.floor(AR[k].p[2] / CELL));
      if (!grid.has(key)) grid.set(key, []);
      grid.get(key).push(k);
    }
    /* true if (x,z) is closer than CLEAR + rr to any path point */
    function nearCourse(x, z, rr) {
      var reach = CLEAR + rr, lim = reach * reach, ix = Math.floor(x / CELL), iz = Math.floor(z / CELL), n = Math.ceil(reach / CELL), p, q, list, dx, dz;
      for (p = -n; p <= n; p++) for (q = -n; q <= n; q++) {
        list = grid.get(cellKey(ix + p, iz + q)); if (!list) continue;
        for (var m = 0; m < list.length; m++) {
          var P = AR[list[m]]; dx = P.p[0] - x; dz = P.p[2] - z;
          if (dx * dx + dz * dz < lim) return true;
        }
      }
      return false;
    }

    /* folding courses: a far-layer vertex that falls in the flight corridor of a path point within 2600 sideways (and less than
       1200 below that point) is lowered under it, so a silhouette or sea sheet never rises into the racing line */
    function keepUnder(arr) {
      for (var q = 0; q < arr.length; q += 3) {
        var x = arr[q], y = arr[q + 1], z = arr[q + 2];
        for (var a = 0; a < PL; a++) {
          var dx = AR[a].p[0] - x, dz = AR[a].p[2] - z;
          if (dx * dx + dz * dz < CLEAR * CLEAR && y > AR[a].p[1] - 1200) y = Math.min(y, AR[a].p[1] - 1500);
        }
        arr[q + 1] = y;
      }
    }

    /* rows and arc length along the course, used to drive the coastline */
    var rows = [], ri;
    for (ri = 0; ri < PL; ri += STEP) rows.push(ri);
    if (rows[rows.length - 1] !== PL - 1) rows.push(PL - 1);
    var R = rows.length, S = new Float64Array(R);
    for (j = 1; j < R; j++) {
      a = AR[rows[j - 1]].p; b = AR[rows[j]].p;
      S[j] = S[j - 1] + Math.hypot(b[0] - a[0], b[2] - a[2]);
    }

    /* haze colour: the exact fog colour the sky uses at the horizon */
    var FC = new T.Color();
    if (ctx.fog && ctx.fog.color) FC.copy(ctx.fog.color); else FC.set(0xc6e6f7);

    /* ---------- four headland silhouette layers: long ribbons along the course, baked haze, no fog */
    function ridgeLayer(L, amp, seed, baseHex, haze) {
      var mid = new T.Color(baseHex).lerp(FC, haze);
      var botC = new T.Color().copy(mid).multiplyScalar(0.9), topC = new T.Color().copy(mid).lerp(FC, 0.12);
      var pos = new Float32Array(R * 6), col = new Float32Array(R * 6), idx = [];
      for (j = 0; j < R; j++) {
        var P = AR[rows[j]], sy = seaY(P), x = P.p[0] + P.r[0] * L, z = P.p[2] + P.r[2] * L;
        var topY = sy + amp * (0.22 + 0.78 * ridgeH(S[j], seed)), botY = sy - 500;
        if (nearCourse(x, z, 0)) topY = sy - 100;    /* never stand a headland over the course: fall back to the sea line */
        pos[j * 6] = x; pos[j * 6 + 1] = botY; pos[j * 6 + 2] = z;
        pos[j * 6 + 3] = x; pos[j * 6 + 4] = topY; pos[j * 6 + 5] = z;
        col[j * 6] = botC.r; col[j * 6 + 1] = botC.g; col[j * 6 + 2] = botC.b;
        col[j * 6 + 3] = topC.r; col[j * 6 + 4] = topC.g; col[j * 6 + 5] = topC.b;
      }
      for (j = 0; j < R - 1; j++) {
        a = j * 2; b = a + 2;
        idx.push(a, b, a + 1, a + 1, b, b + 1);
      }
      keepUnder(pos);
      var geo = keep(new T.BufferGeometry());
      geo.setAttribute('position', new T.BufferAttribute(pos, 3));
      geo.setAttribute('color', new T.BufferAttribute(col, 3));
      geo.setIndex(idx);
      var mat = keep(new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, fog: false })); mats.push(mat);
      var mesh = new T.Mesh(geo, mat); mesh.frustumCulled = false; mesh.userData.noClear = 1;
      ctx.add(mesh);
      return mesh;
    }
    ridgeLayer(19000, 1500, 1.3, 0x5a4652, 0.5);    /* right, near */
    ridgeLayer(27000, 2300, 4.1, 0x7a5c66, 0.66);     /* right, far */
    ridgeLayer(-24000, 1800, 2.2, 0x664e5a, 0.56);    /* left, near */
    ridgeLayer(-30000, 2700, 6.0, 0x8c6a72, 0.72);    /* left, far */

    /* ---------- horizon: sea sheet from 29000 out to 90000, deep teal fading into the sky colour */
    function seaStrip(L0, L1) {
      var pos = new Float32Array(R * 6), col = new Float32Array(R * 6), idx = [];
      var nearC = new T.Color(0x0a2f5c).lerp(FC, 0.85), farC = new T.Color().copy(FC);
      for (j = 0; j < R; j++) {
        var P = AR[rows[j]], g = seaY(P) - 12;
        var x0 = P.p[0] + P.r[0] * L0, z0 = P.p[2] + P.r[2] * L0, x1 = P.p[0] + P.r[0] * L1, z1 = P.p[2] + P.r[2] * L1;
        pos[j * 6] = x0; pos[j * 6 + 1] = g; pos[j * 6 + 2] = z0;
        pos[j * 6 + 3] = x1; pos[j * 6 + 4] = g; pos[j * 6 + 5] = z1;
        col[j * 6] = nearC.r; col[j * 6 + 1] = nearC.g; col[j * 6 + 2] = nearC.b;
        col[j * 6 + 3] = farC.r; col[j * 6 + 4] = farC.g; col[j * 6 + 5] = farC.b;
      }
      for (j = 0; j < R - 1; j++) { a = j * 2; b = a + 2; idx.push(a, b, a + 1, a + 1, b, b + 1); }
      keepUnder(pos);
      var geo = keep(new T.BufferGeometry());
      geo.setAttribute('position', new T.BufferAttribute(pos, 3));
      geo.setAttribute('color', new T.BufferAttribute(col, 3));
      geo.setIndex(idx);
      var mat = keep(new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, fog: false })); mats.push(mat);
      var mesh = new T.Mesh(geo, mat); mesh.frustumCulled = false; mesh.userData.noClear = 1;
      ctx.add(mesh);
    }
    seaStrip(29000, 90000);
    seaStrip(-29000, -90000);

    /* ---------- distant island with a town, hazed, long axis along the course */
    var isl = null;
    (function () {
      var q0 = Math.floor(PL * 0.42), P = AR[q0], LI = 0, cx = 0, cz = 0, ok = false, t;
      for (t = 0; t < 10 && !ok; t++) {
        LI = 24500 + (t % 2 ? -1 : 1) * Math.ceil(t / 2) * 900;
        cx = P.p[0] + P.r[0] * LI; cz = P.p[2] + P.r[2] * LI;
        ok = !nearCourse(cx, cz, 1800);
      }
      if (!ok) return;
      var group = new T.Group(); group.position.set(cx, seaY(P), cz);
      group.rotation.y = Math.atan2(-P.f[2], P.f[0]);   /* local x runs with the course */
      var IX = 1750, IY = 520, IZ = 1000;
      var hazeG = new T.Color(0x6f8f6a).lerp(FC, 0.42);
      var dGeo = keep(new T.SphereGeometry(1, 18, 10));
      var dMat = keep(new T.MeshLambertMaterial({ color: hazeG, fog: false })); mats.push(dMat);
      var dome = new T.Mesh(dGeo, dMat); dome.scale.set(IX, IY, IZ); dome.frustumCulled = false;
      group.add(dome);

      var N = 56, hx = [], hz = [], hy = [], hw = [], hh = [], hd = [], hr = [], tries = 0;
      while (hx.length < N && tries++ < 2000) {
        var u = (rnd() * 2 - 1) * 0.42, w = (rnd() * 2 - 1) * 0.45;
        if (u * u + w * w > 0.2) continue;
        var surf = IY * Math.sqrt(1 - u * u - w * w);
        var W = 60 + rnd() * 35, H = 40 + rnd() * 40, D = 60 + rnd() * 30;
        hx.push(u * IX); hz.push(w * IZ); hy.push(surf + H * 0.5 - 10); hw.push(W); hh.push(H); hd.push(D);
        hr.push(35 + rnd() * 20);
      }
      var n = hx.length, wallCols = [0xe8c9a0, 0xdcb890, 0xf0d2a8], roofCols = [0x9a4a32, 0x8a3f2a, 0xa8553a];
      var box = keep(new T.BoxGeometry(1, 1, 1));
      var roofG = keep(new T.ConeGeometry(0.707, 1, 4)); roofG.rotateY(PI / 4);
      var wallMat = keep(new T.MeshLambertMaterial({ color: 0xffffff, fog: false })); mats.push(wallMat);
      var roofMat = keep(new T.MeshLambertMaterial({ color: 0xffffff, fog: false })); mats.push(roofMat);
      var walls = new T.InstancedMesh(box, wallMat, n), roofs = new T.InstancedMesh(roofG, roofMat, n), dm = new T.Object3D(), c = new T.Color();
      /* per house: a house whose footprint would land within 2600 of the course is hidden (zero scale) */
      var cosT = Math.cos(group.rotation.y), sinT = Math.sin(group.rotation.y);
      for (k = 0; k < n; k++) {
        var wxh = cx + hx[k] * cosT + hz[k] * sinT, wzh = cz - hx[k] * sinT + hz[k] * cosT;
        var sH = nearCourse(wxh, wzh, hw[k] + hd[k]) ? 0 : 1;
        dm.position.set(hx[k], hy[k], hz[k]); dm.rotation.set(0, 0, 0); dm.scale.set(hw[k] * sH, hh[k] * sH, hd[k] * sH); dm.updateMatrix();
        walls.setMatrixAt(k, dm.matrix); c.set(wallCols[k % wallCols.length]).lerp(FC, 0.55); walls.setColorAt(k, c);
        dm.position.set(hx[k], hy[k] + hh[k] * 0.5 + hr[k] * 0.5 - 6, hz[k]); dm.scale.set(hw[k] * 1.08 * sH, hr[k] * sH, hd[k] * 1.08 * sH); dm.updateMatrix();
        roofs.setMatrixAt(k, dm.matrix); c.set(roofCols[k % roofCols.length]).lerp(FC, 0.55); roofs.setColorAt(k, c);
      }
      walls.instanceMatrix.needsUpdate = true; roofs.instanceMatrix.needsUpdate = true;
      if (walls.instanceColor) walls.instanceColor.needsUpdate = true;
      if (roofs.instanceColor) roofs.instanceColor.needsUpdate = true;
      walls.frustumCulled = false; roofs.frustumCulled = false;
      group.add(walls, roofs);
      ctx.add(group);
      isl = group;
    })();

    /* ---------- fair-weather cumulus: flat-bottomed clusters, baked soft shading, one merged mesh in world space */
    (function () {
      var sb = new T.SphereGeometry(1, 10, 7), bp = sb.attributes.position.array, bi = sb.index.array;
      var cPos = [], cIdx = [], placed = 0, tries = 0;
      function puffs(cx, cy, cz) {
        var np = 5 + ((rnd() * 3) | 0), q, v0 = cPos.length / 3;
        for (q = 0; q < np; q++) {
          var ox = (rnd() - 0.5) * 2600, oy = (rnd() - 0.4) * 260, oz = (rnd() - 0.5) * 1100, s = 380 + rnd() * 420;
          var base = cPos.length / 3;
          for (var vv = 0; vv < bp.length; vv += 3) {
            cPos.push(cx + ox + bp[vv] * s, cy + oy + bp[vv + 1] * s * 0.6, cz + oz + bp[vv + 2] * s);
          }
          for (var ii = 0; ii < bi.length; ii++) cIdx.push(bi[ii] + base);
        }
        return v0;
      }
      while (placed < 18 && tries++ < 400) {
        var side = rnd() < 0.5 ? -1 : 1, L = side * (5000 + rnd() * 25000);
        var pq = AR[Math.floor(rnd() * PL)], cx = pq.p[0] + pq.r[0] * L, cz = pq.p[2] + pq.r[2] * L;
        if (nearCourse(cx, cz, 1700)) continue;
        puffs(cx, seaY(pq) + 2600 + rnd() * 2800, cz);
        placed++;
      }
      sb.dispose();
      if (!placed) return;
      var pos = new Float32Array(cPos), geo = keep(new T.BufferGeometry());
      geo.setAttribute('position', new T.BufferAttribute(pos, 3));
      geo.setIndex(cIdx);
      geo.computeVertexNormals();
      var nrm = geo.attributes.normal.array, col = new Float32Array(pos.length), vc = pos.length / 3;
      var low = new T.Color(0x93aec2), top = new T.Color(0xffffff), tmp = new T.Color();
      for (var v = 0; v < vc; v++) {
        var t = smooth(-0.35, 0.75, nrm[v * 3 + 1]);
        tmp.copy(low).lerp(top, t);
        col[v * 3] = tmp.r; col[v * 3 + 1] = tmp.g; col[v * 3 + 2] = tmp.b;
      }
      geo.setAttribute('color', new T.BufferAttribute(col, 3));
      var mat = keep(new T.MeshBasicMaterial({ vertexColors: true, fog: false })); mats.push(mat);
      var mesh = new T.Mesh(geo, mat); mesh.frustumCulled = false; mesh.userData.noClear = 1;
      ctx.add(mesh);
    })();

    return function () {
      for (var q = 0; q < mats.length; q++) { try { mats[q].dispose(); } catch (e) {} }
      mats.length = 0;
      for (var d = 0; d < disposables.length; d++) { try { disposables[d].dispose(); } catch (e) {} }
      disposables.length = 0;
      if (isl) { isl.clear(); isl = null; }
    };
  }
})();
