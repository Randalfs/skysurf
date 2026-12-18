(function () {
  'use strict';
  var T = THREE, PI = Math.PI;

  /* ------------------------------------------------------------ helpers */
  function call(ctx, name) {
    var a = Array.prototype.slice.call(arguments, 2);
    try { if (ctx && typeof ctx[name] === 'function') return ctx[name].apply(ctx, a); } catch (e) {}
  }
  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function hh(x, y) { var h = (x * 374761393 + y * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
  function cv(w, h) {
    try { var c = document.createElement('canvas'); c.width = w; c.height = h; return { c: c, g: c.getContext('2d'), w: w, h: h }; } catch (e) { return null; }
  }
  function grey(v) { v = Math.max(0, Math.min(255, v | 0)); return 'rgb(' + v + ',' + v + ',' + v + ')'; }
  function rgbs(r, g, b) { return 'rgb(' + Math.max(0, Math.min(255, r | 0)) + ',' + Math.max(0, Math.min(255, g | 0)) + ',' + Math.max(0, Math.min(255, b | 0)) + ')'; }
  function tex(o, repX, repY) {
    var t = new T.Texture(o.c || o);
    t.wrapS = t.wrapT = T.RepeatWrapping;
    if (repX) t.repeat.set(repX, repY || repX);
    if (T.SRGBColorSpace) t.colorSpace = T.SRGBColorSpace;
    t.magFilter = T.NearestFilter; t.minFilter = T.NearestFilter; t.generateMipmaps = false;
    t.needsUpdate = true; return t;
  }
  function normalFrom(src, k) {
    var w = src.w, h = src.h, o = cv(w, h); if (!o) return src;
    try {
      var d = src.g.getImageData(0, 0, w, h).data, out = o.g.createImageData(w, h), od = out.data;
      for (var y = 0; y < h; y++) for (var x = 0; x < w; x++) {
        var l = d[(y * w + (x + w - 1) % w) * 4], r = d[(y * w + (x + 1) % w) * 4];
        var u = d[(((y + h - 1) % h) * w + x) * 4], dn = d[(((y + 1) % h) * w + x) * 4];
        var nx = (l - r) / 255 * k, ny = (u - dn) / 255 * k, il = 1 / Math.sqrt(nx * nx + ny * ny + 1), i = (y * w + x) * 4;
        od[i] = (nx * il * 0.5 + 0.5) * 255; od[i + 1] = (ny * il * 0.5 + 0.5) * 255; od[i + 2] = (il * 0.5 + 0.5) * 255; od[i + 3] = 255;
      }
      o.g.putImageData(out, 0, 0);
    } catch (e) {}
    return o;
  }
  function setProp(o, k, v) { try { if (o) o[k] = v; } catch (e) {} }
  function pAt(ctx, i, off, dy) { var n = ctx.path[i]; return [n.p[0] + n.r[0] * off, n.p[1] + n.r[1] * off + (dy || 0), n.p[2] + n.r[2] * off]; }
  function pick(ctx, count, fn) {
    var p = ctx.path; if (!p || p.length < 3) return;
    for (var k = 0; k < count; k++) fn(Math.min(p.length - 1, Math.floor(p.length * (k + 0.5) / count)), k);
  }
  function addMesh(ctx, o) { call(ctx, 'add', o); return o; }

  /* ------------------------------------------------------------ 16px block painter */
  // tile ids: 0 grass top,1 grass side,2 dirt,3 stone,4 sand,5 snow,6 snow side,7 log,8 log top,9 oak leaf,10 birch log,
  // 11 spruce leaf,12 planks,13 gold ore,14 diamond ore,15 cobble,16-19 water,20-23 lava,24 tall grass,25 poppy,26 dandelion,
  // 27 torch,28 sandstone,29 packed ice,30 white wool,31 red wool
  function stoneP(x, y, n, base) {
    var v = base + hh(x >> 1, y >> 1) * 24 + n * 16; if (n < 0.05) v -= 34;
    return [v, v, v + 4];
  }
  function paint(id, x, y, n) {
    var v, c, b, e = 0, a = 255, ro = 235, h = 128;
    switch (id) {
      case 0: b = ((x * 7 + y * 13) % 9 < 2) ? -24 : 0; c = [84 + b + n * 30, 164 + b + n * 30, 48 + b * 0.5 + n * 14]; h = 130 + n * 30; break;
      case 1:
        if (y < 3 || (y < 5 && hh(x, 7) < 0.5)) { b = ((x * 7 + y * 13) % 9 < 2) ? -24 : 0; c = [84 + b + n * 30, 164 + b + n * 30, 48 + n * 14]; }
        else { v = n * 30; c = [128 + v, 92 + v * 0.8, 60 + v * 0.5]; if (n < 0.1) c = [96, 68, 44]; }
        break;
      case 2: v = n * 32; c = [130 + v, 94 + v * 0.8, 62 + v * 0.5]; if (n < 0.14) c = [100, 72, 46]; else if (n > 0.95) c = [160, 150, 140]; break;
      case 3: c = stoneP(x, y, n, 108); h = 120 + n * 40; break;
      case 4: v = n * 22; c = [224 + v * 0.4 - 10, 208 + v * 0.4 - 10, 150 + v - 10]; if (n < 0.08) c = [200, 182, 128]; ro = 250; break;
      case 5: v = n * 10; c = [246 - v, 249 - v, 255 - v * 0.5]; ro = 200; break;
      case 6:
        if (y < 5 || (y < 7 && hh(x, 9) < 0.5)) { v = n * 10; c = [246 - v, 249 - v, 255 - v * 0.5]; }
        else { v = n * 30; c = [128 + v, 92 + v * 0.8, 60 + v * 0.5]; }
        break;
      case 7: b = (x % 4 === 1 || x % 5 === 3) ? -22 : 0; c = [102 + b + n * 14, 78 + b + n * 11, 44 + b * 0.6 + n * 8]; break;
      case 8:
        v = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5));
        if (v > 6.5) c = [100 + n * 14, 76 + n * 10, 42]; else c = (Math.floor(v) % 2) ? [132 + n * 10, 100 + n * 8, 56] : [166 + n * 12, 130 + n * 10, 76];
        break;
      case 9: case 11:
        if (hh(x, y + 99) < (id === 9 ? 0.15 : 0.11)) { a = 0; c = [0, 0, 0]; break; }
        b = n < 0.3 ? -26 : n > 0.75 ? 20 : 0;
        c = id === 9 ? [58 + b, 138 + b * 1.4, 34 + b * 0.6] : [32 + b * 0.6, 86 + b, 50 + b * 0.6]; h = 100 + n * 80; break;
      case 10: c = [224 - n * 12, 224 - n * 12, 212 - n * 12]; if (y % 3 === 1 && hh(x >> 1, y) < 0.2) c = [48, 46, 44]; break;
      case 12: b = (y % 4 === 3) ? -46 : 0; v = hh(x >> 2, y >> 2) * 26; c = [168 + v + b + n * 10, 128 + v * 0.8 + b + n * 8, 74 + v * 0.4 + b * 0.6]; h = 150 + b; if ((x === 2 || x === 13) && (y % 8 === 1)) c = [100, 80, 60]; break;
      case 13: case 14:
        c = stoneP(x, y, n, 108);
        if (hh(x >> 1, y >> 1) < 0.2 && n > 0.2) { c = id === 13 ? [250, 214, 72] : [96, 236, 226]; e = id === 13 ? 130 : 150; ro = 120; }
        break;
      case 15: b = (((x >> 2) * 31 + (y >> 2) * 17) % 5) * 12; v = 100 + b + n * 22; if ((x & 3) === 3 || (y & 3) === 3) v -= 40; c = [v, v, v + 2]; h = 130 + ((x & 3) === 3 || (y & 3) === 3 ? -50 : 0); break;
      case 16: case 17: case 18: case 19:
        v = Math.sin(x * PI / 8 + (id - 16) * PI / 2) + Math.sin(y * PI / 4 + (id - 16) * PI / 2 * 1);
        c = v > 1.2 ? [112, 176, 252] : v > 0.2 ? [66, 130, 238] : [40, 96, 214]; c[2] += n * 8; if (n > 0.985) c = [220, 240, 255]; ro = 40; break;
      case 20: case 21: case 22: case 23:
        v = Math.sin((x + y) * PI / 8 + (id - 20) * PI / 2) + Math.sin((2 * x - y) * PI / 8 - (id - 20) * PI / 2) + n * 0.6;
        if (v > 1.15) { c = [255, 224, 90]; e = 255; } else if (v > -0.1) { c = [252, 124, 22]; e = 225; } else { c = [150, 48, 14]; e = 120; } ro = 150; break;
      case 24:
        v = 5 + Math.floor(hh(x, 1) * 10);
        if (y >= 16 - v && hh(x, 2) < 0.7) { b = (16 - y) * 6; c = [60 + b * 0.5 + n * 20, 150 + b + n * 20, 40 + n * 10]; } else a = 0; c = c || [0, 0, 0]; break;
      case 25: case 26:
        c = [0, 0, 0]; a = 0;
        if (x === 7 && y >= 7) { a = 255; c = [50, 130, 36]; }
        else if ((x === 6 && y === 11) || (x === 8 && y === 10) || (x === 5 && y === 12) || (x === 9 && y === 11)) { a = 255; c = [60, 150, 40]; }
        else if (Math.abs(x - 7) + Math.abs(y - 5) <= 2) { a = 255; c = (x === 7 && y === 5) ? [255, 230, 80] : (id === 25 ? [214, 36, 36] : [255, 214, 40]); }
        break;
      case 27:
        c = [0, 0, 0]; a = 0;
        if ((x === 7 || x === 8) && y >= 7) { a = 255; c = [140 - (x - 7) * 30 + n * 14, 100 - (x - 7) * 22, 52]; }
        else if (x >= 6 && x <= 9 && y >= 3 && y <= 6 && !((x === 6 || x === 9) && (y === 3 || y === 6))) { a = 255; c = (x === 7 || x === 8) && (y === 4 || y === 5) ? [255, 240, 150] : [255, 160, 30]; e = 255; }
        break;
      case 28: b = (y % 5 === 4) ? -22 : 0; c = [216 + b + n * 10, 198 + b + n * 10, 140 + b + n * 8]; if (y % 5 === 2 && n > 0.4) c = [200, 182, 126]; ro = 245; break;
      case 29: v = ((x + y * 2) % 9 < 2) ? 30 : 0; c = [132 + v + n * 12, 178 + v + n * 8, 246]; ro = 90 + n * 40; h = 150 + v; break;
      default: // wool
        v = ((x & 1) === (y & 1)) ? 0 : -14; b = n * 10;
        c = id === 30 ? [236 + v + b, 236 + v + b, 232 + v + b] : [178 + v + b, 38 + v * 0.4 + b, 36 + v * 0.4 + b]; h = 140 + v * 2; ro = 255; break;
    }
    return [c[0], c[1], c[2], a, h + n * 6, ro, e];
  }
  function buildAtlas() {
    var col = cv(128, 64), em = cv(128, 64); if (!col || !em) return null;
    em.g.fillStyle = '#000'; em.g.fillRect(0, 0, 128, 64);
    for (var id = 0; id < 32; id++) {
      var rr = prng(id * 131 + 7), ox = (id % 8) * 16, oy = Math.floor(id / 8) * 16;
      for (var y = 0; y < 16; y++) for (var x = 0; x < 16; x++) {
        var p = paint(id, x, y, rr());
        if (p[3] === 0) continue;
        col.g.fillStyle = rgbs(p[0], p[1], p[2]); col.g.fillRect(ox + x, oy + y, 1, 1);
        if (p[6] > 0) { em.g.fillStyle = id >= 20 && id <= 23 ? rgbs(p[6], p[6] * 0.7, p[6] * 0.3) : id === 27 ? rgbs(255, 190, 90) : grey(p[6] * 0.5); em.g.fillRect(ox + x, oy + y, 1, 1); }
      }
    }
    return { col: col, em: em };
  }
  // ramp strip: 8 blocks across (u), 5 rows along v (seamless, one v-tile ~570 units)
  function buildRamp() {
    var W = 128, H = 80, col = cv(W, H), ht = cv(W, H), ro = cv(W, H), em = cv(W, H); if (!col || !ht || !ro || !em) return null;
    em.g.fillStyle = '#000'; em.g.fillRect(0, 0, W, H);
    var R = prng(4242), cy, cx;
    for (cy = 0; cy < 5; cy++) for (cx = 0; cx < 8; cx++) {
      var id, q = R();
      if (cx === 0 || cx === 7) id = q < 0.8 ? 29 : 30;
      else if (cx === 1 || cx === 6) id = ((cy + cx) % 2) ? 28 : (q < 0.5 ? 12 : 28);
      else if (cx === 2) id = (cy % 2) ? 31 : 30;
      else if (cx === 5) id = (cy % 2) ? 30 : 31;
      else id = q < 0.1 ? 13 : q < 0.17 ? 14 : q < 0.6 ? 3 : 15;
      var mult = 0.88 + R() * 0.24, rr = prng(900 + cy * 17 + cx * 5);
      for (var y = 0; y < 16; y++) for (var x = 0; x < 16; x++) {
        var p = paint(id, x, y, rr()), bev = 1, hb = 0;
        if (x === 0 || y === 0) { bev = 1.14; hb = 20; } else if (x === 15 || y === 15) { bev = 0.78; hb = -40; }
        var X = cx * 16 + x, Y = cy * 16 + y;
        col.g.fillStyle = rgbs(p[0] * mult * bev, p[1] * mult * bev, p[2] * mult * bev); col.g.fillRect(X, Y, 1, 1);
        ht.g.fillStyle = grey(p[4] + hb - ((x === 15 || y === 15) ? 25 : 0)); ht.g.fillRect(X, Y, 1, 1);
        ro.g.fillStyle = grey(p[5]); ro.g.fillRect(X, Y, 1, 1);
        if (p[6] > 0) { em.g.fillStyle = grey(p[6] * 0.6); em.g.fillRect(X, Y, 1, 1); }
      }
    }
    return { col: col, nor: normalFrom(ht, 3.0), ro: ro, em: em };
  }
  function sprite(kind) {
    var o = cv(16, 16), rr = prng(kind === 'sun' ? 3 : 4); if (!o) return null;
    for (var y = 0; y < 16; y++) for (var x = 0; x < 16; x++) {
      var d = Math.max(Math.abs(x - 7.5), Math.abs(y - 7.5)), c;
      if (kind === 'sun') c = d < 4 ? [255, 252, 214] : d < 6 ? [255, 232, 100] : [255, 206, 56];
      else if (kind === 'halo') c = [255, 240, 170];
      else { var cr = ((x - 4) * (x - 4) + (y - 5) * (y - 5) < 5) || ((x - 11) * (x - 11) + (y - 10) * (y - 10) < 6); c = cr ? [150, 160, 182] : [226 + rr() * 18, 232 + rr() * 14, 245]; }
      o.g.fillStyle = rgbs(c[0], c[1], c[2]); o.g.fillRect(x, y, 1, 1);
    }
    if (kind === 'halo') { // stepped square glow (alpha rings), drawn by clearing to alpha
      var o2 = cv(16, 16);
      for (var yy = 0; yy < 16; yy++) for (var xx = 0; xx < 16; xx++) {
        var dd = Math.max(Math.abs(xx - 7.5), Math.abs(yy - 7.5)), al = Math.max(0, 1 - dd / 8); al = al * al * 0.5;
        o2.g.fillStyle = 'rgba(255,240,170,' + al.toFixed(3) + ')'; o2.g.fillRect(xx, yy, 1, 1);
      }
      return o2;
    }
    return o;
  }

  /* ------------------------------------------------------------ voxel mesher */
  var TY = {
    grass: { top: 0, side: 1, bot: 2, opq: 1 }, dirt: { top: 2, side: 2, bot: 2, opq: 1 }, stone: { top: 3, side: 3, bot: 3, opq: 1 },
    sand: { top: 4, side: 4, bot: 4, opq: 1 }, snow: { top: 5, side: 6, bot: 2, opq: 1 }, snowblock: { top: 5, side: 5, bot: 5, opq: 1 },
    log: { top: 8, side: 7, bot: 8, opq: 1 }, birch: { top: 8, side: 10, bot: 8, opq: 1 }, leaf: { top: 9, side: 9, bot: 9, opq: 0 },
    spruce: { top: 11, side: 11, bot: 11, opq: 0 }, gold: { top: 13, side: 13, bot: 13, opq: 1 }, diamond: { top: 14, side: 14, bot: 14, opq: 1 },
    cobble: { top: 15, side: 15, bot: 15, opq: 1 }, sandstone: { top: 28, side: 28, bot: 28, opq: 1 }, ice: { top: 29, side: 29, bot: 29, opq: 1 },
    water: { top: 16, side: 16, bot: 16, opq: 0, anim: 1, drop: 0.12 }, lava: { top: 20, side: 20, bot: 20, opq: 0, anim: 1, drop: 0.1 },
    cloud: { top: -1, side: -1, bot: -1, opq: 1 }
  };
  var DIRS = [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]];
  var SHADE = [0.92, 0.92, 1, 0.62, 0.84, 0.84], CSHADE = [0.93, 0.93, 1, 0.8, 0.9, 0.9];
  var FD = DIRS.map(function (n, d) {
    var a = n[0] ? 0 : n[1] ? 1 : 2, tu = a === 1 ? 0 : (a === 0 ? 2 : 0), tv = a === 1 ? 2 : 1;
    var cs = [[0, 0], [1, 0], [1, 1], [0, 1]].map(function (q) { var p = [0, 0, 0]; p[a] = n[a] > 0 ? 1 : 0; p[tu] = q[0]; p[tv] = q[1]; return { p: p, iu: q[0], iv: q[1] }; });
    var eu = [0, 0, 0], ev = [0, 0, 0]; eu[tu] = 1; ev[tv] = 1;
    var cr = [eu[1] * ev[2] - eu[2] * ev[1], eu[2] * ev[0] - eu[0] * ev[2], eu[0] * ev[1] - eu[1] * ev[0]];
    var dot = cr[0] * n[0] + cr[1] * n[1] + cr[2] * n[2];
    return { n: n, tu: tu, tv: tv, cs: cs, ord: dot < 0 ? [0, 3, 2, 1] : [0, 1, 2, 3] };
  });
  function key(x, y, z) { return ((x + 128) * 256 + (y + 128)) * 256 + (z + 128); }
  function newBuf(cloud) { return { p: [], n: [], c: [], uv: [], fx: [], v: 0, cloud: !!cloud }; }
  function put(cells, x, y, z, t, tint, over) {
    var k = key(x, y, z); if (cells.has(k) && !over) return;
    cells.set(k, { x: x, y: y, z: z, t: t, tint: tint || [1, 1, 1] });
  }
  function opqAt(cells, x, y, z) { var c = cells.get(key(x, y, z)); return c && c.t.opq ? 1 : 0; }
  var AOM = [0.5, 0.68, 0.85, 1], E = 0.0007;
  function emitVoxels(buf, cells, cs, ox, oy, oz) {
    cells.forEach(function (cell) {
      var t = cell.t;
      for (var d = 0; d < 6; d++) {
        var F = FD[d], n = F.n, nb = cells.get(key(cell.x + n[0], cell.y + n[1], cell.z + n[2]));
        if (nb && (nb.t.opq || nb.t === t)) continue;
        var tile = d === 2 ? t.top : d === 3 ? t.bot : t.side, u0 = 0, v0 = 0, tu = F.tu, tv = F.tv, i, k;
        if (tile >= 0) { u0 = (tile % 8) / 8; v0 = 1 - (Math.floor(tile / 8) + 1) / 4; }
        var vp = [], vc = [], vu = [];
        for (k = 0; k < 4; k++) {
          var C = F.cs[k], bx = cell.x + n[0], by = cell.y + n[1], bz = cell.z + n[2], su = C.iu ? 1 : -1, sv = C.iv ? 1 : -1;
          var s1 = opqAt(cells, bx + (tu === 0 ? su : 0), by + (tu === 1 ? su : 0), bz + (tu === 2 ? su : 0));
          var s2 = opqAt(cells, bx + (tv === 0 ? sv : 0), by + (tv === 1 ? sv : 0), bz + (tv === 2 ? sv : 0));
          var s3 = opqAt(cells, bx + (tu === 0 ? su : 0) + (tv === 0 ? sv : 0), by + (tu === 1 ? su : 0) + (tv === 1 ? sv : 0), bz + (tu === 2 ? su : 0) + (tv === 2 ? sv : 0));
          var ao = (s1 && s2) ? 0 : 3 - (s1 + s2 + s3), am = AOM[ao];
          var py = (cell.y + C.p[1]); if (t.drop && C.p[1] === 1) py -= t.drop;
          vp.push(ox + (cell.x + C.p[0]) * cs[0], oy + py * cs[1], oz + (cell.z + C.p[2]) * cs[2]);
          var sh, tn = cell.tint;
          if (buf.cloud) { am = 1 - (1 - am) * 0.4; sh = CSHADE[d]; vc.push(tn[0] * am * sh * (d === 3 ? 0.84 : 1), tn[1] * am * sh * (d === 3 ? 0.9 : 1), tn[2] * am * sh); }
          else { sh = SHADE[d] * (t.anim ? 1 : am); vc.push(tn[0] * sh, tn[1] * sh, tn[2] * sh); }
          vu.push(tile >= 0 ? u0 + (C.iu ? 0.125 - E : E) : 0, tile >= 0 ? v0 + (C.iv ? 0.25 - E : E) : 0);
        }
        var tri = [F.ord[0], F.ord[1], F.ord[2], F.ord[0], F.ord[2], F.ord[3]];
        for (i = 0; i < 6; i++) {
          var q = tri[i];
          buf.p.push(vp[q * 3], vp[q * 3 + 1], vp[q * 3 + 2]); buf.n.push(n[0], n[1], n[2]);
          buf.c.push(vc[q * 3], vc[q * 3 + 1], vc[q * 3 + 2]);
          if (!buf.cloud) { buf.uv.push(vu[q * 2], vu[q * 2 + 1]); buf.fx.push(0, t.anim ? 0.125 : 0, 0); }
        }
        buf.v += 6;
      }
    });
  }
  // two crossed quads (tall grass, flowers, torches); sway at the tip
  function emitCross(buf, x, y, z, w, h, tile, tint, sway, rot) {
    var u0 = (tile % 8) / 8 + E, u1 = (tile % 8) / 8 + 0.125 - E, v0 = 1 - (Math.floor(tile / 8) + 1) / 4 + E, v1 = 1 - Math.floor(tile / 8) / 4 - E;
    for (var q = 0; q < 2; q++) {
      var a = rot + q * PI / 2, dx = Math.cos(a) * w / 2, dz = Math.sin(a) * w / 2;
      var P = [[x - dx, y, z - dz, u0, v0, 0], [x + dx, y, z + dz, u1, v0, 0], [x + dx, y + h, z + dz, u1, v1, sway], [x - dx, y + h, z - dz, u0, v1, sway]], o = [0, 1, 2, 0, 2, 3];
      for (var i = 0; i < 6; i++) {
        var p = P[o[i]];
        buf.p.push(p[0], p[1], p[2]); buf.n.push(0, 1, 0); buf.c.push(tint[0], tint[1], tint[2]); buf.uv.push(p[3], p[4]); buf.fx.push(p[5], 0, 0);
      }
      buf.v += 6;
    }
  }
  function toGeo(buf) {
    var g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(buf.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(buf.n, 3)); g.setAttribute('color', new T.Float32BufferAttribute(buf.c, 3));
    if (!buf.cloud) { g.setAttribute('uv', new T.Float32BufferAttribute(buf.uv, 2)); g.setAttribute('aFx', new T.Float32BufferAttribute(buf.fx, 3)); }
    g.computeBoundingSphere(); return g;
  }
  function jt(r, a) { var j = 1 + (r() - 0.5) * a; return [j, j, j]; }

  /* ------------------------------------------------------------ trees (voxel L-system-ish rules) */
  function treeSmall(cells, x, y, z, kind, r) {
    var h = 3 + ((r() * 2) | 0), i, dx, dz, lt = kind === 'spruce' ? TY.spruce : TY.leaf, tint = kind === 'birch' ? [1.18, 1.15, 0.9] : kind === 'spruce' ? [1, 1, 1] : jt(r, 0.2);
    for (i = 0; i < h + (kind === 'spruce' ? 1 : 0); i++) put(cells, x, y + i, z, kind === 'birch' ? TY.birch : TY.log, [1, 1, 1], true);
    function layer(ly, rad, plus, skip) {
      for (dx = -rad; dx <= rad; dx++) for (dz = -rad; dz <= rad; dz++) {
        if (plus && Math.abs(dx) + Math.abs(dz) > rad) continue;
        if (skip && Math.abs(dx) === rad && Math.abs(dz) === rad && r() < 0.5) continue;
        if (dx === 0 && dz === 0 && ly < y + h) continue;
        put(cells, x + dx, ly, z + dz, lt, kind === 'oak' ? jt(r, 0.2) : tint);
      }
    }
    if (kind === 'spruce') { layer(y + 1, 1, false, false); layer(y + 2, 1, true, false); layer(y + 3, 1, false, false); layer(y + 4, 1, true, false); layer(y + 5, 0, false, false); }
    else { layer(y + h - 1, 1, false, true); layer(y + h, 1, false, true); layer(y + h + 1, 1, true, false); }
  }
  function treeGiant(cells, kind, r) {
    var i, dx, dy, dz, H = kind === 'spruce' ? 12 : 10;
    for (i = 0; i < H; i++) put(cells, 0, i, 0, kind === 'birch' ? TY.birch : TY.log, [1, 1, 1], true);
    if (kind === 'spruce') {
      for (i = 2; i < H + 3; i++) {
        var rad = Math.max(0, Math.round((H + 3 - i) * 0.34)); if (i % 2) rad = Math.max(0, rad - 1);
        for (dx = -rad; dx <= rad; dx++) for (dz = -rad; dz <= rad; dz++) if (dx * dx + dz * dz <= rad * rad + 1 && !(dx === 0 && dz === 0 && i < H)) put(cells, dx, i, dz, TY.spruce, [1, 1, 1]);
      }
    } else {
      for (dx = -4; dx <= 4; dx++) for (dy = -3; dy <= 3; dy++) for (dz = -4; dz <= 4; dz++) {
        var d2 = dx * dx + dz * dz + dy * dy * 1.5; if (d2 > 11 + r() * 6) continue;
        if (dx === 0 && dz === 0 && dy < 0) continue;
        put(cells, dx, H - 1 + dy + 2, dz, TY.leaf, kind === 'birch' ? [1.2, 1.15, 0.85] : jt(r, 0.25));
      }
    }
  }

  /* ------------------------------------------------------------ island generator */
  function buildIsland(r, size, atlasOk, withTrees) {
    var n = 8, half = n / 2, c = size * 2 / n, x, z, y, i;
    var q = r(), biome = q < 0.5 ? 'grass' : q < 0.66 ? 'snow' : q < 0.82 ? 'desert' : 'volcano';
    var ph = r() * 9, cells = new Map(), cols = [], surf = [];
    for (x = 0; x < n; x++) { cols.push([]); for (z = 0; z < n; z++) {
      var dx = x + 0.5 - half, dz = z + 0.5 - half, d = Math.sqrt(dx * dx + dz * dz) / half + (Math.sin(x * 1.7 + ph) + Math.cos(z * 2.1 + ph)) * 0.05;
      if (d > 0.98) { cols[x].push(null); continue; }
      var pk = d < 0.55 ? Math.floor((0.55 - d) * (biome === 'desert' ? 2.2 : 6) * (0.3 + r() * 0.9)) : 0; if (pk > 3) pk = 3;
      cols[x].push({ pk: pk, L: 2 + Math.floor((1 - d) * 3.2 + r() * 1.2), d: d });
    } }
    // pool
    var pool = r() < 0.55 && cols[3][3] && cols[4][4], poolT = biome === 'volcano' ? TY.lava : biome === 'snow' ? TY.ice : TY.water;
    var px = 3 + ((r() * 2) | 0), pz = 3 + ((r() * 2) | 0);
    function inPool(a, b) { return pool && Math.abs(a - px) + Math.abs(b - pz) <= 1; }
    for (x = 0; x < n; x++) for (z = 0; z < n; z++) {
      var col = cols[x][z]; if (!col) continue;
      if (inPool(x, z)) col.pk = 0;
      var top = -1 + col.pk, bot = -col.L;
      for (y = top; y >= bot; y--) {
        var dpt = top - y, t, tint = jt(r, 0.14);
        if (dpt === 0) {
          if (inPool(x, z)) t = poolT;
          else if (biome === 'snow') t = TY.snow;
          else if (biome === 'desert') t = TY.sand;
          else if (biome === 'volcano') t = r() < 0.4 ? TY.cobble : TY.stone;
          else t = col.pk >= 2 ? TY.snow : col.pk === 1 && r() < 0.4 ? TY.stone : TY.grass;
        } else if (dpt <= 2 && col.pk <= 1) t = biome === 'desert' ? TY.sandstone : biome === 'volcano' ? TY.stone : TY.dirt;
        else t = (biome === 'desert' && dpt <= 3) ? TY.sandstone : TY.stone;
        if (t === TY.stone && r() < (biome === 'volcano' ? 0.12 : 0.06)) t = r() < 0.6 ? TY.gold : TY.diamond;
        put(cells, x, y, z, t, t === TY.cobble ? [0.8, 0.78, 0.76] : tint);
      }
      if (!inPool(x, z)) surf.push({ x: x, z: z, y: top + 1, t: cells.get(key(x, top, z)).t, pk: col.pk });
    }
    if (withTrees && (biome === 'grass' || biome === 'snow')) {
      var nt = 1 + (r() < 0.5 ? 1 : 0), tries = 0;
      while (nt > 0 && tries++ < 12 && surf.length) {
        var s = surf[(r() * surf.length) | 0];
        if (s.pk > 0 || s.x < 1 || s.x > n - 2 || s.z < 1 || s.z > n - 2 || (s.t !== TY.grass && s.t !== TY.snow)) continue;
        treeSmall(cells, s.x, s.y, s.z, biome === 'snow' ? 'spruce' : (r() < 0.55 ? 'oak' : 'birch'), r); nt--;
      }
    }
    var buf = newBuf(false);
    emitVoxels(buf, cells, [c, c, c], -half * c, 0, -half * c);
    return { buf: buf, surf: surf, c: c, half: half, biome: biome, cells: cells };
  }

  /* ------------------------------------------------------------ mountains (hero silhouettes) */
  function buildMountain(r, g, withAll) {
    var cells = new Map(), x, z, y, ph = r() * 9, ph2 = r() * 9, cx0 = (g - 1) / 2, ex = (r() - 0.5) * 3, ez = (r() - 0.5) * 3;
    for (x = 0; x < g; x++) for (z = 0; z < g; z++) {
      var d = Math.sqrt((x - cx0) * (x - cx0) + (z - cx0) * (z - cx0)) / (g / 2), d2 = Math.sqrt((x - cx0 - ex) * (x - cx0 - ex) + (z - cx0 - ez) * (z - cx0 - ez)) / (g / 2);
      var ridge = 0.72 + 0.5 * (Math.sin(x * 1.3 + ph) * Math.cos(z * 1.1 + ph2) * 0.5 + 0.5), p = Math.max(Math.pow(Math.max(0, 1 - d), 1.1), Math.pow(Math.max(0, 1 - d2 * 1.3), 1.2) * 0.9);
      var H = Math.round(p * ridge * 15 + (d < 0.95 ? 1 : 0)); if (H < 1) continue;
      for (y = 0; y < H; y++) {
        var t, tint = jt(r, 0.14);
        if (y >= 10) t = TY.snowblock; else if (y >= 5) t = r() < 0.06 ? (r() < 0.5 ? TY.gold : TY.diamond) : (r() < 0.2 ? TY.cobble : TY.stone);
        else if (y === H - 1 && y < 4) t = TY.grass; else if (y >= H - 3 && y < 4) t = TY.dirt; else t = TY.stone;
        put(cells, x, y, z, t, tint);
      }
    }
    var buf = newBuf(false); emitVoxels(buf, cells, [340, 340, 340], -g * 170, 0, -g * 170); return buf;
  }

  /* ------------------------------------------------------------ theme */
  function themeMC(ctx) {
    var rnd = ctx.rnd || Math.random, disposables = [], undo = [];
    var atlas = buildAtlas(), ramp = buildRamp();
    call(ctx, 'setSky', [0.28, 0.52, 0.96], [0.6, 0.79, 1.0], [0.82, 0.93, 1.0], 0.8);
    call(ctx, 'setEnv', 0.28);
    call(ctx, 'setLights', { hemi: 1.05, sun: 1.25, sunColor: 0xfff1d0, hemiSky: 0xcfe6ff, hemiGround: 0x8c9a6c });
    call(ctx, 'setTone', 1.0, 'neutral');
    call(ctx, 'recolorRamps', [0xffffff], 0.78, 1.08);
    call(ctx, 'rimColor', 0xffd23a);
    call(ctx, 'streakColor', 0xffffff);
    call(ctx, 'setHud', { font: '"Courier New","Lucida Console",monospace', accent: '#7ee34a', accent2: '#ffd23a', text: '#ffffff' });
    call(ctx, 'setPost', { bloom: 0.55, bloomThreshold: 1.08, saturation: 1.12, contrast: 1.04, exposure: 1.0, tint: [1, 1, 1], lift: [0, 0, 0], vignette: 0.12, grain: 0, aberration: 0, scanlines: 0, speedBlur: 0.35, rays: 0.5 });
    call(ctx, 'setGodRays', 0.5, [1.0, 0.94, 0.72]);
    call(ctx, 'setPixelation', 3);
    call(ctx, 'setRampFx', { macro: 0.12, wear: 0, detail: 0.1, scale: 1, wet: 0, dust: 0 });
    setProp(ctx.fog, 'near', 5000); setProp(ctx.fog, 'far', 24000);
    var rm = ctx.rampMat;
    if (ramp) {
      var tm = tex(ramp.col), tn = tex(ramp.nor), tr = tex(ramp.ro), te = tex(ramp.em);
      disposables.push(tm, tn, tr, te);
      call(ctx, 'setRampMaps', { map: tm, normalMap: tn, roughnessMap: tr, normalScale: [1.1, 1.1] });
      try { if (rm) { if (tm.repeat && rm.map && rm.map.repeat) te.repeat.copy(rm.map.repeat); rm.emissiveMap = te; if (rm.emissive) rm.emissive.setHex(0xffffff); rm.emissiveIntensity = 0.55; rm.needsUpdate = true; undo.push(function () { rm.emissiveMap = null; rm.needsUpdate = true; }); } } catch (e) {}
    }
    setProp(rm, 'roughness', 1); setProp(rm, 'metalness', 0); setProp(rm, 'envMapIntensity', 0.25);
    var sl = ctx.slabMat; if (sl) { try { if (sl.color) sl.color.setHex(0x74726f); } catch (e) {} setProp(sl, 'roughness', 1); setProp(sl, 'metalness', 0); }

    /* shared atlas material: wind sway, animated 16px water/lava frames, flickering emissive */
    var U = { value: 0 }, aMap = atlas ? tex(atlas.col) : null, aEm = atlas ? tex(atlas.em) : null;
    if (aMap) disposables.push(aMap, aEm);
    var blockMat = new T.MeshLambertMaterial({ vertexColors: true, map: aMap, alphaTest: 0.5, side: T.DoubleSide, emissive: 0xffffff, emissiveMap: aEm, emissiveIntensity: 1.6 });
    blockMat.onBeforeCompile = function (sh) {
      sh.uniforms.uTime = U;
      sh.vertexShader = 'attribute vec3 aFx; uniform float uTime;\n' + sh.vertexShader
        .replace('#include <uv_vertex>', '#include <uv_vertex>\n float fr = floor(mod(uTime * 3.0, 4.0)) * aFx.y;\n#ifdef USE_MAP\n vMapUv.x += fr;\n#endif\n#ifdef USE_EMISSIVEMAP\n vEmissiveMapUv.x += fr;\n#endif')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n if (aFx.x > 0.0) { vec4 wp = modelMatrix * vec4(transformed, 1.0); transformed.x += sin(uTime * 2.1 + wp.x * 0.013 + wp.z * 0.011) * aFx.x; transformed.z += cos(uTime * 1.7 + wp.z * 0.012 - wp.x * 0.01) * aFx.x * 0.6; }');
    };
    var cloudMat = new T.MeshBasicMaterial({ vertexColors: true });
    disposables.push(blockMat, cloudMat);
    var geos = [];

    call(ctx, 'replaceIslands', function (THREE_, r, size) {
      var res = buildIsland(r, size, !!atlas, true);
      if (res.buf.v / 3 > 770) res = buildIsland(r, size, !!atlas, false);
      var buf = res.buf, c = res.c, surf = res.surf, tint = [1, 1, 1], k;
      if (atlas && surf.length) {
        var nf = 4 + ((r() * 5) | 0);
        for (k = 0; k < nf && buf.v / 3 < 770; k++) {
          var s = surf[(r() * surf.length) | 0]; if (s.pk > 1) continue;
          var gx = (s.x - res.half + 0.15 + r() * 0.7) * c, gz = (s.z - res.half + 0.15 + r() * 0.7) * c, gy = s.y * c, rt = r() * PI;
          if (s.t === TY.grass) { var fl = r(); if (fl < 0.55) emitCross(buf, gx, gy, gz, c * 0.8, c * 0.62, 24, [0.95, 1.05, 0.9], c * 0.12, rt); else emitCross(buf, gx, gy, gz, c * 0.5, c * 0.55, fl < 0.8 ? 25 : 26, tint, c * 0.1, rt); }
          else if (s.t === TY.snow && r() < 0.3) emitCross(buf, gx, gy, gz, c * 0.7, c * 0.5, 24, [0.85, 1, 0.9], c * 0.08, rt);
          else if (s.t === TY.sand && r() < 0.3) emitCross(buf, gx, gy, gz, c * 0.7, c * 0.5, 24, [1.2, 1.0, 0.5], c * 0.08, rt);
        }
        if (r() < 0.35 && buf.v / 3 < 780) { var ts = surf[(r() * surf.length) | 0]; if (ts.pk === 0) emitCross(buf, (ts.x - res.half + 0.5) * c, ts.y * c, (ts.z - res.half + 0.5) * c, c * 0.5, c * 0.8, 27, tint, 0, PI / 4); }
      }
      var g = new THREE_.Group(), geo = toGeo(buf); geos.push(geo);
      g.add(new THREE_.Mesh(geo, atlas ? blockMat : cloudMat)); return g;
    });
    call(ctx, 'replaceClouds', function (THREE_, r) {
      var cells = new Map(), sx = 3 + ((r() * 3) | 0), sz = 2 + ((r() * 3) | 0), x, z, c = 170 + r() * 120, buf = newBuf(true);
      for (x = 0; x < sx; x++) for (z = 0; z < sz; z++) { if ((x === 0 || x === sx - 1) && (z === 0 || z === sz - 1) && r() < 0.5) continue; put(cells, x, 0, z, TY.cloud, [1 - r() * 0.03, 1 - r() * 0.02, 1]); }
      for (var e = 0; e < 3; e++) put(cells, (r() * sx) | 0, 1, (r() * sz) | 0, TY.cloud, [1, 1, 1]);
      cells.forEach(function (cl, kk) { if (cl.y === 1 && !cells.get(key(cl.x, 0, cl.z))) cells.delete(kk); });
      emitVoxels(buf, cells, [c, c * 0.42, c], -sx * c / 2, 0, -sz * c / 2);
      var gc = toGeo(buf); geos.push(gc);
      var g = new THREE_.Group(); g.add(new THREE_.Mesh(gc, cloudMat)); return g;
    });

    /* distant hero props: stepped voxel mountains with snow caps, giant trees */
    if (atlas) {
      var mv = [], tv = [], mi, gi;
      for (mi = 0; mi < 5; mi++) { var mg = toGeo(buildMountain(rnd, 11)); mv.push(mg); geos.push(mg); }
      pick(ctx, 12, function (i, k) {
        var side = k % 2 ? 1 : -1, p = pAt(ctx, i, side * (5600 + rnd() * 3400), -700 - rnd() * 300), m = new T.Mesh(mv[k % mv.length], blockMat);
        m.position.set(p[0], p[1], p[2]); m.scale.set(0.9 + rnd() * 0.4, 0.85 + rnd() * 0.45, 0.9 + rnd() * 0.4); m.rotation.y = rnd() * PI * 2; m.frustumCulled = false; addMesh(ctx, m);
      });
      ['oak', 'spruce', 'birch'].forEach(function (kind) {
        var cells = new Map(), b = newBuf(false); treeGiant(cells, kind, rnd); emitVoxels(b, cells, [240, 240, 240], -120, 0, -120);
        var tg = toGeo(b); tv.push(tg); geos.push(tg);
      });
      pick(ctx, 8, function (i, k) {
        var side = k % 2 ? -1 : 1, p = pAt(ctx, Math.min(ctx.path.length - 1, i + 3), side * (3300 + rnd() * 1300), -300 - rnd() * 200), m = new T.Mesh(tv[k % 3], blockMat), s = 0.9 + rnd() * 0.3;
        m.position.set(p[0], p[1], p[2]); m.scale.set(s, s, s); m.rotation.y = rnd() * 6.28; m.frustumCulled = false; addMesh(ctx, m);
      });
    }

    /* real CC0 blocky models (Kenney Nature Kit, pack_voxel.js) via NatureKit: chunky block islands with trees,
       bushes and flowers baked in (placed below the track so nothing blocks the run), and floating terrain chunks */
    var VOX = window.NatureKit && window.NaturePacks && NaturePacks.voxel, nat = null;
    if (VOX && ctx.path && ctx.path.length > 4) {
      var vHash = function (x, z) { var s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return s - Math.floor(s); };
      var vDeep = function (x, z, pt) { return pt.p[1] - 400 - vHash(x, z) * 1500; };
      var vFloat = function (x, z, pt) { return pt.p[1] + (vHash(x, z) - 0.5) * 900; };
      var PG = { grass: 0x6fd23a, dirt: 0xb06f3c, stone: 0x8e96a3, leafsGreen: 0x3fb950, woodBark: 0x7a4a24, colorRed: 0xff4d6d, colorYellow: 0xffd23a };
      var PO = { grass: 0x6fd23a, dirt: 0xb06f3c, stone: 0x8e96a3, leafsGreen: 0x3fb950, woodBark: 0x7a4a24, colorRed: 0xff4d6d, colorYellow: 0xffd23a };
      var PP = { grass: 0x4fbf5a, dirt: 0x9b5f36, stone: 0x7d8794, leafsGreen: 0x1f8a5b, woodBark: 0x5c3a1e, colorRed: 0xff4d6d, colorYellow: 0xffd23a };
      var PC = { grass: 0x9ee05a, dirt: 0xb06f3c, stone: 0x9aa0a6, woodBirch: 0xf2e6d0, leafsFall: 0xff9ac8, colorYellow: 0xffd23a };
      var PS = { stoneDark: 0x6b7585, stone: 0x9aa7b8, grass: 0x9aa7b8 };
      var PK = { grass: 0x7ddc3a, dirt: 0xa8693a };
      nat = NatureKit.scatter(ctx, { path: ctx.path, seed: 9001, chunks: 6, far: 16000, items: [
        { pack: 'voxel', ids: ['voxel_isle_grass'], palette: PG, palKey: 'vox_g', n: 45, h: [1000, 1700], lat: [2600, 8000], y: vDeep, sway: 0, jitter: .12 },
        { pack: 'voxel', ids: ['voxel_isle_oak'], palette: PO, palKey: 'vox_o', n: 40, h: [1100, 1800], lat: [2600, 8000], y: vDeep, sway: .008, jitter: .12 },
        { pack: 'voxel', ids: ['voxel_isle_pine'], palette: PP, palKey: 'vox_p', n: 40, h: [1000, 1700], lat: [2600, 8000], y: vDeep, sway: .008, jitter: .12 },
        { pack: 'voxel', ids: ['voxel_isle_cherry'], palette: PC, palKey: 'vox_c', n: 25, h: [1000, 1600], lat: [2800, 8000], y: vDeep, sway: .008, jitter: .12 },
        { pack: 'voxel', ids: ['voxel_isle_stone'], palette: PS, palKey: 'vox_s', n: 30, h: [800, 1500], lat: [3000, 9000], y: vDeep, sway: 0, jitter: .1 },
        { pack: 'voxel', ids: ['voxel_chunk'], palette: PK, palKey: 'vox_k', n: 500, h: [120, 320], lat: [1400, 5000], y: vFloat, sway: 0, jitter: .1, tilt: .3 }
      ] });
    }

    /* square sun + moon + halo + stars */
    var sunDir = [0.5, 0.45, -0.6], s1 = sprite('sun'), s2 = sprite('moon'), s3 = sprite('halo');
    function skyPlane(mat, size, dir, dist, order) {
      var m = new T.Mesh(new T.PlaneGeometry(size, size), mat); m.frustumCulled = false; m.renderOrder = order; addMesh(ctx, m);
      var d = new T.Vector3(dir[0], dir[1], dir[2]).normalize();
      call(ctx, 'addAnimated', function () { if (!ctx.camera) return; m.position.copy(ctx.camera.position).addScaledVector(d, dist); m.lookAt(ctx.camera.position); });
      disposables.push(mat, m.geometry);
    }
    if (s1 && s2 && s3) {
      var tS = tex(s1), tM = tex(s2), tH = tex(s3); disposables.push(tS, tM, tH);
      skyPlane(new T.MeshBasicMaterial({ map: tH, transparent: true, blending: T.AdditiveBlending, fog: false, depthWrite: false, toneMapped: false }), 14000, sunDir, 17000, -6);
      skyPlane(new T.MeshBasicMaterial({ map: tS, fog: false, depthWrite: false, toneMapped: false }), 3600, sunDir, 17000, -5);
      skyPlane(new T.MeshBasicMaterial({ map: tM, fog: false, depthWrite: false, toneMapped: false }), 2400, [-0.55, 0.38, 0.62], 17000, -5);
    }
    var sn = 520, sp = new Float32Array(sn * 3), sc = new Float32Array(sn * 3), i2;
    for (i2 = 0; i2 < sn; i2++) {
      var uu = rnd() * 2 - 1, aa = rnd() * PI * 2, ss = Math.sqrt(1 - uu * uu); if (uu < 0.05) uu = -uu + 0.05;
      sp[i2 * 3] = Math.cos(aa) * ss * 20000; sp[i2 * 3 + 1] = uu * 20000; sp[i2 * 3 + 2] = Math.sin(aa) * ss * 20000;
      var br = 0.5 + rnd() * 0.5; sc[i2 * 3] = br; sc[i2 * 3 + 1] = br; sc[i2 * 3 + 2] = br * 0.95;
    }
    var sg = new T.BufferGeometry(); sg.setAttribute('position', new T.BufferAttribute(sp, 3)); sg.setAttribute('color', new T.BufferAttribute(sc, 3));
    var sm = new T.PointsMaterial({ size: 2, vertexColors: true, sizeAttenuation: false, transparent: true, opacity: 0.4, depthWrite: false, fog: false }), stars = new T.Points(sg, sm);
    stars.frustumCulled = false; stars.renderOrder = -7; addMesh(ctx, stars); disposables.push(sg, sm);
    call(ctx, 'addAnimated', function () { if (ctx.camera) stars.position.copy(ctx.camera.position); });
    if (nat) call(ctx, 'addAnimated', function (t) { nat.update(ctx.camera, t); });

    /* block particles: falling leaves / pollen as little cubes */
    var NP = 220, R = 1900, D = 2 * R, pg = new T.BoxGeometry(1, 1, 1), pm = new T.MeshBasicMaterial({ color: 0xffffff }), inst = new T.InstancedMesh(pg, pm, NP);
    var ppos = new Float32Array(NP * 3), pvy = new Float32Array(NP), pph = new Float32Array(NP), psz = new Float32Array(NP), dummy = new T.Object3D(), pc = new T.Color();
    var pals = [0x4aa02a, 0x5cb83a, 0x3a8a22, 0x4aa02a, 0xffe055, 0xffd23a, 0xa8d86a, 0xf0a0c0];
    for (i2 = 0; i2 < NP; i2++) {
      ppos[i2 * 3] = (rnd() - 0.5) * D; ppos[i2 * 3 + 1] = (rnd() - 0.5) * D; ppos[i2 * 3 + 2] = (rnd() - 0.5) * D;
      pvy[i2] = 40 + rnd() * 90; pph[i2] = rnd() * 20; psz[i2] = 12 + rnd() * 16; pc.setHex(pals[(rnd() * pals.length) | 0]); inst.setColorAt(i2, pc);
    }
    inst.frustumCulled = false; addMesh(ctx, inst); disposables.push(pg, pm);
    var cloudsG = ctx.clouds, cloudBase = cloudsG && cloudsG.position ? cloudsG.position.x : 0;
    call(ctx, 'addAnimated', function (t, dt) {
      dt = dt || 0.016; U.value = t;
      blockMat.emissiveIntensity = 1.5 + 0.22 * Math.sin(t * 8.7) + 0.14 * Math.sin(t * 21.3 + 1.3) + 0.08 * Math.sin(t * 3.1);
      if (cloudsG && cloudsG.position) cloudsG.position.x = cloudBase + Math.sin(t * 0.03) * 700;
      var cp = ctx.camera ? ctx.camera.position : { x: 0, y: 0, z: 0 }, j, k;
      for (j = 0; j < NP; j++) {
        k = j * 3;
        ppos[k] += Math.sin(t * 0.8 + pph[j]) * 50 * dt; ppos[k + 1] -= pvy[j] * dt; ppos[k + 2] += Math.cos(t * 0.6 + pph[j] * 1.3) * 50 * dt;
        ppos[k] = cp.x + ((ppos[k] - cp.x + R) % D + D) % D - R; ppos[k + 1] = cp.y + ((ppos[k + 1] - cp.y + R) % D + D) % D - R; ppos[k + 2] = cp.z + ((ppos[k + 2] - cp.z + R) % D + D) % D - R;
        dummy.position.set(ppos[k], ppos[k + 1], ppos[k + 2]); dummy.rotation.set(t * 0.9 + pph[j], t * 1.3 + pph[j] * 2, 0); dummy.scale.setScalar(psz[j]); dummy.updateMatrix();
        inst.setMatrixAt(j, dummy.matrix);
      }
      inst.instanceMatrix.needsUpdate = true;
    });

    return function () {
      try { undo.forEach(function (f) { f(); }); } catch (e) {}
      try { if (cloudsG && cloudsG.position) cloudsG.position.x = cloudBase; } catch (e) {}
      disposables.forEach(function (d) { try { d.dispose(); } catch (e) {} });
      geos.forEach(function (d) { try { d.dispose(); } catch (e) {} });
      try { inst.dispose(); } catch (e) {}
      try { if (nat) nat.dispose(); } catch (e) {}
    };
  }

  (window.ThemePack = window.ThemePack || []).push({ id: 'minecraft', name: 'Minecraft-like', apply: themeMC });
})();
