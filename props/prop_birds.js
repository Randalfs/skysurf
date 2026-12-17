(function(){ var K=SkyPropKit;
  /* V-formation flock of stylised low-poly birds. One shared body and wing geometry per colour variant,
     cloned per bird (clones share geometry and material). Each bird has its own wing pivots so wings flap
     with phase offsets. ~64 tris per bird, 16 birds = ~1024 tris. */
  SkyProps.push({ id:'birds', cat:'sky', size:600, build:function(T, r){
    var PAL=K.PAL;
    var BODY_COLS=[PAL.cream, [1, .9, .8]];
    var WING_COLS=[PAL.rose, [.98, .62, .7], [1, .78, .7]];

    /* body: squashed octahedron fuselage + small head, bird faces +Z (unit space, scaled per bird) */
    var bodyMeshes=BODY_COLS.map(function(c){
      return K.mesh([
        K.part(K.octa(1), c, { pos:[0,0,0], scale:[.6,.55,2.2], jitter:.04 }),
        K.part(K.octa(1), c, { pos:[0,.12,2.05], scale:[.42,.4,.5], jitter:.04 })
      ], r);
    });

    /* folded-wing silhouette: inner arm + outer tip, hinge at origin, extends +X (left wing is mirrored) */
    var wingMeshes=WING_COLS.map(function(c){
      return K.mesh([
        K.part(K.box(3.2,.12,1.0), c, { pos:[1.7,0,0], jitter:.05 }),
        K.part(K.box(2.6,.08,.7), c, { pos:[4.7,.02,-.25], rot:[0,0,-.12], jitter:.05 })
      ], r);
    });

    /* formation: leader at index 0, then V arms out behind it */
    var N=16, pts=[];
    for (var i=0;i<N;i++){
      var k=Math.ceil(i/2), side=(i%2)?1:-1;
      pts.push([
        side*k*42 + (r()-.5)*12,
        -k*7 + (r()-.5)*8,
        -k*34 + (r()-.5)*12
      ]);
    }
    /* centre the flock on the origin (sky prop: origin = centre of mass) */
    var mx=0,my=0,mz=0; pts.forEach(function(p){ mx+=p[0]; my+=p[1]; mz+=p[2]; });
    mx/=N; my/=N; mz/=N;

    var root=new T.Group(), birds=[];
    for (var j=0;j<N;j++){
      var p=pts[j];
      var bird=new T.Group();
      bird.position.set(p[0]-mx, p[1]-my, p[2]-mz);
      bird.scale.setScalar(9*(.9+.2*r()));
      bird.rotation.y=(r()-.5)*.15;

      var bv=(r()*2)|0, wv=(r()*3)|0;
      bird.add(bodyMeshes[bv].clone());

      var wl=new T.Group(), wr=new T.Group();
      wl.position.set(0,.05,.5); wr.position.set(0,.05,.5);
      var wrMesh=wingMeshes[wv].clone();
      var wlMesh=wingMeshes[wv].clone(); wlMesh.scale.x=-1; /* mirrored left wing */
      wr.add(wrMesh); wl.add(wlMesh);
      bird.add(wl, wr);
      root.add(bird);

      birds.push({ g:bird, wl:wl, wr:wr, y0:bird.position.y, ph:r()*6.283, sp:5.5+r()*1.5, bob:.6+r()*.6 });
    }

    /* animation: per-bird wing flap with phase offsets, gentle bob, whole-flock slow drift */
    root.userData.update=function(t){
      for (var i=0;i<birds.length;i++){
        var b=birds[i];
        var f=Math.sin(t*b.sp+b.ph)*.55;
        b.wr.rotation.z=f;
        b.wl.rotation.z=-f;
        b.g.position.y=b.y0+Math.sin(t*1.3+b.ph*.5)*3*b.bob;
      }
      root.rotation.y=Math.sin(t*.15)*.06;
    };
    return root;
  }});
})();
