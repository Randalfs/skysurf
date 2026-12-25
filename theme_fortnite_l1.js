/* Shared kit of two worlds, Isla de Colores (theme_fortnite.js) and Mundo de Bloques (theme_minecraft.js).
   Everything is made in code: no models, no pictures to download. All scenery of a world shares one material and is packed into a few big meshes,
   so a whole world costs about ten drawing steps. Scenery is placed by measuring: never closer than CLEAR to the riding line, never between the rider and the next stretch of track. */
(function () {
  'use strict';
  var T = window.THREE; if (!T) return;
  var CLEAR = 2850, FAR = 36000;

  function rng(seed) { var s = seed % 2147483647; if (s <= 0) s += 2147483646; return function () { return (s = s * 16807 % 2147483647) / 2147483647; }; }
  function rgb(h) { return [h >> 16 & 255, h >> 8 & 255, h & 255]; }
  function mix(a, b, t) { t = t < 0 ? 0 : t > 1 ? 1 : t; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }
  function smooth(a, b, x) { x = (x - a) / (b - a); x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); }

  /* ---------- the track, seen from above ---------- */
  function track(ctx) {
    var p = ctx.path, n = p.length, L = [], i, j, seg = [], box = [1e9, 1e9, -1e9, -1e9], low = 1e9;
    for (i = 0; i < n; i++) { var q = p[i].p; L.push([q[0], q[1], q[2]]); box[0] = Math.min(box[0], q[0]); box[1] = Math.min(box[1], q[2]); box[2] = Math.max(box[2], q[0]); box[3] = Math.max(box[3], q[2]); low = Math.min(low, q[1]); }
    for (i = 0; i < n - 8; i += 4) for (j = i + 7; j < Math.min(n, i + 56); j += 6) seg.push([L[i][0], L[i][1] + 520, L[i][2], L[j][0], L[j][1] + 350, L[j][2]]);
    return {
      n: n, L: L, seg: seg, box: box, low: low,
      /* a place beside the track; before the start and after the end the track is thought to go on straight */
      at: function (i, lat, up) { var k = Math.max(0, Math.min(n - 1, Math.round(i))), q = p[k], e = (i - k) * 170; return [q.p[0] + q.f[0] * e + q.r[0] * lat, q.p[1] + (up || 0), q.p[2] + q.f[2] * e + q.r[2] * lat]; },
      dist: function (x, z) { var m = 1e18; for (var i = 0; i < n; i += 2) { var a = L[i][0] - x, b = L[i][2] - z, d = a * a + b * b; if (d < m) m = d; } return Math.sqrt(m); },
      /* distance of an upright drum (middle x z, radius r, from y0 to y1) from the riding line */
      room: function (x, z, r, y0, y1) { var m = 1e18; for (var i = 0; i < n; i++) { var a = L[i][0] - x, b = L[i][2] - z, d = Math.max(0, Math.sqrt(a * a + b * b) - r), y = L[i][1] + 250, v = y < y0 ? y0 - y : y > y1 ? y - y1 : 0; d = d * d + v * v; if (d < m) m = d; } return Math.sqrt(m); },
      /* would that drum stand between a rider and the track that comes next? */
      hides: function (x, z, r, y0, y1) { r += 420; for (var i = 0; i < seg.length; i++) { var s = seg[i], a = s[3] - s[0], b = s[5] - s[2], t = ((x - s[0]) * a + (z - s[2]) * b) / (a * a + b * b); if (t < 0 || t > 1) continue; var u = s[0] + a * t - x, v = s[2] + b * t - z; if (u * u + v * v > r * r) continue; var y = s[1] + (s[4] - s[1]) * t; if (y > y0 - 350 && y < y1 + 350) return true; } return false; }
    };
  }

  /* ---------- collects shapes; every corner: place, direction, colour, and in the fourth colour number what it is (0 solid, 64 cloud, 128 shines by itself, 255 water) ---------- */
  function Build() { this.p = []; this.n = []; this.c = []; this.i = []; }
  Build.prototype = {
    corner: function (x, y, z, nx, ny, nz, c, k) { this.p.push(x, y, z); this.n.push(nx * 127, ny * 127, nz * 127, 0); this.c.push(c[0], c[1], c[2], k || 0); return this.p.length / 3 - 1; },
    /* a sheet of rows x cols points; fn(row, col) gives a point, col(row, col) its colour. around: the last column meets the first. flip: turn it inside out */
    sheet: function (rows, cols, fn, col, around, kind, flip) {
      var b = this.p.length / 3, V = [], N = [], r, c, k, w = around ? cols : cols - 1, at = function (r, c) { return r * cols + c % cols; };
      for (r = 0; r < rows; r++) for (c = 0; c < cols; c++) { V.push(fn(r, c)); N.push([0, 0, 0]); }
      for (r = 0; r < rows - 1; r++) for (c = 0; c < w; c++) {
        var q = [at(r, c), at(r + 1, c), at(r + 1, c + 1), at(r, c + 1)], A = V[q[0]], B = V[q[1]], C = V[q[2]], D = V[q[3]], ux = C[0] - A[0], uy = C[1] - A[1], uz = C[2] - A[2], vx = D[0] - B[0], vy = D[1] - B[1], vz = D[2] - B[2], s = flip ? -1 : 1;
        var n = [(uy * vz - uz * vy) * s, (uz * vx - ux * vz) * s, (ux * vy - uy * vx) * s]; for (k = 0; k < 4; k++) { N[q[k]][0] += n[0]; N[q[k]][1] += n[1]; N[q[k]][2] += n[2]; }
        if (flip) this.i.push(b + q[0], b + q[2], b + q[1], b + q[0], b + q[3], b + q[2]); else this.i.push(b + q[0], b + q[1], b + q[2], b + q[0], b + q[2], b + q[3]);
      }
      /* points of a pole all lie on one spot: they share one direction */
      [0, rows - 1].forEach(function (r) { var a = V[at(r, 0)], z = V[at(r, 1)]; if (Math.abs(a[0] - z[0]) + Math.abs(a[1] - z[1]) + Math.abs(a[2] - z[2]) > 1e-3) return; var s = [0, 0, 0], c; for (c = 0; c < cols; c++) for (k = 0; k < 3; k++) s[k] += N[at(r, c)][k]; for (c = 0; c < cols; c++) N[at(r, c)] = s; });
      for (k = 0; k < V.length; k++) { var l = Math.sqrt(N[k][0] * N[k][0] + N[k][1] * N[k][1] + N[k][2] * N[k][2]) || 1; this.corner(V[k][0], V[k][1], V[k][2], N[k][0] / l, N[k][1] / l, N[k][2] / l, col(Math.floor(k / cols), k % cols), kind); }
    },
    ball: function (x, y, z, rx, ry, rz, lo, hi, seg, rings, kind) {
      seg = seg || 10; rings = rings || 7; var b = this.p.length / 3, r, c;
      for (r = 0; r <= rings; r++) { var f = r / rings * Math.PI, h = Math.cos(f), s = Math.sin(f), k = mix(lo, hi, smooth(-.75, .85, h)); for (c = 0; c < seg; c++) { var a = c / seg * 6.28319 + r * .3, X = Math.cos(a) * s, Z = Math.sin(a) * s, l = Math.sqrt(X * X / rx / rx + h * h / ry / ry + Z * Z / rz / rz); this.corner(x + X * rx, y + h * ry, z + Z * rz, X / rx / l, h / ry / l, Z / rz / l, k, kind); } }
      for (r = 0; r < rings; r++) for (c = 0; c < seg; c++) { var p = b + r * seg + c, q = b + r * seg + (c + 1) % seg, u = p + seg, v = q + seg; if (r < rings - 1) this.i.push(p, v, u); if (r) this.i.push(p, q, v); }
    },
    /* a turned shape: prof = [[radius, height, colour] ...] from top to bottom. hard: every step keeps its own colour */
    turned: function (x, y, z, prof, seg, hard) {
      if (hard) { for (var k = 0; k < prof.length - 1; k++) this.turned(x, y, z, [[prof[k][0], prof[k][1], prof[k][2]], [prof[k + 1][0], prof[k + 1][1], prof[k][2]]], seg); return; }
      this.sheet(prof.length, seg, function (r, c) { var a = -c / seg * 6.28319; return [x + Math.cos(a) * prof[r][0], y + prof[r][1], z + Math.sin(a) * prof[r][0]]; }, function (r) { return prof[r][2]; }, true);
    },
    /* a block; f = [top, sides, bottom] colours, side colour gets darker towards the foot. skip: letters of sides that nobody sees */
    block: function (x, y, z, sx, sy, sz, top, side, foot, kind, noBottom) {
      var X = sx / 2, Z = sz / 2, me = this, F = function (a, b, c, d, n, ca, cb) { var i = me.corner(a[0], a[1], a[2], n[0], n[1], n[2], ca, kind); me.corner(b[0], b[1], b[2], n[0], n[1], n[2], cb, kind); me.corner(c[0], c[1], c[2], n[0], n[1], n[2], cb, kind); me.corner(d[0], d[1], d[2], n[0], n[1], n[2], ca, kind); me.i.push(i, i + 1, i + 2, i, i + 2, i + 3); };
      var a = x - X, b = x + X, c = z - Z, d = z + Z, e = y + sy;
      F([a, e, c], [a, e, d], [b, e, d], [b, e, c], [0, 1, 0], top, top); F([a, e, d], [a, y, d], [b, y, d], [b, e, d], [0, 0, 1], side, foot); F([b, e, c], [b, y, c], [a, y, c], [a, e, c], [0, 0, -1], side, foot);
      F([b, e, d], [b, y, d], [b, y, c], [b, e, c], [1, 0, 0], side, foot); F([a, e, c], [a, y, c], [a, y, d], [a, e, d], [-1, 0, 0], side, foot); if (!noBottom) F([a, y, d], [a, y, c], [b, y, c], [b, y, d], [0, -1, 0], foot, foot);
    },
    mesh: function (mat) {
      var g = new T.BufferGeometry(), n = this.p.length / 3; g.setAttribute('position', new T.BufferAttribute(new Float32Array(this.p), 3)); g.setAttribute('normal', new T.BufferAttribute(new Int8Array(this.n), 4, true)); g.setAttribute('color', new T.BufferAttribute(new Uint8ClampedArray(this.c), 4, true));
      g.attributes.color.array = new Uint8Array(g.attributes.color.array.buffer); g.setIndex(new T.BufferAttribute(n > 65535 ? new Uint32Array(this.i) : new Uint16Array(this.i), 1)); g.computeBoundingSphere();
      var m = new T.Mesh(g, mat); m.userData.noClear = m.userData.noBatch = true; m.userData.tcl = 1; /* placed by measuring: the game need not cut it */ m.castShadow = m.receiveShadow = false; m.matrixAutoUpdate = false; m.updateMatrix(); return m;
    }
  };

  /* pieces of land: things that stand close together become one mesh, so that what is behind the rider costs nothing */
  function Land(size) { this.s = size; this.m = {}; }
  Land.prototype.at = function (x, z) { var k = Math.floor(x / this.s) + ',' + Math.floor(z / this.s); return this.m[k] || (this.m[k] = new Build()); };
  Land.prototype.meshes = function (mat, name) { var o = []; for (var k in this.m) if (this.m[k].i.length) { var q = this.m[k].mesh(mat); q.name = name; o.push(q); } return o; };

  /* ---------- sky and light: one description, used by the sky itself and by the haze, so far things melt into exactly the sky behind them ---------- */
  function light(o) { /* top, mid, low: sky colours; sun: direction; warm, cool: colour of the lit and the shaded side; clouds 0..1 */
    var v = function (h) { var c = rgb(h); return new T.Vector3(c[0] / 255, c[1] / 255, c[2] / 255); }, s = new T.Vector3(o.sun[0], o.sun[1], o.sun[2]).normalize();
    var U = { uTop: { value: v(o.top) }, uMid: { value: v(o.mid) }, uLow: { value: v(o.low) }, uSun: { value: s }, uWarm: { value: new T.Vector3(o.warm[0], o.warm[1], o.warm[2]) }, uCool: { value: new T.Vector3(o.cool[0], o.cool[1], o.cool[2]) }, uTime: { value: 0 }, uHaze: { value: o.haze || 24000 } };
    var SKY = 'uniform vec3 uTop,uMid,uLow,uSun;vec3 skyc(vec3 d){float h=max(d.y,0.);vec3 c=mix(uLow,uMid,smoothstep(0.,.20,h));c=mix(c,uTop,smoothstep(.10,.78,h));float s=max(dot(d,uSun),0.);c+=vec3(.16,.13,.05)*s*s*s*s;return pow(min(c,1.),vec3(2.2));}\n';
    return {
      U: U, SKY: SKY, low: rgb(o.low),
      dome: function () {
        var m = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, depthTest: false, fog: false, uniforms: U, vertexShader: 'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
          fragmentShader: 'varying vec3 vD;' + SKY + 'void main(){vec3 d=normalize(vD);vec3 c=skyc(d);float s=dot(d,uSun);c=mix(c,vec3(1.,.97,.86),smoothstep(.9986,.9992,s)+.35*smoothstep(.985,.9992,s));gl_FragColor=vec4(c,1.);}' });
        var q = new T.Mesh(new T.SphereGeometry(30000, 32, 20), m); q.renderOrder = -50; q.frustumCulled = false; q.userData.noClear = q.userData.noBatch = true; q.userData.tcl = 1; q.name = 'sky'; return q;
      },
      /* the material of all scenery. near: haze starts later for the landmark. extra: more code for the colour */
      solid: function (o2) {
        o2 = o2 || {}; var u = Object.assign({}, U, o2.uniforms || {}); if (o2.haze) u.uHaze = { value: o2.haze };
        return new T.ShaderMaterial({ fog: false, uniforms: u, side: o2.side || T.FrontSide,
          vertexShader: 'attribute vec4 color;varying vec4 vC;varying vec3 vN,vW;void main(){vC=color;vN=mat3(modelMatrix)*normal;vec4 w=modelMatrix*vec4(position,1.);vW=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
          fragmentShader: 'varying vec4 vC;varying vec3 vN,vW;uniform vec3 uWarm,uCool;uniform float uTime,uHaze;' + SKY + (o2.head || '') +
            'void main(){vec3 n=normalize(vN),e=vW-cameraPosition;float D=length(e);e/=D;vec3 c=pow(vC.rgb,vec3(2.2));' + (o2.color || '') +
            'float l=dot(n,uSun)*.5+.5;l=smoothstep(.22,.92,l);vec3 L=mix(uCool,uWarm,l)*(1.+.10*n.y);if(vC.a>.2&&vC.a<.3)L=mix(vec3(.76,.85,1.),vec3(.99,.99,.97),smoothstep(.12,1.,dot(n,uSun)*.5+.5));c*=vC.a>.4&&vC.a<.6?vec3(1.15):L;' +
            'float f=1.-exp(-pow(D/uHaze,1.6));if(vC.a>.2&&vC.a<.3)f*=.62;gl_FragColor=vec4(mix(c,skyc(e),f),1.);}' });
      }
    };
  }

  /* ---------- the landmark: stands beyond the finish. From far away it keeps its size, so everybody always sees where the finish is ---------- */
  function markSpot(W, size) { /* the nearest free place behind the finish: straight ahead if possible, else more and more to the side */
    var e = W.at(W.n - 1, 0, 0), g = W.at(W.n + 9, 0, 0), a0 = Math.atan2(g[2] - e[2], g[0] - e[0]), r, i; for (r = 9000 + size; r < 150000; r += 2500) for (i = 0; i < 13; i++) { var a = a0 + (i % 2 ? -1 : 1) * Math.ceil(i / 2) * .3, x = e[0] + Math.cos(a) * r, z = e[2] + Math.sin(a) * r; if (W.dist(x, z) - size > 6500) return [x, e[1], z]; }
    return [e[0], e[1] - 60000, e[2]];
  }
  function landmark(ctx, W, mesh, best, drop, size) {
    var a = W.at(W.n - 1, 0, 0), G = new T.Group(), out = FAR, want = FAR, side = 0, wantSide = 0, n = 0, px = 1e9, pz = 1e9; best[1] = a[1] - drop; mesh.frustumCulled = false; G.add(mesh); G.userData.noBatch = true; G.name = 'landmark'; ctx.add(G);
    var look = function (c, x, z, d) { /* another loop of the track runs there: further out, or a bit to the side */
      var e = Math.atan2(z, x); for (var i = 0; i < 9; i++) for (var r = FAR; r < 50000; r += 4500) { var s = (i % 2 ? -1 : 1) * Math.ceil(i / 2) * .16; if (W.dist(c.x + Math.cos(e + s) * r, c.z + Math.sin(e + s) * r) - size * r / FAR > 3000) { want = r; wantSide = s; return; } }
    };
    return function (c) {
      var x = best[0] - c.x, y = best[1] - c.y, z = best[2] - c.z, d = Math.sqrt(x * x + z * z) || 1, jump = Math.abs(c.x - px) + Math.abs(c.z - pz) > 1500, D, k, q, e; px = c.x; pz = c.z;
      if (d <= FAR) { want = FAR; wantSide = 0; } else if (jump || n++ % 20 === 0) look(c, x, z, d);
      out += (want - out) * (jump ? 1 : .06); side += (wantSide - side) * (jump ? 1 : .06); if (Math.abs(side) < 1e-4) side = 0; D = Math.min(d, out); k = D / d; q = Math.max(1, D / FAR); e = Math.atan2(z, x) + side; G.scale.setScalar(q);
      G.position.set(c.x + Math.cos(e) * D, c.y + (d > FAR ? Math.max(-drop - 1500, Math.min(-drop * .55, y * k)) * q : Math.max(-drop - 1500 - (FAR - d) * .4, Math.min(-drop * .55 + (FAR - d) * .4, y))), c.z + Math.sin(e) * D);
    };
  }

  /* what both worlds need at the beginning and at the end */
  function world(id, fn) {
    var pack = window.ThemePack = window.ThemePack || [], old = pack.filter(function (t) { return t.id === id; })[0];
    return function apply(ctx) {
      if (window.FloorTex) delete FloorTex[id]; /* the scratches of the old close-up floor: noise on a calm ramp */
      var undo = [], W = track(ctx); W.phone = document.documentElement.classList.contains('touch'); W.undo = undo; W.name = old && old.name;
      ctx.islands.visible = ctx.clouds.visible = false; ctx.sky.visible = false;
      /* exact colours, and no glow or light rays: those cost nine passes over the whole screen and blind the rider */
      ctx.setTone(1, 'linear'); ctx.setPost({ bloom: 0, rays: 0, saturation: 1.05, contrast: 1.03, exposure: 1, tint: [1, 1, 1], lift: [0, 0, 0], vignette: .08, grain: 0, aberration: 0, speedBlur: .12 }); ctx.setGodRays(0);
      W.show = function (list, far) { list.forEach(function (m) { ctx.add(m); }); if (far) (W.fade = W.fade || []).push([list, far]); };
      var each = fn(ctx, W), n = 0;
      ctx.addAnimated(function (t, dt) {
        var c = ctx.camera.position; each(t % 3600, c, dt || .016);
        if (W.fade && n++ % 12 === 0) W.fade.forEach(function (f) { f[0].forEach(function (m) { var s = m.geometry.boundingSphere; m.visible = s.center.distanceTo(c) - s.radius < f[1]; }); }); /* fully in the haze: not drawn */
      });
      return function () { undo.forEach(function (f) { try { f(); } catch (e) { console.error(e); } }); };
    };
  }
  /* the ramp: a calm picture with soft edges in every size, so it never flickers */
  function ramp(ctx, canvas, o) {
    var t = new T.CanvasTexture(canvas); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = T.SRGBColorSpace; t.anisotropy = 8; t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; ctx.setRampMaps({ map: t }); ctx.recolorRamps([0xffffff], 1, 1);
    ctx.rampMat.roughness = 1; ctx.rampMat.metalness = 0; ctx.rampMat.normalMap = null; ctx.rampMat.roughnessMap = null; ctx.rampMat.needsUpdate = true; ctx.setEnv(0); ctx.setRampFx({ macro: 0, wear: 0, detail: 0, wet: 0, dust: 0, clearcoat: 0, sheen: 0 });
    ctx.rimColor(o.rim); ctx.slabMat.color.set(o.body); ctx.slabMat.roughness = 1; ctx.slabMat.metalness = 0; return function () { t.dispose(); };
  }
  window.ToyKit = { CLEAR: CLEAR, FAR: FAR, rng: rng, rgb: rgb, mix: mix, smooth: smooth, track: track, Build: Build, Land: Land, light: light, landmark: landmark, markSpot: markSpot, world: world, ramp: ramp };
})();
