(function(){ var K=SkyPropKit;
  SkyProps.push({ id:'airship', cat:'sky', size:500, build:function(T, r){
    var PAL=K.PAL;
    var R=100+r()*8, L=230;                 /* envelope radius / half-length */
    var rose=[.98,.56,.66], gold=PAL.gold, cream=PAL.cream, wood=[.74,.52,.4], finC=[.86,.42,.54], ropeC=[.95,.88,.75], metalC=[.5,.42,.6];
    function rAt(z){ return R*Math.sqrt(Math.max(0,1-(z*z)/(L*L))); }
    var box=K.box(1,1,1), lit=[], glow=[];

    /* envelope: rose ellipsoid, poles along Z (sphere Y -> rotated to Z) */
    lit.push(K.part(K.sphere(1,12,8), rose, {rot:[Math.PI/2,0,0], scale:[R,L,R], jitter:.05}));

    /* gold longitudinal stripes: short boxes hugging the envelope profile */
    var angs=[0,Math.PI/2,Math.PI,3*Math.PI/2], zs=[-135,-45,45,135];
    angs.forEach(function(a){ zs.forEach(function(z){ var d=rAt(z)*.97;
      lit.push(K.part(box, gold, {pos:[Math.cos(a)*d, Math.sin(a)*d, z], scale:[7,7,80], jitter:.04})); }); });

    /* wooden gondola underneath */
    lit.push(K.part(box, wood, {pos:[0,-128,0], scale:[52,36,130], jitter:.05}));

    /* engine nacelles on the gondola sides */
    [-34,34].forEach(function(x){ lit.push(K.part(K.cyl(9,9,60,8), metalC, {pos:[x,-120,40], rot:[Math.PI/2,0,0]})); });

    /* propellers: hub at origin, spun via update() */
    function prop(){ return K.mesh([
      K.part(box, cream, {scale:[34,4,2]}),
      K.part(box, cream, {scale:[4,34,2]}),
      K.part(K.sphere(3,6,4), gold, {})
    ], r); }
    var propL=prop(), propR=prop();
    propL.position.set(-34,-120,74); propR.position.set(34,-120,74);

    /* rope rigging: gondola top corners to envelope belly */
    [-1,1].forEach(function(sx){ [-50,-18,18,50].forEach(function(z){
      var ax=sx*20, ay=-110, bx=sx*50, by=-Math.sqrt(Math.max(1, rAt(z)*rAt(z)-2500));
      var dx=bx-ax, dy=by-ay, len=Math.sqrt(dx*dx+dy*dy);
      lit.push(K.part(K.cyl(1,1,len,4), ropeC, {pos:[(ax+bx)/2, (ay+by)/2, z], rot:[0,0,Math.atan2(-dx,dy)]}));
    }); });

    /* tail fins (cross layout) */
    [[0,40,-200,3,60,66],[0,-40,-200,3,60,66],[40,0,-200,60,3,66],[-40,0,-200,60,3,66]].forEach(function(f){
      lit.push(K.part(box, finC, {pos:[f[0],f[1],f[2]], scale:[f[3],f[4],f[5]], jitter:.03})); });

    /* glowing windows: gondola sides plus a front band */
    [-1,1].forEach(function(sx){ [-48,-24,0,24,48].forEach(function(z){
      glow.push(K.part(box, [2,1.55,.9], {pos:[sx*26.6,-126,z], scale:[1.4,9,12]})); }); });
    glow.push(K.part(box, [2,1.6,.95], {pos:[0,-124,66.2], scale:[38,10,1.4]}));

    /* flag pole on top of the top fin */
    lit.push(K.part(K.cyl(1.2,1.2,42,4), gold, {pos:[0,93,-200]}));

    /* trailing flag: pivot at pole top, extends backwards along -Z */
    var flag=K.mesh([K.part(box, [1,.75,.8], {pos:[0,0,-23], scale:[2,18,46]})], r);
    flag.position.set(0,106,-200);

    var g=new T.Group();
    g.add(K.mesh(lit, r));
    g.add(K.mesh(glow, r, true));
    g.add(propL); g.add(propR); g.add(flag);
    g.scale.setScalar(.97+r()*.06);

    g.userData.update=function(t,dt){
      var s=(dt||.016)*14;
      propL.rotation.z+=s; propR.rotation.z-=s;
      flag.rotation.x=Math.sin(t*4)*.14;
      flag.rotation.y=Math.sin(t*2.3)*.08;
    };
    return g;
  } });
})();
