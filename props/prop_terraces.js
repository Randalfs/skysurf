/* Hanging-garden floating island: 5 stepped circular terraces with stone walls,
   rounded shrubs, little stairs, a central teal fountain and vines draping below. */
(function(){ var K=SkyPropKit;
  SkyProps.push({ id:'terraces', cat:'hero', size:1800, build:function(T, r){
    var P=K.PAL, parts=[], glow=[];
    var D=600, H=170, NT=5, R0=520, DR=70, topY=D+NT*H;
    function R(i){ return R0-i*DR; }
    function base(i){ return D+i*H; }
    function ang(){ return r()*Math.PI*2; }

    /* underside: rocky cone, apex pointing down, y=0 at the tip */
    parts.push(K.part(K.cone(R0, D, 10), P.stone, { pos:[0, D/2, 0], rot:[Math.PI, 0, 0], jitter:.14 }));

    for (var i=0; i<NT; i++) {
      var Ri=R(i), b=base(i), last=(i===NT-1);
      /* stone retaining wall (open cylinder, tapered slightly toward the top) */
      parts.push(K.part(new T.CylinderGeometry(Ri*.97, Ri, H, 10, 1, true), i%2 ? P.stone : [.84,.76,.76], { pos:[0, b+H/2, 0], jitter:.06 }));
      /* grassy terrace floor */
      var floor=new T.CircleGeometry(Ri*.97, 10); floor.rotateX(-Math.PI/2);
      parts.push(K.part(floor, P.grass, { pos:[0, b+H+1, 0], jitter:.08 }));

      /* little stone stairs climbing the front of the wall */
      if (!last) for (var k=0; k<3; k++) {
        parts.push(K.part(K.box(56, 56, 24), P.cream, { pos:[-36+k*36, b+28+k*52, Ri*.985+8], jitter:.05 }));
      }

      /* rounded shrubs, spilling over the wall edge; rose blooms on top */
      var nS=3;
      for (var s=0; s<nS; s++) {
        var a=ang();
        var rad = last ? Ri*(.45+r()*.35) : (Ri+R(i+1))/2 + (r()-.5)*30;
        var sr = 46 + r()*30;
        var sx=Math.sin(a)*rad, sz=Math.cos(a)*rad, sy=b+H+sr*.45;
        parts.push(K.part(K.ico(sr, 0), r()<.5 ? P.grass : P.teal, { pos:[sx, sy, sz], scale:[1, .8+r()*.2, 1], jitter:.1 }));
        if (s<2) parts.push(K.part(K.octa(9+r()*6), P.rose, { pos:[sx+(r()-.5)*sr, sy+sr*.6, sz+(r()-.5)*sr], jitter:.1 }));
      }

      /* warm lantern glowing on the wall */
      var la=ang();
      glow.push(K.part(K.octa(14), [1.9, 1.45, .8], { pos:[Math.sin(la)*(Ri+10), b+120, Math.cos(la)*(Ri+10)] }));
    }

    /* central fountain on the top terrace */
    parts.push(K.part(K.cyl(120, 112, 34, 10), P.stone, { pos:[0, topY+17, 0], jitter:.06 }));   /* basin rim */
    parts.push(K.part(K.cyl(34, 46, 64, 8), P.cream, { pos:[0, topY+36, 0], jitter:.05 }));       /* pedestal */
    var pool=new T.CircleGeometry(108, 10); pool.rotateX(-Math.PI/2);
    glow.push(K.part(pool, [.55, 1.5, 1.45], { pos:[0, topY+36.5, 0] }));                          /* teal water */
    glow.push(K.part(new T.CylinderGeometry(5, 12, 130, 6, 1, true), [.6, 1.6, 1.55], { pos:[0, topY+68+65, 0] })); /* spout */
    glow.push(K.part(K.octa(24), [.7, 1.7, 1.6], { pos:[0, topY+68+130+12, 0] }));                 /* glowing orb */

    /* vines draping from the underside of the island */
    for (var v=0; v<6; v++) {
      var va=(v/6)*Math.PI*2 + r()*.4, L=230+r()*150, rv=R0-20;
      var vx=Math.sin(va)*rv, vz=Math.cos(va)*rv, vy=D-10-L/2;
      parts.push(K.part(new T.CylinderGeometry(4, 2.5, L, 4, 1, true), [.45, .7, .45], { pos:[vx, vy, vz], rot:[(r()-.5)*.2, 0, (r()-.5)*.2], jitter:.1 }));
      parts.push(K.part(K.ico(20, 0), P.teal, { pos:[vx, D-10-L, vz], jitter:.1 }));
    }

    var g=new T.Group();
    g.add(K.mesh(parts, r));
    g.add(K.mesh(glow, r, true));
    return g;
  } });
})();
