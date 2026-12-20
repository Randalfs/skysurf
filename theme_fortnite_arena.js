/* FORTNITE ARENA - final layer for the 'fortnite' theme.
   Wraps the 'fortnite' ThemePack entry: the base apply (theme_fortnite.js) runs first, then this adds a
   bounded arena around the whole course. Fortnite is an open, sky-island map, so there are no walls and no
   ceiling; instead the arena gives:
   - FLOOR: one matte grass plane at (lowest path y - 2500), sized to the path bounding box + 40000 margin and
     centred on it. Canvas texture (grass speckle, tile seams), repeating, fog-receiving.
   - HORIZON: one merged mesh of low, flat-shaded distant ridges on a ring around the course. The ring sits at
     least 20000 units from every path point (ring radius = half bbox diagonal + 20000, ridge footprints outside it).
   Everything is computed from ctx.path on every apply. Two meshes, no per-frame work, userData.arena = 1,
   nothing transparent. Classic script, Three.js r160 global THREE. Procedural only. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'fortnite') base = list[i];
  if (!base || typeof base.apply !== 'function' || base.__arena) return;
  base.__arena = true;
  var orig = base.apply;
  function add(ctx, o) { if (ctx && typeof ctx.add === 'function') ctx.add(o); return o; }
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('fortnite arena', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var TAU = Math.PI * 2, MARGIN = 40000, FLOOR_DROP = 2500, TILE = 2000, HORIZON = 20000, NR = 30;

  function grassTexture(T) {
    var S = 256, cv = document.createElement('canvas'), g, k, s = 4242;
    cv.width = cv.height = S;
    g = cv.getContext('2d');
    g.fillStyle = '#3fae4a'; g.fillRect(0, 0, S, S);
    function rr() { s = (s * 16807) % 2147483647; return s / 2147483647; }
    /* speckle, drawn with wrap copies so the tile repeats seamlessly */
    for (k = 0; k < 420; k++) {
      var x = rr() * S, y = rr() * S, r = 1 + rr() * 2.5, shade = rr() < 0.5 ? '#2f9a40' : '#6fcf6a';
      g.fillStyle = shade;
      for (var ox = -S; ox <= S; ox += S) for (var oy = -S; oy <= S; oy += S) {
        g.beginPath(); g.arc(x + ox, y + oy, r, 0, TAU); g.fill();
      }
    }
    /* faint tile seams on the tile edge (line up when repeated) */
    g.fillStyle = 'rgba(30,90,40,0.35)';
    g.fillRect(0, 0, S, 2); g.fillRect(0, 0, 2, S);
    var tex = new T.CanvasTexture(cv);
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.colorSpace = T.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }

  function build(ctx) {
    var T = ctx.THREE || window.THREE, P = ctx.path || [];
    if (!T || !P.length) return null;
    var minX = Infinity, maxX = -Infinity, minY = Infinity, minZ = Infinity, maxZ = -Infinity, j, p;
    for (j = 0; j < P.length; j++) {
      p = P[j] && P[j].p; if (!p || !isFinite(p[0]) || !isFinite(p[1]) || !isFinite(p[2])) continue;
      if (p[0] < minX) minX = p[0]; if (p[0] > maxX) maxX = p[0];
      if (p[1] < minY) minY = p[1];
      if (p[2] < minZ) minZ = p[2]; if (p[2] > maxZ) maxZ = p[2];
    }
    if (!isFinite(minX) || !isFinite(maxX) || !isFinite(minY) || !isFinite(minZ) || !isFinite(maxZ)) return null;

    var halfX = (maxX - minX) / 2, halfZ = (maxZ - minZ) / 2;
    var cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2, floorY = minY - FLOOR_DROP;
    var W = (maxX - minX) + MARGIN, D = (maxZ - minZ) + MARGIN;

    /* FLOOR */
    var tex = grassTexture(T);
    tex.repeat.set(W / TILE, D / TILE);
    var fmat = new T.MeshLambertMaterial({ map: tex, color: 0xffffff });
    var fgeo = new T.PlaneGeometry(W, D);
    var floor = new T.Mesh(fgeo, fmat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(cx, floorY, cz);
    floor.frustumCulled = false;
    floor.userData.arena = 1;
    add(ctx, floor);

    /* HORIZON RIDGES: ring at >= 20000 from every path point */
    var halfDiag = Math.sqrt(halfX * halfX + halfZ * halfZ), RR = halfDiag + HORIZON;
    var seed = 991, k, a, rad, h, dist, geo, pa, arrs = [], total = 0, v = new T.Vector3(), q = new T.Quaternion(), sc = new T.Vector3(1, 1, 1);
    function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
    for (k = 0; k < NR; k++) {
      a = k / NR * TAU + (rnd() - 0.5) * 0.15;
      rad = 2500 + rnd() * 2000;
      h = 3500 + rnd() * 3500;
      dist = RR + rad + 500;               /* footprint edge stays outside the ring */
      geo = new T.ConeGeometry(rad, h, 6, 1, false).toNonIndexed();
      geo.applyMatrix4(new T.Matrix4().compose(v.set(cx + Math.cos(a) * dist, floorY - 1000 + h / 2, cz + Math.sin(a) * dist), q, sc));
      pa = geo.attributes.position.array;
      arrs.push(pa); total += pa.length;
      geo.dispose();
    }
    var flat = new Float32Array(total), off = 0;
    for (k = 0; k < arrs.length; k++) { flat.set(arrs[k], off); off += arrs[k].length; }
    var rgeo = new T.BufferGeometry();
    rgeo.setAttribute('position', new T.BufferAttribute(flat, 3));
    rgeo.computeVertexNormals();
    var rmat = new T.MeshLambertMaterial({ color: 0x5a9a78, flatShading: true });
    var ridges = new T.Mesh(rgeo, rmat);
    ridges.frustumCulled = false;
    ridges.userData.arena = 1;
    add(ctx, ridges);

    return function () {
      try { if (floor.parent) floor.parent.remove(floor); } catch (e) {}
      try { if (ridges.parent) ridges.parent.remove(ridges); } catch (e) {}
      try { fgeo.dispose(); } catch (e) {}
      try { fmat.dispose(); } catch (e) {}
      try { tex.dispose(); } catch (e) {}
      try { rgeo.dispose(); } catch (e) {}
      try { rmat.dispose(); } catch (e) {}
    };
  }
})();
