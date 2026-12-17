(function(){ var K=SkyPropKit;
  (window.BayouProps=window.BayouProps||[]).push({ id:'bayou_heron', cat:'island', size:300, build:function(T, r){
    var P=K.PAL, g=new T.Group();
    var S=0.92+r()*0.16;
    g.scale.setScalar(S);
    g.rotation.y=(r()-.5)*0.6;

    var H=130;                       /* post height */
    var pale=[.78,.8,.84], paleD=[.6,.63,.7], wood=[.2,.13,.09], dark=[.12,.1,.09];
    var lit=[];

    /* weathered wooden post standing in the water */
    lit.push(K.part(K.cyl(4,5,H,6), wood, {pos:[0,H/2,0], jitter:.05}));
    /* cross-brace and perch platform */
    lit.push(K.part(K.box(26,4,26), wood, {pos:[0,H+2,0], rot:[0,.3,0], jitter:.05}));
    lit.push(K.part(K.box(4,30,4), wood, {pos:[0,H-14,-8], rot:[.5,0,0], jitter:.05}));
    /* a couple of rope/ nail details */
    lit.push(K.part(K.cyl(4.5,4.5,3,6), P.dark, {pos:[0,H*0.55,0]}));

    /* standing leg (single) rising from the platform */
    var LEG=72, legTop=H+4+LEG;
    lit.push(K.part(K.cyl(1.4,1.2,LEG,5), pale, {pos:[0,H+4+LEG/2,0]}));
    /* foot spread on the perch */
    lit.push(K.part(K.box(7,1.2,2), dark, {pos:[0,H+4.6,2]}));

    /* body: pale elongated ellipsoid, slightly tilted forward */
    var bodyY=legTop+6;
    lit.push(K.part(K.sphere(13,8,6), pale, {pos:[0,bodyY,0], scale:[.8,.6,1.7], jitter:.04}));
    /* chest / tail tufts */
    lit.push(K.part(K.cone(7,26,5), paleD, {pos:[0,bodyY-4,-22], rot:[-.7,0,0], jitter:.04}));
    lit.push(K.part(K.box(3,8,36), paleD, {pos:[-9,bodyY+6,-6], rot:[-.25,0,.12], jitter:.04}));
    lit.push(K.part(K.box(3,8,36), paleD, {pos:[9,bodyY+6,-6], rot:[-.25,0,-.12], jitter:.04}));

    /* long S-neck: two segments up and forward */
    var nk1Y=bodyY+26;
    lit.push(K.part(K.cyl(4,4.5,36,6), pale, {pos:[0,nk1Y,10], rot:[-.35,0,0], jitter:.03}));
    var nk2Y=nk1Y+30;
    lit.push(K.part(K.cyl(3,4,30,6), pale, {pos:[0,nk2Y,22], rot:[.35,0,0], jitter:.03}));

    /* head with long dagger bill */
    var headY=nk2Y+16, headZ=28;
    lit.push(K.part(K.sphere(6,8,6), pale, {pos:[0,headY,headZ], jitter:.03}));
    lit.push(K.part(K.cone(2.2,44,5), dark, {pos:[0,headY-2,headZ+22], rot:[Math.PI/2-.12,0,0]}));
    /* dark plume line behind the eye */
    lit.push(K.part(K.box(1.6,1.6,14), paleD, {pos:[0,headY+4,headZ-6], rot:[0,0,0]}));

    var g2=new T.Group();
    g2.add(K.mesh(lit, r));
    g.add(g2);
    return g;
  }});
})();
