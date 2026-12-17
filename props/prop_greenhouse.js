(function(){ var K=SkyPropKit;
  var glassMat=null;
  SkyProps.push({ id:'greenhouse', cat:'island', size:700, build:function(T, r){
    var P=K.PAL;
    var R=290+(r()-.5)*16;                      /* island radius */
    var depth=460+(r()-.5)*30;                  /* rocky underside depth */
    var DR=175*(.95+.1*r());                    /* dome radius */
    var DY=14;                                  /* dome base height above island top */
    var lit=[], glass=[], glow=[];

    /* island base (top at y=0) */
    lit=lit.concat(K.islandBase(R, depth, r, P.grass, P.stone));

    /* cream plinth */
    lit.push(K.part(K.cyl(DR+12, DR+14, DY, 16), P.cream, {pos:[0,DY/2,0], jitter:.04}));

    /* porch steps to the door */
    lit.push(K.part(K.box(30,7,12), P.stone, {pos:[0,3.5,DR+20], jitter:.04}));
    lit.push(K.part(K.box(30,7,8),  P.cream, {pos:[0,10.5,DR+16], jitter:.04}));

    /* stone path from porch to island edge (slab top at y~1.6) */
    var p0=DR+26, p1=R-4;
    lit.push(K.part(K.box(20,1.6,p1-p0), P.stone, {pos:[0,.8,(p0+p1)/2], jitter:.05}));

    /* small door, inset into the glass wall */
    lit.push(K.part(K.box(22,36,6), [.55,.38,.45], {pos:[0,DY+18,DR-2], jitter:.05}));
    /* warm door window (glow) */
    glow.push(K.part(K.box(10,14,1), [1.1,.8,.4], {pos:[0,DY+28,DR+1.4]}));

    /* glass dome: transparent so the plants inside show through */
    glass.push(K.part(new T.SphereGeometry(DR*.99, 12, 6, 0, Math.PI*2, 0, Math.PI/2), [.62,.86,.78], {pos:[0,DY,0], jitter:.03}));

    /* cream frame: 8 arched ribs (half-circles in XY, rotated around Y) */
    for (var i=0;i<8;i++) {
      lit.push(K.part(new T.TorusGeometry(DR, 1.8, 3, 8, Math.PI), P.cream, {pos:[0,DY,0], rot:[0, i*Math.PI/8, 0]}));
    }
    /* two horizontal hoops */
    lit.push(K.part(new T.TorusGeometry(DR*.866, 1.6, 3, 12), P.cream, {pos:[0,DY+DR*.5,0], rot:[Math.PI/2,0,0]}));
    lit.push(K.part(new T.TorusGeometry(DR*.527, 1.6, 3, 12), P.cream, {pos:[0,DY+DR*.85,0], rot:[Math.PI/2,0,0]}));

    /* gold glowing finial on top */
    glow.push(K.part(K.ico(7,0), [1.4,1.1,.55], {pos:[0,DY+DR+6,0]}));

    /* big tropical plants inside */
    var leafGeo=K.cone(7, 58, 8); leafGeo.translate(0, 29, 0);
    var n=3;
    for (var k=0;k<n;k++) {
      var ang=k*2*Math.PI/n+r()*.6, dist=DR*(.25+.3*r());
      var px=Math.cos(ang)*dist, pz=Math.sin(ang)*dist*.8;
      var th=55+25*r();
      lit.push(K.part(K.cyl(2.5, 4, th, 6), [.6,.42,.44], {pos:[px,DY+th/2,pz], jitter:.05}));
      var nl=5;
      for (var f=0; f<nl; f++) {
        var a=f*2*Math.PI/nl+r()*.5, t=.9+r()*.35;
        lit.push(K.part(leafGeo, r()<.5 ? P.grass : P.teal, {pos:[px,DY+th,pz], rot:[0,a,t], scale:[1,1,.4], jitter:.12}));
      }
    }

    /* glass material: translucent, no depth write so plants stay visible */
    if (!glassMat) glassMat=new T.MeshBasicMaterial({ vertexColors:true, transparent:true, opacity:.38, depthWrite:false, fog:true });

    var group=new T.Group();
    group.add(K.mesh(lit, r));
    var gm=new T.Mesh(K.merge(glass, r), glassMat);
    gm.renderOrder=1;
    group.add(gm);
    group.add(K.mesh(glow, r, true));
    return group;
  } });
})();
