(function(){ var K=SkyPropKit;
  (window.BayouProps=window.BayouProps||[]).push({ id:'bayou_far_lights', cat:'far', size:900, build:function(T, r){
    var hull=[.2,.13,.09], amber=[1.8,1.0,.35], amberS=[1.1,.6,.22];
    var lit=[], glow=[], i, j;
    var box=K.box(1,1,1);

    /* twelve dark rowboat hulls, each with a warm lantern dot */
    for (i=0;i<12;i++){
      var x=-420+i*70+(r()-.5)*40, z=(r()-.5)*50, bw=22+r()*6;
      lit.push(K.part(box, hull, {pos:[x,2,z], rot:[0,(r()-.5)*.4,0], scale:[bw,4,7], jitter:.05}));
      glow.push(K.part(K.octa(3.2), amber, {pos:[x+(r()-.5)*6,10,z]}));
    }

    /* eight dock posts with lamps on top */
    for (j=0;j<8;j++){
      var px=-400+j*115+(r()-.5)*30, pz=(r()-.5)*40;
      lit.push(K.part(box, hull, {pos:[px,24,pz], scale:[2.5,48,2.5]}));
      glow.push(K.part(K.octa(5), amber, {pos:[px,50,pz]}));
    }

    /* faint reflection band on the water */
    glow.push(K.part(K.plane(900,5), amberS.map(function(c){return c*.3;}), {pos:[0,.5,0], rot:[-Math.PI/2,0,0]}));

    var g=new T.Group();
    var litMesh=K.mesh(lit, r);
    var glowMesh=K.mesh(glow, r, true);
    g.add(litMesh); g.add(glowMesh);
    g.userData.update=function(t){
      glowMesh.scale.setScalar(1+Math.sin(t*3.9)*.03);
    };
    return g;
  } });
})();
