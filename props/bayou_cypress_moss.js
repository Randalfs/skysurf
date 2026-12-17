(function(){ var K=SkyPropKit; window.BayouProps=window.BayouProps||[];
  window.BayouProps.push({ id:'bayou_cypress_moss', cat:'island', size:900, build:function(T, r){
    var TAU=Math.PI*2;
    var wood=[.2,.13,.09], bark=[.28,.18,.11], foliage=[.09,.18,.15], moss=[.32,.42,.28];
    var H=700+r()*120, off=r()*TAU, lit=[], fol=[];

    /* tall tapered trunk */
    lit.push(K.part(K.cyl(14,30,H,8), wood, {pos:[0,H/2,0], jitter:.06}));

    /* buttress flare: six radial wedges hugging the trunk base */
    for(var i=0;i<6;i++){
      var a=off+i/6*TAU+(r()-.5)*.3;
      lit.push(K.part(K.box(1,1,1), bark, {pos:[Math.cos(a)*26,42,Math.sin(a)*26], rot:[0,-a,0], scale:[11,90,38], jitter:.05}));
    }

    /* cypress knees */
    for(var k=0;k<7;k++){
      var b=r()*TAU, kr=70+r()*60, kh=60+r()*70;
      lit.push(K.part(K.cone(10,kh,6), bark, {pos:[Math.cos(b)*kr,kh/2,Math.sin(b)*kr], jitter:.06}));
    }

    /* dark foliage clumps */
    fol.push(K.part(K.ico(1,0), foliage, {pos:[0,H-70,0], scale:[92,150,92], jitter:.1}));
    fol.push(K.part(K.ico(1,0), foliage, {pos:[(r()-.5)*70,H-230,(r()-.5)*60], scale:[74,120,74], jitter:.1}));
    fol.push(K.part(K.ico(1,0), foliage, {pos:[(r()-.5)*50,H-370,(r()-.5)*50], scale:[58,96,58], jitter:.1}));
    fol.push(K.part(K.ico(1,0), foliage, {pos:[(r()-.5)*30,H-480,(r()-.5)*30], scale:[40,70,40], jitter:.1}));

    var g=new T.Group();
    g.add(K.mesh(lit,r));
    g.add(K.mesh(fol,r));

    /* hanging moss: bunches of long tapered strands, each bunch pivoting from a point in the crown */
    var bunches=[];
    for(var b2=0;b2<9;b2++){
      var ma=r()*TAU, rad=50+r()*60, my=H-120-r()*260;
      var pv=new T.Group(); pv.position.set(Math.cos(ma)*rad, my, Math.sin(ma)*rad);
      var sp=[], n=3+Math.floor(r()*2);
      for(var j=0;j<n;j++){
        var L=120+r()*170;
        sp.push(K.part(K.cyl(1.7,.45,L,3), moss, {pos:[(r()-.5)*14,-L/2,(r()-.5)*14], jitter:.1}));
      }
      pv.add(K.mesh(sp,r));
      g.add(pv);
      bunches.push({p:pv, ph:r()*TAU, f:.7+r()*.6, amp:.05+r()*.06});
    }

    /* sway: allocation-free rotation of each moss pivot */
    g.userData.update=function(t){
      for(var q=0;q<bunches.length;q++){
        var s=bunches[q];
        s.p.rotation.z=Math.sin(t*s.f+s.ph)*s.amp;
        s.p.rotation.x=Math.cos(t*s.f*.8+s.ph)*s.amp*.6;
      }
    };
    return g;
  } });
})();
