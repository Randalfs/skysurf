/* SYNTHWAVE - detail layer 4: sky features high above the horizon. The base sky only has a striped sun and stars.
   This layer adds a giant wireframe ringed planet, a small gradient moon, three aurora curtains, six slow comet
   streaks and six neon constellations (invented abstract shapes, no real constellations).
   Wraps the base 'synthwave' theme (theme_synthwave.js) and keeps the same wrapper pattern as theme_woodland_l1.js.
   Everything lives in ONE group ('dome') that follows the camera POSITION only (never its rotation). Every child sits
   at distance 19000 from the camera and never below 30 degrees elevation (the lowest edge of every object is at or
   above 30 degrees; the ring is the tightest at about 30.1), so nothing here can come between the camera and the
   course, which always lies at or below the horizon ahead of the player.
   Materials: fog false, renderOrder -4, depthTest on so anything nearer always draws in front, depthWrite false on
   every transparent material. No shadows, no per-frame allocations, no Math.random (fixed seed 5404).
   Draw calls: planet 3 + moon 1 + aurora 3 + comets 1 + constellation lines 1 + constellation points 1 = 10 (budget 12).
   One ctx.addAnimated callback (guarded by a dead flag set in teardown) does: dome follow, shell spin, aurora texture
   scroll and comet matrices. Teardown removes the dome and disposes every geometry, material and texture it made. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'synthwave') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('synthwave l4', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var PI = Math.PI, DEG = PI / 180, R = 19000, SEED = 5404;
  var COMET_N = 6, CONST_SPAN = 1250;

  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  /* constellation shapes: abstract patches in [-1, 1], az/el are offsets (az) and centre elevation (deg) */
  var SHAPES = [
    { az: -60, el: 52, pts: [[-1, 0], [-0.6, 0.5], [-0.2, -0.3], [0.2, 0.5], [0.6, -0.3], [1, 0.2]],
      e: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5]] },
    { az: -30, el: 58, pts: [[0, 0], [-1, 0.9], [0, 1.2], [1, 0.8], [0.6, -0.8]],
      e: [[0, 1], [0, 2], [0, 3], [0, 4], [1, 2], [2, 3], [3, 4]] },
    { az: 60, el: 63, pts: [[0, 1], [1, 0], [0, -1], [-1, 0], [0, 0]],
      e: [[0, 1], [1, 2], [2, 3], [3, 0], [4, 0]] },
    { az: 85, el: 56, pts: [[-1, 0], [-0.3, 0], [0.5, 0], [1, 0], [0.5, 0.6], [0.5, -0.6]],
      e: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 3]] },
    { az: 160, el: 66, pts: [[-1, -0.5], [1, -0.5], [-1, 0.5], [-0.5, 1], [0, 0.5], [0.5, 1], [1, 0.5]],
      e: [[0, 1], [0, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 1]] },
    { az: -130, el: 61, hex: true,
      pts: [[1, 0], [0.5, 0.866], [-0.5, 0.866], [-1, 0], [-0.5, -0.866], [0.5, -0.866]],
      e: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5]] }
  ];

  function build(ctx) {
    var T = ctx.THREE || window.THREE;
    if (!T || !ctx.path || ctx.path.length < 8 || !ctx.add || !ctx.addAnimated) return null;

    var dead = false, rng = prng(SEED);
    var made = { geo: [], mat: [], tex: [] };
    var P0 = ctx.path[0].p, P1 = ctx.path[ctx.path.length - 1].p;
    var sunAz = Math.atan2(P1[0] - P0[0], P1[2] - P0[2]);

    function geo(g) { made.geo.push(g); return g; }
    function mat(m) { made.mat.push(m); return m; }
    function tex(t) { made.tex.push(t); return t; }
    function canvas(w, h) { var c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
    /* writes the world-space point of (az, el) at distance R into out (az/el in radians) */
    function dirAt(az, el, out) {
      var ce = Math.cos(el);
      return out.set(ce * Math.sin(az) * R, Math.sin(el) * R, ce * Math.cos(az) * R);
    }
    /* a quaternion that turns a plane's front (+z) towards the dome centre, for an object at pos */
    function faceQuat(pos) {
      var tmp = new T.Object3D();
      tmp.position.copy(pos);
      tmp.lookAt(0, 0, 0);
      return tmp.quaternion.clone();
    }

    var dome = new T.Group();
    dome.visible = false;
    dome.frustumCulled = false;
    ctx.add(dome);

    function place(o, g, m) {
      o.frustumCulled = false; o.renderOrder = -4;
      if (g) o.geometry = g;
      if (m) o.material = m;
      return o;
    }

    /* A) ringed planet, az +115, el 44, radius 3000 (lowest edge about 35 degrees) */
    var planet = new T.Group();
    dirAt(sunAz + 115 * DEG, 44 * DEG, planet.position);
    dome.add(planet);
    var sphereG = geo(new T.SphereGeometry(1, 24, 16));
    var body = place(new T.Mesh(sphereG, mat(new T.MeshBasicMaterial({ color: 0x0b0220, fog: false }))));
    body.scale.setScalar(2970);
    planet.add(body);
    var wireM = mat(new T.MeshBasicMaterial({ color: new T.Color(1.6, 0.25, 1.2), wireframe: true, toneMapped: false, fog: false }));
    var shell = place(new T.Mesh(sphereG, wireM));
    shell.scale.setScalar(3000);
    planet.add(shell);
    var ringG = geo(new T.RingGeometry(1.35, 2.0, 64));
    var ringM = mat(new T.MeshBasicMaterial({ color: new T.Color(0.2, 1.3, 1.6), transparent: true, opacity: 0.55, blending: T.AdditiveBlending, side: T.DoubleSide, depthWrite: false, fog: false }));
    var ring = place(new T.Mesh(ringG, ringM));
    ring.scale.setScalar(2300);
    ring.rotation.x = 1.25;
    ring.rotation.y = 0.4;
    planet.add(ring);

    /* B) small gradient moon, az -100, el 56 */
    var mc = canvas(256, 256), mg = mc.getContext('2d');
    var mgrad = mg.createLinearGradient(0, 8, 0, 248);
    mgrad.addColorStop(0, '#ffd8f4'); mgrad.addColorStop(0.5, '#ff6ad0'); mgrad.addColorStop(1, '#7a30ff');
    mg.fillStyle = mgrad;
    mg.beginPath(); mg.arc(128, 128, 120, 0, PI * 2); mg.fill();
    mg.globalCompositeOperation = 'destination-out';
    for (i = 0; i < 5; i++) mg.fillRect(40, 150 + i * 18, 176, 2 + i * 1.5);
    mg.globalCompositeOperation = 'source-over';
    var moonTex = tex(new T.CanvasTexture(mc));
    var moonM = mat(new T.MeshBasicMaterial({ map: moonTex, transparent: true, depthWrite: false, fog: false, toneMapped: false }));
    var moon = place(new T.Mesh(geo(new T.PlaneGeometry(1, 1)), moonM));
    moon.scale.setScalar(2200);
    dirAt(sunAz - 100 * DEG, 56 * DEG, moon.position);
    moon.quaternion.copy(faceQuat(moon.position));
    dome.add(moon);

    /* C) three aurora curtains, shared texture scrolled in the frame callback */
    var ac = canvas(256, 64), ag = ac.getContext('2d');
    ag.clearRect(0, 0, 256, 64);
    for (i = 0; i < 30; i++) {
      var sx = rng() * 256, sw = 1 + rng() * 3, sa = 0.1 + rng() * 0.3;
      ag.fillStyle = 'rgba(255,255,255,' + sa.toFixed(3) + ')';
      ag.fillRect(sx, 0, sw, 64);
    }
    /* keep the streaks only where the vertical curtain profile is opaque */
    ag.globalCompositeOperation = 'destination-in';
    var agrad = ag.createLinearGradient(0, 0, 0, 64);
    agrad.addColorStop(0, 'rgba(255,255,255,0)'); agrad.addColorStop(0.55, 'rgba(255,255,255,0.7)'); agrad.addColorStop(1, 'rgba(255,255,255,0)');
    ag.fillStyle = agrad;
    ag.fillRect(0, 0, 256, 64);
    ag.globalCompositeOperation = 'source-over';
    var auroraTex = tex(new T.CanvasTexture(ac));
    auroraTex.wrapS = T.RepeatWrapping;
    auroraTex.repeat.set(2, 1);
    var auroraG = geo(new T.PlaneGeometry(9000, 2600));
    var AURORA = [
      { az: 180, el: 40, c: new T.Color(1.6, 0.3, 1.2) },
      { az: 140, el: 50, c: new T.Color(0.3, 1.4, 1.6) },
      { az: -150, el: 46, c: new T.Color(0.9, 0.4, 1.8) }
    ];
    for (i = 0; i < AURORA.length; i++) {
      var am = mat(new T.MeshBasicMaterial({ map: auroraTex, color: AURORA[i].c, transparent: true, opacity: 0.22, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false }));
      var curt = place(new T.Mesh(auroraG, am));
      dirAt(sunAz + AURORA[i].az * DEG, AURORA[i].el * DEG, curt.position);
      curt.quaternion.copy(faceQuat(curt.position));
      dome.add(curt);
    }

    /* D) six comet streaks in one InstancedMesh; per-comet data is precomputed, the frame callback allocates nothing */
    var cc = canvas(128, 8), cx = cc.getContext('2d');
    var cgrad = cx.createLinearGradient(0, 0, 128, 0);
    cgrad.addColorStop(0, 'rgba(255,255,255,0)'); cgrad.addColorStop(1, 'rgba(255,255,255,1)');
    cx.fillStyle = cgrad; cx.fillRect(0, 0, 128, 8);
    var cometTex = tex(new T.CanvasTexture(cc));
    var cometM = mat(new T.MeshBasicMaterial({ map: cometTex, color: new T.Color(1.4, 1.6, 2.0), transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, fog: false }));
    var im = new T.InstancedMesh(geo(new T.PlaneGeometry(1, 1)), cometM, COMET_N);
    place(im);
    im.frustumCulled = false;
    dome.add(im);
    var cAz0 = [], cEl = [], cSp = [], cPh = [], cQ = [];
    var mtx = new T.Matrix4(), pos = new T.Vector3(), scl = new T.Vector3(1600, 26, 1);
    for (i = 0; i < COMET_N; i++) {
      var off = (55 + rng() * 215) * DEG;           /* 55..270 degrees from the sun, so the drift never enters +-50 */
      cAz0.push(sunAz + off);
      cEl.push((38 + rng() * 30) * DEG);
      cSp.push(0.01 + rng() * 0.02);
      cPh.push(rng() * 100);
      dirAt(cAz0[i], cEl[i], pos);
      var q = faceQuat(pos);
      cQ.push(q);
      mtx.compose(pos, q, scl);
      im.setMatrixAt(i, mtx);
    }
    im.instanceMatrix.needsUpdate = true;

    /* E) six constellations: one LineSegments and one Points sharing star positions */
    var starPos = [], starIdx = [], base0 = 0, s, k, sh;
    var kk = CONST_SPAN / R;
    var east = new T.Vector3(), up = new T.Vector3(), cen = new T.Vector3(), tv = new T.Vector3();
    for (s = 0; s < SHAPES.length; s++) {
      sh = SHAPES[s];
      var A = sunAz + sh.az * DEG, E = sh.el * DEG;
      cen.set(Math.cos(E) * Math.sin(A), Math.sin(E), Math.cos(E) * Math.cos(A));
      east.set(Math.cos(A), 0, -Math.sin(A));
      up.set(-Math.sin(E) * Math.sin(A), Math.cos(E), -Math.sin(E) * Math.cos(A));
      for (k = 0; k < sh.pts.length; k++) {
        tv.copy(cen).addScaledVector(east, sh.pts[k][0] * kk).addScaledVector(up, sh.pts[k][1] * kk).normalize().multiplyScalar(R);
        starPos.push(tv.x, tv.y, tv.z);
      }
      for (k = 0; k < sh.e.length; k++) starIdx.push(base0 + sh.e[k][0], base0 + sh.e[k][1]);
      base0 += sh.pts.length;
    }
    var starArr = new Float32Array(starPos);
    var lineG = geo(new T.BufferGeometry());
    lineG.setAttribute('position', new T.BufferAttribute(starArr, 3));
    lineG.setIndex(starIdx);
    var ptG = geo(new T.BufferGeometry());
    ptG.setAttribute('position', new T.BufferAttribute(starArr, 3));
    var lineM = mat(new T.LineBasicMaterial({ color: new T.Color(0.25, 1.1, 1.3), transparent: true, opacity: 0.6, depthWrite: false, fog: false }));
    var ptM = mat(new T.PointsMaterial({ color: new T.Color(2.0, 1.8, 2.2), size: 5, sizeAttenuation: false, transparent: true, depthWrite: false, fog: false, toneMapped: false }));
    var lines = place(new T.LineSegments(lineG, lineM));
    lines.frustumCulled = false;
    dome.add(lines);
    var pts = place(new T.Points(ptG, ptM));
    pts.frustumCulled = false;
    dome.add(pts);

    /* the single per-frame callback: dome follow, shell spin, aurora scroll, comet matrices */
    var n, az, el, ce;
    ctx.addAnimated(function (t) {
      if (dead || !ctx.camera) return;
      dome.position.copy(ctx.camera.position);
      dome.visible = true;
      shell.rotation.y = t * 0.03;
      auroraTex.offset.x = t * 0.01;
      for (n = 0; n < COMET_N; n++) {
        az = cAz0[n] + ((t * cSp[n] + cPh[n]) % 0.6);
        el = cEl[n];
        ce = Math.cos(el);
        pos.set(ce * Math.sin(az) * R, Math.sin(el) * R, ce * Math.cos(az) * R);
        mtx.compose(pos, cQ[n], scl);
        im.setMatrixAt(n, mtx);
      }
      im.instanceMatrix.needsUpdate = true;
    });

    return function () {
      if (dead) return;
      dead = true;
      try { if (dome.parent) dome.parent.remove(dome); } catch (e) {}
      try { im.dispose(); } catch (e) {}
      for (i = 0; i < made.geo.length; i++) { try { made.geo[i].dispose(); } catch (e) {} }
      for (i = 0; i < made.mat.length; i++) { try { made.mat[i].dispose(); } catch (e) {} }
      for (i = 0; i < made.tex.length; i++) { try { made.tex[i].dispose(); } catch (e) {} }
      made.geo.length = 0; made.mat.length = 0; made.tex.length = 0;
      cAz0.length = 0; cEl.length = 0; cSp.length = 0; cPh.length = 0; cQ.length = 0;
      starPos.length = 0; starIdx.length = 0;
    };
  }
})();
