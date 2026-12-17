(function(){ var K=SkyPropKit;
  (window.BayouProps=window.BayouProps||[]).push({ id:'bayou_moon', cat:'sky', size:900, build:function(T, r){
    var R=450, silver=[.82,.88,.98], crater=[.55,.62,.74], halo=[.22,.27,.36], ring=[.34,.41,.56];
    var tilt=(r()-.5)*.12, glow=[];

    /* pale silver disc (cylinder axis rotated to face +Z) */
    glow.push(K.part(K.cyl(R,R,6,24), silver.map(function(c){return c*(.97+r()*.06);}), {rot:[Math.PI/2,0,0]}));

    /* a few darker maria on the face, slightly in front of the disc */
    [[-160,90,70],[120,-120,55],[40,150,45]].forEach(function(c){
      glow.push(K.part(K.cyl(c[2],c[2],2,10), crater, {pos:[c[0]*(.9+r()*.2),c[1],4], rot:[Math.PI/2,0,0]}));
    });

    /* soft halo: dim disc behind, plus three concentric rings */
    glow.push(K.part(K.cyl(620,620,1,24), halo, {pos:[0,0,-2], rot:[Math.PI/2,0,0]}));
    [[520,6],[610,4],[700,3]].forEach(function(q){
      glow.push(K.part(K.torus(q[0],q[1],4,20), ring, {pos:[0,0,-1]}));
    });

    var g=new T.Group();
    g.add(K.mesh(glow, r, true));
    g.rotation.z=tilt;
    g.scale.setScalar(.97+r()*.06);
    return g;
  } });
})();
