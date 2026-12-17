(function(){ var K=SkyPropKit;
  SkyProps.push({ id:'windmill', cat:'island', size:800, build:function(T, r){
    var P=K.PAL, g=new T.Group();
    var S=0.92+r()*0.16;
    g.scale.setScalar(S);
    g.rotation.y=(r()-.5)*0.35;

    /* floating island base (top surface at y=0) */
    var R=240, depth=300, towerTop=230;
    var lit=K.islandBase(R, depth, r, P.grass, P.stone);

    /* stone tower with cream band and rose conical roof */
    lit.push(K.part(K.cyl(34,42,towerTop,10), P.stone, {pos:[0,towerTop/2,0], jitter:.06}));
    lit.push(K.part(K.cyl(37,44,10,10), P.cream, {pos:[0,200,0]}));
    lit.push(K.part(K.cone(52,96,10), P.rose, {pos:[0,towerTop+48,0], jitter:.05}));

    /* round door: cream frame + deep violet door, lintel-free */
    lit.push(K.part(K.cyl(17,17,2,10), P.cream, {pos:[0,16,42], rot:[Math.PI/2,0,0]}));
    lit.push(K.part(K.cyl(14,14,3,10), P.deepViolet, {pos:[0,16,43.5], rot:[Math.PI/2,0,0]}));

    /* bracket carrying the sail hub out from the tower face */
    lit.push(K.part(K.box(10,10,22), P.dark, {pos:[0,200,46]}));

    /* flower patches on the grass top */
    var cols=[P.rose,P.peach,P.violet,P.cream,P.gold];
    for (var i=0;i<14;i++){
      var a=r()*Math.PI*2, d=60+Math.sqrt(r())*150;
      var x=Math.cos(a)*d, z=Math.sin(a)*d;
      var c=cols[Math.floor(r()*cols.length)%cols.length];
      lit.push(K.part(K.cone(4,7,5), P.grass, {pos:[x,3.5,z]}));
      lit.push(K.part(K.ico(5+r()*2,0), c, {pos:[x,9,z], jitter:.1}));
    }

    /* glowing windows, and lantern over the door */
    var glow=[
      K.part(K.box(9,15,2), [1.6,1.1,.5], {pos:[0,130,38.5]}),
      K.part(K.box(2,15,9), [1.6,1.1,.5], {pos:[-38.5,150,0]}),
      K.part(K.sphere(3.5,6,4), [1.8,1.3,.6], {pos:[0,36,44]})
    ];

    /* four slowly rotating sails on a hub; the sub-mesh animates itself */
    var sp=[], L=80, wood=[.55,.42,.42];
    for (var k=0;k<4;k++){
      var ang=k*Math.PI/2+0.15;
      var dx=-Math.sin(ang), dy=Math.cos(ang), px=Math.cos(ang), py=Math.sin(ang);
      sp.push(K.part(K.box(6,L+8,3), wood, {pos:[dx*(L/2+6), dy*(L/2+6), 0], rot:[0,0,ang]}));
      sp.push(K.part(K.box(24,L*0.8,1.2), P.cream, {pos:[dx*(L/2+6)+px*16, dy*(L/2+6)+py*16, 0], rot:[0,0,ang], jitter:.05}));
    }
    sp.push(K.part(K.sphere(9,8,6), P.cream, {pos:[0,0,0]}));
    var sail=K.mesh(sp, r);
    sail.position.set(0,200,58);
    sail.userData.update=function(t,dt){ sail.rotation.z -= dt*0.35; };

    g.add(K.mesh(lit, r));
    g.add(K.mesh(glow, r, true));
    g.add(sail);
    return g;
  }});
})();
