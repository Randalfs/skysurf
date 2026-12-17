(function(){ var K=SkyPropKit;
  window.BayouProps=window.BayouProps||[];
  window.BayouProps.push({ id:'bayou_skull_pole', cat:'island', size:1000, build:function(T, r){
    var wood=[.28,.18,.11], dark=[.2,.13,.09], bone=[.8,.74,.6], wax=[.95,.9,.75], stone=[.28,.34,.3];
    var flameC=[1.8,1.0,.35], halo=[.55,.3,.12];
    var ragC=[[.3,.22,.3],[.2,.3,.27],[.45,.2,.16],[.3,.22,.3],[.2,.3,.27]];
    var H=640+r()*120, pb=60, top=pb+H, skullY=top+44;
    var lit=[], glow=[], rg=[];
    var box=K.box(1,1,1);

    /* rocky stump at the base */
    lit.push(K.part(K.rock(90,r,.3), stone, {pos:[0,40,0], scale:[1,.45,1], jitter:.08}));
    /* pole */
    lit.push(K.part(K.cyl(16,22,H,6), wood, {pos:[0,pb+H/2,0], jitter:.08}));
    /* lashed cross bones under the skull */
    lit.push(K.part(K.cyl(6,6,80,5), bone, {pos:[0,top-6,0], rot:[0,0,Math.PI/2]}));

    /* skull */
    lit.push(K.part(K.sphere(44,8,6), bone, {pos:[0,skullY,0], scale:[1,1.05,.95], jitter:.05}));
    lit.push(K.part(box, bone, {pos:[0,skullY-36,6], scale:[40,22,36], jitter:.04}));   /* jaw */
    lit.push(K.part(box, dark, {pos:[0,skullY-6,40], scale:[10,14,6]}));                /* nose hole */
    [-1,1].forEach(function(s){
      lit.push(K.part(K.sphere(12,6,4), dark, {pos:[s*17,skullY+4,36], scale:[1,1.1,.5]}));   /* sockets */
      glow.push(K.part(K.sphere(7,6,4), flameC, {pos:[s*17,skullY+4,41], scale:[1,1,.5]}));   /* candle-lit eyes */
    });

    /* candle on top of the skull (wax only; flame is a separate animated mesh) */
    var candleBase=skullY+46;
    lit.push(K.part(K.cyl(8,8,30,6), wax, {pos:[0,candleBase+15,0], jitter:.04}));

    /* flame and warm halo, built at the origin and moved, so they can flicker about their own centre */
    var flame=K.mesh([
      K.part(K.sphere(6,6,4), flameC, {scale:[.8,1.5,.8]}),
      K.part(K.sphere(26,6,4), halo, {pos:[0,-6,0]})
    ], r, true);
    flame.position.set(0,candleBase+36,0);

    /* tied rags, hung at intervals down the pole, each swaying from its knot */
    for(var k=0;k<5;k++){
      var a=k*1.26+r()*.5, y=pb+90+k*((H-150)/4)+r()*20;
      var rag=K.mesh([K.part(box, ragC[k], {pos:[0,-34,0], scale:[14,68,1.5], jitter:.05})], r);
      rag.position.set(Math.cos(a)*24, y, Math.sin(a)*24);
      rag.rotation.y=Math.PI/2-a;
      rg.push(rag);
    }

    var g=new T.Group();
    g.add(K.mesh(lit,r));
    g.add(K.mesh(glow,r,true));
    g.add(flame);
    rg.forEach(function(m){ g.add(m); });
    g.userData.update=function(t){
      flame.scale.setScalar(1+Math.sin(t*9)*.05+Math.sin(t*13.7)*.03);
      rg.forEach(function(m,i){ m.rotation.x=Math.sin(t*2.1+i)*.12; });
    };
    return g;
  } });
})();
