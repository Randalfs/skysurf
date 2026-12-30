(() => {
'use strict';
const $ = id => document.getElementById(id);
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
let loading = false; THREE.DefaultLoadingManager.onStart = () => { loading = true; }; THREE.DefaultLoadingManager.onProgress = (url, here, all) => { loading = here < all; }; /* pictures on their way, see warm() */
let qScale = 1, qMode = localStorage.getItem('skysurf_q') || 'auto', pixelK = 1;
const basePR = () => Math.min(devicePixelRatio, matchMedia('(pointer: coarse)').matches ? 1.25 : 2) * qScale / pixelK;
renderer.setPixelRatio(basePR());
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(74, 1, 4, 60000);
camera.rotation.order = 'YXZ';
const weaponScene = new THREE.Scene(), weaponCam = new THREE.PerspectiveCamera(58, 1, 0.01, 30);
let rampMat, rimMat, rampGeo, rimGeo, scen = {}, islandsGroup = new THREE.Group(), cloudsGroup = new THREE.Group();
const ringMats = [], finishMats = []; let ringMesh = null;
const outlineMat = new THREE.MeshBasicMaterial({ color: 0x1b0f3a, side: THREE.BackSide });
let rampMeshRef = null;
const slabMat = new THREE.MeshStandardMaterial({ color: 0x3b2a73, roughness: .75, metalness: .15, side: THREE.DoubleSide });
const slabPos = [];
const post = (() => {
  const DEF = { paint: 0, paintScale: 1, paintOutline: 1, rays: .6, bloom: .4, bloomThreshold: .75, saturation: 1.1, contrast: 1.05, exposure: 1.15, tint: [1, 1, 1], lift: [0, 0, 0], vignette: .28, grain: .03, aberration: 0, scanlines: 0, speedBlur: .3, tm: 1 };
  const P = JSON.parse(JSON.stringify(DEF));
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 2, 0, 0, 2], 2));
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), psc = new THREE.Scene(), quad = new THREE.Mesh(geo, null);
  quad.frustumCulled = false; psc.add(quad);
  const vs = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
  const mk = (fs, u) => new THREE.ShaderMaterial({ vertexShader: vs, fragmentShader: fs, uniforms: u, depthTest: false, depthWrite: false });
  const mBright = mk('varying vec2 vUv;uniform sampler2D t;uniform float thr;vec3 sn(vec3 c){if(!(c.r<1e4&&c.g<1e4&&c.b<1e4))return vec3(16.);return clamp(c,0.,16.);}void main(){vec3 c=sn(texture2D(t,vUv).rgb);float l=max(max(c.r,c.g),c.b);gl_FragColor=vec4(c*max(l-thr,0.)/max(l,1e-4),1.);}', { t: { value: null }, thr: { value: .75 } });
  const mDown = mk('varying vec2 vUv;uniform sampler2D t;uniform vec2 px;void main(){vec3 c=texture2D(t,vUv+px*vec2(-1.,-1.)).rgb+texture2D(t,vUv+px*vec2(1.,-1.)).rgb+texture2D(t,vUv+px*vec2(-1.,1.)).rgb+texture2D(t,vUv+px*vec2(1.,1.)).rgb;gl_FragColor=vec4(c*.25,1.);}', { t: { value: null }, px: { value: new THREE.Vector2() } });
  const mBlur = mk('varying vec2 vUv;uniform sampler2D t;uniform vec2 dir;void main(){vec3 c=texture2D(t,vUv).rgb*.2270270270;c+=(texture2D(t,vUv+dir*1.3846153846).rgb+texture2D(t,vUv-dir*1.3846153846).rgb)*.3162162162;c+=(texture2D(t,vUv+dir*3.2307692308).rgb+texture2D(t,vUv-dir*3.2307692308).rgb)*.0702702703;gl_FragColor=vec4(c,1.);}', { t: { value: null }, dir: { value: new THREE.Vector2() } });
  const mComp = mk(`varying vec2 vUv;uniform sampler2D tS,tB0,tB1,tB2,tB3;uniform vec2 res;uniform float bloom,sat,con,exposure,vig,grain,aber,scan,time,speed,tm;uniform vec3 tint,lift;uniform vec4 dst[4];uniform float dstN,aspect;uniform vec4 flashC;uniform vec2 sunUv;uniform float rays;uniform vec3 rayCol;
float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
vec3 sn(vec3 c){if(!(c.r<1e4&&c.g<1e4&&c.b<1e4))return vec3(16.);return clamp(c,0.,16.);}
vec3 aces(vec3 x){const float a=2.51,b=.03,c=2.43,d=.59,e=.14;return clamp((x*(a*x+b))/(x*(c*x+d)+e),0.,1.);}
void main(){vec2 uv=vUv;
for(int k=0;k<4;k++){if(float(k)>=dstN)break;vec2 dd=(uv-dst[k].xy)*vec2(aspect,1.);float R=dst[k].z,len=length(dd);if(len<R){float q=len/R;float f=(1.-q);float pull=dst[k].w*f*f;float rip=sin(q*14.-time*6.)*dst[k].w*.02*f;uv-=(dd/max(len,1e-4))*vec2(1./aspect,1.)*(pull*R*.9+rip);}}
vec2 d=uv-.5;float r2=dot(d,d);vec2 off=d*(aber*r2*4.);vec2 sb=d*speed*.07;vec3 col=vec3(0.);
if(speed<.02&&aber<.0004){col=texture2D(tS,uv).rgb;}else{for(int i=0;i<4;i++){float t=float(i)/3.;vec2 u=uv-sb*t;col.r+=texture2D(tS,u+off).r;col.g+=texture2D(tS,u).g;col.b+=texture2D(tS,u-off).b;}col/=4.;}
vec3 b=texture2D(tB0,uv).rgb*.5+texture2D(tB1,uv).rgb*.8+texture2D(tB2,uv).rgb+texture2D(tB3,uv).rgb*1.2;
col=sn(col);b=sn(b);col+=b*bloom*.3;
float fall=clamp(1.-length(sunUv-uv)*.7,0.,1.);if(rays>0.&&fall>0.){vec2 dl=(sunUv-uv)/14.;vec2 su=uv;float il=1.,acc=0.;for(int i=0;i<14;i++){su+=dl;acc+=dot(texture2D(tB0,su).rgb,vec3(.33))*il;il*=.9;}acc*=1.7;col+=rayCol*acc*rays*.045*fall;}
col*=exposure;
if(tm>1.5)col=col/(1.+col);else if(tm>.5)col=aces(col);else col=clamp(col,0.,1.);
col=pow(col,vec3(1./2.2));
col=col*tint+lift;
float l=dot(col,vec3(.299,.587,.114));col=mix(vec3(l),col,sat);col=(col-.5)*con+.5;
col*=1.-vig*smoothstep(.3,.95,length(d)*1.45);
col+=(hash(uv*res+time)-.5)*grain;
col*=1.-scan*.45*(.5+.5*sin(uv.y*res.y*3.14159));
col+=flashC.rgb*flashC.a;col+=(fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))-.5)/255.;
gl_FragColor=vec4(clamp(col,0.,1.),1.);}`, { tS: { value: null }, tB0: { value: null }, tB1: { value: null }, tB2: { value: null }, tB3: { value: null }, res: { value: new THREE.Vector2(1, 1) }, bloom: { value: 0 }, sat: { value: 1 }, con: { value: 1 }, exposure: { value: 1 }, vig: { value: 0 }, grain: { value: 0 }, aber: { value: 0 }, scan: { value: 0 }, time: { value: 0 }, speed: { value: 0 }, tm: { value: 1 }, tint: { value: new THREE.Vector3(1, 1, 1) }, lift: { value: new THREE.Vector3() }, dst: { value: [new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4(), new THREE.Vector4()] }, dstN: { value: 0 }, aspect: { value: 1 }, flashC: { value: new THREE.Vector4() }, sunUv: { value: new THREE.Vector2(.5, .5) }, rays: { value: 0 }, rayCol: { value: new THREE.Vector3(1, .85, .6) } });

  const mPaint = mk(`varying vec2 vUv;uniform sampler2D t;uniform vec2 res;uniform float str,sc,outl,time;
float lum(vec3 c){return dot(c,vec3(.299,.587,.114));}
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
void main(){vec2 px=1./res;float ss=sc*max(res.y/900.,.6);vec2 fp=vUv*res;
float g=1.5*ss;vec2 e=px*g;
float l00=lum(texture2D(t,vUv+e*vec2(-1,-1)).rgb),l10=lum(texture2D(t,vUv+e*vec2(0,-1)).rgb),l20=lum(texture2D(t,vUv+e*vec2(1,-1)).rgb);
float l01=lum(texture2D(t,vUv+e*vec2(-1,0)).rgb),l21=lum(texture2D(t,vUv+e*vec2(1,0)).rgb);
float l02=lum(texture2D(t,vUv+e*vec2(-1,1)).rgb),l12=lum(texture2D(t,vUv+e*vec2(0,1)).rgb),l22=lum(texture2D(t,vUv+e*vec2(1,1)).rgb);
float gx=(l20+2.*l21+l22)-(l00+2.*l01+l02),gy=(l02+2.*l12+l22)-(l00+2.*l10+l20);
float mag=length(vec2(gx,gy));
float ang=mix(vn(fp/(60.*ss))*6.2832,atan(gy,gx)+1.5708,smoothstep(.04,.25,mag));
vec2 T=vec2(cos(ang),sin(ang)),N=vec2(-T.y,T.x);
float R=4.*ss;vec3 best=vec3(0.);float bv=1e9;vec3 c0=texture2D(t,vUv).rgb;
for(int k=0;k<4;k++){float sx=(k==0||k==2)?-1.:1.,sy=(k<2)?-1.:1.;vec3 m=vec3(0.);float m2=0.;
for(int i=0;i<2;i++)for(int j=0;j<2;j++){float a=(float(i)+1.)*.5*R,b=(float(j)+1.)*.5*R;vec2 o=(T*sx*a+N*sy*b)*px;vec3 c=texture2D(t,vUv+o).rgb;m+=c;m2+=lum(c)*lum(c);}
m*=.25;float v=m2*.25-lum(m)*lum(m);if(v<bv){bv=v;best=m;}}
vec3 col=mix(c0,best,.5+.5*str);
vec2 q=vec2(dot(fp,T),dot(fp,N));
float n1=vn(vec2(q.x/(9.*ss),q.y/(2.2*ss)));float n2=vn(vec2(q.x/(9.*ss),(q.y+1.6*ss)/(2.2*ss)));
float bump=(n1-n2)*2.;
col*=1.+((n1-.5)*.28+bump*.14)*str;
col+=vec3(1.,.95,.8)*max(bump,0.)*.05*str;
float cl=lum(col);col=mix(vec3(cl),col,1.+.28*str);
col*=1.+((sin(fp.x*1.3/ss)*sin(fp.y*1.3/ss))*.03+(h21(floor(fp/ss))-.5)*.03)*str;
float ed=smoothstep(.22,.7,mag)*outl*str;col=mix(col,vec3(.03,.06,.2),ed*.75);
gl_FragColor=vec4(clamp(col,0.,1.),1.);}`, { t: { value: null }, res: { value: new THREE.Vector2(1, 1) }, str: { value: 0 }, sc: { value: 1 }, outl: { value: 1 }, time: { value: 0 } });
  const opt = { type: THREE.HalfFloatType };
  let rt = null, rtP = null, bl = [], tmp = [], W = 2, H = 2;
  return {
    get rt() { return rt; }, P, U: mComp.uniforms,
    set(o) { for (const k in o) { if (k === 'tint' || k === 'lift') P[k] = o[k].slice(); else P[k] = o[k]; } },
    reset() { Object.assign(P, JSON.parse(JSON.stringify(DEF))); },
    resize() {
      const v = new THREE.Vector2(); renderer.getDrawingBufferSize(v); const nW = Math.max(2, v.x | 0), nH = Math.max(2, v.y | 0);
      if (rt && nW === W && nH === H) return;
      W = nW; H = nH;
      if (rt) { rt.dispose(); bl.concat(tmp).forEach(t => t.dispose()); }
      if (rtP) { rtP.dispose(); rtP = null; }
      rt = new THREE.WebGLRenderTarget(W, H, { ...opt, samples: W * H > 2400000 ? 2 : 4 });
      bl = []; tmp = [];
      for (let i = 0; i < 4; i++) { const w = Math.max(2, W >> (i + 1)), h = Math.max(2, H >> (i + 1)); bl.push(new THREE.WebGLRenderTarget(w, h, { ...opt, depthBuffer: false })); tmp.push(new THREE.WebGLRenderTarget(w, h, { ...opt, depthBuffer: false })); }
      mComp.uniforms.res.value.set(W, H);
    },
    warm() { /* its own shaders */
      const c = (m, t) => { quad.material = m; renderer.setRenderTarget(t); return renderer.compileAsync(psc, cam); }, L = [mBright, mDown, mBlur].map(m => c(m, bl[0])).concat(P.paint > .001 ? [c(mComp, rt), c(mPaint, null)] : c(mComp, null)); renderer.setRenderTarget(null); return Promise.all(L);
    },
    run(time, speed) {
      const pass = (m, target) => { quad.material = m; renderer.setRenderTarget(target); renderer.render(psc, cam); };
      if (P.bloom > 0 || P.rays > 0) {
      mBright.uniforms.t.value = rt.texture; mBright.uniforms.thr.value = P.bloomThreshold; pass(mBright, bl[0]);
      for (let i = 1; i < 4; i++) { mDown.uniforms.t.value = bl[i - 1].texture; mDown.uniforms.px.value.set(.5 / bl[i - 1].width, .5 / bl[i - 1].height); pass(mDown, bl[i]); }
      for (let i = 0; i < 4; i++) {
        mBlur.uniforms.t.value = bl[i].texture; mBlur.uniforms.dir.value.set(1 / bl[i].width, 0); pass(mBlur, tmp[i]);
        mBlur.uniforms.t.value = tmp[i].texture; mBlur.uniforms.dir.value.set(0, 1 / bl[i].height); pass(mBlur, bl[i]);
      }
      }
      const u = mComp.uniforms;
      u.tS.value = rt.texture; u.tB0.value = bl[0].texture; u.tB1.value = bl[1].texture; u.tB2.value = bl[2].texture; u.tB3.value = bl[3].texture;
      u.bloom.value = P.bloom; u.sat.value = P.saturation; u.con.value = P.contrast; u.exposure.value = P.exposure; u.vig.value = P.vignette; u.grain.value = P.grain;
      u.aber.value = P.aberration; u.scan.value = P.scanlines; u.time.value = time % 100; u.speed.value = speed * P.speedBlur; u.tm.value = P.tm;
      u.rays.value = P.rays; u.tint.value.set(...P.tint); u.lift.value.set(...P.lift);
      if (P.paint > 0.001) {
        if (!rtP) rtP = new THREE.WebGLRenderTarget(W, H, { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
        pass(mComp, rtP);
        const pu = mPaint.uniforms; pu.t.value = rtP.texture; pu.res.value.set(W, H); pu.str.value = Math.min(1, P.paint); pu.sc.value = P.paintScale; pu.outl.value = P.paintOutline; pu.time.value = time % 100;
        pass(mPaint, null);
      } else {
        if (rtP) { rtP.dispose(); rtP = null; }
        pass(mComp, null);
      }
    }
  };
})();


// =====================================================================
// PHYSICS — ported from Valve's Source SDK 2013 gamemovement.cpp, with the
// cvars used by CS:GO surf servers. 1 world unit = 1 Source unit.
// =====================================================================
const R = 16;                 // player hull half-width (32 wide); sphere center = feet + 16
const EYE = 48;               // eye is 64 above feet => 48 above sphere center
const GRAV = 800;             // sv_gravity
const MAXSPEED = 250;         // knife/surf maxspeed (wishspeed clamp)
const AIRCAP = 30;            // GetAirSpeedCap()
const AIRACCEL = 150;         // sv_airaccelerate (surf servers)
const GROUNDACCEL = 10;       // sv_accelerate
const FRICTION = 4, STOPSPEED = 80; // sv_friction, sv_stopspeed
const MAXVEL = 3500;          // sv_maxvelocity (surf servers)
const WALKABLE = 0.7;         // normal.z >= 0.7 => standable; below => surf ramp
const NON_JUMP_VEL = 140;     // moving up faster than this => never "on ground"
const DT = 1 / 128;           // 128 tick, the standard for surf servers

// =====================================================================
// MAPS
// =====================================================================
const MAPS = [
  { id: 'pipe', name: 'HALFPIPE', diff: 'Beginner', mode: 'pipe', N: 520, slope: .15, turn: [.35, .2], ang: 50, W: 1300, G: 0, L: 15, seed: 7, hemi: 1.0, sun: 2.4,
    pal: [0x2de2e6, 0xff3cac, 0xffb347, 0x9b6bff, 0x3d9bff], sky: { top: [.16, .42, .9], mid: [1, .78, .66], bot: [.55, .36, .75] } },
  { id: 'sunset', name: 'SUNSET DRIFT', diff: 'Medium', mode: 'alt', N: 600, slope: .17, turn: [.6, .35], ang: 52, W: 1150, G: 0, L: 13, overlap: 6, seed: 21, hemi: 1.1, sun: 2.3,
    pal: [0xff8fd0, 0x8ff0ff, 0xfff08a, 0xb9a0ff, 0x9dffb5], sky: { top: [.4, .7, 1], mid: [1, .85, .95], bot: [.8, .7, 1] } },
  { id: 'neon', name: 'NEON NIGHT', diff: 'Hard', mode: 'alt', N: 760, slope: .2, turn: [1.0, .55], ang: 57, W: 950, G: 0, L: 10, overlap: 4, seed: 99, hemi: .55, sun: .9,
    pal: [0x00fff0, 0xff2bd6, 0xb6ff00, 0x7a5cff, 0xff6a00], sky: { top: [.02, 0, .14], mid: [.4, .06, .5], bot: [.06, 0, .2] } }
].concat(window.SkyMaps || []);  /* extra maps: maps/*.js push { id, name, diff, N, W, G, ang, L, pal, sky, hemi, sun, makePath(api), build(api), start:{i,s}, rings:[i...] } */
let MAP = MAPS.find(m => m.id === localStorage.getItem('skysurf_map')) || MAPS[0];
scene.fog = new THREE.Fog(new THREE.Color().setRGB(...MAP.sky.mid, THREE.SRGBColorSpace), 6000, 26000);
const rings = [];

// ---------- course ----------
/* Everything that depends on the map is made by the functions called lay...(). changeMap() runs them again for another map, so the page never has to be loaded
   again for that (it would end full screen). What they put into the world goes through lay(), which remembers it, so that it can be taken away and freed. */
