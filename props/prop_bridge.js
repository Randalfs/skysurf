(function(){ var K=SkyPropKit;
  SkyProps.push({ id:'bridge', cat:'island', size:600, build:function(T, r){
    var H=300*(0.93+0.14*r());     /* arch radius (centre line) */
    var R=150*(0.94+0.12*r());     /* islet radius */
    var depth=230*(0.9+0.2*r());   /* islet underside depth */
    var TUBE=16;                   /* deck tube radius */
    var stone=[.86,.78,.78], cream=[1,.95,.86], dark=[.3,.22,.36], gold=[1.35,1.05,.55], rose=[1,.56,.64];
    var lit=[], glow=[];

    /* arch walkway: half torus spanning x, widened along z */
    lit.push(K.part(new T.TorusGeometry(H, TUBE, 6, 20, Math.PI), stone, { scale:[1,1,3], jitter:.05 }));

    /* railings on both sides: arc rail + radial posts */
    [-40, 40].forEach(function(z){
      lit.push(K.part(new T.TorusGeometry(H+50, 4, 4, 12, Math.PI), cream, { pos:[0,0,z] }));
      for (var i=1; i<=5; i++) {
        var a=Math.PI*i/6, rp=H+33;
        lit.push(K.part(K.box(6,34,6), cream, { pos:[Math.cos(a)*rp, Math.sin(a)*rp, z], rot:[0,0,a-Math.PI/2] }));
      }
    });

    /* two islets, arch feet sit on their tops (y=0) */
    [-1, 1].forEach(function(sx){
      var cx=sx*(H+0.35*R);
      K.islandBase(R, depth, r, K.PAL.grass, K.PAL.stone).forEach(function(p){ p.pos[0]+=cx; lit.push(p); });
      for (var t=0; t<2; t++) {
        var s=0.8+0.5*r(), ch=60*s;
        var x=cx+sx*R*(0.2+0.4*r()), z=(t?1:-1)*R*(0.2+0.4*r());
        lit.push(K.part(K.cone(14*s, ch, 6), rose, { pos:[x, ch/2, z], jitter:.06 }));
      }
    });

    /* hanging gold lanterns under the arch */
    [0.22, 0.36, 0.5, 0.64, 0.78].forEach(function(f){
      var a=Math.PI*f, ax=Math.cos(a)*(H-TUBE), ay=Math.sin(a)*(H-TUBE), cy=ay-54;
      lit.push(K.part(K.box(3,40,3), dark, { pos:[ax, ay-20, 0] }));
      glow.push(K.part(K.ico(14,0), gold, { pos:[ax, cy, 0], scale:[1,1.25,1] }));
      lit.push(K.part(K.cone(10,8,6), dark, { pos:[ax, cy+18, 0] }));
    });

    var root=new T.Group();
    root.add(K.mesh(lit, r));
    root.add(K.mesh(glow, r, true));
    root.position.y=R*0.12+depth;  /* lowest island tip sits at y=0 */
    root.rotation.y=(r()-0.5)*0.3;
    return root;
  } });
})();
