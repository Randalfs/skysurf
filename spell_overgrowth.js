(function () {
'use strict';
(window.SpellPack = window.SpellPack || []).push({
id: 'overgrowth',
name: 'Abyssal Overgrowth',
create: function (env) {
  var THREE = env.THREE;
  var TAU = Math.PI * 2;
  var NROOT = 45, NLEAF = 64, NPET = 8, NSP = 400, NTRAIL = 56, NVAR = 3;
  var DUR = 1.3, WITHER_AT = 3.5, END_AT = 5.0, CONSTRICT_AT = 3.4;
  var rnd = env.rnd;

  var U = { time: { value: 0 }, scale: { value: 500 } };
  var disposables = [];
  function keep(o) { disposables.push(o); return o; }

  var EASE = 'float eob(float x){x=clamp(x,0.,1.);float c1=1.5314;float c3=c1+1.;float y=x-1.;return 1.+c3*y*y*y+c1*y*y;}\n' +
    'vec3 hueCol(float h){vec3 cy=vec3(0.1,1.0,0.95);vec3 gr=vec3(0.3,1.0,0.25);vec3 mg=vec3(1.0,0.2,0.9);return mix(mix(cy,gr,smoothstep(0.2,0.5,h)),mg,smoothstep(0.72,0.95,h));}\n';

  // ---------- textures ----------
  function makeLeafTex() {
    var c = document.createElement('canvas'); c.width = 256; c.height = 256;
    var g = c.getContext('2d');
    var gr = g.createLinearGradient(0, 256, 0, 0);
    gr.addColorStop(0, 'rgb(0,80,60)'); gr.addColorStop(1, 'rgb(0,210,150)');
    g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
    g.lineCap = 'round';
    g.strokeStyle = 'rgb(255,190,110)'; g.lineWidth = 7;
    g.beginPath(); g.moveTo(128, 256); g.lineTo(128, 8); g.stroke();
    var i, s;
    for (i = 0; i < 10; i++) {
      var y = 246 - i * 23;
      for (s = -1; s <= 1; s += 2) {
        g.lineWidth = Math.max(1.5, 4 - i * 0.25);
        g.beginPath(); g.moveTo(128, y);
        g.quadraticCurveTo(128 + s * 45, y - 10, 128 + s * (100 - i * 7), y - 56); g.stroke();
        g.lineWidth = 1.2; g.strokeStyle = 'rgb(140,150,100)';
        g.beginPath(); g.moveTo(128 + s * 30, y - 8); g.quadraticCurveTo(128 + s * 50, y - 25, 128 + s * (70 - i * 4), y - 30); g.stroke();
        g.strokeStyle = 'rgb(255,190,110)';
      }
    }
    var t = new THREE.CanvasTexture(c);
    return keep(t);
  }
  var leafTex = makeLeafTex();

  // ---------- generic point sprites ----------
  var pointMat = keep(new THREE.ShaderMaterial({
    uniforms: { uScale: U.scale },
    vertexShader: 'attribute vec4 aData; uniform float uScale; varying float vA; varying float vH;\n' +
      'void main(){vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;' +
      'gl_PointSize=clamp(aData.x*uScale/max(-mv.z,0.01),0.,110.);vA=aData.y;vH=aData.z;}',
    fragmentShader: EASE + 'varying float vA; varying float vH;\n' +
      'void main(){float d=length(gl_PointCoord-.5)*2.;if(d>1.)discard;float core=exp(-d*d*6.);float halo=pow(1.-d,2.)*0.35;' +
      'vec3 c=hueCol(vH)*(core*3.+halo*1.4)+vec3(1.)*core*core*1.2;gl_FragColor=vec4(c,clamp(vA*(core+halo),0.,1.));}',
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
  }));
  function makePoints(n) {
    var g = new THREE.BufferGeometry();
    var pos = new Float32Array(n * 3), dat = new Float32Array(n * 4);
    var pa = new THREE.BufferAttribute(pos, 3), da = new THREE.BufferAttribute(dat, 4);
    pa.setUsage(THREE.DynamicDrawUsage); da.setUsage(THREE.DynamicDrawUsage);
    g.setAttribute('position', pa); g.setAttribute('aData', da);
    var p = new THREE.Points(g, pointMat); p.frustumCulled = false; keep(g);
    return { obj: p, pos: pos, dat: dat, pa: pa, da: da, n: n };
  }

  // ---------- root geometry ----------
  var CP = [[0.10, 5, 5, 0.20], [0.14, 3.5, 7, 0.30], [0.07, 7, 4, 0.16]];
  function curveAt(v, t, o) {
    var p = CP[v], ph = v * 1.7;
    var t3 = t * t * t;
    o.x = p[0] * t * Math.sin(t * p[1] + ph) + p[3] * t3 * Math.cos(t * p[2] + ph);
    o.z = p[0] * t * Math.cos(t * p[1] * 0.8 + ph) + p[3] * t3 * Math.sin(t * p[2] + ph);
    o.y = t - 0.1 * t3;
  }
  function buildRootGeo(v, seg, rad) {
    var nv = (seg + 1) * (rad + 1);
    var aC = new Float32Array(nv * 3), aR = new Float32Array(nv * 3), aT = new Float32Array(nv);
    var uv = new Float32Array(nv * 2), pos = new Float32Array(nv * 3);
    var c0 = { x: 0, y: 0, z: 0 }, c1 = { x: 0, y: 0, z: 0 }, cm = { x: 0, y: 0, z: 0 };
    var tg = new THREE.Vector3(), nr = new THREE.Vector3(1, 0, 0), bn = new THREE.Vector3();
    var i, j, k = 0;
    for (i = 0; i <= seg; i++) {
      var t = i / seg;
      curveAt(v, t, c0); curveAt(v, Math.min(1, t + 0.01), c1); curveAt(v, Math.max(0, t - 0.01), cm);
      tg.set(c1.x - cm.x, c1.y - cm.y, c1.z - cm.z).normalize();
      nr.addScaledVector(tg, -nr.dot(tg)).normalize();
      bn.crossVectors(tg, nr);
      var r = 0.07 * Math.pow(1 - t * 0.95, 1.1) * (1 + 0.9 * Math.exp(-t * 12)) + 0.002;
      for (j = 0; j <= rad; j++) {
        var a = j / rad * TAU, ca = Math.cos(a), sa = Math.sin(a);
        var dx = nr.x * ca + bn.x * sa, dy = nr.y * ca + bn.y * sa, dz = nr.z * ca + bn.z * sa;
        aC[k * 3] = c0.x; aC[k * 3 + 1] = c0.y; aC[k * 3 + 2] = c0.z;
        aR[k * 3] = dx * r; aR[k * 3 + 1] = dy * r; aR[k * 3 + 2] = dz * r;
        pos[k * 3] = c0.x + dx * r; pos[k * 3 + 1] = c0.y + dy * r; pos[k * 3 + 2] = c0.z + dz * r;
        aT[k] = t; uv[k * 2] = j / rad; uv[k * 2 + 1] = t; k++;
      }
    }
    var idx = [];
    for (i = 0; i < seg; i++) for (j = 0; j < rad; j++) {
      var a0 = i * (rad + 1) + j, b0 = a0 + rad + 1;
      idx.push(a0, b0, a0 + 1, b0, b0 + 1, a0 + 1);
    }
    var g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aCenter', new THREE.BufferAttribute(aC, 3));
    g.setAttribute('aRing', new THREE.BufferAttribute(aR, 3));
    g.setAttribute('aT', new THREE.BufferAttribute(aT, 1));
    g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    g.setIndex(idx);
    return keep(g);
  }
  var baseRoot = [];
  for (var bv = 0; bv < NVAR; bv++) baseRoot.push(buildRootGeo(bv, 14, 6));
  var heldRootBase = buildRootGeo(1, 8, 5);

  function instGeo(base, count) {
    var g = new THREE.BufferGeometry();
    for (var n in base.attributes) g.setAttribute(n, base.attributes[n]);
    g.setIndex(base.index);
    g.setAttribute('aInst', new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4));
    return keep(g);
  }

  function makeRootMat(uAge, uWither, amp) {
    return keep(new THREE.ShaderMaterial({
      uniforms: { uAge: uAge, uWither: uWither, uTime: U.time, uDur: { value: DUR }, uAmp: { value: amp } },
      vertexShader: EASE + 'attribute vec3 aCenter; attribute vec3 aRing; attribute float aT; attribute vec4 aInst;\n' +
        'uniform float uAge,uDur,uWither,uTime,uAmp; varying vec3 vN; varying vec3 vV; varying vec2 vUv; varying float vT; varying float vTg; varying float vPh; varying float vFade;\n' +
        'void main(){float tg=eob((uAge-aInst.y)/uDur);float sc=clamp((tg-aT)*9.,0.,1.);\n' +
        'vec3 c=aCenter;float ph=aInst.x*6.2831;\n' +
        'c.x+=uAmp*aT*aT*0.05*sin(aT*8.-uTime*3.+ph);c.z+=uAmp*aT*aT*0.05*cos(aT*6.5-uTime*2.6+ph*1.4);\n' +
        'float br=1.+0.09*sin(uTime*2.5-aT*6.+ph);float rad=sc*br*(1.-0.8*uWither);\n' +
        'vec3 p=c+aRing*rad;vec4 mv=modelViewMatrix*instanceMatrix*vec4(p,1.);\n' +
        'vN=normalize(mat3(modelViewMatrix)*mat3(instanceMatrix)*normalize(aRing));vV=-mv.xyz;vUv=vec2(uv.x,aT);vT=aT;vTg=tg;vPh=aInst.x;vFade=1.-uWither;\n' +
        'gl_Position=projectionMatrix*mv;}',
      fragmentShader: EASE + 'uniform float uTime; varying vec3 vN; varying vec3 vV; varying vec2 vUv; varying float vT; varying float vTg; varying float vPh; varying float vFade;\n' +
        'void main(){if(vT>vTg)discard;vec3 N=normalize(vN);vec3 V=normalize(vV);float ndv=clamp(dot(N,V),0.,1.);\n' +
        'float fres=pow(1.-ndv,2.5);float dif=clamp(dot(N,normalize(vec3(0.3,0.6,0.7))),0.,1.);\n' +
        'vec3 base=mix(vec3(0.004,0.03,0.04),vec3(0.01,0.07,0.15),dif);vec3 vc=hueCol(fract(vPh*3.7));\n' +
        'float u=vUv.x,v=vUv.y;float line=abs(sin(u*6.2831*3.+sin(v*18.+vPh*20.)*1.4+v*6.));float vein=pow(line,20.);\n' +
        'float pulse=pow(0.5+0.5*sin(v*16.-uTime*5.+vPh*30.),6.);\n' +
        'float tip=exp(-(vTg-v)*25.)*(1.-smoothstep(0.9,1.,vTg));\n' +
        'vec3 col=base+vec3(0.02,0.18,0.55)*fres*1.3+vc*(vein*(1.2+2.5*pulse)+tip*3.+fres*0.2);\n' +
        'gl_FragColor=vec4(col,vFade);}',
      transparent: true, depthWrite: true
    }));
  }

  // ---------- leaves ----------
  var leafBase = (function () {
    var g = new THREE.PlaneGeometry(1, 1, 3, 5); g.translate(0, 0.5, 0); return keep(g);
  })();
  function makeLeafMat(uAge, uWither) {
    return keep(new THREE.ShaderMaterial({
      uniforms: { uAge: uAge, uWither: uWither, uTime: U.time, uDur: { value: DUR }, uTex: { value: leafTex } },
      vertexShader: EASE + 'attribute vec4 aInst; uniform float uAge,uDur,uWither,uTime; varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying float vPh; varying float vFade;\n' +
        'void main(){float rg=eob((uAge-aInst.y)/uDur);float g=clamp((rg-aInst.z)/0.3,0.,1.);float sg=g*(1.+0.15*sin(g*3.1416));\n' +
        'sg*=1.-0.7*uWither;float ph=aInst.x*6.2831;vec3 p=position;\n' +
        'p.x*=sin(3.1416*pow(clamp(p.y,0.,1.),0.6))*1.0;\n' +
        'p.z+=-0.35*p.y*p.y-(1.-g)*p.y*p.y*0.8+0.18*abs(p.x)+0.06*sin(uTime*2.+ph+p.y*4.)*p.y;\n' +
        'p*=sg;vec4 mv=modelViewMatrix*instanceMatrix*vec4(p,1.);\n' +
        'vN=normalize(mat3(modelViewMatrix)*mat3(instanceMatrix)*vec3(0.,0.,1.));vV=-mv.xyz;vUv=uv;vPh=aInst.x;vFade=1.-uWither;gl_Position=projectionMatrix*mv;}',
      fragmentShader: EASE + 'uniform sampler2D uTex; uniform float uTime; varying vec2 vUv; varying vec3 vN; varying vec3 vV; varying float vPh; varying float vFade;\n' +
        'void main(){vec4 t=texture2D(uTex,vUv);float vein=t.r;vec3 N=normalize(vN);vec3 V=normalize(vV);float nv=abs(dot(N,V));\n' +
        'vec3 base=mix(vec3(0.0,0.12,0.07),vec3(0.04,0.55,0.32),t.g);float trans=pow(1.-nv,1.5)*0.6+0.25;\n' +
        'float pulse=pow(0.5+0.5*sin(vUv.y*10.-uTime*3.+vPh*20.),4.);\n' +
        'vec3 col=base*(0.6+trans*1.5)+hueCol(fract(vPh*2.3))*vein*(0.8+pulse*2.5);\n' +
        'float a=(0.32+0.5*vein+0.25*(1.-nv))*vFade;gl_FragColor=vec4(col,a);}',
      transparent: true, depthWrite: false, side: THREE.DoubleSide
    }));
  }

  // ---------- ground bloom + core ----------
  function makeGroundMat(uAge, uWither) {
    return keep(new THREE.ShaderMaterial({
      uniforms: { uAge: uAge, uWither: uWither, uTime: U.time },
      vertexShader: 'varying vec2 vUv; void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: EASE + 'uniform float uAge,uWither,uTime; varying vec2 vUv;\n' +
        'void main(){vec2 q=vUv-.5;float r=length(q)*2.;float ang=atan(q.y,q.x);float reveal=clamp(uAge/1.2,0.,1.);reveal=1.-pow(1.-reveal,3.);\n' +
        'if(r>reveal||r>1.)discard;float net=pow(abs(sin(ang*13.+r*10.+sin(r*30.+uTime))),12.)+pow(abs(sin(ang*29.-r*14.)),18.)*0.6;\n' +
        'float front=exp(-pow((r-reveal)*14.,2.))*(1.-step(0.999,reveal)*0.7);float fall=pow(1.-r,1.5);\n' +
        'vec3 c=mix(vec3(0.05,0.9,0.8),vec3(0.2,1.,0.3),sin(r*8.+uTime)*0.5+0.5);\n' +
        'float a=(net*0.9+0.18+front*1.5)*fall*(1.-uWither);gl_FragColor=vec4(c*2.0,clamp(a,0.,1.));}',
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2
    }));
  }
  var groundBase = keep(new THREE.CircleGeometry(1, 48));
  var sphereGeo = keep(new THREE.SphereGeometry(1, 12, 8));
  function makeCoreMat(col) {
    return keep(new THREE.ShaderMaterial({
      uniforms: { uTime: U.time, uInt: { value: 1 }, uCol: { value: new THREE.Color(col[0], col[1], col[2]) } },
      vertexShader: 'varying vec3 vN; varying vec3 vV; varying vec3 vP; void main(){vP=position;vec4 mv=modelViewMatrix*vec4(position,1.);vN=normalize(normalMatrix*normal);vV=-mv.xyz;gl_Position=projectionMatrix*mv;}',
      fragmentShader: 'uniform float uTime,uInt; uniform vec3 uCol; varying vec3 vN; varying vec3 vV; varying vec3 vP;\n' +
        'void main(){float f=pow(1.-clamp(dot(normalize(vN),normalize(vV)),0.,1.),2.2);\n' +
        'float n=sin(vP.x*14.+uTime*2.)*sin(vP.y*13.-uTime*1.7)*sin(vP.z*15.+uTime*2.3);float vein=pow(1.-abs(n),6.);\n' +
        'vec3 c=uCol*(0.6+f*2.5)+vec3(0.9,0.2,1.)*vein*1.5;gl_FragColor=vec4(c*uInt,0.6+0.4*f);}',
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending
    }));
  }

  // ---------- scratch ----------
  var UP = new THREE.Vector3(0, 1, 0), ZAX = new THREE.Vector3(0, 0, 1);
  var m4 = new THREE.Matrix4(), qA = new THREE.Quaternion(), qT = new THREE.Quaternion(), qR = new THREE.Quaternion();
  var vP = new THREE.Vector3(), vS = new THREE.Vector3(), vD = new THREE.Vector3(), vA = new THREE.Vector3(), vB = new THREE.Vector3();
  var vX = new THREE.Vector3(), vY = new THREE.Vector3(), vZ = new THREE.Vector3(), vL = new THREE.Vector3(), vTg = new THREE.Vector3();
  var cA = { x: 0, y: 0, z: 0 }, cB = { x: 0, y: 0, z: 0 };
  var rootPos = [], rootQ = [], rootH = [], rootVar = [], rootDelay = [];
  for (var ri = 0; ri < NROOT; ri++) { rootPos.push(new THREE.Vector3()); rootQ.push(new THREE.Quaternion()); rootH.push(0); rootVar.push(0); rootDelay.push(0); }
  var cnt = [0, 0, 0];

  // ---------- slots ----------
  function makeSlot() {
    var s = { state: 0, age: 0, fl: 0, flT: 1, cd: false, nextKnock: 1, R: 700 };
    s.uAge = { value: 0 }; s.uWither = { value: 0 };
    s.hp = new THREE.Vector3(); s.n = new THREE.Vector3(0, 1, 0); s.t1 = new THREE.Vector3(); s.t2 = new THREE.Vector3();
    s.o = new THREE.Vector3(); s.d = new THREE.Vector3(); s.p1 = new THREE.Vector3(); s.p2 = new THREE.Vector3(); s.dist = 1;
    s.flight = new THREE.Group(); s.flight.visible = false;
    s.bloom = new THREE.Group(); s.bloom.visible = false;
    s.trail = makePoints(NTRAIL); s.flight.add(s.trail.obj);
    s.rootMat = makeRootMat(s.uAge, s.uWither, 1.0);
    s.rootMesh = [];
    var per = Math.ceil(NROOT / NVAR);
    for (var v = 0; v < NVAR; v++) {
      var m = new THREE.InstancedMesh(instGeo(baseRoot[v], per), s.rootMat, per);
      m.frustumCulled = false; m.count = 0; s.rootMesh.push(m); s.bloom.add(m);
    }
    s.leafMesh = new THREE.InstancedMesh(instGeo(leafBase, NLEAF), makeLeafMat(s.uAge, s.uWither), NLEAF);
    s.leafMesh.frustumCulled = false; s.leafMesh.count = 0; s.leafMesh.renderOrder = 2; s.bloom.add(s.leafMesh);
    s.ground = new THREE.Mesh(groundBase, makeGroundMat(s.uAge, s.uWither)); s.ground.frustumCulled = false; s.bloom.add(s.ground);
    s.coreMat = makeCoreMat([0.1, 0.9, 0.8]);
    s.core = new THREE.Mesh(sphereGeo, s.coreMat); s.core.frustumCulled = false; s.core.renderOrder = 3; s.bloom.add(s.core);
    s.sp = makePoints(NSP); s.bloom.add(s.sp.obj); s.sp.obj.renderOrder = 4;
    s.seeds = new Float32Array(NSP * 4);
    env.scene.add(s.flight); env.scene.add(s.bloom);
    return s;
  }
  var slots = [makeSlot(), makeSlot()];
  var lastCast = -10;

  // ---------- held ----------
  var held = new THREE.Group();
  var heldAge = { value: 10 }, heldWither = { value: 0 };
  var heldRootMat = makeRootMat(heldAge, heldWither, 2.4);
  var NTEN = 6;
  var tenMesh = new THREE.InstancedMesh(instGeo(heldRootBase, NTEN), heldRootMat, NTEN);
  tenMesh.frustumCulled = false;
  (function () {
    var aI = tenMesh.geometry.getAttribute('aInst');
    for (var i = 0; i < NTEN; i++) {
      vD.set(rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1).normalize();
      qA.setFromUnitVectors(UP, vD); qT.setFromAxisAngle(UP, rnd() * TAU); qR.copy(qA).multiply(qT);
      vP.copy(vD).multiplyScalar(0.03); vS.set(0.1, 0.1, 0.1);
      m4.compose(vP, qR, vS); tenMesh.setMatrixAt(i, m4);
      aI.setXYZW(i, rnd(), 0, 0, 0);
    }
  })();
  var heldCoreMat = makeCoreMat([0.1, 0.8, 0.9]);
  var heldCore = new THREE.Mesh(sphereGeo, heldCoreMat); heldCore.scale.setScalar(0.04); heldCore.frustumCulled = false;
  var heldPts = makePoints(15);
  held.add(tenMesh); held.add(heldCore); held.add(heldPts.obj);
  held.position.set(0, 0.0, 0);
  var heldPh = [];
  for (var hi = 0; hi < 15; hi++) heldPh.push(rnd());

  // ---------- impact ----------
  function impact(s) {
    var i, v, n = s.n;
    s.state = 2; s.age = 0; s.cd = false; s.nextKnock = 1.0;
    s.flight.visible = false; s.bloom.visible = true;
    s.uAge.value = 0; s.uWither.value = 0;
    vA.set(0, 1, 0); if (Math.abs(n.y) > 0.9) vA.set(1, 0, 0);
    s.t1.crossVectors(n, vA).normalize(); s.t2.crossVectors(n, s.t1).normalize();
    var R = s.R = 650 + rnd() * 200, hp = s.hp;
    cnt[0] = cnt[1] = cnt[2] = 0;
    for (i = 0; i < NROOT; i++) {
      var ang = i * 2.39996 + rnd() * 0.2, rr = R * Math.sqrt((i + 0.5) / NROOT);
      vL.copy(s.t1).multiplyScalar(Math.cos(ang)).addScaledVector(s.t2, Math.sin(ang));
      vP.copy(hp).addScaledVector(vL, rr).addScaledVector(n, -10);
      vD.copy(n).multiplyScalar(0.8).addScaledVector(UP, 0.55).addScaledVector(vL, 0.55 * rr / R).normalize();
      var H = (520 + 380 * (1 - rr / R)) * (0.8 + 0.4 * rnd());
      qA.setFromUnitVectors(UP, vD); qT.setFromAxisAngle(UP, rnd() * TAU);
      rootQ[i].copy(qA).multiply(qT); rootPos[i].copy(vP); rootH[i] = H;
      v = i % NVAR; rootVar[i] = v;
      var delay = 0.15 + 0.95 * Math.pow(rr / R, 0.8) + 0.1 * rnd(); rootDelay[i] = delay;
      vS.set(H, H, H); m4.compose(vP, rootQ[i], vS);
      var mesh = s.rootMesh[v], k = cnt[v]++;
      mesh.setMatrixAt(k, m4);
      mesh.geometry.getAttribute('aInst').setXYZW(k, rnd(), delay, 0, 0);
    }
    for (v = 0; v < NVAR; v++) {
      var mm = s.rootMesh[v]; mm.count = cnt[v];
      mm.instanceMatrix.needsUpdate = true; mm.geometry.getAttribute('aInst').needsUpdate = true;
    }
    var lm = s.leafMesh, la = lm.geometry.getAttribute('aInst'), li = 0;
    for (i = 0; i < NPET; i++) {
      var pa = i / NPET * TAU;
      vL.copy(s.t1).multiplyScalar(Math.cos(pa)).addScaledVector(s.t2, Math.sin(pa));
      vY.copy(n).addScaledVector(vL, 0.45).normalize();
      vZ.copy(vL).addScaledVector(vY, -vL.dot(vY)).normalize(); vX.crossVectors(vY, vZ);
      m4.makeBasis(vX, vY, vZ); qR.setFromRotationMatrix(m4);
      vP.copy(hp).addScaledVector(n, 30); vS.set(280, 280, 280);
      m4.compose(vP, qR, vS); lm.setMatrixAt(li, m4); la.setXYZW(li, rnd(), 0.9, 0, 0); li++;
    }
    for (i = 0; i < 28 && li < NLEAF - 1; i++) {
      for (var q = 0; q < 2; q++) {
        var tt = q === 0 ? 0.35 + 0.2 * rnd() : 0.7 + 0.2 * rnd(), a2 = rnd() * TAU, vr = rootVar[i], H2 = rootH[i];
        curveAt(vr, tt, cA); curveAt(vr, Math.min(1, tt + 0.02), cB);
        vTg.set(cB.x - cA.x, cB.y - cA.y, cB.z - cA.z).normalize().applyQuaternion(rootQ[i]);
        vP.set(cA.x * H2, cA.y * H2, cA.z * H2).applyQuaternion(rootQ[i]).add(rootPos[i]);
        vL.set(Math.cos(a2), 0, Math.sin(a2)).applyQuaternion(rootQ[i]);
        vY.copy(vTg).multiplyScalar(0.5).addScaledVector(vL, 0.9).normalize();
        vZ.copy(vL).addScaledVector(vY, -vL.dot(vY)).normalize(); vX.crossVectors(vY, vZ);
        m4.makeBasis(vX, vY, vZ); qR.setFromRotationMatrix(m4);
        var ls = 160 + 140 * rnd(); vS.set(ls, ls, ls);
        m4.compose(vP, qR, vS); lm.setMatrixAt(li, m4); la.setXYZW(li, rnd(), rootDelay[i], tt, 0); li++;
      }
    }
    lm.count = li; lm.instanceMatrix.needsUpdate = true; la.needsUpdate = true;
    s.ground.position.copy(hp).addScaledVector(n, 5);
    qR.setFromUnitVectors(ZAX, n); s.ground.quaternion.copy(qR); s.ground.scale.setScalar(R * 1.4);
    s.core.position.copy(hp).addScaledVector(n, 70); s.core.scale.setScalar(0.001);
    for (i = 0; i < NSP; i++) {
      s.seeds[i * 4] = Math.sqrt(rnd()) * R * 1.15; s.seeds[i * 4 + 1] = rnd() * TAU;
      s.seeds[i * 4 + 2] = rnd(); s.seeds[i * 4 + 3] = rnd();
    }
    env.shake(0.7, 0.6);
    env.flash([0.2, 1.0, 0.7], 0.3, 0.3);
    if (env.distort) env.distort(s.core.position, 500, 0.3, 0.8);
  }

  function knock(s, str) {
    var T = env.targets; if (!T) return;
    var r2 = s.R * 1.3; r2 *= r2;
    for (var i = 0; i < T.length; i++) {
      var tg = T[i]; if (!tg.alive) continue;
      var dx = s.hp.x - tg.pos.x, dy = s.hp.y - tg.pos.y, dz = s.hp.z - tg.pos.z, d2 = dx * dx + dy * dy + dz * dz;
      if (d2 > r2 || d2 < 1) continue;
      var il = 1 / Math.sqrt(d2); vD.set(dx * il, dy * il, dz * il);
      env.hitTargets(tg.pos, tg.radius + 8, str, vD);
    }
  }

  function updateSlot(s, dt, t) {
    var i;
    if (s.state === 1) {
      s.fl += dt; var pr = Math.min(s.fl / s.flT, 1), cur = pr * s.dist, tp = s.trail, w = t * 8;
      var hx = s.o.x + s.d.x * cur, hy = s.o.y + s.d.y * cur, hz = s.o.z + s.d.z * cur;
      tp.pos[0] = hx; tp.pos[1] = hy; tp.pos[2] = hz;
      tp.dat[0] = 55; tp.dat[1] = 1; tp.dat[2] = 0.15; tp.dat[3] = 0;
      for (i = 1; i < NTRAIL; i++) {
        var j = i >> 1, sd = cur - j * 28, strand = i & 1, o = i * 3, od = i * 4;
        if (sd < 0) { tp.pos[o] = s.o.x; tp.pos[o + 1] = s.o.y; tp.pos[o + 2] = s.o.z; tp.dat[od + 1] = 0; continue; }
        var rho = 24 * (1 - j / 28) + 4, ph = sd * 0.02 + strand * Math.PI + w, c = Math.cos(ph) * rho, sn = Math.sin(ph) * rho;
        tp.pos[o] = s.o.x + s.d.x * sd + s.p1.x * c + s.p2.x * sn;
        tp.pos[o + 1] = s.o.y + s.d.y * sd + s.p1.y * c + s.p2.y * sn;
        tp.pos[o + 2] = s.o.z + s.d.z * sd + s.p1.z * c + s.p2.z * sn;
        tp.dat[od] = 16 * (1 - j / 40); tp.dat[od + 1] = 1 - j / 30; tp.dat[od + 2] = strand ? 0.5 : 0.95; tp.dat[od + 3] = 0;
      }
      tp.pa.needsUpdate = true; tp.da.needsUpdate = true;
      if (pr >= 1) impact(s);
      return;
    }
    if (s.state !== 2) return;
    s.age += dt;
    var age = s.age;
    var wth = Math.min(Math.max((age - WITHER_AT) / (END_AT - WITHER_AT), 0), 1);
    s.uAge.value = age; s.uWither.value = wth;
    if (age >= END_AT) { s.state = 0; s.bloom.visible = false; s.flight.visible = false; return; }
    // core
    var x = Math.min(Math.max((age - 0.8) / 0.9, 0), 1), y = x - 1;
    var gr = 1 + 2.5 * y * y * y + 1.5 * y * y; if (x <= 0) gr = 0;
    var cs = 70 * gr * (1 - wth * 0.9) * (1 + 0.1 * Math.sin(age * 5));
    if (age > CONSTRICT_AT) cs *= 1 + 0.5 * Math.exp(-(age - CONSTRICT_AT) * 6);
    s.core.scale.setScalar(Math.max(cs, 0.001));
    s.coreMat.uniforms.uInt.value = 1 - wth;
    // constrict
    if (age >= s.nextKnock && age < 3.3) { s.nextKnock += 0.2; knock(s, 0.06); }
    if (!s.cd && age >= CONSTRICT_AT) {
      s.cd = true;
      env.hitTargets(s.hp, s.R * 1.3, 1, null);
      env.shake(0.5, 0.4); env.flash([1.0, 0.3, 0.9], 0.2, 0.25);
    }
    // spores
    var sp = s.sp, sd = s.seeds, R = s.R, ex = s.t1, ey = s.t2, nn = s.n, hp = s.hp;
    for (i = 0; i < NSP; i++) {
      var r = sd[i * 4], an = sd[i * 4 + 1], hs = sd[i * 4 + 2], p = sd[i * 4 + 3];
      var dl = 0.1 + (r / R) * 0.9, la = age - dl, o = i * 3, od = i * 4;
      if (la <= 0) { sp.dat[od + 1] = 0; continue; }
      var hh = (hs * 1100 + la * (140 + 160 * p)) % 1300;
      var ox = Math.sin(age * 0.9 + p * 40 + hh * 0.01) * 70 + Math.sin(age * 2.3 + p * 13) * 25;
      var oz = Math.cos(age * 0.8 + p * 31 + hh * 0.012) * 70 + Math.cos(age * 2.1 + p * 17) * 25;
      var a1 = Math.cos(an) * r + ox, a2 = Math.sin(an) * r + oz, hv = hh + 20;
      sp.pos[o] = hp.x + ex.x * a1 + ey.x * a2 + nn.x * hv;
      sp.pos[o + 1] = hp.y + ex.y * a1 + ey.y * a2 + nn.y * hv + hh * 0.3;
      sp.pos[o + 2] = hp.z + ex.z * a1 + ey.z * a2 + nn.z * hv;
      var tw = 0.5 + 0.5 * Math.sin(age * (3 + p * 5) + p * 60);
      sp.dat[od] = 12 + p * 22; sp.dat[od + 1] = tw * (1 - hh / 1300) * Math.min(1, la * 2) * (1 - wth);
      sp.dat[od + 2] = (p * 7.3) % 1; sp.dat[od + 3] = p;
    }
    sp.pa.needsUpdate = true; sp.da.needsUpdate = true;
  }

  var lightsDirty = false;
  var spell = {
    held: held,
    cast: function (origin, dir) {
      if (env.time - lastCast < 0.6) return;
      lastCast = env.time;
      var s = null, i;
      for (i = 0; i < slots.length; i++) if (slots[i].state === 0) { s = slots[i]; break; }
      if (!s) { s = slots[0]; for (i = 1; i < slots.length; i++) if (slots[i].age > s.age) s = slots[i]; }
      var hit = env.raycast(origin, dir, 5000);
      s.o.copy(origin); s.d.copy(dir);
      if (hit) { s.hp.copy(hit.point); s.n.copy(hit.normal).normalize(); s.dist = Math.max(hit.dist, 1); }
      else { s.hp.copy(origin).addScaledVector(dir, 2500); s.n.set(0, 1, 0); s.dist = 2500; }
      s.flT = Math.min(Math.max(s.dist / 3800, 0.12), 1.4); s.fl = 0;
      vA.set(0, 1, 0); if (Math.abs(dir.y) > 0.9) vA.set(1, 0, 0);
      s.p1.crossVectors(dir, vA).normalize(); s.p2.crossVectors(dir, s.p1).normalize();
      s.state = 1; s.flight.visible = true; s.bloom.visible = false;
    },
    update: function (dt, t) {
      U.time.value = t;
      var i, s, best = null;
      var any = false;
      for (i = 0; i < slots.length; i++) if (slots[i].state) { any = true; break; }
      if (any) U.scale.value = (window.innerHeight || 800) * 0.5 * env.camera.projectionMatrix.elements[5];
      for (i = 0; i < slots.length; i++) {
        s = slots[i]; if (s.state) updateSlot(s, dt, t);
        if (s.state === 2 && (!best || s.age < best.age)) best = s;
      }
      var L = env.lights;
      if (best && L && L[0]) {
        var a = best.age, wt = Math.min(Math.max((a - WITHER_AT) / (END_AT - WITHER_AT), 0), 1);
        var env1 = Math.min(a * 3, 1) * (1 - wt);
        L[0].position.copy(best.hp).addScaledVector(best.n, 350);
        L[0].color.setRGB(0.1, 1.0, 0.7); L[0].distance = 4500; L[0].decay = 2;
        L[0].intensity = 4e6 * env1 * (0.7 + 0.3 * Math.sin(a * 6));
        if (L[1]) {
          L[1].position.copy(best.hp).addScaledVector(best.n, 200); L[1].color.setRGB(1.0, 0.2, 0.9);
          L[1].distance = 3500; L[1].decay = 2;
          L[1].intensity = a > CONSTRICT_AT ? 3e6 * Math.exp(-(a - CONSTRICT_AT) * 3) : 0;
        }
        lightsDirty = true;
      } else if (lightsDirty && L) {
        if (L[0]) L[0].intensity = 0; if (L[1]) L[1].intensity = 0; lightsDirty = false;
      }
      // held
      var br = 1 + 0.12 * Math.sin(t * 3);
      heldCore.scale.setScalar(0.04 * br); heldCore.position.set(0, 0.0, 0);
      var hp = heldPts, k;
      hp.pos[0] = 0; hp.pos[1] = 0; hp.pos[2] = 0;
      hp.dat[0] = 0.26; hp.dat[1] = 0.35 + 0.15 * Math.sin(t * 2.4); hp.dat[2] = 0.3; hp.dat[3] = 0;
      for (k = 1; k < 15; k++) {
        var p = heldPh[k], an = t * (0.8 + p * 1.5) + p * 40, rr = 0.07 + 0.07 * p;
        hp.pos[k * 3] = Math.cos(an) * rr; hp.pos[k * 3 + 1] = Math.sin(an * 1.3 + p * 9) * rr * 0.8 + 0.02 * Math.sin(t * 2 + p * 5); hp.pos[k * 3 + 2] = Math.sin(an) * rr;
        hp.dat[k * 4] = 0.012 + 0.012 * p; hp.dat[k * 4 + 1] = 0.5 + 0.5 * Math.sin(t * (3 + p * 4) + p * 50);
        hp.dat[k * 4 + 2] = (p * 7.3) % 1; hp.dat[k * 4 + 3] = p;
      }
      hp.pa.needsUpdate = true; hp.da.needsUpdate = true;
      if (held.visible) U.scale.value = (window.innerHeight || 800) * 0.5 * env.camera.projectionMatrix.elements[5];
    },
    dispose: function () {
      var i;
      for (i = 0; i < slots.length; i++) { env.scene.remove(slots[i].flight); env.scene.remove(slots[i].bloom); }
      for (i = 0; i < disposables.length; i++) disposables[i].dispose();
      if (env.lights) { if (env.lights[0]) env.lights[0].intensity = 0; if (env.lights[1]) env.lights[1].intensity = 0; }
    }
  };
  return spell;
}
});
})();
