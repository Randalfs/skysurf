(function(){ var K=SkyPropKit;
  (window.BayouProps=window.BayouProps||[]).push({ id:'bayou_crates_nets', cat:'island', size:330, build:function(T, r){
    var wood=[.28,.18,.11], dark=[.2,.13,.09], rope=[.55,.42,.25], net=[.42,.4,.3], metal=[.12,.14,.15], cream=[.8,.74,.6];
    var S=3+r()*.3;                       /* overall scale: crate stack is built in local units */
    var lit=[], glow=[], g=new T.Group();

    /* crate with two dark slat bands */
    function crate(x,y,z,w,h,dd){
      lit.push(K.part(K.box(w,h,dd), wood, {pos:[x,y+h/2,z], jitter:.06}));
      [.3,.7].forEach(function(f){ lit.push(K.part(K.box(w+1,3,dd+1), dark, {pos:[x,y+h*f,z]})); });
    }
    crate(-50,0,0,44,36,40);      /* base left */
    crate(10,0,-6,40,34,38);      /* base right */
    crate(-14,36,2,40,30,36);     /* stacked on both */

    /* coiled rope on the ground, three flat rings */
    [0,1,2].forEach(function(i){
      lit.push(K.part(K.torus(10,2.4,3,8), rope, {pos:[40,2.4+i*4,30], rot:[Math.PI/2,0,0], jitter:.05}));
    });

    /* draped fishing net: loose sheet over the top of the stacked crate and hanging down the front */
    var topG=new T.PlaneGeometry(44,40,4,4), topP=topG.attributes.position;
    for (var i=0;i<topP.count;i++){ topP.setZ(i, Math.sin(topP.getX(i)*.11)*1.5 + (r()-.5)*1.2); }
    topG.computeVertexNormals();
    var frontG=new T.PlaneGeometry(44,36,4,4), frontP=frontG.attributes.position;
    for (var j=0;j<frontP.count;j++){
      var yn=(frontP.getY(j)+18)/36;                           /* 0 at bottom, 1 at top */
      frontP.setZ(j, (1-yn)*3 + Math.sin(frontP.getX(j)*.12)*1.5);
    }
    frontG.computeVertexNormals();
    lit.push(K.part(topG, net, {pos:[-50,36.6,0], rot:[-Math.PI/2,0,0], jitter:.05}));
    lit.push(K.part(frontG, net, {pos:[-50,18,21.5], jitter:.05}));

    /* single lantern on top of the stacked crate */
    var base=66;
    lit.push(K.part(K.cyl(4.5,3.5,3,8), metal, {pos:[-14,base+1.5,2]}));
    [-1,1].forEach(function(sx){ [-1,1].forEach(function(sz){
      lit.push(K.part(K.box(2,22,2), metal, {pos:[-14+sx*6,base+14,2+sz*6]})); }); });
    lit.push(K.part(K.cone(9,10,8), metal, {pos:[-14,base+27,2]}));
    glow.push(K.part(K.sphere(4.2,6,4), [1.8,1.0,.35], {}));
    glow.push(K.part(K.sphere(6.5,6,4), [1.1,.6,.22], {}));

    g.add(K.mesh(lit, r));
    var glowM=K.mesh(glow, r, true);
    glowM.position.set(-14,base+13,2); g.add(glowM);
    g.scale.setScalar(S);
    g.userData.update=function(t){ glowM.scale.setScalar(1+Math.sin(t*10)*.05); };
    return g;
  } });
})();
