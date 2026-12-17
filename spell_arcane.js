/* ARCANE SINGULARITY - benchmark spell. Classic script, THREE global. */
(function () {
  (window.SpellPack = window.SpellPack || []).push({ id: 'arcane', name: 'Arcane Singularity', create: create });

  function create(env) {
    var THREE = env.THREE, rnd = env.rnd, scene = env.scene;
    var TAU = Math.PI * 2;
    var ADD = THREE.AdditiveBlending;
    function sm(a, b, x) { var t = (x - a) / (b - a); t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); }
    function cl(x, a, b) { return x < a ? a : x > b ? b : x; }

    // ---------- textures (4 canvases) ----------
    function mkCanvas(n) { var c = document.createElement('canvas'); c.width = n; c.height = n; return c; }
    function mkTex(c) { var t = new THREE.CanvasTexture(c); t.needsUpdate = true; return t; }

    var cg = mkCanvas(128), x = cg.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.12, 'rgba(255,255,255,0.7)');
    g.addColorStop(0.4, 'rgba(255,255,255,0.16)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    var glowTex = mkTex(cg);

    var cf = mkCanvas(256); x = cf.getContext('2d');
    for (var i = 0; i < 70; i++) {
      var a = rnd() * TAU, rr = Math.sqrt(rnd()) * 80, px = 128 + Math.cos(a) * rr, py = 128 + Math.sin(a) * rr, br = 30 + rnd() * 55;
      g = x.createRadialGradient(px, py, 0, px, py, br);
      g.addColorStop(0, 'rgba(255,255,255,0.16)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      x.fillStyle = g; x.fillRect(0, 0, 256, 256);
    }
    x.globalCompositeOperation = 'destination-in';
    g = x.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(0.6, 'rgba(0,0,0,0.7)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = g; x.fillRect(0, 0, 256, 256);
    var fogTex = mkTex(cf);

    var cr = mkCanvas(256); x = cr.getContext('2d');
    g = x.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.7, 'rgba(255,255,255,0.0)'); g.addColorStop(0.765, 'rgba(255,255,255,0.35)');
    g.addColorStop(0.78, 'rgba(255,255,255,1)'); g.addColorStop(0.795, 'rgba(255,255,255,0.35)'); g.addColorStop(0.86, 'rgba(255,255,255,0.05)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 256, 256);
    var ringTex = mkTex(cr);

    function runeTex(variant) {
      var c = mkCanvas(512), q = c.getContext('2d'), C = 256;
      q.clearRect(0, 0, 512, 512);
      q.strokeStyle = '#ffffff'; q.shadowColor = '#ffffff'; q.shadowBlur = 6;
      var rOut = variant ? 248 : 250, rIn = variant ? 170 : 190, rm = (rOut + rIn) / 2;
      q.lineWidth = 3;
      q.beginPath(); q.arc(C, C, rOut, 0, TAU); q.stroke();
      q.beginPath(); q.arc(C, C, rIn, 0, TAU); q.stroke();
      q.lineWidth = 1.5; q.beginPath(); q.arc(C, C, rOut - 7, 0, TAU); q.stroke();
      var n = variant ? 22 : 30, k, j, s;
      for (k = 0; k < n * 3; k++) { // ticks
        var ta = k / (n * 3) * TAU, ri = k % 3 ? rOut - 12 : rOut - 22;
        q.beginPath(); q.moveTo(C + Math.cos(ta) * ri, C + Math.sin(ta) * ri);
        q.lineTo(C + Math.cos(ta) * (rOut - 3), C + Math.sin(ta) * (rOut - 3)); q.stroke();
      }
      q.lineWidth = 3;
      for (k = 0; k < n; k++) { // glyphs
        q.save(); q.translate(C, C); q.rotate(k / n * TAU); q.translate(0, -rm + 6);
        s = (rOut - rIn) * 0.26;
        var segs = 2 + Math.floor(rnd() * 3);
        q.beginPath(); q.moveTo((rnd() - 0.5) * 2 * s, (rnd() - 0.5) * 2 * s);
        for (j = 0; j < segs; j++) q.lineTo((rnd() - 0.5) * 2 * s, (rnd() - 0.5) * 2 * s * 1.3);
        q.stroke();
        if (rnd() > 0.5) { q.beginPath(); q.arc((rnd() - 0.5) * s, (rnd() - 0.5) * s, s * 0.3, 0, TAU); q.stroke(); }
        q.restore();
      }
      if (variant) { // inner triangles
        for (k = 0; k < 2; k++) {
          q.beginPath();
          for (j = 0; j < 3; j++) {
            var pa = j / 3 * TAU + k * Math.PI / 3 - Math.PI / 2;
            if (j) q.lineTo(C + Math.cos(pa) * (rIn - 6), C + Math.sin(pa) * (rIn - 6)); else q.moveTo(C + Math.cos(pa) * (rIn - 6), C + Math.sin(pa) * (rIn - 6));
          }
          q.closePath(); q.stroke();
        }
      }
      return mkTex(c);
    }
    var runeA = runeTex(0), runeB = runeTex(1);

    // ---------- shaders ----------
    var horizonMat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uGlow: { value: 1 } },
      vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix*vec4(position,1.0); vN = normalize(normalMatrix*normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix*mv; }',
      fragmentShader: 'uniform float uTime; uniform float uGlow; varying vec3 vN; varying vec3 vV; void main(){ float f = 1.0 - max(dot(normalize(vN), normalize(vV)), 0.0); float rim = pow(f, 7.0); vec3 c = mix(vec3(0.9,0.1,2.4), vec3(0.4,1.7,6.0), smoothstep(0.35,1.0,f)); c += vec3(5.0,4.0,7.0)*pow(f,28.0); c *= rim*uGlow*(1.0+0.25*sin(uTime*3.0+f*6.0)); gl_FragColor = vec4(c,1.0); }'
    });
    var discMat = new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uI: { value: 1 } },
      transparent: true, depthWrite: false, blending: ADD, side: THREE.DoubleSide,
      vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
      fragmentShader: 'uniform float uTime; uniform float uI; varying vec2 vP;' +
        'float h(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }' +
        'float n(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(h(i),h(i+vec2(1.0,0.0)),f.x), mix(h(i+vec2(0.0,1.0)),h(i+vec2(1.0,1.0)),f.x), f.y); }' +
        'void main(){ float r = length(vP); float rn = clamp((r-0.2)/0.8,0.0,1.0); float a = atan(vP.y,vP.x);' +
        ' float sp = a + 4.5*log(r+0.001) - uTime*(0.7/(r+0.15));' +
        ' float s = sin(sp*3.0)*0.5+0.5;' +
        ' vec2 pc = vec2(cos(sp),sin(sp))*3.0 + vec2(r*14.0, uTime*0.3);' +
        ' float nz = n(pc)*0.6 + n(pc*2.3+vec2(0.0,-uTime))*0.4;' +
        ' float streak = mix(0.1, 1.0, clamp(s*nz*2.1,0.0,1.0));' +
        ' float edge = smoothstep(0.0,0.04,rn)*(1.0-smoothstep(0.4,1.0,rn));' +
        ' vec3 col = mix(vec3(0.015,0.0,0.05), vec3(0.8,0.04,1.5), smoothstep(1.0,0.5,rn));' +
        ' col = mix(col, vec3(3.6,0.45,4.6), smoothstep(0.6,0.2,rn));' +
        ' col += vec3(0.0,0.5,3.0)*smoothstep(0.1,0.28,rn)*smoothstep(0.5,0.3,rn)*0.45;' +
        ' col = mix(col, vec3(14.0,11.0,14.0), smoothstep(0.16,0.0,rn));' +
        ' float dop = 0.55 + 2.2*pow(max(cos(a-0.7),0.0),5.0) + 0.5*pow(max(cos(a-0.7),0.0),1.5);' +
        ' gl_FragColor = vec4(col*streak*dop*uI, edge*max(streak,0.2)); }'
    });

    // ---------- helpers ----------
    var mats = [horizonMat, discMat], geos = [], texs = [glowTex, fogTex, runeA, runeB, ringTex];
    function sprite(map, r, gg, b, op, blend) {
      var m = new THREE.SpriteMaterial({ map: map, color: new THREE.Color(r, gg, b), blending: blend || ADD, depthWrite: false, transparent: true, opacity: op });
      mats.push(m); var s = new THREE.Sprite(m); return s;
    }
    function runeRing(map, r, gg, b) {
      var m = new THREE.MeshBasicMaterial({ map: map, color: new THREE.Color(r, gg, b), blending: ADD, depthWrite: false, transparent: true, side: THREE.DoubleSide });
      mats.push(m); var me = new THREE.Mesh(ringGeo, m); me.rotation.x = -Math.PI / 2; return me;
    }
    var ringGeo = new THREE.RingGeometry(0.3, 1, 64, 1); geos.push(ringGeo);
    var discGeo = new THREE.RingGeometry(0.2, 1, 128, 1); geos.push(discGeo);
    var shockGeo = new THREE.RingGeometry(0.86, 1, 96, 1); geos.push(shockGeo);
    var sphGeo = new THREE.SphereGeometry(1, 24, 16); geos.push(sphGeo);

    // ---------- held orb ----------
    var held = new THREE.Group();
    var hCore = sprite(glowTex, 4, 2, 6, 1); hCore.scale.set(0.09, 0.09, 1);
    var hHalo = sprite(glowTex, 0.9, 0.15, 2.0, 0.8); hHalo.scale.set(0.24, 0.24, 1);
    var hRing = runeRing(runeA, 1.4, 0.4, 3.0); hRing.scale.setScalar(0.11);
    var hRing2 = runeRing(runeB, 0.5, 0.9, 3.0); hRing2.scale.setScalar(0.08);
    var hDiscMat = discMat.clone(); hDiscMat.uniforms.uI.value = 0.55; mats.push(hDiscMat);
    var hDisc = new THREE.Mesh(discGeo, hDiscMat); hDisc.rotation.x = -Math.PI / 2; hDisc.scale.setScalar(0.1);
    var hBlack = new THREE.Mesh(sphGeo, horizonMat); hBlack.scale.setScalar(0.02);
    var hTilt = new THREE.Group(); hTilt.rotation.set(0.5, 0, 0.3); hTilt.add(hRing); hTilt.add(hRing2); hTilt.add(hDisc); hTilt.add(hBlack);
    var HN = 16, hpGeo = new THREE.BufferGeometry(), hpPos = new Float32Array(HN * 3), hpCol = new Float32Array(HN * 3);
    hpGeo.setAttribute('position', new THREE.BufferAttribute(hpPos, 3)); hpGeo.setAttribute('color', new THREE.BufferAttribute(hpCol, 3));
    var hpMat = new THREE.PointsMaterial({ size: 0.014, map: glowTex, vertexColors: true, blending: ADD, depthWrite: false, transparent: true });
    mats.push(hpMat); geos.push(hpGeo);
    var hPts = new THREE.Points(hpGeo, hpMat); hPts.frustumCulled = false;
    var hPh = new Float32Array(HN);
    for (i = 0; i < HN; i++) hPh[i] = rnd() * TAU;
    held.add(hHalo); held.add(hCore); held.add(hTilt); held.add(hPts);
    var heldFlare = 0, heldT = 0;

    // ---------- projectile ----------
    var proj = new THREE.Group(); proj.visible = false;
    var pCore = sprite(glowTex, 5, 3, 7, 1), pHalo = sprite(glowTex, 1.0, 0.2, 2.4, 0.9);
    var pSph = new THREE.Mesh(sphGeo, horizonMat); pSph.scale.setScalar(26);
    var pRing = runeRing(runeB, 1.6, 0.5, 3.5); pRing.rotation.set(0, 0, 0); pRing.scale.setScalar(80);
    var pRingG = new THREE.Group(); pRingG.add(pRing);
    proj.add(pHalo); proj.add(pSph); proj.add(pCore); proj.add(pRingG);
    scene.add(proj);
    var TN = 72, TL = 0.7;
    var tGeo = new THREE.BufferGeometry(), tPos = new Float32Array(TN * 3), tCol = new Float32Array(TN * 3);
    var tBase = new Float32Array(TN * 3), tAge = new Float32Array(TN), tPh = new Float32Array(TN), tDead = new Uint8Array(TN);
    tGeo.setAttribute('position', new THREE.BufferAttribute(tPos, 3)); tGeo.setAttribute('color', new THREE.BufferAttribute(tCol, 3));
    var tMat = new THREE.PointsMaterial({ size: 55, map: glowTex, vertexColors: true, blending: ADD, depthWrite: false, transparent: true });
    mats.push(tMat); geos.push(tGeo);
    var trail = new THREE.Points(tGeo, tMat); trail.frustumCulled = false; trail.visible = false; scene.add(trail);
    for (i = 0; i < TN; i++) { tAge[i] = 99; tDead[i] = 1; }
    var tHead = 0, trailLive = false;

    // ---------- singularity ----------
    var sing = new THREE.Group(); sing.visible = false; scene.add(sing);
    var tilt = new THREE.Group(); sing.add(tilt);
    var horizon = new THREE.Mesh(sphGeo, horizonMat); sing.add(horizon);
    var photon = sprite(ringTex, 3.5, 2.2, 6.0, 1.0); sing.add(photon);
    var pHalo2 = sprite(glowTex, 1.0, 0.3, 2.2, 0.6); sing.add(pHalo2);
    var disc = new THREE.Mesh(discGeo, discMat); disc.rotation.x = -Math.PI / 2; tilt.add(disc);
    var rA = runeRing(runeA, 1.6, 0.35, 3.4), rB = runeRing(runeB, 0.5, 0.9, 3.6);
    tilt.add(rA); tilt.add(rB);
    var rCG = new THREE.Group(); rCG.rotation.set(0.9, 0, 0.4); sing.add(rCG);
    var rC = runeRing(runeB, 2.0, 0.4, 2.8); rCG.add(rC);
    var bR1 = runeRing(runeB, 3.0, 1.2, 5.0), bR2 = runeRing(runeA, 1.5, 0.6, 4.0);
    bR1.visible = bR2.visible = false; tilt.add(bR1); tilt.add(bR2);
    var shock = new THREE.Mesh(shockGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 1.8, 6), blending: ADD, depthWrite: false, transparent: true, side: THREE.DoubleSide }));
    mats.push(shock.material); shock.rotation.x = -Math.PI / 2; shock.visible = false; tilt.add(shock);
    var flashS = sprite(glowTex, 5, 3.5, 7, 1); flashS.visible = false; sing.add(flashS);
    var FN = 12, fogS = [], fogP = new Float32Array(FN * 2);
    for (i = 0; i < FN; i++) {
      var dark = i < 8;
      var f = dark ? sprite(fogTex, 0.07 + rnd() * 0.05, 0.0, 0.14 + rnd() * 0.08, 0.6, THREE.NormalBlending)
                   : sprite(fogTex, 0.5 + rnd() * 0.3, 0.06 + rnd() * 0.1, 1.2 + rnd() * 0.6, 0.18);
      f.renderOrder = dark ? -2 : -1; f.material.rotation = rnd() * TAU;
      fogS.push(f); sing.add(f); fogP[i * 2] = rnd() * TAU; fogP[i * 2 + 1] = 0.6 + rnd() * 0.8;
    }
    // spiral inflow streaks
    var SN = 150, sGeo = new THREE.BufferGeometry(), sPos = new Float32Array(SN * 6), sCol = new Float32Array(SN * 6);
    var sQ = new Float32Array(SN), sY = new Float32Array(SN), sArm = new Float32Array(SN), sSp = new Float32Array(SN);
    sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3)); sGeo.setAttribute('color', new THREE.BufferAttribute(sCol, 3));
    for (i = 0; i < SN; i++) { sQ[i] = rnd(); sY[i] = rnd() - 0.5; sArm[i] = rnd() * TAU; sSp[i] = 0.8 + rnd() * 0.6; }
    var sMat = new THREE.LineBasicMaterial({ vertexColors: true, blending: ADD, depthWrite: false, transparent: true });
    mats.push(sMat); geos.push(sGeo);
    var streaks = new THREE.LineSegments(sGeo, sMat); streaks.frustumCulled = false; tilt.add(streaks);
    // inflow arms
    var AN = 520, aGeo = new THREE.BufferGeometry(), aPos = new Float32Array(AN * 3), aCol = new Float32Array(AN * 3);
    var aP = new Float32Array(AN), aY = new Float32Array(AN), aArm = new Float32Array(AN);
    aGeo.setAttribute('position', new THREE.BufferAttribute(aPos, 3)); aGeo.setAttribute('color', new THREE.BufferAttribute(aCol, 3));
    for (i = 0; i < AN; i++) { aP[i] = rnd(); aY[i] = rnd() - 0.5; aArm[i] = (i % 3) / 3 * TAU + (rnd() - 0.5) * 0.35; }
    var aMat = new THREE.PointsMaterial({ size: 34, map: glowTex, vertexColors: true, blending: ADD, depthWrite: false, transparent: true });
    mats.push(aMat); geos.push(aGeo);
    var arms = new THREE.Points(aGeo, aMat); arms.frustumCulled = false; tilt.add(arms);
    // debris
    var DN = 70, dGeo = new THREE.IcosahedronGeometry(1, 0), dp = dGeo.attributes.position, dcol = new Float32Array(dp.count * 3);
    for (i = 0; i < dp.count; i += 3) {
      var cc = 0.35 + rnd() * 0.85;
      for (var k = 0; k < 3; k++) {
        var vi = i + k, s2 = 0.7 + 0.5 * (Math.abs(Math.sin(vi * 12.9898 + (dp.getX(vi) + dp.getY(vi) * 3.1) * 78.233)) % 1);
        dp.setXYZ(vi, dp.getX(vi) * s2, dp.getY(vi) * s2, dp.getZ(vi) * s2);
        dcol[vi * 3] = cc; dcol[vi * 3 + 1] = cc * 0.9; dcol[vi * 3 + 2] = cc * 1.1;
      }
    }
    dGeo.setAttribute('color', new THREE.BufferAttribute(dcol, 3)); geos.push(dGeo);
    var dMat = new THREE.MeshBasicMaterial({ vertexColors: true }); mats.push(dMat);
    var debris = new THREE.InstancedMesh(dGeo, dMat, DN); debris.frustumCulled = false;
    var dummy = new THREE.Object3D(); dummy.rotation.order = 'YXZ'; var dColor = new THREE.Color(1, 1, 1);
    for (i = 0; i < DN; i++) debris.setColorAt(i, dColor);
    tilt.add(debris);
    var dR = new Float32Array(DN), dT = new Float32Array(DN), dY = new Float32Array(DN), dS = new Float32Array(DN), dRot = new Float32Array(DN * 3), dSp = new Float32Array(DN * 3);
    function respawnDebris(j, fresh) {
      dR[j] = fresh ? 160 + rnd() * 700 : 520 + rnd() * 340; dT[j] = rnd() * TAU; dY[j] = rnd() - 0.5; dS[j] = 18 + rnd() * rnd() * 62;
      for (var q = 0; q < 3; q++) { dRot[j * 3 + q] = rnd() * TAU; dSp[j * 3 + q] = (rnd() - 0.5) * 3; }
    }
    for (i = 0; i < DN; i++) respawnDebris(i, true);

    // ---------- state ----------
    var state = 0, ft = 0, flight = 0, travelled = 0, s = 0, pullT = 0, burst = false;
    var D = 4.8, tI = 3.8, tB = 4.05, suckFlash = false, distR = null;
    var center = new THREE.Vector3(), pdir = new THREE.Vector3(), ppos = new THREE.Vector3();
    var bu = new THREE.Vector3(), bv = new THREE.Vector3(), _up = new THREE.Vector3(0, 1, 0), _z = new THREE.Vector3(0, 0, 1);
    var distH = null, distP = null, camDist = 0;
    var L0 = env.lights[0], L1 = env.lights[1];
    L0.color.setRGB(0.6, 0.2, 1.0); L1.color.setRGB(0.8, 0.7, 1.0);
    var DISC_R = 560;

    function spawnTrail(dt) {
      for (var n = 0; n < 3; n++) {
        var j = tHead; tHead = (tHead + 1) % TN;
        var back = n / 3 * Math.max(dt, 0.001) * 4000;
        tBase[j * 3] = ppos.x - pdir.x * back; tBase[j * 3 + 1] = ppos.y - pdir.y * back; tBase[j * 3 + 2] = ppos.z - pdir.z * back;
        tAge[j] = 0; tDead[j] = 0; tPh[j] = rnd() * TAU;
      }
    }
    function updateTrail(dt) {
      var alive = false;
      for (var j = 0; j < TN; j++) {
        if (tDead[j]) continue;
        var a = tAge[j] += dt;
        if (a >= TL) { tDead[j] = 1; tCol[j * 3] = tCol[j * 3 + 1] = tCol[j * 3 + 2] = 0; continue; }
        alive = true;
        var k = a / TL, c = 1 - k, rad = 14 + k * 90, ph = tPh[j] + a * 7, cx = Math.cos(ph) * rad, sx = Math.sin(ph) * rad;
        tPos[j * 3] = tBase[j * 3] + bu.x * cx + bv.x * sx; tPos[j * 3 + 1] = tBase[j * 3 + 1] + bu.y * cx + bv.y * sx; tPos[j * 3 + 2] = tBase[j * 3 + 2] + bu.z * cx + bv.z * sx;
        tCol[j * 3] = c * c * 3 + 0.3 * c; tCol[j * 3 + 1] = c * c * c * 2 + 0.05 * c; tCol[j * 3 + 2] = c * 4.5;
      }
      tGeo.attributes.position.needsUpdate = true; tGeo.attributes.color.needsUpdate = true;
      if (!alive) { trailLive = false; trail.visible = false; }
    }

    function endAll() {
      state = 0; sing.visible = false; bR1.visible = bR2.visible = false; proj.visible = false; L0.intensity = 0; L1.intensity = 0;
      if (distH) { distH.life = 0; distH.strength = 0; distH = null; }
      if (distP) { distP.life = 0; distP.strength = 0; distP = null; }
      if (distR) { distR.life = 0; distR.strength = 0; distR = null; }
    }

    function cast(origin, dir) {
      if (state !== 0 || trailLive) return;
      pdir.copy(dir); ppos.copy(origin).addScaledVector(dir, 40);
      var hit = env.raycast(origin, dir, 3200);
      if (hit) { center.copy(hit.point).addScaledVector(hit.normal, 260); }
      else center.copy(origin).addScaledVector(dir, 3000);
      flight = center.distanceTo(origin); if (flight < 500) { center.copy(origin).addScaledVector(dir, 500); flight = 500; }
      travelled = 40; ft = 0; state = 1; heldFlare = 1;
      bu.crossVectors(dir, _up); if (bu.lengthSq() < 1e-4) bu.set(1, 0, 0); bu.normalize(); bv.crossVectors(dir, bu).normalize();
      pRingG.quaternion.setFromUnitVectors(_z, dir);
      proj.position.copy(ppos); proj.visible = true; trail.visible = true; trailLive = true;
      for (var j = 0; j < TN; j++) { tDead[j] = 1; tAge[j] = 99; tCol[j * 3] = tCol[j * 3 + 1] = tCol[j * 3 + 2] = 0; }
      distP = env.distort(ppos, 160, 0.15, flight / 3000 + 0.5) || null;
    }

    function beginSing() {
      state = 2; s = 0; pullT = 0; burst = false; suckFlash = false; bR1.visible = bR2.visible = false;
      proj.visible = false; sing.position.copy(center); sing.visible = true;
      tilt.rotation.set(0.45, rnd() * TAU, 0.15);
      for (var i2 = 0; i2 < DN; i2++) respawnDebris(i2, true);
      shock.visible = false; flashS.visible = false;
      if (distP) { distP.life = 0; distP.strength = 0; distP = null; }
      distH = env.distort(center, 300, 0.3, D) || null;
      distR = env.distort(center, 300, 0.3, D) || null;
      env.shake(0.15, 0.4);
    }

    function updateHeld(dt, t) {
      heldT += dt; heldFlare = Math.max(0, heldFlare - dt * 3);
      var pulse = 1 + 0.12 * Math.sin(heldT * 5) + heldFlare * 0.8;
      hCore.scale.setScalar(0.085 * pulse); hHalo.scale.setScalar(0.22 * pulse * (1 + 0.1 * Math.sin(heldT * 2.1)));
      hDiscMat.uniforms.uTime.value = heldT * 2.2; hDisc.scale.setScalar(0.1 * pulse); hRing.rotation.z += dt * 1.3; hRing2.rotation.z -= dt * 2.1;
      for (var j = 0; j < HN; j++) {
        var a = hPh[j] + heldT * (1.5 + (j % 4) * 0.5), r = 0.07 + 0.04 * ((j * 7) % 5) / 5 - ((heldT * 0.2 + j * 0.13) % 1) * 0.03;
        hpPos[j * 3] = Math.cos(a) * r; hpPos[j * 3 + 1] = Math.sin(a * 1.3) * r * 0.5; hpPos[j * 3 + 2] = Math.sin(a) * r;
        hpCol[j * 3] = 1.5; hpCol[j * 3 + 1] = 0.4; hpCol[j * 3 + 2] = 3.0;
      }
      hpGeo.attributes.position.needsUpdate = true; hpGeo.attributes.color.needsUpdate = true;
    }

    function update(dt, t) {
      updateHeld(dt, t);
      if (state === 0 && !trailLive) return;
      if (trailLive) updateTrail(dt);
      if (state === 1) {
        ft += dt;
        var speed = 1400 + 4200 * Math.min(1, ft / 0.35);
        travelled += speed * dt; if (travelled > flight) travelled = flight;
        ppos.copy(pdir).multiplyScalar(0).add(proj.position); // keep alloc-free; position set below
        proj.position.addScaledVector(pdir, speed * dt);
        if (travelled >= flight) proj.position.copy(center);
        ppos.copy(proj.position);
        spawnTrail(dt);
        var pu = 1 + 0.2 * Math.sin(ft * 40);
        pCore.scale.setScalar(95 * pu); pHalo.scale.setScalar(300 - 100 * Math.min(1, ft / 0.6));
        pRing.rotation.z += dt * 6; horizonMat.uniforms.uTime.value += dt; horizonMat.uniforms.uGlow.value = 1;
        L0.position.copy(ppos); L0.intensity = 6e5; L0.distance = 3000; L0.decay = 2;
        if (distP) { distP.pos.copy(ppos); distP.life = 0.5; distP.radius = 160; }
        if (travelled >= flight) beginSing();
        return;
      }
      if (state === 2) {
        s += dt;
        var p = Math.min(1, s / tI), c = s > tI ? Math.min(1, (s - tI) / (tB - tI)) : 0;
        var gr = sm(0, 1.2, s), vis = sm(0, 0.6, s) * (s > tB ? Math.max(0, 1 - (s - tB) / (D - tB)) : 1);
        var gs = (0.15 + 0.85 * gr) * (1 + 0.04 * Math.sin(s * 2.3));
        if (s > tI) gs *= 1 - 0.85 * c;
        if (s > tB) gs = 0.3 * (1 - Math.min(1, (s - tB) / 0.25));
        var hs = 100 * (0.5 + 0.5 * gr) * (1 + 0.25 * c);
        if (s > tB) hs *= 1 - Math.min(1, (s - tB) / 0.2);
        hs = Math.max(hs, 0.01); gs = Math.max(gs, 0.001);
        horizonMat.uniforms.uTime.value += dt; horizonMat.uniforms.uGlow.value = vis * (1 + c * 1.5);
        discMat.uniforms.uTime.value = s * 2.2; discMat.uniforms.uI.value = vis * (1.6 + 2.5 * c);
        horizon.scale.setScalar(hs); photon.scale.setScalar(hs * 2.67 * (1 + 0.015 * Math.sin(s * 9)));
        photon.material.opacity = vis * (0.85 + 0.15 * c); pHalo2.scale.setScalar(hs * 6.5); pHalo2.material.opacity = vis * 0.5;
        disc.scale.setScalar(DISC_R * gs); disc.position.y = 0;
        var spin = dt * (0.35 + 1.8 * p * p + c * 16);
        rA.scale.setScalar(400 * gs); rA.position.y = 40 * gs; rA.rotation.z += spin;
        rB.scale.setScalar(300 * gs); rB.position.y = -35 * gs; rB.rotation.z -= spin * 1.4;
        rC.scale.setScalar(560 * gs); rC.rotation.z += spin * 0.6; rCG.rotation.y += dt * 0.25;
        rA.material.opacity = rB.material.opacity = rC.material.opacity = vis * 0.9;
        // fog
        var fi, fs;
        for (fi = 0; fi < FN; fi++) {
          fs = fogS[fi]; var fa = fogP[fi * 2] + s * 0.25 * fogP[fi * 2 + 1];
          fs.position.set(Math.cos(fa) * 140 * gs, Math.sin(fa * 0.7) * 60 * gs, Math.sin(fa) * 140 * gs);
          fs.scale.setScalar((900 + fi * 150) * gs * fogP[fi * 2 + 1] * (1 + 0.06 * Math.sin(s * 1.7 + fi))); fs.material.rotation += dt * (0.1 + 0.4 * c) * (fi % 2 ? 1 : -1);
          fs.material.opacity = (fi < 8 ? 0.55 : 0.18) * vis * (0.75 + 0.25 * c);
        }
        // inflow arms
        var q, r, ang, ay, ca;
        for (i = 0; i < AN; i++) {
          q = (aP[i] + s * (0.18 + 0.15 * p + c * 0.8)) % 1; r = (DISC_R * 1.6 * Math.pow(1 - q, 1.6) + 70) * gs;
          ang = aArm[i] + 2.4 * Math.log(DISC_R * 1.6 / (r / gs)) + s * 0.6;
          if (s > tB) r += (s - tB) * 1500 * aY[i] * aY[i] * 4;
          aPos[i * 3] = Math.cos(ang) * r; aPos[i * 3 + 1] = aY[i] * r * 0.14; aPos[i * 3 + 2] = Math.sin(ang) * r;
          ca = Math.sin(q * Math.PI); ca = ca * Math.sqrt(ca) * vis; var hot = q * q;
          aCol[i * 3] = ca * (0.4 + hot * 4); aCol[i * 3 + 1] = ca * (0.15 + hot * 2.5); aCol[i * 3 + 2] = ca * (1.4 + hot * 3);
        }
        aGeo.attributes.position.needsUpdate = true; aGeo.attributes.color.needsUpdate = true;
        // spiral inflow streaks
        var sq, sa0, sa1, sr0, sr1, sc;
        for (i = 0; i < SN; i++) {
          sq = (sQ[i] + s * sSp[i] * (0.22 + 0.2 * p + c * 1.2)) % 1;
          sr0 = (DISC_R * 1.6 * Math.pow(1 - sq, 1.6) + 70) * gs; sa0 = sArm[i] + 2.4 * Math.log(DISC_R * 1.6 / (sr0 / gs)) + s * 0.6;
          sr1 = sr0 * (1 + 0.12 + 0.2 * c); sa1 = sa0 - 0.12 - 0.15 * c;
          if (s > tB) { sr0 += (s - tB) * 1500 * sY[i] * sY[i] * 4; sr1 += (s - tB) * 1500 * sY[i] * sY[i] * 4; }
          sPos[i * 6] = Math.cos(sa0) * sr0; sPos[i * 6 + 1] = sY[i] * sr0 * 0.14; sPos[i * 6 + 2] = Math.sin(sa0) * sr0;
          sPos[i * 6 + 3] = Math.cos(sa1) * sr1; sPos[i * 6 + 4] = sY[i] * sr1 * 0.14; sPos[i * 6 + 5] = Math.sin(sa1) * sr1;
          sc = Math.sin(sq * Math.PI) * vis * (1 + c);
          sCol[i * 6] = sc * (1.2 + 3 * sq); sCol[i * 6 + 1] = sc * (0.4 + 2 * sq); sCol[i * 6 + 2] = sc * 3.5;
          sCol[i * 6 + 3] = sc * 0.1; sCol[i * 6 + 4] = 0; sCol[i * 6 + 5] = sc * 0.5;
        }
        sGeo.attributes.position.needsUpdate = true; sGeo.attributes.color.needsUpdate = true;
        // debris
        var heat, stt, rk, sz, om, inflow, rr;
        for (i = 0; i < DN; i++) {
          rr = dR[i];
          if (s <= tB) {
            om = (55000 / (rr * rr + 3000)) * (0.6 + 1.4 * p) * (1 + c * 3);
            inflow = (25 + 8000 / (rr + 40)) * (0.5 + p) * (1 + c * 7);
            rr -= inflow * dt; dT[i] += om * dt;
            if (rr < 110) { respawnDebris(i, false); rr = dR[i]; }
            dR[i] = rr;
          } else { rr += 900 * dt; dR[i] = rr; dT[i] += 0.5 * dt; }
          for (var m = 0; m < 3; m++) dRot[i * 3 + m] += dSp[i * 3 + m] * dt * (1 + 400 / (rr + 60));
          rk = rr * gr;
          sz = dS[i] * sm(110, 240, rr) * sm(0, 0.9, s) * (s > tB ? Math.max(0, 1 - (s - tB) / (D - tB)) : 1);
          stt = sm(480, 130, rr);
          dummy.position.set(Math.cos(dT[i]) * rk, dY[i] * rk * 0.2, Math.sin(dT[i]) * rk);
          dummy.rotation.set(0, -dT[i], dRot[i * 3] * (1 - stt) * 0.3 + dY[i] * 0.6);
          dummy.scale.set(sz * (1 + 5.5 * stt), sz * (0.85 - 0.5 * stt), sz * (0.85 - 0.5 * stt));
          dummy.updateMatrix(); debris.setMatrixAt(i, dummy.matrix);
          heat = sm(480, 120, rr);
          debris.instanceColor.array[i * 3] = 0.3 + heat * 5.0; debris.instanceColor.array[i * 3 + 1] = 0.15 + heat * 1.6; debris.instanceColor.array[i * 3 + 2] = 0.5 + heat * 5.0;
        }
        debris.instanceMatrix.needsUpdate = true; debris.instanceColor.needsUpdate = true;
        // shockwave + flash
        if (s > tI && !suckFlash) { suckFlash = true; env.flash([0.8, 0.65, 1.0], 0.55, 0.3); env.shake(0.5, 0.25); }
        if (s > tB) {
          if (!burst) {
            bR1.visible = bR2.visible = true;
            burst = true; shock.visible = true; flashS.visible = true;
            env.flash([0.7, 0.5, 1.0], 0.85, 0.5); env.shake(1.0, 0.7);
            env.hitTargets(center, 800, 1.5, null);
          }
          var u = Math.min(1, (s - tB) / 0.6), e = 1 - Math.pow(1 - u, 3);
          shock.scale.setScalar(80 + e * 1300); shock.material.opacity = (1 - u) * 0.95;
          flashS.scale.setScalar(400 + e * 1600); flashS.material.opacity = Math.pow(1 - Math.min(1, (s - tB) / 0.35), 2);
        }
        // lights
        var fl = 0.85 + 0.15 * Math.sin(s * 23) * Math.sin(s * 7.3);
        L0.position.copy(center); L0.intensity = 3.5e6 * vis * fl * (1 + c * 2); L0.distance = 4500; L0.decay = 2;
        if (s > tB) { var lf = Math.max(0, 1 - (s - tB) / 0.5); L1.position.copy(center); L1.intensity = 1.2e7 * lf * lf; L1.distance = 5000; L1.decay = 2; }
        // distortion
        if (distH) {
          distH.pos.copy(center); distH.radius = (180 + 420 * gs) * (s > tB ? 1 + (s - tB) * 2 : 1);
          distH.strength = Math.min(1.2, (0.3 + 0.6 * p + 0.4 * c) * (s > tB ? Math.max(0, 1 - (s - tB) / (D - tB)) : 1)) * (1 + 0.12 * Math.sin(s * 6)); distH.life = Math.max(0.05, D - s);
        }
        if (distR) {
          var rf = s > tB ? Math.min(1, (s - tB) / 0.7) : (s > tI ? 1 - c : (s * 0.8) % 1);
          distR.pos.copy(center); distR.radius = s > tB ? 250 + rf * 1800 : 150 + (s > tI ? 500 * (1 - c) : rf * 900);
          distR.strength = (s > tB ? 1.1 * (1 - rf) : 0.55 * vis * (1 - rf * 0.7)); distR.life = Math.max(0.05, D - s);
        }
        // shake + pull
        if (s < tB) {
          camDist = env.camera.position.distanceTo(center);
          var cf = cl(1.2 - camDist / 3500, 0.12, 1);
          env.shake((0.04 + 0.4 * p * p + c * 0.5) * cf, 0.12);
          pullT += dt; if (pullT > 0.2) { pullT = 0; env.hitTargets(center, 600 * gs, 0.3, null); }
        }
        if (s >= D) endAll();
      }
    }

    function dispose() {
      scene.remove(proj); scene.remove(trail); scene.remove(sing);
      var q2; for (q2 = 0; q2 < geos.length; q2++) geos[q2].dispose();
      for (q2 = 0; q2 < mats.length; q2++) mats[q2].dispose();
      for (q2 = 0; q2 < texs.length; q2++) texs[q2].dispose();
      debris.dispose(); endAll();
    }

    return { held: held, cast: cast, update: update, dispose: dispose };
  }
})();
