/* WINTER GAMES HALFPIPE - layer 1: hero landmarks / points of interest.
   Wraps the base 'winterpipe' theme (theme_winterpipe.js) and adds nine set pieces seen from far, 4000-14000 units
   sideways of the course, spread along the whole run:
     ski jump with landing hill, chalet village, stadium bowl with lamps, flag avenue, stepped ice falls with boulders,
     a snow-capped peak with shoulders, a torch on a plinth (flame animated), a glass-domed arena hall, a pine grove.
   Built from procedural geometry (merged into one opaque and one glass mesh, vertex coloured) plus instanced
   grandstands, flags and pines taken from the base pack (NatureKit). No shadows, no per-frame allocations, all
   objects disposed when the theme is torn down. Nothing sits within 2500 units sideways of the course and nothing
   is in the flight space above it. Heights are relative to the nearby path point (the course descends). */
(function () {
  var list = window.ThemePack || [];
  var base = null;
  for (var i = 0; i < list.length; i++) if (list[i].id === 'winterpipe') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx);
    var d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('winterpipe l1', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var PACK = 'winterpipe', PI = Math.PI, HW = 16000, GDROP = 1600, GSIDE = 600;
  var C = {
    steel: 0xdde5ee, dark: 0x3c4a58, snow: 0xf6fbff, wood: 0x8a5a36, cream: 0xf1e6cf, roof: 0xf4f8ff,
    win: 0xffd27a, rock: 0x5d6b7a, rockDk: 0x46545f, ice: 0xcdeeff, iceHi: 0xf1fbff, metal: 0xaab5c2,
    plinth: 0xe6edf4, glass: 0xa9d8f2, ice2: 0xdcefff
  };

  function rgb(hex) { return [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255]; }
  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  function build(ctx) {
    var T = ctx.THREE || window.THREE, AR = ctx.path || [], NP = AR.length, NK = window.NatureKit;
    if (!T || !NK || NP < 40) return null;

    var disposed = false, own = [], placed = [];
    function keep(o) { own.push(o); return o; }
    function put(o) { ctx.add(o); placed.push(o); return o; }

    var AXY = new T.Vector3(0, 1, 0), AXX = new T.Vector3(1, 0, 0), AZ = new T.Vector3(0, 0, 1);
    var IDQ = new T.Quaternion(), ONE = new T.Vector3(1, 1, 1);
    function qy(a) { return new T.Quaternion().setFromAxisAngle(AXY, a); }
    function qx(a) { return new T.Quaternion().setFromAxisAngle(AXX, a); }

    /* ---------- merged vertex-coloured geometry ---------- */
    var OP = { P: [], N: [], C: [], I: [] };   /* opaque bag */
    var GL = { P: [], N: [], C: [], I: [] };   /* glass bag */
    function addGeo(B, geo, M, col) {
      var pos = geo.attributes.position, nor = geo.attributes.normal, ix = geo.index;
      var nm = new T.Matrix3().getNormalMatrix(M), v = new T.Vector3(), n = new T.Vector3();
      var base = B.P.length / 3, k, cnt = pos.count;
      for (k = 0; k < cnt; k++) {
        v.fromBufferAttribute(pos, k).applyMatrix4(M); B.P.push(v.x, v.y, v.z);
        n.fromBufferAttribute(nor, k).applyMatrix3(nm).normalize(); B.N.push(n.x, n.y, n.z);
        B.C.push(col[0], col[1], col[2]);
      }
      if (ix) for (k = 0; k < ix.count; k++) B.I.push(base + ix.getX(k));
      else for (k = 0; k < cnt; k++) B.I.push(base + k);
      geo.dispose();
    }
    /* p: position [x,y,z], q: quaternion or null, s: scale [x,y,z] or null, col: hex */
    function piece(B, W, geo, p, q, s, col) {
      var L = new T.Matrix4().compose(new T.Vector3(p[0], p[1], p[2]), q || IDQ, s ? new T.Vector3(s[0], s[1], s[2]) : ONE);
      addGeo(B, geo, new T.Matrix4().multiplyMatrices(W, L), rgb(col));
    }
    /* stick from a to b (struts, legs, poles, ramps) */
    function beam(B, W, a, b, w, h, col) {
      var d = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), len = d.length();
      if (len < 1e-3) return;
      var q = new T.Quaternion().setFromUnitVectors(AZ, d.normalize());
      piece(B, W, new T.BoxGeometry(w, h, len), [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], q, null, col);
    }
    /* flat-shaded triangles with outward normals (ref is a point inside the shape) */
    function triGeo(tris, ref) {
      var P = [], N = [], t, a, b, c, u, v, n, l, cx, cy, cz;
      for (t = 0; t < tris.length; t++) {
        a = tris[t][0]; b = tris[t][1]; c = tris[t][2];
        u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
        n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
        l = Math.sqrt(n[0] * n[0] + n[1] * n[1] + n[2] * n[2]) || 1; n = [n[0] / l, n[1] / l, n[2] / l];
        cx = (a[0] + b[0] + c[0]) / 3 - ref[0]; cy = (a[1] + b[1] + c[1]) / 3 - ref[1]; cz = (a[2] + b[2] + c[2]) / 3 - ref[2];
        if (n[0] * cx + n[1] * cy + n[2] * cz < 0) n = [-n[0], -n[1], -n[2]];
        P.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
        N.push(n[0], n[1], n[2], n[0], n[1], n[2], n[0], n[1], n[2]);
      }
      var g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(P, 3));
      g.setAttribute('normal', new T.Float32BufferAttribute(N, 3));
      return g;
    }
    /* gable roof, ridge along z, base at y = 0 */
    function roofTris(w, d, h) {
      var a = [-w / 2, 0, -d / 2], b = [w / 2, 0, -d / 2], c = [w / 2, 0, d / 2], e = [-w / 2, 0, d / 2];
      var p1 = [0, h, -d / 2], p2 = [0, h, d / 2];
      return [[b, c, p2], [b, p2, p1], [a, p1, p2], [a, p2, e], [a, b, p1], [c, e, p2]];
    }
    /* landmark frame: origin on the valley floor at (path point f, lateral lat); local +z faces the course */
    function frameAt(f, lat) {
      var i = Math.max(0, Math.min(NP - 1, Math.round(f * (NP - 1)))), pt = AR[i], side = lat < 0 ? -1 : 1;
      var x = pt.p[0] + pt.r[0] * lat, z = pt.p[2] + pt.r[2] * lat;
      var y = pt.p[1] - GDROP - GSIDE * Math.min(1, Math.abs(lat) / HW);
      var yaw = Math.atan2(-side * pt.r[0], -side * pt.r[2]);
      return { W: new T.Matrix4().compose(new T.Vector3(x, y, z), qy(yaw), ONE), x: x, y: y, z: z, yaw: yaw, pt: pt, i: i };
    }

    /* ---------- 1. ski jump with landing hill (lat -9000) ---------- */
    function skiJump(F) {
      var B = OP, W = F.W, s;
      for (s = -1; s <= 1; s += 2) beam(B, W, [s * 120, 0, -260], [s * 40, 1080, -140], 34, 34, C.steel);
      for (var t = 0.25; t < 1; t += 0.25) {
        var x = 120 - 80 * t, z = -260 + 120 * t, y = 1080 * t;
        beam(B, W, [-x, y, z], [x, y, z], 28, 28, C.steel);
      }
      beam(B, W, [0, 1080, -140], [0, 260, 240], 150, 36, C.steel);          /* inrun */
      beam(B, W, [0, 260, 240], [0, 230, 300], 150, 60, C.dark);             /* take-off table */
      beam(B, W, [0, 200, 300], [0, 0, 1500], 900, 80, C.snow);              /* landing hill */
      piece(B, W, new T.BoxGeometry(180, 200, 160), [-420, 100, 520], null, null, C.cream);  /* judges hut */
      piece(B, W, new T.BoxGeometry(200, 30, 180), [-420, 215, 520], null, null, C.dark);
    }

    /* ---------- 2. chalet village (lat +7000) ---------- */
    function chalets(F) {
      var B = OP, W = F.W, xs = [-420, -140, 140, 420], zs = [-170, 170], k = 0, xi, zi;
      for (xi = 0; xi < xs.length; xi++) for (zi = 0; zi < zs.length; zi++, k++) {
        var x = xs[xi], z = zs[zi], w = 220, h = 150, d = 190, wall = (k % 2) ? C.wood : C.cream;
        piece(B, W, new T.BoxGeometry(w, h, d), [x, h / 2, z], null, null, wall);
        piece(B, W, triGeo(roofTris(w * 1.12, d * 1.08, 120), [0, 12, 0]), [x, h, z], null, null, C.roof);
        piece(B, W, new T.BoxGeometry(44, 46, 4), [x - 50, 84, z + d / 2 + 2], null, null, C.win);
        piece(B, W, new T.BoxGeometry(44, 46, 4), [x + 50, 84, z + d / 2 + 2], null, null, C.win);
        beam(B, W, [x + 55, h + 70, z - 30], [x + 55, h + 210, z - 30], 36, 36, C.dark);   /* chimney */
      }
    }

    /* ---------- 3. stadium bowl with lamps (lat +12000) ---------- */
    function stadium(F) {
      var B = OP, W = F.W, N = 12, R = 1500, cells = [], k, phi, geo, im, M4, L, S, yaw, j = 0;
      for (k = 0; k < N; k++) {
        phi = (k + 0.5) / N * 2 * PI;
        if (Math.cos(phi) > 0.6) continue;                    /* open side towards the course */
        cells.push({ x: R * Math.sin(phi), z: R * Math.cos(phi), yaw: Math.atan2(-Math.sin(phi), -Math.cos(phi)) });
      }
      piece(B, W, new T.CircleGeometry(1100, 40), [0, 4, 0], qx(-PI / 2), null, C.ice2);   /* ice pad */
      for (k = 0; k < 8; k++) {
        phi = k / 8 * 2 * PI;
        var px = 1900 * Math.sin(phi), pz = 1900 * Math.cos(phi);
        beam(B, W, [px, 0, pz], [px, 480, pz], 22, 22, C.dark);
        piece(B, W, new T.BoxGeometry(70, 30, 70), [px, 490, pz], null, null, C.iceHi);
      }
      geo = NK.geometry(PACK, 'grandstand_covered');
      if (geo && cells.length) {
        im = new T.InstancedMesh(geo, keep(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.05, envMapIntensity: 0.9 })), cells.length);
        S = 520 / Math.max(0.01, geo.userData.h); M4 = new T.Matrix4();
        for (j = 0; j < cells.length; j++) {
          L = new T.Matrix4().compose(new T.Vector3(cells[j].x, 0, cells[j].z), qy(cells[j].yaw), new T.Vector3(S, S, S));
          im.setMatrixAt(j, M4.multiplyMatrices(W, L));
        }
        im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); im.castShadow = false; im.receiveShadow = false;
        put(im);
      }
    }

    /* ---------- 4. flag avenue parallel to the course (lat -6000) ---------- */
    function flagAvenue(lat, f0, f1, K) {
      var ids = ['flag_checkers', 'flag_red', 'flag_green'], buckets = [[], [], []], k, idx, pt, side, yaw, b;
      var i0 = Math.round(f0 * (NP - 1)), i1 = Math.round(f1 * (NP - 1)), mat = null;
      side = lat < 0 ? -1 : 1;
      for (k = 0; k < K; k++) {
        idx = Math.round(i0 + k * (i1 - i0) / Math.max(1, K - 1));
        pt = AR[Math.max(0, Math.min(NP - 1, idx))];
        yaw = Math.atan2(-side * pt.r[0], -side * pt.r[2]);
        buckets[k % 3].push({
          x: pt.p[0] + pt.r[0] * lat, y: pt.p[1] - GDROP - GSIDE * Math.min(1, Math.abs(lat) / HW),
          z: pt.p[2] + pt.r[2] * lat, yaw: yaw
        });
      }
      mat = keep(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0, side: T.DoubleSide, envMapIntensity: 0.6 }));
      for (b = 0; b < ids.length; b++) {
        var geo = NK.geometry(PACK, ids[b]), list2 = buckets[b], im, S, j, L = null, M4 = new T.Matrix4();
        if (!geo || !list2.length) continue;
        im = new T.InstancedMesh(geo, mat, list2.length);
        S = 480 / Math.max(0.01, geo.userData.h);
        for (j = 0; j < list2.length; j++) {
          L = new T.Matrix4().compose(new T.Vector3(list2[j].x, list2[j].y, list2[j].z), qy(list2[j].yaw), new T.Vector3(S, S, S));
          im.setMatrixAt(j, L);
        }
        im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); im.castShadow = false; im.receiveShadow = false;
        put(im);
      }
    }

    /* ---------- 5. stepped ice fall with boulders (lat -12500) ---------- */
    function iceFall(F) {
      var B = OP, W = F.W, r = prng(5150), i, k;
      for (i = 0; i < 6; i++) {
        var w = 1900 - i * 170, h = 520, d = 520 - i * 40;
        piece(B, W, new T.BoxGeometry(w, h, d), [0, 260 + i * 520, -120 + i * 20], null, null, i < 2 ? C.rockDk : C.ice);
      }
      beam(B, W, [0, 3000, -200], [0, 300, 260], 820, 70, C.iceHi);
      beam(B, W, [-300, 2900, -220], [-260, 280, 280], 260, 50, C.ice);
      for (k = 0; k < 7; k++) {
        var s = 180 + r() * 260, x = (r() - 0.5) * 2400, z = 300 + r() * 600;
        piece(B, W, new T.IcosahedronGeometry(s, 0), [x, s * 0.4, z], qy(r() * 6.28), null, (k % 2) ? C.rock : C.rockDk);
      }
    }

    /* ---------- 6. snow-capped peak with shoulders (lat +13800) ---------- */
    function peak(F) {
      var B = OP, W = F.W, H = 8800, y0 = 5400, R = 4800;
      piece(B, W, new T.ConeGeometry(R, H, 9, 1), [0, H / 2, 0], null, null, C.rock);
      piece(B, W, new T.ConeGeometry(R * (1 - y0 / H) * 1.04, H - y0, 9, 1), [0, y0 + (H - y0) / 2, 0], null, null, C.snow);
      piece(B, W, new T.ConeGeometry(3800, 5400, 9, 1), [-6000, 2700, 0], null, null, C.rockDk);
      piece(B, W, new T.ConeGeometry(3000, 4200, 9, 1), [5200, 2100, -3000], null, null, C.rockDk);
      piece(B, W, new T.ConeGeometry(1900, 2600, 9, 1), [5200, 4300, -3000], null, null, C.snow);
    }

    /* ---------- 7. torch on a plinth with an animated flame (lat +5200) ---------- */
    var flameMesh = null, flameMat = null;
    function torch(F) {
      var B = OP, W = F.W, fp = new T.Vector3(0, 1750, 0).applyMatrix4(W);
      piece(B, W, new T.BoxGeometry(360, 420, 360), [0, 210, 0], null, null, C.plinth);
      piece(B, W, new T.CylinderGeometry(90, 110, 900, 12), [0, 870, 0], null, null, C.plinth);
      piece(B, W, new T.CylinderGeometry(300, 160, 220, 16), [0, 1430, 0], null, null, C.metal);
      flameMat = keep(new T.MeshBasicMaterial({ color: 0xffb347, transparent: true, opacity: 0.85, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide }));
      flameMesh = put(new T.Mesh(keep(new T.ConeGeometry(150, 420, 10, 1, true)), flameMat));
      flameMesh.position.copy(fp); flameMesh.rotation.y = F.yaw;
    }

    /* ---------- 8. glass-domed arena hall (lat -8500) ---------- */
    function arena(F) {
      var B = OP, G = GL, W = F.W, x;
      piece(B, W, new T.BoxGeometry(2000, 520, 1400), [0, 260, 0], null, null, C.snow);
      piece(B, W, new T.BoxGeometry(2060, 60, 1460), [0, 550, 0], null, null, C.steel);
      piece(G, W, new T.SphereGeometry(1000, 28, 14, 0, 2 * PI, 0, PI / 2), [0, 580, 0], null, [1, 0.5, 0.7], C.glass);
      for (x = -700; x <= 700; x += 350) beam(B, W, [x, 0, 700], [x, 400, 700], 60, 60, C.steel);
      piece(B, W, new T.BoxGeometry(1700, 40, 200), [0, 420, 760], null, null, C.dark);
    }

    /* ---------- 9. snow pine grove (lat +9500) ---------- */
    function pineGrove(F) {
      var rnd = prng(88301), ids = ['pine_snow_1', 'pine_snow_3', 'pine_snow_5'], per = [[], [], []], k, r, a, x, z, h, yaw, b;
      var mat = keep(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, metalness: 0, envMapIntensity: 0.8 }));
      for (k = 0; k < 27; k++) {
        r = 900 * Math.sqrt(rnd()); a = rnd() * 2 * PI; x = r * Math.cos(a); z = r * Math.sin(a);
        h = 900 + rnd() * 400; yaw = rnd() * 2 * PI;
        per[k % 3].push({ x: x, z: z, h: h, yaw: yaw });
      }
      for (b = 0; b < ids.length; b++) {
        var geo = NK.geometry(PACK, ids[b]), arr = per[b], im, j, S, L, M4 = new T.Matrix4();
        if (!geo || !arr.length) continue;
        im = new T.InstancedMesh(geo, mat, arr.length);
        for (j = 0; j < arr.length; j++) {
          S = arr[j].h / Math.max(0.01, geo.userData.h);
          L = new T.Matrix4().compose(new T.Vector3(arr[j].x, 0, arr[j].z), qy(arr[j].yaw), new T.Vector3(S, S, S));
          im.setMatrixAt(j, M4.multiplyMatrices(F.W, L));
        }
        im.instanceMatrix.needsUpdate = true; im.computeBoundingSphere(); im.castShadow = false; im.receiveShadow = false;
        put(im);
      }
    }

    /* ---------- assemble ---------- */
    skiJump(frameAt(0.16, -9000));
    chalets(frameAt(0.40, 7000));
    stadium(frameAt(0.52, 12000));
    flagAvenue(-6000, 0.58, 0.72, 15);
    iceFall(frameAt(0.46, -12500));
    peak(frameAt(0.28, 13800));
    torch(frameAt(0.90, 5200));
    arena(frameAt(0.82, -8500));
    pineGrove(frameAt(0.07, 9500));

    function toMesh(B, mat) {
      if (!B.P.length) return null;
      var g = keep(new T.BufferGeometry());
      g.setAttribute('position', new T.Float32BufferAttribute(B.P, 3));
      g.setAttribute('normal', new T.Float32BufferAttribute(B.N, 3));
      g.setAttribute('color', new T.Float32BufferAttribute(B.C, 3));
      g.setIndex(new T.BufferAttribute(new Uint32Array(B.I), 1));
      return put(new T.Mesh(g, mat));
    }
    var opaqueMat = keep(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.05, envMapIntensity: 0.9, side: T.DoubleSide }));
    var glassMat = keep(new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.55, depthWrite: false, envMapIntensity: 1.2, side: T.DoubleSide }));
    var om = toMesh(OP, opaqueMat), gm = toMesh(GL, glassMat);
    if (om) om.frustumCulled = false;
    if (gm) gm.frustumCulled = false;

    /* flame flicker: scale only, no allocations */
    call(ctx, 'addAnimated', function (t) {
      if (disposed || !flameMesh) return;
      flameMesh.scale.set(1 + 0.08 * Math.sin(t * 9.0), 1 + 0.12 * Math.sin(t * 13.0 + 1.3), 1 + 0.08 * Math.sin(t * 7.0));
    });

    return function () {
      disposed = true;
      for (var p = 0; p < placed.length; p++) {
        try { if (placed[p].parent) placed[p].parent.remove(placed[p]); } catch (e) {}
        try { if (typeof placed[p].dispose === 'function') placed[p].dispose(); } catch (e) {}
      }
      placed.length = 0;
      for (var q = 0; q < own.length; q++) { try { own[q].dispose(); } catch (e) {} }
      own.length = 0;
      flameMesh = null; flameMat = null;
    };
  }

  function call(ctx, name) {
    var a = Array.prototype.slice.call(arguments, 2);
    try { if (ctx && typeof ctx[name] === 'function') return ctx[name].apply(ctx, a); } catch (e) {}
  }
})();
