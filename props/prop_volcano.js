(function(){ var K=SkyPropKit;
SkyProps.push({ id:'volcano', cat:'far', size:3500, build:function(T, r){
  var PAL=K.PAL;
  var group=new T.Group();
  /* profile: base r=1400 at y=0, shoulder r=760 at y=1100, crater rim r=260 at y=2200 */
  var H1=1100, H2=1100, RB=1400, RM=760, RT=260, HTOP=H1+H2;
  var violet=[PAL.violet[0]*(0.94+0.1*r()), PAL.violet[1], PAL.violet[2]];
  var rose=[PAL.rose[0], PAL.rose[1]*(0.95+0.08*r()), PAL.rose[2]];

  /* ---- lit parts ---- */
  var lowerGeo=new T.CylinderGeometry(RM, RB, H1, 12, 1, true);
  var upperGeo=new T.CylinderGeometry(RT, RM, H2, 12, 1, true);
  var rimGeo=new T.TorusGeometry(262, 50, 5, 12);
  var lit=[
    K.part(lowerGeo, violet, { pos:[0, H1/2, 0], jitter:.05 }),
    K.part(upperGeo, rose, { pos:[0, H1+H2/2, 0], jitter:.05 }),
    K.part(rimGeo, PAL.cream, { pos:[0, HTOP-20, 0], rot:[Math.PI/2, 0, 0], jitter:.03 })
  ];
  /* two chunky foothill rocks at the base */
  var rockA=K.rock(180, r, .35), rockB=K.rock(140, r, .35);
  lit.push(K.part(rockA, PAL.grass, { pos:[900, 60, 180], scale:[1, .55, 1], rot:[0, r()*Math.PI, 0], jitter:.06 }));
  lit.push(K.part(rockB, PAL.teal, { pos:[-1050, 50, -320], scale:[1, .6, 1], rot:[0, r()*Math.PI, 0], jitter:.06 }));
  var litMesh=K.mesh(lit, r);
  group.add(litMesh);

  /* ---- glow parts: crater pool + lava ribbon down the +X flank ---- */
  var slopeAng=Math.atan2(RM-RT, H2);              /* lean of upper slope */
  var slopeLen=Math.sqrt((RM-RT)*(RM-RT)+H2*H2);
  var glowCol=[1.55, 1.1, .72];                     /* gold-peach, >1 for bloom */
  var lavaIn=[1.9, 1.0, .5], lavaOut=[1.0, .45, .3];
  var glow=[
    K.part(K.cyl(200, 200, 30, 12), glowCol, { pos:[0, HTOP-22, 0], jitter:.05 }),
    K.part(K.box(60, slopeLen*.84, 22), lavaIn, { pos:[525, H1+H2/2, 0], rot:[0, 0, slopeAng], jitter:.06 }),
    K.part(K.box(110, slopeLen*.9, 14), lavaOut, { pos:[520, H1+H2/2, 0], rot:[0, 0, slopeAng], jitter:.04 })
  ];
  var glowMesh=K.mesh(glow, r, true);
  group.add(glowMesh);

  /* ---- smoke: cream/lilac low-poly puffs rising from the crater ---- */
  var smokeCol=[.96, .9, .98];
  var puffs=[];
  var NP=7;
  for (var i=0;i<NP;i++){
    var t=i/(NP-1);
    var rad=170+r()*110 - t*40;
    puffs.push(K.part(K.ico(rad, 0), smokeCol, {
      pos:[ t*160 + (r()-.5)*90, HTOP+60+t*620 + (r()-.5)*60, (r()-.5)*120 ],
      scale:[1, .82+r()*.2, 1], jitter:.04 }));
  }
  var smoke=K.mesh(puffs, r);
  smoke.userData.update=function(tm){
    smoke.position.y=Math.sin(tm*.35)*28;
    smoke.position.x=Math.sin(tm*.21)*45;
    smoke.rotation.y=tm*.04;
  };
  group.add(smoke);

  /* ---- embers: additive gold points drifting up from the crater ---- */
  var NE=48, ePos=new Float32Array(NE*3), eCol=new Float32Array(NE*3), eBase=new Float32Array(NE*3), eVy=new Float32Array(NE), eSeed=new Float32Array(NE);
  for (var e=0;e<NE;e++){
    var a=r()*Math.PI*2, d=r()*200;
    eBase[e*3]=Math.cos(a)*d; eBase[e*3+1]=HTOP-20; eBase[e*3+2]=Math.sin(a)*d;
    ePos[e*3]=eBase[e*3]; ePos[e*3+1]=eBase[e*3+1]; ePos[e*3+2]=eBase[e*3+2];
    eVy[e]=120+r()*160; eSeed[e]=r()*Math.PI*2;
    var hot=.8+r()*.6;
    eCol[e*3]=1.3*hot; eCol[e*3+1]=.95*hot; eCol[e*3+2]=.5*hot;
  }
  var eGeo=new T.BufferGeometry();
  eGeo.setAttribute('position', new T.BufferAttribute(ePos, 3));
  eGeo.setAttribute('color', new T.BufferAttribute(eCol, 3));
  var eMat=new T.PointsMaterial({ size:34, sizeAttenuation:true, vertexColors:true, transparent:true, opacity:.9, blending:T.AdditiveBlending, depthWrite:false });
  var embers=new T.Points(eGeo, eMat);
  embers.userData.update=function(tm, dt){
    var step=(dt && dt>0 && dt<1) ? dt : 1/60;
    var span=900;
    for (var k=0;k<NE;k++){
      var y=ePos[k*3+1]+eVy[k]*step;
      if (y > eBase[k*3+1]+span) { y=eBase[k*3+1]; }
      ePos[k*3+1]=y;
      ePos[k*3]=eBase[k*3]+Math.sin(tm*1.6+eSeed[k])*30;
      ePos[k*3+2]=eBase[k*3+2]+Math.cos(tm*1.3+eSeed[k])*30;
    }
    eGeo.attributes.position.needsUpdate=true;
  };
  group.add(embers);

  group.scale.setScalar(.92+.16*r());
  group.rotation.y=(r()-.5)*.6;
  return group;
}});
})();
