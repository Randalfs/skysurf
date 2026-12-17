(function(){ var K=SkyPropKit;
  SkyProps.push({ id:'lighthouse', cat:'island', size:1100, build:function(T, r){
    var PAL=K.PAL, H=800+r()*60, B=12, R=160, NB=8, bh=H/NB;
    var rose=[1,.56,.64], cream=[1,.95,.86];
    var lit=[], glow=[];
    /* tapering radius of the tower at height y (local to tower base) */
    function rT(y){ return 52-20*y/H; }

    /* floating islet: grassy top, rocky tapering underside, stone plinth */
    lit=lit.concat(K.islandBase(R,130,r,PAL.grass,PAL.stone));
    lit.push(K.part(K.cyl(60,62,B,12), PAL.stone, {pos:[0,B/2,0], jitter:.06}));
    /* loose rocks hanging under the islet */
    lit.push(K.part(K.octa(9+r()*6), PAL.stone, {pos:[-120,-45,40], rot:[r(),r(),0], jitter:.1}));
    lit.push(K.part(K.octa(7+r()*5), PAL.stone, {pos:[110,-70,-60], rot:[0,r(),r()], jitter:.1}));
    lit.push(K.part(K.octa(6+r()*4), PAL.stone, {pos:[60,-100,90], rot:[r(),0,r()], jitter:.1}));

    /* striped tower: alternating rose and cream bands, tapering */
    for (var i=0;i<NB;i++){
      var y0=i*bh, y1=(i+1)*bh;
      lit.push(K.part(K.cyl(rT(y1), rT(y0), bh, 12), i%2 ? cream : rose, {pos:[0,B+(y0+y1)/2,0], jitter:.05}));
    }
    /* tower door (front, +Z) */
    lit.push(K.part(K.box(14,24,2), PAL.deepViolet, {pos:[0,B+12,rT(0)+1]}));
    /* lit windows up the tower */
    [.3,.55,.8].forEach(function(f){
      glow.push(K.part(K.box(6,12,2), [1.9,1.5,.8], {pos:[0,B+H*f,rT(H*f)+1.2]}));
    });

    /* gallery (balcony) and railing posts */
    var LY0=B+H+10;
    lit.push(K.part(K.cyl(40,38,10,12), PAL.cream, {pos:[0,B+H+5,0], jitter:.03}));
    for (var k=0;k<8;k++){
      var a=k/8*Math.PI*2;
      lit.push(K.part(K.box(3,12,3), PAL.white, {pos:[Math.cos(a)*37,LY0+6,Math.sin(a)*37]}));
    }

    /* lantern room: rim rings, glowing gold glass, rose roof, gold finial */
    var rimTop=LY0+34;
    lit.push(K.part(K.cyl(30,30,3,8), PAL.cream, {pos:[0,LY0+1.5,0]}));
    lit.push(K.part(K.cyl(30,30,3,8), PAL.cream, {pos:[0,rimTop-1.5,0]}));
    glow.push(K.part(K.cyl(26,26,32,8), [1.9,1.6,.9], {pos:[0,LY0+17,0]}));
    lit.push(K.part(K.cone(36,40,8), PAL.rose, {pos:[0,rimTop+20,0]}));
    glow.push(K.part(K.octa(6), [2,1.7,.9], {pos:[0,rimTop+46,0]}));

    /* keeper hut at the -X side of the islet */
    lit.push(K.part(K.box(56,34,50), PAL.cream, {pos:[-104,17,12], jitter:.03}));
    lit.push(K.part(K.cone(44,28,4), PAL.rose, {pos:[-104,34+14,12], rot:[0,Math.PI/4,0]}));
    glow.push(K.part(K.box(10,10,1.5), [1.9,1.4,.7], {pos:[-104,22,37.6]}));
    lit.push(K.part(K.box(12,22,1.5), PAL.deepViolet, {pos:[-90,11,37.6]}));

    /* small pier off the front rim with two posts */
    lit.push(K.part(K.box(34,3,12), PAL.peach, {pos:[0,-2,158], jitter:.03}));
    lit.push(K.part(K.box(34,3,12), PAL.peach, {pos:[0,-2,172], jitter:.03}));
    lit.push(K.part(K.box(34,3,12), PAL.peach, {pos:[0,-2,186], jitter:.03}));
    lit.push(K.part(K.cyl(2.5,2.5,26,5), PAL.dark, {pos:[-14,-15,196]}));
    lit.push(K.part(K.cyl(2.5,2.5,26,5), PAL.dark, {pos:[14,-15,196]}));

    var g=new T.Group();
    g.add(K.mesh(lit, r));
    g.add(K.mesh(glow, r, true));
    return g;
  }});
})();
