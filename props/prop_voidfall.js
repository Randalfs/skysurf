(function(){ var K=SkyPropKit;
  SkyProps.push({ id:'voidfall', cat:'far', size:5000, build:function(T, r){
    var s=(5000*(.92+.16*r()))/5000; /* size jitter */
    var R=1100*s, g=new T.Group(), P=K.PAL;
    g.rotation.y=(r()-.5)*.35;

    /* lit body: plateau slab, tapering underside, rocky ledges, boulders */
    var lit=[];
    lit.push(K.part(K.cyl(R,R*.96,260*s,9), P.grass, {pos:[0,4800*s,0], scale:[1,1,.6], jitter:.08}));
    lit.push(K.part(K.cone(R*.92,2600*s,9), P.stone, {pos:[0,3370*s,0], rot:[Math.PI,0,0], scale:[1,1,.6], jitter:.12}));
    lit.push(K.part(K.cone(R*.5,2050*s,7), P.stone, {pos:[0,1045*s,0], rot:[Math.PI,0,0], scale:[1,1,.6], jitter:.14}));

    /* ledges: stone block with a mossy top */
    var ledges=[[-380,3300,520,420,260],[420,2400,300,300,200],[-120,1400,150,260,180]];
    for (var i=0;i<ledges.length;i++){
      var L=ledges[i], w=L[3]*s, d=L[4]*s, h=220*s;
      var lx=L[0]*s, ly=L[1]*s, lz=L[2]*s*(1+(r()-.5)*.1);
      lit.push(K.part(K.box(w,h,d), P.stone, {pos:[lx,ly,lz], jitter:.1}));
      lit.push(K.part(K.box(w+30*s,50*s,d+30*s), P.grass, {pos:[lx,ly+h/2+25*s,lz], jitter:.1}));
    }

    /* two boulders at the base */
    lit.push(K.part(K.rock(120*s,r,.3), P.stone, {pos:[300*s,60*s,200*s], jitter:.1}));
    lit.push(K.part(K.rock(90*s,r,.3), P.stone, {pos:[-420*s,45*s,400*s], jitter:.1}));

    var body=K.mesh(lit, r);
    g.add(body);

    /* waterfall: layered glow strips falling from the plateau edge into the clouds */
    var zf=.6*R+30*s, top=4850*s, wfY=top/2;
    var wf=[
      K.part(K.plane(420*s,top), [.55,.9,.88], {pos:[0,wfY,zf]}),
      K.part(K.plane(260*s,top), [.8,1.05,1.02], {pos:[(r()-.5)*40*s,wfY,zf+6*s]}),
      K.part(K.plane(120*s,top), [1.5,1.7,1.6], {pos:[(r()-.5)*40*s,wfY,zf+12*s]})
    ];
    var water=K.mesh(wf, r, true);
    g.add(water);

    /* mist cloud at the base: up to 160 additive points */
    var N=160, pos=new Float32Array(N*3), col=new Float32Array(N*3);
    for (var j=0;j<N;j++){
      var a=r()*Math.PI*2, d=Math.sqrt(r())*1200*s;
      pos[j*3]=Math.cos(a)*d; pos[j*3+1]=30*s+r()*380*s; pos[j*3+2]=zf+Math.sin(a)*d*.6;
      var b=.8+.4*r();
      col[j*3]=b*.82; col[j*3+1]=b*.96; col[j*3+2]=b*.95;
    }
    var mg=new T.BufferGeometry();
    mg.setAttribute('position', new T.BufferAttribute(pos,3));
    mg.setAttribute('color', new T.BufferAttribute(col,3));
    var mist=new T.Points(mg, new T.PointsMaterial({size:150*s, sizeAttenuation:true, vertexColors:true, transparent:true, opacity:.85, depthWrite:false, blending:T.AdditiveBlending}));
    g.add(mist);

    /* gentle sway on the water and drift on the mist */
    g.userData.update=function(t){
      water.rotation.z=.015*Math.sin(t*1.7);
      water.scale.x=1+.025*Math.sin(t*2.3);
      mist.rotation.y=t*.03;
    };
    return g;
  } });
})();
