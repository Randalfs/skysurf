(function(){ var K=SkyPropKit;
  /* Hero prop: giant half-ring rainbow arc standing on the ground, with cream cloud puffs at both feet
     and a faint glowing halo that gently pulses. Band colours run outer->inner: rose, peach, gold, grass, teal, violet. */
  SkyProps.push({ id:'rainbow', cat:'hero', size:3000, build:function(T, r){
    var PAL=K.PAL, R0=2500, STEP=124, TUBE=62;
    var bands=[PAL.rose, PAL.peach, PAL.gold, PAL.grass, PAL.teal, PAL.violet];
    var lit=[], glow=[], cloud=[], i, s, k;

    /* rainbow bands: stacked half-torus ribbons (arc 0..PI runs +X -> +Y -> -X, ends sit at ground y=0) */
    for (i=0;i<bands.length;i++){
      var rc=R0-i*STEP;
      lit.push(K.part(new T.TorusGeometry(rc, TUBE, 4, 16, Math.PI), bands[i], {jitter:.04}));
    }

    /* faint outer shimmer halo: thin additive arc just outside the rainbow */
    glow.push(K.part(new T.TorusGeometry(R0+TUBE+70, 22, 3, 12, Math.PI), [1.55,1.45,1.25], {jitter:.05}));

    /* soft cream cloud puffs at both feet (2 per end, detailed icosahedron puffs) */
    for (s=-1;s<=1;s+=2){
      var puffs=[[s*2180,175,0,330],[s*2420,110,30,250]];
      for (k=0;k<puffs.length;k++){
        var p=puffs[k], rad=p[3]*(0.92+0.16*r());
        cloud.push(K.part(K.ico(rad,1), PAL.cream, {pos:[p[0]+(r()-.5)*40,p[1],p[2]+(r()-.5)*60], jitter:.03}));
      }
    }

    var g=new T.Group();
    g.add(K.mesh(lit.concat(cloud), r));
    var gm=K.mesh(glow, r, true);
    gm.userData.update=function(t,dt){ var sc=1+0.025*Math.sin(t*0.9); gm.scale.set(sc,sc,1); };
    g.add(gm);
    g.scale.setScalar(0.94+0.12*r());
    return g;
  } });
})();
