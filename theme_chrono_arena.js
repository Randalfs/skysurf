/* CHRONO ARENA - final layer for the 'chrono' theme (Chrono Fracture).
   Wraps the 'chrono' ThemePack entry: the base apply (and any earlier layers) runs first, then this adds
   a bounded arena under the whole course. Sky theme, so no walls or ceiling; the course hangs over a
   brass-and-marble floor that fades into fog at the horizon.
   - FLOOR: one plane at (lowest path y - 2500), sized to the path bounding box + 40000 margin, centred on the
     bounding box. Canvas texture (dark marble, brass grid and a gear ring), repeating, matte, fog-receiving.
   Everything is computed from ctx.path on every apply. One mesh, no per-frame work, userData.arena = 1.
   Classic script, Three.js r160 global THREE. Procedural only. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'chrono') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    /* d1 is the base theme's dispose (or undefined); the arena runs after it so it always sees the base's ctx state */
    try { d2 = build(ctx); } catch (e) { console.error('chrono arena', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var TAU = Math.PI * 2, MARGIN = 40000, FLOOR_DROP = 2500, TILE = 2000;

  function floorTexture(T) {
    var S = 256, cv = document.createElement('canvas'), g;
    cv.width = cv.height = S;
    g = cv.getContext('2d');
    g.fillStyle = '#2a2118'; g.fillRect(0, 0, S, S);
    /* soft marble mottling */
    for (var k = 0; k < 14; k++) {
      g.strokeStyle = k % 2 ? 'rgba(120,100,80,0.18)' : 'rgba(200,190,170,0.10)';
      g.lineWidth = 2 + (k % 3);
      g.beginPath();
      g.moveTo((k * 53) % S, 0);
      g.bezierCurveTo((k * 91) % S, S * 0.3, (k * 17) % S, S * 0.6, (k * 37) % S, S);
      g.stroke();
    }
    /* brass tile joints (on the edge so repeats line up) */
    g.fillStyle = '#8a6a2e';
    g.fillRect(0, 0, S, 3); g.fillRect(0, 0, 3, S);
    /* gear ring in the middle of each tile */
    g.strokeStyle = '#b8893f'; g.lineWidth = 4;
    g.beginPath(); g.arc(S / 2, S / 2, 70, 0, TAU); g.stroke();
    g.lineWidth = 2;
    g.beginPath(); g.arc(S / 2, S / 2, 52, 0, TAU); g.stroke();
    var tex = new T.CanvasTexture(cv);
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.colorSpace = T.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }

  function build(ctx) {
    var T = ctx.THREE || window.THREE, P = ctx.path || [];
    if (!T || !P.length || typeof ctx.add !== 'function') return null;
    var minX = Infinity, maxX = -Infinity, minY = Infinity, minZ = Infinity, maxZ = -Infinity, j, p;
    for (j = 0; j < P.length; j++) {
      p = P[j] && P[j].p; if (!p) continue;
      if (p[0] < minX) minX = p[0]; if (p[0] > maxX) maxX = p[0];
      if (p[1] < minY) minY = p[1];
      if (p[2] < minZ) minZ = p[2]; if (p[2] > maxZ) maxZ = p[2];
    }
    if (!isFinite(minX) || !isFinite(minY)) return null;

    var W = (maxX - minX) + MARGIN, D = (maxZ - minZ) + MARGIN;
    var cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2, floorY = minY - FLOOR_DROP;

    var tex = floorTexture(T);
    tex.repeat.set(W / TILE, D / TILE);
    var mat = new T.MeshStandardMaterial({ map: tex, color: 0xffffff, roughness: 0.8, metalness: 0.25 });
    var geo = new T.PlaneGeometry(W, D);
    var floor = new T.Mesh(geo, mat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(cx, floorY, cz);
    floor.frustumCulled = false;
    floor.receiveShadow = false;
    floor.userData.arena = 1;
    ctx.add(floor);

    return function () {
      try { if (floor.parent) floor.parent.remove(floor); } catch (e) {}
      try { geo.dispose(); } catch (e) {}
      try { mat.dispose(); } catch (e) {}
      try { tex.dispose(); } catch (e) {}
    };
  }
})();
