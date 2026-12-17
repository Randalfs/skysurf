(function(){ var K=SkyPropKit;
  SkyProps.push({ id:'blossom', cat:'island', size:700, build:function(T, r){
    var P=K.PAL, R=160, depth=220, dy=R*.12+depth; /* lift so the underside bottom sits at y=0 */
    var lit=[], glow=[];
    function add(arr, geo, col, pos, rot, scale, jit){
      arr.push(K.part(geo, col, { pos:[pos[0], pos[1]+dy, pos[2]], rot:rot||[0,0,0], scale:scale==null?1:scale, jitter:jit||0 }));
    }
    /* floating islet base (top at dy, underside tapers to y=0) */
    K.islandBase(R, depth, r, P.grass, P.stone).forEach(function(p){ p.pos[1]+=dy; lit.push(p); });

    /* twisted trunk: four faceted segments, offset and tilted for a gnarled look */
    var trunk=[.5,.34,.46];
    for(var i=0;i<4;i++){
      var rt=20-i*3.5, rb=rt+4, ox=(i%2?1:-1)*(7+r()*5), oz=(r()-.5)*10;
      add(lit, K.cyl(rt, rb, 92, 6), trunk, [ox, 46+i*86, oz], [(r()-.5)*.2, (r()-.5)*.6, (i%2?1:-1)*.12], 1, .08);
    }
    /* two main branches holding the canopy */
    add(lit, K.cyl(6, 9, 90, 5), trunk, [27, 296, 0], [0, 0, -.64], 1, .08);
    add(lit, K.cyl(5, 8, 80, 5), trunk, [-22, 284, 8], [0, 0, .58], 1, .08);

    /* cloud-like canopy: faceted rock blobs in pink tones */
    var blobs=[[0,370,0,105],[-70,340,30,80],[65,345,-20,85],[20,425,40,78],[-40,410,-50,72],[80,400,50,66],[-85,395,-30,62]];
    var pinks=[[1,.62,.74],[1,.78,.86],[1,.7,.78]];
    blobs.forEach(function(b){
      var s=b[3]*(.92+r()*.16), c=pinks[Math.floor(r()*pinks.length)%3];
      add(lit, K.rock(s, r, .32), c, [b[0]+(r()-.5)*12, b[1], b[2]+(r()-.5)*12], [0,0,0], 1, .1);
    });

    /* stone lantern at the islet edge */
    var lx=-60, lz=55;
    add(lit, K.cyl(12, 16, 22, 8), P.stone, [lx, 11, lz], null, 1, .06);
    add(lit, K.cyl(5, 6, 46, 6), P.stone, [lx, 45, lz], null, 1, .06);
    add(lit, K.cone(22, 22, 4), P.deepViolet, [lx, 118, lz], [0, Math.PI/4, 0], 1, .05);
    add(lit, K.box(24, 6, 24), P.stone, [lx, 80, lz], null, 1, .04);
    /* glowing lantern box */
    add(glow, K.box(18, 24, 18), [1.9, 1.5, .9], [lx, 92, lz], null, 1, .05);

    var g=new T.Group();
    g.add(K.mesh(lit, r));
    g.add(K.mesh(glow, r, true));

    /* drifting petals: small additive point cloud */
    var N=60, pos=new Float32Array(N*3), col=new Float32Array(N*3);
    for(var k=0;k<N;k++){
      var a=r()*Math.PI*2, rad=60+r()*170;
      pos[k*3]=Math.cos(a)*rad; pos[k*3+1]=dy+160+r()*380; pos[k*3+2]=Math.sin(a)*rad;
      var c=pinks[k%3];
      col[k*3]=c[0]*1.25; col[k*3+1]=c[1]*1.15; col[k*3+2]=c[2]*1.15;
    }
    var pg=new T.BufferGeometry();
    pg.setAttribute('position', new T.BufferAttribute(pos, 3));
    pg.setAttribute('color', new T.BufferAttribute(col, 3));
    var pts=new T.Points(pg, new T.PointsMaterial({ size:7, vertexColors:true, transparent:true, opacity:.9, blending:T.AdditiveBlending, depthWrite:false, sizeAttenuation:true }));
    g.add(pts);

    /* gentle idle motion: petals swirl slowly, no allocations */
    g.userData.update=function(t, dt){ pts.rotation.y += dt*.12; };
    return g;
  } });
})();
