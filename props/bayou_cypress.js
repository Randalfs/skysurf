(function(){ var K=SkyPropKit; window.BayouProps=window.BayouProps||[];
  window.BayouProps.push({ id:'bayou_cypress', cat:'island', size:900, build:function(T, r){
    var TAU=Math.PI*2;
    var wood=[.2,.13,.09], bark=[.28,.18,.11], foliage=[.09,.18,.15];
    var H=700+r()*120, off=r()*TAU, lit=[], fol=[];

    /* tall tapered trunk */
    lit.push(K.part(K.cyl(14,30,H,8), wood, {pos:[0,H/2,0], jitter:.06}));

    /* buttress flare: six radial wedges hugging the trunk base */
    for(var i=0;i<6;i++){
      var a=off+i/6*TAU+(r()-.5)*.3;
      lit.push(K.part(K.box(1,1,1), bark, {pos:[Math.cos(a)*26,42,Math.sin(a)*26], rot:[0,-a,0], scale:[11,90,38], jitter:.05}));
    }

    /* cypress knees: small cones poking up out of the swamp around the base */
    for(var k=0;k<7;k++){
      var b=r()*TAU, kr=70+r()*60, kh=60+r()*70;
      lit.push(K.part(K.cone(10,kh,6), bark, {pos:[Math.cos(b)*kr,kh/2,Math.sin(b)*kr], jitter:.06}));
    }

    /* dark foliage clumps stacked up the crown, narrowing toward the top */
    fol.push(K.part(K.ico(1,0), foliage, {pos:[0,H-70,0], scale:[92,150,92], jitter:.1}));
    fol.push(K.part(K.ico(1,0), foliage, {pos:[(r()-.5)*70,H-230,(r()-.5)*60], scale:[74,120,74], jitter:.1}));
    fol.push(K.part(K.ico(1,0), foliage, {pos:[(r()-.5)*50,H-370,(r()-.5)*50], scale:[58,96,58], jitter:.1}));
    fol.push(K.part(K.ico(1,0), foliage, {pos:[(r()-.5)*30,H-480,(r()-.5)*30], scale:[40,70,40], jitter:.1}));

    var g=new T.Group();
    g.add(K.mesh(lit,r));
    g.add(K.mesh(fol,r));
    return g;
  } });
})();
