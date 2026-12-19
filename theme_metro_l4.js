/* NEON METROPOLIS - detail layer 4: three modelled HERO landmarks (mid and far distance).
   Wraps the base 'metro' theme (theme_metro.js), so it must load after layers 1-3.
   Everything is procedural three.js geometry with canvas textures (no packs, no build step):
   - STOPPED CLOCK TOWER: a 9000-unit art-deco terminal tower with setback tiers, four glowing clock faces stuck at
     11:58 behind a magenta crack, side wings and a neon belfry ring. Far distance (9500-12500 sideways).
   - LUNA FAIR WHEEL: a 3000-unit Ferris wheel seen face-on from the run, A-frame steel, neon rim, 16 instanced
     gondolas that stay upright while the wheel turns (a quarter of them dead), and a closed marquee. Mid distance
     (5800-7200 sideways).
   - DORMANT REACTOR HALL: three hyperboloid cooling towers with neon crowns, a long hall in front, and slow
     steam plumes. Mid-far distance (8000-11000 sideways).
   Track safety: each hero is a set of XZ footprint circles in its local frame. A placement is accepted only if every
   circle keeps >= CLR (2750) units from EVERY ctx.path point, and heroes keep 4200 units from each other. Nothing is
   placed inside the flight corridor, and nothing is marked noClear.
   Draw calls: roughly 50 for all three heroes together (static parts merged per material, the gondolas are one
   InstancedMesh). Everything created is disposed by the returned disposer. */
