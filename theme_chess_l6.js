/* GRAND CHESSBOARD - detail layer 6: floating board islands. Wraps the base theme 'chess'.
   Six huge checkered boards hang at different heights and tilts: chamfered marble and ebony squares with per-square
   tint, thick beveled walnut or carrara frames, brass inlay lines and corner studs, gold engraved file letters
   (A-H) and rank numbers (1-8) on the rims, a stone plinth and a tapered rocky keel underneath, and a mid-game
   scatter of ivory and ebony pieces (a few toppled). Three boards are cracked: missing squares, sunken tilted
   neighbours, a broken rim, and static fallen squares and shards below. Everything is baked into a handful of merged
   or instanced draws (about 9). Placement: every board and all of its debris sit at least 2600 units (XZ) from every
   path point (checked against ALL points), and are never placed over the course. Static, fully disposed. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'chess') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('chess l6', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  /* lathe profiles [radius, height] and their height in profile units */
  var PROF = {
    pawn:   { H: 0.92, p: [[0, 0], [0.42, 0], [0.45, 0.04], [0.40, 0.09], [0.22, 0.15], [0.15, 0.4], [0.2, 0.46], [0.27, 0.5], [0.18, 0.55], [0.2, 0.62], [0.18, 0.72], [0.13, 0.84], [0.06, 0.91], [0, 0.92]], hh: 1.15 },
    rook:   { H: 2.2, p: [[0, 0], [0.9, 0], [1.0, 0.15], [0.8, 0.35], [0.62, 0.6], [0.6, 1.8], [0.84, 1.95], [0.84, 2.2], [0.5, 2.2], [0.5, 2.1], [0, 2.1]], hh: 1.4 },
    bishop: { H: 3.1, p: [[0, 0], [0.9, 0], [1.0, 0.15], [0.8, 0.35], [0.5, 0.75], [0.34, 1.3], [0.55, 1.45], [0.4, 1.6], [0.52, 2.05], [0.42, 2.5], [0.2, 2.85], [0.2, 2.95], [0.1, 3.05], [0, 3.1]], hh: 1.8 },
    queen:  { H: 3.5, p: [[0, 0], [0.9, 0], [1.0, 0.15], [0.8, 0.35], [0.5, 0.8], [0.36, 1.8], [0.7, 2.0], [0.8, 2.4], [0.95, 3.0], [0.7, 3.1], [0.45, 3.0], [0.3, 3.2], [0.22, 3.35], [0, 3.5]], hh: 2.05 },
    king:   { H: 3.3, p: [[0, 0], [0.9, 0], [1.0, 0.15], [0.8, 0.35], [0.55, 0.8], [0.4, 1.8], [0.72, 2.05], [0.8, 2.4], [0.58, 2.7], [0.52, 3.0], [0.3, 3.2], [0, 3.3]], hh: 2.3, cross: true }
  };

  function build(ctx) {
    var T = ctx.THREE || window.THREE, path = ctx.path || [], NP = path.length;
    if (!T || NP < 8) return null;
    var PI = Math.PI, TAU = PI * 2, rnd = ctx.rnd || Math.random, k, q;
    var PX = new Float64Array(NP), PY = new Float64Array(NP), PZ = new Float64Array(NP);
    for (i = 0; i < NP; i++) { PX[i] = path[i].p[0]; PY[i] = path[i].p[1]; PZ[i] = path[i].p[2]; }
    var objs = [], disp = [];
    function keep(o) { disp.push(o); return o; }
    function add(o) { objs.push(o); ctx.add(o); return o; }

    function clearOf(x, z, R) {
      var R2 = R * R;
      for (var s = 0; s < NP; s++) { var dx = x - PX[s], dz = z - PZ[s]; if (dx * dx + dz * dz < R2) return false; }
      return true;
    }
    function nearest(x, z) {
      var best = 0, bd = 1e30;
      for (var s = 0; s < NP; s++) { var dx = x - PX[s], dz = z - PZ[s], d = dx * dx + dz * dz; if (d < bd) { bd = d; best = s; } }
      return best;
    }
    var boardsXZ = [], lmSpheres = [];
    if (ctx.scene) ctx.scene.children.forEach(function (c) {
      if (!c.isMesh || !c.geometry) return;
      if (c.userData && c.userData.chessL1) {
        c.geometry.computeBoundingSphere();
        var bs = c.geometry.boundingSphere;
        if (bs) lmSpheres.push({ x: bs.center.x, z: bs.center.z, r: bs.radius });
      } else if (c.geometry.type === 'BoxGeometry' && c.geometry.parameters && c.geometry.parameters.width === 5600) {
        boardsXZ.push({ x: c.position.x, z: c.position.z });
      }
    });
    function blocked(x, z, pad) {
      var j;
      for (j = 0; j < boardsXZ.length; j++) if (Math.abs(boardsXZ[j].x - x) < 2800 + pad && Math.abs(boardsXZ[j].z - z) < 2800 + pad) return true;
      for (j = 0; j < lmSpheres.length; j++) {
        var dx = lmSpheres[j].x - x, dz = lmSpheres[j].z - z, rr = lmSpheres[j].r + pad;
        if (dx * dx + dz * dz < rr * rr) return true;
      }
      return false;
    }

    /* ---------- tiny helpers: matrices, baking, merging ---------- */
    var _p = new T.Vector3(), _q = new T.Quaternion(), _s = new T.Vector3(), _e = new T.Euler();
    function MX(x, y, z, rx, ry, rz, sx, sy, sz, ord) {
      _p.set(x, y, z); _e.set(rx || 0, ry || 0, rz || 0, ord || 'YXZ'); _q.setFromEuler(_e);
      _s.set(sx == null ? 1 : sx, sy == null ? 1 : sy, sz == null ? 1 : sz);
      return new T.Matrix4().compose(_p, _q, _s);
    }
    function bake(bucket, geo, m) {
      var g = geo.index ? geo.toNonIndexed() : geo.clone();
      g.applyMatrix4(m); bucket.push(g);
    }
    function finalize(bucket) {
      var n = 0, j;
      for (j = 0; j < bucket.length; j++) n += bucket[j].attributes.position.count;
      var P = new Float32Array(n * 3), N = new Float32Array(n * 3), U = new Float32Array(n * 2), o = 0;
      for (j = 0; j < bucket.length; j++) {
        var g = bucket[j], c = g.attributes.position.count;
        P.set(g.attributes.position.array, o * 3);
        if (g.attributes.normal) N.set(g.attributes.normal.array, o * 3);
        if (g.attributes.uv) U.set(g.attributes.uv.array, o * 2);
        o += c; g.dispose();
      }
      bucket.length = 0;
      var G = keep(new T.BufferGeometry());
      G.setAttribute('position', new T.BufferAttribute(P, 3));
      G.setAttribute('normal', new T.BufferAttribute(N, 3));
      G.setAttribute('uv', new T.BufferAttribute(U, 2));
      G.computeBoundingSphere();
      return n ? G : null;
    }
    function centered(g) { g.computeBoundingBox(); var c = new T.Vector3(); g.boundingBox.getCenter(c); g.translate(-c.x, -c.y, -c.z); return g; }
    function bevBox(len, wid, hgt, bs) {
      var sh = new T.Shape(), a = (len - 2 * bs) / 2, b = (wid - 2 * bs) / 2;
      sh.moveTo(-a, -b); sh.lineTo(a, -b); sh.lineTo(a, b); sh.lineTo(-a, b); sh.closePath();
      var g = new T.ExtrudeGeometry(sh, { depth: hgt - 2 * bs, bevelEnabled: true, bevelThickness: bs, bevelSize: bs, bevelSegments: 2, curveSegments: 1 });
      g.rotateX(-PI / 2); return centered(g);
    }
    function canvasTex(draw, w, h, rep) {
      try {
        var c = document.createElement('canvas'); c.width = w; c.height = h;
        var g = c.getContext('2d'); if (!g) return null;
        draw(g, w, h);
        var tx = keep(new T.CanvasTexture(c)); tx.colorSpace = T.SRGBColorSpace;
        if (rep) { tx.wrapS = tx.wrapT = T.RepeatWrapping; tx.repeat.set(rep[0], rep[1]); }
        tx.anisotropy = 4; return tx;
      } catch (e) { return null; }
    }
    function R(a, b) { return a + rnd() * (b - a); }

    /* ---------- procedural textures ---------- */
    function veins(g, w, h, n, col, wmax, alpha) {
      for (var v = 0; v < n; v++) {
        var x0 = rnd() * w, y0 = rnd() * h; g.beginPath(); g.moveTo(x0, y0);
        for (var sg = 0; sg < 5; sg++) { x0 += R(-0.28, 0.28) * w; y0 += R(-0.28, 0.28) * h; g.quadraticCurveTo(x0 + R(-60, 60), y0 + R(-60, 60), x0, y0); }
        g.strokeStyle = col; g.globalAlpha = alpha * R(0.4, 1); g.lineWidth = R(0.6, wmax); g.stroke();
      }
      g.globalAlpha = 1;
    }
    function speckle(g, w, h, n, col, a) {
      g.fillStyle = col;
      for (var v = 0; v < n; v++) { g.globalAlpha = R(0.02, a); g.fillRect(rnd() * w, rnd() * h, R(1, 3), R(1, 3)); }
      g.globalAlpha = 1;
    }
    var texLight = canvasTex(function (g, w, h) {
      var gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#f6f2ea'); gr.addColorStop(1, '#e9e3d6');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      veins(g, w, h, 9, '#9ea3ab', 3, 0.45); veins(g, w, h, 16, '#c8c2b4', 1.4, 0.5); speckle(g, w, h, 500, '#8a8478', 0.12);
    }, 256, 256, [0.01, 0.01]);
    var texDark = canvasTex(function (g, w, h) {
      var gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, '#1d1b1b'); gr.addColorStop(1, '#2a2625');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      veins(g, w, h, 8, '#8b8680', 1.8, 0.35); veins(g, w, h, 12, '#4e4a46', 1.2, 0.5); speckle(g, w, h, 400, '#9a9590', 0.1);
    }, 256, 256, [0.01, 0.01]);
    var texWood = canvasTex(function (g, w, h) {
      var gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#6b4125'); gr.addColorStop(0.5, '#7b4c2c'); gr.addColorStop(1, '#5e3820');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      for (var y = 0; y < h; y += 2) { g.fillStyle = (rnd() < 0.5 ? 'rgba(30,14,6,' : 'rgba(210,150,90,') + R(0.03, 0.16).toFixed(3) + ')'; g.fillRect(0, y + Math.sin(y * 0.05) * 2, w, R(1, 3)); }
      for (var kn = 0; kn < 4; kn++) { var kx = rnd() * w, ky = rnd() * h; for (var rr = 22; rr > 2; rr -= 4) { g.strokeStyle = 'rgba(25,10,4,0.16)'; g.lineWidth = 1.4; g.beginPath(); g.ellipse(kx, ky, rr * 2.4, rr * 0.8, 0, 0, TAU); g.stroke(); } }
      speckle(g, w, h, 300, '#2a140a', 0.12);
    }, 256, 256, [0.0016, 0.0016]);
    var texCarrara = canvasTex(function (g, w, h) {
      g.fillStyle = '#efece4'; g.fillRect(0, 0, w, h);
      veins(g, w, h, 12, '#8b9098', 3.2, 0.5); veins(g, w, h, 18, '#b9b3a2', 1.6, 0.5); speckle(g, w, h, 600, '#80796c', 0.1);
    }, 256, 256, [0.0016, 0.0016]);
    var texRock = canvasTex(function (g, w, h) {
      g.fillStyle = '#6d6862'; g.fillRect(0, 0, w, h);
      for (var b = 0; b < 160; b++) { g.fillStyle = 'rgba(' + (rnd() < 0.5 ? '30,26,24,' : '170,160,148,') + R(0.04, 0.18).toFixed(3) + ')'; g.beginPath(); g.ellipse(rnd() * w, rnd() * h, R(6, 40), R(4, 22), rnd() * PI, 0, TAU); g.fill(); }
      veins(g, w, h, 6, '#2c2724', 1.6, 0.4); speckle(g, w, h, 600, '#d6cdbd', 0.12);
    }, 256, 256, [2, 2]);
    /* engraved gold lettering atlas: rows = letters, letters reversed, numbers, numbers reversed */
    var LET = 'ABCDEFGH';
    var texLet = canvasTex(function (g, w, h) {
      g.clearRect(0, 0, w, h); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = 'bold 92px Georgia, "Times New Roman", serif';
      for (var row = 0; row < 4; row++) for (var c = 0; c < 8; c++) {
        var t = row === 0 ? LET[c] : row === 1 ? LET[7 - c] : row === 2 ? String(c + 1) : String(8 - c);
        var x = (c + 0.5) * 128, y = row * 128 + 66;
        g.fillStyle = 'rgba(20,10,4,0.9)'; g.fillText(t, x - 2.5, y - 2.5);
        g.fillStyle = 'rgba(255,240,200,0.85)'; g.fillText(t, x + 1.5, y + 1.5);
        var gr = g.createLinearGradient(0, y - 40, 0, y + 40); gr.addColorStop(0, '#f6d77a'); gr.addColorStop(1, '#b98a2e');
        g.fillStyle = gr; g.fillText(t, x, y);
      }
    }, 1024, 512, null);

    /* ---------- materials ---------- */
    var mTileL = keep(new T.MeshPhysicalMaterial({ color: 0xffffff, map: texLight, roughness: 0.22, clearcoat: 0.55, clearcoatRoughness: 0.1, envMapIntensity: 1.2 }));
    var mTileD = keep(new T.MeshPhysicalMaterial({ color: 0xffffff, map: texDark, roughness: 0.18, clearcoat: 0.7, clearcoatRoughness: 0.08, envMapIntensity: 1.2 }));
    var mWood = keep(new T.MeshPhysicalMaterial({ color: 0xffffff, map: texWood, roughness: 0.42, clearcoat: 0.45, clearcoatRoughness: 0.2, envMapIntensity: 1.0 }));
    var mCarr = keep(new T.MeshPhysicalMaterial({ color: 0xffffff, map: texCarrara, roughness: 0.16, clearcoat: 0.6, clearcoatRoughness: 0.1, envMapIntensity: 1.2 }));
    var mBrass = keep(new T.MeshStandardMaterial({ color: 0xd9b24f, roughness: 0.28, metalness: 0.85, envMapIntensity: 1.3 }));
    var mRock = keep(new T.MeshStandardMaterial({ color: 0xffffff, map: texRock, roughness: 0.9, metalness: 0, flatShading: true, envMapIntensity: 0.6 }));
    var mIvory = keep(new T.MeshPhysicalMaterial({ color: 0xf2e8d2, roughness: 0.3, clearcoat: 0.5, clearcoatRoughness: 0.12, envMapIntensity: 1.1 }));
    var mEbony = keep(new T.MeshPhysicalMaterial({ color: 0x1d1a19, roughness: 0.22, clearcoat: 0.7, clearcoatRoughness: 0.08, envMapIntensity: 1.1 }));
    var mLet = keep(new T.MeshStandardMaterial({ color: 0xffffff, map: texLet, transparent: true, alphaTest: 0.4, roughness: 0.35, metalness: 0.55, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, envMapIntensity: 1.2 }));

    /* ---------- shared templates ---------- */
    var tileGeo = keep((function () {
      var sh = new T.Shape(), a = 46.8 / 1, b = 4.4;   /* outer 98, bevel 2.2 -> flat 93.6 */
      a = 93.6 / 2; sh.moveTo(-a, -a); sh.lineTo(a, -a); sh.lineTo(a, a); sh.lineTo(-a, a); sh.closePath();
      var g = new T.ExtrudeGeometry(sh, { depth: 17.6, bevelEnabled: true, bevelThickness: 2.2, bevelSize: 2.2, bevelSegments: 2, curveSegments: 1 });
      g.rotateX(-PI / 2); return centered(g);
    })());
    var boxGeo = keep(new T.BoxGeometry(1, 1, 1));
    var ballGeo = keep(new T.SphereGeometry(1, 12, 8));
    var lathes = {};
    Object.keys(PROF).forEach(function (kk) {
      lathes[kk] = keep(new T.LatheGeometry(PROF[kk].p.map(function (p) { return new T.Vector2(p[0], p[1]); }), 22));
    });

    /* ---------- instance and bake buckets ---------- */
    var tL = [], tD = [], cL = [], cD = [];
    var bWood = [], bCarr = [], bBrass = [], bRock = [], bLet = [], bIv = [], bEb = [];
    var colTmp = new T.Color();
    function addTile(dark, m, vary) {
      (dark ? tD : tL).push(m);
      var v = vary == null ? 1 : vary;
      if (dark) colTmp.setRGB(R(0.8, 1.15) * v, R(0.8, 1.15) * v, R(0.8, 1.15) * v); else colTmp.setRGB(R(0.88, 1) * v, R(0.86, 0.98) * v, R(0.8, 0.95) * v);
      (dark ? cD : cL).push(colTmp.clone());
    }
    function rockBody(Bw, depth) {
      var g = new T.CylinderGeometry(Bw / 2 * 1.414 * 0.99, Bw * 0.07, depth, 4, 5, false);
      g.rotateY(PI / 4);
      var pa = g.attributes.position, hash = function (x, y, z) { var s = Math.sin(x * 0.0123 + y * 0.0371 + z * 0.0197) * 43758.5453; return s - Math.floor(s); };
      for (var v = 0; v < pa.count; v++) {
        var x = pa.getX(v), y = pa.getY(v), z = pa.getZ(v), t = 1 - (y + depth / 2) / depth;
        if (t < 0.04) continue;
        var f = 1 + (hash(x, y, z) - 0.5) * 0.42 * Math.min(1, t * 2.2);
        pa.setXYZ(v, x * f, y + (hash(z, x, y) - 0.5) * depth * 0.07, z * f);
      }
      return g;
    }

    /* ---------- one board ---------- */
    function makeBoard(spec) {
      var S = spec.S, Bw = 8 * S, Rm = 0.62 * S, T0 = 0.22 * S, topY = 0.14 * S, Hf = 0.48 * S, fy = -0.1 * S;
      var Bm = MX(spec.x, spec.y, spec.z, spec.rx, spec.yaw, spec.rz, 1, 1, 1, 'YXZ');
      function W(m) { return Bm.clone().multiply(m); }
      var fbucket = spec.marble ? bCarr : bWood;
      var broken = spec.broken, hole = {}, missing = {}, near = {}, brokenSide = 0, cx = 0, cr = 0, rad = 0;
      if (broken) {
        brokenSide = rnd() < 0.5 ? 0 : 1;
        cx = 2 + ((rnd() * 4) | 0); cr = brokenSide === 0 ? 7 : 0; rad = spec.crack;
        for (var r = 0; r < 8; r++) for (var c = 0; c < 8; c++) {
          var d = Math.sqrt((c - cx) * (c - cx) + (r - cr) * (r - cr) * 0.8) + R(-0.55, 0.55);
          if (d < rad) missing[r * 8 + c] = 1; else if (d < rad + 1.4) near[r * 8 + c] = 1;
        }
      }
      var fallen = [];
      for (var rr = 0; rr < 8; rr++) for (var cc = 0; cc < 8; cc++) {
        var id = rr * 8 + cc, lx = (cc + 0.5 - 4) * S, lz = (rr + 0.5 - 4) * S, dark = ((cc + rr) & 1) === 1, sc = S / 100;
        if (missing[id]) { fallen.push([lx, lz, dark]); continue; }
        if (near[id]) addTile(dark, W(MX(lx, -T0 / 2 - R(0.02, 0.16) * S, lz, R(-0.1, 0.1), R(-0.3, 0.3), R(-0.1, 0.1), sc, sc, sc)));
        else addTile(dark, W(MX(lx, -T0 / 2, lz, 0, 0, 0, sc, sc, sc)));
      }
      /* falling squares and shards, world space, static */
      var holeW = new T.Vector3(((cx + 0.5 - 4) * S), 0, ((cr + 0.5 - 4) * S)).applyMatrix4(Bm);
      for (var f = 0; f < fallen.length; f++) {
        var dep = R(0.5, 2.6) * S * 1.8, sc2 = S / 100 * R(0.9, 1);
        addTile(fallen[f][2], MX(holeW.x + (fallen[f][0] - (cx + 0.5 - 4) * S) * 0.9 + R(-0.6, 0.6) * S, holeW.y - dep, holeW.z + (fallen[f][1] - (cr + 0.5 - 4) * S) * 0.9 + R(-0.6, 0.6) * S, R(-1, 1), R(0, TAU), R(-1, 1), sc2, sc2, sc2, 'XYZ'));
      }
      if (broken) for (var sh = 0; sh < 7; sh++) {
        var ss = S / 100 * R(0.28, 0.5), dep2 = R(0.2, 2.8) * S * 1.8;
        addTile(rnd() < 0.5, MX(holeW.x + R(-1.6, 1.6) * S, holeW.y - dep2, holeW.z + R(-1.6, 1.6) * S, R(-2, 2), R(0, TAU), R(-2, 2), ss, ss * R(0.7, 1.3), ss * R(0.6, 1.2), 'XYZ'));
      }
      /* frame bars */
      var gapLo = (cx - 1.6 + 0.0) * S - 4 * S, gapHi = (cx + 2.6) * S - 4 * S, half = Bw / 2 + Rm;
      function bar(len, cxl, czl, ry) {
        var g = bevBox(len, Rm, Hf, 0.05 * S); bake(fbucket, g, W(MX(cxl, fy, czl, 0, ry, 0, 1, 1, 1))); g.dispose();
      }
      var segs = [[0, 1], [1, 0]];   /* [z+ bar, z- bar] */
      [1, -1].forEach(function (sgn, bi) {
        var isBroken = broken && brokenSide === bi;
        var zc = sgn * (Bw / 2 + Rm / 2);
        if (!isBroken) bar(Bw + 2 * Rm, 0, zc, 0);
        else {
          var a0 = -half, a1 = gapLo, b0 = gapHi, b1 = half;
          if (a1 - a0 > 0.3 * S) bar(a1 - a0, (a0 + a1) / 2, zc, 0);
          if (b1 - b0 > 0.3 * S) bar(b1 - b0, (b0 + b1) / 2, zc, 0);
          var pl = 1.5 * S, gW = holeW.clone(); gW.x += R(-0.5, 0.5) * S; gW.y -= R(1.2, 2.4) * S; gW.z += R(-0.3, 0.5) * S;
          var cg = bevBox(pl, Rm, Hf, 0.05 * S); bake(fbucket, cg, MX(gW.x, gW.y, gW.z, R(-1, 1), R(0, TAU), R(-1, 1), 1, 1, 1, 'XYZ')); cg.dispose();
        }
      });
      [-1, 1].forEach(function (sgn) {
        var g = bevBox(Bw, Rm, Hf, 0.05 * S); bake(fbucket, g, W(MX(sgn * (Bw / 2 + Rm / 2), fy, 0, 0, PI / 2, 0, 1, 1, 1))); g.dispose();
      });
      /* brass inlay lines on the inner rim edge and corner studs */
      [[0, 1], [0, -1], [1, 0], [-1, 0]].forEach(function (d, di) {
        if (broken && di < 2 && ((di === 0 && brokenSide === 0) || (di === 1 && brokenSide === 1))) return;
        var along = d[0] === 0, off = Bw / 2 + 0.035 * S;
        bake(bBrass, boxGeo, W(MX(d[0] * off, topY + 0.004 * S, d[1] * off, 0, 0, 0, along ? Bw : 0.05 * S, 0.035 * S, along ? 0.05 * S : Bw)));
      });
      [[1, 1], [1, -1], [-1, 1], [-1, -1]].forEach(function (d) {
        bake(bBrass, ballGeo, W(MX(d[0] * (Bw / 2 + Rm - 0.2 * S), topY, d[1] * (Bw / 2 + Rm - 0.2 * S), 0, 0, 0, 0.16 * S, 0.1 * S, 0.16 * S)));
      });
      /* engraved lettering on the four rims */
      var ly = topY + 0.006 * S + 0.05 * S;
      function plane(row, ry, px, pz) {
        var g = new T.PlaneGeometry(Bw, 0.4 * S), uv = g.attributes.uv;
        for (var v = 0; v < uv.count; v++) uv.setY(v, 0.75 - row * 0.25 + uv.getY(v) * 0.25);
        bake(bLet, g, W(MX(px, ly, pz, -PI / 2, ry, 0, 1, 1, 1, 'YXZ'))); g.dispose();
      }
      var off2 = Bw / 2 + Rm / 2 - 0.03 * S;
      if (!(broken && brokenSide === 0)) plane(0, 0, 0, off2);
      if (!(broken && brokenSide === 1)) plane(1, PI, 0, -off2);
      plane(3, -PI / 2, -off2, 0); plane(2, PI / 2, off2, 0);
      /* plinth slab and rocky keel */
      bake(bRock, boxGeo, W(MX(0, -T0 - 0.04 * S, 0, 0, 0, 0, Bw * 1.0, 0.2 * S, Bw * 1.0)));
      var depth = Bw * R(0.62, 0.9), rg = rockBody(Bw, depth);
      bake(bRock, rg, W(MX(0, -T0 - 0.14 * S - depth / 2, 0, 0, R(0, TAU), 0, 1, 1, 1))); rg.dispose();
      if (broken) {   /* a few broken stone chunks hanging off the keel */
        for (var ch = 0; ch < 4; ch++) {
          var cs = R(0.35, 0.8) * S, cg2 = new T.IcosahedronGeometry(cs, 0);
          bake(bRock, cg2, MX(holeW.x + R(-2, 2) * S, holeW.y - R(1.5, 4) * S, holeW.z + R(-2, 2) * S, R(0, 3), R(0, 3), R(0, 3), 1, R(0.6, 1), 1, 'XYZ')); cg2.dispose();
        }
      }
      /* pieces: mid-game scatter */
      var types = ['pawn', 'pawn', 'pawn', 'rook', 'bishop', 'queen', 'king'], used = {}, np = 5 + ((rnd() * 3) | 0), toppled = false;
      for (var pi = 0; pi < np; pi++) {
        var tp = types[(rnd() * types.length) | 0], pr = PROF[tp], pc = 0, pr0 = 0, tries = 0;
        do { pc = (rnd() * 8) | 0; pr0 = (rnd() * 8) | 0; tries++; } while ((missing[pr0 * 8 + pc] || near[pr0 * 8 + pc] || used[pr0 * 8 + pc]) && tries < 30);
        if (tries >= 30) continue;
        used[pr0 * 8 + pc] = 1;
        var kk2 = pr.hh * S / pr.H, lying = !toppled && pi === 1 && pc > 0 && pc < 7 && pr0 > 0 && pr0 < 7, ivory = pr0 >= 4 ? rnd() < 0.78 : rnd() < 0.25;
        var pxl = (pc + 0.5 - 4) * S + R(-0.08, 0.08) * S, pzl = (pr0 + 0.5 - 4) * S + R(-0.08, 0.08) * S;
        var pm = lying ? W(MX(pxl, 0.45 * pr.hh * S / pr.hh * 0.9 + 0.0, pzl, 0, R(0, TAU), PI / 2 - 0.05, kk2, kk2, kk2, 'YXZ')) : W(MX(pxl, 0, pzl, 0, R(0, TAU), 0, kk2, kk2, kk2));
        if (lying) { toppled = true; pm = W(MX(pxl, 0.9 * kk2, pzl, 0, R(0, TAU), PI / 2, kk2, kk2, kk2, 'YXZ')); }
        var bk = ivory ? bIv : bEb;
        bake(bk, lathes[tp], pm);
        if (pr.cross) {
          bake(bk, boxGeo, pm.clone().multiply(MX(0, 3.55, 0, 0, 0, 0, 0.14, 0.62, 0.14)));
          bake(bk, boxGeo, pm.clone().multiply(MX(0, 3.65, 0, 0, 0, 0, 0.42, 0.14, 0.14)));
        } else if (tp === 'queen') {
          for (var cr2 = 0; cr2 < 8; cr2++) { var ca = cr2 / 8 * TAU; bake(bk, ballGeo, pm.clone().multiply(MX(Math.cos(ca) * 0.72, 3.05, Math.sin(ca) * 0.72, 0, 0, 0, 0.12, 0.12, 0.12))); }
        }
      }
    }

    /* ---------- placement ---------- */
    var specs = [
      { S: 380, dy: 1500, broken: false, marble: false },
      { S: 330, dy: 3300, broken: true, marble: true, crack: 2.1 },
      { S: 420, dy: -1300, broken: false, marble: true },
      { S: 300, dy: 4800, broken: true, marble: false, crack: 1.8 },
      { S: 360, dy: 2300, broken: true, marble: false, crack: 2.4 },
      { S: 340, dy: 700, broken: false, marble: true }
    ];
    var placed = [];
    specs.forEach(function (sp) {
      var Bw = 8 * sp.S, Rb = (Bw / 2 + 0.62 * sp.S) * 1.415 + 500, clear = Rb + 2600, got = null;
      for (var tr = 0; tr < 220 && !got; tr++) {
        var pi2 = (rnd() * NP) | 0, a = rnd() * TAU, d = clear + 400 + rnd() * 7500;
        var x = PX[pi2] + Math.cos(a) * d, z = PZ[pi2] + Math.sin(a) * d, ok = true;
        if (!clearOf(x, z, clear) || blocked(x, z, Rb)) continue;
        for (var j = 0; j < placed.length; j++) { var dx = placed[j].x - x, dz = placed[j].z - z, rr = placed[j].r + Rb + 400; if (dx * dx + dz * dz < rr * rr) { ok = false; break; } }
        if (ok) got = { x: x, z: z };
      }
      if (!got) return;
      placed.push({ x: got.x, z: got.z, r: Rb });
      sp.x = got.x; sp.z = got.z; sp.y = PY[nearest(got.x, got.z)] + sp.dy;
      sp.rx = R(-0.28, 0.28); sp.rz = R(-0.28, 0.28); sp.yaw = rnd() * TAU;
      try { makeBoard(sp); } catch (e) { console.error('chess l6 board', e); }
    });

    /* ---------- meshes ---------- */
    function mesh(bucket, mat) {
      var g = finalize(bucket); if (!g) return;
      var m = new T.Mesh(g, mat); m.castShadow = false; m.receiveShadow = false; add(m);
    }
    mesh(bWood, mWood); mesh(bCarr, mCarr); mesh(bBrass, mBrass); mesh(bRock, mRock); mesh(bLet, mLet); mesh(bIv, mIvory); mesh(bEb, mEbony);
    function inst(mats, cols, mat) {
      if (!mats.length) return;
      var im = new T.InstancedMesh(tileGeo, mat, mats.length);
      for (var n = 0; n < mats.length; n++) { im.setMatrixAt(n, mats[n]); im.setColorAt(n, cols[n]); }
      im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.frustumCulled = false; im.castShadow = false; im.receiveShadow = false; add(im);
    }
    inst(tL, cL, mTileL); inst(tD, cD, mTileD);

    return function () {
      objs.forEach(function (o) {
        if (o.parent) o.parent.remove(o);
        if (typeof o.dispose === 'function') { try { o.dispose(); } catch (e) {} }
      });
      objs.length = 0;
      disp.forEach(function (o) { try { o.dispose(); } catch (e) {} });
      disp.length = 0;
    };
  }
})();
