/* INSIDE A VAN GOGH - detail layer 3 (atmosphere, light and motion), wrapped around the base theme 'starrynight'.
   Adds: a far ridge of painted hills (one instanced draw, aerial perspective through fog), a ring of flame-cypress
   silhouettes on the horizon (one instanced draw), three swallow flocks circling their own spots (one instanced draw),
   three soft diagonal light shafts (three draws), and one sparkle Points system drifting in a shader (one draw).
   Everything sits at least 2600 units sideways of every track point, so the flight corridor stays clear.
   No shadows, no darkening, no per-frame allocations; every object is disposed when the theme is left. */
(function () {
  'use strict';
  var list = window.ThemePack || []; var base = null;
  for (var i = 0; i < list.length; i++) if (list[i].id === 'starrynight') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx); var d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('starrynight l3', e); }
    return function () { try { if (typeof d1 === 'function') d1(); } catch (e) {} try { if (typeof d2 === 'function') d2(); } catch (e) {} };
  };

  var PI = Math.PI;
  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  function cv(w, h) {
    try { var c = document.createElement('canvas'); c.width = w; c.height = h; var g = c.getContext('2d'); return g ? { c: c, g: g } : null; } catch (e) { return null; }
  }

  /* soft vertical light shaft: warm core, faded at top, bottom and both sides */
  function shaftCanvas() {
    var o = cv(64, 256); if (!o) return null;
    var g = o.g, lg = g.createLinearGradient(0, 0, 0, 256);
    lg.addColorStop(0, 'rgba(255,244,200,0)'); lg.addColorStop(0.35, 'rgba(255,244,200,1)'); lg.addColorStop(1, 'rgba(255,244,200,0)');
    g.fillStyle = lg; g.fillRect(0, 0, 64, 256);
    g.globalCompositeOperation = 'destination-in';
    var hg = g.createLinearGradient(0, 0, 64, 0);
    hg.addColorStop(0, 'rgba(0,0,0,0)'); hg.addColorStop(0.5, 'rgba(0,0,0,1)'); hg.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = hg; g.fillRect(0, 0, 64, 256);
    return o.c;
  }

  function build(ctx) {
    var T = ctx.THREE || window.THREE, AR = ctx.path || [], M = AR.length;
    if (!T || !ctx.scene || M < 8) return null;
    var rnd = prng(8123), alive = true, disposables = [], objs = [], anim = [], i, k, b, f, p, t0;
    function keep(x) { disposables.push(x); return x; }
    function add(x) { ctx.add(x); objs.push(x); return x; }

    /* track samples in flat arrays for the clearance test */
    var PX = new Float64Array(M), PZ = new Float64Array(M);
    for (i = 0; i < M; i++) { PX[i] = AR[i].p[0]; PZ[i] = AR[i].p[2]; }
    function clear(x, z, rr) {
      var r2 = rr * rr;
      for (var n = 0; n < M; n++) { var dx = PX[n] - x, dz = PZ[n] - z; if (dx * dx + dz * dz < r2) return false; }
      return true;
    }
    /* a spot lat units to one side of a random track point; rr = clearance needed from every track point */
    function spot(lat0, lat1, rr) {
      for (var t = 0; t < 30; t++) {
        var pt = AR[(rnd() * M) | 0], side = rnd() < 0.5 ? -1 : 1, lat = side * (lat0 + rnd() * (lat1 - lat0));
        var x = pt.p[0] + pt.r[0] * lat, z = pt.p[2] + pt.r[2] * lat;
        if (clear(x, z, rr)) return { x: x, y: pt.p[1], z: z, pt: pt };
      }
      return null;
    }
    var dm = new T.Object3D(), col = new T.Color();

    /* ---------- far painted hill ridge: flat-shaded blobs, fog does the aerial perspective */
    var NH = 70, hillGeo = keep(new T.IcosahedronGeometry(1, 1));
    var hillMat = keep(new T.MeshLambertMaterial({ color: 0xffffff, flatShading: true }));
    var hillCols = [0x6f8fc8, 0x7e9bd0, 0x8a7fbf, 0x6b9a8e, 0xa89a6a];
    var hills = new T.InstancedMesh(hillGeo, hillMat, NH); hills.frustumCulled = false; hills.userData.noBatch = 1;
    var nh = 0;
    for (k = 0; k < NH; k++) {
      var hs = spot(6500, 13000, 2600); if (!hs) continue;
      var rad = 900 + rnd() * 1100, hh = 250 + rnd() * 450;
      dm.position.set(hs.x, hs.y - 2200 + hh * 0.2, hs.z); dm.rotation.set(0, rnd() * PI, 0);
      dm.scale.set(rad, hh, rad * (0.7 + rnd() * 0.5)); dm.updateMatrix();
      hills.setMatrixAt(nh, dm.matrix); col.setHex(hillCols[(rnd() * hillCols.length) | 0]); hills.setColorAt(nh, col); nh++;
    }
    hills.count = nh;
    if (nh) add(hills);

    /* ---------- flame-cypress silhouettes on the horizon (one instanced draw) */
    var NC = 60, coneGeo = new T.ConeGeometry(0.5, 1, 6, 1); coneGeo.translate(0, 0.5, 0); keep(coneGeo);
    var coneMat = keep(new T.MeshLambertMaterial({ color: 0x2d5a5c, flatShading: true }));
    var cones = new T.InstancedMesh(coneGeo, coneMat, NC); cones.frustumCulled = false; cones.userData.noBatch = 1;
    var nc = 0;
    for (k = 0; k < NC; k++) {
      var cs = spot(9000, 16000, 2600); if (!cs) continue;
      var cw = 140 + rnd() * 70, ch = 900 + rnd() * 500;
      dm.position.set(cs.x, cs.y - 1800, cs.z); dm.rotation.set(0, 0, 0);
      dm.scale.set(cw, ch, cw); dm.updateMatrix();
      cones.setMatrixAt(nc, dm.matrix); col.setHex(rnd() < 0.5 ? 0x2d5a5c : 0x3a6b5e); cones.setColorAt(nc, col); nc++;
    }
    cones.count = nc;
    if (nc) add(cones);

    /* ---------- swallow flocks: 3 flocks x 8 birds, one InstancedMesh, flapping and orbiting in the animate loop */
    var birdGeo = keep(new T.BufferGeometry());
    birdGeo.setAttribute('position', new T.Float32BufferAttribute([
      0, 0, 1.2, -1.6, 0.6, -0.8, 0, 0, -0.2,
      0, 0, 1.2, 0, 0, -0.2, 1.6, 0.6, -0.8
    ], 3));
    birdGeo.computeVertexNormals();
    var birdMat = keep(new T.MeshBasicMaterial({ color: 0x1d2a4a, side: T.DoubleSide, fog: false }));
    var flocks = [];
    for (f = 0; f < 3; f++) {
      var fs = spot(3600, 4600, 2600);
      if (fs) flocks.push({ x: fs.x, y: fs.y + 500 + rnd() * 300, z: fs.z, R: 350 + rnd() * 220, sp: 0.35 + rnd() * 0.2, ph: rnd() * 10 });
    }
    var BPF = 8, NB = flocks.length * BPF;
    if (NB) {
      var birds = new T.InstancedMesh(birdGeo, birdMat, NB); birds.frustumCulled = false; birds.userData.noBatch = 1;
      add(birds);
      anim.push(function (t) {
        var idx = 0;
        for (var fi = 0; fi < flocks.length; fi++) {
          var F = flocks[fi];
          for (var bi = 0; bi < BPF; bi++) {
            var a = t * F.sp + bi * 0.5 + F.ph, rr = F.R * (1 + 0.08 * Math.sin(bi * 1.7));
            dm.position.set(F.x + Math.cos(a) * rr, F.y + Math.sin(t * 0.6 + bi) * 25 + bi * 3, F.z + Math.sin(a) * rr);
            dm.rotation.set(0, -a, 0);
            dm.scale.set(7, 7 * (0.3 + 0.9 * (0.5 + 0.5 * Math.sin(t * 9 + bi * 1.3 + F.ph))), 7);
            dm.updateMatrix(); birds.setMatrixAt(idx++, dm.matrix);
          }
        }
        birds.instanceMatrix.needsUpdate = true;
      });
    }

    /* ---------- three soft light shafts, angled, far to the side so they never cross the flight corridor */
    var sc = shaftCanvas();
    if (sc) {
      var shaftTex = keep(new T.CanvasTexture(sc)); shaftTex.wrapS = shaftTex.wrapT = T.ClampToEdgeWrapping;
      var shaftGeo = keep(new T.PlaneGeometry(700, 3200));
      var shaftMat = keep(new T.MeshBasicMaterial({ map: shaftTex, color: 0xfff1c0, transparent: true, opacity: 0.16, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false }));
      for (k = 0; k < 3; k++) {
        var ss = spot(3000, 4200, 2600); if (!ss) continue;
        var sh = new T.Mesh(shaftGeo, shaftMat);
        sh.position.set(ss.x, ss.y + 900, ss.z);
        sh.rotation.set(0, Math.atan2(ss.pt.r[0], ss.pt.r[2]), 0.35 + rnd() * 0.2);
        sh.renderOrder = 5; sh.frustumCulled = false; sh.userData.noBatch = 1;
        add(sh);
      }
    }

    /* ---------- sparkle dust: one Points system, drifting in the vertex shader (no CPU work per frame) */
    var NP = 220, pPos = new Float32Array(NP * 3), pSeed = new Float32Array(NP), pCol = new Float32Array(NP * 3), c1 = new T.Color(), c2 = new T.Color();
    c1.setRGB(1.0, 0.86, 0.36); c2.setRGB(0.72, 0.86, 1.0);
    for (p = 0; p < NP; p++) {
      var sp2 = null, tries = 0;
      while (!sp2 && tries++ < 12) {
        var pt = AR[(rnd() * M) | 0], lat = (rnd() < 0.5 ? -1 : 1) * (2800 + rnd() * 2400);
        var x = pt.p[0] + pt.r[0] * lat, z = pt.p[2] + pt.r[2] * lat;
        if (clear(x, z, 2600)) sp2 = { x: x, y: pt.p[1] + (rnd() * 1300 - 300), z: z };
      }
      if (!sp2) sp2 = { x: 0, y: -1e6, z: 0 };
      pPos[p * 3] = sp2.x; pPos[p * 3 + 1] = sp2.y; pPos[p * 3 + 2] = sp2.z;
      pSeed[p] = rnd() * 10;
      var cc = rnd() < 0.65 ? c1 : c2;
      pCol[p * 3] = cc.r; pCol[p * 3 + 1] = cc.g; pCol[p * 3 + 2] = cc.b;
    }
    var pGeo = keep(new T.BufferGeometry());
    pGeo.setAttribute('position', new T.BufferAttribute(pPos, 3));
    pGeo.setAttribute('aSeed', new T.BufferAttribute(pSeed, 1));
    pGeo.setAttribute('aCol', new T.BufferAttribute(pCol, 3));
    var pMat = keep(new T.ShaderMaterial({
      uniforms: { uT: { value: 0 }, uSize: { value: 9 } },
      vertexShader: [
        'attribute float aSeed; attribute vec3 aCol; uniform float uT; uniform float uSize; varying vec3 vCol; varying float vA;',
        'void main(){',
        '  vec3 p = position + vec3(sin(uT * 0.23 + aSeed) * 60.0, sin(uT * 0.41 + aSeed * 1.7) * 45.0, cos(uT * 0.19 + aSeed * 2.3) * 60.0);',
        '  vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;',
        '  float tw = 0.55 + 0.45 * sin(uT * 1.6 + aSeed * 5.0); vA = tw; vCol = aCol;',
        '  gl_PointSize = min(48.0, uSize * (900.0 / max(1.0, -mv.z)) * (0.6 + 0.4 * tw));',
        '}'
      ].join('\n'),
      fragmentShader: [
        'varying vec3 vCol; varying float vA;',
        'void main(){',
        '  float d = length(gl_PointCoord - 0.5);',
        '  float a = smoothstep(0.5, 0.0, d); a = a * a * vA;',
        '  if (a < 0.01) discard;',
        '  gl_FragColor = vec4(vCol, a);',
        '}'
      ].join('\n'),
      transparent: true, depthWrite: false, blending: T.AdditiveBlending
    }));
    var pts = new T.Points(pGeo, pMat); pts.frustumCulled = false; pts.userData.noBatch = 1;
    add(pts);
    anim.push(function (t) { pMat.uniforms.uT.value = t; });

    /* one combined driver, registered once; it goes quiet as soon as the theme is disposed */
    if (ctx.addAnimated) ctx.addAnimated(function (t, dt) { if (!alive) return; for (var a = 0; a < anim.length; a++) anim[a](t, dt); });

    return function () {
      alive = false;
      for (var o = 0; o < objs.length; o++) {
        try { if (objs[o].parent) objs[o].parent.remove(objs[o]); } catch (e) {}
        try { if (typeof objs[o].dispose === 'function') objs[o].dispose(); } catch (e) {}   /* InstancedMesh releases its instance buffers */
      }
      for (var q = 0; q < disposables.length; q++) { try { disposables[q].dispose(); } catch (e) {} }
      objs.length = 0; disposables.length = 0; anim.length = 0; flocks.length = 0;
    };
  }
})();
