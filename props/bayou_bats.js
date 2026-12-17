(function(){ var K=SkyPropKit;
  (window.BayouProps=window.BayouProps||[]).push({ id:'bayou_bats', cat:'sky', size:360, build:function(T, r){
    var fur=[.12,.1,.16], N=5, bats=[], g=new T.Group();
    for (var i=0;i<N;i++){
      var sc=.8+r()*.5, ww=40*sc;
      var bat=new T.Group(); bat.rotation.order='YXZ';
      var body=K.mesh([
        K.part(K.sphere(1,6,4), fur, {scale:[3.5*sc,3.5*sc,8*sc]}),          /* torso */
        K.part(K.sphere(1,5,4), fur, {pos:[0,2.5*sc,5*sc], scale:[2.2*sc,2.2*sc,2.2*sc]}), /* head */
        K.part(K.cone(1,4*sc,4), fur, {pos:[-1.2*sc,5*sc,5*sc], scale:[.5*sc,1,.5*sc]}),   /* ears */
        K.part(K.cone(1,4*sc,4), fur, {pos:[1.2*sc,5*sc,5*sc], scale:[.5*sc,1,.5*sc]})
      ], r);
      var wingL=K.mesh([K.part(K.octa(1), fur, {pos:[-ww/2,0,0], scale:[ww/2,.35*sc,5*sc]})], r);
      var wingR=K.mesh([K.part(K.octa(1), fur, {pos:[ww/2,0,0], scale:[ww/2,.35*sc,5*sc]})], r);
      wingL.position.set(-2.5*sc,0,0); wingR.position.set(2.5*sc,0,0);
      bat.add(body); bat.add(wingL); bat.add(wingR);
      bat.userData={wl:wingL, wr:wingR};
      /* orbit parameters */
      var w=(.35+r()*.3)*(i%2?-1:1);
      bats.push({ g:bat, R:180+r()*150, w:w, a0:r()*Math.PI*2, y:40+r()*140, ph:r()*Math.PI*2, fl:9+r()*2 });
      g.add(bat);
    }
    /* circle the centre, bank into the turn, flap the wings */
    g.userData.update=function(t){
      t=t||0;
      for (var i=0;i<N;i++){
        var b=bats[i], a=b.a0+b.w*t;
        b.g.position.set(Math.cos(a)*b.R, b.y+Math.sin(t*1.7+b.ph)*18, Math.sin(a)*b.R);
        b.g.rotation.y = b.w>0 ? -a : Math.PI-a;
        b.g.rotation.x = Math.sin(t*1.7+b.ph)*.08;
        b.g.rotation.z = Math.sin(t*1.1+b.ph)*.12;
        var f=Math.sin(t*b.fl+b.ph)*.6;
        b.g.userData.wl.rotation.z=-f;   /* mirrored so both tips rise together */
        b.g.userData.wr.rotation.z=f;
      }
    };
    return g;
  } });
})();
