(function(){ var K=SkyPropKit;
  SkyProps.push({ id:'kites', cat:'sky', size:700, build:function(T, r){
    var PAL=K.PAL;
    var cols=[PAL.rose, PAL.gold, PAL.teal, PAL.violet];
    var n=5+Math.floor(r()*4); /* 5-8 kites */
    var lit=[], glow=[];
    for (var i=0;i<n;i++){
      var c=cols[Math.floor(r()*cols.length)];
      var s=0.8+r()*0.4;
      var ang=(r()-.5)*0.5;            /* tilt about z */
      var cx=(r()-.5)*420, cy=120+r()*200, cz=(r()-.5)*260;
      var w=56*s, h=112*s, d=9*s;
      /* diamond kite body: squashed octahedron, flat in the XY plane */
      lit.push(K.part(K.octa(1), c, {pos:[cx,cy,cz], rot:[0,0,ang], scale:[w,h,d], jitter:.06}));
      /* glowing knot at the kite centre */
      glow.push(K.part(K.octa(1), [c[0]*1.4, c[1]*1.4, c[2]*1.4], {pos:[cx,cy,cz+d*1.2], scale:7}));
      /* bottom point of the kite, where the tail hangs from */
      var bx=cx+h*Math.sin(ang), by=cy-h*Math.cos(ang), bz=cz;
      var nb=3+Math.floor(r()*2); /* 3-4 bow-ties per tail */
      var L=nb*34;
      /* thin string trailing down */
      lit.push(K.part(K.cyl(.7,.7,L,3), PAL.dark, {pos:[bx, by-L/2, bz]}));
      /* small bow-ties strung along it */
      for (var j=0;j<nb;j++){
        var y=by-22-j*34, tilt=(r()-.5)*0.6;
        for (var side=-1; side<=1; side+=2){
          lit.push(K.part(K.octa(1), PAL.cream, {pos:[bx+side*7, y, bz], rot:[0,0,tilt], scale:[9,5,3], jitter:.1}));
        }
      }
    }
    var g=new T.Group();
    g.add(K.mesh(lit, r));
    g.add(K.mesh(glow, r, true));
    var ph=r()*6.283, sp=0.6+r()*0.4;
    /* gentle sway of the whole cluster */
    g.userData.update=function(t){
      g.rotation.z=Math.sin(t*sp+ph)*0.05;
      g.rotation.y=Math.sin(t*sp*0.7+ph)*0.08;
    };
    return g;
  }});
})();
