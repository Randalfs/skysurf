/* Moonlit Bayou - detail layer 1: far skyline ring beyond the fog wall, outside the arena treeline's inner edge.
   Wraps the base 'bayou' theme (theme_bayou.js). Set pieces sit on the perimeter of the course bounding box expanded
   by 15500 (jittered +-2000 along the normal), so every centre is 13500..17500 outside the box and every footprint
   (radius <= 900) stays >= 12600 outside it: nothing enters the flight space or sits between the camera and the track.
   Pieces: giant dead cypresses (45%), stilt towns (35%), wrecked galleons (12%), lighthouses (8%), drawn from unit
   primitives with three InstancedMesh buckets (box, 4-sided cone, 6-sided cylinder), plus one Points layer of warm
   lanterns and teal wisps and one mist skirt ribbon. Five draw calls in total. Materials are MeshBasicMaterial and
   ShaderMaterial with fog disabled. Deterministic (seed 0xB1A1). Only the points uniform uT is written per frame.
   Everything is built once and disposed on teardown. */
(function () {
  'use strict';
  var list = window.ThemePack || [], base = null, i;
  for (i = 0; i < list.length; i++) if (list[i].id === 'bayou') base = list[i];
  if (!base) return;
  var orig = base.apply;
  base.apply = function (ctx) {
    var d1 = orig.call(this, ctx), d2 = null;
    try { d2 = build(ctx); } catch (e) { console.error('bayou l1', e); }
    return function () {
      try { if (typeof d1 === 'function') d1(); } catch (e) {}
      try { if (typeof d2 === 'function') d2(); } catch (e) {}
    };
  };

  var PI = Math.PI, OUT = 15500, JIT = 2000, CLEAR = 12900, MAX_PIECES = 70;
  var MIST_OUT = 12800, MAX_LIGHTS = 480, MIN_LIGHTS = 350, SEED = 0xB1A1;
  var TONES = [0x1c3a3a, 0x24484a, 0x2a5252, 0x1f4040], SAIL = 0x3a5c5c, DARK = 0x1f4040, STILT = 0x1c3a3a, DECK = 0x24484a;
  var AMBER = [2.1, 1.15, 0.4], DAMBER = [2.0, 0.8, 0.25], TEAL = [0.35, 1.5, 1.2];

  var LIGHT_VS = [
    'uniform float uT; attribute float ph; attribute vec3 col; attribute float sz; varying float vF; varying vec3 vC;',
    'void main(){ vec4 mv = modelViewMatrix*vec4(position,1.0); gl_Position = projectionMatrix*mv;',
    '  vF = 0.8+0.2*sin(uT*5.0+ph*3.0)*sin(uT*2.1+ph); vC = col;',
    '  gl_PointSize = clamp(sz*52000.0/-mv.z, 2.0, 16.0*sz); }'
  ].join('\n');
  var LIGHT_FS = [
    'varying float vF; varying vec3 vC;',
    'void main(){ float r = length(gl_PointCoord-.5)*2.0; float a = pow(max(1.0-r,0.0),1.8);',
    '  gl_FragColor = vec4(vC*vF*(a+pow(max(1.0-r*2.2,0.0),2.0)*1.5), a); }'
  ].join('\n');
  var MIST_VS = 'attribute float a; varying float vA; void main(){ vA = a; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }';
  var MIST_FS = 'uniform vec3 uCol; varying float vA; void main(){ gl_FragColor = vec4(uCol, vA); }';

  function prng(seed) { var s = seed >>> 0; return function () { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

  function build(ctx) {
    var T = ctx.THREE || window.THREE, path = ctx.path || [], PL = path.length;
    if (!T || PL < 4) return null;
    var minX = 1e30, maxX = -1e30, minZ = 1e30, maxZ = -1e30, minY = 1e30, maxY = -1e30, k;
    for (k = 0; k < PL; k++) {
      var q0 = path[k].p;
      if (q0[0] < minX) minX = q0[0]; if (q0[0] > maxX) maxX = q0[0];
      if (q0[2] < minZ) minZ = q0[2]; if (q0[2] > maxZ) maxZ = q0[2];
      if (q0[1] < minY) minY = q0[1]; if (q0[1] > maxY) maxY = q0[1];
    }
    var R = maxY - minY, base0 = minY - 2700, topCap = maxY + 1500;
    var rnd = prng(SEED), group = new T.Group(), made = [], meshes = [], alive = true, placed = [];
    var boxes = [], cones = [], cyls = [], lights = [];
    var eu = new T.Euler(), qu = new T.Quaternion(), sc = new T.Vector3(), ps = new T.Vector3(), mtx = new T.Matrix4();
    var colCache = {}, mat = null;

    function colOf(h) { if (!colCache[h]) colCache[h] = new T.Color(h); return colCache[h]; }
    function pick(arr) { return arr[Math.floor(rnd() * arr.length)]; }
    /* local piece frame (x, z) to world XZ, same yaw convention as Object3D.rotation.y */
    function W(F, x, z) { return [F.cx + x * F.cs + z * F.sn, F.cz - x * F.sn + z * F.cs]; }
    function pb(F, x, y, z, sx, sy, sz, rx, ry, rz, hex) {
      var w = W(F, x, z); boxes.push({ x: w[0], y: y, z: w[1], sx: sx, sy: sy, sz: sz, rx: rx, ry: F.yaw + ry, rz: rz, c: hex });
    }
    function pc(F, x, y, z, r, h, hex) {
      var w = W(F, x, z); cyls.push({ x: w[0], y: y, z: w[1], sx: r, sy: h, sz: r, rx: 0, ry: F.yaw, rz: 0, c: hex });
    }
    function pk(F, x, y, z, r, h, rx, ry, hex) {
      var w = W(F, x, z); cones.push({ x: w[0], y: y, z: w[1], sx: r, sy: h, sz: r, rx: rx, ry: F.yaw + ry, rz: 0, c: hex });
    }
    function lightAt(x, y, z, c, s) { if (lights.length < MAX_LIGHTS) lights.push({ x: x, y: y, z: z, c: c, s: s, ph: rnd() * 40 }); }
    function lt(F, x, y, z, c, s) { var w = W(F, x, z); lightAt(w[0], y, w[1], c, s); }

    /* stilt town: 4-7 shacks staggered in the top 2200 units, stilts down to base0, two plank walkways */
    function stiltTown(F, top) {
      var n = 4 + Math.floor(rnd() * 4), hex = pick(TONES), span = 620 / (n - 1), shacks = [], s = [-1, 1], k, a, b, q;
      for (k = 0; k < n; k++) {
        var x = (k - (n - 1) / 2) * span, z = ((k & 1) ? 120 : -120) + (rnd() - 0.5) * 60;
        var w = 300 + rnd() * 220, d = 260 + rnd() * 140, h = 260 + rnd() * 160, yb = top - 2000 + rnd() * 900, rh = 0.35 * Math.max(w, d);
        shacks.push({ x: x, z: z, yb: yb });
        pb(F, x, yb + h / 2, z, w, h, d, 0, 0, 0, hex);
        pk(F, x, yb + h + rh / 2, z, 0.75 * Math.max(w, d), rh, 0, PI / 4, DARK);
        for (a = 0; a < 2; a++) for (b = 0; b < 2; b++) pb(F, x + s[a] * (w / 2 - 40), (base0 + yb) / 2, z + s[b] * (d / 2 - 40), 40, yb - base0, 40, 0, 0, 0, STILT);
        var nl = 2 + Math.floor(rnd() * 4);
        for (q = 0; q < nl; q++) lt(F, x + (rnd() - 0.5) * w * 0.8, yb + h * (0.2 + 0.6 * rnd()), z + (rnd() < 0.5 ? -1 : 1) * (d / 2 + 6), rnd() < 0.5 ? AMBER : DAMBER, 1.0 + rnd() * 0.6);
      }
      var joins = [0, n - 2];
      for (k = 0; k < joins.length; k++) {
        a = shacks[joins[k]]; b = shacks[joins[k] + 1];
        pb(F, (a.x + b.x) / 2, Math.min(a.yb, b.yb) + 60, (a.z + b.z) / 2, Math.abs(b.x - a.x) + 30, 26, 60, 0, 0, 0, DECK);
      }
    }

    /* giant dead cypress: flared trunk to the top, 3-5 crooked branches in the top third, hanging moss and a few wisps */
    function cypress(F, top) {
      var H = top - base0, hex = pick(TONES), nb = 3 + Math.floor(rnd() * 3), br = [], k, a, L, y, dx, dz;
      pc(F, 0, (base0 + top) / 2, 0, 260, H, hex);
      for (k = 0; k < nb; k++) {
        a = rnd() * 2 * PI; L = 450 + rnd() * 110; y = top - 150 - rnd() * (H / 3 - 150); dx = Math.cos(a); dz = Math.sin(a);
        pb(F, dx * (120 + L / 2), y, dz * (120 + L / 2), L, 60, 50, 0, -a, 0.15 * (rnd() - 0.5), hex);
        br.push({ dx: dx, dz: dz, L: L, y: y });
      }
      var moss = 4 + Math.floor(rnd() * 5), m, bb, rr, len, cy, mx, mz;
      for (m = 0; m < moss; m++) {
        bb = br[m % nb]; rr = 120 + bb.L * (0.75 + rnd() * 0.2); len = 300 + rnd() * 400;
        mx = bb.dx * rr; mz = bb.dz * rr; cy = bb.y - 30 - len / 2;
        pk(F, mx, cy, mz, 40 + rnd() * 25, len, PI, 0, pick([DARK, STILT]));
        if (rnd() < 0.6) lt(F, mx, cy - len * 0.4, mz, TEAL, 1.2 + rnd() * 0.8);
      }
    }

    /* wrecked galleon: rolled hull on a mound, three masts with yards and tattered sails, one stern lantern */
    function galleon(F, top) {
      var mhMax = 1600 + rnd() * 600, hullY = top - 250 - mhMax, deck = hullY + 210, mxs = [-480, 0, 470], k, mh, yard, sh, moundH;
      pb(F, 0, hullY, 0, 1500, 420, 380, 0.2, 0, 0, DECK);
      moundH = hullY - 150 - base0;
      if (moundH > 60) pb(F, 0, base0 + moundH / 2, 0, 1100, moundH, 600, 0, 0, 0, STILT);
      for (k = 0; k < 3; k++) {
        mh = k === 1 ? mhMax : mhMax * (0.86 + rnd() * 0.1); yard = deck + mh * 0.8;
        pc(F, mxs[k], deck + mh / 2, 0, 22, mh, DECK);
        pb(F, mxs[k], yard, 0, 520, 40, 40, 0, 0, 0, DECK);
        if (rnd() < 0.8) {
          sh = 380 + rnd() * 140;
          pb(F, mxs[k] + (rnd() - 0.5) * 40, yard - 20 - sh / 2, 0, 460 + rnd() * 80, sh, 12, 0, 0, (rnd() - 0.5) * 0.1, SAIL);
        }
      }
      lt(F, -720, hullY + 60, 0, DAMBER, 1.6);
    }

    /* lighthouse: six-sided tower to the top, lantern room, pyramid cap and one bright beacon */
    function lighthouse(F, top) {
      var tt = top - 520;
      pc(F, 0, (base0 + tt) / 2, 0, 300, tt - base0, TONES[2]);
      pb(F, 0, tt + 150, 0, 300, 300, 300, 0, 0, 0, DECK);
      pk(F, 0, tt + 410, 0, 230, 220, 0, PI / 4, DARK);
      lt(F, 0, tt + 150, 0, AMBER, 3.5);
    }

    /* ring placement: walk the expanded rectangle's perimeter, pieces spaced 2600..3400 (wider if needed to fit 70) */
    var x0 = minX - OUT, x1 = maxX + OUT, z0 = minZ - OUT, z1 = maxZ + OUT;
    var E = [[x0, z0, x1, z0, 0, -1], [x1, z0, x1, z1, 1, 0], [x1, z1, x0, z1, 0, 1], [x0, z1, x0, z0, -1, 0]];
    var lens = [], total = 0, e;
    for (e = 0; e < 4; e++) { var ln = Math.sqrt((E[e][2] - E[e][0]) * (E[e][2] - E[e][0]) + (E[e][3] - E[e][1]) * (E[e][3] - E[e][1])); lens.push(ln); total += ln; }
    function along(sa) {
      var ei = 0; while (ei < 3 && sa > lens[ei]) { sa -= lens[ei]; ei++; }
      var u = Math.max(0, Math.min(1, sa / lens[ei]));
      return { x: E[ei][0] + (E[ei][2] - E[ei][0]) * u, z: E[ei][1] + (E[ei][3] - E[ei][1]) * u, nx: E[ei][4], nz: E[ei][5] };
    }
    var s = rnd() * 2600;
    while (s < total && placed.length < MAX_PIECES) {
      var pt = along(s), j = (rnd() * 2 - 1) * JIT, cx = pt.x + pt.nx * j, cz = pt.z + pt.nz * j, yaw = rnd() * 2 * PI, kind = rnd();
      s += Math.max(2600 + rnd() * 800, total / MAX_PIECES);
      var clear = true, qi, dx, dz;
      for (qi = 0; qi < PL; qi++) {
        dx = cx - path[qi].p[0]; dz = cz - path[qi].p[2];
        if (dx * dx + dz * dz < CLEAR * CLEAR) { clear = false; break; }
      }
      if (!clear) continue;
      var top = Math.min(base0 + 0.9 * R + 2600 + rnd() * 1600, topCap);
      var F = { cx: cx, cz: cz, yaw: yaw, cs: Math.cos(yaw), sn: Math.sin(yaw) };
      if (kind < 0.45) cypress(F, top);
      else if (kind < 0.80) stiltTown(F, top);
      else if (kind < 0.92) galleon(F, top);
      else lighthouse(F, top);
      placed.push({ cx: cx, cz: cz, top: top });
    }

    /* top up the wisps so the points layer reads as a lit swamp */
    while (lights.length < MIN_LIGHTS && placed.length) {
      var p = placed[Math.floor(rnd() * placed.length)];
      lightAt(p.cx + (rnd() - 0.5) * 400, base0 + (p.top - base0) * (0.6 + 0.4 * rnd()), p.cz + (rnd() - 0.5) * 400, TEAL, 1.0 + rnd() * 1.5);
    }

    /* instanced buckets: one material shared, exact counts, instance colour from setColorAt */
    mat = new T.MeshBasicMaterial({ fog: false }); made.push(mat);
    var gB = new T.BoxGeometry(1, 1, 1), gK = new T.ConeGeometry(1, 1, 4), gC = new T.CylinderGeometry(0.4, 1, 1, 6);
    made.push(gB, gK, gC);
    function fill(geo, arr) {
      if (!arr.length) return;
      var im = new T.InstancedMesh(geo, mat, arr.length), n, o;
      for (n = 0; n < arr.length; n++) {
        o = arr[n];
        eu.set(o.rx, o.ry, o.rz, 'YXZ'); qu.setFromEuler(eu);
        sc.set(o.sx, o.sy, o.sz); ps.set(o.x, o.y, o.z);
        mtx.compose(ps, qu, sc); im.setMatrixAt(n, mtx); im.setColorAt(n, colOf(o.c));
      }
      im.instanceMatrix.needsUpdate = true;
      if (im.instanceColor) im.instanceColor.needsUpdate = true;
      im.castShadow = false; im.receiveShadow = false; im.frustumCulled = false;
      group.add(im); meshes.push(im);
    }
    fill(gB, boxes); fill(gK, cones); fill(gC, cyls);

    /* lantern and wisp points, additive, one draw call */
    var N = lights.length, pm = null;
    if (N) {
      var pos = new Float32Array(N * 3), ph = new Float32Array(N), col = new Float32Array(N * 3), sz = new Float32Array(N), q2, L2;
      for (q2 = 0; q2 < N; q2++) {
        L2 = lights[q2];
        pos[q2 * 3] = L2.x; pos[q2 * 3 + 1] = L2.y; pos[q2 * 3 + 2] = L2.z;
        ph[q2] = L2.ph; col[q2 * 3] = L2.c[0]; col[q2 * 3 + 1] = L2.c[1]; col[q2 * 3 + 2] = L2.c[2]; sz[q2] = L2.s;
      }
      var pg = new T.BufferGeometry();
      pg.setAttribute('position', new T.BufferAttribute(pos, 3));
      pg.setAttribute('ph', new T.BufferAttribute(ph, 1));
      pg.setAttribute('col', new T.BufferAttribute(col, 3));
      pg.setAttribute('sz', new T.BufferAttribute(sz, 1));
      pm = new T.ShaderMaterial({ uniforms: { uT: { value: 0 } }, vertexShader: LIGHT_VS, fragmentShader: LIGHT_FS,
        transparent: true, depthWrite: false, blending: T.AdditiveBlending, fog: false });
      var pts = new T.Points(pg, pm); pts.frustumCulled = false;
      group.add(pts); made.push(pg, pm); meshes.push(pts);
    }

    /* mist skirt: one vertical ribbon on the rectangle expanded by 12800, alpha 0.55 at the bottom and 0 at the top */
    var mx0 = minX - MIST_OUT, mx1 = maxX + MIST_OUT, mz0 = minZ - MIST_OUT, mz1 = maxZ + MIST_OUT;
    var ME = [[mx0, mz0, mx1, mz0], [mx1, mz0, mx1, mz1], [mx1, mz1, mx0, mz1], [mx0, mz1, mx0, mz0]], samp = [], ee, tt2;
    for (ee = 0; ee < 4; ee++) {
      var A = ME[ee], lnm = Math.sqrt((A[2] - A[0]) * (A[2] - A[0]) + (A[3] - A[1]) * (A[3] - A[1])), st = Math.max(1, Math.ceil(lnm / 700));
      for (tt2 = 0; tt2 < st; tt2++) { var uu = tt2 / st; samp.push([A[0] + (A[2] - A[0]) * uu, A[1] + (A[3] - A[1]) * uu]); }
    }
    var NM = samp.length, mp = new Float32Array(NM * 6), ma = new Float32Array(NM * 2), ids = new Uint32Array(NM * 6), topM = base0 + 0.9 * R + 2200, mi;
    for (mi = 0; mi < NM; mi++) {
      var sxm = samp[mi][0], szm = samp[mi][1], mj = (mi + 1) % NM, bi = mi * 2, ti = mi * 2 + 1, bj = mj * 2, tj = mj * 2 + 1;
      mp[mi * 6] = sxm; mp[mi * 6 + 1] = base0; mp[mi * 6 + 2] = szm;
      mp[mi * 6 + 3] = sxm; mp[mi * 6 + 4] = topM; mp[mi * 6 + 5] = szm;
      ma[bi] = 0.55; ma[ti] = 0;
      ids[mi * 6] = bi; ids[mi * 6 + 1] = ti; ids[mi * 6 + 2] = bj;
      ids[mi * 6 + 3] = ti; ids[mi * 6 + 4] = tj; ids[mi * 6 + 5] = bj;
    }
    var mg = new T.BufferGeometry();
    mg.setAttribute('position', new T.BufferAttribute(mp, 3));
    mg.setAttribute('a', new T.BufferAttribute(ma, 1));
    mg.setIndex(new T.BufferAttribute(ids, 1));
    var mm = new T.ShaderMaterial({ uniforms: { uCol: { value: new T.Vector3(0.07, 0.15, 0.17) } }, vertexShader: MIST_VS, fragmentShader: MIST_FS,
      transparent: true, depthWrite: false, side: T.DoubleSide, fog: false });
    var mist = new T.Mesh(mg, mm); mist.frustumCulled = false;
    group.add(mist); made.push(mg, mm); meshes.push(mist);

    /* per-frame work is only the points uniform */
    if (pm && ctx.addAnimated) ctx.addAnimated(function (t) { if (alive) pm.uniforms.uT.value = t; });

    ctx.add(group);
    return function () {
      alive = false;
      try { if (group.parent) group.parent.remove(group); } catch (err) {}
      var a;
      for (a = 0; a < meshes.length; a++) { try { if (typeof meshes[a].dispose === 'function') meshes[a].dispose(); } catch (err) {} }
      for (a = 0; a < made.length; a++) { try { made[a].dispose(); } catch (err) {} }
      meshes.length = 0; made.length = 0; boxes.length = 0; cones.length = 0; cyls.length = 0; lights.length = 0;
    };
  }
})();
