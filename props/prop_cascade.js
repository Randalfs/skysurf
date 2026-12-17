(function(){ var K=SkyPropKit;
  SkyProps.push({ id:'cascade', cat:'island', size:1200, build:function(T, r){
    var lit=[], glow=[], P=K.PAL, TAU=Math.PI*2;
    var PI_2=Math.PI/2;
    function jc(c,j){ return [c[0]*(1+(r()-.5)*j), c[1]*(1+(r()-.5)*j), c[2]*(1+(r()-.5)*j)]; }

    /* stepped rocky cliffs: each tier is a short cylinder, stacked and narrowing upward */
    var tiers=[
      { rt:470, rb:490, y0:180, h:260, seg:9, col:[.8,.72,.78] },
      { rt:360, rb:390, y0:440, h:220, seg:9, col:[.92,.64,.68] },
      { rt:240, rb:270, y0:660, h:190, seg:8, col:[1,.74,.62] }
    ];
    tiers.forEach(function(t){
      var j=(r()-.5)*.1;
      lit.push(K.part(new T.CylinderGeometry(t.rt, t.rb, t.h, t.seg), jc(t.col,.1), { pos:[0, t.y0+t.h/2, 0], rot:[0, j, 0], jitter:.1 }));
    });
    /* grassy plateau cap */
    lit.push(K.part(new T.CylinderGeometry(190, 200, 30, 8), jc(P.grass,.12), { pos:[0, 865, 0], jitter:.1 }));
    /* tapering underside, apex at y=0 */
    lit.push(K.part(new T.ConeGeometry(470, 180, 9), jc([.56,.46,.7],.12), { pos:[0, 90, 0], rot:[Math.PI,0,0], jitter:.12 }));

    /* two boulders on the lower ledge (ring between r=390 and r=470 at y=440) */
    for (var b=0;b<2;b++){
      var ba=r()*TAU, bd=420+(r()-.5)*30;
      lit.push(K.part(K.rock(55+r()*20, r, .4), jc(P.stone,.1), { pos:[Math.cos(ba)*bd, 455, Math.sin(ba)*bd], rot:[r()*.5, r()*TAU, 0], jitter:.1 }));
    }

    /* pine-like cone trees on the plateau: two stacked cones each */
    var trees=6;
    for (var i=0;i<trees;i++){
      var a=r()*TAU, d=30+r()*125, tx=Math.cos(a)*d, tz=Math.sin(a)*d, sc=.85+r()*.35;
      lit.push(K.part(new T.ConeGeometry(34*sc, 120*sc, 6), jc([.42,.72,.6],.12), { pos:[tx, 880+60*sc, tz], jitter:.1 }));
      lit.push(K.part(new T.ConeGeometry(22*sc, 90*sc, 6), jc([.6,.86,.76],.12), { pos:[tx, 980+45*sc, tz], jitter:.1 }));
    }

    /* glowing waterfall ribbons, stepped down the cliff faces */
    function ribbon(w, h, cy, z, x, col){
      glow.push(K.part(new T.PlaneGeometry(w, h, 1, 1), col, { pos:[x, cy, z] }));
    }
    var seg=[
      { w:74, h:190, cy:755, z:250 },
      { w:64, h:230, cy:550, z:372 },
      { w:58, h:420, cy:230, z:478 }
    ];
    var wcol=[.86,1.12,1.1], wcolHi=[1.15,1.38,1.34];
    seg.forEach(function(s){
      ribbon(s.w, s.h, s.cy, s.z, 0, wcol);
      ribbon(s.w*.4, s.h*.96, s.cy, s.z+4, -s.w*.22, wcolHi);
    });

    /* soft mist: points drifting along the falls and pooling at the base */
    var N=150, mp=[], mc=[];
    for (var k=0;k<N;k++){
      var br=.7+r()*.5;
      if (k<95){
        var sg=seg[k%3];
        mp.push((r()-.5)*sg.w*1.6, sg.cy+(r()-.5)*sg.h*.95, sg.z+r()*34-6);
        mc.push(wcol[0]*br, wcol[1]*br, wcol[2]*br);
      } else {
        mp.push((r()-.5)*300, r()*110, 470+r()*150-20);
        mc.push(wcol[0]*br*.85, wcol[1]*br*.85, wcol[2]*br*.85);
      }
    }
    var mg=new T.BufferGeometry();
    mg.setAttribute('position', new T.Float32BufferAttribute(mp, 3));
    mg.setAttribute('color', new T.Float32BufferAttribute(mc, 3));
    var mat=new T.PointsMaterial({ size:34, vertexColors:true, transparent:true, opacity:.55, blending:T.AdditiveBlending, depthWrite:false, sizeAttenuation:true });
    var mist=new T.Points(mg, mat);
    mist.frustumCulled=true;
    mist.userData.update=function(t){ mist.position.y=Math.sin(t*1.7)*6; };

    var g=new T.Group();
    g.add(K.mesh(lit, r));
    g.add(K.mesh(glow, r, true));
    g.add(mist);
    return g;
  } });
})();
