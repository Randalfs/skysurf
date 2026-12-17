(function(){ var K=SkyPropKit;
  (window.BayouProps=window.BayouProps||[]).push({ id:'bayou_rowboat_lantern', cat:'island', size:430, build:function(T, r){
    var wood=[.28,.18,.11], dark=[.2,.13,.09], rope=[.55,.42,.25], bone=[.8,.74,.6], cloak=[.07,.12,.15], iron=[.22,.2,.2];
    var amberCore=[1.8,1.0,.35], amberSoft=[1.1,.6,.22];
    var lit=[];
    /* hull */
    lit.push(K.part(K.box(56,24,190), wood, {pos:[0,12,0], jitter:.06}));
    lit.push(K.part(K.box(40,18,40), wood, {pos:[0,11,112], rot:[0,Math.PI/4,0], jitter:.06}));
    lit.push(K.part(K.box(40,18,40), wood, {pos:[0,11,-112], rot:[0,Math.PI/4,0], jitter:.06}));
    lit.push(K.part(K.box(48,3,180), dark, {pos:[0,24,0]}));
    [-62,0,62].forEach(function(z){ lit.push(K.part(K.box(54,4,10), dark, {pos:[0,27,z], jitter:.05})); });
    /* oars across the gunwales */
    [-1,1].forEach(function(s){
      lit.push(K.part(K.cyl(1.3,1.3,104,4), bone, {pos:[s*56,34,-6], rot:[0,0,Math.PI/2+s*.08]}));
      lit.push(K.part(K.box(5,16,12), dark, {pos:[s*104,40,-6], rot:[0,0,s*.08]}));
    });
    /* rope coil amidships */
    lit.push(K.part(K.torus(11,3,6,12), rope, {pos:[-22,31,-72], rot:[Math.PI/2,0,0], jitter:.08}));
    lit.push(K.part(K.torus(11,3,6,12), rope, {pos:[-22,36,-72], rot:[Math.PI/2,0,0], jitter:.08}));

    /* cloaked figure seated mid-boat, hood up */
    lit.push(K.part(K.cone(15,44,7), cloak, {pos:[0,50,-20], scale:[1,1,.8], jitter:.05}));
    lit.push(K.part(K.box(18,8,16), cloak, {pos:[0,32,-20]}));

    /* lantern pole at the bow */
    lit.push(K.part(K.cyl(1.6,1.6,92,4), iron, {pos:[0,72,88]}));
    lit.push(K.part(K.cyl(1,1,16,4), iron, {pos:[0,28+38,88], rot:[Math.PI/2,0,0]}));
    /* lantern cap on top of the pole */
    lit.push(K.part(K.box(10,2,10), iron, {pos:[0,132,88]}));
    lit.push(K.part(K.cone(9,8,4), iron, {pos:[0,137,88]}));
    /* lantern core and soft halo, in their own group so the flicker scales in place */
    var lanternGlow=[
      K.part(K.box(7,10,7), amberCore, {pos:[0,0,0]}),
      K.part(K.sphere(15,8,6), amberSoft, {pos:[0,0,0]})
    ];
    var lanternMesh=K.mesh(lanternGlow, r, true);
    lanternMesh.position.set(0,124,88);

    var hull=new T.Group();
    hull.add(K.mesh(lit, r));
    hull.add(lanternMesh);
    var g=new T.Group();
    g.add(hull);
    g.scale.setScalar(2.85+r()*.3);

    g.userData.update=function(t,dt){
      hull.position.y=Math.sin(t*1.3)*2.2;
      hull.rotation.z=Math.sin(t*.9)*.035;
      hull.rotation.x=Math.sin(t*.7+1)*.02;
      var f=1+Math.sin(t*9.0)*.03+Math.sin(t*23.0)*.015;
      lanternMesh.scale.set(f,f,f);
    };
    return g;
  } });
})();
