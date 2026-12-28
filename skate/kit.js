/* SKATE CITY - building kit. Everything on the banks is put together from boxes, tubes, beams and flat pictures that share one photo sheet,
   so the whole city is drawn in a few calls. Units: 1 = 1 inch. A door is 84 tall, a storey 170, a person 72.

   var K = SkateKit.make(ctx, river);                     one per scenery file; all of them end up in the same meshes
   var F = K.place(i, side, D, w, d, h, o);               a building plot. i = point on the track (-60 .. river.n + 100), side = -1 | 1, D = distance of its FRONT from the track
                                                          (use river.D1 + 700 or more: D1 is the top of the channel wall, a road runs at D1 + 170 .. 580). w = width along the track, d = depth, h = height.
                                                          Returns null when the plot is taken, not on flat ground, or too close to the track: then just skip it.
   var F = K.spot(i, side, D);                            a bare point on the ground, no plot is claimed (poles, fence, weeds). null when another part of the track is closer.
   Inside F everything is local: x = along the track, y = up from the ground, z = towards the track. F.drop = how far down the ground falls below y = 0 inside the plot: start walls at y = -F.drop.
   F.box(x, y, z, w, h, d, mat, o)                        x, z = centre, y = bottom. o: { tint, top: material of the top, topTint, ry, skip: 'fblrtu' faces to leave out }
   F.pic(name, x, y, z, w, h, o)                          flat picture facing +z, x = centre, y = bottom. o: { ry: 0 | PI/2 (faces +x) | -PI/2 (faces -x) | PI, tint, rep: times it repeats sideways }. Keep it 8 units in front of the wall.
   F.quad(a, b, c, d, mat, o)                             any flat four corners, anticlockwise seen from the front
   F.cyl(x, y, z, r0, r1, h, mat, o)                      upright tube or cone, r0 = bottom, r1 = top. o: { seg: 10, cap: 1, tint }
   F.beam(a, b, t, mat, o)                                square bar from a to b, t thick
   F.tube(a, b, r, mat, o)                                round pipe from a to b in any direction. o: { seg: 10, cap: true, r1: other end's radius, inside: true to see it from within }
   F.cut(name, x, y, z, w, h, o)                          see-through picture, both sides visible (fence, leaf, weeds, lattice). o: { ry, tilt, rep, repY, tint }
   F.world(x, y, z)                                       local point -> [x, y, z] in the world
   K.wire(a, b, sag)                                      hanging cable between two world points
   K.rnd()  0..1, always the same order;  K.lite = true on phones: build about half
   mat:  brick worn corr rust roof ply plate pave granite conc asph flat      (tint = the average colour you want the surface to have, '#rrggbb')
   pics: win win2 win3 winlow winshop shutter shutterA shutterB door dock boarded vent box1 box2 box3 box4 (container sides) wagon1..4  art1..6 (graffiti, use F.cut)
         sign1..6 (billboards, twice as wide as high)
   cuts: fence leaf weeds lattice art1..6

   K.along(side, D, step, fn, o)                          walks along the bank and calls fn(F, i, k) every `step` units where the ground is free of other tracks. o: { from, to, jitter }
   K.ribbon(name, side, D, h, o)                          one long upright band that follows the ground (fence, wall, guard rail). o: { from, to, y: height of its foot, unit: units per picture repeat, cut: true for see-through pictures, tint, both: draw the back too }
   K.convoy(side, D, len, gap, fn, o)                     wagons standing on rails: fn(F, k) for each, F already turned and tilted along the line. o: { from, to, start }
   K.across(i, y1, clear)                                 frame for a bridge over the channel at point i, or null when it would come too near the track */