(function () {
  'use strict';

  var list = window.ThemePack || [];
  var base = null;
  for (var i = 0; i < list.length; i++) if (list[i].id === 'metro') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx);
    var d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('metro l4', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var CLR = 2750;           /* clearance from every track point to every footprint circle edge (rule is 2600) */
  var FAR = 28000;          /* distance cull for the whole hero */
  var FLOAT_DROP = 2400;    /* hero base sits this far below the course point it was placed beside */

  function build(ctx) {
    var T = ctx.THREE || window.THREE, P = ctx.path, PL = P ? P.length : 0;
    if (!T || !ctx.add || PL < 8) return null;

    var disp = [], objs = [], heroes = [], anims = [], alive = true, seed = 4409, k, n;
    function R() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
    function rr(a, b) { return a + (b - a) * R(); }
    function G(g) { disp.push(g); return g; }
    function MT(m) { disp.push(m); return m; }
    function TX(t) { disp.push(t); return t; }

    /* track XZ arrays for the clearance test */
    var PX = new Float64Array(PL), PZ = new Float64Array(PL), PY = new Float64Array(PL);
    for (k = 0; k < PL; k++) { PX[k] = P[k].p[0]; PY[k] = P[k].p[1]; PZ[k] = P[k].p[2]; }

    /* ---------- canvas helpers */
    function canvas(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
    function rgbStr(c, f) { return 'rgb(' + Math.round(Math.min(1, c[0] * f) * 255) + ',' + Math.round(Math.min(1, c[1] * f) * 255) + ',' + Math.round(Math.min(1, c[2] * f) * 255) + ')'; }
    function mkTex(cv, rx, ry, srgb) {
      var t = TX(new T.CanvasTexture(cv));
      t.wrapS = t.wrapT = T.RepeatWrapping;
      t.repeat.set(Math.max(1, rx | 0), Math.max(1, ry | 0));
      t.anisotropy = 4;
      if (srgb) t.colorSpace = T.SRGBColorSpace;
      return t;
    }

    /* facade: dark grain + window recesses (map) and the same grid with lit windows only (emissive) */
    var FACADE = {}, LIT = [[1, 0.74, 0.4], [0.5, 0.95, 1], [1, 0.42, 0.92], [0.72, 1, 0.8]];
    function facadeCanvas(cols, rows, pal) {
      var key = cols + 'x' + rows + 'p' + pal;
      if (FACADE[key]) return FACADE[key];
      var S = 256, cw = S / cols, ch = S / rows, a = canvas(S, S), b = canvas(S, S), g = a.getContext('2d'), h = b.getContext('2d');
      var gr = g.createLinearGradient(0, 0, 0, S);
      gr.addColorStop(0, '#262b48'); gr.addColorStop(1, '#141629');
      g.fillStyle = gr; g.fillRect(0, 0, S, S);
      h.fillStyle = '#000'; h.fillRect(0, 0, S, S);
      for (var q = 0; q < 420; q++) {
        g.fillStyle = R() < 0.5 ? 'rgba(255,255,255,' + (0.025 + R() * 0.04).toFixed(3) + ')' : 'rgba(0,0,0,' + (0.05 + R() * 0.08).toFixed(3) + ')';
        g.fillRect(R() * S, R() * S, 1 + R() * 2, 1 + R() * 2);
      }
      for (var cx = 0; cx < cols; cx++) {
        for (var cy = 0; cy < rows; cy++) {
          var x0 = cx * cw, y0 = cy * ch, wx = x0 + cw * 0.18, wy = y0 + ch * 0.22, ww = cw * 0.64, wh = ch * 0.52;
          g.fillStyle = '#07080f'; g.fillRect(wx, wy, ww, wh);
          g.fillStyle = 'rgba(170,180,230,0.22)'; g.fillRect(x0 + cw * 0.12, y0 + ch * 0.76, cw * 0.76, Math.max(2, ch * 0.03));
          if (R() < 0.42) {
            var c = LIT[Math.floor(R() * LIT.length) % LIT.length], f = 0.55 + R() * 0.45;
            h.fillStyle = rgbStr(c, f); h.fillRect(wx, wy, ww, wh);
            h.fillStyle = rgbStr(c, 1.0); h.fillRect(wx, wy, ww, Math.max(1, wh * 0.12));
          }
        }
      }
      return (FACADE[key] = { base: a, lit: b });
    }
    function facadeMat(cols, rows, pal, rx, ry, emis, col) {
      var fc = facadeCanvas(cols, rows, pal);
      return MT(new T.MeshStandardMaterial({
        map: mkTex(fc.base, rx, ry, true), color: col || 0xffffff, roughness: 0.6, metalness: 0.25,
        emissive: 0xffffff, emissiveMap: mkTex(fc.lit, rx, ry, true), emissiveIntensity: emis || 1.1
      }));
    }

    /* clock face: cracked dial stuck at 11:58 */
    function clockCanvas() {
      var S = 512, cv = canvas(S, S), g = cv.getContext('2d'), c = S / 2, i2, a2, r1, r2;
      g.fillStyle = '#0c1024'; g.fillRect(0, 0, S, S);
      var rg = g.createRadialGradient(c, c, 40, c, c, c); rg.addColorStop(0, 'rgba(57,243,255,0.10)'); rg.addColorStop(1, 'rgba(57,243,255,0)');
      g.fillStyle = rg; g.fillRect(0, 0, S, S);
      g.strokeStyle = '#39f3ff'; g.lineWidth = 22; g.beginPath(); g.arc(c, c, c - 24, 0, Math.PI * 2); g.stroke();
      g.strokeStyle = 'rgba(230,240,255,0.9)';
      for (i2 = 0; i2 < 12; i2++) {
        a2 = i2 / 12 * Math.PI * 2; r1 = c - 70; r2 = c - (i2 % 3 ? 52 : 40);
        g.lineWidth = i2 % 3 ? 6 : 12;
        g.beginPath(); g.moveTo(c + Math.sin(a2) * r1, c - Math.cos(a2) * r1); g.lineTo(c + Math.sin(a2) * r2, c - Math.cos(a2) * r2); g.stroke();
      }
      g.strokeStyle = 'rgba(255,79,216,0.85)'; g.lineWidth = 5;
      g.beginPath(); g.moveTo(c + 34, c - 130); g.lineTo(c + 62, c - 66); g.lineTo(c + 40, c - 26); g.lineTo(c + 104, c + 34); g.lineTo(c + 92, c + 60); g.stroke();
      return cv;
    }

    /* marquee sign for the wheel */
    function signCanvas() {
      var cv = canvas(1024, 205), g = cv.getContext('2d');
      g.fillStyle = '#0a0a18'; g.fillRect(0, 0, 1024, 205);
      g.strokeStyle = '#39f3ff'; g.lineWidth = 6; g.strokeRect(10, 10, 1004, 185);
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = 'bold 118px "Trebuchet MS", "Helvetica Neue", sans-serif';
      g.shadowColor = '#ff4fd8'; g.shadowBlur = 38; g.fillStyle = '#ffd6f5';
      g.fillText('LUNA FAIR', 512, 84);
      g.shadowBlur = 14; g.shadowColor = '#39f3ff'; g.font = 'bold 40px "Trebuchet MS", sans-serif'; g.fillStyle = '#9ff7ff';
      g.fillText('- CLOSED FOR GOOD -', 512, 166);
      return cv;
    }

    /* ---------- shared materials */
    var M = {};
    M.steel = MT(new T.MeshStandardMaterial({ color: 0x3a3f5c, roughness: 0.42, metalness: 0.78 }));
    M.trim = MT(new T.MeshStandardMaterial({ color: 0xb8bdd9, roughness: 0.3, metalness: 0.85 }));
    M.dark = MT(new T.MeshStandardMaterial({ color: 0x1c1f33, roughness: 0.72, metalness: 0.2 }));
    M.hand = MT(new T.MeshStandardMaterial({ color: 0xe9edff, roughness: 0.35, metalness: 0.5, emissive: 0x6fd8ff, emissiveIntensity: 0.4 }));
    M.gond = MT(new T.MeshLambertMaterial({ color: 0xffffff, emissive: 0x2a1d4a }));
    M.neonCy = MT(new T.MeshBasicMaterial({ color: new T.Color(0.35, 2.4, 2.8) }));
    M.neonMg = MT(new T.MeshBasicMaterial({ color: new T.Color(2.6, 0.45, 2.1) }));
    M.neonAm = MT(new T.MeshBasicMaterial({ color: new T.Color(2.4, 1.5, 0.5) }));

    /* ---------- geometry helpers */
    function mesh(geo, m, x, y, z) { var o = new T.Mesh(geo, m); o.position.set(x || 0, y || 0, z || 0); return o; }
    function V(x, y, z) { return new T.Vector3(x, y, z); }
    /* strut: box of width w between two points; parts are merged later with mergeMesh */
    function strut(a, b, w, parts) {
      var d = new T.Vector3().subVectors(b, a), L = d.length();
      var m = new T.Matrix4(), q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), d.clone().normalize());
      m.compose(new T.Vector3().addVectors(a, b).multiplyScalar(0.5), q, new T.Vector3(1, 1, 1));
      parts.push({ g: G(new T.BoxGeometry(w, L, w)), m: m });
    }
    /* merge several static pieces (each with a matrix) into one mesh with one material */
    function mergeMesh(parts, m) {
      var geos = [], total = 0, q, gg, c;
      for (q = 0; q < parts.length; q++) {
        gg = parts[q].g.index ? parts[q].g.toNonIndexed() : parts[q].g.clone();
        gg.applyMatrix4(parts[q].m); geos.push(gg); total += gg.attributes.position.count;
      }
      var pos = new Float32Array(total * 3), nor = new Float32Array(total * 3), uv = new Float32Array(total * 2), o3 = 0;
      for (q = 0; q < geos.length; q++) {
        gg = geos[q]; c = gg.attributes.position.count;
        pos.set(gg.attributes.position.array, o3 * 3); nor.set(gg.attributes.normal.array, o3 * 3); uv.set(gg.attributes.uv.array, o3 * 2);
        o3 += c; gg.dispose();
      }
      var out = G(new T.BufferGeometry());
      out.setAttribute('position', new T.BufferAttribute(pos, 3));
      out.setAttribute('normal', new T.BufferAttribute(nor, 3));
      out.setAttribute('uv', new T.BufferAttribute(uv, 2));
      return mesh(out, m);
    }
    function ident() { return new T.Matrix4(); }
    function tierMesh(grp, rad, y0, h, emis, pal, cols, rows) {
      var circ = 2 * Math.PI * rad, rx = Math.round(circ / 1760), ry = Math.round(h / 1760);
      grp.add(mesh(G(new T.CylinderGeometry(rad, rad, h, 36)), facadeMat(cols || 8, rows || 8, pal || 0, rx, ry, emis || 1.1), 0, y0 + h / 2, 0));
    }
    function ring(grp, rad, tube, y, m) {
      var o = mesh(G(new T.TorusGeometry(rad, tube, 10, 96)), m, 0, y, 0);
      o.rotation.x = Math.PI / 2; grp.add(o); return o;
    }

    /* ---------- HERO 1: stopped clock tower (far) */
    function heroClock() {
      var grp = new T.Group(), CCY = 4040, FR = 404;
      grp.add(mesh(G(new T.CylinderGeometry(560, 600, 420, 36)), M.dark, 0, 210, 0));          /* plinth */
      tierMesh(grp, 480, 420, 1500, 1.2, 0);                                                   /* tier 1 */
      grp.add(mesh(G(new T.CylinderGeometry(520, 520, 70, 36)), M.trim, 0, 1955, 0));          /* ledge */
      tierMesh(grp, 430, 1990, 1500, 1.2, 0);                                                  /* tier 2 */
      grp.add(mesh(G(new T.CylinderGeometry(400, 400, 1100, 36)), M.steel, 0, CCY, 0));        /* clock stage */
      ring(grp, 430, 12, 4660, M.neonCy);
      grp.add(mesh(G(new T.CylinderGeometry(440, 440, 80, 36)), M.trim, 0, 4630, 0));          /* ledge */
      tierMesh(grp, 330, 4670, 1400, 1.2, 0);                                                  /* tier 3 */
      grp.add(mesh(G(new T.CylinderGeometry(370, 370, 60, 36)), M.trim, 0, 6100, 0));          /* ledge */
      grp.add(mesh(G(new T.CylinderGeometry(300, 300, 700, 8)), M.dark, 0, 6480, 0));          /* belfry */
      ring(grp, 300, 14, 6830, M.neonAm);
      grp.add(mesh(G(new T.CylinderGeometry(6, 300, 2300, 8)), M.trim, 0, 7980, 0));           /* spire */
      var beaconM = MT(new T.MeshBasicMaterial({ color: new T.Color(2.6, 0.45, 2.1) }));
      var beacon = mesh(G(new T.SphereGeometry(90, 16, 12)), beaconM, 0, 9180, 0);
      grp.add(beacon);
      grp.add(mesh(G(new T.CylinderGeometry(8, 8, 240, 6)), M.trim, 0, 9300, 0));

      /* wings: lower office blocks either side of the stage */
      grp.add(mesh(G(new T.BoxGeometry(900, 2200, 1000)), facadeMat(10, 8, 1, 1, 1, 1.0), -1000, 1100, 0));
      grp.add(mesh(G(new T.BoxGeometry(900, 2200, 1000)), facadeMat(10, 8, 1, 1, 1, 1.0), 1000, 1100, 0));
      grp.add(mesh(G(new T.BoxGeometry(980, 120, 1080)), M.trim, -1000, 2260, 0));
      grp.add(mesh(G(new T.BoxGeometry(980, 120, 1080)), M.trim, 1000, 2260, 0));

      /* four clock faces (front one toward the run), each with two hands near 12 */
      var clockTex = mkTex(clockCanvas(), 1, 1, true);
      var clockMat = MT(new T.MeshStandardMaterial({ map: clockTex, emissive: 0xffffff, emissiveMap: clockTex, emissiveIntensity: 0.9, roughness: 0.4, metalness: 0.1 }));
      var faceG = G(new T.CircleGeometry(340, 48));
      var minG = G(new T.BoxGeometry(22, 290, 10)); minG.translate(0, 145, 0);
      var hourG = G(new T.BoxGeometry(34, 190, 12)); hourG.translate(0, 95, 0);
      var faces = [[0, CCY, FR, 0], [FR, CCY, 0, Math.PI / 2], [0, CCY, -FR, Math.PI], [-FR, CCY, 0, -Math.PI / 2]];
      for (var fi = 0; fi < faces.length; fi++) {
        var fa = faces[fi], fg = new T.Group();
        fg.position.set(fa[0], fa[1], fa[2]); fg.rotation.y = fa[3];
        fg.add(mesh(faceG, clockMat, 0, 0, 0));
        var mh = mesh(minG, M.hand, 0, 0, 12); mh.rotation.z = 0.21; fg.add(mh);
        var hh = mesh(hourG, M.hand, 0, 0, 14); hh.rotation.z = 0.02; fg.add(hh);
        grp.add(fg);
      }

      anims.push(function (t) {
        var pulse = 0.6 + 0.4 * Math.sin(t * 2.4);
        beaconM.color.setRGB(2.6 * pulse, 0.45 * pulse, 2.1 * pulse);
      });
      return {
        grp: grp, circles: [{ x: 0, z: 0, r: 620 }, { x: -1000, z: 0, r: 770 }, { x: 1000, z: 0, r: 770 }],
        frac: 0.28, lat: [9500, 12500], rad: 9400
      };
    }

    /* ---------- HERO 2: Luna Fair wheel (mid) */
    function heroWheel() {
      var grp = new T.Group(), HUB = 2600, RR = 1500, GN = 16, parts = [], wheel = new T.Group(), q, a2;
      grp.add(mesh(G(new T.BoxGeometry(1700, 260, 2200)), M.dark, 0, 130, 0));                  /* plinth */

      /* A-frame legs, cross brace and the axle hub, one merged steel mesh */
      strut(V(0, 0, -950), V(0, HUB, 0), 150, parts);
      strut(V(0, 0, 950), V(0, HUB, 0), 150, parts);
      strut(V(0, 1200, -511), V(0, 1200, 511), 70, parts);
      var hubG = G(new T.CylinderGeometry(150, 150, 300, 20)); hubG.rotateX(Math.PI / 2);
      parts.push({ g: hubG, m: new T.Matrix4().makeTranslation(0, HUB, 0) });
      grp.add(mergeMesh(parts, M.steel));

      /* wheel: spokes + rim merged in the wheel's own frame, neon rings outside and inside the rim */
      wheel.position.set(0, HUB, 0);
      var wp = [];
      for (q = 0; q < 12; q++) {
        a2 = q * Math.PI / 6;
        strut(V(0, 0, 0), V(RR * Math.cos(a2), RR * Math.sin(a2), 0), 30, wp);
      }
      wp.push({ g: G(new T.TorusGeometry(RR, 42, 10, 96)), m: ident() });
      wheel.add(mergeMesh(wp, M.steel));
      wheel.add(ring2(RR + 95, 14, M.neonCy));
      wheel.add(ring2(RR - 95, 10, M.neonMg));
      grp.add(wheel);
      function ring2(rad, tube, m) { var o = mesh(G(new T.TorusGeometry(rad, tube, 8, 120)), m, 0, 0, 0); return o; }

      /* gondolas: one InstancedMesh, kept upright (translation only), a quarter of them dead */
      var PALG = [[1, 0.3, 0.85], [0.35, 0.95, 1], [1, 0.75, 0.3], [0.5, 1, 0.6], [0.8, 0.5, 1]];
      var gon = new T.InstancedMesh(G(new T.BoxGeometry(120, 130, 110)), M.gond, GN);
      gon.instanceMatrix.setUsage(T.DynamicDrawUsage);
      gon.frustumCulled = false;
      var gc = new T.Color();
      for (q = 0; q < GN; q++) {
        var cc = PALG[q % PALG.length], dim = (q % 4 === 3) ? 0.14 : 1;
        gon.setColorAt(q, gc.setRGB(cc[0] * dim, cc[1] * dim, cc[2] * dim));
      }
      gon.instanceColor.needsUpdate = true;
      grp.add(gon);
      var M4 = new T.Matrix4();
      function placeGondolas(a) {
        for (var g2 = 0; g2 < GN; g2++) {
          var th = a + g2 * Math.PI * 2 / GN;
          M4.makeTranslation(RR * Math.cos(th), HUB + RR * Math.sin(th) - 150, 0);
          gon.setMatrixAt(g2, M4);
        }
        gon.instanceMatrix.needsUpdate = true;
      }
      placeGondolas(0);

      /* marquee on the plinth front, facing the run */
      var signTex = mkTex(signCanvas(), 1, 1, true);
      grp.add(mesh(G(new T.PlaneGeometry(1500, 300)), MT(new T.MeshBasicMaterial({ map: signTex, color: new T.Color(1.25, 1.25, 1.25) })), 0, 420, 1135));

      anims.push(function (t) {
        var a = t * 0.1;
        wheel.rotation.z = a;
        placeGondolas(a);
      });
      return {
        grp: grp, circles: [{ x: 0, z: 0, r: 1640 }],
        frac: 0.56, lat: [5800, 7200], rad: 1700
      };
    }

    /* ---------- HERO 3: dormant reactor hall (mid-far) */
    function hyperboloid(grp, cx, cz, rb, rn, H) {
      var yn = 0.72 * H, pts = [], N = 30, i2, y, dy, r;
      for (i2 = 0; i2 <= N; i2++) {
        y = H * i2 / N; dy = (y - yn) / yn;
        r = Math.sqrt(rn * rn + (rb * rb - rn * rn) * dy * dy);
        pts.push(new T.Vector2(r, y));
      }
      var rt = pts[N].x;
      var rx = Math.round(2 * Math.PI * ((rb + rn) / 2) / 1760), ry = Math.round(H / 1760);
      var shell = facadeMat(8, 10, 2, rx, ry, 1.2);
      shell.side = T.DoubleSide;
      grp.add(mesh(G(new T.LatheGeometry(pts, 48)), shell, cx, 0, cz));
      grp.add(mesh(G(new T.CylinderGeometry(rb + 40, rb + 70, 120, 40)), M.dark, cx, 60, cz));
      var lip = mesh(G(new T.TorusGeometry(rt, 34, 10, 72)), M.trim, cx, H, cz); lip.rotation.x = Math.PI / 2; grp.add(lip);
      var nr = mesh(G(new T.TorusGeometry(rt + 60, 14, 8, 72)), M.neonCy, cx, H + 20, cz); nr.rotation.x = Math.PI / 2; grp.add(nr);
      return { top: rt, yTop: H };
    }
    function heroReactor() {
      var grp = new T.Group(), A, B, C, steamPts = [], NS = 120, sp, sph, sgeo, i2;
      A = hyperboloid(grp, -900, 0, 760, 430, 4600);
      B = hyperboloid(grp, 700, 300, 620, 360, 3400);
      C = hyperboloid(grp, 1900, -400, 500, 300, 2400);
      /* long hall in front of the towers, toward the run */
      grp.add(mesh(G(new T.BoxGeometry(3200, 600, 900)), facadeMat(12, 4, 2, 2, 1, 0.9), 0, 300, 1100));
      grp.add(mesh(G(new T.BoxGeometry(3300, 60, 980)), M.trim, 0, 630, 1100));
      grp.add(mesh(G(new T.BoxGeometry(3300, 40, 980)), M.dark, 0, 0, 1100));

      /* steam: one Points object, two emitters, updated per frame */
      sp = new Float32Array(NS * 3); sph = new Float32Array(NS * 2);
      var E = [{ x: -900, y: A.yTop + 40, z: 0 }, { x: 700, y: B.yTop + 40, z: 300 }];
      for (i2 = 0; i2 < NS; i2++) { sph[i2 * 2] = R(); sph[i2 * 2 + 1] = i2 % 2; }
      sgeo = G(new T.BufferGeometry());
      sgeo.setAttribute('position', new T.BufferAttribute(sp, 3));
      var smat = MT(new T.PointsMaterial({ color: 0xdfe6ff, size: 420, sizeAttenuation: true, transparent: true, opacity: 0.16, depthWrite: false, fog: true }));
      var steam = new T.Points(sgeo, smat); steam.frustumCulled = false; grp.add(steam);

      anims.push(function (t) {
        for (var s = 0; s < NS; s++) {
          var e = E[sph[s * 2 + 1]], u = (t * 0.07 + sph[s * 2]) % 1, ang = sph[s * 2] * 6.283 + t * 0.1 + u * 1.2, rad = 60 + u * 420;
          sp[s * 3] = e.x + Math.cos(ang) * rad;
          sp[s * 3 + 1] = e.y + u * 2400;
          sp[s * 3 + 2] = e.z + Math.sin(ang) * rad * 0.6;
        }
        sgeo.attributes.position.needsUpdate = true;
      });
      return {
        grp: grp,
        circles: [
          { x: -900, z: 0, r: 845 }, { x: 700, z: 300, r: 705 }, { x: 1900, z: -400, r: 585 }, { x: 0, z: 1100, r: 1740 }
        ],
        frac: 0.82, lat: [8000, 11000], rad: 4000
      };
    }

    /* ---------- build all three heroes in their local frames */
    var builders = [heroClock, heroWheel, heroReactor];
    for (k = 0; k < builders.length; k++) {
      var a0 = anims.length, hb = builders[k]();
      hb.anims = anims.splice(a0);   /* each hero's animation callbacks, only run once the hero is placed */
      heroes.push(hb);
    }
    function freeAll() {
      for (var di = 0; di < disp.length; di++) { try { disp[di].dispose(); } catch (e) {} }
      disp.length = 0;
    }

    /* ---------- placement: every footprint circle must clear every track point */
    function clearOK(h, cx, cz, a) {
      var cs = Math.cos(a), sn = Math.sin(a), c, cc, wx, wz, lim, dx, dz, nn;
      for (c = 0; c < h.circles.length; c++) {
        cc = h.circles[c];
        wx = cx + cc.x * cs + cc.z * sn;
        wz = cz - cc.x * sn + cc.z * cs;
        lim = cc.r + CLR; lim *= lim;
        for (nn = 0; nn < PL; nn++) {
          dx = PX[nn] - wx; dz = PZ[nn] - wz;
          if (dx * dx + dz * dz < lim) return false;
        }
      }
      return true;
    }
    var placed = [];
    for (k = 0; k < heroes.length; k++) {
      var h = heroes[k], spot = null, att;
      /* first pass: near the preferred point of the course; then anywhere; then a wider lateral band (courses fold back) */
      for (att = 0; att < 1800 && !spot; att++) {
        var f = att < 300 ? ((h.frac + (R() - 0.5) * 0.3) % 1 + 1) % 1 : R();
        var idx = Math.max(2, Math.min(PL - 3, Math.floor(f * PL)));
        var pt = P[idx], side = R() < 0.5 ? -1 : 1, lat = rr(h.lat[0], h.lat[1] * (att < 900 ? 1 : 1.6));
        var cx = pt.p[0] + pt.r[0] * lat * side, cz = pt.p[2] + pt.r[2] * lat * side;
        /* local +z points at the run */
        var a = Math.atan2(pt.p[0] - cx, pt.p[2] - cz);
        var far = true, q2;
        for (q2 = 0; q2 < placed.length; q2++) {
          var ddx = placed[q2].cx - cx, ddz = placed[q2].cz - cz;
          if (ddx * ddx + ddz * ddz < 4200 * 4200) { far = false; break; }
        }
        if (far && clearOK(h, cx, cz, a)) spot = { cx: cx, cz: cz, a: a, y: pt.p[1] - FLOAT_DROP };
      }
      if (!spot) continue;
      var g = h.grp;
      g.position.set(spot.cx, spot.y, spot.cz);
      g.rotation.y = spot.a;
      g.userData.rad = h.rad;
      ctx.add(g);
      objs.push(g);
      placed.push({ cx: spot.cx, cz: spot.cz });
      for (var ha = 0; ha < h.anims.length; ha++) anims.push(h.anims[ha]);
    }
    if (!objs.length) { freeAll(); return null; }

    /* ---------- one animation callback; distance cull every 12 frames */
    var frame = 0;
    ctx.addAnimated(function (t) {
      if (!alive) return;
      for (var ai = 0; ai < anims.length; ai++) anims[ai](t);
      if ((frame++ % 12) !== 0 || !ctx.camera) return;
      var cp = ctx.camera.position;
      for (var oi = 0; oi < objs.length; oi++) {
        var o = objs[oi];
        o.visible = o.position.distanceTo(cp) - (o.userData.rad || 0) < FAR;
      }
    });

    return function () {
      alive = false;
      for (var oi = 0; oi < objs.length; oi++) { if (objs[oi].parent) objs[oi].parent.remove(objs[oi]); }
      objs.length = 0;
      freeAll();
      anims.length = 0;
    };
  }
})();
