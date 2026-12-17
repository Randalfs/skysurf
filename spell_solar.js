(function () {
'use strict';
(window.SpellPack = window.SpellPack || []).push({
id: 'solar', name: 'Solar Annihilation',
create: function (env) {
var THREE = env.THREE, scene = env.scene, rnd = env.rnd;
var ADD = THREE.AdditiveBlending;
var UP = new THREE.Vector3(0, 1, 0);

/* ---------- GLSL ---------- */
var NOISE = [
'float hash(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}',
'float noise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);',
'return mix(mix(mix(hash(i),hash(i+vec3(1.,0.,0.)),f.x),mix(hash(i+vec3(0.,1.,0.)),hash(i+vec3(1.,1.,0.)),f.x),f.y),',
'mix(mix(hash(i+vec3(0.,0.,1.)),hash(i+vec3(1.,0.,1.)),f.x),mix(hash(i+vec3(0.,1.,1.)),hash(i+vec3(1.,1.,1.)),f.x),f.y),f.z);}',
'float fbm(vec3 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*noise(p);p=p*2.03+17.1;a*=.5;}return s;}'
].join('\n');

/* ---------- textures (2 canvases) ---------- */
function mkTex(draw, size) {
  var c = document.createElement('canvas'); c.width = c.height = size;
  var g = c.getContext('2d'); draw(g, size);
  var t = new THREE.CanvasTexture(c); return t;
}
var glowTex = mkTex(function (g, s) {
  var gr = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.15, 'rgba(255,255,255,0.55)');
  gr.addColorStop(0.45, 'rgba(255,255,255,0.15)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = gr; g.fillRect(0, 0, s, s);
}, 128);
var puffTex = mkTex(function (g, s) {
  g.clearRect(0, 0, s, s);
  for (var i = 0; i < 26; i++) {
    var a = rnd() * 6.283, r = rnd() * s * 0.22, x = s / 2 + Math.cos(a) * r, y = s / 2 + Math.sin(a) * r, rr = s * (0.14 + rnd() * 0.16);
    var gr = g.createRadialGradient(x, y, 0, x, y, rr);
    gr.addColorStop(0, 'rgba(255,255,255,0.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, s, s);
  }
}, 256);

/* ---------- shared uniforms ---------- */
var uTime = { value: 0 };

/* ---------- plasma sun ---------- */
var plasmaVS = 'varying vec3 vP;varying vec3 vN;varying vec3 vV;void main(){vP=position;vN=normalize(normalMatrix*normal);vec4 mv=modelViewMatrix*vec4(position,1.);vV=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;}';
var plasmaFS = NOISE + '\nuniform float uTime;varying vec3 vP;varying vec3 vN;varying vec3 vV;void main(){' +
'vec3 p=normalize(vP)*2.2;float t=uTime;' +
'vec3 q=vec3(fbm(p+t*.25),fbm(p+vec3(5.2,1.3,2.8)-t*.2),fbm(p+vec3(1.7,9.2,3.1)+t*.15));' +
'float n=fbm(p*1.3+2.*q+t*.18);float g=fbm(p*5.+q*2.-t*.4);' +
'vec3 c=mix(vec3(.55,.04,.01),vec3(2.4,.7,.06),smoothstep(.25,.6,n));' +
'c=mix(c,vec3(4.5,2.6,.8),smoothstep(.55,.9,n+.25*g));' +
'float cell=smoothstep(.3,.42,n);c*=mix(.25,1.,cell);c*=.7+.55*g;float f=1.-clamp(dot(normalize(vN),normalize(vV)),0.,1.);' +
'c=mix(c,vec3(1.1,.18,.02),pow(f,2.)*.7);gl_FragColor=vec4(c,1.);}';
function plasmaMat() { return new THREE.ShaderMaterial({ uniforms: { uTime: uTime }, vertexShader: plasmaVS, fragmentShader: plasmaFS }); }
var arcMat = new THREE.MeshBasicMaterial({ transparent: true, blending: ADD, depthWrite: false, opacity: 0.85 });
arcMat.color.setRGB(3, 1.1, 0.2);
var arcGeo = new THREE.TorusGeometry(0.35, 0.05, 5, 18, Math.PI);
function makeSun(nArcs, sph) {
  var g = new THREE.Group();
  g.add(new THREE.Mesh(new THREE.SphereGeometry(1, sph[0], sph[1]), plasmaMat()));
  var arcs = [];
  for (var i = 0; i < nArcs; i++) {
    var h = new THREE.Object3D(), d = new THREE.Vector3(rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1).normalize();
    h.quaternion.setFromUnitVectors(UP, d);
    var m = new THREE.Mesh(arcGeo, arcMat); m.position.y = 0.93; m.rotation.y = rnd() * 6.28;
    m.userData.ph = rnd() * 6.28; m.userData.sp = 0.8 + rnd() * 1.4;
    h.add(m); g.add(h); arcs.push(m);
  }
  g.userData.arcs = arcs;
  return g;
}
function animSun(g, t) {
  var a = g.userData.arcs;
  for (var i = 0; i < a.length; i++) {
    var s = 0.8 + 0.5 * Math.sin(t * a[i].userData.sp + a[i].userData.ph);
    a[i].scale.set(s, s * (0.8 + 0.3 * Math.sin(t * 2.3 + i)), s);
  }
}
function mkSprite(col, blend) {
  var m = new THREE.SpriteMaterial({ map: glowTex, blending: blend || ADD, transparent: true, depthWrite: false, fog: false });
  m.color.setRGB(col[0], col[1], col[2]);
  return new THREE.Sprite(m);
}

/* ---------- held ---------- */
var held = new THREE.Group();
var heldSun = makeSun(3, [14, 10]); heldSun.scale.setScalar(0.05); held.add(heldSun);
var heldGlow = mkSprite([2.2, 0.9, 0.2]); heldGlow.scale.setScalar(0.24); held.add(heldGlow);
var heldGlow2 = mkSprite([0.6, 0.18, 0.03]); heldGlow2.scale.setScalar(0.5); held.add(heldGlow2);

/* ---------- world root ---------- */
var fx = new THREE.Group(); fx.visible = false; scene.add(fx);

/* flight sun */
var sun = makeSun(7, [24, 16]); sun.visible = false; fx.add(sun);
var corona = mkSprite([1.1, 0.4, 0.07]); fx.add(corona);
var corona2 = mkSprite([0.35, 0.1, 0.02]); fx.add(corona2);

/* points system factory */
var ptsVS = 'attribute float aAge;attribute float aSize;uniform float uScale;uniform float uGrow;varying float vAge;void main(){vAge=aAge;vec4 mv=modelViewMatrix*vec4(position,1.);gl_PointSize=aAge>=1.?0.:clamp(aSize*(1.+aAge*uGrow)*uScale/max(-mv.z,1.),1.,110.);gl_Position=projectionMatrix*mv;}';
var ptsFS = 'uniform vec3 uC0;uniform vec3 uC1;uniform float uA0;uniform float uA1;varying float vAge;void main(){float d=length(gl_PointCoord-.5)*2.;if(d>1.)discard;float s=1.-d;s*=s;vec3 c=mix(uC0,uC1,smoothstep(0.,.8,vAge));float a=mix(uA0,uA1,vAge)*s*(1.-smoothstep(.7,1.,vAge));gl_FragColor=vec4(c,a);}';
function mkPoints(n, add, c0, c1, a0, a1, grow, sMin, sMax) {
  var geo = new THREE.BufferGeometry();
  var pos = new Float32Array(n * 3), age = new Float32Array(n), size = new Float32Array(n);
  for (var i = 0; i < n; i++) { age[i] = 1; size[i] = sMin + rnd() * (sMax - sMin); }
  var pa = new THREE.BufferAttribute(pos, 3), aa = new THREE.BufferAttribute(age, 1);
  pa.setUsage(THREE.DynamicDrawUsage); aa.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('position', pa); geo.setAttribute('aAge', aa); geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
  var mat = new THREE.ShaderMaterial({
    uniforms: { uScale: { value: 600 }, uGrow: { value: grow }, uC0: { value: new THREE.Color().setRGB(c0[0], c0[1], c0[2]) }, uC1: { value: new THREE.Color().setRGB(c1[0], c1[1], c1[2]) }, uA0: { value: a0 }, uA1: { value: a1 } },
    vertexShader: ptsVS, fragmentShader: ptsFS, transparent: true, depthWrite: false, blending: add ? ADD : THREE.NormalBlending
  });
  var p = new THREE.Points(geo, mat); p.frustumCulled = false; p.visible = false; fx.add(p);
  return { obj: p, n: n, pos: pos, age: age, vel: new Float32Array(n * 3), life: new Float32Array(n).fill(1), pa: pa, aa: aa, head: 0, acc: 0 };
}
var NT = 300, tail = mkPoints(NT, false, [3, 1.1, 0.2], [0.05, 0.04, 0.035], 0.9, 0.55, 2.2, 55, 100);
var NE = 160, embers = mkPoints(NE, true, [4, 1.6, 0.25], [0.8, 0.1, 0.01], 1, 0.7, -0.4, 10, 26);
function stepPts(P, dt, drag, rise) {
  var a = P.age, p = P.pos, v = P.vel, k = Math.max(0, 1 - drag * dt);
  for (var i = 0; i < P.n; i++) {
    if (a[i] >= 1) continue;
    a[i] += dt / P.life[i]; if (a[i] > 1) a[i] = 1;
    var j = i * 3; v[j] *= k; v[j + 1] = v[j + 1] * k + rise * dt; v[j + 2] *= k;
    p[j] += v[j] * dt; p[j + 1] += v[j + 1] * dt; p[j + 2] += v[j + 2] * dt;
  }
  P.pa.needsUpdate = true; P.aa.needsUpdate = true;
}
function emitPt(P, x, y, z, vx, vy, vz, life) {
  var i = P.head; P.head = (i + 1) % P.n; var j = i * 3;
  P.pos[j] = x; P.pos[j + 1] = y; P.pos[j + 2] = z; P.vel[j] = vx; P.vel[j + 1] = vy; P.vel[j + 2] = vz;
  P.age[i] = 0; P.life[i] = life;
}
function killPts(P) { P.age.fill(1); P.pa.needsUpdate = true; P.aa.needsUpdate = true; P.obj.visible = false; P.acc = 0; }

/* fireball */
var fireMat = new THREE.ShaderMaterial({
  uniforms: { uTime: uTime, uAge: { value: 0 }, uFade: { value: 1 } },
  vertexShader: plasmaVS,
  fragmentShader: NOISE + '\nuniform float uTime;uniform float uAge;uniform float uFade;varying vec3 vP;varying vec3 vN;varying vec3 vV;void main(){' +
  'vec3 p=normalize(vP)*2.;vec3 q=vec3(fbm(p*1.2-vec3(0.,uTime*.9,0.)),fbm(p+3.7),fbm(p-1.9));float n=fbm(p*1.4+1.8*q-vec3(0.,uTime*.7,0.));' +
  'float f=1.-abs(dot(normalize(vN),normalize(vV)));float cool=smoothstep(0.,1.6,uAge);' +
  'float g=fbm(p*4.+q*2.-vec3(0.,uTime*1.2,0.));float core=smoothstep(.45,.85,n+.2*g)*(1.-f);' +
  'vec3 hot=mix(vec3(4.,2.4,.8),vec3(2.4,.7,.08),cool);vec3 cold=mix(vec3(1.1,.18,.02),vec3(.25,.02,.005),cool);' +
  'vec3 c=mix(cold,hot,smoothstep(.3,.8,n));c=mix(c,vec3(5.,3.2,1.2)*(1.-cool*.6),core*core);c*=.45+1.1*g;c*=mix(.35,1.,smoothstep(.28,.42,n));' +
  'float a=clamp((.4+f*.7)*(.45+n*1.1),0.,1.)*uFade;gl_FragColor=vec4(c*(.7+.5*f),a);}',
  transparent: true, blending: ADD, depthWrite: false
});
var fireball = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), fireMat); fireball.visible = false; fx.add(fireball);
var flashSpr = mkSprite([2.5, 1.3, 0.4]); flashSpr.visible = false; fx.add(flashSpr);
var fireGlow = mkSprite([0.7, 0.18, 0.03]); fireGlow.visible = false; fx.add(fireGlow);

/* shock ring */
var ringMat = new THREE.MeshBasicMaterial({ transparent: true, blending: ADD, depthWrite: false, side: THREE.DoubleSide });
ringMat.color.setRGB(2.5, 1.1, 0.3);
var ring = new THREE.Mesh(new THREE.RingGeometry(0.88, 1, 48), ringMat); ring.visible = false; fx.add(ring);

/* debris */
var ND = 80;
var debris = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshBasicMaterial({ color: 0xffffff }), ND);
debris.instanceMatrix.setUsage(THREE.DynamicDrawUsage); debris.frustumCulled = false; debris.visible = false; fx.add(debris);
var dPos = new Float32Array(ND * 3), dVel = new Float32Array(ND * 3), dRot = new Float32Array(ND * 3), dSpin = new Float32Array(ND * 3), dSize = new Float32Array(ND);
var dummy = new THREE.Object3D(), tmpC = new THREE.Color();
for (var di = 0; di < ND; di++) { debris.setColorAt(di, tmpC.setRGB(1, 1, 1)); dummy.scale.setScalar(0); dummy.updateMatrix(); debris.setMatrixAt(di, dummy.matrix); }

/* smoke */
var NS = 120;
var sGeo = new THREE.InstancedBufferGeometry(); var pl = new THREE.PlaneGeometry(1, 1);
sGeo.index = pl.index; sGeo.setAttribute('position', pl.getAttribute('position'));
var sPos = new Float32Array(NS * 3), sSize = new Float32Array(NS), sLife = new Float32Array(NS).fill(2), sSeed = new Float32Array(NS);
var saPos = new THREE.InstancedBufferAttribute(sPos, 3), saSize = new THREE.InstancedBufferAttribute(sSize, 1), saLife = new THREE.InstancedBufferAttribute(sLife, 1);
saPos.setUsage(THREE.DynamicDrawUsage); saSize.setUsage(THREE.DynamicDrawUsage); saLife.setUsage(THREE.DynamicDrawUsage);
for (var si = 0; si < NS; si++) sSeed[si] = rnd();
sGeo.setAttribute('aPos', saPos); sGeo.setAttribute('aSize', saSize); sGeo.setAttribute('aLife', saLife);
sGeo.setAttribute('aSeed', new THREE.InstancedBufferAttribute(sSeed, 1)); sGeo.instanceCount = NS;
var smokeMat = new THREE.ShaderMaterial({
  uniforms: { uTex: { value: puffTex }, uTime: uTime, uFire: { value: new THREE.Vector3() }, uGlow: { value: 0 } },
  vertexShader: 'attribute vec3 aPos;attribute float aSize;attribute float aLife;attribute float aSeed;varying vec2 vUv;varying vec3 vW;varying float vL;varying float vS;void main(){vUv=position.xy+.5;vW=aPos;vL=aLife;vS=aSeed;vec4 mv=viewMatrix*vec4(aPos,1.);float c=cos(aSeed*6.28),s=sin(aSeed*6.28);mv.xy+=mat2(c,-s,s,c)*position.xy*aSize;gl_Position=projectionMatrix*mv;}',
  fragmentShader: NOISE + '\nuniform sampler2D uTex;uniform float uTime;uniform vec3 uFire;uniform float uGlow;varying vec2 vUv;varying vec3 vW;varying float vL;varying float vS;void main(){' +
  'if(vL>1.)discard;float tx=texture2D(uTex,vUv).a;float n=fbm(vec3(vUv*3.2+vS*20.,uTime*.12+vS*5.));' +
  'float e=vL*.75;float a=smoothstep(e,e+.22,tx*(.45+n*.9))*(1.-vL)*.92;if(a<.01)discard;' +
  'float d=distance(vW,uFire);float gl=uGlow*exp(-d/750.);float under=(1.-vUv.y)*.6+.4;' +
  'vec3 c=vec3(.025,.02,.017)*(.6+n)+vec3(2.2,.6,.1)*gl*under*(.35+n)+vec3(.3,.07,.015)*uGlow*.15*(1.-vL);' +
  'gl_FragColor=vec4(c,a);}',
  transparent: true, depthWrite: false
});
var smoke = new THREE.Mesh(sGeo, smokeMat); smoke.frustumCulled = false; smoke.visible = false; fx.add(smoke);
var pDelay = new Float32Array(NS), pHmax = new Float32Array(NS), pRad = new Float32Array(NS), pAng = new Float32Array(NS), pBase = new Float32Array(NS), pCap = new Uint8Array(NS);
for (var k = 0; k < NS; k++) {
  var cap = k >= 56; pCap[k] = cap ? 1 : 0;
  pDelay[k] = cap ? 0.25 + rnd() * 0.9 : rnd() * 1.0;
  pHmax[k] = cap ? 1500 + rnd() * 450 : 150 + rnd() * 1250;
  pRad[k] = cap ? 350 + rnd() * 700 : 40 + rnd() * 170;
  pAng[k] = rnd() * 6.283; pBase[k] = cap ? 380 + rnd() * 260 : 260 + rnd() * 200;
}

/* lava decal */
var lavaMat = new THREE.ShaderMaterial({
  uniforms: { uTime: uTime, uHeat: { value: 1 }, uSpread: { value: 0 }, uFade: { value: 1 } },
  vertexShader: 'varying vec2 vP;void main(){vP=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: NOISE + '\nuniform float uTime;uniform float uHeat;uniform float uSpread;uniform float uFade;varying vec2 vP;' +
  'vec2 h2(vec2 p){return fract(sin(vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3))))*43758.5453);}' +
  'vec2 vor(vec2 x){vec2 n=floor(x),f=fract(x);float d1=8.,d2=8.;for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 g=vec2(float(i),float(j));vec2 r=g+h2(n+g)-f;float d=dot(r,r);if(d<d1){d2=d1;d1=d;}else if(d<d2)d2=d;}return vec2(sqrt(d1),sqrt(d2));}' +
  'void main(){float r=length(vP);if(r>1.)discard;float n=noise(vec3(vP*3.,uTime*.25));vec2 w=vP*7.+(n-.5)*1.6;' +
  'vec2 v=vor(w);float cr=1.-smoothstep(0.,.14,v.y-v.x);vec2 v2=vor(w*2.3+7.);cr=max(cr,(1.-smoothstep(0.,.1,v2.y-v2.x))*.6*smoothstep(.7,.2,r));' +
  'float reach=1.-smoothstep(uSpread-.18,uSpread,r);cr*=reach;' +
  'float pulse=.65+.35*sin(uTime*3.+n*9.+r*8.);float h=uHeat;' +
  'vec3 lav=mix(vec3(1.6,.15,.02),vec3(4.5,1.8,.35),smoothstep(.2,1.,h*pulse));' +
  'float core=smoothstep(.4,0.,r)*h*reach*(.6+n);' +
  'float scorch=smoothstep(1.,.35,r)*smoothstep(0.,.3,uSpread)*(.55+.4*n);' +
  'vec3 c=vec3(.025,.018,.014)+lav*(cr*h*pulse+core*1.2)+vec3(.7,.1,.01)*cr*h*.5;' +
  'float a=clamp(scorch*.9+cr*h+core,0.,1.)*uFade*reach;gl_FragColor=vec4(c,a);}',
  transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2
});
var lava = new THREE.Mesh(new THREE.CircleGeometry(1, 48), lavaMat); lava.visible = false; lava.renderOrder = 2; fx.add(lava);

/* ---------- state ---------- */
var state = 0, flightT = 0, T = 0, s = 0, v = 0, D = 0, lastCast = -9, hadHit = false, hitsDone = 0;
var origin0 = new THREE.Vector3(), dir0 = new THREE.Vector3(0, 0, -1), sunPos = new THREE.Vector3();
var P = new THREE.Vector3(), N = new THREE.Vector3(0, 1, 0), AX = new THREE.Vector3(0, 1, 0), C = new THREE.Vector3();
var UA = new THREE.Vector3(), VA = new THREE.Vector3(), UN = new THREE.Vector3(), VN = new THREE.Vector3();
var tmpV = new THREE.Vector3(), tmpQ = new THREE.Quaternion(), Z = new THREE.Vector3(0, 0, 1);
var haze = null, shock = null, sunR = 20, fireR = 1, lastDist = 0;
var FL = [1, 0.7, 0.3];
function basis(n, u, w) {
  tmpV.set(Math.abs(n.y) < 0.9 ? 0 : 1, Math.abs(n.y) < 0.9 ? 1 : 0, 0);
  u.crossVectors(tmpV, n).normalize(); w.crossVectors(n, u);
}
function sm(a, b, x) { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x); }

function hideAll() {
  fx.visible = false; sun.visible = false; corona.visible = false; corona2.visible = false;
  fireball.visible = false; flashSpr.visible = false; fireGlow.visible = false; ring.visible = false;
  debris.visible = false; smoke.visible = false; lava.visible = false;
  killPts(tail); killPts(embers);
  env.lights[0].intensity = 0; env.lights[1].intensity = 0;
  if (haze) { haze.strength = 0; haze.life = 0; } if (shock) { shock.strength = 0; shock.life = 0; }
  haze = null; shock = null; state = 0;
}
hideAll();

function detonate(hit) {
  state = 2; T = 0; hitsDone = 0;
  if (hit) { P.copy(hit.pt); N.copy(hit.n); hadHit = true; } else { P.copy(sunPos); N.copy(UP); hadHit = false; }
  AX.copy(N).multiplyScalar(0.6).addScaledVector(UP, 0.4).normalize();
  basis(AX, UA, VA); basis(N, UN, VN);
  sun.visible = false; corona.visible = false; corona2.visible = false;
  fireball.visible = true; flashSpr.visible = true; fireGlow.visible = true; ring.visible = true;
  ring.position.copy(P).addScaledVector(N, 8); ring.quaternion.setFromUnitVectors(Z, N);
  debris.visible = true; smoke.visible = true;
  lava.visible = hadHit; if (hadHit) { lava.position.copy(P).addScaledVector(N, 3); lava.quaternion.setFromUnitVectors(Z, N); lava.scale.setScalar(900); }
  embers.obj.visible = hadHit;
  C.copy(P).addScaledVector(AX, 250); smokeMat.uniforms.uFire.value.copy(C);
  for (var i = 0; i < ND; i++) {
    var a = rnd() * 6.283, rr = 300 + rnd() * 1100, up = 500 + rnd() * 1300, j = i * 3;
    dPos[j] = P.x + N.x * 20; dPos[j + 1] = P.y + N.y * 20; dPos[j + 2] = P.z + N.z * 20;
    var ca = Math.cos(a) * rr, sa = Math.sin(a) * rr;
    dVel[j] = UA.x * ca + VA.x * sa + AX.x * up; dVel[j + 1] = UA.y * ca + VA.y * sa + AX.y * up; dVel[j + 2] = UA.z * ca + VA.z * sa + AX.z * up;
    dRot[j] = rnd() * 6; dRot[j + 1] = rnd() * 6; dRot[j + 2] = rnd() * 6;
    dSpin[j] = (rnd() - 0.5) * 8; dSpin[j + 1] = (rnd() - 0.5) * 8; dSpin[j + 2] = (rnd() - 0.5) * 8;
    dSize[i] = 12 + rnd() * 38;
  }
  env.shake(1, 0.9); env.flash(FL, 0.45, 0.12);
  env.hitTargets(C, 900, 1, AX);
  shock = env.distort(P, 100, 0.9, 2.2);
}

function updFlight(dt) {
  flightT += dt;
  v += 1900 * dt; s += v * dt;
  sunR = 20 + 100 * sm(0, 0.55, flightT);
  sunPos.copy(origin0).addScaledVector(dir0, s);
  sun.position.copy(sunPos); sun.scale.setScalar(sunR); animSun(sun, flightT * 1.5);
  corona.position.copy(sunPos); corona.scale.setScalar(sunR * (2.6 + 0.2 * Math.sin(flightT * 9)));
  corona2.position.copy(sunPos); corona2.scale.setScalar(sunR * 6);
  /* tail */
  tail.acc += dt * 260; var cnt = tail.acc | 0; tail.acc -= cnt;
  for (var i = 0; i < cnt; i++) {
    var rr = sunR * 0.6;
    emitPt(tail, sunPos.x - dir0.x * sunR * 0.6 + (rnd() - 0.5) * rr, sunPos.y - dir0.y * sunR * 0.6 + (rnd() - 0.5) * rr, sunPos.z - dir0.z * sunR * 0.6 + (rnd() - 0.5) * rr,
      -dir0.x * 150 + (rnd() - 0.5) * 120, -dir0.y * 150 + (rnd() - 0.5) * 120, -dir0.z * 150 + (rnd() - 0.5) * 120, 0.9 + rnd() * 0.8);
  }
  /* heat haze */
  if (!haze || haze.life <= 0.05) haze = env.distort(sunPos, sunR * 4, 0.5, 0.4);
  haze.pos.copy(sunPos); haze.radius = sunR * 4; haze.strength = 0.5; haze.life = 0.4;
  var L0 = env.lights[0], L1 = env.lights[1], f = 0.85 + 0.15 * Math.sin(flightT * 40) + 0.1 * Math.sin(flightT * 17);
  L0.position.copy(sunPos); L0.color.setRGB(1, 0.55, 0.2); L0.intensity = 4e6 * (sunR / 120) * f; L0.distance = 4500; L0.decay = 2;
  L1.position.copy(sunPos).addScaledVector(dir0, -500); L1.color.setRGB(1, 0.3, 0.08); L1.intensity = 1.2e6 * (sunR / 120); L1.distance = 3500; L1.decay = 2;
  if (s >= D - sunR * 0.6) detonate(hadHit ? { pt: P, n: N } : null);
}

function updImpact(dt) {
  T += dt;
  var L0 = env.lights[0], L1 = env.lights[1], fl = 0.8 + 0.2 * Math.sin(T * 47) * Math.sin(T * 13 + 1) + 0.1 * Math.sin(T * 91);
  /* fireball */
  if (T < 2.8) {
    fireR = 800 * (1 - Math.exp(-T * 5)) + 20;
    fireball.position.copy(P).addScaledVector(AX, fireR * 0.4); fireball.scale.setScalar(fireR);
    fireMat.uniforms.uAge.value = T; fireMat.uniforms.uFade.value = 1 - sm(0.8, 2.8, T);
    flashSpr.position.copy(P).addScaledVector(AX, fireR * 0.4); flashSpr.scale.setScalar(fireR * 2.2); flashSpr.material.opacity = Math.exp(-T * 9);
    fireGlow.position.copy(flashSpr.position); fireGlow.scale.setScalar(fireR * 3.5); fireGlow.material.opacity = 0.7 * (1 - sm(0.2, 2.2, T));
  } else if (fireball.visible) { fireball.visible = false; flashSpr.visible = false; fireGlow.visible = false; }
  /* ring + distortion */
  if (T < 2.6) {
    var rr = 2800 * (1 - Math.exp(-T * 1.8)) + 10;
    ring.scale.setScalar(rr); ringMat.opacity = Math.pow(1 - T / 2.6, 1.5);
    if (shock && T < 2.1) { shock.pos.copy(P); shock.radius = rr * 0.7; shock.strength = 0.9 * (1 - T / 2.1); shock.life = Math.max(shock.life, 0.1); }
  } else if (ring.visible) ring.visible = false;
  /* light */
  var a0 = 1 - sm(0.2, 3.2, T), a1 = 1 - sm(0.5, 5.5, T);
  L0.position.copy(C); L0.color.setRGB(1, 0.6, 0.22); L0.intensity = 9e6 * a0 * fl * Math.exp(-T * 0.2); L0.distance = 6000; L0.decay = 2;
  L1.position.copy(P).addScaledVector(N, 250); L1.color.setRGB(1, 0.25, 0.04); L1.intensity = 3e6 * a1 * (0.85 + 0.15 * Math.sin(T * 5 + 2)); L1.distance = 4000; L1.decay = 2;
  /* repeated damage */
  if (T < 1.0 && T > (hitsDone + 1) * 0.25 - 0.25 && hitsDone < 4) { hitsDone++; env.hitTargets(C, 900, 0.3, null); }
  /* smoke */
  var su = smokeMat.uniforms; su.uGlow.value = 1.6 * (1 - sm(0.3, 5.5, T)) + 0.15;
  for (var i = 0; i < NS; i++) {
    var a = T - pDelay[i], j = i * 3;
    if (a < 0 || a > 5.6) { sLife[i] = 2; sSize[i] = 0; continue; }
    var f = a / 5.6, h, rad;
    if (pCap[i]) { h = pHmax[i] * (1 - Math.exp(-a * 0.95)); rad = pRad[i] * (1 - Math.exp(-a * 0.8)); }
    else { h = pHmax[i] * (1 - Math.exp(-a * 1.3)); rad = pRad[i] * (1 + a * 0.25); }
    var ang = pAng[i] + a * (pCap[i] ? 0.22 : 0.4), c = Math.cos(ang) * rad, sn = Math.sin(ang) * rad;
    sPos[j] = P.x + AX.x * h + UA.x * c + VA.x * sn; sPos[j + 1] = P.y + AX.y * h + UA.y * c + VA.y * sn; sPos[j + 2] = P.z + AX.z * h + UA.z * c + VA.z * sn;
    sSize[i] = pBase[i] * (0.5 + f * 1.3) * Math.min(1, a * 3); sLife[i] = f;
  }
  saPos.needsUpdate = true; saSize.needsUpdate = true; saLife.needsUpdate = true;
  /* debris */
  if (T < 4.2) {
    var heat = Math.exp(-T * 0.9);
    for (var d = 0; d < ND; d++) {
      var q = d * 3;
      dVel[q + 1] -= 1200 * dt * 0; // gravity applied along world down below
      dVel[q] += 0; dVel[q + 2] += 0;
      dVel[q + 1] -= 1200 * dt;
      dPos[q] += dVel[q] * dt; dPos[q + 1] += dVel[q + 1] * dt; dPos[q + 2] += dVel[q + 2] * dt;
      dRot[q] += dSpin[q] * dt; dRot[q + 1] += dSpin[q + 1] * dt; dRot[q + 2] += dSpin[q + 2] * dt;
      dummy.position.set(dPos[q], dPos[q + 1], dPos[q + 2]); dummy.rotation.set(dRot[q], dRot[q + 1], dRot[q + 2]);
      dummy.scale.setScalar(dSize[d] * (1 - sm(3.6, 4.2, T)));
      dummy.updateMatrix(); debris.setMatrixAt(d, dummy.matrix);
      var hh = heat * (0.6 + 0.4 * ((d * 7) % 10) / 10);
      debris.setColorAt(d, tmpC.setRGB(0.05 + 3.5 * hh, 0.03 + 1.1 * hh * hh, 0.02 + 0.15 * hh * hh * hh));
    }
    debris.instanceMatrix.needsUpdate = true; debris.instanceColor.needsUpdate = true;
  } else if (debris.visible) debris.visible = false;
  /* lava + embers */
  if (hadHit) {
    var lu = lavaMat.uniforms;
    lu.uSpread.value = 1.15 * (1 - Math.exp(-T * 2.2)); lu.uHeat.value = Math.pow(Math.max(0, 1 - T / 5), 1.5); lu.uFade.value = 1 - sm(5.2, 6.9, T);
    if (T < 4.5) {
      embers.acc += dt * 45; var n = embers.acc | 0; embers.acc -= n;
      for (var e = 0; e < n; e++) {
        var ra = rnd() * 6.283, rd = Math.sqrt(rnd()) * 750 * Math.min(1, lu.uSpread.value), cx = Math.cos(ra) * rd, cz = Math.sin(ra) * rd;
        emitPt(embers, P.x + N.x * 6 + UN.x * cx + VN.x * cz, P.y + N.y * 6 + UN.y * cx + VN.y * cz, P.z + N.z * 6 + UN.z * cx + VN.z * cz,
          N.x * (120 + rnd() * 260) + (rnd() - 0.5) * 120, N.y * (120 + rnd() * 260) + (rnd() - 0.5) * 120, N.z * (120 + rnd() * 260) + (rnd() - 0.5) * 120, 1.4 + rnd() * 1.8);
      }
    }
    stepPts(embers, dt, 0.6, 60);
  }
  if (T > 7.0) hideAll();
}

var spell = {
  held: held,
  cast: function (origin, dir) {
    if (env.time - lastCast < 0.6) return;
    lastCast = env.time;
    if (state) { hideAll(); }
    origin0.copy(origin); dir0.copy(dir).normalize();
    var hit = env.raycast(origin0, dir0, 4500);
    if (hit) { P.copy(hit.point); N.copy(hit.normal); D = hit.dist; hadHit = true; } else { D = 4500; hadHit = false; }
    state = 1; flightT = 0; s = 0; v = 900; fx.visible = true;
    sun.visible = true; corona.visible = true; corona2.visible = true; tail.obj.visible = true;
    sunPos.copy(origin0); haze = null;
    env.shake(0.15, 0.25);
  },
  update: function (dt, t) {
    uTime.value = t;
    heldSun.rotation.y = t * 0.6; animSun(heldSun, t * 1.5);
    var pu = 1 + 0.08 * Math.sin(t * 5); heldGlow.scale.setScalar(0.24 * pu); heldGlow2.scale.setScalar(0.5 * pu);
    if (!state) return;
    if (state === 1) updFlight(dt); else updImpact(dt);
    if (state) stepPts(tail, dt, 1.5, 150);
  },
  dispose: function () {
    hideAll(); scene.remove(fx);
    fx.traverse(function (o) { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
    glowTex.dispose(); puffTex.dispose();
  }
};
return spell;
}
});
})();
