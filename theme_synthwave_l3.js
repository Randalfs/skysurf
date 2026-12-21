/* SYNTHWAVE SKYLINE - detail layer 3: a dense far neon city skyline. Wraps the base 'synthwave' theme
   (theme_synthwave.js) and adds up to 420 instanced dark towers with magenta/cyan lit windows, glowing roof lines,
   antenna spires with cyan tip lights and a few stepped hero towers.
   Zone: every building footprint sits 20500-25500 units sideways from the course (nearest path point, XZ distance),
   in front of the arena's horizon ridge (theme_synthwave_arena.js, ridge radius = half bbox diagonal + 22000).
   Inside-the-ridge rule: each footprint stays at least 1500 units inside that ridge radius around the bbox centre.
   Height cap: every building base sits on FLOOR_Y (lowest path y - 2500, the arena floor) and its highest point,
   including spire and tip light, is capped 700 units under the lowest course point within reach, so nothing enters
   the flight space or sits between the camera and the track.
   No per-frame work, no shadows, no texture downloads (small canvas windows only), fog-free dark materials so the
   far layer does not vanish in the linear fog. Draw calls: 7 InstancedMesh in one group (3 body buckets, magenta
   roof bands, cyan setback bands, spires, tip lights), budget 40, cap 10. Everything created here is disposed on
   teardown. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'synthwave') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('synthwave l3', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var NEAR = 20500, FAR = 25500, RIDGE_CLEAR = 22000, RIDGE_INSET = 1500;
  var CAP_BELOW = 700, FLOOR_DROP = 2500, MAX_H = 9000, MAX_COUNT = 420;
  var SPACING = 750, HERO_EVERY = 14, SEED = 5303;

  function prng(seed) {
    var s = seed >>> 0;
    return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  }

  /* small canvas window texture: dark facade, magenta/cyan lit cells, optional yellow cells */
  function makeWindowTex(T, seed, mixYellow) {
    try {
      var c = document.createElement('canvas'); c.width = 64; c.height = 128;
      var g = c.getContext('2d'); if (!g) return null;
      var r = prng(seed), y, x, a, col;
      g.fillStyle = '#12042a'; g.fillRect(0, 0, 64, 128);
      for (y = 6; y < 124; y += 12) {
        for (x = 4; x < 60; x += 9) {
          if (r() < 0.4) {
            a = (0.5 + r() * 0.5).toFixed(2);
            if (mixYellow && r() < 0.08) col = '#ffe84a';
            else if (r() < 0.5) col = 'rgba(255,47,176,' + a + ')';
            else col = 'rgba(32,240,255,' + a + ')';
          } else {
            col = 'rgba(40,10,70,0.6)';
          }
          g.fillStyle = col;
          g.fillRect(x, y, 5, 7);
        }
      }
      var tex = new T.CanvasTexture(c);
      tex.colorSpace = T.SRGBColorSpace;
      return tex;
    } catch (e) { return null; }
  }

  function build(ctx) {
    var T = ctx.THREE || window.THREE, PATH = ctx.path, PL = PATH ? PATH.length : 0;
    if (!T || !PATH || PL < 8 || !ctx.add) return null;

    /* shared numbers from one pass over the course */
    var minX = 1e30, maxX = -1e30, minY = 1e30, maxY = -1e30, minZ = 1e30, maxZ = -1e30, q, p;
    for (q = 0; q < PL; q++) {
      p = PATH[q].p;
      if (p[0] < minX) minX = p[0]; if (p[0] > maxX) maxX = p[0];
      if (p[1] < minY) minY = p[1]; if (p[1] > maxY) maxY = p[1];
      if (p[2] < minZ) minZ = p[2]; if (p[2] > maxZ) maxZ = p[2];
    }
    var cx = (minX + maxX) / 2, cz = (minZ + maxZ) / 2;
    var halfDiag = Math.sqrt((maxX - minX) * (maxX - minX) + (maxZ - minZ) * (maxZ - minZ)) / 2;
    var FLOOR_Y = minY - FLOOR_DROP;
    var RR = halfDiag + RIDGE_CLEAR;

    var rnd = prng(SEED);
    var eu = new T.Euler(), qu = new T.Quaternion(), sc = new T.Vector3(), ps = new T.Vector3();
    var group = new T.Group();
    var geos = [], mats = [], texs = [], ims = [];
    var bodyMats = [], buckets = [[], [], []], roofs = [], setbacks = [], spires = [], tips = [];
    var accepted = [], heroCount = 0, k;

    /* nearest path point in XZ */
    function scan(x, z) {
      var best = 1e18, bi = 0, dx, dz, d;
      for (var j = 0; j < PL; j++) {
        dx = x - PATH[j].p[0]; dz = z - PATH[j].p[2]; d = dx * dx + dz * dz;
        if (d < best) { best = d; bi = j; }
      }
      return { d: Math.sqrt(best), i: bi };
    }
    /* lowest course point within reach (XZ), minus the clearance */
    function capY(x, z, reach) {
      var lim = reach * reach, m = 1e18, dx, dz;
      for (var j = 0; j < PL; j++) {
        dx = x - PATH[j].p[0]; dz = z - PATH[j].p[2];
        if (dx * dx + dz * dz < lim && PATH[j].p[1] < m) m = PATH[j].p[1];
      }
      return m - CAP_BELOW;
    }
    /* one instance matrix, copied into the list (build time only) */
    function push(list, x, y, z, sx, sy, sz, yaw) {
      eu.set(0, yaw, 0);
      qu.setFromEuler(eu);
      ps.set(x, y, z);
      sc.set(sx, sy, sz);
      list.push(new T.Matrix4().compose(ps, qu, sc));
    }

    /* materials */
    var magentaMat = new T.MeshBasicMaterial({ color: new T.Color(2.6, 0.4, 1.9), toneMapped: false, fog: false });
    var cyanMat = new T.MeshBasicMaterial({ color: new T.Color(0.3, 2.2, 2.6), toneMapped: false, fog: false });
    var spireMat = new T.MeshBasicMaterial({ color: 0x1b0738, fog: false });
    mats.push(magentaMat, cyanMat, spireMat);
    for (k = 0; k < 3; k++) {
      var tex = makeWindowTex(T, 7001 + k, k === 2);
      if (tex) texs.push(tex);
      var bm = new T.MeshBasicMaterial({ map: tex, fog: false });
      bodyMats.push(bm); mats.push(bm);
    }

    /* placement: walk the course every 5 points, both sides, two rows */
    var MAX_STEP = 5;
    for (var pi = 0; pi < PL && accepted.length < MAX_COUNT; pi += MAX_STEP) {
      for (var sd = -1; sd <= 1; sd += 2) {
        for (var row = 0; row < 2 && accepted.length < MAX_COUNT; row++) {
          var lat = (row === 0 ? 21300 : 23700) + rnd() * 900;
          var w = 500 + rnd() * 500, dp = 500 + rnd() * 500;
          var P0 = PATH[pi].p, R0 = PATH[pi].r;
          var rl = Math.sqrt(R0[0] * R0[0] + R0[2] * R0[2]) || 1;
          var x = P0[0] + R0[0] / rl * sd * lat;
          var z = P0[2] + R0[2] / rl * sd * lat;
          var R = 0.75 * Math.max(w, dp);

          /* zone rule */
          var sn = scan(x, z);
          if (sn.d - R < NEAR || sn.d + R > FAR) continue;
          var rc = Math.sqrt((x - cx) * (x - cx) + (z - cz) * (z - cz));
          if (rc + R > RR - RIDGE_INSET) continue;
          var avail = capY(x, z, sn.d + R + 6000) - FLOOR_Y;
          if (avail < 1200) continue;
          var tooClose = false, a;
          for (a = 0; a < accepted.length; a++) {
            var ddx = x - accepted[a].x, ddz = z - accepted[a].z;
            if (ddx * ddx + ddz * ddz < SPACING * SPACING) { tooClose = true; break; }
          }
          if (tooClose) continue;

          /* building decisions */
          var spire = rnd() < 0.25;
          var hero = false;
          if (row === 1 && !spire) {
            heroCount++;
            hero = (heroCount % HERO_EVERY === 0);
          }
          var bucket = Math.floor(rnd() * 3);
          var yaw = Math.atan2(R0[0], R0[2]) + (rnd() - 0.5) * 0.5;
          var h = Math.min(MAX_H, avail * (0.35 + 0.65 * rnd()));
          var sh = 0;
          if (spire) {
            h = Math.min(h, avail - 1100);
            sh = 500 + rnd() * 500;
          }
          accepted.push({ x: x, z: z });

          if (hero) {
            /* stepped hero tower: three tiers in the body bucket, cyan band on each tier top */
            var ht = Math.min(MAX_H, avail * 0.95);
            var tiers = [
              { tw: w, td: dp, th: 0.55, cy: 0.275 },
              { tw: 0.7 * w, td: 0.7 * dp, th: 0.3, cy: 0.70 },
              { tw: 0.4 * w, td: 0.4 * dp, th: 0.15, cy: 0.925 }
            ];
            for (a = 0; a < tiers.length; a++) {
              var t = tiers[a];
              push(buckets[bucket], x, FLOOR_Y + t.cy * ht, z, t.tw, t.th * ht, t.td, yaw);
              var topY = FLOOR_Y + (t.cy + t.th / 2) * ht;
              push(setbacks, x, topY - 30, z, t.tw + 20, 60, t.td + 20, yaw);
            }
          } else {
            /* body, magenta roof line, optional spire and tip light */
            push(buckets[bucket], x, FLOOR_Y + h / 2, z, w, h, dp, yaw);
            push(roofs, x, FLOOR_Y + h - 30, z, w + 20, 60, dp + 20, yaw);
            if (spire) {
              push(spires, x, FLOOR_Y + h + sh / 2, z, 40, sh, 40, 0);
              push(tips, x, FLOOR_Y + h + sh + 50, z, 50, 50, 50, 0);
            }
          }
        }
      }
    }

    /* InstancedMesh per bucket, exact counts, all added to one group */
    var boxGeo = new T.BoxGeometry(1, 1, 1);
    var octGeo = new T.OctahedronGeometry(1);
    geos.push(boxGeo, octGeo);

    function mk(geo, list, mat) {
      if (!list.length) return null;
      var im = new T.InstancedMesh(geo, mat, list.length);
      for (var n = 0; n < list.length; n++) im.setMatrixAt(n, list[n]);
      im.instanceMatrix.needsUpdate = true;
      im.frustumCulled = false;
      im.castShadow = false;
      im.receiveShadow = false;
      im.matrixAutoUpdate = false;
      group.add(im);
      ims.push(im);
      return im;
    }
    for (k = 0; k < 3; k++) mk(boxGeo, buckets[k], bodyMats[k]);
    mk(boxGeo, roofs, magentaMat);
    mk(boxGeo, setbacks, cyanMat);
    mk(boxGeo, spires, spireMat);
    mk(octGeo, tips, cyanMat);

    ctx.add(group);

    return function () {
      try { if (group.parent) group.parent.remove(group); } catch (e) {}
      for (var n = 0; n < ims.length; n++) { try { ims[n].dispose(); } catch (e) {} }
      for (n = 0; n < geos.length; n++) { try { geos[n].dispose(); } catch (e) {} }
      for (n = 0; n < mats.length; n++) { try { mats[n].dispose(); } catch (e) {} }
      for (n = 0; n < texs.length; n++) { try { texs[n].dispose(); } catch (e) {} }
      ims.length = 0; geos.length = 0; mats.length = 0; texs.length = 0; bodyMats.length = 0;
      buckets[0].length = 0; buckets[1].length = 0; buckets[2].length = 0;
      roofs.length = 0; setbacks.length = 0; spires.length = 0; tips.length = 0; accepted.length = 0;
    };
  }
})();
