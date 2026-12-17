(function(){ var K=SkyPropKit;
  function trap(bw, tw, h, d){ /* trapezoid prism, base centred on x, extruded along +Z */
    var s=new THREE.Shape(); s.moveTo(-bw/2,0); s.lineTo(bw/2,0); s.lineTo(tw/2,h); s.lineTo(-tw/2,h); s.closePath();
    return new THREE.ExtrudeGeometry(s,{depth:d,bevelEnabled:false});
  }
  var T=THREE;
  (window.AndesProps=window.AndesProps||[]).push({ id:'andes_floating_ruin', cat:'sky', size:800, build:function(T2, r){
    var inner=new T2.Group(), outer=new T2.Group();
    var stone=[.42,.4,.36], dark=[.26,.25,.23], moss=[.16,.32,.1], bright=[.28,.5,.14], earth=[.3,.23,.15];
    var lit=[], glow=[], i, a, rr;

    /* floating earth chunk: grassy top slab (y 360..400) and tapering underside (apex at y=0) */
    lit.push(K.part(K.cyl(260, 245, 40, 12), moss, { pos:[0,380,0], jitter:.12 }));
    lit.push(K.part(K.cone(260, 380, 10), earth, { pos:[0,190,0], rot:[Math.PI,0,0], jitter:.15 }));

    /* Inca ashlar wall fragment on the grass, tapered, with a trapezoid doorway */
    lit.push(K.part(trap(220, 170, 230, 50), stone, { pos:[-40,400,-25], jitter:.1 }));
    lit.push(K.part(trap(70, 50, 110, 12), dark, { pos:[-40,400,25], jitter:.05 }));
    lit.push(K.part(K.box(60, 14, 60), stone, { pos:[-40,520,0], jitter:.08 })); /* lintel block */
    /* broken wall stub */
    lit.push(K.part(K.box(70, 90, 46), stone, { pos:[120,445,-10], rot:[0,0,.08], jitter:.1 }));

    /* small tree rising from the grass */
    lit.push(K.part(K.cyl(6, 11, 130, 6), [.2,.13,.08], { pos:[150,465,30], rot:[0,0,-.1] }));
    lit.push(K.part(K.ico(72, 0), [.12,.38,.14], { pos:[150,620,30], jitter:.2 }));
    lit.push(K.part(K.ico(56, 0), [.35,.6,.16], { pos:[112,672,12], jitter:.2 }));

    /* grass tufts and shrubs */
    for(i=0;i<4;i++){ a=i/4*Math.PI*2+r()*.4; rr=120+r()*110;
      lit.push(K.part(K.cone(10+r()*8, 28+r()*26, 5), bright, { pos:[Math.cos(a)*rr,400+14,Math.sin(a)*rr], rot:[(r()-.5)*.3,0,(r()-.5)*.3], jitter:.2 }));
    }

    /* dangling roots from the underside rim */
    for(i=0;i<5;i++){ a=i/5*Math.PI*2+r()*.5; rr=140+r()*30;
      lit.push(K.part(K.cyl(2.5, .6, 120+r()*60, 4), [.2,.13,.08], { pos:[Math.cos(a)*rr,170,Math.sin(a)*rr], rot:[(r()-.5)*.25,0,(r()-.5)*.25] }));
    }

    /* drifting stones beneath */
    var sp=[[210,-70,120,20],[-230,-140,-60,16],[60,-210,200,24]];
    for(i=0;i<sp.length;i++){
      lit.push(K.part(K.ico(sp[i][3], 0), stone, { pos:[sp[i][0],sp[i][1],sp[i][2]], rot:[r()*3,r()*3,r()*3], scale:[1,.8+r()*.4,1], jitter:.1 }));
    }

    /* spiritual glow: carved rune ring on the wall, doorway lintel line, teal underside rim and tip */
    glow.push(K.part(K.torus(22, 3, 4, 10), [.3,1.6,1.4], { pos:[-40,300,28] }));
    glow.push(K.part(K.box(56, 3, 3), [.3,1.6,1.4], { pos:[-40,425,30] }));
    glow.push(K.part(K.torus(246, 3, 4, 16), [.3,1.6,1.4], { pos:[0,362,0], rot:[Math.PI/2,0,0] }));
    glow.push(K.part(K.ico(16, 0), [.3,1.6,1.4], { pos:[0,-6,0] }));
    for(i=0;i<3;i++){ a=i/3*Math.PI*2+.4; rr=120+r()*30;
      glow.push(K.part(K.octa(7), [.4,1.5,.7], { pos:[Math.cos(a)*rr,210-r()*40,Math.sin(a)*rr] }));
    }

    inner.add(K.mesh(lit, r));
    inner.add(K.mesh(glow, r, true));
    outer.add(inner);

    var base=0;
    outer.userData.update=function(t,dt){
      inner.position.y = base + Math.sin(t*.6)*8;
      inner.rotation.y = Math.sin(t*.15)*.03;
    };
    return outer;
  }});
})();
