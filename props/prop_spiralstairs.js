(function(){ var K=SkyPropKit;
  SkyProps.push({ id:'spiralstairs', cat:'hero', size:2500, build:function(T, r){
    var PAL=K.PAL;
    var N=40, R=250+r()*30, rise=58+r()*4, stepA=0.42;
    var steps=[[],[],[]], posts=[], glowParts=[], archParts=[];
    var i, a, rad, y, topA=0, topY=0, sx, sz, k;

    /* 40 floating stone steps winding up the invisible axis; grouped into 3 interleaved sub-meshes */
    for (i=0;i<N;i++){
      a = i*stepA + (r()-.5)*0.04;
      rad = R + (r()-.5)*16;
      y = i*rise + 10 + (r()-.5)*6;
      sx = Math.sin(a)*rad; sz = Math.cos(a)*rad;
      steps[i%3].push(K.part(K.box(150,14,110), (i%4===0 ? PAL.cream : PAL.stone), { pos:[sx,y,sz], rot:[0,a,0], jitter:.1 }));
      if (i===N-1){ topA=a; topY=y+7; }
    }

    /* gold handrail posts every 5 steps, outside the stair edge, with a glowing lantern on top */
    for (i=4;i<N;i+=5){
      a = i*stepA;
      rad = R + 60 + (r()-.5)*6;
      y = i*rise + 10;
      sx = Math.sin(a)*rad; sz = Math.cos(a)*rad;
      posts.push(K.part(K.box(8,46,8), PAL.gold, { pos:[sx, y+30, sz], rot:[0,a,0], jitter:.05 }));
      glowParts.push(K.part(K.octa(7), [1.6,1.2,.72], { pos:[sx, y+58, sz], rot:[0,a,0] }));
    }

    /* doorway arch at the summit: gold frame (lit) plus warm glowing half-disc inside (glow) */
    var ax = Math.sin(topA)*R, az = Math.cos(topA)*R;
    archParts.push(K.part(new T.TorusGeometry(80, 10, 6, 12, Math.PI), PAL.gold, { pos:[ax, topY, az], rot:[0,topA,0] }));
    glowParts.push(K.part(new T.CircleGeometry(70, 12, 0, Math.PI), [1.5,1.15,.7], { pos:[ax, topY, az], rot:[0,topA,0] }));

    var g = new T.Group();

    /* 3 step sub-meshes: each bobs and drifts on its own phase */
    for (k=0;k<3;k++){
      var m = K.mesh(steps[k], r);
      m.userData.update = (function(mm, ph){ return function(t){
        mm.position.y = Math.sin(t*0.6+ph)*2.2;
        mm.rotation.y = Math.sin(t*0.3+ph)*0.012;
      }; })(m, k*2.1);
      g.add(m);
    }

    g.add(K.mesh(posts.concat(archParts), r));
    g.add(K.mesh(glowParts, r, true));
    return g;
  } });
})();
