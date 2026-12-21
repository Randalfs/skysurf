/* ANDES (Apu Spirit Ruins) - detail layer 4: the sky band beside the course, golden-hour Andean cloud forest.
   Wraps the base 'andes' theme (theme_andes.js) and runs after it, same wrapper as theme_woodland_l1.js.
   Fills the empty sky to the sides of the course with:
     - CLOUD BANKS: 4 to 6 golden, translucent cloud puffs (same look as the base theme's clouds),
     - ISLETS: small floating moss islets shaped like the base theme's sky islands, each with a stone ruin
       (three pillars, a lintel and a low wall), spirit lights, a thin waterfall and moss tufts,
     - CONDOR FLOCKS: five flat birds circling a centre high in the sky.
   ZONE RULES (players complained that scenery blocked the track, so these are hard limits):
     - every feature is a cluster with a centre 9300..10200 units sideways from the nearest course point
       (horizontal distance, measured against ALL path points), and every piece of it stays within 900 units
       of that centre, so nothing comes closer than 8400 to the course;
     - every piece's lowest point is at least 1800 above the local course height (path[nearest].p[1]) and its
       highest point is at most 4600 above it; any cluster that fails these checks is rolled back and dropped;
     - clusters keep at least 1900 units between their centres; nothing is ever placed above or near the track.
   Engine notes: only THREE.InstancedMesh is used (TrackClear.sweep hides or sinks plain meshes), seven instanced
   draw calls in total, no shadows, no textures or external assets, no per-frame allocations (the condor birds
   reuse one scratch Object3D). Randomness comes only from prng(0xD44). Every InstancedMesh, geometry and material
   created here is disposed on teardown. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'andes') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('andes l4', e); }
    return function () { try { if (typeof d1 === 'function') d1(); } catch (e) {} try { if (typeof d2 === 'function') d2(); } catch (e) {} };
  };

  var PI = Math.PI, TAU = 2 * Math.PI;
  var LAT_MIN = 9300, LAT_SPAN = 900, LAT_MAX = 10200, REACH = 900, GAP = 1900, ALT_MIN = 1800, ALT_MAX = 4600;
  var STONE = [0x6c7266, 0x5f6657, 0x787c6e, 0x686b60];
  var MOSS = [0x2f7424, 0x52a032, 0x34572a];
  var KEYS = ['puff', 'islet', 'ruin', 'light', 'fall', 'tuft', 'bird'];

  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  /* widen a cluster's bounds: lo/hi are absolute altitudes, (ox, oz) the piece offset from the cluster centre,
     e the piece's horizontal extent from its own origin */
  function bound(B, lo, hi, ox, oz, e) {
    if (lo < B.lo) B.lo = lo;
    if (hi > B.hi) B.hi = hi;
    var r = Math.sqrt(ox * ox + oz * oz) + e;
    if (r > B.reach) B.reach = r;
  }

  function build(ctx) {
    if (!ctx.path || ctx.path.length < 8) return null;
    var T = ctx.THREE || window.THREE, path = ctx.path, PL = path.length, R = prng(0xD44);
    var group = new T.Group(); ctx.add(group);
    var geos = [], mats = [], meshes = [], alive = true, nb = 0, isl = 0, c = 0, centres = [];
    var dum = new T.Object3D(), tmpC = new T.Color();
    var GOLD = new T.Color(2.0, 1.5, 0.3), TEAL = new T.Color(0.3, 1.8, 1.5);
    var S = { puff: [], islet: [], ruin: [], light: [], fall: [], tuft: [], bird: [] };
    var i, j, k;

    /* ---- shared geometry and materials ---- */
    /* islet rock: same reshaping as islGeo in theme_andes.js (flattened top, heavy stone underside) */
    var islGeo = new T.IcosahedronGeometry(1, 2), ip = islGeo.attributes.position, icol = [], ic = new T.Color();
    var gMinY = 1e9, gMaxY = -1e9, gR = 0, gk, gy, gq, hx;
    for (gk = 0; gk < ip.count; gk++) {
      gy = ip.getY(gk); gq = 1 + (R() - .5) * .4;
      ip.setXYZ(gk, ip.getX(gk) * gq, gy > 0 ? gy * .3 : gy * 1.6 * (0.55 + R() * .6), ip.getZ(gk) * gq);
      if (gy > 0) ic.setRGB(.12 + R() * .08, .3 + R() * .14, .08 + R() * .04); else ic.setRGB(.2 + R() * .08, .15 + R() * .05, .1);
      icol.push(ic.r, ic.g, ic.b);
    }
    for (gk = 0; gk < ip.count; gk++) {
      gy = ip.getY(gk); hx = Math.sqrt(ip.getX(gk) * ip.getX(gk) + ip.getZ(gk) * ip.getZ(gk));
      if (gy < gMinY) gMinY = gy;
      if (gy > gMaxY) gMaxY = gy;
      if (hx > gR) gR = hx;
    }
    islGeo.setAttribute('color', new T.Float32BufferAttribute(icol, 3));
    islGeo.computeVertexNormals();
    var islMat = new T.MeshLambertMaterial({ vertexColors: true, flatShading: true });

    var cloudGeo = new T.IcosahedronGeometry(1, 1);
    var cloudMat = new T.MeshBasicMaterial({ color: new T.Color(1.0, 0.98, 0.85), transparent: true, opacity: 0.34, depthWrite: false, fog: false });

    var ruinGeo = new T.BoxGeometry(1, 1, 1); ruinGeo.translate(0, 0.5, 0);
    var ruinMat = new T.MeshLambertMaterial({ color: 0xffffff, flatShading: true });

    var lightGeo = new T.IcosahedronGeometry(1, 0);
    var lightMat = new T.MeshBasicMaterial({ color: 0xffffff, fog: false });

    var fallGeo = new T.BoxGeometry(1, 1, 1); fallGeo.translate(0, -0.5, 0);
    var fallMat = new T.MeshBasicMaterial({ color: new T.Color(0.80, 0.95, 0.92), transparent: true, opacity: 0.55, depthWrite: false });

    var tuftGeo = new T.ConeGeometry(1, 1, 5); tuftGeo.translate(0, 0.5, 0);
    var tuftMat = new T.MeshLambertMaterial({ color: 0xffffff, flatShading: true });

    /* one flat condor seen from above, about 2 units wide, body toward -z */
    var birdGeo = new T.BufferGeometry();
    birdGeo.setAttribute('position', new T.Float32BufferAttribute([
      0, 0, 0.25, -1, 0.12, -0.1, 0, 0, -0.3,
      0, 0, 0.25, 0, 0, -0.3, 1, 0.12, -0.1,
      -0.12, 0, -0.3, 0.12, 0, -0.3, 0, 0, -0.75
    ], 3));
    birdGeo.computeVertexNormals();
    var birdMat = new T.MeshBasicMaterial({ color: 0x1c1a16, side: T.DoubleSide });

    geos.push(islGeo, cloudGeo, ruinGeo, lightGeo, fallGeo, tuftGeo, birdGeo);
    mats.push(islMat, cloudMat, ruinMat, lightMat, fallMat, tuftMat, birdMat);

    /* ---- helpers ---- */
    /* nearest path point to (x, z), horizontal distance only */
    function scan(x, z) {
      var best = Infinity, bi = 0, p, dx, dz, d2, n;
      for (n = 0; n < PL; n++) {
        p = path[n].p; if (!p) continue;
        dx = p[0] - x; dz = p[2] - z; d2 = dx * dx + dz * dz;
        if (d2 < best) { best = d2; bi = n; }
      }
      return { d: Math.sqrt(best), i: bi };
    }
    function snap() { var o = {}, n; for (n = 0; n < KEYS.length; n++) o[KEYS[n]] = S[KEYS[n]].length; return o; }
    function rollback(o) { var n; for (n = 0; n < KEYS.length; n++) S[KEYS[n]].length = o[KEYS[n]]; }

    /* ---- cluster generators: push pieces into S and widen B; the caller rolls back failures ---- */
    function genCloud(cx, cz, ly, B) {
      var n, a, s, rr, ox, oz, y, base = ly + 2100 + R() * 2000, cnt = 4 + Math.floor(R() * 3);
      for (n = 0; n < cnt; n++) {
        s = 300 + R() * 260;
        a = R() * TAU; rr = Math.sqrt(R()) * (REACH - s);
        ox = Math.cos(a) * rr; oz = Math.sin(a) * rr;
        y = base + (R() * 2 - 1) * 120;
        S.puff.push({ x: cx + ox, y: y, z: cz + oz, sx: s, sy: s * .24, sz: s * .8, ry: R() * TAU });
        bound(B, y - s * .12, y + s * .12, ox, oz, s);
      }
    }

    function genIslet(cx, cz, ly, B) {
      var cy = ly + 2400 + R() * 1200, n, a, off, sy, sx, sz, d, h, r0, ox, oz, px, pz, y, lightY, rTop = cy + 60;
      var hL, hR, hM, sats = [], side = isl % 2;
      /* main islet */
      S.islet.push({ x: cx, y: cy, z: cz, sx: 380, sy: 300, sz: 380, ry: R() * TAU });
      bound(B, cy + gMinY * 300, cy + gMaxY * 300, 0, 0, gR * 380);
      /* two satellite islets */
      for (n = 0; n < 2; n++) {
        a = R() * TAU; off = 520 + R() * 130; sy = cy - 150 + R() * 350;
        ox = Math.cos(a) * off; oz = Math.sin(a) * off;
        sx = cx + ox; sz = cz + oz;
        S.islet.push({ x: sx, y: sy, z: sz, sx: 150, sy: 130, sz: 150, ry: R() * TAU });
        bound(B, sy + gMinY * 130, sy + gMaxY * 130, ox, oz, gR * 150);
        sats.push({ x: sx, y: sy, z: sz, ox: ox, oz: oz });
      }
      /* stone ruin on the main islet: three pillars, a lintel on the two outer ones, a low wall */
      hL = 120 + R() * 100; hR = 120 + R() * 100; hM = 120 + R() * 100;
      S.ruin.push({ x: cx - 110, y: rTop, z: cz, sx: 40, sy: hL, sz: 40, c: Math.floor(R() * 4) });
      S.ruin.push({ x: cx + 110, y: rTop, z: cz, sx: 40, sy: hR, sz: 40, c: Math.floor(R() * 4) });
      S.ruin.push({ x: cx, y: rTop, z: cz - 90, sx: 40, sy: hM, sz: 40, c: Math.floor(R() * 4) });
      if (hL >= 180 && hR >= 180) S.ruin.push({ x: cx, y: rTop + Math.min(hL, hR), z: cz, sx: 280, sy: 34, sz: 50, c: Math.floor(R() * 4) });
      S.ruin.push({ x: cx, y: rTop, z: cz + 120, sx: 200, sy: 60, sz: 40, c: Math.floor(R() * 4) });
      bound(B, rTop, rTop + Math.max(hL, hR, hM) + 40, 0, 0, 200);
      /* spirit light 60 above the tallest ruin piece, gold on even islets and teal on odd ones */
      lightY = rTop + Math.max(hL, hR, hM) + 60;
      S.light.push({ x: cx, y: lightY, z: cz, r: 22, c: side });
      bound(B, lightY - 22, lightY + 22, 0, 0, 22);
      /* thin waterfall hanging from the rim of the main islet */
      a = R() * TAU; ox = Math.cos(a) * 330; oz = Math.sin(a) * 330;
      S.fall.push({ x: cx + ox, y: cy, z: cz + oz, sx: 26, sy: 420, sz: 26 });
      bound(B, cy - 420, cy, ox, oz, 26);
      /* six moss tufts on the main islet top, within 250 of its centre */
      for (n = 0; n < 6; n++) {
        a = R() * TAU; d = Math.sqrt(R()) * 250; ox = Math.cos(a) * d; oz = Math.sin(a) * d;
        h = 70 + R() * 60; r0 = 30 + R() * 20; y = cy + 70 - d * .2;
        S.tuft.push({ x: cx + ox, y: y, z: cz + oz, r: r0, h: h, c: Math.floor(R() * 3) });
        bound(B, y, y + h, ox, oz, r0);
      }
      /* spirit light and two moss tufts on each satellite */
      for (k = 0; k < sats.length; k++) {
        S.light.push({ x: sats[k].x, y: sats[k].y + 60, z: sats[k].z, r: 12, c: 1 - side });
        bound(B, sats[k].y + 48, sats[k].y + 72, sats[k].ox, sats[k].oz, 12);
        for (n = 0; n < 2; n++) {
          a = R() * TAU; d = Math.sqrt(R()) * 50; px = Math.cos(a) * d; pz = Math.sin(a) * d;
          h = 70 + R() * 60; r0 = 30 + R() * 20; y = sats[k].y + 25;
          S.tuft.push({ x: sats[k].x + px, y: y, z: sats[k].z + pz, r: r0, h: h, c: Math.floor(R() * 3) });
          bound(B, y, y + h, sats[k].ox + px, sats[k].oz + pz, r0);
        }
      }
    }

    function genCondor(cx, cz, ly, B) {
      var b, rad, ph, spd, y;
      for (b = 0; b < 5; b++) {
        rad = 250 + b * 90; ph = R() * TAU; spd = (0.10 + R() * 0.08) * (b % 2 ? 1 : -1);
        y = ly + 2600 + R() * 1200 + b * 70;
        S.bird.push({ cx: cx, cz: cz, y: y, rad: rad, ph: ph, spd: spd });
        bound(B, y - 40, y + 40, 0, 0, rad + 130);
      }
    }

    /* ---- placement: walk the course, test both sides, keep clusters that pass every check ---- */
    var step = Math.max(3, Math.round(PL / 70)), p, r, rl, rxn, rzn, side, lat, cx, cz, sn, ly, kind, B, mk, cj, dx, dz, near;
    for (i = 0; i < PL; i += step) {
      p = path[i].p; r = path[i].r;
      if (!p || !r) continue;
      rl = Math.sqrt(r[0] * r[0] + r[2] * r[2]);
      if (rl < 1e-6) continue;
      rxn = r[0] / rl; rzn = r[2] / rl;
      for (side = -1; side <= 1; side += 2) {
        lat = LAT_MIN + R() * LAT_SPAN;
        cx = p[0] + side * rxn * lat; cz = p[2] + side * rzn * lat;
        sn = scan(cx, cz);
        if (sn.d < LAT_MIN || sn.d > LAT_MAX) continue;
        near = false;
        for (cj = 0; cj < centres.length; cj++) {
          dx = centres[cj][0] - cx; dz = centres[cj][1] - cz;
          if (dx * dx + dz * dz < GAP * GAP) { near = true; break; }
        }
        if (near) continue;
        kind = c % 5; c++;
        ly = path[sn.i].p[1];
        mk = snap();
        B = { lo: Infinity, hi: -Infinity, reach: 0 };
        if (kind === 2) genIslet(cx, cz, ly, B);
        else if (kind === 4) genCondor(cx, cz, ly, B);
        else genCloud(cx, cz, ly, B);
        if (!(B.lo >= ly + ALT_MIN && B.hi <= ly + ALT_MAX && B.reach <= REACH)) { rollback(mk); continue; }
        centres.push([cx, cz]);
        if (kind === 2) isl++;
      }
    }

    /* ---- instanced meshes ---- */
    /* write one instance matrix through the shared scratch object */
    function put(im, n, x, y, z, sx, sy, sz, ry) {
      dum.position.set(x, y, z); dum.rotation.set(0, ry || 0, 0); dum.scale.set(sx, sy, sz);
      dum.updateMatrix(); im.setMatrixAt(n, dum.matrix);
    }
    function mkIM(geo, mat, count, fill) {
      if (!count) return null;
      var im = new T.InstancedMesh(geo, mat, count), n;
      for (n = 0; n < count; n++) fill(im, n);
      im.castShadow = false; im.receiveShadow = false; im.frustumCulled = false;
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      group.add(im); meshes.push(im);
      return im;
    }

    /* 1. cloud puffs */
    var cloudIM = mkIM(cloudGeo, cloudMat, S.puff.length, function (im, n) {
      var o = S.puff[n]; put(im, n, o.x, o.y, o.z, o.sx, o.sy, o.sz, o.ry);
    });
    if (cloudIM) cloudIM.renderOrder = 2;

    /* 2. islet rocks */
    mkIM(islGeo, islMat, S.islet.length, function (im, n) {
      var o = S.islet[n]; put(im, n, o.x, o.y, o.z, o.sx, o.sy, o.sz, o.ry);
    });

    /* 3. ruin stones */
    mkIM(ruinGeo, ruinMat, S.ruin.length, function (im, n) {
      var o = S.ruin[n]; put(im, n, o.x, o.y, o.z, o.sx, o.sy, o.sz, 0);
      tmpC.setHex(STONE[o.c]); im.setColorAt(n, tmpC);
    });

    /* 4. spirit lights (HDR colours so bloom catches them) */
    mkIM(lightGeo, lightMat, S.light.length, function (im, n) {
      var o = S.light[n]; put(im, n, o.x, o.y, o.z, o.r, o.r, o.r, 0);
      im.setColorAt(n, o.c ? TEAL : GOLD);
    });

    /* 5. waterfall threads */
    mkIM(fallGeo, fallMat, S.fall.length, function (im, n) {
      var o = S.fall[n]; put(im, n, o.x, o.y, o.z, o.sx, o.sy, o.sz, 0);
    });

    /* 6. moss tufts on the islets */
    mkIM(tuftGeo, tuftMat, S.tuft.length, function (im, n) {
      var o = S.tuft[n]; put(im, n, o.x, o.y, o.z, o.r, o.h, o.r, 0);
      tmpC.setHex(MOSS[o.c]); im.setColorAt(n, tmpC);
    });

    /* 7. condors: flat per-bird state in typed arrays, matrices rewritten each frame */
    nb = S.bird.length;
    var bcx = new Float32Array(nb), bcz = new Float32Array(nb), by = new Float32Array(nb), brad = new Float32Array(nb),
      bph = new Float32Array(nb), bsp = new Float32Array(nb), condors = null;
    for (k = 0; k < nb; k++) {
      bcx[k] = S.bird[k].cx; bcz[k] = S.bird[k].cz; by[k] = S.bird[k].y;
      brad[k] = S.bird[k].rad; bph[k] = S.bird[k].ph; bsp[k] = S.bird[k].spd;
    }
    function stepBirds(t) {
      var n, a, sp;
      for (n = 0; n < nb; n++) {
        a = bph[n] + t * bsp[n]; sp = bsp[n];
        dum.position.set(bcx[n] + Math.cos(a) * brad[n], by[n], bcz[n] + Math.sin(a) * brad[n]);
        dum.rotation.set(0, -a + (sp > 0 ? 0 : PI), 0.25 * (sp > 0 ? 1 : -1));
        dum.scale.setScalar(130); dum.updateMatrix();
        condors.setMatrixAt(n, dum.matrix);
      }
      condors.instanceMatrix.needsUpdate = true;
    }
    if (nb) {
      condors = new T.InstancedMesh(birdGeo, birdMat, nb);
      condors.castShadow = false; condors.receiveShadow = false; condors.frustumCulled = false;
      stepBirds(0);
      group.add(condors); meshes.push(condors);
      ctx.addAnimated(function (t) { if (!alive) return; stepBirds(t); });
    }

    return function () {
      var n;
      alive = false;
      if (group.parent) group.parent.remove(group);
      for (n = 0; n < meshes.length; n++) { try { if (meshes[n].dispose) meshes[n].dispose(); } catch (e) {} }
      for (n = 0; n < geos.length; n++) geos[n].dispose();
      for (n = 0; n < mats.length; n++) mats[n].dispose();
    };
  }
})();
