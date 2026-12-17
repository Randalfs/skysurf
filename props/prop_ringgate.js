(function(){ var K=SkyPropKit;
  SkyProps.push({ id:'ringgate', cat:'hero', size:2500, build:function(T, r){
    var P=K.PAL, G=new T.Group();
    var Rr=1100, bh=200, bw=430, bd=130, Ro=1230, N=14, cy=Rr;
    var ph=r()*Math.PI*2;
    var TAU=Math.PI*2;

    /* floating plinth, top surface at y=0 */
    var plinth=K.mesh(K.islandBase(520, 380, r, P.stone, P.violet), r);
    G.add(plinth);

    /* segmented stone ring (lit), centred at (0,cy,0) */
    var blocks=[], glyphs=[], i, a, c, s;
    for (i=0;i<N;i++){
      a=i/N*TAU; c=Math.cos(a); s=Math.sin(a);
      blocks.push(K.part(K.box(bw, bh, bd), (i%2)?P.cream:P.stone, { pos:[c*Rr, s*Rr, 0], rot:[0,0,a+Math.PI/2], jitter:.08 }));
      /* carved glowing gold glyph block on the front face */
      var gw=bw*(.3+.15*r());
      glyphs.push(K.part(K.box(gw, bh*.5, 22), [1.6,1.3,.77], { pos:[c*Rr, s*Rr, bd/2+8], rot:[0,0,a+Math.PI/2], jitter:.1 }));
    }
    var ring=K.mesh(blocks, r);
    ring.position.set(0, cy, 0);
    G.add(ring);

    /* glow parts: glyphs, crown, portal disc (violet rim, gold core) */
    var glow=glyphs.slice();
    glow.push(K.part(K.octa(90), [1.6,1.3,.77], { pos:[0, Rr+bh/2+70, 0], scale:[1,1.4,1] }));
    glow.push(K.part(new T.CircleGeometry(980, 28), [.54*1.4,.44*1.4,.82*1.4], { pos:[0,0,-6] }));
    glow.push(K.part(new T.CircleGeometry(640, 28), [1.9,1.6,1.0], { pos:[0,0,4] }));
    var glowMesh=K.mesh(glow, r, true);
    glowMesh.position.set(0, cy, 0);
    G.add(glowMesh);

    /* outer rotating ring A: spins about its normal, with radial nubs so the spin reads */
    var ringAParts=[K.part(K.torus(Ro, 26, 4, 24), [1,.82,.48], {})], nub=6;
    for (i=0;i<nub;i++){
      a=i/nub*TAU; c=Math.cos(a); s=Math.sin(a);
      ringAParts.push(K.part(K.box(60,60,40), P.violet, { pos:[c*Ro, s*Ro, 0], rot:[0,0,a] }));
    }
    var ringA=K.mesh(ringAParts, r);
    ringA.position.set(0, cy, 0);
    ringA.userData.update=function(t){ ringA.rotation.z=ph+t*0.35; };
    G.add(ringA);

    /* outer rotating ring B: tilted, tumbling about its own vertical diameter */
    var ringB=K.mesh([K.part(K.torus(Ro*1.02, 22, 4, 24), P.violet, {})], r);
    ringB.position.set(0, cy, 0);
    ringB.userData.update=function(t){ ringB.rotation.x=1.0; ringB.rotation.y=ph+t*0.5; };
    G.add(ringB);

    /* small floating rune stones orbiting the base */
    var runes=[], RN=5;
    for (i=0;i<RN;i++){
      a=r()*TAU; var rad=1500+r()*250, h=300+r()*1500, sc=60+r()*50;
      var col=(i%2)?P.peach:P.violet;
      runes.push(K.part(K.ico(1,0), col, { pos:[Math.cos(a)*rad, h, Math.sin(a)*rad], rot:[r()*3,r()*3,0], scale:sc, jitter:.1 }));
    }
    var runeMesh=K.mesh(runes, r);
    runeMesh.userData.update=function(t){ runeMesh.rotation.y=t*0.1; runeMesh.position.y=Math.sin(t*0.7)*25; };
    G.add(runeMesh);

    return G;
  } });
})();