(function () {
  'use strict';
  var PI = Math.PI, SIZE = 512;
  /* repeating photos: file, units per repeat, roughness */
  var MAT = { brick: ['factory_brick', 210, .95], worn: ['painted_worn_brick', 210, .92], corr: ['corrugated_iron', 170, .62], rust: ['rusty_painted_metal', 190, .7], roof: ['bitumen', 420, .96], ply: ['plywood', 150, .85], plate: ['metal_plate', 150, .5], pave: ['concrete_pavement', 240, .95], granite: ['granite_tile', 190, .5], conc: ['concrete_wall_008', 400, .93], asph: ['asphalt_02', 400, .95], flat: [null, 100, .8] };
  /* pictures: file, column, row, columns, rows, roughness */
  var PIC = {}; ['win', 'win2', 'win3', 'shutter', 'shutterA', 'shutterB', 'door', 'dock', 'winlow', 'boarded', 'vent', 'winshop', 'box1', 'box2', 'box3', 'box4'].forEach(function (n, i) { PIC[n] = ['facade.jpg', i % 4, i >> 2, 4, 4, /^win/.test(n) ? .22 : /shut|dock|box/.test(n) ? .6 : .85]; });
  for (var q = 0; q < 4; q++) PIC['wagon' + (q + 1)] = ['wagons.jpg', 0, q, 1, 4, .75];
  ['fence', 'leaf', 'weeds', 'lattice'].forEach(function (n, i) { PIC[n] = ['cutouts.webp', i % 2, i >> 1, 2, 2, .8]; });
  [0, 1, 2, 4, 6, 11].forEach(function (k, i) { PIC['art' + (i + 1)] = ['wallart.webp', k % 2, k >> 1, 2, 6, .7]; });
  for (q = 0; q < 6; q++) PIC['sign' + (q + 1)] = ['signs.jpg', q % 2, q >> 1, 2, 3, .85];
  var LAY = {}, ORDER = []; Object.keys(MAT).forEach(function (n) { LAY[n] = ORDER.length; ORDER.push(n); }); Object.keys(PIC).forEach(function (n) { LAY[n] = ORDER.length; ORDER.push(n); });

  function pool(ctx, river) {
    if (river.pool) return river.pool;
    var T = window.THREE, C = window.SkateCity, lite = C.phone(), P = { chunks: {}, claims: new Map(), wires: [], dead: false, tex: null, lite: lite, meshes: [], n: 0, why: { tried: 0, otherTrack: 0, inChannel: 0, nearTrack: 0, steep: 0, taken: 0 } };
    var U = { uKit: { value: null }, uMean: { value: ORDER.map(function () { return new T.Vector3(.2, .2, .2); }) } };
    function mk(cut) {
      var m = new T.MeshStandardMaterial({ vertexColors: true, roughness: 1, metalness: 0, envMapIntensity: .5, side: cut ? T.DoubleSide : T.FrontSide, transparent: cut, depthWrite: !cut });
      m.onBeforeCompile = function (sh) {
        sh.uniforms.uKit = U.uKit; sh.uniforms.uMean = U.uMean;
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aKit;attribute vec2 aUv;varying vec4 vKit;varying vec2 vUk;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvKit=aKit;vUk=aUv;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vKit;varying vec2 vUk;uniform sampler2DArray uKit;uniform vec3 uMean[' + ORDER.length + '];float kh(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}float kn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(kh(i),kh(i+vec2(1,0)),f.x),mix(kh(i+vec2(0,1)),kh(i+vec2(1,1)),f.x),f.y);}')
          .replace('#include <map_fragment>', 'int kl=int(vKit.x+.5);vec4 kt=texture(uKit,vec3(vUk,float(kl)));' + (cut ? 'if(kt.a<.02)discard;kt.rgb/=max(kt.a,.05);diffuseColor.a*=min(1.,kt.a*1.15);' : '') +
            'vec3 kc=kt.rgb;if(vKit.z>.5){if(vKit.z<1.5)kc=kc/uMean[kl];/* weather: dirt at the foot, soft streaks from the top, big uneven patches */float gx=vUk.x*7.3,gy=vKit.w;kc*=mix(.62,1.,smoothstep(-20.,190.,gy+70.*kn(vec2(gx*.8,3.))))*(.86+.28*kn(vec2(gx*.21,gy*.0042)))*(1.-.22*smoothstep(.52,.86,kn(vec2(gx*3.1,gy*.0025+9.))));}diffuseColor.rgb*=kc;')
          .replace('#include <roughnessmap_fragment>', 'float roughnessFactor=vKit.y;');
      };
      m.customProgramCacheKey = function () { return 'skatekit' + (cut ? 1 : 0); }; return m;
    }
    P.solid = mk(false); P.cut = mk(true); P.line = new T.LineBasicMaterial({ color: 0x23262a, transparent: true, opacity: .8 });
    /* the photo sheet: every material and picture is one layer */
    var S = lite ? 256 : SIZE, files = {}; ORDER.forEach(function (n) { var f = MAT[n] ? MAT[n][0] && MAT[n][0] + '.jpg' : PIC[n][0]; if (f) files[f] = 1; });
    var M = T.DefaultLoadingManager; M.itemStart('skate kit'); /* the loading screen waits for the sheet */
    var names = Object.keys(files); Promise.all(names.map(function (f) { return C.image('photos/' + f); })).then(function (L) {
      if (P.dead) { M.itemEnd('skate kit'); return; } var by = {}; names.forEach(function (f, i) { by[f] = L[i]; });
      var n = S * S * 4, data = new Uint8Array(n * ORDER.length), cv = document.createElement('canvas'); cv.width = cv.height = S; var g = cv.getContext('2d', { willReadFrequently: true });
      var one = function (nm, k) {
        g.clearRect(0, 0, S, S); var im, c = PIC[nm]; if (c) { im = by[c[0]]; if (im) { var w = im.width / c[3], h = im.height / c[4]; g.drawImage(im, c[1] * w + .5, c[2] * h + .5, w - 1, h - 1, 0, 0, S, S); } } else if (MAT[nm][0]) { im = by[MAT[nm][0] + '.jpg']; if (im) g.drawImage(im, 0, 0, S, S); } else { g.fillStyle = '#bcbcbc'; g.fillRect(0, 0, S, S); }
        var d = g.getImageData(0, 0, S, S).data, r = 0, gg = 0, b = 0, m = 0; for (var row = 0; row < S; row++) data.set(d.subarray((S - 1 - row) * S * 4, (S - row) * S * 4), k * n + row * S * 4); /* bottom row first */
        for (var i = 0; i < n; i += 64) { r += Math.pow(d[i] / 255, 2.2); gg += Math.pow(d[i + 1] / 255, 2.2); b += Math.pow(d[i + 2] / 255, 2.2); m++; } U.uMean.value[k].set(Math.max(.01, r / m), Math.max(.01, gg / m), Math.max(.01, b / m));
      };
      var q = 0; (function next() { if (P.dead) { M.itemEnd('skate kit'); return; } if (q < ORDER.length) { for (var e = 0; e < 3 && q < ORDER.length; e++, q++) one(ORDER[q], q); setTimeout(next, 0); return; } finish(); })();
      function finish() { var t = new T.DataArrayTexture(data, S, S, ORDER.length); t.format = T.RGBAFormat; t.type = T.UnsignedByteType; t.colorSpace = T.SRGBColorSpace; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.wrapS = t.wrapT = T.RepeatWrapping; t.generateMipmaps = true; t.anisotropy = Math.min(lite ? 4 : 8, ctx.renderer.capabilities.getMaxAnisotropy()); t.needsUpdate = true;
      t.onUpdate = function () { t.image.data = null; t.onUpdate = null; }; /* on the graphics card now: free the copy in memory */
      P.tex = t; U.uKit.value = t; P.meshes.forEach(function (m) { m.visible = true; }); M.itemEnd('skate kit'); }
    });
    /* everything collected so far becomes meshes, one per stretch of the bank */
    P.flush = function () {
      P.due = false; if (P.dead) return; Object.keys(P.chunks).forEach(function (key) {
        var c = P.chunks[key]; delete P.chunks[key]; if (!c.idx.length) return; var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(c.pos, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(c.nor, 3)); g.setAttribute('aUv', new T.Float32BufferAttribute(c.uv, 2)); g.setAttribute('color', new T.Float32BufferAttribute(c.col, 3)); g.setAttribute('aKit', new T.Float32BufferAttribute(c.kit, 4)); g.setIndex(c.idx); g.computeBoundingSphere();
        var m = new T.Mesh(g, c.cut ? P.cut : P.solid); m.name = 'skate bank ' + key; m.visible = !!P.tex; m.userData.noClear = 1; m.userData.tcl = 1; m.userData.noBatch = 1; m.matrixAutoUpdate = false; P.meshes.push(m); P.n += c.idx.length / 3; ctx.add(m);
      });
      if (P.wires.length) { var g2 = new T.BufferGeometry(); g2.setAttribute('position', new T.Float32BufferAttribute(P.wires, 3)); g2.computeBoundingSphere(); var l = new T.LineSegments(g2, P.line); l.name = 'skate wires'; l.userData.noClear = 1; l.userData.tcl = 1; l.userData.noBatch = 1; ctx.add(l); P.wires = []; }
    };
    P.later = function () { if (P.due) return; P.due = true; Promise.resolve().then(P.flush); };
    P.end = function () { P.dead = true; if (P.tex) P.tex.dispose(); P.solid.dispose(); P.cut.dispose(); P.line.dispose(); river.pool = null; };
    /* points of the riding line, for the "never near the track" check */
    P.line3 = []; ctx.path.forEach(function (p, i) { if (i % 3 === 0) P.line3.push(p.p); }); return river.pool = P;
  }

  var colCache = {}; function rgb(hex) { if (Array.isArray(hex)) return hex; var c = colCache[hex]; if (!c) { var v = parseInt(hex.slice(1), 16), f = function (x) { return Math.pow(x / 255, 2.2); }; c = colCache[hex] = [f(v >> 16), f(v >> 8 & 255), f(v & 255)]; } return c; }
  var WHITE = [1, 1, 1];

  function make(ctx, river) {
    var P = pool(ctx, river), K = { lite: P.lite, D1: river.D1, D0: river.D0, n: river.n, river: river, pool: P }, sd = 90210; K.rnd = function () { return (sd = (sd * 16807) % 2147483647) / 2147483647; }; K.seed = function (s) { sd = s; };
    K.pick = function (a) { return a[Math.floor(K.rnd() * a.length)]; };
    function chunk(F, cut) { var k = (cut ? 'c' : 's') + F.side + '_' + Math.floor((F.i + 70) / 55); return P.chunks[k] || (P.chunks[k] = { pos: [], nor: [], uv: [], col: [], kit: [], idx: [], cut: cut }); }
    /* one flat face in the world: 4 corners, normal, 4 uv pairs, 4 heights above the ground */
    function face(F, L, p, n, uv, hs, tint, rough, cut, norm) {
      var c = chunk(F, cut), b = c.pos.length / 3, lay = LAY[L]; if (lay == null) { console.error('skate kit: no picture called ' + L); return; }
      for (var k = 0; k < 4; k++) { c.pos.push(p[k][0], p[k][1], p[k][2]); c.nor.push(n[0], n[1], n[2]); c.uv.push(uv[k * 2], uv[k * 2 + 1]); c.col.push(tint[0], tint[1], tint[2]); c.kit.push(lay, rough, norm, hs[k]); } c.idx.push(b, b + 1, b + 2, b, b + 2, b + 3); P.later();
    }
    function sur(mat, o) { var m = MAT[mat], p = PIC[mat]; if (!m && !p) { console.error('skate kit: no material called ' + mat); m = MAT.flat; } var t = o && o.tint; return { rep: m ? (o && o.rep || m[1]) : 0, rough: o && o.rough != null ? o.rough : m ? m[2] : p[5], tint: t ? rgb(t) : WHITE, norm: m ? (t ? 1 : 2) : 0 }; }
    function Frame(x, y, z, ry, i, side) { this.x = x; this.y = y; this.z = z; this.ry = ry; this.c = Math.cos(ry); this.s = Math.sin(ry); this.i = i; this.side = side; this.drop = 0; this.h0 = 0; this.t = 0; }
    var Q = Frame.prototype;
    Q.world = function (x, y, z) { if (this.t) { var ct = Math.cos(this.t), st = Math.sin(this.t), X = x * ct - y * st; y = x * st + y * ct; x = X; } return [this.x + x * this.c + z * this.s, this.y + y, this.z - x * this.s + z * this.c]; };
    /* a frame inside this one (turned, moved, or on a roof) */
    Q.sub = function (x, y, z, ry) { var w = this.world(x, y, z), f = new Frame(w[0], w[1], w[2], this.ry + (ry || 0), this.i, this.side); f.h0 = this.h0 + y; if (!ry) f.t = this.t; return f; };
    Q.quad = function (a, b, c, d, mat, o) {
      o = o || {}; var A = this.world(a[0], a[1], a[2]), B = this.world(b[0], b[1], b[2]), C = this.world(c[0], c[1], c[2]), E = this.world(d[0], d[1], d[2]), ux = C[0] - A[0], uy = C[1] - A[1], uz = C[2] - A[2], vx = E[0] - B[0], vy = E[1] - B[1], vz = E[2] - B[2], n = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx], l = Math.hypot(n[0], n[1], n[2]) || 1; n = [n[0] / l, n[1] / l, n[2] / l];
      var s = sur(mat, o), uv, h = this.h0, cut = o.cut; if (s.rep) { var w = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / s.rep, w2 = Math.hypot(c[0] - d[0], c[1] - d[1], c[2] - d[2]) / s.rep, q = Math.hypot(d[0] - a[0], d[1] - a[1], d[2] - a[2]) / s.rep, u0 = (o.u0 != null ? o.u0 : a[0] + a[2]) / s.rep, v0 = (o.v0 != null ? o.v0 : a[1]) / s.rep; uv = o.turn ? [v0, u0, v0, u0 + w, v0 + q, u0 + w2, v0 + q, u0] : [u0, v0, u0 + w, v0, u0 + w2, v0 + q, u0, v0 + q]; } else { var r = o.rep || 1, ry = o.repY || 1; uv = o.uv || (o.flip ? [r, 0, 0, 0, 0, ry, r, ry] : [0, 0, r, 0, r, ry, 0, ry]); }
      face(this, mat, [A, B, C, E], o.up ? [0, 1, 0] : n, uv, [h + a[1], h + b[1], h + c[1], h + d[1]], s.tint, s.rough, cut, s.norm); return this;
    };
    Q.box = function (x, y, z, w, h, d, mat, o) {
      o = o || {}; if (o.ry) { var f = this.sub(x, 0, z, o.ry), p = {}; for (var k in o) if (k !== 'ry') p[k] = o[k]; f.h0 = this.h0; f.box(0, y, 0, w, h, d, mat, p); return this; }
      var a = x - w / 2, b = x + w / 2, e = z - d / 2, g = z + d / 2, t = y + h, sk = o.skip || '', ot = { tint: o.topTint || (o.top ? null : o.tint), rough: o.rough, rep: o.top ? 0 : o.rep }, S = sk.indexOf.bind(sk);
      if (S('f') < 0) this.quad([a, y, g], [b, y, g], [b, t, g], [a, t, g], mat, o); if (S('b') < 0) this.quad([b, y, e], [a, y, e], [a, t, e], [b, t, e], mat, o);
      if (S('r') < 0) this.quad([b, y, g], [b, y, e], [b, t, e], [b, t, g], mat, o); if (S('l') < 0) this.quad([a, y, e], [a, y, g], [a, t, g], [a, t, e], mat, o);
      if (S('t') < 0) this.quad([a, t, g], [b, t, g], [b, t, e], [a, t, e], o.top || mat, ot); if (o.under) this.quad([a, y, e], [b, y, e], [b, y, g], [a, y, g], mat, o); return this;
    };
    Q.pic = function (name, x, y, z, w, h, o) { o = o || {}; var r = o.ry || 0, c = Math.cos(r) * w / 2, s = Math.sin(r) * w / 2; return this.quad([x - c, y, z + s], [x + c, y, z - s], [x + c, y + h, z - s], [x - c, y + h, z + s], name, o); };
    Q.cut = function (name, x, y, z, w, h, o) { o = o || {}; var r = o.ry || 0, c = Math.cos(r) * w / 2, s = Math.sin(r) * w / 2, t = o.tilt || 0, tx = Math.sin(r) * Math.sin(t) * h, tz = Math.cos(r) * Math.sin(t) * h, ty = Math.cos(t) * h; o = Object.assign({ cut: true }, o); return this.quad([x - c, y, z + s], [x + c, y, z - s], [x + c + tx, y + ty, z - s + tz], [x - c + tx, y + ty, z + s + tz], name, o); };
    Q.cyl = function (x, y, z, r0, r1, h, mat, o) {
      o = o || {}; var n = o.seg || 10, s = sur(mat, o), per = s.rep ? Math.max(1, Math.round(2 * PI * Math.max(r0, r1) / s.rep)) : o.rep || 1, vv = s.rep ? h / s.rep : 1, k, a, b, sl = (r0 - r1) / (h || 1), m = Math.hypot(1, sl), F = this;
      for (k = 0; k < n; k++) {
        a = k / n * PI * 2; b = (k + 1) / n * PI * 2; var c = chunk(F, false), i0 = c.pos.length / 3; [[a, r0, 0], [b, r0, 0], [b, r1, 1], [a, r1, 1]].forEach(function (q) { var w = F.world(x + Math.sin(q[0]) * q[1], y + q[2] * h, z + Math.cos(q[0]) * q[1]), nx = Math.sin(q[0] + F.ry) / m, nz = Math.cos(q[0] + F.ry) / m; c.pos.push(w[0], w[1], w[2]); c.nor.push(nx, sl / m, nz); c.uv.push(q[0] / (PI * 2) * per, q[2] * vv); c.col.push(s.tint[0], s.tint[1], s.tint[2]); c.kit.push(LAY[mat], s.rough, s.norm, F.h0 + y + q[2] * h); }); c.idx.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3);
        if (o.cap && r1 > .5) F.quad([x, y + h, z], [x + Math.sin(a) * r1, y + h, z + Math.cos(a) * r1], [x + Math.sin(b) * r1, y + h, z + Math.cos(b) * r1], [x, y + h, z], o.capMat || mat, { tint: o.tint, up: 1 });
      } P.later(); return this;
    };
    Q.tube = function (a, b, r, mat, o) {
      o = o || {}; var A = this.world(a[0], a[1], a[2]), B = this.world(b[0], b[1], b[2]), d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], l = Math.hypot(d[0], d[1], d[2]) || 1; d = [d[0] / l, d[1] / l, d[2] / l]; var u = Math.abs(d[1]) > .92 ? [1, 0, 0] : [0, 1, 0], x = [u[1] * d[2] - u[2] * d[1], u[2] * d[0] - u[0] * d[2], u[0] * d[1] - u[1] * d[0]], m = Math.hypot(x[0], x[1], x[2]); x = [x[0] / m, x[1] / m, x[2] / m]; var y = [d[1] * x[2] - d[2] * x[1], d[2] * x[0] - d[0] * x[2], d[0] * x[1] - d[1] * x[0]], n = o.seg || 10, s = sur(mat, o), r1 = o.r1 == null ? r : o.r1, per = s.rep ? Math.max(1, Math.round(2 * PI * r / s.rep)) : o.rep || 1, vv = s.rep ? l / s.rep : 1, F = this, inn = o.inside ? -1 : 1, h = [F.h0 + a[1] + 90, F.h0 + b[1] + 90], k;
      var at = function (P, R, q) { var c = Math.cos(q) * R, e = Math.sin(q) * R; return [P[0] + x[0] * c + y[0] * e, P[1] + x[1] * c + y[1] * e, P[2] + x[2] * c + y[2] * e]; };
      for (k = 0; k < n; k++) { var p = k / n * PI * 2, q = (k + 1) / n * PI * 2, c = chunk(F, false), i0 = c.pos.length / 3; [[p, A, r, 0], [q, A, r, 0], [q, B, r1, 1], [p, B, r1, 1]].forEach(function (v) { var w = at(v[1], v[2], v[0]), e = at([0, 0, 0], inn, v[0]); c.pos.push(w[0], w[1], w[2]); c.nor.push(e[0], e[1], e[2]); c.uv.push(v[0] / (PI * 2) * per, v[3] * vv); c.col.push(s.tint[0], s.tint[1], s.tint[2]); c.kit.push(LAY[mat], s.rough, s.norm, h[v[3]]); }); if (inn > 0) c.idx.push(i0, i0 + 1, i0 + 2, i0, i0 + 2, i0 + 3); else c.idx.push(i0, i0 + 2, i0 + 1, i0, i0 + 3, i0 + 2);
        if (o.cap) { var cm = o.capMat || mat, cs = sur(cm, { tint: o.capTint || o.tint }), nb = [d[0], d[1], d[2]], na = [-d[0], -d[1], -d[2]]; face(F, cm, [B, at(B, r1, p), at(B, r1, q), B], nb, [0, 0, .5, 0, .5, .5, 0, 0], [h[1], h[1], h[1], h[1]], cs.tint, cs.rough, false, cs.norm); face(F, cm, [A, at(A, r, q), at(A, r, p), A], na, [0, 0, .5, 0, .5, .5, 0, 0], [h[0], h[0], h[0], h[0]], cs.tint, cs.rough, false, cs.norm); } }
      P.later(); return this;
    };
    Q.beam = function (a, b, t, mat, o) {
      var A = this.world(a[0], a[1], a[2]), B = this.world(b[0], b[1], b[2]), d = [B[0] - A[0], B[1] - A[1], B[2] - A[2]], l = Math.hypot(d[0], d[1], d[2]); if (l < 1) return this; d = [d[0] / l, d[1] / l, d[2] / l]; var u = Math.abs(d[1]) > .92 ? [1, 0, 0] : [0, 1, 0], x = [d[1] * u[2] - d[2] * u[1], d[2] * u[0] - d[0] * u[2], d[0] * u[1] - d[1] * u[0]], m = Math.hypot(x[0], x[1], x[2]); x = [x[0] / m, x[1] / m, x[2] / m]; var y = [x[1] * d[2] - x[2] * d[1], x[2] * d[0] - x[0] * d[2], x[0] * d[1] - x[1] * d[0]], s = sur(mat, o), r = t / 2, L = s.rep ? l / s.rep : 1, W = s.rep ? t / s.rep : 1, F = this, pt = function (p, i, j) { return [p[0] + x[0] * i * r + y[0] * j * r, p[1] + x[1] * i * r + y[1] * j * r, p[2] + x[2] * i * r + y[2] * j * r]; };
      [[1, 1, 1, -1, x], [1, -1, -1, -1, [-y[0], -y[1], -y[2]]], [-1, -1, -1, 1, [-x[0], -x[1], -x[2]]], [-1, 1, 1, 1, y]].forEach(function (q) { var p = [pt(A, q[0], q[1]), pt(A, q[2], q[3]), pt(B, q[2], q[3]), pt(B, q[0], q[1])], n = q[4], e1 = [p[1][0] - p[0][0], p[1][1] - p[0][1], p[1][2] - p[0][2]], e2 = [p[3][0] - p[0][0], p[3][1] - p[0][1], p[3][2] - p[0][2]], cr = (e1[1] * e2[2] - e1[2] * e2[1]) * n[0] + (e1[2] * e2[0] - e1[0] * e2[2]) * n[1] + (e1[0] * e2[1] - e1[1] * e2[0]) * n[2]; if (cr < 0) p = [p[1], p[0], p[3], p[2]]; face(F, mat, p, n, [0, 0, W, 0, W, L, 0, L], [F.h0 + a[1] + 200, F.h0 + a[1] + 200, F.h0 + b[1] + 200, F.h0 + b[1] + 200], s.tint, s.rough, false, s.norm); }); return this;
    };
    /* nearest distance in space to the riding line */
    K.away = function (x, y, z) { var m = 1e18; for (var k = 0; k < P.line3.length; k++) { var p = P.line3[k], dx = p[0] - x, dy = Math.min(0, y - p[1]), dz = p[2] - z, d = dx * dx + dy * dy + dz * dz; if (d < m) m = d; } return Math.sqrt(m); };
    K.spot = function (i, side, D) { var s = river.spot(i, side, D); if (!s.ok) return null; return new Frame(s.x, s.y, s.z, s.ry, Math.max(-60, Math.min(river.n + 100, i)), side); };
    K.free = function (x, z, ry, w, d) { /* true when this rectangle touches no other plot */
      var c = Math.cos(ry), s = Math.sin(ry), R = Math.hypot(w, d) / 2, x0 = Math.floor((x - R) / 2500), x1 = Math.floor((x + R) / 2500), z0 = Math.floor((z - R) / 2500), z1 = Math.floor((z + R) / 2500), me = [x, z, c, s, w / 2, d / 2, R];
      var hit = function (a, b) { var dx = b[0] - a[0], dz = b[1] - a[1]; if (dx * dx + dz * dz > (a[6] + b[6]) * (a[6] + b[6])) return false; var ax = [[a[2], -a[3]], [a[3], a[2]], [b[2], -b[3]], [b[3], b[2]]]; for (var k = 0; k < 4; k++) { var u = ax[k], ra = Math.abs(u[0] * a[2] - u[1] * a[3]) * a[4] + Math.abs(u[0] * a[3] + u[1] * a[2]) * a[5], rb = Math.abs(u[0] * b[2] - u[1] * b[3]) * b[4] + Math.abs(u[0] * b[3] + u[1] * b[2]) * b[5]; if (Math.abs(dx * u[0] + dz * u[1]) > ra + rb) return false; } return true; };
      for (var i = x0; i <= x1; i++) for (var j = z0; j <= z1; j++) { var L = P.claims.get(i + ',' + j); if (L) for (var k = 0; k < L.length; k++) if (hit(me, L[k])) return false; }
      K._claim = function () { for (var i = x0; i <= x1; i++) for (var j = z0; j <= z1; j++) { var key = i + ',' + j, L = P.claims.get(key); if (!L) P.claims.set(key, L = []); L.push(me); } }; return true;
    };
    K.place = function (i, side, D, w, d, h, o) {
      o = o || {}; var s = river.spot(i, side, D + d / 2); P.why.tried++; if (!s.ok) { P.why.otherTrack++; return null; } return lot(s, i, side, w, d, h, o);
    };
    /* the same for any point on the map: the front turns towards the nearest part of the track. Good for filling gaps */
    K.lot = function (x, z, w, d, h, o) { P.why.tried++; var a = river.at(x, z), m = (o && o.minD || river.D1 + 100) + d / 2; if (a.D < m) { P.why.inChannel++; return null; } return lot({ x: x, z: z, ry: Math.atan2(a.px - x, a.pz - z) + (o && o.turn || 0), y: a.h }, a.i, a.side, w, d, h, o || {}); };
    function lot(s, i, side, w, d, h, o) {
      var W = P.why, c = Math.cos(s.ry), n = Math.sin(s.ry), lo = 1e9, hi = -1e9, minD = o.minD || river.D1 + 100, pts = [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 1], [0, -1]];
      for (var k = 0; k < 6; k++) { var x = pts[k][0] * w / 2, z = pts[k][1] * d / 2, X = s.x + x * c + z * n, Z = s.z - x * n + z * c, a = river.at(X, Z); if (a.D < minD) { W.inChannel++; return null; } if (a.up) { W.steep++; return null; } lo = Math.min(lo, a.h); hi = Math.max(hi, a.h); if (K.away(X, a.h + (h || 500), Z) < 2700) { W.nearTrack++; return null; } }
      if (hi - lo > (o.slope || 700)) { W.steep++; return null; } if (!K.free(s.x, s.z, s.ry, w + (o.gap == null ? 60 : o.gap), d + 40)) { W.taken++; return null; } K._claim(); var F = new Frame(s.x, (lo + hi) / 2, s.z, s.ry, Math.max(-60, Math.min(river.n + 100, i)), side); F.drop = (hi - lo) / 2 + 40; F.w = w; F.d = d; return F;
    }
    K.frame = function (x, y, z, ry, i, side) { return new Frame(x, y, z, ry, i, side || 1); };
    K.along = function (side, D, step, fn, o) { o = o || {}; var k = 0; for (var i = o.from == null ? -55 : o.from; i < (o.to == null ? river.n + 95 : o.to); i += step / 170) { var F = K.spot(i + (o.jitter ? (K.rnd() - .5) * o.jitter / 170 : 0), side, D); if (F) fn(F, F.i, k++); } };
    K.ribbon = function (name, side, D, h, o) {
      o = o || {}; var s = sur(name, o), un = o.unit || s.rep || h * 2, vr = s.rep ? h / s.rep : 1, y = o.y || 0, u = 0, p = null, st = o.step || 1; for (var i = o.from == null ? -58 : o.from; i <= (o.to == null ? river.n + 98 : o.to); i += st) {
        var a = river.spot(i, side, D); if (!a.ok) { p = null; continue; } if (p) { var l = Math.hypot(a.x - p.x, a.z - p.z); if (l > st * 420 || l < 4) { p = a; continue; } var nx = Math.sin(a.ry), nz = Math.cos(a.ry), F = { side: side, i: Math.max(-60, Math.min(river.n + 100, i)) }, A = [p.x, p.y + y, p.z], B = [a.x, a.y + y, a.z], C = [a.x, a.y + y + h, a.z], E = [p.x, p.y + y + h, p.z], u1 = u + l / un, q = side > 0 ? [B, A, E, C] : [A, B, C, E], uv = side > 0 ? [u1, 0, u, 0, u, vr, u1, vr] : [u, 0, u1, 0, u1, vr, u, vr]; if ((a.x - p.x) * -nz + (a.z - p.z) * nx > 0 === side > 0) { q = [q[1], q[0], q[3], q[2]]; uv = [uv[2], uv[3], uv[0], uv[1], uv[6], uv[7], uv[4], uv[5]]; }
          face(F, name, q, [nx, 0, nz], uv, [y, y, y + h, y + h], s.tint, s.rough, !!o.cut, s.norm); if (o.both && !o.cut) face(F, name, [q[1], q[0], q[3], q[2]], [-nx, 0, -nz], [uv[2], uv[3], uv[0], uv[1], uv[6], uv[7], uv[4], uv[5]], [y, y, y + h, y + h], s.tint, s.rough, false, s.norm); u = u1; } p = a; }
    };
    /* things standing in a row on rails: fn(F, k) for every wagon, F centred on it, turned and tilted along the line. fn may return extra space to leave behind it */
    K.convoy = function (side, D, len, gap, fn, o) {
      o = o || {}; var runs = [], r = null, last = null, i, k = 0; for (i = o.from == null ? -55 : o.from; i <= (o.to == null ? river.n + 95 : o.to); i += .5) { var a = river.spot(i, side, D); if (!a.ok) { r = null; last = null; continue; } if (last) { var g = Math.hypot(a.x - last.x, a.z - last.z); if (g > 420) r = null; else if (g < 25) continue; } if (!r) { r = []; runs.push(r); } a.i = i; r.push(a); last = a; }
      runs.forEach(function (R) { var S = [0]; for (var j = 1; j < R.length; j++) S.push(S[j - 1] + Math.hypot(R[j].x - R[j - 1].x, R[j].z - R[j - 1].z)); var T = S[S.length - 1], q = 0, at = function (s) { while (q < S.length - 2 && S[q + 1] < s) q++; while (q > 0 && S[q] > s) q--; var t = (s - S[q]) / (S[q + 1] - S[q] || 1), A = R[q], B = R[q + 1]; return { x: A.x + (B.x - A.x) * t, y: A.y + (B.y - A.y) * t, z: A.z + (B.z - A.z) * t, ry: A.ry, i: A.i }; };
        for (var s = o.start || 0; R.length > 1 && s + len <= T;) { var A = at(s), B = at(s + len), dx = B.x - A.x, dz = B.z - A.z, l = Math.hypot(dx, dz) || 1, nx = -dz / l, nz = dx / l; if (nx * Math.sin(A.ry) + nz * Math.cos(A.ry) < 0) { nx = -nx; nz = -nz; } var F = new Frame((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2, Math.atan2(nx, nz), Math.max(-60, Math.min(river.n + 100, A.i)), side); F.t = Math.atan2(B.y - A.y, l) * (F.c * dx - F.s * dz > 0 ? 1 : -1); s += len + gap + (fn(F, k++) || 0); } });
    };
    /* a frame in the middle of the channel at point i, for something that spans it: local x runs from the left bank to the right bank, z along the channel, y = 0 at the height of the banks. F.span = distance between the wall tops, F.floor = y of the channel floor.
       null when the track (or another part of it) is nearer than `clear` units (default 2700) to a deck at height y1 (default 200) */
    K.across = function (i, y1, clear) { var a = river.spot(i, -1, river.D1), b = river.spot(i, 1, river.D1); if (!a.ok || !b.ok) return null; var dx = b.x - a.x, dz = b.z - a.z, l = Math.hypot(dx, dz), y = Math.max(a.y, b.y), k; for (k = 0; k <= 12; k++) { var x = a.x + dx * k / 12, z = a.z + dz * k / 12; for (var j = 0; j < P.line3.length; j++) { var p = P.line3[j]; if (Math.hypot(p[0] - x, p[1] - y - (y1 == null ? 200 : y1), p[2] - z) < (clear || 2700)) return null; } } var F = new Frame((a.x + b.x) / 2, y, (a.z + b.z) / 2, Math.atan2(-dz, dx), Math.max(-60, Math.min(river.n + 100, i)), 1); F.span = l; F.floor = river.at(F.x, F.z).h - y; F.low = Math.min(a.y, b.y) - y; return F; };
    K.wire = function (a, b, sag) { var n = K.lite ? 7 : 12, p = null; for (var k = 0; k <= n; k++) { var t = k / n, q = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - 4 * (sag || 0) * t * (1 - t), a[2] + (b[2] - a[2]) * t]; if (p) P.wires.push(p[0], p[1], p[2], q[0], q[1], q[2]); p = q; } P.later(); };
    return K;
  }
  window.SkateKit = { make: make, names: ORDER };
})();
