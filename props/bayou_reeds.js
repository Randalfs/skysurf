(function(){ var K=SkyPropKit;
  (window.BayouProps=window.BayouProps||[]).push({ id:'bayou_reeds', cat:'island', size:260, build:function(T, r){
    var g=new T.Group();
    var S=0.9+r()*0.25;
    g.scale.setScalar(S);
    g.rotation.y=r()*Math.PI*2;

    var reed=[.3,.44,.26], reedDark=[.2,.3,.2], cattail=[.34,.2,.1], mud=[.22,.17,.11];
    var stems=[], heads=[];
    var N=9+Math.floor(r()*5);
    for (var i=0;i<N;i++){
      var a=r()*Math.PI*2, d=Math.sqrt(r())*40;
      var x=Math.cos(a)*d, z=Math.sin(a)*d;
      var H=150+r()*110;
      var lean=(r()-.5)*0.25;
      /* tapered stem, leaning slightly */
      stems.push(K.part(K.cyl(0.9,1.5,H,5), r()<.6?reed:reedDark, {pos:[x+Math.sin(lean)*H/2,H/2,z], rot:[0,0,-lean], jitter:.08}));
      /* some reeds carry a brown cattail head near the top */
      if (r()<.6){
        var hy=H*0.78;
        heads.push(K.part(K.cyl(3.2,3.2,26+r()*8,6), cattail, {pos:[x+Math.sin(lean)*hy*0.6,hy,z], rot:[0,0,-lean], jitter:.06}));
      }
    }
    /* muddy hummock at the base */
    stems.push(K.part(K.sphere(40,6,3), mud, {pos:[0,-2,0], scale:[1,0.18,1], jitter:.1}));

    var clump=new T.Group();
    clump.add(K.mesh(stems, r));
    if (heads.length) clump.add(K.mesh(heads, r));
    g.add(clump);

    /* the whole clump sways from its base */
    var ph=r()*Math.PI*2, amp=0.035+r()*0.02;
    clump.userData.update=function(t,dt){
      clump.rotation.z=Math.sin(t*0.9+ph)*amp;
      clump.rotation.x=Math.sin(t*0.6+ph*1.3)*amp*0.5;
    };
    g.userData.update=clump.userData.update;
    return g;
  }});
})();
