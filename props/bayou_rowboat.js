(function(){ var K=SkyPropKit;
  (window.BayouProps=window.BayouProps||[]).push({ id:'bayou_rowboat', cat:'island', size:150, build:function(T, r){
    var wood=[.28,.18,.11], dark=[.2,.13,.09], rope=[.55,.42,.25], bone=[.8,.74,.6];
    var lit=[];
    /* hull: long box with a tapered bow block */
    lit.push(K.part(K.box(56,24,190), wood, {pos:[0,12,0], jitter:.06}));
    lit.push(K.part(K.box(40,18,40), wood, {pos:[0,11,112], rot:[0,Math.PI/4,0], jitter:.06}));
    lit.push(K.part(K.box(40,18,40), wood, {pos:[0,11,-112], rot:[0,Math.PI/4,0], jitter:.06}));
    /* dark interior floor and seat thwarts */
    lit.push(K.part(K.box(48,3,180), dark, {pos:[0,24,0]}));
    [-62,0,62].forEach(function(z){ lit.push(K.part(K.box(54,4,10), dark, {pos:[0,27,z], jitter:.05})); });
    /* oars resting over the gunwales, blades pointing out */
    [-1,1].forEach(function(s){
      lit.push(K.part(K.cyl(1.3,1.3,104,4), bone, {pos:[s*56,34,-6], rot:[0,0,Math.PI/2+s*.08]}));
      lit.push(K.part(K.box(5,16,12), dark, {pos:[s*104,40,-6], rot:[0,0,s*.08]}));
    });
    /* rope coil on the forward deck: stacked torus rings */
    lit.push(K.part(K.torus(11,3,6,12), rope, {pos:[-22,31,72], rot:[Math.PI/2,0,0], jitter:.08}));
    lit.push(K.part(K.torus(11,3,6,12), rope, {pos:[-22,36,72], rot:[Math.PI/2,0,0], jitter:.08}));
    lit.push(K.part(K.torus(11,3,6,12), rope, {pos:[-22,41,72], rot:[Math.PI/2,0,0], jitter:.08}));
    /* small mooring post at the bow */
    lit.push(K.part(K.cyl(2,2,22,5), dark, {pos:[0,36,128]}));

    var hull=new T.Group();
    hull.add(K.mesh(lit, r));
    var g=new T.Group();
    g.add(hull);
    g.scale.setScalar(2.85+r()*.3);

    g.userData.update=function(t,dt){
      hull.position.y=Math.sin(t*1.3)*2.2;
      hull.rotation.z=Math.sin(t*.9)*.035;
      hull.rotation.x=Math.sin(t*.7+1)*.02;
    };
    return g;
  } });
})();
