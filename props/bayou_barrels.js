(function(){ var K=SkyPropKit;
  (window.BayouProps=window.BayouProps||[]).push({ id:'bayou_barrels', cat:'island', size:380, build:function(T, r){
    var wood=[.28,.18,.11], iron=[.16,.17,.18], metal=[.12,.14,.15], cream=[.8,.74,.6];
    var R=40+r()*6, H=R*2.1, d=R*1.9;
    var lit=[], halo=[], flameP=[], g=new T.Group();

    /* one rum barrel: tapered wooden body with two iron hoops */
    function barrel(x,y,z){
      var cy=y+H/2;
      lit.push(K.part(K.cyl(R*.9,R,H,8), wood, {pos:[x,cy,z], jitter:.07}));
      [-.36,.36].forEach(function(f){
        lit.push(K.part(K.torus(R*.97,1.8,3,8), iron, {pos:[x,cy+f*H,z], rot:[Math.PI/2,0,0]}));
      });
    }
    /* pyramid stack: 3 base, 2 middle, 1 top */
    barrel(-d,0,0); barrel(0,0,0); barrel(d,0,0);
    barrel(-d*.5,H,R*.3); barrel(d*.5,H,-R*.3);
    barrel(0,2*H,0);

    /* lantern on the top barrel */
    var base=3*H;
    lit.push(K.part(K.cyl(R*.45,R*.35,3,8), metal, {pos:[0,base+1.5,0]}));
    [-1,1].forEach(function(sx){ [-1,1].forEach(function(sz){
      lit.push(K.part(K.box(2.2,24,2.2), metal, {pos:[sx*R*.3,base+14,sz*R*.3]})); }); });
    lit.push(K.part(K.cyl(R*.1,R*.1,8,6), cream, {pos:[0,base+10,0]}));          /* candle */
    lit.push(K.part(K.cone(R*.5,12,8), metal, {pos:[0,base+30,0]}));

    /* glowing flame (flickers) and soft halo, both built at origin and positioned */
    flameP.push(K.part(K.sphere(3.2,6,4), [1.8,1.0,.35], {}));
    halo.push(K.part(K.sphere(R*.45,8,6), [1.1,.6,.22], {}));
    var flame=K.mesh(flameP, r, true), haloM=K.mesh(halo, r, true);
    flame.position.set(0,base+16,0); haloM.position.set(0,base+16,0);

    g.add(K.mesh(lit, r)); g.add(flame); g.add(haloM);
    g.userData.update=function(t){
      flame.scale.setScalar(1+Math.sin(t*11)*.06+Math.sin(t*4.3)*.04);
      haloM.scale.setScalar(1+Math.sin(t*3)*.03);
    };
    return g;
  } });
})();
