/* Moonlit Bayou - detail layer 4: sky features.
   Wraps the base 'bayou' theme (theme_bayou.js) and adds, far above and far outside the course only:
     STARS     one camera-following T.Points dome (radius 36000, elevation 16..88 deg) with 1600 uniform stars plus a
               faint tilted 'milky way' band of 500 stars; twinkle in the vertex shader.
     MIST      one InstancedMesh of flat moonlit mist bars (26-34) on a ring around the course bounding box.
     BATS      one T.Points of 6 bat flocks (35 each) circling fixed centres high over the swamp, shader-driven orbits.
     BEAMS     three very faint vertical moonbeam shafts far outside the box (one merged mesh).
   Draw calls: 4 (stars, mist, bats, beams). Bounds: SKY_FLOOR = maxY + 3500, so nothing static sits below it; every
   static piece is >= 7000 (plus its own footprint) outside the course bounding box, and a safety net skips any piece that
   has a course point within 7000 in XZ. No shadows, no textures, no per-frame allocations, fog:false everywhere.
   Nothing is placed on the water or the horizon. Teardown removes the group and disposes everything it created. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'bayou') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('bayou l4', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var PI = Math.PI, D2R = PI / 180, SEED = 0xB1A4;
  var STAR_N = 1600, MW_N = 500, DOME_R = 36000, EL_MIN = 16, EL_MAX = 88, MW_TILT = 9;
  var SKY_OFF = 3500, FLOOR_CLEAR = 7000;
  var MIST_MIN = 26, MIST_RANGE = 9, BAT_FLOCKS = 6, BAT_PER = 35;

  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  var STAR_VS = 'uniform float uT; attribute float ph; attribute vec3 col; attribute float sz; varying vec3 vC; ' +
    'void main(){ vec4 mv = modelViewMatrix*vec4(position,1.0); gl_Position = projectionMatrix*mv; ' +
    'float tw = 0.75+0.25*sin(uT*(0.8+fract(ph)*2.0)+ph*7.0); vC = col*tw; gl_PointSize = sz*1.6; }';
  var STAR_FS = 'varying vec3 vC; void main(){ float r = length(gl_PointCoord-.5)*2.0; float a = pow(max(1.0-r,0.0),1.5); gl_FragColor = vec4(vC, a); }';

  var BAT_VS = 'uniform float uT; attribute vec3 ctr; attribute vec4 orb; ' +
    'void main(){ float a = orb.z + uT*orb.y; vec3 p = ctr + vec3(cos(a)*orb.x, sin(a*2.3+orb.z)*orb.w, sin(a)*orb.x*0.7); ' +
    'vec4 mv = modelViewMatrix*vec4(p,1.0); gl_Position = projectionMatrix*mv; gl_PointSize = clamp(42000.0/-mv.z, 1.5, 5.0); }';
  var BAT_FS = 'void main(){ float r = length(gl_PointCoord-.5)*2.0; float m = 1.0 - smoothstep(0.55, 1.0, r); gl_FragColor = vec4(0.012,0.02,0.025, 0.9*m); }';

  function build(ctx) {
    var T = ctx.THREE || window.THREE, path = ctx.path || [], PL = path.length;
    if (!T || PL < 4) return null;
    var rnd = prng(SEED), made = [], group = new T.Group(), alive = true, k, q;
    var minX = 1e30, maxX = -1e30, minZ = 1e30, maxZ = -1e30, minY = 1e30, maxY = -1e30;
    for (k = 0; k < PL; k++) {
      q = path[k].p;
      if (q[0] < minX) minX = q[0]; if (q[0] > maxX) maxX = q[0];
      if (q[2] < minZ) minZ = q[2]; if (q[2] > maxZ) maxZ = q[2];
      if (q[1] < minY) minY = q[1]; if (q[1] > maxY) maxY = q[1];
    }
    var SKY_FLOOR = maxY + SKY_OFF;

    function keep(o) { made.push(o); return o; }
    /* safety net: a static piece with footprint radius fp must have no course point within FLOOR_CLEAR + fp in XZ */
    function clearOf(x, z, fp) {
      var lim = (FLOOR_CLEAR + fp) * (FLOOR_CLEAR + fp), j, dx, dz;
      for (j = 0; j < PL; j++) { dx = x - path[j].p[0]; dz = z - path[j].p[2]; if (dx * dx + dz * dz < lim) return false; }
      return true;
    }
    /* a point 'out' units beyond one of the four box edges (side picked at random), along the edge somewhere in its span */
    function edgePt(out) {
      var s = Math.floor(rnd() * 4), t;
      if (s < 2) { t = (minZ - 6000) + rnd() * ((maxZ - minZ) + 12000); return [s === 0 ? minX - out : maxX + out, t]; }
      t = (minX - 6000) + rnd() * ((maxX - minX) + 12000);
      return [t, s === 2 ? minZ - out : maxZ + out];
    }

    /* ----- STARS: camera-following dome, uniform by solid angle in elevation 16..88 deg, plus a tilted milky way band ----- */
    var NS = STAR_N + MW_N, spos = new Float32Array(NS * 3), sph = new Float32Array(NS), scol = new Float32Array(NS * 3), ssz = new Float32Array(NS);
    var sMin = Math.sin(EL_MIN * D2R), sMax = Math.sin(EL_MAX * D2R), si;
    function setStar(idx, dx, dy, dz) {
      var c = rnd(), kk;
      spos[idx * 3] = dx * DOME_R; spos[idx * 3 + 1] = dy * DOME_R; spos[idx * 3 + 2] = dz * DOME_R;
      sph[idx] = rnd() * 40;
      ssz[idx] = 0.6 + rnd() * 1.6; if (rnd() < 0.03) ssz[idx] = 2.2 + rnd() * 1.0;
      if (c < 0.03) { scol[idx * 3] = 1.3; scol[idx * 3 + 1] = 1.4; scol[idx * 3 + 2] = 1.6; }
      else if (c < 0.18) { scol[idx * 3] = 0.6; scol[idx * 3 + 1] = 0.51; scol[idx * 3 + 2] = 0.36; }
      else { kk = 0.5 + rnd() * 0.4; scol[idx * 3] = 0.75 * kk; scol[idx * 3 + 1] = 0.85 * kk; scol[idx * 3 + 2] = 1.0 * kk; }
    }
    for (si = 0; si < STAR_N; si++) {
      var sv = sMin + rnd() * (sMax - sMin), el = Math.asin(sv), az = rnd() * 2 * PI, ce = Math.cos(el);
      setStar(si, ce * Math.cos(az), sv, ce * Math.sin(az));
    }
    /* milky way: great circle with normal n, stars scattered within +-9 deg of it, clipped to 16..88 deg */
    var nl = Math.sqrt(0.49 + 0.04 + 0.25), nx = 0.7 / nl, ny = 0.2 / nl, nz = -0.5 / nl;
    var ul = Math.sqrt(nz * nz + nx * nx), ux = -nz / ul, uy = 0, uz = nx / ul;
    var vx = ny * uz - nz * uy, vy = nz * ux - nx * uz, vz = nx * uy - ny * ux;
    var placed = STAR_N;
    for (si = 0; si < MW_N; si++) {
      var ok = false, tr, th, be, cb, sb, cth, sth, dx2, dy2, dz2;
      for (tr = 0; tr < 60 && !ok; tr++) {
        th = rnd() * 2 * PI; be = (rnd() * 2 - 1) * MW_TILT * D2R; cb = Math.cos(be); sb = Math.sin(be);
        cth = Math.cos(th); sth = Math.sin(th);
        dx2 = cb * (cth * ux + sth * vx) + sb * nx;
        dy2 = cb * (cth * uy + sth * vy) + sb * ny;
        dz2 = cb * (cth * uz + sth * vz) + sb * nz;
        if (dy2 >= sMin && dy2 <= sMax) ok = true;
      }
      if (ok) setStar(placed++, dx2, dy2, dz2);
    }
    var sGeo = keep(new T.BufferGeometry());
    sGeo.setAttribute('position', new T.BufferAttribute(spos, 3));
    sGeo.setAttribute('ph', new T.BufferAttribute(sph, 1));
    sGeo.setAttribute('col', new T.BufferAttribute(scol, 3));
    sGeo.setAttribute('sz', new T.BufferAttribute(ssz, 1));
    sGeo.setDrawRange(0, placed);
    var sMat = keep(new T.ShaderMaterial({ uniforms: { uT: { value: 0 } }, vertexShader: STAR_VS, fragmentShader: STAR_FS,
      transparent: true, depthWrite: false, depthTest: true, blending: T.AdditiveBlending, fog: false }));
    var stars = new T.Points(sGeo, sMat);
    stars.frustumCulled = false; stars.renderOrder = -2; group.add(stars);
    if (ctx.camera) stars.position.copy(ctx.camera.position);

    /* ----- MIST: flat moonlit bars on a ring around the box, one InstancedMesh ----- */
    var MN = MIST_MIN + Math.floor(rnd() * MIST_RANGE), mGeo = keep(new T.IcosahedronGeometry(1, 1));
    var mMat = keep(new T.MeshBasicMaterial({ color: new T.Color(0.10, 0.19, 0.22), transparent: true, opacity: 0.22, depthWrite: false, fog: false }));
    var mist = new T.InstancedMesh(mGeo, mMat, MN); keep(mist);
    var mp = new T.Vector3(), ms = new T.Vector3(), mq = new T.Quaternion(), mm = new T.Matrix4(), up = new T.Vector3(0, 1, 0);
    for (k = 0; k < MN; k++) {
      var L = 2600 + rnd() * 2600, th2 = 90 + rnd() * 110, D = 700 + rnd() * 800, fp = L / 2;
      var out = 8000 + fp + rnd() * 7000, e = edgePt(out), yaw = rnd() * 2 * PI;
      var yOk = SKY_FLOOR + th2 / 2 + rnd() * (6500 - th2 / 2);
      if (!clearOf(e[0], e[1], fp)) { ms.set(0, 0, 0); mp.set(0, 0, 0); mq.identity(); mm.compose(mp, mq, ms); mist.setMatrixAt(k, mm); continue; }
      mp.set(e[0], yOk, e[1]); mq.setFromAxisAngle(up, yaw); ms.set(L / 2, th2 / 2, D / 2);
      mm.compose(mp, mq, ms); mist.setMatrixAt(k, mm);
    }
    mist.instanceMatrix.needsUpdate = true; mist.computeBoundingSphere();
    mist.frustumCulled = false; mist.castShadow = false; mist.receiveShadow = false;
    group.add(mist);

    /* ----- BATS: six flocks of 35, each circling a fixed centre in the vertex shader ----- */
    var NB = BAT_FLOCKS * BAT_PER, bpos = new Float32Array(NB * 3), bctr = new Float32Array(NB * 3), borb = new Float32Array(NB * 4), nb = 0;
    for (k = 0; k < BAT_FLOCKS; k++) {
      var fe = edgePt(9000 + rnd() * 5000), fy = SKY_FLOOR + 600 + rnd() * 2900, fj, sgn;
      var flockOk = clearOf(fe[0], fe[1], 900);
      for (fj = 0; fj < BAT_PER; fj++) {
        sgn = rnd() < 0.5 ? -1 : 1;
        if (!flockOk) continue;
        var bi = nb++;
        bctr[bi * 3] = fe[0]; bctr[bi * 3 + 1] = fy; bctr[bi * 3 + 2] = fe[1];
        borb[bi * 4] = 300 + rnd() * 600;
        borb[bi * 4 + 1] = (0.15 + rnd() * 0.25) * sgn;
        borb[bi * 4 + 2] = rnd() * 2 * PI;
        borb[bi * 4 + 3] = 60 + rnd() * 140;
      }
    }
    var bGeo = keep(new T.BufferGeometry());
    bGeo.setAttribute('position', new T.BufferAttribute(bpos, 3));
    bGeo.setAttribute('ctr', new T.BufferAttribute(bctr, 3));
    bGeo.setAttribute('orb', new T.BufferAttribute(borb, 4));
    bGeo.setDrawRange(0, nb);
    var bMat = keep(new T.ShaderMaterial({ uniforms: { uT: { value: 0 } }, vertexShader: BAT_VS, fragmentShader: BAT_FS,
      transparent: true, depthWrite: false, fog: false }));
    var bats = new T.Points(bGeo, bMat);
    bats.frustumCulled = false; group.add(bats);

    /* ----- BEAMS: three faint moonbeam shafts far outside the box, merged into one mesh ----- */
    var BN = 3, bvp = new Float32Array(BN * 12), bix = [], bk;
    for (bk = 0; bk < BN; bk++) {
      var be2 = edgePt(12000 + rnd() * 3000), byaw = rnd() * 2 * PI, bw = 300, pxw = Math.cos(byaw) * bw, pzw = -Math.sin(byaw) * bw, o = bk * 12;
      var H = 9000, Y0 = SKY_FLOOR, Y1 = SKY_FLOOR + H;
      bvp[o] = be2[0] - pxw; bvp[o + 1] = Y0; bvp[o + 2] = be2[1] - pzw;
      bvp[o + 3] = be2[0] + pxw; bvp[o + 4] = Y0; bvp[o + 5] = be2[1] + pzw;
      bvp[o + 6] = be2[0] + pxw; bvp[o + 7] = Y1; bvp[o + 8] = be2[1] + pzw;
      bvp[o + 9] = be2[0] - pxw; bvp[o + 10] = Y1; bvp[o + 11] = be2[1] - pzw;
      var vb = bk * 4; bix.push(vb, vb + 1, vb + 2, vb, vb + 2, vb + 3);
    }
    var beamGeo = keep(new T.BufferGeometry());
    beamGeo.setAttribute('position', new T.BufferAttribute(bvp, 3));
    beamGeo.setIndex(bix);
    var beamMat = keep(new T.MeshBasicMaterial({ color: new T.Color(0.05, 0.08, 0.11), transparent: true, opacity: 0.25, side: T.DoubleSide,
      depthWrite: false, fog: false, blending: T.AdditiveBlending }));
    var beams = new T.Mesh(beamGeo, beamMat);
    beams.frustumCulled = false; beams.castShadow = false; beams.receiveShadow = false; group.add(beams);

    ctx.add(group);

    ctx.addAnimated(function (t) {
      if (!alive) return;
      sMat.uniforms.uT.value = t; bMat.uniforms.uT.value = t;
      if (ctx.camera) stars.position.copy(ctx.camera.position);
    });

    return function () {
      alive = false;
      try { if (group.parent) group.parent.remove(group); } catch (e) {}
      made.forEach(function (o) { try { o.dispose(); } catch (e) {} });
    };
  }
})();
