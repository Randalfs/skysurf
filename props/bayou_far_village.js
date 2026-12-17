(function(){ var K=SkyPropKit;
  (window.BayouProps=window.BayouProps||[]).push({ id:'bayou_far_village', cat:'far', size:700, build:function(T, r){
    var wood=[.28,.18,.11], dark=[.2,.13,.09], moss=[.32,.42,.28], murky=[.12,.22,.18];
    var amber=[1.8,1.0,.35], amberS=[1.1,.6,.22];
    var lit=[], glow=[], i, j, k;
    var box=K.box(1,1,1);

    /* spit of land: moss top over a murky underside, sitting in the water at y=0 */
    lit.push(K.part(K.cyl(300,300,28,12), moss, {pos:[0,-14,0], scale:[1,1,.45], jitter:.08}));
    lit.push(K.part(K.cone(300,70,10), murky, {pos:[0,-63,0], rot:[Math.PI,0,0], scale:[1,1,.45], jitter:.1}));

    /* eight ramshackle stilt shacks */
    for (i=0;i<8;i++){
      var x=-300+i*86+(r()-.5)*30, z=(r()-.5)*70;
      var w=52+r()*16, d=42+r()*10, h=36+r()*16, fl=46+r()*8;  /* width, depth, wall height, floor height */
      lit.push(K.part(box, wood, {pos:[x,fl+h/2,z], scale:[w,h,d], jitter:.06}));           /* walls */
      lit.push(K.part(box, dark, {pos:[x,fl,z], scale:[w+10,4,d+10]}));                     /* deck */
      lit.push(K.part(K.cone(w*.68,28,4), dark, {pos:[x,fl+h+14,z], rot:[0,Math.PI/4,0], scale:[1,1,d/w]})); /* roof */
      [-1,1].forEach(function(sx){ [-1,1].forEach(function(sz){
        lit.push(K.part(box, dark, {pos:[x+sx*w*.4,(fl-10)/2,z+sz*d*.4], scale:[4,fl+10,4]})); /* stilts */
      }); });
      glow.push(K.part(box, amber, {pos:[x,fl+h*.55,z+d/2+.6], scale:[w*.2,h*.3,1.2]}));        /* front window */
      glow.push(K.part(box, amberS, {pos:[x+w/2+.6,fl+h*.5,z], scale:[1.2,h*.25,d*.2]}));       /* side window */
      glow.push(K.part(K.octa(4), amber, {pos:[x-w/2-6,fl+h-4,z+d*.5]}));                       /* hanging lantern */
    }

    /* rickety walkway tying the shacks together */
    lit.push(K.part(box, wood, {pos:[0,54,20], scale:[640,3,6], jitter:.05}));

    /* scattered ground lights on the spit */
    for (j=0;j<6;j++){
      glow.push(K.part(K.octa(3), amberS, {pos:[(r()-.5)*560,6,(r()-.5)*60]}));
    }

    var g=new T.Group();
    var litMesh=K.mesh(lit, r);
    var glowMesh=K.mesh(glow, r, true);
    g.add(litMesh); g.add(glowMesh);
    g.userData.update=function(t){
      glowMesh.scale.setScalar(1+Math.sin(t*5.3)*.04+Math.sin(t*2.1)*.02);
    };
    return g;
  } });
})();
