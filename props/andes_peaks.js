(function(){ var K=SkyPropKit;
  (window.AndesProps=window.AndesProps||[]).push({ id:'andes_peaks', cat:'far', size:5000, build:function(T, r){
    var P=[], G=[];
    var DG=[.06,.2,.08], ML=[.16,.32,.1], BL=[.35,.6,.16], FE=[.12,.38,.14];
    var STN=[.42,.4,.36], DST=[.26,.25,.23], SUN=[.62,.58,.5];
    var GOLD=[2.0,1.4,.4], JADE=[.4,1.5,.7], CL=[.96,.96,.93];

    /* three steep jungle peaks (Huayna Picchu style) */
    var peaks=[[0,0,5000,1500],[-2300,300,3600,1250],[2200,-200,3900,1300]];
    peaks.forEach(function(pk){
      var H=pk[2]*(0.92+0.16*r()), R=pk[3]*(0.92+0.16*r());
      P.push(K.part(K.cone(R,H,7), DG, {pos:[pk[0],H/2,pk[1]], rot:[0,r()*6.28,0], jitter:.12}));
      /* vertical ridges in alternating dark / light green on the flanks */
      var n=5+Math.floor(r()*3);
      for(var j=0;j<n;j++){
        var a=(j+r()*.6)/n*6.283, rh=H*(0.5+0.3*r()), yc=rh/2;
        var rad=R*(1-yc/H)*0.82, rr=R*(0.07+0.04*r());
        P.push(K.part(K.cone(rr,rh,4), (j%2?ML:BL), {pos:[pk[0]+Math.cos(a)*rad, yc, pk[1]+Math.sin(a)*rad], jitter:.18}));
      }
      /* lighter fern shelf near the base */
      P.push(K.part(K.cone(R*1.04,H*.18,7), FE, {pos:[pk[0],H*.09,pk[1]], jitter:.15}));
    });

    /* tiny ruined citadel with terraces on the saddle between the first two peaks */
    var cx=-1150+r()*60, cz=160, cy=1350;
    for(var s=0;s<4;s++){
      var w=760-s*140, h=120, y=cy+s*h;
      P.push(K.part(K.box(w,h,560), DST, {pos:[cx,y+h/2,cz], jitter:.1}));
      P.push(K.part(K.box(w+30,36,600), ML, {pos:[cx,y+h+18,cz], jitter:.2}));
    }
    /* ruined walls with a trapezoid-ish doorway on top */
    var top=cy+4*120;
    P.push(K.part(K.box(360,260,40), STN, {pos:[cx-120,top+130,cz-220], jitter:.08}));
    P.push(K.part(K.box(160,180,40), STN, {pos:[cx+130,top+90,cz-220], jitter:.08}));
    P.push(K.part(K.box(40,300,220), STN, {pos:[cx+260,top+150,cz], jitter:.08}));
    P.push(K.part(K.box(220,120,40), SUN, {pos:[cx-40,top+60,cz+200], jitter:.08}));
    /* grass tufts growing on the ruins */
    for(var g=0;g<4;g++){
      P.push(K.part(K.cone(70,150,4), BL, {pos:[cx-200+g*130+r()*40,top+30,cz+(g%2?210:-230)], jitter:.2}));
    }
    /* glowing sun windows and a jade intihuatana altar on top */
    G.push(K.part(K.box(60,70,12), GOLD, {pos:[cx-120,top+150,cz-242]}));
    G.push(K.part(K.box(40,50,12), GOLD, {pos:[cx+140,top+110,cz-242]}));
    G.push(K.part(K.box(10,120,60), GOLD, {pos:[cx+283,top+160,cz]}));
    G.push(K.part(K.octa(70), JADE, {pos:[cx-40,top+150,cz+200]}));

    /* wisps of white cloud wrapping the lower slopes */
    for(var c=0;c<6;c++){
      var ang=c/6*6.283+r()*.4, dx=-2600+c*1000+r()*300, dz=(r()-.5)*900;
      P.push(K.part(K.sphere(260+r()*120,6,4), CL, {pos:[dx,900+r()*900,dz], scale:[2.4+r(),.5,1.2], jitter:.04}));
    }

    var g=new T.Group();
    g.add(K.mesh(P, r));
    g.add(K.mesh(G, r, true));
    return g;
  }});
})();
