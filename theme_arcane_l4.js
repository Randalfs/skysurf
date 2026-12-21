/* ARCANE - sky layer 4: shattered moons and sky sigils.
   Wraps the base 'arcane' theme (theme_arcane.js) and adds ten far-off sky bodies that give the base sky parallax:
   five fractured obsidian moons with tilted glowing halo rings and a debris belt, alternating with five giant glowing
   rune sigils (three concentric rings facing the course, twelve radial ticks and an inscribed triangle).
   Zone (hard rule): every body has total radius <= 2200 (rings and debris included). Its centre sits 12000..15000
   horizontally from every course point (so every part clears every course point by >= 9800 sideways) and its centre y
   is maxY + 5500..9000 (so its lowest part is >= maxY + 3300, above every course point and the layers below).
   Bodies are >= 6000 apart. All materials use fog: false so they stay readable inside the 22000 fog end.
   Draw calls: 5 moons + 10 halo tori + 1 debris InstancedMesh + 15 sigil rings + 2 tick InstancedMeshes = 33 (cap 40).
   No lights, textures, shadows or external assets. Geometry, materials and instanced meshes are disposed on teardown.
   Only one per-frame callback: halo spin and sigil ring turn, no allocations, no position changes. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'arcane') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('arcane l4', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var PI = Math.PI, TAU = PI * 2;
  var COUNT = 10, MIN_SCAN = 12000, MAX_SCAN = 15000, MAX_R = 2150, SPACING2 = 6000 * 6000;
  var DEBRIS_PER_MOON = 40, FRAGS_PER_MOON = 8;

  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  function build(ctx) {
    var T = ctx.THREE || window.THREE;
    if (!T || !ctx.path || ctx.path.length < 8 || !ctx.add) return null;
    var PATH = ctx.path, PL = PATH.length, r = prng(4404), i, k, j;

    var minY = 1e18, maxY = -1e18;
    for (i = 0; i < PL; i++) {
      if (PATH[i].p[1] < minY) minY = PATH[i].p[1];
      if (PATH[i].p[1] > maxY) maxY = PATH[i].p[1];
    }

    /* index of the course point nearest to (x, z) in the horizontal plane */
    function nearest(x, z) {
      var best = 1e30, bi = 0, dx, dz, d, q;
      for (q = 0; q < PL; q++) {
        dx = PATH[q].p[0] - x; dz = PATH[q].p[2] - z; d = dx * dx + dz * dz;
        if (d < best) { best = d; bi = q; }
      }
      return bi;
    }
    /* minimum horizontal distance from (x, z) to any course point */
    function scan(x, z) {
      var n = nearest(x, z), dx = PATH[n].p[0] - x, dz = PATH[n].p[2] - z;
      return Math.sqrt(dx * dx + dz * dz);
    }
    function spaced(list, x, y, z) {
      var b, dx, dy, dz;
      for (j = 0; j < list.length; j++) {
        b = list[j]; dx = b.x - x; dy = b.y - y; dz = b.z - z;
        if (dx * dx + dy * dy + dz * dz < SPACING2) return false;
      }
      return true;
    }

    /* ---------- placement: ten slots, even = moon, odd = sigil ---------- */
    var bodies = [];
    for (k = 0; k < COUNT; k++) {
      var cy = maxY + 5500 + r() * 3500;
      var idx0 = Math.min(PL - 1, Math.floor((k + 0.5) / COUNT * PL));
      var side = (k % 2) ? 1 : -1;
      var step = Math.max(1, Math.floor(PL / COUNT / 4));
      var found = null, att, sg, li;
      for (att = 0; att < 8 && !found; att++) {
        var idx = (idx0 + att * step) % PL;
        var rx = PATH[idx].r[0], rz = PATH[idx].r[2], rl = Math.sqrt(rx * rx + rz * rz);
        if (rl < 1e-6) continue;
        rx /= rl; rz /= rl;
        for (sg = 0; sg < 2 && !found; sg++) {
          var sd = sg === 0 ? side : -side;
          for (li = 0; li < 3 && !found; li++) {
            var lat = 12600 + li * 800;
            var cx = PATH[idx].p[0] + rx * sd * lat, cz = PATH[idx].p[2] + rz * sd * lat;
            var sc = scan(cx, cz);
            if (sc < MIN_SCAN || sc > MAX_SCAN) continue;
            if (!spaced(bodies, cx, cy, cz)) continue;
            found = { x: cx, y: cy, z: cz, kind: (k % 2) ? 'sigil' : 'moon' };
          }
        }
      }
      if (found) bodies.push(found);
    }

    /* ---------- resources (all disposed on teardown) ---------- */
    var geos = [], mats = [], ims = [], dead = false;
    function G(g) { geos.push(g); return g; }
    function M(m) { mats.push(m); return m; }
    function flag(o) { o.castShadow = false; o.receiveShadow = false; o.frustumCulled = false; o.userData.arena = 1; return o; }

    /* fractured moon: icosahedron with +/-18% radial lumps, shared vertices move together */
    function lumpyIco() {
      var g = new T.IcosahedronGeometry(1, 2), pa = g.attributes.position, rnd = prng(5151), map = {}, v, key, f, x, y, z;
      for (v = 0; v < pa.count; v++) {
        x = pa.getX(v); y = pa.getY(v); z = pa.getZ(v);
        key = Math.round(x * 1000) + '_' + Math.round(y * 1000) + '_' + Math.round(z * 1000);
        if (map[key] === undefined) map[key] = 1 + (rnd() - 0.5) * 0.36;
        f = map[key];
        pa.setXYZ(v, x * f, y * f, z * f);
      }
      g.computeVertexNormals();
      return g;
    }

    var moonG = G(lumpyIco());
    var haloG = G(new T.TorusGeometry(1, 0.012, 6, 72));
    var debrisG = G(new T.OctahedronGeometry(1, 0));
    var sigilG = G(new T.RingGeometry(0.95, 1, 72));
    var tickG = G(new T.PlaneGeometry(1, 1));

    var moonM = M(new T.MeshStandardMaterial({ color: 0x3b2a66, emissive: 0x3a1680, emissiveIntensity: 0.9, roughness: 0.5, metalness: 0.2, flatShading: true, fog: false }));
    var haloV = M(new T.MeshBasicMaterial({ color: new T.Color(1.1, 0.45, 2.0), fog: false, toneMapped: false }));
    var haloC = M(new T.MeshBasicMaterial({ color: new T.Color(0.45, 1.6, 2.0), fog: false, toneMapped: false }));
    var sigV = M(new T.MeshBasicMaterial({ color: new T.Color(0.8, 0.35, 1.5), transparent: true, opacity: 0.7, blending: T.AdditiveBlending, depthWrite: false, fog: false, side: T.DoubleSide }));
    var sigC = M(new T.MeshBasicMaterial({ color: new T.Color(0.3, 1.1, 1.4), transparent: true, opacity: 0.7, blending: T.AdditiveBlending, depthWrite: false, fog: false, side: T.DoubleSide }));

    var root = new T.Group();
    root.name = 'arcane_l4';

    var moons = [], sigils = [];
    for (i = 0; i < bodies.length; i++) (bodies[i].kind === 'moon' ? moons : sigils).push(bodies[i]);

    /* one InstancedMesh for every moon's debris and fragments, matrices baked in world space */
    var debrisCount = moons.length * (DEBRIS_PER_MOON + FRAGS_PER_MOON);
    var debris = debrisCount ? flag(new T.InstancedMesh(debrisG, moonM, debrisCount)) : null;
    var di = 0;
    var halos = [], phases = [], sigRings = [];
    var q, v3, s3, mtx;

    function placeDebris(halo, a, rr, s, Rm) {
      var lp = new T.Vector3(Math.cos(a) * rr, Math.sin(a) * rr, (r() - 0.5) * 0.04 * Rm);
      v3 = lp.applyMatrix4(halo.matrix);
      q = new T.Quaternion().setFromEuler(new T.Euler(r() * TAU, r() * TAU, r() * TAU));
      s3 = new T.Vector3(s, s, s);
      mtx = new T.Matrix4().compose(v3, q, s3);
      debris.setMatrixAt(di++, mtx);
    }

    for (i = 0; i < moons.length; i++) {
      var b = moons[i];
      var Rm = 700 + r() * 400;
      var phase = r() * TAU;
      var halo = new T.Group();
      halo.position.set(b.x, b.y, b.z);
      halo.rotation.set(0.3 + r() * 0.9, phase, r() * 0.6);
      halo.updateMatrix();
      root.add(halo);
      var t1 = flag(new T.Mesh(haloG, haloV)); t1.scale.setScalar(1.55 * Rm); halo.add(t1);
      var t2 = flag(new T.Mesh(haloG, haloC)); t2.scale.setScalar(1.85 * Rm); halo.add(t2);
      halos.push(halo); phases.push(phase);

      var moon = flag(new T.Mesh(moonG, moonM));
      moon.position.set(b.x, b.y, b.z);
      moon.scale.setScalar(Rm);
      moon.rotation.set(r() * TAU, r() * TAU, r() * TAU);
      root.add(moon);

      var j2, a, rr, s;
      for (j2 = 0; j2 < DEBRIS_PER_MOON; j2++) {
        a = r() * TAU;
        s = 25 + r() * 55;
        rr = Math.min((1.6 + r() * 0.35) * Rm, MAX_R - s);
        placeDebris(halo, a, rr, s, Rm);
      }
      for (j2 = 0; j2 < FRAGS_PER_MOON; j2++) {
        a = (r() < 0.5 ? 0 : PI) + (r() - 0.5) * 0.9;
        s = 90 + r() * 130;
        rr = Math.min((1.2 + r() * 0.7) * Rm, MAX_R - s);
        placeDebris(halo, a, rr, s, Rm);
      }
    }
    if (debris) { debris.instanceMatrix.needsUpdate = true; root.add(debris); ims.push(debris); }

    /* sigils: three rings each, plus shared tick and bar instanced meshes */
    var tickCount = sigils.length * 12, barCount = sigils.length * 3;
    var ticksC = tickCount ? flag(new T.InstancedMesh(tickG, sigC, tickCount)) : null;
    var barsV = barCount ? flag(new T.InstancedMesh(tickG, sigV, barCount)) : null;
    var ti = 0, bi2 = 0;
    for (i = 0; i < sigils.length; i++) {
      var sb = sigils[i];
      var n = nearest(sb.x, sb.z);
      var group = new T.Group();
      group.position.set(sb.x, sb.y, sb.z);
      group.lookAt(PATH[n].p[0], sb.y - 4000, PATH[n].p[2]);
      group.updateMatrix();
      root.add(group);

      var radii = [2100, 1500, 800], rmats = [sigV, sigC, sigV];
      var sign = (i % 2) ? 1 : -1, ring, kk;
      for (kk = 0; kk < 3; kk++) {
        ring = flag(new T.Mesh(sigilG, rmats[kk]));
        ring.scale.setScalar(radii[kk]);
        ring.renderOrder = 1;
        group.add(ring);
        sigRings.push({ m: ring, s: sign });
      }

      var zAxis = new T.Vector3(0, 0, 1), lq, lm, wm, ang, px, py;
      for (kk = 0; kk < 12; kk++) {
        ang = kk / 12 * TAU;
        px = Math.cos(ang) * 1800; py = Math.sin(ang) * 1800;
        lq = new T.Quaternion().setFromAxisAngle(zAxis, ang - PI / 2);
        lm = new T.Matrix4().compose(new T.Vector3(px, py, 0), lq, new T.Vector3(60, 420, 1));
        wm = new T.Matrix4().multiplyMatrices(group.matrix, lm);
        ticksC.setMatrixAt(ti++, wm);
      }
      var vx = [], vy = [], e;
      for (kk = 0; kk < 3; kk++) {
        ang = PI / 2 + kk * TAU / 3;
        vx.push(Math.cos(ang) * 800); vy.push(Math.sin(ang) * 800);
      }
      for (e = 0; e < 3; e++) {
        var f = (e + 1) % 3;
        var mx = (vx[e] + vx[f]) / 2, my = (vy[e] + vy[f]) / 2;
        var dirA = Math.atan2(vy[f] - vy[e], vx[f] - vx[e]);
        lq = new T.Quaternion().setFromAxisAngle(zAxis, dirA - PI / 2);
        lm = new T.Matrix4().compose(new T.Vector3(mx, my, 0), lq, new T.Vector3(60, 1380, 1));
        wm = new T.Matrix4().multiplyMatrices(group.matrix, lm);
        barsV.setMatrixAt(bi2++, wm);
      }
    }
    if (ticksC) { ticksC.instanceMatrix.needsUpdate = true; root.add(ticksC); ims.push(ticksC); }
    if (barsV) { barsV.instanceMatrix.needsUpdate = true; root.add(barsV); ims.push(barsV); }

    ctx.add(root);

    /* one callback: slow halo spin and sigil ring turn, no allocations, no position changes */
    ctx.addAnimated(function (t) {
      if (dead) return;
      var n2;
      for (n2 = 0; n2 < halos.length; n2++) halos[n2].rotation.y = t * 0.03 * (n2 % 2 ? 1 : -1) + phases[n2];
      for (n2 = 0; n2 < sigRings.length; n2++) sigRings[n2].m.rotation.z = t * 0.02 * sigRings[n2].s;
    });

    return function () {
      if (dead) return;
      dead = true;
      if (root.parent) root.parent.remove(root);
      var x;
      for (x = 0; x < ims.length; x++) { try { ims[x].dispose(); } catch (e) {} }
      for (x = 0; x < geos.length; x++) { try { geos[x].dispose(); } catch (e) {} }
      for (x = 0; x < mats.length; x++) { try { mats[x].dispose(); } catch (e) {} }
      ims.length = 0; geos.length = 0; mats.length = 0;
      halos.length = 0; phases.length = 0; sigRings.length = 0; bodies.length = 0;
    };
  }
})();
