(function(){ var K=SkyPropKit;
SkyProps.push({ id:'crystals', cat:'far', size:4000, build:function(T, r){
  var P=K.PAL, up=new T.Vector3(0,1,0), TWO_PI=Math.PI*2;
  var rockR=440+r()*70, rockY=430;
  var lit=[], glow=[], shards=[];

  /* floating rock: lumpy top, tapering underside spike */
  lit.push(K.part(K.rock(rockR, r, .26), [.78,.7,.72], {pos:[0,rockY,0], scale:[1,.8,1], jitter:.1}));
  lit.push(K.part(K.cone(rockR*.7, rockY, 8), [.6,.52,.6], {pos:[0,rockY/2,0], rot:[Math.PI,0,0], jitter:.12}));

  /* shared unit geometries, scaled per crystal */
  var prismG=K.cyl(1,1,1,6), tipG=K.cone(1,1,6), coreG=K.octa(1);
  var cols=[P.violet, P.rose, P.teal, P.gold];
  var n=11+Math.floor(r()*4);

  for (var i=0;i<n;i++){
    var ang=r()*TWO_PI, dist=Math.sqrt(r())*rockR*.6;
    var bx=Math.cos(ang)*dist, bz=Math.sin(ang)*dist;
    var surf=rockY+rockR*.8*Math.sqrt(Math.max(0,1-(dist/rockR)*(dist/rockR)));
    var base=[bx, surf-20, bz];

    var w=36+r()*52;
    var H=(900+r()*1800)*(1.1-dist/rockR*.4);
    var hb=H*.7, ht=H*.3;

    /* lean outward from the cluster centre, a little random */
    var L=.1+r()*.22, phi=ang+(r()-.5)*.5;
    var axis=new T.Vector3(Math.sin(L)*Math.cos(phi), Math.cos(L), Math.sin(L)*Math.sin(phi)).normalize();
    var q=new T.Quaternion().setFromUnitVectors(up, axis);
    q.multiply(new T.Quaternion().setFromAxisAngle(up, r()*TWO_PI));
    var e=new T.Euler().setFromQuaternion(q);
    var rot=[e.x,e.y,e.z];

    var c=cols[Math.floor(r()*cols.length)];
    var c1=[base[0]+axis.x*hb/2, base[1]+axis.y*hb/2, base[2]+axis.z*hb/2];
    var c2=[base[0]+axis.x*(hb+ht/2), base[1]+axis.y*(hb+ht/2), base[2]+axis.z*(hb+ht/2)];
    lit.push(K.part(prismG, c, {pos:c1, rot:rot, scale:[w,hb,w], jitter:.07}));
    /* glowing pointed tip */
    glow.push(K.part(tipG, [c[0]*1.25, c[1]*1.25, c[2]*1.25], {pos:c2, rot:rot, scale:[w,ht,w], jitter:.06}));

    /* glowing inclusion bulging out of the mid-section */
    var m=[base[0]+axis.x*hb*.45, base[1]+axis.y*hb*.45, base[2]+axis.z*hb*.45];
    glow.push(K.part(coreG, [1.6,1.4,.9], {pos:m, rot:rot, scale:[w*.95,w*1.4,w*.95]}));
  }

  /* orbiting shard fragments around a pivot above the cluster */
  var sn=5;
  for (var s=0;s<sn;s++){
    var a=s/sn*TWO_PI+r()*.4, R=950+r()*400, y=(r()-.5)*600;
    var sz=45+r()*40;
    shards.push(K.part(coreG, cols[s%cols.length].map(function(v){return v*1.4;}),
      {pos:[Math.cos(a)*R, y, Math.sin(a)*R], rot:[r()*3,r()*3,r()*3], scale:[sz,sz*2.4,sz]}));
  }

  var group=new T.Group();
  group.add(K.mesh(lit, r, false));
  group.add(K.mesh(glow, r, true));

  var pivot=new T.Group();
  pivot.position.set(0, 1700, 0);
  pivot.add(K.mesh(shards, r, true));
  pivot.userData.update=function(t){ pivot.rotation.y=t*.05; };
  group.add(pivot);
  return group;
} });
})();
