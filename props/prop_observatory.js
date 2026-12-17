(function(){ var K=SkyPropKit;
  SkyProps.push({ id:'observatory', cat:'island', size:900, build:function(T, r){
    var P=K.PAL;
    var cream=[1,.95,.86], white=[.98,.97,.99], brass=[1,.78,.4], brassDark=[.9,.62,.34], dark=P.deepViolet;
    var R=340, depth=260;
    var lift=R*.12+depth;               /* islandBase top sits at y=0 -> lift so base bottom is y=0 */
    /* telescope pivot + tilt (about X, pointing up and forward) */
    var a=.5, dy=Math.cos(a), dz=Math.sin(a), Pv=[0,150,60], L=400;
    var half=L/2+10;
    var cx=Pv[0]+dy*half, cy=Pv[1]+dy*half, cz=Pv[2]+dz*half;   /* tube centre */

    /* ---- lit structure: island, plinth, drum, dome, slit, telescope, stairs, mount ---- */
    var lit = [];
    K.islandBase(R, depth, r, P.grass, P.stone).forEach(function(p){ lit.push(p); });
    lit.push(K.part(K.cyl(140,144,30,16), cream, {pos:[0,15,0], jitter:.03}));          /* plinth */
    lit.push(K.part(K.cyl(146,146,8,16), brass, {pos:[0,32,0], jitter:.02}));           /* brass trim, plinth top */
    lit.push(K.part(K.cyl(120,120,120,16), cream, {pos:[0,90,0], jitter:.03}));         /* drum */
    lit.push(K.part(K.cyl(124,124,8,16), brass, {pos:[0,150,0], jitter:.02}));          /* brass drum rim */
    lit.push(K.part(new T.SphereGeometry(130,12,6,0,Math.PI*2,0,Math.PI/2), white, {pos:[0,150,0], jitter:.02})); /* dome */
    lit.push(K.part(K.torus(130,5,6,12), brass, {pos:[0,150,0], rot:[Math.PI/2,0,0], jitter:.02})); /* dome gold band */
    lit.push(K.part(K.sphere(12,6,4), brass, {pos:[0,284,0]}));                         /* finial */
    lit.push(K.part(K.box(24,120,8), dark, {pos:[0,215,115]}));                         /* observation slit */
    /* telescope tube, mount cradle and brass rings */
    lit.push(K.part(K.box(40,30,40), brassDark, {pos:[Pv[0],Pv[1],Pv[2]]}));
    lit.push(K.part(K.cyl(18,18,L,10), cream, {pos:[cx,cy,cz], rot:[a,0,0], jitter:.02}));
    [-130,-30,70].forEach(function(s){
      lit.push(K.part(K.cyl(24,24,10,10), brass, {pos:[cx, cy+dy*s, cz+dz*s], rot:[a,0,0], jitter:.02}));
    });
    /* stairs: three stacked steps climbing up to the plinth on the front */
    for (var k=1;k<=3;k++){
      var w=76+r()*8, z=150+(3-k)*30;   /* k=3 nearest plinth (highest), k=1 front (lowest) */
      lit.push(K.part(K.box(w,10*k,30), cream, {pos:[0,5*k,z], jitter:.03}));
    }
    /* slight size variation */
    var litMesh=K.mesh(lit, r);
    litMesh.position.y=lift;

    /* ---- glow parts: drum windows, slit light, telescope lens ---- */
    var glow=[];
    var gold=[1.6,1.3,.75];
    [-.9,-.45,0,.45,.9].forEach(function(th){
      glow.push(K.part(K.box(14,34,4), gold, {pos:[120.5*Math.sin(th), 88, 120.5*Math.cos(th)], rot:[0,th,0]}));
    });
    glow.push(K.part(K.box(14,100,3), [1.6,1.4,1.0], {pos:[0,215,118]}));              /* slit light */
    var ex=Pv[0]+dy*410, ey=Pv[1]+dy*410, ez=Pv[2]+dz*410;
    glow.push(K.part(K.cyl(16,16,4,10), [1.9,1.6,.9], {pos:[ex+dy*2, ey+dy*2, ez+dz*2], rot:[a,0,0]})); /* lens */
    var glowMesh=K.mesh(glow, r, true);
    glowMesh.position.y=lift;

    /* ---- star-map disc on a brass stand: its own mesh so it can turn ---- */
    var standX=-200, standZ=-40, discY=lift+60;
    var standMesh=K.mesh([K.part(K.cyl(10,14,60,8), brass, {pos:[standX,30,standZ], jitter:.02})], r);
    standMesh.position.y=lift;

    var disc=[K.part(K.cyl(64,64,8,16), [.6,1.0,.98], {pos:[0,4,0]})];
    var nStars=6;
    for (var i=0;i<nStars;i++){
      var ang=r()*Math.PI*2, rad=10+r()*48;
      disc.push(K.part(K.octa(4+r()*2), [1.8,1.5,.8], {pos:[Math.cos(ang)*rad, 9, Math.sin(ang)*rad]}));
    }
    var discMesh=K.mesh(disc, r, true);
    discMesh.position.set(standX, discY, standZ);

    var grp=new T.Group();
    grp.add(litMesh); grp.add(glowMesh); grp.add(standMesh); grp.add(discMesh);
    grp.scale.setScalar(.94+r()*.12);

    /* slow spin of the star-map disc (absolute from t: idempotent if called more than once) */
    discMesh.userData.update=function(t,dt){ discMesh.rotation.y=t*.35; };
    grp.userData.update=function(t,dt){ discMesh.rotation.y=t*.35; };
    return grp;
  } });
})();
