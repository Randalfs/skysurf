(function(){ var K=SkyPropKit;
  SkyProps.push({ id:'clocktower', cat:'hero', size:2200, build:function(T, r){
    var P=K.PAL, lit=[], glow=[], root=new T.Group();
    var H=1500, R0=170, R1=120, CLOCK_Y=1050, STONE=[.74,.66,.7], PI=Math.PI;
    /* radius of the round stone shaft at height y (tapered) */
    function rAt(y){ return R0 + (R1-R0)*y/H; }

    /* floating rock base and tapered underside */
    lit.push(K.part(K.rock(260, r, .3), P.stone, { pos:[0,-70,0], scale:[1,.5,1], jitter:.1 }));
    lit.push(K.part(K.cone(230, 380, 10), STONE, { pos:[0,-390,0], rot:[PI,0,0], jitter:.14 }));

    /* hanging teal crystals under the rock (glow) */
    for (var c=0;c<3;c++){ var th=c*2.1+.3+r()*.4;
      glow.push(K.part(K.octa(36), [.75,1.26,1.23], { pos:[Math.cos(th)*240,-250-c*40,Math.sin(th)*240], scale:[.6,2.2,.6], rot:[0,r()*PI,0], jitter:.06 })); }

    /* tapered stone shaft */
    lit.push(K.part(K.cyl(R1, R0, H, 12), STONE, { pos:[0,H/2,0], jitter:.06 }));
    /* cream decorative band near the top of the shaft */
    lit.push(K.part(K.cyl(rAt(1300)+7, rAt(1300)+7, 22, 12), P.cream, { pos:[0,1300,0], jitter:.03 }));

    /* arched windows on four sides, two storeys */
    var ys=[350,720], angs=[0,PI/2,PI,PI*1.5];
    for (var a=0;a<angs.length;a++) for (var j=0;j<ys.length;j++){
      var ang=angs[a], y=ys[j], rad=rAt(y)-2, x=Math.sin(ang)*rad, z=Math.cos(ang)*rad;
      var gl=[1.4,1.05+r()*.1,.6];
      glow.push(K.part(K.box(26,64,8), gl, { pos:[x,y,z], rot:[0,ang,0], jitter:.08 }));
      var arch=K.cyl(13,13,8,6); arch.rotateX(PI/2);
      glow.push(K.part(arch, gl, { pos:[x,y+32,z], rot:[0,ang,0] }));
    }

    /* big gold clock face on the +Z side */
    var rim=K.cyl(112,112,6,16); rim.rotateX(PI/2);
    lit.push(K.part(rim, P.gold, { pos:[0,CLOCK_Y,132] }));
    var face=K.cyl(100,100,4,16); face.rotateX(PI/2);
    glow.push(K.part(face, [1.5,1.2,.72], { pos:[0,CLOCK_Y,136] }));

    /* belfry: ledge, four pillars, beam, bell */
    lit.push(K.part(K.cyl(152,152,30,12), STONE, { pos:[0,1500,0], jitter:.05 }));
    for (var p=0;p<4;p++){ var pa=p*PI/2;
      lit.push(K.part(K.box(16,175,16), P.cream, { pos:[Math.sin(pa)*98,1602,Math.cos(pa)*98], jitter:.03 })); }
    lit.push(K.part(K.box(190,8,8), P.dark, { pos:[0,1645,0] }));
    lit.push(K.part(K.cyl(24,40,44,10), P.gold, { pos:[0,1598,0], jitter:.05 }));

    /* rose roof and pointed spire */
    lit.push(K.part(K.cone(138,110,12), P.rose, { pos:[0,1745,0], jitter:.05 }));
    var sh=300+r()*20;
    lit.push(K.part(K.cone(104,sh,12), P.rose, { pos:[0,1800+sh/2,0], jitter:.06 }));

    /* weathervane on the spire tip */
    var tip=1800+sh;
    lit.push(K.part(K.box(6,70,6), P.gold, { pos:[0,tip+35,0] }));
    lit.push(K.part(K.box(70,4,4), P.gold, { pos:[0,tip+70,0] }));
    lit.push(K.part(K.cone(8,20,4), P.gold, { pos:[35,tip+70,0], rot:[0,0,-PI/2] }));
    lit.push(K.part(K.octa(12), P.gold, { pos:[0,tip+88,0] }));
    root.add(K.mesh(lit, r));
    root.add(K.mesh(glow, r, true));

    /* clock hands on a pivot at the clock centre; rotated in update() */
    var pivot=new T.Group(); pivot.position.set(0,CLOCK_Y,0); root.add(pivot);
    var hour=K.mesh([K.part(K.box(12,110,6), P.deepViolet, { pos:[0,55,141] })], r);
    var min=K.mesh([K.part(K.box(8,170,5), P.deepViolet, { pos:[0,85,142] })], r);
    var h0=r()*PI*2, m0=r()*PI*2;
    hour.rotation.z=h0; min.rotation.z=m0;
    pivot.add(hour); pivot.add(min);

    /* a few faint sparkles around the belfry */
    var n=36, pos=new Float32Array(n*3), col=new Float32Array(n*3);
    for (var i=0;i<n;i++){ var sa=r()*PI*2, sr=110+r()*160;
      pos[i*3]=Math.cos(sa)*sr; pos[i*3+1]=1500+r()*700; pos[i*3+2]=Math.sin(sa)*sr;
      col[i*3]=1; col[i*3+1]=.9; col[i*3+2]=.6; }
    var pg=new T.BufferGeometry();
    pg.setAttribute('position', new T.Float32BufferAttribute(pos,3));
    pg.setAttribute('color', new T.Float32BufferAttribute(col,3));
    var pm=new T.PointsMaterial({ size:14, vertexColors:true, transparent:true, opacity:.9, blending:T.AdditiveBlending, depthWrite:false, sizeAttenuation:true });
    root.add(new T.Points(pg, pm));

    /* slow clock hands: minute about 0.1 rad/s, hour about 0.008 rad/s */
    root.userData.update = function(t){
      hour.rotation.z = h0 - t*0.008;
      min.rotation.z  = m0 - t*0.1;
    };
    /* lift so y=0 is the bottom of the floating rock, not the shaft base */
    var out=new T.Group(); root.position.y=580; out.add(root);
    out.userData.update = root.userData.update;
    return out;
  } });
})();
