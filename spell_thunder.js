(function () {
'use strict';
(window.SpellPack = window.SpellPack || []).push({
id: 'thunder',
name: 'Thunder God',
create: function (env) {
  var THREE = env.THREE, scene = env.scene, camera = env.camera, rnd = env.rnd;
  var PI2 = Math.PI * 2;
  var T_PRE = 0.5, T_END = 2.4;

  // ---------- textures ----------
  function mkCanvas(n) { var c = document.createElement('canvas'); c.width = n; c.height = n; return c; }
  function tex(c) { var t = new THREE.CanvasTexture(c); return t; }
  var texGlow, texMarker, texRing, texScorch;
  (function () {
    var c = mkCanvas(128), g = c.getContext('2d'), gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.25, 'rgba(255,255,255,0.45)');
    gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 128, 128); texGlow = tex(c);

    c = mkCanvas(256); g = c.getContext('2d'); g.strokeStyle = '#fff'; g.lineCap = 'round';
    g.lineWidth = 5; g.beginPath(); g.arc(128, 128, 96, 0, PI2); g.stroke();
    g.lineWidth = 2; g.beginPath(); g.arc(128, 128, 70, 0, PI2); g.stroke();
    g.lineWidth = 9;
    for (var i = 0; i < 4; i++) {
      var sx = (i & 1) ? 1 : -1, sy = (i & 2) ? 1 : -1, cx = 128 + sx * 118, cy = 128 + sy * 118;
      g.beginPath(); g.moveTo(cx - sx * 38, cy); g.lineTo(cx, cy); g.lineTo(cx, cy - sy * 38); g.stroke();
    }
    g.lineWidth = 3; g.beginPath();
    g.moveTo(128, 8); g.lineTo(128, 40); g.moveTo(128, 216); g.lineTo(128, 248);
    g.moveTo(8, 128); g.lineTo(40, 128); g.moveTo(216, 128); g.lineTo(248, 128); g.stroke();
    texMarker = tex(c);

    c = mkCanvas(256); g = c.getContext('2d'); gr = g.createRadialGradient(128, 128, 90, 128, 128, 128);
    gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(0.7, 'rgba(255,255,255,1)');
    gr.addColorStop(0.85, 'rgba(255,255,255,0.3)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 256, 256); texRing = tex(c);

    c = mkCanvas(256); g = c.getContext('2d'); gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    gr.addColorStop(0, 'rgba(4,3,2,0.95)'); gr.addColorStop(0.55, 'rgba(12,9,6,0.8)');
    gr.addColorStop(0.8, 'rgba(40,28,12,0.4)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 256, 256); texScorch = tex(c);
  })();

  // ---------- ribbon (camera-facing quads in preallocated buffers) ----------
  var ribbonMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: 'attribute vec3 color; varying vec3 vC; varying vec2 vU; void main(){vC=color;vU=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
    fragmentShader: 'varying vec3 vC; varying vec2 vU; void main(){float e=1.0-abs(vU.x*2.0-1.0);float m=max(vC.r,max(vC.g,vC.b));vec3 c=mix(vC,vec3(m),pow(e,3.0));gl_FragColor=vec4(c*(e*e*0.7+pow(e,6.0)*1.6),1.0);}'
  });
  function Ribbon(cap) {
    this.cap = cap; this.n = 0;
    this.pos = new Float32Array(cap * 12); this.col = new Float32Array(cap * 12);
    var uv = new Float32Array(cap * 8), idx = new Uint16Array(cap * 6), i, v;
    for (i = 0; i < cap; i++) {
      v = i * 8; uv[v] = 0; uv[v + 1] = 0; uv[v + 2] = 1; uv[v + 3] = 0; uv[v + 4] = 0; uv[v + 5] = 1; uv[v + 6] = 1; uv[v + 7] = 1;
      v = i * 4; idx.set([v, v + 1, v + 2, v + 1, v + 3, v + 2], i * 6);
    }
    this.geo = new THREE.BufferGeometry();
    this.aPos = new THREE.BufferAttribute(this.pos, 3); this.aCol = new THREE.BufferAttribute(this.col, 3);
    this.aPos.setUsage(THREE.DynamicDrawUsage); this.aCol.setUsage(THREE.DynamicDrawUsage);
    this.geo.setAttribute('position', this.aPos); this.geo.setAttribute('color', this.aCol);
    this.geo.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); this.geo.setIndex(new THREE.BufferAttribute(idx, 1));
    this.geo.setDrawRange(0, 0);
    this.mesh = new THREE.Mesh(this.geo, ribbonMat); this.mesh.frustumCulled = false; this.mesh.visible = false;
  }
  Ribbon.prototype.reset = function () { this.n = 0; };
  Ribbon.prototype.seg = function (ax, ay, az, bx, by, bz, w0, w1, r, g, b, ex, ey, ez) {
    if (this.n >= this.cap) return;
    var sx = bx - ax, sy = by - ay, sz = bz - az;
    var mx = (ax + bx) * 0.5 - ex, my = (ay + by) * 0.5 - ey, mz = (az + bz) * 0.5 - ez;
    var cx = sy * mz - sz * my, cy = sz * mx - sx * mz, cz = sx * my - sy * mx;
    var l = Math.sqrt(cx * cx + cy * cy + cz * cz); if (l < 1e-9) return; l = 1 / l; cx *= l; cy *= l; cz *= l;
    var p = this.pos, c = this.col, o = this.n * 12;
    p[o] = ax - cx * w0; p[o + 1] = ay - cy * w0; p[o + 2] = az - cz * w0;
    p[o + 3] = ax + cx * w0; p[o + 4] = ay + cy * w0; p[o + 5] = az + cz * w0;
    p[o + 6] = bx - cx * w1; p[o + 7] = by - cy * w1; p[o + 8] = bz - cz * w1;
    p[o + 9] = bx + cx * w1; p[o + 10] = by + cy * w1; p[o + 11] = bz + cz * w1;
    for (var k = 0; k < 4; k++) { c[o + k * 3] = r; c[o + k * 3 + 1] = g; c[o + k * 3 + 2] = b; }
    this.n++;
  };
  Ribbon.prototype.commit = function () {
    this.aPos.needsUpdate = true; this.aCol.needsUpdate = true;
    this.geo.setDrawRange(0, this.n * 6); this.mesh.visible = this.n > 0;
  };

  var C0 = [3.0, 4.2, 7.0], C1 = [0.7, 2.4, 4.6], C2 = [2.6, 1.0, 4.6];
  var curBri = 1, ex = 0, ey = 0, ez = 0;
  var S = [new Float32Array(200), new Float32Array(200), new Float32Array(200)];
  function bolt(R, ax, ay, az, bx, by, bz, w, segs, jit, fork, depth) {
    var dx = bx - ax, dy = by - ay, dz = bz - az, len = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (len < 1e-5) return;
    dx /= len; dy /= len; dz /= len;
    var ux = 0, uy = 1, uz = 0; if (Math.abs(dy) > 0.9) { ux = 1; uy = 0; }
    var px = dy * uz - dz * uy, py = dz * ux - dx * uz, pz = dx * uy - dy * ux;
    var pl = Math.sqrt(px * px + py * py + pz * pz) || 1; px /= pl; py /= pl; pz /= pl;
    var qx = dy * pz - dz * py, qy = dz * px - dx * pz, qz = dx * py - dy * px;
    var pts = S[depth], i, s, taper, th, off, cc, sn, al;
    pts[0] = ax; pts[1] = ay; pts[2] = az;
    for (i = 1; i < segs; i++) {
      s = i / segs; taper = Math.min(1, s * 5); if (depth === 0) taper = Math.min(taper, (1 - s) * 5);
      th = rnd() * PI2; off = jit * taper * (0.25 + rnd() * 0.75); cc = Math.cos(th) * off; sn = Math.sin(th) * off;
      al = len * (s + (rnd() - 0.5) * 0.4 / segs);
      pts[i * 3] = ax + dx * al + px * cc + qx * sn;
      pts[i * 3 + 1] = ay + dy * al + py * cc + qy * sn;
      pts[i * 3 + 2] = az + dz * al + pz * cc + qz * sn;
    }
    pts[segs * 3] = bx; pts[segs * 3 + 1] = by; pts[segs * 3 + 2] = bz;
    var col = depth === 0 ? C0 : depth === 1 ? C1 : C2, r = col[0] * curBri, g = col[1] * curBri, b = col[2] * curBri;
    for (i = 0; i < segs; i++) {
      var w0 = depth ? w * (1 - 0.6 * i / segs) : w, w1 = depth ? w * (1 - 0.6 * (i + 1) / segs) : w;
      R.seg(pts[i * 3], pts[i * 3 + 1], pts[i * 3 + 2], pts[i * 3 + 3], pts[i * 3 + 4], pts[i * 3 + 5], w0, w1, r, g, b, ex, ey, ez);
      if (depth < 2 && fork > 0 && i > 0 && rnd() < fork) {
        var bl = len * (0.12 + rnd() * 0.2);
        var fx = dx * 0.5 + (rnd() - 0.5) * 1.6, fy = dy * 0.5 + (rnd() - 0.5) * 1.6 - (depth === 0 ? 0.2 : 0), fz = dz * 0.5 + (rnd() - 0.5) * 1.6;
        var fl = Math.sqrt(fx * fx + fy * fy + fz * fz) || 1; bl /= fl;
        bolt(R, pts[i * 3], pts[i * 3 + 1], pts[i * 3 + 2], pts[i * 3] + fx * bl, pts[i * 3 + 1] + fy * bl, pts[i * 3 + 2] + fz * bl,
          w * 0.55, Math.max(3, segs >> 1), jit * 0.55, fork * 0.6, depth + 1);
      }
    }
  }

  // ---------- world objects ----------
  var root = new THREE.Group(); root.visible = false; scene.add(root);
  var R = new Ribbon(1400); root.add(R.mesh);

  var coneGeo = new THREE.CylinderGeometry(1, 2.2, 1, 16, 1, true);
  function coneMat() {
    return new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      uniforms: { uI: { value: 0 }, uC: { value: new THREE.Color(0.35, 0.6, 1.0) } },
      vertexShader: 'varying vec3 vN; varying vec3 vV; varying float vY; void main(){vN=normalize(normalMatrix*normal);vec4 mv=modelViewMatrix*vec4(position,1.0);vV=normalize(-mv.xyz);vY=uv.y;gl_Position=projectionMatrix*mv;}',
      fragmentShader: 'uniform float uI; uniform vec3 uC; varying vec3 vN; varying vec3 vV; varying float vY; void main(){float a=pow(abs(dot(normalize(vN),normalize(vV))),1.5)*(0.3+0.7*(1.0-vY));gl_FragColor=vec4(uC*a*uI,1.0);}'
    });
  }
  var coneIn = new THREE.Mesh(coneGeo, coneMat()), coneOut = new THREE.Mesh(coneGeo, coneMat());
  coneOut.material.uniforms.uC.value.setRGB(0.15, 0.25, 0.8);
  coneIn.frustumCulled = coneOut.frustumCulled = false; coneIn.visible = coneOut.visible = false;
  root.add(coneIn); root.add(coneOut);

  var planeGeo = new THREE.PlaneGeometry(2, 2);
  function plane(map, additive, color) {
    var m = new THREE.Mesh(planeGeo, new THREE.MeshBasicMaterial({
      map: map, transparent: true, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2
    }));
    m.material.color.setRGB(color[0], color[1], color[2]); m.visible = false; m.frustumCulled = false; root.add(m); return m;
  }
  var marker = plane(texMarker, true, [2.2, 3.4, 6]);
  var scorch = plane(texScorch, false, [1, 1, 1]);
  var hotGlow = plane(texGlow, true, [3.2, 1.6, 0.3]);
  var shock = plane(texRing, true, [3, 4, 7]);

  var NS = 28;
  var shardGeo = new THREE.BoxGeometry(1, 0.15, 0.7);
  var shardMat = new THREE.MeshStandardMaterial({ color: 0x9aa3b0, metalness: 1, roughness: 0.2 });
  var shards = new THREE.InstancedMesh(shardGeo, shardMat, NS);
  shards.instanceMatrix.setUsage(THREE.DynamicDrawUsage); shards.frustumCulled = false; shards.visible = false; root.add(shards);
  var sPos = new Float32Array(NS * 3), sVel = new Float32Array(NS * 3), sAx = new Float32Array(NS * 3),
      sSpin = new Float32Array(NS), sAng = new Float32Array(NS), sSize = new Float32Array(NS), sLife = new Float32Array(NS);
  var dummy = new THREE.Object3D();

  // ---------- held orb ----------
  var held = new THREE.Group();
  var hDark = new THREE.MeshBasicMaterial({ color: 0x14171c });
  var hSteel = new THREE.MeshBasicMaterial({ color: 0x5a6270 });
  var hGlowMat = new THREE.MeshBasicMaterial({ color: 0xffffff }); hGlowMat.color.setRGB(2, 3.2, 6);
  var hCoreGeo = new THREE.SphereGeometry(0.03, 12, 10), hRingGeo = new THREE.TorusGeometry(0.058, 0.005, 6, 28);
  var hPlateGeo = new THREE.BoxGeometry(0.05, 0.012, 0.075), hStripGeo = new THREE.BoxGeometry(0.004, 0.003, 0.06);
  held.add(new THREE.Mesh(hCoreGeo, hDark));
  var hRings = [];
  for (var ri = 0; ri < 3; ri++) { var rm = new THREE.Mesh(hRingGeo, hSteel); rm.rotation.set(ri * 1.05, ri * 0.7, 0); held.add(rm); hRings.push(rm); }
  var hPlate = new THREE.Mesh(hPlateGeo, hDark); hPlate.position.set(0, -0.075, 0); held.add(hPlate);
  var hs1 = new THREE.Mesh(hStripGeo, hGlowMat), hs2 = new THREE.Mesh(hStripGeo, hGlowMat);
  hs1.position.set(-0.014, -0.067, 0); hs2.position.set(0.014, -0.067, 0); held.add(hs1); held.add(hs2);
  var hSpriteMat = new THREE.SpriteMaterial({ map: texGlow, color: 0xffffff, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  hSpriteMat.color.setRGB(1.2, 2.2, 4);
  var hSprite = new THREE.Sprite(hSpriteMat); hSprite.scale.set(0.26, 0.26, 1); held.add(hSprite);
  var RH = new Ribbon(64); held.add(RH.mesh);
  var hAccum = 0, hBoost = 0;
  function buildHeld() {
    RH.reset(); curBri = 1 + hBoost; ex = 0; ey = 0.05; ez = 2;
    var n = 3 + ((rnd() * 3) | 0);
    for (var i = 0; i < n; i++) {
      var th = rnd() * PI2, ph = Math.acos(rnd() * 2 - 1), rr = 0.075 + rnd() * 0.03;
      bolt(RH, 0, 0, 0, Math.sin(ph) * Math.cos(th) * rr, Math.cos(ph) * rr, Math.sin(ph) * Math.sin(th) * rr, 0.0022, 4, 0.014, 0, 1);
    }
    RH.commit();
  }

  // ---------- state ----------
  var P = new THREE.Vector3(), N = new THREE.Vector3(0, 1, 0), T1 = new THREE.Vector3(), T2 = new THREE.Vector3();
  var ORG = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1), qN = new THREE.Quaternion(), qS = new THREE.Quaternion();
  var active = false, age = 0, struck = false, lastK = -1, cool = 0;
  var chain = new Float32Array(15), chainN = 0, used = new Uint8Array(64), topJx = 0, topJz = 0;
  var lights = env.lights;

  function orient(m, off) { m.position.copy(P).addScaledVector(N, off); m.quaternion.copy(qN); }
  function groundArc(len, w, segs, r0) {
    var a = rnd() * PI2, c = Math.cos(a), s = Math.sin(a);
    var sx = P.x + (T1.x * c + T2.x * s) * r0 + N.x * 6, sy = P.y + (T1.y * c + T2.y * s) * r0 + N.y * 6, sz = P.z + (T1.z * c + T2.z * s) * r0 + N.z * 6;
    bolt(R, sx, sy, sz, sx + (T1.x * c + T2.x * s) * len, sy + (T1.y * c + T2.y * s) * len, sz + (T1.z * c + T2.z * s) * len, w, segs, 45, 0.18, 1);
  }
  function build(fMain, fGround, impactFrame) {
    R.reset(); ex = camera.position.x; ey = camera.position.y; ez = camera.position.z;
    var ka = age - T_PRE, i;
    if (ka < 0) {
      var r = age / T_PRE; curBri = 0.3 + r * 0.9;
      for (i = 0; i < 3; i++) groundArc(300 + rnd() * 120, 3.5, 7, 60 + rnd() * 200);
      R.commit(); return;
    }
    if (fMain > 0.01) {
      curBri = fMain * (impactFrame ? 2.2 : 1.1);
      var tx = P.x + topJx, ty = P.y + 3400, tz = P.z + topJz;
      var w = (impactFrame ? 40 : 22) * (0.5 + 0.5 * fMain);
      bolt(R, tx, ty, tz, P.x, P.y, P.z, w, 30, 130, 0.22, 0);
      for (i = 0; i < 5; i++) {   // crown ring arcs
        var h = 800 + rnd() * 1500, a0 = rnd() * PI2, span = 0.8 + rnd() * 1.2, rad = 220 + rnd() * 180, k;
        var lx = 0, ly = 0, lz = 0, f = h / 3400;
        var cxr = P.x + topJx * f, czr = P.z + topJz * f;
        for (k = 0; k <= 6; k++) {
          var aa = a0 + span * k / 6, px = cxr + Math.cos(aa) * rad + (rnd() - 0.5) * 50, py = P.y + h + (rnd() - 0.5) * 90, pz = czr + Math.sin(aa) * rad + (rnd() - 0.5) * 50;
          if (k) R.seg(lx, ly, lz, px, py, pz, 5, 5, C1[0] * curBri, C1[1] * curBri, C1[2] * curBri, ex, ey, ez);
          lx = px; ly = py; lz = pz;
        }
      }
    }
    if (fGround > 0.01) {
      curBri = fGround * (impactFrame ? 1.8 : 1);
      for (i = 0; i < 7; i++) groundArc(350 + rnd() * 450, 6, 8, 0);
      for (i = 0; i < chainN - 1; i++) {
        var o = i * 3;
        bolt(R, chain[o], chain[o + 1], chain[o + 2], chain[o + 3], chain[o + 4], chain[o + 5], 7, 10, 70, 0.12, 1);
      }
    }
    R.commit();
  }

  function strike() {
    struck = true;
    env.flash([0.85, 0.92, 1], 0.8, 0.07); env.shake(0.7, 0.45);
    env.distort(P, 600, 0.15, 0.4);
    env.hitTargets(P, 450, 1.2, null);
    var tg = env.targets, tn = Math.min(tg.length, 64), i, k, best = -1, bd = 2200 * 2200, d2, dx, dy, dz;
    for (i = 0; i < 64; i++) used[i] = 0;
    chain[0] = P.x; chain[1] = P.y; chain[2] = P.z; chainN = 1;
    for (i = 0; i < tn; i++) {
      if (!tg[i].alive) continue;
      dx = tg[i].pos.x - P.x; dy = tg[i].pos.y - P.y; dz = tg[i].pos.z - P.z; d2 = dx * dx + dy * dy + dz * dz;
      if (d2 < bd) { bd = d2; best = i; }
    }
    for (k = 0; k < 4 && best >= 0; k++) {
      used[best] = 1; var t = tg[best], o = chainN * 3;
      chain[o] = t.pos.x; chain[o + 1] = t.pos.y; chain[o + 2] = t.pos.z; chainN++;
      env.hitTargets(t.pos, t.radius + 200, 1.5, null);
      var lx = t.pos.x, ly = t.pos.y, lz = t.pos.z; best = -1; bd = 2600 * 2600;
      for (i = 0; i < tn; i++) {
        if (used[i] || !tg[i].alive) continue;
        dx = tg[i].pos.x - lx; dy = tg[i].pos.y - ly; dz = tg[i].pos.z - lz; d2 = dx * dx + dy * dy + dz * dz;
        if (d2 < bd) { bd = d2; best = i; }
      }
    }
    // shards
    for (i = 0; i < NS; i++) {
      var a = rnd() * PI2, sp = 400 + rnd() * 1100, c = Math.cos(a), s = Math.sin(a), up = 500 + rnd() * 900;
      sPos[i * 3] = P.x + N.x * 20; sPos[i * 3 + 1] = P.y + N.y * 20; sPos[i * 3 + 2] = P.z + N.z * 20;
      sVel[i * 3] = (T1.x * c + T2.x * s) * sp + N.x * up; sVel[i * 3 + 1] = (T1.y * c + T2.y * s) * sp + N.y * up; sVel[i * 3 + 2] = (T1.z * c + T2.z * s) * sp + N.z * up;
      var ax = rnd() - 0.5, ay = rnd() - 0.5, az = rnd() - 0.5, al = Math.sqrt(ax * ax + ay * ay + az * az) || 1;
      sAx[i * 3] = ax / al; sAx[i * 3 + 1] = ay / al; sAx[i * 3 + 2] = az / al;
      sSpin[i] = (rnd() - 0.5) * 18; sAng[i] = rnd() * PI2; sSize[i] = 25 + rnd() * 50; sLife[i] = 1.2 + rnd() * 0.6;
    }
    shards.visible = true;
    scorch.visible = hotGlow.visible = shock.visible = true;
    orient(scorch, 3); orient(hotGlow, 4); orient(shock, 5);
  }

  function hideAll() {
    active = false; root.visible = false;
    R.reset(); R.commit(); coneIn.visible = coneOut.visible = false;
    marker.visible = scorch.visible = hotGlow.visible = shock.visible = shards.visible = false;
    lights[0].intensity = 0; lights[1].intensity = 0;
  }

  var spell = {
    held: held,
    cast: function (origin, dir) {
      if (active && age < 0.6) return;
      var h = env.raycast(origin, dir, 5000);
      if (h) { P.copy(h.point); N.copy(h.normal); } else { P.copy(origin).addScaledVector(dir, 3000); N.set(0, 1, 0); }
      if (N.lengthSq() < 1e-6) N.set(0, 1, 0); N.normalize();
      if (Math.abs(N.x) < 0.9) T1.set(1, 0, 0); else T1.set(0, 0, 1);
      T1.crossVectors(N, T1).normalize(); T2.crossVectors(N, T1).normalize();
      qN.setFromUnitVectors(Z, N);
      active = true; age = 0; struck = false; lastK = -1; chainN = 0;
      topJx = (rnd() - 0.5) * 500; topJz = (rnd() - 0.5) * 500;
      root.visible = true; marker.visible = true; orient(marker, 3);
      scorch.visible = hotGlow.visible = shock.visible = shards.visible = false;
      coneIn.visible = coneOut.visible = false; R.reset(); R.commit();
      lights[0].color.setRGB(0.55, 0.75, 1); lights[1].color.setRGB(1, 0.7, 0.25);
      lights[0].distance = 4000; lights[0].decay = 2; lights[1].distance = 3000; lights[1].decay = 2;
      hBoost = 2;
    },
    update: function (dt, t) {
      // held orb animation
      hRings[0].rotation.x += dt * 2.2; hRings[1].rotation.y += dt * 3.1; hRings[2].rotation.z -= dt * 2.6;
      hBoost = Math.max(0, hBoost - dt * 3);
      var pulse = 0.85 + 0.15 * Math.sin(t * 40) + hBoost * 0.3;
      hSprite.scale.setScalar(0.24 * pulse);
      hAccum += dt; if (hAccum > 1 / 24) { hAccum = 0; buildHeld(); }
      if (!active) return;

      age += dt;
      if (age >= T_END) { hideAll(); return; }
      var ka = age - T_PRE, kk = Math.floor(age * 30), i;
      if (ka >= 0 && !struck) strike();
      var fMain = 0, fGround = 0, impact = false, ks = 0;
      if (ka >= 0) {
        ks = Math.floor(ka * 30); impact = ks < 2;
        fMain = ka < 1.0 ? Math.max(0, 1 - ka / 0.95) : 0;
        if (ks > 2 && (ks % 4 === 3 || ks % 7 === 5)) fMain *= 0.12;
        fGround = ka < 1.3 ? Math.max(0, 1 - ka / 1.3) : 0;
        if (ks > 4 && ks % 5 === 2) fGround *= 0.2;
        if (impact) { fMain = 1; fGround = 1; }
      }
      if (kk !== lastK && age < 0.5 + 1.35) { lastK = kk; build(fMain, fGround, impact); }
      else if (ka >= 1.35 && R.n > 0) { R.reset(); R.commit(); }

      // marker + pre-charge
      if (ka < 0) {
        var r = age / T_PRE, sc = 350 * (1 + 0.9 * (1 - r) * (1 - r));
        qS.setFromAxisAngle(Z, (1 - r) * 3.0); marker.quaternion.copy(qN).multiply(qS);
        marker.scale.set(sc, sc, 1);
        marker.material.opacity = (kk & 1) ? 1 : 0.55;
        lights[0].position.copy(P).addScaledVector(N, 500);
        lights[0].intensity = 8e5 * r * r * ((kk & 1) ? 1 : 0.65);
        lights[1].intensity = 0;
      } else {
        marker.visible = false;
        // cones + lights
        var show = fMain > 0.02 && ka < 1.0;
        coneIn.visible = coneOut.visible = show;
        if (show) {
          var u = fMain * (impact ? 4 : 1.2);
          coneIn.material.uniforms.uI.value = u; coneOut.material.uniforms.uI.value = u * 0.6;
          coneIn.position.set(P.x + topJx * 0.5, P.y + 1700, P.z + topJz * 0.5); coneOut.position.copy(coneIn.position);
          coneIn.scale.set(70, 3400, 70); coneOut.scale.set(190, 3400, 190);
        }
        lights[0].position.copy(P).addScaledVector(N, 350);
        lights[0].intensity = impact ? 9e6 : 4e6 * fMain;
        var hot = Math.max(0, 1 - ka / 1.7);
        lights[1].position.copy(P).addScaledVector(N, 60);
        lights[1].intensity = 3e6 * hot * hot;
        // decal / rings
        var grow = 0.6 + 0.4 * Math.min(1, ka * 6), fade = 1 - Math.min(1, Math.max(0, (age - 1.4) / (T_END - 1.4)));
        scorch.scale.set(380 * grow, 380 * grow, 1); scorch.material.opacity = Math.min(1, ka * 8) * fade;
        hotGlow.scale.set(480 * grow, 480 * grow, 1); hotGlow.material.opacity = hot * hot;
        if (ka < 0.5) {
          var q = ka / 0.5, ss = 100 + 900 * Math.sqrt(q);
          shock.visible = true; shock.scale.set(ss, ss, 1); shock.material.opacity = (1 - q) * (1 - q);
        } else shock.visible = false;
        // shards
        for (i = 0; i < NS; i++) {
          var o = i * 3, life = sLife[i] - ka;
          if (life <= 0) { dummy.scale.set(0, 0, 0); dummy.position.set(0, 0, 0); dummy.updateMatrix(); shards.setMatrixAt(i, dummy.matrix); continue; }
          sVel[o + 1] -= 1800 * dt;
          sPos[o] += sVel[o] * dt; sPos[o + 1] += sVel[o + 1] * dt; sPos[o + 2] += sVel[o + 2] * dt;
          if (sPos[o + 1] < P.y + 10 && sVel[o + 1] < 0) { sPos[o + 1] = P.y + 10; sVel[o + 1] *= -0.35; sVel[o] *= 0.7; sVel[o + 2] *= 0.7; }
          sAng[i] += sSpin[i] * dt;
          var s2 = sSize[i] * Math.min(1, life * 3);
          dummy.position.set(sPos[o], sPos[o + 1], sPos[o + 2]);
          dummy.quaternion.setFromAxisAngle(dummy.up.set(sAx[o], sAx[o + 1], sAx[o + 2]), sAng[i]);
          dummy.up.set(0, 1, 0);
          dummy.scale.set(s2, s2, s2); dummy.updateMatrix(); shards.setMatrixAt(i, dummy.matrix);
        }
        shards.instanceMatrix.needsUpdate = true;
      }
    },
    dispose: function () {
      scene.remove(root); hideAll();
      R.geo.dispose(); RH.geo.dispose(); ribbonMat.dispose(); coneGeo.dispose(); coneIn.material.dispose(); coneOut.material.dispose();
      planeGeo.dispose(); [marker, scorch, hotGlow, shock].forEach(function (m) { m.material.dispose(); });
      shardGeo.dispose(); shardMat.dispose(); shards.dispose();
      [hCoreGeo, hRingGeo, hPlateGeo, hStripGeo].forEach(function (g) { g.dispose(); });
      [hDark, hSteel, hGlowMat, hSpriteMat].forEach(function (m) { m.dispose(); });
      [texGlow, texMarker, texRing, texScorch].forEach(function (x) { x.dispose(); });
    }
  };
  return spell;
}
});
})();
