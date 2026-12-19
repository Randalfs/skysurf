/* COASTAL CLIFFS - detail layer 10: life and story.
   Wraps the whole 'coast' chain (theme_coast.js and layers 1-3) and runs last, so these additions sit on top:
   - a sea promontory on the right with a red-and-white lighthouse: striped tower, lantern with a glow, red dome,
     and two additive light beams that sweep the open water. Beam length is capped below the distance to the
     nearest course point, so a beam never reaches the racing line
   - four sailboats gliding slowly on the open sea to the right (procedural hull, mast and sails, one instanced mesh)
   - two gull flocks wheeling far to either side of the course (instanced bodies and wings, wings really flap)
   - a shipwreck on a reef of rocks at the cliff foot, with barrels bobbing in the surf
   - wildflower meadows in drifts on the clifftop (instanced, tinted per flower)
   - windswept pines on the clifftop, leaning inland away from the sea
   - a winding dirt path across the clifftop (a ribbon that follows a sideways curve) and a bench facing the sea
   Layout: every spot is tested against every path point (2600 units horizontal, plus the item's own radius).
   The winding path keeps 200 units clear of the course, and the meadows and pines keep clear of the path strip.
   Heights come from the same cliff profile as theme_coast.js, so the meadows, path and bench sit on the rock.
   No shadows. Geometry, materials and textures owned here are disposed on teardown; NatureKit models are shared
   and cached, so they are left alone. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null;
  for (var bi = 0; bi < list.length; bi++) if (list[bi].id === 'coast') base = list[bi];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('coast l10', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var PI = Math.PI, TAU = Math.PI * 2, PACK = 'coast', PACK2 = 'coast_l2', SEA = 1500, CX = 2800, HW = 30000, CLEAR = 2600;

  /* same height functions as theme_coast.js */
  function cliffH(p) { return 1100 + 650 * (0.5 + 0.5 * Math.sin(p[2] * 0.00031 + p[0] * 0.00017 + 0.7)) + 180 * Math.sin(p[0] * 0.0011 + p[2] * 0.0007); }

  function build(ctx) {
    var T = ctx.THREE || window.THREE, AR = ctx.path || [], PL = AR.length;
    if (!T || PL < 24) return null;
    var rnd = ctx.rnd || Math.random, NK = window.NatureKit, NP = window.NaturePacks || {};
    var disp = [], meshes = [], anim = [], q, k, i;
    function keep(o) { disp.push(o); return o; }
    function model(pack, id, pal, key) {
      if (!NK || !NP[pack]) return null;
      try { return NK.geometry(pack, id, pal || null, key || id) || null; } catch (e) { return null; }
    }
    function cvs(w, h) {
      try { var c = document.createElement('canvas'); c.width = w; c.height = h; var g = c.getContext('2d'); return g ? { c: c, g: g } : null; } catch (e) { return null; }
    }
    function idx(pi) { return Math.max(0, Math.min(PL - 1, pi | 0)); }
    function randRow() { return Math.min(PL - 1, Math.floor(rnd() * PL)); }

    /* ---------- course clearance: nothing within 2600 (plus the item radius) of any path point */
    var TX = new Float64Array(PL), TZ = new Float64Array(PL);
    for (q = 0; q < PL; q++) { TX[q] = AR[q].p[0]; TZ[q] = AR[q].p[2]; }
    function clearOf(x, z, R) {
      var lim = (R + CLEAR) * (R + CLEAR);
      for (var a = 0; a < PL; a++) { var dx = TX[a] - x, dz = TZ[a] - z; if (dx * dx + dz * dz < lim) return false; }
      return true;
    }
    function nearestCourse(x, z) {
      var best = Infinity;
      for (var a = 0; a < PL; a++) { var dx = TX[a] - x, dz = TZ[a] - z, d = dx * dx + dz * dz; if (d < best) best = d; }
      return Math.sqrt(best);
    }
    /* a point at a sideways offset (lat) and forward offset (along) from path index pi */
    function spot(pi, lat, along) {
      var j = idx(pi), P = AR[j], al = along || 0;
      return { P: P, pi: j, lat: lat, x: P.p[0] + P.r[0] * lat + P.f[0] * al, z: P.p[2] + P.r[2] * lat + P.f[2] * al };
    }
    /* random spot with lateral offset in [latMin, latMax] that clears the course by R; null if none found */
    function pickClear(latMin, latMax, R, tries) {
      for (var t = 0; t < tries; t++) {
        var s = spot(randRow(), latMin + (latMax - latMin) * rnd(), 0);
        if (clearOf(s.x, s.z, R)) return s;
      }
      return null;
    }

    /* ---------- height helpers: the clifftop profile from theme_coast.js, interpolated across lateral offsets */
    function seaAt(pi) { return AR[idx(pi)].p[1] - SEA; }
    function topAt(pi, lat) {
      var j = idx(pi), P = AR[j], h = cliffH(P.p), n = Math.sin(j * 0.37) * 0.5 + Math.sin(j * 0.113 + 1.3) * 0.5;
      var kn = [
        [-CX - 300, h + 40 * n],
        [-CX - 1800, h + 60 * Math.sin(j * 0.05)],
        [-CX - 6000, h + 90 * Math.sin(j * 0.021 + 2)],
        [-HW, h + 150 * Math.sin(j * 0.013 + 0.7)]
      ];
      if (lat >= kn[0][0]) return kn[0][1];
      for (var s = 0; s < 3; s++) {
        var A = kn[s], B = kn[s + 1];
        if (lat <= A[0] && lat >= B[0]) return A[1] + (B[1] - A[1]) * ((lat - A[0]) / (B[0] - A[0]));
      }
      return kn[3][1];
    }
    function topY(pi, lat) { return seaAt(pi) + topAt(pi, lat); }
    /* the winding path: a sideways curve across the clifftop, between about -4500 and -7900 */
    function pathLat(pi) { return -(6200 + 1700 * Math.sin(idx(pi) * 0.006 + 0.5)); }

    /* ---------- materials shared by the set pieces */
    var matVC = keep(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0, envMapIntensity: 0.9 }));
    var matVCd = keep(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0, side: T.DoubleSide, envMapIntensity: 0.8 }));

    /* merge simple parts (geometry, matrix, hex colour) into one non-indexed geometry with vertex colours */
    function mergeParts(parts) {
      var pos = [], col = [];
      parts.forEach(function (pt) {
        var g = pt.geo.clone(); g.applyMatrix4(pt.m);
        var ng = g.index ? g.toNonIndexed() : g, p = ng.attributes.position.array, c = new T.Color(pt.c), j;
        for (j = 0; j < p.length; j += 3) { pos.push(p[j], p[j + 1], p[j + 2]); col.push(c.r, c.g, c.b); }
        if (ng !== g) ng.dispose();
        g.dispose();
      });
      var out = keep(new T.BufferGeometry());
      out.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      out.setAttribute('color', new T.Float32BufferAttribute(col, 3));
      out.computeVertexNormals();
      return out;
    }
    function triGeo(arr) {
      var g = keep(new T.BufferGeometry());
      g.setAttribute('position', new T.Float32BufferAttribute(arr, 3));
      g.computeVertexNormals();
      return g;
    }
    var IDM = new T.Matrix4();

    /* instanced helper: place(i) returns { x, y, z, q, hgt, col }; scale comes from the wanted height */
    var M = new T.Matrix4(), S = new T.Vector3(), V = new T.Vector3(), Q0 = new T.Quaternion(), CT = new T.Color();
    function instanced(geo, material, items) {
      if (!geo || !items.length) return null;
      var im = new T.InstancedMesh(geo, material, items.length), h = geo.userData && geo.userData.h ? geo.userData.h : 1;
      for (i = 0; i < items.length; i++) {
        var it = items[i], sc = it.hgt ? it.hgt / Math.max(0.01, h) : 1;
        M.compose(V.set(it.x, it.y, it.z), it.q || Q0, S.setScalar(sc));
        im.setMatrixAt(i, M);
        if (it.col != null) im.setColorAt(i, CT.setHex(it.col));
      }
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.frustumCulled = false; im.castShadow = false; im.receiveShadow = false;
      im.computeBoundingSphere();
      ctx.add(im); meshes.push(im);
      return im;
    }

    /* =========================================================================================
       1. SEA PROMONTORY WITH A LIGHTHOUSE AND SWEEPING BEAMS (right side, open water)
       ========================================================================================= */
    var promo = pickClear(8800, 13500, 1100, 80);
    var beamHolders = [], halo = null, haloMat = null;
    if (promo) {
      var PP = promo.P, y0 = seaAt(promo.pi), lx = promo.x, lz = promo.z;
      /* rock mass: one big cliff rock with two smaller shoulders, plus grass and flowers on the top */
      var massDefs = [
        { id: 'nk_cliff_large_rock', ol: 0, oa: 0, w: 1250, hh: 700, sink: 0.08 },
        { id: 'nk_cliff_top_rock', ol: 320, oa: -180, w: 760, hh: 460, sink: 0.12 },
        { id: 'nk_rock_tallB', ol: -420, oa: 200, w: 420, hh: 380, sink: 0.12 }
      ];
      massDefs.forEach(function (d) {
        var geo = model(PACK, d.id, null, 'l10mass_' + d.id);
        if (!geo) return;
        var mesh = new T.Mesh(geo, matVC), x = lx + PP.r[0] * d.ol + PP.f[0] * d.oa, z = lz + PP.r[2] * d.ol + PP.f[2] * d.oa;
        mesh.position.set(x, y0 - d.hh * d.sink, z);
        mesh.rotation.y = rnd() * TAU;
        mesh.scale.set(d.w, d.hh, d.w);
        mesh.frustumCulled = false;
        ctx.add(mesh); meshes.push(mesh);
      });
      var topH = y0 + 690;   /* plinth height, on top of the big rock */
      var topItems = [];
      for (k = 0; k < 34; k++) {
        var ang = rnd() * TAU, rr = Math.sqrt(rnd()) * 330, tx = lx + Math.cos(ang) * rr, tz = lz + Math.sin(ang) * rr;
        topItems.push({ x: tx, y: topH - 10, z: tz, hgt: 40 + rnd() * 50, col: rnd() < 0.5 ? 0xffffff : (rnd() < 0.5 ? 0xffd34a : 0xff8fb8) });
      }
      var tg = model(PACK, 'qu_Flowers', null, 'l10topFlower'), tgG = model(PACK2, 'nk_grass_leafsLarge', null, 'l10topGrass') || model(PACK, 'nk_grass_leafsLarge', null, 'l10topGrass');
      instanced(tg, matVC, topItems.slice(0, 22));
      instanced(tgG, matVC, topItems.slice(14));

      /* lighthouse: striped tower on a stone plinth, gallery, lantern, red dome */
      var st = cvs(16, 256), stripeTex = null;
      if (st) {
        for (var sb = 0; sb < 8; sb++) { st.g.fillStyle = sb % 2 ? '#f5f2e8' : '#c42a22'; st.g.fillRect(0, sb * 32, 16, 32); }
        stripeTex = keep(new T.CanvasTexture(st.c)); stripeTex.colorSpace = T.SRGBColorSpace; stripeTex.needsUpdate = true;
      }
      var towerMat = keep(new T.MeshStandardMaterial({ map: stripeTex, color: stripeTex ? 0xffffff : 0xf4efe2, roughness: 0.55, metalness: 0 }));
      var plinthMat = keep(new T.MeshStandardMaterial({ color: 0xd8cfbf, roughness: 0.9, metalness: 0 }));
      var ironMat = keep(new T.MeshStandardMaterial({ color: 0x2f3439, roughness: 0.45, metalness: 0.5 }));
      var glassMat = keep(new T.MeshBasicMaterial({ color: 0xfff2b8 }));
      var roofMat = keep(new T.MeshStandardMaterial({ color: 0xb3261e, roughness: 0.5, metalness: 0 }));
      haloMat = keep(new T.MeshBasicMaterial({ color: 0xffd98a, transparent: true, opacity: 0.25, blending: T.AdditiveBlending, depthWrite: false }));
      var lhG = new T.Group();
      function part(geo, m, y) { var mm = new T.Mesh(geo, m); mm.position.y = y; mm.frustumCulled = false; lhG.add(mm); return mm; }
      part(keep(new T.CylinderGeometry(96, 110, 36, 20)), plinthMat, 18);
      part(keep(new T.CylinderGeometry(58, 84, 400, 20, 1, false)), towerMat, 36 + 200);
      part(keep(new T.CylinderGeometry(96, 96, 14, 20)), ironMat, 443);
      part(keep(new T.CylinderGeometry(50, 50, 74, 14)), glassMat, 487);
      part(keep(new T.ConeGeometry(64, 56, 14)), roofMat, 552);
      part(keep(new T.CylinderGeometry(3, 3, 40, 6)), ironMat, 600);
      halo = part(keep(new T.SphereGeometry(110, 14, 10)), haloMat, 487);
      lhG.position.set(lx, topH, lz);
      lhG.rotation.y = rnd() * TAU;
      ctx.add(lhG); meshes.push(lhG);
      var lampY = topH + 487;

      /* two beams from the lantern. Length is capped below the nearest course point so a beam never reaches the track */
      var dmin = nearestCourse(lx, lz);
      var Lb = Math.max(900, Math.min(6500, 0.6 * dmin));
      var coneG = keep(new T.ConeGeometry(Lb * 0.2, Lb, 18, 1, true));
      coneG.translate(0, -Lb / 2, 0);
      coneG.rotateZ(PI / 2);   /* apex at the lantern, opening along +x */
      var cpos = coneG.attributes.position, ccol = new Float32Array(cpos.count * 3);
      for (q = 0; q < cpos.count; q++) {
        var fade = Math.max(0, Math.min(1, 1 - cpos.getX(q) / Lb)); fade *= fade;
        ccol[q * 3] = fade; ccol[q * 3 + 1] = fade * 0.93; ccol[q * 3 + 2] = fade * 0.74;
      }
      coneG.setAttribute('color', new T.BufferAttribute(ccol, 3));
      var beamMat = keep(new T.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.6, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }));
      for (k = 0; k < 2; k++) {
        var hold = new T.Object3D(); hold.position.set(lx, lampY, lz);
        var bm = new T.Mesh(coneG, beamMat); bm.frustumCulled = false; hold.add(bm);
        ctx.add(hold); meshes.push(hold);
        beamHolders.push(hold);
      }
      var beamX = new T.Vector3(1, 0, 0), beamDir = new T.Vector3();
      var rH = new T.Vector3(PP.r[0], 0, PP.r[2]).normalize(), fH = new T.Vector3(PP.f[0], 0, PP.f[2]).normalize();
      anim.push(function (t) {
        var a = t * 0.7;
        for (var b = 0; b < beamHolders.length; b++) {
          var ang = a + b * PI;
          beamDir.set(0, 0, 0).addScaledVector(rH, Math.cos(ang)).addScaledVector(fH, Math.sin(ang)).normalize();
          beamHolders[b].quaternion.setFromUnitVectors(beamX, beamDir);
        }
        if (halo) halo.scale.setScalar(1 + 0.08 * Math.sin(t * 3.1));
      });
    }

    /* =========================================================================================
       2. SAILBOATS ON THE OPEN SEA (right side, drifting on slow circles)
       ========================================================================================= */
    var hull = new T.BoxGeometry(84, 40, 270, 2, 2, 8), hp = hull.attributes.position, hv;
    for (hv = 0; hv < hp.count; hv++) {
      var hx = hp.getX(hv), hy = hp.getY(hv), hz = hp.getZ(hv), bow = Math.min(1, Math.max(0, hz) / 135);
      hp.setXYZ(hv, hx * (1 - 0.8 * bow), hy * (1 - 0.4 * bow) + 20, hz);
    }
    var mastG = new T.CylinderGeometry(3.2, 3.2, 340, 6); mastG.translate(0, 210, 30);
    var mainSail = triGeo([0, 52, 36, 0, 352, 36, 0, 52, -118]);
    var jibSail = triGeo([0, 46, 142, 0, 336, 40, 0, 46, 40]);
    var boatGeo = mergeParts([
      { geo: hull, m: IDM, c: 0x1f4e79 },
      { geo: mastG, m: IDM, c: 0xe8e4da },
      { geo: mainSail, m: IDM, c: 0xf8f4e8 },
      { geo: jibSail, m: IDM, c: 0xf1ebdd }
    ]);
    hull.dispose(); mastG.dispose();
    var NB = 4, boats = [];
    for (k = 0; k < NB; k++) {
      var bs = pickClear(8000, 19000, 520, 60);
      if (!bs) continue;
      boats.push({ x: bs.x, y: seaAt(bs.pi) + 2, z: bs.z, R: 330 + rnd() * 140, sp: 0.015 + rnd() * 0.02, ph: rnd() * TAU, bob: 0.8 + rnd() * 0.6 });
    }
    var boatIM = null, dummy = new T.Object3D();
    if (boats.length) {
      boatIM = new T.InstancedMesh(boatGeo, matVCd, boats.length);
      boatIM.frustumCulled = false; boatIM.castShadow = false;
      ctx.add(boatIM); meshes.push(boatIM);
      anim.push(function (t) {
        for (var b = 0; b < boats.length; b++) {
          var B = boats[b], a = t * B.sp + B.ph;
          dummy.position.set(B.x + Math.cos(a) * B.R, B.y + Math.sin(t * B.bob) * 3, B.z + Math.sin(a) * B.R);
          dummy.rotation.set(Math.sin(t * 0.7 + B.ph) * 0.03, -a, Math.sin(t * B.bob + B.ph) * 0.05);
          dummy.scale.setScalar(1);
          dummy.updateMatrix();
          boatIM.setMatrixAt(b, dummy.matrix);
        }
        boatIM.instanceMatrix.needsUpdate = true;
      });
    }

    /* =========================================================================================
       3. GULL FLOCKS WHEELING ABOVE THE FAR SIDES (two flocks, bodies and flapping wings)
       ========================================================================================= */
    var bodyG = keep(new T.BoxGeometry(2.6, 2.2, 15));
    var wingRG = triGeo([0, 0, -4, 14, 0.4, -2, 0, 0, 4, 14, 0.4, -2, 12, 0.4, 3, 0, 0, 4]);
    var wingLG = triGeo([0, 0, -4, -14, 0.4, -2, 0, 0, 4, -14, 0.4, -2, -12, 0.4, 3, 0, 0, 4]);
    var gBodyMat = keep(new T.MeshStandardMaterial({ color: 0xf6f8fa, roughness: 0.7, metalness: 0 }));
    var gWingMat = keep(new T.MeshStandardMaterial({ color: 0xc9d3dd, roughness: 0.7, metalness: 0, side: T.DoubleSide }));
    var flocks = [];
    var sides = [[5000, 9000], [-9000, -5000]];
    for (k = 0; k < sides.length; k++) {
      var fc = pickClear(sides[k][0], sides[k][1], 860, 60);
      if (!fc) continue;
      var birds = [], nB = 14;
      for (i = 0; i < nB; i++) {
        birds.push({ R: 520 + rnd() * 300, sp: 0.2 + rnd() * 0.1, ph: rnd() * TAU, dy: (rnd() - 0.5) * 160, s: 3.0 + rnd() * 0.6, fl: 9 + rnd() * 4 });
      }
      var flock = {
        cx: fc.x, cz: fc.z, y: fc.P.p[1] + 380 + rnd() * 320, birds: birds,
        body: new T.InstancedMesh(bodyG, gBodyMat, nB),
        wr: new T.InstancedMesh(wingRG, gWingMat, nB),
        wl: new T.InstancedMesh(wingLG, gWingMat, nB)
      };
      [flock.body, flock.wr, flock.wl].forEach(function (m) { m.frustumCulled = false; m.castShadow = false; ctx.add(m); meshes.push(m); });
      flocks.push(flock);
    }
    if (flocks.length) {
      var gD = new T.Object3D(), Mb = new T.Matrix4(), Mw = new T.Matrix4(), Rz = new T.Matrix4();
      anim.push(function (t) {
        for (var f = 0; f < flocks.length; f++) {
          var F = flocks[f];
          for (var b = 0; b < F.birds.length; b++) {
            var B = F.birds[b], a = t * B.sp + B.ph;
            gD.position.set(F.cx + Math.cos(a) * B.R, F.y + B.dy + Math.sin(t * 0.9 + B.ph) * 18, F.cz + Math.sin(a) * B.R);
            gD.rotation.set(0, -a, 0);
            gD.scale.setScalar(B.s);
            gD.updateMatrix();
            Mb.copy(gD.matrix);
            F.body.setMatrixAt(b, Mb);
            var flap = Math.sin(t * B.fl + B.ph) * 0.6;
            Rz.makeRotationZ(flap);
            Mw.multiplyMatrices(Mb, Rz); F.wr.setMatrixAt(b, Mw);
            Rz.makeRotationZ(-flap);
            Mw.multiplyMatrices(Mb, Rz); F.wl.setMatrixAt(b, Mw);
          }
          F.body.instanceMatrix.needsUpdate = true; F.wr.instanceMatrix.needsUpdate = true; F.wl.instanceMatrix.needsUpdate = true;
        }
      });
    }

    /* =========================================================================================
       4. SHIPWRECK ON A REEF AT THE CLIFF FOOT, WITH BARRELS IN THE SURF
       ========================================================================================= */
    var wr = null;
    for (var wt = 0; wt < 60 && !wr; wt++) {
      var cand = spot(randRow(), -4300 + 950 * rnd(), 0);
      if (clearOf(cand.x, cand.z, 320)) wr = cand;
    }
    if (wr) {
      var wrecks = model(PACK, 'pk_wreck', { colormap: 0x7a5538, _defaultMat: 0x7a5538 }, 'l10wreck');
      var wy = seaAt(wr.pi);
      var wreckMesh = wrecks ? new T.Mesh(wrecks, matVC) : null;
      if (wreckMesh) {
        var whgt = 300;
        wreckMesh.scale.setScalar(whgt / Math.max(0.01, wrecks.userData.h));
        wreckMesh.position.set(wr.x, wy + 120, wr.z);
        wreckMesh.rotation.set(0.05, Math.atan2(wr.P.f[0], wr.P.f[2]), 0.32);
        wreckMesh.frustumCulled = false;
        ctx.add(wreckMesh); meshes.push(wreckMesh);
      }
      var reef = [];
      for (k = 0; k < 6; k++) {
        var ro = spot(wr.pi, wr.lat + (rnd() - 0.5) * 520, (rnd() - 0.5) * 420);
        reef.push({ x: ro.x, y: wy + 40 + rnd() * 70, z: ro.z, hgt: 180 + rnd() * 160, q: null, col: null });
      }
      var rockG = model(PACK, rnd() < 0.5 ? 'nk_rock_tallA' : 'nk_rock_tallB', null, 'l10reef');
      instanced(rockG, matVC, reef);
      var barrels = [];
      for (k = 0; k < 4; k++) {
        var bo = spot(wr.pi, wr.lat + (rnd() - 0.5) * 340, (rnd() - 0.5) * 260);
        barrels.push({ x: bo.x, y: wy + 26, z: bo.z, hgt: 46 + rnd() * 14, col: rnd() < 0.5 ? 0xffffff : 0xb8c4cc });
      }
      instanced(model(PACK, 'pk_barrel', { colormap: 0xb07c4c }, 'l10barrel'), matVC, barrels);
    }

    /* =========================================================================================
       5. WILDFLOWER MEADOWS ON THE CLIFFTOP (drifts; models from both coast packs, tinted per flower)
       ========================================================================================= */
    var flowerTints = [0xffffff, 0xffd34a, 0xff8fb8, 0xf2f0ff, 0xc89bff, 0xff6f4a];
    var meadowModels = [
      { pack: PACK, id: 'qu_Flowers', hgt: [70, 110] },
      { pack: PACK, id: 'qu_Grass_Short', hgt: [44, 72] },
      { pack: PACK2, id: 'nk_flowerY', hgt: [60, 100] },
      { pack: PACK2, id: 'nk_flowerR', hgt: [60, 100] },
      { pack: PACK2, id: 'nk_plantFlat', hgt: [40, 70] }
    ];
    var meadowBuckets = meadowModels.map(function () { return []; });
    for (k = 0; k < 7; k++) {
      var md = pickClear(-11000, -4300, 900, 40);
      if (!md) continue;
      for (var mi = 0; mi < 26; mi++) {
        var mm = Math.floor(rnd() * meadowModels.length), spec = meadowModels[mm];
        var pi2 = idx(md.pi + Math.round((rnd() - 0.5) * 70)), lat2 = md.lat + (rnd() - 0.5) * 1500;
        if (Math.abs(lat2 - pathLat(pi2)) < 200) continue;
        var s2 = spot(pi2, lat2, 0);
        if (!clearOf(s2.x, s2.z, Math.max(40, spec.hgt[1]))) continue;   /* the flower's own height is its footprint */
        meadowBuckets[mm].push({ x: s2.x, y: topY(pi2, lat2) + 2, z: s2.z, hgt: spec.hgt[0] + (spec.hgt[1] - spec.hgt[0]) * rnd(), col: flowerTints[Math.floor(rnd() * flowerTints.length)] });
      }
    }
    meadowModels.forEach(function (spec, n) {
      if (!meadowBuckets[n].length) return;
      instanced(model(spec.pack, spec.id, null, 'l10meadow_' + spec.id), matVC, meadowBuckets[n]);
    });

    /* =========================================================================================
       6. WINDSWEPT PINES ON THE CLIFFTOP (trunks lean inland, away from the sea)
       ========================================================================================= */
    var pineGeo = model(PACK, 'qu_PineTree_5', null, 'l10pine');
    if (pineGeo) {
      var pines = [], up = new T.Vector3(0, 1, 0);
      for (k = 0; k < 40 && pines.length < 22; k++) {
        var pj = randRow(), pl = -(3600 + 2600 * rnd());
        if (Math.abs(pl - pathLat(pj)) < 260) continue;
        var ps = spot(pj, pl, 0);
        if (!clearOf(ps.x, ps.z, 300)) continue;
        var P2 = ps.P, lean = 0.2 + rnd() * 0.22, sn = Math.sin(lean), cs = Math.cos(lean);
        var leanDir = new T.Vector3(-sn * P2.r[0], cs, -sn * P2.r[2]).normalize();
        var qLean = new T.Quaternion().setFromUnitVectors(up, leanDir);
        var qYaw = new T.Quaternion().setFromAxisAngle(up, rnd() * TAU);
        pines.push({ x: ps.x, y: topY(pj, pl) - 4, z: ps.z, hgt: 340 + rnd() * 120, q: qLean.clone().multiply(qYaw) });
      }
      instanced(pineGeo, matVC, pines);
    }

    /* =========================================================================================
       7. THE WINDING CLIFF PATH (a dirt ribbon that follows the sideways curve) AND A BENCH
       ========================================================================================= */
    var pvx = [], pvu = [], pix = [], HALF = 120, RS = 3, rowsOK = [], rowsList = [];
    for (q = 0; q < PL; q += RS) rowsList.push(q);
    if (rowsList[rowsList.length - 1] !== PL - 1) rowsList.push(PL - 1);
    rowsList.forEach(function (pi, rIdx) {
      var P = AR[pi], L = pathLat(pi);
      rowsOK.push(clearOf(P.p[0] + P.r[0] * L, P.p[2] + P.r[2] * L, 200));
      [L - HALF, L + HALF].forEach(function (lat, side) {
        pvx.push(P.p[0] + P.r[0] * lat, topY(pi, lat) + 16, P.p[2] + P.r[2] * lat);
        pvu.push(side, rIdx * 0.05);
      });
    });
    for (q = 0; q + 1 < rowsList.length; q++) {
      if (!rowsOK[q] || !rowsOK[q + 1]) continue;
      var a0 = q * 2, a1 = q * 2 + 1, b0 = (q + 1) * 2, b1 = (q + 1) * 2 + 1;
      pix.push(a0, b0, a1, a1, b0, b1);
    }
    if (pix.length) {
      var pathG = keep(new T.BufferGeometry());
      pathG.setAttribute('position', new T.Float32BufferAttribute(pvx, 3));
      pathG.setAttribute('uv', new T.Float32BufferAttribute(pvu, 2));
      pathG.setIndex(pix); pathG.computeVertexNormals();
      var pathM = keep(new T.MeshStandardMaterial({ color: 0xcfae7c, roughness: 0.95, metalness: 0, side: T.DoubleSide }));
      var pathMesh = new T.Mesh(pathG, pathM); pathMesh.frustumCulled = false;
      ctx.add(pathMesh); meshes.push(pathMesh);
    }

    /* bench on the sea side of the path, backrest to the cliff, facing the water */
    var bIdx = Math.floor(PL * 0.5), bLat = pathLat(bIdx) + 330;
    var bs2 = spot(bIdx, bLat, 0);
    if (clearOf(bs2.x, bs2.z, 200) && bLat < -3300) {
      var fv = new T.Vector3(bs2.P.f[0], 0, bs2.P.f[2]).normalize(), rv = new T.Vector3(bs2.P.r[0], 0, bs2.P.r[2]).normalize();
      var Yv = new T.Vector3(0, 1, 0), Zv = new T.Vector3().crossVectors(fv, Yv).normalize();
      var sZ = Zv.dot(rv) >= 0 ? 1 : -1;
      var benchParts = [
        { geo: new T.BoxGeometry(260, 12, 70).translate(0, 46, 0), m: IDM, c: 0x8b5e3c },
        { geo: new T.BoxGeometry(260, 60, 10).translate(0, 82, -sZ * 34), m: IDM, c: 0x8b5e3c },
        { geo: new T.BoxGeometry(12, 46, 12).translate(112, 23, 26), m: IDM, c: 0x2b2f33 },
        { geo: new T.BoxGeometry(12, 46, 12).translate(-112, 23, 26), m: IDM, c: 0x2b2f33 },
        { geo: new T.BoxGeometry(12, 46, 12).translate(112, 23, -26), m: IDM, c: 0x2b2f33 },
        { geo: new T.BoxGeometry(12, 46, 12).translate(-112, 23, -26), m: IDM, c: 0x2b2f33 }
      ];
      var benchG = mergeParts(benchParts);
      benchParts.forEach(function (pt) { pt.geo.dispose(); });
      var Mbench = new T.Matrix4().makeBasis(fv, Yv, Zv);
      Mbench.setPosition(bs2.x, topY(bIdx, bLat), bs2.z);
      benchG.applyMatrix4(Mbench);
      var benchMesh = new T.Mesh(benchG, matVC);
      benchMesh.frustumCulled = false;
      ctx.add(benchMesh); meshes.push(benchMesh);
    }

    /* ---------- animation of the lighthouse, boats and flocks is registered above; run them all here */
    if (anim.length) {
      ctx.addAnimated(function (t) {
        for (var n = 0; n < anim.length; n++) { try { anim[n](t); } catch (e) {} }
      });
    }

    /* ---------- teardown: dispose everything this layer owns (NatureKit models are shared and cached, not touched) */
    return function () {
      for (var m = 0; m < meshes.length; m++) { try { if (meshes[m].dispose) meshes[m].dispose(); } catch (e) {} }
      meshes.length = 0;
      for (var d = 0; d < disp.length; d++) { try { disp[d].dispose(); } catch (e) {} }
      disp.length = 0;
      anim.length = 0;
    };
  }

})();
