(function(){ var K=SkyPropKit;
  (window.BayouProps=window.BayouProps||[]).push({ id:'bayou_firefly_swarm', cat:'sky', size:300, build:function(T, r){
    var N=40, pos=new Float32Array(N*3), col=new Float32Array(N*3);
    var cx=new Float32Array(N), cy=new Float32Array(N), cz=new Float32Array(N);
    var ph=new Float32Array(N), sp=new Float32Array(N), amp=new Float32Array(N), br=new Float32Array(N);
    for (var i=0;i<N;i++){
      var a=r()*Math.PI*2, d=Math.sqrt(r())*150;      /* loose cloud, denser toward the middle */
      cx[i]=Math.cos(a)*d; cz[i]=Math.sin(a)*d; cy[i]=(r()-.5)*150;
      ph[i]=r()*Math.PI*2; sp[i]=.5+r()*.6; amp[i]=14+r()*22; br[i]=.8+r()*.4;
      pos[i*3]=cx[i]; pos[i*3+1]=cy[i]; pos[i*3+2]=cz[i];
    }
    var geo=new T.BufferGeometry();
    geo.setAttribute('position', new T.BufferAttribute(pos,3));
    geo.setAttribute('color', new T.BufferAttribute(col,3));
    var mat=new T.PointsMaterial({ size:16, sizeAttenuation:true, vertexColors:true, transparent:true, opacity:.95, blending:T.AdditiveBlending, depthWrite:false });
    var pts=new T.Points(geo, mat); pts.frustumCulled=false;

    var g=new T.Group(); g.add(pts);
    /* allocation-free drift: rewrite the existing typed arrays each frame */
    g.userData.update=function(t){
      t=t||0;
      for (var i=0;i<N;i++){
        var s=sp[i], p=ph[i], A=amp[i], j=i*3;
        pos[j]  =cx[i]+Math.sin(t*s+p)*A;
        pos[j+1]=cy[i]+Math.sin(t*s*.7+p*1.3)*A*.6;
        pos[j+2]=cz[i]+Math.cos(t*s*.9+p)*A;
        var b=br[i]*(.45+.55*Math.max(0,Math.sin(t*2.2+p*3)));   /* blinking */
        col[j]=.85*b; col[j+1]=1.0*b; col[j+2]=.3*b;
      }
      geo.attributes.position.needsUpdate=true;
      geo.attributes.color.needsUpdate=true;
    };
    return g;
  } });
})();
