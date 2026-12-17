(function(){ var K=SkyPropKit;
  /* Slender white stone bell tower on a small rock, ringed by 8 golden bells
     hovering in a rising spiral. Each bell sways and bobs via userData.update. */
  SkyProps.push({ id:'bells', cat:'hero', size:1500, build:function(T, r){
    var P=K.PAL, root=new T.Group();
    var rock=K.rock(150, r, .3);
    var stone=[K.part(rock, P.stone, {pos:[0,67,0], scale:[1,.45,1], jitter:.1})];
    var glow=[];
    var y=120, tp=[];
    function drum(rb, rt, h, col, seg){ tp.push(K.part(K.cyl(rt, rb, h, seg||8), col, {pos:[0,y+h/2,0], jitter:.05})); y+=h; }
    drum(64, 56, 380, P.stone);
    tp.push(K.part(K.cyl(66, 66, 14, 8), P.cream, {pos:[0,y,0]}));
    drum(56, 46, 300, P.stone);
    tp.push(K.part(K.cyl(50, 50, 12, 8), P.cream, {pos:[0,y,0]}));
    drum(46, 46, 170, P.cream);
    /* roof and spire */
    tp.push(K.part(K.cone(58, 200, 8), P.violet, {pos:[0,y+100,0], jitter:.05}));
    tp.push(K.part(K.cone(9, 300, 6), P.gold, {pos:[0,y+200+150,0]}));
    /* glowing belfry openings on four faces */
    var ay=y-85;
    glow.push(K.part(K.box(14,60,3), [1.8,1.45,.86], {pos:[0,ay,47]}));
    glow.push(K.part(K.box(14,60,3), [1.8,1.45,.86], {pos:[0,ay,-47]}));
    glow.push(K.part(K.box(3,60,14), [1.8,1.45,.86], {pos:[47,ay,0]}));
    glow.push(K.part(K.box(3,60,14), [1.8,1.45,.86], {pos:[-47,ay,0]}));
    glow.push(K.part(K.sphere(12,6,4), [1.9,1.6,1.1], {pos:[0,y+200+300+6,0]}));
    root.add(K.mesh(stone, r));
    root.add(K.mesh(tp, r));
    root.add(K.mesh(glow, r, true));

    /* floating bells in a rising spiral */
    var sizes=[30,20,26,17,34,22,28,19], bells=[];
    for (var i=0;i<8;i++){
      var th=i*2.2+r()*.4, rad=130+i*14+r()*20;
      var s=sizes[i]*(.9+r()*.2);
      var pivot=new T.Group();
      pivot.position.set(Math.cos(th)*rad, 300+i*105+r()*30, Math.sin(th)*rad);
      var body=[
        K.part(K.cyl(.55*s, s, 2*s, 7), P.gold, {jitter:.06}),
        K.part(K.sphere(.5*s, 6, 3), P.gold, {pos:[0,s,0], jitter:.05})
      ];
      var clap=[K.part(K.sphere(.18*s, 5, 3), [1.9,1.5,.8], {pos:[0,-.6*s,0]})];
      pivot.add(K.mesh(body, r));
      pivot.add(K.mesh(clap, r, true));
      root.add(pivot);
      bells.push({ g:pivot, y0:pivot.position.y, ph:r()*6.283, sp:.6+r()*.5, amp:.12+r()*.08 });
    }
    root.userData.update = function(t){
      for (var j=0;j<bells.length;j++){
        var b=bells[j];
        b.g.rotation.z = Math.sin(t*b.sp+b.ph)*b.amp;
        b.g.rotation.x = Math.sin(t*b.sp*.7+b.ph*1.3)*b.amp*.5;
        b.g.position.y = b.y0 + Math.sin(t*b.sp*.8+b.ph)*4;
      }
    };
    return root;
  }});
})();
