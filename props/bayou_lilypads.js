(function(){ var K=SkyPropKit;
  (window.BayouProps=window.BayouProps||[]).push({ id:'bayou_lilypads', cat:'island', size:320, build:function(T, r){
    var g=new T.Group();
    var S=0.9+r()*0.2;
    g.scale.setScalar(S);
    g.rotation.y=r()*Math.PI*2;

    var pad=[.2,.36,.26], padDark=[.14,.26,.2], pale=[.8,.74,.6];
    var lit=[];
    var N=8+Math.floor(r()*4);
    var flowers=[];
    for (var i=0;i<N;i++){
      var a=r()*Math.PI*2, d=Math.sqrt(r())*150;
      var x=Math.cos(a)*d, z=Math.sin(a)*d;
      var R=22+r()*26;
      /* flat pad, slightly tilted and jittered colour */
      lit.push(K.part(K.cyl(R,R*0.98,3,10), r()<.5?pad:padDark, {pos:[x,1.5+r()*1.5,z], rot:[(r()-.5)*0.12,r()*Math.PI*2,(r()-.5)*0.12], jitter:.08}));
      /* a small notch wedge cut suggested by a dark sliver */
      lit.push(K.part(K.box(R*0.5,1,R*0.12), padDark, {pos:[x+Math.cos(a)*R*.5,2.6,z+Math.sin(a)*R*.5], rot:[0,-a,0]}));
      if (r()<.55) flowers.push({x:x, z:z, s:0.9+r()*0.5});
    }

    /* a few pale flowers: three cupped petals around a glowing centre */
    var glow=[];
    var F=Math.min(flowers.length,4);
    for (var f=0;f<F;f++){
      var fl=flowers[f];
      var fy=4+r()*3;
      glow.push(K.part(K.sphere(5*fl.s,6,4), [1.2,1.1,1.0], {pos:[fl.x,fy+3,fl.z], scale:[1,0.6,1], jitter:.05}));
      glow.push(K.part(K.sphere(2.2*fl.s,5,3), [1.8,1.35,.5], {pos:[fl.x,fy+5,fl.z]}));
      lit.push(K.part(K.cyl(.8,.8,6,4), [.36,.5,.38], {pos:[fl.x,fy-1,fl.z]}));
    }
    if (F===0){ glow.push(K.part(K.sphere(4,6,4), [1.2,1.1,1.0], {pos:[0,6,0], scale:[1,.6,1]})); }

    var litMesh=K.mesh(lit, r);
    var glowMesh=K.mesh(glow, r, true);
    glowMesh.userData.update=function(t,dt){ glowMesh.scale.setScalar(1+0.03*Math.sin(t*1.7)); };
    g.add(litMesh);
    g.add(glowMesh);
    return g;
  }});
})();
