/* theme_fortnite.js - stylised cartoon battle-royale look. Classic script, Three.js r160. */
(function () {
  'use strict';
  var T = (typeof THREE !== 'undefined') ? THREE : null;
  if (!T) return;
  var TAU = Math.PI * 2;
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function call(ctx, name) { var a = Array.prototype.slice.call(arguments, 2); try { if (ctx && typeof ctx[name] === 'function') return ctx[name].apply(ctx, a); } catch (e) {} }
  function canvas(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }

  /* ---------- ramp textures: glossy painted-plastic, seamless 256x512 ---------- */
  function rampMap() {
    var W = 256, H = 512, c = canvas(W, H), g = c.getContext('2d'), i, y;
    var gr = g.createLinearGradient(0, 0, W, 0);
    gr.addColorStop(0, '#19b8f0'); gr.addColorStop(0.5, '#4f8cf5'); gr.addColorStop(1, '#8a4ef0');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    // soft large chevrons (period 128 divides 512 -> seamless)
    for (y = -128; y <= H + 128; y += 128) {
      for (i = 0; i < 2; i++) {
        var yy = y + i * 64, a = i ? 0.07 : 0.12;
        g.fillStyle = i ? 'rgba(20,10,90,' + a + ')' : 'rgba(255,255,255,' + a + ')';
        g.beginPath(); g.moveTo(0, yy + 30); g.lineTo(W / 2, yy - 6); g.lineTo(W, yy + 30);
        g.lineTo(W, yy + 52); g.lineTo(W / 2, yy + 16); g.lineTo(0, yy + 52); g.closePath(); g.fill();
      }
    }
    // faint candy checker, very low contrast
    g.fillStyle = 'rgba(255,255,255,0.035)';
    for (y = 0; y < H; y += 64) for (i = 0; i < W; i += 64) if (((y + i) / 64) % 2 === 0) g.fillRect(i, y, 64, 64);
    // lane edge lines (crisp, light) and wear
    g.fillStyle = 'rgba(255,255,255,0.85)'; g.fillRect(5, 0, 3, H); g.fillRect(W - 8, 0, 3, H);
    g.fillStyle = 'rgba(255,230,120,0.7)'; g.fillRect(11, 0, 1.5, H); g.fillRect(W - 12.5, 0, 1.5, H);
    g.fillStyle = 'rgba(255,255,255,0.5)';
    for (y = 0; y < H; y += 128) { g.fillRect(2, y + 8, 2, 40); g.fillRect(W - 4, y + 70, 2, 40); }
    // subtle sparkle
    var s = 7; function rr() { s = (s * 16807) % 2147483647; return s / 2147483647; }
    for (i = 0; i < 90; i++) { g.fillStyle = 'rgba(255,255,255,' + (0.3 + rr() * 0.5) + ')'; var r = 0.8 + rr() * 1.4; g.fillRect(rr() * W, rr() * H, r, r); }
    return c;
  }
  function rampNormal() {
    var W = 256, H = 512, c = canvas(W, H), g = c.getContext('2d');
    g.fillStyle = 'rgb(128,128,255)'; g.fillRect(0, 0, W, H);
    // gentle bevel on chevron bands
    var y; for (y = -128; y <= H + 128; y += 128) {
      g.fillStyle = 'rgba(150,170,255,0.5)';
      g.beginPath(); g.moveTo(0, y + 30); g.lineTo(W / 2, y - 6); g.lineTo(W, y + 30); g.lineTo(W, y + 36); g.lineTo(W / 2, y); g.lineTo(0, y + 36); g.closePath(); g.fill();
      g.fillStyle = 'rgba(106,86,255,0.5)';
      g.beginPath(); g.moveTo(0, y + 46); g.lineTo(W / 2, y + 10); g.lineTo(W, y + 46); g.lineTo(W, y + 52); g.lineTo(W / 2, y + 16); g.lineTo(0, y + 52); g.closePath(); g.fill();
    }
    return c;
  }

  /* ---------- geometry helpers ---------- */
  function Merge() { this.p = []; this.n = []; this.c = []; this.s = []; this.ph = []; }
  Merge.prototype.add = function (geo, m4, col, sway, phase, colFn) {
    var pos = geo.attributes.position, nor = geo.attributes.normal, idx = geo.index, v = new T.Vector3(), nv = new T.Vector3(), nm = new T.Matrix3().getNormalMatrix(m4), k, order = [];
    var cnt = idx ? idx.count : pos.count;
    for (k = 0; k < cnt; k++) order.push(idx ? idx.getX(k) : k);
    for (k = 0; k < cnt; k++) {
      var j = order[k]; v.fromBufferAttribute(pos, j); nv.fromBufferAttribute(nor, j).applyMatrix3(nm).normalize();
      var lx = v.x, ly = v.y, lz = v.z; v.applyMatrix4(m4);
      this.p.push(v.x, v.y, v.z); this.n.push(nv.x, nv.y, nv.z);
      var cc = colFn ? colFn(lx, ly, lz) : col; this.c.push(cc[0], cc[1], cc[2]);
      this.s.push(sway ? sway(v.y) : 0); this.ph.push(phase || 0);
    }
  };
  Merge.prototype.geo = function () {
    var g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(this.n, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(this.c, 3)); g.setAttribute('aSway', new T.Float32BufferAttribute(this.s, 1)); g.setAttribute('aPh', new T.Float32BufferAttribute(this.ph, 1));
    return g;
  };
  var M4 = new T.Matrix4(), Q = new T.Quaternion(), P = new T.Vector3(), S3 = new T.Vector3(), E = new T.Euler();
  function mat(x, y, z, sx, sy, sz, ry) { E.set(0, ry || 0, 0); Q.setFromEuler(E); return new T.Matrix4().compose(P.set(x, y, z), Q, S3.set(sx, sy, sz)); }
  function col3(h) { var k = new T.Color(h); return [k.r, k.g, k.b]; }

  var SWAY_PARS = '\nuniform float uTime; uniform float uAmp; attribute float aSway; attribute float aPh;\n';
  function swayChunk() { return '\n vec3 transformedS = transformed; float w = aSway; transformed.x += sin(uTime*1.4 + aPh + transformed.y*0.0015)*uAmp*w*w; transformed.z += cos(uTime*1.1 + aPh*1.3)*uAmp*0.6*w*w;\n'; }
  function patchSway(mat, uni) {
    mat.onBeforeCompile = function (sh) {
      sh.uniforms.uTime = uni.uTime; sh.uniforms.uAmp = uni.uAmp;
      sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>' + SWAY_PARS).replace('#include <begin_vertex>', '#include <begin_vertex>' + swayChunk());
    };
    return mat;
  }
  function outlineMat(uni, thick) {
    return new T.ShaderMaterial({
      side: T.BackSide, uniforms: { uTime: uni.uTime, uAmp: uni.uAmp, uT: { value: thick } }, fog: false,
      vertexShader: 'uniform float uTime; uniform float uAmp; uniform float uT; attribute float aSway; attribute float aPh; void main(){ vec3 p = position + normal*uT; float w=aSway; p.x += sin(uTime*1.4+aPh+position.y*0.0015)*uAmp*w*w; p.z += cos(uTime*1.1+aPh*1.3)*uAmp*0.6*w*w; gl_Position = projectionMatrix*modelViewMatrix*vec4(p,1.0); }',
      fragmentShader: 'void main(){ gl_FragColor = vec4(0.08,0.05,0.30,1.0); }'
    });
  }

  var theme = {
    id: 'fortnite', name: 'Fortnite-like',
    apply: function (ctx) {
      var rnd = ctx.rnd || Math.random, owned = [], i;
      function own(o) { owned.push(o); return o; }
      var mapC = own(new T.CanvasTexture(rampMap())), nrmC = own(new T.CanvasTexture(rampNormal()));
      mapC.colorSpace = T.SRGBColorSpace; mapC.anisotropy = 8;

      /* sky / light / post */
      call(ctx, 'setSky', [0.10, 0.44, 0.96], [0.50, 0.80, 1.0], [0.90, 0.97, 1.0], 1.0);
      call(ctx, 'setEnv', 0.85);
      if (ctx.fog) { ctx.fog.near = 5000; ctx.fog.far = 24000; try { ctx.fog.color.setRGB(0.62, 0.84, 1.0); } catch (e) {} }
      call(ctx, 'setLights', { hemi: 1.0, sun: 1.5, sunColor: 0xfff0c0, hemiSky: 0xbfe6ff, hemiGround: 0xffc8f2 });
      call(ctx, 'setTone', 1.0, 'neutral');
      call(ctx, 'setPost', { bloom: 0.5, bloomThreshold: 0.8, saturation: 1.45, contrast: 1.08, exposure: 1.05, tint: [1.02, 1.0, 1.0], lift: [0.0, 0.0, 0.02], vignette: 0.14, grain: 0.0, aberration: 0, speedBlur: 0.4, rays: 0.8 });
      call(ctx, 'setGodRays', 0.8, [1.0, 0.95, 0.65]);
      call(ctx, 'streakColor', 0xffffff);
      call(ctx, 'setHud', { font: "'Impact','Arial Black',sans-serif", accent: '#ffe14a', accent2: '#4ad0ff', text: '#ffffff' });

      /* ramps */
      var rm = ctx.rampMat;
      if (rm) {
        rm.roughness = 0.38; rm.metalness = 0.0; rm.envMapIntensity = 0.9;
        rm.clearcoat = 1.0; rm.clearcoatRoughness = 0.04; rm.sheen = 0.0;
      }
      call(ctx, 'setRampMaps', { map: mapC, normalMap: nrmC, normalScale: [0.35, 0.35] });
      call(ctx, 'recolorRamps', [0xffffff], 0.82, 1.1);
      call(ctx, 'setRampFx', { macro: 0.1, wear: 0.35, detail: 0.15, scale: 1, wet: 0, dust: 0, clearcoat: 1.0, clearcoatRoughness: 0.04, sheen: 0.0 });
      if (ctx.slabMat) { ctx.slabMat.color.setHex(0x3a3fc8); ctx.slabMat.roughness = 0.4; ctx.slabMat.metalness = 0.0; }
      call(ctx, 'rimColor', 0xffe14a);

      /* shared sway uniforms */
      var uni = { uTime: { value: 0 }, uAmp: { value: 90 } };

      /* hero trees: stacked spheres + trunk, chunky, with inverted-hull outline */
      var sph = own(new T.SphereGeometry(1, 8, 6)), cyl = own(new T.CylinderGeometry(0.5, 0.8, 1, 7, 1, true)), cone = own(new T.ConeGeometry(1, 1.6, 8, 1));
      var mg = new Merge(), side, N = ctx.N || 0, path = ctx.path || [], pal = [[0x2fd35a, 0x6af07a], [0x1fbf9a, 0x66f0c0], [0xff9a3a, 0xffd23a], [0xff5aa8, 0xffa0d0]];
      var NAT = window.NatureKit && window.NaturePacks && NaturePacks.kenney_nature, nat = null;
      if (NAT) {
        /* real CC0 Kenney Nature Kit, saturated cartoon palette, floating at varied heights beside the run */
        var FP = { leafsGreen: 0x2fd35a, leafsDark: 0x1fb85a, grass: 0x6af07a, woodBark: 0x9a5a2e, woodBarkDark: 0x7a4422, wood: 0xb06a34, dirt: 0x9a5a2e, dirtDark: 0x7a4422, stone: 0xc4cbe8, stoneDark: 0x9aa4d8, colorRed: 0xff3d6a, colorYellow: 0xffe14a, colorPurple: 0xb060ff, colorTan: 0xffc080, colorWhite: 0xffffff };
        var fyR = 12345, FY = function (x, z, pt) { fyR = (fyR * 1664525 + 1013904223) >>> 0; return pt.p[1] - 1400 + (fyR / 4294967296) * 1600; }, KP = 'kenney_nature';
        var IP = window.NaturePacks.isles ? 'isles' : null;
        var tyR = 4242, TY = function (x, z, pt) { tyR = (tyR * 1664525 + 1013904223) >>> 0; return pt.p[1] - 900 + (tyR / 4294967296) * 1500; };
        var items = IP ? [
          /* every tree sits on its own little grassy sky island (composed offline from Kenney parts) */
          { pack: IP, palette: FP, palKey: 'fn', ids: ['isle_tree', 'isle_palm', 'isle_oak', 'isle_tall'], n: 170, h: [1900, 3600], lat: [2000, 7000], y: FY, sway: .002, jitter: .25 },
          { pack: IP, palette: FP, palKey: 'fn', ids: ['isle_bush'], n: 90, h: [700, 1200], lat: [1600, 6000], y: FY, sway: .004, jitter: .25 }
        ] : [
          { pack: KP, palette: FP, palKey: 'fn', ids: ['tree_fat', 'tree_oak', 'tree_default'], n: 190, h: [1500, 3200], lat: [1800, 6500], y: FY, sway: .008, jitter: .3 },
          { pack: KP, palette: FP, palKey: 'fn', ids: ['tree_palmTall', 'tree_palmBend'], n: 90, h: [1500, 2800], lat: [1800, 6500], y: FY, sway: .012, jitter: .3 }
        ];
        /* textured CC0 Kenney Fantasy Town islands: cottages, windmill, fountain, stalls on a grassy-plaza base, far off the track */
        if (window.NaturePacks && NaturePacks.town) items.push({ pack: 'town', ids: ['town_village', 'town_mill', 'town_fountain', 'town_market'], n: 40, h: [3000, 4000], lat: [3500, 7000], y: TY, sway: 0, jitter: 0 });
        nat = NatureKit.scatter(ctx, { path: path, groundY: function () { return 0; }, seed: 777, chunks: 6, far: 16000, items: items });
      } else for (i = 0; i < 44 && path.length > 2; i++) {
        var pt = path[Math.floor(rnd() * (path.length - 1))]; side = (i % 2) ? 1 : -1;
        var off = side * (2000 + rnd() * 2600), x = pt.p[0] + pt.r[0] * off + pt.f[0] * (rnd() - 0.5) * 300, z = pt.p[2] + pt.r[2] * off + pt.f[2] * (rnd() - 0.5) * 300, y0 = pt.p[1] + 300 + rnd() * 1500;
        var h = 1500 + rnd() * 2500, ph = rnd() * 6.28, pc = pal[Math.floor(rnd() * pal.length)], c1 = col3(pc[0]), c2 = col3(pc[1]), tr = col3(0x8a5230);
        var sw = function (base, hh) { return function (yy) { return clamp((yy - base) / hh, 0, 1); }; }(y0, h * 1.3);
        mg.add(cyl, mat(x, y0 + h * 0.3, z, h * 0.16, h * 0.6, h * 0.16), tr, sw, ph);
        var kind = i % 3;
        if (kind === 2) {
          for (var l = 0; l < 3; l++) mg.add(cone, mat(x, y0 + h * (0.45 + l * 0.22), z, h * (0.4 - l * 0.09), h * 0.36, h * (0.4 - l * 0.09)), l % 2 ? c2 : c1, sw, ph);
        } else {
          mg.add(sph, mat(x, y0 + h * 0.62, z, h * 0.34, h * 0.28, h * 0.34), c1, sw, ph, function (a, b) { return b > 0.2 ? c2 : c1; });
          mg.add(sph, mat(x + h * 0.1, y0 + h * 0.92, z - h * 0.05, h * 0.26, h * 0.22, h * 0.26), c2, sw, ph);
        }
      }
      if (mg.p.length) {
        var tg = own(mg.geo()), tm = own(patchSway(new T.MeshLambertMaterial({ vertexColors: true }), uni));
        var tmesh = new T.Mesh(tg, tm); tmesh.frustumCulled = false; call(ctx, 'add', tmesh);
        var om = own(outlineMat(uni, h ? 55 : 55)), omesh = new T.Mesh(tg, om); omesh.frustumCulled = false; call(ctx, 'add', omesh);
      }

      /* supply crates with balloons / parachutes */
      var crates = [], boxG = own(new T.BoxGeometry(1, 1, 1)), ballG = own(new T.SphereGeometry(1, 10, 8)), canG = own(new T.SphereGeometry(1, 12, 6, 0, TAU, 0, Math.PI * 0.5));
      var cm = own(new T.MeshLambertMaterial({ color: 0xffc240 })), stripeM = own(new T.MeshBasicMaterial({ color: 0xfff08a })), olM = own(new T.MeshBasicMaterial({ color: 0x14084c, side: T.BackSide }));
      var bcol = [0xff3d8a, 0xffe14a, 0x2fd0ff, 0xffffff].map(function (h) { return own(new T.MeshLambertMaterial({ color: h, emissive: h, emissiveIntensity: 0.25 })); });
      var lineM = own(new T.LineBasicMaterial({ color: 0xffffff }));
      for (i = 0; i < 16 && path.length > 2; i++) {
        var pp = path[Math.floor(rnd() * (path.length - 1))], sd = (i % 2) ? 1 : -1, of2 = sd * (2100 + rnd() * 2400);
        var g = new T.Group(), b = new T.Mesh(boxG, cm); b.scale.set(130, 130, 130); g.add(b);
        var bo = new T.Mesh(boxG, olM); bo.scale.set(146, 146, 146); g.add(bo);
        var st = new T.Mesh(boxG, stripeM); st.scale.set(136, 22, 136); g.add(st);
        var pts = [], k;
        if (i % 3) {
          for (k = 0; k < 4; k++) { var an = k / 4 * TAU + 0.5, bx = Math.cos(an) * 110, bz = Math.sin(an) * 110, by = 330 + (k % 2) * 60;
            var bl = new T.Mesh(ballG, bcol[k]); bl.position.set(bx, by, bz); bl.scale.set(70, 90, 70); g.add(bl);
            var blo = new T.Mesh(ballG, olM); blo.position.copy(bl.position); blo.scale.set(78, 98, 78); g.add(blo);
            pts.push(0, 65, 0, bx, by - 88, bz); }
        } else {
          for (k = 0; k < 6; k++) { var a2 = k / 6 * TAU; pts.push(0, 65, 0, Math.cos(a2) * 230, 190, Math.sin(a2) * 230); }
          var can = new T.Mesh(canG, bcol[i % 4]); can.position.y = 190; can.scale.set(230, 150, 230); g.add(can);
          var cano = new T.Mesh(canG, olM); cano.position.y = 190; cano.scale.set(246, 164, 246); g.add(cano);
        }
        var lg = own(new T.BufferGeometry()); lg.setAttribute('position', new T.Float32BufferAttribute(pts, 3)); g.add(new T.LineSegments(lg, lineM));
        var yb = pp.p[1] + 700 + rnd() * 1200; g.position.set(pp.p[0] + pp.r[0] * of2, yb, pp.p[2] + pp.r[2] * of2); g.scale.setScalar(2.2);
        call(ctx, 'add', g); crates.push({ g: g, y: yb, ph: rnd() * 6 });
      }

      /* confetti / sparkle particles that follow the camera */
      var NP = 360, pos = new Float32Array(NP * 3), cols = new Float32Array(NP * 3), vel = new Float32Array(NP), R = 2600;
      var cl = [[1, 0.3, 0.6], [1, 0.9, 0.2], [0.2, 0.8, 1], [0.6, 1, 0.4], [1, 1, 1]];
      for (i = 0; i < NP; i++) { pos[i * 3] = (rnd() - 0.5) * 2 * R; pos[i * 3 + 1] = (rnd() - 0.5) * 2 * R * 0.6; pos[i * 3 + 2] = (rnd() - 0.5) * 2 * R; var cc = cl[i % 5]; cols[i * 3] = cc[0]; cols[i * 3 + 1] = cc[1]; cols[i * 3 + 2] = cc[2]; vel[i] = 30 + rnd() * 60; }
      var pg = own(new T.BufferGeometry()); pg.setAttribute('position', new T.BufferAttribute(pos, 3)); pg.setAttribute('color', new T.BufferAttribute(cols, 3));
      var pm = own(new T.PointsMaterial({ size: 22, vertexColors: true, transparent: true, opacity: 0.95, depthWrite: false, sizeAttenuation: true }));
      var pts2 = new T.Points(pg, pm); pts2.frustumCulled = false; call(ctx, 'add', pts2);
      var world = new Float32Array(NP * 3), init = false;

      call(ctx, 'addAnimated', function (t, dt) {
        uni.uTime.value = t; if (nat) nat.update(ctx.camera, t);
        for (var j = 0; j < crates.length; j++) { var cr = crates[j]; cr.g.position.y = cr.y + Math.sin(t * 0.6 + cr.ph) * 60; cr.g.rotation.z = Math.sin(t * 0.5 + cr.ph) * 0.06; cr.g.rotation.y = t * 0.1 + cr.ph; }
        var cam = ctx.camera ? ctx.camera.position : null; if (!cam) return;
        if (!init) { for (var q = 0; q < NP * 3; q += 3) { world[q] = cam.x + pos[q]; world[q + 1] = cam.y + pos[q + 1]; world[q + 2] = cam.z + pos[q + 2]; } init = true; }
        var d = dt || 0.016, D = R * 2;
        for (var m = 0; m < NP; m++) {
          var ix = m * 3; world[ix + 1] -= vel[m] * d; world[ix] += Math.sin(t + m) * 20 * d;
          var dx = world[ix] - cam.x, dy = world[ix + 1] - cam.y, dz = world[ix + 2] - cam.z;
          if (dx > R) world[ix] -= D; else if (dx < -R) world[ix] += D;
          if (dy > R * 0.6) world[ix + 1] -= R * 1.2; else if (dy < -R * 0.6) world[ix + 1] += R * 1.2;
          if (dz > R) world[ix + 2] -= D; else if (dz < -R) world[ix + 2] += D;
          pos[ix] = world[ix] - cam.x + cam.x; pos[ix + 1] = world[ix + 1]; pos[ix + 2] = world[ix + 2];
        }
        pg.attributes.position.needsUpdate = true;
      });

      /* clouds: layered puffy sphere clusters with soft top highlight */
      var cloudG = own(new T.SphereGeometry(1, 7, 4)), cloudM = own(new T.MeshLambertMaterial({ vertexColors: true, emissive: 0x6fa8e8, emissiveIntensity: 0.35 }));
      var cTop = [1, 1, 1], cBot = [0.66, 0.78, 0.98];
      call(ctx, 'replaceClouds', function (TH, r) {
        var grp = new T.Group(), m = new Merge(), n = 3, W = 240 + r() * 300, a;
        for (a = 0; a < n; a++) {
          var rad = W * (0.2 + r() * 0.16) * (1 - Math.abs(a - (n - 1) / 2) * 0.15);
          m.add(cloudG, mat((a - (n - 1) / 2) * W * 0.3 + (r() - 0.5) * 60, rad * 0.4 + (a % 2) * rad * 0.35, (r() - 0.5) * 100, rad, rad * 0.78, rad * 0.9), cTop, null, 0, function (x, y) { var t = clamp((y + 1) / 2, 0, 1); return [cBot[0] + (cTop[0] - cBot[0]) * t, cBot[1] + (cTop[1] - cBot[1]) * t, cBot[2] + (cTop[2] - cBot[2]) * t]; });
        }
        grp.add(new T.Mesh(m.geo(), cloudM)); return grp;
      });

      /* floating islands: grass cap + rock + outline + chunky tree */
      var olIsl = own(new T.MeshBasicMaterial({ color: 0x14084c, side: T.BackSide })), islM = own(new T.MeshLambertMaterial({ vertexColors: true })), treeG = own(new T.SphereGeometry(1, 6, 4));
      call(ctx, 'replaceIslands', function (TH, r, S) {
        var grp = new T.Group(), m = new Merge(), j, depth = S * (0.55 + r() * 0.35);
        var capG = new T.CylinderGeometry(S, S * 0.94, S * 0.1, 14, 1), rockG = new T.ConeGeometry(S * 0.94, depth, 10, 2);
        var rp = rockG.attributes.position; for (j = 0; j < rp.count; j++) { rp.setX(j, rp.getX(j) * (0.9 + r() * 0.2)); rp.setZ(j, rp.getZ(j) * (0.9 + r() * 0.2)); }
        rockG.rotateX(Math.PI); rockG.translate(0, -S * 0.05 - depth * 0.5, 0); capG.translate(0, -S * 0.05, 0);
        var gTop = [0.35, 0.9, 0.25], gSide = [0.7, 0.4, 0.2], rk1 = [0.62, 0.5, 0.85], rk2 = [0.45, 0.32, 0.7];
        m.add(capG, new T.Matrix4(), gTop, null, 0, function (x, y, z) { return y > 0 ? gTop : gSide; });
        m.add(rockG, new T.Matrix4(), rk1, null, 0, function (x, y, z) { var t = clamp((y + depth) / depth, 0, 1); return [rk2[0] + (rk1[0] - rk2[0]) * t, rk2[1] + (rk1[1] - rk2[1]) * t, rk2[2] + (rk1[2] - rk2[2]) * t]; });
        var nt = 1 + Math.floor(r() * 2), tc = [[0x25c85a, 0x58e86a], [0xff8a3a, 0xffc23a], [0x1fb89a, 0x6af0b0]];
        for (j = 0; j < nt; j++) {
          var an = r() * TAU, rd = S * 0.6 * r(), tx = Math.cos(an) * rd, tz = Math.sin(an) * rd, th = S * (0.22 + r() * 0.1), pc = tc[Math.floor(r() * 3)];
          m.add(treeG, mat(tx, th * 0.62, tz, th * 0.42, th * 0.36, th * 0.42), col3(pc[0]));
          m.add(treeG, mat(tx + th * 0.1, th * 0.95, tz, th * 0.3, th * 0.26, th * 0.3), col3(pc[1]));
          m.add(cyl, mat(tx, th * 0.25, tz, th * 0.14, th * 0.5, th * 0.14), col3(0x9a5a2e));
        }
        var g = m.geo(); grp.add(new T.Mesh(g, islM));
        var o = new T.Mesh(g, olIsl); o.scale.set(1.035, 1.03, 1.035); grp.add(o);
        return grp;
      });

      return function () { if (nat) nat.dispose(); for (var k = 0; k < owned.length; k++) { try { owned[k].dispose(); } catch (e) {} } owned.length = 0; };
    }
  };
  (window.ThemePack = window.ThemePack || []).push(theme);
})();
