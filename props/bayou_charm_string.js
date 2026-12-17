(function(){ var K=SkyPropKit;
  window.BayouProps=window.BayouProps||[];
  window.BayouProps.push({ id:'bayou_charm_string', cat:'sky', size:520, build:function(T, r){
    var rope=[.55,.42,.25], bone=[.8,.74,.6], plume=[.62,.58,.46], glass=[.22,.36,.3], cork=[.5,.36,.22];
    var lit=[], glow=[];
    var L=230+r()*50, N=8, sag=50+r()*20;      /* half-span, sag depth */
    function yAt(x){ return 30 - sag*(1-(x*x)/(L*L)); }

    /* sagging rope made of short segments */
    for(var i=0;i<N;i++){
      var x0=-L+2*L*i/N, x1=-L+2*L*(i+1)/N, y0=yAt(x0), y1=yAt(x1);
      var dx=x1-x0, dy=y1-y0, len=Math.sqrt(dx*dx+dy*dy);
      lit.push(K.part(K.cyl(2.5,2.5,len+2,4), rope, {pos:[(x0+x1)/2,(y0+y1)/2,0], rot:[0,0,Math.atan2(-dx,dy)]}));
    }

    /* hanging bottles, bones with feathers, and faint glowing charms */
    for(var k=0;k<5;k++){
      var x=L*(-.75+k*.375)+(r()-.5)*20, y=yAt(x), kind=k%3;
      lit.push(K.part(K.cyl(1.2,1.2,22,3), rope, {pos:[x,y-11,0]}));   /* cord */
      if(kind!==1){
        var by=y-46;
        lit.push(K.part(K.cyl(7,9,40,6), glass, {pos:[x,by,0], jitter:.1}));           /* bottle body */
        lit.push(K.part(K.cyl(3,3,16,5), glass, {pos:[x,by+28,0]}));                    /* neck */
        lit.push(K.part(K.box(1,1,1), cork, {pos:[x,by+38,0], scale:[7,5,7]}));         /* cork */
      } else {
        lit.push(K.part(K.cyl(3,3,44,4), bone, {pos:[x,y-44,0], rot:[0,0,(r()-.5)*.6]}));  /* bone */
        lit.push(K.part(K.cone(4,50,3), plume, {pos:[x+4,y-72,0], rot:[Math.PI,0,.15], jitter:.05})); /* feather */
      }
      var charmC = k%2 ? [.7,.8,.95] : [1.1,.6,.22];
      glow.push(K.part(K.ico(6,0), charmC, {pos:[x,y-(kind===1?90:86),6], scale:[1,1.2,.8]}));
    }

    var g=new T.Group();
    g.add(K.mesh(lit,r));
    g.add(K.mesh(glow,r,true));
    g.userData.update=function(t){ g.rotation.z=Math.sin(t*.9)*.04; };
    return g;
  } });
})();
