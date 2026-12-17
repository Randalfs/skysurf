(function(){ var K=SkyPropKit;
  (window.BayouProps=window.BayouProps||[]).push({ id:'bayou_bridge_arch', cat:'hero', size:450, build:function(T, r){
    var box=K.box(1,1,1), dwood=[.2,.13,.09], wood=[.28,.18,.11], lamp=[1.8,1.0,.35];
    var lit=[], glow=[], N=8, xs=[], ys=[], i;
    for(i=0;i<=N;i++){ var t=i/N; xs.push(-300+600*t); ys.push(50+150*Math.sin(Math.PI*t)); }
    function P(list,geo,col,pos,rot,sc,j){ list.push(K.part(geo,col,{pos:pos,rot:rot||[0,0,0],scale:sc||[1,1,1],jitter:j||0})); }

    /* arched deck planks and top rails following the hump */
    for(i=0;i<N;i++){
      var dx=xs[i+1]-xs[i], dy=ys[i+1]-ys[i], len=Math.sqrt(dx*dx+dy*dy), ang=Math.atan2(dy,dx);
      var mx=(xs[i]+xs[i+1])/2, my=(ys[i]+ys[i+1])/2;
      P(lit,box,dwood,[mx,my,0],[0,0,ang],[len+4,8,60],.05);
      P(lit,box,wood,[mx,my+36,28],[0,0,ang],[len+4,5,5],.03);
      P(lit,box,wood,[mx,my+36,-28],[0,0,ang],[len+4,5,5],.03);
    }

    /* rail posts with a lantern on top, both sides */
    for(i=0;i<=N;i+=2){
      P(lit,box,dwood,[xs[i],ys[i]+18,28],null,[5,36,5],.03);
      P(lit,box,dwood,[xs[i],ys[i]+18,-28],null,[5,36,5],.03);
      glow.push(K.part(K.sphere(5,6,3),lamp,{pos:[xs[i],ys[i]+42,28]}));
      glow.push(K.part(K.sphere(5,6,3),lamp,{pos:[xs[i],ys[i]+42,-28]}));
    }

    /* stone-dark piers: two at the ends, two under the hump */
    [-300,300].forEach(function(x){ P(lit,K.cyl(9,11,50,6),dwood,[x,25,0]); });
    [-150,150].forEach(function(x){ var y=50+150*Math.sin(Math.PI*(x+300)/600); P(lit,K.cyl(8,10,y,6),dwood,[x,y/2,0]); });

    var g=new T.Group();
    var litM=K.mesh(lit,r), glowM=K.mesh(glow,r,true);
    g.add(litM); g.add(glowM);
    g.userData.update=function(t){ glowM.scale.setScalar(1+Math.sin(t*8.1)*.02); };
    return g;
  } });
})();
