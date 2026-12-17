(function(){ var K=SkyPropKit;
SkyProps.push({ id:'temple', cat:'island', size:900, build:function(T, r){
  var P=K.PAL, s=0.92+r()*0.16, R=270*s, depth=540*s, D=R*0.12+depth;
  var warm=[.9,.8,.74], warmDark=[.72,.6,.62], cream=P.cream;
  var pw=R*0.62, y0=36*s, az=R*0.02;
  var lit=[], glow=[];

  /* floating island base (top at y=0), lifted by D later so the origin sits at the bottom tip */
  K.islandBase(R, depth, r, P.grass, P.stone).forEach(function(p){ lit.push(p); });

  /* stepped plinth */
  var tiers=[[1.0,12,0.30],[0.8,24,0.14],[0.62,36,-0.02]];
  tiers.forEach(function(t,i){
    lit.push(K.part(K.box(pw*t[0], t[1]*s, pw*0.34), i===2?warm:warmDark, {pos:[0,t[1]*s/2,R*t[2]], jitter:.05}));
  });

  /* colonnade: [x in pw units, z in R units, broken flag] */
  var cols=[[-0.36,-0.12,0],[-0.12,-0.12,0],[0.12,-0.12,1],[0.36,-0.12,0],[-0.36,0.06,0],[0.36,0.06,1]];
  cols.forEach(function(c,i){
    var x=c[0]*pw, z=c[1]*R, H=(c[2]?0.58:1)*170*s*(0.94+r()*0.12);
    lit.push(K.part(K.box(20*s,8*s,20*s), warm, {pos:[x,y0+4*s,z], jitter:.04}));
    lit.push(K.part(K.cyl(7*s,8*s,H,8), cream, {pos:[x,y0+8*s+H/2,z], jitter:.05}));
    lit.push(K.part(K.box(18*s,8*s,18*s), warm, {pos:[x,y0+8*s+H+4*s,z], jitter:.04}));
    if(i===0||i===3||i===4){
      lit.push(K.part(K.ico(6*s,0), P.grass, {pos:[x+(r()-.5)*8*s, y0+8*s+H*0.35, z+7*s], scale:[1,.6,1], jitter:.1}));
    }
  });

  /* intact lintel over the left back columns, plus a fallen block on the ground */
  lit.push(K.part(K.box(0.24*pw+24*s, 12*s, 16*s), warm, {pos:[-0.24*pw, y0+8*s+170*s+8*s+6*s, -0.12*R], jitter:.04}));
  lit.push(K.part(K.box(0.4*pw, 12*s, 16*s), warm, {pos:[pw*0.42, 10*s, R*0.2], rot:[0,0.4,0.25], jitter:.04}));

  /* glowing gold altar */
  lit.push(K.part(K.box(44*s,22*s,30*s), warm, {pos:[0,y0+11*s,az], jitter:.04}));
  lit.push(K.part(K.box(50*s,6*s,36*s), P.stone, {pos:[0,y0+25*s,az], jitter:.04}));
  glow.push(K.part(K.cyl(14*s,10*s,8*s,10), P.gold, {pos:[0,y0+32*s,az]}));
  glow.push(K.part(K.torus(20*s,1.8*s,4,10), [1.3,1.05,.62], {pos:[0,y0+29*s,az], rot:[Math.PI/2,0,0]}));

  /* ruined arches: sit on the island top (y=0) */
  function arch(x0,z0,rA,base,broken){
    var n=6, yc=base+56*s;
    lit.push(K.part(K.box(rA*0.34, 56*s, rA*0.5), warm, {pos:[x0-rA, base+28*s, z0], jitter:.04}));
    var hR=broken?30*s:56*s;
    lit.push(K.part(K.box(rA*0.34, hR, rA*0.5), warm, {pos:[x0+rA, base+hR/2, z0], jitter:.04}));
    for(var i=0;i<n;i++){
      if(broken && i>=4) continue;
      var a=(i+0.5)*Math.PI/n;
      lit.push(K.part(K.box(rA*Math.PI/n*1.1, rA*0.26, rA*0.46), warm,
        {pos:[x0+Math.cos(a)*rA, yc+Math.sin(a)*rA, z0], rot:[0,0,a+Math.PI/2], jitter:.05}));
    }
    if(broken){
      lit.push(K.part(K.box(rA*0.3, rA*0.26, rA*0.46), warm, {pos:[x0+rA*0.9, base+6*s, z0+rA*0.8], rot:[0.2,0.5,1.2], jitter:.05}));
    }
  }
  arch(-0.75*pw, -0.1*R, 44*s, 0, true);
  arch(0.9*pw, 0.08*R, 34*s, 0, false);

  /* loose fallen blocks scattered on the island top */
  var spots=[[0.8,-0.5],[-0.9,0.4],[0.5,0.7],[-0.4,-0.7]];
  spots.forEach(function(sp){
    var sz=(14+r()*8)*s;
    lit.push(K.part(K.box(sz, sz*0.7, sz*1.1), warmDark, {pos:[sp[0]*R*0.7+(r()-.5)*10*s, sz*0.35, sp[1]*R*0.7], rot:[0,r()*3,0], jitter:.06}));
  });

  /* ivy: drips over the island rim */
  for(var k=0;k<4;k++){
    var ang=k*Math.PI/2+r()*0.5;
    lit.push(K.part(K.ico(9*s,0), P.grass, {pos:[Math.cos(ang)*R*0.9, -10*s, Math.sin(ang)*R*0.9], scale:[1,1.3,1], jitter:.12}));
  }
  /* ivy on the arch */
  lit.push(K.part(K.ico(7*s,0), P.grass, {pos:[-0.75*pw-30*s, 48*s, -0.1*R+6*s], scale:[1,.6,1], jitter:.1}));

  /* sparkle at top of the bead, bob + spin animated */
  var beadBase=D+y0+50*s;
  var bead=K.mesh([K.part(K.ico(9*s,0), [1.6,1.25,.6], {})], r, true);
  bead.position.set(0, beadBase, az);
  bead.userData.update=function(t){
    bead.position.y=beadBase+Math.sin(t*1.7)*3*s;
    bead.rotation.y=t*0.8;
  };

  var g=new T.Group();
  var m1=K.mesh(lit, r);
  m1.position.y=D; g.add(m1);
  var m2=K.mesh(glow, r, true);
  m2.position.y=D; g.add(m2);
  g.add(bead);
  return g;
}});
})();
