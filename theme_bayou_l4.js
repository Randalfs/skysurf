/* MOONLIT BAYOU, layer 4: low mist that drifts between the trees, and fireflies. Two drawing steps in all. */
(function () {
  'use strict';
  if (!window.Bayou) return;
  window.Bayou.layer('mist', function (ctx, W) {
    var T = window.THREE, G = W.water, rnd = W.rnd, at = [], size = [], i, half = W.phone ? .5 : 1;
    /* banks of mist: wide soft pieces, always turned towards the camera, never nearer than 3200 to the riding line */
    var P = ctx.path, clear = function (x, y, z, r) { for (var k = 0; k < P.length; k += 2) { var q = P[k].p; if (Math.hypot(q[0] - x, q[1] + 250 - y, q[2] - z) < r) return false; } return true; };
    [-1, 1].forEach(function (side) { [[5200, 1500, 17], [8200, 2000, 15], [12500, 3000, 15]].forEach(function (r) { for (i = -30 + rnd() * r[2]; i < G.n + 30; i += r[2] / half * (.6 + rnd() * .8)) { var w = 1500 + rnd() * 1300 + r[0] * .05, D = r[0] + rnd() * r[1], p = G.spot(i, side, D), h = 320 + rnd() * 420, a = rnd(), b = .34 + rnd() * .30, low = G.at(p.x, p.z), ride = P[Math.max(0, Math.min(P.length - 1, Math.round(i)))].p[1];
      if (ride - low > 3400) { /* the track runs high above the water here: banks of mist drift below the rider, so that it looks like a gorge and not like nothing (a negative height marks them) */ for (var c = 0; c < 3; c++) { var W2 = w * (1.3 + rnd() * .8), H2 = 700 + rnd() * 1000, y = ride - 300 - rnd() * 2300; if (!clear(p.x, y + H2 / 2, p.z, 3000 + W2)) continue; at.push([p.x, y, p.z]); size.push([W2, -H2, b * .9, rnd()]); } continue; }
      if (G.track(p.x, p.z).D < 3200 + w) continue; at.push([p.x, low, p.z]); size.push([w, h, b, a]); } }); });
    if (at.length) {
      var m = new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.DoubleSide, uniforms: { uMoon: W.U.uMoon, uNoise: W.U.uNoise, uTime: W.U.uTime, uCam: W.U.uCam },
        vertexShader: 'attribute vec2 aQ;attribute vec4 iS;uniform float uTime;uniform vec3 uCam;varying vec2 vQ;varying vec3 vP;varying vec3 vK;void main(){vec2 to=uCam.xz-position.xz;float d=length(to);to/=max(d,1.);vec3 x=vec3(to.y,0.,-to.x);vQ=vec2(aQ.x,aQ.y*.5+.5);vec3 w=position+x*(aQ.x*iS.x+sin(uTime*.021+iS.w*40.)*420.)+vec3(0.,vQ.y*abs(iS.y)-10.,0.);vP=w;vK=vec3(iS.z*smoothstep(1800.,4200.,d)*smoothstep(24000.,15000.,d),iS.w,step(iS.y,0.));gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',
        fragmentShader: 'varying vec2 vQ;varying vec3 vP;varying vec3 vK;uniform vec3 uCam;' + window.Bayou.SKY + 'void main(){vec2 u=vec2(vQ.x*.16+vK.y*7.+uTime*.0032,vQ.y*.10+vK.y*3.);float n=texture2D(uNoise,u).r*.62+texture2D(uNoise,u*2.7+.3).g*.38,e=1.-vQ.x*vQ.x,h=vQ.y;float a=vK.x*e*e*smoothstep(0.,mix(.10,.60,vK.z),h)*smoothstep(1.,.12,h+(1.-n)*.55)*smoothstep(.22,.66,n);if(a<.004)discard;gl_FragColor=vec4(mist(normalize(vP-uCam))*mix(1.18,1.45,vK.z),a);}' });
      var o = new T.Mesh(W.quads(at, { iS: [4, size] }), m); o.name = 'bayou mist'; W.own(o); o.renderOrder = 2; W.undo.push(function () { m.dispose(); });
    }
    /* fireflies: small sparks that wander near the trees and houses and go out now and then */
    var F = [], K = [], n = Math.round(G.n * .55 * half); for (var t = 0; t < n; t++) { var side = rnd() < .5 ? -1 : 1, pi = rnd() * G.n, dd = 2900 + rnd() * rnd() * 3600, y = 60 + rnd() * rnd() * 640, q = G.spot(pi, side, dd), k = rnd(); if (G.track(q.x, q.z).D < 2850) continue; F.push([q.x, G.at(q.x, q.z) + y, q.z]); K.push(k); }
    if (F.length) {
      var mf = new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, uniforms: { uTime: W.U.uTime, uCam: W.U.uCam },
        vertexShader: 'attribute vec2 aQ;attribute float iS;uniform float uTime;uniform vec3 uCam;varying vec2 vQ;varying float vI;void main(){float s=iS*60.,t=uTime*.35+s;vec3 c=position+vec3(sin(t*1.3+s)*70.+sin(t*.41)*90.,sin(t*1.9+s*3.)*36.,cos(t*1.1+s*2.)*70.+cos(t*.37)*90.);vec3 to=uCam-c;float d=length(to);to/=d;vec3 x=normalize(vec3(to.z,0.,-to.x)),y=cross(to,x);float R=9.+d*.0026;vQ=aQ;vI=smoothstep(.35,.95,sin(uTime*(.7+iS*.6)+s*5.)*.5+.5)*exp(-d/6500.);gl_Position=projectionMatrix*viewMatrix*vec4(c+(x*aQ.x+y*aQ.y)*R,1.);}',
        fragmentShader: 'varying vec2 vQ;varying float vI;void main(){float r=dot(vQ,vQ);if(r>1.)discard;gl_FragColor=vec4(vec3(1.2,1.25,.34)*(exp(-r*14.)*2.4+.16*(1.-r)*(1.-r))*vI,1.);}' });
      var of = new T.Mesh(W.quads(F, { iS: [1, K] }), mf); of.name = 'bayou fireflies'; W.own(of); of.renderOrder = 4; W.undo.push(function () { mf.dispose(); });
    }
  }, 9);
})();
