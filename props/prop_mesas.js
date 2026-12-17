(function(){ var K=SkyPropKit;
SkyProps.push({ id:'mesas', cat:'far', size:3000, build:function(T, r){
  var P=K.PAL, NB=5, strata=[P.violet, P.rose, P.peach, P.cream, P.peach];
  var lit=[], glow=[], g=new T.Group();
  var n=4+Math.floor(r()*2);
  for (var i=0;i<n;i++){
    var R=300+r()*150, H=2300+r()*600, hb=H/NB;
    var cx=(i-(n-1)/2)*R*2.6+(r()-.5)*R*.5, cz=(r()-.5)*500, rot0=r()*.5;
    /* stacked sandstone strata: each band a little narrower than the one below (stepped mesa) */
    for (var k=0;k<NB;k++){
      var rad=R*(1-.035*k);
      lit.push(K.part(K.cyl(rad, rad*.985, hb*1.002, 6), strata[k], {pos:[cx, k*hb+hb/2, cz], rot:[0,rot0,0], jitter:.06}));
    }
    /* grassy flat top */
    lit.push(K.part(K.cyl(R*.86, R*.85, H*.015, 6), P.grass, {pos:[cx, H+H*.0075, cz], rot:[0,rot0,0], jitter:.08}));
    /* two small cliff dwellings with glowing windows */
    var ang=r()*Math.PI*2;
    for (var d=0; d<2; d++){
      var kk = d===0 ? 1 : 3, a = ang + d*Math.PI*(.6+.4*r());
      var rad2=R*(1-.035*kk), yc=kk*hb+hb*.45, w=R*.22, hh=hb*.5, dd=R*.2;
      var dist=rad2+dd*.45;
      var px=cx+Math.sin(a)*dist, pz=cz+Math.cos(a)*dist;
      lit.push(K.part(K.box(w,hh,dd), P.cream, {pos:[px,yc,pz], rot:[0,a,0], jitter:.05}));
      lit.push(K.part(K.cone(w*.72, hh*.45, 4), P.rose, {pos:[px,yc+hh/2+hh*.225,pz], rot:[0,a+Math.PI/4,0], jitter:.05}));
      for (var s=-1;s<=1;s+=2){
        var lx=s*w*.25, lz=dd/2+.01*R;
        var wx=px+Math.cos(a)*lx+Math.sin(a)*lz, wz=pz-Math.sin(a)*lx+Math.cos(a)*lz;
        glow.push(K.part(K.box(w*.14, hh*.22, .02*R), [1.9,1.35,.6], {pos:[wx, yc+hh*.1, wz], rot:[0,a,0]}));
      }
    }
  }
  g.add(K.mesh(lit, r));
  g.add(K.mesh(glow, r, true));
  return g;
} });
})();
