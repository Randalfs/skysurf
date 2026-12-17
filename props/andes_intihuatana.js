(function(){ var K=SkyPropKit;
  (window.AndesProps=window.AndesProps||[]).push({ id:'andes_intihuatana', cat:'island', size:600, build:function(T, r){
    var stone=[.42,.4,.36], dark=[.26,.25,.23], bleached=[.62,.58,.5], moss=[.16,.32,.1], bmoss=[.28,.5,.14], grass=[.35,.6,.16];
    var gold=[2.0,1.4,.4], teal=[.3,1.6,1.4];
    var P=[], G=[], RG=[];
    var g=new T.Group();

    /* stepped mossy plinth (three terraces) */
    P.push(K.part(K.box(300,36,300),dark,{pos:[0,18,0],jitter:.06}));
    P.push(K.part(K.box(268,30,268),stone,{pos:[0,51,0],jitter:.06}));
    P.push(K.part(K.cyl(150,160,20,10),moss,{pos:[0,76,0],jitter:.1}));

    /* carved granite stepped block (the Intihuatana itself) */
    P.push(K.part(K.box(170,50,150),stone,{pos:[0,111,0],jitter:.05}));
    P.push(K.part(K.box(128,40,112),bleached,{pos:[0,156,0],jitter:.05}));
    P.push(K.part(K.box(84,30,76),stone,{pos:[0,191,0],jitter:.05}));

    /* slanted gnomon pillar (the hitching post of the sun) */
    P.push(K.part(K.cyl(7,13,120,6),bleached,{pos:[0,263,18],rot:[.3,0,0],jitter:.05}));

    /* moss and grass tufts growing on the plinth */
    var i, a, d;
    for (i=0;i<10;i++){
      a=r()*Math.PI*2; d=110+r()*40;
      P.push(K.part(K.cone(5+r()*4,18+r()*18,6),(i%2)?bmoss:grass,{pos:[Math.cos(a)*d,92+r()*4,Math.sin(a)*d],jitter:.12}));
    }
    /* two fallen rocks at the foot */
    P.push(K.part(K.rock(18,r,.4),stone,{pos:[-170,14,150],rot:[0,r()*3,0],jitter:.1}));
    P.push(K.part(K.rock(12,r,.4),dark,{pos:[165,8,-140],rot:[0,r()*3,0],jitter:.1}));

    /* glowing carved lines: sun grooves on the faces, sun disc, gnomon tip */
    var y;
    for (i=0;i<4;i++){ y=96+i*10; G.push(K.part(K.box(120,2,1),gold,{pos:[0,y,75.6]})); }
    G.push(K.part(K.box(2,40,1),gold,{pos:[0,111,75.6]}));
    G.push(K.part(K.torus(18,2.5,5,12),gold,{pos:[0,156,57]}));
    for (i=0;i<4;i++){ a=i*Math.PI/2+Math.PI/4; G.push(K.part(K.box(2,12,1),gold,{pos:[Math.cos(a)*34,156+Math.sin(a)*34,57],rot:[0,0,a-Math.PI/2]})); }
    G.push(K.part(K.box(50,2,1),gold,{pos:[0,191,38.6]}));
    G.push(K.part(K.sphere(9,6,4),teal,{pos:[0,322,36]}));

    /* faint floating glow ring above the stone, built at its own origin so it can spin */
    RG.push(K.part(K.torus(120,4,5,16),[.3,1.0,.9],{}));

    var lit=K.mesh(P,r), glow=K.mesh(G,r,true), ring=K.mesh(RG,r,true);
    ring.position.set(0,400,0);
    ring.rotation.x=.35;
    g.add(lit); g.add(glow); g.add(ring);

    g.userData.update=function(t,dt){ ring.rotation.y=t*.25; };
    return g;
  } });
})();