const DS = 170, path = [], palette = [], tris = [], trackThings = [];
let N, G, W, ANG, L, FINISH0;
const lay = o => { scene.add(o); trackThings.push(o); return o; };
const nest = (o, put) => put(new THREE.Group()).add(o); /* some worlds take everything instanced that stands directly in the scene for a piece of theirs and build around it: rings and drones get a group */
function layPath() {
N = MAP.N; G = MAP.G; W = MAP.W; ANG = MAP.ang * Math.PI / 180; L = MAP.L; FINISH0 = N - 10; path.length = 0;
if (MAP.makePath) { const pp = MAP.makePath({ N, DS, FINISH0 }); for (const q of pp) path.push(q); if (path.length !== N + 1 || path.some(q => !q || !q.p || !q.f || !q.r || typeof q.th !== 'number')) throw new Error('makePath must return N+1 frames {p,th,f,r}'); }
else {
  let x = 0, y = 0, z = 0;
  for (let i = 0; i <= N; i++) {
    const t = Math.max(0, Math.min(i, N - 10) - 4);
    const th = MAP.turn[0] * Math.sin(t * 0.05) * Math.min(1, t / 20) + MAP.turn[1] * Math.sin(t * 0.019 + 1.2) * Math.min(1, t / 30);
    const f = [Math.sin(th), 0, -Math.cos(th)], r = [Math.cos(th), 0, Math.sin(th)];
    path.push({ p: [x, y, z], th, f, r });
    x += f[0] * DS; z += f[2] * DS;
    if (i < FINISH0) y -= DS * MAP.slope;
  }
}
palette.length = 0; MAP.pal.forEach(h => palette.push(new THREE.Color(h)));
}
layPath();
function addTri(a, b, c) {
  const cx = (a[0] + b[0] + c[0]) / 3, cy = (a[1] + b[1] + c[1]) / 3, cz = (a[2] + b[2] + c[2]) / 3;
  let r = 0;
  for (const v of [a, b, c]) r = Math.max(r, Math.hypot(v[0] - cx, v[1] - cy, v[2] - cz));
  tris.push({ a, b, c, cx, cy, cz, r });
}
const rampPt = (i, s, t, o) => {  /* o (optional, custom maps): { w, ang (deg), g, y, lat } */
  const q = path[i], w = o && o.w || W, an = o && o.ang != null ? o.ang * Math.PI / 180 : ANG, g0 = o && o.g != null ? o.g : G;
  const lat = (o && o.lat || 0) + s * (g0 + w * Math.cos(an) * t), h = (o && o.y || 0) + w * Math.sin(an) * t;
  return [q.p[0] + q.r[0] * lat, q.p[1] + h, q.p[2] + q.r[2] * lat];
};
const TILE_STEPS = 7, rampTileId = [], rampTileX = []; let tileSerial = 0;  /* each ramp is split into whole, roughly square tiles so a theme can give every tile its own design */
const rampPos = [], rampCol = [], rampUV = [], rimPos = [], rimCol = [], rampK = [], rampT = [], rimK = [];
function pushQuad(arrP, arrC, arrUV, a, b, c, d, ca, cb, cc, cd, uvs) {
  for (const [v, col, u] of [[a, ca, 0], [b, cb, 1], [c, cc, 2], [a, ca, 0], [c, cc, 2], [d, cd, 3]]) {
    arrP.push(...v); arrC.push(col.r, col.g, col.b);
    if (arrUV) arrUV.push(...uvs[u]);
  }
}
const RAMPS = []; /* every ramp, so that a rider can be put back on one */
function addRamp(k, s, i0, i1, o) {
  RAMPS.push({ s, i0, i1, o });
  const base = palette[k % palette.length];
  const cin = base.clone().multiplyScalar(0.7), cout = base.clone().multiplyScalar(1.15);
  const rc = base.clone().lerp(new THREE.Color(1, 1, 1), 0.55);
  const nT = Math.max(1, Math.round((i1 - i0) / TILE_STEPS)), tB = j => i0 + Math.round(j * (i1 - i0) / nT), t0id = tileSerial; tileSerial += nT;
  for (let i = i0, tj = 0; i < i1; i++) {
    while (tj < nT - 1 && i >= tB(tj + 1)) tj++;
    { const b0 = tB(tj), bl = tB(tj + 1) - b0; let x0 = (i - b0) / bl, x1 = (i + 1 - b0) / bl; if (s > 0) { x0 = 1 - x0; x1 = 1 - x1; } /* pictures read left to right from the track on both sides */
      for (let q = 0; q < 6; q++) rampTileId.push(t0id + tj); rampTileX.push(x0, x0, x1, x0, x1, x1); }
    const a = rampPt(i, s, 0, o), b = rampPt(i, s, 1, o), c = rampPt(i + 1, s, 1, o), d = rampPt(i + 1, s, 0, o);
    pushQuad(rampPos, rampCol, rampUV, a, b, c, d, cin, cout, cout, cin, [[0, i * 0.3], [1, i * 0.3], [1, i * 0.3 + 0.3], [0, i * 0.3 + 0.3]]);
    rampK.push(k, k, k, k, k, k); rampT.push(0, 1, 1, 0, 1, 0);
    { const r0 = slabRow(i, s, o), r1 = slabRow(i + 1, s, o); slabQuad(r0.bi, r0.bo, r1.bo, r1.bi); slabQuad(r0.o, r1.o, r1.bo, r0.bo); slabQuad(r0.i, r0.bi, r1.bi, r1.i); }
    if (i === i0 || i === i1 - 1) { const rr = slabRow(i === i0 ? i0 : i1, s, o); slabQuad(rr.i, rr.o, rr.bo, rr.bi); } /* close the thin end caps of the slab so the tile isn't see-through */
    addTri(a, b, c); addTri(a, c, d);
    const e = 0.02;
    for (const [t0, t1] of [[0, e], [1 - e, 1]]) {
      const p = (ii, t) => { const v = rampPt(ii, s, t, o); return [v[0], v[1] + 3, v[2]]; };
      pushQuad(rimPos, rimCol, null, p(i, t0), p(i, t1), p(i + 1, t1), p(i + 1, t0), rc, rc, rc, rc); rimK.push(k, k, k, k, k, k);
    }
  }
}
const SLAB_T = 90;
function slabRow(i, s, o) {
  const inn = rampPt(i, s, 0, o), out = rampPt(i, s, 1, o), f = path[i].f;
  let cx = out[0] - inn[0], cy = out[1] - inn[1], cz = out[2] - inn[2]; const cl = Math.hypot(cx, cy, cz); cx /= cl; cy /= cl; cz /= cl;
  let nx = f[1] * cz - f[2] * cy, ny = f[2] * cx - f[0] * cz, nz = f[0] * cy - f[1] * cx; if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
  const nl = Math.hypot(nx, ny, nz); nx /= nl; ny /= nl; nz /= nl;
  return { i: inn, o: out, bi: [inn[0] - nx * SLAB_T, inn[1] - ny * SLAB_T, inn[2] - nz * SLAB_T], bo: [out[0] - nx * SLAB_T, out[1] - ny * SLAB_T, out[2] - nz * SLAB_T] };
}
function slabQuad(a, b, c, d) { for (const v of [a, b, c, a, c, d]) slabPos.push(v[0], v[1], v[2]); }
const checkpoints = [];
function layCourse() {
for (const a of [tris, RAMPS, checkpoints, finishMats, rampTileId, rampTileX, rampPos, rampCol, rampUV, rimPos, rimCol, rampK, rampT, rimK, slabPos]) a.length = 0; tileSerial = 0;
if (MAP.build) MAP.build({ path, N, FINISH0, DS, W, G, ANG, L, addRamp, rampPt, addTri, platform: (pts, color) => platformMesh(pts, color), checkpoints, palette, THREE, scene, add: lay });
else if (MAP.mode === 'pipe') {
  for (let k = 0; k * L < FINISH0; k++) { const i0 = k * L, i1 = Math.min(i0 + L, FINISH0); addRamp(k, -1, i0, i1); addRamp(k, 1, i0, i1); }
  for (let i = 50, n = 0; i < FINISH0 - 8; i += 50, n++) checkpoints.push({ i, s: n % 2 ? 1 : -1 });
} else {
  for (let k = 0; ; k++) {
    const i0 = k * L;
    if (i0 >= FINISH0 - 2) break;
    const s = k % 2 === 0 ? -1 : 1;
    addRamp(k, s, i0, Math.min(i0 + L + MAP.overlap, FINISH0));
    if (k > 0 && k % 5 === 0) checkpoints.push({ i: i0 + 2, s, k });
  }
}
{ const ok = checkpoints.filter(cp => cp && Number.isInteger(cp.i) && cp.i >= 0 && cp.i <= N).sort((a, b) => a.i - b.i); checkpoints.length = 0; checkpoints.push(...ok); }
}
layCourse();
function platformMesh(pts, color) {
  const [a, b, c, d] = pts, col = new THREE.Color(color), pos = [], cl = [];
  pushQuad(pos, cl, null, a, b, c, d, col, col, col, col);
  const m = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: .7, side: THREE.DoubleSide }));
  m.geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  m.geometry.setAttribute('color', new THREE.Float32BufferAttribute(cl, 3));
  m.geometry.computeVertexNormals(); m.receiveShadow = true; lay(m); finishMats.push(m.material);
  addTri(a, b, c); addTri(a, c, d);
}
function layFinish() { // finish platform + back wall
  const half = 1000, i0 = FINISH0, i1 = N, q0 = path[i0], q1 = path[i1];
  const at = (q, lat, h) => [q.p[0] + q.r[0] * lat, q.p[1] + h, q.p[2] + q.r[2] * lat];
  platformMesh([at(q0, -half, 0), at(q0, half, 0), at(q1, half, 0), at(q1, -half, 0)], 0x7ff5a0);
  platformMesh([at(q1, -half, 0), at(q1, half, 0), at(q1, half, 900), at(q1, -half, 900)], 0xffe45e);
  const len = Math.hypot(q1.p[0] - q0.p[0], q1.p[2] - q0.p[2]);
  const slab = new THREE.Mesh(new THREE.BoxGeometry(half * 2, 120, len), new THREE.MeshToonMaterial({ color: 0x4a2c8a }));
  slab.position.set((q0.p[0] + q1.p[0]) / 2, q0.p[1] - 62, (q0.p[2] + q1.p[2]) / 2); slab.rotation.y = -q0.th; lay(slab); finishMats.push(slab.material);
  // --- dressed finish: the flat collision quads stay (invisible), visuals below ---
  const nM = finishMats.length; finishMats[nM - 3].visible = false; finishMats[nM - 2].visible = false;
  const G = new THREE.Group(); G.position.set(q0.p[0], q0.p[1], q0.p[2]); G.rotation.y = -q0.th; lay(G);
  const cv = (w, h, f) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  const checker = (n) => cv(256, 256, (g, w) => { const s = w / n; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { g.fillStyle = (x + y) % 2 ? '#111317' : '#f2f2f2'; g.fillRect(x * s, y * s, s, s); } });
  const dz = -(q1.p[0] - q0.p[0]) * Math.sin(q0.th) + (q1.p[2] - q0.p[2]) * Math.cos(q0.th) >= 0 ? 1 : -1; // local +z or -z toward the wall
  // checkered floor with a glossy coat + glowing edge strips
  const ft = checker(8); ft.wrapS = ft.wrapT = THREE.RepeatWrapping; ft.repeat.set(6, Math.max(1, len / 330));
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(half * 2, len), new THREE.MeshPhysicalMaterial({ map: ft, roughness: .35, clearcoat: .8, clearcoatRoughness: .15, metalness: .05 }));
  floor.rotation.x = -Math.PI / 2; floor.position.set(0, 1.5, dz * len / 2); floor.receiveShadow = true; G.add(floor); finishMats.push(floor.material);
  const glows = {}, glow = c => glows[c] || (glows[c] = new THREE.MeshBasicMaterial({ color: c, toneMapped: false })); /* same colour, same material: batcher.js can draw them together */
  [-1, 1].forEach(s => { const e = new THREE.Mesh(new THREE.BoxGeometry(28, 8, len), glow(0x38f5ff)); e.position.set(s * (half - 14), 4, dz * len / 2); G.add(e); });
  // FINISH arch at the entry
  const archMat = new THREE.MeshPhysicalMaterial({ color: 0x23262e, metalness: .85, roughness: .28, clearcoat: .5 });
  const H = Math.max(1600, Math.min(4800, W * Math.sin(ANG) + 1300)), PX = Math.max(half - 90, Math.min(6000, (MAP.G || 0) / 2 + W * Math.cos(ANG) + 700));
  window.__gate = { p: q0.p.slice(), f: q0.f.slice(), r: q0.r.slice(), halfW: PX + 150, top: H + 250 };
  [-1, 1].forEach(s => {
    const p = new THREE.Mesh(new THREE.CylinderGeometry(80, 105, H, 24), archMat); p.position.set(s * PX, H / 2, 0); p.castShadow = true; G.add(p);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(110, 130, 70, 24), archMat); base.position.set(s * PX, 35, 0); G.add(base);
    for (let k = 0; k < Math.max(5, Math.floor(H / 260)); k++) { const r = new THREE.Mesh(new THREE.TorusGeometry(90, 9, 8, 32), glow(k % 2 ? 0xff3df0 : 0x38f5ff)); r.rotation.x = Math.PI / 2; r.position.set(s * PX, 180 + k * 220, 0); G.add(r); }
    const cap = new THREE.Mesh(new THREE.SphereGeometry(80, 24, 16), glow(0xfff1a8)); cap.position.set(s * PX, H + 60, 0); G.add(cap);
  });
  const banTex = cv(1024, 160, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, '#ff3df0'); gr.addColorStop(.5, '#7a5cff'); gr.addColorStop(1, '#38f5ff'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    const s = 20; for (let x = 0; x < w; x += s) for (let y = 0; y < 2; y++) { g.fillStyle = ((x / s) + y) % 2 ? '#111' : '#fff'; g.fillRect(x, y * s, s, s); g.fillRect(x, h - (2 - y) * s, s, s); }
    g.font = '900 92px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = 10; g.strokeStyle = '#1a0b33'; g.strokeText('F I N I S H', w / 2, h / 2 + 4); g.fillStyle = '#fff'; g.fillText('F I N I S H', w / 2, h / 2 + 4);
  });
  const ban = new THREE.Mesh(new THREE.BoxGeometry(PX * 2 + 60, 230, 40), [archMat, archMat, archMat, archMat, new THREE.MeshBasicMaterial({ map: banTex, toneMapped: false }), new THREE.MeshBasicMaterial({ map: banTex, toneMapped: false })]);
  ban.position.set(0, H - 80, 0); G.add(ban);
  // light curtain under the arch
  const curtainMat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, toneMapped: false,
    uniforms: { uT: { value: 0 }, uFlash: { value: 0 }, uAsp: { value: (PX * 2) / (H - 200) } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }',
    fragmentShader: 'varying vec2 vUv; uniform float uT, uFlash, uAsp; void main(){ vec2 q = vec2(vUv.x * uAsp, vUv.y) * 7.0; q.y -= uT * .9; float ck = mod(floor(q.x) + floor(q.y), 2.0); float edge = smoothstep(.0, .08, vUv.x) * smoothstep(1.0, .92, vUv.x) * smoothstep(.0, .06, vUv.y) * smoothstep(1.0, .9, vUv.y); float scan = .5 + .5 * sin(vUv.y * 90.0 - uT * 6.0); float rim = 1.0 - edge; vec3 c = mix(vec3(.22,.95,1.0), vec3(1.0,.24,.94), vUv.x); float a = (.05 + .06 * ck + .05 * scan) * edge + rim * .35 + uFlash * .8; gl_FragColor = vec4(c * (1.0 + uFlash * 2.0), a); }' });
  const curtain = new THREE.Mesh(new THREE.PlaneGeometry(PX * 2, H - 200), curtainMat);
  curtain.position.set(0, (H - 200) / 2, 0); G.add(curtain);
  window.__gateFx = { mat: curtainMat, group: G, t0: -1 };
  // back wall: big screen with a trophy + checkered border, flanked by waving flags
  const wallDraw = (g, w, h) => {
    const gr = g.createRadialGradient(w / 2, h / 2, 20, w / 2, h / 2, w * .6); gr.addColorStop(0, '#3b2b8f'); gr.addColorStop(1, '#0b0820'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
    const s = 24; for (let x = 0; x < w; x += s) { g.fillStyle = (x / s) % 2 ? '#111' : '#eee'; g.fillRect(x, 0, s, s); g.fillRect(x + s, h - s, s, s); }
    g.fillStyle = '#ffd24a'; g.beginPath(); g.moveTo(w / 2 - 70, 90); g.lineTo(w / 2 + 70, 90); g.quadraticCurveTo(w / 2 + 70, 220, w / 2, 240); g.quadraticCurveTo(w / 2 - 70, 220, w / 2 - 70, 90); g.fill();
    g.lineWidth = 16; g.strokeStyle = '#ffd24a'; g.beginPath(); g.arc(w / 2 - 78, 140, 34, Math.PI * .5, Math.PI * 1.5); g.stroke(); g.beginPath(); g.arc(w / 2 + 78, 140, 34, -Math.PI * .5, Math.PI * .5); g.stroke();
    g.fillRect(w / 2 - 14, 238, 28, 50); g.fillRect(w / 2 - 60, 285, 120, 24);
    g.font = '900 64px system-ui, sans-serif'; g.textAlign = 'center'; g.fillStyle = '#fff'; g.fillText(window.Lang && Lang.get() === 'es' ? '¡HAS LLEGADO!' : 'RUN COMPLETE', w / 2, 380);
  };
  const wallTex = cv(1024, 460, wallDraw); window.__wallWords = () => { wallDraw(wallTex.image.getContext('2d'), 1024, 460); wallTex.needsUpdate = true; };
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(half * 2, 900), new THREE.MeshBasicMaterial({ map: wallTex, toneMapped: false })); wall.position.set(0, 450, dz * (len - 2)); if (dz > 0) wall.rotation.y = Math.PI; G.add(wall);
  const frame = new THREE.Mesh(new THREE.BoxGeometry(half * 2 + 80, 940, 30), archMat); frame.position.set(0, 450, dz * (len + 18)); G.add(frame);
  const flags = [];
  const flagTex = checker(6);
  [-1, 1].forEach(s => [0.3, 0.7].forEach(f => {
    const z = dz * len * f, x = s * (half - 60);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(9, 12, 700, 12), archMat); pole.position.set(x, 350, z); G.add(pole);
    const fg = new THREE.PlaneGeometry(260, 170, 16, 6); fg.translate(-s * 130, 0, 0);
    const fl = new THREE.Mesh(fg, new THREE.MeshStandardMaterial({ map: flagTex, side: THREE.DoubleSide, roughness: .8 })); fl.position.set(x, 610, z); fl.rotation.y = Math.PI / 2; G.add(fl);
    fl.userData.base = Float32Array.from(fg.attributes.position.array); fl.userData.s = s; flags.push(fl);
  }));
  // confetti
  const CN = 700, cp = new Float32Array(CN * 3), cc = new Float32Array(CN * 3), cs = new Float32Array(CN), pal = [0xff3df0, 0x38f5ff, 0xffd24a, 0x7cff6b, 0xffffff].map(c => new THREE.Color(c));
  for (let i = 0; i < CN; i++) { cp[i * 3] = (Math.random() * 2 - 1) * half; cp[i * 3 + 1] = Math.random() * 1400; cp[i * 3 + 2] = dz * Math.random() * len; const c = pal[i % pal.length]; cc[i * 3] = c.r; cc[i * 3 + 1] = c.g; cc[i * 3 + 2] = c.b; cs[i] = 60 + Math.random() * 80; }
  const cgeo = new THREE.BufferGeometry(); cgeo.setAttribute('position', new THREE.BufferAttribute(cp, 3)); cgeo.setAttribute('color', new THREE.BufferAttribute(cc, 3));
  const conf = new THREE.Points(cgeo, new THREE.PointsMaterial({ size: 14, vertexColors: true, toneMapped: false })); G.add(conf);
  let lastT = performance.now();
  conf.onBeforeRender = () => {
    const now = performance.now(), d = Math.min(.05, (now - lastT) / 1000), t = now / 1000; lastT = now;
    for (let i = 0; i < CN; i++) { cp[i * 3 + 1] -= cs[i] * d; cp[i * 3] += Math.sin(t * 2 + i) * 20 * d; if (cp[i * 3 + 1] < 0) cp[i * 3 + 1] = 1400; }
    cgeo.attributes.position.needsUpdate = true;
    for (const fl of flags) { const a = fl.geometry.attributes.position, b = fl.userData.base; for (let j = 0; j < a.count; j++) { const x = b[j * 3], u = Math.abs(x) / 260; a.array[j * 3 + 2] = Math.sin(t * 5 + u * 6 + fl.userData.s) * 22 * u; } a.needsUpdate = true; fl.geometry.computeVertexNormals(); }
    curtain.material.opacity = .05 + .03 * Math.sin(t * 3);
  };
  conf.frustumCulled = false;
}
layFinish();
function texture() {
  const c = document.createElement('canvas'); c.width = 64; c.height = 128;
  const g = c.getContext('2d');
  const gr = g.createLinearGradient(0, 0, 64, 0); gr.addColorStop(0, '#d8d8e8'); gr.addColorStop(1, '#ffffff');
  g.fillStyle = gr; g.fillRect(0, 0, 64, 128);
  g.strokeStyle = 'rgba(60,30,110,.35)'; g.lineWidth = 3; g.strokeRect(1, 1, 62, 126);
  g.fillStyle = 'rgba(255,255,255,.45)'; g.fillRect(10, 10, 44, 108);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return t;
}
function layRamps() {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(rampPos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(rampCol, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(rampUV, 2));
  { const a = new Float32Array(rampTileX.length * 3); for (let i = 0; i < rampTileX.length; i++) a[i * 3 + 1] = rampTileX[i]; g.setAttribute('aTile', new THREE.BufferAttribute(a, 3)); }  /* x = picture number, y = 0..1 along the tile, z = roughness of that tile */
  g.computeVertexNormals(); rampGeo = g;
  if (!rampMat) { /* one material for the ramps of every map */
  rampMat = new THREE.MeshPhysicalMaterial({ vertexColors: true, map: texture(), roughness: .55, metalness: .05, clearcoat: .35, clearcoatRoughness: .25, side: THREE.DoubleSide });
  rampMat.userData.fx = { uMacro: { value: .25 }, uWear: { value: .3 }, uDetail: { value: .5 }, uDScale: { value: 1 }, uWet: { value: 0 }, uWetCol: { value: new THREE.Color(0, 0, 0) }, uDust: { value: 0 }, uDetTex: { value: null }, uDetOn: { value: 0 }, uDetScale: { value: 1 }, uDetStr: { value: .8 }, uDetTint: { value: new THREE.Color(1, 1, 1) }, uTiles: { value: null }, uTileOn: { value: 0 }, uTileLen: { value: 1 / (TILE_STEPS * .3) }, uTileRel: { value: 1 } };
  rampMat.onBeforeCompile = sh => {
    const GL2 = renderer.capabilities.isWebGL2; Object.assign(sh.uniforms, rampMat.userData.fx); if (!GL2) delete sh.uniforms.uTiles;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;\nvarying vec2 vRU;\nattribute vec3 aTile;\nvarying vec3 vTile;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWP=(modelMatrix*vec4(transformed,1.)).xyz;vRU=uv;vTile=aTile;').replace('#include <shadowmap_vertex>', THREE.ShaderChunk.shadowmap_vertex.replace('vec4 shadowWorldPosition;', 'vec4 shadowWorldPosition;if(shadowWorldNormal.y<0.)shadowWorldNormal=-shadowWorldNormal;')); /* ramps are lit from both sides: push the shadow lookup up, never down into the ramp */
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vWP;varying vec2 vRU;uniform float uMacro,uWear,uDetail,uDScale,uWet,uDust,uDetOn,uDetScale,uDetStr;uniform vec3 uWetCol,uDetTint;uniform sampler2D uDetTex;varying vec3 vTile;uniform float uTileOn,uTileLen,uTileRel;float tileH=.5;vec2 tileD=vec2(0.);${GL2 ? 'uniform highp sampler2DArray uTiles;' : ''}
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h21(i),h21(i+vec2(1,0)),f.x),mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<3;i++){s+=a*vn(p);p*=2.03;a*=.5;}return s;}
float rampH(vec3 w){return fbm(w.xz*.012*uDScale+w.y*.004)*.7+fbm(w.xz*.03*uDScale)*.3;}`)
    .replace('#include <map_fragment>', `#include <map_fragment>
${GL2 ? '' : '#define NO_TILES\n'}#ifndef NO_TILES
if(uTileOn>0.){vec2 tgx=vec2(dFdx(vRU.y)*uTileLen,-dFdx(vRU.x)),tgy=vec2(dFdy(vRU.y)*uTileLen,-dFdy(vRU.x));vec3 tq=vec3(clamp(vTile.y,.002,.998),clamp(1.-vRU.x,.002,.998),floor(vTile.x+.5));vec4 tt=textureGrad(uTiles,tq,tgx,tgy);diffuseColor.rgb=tt.rgb*vColor.rgb;tileH=tt.a;tileD=vec2(textureGrad(uTiles,tq+vec3(.0022,0.,0.),tgx,tgy).a,textureGrad(uTiles,tq+vec3(0.,.0022,0.),tgx,tgy).a)-tt.a;}
#endif
float dl=.5,dnear=0.;if(uDetOn>0.){dnear=1.-smoothstep(220.,950.,length(vViewPosition));if(dnear>0.){vec2 dp=vWP.xz*.011*uDetScale+vec2(vWP.y*.007*uDetScale);float d1=dot(texture2D(uDetTex,dp).rgb,vec3(.3333)),d2=dot(texture2D(uDetTex,dp*3.7+.31).rgb,vec3(.3333));dl=d1*.62+d2*.38;vec3 dm=clamp(vec3(dl*2.)*mix(vec3(1.),uDetTint*1.6,.25),0.,2.2);diffuseColor.rgb*=mix(vec3(1.),dm,uDetStr*dnear);}}
float mac=fbm(vWP.xz*.0016+vWP.y*.0007);diffuseColor.rgb*=1.+uMacro*(mac-.5)*1.6;
float edge=max(smoothstep(.1,0.,vRU.x),smoothstep(.9,1.,vRU.x));float wear=0.;if(edge>.01&&uWear>0.){wear=uWear*edge*smoothstep(.35,.75,vn(vWP.xz*.05)*.65+vn(vWP.xz*.13)*.35);diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.5+.06,wear);}
float dust=0.;if(uDust>0.){dust=uDust*smoothstep(.45,.8,fbm(vWP.xz*.02+3.));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.65,.58,.47),dust*.6);}
float puddle=0.;if(uWet>0.){puddle=uWet*smoothstep(.5,.62,fbm(vWP.xz*.0045+7.));diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*.45+uWetCol,puddle*.8);}`)
    .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
if(uTileOn>0.)roughnessFactor=clamp(vTile.z+(.5-tileH)*.25,.08,1.);roughnessFactor=mix(roughnessFactor,.05,puddle);roughnessFactor=mix(roughnessFactor,.95,dust*.7);roughnessFactor=mix(roughnessFactor,roughnessFactor*.55,wear);`)
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
/* relief: the slope is measured on the ramp itself, not per pixel, and fades out where one pixel covers more than the pattern. Otherwise the ramp crawls with dots */
if(uDetail>0.&&uTileOn<.5){float hh=rampH(vWP)*(1.-puddle)*(1.-uTileOn*.8)+(dl-.5)*uDetOn*dnear*.7;vec3 sX=dFdx(-vViewPosition),sY=dFdy(-vViewPosition);float far=1.-smoothstep(.5,2.6,max(length(sX),length(sY)));vec2 dH=vec2(dFdx(hh),dFdy(hh))*uDetail*5.*far;vec3 R1=cross(sY,normal),R2=cross(normal,sX);float fD=dot(sX,R1)*faceDirection;vec3 vG=sign(fD)*(dH.x*R1+dH.y*R2)/max(abs(fD),1e-6);normal=normalize(normal-vG*min(1.,.6/max(length(vG),1e-4)));}
if(uTileOn>0.){vec3 px=dFdx(vWP),py=dFdy(vWP);vec2 ux=vec2(dFdx(vTile.y),-dFdx(vRU.x)),uy=vec2(dFdy(vTile.y),-dFdy(vRU.x));float dt=ux.x*uy.y-ux.y*uy.x;if(abs(dt)>1e-12){vec3 tT=normalize((px*uy.y-py*ux.y)/dt),tB=normalize((py*ux.x-px*uy.x)/dt);float fade=uTileRel*(1.-smoothstep(900.,4200.,length(vViewPosition)));vec3 wn=-(tT*tileD.x+tB*tileD.y)*fade*4.5;normal=normalize(normal+(viewMatrix*vec4(wn,0.)).xyz*1.);}}`);
  };
  }
  const m = new THREE.Mesh(g, rampMat);
  m.castShadow = m.receiveShadow = true; lay(m); rampMeshRef = m;
  { const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(slabPos, 3)); sg.computeVertexNormals(); const sm = new THREE.Mesh(sg, slabMat); sm.castShadow = sm.receiveShadow = true; lay(sm); }
  const rg = new THREE.BufferGeometry();
  rg.setAttribute('position', new THREE.Float32BufferAttribute(rimPos, 3));
  rg.setAttribute('color', new THREE.Float32BufferAttribute(rimCol, 3));
  if (!rimMat) rimMat = new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }); rimGeo = rg;
  lay(new THREE.Mesh(rg, rimMat));
}
layRamps();
function layRings() { // boost rings
  rings.length = ringMats.length = 0;
  const gm = c => { const mt = new THREE.MeshBasicMaterial({ color: c }); ringMats.push(mt); return mt; }, one = new THREE.Object3D();
  const at = MAP.rings || Array.from({ length: Math.ceil(FINISH0 / 12) - 1 }, (_, k) => (k + 1) * 12).filter(i => i < FINISH0);
  /* all rings are one draw step. Worlds paint them one by one through ringMats, paintRings() brings the colours over */
  ringMesh = at.length ? new THREE.InstancedMesh(new THREE.TorusGeometry(520, 11, 8, 40), new THREE.MeshBasicMaterial(), at.length) : null; if (ringMesh) nest(ringMesh, lay);
  at.forEach((i, k) => {
    const q = path[i]; gm(MAP.pal[(i / 12) % MAP.pal.length | 0]);
    one.position.set(q.p[0], q.p[1] + 420, q.p[2]); one.rotation.y = -q.th; one.updateMatrix(); ringMesh.setMatrixAt(k, one.matrix);
    rings.push({ x: q.p[0], y: q.p[1] + 420, z: q.p[2], f: q.f, r: 520 });
  });
  paintRings();
  const fin = new THREE.Mesh(new THREE.TorusGeometry(900, 20, 8, 40), gm(0xffe45e));
  const q = path[N - 4]; fin.position.set(q.p[0], q.p[1] + 600, q.p[2]); fin.rotation.y = -q.th; lay(fin);
}
function paintRings() { if (!ringMesh) return; for (let k = 0; k < ringMesh.count; k++) ringMesh.setColorAt(k, ringMats[k].color); ringMesh.instanceColor.needsUpdate = true; }
layRings();

// ---------- scenery ----------
const toonGrad = new THREE.DataTexture(new Uint8Array([90, 170, 255]), 3, 1, THREE.RedFormat);
toonGrad.minFilter = toonGrad.magFilter = THREE.NearestFilter; toonGrad.needsUpdate = true;
const outline = (m, k) => { const o = new THREE.Mesh(m.geometry, outlineMat); o.position.copy(m.position); o.rotation.copy(m.rotation); o.scale.setScalar(k); return o; };
const toon = c => new THREE.MeshToonMaterial({ color: c, gradientMap: toonGrad });
let seed = 47; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const mGrass = toon(0x6ddc6b), mRock = toon(0x8a6bbf), mTree = toon(0x2aa876), mCloud = toon(0xffffff), mTrunk = toon(0x8b5a3c);
scen = { grass: mGrass, rock: mRock, tree: mTree, trunk: mTrunk, cloud: mCloud };
scene.add(islandsGroup, cloudsGroup);
function layScenery() {
  seed = MAP.seed || 47;
  for (let n = 0; n < 160; n++) {
    const q = path[(rnd() * N) | 0], side = rnd() < .5 ? -1 : 1;
    const lat = side * (2600 + rnd() * 4500), s = 250 + rnd() * 600;
    const gr = new THREE.Group(); gr.userData.size = s;
    const top = new THREE.Mesh(new THREE.CylinderGeometry(s, s * .92, s * .25, 8), mGrass); gr.add(top, outline(top, 1.05));
    const rock = new THREE.Mesh(new THREE.ConeGeometry(s * .92, s * 1.2, 8), mRock); rock.rotation.x = Math.PI; rock.position.y = -s * .72; gr.add(rock, outline(rock, 1.05));
    for (let t = 0, nt = 1 + (rnd() * 4 | 0); t < nt; t++) {
      const tr = new THREE.Group(), ts = s * (.2 + rnd() * .15);
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(ts * .1, ts * .12, ts * .5, 5), mTrunk); trunk.position.y = ts * .25;
      const leaf = new THREE.Mesh(new THREE.ConeGeometry(ts * .5, ts * 1.3, 6), mTree); leaf.position.y = ts * 1.0;
      tr.add(trunk, leaf); tr.position.set((rnd() - .5) * s * 1.1, s * .12, (rnd() - .5) * s * 1.1); gr.add(tr);
    }
    gr.position.set(q.p[0] + q.r[0] * lat, q.p[1] + (rnd() - .3) * 2500, q.p[2] + q.r[2] * lat); gr.rotation.y = rnd() * 6;
    islandsGroup.add(gr);
  }
  for (let n = 0; n < 140; n++) {
    const q = path[(rnd() * N) | 0], side = rnd() < .5 ? -1 : 1, lat = side * (2600 + rnd() * 9000);
    const cl = new THREE.Group(), sc = 300 + rnd() * 700;
    for (let b = 0; b < 5; b++) {
      const sp = new THREE.Mesh(new THREE.IcosahedronGeometry(sc * (.5 + rnd() * .5), 1), mCloud);
      sp.position.set((b - 2) * sc * .7, rnd() * sc * .3, (rnd() - .5) * sc * .5); sp.scale.y = .65; cl.add(sp);
    }
    cl.position.set(q.p[0] + q.r[0] * lat, q.p[1] + (rnd() - .6) * 6000, q.p[2] + q.r[2] * lat); cloudsGroup.add(cl);
  }
}
layScenery();
const sky = new THREE.Mesh(new THREE.SphereGeometry(40000, 32, 16), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { glow: { value: 1 }, top: { value: new THREE.Vector3(...MAP.sky.top) }, mid: { value: new THREE.Vector3(...MAP.sky.mid) }, bot: { value: new THREE.Vector3(...MAP.sky.bot) } },
  vertexShader: 'varying vec3 vD;void main(){vD=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: 'varying vec3 vD;uniform vec3 top,mid,bot;uniform float glow;void main(){float h=vD.y;vec3 c=h>0.?mix(mid,top,pow(smoothstep(0.,.65,h),.8)):mix(mid,bot,smoothstep(0.,-.5,h));vec3 sd=normalize(vec3(.5,.45,-.6));float s=max(dot(vD,sd),0.);c+=vec3(1.,.9,.6)*(pow(s,600.)*3.+pow(s,12.)*.25)*glow;gl_FragColor=vec4(pow(c,vec3(2.2)),1.);}'
}));
scene.add(sky);
const envScene = new THREE.Scene(); envScene.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), sky.material));
const pmrem = new THREE.PMREMGenerator(renderer); let envRT = null;
function updateEnv() { const old = envRT; envRT = pmrem.fromScene(envScene, 0, 0.1, 200); scene.environment = envRT.texture; if (old) old.dispose(); }
const hemi = new THREE.HemisphereLight(0xbfe3ff, 0xffb0c8, MAP.hemi); scene.add(hemi);
const SUN = new THREE.Vector3(.5, .45, -.6).normalize();
const sun = new THREE.DirectionalLight(0xfff0d0, MAP.sun);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -2500, right: 2500, top: 2500, bottom: -2500, near: 100, far: 14000 });
sun.shadow.bias = -0.0004;
scene.add(sun, sun.target);
function layLight() {
  const u = sky.material.uniforms, S = MAP.sky; u.top.value.set(...S.top); u.mid.value.set(...S.mid); u.bot.value.set(...S.bot);
  scene.fog.color.setRGB(...S.mid, THREE.SRGBColorSpace); hemi.intensity = MAP.hemi; sun.intensity = MAP.sun;
}

const NS = 140, streakAnchors = Array.from({ length: NS }, () => new THREE.Vector3(1e9, 0, 0));
const streakGeo = new THREE.BufferGeometry();
streakGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NS * 6), 3));
const streakMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, fog: false, depthWrite: false });
const streaks = new THREE.LineSegments(streakGeo, streakMat); streaks.frustumCulled = false; scene.add(streaks);

// =====================================================================
// STATE
// =====================================================================
const pos = new THREE.Vector3(), ppos = new THREE.Vector3(), vel = new THREE.Vector3(), rpos = new THREE.Vector3();
let yaw = 0, pitch = 0, grounded = false, surfing = false, playing = false, curIdx = 0, cpIdx = -1;
let mouseMode = true, yawAcc = 0, yawVel = 0, surfN = null, surfT = 0, runTime = 0, running = false, finished = false, sync = 0, airTicks = 0;
let best = parseFloat(localStorage.getItem('skysurf_best_' + MAP.id) || '0') || 0;
if (localStorage.getItem('skysurf_sens_v') !== '2') { localStorage.setItem('skysurf_sens', '6.1'); localStorage.setItem('skysurf_sens_v', '2'); }
let sens = parseFloat(localStorage.getItem('skysurf_sens') || '6.1');
const K = {};
function toast(t) { if (window.__race) return; /* the family race has its own words on screen */ const e = $('toast'); e.textContent = t; e.style.opacity = 1; clearTimeout(toast.h); toast.h = setTimeout(() => e.style.opacity = 0, 1400); }
const fmt = t => { const m = Math.floor(t / 60), s = t - m * 60; return m + ':' + s.toFixed(3).padStart(6, '0'); };

function spawnAt(i, s, o, v) { // on the ramp surface, already moving down-course (like a surf map's start); o = custom ramp shape (surf prisms)
  const q = path[i], t = o && o.t != null ? o.t : .3, sp = v || (o && o.v) || 500;
  if (o) { const p = rampPt(i, s, t, o); pos.set(p[0], p[1] + R + 8, p[2]); }
  else { const lat = s * (G + W * Math.cos(ANG) * t), h = W * Math.sin(ANG) * t; pos.set(q.p[0] + q.r[0] * lat, q.p[1] + h + R + 8, q.p[2] + q.r[2] * lat); }
  vel.set(q.f[0] * sp, 0, q.f[2] * sp);
  yaw = -q.th; pitch = 0; curIdx = i; grounded = false; sync = 0; ppos.copy(pos);
}
const spawnStart = () => spawnAt(MAP.start ? MAP.start.i : 3, MAP.start ? MAP.start.s : -1, MAP.start && MAP.start.o);
function restartRun() { if (playing) Q.sharper(); cpIdx = -1; fallCp = -2; fallN = 0; cpTime = 0; slowT = goneT = 0; goneAt = -1; slowCp = -2; running = true; finished = false; runTime = 0; spawnStart(); $('fin').style.display = 'none'; }
/* Nobody may fall in the same place for ever. A place to come back to has enough ramp ahead and gives enough speed for the next gap.
   Who falls three times without reaching the next checkpoint is put on the first good ramp behind the place where he lost the ramp, and further on with every fall. */
const BACK_V = 1200, AHEAD = 7;
function goodSpot(from, to, side) { /* first place from..to that has at least AHEAD places of ramp in front of it; o = the shape of that ramp */
  for (let need = AHEAD; need > 1; need -= 2) for (let j = from; from <= to ? j <= to : j >= to; j += from <= to ? 1 : -1) {
    let b = null; for (const q of RAMPS) if (j >= q.i0 && q.i1 - j >= need && (!b || (q.s === side) - (b.s === side) || q.i1 - b.i1) > 0) b = q; if (b) return { i: j, s: b.s, o: Object.assign({}, b.o, { t: .45, v: BACK_V }) };
  }
  return null;
}
const backTo = [];
function layBack() { backTo.length = 0; backTo.push(...checkpoints.map(c => { /* maps that say where and how fast know best; the others: the nearest good place, never after the next bend of the track */
  if (c.o && c.o.v) return c; const a = goodSpot(c.i, Math.min(c.i + 8, FINISH0 - 14), c.s), b = goodSpot(c.i, Math.max(3, c.i - 12), c.s), n = q => q ? Math.abs(q.i - c.i) : 99;
  return n(a) <= n(b) ? a || c : b;
})); }
layBack();
let fallCp = -2, fallN = 0, fallAt = 0, lastRamp = 0, cpTime = 0;
function fell() {
  if (document.documentElement.classList.contains('tut')) { respawn(); toast('Respawn'); return; } /* the tutorial puts the rider back itself */
  if (cpIdx !== fallCp) { fallCp = cpIdx; fallN = 0; fallAt = 0; } fallN++; const onRamp = lastRamp; respawn();
  if (fallN < 3) { toast('Respawn'); if (fallN > 1 || cpIdx < 0) boostBack(); return; }
  /* from the third fall on: past the place that would not work, further with every fall, but never faster than a slow ride (900 units a second), so that falling is no short cut */
  const here = cpIdx < 0 ? 3 : checkpoints[cpIdx].i, next = cpIdx + 1 < checkpoints.length ? checkpoints[cpIdx + 1].i : FINISH0 - 16;
  fallAt = Math.max(onRamp + 4, fallAt + 4, fallN > 3 ? here + (runTime - cpTime) * 900 / DS : 0); const q = goodSpot(Math.round(Math.min(fallAt, Math.max(next, onRamp + 4), FINISH0 - (fallN > 6 ? 9 : 16))), FINISH0 - 14, -1); if (!q) { boostBack(); return; }
  fallAt = q.i; spawnAt(q.i, q.s, q.o); lastRamp = q.i; toast('Moved ahead');
}
let slowT = 0, goneT = 0, goneAt = -1, slowCp = -2, slowAt = 0;
function stranded(dt) { /* standing still in the valley between two ramps, where steering does not help any more: after 5 seconds back on a ramp, with speed. The same after 9 seconds of swinging about without getting any further */
  if (curIdx > goneAt + 2) { goneAt = curIdx; goneT = 0; } goneT += dt; slowT = Math.hypot(vel.x, vel.z) > 320 ? 0 : slowT + dt;
  if (slowT < 5 && goneT < 9 || document.documentElement.classList.contains('tut')) return; slowT = goneT = 0;
  if (slowCp !== cpIdx) { slowCp = cpIdx; slowAt = 0; } slowAt = Math.max(curIdx + 2, slowAt + 5); /* further every time */
  const q = goodSpot(Math.min(slowAt, FINISH0 - 16), FINISH0 - 14, -1); if (q) { spawnAt(q.i, q.s, q.o); lastRamp = q.i; toast('Back on the ramp'); }
}
function boostBack() { const h = Math.hypot(vel.x, vel.z) || 1, k = Math.max(1, BACK_V * 1.15 / h); vel.x *= k; vel.z *= k; }
function respawn() { slowT = goneT = 0; goneAt = -1; if (cpIdx >= 0) { const c = backTo[cpIdx]; spawnAt(c.i, c.s, c.o); } else spawnStart(); lastRamp = curIdx; }
/* surf boosters (trigger_push) and stage teleports: MAP.boosts = [{i0, i1, lat, half, add: [fwd, up], max}], MAP.tele = [{i, to: {i, s, o, v}, name}] */
let BOOSTS = [], TELES = [];
function layGates() {
  BOOSTS = MAP.boosts || []; TELES = MAP.tele || [];
  const gateMesh = (i, lat, half, hgt, col) => {
    const q = path[Math.min(i, N)], a = [q.p[0] + q.r[0] * (lat - half), q.p[1] - 150, q.p[2] + q.r[2] * (lat - half)], b = [q.p[0] + q.r[0] * (lat + half), q.p[1] - 150, q.p[2] + q.r[2] * (lat + half)];
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...b, b[0], b[1] + hgt, b[2], ...a, b[0], b[1] + hgt, b[2], a[0], a[1] + hgt, a[2]], 3));
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: .28, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false }));
    m.userData.noClear = true; m.userData.tcl = true; return lay(m);
  };
  BOOSTS.forEach(b => { for (let j = b.i0; j <= b.i1; j += Math.max(1, (b.i1 - b.i0) / 3 | 0)) gateMesh(j, b.lat || 0, b.half || 1100, 1500, 0xff8a1e); });
  TELES.forEach(t => { const m = gateMesh(t.i, t.lat || 0, t.half || 1600, 2400, 0xb45cff); m.material.opacity = .45; });
}
layGates();
function surfTriggers(dt) {
  const q = path[curIdx], lat = (pos.x - q.p[0]) * q.r[0] + (pos.z - q.p[2]) * q.r[2];
  for (const b of BOOSTS) {
    if (curIdx < b.i0 || curIdx >= b.i1 || Math.abs(lat - (b.lat || 0)) > (b.half || 1100)) continue;
    const add = b.add || [2600, 0], hv = Math.hypot(vel.x, vel.z), mx = b.max || 1800;
    if (hv < mx) { vel.x += q.f[0] * add[0] * dt; vel.z += q.f[2] * add[0] * dt; }
    vel.y += add[1] * dt;
    if ((hv < mx || add[1] > 0) && (!b._t || performance.now() - b._t > 1500)) { b._t = performance.now(); toast('Boost'); beep(990); }
  }
  for (const t of TELES) {
    if (curIdx < t.i || curIdx > t.i + 3) continue;
    const to = t.to; spawnAt(to.i, to.s, to.o, to.v || 700);
    for (let k = checkpoints.length - 1; k >= 0; k--) if (checkpoints[k].i <= to.i) { if (k > cpIdx) { cpIdx = k; cpTime = runTime; } break; }
    toast(t.name || 'Next stage'); if (window.SkySfx) SkySfx.play('checkpoint', .7); else beep(740); return;
  }
}

// ---------- collision: sphere vs triangle soup, Source-style plane clipping ----------
let cpx = 0, cpy = 0, cpz = 0;
function closest(px, py, pz, t) {
  const [ax, ay, az] = t.a, [bx, by, bz] = t.b, [cx, cy, cz] = t.c;
  const abx = bx - ax, aby = by - ay, abz = bz - az, acx = cx - ax, acy = cy - ay, acz = cz - az;
  const apx = px - ax, apy = py - ay, apz = pz - az;
  const d1 = abx * apx + aby * apy + abz * apz, d2 = acx * apx + acy * apy + acz * apz;
  if (d1 <= 0 && d2 <= 0) { cpx = ax; cpy = ay; cpz = az; return; }
  const bpx = px - bx, bpy = py - by, bpz = pz - bz;
  const d3 = abx * bpx + aby * bpy + abz * bpz, d4 = acx * bpx + acy * bpy + acz * bpz;
  if (d3 >= 0 && d4 <= d3) { cpx = bx; cpy = by; cpz = bz; return; }
  const vc = d1 * d4 - d3 * d2;
  if (vc <= 0 && d1 >= 0 && d3 <= 0) { const v = d1 / (d1 - d3); cpx = ax + abx * v; cpy = ay + aby * v; cpz = az + abz * v; return; }
  const cqx = px - cx, cqy = py - cy, cqz = pz - cz;
  const d5 = abx * cqx + aby * cqy + abz * cqz, d6 = acx * cqx + acy * cqy + acz * cqz;
  if (d6 >= 0 && d5 <= d6) { cpx = cx; cpy = cy; cpz = cz; return; }
  const vb = d5 * d2 - d1 * d6;
  if (vb <= 0 && d2 >= 0 && d6 <= 0) { const w = d2 / (d2 - d6); cpx = ax + acx * w; cpy = ay + acy * w; cpz = az + acz * w; return; }
  const va = d3 * d6 - d5 * d4;
  if (va <= 0 && (d4 - d3) >= 0 && (d5 - d6) >= 0) { const w = (d4 - d3) / ((d4 - d3) + (d5 - d6)); cpx = bx + (cx - bx) * w; cpy = by + (cy - by) * w; cpz = bz + (cz - bz) * w; return; }
  const den = 1 / (va + vb + vc), v = vb * den, w = vc * den;
  cpx = ax + abx * v + acx * w; cpy = ay + aby * v + acy * w; cpz = az + abz * v + acz * w;
}
const planes = [];
let hitGround = false, hitSurf = false, surfNx = 0, surfNz = 0;
function collide() {
  planes.length = 0; hitGround = false; hitSurf = false;
  const probe = R + 2; // Source's CategorizePosition looks 2 units below the hull
  for (let it = 0; it < 4; it++) {
    let any = false;
    for (let i = 0; i < tris.length; i++) {
      const t = tris[i];
      const dx = pos.x - t.cx, dy = pos.y - t.cy, dz = pos.z - t.cz, rr = t.r + probe;
      if (dx * dx + dy * dy + dz * dz > rr * rr) continue;
      closest(pos.x, pos.y, pos.z, t);
      let nx = pos.x - cpx, ny = pos.y - cpy, nz = pos.z - cpz;
      const d = Math.hypot(nx, ny, nz);
      if (d >= probe) continue;
      if (d < 1e-4) {
        const ux = t.b[0] - t.a[0], uy = t.b[1] - t.a[1], uz = t.b[2] - t.a[2], vx = t.c[0] - t.a[0], vy = t.c[1] - t.a[1], vz = t.c[2] - t.a[2];
        nx = uy * vz - uz * vy; ny = uz * vx - ux * vz; nz = ux * vy - uy * vx;
        const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l; if (ny < 0) { nx = -nx; ny = -ny; nz = -nz; }
      } else { nx /= d; ny /= d; nz /= d; }
      if (ny >= WALKABLE) hitGround = true;
      if (d >= R) continue;
      pos.x += nx * (R - d + 0.02); pos.y += ny * (R - d + 0.02); pos.z += nz * (R - d + 0.02);
      any = true;
      if (ny < WALKABLE) { hitSurf = true; surfNx = nx; surfNz = nz; }
      let dup = false;
      for (const p of planes) if (p[0] * nx + p[1] * ny + p[2] * nz > 0.9995) { dup = true; break; }
      if (!dup && planes.length < 8) planes.push([nx, ny, nz]);
    }
    if (!any) break;
  }
  // ClipVelocity(overbounce = 1) against every touched plane; two passes settle creases
  for (let pass = 0; pass < 2; pass++) for (const p of planes) {
    const vn = vel.x * p[0] + vel.y * p[1] + vel.z * p[2];
    if (vn < 0) { vel.x -= p[0] * vn; vel.y -= p[1] * vn; vel.z -= p[2] * vn; }
  }
}

// ---------- movement (FullWalkMove / AirMove / WalkMove) ----------
let gainThisTick = 0;
function airAccelerate(wx, wz, wishspeed, dt) {
  let wspd = Math.min(wishspeed, AIRCAP);
  const cur = vel.x * wx + vel.z * wz;
  const add = wspd - cur; if (add <= 0) return;
  let a = AIRACCEL * wishspeed * dt; if (a > add) a = add;
  vel.x += wx * a; vel.z += wz * a; gainThisTick = a;
}
function accelerate(wx, wz, wishspeed, dt) {
  const cur = vel.x * wx + vel.z * wz, add = wishspeed - cur; if (add <= 0) return;
  let a = GROUNDACCEL * wishspeed * dt; if (a > add) a = add;
  vel.x += wx * a; vel.z += wz * a;
}
function tick(dt) {
  if (window.__onStep) window.__onStep(); /* hero.js writes the ride down for the pause screen */
  ppos.copy(pos);
  const ox = pos.x, oy = pos.y, oz = pos.z;
  if (vel.y > NON_JUMP_VEL) grounded = false; // CategorizePosition: moving up rapidly => airborne
  const fwd = (K.KeyW ? 1 : 0) - (K.KeyS ? 1 : 0), side = (K.KeyD ? 1 : 0) - (K.KeyA ? 1 : 0);
  const sy = Math.sin(yaw), cy = Math.cos(yaw);
  let wx = -sy * fwd + cy * side, wz = -cy * fwd - sy * side;
  // mouse-only mode: the game presses the strafe key for you
  yawVel += (yawAcc / dt - yawVel) * 0.06; yawAcc = 0;
  if (mouseMode && !fwd && !side) {
    if (Math.abs(yawVel) > 0.12) { const sd = yawVel > 0 ? -1 : 1; wx = cy * sd; wz = -sy * sd; }   // turning left => A, right => D
    else if (surfT > 0 && surfN) { const sd = -(surfN[0] * cy - surfN[1] * sy) > 0 ? 1 : -1; wx = cy * sd; wz = -sy * sd; } // idle on a ramp => strafe key toward the slope
  }
  const wl = Math.hypot(wx, wz); let wish = 0;
  if (wl > 0) { wx /= wl; wz /= wl; wish = Math.min(MAXSPEED, wl * MAXSPEED); }
  gainThisTick = 0;
  if (grounded) {
    const sp = Math.hypot(vel.x, vel.z);                         // Friction
    if (sp >= 0.1) { const drop = Math.max(sp, STOPSPEED) * FRICTION * dt, ns = Math.max(0, sp - drop) / sp; vel.x *= ns; vel.z *= ns; }
  }
  if (wish) { if (grounded) accelerate(wx, wz, wish, dt); else airAccelerate(wx, wz, wish, dt); }
  vel.y -= GRAV * 0.5 * dt;                                       // StartGravity (half)
  clampVel();
  const sp = vel.length(), n = Math.max(1, Math.ceil(sp * dt / 6));
  for (let s = 0; s < n; s++) {
    pos.x += vel.x * dt / n; pos.y += vel.y * dt / n; pos.z += vel.z * dt / n;
    collide();
  }
  vel.y -= GRAV * 0.5 * dt;                                       // FinishGravity (half)
  clampVel();
  grounded = hitGround && vel.y <= NON_JUMP_VEL;
  if (hitSurf) { surfN = [surfNx, surfNz]; lastRamp = curIdx; }
  surfT = hitSurf ? 0.25 : surfT - dt;
  surfing = !grounded && surfT > 0;
  if (!grounded && wish) sync += ((gainThisTick > 0.5 ? 1 : 0) - sync) * 0.03;
  else if (!wish) sync *= 0.98;

  for (const rg of rings) { // boost rings
    const d0 = (ox - rg.x) * rg.f[0] + (oy - rg.y) * rg.f[1] + (oz - rg.z) * rg.f[2];
    const d1 = (pos.x - rg.x) * rg.f[0] + (pos.y - rg.y) * rg.f[1] + (pos.z - rg.z) * rg.f[2];
    if (d0 < 0 && d1 >= 0 && Math.hypot(pos.x - rg.x, pos.y - rg.y, pos.z - rg.z) < rg.r) {
      const h = Math.hypot(vel.x, vel.z) || 1; vel.x += vel.x / h * 100; vel.z += vel.z / h * 100;
      toast('Boost'); beep(990);
    }
  }
  // progress
  let bi = curIdx, bd = 1e18;
  for (let j = Math.max(0, curIdx - 3); j <= Math.min(N, curIdx + 8); j++) {
    const q = path[j].p, d = (q[0] - pos.x) ** 2 + (q[2] - pos.z) ** 2;
    if (d < bd) { bd = d; bi = j; }
  }
  curIdx = bi;
  if (running) runTime += dt;
  const nc = cpIdx + 1;
  if (nc < checkpoints.length && curIdx >= checkpoints[nc].i && bd < 1800 * 1800) { cpIdx = nc; cpTime = runTime; toast('Checkpoint ' + (nc + 1) + '/' + checkpoints.length); if (window.SkySfx) SkySfx.play('checkpoint', .7); else beep(660); }
  let gateHit = false;
  if (running && window.__gate && curIdx >= FINISH0 - 6 && curIdx <= FINISH0 + 6) {
    const gt = __gate, f = gt.f, sp = (ppos.x - gt.p[0]) * f[0] + (ppos.y - gt.p[1]) * f[1] + (ppos.z - gt.p[2]) * f[2], sn = (pos.x - gt.p[0]) * f[0] + (pos.y - gt.p[1]) * f[1] + (pos.z - gt.p[2]) * f[2];
    if (sp < 0 && sn >= 0) {
      const k = sp / (sp - sn), cx = ppos.x + (pos.x - ppos.x) * k, cy = ppos.y + (pos.y - ppos.y) * k, cz = ppos.z + (pos.z - ppos.z) * k;
      const lat = (cx - gt.p[0]) * gt.r[0] + (cz - gt.p[2]) * gt.r[2], h = cy - gt.p[1];
      if (Math.abs(lat) <= gt.halfW && h > -900 && h < gt.top) { gateHit = true; runTime = Math.max(0, runTime - dt * (1 - k)); }
    }
  }
  if (running && (gateHit || (curIdx >= FINISH0 + 1 && grounded))) {
    running = false; finished = true; if (window.__gateFx) __gateFx.t0 = performance.now();
    if (window.__race) { if (window.SkySfx) SkySfx.play('finish', .8); dispatchEvent(new CustomEvent('skysurf:finish', { detail: { t: runTime } })); return; } /* a race: no personal best, no leaderboard */
    const isBest = !best || runTime < best; if (isBest) { best = runTime; localStorage.setItem('skysurf_best_' + MAP.id, best); paintMaps(); }
    $('ft').textContent = fmt(runTime); $('fb').textContent = isBest ? 'New personal best' : 'Best ' + fmt(best); $('fin').style.display = 'flex'; if (window.SkySfx) SkySfx.play(isBest ? 'record' : 'finish', .8); else beep(880); if (window.Leaderboard) Leaderboard.show(MAP.id, MAP.name, Math.round(runTime * 1000), themeId);
  }
  if (!finished && (BOOSTS.length || TELES.length)) surfTriggers(dt);
  if (!finished && (pos.y < path[curIdx].p[1] - (MAP.killDepth || 700) || MAP.lost && MAP.lost(pos, path[curIdx], curIdx, dt))) fell(); else if (running) stranded(dt);
}
function clampVel() { vel.x = Math.max(-MAXVEL, Math.min(MAXVEL, vel.x)); vel.y = Math.max(-MAXVEL, Math.min(MAXVEL, vel.y)); vel.z = Math.max(-MAXVEL, Math.min(MAXVEL, vel.z)); }

// ---------- audio ----------
let actx, windGain, windFilt, sfxBus;
const VOL = Object.assign({ master: .8, music: .35, sfx: .8, wind: .7, steps: .85, voice: .5 }, (() => { try { return JSON.parse(localStorage.getItem('skysurf_vol') || '{}') || {}; } catch (e) { return {}; } })());
if (localStorage.getItem('skysurf_vol_v') !== '2') { VOL.music = Math.min(VOL.music, .35); VOL.steps = Math.max(VOL.steps, .85); localStorage.setItem('skysurf_vol_v', '2'); localStorage.setItem('skysurf_vol', JSON.stringify(VOL)); }
let muted = localStorage.getItem('skysurf_mute') === '1';
function MV() { return muted ? 0 : VOL.master; }
function setMuted(m) { muted = m; localStorage.setItem('skysurf_mute', m ? '1' : '0'); const b = document.getElementById('muteBtn'); if (b) { b.textContent = m ? '\u{1F507}' : '\u{1F50A}'; b.title = m ? 'Unmute (N / End)' : 'Mute (N / End)'; b.classList.toggle('off', m); } try { applyVol(); } catch (e) {} if (actx && actx.state === 'running' && m) { /* graph gains are 0 */ } }
let stepBus = null /* the riding sound (loco_hub.js), its volume is VOL.steps. There are no step sounds: the owner had them all removed */, voiceBus = null, bobOn = localStorage.getItem('skysurf_bob') !== '0';
function applyVol() { localStorage.setItem('skysurf_vol', JSON.stringify(VOL)); if (sfxBus) sfxBus.gain.value = MV() * VOL.sfx; if (stepBus) stepBus.gain.value = MV() * VOL.steps * 1.3; if (voiceBus) voiceBus.gain.value = MV() * VOL.voice; if (window.ThemeMusic) ThemeMusic.setVol(MV() * VOL.music); if (window.BayouAudio) BayouAudio.setLevels(MV() * VOL.music, MV() * VOL.sfx); if (window.AndesAudio) AndesAudio.setLevels(MV() * VOL.music, MV() * VOL.sfx); if (window.Ambience) Ambience.setLevels(MV() * VOL.music, MV() * VOL.sfx); if (window.SkySfx) SkySfx.setVolume(VOL, muted); }
function swish(f0, f1, len, vol) {
  if (!actx || !sfxBus) return;
  const n = Math.floor(actx.sampleRate * len), b = actx.createBuffer(1, n, actx.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.sin(Math.PI * i / n);
  const s = actx.createBufferSource(); s.buffer = b; const f = actx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.4;
  f.frequency.setValueAtTime(f0, actx.currentTime); f.frequency.exponentialRampToValueAtTime(f1, actx.currentTime + len);
  const g2 = actx.createGain(); g2.gain.value = vol; s.connect(f); f.connect(g2); g2.connect(sfxBus); s.start();
}
function initAudio() {
  if (actx) return;
  try {
    actx = new (window.AudioContext || window.webkitAudioContext)();
    const buf = actx.createBuffer(1, actx.sampleRate * 2, actx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const src = actx.createBufferSource(); src.buffer = buf; src.loop = true;
    windFilt = actx.createBiquadFilter(); windFilt.type = 'lowpass'; windFilt.frequency.value = 400;
    windGain = actx.createGain(); windGain.gain.value = 0;
    sfxBus = actx.createGain(); sfxBus.connect(actx.destination); if (window.SkySfx) SkySfx.attach(actx); stepBus = actx.createGain(); stepBus.connect(actx.destination); if (window.Loco) Loco.init(actx, stepBus); voiceBus = actx.createGain(); voiceBus.connect(actx.destination);
    src.connect(windFilt); windFilt.connect(windGain); windGain.connect(actx.destination); src.start(); applyVol();
  } catch (e) { }
}
function beep(f) {
  if (!actx) return;
  const o = actx.createOscillator(), g = actx.createGain(); o.frequency.value = f; o.type = 'triangle';
  g.gain.value = .12; g.gain.exponentialRampToValueAtTime(.001, actx.currentTime + .3);
  o.connect(g); g.connect(sfxBus || actx.destination); o.start(); o.stop(actx.currentTime + .3);
}

// ---------- input ----------
addEventListener('keydown', e => {
  if (e.target && e.target.tagName === 'INPUT') return;
  K[e.code] = true;
  if (e.code === 'Space' && !/^(BUTTON|SELECT)$/.test(e.target && e.target.tagName)) e.preventDefault();
  if (!playing) return;
  if (window.__race) { if (e.code === 'Escape' && !e.repeat && __race.esc) __race.esc(); return; } /* no restart, no pause, no other world in the middle of a race */
  if (e.code === 'Escape') { if (!e.repeat && !document.documentElement.classList.contains('cin-on')) pauseRide(); return; } /* during the intro flight Esc only skips it */
  const again = e.code === 'Space' || e.code === 'KeyT'; /* from the start, clock at zero */
  if (window.__noRestart && (again || e.code === 'KeyR')) { if (!e.repeat) window.__noRestart(e.code); }
  else if (again) { if (!e.repeat) restartRun(); }
  else if (e.code === 'KeyR' && !finished) respawn();
  if (e.code === 'KeyF') startAnim('inspect');
  if (e.code === 'KeyV') { wSkin++; buildKnife(); }
  if (e.code === 'KeyB' && HL.length && handModel !== 'real') { hSkin++; buildKnife(); }
  if (e.code === 'KeyG' && TL().length && !e.repeat) { const L = TL(), i = L.findIndex(t => t.id === themeId); changeWorld(L[(i + 1) % L.length].id); toast('THEME: ' + L[(i + 1) % L.length].name.toUpperCase()); }
  if (/^Digit[1-9]$/.test(e.code)) { const n = +e.code.slice(5) - 1; if (n < WL.length) { wIdx = n; wSkin = 0; buildKnife(); } }
  if (e.code === 'KeyM') { mouseMode = !mouseMode; toast(mouseMode ? 'MOUSE-ONLY CONTROLS' : 'KEYBOARD STRAFE (A/D)'); }
});
addEventListener('keyup', e => K[e.code] = false);
let freeMode = false; /* fallback when pointer lock is blocked (embedded/sandboxed pages): cursor hidden, raw mouse deltas */
addEventListener('mousemove', e => {
  if (!playing || (document.pointerLockElement !== canvas && !freeMode && !window.__race)) return;
  const k = sens * 0.022 * Math.PI / 180; // m_yaw 0.022 deg/count * sensitivity
  yaw -= e.movementX * k; pitch -= e.movementY * k; yawAcc -= e.movementX * k;
  pitch = Math.max(-1.55, Math.min(1.55, pitch));
});
const mp = $('maps');
const mapCards = MAPS.map(m => { const b = document.createElement('div'), id = m.id; b.dataset.map = id; b.addEventListener('click', e => { e.stopPropagation(); if (id !== MAP.id) changeMap(id); }); mp.appendChild(b); return b; });
function paintMaps() { /* names, difficulty, best times and which one is chosen */
  mapCards.forEach((b, i) => { const m = MAPS[i]; if (m.hidden) { b.style.display = 'none'; return; } const bt = parseFloat(localStorage.getItem('skysurf_best_' + m.id) || '0'), h = m.name + '<small>' + m.diff + (bt ? ' · ' + fmt(bt) : '') + '</small>'; b.classList.add('map'); b.classList.toggle('sel', m === MAP); if (b._h !== h) b.innerHTML = b._h = h; });
}
paintMaps();
$('sensr').value = sens; $('sensv').textContent = sens.toFixed(1);
$('sensr').addEventListener('input', e => { sens = +e.target.value; $('sensv').textContent = sens.toFixed(1); localStorage.setItem('skysurf_sens', sens); });
$('sensr').addEventListener('click', e => e.stopPropagation());
['master', 'music', 'sfx', 'wind', 'steps', 'voice'].forEach(k => { const r = $('vol_' + k); r.value = VOL[k]; r.addEventListener('input', e => { VOL[k] = +e.target.value; applyVol(); }); r.addEventListener('click', e => e.stopPropagation()); });
applyVol();
{ const mb = document.getElementById('muteBtn'); if (mb) { mb.addEventListener('click', e => { e.stopPropagation(); setMuted(!muted); mb.blur(); }); mb.addEventListener('pointerdown', e => e.stopPropagation()); } setMuted(muted); addEventListener('keydown', e => { if ((e.code === 'KeyN' || e.code === 'End') && !e.repeat) { setMuted(!muted); if (typeof toast === 'function') toast(muted ? 'SOUND OFF' : 'SOUND ON'); } }); }
{ const b = $('opt_bob'); if (b) { b.checked = bobOn; b.addEventListener('change', e => { bobOn = b.checked; localStorage.setItem('skysurf_bob', bobOn ? '1' : '0'); }); b.addEventListener('click', e => e.stopPropagation()); } }
window.__mapInfo = () => ({ id: MAP.id, name: MAP.name });
/* ---------- the mouse, Esc and full screen ---------- */
/* In full screen Chrome and Edge can hand Esc to the game: a short press only pauses, holding it leaves full screen, and the mouse comes straight back.
   Other browsers end full screen and take the mouse away themselves: then the mouse is back after a second (mouseWait), and going on asks for full screen again. */
const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement;
let escOurs = false, letGoAt = -1e9, fsBack = false, letGo = false, ours = false;
function onFullscreen() {
  const KB = navigator.keyboard; if (fsEl()) { fsBack = false; if (KB && KB.lock) KB.lock(['Escape']).then(() => { escOurs = true; }, () => {}); }
  else { fsBack = !escOurs && (playing || performance.now() - letGoAt < 600); escOurs = false; try { if (KB && KB.unlock) KB.unlock(); } catch (e) {} }
}
document.addEventListener('fullscreenchange', onFullscreen); document.addEventListener('webkitfullscreenchange', onFullscreen);
{ const ex = document.exitPointerLock; if (ex) document.exitPointerLock = function () { letGo = !!document.pointerLockElement; ex.call(document); }; } /* whoever in the game lets go of the mouse: it was not the browser */
window.__mouseWait = () => Math.max(0, 1300 - (performance.now() - letGoAt)); /* after the browser itself took the mouse away it refuses to hand it back for a second */
window.__mouseOurs = () => ours; /* the game let go of the mouse itself: it can have it back without a click */
function lockMouse() { const plain = () => { try { const p = canvas.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (e) {} }; try { const p = canvas.requestPointerLock({ unadjustedMovement: true }); if (p && p.catch) p.catch(plain); } catch (e) { plain(); } }
window.__audio = () => { initAudio(); if (actx && actx.state === 'suspended') actx.resume(); };
window.__lock = () => { if (!matchMedia('(pointer: coarse)').matches && document.pointerLockElement !== canvas) lockMouse(); };
canvas.addEventListener('click', () => { if (playing && !freeMode) window.__lock(); });
$('go').addEventListener('click', () => {
  initAudio(); if (actx && actx.state === 'suspended') actx.resume();
  lockMouse(); const el = document.documentElement, full = el.requestFullscreen || el.webkitRequestFullscreen;
  if (fsBack && full && !fsEl()) try { const p = full.call(el); if (p && p.then) p.then(() => { if (!freeMode) window.__lock(); }, () => {}); } catch (e) {} /* should the mouse get lost on the way: take it once more */
  fsBack = false;
  setTimeout(() => { if (document.pointerLockElement !== canvas && !playing) { freeMode = true; playing = true; $('overlay').style.display = 'none'; canvas.style.cursor = 'none'; document.body.style.cursor = 'none'; if (!matchMedia('(pointer: coarse)').matches) toast('POINTER LOCK BLOCKED: free-mouse mode (ESC to pause)'); } }, 450);
});
function pauseRide() { /* the game itself lets go of the mouse, so it can have it back at once */
  if (window.__race) { if (__race.esc) __race.esc(); return; }
  freeMode = false; playing = false; ours = true; $('overlay').style.display = 'flex'; document.body.style.cursor = canvas.style.cursor = ''; for (const k in K) K[k] = false;
  try { document.exitPointerLock(); } catch (e) {}
}
/* Esc outside a ride: closes what is open, like a back button (in full screen it does not end full screen any more) */
addEventListener('keydown', e => {
  if (e.code !== 'Escape' || e.repeat || playing) return; const open = s => { const el = document.querySelector(s); return !!el && getComputedStyle(el).display !== 'none'; }, back = document.querySelector('#hsRoot.on [data-close]');
  if (open('#lb')) Leaderboard.close(); else if (open('#rtp')) RandomPreview.close(); else if (open('#mpPanel')) Multiplayer.close(); else if (back) back.click(); else if (open('#rsRoot') && window.Results) Results.act('menu'); else return;
  e.preventDefault(); e.stopImmediatePropagation();
}, true);
addEventListener('blur', () => { for (const k in K) K[k] = false; });
document.addEventListener('visibilitychange', () => { if (document.hidden) for (const k in K) K[k] = false; });
document.addEventListener('pointerlockchange', () => {
  if (freeMode && document.pointerLockElement !== canvas) return;
  if (window.__race) { letGo = false; return; } /* a race goes on without the mouse */
  playing = document.pointerLockElement === canvas; if (playing) freeMode = false; else { ours = letGo; if (!letGo) letGoAt = performance.now(); }
  letGo = false;
  $('overlay').style.display = playing ? 'none' : 'flex';
  if (!playing) for (const k in K) K[k] = false;
});
function resize() { const vw = window.__appW ? __appW() : innerWidth, vh = window.__appH ? __appH() : innerHeight; renderer.setSize(vw, vh, false); post.resize(); camera.aspect = weaponCam.aspect = vw / vh; camera.updateProjectionMatrix(); weaponCam.updateProjectionMatrix(); }
addEventListener('resize', resize); addEventListener('orientationchange', () => { setTimeout(resize, 150); setTimeout(resize, 600); }); window.__resize = resize; resize();

// ---------- render loop (fixed 128 Hz physics, interpolated camera) ----------
let last = performance.now(), acc = 0;
function updateStreaks() {
  const sp = Math.hypot(vel.x, vel.y, vel.z), arr = streakGeo.attributes.position.array;
  const vdx = sp > 1 ? vel.x / sp : 0, vdy = sp > 1 ? vel.y / sp : 0, vdz = sp > 1 ? vel.z / sp : -1;
  for (let i = 0; i < NS; i++) {
    const a = streakAnchors[i];
    const rx = a.x - camera.position.x, ry = a.y - camera.position.y, rz = a.z - camera.position.z;
    if (rx * rx + ry * ry + rz * rz > 1300 * 1300 || rx * vdx + ry * vdy + rz * vdz < -400) {
      a.set(camera.position.x + vdx * Math.random() * 1000 + (Math.random() - .5) * 900,
        camera.position.y + vdy * Math.random() * 1000 + (Math.random() - .5) * 900,
        camera.position.z + vdz * Math.random() * 1000 + (Math.random() - .5) * 900);
    }
    const len = Math.min(sp * 0.05, 260);
    const o6 = i * 6; arr[o6] = a.x; arr[o6 + 1] = a.y; arr[o6 + 2] = a.z; arr[o6 + 3] = a.x - vdx * len; arr[o6 + 4] = a.y - vdy * len; arr[o6 + 5] = a.z - vdz * len;
  }
  streakGeo.attributes.position.needsUpdate = true;
  streakMat.opacity = Math.max(0, Math.min(.5, (sp - 900) / 1800));
}
let menuSkip = 0; const ovEl = $('overlay');
/* menu open: draw the world every other frame (it sits behind a dark overlay) so the menu's animations stay buttery */
function frame(now) {
  requestAnimationFrame(frame); const dark = window.Curtain && Curtain.dark; if (window.StaticBatch) StaticBatch.tick(dark ? 40 : playing ? 2 : 9);
  if (dark) { const s = now / 1000, dt = Math.min(.1, (now - last) / 1000); last = lastFrameT = now; animCbs.forEach(f => f(s, dt)); return; } /* nobody sees it: the world only moves, so that the merging knows what stays still */
  if (!playing && !window.__film && ovEl.style.display !== 'none' && (menuSkip++ & 1)) { lastFrameT = now; return; }
  renderFrame(now); Minimap.draw();
}
/* ---------- picture quality ----------
   AUTO counts the pictures that come too late. A screen shows 60 a second, so one that misses its turn stays twice as long: that is the jerk you feel, even when the average looks fine.
   Too many late ones: fewer points per picture, at once. If that does not help, the picture is not the reason: back to the sharper one.
   Sharper again only between two rides, after a long smooth stretch. A level that was too much gets another try after a minute and a half, then after three, six ... A level that proved itself is remembered for every world. */
const Q = (() => {
  const LV = [1, .875, .75, .625, .5], BUDGET = 3.2e6; let lv = 0, n = 0, late = 0, sum = 0, bad = 0, good = 0, hold = 0, was = 0, idle = 0, from = 0, key = '', kept = '', futile = 0; const tooMuch = {};
  const full = () => canvas.clientWidth * canvas.clientHeight * Math.min(devicePixelRatio, 2) ** 2 || 1;
  const put = s => { if (qScale === s) return; qScale = s; renderer.setPixelRatio(basePR()); resize(); };
  const set = l => { lv = l; n = late = sum = bad = good = 0; hold = 20; put(LV[l]); }, keep = () => { const v = lv + '@' + Math.round(full() / 1e5); if (kept !== key + v) try { localStorage.setItem('skysurf_lv_' + key, v); kept = key + v; } catch (e) {} };
  function world(id) { /* where to begin: the level that was good here last time on this screen, else about as many points as a good laptop draws in time */
    key = id; if (qMode !== 'auto') { mode(); return; } let l = 0; while (l < LV.length - 1 && full() * LV[l] * LV[l] > BUDGET) l++;
    const m = /^(\d)@(\d+)$/.exec(localStorage.getItem('skysurf_lv_' + id) || ''); if (m && Math.abs(m[2] * 1e5 / full() - 1) < .15) l = Math.min(LV.length - 1, +m[1]); was = idle = 0; set(l);
  }
  function mode() { if (qMode === 'auto') world(key); else put({ high: 1, med: .75, low: .5 }[qMode] || 1); }
  function sharper() { /* a new ride begins */
    const t = tooMuch[key + (lv - 1)]; if (qMode !== 'auto' || !lv || good < 40 || t && performance.now() - t.at < 45e3 * 2 ** t.n) return; was = 0; set(lv - 1);
  }
  function frame(ms) {
    if (qMode !== 'auto' || !playing || document.hidden || window.__freeze || ms > 250) return; if (hold > 0) { hold--; return; }
    n++; sum += ms; if (ms > 22) late++; if (n < 60) return;
    const avg = sum / n, share = late / n; n = late = sum = 0; good = share < .03 ? good + avg * .06 : 0; /* seconds */ if (good > 8) keep();
    if (idle > 0) { idle--; return; }
    if (was) { const helped = avg < was * .94; was = 0; if (helped) keep(); if (!helped && share > .12) { if (!from) from = lv - 1; else { const back = from - 1 < 0 ? 0 : from - 1; from = 0; idle = 45 * ++futile; set(back); return; } } else from = 0; }
    bad = share > .12 ? bad + (avg > 28 ? 2 : 1) : 0; if (bad < 2 || lv === LV.length - 1) return;
    const t = tooMuch[key + lv] || (tooMuch[key + lv] = { n: 0 }); t.n++; t.at = performance.now(); set(Math.min(LV.length - 1, lv + (avg > 36 ? 2 : 1))); was = avg;
  }
  return { world, mode, sharper, frame, state: () => ({ level: lv, scale: qScale, good, idle }) };
})();
let lastFrameT = performance.now();
let shadowFr = 0;
const hudEls = {}, hudVal = {};
function hudSet(id, prop, v) {
  const key = id + '.' + prop; if (hudVal[key] === v) return; hudVal[key] = v;
  const el = hudEls[id] || (hudEls[id] = $(id));
  if (prop === 'width') el.style.width = v; else el[prop] = v;
}
function renderFrame(now) {
  Q.frame(Math.max(1, (now - lastFrameT) || 16)); lastFrameT = now; renderer.info.reset();
  const dt = Math.min(0.1, (now - last) / 1000); last = now;
  if (playing && !window.__freeze) { acc += dt * (window.__timeScale || 1); /* tutorial slow motion */ while (acc >= DT) { tick(DT); acc -= DT; } }
  const a = playing ? acc / DT : 1;
  rpos.copy(ppos).lerp(pos, Math.min(1, a));
  camera.position.set(rpos.x, rpos.y + EYE, rpos.z);
  const hs = Math.hypot(vel.x, vel.z);
  stepUpdate(dt, hs);
  camera.position.y += stp.bob; camera.rotation.set(pitch + stp.pit, yaw + stp.yaw, stp.roll);
  camera.fov = 74 + Math.min(6, hs * 0.002);
  if (window.View3D) { const V = window.View3D; if (!window.__camHook || V.running()) V.check(); } /* the 3D view (view3d.js) */
  if (window.__camHook) { try { window.__camHook(camera, now, dt); } catch (e) { window.__camHook = null; } }
  if (!window.__camHook && window.Hero) Hero.off(); /* looking through his eyes again: he must not stand in the picture */
  camera.updateProjectionMatrix();
  sky.position.copy(camera.position);
  if ((shadowFr++ & 1) === 0) { sun.position.copy(rpos).addScaledVector(SUN, 6000); sun.target.position.copy(rpos); renderer.shadowMap.needsUpdate = true; } /* shadow pass every 2nd frame; light only moves when the map is refreshed so they stay aligned */
  updateStreaks(); if (window.__film) streakMat.opacity = 0; /* the player is filmed from outside: no speed lines, no blur */
  hudSet('spd', 'textContent', Math.round(hs));
  hudSet('timer', 'textContent', fmt(runTime));
  hudSet('best', 'textContent', best ? 'Best ' + fmt(best) : '');
  hudSet('prog', 'width', Math.min(100, curIdx / FINISH0 * 100).toFixed(1) + '%');
  const st = grounded ? 'On ground' : surfing ? 'Surfing' : 'Airborne';
  hudSet('state', 'textContent', st); hudSet('state', 'className', grounded ? 'g' : surfing ? 's' : '');
  hudSet('sync', 'width', (sync * 100).toFixed(0) + '%');
  if (windGain) { const s = Math.min(1, hs / 2200); windGain.gain.value = s * s * .6 * MV() * VOL.wind * 1.12; windFilt.frequency.value = 300 + s * 2200; }
  updateWeapon(dt, hs);
  castCd -= dt; updateSpellFx(dt, now / 1000);
  animCbs.forEach(f => f(now / 1000, dt));
  renderer.autoClear = false;
  renderer.setRenderTarget(post.rt); renderer.clear(); if (window.StaticBatch) StaticBatch.draw(camera);
  renderer.render(scene, camera);
  if (window.View3D && View3D.running() && playing) View3D.note(camera);
  if (curModel && !window.__camHook && !(window.View3D && View3D.running())) { renderer.clearDepth(); renderer.render(weaponScene, weaponCam); }
  renderer.setRenderTarget(null);
  post.run(now / 1000, window.__film ? 0 : Math.max(0, Math.min(1, (hs - 1200) / 2500)));
}


// =====================================================================
// SPELL ENGINE: env for SpellPack effects, lens distortion, shake/flash, drones
// =====================================================================
const spellLights = [0, 1].map(() => { const l = new THREE.PointLight(0xffffff, 0, 3000, 2); scene.add(l); return l; });
const dstH = [], shk = { a: 0, t: 0, d: 0 }, fl = { c: [1, 1, 1], s: 0, t: 0, d: 0 };
const rcast = new THREE.Raycaster(), rcP = new THREE.Vector3(), rcN = new THREE.Vector3(), rcRes = { point: rcP, normal: rcN, dist: 0 };
const targets = [];
const droneGeo = new THREE.OctahedronGeometry(1, 0), droneMat = new THREE.MeshStandardMaterial({ color: 0x1b1f33, metalness: .9, roughness: .25, emissive: new THREE.Color(1.6, 0.5, 0.2), emissiveIntensity: 1 });
const droneCore = new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 2, 0.6) });
const bursts = []; let drones = []; const _d1 = new THREE.Object3D(), GONE = new THREE.Matrix4().makeScale(0, 0, 0);
function makeBurst() { const n = 40, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3)); const p = new THREE.Points(g, new THREE.PointsMaterial({ size: 26, color: new THREE.Color(4, 1.8, .6), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, sizeAttenuation: true })); p.visible = false; p.frustumCulled = false; p.userData = { v: new Float32Array(n * 3), t: 0 }; scene.add(p); return p; }
for (let i = 0; i < 8; i++) bursts.push(makeBurst());
function spawnDrones() {
  drones.forEach(m => { scene.remove(m.parent); m.dispose(); }); targets.length = 0;
  for (let i = 18; i < N - 14; i += 22) {
    const pp = path[i], side = ((i / 22) | 0) % 2 ? 1 : -1, off = side * (80 + (Math.random() * 200 | 0));
    const home = new THREE.Vector3(pp.p[0] + pp.r[0] * off, pp.p[1] + 230, pp.p[2] + pp.r[2] * off);
    targets.push({ pos: home.clone(), home, vel: new THREE.Vector3(), radius: 55, alive: true, respawn: 0, ph: i });
  }
  drones = targets.length ? [droneMat, droneCore].map(m => { const d = new THREE.InstancedMesh(droneGeo, m, targets.length); d.frustumCulled = false; nest(d, g => { scene.add(g); return g; }); return d; }) : []; /* the shells, and the glowing hearts in them: two draw steps for all */
}
function explodeAt(pos) {
  const b = bursts.find(x => !x.visible) || bursts[0], a = b.geometry.attributes.position.array, v = b.userData.v;
  for (let i = 0; i < 40; i++) { a[i * 3] = pos.x; a[i * 3 + 1] = pos.y; a[i * 3 + 2] = pos.z; const th = Math.random() * 6.283, ph = Math.acos(2 * Math.random() - 1), sp = 150 + Math.random() * 500; v[i * 3] = Math.sin(ph) * Math.cos(th) * sp; v[i * 3 + 1] = Math.cos(ph) * sp; v[i * 3 + 2] = Math.sin(ph) * Math.sin(th) * sp; }
  b.geometry.attributes.position.needsUpdate = true; b.userData.t = 0; b.visible = true; b.material.opacity = 1;
}
function updateDrones(dt, tm) {
  for (let i = 0; i < targets.length; i++) {
    const t = targets[i]; if (!t.alive) { t.respawn -= dt; if (t.respawn <= 0) { t.alive = true; t.pos.copy(t.home); t.vel.set(0, 0, 0); } drones.forEach(d => d.setMatrixAt(i, GONE)); continue; }
    t.pos.addScaledVector(t.vel, dt); t.vel.multiplyScalar(Math.max(0, 1 - 1.5 * dt)); t.pos.x += (t.home.x - t.pos.x) * 0.4 * dt; t.pos.y += (t.home.y - t.pos.y) * 0.4 * dt; t.pos.z += (t.home.z - t.pos.z) * 0.4 * dt;
    _d1.position.set(t.pos.x, t.pos.y + Math.sin(tm * 1.7 + t.ph) * 14, t.pos.z); _d1.rotation.set(Math.sin(tm + t.ph) * .3, tm * 0.8 + t.ph, 0);
    _d1.scale.setScalar(34); _d1.updateMatrix(); drones[0].setMatrixAt(i, _d1.matrix); _d1.scale.setScalar(14); _d1.updateMatrix(); drones[1].setMatrixAt(i, _d1.matrix);
  }
  drones.forEach(d => { d.instanceMatrix.needsUpdate = true; });
  for (const b of bursts) if (b.visible) { b.userData.t += dt; const a = b.geometry.attributes.position.array, v = b.userData.v; for (let i = 0; i < 40; i++) { a[i * 3] += v[i * 3] * dt; a[i * 3 + 1] += (v[i * 3 + 1] - 600 * b.userData.t) * dt; a[i * 3 + 2] += v[i * 3 + 2] * dt; } b.geometry.attributes.position.needsUpdate = true; b.material.opacity = Math.max(0, 1 - b.userData.t / 1.4); if (b.userData.t > 1.4) b.visible = false; }
}
const spellEnv = {
  THREE, scene, camera, time: 0, playerVel: vel, lights: spellLights, targets, rnd: () => Math.random(),
  raycast(o, d, maxD) {
    if (!rampMeshRef) return null; rcast.set(o, d); rcast.far = maxD || 5000;
    const h = rcast.intersectObject(rampMeshRef, false)[0]; if (!h) return null;
    rcP.copy(h.point); rcN.copy(h.face.normal); if (rcN.dot(d) > 0) rcN.negate(); rcRes.dist = h.distance; return rcRes;
  },
  shake(a, d) { shk.a = Math.max(shk.a * (shk.t > 0 ? 1 : 0), a); shk.d = d; shk.t = d; },
  flash(c, s, d) { fl.c = c; fl.s = s; fl.d = d; fl.t = d; },
  distort(pos, radius, strength, life) { const h = { pos: pos.clone ? pos.clone() : new THREE.Vector3(pos.x, pos.y, pos.z), radius, strength, life }; if (dstH.length >= 4) dstH.shift(); dstH.push(h); return h; },
  hitTargets(pos, radius, strength, dir) {
    let n = 0;
    for (const t of targets) {
      if (!t.alive) continue; const dx = t.pos.x - pos.x, dy = t.pos.y - pos.y, dz = t.pos.z - pos.z, dd = Math.hypot(dx, dy, dz);
      if (dd > radius + t.radius) continue; n++;
      if (strength >= 1) { t.alive = false; t.respawn = 7; explodeAt(t.pos); score += 100; toast('DRONE DOWN +100'); }
      else { const k = strength * 900 / Math.max(1, dd / 200 + 1); if (dir) t.vel.addScaledVector(dir, k); else t.vel.set(dx, dy, dz).normalize().multiplyScalar(k); }
    }
    return n;
  }
};
let score = 0;
const _dv = new THREE.Vector3();
function updateSpellFx(dt, tm) {
  spellEnv.time = tm;
  updateDrones(dt, tm);
  // distortion uniforms
  let n = 0; const U = post.U;
  for (let i = dstH.length - 1; i >= 0; i--) { const h = dstH[i]; h.life -= dt; if (h.life <= 0 || h.strength <= 0) dstH.splice(i, 1); }
  for (const h of dstH) {
    _dv.copy(h.pos).project(camera); if (_dv.z > 1 || Math.abs(_dv.x) > 1.6 || Math.abs(_dv.y) > 1.6) continue;
    const dist = camera.position.distanceTo(h.pos), tanH = Math.tan(camera.fov * Math.PI / 360);
    U.dst.value[n].set(_dv.x * .5 + .5, _dv.y * .5 + .5, Math.min(.9, h.radius / (dist * 2 * tanH)), h.strength); n++;
  }
  U.dstN.value = n; U.aspect.value = camera.aspect;
  { _dv.copy(camera.position).addScaledVector(SUN, 6000).project(camera); const front = _dv.z < 1; U.sunUv.value.set(_dv.x * .5 + .5, _dv.y * .5 + .5); if (!front) U.sunUv.value.set(9, 9); }
  // flash
  if (fl.t > 0) { fl.t -= dt; const k = Math.max(0, fl.t / fl.d); U.flashC.value.set(fl.c[0], fl.c[1], fl.c[2], fl.s * k * k); } else U.flashC.value.w = 0;
  // shake (applied to camera rotation after set)
  if (shk.t > 0) { shk.t -= dt; const k = Math.max(0, shk.t / shk.d) * shk.a; camera.rotation.x += (Math.random() - .5) * .05 * k; camera.rotation.y += (Math.random() - .5) * .05 * k; camera.rotation.z += (Math.random() - .5) * .06 * k; camera.position.x += (Math.random() - .5) * 6 * k; camera.position.y += (Math.random() - .5) * 6 * k; }
  for (const k in spellInst) { try { spellInst[k].update(dt, tm); } catch (e) { console.error(e); delete spellInst[k]; } }
}
const spellInst = {};
function getSpell(w) {
  if (!w.spell) return null;
  if (!spellInst[w.id]) { try { spellInst[w.id] = w.spell.create(spellEnv); } catch (e) { console.error('spell create', w.id, e); return null; } }
  return spellInst[w.id];
}
window.__env = spellEnv;
let castCd = 0;
function castSpell() {
  const w = WL[wIdx]; if (!w || !w.spell || castCd > 0) return false; const sp = getSpell(w); if (!sp) return false;
  castCd = 0.7; const d = new THREE.Vector3(); camera.getWorldDirection(d);
  const o = camera.position.clone().addScaledVector(d, 60); o.y -= 8;
  try { sp.cast(o, d); } catch (e) { console.error(e); }
  startAnim('stab'); return true;
}

// =====================================================================
// WEAPONS (first-person knife viewmodel, rendered in its own pass)
// =====================================================================
if (window.Weapons_makeEnv) weaponScene.environment = Weapons_makeEnv();
weaponScene.add(new THREE.HemisphereLight(0xffffff, 0x8899bb, 1.1));
{ const wd = new THREE.DirectionalLight(0xffffff, 2.4); wd.position.set(1, 2, 1.5); weaponScene.add(wd); }
var WL = (window.KnifePack && window.KnifePack.length ? window.KnifePack : (window.Weapons && window.Weapons.list)) || [];
if (window.SpellPack && window.SpellPack.length) WL = WL.concat(window.SpellPack.map(sp => ({ id: 'sp_' + sp.id, name: '\u2726 ' + sp.name, skins: ['Spell'], spell: sp, build: () => new THREE.Group() })));
var HL = (window.Hands && window.Hands.skins) || [], hSkin = parseInt(localStorage.getItem('skysurf_hand') || '0') || 0;
var wIdx = Math.max(0, Math.min(parseInt(localStorage.getItem('skysurf_knife') || '0') || 0, WL.length - 1));
var wSkin = parseInt(localStorage.getItem('skysurf_skin') || '0') || 0;
const vm = new THREE.Group(); vm.scale.setScalar(0.55); weaponScene.add(vm);
var curModel = null, anim = { type: 'draw', t: 0 }, vmT = 0, sway = 0, lean = 0;
/* hand model: 'real' = artist-made rigged arms (hand5), 'h4' = Blender-posed grip (hand4), 'classic' = procedural rig */
var handModel = localStorage.getItem('skysurf_handModel') || 'real';
function applyHandModel() { window.__hand4 = handModel !== 'classic'; document.documentElement.classList.toggle('no-gloves', handModel === 'real'); } /* the realistic arms wear no gloves: the menu and the key hints leave them out */
applyHandModel();
function oldHands() { const p = window.Packs && handModel !== 'real' && Packs.hands(); if (p) p.then(buildKnife); else buildKnife(); } /* their files only come when somebody wants them (packs.js) */
function buildKnife() {
  if (curModel) { const h5o = curModel.userData.h5; if (h5o) { weaponScene.remove(h5o.group); Hand5.dispose(h5o); } else vm.remove(curModel); curModel.traverse(o => { if (o.geometry) o.geometry.dispose(); }); curModel = null; }
  if (handModel === 'real' && window.Hand5 && !Hand5.ready()) { Hand5.load().then(buildKnife, e => { console.error(e); handModel = 'h4'; applyHandModel(); oldHands(); }); return; }
  const w = WL[wIdx]; if (!w) { $('wname').textContent = ''; return; }
  const skins = w.skins || ['Default']; wSkin = ((wSkin % skins.length) + skins.length) % skins.length;
  try {
    const kn = w.build(wSkin); curModel = new THREE.Group();
    if (handModel === 'real' && !w.spell && window.Hand5 && Hand5.ready()) {
      const h5 = Hand5.create(); curModel.add(Hand5.fitKnife(kn)); h5.socket.add(curModel); weaponScene.add(h5.group); curModel.userData.h5 = h5;
      window.__knifeId = w.id; anim = { type: 'draw', t: 0 };
      $('wname').textContent = (w.name + ' · ' + skins[wSkin]).toUpperCase();
      localStorage.setItem('skysurf_knife', wIdx); localStorage.setItem('skysurf_skin', wSkin);
      const ks5 = $('knifeSel'), ss5 = $('skinSel'); if (ks5) ks5.value = wIdx;
      if (ss5) { ss5.innerHTML = ''; skins.forEach((n, i) => { const o = document.createElement('option'); o.value = i; o.textContent = n; ss5.appendChild(o); }); ss5.value = wSkin; }
      return;
    }
    curModel.add(kn);
    if (w.spell) { const sp = getSpell(w); if (sp && sp.held) { sp.held.position.set(0, 0.1, 0.1); curModel.add(sp.held); } curModel.userData.isSpell = true; }
    if (window.Hands && HL.length) { hSkin = ((hSkin % HL.length) + HL.length) % HL.length; window.__knifeId = w.id; const hd = Hands.build(hSkin); if (!hd.userData.noMirror) hd.scale.x = -1; curModel.add(hd); curModel.userData.hand = hd; const hs2 = $('handSel'); if (hs2) hs2.value = hSkin; localStorage.setItem('skysurf_hand', hSkin); }
  } catch (e) { console.error(e); curModel = null; return; }
  vm.add(curModel); anim = { type: 'draw', t: 0 };
  $('wname').textContent = (w.name + ' · ' + skins[wSkin]).toUpperCase();
  localStorage.setItem('skysurf_knife', wIdx); localStorage.setItem('skysurf_skin', wSkin);
  const ks = $('knifeSel'), ss = $('skinSel'); if (ks) ks.value = wIdx;
  if (ss) { ss.innerHTML = ''; skins.forEach((n, i) => { const o = document.createElement('option'); o.value = i; o.textContent = n; ss.appendChild(o); }); ss.value = wSkin; }
}
function startAnim(type) { if (!curModel) return; if (anim.type !== 'idle' && anim.type !== 'draw' && type !== 'draw') return; anim = { type, t: 0 }; }
const stp = { ph: 0, w: 0, bob: 0, roll: 0, pit: 0, yaw: 0, last: 0, vc: 0, air: 0, pyaw: 0, turn: 0, shk: 0 };
function stepUpdate(dt, hs) {
  const contact = (grounded || surfing) && playing;
  const wasW = stp.w;
  stp.w += ((contact ? 1 : 0) - stp.w) * Math.min(1, dt * 8);
  const sp = Math.min(1, hs / 2200), loco = !!(window.Loco && Loco.active());
  /* yaw rate -> turn amount (-1..1, + = turning right) */
  let dy = yaw - stp.pyaw; stp.pyaw = yaw; if (dy > Math.PI) dy -= 2 * Math.PI; if (dy < -Math.PI) dy += 2 * Math.PI;
  stp.turn += ((Math.max(-1, Math.min(1, -dy / Math.max(dt, 1e-3) / 3.5))) - stp.turn) * Math.min(1, dt * 6);
  if (contact) { if (window.SkySfx && stp.air > .35 && !loco) SkySfx.play(stp.air > 1.2 ? 'hard_land' : 'land', .55); if (stp.air > .22 && loco) Loco.land(Math.min(1, .25 + stp.air * .7)); stp.air = 0; } else if (playing) stp.air += dt;
  if (loco) Loco.update(dt, Math.min(1, hs / 2400), stp.w, stp.air, stp.turn);
  const cam = loco ? Loco.cam() : null;
  if (contact) stp.ph += dt * (loco ? 1.3 + sp * 2.2 : 2.1 + sp * 2.0); /* how fast the head moves up and down. It makes no sound */
  const foot = Math.sin(stp.ph * Math.PI);                 /* one cycle = two steps */
  const amp = bobOn ? stp.w * (.6 + .4 * sp) : 0;
  const dip = Math.abs(Math.sin(stp.ph * Math.PI)), kb = cam ? cam.bob : 1, kr = cam ? cam.roll : 1;
  stp.bob = -dip * 9.5 * amp * kb;          /* head dips on each footfall (units; eye height is 48) */
  stp.roll = foot * 0.019 * amp * kr;     /* sways side to side with the stride */
  stp.pit = -dip * 0.016 * amp * kb;      /* nods down on each footfall */
  stp.yaw = foot * 0.0055 * amp * kr;
  stp.shk = (bobOn && cam && cam.shake) ? cam.shake * 1.35 * stp.w * (.3 + .7 * sp) : 0;  /* vehicle vibration */
  if (stp.shk) stp.bob += (Math.random() - .5) * 2 * stp.shk;
}
const vmS = { x: 0, y: 0, z: 0, rx: 0, ry: 0, rz: 0, vx: 0, vy: 0, vz: 0, vrx: 0, vry: 0, vrz: 0, land: 0, wasAir: false, air: 0, vyPrev: 0 };
function updateWeapon(dt, hs) {
  window.__vmS = vmS; window.__vmRef = vm;
  if (!curModel) return;
  vmT += dt;
  // landing kick + airborne float
  const inAir = !grounded && !surfing;
  if (vmS.wasAir && !inAir) vmS.land = Math.min(1, Math.abs(vmS.vyPrev) / 900);
  vmS.wasAir = inAir; vmS.vyPrev = vel.y; vmS.land *= Math.pow(.02, dt); vmS.air += ((inAir ? 1 : 0) - vmS.air) * Math.min(1, dt * 6);
  let px = 0.17, py = -0.17, pz = -0.80, rx = 0.20, ry = 0.40, rz = -0.06;
  { const hu = curModel.userData.hand; const O = hu && hu.userData.noMirror && (hu.userData.vm || window.Hand2VM); if (O) { px += O[0]; py += O[1]; pz += O[2]; rx += O[3]; ry += O[4]; rz += O[5]; } }
  const bob = Math.min(1, hs / 1500);
  py += Math.sin(vmT * 1.6) * 0.004;
  px += Math.sin(vmT * 9) * 0.003 * bob; py += Math.abs(Math.cos(vmT * 9)) * 0.004 * bob;
  sway += (Math.max(-1, Math.min(1, -yawVel * 0.18)) * 0.12 - sway) * 0.12;
  const HH = curModel.userData.hand ? 0.22 : 1;
  ry += sway * HH; rz += sway * 0.6 * HH; px += sway * 0.15 * HH;
  lean += ((surfing ? 1 : 0) - lean) * 0.1; rz += lean * 0.12 * HH; py -= lean * 0.012;
  anim.t += dt;
  const H5 = curModel.userData.h5;
  const D = (H5 ? Hand5.DUR : { draw: .45, slash: .4, stab: .35, inspect: 2.4 })[anim.type];
  if (D) {
    const k = Math.min(1, anim.t / D), pk = Math.sin(k * Math.PI);
    if (H5) { /* the arm's own baked clips play this action */ }
    else if (anim.type === 'draw') { const e = 1 - Math.pow(1 - k, 3); py -= (1 - e) * 0.5; rx += (1 - e) * 0.9; }
    else if (anim.type === 'slash') { rz -= pk * 1.1 * HH; ry -= pk * 0.9 * HH; px -= pk * 0.25 * HH; rx += pk * 0.3 * HH; }
    else if (anim.type === 'stab') { pz -= pk * 0.35; py += pk * 0.05; rx -= pk * 0.15; }
    else if (anim.type === 'inspect') { const e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; if (HH < 1) { ry += Math.sin(k * Math.PI * 2) * .5; rz += Math.sin(k * Math.PI) * .35; } else { ry += e * Math.PI * 2; rz += Math.sin(k * Math.PI * 2) * .6; } pz += pk * 0.12; px -= pk * 0.12; rx += pk * 0.3 * HH; }
    if (k >= 1) anim = { type: 'idle', t: 0 };
  }
  // breathing figure-8, speed pull-back, airborne float, landing dip
  { const br = vmT * 1.1, sp = Math.min(1, hs / 3000);
    px += Math.sin(br) * 0.0035; py += Math.sin(br * 2) * 0.0025 - vmS.land * 0.07 + vmS.air * 0.012; pz += sp * 0.03 + vmS.land * 0.04;
    rx += vmS.land * 0.22 - vmS.air * 0.07 - sp * 0.04; rz += Math.sin(br * .5) * 0.004; }
  // spring-smooth the final pose so movement feels weighty (critically damped, no overshoot on draw)
  { const T = { x: px, y: py, z: pz, rx, ry, rz }, k = 260, c = 2 * Math.sqrt(k) * 0.9, S = vmS, dts = Math.max(0, Math.min(dt, 1 / 30));
    for (const n of ['x', 'y', 'z', 'rx', 'ry', 'rz']) { const v = 'v' + n; S[v] += ((T[n] - S[n]) * k - S[v] * c) * dts; S[n] += S[v] * dts; }
    if (anim.type === 'idle' && anim.t < 0.02) { /* keep */ }
    if (!(Math.abs(S.x) < 5 && Math.abs(S.y) < 5 && Math.abs(S.z) < 5)) { S.x = px; S.y = py; S.z = pz; S.rx = rx; S.ry = ry; S.rz = rz; S.vx = S.vy = S.vz = S.vrx = S.vry = S.vrz = 0; }
    px = S.x; py = S.y; pz = S.z; rx = S.rx; ry = S.ry; rz = S.rz; }
  if (curModel.userData.hand) Hands.animate(curModel.userData.hand, vmT, curModel.userData.isSpell ? 0.18 : (anim.type === 'slash' || anim.type === 'stab') ? 1 : 0.62 + lean * 0.12, hs, { grip: (anim.type === 'slash' || anim.type === 'stab') ? 1 : 0.62 + lean * 0.12, speed: hs, action: anim.type, k: D ? Math.min(1, anim.t / D) : 0 });
  vm.position.set(px, py, pz); vm.rotation.set(rx, ry, rz);
  if (H5) {   /* real arm: baked clip + the same spring bob/sway, as small offsets from the rest pose */
    Hand5.update(H5, dt, anim.type, D ? Math.min(1, anim.t / D) : 0, vmT);
    const O5 = Hand5Cfg.pos || [0, 0, 0]; H5.group.position.set((px - 0.17) * 0.5 + O5[0], (py + 0.17) * 0.5 + O5[1], (pz + 0.80) * 0.5 + O5[2]);
    H5.group.rotation.set((rx - 0.20) * 0.5, (ry - 0.40) * 0.5, (rz + 0.06) * 0.5);
  }
}
addEventListener('mousedown', e => { if (!playing) return; if (e.button === 0) { if (!castSpell()) { startAnim('slash'); swish(2600, 700, .22, .5); if (window.SkySfx) SkySfx.play('knife_swing', .5); } } else if (e.button === 2) { if (!castSpell()) { startAnim('stab'); swish(1800, 500, .16, .45); } } });
addEventListener('contextmenu', e => e.preventDefault());
addEventListener('wheel', e => { if (!playing || !WL.length) return; wIdx = (wIdx + (e.deltaY > 0 ? 1 : -1) + WL.length) % WL.length; wSkin = 0; buildKnife(); }, { passive: true });

// =====================================================================
// THEMES (graphics presets; themes.js drives this context)
// =====================================================================
let _tl = null, _tlN = -1;
const TL = () => {
  const src = (window.ThemePack && window.ThemePack.length) ? window.ThemePack : (window.Themes ? window.Themes.list : []);
  if (_tlN === src.length && _tl) return _tl;
  const m = new Map(); src.forEach(t => m.set(t.id, t)); _tl = [...m.values()]; _tlN = src.length; return _tl;
};
var themeId = localStorage.getItem('skysurf_theme') || 'skysurf', activeDispose = null;
const decor = [], saved = [], keepMats = new Set(), uSky = sky.material.uniforms;
let defRamp, defRim, defSky, defFog, defLight;
function keepDefaults() { /* how everything looks before a world paints over it: ctx.reset() goes back to this */
saved.length = 0; keepMats.clear();
[rampMat, rimMat, slabMat, outlineMat, ...Object.values(scen), ...ringMats, ...finishMats].forEach(m => saved.push({ m, color: m.color && m.color.clone(), emissive: m.emissive && m.emissive.clone(), ei: m.emissiveIntensity, ro: m.roughness, me: m.metalness, map: m.map, gm: m.gradientMap, nm: m.normalMap, rm: m.roughnessMap, em: m.emissiveMap, ns: m.normalScale && m.normalScale.clone(), ev: m.envMapIntensity }));
defRamp = Float32Array.from(rampGeo.attributes.color.array); defRim = Float32Array.from(rimGeo.attributes.color.array);
defSky = { top: uSky.top.value.clone(), mid: uSky.mid.value.clone(), bot: uSky.bot.value.clone() };
defFog = { near: scene.fog.near, far: scene.fog.far, color: scene.fog.color.clone() };
defLight = { hi: hemi.intensity, hc: hemi.color.clone(), hg: hemi.groundColor.clone(), si: sun.intensity, sc: sun.color.clone() };
saved.forEach(s => keepMats.add(s.m));
}
keepDefaults();
const animCbs = [];
let tseed = 1234;
const ownTex = [];
const ctx = {
  THREE, scene, renderer, camera, canvas, hemi, sun, sky, get map() { return MAP; }, get ringMesh() { return ringMesh; }, fog: scene.fog, path, get N() { return N; }, rampMat, rimMat, slabMat, outlineMat, scenery: scen, ringMats, finishMats, islands: islandsGroup, clouds: cloudsGroup,
  rnd: () => (tseed = (tseed * 16807) % 2147483647) / 2147483647,
  add(o) { scene.add(o); decor.push(o); return o; },
  setSky(top, mid, bot, glow = 1) { uSky.top.value.set(...top); uSky.mid.value.set(...mid); uSky.bot.value.set(...bot); uSky.glow.value = glow; scene.fog.color.setRGB(mid[0], mid[1], mid[2], THREE.SRGBColorSpace); updateEnv(); },
  setRampTexture(src) { const t = src && src.isTexture ? src : new THREE.CanvasTexture(src); if (!(src && src.isTexture)) ownTex.push(t); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.needsUpdate = true; rampMat.map = t; rampMat.needsUpdate = true; },
  recolorRamps(hexArr, im = 0.7, om = 1.15) { const a = rampGeo.attributes.color.array, c = new THREE.Color(); for (let i = 0; i < rampK.length; i++) { c.set(hexArr[rampK[i] % hexArr.length]); const m = rampT[i] ? om : im; a[i * 3] = c.r * m; a[i * 3 + 1] = c.g * m; a[i * 3 + 2] = c.b * m; } rampGeo.attributes.color.needsUpdate = true; },
  rimColor(hex) { const a = rimGeo.attributes.color.array; if (hex == null) a.set(defRim); else { const c = new THREE.Color(hex); for (let i = 0; i < a.length; i += 3) { a[i] = c.r; a[i + 1] = c.g; a[i + 2] = c.b; } } rimGeo.attributes.color.needsUpdate = true; },
  replaceClouds(fn) { cloudsGroup.children.forEach(g => { if (!g.userData.orig) g.userData.orig = g.children.slice(); g.clear(); const n = fn(THREE, ctx.rnd); if (n) g.add(n); }); },
  replaceIslands(fn) { islandsGroup.children.forEach(g => { if (!g.userData.orig) g.userData.orig = g.children.slice(); g.clear(); const n = fn(THREE, ctx.rnd, g.userData.size); if (n) g.add(n); }); },
  setCss(f) { canvas.style.filter = f || ''; },
  setPixelation(k) { pixelK = Math.max(1, k || 1); renderer.setPixelRatio(basePR()); canvas.style.imageRendering = pixelK > 1 ? 'pixelated' : ''; resize(); },
  setTone(exp, type) { post.P.exposure = exp; post.P.tm = { aces: 1, neutral: 2, linear: 0, none: 0 }[type || 'aces']; },
  setPost(o) { post.set(o); },
  setPaint(o) { o = o || {}; post.set({ paint: o.strength || 0, paintScale: o.strokeScale == null ? 1 : o.strokeScale, paintOutline: o.outline == null ? 1 : o.outline }); },
  setRampFx(o) { const f = rampMat.userData.fx; if (!f) return; if (o.macro !== undefined) f.uMacro.value = o.macro; if (o.wear !== undefined) f.uWear.value = o.wear; if (o.detail !== undefined) f.uDetail.value = o.detail; if (o.scale !== undefined) f.uDScale.value = o.scale; if (o.wet !== undefined) f.uWet.value = o.wet; if (o.wetColor) f.uWetCol.value.setRGB(o.wetColor[0], o.wetColor[1], o.wetColor[2]); if (o.dust !== undefined) f.uDust.value = o.dust; if (o.clearcoat !== undefined) rampMat.clearcoat = o.clearcoat; if (o.clearcoatRoughness !== undefined) rampMat.clearcoatRoughness = o.clearcoatRoughness; if (o.sheen !== undefined) { rampMat.sheen = o.sheen; if (o.sheenColor) rampMat.sheenColor.setRGB(o.sheenColor[0], o.sheenColor[1], o.sheenColor[2]); } if (o.iridescence !== undefined) rampMat.iridescence = o.iridescence; if (o.anisotropy !== undefined) rampMat.anisotropy = o.anisotropy; },
  setGodRays(k, color) { post.set({ rays: k }); if (color) post.U.rayCol.value.set(color[0], color[1], color[2]); },
  addAnimated(fn) { animCbs.push(fn); },
  setEnv(k) { [rampMat, slabMat, ...finishMats].forEach(m => { m.envMapIntensity = k; }); },
  setRampMaps(o) {
    const tex = (src, srgb) => { const t = src && src.isTexture ? src : new THREE.CanvasTexture(src); if (!(src && src.isTexture)) ownTex.push(t); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (!src.isTexture) { t.anisotropy = 4; } if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; };
    if (o.map) rampMat.map = tex(o.map, true); if (o.normalMap) rampMat.normalMap = tex(o.normalMap, false); if (o.roughnessMap) rampMat.roughnessMap = tex(o.roughnessMap, false);
    if (o.normalScale) rampMat.normalScale.set(o.normalScale[0], o.normalScale[1]); rampMat.needsUpdate = true;
  },
  /* writes picture t into place i of the tile data: colour, plus its depth picture as the fourth channel */
  packTile(data, i, t, S) {
    const n = S * S * 4, cv = ctx.packCv || (ctx.packCv = document.createElement('canvas')); if (cv.width !== S) cv.width = cv.height = S; const g = cv.getContext('2d', { willReadFrequently: true });
    g.drawImage(t.image, 0, 0, S, S); data.set(g.getImageData(0, 0, S, S).data, i * n);
    if (t.height) { g.drawImage(t.height, 0, 0, S, S); const h = g.getImageData(0, 0, S, S).data; for (let k = 0, q = i * n; k < n; k += 4) data[q + k + 3] = h[k]; } else for (let q = i * n + 3; q < (i + 1) * n; q += 4) data[q] = 128;
  },
  /* a different picture on every ramp tile. o.tiles: [{ image, height (optional: depth picture, light = high), rough: 1 matt .. 0 wet, weight }]; o.size = pixels per tile. No two tiles in a row share a picture. o.data = the pictures already packed (see packTiles), so nothing stutters. */
  setRampTiles(o) {
    if (!renderer.capabilities.isWebGL2) { ctx.setRampTexture(o.tiles[0].image); return { count: 0, pick: [] }; }
    const T = o.tiles, S = o.size || T[0].image.width, data = o.data || new Uint8Array(S * S * 4 * T.length); if (!o.data) T.forEach((t, i) => ctx.packTile(data, i, t, S));
    const tx = new THREE.DataArrayTexture(data, S, S, T.length); tx.format = THREE.RGBAFormat; tx.type = THREE.UnsignedByteType; tx.colorSpace = THREE.SRGBColorSpace; tx.minFilter = THREE.LinearMipmapLinearFilter; tx.magFilter = THREE.LinearFilter; tx.wrapS = tx.wrapT = THREE.ClampToEdgeWrapping; tx.generateMipmaps = true; tx.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); tx.needsUpdate = true; ownTex.push(tx);
    tx.onUpdate = () => { tx.image.data = null; tx.onUpdate = null; }; /* it lives on the graphics card now: free the copy in memory */
    let sd = o.seed || 11; const rnd = () => (sd = (sd * 16807) % 2147483647) / 2147483647, pick = new Int16Array(tileSerial), last = [], keep = Math.min(o.gap == null ? 5 : o.gap, T.length - 1);
    for (let i = 0; i < tileSerial; i++) { /* weighted choice that skips the pictures used most recently */
      let sum = 0; T.forEach((t, j) => { if (last.indexOf(j) < 0) sum += t.weight || 1; });
      let r = rnd() * sum, c = 0; for (let j = 0; j < T.length; j++) { if (last.indexOf(j) >= 0) continue; r -= T[j].weight || 1; c = j; if (r <= 0) break; }
      pick[i] = c; last.push(c); if (last.length > keep) last.shift();
    }
    const a = rampGeo.attributes.aTile; for (let i = 0; i < rampTileId.length; i++) { const p = pick[rampTileId[i]]; a.array[i * 3] = p; a.array[i * 3 + 2] = T[p].rough == null ? .85 : T[p].rough; } a.needsUpdate = true;
    const f = rampMat.userData.fx; f.uTiles.value = tx; f.uTileOn.value = 1; f.uTileRel.value = o.relief == null ? 1 : o.relief; return { count: tileSerial, pick };
  },
  /* where the sun stands: [x, y, z] towards the sun. Shadows follow it. o.range = how far around the player shadows are drawn */
  setSun(d, o) { SUN.set(d[0], d[1], d[2]).normalize(); const c = sun.shadow.camera, q = o && o.range || 2500; if (c.right !== q) { c.left = c.bottom = -q; c.right = c.top = q; c.updateProjectionMatrix(); } sun.shadow.normalBias = o && o.normalBias || 0; renderer.shadowMap.needsUpdate = true; },
  setLights(o) { if (o.hemi != null) hemi.intensity = o.hemi; if (o.sun != null) sun.intensity = o.sun; if (o.sunColor != null) sun.color.set(o.sunColor); if (o.hemiSky != null) hemi.color.set(o.hemiSky); if (o.hemiGround != null) hemi.groundColor.set(o.hemiGround); },
  streakColor(hex) { streakMat.color.set(hex); },
  setHud(o) { const st = document.documentElement.style; if (o.font) st.setProperty('--font', o.font); if (o.accent) st.setProperty('--accent', o.accent); if (o.accent2) st.setProperty('--accent2', o.accent2); if (o.text) st.setProperty('--text', o.text); },
  reset() {
    decor.splice(0).forEach(o => { scene.remove(o); o.traverse && o.traverse(c => { const g = c.geometry; if (g && !(g.userData && 'tex' in g.userData && 'h' in g.userData)) g.dispose(); /* NatureKit geometry is cached and shared */ if (c.isInstancedMesh) c.dispose(); const ms = c.material ? (Array.isArray(c.material) ? c.material : [c.material]) : []; ms.forEach(m => { if (m && !keepMats.has(m)) m.dispose(); }); }); });
    saved.forEach(s => { const m = s.m; if (s.color) m.color.copy(s.color); if (s.emissive) m.emissive.copy(s.emissive); if (s.ei !== undefined) m.emissiveIntensity = s.ei; if (s.ro !== undefined) m.roughness = s.ro; if (s.me !== undefined) m.metalness = s.me; if (m.map !== s.map || m.normalMap !== s.nm || m.roughnessMap !== s.rm || m.emissiveMap !== s.em) { m.map = s.map; m.normalMap = s.nm; m.roughnessMap = s.rm; m.emissiveMap = s.em; m.needsUpdate = true; } if (s.ns) m.normalScale.copy(s.ns); if (s.ev !== undefined) m.envMapIntensity = s.ev; if (s.gm) m.gradientMap = s.gm; });
    ownTex.splice(0).forEach(t => t.dispose());
    rampGeo.attributes.color.array.set(defRamp); rampGeo.attributes.color.needsUpdate = true; rimGeo.attributes.color.array.set(defRim); rimGeo.attributes.color.needsUpdate = true;
    uSky.top.value.copy(defSky.top); uSky.mid.value.copy(defSky.mid); uSky.bot.value.copy(defSky.bot); uSky.glow.value = 1;
    scene.fog.near = defFog.near; scene.fog.far = defFog.far; scene.fog.color.copy(defFog.color);
    hemi.intensity = defLight.hi; hemi.color.copy(defLight.hc); hemi.groundColor.copy(defLight.hg); sun.intensity = defLight.si; sun.color.copy(defLight.sc);
    [islandsGroup, cloudsGroup].forEach(G => G.children.forEach(g => { if (g.userData.orig) { g.traverse(c => { if (c !== g && c.geometry && !c.isSprite) c.geometry.dispose(); if (c.isInstancedMesh) c.dispose(); }); g.clear(); g.userData.orig.forEach(c => g.add(c)); g.userData.orig = null; } })); /* the world's own islands and clouds go, and their memory on the graphics card with them */
    islandsGroup.visible = cloudsGroup.visible = true;
    canvas.style.filter = ''; ctx.setPixelation(1); post.reset(); animCbs.length = 0; if (rampMat.userData.fx) { const f = rampMat.userData.fx; f.uMacro.value = .25; f.uWear.value = .3; f.uDetail.value = .5; f.uDScale.value = 1; f.uWet.value = 0; f.uDust.value = 0; f.uTileOn.value = 0; f.uTiles.value = null; ctx.setSun([.5, .45, -.6]); sky.visible = true; f.uWetCol.value.setRGB(0, 0, 0); rampMat.clearcoat = .35; rampMat.clearcoatRoughness = .25; rampMat.sheen = 0; rampMat.iridescence = 0; rampMat.anisotropy = 0; post.U.rayCol.value.set(1, .85, .6); } streakMat.color.set(0xffffff);
    const st = document.documentElement.style; ['--font', '--accent', '--accent2', '--text'].forEach(p => st.removeProperty(p));
    tseed = 1234; updateEnv();
  }
};
const floorCache = {}, spare = [], useSpare = () => spare.splice(0).forEach(f => f());
/* three.js draws a see-through thing with two sides twice, the back and then the front, and works its shader out again both times. Where light is only added, or the thing is flat, drawing it once looks the same */
function drawOnce(root) {
  const flat = new Map(), size = new THREE.Vector3(); root.traverse(o => {
    if (!o.isMesh || !o.material || !o.geometry) return; (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => {
      if (!m.transparent || m.side !== THREE.DoubleSide || m.forceSinglePass) return; if (m.blending === THREE.AdditiveBlending && !m.depthWrite) { m.forceSinglePass = true; return; }
      const g = o.geometry; let f = !o.isInstancedMesh && !!g.attributes.position; if (f) { if (!g.boundingBox) g.computeBoundingBox(); g.boundingBox.getSize(size); f = Math.min(size.x, size.y, size.z) < 1e-3 * Math.max(size.x, size.y, size.z); } flat.set(m, f && flat.get(m) !== false);
    });
  }); flat.forEach((f, m) => { if (f) m.forceSinglePass = true; });
}
function setTheme(id) {
  if (!TL().length) return;
  const th = TL().find(t => t.id === id) || TL()[0]; if (!th) return;
  if (window.StaticBatch) StaticBatch.undo(); window.__batchInfo = null;
  try { if (activeDispose) activeDispose(); } catch (e) { console.error(e); }
  activeDispose = null; ctx.reset();
  if (MAP.ownLook) { if (scene.fog) { scene.fog.near = MAP.fogNear || 12000; scene.fog.far = MAP.fogFar || 70000; } [ctx.islands, ctx.clouds].forEach(o => { if (o && o.isObject3D) o.visible = false; else if (Array.isArray(o)) o.forEach(m => { if (m && m.isObject3D) m.visible = false; }); }); }
  else try { const d = th.apply(ctx); if (typeof d === 'function') activeDispose = d; } catch (e) { console.error('theme ' + id, e); }
  themeId = th.id; localStorage.setItem('skysurf_theme', themeId); drawOnce(scene); paintRings(); Q.world(themeId);
  if (typeof TrackClear !== 'undefined' && TrackClear) TrackClear.sweep();
  { const f = rampMat.userData.fx; f.uDetOn.value = 0; const fx = window.FloorTex && FloorTex[themeId]; if (fx) { try { const r = floorCache[themeId] || (floorCache[themeId] = fx()); const t = r.detail; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; t.needsUpdate = true; f.uDetTex.value = t; f.uDetScale.value = r.scale || 1; f.uDetStr.value = r.strength || .8; f.uDetTint.value.setRGB(r.tint[0], r.tint[1], r.tint[2]); f.uDetOn.value = 1; } catch (e) { console.error('floor detail ' + themeId, e); } } }
  const sound = () => { if (window.ThemeMusic) ThemeMusic.set(themeId); if (window.Ambience) Ambience.set(themeId); if (window.Loco) Loco.set(themeId); };
  if (window.Curtain && Curtain.dark) { spare.push(sound); setTimeout(useSpare, 5000); } else sound(); /* the browser needs up to half a second to open the loudspeakers: while the graphics card is busy anyway, see warm() */
  const sel = $('themeSel'); if (sel) sel.value = themeId; localStorage.setItem('skysurf_where', [th.name.replace(/\s*\(.*\)/, ''), MAP.name].slice(MAP.ownLook || themeId === 'skysurf' ? 1 : 0).join(' · ')); /* the loading screen says it next time */
  /* merge scenery that stays still into a few big meshes (fewer draw calls) once the theme has settled */
  if (!window.StaticBatch || localStorage.getItem('skysurf_batch') === '0') window.__batchInfo = {}; else StaticBatch.watch(scene, window.Curtain && Curtain.dark ? 350 : 2200, o => o === rampMeshRef || (typeof TrackClear !== 'undefined' && TrackClear && (o.isMesh || o.isInstancedMesh) && !o.userData.tcl && !o.userData.track), r => { window.__batchInfo = r; drawOnce(scene); }); /* and once more for what the world built a little later */
}

/* custom maps bend the track through scenery that themes laid out for the straight course: hide anything in the flight corridor */
const TrackClear = (() => {
  const CELL = 900, grid = new Map(), wide = [], tight = [], key = (i, j) => i * 100003 + j;
  const put = (x, y, z, r) => { for (let i = Math.floor((x - r) / CELL); i <= Math.floor((x + r) / CELL); i++) for (let j = Math.floor((z - r) / CELL); j <= Math.floor((z + r) / CELL); j++) { const k = key(i, j); let a = grid.get(k); if (!a) grid.set(k, a = []); a.push(x, y, z, r); } };
  const hit = (x0, y0, z0, x1, y1, z1) => {
    const M = 350;
    for (let i = Math.floor((x0 - M) / CELL); i <= Math.floor((x1 + M) / CELL); i++) for (let j = Math.floor((z0 - M) / CELL); j <= Math.floor((z1 + M) / CELL); j++) {
      const a = grid.get(key(i, j)); if (!a) continue;
      for (let n = 0; n < a.length; n += 4) {
        const x = a[n], y = a[n + 1], z = a[n + 2], r = a[n + 3];
        const dx = Math.max(x0 - x, 0, x - x1), dz = Math.max(z0 - z, 0, z - z1);
        if (dx * dx + dz * dz > (r + M) * (r + M)) continue;
        if (y0 < y + r + 4500 && y1 > y - r - 500) return true;
      }
    }
    return false;
  };
  /* exact test for big shapes: is any triangle within CR of the riding line? (cut = remove just those triangles) */
  /* wide: the riding line. tight: for floors that follow the track (theme's own ground), centre line + mid-ramp on both sides. fill() works them out for the map that is laid */
  function fill() {
    grid.clear(); wide.length = tight.length = 0; for (const t of tris) put(t.cx, t.cy, t.cz, t.r); for (const q of path) put(q.p[0], q.p[1] + 500, q.p[2], 1000);
    path.forEach((q, i) => { if (i % 3 === 0 || i === N) wide.push([q.p[0], q.p[1] + 450, q.p[2]]); });
    const lw = (G + W * Math.cos(ANG) * .5), lh = W * Math.sin(ANG) * .5; for (let i = 0; i <= N; i += 2) { const q = path[i]; tight.push([q.p[0], q.p[1] + 420, q.p[2]]); for (const sd of [-1, 1]) tight.push([q.p[0] + sd * q.r[0] * lw, q.p[1] + lh + 180, q.p[2] + sd * q.r[2] * lw]); }
  }
  fill();
  const eachTri = (o, fn, line = wide, CR = 1000) => {
    const g = o.geometry, P = g.attributes.position, ix = g.index, n = Math.floor((ix ? ix.count : P.count) / 3), V = [0, 1, 2].map(() => new THREE.Vector3()), t = { a: [0, 0, 0], b: [0, 0, 0], c: [0, 0, 0] }, T = [t.a, t.b, t.c];
    for (let k = 0; k < n; k++) {
      for (let j = 0; j < 3; j++) V[j].fromBufferAttribute(P, ix ? ix.getX(k * 3 + j) : k * 3 + j).applyMatrix4(o.matrixWorld).toArray(T[j]);
      const x0 = Math.min(t.a[0], t.b[0], t.c[0]) - CR, x1 = Math.max(t.a[0], t.b[0], t.c[0]) + CR, y0 = Math.min(t.a[1], t.b[1], t.c[1]) - CR, y1 = Math.max(t.a[1], t.b[1], t.c[1]) + CR, z0 = Math.min(t.a[2], t.b[2], t.c[2]) - CR, z1 = Math.max(t.a[2], t.b[2], t.c[2]) + CR;
      for (const q of line) { if (q[0] < x0 || q[0] > x1 || q[1] < y0 || q[1] > y1 || q[2] < z0 || q[2] > z1) continue; closest(q[0], q[1], q[2], t); if ((q[0] - cpx) ** 2 + (q[1] - cpy) ** 2 + (q[2] - cpz) ** 2 < CR * CR) { if (fn(k)) return true; break; } }
    }
    return false;
  };
  const crosses = o => !!(o.geometry.attributes.position && eachTri(o, () => true));
  const cut = (o, line, CR) => {
    const g = o.geometry, n = Math.floor((g.index ? g.index.count : g.attributes.position.count) / 3) /* clouds of points are not always a multiple of three, and one corner too many makes the graphics card refuse all of it */, bad = new Set(); eachTri(o, k => { bad.add(k); }, line, CR); if (!bad.size) return;
    if (n <= 12) { if (!line) o.visible = false; return; }
    const idx = []; for (let k = 0; k < n; k++) if (!bad.has(k)) for (let j = 0; j < 3; j++) idx.push(g.index ? g.index.getX(k * 3 + j) : k * 3 + j); g.setIndex(idx);
  };
  let prot = null; const box = new THREE.Box3(), sph = new THREE.Sphere(), m4 = new THREE.Matrix4(), zero = new THREE.Matrix4().makeScale(0, 0, 0);
  const skip = o => { for (let p = o; p; p = p.parent) if (p.userData && p.userData.noClear) return true; return false; };
  function snapshot() { prot = new Set(); const free = new Set(); [islandsGroup, cloudsGroup].forEach(g => g.traverse(o => free.add(o))); scene.traverse(o => { if (!free.has(o)) { prot.add(o); o.userData.track = 1; } }); }
  function sweep() {
    if (!prot) return; let hidden = 0;
    scene.updateMatrixWorld();
    scene.traverse(o => {
      if (prot.has(o) || o.userData.tcl || !(o.isMesh || o.isPoints || o.isSprite) || o === sky) return;
      o.userData.tcl = 1;
      if (skip(o)) { /* kept on purpose, but a long floor can still slice across a lower part of a track that curls under itself: open it just there */
        if (o.isMesh && !o.isInstancedMesh && !o.userData.batched && o.geometry && o.geometry.attributes.position && !/^Sphere/.test(o.geometry.type)) { box.setFromObject(o); if (Math.max(box.max.x - box.min.x, box.max.z - box.min.z) > 9000) cut(o, tight, 400); }
        return;
      }
      if (o.isInstancedMesh) {
        const g = o.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); let ch = 0;
        for (let k = 0; k < o.count; k++) { o.getMatrixAt(k, m4); sph.copy(g.boundingSphere).applyMatrix4(m4).applyMatrix4(o.matrixWorld); const c = sph.center, r = sph.radius; if (r < 7000 && hit(c.x - r, c.y - r, c.z - r, c.x + r, c.y + r, c.z + r)) { o.setMatrixAt(k, zero); ch = 1; hidden++; } }
        if (ch) { o.instanceMatrix.needsUpdate = true; o.computeBoundingSphere && o.computeBoundingSphere(); }
        return;
      }
      if (!o.geometry) return;
      box.setFromObject(o); const sx = box.max.x - box.min.x, sz = box.max.z - box.min.z;
      if (!isFinite(sx)) return;
      if (Math.max(sx, sz) > 9000) { /* big flat sheet (sea, ground, glow plane) that a deep course dives through: sink it below the track */
        if (!hit(box.min.x, box.min.y, box.min.z, box.max.x, box.max.y, box.max.z)) return;
        const hy = box.max.y - box.min.y;
        if (hy > Math.max(sx, sz) * .2) { /* tall backdrop (mountain ring, cliff band, sun, sky wall). Its box always overlaps the course because it surrounds it, so test the real surface */
          if (!crosses(o)) return;
          const c = box.getCenter(new THREE.Vector3()), p0 = o.position.clone(), inv = new THREE.Matrix4(); if (o.parent) inv.copy(o.parent.matrixWorld).invert();
          const shift = (x, z) => { const v = new THREE.Vector3(x, 0, z).transformDirection(inv).multiplyScalar(Math.hypot(x, z) / (o.parent ? o.parent.getWorldScale(new THREE.Vector3()).x : 1)); o.position.copy(p0).add(v); o.updateMatrixWorld(true); };
          let best = null, bd = Infinity; for (const q of path) { const d = (q.p[0] - c.x) ** 2 + (q.p[2] - c.z) ** 2; if (d < bd) { bd = d; best = q; } }
          const a0 = Math.atan2(c.z - best.p[2], c.x - best.p[0]);
          for (let k = 1; k <= 48; k++) { const an = a0 + (k % 4) * Math.PI / 2, d = 2500 * Math.ceil(k / 4); shift(Math.cos(an) * d, Math.sin(an) * d); if (!crosses(o)) { hidden++; return; } }
          o.position.copy(p0); o.updateMatrixWorld(true); cut(o); hidden++; return;
        }
        let low = Infinity; for (const q of path) if (q.p[0] > box.min.x - 2000 && q.p[0] < box.max.x + 2000 && q.p[2] > box.min.z - 2000 && q.p[2] < box.max.z + 2000) low = Math.min(low, q.p[1]);
        const dy = low - 1400 - box.max.y; if (dy < 0 && isFinite(dy)) { o.position.y += o.parent ? dy / o.parent.getWorldScale(new THREE.Vector3()).y : dy; o.updateMatrixWorld(true); hidden++; }
        return;
      }
      if (hit(box.min.x, box.min.y, box.min.z, box.max.x, box.max.y, box.max.z)) { o.visible = false; hidden++; }
    });
    if (hidden) window.__clearInfo = (window.__clearInfo || 0) + hidden;
  }
  setInterval(sweep, 700);
  return { snapshot, sweep, fill };
})();

/* ---------- another map, without loading the page again (that would end full screen) ---------- */
function freeThings(list) { /* out of the world, and their memory on the graphics card given back; the materials that every map uses stay */
  const own = new Set([rampMat, rimMat, slabMat, outlineMat, ...Object.values(scen)]);
  list.forEach(o => { if (o.parent) o.parent.remove(o); o.traverse(c => {
    if (c.geometry && !c.isSprite) c.geometry.dispose(); if (c.isInstancedMesh) c.dispose(); /* all sprites share one shape */
    (Array.isArray(c.material) ? c.material : c.material ? [c.material] : []).forEach(m => { if (own.has(m)) return; own.add(m); for (const k in m) if (m[k] && m[k].isTexture) m[k].dispose(); m.dispose(); });
  }); });
}
function swapMap(id, world) {
  if (id === 'random' && window.RandomTrack && RandomTrack.fresh) { const i = MAPS.findIndex(m => m.id === id), m = RandomTrack.fresh(); if (i >= 0) MAPS[i] = m; } /* made from the seed, length and difficulty that are saved now */
  const next = MAPS.find(m => m.id === id); if (!next) return false;
  if (window.StaticBatch) StaticBatch.undo();
  try { if (activeDispose) activeDispose(); } catch (e) { console.error(e); }
  activeDispose = null; ctx.reset(); /* first the world goes, because it puts the old colours back into the old track */
  freeThings(trackThings); trackThings.length = 0; [islandsGroup, cloudsGroup].forEach(g => freeThings(g.children.slice()));
  MAP = next; localStorage.setItem('skysurf_map', id);
  layPath(); layCourse(); layBack(); layFinish(); layRamps(); layRings(); layScenery(); layLight(); layGates(); keepDefaults();
  best = parseFloat(localStorage.getItem('skysurf_best_' + id) || '0') || 0;
  TrackClear.fill(); spawnDrones(); TrackClear.snapshot(); setTheme(world || themeId); TrackClear.sweep(); restartRun(); paintMaps();
  window.__mapNo = (window.__mapNo || 0) + 1; dispatchEvent(new CustomEvent('skysurf:map', { detail: { id } })); /* for everybody who keeps something about the track */
  return true;
}
/* Both resolve when the new map or world is there. curtain.js keeps the picture alive meanwhile; without it, it just happens.
   o: { theme: also change the world, cover: hide everything behind the loading screen, title, sub: what it says } */
let changing = null, unseen = false, holding = false; /* unseen: another map or world came, and its pictures may still be on their way */
function change(o, work) {
  if (changing) return changing.then(() => change(o, work));
  const to = MAPS.find(m => m.id === (o.map || MAP.id)) || MAP, files = window.Packs && !to.ownLook ? Packs.need(o.theme || themeId) : null;
  const go = async () => { if (files) await files; const r = await work(), more = window.Packs && Packs.lacking(themeId); if (more) { await more; setTheme(themeId); } return r; };
  unseen = true;
  return changing = Promise.resolve(window.Curtain ? Curtain.run(o, go) : go()).catch(e => console.error(e)).finally(() => { changing = null; });
}
addEventListener('click', e => { /* PLAY while the new world is still on its way: the loading screen, and the ride begins when the world stands with all its pictures */
  if (!e.target.closest || !e.target.closest('#go')) return; const stop = () => { e.stopImmediatePropagation(); e.preventDefault(); };
  if (holding) { stop(); return; } if (window.__pickNow) __pickNow(); if (!changing && unseen && !loading) unseen = false; if (!changing && !unseen) return; const m = window.ModeFlow && ModeFlow.mode();
  if (!window.Curtain || !e.isTrusted || m && m !== 'single') { if (changing) { stop(); changing.then(() => $('go').click()); } return; }
  stop(); holding = true; const id = $('themeSel').value, th = TL().find(t => t.id === id), t0 = performance.now(), more = async () => { while (changing) await changing; while (loading && performance.now() - t0 < 9000) await new Promise(r => setTimeout(r, 60)); };
  Curtain.hold({ slow: true, theme: id, title: MAP.name, sub: MAP.ownLook || !th ? '' : th.name.replace(/\s*\(.*\)/, '') }, more).catch(x => console.error(x)).then(() => { unseen = holding = false; $('go').click(); });
}, true);
function changeMap(id, o) {
  o = Object.assign({ map: id }, o); mapCards.forEach(b => b.classList.toggle('sel', b.dataset.map === id));
  return change(o, () => { try { return swapMap(id, o.theme); } catch (e) { console.error('map ' + id, e); localStorage.setItem('skysurf_map', id); if (o.theme) localStorage.setItem('skysurf_theme', o.theme); location.reload(); return new Promise(() => {}); } });
}
let wantWorld = null;
function changeWorld(id) { /* the last one wins when somebody clicks through them quickly */
  const first = !wantWorld; wantWorld = id; if (!first) return;
  change({ get theme() { return wantWorld || themeId; } }, async () => { let w, p; do { w = wantWorld; p = window.Packs && Packs.need(w); if (p) await p; } while (w !== wantWorld); wantWorld = null; if (w !== themeId) setTheme(w); });
}
window.__changeMap = changeMap; window.__changeWorld = changeWorld;

/* Everything of this world goes onto the graphics card now: shaders, shapes, pictures. Otherwise each of them holds up the ride at the moment it first comes into view. Resolves when the card has it all */
const kindOf = o => { const a = o.geometry ? o.geometry.attributes : {}; return [o.type, !!o.isInstancedMesh, !!o.instanceColor, !!o.isSkinnedMesh, !!a.tangent, a.color ? a.color.itemSize : 0, !!a.uv1, !!o.morphTargetInfluences].join(); };
async function warm(most) {
  const gl = renderer.getContext(), one = [], known = new Map(), pause = ms => new Promise(r => setTimeout(r, ms)), left = () => end - performance.now(), from = performance.now();
  while (loading && performance.now() - from < 4000) await pause(25); /* pictures that are still coming: better a moment longer than a grey world that gets its pictures later */
  let end = performance.now() + (most || 3000);
  post.resize(); scene.updateMatrixWorld(); if (window.StaticBatch) StaticBatch.draw(camera);
  scene.traverse(o => { if (!o.material || (window.StaticBatch && StaticBatch.hides(o))) return; const k = kindOf(o); (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { let s = known.get(m); if (!s) known.set(m, s = new Set()); if (!s.has(k)) { s.add(k); one.push(o); } }); });
  renderer.setRenderTarget(post.rt); /* the shaders depend on where they draw to */
  const jobs = [renderer.compileAsync({ traverse: f => one.forEach(f), traverseVisible() {} }, camera, scene), renderer.compileAsync(weaponScene, weaponCam), post.warm()], t = performance.now(); useSpare(); end += performance.now() - t; /* on a busy computer opening the loudspeakers takes seconds, and the graphics card works on meanwhile */
  await Promise.race([Promise.all(jobs), pause(Math.max(0, left()))]); if (left() < 0) return; /* too slow: then it comes while riding, as before */
  /* then draw all of it once, very small and without leaving anything out */
  const back = [], dim = [], rt = post.rt; scene.traverse(o => { if (o.isLight) for (let q = o; q; q = q.parent) if (!q.visible) { dim.push([o, o.layers.mask]); o.layers.mask = 0; break; } }); /* lights that are off stay off: with another number of lights every shader would be a new one */
  scene.traverse(o => { if (window.StaticBatch && StaticBatch.hides(o)) return; const v = o.visible, f = o.frustumCulled; if (!v || f) { back.push([o, v, f]); o.visible = true; o.frustumCulled = false; } });
  try { rt.viewport.set(0, 0, 4, 4); renderer.autoClear = false; renderer.shadowMap.needsUpdate = true; renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, camera); if (curModel) renderer.render(weaponScene, weaponCam); renderer.setRenderTarget(null); post.run(0, 0); }
  finally { rt.viewport.set(0, 0, rt.width, rt.height); back.forEach(([o, v, f]) => { o.visible = v; o.frustumCulled = f; }); dim.forEach(([o, m]) => { o.layers.mask = m; }); }
  const done = gl.fenceSync && gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); if (done) { for (let i = 0; i < 200 && gl.clientWaitSync(done, 0, 0) === gl.TIMEOUT_EXPIRED; i++) await pause(8); gl.deleteSync(done); }
}
window.__warm = warm;
window.__compile = o => { renderer.setRenderTarget(post.rt); const p = renderer.compileAsync(o, camera, scene); renderer.setRenderTarget(null); return p; }; /* the same for one thing that comes later, without holding up the game */

/* minimap: track-up, shows where the course goes next (J toggles) */
const Minimap = (() => {
  const S = 180, cv = document.createElement('canvas'), dpr = Math.min(2, window.devicePixelRatio || 1);
  cv.width = cv.height = S * dpr; cv.id = 'minimap';
  cv.style.cssText = `position:fixed;left:14px;top:14px;width:${S}px;height:${S}px;border-radius:50%;background:radial-gradient(rgba(10,14,30,.55),rgba(10,14,30,.78));box-shadow:0 0 0 2px rgba(255,255,255,.25),0 6px 20px rgba(0,0,0,.35);pointer-events:none;z-index:5`;
  document.body.appendChild(cv);
  const c = cv.getContext('2d'); let on = localStorage.getItem('skysurf_minimap') !== '0', fr = 0;
  const VIEW = 10000, k = S / 2 / VIEW;
  let shown = ''; function show() { const d = on && playing ? 'block' : 'none'; if (d !== shown) { shown = d; cv.style.display = d; } }
  function draw() {
    show(); if (!on || !playing || (fr++ & 1)) return;
    const px = pos.x, pz = pos.z, fx = -Math.sin(yaw), fz = -Math.cos(yaw), rx = Math.cos(yaw), rz = -Math.sin(yaw);
    const P = (x, z) => { const dx = x - px, dz = z - pz; return [S / 2 + (dx * rx + dz * rz) * k, S / 2 - (dx * fx + dz * fz) * k]; };
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, S, S);
    c.save(); c.beginPath(); c.arc(S / 2, S / 2, S / 2 - 2, 0, 7); c.clip();
    c.lineCap = c.lineJoin = 'round';
    const seg = (a, b, w, col) => { c.beginPath(); for (let i = a; i <= b; i++) { const q = path[i].p, v = P(q[0], q[2]); i === a ? c.moveTo(v[0], v[1]) : c.lineTo(v[0], v[1]); } c.lineWidth = w; c.strokeStyle = col; c.stroke(); };
    const ci = Math.max(0, Math.min(curIdx, N - 1));
    seg(0, N - 1, 5, 'rgba(255,255,255,.18)');
    seg(0, ci, 5, 'rgba(120,140,170,.35)');
    seg(ci, Math.min(N - 1, ci + 90), 7, 'rgba(70,230,255,.95)');
    for (const cp of checkpoints) { const q = path[cp.i].p, v = P(q[0], q[2]); c.beginPath(); c.arc(v[0], v[1], 4, 0, 7); c.fillStyle = cp.i > ci ? '#ffd23f' : 'rgba(255,210,63,.3)'; c.fill(); }
    { const q = path[FINISH0].p, v = P(q[0], q[2]); c.fillStyle = '#fff'; c.fillRect(v[0] - 5, v[1] - 5, 10, 10); c.fillStyle = '#000'; c.fillRect(v[0] - 5, v[1] - 5, 5, 5); c.fillRect(v[0], v[1], 5, 5); }
    c.restore();
    c.beginPath(); c.moveTo(S / 2, S / 2 - 9); c.lineTo(S / 2 + 6, S / 2 + 7); c.lineTo(S / 2, S / 2 + 3); c.lineTo(S / 2 - 6, S / 2 + 7); c.closePath(); c.fillStyle = '#ff3c7a'; c.fill(); c.lineWidth = 1.5; c.strokeStyle = '#fff'; c.stroke();
  }
  addEventListener('keydown', e => { if (e.code === 'KeyJ' && !e.repeat && document.activeElement.tagName !== 'INPUT') { on = !on; localStorage.setItem('skysurf_minimap', on ? '1' : '0'); show(); } });
  return { draw };
})();
window.__ctx = ctx;
// settings UI
{
  const ts = $('themeSel'), ks = $('knifeSel'), ss = $('skinSel');
  [ts, ks, ss].forEach(el => { el.addEventListener('click', e => e.stopPropagation()); });
  if (TL().length) TL().forEach(t => { const o = document.createElement('option'); o.value = t.id; o.textContent = t.name; ts.appendChild(o); }); else $('themeBox').style.display = 'none';
  ts.addEventListener('change', () => changeWorld(ts.value));
  WL.forEach((w, i) => { const o = document.createElement('option'); o.value = i; o.textContent = w.name; ks.appendChild(o); });
  if (!WL.length) $('knifeBox').style.display = 'none';
  ks.addEventListener('change', () => { wIdx = +ks.value; wSkin = 0; buildKnife(); });
  ss.addEventListener('change', () => { wSkin = +ss.value; buildKnife(); });
  const qs = $('qualSel'); qs.value = qMode; qs.addEventListener('click', e => e.stopPropagation()); qs.addEventListener('change', () => { qMode = qs.value; localStorage.setItem('skysurf_q', qMode); Q.mode(); });
  const hs = $('handSel'); HL.forEach((n, i) => { const o = document.createElement('option'); o.value = i; o.textContent = n; hs.appendChild(o); }); if (!HL.length) $('handBox').style.display = 'none'; hs.addEventListener('change', () => { hSkin = +hs.value; buildKnife(); });
  const hm = $('hmSel'); if (hm) { hm.value = handModel; hm.addEventListener('change', () => { handModel = hm.value; localStorage.setItem('skysurf_handModel', handModel); applyHandModel(); oldHands(); }); }
  updateEnv();
  spawnDrones(); buildKnife(); if (TrackClear) TrackClear.snapshot(); setTheme(themeId); if (TrackClear) TrackClear.sweep();
  const more = window.Packs && Packs.lacking(themeId); if (more) more.then(() => setTheme(themeId));
}
restartRun();
window.__render = renderFrame;
requestAnimationFrame(frame);

{ // finish gate animation + crossing burst
  let burst = null, seen = -1;
  const loop = () => {
    requestAnimationFrame(loop);
    const fxs = window.__gateFx; if (!fxs) return;
    const now = performance.now(); fxs.mat.uniforms.uT.value = now / 1000;
    const age = fxs.t0 > 0 ? (now - fxs.t0) / 1000 : 9;
    fxs.mat.uniforms.uFlash.value = Math.max(0, 1 - age / .7);
    if (fxs.t0 > 0 && fxs.t0 !== seen) {
      seen = fxs.t0; if (burst) { fxs.group.remove(burst); burst.geometry.dispose(); }
      const n = 260, pa = new Float32Array(n * 3), va = [], ca = new Float32Array(n * 3), gt = window.__gate || { halfW: 1500, top: 2000 };
      for (let i = 0; i < n; i++) { pa[i * 3] = (Math.random() * 2 - 1) * gt.halfW * .8; pa[i * 3 + 1] = Math.random() * gt.top * .8; pa[i * 3 + 2] = 0;
        va.push([(Math.random() * 2 - 1) * 900, Math.random() * 1400 + 300, (Math.random() * 2 - 1) * 1400]);
        const c = new THREE.Color().setHSL([.52, .85, .14][i % 3], 1, .6); ca[i * 3] = c.r; ca[i * 3 + 1] = c.g; ca[i * 3 + 2] = c.b; }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(pa, 3)); geo.setAttribute('color', new THREE.BufferAttribute(ca, 3));
      burst = new THREE.Points(geo, new THREE.PointsMaterial({ size: 70, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
      burst.userData.v = va; burst.userData.last = now; fxs.group.add(burst);
    }
    if (burst) {
      const dtb = Math.min(.05, (now - burst.userData.last) / 1000); burst.userData.last = now;
      const a = burst.geometry.attributes.position.array, v = burst.userData.v;
      for (let i = 0; i < v.length; i++) { v[i][1] -= 1600 * dtb; a[i * 3] += v[i][0] * dtb; a[i * 3 + 1] += v[i][1] * dtb; a[i * 3 + 2] += v[i][2] * dtb; }
      burst.geometry.attributes.position.needsUpdate = true; burst.material.opacity = Math.max(0, 1 - age / 1.8);
      if (age > 2) { fxs.group.remove(burst); burst.geometry.dispose(); burst.material.dispose(); burst = null; }
    }
  };
  requestAnimationFrame(loop);
}
addEventListener('skysurf:lang', () => window.__wallWords && window.__wallWords());
window.__vm = vm; window.__g = { sync: () => { ppos.copy(pos); }, get W() { return W; }, get ANG() { return ANG; }, get G() { return G; }, get L() { return L; }, sideAt: i => MAP.sideAt ? MAP.sideAt(i) : MAP.mode === 'pipe' ? 0 : (Math.floor(i / L) % 2 === 0 ? -1 : 1), pos, vel, K, tick, path, checkpoints, backTo, tris, restartRun, spawnAt, state: () => ({ yaw, grounded, surfing, curIdx, running, runTime, cpIdx, finished: finished && !window.__race, sync, FINISH0, N }), setYaw: v => { yawAcc += v - yaw; yaw = v; }, setMouseMode: b => mouseMode = b, look: (dx, dy) => { if (!playing) return; const k = sens * 0.022 * Math.PI / 180; yaw -= dx * k; pitch -= dy * k; yawAcc -= dx * k; pitch = Math.max(-1.55, Math.min(1.55, pitch)); }, lookRad: (a, b) => { if (!playing) return; yaw -= a; pitch -= b; yawAcc -= a; pitch = Math.max(-1.55, Math.min(1.55, pitch)); }, pause: pauseRide, playing: () => playing, start: () => { playing = true; $('overlay').style.display = 'none'; }, R };
})();
