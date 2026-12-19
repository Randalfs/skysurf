/* GRAND CHESSBOARD - detail layer 7: storytelling vignettes. Wraps the theme 'chess' (load after theme_chess.js and
   the other chess layers). Ten hand-composed scenes, each on its own stone dais or rug, facing the course:
     - CHECKMATE: a fallen black king on its side on a walnut-framed marble board, white queen and bishop standing over him,
       a hand-lettered "Qh7#" sign leaning on the frame
     - CAPTURED: a felt-lined walnut tray heaped with tumbled white and black pieces
     - CHESS CLOCK: a giant brass-bezelled two-dial tournament clock with readable faces, a fallen flag and push buttons
     - SCORE SHEETS: a writing table with a stack of readable score sheets, a clipboard, a giant pencil and opening books
     - TROPHY: a gold cup with a knight finial on a stepped marble plinth with engraved plaque, laurel and medals
     - SCULPTOR: a marble block with a knight half-carved out of it, ladder, bench with maquette, mallet, chisels, stone chips
   Everything is baked (merged) into one geometry per material, so the whole layer is about 25 draw calls.
   Placement rule: scene centres sit at least 4500 units (XZ) from EVERY path point (footprints are under 2000 radius, so
   nothing comes within 2600 of the course), never on a board or layer-1 landmark, and are never marked noClear.
   y is the floor height beside the nearest path point. Everything created is disposed by the returned function. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'chess') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('chess l7', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  /* lathe profiles, unit height about 1, origin at the foot */
  var PROF = {
    pawn: [[0, 0], [.34, 0], [.36, .06], [.28, .12], [.2, .2], [.12, .4], [.2, .46], [.2, .5], [.12, .54], [.15, .62], [.18, .72], [.16, .8], [.09, .86], [0, .88]],
    rook: [[0, 0], [.38, 0], [.4, .07], [.3, .16], [.23, .22], [.22, .62], [.33, .7], [.33, .88], [.25, .88], [.25, .8], [.1, .8], [.1, .88], [0, .88]],
    bishop: [[0, 0], [.36, 0], [.38, .07], [.27, .15], [.14, .32], [.1, .5], [.21, .58], [.21, .64], [.17, .68], [.19, .78], [.15, .92], [.07, 1.0], [0, 1.02]],
    queen: [[0, 0], [.4, 0], [.42, .07], [.31, .16], [.17, .4], [.14, .8], [.27, .92], [.31, 1.0], [.2, 1.04], [.2, 1.1], [.09, 1.1], [0, 1.12]],
    king: [[0, 0], [.42, 0], [.44, .07], [.33, .16], [.18, .4], [.15, .85], [.29, .98], [.33, 1.04], [.22, 1.08], [.2, 1.12], [0, 1.14]],
    cup: [[0, 0], [.3, 0], [.33, .05], [.21, .1], [.08, .16], [.07, .34], [.15, .38], [.1, .43], [.2, .5], [.42, .74], [.5, 1.0], [.46, 1.0], [.38, .76], [.16, .54], [0, .52]],
    lid: [[0, 0], [.5, 0], [.46, .06], [.24, .16], [.1, .26], [0, .3]]
  };
  var MOVES = ['e4 e5', 'Nf3 Nc6', 'Bb5 a6', 'Ba4 Nf6', 'O-O Be7', 'Re1 b5', 'Bb3 d6', 'c3 O-O', 'h3 Nb8', 'd4 Nbd7', 'c4 c6', 'Nc3 Qc7',
    'Bg5 h6', 'Bh4 g5', 'Bg3 Nh5', 'Nxe5 dxe5', 'Qh5 Nxg3', 'fxg3 Bf6', 'Rxf6 Nxf6', 'Qxf7 Rxf7'];

  function build(ctx) {
    var T = ctx.THREE || window.THREE, path = ctx.path || [], NP = path.length;
    if (!T || NP < 8) return null;
    var PI = Math.PI, TAU = PI * 2, FLOOR_OFF = -2300, CENTER_R = 4500;
    var rnd = ctx.rnd || Math.random, k;
    var PX = new Float64Array(NP), PY = new Float64Array(NP), PZ = new Float64Array(NP);
    for (i = 0; i < NP; i++) { PX[i] = path[i].p[0]; PY[i] = path[i].p[1]; PZ[i] = path[i].p[2]; }
    var objs = [], disp = [], live = true;
    function keep(o) { if (o) disp.push(o); return o; }
    function add(o) { objs.push(o); ctx.add(o); return o; }

    /* deterministic rng so the vignettes are always the same composition */
    var seed = 20517;
    function srnd() { seed = (seed + 0x6D2B79F5) | 0; var t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
    function sr(a, b) { return a + srnd() * (b - a); }

    /* ---------- placement helpers (all path points checked) ---------- */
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
      var q;
      for (q = 0; q < boardsXZ.length; q++) if (Math.abs(boardsXZ[q].x - x) < 2800 + pad && Math.abs(boardsXZ[q].z - z) < 2800 + pad) return true;
      for (q = 0; q < lmSpheres.length; q++) {
        var dx = lmSpheres[q].x - x, dz = lmSpheres[q].z - z, rr2 = lmSpheres[q].r + pad;
        if (dx * dx + dz * dz < rr2 * rr2) return true;
      }
      return false;
    }
    var placed = [];
    function pickSpot() {
      for (var tr = 0; tr < 90; tr++) {
        var pi = (rnd() * NP) | 0, a = rnd() * TAU, d = CENTER_R + 200 + rnd() * 5200;
        var x = PX[pi] + Math.cos(a) * d, z = PZ[pi] + Math.sin(a) * d, ok = true, q;
        if (!clearOf(x, z, CENTER_R) || blocked(x, z, 2000)) continue;
        for (q = 0; q < placed.length; q++) { var ex = placed[q][0] - x, ez = placed[q][1] - z; if (ex * ex + ez * ez < 4200 * 4200) { ok = false; break; } }
        if (ok) { placed.push([x, z]); return { x: x, z: z }; }
      }
      return null;
    }

    /* ---------- procedural canvas textures ---------- */
    function canvasTex(w, h, draw, repeat) {
      try {
        var c = document.createElement('canvas'); c.width = w; c.height = h;
        var g = c.getContext('2d'); if (!g) return null;
        draw(g, w, h);
        var tx = keep(new T.CanvasTexture(c)); tx.colorSpace = T.SRGBColorSpace;
        if (repeat) { tx.wrapS = tx.wrapT = T.RepeatWrapping; }
        try { tx.anisotropy = 4; } catch (e) {}
        return tx;
      } catch (e) { return null; }
    }
    function speckle(g, w, h, n, light, dark) {
      for (var q = 0; q < n; q++) {
        g.fillStyle = srnd() < 0.5 ? light : dark;
        g.fillRect(srnd() * w, srnd() * h, 1 + srnd() * 1.5, 1 + srnd() * 1.5);
      }
    }
    function veins(g, w, h, n, col, wid) {
      g.lineCap = 'round';
      for (var q = 0; q < n; q++) {
        var x0 = srnd() * w, y0 = srnd() * h;
        g.beginPath(); g.moveTo(x0, y0);
        g.bezierCurveTo(x0 + sr(-90, 90), y0 + sr(20, 90), x0 + sr(-90, 90), y0 + sr(60, 160), x0 + sr(-60, 60), y0 + sr(120, 240));
        g.strokeStyle = col; g.globalAlpha = 0.16; g.lineWidth = wid * 3.2; g.stroke();
        g.globalAlpha = 0.5; g.lineWidth = wid * (0.4 + srnd()); g.stroke();
        g.globalAlpha = 1;
      }
    }
    function marbleTex(baseC, veinC, nv, grit) {
      return canvasTex(256, 256, function (g, w, h) {
        var gr = g.createLinearGradient(0, 0, w, h); gr.addColorStop(0, baseC); gr.addColorStop(1, baseC);
        g.fillStyle = gr; g.fillRect(0, 0, w, h);
        for (var q = 0; q < 14; q++) { g.fillStyle = 'rgba(255,255,255,' + (0.025 + srnd() * 0.04) + ')'; g.beginPath(); g.arc(srnd() * w, srnd() * h, 30 + srnd() * 70, 0, TAU); g.fill(); }
        veins(g, w, h, nv, veinC, 1.4);
        speckle(g, w, h, grit, 'rgba(255,255,255,0.35)', 'rgba(60,55,50,0.28)');
      }, true);
    }
    function woodTex(baseC, lineC, planks) {
      return canvasTex(256, 256, function (g, w, h) {
        g.fillStyle = baseC; g.fillRect(0, 0, w, h);
        for (var y = 0; y < h; y += 2) {
          g.strokeStyle = lineC; g.globalAlpha = 0.05 + srnd() * 0.16; g.lineWidth = 1 + srnd() * 1.2;
          g.beginPath(); var ph = srnd() * 6, am = 1 + srnd() * 3;
          for (var x = 0; x <= w; x += 16) { var yy = y + Math.sin(x * 0.04 + ph) * am; if (x === 0) g.moveTo(x, yy); else g.lineTo(x, yy); }
          g.stroke();
        }
        g.globalAlpha = 1;
        for (var q = 0; q < 2; q++) {
          var kx = srnd() * w, ky = srnd() * h;
          for (var r = 0; r < 4; r++) { g.strokeStyle = lineC; g.globalAlpha = 0.25; g.lineWidth = 1.4; g.beginPath(); g.ellipse(kx, ky, 18 - r * 4, 7 - r * 1.4, 0, 0, TAU); g.stroke(); }
          g.globalAlpha = 1;
        }
        if (planks) { g.fillStyle = 'rgba(20,10,4,0.7)'; for (var p = 0; p < 4; p++) g.fillRect(0, p * (h / 4), w, 2); }
      }, true);
    }
    function feltTex(baseC) {
      return canvasTex(128, 128, function (g, w, h) {
        g.fillStyle = baseC; g.fillRect(0, 0, w, h);
        speckle(g, w, h, 5000, 'rgba(255,255,255,0.10)', 'rgba(0,0,0,0.16)');
      }, true);
    }
    var boardTexM = canvasTex(512, 512, function (g, w, h) {
      var n = 8, sz = w / n, x, y, q;
      for (y = 0; y < n; y++) for (x = 0; x < n; x++) {
        var lt = (x + y) % 2 === 0;
        g.fillStyle = lt ? '#efe7d4' : '#4a423a'; g.fillRect(x * sz, y * sz, sz, sz);
        g.save(); g.beginPath(); g.rect(x * sz, y * sz, sz, sz); g.clip();
        veins(g, w, h, 0, '#000', 1);
        for (q = 0; q < 2; q++) {
          var vx = x * sz + srnd() * sz, vy = y * sz + srnd() * sz;
          g.strokeStyle = lt ? 'rgba(120,110,100,0.5)' : 'rgba(210,200,185,0.28)'; g.lineWidth = 1 + srnd();
          g.beginPath(); g.moveTo(vx, vy); g.bezierCurveTo(vx + sr(-30, 30), vy + 20, vx + sr(-30, 30), vy + 40, vx + sr(-20, 20), vy + sr(40, 90)); g.stroke();
        }
        g.restore();
        g.strokeStyle = 'rgba(0,0,0,0.25)'; g.lineWidth = 1; g.strokeRect(x * sz + 0.5, y * sz + 0.5, sz - 1, sz - 1);
      }
    });
    var paperTexM = canvasTex(512, 720, function (g, w, h) {
      g.fillStyle = '#f4ecd6'; g.fillRect(0, 0, w, h);
      speckle(g, w, h, 1400, 'rgba(255,255,255,0.4)', 'rgba(120,100,60,0.18)');
      g.fillStyle = '#2b2620'; g.font = 'bold 26px Georgia, serif'; g.textAlign = 'center'; g.fillText('SCORE SHEET', w / 2, 40);
      g.font = '14px Georgia, serif'; g.textAlign = 'left';
      g.fillText('White: A. Morphy', 30, 66); g.fillText('Black: Duke of Brunswick', 270, 66);
      g.strokeStyle = '#6a5d48'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(24, 78); g.lineTo(w - 24, 78); g.stroke();
      g.font = 'bold 15px Georgia, serif'; g.fillText('No.', 30, 100); g.fillText('WHITE', 100, 100); g.fillText('BLACK', 300, 100);
      g.font = 'italic 19px "Comic Sans MS", "Segoe Print", cursive'; g.fillStyle = '#1d2a55';
      for (var r = 0; r < MOVES.length; r++) {
        var y = 126 + r * 29, mv = MOVES[r].split(' ');
        g.strokeStyle = 'rgba(100,90,70,0.35)'; g.lineWidth = 1; g.beginPath(); g.moveTo(24, y + 8); g.lineTo(w - 24, y + 8); g.stroke();
        g.fillStyle = '#6a5d48'; g.font = '13px Georgia, serif'; g.fillText(String(r + 1), 34, y);
        g.fillStyle = '#1d2a55'; g.font = 'italic 20px "Segoe Print", "Bradley Hand", cursive'; g.fillText(mv[0], 100, y); g.fillText(mv[1] || '', 300, y);
      }
      g.strokeStyle = '#6a5d48'; g.beginPath(); g.moveTo(88, 84); g.lineTo(88, h - 40); g.moveTo(288, 84); g.lineTo(288, h - 40); g.stroke();
      g.fillStyle = '#7a1c1c'; g.font = 'bold 22px Georgia, serif'; g.fillText('1 - 0', 400, h - 50);
    });
    function plaqueTex(t1, t2, bg, fg, w, h) {
      return canvasTex(w || 512, h || 160, function (g, W, H) {
        var gr = g.createLinearGradient(0, 0, 0, H); gr.addColorStop(0, bg[0]); gr.addColorStop(1, bg[1]);
        g.fillStyle = gr; g.fillRect(0, 0, W, H);
        g.strokeStyle = fg; g.lineWidth = 4; g.strokeRect(10, 10, W - 20, H - 20);
        g.lineWidth = 1.5; g.strokeRect(18, 18, W - 36, H - 36);
        g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
        g.font = 'bold ' + (t2 ? H * 0.34 : H * 0.42) + 'px Georgia, serif'; g.fillText(t1, W / 2, t2 ? H * 0.38 : H / 2);
        if (t2) { g.font = 'italic ' + H * 0.2 + 'px Georgia, serif'; g.fillText(t2, W / 2, H * 0.72); }
      });
    }
    function clockTex(hr, mn, flagFell) {
      return canvasTex(512, 512, function (g, w, h) {
        var cx = w / 2, cy = h / 2, q;
        g.fillStyle = '#f6f0de'; g.beginPath(); g.arc(cx, cy, 250, 0, TAU); g.fill();
        var gr = g.createRadialGradient(cx, cy, 120, cx, cy, 250); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(120,95,50,0.28)');
        g.fillStyle = gr; g.beginPath(); g.arc(cx, cy, 250, 0, TAU); g.fill();
        g.strokeStyle = '#1c1812'; g.lineWidth = 6; g.beginPath(); g.arc(cx, cy, 230, 0, TAU); g.stroke();
        for (q = 0; q < 60; q++) {
          var a = q / 60 * TAU, big = q % 5 === 0, r0 = big ? 196 : 212;
          g.lineWidth = big ? 6 : 2; g.beginPath(); g.moveTo(cx + Math.sin(a) * r0, cy - Math.cos(a) * r0); g.lineTo(cx + Math.sin(a) * 226, cy - Math.cos(a) * 226); g.stroke();
        }
        g.fillStyle = '#1c1812'; g.font = 'bold 44px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
        for (q = 1; q <= 12; q++) { var a2 = q / 12 * TAU; g.fillText(String(q), cx + Math.sin(a2) * 160, cy - Math.cos(a2) * 160); }
        g.font = 'italic 20px Georgia, serif'; g.fillText('TOURNAMENT', cx, cy + 82);
        /* flag window at the top of the dial */
        g.fillStyle = flagFell ? '#c42020' : '#e8e0c8'; g.fillRect(cx - 28, cy - 96, 56, 22);
        g.strokeStyle = '#1c1812'; g.lineWidth = 2; g.strokeRect(cx - 28, cy - 96, 56, 22);
        function hand(ang, len, wd, col) {
          g.strokeStyle = col; g.lineWidth = wd; g.lineCap = 'round';
          g.beginPath(); g.moveTo(cx - Math.sin(ang) * 26, cy + Math.cos(ang) * 26); g.lineTo(cx + Math.sin(ang) * len, cy - Math.cos(ang) * len); g.stroke();
        }
        hand(((hr % 12) + mn / 60) / 12 * TAU, 100, 14, '#14110c');
        hand(mn / 60 * TAU, 160, 9, '#14110c');
        g.fillStyle = '#14110c'; g.beginPath(); g.arc(cx, cy, 14, 0, TAU); g.fill();
        g.fillStyle = '#b8892b'; g.beginPath(); g.arc(cx, cy, 6, 0, TAU); g.fill();
      });
    }

    /* ---------- materials ---------- */
    function std(o) { return keep(new T.MeshStandardMaterial(o)); }
    var M = {
      marbleW: std({ map: marbleTex('#ece6da', '#8c8f99', 7, 500), color: 0xffffff, roughness: 0.28, metalness: 0.05 }),
      marbleB: std({ map: marbleTex('#3a3a42', '#c9c3b2', 6, 500), color: 0xffffff, roughness: 0.26, metalness: 0.1 }),
      stone: std({ map: marbleTex('#cfc7b8', '#7d766a', 3, 1800), color: 0xffffff, roughness: 0.95, metalness: 0 }),
      woodD: std({ map: woodTex('#5a3420', '#2a140a'), color: 0xffffff, roughness: 0.55, metalness: 0 }),
      woodL: std({ map: woodTex('#b98a55', '#6b4423'), color: 0xffffff, roughness: 0.7, metalness: 0 }),
      plank: std({ map: woodTex('#a37647', '#5a3a1a', true), color: 0xffffff, roughness: 0.85, metalness: 0 }),
      felt: std({ map: feltTex('#1f5a3a'), color: 0xffffff, roughness: 1, metalness: 0 }),
      cloth: std({ map: feltTex('#8c1d26'), color: 0xffffff, roughness: 0.95, metalness: 0 }),
      brass: std({ color: 0xc9a24a, roughness: 0.3, metalness: 0.75, emissive: 0x2a1c05 }),
      gold: std({ color: 0xf2c040, roughness: 0.22, metalness: 0.85, emissive: 0x4a3205, side: T.DoubleSide }),
      silver: std({ color: 0xd5d9e0, roughness: 0.25, metalness: 0.85, emissive: 0x1b1e24 }),
      bronze: std({ color: 0xb06a36, roughness: 0.35, metalness: 0.8, emissive: 0x2a1204 }),
      steel: std({ color: 0x9aa3ad, roughness: 0.35, metalness: 0.8, emissive: 0x15181c }),
      pencil: std({ color: 0xe8b021, roughness: 0.5, metalness: 0 }),
      eraser: std({ color: 0xd9667a, roughness: 0.9, metalness: 0 }),
      board: std({ map: boardTexM, color: 0xffffff, roughness: 0.3, metalness: 0.05 }),
      paper: std({ map: paperTexM, color: 0xffffff, roughness: 0.92, metalness: 0 }),
      faceA: std({ map: clockTex(10, 9, false), color: 0xffffff, roughness: 0.4, metalness: 0 }),
      faceB: std({ map: clockTex(3, 47, true), color: 0xffffff, roughness: 0.4, metalness: 0 }),
      signMate: std({ map: plaqueTex('CHECKMATE', 'Qh7#   1 - 0', ['#f1e7c9', '#d9c996'], '#3b1f10'), color: 0xffffff, roughness: 0.7, metalness: 0 }),
      signCap: std({ map: plaqueTex('CAPTURED', 'handle with care', ['#f1e7c9', '#d9c996'], '#3b1f10'), color: 0xffffff, roughness: 0.7, metalness: 0 }),
      plaqueClock: std({ map: plaqueTex('BLITZ  5 | 3', null, ['#e7c765', '#b88a2c'], '#2c1c06', 512, 128), color: 0xffffff, roughness: 0.35, metalness: 0.5 }),
      plaqueCup: std({ map: plaqueTex('GRAND CHAMPION', 'Anno 1851', ['#e7c765', '#b88a2c'], '#2c1c06', 512, 160), color: 0xffffff, roughness: 0.35, metalness: 0.5 })
    };

    /* ---------- shared source geometry ---------- */
    function lathe(pts, seg) { return keep(new T.LatheGeometry(pts.map(function (p) { return new T.Vector2(p[0], p[1]); }), seg || 16)); }
    var G = {
      box: keep(new T.BoxGeometry(1, 1, 1)),
      cyl: keep(new T.CylinderGeometry(1, 1, 1, 28)),
      cyl8: keep(new T.CylinderGeometry(1, 1, 1, 8)),
      cyl6: keep(new T.CylinderGeometry(1, 1, 1, 6)),
      cone6: keep(new T.ConeGeometry(1, 1, 6)),
      bucket: keep(new T.CylinderGeometry(1, 0.78, 1, 20)),
      sph: keep(new T.SphereGeometry(1, 14, 10)),
      ico: keep(new T.IcosahedronGeometry(1, 0)),
      plane: keep(new T.PlaneGeometry(1, 1)),
      torus: keep(new T.TorusGeometry(1, 0.05, 8, 48)),
      torusT: keep(new T.TorusGeometry(1, 0.022, 8, 56)),
      arc: keep(new T.TorusGeometry(1, 0.07, 8, 20, PI)),
      pawn: lathe(PROF.pawn), rook: lathe(PROF.rook), bishop: lathe(PROF.bishop), queen: lathe(PROF.queen), king: lathe(PROF.king),
      cup: lathe(PROF.cup, 28), lid: lathe(PROF.lid, 28)
    };
    /* hand-carved knight: smooth silhouette, bevelled extrusion, centred in depth */
    (function () {
      var s = new T.Shape();
      s.moveTo(-0.7, 0); s.lineTo(0.7, 0); s.lineTo(0.64, 0.3);
      s.quadraticCurveTo(0.62, 0.62, 0.4, 0.88);
      s.quadraticCurveTo(0.6, 1.0, 0.95, 1.18);
      s.lineTo(1.02, 1.38);
      s.quadraticCurveTo(0.9, 1.58, 0.5, 1.8);
      s.lineTo(0.14, 2.08); s.lineTo(0.0, 1.82);
      s.quadraticCurveTo(-0.45, 1.7, -0.5, 1.1);
      s.quadraticCurveTo(-0.65, 0.6, -0.62, 0.3);
      s.closePath();
      var kg = new T.ExtrudeGeometry(s, { depth: 0.52, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.07, bevelSegments: 3, curveSegments: 10 });
      kg.translate(0, 0, -0.26);
      G.knight = keep(kg);
    })();

    /* ---------- baking: everything is merged per material ---------- */
    var parts = {};
    var stack = [], curM = new T.Matrix4(), mTmp = new T.Matrix4(), lTmp = new T.Matrix4();
    var tP = new T.Vector3(), tS = new T.Vector3(), tQ = new T.Quaternion(), tE = new T.Euler();
    function local(x, y, z, rx, ry, rz, sx, sy, sz, out) {
      tE.set(rx || 0, ry || 0, rz || 0); tQ.setFromEuler(tE);
      tP.set(x || 0, y || 0, z || 0); tS.set(sx === undefined ? 1 : sx, sy === undefined ? 1 : sy, sz === undefined ? 1 : sz);
      return out.compose(tP, tQ, tS);
    }
    function push(x, y, z, rx, ry, rz, s) {
      stack.push(curM.clone());
      local(x, y, z, rx, ry, rz, s, s, s, lTmp); curM.multiply(lTmp);
    }
    function pop() { curM = stack.pop(); }
    function part(key, geo, x, y, z, rx, ry, rz, sx, sy, sz) {
      local(x, y, z, rx, ry, rz, sx, sy, sz, lTmp);
      mTmp.multiplyMatrices(curM, lTmp);
      var g = geo.index ? geo.toNonIndexed() : geo.clone();
      g.applyMatrix4(mTmp);
      if (g.attributes.color) g.deleteAttribute('color');
      (parts[key] = parts[key] || []).push(g);
    }
    /* primitive helpers: box centred, blk with y at the bottom, cylB with y at the bottom */
    function blk(key, x, yb, z, w, h, d, ry, rx, rz) { part(key, G.box, x, yb + h / 2, z, rx, ry, rz, w, h, d); }
    function cylB(key, x, yb, z, r, h, geo) { part(key, geo || G.cyl, x, yb + h / 2, z, 0, 0, 0, r, h, r); }
    function sph(key, x, y, z, a, b, c, ry, rx, rz) { part(key, G.sph, x, y, z, rx, ry, rz, a, b === undefined ? a : b, c === undefined ? a : c); }
    function plane(key, x, y, z, w, h, rx, ry, rz) { part(key, G.plane, x, y, z, rx, ry, rz, w, h, 1); }
    function ring(key, x, y, z, r, geo) { part(key, geo || G.torusT, x, y, z, PI / 2, 0, 0, r, r, r); }
    function piece(type, key, x, y, z, rx, ry, rz, S) {
      push(x, y, z, rx, ry, rz, S);
      if (type === 'knight') {
        part(key, G.knight, 0, 0, 0, 0, 0, 0, 0.5, 0.5, 0.5);
        cylB(key, 0, -0.01, 0, 0.42, 0.06);
        sph(key === 'marbleW' ? 'marbleB' : 'marbleW', 0.62, 0.69, 0.14, 0.035); sph(key === 'marbleW' ? 'marbleB' : 'marbleW', 0.62, 0.69, -0.14, 0.035);
      } else {
        part(key, G[type], 0, 0, 0, 0, 0, 0, 1, 1, 1);
        if (type === 'king') { blk(key, -0.035, 1.14, -0.035, 0.07, 0.26, 0.07); blk(key, -0.09, 1.24, -0.035, 0.18, 0.06, 0.07); sph(key, 0, 1.14, 0, 0.07, 0.04, 0.07); }
        if (type === 'queen') { sph(key, 0, 1.15, 0, 0.075); }
        if (type === 'bishop') { sph(key, 0, 1.04, 0, 0.06); blk(key === 'marbleW' ? 'marbleB' : 'marbleW', -0.01, 0.8, 0.14, 0.02, 0.14, 0.12, 0, 0.4, 0); }
        if (type === 'rook') { for (var q = 0; q < 4; q++) { var a = q * PI / 2 + PI / 4; blk(key, Math.cos(a) * 0.29 - 0.04, 0.88, Math.sin(a) * 0.29 - 0.04, 0.08, 0.07, 0.08, a); } }
      }
      pop();
    }
    function sceneAt(x, y, z, yaw) {
      stack.length = 0;
      tE.set(0, yaw, 0); tQ.setFromEuler(tE); tP.set(x, y, z); tS.set(1, 1, 1);
      curM.compose(tP, tQ, tS);
    }
    /* stone dais with brass ring */
    function dais(R, key2) {
      cylB('marbleW', 0, 0, 0, R, 46); cylB(key2 || 'marbleB', 0, 46, 0, R * 0.965, 34);
      ring('brass', 0, 80, 0, R * 0.965); cylB('marbleW', 0, 80, 0, R * 0.94, 10);
    }

    /* ================= SCENE 1: the fallen king ================= */
    function sceneMate() {
      blk('woodD', 0, 0, 0, 2640, 90, 2640);
      blk('woodL', 0, 90, 0, 2520, 14, 2520);
      blk('board', 0, 104, 0, 2400, 46, 2400);       /* squares texture on every face; top is what shows */
      plane('board', 0, 151, 0, 2400, 2400, -PI / 2);
      var T0 = 150, S = 700;
      /* the black king, toppled on his side, resting on base rim and crown */
      piece('king', 'marbleB', -260, T0 + 0.37 * S, 120, 0, 0.5, PI / 2 - 0.05, S);
      /* white queen delivers mate, bishop supports, rook guards */
      piece('queen', 'marbleW', 480, T0, -140, 0, 2.3, 0, 760);
      piece('bishop', 'marbleW', 120, T0, -600, 0, 0.7, 0, 660);
      piece('rook', 'marbleW', 820, T0, 520, 0, 0.3, 0, 600);
      /* black defenders, one knocked flat, a knight pushed over */
      piece('pawn', 'marbleB', -820, T0, -420, 0, 0.2, 0, 560);
      piece('pawn', 'marbleB', -980, T0 + 0.33 * 560, 380, 0, 1.2, -PI / 2 + 0.06, 560);
      piece('knight', 'marbleB', -560, T0, 700, 0, 2.4, 0, 340);
      piece('pawn', 'marbleW', 900, T0, -820, 0, 0.9, 0, 560);
      /* small brass nameplate set into the frame, leaning wooden sign */
      push(-700, T0, -1020, -0.22, 0.12, 0, 1);
      blk('woodD', 0, 0, 0, 760, 440, 26); plane('signMate', 0, 220, 14, 724, 404);
      blk('woodD', -330, -10, -120, 40, 420, 40, 0, 0.3); blk('woodD', 330, -10, -120, 40, 420, 40, 0, 0.3);
      pop();
      ring('brass', 0, 91, 0, 1262, G.torusT);
    }

    /* ================= SCENE 2: captured pieces ================= */
    function sceneCaptured() {
      dais(1850);
      var Y = 90;
      blk('woodD', 0, Y, 0, 2400, 40, 1500);
      blk('felt', 0, Y + 40, 0, 2200, 70, 1300);
      blk('woodD', 0, Y + 40, 700, 2400, 190, 100); blk('woodD', 0, Y + 40, -700, 2400, 190, 100);
      blk('woodD', 1150, Y + 40, 0, 100, 190, 1300); blk('woodD', -1150, Y + 40, 0, 100, 190, 1300);
      var cx, cz;
      for (cx = -1; cx <= 1; cx += 2) for (cz = -1; cz <= 1; cz += 2) { sph('brass', cx * 1190, Y + 245, cz * 725, 62); cylB('brass', cx * 1190, Y, cz * 725, 46, 34); }
      ring('brass', 0, Y + 232, 0, 1, G.torusT); /* tiny hidden ring keeps draw order stable */
      var types = ['pawn', 'pawn', 'pawn', 'pawn', 'bishop', 'rook', 'knight', 'queen', 'pawn', 'bishop', 'knight', 'rook'];
      var FT = Y + 110, n, ty, col, S, x, z, ry;
      for (n = 0; n < 20; n++) {
        ty = types[n % types.length]; col = n % 2 ? 'marbleW' : 'marbleB';
        S = ty === 'queen' ? 560 : ty === 'knight' ? 300 : 500;
        x = sr(-880, 880); z = sr(-420, 420); ry = srnd() * TAU;
        var hgt = n < 12 ? 0 : 1;
        if (ty === 'knight') piece(ty, col, x, FT + 0.11 * S + hgt * 190, z, 0, ry, srnd() < 0.5 ? PI / 2 : -PI / 2 + 0.2, S);
        else piece(ty, col, x, FT + 0.4 * S + hgt * 230, z, sr(-0.3, 0.3), ry, (srnd() < 0.5 ? 1 : -1) * (PI / 2 + sr(-0.18, 0.18)), S);
      }
      for (n = 0; n < 4; n++) piece(n % 2 ? 'pawn' : 'bishop', n % 2 ? 'marbleW' : 'marbleB', sr(-700, 700), FT + 0.85 * 500 * 0 + 0, sr(-350, 350), 0, srnd() * TAU, 0, 460);
      /* a couple of pieces that missed the tray */
      piece('pawn', 'marbleW', 1480, 90 + 0.37 * 500, 380, 0, 0.8, PI / 2 - 0.1, 500);
      piece('rook', 'marbleB', -1500, 90 + 0.38 * 480, -420, 0, 2.0, -PI / 2 + 0.05, 480);
      push(0, 90, 1180, -0.3, 0, 0, 1); blk('woodD', 0, 0, 0, 900, 300, 24); plane('signCap', 0, 150, 13, 868, 268); pop();
    }

    /* ================= SCENE 3: the giant chess clock ================= */
    function sceneClock() {
      dais(1750, 'marbleW');
      var Y = 90;
      blk('woodD', 0, Y + 30, 0, 2360, 40, 780);
      blk('woodD', 0, Y + 70, 0, 2300, 920, 700);
      blk('woodL', 0, Y + 990, 0, 2340, 34, 740);        /* cap strip */
      blk('brass', 0, Y + 70, 346, 2300, 20, 14); blk('brass', 0, Y + 970, 346, 2300, 20, 14);
      blk('woodL', 0, Y + 70, 0, 28, 920, 704);          /* centre divider */
      var fx, k2;
      for (k2 = 0; k2 < 2; k2++) {
        fx = k2 ? 570 : -570;
        part(k2 ? 'faceB' : 'faceA', G.plane, fx, Y + 590, 352, 0, 0, 0, 760, 760, 1);
        ring('brass', fx, Y + 590, 354, 386, G.torus); part('brass', G.torus, fx, Y + 590, 354, 0, 0, 0, 392, 392, 392);
        /* push button and cap on top */
        cylB('brass', fx, Y + 1024, 0, 200, 36); cylB(k2 ? 'cloth' : 'woodD', fx, Y + 1060, 0, 168, 96); sph('brass', fx, Y + 1160, 0, 74, 20, 74);
        /* winding key on the back */
        cylB('brass', fx, Y + 560, -380, 30, 80); part('brass', G.box, fx, Y + 560, -440, 0, 0, 0, 200, 60, 26);
      }
      plane('plaqueClock', 0, Y + 220, 352, 880, 220);
      blk('brass', 0, Y + 1024, -150, 80, 30, 520);       /* balance lever */
      for (cx = -1; cx <= 1; cx += 2) for (var cz = -1; cz <= 1; cz += 2) sph('brass', cx * 1080, Y + 30, cz * 330, 62, 40, 62);
      var cx;
      piece('pawn', 'marbleW', -1380, 80, 780, 0, 0.5, 0, 520); piece('pawn', 'marbleB', 1380, 80, 780, 0, -0.5, 0, 520);
      piece('king', 'marbleB', 1320, 80, -820, 0, -0.6, 0, 560);
    }

    /* ================= SCENE 4: score sheets and the writing table ================= */
    function sceneScore() {
      blk('cloth', 0, 0, 0, 3300, 16, 2500); ring('brass', 0, 20, 0, 1, G.torusT);
      var TY = 640, k3, lx, lz;
      blk('woodL', 0, TY, 0, 2700, 100, 1700); blk('woodD', 0, TY - 60, 0, 2500, 60, 1500);
      for (lx = -1; lx <= 1; lx += 2) for (lz = -1; lz <= 1; lz += 2) {
        blk('woodD', lx * 1180, 16, lz * 660, 150, TY - 16, 150); cylB('brass', lx * 1180, 16, lz * 660, 96, 40);
      }
      var Z = TY + 100;
      for (k3 = 0; k3 < 6; k3++) {
        var yw = sr(-0.35, 0.35);
        blk('paper', -500 + sr(-60, 60), Z + k3 * 9, 80 + sr(-40, 40), 950, 8, 1300, yw);
        if (k3 === 5) { push(-500, Z + k3 * 9 + 9, 80, 0, yw, 0, 1); plane('paper', 0, 0, 0, 950, 1300, -PI / 2); pop(); }
      }
      /* a second sheet beside the stack plus the clipboard */
      push(520, Z, 120, 0, -0.18, 0, 1);
      blk('woodD', 0, 0, 0, 1000, 26, 1400); blk('brass', 0, 26, -640, 360, 40, 90); blk('paper', 0, 26, 40, 880, 6, 1180);
      plane('paper', 0, 33, 40, 880, 1180, -PI / 2);
      pop();
      /* giant pencil */
      push(-60, Z + 70, 560, 0, 0.12, 0, 1);
      part('pencil', G.cyl6, 0, 0, 0, 0, 0, PI / 2, 60, 1500, 60);
      part('woodL', G.cone6, 820, 0, 0, 0, 0, -PI / 2, 60, 170, 60); part('steel', G.cone6, 920, 0, 0, 0, 0, -PI / 2, 22, 70, 22);
      part('brass', G.cyl, -770, 0, 0, 0, 0, PI / 2, 64, 120, 64); part('eraser', G.cyl, -870, 0, 0, 0, 0, PI / 2, 58, 90, 58);
      pop();
      /* stack of opening books */
      blk('cloth', 900, Z, -480, 700, 110, 500, 0.15); blk('paper', 905, Z + 8, -468, 680, 94, 480, 0.15); blk('cloth', 900, Z + 110, -480, 700, 20, 500, 0.15);
      blk('felt', 880, Z + 130, -470, 640, 90, 450, -0.1); blk('paper', 884, Z + 138, -464, 625, 74, 435, -0.1); blk('felt', 880, Z + 220, -470, 640, 18, 450, -0.1);
      blk('woodD', 860, Z + 238, -480, 560, 80, 400, 0.22); blk('brass', 860, Z + 238 + 80, -480, 560, 10, 400, 0.22);
      /* small dropped marble pieces and a mate-in-two diagram stand */
      piece('king', 'marbleW', 40, Z + 0.37 * 330, -420, 0, 0.9, PI / 2 - 0.1, 330);
      piece('rook', 'marbleB', 1000, Z, 480, 0, 0.5, 0, 330);
    }

    /* ================= SCENE 5: trophy on a stepped plinth ================= */
    function sceneTrophy() {
      cylB('marbleW', 0, 0, 0, 1720, 70, G.cyl8); cylB('marbleB', 0, 70, 0, 1500, 70, G.cyl8); cylB('marbleW', 0, 140, 0, 1220, 70, G.cyl8);
      ring('brass', 0, 142, 0, 1210);
      push(0, 0, 0, 0, PI / 8, 0, 1);
      cylB('marbleB', 0, 210, 0, 560, 640, G.cyl8);
      cylB('brass', 0, 210, 0, 600, 34, G.cyl8); cylB('brass', 0, 816, 0, 600, 34, G.cyl8);
      cylB('marbleW', 0, 850, 0, 640, 40, G.cyl8);
      pop();
      plane('plaqueCup', 0, 520, 524, 600, 188);
      var TY = 890, S = 960, a, q;
      part('gold', G.cup, 0, TY, 0, 0, 0, 0, S, S, S);
      part('gold', G.lid, 0, TY + S * 1.0, 0, 0, 0, 0, S * 0.46, S * 0.5, S * 0.46);
      /* handles */
      part('gold', G.arc, S * 0.56, TY + S * 0.8, 0, 0, 0, -PI / 2, S * 0.2, S * 0.2, S * 0.2);
      part('gold', G.arc, -S * 0.56, TY + S * 0.8, 0, 0, 0, PI / 2, S * 0.2, S * 0.2, S * 0.2);
      part('gold', G.torusT, 0, TY + S * 0.54, 0, PI / 2, 0, 0, S * 0.19, S * 0.19, S * 0.19);
      /* knight finial on the lid */
      push(0, TY + S * 1.16, 0, 0, 0.3, 0, 1); part('gold', G.knight, 0, 0, 0, 0, 0, 0, 200, 200, 200); pop();
      /* laurel wreath around the pedestal top */
      for (q = 0; q < 28; q++) {
        a = q / 28 * TAU;
        part('felt', G.sph, Math.cos(a) * 470, 885, Math.sin(a) * 470, 0, -a, (q % 2 ? 0.5 : -0.5), 78, 16, 30);
      }
      ring('gold', 0, 884, 0, 470, G.torusT);
      /* the two lesser trophies: queens on step two */
      piece('queen', 'marbleW', -1030, 140, 520, 0, 0.5, 0, 640); piece('queen', 'marbleB', 1030, 140, 520, 0, -0.5, 0, 640);
      /* velvet cushion with three medals */
      blk('cloth', 0, 210, 900, 1100, 70, 460); blk('brass', 0, 210, 1134, 1100, 14, 10);
      var meds = ['gold', 'silver', 'bronze'];
      for (q = 0; q < 3; q++) {
        var mx = (q - 1) * 330;
        cylB(meds[q], mx, 280, 900, 130, 22); ring(meds[q], mx, 306, 900, 100, G.torusT);
        blk('cloth', mx, 280, 760, 80, 8, 150, 0);
      }
    }

    /* ================= SCENE 6: the sculptor's workshop ================= */
    function sceneSculptor() {
      blk('plank', 0, 0, 0, 3000, 50, 2500); blk('woodD', 0, 0, 1265, 3040, 70, 30); blk('woodD', 0, 0, -1265, 3040, 70, 30);
      blk('woodD', 1515, 0, 0, 30, 70, 2500); blk('woodD', -1515, 0, 0, 30, 70, 2500);
      cylB('woodD', 0, 50, 0, 780, 190); ring('brass', 0, 236, 0, 770); cylB('brass', 0, 240, 0, 760, 18);
      var BY = 258, S = 640, q;
      /* the uncut block, chipped at the corners */
      blk('stone', 0, BY, 0, 1200, 480, 900, 0.04);
      blk('stone', -430, BY + 480, 0, 460, 360, 560, 0.1, 0, 0.04);
      for (q = 0; q < 4; q++) part('marbleW', G.ico, (q % 2 ? 1 : -1) * 560, BY + (q < 2 ? 40 : 440), (q % 3 ? 1 : -1) * 420, 0.3 * q, 0.8 * q, 0.2, 70, 50, 60);
      /* the knight, polished at the head and neck, still joined to the rough stone behind */
      push(80, BY + 470, 0, 0, 0.05, 0, 1);
      part('marbleW', G.knight, 0, 0, 0, 0, 0, 0, S, S, S);
      cylB('marbleW', 0, -6, 0, 0.45 * S, 24);
      sph('marbleB', 0.62 * S, 1.38 * S, 0.17 * S + 14, 22); sph('marbleB', 0.62 * S, 1.38 * S, -0.17 * S - 14, 22);
      blk('stone', -0.55 * S, 0.3 * S, 0, 0.28 * S, 1.45 * S, 0.54 * S, 0.0, 0, 0.18);
      pop();
      /* ladder leaning on the block */
      push(1180, 50, -260, 0, -0.5, 0, 1);
      blk('woodL', -170, 0, 0, 44, 1700, 44, 0, 0, -0.1); blk('woodL', 170, 0, 0, 44, 1700, 44, 0, 0, 0.1);
      for (q = 0; q < 7; q++) blk('woodL', 0, 200 + q * 220, 0, 340 - q * 8, 30, 36);
      pop();
      /* workbench with maquette, chisels and mallet */
      blk('woodD', -650, 460, -1000, 1500, 90, 520); blk('woodL', -650, 550, -1000, 1500, 14, 520);
      for (q = -1; q <= 1; q += 2) { blk('woodD', -650 + q * 660, 50, -1100, 100, 410, 100); blk('woodD', -650 + q * 660, 50, -900, 100, 410, 100); }
      piece('knight', 'marbleW', -1000, 564, -1000, 0, 0.5, 0, 260);
      cylB('brass', -1000, 560, -1000, 150, 10);
      for (q = 0; q < 5; q++) {
        push(-420 + q * 100, 575, -1030 + (q % 2) * 60, 0, 0.08 * q - 0.2, 0, 1);
        blk('steel', 0, 0, 0, 20, 14, 330 - q * 20); blk('woodD', 0, 0, 200, 38, 34, 150);
        pop();
      }
      push(-90, 563, -870, 0, 0.5, 0, 1); part('woodD', G.cyl, 0, 44, 0, 0, 0, PI / 2, 80, 240, 80); part('woodL', G.cyl, 0, 30, 220, PI / 2, 0, 0, 22, 360, 22); pop();
      /* bucket, chips and stone dust */
      cylB('steel', 1080, 50, 700, 190, 330, G.bucket); ring('steel', 1080, 380, 700, 190, G.torusT);
      for (q = 0; q < 30; q++) {
        var a = srnd() * TAU, r = sr(820, 1300), cs = sr(14, 52);
        part(q % 3 ? 'marbleW' : 'stone', G.ico, Math.cos(a) * r, 50 + cs * 0.4, Math.sin(a) * r, srnd() * 3, srnd() * 3, srnd() * 3, cs, cs * sr(0.5, 1), cs * sr(0.7, 1.2));
      }
      for (q = 0; q < 3; q++) sph('marbleW', sr(-300, 300), 50, sr(560, 900), sr(240, 380), 10, sr(160, 260), srnd() * 3);
      cylB('plank', 1250, 50, -720, 140, 380); blk('cloth', 1250, 430, -720, 340, 30, 340, 0.4);   /* stool with a cloth thrown over */
    }

    /* ---------- place the scenes ---------- */
    var PLAN = [sceneMate, sceneTrophy, sceneClock, sceneSculptor, sceneCaptured, sceneScore, sceneMate, sceneClock, sceneCaptured, sceneSculptor];
    var made = 0, n2;
    for (n2 = 0; n2 < PLAN.length; n2++) {
      var sp = pickSpot(); if (!sp) continue;
      var ni = nearest(sp.x, sp.z);
      var yaw = Math.atan2(PX[ni] - sp.x, PZ[ni] - sp.z) + (rnd() - 0.5) * 0.6;   /* fronts of signs and dials face the course */
      sceneAt(sp.x, PY[ni] + FLOOR_OFF, sp.z, yaw);
      try { PLAN[n2](); made++; } catch (e) { console.error('chess l7 scene', n2, e); }
    }

    /* ---------- merge by material and add ---------- */
    function merge(geos) {
      var nv = 0, q;
      for (q = 0; q < geos.length; q++) nv += geos[q].attributes.position.count;
      var pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), o = 0;
      for (q = 0; q < geos.length; q++) {
        var g = geos[q], c = g.attributes.position.count;
        pos.set(g.attributes.position.array, o * 3); nor.set(g.attributes.normal.array, o * 3);
        if (g.attributes.uv) uv.set(g.attributes.uv.array, o * 2);
        o += c; g.dispose();
      }
      var out = new T.BufferGeometry();
      out.setAttribute('position', new T.BufferAttribute(pos, 3)); out.setAttribute('normal', new T.BufferAttribute(nor, 3)); out.setAttribute('uv', new T.BufferAttribute(uv, 2));
      out.computeBoundingSphere();
      return out;
    }
    if (made) Object.keys(parts).forEach(function (key) {
      if (!M[key] || !parts[key].length) return;
      var mg = keep(merge(parts[key]));
      var mesh = new T.Mesh(mg, M[key]);
      mesh.frustumCulled = false; mesh.castShadow = false; mesh.receiveShadow = false;
      add(mesh);
    });
    parts = {};

    return function () {
      live = false;
      objs.forEach(function (o) {
        if (o.parent) o.parent.remove(o);
      });
      objs.length = 0;
      disp.forEach(function (o) { try { o.dispose(); } catch (e) {} });
      disp.length = 0;
    };
  }
})();
