(function(){ var K=SkyPropKit;
  (window.BayouProps=window.BayouProps||[]).push({ id:'bayou_gator', cat:'island', size:300, build:function(T, r){
    var P=K.PAL, g=new T.Group();
    var S=0.9+r()*0.2;
    g.scale.setScalar(S);
    g.rotation.y=(r()-.5)*0.5;

    var dark=[.12,.22,.18], moss=[.32,.42,.28], murky=[.2,.3,.22];
    var lit=[], glow=[];

    /* long body, back ridge just above the waterline (y=0) */
    lit.push(K.part(K.box(30,14,84), dark, {pos:[0,7,-34], jitter:.06}));
    /* wider belly-to-skull block, tapering into the head */
    lit.push(K.part(K.box(26,12,30), moss, {pos:[0,6,22], jitter:.06}));
    /* snout: tapered cylinder pointing +Z */
    lit.push(K.part(K.cyl(4,10,58,7), murky, {pos:[0,4,64], rot:[Math.PI/2,0,0], jitter:.06}));
    /* upper jaw teeth hint */
    lit.push(K.part(K.box(6,3,3), P.cream, {pos:[-5,-1,90], jitter:.03}));
    lit.push(K.part(K.box(6,3,3), P.cream, {pos:[5,-1,90], jitter:.03}));

    /* tail tapering toward -Z */
    lit.push(K.part(K.cyl(10,2,74,6), dark, {pos:[0,5,-118], rot:[Math.PI/2,0,0], jitter:.06}));

    /* bony back ridge: row of small spikes */
    for (var i=0;i<8;i++){
      var z=-62+i*12;
      lit.push(K.part(K.cone(3.2,6,4), dark, {pos:[0,17,z+r()*2], jitter:.08}));
    }

    /* little legs / feet tucked under the body, half submerged */
    lit.push(K.part(K.box(16,4,6), murky, {pos:[-18,1,-6], rot:[0,.4,0]}));
    lit.push(K.part(K.box(16,4,6), murky, {pos:[18,1,-6], rot:[0,-.4,0]}));

    /* amber eyes on top of the head, glowing */
    glow.push(K.part(K.sphere(3,6,4), [1.8,1.0,.35], {pos:[-8,17,40]}));
    glow.push(K.part(K.sphere(3,6,4), [1.8,1.0,.35], {pos:[8,17,40]}));
    glow.push(K.part(K.sphere(5,6,4), [1.1,.6,.22], {pos:[-8,17,40], scale:[1,.55,1]}));
    glow.push(K.part(K.sphere(5,6,4), [1.1,.6,.22], {pos:[8,17,40], scale:[1,.55,1]}));

    var body=new T.Group();
    body.add(K.mesh(lit, r));
    body.add(K.mesh(glow, r, true));
    g.add(body);

    /* slow bob on the water and a gentle head sway */
    body.userData.update=function(t,dt){
      body.position.y = Math.sin(t*0.9)*2.5;
      body.rotation.z = Math.sin(t*0.6)*0.02;
    };
    return g;
  }});
})();
