(function(){ var K=SkyPropKit, P=K.PAL;
  /* Little-Prince style cluster: 4-6 tiny planetoids, each with one feature, spinning and loosely orbiting. */
  var PASTELS=[[1,.72,.6],[1,.56,.64],[.7,.6,.92],[.8,.7,.95],[.66,.92,.8],[1,.93,.6],[.6,.8,1]];
  function it(g,c,p,s){ return {g:g,c:c,p:p,s:s||[1,1,1]}; }
  /* feature items are built in a local frame: base at origin, +Y is 'up' (away from the planet centre) */
  var FEATURES={
    tree: function(T){ return { lit:[ it(K.cyl(3,4,28,6),[.72,.5,.44],[0,14,0]), it(K.ico(26,0),P.grass,[0,52,0]) ], glow:[] }; },
    house: function(T){ return { lit:[ it(K.box(40,36,40),P.cream,[0,18,0]), it(K.cone(34,28,4),P.rose,[0,50,0]) ],
      glow:[ it(K.box(10,10,2),[1.9,1.5,.7],[0,20,20.5]) ] }; },
    flag: function(T){ return { lit:[ it(K.cyl(2,2,90,5),[.95,.93,.98],[0,45,0]), it(K.box(30,18,1.5),P.rose,[16,78,0]) ],
      glow:[ it(K.sphere(5,5,4),[1.6,1.4,.8],[0,92,0]) ] }; },
    flower: function(T){ return { lit:[ it(K.cyl(2,2,50,5),P.grass,[0,25,0]), it(K.sphere(14,6,4),P.rose,[0,58,0]) ],
      glow:[ it(K.sphere(5,5,4),[1.7,1.4,.5],[0,58,10]) ] }; },
    rocket: function(T){ return { lit:[ it(K.cyl(12,12,60,7),P.cream,[0,60,0]), it(K.cone(12,28,7),P.rose,[0,108,0]),
      it(K.box(4,20,22),P.violet,[13,40,0]), it(K.box(4,20,22),P.violet,[-13,40,0]) ],
      glow:[ it(K.sphere(9,6,4),[1.8,1.2,.5],[0,8,0],[1,1.4,1]) ] }; },
    lantern: function(T){ return { lit:[ it(K.cyl(3,3,30,5),[.35,.3,.45],[0,15,0]) ],
      glow:[ it(K.sphere(12,6,4),[1.8,1.3,.6],[0,42,0]) ] }; }
  };
  var TYPES=['tree','house','flag','flower','rocket','lantern'];

  /* rotate a local item onto the planet surface at polar angle th (rotation about X), base sitting just inside the surface */
  function place(item, th, R){
    var c=Math.cos(th), s=Math.sin(th), p=item.p;
    return K.part(item.g, item.c, { pos:[ p[0], R*.92*c + p[1]*c - p[2]*s, R*.92*s + p[1]*s + p[2]*c ], rot:[th,0,0], scale:item.s });
  }

  SkyProps.push({ id:'microplanets', cat:'sky', size:1000, build:function(T, r){
    var root=new T.Group();
    var n=4+Math.floor(r()*3); /* 4-6 planetoids */
    /* shuffle feature types, take n (first n of a shuffled list; repeats allowed beyond 6 types but n<=6) */
    var order=TYPES.slice();
    for (var j=order.length-1;j>0;j--){ var q=Math.floor(r()*(j+1)); var tmp=order[j]; order[j]=order[q]; order[q]=tmp; }
    var planets=[];

    for (var i=0;i<n;i++){
      var R=95+r()*55;
      var col=PASTELS[Math.floor(r()*PASTELS.length)];
      var feat=FEATURES[order[i]](T);
      var th=.6+r()*1.8;

      var litParts=[ K.part(K.sphere(R,7,5), col, {jitter:.05}) ];
      feat.lit.forEach(function(item){ litParts.push(place(item, th, R)); });
      var glowParts=feat.glow.map(function(item){ return place(item, th, R); });

      var pivot=new T.Group();      /* orbit around the cluster centre */
      var tilt=new T.Group();       /* fixed axial tilt */
      var spin=new T.Group();       /* individual spin */
      tilt.rotation.z=(r()-.5)*.6;
      spin.add(new T.Mesh(K.merge(litParts, r), K.mat()));
      if (glowParts.length) spin.add(K.mesh(glowParts, r, true));
      tilt.add(spin); pivot.add(tilt); root.add(pivot);

      planets.push({
        pivot:pivot, spin:spin,
        ox:180+r()*140, oz:120+r()*100,
        by:(r()-.5)*240,
        orbit:(.05+r()*.07)*(r()<.5?1:-1),
        phase:i*Math.PI*2/n + r()*.6,
        spinSpeed:(.3+r()*.5)*(r()<.5?1:-1)
      });
    }

    /* initial placement */
    planets.forEach(function(p){
      p.pivot.position.set(Math.cos(p.phase)*p.ox, p.by + Math.sin(p.phase*.7)*70, Math.sin(p.phase)*p.oz);
    });

    root.userData.update=function(t,dt){
      for (var k=0;k<planets.length;k++){
        var p=planets[k];
        var a=p.phase + t*p.orbit;
        p.pivot.position.set(Math.cos(a)*p.ox, p.by + Math.sin(a*.7)*70, Math.sin(a)*p.oz);
        p.spin.rotation.y += dt*p.spinSpeed;
      }
    };
    return root;
  }});
})();
