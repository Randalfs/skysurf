/* STORMGLASS STACKS - thunder detail layer 3: natural landmarks on the RIGHT side of the course only.
   Wraps the base 'thunder' theme (theme_thunder.js) and adds floating clusters of hexagonal basalt columns of staggered
   heights, each with a jagged inverted rock root underneath, electric-blue crystal shards growing out of the columns,
   a few drifting rock fragments and one soft blue glow point per site.
   Zone: RIGHT side only (plus-r direction of the course), site centre 5200-8000 units sideways from the nearest course
   point, entirely BELOW the track: every top sits at least 700 units under the lowest course point within 12000 units.
   Path indices start at 40 and step by 40 (max 20 sites), staggering them against the left-side layer.
   Draw calls: 5 (columns, roots, shards, fragments, glow), one InstancedMesh per kind across all sites.
   No shadows, no per-frame allocations, no textures or assets beyond a 64x64 glow canvas drawn in code. Teardown
   removes and disposes everything this file created. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'thunder') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('thunder l3', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var PI = Math.PI, TAU = Math.PI * 2;
  var SITE_R = 1300, CLEAR = 2500, REACH = 12000, CEIL_GAP = 700;
  var NEAR_MIN = 5200, NEAR_MAX = 8000, MAX_SITES = 20, SITE_STEP = 40, SITE_OFF = 40;
  var ROCK_A = 0x141c30, ROCK_B = 0x1b2640, ROCK_C = 0x2a3348, ROCK_D = 0x34405c;
  var BLUE = 0x4aa8ff, BLUE_LIGHT = 0x6ab8ff;

  function prng(seed) {
    var s = seed >>> 0;
    return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
  }

  function build(ctx) {
    var T = ctx.THREE || window.THREE;
    if (!T || !ctx.path || !ctx.add) return null;
    var path = ctx.path, NP = path.length;
    if (NP < 8) return null;

    var rnd = prng(20261217);
    var m = new T.Matrix4(), v = new T.Vector3(), q = new T.Quaternion(), sc = new T.Vector3(), e = new T.Euler();
    var up = new T.Vector3(0, 1, 0), dir = new T.Vector3();
    var TMP_M = new T.Matrix4();

    /* collected instance data (plain arrays until the meshes are built at the end) */
    var colM = [], colCol = [], rootM = [], rootCol = [], shardM = [], fragM = [], fragCol = [], glowPos = [];

    function fits(hd, r) { return hd + r <= SITE_R; }
    function pushM() { return m.elements.slice(); }

    /* nearest course point, horizontal distance; lowest course height within reach */
    function scan(x, z, reach) {
      var best = Infinity, bi = -1, minY = Infinity, j, p, dx, dz, d;
      for (j = 0; j < NP; j++) {
        p = path[j].p; dx = x - p[0]; dz = z - p[2]; d = Math.sqrt(dx * dx + dz * dz);
        if (d < best) { best = d; bi = j; }
        if (d < reach && p[1] < minY) minY = p[1];
      }
      return { d: best, i: bi, minY: minY };
    }

    function rockCol(lo, hi, light) {
      if (light && rnd() < 0.1) return new T.Color().setHex(light);
      return new T.Color().setHex(lo).lerp(new T.Color().setHex(hi), rnd());
    }

    function buildSite(P) {
      var topY = P.minY - CEIL_GAP - rnd() * 600;
      var footY = topY - 2400;
      var yaw = rnd() * TAU, cw = Math.cos(yaw), sw = Math.sin(yaw);
      var cx = P.x, cz = P.z;
      var k, a, w, hd, ok;

      /* local site offset -> world x/z */
      function W(ox, oz) { return { x: cx + ox * cw + oz * sw, z: cz - ox * sw + oz * cw }; }

      /* 1. hexagonal basalt columns: centre + 6 inner + 4 outer */
      var cols = [];
      cols.push({ ox: 0, oz: 0, r: 150 + rnd() * 60, h: 2400 });
      for (k = 0; k < 6; k++) {
        a = k * PI / 3 + (rnd() - 0.5) * 0.3;
        cols.push({ ox: Math.cos(a) * 330, oz: Math.sin(a) * 330, r: 150 + rnd() * 60, h: 1500 + rnd() * 600 });
      }
      for (k = 0; k < 4; k++) {
        a = PI / 4 + k * PI / 2 + (rnd() - 0.5) * 0.4;
        cols.push({ ox: Math.cos(a) * 620, oz: Math.sin(a) * 620, r: 150 + rnd() * 60, h: 700 + rnd() * 600 });
      }
      for (k = 0; k < cols.length; k++) {
        var c = cols[k];
        hd = Math.sqrt(c.ox * c.ox + c.oz * c.oz);
        if (!fits(hd, c.r) || footY + c.h > topY) continue;
        w = W(c.ox, c.oz);
        e.set((rnd() - 0.5) * 0.06, rnd() * TAU, (rnd() - 0.5) * 0.06, 'XYZ'); q.setFromEuler(e);
        v.set(w.x, footY, w.z); sc.set(c.r, c.h, c.r);
        m.compose(v, q, sc); colM.push(pushM());
        colCol.push(rockCol(ROCK_B, ROCK_C, ROCK_D));
        c.wx = w.x; c.wz = w.z;
        c.ux = hd > 0 ? c.ox / hd : Math.cos(rnd() * TAU);
        c.uz = hd > 0 ? c.oz / hd : Math.sin(rnd() * TAU);
        if (hd === 0) { var nrm = Math.sqrt(c.ux * c.ux + c.uz * c.uz); c.ux /= nrm; c.uz /= nrm; }
        c.ok = true;
      }

      /* 2. rock roots: one big inverted cone under the centre, two smaller ones beside it */
      function addRoot(ox, oz, rad, depth) {
        var hd2 = Math.sqrt(ox * ox + oz * oz);
        if (!fits(hd2, rad) || footY > topY) return;
        var rw = W(ox, oz);
        e.set(0, rnd() * TAU, 0, 'XYZ'); q.setFromEuler(e);
        v.set(rw.x, footY, rw.z); sc.set(rad, depth, rad);
        m.compose(v, q, sc); rootM.push(pushM());
        rootCol.push(rockCol(ROCK_A, ROCK_B, 0));
      }
      addRoot(0, 0, 900, 1700);
      for (k = 0; k < 2; k++) {
        a = rnd() * TAU;
        addRoot(Math.cos(a) * 450, Math.sin(a) * 450, 350, 900);
      }

      /* 3. crystal shards stuck into column sides, leaning outward */
      var got = 0, tries = 0;
      while (got < 5 && tries < 60) {
        tries++;
        var col = cols[(rnd() * cols.length) | 0];
        if (!col.ok) continue;
        var frac = 0.4 + rnd() * 0.4;
        var sy0 = footY + col.h * frac;
        var side = col.r * 0.9;
        var lox = col.ox + col.ux * side, loz = col.oz + col.uz * side;
        var hdS = Math.sqrt(lox * lox + loz * loz);
        var tilt = 0.5 + rnd() * 0.4, sinT = Math.sin(tilt), cosT = Math.cos(tilt);
        var tipH = hdS + 380 * sinT + 70;
        var topS = sy0 + 380 * cosT + 70;
        if (tipH > 1000 || !fits(hdS, 450) || topS > topY) continue;
        var wxo = col.ux * cw + col.uz * sw, wzo = -col.ux * sw + col.uz * cw;
        w = W(lox, loz);
        dir.set(wxo * sinT, cosT, wzo * sinT).normalize();
        q.setFromUnitVectors(up, dir);
        v.set(w.x, sy0, w.z); sc.set(70, 380, 70);
        m.compose(v, q, sc); shardM.push(pushM());
        got++;
      }

      /* 4. drifting rock fragments around the site */
      for (k = 0; k < 6; k++) {
        a = rnd() * TAU;
        var fr = 950 + rnd() * 200, fs = 60 + rnd() * 60;
        var fy = (footY - 300) + rnd() * ((topY - 500) - (footY - 300));
        if (!fits(fr, fs * 1.2) || fy + fs * 1.2 > topY) continue;
        w = W(Math.cos(a) * fr, Math.sin(a) * fr);
        e.set(rnd() * TAU, rnd() * TAU, rnd() * TAU, 'XYZ'); q.setFromEuler(e);
        v.set(w.x, fy, w.z);
        sc.set(fs * (0.8 + rnd() * 0.4), fs * (0.8 + rnd() * 0.4), fs * (0.8 + rnd() * 0.4));
        m.compose(v, q, sc); fragM.push(pushM());
        fragCol.push(rockCol(ROCK_B, ROCK_D, 0));
      }

      /* 5. glow point at the centre column top minus 600 */
      var gw = W(0, 0);
      glowPos.push(gw.x, topY - 600, gw.z);
    }

    /* site placement: right side only, 5200-8000 units from the nearest course point */
    var sites = 0;
    for (var idx = SITE_OFF; idx < NP - 10 && sites < MAX_SITES; idx += SITE_STEP) {
      var fp = path[idx];
      var rl = Math.sqrt(fp.r[0] * fp.r[0] + fp.r[2] * fp.r[2]);
      if (!(rl > 0)) continue;
      var rx = fp.r[0] / rl, rz = fp.r[2] / rl, placed = null;
      for (var lat = 5600; lat <= 7600; lat += 500) {
        var x = fp.p[0] + rx * lat, z = fp.p[2] + rz * lat;
        var s = scan(x, z, REACH);
        if (!(s.d >= NEAR_MIN && s.d <= NEAR_MAX)) continue;
        var n = path[s.i];
        if (!((x - n.p[0]) * n.r[0] + (z - n.p[2]) * n.r[2] > 0)) continue;
        if (!isFinite(s.minY)) continue;
        placed = { x: x, z: z, minY: s.minY };
        break;
      }
      if (!placed) continue;
      buildSite(placed);
      sites++;
    }
    if (!sites || !colM.length) return null;

    /* meshes: one InstancedMesh per kind across all sites */
    var group = new T.Group();
    var meshes = [];
    function makeIM(geo, mat, mats, cols2) {
      if (!mats.length) return null;
      var im = new T.InstancedMesh(geo, mat, mats.length), j;
      for (j = 0; j < mats.length; j++) {
        TMP_M.fromArray(mats[j]);
        im.setMatrixAt(j, TMP_M);
        if (cols2 && cols2[j]) im.setColorAt(j, cols2[j]);
      }
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.castShadow = false; im.receiveShadow = false; im.frustumCulled = false;
      im.matrixAutoUpdate = false; im.updateMatrix();
      group.add(im); meshes.push(im);
      return im;
    }

    var cylGeo = new T.CylinderGeometry(1, 1, 1, 6, 1); cylGeo.translate(0, 0.5, 0);
    var coneGeo = new T.ConeGeometry(1, 1, 7, 1); coneGeo.rotateX(PI); coneGeo.translate(0, -0.5, 0);
    var shardGeo = new T.OctahedronGeometry(1, 0);
    var fragGeo = new T.DodecahedronGeometry(1, 0);

    var rockMat = new T.MeshStandardMaterial({
      color: 0xffffff, roughness: 0.85, metalness: 0.1, flatShading: true,
      emissive: 0x05080f, emissiveIntensity: 0.6
    });
    var shardMat = new T.MeshStandardMaterial({
      color: BLUE, emissive: BLUE, emissiveIntensity: 1.6, roughness: 0.2, metalness: 0, flatShading: true
    });

    makeIM(cylGeo, rockMat, colM, colCol);
    makeIM(coneGeo, rockMat, rootM, rootCol);
    makeIM(shardGeo, shardMat, shardM, null);
    makeIM(fragGeo, rockMat, fragM, fragCol);

    /* glow: one soft additive point per site */
    var glowGeo = new T.BufferGeometry();
    var gp = new Float32Array(glowPos.length);
    gp.set(glowPos);
    glowGeo.setAttribute('position', new T.BufferAttribute(gp, 3));

    var glowTex = null, cnv = null;
    try {
      cnv = document.createElement('canvas');
      cnv.width = 64; cnv.height = 64;
      var g2 = cnv.getContext('2d');
      var grd = g2.createRadialGradient(32, 32, 0, 32, 32, 32);
      grd.addColorStop(0, 'rgba(255,255,255,1)');
      grd.addColorStop(0.35, 'rgba(255,255,255,0.45)');
      grd.addColorStop(1, 'rgba(255,255,255,0)');
      g2.fillStyle = grd; g2.fillRect(0, 0, 64, 64);
      glowTex = new T.CanvasTexture(cnv);
    } catch (err) { glowTex = null; }

    var glowMat = new T.PointsMaterial({
      size: 1500, sizeAttenuation: true, map: glowTex, color: BLUE,
      transparent: true, opacity: 0.35, blending: T.AdditiveBlending, depthWrite: false, fog: false
    });
    var points = new T.Points(glowGeo, glowMat);
    points.castShadow = false; points.receiveShadow = false; points.frustumCulled = false;
    points.matrixAutoUpdate = false; points.updateMatrix();
    group.add(points);

    ctx.add(group);

    /* only the shard glow pulses; nothing moves per frame */
    var dead = false;
    if (typeof ctx.addAnimated === 'function') {
      ctx.addAnimated(function (t) {
        if (dead) return;
        var s2 = Math.sin((t || 0) * 1.3) * 0.5 + 0.5;
        shardMat.emissiveIntensity = 1.1 + s2 * 1.1;
        glowMat.opacity = 0.25 + s2 * 0.2;
      });
    }

    return function teardown() {
      dead = true;
      try { if (group.parent) group.parent.remove(group); } catch (err2) {}
      for (var a2 = 0; a2 < meshes.length; a2++) { try { meshes[a2].dispose(); } catch (err3) {} }
      try { cylGeo.dispose(); coneGeo.dispose(); shardGeo.dispose(); fragGeo.dispose(); glowGeo.dispose(); } catch (err4) {}
      try { rockMat.dispose(); shardMat.dispose(); glowMat.dispose(); } catch (err5) {}
      try { if (glowTex) glowTex.dispose(); } catch (err6) {}
      meshes.length = 0; colM.length = 0; colCol.length = 0; rootM.length = 0; rootCol.length = 0;
      shardM.length = 0; fragM.length = 0; fragCol.length = 0; glowPos.length = 0;
      cnv = null; glowTex = null;
    };
  }
})();
