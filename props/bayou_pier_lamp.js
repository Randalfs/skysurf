(function(){ var K=SkyPropKit;
  (window.BayouProps=window.BayouProps||[]).push({ id:'bayou_pier_lamp', cat:'island', size:600, build:function(T, r){
    var wood=[.2,.13,.09], dark=[.12,.1,.09], iron=[.07,.12,.15], amber=[1.8,1.0,.35], amberSoft=[1.1,.6,.22], moss=[.32,.42,.28];
    var box=K.box(1,1,1);
    var H=520+r()*30, LY=H+20;
    var lit=[], glow=[];

    /* stone-ish footing and tapered wooden post */
    lit.push(K.part(K.cyl(14,16,24,8), [.2,.22,.22], {pos:[0,12,0], jitter:.08}));
    lit.push(K.part(K.cyl(7,10,H,8), wood, {pos:[0,H/2,0], jitter:.06}));
    /* moss wrap near the base */
    lit.push(K.part(K.cyl(11,11,40,8), moss, {pos:[0,70,0], jitter:.08}));

    /* cross arm just below the lantern with rope tie */
    lit.push(K.part(box, wood, {pos:[0,H-14,0], scale:[70,8,8], jitter:.05}));
    lit.push(K.part(K.cyl(1.2,1.2,46,4), [.55,.42,.25], {pos:[0,H-6,0], rot:[0,0,Math.PI/2]}));

    /* iron cage lantern around pivot (0,LY,0) */
    var cageR=13;
    for (var k=0;k<6;k++){ var a=k*Math.PI/3;
      lit.push(K.part(K.cyl(1.5,1.5,44,4), iron, {pos:[Math.cos(a)*cageR,LY,Math.sin(a)*cageR]})); }
    lit.push(K.part(K.torus(cageR,1.8,4,8), iron, {pos:[0,LY-22,0], rot:[Math.PI/2,0,0]}));
    lit.push(K.part(K.torus(cageR,1.8,4,8), iron, {pos:[0,LY+22,0], rot:[Math.PI/2,0,0]}));
    lit.push(K.part(K.cone(20,14,8), iron, {pos:[0,LY+29,0]}));
    lit.push(K.part(K.sphere(3,6,4), [.7,.8,.95], {pos:[0,LY+38,0]}));
    lit.push(K.part(K.cyl(3,3,6,6), iron, {pos:[0,LY-26,0]}));

    /* glow core + halo, positioned at the lantern centre so update() can pulse them about it */
    var glowParts=[
      K.part(K.sphere(12,8,6), amber, {pos:[0,0,0], jitter:.04}),
      K.part(K.sphere(22,6,4), amberSoft, {pos:[0,0,0]})
    ];
    var glowMesh=K.mesh(glowParts, r, true);
    glowMesh.position.set(0,LY,0);

    var g=new T.Group();
    g.add(K.mesh(lit, r));
    g.add(glowMesh);

    var ph=r()*6.283, ph2=r()*6.283;
    g.userData.update=function(t,dt){
      var s=1 + .05*Math.sin(t*9.0+ph) + .03*Math.sin(t*23.0+ph2) + .02*Math.sin(t*41.0+ph);
      glowMesh.scale.set(s,s,s);
    };
    return g;
  } });
})();
