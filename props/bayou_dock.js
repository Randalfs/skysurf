(function(){ var K=SkyPropKit;
  (window.BayouProps=window.BayouProps||[]).push({ id:'bayou_dock', cat:'island', size:300, build:function(T, r){
    var wood=[.28,.18,.11], dark=[.2,.13,.09], rope=[.55,.42,.25], iron=[.07,.12,.15], amber=[1.8,1.0,.35], amberSoft=[1.1,.6,.22];
    var box=K.box(1,1,1);
    var W=90+r()*20, L=240+r()*60, deckY=70, h=deckY-6;
    var lit=[], glow=[];

    /* stringer beam under the planks, then cross beams */
    lit.push(K.part(box, dark, {pos:[0,deckY-3,0], scale:[W+8,6,L+8]}));
    [-.35,.35].forEach(function(f){ lit.push(K.part(box, dark, {pos:[0,deckY-9,f*L], scale:[W+14,6,6], jitter:.04})); });

    /* planks running along Z, slightly jittered */
    var nB=7, gap=W/nB;
    for (var i=0;i<nB;i++){ var x=-W/2+gap*(i+.5);
      lit.push(K.part(box, wood, {pos:[x,deckY+3,0], scale:[gap*.86,8,L+8], jitter:.07})); }

    /* piles: 2 rows x 3, from water (y=0) up to deck underside */
    [-1,1].forEach(function(sx){ [-.4,0,.4].forEach(function(fz){
      lit.push(K.part(K.cyl(6,7,h,6), [.2,.13,.09], {pos:[sx*(W/2-4), h/2, fz*L], jitter:.05}));
    }); });

    /* mooring posts at the four deck corners, each with a rope coil */
    var posts=[[-1,-1],[1,-1],[-1,1],[1,1]];
    posts.forEach(function(p){
      var px=p[0]*(W/2-6), pz=p[1]*(L/2-8);
      lit.push(K.part(K.cyl(4,4,40,6), wood, {pos:[px,deckY+27,pz]}));
      lit.push(K.part(K.cyl(5,5,4,6), dark, {pos:[px,deckY+42,pz]}));
      lit.push(K.part(K.torus(6,1.6,4,8), rope, {pos:[px,deckY+20,pz], rot:[Math.PI/2,0,0]}));
    });

    /* lantern on a tall post at the far end of the dock */
    var lx=W/2-6, lz=L/2-8, postTop=deckY+100;
    lit.push(K.part(K.cyl(3,3,96,6), dark, {pos:[lx,deckY+52,lz]}));
    lit.push(K.part(K.cone(13,10,6), iron, {pos:[lx,postTop+14,lz]}));
    [0,1,2,3].forEach(function(k){ var a=k*Math.PI/2;
      lit.push(K.part(box, iron, {pos:[lx+Math.cos(a)*8,postTop-2,lz+Math.sin(a)*8], scale:[1.6,22,1.6]})); });

    /* glowing lantern core (pivot at lantern centre) */
    glow.push(K.part(K.sphere(7,8,6), amber, {pos:[lx,postTop,lz]}));
    glow.push(K.part(K.sphere(13,6,4), amberSoft, {pos:[lx,postTop,lz], scale:[1,1.15,1]}));

    var g=new T.Group();
    g.add(K.mesh(lit, r));
    g.add(K.mesh(glow, r, true));
    return g;
  } });
})();
