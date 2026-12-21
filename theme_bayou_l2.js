/* Moonlit Bayou - layer 2: mid-distance lantern villages on the LEFT side of the course.
   Wraps the base 'bayou' theme (theme_bayou.js) and sets fourteen low stilt fishing hamlets on the black water
   6800-11500 units from the course, so the amber lantern mood carries on into the distance.
   Three hamlet types, cycled by slot: A fishing hamlet (plank decks, five shacks, a long pier, moored canoes),
   B watchtower hamlet (smaller decks, a leaning lookout tower topping out at 760), C net-drying yard (six tall poles
   with sagging cross-beams and a lantern on each pole top).
   Placement is deterministic (seeded LCG 0xB1A2). A hamlet is kept only if it passes every clearance test: nearest
   course point 6800-11500 away, at least 2500 + footprint sideways, left side only, tops capped 700 under the lowest
   course point within reach, and at least footprint + 600 from every hamlet already placed.
   Four draw calls: one InstancedMesh for boxes (walls, posts, planks, pier, canoes, poles, legs), one for roofs
   (squashed four-sided cones), one for window quads (fog off, emissive amber), one Points cloud for the lanterns and
   their water reflections. No shadows, no per-frame allocations: the animated callback only writes uT.
   Teardown removes the group and disposes every geometry, material and InstancedMesh created here. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'bayou') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('bayou l2', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var PI = Math.PI, SLOTS = 14, LAT_MIN = 7200, LAT_MAX = 11000, LAT_STEP = 500, D_MIN = 6800, D_MAX = 11500;
  var TRACK_CLEAR = 2500, SIDE_PAD = 150, GAP = 600, SCAN_REACH = 3000, MIN_RF = 900, CEIL_GAP = 700, MIN_AVAIL = 250;
  var WATER_DROP = 1500, REFLECT_LIFT = 20, SEED = 0xB1A2;
  var WOOD = [0x3b3128, 0x4b3c2e, 0x2a221c, 0x5a4634], ROOF_TONE = [0x233c3d, 0x2a1b10];
  var LAMP_COL = [[2.1, 1.15, 0.4], [2.0, 0.8, 0.25], [0.35, 1.5, 1.2]], WIN_COL = [2.2, 1.2, 0.42];

  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  /* one hamlet in local units: origin at the centre on the water (y 0 = water surface, y up).
     v: 0 fishing hamlet, 1 watchtower hamlet, 2 net-drying yard. Pieces are {x,y,z} centres, boxes/roofs carry w,h,d. */
  function makeHamlet(v, R) {
    var boxes = [], roofs = [], wins = [], lamps = [];
    function U(a, b) { return a + (b - a) * R(); }
    function box(x, y, z, w, h, d, yaw, c, tx, tz) { boxes.push({ x: x, y: y, z: z, w: w, h: h, d: d, yaw: yaw || 0, c: c, tx: tx || 0, tz: tz || 0 }); }
    function roof(x, y, z, w, h, d, c) { roofs.push({ x: x, y: y, z: z, w: w, h: h, d: d, c: c }); }
    function lamp(x, y, z, c) { lamps.push({ x: x, y: y, z: z, c: c }); }
    function deck(x, z, w, d) { box(x, 75, z, w, 30, d, 0, 2); }
    function post(x, z) { box(x, -15, z, 28, 210, 28, 0, 2); }
    function pier(z0, dir) {
      var j;
      box(0, 80, z0 + dir * 450, 110, 20, 900, 0, 1);
      for (j = 1; j <= 6; j++) post(0, z0 + dir * 150 * j);
    }
    function canoe(x, z, yaw) { box(x, 15, z, 60, 30, 260, yaw, 0); lamp(x, 60, z - 130, 0); }
    function shack(x, z, w, d, h) {
      var rh = U(110, 150), wy = 90 + h * 0.6, n = 1 + Math.floor(R() * 3), j, f;
      box(x, 90 + h / 2, z, w, h, d, 0, Math.floor(R() * 4));
      roof(x, 90 + h + rh / 2, z, w * 1.12, rh, d * 1.12, Math.floor(R() * 2));
      for (j = 0; j < n; j++) {
        f = Math.floor(R() * 4);
        if (f === 0) wins.push({ x: x + (R() - 0.5) * w * 0.5, y: wy, z: z + d / 2 + 2, w: 45, h: 60, yaw: 0 });
        else if (f === 1) wins.push({ x: x + (R() - 0.5) * w * 0.5, y: wy, z: z - d / 2 - 2, w: 45, h: 60, yaw: PI });
        else if (f === 2) wins.push({ x: x + w / 2 + 2, y: wy, z: z + (R() - 0.5) * d * 0.5, w: 45, h: 60, yaw: PI / 2 });
        else wins.push({ x: x - w / 2 - 2, y: wy, z: z + (R() - 0.5) * d * 0.5, w: 45, h: 60, yaw: -PI / 2 });
      }
      lamp(x, 160, z + d / 2 + 30, 0);
    }

    var x, s, lx, lz, tx = 260, tz = -60, px = [-400, -240, -80, 80, 240, 400], tops = [], hg, Rb = 0, top = 0, b, r, n2;
    if (v === 0) {
      /* A. fishing hamlet */
      deck(0, 0, 1100, 300); deck(-300, 380, 700, 260); deck(380, -300, 600, 260);
      for (x = -420; x <= 420; x += 280) { post(x, -120); post(x, 120); }
      post(-560, 380); post(-300, 380); post(-40, 380);
      post(150, -300); post(400, -300); post(640, -300);
      pier(-150, -1);
      shack(-320, 0, 260, 240, 200); shack(0, 0, 260, 240, 220); shack(320, 0, 260, 240, 190);
      shack(-420, 380, 250, 220, 200); shack(-150, 380, 250, 220, 230);
      canoe(170, -800, 0.2); canoe(-170, -650, -0.15); canoe(190, -990, 0.05);
      lamp(-40, 200, -1050, 0); lamp(40, 200, -1050, 1); lamp(0, 260, -1050, 2);
      lamp(-520, 170, 150, 1); lamp(520, 170, 150, 0);
    } else if (v === 1) {
      /* B. watchtower hamlet */
      deck(0, 0, 700, 300); deck(-260, 300, 500, 240);
      for (x = -280; x <= 120; x += 200) { post(x, -120); post(x, 120); }
      post(-420, 300); post(-160, 300);
      pier(150, 1);
      shack(-170, 0, 230, 240, 190); shack(60, 0, 220, 240, 200); shack(-260, 300, 220, 200, 180);
      for (s = 0; s < 4; s++) {
        lx = s & 1 ? 60 : -60; lz = s & 2 ? 60 : -60;
        box(tx + lx, 325, tz + lz, 24, 470, 24, 0, 2, lz > 0 ? 0.04 : -0.04, lx > 0 ? -0.04 : 0.04);
      }
      box(tx, 260, tz, 150, 12, 12, 0, 2); box(tx, 260, tz, 12, 12, 150, 0, 2);
      box(tx, 400, tz, 130, 10, 10, 0, 2); box(tx, 400, tz, 10, 10, 130, 0, 2);
      box(tx, 620, tz, 200, 120, 200, 0, 3);
      roof(tx, 720, tz, 224, 80, 224, 1);
      lamp(tx, 620, tz + 112, 2);
      [300, 600, 900].forEach(function (zz) { lamp(-70, 170, zz, 0); lamp(70, 170, zz, 1); });
      lamp(0, 200, 1050, 0);
      lamp(-340, 170, -130, 1); lamp(340, 170, -130, 0);
    } else {
      /* C. net-drying yard */
      deck(0, 0, 900, 300); deck(-200, 340, 600, 240);
      for (x = -360; x <= 360; x += 240) { post(x, -120); post(x, 120); }
      post(-420, 340); post(-200, 340); post(40, 340);
      pier(150, 1);
      shack(-250, 40, 240, 200, 190); shack(200, 40, 240, 200, 200);
      for (s = 0; s < 6; s++) {
        hg = U(460, 560); tops.push(90 + hg);
        box(px[s], 90 + hg / 2, -110, 20, hg, 20, 0, 3);
        lamp(px[s], 90 + hg + 15, -110, s & 1);
      }
      for (s = 0; s < 5; s++) box((px[s] + px[s + 1]) / 2, (tops[s] + tops[s + 1]) / 2 - 40, -110, 160, 6, 6, 0, 3, 0, s & 1 ? 0.03 : -0.03);
      lamp(-40, 200, 1050, 0); lamp(40, 200, 1050, 1); lamp(0, 200, 1050, 2);
      lamp(-440, 170, -130, 0); lamp(440, 170, -130, 1);
    }

    /* footprint radius (bounding circle about the centre, rotation-safe) and the unscaled top above the water */
    for (n2 = 0; n2 < boxes.length; n2++) {
      b = boxes[n2];
      r = Math.sqrt(b.x * b.x + b.z * b.z) + Math.sqrt(b.w * b.w + b.d * b.d) / 2;
      if (r > Rb) Rb = r;
      if (b.y + b.h / 2 > top) top = b.y + b.h / 2;
    }
    for (n2 = 0; n2 < roofs.length; n2++) {
      b = roofs[n2];
      r = Math.sqrt(b.x * b.x + b.z * b.z) + Math.sqrt(b.w * b.w + b.d * b.d) / 2;
      if (r > Rb) Rb = r;
      if (b.y + b.h / 2 > top) top = b.y + b.h / 2;
    }
    for (n2 = 0; n2 < lamps.length; n2++) {
      b = lamps[n2];
      r = Math.sqrt(b.x * b.x + b.z * b.z);
      if (r > Rb) Rb = r;
      if (b.y > top) top = b.y;
    }
    return { boxes: boxes, roofs: roofs, wins: wins, lamps: lamps, Rf: Math.max(MIN_RF, Rb), top: top };
  }

  function build(ctx) {
    var T = ctx.THREE || window.THREE, path = ctx.path || [], PL = path.length;
    if (!T || PL < 8) return null;
    var R = prng(SEED), group = new T.Group(), alive = true, placed = [], NR = [], k;
    var BOXES = [], ROOFS = [], WINS = [], LAMPS = [];
    var ims = [], geos = [], mats = [], pGeo = null, pMat = null, pts = null, dummy = new T.Object3D();
    dummy.rotation.order = 'YXZ';

    /* normalised right vector per course point */
    for (k = 0; k < PL; k++) {
      var rx = path[k].r[0], rz = path[k].r[2], rl = Math.sqrt(rx * rx + rz * rz) || 1;
      NR.push([rx / rl, rz / rl]);
    }

    /* nearest course point (d, ni) and the lowest course point within d + SCAN_REACH of the centre */
    function scan(x, z) {
      var best = 1e30, ni = 0, q, dx, dz, d2;
      for (q = 0; q < PL; q++) {
        dx = x - path[q].p[0]; dz = z - path[q].p[2]; d2 = dx * dx + dz * dz;
        if (d2 < best) { best = d2; ni = q; }
      }
      var d = Math.sqrt(best), lim = (d + SCAN_REACH) * (d + SCAN_REACH), lowY = Infinity;
      for (q = 0; q < PL; q++) {
        dx = x - path[q].p[0]; dz = z - path[q].p[2];
        if (dx * dx + dz * dz <= lim && path[q].p[1] < lowY) lowY = path[q].p[1];
      }
      return { d: d, ni: ni, lowY: lowY };
    }

    /* write one hamlet into the shared record lists, transformed by scale S, yaw yawH, centred at (ox,oz), water at baseY */
    function place(h, S, yawH, ox, oz, baseY) {
      var c = Math.cos(yawH), s = Math.sin(yawH);
      function xf(p) { var lx = p.x * S, lz = p.z * S; return [ox + lx * c + lz * s, baseY + p.y * S, oz - lx * s + lz * c]; }
      h.boxes.forEach(function (b) {
        var w = xf(b);
        BOXES.push({ x: w[0], y: w[1], z: w[2], rx: b.tx, ry: yawH + b.yaw, rz: b.tz, sx: b.w * S, sy: b.h * S, sz: b.d * S, c: b.c });
      });
      h.roofs.forEach(function (b) {
        var w = xf(b);
        ROOFS.push({ x: w[0], y: w[1], z: w[2], ry: yawH, sx: b.w * S, sy: b.h * S, sz: b.d * S, c: b.c });
      });
      h.wins.forEach(function (b) {
        var w = xf(b);
        WINS.push({ x: w[0], y: w[1], z: w[2], ry: yawH + b.yaw, sx: b.w * S, sy: b.h * S });
      });
      h.lamps.forEach(function (b) {
        var w = xf(b), ph = R() * 40, sz = 1.2 + R() * 0.8, col = LAMP_COL[b.c];
        LAMPS.push({ x: w[0], y: w[1], z: w[2], col: col, k: 1, sz: sz, ph: ph });
        LAMPS.push({ x: w[0], y: baseY + REFLECT_LIFT, z: w[2], col: col, k: 0.45, sz: 0.6, ph: ph });
      });
    }

    /* placement: fourteen slots spread along the course, left side only, every test must pass */
    for (k = 0; k < SLOTS; k++) {
      var idx = Math.floor((k + 0.5) / SLOTS * PL), pt = path[idx], hm = makeHamlet(k % 3, R), yawH = R() * 2 * PI;
      var nrx = NR[idx][0], nrz = NR[idx][1], lat, done = false, j;
      for (lat = LAT_MIN; lat <= LAT_MAX && !done; lat += LAT_STEP) {
        var cx = pt.p[0] - nrx * lat, cz = pt.p[2] - nrz * lat;
        var sc = scan(cx, cz), ni = sc.ni;
        if (!(sc.d >= D_MIN && sc.d >= TRACK_CLEAR + hm.Rf + SIDE_PAD && sc.d <= D_MAX)) continue;
        /* left side test against the nearest course point */
        if (((cx - path[ni].p[0]) * NR[ni][0] + (cz - path[ni].p[2]) * NR[ni][1]) >= 0) continue;
        var clash = false;
        for (j = 0; j < placed.length; j++) {
          var ox = cx - placed[j].x, oz = cz - placed[j].z;
          if (Math.sqrt(ox * ox + oz * oz) < hm.Rf + placed[j].Rf + GAP) { clash = true; break; }
        }
        if (clash) continue;
        var baseY = path[ni].p[1] - WATER_DROP, avail = (sc.lowY - CEIL_GAP) - baseY;
        if (avail < MIN_AVAIL) continue;
        var S = Math.min(1, avail / hm.top);
        place(hm, S, yawH, cx, cz, baseY);
        placed.push({ x: cx, z: cz, Rf: hm.Rf });
        done = true;
      }
    }

    /* geometry: unit box, squashed four-sided cone (half width 0.5 after the 45 degree turn), unit quad */
    var boxGeo = new T.BoxGeometry(1, 1, 1), roofGeo = new T.ConeGeometry(0.7071, 1, 4, 1), winGeo = new T.PlaneGeometry(1, 1);
    roofGeo.rotateY(PI / 4);
    geos.push(boxGeo, roofGeo, winGeo);
    var boxMat = new T.MeshLambertMaterial({ color: 0xffffff }), roofMat = new T.MeshLambertMaterial({ color: 0xffffff });
    var winMat = new T.MeshBasicMaterial({ color: new T.Color(WIN_COL[0], WIN_COL[1], WIN_COL[2]), fog: false, side: T.DoubleSide });
    mats.push(boxMat, roofMat, winMat);
    var woodC = WOOD.map(function (h) { return new T.Color(h); }), roofC = ROOF_TONE.map(function (h) { return new T.Color(h); });

    function addInst(geo, mat, n) {
      var im = new T.InstancedMesh(geo, mat, n);
      im.frustumCulled = false; im.castShadow = false; im.receiveShadow = false;
      group.add(im); ims.push(im); return im;
    }
    function setM(im, n, p, rx, ry, rz, sx, sy, sz) {
      dummy.position.set(p.x, p.y, p.z); dummy.rotation.set(rx || 0, ry || 0, rz || 0); dummy.scale.set(sx, sy, sz);
      dummy.updateMatrix(); im.setMatrixAt(n, dummy.matrix);
    }

    var n;
    if (BOXES.length) {
      var bm = addInst(boxGeo, boxMat, BOXES.length);
      for (n = 0; n < BOXES.length; n++) {
        var q = BOXES[n];
        setM(bm, n, q, q.rx, q.ry, q.rz, q.sx, q.sy, q.sz);
        bm.setColorAt(n, woodC[q.c]);
      }
      bm.instanceMatrix.needsUpdate = true;
      if (bm.instanceColor) bm.instanceColor.needsUpdate = true;
    }
    if (ROOFS.length) {
      var rm = addInst(roofGeo, roofMat, ROOFS.length);
      for (n = 0; n < ROOFS.length; n++) {
        var rq = ROOFS[n];
        setM(rm, n, rq, 0, rq.ry, 0, rq.sx, rq.sy, rq.sz);
        rm.setColorAt(n, roofC[rq.c]);
      }
      rm.instanceMatrix.needsUpdate = true;
      if (rm.instanceColor) rm.instanceColor.needsUpdate = true;
    }
    if (WINS.length) {
      var wm = addInst(winGeo, winMat, WINS.length);
      for (n = 0; n < WINS.length; n++) {
        var wq = WINS[n];
        setM(wm, n, wq, 0, wq.ry, 0, wq.sx, wq.sy, 1);
      }
      wm.instanceMatrix.needsUpdate = true;
    }

    /* lanterns and their reflections: one Points object, uT is the only per-frame write */
    if (LAMPS.length) {
      var NL = LAMPS.length, lpos = new Float32Array(NL * 3), lph = new Float32Array(NL), lcol = new Float32Array(NL * 3), lsz = new Float32Array(NL);
      for (n = 0; n < NL; n++) {
        var L = LAMPS[n];
        lpos[n * 3] = L.x; lpos[n * 3 + 1] = L.y; lpos[n * 3 + 2] = L.z;
        lcol[n * 3] = L.col[0] * L.k; lcol[n * 3 + 1] = L.col[1] * L.k; lcol[n * 3 + 2] = L.col[2] * L.k;
        lph[n] = L.ph; lsz[n] = L.sz;
      }
      pGeo = new T.BufferGeometry();
      pGeo.setAttribute('position', new T.BufferAttribute(lpos, 3));
      pGeo.setAttribute('ph', new T.BufferAttribute(lph, 1));
      pGeo.setAttribute('col', new T.BufferAttribute(lcol, 3));
      pGeo.setAttribute('sz', new T.BufferAttribute(lsz, 1));
      pMat = new T.ShaderMaterial({
        uniforms: { uT: { value: 0 } },
        vertexShader: 'uniform float uT; attribute float ph; attribute vec3 col; attribute float sz; varying float vF; varying vec3 vC; void main(){ vec4 mv = modelViewMatrix*vec4(position,1.0); gl_Position = projectionMatrix*mv; vF = 0.8+0.2*sin(uT*6.0+ph*3.0)*sin(uT*2.3+ph); vC = col; gl_PointSize = clamp(sz*2600.0*8.0/-mv.z, 2.0, 30.0*sz); }',
        fragmentShader: 'varying float vF; varying vec3 vC; void main(){ float r = length(gl_PointCoord-.5)*2.0; float a = pow(max(1.0-r,0.0),1.7); gl_FragColor = vec4(vC*vF*(a+pow(max(1.0-r*2.2,0.0),2.0)*1.5), a); }',
        fog: false, transparent: true, depthWrite: false, blending: T.AdditiveBlending
      });
      mats.push(pMat);
      pts = new T.Points(pGeo, pMat); pts.frustumCulled = false; group.add(pts);
      ctx.addAnimated(function (t) { if (!alive) return; pMat.uniforms.uT.value = t; });
    }

    ctx.add(group);

    return function () {
      alive = false;
      if (group.parent) group.parent.remove(group);
      for (var a = 0; a < ims.length; a++) { try { ims[a].dispose(); } catch (e) {} }
      for (a = 0; a < geos.length; a++) { try { geos[a].dispose(); } catch (e) {} }
      for (a = 0; a < mats.length; a++) { try { mats[a].dispose(); } catch (e) {} }
      try { if (pGeo) pGeo.dispose(); } catch (e) {}
      ims.length = 0; geos.length = 0; mats.length = 0; pGeo = pMat = pts = null;
    };
  }
})();
