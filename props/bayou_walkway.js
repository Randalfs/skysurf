(function(){ var K=SkyPropKit;
  (window.BayouProps=window.BayouProps||[]).push({ id:'bayou_walkway', cat:'island', size:300, build:function(T, r){
    var wood=[.28,.18,.11], dark=[.2,.13,.09], rope=[.55,.42,.25], amber=[1.8,1.0,.35], amberSoft=[1.1,.6,.22];
    var box=K.box(1,1,1);
    var W=56, L=900+r()*60, deckY=90, h=deckY-6;
    var lit=[], glow=[];
    var lanternZ=[-L*.33, 0, L*.33];

    /* two stringers along Z under the deck */
    [-1,1].forEach(function(sx){ lit.push(K.part(box, dark, {pos:[sx*(W/2-8), deckY-4, 0], scale:[6,8,L], jitter:.04})); });

    /* boards running along Z */
    var nB=5, gap=W/nB;
    for (var i=0;i<nB;i++){ var x=-W/2+gap*(i+.5);
      lit.push(K.part(box, wood, {pos:[x,deckY+2,0], scale:[gap*.86,6,L], jitter:.07})); }

    /* piles every 150 units on both sides */
    var n=Math.round(L/200);
    for (var j=0;j<=n;j++){ var z=-L/2+j*(L/n);
      [-1,1].forEach(function(sx){ lit.push(K.part(K.cyl(4,5,h,6), dark, {pos:[sx*(W/2-8), h/2, z], jitter:.06})); });
    }

    /* railings: two rails per side plus posts every 75 units */
    var m=Math.round(L/100);
    [-1,1].forEach(function(sx){
      var rx=sx*(W/2);
      lit.push(K.part(box, wood, {pos:[rx,deckY+16,0], scale:[3,3,L], jitter:.05}));
      lit.push(K.part(box, wood, {pos:[rx,deckY+30,0], scale:[3,3,L], jitter:.05}));
      for (var k=0;k<=m;k++){ var pz=-L/2+k*(L/m);
        lit.push(K.part(box, wood, {pos:[rx,deckY+15,pz], scale:[3.4,32,3.4], jitter:.05})); }
    });

    /* three lantern posts on the left railing, lanterns glowing above */
    var g=new T.Group();
    lanternZ.forEach(function(lz){
      var px=-W/2, top=deckY+48;
      lit.push(K.part(K.cyl(2.5,2.5,58,6), dark, {pos:[px,deckY+29,lz]}));
      lit.push(K.part(K.cone(7,6,6), dark, {pos:[px,top+5,lz]}));
      glow.push(K.part(K.sphere(6,8,6), amber, {pos:[px,top,lz]}));
      glow.push(K.part(K.sphere(11,6,4), amberSoft, {pos:[px,top,lz]}));
    });

    g.add(K.mesh(lit, r));
    g.add(K.mesh(glow, r, true));
    return g;
  } });
})();
