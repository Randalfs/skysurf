(function(){ var K=SkyPropKit;
  (window.AndesProps=window.AndesProps||[]).push({ id:'andes_terraces', cat:'hero', size:1800, build:function(T, r){
    var parts=[], glow=[];
    var H=300, N=5, DEP=420, STEP=180;
    for (var i=0;i<N;i++){
      var w=(1200-i*130)*(1+(r()-.5)*.08);      /* wall width shrinks going up the hill */
      var zc=-i*STEP, xo=(r()-.5)*60, fz=zc+DEP/2; /* fz = front face z */
      var wallH=H*.95, sc=1-i*.04;
      /* retaining wall: warm grey ashlar, slightly darker higher up */
      parts.push(K.part(K.box(w,wallH,DEP),[.42*sc,.4*sc,.36*sc],{pos:[xo,i*H+wallH/2,zc],jitter:.12}));
      /* horizontal ashlar courses */
      for (var s=1;s<=3;s++) parts.push(K.part(K.box(w*.99,6,4),[.26,.25,.23],{pos:[xo,i*H+s*wallH/4,fz+2]}));
      /* bright grass slab on top of each step */
      parts.push(K.part(K.box(w*1.04,14,DEP*1.04),[.28,.5,.14],{pos:[xo,i*H+wallH+7,zc+4],jitter:.1}));
      /* glowing carved rune strip on the wall face */
      glow.push(K.part(K.box(w*.12,8,3),[.3,1.6,1.4],{pos:[xo,i*H+wallH*.5,fz+3]}));
      /* grass tufts along the step */
      for (var t=0;t<3;t++){
        var th=40+r()*30;
        parts.push(K.part(K.cone(14+r()*8,th,6),[.35,.6,.16],{pos:[xo+(r()-.5)*w*.8,i*H+wallH+14+th/2,zc+(r()-.5)*DEP*.6],rot:[(r()-.5)*.3,0,(r()-.5)*.3],jitter:.15}));
      }
      /* a couple of bushes per step */
      for (var b=0;b<2;b++){
        var br=55+r()*40;
        parts.push(K.part(K.ico(br,0),b?[.12,.38,.14]:[.06,.2,.08],{pos:[xo+(r()-.5)*w*.7,i*H+wallH+14+br*.6,zc+(r()-.5)*DEP*.5],scale:[1,.75,1],jitter:.15}));
      }
    }
    /* stone stair running up the front of the terraces: 4 steps per level */
    for (var L=0;L<N;L++) for (var k=0;k<4;k++){
      parts.push(K.part(K.box(130,75,60),[.62,.58,.5],{pos:[150-k*30+(r()-.5)*20,L*H+k*75+37.5,-L*STEP+240],jitter:.1}));
    }
    var g=new T.Group();
    g.add(K.mesh(parts,r));
    g.add(K.mesh(glow,r,true));
    return g;
  }});
})();
