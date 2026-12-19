/* COASTAL CLIFFS - detail layer 8: hero cliffs offshore.
   Wraps the coast chain (theme_coast.js and the earlier layers, through base.apply) and adds, out on the open sea
   to the right of the course:
   - two massive stratified headlands: ledged strata with fine grain, erosion grooves, a talus skirt, a grassy top
     that runs back from the face, and caves cut into the waterline with dark back walls
   - a surf strip along each headland foot that pulses and drifts
   - a rock shelf in front of each headland with five tide pools (teal water, dark rim, shimmer)
   - a free-standing natural rock arch (extruded profile, opening facing the course) with a foam ring at each pier
   - four sea stacks clustered around the arch, each with its own jittered rock and an animated foam ring
   Layout: every vertex of every piece sits at least 2600 units horizontally from every path point. Each piece starts at
   its nominal spot and steps outward until it clears the course; a piece that never clears is left out.
   Heights are relative to the sea under the nearby path point, so the formations follow the descent.
   Budget: about 20 meshes, built once per theme. Nothing here touches lighting, post or the base cliffs. */
(function () {
  var list = window.ThemePack || []; var base = null;
  for (var i = 0; i < list.length; i++) if (list[i].id === 'coast') base = list[i];
  if (!base) return; var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx); var d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('coast l8', e); }
    return function () { try { if (typeof d1 === 'function') d1(); } catch (e) {} try { if (typeof d2 === 'function') d2(); } catch (e) {} };
  };

  var PI = Math.PI, TAU = Math.PI * 2, SEA = 1500, CLR = 2600;
  var BANDS = [0xf1e3c4, 0xd9a86c, 0xb86f45, 0xcdbfa6, 0xe8d19a];
  var TALUS = 0x948a77, GRASS = 0x72a64c, WET = 0x6e6656, SHELF = 0xb6aa8e;

  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function hash(n) { var f = Math.sin(n * 127.1 + 311.7) * 43758.5453; return f - Math.floor(f); }
  function smooth(a, b, x) { var t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); }
  function cv(w, h) { try { var c = document.createElement('canvas'); c.width = w; c.height = h; var g = c.getContext('2d'); return g ? { c: c, g: g } : null; } catch (e) { return null; } }

  /* strata albedo: greyscale ledges with fine grain; the 16-pixel bands repeat every tile so the face tiles cleanly */
  function strataCanvas() {
    var o = cv(64, 256); if (!o) return null;
    var img = o.g.createImageData(64, 256), d = img.data, x, y, k;
    for (y = 0; y < 256; y++) {
      var band = Math.floor(y / 16), bv = 0.8 + 0.16 * hash(band * 3.7 + 1.1);
      for (x = 0; x < 64; x++) {
        var v = bv + 0.05 * hash(y * 12.9 + x * 78.2) + (y % 16 === 0 ? -0.08 : 0);
        v = Math.max(0, Math.min(1, v)) * 255; k = (y * 64 + x) * 4;
        d[k] = v; d[k + 1] = v; d[k + 2] = v; d[k + 3] = 255;
      }
    }
    o.g.putImageData(img, 0, 0); return o.c;
  }
  /* surf strip: white streaks on transparent, used along the headland feet */
  function stripCanvas() {
    var o = cv(256, 64); if (!o) return null; var g = o.g, r = prng(777), i, x, y, rad;
    g.clearRect(0, 0, 256, 64);
    for (i = 0; i < 220; i++) {
      x = r() * 256; y = 32 + (r() - 0.5) * 46; rad = 2 + r() * 7;
      g.fillStyle = 'rgba(255,255,255,' + (0.3 + r() * 0.55).toFixed(2) + ')';
      g.beginPath(); g.ellipse(x, y, rad * 2.4, rad * 0.6, 0, 0, TAU); g.fill();
    }
    return o.c;
  }
  /* round foam: dapples scattered around the middle, faded to nothing at the rim */
  function ringCanvas() {
    var o = cv(128, 128); if (!o) return null; var g = o.g, r = prng(4242), i, a, rr, s;
    g.clearRect(0, 0, 128, 128);
    for (i = 0; i < 320; i++) {
      a = r() * TAU; rr = 0.5 + 0.42 * r(); s = 1.5 + r() * 4.5;
      g.fillStyle = 'rgba(255,255,255,' + (0.45 + r() * 0.5).toFixed(2) + ')';
      g.beginPath(); g.ellipse(64 + Math.cos(a) * rr * 60, 64 + Math.sin(a) * rr * 60, s * 1.6, s, a, 0, TAU); g.fill();
    }
    g.globalCompositeOperation = 'destination-in';
    var grd = g.createRadialGradient(64, 64, 20, 64, 64, 64);
    grd.addColorStop(0, 'rgba(0,0,0,1)'); grd.addColorStop(0.7, 'rgba(0,0,0,0.9)'); grd.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
    return o.c;
  }

  function makeMats(T) {
    var M = {}, texs = [];
    function ct(canvas) {
      if (!canvas) return null;
      var t = new T.CanvasTexture(canvas); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; t.needsUpdate = true; texs.push(t); return t;
    }
    var strata = ct(strataCanvas()), strip = ct(stripCanvas()), ringT = ct(ringCanvas());
    M.texs = texs; M.stripTex = strip;
    M.rockMap = new T.MeshStandardMaterial({ vertexColors: true, map: strata, roughness: 0.86, metalness: 0, side: T.DoubleSide, envMapIntensity: 0.9 });
    M.rock = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, metalness: 0, side: T.DoubleSide, envMapIntensity: 0.9 });
    M.back = new T.MeshBasicMaterial({ color: 0x08303d, side: T.DoubleSide, fog: true });
    M.foamStrip = new T.MeshBasicMaterial({ color: 0xffffff, map: strip, transparent: true, opacity: 0.85, depthWrite: false, side: T.DoubleSide, fog: true });
    M.foamRing = new T.MeshBasicMaterial({ color: 0xffffff, map: ringT, transparent: true, opacity: 0.85, depthWrite: false, side: T.DoubleSide, fog: true });
    M.pool = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.05, metalness: 0.05, envMapIntensity: 1.4, emissive: 0x1d7f86, emissiveIntensity: 0.2 });
    return M;
  }

  /* path clearance: a hash of path points on a 2600 grid, so a point only needs its 3x3 neighbour cells */
  function pathIndex(AR) {
    var PL = AR.length, TX = new Float64Array(PL), TZ = new Float64Array(PL), G = {}, k;
    for (k = 0; k < PL; k++) {
      TX[k] = AR[k].p[0]; TZ[k] = AR[k].p[2];
      var key = Math.floor(TX[k] / CLR) + ':' + Math.floor(TZ[k] / CLR); (G[key] = G[key] || []).push(k);
    }
    return function free(x, z) {
      var cx = Math.floor(x / CLR), cz = Math.floor(z / CLR);
      for (var a = -1; a <= 1; a++) for (var b = -1; b <= 1; b++) {
        var arr = G[(cx + a) + ':' + (cz + b)]; if (!arr) continue;
        for (var q = 0; q < arr.length; q++) {
          var dx = TX[arr[q]] - x, dz = TZ[arr[q]] - z;
          if (dx * dx + dz * dz < CLR * CLR) return false;
        }
      }
      return true;
    };
  }
  function frameOf(AR, k) {
    var pt = AR[k], F = pt.f;
    if (!F) {
      var nx = AR[Math.min(AR.length - 1, k + 1)].p, pv = AR[Math.max(0, k - 1)].p;
      var dx = nx[0] - pv[0], dy = nx[1] - pv[1], dz = nx[2] - pv[2], l = Math.hypot(dx, dy, dz) || 1;
      F = [dx / l, dy / l, dz / l];
    }
    return { P: pt.p, F: F, R: pt.r };
  }
  /* local (X lateral out from the course, lz along the course, ly above sea) to world */
  function Wv(fr, X, lz, ly) {
    return [fr.P[0] + fr.R[0] * X + fr.F[0] * lz, fr.P[1] - SEA + fr.F[1] * lz + ly + fr.R[1] * X, fr.P[2] + fr.R[2] * X + fr.F[2] * lz];
  }
  function rgbOf(T, hex, k) { var c = new T.Color(hex); return [c.r * k, c.g * k, c.b * k]; }
  function rockCol(T, ly, q) {
    if (ly < 60) return rgbOf(T, WET, 0.96 + 0.08 * hash(q * 0.37));
    return rgbOf(T, BANDS[((Math.floor(ly / 150) % 5) + 5) % 5], 0.92 + 0.14 * hash(q * 0.37 + 3));
  }

  /* indexed grid in local coordinates: P(i,j) gives [X, lz, ly]; quads are dropped where skip(i,j) is true */
  function gridGeo(T, fr, NU, NJ, P, UV, C, skip) {
    var ni = NU + 1, nj = NJ + 1, n = ni * nj, pos = new Float32Array(n * 3), uv = new Float32Array(n * 2);
    var col = C ? new Float32Array(n * 3) : null, i, j;
    for (i = 0; i < ni; i++) for (j = 0; j < nj; j++) {
      var p = P(i, j), w = Wv(fr, p[0], p[1], p[2]), q = i * nj + j;
      pos[q * 3] = w[0]; pos[q * 3 + 1] = w[1]; pos[q * 3 + 2] = w[2];
      var u = UV(i, j); uv[q * 2] = u[0]; uv[q * 2 + 1] = u[1];
      if (col) { var c = C(i, j, p); col[q * 3] = c[0]; col[q * 3 + 1] = c[1]; col[q * 3 + 2] = c[2]; }
    }
    var idx = [];
    for (i = 0; i < NU; i++) for (j = 0; j < NJ; j++) {
      if (skip && skip(i, j)) continue;
      var a = i * nj + j, b = (i + 1) * nj + j, c2 = i * nj + j + 1, d = (i + 1) * nj + j + 1;
      idx.push(a, b, c2, b, d, c2);
    }
    var g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(pos, 3));
    g.setAttribute('uv', new T.BufferAttribute(uv, 2));
    if (col) g.setAttribute('color', new T.BufferAttribute(col, 3));
    g.setIndex(idx); g.computeVertexNormals();
    return g;
  }
  /* any geometry built in local coordinates (lathe, extrude, shape): fn(a,b,c) gives [X, lz, ly], cfn gives a colour */
  function xformGeo(T, geo, fr, fn, cfn) {
    var pos = geo.attributes.position, n = pos.count, arr = pos.array, col = cfn ? new Float32Array(n * 3) : null, q;
    for (q = 0; q < n; q++) {
      var a = arr[q * 3], b = arr[q * 3 + 1], c = arr[q * 3 + 2], p = fn(a, b, c), w = Wv(fr, p[0], p[1], p[2]);
      arr[q * 3] = w[0]; arr[q * 3 + 1] = w[1]; arr[q * 3 + 2] = w[2];
      if (col) { var cc = cfn(p, q); col[q * 3] = cc[0]; col[q * 3 + 1] = cc[1]; col[q * 3 + 2] = cc[2]; }
    }
    pos.needsUpdate = true;
    if (col) geo.setAttribute('color', new T.BufferAttribute(col, 3));
    geo.computeVertexNormals(); geo.computeBoundingSphere();
    return geo;
  }
  /* flat coloured triangles in world space: tris[t] = [p0, p1, p2, c0, c1, c2] */
  function triGeo(T, tris) {
    var n = tris.length * 3, pos = new Float32Array(n * 3), col = new Float32Array(n * 3), k = 0, t, j;
    for (t = 0; t < tris.length; t++) for (j = 0; j < 3; j++) {
      var p = tris[t][j], c = tris[t][3 + j];
      pos[k * 3] = p[0]; pos[k * 3 + 1] = p[1]; pos[k * 3 + 2] = p[2];
      col[k * 3] = c[0]; col[k * 3 + 1] = c[1]; col[k * 3 + 2] = c[2];
      k++;
    }
    var g = new T.BufferGeometry();
    g.setAttribute('position', new T.BufferAttribute(pos, 3));
    g.setAttribute('color', new T.BufferAttribute(col, 3));
    g.computeVertexNormals();
    return g;
  }
  function mesh(T, reg, geo, mat) {
    var m = new T.Mesh(geo, mat);
    m.frustumCulled = false; m.userData.noClear = 1; m.userData.noBatch = 1;
    reg.geos.push(geo); reg.disp.push(geo); reg.objs.push(m);
    return m;
  }
  /* flat surf ring lying on the sea, centred at (X, lz); pulses in the animation */
  function ring(T, reg, M, fr, X, lz, rIn, rOut, ph) {
    var g = new T.RingGeometry(rIn, rOut, 40), m = new T.Mesh(g, M.foamRing), c = Wv(fr, X, lz, 12), a, pts = [];
    m.rotation.x = -PI / 2; m.position.set(c[0], c[1], c[2]);
    m.frustumCulled = false; m.userData.noClear = 1; m.userData.noBatch = 1; m.userData.ph = ph;
    reg.disp.push(g); reg.objs.push(m); reg.rings.push(m);
    for (a = 0; a < 12; a++) { var an = TAU * a / 12; pts.push(c[0] + Math.cos(an) * rOut, c[1], c[2] + Math.sin(an) * rOut); }
    pts.push(c[0], c[1], c[2]);
    for (a = 0; a < pts.length; a++) reg.pts.push(pts[a]);
  }

  /* a headland: lateral X runs outward from the course (track at smaller X). toward(...) is how far the face
     sits toward the track: ledges per strata band, grooves, an overhang near the top, and a talus skirt at the foot */
  function headland(T, M, o) {
    return function (fr, L, reg) {
      var NU = 96, NV = 40, NJ = NV + 1, HL = o.HL;
      function edge(lz) { return smooth(0, 1, (HL - Math.abs(lz)) / 500); }
      function topH(lz) { return o.H * (0.84 + 0.16 * Math.sin(lz * 0.0008 + o.s)) * edge(lz); }
      function toward(lz, ly, top) {
        var ht = ly / Math.max(top, 1), band = Math.floor(ly / 150), bp = [240, 60, 0, 200, 110][((band % 5) + 5) % 5];
        var n1 = Math.sin(lz * 0.0042 + ly * 0.011 + o.s) * 130 + Math.sin(lz * 0.0137 - ly * 0.0071 + o.s * 2) * 60;
        var gr = 170 * Math.max(0, Math.sin(lz * 0.0112 + o.s * 3)) * Math.max(0, Math.min(1, ht));
        var rec = 260 * smooth(0.8, 1, ht), tal = 520 * (1 - smooth(0, 0.16, ht));
        return bp + n1 - gr - rec + tal;
      }
      function lzOf(i) { return -HL + 2 * HL * (i / NU); }
      function P(i, j) {
        var lz = lzOf(i), top = topH(lz);
        if (j <= NV) { var ly = -200 + (top + 200) * (j / NV); return [L - toward(lz, ly, top), lz, ly]; }
        return [L + 1400 * edge(lz), lz, top];   /* grassy top, running back from the face */
      }
      function inCave(lz, ly) {
        for (var c = 0; c < o.caves.length; c++) {
          var cc = o.caves[c], rr = cc.w / 2, dz = lz - cc.lz;
          if (Math.abs(dz) > rr || ly > cc.h) continue;
          var hs = cc.h - rr;
          if (ly <= hs) return true;
          var q = ly - hs;
          if (dz * dz + q * q <= rr * rr) return true;
        }
        return false;
      }
      function toe(lz) { return L - toward(lz, 0, Math.max(topH(lz), 1)); }
      var C = function (i, j, p) {
        var lz = p[1], ly = p[2];
        if (j > NV) return rgbOf(T, GRASS, 1);
        var top = topH(lz), ht = ly / Math.max(top, 1);
        if (ly < 50) return rgbOf(T, WET, 0.96 + 0.08 * hash(i * 31 + j * 17));
        if (ht < 0.16) return rgbOf(T, TALUS, 0.9 + 0.16 * hash(i * 13 + j * 7));
        return rgbOf(T, BANDS[((Math.floor(ly / 150) % 5) + 5) % 5], 0.92 + 0.14 * hash(i * 31 + j * 17));
      };
      var cliff = gridGeo(T, fr, NU, NJ, P, function (i, j) { var p = P(i, j); return [p[1] / 800, p[2] / 147]; }, C,
        function (i, j) {
          var a = P(i, j), b = P(i + 1, j + 1);
          return inCave((a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
        });
      mesh(T, reg, cliff, M.rockMap);

      /* caves: dark back wall set 280 units into the rock, seen through the hole cut in the face */
      o.caves.forEach(function (cc) {
        var sh = new T.Shape(), rr = cc.w / 2, hs = cc.h - rr;
        sh.moveTo(-rr, -200); sh.lineTo(-rr, hs); sh.absarc(0, hs, rr, PI, 0, true); sh.lineTo(rr, -200); sh.closePath();
        var g = new T.ShapeGeometry(sh, 10), topc = Math.max(topH(cc.lz), 1), Xb = L - toward(cc.lz, 120, topc) + 280;
        xformGeo(T, g, fr, function (a, b) { return [Xb, cc.lz + a, b]; }, null);
        mesh(T, reg, g, M.back);
      });

      /* surf strip along the foot, scrolling */
      var strip = gridGeo(T, fr, NU, 1, function (i, j) { var lz = lzOf(i); return [toe(lz) + 40 - 460 * j, lz, 10]; },
        function (i, j) { return [lzOf(i) / 900, j]; }, null, null);
      mesh(T, reg, strip, M.foamStrip);

      /* rock shelf in front of the foot, with tide pools */
      var shelf = gridGeo(T, fr, 12, 1, function (i, j) { var lz = -1600 + 3200 * i / 12; return [toe(lz) + 30 - 340 * j, lz, 34]; },
        function (i, j) { return [i / 12, j]; }, function (i, j) { return rgbOf(T, SHELF, 0.9 + 0.16 * hash(i * 5 + j * 3)); }, null);
      mesh(T, reg, shelf, M.rock);
      if (o.pools) {
        var tris = [], LIGHT = rgbOf(T, 0x8ff3ea, 1), DARK = rgbOf(T, 0x1b8ea3, 1), RIM = rgbOf(T, 0x6b6453, 1);
        [-1100, -420, 260, 820, 1320].forEach(function (lzc, n) {
          var rp = 70 + 60 * hash(n * 9.1 + o.s), rim = rp * 1.3, Xc = toe(lzc) - 150 - 60 * hash(n * 4.3 + o.s), N = 16, k;
          var pw = function (r, a, ly) { return Wv(fr, Xc + Math.cos(a) * r, lzc + Math.sin(a) * r * 0.8, ly); };
          var C0 = pw(0, 0, 36.4);
          for (k = 0; k < N; k++) {
            var a0 = TAU * k / N, a1 = TAU * (k + 1) / N;
            tris.push([C0, pw(rp, a0, 36), pw(rp, a1, 36), LIGHT, DARK, DARK]);
            tris.push([pw(rp, a0, 36), pw(rim, a0, 34.8), pw(rim, a1, 34.8), DARK, RIM, RIM]);
            tris.push([pw(rp, a0, 36), pw(rim, a1, 34.8), pw(rp, a1, 36), DARK, RIM, DARK]);
          }
        });
        mesh(T, reg, triGeo(T, tris), M.pool);
      }
    };
  }

  /* a free-standing natural arch: extruded profile (piers and crown), opening along the course, 900 deep */
  function archB(T, M, o) {
    return function (fr, Xc, reg) {
      var A = o.A, PW = o.PW, hs = o.hs, ra = A - PW, sh = new T.Shape(), hole = new T.Path();
      sh.moveTo(-A, -40); sh.lineTo(-A, hs); sh.absarc(0, hs, A, PI, 0, true); sh.lineTo(A, -40); sh.closePath();
      hole.moveTo(-ra, 0); hole.lineTo(-ra, hs); hole.absarc(0, hs, ra, PI, 0, true); hole.lineTo(ra, 0); hole.closePath();
      sh.holes.push(hole);
      var g = new T.ExtrudeGeometry(sh, { depth: 900, bevelEnabled: false, curveSegments: 24, steps: 1 });
      xformGeo(T, g, fr, function (a, b, c) { return [Xc + c - 450, o.lz + a, b]; }, function (p, q) { return rockCol(T, p[2], q); });
      mesh(T, reg, g, M.rock);
      ring(T, reg, M, fr, Xc, o.lz - (A - PW * 0.5), 200, 640, 0.3);
      ring(T, reg, M, fr, Xc, o.lz + (A - PW * 0.5), 200, 640, 1.1);
    };
  }

  /* a sea stack: lathe profile tapering to a point, radially jittered, with a foam ring at its foot */
  function stack(T, M, o) {
    return function (fr, Xc, reg) {
      var R = o.R, H = o.H, pts = [];
      [[R * 1.15, -60], [R * 1.05, 0], [R * 0.95, H * 0.12], [R * 0.8, H * 0.4], [R * 0.64, H * 0.7], [R * 0.44, H * 0.9], [R * 0.2, H]]
        .forEach(function (p) { pts.push(new T.Vector2(p[0], p[1])); });
      var g = new T.LatheGeometry(pts, 14);
      xformGeo(T, g, fr, function (a, b, c) {
        var jit = 1 + 0.12 * (hash(a * 0.07 + b * 0.031 + c * 0.053 + o.s) - 0.5);
        return [Xc + a * jit, o.lz + c * jit, b];
      }, function (p, q) { return rockCol(T, p[2], q); });
      mesh(T, reg, g, M.rock);
      ring(T, reg, M, fr, Xc, o.lz, R * 0.95, R * 2.1, o.ph);
    };
  }

  function place(ctx, T, AR, free, s, G) {
    var PL = AR.length, idx = Math.max(0, Math.min(PL - 1, Math.floor(PL * s.frac)));
    var fr = frameOf(AR, idx), t, q, qq;
    for (t = 0; t < 14; t++) {
      var X = s.X0 + s.dir * 320 * t, reg = { objs: [], geos: [], disp: [], pts: [], rings: [] };
      try { s.build(fr, X, reg); }
      catch (e) { console.error('coast l8 ' + s.name, e); reg.disp.forEach(function (g) { g.dispose(); }); return; }
      var good = reg.objs.length > 0, arr;
      for (qq = 0; good && qq < reg.geos.length; qq++) {
        arr = reg.geos[qq].attributes.position.array;
        for (q = 0; q < arr.length; q += 3) if (!free(arr[q], arr[q + 2])) { good = false; break; }
      }
      for (q = 0; good && q < reg.pts.length; q += 3) if (!free(reg.pts[q], reg.pts[q + 2])) good = false;
      if (good) {
        reg.objs.forEach(function (o) { ctx.add(o); });
        reg.rings.forEach(function (r) { G.rings.push(r); });
        reg.disp.forEach(function (g) { G.disp.push(g); });
        return;
      }
      reg.disp.forEach(function (g) { g.dispose(); });
    }
    console.warn('coast l8: no clear spot for ' + s.name);
  }

  function build(ctx) {
    var T = ctx.THREE || window.THREE, AR = ctx.path || [], PL = AR.length;
    if (PL < 8 || !T || typeof ctx.add !== 'function') return null;
    var free = pathIndex(AR), M = makeMats(T), G = { rings: [], disp: [] };
    var specs = [
      { name: 'headland A', frac: 0.2, X0: 5600, dir: 1, build: headland(T, M, { HL: 3200, H: 2700, s: 1.3, pools: true, caves: [{ lz: -1000, w: 460, h: 300 }, { lz: 950, w: 340, h: 200 }] }) },
      { name: 'natural arch', frac: 0.44, X0: 8800, dir: 1, build: archB(T, M, { lz: 0, A: 1250, PW: 460, hs: 620 }) },
      { name: 'stack 1', frac: 0.44, X0: 7000, dir: 1, build: stack(T, M, { lz: -2400, R: 340, H: 900, s: 2.1, ph: 0.5 }) },
      { name: 'stack 2', frac: 0.44, X0: 10200, dir: 1, build: stack(T, M, { lz: 2600, R: 420, H: 1500, s: 3.3, ph: 1.7 }) },
      { name: 'stack 3', frac: 0.44, X0: 7300, dir: 1, build: stack(T, M, { lz: 1500, R: 240, H: 620, s: 4.4, ph: 2.9 }) },
      { name: 'stack 4', frac: 0.44, X0: 12000, dir: 1, build: stack(T, M, { lz: -900, R: 520, H: 1800, s: 5.5, ph: 4.1 }) },
      { name: 'headland B', frac: 0.78, X0: 13200, dir: 1, build: headland(T, M, { HL: 2400, H: 2100, s: 4.1, pools: true, caves: [{ lz: 300, w: 380, h: 240 }] }) }
    ];
    specs.forEach(function (s) { place(ctx, T, AR, free, s, G); });

    if (typeof ctx.addAnimated === 'function') ctx.addAnimated(function (t) {
      M.foamStrip.opacity = 0.72 + 0.18 * Math.sin(t * 1.4);
      if (M.stripTex) M.stripTex.offset.x = (t * 0.035) % 1;
      M.foamRing.opacity = 0.7 + 0.2 * Math.sin(t * 1.9);
      M.pool.emissiveIntensity = 0.18 + 0.12 * Math.sin(t * 2.3);
      for (var r = 0; r < G.rings.length; r++) {
        var m = G.rings[r];
        m.scale.setScalar(1 + 0.06 * Math.sin(t * 1.25 + m.userData.ph));
      }
    });

    return function () {
      G.disp.forEach(function (g) { try { g.dispose(); } catch (e) {} });
      G.disp.length = 0; G.rings.length = 0;
      M.texs.forEach(function (t) { try { t.dispose(); } catch (e) {} });
      ['rockMap', 'rock', 'back', 'foamStrip', 'foamRing', 'pool'].forEach(function (k) { try { M[k].dispose(); } catch (e) {} });
    };
  }
})();
