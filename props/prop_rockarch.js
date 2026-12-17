/* Prop: colossal floating natural rock arch (Delicate Arch style) with strata, grass crown and a sun glow gap. */
(function(){ var K=SkyPropKit;
SkyProps.push({ id:'rockarch', cat:'far', size:3500, build:function(T, r){
  var P=K.PAL, R=1500, L=1500, H=600, TUBE=320;
  var lit=[], glow=[], g=new T.Group();
  function jc(c,a){ var j=1+(r()-.5)*a; return [c[0]*j,c[1]*j,c[2]*j]; }
  var STRATA=[P.peach, [.92,.52,.56], P.stone];

  /* main arch: upper half of a torus lying in the XY plane, legs at (+-R, L) */
  lit.push(K.part(new T.TorusGeometry(R, TUBE, 6, 24, Math.PI), jc(P.peach,.08), {pos:[0,L,0], jitter:.06}));
  /* laminated strata rims: slightly fatter arc bands peeking out in front and behind */
  lit.push(K.part(new T.TorusGeometry(R, TUBE*1.06, 4, 16, Math.PI), jc(P.rose,.08), {pos:[0,L,160], jitter:.08}));
  lit.push(K.part(new T.TorusGeometry(R, TUBE*1.06, 4, 16, Math.PI), jc(P.stone,.08), {pos:[0,L,-160], jitter:.08}));

  /* two tapering pillars (legs), each banded in horizontal strata */
  var span=L-H, seg=span/3;
  [-1,1].forEach(function(s){
    for (var k=0;k<3;k++){
      var t0=k/3, t1=(k+1)/3, rb=260+(380-260)*t0, rt=260+(380-260)*t1;
      var yc=H+seg*k+seg/2;
      lit.push(K.part(K.cyl(rt, rb, seg+12, 8), jc(STRATA[(k+(s>0?1:0))%3], .10), {pos:[s*R, yc, 0], rot:[0, (r()-.5)*.25, 0], jitter:.1}));
    }
    /* rocky underside tapering to a point at y=0 (apex down) */
    lit.push(K.part(K.cone(300, H, 8), jc(P.stone,.12), {pos:[s*R, H/2, 0], rot:[Math.PI,0,0], jitter:.12}));
  });

  /* tiny grass crown along the top of the arch */
  var n=5;
  for (var i=0;i<n;i++){
    var a=Math.PI*(.3+.4*(i/(n-1))) + (r()-.5)*.08;
    var h=200+r()*120, rad=110+r()*70;
    var px=Math.cos(a)*R, py=L+Math.sin(a)*R+TUBE*.85;
    lit.push(K.part(K.cone(rad, h, 6), jc(P.grass,.12), {pos:[px, py+h*.35, 0], rot:[0,0,a-Math.PI/2], jitter:.1}));
  }
  lit.push(K.part(K.ico(170, 0), jc(P.grass,.1), {pos:[0, L+R+TUBE*.7, 0], scale:[1,.7,1], jitter:.08}));

  /* sun framed by the arch opening: soft halo plus bright core, placed behind the arch */
  glow.push(K.part(K.sphere(1000, 10, 6), [1.2,.8,.6], {pos:[0,L,-420], jitter:.03}));
  glow.push(K.part(K.sphere(780, 10, 6), [1.9,1.5,.9], {pos:[0,L+60,-300], jitter:.03}));

  g.add(K.mesh(lit, r));
  g.add(K.mesh(glow, r, true));
  return g;
} });
})();
