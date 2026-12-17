(function(){ var K=SkyPropKit;
  SkyProps.push({ id:'worldtree', cat:'far', size:5000, build:function(T, r){
    var P=K.PAL, lit=[], glw=[], G=new T.Group();
    var R=760*(0.92+0.16*r());            /* floating island radius */
    var H=2700*(0.95+0.1*r());            /* trunk height */
    function trunkR(y){ return 170+80*(y/H); }

    /* island base (top at y=0) with a rocky underside */
    lit=lit.concat(K.islandBase(R, 620, r, P.grass, P.stone));

    /* trunk: tapered, flared at the base */
    lit.push(K.part(K.cyl(trunkR(H), trunkR(0), H, 7), [.5,.36,.56], { pos:[0,H/2,0], jitter:.1 }));

    /* buttress roots flaring out over the island */
    var NR=6;
    for (var i=0;i<NR;i++){
      var a=i/NR*Math.PI*2+(r()-.5)*.4, s=.9, L=900;
      var dx=Math.cos(a)*Math.sin(s), dy=Math.cos(s), dz=Math.sin(a)*Math.sin(s);
      var bx=Math.cos(a)*120, by=-30, bz=Math.sin(a)*120;
      lit.push(K.part(K.cyl(20,90,L,5), [.44,.3,.5], {
        pos:[bx+dx*L/2, by+dy*L/2, bz+dz*L/2],
        rot:[Math.sin(a)*s, 0, -Math.cos(a)*s],
        jitter:.12 }));
    }

    /* root bands wrapping the trunk */
    [900, 1700].forEach(function(y){
      lit.push(K.part(K.torus(trunkR(y)+20, 26, 4, 8), [.56,.4,.6], { pos:[0,y,0], rot:[Math.PI/2,0,.15], jitter:.08 }));
    });

    /* dangling roots hanging below the island */
    for (var d=0;d<6;d++){
      var da=d/6*Math.PI*2+r()*.5, dr=R*(.3+.12*r());
      lit.push(K.part(K.cone(36,700,5), [.5,.38,.56], {
        pos:[Math.cos(da)*dr, -600, Math.sin(da)*dr],
        rot:[Math.PI,0,0], jitter:.12 }));
    }

    /* layered canopy of blobs */
    var cols=[P.peach,P.rose,P.gold,P.violet,P.cream,P.rose];
    var layers=[{y:3000,rad:880,n:6,s:520},{y:3550,rad:640,n:6,s:470},{y:4100,rad:360,n:4,s:400}];
    layers.forEach(function(Ly,li){
      for (var j=0;j<Ly.n;j++){
        var ba=j/Ly.n*Math.PI*2+r()*.5, bd=Ly.rad*(.75+.25*r()), bs=Ly.s*(.85+.3*r());
        lit.push(K.part(K.ico(1,0), cols[(li*3+j)%cols.length], {
          pos:[Math.cos(ba)*bd, Ly.y+(r()-.5)*120, Math.sin(ba)*bd],
          rot:[r()*3, r()*3, 0],
          scale:[bs, bs*.82, bs], jitter:.1 }));
      }
    });
    /* dense crown core */
    lit.push(K.part(K.ico(1,0), P.peach, { pos:[0,3150,0], scale:560, jitter:.08 }));

    /* hanging vines from the lower canopy rim */
    var vineEnds=[];
    for (var v=0;v<10;v++){
      var va=v/10*Math.PI*2+r()*.3, vr=790;
      lit.push(K.part(K.cyl(5,3,480,3), [.55,.8,.7], {
        pos:[Math.cos(va)*vr, 2410, Math.sin(va)*vr], jitter:.1 }));
      vineEnds.push([Math.cos(va)*vr, 2160, Math.sin(va)*vr]);
    }

    /* glowing fruit and lanterns: vine ends plus scattered in the branches */
    var glowCols=[[1.7,1.2,.55],[1.6,.85,1.0]];
    vineEnds.forEach(function(p,k){
      glw.push(K.part(K.octa(30), glowCols[k%2], { pos:p, scale:[1,1.25,1] }));
    });
    for (var g=0;g<8;g++){
      var ga=g/8*Math.PI*2+r()*.6, gr=500+r()*300, gy=3050+r()*600;
      glw.push(K.part(K.octa(32), glowCols[g%2], { pos:[Math.cos(ga)*gr, gy, Math.sin(ga)*gr], scale:[1,1.25,1] }));
    }

    /* sparkle cloud */
    var NP=50, pa=[], pc=[];
    for (var q=0;q<NP;q++){
      var qa=r()*Math.PI*2, qr=600+r()*500;
      pa.push(Math.cos(qa)*qr, 2700+r()*1700, Math.sin(qa)*qr);
      pc.push(1.4, 1.1+r()*.3, .6);
    }
    var pg=new T.BufferGeometry();
    pg.setAttribute('position', new T.Float32BufferAttribute(pa,3));
    pg.setAttribute('color', new T.Float32BufferAttribute(pc,3));
    var pm=new T.PointsMaterial({ size:70, sizeAttenuation:true, vertexColors:true, transparent:true, opacity:.9, blending:T.AdditiveBlending, depthWrite:false });
    var pts=new T.Points(pg, pm);

    var litMesh=K.mesh(lit, r);
    var glowMesh=K.mesh(glw, r, true);
    G.add(litMesh); G.add(glowMesh); G.add(pts);

    /* gentle sway of lanterns and slow sparkle drift, no allocations */
    G.userData.update=function(t,dt){
      glowMesh.rotation.z=Math.sin(t*.6)*.015;
      glowMesh.rotation.x=Math.cos(t*.45)*.012;
      pts.rotation.y=t*.04;
    };
    return G;
  } });
})();
