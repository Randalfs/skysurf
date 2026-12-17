(function(){ var K=SkyPropKit;
  (window.BayouProps=window.BayouProps||[]).push({ id:'bayou_far_cypress_line', cat:'far', size:520, build:function(T, r){
    var tree=[.07,.12,.15], wood=[.2,.13,.09], moss=[.32,.42,.28];
    var amber=[1.8,1.0,.35], amberS=[1.1,.6,.22];
    var lit=[], glow=[], i, k;
    var box=K.box(1,1,1);

    /* seven tall cypress silhouettes, two stacked cones each, with draped moss */
    for (i=0;i<7;i++){
      var x=-330+i*110+(r()-.5)*24, h=340+r()*140, tw=26+r()*10, cz=(r()-.5)*30;
      lit.push(K.part(K.cone(tw,h*.7,8), tree, {pos:[x,h*.35,cz], jitter:.05}));           /* lower crown */
      lit.push(K.part(K.cone(tw*.7,h*.5,8), tree, {pos:[x,h*.65,cz], jitter:.05}));        /* upper crown */
      for (k=0;k<3;k++){
        var len=60+r()*40;
        lit.push(K.part(box, moss, {pos:[x+(k-1)*tw*.6,h*.45-len/2,cz+tw*.4], scale:[3,len,3], jitter:.06})); /* moss drape */
      }
    }

    /* five hanging lanterns on poles between the trees */
    for (k=0;k<5;k++){
      var xm=-330+(k+.5)*110+(r()-.5)*20, zl=(r()-.5)*40, ly=150+r()*70;
      lit.push(K.part(box, wood, {pos:[xm,110,zl], scale:[2,220,2]}));                    /* pole */
      lit.push(K.part(box, wood, {pos:[xm,ly+18,zl], scale:[40,2,2]}));                   /* cross arm */
      glow.push(K.part(K.octa(6), amber, {pos:[xm,ly,zl]}));                               /* lantern */
      glow.push(K.part(K.octa(3), amberS, {pos:[xm+10,ly-14,zl]}));                        /* small ember lamp */
    }

    var g=new T.Group();
    var litMesh=K.mesh(lit, r);
    var glowMesh=K.mesh(glow, r, true);
    g.add(litMesh); g.add(glowMesh);
    g.userData.update=function(t){
      glowMesh.scale.setScalar(1+Math.sin(t*4.7)*.05);
    };
    return g;
  } });
})();
