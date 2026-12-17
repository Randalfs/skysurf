(function(){ var K=SkyPropKit;
  (window.BayouProps=window.BayouProps||[]).push({ id:'bayou_bottle_tree', cat:'island', size:420, build:function(T, r){
    var P=K.PAL, g=new T.Group();
    var S=0.92+r()*0.16;
    g.scale.setScalar(S);
    g.rotation.y=(r()-.5)*0.6;

    var bark=[.22,.18,.16], barkD=[.16,.13,.12], glass=[.3,.56,.52], glassD=[.2,.4,.42];
    var lit=[], glow=[];

    /* Euler [x,0,z] that turns the Y axis of a cylinder toward unit direction d */
    function dirRot(dx,dy,dz){
      var l=Math.sqrt(dx*dx+dy*dy+dz*dz)||1; dx/=l; dy/=l; dz/=l;
      var rz=-Math.asin(Math.max(-1,Math.min(1,dx)));
      var rx=Math.atan2(dz,dy);
      return [rx,0,rz];
    }

    /* gnarled dead trunk, tapering */
    var TH=150;
    lit.push(K.part(K.cyl(5,11,TH,7), bark, {pos:[0,TH/2,0], jitter:.08}));
    lit.push(K.part(K.cyl(2,4,28,5), barkD, {pos:[4,TH*0.25,4], rot:[.3,0,.2], jitter:.08}));

    /* bare branches with bottles on the tips */
    var NB=7, tips=[];
    for (var i=0;i<NB;i++){
      var a=i/NB*Math.PI*2+(r()-.5)*.4;
      var by=TH*(.62+ .3*(i/NB)) + (r()-.5)*8;
      var tilt=.7+r()*.35;
      var L=40+r()*22;
      var dx=Math.cos(a)*Math.sin(tilt), dy=Math.cos(tilt), dz=Math.sin(a)*Math.sin(tilt);
      var bx=0, bz=0;
      var mid=[bx+dx*L/2, by+dy*L/2, bz+dz*L/2];
      lit.push(K.part(K.cyl(1.4,4,L,5), bark, {pos:mid, rot:dirRot(dx,dy,dz), jitter:.08}));
      /* a short dead twig off each branch */
      var tx=bx+dx*L, ty=by+dy*L, tz=bz+dz*L;
      var t2=[dx*.6-.3*dz, dy+.5, dz*.6+.3*dx];
      lit.push(K.part(K.cyl(.8,1.6,14,4), barkD, {pos:[bx+dx*L*.7+t2[0]*4, by+dy*L*.7+t2[1]*4, bz+dz*L*.7+t2[2]*4], rot:dirRot(t2[0],t2[1],t2[2]), jitter:.06}));
      tips.push([tx,ty,tz,dx,dy,dz]);
    }

    /* glass bottles, one on each branch tip, a few glowing faintly */
    var ccol=[glass,glassD,glass,[.26,.48,.44],glassD,glass,[.24,.42,.5]];
    for (var j=0;j<tips.length;j++){
      var t=tips[j], bc=ccol[j%ccol.length];
      var px=t[0]+t[3]*3, py=t[1]+t[4]*3, pz=t[2]+t[5]*3;
      /* bottle body, neck */
      lit.push(K.part(K.cyl(2.4,3.4,9,6), bc, {pos:[px,py+4.5,pz], jitter:.08}));
      lit.push(K.part(K.cyl(1,2.4,5,5), bc, {pos:[px,py+11.5,pz], jitter:.06}));
      /* the glowing ones carry a soft teal inner light */
      if (j%2===0){
        glow.push(K.part(K.sphere(2.2,5,4), [.5,1.1,.95], {pos:[px,py+4.5,pz]}));
      }
    }

    /* a couple of loose hanging bottles on the trunk */
    lit.push(K.part(K.cyl(2.4,3.4,9,6), glassD, {pos:[-7,88,6], jitter:.06}));
    lit.push(K.part(K.cyl(1,2.4,5,5), glassD, {pos:[-7,95,6], jitter:.06}));
    glow.push(K.part(K.sphere(2,5,4), [.45,1.0,.9], {pos:[-7,88,6]}));

    var tree=K.mesh(lit, r);
    var glowM=K.mesh(glow, r, true);
    g.add(tree);
    g.add(glowM);
    return g;
  }});
})();
