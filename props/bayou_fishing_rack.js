(function(){ var K=SkyPropKit;
  (window.BayouProps=window.BayouProps||[]).push({ id:'bayou_fishing_rack', cat:'island', size:330, build:function(T, r){
    var wood=[.28,.18,.11], dark=[.2,.13,.09], rope=[.55,.42,.25], fishC=[.35,.4,.42], metal=[.12,.14,.15];
    var S=4.4+r()*.3;                     /* rack is built in local units, scaled up as a whole */
    var lit=[], glow=[], g=new T.Group(), ht=70;

    /* two slanted posts, one per side */
    [-1,1].forEach(function(sx){
      lit.push(K.part(K.box(4,ht,4), dark, {pos:[sx*24,ht/2,0], rot:[0,0,-sx*.22], jitter:.05}));
    });
    /* top crossbar and a lower bar */
    lit.push(K.part(K.box(64,4,4), wood, {pos:[0,ht-4,0], jitter:.05}));
    lit.push(K.part(K.box(54,3,3), wood, {pos:[0,28,0], jitter:.05}));

    /* hanging fish on short ropes, each with a tail */
    var xs=[-20,-7,6,19], sizes=[1,.85,1.1,.9];
    xs.forEach(function(x,i){
      var s=sizes[i]*(0.9+r()*.2), top=ht-6, fy=top-14*s-4;
      lit.push(K.part(K.cyl(.8,.8,14,4), rope, {pos:[x,top-7,0]}));
      lit.push(K.part(K.ico(1,0), fishC, {pos:[x,fy,0], scale:[7*s,3.2*s,2.4*s], rot:[0,0,(r()-.5)*.3], jitter:.06}));
      lit.push(K.part(K.cone(2.6*s,6*s,4), fishC, {pos:[x-7.5*s,fy,0], rot:[0,0,Math.PI/2], jitter:.06}));
    });

    /* hanging glowing lantern from the top bar */
    var lx=0, ly=ht-6-16;
    lit.push(K.part(K.cyl(.8,.8,10,4), rope, {pos:[lx,ht-11,0]}));
    lit.push(K.part(K.cyl(3.5,2.5,2,6), metal, {pos:[lx,ly+9,0]}));
    lit.push(K.part(K.cone(4.5,5,6), metal, {pos:[lx,ly+13,0]}));
    [-1,1].forEach(function(sx){ [-1,1].forEach(function(sz){
      lit.push(K.part(K.box(1.4,14,1.4), metal, {pos:[lx+sx*3.4,ly,sz*3.4]})); }); });
    glow.push(K.part(K.sphere(3.4,6,4), [1.8,1.0,.35], {}));
    glow.push(K.part(K.sphere(5.5,6,4), [1.1,.6,.22], {}));

    g.add(K.mesh(lit, r));
    var glowM=K.mesh(glow, r, true);
    glowM.position.set(lx,ly,0); g.add(glowM);
    g.scale.setScalar(S);
    g.userData.update=function(t){ glowM.scale.setScalar(1+Math.sin(t*9)*.05); };
    return g;
  } });
})();
