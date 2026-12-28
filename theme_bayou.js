/* MOONLIT BAYOU (PIRATES) - a flooded cypress forest under a low moon, with stilt houses, lanterns and boats.
   This file: light, sky, the water (which falls gently with the track), mirror images, ramps, and the tools the layers use.
   Layers: theme_bayou_arena.js (far trees), _l1 (near trees), _l2 (stilt houses and piers), _l3 (boats), _l4 (mist, fireflies).
   Pictures and models sit in props/bayou_art.js and props/bayou_kit.js. They are fetched when somebody opens this world; raise V when they change. */
(function () {
  'use strict';
  var SKATE = true; /* the sound of a skateboard on the planks (props/bayou_skate.js). false: silence */
  var V = '?v=1', PI = Math.PI, DROP = 1010, U = 425, BLOCK = 4, OUT = 24000;
  var phone = function () { try { return matchMedia('(pointer: coarse)').matches || /touch=1/.test(location.search); } catch (e) { return false; } };

  /* ------------------------------------------------------------------ pictures and models, loaded once and kept */
  var files = {}, kitP = null, artP = null;
  function file(name, key) { return files[name] || (files[name] = new Promise(function (ok) { var n = 0; (function load() { var s = document.createElement('script'); s.src = 'props/' + name + '.js' + (name === 'bayou_skate' ? '?v=2' /* the same number as in loco/skate.js */ : V); s.onload = function () { s.remove(); ok(window[key]); }; s.onerror = function () { s.remove(); if (n < 4) setTimeout(load, [700, 1800, 4000, 9000][n++]); /* a phone network drops a file now and then: ask again */ else { console.error('bayou file missing ' + name); delete files[name]; ok(null); } }; document.head.appendChild(s); })(); })); }
  function picture(b64) { return new Promise(function (ok) { var i = new Image(); i.onload = function () { ok(i); }; i.onerror = function () { console.error('bayou picture broken'); ok(null); }; i.src = 'data:image/webp;base64,' + b64; }); }
  function art() { return artP || (artP = file('bayou_art', 'BayouArt').then(function (A) { if (!A) { artP = null; return null; } return Promise.all([Promise.all(A.layers.map(function (l) { return Promise.all([picture(l[1]), l[2] ? picture(l[2]) : null]); })), picture(A.noise), picture(A.ripple), picture(A.moon), Promise.all((A.deck || []).map(function (d) { return picture(d[1]); }))]).then(function (r) { return { layers: r[0], noise: r[1], ripple: r[2], moon: r[3], deck: r[4], deckNames: (A.deck || []).map(function (d) { return d[0]; }), deckLay: (A.deck || []).map(function (d) { return d[2]; }), alpha: A.alpha }; }); })); }
  function kit() {
    return kitP || (kitP = file('bayou_kit', 'BayouKit').then(function (K) {
      if (!K) { kitP = null; return null; } var s = atob(K.data), b = new Uint8Array(s.length), i, out = {}; for (i = 0; i < b.length; i++) b[i] = s.charCodeAt(i); K.data = '';
      Object.keys(K.models).forEach(function (n) {
        var m = K.models[n], q = new Int16Array(b.buffer, m.o[0], m.v * 3), pos = new Float32Array(m.v * 3), R = [], top = 0, low = 0, k, h, r; for (k = 0; k < pos.length; k++) pos[k] = q[k] * m.s;
        /* how far the model reaches out at each height, in slices of 250: used to keep it away from the track */
        for (k = 0; k < m.v; k++) { h = Math.max(0, Math.floor(pos[k * 3 + 1] / 250)); r = Math.hypot(pos[k * 3], pos[k * 3 + 2]); R[h] = Math.max(R[h] || 0, r); top = Math.max(top, pos[k * 3 + 1]); low = Math.min(low, pos[k * 3 + 1]); } for (k = 0; k < R.length; k++) R[k] = R[k] || 0;
        out[n] = { name: n, pos: pos, nl: new Int8Array(b.buffer, m.o[1], m.v * 4), uv: new Int16Array(b.buffer, m.o[2], m.v * 2), col: new Uint8Array(b.buffer, m.o[3], m.v * 4), idx: new Uint16Array(b.buffer, m.o[4], m.t * 3), lights: m.l, reach: R, rmax: Math.max.apply(null, R), top: top, low: low };
      }); return out;
    }));
  }

  /* ------------------------------------------------------------------ shared by every shader: the night sky and the mist, always looked up by direction */
  var SKY = 'uniform vec3 uMoon;uniform float uTime;uniform sampler2D uNoise;' +
    'const vec3 MCOL=vec3(.80,.93,1.);' +
    /* the colour that everything far away melts into: pale towards the moon, deep blue-green away from it */
    'vec3 mist(vec3 d){vec2 h=d.xz/max(length(d.xz),1e-4);float m=dot(h,normalize(uMoon.xz))*.5+.5,k=m*m*m;return mix(vec3(.030,.066,.088),vec3(.150,.232,.262),k)+vec3(.075,.090,.088)*pow(m,16.);}' +
    'float lowmist(vec2 p,float d){return smoothstep(.32,.90,texture2D(uNoise,p*.000040+vec2(uTime*.0011,0.)).r)*smoothstep(2600.,11000.,d)*.46;}' +
    'vec3 sky(vec3 d,float full){float y=max(d.y,0.),m=max(dot(d,uMoon),0.);vec3 c=mix(vec3(.040,.092,.135),vec3(.010,.028,.060),smoothstep(.0,.42,y));c=mix(c,vec3(.0035,.0095,.026),smoothstep(.30,.95,y));' +
      'c+=MCOL*(.060*pow(m,6.)+.150*pow(m,34.)+.42*pow(m,240.)+.55*pow(m,1100.));' +
      /* thin clouds in two sheets; their edges catch the moon */
      'vec2 p=d.xz/(y+.17);float a=texture2D(uNoise,p*.050+vec2(uTime*.0007,.13)).r,b=texture2D(uNoise,p*vec2(.085,.11)+vec2(.37-uTime*.0010,.6)).g,f=texture2D(uNoise,p*.23+.2).b,n=a*.60+b*.34+f*.10;float cv=smoothstep(.50,.84,n)*smoothstep(.015,.16,y);' +
      'vec3 lit=mix(vec3(.026,.052,.076),vec3(.115,.165,.185),pow(m,4.))+MCOL*(.42*pow(m,40.)+.8*pow(m,300.));c=mix(c,lit*(.70+.55*f),cv*.80);c+=MCOL*cv*(1.-cv)*4.*(.030+.30*pow(m,18.));' +
      'return mix(mist(d),c,smoothstep(-.015,.20,d.y));}';

  /* ------------------------------------------------------------------ one material for everything that stands in the water */
  var VERT = '\n#ifdef FIXED\nattribute float aH;\n#endif\nattribute vec4 aNL;attribute vec2 aUv;attribute vec4 aCol;varying vec2 vUv;varying vec4 vC;varying vec3 vN;varying vec3 vP;varying float vL;varying float vH;varying float vR;uniform float uTime;\n' +
    'void main(){vL=floor(aNL.w*127.+.5);vUv=aUv/1024.;vC=aCol;\n#ifdef USE_INSTANCING\nmat4 M=modelMatrix*instanceMatrix;\n#else\nmat4 M=modelMatrix;\n#endif\nvec4 w=M*vec4(position,1.);vec3 b=M[3].xyz;vR=fract(sin(dot(floor(b.xz),vec2(12.9898,78.233)))*4375.85);' +
    'if(vL>=ALPHA){float g=aCol.a;w.x+=sin(uTime*.62+b.x*.01+position.y*.0016+vR*6.)*46.*g;w.z+=sin(uTime*.47+b.z*.01+position.x*.002+vR*9.)*34.*g;}' +
    'vN=normalize(mat3(M)*aNL.xyz);\n#if defined(MIRROR)&&!defined(FIXED)\nvN.y=-vN.y;\n#endif\nvH=abs(w.y-b.y);\n#ifdef FIXED\nvH=abs(aH);vR=.5;\n#ifdef MIRROR\nw.y-=2.*aH;\n#endif\n#endif\nvP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}';
  var SHADE = SKY +
    'vec3 shade(vec3 alb,vec3 N,float ao,float leaf,float warm,float glow,vec3 v,float dist,vec3 P,float vH){' +
    /* dark and green where the water has been */
    'float wet=(1.-leaf)*(1.-glow)*smoothstep(170.,25.,vH);vec3 lit=alb;alb*=mix(vec3(1.),vec3(.36,.46,.36),wet);' +
    'float nl=dot(N,uMoon),tw=max(dot(v,uMoon),0.);nl=mix(max(nl,0.),clamp(nl*.55+.45,0.,1.),leaf);float sh=smoothstep(.16,.86,ao);' +
    'vec3 c=alb*(mix(vec3(.030,.050,.058),vec3(.115,.175,.225),N.y*.5+.5)*(.18+.82*ao)*1.15+MCOL*nl*sh*.95);' +
    /* moonlight through leaves and moss, and a thin bright edge on trunks seen against it */
    'c+=alb*MCOL*leaf*(.40*pow(tw,3.)+.50*pow(tw,14.))*(.35+.65*ao);c+=MCOL*(1.-leaf)*pow(1.-abs(dot(N,v)),4.)*(.03+.20*pow(tw,3.))*sh;' +
    'c+=alb*warm*vec3(2.30,1.02,.34);c+=lit*vec3(1.25,.92,.62)*glow*3.4;' +
    /* air: thin at first, thicker close to the water */
    '\n#ifdef FIXED\nfloat thin=.85;\n#else\nfloat thin=1.;\n#endif\nfloat far=1.-exp(-pow(dist/24500.,1.35)*1.55*thin),low=exp(-vH/330.)*lowmist(P.xz,dist);float f=1.-(1.-far)*(1.-low);f*=1.-glow*.55;return mix(c,mist(v),f);}';
  var FRAG = 'varying vec2 vUv;varying vec4 vC;varying vec3 vN;varying vec3 vP;varying float vL;varying float vH;varying float vR;uniform highp sampler2DArray uTex;uniform vec3 uCam;\n' + SHADE +
    'void main(){vec4 t=texture(uTex,vec3(vUv,vL));float a=1.,leaf=step(ALPHA,vL);if(leaf>.5){a=t.a;\n#if defined(MIRROR)||defined(BAKE)\nif(a<.45)discard;a=1.;\n#else\na=(a-.42)/max(fwidth(a),.02)+.5;if(a<.05)discard;a=min(a,1.);\n#endif\n}' +
    'vec3 q=vP-uCam;float dist=length(q);vec3 v=q/dist,N=normalize(vN);\n#if defined(FIXED)&&!defined(MIRROR)\nif(vC.a>.5&&dist<230.&&fract(52.9829189*fract(dot(floor(gl_FragCoord.xy),vec2(.06711056,.00583715))))>(dist-90.)/140.)discard;\n#endif\n#ifdef BAKE\nif(BAKE<.5)gl_FragColor=vec4(sqrt(t.rgb*vC.b*1.6),1.);else{vec3 e=(viewMatrix*vec4(N,0.)).xyz;gl_FragColor=vec4(e.xy*.5+.5,vC.r,leaf);}\n#else\n' +
    'gl_FragColor=vec4(shade(t.rgb*vC.b*2.*(.86+.28*vR),N,vC.r,leaf,vC.g*vC.g*4.,\n#ifdef FIXED\n0.\n#else\nvC.a*(1.-leaf)\n#endif\n,v,dist,vP,vH),a);\n#endif\n}';
  /* far trees: flat pictures that turn towards the rider. Four pictures of every tree, taken from four sides, with their shape kept, so the moon lights them like the real ones */
  var CVERT = 'attribute vec4 iP;attribute vec4 iS;varying vec2 vUv;varying vec3 vP;varying vec3 vX;varying vec3 vZ;varying float vH;varying float vR;uniform vec3 uCam;uniform vec2 uSz[MODELS];' +
    'void main(){vec3 b=iP.xyz;vec2 to=normalize(uCam.xz-b.xz);float k=mod(floor((atan(to.x,to.y)-iP.w)/1.5707963+.5),4.);int m=int(iS.z+.5);vX=vec3(to.y,0.,-to.x);vZ=vec3(to.x,0.,to.y);float y=(position.y*uSz[m].x+uSz[m].y)*iS.x*iS.y;vec3 w=b+vX*(position.x*uSz[m].x*iS.x)+vec3(0.,y,0.);vH=abs(y);\n#ifdef MIRROR\nw.y=b.y-y;\n#endif\n' +
    'vUv=(vec2(k,iS.z)+vec2(position.x+.5,position.y))/vec2(4.,float(MODELS));vR=fract(sin(dot(floor(b.xz),vec2(12.9898,78.233)))*4375.85);vP=w;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}';
  var CFRAG = 'varying vec2 vUv;varying vec3 vP;varying vec3 vX;varying vec3 vZ;varying float vH;varying float vR;uniform sampler2D uA,uB;uniform vec3 uCam;' + SHADE +
    'void main(){vec4 t=texture2D(uA,vUv);float a=t.a;if(a<.12)discard;vec4 e=texture2D(uB,vUv)/a;vec3 alb=t.rgb/a;alb*=alb*1.25*(.86+.28*vR);\n#ifdef MIRROR\nif(a<.4)discard;a=1.;\n#else\na=(a*1.12-.40)/max(fwidth(a),.03)+.5;if(a<.05)discard;a=min(a,1.);\n#endif\n' +
    'vec2 n=e.xy*2.-1.;vec3 N=normalize(vX*n.x+vec3(0.,n.y,0.)+vZ*sqrt(max(0.,1.-dot(n,n))));vec3 q=vP-uCam;float dist=length(q);gl_FragColor=vec4(shade(alb,N,clamp(e.z,0.,1.),clamp(e.a,0.,1.),0.,0.,q/dist,dist,vP,vH),a);}';

  function material(T, W, mirror, bake, fixed) { var m = new T.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { uTex: W.U.uTex, uNoise: W.U.uNoise, uMoon: W.U.uMoon, uTime: W.U.uTime, uCam: W.U.uCam }, defines: { ALPHA: W.alpha.toFixed(1) }, side: T.DoubleSide }); if (bake != null) m.defines.BAKE = bake.toFixed(1); else if (mirror) m.defines.MIRROR = 1; else m.alphaToCoverage = true; if (fixed) m.defines.FIXED = 1; m.fog = false; return m; }

  /* ------------------------------------------------------------------ the shape of the water: always DROP below the lowest ramp, and level under houses and ships */
  function shape(ctx) {
    var P = ctx.path, n = P.length, E = 70, N = n + E * 2, i, j, k, X = new Float64Array(N), Y = new Float64Array(N), Z = new Float64Array(N), RX = new Float64Array(N), RZ = new Float64Array(N), f0 = P[0].f, f1 = P[n - 1].f, h0 = Math.hypot(f0[0], f0[2]) || 1, h1 = Math.hypot(f1[0], f1[2]) || 1;
    for (i = 0; i < N; i++) { j = i - E; var q = P[Math.max(0, Math.min(n - 1, j))], a = j < 0 ? j : j > n - 1 ? j - n + 1 : 0, fx = a < 0 ? f0[0] / h0 : f1[0] / h1, fz = a < 0 ? f0[2] / h0 : f1[2] / h1; X[i] = q.p[0] + (a ? fx * a * 170 : 0); Z[i] = q.p[2] + (a ? fz * a * 170 : 0); Y[i] = q.p[1] - a * 170 * .12; var rl = Math.hypot(q.r[0], q.r[2]) || 1; RX[i] = q.r[0] / rl; RZ[i] = q.r[2] / rl; }
    /* the lowest corner of the ramps beside every point of the track */
    var ramp = null; ctx.scene.traverse(function (o) { if (!ramp && o.isMesh && o.material === ctx.rampMat) ramp = o; });
    var low = Float64Array.from(Y), rp = ramp && ramp.geometry.attributes.position.array, quads = rp ? rp.length / 18 : 0, last = 0, qi = new Int32Array(quads), edge = new Float32Array(n * 2), rise = new Float32Array(n * 2);
    for (k = 0; k < quads; k++) { var o = k * 18, cx = (rp[o] + rp[o + 6]) / 2, cy = Math.min(rp[o + 1], rp[o + 4], rp[o + 7], rp[o + 16]), cz = (rp[o + 2] + rp[o + 8]) / 2, bd = 1e18, bi = last; for (j = 0; j < n; j++) { var dx = X[j + E] - cx, dy = (Y[j + E] - cy) * .5, dz = Z[j + E] - cz, d = dx * dx + dy * dy + dz * dz; if (d < bd) { bd = d; bi = j; } } last = bi; qi[k] = bi; if (cy < low[bi + E]) low[bi + E] = cy; for (var v = 0; v < 6; v++) { var e = o + v * 3, la = (rp[e] - X[bi + E]) * RX[bi + E] + (rp[e + 2] - Z[bi + E]) * RZ[bi + E], w0 = (la > 0 ? n : 0) + bi; if (Math.abs(la) > edge[w0]) { edge[w0] = Math.abs(la); rise[w0] = rp[e + 1] - Y[bi + E]; } } }
    var sm = new Float64Array(N); for (i = 0; i < N; i++) { var m = 1e18; for (j = -2; j <= 3; j++) { var t = i + j; if (t >= 0 && t < N && low[t] < m) m = low[t]; } sm[i] = m; }
    for (var pass = 0; pass < 3; pass++) { var c = Float64Array.from(sm); for (i = 0; i < N; i++) { var s = 0, w = 0; for (j = -9; j <= 9; j++) { t = i + j; if (t < 0 || t >= N) continue; var g = 10 - Math.abs(j); s += c[t] * g; w += g; } sm[i] = Math.min(s / w, low[i]); } } for (i = 0; i < N; i++) sm[i] -= DROP;
    /* a coarse net of heights: the average of all track nearby, never above the limit under a ramp, then smoothed */
    var x0 = 1e18, x1 = -1e18, z0 = 1e18, z1 = -1e18; for (i = 0; i < N; i++) { x0 = Math.min(x0, X[i]); x1 = Math.max(x1, X[i]); z0 = Math.min(z0, Z[i]); z1 = Math.max(z1, Z[i]); }
    var S = 1700; x0 = Math.floor((x0 - OUT) / S) * S; z0 = Math.floor((z0 - OUT) / S) * S; var gx = Math.ceil((x1 + OUT - x0) / S) + 1, gz = Math.ceil((z1 + OUT - z0) / S) + 1, H = new Float64Array(gx * gz), L = new Float64Array(gx * gz), D = new Float32Array(gx * gz), M = N >> 1;
    for (k = 0; k < gx * gz; k++) { var x = x0 + k % gx * S, z = z0 + Math.floor(k / gx) * S, ws = 0, ys = 0, lim = 1e18, near = 1e18; for (j = 0; j < M; j++) { dx = X[j * 2] - x; dz = Z[j * 2] - z; d = dx * dx + dz * dz; if (d < near) near = d; var r = 1 / (d + 4e6); r *= r * r; ws += r; ys += r * sm[j * 2]; var e = Math.sqrt(d); if (e < 9000) lim = Math.min(lim, sm[j * 2] + Math.max(0, e - 2900) * .55); } H[k] = Math.min(ys / ws, lim); L[k] = lim; D[k] = Math.sqrt(near); }
    for (pass = 0; pass < 5; pass++) { c = Float64Array.from(H); for (j = 1; j < gz - 1; j++) for (i = 1; i < gx - 1; i++) { k = j * gx + i; H[k] = Math.min(L[k], (c[k] * 2 + c[k - 1] + c[k + 1] + c[k - gx] + c[k + gx]) / 6); } }
    var flats = [];
    function net(A, x, z) { var a = Math.max(0, Math.min(gx - 1.001, (x - x0) / S)), b = Math.max(0, Math.min(gz - 1.001, (z - z0) / S)), i = Math.floor(a), j = Math.floor(b), k = j * gx + i; a -= i; b -= j; return (A[k] * (1 - a) + A[k + 1] * a) * (1 - b) + (A[k + gx] * (1 - a) + A[k + gx + 1] * a) * b; }
    function at(x, z) { var h = net(H, x, z); for (var i = 0; i < flats.length; i++) { var f = flats[i], d = Math.hypot(x - f.x, z - f.z); if (d < f.r1) { var t = Math.max(0, Math.min(1, (f.r1 - d) / (f.r1 - f.r0))); h += (f.y - h) * t * t * (3 - 2 * t) * .62; } } return h; }
    /* distance to the track seen from above, and the nearest point of it */
    function track(x, z) { var b = 1e18, bi = 0, i; for (i = 0; i < N; i += 2) { var d = (X[i] - x) * (X[i] - x) + (Z[i] - z) * (Z[i] - z); if (d < b) { b = d; bi = i; } } for (i = Math.max(0, bi - 2); i <= Math.min(N - 1, bi + 2); i++) { d = (X[i] - x) * (X[i] - x) + (Z[i] - z) * (Z[i] - z); if (d < b) { b = d; bi = i; } } return { D: Math.sqrt(b), i: bi - E }; }
    /* the place beside track point i, D units out on one side (1 = right, -1 = left); ry turns a model's front towards the track */
    function spot(i, side, D) { i = Math.max(-E, Math.min(n - 1 + E - 1, i)); var q = Math.floor(i) + E, t = i + E - q, q1 = Math.min(N - 1, q + 1), rx = RX[q] + (RX[q1] - RX[q]) * t, rz = RZ[q] + (RZ[q1] - RZ[q]) * t, l = Math.hypot(rx, rz) || 1; rx /= l; rz /= l; var x = X[q] + (X[q1] - X[q]) * t + rx * side * D, z = Z[q] + (Z[q1] - Z[q]) * t + rz * side * D; return { x: x, z: z, ry: Math.atan2(-rx * side, -rz * side), tx: -rz * side, tz: rx * side }; }
    /* can somebody who rides past place k see the point x, y, z, or does a ramp (or what carries it) stand between? */
    function clear(k, x, y, z) {
      var q = P[k].p, rr = edge[n + k] > 60, ll = edge[k] > 60, lat = rr && !ll ? 250 : ll && !rr ? -250 : 0 /* people ride on the ramp, not in the middle */, ex = q[0] + RX[k + E] * lat, ey = q[1] + 400, ez = q[2] + RZ[k + E] * lat, dx = x - ex, dy = y - ey, dz = z - ez, l = Math.hypot(dx, dz), side = dx * RX[k + E] + dz * RZ[k + E] > 0 ? 1 : -1, o = side > 0 ? n : 0, fx = P[k].f[0], fz = P[k].f[2], fl = Math.hypot(fx, fz) || 1; if ((dx * fx + dz * fz) / fl / l < .60) return 0; /* outside the picture */
      for (var t = 90; t < Math.min(l - 200, 5200); t += 170) { var sx = ex + dx * t / l, sy = ey + dy * t / l, sz = ez + dz * t / l, m = Math.min(n - 1, k + Math.max(0, Math.round((dx * fx + dz * fz) / fl / l * t / 170))); for (var g = -1; g <= 1; g++) { var c = Math.max(0, Math.min(n - 1, m + g)), la = ((sx - X[c + E]) * RX[c + E] + (sz - Z[c + E]) * RZ[c + E]); var oo = la > 0 ? n : 0, u = Math.abs(la); if (edge[oo + c] > 60 && u < edge[oo + c] + 30 && u > 20 && sy < Y[c + E] + rise[oo + c] * u / edge[oo + c] + 40) return 0; } } return 1;
    }
    /* from which places on the way is x, y, z in view, and how well: [score, list of places] */
    function seen(i, x, y, z) { var s = 0, l = []; for (var k = Math.max(0, i - 90); k <= Math.min(n - 2, i + 4); k += 2) { var q = P[k].p, d = Math.hypot(x - q[0], z - q[2]); if (d > 15000 || !clear(k, x, y + 420, z)) continue; var f = P[k].f, c = ((x - q[0]) * f[0] + (z - q[2]) * f[2]) / d / (Math.hypot(f[0], f[2]) || 1); s += (.35 + .65 * Math.min(1, (c - .55) / .25)) * Math.min(1, 6500 / d); l.push(k); } return [s, l]; }
    /* the best places for something worth seeing between place a and b, D away from the track: list of [place, side, score, seen from], best first */
    function views(a, b, D, last) { var l = []; for (var i = Math.max(4, a); i <= Math.min(n - 2, b); i += 2) [-1, 1].forEach(function (s) { var p = spot(i, s, D), v = seen(i, p.x, at(p.x, p.z), p.z); l.push([i, s, v[0] * (s === last ? .82 : 1), v[1]]); }); return l.sort(function (p, q) { return q[2] - p[2]; }); }
    function level(x, z, r0, r1, drop) { var f = { x: x, z: z, y: at(x, z) - (drop || 0), r0: r0, r1: r1 }; flats.push(f); return f.y; }
    return { at: at, track: track, spot: spot, level: level, edge: edge, rise: rise, seen: seen, views: views, flats: flats, X: X, Y: Y, Z: Z, N: N, E: E, n: n, ramp: ramp, rp: rp, quads: quads, qi: qi, low: low, box: [x0, z0, x0 + (gx - 1) * S, z0 + (gz - 1) * S], dist: function (x, z) { return net(D, x, z); } };
  }

  /* ------------------------------------------------------------------ the water itself */
  function waterMesh(T, W) {
    var G = W.water, B = U * BLOCK, x0 = G.box[0], z0 = G.box[1], bx = Math.round((G.box[2] - x0) / B), bz = Math.round((G.box[3] - z0) / B), lev = new Uint8Array(bx * bz), i, j, k, pos = [], steep = [], idx = [], V = new Map();
    for (j = 0; j < bz; j++) for (i = 0; i < bx; i++) { var d = G.dist(x0 + (i + .5) * B, z0 + (j + .5) * B); lev[j * bx + i] = d < 7500 ? BLOCK : d < 27000 ? 1 : 0; }
    var lv = function (a, b) { return a < 0 || b < 0 || a >= bx || b >= bz ? 0 : lev[b * bx + a]; };
    var pt = function (ix, iz) { var key = iz * 100003 + ix, v = V.get(key); if (v !== undefined) return v; var a = Math.floor(ix / BLOCK), b = Math.floor(iz / BLOCK), x = x0 + ix * U, z = z0 + iz * U, y, rx = ix % BLOCK, rz = iz % BLOCK;
      /* a corner on the border with a coarser square lies on the straight line between that square's corners: no gaps */
      if (rx && !rz && (lv(a, b) === 1 || lv(a, b - 1) === 1)) y = G.at(x0 + a * B, z) * (1 - rx / BLOCK) + G.at(x0 + (a + 1) * B, z) * rx / BLOCK; else if (rz && !rx && (lv(a, b) === 1 || lv(a - 1, b) === 1)) y = G.at(x, z0 + b * B) * (1 - rz / BLOCK) + G.at(x, z0 + (b + 1) * B) * rz / BLOCK; else y = G.at(x, z);
      v = pos.length / 3; pos.push(x, y, z); steep.push(Math.hypot(G.at(x + U, z) - G.at(x - U, z), G.at(x, z + U) - G.at(x, z - U)) / (2 * U)); V.set(key, v); return v; };
    for (j = 0; j < bz; j++) for (i = 0; i < bx; i++) { var n = lev[j * bx + i]; if (!n) continue; var s = BLOCK / n; for (var b = 0; b < n; b++) for (var a = 0; a < n; a++) { var u = i * BLOCK + a * s, v = j * BLOCK + b * s, A = pt(u, v), Q = pt(u + s, v), C = pt(u + s, v + s), D = pt(u, v + s); if ((a + b) & 1) idx.push(A, D, Q, Q, D, C); else idx.push(A, D, C, A, C, Q); } }
    var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('aS', new T.Float32BufferAttribute(steep, 1)); g.setIndex(idx); g.computeBoundingSphere(); W.steep = steep;
    var m = new T.ShaderMaterial({ uniforms: W.U, fog: false,
      vertexShader: 'attribute float aS;varying float vS;varying vec3 vP;void main(){vP=position;vS=aS;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
      fragmentShader: 'varying float vS;varying vec3 vP;uniform sampler2D uRip,uRef;uniform vec2 uPx;uniform float uRefOn;uniform vec3 uCam;' + SKY +
        'void main(){vec3 q=vP-uCam;float dist=length(q);vec3 v=q/dist;vec2 p=vP.xz;' +
        /* wind patches: the water is a mirror in some places and ruffled in others */
        'float wind=texture2D(uNoise,p*.000052+vec2(uTime*.0012,.3)).r,fine=texture2D(uNoise,p*.00021-vec2(uTime*.0021,0.)).b;float am=mix(.16,.95,smoothstep(.32,.82,wind));' +
        'vec2 a=texture2D(uRip,p*.00061+uTime*vec2(.0052,.0083)).xy-.5,b=texture2D(uRip,p.yx*.00147+uTime*vec2(-.0131,.0074)).xy-.5,c=texture2D(uRip,p*.000173-uTime*vec2(.0021,.0016)).xy-.5;vec2 n=(a*.46+b*.34*smoothstep(15000.,2500.,dist)+c*.60)*am;n*=.62;' +
        'vec3 N=normalize(vec3(n.x,1.,n.y));float ca=clamp(dot(-v,N),0.,1.),F=.20+.80*pow(1.-ca,3.0);vec3 R=reflect(v,N);R.y=abs(R.y);R=normalize(R);' +
        'vec3 s=sky(R,0.);float mr=max(dot(R,uMoon),0.);s+=MCOL*(26.*smoothstep(.99935,.99975,mr)+2.6*pow(mr,900.)+.35*pow(mr,90.));' +
        /* mirror images of everything that stands in the water, broken up by the ripples, stretched downwards */
        'if(uRefOn>.5){vec2 u=gl_FragCoord.xy*uPx;vec2 o=vec2(n.x*.055,n.y*.20);vec4 r=texture2D(uRef,u+o)*.40+texture2D(uRef,u+o*1.7+vec2(0.,.010))*.25+texture2D(uRef,u+o*.55-vec2(0.,.012))*.20+texture2D(uRef,u+o*2.4+vec2(0.,.028))*.15;s=s*(1.-r.a)+r.rgb;}' +
        'vec3 deep=mix(vec3(.0035,.0115,.0140),vec3(.0070,.0195,.0190),fine);vec3 col=mix(deep,s,F);' +
        /* low mist that drifts over the water */
        'float far=1.-exp(-pow(dist/24500.,1.35)*1.55),low=lowmist(p,dist);' +
        /* where the track passes high above itself the water has to come down steeply: those slopes are lost in the mist, water does not lie like that */
        'low=1.-(1.-low)*(1.-.985*smoothstep(.40,.80,vS+(texture2D(uNoise,p*.00011).r-.5)*.25));' +
        'col=mix(col,mist(v),1.-(1.-far)*(1.-low));gl_FragColor=vec4(col,1.);}' });
    var me = new T.Mesh(g, m); me.name = 'river water'; W.own(me); me.renderOrder = -1; return me;
  }

  /* ------------------------------------------------------------------ mirror images: a second, upside-down copy of the scenery, drawn small just before the water */
  function mirror(ctx, W, water) {
    var T = window.THREE, S = new T.Scene(), rt = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, minFilter: T.LinearFilter, magFilter: T.LinearFilter }), sz = new T.Vector2(), clear = new T.Color(), busy = false, k = phone() ? .34 : .5; S.matrixWorldAutoUpdate = false;
    W.undo.push(function () { rt.dispose(); S.traverse(function (o) { if (o.geometry && o.userData.ownGeo) o.geometry.dispose(); }); }); W.mirror = S; W.U.uRef.value = rt.texture;
    water.onBeforeRender = function (r, sc, cam) {
      if (busy || !S.children.length) return; r.getDrawingBufferSize(sz); W.U.uPx.value.set(1 / sz.x, 1 / sz.y); var w = Math.max(2, Math.round(sz.x * k)), h = Math.max(2, Math.round(sz.y * k)); if (rt.width !== w || rt.height !== h) rt.setSize(w, h);
      var was = r.getRenderTarget(), al = r.getClearAlpha(), ac = r.autoClear, sh = r.shadowMap.autoUpdate; r.getClearColor(clear); busy = true; r.shadowMap.autoUpdate = false; r.setRenderTarget(rt); r.setClearColor(0, 0); r.state.buffers.depth.setMask(true); /* the sky before it switched this off, and then old distances would stay */ r.autoClear = true; r.render(S, cam); r.setRenderTarget(was); r.setClearColor(clear, al); r.autoClear = ac; r.shadowMap.autoUpdate = sh; busy = false; W.U.uRefOn.value = 1;
    };
  }

  /* ------------------------------------------------------------------ the sky */
  function skyDome(ctx, W) {
    var T = window.THREE, m = new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, fog: false, uniforms: W.U, vertexShader: 'varying vec3 vD;void main(){vD=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'varying vec3 vD;uniform sampler2D uMoonT;uniform vec3 uMx,uMy;' + SKY + 'float h2(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}' +
        'void main(){vec3 d=normalize(vD);vec3 c=sky(d,1.);float up=smoothstep(.03,.30,d.y);' +
        /* a few stars */
        'vec2 g=vec2(atan(d.x,-d.z)*70.,asin(clamp(d.y,-1.,1.))*70.),i=floor(g);float s=h2(i);vec2 o=fract(g)-vec2(.3+.4*h2(i+7.),.3+.4*h2(i+13.));float st=step(.925,s)*exp(-dot(o,o)*260.)*(.6+.4*sin(uTime*1.7+s*90.));c+=vec3(.75,.88,1.)*st*up*(1.-smoothstep(.6,.98,dot(d,uMoon)))*.9*smoothstep(.12,.02,c.g);' +
        /* the moon */
        'vec2 q=vec2(dot(d,uMx),dot(d,uMy))/.0560;if(dot(d,uMoon)>0.&&dot(q,q)<1.05){vec3 t=texture2D(uMoonT,q*.5+.5).rgb;float a=smoothstep(1.,.955,length(q));vec2 p=d.xz/(d.y+.17);float cl=smoothstep(.55,.95,texture2D(uNoise,p*.050+vec2(uTime*.0007,.13)).r*.62+texture2D(uNoise,p*vec2(.085,.11)+vec2(.37-uTime*.0010,.6)).g*.40);c=mix(c,vec3(1.,1.02,.95)*(.62+1.75*t*t)*(1.-.45*cl)+c*.3,a);}' +
        'gl_FragColor=vec4(c,1.);}' });
    var o = new T.Mesh(new T.SphereGeometry(52000, 48, 32), m); o.renderOrder = -2; W.own(o); ctx.addAnimated(function () { o.position.copy(ctx.camera.position); }); ctx.sky.visible = false; return o;
  }

  /* ------------------------------------------------------------------ the ramps: ship's decking on timber trestles that stand in the water */
  /* what the boards look like from close by: pores, short cracks and grit. It takes the place of the general close-up picture, which is woven like cloth */
  function grain(ctx, W) {
    var fx = ctx.rampMat.userData.fx, T = window.THREE, S = 256, c = document.createElement('canvas'), g = c.getContext('2d'), d, i, x, y, sd = 4711, r = function () { return (sd = sd * 16807 % 2147483647) / 2147483647; }; if (!fx) return; c.width = c.height = S; d = g.createImageData(S, S); var v = new Float32Array(S * S);
    /* soft specks of four sizes in random places: no rows and columns, or it looks like cloth again */
    [[46, 30, .10], [260, 11, .11], [1500, 4.5, .13], [5200, 2, .17]].forEach(function (o) { var R = Math.ceil(o[1]); for (var e = 0; e < o[0]; e++) { var X = r() * S, Y = r() * S, h = (r() < .5 ? -1 : 1) * o[2] * (.5 + r()); for (y = -R; y <= R; y++) for (x = -R; x <= R; x++) { var q = 1 - (x * x + y * y) / (o[1] * o[1]); if (q > 0) v[(Math.floor(Y) + y + S) % S * S + (Math.floor(X) + x + S) % S] += h * q * q; } } });
    for (i = 0; i < v.length; i++) { x = Math.max(0, Math.min(255, (.5 + v[i]) * 255)); d.data[i * 4] = d.data[i * 4 + 1] = d.data[i * 4 + 2] = x; d.data[i * 4 + 3] = 255; } g.putImageData(d, 0, 0);
    var t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.anisotropy = 8; W.tex.push(t); fx.uDetTex.value = t; fx.uDetScale.value = 1.15; fx.uDetStr.value = .34; fx.uDetTint.value.setRGB(.625, .625, .625); fx.uDetOn.value = 1; W.undo.push(function () { fx.uDetOn.value = 0; fx.uDetTex.value = null; });
  }
  /* how high everything on a ramp picture lies (light = high): flat boards with rounded edges, dents of nails, beams across with bolts. L: b = boards [left, top, right, bottom], x = beams [left, right, first bolt, distance] */
  var reliefCv = null;
  function relief(im, L, S) {
    var c = reliefCv || (reliefCv = document.createElement('canvas')), g, k = S / 1024, e; if (c.width !== S) c.width = c.height = S; g = c.getContext('2d', { willReadFrequently: true }); var grey = function (v) { v = Math.max(0, Math.min(255, Math.round(v))); return 'rgb(' + v + ',' + v + ',' + v + ')'; };
    g.globalAlpha = 1; g.fillStyle = grey(14); g.fillRect(0, 0, S, S);
    L.b.forEach(function (r, i) { var x = r[0] * k, y = r[1] * k, w = (r[2] - r[0]) * k, h = (r[3] - r[1]) * k, v = 172 + (i * 37 % 29) - 14; [[1.0, .40], [1.8, .70], [2.8, .88], [4.2, .97], [6, 1]].forEach(function (q) { e = q[0] * k; g.fillStyle = grey(v * q[1]); g.fillRect(x + e, y + e, w - 2 * e, h - 2 * e); }); /* slightly rounded across */ var u = g.createLinearGradient(0, y, 0, y + h); u.addColorStop(0, 'rgba(0,0,0,.16)'); u.addColorStop(.5, 'rgba(255,255,255,.10)'); u.addColorStop(1, 'rgba(0,0,0,.16)'); g.fillStyle = u; g.fillRect(x + 4 * k, y + 4 * k, w - 8 * k, h - 8 * k); });
    g.globalAlpha = .13; g.drawImage(im, 0, 0, S, S); g.globalAlpha = 1; /* a little of the grain */
    L.b.forEach(function (r) { [r[0] + 6, r[2] - 7].forEach(function (x) { [.28, .72].forEach(function (t) { g.fillStyle = grey(96); g.beginPath(); g.arc(x * k, (r[1] + t * (r[3] - r[1])) * k, 1.7 * k, 0, 7); g.fill(); }); }); });
    L.x.forEach(function (r) { var x = r[0] * k, w = (r[1] - r[0]) * k; [[0, .70], [1.2, .88], [2.6, 1]].forEach(function (q) { e = q[0] * k; g.fillStyle = grey(226 * q[1]); g.fillRect(x + e, 0, w - 2 * e, S); }); for (var y = r[2]; y < 1024; y += r[3]) { g.fillStyle = grey(168); g.beginPath(); g.arc(x + w / 2, y * k, 5.4 * k, 0, 7); g.fill(); g.fillStyle = grey(255); g.beginPath(); g.arc(x + w / 2, y * k, 4.2 * k, 0, 7); g.fill(); } });
    return c;
  }
  /* where one ramp lies on another in the very same plane, the card cannot decide whose boards are on top and they flicker in little squares: only the wider one is drawn there. The track itself stays as it is */
  function single(ctx, W) {
    var G = W.water, p = G.rp, n = G.quads, hid = W.hid = new Uint8Array(n), at = {}, i, k, some = false, Q = [], V = function (k, c) { return [p[k * 18 + c], p[k * 18 + c + 1], p[k * 18 + c + 2]]; }, sub = function (a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }, dot = function (a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }, unit = function (a) { var l = Math.sqrt(dot(a, a)) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
    for (k = 0; k < n; k++) { var a = V(k, 0), b = V(k, 3), c = V(k, 6), d = V(k, 15), e = unit(sub(b, a)), t = sub(d, a), s = dot(t, e); t = unit([t[0] - e[0] * s, t[1] - e[1] * s, t[2] - e[2] * s]); Q.push({ v: [a, b, c, d], e: e, t: t, N: [e[1] * t[2] - e[2] * t[1], e[2] * t[0] - e[0] * t[2], e[0] * t[1] - e[1] * t[0]], w: dot(sub(b, a), e) }); (at[G.qi[k]] = at[G.qi[k]] || []).push(k); }
    for (k = 0; k < n; k++) for (i = G.qi[k] - 1; i <= G.qi[k] + 1; i++) (at[i] || []).forEach(function (j) {
      if (j <= k || hid[k] || hid[j]) return; var A = Q[k], B = Q[j]; if (Math.abs(dot(A.N, B.N)) < .9995 || Math.abs(dot(sub(B.v[0], A.v[0]), A.t)) > 40 || B.v.some(function (x) { return Math.abs(dot(sub(x, A.v[0]), A.N)) > 6; })) return;
      var x = dot(sub(B.v[0], A.v[0]), A.e), y = dot(sub(B.v[1], A.v[0]), A.e), lo = Math.min(x, y), hi = Math.max(x, y); if (lo < 4 && hi > A.w - 4) hid[k] = 1; else if (lo > -4 && hi < A.w + 4) hid[j] = 1; else return; some = true;
    });
    if (some) [[G.ramp, 1], [null, 2]].forEach(function (m) { var o = m[0], l = [], q; if (!o) ctx.scene.traverse(function (x) { if (!o && x.isMesh && x.material === ctx.rimMat) o = x; }); if (!o || o.geometry.index || o.geometry.attributes.position.count !== n * 6 * m[1]) return; for (q = 0; q < n * 6 * m[1]; q++) if (!hid[Math.floor(q / 6 / m[1])]) l.push(q); var g = o.geometry; g.setIndex(l); W.undo.push(function () { g.setIndex(null); }); });
  }
  function decking(ctx, W) {
    var A = W.art, S = W.phone ? 512 : 1024, how = { deck1: [.62, 1.3], deck2: [.52, 1], deck3: [.70, 1.3], cleats: [.62, .8], compass: [.60, .5], anchor: [.60, .45] }, list = []; A.deck.forEach(function (im, i) { var h = how[A.deckNames[i]] || [.6, 1]; if (im) list.push({ image: im, lay: A.deckLay[i], rough: h[0], weight: h[1] }); }); if (!list.length) return;
    var data = new Uint8Array(S * S * 4 * list.length), k = 0; (function next() { /* one picture at a time, so nothing stutters */ if (W.dead) return; if (k < list.length) { if (list[k].lay) list[k].height = relief(list[k].image, list[k].lay, S); ctx.packTile(data, k, list[k], S); k++; setTimeout(next, 0); return; } grain(ctx, W); ctx.setRampTiles({ tiles: list, size: S, data: data, seed: 17, relief: .55, gap: 3 }); list.forEach(function (l) { l.height = null; }); beams(ctx, W, list); })();
  }
  /* the wood under the wheels, for the sound of the board. W.wheels(dt, hit) is asked once per picture: it calls hit(big, seconds from now) for every beam and batten the wheels are about to cross,
     and answers how far the wheels are above the ramp (0 = they touch it, a huge number = there is no ramp under them, -1 = nobody moves, the game is paused) */
  function beams(ctx, W, list) {
    var G = W.water, P = ctx.path, n = P.length, a = G.ramp && G.ramp.geometry.attributes.aTile, p = G.rp, B = [], Q = [], i, j, k; if (!a) return; a = a.array; for (i = 0; i < n; i++) Q.push([]);
    var out = function (o, q) { return ((p[o] - q.p[0]) * q.r[0] + (p[o + 2] - q.p[2]) * q.r[2]) / (Math.hypot(q.r[0], q.r[2]) || 1); };
    for (k = 0; k < G.quads; k++) {
      var o = k * 18, m = 1e9; for (i = j = Math.max(0, G.qi[k] - 2); j <= Math.min(n - 1, G.qi[k] + 2); j++) { var d = Math.abs((p[o] - P[j].p[0]) * P[j].f[0] + (p[o + 2] - P[j].p[2]) * P[j].f[2]); if (d < m) { m = d; i = j; } }
      var q = P[i], q1 = P[Math.min(n - 1, i + 1)], u = out(o, q), v = out(o + 3, q), x0 = a[o + 1], x1 = a[o + 7], lay = list[a[o]] && list[a[o]].lay; Q[i].push([u, p[o + 1], v, p[o + 4], out(o + 15, q1), p[o + 16], out(o + 6, q1), p[o + 7]]);
      if (lay && !W.hid[k]) lay.x.forEach(function (r) { var edge = r[0] < 1 || r[1] > 1023, x = r[0] < 1 ? 0 : r[1] > 1023 ? 1 : (r[0] + r[1]) / 2048; if ((x - x0) * (x - x1) <= 0) B.push([i + (x - x0) / (x1 - x0), Math.min(u, v) - 70, Math.max(u, v) + 70, edge]); });
    }
    B.sort(function (x, y) { return x[0] - y[0]; }); W.beams = B = B.filter(function (b, i) { for (var k = i - 1; k >= 0 && b[0] - B[k][0] < .3; k--) if (Math.abs(b[1] - B[k][1]) < 200) return false; return true; }); /* two pictures share the beam between them */
    var at = -1, was = 0, end = 0, lx = 0, ly = 0, lz = 0;
    W.wheels = function (dt, hit) {
      var c = ctx.camera.position, all = at < 0, best, i, j, lo, hi, dx, dy, dz, d; if (!(dt > 0) || c.x === lx && c.y === ly && c.z === lz) return -1; lx = c.x; ly = c.y; lz = c.z;
      for (; ;) { lo = all ? 0 : Math.max(0, at - 5); hi = all ? n - 1 : Math.min(n - 1, at + 10); best = 1e18; for (i = lo; i <= hi; i++) { dx = c.x - P[i].p[0]; dy = (c.y - P[i].p[1]) * .6; dz = c.z - P[i].p[2]; d = dx * dx + dy * dy + dz * dz; if (d < best) { best = d; j = i; } } if (all || best < 2.6e6) break; all = true; }
      var q = P[j], e = P[Math.min(n - 1, j + 1)], w = P[Math.max(0, j - 1)], f = Math.hypot(q.f[0], q.f[2]) || 1, r = Math.hypot(q.r[0], q.r[2]) || 1, step = Math.hypot(e.p[0] - w.p[0], e.p[2] - w.p[2]) / (Math.min(n - 1, j + 1) - Math.max(0, j - 1)) || 170;
      var s = j + ((c.x - q.p[0]) * q.f[0] + (c.z - q.p[2]) * q.f[2]) / f / step, side = ((c.x - q.p[0]) * q.r[0] + (c.z - q.p[2]) * q.r[2]) / r, v = (s - was) / dt, fresh = at < 0 || Math.abs(s - was) > 2.5, gap = 1e9; at = j; was = s;
      i = Math.max(0, Math.min(n - 1, Math.floor(s))); var t = s - i; Q[i].forEach(function (z) { var a = z[0] + (z[4] - z[0]) * t, b = z[2] + (z[6] - z[2]) * t, ya = z[1] + (z[5] - z[1]) * t, yb = z[3] + (z[7] - z[3]) * t, k = (side - a) / (b - a || 1); if (k < -.03 || k > 1.03) return; var h = (c.y - 48 - ya - (yb - ya) * k) * Math.abs(b - a) / (Math.hypot(b - a, yb - ya) || 1) - 16; if (h > -40 && h < gap) gap = Math.max(0, h); });
      if (fresh) { end = s; return gap; }
      var next = s + v * dt; if (v > 0 ? next <= end : next >= end) return gap; lo = Math.min(end, next); hi = Math.max(end, next); end = next; i = 0; j = B.length; while (i < j) { var h = (i + j) >> 1; if (B[h][0] <= lo) i = h + 1; else j = h; }
      for (; i < B.length && B[i][0] <= hi; i++) if (side > B[i][1] && side < B[i][2]) hit(B[i][3], Math.max(0, Math.min(.1, (B[i][0] - s) / v)));
      return gap;
    };
  }
  function trestles(ctx, W) {
    var T = window.THREE, G = W.water, rp = G.rp, n = G.quads, P = ctx.path, pos = [], nl = [], uv = [], col = [], body = [], posts = [], gone = [] /* under a ramp that is not drawn: nothing */, into = body, TH = 46, rnd = W.rnd, LAY = { planks: 0, hull: 1, pole: 4 };
    var sub = function (a, b, t) { return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]; }, off = function (p, N, d) { return [p[0] - N[0] * d, p[1] - N[1] * d, p[2] - N[2] * d]; }, cross = function (a, b) { return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; }, unit = function (v) { var l = Math.hypot(v[0], v[1], v[2]) || 1; return [v[0] / l, v[1] / l, v[2] / l]; };
    function face(a, b, c, d, N, u0, v0, u1, v1, lay, k0, k1, ao) { var o = pos.length / 3; [[a, u0, v0, k0], [b, u1, v0, k0], [c, u1, v1, k1], [d, u0, v1, k1]].forEach(function (q) { pos.push(q[0][0], q[0][1], q[0][2]); nl.push(N[0] * 127, N[1] * 127, N[2] * 127, lay); uv.push(q[1] * 1024, q[2] * 1024); col.push(255 * ao, 0, 128 * q[3], into === posts ? 255 : 0); }); into.push(o, o + 1, o + 2, o, o + 2, o + 3); }
    /* a round-looking post or beam: four sides, each showing one stretch of the picture */
    function beam(a, b, w, lay, k0, k1, ao) { var d = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), x = unit(cross(d, Math.abs(d[1]) > .8 ? [1, 0, .01] : [0, 1, 0])), y = cross(x, d), h = w / 2, u = rnd(), v = rnd(), c = function (p, i, j) { return [p[0] + x[0] * i * h + y[0] * j * h, p[1] + x[1] * i * h + y[1] * j * h, p[2] + x[2] * i * h + y[2] * j * h]; }, up = lay === LAY.pole; [[[-1, -1], [1, -1], [-y[0], -y[1], -y[2]]], [[1, -1], [1, 1], x], [[1, 1], [-1, 1], y], [[-1, 1], [-1, -1], [-x[0], -x[1], -x[2]]]].forEach(function (f, i) { var A = c(a, f[0][0], f[0][1]), B = c(a, f[1][0], f[1][1]), C = c(b, f[1][0], f[1][1]), D = c(b, f[0][0], f[0][1]), o = pos.length / 3, uw = w / 210, L = l / 230; if (up) { face(A, B, C, D, f[2], u + i * .27, v, u + i * .27 + uw, v + L, lay, k0, k1, ao); } else { face(A, B, C, D, f[2], 0, 0, 1, 1, lay, k0, k1, ao); var q = (Math.floor(u * 8) + .1) / 8, U = [[v, q], [v, q + .1], [v + L, q + .1], [v + L, q]]; for (var j = 0; j < 4; j++) { uv[(o + j) * 2] = U[j][0] * 1024; uv[(o + j) * 2 + 1] = U[j][1] * 1024; } } }); }
    var q = [], i, k; for (i = 0; i < n; i++) { var o = i * 18, a = [rp[o], rp[o + 1], rp[o + 2]], b = [rp[o + 3], rp[o + 4], rp[o + 5]], c = [rp[o + 6], rp[o + 7], rp[o + 8]], d = [rp[o + 15], rp[o + 16], rp[o + 17]], N = unit(cross([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [d[0] - a[0], d[1] - a[1], d[2] - a[2]])); if (N[1] < 0) N = [-N[0], -N[1], -N[2]]; q.push({ a: a, b: b, c: c, d: d, N: N, w: Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) }); }
    var same = function (p, r) { return Math.abs(p[0] - r[0]) + Math.abs(p[1] - r[1]) + Math.abs(p[2] - r[2]) < 2; }, run = 0, bents = 0;
    /* the true surface of every ramp, place by place: sideways position and height of its lower and its upper edge. Ramps can overlap or stand off the middle */
    var spans = []; for (k = 0; k < P.length; k++) spans.push([]); q.forEach(function (s, i) { var k = G.qi[i], t = P[k]; if (!t) return; var f = function (p, r) { return [((p[0] + r[0]) / 2 - t.p[0]) * t.r[0] + ((p[2] + r[2]) / 2 - t.p[2]) * t.r[2], (p[1] + r[1]) / 2 - t.p[1]]; }, u = f(s.a, s.d), v = f(s.b, s.c); spans[k].push([u[0], u[1], v[0], v[1]]); });
    /* would a piece of timber from a to b stand in the space where people ride or fly? It must be under a ramp and never above one; beside the ramps everything above the riding line stays free */
    var inWay = function (a, b) { var c = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / 110)); for (var j = 0; j <= c; j++) { var x = a[0] + (b[0] - a[0]) * j / c, y = a[1] + (b[1] - a[1]) * j / c, z = a[2] + (b[2] - a[2]) * j / c; for (var k = 0; k < P.length; k++) { var t = P[k].p, dx = x - t[0], dz = z - t[2]; if (dx > 1700 || dx < -1700 || dz > 1700 || dz < -1700 || y < t[1] - 160 || y > t[1] + 1700) continue; var f = P[k].f, r = P[k].r, al = (dx * f[0] + dz * f[2]) / (Math.hypot(f[0], f[2]) || 1); if (al > 130 || al < -130) continue;
      var la = dx * r[0] + dz * r[2], covered = false; for (var m = Math.max(0, k - 2); m <= Math.min(P.length - 1, k + 2); m++) for (var e = 0; e < spans[m].length; e++) { var w = spans[m][e], lo = Math.min(w[0], w[2]), hi = Math.max(w[0], w[2]); if (la < lo - 120 || la > hi + 120) continue; if (y > P[m].p[1] + w[1] + (w[3] - w[1]) * Math.max(0, Math.min(1, (la - w[0]) / (w[2] - w[0] || 1))) - 20) { if (la > lo - 20 && la < hi + 20 && Math.abs(m - k) < 2) return true; } else covered = true; } if (!covered && Math.abs(la) < 1000) return true; } } return false; };
    /* does a lower part of the track pass under this point? */
    var under = function (p) { for (var k = 0; k < P.length; k += 2) { var t = P[k].p; if (t[1] < p[1] - 900 && Math.hypot(t[0] - p[0], t[2] - p[2]) < 1900) return true; } return false; };
    for (i = 0; i < n; i++) {
      into = W.hid[i] ? gone : body; var s = q[i], pr = i > 0 && same(q[i - 1].d, s.a) && same(q[i - 1].c, s.b), nx = i < n - 1 && same(s.d, q[i + 1].a) && same(s.c, q[i + 1].b); run = pr ? run + 1 : 0; var up = s.N, dn = [-up[0], -up[1], -up[2]], A = off(s.a, up, TH), B = off(s.b, up, TH), C = off(s.c, up, TH), D = off(s.d, up, TH), out = unit([s.b[0] - s.a[0], s.b[1] - s.a[1], s.b[2] - s.a[2]]), inn = [-out[0], -out[1], -out[2]], al = unit([s.d[0] - s.a[0], s.d[1] - s.a[1], s.d[2] - s.a[2]]), u0 = run * .74, u1 = u0 + .74, vv = s.w / 236;
      face(A, D, C, B, dn, u0, 0, u1, 1, 0, .62, .74, .55); /* boards run along the track */ var z = uv.length - 8, W4 = [0, 0, vv, vv]; for (k = 0; k < 4; k++) uv[z + k * 2 + 1] = W4[k] * 1024;
      face(s.b, B, C, s.c, out, 0, 0, 1, 1, 1, .95, .95, .9); z = uv.length - 8; [[u0, .01], [u0, .115], [u1, .115], [u1, .01]].forEach(function (e, j) { uv[z + j * 2] = e[0] * 1024; uv[z + j * 2 + 1] = e[1] * 1024; });
      face(s.a, s.d, D, A, inn, 0, 0, 1, 1, 1, .9, .9, .8); z = uv.length - 8; [[u0, .26], [u1, .26], [u1, .365], [u0, .365]].forEach(function (e, j) { uv[z + j * 2] = e[0] * 1024; uv[z + j * 2 + 1] = e[1] * 1024; });
      if (!pr) { face(s.a, A, B, s.b, [-al[0], -al[1], -al[2]], 0, 0, 1, 1, 1, .9, .9, .9); z = uv.length - 8; [[0, .51], [0, .615], [vv, .615], [vv, .51]].forEach(function (e, j) { uv[z + j * 2] = e[0] * 1024; uv[z + j * 2 + 1] = e[1] * 1024; }); }
      if (!nx) { face(s.d, s.c, C, D, al, 0, 0, 1, 1, 1, .9, .9, .9); z = uv.length - 8; [[0, .51], [vv, .51], [vv, .615], [0, .615]].forEach(function (e, j) { uv[z + j * 2] = e[0] * 1024; uv[z + j * 2 + 1] = e[1] * 1024; }); }
      /* long beams under the boards, a short one across at every step */
      [.07, .5, .93].forEach(function (t) { beam(off(sub(s.a, s.b, t), up, TH + 17), off(sub(s.d, s.c, t), up, TH + 17), 34, 1, .74, .74, .6); }); if (run % 2 === 0) beam(off(sub(s.a, s.b, .02), up, TH + 13), off(sub(s.a, s.b, .98), up, TH + 13), 24, 1, .7, .85, .6);
      if (run % 6 !== 2 && !(run === 0 && !nx)) continue;
      /* a trestle: three posts, a cap, cross ties and slanting braces, down to the bed of the swamp */
      var t0 = off(sub(s.a, s.b, .07), up, TH + 50), t1 = off(sub(s.a, s.b, .5), up, TH + 50), t2 = off(sub(s.a, s.b, .93), up, TH + 50); if (under(t0) || under([t2[0], t0[1], t2[2]])) continue;
      var h = [out[0], 0, out[2]], hl = Math.hypot(h[0], h[2]) || 1; h = [h[0] / hl, 0, h[2] / hl]; var foot = function (p, d) { var x = p[0] + h[0] * d, z = p[2] + h[2] * d; return [x, G.at(x, z) - 160, z]; }, f0 = foot(t0, -70), f1 = foot(t1, 0), f2 = foot(t2, 110); if (inWay(f0, t0) || inWay(f1, t1) || inWay(f2, t2) || inWay(off(sub(s.a, s.b, .02), up, TH + 50), off(sub(s.a, s.b, .98), up, TH + 50))) continue; bents++; into = W.hid[i] ? gone : posts; beam(off(sub(s.a, s.b, -.01), up, TH + 50), off(sub(s.a, s.b, 1.01), up, TH + 50), 46, 1, .78, .95, .7);
      beam(f0, t0, 46, 4, .62, .92, .85); beam(f1, t1, 46, 4, .62, .92, .8); beam(f2, t2, 50, 4, .62, 1, .95);
      /* cross ties at equal heights above the water */
      var wl = f1[1] + 160, on = function (f, t, y) { var r = (y - f[1]) / (t[1] - f[1]); return r > 0 && r < 1 ? sub(f, t, r) : null; }; for (var y = wl + 170; y < t2[1] - 60; y += 460) { var p0 = on(f0, t0, y), p1 = on(f1, t1, y), p2 = on(f2, t2, y), l = p0 || p1; if (!l || !p2) break; beam(sub(l, p2, -.05), sub(l, p2, 1.04), 26, 1, .85, .95, .85); var y2 = y + 400, a1 = on(f1, t1, y2), a2 = on(f2, t2, y2), a0 = on(f0, t0, y2); if (p1 && a2) beam(p1, a2, 20, 1, .82, .92, .85); if (p2 && a1) beam(p2, a1, 20, 1, .82, .92, .85); if (p0 && a1) beam(p0, a1, 20, 1, .8, .9, .8); }
    }
    var g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); g.setAttribute('aNL', new T.BufferAttribute(Int8Array.from(nl, Math.round), 4, true)); g.setAttribute('aUv', new T.Float32BufferAttribute(uv, 2)); g.setAttribute('aCol', new T.BufferAttribute(Uint8ClampedArray.from(col), 4, true)); var idx = body.concat(posts); g.setIndex(idx); g.computeBoundingSphere();
    /* height above the water of every corner: for the wet foot, the mist, and the mirror image */
    var hw = new Float32Array(pos.length / 3); for (i = 0; i < hw.length; i++) hw[i] = pos[i * 3 + 1] - G.at(pos[i * 3], pos[i * 3 + 2]); g.setAttribute('aH', new T.BufferAttribute(hw, 1));
    /* the ramp's own body takes the place of the game's slab and carries the same mark (it is the track); what holds it up is measured by the distance tests like any other thing */
    var made = [g], part = function (list, name) { var p = new T.BufferGeometry(); made.push(p); ['position', 'aNL', 'aUv', 'aCol', 'aH'].forEach(function (k) { p.setAttribute(k, g.getAttribute(k)); }); p.setIndex(list); p.boundingSphere = g.boundingSphere.clone(); var o = new T.Mesh(p, m); o.name = name; W.own(o); o.receiveShadow = false; o.castShadow = false; return o; };
    var m = material(T, W, false, null, true); part(body, 'ramp body').userData.track = 1; part(posts, 'ramp structure'); var mm = material(T, W, true, null, true), im = new T.Mesh(g, mm); im.frustumCulled = false; im.matrixAutoUpdate = false; W.jobs.push(function () { W.mirror.add(im); });
    /* the riding surface and its bright edges, only for the mirror image */
    var rm = new T.BufferGeometry(), rh = new Float32Array(rp.length / 3); for (i = 0; i < rh.length; i++) rh[i] = G.at(rp[i * 3], rp[i * 3 + 2]); rm.setAttribute('position', new T.BufferAttribute(rp, 3)); rm.setAttribute('aW', new T.BufferAttribute(rh, 1)); var tt = new Float32Array(rh.length); for (i = 0; i < rh.length; i++) tt[i] = [0, 1, 1, 0, 1, 0][i % 6]; rm.setAttribute('aT', new T.BufferAttribute(tt, 1));
    var rs = new T.ShaderMaterial({ side: T.DoubleSide, uniforms: { uMoon: W.U.uMoon, uNoise: W.U.uNoise, uTime: W.U.uTime, uCam: W.U.uCam }, vertexShader: 'attribute float aW,aT;varying float vT;varying vec3 vP;void main(){vT=aT;vP=vec3(position.x,2.*aW-position.y,position.z);gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}', fragmentShader: 'varying float vT;varying vec3 vP;uniform vec3 uCam;' + SKY + 'void main(){vec3 q=vP-uCam;float d=length(q),e=step(.97,abs(vT-.5)*2.);vec3 c=mix(vec3(.055,.060,.058),vec3(.95,.52,.20),e);gl_FragColor=vec4(mix(c,mist(q/d),1.-exp(-pow(d/21000.,1.35)*1.2)),1.);}' }), ri = new T.Mesh(rm, rs); ri.frustumCulled = false; ri.matrixAutoUpdate = false; W.jobs.push(function () { W.mirror.add(ri); });
    W.undo.push(function () { made.forEach(function (p) { p.dispose(); }); m.dispose(); mm.dispose(); rm.dispose(); rs.dispose(); }); var hid = []; ctx.scene.traverse(function (o) { if (o.isMesh && o.material === ctx.slabMat && o.visible) { o.visible = false; hid.push(o); } }); W.undo.push(function () { hid.forEach(function (o) { o.visible = true; }); }); W.bents = bents; W.structure = idx.length / 3;
  }

  function plain(T, r, g, b) { var t = new T.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1); t.wrapS = t.wrapT = T.RepeatWrapping; t.needsUpdate = true; return t; }
  function tex(T, W, img, srgb) { var t = new T.Texture(img); t.wrapS = t.wrapT = T.RepeatWrapping; t.colorSpace = srgb ? T.SRGBColorSpace : T.NoColorSpace; t.anisotropy = 4; t.needsUpdate = true; W.tex.push(t); return t; }
  /* all materials in one stack of pictures: colour, and how solid it is */
  function stack(T, W, A) {
    var S = phone() ? 256 : 512, n = A.layers.length, data = new Uint8Array(S * S * 4 * n), cv = document.createElement('canvas'); cv.width = cv.height = S; var g = cv.getContext('2d', { willReadFrequently: true });
    A.layers.forEach(function (l, i) { if (!l[0]) return; g.drawImage(l[0], 0, 0, S, S); data.set(g.getImageData(0, 0, S, S).data, i * S * S * 4); if (l[1]) { g.drawImage(l[1], 0, 0, S, S); var a = g.getImageData(0, 0, S, S).data; for (var k = 0, o = i * S * S * 4; k < a.length; k += 4) data[o + k + 3] = a[k]; } });
    var t = new T.DataArrayTexture(data, S, S, n); t.format = T.RGBAFormat; t.type = T.UnsignedByteType; t.colorSpace = T.SRGBColorSpace; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter; t.wrapS = t.wrapT = T.RepeatWrapping; t.generateMipmaps = true; t.anisotropy = Math.min(8, W.ctx.renderer.capabilities.getMaxAnisotropy()); t.needsUpdate = true; t.onUpdate = function () { t.image.data = null; t.onUpdate = null; }; W.tex.push(t); return t;
  }

  var layers = [];
  function apply(ctx) {
    var T = window.THREE, P = ctx.path, n = P.length, i, mx = 0, mz = 0; for (i = 0; i < n; i++) { mx += P[i].f[0]; mz += P[i].f[2]; } var az = Math.atan2(mx, -mz) + .20, el = .272; /* the moon stands ahead of the rider, a little to the right, 15 degrees up */
    var moon = new T.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)), side = new T.Vector3(Math.cos(az), 0, Math.sin(az)), up = new T.Vector3().crossVectors(side, moon).normalize();
    if (window.BayouAudio) window.BayouAudio.start();
    if (SKATE && window.Loco) file('bayou_skate', 'BayouSkate').then(function (S) { if (S && !W.dead) window.Loco.set('bayou'); }); /* as long as it is not there, riding is silent */
    ctx.setSky([.05, .11, .19], [.26, .40, .46], [.07, .12, .14], 0); ctx.setSun([moon.x, .62, moon.z], { range: 3200, normalBias: 6 });
    ctx.setLights({ hemi: 1.75, hemiSky: '#a3bccb', hemiGround: '#6d6a5e', sun: 2.1, sunColor: '#d3e5ee' }); ctx.setEnv(.35); ctx.recolorRamps(['#ffffff'], 1, 1); ctx.rimColor('#ffb867'); ctx.setRampFx({ macro: .10, wear: 0, detail: .30, clearcoat: .15, clearcoatRoughness: .50, scale: 1 }); ctx.ringMats.forEach(function (m) { m.color.set('#ffd08a'); });
    ctx.fog.near = 4200; ctx.fog.far = 38000;
    ctx.setTone(1.18, 'aces'); ctx.setPost({ bloom: .42, bloomThreshold: .95, saturation: 1.05, contrast: 1.05, vignette: .26, grain: .018, rays: .0, tint: [1, 1, 1], aberration: 0 });
    ctx.islands.visible = false; ctx.clouds.visible = false; ctx.streakColor('#cfe6ee');
    ctx.setHud({ font: "Palatino,'Palatino Linotype','Book Antiqua','Noto Serif',serif", accent: '#f0a64a', accent2: '#5fd3c0', text: '#ffe9c4' });
    var W = { ctx: ctx, undo: [], tex: [], dead: false, alpha: 9, rnd: ctx.rnd, moon: moon, phone: phone(), mirror: null };
    W.U = { uTime: { value: 0 }, uMoon: { value: moon }, uMx: { value: side }, uMy: { value: up }, uCam: { value: new T.Vector3() }, uTex: { value: null }, uNoise: { value: plain(T, 90, 90, 128) }, uRip: { value: plain(T, 128, 128, 128) }, uMoonT: { value: plain(T, 235, 235, 235) }, uRef: { value: null }, uRefOn: { value: 0 }, uPx: { value: new T.Vector2(1, 1) } };
    ['uNoise', 'uRip', 'uMoonT'].forEach(function (k) { W.tex.push(W.U[k].value); }); /* stand-ins until the pictures are here */
    W.own = function (o) { o.userData.noClear = 1; o.userData.tcl = 1; o.userData.noBatch = 1; o.frustumCulled = o.isInstancedMesh ? true : false; return ctx.add(o); };
    W.water = shape(ctx); ctx.bayou = W; W.undo.push(function () { ctx.bayou = null; });
    var fog = ctx.fog.color, fd = new T.Vector3();
    ctx.addAnimated(function (t) { W.U.uTime.value = t % 3600; W.U.uCam.value.copy(ctx.camera.position); /* the ramps fade into the same mist as everything else, whichever way you look */ ctx.camera.getWorldDirection(fd); var l = Math.hypot(fd.x, fd.z) || 1, m = (fd.x * moon.x + fd.z * moon.z) / l / Math.hypot(moon.x, moon.z) * .5 + .5, k = m * m * m, g = Math.pow(m, 16); fog.setRGB(.030 + .120 * k + .075 * g, .066 + .166 * k + .090 * g, .088 + .174 * k + .088 * g); });
    skyDome(ctx, W);
    Promise.all([art(), kit()]).then(function (r) {
      if (W.dead) return; var A = r[0], K = r[1]; if (!A || !K) { mirror(ctx, W, waterMesh(T, W)); return; }
      W.alpha = A.alpha; W.kit = K; W.art = A; W.U.uTex.value = stack(T, W, A); W.U.uNoise.value = tex(T, W, A.noise); W.U.uRip.value = tex(T, W, A.ripple); W.U.uMoonT.value = tex(T, W, A.moon, true); W.mat = material(T, W, false); W.matM = material(T, W, true); W.undo.push(function () { W.mat.dispose(); W.matM.dispose(); });
      tools(T, W); W.jobs = []; try { single(ctx, W); decking(ctx, W); trestles(ctx, W); } catch (e) { console.error('bayou ramps', e); } layers.forEach(function (l) { if (W.dead) return; var only = null; try { only = localStorage.getItem('bayou_only'); } catch (e) { } /* tests can switch layers off */ if (only && only.split(',').indexOf(l[0]) < 0) return; try { l[1](ctx, W); } catch (e) { console.error('bayou ' + l[0], e); } });
      mirror(ctx, W, waterMesh(T, W)); W.jobs.forEach(function (f) { try { f(); } catch (e) { console.error('bayou', e); } }); W.start(); W.ready = true; window.__bayou = W;
    });
    return function () { W.dead = true; if (window.__bayou === W) window.__bayou = null; if (W.phone) { artP = kitP = null; files = {}; } /* a phone needs the memory; next time the files come from the browser's store */ if (window.BayouAudio) window.BayouAudio.stop(); W.undo.forEach(function (f) { try { f(); } catch (e) { console.error('bayou undo', e); } }); W.tex.forEach(function (t) { t.dispose(); }); W.geos && Object.keys(W.geos).forEach(function (k) { W.geos[k].dispose(); }); };
  }

  /* ------------------------------------------------------------------ what the layers build with */
  function tools(T, W) {
    var G = W.water, P = W.ctx.path, geos = W.geos = {};
    W.geo = function (name) { if (geos[name]) return geos[name]; var m = W.kit[name], g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(m.pos, 3)); g.setAttribute('aNL', new T.BufferAttribute(m.nl, 4, true)); g.setAttribute('aUv', new T.BufferAttribute(m.uv, 2)); g.setAttribute('aCol', new T.BufferAttribute(m.col, 4, true)); g.setIndex(new T.BufferAttribute(m.idx, 1)); g.computeBoundingSphere(); g.computeBoundingBox(); return geos[name] = g; };
    /* is there room for this model here? No part of it nearer than 2700 to the riding line, and never above the track */
    W.fits = function (name, x, z, s, y) { var m = W.kit[name], R = m.rmax * s, i, k; if (y == null) y = G.at(x, z); for (i = 0; i < P.length; i++) { var q = P[i].p, d = Math.hypot(q[0] - x, q[2] - z); if (d > R + 2720) continue; if (d - R < 1900) return false; for (k = 0; k < m.reach.length; k++) { var a = Math.max(0, d - m.reach[k] * s), h0 = y + k * 250 * s, h1 = h0 + 250 * s, yy = q[1] + 250, b = yy < h0 ? h0 - yy : yy > h1 ? yy - h1 : 0; if (a * a + b * b < 2720 * 2720) return false; } } return true; };
    /* would something r wide at x, z stand between the rider and the track ahead? */
    W.hides = function (x, z, r) { for (var i = 0; i < P.length - 8; i += 3) { var a = P[i].p, dx = x - a[0], dz = z - a[2]; if (dx * dx + dz * dz > 1.3e8) continue; for (var k = 8; k <= 48; k += 8) { var b = P[Math.min(P.length - 1, i + k)].p, ex = b[0] - a[0], ez = b[2] - a[2], t = (dx * ex + dz * ez) / (ex * ex + ez * ez || 1); if (t < 0 || t > 1) continue; if (Math.hypot(dx - ex * t, dz - ez * t) < r) return true; } } return false; };
    /* put many copies of one model down: list of { x, z, y, ry, s, sy }. o.card: beyond o.far the copy becomes a flat picture. Which copies are in view is worked out before every frame */
    /* from how many places on the way would a tree of this size cover the moon? A tree may pass in front of it, but not stay there */
    W.moonless = function (name, x, z, s) { var m = W.kit[name], top = G.at(x, z) + m.reach.length * 250 * s, r = m.rmax * s * .8, M = W.moon, l = Math.hypot(M.x, M.z), mx = M.x / l, mz = M.z / l, up = M.y / l * .93, c = 0; for (var k = 0; k < P.length; k += 2) { var q = P[k].p, dx = x - q[0], dz = z - q[2], t = dx * mx + dz * mz; if (t < 0 || t > 15000 || Math.abs(dx * mz - dz * mx) > r) continue; if ((top - q[1] - 430) / t > up) c += 2; } return c; };
    W.sights = []; W.sight = function (from, x, z, wide) { from.forEach(function (k, j) { if (from.length > 8 && j % 2) return; var p = P[k].p; if (Math.hypot(p[0] - x, p[2] - z) < 11500) W.sights.push([p[0], p[2], x, z, wide || 1]); }); };
    W.blocks = function (x, z, r) { return W.sights.some(function (l) { var ex = l[2] - l[0], ez = l[3] - l[1], t = ((x - l[0]) * ex + (z - l[1]) * ez) / (ex * ex + ez * ez); return t > 0 && t < .93 && Math.hypot(x - l[0] - ex * t, z - l[1] - ez * t) < r * l[4]; }); };
    /* many small flat pieces that turn towards the camera (glows, mist, fireflies) in one drawing step. at = their middles, more = { name: [numbers per piece, list] } */
    W.quads = function (at, more) { var g = new T.BufferGeometry(), n = at.length, p = new Float32Array(n * 12), q = new Float32Array(n * 8), ix = [], i, k; for (i = 0; i < n; i++) { for (k = 0; k < 4; k++) { p.set(at[i], (i * 4 + k) * 3); q[(i * 4 + k) * 2] = k === 1 || k === 2 ? 1 : -1; q[(i * 4 + k) * 2 + 1] = k > 1 ? 1 : -1; } ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); } g.setAttribute('position', new T.BufferAttribute(p, 3)); g.setAttribute('aQ', new T.BufferAttribute(q, 2)); Object.keys(more || {}).forEach(function (m) { var s = more[m][0], a = new Float32Array(n * 4 * s); more[m][1].forEach(function (v, j) { for (var c = 0; c < 4; c++) a.set([].concat(v), (j * 4 + c) * s); }); g.setAttribute(m, new T.BufferAttribute(a, s)); }); g.setIndex(ix); W.undo.push(function () { g.dispose(); }); return g; };
    W.lights = []; var groups = [], cards = null, cardModels = [], all = false; try { all = localStorage.getItem('skysurf_batch') === '0'; /* the test that measures distances wants to see every copy at once */ } catch (e) { }
    W.put = function (name, list, o) {
      o = o || {}; var m = W.kit[name], q = new T.Quaternion(), e = new T.Euler(), po = new T.Vector3(), sc = new T.Vector3(), m4 = new T.Matrix4(), h = (m.top - m.low) / 2, cy = (m.top + m.low) / 2, items = list.map(function (p) { var y = p.y == null ? G.at(p.x, p.z) : p.y, s = p.s || 1, sy = s * (p.sy || 1); e.set(p.rx || 0, p.ry || 0, p.rz || 0); q.setFromEuler(e); m4.compose(po.set(p.x, y, p.z), q, sc.set(s, sy, s)); return { x: p.x, y: y, z: p.z, ry: p.ry || 0, s: s, sy: p.sy || 1, m: Float32Array.from(m4.elements), cy: cy * sy, r: Math.hypot(m.rmax * s, h * sy), d: 0 }; });
      var g = { name: name, items: items, card: -1, far: (o.far || 8000) * (W.phone ? .62 : 1), max: o.max || 30000, only: !!o.onlyCard, glass: o.mirrored !== false }; if (o.card || o.onlyCard) { g.card = cardModels.indexOf(name); if (g.card < 0) g.card = cardModels.push(name) - 1; }
      m.lights.forEach(function (l) { if (l[4] >= 1) items.forEach(function (t) { po.set(l[0], l[1], l[2]).applyMatrix4(m4.fromArray(t.m)); W.lights.push([po.x, po.y, po.z, t.y, l[3], l[4] * t.s]); }); });
      var mk = function (mat) { var i = new T.InstancedMesh(W.geo(name), mat, items.length); i.count = 0; i.instanceMatrix.setUsage(T.DynamicDrawUsage); W.undo.push(function () { i.dispose(); }); return i; };
      if (!g.only || all) { g.near = W.own(mk(W.mat)); g.near.frustumCulled = false; g.near.name = 'bayou ' + name; if (g.glass && g.card < 0) { g.mir = mk(W.matM); g.mir.frustumCulled = false; W.jobs.push(function () { W.mirror.add(g.mir); }); } } groups.push(g); return g;
    };
    /* photographs every far-tree model from four sides, once */
    function photos() {
      var r = W.ctx.renderer, n = cardModels.length, S = W.phone ? 256 : 512, mk = function () { var t = new T.WebGLRenderTarget(S * 4, S * n, { generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter, magFilter: T.LinearFilter }); t.texture.anisotropy = 2; W.undo.push(function () { t.dispose(); }); return t; }, rt = [mk(), mk()], mats = [material(T, W, false, 0), material(T, W, false, 1)], sc = new T.Scene(), cam = new T.OrthographicCamera(-1, 1, 1, -1, 1, 40000), was = r.getRenderTarget(), cc = new T.Color(), ca = r.getClearAlpha(), ac = r.autoClear, sizes = []; r.getClearColor(cc); r.setClearColor(0, 0); r.autoClear = false;
      cardModels.forEach(function (name) { var m = W.kit[name]; sizes.push(new T.Vector2(Math.max(m.rmax * 2, m.top - m.low) * 1.02, m.low)); });
      rt.forEach(function (t, k) { r.setRenderTarget(t); r.clear(); cardModels.forEach(function (name, j) { var me = new T.Mesh(W.geo(name), mats[k]), z = sizes[j]; sc.add(me); cam.left = -z.x / 2; cam.right = z.x / 2; cam.bottom = z.y; cam.top = z.y + z.x; cam.updateProjectionMatrix(); for (var a = 0; a < 4; a++) { t.viewport.set(a * S, j * S, S, S); t.scissor.set(a * S, j * S, S, S); t.scissorTest = true; r.setRenderTarget(t); cam.position.set(Math.sin(a * PI / 2) * 20000, 0, Math.cos(a * PI / 2) * 20000); cam.lookAt(0, 0, 0); cam.updateMatrixWorld(true); r.render(sc, cam); } sc.remove(me); }); });
      r.setRenderTarget(was); r.setClearColor(cc, ca); r.autoClear = ac; mats.forEach(function (m) { m.dispose(); }); return { a: rt[0].texture, b: rt[1].texture, sizes: sizes };
    }
    /* a soft glow around every lantern, and its long streak in the water */
    function glows() {
      if (!W.lights.length) return;
      var L4 = []; W.lights.forEach(function (l) { L4.push(l.slice(0, 4)); }); [false, true].forEach(function (mir) { var g = W.quads(L4.map(function (l) { return [l[0], mir ? 2 * l[3] - l[1] : l[1], l[2]]; }), { iK: [2, W.lights.map(function (l) { return [l[4], l[5]]; })] });
        var m = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.CustomBlending, blendSrc: T.OneFactor, blendDst: T.OneFactor, blendSrcAlpha: T.ZeroFactor, blendDstAlpha: T.OneFactor, uniforms: { uTime: W.U.uTime, uCam: W.U.uCam }, defines: mir ? { MIRROR: 1 } : {},
          vertexShader: 'attribute vec2 aQ;attribute vec2 iK;uniform float uTime;uniform vec3 uCam;varying vec2 vQ;varying float vI;void main(){vec3 c=position;vec3 to=uCam-c;float d=length(to);to/=d;c+=to*min(60.,d*.2);vec3 x=normalize(vec3(to.z,0.,-to.x)),y=cross(to,x);float fl=.90+.10*sin(uTime*5.1+c.x)*sin(uTime*3.3+c.z);float R=iK.y*(230.+d*.018);vQ=aQ;vI=iK.x*fl*exp(-d/17000.);gl_Position=projectionMatrix*viewMatrix*vec4(c+(x*aQ.x+y*aQ.y)*R,1.);}',
          fragmentShader: 'varying vec2 vQ;varying float vI;void main(){float r=length(vQ);if(r>1.)discard;float e=1.-r;vec3 c=vec3(1.,.50,.16)*(.085*e*e*e+.30*exp(-r*r*60.))+vec3(1.,.80,.46)*2.0*exp(-r*r*480.);\n#ifdef MIRROR\nc=c*1.15+vec3(1.,.52,.18)*1.5*exp(-r*r*90.);\n#endif\ngl_FragColor=vec4(c*vI,0.);}' });
        var o = new T.Mesh(g, m); o.name = 'bayou lantern glow'; o.frustumCulled = false; W.undo.push(function () { m.dispose(); }); if (mir) { o.renderOrder = 5; W.mirror.add(o); } else { W.own(o); o.frustumCulled = false; o.renderOrder = 3; } });
    }
    W.start = function () {
      glows();
      if (cardModels.length) {
        var max = 0; groups.forEach(function (g) { if (g.card >= 0) max += g.items.length; }); var ph = photos(), geo = new T.InstancedBufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute([-.5, 0, 0, .5, 0, 0, .5, 1, 0, -.5, 1, 0], 3)); geo.setIndex([0, 1, 2, 0, 2, 3]);
        var mk = function (mir) { var g = geo.clone(), P4 = new T.InstancedBufferAttribute(new Float32Array(max * 4), 4), S4 = new T.InstancedBufferAttribute(new Float32Array(max * 4), 4); P4.setUsage(T.DynamicDrawUsage); S4.setUsage(T.DynamicDrawUsage); g.setAttribute('iP', P4); g.setAttribute('iS', S4); g.instanceCount = 0; var m = new T.ShaderMaterial({ vertexShader: CVERT, fragmentShader: CFRAG, uniforms: { uA: { value: ph.a }, uB: { value: ph.b }, uSz: { value: ph.sizes }, uNoise: W.U.uNoise, uMoon: W.U.uMoon, uTime: W.U.uTime, uCam: W.U.uCam }, defines: { MODELS: cardModels.length }, side: T.DoubleSide }); if (mir) m.defines.MIRROR = 1; else m.alphaToCoverage = true; var o = new T.Mesh(g, m); o.frustumCulled = false; o.name = 'bayou far trees'; W.undo.push(function () { g.dispose(); m.dispose(); }); return { o: o, g: g, P: P4, S: S4, n: 0 }; };
        cards = [mk(false), mk(true)]; W.own(cards[0].o); cards[0].o.frustumCulled = false; if (all) cards[0].o.visible = false; W.mirror.add(cards[1].o);
      }
      var pl = [], fr = new T.Frustum(), pm = new T.Matrix4(), cam = W.ctx.camera, near = [];
      var seen = function (x, y, z, r) { for (var i = 0; i < 5; i++) { var p = pl[i]; if (p.normal.x * x + p.normal.y * y + p.normal.z * z + p.constant < -r) return false; } return true; };
      var card = function (c, g, t) { var k = c.n++ * 4; c.P.array[k] = t.x; c.P.array[k + 1] = t.y; c.P.array[k + 2] = t.z; c.P.array[k + 3] = t.ry; c.S.array[k] = t.s; c.S.array[k + 1] = t.sy; c.S.array[k + 2] = g.card; c.S.array[k + 3] = 1; };
      W.cull = function () {
        cam.updateMatrixWorld(); pm.multiplyMatrices(cam.projectionMatrix, pm.copy(cam.matrixWorld).invert()); fr.setFromProjectionMatrix(pm); pl = fr.planes; var cx = cam.position.x, cz = cam.position.z; if (cards) cards[0].n = cards[1].n = 0;
        groups.forEach(function (g) {
          near.length = 0; var L = g.items, i, t, mi = 0; for (i = 0; i < L.length; i++) { t = L[i]; if (all) { near.push(t); continue; } var dx = t.x - cx, dz = t.z - cz, d = Math.sqrt(dx * dx + dz * dz); if (d > g.max) continue; t.d = d; if (seen(t.x, t.y + t.cy, t.z, t.r)) { if (!g.only && (g.card < 0 || d < g.far)) near.push(t); else card(cards[0], g, t); }
            if (g.glass && d < 17000 && seen(t.x, t.y - t.cy, t.z, t.r)) { if (g.card >= 0) card(cards[1], g, t); else if (g.mir) { var a = g.mir.instanceMatrix.array, o = mi++ * 16; a.set(t.m, o); a[o + 1] *= -1; a[o + 5] *= -1; a[o + 9] *= -1; } } }
          if (g.near) { near.sort(function (a, b) { return a.d - b.d; }); for (i = 0; i < near.length; i++) g.near.instanceMatrix.array.set(near[i].m, i * 16); g.near.count = near.length; g.near.instanceMatrix.needsUpdate = true; } if (g.mir) { g.mir.count = mi; g.mir.instanceMatrix.needsUpdate = true; }
        }); if (cards) cards.forEach(function (c) { c.g.instanceCount = c.n; c.P.needsUpdate = c.S.needsUpdate = true; });
      };
      W.ctx.addAnimated(W.cull); W.cull();
    };
    W.groups = groups;
  }

  window.Bayou = { layer: function (name, build, order) { layers.push([name, build, order || 5]); layers.sort(function (a, b) { return a[2] - b[2]; }); /* houses and boats choose their place first, trees fill the rest */ }, SKY: SKY, art: art, kit: kit, phone: phone };
  (window.ThemePack = window.ThemePack || []).push({ id: 'bayou', name: 'Moonlit Bayou (Pirates)', apply: apply });
})();
