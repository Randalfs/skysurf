(function(){ var K=SkyPropKit;
  (window.BayouProps=window.BayouProps||[]).push({ id:'bayou_moss_curtain', cat:'sky', size:320, build:function(T, r){
    var g=new T.Group(), strands=[], N=14, W=300, TOP=110;
    var cols=[[.32,.42,.28],[.4,.48,.36],[.27,.36,.3]], clumpC=[.36,.45,.33];
    for (var i=0;i<N;i++){
      var x=(i/(N-1)-.5)*W+(r()-.5)*14, col=cols[Math.floor(r()*cols.length)];
      var L1=70+r()*40, L2=50+r()*60;
      /* root hangs from an invisible branch line at y=TOP; two-segment strand */
      var root=new T.Group(); root.position.set(x, TOP, (r()-.5)*24);
      root.add(K.mesh([K.part(K.cyl(.9,1.4,L1,4), col, {pos:[0,-L1/2,0], jitter:.06})], r));
      var mid=new T.Group(); mid.position.set(0,-L1,0); root.add(mid);
      var tail=[K.part(K.cyl(.5,1.1,L2,4), col, {pos:[0,-L2/2,0], jitter:.06})];
      if (r()<.6) tail.push(K.part(K.ico(1,0), clumpC, {pos:[0,-L2,0], scale:[4+r()*2,5+r()*3,4+r()*2], jitter:.08}));
      mid.add(K.mesh(tail, r));
      g.add(root);
      strands.push({ root:root, mid:mid, s:.8+r()*.5, p:r()*Math.PI*2 });
    }
    /* gentle sway: each strand pivots at its anchor, lower section lags behind */
    g.userData.update=function(t){
      t=t||0;
      for (var i=0;i<N;i++){
        var st=strands[i];
        st.root.rotation.z=Math.sin(t*st.s+st.p)*.12;
        st.root.rotation.x=Math.cos(t*st.s*.7+st.p)*.05;
        st.mid.rotation.z=Math.sin(t*st.s*1.3+st.p+1)*.18;
      }
    };
    return g;
  } });
})();
