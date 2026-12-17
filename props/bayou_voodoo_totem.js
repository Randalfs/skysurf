(function(){ var K=SkyPropKit;
  window.BayouProps=window.BayouProps||[];
  window.BayouProps.push({ id:'bayou_voodoo_totem', cat:'island', size:900, build:function(T, r){
    var wood=[.28,.18,.11], dark=[.2,.13,.09], murky=[.16,.24,.2], moss=[.32,.42,.28], bone=[.8,.74,.6], rope=[.55,.42,.25], plume=[.62,.58,.46], plumeTip=[.4,.22,.16];
    var eyeG=[.45,1.5,.6];
    var H=520+r()*90, pb=80, top=pb+H;   /* pole height, pole base y, head base y */
    var lit=[], glow=[];
    var box=K.box(1,1,1);

    /* mossy plinth */
    lit.push(K.part(K.rock(110,r,.25), moss, {pos:[0,46,0], scale:[1,.42,1], jitter:.08}));
    /* tapering pole */
    lit.push(K.part(K.cyl(36,48,H,8), wood, {pos:[0,pb+H/2,0], jitter:.08}));
    /* rope rings lashing the pole */
    [.3,.5].forEach(function(f){ lit.push(K.part(K.torus(44,5,4,8), rope, {pos:[0,pb+H*f,0], rot:[Math.PI/2,0,0]})); });

    /* carved head */
    lit.push(K.part(box, wood, {pos:[0,top+55,0], scale:[118,110,96], jitter:.06}));
    lit.push(K.part(box, dark, {pos:[0,top+90,30], scale:[132,20,40]}));          /* heavy brow */
    lit.push(K.part(box, wood, {pos:[0,top+52,58], scale:[18,40,22], jitter:.05})); /* nose */
    lit.push(K.part(box, dark, {pos:[0,top+22,52], scale:[64,14,8]}));            /* carved mouth */
    [-1,1].forEach(function(s){
      lit.push(K.part(box, dark, {pos:[s*66,top+50,0], scale:[14,60,30]}));                    /* ear/horn blocks */
      lit.push(K.part(K.sphere(14,6,4), dark, {pos:[s*28,top+62,46], scale:[1,.8,.5]}));       /* eye sockets */
      glow.push(K.part(K.sphere(8,6,4), eyeG, {pos:[s*28,top+62,56], scale:[1,.7,.5]}));       /* green glowing eyes */
    });

    /* bone crossbar with knuckle ends */
    lit.push(K.part(K.cyl(7,7,210,6), bone, {pos:[0,top-40,0], rot:[0,0,Math.PI/2], jitter:.04}));
    [-1,1].forEach(function(s){ lit.push(K.part(K.sphere(13,6,4), bone, {pos:[s*105,top-40,0]})); });
    /* crossed bones lashed across the chest */
    lit.push(K.part(K.cyl(6,6,170,5), bone, {pos:[0,pb+H*.45,44], rot:[0,0,.7]}));
    lit.push(K.part(K.cyl(6,6,170,5), bone, {pos:[0,pb+H*.45,44], rot:[0,0,-.7]}));

    /* feathers: a fan on top of the head, plus two hanging from the crossbar.
       Built relative to a pivot at the head so they can sway without swinging the whole prop. */
    var fe=[];
    [-1.1,-.55,0,.55,1.1].forEach(function(a,i){
      fe.push(K.part(K.cone(7,130,4), i%2 ? plume : plumeTip, {pos:[0,100,-24], rot:[0,0,a], jitter:.05}));
    });
    [-1,1].forEach(function(s){
      fe.push(K.part(K.cone(8,110,4), plume, {pos:[s*95,-110,10], rot:[Math.PI,0,s*.1], jitter:.05}));
    });
    var feathers=K.mesh(fe,r);
    feathers.position.set(0,top,0);

    var g=new T.Group();
    g.add(K.mesh(lit,r));
    g.add(K.mesh(glow,r,true));
    g.add(feathers);
    g.userData.update=function(t){
      feathers.rotation.z=Math.sin(t*1.1)*.035;
      feathers.rotation.x=Math.sin(t*.7)*.02;
    };
    return g;
  } });
})();
