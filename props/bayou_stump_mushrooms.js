(function(){ var K=SkyPropKit;
  (window.BayouProps=window.BayouProps||[]).push({ id:'bayou_stump_mushrooms', cat:'island', size:300, build:function(T, r){
    var g=new T.Group();
    var S=0.9+r()*0.2;
    g.scale.setScalar(S);
    g.rotation.y=r()*Math.PI*2;

    var wood=[.2,.13,.09], bark=[.28,.18,.11], moss=[.32,.42,.28], mossDark=[.12,.22,.18];
    var R=70+r()*20, H=120+r()*40;
    var lit=[];
    /* stump body, tapering and rough */
    lit.push(K.part(K.cyl(R*0.82,R,H,8), bark, {pos:[0,H/2,0], jitter:.1}));
    /* exposed pale heartwood ring on top, under the moss */
    lit.push(K.part(K.cyl(R*0.7,R*0.7,3,8), wood, {pos:[0,H+0.5,0], jitter:.05}));
    /* mossy cap draped over the top edge */
    lit.push(K.part(K.sphere(R*1.02,7,3), moss, {pos:[0,H-R*0.25,0], scale:[1,0.2,1], jitter:.12}));
    /* roots spreading into the water */
    for (var i=0;i<4;i++){
      var a=i*Math.PI/2+r()*0.4;
      lit.push(K.part(K.cyl(9,14,R*0.7,5), bark, {pos:[Math.cos(a)*R*0.95,4,Math.sin(a)*R*0.95], rot:[Math.sin(a)*0.5,0,-Math.cos(a)*0.5], jitter:.08}));
    }
    /* moss patches on the trunk */
    for (var m=0;m<5;m++){
      var ma=r()*Math.PI*2, my=H*(0.3+r()*0.5);
      lit.push(K.part(K.sphere(12+r()*6,5,3), mossDark, {pos:[Math.cos(ma)*R*0.9,my,Math.sin(ma)*R*0.9], scale:[.5,1,.5], jitter:.1}));
    }

    /* bioluminescent mushrooms: pale stems with teal-glowing caps */
    var glow=[], stemCol=[.8,.74,.6];
    var M=5+Math.floor(r()*4);
    var caps=[];
    for (var k=0;k<M;k++){
      var mAng=r()*Math.PI*2, mR=R*(0.25+r()*0.6);
      var mx=Math.cos(mAng)*mR, mz=Math.sin(mAng)*mR;
      var my2=H-4-r()*R*0.1;
      var sz=6+r()*6, sh=8+r()*8;
      lit.push(K.part(K.cyl(sz*0.25,sz*0.35,sh,5), stemCol, {pos:[mx,my2+sh/2,mz], jitter:.05}));
      caps.push({x:mx,y:my2+sh,z:mz,s:sz});
    }
    for (var c=0;c<caps.length;c++){
      var cp=caps[c];
      glow.push(K.part(K.sphere(cp.s,6,3), [.35,1.3,1.2], {pos:[cp.x,cp.y,cp.z], scale:[1,0.55,1], jitter:.08}));
    }
    /* faint teal spores drifting around the base */
    for (var s2=0;s2<3;s2++){
      glow.push(K.part(K.sphere(3,4,3), [.3,1.0,1.0], {pos:[(r()-.5)*R*1.6,14+r()*30,(r()-.5)*R*1.6]}));
    }

    var group=new T.Group();
    group.add(K.mesh(lit, r));
    var glowMesh=K.mesh(glow, r, true);
    glowMesh.userData.update=function(t,dt){ glowMesh.scale.setScalar(1+0.04*Math.sin(t*1.3)); };
    group.add(glowMesh);
    return group;
  }});
})();
