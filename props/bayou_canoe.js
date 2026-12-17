(function(){ var K=SkyPropKit;
  (window.BayouProps=window.BayouProps||[]).push({ id:'bayou_canoe', cat:'island', size:370, build:function(T, r){
    var wood=[.28,.18,.11], dark=[.2,.13,.09], iron=[.22,.2,.2], amberCore=[1.8,1.0,.35], amberSoft=[1.1,.6,.22];
    var lit=[], glow=[];
    /* long narrow hull: stretched ellipsoid with a dark interior */
    lit.push(K.part(K.sphere(1,8,5), wood, {pos:[0,14,0], scale:[22,14,130], jitter:.06}));
    lit.push(K.part(K.sphere(1,8,4), dark, {pos:[0,21,0], scale:[17,6,118]}));
    /* centre thwart */
    lit.push(K.part(K.box(30,3,6), dark, {pos:[0,24,10]}));
    /* punting pole leaning from the stern, lantern hung from its top arm */
    lit.push(K.part(K.cyl(1.5,1.5,120,4), wood, {pos:[12,60,-100], rot:[0,0,.12]}));
    lit.push(K.part(K.cyl(1,1,40,4), iron, {pos:[12,120,-100], rot:[0,0,Math.PI/2]}));
    lit.push(K.part(K.cyl(.6,.6,14,3), iron, {pos:[-8,113,-100]}));
    /* lantern cap */
    lit.push(K.part(K.box(10,2,10), iron, {pos:[-8,106,-100]}));
    /* lantern glow + soft halo */
    glow.push(K.part(K.box(7,9,7), amberCore, {pos:[-8,99,-100]}));
    glow.push(K.part(K.sphere(14,8,6), amberSoft, {pos:[-8,99,-100]}));

    var hull=new T.Group();
    hull.add(K.mesh(lit, r));
    hull.add(K.mesh(glow, r, true));
    var g=new T.Group();
    g.add(hull);
    g.scale.setScalar(2.85+r()*.3);

    g.userData.update=function(t,dt){
      hull.position.y=Math.sin(t*1.5+.6)*2;
      hull.rotation.z=Math.sin(t*1.1)*.04;
      hull.rotation.x=Math.sin(t*.8)*.025;
    };
    return g;
  } });
})();
